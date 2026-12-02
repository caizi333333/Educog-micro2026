'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Loader2, CheckCircle2, XCircle, Send, Lock } from 'lucide-react';
import { getStoredAccessToken } from '@/lib/auth-storage';
import { cn } from '@/lib/utils';

type PublicItem = {
  id: string;
  type: 'mcq' | 'numeric' | 'subjective';
  question: string;
  score: number;
  options?: string[];
  blankKeys?: string[];
};

type SubmissionInfo = {
  answers: Record<string, unknown>;
  objectiveScore: number | null;
  manualScore: number | null;
  totalScore: number | null;
  feedback: string | null;
  status: string;
  submittedAt: string;
};

type DetailData = {
  id: string;
  title: string;
  description: string | null;
  deadline: string | null;
  totalScore: number;
  className: string;
  items: PublicItem[];
  submission: SubmissionInfo | null;
};

type GradeResult = {
  itemId: string;
  type: string;
  earned: number;
  max: number;
  autoGraded: boolean;
  blanks?: { key: string; correct: boolean; expected: string; got: string }[];
  correctOption?: number;
  choseOption?: number;
};

export function AssignmentDetailClient() {
  const params = useParams() ?? {};
  const rawId = (params as Record<string, unknown>).id;
  const id = typeof rawId === 'string' ? rawId : '';
  const [detail, setDetail] = useState<DetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [answers, setAnswers] = useState<Record<string, unknown>>({});
  const [submitting, setSubmitting] = useState(false);
  const [results, setResults] = useState<GradeResult[] | null>(null);
  const [justSubmitted, setJustSubmitted] = useState<SubmissionInfo | null>(null);

  useEffect(() => {
    if (!id) return;
    (async () => {
      try {
        const token = getStoredAccessToken();
        const res = await fetch(`/api/assignments/${id}`, { headers: { Authorization: `Bearer ${token}` } });
        const body = await res.json();
        if (!res.ok) throw new Error(body.error ?? '加载失败');
        setDetail(body.data);
      } catch (err) {
        setError(err instanceof Error ? err.message : '加载失败');
      } finally {
        setLoading(false);
      }
    })().catch(() => undefined);
  }, [id]);

  const overdue = detail?.deadline ? new Date(detail.deadline) < new Date() : false;
  const submission = justSubmitted ?? detail?.submission ?? null;
  const readOnly = submission !== null;

  const submit = useCallback(async () => {
    if (!detail) return;
    setSubmitting(true);
    setError('');
    try {
      const token = getStoredAccessToken();
      const res = await fetch(`/api/assignments/${detail.id}/submit`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ answers }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? '提交失败');
      setResults(body.data.results ?? null);
      setJustSubmitted({
        answers,
        objectiveScore: body.data.objectiveScore,
        manualScore: null,
        totalScore: body.data.totalScore,
        feedback: null,
        status: body.data.status,
        submittedAt: body.data.submittedAt,
      });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setError(err instanceof Error ? err.message : '提交失败');
    } finally {
      setSubmitting(false);
    }
  }, [detail, answers]);

  if (loading) {
    return <div className="flex justify-center py-24"><Loader2 className="h-6 w-6 animate-spin text-slate-400" /></div>;
  }
  if (!detail) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center text-sm text-slate-400">
        {error || '作业不存在'}
        <div className="mt-4"><Link href="/assignments" className="text-indigo-500 hover:underline">返回作业列表</Link></div>
      </div>
    );
  }

  const resultFor = (itemId: string) => results?.find((r) => r.itemId === itemId);

  return (
    <div className="mx-auto max-w-3xl px-4 py-6">
      <div className="mb-5 flex items-center gap-3">
        <Link href="/assignments" className="rounded-lg p-2 hover:bg-slate-100"><ArrowLeft className="h-5 w-5 text-slate-500" /></Link>
        <div>
          <h1 className="text-xl font-bold text-slate-800">{detail.title}</h1>
          <p className="text-sm text-slate-500">{detail.className} · 满分 {detail.totalScore}</p>
        </div>
      </div>

      {detail.description && (
        <div className="mb-4 rounded-lg bg-slate-50 px-4 py-3 text-sm text-slate-600">{detail.description}</div>
      )}

      {/* 成绩条 */}
      {submission && (
        <div className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50/60 px-5 py-4">
          <div className="flex flex-wrap items-center gap-3 text-sm">
            {submission.objectiveScore !== null && (
              <span className="rounded-full bg-blue-100 px-3 py-1 text-xs font-medium text-blue-700">客观题 {submission.objectiveScore} 分</span>
            )}
            {submission.manualScore !== null && (
              <span className="rounded-full bg-violet-100 px-3 py-1 text-xs font-medium text-violet-700">主观题 {submission.manualScore} 分</span>
            )}
            {submission.totalScore !== null ? (
              <span className="rounded-full bg-emerald-100 px-3 py-1 text-sm font-bold text-emerald-700">总分 {submission.totalScore}</span>
            ) : (
              <span className="text-xs text-slate-500">主观题待教师批改后出总分</span>
            )}
          </div>
          {submission.feedback && <div className="mt-2 text-xs text-slate-600">教师评语：{submission.feedback}</div>}
        </div>
      )}

      {overdue && !submission && (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-600">
          <Lock className="h-4 w-4" /> 已过截止时间，无法提交
        </div>
      )}
      {error && <div className="mb-4 rounded-lg bg-rose-50 px-4 py-2 text-sm text-rose-600">{error}</div>}

      {/* 题目 */}
      <div className="space-y-4">
        {detail.items.map((item, idx) => {
          const result = resultFor(item.id);
          const myAnswer = submission ? (submission.answers as Record<string, unknown>)[item.id] : answers[item.id];
          return (
            <div key={item.id} className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="mb-3 flex items-start justify-between gap-3">
                <div className="text-sm font-medium text-slate-800">
                  <span className="mr-2 text-slate-400">{idx + 1}.</span>
                  <span className="whitespace-pre-wrap">{item.question}</span>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="text-xs text-slate-400">{item.score}分</span>
                  {result?.autoGraded && (
                    result.earned >= result.max
                      ? <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                      : <XCircle className="h-4 w-4 text-rose-400" />
                  )}
                </div>
              </div>

              {/* 单选 */}
              {item.type === 'mcq' && (
                <div className="space-y-2">
                  {(item.options ?? []).map((opt, oi) => {
                    const chosen = readOnly
                      ? (typeof myAnswer === 'number' ? myAnswer : parseInt(String(myAnswer), 10)) === oi
                      : answers[item.id] === oi;
                    const isCorrectOption = result?.correctOption === oi;
                    return (
                      <label key={oi} className={cn(
                        'flex items-center gap-2.5 rounded-lg border px-3 py-2.5 text-sm transition',
                        readOnly ? 'cursor-default' : 'cursor-pointer hover:border-indigo-300',
                        chosen && !result ? 'border-indigo-400 bg-indigo-50/50' : 'border-slate-200',
                        result && isCorrectOption ? 'border-emerald-400 bg-emerald-50/60' : '',
                        result && chosen && !isCorrectOption ? 'border-rose-300 bg-rose-50/50' : '',
                      )}>
                        <input type="radio" disabled={readOnly} checked={chosen}
                          onChange={() => setAnswers((prev) => ({ ...prev, [item.id]: oi }))}
                          className="h-4 w-4 accent-indigo-600" />
                        <span className="text-slate-500">{String.fromCharCode(65 + oi)}.</span>
                        <span className="flex-1">{opt}</span>
                        {result && isCorrectOption && <span className="text-xs text-emerald-600">正确答案</span>}
                      </label>
                    );
                  })}
                </div>
              )}

              {/* 数值填空 */}
              {item.type === 'numeric' && (
                <div className="space-y-2">
                  {(item.blankKeys ?? []).map((key) => {
                    const blankResult = result?.blanks?.find((b) => b.key === key);
                    const val = readOnly
                      ? String(((myAnswer as Record<string, unknown>) ?? {})[key] ?? '')
                      : String(((answers[item.id] as Record<string, string>) ?? {})[key] ?? '');
                    return (
                      <div key={key} className="flex items-center gap-2">
                        <span className="w-8 text-center text-xs font-medium text-slate-400">({key})</span>
                        <input
                          value={val}
                          disabled={readOnly}
                          onChange={(e) => setAnswers((prev) => ({
                            ...prev,
                            [item.id]: { ...((prev[item.id] as Record<string, string>) ?? {}), [key]: e.target.value },
                          }))}
                          placeholder="填写数值/十六进制"
                          className={cn(
                            'w-48 rounded-lg border px-3 py-2 text-sm outline-none',
                            blankResult ? (blankResult.correct ? 'border-emerald-400 bg-emerald-50/50' : 'border-rose-300 bg-rose-50/50') : 'border-slate-200 focus:border-indigo-400',
                          )}
                        />
                        {blankResult && !blankResult.correct && (
                          <span className="text-xs text-slate-400">参考答案：{blankResult.expected}</span>
                        )}
                        {blankResult?.correct && <CheckCircle2 className="h-4 w-4 text-emerald-500" />}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* 主观 */}
              {item.type === 'subjective' && (
                <textarea
                  value={readOnly ? String(myAnswer ?? '') : String(answers[item.id] ?? '')}
                  disabled={readOnly}
                  onChange={(e) => setAnswers((prev) => ({ ...prev, [item.id]: e.target.value }))}
                  placeholder="在此作答，可分点叙述"
                  rows={5}
                  className="w-full resize-y rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-400 disabled:bg-slate-50"
                />
              )}

              {result && (
                <div className="mt-2 text-xs text-slate-400">本题得分 {result.earned}/{result.max}</div>
              )}
            </div>
          );
        })}
      </div>

      {/* 提交条 */}
      {!readOnly && !overdue && (
        <div className="mt-6 flex items-center justify-between rounded-xl border border-slate-200 bg-white px-5 py-4">
          <p className="text-xs text-slate-400">提交后不可修改，客观题立即出分。每人题目数值不同，请独立完成。</p>
          <button
            onClick={() => { if (window.confirm('确认提交？提交后不可修改。')) void submit(); }}
            disabled={submitting}
            className="flex items-center gap-2 rounded-lg bg-indigo-600 px-6 py-2.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            提交作业
          </button>
        </div>
      )}
    </div>
  );
}
