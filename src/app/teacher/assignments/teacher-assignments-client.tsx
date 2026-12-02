'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft, Plus, Trash2, Loader2, ClipboardList, Users, Clock,
  ChevronDown, ChevronUp, Sparkles, CheckCircle2, PenSquare,
} from 'lucide-react';
import { getStoredAccessToken } from '@/lib/auth-storage';
import { cn } from '@/lib/utils';

// ============ 类型 ============

type AssignmentRow = {
  id: string;
  title: string;
  status: string;
  deadline: string | null;
  totalScore: number;
  createdAt: string;
  className: string;
  submittedCount: number;
  enrolledCount: number;
};

type ClassOption = { id: string; name: string };

type ParamDraft = { name: string; min: string; max: string };

type ItemDraft = {
  id: string;
  type: 'mcq' | 'numeric' | 'subjective';
  question: string;
  score: string;
  // mcq
  options: string[];
  answer: number;
  // numeric
  blanks: { key: string; answer: string }[];
  // subjective
  reference: string;
  // 参数化
  params: ParamDraft[];
  showParams: boolean;
};

type SubmissionRow = {
  id: string;
  userId: string;
  answers: Record<string, unknown>;
  objectiveScore: number | null;
  manualScore: number | null;
  totalScore: number | null;
  feedback: string | null;
  status: string;
  submittedAt: string;
  user: { id: string; name: string | null; username: string; studentId: string | null };
};

type DetailData = {
  id: string;
  title: string;
  totalScore: number;
  items: { id: string; type: string; question: string; score: number; reference?: string }[];
  className: string;
  submissions: SubmissionRow[];
  missingStudents: { id: string; name: string | null; username: string; studentId: string | null }[];
};

// ============ 工具 ============

function blankItem(seq: number): ItemDraft {
  return {
    id: `q${seq}`,
    type: 'mcq',
    question: '',
    score: '10',
    options: ['', '', '', ''],
    answer: 0,
    blanks: [{ key: 'a', answer: '' }],
    reference: '',
    params: [],
    showParams: false,
  };
}

