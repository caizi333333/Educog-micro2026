'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ClipboardList, Clock, Loader2, CheckCircle2, AlertCircle, PenSquare } from 'lucide-react';
import { getStoredAccessToken } from '@/lib/auth-storage';
import { cn } from '@/lib/utils';

type AssignmentRow = {
  id: string;
  title: string;
  description: string | null;
  deadline: string | null;
  totalScore: number;
  className: string;
  overdue: boolean;
  submission: {
    status: string;
    totalScore: number | null;
    objectiveScore: number | null;
    submittedAt: string;
  } | null;
};

function fmtDeadline(s: string | null): string {
  if (!s) return '无截止时间';
  const d = new Date(s);
  return `${d.getMonth() + 1}月${d.getDate()}日 ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')} 截止`;
}

export function AssignmentsClient() {
  const [rows, setRows] = useState<AssignmentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const token = getStoredAccessToken();
        const res = await fetch('/api/assignments', { headers: { Authorization: `Bearer ${token}` } });
        const body = await res.json();
        if (!res.ok) throw new Error(body.error ?? '加载失败');
        setRows(body.data);
      } catch (err) {
        setError(err instanceof Error ? err.message : '加载失败');
      } finally {
        setLoading(false);
      }
    })().catch(() => undefined);
  }, []);

  return (
    <div className="-m-4 min-h-[calc(100vh-3.5rem)] overflow-auto bg-[#070a0d] text-slate-100 sm:-m-6">
      <div className="border-b border-white/[0.07] bg-[#0c1117]/95 px-4 py-4 backdrop-blur-xl md:px-6">
        <div className="mx-auto max-w-4xl">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-50">我的作业</h1>
          <p className="mt-1 text-sm text-slate-400">
            作业计入平时成绩。题目数值因人而异，请独立完成——提交记录会进入学习档案。
          </p>
        </div>
      </div>

      <div className="mx-auto max-w-4xl px-4 py-6 md:px-6">
        {error && <div className="mb-4 rounded-lg bg-rose-500/10 px-4 py-2 text-sm text-rose-400">{error}</div>}
        {loading ? (
          <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
        ) : rows.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border py-16 text-center text-sm text-muted-foreground">
            目前没有布置中的作业
          </div>
        ) : (
          <div className="space-y-3">
            {rows.map((row) => {
              const done = row.submission !== null;
              return (
                <Link
                  key={row.id}
                  href={`/assignments/${row.id}`}
                  className="block rounded-xl border border-white/[0.08] bg-white/[0.035] px-5 py-4 transition hover:border-cyan-300/40 hover:bg-cyan-300/[0.04]"
                >
                  <div className="flex items-center justify-between">
                    <div className="font-medium text-slate-100">{row.title}</div>
                    {done ? (
                      row.submission!.status === 'GRADED' ? (
                        <span className="flex items-center gap-1 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium text-emerald-400">
                          <CheckCircle2 className="h-3.5 w-3.5" /> 已出分 {row.submission!.totalScore}
                        </span>
                      ) : (
                        <span className="flex items-center gap-1 rounded-full border border-sky-400/30 bg-sky-400/10 px-2.5 py-0.5 text-xs font-medium text-sky-300">
                          <CheckCircle2 className="h-3.5 w-3.5" /> 已提交·待批改
                        </span>
                      )
                    ) : row.overdue ? (
                      <span className="flex items-center gap-1 rounded-full border border-rose-400/30 bg-rose-500/10 px-2.5 py-0.5 text-xs text-rose-300">
                        <AlertCircle className="h-3.5 w-3.5" /> 已逾期
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 rounded-full border border-amber-400/30 bg-amber-500/10 px-2.5 py-0.5 text-xs text-amber-300">
                        <PenSquare className="h-3.5 w-3.5" /> 待完成
                      </span>
                    )}
                  </div>
                  <div className="mt-2 flex items-center gap-4 text-xs text-slate-400">
                    <span>{row.className}</span>
                    <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{fmtDeadline(row.deadline)}</span>
                    <span className="flex items-center gap-1"><ClipboardList className="h-3.5 w-3.5" />满分 {row.totalScore}</span>
                  </div>
                  {row.description && <div className="mt-2 text-xs text-slate-400">{row.description}</div>}
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
