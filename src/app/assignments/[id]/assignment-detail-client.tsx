'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Loader2, CheckCircle2, XCircle, Send, Lock, Printer, Download } from 'lucide-react';
import { getStoredAccessToken } from '@/lib/auth-storage';
import { useAuth } from '@/contexts/AuthContext';
import { cn } from '@/lib/utils';
import type { PublicItem, ItemGradeResult } from '@/lib/assignment-items';
import { buildStudentReceiptHtml, openPrintableHtml } from '@/lib/assignment-archive';
import { downloadStudentPdf } from '@/lib/assignment-pdf';
import { sanitizeArchiveFilename } from '@/lib/zip-store';

type SubmissionInfo = {
  id?: string;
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
  courseName?: string | null;
  semester?: string | null;
  items: PublicItem[];
  submission: SubmissionInfo | null;
  results?: ItemGradeResult[] | null;
  student?: { id: string; name: string | null; username: string; studentId: string | null } | null;
  labGate?: {
    experimentIds: string[];
    titles: string[];
    minSeconds: number;
    minMinutes: number;
    hint: string;
    record: {
      experimentId: string;
      experimentTitle: string;
      completedAt: string | null;
      timeSpent: number | null;
      lastCode: string | null;
      score: number | null;
    } | null;
  } | null;
};

