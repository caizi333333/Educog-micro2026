'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Download,
  Filter,
  GitBranch,
  Globe,
  Monitor,
  Network,
  RotateCcw,
  Search,
  ShieldCheck,
  Star,
  X,
  Zap,
} from 'lucide-react';
import {
  CORE_MINDMAP_MODULES,
  CORE_MINDMAP_NODES,
  CORE_MINDMAP_NODE_BY_ID,
  CORE_MINDMAP_STAGES,
  CROSS_CHAPTER_CHAINS,
  coreMindmapStats,
  filterNodesByTrack,
  getDownstreamNodeIds,
  type CoreMindmapNode,
  type CourseTrackTag,
} from '@/lib/core-mindmap';
import { CoreMindmapCanvas } from '@/components/knowledge-graph/CoreMindmapCanvas';
import { cn } from '@/lib/utils';

type TrackFilter = 'all' | '0872' | '3084';
type DimensionFocus = 'all' | 'key' | 'difficulty' | 'exam' | 'ideology';

interface CoreCourseMindmapViewProps {
  /** Optional externally controlled search query (e.g., when embedded in HyperKnowledgeGraphPage) */
  query?: string;
  onQueryChange?: (next: string) => void;
  /** True when rendered inside the Knowledge Graph workbench tab */
  embedded?: boolean;
  /** Optional jump callback into the full 270-node knowledge graph */
  onOpenFullGraphNode?: (nodeId: string) => void;
}

const TRACK_OPTIONS: Array<{ id: TrackFilter; label: string; sub: string; count: number }> = [
  { id: 'all', label: '双轨全览', sub: '0872 + 3084', count: coreMindmapStats.nodeCount },
  { id: '0872', label: '0872 智工', sub: '48学时 · 4实验', count: coreMindmapStats.track0872Count },
  { id: '3084', label: '3084 机电', sub: '64学时 · 8实验', count: coreMindmapStats.track3084Count },
];

const DIMENSION_OPTIONS: Array<{ id: DimensionFocus; label: string; accent: string }> = [
  { id: 'all', label: '四维全览', accent: 'border-cyan-300/40 bg-cyan-300/12 text-cyan-100' },
  { id: 'key', label: '核心重点', accent: 'border-sky-300/45 bg-sky-400/15 text-sky-100' },
  { id: 'difficulty', label: '难点破冰', accent: 'border-amber-300/45 bg-amber-400/15 text-amber-100' },
  { id: 'exam', label: '期末考点', accent: 'border-rose-300/45 bg-rose-400/15 text-rose-100' },
  { id: 'ideology', label: '思政育人', accent: 'border-emerald-300/45 bg-emerald-400/15 text-emerald-100' },
];

function trackBadgeMeta(track: CourseTrackTag): { label: string; className: string } | null {
  if (track === '0872') {
    return {
      label: '0872重点',
      className: 'border-violet-300/35 bg-violet-400/15 text-violet-200',
    };
  }
  if (track === '3084') {
    return {
      label: '3084加厚',
      className: 'border-emerald-300/35 bg-emerald-400/15 text-emerald-200',
    };
  }
  return null;
}

function renderInlineMarkdown(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code key={idx} className="rounded bg-white/10 px-1 py-0.5 font-mono text-[11px] text-cyan-200">
          {part.slice(1, -1)}
        </code>
      );
    }
    return part;
  });
}

function priorityBadgeClass(priority: CoreMindmapNode['examPriority']): string {
  if (priority === '高频大题') return 'border-rose-400/45 bg-rose-500/15 text-rose-200';
  if (priority === '核心必考') return 'border-sky-400/40 bg-sky-500/15 text-sky-200';
  if (priority === '拓展') return 'border-amber-400/40 bg-amber-500/15 text-amber-200';
  return 'border-slate-400/30 bg-slate-500/15 text-slate-200';
}

function linkKindBadge(kind: CoreMindmapNode['platformLinks'][number]['kind']): string {
  switch (kind) {
    case 'notes':
      return '讲解笔记';
    case 'quiz':
      return '在线测评';
    case 'subjective':
      return '大题特训';
    case 'simulation':
      return '硬件仿真';
    default:
      return '图谱定位';
  }
}

function getNodePreviewText(node: CoreMindmapNode, focus: DimensionFocus): string {
  if (focus === 'key') return node.keyPoints[0] || node.tagline;
  if (focus === 'difficulty') return node.difficulties[0] || node.tagline;
  if (focus === 'exam') return node.examScoreHint;
  if (focus === 'ideology') return `${node.ideology.dimension} · ${node.ideology.theme}`;
  return node.tagline;
}

