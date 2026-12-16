import { NextResponse } from 'next/server';
import { getComprehensiveQuestions, quizQuestions, toPublicQuestion, type Question } from '@/lib/quiz-data';
import { FINAL_OBJECTIVE_SAMPLE_SEED, FINAL_OBJECTIVE_TOPIC_ID, normalizeFinalObjectiveSeed, selectFinalObjectivePaper } from '@/lib/final-objective-sample';
import {
  ADDRESSING_QUESTION_SET_VERSION,
  ADDRESSING_TOPIC_ID,
  AI_LITERACY_TOPIC_ID,
  getAddressingQuestionIds,
  getAiLiteracyQuestionIds,
} from '@/lib/lesson-tasks';
import { getDataProvenance } from '@/lib/env';
import { requireClassroomApiAccess } from '@/lib/classroom-access';
import { quizExamScope } from '@/lib/exam-scope';
import type { CourseCode } from '@/lib/course-scope';

function quizScopeText(question: Question): string {
  return question.type === 'code-completion' ? `${question.questionText}\n${question.code}` : question.questionText;
}

function isExamQuestion(question: Question, course: CourseCode | null): boolean {
  return quizExamScope(question.chapter, quizScopeText(question), course) === 'exam';
}

export async function GET(request: Request): Promise<NextResponse> {
  const denied = await requireClassroomApiAccess(request);
  if (denied) return denied;

  const { searchParams } = new URL(request.url);
  const topic = searchParams.get('topic');
  const mode = searchParams.get('mode');
  const chapterRaw = searchParams.get('chapter');
  const chapter = chapterRaw === null ? null : Number(chapterRaw);
  const includeExtension = searchParams.get('ext') === '1';
  const courseParam = searchParams.get('course');
  const course: CourseCode | null = courseParam === '3084' || courseParam === '0872' ? courseParam : null;

  if (topic !== null && topic !== ADDRESSING_TOPIC_ID && topic !== AI_LITERACY_TOPIC_ID && topic !== FINAL_OBJECTIVE_TOPIC_ID) {
    return NextResponse.json({ error: '测评主题不存在' }, { status: 400 });
  }
  if (mode !== null && mode !== 'initial' && mode !== 'retest') {
    return NextResponse.json({ error: '测评阶段无效' }, { status: 400 });
  }
  if (mode !== null && topic !== ADDRESSING_TOPIC_ID) {
    return NextResponse.json({ error: '测评阶段必须与专项主题同时使用' }, { status: 400 });
  }
  if (topic !== null && chapterRaw !== null) {
    return NextResponse.json({ error: '专项测评与章节测评不能同时指定' }, { status: 400 });
  }
  if (chapterRaw !== null && (!Number.isInteger(chapter) || chapter === null || chapter < 1 || chapter > 10)) {
    return NextResponse.json({ error: '章节编号必须为 1-10' }, { status: 400 });
  }

  // 一键组卷：seed 仅允许与期末客观模拟同用；缺省回退发布种子（首张卷全班一致）。
  const seedRaw = searchParams.get('seed');
  if (seedRaw !== null && topic !== FINAL_OBJECTIVE_TOPIC_ID) {
    return NextResponse.json({ error: '组卷种子只能与期末客观模拟同时使用' }, { status: 400 });
  }
  let finalObjectiveSeed = FINAL_OBJECTIVE_SAMPLE_SEED;
  if (topic === FINAL_OBJECTIVE_TOPIC_ID) {
    try {
      finalObjectiveSeed = normalizeFinalObjectiveSeed(seedRaw) ?? FINAL_OBJECTIVE_SAMPLE_SEED;
    } catch {
      return NextResponse.json({ error: '组卷种子格式无效' }, { status: 400 });
    }
  }

  // 期末范围过滤只作用于综合卷与按章练习；固定题集原样下发。
  const examFilterable = topic === null;

  let selected = getComprehensiveQuestions();
  let extensionHidden = 0;
  if (topic === ADDRESSING_TOPIC_ID) {
    const allowedIds = new Set(getAddressingQuestionIds(mode));
    selected = quizQuestions.filter((question) => allowedIds.has(question.id));
  } else if (topic === AI_LITERACY_TOPIC_ID) {
    const allowedIds = new Set(getAiLiteracyQuestionIds());
    selected = quizQuestions.filter((question) => allowedIds.has(question.id));
  } else if (topic === FINAL_OBJECTIVE_TOPIC_ID) {
    selected = selectFinalObjectivePaper(quizQuestions, { seed: finalObjectiveSeed }).map((pick) => pick.question);
  } else if (chapter !== null) {
    selected = quizQuestions.filter((question) => question.chapter === chapter);
  }
  if (examFilterable && !includeExtension) {
    const before = selected.length;
    selected = selected.filter((q) => isExamQuestion(q, course));
    extensionHidden = before - selected.length;
  }

  return NextResponse.json(
    {
      success: true,
      dataProvenance: getDataProvenance(),
      asOf: new Date().toISOString(),
      sampleSize: { questions: selected.length },
      extensionHidden,
      questionSetVersion: topic === ADDRESSING_TOPIC_ID
        ? ADDRESSING_QUESTION_SET_VERSION
        : topic === FINAL_OBJECTIVE_TOPIC_ID
          ? finalObjectiveSeed
          : null,
      data: selected.map(toPublicQuestion),
    },
    { headers: { 'Cache-Control': 'private, no-store' } },
  );
}
