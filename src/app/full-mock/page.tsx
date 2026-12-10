'use client';

/**
 * 期末全真模拟（二期）：真卷结构整卷作答 + 客观自动判分 + 主观翻牌自评。
 *  - 单选 26 题（考点分布即真卷客观分布）自动判分；
 *  - 简答/写指令/综合/作图按真卷大题分档抽题,先动笔、交卷后翻牌对照评分细则自评;
 *  - 报告按真卷权重 30/10/20/30/10 折算百分制,折算规则在报告中明示。
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { cn } from '@/lib/utils';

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
  const [revealedSubjective, setRevealedSubjective] = useState<Record<number, boolean>>({});

  // 草稿按种子隔离:换卷互不串答
  const draftKey = useMemo(() => (user && paper ? `fullmock-draft-${user.id}-${paper.seed}` : null), [user, paper]);

  useEffect(() => {
    let cancelled = false;
    setPaper(null);
    setReceipt(null);
    setLoadError(null);
    const url = seedParam ? `/api/quiz/full-mock?seed=${encodeURIComponent(seedParam)}` : '/api/quiz/full-mock';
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
  }, [seedParam]);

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
        body: JSON.stringify({ seed: paper.seed, answers: objectiveAnswers }),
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
    return (
      <main className="mx-auto max-w-4xl px-4 py-8">
        <header className="rounded-2xl border border-cyan-300/20 bg-cyan-300/[0.06] p-6">
          <p className="text-xs uppercase tracking-widest text-cyan-200/70">期末全真模拟 · 评分报告</p>
          <div className="mt-2 flex flex-wrap items-end gap-x-6 gap-y-2">
            <div className="text-4xl font-bold text-white">{grandTotal}<span className="text-base font-normal text-slate-400"> / 100</span></div>
            <div className="text-sm text-slate-300">客观单选 {receipt.objective.earned}/{receipt.objective.total}（折算 {receipt.objective.scaledScore}/{OBJECTIVE_WEIGHT}）· 主观自评折算 {subjectiveTotal}/70</div>
          </div>
          <p className="mt-3 text-xs leading-5 text-slate-400">
            折算规则：各分区得分 ÷ 分区卷面满分 × 真卷权重（单选30/简答10/写指令20/综合30/作图10）。
            主观题由你对照评分细则自评，系统不替你做权威判分——自评越诚实，这个分数越有参考价值。
          </p>
          <div className="mt-4 flex gap-3">
            <button type="button" onClick={swapPaper} className="rounded-lg bg-cyan-300 px-4 py-2 text-sm font-semibold text-[#001014] hover:bg-cyan-200">换一套卷再练</button>
          </div>
        </header>

        <section className="mt-8">
          <h2 className="text-lg font-semibold text-white">一、单选题（自动判分）</h2>
          <div className="mt-3 space-y-3">
            {paper.objective.map((q, idx) => {
              const result = receipt.objective.results[String(q.id)];
              const mine = objectiveAnswers[String(q.id)];
              return (
                <div key={q.id} className={cn('rounded-xl border p-4', result?.correct ? 'border-emerald-300/20 bg-emerald-300/[0.04]' : 'border-red-300/25 bg-red-300/[0.05]')}>
                  <p className="text-sm text-slate-200">
                    <span className="mr-2 font-mono text-slate-500">{idx + 1}.</span>
                    {q.questionText}
                  </p>
                  <p className="mt-2 text-xs leading-5 text-slate-400">
                    你的作答：<span className={result?.correct ? 'text-emerald-300' : 'text-red-300'}>{mine || '（未答）'}</span>
                    {'　'}正确答案：<span className="text-emerald-300">{result?.correctAnswer}</span>
                  </p>
                  {result?.explanation && <p className="mt-1 text-xs leading-5 text-slate-500">解析：{result.explanation}</p>}
                </div>
              );
            })}
          </div>
        </section>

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
                          <div className="rounded-lg border border-emerald-300/20 bg-emerald-300/[0.05] p-3">
                            <p className="text-[11px] text-emerald-200/70">参考答案</p>
                            <pre className="mt-1 whitespace-pre-wrap font-code text-xs leading-5 text-emerald-100/90">{item.correctAnswer}</pre>
                          </div>
                          <div className="rounded-lg border border-white/[0.08] bg-black/20 p-3">
                            <p className="text-[11px] text-slate-500">评分细则 / 常见扣分点</p>
                            <p className="mt-1 whitespace-pre-wrap text-xs leading-5 text-slate-300">{item.rubric}</p>
                          </div>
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
    <main className="mx-auto max-w-4xl px-4 py-8">
      <header className="rounded-2xl border border-white/10 bg-white/[0.03] p-6">
        <p className="text-xs uppercase tracking-widest text-slate-500">期末全真模拟</p>
        <h1 className="mt-1 text-xl font-bold text-white">客观+主观整卷 · 本卷编号 {paper.seed}</h1>
        <p className="mt-2 text-xs leading-5 text-slate-400">
          结构对照真卷：一、单选 26 题（考点分布即真卷客观分布）· 二、简答 · 三、写汇编指令 · 四、综合应用 · 五、作图。
          单选交卷即自动判分；主观题先动笔在草稿区写，交卷后翻牌对照评分细则自评。不计时，草稿按卷面编号自动保存。
        </p>
        <div className="mt-4 flex items-center gap-3">
          <button type="button" onClick={swapPaper} className="rounded-lg border border-white/15 px-3.5 py-1.5 text-xs text-slate-200 hover:border-cyan-300/40 hover:text-cyan-100">换一套卷</button>
          <span className="text-xs text-slate-500">单选进度 {objectiveAnswered}/{paper.objective.length}</span>
        </div>
      </header>

      <section className="mt-8">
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
          <section key={meta.key} className="mt-10">
            <h2 className="text-lg font-semibold text-white">{meta.label}<span className="ml-2 text-sm font-normal text-slate-500">卷面共 {fullMarks} 分</span></h2>
            <div className="mt-4 space-y-5">
              {items.map((item) => {
                const q = item.question;
                return (
                  <div key={q.id} className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4">
                    <p className="text-sm font-medium text-slate-100">{q.title}<span className="ml-2 text-xs text-slate-500">（{q.points} 分 · {q.type}）</span></p>
                    <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-300">{q.questionText}</p>
                    <textarea
                      value={subjectiveAnswers[String(q.id)] ?? ''}
                      onChange={(e) => setSubjectiveAnswers((prev) => ({ ...prev, [String(q.id)]: e.target.value }))}
                      placeholder="先动笔写在这里（或在纸上作答）。交卷后翻牌对照评分细则自评——写错比不写强。"
                      rows={q.points >= 10 ? 8 : 5}
                      className="mt-3 w-full rounded-lg border border-white/[0.12] bg-black/30 p-3 font-code text-sm leading-6 text-slate-100 placeholder:text-slate-600 focus:border-cyan-300/50 focus:outline-none"
                    />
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
