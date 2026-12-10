import { NextResponse } from 'next/server';
import { subjectiveQuestions, toPublicSubjectiveQuestion } from '@/lib/subjective-data';
import { getDataProvenance } from '@/lib/env';
import { subjectiveExamScope } from '@/lib/exam-scope';

// 期末直通口径：2026 秋红线对 0872/3084 一致（第1~6章核心+串口+CD4051/DAC0832/ADC0809+LED/按键），
// 不再按课程隔离；ch10/ch11 与题面命中拓展词的题默认隐藏，?ext=1 时放行。
// 题库按 3084 大纲章号组织（ch8=模拟量接口、ch9=加厚人机接口、ch10=电机控制）。
function isExamQuestion(question: { chapter: number; title?: string; questionText?: string }): boolean {
  const text = `${question.title ?? ''}|${question.questionText ?? ''}`;
  return subjectiveExamScope(question.chapter, text) === 'exam';
}

// 主观题库列表：题干可公开浏览，参考答案与评分细则由
// /api/subjective/reveal 在学生主动"翻牌"时单独下发，不走本接口。
export async function GET(request: Request): Promise<NextResponse> {
  const { searchParams } = new URL(request.url);
  const chapterRaw = searchParams.get('chapter');
  const chapter = chapterRaw === null ? null : Number(chapterRaw);
  const includeExtension = searchParams.get('ext') === '1';
  if (chapterRaw !== null && (!Number.isInteger(chapter) || chapter === null || chapter < 1 || chapter > 11)) {
    return NextResponse.json({ error: '章节编号必须为 1-11' }, { status: 400 });
  }

  let selected = chapter === null
    ? subjectiveQuestions
    : subjectiveQuestions.filter((question) => question.chapter === chapter);
  let extensionHidden = 0;
  if (!includeExtension) {
    const before = selected.length;
    selected = selected.filter(isExamQuestion);
    extensionHidden = before - selected.length;
  }

  return NextResponse.json(
    {
      success: true,
      dataProvenance: getDataProvenance(),
      asOf: new Date().toISOString(),
      sampleSize: { questions: selected.length },
      extensionHidden,
      data: selected.map(toPublicSubjectiveQuestion),
    },
    { headers: { 'Cache-Control': 'private, no-store' } },
  );
}
