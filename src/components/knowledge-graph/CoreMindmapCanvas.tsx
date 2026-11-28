'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Maximize2, Minus, Plus, RotateCcw } from 'lucide-react';
import {
  CORE_MINDMAP_MODULES,
  CORE_MINDMAP_STAGES,
  type CoreMindmapModule,
  type CoreMindmapNode,
  type CoreMindmapStage,
  type CrossChapterChain,
} from '@/lib/core-mindmap';
import { cn } from '@/lib/utils';

interface CoreMindmapCanvasProps {
  nodes: CoreMindmapNode[];
  selectedNodeId: string;
  prereqIds: Set<string>;
  downstreamIds: Set<string>;
  activeChain: CrossChapterChain | null;
  activeStageId: string | 'all';
  collapsedModules: Record<string, boolean>;
  onSelectNode: (nodeId: string) => void;
  onToggleModule: (moduleId: string) => void;
}

type Side = 'left' | 'right';

interface PositionedStage {
  stage: CoreMindmapStage;
  side: Side;
  x: number;
  y: number;
  w: number;
  h: number;
  modules: PositionedModule[];
}

interface PositionedModule {
  mod: CoreMindmapModule;
  stage: CoreMindmapStage;
  side: Side;
  x: number;
  y: number;
  w: number;
  h: number;
  collapsed: boolean;
  totalCount: number;
  leaves: PositionedLeaf[];
}

interface PositionedLeaf {
  node: CoreMindmapNode;
  stage: CoreMindmapStage;
  side: Side;
  x: number;
  y: number;
  w: number;
  h: number;
}

const LEFT_STAGE_IDS = new Set(['S1', 'S2', 'S3']);
const ROOT_W = 220;
const ROOT_H = 88;
const STAGE_W = 160;
const STAGE_H = 54;
const MOD_W = 216;
const MOD_H = 46;
const LEAF_W = 236;
const LEAF_H = 38;
const LEAF_GAP = 10;
const MOD_GAP = 18;
const STAGE_GAP = 28;
const COL_STAGE_OFFSET = 238;
const COL_MOD_OFFSET = 478;
const COL_LEAF_OFFSET = 752;

function truncateLabel(text: string, maxChars: number): string {
  return text.length > maxChars ? `${text.slice(0, maxChars - 1)}…` : text;
}

function cubicPath(x1: number, y1: number, x2: number, y2: number): string {
  const dx = Math.abs(x2 - x1);
  const c = Math.max(36, dx * 0.48);
  const dir = x2 >= x1 ? 1 : -1;
  return `M ${x1} ${y1} C ${x1 + dir * c} ${y1}, ${x2 - dir * c} ${y2}, ${x2} ${y2}`;
}

