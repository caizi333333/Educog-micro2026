import type { CourseCode } from '@/lib/course-scope';

/**
 * 2026 秋期末考查口径（0872 / 3084 红线一致）：
 *   第 1~6 章核心 + 串口 + 第 8 章 CD4051/DAC0832/ADC0809 + 第 9 章 LED/按键。
 *   不考：并行存储器扩展、步进/直流电机。
 * 平台单元 4（C51）、9（系统开发）、10（前沿）整体为「拓展」。
 * 单元 8 为混装区，按题面关键词判定；命中 EXAM_OUT_PATTERN 的题目标「拓展」。
 */

export type ExamScope = 'exam' | 'extension';

/** 0872 / 默认：期末不考的关键词（电机/并行扩展/非考纲芯片与外设）。 */
export const EXAM_OUT_PATTERN = /电机|步进|H桥|PWM|脉宽调制|占空比|蜂鸣|LCD|1602|点阵|8255|8155|存储器扩展|并行扩展|并行口扩展|6264|2764|6116|62256|EPROM|\d+\s?KB\s?(RAM|ROM)|PID|可控硅|光耦|继电器|AD574|CD4052|LF198|采样保持|RS-485|MAX232|74HC595/;

/** 3084 机电正式大纲：第 9 章含蜂鸣器、第 10 章含开关量/直流PWM/H桥/步进电机/8155，仅将并行扩展与超纲外设标为拓展。 */
export const EXAM_OUT_PATTERN_3084 = /LCD|1602|点阵|8255|存储器扩展|并行扩展|并行口扩展|6264|2764|6116|62256|EPROM|\d+\s?KB\s?(RAM|ROM)|PID|AD574|CD4052|LF198|采样保持|RS-485|MAX232|74HC595/;

/** 平台单元中整体不进入期末复习范围的单元（C51 / 系统开发 / 前沿）。 */
const EXTENSION_UNITS: ReadonlySet<number> = new Set([4, 9, 10]);

/** 3084 第 11 章可靠性与抗干扰关键词：属于 3084 正式大纲，0872 不纳入。 */
export const RELIABILITY_PATTERN_3084 = /可靠性|抗干扰|干扰|故障|看门狗|监控电路|滤波|屏蔽|接地/;

/**
 * 客观题（平台单元口径）期末范围判定。
 * questionText 由调用方组装：code-completion 题传 `${questionText}\n${code}`。
 */
export function quizExamScope(chapter: number, questionText: string, course?: CourseCode | null): ExamScope {
  if (course === '3084' && chapter === 9 && RELIABILITY_PATTERN_3084.test(questionText)) {
    return 'exam';
  }
  if (EXTENSION_UNITS.has(chapter)) return 'extension';
  const pattern = course === '3084' ? EXAM_OUT_PATTERN_3084 : EXAM_OUT_PATTERN;
  return pattern.test(questionText) ? 'extension' : 'exam';
}

/**
 * 主观题（3084 大纲章号口径）期末范围判定。
 * - course='3084'：第 10 章（电机与常用外部电路，6学时）与第 9 章蜂鸣器属大纲必学必考（'exam'）；
 *   第 11 章命中可靠性与抗干扰关键词时亦归入 3084 正式考查（'exam'）。
 * - course='0872' 或未指定：ch10/ch11 整章为拓展，其余按关键词判定。
 */
export function subjectiveExamScope(chapter: number, text: string, course?: CourseCode | null): ExamScope {
  if (course === '3084') {
    if (chapter === 11) {
      return RELIABILITY_PATTERN_3084.test(text) ? 'exam' : 'extension';
    }
    return EXAM_OUT_PATTERN_3084.test(text) ? 'extension' : 'exam';
  }
  if (chapter === 10 || chapter === 11) return 'extension';
  return EXAM_OUT_PATTERN.test(text) ? 'extension' : 'exam';
}

// ────────────────────────────────────────────────────────────
// 考试标签：把平台题映射回大纲章号并给出分值权重/题型
// ────────────────────────────────────────────────────────────

export type ExamTagQuestion = {
  chapter: number;
  questionText: string;
  ka?: string;
  type?: string;
  options?: string[];
  code?: string;
};

export type ExamTag = {
  chapterLabel: string;
  /** 1-3 颗星；0 = 拓展不考 */
  stars: number;
  /** 分值区间文本，如 '28-29'；拓展题为 '—' */
  pointsRange: string;
  typeLabel: string;
};

type ExamWeightKey = 'ch1' | 'ch2' | 'ch3' | 'ch4' | 'ch5' | 'ch6' | 'ch7' | 'ch8' | 'ch9' | 'ch10' | 'ch11';

type ExamWeightRow = {
  key: ExamWeightKey | 'ch56';
  label: string;
  /** [min, max] 分，取自该班 A/B 两卷 */
  range: readonly [number, number];
  stars: 1 | 2 | 3;
};

