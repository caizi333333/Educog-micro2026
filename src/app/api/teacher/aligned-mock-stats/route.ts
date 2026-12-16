import { NextResponse, type NextRequest } from 'next/server';
import { verifyToken } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { filterTeachingRoster, shouldCapSmokeTests } from '@/lib/current-term';
import { resolveTeachingScope } from '@/lib/teaching-scope';

type PaperStats = {
  paperId: string;
  distinctStudents: number;
  finalSubmissions: number;
  averageScore: number | null;
  medianScore: number | null;
};

type ClassStats = {
  classId: string;
  className: string;
  courseName: string | null;
  semester: string | null;
  rosterCount: number;
  distinctStudents: number;
  finalSubmissions: number;
  averageScore: number | null;
  medianScore: number | null;
  papers: PaperStats[];
};

function extractBearerOrCookieToken(request: NextRequest): string {
  const authorization = request.headers.get('authorization');
  if (authorization?.startsWith('Bearer ')) {
    return authorization.substring(7).trim();
  }
  return request.cookies?.get('accessToken')?.value?.trim() ?? '';
}

function parseEventStage(metadataRaw: string | null): 'mcq' | 'final' | null {
  if (!metadataRaw) return null;
  try {
    const parsed = JSON.parse(metadataRaw) as { stage?: unknown };
    if (parsed.stage === 'mcq' || parsed.stage === 'final') return parsed.stage;
  } catch {
    /* 忽略非 JSON 元数据 */
  }
  return null;
}

function computeStats(scores: number[]): { averageScore: number | null; medianScore: number | null } {
  if (scores.length === 0) return { averageScore: null, medianScore: null };
  const sum = scores.reduce((a, b) => a + b, 0);
  const averageScore = Math.round((sum / scores.length) * 10) / 10;
  const sorted = [...scores].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const rawMedian = sorted.length % 2 === 1
    ? sorted[mid]!
    : (sorted[mid - 1]! + sorted[mid]!) / 2;
  const medianScore = Math.round(rawMedian * 10) / 10;
  return { averageScore, medianScore };
}

function aggregatePaperStats(
  events: Array<{
    userId: string;
    targetId: string;
    progress: number | null;
    metadata: string | null;
  }>,
  paperIds: readonly string[],
): PaperStats[] {
  return paperIds.map((paperId) => {
    const rows = events.filter((ev) => ev.targetId === paperId);
    const students = new Set<string>();
    const latestByStudent = new Map<string, number>();
    let finalSubmissions = 0;

    for (const row of rows) {
      students.add(row.userId);
      if (parseEventStage(row.metadata) === 'final') {
        finalSubmissions += 1;
      }
      if (typeof row.progress === 'number' && Number.isFinite(row.progress)) {
        latestByStudent.set(row.userId, row.progress);
      }
    }

    const { averageScore, medianScore } = computeStats(Array.from(latestByStudent.values()));
    return {
      paperId,
      distinctStudents: students.size,
      finalSubmissions,
      averageScore,
      medianScore,
    };
  });
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    const token = extractBearerOrCookieToken(request);
    if (!token) {
      return NextResponse.json({ error: '未授权' }, { status: 401 });
    }
    const payload = await verifyToken(token);
    if (!payload) {
      return NextResponse.json({ error: '令牌无效' }, { status: 401 });
    }
    if (payload.role !== 'TEACHER' && payload.role !== 'ADMIN') {
      return NextResponse.json({ error: '权限不足' }, { status: 403 });
    }

    const searchParams = new URL(request.url).searchParams;
    const resolvedScope = await resolveTeachingScope(payload, searchParams);
    if (!resolvedScope.ok) {
      return NextResponse.json({ error: resolvedScope.error }, { status: resolvedScope.status });
    }

    const classes = resolvedScope.value.classes;
    const classIds = classes.map((c) => c.id);

    if (classIds.length === 0) {
      return NextResponse.json({
        classes: [],
        papers: aggregatePaperStats([], ['c0872-s1', 'c0872-s2', 'c3084-s1', 'c3084-s2']),
      });
    }

    const [enrollments, rawEvents] = await Promise.all([
      prisma.classEnrollment.findMany({
        where: {
          classId: { in: classIds },
          role: 'STUDENT',
          status: 'ACTIVE',
          user: { role: 'STUDENT', status: 'ACTIVE' },
        },
        select: {
          classId: true,
          userId: true,
          user: { select: { id: true, name: true, username: true, studentId: true } },
        },
      }),
      prisma.learningEvent.findMany({
        where: {
          eventType: 'ALIGNED_MOCK_SUBMIT',
          classId: { in: classIds },
        },
        select: {
          userId: true,
          classId: true,
          targetId: true,
          progress: true,
          metadata: true,
          createdAt: true,
        },
        orderBy: { createdAt: 'asc' },
      }),
    ]);

    const paperIds = ['c0872-s1', 'c0872-s2', 'c3084-s1', 'c3084-s2'] as const;
    const capSmoke = shouldCapSmokeTests(classes);
    const { rows: filteredEnrollments } = filterTeachingRoster(
      enrollments,
      (r) => ({ userId: r.userId, classId: r.classId, username: r.user.username }),
      capSmoke,
    );
    const rosterByClass = new Map<string, Set<string>>();
    for (const cls of classes) {
      const clsUsers = filteredEnrollments.filter((r) => r.classId === cls.id).map((r) => r.userId);
      rosterByClass.set(cls.id, new Set(clsUsers));
    }

    const classStats: ClassStats[] = classes.map((cls) => {
      const validUserIds = rosterByClass.get(cls.id) ?? new Set<string>();
      const clsEvents = rawEvents.filter(
        (ev) => ev.classId === cls.id && (validUserIds.size === 0 || validUserIds.has(ev.userId)),
      );
      const students = new Set<string>();
      const latestByStudent = new Map<string, number>();
      let finalSubmissions = 0;

      for (const ev of clsEvents) {
        students.add(ev.userId);
        if (parseEventStage(ev.metadata) === 'final') {
          finalSubmissions += 1;
        }
        if (typeof ev.progress === 'number' && Number.isFinite(ev.progress)) {
          latestByStudent.set(ev.userId, ev.progress);
        }
      }

      const { averageScore, medianScore } = computeStats(Array.from(latestByStudent.values()));
      return {
        classId: cls.id,
        className: cls.name,
        courseName: cls.courseName,
        semester: cls.semester,
        rosterCount: validUserIds.size,
        distinctStudents: students.size,
        finalSubmissions,
        averageScore,
        medianScore,
        papers: aggregatePaperStats(clsEvents, paperIds),
      };
    });

    const scopedEvents = rawEvents.filter((ev) => {
      if (!ev.classId) return false;
      const valid = rosterByClass.get(ev.classId);
      return !valid || valid.size === 0 || valid.has(ev.userId);
    });

    return NextResponse.json({
      classes: classStats,
      papers: aggregatePaperStats(scopedEvents, paperIds),
    });
  } catch (error) {
    console.error('获取对位模拟完成统计失败:', error);
    return NextResponse.json({ error: '获取统计数据失败' }, { status: 500 });
  }
}
