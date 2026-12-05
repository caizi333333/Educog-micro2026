import { NextResponse, type NextRequest } from 'next/server';
import { verifyToken } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { gradeSubmission, injectLabTokens, resolveParams, toPublicItem, type AssignmentItem } from '@/lib/assignment-items';
import { describeLabGate, findQualifyingLabRecord, labGateHint, parseLabGate } from '@/lib/lab-gate';

// 学生查看作业详情：按自己学号播种的参数渲染题目，答案不下发。
// 已提交过则连同自己的得分/批改结果一起返回。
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

  const { id } = await params;
  const assignment = await prisma.assignment.findUnique({
    where: { id },
    select: {
      id: true, title: true, description: true, status: true, deadline: true,
      totalScore: true, items: true, classId: true, labGate: true,
      classGroup: { select: { name: true, courseName: true, semester: true } },
    },
  });
  if (!assignment || assignment.status === 'DRAFT') {
    return NextResponse.json({ error: '作业不存在或未发布' }, { status: 404 });
  }

  // 必须是我所在班级的作业
  const enrollment = await prisma.classEnrollment.findFirst({
    where: { userId: payload.userId, classId: assignment.classId, status: 'ACTIVE' },
    select: { id: true },
  });
  if (!enrollment) {
    return NextResponse.json({ error: '该作业不面向你所在班级' }, { status: 403 });
  }

  const items = assignment.items as unknown as AssignmentItem[];
  const publicItems = items.map((item) =>
    toPublicItem(item, resolveParams(item, payload.userId, assignment.id), {
      userId: payload.userId,
      assignmentId: assignment.id,
    }),
  );

  const submission = await prisma.assignmentSubmission.findUnique({
    where: { assignmentId_userId: { assignmentId: assignment.id, userId: payload.userId } },
    select: {
      id: true, answers: true, objectiveScore: true, manualScore: true, totalScore: true,
      feedback: true, status: true, submittedAt: true,
    },
  });

  const gradedResults = submission
    ? gradeSubmission(
        items,
        assignment.id,
        payload.userId,
        typeof submission.answers === 'object' && submission.answers !== null
          ? (submission.answers as Record<string, unknown>)
          : {},
      ).results
    : null;

  // 答案揭晓门禁：提交后立即可见对错与得分，但正确答案本体（correctOption/expected）
  // 只在教师批改完成或截止时间过后才下发——防止先提交的学生把答案传给未提交者。
  const revealAnswers = submission
    ? submission.status === 'GRADED' || assignment.status === 'CLOSED' || (assignment.deadline !== null && new Date() > assignment.deadline)
    : false;
  const resultsOut = gradedResults && !revealAnswers
    ? gradedResults.map((r) => ({
        ...r,
        correctOption: undefined,
        blanks: r.blanks?.map((b) => ({ ...b, expected: '' })),
      }))
    : gradedResults;

  const studentUser = await prisma.user.findUnique({
    where: { id: payload.userId },
    select: { id: true, name: true, username: true, studentId: true },
  });

  // 实验报告门禁：有 gate 时附带学生是否已有合格仿真记录，并把记录数据注入题干占位符
  const labGate = parseLabGate(assignment.labGate);
  const labRecord = labGate ? await findQualifyingLabRecord(payload.userId, labGate) : null;
  if (labGate) {
    for (const item of publicItems) {
      item.question = injectLabTokens(item.question, labRecord);
    }
  }
  const labGateState = labGate
    ? {
        ...describeLabGate(labGate),
        hint: labGateHint(labGate),
        record: labRecord,
      }
    : null;

  return NextResponse.json({
    success: true,
    data: {
      id: assignment.id,
      title: assignment.title,
      description: assignment.description,
      deadline: assignment.deadline,
      totalScore: assignment.totalScore,
      className: assignment.classGroup.name,
      courseName: assignment.classGroup.courseName,
      semester: assignment.classGroup.semester,
      items: publicItems,
      submission,
      results: resultsOut,
      student: studentUser,
      labGate: labGateState,
    },
  });
}