export function CoreMindmapCanvas({
  nodes,
  selectedNodeId,
  prereqIds,
  downstreamIds,
  activeChain,
  activeStageId,
  collapsedModules,
  onSelectNode,
  onToggleModule,
}: CoreMindmapCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [transform, setTransform] = useState({ x: 0, y: 0, scale: 0.68 });
  const [dragging, setDragging] = useState(false);
  const dragOrigin = useRef({ x: 0, y: 0, tx: 0, ty: 0 });
  const didInitFit = useRef(false);

  const visibleNodeSet = useMemo(() => new Set(nodes.map((n) => n.id)), [nodes]);
  const chainSet = useMemo(
    () => (activeChain ? new Set(activeChain.nodeIds) : null),
    [activeChain],
  );

  const layout = useMemo(() => {
    const buildWing = (side: Side) => {
      const stages = CORE_MINDMAP_STAGES.filter((s) => {
        if (activeStageId !== 'all' && s.id !== activeStageId) return false;
        return side === 'left' ? LEFT_STAGE_IDS.has(s.id) : !LEFT_STAGE_IDS.has(s.id);
      });

      const stageBlocks = stages
        .map((stage) => {
          const mods = CORE_MINDMAP_MODULES.filter((m) => m.stageId === stage.id)
            .map((mod) => {
              const modNodes = nodes.filter((n) => n.moduleId === mod.id);
              if (modNodes.length === 0) return null;
              const collapsed = Boolean(collapsedModules[mod.id]);
              const leafCount = collapsed ? 0 : modNodes.length;
              const blockH =
                leafCount > 0
                  ? Math.max(MOD_H, leafCount * LEAF_H + (leafCount - 1) * LEAF_GAP)
                  : MOD_H;
              return { mod, modNodes, collapsed, blockH };
            })
            .filter((x): x is NonNullable<typeof x> => Boolean(x));

          if (mods.length === 0) return null;
          const totalH =
            mods.reduce((sum, item) => sum + item.blockH, 0) +
            Math.max(0, mods.length - 1) * MOD_GAP;
          return { stage, mods, totalH: Math.max(STAGE_H, totalH) };
        })
        .filter((x): x is NonNullable<typeof x> => Boolean(x));

      const wingHeight =
        stageBlocks.reduce((sum, s) => sum + s.totalH, 0) +
        Math.max(0, stageBlocks.length - 1) * STAGE_GAP;

      const positionedStages: PositionedStage[] = [];
      let cursorY = -wingHeight / 2;
      const dir = side === 'right' ? 1 : -1;

      for (const sb of stageBlocks) {
        const stageCenterY = cursorY + sb.totalH / 2;
        const positionedMods: PositionedModule[] = [];
        let modY = cursorY;

        for (const mb of sb.mods) {
          const modCenterY = modY + mb.blockH / 2;
          const positionedLeaves: PositionedLeaf[] = [];
          if (!mb.collapsed) {
            const leavesTotalH =
              mb.modNodes.length * LEAF_H + Math.max(0, mb.modNodes.length - 1) * LEAF_GAP;
            let leafY = modCenterY - leavesTotalH / 2 + LEAF_H / 2;
            for (const node of mb.modNodes) {
              positionedLeaves.push({
                node,
                stage: sb.stage,
                side,
                x: dir * COL_LEAF_OFFSET,
                y: leafY,
                w: LEAF_W,
                h: LEAF_H,
              });
              leafY += LEAF_H + LEAF_GAP;
            }
          }
          positionedMods.push({
            mod: mb.mod,
            stage: sb.stage,
            side,
            x: dir * COL_MOD_OFFSET,
            y: modCenterY,
            w: MOD_W,
            h: MOD_H,
            collapsed: mb.collapsed,
            totalCount: mb.modNodes.length,
            leaves: positionedLeaves,
          });
          modY += mb.blockH + MOD_GAP;
        }

        positionedStages.push({
          stage: sb.stage,
          side,
          x: dir * COL_STAGE_OFFSET,
          y: stageCenterY,
          w: STAGE_W,
          h: STAGE_H,
          modules: positionedMods,
        });
        cursorY += sb.totalH + STAGE_GAP;
      }

      return { positionedStages, wingHeight };
    };

    const left = buildWing('left');
    const right = buildWing('right');
    const allStages = [...left.positionedStages, ...right.positionedStages];

    const leafMap = new Map<string, PositionedLeaf>();
    let minX = -ROOT_W / 2 - 40;
    let maxX = ROOT_W / 2 + 40;
    let minY = -ROOT_H / 2 - 40;
    let maxY = ROOT_H / 2 + 40;

    for (const s of allStages) {
      minX = Math.min(minX, s.x - s.w / 2);
      maxX = Math.max(maxX, s.x + s.w / 2);
      minY = Math.min(minY, s.y - s.h / 2);
      maxY = Math.max(maxY, s.y + s.h / 2);
      for (const m of s.modules) {
        minX = Math.min(minX, m.x - m.w / 2);
        maxX = Math.max(maxX, m.x + m.w / 2);
        minY = Math.min(minY, m.y - m.h / 2);
        maxY = Math.max(maxY, m.y + m.h / 2);
        for (const l of m.leaves) {
          leafMap.set(l.node.id, l);
          minX = Math.min(minX, l.x - l.w / 2);
          maxX = Math.max(maxX, l.x + l.w / 2);
          minY = Math.min(minY, l.y - l.h / 2);
          maxY = Math.max(maxY, l.y + l.h / 2);
        }
      }
    }

    return {
      stages: allStages,
      leafMap,
      bounds: {
        minX: minX - 48,
        maxX: maxX + 48,
        minY: minY - 48,
        maxY: maxY + 48,
        width: maxX - minX + 96,
        height: maxY - minY + 96,
      },
    };
  }, [activeStageId, collapsedModules, nodes]);

  const fitToView = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    const cw = el.clientWidth || 960;
    const ch = el.clientHeight || 620;
    const bw = Math.max(layout.bounds.width, 320);
    const bh = Math.max(layout.bounds.height, 260);
    const scale = Math.max(0.36, Math.min(1.05, Math.min((cw - 32) / bw, (ch - 32) / bh)));
    const cx = (layout.bounds.minX + layout.bounds.maxX) / 2;
    const cy = (layout.bounds.minY + layout.bounds.maxY) / 2;
    setTransform({
      x: cw / 2 - cx * scale,
      y: ch / 2 - cy * scale,
      scale,
    });
  }, [layout.bounds]);

  useEffect(() => {
    fitToView();
    didInitFit.current = true;
  }, [fitToView]);

  const zoomBy = useCallback((factor: number) => {
    const el = containerRef.current;
    const cw = el?.clientWidth || 960;
    const ch = el?.clientHeight || 620;
    setTransform((prev) => {
      const nextScale = Math.max(0.32, Math.min(1.75, prev.scale * factor));
      const ratio = nextScale / prev.scale;
      return {
        x: cw / 2 - (cw / 2 - prev.x) * ratio,
        y: ch / 2 - (ch / 2 - prev.y) * ratio,
        scale: nextScale,
      };
    });
  }, []);

  const handleWheel = useCallback((e: React.WheelEvent<HTMLDivElement>) => {
    if (!e.ctrlKey && !e.metaKey && Math.abs(e.deltaY) < 4) return;
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.1 : 0.91;
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    setTransform((prev) => {
      const nextScale = Math.max(0.32, Math.min(1.75, prev.scale * factor));
      const ratio = nextScale / prev.scale;
      return {
        x: mx - (mx - prev.x) * ratio,
        y: my - (my - prev.y) * ratio,
        scale: nextScale,
      };
    });
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('[data-canvas-interactive="true"]')) return;
    setDragging(true);
    dragOrigin.current = { x: e.clientX, y: e.clientY, tx: transform.x, ty: transform.y };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    setTransform((prev) => ({
      ...prev,
      x: dragOrigin.current.tx + (e.clientX - dragOrigin.current.x),
      y: dragOrigin.current.ty + (e.clientY - dragOrigin.current.y),
    }));
  };

  const handlePointerUp = () => {
    setDragging(false);
  };

  // Cross-chapter arcs for selected node (prereqs & downstream) or activeChain
  const relationArcs = useMemo(() => {
    const arcs: Array<{ id: string; d: string; color: string; dashed: boolean }> = [];
    if (activeChain) {
      const chainLeaves = activeChain.nodeIds
        .map((id) => layout.leafMap.get(id))
        .filter((l): l is PositionedLeaf => Boolean(l));
      for (let i = 0; i < chainLeaves.length - 1; i += 1) {
        const a = chainLeaves[i]!;
        const b = chainLeaves[i + 1]!;
        const ax = a.side === 'left' ? a.x + a.w / 2 : a.x - a.w / 2;
        const bx = b.side === 'left' ? b.x + b.w / 2 : b.x - b.w / 2;
        const midX = (ax + bx) / 2;
        const midY = (a.y + b.y) / 2 - 42;
        arcs.push({
          id: `chain-${a.node.id}-${b.node.id}`,
          d: `M ${ax} ${a.y} Q ${midX} ${midY}, ${bx} ${b.y}`,
          color: activeChain.color,
          dashed: false,
        });
      }
      return arcs;
    }

    const sel = layout.leafMap.get(selectedNodeId);
    if (!sel) return arcs;
    const selInnerX = sel.side === 'left' ? sel.x + sel.w / 2 : sel.x - sel.w / 2;

    prereqIds.forEach((pid) => {
      const src = layout.leafMap.get(pid);
      if (!src) return;
      const sx = src.side === 'left' ? src.x + src.w / 2 : src.x - src.w / 2;
      const midX = (sx + selInnerX) / 2;
      const midY = (src.y + sel.y) / 2 - 36;
      arcs.push({
        id: `pre-${pid}-${sel.node.id}`,
        d: `M ${sx} ${src.y} Q ${midX} ${midY}, ${selInnerX} ${sel.y}`,
        color: '#fbbf24',
        dashed: true,
      });
    });

    downstreamIds.forEach((did) => {
      const dst = layout.leafMap.get(did);
      if (!dst) return;
      const dx = dst.side === 'left' ? dst.x + dst.w / 2 : dst.x - dst.w / 2;
      const midX = (selInnerX + dx) / 2;
      const midY = (sel.y + dst.y) / 2 + 36;
      arcs.push({
        id: `down-${sel.node.id}-${did}`,
        d: `M ${selInnerX} ${sel.y} Q ${midX} ${midY}, ${dx} ${dst.y}`,
        color: '#34d399',
        dashed: true,
      });
    });

    return arcs;
  }, [activeChain, downstreamIds, layout.leafMap, prereqIds, selectedNodeId]);

  if (nodes.length === 0) {
    return (
      <div className="grid h-[560px] place-items-center rounded-xl border border-dashed border-white/15 bg-[#060a10] p-8 text-center text-sm text-slate-400">
        当前筛选条件下暂无匹配的核心节点，请清空搜索或重置视图。
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      onWheel={handleWheel}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className={cn(
        'relative h-[620px] w-full select-none overflow-hidden rounded-xl border border-cyan-400/20 bg-[#060b12] shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_20px_60px_rgba(0,0,0,0.45)] xl:h-[680px]',
        dragging ? 'cursor-grabbing' : 'cursor-grab',
      )}
      style={{
        backgroundImage:
          'radial-gradient(ellipse 56% 48% at 50% 45%, rgba(34,211,238,0.09), transparent 72%), radial-gradient(circle, rgba(148,163,184,0.16) 1px, transparent 1px)',
        backgroundSize: '100% 100%, 24px 24px',
      }}
      aria-label="80C51 全课程贯穿式交互思维导图画布"
    >
      {/* Top-Left Legend Pill */}
      <div className="pointer-events-none absolute left-3 top-3 z-20 flex flex-wrap items-center gap-2 rounded-lg border border-white/10 bg-[#080f18]/85 px-3 py-1.5 text-[11px] text-slate-300 backdrop-blur-md">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-cyan-300 shadow-[0_0_8px_#22d3ee]" />
          当前选中
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-amber-300" />
          先修基础
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-emerald-300" />
          后续应用
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-rose-400" />
          高频大题
        </span>
        <span className="hidden text-slate-500 sm:inline">· 拖拽平移 / 滚轮缩放 / 点击模块折叠</span>
      </div>

      {/* Top-Right Floating Zoom HUD */}
      <div
        data-canvas-interactive="true"
        className="absolute right-3 top-3 z-20 flex items-center gap-1 rounded-lg border border-white/12 bg-[#080f18]/88 p-1 shadow-xl backdrop-blur-md"
      >
        <button
          type="button"
          onClick={() => zoomBy(0.86)}
          aria-label="缩小导图"
          className="grid h-8 w-8 place-items-center rounded-md text-slate-300 transition hover:bg-white/10 hover:text-white"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <span className="min-w-[44px] text-center font-mono text-[11px] text-cyan-200">
          {Math.round(transform.scale * 100)}%
        </span>
        <button
          type="button"
          onClick={() => zoomBy(1.16)}
          aria-label="放大导图"
          className="grid h-8 w-8 place-items-center rounded-md text-slate-300 transition hover:bg-white/10 hover:text-white"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
        <span className="mx-0.5 h-4 w-px bg-white/10" aria-hidden />
        <button
          type="button"
          onClick={fitToView}
          className="inline-flex h-8 items-center gap-1 rounded-md px-2 text-[11px] font-medium text-slate-200 transition hover:bg-cyan-400/15 hover:text-cyan-100"
        >
          <Maximize2 className="h-3 w-3" />
          全景适配
        </button>
        <button
          type="button"
          onClick={() => {
            onSelectNode('8.4');
            fitToView();
          }}
          aria-label="聚焦第8章核心"
          title="回到默认视角"
          className="grid h-8 w-8 place-items-center rounded-md text-slate-400 transition hover:bg-white/10 hover:text-white"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Main Interactive SVG Canvas */}
      <svg className="h-full w-full" role="img" aria-label="课程核心思维导图拓扑">
        <defs>
          <linearGradient id="cm-root-grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#0f2942" />
            <stop offset="55%" stopColor="#0a1929" />
            <stop offset="100%" stopColor="#12263a" />
          </linearGradient>
          <linearGradient id="cm-root-stroke" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#22d3ee" />
            <stop offset="50%" stopColor="#34d399" />
            <stop offset="100%" stopColor="#fbbf24" />
          </linearGradient>
          <filter id="cm-glow" x="-25%" y="-25%" width="150%" height="150%">
            <feGaussianBlur stdDeviation="4" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        <g transform={`translate(${transform.x}, ${transform.y}) scale(${transform.scale})`}>
          {/* 1. Structural Bezier Branches */}
          {layout.stages.map((s) => {
            const rootAnchorX = s.side === 'right' ? ROOT_W / 2 : -ROOT_W / 2;
            const stageInnerX = s.side === 'right' ? s.x - s.w / 2 : s.x + s.w / 2;
            const stageOuterX = s.side === 'right' ? s.x + s.w / 2 : s.x - s.w / 2;

            return (
              <g key={`edges-${s.stage.id}`}>
                {/* Root -> Stage */}
                <path
                  d={cubicPath(rootAnchorX, 0, stageInnerX, s.y)}
                  fill="none"
                  stroke={s.stage.color}
                  strokeWidth={2.8}
                  strokeOpacity={0.72}
                />
                {s.modules.map((m) => {
                  const modInnerX = m.side === 'right' ? m.x - m.w / 2 : m.x + m.w / 2;
                  const modOuterX = m.side === 'right' ? m.x + m.w / 2 : m.x - m.w / 2;
                  return (
                    <g key={`edges-${m.mod.id}`}>
                      {/* Stage -> Module */}
                      <path
                        d={cubicPath(stageOuterX, s.y, modInnerX, m.y)}
                        fill="none"
                        stroke={s.stage.color}
                        strokeWidth={1.9}
                        strokeOpacity={0.55}
                      />
                      {/* Module -> Leaf */}
                      {m.leaves.map((l) => {
                        const leafInnerX = l.side === 'right' ? l.x - l.w / 2 : l.x + l.w / 2;
                        const highlighted =
                          l.node.id === selectedNodeId ||
                          prereqIds.has(l.node.id) ||
                          downstreamIds.has(l.node.id) ||
                          Boolean(chainSet?.has(l.node.id));
                        return (
                          <path
                            key={`edge-${m.mod.id}-${l.node.id}`}
                            d={cubicPath(modOuterX, m.y, leafInnerX, l.y)}
                            fill="none"
                            stroke={
                              l.node.id === selectedNodeId
                                ? '#22d3ee'
                                : prereqIds.has(l.node.id)
                                  ? '#fbbf24'
                                  : downstreamIds.has(l.node.id)
                                    ? '#34d399'
                                    : s.stage.color
                            }
                            strokeWidth={highlighted ? 2.2 : 1.25}
                            strokeOpacity={highlighted ? 0.92 : chainSet ? 0.16 : 0.42}
                          />
                        );
                      })}
                    </g>
                  );
                })}
              </g>
            );
          })}

          {/* 2. Prerequisite / Downstream / Cross-Chapter Chain Arcs */}
          {relationArcs.map((arc) => (
            <path
              key={arc.id}
              d={arc.d}
              fill="none"
              stroke={arc.color}
              strokeWidth={arc.dashed ? 2 : 2.6}
              strokeDasharray={arc.dashed ? '6 5' : undefined}
              strokeOpacity={0.85}
              filter="url(#cm-glow)"
            />
          ))}

          {/* 3. Center Root Emblem */}
          <g>
            <rect
              x={-ROOT_W / 2 - 5}
              y={-ROOT_H / 2 - 5}
              width={ROOT_W + 10}
              height={ROOT_H + 10}
              rx={18}
              fill="none"
              stroke="url(#cm-root-stroke)"
              strokeWidth={1}
              strokeOpacity={0.38}
            />
            <rect
              x={-ROOT_W / 2}
              y={-ROOT_H / 2}
              width={ROOT_W}
              height={ROOT_H}
              rx={14}
              fill="url(#cm-root-grad)"
              stroke="url(#cm-root-stroke)"
              strokeWidth={2}
            />
            <text
              x={0}
              y={-15}
              textAnchor="middle"
              fill="#67e8f9"
              fontSize={10.5}
              fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
              letterSpacing="1.2"
            >
              80C51 · 核心主干
            </text>
            <text
              x={0}
              y={7}
              textAnchor="middle"
              fill="#f8fafc"
              fontSize={16}
              fontWeight={700}
            >
              全课程贯穿式导图
            </text>
            <text
              x={0}
              y={27}
              textAnchor="middle"
              fill="#cbd5e1"
              fontSize={11.5}
              fontWeight={600}
            >
              芯 → 语 → 时 → 通 → 控
            </text>
          </g>

          {/* 4. Stage, Module, and Leaf Nodes */}
          {layout.stages.map((s) => (
            <g key={`stage-${s.stage.id}`}>
              {/* Stage Pill */}
              <g transform={`translate(${s.x - s.w / 2}, ${s.y - s.h / 2})`}>
                <rect
                  width={s.w}
                  height={s.h}
                  rx={12}
                  fill="#0b1320"
                  stroke={s.stage.color}
                  strokeWidth={1.8}
                />
                <rect
                  x={6}
                  y={9}
                  width={26}
                  height={s.h - 18}
                  rx={7}
                  fill={s.stage.color}
                />
                <text
                  x={19}
                  y={s.h / 2 + 5}
                  textAnchor="middle"
                  fill="#041019"
                  fontSize={13.5}
                  fontWeight={800}
                >
                  {s.stage.shortTag}
                </text>
                <text
                  x={40}
                  y={22}
                  fill="#f8fafc"
                  fontSize={12.5}
                  fontWeight={700}
                >
                  {truncateLabel(s.stage.title.replace(/^阶段[一二三四五]\s*·\s*/, ''), 8)}
                </text>
                <text
                  x={40}
                  y={39}
                  fill="#94a3b8"
                  fontSize={10}
                  fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                >
                  {s.stage.id} · {s.modules.reduce((acc, m) => acc + m.totalCount, 0)} 核心点
                </text>
              </g>

              {/* Module Cards */}
              {s.modules.map((m) => (
                <g key={`mod-${m.mod.id}`}>
                  <g
                    data-canvas-interactive="true"
                    transform={`translate(${m.x - m.w / 2}, ${m.y - m.h / 2})`}
                    onClick={() => onToggleModule(m.mod.id)}
                    className="cursor-pointer"
                  >
                    <rect
                      width={m.w}
                      height={m.h}
                      rx={10}
                      fill="#0e1726"
                      stroke={s.stage.color}
                      strokeOpacity={0.52}
                      strokeWidth={1.25}
                    />
                    <rect
                      x={0}
                      y={8}
                      width={3.5}
                      height={m.h - 16}
                      rx={2}
                      fill={s.stage.color}
                    />
                    <text
                      x={12}
                      y={19}
                      fill="#f1f5f9"
                      fontSize={11.5}
                      fontWeight={650}
                    >
                      {truncateLabel(m.mod.title, 15)}
                    </text>
                    <text
                      x={12}
                      y={35}
                      fill="#94a3b8"
                      fontSize={10}
                      fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                    >
                      {truncateLabel(m.mod.chapterRef, 12)} · {m.totalCount}点 {m.collapsed ? '[展开]' : '[收起]'}
                    </text>
                  </g>

                  {/* Leaf Core Nodes */}
                  {m.leaves.map((l) => {
                    const isSelected = l.node.id === selectedNodeId;
                    const isPre = prereqIds.has(l.node.id);
                    const isDown = downstreamIds.has(l.node.id);
                    const inChain = chainSet ? chainSet.has(l.node.id) : true;
                    const isHigh = l.node.examPriority === '高频大题';
                    const isDim = (chainSet && !inChain && !isSelected) || !visibleNodeSet.has(l.node.id);

                    const borderColor = isSelected
                      ? '#22d3ee'
                      : isPre
                        ? '#fbbf24'
                        : isDown
                          ? '#34d399'
                          : s.stage.color;
                    const fillColor = isSelected
                      ? '#102d42'
                      : isPre
                        ? '#231b0e'
                        : isDown
                          ? '#0c241d'
                          : '#0b121e';

                    return (
                      <g
                        key={`leaf-${l.node.id}`}
                        data-canvas-interactive="true"
                        data-mindmap-svg-node={l.node.id}
                        transform={`translate(${l.x - l.w / 2}, ${l.y - l.h / 2})`}
                        onClick={() => onSelectNode(l.node.id)}
                        opacity={isDim ? 0.25 : 1}
                        className="cursor-pointer"
                      >
                        {isSelected && (
                          <rect
                            x={-3}
                            y={-3}
                            width={l.w + 6}
                            height={l.h + 6}
                            rx={11}
                            fill="none"
                            stroke="#22d3ee"
                            strokeWidth={1.5}
                            strokeOpacity={0.55}
                            filter="url(#cm-glow)"
                          />
                        )}
                        <rect
                          width={l.w}
                          height={l.h}
                          rx={9}
                          fill={fillColor}
                          stroke={borderColor}
                          strokeWidth={isSelected ? 2 : isPre || isDown ? 1.5 : 1}
                          strokeOpacity={isSelected || isPre || isDown ? 0.95 : 0.45}
                        />
                        {/* Code Pill */}
                        <rect
                          x={7}
                          y={9}
                          width={34}
                          height={20}
                          rx={5}
                          fill={isSelected ? '#22d3ee' : s.stage.color}
                          fillOpacity={isSelected ? 0.95 : 0.22}
                        />
                        <text
                          x={24}
                          y={22.5}
                          textAnchor="middle"
                          fill={isSelected ? '#04131c' : '#e2e8f0'}
                          fontSize={10}
                          fontWeight={700}
                          fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                        >
                          {l.node.id}
                        </text>
                        {/* Title */}
                        <text
                          x={48}
                          y={23}
                          fill={isSelected ? '#ffffff' : '#e2e8f0'}
                          fontSize={11.5}
                          fontWeight={isSelected ? 700 : 500}
                        >
                          {truncateLabel(l.node.title, isHigh ? 11 : 13)}
                        </text>
                        {/* High Exam Badge */}
                        {isHigh && (
                          <g transform={`translate(${l.w - 38}, 10)`}>
                            <rect
                              width={31}
                              height={18}
                              rx={4}
                              fill="rgba(244,63,94,0.22)"
                              stroke="rgba(251,113,133,0.55)"
                              strokeWidth={0.8}
                            />
                            <text
                              x={15.5}
                              y={12.5}
                              textAnchor="middle"
                              fill="#fecdd3"
                              fontSize={9}
                              fontWeight={700}
                            >
                              大题
                            </text>
                          </g>
                        )}
                      </g>
                    );
                  })}
                </g>
              ))}
            </g>
          ))}
        </g>
      </svg>
    </div>
  );
}
