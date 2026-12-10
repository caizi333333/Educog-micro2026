/**
 * 双大纲课程视角与内容归属（0872《微控制器应用技术》/ 3084《微控制器原理及应用技术》）。
 *
 * 依据：备课/00_课程总控/01_大纲与日历/0872与3084_大纲对照与备课分配_20261024.md
 *  - 共享主链：绪论/结构/指令/汇编/中断/定时/串行（章号两课不同）
 *  - 0872 专属：并行扩展（第8章）、人机 2 学时删减版（仅键盘+LED）、第10章系统开发
 *  - 3084 专属：A/D·D/A（第8章）、加厚人机（第9章8学时含蜂鸣器）、电机/步进（第10章）、系统设计（第11章）
 *  - 0872 大纲明确不考：A/D、电机、PID（注：2026 秋期末考查口径两班一致，
 *    A/D 模拟通道已进入两班红线，题目/游戏的期末过滤见 exam-scope.ts，不再走本文件的按课隔离）
 */

export type CourseCode = '0872' | '3084';

/** 内容归属三态+拓展：shared=两课共享；c0872/c3084=仅该课大纲；extension=两纲之外的拓展（保留但须标注） */
export type ContentScope = 'shared' | 'c0872' | 'c3084' | 'extension';

export function parseCourseCode(text: string | null | undefined): CourseCode | null {
  if (!text) return null;
  if (text.includes('[0872]') || text.includes('0872')) return '0872';
  if (text.includes('[3084]') || text.includes('3084')) return '3084';
  return null;
}

/** 某归属内容对某课程是否属于"大纲内"。拓展内容始终算大纲外但可展示（带标注）。 */
export function isInSyllabus(scope: ContentScope, course: CourseCode): boolean {
  if (scope === 'shared') return true;
  if (scope === 'c0872') return course === '0872';
  if (scope === 'c3084') return course === '3084';
  return false; // extension
}

/**
 * 展示决策：
 *  - in-syllabus：大纲内，正常呈现
 *  - extension：大纲外拓展，保留呈现但必须标注
 *  - other-course：另一门课的专属内容，对本课程学生隔离（不呈现）
 */
export type Visibility = 'in-syllabus' | 'extension' | 'other-course';

export function visibilityFor(scope: ContentScope, course: CourseCode | null): Visibility {
  // 无课程归属（未分班/老数据/教师预览）：全部可见且按原样，避免误伤
  if (!course) return scope === 'extension' ? 'extension' : 'in-syllabus';
  if (isInSyllabus(scope, course)) return 'in-syllabus';
  return scope === 'extension' ? 'extension' : 'other-course';
}

// ────────────────────────────────────────────────────────────
// 平台单元（10 个）的内容归属
// 平台单元号 ≠ 大纲章号；对照见 course-curriculum.ts 的 COURSE_SYLLABUS_TOPICS。
// ────────────────────────────────────────────────────────────
export type UnitScope = {
  unit: number;
  scope: ContentScope;
  /** 学生端展示的大纲对应说明（按课程给出不同口径） */
  syllabusNote: Record<CourseCode, string>;
  /** 单元内细分提示：混装单元指出哪部分属于哪课 */
  mixedNote?: string;
};

