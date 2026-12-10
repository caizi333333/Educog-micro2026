/**
 * 能力画像：将实验完成记录/测验成绩聚合为「岗位能力维度 + L1–L4 等级」。
 *
 * 2026-12-10 起实验体系以心智工坊为准（见 experiment-registry.ts）：
 * 维度与等级证据全部改挂工坊课内实验（实验一~八共 18 个子项目）；
 * 旧 2D 系统（exp/proj）记录仍属归档，不再作为能力证据——
 * 串口通信与综合项目（proj01–04）在工坊暂无对应实操项，
 * 控制与通信维度的「通信」侧、L4 的系统级证据相应弱化，待工坊补齐内容后恢复。
 * 全部来自落盘数据；无记录的维度返回 null（未形成记录），不虚报为 0。
 */

// 工坊实验一 · 指令系统 4 例
const LAB1 = ['25_lab1_ex1_movc_asm', '26_lab1_ex2_stack_asm', '27_lab1_ex3_nibble_asm', '28_lab1_ex4_jnc_asm'] as const;
// 实验二 · 流水灯
const LAB2 = ['12_lab2_lsd1_asm', '29_lab2_lsd2_alt_asm'] as const;
// 实验三 · 定时器
const LAB3 = ['03_timer_asm', '37_lab3_p2_seg_count_asm'] as const;
// 实验四 · 中断按键
const LAB4 = ['30_lab4_p1_int0_led_asm', '31_lab4_p2_int0_seg_asm'] as const;
// 实验五 · 数码管
const LAB5 = ['32_lab5_e51_static_seg_asm', '13_lab5_pov_accel_asm'] as const;
// 实验六 · 蜂鸣器
const LAB6 = ['33_lab6_e61_tone_asm', '14_lab6_ambulance_asm'] as const;
// 实验七 · 电子时钟
const LAB7 = ['34_lab7_clock_basic_asm', '23_lab7_clock_3084_asm'] as const;
// 实验八 · 电机控制
const LAB8 = ['35_lab8_pwm_dc_asm', '36_lab8_stepper_bipolar_asm'] as const;

export const ABILITY_DIMENSIONS = [
  {
    id: 'fundamentals',
    name: '编程基础',
    experiments: [...LAB1, ...LAB2],
    jobRef: '固件片段阅读改写、I/O 基本操作',
  },
  {
    id: 'timing',
    name: '定时与中断',
    experiments: [...LAB3, ...LAB7],
    jobRef: '采样周期控制、后台周期任务',
  },
  {
    id: 'interaction',
    name: '显示与交互',
    experiments: [...LAB4, ...LAB5, ...LAB6],
    jobRef: '人机界面、按键与声光提示',
  },
  {
    id: 'controlComm',
    name: '控制与通信',
    experiments: [...LAB8],
    jobRef: '执行机构驱动（通信侧待工坊串口项目补齐）',
  },
  {
    id: 'systemDesign',
    name: '综合系统设计',
    experiments: [...LAB7, ...LAB8],
    jobRef: '多模块协同的系统级集成（综合项目待工坊补齐）',
  },
] as const;

export type AbilityDimensionId = (typeof ABILITY_DIMENSIONS)[number]['id'];

const CORE_LAB_ITEMS = [
  ...LAB1, ...LAB2, ...LAB3, ...LAB4, ...LAB5, ...LAB6, ...LAB7, ...LAB8,
] as readonly string[];

export const ABILITY_LEVELS = [
  {
    level: 1,
    name: 'L1 认知与操作',
    evidence: '完成工坊实验一/实验二任意 1 项',
    satisfied: (s: AbilityInput) => countCompleted(s, [...LAB1, ...LAB2]) >= 1,
  },
  {
    level: 2,
    name: 'L2 单元功能实现',
    evidence: '完成工坊课内实验（一~八）任意 5 项',
    satisfied: (s: AbilityInput) => countCompleted(s, [...CORE_LAB_ITEMS]) >= 5,
  },
  {
    level: 3,
    name: 'L3 子系统集成',
    evidence: '完成工坊课内实验 12 项（覆盖定时/中断/显示/时钟/电机多模块）',
    satisfied: (s: AbilityInput) => countCompleted(s, [...CORE_LAB_ITEMS]) >= 12,
  },
  {
    level: 4,
    name: 'L4 系统级设计',
    evidence: '完成全部 18 项工坊课内实验（系统级项目待工坊补齐后恢复赋分制）',
    satisfied: (s: AbilityInput) => countCompleted(s, [...CORE_LAB_ITEMS]) >= CORE_LAB_ITEMS.length,
  },
] as const;

