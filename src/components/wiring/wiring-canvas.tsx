'use client';

/**
 * 连线作图画布：朴素考试风格。点击两个端子连成一线,点线删除。
 * 交卷后按净表连通性判分:正确绿色、错误红色、缺网在报告里点名。
 */

import React, { useMemo, useState } from 'react';
import { gradeWiring, type WiringGrade, type WiringTask, type WiringTerminal } from '@/lib/wiring-exam';
import { cn } from '@/lib/utils';

type Pt = { x: number; y: number };

function terminalPos(task: WiringTask, terminal: WiringTerminal): Pt {
  const chip = task.chips.find((c) => c.id === terminal.chip);
  if (!chip) return { x: 0, y: 0 };
  const siblings = task.terminals.filter((t) => t.chip === terminal.chip && t.side === terminal.side);
  const n = siblings.length;
  const ratio = (terminal.order + 1) / (n + 1);
  switch (terminal.side) {
    case 'left': return { x: chip.x, y: chip.y + chip.h * ratio };
    case 'right': return { x: chip.x + chip.w, y: chip.y + chip.h * ratio };
    case 'top': return { x: chip.x + chip.w * ratio, y: chip.y };
    default: return { x: chip.x + chip.w * ratio, y: chip.y + chip.h };
  }
}

