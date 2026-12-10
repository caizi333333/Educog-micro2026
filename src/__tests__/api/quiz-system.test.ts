import { NextRequest } from 'next/server';
import { POST as submitQuiz } from '@/app/api/quiz/submit/route';
import { GET as getQuizHistory } from '@/app/api/quiz/history/route';
import { GET as getQuizQuestions } from '@/app/api/quiz/questions/route';
import { GET as getUserActivities } from '@/app/api/user/activities/route';
import { verifyToken } from '@/lib/auth';
import { 
  setupAuthMock,
  createMockNextRequest,
  setupPrismaMock
} from '../utils/test-mocks';
import { calculateQuizPoints } from '@/lib/points-system';
import { checkAchievementsForQuiz } from '@/lib/achievement-checker';
import { getComprehensiveQuestions, getFinalObjectiveQuestions, quizQuestions, type Question } from '@/lib/quiz-data';
import { quizExamScope } from '@/lib/exam-scope';
import { FINAL_OBJECTIVE_PAPER_LENGTH, FINAL_OBJECTIVE_SAMPLE_SEED, selectFinalObjectivePaper } from '@/lib/final-objective-sample';
import {
  ADDRESSING_TASK_PRESET,
  AI_LITERACY_QUESTION_IDS,
  getAddressingQuestionIds,
  getModuleIdForChapter,
} from '@/lib/lesson-tasks';

