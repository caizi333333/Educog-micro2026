import { NextRequest } from 'next/server';

jest.mock('next/server', () => {
  const NextResponse = Object.assign(
    jest.fn(),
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
jest.mock('@/lib/classroom', () => ({ getAccessibleClassIds: jest.fn() }));
jest.mock('@/lib/prisma', () => ({
  prisma: {
    assignment: { findUnique: jest.fn() },
    assignmentSubmission: { findUnique: jest.fn(), create: jest.fn() },
    classEnrollment: { findFirst: jest.fn() },
  },
}));

import { POST as paperEntry } from '@/app/api/teacher/assignments/[id]/paper/route';
import { verifyToken } from '@/lib/auth';
import { getAccessibleClassIds } from '@/lib/classroom';
import { prisma } from '@/lib/prisma';

const mockVerifyToken = verifyToken as jest.Mock;
const mockAccessible = getAccessibleClassIds as jest.Mock;
const mockPrisma = prisma as unknown as {
  assignment: { findUnique: jest.Mock };
  assignmentSubmission: { findUnique: jest.Mock; create: jest.Mock };
  classEnrollment: { findFirst: jest.Mock };
};

function req(body: unknown, token = 't') {
  return new NextRequest('http://localhost/api/teacher/assignments/a1/paper', {
    method: 'POST',
    headers: { authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
}

describe('POST /api/teacher/assignments/[id]/paper 线下纸质卷录入', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockVerifyToken.mockResolvedValue({ userId: 't1', role: 'TEACHER', sid: 'x' });
    mockAccessible.mockResolvedValue(['c1']);
    mockPrisma.assignment.findUnique.mockResolvedValue({ classId: 'c1', totalScore: 100 });
    mockPrisma.classEnrollment.findFirst.mockResolvedValue({ id: 'en1' });
    mockPrisma.assignmentSubmission.findUnique.mockResolvedValue(null);
    mockPrisma.assignmentSubmission.create.mockResolvedValue({ id: 's1', userId: 'u1', totalScore: 88, status: 'GRADED', channel: 'paper' });
  });

  it('正常录入：channel=paper、GRADED、所给分即总分', async () => {
    const res = await paperEntry(req({ userId: 'u1', score: 88, feedback: '纸质报告完整' }), {
      params: Promise.resolve({ id: 'a1' }),
    });
    expect(res.status).toBe(201);
    const data = mockPrisma.assignmentSubmission.create.mock.calls[0][0].data;
    expect(data.channel).toBe('paper');
    expect(data.status).toBe('GRADED');
    expect(data.totalScore).toBe(88);
    expect(data.objectiveScore).toBeNull();
  });

  it('学生角色不能录入', async () => {
    mockVerifyToken.mockResolvedValue({ userId: 's1', role: 'STUDENT', sid: 'x' });
    const res = await paperEntry(req({ userId: 'u1', score: 80 }), { params: Promise.resolve({ id: 'a1' }) });
    expect(res.status).toBe(403);
  });

  it('越权班级拒绝', async () => {
    mockAccessible.mockResolvedValue(['other']);
    const res = await paperEntry(req({ userId: 'u1', score: 80 }), { params: Promise.resolve({ id: 'a1' }) });
    expect(res.status).toBe(403);
  });

  it('超满分拒绝；已有提交 409', async () => {
    const res = await paperEntry(req({ userId: 'u1', score: 120 }), { params: Promise.resolve({ id: 'a1' }) });
    expect(res.status).toBe(400);
    mockPrisma.assignmentSubmission.findUnique.mockResolvedValue({ id: 'old' });
    const res2 = await paperEntry(req({ userId: 'u1', score: 80 }), { params: Promise.resolve({ id: 'a1' }) });
    expect(res2.status).toBe(409);
  });

  it('非本班学生拒绝', async () => {
    mockPrisma.classEnrollment.findFirst.mockResolvedValue(null);
    const res = await paperEntry(req({ userId: 'u1', score: 80 }), { params: Promise.resolve({ id: 'a1' }) });
    expect(res.status).toBe(400);
  });
});
