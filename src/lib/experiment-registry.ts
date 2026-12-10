/**
 * 实验体系中央注册表（唯一事实源）。
 *
 * 口径（2026-12-10 起）：实验完全以「心智工坊」数字孪生实验台为准。
 *  - 结构：工坊固件清单（public/firmware_bundle.json）的 34 个实验即全平台实验总目录，
 *    分层沿用工坊自身分类：core=课内必做 18 项（实验一~八）、ext=课外拓展 9 项、clang=C 语言对照 7 项；
 *  - 数据：完成记录只来源于工坊回传的 experiment_complete 事件（引导讲解完成触发），
 *    写入 UserExperiment 时 experimentId = 工坊实验 ID；
 *  - 旧 2D 仿真系统（exp01–exp09、proj01–proj04）整体为历史归档：深链可访问、数据保留，
 *    但不进入任何统计、表彰、门禁与推荐口径。proj04 仅保留 ilab 申报链路。
 *
 * 防漂移：本表与 firmware_bundle.json 的一致性由
 * src/__tests__/lib/experiment-registry.test.ts 对账，新增工坊实验必须同步登记。
 */

import type { ContentScope, CourseCode } from '@/lib/course-scope';
import { isInSyllabus } from '@/lib/course-scope';

/** 工坊分层：core=课内必做；ext=课外拓展；clang=C 语言对照（两课大纲均为汇编，C 属拓展参考） */
export type WorkshopLayer = 'core' | 'ext' | 'clang';

export interface WorkshopExperiment {
  /** 工坊固件/引导 ID（如 12_lab2_lsd1_asm），全平台 canonical */
  id: string;
  /** 与工坊一致的展示标题 */
  title: string;
  layer: WorkshopLayer;
  /** core 所属课程实验序号（1~8），其余为 null */
  labNumber: number | null;
  /** 大纲归属：shared=两课共享；c3084=仅 3084 大纲实验表；extension=大纲外 */
  scope: ContentScope;
  /** 是否有自动讲解（完成事件只可能来自有讲解的实验） */
  hasGuide: boolean;
}

// ────────────────────────────────────────────────────────────
// 课内必做 18 项（3084 大纲实验表一~八；0872 共享其中 lab1~5/7，lab6/8 为 3084 专属）
// 归属判断沿用 course-scope.ts EXPERIMENT_SCOPE 对旧实验的既有结论：
//   数码管/时钟=shared（0872 第9章人机/实验四中断系统覆盖），蜂鸣器/电机=c3084。
// ────────────────────────────────────────────────────────────
const CORE = (
  id: string,
  title: string,
  labNumber: number,
  scope: ContentScope = 'shared',
): WorkshopExperiment => ({ id, title, layer: 'core', labNumber, scope, hasGuide: true });

const EXT = (id: string, title: string): WorkshopExperiment =>
  ({ id, title, layer: 'ext', labNumber: null, scope: 'extension', hasGuide: false });

const CLANG = (id: string, title: string): WorkshopExperiment =>
  ({ id, title, layer: 'clang', labNumber: null, scope: 'extension', hasGuide: false });