function fmtDeadline(s: string | null): string {
  if (!s) return '无截止';
  const d = new Date(s);
  return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

// ============ 主组件 ============

export function TeacherAssignmentsClient() {
  const [view, setView] = useState<'list' | 'create' | 'detail'>('list');
  const [rows, setRows] = useState<AssignmentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [detail, setDetail] = useState<DetailData | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const token = getStoredAccessToken();
      const res = await fetch('/api/teacher/assignments', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? '加载失败');
      setRows(body.data);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : '加载失败');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const openDetail = useCallback(async (id: string) => {
    try {
      const token = getStoredAccessToken();
      const res = await fetch(`/api/teacher/assignments/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? '加载失败');
      setDetail(body.data);
      setView('detail');
    } catch (err) {
      setError(err instanceof Error ? err.message : '加载失败');
    }
  }, []);

  if (view === 'create') {
    return <CreateForm onDone={() => { setView('list'); void load(); }} onCancel={() => setView('list')} />;
  }
  if (view === 'detail' && detail) {
    return <DetailView detail={detail} onBack={() => { setView('list'); void load(); }} onRefresh={() => void openDetail(detail.id)} />;
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-6">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-800">作业管理</h1>
          <p className="mt-1 text-sm text-slate-500">布置作业、查看提交、批改主观题</p>
        </div>
        <button
          onClick={() => setView('create')}
          className="flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" /> 布置作业
        </button>
      </div>

      {error && <div className="mb-4 rounded-lg bg-rose-50 px-4 py-2 text-sm text-rose-600">{error}</div>}
      {loading ? (
        <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-slate-400" /></div>
      ) : rows.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 py-16 text-center text-sm text-slate-400">
          还没有布置过作业，点右上角「布置作业」开始
        </div>
      ) : (
        <div className="space-y-3">
          {rows.map((row) => (
            <button
              key={row.id}
              onClick={() => void openDetail(row.id)}
              className="w-full rounded-xl border border-slate-200 bg-white px-5 py-4 text-left transition hover:border-indigo-300 hover:shadow-sm"
            >
              <div className="flex items-center justify-between">
                <div className="font-medium text-slate-800">{row.title}</div>
                <span className={cn(
                  'rounded-full px-2.5 py-0.5 text-xs',
                  row.status === 'PUBLISHED' ? 'bg-emerald-50 text-emerald-600' : 'bg-slate-100 text-slate-500',
                )}>
                  {row.status === 'PUBLISHED' ? '已发布' : row.status === 'DRAFT' ? '草稿' : '已关闭'}
                </span>
              </div>
              <div className="mt-2 flex items-center gap-4 text-xs text-slate-500">
                <span className="flex items-center gap-1"><Users className="h-3.5 w-3.5" />{row.className}</span>
                <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{fmtDeadline(row.deadline)}</span>
                <span className="flex items-center gap-1">
                  <ClipboardList className="h-3.5 w-3.5" />
                  已交 {row.submittedCount}/{row.enrolledCount}
                </span>
                <span>满分 {row.totalScore}</span>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ============ 布置作业表单 ============

function CreateForm({ onDone, onCancel }: { onDone: () => void; onCancel: () => void }) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [classId, setClassId] = useState('');
  const [deadline, setDeadline] = useState('');
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [items, setItems] = useState<ItemDraft[]>([blankItem(1)]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      const token = getStoredAccessToken();
      const res = await fetch('/api/classes', { headers: { Authorization: `Bearer ${token}` } });
      const body = await res.json();
      const list = (body.data ?? body.classes ?? []) as { id: string; name: string }[];
      setClasses(list.map((c) => ({ id: c.id, name: c.name })));
      if (list.length > 0) setClassId(list[0].id);
    })().catch(() => undefined);
  }, []);

  const patchItem = (idx: number, patch: Partial<ItemDraft>) => {
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  };

  const loadExample = () => {
    // 示例：王晗英作业1风格的参数化数制转换题——每生数值不同
    setItems([
      {
        id: 'q1',
        type: 'mcq',
        question: '十进制数 {n} 的BCD码是（ ）。',
        score: '10',
        options: ['{BCD(n)}B', '{BCD(n+1)}B', '{BCD(n+9)}B', '{BCD(n+16)}B'],
        answer: 0,
        blanks: [{ key: 'a', answer: '' }],
        reference: '',
        params: [{ name: 'n', min: '30', max: '83' }], // +16 余量：n+16 ≤ 99 不越 BCD 域
        showParams: true,
      },
      {
        id: 'q2',
        type: 'numeric',
        question: '有符号十进制数 {x} 的补码是（十六进制，带H后缀）。',
        score: '10',
        options: ['', '', '', ''],
        answer: 0,
        blanks: [{ key: 'a', answer: '{TC(x)}' }],
        reference: '',
        params: [{ name: 'x', min: '-99', max: '-1' }],
        showParams: true,
      },
    ]);
    setTitle((prev) => prev || '数制与编码练习');
  };

  const submit = async () => {
    setError('');
    if (!title.trim()) { setError('请填写作业标题'); return; }
    if (!classId) { setError('请选择班级'); return; }
    // 序列化 items
    const payloadItems = [];
    for (const it of items) {
      if (!it.question.trim()) { setError(`题目 ${it.id} 缺少题干`); return; }
      const score = parseFloat(it.score);
      if (!Number.isFinite(score) || score <= 0) { setError(`题目 ${it.id} 分值无效`); return; }
      const params = it.params
        .filter((p) => p.name.trim() !== '')
        .map((p) => ({ name: p.name.trim(), min: parseFloat(p.min), max: parseFloat(p.max) }));
      const base = {
        id: it.id,
        question: it.question,
        score,
        ...(params.length > 0 ? { params } : {}),
      };
      if (it.type === 'mcq') {
        const options = it.options.map((o) => o.trim()).filter((o) => o !== '');
        if (options.length < 2) { setError(`选择题 ${it.id} 至少需要 2 个选项`); return; }
        payloadItems.push({ ...base, type: 'mcq', options, answer: it.answer });
      } else if (it.type === 'numeric') {
        const blanks = it.blanks.filter((b) => b.key.trim() && b.answer.trim());
        if (blanks.length === 0) { setError(`填空题 ${it.id} 至少需要一个空位及答案`); return; }
        payloadItems.push({ ...base, type: 'numeric', blanks });
      } else {
        payloadItems.push({ ...base, type: 'subjective', reference: it.reference || undefined });
      }
    }

    setSubmitting(true);
    try {
      const token = getStoredAccessToken();
      const res = await fetch('/api/teacher/assignments', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim() || undefined,
          classId,
          deadline: deadline ? new Date(deadline).toISOString() : undefined,
          items: payloadItems,
          status: 'PUBLISHED',
        }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? '发布失败');
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : '发布失败');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-6">
      <div className="mb-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button onClick={onCancel} className="rounded-lg p-2 hover:bg-slate-100"><ArrowLeft className="h-5 w-5 text-slate-500" /></button>
          <h1 className="text-xl font-bold text-slate-800">布置作业</h1>
        </div>
        <button onClick={loadExample} className="flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-medium text-indigo-600 hover:bg-indigo-100">
          <Sparkles className="h-3.5 w-3.5" /> 载入参数化示例
        </button>
      </div>

      {/* 基本信息 */}
      <div className="mb-6 rounded-xl border border-slate-200 bg-white p-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-slate-600">标题 *</span>
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="如：作业1 数制与编码"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-400" />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-slate-600">面向班级 *</span>
            <select value={classId} onChange={(e) => setClassId(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-400">
              {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-slate-600">截止时间</span>
            <input type="datetime-local" value={deadline} onChange={(e) => setDeadline(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-400" />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-slate-600">说明（可选）</span>
            <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="答题要求、注意事项"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-400" />
          </label>
        </div>
      </div>

      {/* 题目编辑 */}
      <div className="space-y-4">
        {items.map((item, idx) => (
          <ItemEditor key={idx} item={item} index={idx} onPatch={(patch) => patchItem(idx, patch)}
            onRemove={() => setItems((prev) => prev.filter((_, i) => i !== idx))} />
        ))}
      </div>

      <div className="mt-4 flex items-center gap-3">
        <button
          onClick={() => setItems((prev) => [...prev, blankItem(prev.length + 1)])}
          className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-4 py-2 text-sm text-slate-600 hover:bg-slate-50"
        >
          <Plus className="h-4 w-4" /> 添加题目
        </button>
      </div>

      {error && <div className="mt-4 rounded-lg bg-rose-50 px-4 py-2 text-sm text-rose-600">{error}</div>}

      <div className="mt-6 flex items-center justify-end gap-3 border-t border-slate-100 pt-5">
        <button onClick={onCancel} className="rounded-lg px-4 py-2 text-sm text-slate-500 hover:bg-slate-100">取消</button>
        <button
          onClick={() => void submit()}
          disabled={submitting}
          className="flex items-center gap-2 rounded-lg bg-indigo-600 px-6 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
        >
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />} 发布作业
        </button>
      </div>
    </div>
  );
}

// ============ 单题编辑器 ============

function ItemEditor({
  item, index, onPatch, onRemove,
}: {
  item: ItemDraft;
  index: number;
  onPatch: (patch: Partial<ItemDraft>) => void;
  onRemove: () => void;
}) {
  const inputCls = 'w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-400';
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-slate-700">第 {index + 1} 题</span>
          <select value={item.type} onChange={(e) => onPatch({ type: e.target.value as ItemDraft['type'] })}
            className="rounded-lg border border-slate-200 px-2 py-1 text-xs outline-none">
            <option value="mcq">单选题</option>
            <option value="numeric">数值填空</option>
            <option value="subjective">主观简答</option>
          </select>
        </div>
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-1 text-xs text-slate-500">
            分值
            <input value={item.score} onChange={(e) => onPatch({ score: e.target.value })}
              className="w-14 rounded border border-slate-200 px-2 py-1 text-center text-xs outline-none" />
          </label>
          <button onClick={onRemove} className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-500">
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      <textarea value={item.question} onChange={(e) => onPatch({ question: e.target.value })}
        placeholder={item.type === 'mcq' ? '题干，支持 {n} 参数与 {BCD(n)} 表达式' : '题干'}
        rows={2} className={cn(inputCls, 'mb-3 resize-y')} />

      {item.type === 'mcq' && (
        <div className="space-y-2">
          {item.options.map((opt, oi) => (
            <div key={oi} className="flex items-center gap-2">
              <input type="radio" name={`ans-${index}`} checked={item.answer === oi} onChange={() => onPatch({ answer: oi })}
                className="h-4 w-4 accent-indigo-600" title="设为正确答案" />
              <input value={opt}
                onChange={(e) => onPatch({ options: item.options.map((o, i) => (i === oi ? e.target.value : o)) })}
                placeholder={`选项 ${String.fromCharCode(65 + oi)}（点左侧圆圈标为正确答案）`}
                className={inputCls} />
            </div>
          ))}
        </div>
      )}

      {item.type === 'numeric' && (
        <div className="space-y-2">
          {item.blanks.map((blank, bi) => (
            <div key={bi} className="flex items-center gap-2">
              <input value={blank.key}
                onChange={(e) => onPatch({ blanks: item.blanks.map((b, i) => (i === bi ? { ...b, key: e.target.value } : b)) })}
                placeholder="空位" className="w-16 rounded-lg border border-slate-200 px-2 py-2 text-center text-sm outline-none" />
              <input value={blank.answer}
                onChange={(e) => onPatch({ blanks: item.blanks.map((b, i) => (i === bi ? { ...b, answer: e.target.value } : b)) })}
                placeholder="标准答案，支持表达式如 {TC(x)}"
                className={inputCls} />
            </div>
          ))}
          <button onClick={() => onPatch({ blanks: [...item.blanks, { key: String.fromCharCode(97 + item.blanks.length), answer: '' }] })}
            className="text-xs text-indigo-500 hover:underline">+ 添加空位</button>
        </div>
      )}

      {item.type === 'subjective' && (
        <textarea value={item.reference} onChange={(e) => onPatch({ reference: e.target.value })}
          placeholder="参考答案（批改时对照用，学生不可见）" rows={2}
          className={cn(inputCls, 'resize-y')} />
      )}

      {/* 参数化折叠区 */}
      <div className="mt-3 border-t border-slate-100 pt-3">
        <button onClick={() => onPatch({ showParams: !item.showParams })}
          className="flex items-center gap-1 text-xs font-medium text-violet-600 hover:text-violet-700">
          {item.showParams ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          参数化防抄（每生数值不同）
        </button>
        {item.showParams && (
          <div className="mt-2 space-y-2 rounded-lg bg-violet-50/60 p-3">
            <p className="text-xs text-slate-500">
              题干/选项/答案中用 {'{参数名}'} 引用；可用函数：BCD(n)、TC(x)补码、HEX、四则运算。每位学生看到不同数值。
            </p>
            {item.params.map((p, pi) => (
              <div key={pi} className="flex items-center gap-2">
                <input value={p.name}
                  onChange={(e) => onPatch({ params: item.params.map((x, i) => (i === pi ? { ...x, name: e.target.value } : x)) })}
                  placeholder="名" className="w-16 rounded border border-slate-200 px-2 py-1 text-center text-xs outline-none" />
                <input value={p.min}
                  onChange={(e) => onPatch({ params: item.params.map((x, i) => (i === pi ? { ...x, min: e.target.value } : x)) })}
                  placeholder="最小" className="w-20 rounded border border-slate-200 px-2 py-1 text-center text-xs outline-none" />
                <span className="text-xs text-slate-400">~</span>
                <input value={p.max}
                  onChange={(e) => onPatch({ params: item.params.map((x, i) => (i === pi ? { ...x, max: e.target.value } : x)) })}
                  placeholder="最大" className="w-20 rounded border border-slate-200 px-2 py-1 text-center text-xs outline-none" />
                <button onClick={() => onPatch({ params: item.params.filter((_, i) => i !== pi) })}
                  className="text-xs text-slate-400 hover:text-rose-500">删除</button>
              </div>
            ))}
            <button onClick={() => onPatch({ params: [...item.params, { name: `n${item.params.length + 1}`, min: '10', max: '99' }] })}
              className="text-xs text-violet-600 hover:underline">+ 添加参数</button>
          </div>
        )}
      </div>
    </div>
  );
}

// ============ 详情+批改 ============

function DetailView({ detail, onBack, onRefresh }: { detail: DetailData; onBack: () => void; onRefresh: () => void }) {
  const [grading, setGrading] = useState<Record<string, { score: string; feedback: string }>>({});
  const [saving, setSaving] = useState('');
  const subjectiveItems = detail.items.filter((it) => it.type === 'subjective');
  const hasSubjective = subjectiveItems.length > 0;

  const grade = async (submissionId: string) => {
    const draft = grading[submissionId];
    if (!draft || draft.score.trim() === '') return;
    setSaving(submissionId);
    try {
      const token = getStoredAccessToken();
      const res = await fetch(`/api/teacher/assignments/${detail.id}/grade`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          submissionId,
          manualScore: parseFloat(draft.score),
          feedback: draft.feedback || undefined,
        }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? '批改失败');
      onRefresh();
    } catch (err) {
      alert(err instanceof Error ? err.message : '批改失败');
    } finally {
      setSaving('');
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-6">
      <div className="mb-5 flex items-center gap-3">
        <button onClick={onBack} className="rounded-lg p-2 hover:bg-slate-100"><ArrowLeft className="h-5 w-5 text-slate-500" /></button>
        <div>
          <h1 className="text-xl font-bold text-slate-800">{detail.title}</h1>
          <p className="text-sm text-slate-500">{detail.className} · 满分 {detail.totalScore} · 已交 {detail.submissions.length} · 未交 {detail.missingStudents.length}</p>
        </div>
      </div>

      {hasSubjective && (
        <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-700">
          含 {subjectiveItems.length} 道主观题：客观题已自动批改，主观题需在下方面人工给分。
        </div>
      )}

      <div className="space-y-3">
        {detail.submissions.map((sub) => {
          const name = sub.user.name ?? sub.user.username;
          const draft = grading[sub.id] ?? { score: '', feedback: '' };
          return (
            <div key={sub.id} className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <div className="font-medium text-slate-800">
                  {name} <span className="ml-1 text-xs text-slate-400">{sub.user.studentId ?? sub.user.username}</span>
                </div>
                <div className="flex items-center gap-2 text-sm">
                  {sub.objectiveScore !== null && (
                    <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs text-blue-600">客观 {sub.objectiveScore}</span>
                  )}
                  {sub.manualScore !== null && (
                    <span className="rounded-full bg-violet-50 px-2.5 py-0.5 text-xs text-violet-600">主观 {sub.manualScore}</span>
                  )}
                  {sub.totalScore !== null && (
                    <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-600">总分 {sub.totalScore}</span>
                  )}
                  <span className={cn('text-xs', sub.status === 'GRADED' ? 'text-emerald-500' : 'text-amber-500')}>
                    {sub.status === 'GRADED' ? '已批改' : '待批改'}
                  </span>
                </div>
              </div>

              {/* 主观题作答展示 */}
              {hasSubjective && (
                <div className="mt-3 space-y-2">
                  {subjectiveItems.map((it) => {
                    const ans = (sub.answers as Record<string, unknown>)[it.id];
                    return (
                      <div key={it.id} className="rounded-lg bg-slate-50 px-3 py-2">
                        <div className="text-xs font-medium text-slate-500">{it.question.slice(0, 60)}{it.question.length > 60 ? '…' : ''}（{it.score}分）</div>
                        <div className="mt-1 whitespace-pre-wrap text-sm text-slate-700">
                          {typeof ans === 'string' && ans.trim() ? ans : <span className="text-slate-300">（未作答）</span>}
                        </div>
                        {it.reference && <div className="mt-1 border-t border-slate-200 pt-1 text-xs text-slate-400">参考：{it.reference}</div>}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* 批改操作 */}
              {hasSubjective && sub.status !== 'GRADED' && (
                <div className="mt-3 flex items-center gap-2 border-t border-slate-100 pt-3">
                  <input
                    value={draft.score}
                    onChange={(e) => setGrading((prev) => ({ ...prev, [sub.id]: { ...draft, score: e.target.value } }))}
                    placeholder="主观分"
                    className="w-20 rounded-lg border border-slate-200 px-2 py-1.5 text-center text-sm outline-none focus:border-indigo-400"
                  />
                  <input
                    value={draft.feedback}
                    onChange={(e) => setGrading((prev) => ({ ...prev, [sub.id]: { ...draft, feedback: e.target.value } }))}
                    placeholder="评语（可选）"
                    className="flex-1 rounded-lg border border-slate-200 px-3 py-1.5 text-sm outline-none focus:border-indigo-400"
                  />
                  <button
                    onClick={() => void grade(sub.id)}
                    disabled={saving === sub.id}
                    className="flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-sm text-white hover:bg-indigo-700 disabled:opacity-50"
                  >
                    {saving === sub.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <PenSquare className="h-3.5 w-3.5" />}
                    批改
                  </button>
                </div>
              )}
              {sub.status === 'GRADED' && sub.feedback && (
                <div className="mt-2 text-xs text-slate-400">评语：{sub.feedback}</div>
              )}
            </div>
          );
        })}
      </div>

      {detail.missingStudents.length > 0 && (
        <div className="mt-6 rounded-xl border border-dashed border-slate-200 p-4">
          <div className="mb-2 text-sm font-medium text-slate-500">未提交（{detail.missingStudents.length}人）</div>
          <div className="flex flex-wrap gap-2">
            {detail.missingStudents.map((s) => (
              <span key={s.id} className="rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-500">
                {s.name ?? s.username}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