export function AssignmentDetailClient() {
  const { user: authUser } = useAuth();
  const params = useParams() ?? {};
  const rawId = (params as Record<string, unknown>).id;
  const id = typeof rawId === 'string' ? rawId : '';
  const [detail, setDetail] = useState<DetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [answers, setAnswers] = useState<Record<string, unknown>>({});
  const [submitting, setSubmitting] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [results, setResults] = useState<ItemGradeResult[] | null>(null);
  const [justSubmitted, setJustSubmitted] = useState<SubmissionInfo | null>(null);
  const [draftRestored, setDraftRestored] = useState(false);
  const [earnedPoints, setEarnedPoints] = useState<number | null>(null);
  const draftLoadedRef = useRef(false);

  const draftOwnerKey = detail?.student?.id ?? authUser?.id ?? 'self';
  const draftStorageKey = id ? `asgn_draft_${id}_${draftOwnerKey}` : '';

  const loadDetail = useCallback(async () => {
    if (!id) return;
    try {
      const token = getStoredAccessToken();
      const res = await fetch(`/api/assignments/${id}`, { headers: { Authorization: `Bearer ${token}` } });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? '加载失败');
      setDetail(body.data);
      if (Array.isArray(body.data?.results)) {
        setResults(body.data.results);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '加载失败');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  const overdue = detail?.deadline ? new Date(detail.deadline) < new Date() : false;
  const submission = justSubmitted ?? detail?.submission ?? null;
  const readOnly = submission !== null;
  // 实验报告门禁：未留痕则禁止提交（服务端同样拦截，此处前置提示）
  const labGateBlocked = Boolean(detail?.labGate && !detail.labGate.record && !submission);

  // 恢复未提交的本地草稿（已提交则清理本地草稿）
  useEffect(() => {
    if (!detail || !draftStorageKey || draftLoadedRef.current) return;
    draftLoadedRef.current = true;
    try {
      if (detail.submission) {
        window.localStorage.removeItem(draftStorageKey);
        return;
      }
      const saved = window.localStorage.getItem(draftStorageKey);
      if (saved) {
        const parsed = JSON.parse(saved) as Record<string, unknown>;
        if (parsed && typeof parsed === 'object' && Object.keys(parsed).length > 0) {
          setAnswers(parsed);
          setDraftRestored(true);
        }
      }
    } catch {
      // Ignore storage errors (e.g. private browsing restrictions).
    }
  }, [detail, draftStorageKey]);

  // 自动保存作答草稿到本地，防误关标签页丢答案
  useEffect(() => {
    if (!detail || !draftStorageKey || readOnly || !draftLoadedRef.current) return;
    try {
      window.localStorage.setItem(draftStorageKey, JSON.stringify(answers));
    } catch {
      // Ignore quota/storage errors.
    }
  }, [answers, detail, draftStorageKey, readOnly]);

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
      if (res.status === 409) {
        if (draftStorageKey) {
          try { window.localStorage.removeItem(draftStorageKey); } catch { /* ignore */ }
        }
        await loadDetail();
        setDraftRestored(false);
        return;
      }
      if (!res.ok) throw new Error(body.error ?? '提交失败');
      if (draftStorageKey) {
        try { window.localStorage.removeItem(draftStorageKey); } catch { /* ignore */ }
      }
      setDraftRestored(false);
      if (typeof body.data?.pointsEarned === 'number') {
        setEarnedPoints(body.data.pointsEarned);
      }
      setResults(body.data.results ?? null);
      setJustSubmitted({
        id: body.data.id,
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
  }, [detail, answers, draftStorageKey, loadDetail]);

  if (loading) {
    return <div className="flex justify-center py-24"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;
  }
  if (!detail) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center text-sm text-muted-foreground">
        {error || '作业不存在'}
        <div className="mt-4"><Link href="/assignments" className="text-primary hover:underline">返回作业列表</Link></div>
      </div>
    );
  }

  const resultFor = (itemId: string) => results?.find((r) => r.itemId === itemId);

  return (
    <div className="mx-auto max-w-3xl px-4 py-6">
      <div className="mb-5 flex items-center gap-3">
        <Link href="/assignments" className="rounded-lg p-2 hover:bg-muted"><ArrowLeft className="h-5 w-5 text-muted-foreground" /></Link>
        <div>
          <h1 className="text-xl font-bold text-foreground">{detail.title}</h1>
          <p className="text-sm text-muted-foreground">{detail.className} · 满分 {detail.totalScore}</p>
        </div>
      </div>

      {detail.description && (
        <div className="mb-4 rounded-lg bg-muted/50 px-4 py-3 text-sm text-muted-foreground">{detail.description}</div>
      )}

      {!readOnly && draftRestored && (
        <div className="mb-4 rounded-lg border border-cyan-400/30 bg-cyan-400/10 px-4 py-2 text-xs text-cyan-200">
          已自动恢复上次未提交的本地草稿，核对无误后点击底部「提交作业」即可交卷。
        </div>
      )}

      {/* 实验记录门禁提示 */}
      {detail.labGate && !submission && (
        detail.labGate.record ? (
          <div className="mb-4 flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-2 text-xs text-emerald-300">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            已检测到合格实验记录：{detail.labGate.record.experimentTitle}
            {detail.labGate.record.timeSpent ? `（用时 ${Math.round(detail.labGate.record.timeSpent / 60)} 分钟）` : ''}，可正常提交报告。
          </div>
        ) : (
          <div className="mb-4 flex items-center gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-2 text-xs text-amber-300">
            <Lock className="h-4 w-4 shrink-0" />
            {detail.labGate.hint}
          </div>
        )
      )}

      {/* 成绩条 */}
      {submission && (
        <div className="mb-5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-5 py-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3 text-sm">
              {submission.objectiveScore !== null && (
                <span className="rounded-full bg-blue-500/15 px-3 py-1 text-xs font-medium text-blue-400">客观题 {submission.objectiveScore} 分</span>
              )}
              {submission.manualScore !== null && (
                <span className="rounded-full bg-violet-500/15 px-3 py-1 text-xs font-medium text-violet-400">主观题 {submission.manualScore} 分</span>
              )}
              {submission.totalScore !== null ? (
                <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-sm font-bold text-emerald-500">总分 {submission.totalScore}</span>
              ) : (
                <span className="text-xs text-muted-foreground">主观题待教师批改后出总分</span>
              )}
              {earnedPoints !== null && earnedPoints > 0 && (
                <span className="rounded-full bg-amber-400/15 px-3 py-1 text-xs font-semibold text-amber-300">+{earnedPoints} 学习积分</span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={downloadingPdf}
                onClick={() => {
                  const subId = submission.id ?? `${detail.id}_receipt`;
                  const studentInfo = detail.student ?? (authUser ? {
                    id: authUser.id,
                    name: authUser.name ?? authUser.username,
                    username: authUser.username,
                    studentId: authUser.studentId ?? null,
                  } : { id: 'student', name: '本人', username: 'student', studentId: null });
                  const stuCode = sanitizeArchiveFilename(studentInfo.studentId ?? studentInfo.username);
                  const stuName = sanitizeArchiveFilename(studentInfo.name ?? studentInfo.username);
                  const titlePart = sanitizeArchiveFilename(detail.title);
                  setDownloadingPdf(true);
                  void downloadStudentPdf(
                    {
                      assignmentId: detail.id,
                      submissionId: subId,
                      title: detail.title,
                      className: detail.className,
                      courseName: detail.courseName,
                      semester: detail.semester,
                      totalScore: detail.totalScore,
                      items: detail.items,
                      results: results ?? undefined,
                      submission: {
                        id: subId,
                        userId: studentInfo.id,
                        answers: submission.answers,
                        objectiveScore: submission.objectiveScore,
                        manualScore: submission.manualScore,
                        totalScore: submission.totalScore,
                        feedback: submission.feedback,
                        status: submission.status,
                        submittedAt: submission.submittedAt,
                        user: studentInfo,
                      },
                    },
                    `${stuCode}_${stuName}_${titlePart}.pdf`,
                  ).catch((err) => {
                    setError(err instanceof Error ? err.message : '直接生成 PDF 失败，请点击右侧打印按钮另存为 PDF');
                  }).finally(() => {
                    setDownloadingPdf(false);
                  });
                }}
                className="flex min-h-9 items-center gap-1.5 rounded-lg border border-cyan-400/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-100 hover:bg-cyan-500/25 disabled:opacity-60"
              >
                {downloadingPdf ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
                直接下载答卷 PDF
              </button>
              <button
                type="button"
                onClick={() => {
                  const subId = submission.id ?? `${detail.id}_receipt`;
                  const studentInfo = detail.student ?? (authUser ? {
                    id: authUser.id,
                    name: authUser.name ?? authUser.username,
                    username: authUser.username,
                    studentId: authUser.studentId ?? null,
                  } : { id: 'student', name: '本人', username: 'student', studentId: null });
                  const html = buildStudentReceiptHtml({
                    assignmentId: detail.id,
                    submissionId: subId,
                    title: detail.title,
                    className: detail.className,
                    courseName: detail.courseName,
                    semester: detail.semester,
                    totalScore: detail.totalScore,
                    items: detail.items,
                    results: results ?? undefined,
                    submission: {
                      id: subId,
                      userId: studentInfo.id,
                      answers: submission.answers,
                      objectiveScore: submission.objectiveScore,
                      manualScore: submission.manualScore,
                      totalScore: submission.totalScore,
                      feedback: submission.feedback,
                      status: submission.status,
                      submittedAt: submission.submittedAt,
                      user: studentInfo,
                    },
                  });
                  openPrintableHtml(html);
                }}
                className="flex min-h-9 items-center gap-1.5 rounded-lg border border-emerald-400/35 bg-emerald-400/15 px-3 py-1.5 text-xs font-medium text-emerald-100 hover:bg-emerald-400/25"
              >
                <Printer className="h-3.5 w-3.5" /> 打印 / 另存为 PDF
              </button>
            </div>
          </div>
          {submission.feedback && <div className="mt-2 text-xs text-muted-foreground">教师评语：{submission.feedback}</div>}
        </div>
      )}

      {overdue && !submission && (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-2 text-sm text-rose-400">
          <Lock className="h-4 w-4" /> 已过截止时间，无法提交
        </div>
      )}
      {error && <div className="mb-4 rounded-lg bg-rose-500/10 px-4 py-2 text-sm text-rose-400">{error}</div>}

      {/* 题目 */}
      <div className="space-y-4">
        {detail.items.map((item, idx) => {
          const result = resultFor(item.id);
          const myAnswer = submission ? (submission.answers as Record<string, unknown>)[item.id] : answers[item.id];
          return (
            <div key={item.id} className="rounded-xl border border-border bg-card p-5">
              <div className="mb-3 flex items-start justify-between gap-3">
                <div className="text-sm font-medium text-foreground">
                  <span className="mr-2 text-muted-foreground">{idx + 1}.</span>
                  <span className="whitespace-pre-wrap">{item.question}</span>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="text-xs text-muted-foreground">{item.score}分</span>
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
                        readOnly ? 'cursor-default' : 'cursor-pointer hover:border-primary/50',
                        chosen && !result ? 'border-primary/60 bg-primary/10' : 'border-border',
                        result && isCorrectOption ? 'border-emerald-500/60 bg-emerald-500/15' : '',
                        result && chosen && !isCorrectOption ? 'border-rose-500/50 bg-rose-500/10' : '',
                      )}>
                        <input type="radio" disabled={readOnly} checked={chosen}
                          onChange={() => setAnswers((prev) => ({ ...prev, [item.id]: oi }))}
                          className="h-4 w-4 accent-cyan-500" />
                        <span className="text-muted-foreground">{String.fromCharCode(65 + oi)}.</span>
                        <span className="flex-1">{opt}</span>
                        {result && isCorrectOption && <span className="text-xs text-emerald-500">正确答案</span>}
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
                        <span className="w-8 text-center text-xs font-medium text-muted-foreground">({key})</span>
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
                            blankResult ? (blankResult.correct ? 'border-emerald-500/60 bg-emerald-500/10' : 'border-rose-500/50 bg-rose-500/10') : 'border-border focus:border-primary',
                          )}
                        />
                        {blankResult && !blankResult.correct && (
                          <span className="text-xs text-muted-foreground">
                            {blankResult.expected ? `参考答案：${blankResult.expected}` : '参考答案将在批改或截止后公布'}
                          </span>
                        )}
                        {blankResult?.correct && <CheckCircle2 className="h-4 w-4 text-emerald-500" />}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* 代码挖空：模板中 {{key}} 渲染为内嵌输入框；未被本卷抽中的空位显示为免填占位 */}
              {item.type === 'cloze' && (
                <div>
                  <div className="mb-2 text-xs text-muted-foreground">
                    本卷需填写空位：{(item.blankKeys ?? []).map((k) => `(${k})`).join(' ')}；灰色空位为免填位。
                  </div>
                  <pre className="overflow-x-auto whitespace-pre-wrap rounded-lg bg-black/40 p-3 font-mono text-[13px] leading-7 text-slate-100">
                    {item.code.split(/\{\{([a-zA-Z0-9_]+)\}\}/g).map((seg, si) => {
                      if (si % 2 === 0) return <span key={si}>{seg}</span>;
                      const key = seg;
                      const isPicked = (item.blankKeys ?? []).includes(key);
                      if (!isPicked) {
                        return (
                          <span key={si} className="mx-0.5 inline-block min-w-16 rounded border border-dashed border-slate-600/60 bg-slate-700/20 px-1.5 text-center text-[11px] text-slate-500">
                            ({key}) 免填
                          </span>
                        );
                      }
                      const blankResult = result?.blanks?.find((b) => b.key === key);
                      const val = readOnly
                        ? String((((myAnswer as Record<string, unknown>) ?? {})[key]) ?? '')
                        : String((((answers[item.id] as Record<string, string>) ?? {})[key]) ?? '');
                      return (
                        <span key={si} className="inline-flex items-center">
                          <input
                            value={val}
                            disabled={readOnly}
                            onChange={(e) => setAnswers((prev) => ({
                              ...prev,
                              [item.id]: { ...((prev[item.id] as Record<string, string>) ?? {}), [key]: e.target.value },
                            }))}
                            placeholder={`(${key})`}
                            className={cn(
                              'mx-0.5 w-24 rounded border bg-black/50 px-1.5 py-0.5 text-center font-mono text-[13px] outline-none',
                              blankResult
                                ? blankResult.correct
                                  ? 'border-emerald-500/60 text-emerald-300'
                                  : 'border-rose-500/50 text-rose-300'
                                : 'border-cyan-500/50 text-cyan-100 focus:border-cyan-300',
                            )}
                          />
                          {blankResult && !blankResult.correct && blankResult.expected && (
                            <span className="ml-1 font-sans text-xs text-muted-foreground">参考：{blankResult.expected}</span>
                          )}
                        </span>
                      );
                    })}
                  </pre>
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
                  className="w-full resize-y rounded-lg border border-border px-3 py-2 text-sm outline-none focus:border-primary disabled:bg-muted/50"
                />
              )}

              {result && (
                <div className="mt-2 text-xs text-muted-foreground">本题得分 {result.earned}/{result.max}</div>
              )}
            </div>
          );
        })}
      </div>

      {/* 提交条 */}
      {!readOnly && !overdue && (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-5 py-4">
          <p className="text-xs text-muted-foreground">已开启本地防丢失自动暂存；提交后不可修改，客观题立即出分。每人同难度异卷，请独立完成。</p>
          <button
            onClick={() => {
              const unanswered = detail.items
                .map((item, idx) => {
                  const ans = answers[item.id];
                  if (item.type === 'mcq') {
                    return ans === undefined || ans === null || ans === '' ? idx + 1 : null;
                  }
                  if (item.type === 'numeric' || item.type === 'cloze') {
                    const obj = typeof ans === 'object' && ans !== null ? (ans as Record<string, unknown>) : {};
                    const missingBlank = (item.blankKeys ?? []).some((k) => String(obj[k] ?? '').trim() === '');
                    return missingBlank ? idx + 1 : null;
                  }
                  return String(ans ?? '').trim() === '' ? idx + 1 : null;
                })
                .filter((n): n is number => n !== null);
              const prompt = unanswered.length > 0
                ? `你还有 ${unanswered.length} 道题未填写完整（第 ${unanswered.join('、')} 题）。提交后不可修改，确定现在提交吗？`
                : `全部 ${detail.items.length} 道题均已作答，确认提交？提交后不可修改。`;
              if (window.confirm(prompt)) void submit();
            }}
            disabled={submitting || labGateBlocked}
            title={labGateBlocked ? '须先完成仿真实验留痕' : undefined}
            className="flex items-center gap-2 rounded-lg bg-primary px-6 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : labGateBlocked ? <Lock className="h-4 w-4" /> : <Send className="h-4 w-4" />}
            {labGateBlocked ? '先完成仿真再提交' : '提交作业'}
          </button>
        </div>
      )}
    </div>
  );
}
