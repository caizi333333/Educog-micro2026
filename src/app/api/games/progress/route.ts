import { NextResponse } from 'next/server';
import { verifyToken } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export interface GameProgressSummary {
  bestScore: number;
  bestStars: number;
  attempts: number;
  lastPlayedAt: string;
}

async function resolveUserId(request: Request): Promise<string | null> {
  const authorization = request.headers.get('authorization');
  let token = '';
  if (authorization?.startsWith('Bearer ')) {
    token = authorization.substring(7);
  } else {
    const cookieHeader = request.headers.get('cookie') ?? '';
    for (const part of cookieHeader.split(';')) {
      const [key, ...rest] = part.trim().split('=');
      if (key === 'accessToken') {
        token = rest.join('=');
        break;
      }
    }
  }
  if (!token) return null;
  const payload = await verifyToken(token);
  return payload?.userId ?? null;
}

function starsFromScore(score: number): number {
  if (score >= 90) return 3;
  if (score >= 75) return 2;
  if (score >= 60) return 1;
  return 0;
}

function parseStars(answersJson: string, score: number): number {
  try {
    const parsed = JSON.parse(answersJson) as { stars?: unknown; detail?: { stars?: unknown } };
    const raw = parsed?.stars ?? parsed?.detail?.stars;
    if (typeof raw === 'number' && Number.isFinite(raw)) {
      return Math.max(0, Math.min(3, Math.round(raw)));
    }
  } catch {
    // ignore malformed json
  }
  return starsFromScore(score);
}

export async function GET(request: Request): Promise<NextResponse> {
  const userId = await resolveUserId(request);
  if (!userId) {
    return NextResponse.json({ error: '未授权' }, { status: 401 });
  }

  const rows = await prisma.quizAttempt.findMany({
    where: {
      userId,
      quizId: { startsWith: 'game:' },
    },
    orderBy: { completedAt: 'desc' },
    select: {
      quizId: true,
      score: true,
      timeSpent: true,
      answers: true,
      completedAt: true,
    },
  });

  const progress: Record<string, GameProgressSummary> = {};
  for (const row of rows) {
    const slug = row.quizId.replace(/^game:/, '').split('#')[0]?.trim();
    if (!slug) continue;
    const stars = parseStars(row.answers, row.score);
    const iso = row.completedAt.toISOString();
    const existing = progress[slug];
    if (!existing) {
      progress[slug] = {
        bestScore: Math.round(row.score),
        bestStars: stars,
        attempts: 1,
        lastPlayedAt: iso,
      };
    } else {
      existing.bestScore = Math.max(existing.bestScore, Math.round(row.score));
      existing.bestStars = Math.max(existing.bestStars, stars);
      existing.attempts += 1;
      if (iso > existing.lastPlayedAt) {
        existing.lastPlayedAt = iso;
      }
    }
  }

  return NextResponse.json({ progress });
}
