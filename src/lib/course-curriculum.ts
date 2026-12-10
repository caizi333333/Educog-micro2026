import { sipMappings } from '@/lib/ideological-graph';
import { getPointsByLevel } from '@/lib/knowledge-points';
import { getModuleIdForChapter } from '@/lib/lesson-tasks';

export type CourseChapterScheduleItem = {
  chapterNumber: number;
  chapterId: string;
  moduleId: string;
  name: string;
  weekStart: number;
  weekEnd: number;
};

const chapterRoots = new Map(getPointsByLevel(1).map((point) => [point.chapter, point]));
const levelTwoCountByChapter = new Map<number, number>();
for (const point of getPointsByLevel(2)) {
  levelTwoCountByChapter.set(point.chapter, (levelTwoCountByChapter.get(point.chapter) ?? 0) + 1);
}

/**
 * 历史平台单元日程由知识树和 17 周思政映射派生；这里的 chapterNumber
 * 是平台标识，不等于教学大纲章号。保留原导出与名称，兼容已有任务和记录。
 */
export const COURSE_CHAPTER_SCHEDULE: readonly CourseChapterScheduleItem[] = Array.from(
  { length: 10 },
  (_, index) => {
    const chapterNumber = index + 1;
    const root = chapterRoots.get(chapterNumber);
    const moduleId = getModuleIdForChapter(chapterNumber);
    const weeks = sipMappings
      .filter((mapping) => mapping.chapter === chapterNumber)
      .map((mapping) => Number(mapping.weekRange.match(/\d+/)?.[0]))
      .filter((week) => Number.isInteger(week));
    if (!root || !moduleId || weeks.length === 0) {
      throw new Error(`正式课程第${chapterNumber}章的名称、模块或周次映射不完整`);
    }
    return {
      chapterNumber,
      chapterId: `ch${chapterNumber}`,
      moduleId,
      name: `第${chapterNumber}章 ${root.name}`,
      weekStart: Math.min(...weeks),
      weekEnd: Math.max(...weeks),
    };
  },
);

export const COURSE_CHAPTER_BY_ID: ReadonlyMap<string, CourseChapterScheduleItem> = new Map(
  COURSE_CHAPTER_SCHEDULE.map((chapter) => [chapter.chapterId, chapter]),
);

export const COURSE_KA_COUNT_BY_CHAPTER: Readonly<Record<number, number>> = Object.fromEntries(
  COURSE_CHAPTER_SCHEDULE.map((chapter) => [
    chapter.chapterNumber,
    levelTwoCountByChapter.get(chapter.chapterNumber) ?? 0,
  ]),
);

export type CourseSyllabusTopic = {
  chapterNumber: number;
  name: string;
  theoryHours: number;
  platformUnits: readonly number[];
  studyNote: string;
};

/**
 * 原件：微控制器原理及应用技术+2024大纲+王寒迎 - 机械电子工程-2026.docx，表2。
 * 原表列出章号 1—6、8—11，共10个教学条目、48理论学时；没有第7章条目。
 * 不补造第7章，也不把平台 C51 / 前沿拓展单元等同于原大纲章节。
 */
export const COURSE_SYLLABUS_TOPICS: readonly CourseSyllabusTopic[] = [
  { chapterNumber: 1, name: '绪论', theoryHours: 2, platformUnits: [1], studyNote: '单片机概述；开发工具等内容为配套拓展。' },
  { chapterNumber: 2, name: '80C51的基本结构和工作原理', theoryHours: 4, platformUnits: [2], studyNote: '处理器、存储器、输入输出接口及工作时序。' },
  { chapterNumber: 3, name: 'MCS-51微控制器的指令系统', theoryHours: 8, platformUnits: [3], studyNote: '寻址方式及各类指令。' },
  { chapterNumber: 4, name: 'MCS-51微控制器的汇编语言程序设计', theoryHours: 4, platformUnits: [3], studyNote: '结合指令系统和实验工作台学习汇编程序；平台单元4另设 C51 编程拓展。' },
  { chapterNumber: 5, name: 'MCS-51微控制器的中断系统及定时/计数器', theoryHours: 6, platformUnits: [5, 6], studyNote: '平台分别组织中断系统和定时器/计数器。' },
  { chapterNumber: 6, name: '微控制器的串行通信技术', theoryHours: 4, platformUnits: [7], studyNote: '授课课件第6章对应平台单元7。' },
  { chapterNumber: 8, name: '微控制器模拟量输入/输出通道的接口技术', theoryHours: 4, platformUnits: [8], studyNote: '对应 8.3 模数/数模转换接口相关知识点。' },
  { chapterNumber: 9, name: '微控制器的人机接口技术', theoryHours: 8, platformUnits: [8], studyNote: '对应 8.1 显示接口、8.2 键盘接口及 8.6 蜂鸣器相关知识点。' },
  { chapterNumber: 10, name: '常用外部电路控制程序的设计', theoryHours: 6, platformUnits: [8], studyNote: '授课课件第10章的开关量、电机和步进电机控制，对应接口技术及相关实验。' },
  { chapterNumber: 11, name: '微控制器的应用系统设计方法', theoryHours: 2, platformUnits: [9], studyNote: '对应平台系统设计单元及综合项目。' },
];

