import { NextResponse, type NextRequest } from 'next/server';
import { verifyToken } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { getAccessibleClassIds } from '@/lib/classroom';
import { gradeSubmission, type AssignmentItem, type ItemGradeResult } from '@/lib/assignment-items';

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
    },
  });
}