export const PLATFORM_UNIT_SCOPE: readonly UnitScope[] = [
  {
    unit: 1, scope: 'shared',
    syllabusNote: {
      '0872': '0872 大纲第1章「绪论」（2学时）。开发工具部分为配套拓展。',
      '3084': '3084 大纲第1章「绪论」（2学时）。开发工具部分为配套拓展。',
    },
  },
  {
    unit: 2, scope: 'shared',
    syllabusNote: {
      '0872': '0872 大纲第2章「单片机的基本结构和工作原理」（6学时）。',
      '3084': '3084 大纲第2章「80C51的基本结构和工作原理」（4学时）。',
    },
    mixedNote: '0872 该章学时更重（6 vs 4），外部存储器扩展一节为 0872 第8章的先修铺垫。',
  },
  {
    unit: 3, scope: 'shared',
    syllabusNote: {
      '0872': '0872 大纲第3章「指令系统」（10学时）+第4章「汇编语言程序设计」。',
      '3084': '3084 大纲第3章「指令系统」（8学时）+第4章「汇编语言程序设计」。',
    },
    mixedNote: '0872 指令系统学时加重（10 vs 8），练习题量应倾斜。',
  },
  {
    unit: 4, scope: 'extension',
    syllabusNote: {
      '0872': '拓展单元：C51 编程。0872 大纲第4章为「汇编」语言程序设计，C 语言编程属拓展内容。',
      '3084': '拓展单元：C51 编程。3084 大纲第4章为「汇编」语言程序设计，C 语言编程属拓展内容。',
    },
  },
  {
    unit: 5, scope: 'shared',
    syllabusNote: {
      '0872': '0872 大纲第5章「单片机的中断系统」（2学时，独立成章）。',
      '3084': '3084 大纲第5章「中断系统及定时/计数器」的中断部分（与定时合章共6学时）。',
    },
  },
  {
    unit: 6, scope: 'shared',
    syllabusNote: {
      '0872': '0872 大纲第6章「单片机的定时器/计数器」（4学时，独立成章）。',
      '3084': '3084 大纲第5章「中断系统及定时/计数器」的定时部分。',
    },
  },
  {
    unit: 7, scope: 'shared',
    syllabusNote: {
      '0872': '0872 大纲第7章「单片机的串行通信」（4学时）。',
      '3084': '3084 大纲第6章「微控制器的串行通信技术」（4学时）。',
    },
    mixedNote: '同一内容，两课章号不同（0872 第7章 / 3084 第6章）。',
  },
  {
    unit: 8, scope: 'shared',
    syllabusNote: {
      '0872': '0872 大纲第8章「单片机系统的并行扩展」（4学时）+第9章「人机接口」（2学时，仅键盘+LED）。',
      '3084': '3084 大纲第8章「模拟量输入/输出通道接口」（4学时）+第9章「人机接口」（8学时，含蜂鸣器）+第10章「外部电路控制」（6学时，电机）。',
    },
    mixedNote: '期末口径（2026秋，两班一致）：CD4051/DAC0832/ADC0809 模拟通道与键盘/LED/数码管属考纲；并行扩展、蜂鸣器、电机等按题面关键词标「拓展」。题库/游戏不再按课隔离，统一走 exam-scope.ts。',
  },
  {
    unit: 9, scope: 'shared',
    syllabusNote: {
      '0872': '0872 大纲第10章「MCS-51 单片机系统的开发」（2学时）。',
      '3084': '3084 大纲第11章「微控制器的应用系统设计方法」（2学时）。',
    },
  },
  {
    unit: 10, scope: 'extension',
    syllabusNote: {
      '0872': '前沿应用拓展单元：超出 0872 大纲，供学有余力者自学，不计入考核范围。',
      '3084': '前沿应用拓展单元：超出 3084 大纲，供学有余力者自学，不计入考核范围。',
    },
  },
];

// ────────────────────────────────────────────────────────────
// 仿真实验/项目的内容归属
// 大纲实验表：0872 四个（指令/流水灯/定时器/中断移灯）；3084 表列八项
// （指令/流水灯/串口定时/按键中断/数码管/蜂鸣器/电子时钟/电机）。
// ────────────────────────────────────────────────────────────
export type ExperimentScope = {
  id: string;
  scope: ContentScope;
  syllabusNote: Record<CourseCode, string>;
};