// Mock dependencies
jest.mock('@/lib/auth');
jest.mock('@/lib/prisma', () => ({
  prisma: {
    $transaction: jest.fn((fn) => fn(prisma)),
    quizAttempt: {
      create: jest.fn(),
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
      aggregate: jest.fn()
    },
    userActivity: {
      create: jest.fn(),
      findMany: jest.fn(),
    },
    userPointsTransaction: {
      create: jest.fn(),
      createMany: jest.fn()
    },
    user: {
      update: jest.fn()
    },
    learningProgress: {
      findUnique: jest.fn()
    },
    learningPath: {
      findFirst: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    classEnrollment: {
      findFirst: jest.fn()
    },
    learningEvent: {
      create: jest.fn()
    }
  }
}));
jest.mock('@/lib/points-system');
jest.mock('@/lib/achievement-checker');

import { prisma } from '@/lib/prisma';

const mockVerifyToken = verifyToken as jest.MockedFunction<typeof verifyToken>;
const mockPrisma = prisma as jest.Mocked<typeof prisma>;
const mockCalculateQuizPoints = calculateQuizPoints as jest.MockedFunction<typeof calculateQuizPoints>;
const mockCheckAchievementsForQuiz = checkAchievementsForQuiz as jest.MockedFunction<typeof checkAchievementsForQuiz>;

function classroomQuestionRequest(url: string): Request {
  return new Request(url, { headers: { authorization: 'Bearer teacher-token' } });
}

describe('Quiz System API Tests', () => {
  describe('GET /api/quiz/questions', () => {
    beforeEach(() => {
      mockVerifyToken.mockResolvedValue({
        userId: 'teacher-1',
        email: 'teacher@example.com',
        role: 'TEACHER',
        sid: 'session-1',
      });
    });

    it('rejects anonymous question requests', async () => {
      const response = await getQuizQuestions(new Request('http://localhost/api/quiz/questions'));
      expect(response.status).toBe(401);
    });

    it('rejects a student who is not enrolled in a class', async () => {
      mockVerifyToken.mockResolvedValue({
        userId: 'student-1',
        email: 'student@example.com',
        role: 'STUDENT',
        sid: 'session-2',
      });
      (mockPrisma.classEnrollment.findFirst as jest.Mock).mockResolvedValue(null);
      const response = await getQuizQuestions(classroomQuestionRequest('http://localhost/api/quiz/questions'));
      expect(response.status).toBe(403);
    });

    it('新增课件练习在交卷前保留出处但不公开答案和解析', async () => {
      const response = await getQuizQuestions(classroomQuestionRequest('http://localhost/api/quiz/questions?chapter=7'));
      const data = (await response.json()).data;
      const sourced = data.filter((question: Record<string, unknown>) => question.source);
      expect(sourced.length).toBeGreaterThan(0);
      expect(data.every((question: Record<string, unknown>) => !('correctAnswer' in question) && !('explanation' in question))).toBe(true);
    });
    it('学生题目接口不得返回答案，且首测复测题目不重复', async () => {
      const initial = await getQuizQuestions(classroomQuestionRequest('http://localhost/api/quiz/questions?topic=addressing-modes&mode=initial'));
      const retest = await getQuizQuestions(classroomQuestionRequest('http://localhost/api/quiz/questions?topic=addressing-modes&mode=retest'));
      const initialData = (await initial.json()).data;
      const retestData = (await retest.json()).data;
      expect(initialData).toHaveLength(7);
      expect(retestData).toHaveLength(7);
      expect(initialData.every((question: Record<string, unknown>) => !('correctAnswer' in question))).toBe(true);
      expect(retestData.every((question: Record<string, unknown>) => !('correctAnswer' in question))).toBe(true);
      const retestIds = new Set(retestData.map((question: { id: number }) => question.id));
      expect(initialData.some((question: { id: number }) => retestIds.has(question.id))).toBe(false);
    });

    it('综合测评默认隐藏期末拓展题，ext=1 返回完整抽样卷', async () => {
      const scopeText = (question: Question): string =>
        question.type === 'code-completion' ? `${question.questionText}\n${question.code}` : question.questionText;
      const isExam = (question: Question): boolean => quizExamScope(question.chapter, scopeText(question)) === 'exam';

      const response = await getQuizQuestions(classroomQuestionRequest('http://localhost/api/quiz/questions'));
      const body = await response.json();
      const expected = getComprehensiveQuestions();
      const examExpected = expected.filter(isExam);
      expect(body.data.map((question: { id: number }) => question.id)).toEqual(examExpected.map((question) => question.id));
      expect(body.extensionHidden).toBe(expected.length - examExpected.length);
      expect(body.data.length).toBeLessThan(quizQuestions.length);
      expect(body.data.every((question: Record<string, unknown>) => !('correctAnswer' in question))).toBe(true);

      const extResponse = await getQuizQuestions(classroomQuestionRequest('http://localhost/api/quiz/questions?ext=1'));
      const extBody = await extResponse.json();
      expect(extBody.data.map((question: { id: number }) => question.id)).toEqual(expected.map((question) => question.id));
      expect(extBody.extensionHidden).toBe(0);
    });

    it('按章练习默认隐藏期末拓展题，全拓展章节给出 extensionHidden', async () => {
      const scopeText = (question: Question): string =>
        question.type === 'code-completion' ? `${question.questionText}\n${question.code}` : question.questionText;
      const isExam = (question: Question): boolean => quizExamScope(question.chapter, scopeText(question)) === 'exam';

      const response = await getQuizQuestions(classroomQuestionRequest('http://localhost/api/quiz/questions?chapter=8'));
      const body = await response.json();
      const expected = quizQuestions.filter((question) => question.chapter === 8);
      const examExpected = expected.filter(isExam);
      expect(body.data.map((question: { id: number }) => question.id)).toEqual(examExpected.map((question) => question.id));
      expect(body.extensionHidden).toBe(expected.length - examExpected.length);
      expect(body.extensionHidden).toBeGreaterThan(0);

      // 单元 4 整章为拓展：默认空集 + extensionHidden>0；ext=1 全量返回
      const ch4 = await getQuizQuestions(classroomQuestionRequest('http://localhost/api/quiz/questions?chapter=4'));
      const ch4Body = await ch4.json();
      expect(ch4Body.data).toHaveLength(0);
      expect(ch4Body.extensionHidden).toBe(quizQuestions.filter((question) => question.chapter === 4).length);
      const ch4Ext = await getQuizQuestions(classroomQuestionRequest('http://localhost/api/quiz/questions?chapter=4&ext=1'));
      const ch4ExtBody = await ch4Ext.json();
      expect(ch4ExtBody.data).toHaveLength(quizQuestions.filter((question) => question.chapter === 4).length);
      expect(ch4ExtBody.extensionHidden).toBe(0);
    });

    it('按章练习仍返回该章全部题目，不走综合抽样', async () => {
      const response = await getQuizQuestions(classroomQuestionRequest('http://localhost/api/quiz/questions?chapter=1'));
      const data = (await response.json()).data;
      const expected = quizQuestions.filter((question) => question.chapter === 1);
      expect(data.map((question: { id: number }) => question.id)).toEqual(expected.map((question) => question.id));
      expect(data.length).toBeGreaterThan(getComprehensiveQuestions().length);
    });

    it('期末客观模拟返回蓝图卷且不泄露答案', async () => {
      const response = await getQuizQuestions(classroomQuestionRequest('http://localhost/api/quiz/questions?topic=final-objective'));
      const body = await response.json();
      const expected = getFinalObjectiveQuestions();
      expect(response.status).toBe(200);
      expect(body.questionSetVersion).toBe(FINAL_OBJECTIVE_SAMPLE_SEED);
      expect(body.sampleSize).toEqual({ questions: FINAL_OBJECTIVE_PAPER_LENGTH });
      expect(body.data.map((question: { id: number }) => question.id)).toEqual(expected.map((question) => question.id));
      expect(body.data).toHaveLength(FINAL_OBJECTIVE_PAPER_LENGTH);
      expect(body.data.every((question: Record<string, unknown>) => !('correctAnswer' in question) && !('explanation' in question))).toBe(true);
      // 2026-12-11 起判断题停出,卷面不应再有「正确/错误」两选项格式
      expect(body.data.filter((question: { options?: string[] }) => question.options?.join('|') === '正确|错误')).toHaveLength(0);
    });

    it('期末客观模拟支持自定义组卷种子：卷面与回显随种子而变', async () => {
      const seed = 'stest1234-abcd56';
      const expected = selectFinalObjectivePaper(quizQuestions, { seed }).map((pick) => pick.question);
      const response = await getQuizQuestions(classroomQuestionRequest(`http://localhost/api/quiz/questions?topic=final-objective&seed=${seed}`));
      const body = await response.json();
      expect(response.status).toBe(200);
      expect(body.questionSetVersion).toBe(seed);
      expect(body.sampleSize).toEqual({ questions: FINAL_OBJECTIVE_PAPER_LENGTH });
      expect(body.data.map((question: { id: number }) => question.id)).toEqual(expected.map((question) => question.id));
      // 与发布卷不全相同（大概率事件，本种子已实测不同）
      expect(body.data.map((question: { id: number }) => question.id)).not.toEqual(getFinalObjectiveQuestions().map((question) => question.id));
      // 无种子时回退发布卷（向后兼容）
      const fallback = await getQuizQuestions(classroomQuestionRequest('http://localhost/api/quiz/questions?topic=final-objective'));
      const fallbackBody = await fallback.json();
      expect(fallbackBody.questionSetVersion).toBe(FINAL_OBJECTIVE_SAMPLE_SEED);
    });

    it('AI素养情境测评应只返回五个10.5子节点题且不泄露答案', async () => {
      const response = await getQuizQuestions(classroomQuestionRequest('http://localhost/api/quiz/questions?topic=ai-literacy'));
      const data = (await response.json()).data;
      expect(response.status).toBe(200);
      expect(data.map((question: { id: number }) => question.id)).toEqual([...AI_LITERACY_QUESTION_IDS]);
      expect(data.every((question: Record<string, unknown>) => !('correctAnswer' in question))).toBe(true);
      expect(data.every((question: { ka: string }) => question.ka.startsWith('10.5.'))).toBe(true);
    });

    it.each([
      ['http://localhost/api/quiz/questions?topic=unknown', '测评主题不存在'],
      ['http://localhost/api/quiz/questions?mode=retest', '测评阶段必须与专项主题同时使用'],
      ['http://localhost/api/quiz/questions?mode=final-objective', '测评阶段无效'],
      ['http://localhost/api/quiz/questions?topic=final-objective&chapter=2', '专项测评与章节测评不能同时指定'],
      ['http://localhost/api/quiz/questions?topic=final-objective&seed=bad%20seed!', '组卷种子格式无效'],
      ['http://localhost/api/quiz/questions?chapter=3&seed=sabc-def1', '组卷种子只能与期末客观模拟同时使用'],
      ['http://localhost/api/quiz/questions?chapter=11', '章节编号必须为 1-10'],
      ['http://localhost/api/quiz/questions?topic=addressing-modes&chapter=3', '专项测评与章节测评不能同时指定'],
    ])('无效题卷参数应明确拒绝：%s', async (url, expectedError) => {
      const response = await getQuizQuestions(classroomQuestionRequest(url));
      expect(response.status).toBe(400);
      await expect(response.json()).resolves.toMatchObject({ error: expectedError });
    });
  });

  beforeEach(() => {
    jest.clearAllMocks();
    
    // Setup default mocks
    mockVerifyToken.mockResolvedValue({
      userId: 'test-user-id',
      email: 'test@example.com',
      role: 'student'
    });
    
    mockCalculateQuizPoints.mockReturnValue(65);
    mockCheckAchievementsForQuiz.mockResolvedValue([]);
    (mockPrisma.quizAttempt.findFirst as jest.Mock).mockResolvedValue(null);
    (mockPrisma.quizAttempt.findUnique as jest.Mock).mockResolvedValue(null);
    (mockPrisma.learningPath.findFirst as jest.Mock).mockResolvedValue(null);
    (mockPrisma.userPointsTransaction.createMany as jest.Mock).mockResolvedValue({ count: 1 });
  });

  describe('POST /api/quiz/submit', () => {
    it.each([7, 3])('第%s章交卷后返回真实课件或网页来源，并保存到同一回执', async (chapter) => {
      const questions = quizQuestions.filter((question) => question.chapter === chapter);
      const sourced = questions.find((question) => question.explanation && question.source)!;
      expect(sourced).toBeDefined();
      setupPrismaMock(mockPrisma, 'quizAttempt', 'create', { id: 'course-source-attempt' } as any);
      setupPrismaMock(mockPrisma, 'userActivity', 'create', {} as any);
      setupPrismaMock(mockPrisma, 'userPointsTransaction', 'create', {} as any);
      setupPrismaMock(mockPrisma, 'user', 'update', {} as any);
      setupPrismaMock(mockPrisma, 'learningProgress', 'findUnique', null);
      const response = await submitQuiz(new NextRequest('http://localhost/api/quiz/submit', {
        method: 'POST', headers: { authorization: 'Bearer valid-token', 'content-type': 'application/json' },
        body: JSON.stringify({ expectedUserId: 'test-user-id', quizId: `quiz-ch${chapter}`, chapterId: `ch${chapter}`, moduleId: getModuleIdForChapter(chapter), assessmentMode: 'initial', score: 0,
          questionOrderIds: questions.map((question) => question.id).reverse(),
          answers: Object.fromEntries(questions.map((question) => [String(question.id), question.correctAnswer])) }),
      }));
      expect(response.status).toBe(200);
      const body = await response.json();
      expect(body.score).toBe(100);
      expect(body.questionResults[String(sourced.id)]).toEqual({
        correct: true, correctAnswer: sourced.correctAnswer, explanation: sourced.explanation, source: sourced.source,
      });
      const saved = (mockPrisma.quizAttempt.create as jest.Mock).mock.calls[0][0].data.answers;
      expect(JSON.parse(saved).questionResults[String(sourced.id)]).toEqual(body.questionResults[String(sourced.id)]);
      expect(JSON.parse(saved).questionOrderIds).toEqual(questions.map((question) => question.id).reverse());
      expect(JSON.parse(saved).questionSnapshots).toHaveLength(questions.length);
      expect(JSON.parse(saved).questionSnapshots.every((question: Record<string, unknown>) => !('correctAnswer' in question) && !('explanation' in question))).toBe(true);
    });
    const comprehensiveQuestions = getComprehensiveQuestions();
    const comprehensiveTotal = comprehensiveQuestions.length;
    const answersWithCorrectCount = (correctCount: number) => Object.fromEntries(
      comprehensiveQuestions.map((question, index) => [
        String(question.id),
        index < correctCount ? question.correctAnswer : '__incorrect__',
      ]),
    );
    const baseCorrect = Math.floor(comprehensiveTotal * 0.85);
    const baseScore = (baseCorrect / comprehensiveTotal) * 100;
    const mockQuizData = {
      expectedUserId: 'test-user-id',
      quizId: 'comprehensive-assessment',
      score: 100,
      totalQuestions: 1,
      correctAnswers: 1,
      timeSpent: 1200,
      answers: answersWithCorrectCount(baseCorrect),
      weakAreas: ['客户端伪造薄弱点'],
      scoresByKA: { '客户端伪造知识点': { correct: 1, total: 1, score: 100 } },
    };

    it.each(['duplicate', 'missing', 'foreign'] as const)('拒绝与正式题集不一致的题序：%s', async (kind) => {
      const order = comprehensiveQuestions.map((question) => question.id);
      if (kind === 'duplicate') order[1] = order[0]!;
      if (kind === 'missing') order.pop();
      if (kind === 'foreign') order[0] = 999999;
      const response = await submitQuiz(new NextRequest('http://localhost/api/quiz/submit', {
        method: 'POST', headers: { authorization: 'Bearer valid-token', 'content-type': 'application/json' },
        body: JSON.stringify({ ...mockQuizData, questionOrderIds: order }),
      }));
      expect(response.status).toBe(400);
      expect(mockPrisma.quizAttempt.create).not.toHaveBeenCalled();
    });

    it('损坏的 JSON 应返回参数错误而不是服务器错误', async () => {
      const response = await submitQuiz(new NextRequest('http://localhost/api/quiz/submit', {
        method: 'POST',
        headers: { authorization: 'Bearer valid-token', 'content-type': 'application/json' },
        body: 'invalid json',
      }));
      expect(response.status).toBe(400);
      await expect(response.json()).resolves.toMatchObject({ error: '测评提交参数格式无效' });
    });

    it.each([
      ['other-user', 409, 'ACCOUNT_CHANGED'],
      [undefined, 400, undefined],
    ])('账号错配或缺少页面账号时应拒绝提交且不产生记录：%s', async (expectedUserId, status, code) => {
      const response = await submitQuiz(new NextRequest('http://localhost/api/quiz/submit', {
        method: 'POST',
        headers: { authorization: 'Bearer valid-token', 'content-type': 'application/json' },
        body: JSON.stringify({ ...mockQuizData, expectedUserId }),
      }));
      expect(response.status).toBe(status);
      const data = await response.json();
      if (code) expect(data.code).toBe(code);
      expect(mockPrisma.quizAttempt.findFirst).not.toHaveBeenCalled();
      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
      expect(mockPrisma.quizAttempt.create).not.toHaveBeenCalled();
      expect(mockPrisma.learningEvent.create).not.toHaveBeenCalled();
      expect(mockPrisma.userPointsTransaction.createMany).not.toHaveBeenCalled();
    });

    it('应该成功提交测验结果', async () => {
      const mockQuizAttempt = {
        id: 'attempt-1',
        userId: 'test-user-id',
        quizId: 'comprehensive-assessment',
        score: baseScore,
        totalQuestions: comprehensiveTotal,
        correctAnswers: baseCorrect,
        timeSpent: 1200,
        answers: JSON.stringify(mockQuizData.answers),
        startedAt: new Date(),
        completedAt: new Date()
      };

      setupPrismaMock(mockPrisma, 'quizAttempt', 'create', mockQuizAttempt);
      setupPrismaMock(mockPrisma, 'userActivity', 'create', {} as any);
      setupPrismaMock(mockPrisma, 'userPointsTransaction', 'create', {} as any);
      setupPrismaMock(mockPrisma, 'user', 'update', {} as any);
      setupPrismaMock(mockPrisma, 'learningProgress', 'findUnique', null);

      const request = new NextRequest('http://localhost:3000/api/quiz/submit', {
        method: 'POST',
        headers: {
          'authorization': 'Bearer valid-token',
          'content-type': 'application/json'
        },
        body: JSON.stringify(mockQuizData)
      });

      const response = await submitQuiz(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.ownerId).toBe('test-user-id');
      expect(data.attemptId).toBe('attempt-1');
      expect(data.message).toBe('测评结果已保存');
      expect(data.pointsEarned).toBe(65);

      // 验证数据库操作
      expect(mockPrisma.quizAttempt.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          userId: 'test-user-id',
          quizId: 'comprehensive-assessment',
          score: baseScore,
          totalQuestions: comprehensiveTotal,
          correctAnswers: baseCorrect,
          timeSpent: 1200
        })
      });

      const activityDetails = JSON.parse((mockPrisma.userActivity.create as jest.Mock).mock.calls[0][0].data.details);
      expect(activityDetails).toMatchObject({
        quizId: 'comprehensive-assessment',
        score: baseScore,
        topicId: null,
        assessmentMode: 'initial',
      });
      expect(activityDetails.weakAreas).not.toContain('客户端伪造薄弱点');

      expect(mockCalculateQuizPoints).toHaveBeenCalledWith(baseScore);
      expect(mockCheckAchievementsForQuiz).toHaveBeenCalledWith('test-user-id', baseScore, 'comprehensive-assessment');
    });

    it('allowPartial=true 时支持综合与章节自主刷题按已答题子集服务端判分与快照保存', async () => {
      const subset = comprehensiveQuestions.slice(0, 5);
      const subsetAnswers = Object.fromEntries(
        subset.map((question, idx) => [String(question.id), idx < 4 ? question.correctAnswer : '__incorrect__']),
      );
      setupPrismaMock(mockPrisma, 'quizAttempt', 'create', { id: 'attempt-partial-5' } as any);
      setupPrismaMock(mockPrisma, 'userActivity', 'create', {} as any);
      setupPrismaMock(mockPrisma, 'userPointsTransaction', 'create', {} as any);
      setupPrismaMock(mockPrisma, 'user', 'update', {} as any);
      setupPrismaMock(mockPrisma, 'learningProgress', 'findUnique', null);

      const response = await submitQuiz(new NextRequest('http://localhost/api/quiz/submit', {
        method: 'POST',
        headers: { authorization: 'Bearer valid-token', 'content-type': 'application/json' },
        body: JSON.stringify({
          expectedUserId: 'test-user-id',
          quizId: 'comprehensive-assessment',
          score: 0,
          questionOrderIds: subset.map((q) => q.id),
          answers: subsetAnswers,
          allowPartial: true,
        }),
      }));

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.totalQuestions).toBe(5);
      expect(data.correctAnswers).toBe(4);
      expect(data.score).toBe(80);
      expect(Object.keys(data.questionResults)).toHaveLength(5);

      const saved = (mockPrisma.quizAttempt.create as jest.Mock).mock.calls[0][0].data.answers;
      expect(JSON.parse(saved).questionSnapshots).toHaveLength(5);
      expect(JSON.parse(saved).questionOrderIds).toEqual(subset.map((q) => q.id));

      // 章节练习子集提交（5 题快练）
      const ch3Subset = quizQuestions.filter((q) => q.chapter === 3).slice(0, 5);
      const ch3Response = await submitQuiz(new NextRequest('http://localhost/api/quiz/submit', {
        method: 'POST',
        headers: { authorization: 'Bearer valid-token', 'content-type': 'application/json' },
        body: JSON.stringify({
          expectedUserId: 'test-user-id',
          quizId: 'quiz-ch3',
          chapterId: 'ch3',
          moduleId: getModuleIdForChapter(3),
          score: 0,
          questionOrderIds: ch3Subset.map((q) => q.id),
          answers: Object.fromEntries(ch3Subset.map((q) => [String(q.id), q.correctAnswer])),
          allowPartial: true,
        }),
      }));
      expect(ch3Response.status).toBe(200);
      const ch3Data = await ch3Response.json();
      expect(ch3Data.totalQuestions).toBe(5);
      expect(ch3Data.correctAnswers).toBe(5);
      expect(ch3Data.score).toBe(100);
    });

    it('allowPartial=true 仍拒绝无效题号，且专项测评/期末模拟/任务路径不开放缺题提交', async () => {
      const foreignResponse = await submitQuiz(new NextRequest('http://localhost/api/quiz/submit', {
        method: 'POST',
        headers: { authorization: 'Bearer valid-token', 'content-type': 'application/json' },
        body: JSON.stringify({
          expectedUserId: 'test-user-id',
          quizId: 'comprehensive-assessment',
          score: 0,
          answers: { '999999': 'A' },
          allowPartial: true,
        }),
      }));
      expect(foreignResponse.status).toBe(400);

      const partialAddressing = await submitQuiz(new NextRequest('http://localhost/api/quiz/submit', {
        method: 'POST',
        headers: { authorization: 'Bearer valid-token', 'content-type': 'application/json' },
        body: JSON.stringify({
          expectedUserId: 'test-user-id',
          quizId: 'quiz-ch3-addressing',
          topicId: 'addressing-modes',
          moduleId: 'module-1',
          chapterId: 'ch3',
          assessmentMode: 'initial',
          score: 0,
          answers: { [String(getAddressingQuestionIds('initial')[0])]: 'A' },
          allowPartial: true,
        }),
      }));
      expect(partialAddressing.status).toBe(400);

      const firstFinal = getFinalObjectiveQuestions()[0]!;
      const partialFinal = await submitQuiz(new NextRequest('http://localhost/api/quiz/submit', {
        method: 'POST',
        headers: { authorization: 'Bearer valid-token', 'content-type': 'application/json' },
        body: JSON.stringify({
          expectedUserId: 'test-user-id',
          quizId: 'quiz-final-objective',
          topicId: 'final-objective',
          score: 0,
          answers: { [String(firstFinal.id)]: firstFinal.correctAnswer },
          allowPartial: true,
        }),
      }));
      expect(partialFinal.status).toBe(400);

      const partialTaskPath = await submitQuiz(new NextRequest('http://localhost/api/quiz/submit', {
        method: 'POST',
        headers: { authorization: 'Bearer valid-token', 'content-type': 'application/json' },
        body: JSON.stringify({
          expectedUserId: 'test-user-id',
          quizId: 'comprehensive-assessment',
          pathId: 'path-1',
          score: 0,
          answers: { [String(comprehensiveQuestions[0]!.id)]: comprehensiveQuestions[0]!.correctAnswer },
          allowPartial: true,
        }),
      }));
      expect(partialTaskPath.status).toBe(400);
    });

    it('期末客观模拟由服务端按发布卷判分，客户端分数不落盘', async () => {
      const official = getFinalObjectiveQuestions();
      const answers = Object.fromEntries(official.map((question) => [String(question.id), question.correctAnswer]));
      setupPrismaMock(mockPrisma, 'quizAttempt', 'create', { id: 'final-objective-attempt' } as any);
      setupPrismaMock(mockPrisma, 'userActivity', 'create', {} as any);
      setupPrismaMock(mockPrisma, 'userPointsTransaction', 'create', {} as any);
      setupPrismaMock(mockPrisma, 'user', 'update', {} as any);
      setupPrismaMock(mockPrisma, 'learningProgress', 'findUnique', null);
      const response = await submitQuiz(new NextRequest('http://localhost/api/quiz/submit', {
        method: 'POST',
        headers: { authorization: 'Bearer valid-token', 'content-type': 'application/json' },
        body: JSON.stringify({
          expectedUserId: 'test-user-id',
          quizId: 'quiz-final-objective',
          topicId: 'final-objective',
          assessmentMode: 'initial',
          score: 0,
          questionOrderIds: official.map((question) => question.id),
          answers,
        }),
      }));
      const body = await response.json();
      expect(response.status).toBe(200);
      expect(body.score).toBe(100);
      expect(mockPrisma.quizAttempt.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          quizId: 'quiz-final-objective',
          score: 100,
          totalQuestions: FINAL_OBJECTIVE_PAPER_LENGTH,
          correctAnswers: FINAL_OBJECTIVE_PAPER_LENGTH,
        }),
      });
      const activityDetails = JSON.parse((mockPrisma.userActivity.create as jest.Mock).mock.calls[0][0].data.details);
      expect(activityDetails).toMatchObject({
        quizId: 'quiz-final-objective',
        topicId: 'final-objective',
        questionSetVersion: FINAL_OBJECTIVE_SAMPLE_SEED,
        score: 100,
      });
      expect(mockPrisma.learningProgress.findUnique).not.toHaveBeenCalled();
    });

    it('一键组卷提交：服务端按种子重推卷面判分，版本号落库', async () => {
      const seed = 'ssubmit99-z9y8x7';
      const official = selectFinalObjectivePaper(quizQuestions, { seed }).map((pick) => pick.question);
      const answers = Object.fromEntries(official.map((question) => [String(question.id), question.correctAnswer]));
      setupPrismaMock(mockPrisma, 'quizAttempt', 'create', { id: 'seeded-attempt' } as any);
      setupPrismaMock(mockPrisma, 'userActivity', 'create', {} as any);
      setupPrismaMock(mockPrisma, 'userPointsTransaction', 'create', {} as any);
      setupPrismaMock(mockPrisma, 'user', 'update', {} as any);
      setupPrismaMock(mockPrisma, 'learningProgress', 'findUnique', null);
      const response = await submitQuiz(new NextRequest('http://localhost/api/quiz/submit', {
        method: 'POST',
        headers: { authorization: 'Bearer valid-token', 'content-type': 'application/json' },
        body: JSON.stringify({
          expectedUserId: 'test-user-id',
          quizId: 'quiz-final-objective',
          topicId: 'final-objective',
          assessmentMode: 'initial',
          score: 0,
          questionSetSeed: seed,
          questionOrderIds: official.map((question) => question.id),
          answers,
        }),
      }));
      const body = await response.json();
      expect(response.status).toBe(200);
      expect(body.score).toBe(100);
      const activityDetails = JSON.parse((mockPrisma.userActivity.create as jest.Mock).mock.calls[0][0].data.details);
      expect(activityDetails).toMatchObject({ questionSetVersion: seed, score: 100 });
    });

    it('一键组卷种子错配与非法格式的提交均被拒绝', async () => {
      // 答的是发布卷，却按自定义种子提交：重推卷面不同，必有题未作答 → 400
      const publishedAnswers = Object.fromEntries(
        getFinalObjectiveQuestions().map((question) => [String(question.id), question.correctAnswer]),
      );
      const mismatched = await submitQuiz(new NextRequest('http://localhost/api/quiz/submit', {
        method: 'POST',
        headers: { authorization: 'Bearer valid-token', 'content-type': 'application/json' },
        body: JSON.stringify({
          expectedUserId: 'test-user-id',
          quizId: 'quiz-final-objective',
          topicId: 'final-objective',
          score: 0,
          questionSetSeed: 'ssubmit99-z9y8x7',
          answers: publishedAnswers,
        }),
      }));
      expect(mismatched.status).toBe(400);

      const badSeed = await submitQuiz(new NextRequest('http://localhost/api/quiz/submit', {
        method: 'POST',
        headers: { authorization: 'Bearer valid-token', 'content-type': 'application/json' },
        body: JSON.stringify({
          expectedUserId: 'test-user-id',
          quizId: 'quiz-final-objective',
          topicId: 'final-objective',
          score: 0,
          questionSetSeed: 'bad seed!',
          answers: publishedAnswers,
        }),
      }));
      expect(badSeed.status).toBe(400);

      const wrongTopic = await submitQuiz(new NextRequest('http://localhost/api/quiz/submit', {
        method: 'POST',
        headers: { authorization: 'Bearer valid-token', 'content-type': 'application/json' },
        body: JSON.stringify({
          expectedUserId: 'test-user-id',
          quizId: 'quiz-ch3',
          moduleId: 'module-2',
          chapterId: 'ch3',
          score: 0,
          questionSetSeed: 'sabc-def1',
          answers: { '1': 'x' },
        }),
      }));
      expect(wrongTopic.status).toBe(400);
    });

    it('寻址方式专项测评应由服务端按正式题库重新判分', async () => {
      const addressingIds = new Set(getAddressingQuestionIds('initial'));
      const addressingQuestions = quizQuestions.filter((question) => addressingIds.has(question.id));
      const answers = Object.fromEntries(addressingQuestions.map((question) => [String(question.id), question.correctAnswer]));
      setupPrismaMock(mockPrisma, 'quizAttempt', 'create', { id: 'addressing-attempt' } as any);
      setupPrismaMock(mockPrisma, 'userActivity', 'create', {} as any);
      setupPrismaMock(mockPrisma, 'userPointsTransaction', 'create', {} as any);
      setupPrismaMock(mockPrisma, 'user', 'update', {} as any);
      setupPrismaMock(mockPrisma, 'learningProgress', 'findUnique', null);

      const request = new NextRequest('http://localhost:3000/api/quiz/submit', {
        method: 'POST',
        headers: { authorization: 'Bearer valid-token', 'content-type': 'application/json' },
        body: JSON.stringify({ expectedUserId: 'test-user-id',
          quizId: 'quiz-ch3-addressing',
          topicId: 'addressing-modes',
          assessmentMode: 'initial',
          moduleId: 'module-1',
          chapterId: 'ch3',
          score: 0,
          totalQuestions: 1,
          correctAnswers: 0,
          timeSpent: 120,
          answers,
          weakAreas: ['伪造薄弱点'],
          scoresByKA: {},
        }),
      });

      const response = await submitQuiz(request);
      const data = await response.json();
      expect(response.status).toBe(200);
      expect(data.quizId).toBe('quiz-ch3-addressing');
      expect(data.score).toBe(100);
      expect(data.weakAreas).toEqual([]);
      expect(mockPrisma.quizAttempt.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          quizId: 'quiz-ch3-addressing',
          totalQuestions: addressingQuestions.length,
          correctAnswers: addressingQuestions.length,
          score: 100,
        }),
      });
    });

    it('AI素养情境测评应由服务端按五个10.5子节点判分并落盘', async () => {
      const ids = new Set<number>(AI_LITERACY_QUESTION_IDS);
      const questions = quizQuestions.filter((question) => ids.has(question.id));
      const answers = Object.fromEntries(questions.map((question) => [String(question.id), question.correctAnswer]));
      setupPrismaMock(mockPrisma, 'quizAttempt', 'create', { id: 'ai-literacy-attempt' } as any);
      setupPrismaMock(mockPrisma, 'userActivity', 'create', {} as any);
      setupPrismaMock(mockPrisma, 'user', 'update', {} as any);
      setupPrismaMock(mockPrisma, 'learningProgress', 'findUnique', null);

      const response = await submitQuiz(new NextRequest('http://localhost:3000/api/quiz/submit', {
        method: 'POST',
        headers: { authorization: 'Bearer valid-token', 'content-type': 'application/json' },
        body: JSON.stringify({ expectedUserId: 'test-user-id',
          quizId: 'quiz-ch10-ai-literacy',
          topicId: 'ai-literacy',
          assessmentMode: 'initial',
          moduleId: 'module-5',
          chapterId: 'ch10',
          score: 0,
          totalQuestions: 1,
          correctAnswers: 0,
          timeSpent: 90,
          answers,
        }),
      }));

      const data = await response.json();
      expect(response.status).toBe(200);
      expect(data).toMatchObject({
        quizId: 'quiz-ch10-ai-literacy',
        score: 100,
        totalQuestions: 5,
        correctAnswers: 5,
        weakAreas: [],
      });
      expect(data.scoresByKA['10.5']).toMatchObject({ correct: 5, total: 5, score: 100 });
    });

    it('自主专项测评不得静默推进同试卷的教师任务', async () => {
      const addressingIds = new Set(getAddressingQuestionIds('initial'));
      const addressingQuestions = quizQuestions.filter((question) => addressingIds.has(question.id));
      const answers = Object.fromEntries(addressingQuestions.map((question) => [String(question.id), question.correctAnswer]));
      setupPrismaMock(mockPrisma, 'quizAttempt', 'create', { id: 'standalone-addressing-attempt' } as any);
      setupPrismaMock(mockPrisma, 'userActivity', 'create', {} as any);
      setupPrismaMock(mockPrisma, 'user', 'update', {} as any);
      setupPrismaMock(mockPrisma, 'learningProgress', 'findUnique', null);
      (mockPrisma.learningPath.findFirst as jest.Mock).mockResolvedValue({
        id: 'active-addressing-task',
        modules: JSON.stringify(ADDRESSING_TASK_PRESET.steps),
        currentModule: 2,
      });
      (mockPrisma.learningPath.updateMany as jest.Mock).mockResolvedValue({ count: 1 });

      const response = await submitQuiz(new NextRequest('http://localhost:3000/api/quiz/submit', {
        method: 'POST',
        headers: { authorization: 'Bearer valid-token', 'content-type': 'application/json' },
        body: JSON.stringify({ expectedUserId: 'test-user-id',
          quizId: 'quiz-ch3-addressing',
          topicId: 'addressing-modes',
          assessmentMode: 'initial',
          moduleId: 'module-1',
          chapterId: 'ch3',
          attemptId: 'attempt_standalone_addressing_001',
          score: 0,
          totalQuestions: addressingQuestions.length,
          correctAnswers: 0,
          timeSpent: 90,
          answers,
        }),
      }));
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.taskProgress).toBeNull();
      expect(mockPrisma.learningPath.findFirst).not.toHaveBeenCalled();
      expect(mockPrisma.learningPath.updateMany).not.toHaveBeenCalled();
      const activityDetails = JSON.parse((mockPrisma.userActivity.create as jest.Mock).mock.calls[0][0].data.details);
      expect(activityDetails).not.toHaveProperty('pathId');
    });

    it('从任务入口提交专项测评时应只推进指定任务', async () => {
      const addressingIds = new Set(getAddressingQuestionIds('initial'));
      const addressingQuestions = quizQuestions.filter((question) => addressingIds.has(question.id));
      const answers = Object.fromEntries(addressingQuestions.map((question) => [String(question.id), question.correctAnswer]));
      setupPrismaMock(mockPrisma, 'quizAttempt', 'create', { id: 'task-addressing-attempt' } as any);
      setupPrismaMock(mockPrisma, 'userActivity', 'create', {} as any);
      setupPrismaMock(mockPrisma, 'user', 'update', {} as any);
      setupPrismaMock(mockPrisma, 'learningProgress', 'findUnique', null);
      (mockPrisma.learningPath.findFirst as jest.Mock).mockResolvedValue({
        id: 'path-addressing',
        modules: JSON.stringify(ADDRESSING_TASK_PRESET.steps),
        currentModule: 2,
      });
      (mockPrisma.learningPath.updateMany as jest.Mock).mockResolvedValue({ count: 1 });

      const response = await submitQuiz(new NextRequest('http://localhost:3000/api/quiz/submit', {
        method: 'POST',
        headers: { authorization: 'Bearer valid-token', 'content-type': 'application/json' },
        body: JSON.stringify({ expectedUserId: 'test-user-id',
          quizId: 'quiz-ch3-addressing',
          topicId: 'addressing-modes',
          assessmentMode: 'initial',
          moduleId: 'module-1',
          chapterId: 'ch3',
          pathId: 'path-addressing',
          attemptId: 'attempt_task_addressing_001',
          score: 0,
          totalQuestions: addressingQuestions.length,
          correctAnswers: 0,
          timeSpent: 90,
          answers,
        }),
      }));
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.taskProgress).toEqual({ pathId: 'path-addressing', currentModule: 3, status: 'ACTIVE' });
      expect(mockPrisma.learningPath.findFirst).toHaveBeenCalledWith({
        where: { id: 'path-addressing', userId: 'test-user-id', status: 'ACTIVE' },
        select: { id: true, modules: true, currentModule: true },
      });
      expect(mockPrisma.learningPath.updateMany).toHaveBeenCalledWith(expect.objectContaining({
        where: expect.objectContaining({ id: 'path-addressing', currentModule: 2 }),
        data: expect.objectContaining({ currentModule: 3, status: 'ACTIVE' }),
      }));
    });

    it('同一 attemptId 重试应返回原结果且不重复写入', async () => {
      const addressingIds = new Set(getAddressingQuestionIds('initial'));
      const formQuestions = quizQuestions.filter((question) => addressingIds.has(question.id));
      const answers = Object.fromEntries(formQuestions.map((question) => [String(question.id), question.correctAnswer]));
      (mockPrisma.quizAttempt.findFirst as jest.Mock).mockResolvedValueOnce({
        id: 'existing-attempt',
        score: 100,
        totalQuestions: 7,
        correctAnswers: 7,
        answers: JSON.stringify({ weakAreas: [], scoresByKA: {}, questionResults: {} }),
      });
      const request = new NextRequest('http://localhost:3000/api/quiz/submit', {
        method: 'POST',
        headers: { authorization: 'Bearer valid-token', 'content-type': 'application/json' },
        body: JSON.stringify({ expectedUserId: 'test-user-id',
          quizId: 'quiz-ch3-addressing', topicId: 'addressing-modes', assessmentMode: 'initial',
          moduleId: 'module-1', chapterId: 'ch3', attemptId: 'attempt_retry_001',
          score: 0, totalQuestions: 7, correctAnswers: 0, timeSpent: 30, answers,
        }),
      });
      const response = await submitQuiz(request);
      const data = await response.json();
      expect(response.status).toBe(200);
      expect(data.duplicate).toBe(true);
      expect(data.ownerId).toBe('test-user-id');
      expect(data.attemptId).toBe('existing-attempt');
      expect(mockPrisma.quizAttempt.create).not.toHaveBeenCalled();
    });

    it('同一 attemptId 不得静默接受不同答题内容', async () => {
      const addressingIds = new Set(getAddressingQuestionIds('initial'));
      const formQuestions = quizQuestions.filter((question) => addressingIds.has(question.id));
      const answers = Object.fromEntries(formQuestions.map((question) => [String(question.id), question.correctAnswer]));
      setupPrismaMock(mockPrisma, 'quizAttempt', 'create', { id: 'fingerprinted-attempt' } as any);
      setupPrismaMock(mockPrisma, 'userActivity', 'create', {} as any);
      setupPrismaMock(mockPrisma, 'user', 'update', {} as any);
      setupPrismaMock(mockPrisma, 'learningProgress', 'findUnique', null);

      const requestBody = {
        expectedUserId: 'test-user-id',
        quizId: 'quiz-ch3-addressing', topicId: 'addressing-modes', assessmentMode: 'initial',
        moduleId: 'module-1', chapterId: 'ch3', attemptId: 'attempt_fingerprint_001',
        score: 0, totalQuestions: 7, correctAnswers: 0, timeSpent: 30, answers,
      };
      const firstResponse = await submitQuiz(new NextRequest('http://localhost:3000/api/quiz/submit', {
        method: 'POST',
        headers: { authorization: 'Bearer valid-token', 'content-type': 'application/json' },
        body: JSON.stringify(requestBody),
      }));
      expect(firstResponse.status).toBe(200);
      const storedPayload = (mockPrisma.quizAttempt.create as jest.Mock).mock.calls[0][0].data.answers as string;
      (mockPrisma.quizAttempt.findFirst as jest.Mock).mockResolvedValueOnce({
        id: 'fingerprinted-attempt', score: 100, totalQuestions: 7, correctAnswers: 7, answers: storedPayload,
      });
      const changedAnswers = { ...answers, [String(formQuestions[0]!.id)]: '__changed__' };

      const secondResponse = await submitQuiz(new NextRequest('http://localhost:3000/api/quiz/submit', {
        method: 'POST',
        headers: { authorization: 'Bearer valid-token', 'content-type': 'application/json' },
        body: JSON.stringify({ ...requestBody, answers: changedAnswers }),
      }));
      expect(secondResponse.status).toBe(409);
      await expect(secondResponse.json()).resolves.toMatchObject({ error: expect.stringContaining('另一份答题内容') });
      expect(mockPrisma.quizAttempt.create).toHaveBeenCalledTimes(1);
    });

    it('带任务上下文的测评必须与当前步骤匹配', async () => {
      const addressingIds = new Set(getAddressingQuestionIds('initial'));
      const formQuestions = quizQuestions.filter((question) => addressingIds.has(question.id));
      const answers = Object.fromEntries(formQuestions.map((question) => [String(question.id), question.correctAnswer]));
      (mockPrisma.learningPath.findFirst as jest.Mock).mockResolvedValueOnce(null);

      const response = await submitQuiz(new NextRequest('http://localhost:3000/api/quiz/submit', {
        method: 'POST',
        headers: { authorization: 'Bearer valid-token', 'content-type': 'application/json' },
        body: JSON.stringify({ expectedUserId: 'test-user-id',
          quizId: 'quiz-ch3-addressing', topicId: 'addressing-modes', assessmentMode: 'initial',
          moduleId: 'module-1', chapterId: 'ch3', pathId: 'path-not-active', attemptId: 'attempt_task_context_001',
          score: 0, totalQuestions: 7, correctAnswers: 0, timeSpent: 30, answers,
        }),
      }));

      const data = await response.json();
      expect(response.status).toBe(409);
      expect(data.error).toContain('尚未进入该测评步骤');
      expect(mockPrisma.quizAttempt.create).not.toHaveBeenCalled();
    });

    it('章节测评必须使用匹配的 chapterId 与 moduleId', async () => {
      const chapter4Question = quizQuestions.find((question) => question.chapter === 4)!;
      const response = await submitQuiz(new NextRequest('http://localhost:3000/api/quiz/submit', {
        method: 'POST',
        headers: { authorization: 'Bearer valid-token', 'content-type': 'application/json' },
        body: JSON.stringify({ expectedUserId: 'test-user-id',
          quizId: 'quiz-ch4', assessmentMode: 'initial', moduleId: 'module-1', chapterId: 'ch4',
          attemptId: 'attempt_chapter_004', score: 0, totalQuestions: 1, correctAnswers: 0,
          answers: { [String(chapter4Question.id)]: chapter4Question.correctAnswer },
        }),
      }));
      expect(response.status).toBe(400);
      await expect(response.json()).resolves.toMatchObject({ error: '章节测评的资源编号不匹配' });
    });

    it('成就检查失败不得把已保存测评返回为失败', async () => {
      setupPrismaMock(mockPrisma, 'quizAttempt', 'create', { id: 'attempt-saved' } as any);
      setupPrismaMock(mockPrisma, 'userActivity', 'create', {} as any);
      setupPrismaMock(mockPrisma, 'userPointsTransaction', 'create', {} as any);
      setupPrismaMock(mockPrisma, 'user', 'update', {} as any);
      setupPrismaMock(mockPrisma, 'learningProgress', 'findUnique', null);
      mockCheckAchievementsForQuiz.mockRejectedValueOnce(new Error('achievement unavailable'));

      const response = await submitQuiz(new NextRequest('http://localhost:3000/api/quiz/submit', {
        method: 'POST',
        headers: { authorization: 'Bearer valid-token', 'content-type': 'application/json' },
        body: JSON.stringify(mockQuizData),
      }));
      const data = await response.json();
      expect(response.status).toBe(200);
      expect(data).toMatchObject({ success: true, attemptId: 'attempt-saved', newAchievements: null });
    });

    it('并发提交触发唯一约束时应恢复同一回执', async () => {
      const addressingIds = new Set(getAddressingQuestionIds('initial'));
      const formQuestions = quizQuestions.filter((question) => addressingIds.has(question.id));
      const answers = Object.fromEntries(formQuestions.map((question) => [String(question.id), question.correctAnswer]));
      (mockPrisma.$transaction as jest.Mock).mockRejectedValueOnce({ code: 'P2002' });
      (mockPrisma.quizAttempt.findUnique as jest.Mock).mockResolvedValueOnce({
        id: 'qa-existing', score: 100, totalQuestions: 7, correctAnswers: 7,
        answers: JSON.stringify({ weakAreas: [], scoresByKA: {}, questionResults: {} }),
      });

      const response = await submitQuiz(new NextRequest('http://localhost:3000/api/quiz/submit', {
        method: 'POST',
        headers: { authorization: 'Bearer valid-token', 'content-type': 'application/json' },
        body: JSON.stringify({ expectedUserId: 'test-user-id',
          quizId: 'quiz-ch3-addressing', topicId: 'addressing-modes', assessmentMode: 'initial',
          moduleId: 'module-1', chapterId: 'ch3', attemptId: 'attempt_parallel_001',
          score: 0, totalQuestions: 7, correctAnswers: 0, answers,
        }),
      }));
      const data = await response.json();
      expect(response.status).toBe(200);
      expect(data).toMatchObject({ success: true, duplicate: true, attemptId: 'qa-existing' });
      expect(data.ownerId).toBe('test-user-id');
    });

    it('应该处理满分测验并给予正确的积分类型', async () => {
      const perfectScoreData = {
        ...mockQuizData,
        score: 0,
        correctAnswers: 0,
        answers: answersWithCorrectCount(comprehensiveTotal),
      };
      mockCalculateQuizPoints.mockReturnValue(125); // 满分积分

      setupPrismaMock(mockPrisma, 'quizAttempt', 'create', { id: 'attempt-1' } as any);
      setupPrismaMock(mockPrisma, 'userActivity', 'create', {} as any);
      setupPrismaMock(mockPrisma, 'userPointsTransaction', 'create', {} as any);
      setupPrismaMock(mockPrisma, 'user', 'update', {} as any);
      setupPrismaMock(mockPrisma, 'learningProgress', 'findUnique', null);

      const request = new NextRequest('http://localhost:3000/api/quiz/submit', {
        method: 'POST',
        headers: {
          'authorization': 'Bearer valid-token',
          'content-type': 'application/json'
        },
        body: JSON.stringify(perfectScoreData)
      });

      const response = await submitQuiz(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.pointsEarned).toBe(125);

      expect(mockPrisma.userPointsTransaction.createMany).toHaveBeenCalledWith({
        data: [expect.objectContaining({
          type: 'PERFECT_SCORE',
          points: 125
        })],
        skipDuplicates: true,
      });
    });

    it('应该处理及格分数并给予正确的积分类型', async () => {
      const passingScoreData = {
        ...mockQuizData,
        score: 0,
        correctAnswers: 0,
        answers: answersWithCorrectCount(Math.ceil(comprehensiveTotal * 0.7)),
      };
      mockCalculateQuizPoints.mockReturnValue(65); // 及格积分

      setupPrismaMock(mockPrisma, 'quizAttempt', 'create', { id: 'attempt-1' } as any);
      setupPrismaMock(mockPrisma, 'userActivity', 'create', {} as any);
      setupPrismaMock(mockPrisma, 'userPointsTransaction', 'create', {} as any);
      setupPrismaMock(mockPrisma, 'user', 'update', {} as any);
      setupPrismaMock(mockPrisma, 'learningProgress', 'findUnique', null);

      const request = new NextRequest('http://localhost:3000/api/quiz/submit', {
        method: 'POST',
        headers: {
          'authorization': 'Bearer valid-token',
          'content-type': 'application/json'
        },
        body: JSON.stringify(passingScoreData)
      });

      const response = await submitQuiz(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.score).toBeGreaterThanOrEqual(60);
      expect(mockPrisma.userPointsTransaction.createMany).toHaveBeenCalledWith({
        data: [expect.objectContaining({
          type: 'QUIZ_PASS',
          points: 65
        })],
        skipDuplicates: true,
      });
    });

    it('应该处理不及格分数并给予基础积分', async () => {
      const failingScoreData = {
        ...mockQuizData,
        score: 100,
        correctAnswers: comprehensiveTotal,
        answers: answersWithCorrectCount(Math.floor(comprehensiveTotal * 0.45)),
      };
      mockCalculateQuizPoints.mockReturnValue(25); // 基础积分

      setupPrismaMock(mockPrisma, 'quizAttempt', 'create', { id: 'attempt-1' } as any);
      setupPrismaMock(mockPrisma, 'userActivity', 'create', {} as any);
      setupPrismaMock(mockPrisma, 'userPointsTransaction', 'create', {} as any);
      setupPrismaMock(mockPrisma, 'user', 'update', {} as any);
      setupPrismaMock(mockPrisma, 'learningProgress', 'findUnique', null);

      const request = new NextRequest('http://localhost:3000/api/quiz/submit', {
        method: 'POST',
        headers: {
          'authorization': 'Bearer valid-token',
          'content-type': 'application/json'
        },
        body: JSON.stringify(failingScoreData)
      });

      const response = await submitQuiz(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.score).toBeLessThan(60);
      expect(mockPrisma.userPointsTransaction.createMany).toHaveBeenCalledWith({
        data: [expect.objectContaining({
          type: 'COMPLETE_QUIZ',
          points: 25
        })],
        skipDuplicates: true,
      });
    });

    it('同一测评同一天重复完成时不应重复奖励积分', async () => {
      (mockPrisma.userPointsTransaction.createMany as jest.Mock).mockResolvedValueOnce({ count: 0 });
      setupPrismaMock(mockPrisma, 'quizAttempt', 'create', { id: 'attempt-daily-repeat' } as any);
      setupPrismaMock(mockPrisma, 'userActivity', 'create', {} as any);
      setupPrismaMock(mockPrisma, 'learningProgress', 'findUnique', null);

      const response = await submitQuiz(new NextRequest('http://localhost:3000/api/quiz/submit', {
        method: 'POST',
        headers: { authorization: 'Bearer valid-token', 'content-type': 'application/json' },
        body: JSON.stringify(mockQuizData),
      }));
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.pointsEarned).toBe(0);
      expect(mockPrisma.user.update).not.toHaveBeenCalled();
    });

    it('应该处理新成就奖励', async () => {
      const mockAchievements = [
        { id: 'first-quiz', title: '首次测验', points: 50 },
        { id: 'quiz-master', title: '测验大师', points: 100 }
      ];
      
      mockCheckAchievementsForQuiz.mockResolvedValue(mockAchievements as any);
      setupPrismaMock(mockPrisma, 'quizAttempt', 'create', { id: 'attempt-1' } as any);
      setupPrismaMock(mockPrisma, 'userActivity', 'create', {} as any);
      setupPrismaMock(mockPrisma, 'userPointsTransaction', 'create', {} as any);
      setupPrismaMock(mockPrisma, 'user', 'update', {} as any);
      setupPrismaMock(mockPrisma, 'learningProgress', 'findUnique', null);

      const request = new NextRequest('http://localhost:3000/api/quiz/submit', {
        method: 'POST',
        headers: {
          'authorization': 'Bearer valid-token',
          'content-type': 'application/json'
        },
        body: JSON.stringify(mockQuizData)
      });

      const response = await submitQuiz(request);
      const data = await response.json();

      expect(data.newAchievements).toEqual(mockAchievements);
      expect(data.totalPointsEarned).toBe(215); // 65 + 50 + 100
    });

    it('应该在未授权时返回401', async () => {
      const request = new NextRequest('http://localhost:3000/api/quiz/submit', {
        method: 'POST',
        headers: {
          'content-type': 'application/json'
        },
        body: JSON.stringify(mockQuizData)
      });

      const response = await submitQuiz(request);
      const data = await response.json();

      expect(response.status).toBe(401);
      expect(data.error).toBe('未授权');
    });

    it('应该在令牌无效时返回401', async () => {
      setupAuthMock(mockVerifyToken, null);

      const request = new NextRequest('http://localhost:3000/api/quiz/submit', {
        method: 'POST',
        headers: {
          'authorization': 'Bearer invalid-token',
          'content-type': 'application/json'
        },
        body: JSON.stringify(mockQuizData)
      });

      const response = await submitQuiz(request);
      const data = await response.json();

      expect(response.status).toBe(401);
      expect(data.error).toBe('无效的令牌');
    });

    it('应该在数据库错误时返回500', async () => {
      setupPrismaMock(mockPrisma, 'quizAttempt', 'create', new Error('Database error'));

      const request = new NextRequest('http://localhost:3000/api/quiz/submit', {
        method: 'POST',
        headers: {
          'authorization': 'Bearer valid-token',
          'content-type': 'application/json'
        },
        body: JSON.stringify(mockQuizData)
      });

      const response = await submitQuiz(request);
      const data = await response.json();

      expect(response.status).toBe(500);
      expect(data.error).toBe('保存测评结果失败');
      expect(data.details).toBeUndefined();
    });
  });

  describe('GET /api/user/activities', () => {
    it('按 quizId 获取正式测评活动时应在服务端过滤', async () => {
      (mockPrisma.userActivity.findMany as jest.Mock).mockResolvedValueOnce([]);
      const response = await getUserActivities(new NextRequest('http://localhost/api/user/activities?action=COMPLETE_QUIZ&quizId=quiz-ch3-addressing&limit=1', {
        headers: { authorization: 'Bearer valid-token' },
      }));
      expect(response.status).toBe(200);
      expect(mockPrisma.userActivity.findMany).toHaveBeenCalledWith(expect.objectContaining({
        where: expect.objectContaining({
          userId: 'test-user-id',
          action: 'COMPLETE_QUIZ',
          details: { contains: '"quizId":"quiz-ch3-addressing"' },
        }),
        take: 1,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      }));
    });

    it('任务回执应按 pathId、quizId 和测评阶段精确读取记录', async () => {
      (mockPrisma.userActivity.findMany as jest.Mock).mockResolvedValueOnce([]);
      const response = await getUserActivities(new NextRequest('http://localhost/api/user/activities?action=COMPLETE_QUIZ&quizId=quiz-ch3-addressing&pathId=path_001&assessmentMode=initial&limit=1', {
        headers: { authorization: 'Bearer valid-token' },
      }));
      expect(response.status).toBe(200);
      expect(mockPrisma.userActivity.findMany).toHaveBeenCalledWith(expect.objectContaining({
        where: expect.objectContaining({
          userId: 'test-user-id',
          action: 'COMPLETE_QUIZ',
          AND: [
            { details: { contains: '"quizId":"quiz-ch3-addressing"' } },
            { details: { contains: '"pathId":"path_001"' } },
            { details: { contains: '"assessmentMode":"initial"' } },
          ],
        }),
        take: 1,
      }));
    });
  });

  describe('GET /api/quiz/history', () => {
    const mockQuizHistory = [
      {
        id: 'attempt-1',
        userId: 'test-user-id',
        quizId: 'comprehensive-assessment',
        score: 85,
        totalQuestions: 20,
        correctAnswers: 17,
        timeSpent: 1200,
        completedAt: new Date('2024-01-15T10:00:00Z')
      },
      {
        id: 'attempt-2',
        userId: 'test-user-id',
        quizId: 'comprehensive-assessment',
        score: 92,
        totalQuestions: 20,
        correctAnswers: 18,
        timeSpent: 1100,
        completedAt: new Date('2024-01-10T14:30:00Z')
      }
    ];

    it('应该成功获取测验历史', async () => {
      setupPrismaMock(mockPrisma, 'quizAttempt', 'findMany', mockQuizHistory);
      setupPrismaMock(mockPrisma, 'quizAttempt', 'count', 2);

      const request = new NextRequest('http://localhost:3000/api/quiz/history', {
        method: 'GET',
        headers: {
          'authorization': 'Bearer valid-token'
        }
      });

      const response = await getQuizHistory(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.history).toEqual(mockQuizHistory.map(({ userId: _userId, ...attempt }) => attempt));
      expect(data.stats).toEqual({
        totalAttempts: 2,
        averageScore: 89, // (85 + 92) / 2 = 88.5, rounded to 89
        bestScore: 92,
        latestScore: 85,
        totalTimeSpent: 2300 // 1200 + 1100
      });

      expect(mockPrisma.quizAttempt.findMany).toHaveBeenCalledWith({
        where: {
          userId: 'test-user-id',
          completedAt: { lte: expect.any(Date) },
        },
        orderBy: { completedAt: 'desc' },
        take: 20,
        select: {
          id: true,
          quizId: true,
          score: true,
          totalQuestions: true,
          correctAnswers: true,
          timeSpent: true,
          startedAt: true,
          completedAt: true,
        },
      });
    });

    it('历史接口不得返回答题正文、答案或用户内部编号', async () => {
      setupPrismaMock(mockPrisma, 'quizAttempt', 'findMany', [{
        ...mockQuizHistory[0],
        answers: JSON.stringify({ questionResults: { 1: { correctAnswer: 'secret' } } }),
      }]);
      setupPrismaMock(mockPrisma, 'quizAttempt', 'count', 1);

      const response = await getQuizHistory(new NextRequest('http://localhost:3000/api/quiz/history', {
        method: 'GET',
        headers: { authorization: 'Bearer valid-token' },
      }));
      const data = await response.json();
      expect(response.status).toBe(200);
      expect(data.history[0]).not.toHaveProperty('answers');
      expect(data.history[0]).not.toHaveProperty('userId');
    });

    it('应该按当前用户精确核对测评回执并只返回提交后的公开结果', async () => {
      const source = { title: '串口课件', page: 11, url: '/resources/course/course-slides.pdf#page=11' };
      setupPrismaMock(mockPrisma, 'quizAttempt', 'findFirst', {
        ...mockQuizHistory[0],
        startedAt: new Date('2024-01-15T09:40:00Z'),
        answers: JSON.stringify({
          assessmentMode: 'retest',
          pathId: 'path-1',
          weakAreas: ['3.1.2'],
          scoresByKA: { '3.1.2': { correct: 0, total: 1, score: 0 } },
          questionResults: { '49': { correct: false, correctAnswer: 'A', explanation: '按串口工作方式判断。', source } },
        }),
      });

      const response = await getQuizHistory(new NextRequest(
        'http://localhost:3000/api/quiz/history?attemptId=attempt-1&expectedUserId=test-user-id',
        { headers: { authorization: 'Bearer valid-token' } },
      ));
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.ownerId).toBe('test-user-id');
      expect(data.sampleSize).toMatchObject({ questions: 20 });
      expect(data.sampleSize).not.toHaveProperty('answered');
      expect(data.receipt).toMatchObject({
        ownerId: 'test-user-id',
        attemptId: 'attempt-1',
        quizId: 'comprehensive-assessment',
        assessmentMode: 'retest',
        pathId: 'path-1',
        weakAreas: ['3.1.2'],
        scoresByKA: { '3.1.2': { correct: 0, total: 1, score: 0 } },
        questionResults: { '49': { correct: false, correctAnswer: 'A', explanation: '按串口工作方式判断。', source } },
      });
      expect(data.receipt).not.toHaveProperty('answers');
      expect(data.receipt).not.toHaveProperty('userId');
      expect(data.receipt.review).toMatchObject({ order: 'unavailable', questions: [{ id: 49, selectedAnswer: null }] });
      expect(mockPrisma.quizAttempt.findFirst).toHaveBeenCalledWith(expect.objectContaining({
        where: expect.objectContaining({
          id: 'attempt-1',
          userId: 'test-user-id',
          completedAt: { lte: expect.any(Date) },
        }),
      }));
    });

    it('只读回看保留原选择和判分，旧题序不伪装成已记录', async () => {
      const question = quizQuestions.find((item) => item.id === 4)!;
      setupPrismaMock(mockPrisma, 'quizAttempt', 'findFirst', {
        ...mockQuizHistory[0], totalQuestions: 2,
        answers: JSON.stringify({ answers: { '4': '直接寻址', '999999': '' }, questionResults: {
          '4': { correct: false, correctAnswer: '原回执答案', explanation: '原回执解析' },
          '999999': { correct: false, correctAnswer: '旧题答案' },
        } }),
      });
      const response = await getQuizHistory(new NextRequest('http://localhost/api/quiz/history?attemptId=attempt-1&expectedUserId=test-user-id', {
        headers: { authorization: 'Bearer valid-token' },
      }));
      const body = await response.json();
      expect(body.sampleSize).toMatchObject({ questions: 2, answered: 1 });
      expect(body.receipt.review).toMatchObject({ order: 'unavailable', questions: [
        { id: 4, selectedAnswer: '直接寻址', questionSource: 'current-bank', question: { questionText: question.questionText } },
        { id: 999999, selectedAnswer: '', questionSource: 'unavailable', question: null },
      ] });
      expect(body.receipt.review.questions[0].question).not.toHaveProperty('correctAnswer');
      expect(body.receipt.questionResults['4'].correctAnswer).toBe('原回执答案');
      expect(mockPrisma.quizAttempt.create).not.toHaveBeenCalled();
      expect(mockPrisma.quizAttempt.update).not.toHaveBeenCalled();
    });

    it('新回执按原题序和公开题干快照回看，过滤快照附加答案字段', async () => {
      setupPrismaMock(mockPrisma, 'quizAttempt', 'findFirst', {
        ...mockQuizHistory[0], totalQuestions: 2,
        answers: JSON.stringify({ answers: { '4': 'B', '13': 'A' }, questionOrderIds: [13, 4], questionSnapshots: [
          { id: 13, type: 'multiple-choice', questionText: '提交时题干', options: ['A', 'B'], ka: '3.5', chapter: 3, correctAnswer: '不得从快照泄露' },
        ] }),
      });
      const response = await getQuizHistory(new NextRequest('http://localhost/api/quiz/history?attemptId=attempt-1&expectedUserId=test-user-id', {
        headers: { authorization: 'Bearer valid-token' },
      }));
      const body = await response.json();
      expect(body.receipt.review.order).toBe('recorded');
      expect(body.receipt.review.questions.map((item: { id: number }) => item.id)).toEqual([13, 4]);
      expect(body.receipt.review.questions[0]).toMatchObject({ questionSource: 'snapshot', selectedAnswer: 'A', question: { questionText: '提交时题干' } });
      expect(body.receipt.review.questions[0].question).not.toHaveProperty('correctAnswer');
      expect(body.receipt.questionResults).toEqual({});
    });

    it('旧寻址回执缺解析时仅另列既有课程补充，不篡改原判分', async () => {
      setupPrismaMock(mockPrisma, 'quizAttempt', 'findFirst', {
        ...mockQuizHistory[0], totalQuestions: 1,
        answers: JSON.stringify({ answers: { '4': '直接寻址' }, questionResults: {
          '4': { correct: false, correctAnswer: '立即寻址' },
        } }),
      });
      const response = await getQuizHistory(new NextRequest('http://localhost/api/quiz/history?attemptId=attempt-1&expectedUserId=test-user-id', {
        headers: { authorization: 'Bearer valid-token' },
      }));
      const body = await response.json();
      expect(body.receipt.questionResults['4']).toEqual({ correct: false, correctAnswer: '立即寻址' });
      expect(body.receipt.review.questions[0]).toMatchObject({ selectedAnswer: '直接寻址', supplement: {
        explanation: expect.stringContaining('操作数直接编码在指令中'),
        source: { kind: 'guide', experimentId: 'exp02', section: '8051 寻址方式', url: '/simulation?experiment=exp02&view=guide' },
      } });
      expect(mockPrisma.quizAttempt.update).not.toHaveBeenCalled();
    });

    it.each([
      ['?attemptId=attempt-1&expectedUserId=other-user', 409, 'ACCOUNT_CHANGED'],
      ['?expectedUserId=other-user', 409, 'ACCOUNT_CHANGED'],
      ['?attemptId=attempt-1', 400, 'INVALID_INPUT'],
    ])('历史回执核验先校对账号且不误判为不存在：%s', async (query, status, code) => {
      const response = await getQuizHistory(new NextRequest(`http://localhost/api/quiz/history${query}`, {
        headers: { authorization: 'Bearer valid-token' },
      }));
      expect(response.status).toBe(status);
      expect(await response.json()).toMatchObject({ code });
      expect(mockPrisma.quizAttempt.findFirst).not.toHaveBeenCalled();
      expect(mockPrisma.quizAttempt.findMany).not.toHaveBeenCalled();
    });

    it('历史回执兼容旧结果并过滤损坏的解析及不可信页链接', async () => {
      const guideSource = { kind: 'guide', title: '实验2网页指导', experimentId: 'exp02', section: '8051 寻址方式', url: '/simulation?experiment=exp02&view=guide' };
      setupPrismaMock(mockPrisma, 'quizAttempt', 'findFirst', {
        ...mockQuizHistory[0],
        answers: JSON.stringify({
          questionResults: {
            '1': { correct: true, correctAnswer: 'A' },
            '2': { correct: false, correctAnswer: 'B', explanation: '正常解析', source: { title: '伪造', page: 1, url: 'javascript:alert(1)' } },
            '3': { correct: false, correctAnswer: 'C', explanation: { malformed: true } },
            '4': { correct: 'true', correctAnswer: 'D' },
            '5': { correct: true, correctAnswer: 'E', explanation: '已有指导正文。', source: guideSource },
            '6': { correct: true, correctAnswer: 'F', explanation: '拒绝错配链接。', source: { ...guideSource, url: '/simulation?experiment=exp03&view=guide' } },
          },
        }),
      });
      const response = await getQuizHistory(new NextRequest('http://localhost/api/quiz/history?attemptId=attempt-1&expectedUserId=test-user-id', {
        headers: { authorization: 'Bearer valid-token' },
      }));
      const data = await response.json();
      expect(response.status).toBe(200);
      expect(data.receipt.questionResults).toEqual({
        '1': { correct: true, correctAnswer: 'A' },
        '2': { correct: false, correctAnswer: 'B', explanation: '正常解析' },
        '3': { correct: false, correctAnswer: 'C' },
        '5': { correct: true, correctAnswer: 'E', explanation: '已有指导正文。', source: guideSource },
        '6': { correct: true, correctAnswer: 'F', explanation: '拒绝错配链接。' },
      });
    });

    it('本地回执编号在服务端不存在时应该返回404', async () => {
      setupPrismaMock(mockPrisma, 'quizAttempt', 'findFirst', null);

      const response = await getQuizHistory(new NextRequest(
        'http://localhost:3000/api/quiz/history?attemptId=attempt-missing&expectedUserId=test-user-id',
        { headers: { authorization: 'Bearer valid-token' } },
      ));

      expect(response.status).toBe(404);
      expect(await response.json()).toEqual({ error: '测评回执不存在' });
    });

    it('应该处理空的测验历史', async () => {
      setupPrismaMock(mockPrisma, 'quizAttempt', 'findMany', []);
      setupPrismaMock(mockPrisma, 'quizAttempt', 'count', 0);

      const request = new NextRequest('http://localhost:3000/api/quiz/history', {
        method: 'GET',
        headers: {
          'authorization': 'Bearer valid-token'
        }
      });

      const response = await getQuizHistory(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.history).toEqual([]);
      expect(data.stats).toEqual({
        totalAttempts: 0,
        averageScore: 0,
        bestScore: 0,
        latestScore: 0,
        totalTimeSpent: 0
      });
    });

    it('应该在未授权时返回401', async () => {
      const request = createMockNextRequest('http://localhost:3000/api/quiz/history', {
        method: 'GET'
      }) as any;

      const response = await getQuizHistory(request);
      const data = await response.json();

      expect(response.status).toBe(401);
      expect(data.error).toBe('未授权');
    });

    it('应该在令牌无效时返回401', async () => {
      setupAuthMock(mockVerifyToken, null);

      const request = new NextRequest('http://localhost:3000/api/quiz/history', {
        method: 'GET',
        headers: {
          'authorization': 'Bearer invalid-token'
        }
      });

      const response = await getQuizHistory(request);
      const data = await response.json();

      expect(response.status).toBe(401);
      expect(data.error).toBe('无效的令牌');
    });

    it('应该在数据库错误时返回500', async () => {
      setupPrismaMock(mockPrisma, 'quizAttempt', 'findMany', new Error('Database connection failed'));

      const request = new NextRequest('http://localhost:3000/api/quiz/history', {
        method: 'GET',
        headers: {
          'authorization': 'Bearer valid-token'
        }
      });

      const response = await getQuizHistory(request);
      const data = await response.json();

      expect(response.status).toBe(500);
      expect(data.error).toBe('获取测验历史失败');
      expect(data.details).toBeUndefined();
    });
  });
});