const CHAPTER_LABEL: Record<ExamWeightKey, string> = {
  ch1: '第1章 数制与绪论',
  ch2: '第2章 结构',
  ch3: '第3章 指令系统',
  ch4: '第4章 汇编程序',
  ch5: '第5章 中断',
  ch6: '第6章 定时/计数器',
  ch7: '第7章 串行通信',
  ch8: '第8章 模拟通道',
  ch9: '第9章 人机接口',
  ch10: '第10章 电机控制与外部电路',
  ch11: '第11章 应用系统设计与可靠性',
};

/** 各章分值权重（A/B 卷区间）与星级——「画重点」与考试标签共用。 */
export const EXAM_WEIGHTS: Record<CourseCode, readonly ExamWeightRow[]> = {
  '0872': [
    { key: 'ch1', label: CHAPTER_LABEL.ch1, range: [3, 3], stars: 1 },
    { key: 'ch2', label: CHAPTER_LABEL.ch2, range: [5, 5], stars: 1 },
    { key: 'ch3', label: CHAPTER_LABEL.ch3, range: [28, 29], stars: 3 },
    { key: 'ch4', label: CHAPTER_LABEL.ch4, range: [1, 1], stars: 1 },
    { key: 'ch5', label: CHAPTER_LABEL.ch5, range: [2, 3], stars: 2 },
    { key: 'ch56', label: '第5–6章 中断+定时综合', range: [15, 15], stars: 2 },
    { key: 'ch6', label: CHAPTER_LABEL.ch6, range: [2, 2], stars: 2 },
    { key: 'ch7', label: CHAPTER_LABEL.ch7, range: [2, 17], stars: 2 },
    { key: 'ch8', label: CHAPTER_LABEL.ch8, range: [18, 23], stars: 3 },
    { key: 'ch9', label: CHAPTER_LABEL.ch9, range: [8, 18], stars: 2 },
  ],
  '3084': [
    { key: 'ch1', label: '第1章 绪论（2学时）', range: [2, 4], stars: 1 },
    { key: 'ch2', label: '第2章 80C51结构与原理（4学时）', range: [8, 12], stars: 2 },
    { key: 'ch3', label: '第3章 指令系统（8学时）', range: [28, 29], stars: 3 },
    { key: 'ch4', label: '第4章 汇编程序设计（4学时）', range: [4, 15], stars: 2 },
    { key: 'ch56', label: '第5章 中断与定时/计数器（6学时）', range: [14, 24], stars: 3 },
    { key: 'ch6', label: '第6章 串行通信技术（4学时）', range: [6, 12], stars: 2 },
    { key: 'ch8', label: '第8章 模拟量输入/输出通道（4学时）', range: [18, 28], stars: 3 },
    { key: 'ch9', label: '第9章 人机接口·含蜂鸣器（8学时）', range: [8, 17], stars: 2 },
    { key: 'ch10', label: '第10章 常用外部电路与电机控制（6学时）', range: [8, 14], stars: 3 },
    { key: 'ch11', label: '第11章 应用系统设计与可靠性（2学时）', range: [2, 4], stars: 1 },
  ],
};

function formatRange(range: readonly [number, number]): string {
  return range[0] === range[1] ? `${range[0]}` : `${range[0]}-${range[1]}`;
}

function mergedRange(key: ExamWeightKey): readonly [number, number] {
  const rows = [EXAM_WEIGHTS['0872'], EXAM_WEIGHTS['3084']]
    .map((table) => table.find((row) => row.key === key))
    .filter((row): row is ExamWeightRow => Boolean(row));
  if (rows.length === 0) return [0, 0];
  return [Math.min(...rows.map((row) => row.range[0])), Math.max(...rows.map((row) => row.range[1]))];
}

function weightFor(key: ExamWeightKey, course: CourseCode | null | undefined): { range: string; stars: number } {
  if (course) {
    const row = EXAM_WEIGHTS[course].find((item) => item.key === key);
    if (row) return { range: formatRange(row.range), stars: row.stars };
  }
  const fallback = EXAM_WEIGHTS['0872'].find((item) => item.key === key) ?? EXAM_WEIGHTS['3084'].find((item) => item.key === key);
  return { range: formatRange(mergedRange(key)), stars: fallback?.stars ?? 1 };
}

const EXTENSION_UNIT_LABEL: Record<number, string> = {
  4: 'C51 编程（拓展）',
  9: '系统开发（拓展）',
  10: '前沿拓展',
};

function examChapterKey(question: ExamTagQuestion): ExamWeightKey | 'ext' {
  const chapter = question.chapter;
  if (chapter === 1) return 'ch1';
  if (chapter === 2) return 'ch2';
  if (chapter === 3) {
    const text = `${question.questionText}\n${question.code ?? ''}`;
    if ((question.ka ?? '').startsWith('4.') || /伪指令|延时/.test(text)) return 'ch4';
    return 'ch3';
  }
  if (chapter === 5) return 'ch5';
  if (chapter === 6) return 'ch6';
  if (chapter === 7) return 'ch7';
  if (chapter === 8) {
    const text = `${question.questionText}\n${question.code ?? ''}`;
    if (/电机|步进|H桥|PWM|脉宽调制|占空比|可控硅|光耦|继电器|8155/.test(text)) return 'ch10';
    return /数码管|LED|按键|按钮|键盘|段码|矩阵|消抖|蜂鸣/.test(text) ? 'ch9' : 'ch8';
  }
  if (chapter === 9) return 'ch11';
  return 'ext';
}

