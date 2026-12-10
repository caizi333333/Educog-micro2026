import { NextRequest } from 'next/server';

jest.mock('next/server', () => {
  const NextResponse = Object.assign(
    jest.fn().mockImplementation((body, options) => ({
      status: options?.status ?? 200,
      headers: new Headers(options?.headers),
      json: jest.fn().mockImplementation(async () => JSON.parse(body ?? '{}')),
    })),
    {
      json: jest.fn().mockImplementation((data, options) => ({
        status: options?.status ?? 200,
        headers: new Headers(options?.headers),
        json: jest.fn().mockResolvedValue(data),
        data,
      })),
    },
  );

  const NextRequest = jest.fn().mockImplementation((url, options) => ({
    url,
    method: options?.method ?? 'GET',
    headers: {
      get: jest.fn().mockImplementation((key: string) => {
        const headers = options?.headers ?? {};
        return headers[key.toLowerCase()] ?? headers[key] ?? null;
      }),
    },
    cookies: { get: jest.fn().mockReturnValue(undefined), getAll: jest.fn().mockReturnValue([]) },
    json: jest.fn().mockImplementation(async () => {
      if (typeof options?.body === 'string') return JSON.parse(options.body);
      return options?.body ?? {};
    }),
  }));

  return { NextRequest, NextResponse };
});

jest.mock('@/lib/auth', () => ({ verifyToken: jest.fn() }));
jest.mock('@/lib/achievement-checker', () => ({
  checkAndUpdateAchievements: jest.fn().mockResolvedValue([]),
}));

jest.mock('@/lib/prisma', () => ({
  prisma: {
    assignment: { findUnique: jest.fn() },
    assignmentSubmission: { findUnique: jest.fn(), create: jest.fn() },
    classEnrollment: { findFirst: jest.fn() },
    userExperiment: { findFirst: jest.fn(), findMany: jest.fn() },
    learningEvent: { create: jest.fn().mockResolvedValue({}) },
    userPointsTransaction: { create: jest.fn().mockResolvedValue({}) },
    user: { update: jest.fn().mockResolvedValue({}), findUnique: jest.fn() },
    $transaction: jest.fn(async (cb: (tx: unknown) => Promise<unknown>) =>
      cb({
        userPointsTransaction: { create: jest.fn().mockResolvedValue({}) },
        user: { update: jest.fn().mockResolvedValue({}) },
      }),
    ),
  },
}));

import { parseLabGate, describeLabGate, labGateHint } from '@/lib/lab-gate';
import { POST as submitAssignment } from '@/app/api/assignments/[id]/submit/route';
import { verifyToken } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

const mockVerifyToken = verifyToken as jest.Mock;
const mockPrisma = prisma as unknown as {
  assignment: { findUnique: jest.Mock };
  assignmentSubmission: { findUnique: jest.Mock; create: jest.Mock };
  classEnrollment: { findFirst: jest.Mock };
  userExperiment: { findFirst: jest.Mock; findMany: jest.Mock };
};

