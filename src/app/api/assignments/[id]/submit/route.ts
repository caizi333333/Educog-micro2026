import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createHash } from 'node:crypto';
import { verifyToken } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { gradeSubmission, type AssignmentItem } from '@/lib/assignment-items';
import { checkAndUpdateAchievements } from '@/lib/achievement-checker';
import { findQualifyingLabRecord, labGateHint, parseLabGate } from '@/lib/lab-gate';

const submitSchema = z.object({
  answers: z.record(z.string(), z.unknown()),
});

// 学生提交作业：客观题当场自动批改，主观题待教师批。
// 防重：每生每作业一条提交（幂等重复提交返回原记录）；截止后拒收。
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const authorization = request.headers.get('authorization');
  if (!authorization?.startsWith('Bearer ')) {
    return NextResponse.json({ error: '未授权' }, { status: 401 });
  }
  const payload = await verifyToken(authorization.substring(7));
  if (!payload) return NextResponse.json({ error: '无效的令牌' }, { status: 401 });

  const { id } = await params;
  const rawData: unknown = await request.json().catch((): null => null);
  const parsed = submitSchema.safeParse(rawData);
  if (!parsed.success) {
    return NextResponse.json({ error: '答案格式无效' }, { status: 400 });
  }
  if (JSON.stringify(parsed.data.answers).length > 65536) {
    return NextResponse.json({ error: '答案内容过长' }, { status: 400 });
  }

  const assignment = await prisma.assignment.findUnique({
    where: { id },
    select: { id: true, title: true, status: true, deadline: true, totalScore: true, items: true, classId: true, labGate: true },
  });
  if (!assignment || assignment.status !== 'PUBLISHED') {
    return NextResponse.json({ error: '作业不存在或未发布' }, { status: 404 });
  }

  const enrollment = await prisma.classEnrollment.findFirst({
    where: { userId: payload.userId, classId: assignment.classId, status: 'ACTIVE' },
    select: { id: true },
  });
  if (!enrollment) {
    return NextResponse.json({ error: '该作业不面向你所在班级' }, { status: 403 });
  }

  const existing = await prisma.assignmentSubmission.findUnique({
    where: { assignmentId_userId: { assignmentId: id, userId: payload.userId } },
    select: { id: true, objectiveScore: true, status: true },
  });
  if (existing) {
    return NextResponse.json({ error: '已提交过，不可重复提交', data: existing }, { status: 409 });
  }

  if (assignment.deadline && assignment.deadline < new Date()) {
    return NextResponse.json({ error: '已过截止时间，无法提交' }, { status: 410 });
  }

  // 实验报告门禁：须先完成指定仿真实验留痕（COMPLETED + 用时达标 + 代码快照）
  const labGate = parseLabGate(assignment.labGate);
  if (labGate) {
    const record = await findQualifyingLabRecord(payload.userId, labGate);
    if (!record) {
      return NextResponse.json({ error: labGateHint(labGate) }, { status: 403 });
    }
  }

  const items = assignment.items as unknown as AssignmentItem[];
  const graded = gradeSubmission(items, assignment.id, payload.userId, parsed.data.answers);
  const hasSubjective = items.some((it) => it.type === 'subjective');

  let submission: {
    id: string;
    objectiveScore: number | null;
    totalScore: number | null;
    status: string;
    submittedAt: Date;
  };
  try {
    submission = await prisma.assignmentSubmission.create({
      data: {
        assignmentId: assignment.id,
        userId: payload.userId,
        params: graded.paramsByItem as object,
        answers: parsed.data.answers as object,
        objectiveScore: graded.objectiveScore,
        // 纯客观题作业无需教师介入，直接出总分；含主观题则等批改
        totalScore: hasSubjective ? null : graded.objectiveScore,
        status: hasSubjective ? 'SUBMITTED' : 'GRADED',
        gradedAt: hasSubjective ? null : new Date(),
      },
      select: { id: true, objectiveScore: true, totalScore: true, status: true, submittedAt: true },
    });
  } catch (err) {
    const code = typeof err === 'object' && err !== null && 'code' in err ? (err as { code?: unknown }).code : undefined;
    if (code === 'P2002') {
      const concurrentExisting = await prisma.assignmentSubmission.findUnique({
        where: { assignmentId_userId: { assignmentId: assignment.id, userId: payload.userId } },
        select: { id: true, objectiveScore: true, totalScore: true, status: true, submittedAt: true },
      });
      return NextResponse.json({ error: '已提交过，不可重复提交', data: concurrentExisting }, { status: 409 });
    }
    throw err;
  }

  // 记入统一学习事件流：教师端活跃度/每日脉搏据此感知作业行为
  await prisma.learningEvent.create({
    data: {
      userId: payload.userId,
      classId: assignment.classId,
      eventType: 'ASSIGNMENT_SUBMIT',
      targetType: 'assignment',
      targetId: assignment.id,
      metadata: JSON.stringify({
        objectiveScore: graded.objectiveScore,
        itemCount: items.length,
        autoGradedItems: graded.results.filter((r) => r.autoGraded).length,
      }),
    },
  }).catch(() => undefined);

  // 幂等发放作业积分：基础提交 +30，正确率 ≥80% +20，满分 +30（累计最高 80）
  const maxScore = assignment.totalScore > 0 ? assignment.totalScore : 100;
  const pct = (graded.objectiveScore / maxScore) * 100;
  const pointsEarned = 30 + (pct >= 80 ? 20 : 0) + (pct >= 99.9 ? 30 : 0);
  const pointsTxId = `asgn_${createHash('sha256').update(`${payload.userId}:${assignment.id}`).digest('hex').slice(0, 28)}`;
  try {
    await prisma.$transaction(async (tx) => {
      await tx.userPointsTransaction.create({
        data: {
          id: pointsTxId,
          userId: payload.userId,
          points: pointsEarned,
          type: 'ASSIGNMENT_COMPLETE',
          description: `完成作业《${assignment.title}》（客观得分 ${graded.objectiveScore}）`,
          metadata: JSON.stringify({ assignmentId: assignment.id, objectiveScore: graded.objectiveScore }),
        },
      });
      await tx.user.update({
        where: { id: payload.userId },
        data: { totalPoints: { increment: pointsEarned } },
      });
    });
  } catch (err) {
    // 若已存在同作业积分记录（P2002），不重复加分
    const code = typeof err === 'object' && err !== null && 'code' in err ? (err as { code?: unknown }).code : undefined;
    if (code !== 'P2002') {
      console.warn('[assignment/submit] points award skipped:', err);
    }
  }

  const newAchievements = await checkAndUpdateAchievements(payload.userId, 'learning').catch(() => []);

  return NextResponse.json(
    {
      success: true,
      data: { ...submission, results: graded.results, pointsEarned, newAchievements },
    },
    { status: 201 },
  );
}