export const WORKSHOP_EXPERIMENTS: readonly WorkshopExperiment[] = [
  // ── 实验一 · 指令系统 ──
  CORE('25_lab1_ex1_movc_asm', '实验一 · 例1 查表 MOVC→ASCII', 1),
  CORE('26_lab1_ex2_stack_asm', '实验一 · 例2 堆栈 PUSH/POP', 1),
  CORE('27_lab1_ex3_nibble_asm', '实验一 · 例3 拼半字节 ANL/ORL', 1),
  CORE('28_lab1_ex4_jnc_asm', '实验一 · 例4 条件转移 JNC/CY', 1),
  // ── 实验二 · 流水灯/基础 IO ──
  CORE('12_lab2_lsd1_asm', '实验二 · 项目一 流水灯右左移+全闪 (LSD1)', 2),
  CORE('29_lab2_lsd2_alt_asm', '实验二 · 项目二 间隔+高低四位交替 (LSD2)', 2),
  // ── 实验三 · 定时器/计数器 ──
  CORE('03_timer_asm', '实验三 · 项目一 T0定时方波 约2s (SHIYAN1)', 3),
  CORE('37_lab3_p2_seg_count_asm', '实验三 · 项目二 1s节拍数码管0~9', 3),
  // ── 实验四 · 中断与按键 ──
  CORE('30_lab4_p1_int0_led_asm', '实验四 · 项目一 INT0按键→LED翻转', 4),
  CORE('31_lab4_p2_int0_seg_asm', '实验四 · 项目二 INT0按键→数码管递增', 4),
  // ── 实验五 · 数码管显示 ──
  CORE('32_lab5_e51_static_seg_asm', '实验五 · E5_1 静态数码管 0~9 查表', 5),
  CORE('13_lab5_pov_accel_asm', '实验五 · E5_2 0~7 减1ms视觉暂留', 5),
  // ── 实验六 · 蜂鸣器（3084 专属） ──
  CORE('33_lab6_e61_tone_asm', '实验六 · E6_1 单音方波持续发声', 6, 'c3084'),
  CORE('14_lab6_ambulance_asm', '实验六 · E6_2 救护车双音蜂鸣器', 6, 'c3084'),
  // ── 实验七 · 电子时钟 ──
  CORE('34_lab7_clock_basic_asm', '实验七 · 7-1 电子时钟 HH-MM-SS', 7),
  CORE('23_lab7_clock_3084_asm', '实验七 · 7-2 时钟+整分蜂鸣报警', 7),
  // ── 实验八 · 电机控制（3084 专属） ──
  CORE('35_lab8_pwm_dc_asm', '实验八 · 项目一 直流电机 PWM 调速', 8, 'c3084'),
  CORE('36_lab8_stepper_bipolar_asm', '实验八 · 项目二 四拍双极步进 K1反转', 8, 'c3084'),
  // ── 课外拓展 9 项 ──
  EXT('15_anthem_buzzer_asm', '拓展一 · 演奏《义勇军进行曲》(1=G)'),
  EXT('09_em3_marquee_asm', '拓展二 · T0 中断流水灯跑马 (P0)'),
  EXT('10_em3_dyn_seg_asm', '拓展三 · 138译码动态数码管 8051'),
  EXT('11_em3_buzzer_relay_asm', '拓展四 · Do-Re-Mi 音阶+继电器+K1'),
  EXT('16_dot_matrix_asm', '拓展五 · 8×8 双色点阵红心/笑脸/51'),
  EXT('17_matrix_key_asm', '拓展六 · 4×4 矩阵键盘 S1~S16 显 0~F'),
  EXT('18_stepper_motor_asm', '拓展七 · 28BYJ-48 步进电机正反转'),
  EXT('19_traffic_light_asm', '拓展八 · V2.2 10灯交通灯+倒计时'),
  EXT('20_lcd1602_demo_asm', '拓展九 · LCD1602 液晶屏双行计时'),
  // ── C 语言对照 7 项（两课大纲均为汇编，C 属拓展参考） ──
  CLANG('01_led_timer_c', '01 · T0 定时器 LED 闪烁 (C)'),
  CLANG('02_uart_9600_ch6_c', '02 · 第6章 串口 9600bps 发数 (C)'),
  CLANG('04_raw_keil_c', '04 · 教材经典 C51 语法直编 (C)'),
  CLANG('05_board_twin_key_c', '05 · 3D板按键与静态数码管交互 (C)'),
  CLANG('06_em3_dyn_seg_c', '06 · 动态数码管 8051 + 138位选 (C)'),
  CLANG('07_em3_marquee_c', '07 · HC6800-EM3 实板流水灯 (C)'),
  CLANG('08_em3_buzzer_relay_c', '08 · 蜂鸣器 Do-Re-Mi 与继电器 (C)'),
];

// ────────────────────────────────────────────────────────────
// 课程实验（lab1~8）元信息：教师端分组展示与课程归属说明
// ────────────────────────────────────────────────────────────
export interface WorkshopLabMeta {
  labNumber: number;
  label: string;
  /** 主题名（不含「实验X」前缀） */
  topic: string;
  scope: ContentScope;
  syllabusNote: Record<CourseCode, string>;
}

