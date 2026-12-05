import { NextRequest, NextResponse } from 'next/server';
import { verifyToken } from '@/lib/auth';

export async function GET(request: NextRequest) {
  const authorization = request.headers.get('authorization');
  if (!authorization?.startsWith('Bearer ')) {
    return NextResponse.json({ error: '未授权' }, { status: 401 });
  }
  const payload = await verifyToken(authorization.slice('Bearer '.length).trim());
  if (!payload) {
    return NextResponse.json({ error: '无效的令牌' }, { status: 401 });
  }
  if (payload.role !== 'ADMIN') {
    return NextResponse.json({ error: '仅管理员可访问' }, { status: 403 });
  }

  const refreshToken = request.cookies.get('refreshToken')?.value;
  const authHeader = request.headers.get('authorization');

  return NextResponse.json({
    message: '中间件测试端点',
    hasRefreshToken: !!refreshToken,
    hasAuthHeader: !!authHeader,
    cookies: request.cookies.getAll().map((c) => ({ name: c.name, hasValue: !!c.value })),
    headers: {
      authorization: authHeader ? 'present' : 'missing',
      host: request.headers.get('host'),
      'user-agent': request.headers.get('user-agent'),
    },
    url: request.url,
    pathname: new URL(request.url).pathname,
    timestamp: new Date().toISOString(),
  });
}