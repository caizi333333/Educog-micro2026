'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft, Plus, Trash2, Loader2, ClipboardList, Users, Clock,
  ChevronDown, ChevronUp, Sparkles, PenSquare, Printer, BookOpenCheck,
  Download, Eye, EyeOff, FileArchive, CheckCircle2, XCircle, FlaskConical, Copy, Check,
} from 'lucide-react';
import { getStoredAccessToken } from '@/lib/auth-storage';
import { useAuth } from '@/contexts/AuthContext';
import { cn } from '@/lib/utils';
import {
  gradeSubmission,
  injectLabTokens,
  resolveParams,
  toPublicItem,
  type AssignmentItem,
  type ItemGradeResult,
} from '@/lib/assignment-items';
import { ASSIGNMENT_PRESETS_0872, type AssignmentPreset0872 } from '@/lib/assignments-0872-presets';
import type { LabGate } from '@/lib/lab-gate';
import {
  buildClassArchiveHtml,
  buildStudentReceiptHtml,
  openPrintableHtml,
  type ArchiveScope,
} from '@/lib/assignment-archive';
import {
  downloadAllStudentsHtmlZip,
  downloadAllStudentsPdfZip,
  downloadStudentPdf,
} from '@/lib/assignment-pdf';
import { sanitizeArchiveFilename } from '@/lib/zip-store';

// ============ 类型 ============

type AssignmentRow = {
  id: string;
  title: string;
  status: string;
  deadline: string | null;
  totalScore: number;
  createdAt: string;
  classId?: string;
  className: string;
  submittedCount: number;
  enrolledCount: number;
};

type ClassOption = { id: string; name: string };

type ParamDraft = { name: string; min: string; max: string; step?: string };

type BlankDraft = { key: string; answer: string; tolerance?: number; acceptText?: string };

type ItemDraft = {
  id: string;
  type: 'mcq' | 'numeric' | 'subjective' | 'cloze';
  question: string;
  score: string;
  // mcq
  options: string[];
  answer: number;
  // numeric / cloze
  blanks: BlankDraft[];
  // cloze
  code: string;
  pick?: number;
  // subjective
  reference: string;
  // 参数化
  params: ParamDraft[];
  showParams: boolean;
  variants?: AssignmentItem['variants'];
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
  channel?: string;
  submittedAt: string;
  user: { id: string; name: string | null; username: string; studentId: string | null };
};

type LabRecordView = {
  experimentId: string;
  experimentTitle: string;
  completedAt: string | null;
  timeSpent: number | null;
  lastCode: string | null;
  score: number | null;
};

type DetailData = {
  id: string;
  title: string;
  description?: string | null;
  status: string;
  deadline?: string | null;
  totalScore: number;
  items: AssignmentItem[];
  className: string;
  courseName?: string | null;
  semester?: string | null;
  submissions: SubmissionRow[];
  gradeResultsBySubmission?: Record<string, ItemGradeResult[]>;
  missingStudents: { id: string; name: string | null; username: string; studentId: string | null }[];
  labGate?: { experimentIds: string[]; titles: string[]; minSeconds: number; minMinutes: number } | null;
  labRecordsBySubmission?: Record<string, LabRecordView | null>;
};

