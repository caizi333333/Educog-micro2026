'use client';

/**
 * 交互连线作图画布（芯连线工程手感版）：
 * - PCB 网格底板 + 正交直角走线 + 鼠标实时橡皮筋预览线 + 撤销/清空
 * - 交卷按净表连通性判分：正确绿色、短接红色、缺网点名，并支持一键叠加“标准参考连线”对照纠错
 */

import React, { useMemo, useRef, useState } from 'react';
import { getMergedNets, gradeWiring, type WiringGrade, type WiringTask, type WiringTerminal } from '@/lib/wiring-exam';
import { cn } from '@/lib/utils';

type Pt = { x: number; y: number };

const WIRE_PALETTE = ['#38bdf8', '#a78bfa', '#f59e0b', '#2dd4bf', '#60a5fa', '#f472b6'];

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

/** 生成正交 PCB 走线路径，按 idx 轻微错开中轴避免多条导线完全重合 */
function orthoPath(pa: Pt, pb: Pt, idx: number): string {
  const jitter = ((idx % 5) - 2) * 8;
  const dx = Math.abs(pb.x - pa.x);
  const dy = Math.abs(pb.y - pa.y);
  if (dx >= dy) {
    const midX = (pa.x + pb.x) / 2 + jitter;
    return `M ${pa.x} ${pa.y} L ${midX} ${pa.y} L ${midX} ${pb.y} L ${pb.x} ${pb.y}`;
  }
  const midY = (pa.y + pb.y) / 2 + jitter;
  return `M ${pa.x} ${pa.y} L ${pa.x} ${midY} L ${pb.x} ${midY} L ${pb.x} ${pb.y}`;
}

