import { NextRequest } from 'next/server';
import { GET } from '@/app/api/teacher/aligned-mock-stats/route';
import { verifyToken } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

jest.mock('@/lib/auth', () => ({
  verifyToken: jest.fn(),
}));

const mockVerifyToken = verifyToken as jest.MockedFunction<typeof verifyToken>;
const mockPrisma = prisma as unknown as {
  classGroup: { findMany: jest.Mock };
  classEnrollment: { findMany: jest.Mock };
  learningEvent: { findMany: jest.Mock };
};

function makeReq(url: string, token: string | null): NextRequest {
  return new NextRequest(url, {
    method: 'GET',
    headers: token ? { authorization: `Bearer ${token}` } : {},
  });
}

describe('GET /api/teacher/aligned-mock-stats', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockVerifyToken.mockResolvedValue({ userId: 'teacher-1', email: 'sun@qust.edu.cn', role: 'TEACHER' });
    mockPrisma.classGroup.findMany.mockResolvedValue([
      { id: 'c-0872', name: '0872-001', courseName: '0872 微控制器', semester: '2026-2027-1' },
      { id: 'c-3084', name: '3084-001', courseName: '3084 微控制器', semester: '2026-2027-1' },
    ]);
    mockPrisma.classEnrollment.findMany.mockResolvedValue([
      { classId: 'c-0872', userId: 's1', user: { id: 's1', name: '张三', username: '2401', studentId: '2401' } },
      { classId: 'c-0872', userId: 's2', user: { id: 's2', name: '李四', username: '2402', studentId: '2402' } },
      { classId: 'c-0872', userId: 's3', user: { id: 's3', name: '王五', username: '2403', studentId: '2403' } },
      { classId: 'c-3084', userId: 's4', user: { id: 's4', name: '赵六', username: '2404', studentId: '2404' } },
    ]);
    mockPrisma.learningEvent.findMany.mockResolvedValue([
      // s1 两次提交 c0872-s1（以最新一次 85 计）
      {
        userId: 's1',
        classId: 'c-0872',
        targetId: 'c0872-s1',
        progress: 24,
        metadata: JSON.stringify({ paperId: 'c0872-s1', stage: 'mcq' }),
        createdAt: new Date('2026-12-16T10:00:00Z'),
      },
      {
        userId: 's1',
        classId: 'c-0872',
        targetId: 'c0872-s1',
        progress: 85,
        metadata: JSON.stringify({ paperId: 'c0872-s1', stage: 'final' }),
        createdAt: new Date('2026-12-16T10:20:00Z'),
      },
      // s2 一次 final 提交 65
      {
        userId: 's2',
        classId: 'c-0872',
        targetId: 'c0872-s1',
        progress: 65,
        metadata: JSON.stringify({ paperId: 'c0872-s1', stage: 'final' }),
        createdAt: new Date('2026-12-16T10:25:00Z'),
      },
      // s3 仅交客观题 20 分
      {
        userId: 's3',
        classId: 'c-0872',
        targetId: 'c0872-s2',
        progress: 20,
        metadata: JSON.stringify({ paperId: 'c0872-s2', stage: 'mcq' }),
        createdAt: new Date('2026-12-16T10:30:00Z'),
      },
    ]);
  });

  it('无令牌或令牌无效返回 401', async () => {
    const missing = await GET(makeReq('http://localhost:3000/api/teacher/aligned-mock-stats', null));
    expect(missing.status).toBe(401);

    mockVerifyToken.mockResolvedValueOnce(null);
    const bad = await GET(makeReq('http://localhost:3000/api/teacher/aligned-mock-stats', 'bad'));
    expect(bad.status).toBe(401);
  });

  it('学生身份访问返回 403 且不读库', async () => {
    mockVerifyToken.mockResolvedValueOnce({ userId: 's1', email: 's1@qust.edu.cn', role: 'STUDENT' });
    const denied = await GET(makeReq('http://localhost:3000/api/teacher/aligned-mock-stats', 'student-jwt'));
    expect(denied.status).toBe(403);
    expect(mockPrisma.classGroup.findMany).not.toHaveBeenCalled();
    expect(mockPrisma.learningEvent.findMany).not.toHaveBeenCalled();
  });

  it('教师按班与按卷正确聚合去重人数、终交次数、平均分与中位分（取学生最新成绩）', async () => {
    const res = await GET(makeReq('http://localhost:3000/api/teacher/aligned-mock-stats', 'teacher-jwt'));
    expect(res.status).toBe(200);
    const data = await res.json();

    expect(data.classes).toHaveLength(2);
    const cls872 = data.classes.find((c: { classId: string }) => c.classId === 'c-0872');
    expect(cls872.rosterCount).toBe(3);
    expect(cls872.distinctStudents).toBe(3);
    expect(cls872.finalSubmissions).toBe(2);
    // latest scores in c-0872: s1=85, s2=65, s3=20 -> avg=(85+65+20)/3=56.7, median=65
    expect(cls872.averageScore).toBe(56.7);
    expect(cls872.medianScore).toBe(65);

    const s1Paper = cls872.papers.find((p: { paperId: string }) => p.paperId === 'c0872-s1');
    expect(s1Paper).toEqual({
      paperId: 'c0872-s1',
      distinctStudents: 2,
      finalSubmissions: 2,
      averageScore: 75,
      medianScore: 75,
    });

    const s2Paper = cls872.papers.find((p: { paperId: string }) => p.paperId === 'c0872-s2');
    expect(s2Paper).toEqual({
      paperId: 'c0872-s2',
      distinctStudents: 1,
      finalSubmissions: 0,
      averageScore: 20,
      medianScore: 20,
    });

    const cls3084 = data.classes.find((c: { classId: string }) => c.classId === 'c-3084');
    expect(cls3084.rosterCount).toBe(1);
    expect(cls3084.distinctStudents).toBe(0);
    expect(cls3084.averageScore).toBeNull();
    expect(cls3084.medianScore).toBeNull();
  });
});
