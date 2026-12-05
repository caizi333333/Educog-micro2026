import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { verifyToken } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { getAccessibleClassIds } from '@/lib/classroom';
import { validateItems } from '@/lib/assignment-items';

const createSchema = z.object({
  title: z.string().trim().min(1).max(120),
  description: z.string().trim().max(2000).optional(),
  classId: z.string().trim().min(1).max(128),
  deadline: z.string().datetime({ offset: true }).optional(),
  items: z.unknown(),
  status: z.enum(['DRAFT', 'PUBLISHED']).default('PUBLISHED'),
  // 实验报告门禁：须先有合格仿真实验记录才可提交（见 src/lib/lab-gate.ts）
  labGate: z
    .object({
      experimentIds: z.array(z.string().trim().min(1).max(64)).min(1).max(20),
      minSeconds: z.number().int().min(0).max(86400),
    })
    .optional(),
});

async function requireTeacher(request: NextRequest) {
  const authorization = request.headers.get('authorization');
  if (!authorization?.startsWith('Bearer ')) return { error: '未授权', status: 401 as const };
  const payload = await verifyToken(authorization.substring(7));
  if (!payload) return { error: '无效的令牌', status: 401 as const };
  if (payload.role !== 'TEACHER' && payload.role !== 'ADMIN') {
    return { error: '仅教师可管理作业', status: 403 as const };
  }
  return { payload };
}

// 教师创建作业：题目结构经 validateItems 严格校验（含表达式试算）。
export async function POST(request: NextRequest): Promise<NextResponse> {
  const auth = await requireTeacher(request);
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { payload } = auth;

  const rawData: unknown = await request.json().catch((): null => null);
  const parsed = createSchema.safeParse(rawData);
  if (!parsed.success) {
    return NextResponse.json({ error: '作业参数格式无效', details: parsed.error.issues[0]?.message }, { status: 400 });
  }
  const { title, description, classId, deadline, items: rawItems, status, labGate } = parsed.data;

  const accessible = await getAccessibleClassIds(payload);
  if (!accessible.includes(classId)) {
    return NextResponse.json({ error: '无权向该班级布置作业' }, { status: 403 });
  }

  const validated = validateItems(rawItems);
  if (!validated.ok) {
    return NextResponse.json({ error: validated.error }, { status: 400 });
  }
  const totalScore = Math.round(validated.items.reduce((sum, it) => sum + it.score, 0) * 100) / 100;

  const assignment = await prisma.assignment.create({
    data: {
      title,
      description: description ?? null,
      classId,
      creatorId: payload.userId,
      status,
      deadline: deadline ? new Date(deadline) : null,
      items: validated.items as object[],
      labGate: labGate ?? undefined,
      totalScore,
      publishedAt: status === 'PUBLISHED' ? new Date() : null,
    },
    select: { id: true, title: true, status: true, totalScore: true, createdAt: true },
  });

  return NextResponse.json({ success: true, data: assignment }, { status: 201 });
}

// 教师作业列表：含班级名与提交进度统计。
export async function GET(request: NextRequest): Promise<NextResponse> {
  const auth = await requireTeacher(request);
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { payload } = auth;

  const accessible = await getAccessibleClassIds(payload);
  const assignments = await prisma.assignment.findMany({
    where: { classId: { in: accessible } },
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      title: true,
      description: true,
      status: true,
      deadline: true,
      totalScore: true,
      createdAt: true,
      classGroup: { select: { id: true, name: true } },
      _count: { select: { submissions: true } },
    },
  });

  // 每个班的在读学生数，用于计算提交率
  const classIds = [...new Set(assignments.map((a) => a.classGroup.id))];
  const enrollCounts = await prisma.classEnrollment.groupBy({
    by: ['classId'],
    where: { classId: { in: classIds }, role: 'STUDENT', status: 'ACTIVE' },
    _count: { userId: true },
  });
  const countMap = new Map(enrollCounts.map((e) => [e.classId, e._count.userId]));

  return NextResponse.json({
    success: true,
    data: assignments.map((a) => ({
      id: a.id,
      title: a.title,
      description: a.description,
      status: a.status,
      deadline: a.deadline,
      totalScore: a.totalScore,
      createdAt: a.createdAt,
      className: a.classGroup.name,
      classId: a.classGroup.id,
      submittedCount: a._count.submissions,
      enrolledCount: countMap.get(a.classGroup.id) ?? 0,
    })),
  });
}
