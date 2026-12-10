import { NextResponse, type NextRequest } from 'next/server';
import { verifyToken } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { getActiveClassIdForUser } from '@/lib/classroom';
import {
  getWorkshopSiteUrl,
  signWorkshopLaunchToken,
  type WorkshopProfile,
} from '@/lib/workshop-auth';
import { officialClassLabel } from '@/lib/daily-class-pulse';
import { parseCourseCode } from '@/lib/course-scope';

export const dynamic = 'force-dynamic';

function extractAccessToken(request: NextRequest): string | null {
  const authorization = request.headers.get('authorization');
  if (authorization?.startsWith('Bearer ')) {
    const token = authorization.slice('Bearer '.length).trim();
    if (token) return token;
  }
  return request.cookies.get('accessToken')?.value || null;
}

/**
 * POST /api/workshop/launch
 * 已登录用户换取心智工坊一次性 launchToken，并返回跳转 URL。
 * 学生/教师/管理员均可调用；班级信息取其当前 ACTIVE enrollment。
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const accessToken = extractAccessToken(request);
    if (!accessToken) {
      return NextResponse.json({ error: '未授权' }, { status: 401 });
    }
    const payload = await verifyToken(accessToken);
    if (!payload) {
      return NextResponse.json({ error: '令牌无效' }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
      select: {
        id: true,
        name: true,
        username: true,
        role: true,
        status: true,
      },
    });
    if (!user || user.status !== 'ACTIVE') {
      return NextResponse.json({ error: '账号不可用' }, { status: 403 });
    }

    const classId = await getActiveClassIdForUser(user.id);
    let className: string | null = null;
    let courseCode: string | null = null;
    if (classId) {
      const cls = await prisma.classGroup.findUnique({
        where: { id: classId },
        select: { name: true, courseCode: true },
      });
      courseCode = parseCourseCode(cls?.courseCode);
      // 与教师端口径一致：0872→「智工 0872-00x」，其他班按班号显示。
      className = cls?.name ? officialClassLabel(cls.name) : null;
    }

    const profile: WorkshopProfile = {
      userId: user.id,
      name: user.name || user.username || '同学',
      username: user.username,
      role: user.role,
      classId,
      className,
      courseCode,
    };

    const { token, expiresIn } = signWorkshopLaunchToken(profile);
    const base = getWorkshopSiteUrl();
    const launchUrl = base.endsWith('.html')
      ? `${base}?t=${encodeURIComponent(token)}`
      : `${base}/?t=${encodeURIComponent(token)}`;

    return NextResponse.json({
      launchToken: token,
      launchUrl,
      expiresIn,
      profile: {
        name: profile.name,
        role: profile.role,
        classId: profile.classId,
        className: profile.className,
        courseCode: profile.courseCode ?? null,
      },
    });
  } catch (error) {
    console.error('[workshop/launch]', error);
    return NextResponse.json({ error: '签发失败，请稍后重试' }, { status: 500 });
  }
}