export const WORKSHOP_LAB_META: readonly WorkshopLabMeta[] = [
  {
    labNumber: 1, label: '实验一', topic: '指令系统', scope: 'shared',
    syllabusNote: {
      '0872': '对应 0872 大纲实验一「指令系统」。',
      '3084': '对应 3084 大纲实验一「指令系统」。',
    },
  },
  {
    labNumber: 2, label: '实验二', topic: '流水灯与基础 IO', scope: 'shared',
    syllabusNote: {
      '0872': '对应 0872 大纲实验二「流水灯」。',
      '3084': '对应 3084 大纲实验二「流水灯」。',
    },
  },
  {
    labNumber: 3, label: '实验三', topic: '定时器/计数器', scope: 'shared',
    syllabusNote: {
      '0872': '对应 0872 大纲实验三「定时器/计数器」。',
      '3084': '对应 3084 大纲实验三（串口输出翻转/计数送串口）——验收口径以课堂要求为准。',
    },
  },
  {
    labNumber: 4, label: '实验四', topic: '中断与按键', scope: 'shared',
    syllabusNote: {
      '0872': '对应 0872 大纲实验四「中断系统」（INT0/INT1 外中断口径）。',
      '3084': '对应 3084 大纲实验四「外中断按键控制」。',
    },
  },
  {
    labNumber: 5, label: '实验五', topic: '数码管显示', scope: 'shared',
    syllabusNote: {
      '0872': '数码管属 0872 大纲第9章人机接口考核内容；0872 未单列专项实验，工坊实操补理论课时的实践环节。',
      '3084': '对应 3084 大纲实验五「LED 数码管」。',
    },
  },
  {
    labNumber: 6, label: '实验六', topic: '蜂鸣器音频', scope: 'c3084',
    syllabusNote: {
      '0872': '0872 大纲（人机仅键盘+LED）不含蜂鸣器，对 0872 学生按拓展展示。',
      '3084': '对应 3084 大纲实验六「蜂鸣器」。',
    },
  },
  {
    labNumber: 7, label: '实验七', topic: '电子时钟', scope: 'shared',
    syllabusNote: {
      '0872': '对应 0872 大纲实验四「中断系统」的定时中断延伸（1s 节拍/计时）。',
      '3084': '对应 3084 大纲实验七「电子时钟」。',
    },
  },
  {
    labNumber: 8, label: '实验八', topic: '电机控制', scope: 'c3084',
    syllabusNote: {
      '0872': '0872 大纲无电机内容，对 0872 学生按拓展展示。',
      '3084': '对应 3084 大纲实验八「电机控制」。',
    },
  },
];

// ────────────────────────────────────────────────────────────
// 查询与归类助手
// ────────────────────────────────────────────────────────────
const BY_ID = new Map(WORKSHOP_EXPERIMENTS.map((e) => [e.id, e]));

export function getWorkshopExperiment(id: string): WorkshopExperiment | null {
  return BY_ID.get(id) ?? null;
}

/** 是否工坊体系内的实验 ID（课内/拓展/C 对照都算） */
export function isWorkshopExperimentId(id: string): boolean {
  return BY_ID.has(id);
}

/** 全部工坊实验 ID（统计/导出查询的集合口径） */
export const WORKSHOP_EXPERIMENT_IDS: readonly string[] = Object.freeze(
  WORKSHOP_EXPERIMENTS.map((e) => e.id),
);

/** 课内必做 18 项 */
export const CORE_WORKSHOP_EXPERIMENTS: readonly WorkshopExperiment[] = Object.freeze(
  WORKSHOP_EXPERIMENTS.filter((e) => e.layer === 'core'),
);

/**
 * 某课程口径下的课内实验集：
 *  - 3084：全部 18 项（实验一~八）；
 *  - 0872：排除 c3084 专属（蜂鸣器/电机），计 14 项；
 *  - 无课程归属（教师预览/老数据）：返回全部，避免误伤。
 */
export function coreExperimentsForCourse(course: CourseCode | null): WorkshopExperiment[] {
  if (!course) return [...CORE_WORKSHOP_EXPERIMENTS];
  return CORE_WORKSHOP_EXPERIMENTS.filter((e) => isInSyllabus(e.scope, course));
}

/** 课内实验按实验序号分组（教师端展示用），组内保持登记顺序 */
export function coreExperimentsByLab(course: CourseCode | null): Array<{
  meta: WorkshopLabMeta;
  items: WorkshopExperiment[];
}> {
  const items = coreExperimentsForCourse(course);
  const visibleLabNumbers = new Set(items.map((e) => e.labNumber));
  return WORKSHOP_LAB_META
    .filter((meta) => visibleLabNumbers.has(meta.labNumber))
    .map((meta) => ({
      meta,
      items: items.filter((e) => e.labNumber === meta.labNumber),
    }));
}

/** 课外拓展/C 对照层（不计入考核，教师端折叠区展示） */
export function extensionExperiments(): WorkshopExperiment[] {
  return WORKSHOP_EXPERIMENTS.filter((e) => e.layer !== 'core');
}

/**
 * 旧 2D 仿真系统 ID（exp01~09 / proj01~04）——历史归档专用判定。
 * 这些 ID 的记录永远保留在数据库与归档页，但不进入任何活的统计口径；
 * 各统计查询用本判定显式排除，防止旧数据回流。
 */
