import { NextResponse } from 'next/server';
import { getComprehensiveQuestions, getFinalObjectiveQuestions, quizQuestions, toPublicQuestion } from '@/lib/quiz-data';
import { FINAL_OBJECTIVE_SAMPLE_SEED, FINAL_OBJECTIVE_TOPIC_ID } from '@/lib/final-objective-sample';
import {
  ADDRESSING_QUESTION_SET_VERSION,
  ADDRESSING_TOPIC_ID,
  AI_LITERACY_TOPIC_ID,
  getAddressingQuestionIds,
  getAiLiteracyQuestionIds,
} from '@/lib/lesson-tasks';
import { getDataProvenance } from '@/lib/env';
import { requireClassroomApiAccess } from '@/lib/classroom-access';
import { verifyToken } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { questionScope, visibilityFor, type CourseCode } from '@/lib/course-scope';

export async function GET(request: Request): Promise<NextResponse> {
  const denied = await requireClassroomApiAccess(request);
  if (denied) return denied;

  const { searchParams } = new URL(request.url);
  const topic = searchParams.get('topic');
  const mode = searchParams.get('mode');
  const chapterRaw = searchParams.get('chapter');
  const chapter = chapterRaw === null ? null : Number(chapterRaw);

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

  // 课程视角：按学生所在班级 courseCode 过滤另一门课大纲外的题目。
  // 固定题集（专项/期末样板/AI素养）按课程情境手工命制，不做二次过滤。
  let scopeCourse: CourseCode | null = null;
  const authorization = request.headers.get('authorization');
  if (authorization?.startsWith('Bearer ')) {
    const payload = await verifyToken(authorization.substring(7));
    if (payload) {
      const enrollment = await prisma.classEnrollment.findFirst({
        where: { userId: payload.userId, status: 'ACTIVE', classGroup: { courseCode: { not: null } } },
        select: { classGroup: { select: { courseCode: true } } },
      });
      const code = enrollment?.classGroup.courseCode;
      if (code === '0872' || code === '3084') scopeCourse = code;
    }
  }
  const inScope = (q: { chapter: number; questionText: string }): boolean => {
    if (!scopeCourse) return true;
    return visibilityFor(questionScope(q.chapter, q.questionText), scopeCourse) !== 'other-course';
  };

  let selected = getComprehensiveQuestions().filter(inScope);
  if (topic === ADDRESSING_TOPIC_ID) {
    const allowedIds = new Set(getAddressingQuestionIds(mode));
    selected = quizQuestions.filter((question) => allowedIds.has(question.id));
  } else if (topic === AI_LITERACY_TOPIC_ID) {
    const allowedIds = new Set(getAiLiteracyQuestionIds());
    selected = quizQuestions.filter((question) => allowedIds.has(question.id));
  } else if (topic === FINAL_OBJECTIVE_TOPIC_ID) {
    selected = getFinalObjectiveQuestions();
  } else if (chapter !== null) {
    selected = quizQuestions.filter((question) => question.chapter === chapter).filter(inScope);
  }

  return NextResponse.json(
    {
      success: true,
      dataProvenance: getDataProvenance(),
      asOf: new Date().toISOString(),
      sampleSize: { questions: selected.length },
      questionSetVersion: topic === ADDRESSING_TOPIC_ID
        ? ADDRESSING_QUESTION_SET_VERSION
        : topic === FINAL_OBJECTIVE_TOPIC_ID
          ? FINAL_OBJECTIVE_SAMPLE_SEED
          : null,
      data: selected.map(toPublicQuestion),
    },
    { headers: { 'Cache-Control': 'private, no-store' } },
  );
}
