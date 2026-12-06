import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { login } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { getActiveClassIdForUser } from '@/lib/classroom';
import { officialClassLabel } from '@/lib/daily-class-pulse';
import {
  signWorkshopSessionToken,
  workshopCorsHeaders,
  type WorkshopProfile,
} from '@/lib/workshop-auth';

export const dynamic = 'force-dynamic';

const loginRequestSchema = z.object({
  username: z.string().min(1).max(128),
  password: z.string().min(1).max(128),
});

export async function OPTIONS(request: NextRequest): Promise<NextResponse> {
  return new NextResponse(null, { status: 204, headers: workshopCorsHeaders(request.headers.get('origin')) });
}

/**
 * POST /api/workshop/login
 * 心智工坊独立登录入口：学生不经过心智育才主站，直接在工坊域名下
 * 用同一套学号/用户名+密码登录。凭据校验复用平台 login()（含防暴破锁定、
 * 登录日志），校验通过后直接签发 12 小时 workshop 会话令牌。
 * 跨域公开端点：无 Cookie 状态，安全性由密码校验本身保证。
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  const origin = request.headers.get('origin');
  const cors = workshopCorsHeaders(origin);
  try {
    const body = await request.json().catch(() => null);
    const parsed = loginRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: '请输入学号和密码' }, { status: 400, headers: cors });
    }

    const ip = (
      request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
      ?? request.headers.get('x-real-ip')?.trim()
      ?? ''
    ).slice(0, 128) || undefined;
    const userAgent = request.headers.get('user-agent') ?? undefined;

    let loginResult;
    try {
      loginResult = await login(parsed.data.username, parsed.data.password, ip, userAgent);
    } catch (error) {
      const message = error instanceof Error ? error.message : '登录失败';
      return NextResponse.json({ error: message }, { status: 401, headers: cors });
    }

    const userId = loginResult.user.id as string;
    const dbUser = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true, username: true, role: true, status: true },
    });
    if (!dbUser || dbUser.status !== 'ACTIVE') {
      return NextResponse.json({ error: '账号不可用' }, { status: 403, headers: cors });
    }

    const classId = await getActiveClassIdForUser(dbUser.id);
    let className: string | null = null;
    let courseCode: string | null = null;
    if (classId) {
      const cls = await prisma.classGroup.findUnique({
        where: { id: classId },
        select: { name: true, courseCode: true },
      });
      className = cls?.name ? officialClassLabel(cls.name) : null;
      courseCode = cls?.courseCode ?? null;
    }

    const profile: WorkshopProfile = {
      userId: dbUser.id,
      name: dbUser.name || dbUser.username || '同学',
      username: dbUser.username,
      role: dbUser.role,
      classId,
      className,
      courseCode,
    };

    const { token, expiresIn } = signWorkshopSessionToken(profile);
    return NextResponse.json(
      {
        token,
        expiresIn,
        profile: {
          userId: profile.userId,
          name: profile.name,
          username: profile.username,
          role: profile.role,
          classId: profile.classId,
          className: profile.className,
          courseCode: profile.courseCode ?? null,
        },
      },
      { headers: cors },
    );
  } catch (error) {
    console.error('[workshop/login]', error);
    return NextResponse.json({ error: '登录失败，请稍后重试' }, { status: 500, headers: cors });
  }
}