export function WiringCanvas({
  task,
  onGrade,
}: {
  task: WiringTask;
  onGrade?: (grade: WiringGrade | null) => void;
}): React.JSX.Element {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [wires, setWires] = useState<Array<[string, string]>>([]);
  const [pending, setPending] = useState<string | null>(null);
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [cursor, setCursor] = useState<Pt | null>(null);
  const [grade, setGrade] = useState<WiringGrade | null>(null);
  const [showRef, setShowRef] = useState(false);

  const pos = useMemo(() => {
    const m = new Map<string, Pt>();
    for (const t of task.terminals) m.set(t.id, terminalPos(task, t));
    return m;
  }, [task]);

  const connectedSet = useMemo(() => {
    const s = new Set<string>();
    for (const [a, b] of wires) {
      s.add(a);
      s.add(b);
    }
    return s;
  }, [wires]);

  const wireTone = useMemo(() => {
    if (!grade) return new Map<string, 'ok' | 'bad'>();
    const netOf = new Map<string, number[]>();
    task.correctNets.forEach((net, idx) => {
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
  const height = useMemo(() => Math.max(...task.chips.map((c) => c.y + c.h)) + 44, [task]);

  const onSvgMouseMove = (e: React.MouseEvent<SVGSVGElement>): void => {
    if (!pending || grade || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    setCursor({
      x: ((e.clientX - rect.left) / rect.width) * width,
      y: ((e.clientY - rect.top) / rect.height) * height,
    });
  };

  const onTerminal = (id: string): void => {
    if (grade) return;
    if (pending === null) {
      setPending(id);
      setCursor(pos.get(id) ?? null);
      return;
    }
    if (pending === id) {
      setPending(null);
      setCursor(null);
      return;
    }
    const key = wireKey(pending, id);
    if (!wires.some(([a, b]) => wireKey(a, b) === key)) {
      setWires((prev) => [...prev, [pending, id]]);
    }
    setPending(null);
    setCursor(null);
  };

  const removeWire = (idx: number): void => {
    if (grade) return;
    setWires((prev) => prev.filter((_, i) => i !== idx));
  };

  const undoWire = (): void => {
    if (grade) return;
    setWires((prev) => prev.slice(0, -1));
  };

  const submit = (): void => {
    const g = gradeWiring(task, wires);
    setGrade(g);
    setPending(null);
    setCursor(null);
    onGrade?.(g);
  };

  const reset = (): void => {
    setWires([]);
    setGrade(null);
    setPending(null);
    setCursor(null);
    setShowRef(false);
    onGrade?.(null);
  };

  const mergedNetCount = useMemo(() => getMergedNets(task).length, [task]);
  const pendingTerm = pending ? task.terminals.find((t) => t.id === pending) : null;
  const pendingPt = pending ? pos.get(pending) : null;
  const previewEnd = hoverId && hoverId !== pending ? pos.get(hoverId) ?? cursor : cursor;

  return (
    <div>
      {/* 顶部交互状态提示条 */}
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/[0.08] bg-[#0d1624] px-3 py-2 text-xs">
        <span className="text-slate-300">
          {grade ? (
            <span className="font-semibold text-emerald-300">已判分：{grade.score} / {task.points} 分（接通 {grade.netsComplete}/{grade.netsTotal} 张网）</span>
          ) : pendingTerm ? (
            <span className="font-semibold text-amber-300">⚡ 正在从 [{pendingTerm.label}] 拉线 → 请点击目标端子完成连接（再点自身取消）</span>
          ) : (
            <span>🖱️ 点击任意发光引脚开始连线 · 正交 PCB 自动走线 · 点击已连导线可拆线</span>
          )}
        </span>
        <span className="font-mono text-[11px] text-cyan-300">已连 {wires.length} 条线 · 共 {mergedNetCount} 个采分电气网</span>
      </div>

      <div className="overflow-x-auto rounded-xl border border-cyan-400/20 bg-[#070d16] shadow-inner">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${width} ${height}`}
          onMouseMove={onSvgMouseMove}
          onMouseLeave={() => setCursor(null)}
          className="mx-auto block h-auto w-full max-w-[760px] select-none"
        >
          <defs>
            <pattern id={`pcb-grid-${task.id}`} width="20" height="20" patternUnits="userSpaceOnUse">
              <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#132235" strokeWidth="0.8" />
            </pattern>
          </defs>
          <rect x="0" y="0" width={width} height={height} fill={`url(#pcb-grid-${task.id})`} />

          {/* 器件封装 */}
          {task.chips.map((chip) => (
            <g key={chip.id}>
              <rect x={chip.x + 3} y={chip.y + 4} width={chip.w} height={chip.h} rx={10} fill="rgba(0,0,0,0.45)" />
              <rect x={chip.x} y={chip.y} width={chip.w} height={chip.h} rx={10}
                fill="#111d2e" stroke="#2c4463" strokeWidth={1.6} />
              <rect x={chip.x} y={chip.y} width={chip.w} height={28} rx={10} fill="#172840" />
              <text x={chip.x + chip.w / 2} y={chip.y + 19} textAnchor="middle" fill="#e2e8f0" fontSize={12.5} fontWeight={700}>
                {chip.label}
              </text>
              {chip.sublabel && (
                <text x={chip.x + chip.w / 2} y={chip.y + 44} textAnchor="middle" fill="#7dd3fc" fontSize={10.5}>
                  {chip.sublabel}
                </text>
              )}
            </g>
          ))}

          {/* 交卷后可选叠加：标准参考连线 */}
          {grade && showRef && task.correctNets.map((net, nIdx) => {
            const pts = net.terminals.map((tid) => pos.get(tid)).filter((p): p is Pt => Boolean(p));
            if (pts.length < 2) return null;
            const anchor = pts[0]!;
            return pts.slice(1).map((pt, i) => (
              <path
                key={`ref-${nIdx}-${i}`}
                d={orthoPath(anchor, pt, nIdx + i)}
                fill="none"
                stroke="#22d3ee"
                strokeWidth={2}
                strokeDasharray="6 4"
                opacity={0.75}
              />
            ));
          })}

          {/* 学生连线（正交 PCB 走线） */}
          {wires.map(([a, b], idx) => {
            const pa = pos.get(a);
            const pb = pos.get(b);
            if (!pa || !pb) return null;
            const tone = grade ? wireTone.get(wireKey(a, b)) : undefined;
            const stroke = tone === 'bad' ? '#f87171' : tone === 'ok' ? '#34d399' : WIRE_PALETTE[idx % WIRE_PALETTE.length];
            const d = orthoPath(pa, pb, idx);
            return (
              <g key={wireKey(a, b)} className={grade ? '' : 'cursor-pointer'} onClick={() => removeWire(idx)}>
                <path d={d} fill="none" stroke="transparent" strokeWidth={12} />
                <path d={d} fill="none" stroke={stroke} strokeWidth={2.8} strokeLinecap="round" strokeLinejoin="round" />
                {!grade && <title>点击拆除该导线</title>}
              </g>
            );
          })}

          {/* 实时橡皮筋预览线 */}
          {pendingPt && previewEnd && !grade && (
            <path
              d={orthoPath(pendingPt, previewEnd, wires.length)}
              fill="none"
              stroke="#fbbf24"
              strokeWidth={2.4}
              strokeDasharray="6 4"
              pointerEvents="none"
            />
          )}

          {/* 端子引脚 */}
          {task.terminals.map((t) => {
            const p = pos.get(t.id);
            if (!p) return null;
            const isPending = pending === t.id;
            const isHover = hoverId === t.id;
            const isConn = connectedSet.has(t.id);
            return (
              <g
                key={t.id}
                onClick={() => onTerminal(t.id)}
                onMouseEnter={() => setHoverId(t.id)}
                onMouseLeave={() => setHoverId((cur) => (cur === t.id ? null : cur))}
                className={grade ? '' : 'cursor-pointer'}
              >
                <circle cx={p.x} cy={p.y} r={14} fill="transparent" />
                {(isPending || isHover) && !grade && (
                  <circle cx={p.x} cy={p.y} r={11} fill="none" stroke={isPending ? '#fbbf24' : '#38bdf8'} strokeWidth={1.6} opacity={0.75} />
                )}
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={isPending ? 7.5 : isHover ? 7 : 5.8}
                  fill={isPending ? '#fbbf24' : isConn ? '#38bdf8' : '#1e293b'}
                  stroke={isPending ? '#fef08a' : isConn ? '#bae6fd' : '#7dd3fc'}
                  strokeWidth={1.8}
                />
                <text
                  x={t.side === 'left' ? p.x - 10 : t.side === 'right' ? p.x + 10 : p.x}
                  y={t.side === 'top' ? p.y - 10 : t.side === 'bottom' ? p.y + 18 : p.y + 4}
                  textAnchor={t.side === 'left' ? 'end' : t.side === 'right' ? 'start' : 'middle'}
                  fill={isPending || isHover ? '#fde68a' : '#cbd5e1'}
                  fontSize={10.5}
                  fontWeight={isPending || isHover ? 700 : 500}
                >
                  {t.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2.5">
        {!grade ? (
          <>
            <button
              type="button"
              onClick={submit}
              disabled={wires.length === 0}
              className="rounded-lg border-b-[3px] border-amber-400 bg-amber-300 px-5 py-2 text-sm font-bold text-[#001014] hover:bg-amber-200 disabled:opacity-40"
            >
              ⚡ 判分检验（{wires.length} 条线）
            </button>
            <button
              type="button"
              onClick={undoWire}
              disabled={wires.length === 0}
              className="rounded-lg border border-white/15 px-3.5 py-2 text-xs text-slate-200 hover:border-cyan-300/40 disabled:opacity-40"
            >
              ↩ 撤销上一条
            </button>
            <button
              type="button"
              onClick={reset}
              disabled={wires.length === 0 && !pending}
              className="rounded-lg border border-white/15 px-3.5 py-2 text-xs text-slate-300 hover:border-red-300/40 hover:text-red-200 disabled:opacity-40"
            >
              🧹 清空重连
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => setShowRef((v) => !v)}
              className={cn(
                'rounded-lg border px-4 py-2 text-xs font-semibold',
                showRef
                  ? 'border-cyan-300 bg-cyan-300/20 text-cyan-100'
                  : 'border-white/20 bg-white/[0.04] text-slate-200 hover:border-cyan-300/40',
              )}
            >
              {showRef ? '隐藏标准参考连线' : '👁 叠加标准参考连线（青色虚线）'}
            </button>
            <button
              type="button"
              onClick={reset}
              className="rounded-lg bg-cyan-300 px-4 py-2 text-xs font-bold text-[#001014] hover:bg-cyan-200"
            >
              ↺ 重新连线
            </button>
          </>
        )}
      </div>

      {grade && (
        <div className={cn('mt-4 rounded-xl border p-4', grade.score >= 8 ? 'border-emerald-300/25 bg-emerald-300/[0.05]' : grade.score >= 5 ? 'border-amber-300/25 bg-amber-300/[0.05]' : 'border-red-300/25 bg-red-300/[0.05]')}>
          <p className="text-lg font-bold text-white">得分 {grade.score} / {task.points}
            <span className="ml-3 text-sm font-normal text-slate-400">采分电气网接通 {grade.netsComplete}/{grade.netsTotal}</span>
          </p>
          {/* 细颗粒度逐网采分点明细表 */}
          <div className="mt-3 space-y-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">逐条采分点得分明细（精确对齐 {task.points} 分）</p>
            {grade.netBreakdown.map((nb) => (
              <div
                key={nb.name}
                className={cn(
                  'flex items-center justify-between gap-2 rounded-lg border px-3 py-1.5 text-xs',
                  nb.ok
                    ? 'border-emerald-300/25 bg-emerald-300/[0.07] text-emerald-100'
                    : 'border-amber-300/25 bg-amber-300/[0.07] text-amber-100',
                )}
              >
                <span>{nb.ok ? '✅' : '❌ 缺线'} {nb.name}</span>
                <span className="shrink-0 font-mono font-semibold">
                  {nb.ok ? `+${nb.earned} / ${nb.maxPoints} 分` : `0 / ${nb.maxPoints} 分`}
                </span>
              </div>
            ))}
            {grade.shortedPairs.map(([a, b]) => (
              <div
                key={`${a}|${b}`}
                className="flex items-center justify-between gap-2 rounded-lg border border-red-400/35 bg-red-400/[0.12] px-3 py-1.5 text-xs text-red-100"
              >
                <span>🚫 跨网短接：{a} × {b}</span>
                <span className="shrink-0 font-mono font-semibold text-red-300">-1.0 分</span>
              </div>
            ))}
          </div>
          <div className="mt-3 rounded-lg border border-white/[0.08] bg-black/20 p-3">
            <p className="text-[11px] text-slate-500">核心考察点与扣分红线</p>
            <ul className="ml-4 mt-1 list-disc text-xs leading-5 text-slate-300">
              {task.scoring.map((s) => <li key={s}>{s}</li>)}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