function makeReq(opts: { token?: string; body?: unknown } = {}) {
  return new NextRequest('http://localhost/api/assignments/a1/submit', {
    method: 'POST',
    headers: opts.token ? { authorization: `Bearer ${opts.token}` } : {},
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
}

const baseAssignment = {
  id: 'a1',
  title: '实验报告',
  status: 'PUBLISHED',
  deadline: null,
  totalScore: 100,
  classId: 'c1',
  items: [{ id: 'q1', type: 'subjective', question: '实验步骤', score: 100 }],
  labGate: { experimentIds: ['exp04', 'exp07'], minSeconds: 180 },
};

describe('parseLabGate 解析', () => {
  it('合法门禁正常解析；非法/缺字段返回 null', () => {
    expect(parseLabGate(null)).toBeNull();
    expect(parseLabGate({})).toBeNull();
    expect(parseLabGate({ experimentIds: [] })).toBeNull();
    expect(parseLabGate({ experimentIds: ['exp04'] })).toEqual({ experimentIds: ['exp04'], minSeconds: 0 });
    expect(parseLabGate({ experimentIds: ['exp04', 42, ''], minSeconds: 180.7 })).toEqual({
      experimentIds: ['exp04'],
      minSeconds: 181,
    });
    expect(parseLabGate('exp04')).toBeNull();
  });

  it('describeLabGate 映射实验名；hint 文案含实验名与分钟数', () => {
    const gate = { experimentIds: ['exp04', 'exp07', 'expXX'], minSeconds: 180 };
    const info = describeLabGate(gate);
    expect(info.minMinutes).toBe(3);
    expect(info.titles[0]).toContain('数码管');
    expect(info.titles[1]).toContain('蜂鸣器');
    expect(info.titles[2]).toBe('expXX');
    const hint = labGateHint(gate);
    expect(hint).toContain('3 分钟');
    expect(hint).toContain('数码管');
  });
});

describe('实验门禁：提交拦截', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockVerifyToken.mockResolvedValue({ userId: 'stu-1', email: 's@t', role: 'STUDENT', sid: 's1' });
    mockPrisma.assignment.findUnique.mockResolvedValue(baseAssignment);
    mockPrisma.classEnrollment.findFirst.mockResolvedValue({ id: 'en1' });
    mockPrisma.assignmentSubmission.findUnique.mockResolvedValue(null);
    mockPrisma.assignmentSubmission.create.mockResolvedValue({
      id: 'sub1', objectiveScore: 0, totalScore: null, status: 'SUBMITTED', submittedAt: new Date(),
    });
  });

  it('无合格实验记录 → 403 且不入库', async () => {
    mockPrisma.userExperiment.findMany.mockResolvedValue([]);
    const res = await submitAssignment(makeReq({ token: 't', body: { answers: { q1: '步骤' } } }), {
      params: Promise.resolve({ id: 'a1' }),
    });
    expect(res.status).toBe(403);
    const body = (res as unknown as { data: { error: string } }).data;
    expect(body.error).toContain('仿真实验');
    expect(mockPrisma.assignmentSubmission.create).not.toHaveBeenCalled();
  });

  it('旧实验记录 lastCode 为空串且无工坊凭证 → 视为不合格', async () => {
    mockPrisma.userExperiment.findMany.mockResolvedValue([
      { experimentId: 'exp04', completedAt: new Date(), timeSpent: 600, lastCode: '   ', score: null, results: null },
    ]);
    const res = await submitAssignment(makeReq({ token: 't', body: { answers: { q1: 'x' } } }), {
      params: Promise.resolve({ id: 'a1' }),
    });
    expect(res.status).toBe(403);
  });

  it('旧实验记录有代码快照 → 正常提交走批改流', async () => {
    mockPrisma.userExperiment.findMany.mockResolvedValue([
      { experimentId: 'exp04', completedAt: new Date(), timeSpent: 300, lastCode: 'MOV P1,#0FFH', score: 80, results: null },
    ]);
    const res = await submitAssignment(makeReq({ token: 't', body: { answers: { q1: '步骤…' } } }), {
      params: Promise.resolve({ id: 'a1' }),
    });
    expect(res.status).toBe(201);
    expect(mockPrisma.assignmentSubmission.create).toHaveBeenCalled();
    // findMany 的 where 须限定实验范围、COMPLETED 与用时条件
    const where = mockPrisma.userExperiment.findMany.mock.calls[0][0].where;
    expect(where.status).toBe('COMPLETED');
    expect(where.experimentId.in).toEqual(['exp04', 'exp07']);
    expect(where.timeSpent.gte).toBe(180);
  });

  it('工坊完成记录无代码快照但带 workshop 凭证 → 视为合格', async () => {
    mockPrisma.userExperiment.findMany.mockResolvedValue([
      {
        experimentId: '32_lab5_e51_static_seg_asm',
        completedAt: new Date(),
        timeSpent: 200,
        lastCode: null,
        score: null,
        results: JSON.stringify({ channel: 'workshop', guideId: '32_lab5_e51_static_seg_asm', wallSec: 200 }),
      },
    ]);
    const gateAssignment = {
      ...baseAssignment,
      labGate: { experimentIds: ['32_lab5_e51_static_seg_asm'], minSeconds: 60 },
    };
    mockPrisma.assignment.findUnique.mockResolvedValue(gateAssignment);
    const res = await submitAssignment(makeReq({ token: 't', body: { answers: { q1: '步骤…' } } }), {
      params: Promise.resolve({ id: 'a1' }),
    });
    expect(res.status).toBe(201);
    expect(mockPrisma.assignmentSubmission.create).toHaveBeenCalled();
  });

  it('无门禁作业不受实验记录影响', async () => {
    mockPrisma.assignment.findUnique.mockResolvedValue({ ...baseAssignment, labGate: null });
    const res = await submitAssignment(makeReq({ token: 't', body: { answers: { q1: 'x' } } }), {
      params: Promise.resolve({ id: 'a1' }),
    });
    expect(res.status).toBe(201);
    expect(mockPrisma.userExperiment.findMany).not.toHaveBeenCalled();
  });
});
