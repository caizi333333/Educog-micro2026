import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { verifyWorkshopSessionToken, workshopCorsHeaders } from '@/lib/workshop-auth';
import { awardDailyLogin, awardTimeMilestones } from '@/lib/study-points';
import { campusDayBounds } from '@/lib/campus-time';

// 心智工坊心跳事件：单条最多计 5 分钟，防止客户端时钟/伪造拖时长刷分
const WORKSHOP_HEARTBEAT_MAX_SECONDS = 300;
// 每日（北京时间）工坊计时上限 4 小时：足够一整天的真实实验课，同时封死挂机刷分天花板
const WORKSHOP_DAILY_CREDIT_CAP_SECONDS = 4 * 60 * 60;
// 工坊学习时长挂在合成行 (moduleId='workshop', chapterId='workshop') 的 LearningProgress 上，
// 与课程模块行互不干扰，但 awardTimeMilestones 按全行汇总，工坊时长自然并入平台小时阶梯。
const WORKSHOP_PROGRESS_MODULE = 'workshop';
const WORKSHOP_PROGRESS_CHAPTER = 'workshop';

interface WorkshopPointsResult {
  dailyLoginAwarded: boolean;
  timePointsAwarded: number;
  workshopSecondsAdded: number;
}

async function settleWorkshopPoints(
  userId: string,
  events: Array<{ eventType: string; duration: number | null }>,
): Promise<WorkshopPointsResult> {
  const result: WorkshopPointsResult = { dailyLoginAwarded: false, timePointsAwarded: 0, workshopSecondsAdded: 0 };
  const now = new Date();

  if (events.some((e) => e.eventType === 'workshop.session_start')) {
    try {
      const daily = await awardDailyLogin(userId, now, 'workshop');
      result.dailyLoginAwarded = daily.awarded || daily.duplicate;
    } catch (error) {
      console.error('[workshop/points] daily login award failed:', error);
    }
  }

  const rawHeartbeatSeconds = events
    .filter((e) => e.eventType === 'workshop.heartbeat' && typeof e.duration === 'number')
    .reduce((sum, e) => sum + Math.min(Math.max(0, e.duration ?? 0), WORKSHOP_HEARTBEAT_MAX_SECONDS), 0);
  if (rawHeartbeatSeconds <= 0) return result;

  // 当日已计时长（以入馆的 LearningEvent 为准），超出每日上限的部分不计分。
  // 事件仍写入 LearningEvent 供教师端看活跃度，只是不再产生时长积分。
  // 注意：本批事件在上面的 createMany 已落库，统计里包含本批，需先减掉再算额度。
  let heartbeatSeconds = rawHeartbeatSeconds;
  try {
    const { start, end } = campusDayBounds(now);
    const todays = await prisma.learningEvent.findMany({
      where: {
        userId,
        eventType: 'workshop.heartbeat',
        createdAt: { gte: start, lt: end },
      },
      select: { duration: true },
    });
    const cappedSum = (rows: Array<{ duration: number | null }>) =>
      rows.reduce((sum, row) => sum + Math.min(Math.max(0, row.duration ?? 0), WORKSHOP_HEARTBEAT_MAX_SECONDS), 0);
    const creditedIncludingBatch = cappedSum(todays);
    const creditedBeforeBatch = Math.max(0, creditedIncludingBatch - rawHeartbeatSeconds);
    const allowance = Math.max(0, WORKSHOP_DAILY_CREDIT_CAP_SECONDS - creditedBeforeBatch);
    heartbeatSeconds = Math.min(rawHeartbeatSeconds, allowance);
  } catch (error) {
    console.error('[workshop/points] daily cap check failed:', error);
  }
  if (heartbeatSeconds <= 0) return result;

  try {
    const before = await prisma.learningProgress.aggregate({
      where: { userId },
      _sum: { timeSpent: true },
    });
    const previousTotal = Math.max(0, before._sum.timeSpent ?? 0);

    await prisma.learningProgress.upsert({
      where: {
        userId_moduleId_chapterId: {
          userId,
          moduleId: WORKSHOP_PROGRESS_MODULE,
          chapterId: WORKSHOP_PROGRESS_CHAPTER,
        },
      },
      create: {
        userId,
        moduleId: WORKSHOP_PROGRESS_MODULE,
        chapterId: WORKSHOP_PROGRESS_CHAPTER,
        status: 'IN_PROGRESS',
        progress: 0,
        timeSpent: heartbeatSeconds,
        startedAt: now,
        lastAccessAt: now,
      },
      update: {
        timeSpent: { increment: heartbeatSeconds },
        lastAccessAt: now,
      },
    });

    result.workshopSecondsAdded = heartbeatSeconds;
    result.timePointsAwarded = await awardTimeMilestones(userId, previousTotal, previousTotal + heartbeatSeconds);
  } catch (error) {
    console.error('[workshop/points] time tracking failed:', error);
  }
  return result;
}

