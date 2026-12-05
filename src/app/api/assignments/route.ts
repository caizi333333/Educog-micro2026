import { NextResponse, type NextRequest } from 'next/server';
import { verifyToken } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

// 学生"我的作业"列表：我所在全部班级的已发布作业 + 我的提交状态。
export async function GET(request: NextRequest): Promise<NextResponse> {
  const authorization = request.headers.get('authorization');
  if (!authorization?.startsWith('Bearer ')) {
    return NextResponse.json({ error: '未授权' }, { status: 401 });
  }
  const payload = await verifyToken(authorization.substring(7));
  if (!payload) return NextResponse.json({ error: '无效的令牌' }, { status: 401 });

  const enrollments = await prisma.classEnrollment.findMany({
    where: { userId: payload.userId, status: 'ACTIVE' },
    select: { classId: true },
  });
  const classIds = enrollments.map((e) => e.classId);
  if (classIds.length === 0) {
    return NextResponse.json({ success: true, data: [] });
  }

  // 已发布全部可见；已关闭的仅对"我交过"的学生可见（回看成绩与讲评）
  const assignments = await prisma.assignment.findMany({
    where: {
      classId: { in: classIds },
      OR: [
        { status: 'PUBLISHED' },
        { status: 'CLOSED', submissions: { some: { userId: payload.userId } } },
      ],
    },
    orderBy: [{ deadline: 'asc' }, { createdAt: 'desc' }],
    select: {
      id: true,
      title: true,
      description: true,
      deadline: true,
      totalScore: true,
      publishedAt: true,
      classGroup: { select: { name: true } },
      submissions: {
        where: { userId: payload.userId },
        select: { status: true, totalScore: true, objectiveScore: true, submittedAt: true },
        take: 1,
      },
    },
  });

  const now = new Date();
  return NextResponse.json({
    success: true,
    data: assignments.map((a) => {
      const sub = a.submissions[0] ?? null;
      const overdue = a.deadline !== null && a.deadline < now && !sub;
      return {
        id: a.id,
        title: a.title,
        description: a.description,
        deadline: a.deadline,
        totalScore: a.totalScore,
        className: a.classGroup.name,
        overdue,
        submission: sub,
      };
    }),
  });
}
