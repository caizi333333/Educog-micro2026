import { NextResponse } from 'next/server';
import { quizQuestions, toPublicQuestion } from '@/lib/quiz-data';
import { subjectiveQuestions, toPublicSubjectiveQuestion } from '@/lib/subjective-data';
import { composeFullMockPaper, FULL_MOCK_SEED_PATTERN, FULL_MOCK_DEFAULT_SEED } from '@/lib/final-full-mock';
import { normalizeFinalObjectiveSeed } from '@/lib/final-objective-sample';
import { requireClassroomApiAccess } from '@/lib/classroom-access';
import type { CourseCode } from '@/lib/course-scope';

// 期末全真模拟组卷下发：客观题与主观题全部剥离答案面;
// 主观题 correctAnswer/rubric 只在 submit 后随回执公开(与大题特训翻牌同口径)。
export async function GET(request: Request): Promise<NextResponse> {
  const denied = await requireClassroomApiAccess(request);
  if (denied) return denied;

  const { searchParams } = new URL(request.url);
  const seedRaw = searchParams.get('seed');
  if (seedRaw !== null && seedRaw !== '' && !FULL_MOCK_SEED_PATTERN.test(seedRaw)) {
    return NextResponse.json({ error: '组卷种子格式无效' }, { status: 400 });
  }
  const courseParam = searchParams.get('course');
  const course: CourseCode | null = courseParam === '3084' || courseParam === '0872' ? courseParam : null;
  const seed = normalizeFinalObjectiveSeed(seedRaw) ?? FULL_MOCK_DEFAULT_SEED;
  const paper = composeFullMockPaper(quizQuestions, subjectiveQuestions, { seed, course });

  return NextResponse.json({
    seed,
    questionSetVersion: seed,
    objective: paper.objective.map((pick) => toPublicQuestion(pick.question)),
    subjective: paper.subjective.map((item) => ({
      section: item.section,
      question: toPublicSubjectiveQuestion(item.question),
    })),
    sectionPoints: paper.sectionPoints,
  });
}
