import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { verifyToken, type JWTPayload } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { getAccessibleClassIds } from '@/lib/classroom';
import { gradeSubmission, type AssignmentItem, type ItemGradeResult } from '@/lib/assignment-items';
import { describeLabGate, parseLabGate, type QualifyingLabRecord } from '@/lib/lab-gate';
import { experimentConfigs } from '@/lib/experiment-config';

const patchSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  description: z.string().trim().max(2000).nullable().optional(),
  deadline: z.string().datetime({ offset: true }).nullable().optional(),
  status: z.enum(['DRAFT', 'PUBLISHED', 'CLOSED']).optional(),
});

async function requireTeacherForAssignment(
  request: NextRequest,
  id: string,
): Promise<
  | { error: NextResponse }
  | { payload: JWTPayload; classId: string; publishedAt: Date | null; submittedCount: number }
> {
  const authorization = request.headers.get('authorization');
  if (!authorization?.startsWith('Bearer ')) {
    return { error: NextResponse.json({ error: '未授权' }, { status: 401 }) };
  }
  const payload = await verifyToken(authorization.substring(7));
  if (!payload) return { error: NextResponse.json({ error: '无效的令牌' }, { status: 401 }) };
  if (payload.role !== 'TEACHER' && payload.role !== 'ADMIN') {
    return { error: NextResponse.json({ error: '仅教师可管理作业' }, { status: 403 }) };
  }

  const assignment = await prisma.assignment.findUnique({
    where: { id },
    select: {
      classId: true,
      publishedAt: true,
      _count: { select: { submissions: true } },
    },
  });
  if (!assignment) return { error: NextResponse.json({ error: '作业不存在' }, { status: 404 }) };

  const accessible = await getAccessibleClassIds(payload);
  if (!accessible.includes(assignment.classId)) {
    return { error: NextResponse.json({ error: '无权管理该作业' }, { status: 403 }) };
  }

  return {
    payload,
    classId: assignment.classId,
    publishedAt: assignment.publishedAt,
    submittedCount: assignment._count.submissions,
  };
}

