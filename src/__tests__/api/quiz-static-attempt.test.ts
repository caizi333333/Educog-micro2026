import { POST as postStaticAttempt } from '@/app/api/quiz/static-attempt/route';
import { verifyToken } from '@/lib/auth';
import {
  setupAuthMock,
  createMockNextRequest,
} from '../utils/test-mocks';

jest.mock('@/lib/auth');
jest.mock('@/lib/prisma', () => ({
  prisma: {
    quizAttempt: {
      create: jest.fn(),
    },
  },
}));

import { prisma } from '@/lib/prisma';
const mockVerifyToken = verifyToken as jest.MockedFunction<typeof verifyToken>;
const mockCreate = prisma.quizAttempt.create as jest.Mock;

const BODY = {
  quizId: 'static:u4-quiz-51',
  quizVersion: '0872_quiz_v5_2026',
  score: 86,
  totalQuestions: 51,
  correctAnswers: 43,
  timeSpentSec: 620,
  payload: { v: 5, state: { submitted: true, answers: { q1: 'A' } } },
};

const post = (headers: Record<string, string>, body: unknown = BODY) =>
  postStaticAttempt(
    createMockNextRequest('http://localhost/api/quiz/static-attempt', {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    }) as never
  );

beforeEach(() => {
  jest.clearAllMocks();
  mockCreate.mockResolvedValue({ id: 'att-1' });
});

describe('POST /api/quiz/static-attempt', () => {
  it('未携带令牌 → 401', async () => {
    setupAuthMock(mockVerifyToken, null);
    const res = await post({});
    expect(res.status).toBe(401);
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it('Bearer 令牌有效 → 落一条 QuizAttempt（static: 前缀+版本号）', async () => {
    setupAuthMock(mockVerifyToken, { userId: 'stu-1' } as never);
    const res = await post({ authorization: 'Bearer tk' });
    expect(res.status).toBe(200);
    expect(mockCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: 'stu-1',
        quizId: 'static:u4-quiz-51#0872_quiz_v5_2026',
        score: 86,
        totalQuestions: 51,
        correctAnswers: 43,
        timeSpent: 620,
      }),
      select: { id: true },
    });
    const answers = JSON.parse(mockCreate.mock.calls[0][0].data.answers);
    expect(answers.state.submitted).toBe(true);
  });

  it('cookie accessToken 兜底 → 200（静态页身份桥走 cookie）', async () => {
    setupAuthMock(mockVerifyToken, { userId: 'stu-2' } as never);
    const res = await post({ cookie: 'accessToken=tk-cookie' });
    expect(res.status).toBe(200);
    expect(mockCreate.mock.calls[0][0].data.userId).toBe('stu-2');
  });

  it('quizId 缺 static: 或 game: 前缀 → 400 拒写', async () => {
    setupAuthMock(mockVerifyToken, { userId: 'stu-1' } as never);
    const res = await post({ authorization: 'Bearer tk' }, { ...BODY, quizId: 'native-quiz-1' });
    expect(res.status).toBe(400);
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it('game: 前缀 + duration/detail 别名 → 200 落库', async () => {
    setupAuthMock(mockVerifyToken, { userId: 'stu-3' } as never);
    const res = await post(
      { authorization: 'Bearer tk' },
      {
        quizId: 'game:u5-timer-minesweeper',
        quizVersion: 'v1',
        score: 94,
        totalQuestions: 3,
        correctAnswers: 3,
        duration: 48,
        detail: { stars: 3, level: 1, totalLevels: 3 },
      }
    );
    expect(res.status).toBe(200);
    expect(mockCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: 'stu-3',
        quizId: 'game:u5-timer-minesweeper#v1',
        score: 94,
        totalQuestions: 3,
        correctAnswers: 3,
        timeSpent: 48,
      }),
      select: { id: true },
    });
    const savedAnswers = JSON.parse(mockCreate.mock.calls[0][0].data.answers);
    expect(savedAnswers.stars).toBe(3);
  });

  it('字段越界钳制 + 非法 startedAt 回退 → 仍落库', async () => {
    setupAuthMock(mockVerifyToken, { userId: 'stu-1' } as never);
    const res = await post({ authorization: 'Bearer tk' }, {
      quizId: 'static:x', score: -5, totalQuestions: 99999,
      correctAnswers: 99999, timeSpentSec: -1, startedAt: 'not-a-date',
      payload: {},
    });
    expect(res.status).toBe(200);
    const d = mockCreate.mock.calls[0][0].data;
    expect(d.score).toBe(0);
    expect(d.totalQuestions).toBe(5000);
    expect(d.correctAnswers).toBe(5000);
    expect(d.timeSpent).toBe(0);
    expect(d.quizId).toBe('static:x');
  });

  it('超长答卷 payload 截断到 60k 字符', async () => {
    setupAuthMock(mockVerifyToken, { userId: 'stu-1' } as never);
    const res = await post({ authorization: 'Bearer tk' }, {
      ...BODY, payload: { blob: 'x'.repeat(200_000) },
    });
    expect(res.status).toBe(200);
    expect(mockCreate.mock.calls[0][0].data.answers.length).toBeLessThanOrEqual(60_000);
  });
});
