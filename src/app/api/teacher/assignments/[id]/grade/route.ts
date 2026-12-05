import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { verifyToken } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { getAccessibleClassIds } from '@/lib/classroom';

const gradeSchema = z.object({
  submissionId: z.string().trim().min(1).max(128),
  manualScore: z.number().min(0).max(10000),
  feedback: z.string().trim().max(2000).optional(),
});

// 教师批改主观题部分：manualScore 计入 totalScore = objectiveScore + manualScore。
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
    return NextResponse.json({ error: '仅教师可批改' }, { status: 403 });
  }

  const { id } = await params;
  const rawData: unknown = await request.json().catch((): null => null);
  const parsed = gradeSchema.safeParse(rawData);
  if (!parsed.success) {
    return NextResponse.json({ error: '批改参数格式无效' }, { status: 400 });
  }

  const assignment = await prisma.assignment.findUnique({ where: { id }, select: { classId: true, items: true } });
  if (!assignment) return NextResponse.json({ error: '作业不存在' }, { status: 404 });
  const accessible = await getAccessibleClassIds(payload);
  if (!accessible.includes(assignment.classId)) {
    return NextResponse.json({ error: '无权批改该作业' }, { status: 403 });
  }

  const submission = await prisma.assignmentSubmission.findUnique({
    where: { id: parsed.data.submissionId },
    select: { id: true, assignmentId: true, objectiveScore: true },
  });
  if (!submission || submission.assignmentId !== id) {
    return NextResponse.json({ error: '提交记录不存在' }, { status: 404 });
  }

  // 主观分不能超过该作业主观题满分（含变体，取各变体分值上限之和）
  const items = assignment.items as Array<{ type?: string; score?: number; variants?: Array<{ score?: number }> }>;
  const subjectiveMax = items
    .filter((it) => it.type === 'subjective')
    .reduce((sum, it) => {
      const variantScores = (it.variants ?? []).map((v) => v.score ?? 0);
      return sum + Math.max(it.score ?? 0, ...variantScores, 0);
    }, 0);
  const manual = parsed.data.manualScore;
  if (manual > subjectiveMax + 1e-6) {
    return NextResponse.json({ error: `主观分不能超过该作业主观题满分 ${subjectiveMax}` }, { status: 400 });
  }
  const total = Math.round(((submission.objectiveScore ?? 0) + manual) * 100) / 100;
  const updated = await prisma.assignmentSubmission.update({
    where: { id: submission.id },
    data: {
      manualScore: manual,
      totalScore: total,
      feedback: parsed.data.feedback ?? null,
      status: 'GRADED',
      gradedAt: new Date(),
    },
    select: { id: true, objectiveScore: true, manualScore: true, totalScore: true, status: true },
  });

  return NextResponse.json({ success: true, data: updated });
}
