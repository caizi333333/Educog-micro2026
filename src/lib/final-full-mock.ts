/**
 * 期末全真模拟组卷（二期）：真卷结构 单选+简答+写汇编指令+综合应用+作图。
 *
 * 口径（2026-12-12 教师拍板）：
 *  - 无限组卷但全部从题库筛选；考点分布按实际考试范围；像考试现场但不是原卷；
 *  - 主观题走「先动笔 → 翻牌对照评分细则 → 自评」闭环，AI 不做权威判分；
 *  - 零低级错误、绝不超纲是底线：主观题必过 subjectiveExamScope 红线过滤。
 *
 * 结构：单选 26 席（复用 final-objective 引擎，考点分布即真卷客观题分布）
 *   + 简答(10分档) + 写指令(20分档) + 综合(30分档) + 作图(10分档)。
 * 题库主观题分值以 6/8/10 为主，无法逐项凑齐真卷点值，故各分区按「分档」
 * 选题，报告按真卷权重（30/10/20/30/10）折算为百分制——卷面印有各题分值，
 * 折算规则在报告页明示，不隐瞒不夸大。
 */

import type { Question } from '@/lib/quiz-data';
import { subjectiveExamScope } from '@/lib/exam-scope';
import type { CourseCode } from '@/lib/course-scope';
import type { SubjectiveQuestion } from '@/lib/subjective-data';
import {
  FINAL_OBJECTIVE_BLUEPRINT,
  normalizeFinalObjectiveSeed,
  selectFinalObjectivePaper,
  type FinalObjectivePick,
} from '@/lib/final-objective-sample';

/** 主观题分区（对应真卷大题）。 */
export type FullMockSection = 'short-answer' | 'write-instruction' | 'comprehensive' | 'drawing';

export type FullMockSubjectiveItem = {
  /** 分区 */
  section: FullMockSection;
  question: SubjectiveQuestion;
};

export type FullMockPaper = {
  seed: string;
  objective: FinalObjectivePick<Question>[];
  subjective: FullMockSubjectiveItem[];
  /** 各分区卷面分值合计（未折算），报告折算权重见 SECTION_EXAM_WEIGHT。 */
  sectionPoints: Record<FullMockSection, number>;
};

/** 真卷权重：单选 30 / 简答 10 / 写指令 20 / 综合 30 / 作图 10。 */
export const SECTION_EXAM_WEIGHT = {
  objective: 30,
  'short-answer': 10,
  'write-instruction': 20,
  comprehensive: 30,
  drawing: 10,
} as const;

export const FULL_MOCK_SEED_PATTERN = /^[a-z0-9][a-z0-9-]{0,63}$/i;
export const FULL_MOCK_DEFAULT_SEED = 'final-full-mock-v1';

// ────────────────────────────────────────────────────────────
// 主观题 → 真卷大题分区归类。类型为自由文本,按关键词优先级归桶;
// 覆盖性由测试强制:任何在纲主观题必须落入且仅落入一个分区。
// ────────────────────────────────────────────────────────────

const DRAWING_PATTERN = /画图|作图/;
const SHORT_ANSWER_PATTERN = /简答|原理(?!\+)|机理辨析|问答题|架构解析|硬件与三总线|综合换算|综合推导|时序计算/;
const COMPREHENSIVE_PATTERN = /压轴|系统|闭环|综合(?!汇编|换算|推导|机理辨析)|机理推演|工程|接口设计与编程|接口与汇编|计算\+完整|计算\+初始化|程序找茬|程序排错|程序诊断|找茬|排错|滤波|温度|恒温|绘图仪|频率计|门控|精度辨析|SAR|KCL|双极性|单极性/;

/**
 * 分区归类优先级：作图 > 简答 > 综合 > 写指令（兜底）。
 * 写指令兜底的理由：真卷 20 分大题主力军是指令/程序类，ch3/ch4 程序题
 * 未命中前三类的按指令编写计。
 */
export function classifySubjectiveSection(question: Pick<SubjectiveQuestion, 'type' | 'title' | 'chapter'>): FullMockSection {
  const probe = `${question.type} ${question.title}`;
  if (DRAWING_PATTERN.test(probe)) return 'drawing';
  if (SHORT_ANSWER_PATTERN.test(probe)) return 'short-answer';
  if (COMPREHENSIVE_PATTERN.test(probe)) return 'comprehensive';
  return 'write-instruction';
}

/** 在纲主观题池：按课程考纲过滤（3084 放行第 10 章电机/开关量与第 9 章蜂鸣器；0872 保持无电机红线）。 */
export function inScopeSubjectivePool(
  questions: readonly SubjectiveQuestion[],
  course?: CourseCode | null,
): SubjectiveQuestion[] {
  return questions.filter((q) => subjectiveExamScope(q.chapter, `${q.title}\n${q.questionText}`, course) === 'exam');
}

// ────────────────────────────────────────────────────────────
// 种子随机（与 final-objective 同款 FNV-1a + mulberry32，分区独立流）
// ────────────────────────────────────────────────────────────

