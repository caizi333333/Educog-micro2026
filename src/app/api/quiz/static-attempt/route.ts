import { NextResponse } from 'next/server';
import { verifyToken } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { checkAndUpdateAchievements } from '@/lib/achievement-checker';

// 静态测验页（/resources/course/courseware/uN/u*-quiz*.html）的提交回执：
// 页面身份桥在检测到 localStorage 出现 submitted 存档时 POST 到这里，
// 落一条 QuizAttempt（quizId 以 "static:" 前缀与原生测验区分）。
// 认证：与 /api/auth/me 同口径——Bearer 优先，cookie accessToken 兜底。
//
// 重复作答语义（定死）：全记录，不覆盖不取最高——每次到达服务端的提交落一行。
// 页面侧靠 localStorage 防重标记 quiz_attempt_posted::<slug> 挡掉同机同卷的重复
// 上报；换机/换浏览器/清存档后的重答视为新尝试（教师按时间序列看成长轨迹）。
// 若将来要"一卷一分"，在查询侧按 (userId, quizId) 取 latest/max，不在这里合并。

const MAX_PAYLOAD_CHARS = 60_000;

async function resolveUserId(request: Request): Promise<string | null> {
  const authorization = request.headers.get('authorization');
  let token = '';
  if (authorization?.startsWith('Bearer ')) {
    token = authorization.substring(7);
  } else {
    const cookieHeader = request.headers.get('cookie') ?? '';
    for (const part of cookieHeader.split(';')) {
      const [key, ...rest] = part.trim().split('=');
      if (key === 'accessToken') { token = rest.join('='); break; }
    }
  }
  if (!token) return null;
  const payload = await verifyToken(token);
  return payload?.userId ?? null;
}

export async function POST(request: Request): Promise<NextResponse> {
  const userId = await resolveUserId(request);
  if (!userId) {
    return NextResponse.json({ error: '未授权' }, { status: 401 });
  }

  let body: {
    quizId?: string;
    quizVersion?: string;
    score?: number;
    totalQuestions?: number;
    correctAnswers?: number;
    timeSpentSec?: number;
    duration?: number;
    startedAt?: string;
    payload?: unknown;
    detail?: unknown;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: '非法的 JSON' }, { status: 400 });
  }

  const quizId = typeof body.quizId === 'string' ? body.quizId.trim() : '';
  if ((!quizId.startsWith('static:') && !quizId.startsWith('game:')) || quizId.length > 200) {
    return NextResponse.json({ error: 'quizId 必须以 static: 或 game: 前缀命名' }, { status: 400 });
  }
  const fullQuizId = body.quizVersion
    ? `${quizId}#${String(body.quizVersion).slice(0, 80)}`
    : quizId;

  const clamp = (v: unknown, lo: number, hi: number): number =>
    Math.min(hi, Math.max(lo, Number.isFinite(Number(v)) ? Number(v) : 0));

  const score = clamp(body.score, 0, 10000);
  const totalQuestions = Math.round(clamp(body.totalQuestions, 0, 5000));
  const correctAnswers = Math.round(clamp(body.correctAnswers, 0, totalQuestions));
  const timeSpent = Math.round(clamp(body.timeSpentSec ?? body.duration, 0, 86400));
  const started = body.startedAt && !Number.isNaN(Date.parse(body.startedAt))
    ? new Date(body.startedAt)
    : new Date(Date.now() - timeSpent * 1000);

  let answersJson = '{}';
  try {
    answersJson = JSON.stringify(body.payload ?? body.detail ?? {}).slice(0, MAX_PAYLOAD_CHARS);
  } catch { /* 忽略不可序列化 */ }

  const attempt = await prisma.quizAttempt.create({
    data: {
      userId,
      quizId: fullQuizId,
      score,
      totalQuestions,
      correctAnswers,
      timeSpent,
      answers: answersJson,
      startedAt: started,
      completedAt: new Date(),
    },
    select: { id: true },
  });

  if (quizId.startsWith('game:')) {
    void Promise.resolve()
      .then(() => checkAndUpdateAchievements(userId, 'quiz'))
      .catch(() => {});
  }

  return NextResponse.json({ success: true, attemptId: attempt.id });
}
