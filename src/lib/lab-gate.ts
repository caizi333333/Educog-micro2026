import { prisma } from '@/lib/prisma';
import { experimentConfigs } from '@/lib/experiment-config';
import { getWorkshopExperiment } from '@/lib/experiment-registry';

/**
 * 实验报告门禁：作业可要求"先在仿真器完成实验留痕"才允许提交。
 * gate 存于 Assignment.labGate（JSON），结构与校验见 parseLabGate。
 *
 * 2026-12-10 起实验成效以工坊为准：新门禁应使用工坊实验 ID（如 12_lab2_lsd1_asm）；
 * 历史门禁里的旧 2D 实验 ID（exp01 等）仍可由归档系统产生的旧记录满足，两路并存。
 */
export interface LabGate {
  /** 认可的实验编号（任一完成即通过），工坊 ID 或历史 exp 编号 */
  experimentIds: string[];
  /** 最短用时（秒），防秒刷 */
  minSeconds: number;
}

export interface LabGateInfo extends LabGate {
  /** 供界面展示的实验名列表 */
  titles: string[];
  minMinutes: number;
}

export function parseLabGate(value: unknown): LabGate | null {
  if (typeof value !== 'object' || value === null) return null;
  const raw = value as { experimentIds?: unknown; minSeconds?: unknown };
  if (!Array.isArray(raw.experimentIds) || raw.experimentIds.length === 0) return null;
  const experimentIds = raw.experimentIds.filter((v): v is string => typeof v === 'string' && v.trim().length > 0);
  if (experimentIds.length === 0) return null;
  const minSeconds = typeof raw.minSeconds === 'number' && Number.isFinite(raw.minSeconds)
    ? Math.max(0, Math.round(raw.minSeconds))
    : 0;
  return { experimentIds, minSeconds };
}

function experimentTitleOf(id: string): string {
  const workshop = getWorkshopExperiment(id);
  if (workshop) return workshop.title;
  const legacy = experimentConfigs.find((c) => c.id === id);
  return legacy?.title ?? id;
}

export function describeLabGate(gate: LabGate): LabGateInfo {
  return {
    ...gate,
    titles: gate.experimentIds.map((id) => experimentTitleOf(id)),
    minMinutes: Math.ceil(gate.minSeconds / 60),
  };
}

export interface QualifyingLabRecord {
  experimentId: string;
  experimentTitle: string;
  completedAt: Date | null;
  timeSpent: number | null;
  lastCode: string | null;
  score: number | null;
}

/**
 * 查学生是否有满足门禁的实验记录：COMPLETED + 用时达标 + 留有代码快照。
 * 返回最新一条合格记录；无则 null。
 */
export async function findQualifyingLabRecord(
  userId: string,
  gate: LabGate,
): Promise<QualifyingLabRecord | null> {
  // 证据口径随实验体系分流：
  //  - 旧 2D 仿真记录（exp 编号）要求留有代码快照（防秒刷的原始设计）；
  //  - 工坊记录（results.channel='workshop'）以引导完成事件+墙钟时长为证据，无代码快照属正常。
  const candidates = await prisma.userExperiment.findMany({
    where: {
      userId,
      experimentId: { in: gate.experimentIds },
      status: 'COMPLETED',
      timeSpent: { gte: gate.minSeconds },
    },
    orderBy: { completedAt: 'desc' },
    take: 8,
    select: { experimentId: true, completedAt: true, timeSpent: true, lastCode: true, score: true, results: true },
  });
  const record = candidates.find((row) => {
    if (row.lastCode && row.lastCode.trim() !== '') return true;
    if (!row.results) return false;
    try {
      const parsed = JSON.parse(row.results) as { channel?: unknown };
      return parsed.channel === 'workshop';
    } catch {
      return false;
    }
  });
  if (!record) return null;
  return { ...record, experimentTitle: experimentTitleOf(record.experimentId) };
}

/** 门禁未通过时的学生端提示文案 */
export function labGateHint(gate: LabGate): string {
  const info = describeLabGate(gate);
  const names = info.titles.map((t) => `《${t}》`).join(' 或 ');
  const time = info.minMinutes > 0 ? `且用时不少于 ${info.minMinutes} 分钟` : '';
  return `请先完成仿真实验 ${names}${time}，系统留痕后才能提交本报告。`;
}