function wireKey(a: string, b: string): string {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

export function WiringCanvas({ task }: { task: WiringTask }): React.JSX.Element {
  const [wires, setWires] = useState<Array<[string, string]>>([]);
  const [pending, setPending] = useState<string | null>(null);
  const [grade, setGrade] = useState<WiringGrade | null>(null);

  const pos = useMemo(() => {
    const m = new Map<string, Pt>();
    for (const t of task.terminals) m.set(t.id, terminalPos(task, t));
    return m;
  }, [task]);

  // 判分后的线着色:落在同一正确网内(含冗余)→绿;跨网→红
  const wireTone = useMemo(() => {
    if (!grade) return new Map<string, 'ok' | 'bad'>();
    // 用试探法:逐根线看去掉后短接是否减少——代价高。简化:若存在任何短接,
    // 无法精确归因到线,统一把疑似线标红规则改为:两端终端所属正确网不同的线标红。
    const netOf = new Map<string, number[]>();
    // 重建 merged 端子→网归属(与判分同口径,允许共享端子的多网)
    const nets = task.correctNets;
    nets.forEach((net, idx) => {
      for (const t of net.terminals) {
        if (!netOf.has(t)) netOf.set(t, []);
        netOf.get(t)!.push(idx);
      }
    });
    const m = new Map<string, 'ok' | 'bad'>();
    for (const [a, b] of wires) {
      const na = netOf.get(a) ?? [];
      const nb = netOf.get(b) ?? [];
      const shared = na.some((x) => nb.includes(x));
      m.set(wireKey(a, b), shared || na.length === 0 || nb.length === 0 ? 'ok' : 'bad');
    }
    return m;
  }, [grade, wires, task]);

  const width = 760;
  const height = useMemo(() => Math.max(...task.chips.map((c) => c.y + c.h)) + 40, [task]);

  const onTerminal = (id: string): void => {
    if (grade) return;
    if (pending === null) {
      setPending(id);
      return;
    }
    if (pending === id) {
      setPending(null);
      return;
    }
    const key = wireKey(pending, id);
    if (!wires.some(([a, b]) => wireKey(a, b) === key)) {
      setWires((prev) => [...prev, [pending, id]]);
    }
    setPending(null);
  };

  const removeWire = (idx: number): void => {
    if (grade) return;
    setWires((prev) => prev.filter((_, i) => i !== idx));
  };

  const submit = (): void => setGrade(gradeWiring(task, wires));
  const reset = (): void => {
    setWires([]);
    setGrade(null);
    setPending(null);
  };

  return (
    <div>
      <div className="overflow-x-auto rounded-xl border border-white/10 bg-[#0b1118]">
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="mx-auto block">
          {/* 器件框 */}
          {task.chips.map((chip) => (
            <g key={chip.id}>
              <rect x={chip.x} y={chip.y} width={chip.w} height={chip.h} rx={8}
                fill="#101a24" stroke="#2a3a4a" strokeWidth={1.5} />
              <text x={chip.x + chip.w / 2} y={chip.y + 22} textAnchor="middle" fill="#cbd5e1" fontSize={13} fontWeight={600}>
                {chip.label}
              </text>
              {chip.sublabel && (
                <text x={chip.x + chip.w / 2} y={chip.y + 40} textAnchor="middle" fill="#64748b" fontSize={11}>
                  {chip.sublabel}
                </text>
              )}
            </g>
          ))}
          {/* 连线 */}
          {wires.map(([a, b], idx) => {
            const pa = pos.get(a);
            const pb = pos.get(b);
            if (!pa || !pb) return null;
            const tone = grade ? wireTone.get(wireKey(a, b)) : undefined;
            const stroke = tone === 'bad' ? '#f87171' : tone === 'ok' ? '#34d399' : '#7dd3fc';
            return (
              <line key={wireKey(a, b)} x1={pa.x} y1={pa.y} x2={pb.x} y2={pb.y}
                stroke={stroke} strokeWidth={2.5} strokeLinecap="round"
                className={grade ? '' : 'cursor-pointer hover:stroke-red-300'}
                onClick={() => removeWire(idx)}>
                {!grade && <title>点击删除此线</title>}
              </line>
            );
          })}
          {/* 端子 */}
          {task.terminals.map((t) => {
            const p = pos.get(t.id)!;
            const isPending = pending === t.id;
            return (
              <g key={t.id} onClick={() => onTerminal(t.id)} className="cursor-pointer">
                <circle cx={p.x} cy={p.y} r={isPending ? 9 : 6}
                  fill={isPending ? '#fbbf24' : '#1e293b'} stroke={isPending ? '#fbbf24' : '#7dd3fc'} strokeWidth={1.5} />
                <text
                  x={t.side === 'left' ? p.x - 10 : t.side === 'right' ? p.x + 10 : p.x}
                  y={t.side === 'top' ? p.y - 10 : t.side === 'bottom' ? p.y + 18 : p.y + 4}
                  textAnchor={t.side === 'left' ? 'end' : t.side === 'right' ? 'start' : 'middle'}
                  fill="#94a3b8" fontSize={10.5}>
                  {t.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <div className="mt-3 flex items-center gap-3">
        {!grade ? (
          <>
            <button type="button" onClick={submit} disabled={wires.length === 0}
              className="rounded-lg border-b-[3px] border-amber-400 bg-amber-300 px-5 py-2 text-sm font-bold text-[#001014] hover:bg-amber-200 disabled:opacity-40">
              交卷判分（{wires.length} 条线）
            </button>
            <button type="button" onClick={reset} className="rounded-lg border border-white/15 px-4 py-2 text-xs text-slate-300 hover:border-red-300/40 hover:text-red-200">
              清空重连
            </button>
            <span className="text-xs text-slate-500">点两个端子连线 · 点线删除 · 菊链/汇接等正确接法都算对</span>
          </>
        ) : (
          <button type="button" onClick={reset} className="rounded-lg bg-cyan-300 px-5 py-2 text-sm font-bold text-[#001014] hover:bg-cyan-200">
            再画一遍
          </button>
        )}
      </div>

      {grade && (
        <div className={cn('mt-4 rounded-xl border p-4', grade.score >= 8 ? 'border-emerald-300/25 bg-emerald-300/[0.05]' : grade.score >= 5 ? 'border-amber-300/25 bg-amber-300/[0.05]' : 'border-red-300/25 bg-red-300/[0.05]')}>
          <p className="text-lg font-bold text-white">得分 {grade.score} / {task.points}
            <span className="ml-3 text-sm font-normal text-slate-400">接通 {grade.netsComplete}/{grade.netsTotal} 张网</span>
          </p>
          {grade.missingNets.length > 0 && (
            <div className="mt-2 text-xs leading-5 text-amber-100/90">
              <p className="font-semibold">缺线（黄）：</p>
              <ul className="ml-4 list-disc">
                {grade.missingNets.map((n) => <li key={n}>{n}</li>)}
              </ul>
            </div>
          )}
          {grade.shortedPairs.length > 0 && (
            <div className="mt-2 text-xs leading-5 text-red-200/90">
              <p className="font-semibold">接错（红）——不该相连的网被接通：</p>
              <ul className="ml-4 list-disc">
                {grade.shortedPairs.map(([a, b]) => <li key={`${a}|${b}`}>{a} × {b}</li>)}
              </ul>
            </div>
          )}
          <div className="mt-3 rounded-lg border border-white/[0.08] bg-black/20 p-3">
            <p className="text-[11px] text-slate-500">评分要点</p>
            <ul className="ml-4 mt-1 list-disc text-xs leading-5 text-slate-300">
              {task.scoring.map((s) => <li key={s}>{s}</li>)}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
