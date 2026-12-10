import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import {
  signWorkshopSessionToken,
  verifyWorkshopLaunchToken,
  workshopCorsHeaders,
  type WorkshopProfile,
} from '@/lib/workshop-auth';

export const dynamic = 'force-dynamic';

const sessionRequestSchema = z.object({
  token: z.string().min(10).max(4096),
});

function payloadToProfile(payload: NonNullable<ReturnType<typeof verifyWorkshopLaunchToken>>): WorkshopProfile {
  return {
    userId: payload.sub,
    name: payload.name || '同学',
    username: payload.username,
    role: payload.role,
    classId: payload.classId,
    className: payload.className,
    courseCode: payload.courseCode ?? null,
  };
}

function profileJson(profile: WorkshopProfile) {
  return {
    userId: profile.userId,
    name: profile.name,
    username: profile.username,
    role: profile.role,
    classId: profile.classId,
    className: profile.className,
    courseCode: profile.courseCode ?? null,
  };
}

export async function OPTIONS(request: NextRequest): Promise<NextResponse> {
  return new NextResponse(null, { status: 204, headers: workshopCorsHeaders(request.headers.get('origin')) });
}

/**
 * POST /api/workshop/session
 * 心智工坊 bridge 用 launchToken 换取 12 小时 workshop 会话令牌。
 * 跨域公开端点：安全性由一次性 launchToken 本身保证，无 Cookie/会话状态。
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  const origin = request.headers.get('origin');
  const cors = workshopCorsHeaders(origin);
  try {
    const body = await request.json().catch(() => null);
    const parsed = sessionRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: '请求参数无效' }, { status: 400, headers: cors });
    }

    const launch = verifyWorkshopLaunchToken(parsed.data.token);
    if (!launch) {
      return NextResponse.json({ error: '登录凭证无效或已过期，请从心智育才重新进入' }, { status: 401, headers: cors });
    }

    const profile = payloadToProfile(launch);
    const { token, expiresIn } = signWorkshopSessionToken(profile);

    return NextResponse.json(
      { token, expiresIn, profile: profileJson(profile) },
      { headers: cors },
    );
  } catch (error) {
    console.error('[workshop/session]', error);
    return NextResponse.json({ error: '会话签发失败' }, { status: 500, headers: cors });
  }
}
