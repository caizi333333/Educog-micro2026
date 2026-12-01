import { NextResponse, type NextRequest } from 'next/server';
import { verifyWorkshopSessionToken, workshopCorsHeaders } from '@/lib/workshop-auth';

export const dynamic = 'force-dynamic';

function profileJson(session: NonNullable<ReturnType<typeof verifyWorkshopSessionToken>>) {
  return {
    userId: session.sub,
    name: session.name || '同学',
    username: session.username,
    role: session.role,
    classId: session.classId,
    className: session.className,
  };
}

export async function OPTIONS(request: NextRequest): Promise<NextResponse> {
  return new NextResponse(null, { status: 204, headers: workshopCorsHeaders(request.headers.get('origin')) });
}

/**
 * GET /api/workshop/me?token=<sessionToken>
 * 心智工坊侧校验会话并取回用户档案（徽标展示、续期判断）。
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
  const origin = request.headers.get('origin');
  const cors = workshopCorsHeaders(origin);
  try {
    const token =
      request.nextUrl.searchParams.get('token') ||
      request.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ||
      '';
    const session = verifyWorkshopSessionToken(token);
    if (!session) {
      return NextResponse.json({ error: '会话无效或已过期' }, { status: 401, headers: cors });
    }
    return NextResponse.json({ profile: profileJson(session) }, { headers: cors });
  } catch (error) {
    console.error('[workshop/me]', error);
    return NextResponse.json({ error: '查询失败' }, { status: 500, headers: cors });
  }
}