export function CoreCourseMindmapView({
  query: controlledQuery,
  onQueryChange,
  embedded = false,
  onOpenFullGraphNode,
}: CoreCourseMindmapViewProps) {
  const [internalQuery, setInternalQuery] = useState('');
  const [track, setTrack] = useState<TrackFilter>('all');
  const [focus, setFocus] = useState<DimensionFocus>('all');
  const [highExamOnly, setHighExamOnly] = useState(false);
  const [activeStageId, setActiveStageId] = useState<string | 'all'>('all');
  const [activeChainId, setActiveChainId] = useState<string | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string>('8.4');
  const [collapsedModules, setCollapsedModules] = useState<Record<string, boolean>>({});
  const [displayMode, setDisplayMode] = useState<'canvas' | 'cards'>('canvas');

  const query = controlledQuery !== undefined ? controlledQuery : internalQuery;
  const setQuery = onQueryChange ?? setInternalQuery;

  const activeChain = useMemo(
    () => CROSS_CHAPTER_CHAINS.find((c) => c.id === activeChainId) ?? null,
    [activeChainId],
  );

  const trackNodes = useMemo(() => filterNodesByTrack(track), [track]);
  const trackNodeIdSet = useMemo(() => new Set(trackNodes.map((n) => n.id)), [trackNodes]);

  const filteredNodes = useMemo(() => {
    const q = query.trim().toLowerCase();
    return trackNodes.filter((node) => {
      if (activeStageId !== 'all' && node.stageId !== activeStageId) return false;
      if (highExamOnly && node.examPriority !== '高频大题') return false;
      if (!q) return true;
      const hay = [
        node.id,
        node.title,
        node.tagline,
        node.chapterLabel,
        node.examScoreHint,
        node.ideology.theme,
        node.ideology.caseTitle,
        node.ideology.dimension,
        ...node.keyPoints,
        ...node.difficulties,
        ...node.examPoints,
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [activeStageId, highExamOnly, query, trackNodes]);

  const filteredNodeIds = useMemo(() => new Set(filteredNodes.map((n) => n.id)), [filteredNodes]);

  const selectedNode: CoreMindmapNode = useMemo(() => {
    const found = CORE_MINDMAP_NODE_BY_ID.get(selectedNodeId);
    if (found && filteredNodeIds.has(found.id)) return found;
    return filteredNodes[0] ?? found ?? CORE_MINDMAP_NODES[0];
  }, [filteredNodeIds, filteredNodes, selectedNodeId]);

  const prereqIds = useMemo(() => new Set(selectedNode.prereqs), [selectedNode]);
  const downstreamIds = useMemo(
    () => new Set(getDownstreamNodeIds(selectedNode.id)),
    [selectedNode.id],
  );
  const chainIdSet = useMemo(
    () => (activeChain ? new Set(activeChain.nodeIds) : null),
    [activeChain],
  );

  const stageGroups = useMemo(() => {
    return CORE_MINDMAP_STAGES.filter((s) => activeStageId === 'all' || s.id === activeStageId).map(
      (stage) => {
        const modules = CORE_MINDMAP_MODULES.filter((m) => m.stageId === stage.id)
          .map((mod) => {
            const nodes = filteredNodes.filter((n) => n.moduleId === mod.id);
            return { module: mod, nodes };
          })
          .filter((entry) => entry.nodes.length > 0);
        const totalInStage = modules.reduce((sum, entry) => sum + entry.nodes.length, 0);
        return { stage, modules, totalInStage };
      },
    ).filter((g) => g.totalInStage > 0);
  }, [activeStageId, filteredNodes]);

  const toggleModuleCollapse = (moduleId: string) => {
    setCollapsedModules((prev) => ({ ...prev, [moduleId]: !prev[moduleId] }));
  };

  const resetAllFilters = () => {
    setTrack('all');
    setFocus('all');
    setHighExamOnly(false);
    setActiveStageId('all');
    setActiveChainId(null);
    setQuery('');
    setCollapsedModules({});
  };

  const selectNodeAndReveal = (nodeId: string) => {
    const target = CORE_MINDMAP_NODE_BY_ID.get(nodeId);
    if (!target) return;
    setSelectedNodeId(nodeId);
    if (collapsedModules[target.moduleId]) {
      setCollapsedModules((prev) => ({ ...prev, [target.moduleId]: false }));
    }
    if (activeStageId !== 'all' && target.stageId !== activeStageId) {
      setActiveStageId('all');
    }
  };

  const selectedStage = CORE_MINDMAP_STAGES.find((s) => s.id === selectedNode.stageId);
  const selectedModule = CORE_MINDMAP_MODULES.find((m) => m.id === selectedNode.moduleId);

  return (
    <div className="space-y-4 text-slate-100">
      {/* Header Banner */}
      <div className="rounded-lg border border-cyan-300/20 bg-gradient-to-br from-slate-900/95 via-slate-900/90 to-cyan-950/40 p-4 shadow-sm">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-cyan-200/90">
              <span className="inline-flex items-center gap-1 rounded border border-cyan-300/30 bg-cyan-400/10 px-2 py-0.5 font-mono">
                <Network className="h-3.5 w-3.5" />
                80C51 纯汇编主线 · SSOT 同步
              </span>
              <span className="rounded border border-emerald-300/25 bg-emerald-400/10 px-2 py-0.5 text-emerald-200">
                桂航“航天品质”三维思政融合
              </span>
              <span className="rounded border border-white/10 bg-white/5 px-2 py-0.5 font-mono text-slate-300">
                5阶段 · 9模块 · {coreMindmapStats.nodeCount}核心节点 · {coreMindmapStats.chainCount}条贯通链
              </span>
            </div>
            <h2 className="text-lg font-bold tracking-tight text-white sm:text-xl">
              80C51 微控制器全课程贯穿式核心知识导图（0872 智工 / 3084 机电）
            </h2>
            <p className="text-xs leading-5 text-slate-300 sm:text-sm">
              聚焦实干高频主干，以“<strong className="text-cyan-200">芯 → 语 → 时 → 通 → 控</strong>”一条工程闭环打通全学期，点击任意节点即刻追踪先修依赖、后续应用及重点·难点·考点·思政四维精讲。
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href="/resources/course/courseware/mindmap/course-core-mindmap.html"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-md border border-cyan-300/35 bg-cyan-400/15 px-3 py-2 text-xs font-semibold text-cyan-100 transition hover:bg-cyan-400/25"
            >
              <Monitor className="h-3.5 w-3.5" />
              全屏投屏导图
            </a>
            <a
              href="/resources/course/courseware/mindmap/course-core-mindmap-a3.pdf"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-md border border-emerald-300/35 bg-emerald-400/15 px-3 py-2 text-xs font-semibold text-emerald-100 transition hover:bg-emerald-400/25"
            >
              <Download className="h-3.5 w-3.5" />
              A3 打印版 PDF
            </a>
            <Link
              href="/lesson-notes?note=u8-exam-pack"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-md border border-amber-300/35 bg-amber-400/15 px-3 py-2 text-xs font-semibold text-amber-100 transition hover:bg-amber-400/25"
            >
              <BookOpen className="h-3.5 w-3.5" />
              第8章演示与测试包
            </Link>
            {!embedded && (
              <Link
                href="/knowledge-graph"
                className="inline-flex min-h-10 items-center gap-1.5 rounded-md border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-slate-200 transition hover:bg-white/10"
              >
                <Globe className="h-3.5 w-3.5" />
                全量图谱工作台
              </Link>
            )}
          </div>
        </div>

        {/* 5-Stage Engineering Spine */}
        <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
          {CORE_MINDMAP_STAGES.map((stage, idx) => {
            const isSelectedStage = activeStageId === stage.id;
            const stageNodeCount = trackNodes.filter((n) => n.stageId === stage.id).length;
            return (
              <button
                key={stage.id}
                type="button"
                onClick={() =>
                  setActiveStageId((prev) => (prev === stage.id ? 'all' : stage.id))
                }
                className={cn(
                  'group relative flex items-start gap-2.5 rounded-md border p-2.5 text-left transition',
                  isSelectedStage
                    ? 'border-cyan-300/60 bg-cyan-400/15 ring-1 ring-cyan-300/40'
                    : 'border-white/10 bg-slate-950/60 hover:border-white/25 hover:bg-slate-900/90',
                )}
              >
                <span
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-md text-sm font-bold text-white shadow-sm"
                  style={{ backgroundColor: stage.color }}
                >
                  {stage.shortTag}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="truncate text-xs font-semibold text-white">
                      {stage.title}
                    </span>
                    <span className="font-mono text-[11px] text-slate-400">{stageNodeCount}</span>
                  </div>
                  <p className="mt-0.5 line-clamp-2 text-[11px] leading-4 text-slate-400">
                    {stage.subtitle}
                  </p>
                </div>
                {idx < CORE_MINDMAP_STAGES.length - 1 && (
                  <ArrowRight
                    className="pointer-events-none hidden h-3.5 w-3.5 shrink-0 self-center text-slate-500 lg:block"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Filter & Cross-Chapter Chain Control Bar */}
      <div className="space-y-3 rounded-xl border border-white/10 bg-[#0a1019]/90 p-3 shadow-lg backdrop-blur-md">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          {/* Display Mode + Dual Track Switcher */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-cyan-400/25 bg-[#060b12] p-0.5" role="group" aria-label="核心导图展示方式">
              <button
                type="button"
                onClick={() => setDisplayMode('canvas')}
                className={cn(
                  'inline-flex min-h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-semibold transition',
                  displayMode === 'canvas'
                    ? 'bg-cyan-400/20 text-cyan-100 shadow-[inset_0_0_0_1px_rgba(34,211,238,0.45)]'
                    : 'text-slate-400 hover:text-slate-100',
                )}
              >
                <Network className="h-3.5 w-3.5" />
                思维导图画布
              </button>
              <button
                type="button"
                onClick={() => setDisplayMode('cards')}
                className={cn(
                  'inline-flex min-h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-semibold transition',
                  displayMode === 'cards'
                    ? 'bg-cyan-400/20 text-cyan-100 shadow-[inset_0_0_0_1px_rgba(34,211,238,0.45)]'
                    : 'text-slate-400 hover:text-slate-100',
                )}
              >
                <BookOpen className="h-3.5 w-3.5" />
                阶段巡讲卡片
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="课程轨道筛选">
              {TRACK_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTrack(opt.id)}
                  className={cn(
                    'inline-flex min-h-9 items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition',
                    track === opt.id
                      ? 'border-cyan-300/50 bg-cyan-400/15 text-cyan-100'
                      : 'border-white/10 bg-slate-950/50 text-slate-300 hover:bg-white/10',
                  )}
                >
                  <span>{opt.label}</span>
                  <span className="hidden text-[11px] text-slate-400 sm:inline">({opt.sub})</span>
                  <span className="rounded bg-white/10 px-1 font-mono text-[10px]">{opt.count}</span>
                </button>
              ))}
            </div>
          </div>

          {/* 4-Dimension Focus Toggle */}
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="四维聚焦模式">
            {DIMENSION_OPTIONS.map((dim) => (
              <button
                key={dim.id}
                type="button"
                onClick={() => setFocus(dim.id)}
                className={cn(
                  'min-h-9 rounded-md border px-2.5 py-1 text-xs font-medium transition',
                  focus === dim.id
                    ? dim.accent
                    : 'border-white/10 bg-slate-950/50 text-slate-300 hover:bg-white/10',
                )}
              >
                {dim.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setHighExamOnly((v) => !v)}
              className={cn(
                'inline-flex min-h-9 items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium transition',
                highExamOnly
                  ? 'border-rose-400/50 bg-rose-500/20 text-rose-100'
                  : 'border-white/10 bg-slate-950/50 text-slate-300 hover:bg-white/10',
              )}
            >
              <Filter className="h-3.5 w-3.5" />
              仅看高频大题 ({coreMindmapStats.highExamCount})
            </button>
          </div>
        </div>

        {/* Search + 6 Cross-Chapter Chains */}
        <div className="flex flex-col gap-2.5 border-t border-white/10 pt-2.5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-300">
              <GitBranch className="h-3.5 w-3.5 text-cyan-300" />
              跨章贯通主线：
            </span>
            {CROSS_CHAPTER_CHAINS.map((chain) => {
              const active = activeChainId === chain.id;
              return (
                <button
                  key={chain.id}
                  type="button"
                  onClick={() => {
                    const nextId = active ? null : chain.id;
                    setActiveChainId(nextId);
                    if (nextId && chain.nodeIds[0]) {
                      setActiveStageId('all');
                      selectNodeAndReveal(chain.nodeIds[0]);
                    }
                  }}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition',
                    active
                      ? 'border-white/50 bg-white/15 font-semibold text-white'
                      : 'border-white/10 bg-slate-950/60 text-slate-300 hover:border-white/25 hover:text-white',
                  )}
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: chain.color }}
                  />
                  {chain.title}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            {!embedded && (
              <div className="relative w-full sm:w-56">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="搜节点/口诀/芯片/思政..."
                  aria-label="搜索核心知识导图"
                  className="h-9 w-full rounded-md border border-white/15 bg-slate-950/70 pl-8 pr-7 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-300/60 focus:outline-none"
                />
                {query && (
                  <button
                    type="button"
                    aria-label="清除搜索"
                    onClick={() => setQuery('')}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            )}
            <button
              type="button"
              onClick={resetAllFilters}
              className="inline-flex h-9 shrink-0 items-center gap-1 rounded-md border border-white/10 bg-white/5 px-2.5 text-xs text-slate-300 transition hover:bg-white/10 hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              重置视图
            </button>
          </div>
        </div>

        {/* Active Cross-Chapter Chain Path Strip */}
        {activeChain && (
          <div
            className="rounded-md border p-2.5 text-xs"
            style={{
              borderColor: `${activeChain.color}66`,
              backgroundColor: `${activeChain.color}18`,
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-semibold text-white">
                当前贯通链：{activeChain.title}
                <span className="ml-2 font-normal text-slate-200">{activeChain.summary}</span>
              </div>
              <button
                type="button"
                onClick={() => setActiveChainId(null)}
                className="text-slate-300 hover:text-white"
              >
                退出链路高亮
              </button>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {activeChain.nodeIds.map((nid, i) => {
                const n = CORE_MINDMAP_NODE_BY_ID.get(nid);
                if (!n) return null;
                return (
                  <div key={nid} className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => selectNodeAndReveal(nid)}
                      className={cn(
                        'rounded border px-2 py-0.5 text-xs transition',
                        selectedNode.id === nid
                          ? 'border-white bg-white/20 font-semibold text-white'
                          : 'border-white/20 bg-slate-950/60 text-slate-200 hover:border-white/45',
                      )}
                    >
                      <span className="mr-1 font-mono text-cyan-200">{n.id}</span>
                      {n.title.slice(0, 12)}
                    </button>
                    {i < activeChain.nodeIds.length - 1 && (
                      <ArrowRight className="h-3 w-3 text-slate-300" />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Main Split Workspace: Left Interactive SVG Mindmap / Stage Cards + Right Four-Dimension Inspector */}
      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_420px]">
        {/* Left: Visual SVG Mindmap Canvas OR Structured Stage Cards */}
        <div className="min-w-0 space-y-4">
          {displayMode === 'canvas' ? (
            <CoreMindmapCanvas
              nodes={filteredNodes}
              selectedNodeId={selectedNode.id}
              prereqIds={prereqIds}
              downstreamIds={downstreamIds}
              activeChain={activeChain}
              activeStageId={activeStageId}
              collapsedModules={collapsedModules}
              onSelectNode={selectNodeAndReveal}
              onToggleModule={toggleModuleCollapse}
            />
          ) : stageGroups.length === 0 ? (
            <div className="rounded-lg border border-dashed border-white/15 bg-slate-950/40 p-10 text-center text-sm text-slate-400">
              当前筛选条件下暂无匹配的核心节点，请清空搜索或点击“重置视图”。
            </div>
          ) : (
            stageGroups.map(({ stage, modules }) => (
              <section
                key={stage.id}
                className="overflow-hidden rounded-lg border border-white/10 bg-slate-950/65"
                aria-label={stage.title}
              >
                {/* Stage Spine Header */}
                <div
                  className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-3.5 py-2.5"
                  style={{
                    background: `linear-gradient(90deg, ${stage.color}26 0%, rgba(15,23,42,0.75) 65%)`,
                  }}
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className="grid h-7 w-7 shrink-0 place-items-center rounded text-xs font-bold text-white"
                      style={{ backgroundColor: stage.color }}
                    >
                      {stage.shortTag}
                    </span>
                    <div>
                      <h3 className="text-sm font-bold text-white">{stage.title}</h3>
                      <p className="text-[11px] text-slate-300">{stage.engineeringRole}</p>
                    </div>
                  </div>
                  <span className="rounded border border-white/15 bg-black/25 px-2 py-0.5 text-[11px] text-slate-200">
                    {stage.subtitle}
                  </span>
                </div>

                {/* Module Mindmap Branches */}
                <div className="divide-y divide-white/10">
                  {modules.map(({ module: mod, nodes }) => {
                    const isCollapsed = Boolean(collapsedModules[mod.id]);
                    const modTrackBadge = trackBadgeMeta(mod.track);
                    return (
                      <div key={mod.id} className="p-3">
                        <button
                          type="button"
                          onClick={() => toggleModuleCollapse(mod.id)}
                          className="flex w-full items-center justify-between gap-2 rounded-md px-1.5 py-1 text-left transition hover:bg-white/5"
                        >
                          <div className="flex min-w-0 flex-wrap items-center gap-2">
                            {isCollapsed ? (
                              <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
                            ) : (
                              <ChevronDown className="h-4 w-4 shrink-0 text-cyan-300" />
                            )}
                            <span className="text-sm font-semibold text-slate-50">
                              {mod.title}
                            </span>
                            <span className="text-[11px] text-slate-400">{mod.chapterRef}</span>
                            {modTrackBadge && (
                              <span
                                className={cn(
                                  'rounded border px-1.5 py-0.5 text-[10px] font-medium',
                                  modTrackBadge.className,
                                )}
                              >
                                {modTrackBadge.label}
                              </span>
                            )}
                          </div>
                          <span className="shrink-0 font-mono text-xs text-slate-400">
                            {nodes.length} 节点
                          </span>
                        </button>
                        <p className="mt-1 pl-7 text-xs text-slate-400">
                          核心追问：{mod.coreQuestion}
                        </p>

                        {!isCollapsed && (
                          <div className="relative mt-3 ml-3 border-l-2 border-white/15 pl-4">
                            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                              {nodes.map((node) => {
                                const isSelected = selectedNode.id === node.id;
                                const isPrereq = prereqIds.has(node.id);
                                const isDownstream = downstreamIds.has(node.id);
                                const inChain = chainIdSet ? chainIdSet.has(node.id) : true;
                                const nodeTrack = trackBadgeMeta(node.track);

                                return (
                                  <button
                                    key={node.id}
                                    type="button"
                                    onClick={() => setSelectedNodeId(node.id)}
                                    data-mindmap-node={node.id}
                                    className={cn(
                                      'group relative rounded-md border p-3 text-left transition',
                                      isSelected
                                        ? 'border-cyan-300 bg-cyan-400/15 shadow-[0_0_0_1px_rgba(103,232,249,0.45)]'
                                        : isPrereq
                                          ? 'border-amber-300/60 bg-amber-400/10 hover:border-amber-300'
                                          : isDownstream
                                            ? 'border-emerald-300/60 bg-emerald-400/10 hover:border-emerald-300'
                                            : 'border-white/10 bg-slate-900/80 hover:border-cyan-300/40 hover:bg-slate-900',
                                      chainIdSet && !inChain && !isSelected ? 'opacity-35' : 'opacity-100',
                                    )}
                                  >
                                    {/* Mindmap Horizontal Branch Tick */}
                                    <span
                                      className="pointer-events-none absolute -left-[18px] top-5 h-0.5 w-4 bg-white/15"
                                      aria-hidden="true"
                                    />
                                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                                      <div className="flex items-center gap-1.5">
                                        <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[11px] font-bold text-cyan-200">
                                          {node.id}
                                        </span>
                                        <span
                                          className={cn(
                                            'rounded border px-1.5 py-0.5 text-[10px] font-medium',
                                            priorityBadgeClass(node.examPriority),
                                          )}
                                        >
                                          {node.examPriority}
                                        </span>
                                        {nodeTrack && (
                                          <span
                                            className={cn(
                                              'rounded border px-1.5 py-0.5 text-[10px]',
                                              nodeTrack.className,
                                            )}
                                          >
                                            {nodeTrack.label}
                                          </span>
                                        )}
                                      </div>
                                      <div className="flex items-center gap-1">
                                        {isPrereq && (
                                          <span className="rounded bg-amber-400/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-200">
                                            ← 先修
                                          </span>
                                        )}
                                        {isDownstream && (
                                          <span className="rounded bg-emerald-400/20 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-200">
                                            后续 →
                                          </span>
                                        )}
                                        <span className="font-mono text-[10px] text-slate-400">
                                          {node.hours}
                                        </span>
                                      </div>
                                    </div>

                                    <div className="mt-1.5 text-sm font-semibold text-white group-hover:text-cyan-100">
                                      {node.title}
                                    </div>
                                    <p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-300">
                                      {getNodePreviewText(node, focus)}
                                    </p>

                                    <div className="mt-2 flex flex-wrap items-center justify-between gap-1 border-t border-white/10 pt-1.5 text-[11px] text-slate-400">
                                      <span className="truncate">
                                        思政：{node.ideology.dimension} · {node.ideology.theme.split('·')[0].trim()}
                                      </span>
                                      {node.labs.length > 0 && (
                                        <span className="shrink-0 rounded bg-cyan-400/10 px-1.5 py-0.5 font-mono text-[10px] text-cyan-200">
                                          {node.labs.join('/')}
                                        </span>
                                      )}
                                    </div>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            ))
          )}
        </div>

        {/* Right: Sticky Four-Dimension Inspector */}
        <aside
          aria-label="核心节点四维详情"
          className="xl:sticky xl:top-4 xl:max-h-[calc(100dvh-2rem)] xl:overflow-y-auto rounded-lg border border-cyan-300/25 bg-slate-950/90 p-4 shadow-lg"
        >
          {/* Selected Node Header */}
          <div className="border-b border-white/10 pb-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className="rounded px-2 py-0.5 font-mono text-xs font-bold text-white"
                style={{ backgroundColor: selectedStage?.color || '#0284c7' }}
              >
                {selectedNode.id}
              </span>
              <span className="rounded border border-white/15 bg-white/5 px-2 py-0.5 text-[11px] text-slate-200">
                {selectedNode.chapterLabel}
              </span>
              <span
                className={cn(
                  'rounded border px-2 py-0.5 text-[11px] font-medium',
                  priorityBadgeClass(selectedNode.examPriority),
                )}
              >
                {selectedNode.examPriority}
              </span>
            </div>
            <h3 className="mt-2 text-base font-bold text-white">{selectedNode.title}</h3>
            <p className="mt-1 text-xs leading-5 text-cyan-100/90">{renderInlineMarkdown(selectedNode.tagline)}</p>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
              <span>阶段：{selectedStage?.title}</span>
              <span>·</span>
              <span>参考学时：{selectedNode.hours}</span>
              {selectedNode.labs.length > 0 && (
                <>
                  <span>·</span>
                  <span className="text-cyan-200">实验：{selectedNode.labs.join('、')}</span>
                </>
              )}
            </div>
            {selectedModule && (
              <div className="mt-2 rounded bg-white/5 px-2.5 py-1.5 text-[11px] text-slate-300">
                模块追问：{selectedModule.coreQuestion}
              </div>
            )}
          </div>

          {/* Prerequisite & Downstream Interactive Links */}
          <div className="mt-3 grid grid-cols-1 gap-2 border-b border-white/10 pb-3 sm:grid-cols-2">
            <div>
              <div className="text-[11px] font-semibold text-amber-200">← 先修基础</div>
              <div className="mt-1 flex flex-wrap gap-1">
                {selectedNode.prereqs.length === 0 ? (
                  <span className="text-[11px] text-slate-500">课程起点节点</span>
                ) : (
                  selectedNode.prereqs.map((pid) => {
                    const pNode = CORE_MINDMAP_NODE_BY_ID.get(pid);
                    if (!pNode) return null;
                    const outsideTrack = !trackNodeIdSet.has(pid);
                    return (
                      <button
                        key={pid}
                        type="button"
                        onClick={() => selectNodeAndReveal(pid)}
                        className="rounded border border-amber-300/35 bg-amber-400/10 px-1.5 py-0.5 text-[11px] text-amber-100 transition hover:bg-amber-400/20"
                      >
                        {pNode.id} {pNode.title.slice(0, 8)}
                        {outsideTrack ? `(${pNode.track})` : ''}
                      </button>
                    );
                  })
                )}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-semibold text-emerald-200">直接支撑后续 →</div>
              <div className="mt-1 flex flex-wrap gap-1">
                {downstreamIds.size === 0 ? (
                  <span className="text-[11px] text-slate-500">全课程系统闭环终点</span>
                ) : (
                  Array.from(downstreamIds).map((did) => {
                    const dNode = CORE_MINDMAP_NODE_BY_ID.get(did);
                    if (!dNode) return null;
                    return (
                      <button
                        key={did}
                        type="button"
                        onClick={() => selectNodeAndReveal(did)}
                        className="rounded border border-emerald-300/35 bg-emerald-400/10 px-1.5 py-0.5 text-[11px] text-emerald-100 transition hover:bg-emerald-400/20"
                      >
                        {dNode.id} {dNode.title.slice(0, 8)}
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          {/* Four Dimensions Detail Cards */}
          <div className="mt-3 space-y-3">
            {/* 1. Key Points */}
            <div
              className={cn(
                'rounded-md border p-3 transition',
                focus === 'key'
                  ? 'border-sky-300/60 bg-sky-500/15'
                  : 'border-sky-400/20 bg-sky-500/[0.06]',
              )}
            >
              <div className="flex items-center gap-1.5 text-xs font-bold text-sky-200">
                <Star className="h-3.5 w-3.5" />
                核心重点（必须吃透）
              </div>
              <ul className="mt-2 space-y-1.5 text-xs leading-5 text-slate-200">
                {selectedNode.keyPoints.map((pt) => (
                  <li key={pt} className="flex items-start gap-1.5">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-300" />
                    <span>{renderInlineMarkdown(pt)}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* 2. Difficulties */}
            <div
              className={cn(
                'rounded-md border p-3 transition',
                focus === 'difficulty'
                  ? 'border-amber-300/60 bg-amber-500/15'
                  : 'border-amber-400/20 bg-amber-500/[0.06]',
              )}
            >
              <div className="flex items-center gap-1.5 text-xs font-bold text-amber-200">
                <AlertTriangle className="h-3.5 w-3.5" />
                难点破冰与课堂口诀
              </div>
              <ul className="mt-2 space-y-1.5 text-xs leading-5 text-slate-200">
                {selectedNode.difficulties.map((diff) => (
                  <li key={diff} className="flex items-start gap-1.5">
                    <Zap className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
                    <span>{renderInlineMarkdown(diff)}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* 3. Exam Points */}
            <div
              className={cn(
                'rounded-md border p-3 transition',
                focus === 'exam'
                  ? 'border-rose-300/60 bg-rose-500/15'
                  : 'border-rose-400/20 bg-rose-500/[0.06]',
              )}
            >
              <div className="flex items-center justify-between gap-2 text-xs font-bold text-rose-200">
                <span className="inline-flex items-center gap-1.5">
                  <BookOpen className="h-3.5 w-3.5" />
                  期末考点与真题落点
                </span>
                <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-medium text-rose-100">
                  {selectedNode.examScoreHint}
                </span>
              </div>
              <ul className="mt-2 space-y-1.5 text-xs leading-5 text-slate-200">
                {selectedNode.examPoints.map((ex) => (
                  <li key={ex} className="flex items-start gap-1.5">
                    <ArrowRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-300" />
                    <span>{renderInlineMarkdown(ex)}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* 4. Ideological Education */}
            <div
              className={cn(
                'rounded-md border p-3 transition',
                focus === 'ideology'
                  ? 'border-emerald-300/60 bg-emerald-500/15'
                  : 'border-emerald-400/25 bg-emerald-500/[0.07]',
              )}
            >
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-200">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  课程思政 · 桂航“航天品质”育人
                </span>
                <span className="rounded border border-emerald-300/35 bg-emerald-400/15 px-1.5 py-0.5 font-mono text-[10px] text-emerald-100">
                  {selectedNode.ideology.dimension} · {selectedNode.ideology.code}
                </span>
              </div>
              <div className="mt-2 space-y-1.5 text-xs leading-5 text-slate-200">
                <div className="font-semibold text-emerald-100">
                  主题：{selectedNode.ideology.theme}
                </div>
                <div>
                  <span className="text-slate-400">课堂案例：</span>
                  {renderInlineMarkdown(selectedNode.ideology.caseTitle)}
                </div>
                <blockquote className="rounded border-l-2 border-emerald-300 bg-black/25 px-2.5 py-1.5 italic text-emerald-50">
                  “{renderInlineMarkdown(selectedNode.ideology.quote)}”
                </blockquote>
                <div className="text-[11px] text-slate-300">
                  <span className="text-slate-400">育人目标：</span>
                  {renderInlineMarkdown(selectedNode.ideology.outcome)}
                </div>
              </div>
            </div>

            {/* 5. Synced Platform Deep Links */}
            <div className="rounded-md border border-white/10 bg-white/[0.03] p-3">
              <div className="text-xs font-semibold text-slate-200">芯智育才平台同步直达</div>
              <div className="mt-2 flex flex-wrap gap-2">
                {selectedNode.platformLinks.map((lnk) => {
                  const isStaticHtml = lnk.href.startsWith('/resources/');
                  const cls =
                    'inline-flex items-center gap-1.5 rounded-md border border-cyan-300/30 bg-cyan-400/10 px-2.5 py-1.5 text-xs font-medium text-cyan-100 transition hover:bg-cyan-400/20';
                  const inner = (
                    <>
                      <span className="rounded bg-black/30 px-1 py-0.5 text-[10px] text-cyan-200">
                        {linkKindBadge(lnk.kind)}
                      </span>
                      {lnk.label}
                      <ArrowRight className="h-3 w-3" />
                    </>
                  );
                  if (isStaticHtml) {
                    return (
                      <a
                        key={`${lnk.href}-${lnk.label}`}
                        href={lnk.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={cls}
                      >
                        {inner}
                      </a>
                    );
                  }
                  return (
                    <Link key={`${lnk.href}-${lnk.label}`} href={lnk.href} className={cls}>
                      {inner}
                    </Link>
                  );
                })}
                {onOpenFullGraphNode && /^\d+\.\d+$/.test(selectedNode.id) && (
                  <button
                    type="button"
                    onClick={() => onOpenFullGraphNode(selectedNode.id)}
                    className="inline-flex items-center gap-1 rounded-md border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs text-slate-200 transition hover:bg-white/10"
                  >
                    <Network className="h-3.5 w-3.5" />
                    查看全量图谱细节点
                  </button>
                )}
              </div>
              <div className="mt-2.5 border-t border-white/10 pt-2">
                <a
                  href="/resources/course/courseware/mindmap/course-core-mindmap.html"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-[11px] text-slate-400 transition hover:text-cyan-200"
                >
                  <Download className="h-3.5 w-3.5" />
                  下载/离线打开教室投屏版思维导图 HTML（支持无网大屏互动与打印）
                </a>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
