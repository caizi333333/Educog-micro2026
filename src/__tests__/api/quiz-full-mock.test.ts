/**
 * 期末全真模拟 API：组卷下发剥离答案、种子闭环、判分一致性。
 */
import { GET } from '@/app/api/quiz/full-mock/route';
import { POST } from '@/app/api/quiz/full-mock/submit/route';

jest.mock('@/lib/classroom-access', () => ({
  requireClassroomApiAccess: jest.fn().mockResolvedValue(null),
}));
jest.mock('@/lib/auth', () => ({
  verifyToken: jest.fn().mockResolvedValue({ userId: 'student1', role: 'STUDENT' }),
}));

function getReq(url: string): Request {
  return new Request(url);
}
function postReq(body: unknown): Request {
  return new Request('http://localhost/api/quiz/full-mock/submit', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: 'Bearer valid' },
    body: JSON.stringify(body),
  });
}

describe('GET /api/quiz/full-mock', () => {
  it('下发结构完整且剥离全部答案面', async () => {
    const res = await GET(getReq('http://localhost/api/quiz/full-mock?seed=api-test-1'));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.seed).toBe('api-test-1');
    expect(data.objective).toHaveLength(26);
    expect(data.subjective.length).toBeGreaterThan(4);
    for (const q of data.objective) {
      expect(q).not.toHaveProperty('correctAnswer');
      expect(q).not.toHaveProperty('explanation');
    }
    for (const item of data.subjective) {
      expect(item.question).not.toHaveProperty('correctAnswer');
      expect(item.question).not.toHaveProperty('rubric');
      expect(['short-answer', 'write-instruction', 'comprehensive', 'drawing']).toContain(item.section);
    }
    expect(data.sectionPoints.drawing).toBeGreaterThan(0);
  });

  it('非法种子 400，空种子回落默认', async () => {
    const bad = await GET(getReq('http://localhost/api/quiz/full-mock?seed=seed_%space'));
    expect(bad.status).toBe(400);
    const empty = await GET(getReq('http://localhost/api/quiz/full-mock?seed='));
    expect(empty.status).toBe(200);
    const d = await empty.json();
    expect(d.seed).toBe('final-full-mock-v1');
  });
});

describe('POST /api/quiz/full-mock/submit', () => {
  it('同种子判分闭环：正确答案回推一致，主观题答案面随回执公开', async () => {
    // 先取卷，全部按真实正确答案作答
    const paperRes = await GET(getReq('http://localhost/api/quiz/full-mock?seed=api-loop-1'));
    const paper = await paperRes.json();
    // 客户端看不到答案,这里直接用题库重推一遍做"标准答案"作答——验证服务端闭环
    const { quizQuestions } = await import('@/lib/quiz-data');
    const { composeFullMockPaper } = await import('@/lib/final-full-mock');
    const { subjectiveQuestions } = await import('@/lib/subjective-data');
    const truth = composeFullMockPaper(quizQuestions, subjectiveQuestions, { seed: 'api-loop-1' });
    const answers: Record<string, string> = {};
    for (const pick of truth.objective) answers[String(pick.question.id)] = pick.question.correctAnswer ?? '';
    // 校验 GET 下发的卷面与服务端重推一致(闭环前提)
    expect(paper.objective.map((q: { id: number }) => q.id)).toEqual(truth.objective.map((p) => p.question.id));

    const res = await POST(postReq({ seed: 'api-loop-1', answers }));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.objective.earned).toBe(26);
    expect(data.objective.scaledScore).toBe(30);
    // 主观题答案面公开
    for (const item of data.subjective) {
      expect(item.correctAnswer.length).toBeGreaterThan(0);
      expect(item.rubric.length).toBeGreaterThan(0);
    }
  });

  it('错配种子按自己的卷面判分：别卷答案不得分', async () => {
    const { quizQuestions } = await import('@/lib/quiz-data');
    const { composeFullMockPaper } = await import('@/lib/final-full-mock');
    const { subjectiveQuestions } = await import('@/lib/subjective-data');
    const other = composeFullMockPaper(quizQuestions, subjectiveQuestions, { seed: 'other-seed-9' });
    const answers: Record<string, string> = {};
    for (const pick of other.objective) answers[String(pick.question.id)] = pick.question.correctAnswer ?? '';
    const res = await POST(postReq({ seed: 'mine-seed-1', answers }));
    const data = await res.json();
    // 两卷题目交集有限,得分必然低于满分
    expect(data.objective.earned).toBeLessThan(26);
  });

  it('未登录 401', async () => {
    const { verifyToken } = await import('@/lib/auth');
    (verifyToken as jest.Mock).mockResolvedValueOnce(null);
    const res = await POST(postReq({ seed: 'x', answers: {} }));
    expect(res.status).toBe(401);
  });
});