// 教师查看单份作业详情：题目（含答案）+ 全班提交情况。
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const authorization = request.headers.get('authorization');
  if (!authorization?.startsWith('Bearer ')) {
    return NextResponse.json({ error: '未授权' }, { status: 401 });
  }
  const payload = await verifyToken(authorization.substring(7));
  if (!payload) return NextResponse.json({ error: '无效的令牌' }, { status: 401 });
  if (payload.role !== 'TEACHER' && payload.role !== 'ADMIN') {
    return NextResponse.json({ error: '仅教师可查看' }, { status: 403 });
  }

  const { id } = await params;
  const assignment = await prisma.assignment.findUnique({
    where: { id },
    include: {
      classGroup: { select: { id: true, name: true, courseName: true, semester: true } },
      submissions: {
        orderBy: { submittedAt: 'desc' },
        select: {
          id: true,
          userId: true,
          params: true,
          answers: true,
          objectiveScore: true,
          manualScore: true,
          totalScore: true,
          feedback: true,
          status: true,
          channel: true,
          submittedAt: true,
          user: { select: { id: true, name: true, username: true, studentId: true } },
        },
      },
    },
  });
  if (!assignment) return NextResponse.json({ error: '作业不存在' }, { status: 404 });

  const accessible = await getAccessibleClassIds(payload);
  if (!accessible.includes(assignment.classId)) {
    return NextResponse.json({ error: '无权查看该作业' }, { status: 403 });
  }

  // 已提交名单之外的未交学生
  const enrolled = await prisma.classEnrollment.findMany({
    where: { classId: assignment.classId, role: 'STUDENT', status: 'ACTIVE', user: { status: 'ACTIVE' } },
    select: { user: { select: { id: true, name: true, username: true, studentId: true } } },
  });
  const submittedIds = new Set(assignment.submissions.map((s) => s.userId));
  const missing = enrolled.filter((e) => !submittedIds.has(e.user.id)).map((e) => e.user);
  const typedItems = assignment.items as unknown as AssignmentItem[];

  // 实验报告门禁：批量取各提交者最匹配的实验记录（COMPLETED+用时达标+代码快照优先，无则取最近一条作参考）
  const labGate = parseLabGate(assignment.labGate);
  const labRecordsBySubmission: Record<string, QualifyingLabRecord | null> = {};
  if (labGate) {
    const userIds = assignment.submissions.map((s) => s.userId);
    const records = await prisma.userExperiment.findMany({
      where: { userId: { in: userIds }, experimentId: { in: labGate.experimentIds } },
      orderBy: { completedAt: 'desc' },
      select: { userId: true, experimentId: true, status: true, completedAt: true, timeSpent: true, lastCode: true, score: true },
    });
    const titleMap = new Map(experimentConfigs.map((c) => [c.id, c.title]));
    const bestByUser = new Map<string, (typeof records)[number]>();
    for (const r of records) {
      const qualifies =
        r.status === 'COMPLETED' &&
        (r.timeSpent ?? 0) >= labGate.minSeconds &&
        typeof r.lastCode === 'string' &&
        r.lastCode.trim() !== '';
      const prev = bestByUser.get(r.userId);
      // 合格记录优先；同优先级取完成时间较新者
      const prevQualifies =
        prev &&
        prev.status === 'COMPLETED' &&
        (prev.timeSpent ?? 0) >= labGate.minSeconds &&
        typeof prev.lastCode === 'string' &&
        prev.lastCode.trim() !== '';
      if (!prev || (qualifies && !prevQualifies) ||
          (qualifies === prevQualifies && (r.completedAt?.getTime() ?? 0) > (prev.completedAt?.getTime() ?? 0))) {
        bestByUser.set(r.userId, r);
      }
    }
    for (const sub of assignment.submissions) {
      const r = bestByUser.get(sub.userId);
      labRecordsBySubmission[sub.id] = r
        ? {
            experimentId: r.experimentId,
            experimentTitle: titleMap.get(r.experimentId) ?? r.experimentId,
            completedAt: r.completedAt,
            timeSpent: r.timeSpent,
            lastCode: r.lastCode,
            score: r.score,
          }
        : null;
    }
  }
  const gradeResultsBySubmission: Record<string, ItemGradeResult[]> = {};
  for (const sub of assignment.submissions) {
    const ansObj = typeof sub.answers === 'object' && sub.answers !== null
      ? (sub.answers as Record<string, unknown>)
      : {};
    gradeResultsBySubmission[sub.id] = gradeSubmission(typedItems, assignment.id, sub.userId, ansObj).results;
  }

  return NextResponse.json({
    success: true,
    data: {
      id: assignment.id,
      title: assignment.title,
      description: assignment.description,
      status: assignment.status,
      deadline: assignment.deadline,
      totalScore: assignment.totalScore,
      items: assignment.items,
      className: assignment.classGroup.name,
      courseName: assignment.classGroup.courseName,
      semester: assignment.classGroup.semester,
      classId: assignment.classId,
      submissions: assignment.submissions,
      gradeResultsBySubmission,
      missingStudents: missing,
      labGate: labGate ? describeLabGate(labGate) : null,
      labRecordsBySubmission,
    },
  });
}

// 教师更新作业状态（发布/关闭）、截止时间、标题或说明。
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { id } = await params;
  const auth = await requireTeacherForAssignment(request, id);
  if ('error' in auth) return auth.error;

  const rawData: unknown = await request.json().catch((): null => null);
  const parsed = patchSchema.safeParse(rawData);
  if (!parsed.success) {
    return NextResponse.json({ error: '更新参数格式无效' }, { status: 400 });
  }
  const data = parsed.data;
  if (Object.keys(data).length === 0) {
    return NextResponse.json({ error: '未提供可更新字段' }, { status: 400 });
  }

  const updatePayload: {
    title?: string;
    description?: string | null;
    deadline?: Date | null;
    status?: string;
    publishedAt?: Date;
  } = {};
  if (data.title !== undefined) updatePayload.title = data.title;
  if (data.description !== undefined) updatePayload.description = data.description;
  if (data.deadline !== undefined) {
    updatePayload.deadline = data.deadline ? new Date(data.deadline) : null;
  }
  if (data.status !== undefined) {
    updatePayload.status = data.status;
    if (data.status === 'PUBLISHED' && !auth.publishedAt) {
      updatePayload.publishedAt = new Date();
    }
  }

  const updated = await prisma.assignment.update({
    where: { id },
    data: updatePayload,
    select: { id: true, title: true, description: true, status: true, deadline: true, publishedAt: true },
  });

  return NextResponse.json({ success: true, data: updated });
}

// 教师删除作业：已有提交记录时需带 ?force=1 明确确认，防止误删成绩。
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { id } = await params;
  const auth = await requireTeacherForAssignment(request, id);
  if ('error' in auth) return auth.error;

  const force = new URL(request.url).searchParams.get('force') === '1';
  if (auth.submittedCount > 0 && !force) {
    return NextResponse.json(
      {
        error: '该作业已有学生提交记录，确认强制删除将同时移除已提交答卷',
        submittedCount: auth.submittedCount,
      },
      { status: 409 },
    );
  }

  await prisma.assignment.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