export function isLegacyExperimentId(id: string): boolean {
  return /^(exp\d{2}|proj\d{2})$/.test(id);
}

/**
 * 统计口径的主过滤器：一条 UserExperiment 记录是否属于「活的工坊体系」。
 * 工坊 ID → true；旧系统 ID（exp/proj）→ false；未知 ID → false（不进统计）。
 */
/**
 * 实验组（lab1~8）考核资源描述的唯一事实源：目录、resolver、OBE 映射三处必须一字不差，
 * 一致性由 achievement-evaluation 测试对账。3084 专属组在描述内显式标注。
 */
export function workshopLabGroupDescription(lab: WorkshopLabMeta): string {
  const scopeNote = lab.scope === 'c3084' ? '，3084 专属' : '';
  return `${lab.label} · ${lab.topic}（工坊实验组${scopeNote}，按子项目完成率计）`;
}

export function isLiveExperimentId(id: string): boolean {
  return isWorkshopExperimentId(id);
}

/**
 * 展示用标题解析（只读，跨两代体系）：先查工坊注册表，再查旧 2D 归档目录，
 * 最后兜底原 ID。推送回查、门禁说明等需要同时展示新旧布置的场景使用。
 * 注意：仅用于展示文案，不代表该 ID 进入统计口径。
 */
export function experimentDisplayTitle(id: string): string {
  const workshop = getWorkshopExperiment(id);
  if (workshop) return workshop.title;
  // 延迟 require 避免 registry → experiment-config 的静态依赖把旧目录拉进所有用方的包；
  // experiment-config 不反向依赖 registry，无循环。
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { experimentConfigs } = require('@/lib/experiment-config') as typeof import('@/lib/experiment-config');
  const legacy = experimentConfigs.find((c) => c.id === id);
  return legacy?.title ?? id;
}

/** 推送/回查等历史连续场景的认可 ID 判定：工坊或旧归档任一为真即可 */
export function isKnownExperimentIdAnyGeneration(id: string): boolean {
  return isWorkshopExperimentId(id) || isLegacyExperimentId(id);
}

// ────────────────────────────────────────────────────────────
// 深链解析：任何实验 id → 学生应去的落地页
// 工坊项直达 /workshop?exp=<id>；旧 exp01-08 按内容等价映射到工坊课内项
// （一项旧实验对应工坊一组中的主项）；exp09 串口与 proj01-04 综合项目
// 在工坊无对应实操，回落旧归档系统（仍可运行，属历史资源）。
// ────────────────────────────────────────────────────────────
const LEGACY_TO_WORKSHOP_PRIMARY: Readonly<Record<string, string>> = {
  exp01: '12_lab2_lsd1_asm', // 流水灯 → 实验二主项
  exp02: '25_lab1_ex1_movc_asm', // 指令系统 → 实验一例1
  exp03: '03_timer_asm', // 定时器 → 实验三主项
  exp04: '32_lab5_e51_static_seg_asm', // 数码管 → 实验五主项
  exp05: '30_lab4_p1_int0_led_asm', // 中断按键 → 实验四主项
  exp06: '34_lab7_clock_basic_asm', // 电子时钟 → 实验七主项
  exp07: '33_lab6_e61_tone_asm', // 蜂鸣器 → 实验六主项
  exp08: '35_lab8_pwm_dc_asm', // 电机 → 实验八主项
};

export interface ExperimentDeepLink {
  href: string;
  /** workshop=直达工坊实验；archive=回落旧归档系统（无工坊等价项） */
  channel: 'workshop' | 'archive';
  /** 工坊落地时对应的工坊实验 id；archive 时为 null */
  workshopId: string | null;
}

/**
 * 统一实验深链：所有"去做实验"入口（学习路径/知识图谱/弱项/课程资源/任务）
 * 必须经此解析，禁止各页面自行拼 /simulation 链接。
 */
export function experimentDeepLink(experimentId: string): ExperimentDeepLink {
  if (isWorkshopExperimentId(experimentId)) {
    return {
      href: `/workshop?exp=${encodeURIComponent(experimentId)}`,
      channel: 'workshop',
      workshopId: experimentId,
    };
  }
  const mapped = LEGACY_TO_WORKSHOP_PRIMARY[experimentId];
  if (mapped) {
    return {
      href: `/workshop?exp=${encodeURIComponent(mapped)}`,
      channel: 'workshop',
      workshopId: mapped,
    };
  }
  return {
    href: `/simulation?experiment=${encodeURIComponent(experimentId)}`,
    channel: 'archive',
    workshopId: null,
  };
}
