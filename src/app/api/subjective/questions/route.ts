import { NextResponse } from 'next/server';
import { subjectiveQuestions, toPublicSubjectiveQuestion } from '@/lib/subjective-data';
import { getDataProvenance } from '@/lib/env';
import { verifyToken } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { visibilityFor, type ContentScope, type CourseCode } from '@/lib/course-scope';

// 主观题库按 3084 大纲章号组织：ch8=模拟量接口、ch9=加厚人机接口、ch10=电机控制。
// 0872 大纲无 A/D 与电机章、人机仅键盘+LED，故 ch8/ch10 整章与 ch9 的蜂鸣/LCD 题
// 对 0872 学生隔离；其余章节仅强关键词（ADC/DAC/蜂鸣/步进/模数/数模）命中才隔离，
// 避免把"定时器 PWM 调速"这类共享技能题误杀。
const STRONG_3084 = ['ADC', 'DAC', '模数', '数模', '蜂鸣', '步进', 'CD4051', '模拟量'];
const HUMAN_IFACE_3084 = ['蜂鸣', 'LCD1602', 'LCD'];
function subjectiveScope(chapter: number, text: string): ContentScope {
  if (chapter === 8 || chapter === 10) return 'c3084';
  if (chapter === 9) return HUMAN_IFACE_3084.some((w) => text.includes(w)) ? 'c3084' : 'shared';
  return STRONG_3084.some((w) => text.includes(w)) ? 'c3084' : 'shared';
}

// 3084 主观题库列表：题干可公开浏览，参考答案与评分细则由
// /api/subjective/reveal 在学生主动"翻牌"时单独下发，不走本接口。
export async function GET(request: Request): Promise<NextResponse> {
  const { searchParams } = new URL(request.url);
  const chapterRaw = searchParams.get('chapter');
  const chapter = chapterRaw === null ? null : Number(chapterRaw);
  if (chapterRaw !== null && (!Number.isInteger(chapter) || chapter === null || chapter < 1 || chapter > 11)) {
    return NextResponse.json({ error: '章节编号必须为 1-11' }, { status: 400 });
  }

  // 课程视角：按学生所在班级 courseCode 过滤另一门课大纲外的题目。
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

  const inScope = (q: { chapter: number; title?: string; questionText?: string }): boolean => {
    if (!scopeCourse) return true;
    const text = `${q.title ?? ''}|${q.questionText ?? ''}`;
    return visibilityFor(subjectiveScope(q.chapter, text), scopeCourse) !== 'other-course';
  };

  const selected = (chapter === null
    ? subjectiveQuestions
    : subjectiveQuestions.filter((question) => question.chapter === chapter)
  ).filter(inScope);

  return NextResponse.json(
    {
      success: true,
      dataProvenance: getDataProvenance(),
      asOf: new Date().toISOString(),
      sampleSize: { questions: selected.length },
      data: selected.map(toPublicSubjectiveQuestion),
    },
    { headers: { 'Cache-Control': 'private, no-store' } },
  );
}
