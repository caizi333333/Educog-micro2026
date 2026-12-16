import { NextResponse } from 'next/server';
import { z } from 'zod';
import { quizQuestions } from '@/lib/quiz-data';
import { subjectiveQuestions } from '@/lib/subjective-data';
import { composeFullMockPaper, scaleSectionScore } from '@/lib/final-full-mock';
import { normalizeFinalObjectiveSeed } from '@/lib/final-objective-sample';
import { requireClassroomApiAccess } from '@/lib/classroom-access';
import { verifyToken } from '@/lib/auth';

const submitSchema = z.object({
  seed: z.string().max(64).nullish(),
  course: z.enum(['0872', '3084']).nullish(),
  answers: z.record(z.string(), z.string()).default({}),
});

// 判分闭环:服务端按同一种子+课程重推同一卷面,客观题逐题比对;
// 回执携带主观题 correctAnswer+rubric 供翻牌自评——自评不上传,AI 不作权威判分。
export async function POST(request: Request): Promise<NextResponse> {
  const denied = await requireClassroomApiAccess(request);
  if (denied) return denied;
  const authorization = request.headers.get('authorization');
  const token = authorization?.startsWith('Bearer ') ? authorization.slice(7) : null;
  const payload = token ? await verifyToken(token) : null;
  if (!payload) return NextResponse.json({ error: '请先登录再交卷' }, { status: 401 });

  const rawBody: unknown = await request.json().catch(() => null);
  const parsed = submitSchema.safeParse(rawBody);
  if (!parsed.success) return NextResponse.json({ error: '请求参数无效' }, { status: 400 });

  const seed = normalizeFinalObjectiveSeed(parsed.data.seed) ?? undefined;
  const paper = composeFullMockPaper(quizQuestions, subjectiveQuestions, {
    seed: seed ?? null,
    course: parsed.data.course ?? null,
  });

  const objectiveResults: Record<string, { correct: boolean; correctAnswer: string; explanation?: string }> = {};
  let objectiveEarned = 0;
  for (const pick of paper.objective) {
    const q = pick.question;
    const student = (parsed.data.answers[String(q.id)] ?? '').trim();
    const correctAnswer = q.correctAnswer ?? '';
    const correct = student !== '' && correctAnswer !== '' && student === correctAnswer;
    if (correct) objectiveEarned += 1;
    objectiveResults[String(q.id)] = {
      correct,
      correctAnswer,
      ...(q.explanation ? { explanation: q.explanation } : {}),
    };
  }

  return NextResponse.json({
    seed: paper.seed,
    objective: {
      total: paper.objective.length,
      earned: objectiveEarned,
      scaledScore: scaleSectionScore(objectiveEarned, paper.objective.length, 'objective'),
      results: objectiveResults,
    },
    subjective: paper.subjective.map((item) => ({
      section: item.section,
      id: item.question.id,
      points: item.question.points,
      correctAnswer: item.question.correctAnswer,
      rubric: item.question.rubric,
    })),
    sectionPoints: paper.sectionPoints,
  });
}