function toLocalDatetimeInput(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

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
    code: '',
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
  const { user } = useAuth();
  const [view, setView] = useState<'list' | 'create' | 'detail'>('list');
  const [rows, setRows] = useState<AssignmentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [detail, setDetail] = useState<DetailData | null>(null);
  const [showBatch0872, setShowBatch0872] = useState(false);
  const [batchClasses, setBatchClasses] = useState<ClassOption[]>([]);
  const [batchClassId, setBatchClassId] = useState('');
  const [batchStatus, setBatchStatus] = useState<'PUBLISHED' | 'DRAFT'>('PUBLISHED');
  const [batchDeadline, setBatchDeadline] = useState('');
  const [batchSaving, setBatchSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const token = getStoredAccessToken();
      const [res, classRes] = await Promise.all([
        fetch('/api/teacher/assignments', { headers: { Authorization: `Bearer ${token}` } }),
        fetch('/api/classes', { headers: { Authorization: `Bearer ${token}` } }),
      ]);
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? '加载失败');
      setRows(body.data);
      if (classRes.ok) {
        const classBody = await classRes.json();
        const list = (classBody.data ?? classBody.classes ?? []) as { id: string; name: string }[];
        setBatchClasses(list.map((c) => ({ id: c.id, name: c.name })));
        if (list.length > 0 && !batchClassId) {
          const preferred = list.find((c) => c.name.includes('0872') || c.name.includes('智工'));
          setBatchClassId((preferred ?? list[0]).id);
        }
      }
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : '加载失败');
    } finally {
      setLoading(false);
    }
  }, [batchClassId]);

  useEffect(() => { void load(); }, [load]);

  const batchImport0872 = async () => {
    if (!batchClassId) {
      setError('请先选择要下发作业的班级');
      return;
    }
    setBatchSaving(true);
    setError('');
    setNotice('');
    try {
      const token = getStoredAccessToken();
      const targetClassName = batchClasses.find((c) => c.id === batchClassId)?.name;
      const existingTitles = new Set(
        rows
          .filter((r) => (r.classId ? r.classId === batchClassId : r.className === targetClassName))
          .map((r) => r.title),
      );
      let imported = 0;
      let skipped = 0;
      // 批量导入只含 0872 理论作业 4 套；实验配套包（0872-lab56）走下方"载入预设"单独布置
      for (const preset of ASSIGNMENT_PRESETS_0872.filter((p) => p.key.startsWith('0872-hw'))) {
        if (existingTitles.has(preset.title)) {
          skipped += 1;
          continue;
        }
        const res = await fetch('/api/teacher/assignments', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: preset.title,
            description: preset.description,
            classId: batchClassId,
            deadline: batchDeadline ? new Date(batchDeadline).toISOString() : undefined,
            items: preset.items,
            status: batchStatus,
          }),
        });
        const body = await res.json();
        if (!res.ok) throw new Error(body.error ?? `导入 ${preset.title} 失败`);
        imported += 1;
      }
      setShowBatch0872(false);
      if (imported === 0) {
        setNotice(`所选班级已包含全部 4 套 0872 作业，无需重复导入（跳过 ${skipped} 套）`);
      } else {
        setNotice(
          `新导入 ${imported} 套 0872 自动批改作业${skipped > 0 ? `，跳过已存在 ${skipped} 套` : ''}（${batchStatus === 'PUBLISHED' ? '已发布' : '草稿'}）`,
        );
      }
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : '批量导入失败');
    } finally {
      setBatchSaving(false);
    }
  };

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
    return (
      <DetailView
        detail={detail}
        teacherName={user?.name ?? user?.username}
        onBack={() => { setView('list'); void load(); }}
        onRefresh={() => void openDetail(detail.id)}
        onDeleted={() => {
          setDetail(null);
          setView('list');
          setNotice(`已删除作业《${detail.title}》`);
          void load();
        }}
      />
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-foreground">作业管理</h1>
          <p className="mt-1 text-sm text-muted-foreground">布置参数化防抄作业（客观自动核分免人工批改）、一键导出带签字栏 PDF 归档</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowBatch0872((v) => !v)}
            className="flex min-h-10 items-center gap-1.5 rounded-lg border border-cyan-300/35 bg-cyan-300/10 px-3.5 py-2 text-xs font-medium text-cyan-100 hover:bg-cyan-300/20"
          >
            <BookOpenCheck className="h-4 w-4" /> 一键导入 0872 新大纲 4 套作业
          </button>
          <button
            type="button"
            onClick={() => setView('create')}
            className="flex min-h-10 items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            <Plus className="h-4 w-4" /> 布置作业
          </button>
        </div>
      </div>

      {showBatch0872 && (
        <div className="mb-5 rounded-xl border border-cyan-300/30 bg-[#0c121a] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-100">批量导入 0872《微控制器应用技术》新大纲 4 套自动批改作业</h2>
              <p className="mt-1 text-xs text-slate-400">
                含作业1（数制与80C51结构）、作业2（指令与汇编分析）、作业3（中断/定时/串口）、作业4（并行扩展/人机/Keil），每生独立防抄参数，交卷自动核分。
              </p>
            </div>
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <label className="block text-xs text-slate-300">
              <span className="mb-1 block text-slate-400">目标班级</span>
              <select
                value={batchClassId}
                onChange={(e) => setBatchClassId(e.target.value)}
                className="w-full rounded-lg border border-border bg-black/30 px-2.5 py-2 text-xs text-slate-100 outline-none"
              >
                {batchClasses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </label>
            <label className="block text-xs text-slate-300">
              <span className="mb-1 block text-slate-400">发布状态</span>
              <select
                value={batchStatus}
                onChange={(e) => setBatchStatus(e.target.value as 'PUBLISHED' | 'DRAFT')}
                className="w-full rounded-lg border border-border bg-black/30 px-2.5 py-2 text-xs text-slate-100 outline-none"
              >
                <option value="PUBLISHED">立即发布给学生</option>
                <option value="DRAFT">存为草稿稍后设置截止</option>
              </select>
            </label>
            <label className="block text-xs text-slate-300">
              <span className="mb-1 block text-slate-400">统一截止时间（可选）</span>
              <input
                type="datetime-local"
                value={batchDeadline}
                onChange={(e) => setBatchDeadline(e.target.value)}
                className="w-full rounded-lg border border-border bg-black/30 px-2.5 py-2 text-xs text-slate-100 outline-none"
              />
            </label>
          </div>
          <div className="mt-3 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowBatch0872(false)}
              className="rounded-lg border border-white/10 px-3 py-1.5 text-xs text-slate-300 hover:bg-white/5"
            >
              取消
            </button>
            <button
              type="button"
              disabled={batchSaving}
              onClick={() => void batchImport0872()}
              className="flex items-center gap-1.5 rounded-lg bg-cyan-300 px-4 py-1.5 text-xs font-semibold text-[#001014] hover:bg-cyan-200 disabled:opacity-50"
            >
              {batchSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              确认生成 4 套作业
            </button>
          </div>
        </div>
      )}

      {notice && <div className="mb-4 rounded-lg border border-emerald-400/30 bg-emerald-400/10 px-4 py-2 text-sm text-emerald-200">{notice}</div>}
      {error && <div className="mb-4 rounded-lg bg-rose-500/10 px-4 py-2 text-sm text-rose-400">{error}</div>}
      {loading ? (
        <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
      ) : rows.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border py-16 text-center text-sm text-muted-foreground">
          还没有布置过作业，点右上角「布置作业」开始
        </div>
      ) : (
        <div className="space-y-3">
          {rows.map((row) => (
            <button
              key={row.id}
              onClick={() => void openDetail(row.id)}
              className="w-full rounded-xl border border-border bg-card px-5 py-4 text-left transition hover:border-primary/50 hover:shadow-sm"
            >
              <div className="flex items-center justify-between">
                <div className="font-medium text-foreground">{row.title}</div>
                <span className={cn(
                  'rounded-full px-2.5 py-0.5 text-xs',
                  row.status === 'PUBLISHED' ? 'bg-emerald-500/10 text-emerald-500' : 'bg-muted text-muted-foreground',
                )}>
                  {row.status === 'PUBLISHED' ? '已发布' : row.status === 'DRAFT' ? '草稿' : '已关闭'}
                </span>
              </div>
              <div className="mt-2 flex items-center gap-4 text-xs text-muted-foreground">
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
  const [labGate, setLabGate] = useState<LabGate | null>(null);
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
        code: '',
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
        code: '',
        reference: '',
        params: [{ name: 'x', min: '-99', max: '-1' }],
        showParams: true,
      },
    ]);
    setTitle((prev) => prev || '数制与编码练习');
  };

  const loadPreset0872 = (preset: AssignmentPreset0872) => {
    setTitle(preset.title);
    setDescription(preset.description);
    setLabGate(preset.labGate ?? null);
    setItems(
      preset.items.map((it) => ({
        id: it.id,
        type: it.type,
        question: it.question,
        score: String(it.score),
        options: it.type === 'mcq' ? it.options : ['', '', '', ''],
        answer: it.type === 'mcq' ? it.answer : 0,
        blanks:
          it.type === 'numeric'
            ? it.blanks.map((b) => ({ key: b.key, answer: b.answer, tolerance: b.tolerance }))
            : it.type === 'cloze'
              ? it.blanks.map((b) => ({ key: b.key, answer: b.answer, tolerance: b.tolerance, acceptText: (b.accept ?? []).join('|') }))
              : [{ key: 'a', answer: '' }],
        code: it.type === 'cloze' ? it.code : '',
        pick: it.type === 'cloze' ? it.pick : undefined,
        reference: it.type === 'subjective' ? (it.reference ?? '') : '',
        params: (it.params ?? []).map((p) => ({
          name: p.name,
          min: String(p.min),
          max: String(p.max),
          step: p.step !== undefined ? String(p.step) : undefined,
        })),
        showParams: (it.params ?? []).length > 0,
        variants: it.variants,
      })),
    );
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
        .map((p) => ({
          name: p.name.trim(),
          min: parseFloat(p.min),
          max: parseFloat(p.max),
          ...(p.step && parseFloat(p.step) > 0 ? { step: parseFloat(p.step) } : {}),
        }));
      const base = {
        id: it.id,
        question: it.question,
        score,
        ...(params.length > 0 ? { params } : {}),
        ...(it.variants && it.variants.length > 0 ? { variants: it.variants } : {}),
      };
      if (it.type === 'mcq') {
        const options = it.options.map((o) => o.trim()).filter((o) => o !== '');
        if (options.length < 2) { setError(`选择题 ${it.id} 至少需要 2 个选项`); return; }
        payloadItems.push({ ...base, type: 'mcq', options, answer: it.answer });
      } else if (it.type === 'numeric') {
        const blanks = it.blanks.filter((b) => b.key.trim() && b.answer.trim());
        if (blanks.length === 0) { setError(`填空题 ${it.id} 至少需要一个空位及答案`); return; }
        payloadItems.push({ ...base, type: 'numeric', blanks });
      } else if (it.type === 'cloze') {
        if (!it.code.trim()) { setError(`代码挖空题 ${it.id} 缺少代码模板`); return; }
        const blanks = it.blanks
          .filter((b) => b.key.trim() && b.answer.trim())
          .map((b) => ({
            key: b.key,
            answer: b.answer,
            ...(b.tolerance !== undefined ? { tolerance: b.tolerance } : {}),
            ...(b.acceptText && b.acceptText.trim()
              ? { accept: b.acceptText.split('|').map((s) => s.trim()).filter(Boolean) }
              : {}),
          }));
        if (blanks.length === 0) { setError(`代码挖空题 ${it.id} 至少需要一个空位及答案`); return; }
        payloadItems.push({
          ...base,
          type: 'cloze',
          code: it.code,
          ...(it.pick && it.pick > 0 ? { pick: it.pick } : {}),
          blanks,
        });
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
          labGate: labGate ?? undefined,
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
      <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <button onClick={onCancel} className="rounded-lg p-2 hover:bg-muted"><ArrowLeft className="h-5 w-5 text-muted-foreground" /></button>
          <h1 className="text-xl font-bold text-foreground">布置作业</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            defaultValue=""
            onChange={(e) => {
              const found = ASSIGNMENT_PRESETS_0872.find((p) => p.key === e.target.value);
              if (found) loadPreset0872(found);
            }}
            className="rounded-lg border border-cyan-300/35 bg-cyan-300/10 px-3 py-1.5 text-xs font-medium text-cyan-100 outline-none"
          >
            <option value="" disabled>载入预设作业模板（大纲作业/实验配套）…</option>
            {ASSIGNMENT_PRESETS_0872.map((p) => (
              <option key={p.key} value={p.key}>{p.chapterRange} · {p.title}</option>
            ))}
          </select>
          <button onClick={loadExample} className="flex items-center gap-1.5 rounded-lg border border-primary/40 bg-primary/10 px-3 py-1.5 text-xs font-medium text-primary hover:bg-primary/15">
            <Sparkles className="h-3.5 w-3.5" /> 载入参数化示例
          </button>
        </div>
      </div>

      {/* 基本信息 */}
      <div className="mb-6 rounded-xl border border-border bg-card p-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-muted-foreground">标题 *</span>
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="如：作业1 数制与编码"
              className="w-full rounded-lg border border-border px-3 py-2 text-sm outline-none focus:border-primary" />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-muted-foreground">面向班级 *</span>
            <select value={classId} onChange={(e) => setClassId(e.target.value)}
              className="w-full rounded-lg border border-border px-3 py-2 text-sm outline-none focus:border-primary">
              {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-muted-foreground">截止时间</span>
            <input type="datetime-local" value={deadline} onChange={(e) => setDeadline(e.target.value)}
              className="w-full rounded-lg border border-border px-3 py-2 text-sm outline-none focus:border-primary" />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-muted-foreground">说明（可选）</span>
            <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="答题要求、注意事项"
              className="w-full rounded-lg border border-border px-3 py-2 text-sm outline-none focus:border-primary" />
          </label>
        </div>
        {labGate && (
          <div className="mt-4 flex flex-wrap items-center gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-300">
            <FlaskConical className="h-3.5 w-3.5" />
            <span>
              实验记录门禁已启用：学生须先完成 {labGate.experimentIds.join(' / ')}（用时 ≥ {Math.ceil(labGate.minSeconds / 60)} 分钟；工坊实验以引导完成回传为证据，旧仿真实验需有代码快照）才可提交。
            </span>
            <button type="button" onClick={() => setLabGate(null)} className="ml-auto text-amber-200/70 underline hover:text-amber-100">
              移除门禁
            </button>
          </div>
        )}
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
          className="flex items-center gap-1.5 rounded-lg border border-border px-4 py-2 text-sm text-muted-foreground hover:bg-muted/50"
        >
          <Plus className="h-4 w-4" /> 添加题目
        </button>
      </div>

      {error && <div className="mt-4 rounded-lg bg-rose-500/10 px-4 py-2 text-sm text-rose-400">{error}</div>}

      <div className="mt-6 flex items-center justify-end gap-3 border-t border-border pt-5">
        <button onClick={onCancel} className="rounded-lg px-4 py-2 text-sm text-muted-foreground hover:bg-muted">取消</button>
        <button
          onClick={() => void submit()}
          disabled={submitting}
          className="flex items-center gap-2 rounded-lg bg-primary px-6 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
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
  const inputCls = 'w-full rounded-lg border border-border px-3 py-2 text-sm outline-none focus:border-primary';
  return (
    <div className="rounded-xl border border-border bg-card p-5">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-foreground">第 {index + 1} 题</span>
          <select value={item.type} onChange={(e) => onPatch({ type: e.target.value as ItemDraft['type'] })}
            className="rounded-lg border border-border px-2 py-1 text-xs outline-none">
            <option value="mcq">单选题</option>
            <option value="numeric">数值填空</option>
            <option value="cloze">代码挖空</option>
            <option value="subjective">主观简答</option>
          </select>
          {item.variants && item.variants.length > 0 && (
            <span className="rounded-full bg-cyan-400/15 px-2 py-0.5 text-[11px] font-medium text-cyan-300">
              含 {item.variants.length + 1} 套同难度等价变体
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-1 text-xs text-muted-foreground">
            分值
            <input value={item.score} onChange={(e) => onPatch({ score: e.target.value })}
              className="w-14 rounded border border-border px-2 py-1 text-center text-xs outline-none" />
          </label>
          <button onClick={onRemove} className="rounded p-1.5 text-muted-foreground hover:bg-rose-500/10 hover:text-rose-400">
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
                className="h-4 w-4 accent-cyan-500" title="设为正确答案" />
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
                placeholder="空位" className="w-16 rounded-lg border border-border px-2 py-2 text-center text-sm outline-none" />
              <input value={blank.answer}
                onChange={(e) => onPatch({ blanks: item.blanks.map((b, i) => (i === bi ? { ...b, answer: e.target.value } : b)) })}
                placeholder="标准答案，支持表达式如 {TC(x)}"
                className={inputCls} />
            </div>
          ))}
          <button onClick={() => onPatch({ blanks: [...item.blanks, { key: String.fromCharCode(97 + item.blanks.length), answer: '' }] })}
            className="text-xs text-primary hover:underline">+ 添加空位</button>
        </div>
      )}

      {item.type === 'cloze' && (
        <div className="space-y-2">
          <textarea
            value={item.code}
            onChange={(e) => onPatch({ code: e.target.value })}
            placeholder={'代码模板：空位用 {{a}} {{b}} 双花括号标出，如 MOV TMOD, #{{a}}'}
            rows={8}
            className={cn(inputCls, 'resize-y font-mono text-xs')}
          />
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span>每生抽取空位数</span>
            <input
              value={item.pick !== undefined ? String(item.pick) : ''}
              onChange={(e) => {
                const v = e.target.value.trim();
                onPatch({ pick: v === '' ? undefined : Math.max(1, parseInt(v, 10) || 1) });
              }}
              placeholder="全部"
              className="w-16 rounded border border-border px-2 py-1 text-center text-xs outline-none"
            />
            <span>（留空=全部空位都考；填 N 则每人随机抽 N 个）</span>
          </div>
          {item.blanks.map((blank, bi) => (
            <div key={bi} className="flex items-center gap-2">
              <input value={blank.key}
                onChange={(e) => onPatch({ blanks: item.blanks.map((b, i) => (i === bi ? { ...b, key: e.target.value } : b)) })}
                placeholder="空位" className="w-16 rounded-lg border border-border px-2 py-2 text-center text-sm outline-none" />
              <input value={blank.answer}
                onChange={(e) => onPatch({ blanks: item.blanks.map((b, i) => (i === bi ? { ...b, answer: e.target.value } : b)) })}
                placeholder="参考答案，支持 {表达式}"
                className={inputCls} />
              <input value={blank.acceptText ?? ''}
                onChange={(e) => onPatch({ blanks: item.blanks.map((b, i) => (i === bi ? { ...b, acceptText: e.target.value } : b)) })}
                placeholder="等价写法|分隔"
                className={cn(inputCls, 'text-xs')} />
            </div>
          ))}
          <button onClick={() => onPatch({ blanks: [...item.blanks, { key: String.fromCharCode(97 + item.blanks.length), answer: '' }] })}
            className="text-xs text-primary hover:underline">+ 添加空位</button>
        </div>
      )}

      {item.type === 'subjective' && (
        <textarea value={item.reference} onChange={(e) => onPatch({ reference: e.target.value })}
          placeholder="参考答案（批改时对照用，学生不可见）" rows={2}
          className={cn(inputCls, 'resize-y')} />
      )}

      {/* 参数化折叠区 */}
      <div className="mt-3 border-t border-border pt-3">
        <button onClick={() => onPatch({ showParams: !item.showParams })}
          className="flex items-center gap-1 text-xs font-medium text-violet-400 hover:text-violet-400">
          {item.showParams ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          参数化防抄（每生数值不同）
        </button>
        {item.showParams && (
          <div className="mt-2 space-y-2 rounded-lg border border-violet-400/25 bg-violet-500/10 p-3">
            <p className="text-xs text-muted-foreground">
              题干/选项/答案中用 {'{参数名}'} 引用；可用函数：BCD(n)、TC(x)补码、HEX、四则运算。每位学生看到不同数值。
            </p>
            {item.params.map((p, pi) => (
              <div key={pi} className="flex items-center gap-2">
                <input value={p.name}
                  onChange={(e) => onPatch({ params: item.params.map((x, i) => (i === pi ? { ...x, name: e.target.value } : x)) })}
                  placeholder="名" className="w-16 rounded border border-border px-2 py-1 text-center text-xs outline-none" />
                <input value={p.min}
                  onChange={(e) => onPatch({ params: item.params.map((x, i) => (i === pi ? { ...x, min: e.target.value } : x)) })}
                  placeholder="最小" className="w-20 rounded border border-border px-2 py-1 text-center text-xs outline-none" />
                <span className="text-xs text-muted-foreground">~</span>
                <input value={p.max}
                  onChange={(e) => onPatch({ params: item.params.map((x, i) => (i === pi ? { ...x, max: e.target.value } : x)) })}
                  placeholder="最大" className="w-20 rounded border border-border px-2 py-1 text-center text-xs outline-none" />
                <button onClick={() => onPatch({ params: item.params.filter((_, i) => i !== pi) })}
                  className="text-xs text-muted-foreground hover:text-rose-400">删除</button>
              </div>
            ))}
            <button onClick={() => onPatch({ params: [...item.params, { name: `n${item.params.length + 1}`, min: '10', max: '99' }] })}
              className="text-xs text-violet-400 hover:underline">+ 添加参数</button>
          </div>
        )}
      </div>
    </div>
  );
}

// ============ 详情+批改 ============

function DetailView({
  detail,
  teacherName,
  onBack,
  onRefresh,
  onDeleted,
}: {
  detail: DetailData;
  teacherName?: string | null;
  onBack: () => void;
  onRefresh: () => void;
  onDeleted: () => void;
}) {
  const [grading, setGrading] = useState<Record<string, { score: string; feedback: string }>>({});
  const [saving, setSaving] = useState('');
  const [expandedSubIds, setExpandedSubIds] = useState<Record<string, boolean>>({});
  const [downloadingSubId, setDownloadingSubId] = useState('');
  const [zipProgress, setZipProgress] = useState<{ done: number; total: number; label: string } | null>(null);
  const [exportError, setExportError] = useState('');
  const [deadlineDraft, setDeadlineDraft] = useState(() => toLocalDatetimeInput(detail.deadline));
  const [updatingMeta, setUpdatingMeta] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [metaNotice, setMetaNotice] = useState('');
  const [paperForm, setPaperForm] = useState<{ userId: string; score: string; feedback: string }>({ userId: '', score: '', feedback: '' });
  const [paperSaving, setPaperSaving] = useState(false);
  const [copiedMissing, setCopiedMissing] = useState(false);
  const subjectiveItems = detail.items.filter((it) => it.type === 'subjective');
  const hasSubjective = subjectiveItems.length > 0;

  const copyMissingStudents = async () => {
    if (detail.missingStudents.length === 0) return;
    const lines = detail.missingStudents.map(
      (s, index) => `${index + 1}. ${s.name ?? s.username}${s.studentId ? `（${s.studentId}）` : ''}`,
    );
    const text = `【${detail.title}（${detail.className}）未提交名单（${detail.missingStudents.length}人）】\n${lines.join('\n')}`;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setCopiedMissing(true);
      setTimeout(() => setCopiedMissing(false), 2000);
    } catch {
      setExportError('复制未交名单失败，请手动选中名单复制');
    }
  };

  useEffect(() => {
    setDeadlineDraft(toLocalDatetimeInput(detail.deadline));
  }, [detail.id, detail.deadline]);

  const patchAssignment = async (payload: { status?: 'DRAFT' | 'PUBLISHED' | 'CLOSED'; deadline?: string | null }) => {
    setUpdatingMeta(true);
    setExportError('');
    setMetaNotice('');
    try {
      const token = getStoredAccessToken();
      const res = await fetch(`/api/teacher/assignments/${detail.id}`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? '更新失败');
      setMetaNotice('作业设置已更新');
      onRefresh();
    } catch (err) {
      setExportError(err instanceof Error ? err.message : '更新失败');
    } finally {
      setUpdatingMeta(false);
    }
  };

  const deleteAssignment = async () => {
    const count = detail.submissions.length;
    const msg = count > 0
      ? `该作业已有 ${count} 名学生提交记录！确认删除将同时清除这些已提交答卷且不可恢复，确定继续吗？`
      : `确认永久删除作业《${detail.title}》？`;
    if (!window.confirm(msg)) return;
    setDeleting(true);
    setExportError('');
    try {
      const token = getStoredAccessToken();
      const suffix = count > 0 ? '?force=1' : '';
      const res = await fetch(`/api/teacher/assignments/${detail.id}${suffix}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? '删除失败');
      onDeleted();
    } catch (err) {
      setExportError(err instanceof Error ? err.message : '删除失败');
    } finally {
      setDeleting(false);
    }
  };

  const fmtSubmitTime = (iso: string) => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };

  const archiveBase = {
    assignmentId: detail.id,
    title: detail.title,
    description: detail.description,
    className: detail.className,
    courseName: detail.courseName,
    semester: detail.semester,
    deadline: detail.deadline,
    totalScore: detail.totalScore,
    items: detail.items,
    submissions: detail.submissions,
    missingStudents: detail.missingStudents,
    teacherName,
  };

  const exportArchivePdf = (scope: ArchiveScope) => {
    const html = buildClassArchiveHtml({ ...archiveBase, scope });
    openPrintableHtml(html);
  };

  const handleDownloadPdfZip = async () => {
    setExportError('');
    setZipProgress({ done: 0, total: 1 + detail.submissions.length, label: '准备导出' });
    try {
      await downloadAllStudentsPdfZip(archiveBase, (done, total, label) => {
        setZipProgress({ done, total, label });
      });
    } catch (err) {
      setExportError(err instanceof Error ? err.message : '打包 PDF 失败，请改用「秒下 HTML (.zip)」或整班打印。');
    } finally {
      setZipProgress(null);
    }
  };

  const handleDownloadHtmlZip = () => {
    setExportError('');
    try {
      downloadAllStudentsHtmlZip(archiveBase);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : '导出 HTML 压缩包失败');
    }
  };

  const handleSingleStudentPdf = async (sub: SubmissionRow) => {
    setExportError('');
    setDownloadingSubId(sub.id);
    try {
      const stuCode = sanitizeArchiveFilename(sub.user.studentId ?? sub.user.username);
      const stuName = sanitizeArchiveFilename(sub.user.name ?? sub.user.username);
      const titlePart = sanitizeArchiveFilename(detail.title);
      await downloadStudentPdf(
        {
          assignmentId: detail.id,
          submissionId: sub.id,
          title: detail.title,
          className: detail.className,
          courseName: detail.courseName,
          semester: detail.semester,
          totalScore: detail.totalScore,
          items: detail.items,
          submission: sub,
          results: detail.gradeResultsBySubmission?.[sub.id],
          teacherName,
        },
        `${stuCode}_${stuName}_${titlePart}.pdf`,
      );
    } catch (err) {
      setExportError(err instanceof Error ? err.message : '生成个人 PDF 失败，请尝试右侧「打印」保存 PDF。');
    } finally {
      setDownloadingSubId('');
    }
  };

  const handleSingleStudentPrint = (sub: SubmissionRow) => {
    const html = buildStudentReceiptHtml({
      assignmentId: detail.id,
      submissionId: sub.id,
      title: detail.title,
      className: detail.className,
      courseName: detail.courseName,
      semester: detail.semester,
      totalScore: detail.totalScore,
      items: detail.items,
      submission: sub,
      results: detail.gradeResultsBySubmission?.[sub.id],
      teacherName,
    });
    openPrintableHtml(html);
  };

  const exportGradesCsv = () => {
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = [
      ['学号', '姓名', '客观分', '主观分', '总分', '渠道', '状态', '提交时间'],
      ...detail.submissions.map((s) => [
        s.user.studentId ?? s.user.username,
        s.user.name ?? s.user.username,
        s.objectiveScore ?? '',
        s.manualScore ?? '',
        s.totalScore ?? '',
        s.channel === 'paper' ? '线下纸质' : '线上提交',
        s.status === 'GRADED' ? '已批改' : '待批改',
        s.submittedAt ? new Date(s.submittedAt).toLocaleString('zh-CN') : '',
      ]),
      ...detail.missingStudents.map((s) => [
        s.studentId ?? s.username, s.name ?? s.username, '', '', '', '未交', '未交', '',
      ]),
    ];
    const csv = '﻿' + rows.map((r) => r.map(esc).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${sanitizeArchiveFilename(detail.title)}_成绩表.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const submitPaperEntry = async () => {
    if (!paperForm.userId) { setExportError('请选择要录入的学生'); return; }
    const score = parseFloat(paperForm.score);
    if (!Number.isFinite(score) || score < 0) { setExportError('请填写有效分数'); return; }
    setPaperSaving(true);
    setExportError('');
    try {
      const token = getStoredAccessToken();
      const res = await fetch(`/api/teacher/assignments/${detail.id}/paper`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: paperForm.userId,
          score,
          feedback: paperForm.feedback || undefined,
        }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? '录入失败');
      setPaperForm({ userId: '', score: '', feedback: '' });
      setMetaNotice('已录入线下纸质成绩');
      onRefresh();
    } catch (err) {
      setExportError(err instanceof Error ? err.message : '录入失败');
    } finally {
      setPaperSaving(false);
    }
  };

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
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <button onClick={onBack} className="rounded-lg p-2 hover:bg-muted"><ArrowLeft className="h-5 w-5 text-muted-foreground" /></button>
          <div>
            <h1 className="text-xl font-bold text-foreground">{detail.title}</h1>
            <p className="text-sm text-muted-foreground">{detail.className} · 满分 {detail.totalScore} · 已交 {detail.submissions.length} · 未交 {detail.missingStudents.length}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={Boolean(zipProgress) || detail.submissions.length === 0}
            title={detail.submissions.length === 0 ? '暂无学生提交，可使用右侧「汇总表打印」' : undefined}
            onClick={() => void handleDownloadPdfZip()}
            className="flex min-h-9 items-center gap-1.5 rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-50"
          >
            {zipProgress ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileArchive className="h-3.5 w-3.5" />}
            {zipProgress
              ? `正在生成 ${zipProgress.done}/${zipProgress.total}（${zipProgress.label}）…`
              : detail.submissions.length === 0
                ? '暂无提交 (每生 PDF)'
                : '打包下载每生 PDF (.zip)'}
          </button>
          <button
            type="button"
            disabled={Boolean(zipProgress) || detail.submissions.length === 0}
            title={detail.submissions.length === 0 ? '暂无学生提交，可使用右侧「汇总表打印」' : undefined}
            onClick={handleDownloadHtmlZip}
            className="flex min-h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted/60 disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5 text-cyan-300" /> 秒下每生答卷 HTML (.zip)
          </button>
          <button
            type="button"
            onClick={() => exportArchivePdf('summary')}
            className="flex min-h-9 items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/[0.09]"
          >
            <Printer className="h-3.5 w-3.5 text-cyan-300" /> 汇总表打印（含签字栏）
          </button>
          <button
            type="button"
            onClick={() => exportArchivePdf('sample')}
            className="flex min-h-9 items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/[0.09]"
          >
            <Printer className="h-3.5 w-3.5 text-emerald-300" /> 汇总 + 3份样卷打印
          </button>
          <button
            type="button"
            onClick={() => exportArchivePdf('all')}
            className="flex min-h-9 items-center gap-1.5 rounded-lg border border-cyan-300/35 bg-cyan-300/15 px-3 py-1.5 text-xs font-semibold text-cyan-100 hover:bg-cyan-300/25"
          >
            <Printer className="h-3.5 w-3.5" /> 整班合并打印 PDF
          </button>
          <button
            type="button"
            onClick={exportGradesCsv}
            className="flex min-h-9 items-center gap-1.5 rounded-lg border border-violet-400/35 bg-violet-500/10 px-3 py-1.5 text-xs font-medium text-violet-200 hover:bg-violet-500/20"
          >
            <Download className="h-3.5 w-3.5" /> 导出成绩 CSV（含渠道）
          </button>
        </div>
      </div>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card/60 px-4 py-3 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className={cn(
            'rounded-full px-2.5 py-0.5 font-medium',
            detail.status === 'PUBLISHED'
              ? 'bg-emerald-500/15 text-emerald-400'
              : detail.status === 'CLOSED'
                ? 'bg-rose-500/15 text-rose-300'
                : 'bg-amber-500/15 text-amber-300',
          )}>
            状态：{detail.status === 'PUBLISHED' ? '已发布' : detail.status === 'CLOSED' ? '已关闭' : '草稿'}
          </span>
          {detail.status !== 'PUBLISHED' ? (
            <button
              type="button"
              disabled={updatingMeta}
              onClick={() => void patchAssignment({ status: 'PUBLISHED' })}
              className="rounded-lg border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-1 text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-50"
            >
              立即发布给学生
            </button>
          ) : (
            <button
              type="button"
              disabled={updatingMeta}
              onClick={() => void patchAssignment({ status: 'CLOSED' })}
              className="rounded-lg border border-amber-400/35 bg-amber-500/10 px-2.5 py-1 text-amber-200 hover:bg-amber-500/20 disabled:opacity-50"
            >
              关闭提交
            </button>
          )}
          <span className="ml-1 text-muted-foreground">截止时间：</span>
          <input
            type="datetime-local"
            value={deadlineDraft}
            onChange={(e) => setDeadlineDraft(e.target.value)}
            className="rounded-lg border border-border bg-background px-2 py-1 text-xs text-foreground outline-none focus:border-primary"
          />
          <button
            type="button"
            disabled={updatingMeta}
            onClick={() => void patchAssignment({ deadline: deadlineDraft ? new Date(deadlineDraft).toISOString() : null })}
            className="rounded-lg border border-border px-2.5 py-1 text-foreground hover:bg-muted/60 disabled:opacity-50"
          >
            保存截止
          </button>
          {detail.deadline && (
            <button
              type="button"
              disabled={updatingMeta}
              onClick={() => void patchAssignment({ deadline: null })}
              className="rounded-lg border border-border px-2.5 py-1 text-muted-foreground hover:bg-muted/60 disabled:opacity-50"
            >
              清除截止
            </button>
          )}
        </div>
        <button
          type="button"
          disabled={deleting}
          onClick={() => void deleteAssignment()}
          className="flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-rose-300 hover:bg-rose-500/20 disabled:opacity-50"
        >
          {deleting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
          删除作业
        </button>
      </div>

      {metaNotice && (
        <div className="mb-4 rounded-lg border border-emerald-400/30 bg-emerald-400/10 px-4 py-2 text-xs text-emerald-200">
          {metaNotice}
        </div>
      )}

      {exportError && (
        <div className="mb-4 rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-2 text-xs text-rose-400">
          {exportError}
        </div>
      )}

      {hasSubjective && (
        <div className="mb-4 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-2 text-xs text-amber-400">
          含 {subjectiveItems.length} 道主观题：客观题已自动批改，主观题需在下方面人工给分。
        </div>
      )}

      <div className="space-y-3">
        {detail.submissions.map((sub) => {
          const name = sub.user.name ?? sub.user.username;
          const draft = grading[sub.id] ?? { score: '', feedback: '' };
          const isExpanded = Boolean(expandedSubIds[sub.id]);
          const isDownloadingThis = downloadingSubId === sub.id;
          const labRec: LabRecordView | null = detail.labRecordsBySubmission?.[sub.id] ?? null;
          const results = isExpanded
            ? (detail.gradeResultsBySubmission?.[sub.id]
                ?? gradeSubmission(detail.items, detail.id, sub.userId, sub.answers).results)
            : [];
          const resultMap = new Map(results.map((r) => [r.itemId, r]));

          return (
            <div key={sub.id} className="rounded-xl border border-border bg-card p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium text-foreground">{name}</span>
                  <span className="text-xs text-muted-foreground">{sub.user.studentId ?? sub.user.username}</span>
                  <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">
                    提交 {fmtSubmitTime(sub.submittedAt)}
                  </span>
                  {sub.channel === 'paper' && (
                    <span className="rounded-full border border-amber-400/40 bg-amber-400/10 px-2 py-0.5 text-[11px] font-medium text-amber-300">
                      线下纸质录入
                    </span>
                  )}
                  <span className="rounded-full border border-cyan-400/25 bg-cyan-400/10 px-2 py-0.5 text-[11px] font-mono text-cyan-300">
                    异卷核验 {sub.id.slice(-6).toUpperCase()}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  {sub.objectiveScore !== null && (
                    <span className="rounded-full bg-cyan-400/10 px-2.5 py-0.5 text-xs text-cyan-300">客观 {sub.objectiveScore}</span>
                  )}
                  {sub.manualScore !== null && (
                    <span className="rounded-full bg-violet-400/10 px-2.5 py-0.5 text-xs text-violet-300">主观 {sub.manualScore}</span>
                  )}
                  {sub.totalScore !== null && (
                    <span className="rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-xs font-semibold text-emerald-500">总分 {sub.totalScore}</span>
                  )}
                  <span className={cn('text-xs', sub.status === 'GRADED' ? 'text-emerald-500' : 'text-amber-500')}>
                    {sub.status === 'GRADED' ? '已批改' : '待批改'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setExpandedSubIds((prev) => ({ ...prev, [sub.id]: !prev[sub.id] }))}
                    className="flex min-h-8 items-center gap-1 rounded-lg border border-border px-2.5 py-1 text-xs text-foreground hover:bg-muted/60"
                  >
                    {isExpanded ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    {isExpanded ? '收起答卷' : '查看答卷'}
                  </button>
                  <button
                    type="button"
                    disabled={isDownloadingThis || Boolean(zipProgress)}
                    onClick={() => void handleSingleStudentPdf(sub)}
                    className="flex min-h-8 items-center gap-1 rounded-lg border border-cyan-400/35 bg-cyan-500/10 px-2.5 py-1 text-xs font-medium text-cyan-200 hover:bg-cyan-500/20 disabled:opacity-50"
                  >
                    {isDownloadingThis ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
                    下载 PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSingleStudentPrint(sub)}
                    className="flex min-h-8 items-center gap-1 rounded-lg border border-border px-2.5 py-1 text-xs text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                  >
                    <Printer className="h-3.5 w-3.5" /> 打印
                  </button>
                </div>
              </div>

              {/* 实验记录卡：门禁作业显示该生仿真留痕，便于对照报告内容 */}
              {detail.labGate && (
                <div className="mt-3 rounded-lg border border-cyan-400/25 bg-cyan-400/5 px-3 py-2 text-xs">
                  {(() => {
                    const rec = labRec;
                    if (!rec) {
                      return (
                        <span className="text-amber-400">
                          未查到合格实验记录（{detail.labGate.titles.join(' / ')}）——报告可能为纯线上补交，请重点核对。
                        </span>
                      );
                    }
                    const mins = rec.timeSpent ? Math.round(rec.timeSpent / 60) : 0;
                    const qualified = (rec.timeSpent ?? 0) >= detail.labGate!.minSeconds;
                    return (
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-cyan-200">
                        <FlaskConical className="h-3.5 w-3.5" />
                        <span className="font-medium">{rec.experimentTitle}</span>
                        <span>用时 {mins} 分钟{qualified ? '' : '（低于门禁要求）'}</span>
                        {rec.completedAt && <span>完成于 {fmtSubmitTime(rec.completedAt)}</span>}
                        {rec.score !== null && <span>实验分 {rec.score}</span>}
                        {rec.lastCode && (
                          <details className="w-full">
                            <summary className="cursor-pointer text-cyan-300/80 hover:text-cyan-200">
                              查看提交时代码快照（{rec.lastCode.split('\n').length} 行）
                            </summary>
                            <pre className="mt-1 max-h-48 overflow-auto rounded bg-black/40 p-2 font-mono text-[11px] text-slate-200">
                              {rec.lastCode}
                            </pre>
                          </details>
                        )}
                      </div>
                    );
                  })()}
                </div>
              )}

              {isExpanded && (
                <div className="mt-4 overflow-x-auto rounded-lg border border-border bg-muted/20 p-3">
                  <div className="mb-2 flex items-center justify-between text-xs text-muted-foreground">
                    <span>以下为系统按 {name}（{sub.user.studentId ?? sub.user.username}）学号抽取的实得变体与参数卷明细：</span>
                  </div>
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-border text-muted-foreground">
                        <th className="w-12 py-1.5 pr-2">题号</th>
                        <th className="py-1.5 pr-3">实得题目（含个人变体/参数）</th>
                        <th className="w-36 py-1.5 pr-3">学生作答</th>
                        <th className="w-36 py-1.5 pr-3">参考答案</th>
                        <th className="w-20 py-1.5 text-right">得分</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/60">
                      {detail.items.map((item, idx) => {
                        const resolvedParams = resolveParams(item, sub.userId, detail.id);
                        const pub = toPublicItem(item, resolvedParams, { userId: sub.userId, assignmentId: detail.id });
                        const grade = resultMap.get(item.id);
                        const rawAns = (sub.answers as Record<string, unknown>)[item.id];
                        let gotText = '（未作答）';
                        let expText = '—';

                        if (pub.type === 'mcq') {
                          const chosen = typeof rawAns === 'number' ? rawAns : parseInt(String(rawAns ?? ''), 10);
                          if (!Number.isNaN(chosen) && pub.options[chosen] !== undefined) {
                            gotText = `${String.fromCharCode(65 + chosen)}. ${pub.options[chosen]}`;
                          }
                          if (grade?.correctOption !== undefined && pub.options[grade.correctOption] !== undefined) {
                            expText = `${String.fromCharCode(65 + grade.correctOption)}. ${pub.options[grade.correctOption]}`;
                          }
                        } else if (pub.type === 'numeric' || pub.type === 'cloze') {
                          const ansObj = typeof rawAns === 'object' && rawAns !== null ? (rawAns as Record<string, unknown>) : {};
                          const blanks = grade?.blanks ?? [];
                          if (blanks.length > 0) {
                            gotText = blanks.map((b) => `(${b.key}) ${String(ansObj[b.key] ?? '未填')}`).join('；');
                            expText = blanks.map((b) => `(${b.key}) ${b.expected}`).join('；');
                          }
                        } else {
                          gotText = typeof rawAns === 'string' && rawAns.trim() ? rawAns : '（未作答）';
                          expText = item.type === 'subjective' && item.reference ? item.reference : '教师评定';
                        }

                        const earned = grade?.earned ?? 0;
                        const ok = grade?.autoGraded ? earned >= item.score : null;

                        return (
                          <tr key={item.id} className="align-top">
                            <td className="py-2 pr-2 font-mono text-muted-foreground">{idx + 1}</td>
                            <td className="py-2 pr-3">
                              <div className="whitespace-pre-wrap text-foreground">{injectLabTokens(pub.question, labRec)}</div>
                              {pub.type === 'mcq' && (
                                <div className="mt-1 space-y-0.5 text-[11px] text-muted-foreground">
                                  {pub.options.map((opt, oi) => (
                                    <div key={oi}>{String.fromCharCode(65 + oi)}. {opt}</div>
                                  ))}
                                </div>
                              )}
                              {pub.type === 'cloze' && (
                                <pre className="mt-1 overflow-x-auto whitespace-pre-wrap rounded bg-black/30 p-2 font-mono text-[11px] text-slate-300">
                                  {pub.code}
                                </pre>
                              )}
                            </td>
                            <td className="py-2 pr-3 whitespace-pre-wrap text-foreground">{gotText}</td>
                            <td className="py-2 pr-3 whitespace-pre-wrap text-muted-foreground">{expText}</td>
                            <td className="py-2 text-right font-mono">
                              <span className="inline-flex items-center gap-1">
                                {ok === true && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />}
                                {ok === false && <XCircle className="h-3.5 w-3.5 text-rose-400" />}
                                {earned}/{item.score}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {/* 主观题作答展示 */}
              {hasSubjective && (
                <div className="mt-3 space-y-2">
                  {subjectiveItems.map((it) => {
                    const ans = (sub.answers as Record<string, unknown>)[it.id];
                    const pubSub = toPublicItem(it, resolveParams(it, sub.userId, detail.id), { userId: sub.userId, assignmentId: detail.id });
                    const stem = injectLabTokens(pubSub.question, labRec);
                    return (
                      <div key={it.id} className="rounded-lg bg-muted/50 px-3 py-2">
                        <div className="text-xs font-medium text-muted-foreground">{stem.slice(0, 60)}{stem.length > 60 ? '…' : ''}（{it.score}分）</div>
                        <div className="mt-1 whitespace-pre-wrap text-sm text-foreground">
                          {typeof ans === 'string' && ans.trim() ? ans : <span className="text-muted-foreground">（未作答）</span>}
                        </div>
                        {it.reference && <div className="mt-1 border-t border-border pt-1 text-xs text-muted-foreground">参考：{it.reference}</div>}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* 批改操作 */}
              {hasSubjective && sub.status !== 'GRADED' && (
                <div className="mt-3 flex items-center gap-2 border-t border-border pt-3">
                  <input
                    value={draft.score}
                    onChange={(e) => setGrading((prev) => ({ ...prev, [sub.id]: { ...draft, score: e.target.value } }))}
                    placeholder="主观分"
                    className="w-20 rounded-lg border border-border px-2 py-1.5 text-center text-sm outline-none focus:border-primary"
                  />
                  <input
                    value={draft.feedback}
                    onChange={(e) => setGrading((prev) => ({ ...prev, [sub.id]: { ...draft, feedback: e.target.value } }))}
                    placeholder="评语（可选）"
                    className="flex-1 rounded-lg border border-border px-3 py-1.5 text-sm outline-none focus:border-primary"
                  />
                  <button
                    onClick={() => void grade(sub.id)}
                    disabled={saving === sub.id}
                    className="flex items-center gap-1 rounded-lg bg-primary px-3 py-1.5 text-sm text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                  >
                    {saving === sub.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <PenSquare className="h-3.5 w-3.5" />}
                    批改
                  </button>
                </div>
              )}
              {sub.status === 'GRADED' && sub.feedback && (
                <div className="mt-2 text-xs text-muted-foreground">评语：{sub.feedback}</div>
              )}
            </div>
          );
        })}
      </div>

      {detail.missingStudents.length > 0 && (
        <div className="mt-6 rounded-xl border border-dashed border-border p-4">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div className="text-sm font-medium text-muted-foreground">未提交（{detail.missingStudents.length}人）</div>
            <button
              type="button"
              onClick={() => void copyMissingStudents()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 py-1 text-xs font-medium text-foreground hover:bg-muted"
            >
              {copiedMissing ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedMissing ? '已复制未交名单' : '复制未交名单'}
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {detail.missingStudents.map((s) => (
              <span key={s.id} className="rounded-full bg-muted px-2.5 py-1 text-xs text-muted-foreground">
                {s.name ?? s.username}{s.studentId ? ` · ${s.studentId}` : ''}
              </span>
            ))}
          </div>
          {/* 线下纸质卷录入：学生交了纸质报告的，教师在此直接给定成绩 */}
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-3 text-xs">
            <span className="font-medium text-foreground">录入线下纸质成绩：</span>
            <select
              value={paperForm.userId}
              onChange={(e) => setPaperForm((p) => ({ ...p, userId: e.target.value }))}
              className="rounded-lg border border-border bg-background px-2 py-1.5 text-xs outline-none"
            >
              <option value="">选择学生…</option>
              {detail.missingStudents.map((s) => (
                <option key={s.id} value={s.id}>{s.name ?? s.username}（{s.studentId ?? s.username}）</option>
              ))}
            </select>
            <input
              value={paperForm.score}
              onChange={(e) => setPaperForm((p) => ({ ...p, score: e.target.value }))}
              placeholder={`总分(≤${detail.totalScore})`}
              className="w-24 rounded-lg border border-border bg-background px-2 py-1.5 text-center text-xs outline-none"
            />
            <input
              value={paperForm.feedback}
              onChange={(e) => setPaperForm((p) => ({ ...p, feedback: e.target.value }))}
              placeholder="评语（可选）"
              className="w-48 rounded-lg border border-border bg-background px-2 py-1.5 text-xs outline-none"
            />
            <button
              type="button"
              disabled={paperSaving}
              onClick={() => void submitPaperEntry()}
              className="rounded-lg bg-amber-500/20 px-3 py-1.5 text-xs font-medium text-amber-200 hover:bg-amber-500/30 disabled:opacity-50"
            >
              {paperSaving ? '录入中…' : '录入'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
