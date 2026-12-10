import * as jwt from 'jsonwebtoken';
import { getJwtSecret } from '@/lib/env';

/**
 * 心智工坊（51 孙延才.com 实操仿真平台）跨站登录桥。
 *
 * 两类令牌，均用 JWT_SECRET 签名、靠 aud/typ 区分用途：
 * - launch 令牌：EduCog 登录态换发，5 分钟有效，只能兑换 workshop 会话，不能直接上报数据；
 * - session 令牌：工坊 bridge 兑换所得，12 小时有效，仅可调用 /api/workshop/* 上报学习事件。
 */

export const WORKSHOP_LAUNCH_AUD = 'xinzhi-workshop-launch';
export const WORKSHOP_SESSION_AUD = 'xinzhi-workshop';
const LAUNCH_TTL_SECONDS = 5 * 60;
const SESSION_TTL_SECONDS = 12 * 60 * 60;

export interface WorkshopProfile {
  userId: string;
  name: string;
  username: string | null;
  role: string;
  classId: string | null;
  className: string | null;
  /** 课程归属（0872/3084），工坊侧按此隔离另一门课大纲外实验；无归属为 null。 */
  courseCode?: string | null;
}

interface WorkshopTokenPayload {
  sub: string;
  name: string;
  username: string | null;
  role: string;
  classId: string | null;
  className: string | null;
  courseCode?: string | null;
  aud: string;
  typ: 'launch' | 'session';
  iat?: number;
  exp?: number;
}

function getWorkshopSecret(): string {
  // 独立密钥可用 WORKSHOP_TOKEN_SECRET 覆盖；未配置时复用 JWT_SECRET，
  // aud/typ 声明保证两类令牌不会与平台 accessToken 混用。
  return process.env.WORKSHOP_TOKEN_SECRET || getJwtSecret();
}

export function signWorkshopLaunchToken(profile: WorkshopProfile): { token: string; expiresIn: number } {
  const token = jwt.sign(
    {
      sub: profile.userId,
      name: profile.name,
      username: profile.username,
      role: profile.role,
      classId: profile.classId,
      className: profile.className,
      courseCode: profile.courseCode ?? null,
      typ: 'launch',
    },
    getWorkshopSecret(),
    { audience: WORKSHOP_LAUNCH_AUD, expiresIn: LAUNCH_TTL_SECONDS },
  );
  return { token, expiresIn: LAUNCH_TTL_SECONDS };
}

export function signWorkshopSessionToken(profile: WorkshopProfile): { token: string; expiresIn: number } {
  const token = jwt.sign(
    {
      sub: profile.userId,
      name: profile.name,
      username: profile.username,
      role: profile.role,
      classId: profile.classId,
      className: profile.className,
      courseCode: profile.courseCode ?? null,
      typ: 'session',
    },
    getWorkshopSecret(),
    { audience: WORKSHOP_SESSION_AUD, expiresIn: SESSION_TTL_SECONDS },
  );
  return { token, expiresIn: SESSION_TTL_SECONDS };
}

export function verifyWorkshopToken(token: string, audience: string): WorkshopTokenPayload | null {
  try {
    const decoded = jwt.verify(token, getWorkshopSecret(), {
      audience,
    }) as jwt.JwtPayload & { typ?: string };
    if (typeof decoded.sub !== 'string' || !decoded.sub) return null;
    return {
      sub: decoded.sub,
      name: typeof decoded.name === 'string' ? decoded.name : '',
      username: typeof decoded.username === 'string' ? decoded.username : null,
      role: typeof decoded.role === 'string' ? decoded.role : 'STUDENT',
      classId: typeof decoded.classId === 'string' ? decoded.classId : null,
      className: typeof decoded.className === 'string' ? decoded.className : null,
      courseCode: typeof decoded.courseCode === 'string' ? decoded.courseCode : null,
      aud: audience,
      typ: decoded.typ === 'session' ? 'session' : 'launch',
      iat: decoded.iat,
      exp: decoded.exp,
    };
  } catch {
    return null;
  }
}

export function verifyWorkshopLaunchToken(token: string): WorkshopTokenPayload | null {
  const payload = verifyWorkshopToken(token, WORKSHOP_LAUNCH_AUD);
  return payload && payload.typ === 'launch' ? payload : null;
}

export function verifyWorkshopSessionToken(token: string): WorkshopTokenPayload | null {
  const payload = verifyWorkshopToken(token, WORKSHOP_SESSION_AUD);
  return payload && payload.typ === 'session' ? payload : null;
}

/** 心智工坊站点基地址（同源挂载在 /workshop-app/index.html，不依赖外部域名） */
export function getWorkshopSiteUrl(): string {
  const raw = process.env.WORKSHOP_SITE_URL?.trim();
  if (!raw || /^https?:\/\/(www\.)?51\.sunyancai\.com\/?$/i.test(raw)) {
    return '/workshop-app/index.html';
  }
  return raw.replace(/\/+$/, '');
}

const DEFAULT_ALLOWED_ORIGINS = [
  'https://sunyancai.top',
  'https://www.sunyancai.top',
  'https://51.sunyancai.com',
  'https://www.51.sunyancai.com',
  'https://xn--51-s70d20lf8e.com',
  'https://51孙延才.com',
  'http://localhost:8098',
  'http://127.0.0.1:8098',
];

function allowedOrigins(): Set<string> {
  const extra = (process.env.WORKSHOP_ALLOWED_ORIGINS || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
  return new Set([...DEFAULT_ALLOWED_ORIGINS, ...extra]);
}

export function isAllowedWorkshopOrigin(origin: string | null): boolean {
  if (!origin) return false;
  if (allowedOrigins().has(origin)) return true;
  // 本地联调：允许任意 localhost/127.0.0.1 端口
  try {
    const url = new URL(origin);
    return (url.hostname === 'localhost' || url.hostname === '127.0.0.1') && url.protocol === 'http:';
  } catch {
    return false;
  }
}

/** 为工坊跨域请求附加 CORS 头；不在白名单的 Origin 不回写 ACAO。 */
export function workshopCorsHeaders(origin: string | null): Record<string, string> {
  const headers: Record<string, string> = {
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '600',
    Vary: 'Origin',
  };
  if (origin && isAllowedWorkshopOrigin(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
  }
  return headers;
}
