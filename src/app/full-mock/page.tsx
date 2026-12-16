'use client';

/**
 * 期末全真模拟（二期）：真卷结构整卷作答 + 客观自动判分 + 主观翻牌自评。
 *  - 单选 26 题（考点分布即真卷客观分布）自动判分；
 *  - 简答/写指令/综合/作图按真卷大题分档抽题,先动笔、交卷后翻牌对照评分细则自评;
 *  - 报告按真卷权重 30/10/20/30/10 折算百分制,折算规则在报告中明示。
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { cn } from '@/lib/utils';
import type { CourseCode } from '@/lib/course-scope';
import { wiringTaskForSubjectiveOrigId, type WiringGrade } from '@/lib/wiring-exam';
import { WiringCanvas } from '@/components/wiring/wiring-canvas';
import { QuestionCoachPanel } from '@/components/subjective/QuestionCoachPanel';
import { PreAnswerAssistBar } from '@/components/subjective/PreAnswerAssistBar';

type PublicObjective = {
  id: number;
  questionText: string;
  options: string[];
  chapter: number;
};

type PublicSubjective = {
  id: number;
  origId: string;
  type: string;
  chapter: number;
  section: string;
  level: string;
  title: string;
  questionText: string;
  points: number;
};

type Paper = {
  seed: string;
  objective: PublicObjective[];
  subjective: Array<{ section: SectionKey; question: PublicSubjective }>;
  sectionPoints: Record<SectionKey, number>;
};

type SectionKey = 'short-answer' | 'write-instruction' | 'comprehensive' | 'drawing';

type SubmitReceipt = {
  seed: string;
  objective: {
    total: number;
    earned: number;
    scaledScore: number;
    results: Record<string, { correct: boolean; correctAnswer: string; explanation?: string }>;
  };
  subjective: Array<{ section: SectionKey; id: number; points: number; correctAnswer: string; rubric: string }>;
  sectionPoints: Record<SectionKey, number>;
};

const SECTION_META: Array<{ key: SectionKey; label: string; weight: number }> = [
  { key: 'short-answer', label: '二、简答题', weight: 10 },
  { key: 'write-instruction', label: '三、写汇编指令', weight: 20 },
  { key: 'comprehensive', label: '四、综合应用', weight: 30 },
  { key: 'drawing', label: '五、作图题', weight: 10 },
];

const OBJECTIVE_WEIGHT = 30;

function newSeed(): string {
  return `fm-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function scaleScore(earned: number, fullMarks: number, weight: number): number {
  if (fullMarks <= 0) return 0;
  return Math.round((earned / fullMarks) * weight * 10) / 10;
}

export default function FullMockPage(): React.JSX.Element {
  const { user } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const seedParam = searchParams?.get('seed') ?? null;

  const [paper, setPaper] = useState<Paper | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [objectiveAnswers, setObjectiveAnswers] = useState<Record<string, string>>({});
  const [subjectiveAnswers, setSubjectiveAnswers] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<SubmitReceipt | null>(null);
  const [selfScores, setSelfScores] = useState<Record<string, number>>({});
  const [checkedRubrics, setCheckedRubrics] = useState<Record<string, Record<string, boolean>>>({});
  const [revealedSubjective, setRevealedSubjective] = useState<Record<number, boolean>>({});
  const [showWrongOnly, setShowWrongOnly] = useState(true);
  const [activeCourse, setActiveCourse] = useState<CourseCode | null>(null);
  const [wiringGrades, setWiringGrades] = useState<Record<string, WiringGrade>>({});
  const [examSecLeft, setExamSecLeft] = useState(120 * 60);
  const [timerOn, setTimerOn] = useState(true);

  useEffect(() => {
    if (!timerOn || receipt || !paper) return;
    const iv = window.setInterval(() => {
      setExamSecLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(iv);
  }, [timerOn, receipt, paper]);

  const timerText = useMemo(() => {
    const mm = String(Math.floor(examSecLeft / 60)).padStart(2, '0');
    const ss = String(examSecLeft % 60).padStart(2, '0');
    return `${mm}:${ss}`;
  }, [examSecLeft]);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/course-scope', { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { data?: { courseCode?: string | null } } | null) => {
        const code = json?.data?.courseCode;
        if (!cancelled && (code === '3084' || code === '0872')) setActiveCourse(code);
      })
      .catch(() => { /* ignore */ });
    return () => { cancelled = true; };
  }, []);

  // 草稿按种子隔离:换卷互不串答
  const draftKey = useMemo(() => (user && paper ? `fullmock-draft-${user.id}-${paper.seed}` : null), [user, paper]);

  useEffect(() => {
    let cancelled = false;
    setPaper(null);
    setReceipt(null);
    setLoadError(null);
    const params = new URLSearchParams();
    if (seedParam) params.set('seed', seedParam);
    if (activeCourse) params.set('course', activeCourse);
    const qs = params.toString();
    const url = qs ? `/api/quiz/full-mock?${qs}` : '/api/quiz/full-mock';
    fetch(url, { credentials: 'include' })
      .then(async (res) => {
        if (!res.ok) throw new Error((await res.json().catch(() => null))?.error ?? `加载失败(${res.status})`);
        return res.json() as Promise<Paper>;
      })
      .then((data) => {
        if (!cancelled) setPaper(data);
      })
      .catch((err: Error) => {
        if (!cancelled) setLoadError(err.message);
      });
    return () => {
      cancelled = true;
    };
  }, [seedParam, activeCourse]);

  // 恢复草稿
  useEffect(() => {
    if (!draftKey) return;
    try {
      const raw = window.localStorage.getItem(draftKey);
      if (!raw) {
        setObjectiveAnswers({});
        setSubjectiveAnswers({});
        return;
      }
      const parsed = JSON.parse(raw) as { objective?: Record<string, string>; subjective?: Record<string, string> };
      setObjectiveAnswers(parsed.objective ?? {});
      setSubjectiveAnswers(parsed.subjective ?? {});
    } catch {
      setObjectiveAnswers({});
      setSubjectiveAnswers({});
    }
  }, [draftKey]);

  // 保存草稿（提交后冻结,不再写）
  useEffect(() => {
    if (!draftKey || receipt) return;
    if (Object.keys(objectiveAnswers).length === 0 && Object.keys(subjectiveAnswers).length === 0) return;
    try {
      window.localStorage.setItem(draftKey, JSON.stringify({ objective: objectiveAnswers, subjective: subjectiveAnswers }));
    } catch {
      // 存储不可用时静默降级
    }
  }, [draftKey, objectiveAnswers, subjectiveAnswers, receipt]);

  const swapPaper = useCallback(() => {
    const answered = Object.keys(objectiveAnswers).length + Object.keys(subjectiveAnswers).filter((k) => subjectiveAnswers[k]?.trim()).length;
    if (answered > 0 && !receipt) {
      const ok = window.confirm(`本卷已作答 ${answered} 处，换卷后草稿会保留在本卷（可回退续答）。确定换一套新卷吗？`);
      if (!ok) return;
    }
    const params = new URLSearchParams(searchParams?.toString() ?? '');
    params.set('seed', newSeed());
    router.push(`/full-mock?${params.toString()}`);
  }, [objectiveAnswers, subjectiveAnswers, receipt, router, searchParams]);

  const handleSubmit = useCallback(async () => {
    if (!paper || submitting) return;
    const answeredObjective = Object.keys(objectiveAnswers).length;
    if (answeredObjective < paper.objective.length) {
      const ok = window.confirm(`单选还有 ${paper.objective.length - answeredObjective} 题未作答，确定交卷吗？`);
      if (!ok) return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/quiz/full-mock/submit', {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ seed: paper.seed, course: activeCourse, answers: objectiveAnswers }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => null))?.error ?? `交卷失败(${res.status})`);
      const data = (await res.json()) as SubmitReceipt;
      setReceipt(data);
      if (draftKey) {
        try {
          window.localStorage.removeItem(draftKey);
        } catch {
          // ignore
        }
      }
      window.scrollTo({ top: 0 });
    } catch (err) {
      window.alert(err instanceof Error ? err.message : '交卷失败,请重试');
    } finally {
      setSubmitting(false);
    }
  }, [paper, submitting, objectiveAnswers, draftKey]);

  const subjectiveTotal = useMemo(() => {
    if (!receipt) return 0;
    return SECTION_META.reduce((acc, meta) => {
      const items = receipt.subjective.filter((item) => item.section === meta.key);
      const fullMarks = receipt.sectionPoints[meta.key] || items.reduce((a, i) => a + i.points, 0);
      const earned = items.reduce((a, i) => a + (selfScores[String(i.id)] ?? 0), 0);
      return acc + scaleScore(earned, fullMarks, meta.weight);
    }, 0);
  }, [receipt, selfScores]);

  const grandTotal = useMemo(() => {
    if (!receipt) return 0;
    return Math.round((receipt.objective.scaledScore + subjectiveTotal) * 10) / 10;
  }, [receipt, subjectiveTotal]);

  if (loadError) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-16 text-center">
        <p className="text-red-300">{loadError}</p>
        <button type="button" onClick={() => router.refresh()} className="mt-4 rounded-lg border border-white/15 px-4 py-2 text-sm">重试</button>
      </main>
    );
  }

  if (!paper) {
    return <main className="mx-auto max-w-3xl px-4 py-16 text-center text-slate-400">正在按考点分布组卷…</main>;
  }

  // ── 报告视图 ──
  if (receipt) {
    const totalSubjCount = receipt.subjective.length;
    const revealedSubjCount = receipt.subjective.filter((item) => revealedSubjective[item.id] || Boolean(wiringGrades[paper.subjective.find((x) => x.question.id === item.id)?.question.origId ?? ''])).length;
    const pendingSubjCount = Math.max(0, totalSubjCount - revealedSubjCount);
    const revealAllSubjective = (): void => {
      const next: Record<number, boolean> = {};
      for (const item of receipt.subjective) next[item.id] = true;
      setRevealedSubjective(next);
    };

    return (
      <main className="mx-auto max-w-4xl px-4 pb-24 pt-8">
        <header className="rounded-2xl border border-cyan-300/20 bg-cyan-300/[0.06] p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs uppercase tracking-widest text-cyan-200/70">期末全真模拟 · 评分报告</p>
            {pendingSubjCount > 0 ? (
              <span className="rounded-full border border-amber-300/35 bg-amber-300/10 px-2.5 py-0.5 text-xs font-medium text-amber-200">
                ⏳ 暂估总分 · 尚有 {pendingSubjCount} 道主观大题待翻牌自评
              </span>
            ) : (
              <span className="rounded-full border border-emerald-300/35 bg-emerald-300/10 px-2.5 py-0.5 text-xs font-medium text-emerald-200">
                ✅ 全卷核对完成
              </span>
            )}
          </div>
          <div className="mt-2 flex flex-wrap items-end gap-x-6 gap-y-2">
            <div className="text-4xl font-bold text-white">{grandTotal}<span className="text-base font-normal text-slate-400"> / 100</span></div>
            <div className="text-sm text-slate-300">客观单选 {receipt.objective.earned}/{receipt.objective.total}（折算 {receipt.objective.scaledScore}/{OBJECTIVE_WEIGHT}）· 主观自评折算 {subjectiveTotal}/70</div>
          </div>
          <p className="mt-3 text-xs leading-5 text-slate-400">
            折算规则：各分区得分 ÷ 分区卷面满分 × 卷面权重（单选30 / 简答10 / 写指令20 / 综合30 / 作图10）。
            主观题由你对照细颗粒度采分点逐条勾选自评——诚实核对每一分，就能精准锁定考前短板。
          </p>
          <div className="mt-4 flex flex-wrap gap-2.5">
            <a href="#report-subjective" className="rounded-lg bg-cyan-300 px-4 py-2 text-sm font-semibold text-[#001014] hover:bg-cyan-200">
              ↓ 去核对主观大题与采分点
            </a>
            <Link href="/assignments" className="rounded-lg border border-white/15 bg-white/[0.04] px-4 py-2 text-sm text-slate-200 hover:border-cyan-300/40 hover:text-cyan-100">回查平时作业题</Link>
            <Link href="/final-prep" className="rounded-lg border border-white/15 bg-white/[0.04] px-4 py-2 text-sm text-slate-200 hover:border-cyan-300/40 hover:text-cyan-100">回期末直通补短板</Link>
            <button type="button" onClick={swapPaper} className="rounded-lg border border-white/15 bg-white/[0.04] px-4 py-2 text-sm text-slate-200 hover:border-cyan-300/40 hover:text-cyan-100">换一套卷再练</button>
          </div>
          {(() => {
            const wrongByCh = new Map<number, number>();
            for (const q of paper.objective) {
              if (!receipt.objective.results[String(q.id)]?.correct) {
                wrongByCh.set(q.chapter, (wrongByCh.get(q.chapter) ?? 0) + 1);
              }
            }
            const topWeak = [...wrongByCh.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
            const chName = (c: number) =>
              ({
                1: '第1章 绪论数制',
                2: '第2章 80C51结构',
                3: '第3章 指令系统',
                4: '第4章 汇编程序设计',
                5: '第5章 定时器与中断',
                6: '第6章 串行通信',
                8: '第8章 模拟通道(A/D·D/A)',
                9: '第9章 人机接口',
                10: '第10章 电机与外部电路',
              }[c] ?? `第${c}章`);
            if (topWeak.length === 0) {
              return <p className="mt-4 rounded-lg border border-emerald-300/25 bg-emerald-300/[0.08] px-3 py-2 text-xs text-emerald-200">🎯 单选全对！可以直接重点核对下方主观大题与作图连线评分细则。</p>;
            }
            return (
              <div className="mt-4 rounded-xl border border-amber-300/25 bg-amber-300/[0.06] p-3.5">
                <p className="text-xs font-semibold text-amber-200">🎯 本卷丢分 Top 3 章节诊断（优先攻克以下丢分大户）</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {topWeak.map(([ch, cnt]) => (
                    <Link
                      key={ch}
                      href={`/quiz?chapter=${ch}`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300/30 bg-black/25 px-3 py-1.5 text-xs text-amber-100 hover:bg-amber-300/15"
                    >
                      <span>{chName(ch)}（错 {cnt} 题）</span>
                      <span className="text-cyan-300">去刷本章 →</span>
                    </Link>
                  ))}
                </div>
              </div>
            );
          })()}
        </header>

        <section className="mt-8">
          {(() => {
            const wrongCount = paper.objective.filter((q) => !receipt.objective.results[String(q.id)]?.correct).length;
            const visibleObjective = showWrongOnly
              ? paper.objective.map((q, idx) => ({ q, idx })).filter(({ q }) => !receipt.objective.results[String(q.id)]?.correct)
              : paper.objective.map((q, idx) => ({ q, idx }));
            const cleanExplanation = (raw: string): string =>
              raw.replace(/^\s*\[source:[^\]]*\]\s*/i, '').trim();
            return (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-lg font-semibold text-white">
                    一、单选题（自动判分）
                    <span className="ml-2 text-xs font-normal text-slate-400">错 {wrongCount} / 共 {paper.objective.length} 题</span>
                  </h2>
                  <div className="flex items-center gap-1.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setShowWrongOnly(true)}
                      className={cn(
                        'rounded-md border px-2.5 py-1 transition',
                        showWrongOnly
                          ? 'border-red-300/50 bg-red-300/15 text-red-100'
                          : 'border-white/10 bg-white/[0.03] text-slate-400 hover:text-slate-200',
                      )}
                    >
                      只看错题（{wrongCount}）
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowWrongOnly(false)}
                      className={cn(
                        'rounded-md border px-2.5 py-1 transition',
                        !showWrongOnly
                          ? 'border-cyan-300/50 bg-cyan-300/15 text-cyan-100'
                          : 'border-white/10 bg-white/[0.03] text-slate-400 hover:text-slate-200',
                      )}
                    >
                      全部题目（{paper.objective.length}）
                    </button>
                  </div>
                </div>
                <div className="mt-3 space-y-3">
                  {visibleObjective.length === 0 && (
                    <p className="rounded-xl border border-emerald-300/20 bg-emerald-300/[0.05] p-4 text-sm text-emerald-200">
                      🎉 本卷单选题全部答对，无错题！点击上方「全部题目」可回看解析。
                    </p>
                  )}
                  {visibleObjective.map(({ q, idx }) => {
                    const result = receipt.objective.results[String(q.id)];
                    const mine = objectiveAnswers[String(q.id)];
                    const explanation = result?.explanation ? cleanExplanation(result.explanation) : '';
                    return (
                      <div key={q.id} className={cn('rounded-xl border p-4', result?.correct ? 'border-emerald-300/20 bg-emerald-300/[0.04]' : 'border-red-300/25 bg-red-300/[0.05]')}>
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-sm text-slate-200">
                            <span className="mr-2 font-mono text-slate-500">{idx + 1}.</span>
                            {q.questionText}
                          </p>
                          <span className="shrink-0 rounded border border-white/10 bg-black/25 px-2 py-0.5 text-[11px] text-slate-400">
                            第{q.chapter}章
                          </span>
                        </div>
                        <p className="mt-2 text-xs leading-5 text-slate-400">
                          你的作答：<span className={result?.correct ? 'text-emerald-300' : 'text-red-300'}>{mine || '（未答）'}</span>
                          {'　'}正确答案：<span className="text-emerald-300">{result?.correctAnswer}</span>
                        </p>
                        {explanation && <p className="mt-1 text-xs leading-5 text-slate-300">解析：{explanation}</p>}
                      </div>
                    );
                  })}
                </div>
              </>
            );
          })()}
        </section>

        <div id="report-subjective" className="mt-8 flex flex-wrap items-center justify-between gap-2 scroll-mt-16 rounded-xl border border-cyan-300/20 bg-cyan-300/[0.05] px-4 py-3">
          <span className="text-xs font-semibold text-cyan-200">
            📋 主观大题逐题精讲与采分点自评（已翻牌 {revealedSubjCount}/{totalSubjCount} 题）
          </span>
          {pendingSubjCount > 0 && (
            <button
              type="button"
              onClick={revealAllSubjective}
              className="rounded-md border border-cyan-300/40 bg-cyan-300/15 px-3 py-1 text-xs font-semibold text-cyan-100 hover:bg-cyan-300/25"
            >
              ⚡ 一键展开全部大题详解与采分点
            </button>
          )}
        </div>

        {SECTION_META.map((meta) => {
          const items = receipt.subjective.filter((item) => item.section === meta.key);
          if (items.length === 0) return null;
          const fullMarks = receipt.sectionPoints[meta.key] || items.reduce((a, i) => a + i.points, 0);
          const earned = items.reduce((a, i) => a + (selfScores[String(i.id)] ?? 0), 0);
          return (
            <section key={meta.key} className="mt-8">
              <h2 className="text-lg font-semibold text-white">
                {meta.label}
                <span className="ml-3 text-sm font-normal text-slate-400">
                  卷面 {fullMarks} 分档 · 自评 {earned} 分 → 折算 {scaleScore(earned, fullMarks, meta.weight)}/{meta.weight}
                </span>
              </h2>
              <div className="mt-3 space-y-4">
                {items.map((item) => {
                  const q = paper.subjective.find((x) => x.question.id === item.id)?.question;
                  if (!q) return null;
                  const revealed = revealedSubjective[item.id] ?? false;
                  return (
                    <div key={item.id} className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
                      <p className="text-sm font-medium text-slate-100">{q.title}<span className="ml-2 text-xs text-slate-500">（{item.points} 分）</span></p>
                      <p className="mt-1 whitespace-pre-wrap text-xs leading-5 text-slate-400">{q.questionText}</p>
                      {subjectiveAnswers[String(item.id)]?.trim() && (
                        <div className="mt-3 rounded-lg border border-white/[0.08] bg-black/20 p-3">
                          <p className="text-[11px] text-slate-500">你的作答</p>
                          <pre className="mt-1 whitespace-pre-wrap font-code text-xs leading-5 text-slate-300">{subjectiveAnswers[String(item.id)]}</pre>
                        </div>
                      )}
                      {!revealed ? (
                        <button
                          type="button"
                          onClick={() => setRevealedSubjective((prev) => ({ ...prev, [item.id]: true }))}
                          className="mt-3 rounded-lg border border-amber-300/30 bg-amber-300/[0.08] px-3 py-1.5 text-xs text-amber-100 hover:bg-amber-300/[0.15]"
                        >
                          翻牌对照评分细则
                        </button>
                      ) : (
                        <div className="mt-3 space-y-2">
                          <QuestionCoachPanel
                            question={{ id: q.id, origId: q.origId, chapter: q.chapter, title: q.title, questionText: q.questionText, points: item.points }}
                            correctAnswer={item.correctAnswer}
                            rubric={item.rubric}
                            draftText={subjectiveAnswers[String(item.id)] ?? ''}
                            checkedMap={checkedRubrics[String(item.id)] ?? {}}
                            onTogglePoint={(_pid, nextMap, sum) => {
                              const qKey = String(item.id);
                              setCheckedRubrics((prev) => ({ ...prev, [qKey]: nextMap }));
                              setSelfScores((prev) => ({ ...prev, [qKey]: sum }));
                            }}
                          />
                          <label className="mt-2 flex items-center gap-2 text-xs text-slate-300">
                            自评得分（0 ~ {item.points}）
                            <input
                              type="number"
                              min={0}
                              max={item.points}
                              step={0.5}
                              value={selfScores[String(item.id)] ?? ''}
                              onChange={(e) => {
                                const v = Math.max(0, Math.min(item.points, Number(e.target.value) || 0));
                                setSelfScores((prev) => ({ ...prev, [String(item.id)]: v }));
                              }}
                              className="w-20 rounded-md border border-white/15 bg-black/30 px-2 py-1 text-center text-sm text-white"
                            />
                            <span className="text-slate-500">分</span>
                          </label>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </main>
    );
  }

  // ── 作答视图 ──
  const objectiveAnswered = Object.keys(objectiveAnswers).length;
  return (
    <main className="mx-auto max-w-4xl px-4 pb-28 pt-8">
      <header className="rounded-2xl border border-white/10 bg-white/[0.03] p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs uppercase tracking-widest text-slate-500">
            {activeCourse === '3084' ? '3084 机电 · 期末全真模拟（含第10章电机与外部电路）' : activeCourse === '0872' ? '0872 智工 · 期末全真模拟（按 0872 正式大纲）' : '期末全真模拟'}
          </p>
          {(user?.role === 'TEACHER' || user?.role === 'ADMIN') && (
            <div className="inline-flex items-center gap-1 rounded-full border border-cyan-300/30 bg-white/[0.04] p-0.5 text-xs">
              <span className="px-2 text-[11px] text-slate-400">教师切换：</span>
              {(['0872', '3084'] as const).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => {
                    if (activeCourse === c) return;
                    setActiveCourse(c);
                  }}
                  className={cn(
                    'rounded-full px-2.5 py-0.5 font-semibold transition',
                    activeCourse === c ? 'bg-cyan-300 text-[#001014]' : 'text-slate-300 hover:text-white',
                  )}
                >
                  {c === '0872' ? '0872 智工' : '3084 机电'}
                </button>
              ))}
            </div>
          )}
        </div>
        <h1 className="mt-1 text-xl font-bold text-white">客观+主观整卷 · 本卷编号 {paper.seed}</h1>
        <p className="mt-2 text-xs leading-5 text-slate-400">
          结构对照真卷：一、单选 26 题（考点分布即真卷客观分布）· 二、简答 · 三、写汇编指令 · 四、综合应用 · 五、作图。
          单选交卷即自动判分；主观题先动笔在草稿区写，交卷后翻牌对照评分细则自评。不计时，草稿按卷面编号自动保存。
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button type="button" onClick={swapPaper} className="rounded-lg bg-cyan-300/15 border border-cyan-300/40 px-3.5 py-1.5 text-xs font-semibold text-cyan-100 hover:bg-cyan-300/25">🎲 随机抽一套新卷</button>
          <button type="button" onClick={() => setTimerOn((v) => !v)} className="rounded-lg border border-white/15 px-3 py-1.5 font-mono text-xs text-amber-200 hover:border-amber-300/40">
            ⏱ 考场计时 {timerText}（{timerOn ? '暂停' : '继续'}）
          </button>
          <span className="text-xs text-slate-400">单选进度 {objectiveAnswered}/{paper.objective.length}</span>
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5 border-t border-white/[0.08] pt-3">
          <a href="#sec-objective" className="rounded-md border border-white/10 bg-black/25 px-2.5 py-1 text-[11px] text-slate-300 hover:border-cyan-300/40">一、单选 ({objectiveAnswered}/{paper.objective.length})</a>
          {SECTION_META.map((m) => (
            <a key={m.key} href={`#sec-${m.key}`} className="rounded-md border border-white/10 bg-black/25 px-2.5 py-1 text-[11px] text-slate-300 hover:border-cyan-300/40">
              {m.label}
            </a>
          ))}
        </div>
      </header>

      <section id="sec-objective" className="mt-8">
        <h2 className="text-lg font-semibold text-white">一、单选题<span className="ml-2 text-sm font-normal text-slate-500">每题 1 分档，共 {paper.objective.length} 题</span></h2>
        <div className="mt-4 space-y-5">
          {paper.objective.map((q, idx) => (
            <div key={q.id} className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4">
              <p className="text-sm leading-6 text-slate-100">
                <span className="mr-2 font-mono text-slate-500">{idx + 1}.</span>
                {q.questionText}
              </p>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {q.options.map((option, oi) => {
                  const selected = objectiveAnswers[String(q.id)] === option;
                  return (
                    <button
                      key={option}
                      type="button"
                      onClick={() => setObjectiveAnswers((prev) => ({ ...prev, [String(q.id)]: option }))}
                      className={cn(
                        'flex items-center gap-2.5 rounded-lg border px-3 py-2 text-left text-sm transition',
                        selected
                          ? 'border-cyan-300/70 bg-cyan-300/[0.12] text-white'
                          : 'border-white/[0.09] bg-black/20 text-slate-300 hover:border-cyan-300/30',
                      )}
                    >
                      <span className={cn('flex h-6 w-6 shrink-0 items-center justify-center rounded border font-mono text-xs', selected ? 'border-cyan-300 bg-cyan-300 text-[#001014]' : 'border-white/15 text-slate-400')}>
                        {String.fromCharCode(65 + oi)}
                      </span>
                      <span className="min-w-0 flex-1 leading-5">{option}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </section>

      {SECTION_META.map((meta) => {
        const items = paper.subjective.filter((item) => item.section === meta.key);
        if (items.length === 0) return null;
        const fullMarks = paper.sectionPoints[meta.key];
        return (
          <section key={meta.key} id={`sec-${meta.key}`} className="mt-10">
            <h2 className="text-lg font-semibold text-white">{meta.label}<span className="ml-2 text-sm font-normal text-slate-500">卷面共 {fullMarks} 分</span></h2>
            <div className="mt-4 space-y-5">
              {items.map((item) => {
                const q = item.question;
                return (
                  <div key={q.id} className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4">
                    <p className="text-sm font-medium text-slate-100">{q.title}<span className="ml-2 text-xs text-slate-500">（{q.points} 分 · {q.type}）</span></p>
                    <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-300">{q.questionText}</p>
                    {(() => {
                      const wiringTask = wiringTaskForSubjectiveOrigId(q.origId);
                      return wiringTask ? (
                        <div className="mt-3">
                          <p className="mb-2 text-xs font-semibold text-cyan-200">🔌 交互连线作图区（点击端子连线，点“交卷判分”即时检查绿/红/缺网）</p>
                          <WiringCanvas
                            key={q.origId}
                            task={wiringTask}
                            onGrade={(g) => {
                              if (g) {
                                setWiringGrades((prev) => ({ ...prev, [String(q.id)]: g }));
                                setSelfScores((prev) => ({ ...prev, [String(q.id)]: g.score }));
                              } else {
                                setWiringGrades((prev) => {
                                  const next = { ...prev };
                                  delete next[String(q.id)];
                                  return next;
                                });
                              }
                            }}
                          />
                          {wiringGrades[String(q.id)] && (
                            <p className="mt-1.5 text-xs text-emerald-300">
                              ✓ 已自动同步连线净表得分：{wiringGrades[String(q.id)]!.score} / {wiringTask.points} 分（交卷后将自动计入总分）
                            </p>
                          )}
                        </div>
                      ) : null;
                    })()}
                    <div className="mt-2">
                      <PreAnswerAssistBar
                        question={q}
                        draftText={subjectiveAnswers[String(q.id)] ?? ''}
                        onUpdateDraft={(val) =>
                          setSubjectiveAnswers((prev) => ({ ...prev, [String(q.id)]: val }))
                        }
                      />
                      <textarea
                        value={subjectiveAnswers[String(q.id)] ?? ''}
                        onChange={(e) => setSubjectiveAnswers((prev) => ({ ...prev, [String(q.id)]: e.target.value }))}
                        rows={6}
                        placeholder="写下你的解答思路、汇编指令或计算过程（交卷后对照参考答案与细颗粒度采分点自评）"
                        className="w-full rounded-b-lg border border-white/[0.1] bg-[#080d14] p-3 font-code text-xs leading-5 text-slate-200 placeholder:text-slate-600 focus:border-cyan-300/50 focus:outline-none"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}

      <div className="sticky bottom-4 mt-10 flex justify-center">
        <button
          type="button"
          disabled={submitting}
          onClick={() => void handleSubmit()}
          className="rounded-xl border-b-[3px] border-amber-400 bg-amber-300 px-8 py-3 text-sm font-bold text-[#001014] shadow-lg hover:bg-amber-200 disabled:opacity-50"
        >
          {submitting ? '正在交卷判分…' : '交卷并查看评分报告'}
        </button>
      </div>
    </main>
  );
}