export const dynamic = 'force-dynamic';

const eventSchema = z.object({
  eventType: z.string().min(1).max(64),
  targetType: z.string().min(1).max(64),
  targetId: z.string().max(128).optional(),
  duration: z.number().int().min(0).max(24 * 60 * 60).optional(),
  progress: z.number().int().min(0).max(100).optional(),
  clientTime: z.string().max(64).optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

const eventsRequestSchema = z.object({
  token: z.string().min(10).max(4096),
  events: z.array(eventSchema).min(1).max(50),
});

function cleanString(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, max) : null;
}

function parseClientTime(value: string | undefined): Date | null {
  if (!value) return null;
  const time = new Date(value);
  return Number.isNaN(time.getTime()) ? null : time;
}

function sanitizeMetadata(value: Record<string, unknown> | undefined): string | null {
  if (!value) return null;
  try {
    const json = JSON.stringify(value);
    return json.length <= 8000 ? json : null;
  } catch {
    return null;
  }
}

/** 心智工坊事件统一归入 workshop.* 命名空间，便于教师端筛选统计。 */
function normalizeEventType(eventType: string): string {
  const cleaned = eventType.trim();
  return cleaned.startsWith('workshop.') ? cleaned : `workshop.${cleaned}`;
}

export async function OPTIONS(request: NextRequest): Promise<NextResponse> {
  return new NextResponse(null, { status: 204, headers: workshopCorsHeaders(request.headers.get('origin')) });
}

/**
 * POST /api/workshop/events
 * 心智工坊学习事件批量上报，写入 LearningEvent（classId 取登录时的班级快照）。
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  const origin = request.headers.get('origin');
  const cors = workshopCorsHeaders(origin);
  try {
    const body = await request.json().catch(() => null);
    const parsed = eventsRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: '请求参数无效' }, { status: 400, headers: cors });
    }

    const session = verifyWorkshopSessionToken(parsed.data.token);
    if (!session) {
      return NextResponse.json({ error: '会话已过期，请从心智育才重新进入心智工坊' }, { status: 401, headers: cors });
    }

    const rows = parsed.data.events
      .map((event) => {
        const targetType = cleanString(event.targetType, 64);
        if (!targetType) return null;
        return {
          userId: session.sub,
          classId: session.classId,
          eventType: normalizeEventType(event.eventType),
          targetType,
          targetId: cleanString(event.targetId, 128) || 'unknown',
          duration: event.duration ?? null,
          progress: event.progress ?? null,
          clientTime: parseClientTime(event.clientTime),
          metadata: sanitizeMetadata(event.metadata),
        };
      })
      .filter((row): row is NonNullable<typeof row> => row !== null);

    if (rows.length === 0) {
      return NextResponse.json({ error: '没有有效事件' }, { status: 400, headers: cors });
    }

    const result = await prisma.learningEvent.createMany({ data: rows });
    const points = await settleWorkshopPoints(session.sub, rows);
    return NextResponse.json({ ok: true, count: result.count, points }, { headers: cors });
  } catch (error) {
    console.error('[workshop/events]', error);
    return NextResponse.json({ error: '事件上报失败' }, { status: 500, headers: cors });
  }
}
