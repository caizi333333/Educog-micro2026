import { NextResponse, type NextRequest } from 'next/server';
import { verifyToken } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import type { CourseCode } from '@/lib/course-scope';

function resolveCourseScopeToken(request: NextRequest): string | null {
  const authorization = request.headers.get('authorization');
  if (authorization?.startsWith('Bearer ')) {
    const bearer = authorization.substring(7).trim();
    if (bearer) return bearer;
  }
  const cookieFromApi = request.cookies?.get?.('accessToken')?.value;
  if (cookieFromApi) return cookieFromApi;
  const rawCookie = request.headers.get('cookie') ?? '';
  for (const part of rawCookie.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === 'accessToken') {
      const value = rest.join('=').trim();
      if (value) return value;
    }
  }
  return null;
}

// 学生/教师的课程视角：按 ACTIVE  enrollment 所在班级的 courseCode 判定。
// 多班多课时取第一个有归属的（现实中一个学生在同一门课只会有一个班）。
export async function GET(request: NextRequest): Promise<NextResponse> {
  const token = resolveCourseScopeToken(request);
  if (!token) {
    return NextResponse.json({ error: '未授权' }, { status: 401 });
  }
  const payload = await verifyToken(token);
  if (!payload) return NextResponse.json({ error: '无效的令牌' }, { status: 401 });

  const enrollments = await prisma.classEnrollment.findMany({
    where: { userId: payload.userId, status: 'ACTIVE' },
    select: { classGroup: { select: { name: true, courseName: true, courseCode: true } } },
  });
  const withCode = enrollments
    .map((e) => e.classGroup)
    .filter((c): c is { name: string; courseName: string | null; courseCode: string } => Boolean(c?.courseCode));

  const primary = withCode[0] ?? null;
  const courseCode = (primary?.courseCode as CourseCode | undefined) ?? null;
  return NextResponse.json({
    success: true,
    data: {
      courseCode,
      className: primary?.name ?? null,
      courseName: primary?.courseName ?? null,
      // 学生视角=所见内容按此课程大纲过滤与标注；null=未归属（老数据/未分班），不隔离
      isolated: courseCode !== null,
    },
  });
}