/** Student-facing topic correspondence, keyed by stable platform unit number. */
export const COURSE_UNIT_ALIGNMENT: Readonly<Record<number, string>> = {
  1: '大纲第1章“绪论”；开发工具等内容为配套拓展。',
  2: '大纲第2章“80C51基本结构”。',
  3: '大纲第3章“指令系统”；配合实验工作台学习大纲第4章的汇编程序设计。',
  4: 'C51 编程拓展。大纲第4章为汇编语言程序设计，可从平台单元3与实验工作台进入。',
  5: '大纲第5章的中断系统部分；定时/计数器部分见平台单元6。',
  6: '大纲第5章的定时/计数器部分；中断系统部分见平台单元5。',
  7: '大纲及授课课件第6章“串行通信”。',
  8: '汇集大纲第8章模拟量接口、第9章人机接口及第10章外部电路控制；传感器等内容含应用拓展。',
  9: '大纲第11章“单片机应用系统设计”。',
  10: '前沿应用拓展；大纲及授课课件第10章“外部电路控制”请从平台单元8进入。',
};

export interface TeachingFocusAction {
  title: string;
  desc: string;
  href: string;
  badge: string;
  tone: 'cyan' | 'amber' | 'emerald';
}

export interface CurrentTeachingFocus {
  eyebrow: string;
  title: string;
  subtitle: string;
  dualTrackNote: string;
  actions: readonly TeachingFocusAction[];
}

/**
 * 当前周次核心授课焦点（SSOT）。
 * 首页课程内容页与工作台共用此配置，保持双轨（0872 智工班 / 3084 机电班）章节与练习入口一致。
 */
export const CURRENT_TEACHING_FOCUS: CurrentTeachingFocus = {
  eyebrow: '本周主课聚焦 · 第 8 章 D/A & A/D 程序精讲 + 全课程核心导图',
  title: '第 8 章 外接模拟通道（5 段例题单步精讲 · 3D 交互 · 分节随堂测）',
  subtitle: '以“零模电恐惧 + 硬件信号实时联动”彻底吃透「CD4051 64路扩展 → LF198 定格 → DAC0832 单/双缓冲与三角/锯齿波 → ADC0809 8路查询与例 8-2 中断接力」，配套 A1/A2 分节 20 题测、2 道压轴大题与全课程贯穿式核心导图。',
  dualTrackNote: '0872 智工 1/2 班与 3084 机电班共用本次第 8 章极简重讲演示台、分节随堂测试、速查 PDF 与全课程核心导图（/course-map）。',
  actions: [
    {
      title: '5 段程序单步演示台',
      desc: '逐行亮引脚看寄存器：单/双缓冲、三角↔锯齿波、ADC查询与例8-2中断（含Bug对比）',
      href: '/lesson-notes?note=da-ad-programs-stepper',
      badge: '程序精讲',
      tone: 'cyan',
    },
    {
      title: '3D 交互演示与试教台',
      desc: 'CD4051 64路、DAC 双极性曲线实时拖动、ADC 8步天平称重与图 8-17 慢动作',
      href: '/lesson-notes?note=u8-3d-workbench',
      badge: '3D 演示',
      tone: 'emerald',
    },
    {
      title: '上/下节随堂测（各10题）',
      desc: 'A1 多路开关与 A2 D/A·A/D 分节在线判分，满时解锁四选项精解并附纸质卷',
      href: '/lesson-notes?note=u8-quiz-part2',
      badge: '随堂测试',
      tone: 'amber',
    },
    {
      title: '全课程贯穿式核心导图',
      desc: '5 阶段·9 模块·36 核心节点·6 条跨章贯通链，重点/难点/考点/航天思政四维同步',
      href: '/course-map',
      badge: '核心导图',
      tone: 'cyan',
    },
    {
      title: '压轴大题与速查资料包',
      desc: '一键下载 2 道期末大题、5 段程序 1 页速查卡、A3 导图海报与实验一二操作单',
      href: '/lesson-notes?note=u8-exam-pack',
      badge: '考前冲刺',
      tone: 'amber',
    },
    {
      title: '第 8 章大题特训',
      desc: '刷透图 8-17 查询/中断排错、滞环恒温闭环控制与 DAC 输出计算（支持打印）',
      href: '/subjective?chapter=8',
      badge: '大题特训',
      tone: 'emerald',
    },
  ],
};

