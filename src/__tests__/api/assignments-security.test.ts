import { NextRequest } from 'next/server';

jest.mock('next/server', () => {
  const NextResponse = Object.assign(
    jest.fn().mockImplementation((body, options) => ({
      status: options?.status ?? 200,
      headers: new Headers(options?.headers),
      text: jest.fn().mockResolvedValue(body ?? ''),
      json: jest.fn().mockImplementation(async () => JSON.parse(body ?? '{}')),
    })),
    {
      json: jest.fn().mockImplementation((data, options) => ({
        status: options?.status ?? 200,
        headers: new Headers(options?.headers),
        text: jest.fn().mockResolvedValue(JSON.stringify(data)),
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
    cookies: {
      get: jest.fn().mockReturnValue(undefined),
      getAll: jest.fn().mockReturnValue([]),
    },
    json: jest.fn().mockImplementation(async () => {
      if (typeof options?.body === 'string') return JSON.parse(options.body);
      return options?.body ?? {};
    }),
  }));

  return { NextRequest, NextResponse };
});

jest.mock('@/lib/auth', () => ({
  verifyToken: jest.fn(),
}));

jest.mock('@/lib/classroom', () => ({
  getAccessibleClassIds: jest.fn(),
}));

jest.mock('@/lib/achievement-checker', () => ({
  checkAndUpdateAchievements: jest.fn().mockResolvedValue([]),
}));

jest.mock('@/lib/prisma', () => ({
  prisma: {
    assignment: {
      findUnique: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    assignmentSubmission: {
      findUnique: jest.fn(),
      create: jest.fn(),
    },
    classEnrollment: {
      findFirst: jest.fn(),
    },
    learningEvent: {
      create: jest.fn().mockResolvedValue({}),
    },
    userPointsTransaction: {
      create: jest.fn().mockResolvedValue({}),
    },
    user: {
      update: jest.fn().mockResolvedValue({}),
    },
    $transaction: jest.fn(async (cb: (tx: unknown) => Promise<unknown>) =>
      cb({
        userPointsTransaction: { create: jest.fn().mockResolvedValue({}) },
        user: { update: jest.fn().mockResolvedValue({}) },
      }),
    ),
  },
}));

import { PATCH, DELETE } from '@/app/api/teacher/assignments/[id]/route';
import { POST as submitAssignment } from '@/app/api/assignments/[id]/submit/route';
import { GET as getMiddlewareTest } from '@/app/api/middleware-test/route';
import { verifyToken } from '@/lib/auth';
import { getAccessibleClassIds } from '@/lib/classroom';
import { prisma } from '@/lib/prisma';

const mockVerifyToken = verifyToken as jest.Mock;
const mockAccessible = getAccessibleClassIds as jest.Mock;
const mockPrisma = prisma as unknown as {
  assignment: { findUnique: jest.Mock; update: jest.Mock; delete: jest.Mock };
  assignmentSubmission: { findUnique: jest.Mock; create: jest.Mock };
  classEnrollment: { findFirst: jest.Mock };
};

function makeReq(url: string, opts: { method?: string; token?: string; body?: unknown } = {}) {
  return new NextRequest(url, {
    method: opts.method ?? 'GET',
    headers: opts.token ? { authorization: `Bearer ${opts.token}` } : {},
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
}

describe('作业与管理端接口安全性与可靠性回归', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('PATCH / DELETE /api/teacher/assignments/[id]', () => {
    it('未认证与学生角色均无法修改或删除作业', async () => {
      const r401 = await PATCH(makeReq('http://localhost/api/teacher/assignments/a1', { method: 'PATCH' }), {
        params: Promise.resolve({ id: 'a1' }),
      });
      expect(r401.status).toBe(401);

      mockVerifyToken.mockResolvedValue({ userId: 'stu-1', email: 's@test', role: 'STUDENT', sid: 's1' });
      const r403 = await PATCH(
        makeReq('http://localhost/api/teacher/assignments/a1', {
          method: 'PATCH',
          token: 'tok',
          body: { status: 'CLOSED' },
        }),
        { params: Promise.resolve({ id: 'a1' }) },
      );
      expect(r403.status).toBe(403);

      const d403 = await DELETE(
        makeReq('http://localhost/api/teacher/assignments/a1', { method: 'DELETE', token: 'tok' }),
        { params: Promise.resolve({ id: 'a1' }) },
      );
      expect(d403.status).toBe(403);
    });

    it('禁止越权管理非本人名下班级的作业', async () => {
      mockVerifyToken.mockResolvedValue({ userId: 't1', email: 't@test', role: 'TEACHER', sid: 's1' });
      mockPrisma.assignment.findUnique.mockResolvedValue({
        classId: 'class-other',
        publishedAt: null,
        _count: { submissions: 0 },
      });
      mockAccessible.mockResolvedValue(['class-mine']);

      const res = await PATCH(
        makeReq('http://localhost/api/teacher/assignments/a1', {
          method: 'PATCH',
          token: 'tok',
          body: { status: 'PUBLISHED' },
        }),
        { params: Promise.resolve({ id: 'a1' }) },
      );
      expect(res.status).toBe(403);
    });

    it('允许任课教师将草稿发布为 PUBLISHED 并更新时间限制', async () => {
      mockVerifyToken.mockResolvedValue({ userId: 't1', email: 't@test', role: 'TEACHER', sid: 's1' });
      mockPrisma.assignment.findUnique.mockResolvedValue({
        classId: 'class-mine',
        publishedAt: null,
        _count: { submissions: 0 },
      });
      mockAccessible.mockResolvedValue(['class-mine']);
      mockPrisma.assignment.update.mockResolvedValue({
        id: 'a1',
        title: '作业1',
        description: null,
        status: 'PUBLISHED',
        deadline: new Date('2026-12-20T15:59:00.000Z'),
        publishedAt: new Date(),
      });

      const res = await PATCH(
        makeReq('http://localhost/api/teacher/assignments/a1', {
          method: 'PATCH',
          token: 'tok',
          body: { status: 'PUBLISHED', deadline: '2026-12-20T15:59:00.000Z' },
        }),
        { params: Promise.resolve({ id: 'a1' }) },
      );
      expect(res.status).toBe(200);
      expect(mockPrisma.assignment.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: 'PUBLISHED',
            publishedAt: expect.any(Date),
          }),
        }),
      );
    });

    it('已有学生提交时默认拒绝误删（409），带 ?force=1 才允许强制删除', async () => {
      mockVerifyToken.mockResolvedValue({ userId: 't1', email: 't@test', role: 'TEACHER', sid: 's1' });
      mockPrisma.assignment.findUnique.mockResolvedValue({
        classId: 'class-mine',
        publishedAt: new Date(),
        _count: { submissions: 12 },
      });
      mockAccessible.mockResolvedValue(['class-mine']);

      const blocked = await DELETE(
        makeReq('http://localhost/api/teacher/assignments/a1', { method: 'DELETE', token: 'tok' }),
        { params: Promise.resolve({ id: 'a1' }) },
      );
      expect(blocked.status).toBe(409);
      expect(mockPrisma.assignment.delete).not.toHaveBeenCalled();

      const forced = await DELETE(
        makeReq('http://localhost/api/teacher/assignments/a1?force=1', { method: 'DELETE', token: 'tok' }),
        { params: Promise.resolve({ id: 'a1' }) },
      );
      expect(forced.status).toBe(200);
      expect(mockPrisma.assignment.delete).toHaveBeenCalledWith({ where: { id: 'a1' } });
    });
  });

  describe('POST /api/assignments/[id]/submit 防护', () => {
    it('拒绝超大答案载荷（> 64KB）且不影响正常记录', async () => {
      mockVerifyToken.mockResolvedValue({ userId: 'stu-1', email: 's@test', role: 'STUDENT', sid: 's1' });
      const res = await submitAssignment(
        makeReq('http://localhost/api/assignments/a1/submit', {
          method: 'POST',
          token: 'tok',
          body: { answers: { q1: 'A'.repeat(70000) } },
        }),
        { params: Promise.resolve({ id: 'a1' }) },
      );
      expect(res.status).toBe(400);
      expect(mockPrisma.assignmentSubmission.create).not.toHaveBeenCalled();
    });

    it('并发重复提交触发 P2002 时优雅降级为 409 并回传原记录而非 500', async () => {
      mockVerifyToken.mockResolvedValue({ userId: 'stu-1', email: 's@test', role: 'STUDENT', sid: 's1' });
      mockPrisma.assignment.findUnique.mockResolvedValue({
        id: 'a1',
        title: '作业1',
        status: 'PUBLISHED',
        deadline: null,
        totalScore: 10,
        classId: 'c1',
        items: [{ id: 'q1', type: 'mcq', question: '题', options: ['对', '错'], answer: 0, score: 10 }],
      });
      mockPrisma.classEnrollment.findFirst.mockResolvedValue({ id: 'e1' });
      mockPrisma.assignmentSubmission.findUnique
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({
          id: 'sub-existing',
          objectiveScore: 10,
          totalScore: 10,
          status: 'GRADED',
          submittedAt: new Date(),
        });
      mockPrisma.assignmentSubmission.create.mockRejectedValue(Object.assign(new Error('Unique constraint'), { code: 'P2002' }));

      const res = await submitAssignment(
        makeReq('http://localhost/api/assignments/a1/submit', {
          method: 'POST',
          token: 'tok',
          body: { answers: { q1: 0 } },
        }),
        { params: Promise.resolve({ id: 'a1' }) },
      );
      expect(res.status).toBe(409);
      const body = await res.json();
      expect(body.data.id).toBe('sub-existing');
    });
  });

  describe('GET /api/middleware-test 纵深鉴权', () => {
    it('未授权或非管理员访问一律拒绝', async () => {
      const r401 = await getMiddlewareTest(makeReq('http://localhost/api/middleware-test'));
      expect(r401.status).toBe(401);

      mockVerifyToken.mockResolvedValue({ userId: 't1', email: 't@test', role: 'TEACHER', sid: 's1' });
      const r403 = await getMiddlewareTest(makeReq('http://localhost/api/middleware-test', { token: 'tok' }));
      expect(r403.status).toBe(403);
    });
  });
});