export interface ExperimentRecord {
  experimentId: string;
  status: string;
  score: number | null;
}

export interface AbilityInput {
  experiments: ExperimentRecord[];
  /** 最近一次测验均分（0–100），无测验记录时为 null */
  quizAverage: number | null;
  /** AI 求助行为计数（过程性指标，不参与维度评分），缺省视为无记录 */
  aiUsage?: { diagnosisCount: number; reviewCount: number };
}

export interface DimensionScore {
  id: AbilityDimensionId;
  name: string;
  jobRef: string;
  /** 0–100；无任何记录时为 null */
  score: number | null;
  completedCount: number;
  totalCount: number;
}

export interface AbilityProfile {
  dimensions: DimensionScore[];
  /** 达成的最高等级（1–4），尚未达 L1 时为 0 */
  level: number;
  levelName: string;
  levelEvidence: string;
  nextLevel: { level: number; name: string; evidence: string } | null;
  completedExperiments: number;
  /** AI 求助行为过程指标：诊断/评价调用次数与自主度；无记录时各字段为 null */
  aiProcess: {
    diagnosisCount: number | null;
    reviewCount: number | null;
    /** 自主度 = 完成实验数 ÷（完成数 + 诊断求助次数），0–100；无数据为 null */
    selfReliance: number | null;
  };
}

function countCompleted(s: AbilityInput, ids: string[]): number {
  return s.experiments.filter(
    (e) => e.status === 'COMPLETED' && (ids as readonly string[]).includes(e.experimentId),
  ).length;
}

/** 单项实验贡献分：COMPLETED 用赋分（缺省 100），进行中 40，其余 0 */
function experimentContribution(e: ExperimentRecord | undefined): number {
  if (!e || e.status === 'NOT_STARTED') return 0;
  if (e.status === 'COMPLETED') return Math.min(100, Math.max(0, e.score ?? 100));
  return 40; // IN_PROGRESS 等：已留痕但未完成
}

const QUIZ_BLEND = 0.2; // 测验权重 20%，实验留痕权重 80%

export function computeAbilityProfile(input: AbilityInput): AbilityProfile {
  const byId = new Map(input.experiments.map((e) => [e.experimentId, e]));

  const dimensions: DimensionScore[] = ABILITY_DIMENSIONS.map((dim) => {
    const records = dim.experiments
      .map((id) => byId.get(id))
      .filter((r): r is ExperimentRecord => r !== undefined && r.status !== 'NOT_STARTED');
    const completedCount = dim.experiments.filter(
      (id) => byId.get(id)?.status === 'COMPLETED',
    ).length;

    if (records.length === 0 && input.quizAverage === null) {
      return { id: dim.id, name: dim.name, jobRef: dim.jobRef, score: null, completedCount, totalCount: dim.experiments.length };
    }

    const expAvg =
      dim.experiments.reduce((sum, id) => sum + experimentContribution(byId.get(id)), 0) /
      dim.experiments.length;
    const score =
      input.quizAverage === null
        ? Math.round(expAvg)
        : Math.round(expAvg * (1 - QUIZ_BLEND) + input.quizAverage * QUIZ_BLEND);
    return { id: dim.id, name: dim.name, jobRef: dim.jobRef, score, completedCount, totalCount: dim.experiments.length };
  });

  const achieved = [...ABILITY_LEVELS].reverse().find((l) => l.satisfied(input));
  const nextLevel = achieved
    ? ABILITY_LEVELS.find((l) => l.level === achieved.level + 1) ?? null
    : ABILITY_LEVELS[0];

  const completedExperiments = input.experiments.filter((e) => e.status === 'COMPLETED').length;
  const ai = input.aiUsage;
  const aiProcess: AbilityProfile['aiProcess'] = ai
    ? {
        diagnosisCount: ai.diagnosisCount,
        reviewCount: ai.reviewCount,
        selfReliance:
          completedExperiments + ai.diagnosisCount > 0
            ? Math.round((completedExperiments / (completedExperiments + ai.diagnosisCount)) * 100)
            : null,
      }
    : { diagnosisCount: null, reviewCount: null, selfReliance: null };

  return {
    dimensions,
    level: achieved?.level ?? 0,
    levelName: achieved?.name ?? '未评级',
    levelEvidence: achieved?.evidence ?? '完成任一 L1 实验后形成等级',
    nextLevel: nextLevel && nextLevel !== achieved
      ? { level: nextLevel.level, name: nextLevel.name, evidence: nextLevel.evidence }
      : null,
    completedExperiments,
    aiProcess,
  };
}