export type CourseTrackId = '0872' | '3084';

export interface TrackScheduleItem {
  chapterLabel: string;
  title: string;
  hours: string;
  platformUnit: number;
  status: 'done' | 'current' | 'upcoming';
  href: string;
  note: string;
}

export interface CourseTrackProfile {
  id: CourseTrackId;
  name: string;
  audience: string;
  creditsAndHours: string;
  assessment: string;
  examBoundary: string;
  items: readonly TrackScheduleItem[];
}

export const DUAL_TRACK_PROFILES: Readonly<Record<CourseTrackId, CourseTrackProfile>> = {
  '0872': {
    id: '0872',
    name: '0872《微控制器应用技术》',
    audience: '智能制造工程（智工 1/2 班 · 周二 / 周五）',
    creditsAndHours: '3 学分 · 48 学时（理论 40 + 实验 8）',
    assessment: '作业 15% + 实验 15%（4 项）+ 期末闭卷 70%',
    examBoundary: '2026秋期末考查：第1~6章核心 + 串行通信 + CD4051/DAC0832/ADC0809 模拟通道 + LED/按键人机接口；不考并行存储器扩展、步进/直流电机（平台内标注为「拓展」）。',
    items: [
      { chapterLabel: '第 1–4 章', title: '绪论 · 80C51 结构 · 指令系统 · 汇编程序设计', hours: '22 学时', platformUnit: 3, status: 'done', href: '/lesson-notes?unit=3', note: '已完成理论与实验一/二、第 1–4 章摸底' },
      { chapterLabel: '第 5–6 章', title: '中断系统（2h）与 定时器/计数器（4h）', hours: '6 学时', platformUnit: 5, status: 'done', href: '/lesson-notes?unit=5', note: '已完成中断、TMOD、方式 1/2 初值与随堂小测' },
      { chapterLabel: '第 7 章（课件第 6 章）', title: '串行通信技术（帧格式 · SCON/PCON · 波特率 · 多机）', hours: '4 学时', platformUnit: 7, status: 'current', href: '/lesson-notes?unit=6', note: '本周主课！含一页通速查、互动台与综合练习卷' },
      { chapterLabel: '第 8 章 · 0872 专属', title: '系统并行扩展（ALE/片选/地址空间计算）', hours: '4 学时', platformUnit: 2, status: 'upcoming', href: '/quiz?chapter=8', note: '配套作业 7 地址范围计算' },
      { chapterLabel: '第 9–10 章 + 实验三/四', title: '人机接口精简（键盘/LED）· 系统开发 · 定时/中断实验', hours: '8 学时', platformUnit: 9, status: 'upcoming', href: '/simulation', note: '考前收口与综合复习' },
    ],
  },
  '3084': {
    id: '3084',
    name: '3084《微控制器原理及应用技术》',
    audience: '机械电子工程（机电班 · 周一晚 / 周四）',
    creditsAndHours: '4 学分 · 64 学时（理论 48 + 实验 16）',
    assessment: '作业 9% + 测试 9% + 实验 12%（8 项）+ 期末闭卷 70%',
    examBoundary: '2026秋期末考查：第1~6章核心 + 串行通信 + CD4051/DAC0832/ADC0809 模拟通道 + LED/按键人机接口；不考并行存储器扩展、步进/直流电机（平台内标注为「拓展」）。',
    items: [
      { chapterLabel: '第 1–5 章', title: '绪论 · 结构 · 指令 · 汇编 · 中断与定时合章', hours: '24 学时', platformUnit: 5, status: 'done', href: '/lesson-notes?unit=5', note: '已完成基础理论与实验一～四' },
      { chapterLabel: '第 6 章', title: '微控制器的串行通信技术（与 0872 同源）', hours: '4 学时', platformUnit: 7, status: 'current', href: '/lesson-notes?unit=6', note: '期末高频必考章！已同步一页通与 QS08/09/76/77' },
      { chapterLabel: '第 8 章 · 3084 专属', title: '模拟量输入/输出通道接口技术（CD4051 / DAC0832 / ADC0809）', hours: '4 学时', platformUnit: 8, status: 'current', href: '/lesson-notes?unit=8', note: '已同步一页通速查、真DIP交互台、10题小测与15道编程大题' },
      { chapterLabel: '第 9–11 章 + 实验五～八', title: '人机接口（8h）· 外部电路与电机（6h）· 系统设计（2h）', hours: '16+ 学时', platformUnit: 8, status: 'upcoming', href: '/subjective?chapter=9', note: '结合数码管/蜂鸣器/时钟/电机实验收口' },
    ],
  },
};