function fnv1a(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seededShuffle<T>(items: readonly T[], seedText: string): T[] {
  const rand = mulberry32(fnv1a(seedText));
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j]!, arr[i]!];
  }
  return arr;
}

/**
 * 分区选题：按目标分档从该分区池抽取。
 *  - drawing/short-answer：题数少，取头 1 题（作图）或按分档凑 1~2 题（简答）；
 *  - write-instruction/comprehensive：种子洗牌后贪心凑分，超过目标即停（最后一题
 *    纳入以保底题量），保障卷面覆盖而不死磕点值——折算在报告完成。
 */
/** 判定是否属于高难/拔高/超长题（本科期末模拟卷每套最多放 1 道，避免劝退）。 */
const HARD_OVERKILL_PATTERN = /压轴|KCL|双极性|中位值|非线性校正|滚珠丝杠|梯形加减速|方式\s*3|TB8|RB8|19200bps|24\s*位数字频率计|两级中断优先级全场景|74LS30/;

export function isHardSubjectiveQuestion(q: Pick<SubjectiveQuestion, 'level' | 'title' | 'questionText'>): boolean {
  if (q.level.includes('压轴')) return true;
  if (q.questionText.length > 360) return true;
  return HARD_OVERKILL_PATTERN.test(`${q.title} ${q.questionText}`);
}

/**
 * 分区选题（本科期末难度校准）：
 *  - drawing：取 1 题；
 *  - short-answer：取 1~2 题，优先标准基础题；
 *  - write-instruction / comprehensive：优先从标准期末难度池（基础/进阶/作业同型）抽题，
 *    整分区最多纳入 1 道高难/压轴题，且 comprehensive 上限 3 题（贴近真卷 30 分体量，不再超载到 43 分）。
 */
function pickSection(
  pool: readonly SubjectiveQuestion[],
  section: FullMockSection,
  targetPoints: number,
  seed: string,
): SubjectiveQuestion[] {
  const scoped = pool.filter((q) => classifySubjectiveSection(q) === section);
  if (scoped.length === 0) return [];
  if (section === 'drawing') {
    return seededShuffle(scoped, `${seed}::${section}`).slice(0, 1);
  }

  const standard = seededShuffle(scoped.filter((q) => !isHardSubjectiveQuestion(q)), `${seed}::${section}::std`);
  const hard = seededShuffle(scoped.filter((q) => isHardSubjectiveQuestion(q)), `${seed}::${section}::hard`);
  // 优先标准本科期末难度，高难题最多在末尾作为 1 道压轴备选
  const ordered = [...standard, ...hard.slice(0, 1)];

  const picked: SubjectiveQuestion[] = [];
  let sum = 0;
  const maxCount = section === 'short-answer' ? 2 : section === 'comprehensive' ? 3 : 3;
  const minCount = section === 'short-answer' ? 1 : 2;

  for (const q of ordered) {
    if (picked.length >= minCount && sum >= targetPoints) break;
    picked.push(q);
    sum += q.points;
    if (picked.length >= maxCount) break;
  }
  return picked;
}

export type ComposeFullMockOptions = {
  seed?: string | null;
  course?: CourseCode | null;
};

/**
 * 组卷：客观部分复用 final-objective 引擎(26 席考点分布即真卷客观分布),
 * 主观部分按真卷大题分档抽题。同一 seed+course 产出完全一致(判分闭环前提)。
 */
export function composeFullMockPaper(
  quizQuestions: readonly Question[],
  subjectivePool: readonly SubjectiveQuestion[],
  options: ComposeFullMockOptions = {},
): FullMockPaper {
  const seed = normalizeFinalObjectiveSeed(options.seed) ?? FULL_MOCK_DEFAULT_SEED;
  void FINAL_OBJECTIVE_BLUEPRINT;
  const objective = selectFinalObjectivePaper(quizQuestions, { seed });
  const scopedPool = inScopeSubjectivePool(subjectivePool, options.course);
  const subjective: FullMockSubjectiveItem[] = [];
  const order: Array<[FullMockSection, number]> = [
    ['short-answer', SECTION_EXAM_WEIGHT['short-answer']],
    ['write-instruction', SECTION_EXAM_WEIGHT['write-instruction']],
    ['comprehensive', SECTION_EXAM_WEIGHT.comprehensive],
    ['drawing', SECTION_EXAM_WEIGHT.drawing],
  ];
  const sectionPoints = {} as Record<FullMockSection, number>;
  for (const [section, target] of order) {
    const picked = pickSection(scopedPool, section, target, seed);
    sectionPoints[section] = picked.reduce((acc, q) => acc + q.points, 0);
    for (const question of picked) subjective.push({ section, question });
  }
  return { seed, objective, subjective, sectionPoints };
}

/** 报告折算：分区得分/分区卷面满分 × 真卷权重,合计即百分制总分。 */
export function scaleSectionScore(earned: number, fullMarks: number, section: keyof typeof SECTION_EXAM_WEIGHT): number {
  if (fullMarks <= 0) return 0;
  const weight = SECTION_EXAM_WEIGHT[section];
  return Math.round((earned / fullMarks) * weight * 10) / 10;
}
