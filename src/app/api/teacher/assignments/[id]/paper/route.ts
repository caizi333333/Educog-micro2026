import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { verifyToken } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { getAccessibleClassIds } from '@/lib/classroom';

const paperSchema = z.object({
  userId: z.string().trim().min(1).max(128),
  score: z.number().min(0).max(10000),
  feedback: z.string().trim().max(2000).optional(),
});

// 教师录入线下纸质实验报告成绩：为该生创建 channel='paper' 的提交行，
// 不经过线上客观判分，教师所给分数即总分。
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
  if (payload.role !== 'TEACHER' && payload.role !== 'ADMIN') {
    return NextResponse.json({ error: '仅教师可录入' }, { status: 403 });
  }

  const { id } = await params;
  const rawData: unknown = await request.json().catch((): null => null);
  const parsed = paperSchema.safeParse(rawData);
  if (!parsed.success) {
    return NextResponse.json({ error: '录入参数格式无效' }, { status: 400 });
  }
  const { userId, score, feedback } = parsed.data;

  const assignment = await prisma.assignment.findUnique({
    where: { id },
    select: { classId: true, totalScore: true },
  });
  if (!assignment) return NextResponse.json({ error: '作业不存在' }, { status: 404 });
  const accessible = await getAccessibleClassIds(payload);
  if (!accessible.includes(assignment.classId)) {
    return NextResponse.json({ error: '无权管理该作业' }, { status: 403 });
  }
  if (score > assignment.totalScore) {
    return NextResponse.json({ error: `分数不能超过该作业满分 ${assignment.totalScore}` }, { status: 400 });
  }

  const enrollment = await prisma.classEnrollment.findFirst({
    where: { userId, classId: assignment.classId, role: 'STUDENT', status: 'ACTIVE' },
    select: { id: true },
  });
  if (!enrollment) {
    return NextResponse.json({ error: '该学生不在本作业班级内' }, { status: 400 });
  }

  const existing = await prisma.assignmentSubmission.findUnique({
    where: { assignmentId_userId: { assignmentId: id, userId } },
    select: { id: true },
  });
  if (existing) {
    return NextResponse.json({ error: '该生已有提交记录，若要改分请直接在批改处修改' }, { status: 409 });
  }

  const submission = await prisma.assignmentSubmission.create({
    data: {
      assignmentId: id,
      userId,
      answers: {},
      objectiveScore: null,
      manualScore: score,
      totalScore: score,
      feedback: feedback ?? null,
      status: 'GRADED',
      channel: 'paper',
      gradedAt: new Date(),
    },
    select: { id: true, userId: true, totalScore: true, status: true, channel: true },
  });

  return NextResponse.json({ success: true, data: submission }, { status: 201 });
}