// 2026-12-11 起判断题停出,multiple-choice 即单选;题库零判断格式由 final-objective 测试把守。
function examTypeLabel(question: ExamTagQuestion): string {
  if (question.type === 'code-completion') return '写指令/程序填空';
  if (question.type === 'multiple-choice') return '单选';
  return '题目';
}

/** 为一题生成考试标签：大纲章号 + 星级 + 分值区间 + 题型。拓展题统一标「拓展 · 期末不考」。 */
export function examTagFor(question: ExamTagQuestion, course?: CourseCode | null): ExamTag {
  const typeLabel = examTypeLabel(question);
  const scope = quizExamScope(question.chapter, `${question.questionText}\n${question.code ?? ''}`, course);
  if (scope === 'extension') {
    return {
      chapterLabel: '拓展 · 期末不考',
      stars: 0,
      pointsRange: '—',
      typeLabel,
    };
  }
  const key = examChapterKey(question);
  if (key === 'ext') {
    return {
      chapterLabel: EXTENSION_UNIT_LABEL[question.chapter] ?? '拓展单元',
      stars: 0,
      pointsRange: '—',
      typeLabel,
    };
  }
  const weight = weightFor(key, course);
  return {
    chapterLabel: CHAPTER_LABEL[key],
    stars: weight.stars,
    pointsRange: weight.range,
    typeLabel,
  };
}

// ────────────────────────────────────────────────────────────
// 本班高频（CLASS_EMPHASIS）：教师可通过 SHOW_CLASS_EMPHASIS 一键关闭
// ────────────────────────────────────────────────────────────

export const SHOW_CLASS_EMPHASIS = false;

export type ClassEmphasis = {
  /** 综合应用 30 分特训 drill id 列表 */
  drills: readonly string[];
  /** 作图 10 分特训 checklist id 列表 */
  drawings: readonly string[];
};

// 数据已清空(2026-12 教师决策):分班高频条目属命题内部信息,即使开关关闭,
// 数组内容也会随客户端 bundle 下发,存在被扒取的风险。结构保留以便日后以服务端方式重做。
export const CLASS_EMPHASIS: Record<CourseCode, ClassEmphasis> = {
  '0872': { drills: [], drawings: [] },
  '3084': { drills: [], drawings: [] },
};

/** 期末试卷题型骨架（100 分）。
 * 2026-12-11 教师决策：原则上不出判断题（猜测率五成、区分度差），
 * 3084 正式卷采用 15 题 × 2 分单选 + 简答 + 写指令 + 综合 + 作图，合计 100 分。 */
export const EXAM_SKELETON = [
  { label: '单项选择题', detail: '15 题 × 2 分（目标1 · 覆盖第 1–11 章核心原理与计算）', total: 30 },
  { label: '简答题', detail: '2 题 × 5 分（原理解析 + 短参数计算）', total: 10 },
  { label: '写出汇编指令', detail: '4 题 × 5 分（互换/外RAM读写/查表/BCD调整/逻辑掩码）', total: 20 },
  { label: '综合应用题', detail: '2 题 × 15 分（定时/计数器编程 + 步进电机控制）', total: 30 },
  { label: '作图题', detail: '1 题 × 10 分（模拟通道多片扩展或显示接口与最小系统补全）', total: 10 },
] as const;

export type ExamSkeletonRow = {
  label: string;
  detail: string;
  total: number;
};

/** 按课程代码区分的卷面题型骨架（0872 突出过程分题型结构，3084 保持五题型结构）。 */
export const EXAM_SKELETON_BY_COURSE: Record<CourseCode, readonly ExamSkeletonRow[]> = {
  '0872': [
    { label: '单项选择题', detail: '15 题 × 2 分（目标1 · 基础概念与硬件原理）', total: 30 },
    { label: '写出汇编指令并说明关键步骤', detail: '4 题 × 5 分（每题指令 4 分 + 关键机理说明 1 分）', total: 20 },
    { label: '读程序，写出关键过程和终值', detail: '3 题 × 5 分（每题中间过程 2 分 + 终值填空 3 分）', total: 15 },
    { label: '综合编程题', detail: '2 题（定时/计数中断 15 分 + 串口通信与帧耗时 10 分）', total: 25 },
    { label: '作图题', detail: '1 题 × 10 分（硬件电路补全 + 引脚与工作机理说明）', total: 10 },
  ],
  '3084': EXAM_SKELETON,
};

/** 复习优先级（分值权重从高到低）。 */
export const EXAM_PRIORITY_ORDER = ['第3章', '第8章', '第5–6章', '第7章', '第9章', '第1/2/4章'] as const;
