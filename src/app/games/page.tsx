'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { ExternalLink, Gamepad2, Maximize2, Minimize2, Sparkles, Star, Trophy } from 'lucide-react';
import { GAME_CATEGORY_META, GAMES_CATALOG, type GameCategory, type GameEntry } from '@/lib/games-catalog';
import { gameScope, visibilityFor, type CourseCode } from '@/lib/course-scope';
import { cn } from '@/lib/utils';

type ProgressRecord = {
  bestScore: number;
  bestStars: number;
  attempts: number;
  lastPlayedAt: string;
};

const SERIES_BADGE: Readonly<Record<GameCategory, string>> = {
  wiring: 'border-cyan-400/40 bg-cyan-400/15 text-cyan-200',
  hardware: 'border-sky-400/40 bg-sky-400/15 text-sky-200',
  minesweeper: 'border-amber-400/40 bg-amber-400/15 text-amber-200',
  ignition: 'border-emerald-400/40 bg-emerald-400/15 text-emerald-200',
  match: 'border-fuchsia-400/40 bg-fuchsia-400/15 text-fuchsia-200',
};

export default function GamesHubPage(): React.JSX.Element {
  const [filter, setFilter] = useState<'all' | GameCategory>('all');
  const [courseCode, setCourseCode] = useState<CourseCode | null>(null);
  useEffect(() => {
    let active = true;
    void fetch('/api/course-scope', { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        const code = json?.data?.courseCode;
        if (active && (code === '0872' || code === '3084')) setCourseCode(code);
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);
  // 课程视角：另一门课大纲外的闯关实验对本课程学生隔离。
  const visibleGames = useMemo(
    () => GAMES_CATALOG.filter((g) => visibilityFor(gameScope(g.slug), courseCode) !== 'other-course'),
    [courseCode],
  );
  const [activeSlug, setActiveSlug] = useState<string>(GAMES_CATALOG[0]!.slug);
  const [progress, setProgress] = useState<Record<string, ProgressRecord>>({});
  const [isFullscreen, setIsFullscreen] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);

  const fetchProgress = useCallback(async () => {
    try {
      const res = await fetch('/api/games/progress', { credentials: 'include' });
      if (!res.ok) return;
      const data = (await res.json()) as { progress?: Record<string, ProgressRecord> } | null;
      if (data?.progress) {
        setProgress(data.progress);
      }
    } catch {
      // 未登录或离线场景静默降级
    }
  }, []);

  useEffect(() => {
    const paramSlug = new URLSearchParams(window.location.search).get('game');
    if (paramSlug) {
      const matched = visibleGames.find((g) => g.slug === paramSlug);
      if (matched) {
        setActiveSlug(matched.slug);
      }
    }
  }, [visibleGames]);

  useEffect(() => {
    void fetchProgress();
  }, [fetchProgress]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      const payload = event.data as { type?: unknown } | null;
      if (payload?.type === 'edu-game:attempt') {
        void fetchProgress();
      }
    };
    const onFocus = () => {
      void fetchProgress();
    };
    window.addEventListener('message', onMessage);
    window.addEventListener('focus', onFocus);
    return () => {
      window.removeEventListener('message', onMessage);
      window.removeEventListener('focus', onFocus);
    };
  }, [fetchProgress]);

  const handleSelectGame = useCallback((slug: string) => {
    setActiveSlug(slug);
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('game', slug);
      window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
    } catch {
      // ignore invalid URL errors
    }
  }, []);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(document.fullscreenElement === stageRef.current);
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const filteredGames = useMemo(
    () => (filter === 'all' ? visibleGames : visibleGames.filter((g) => g.category === filter)),
    [filter, visibleGames],
  );

  const activeGame: GameEntry = useMemo(
    () => visibleGames.find((g) => g.slug === activeSlug) ?? visibleGames[0] ?? GAMES_CATALOG[0]!,
    [activeSlug, visibleGames],
  );

  const stats = useMemo(() => {
    let clearedGames = 0;
    let totalStars = 0;
    for (const g of visibleGames) {
      const rec = progress[g.slug];
      if (rec && rec.bestStars > 0) clearedGames += 1;
      if (rec) totalStars += rec.bestStars;
    }
    return {
      totalGames: visibleGames.length,
      clearedGames,
      totalStars,
      maxStars: visibleGames.length * 3,
    };
  }, [progress, visibleGames]);

  const toggleFullscreen = () => {
    const el = stageRef.current;
    if (!el) return;
    if (document.fullscreenElement === el) {
      void document.exitFullscreen();
    } else if (el.requestFullscreen) {
      void el.requestFullscreen();
    }
  };

  return (
    <div className="-m-4 min-h-[calc(100vh-3.5rem)] overflow-auto bg-[#070a0d] text-slate-100 sm:-m-6">
      {/* Unified Header */}
      <section className="border-b border-white/[0.07] bg-[#0c1117]/95 px-4 py-5 backdrop-blur-xl md:px-6">
        <div className="mx-auto flex max-w-7xl flex-col gap-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 rounded-md border border-cyan-400/30 bg-cyan-400/10 px-3 py-1 text-xs font-semibold text-cyan-200">
                <Gamepad2 className="h-3.5 w-3.5" aria-hidden="true" />
                芯闯关 · 80C51 趣味游戏馆
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-50 sm:text-3xl">
                用电路连线、故障排雷与拨码闯关，练透微控制器核心考点
              </h1>
              <p className="max-w-3xl text-sm leading-6 text-slate-300">
                结合芯片引脚、电路原理图与寄存器工作过程，在连线、排障与拨码实战中掌握核心考点，通关成绩与星级自动记录到个人学习档案。
              </p>
            </div>

            <div className="grid shrink-0 grid-cols-3 gap-2.5 sm:gap-3">
              <div className="rounded-xl border border-white/[0.08] bg-white/[0.035] px-4 py-3 text-center">
                <div className="font-mono text-xl font-bold text-cyan-300">{stats.totalGames}</div>
                <div className="mt-0.5 text-xs text-slate-400">闯关项目</div>
              </div>
              <div className="rounded-xl border border-white/[0.08] bg-white/[0.035] px-4 py-3 text-center">
                <div className="font-mono text-xl font-bold text-emerald-300">
                  {stats.clearedGames}/{stats.totalGames}
                </div>
                <div className="mt-0.5 text-xs text-slate-400">已通关项目</div>
              </div>
              <div className="rounded-xl border border-white/[0.08] bg-white/[0.035] px-4 py-3 text-center">
                <div className="font-mono text-xl font-bold text-amber-300">
                  ★ {stats.totalStars}/{stats.maxStars}
                </div>
                <div className="mt-0.5 text-xs text-slate-400">累计星级</div>
              </div>
            </div>
          </div>

          {/* Category Filter Pills */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] pt-4">
            <div className="flex flex-wrap gap-2" role="group" aria-label="游戏分类筛选">
              {(['all', 'wiring', 'hardware', 'minesweeper', 'ignition', 'match'] as const).map((cat) => {
                const active = filter === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setFilter(cat)}
                    className={cn(
                      'min-h-10 rounded-full border px-4 py-1.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300/60',
                      active
                        ? 'border-cyan-400/60 bg-cyan-400/18 text-cyan-100'
                        : 'border-white/[0.1] bg-white/[0.03] text-slate-300 hover:border-cyan-400/35 hover:text-white',
                    )}
                  >
                    {GAME_CATEGORY_META[cat].label}
                  </button>
                );
              })}
            </div>

            <Link
              href="/lesson-notes"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-white/[0.1] bg-white/[0.04] px-3.5 py-2 text-xs font-semibold text-cyan-200 transition hover:border-cyan-400/45 hover:text-cyan-100"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              前往讲解笔记
            </Link>
          </div>
        </div>
      </section>

      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-5 md:px-6">
        {/* Game Cards Grid */}
        <section aria-label="趣味闯关项目列表" className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredGames.map((game) => {
            const isSelected = game.slug === activeGame.slug;
            const rec = progress[game.slug];
            const bestStars = rec?.bestStars ?? 0;
            return (
              <button
                key={game.slug}
                type="button"
                onClick={() => handleSelectGame(game.slug)}
                className={cn(
                  'group flex flex-col justify-between gap-3 rounded-xl border p-4 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300/70',
                  isSelected
                    ? 'border-cyan-400 bg-[#132442] shadow-[0_0_24px_rgba(14,165,233,0.22)]'
                    : 'border-[#233554] bg-[#0f1b30] hover:border-cyan-400/50 hover:bg-[#13223b]',
                )}
              >
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={cn('rounded-md border px-2 py-0.5 text-[11px] font-bold', SERIES_BADGE[game.category])}>
                        {game.series} · {game.categoryLabel}
                      </span>
                      <span className="rounded-md border border-white/[0.1] bg-[#09111f] px-2 py-0.5 text-[11px] font-medium text-slate-300">
                        {game.chapterLabel}
                      </span>
                      {game.isNew && (
                        <span className="rounded-md border border-amber-400/40 bg-amber-400/15 px-2 py-0.5 text-[11px] font-bold text-amber-200">
                          NEW
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-0.5 text-sm" aria-label={`最佳星级 ${bestStars} 星`}>
                      {[1, 2, 3].map((n) => (
                        <Star
                          key={n}
                          className={cn(
                            'h-3.5 w-3.5',
                            n <= bestStars ? 'fill-amber-400 text-amber-400' : 'text-slate-600',
                          )}
                        />
                      ))}
                    </div>
                  </div>

                  <div>
                    <h2 className="text-base font-bold text-slate-50 group-hover:text-cyan-200">{game.title}</h2>
                    <p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-300">{game.tagline}</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] pt-3">
                  <div className="flex flex-wrap gap-1.5">
                    {game.skills.map((sk) => (
                      <span
                        key={sk}
                        className="rounded border border-[#233554] bg-[#09111f] px-2 py-0.5 text-[11px] text-slate-300"
                      >
                        {sk}
                      </span>
                    ))}
                  </div>
                  <span className="font-mono text-xs font-semibold text-cyan-300">
                    {rec ? `最高 ${rec.bestScore} 分 · ${game.levelsLabel}` : game.levelsLabel}
                  </span>
                </div>
              </button>
            );
          })}
        </section>

        {/* Active Game Stage */}
        <section
          ref={stageRef}
          aria-label="闯关运行舞台"
          className="flex flex-col overflow-hidden rounded-2xl border border-[#233554] bg-[#0c1628] shadow-2xl"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#233554] bg-[#0f1b30] px-4 py-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <Trophy className="h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
              <span className="truncate text-sm font-bold text-slate-50">
                {activeGame.series} · {activeGame.title}
              </span>
              <span className="hidden rounded border border-[#233554] bg-[#09111f] px-2 py-0.5 text-xs text-slate-300 sm:inline-block">
                {activeGame.chapterLabel}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={`/knowledge-graph?chapter=${activeGame.chapterId}&node=${encodeURIComponent(activeGame.pointId)}`}
                className="inline-flex min-h-10 items-center rounded-lg border border-[#233554] bg-[#0a1322] px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-cyan-400/50 hover:text-cyan-100"
              >
                回查知识点 {activeGame.pointId}
              </Link>
              <button
                type="button"
                onClick={toggleFullscreen}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-[#233554] bg-[#162540] px-3 py-1.5 text-xs font-semibold text-slate-100 transition hover:border-cyan-400/60"
              >
                {isFullscreen ? (
                  <>
                    <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
                    退出全屏
                  </>
                ) : (
                  <>
                    <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                    沉浸全屏
                  </>
                )}
              </button>
              <a
                href={activeGame.coursewarePath}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-cyan-400/45 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/25"
              >
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                新标签独立游玩
              </a>
            </div>
          </div>

          <iframe
            key={activeGame.slug}
            src={activeGame.coursewarePath}
            title={`${activeGame.series} · ${activeGame.title}`}
            className={cn('block w-full border-0 bg-[#09111f]', isFullscreen ? 'h-[calc(100vh-58px)]' : 'h-[78vh] min-h-[620px]')}
          />
        </section>
      </div>
    </div>
  );
}