export const EXPERIMENT_SCOPE: readonly ExperimentScope[] = [
  {
    id: 'exp01', scope: 'shared',
    syllabusNote: {
      '0872': '对应 0872 大纲实验二「流水灯」。',
      '3084': '对应 3084 大纲实验二「流水灯」。',
    },
  },
  {
    id: 'exp02', scope: 'shared',
    syllabusNote: {
      '0872': '对应 0872 大纲实验一「指令系统」。',
      '3084': '对应 3084 大纲实验一「指令系统」。',
    },
  },
  {
    id: 'exp03', scope: 'shared',
    syllabusNote: {
      '0872': '对应 0872 大纲实验三「定时器/计数器」（翻转 P1 / 计数送 P1 / 测脉宽）。',
      '3084': '对应 3084 大纲实验三（串口输出翻转 / 计数送串口）——同平台实验，验收口径以课堂要求为准。',
    },
  },
  {
    id: 'exp04', scope: 'shared',
    syllabusNote: {
      '0872': '数码管即 LED 显示器件，属 0872 大纲第9章人机接口（键盘与 LED 显示）考核内容；0872 实验学时有限未单列此专项实验，仿真可用于补理论课时的实践环节。',
      '3084': '对应 3084 大纲实验五「LED 数码管」。',
    },
  },
  {
    id: 'exp05', scope: 'shared',
    syllabusNote: {
      '0872': '按键即键盘输入，属 0872 大纲第9章人机接口（键盘与 LED 显示）考核内容，且 0872 实验四含 INT0/INT1 外中断口径；仿真按键消抖与该内容直接对应。',
      '3084': '对应 3084 大纲实验四「外中断按键控制」。',
    },
  },
  {
    id: 'exp06', scope: 'shared',
    syllabusNote: {
      '0872': '对应 0872 大纲实验四「中断系统」（定时器中断 1s 移灯，INT0 启动/INT1 暂停）。',
      '3084': '对应 3084 大纲实验七「电子时钟」的定时中断基础。',
    },
  },
  {
    id: 'exp07', scope: 'c3084',
    syllabusNote: {
      '0872': '蜂鸣器实验属 3084 大纲实验六；0872 大纲（人机仅键盘+LED）不含蜂鸣器。',
      '3084': '对应 3084 大纲实验六「蜂鸣器」。',
    },
  },
  {
    id: 'exp08', scope: 'c3084',
    syllabusNote: {
      '0872': '步进电机实验属 3084 大纲实验八；0872 大纲无电机内容。',
      '3084': '对应 3084 大纲实验八「电机控制」。',
    },
  },
  {
    id: 'exp09', scope: 'shared',
    syllabusNote: {
      '0872': '配合 0872 大纲第7章「串行通信」理论学习。',
      '3084': '对应 3084 大纲实验三的串口输出口径及第6章「串行通信」。',
    },
  },
  { id: 'proj01', scope: 'extension', syllabusNote: { '0872': '综合入门项目，大纲外拓展。', '3084': '综合入门项目，大纲外拓展。' } },
  { id: 'proj02', scope: 'extension', syllabusNote: { '0872': '综合设计项目，大纲外拓展；可支撑 0872 第10章系统开发的能力迁移。', '3084': '综合设计项目，大纲外拓展；可支撑 3084 第11章系统设计的能力迁移。' } },
  { id: 'proj03', scope: 'extension', syllabusNote: { '0872': '小车运动控制项目，大纲外拓展（0872 无电机章）。', '3084': '小车运动控制项目，大纲外拓展；与 3084 第10章电机控制呼应。' } },
  { id: 'proj04', scope: 'extension', syllabusNote: { '0872': '农业大棚监控项目，大纲外拓展。', '3084': '农业大棚监控项目，大纲外拓展。' } },
];

export function unitScope(unit: number): UnitScope | null {
  return PLATFORM_UNIT_SCOPE.find((u) => u.unit === unit) ?? null;
}

export function experimentScope(id: string): ExperimentScope | null {
  return EXPERIMENT_SCOPE.find((e) => e.id === id) ?? null;
}


/** 闯关游戏归属：2026 秋期末两班同一考查口径，原按课隔离的模拟通道/总线译码游戏全部共享。 */
const GAME_SCOPE: Readonly<Record<string, ContentScope>> = {
  'u8-cd4051-wiring-game': 'shared',
  'u8-adc0809-wiring-game': 'shared',
  'u7-bus-decoder-game': 'shared',
};

export function gameScope(slug: string): ContentScope {
  return GAME_SCOPE[slug] ?? 'shared';
}

/** 单元归属徽标文案 */
export function scopeBadge(scope: ContentScope, course: CourseCode | null): string | null {
  if (scope === 'extension') return '拓展';
  if (course && !isInSyllabus(scope, course)) return null; // 隔离不展示
  if (scope === 'c0872') return '0872';
  if (scope === 'c3084') return '3084';
  return null;
}

// ────────────────────────────────────────────────────────────
// 题目级归属判定（平台题库 chapter=平台单元号；单元8为混装，按题面关键词细分）
// ────────────────────────────────────────────────────────────
const C3084_QUESTION_PATTERN = /电机|步进|H桥|PWM|脉宽|占空比|A\/D|D\/A|ADC|DAC|模数|数模|采样保持|CD4051|ADC0809|DAC0832|0809|0832|蜂鸣|PID/;
const C0872_QUESTION_PATTERN = /并行扩展|并行口扩展|8255|存储器扩展|片选|地址范围|地址空间|ALE|总线扩展|I\/O口扩展/;

/**
 * 判定一道题的大纲归属（大纲口径，非期末考查口径）：
 *  - 平台单元4（C51）与单元10（前沿）的题目为拓展
 *  - 单元8混装区按题面关键词分流（电机/AD/蜂鸣→3084；并行扩展→0872；键盘/LED/数码管→共享）
 *  - 其余单元均为共享主链
 * 期末复习/测评的「拓展」判定请用 exam-scope.ts 的 quizExamScope（两班同一红线）。
 */
export function questionScope(chapter: number, questionText: string): ContentScope {
  if (chapter === 4 || chapter === 10) return 'extension';
  if (chapter !== 8) return 'shared';
  if (C3084_QUESTION_PATTERN.test(questionText)) return 'c3084';
  if (C0872_QUESTION_PATTERN.test(questionText)) return 'c0872';
  return 'shared';
}
