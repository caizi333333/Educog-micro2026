'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  BarChart3,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  FileCheck2,
  ListChecks,
  Printer,
  RefreshCw,
  RotateCcw,
  Send,
  Target,
  XCircle,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/contexts/AuthContext';
import { getStoredAccessToken } from '@/lib/auth-storage';
import type { CourseCode } from '@/lib/course-scope';
import {
  ALIGNED_FOCUS,
  ALIGNED_PAPERS,
  getAlignedPapersByCourse,
  type AlignedItem,
  type AlignedPaper,
  type AlignedPaperId,
  type AlignedSection,
} from '@/lib/aligned-mock-papers';

type SavedPaperState = {
  mcqAnswers: Record<string, string>;
  mcqSubmitted: boolean;
  draftAnswers: Record<string, string>;
  revealedIds: string[];
  selfScores: Record<string, number>;
  finalSubmitted?: boolean;
};

type TeacherPaperStat = {
  paperId: string;
  distinctStudents: number;
  finalSubmissions: number;
  averageScore: number | null;
  medianScore: number | null;
};

type TeacherClassStat = {
  classId: string;
  className: string;
  rosterCount: number;
  distinctStudents: number;
  finalSubmissions: number;
  averageScore: number | null;
  medianScore: number | null;
  papers: TeacherPaperStat[];
};

const EMPTY_SAVED: SavedPaperState = {
  mcqAnswers: {},
  mcqSubmitted: false,
  draftAnswers: {},
  revealedIds: [],
  selfScores: {},
  finalSubmitted: false,
};

const PRINT_STYLES = `
@media print {
  @page {
    margin: 14mm;
  }
  html,
  body,
  .group\\/sidebar-wrapper,
  .edu-shell,
  main#main-content {
    background: #ffffff !important;
    background-image: none !important;
    color: #000000 !important;
  }
  .group\\/sidebar-wrapper {
    display: block !important;
    width: 100% !important;
  }
  a[href="#main-content"],
  .group\\/sidebar-wrapper > div.peer,
  [data-sidebar="sidebar"],
  .sidebar-gradient,
  .edu-shell > header,
  .edu-shell > footer,
  aside,
  footer,
  .am-print-hide {
    display: none !important;
    width: 0 !important;
  }
  .edu-shell,
  main#main-content {
    padding: 0 !important;
    margin: 0 !important;
    width: 100% !important;
    max-width: none !important;
  }
}
`;

const SECTION_META: Record<AlignedSection, { label: string; subtitle: string }> = {
  mcq: { label: '一、单项选择题', subtitle: '15 题 × 2 分 = 30 分' },
  short: { label: '二、简答题', subtitle: '2 题 × 5 分 = 10 分' },
  write: { label: '写汇编指令题', subtitle: '4 题 × 5 分 = 20 分' },
  read: { label: '三、读程序推演关键过程与终值', subtitle: '3 题 × 5 分 = 15 分' },
  comprehensive: { label: '四、综合应用/编程题', subtitle: '按步采分，写全公式与控制字' },
  drawing: { label: '五、作图题', subtitle: '1 题 × 10 分（含原理/参数说明）' },
};

const SECTION_ORDER: readonly AlignedSection[] = [
  'mcq',
  'short',
  'write',
  'read',
  'comprehensive',
  'drawing',
];

function sectionHeading(course: CourseCode, section: AlignedSection): { label: string; subtitle: string } {
  if (course === '0872' && section === 'write') {
    return { label: '二、汇编指令编写与步骤简述', subtitle: '4 题 × 5 分 = 20 分（指令 4 分 + 说明 1 分）' };
  }
  if (course === '3084' && section === 'write') {
    return { label: '三、根据要求写汇编指令', subtitle: '4 题 × 5 分 = 20 分' };
  }
  if (course === '0872' && section === 'comprehensive') {
    return { label: '四、综合编程题', subtitle: '15 分 + 10 分 = 25 分' };
  }
  if (course === '3084' && section === 'comprehensive') {
    return { label: '四、综合应用题', subtitle: '15 分 + 15 分 = 30 分' };
  }
  return SECTION_META[section];
}

function readSavedState(paperId: AlignedPaperId): SavedPaperState {
  if (typeof window === 'undefined') return EMPTY_SAVED;
  try {
    const raw = window.localStorage.getItem(`aligned-mock:${paperId}`);
    if (!raw) return EMPTY_SAVED;
    const parsed = JSON.parse(raw) as Partial<SavedPaperState>;
    return {
      mcqAnswers: parsed.mcqAnswers && typeof parsed.mcqAnswers === 'object' ? parsed.mcqAnswers : {},
      mcqSubmitted: Boolean(parsed.mcqSubmitted),
      draftAnswers: parsed.draftAnswers && typeof parsed.draftAnswers === 'object' ? parsed.draftAnswers : {},
      revealedIds: Array.isArray(parsed.revealedIds) ? parsed.revealedIds : [],
      selfScores: parsed.selfScores && typeof parsed.selfScores === 'object' ? parsed.selfScores : {},
      finalSubmitted: Boolean(parsed.finalSubmitted),
    };
  } catch {
    return EMPTY_SAVED;
  }
}

export function AlignedMockClient() {
  const { user, loading: authLoading } = useAuth();
  const [enrolledCourse, setEnrolledCourse] = useState<CourseCode | null>(null);
  const [className, setClassName] = useState<string | null>(null);
  const [previewCourse, setPreviewCourse] = useState<CourseCode>('0872');
  const [scopeLoaded, setScopeLoaded] = useState(false);
  const [activeSetIndex, setActiveSetIndex] = useState<0 | 1>(0);
  const [focusOpen, setFocusOpen] = useState(true);
  const [savedByPaper, setSavedByPaper] = useState<Partial<Record<AlignedPaperId, SavedPaperState>>>({});
  const [submitNotice, setSubmitNotice] = useState<string | null>(null);

  const [teacherStats, setTeacherStats] = useState<TeacherClassStat[] | null>(null);
  const [statsLoading, setStatsLoading] = useState(false);
  const [statsError, setStatsError] = useState<string | null>(null);

  const isTeacher = user?.role === 'TEACHER' || user?.role === 'ADMIN';

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch('/api/course-scope', { cache: 'no-store' });
        if (res.ok) {
          const payload = (await res.json()) as {
            data?: { courseCode?: string | null; className?: string | null };
          };
          const code = payload.data?.courseCode;
          const storedTeacherCourse = typeof window !== 'undefined'
            ? window.sessionStorage.getItem('aligned-mock:teacher-course')
            : null;
          if (active && (storedTeacherCourse === '0872' || storedTeacherCourse === '3084')) {
            setPreviewCourse(storedTeacherCourse);
          } else if (active && (code === '0872' || code === '3084')) {
            setPreviewCourse(code);
          }
          if (active && (code === '0872' || code === '3084')) {
            setEnrolledCourse(code);
            setClassName(payload.data?.className ?? null);
          }
        }
      } catch {
        /* 回退默认预览课程 */
      }
      if (active) setScopeLoaded(true);
    })();
    return (): void => {
      active = false;
    };
  }, []);

  const loadTeacherStats = useCallback(async () => {
    if (!isTeacher) return;
    setStatsLoading(true);
    setStatsError(null);
    try {
      const token = getStoredAccessToken();
      const res = await fetch('/api/teacher/aligned-mock-stats', {
        cache: 'no-store',
        credentials: 'same-origin',
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      if (!res.ok) {
        setStatsError(`暂未获取到完成数据（HTTP ${res.status}）`);
        return;
      }
      const payload = (await res.json()) as { classes?: TeacherClassStat[] };
      setTeacherStats(Array.isArray(payload.classes) ? payload.classes : []);
    } catch {
      setStatsError('网络异常，未能读取各班统计');
    } finally {
      setStatsLoading(false);
    }
  }, [isTeacher]);

  useEffect(() => {
    if (isTeacher && scopeLoaded) {
      void loadTeacherStats();
    }
  }, [isTeacher, loadTeacherStats, scopeLoaded]);

  const activeCourse: CourseCode = isTeacher ? previewCourse : (enrolledCourse ?? previewCourse);

  const coursePapers = useMemo(() => getAlignedPapersByCourse(activeCourse), [activeCourse]);
  const activePaper: AlignedPaper = coursePapers[activeSetIndex] ?? ALIGNED_PAPERS['c0872-s1'];
  const focusGroups = ALIGNED_FOCUS[activeCourse];

  useEffect(() => {
    setSavedByPaper((prev) => {
      if (prev[activePaper.id]) return prev;
      return { ...prev, [activePaper.id]: readSavedState(activePaper.id) };
    });
    setSubmitNotice(null);
  }, [activePaper.id]);

  const currentSaved: SavedPaperState = savedByPaper[activePaper.id] ?? EMPTY_SAVED;

  function updatePaperState(updater: (prev: SavedPaperState) => SavedPaperState): void {
    setSavedByPaper((prevMap) => {
      const base = prevMap[activePaper.id] ?? readSavedState(activePaper.id);
      const next = updater(base);
      try {
        window.localStorage.setItem(`aligned-mock:${activePaper.id}`, JSON.stringify(next));
      } catch {
        /* 忽略存储受限异常 */
      }
      return { ...prevMap, [activePaper.id]: next };
    });
  }

  const mcqItems = useMemo(
    () => activePaper.items.filter((it) => it.section === 'mcq'),
    [activePaper],
  );
  const subjectiveItems = useMemo(
    () => activePaper.items.filter((it) => it.section !== 'mcq'),
    [activePaper],
  );

  const mcqScore = useMemo(() => {
    if (!currentSaved.mcqSubmitted) return 0;
    return mcqItems.reduce(
      (sum, it) => sum + (currentSaved.mcqAnswers[it.id] === it.answer ? it.points : 0),
      0,
    );
  }, [currentSaved.mcqAnswers, currentSaved.mcqSubmitted, mcqItems]);

  const subjectiveSelfScore = useMemo(() => {
    return subjectiveItems.reduce((sum, it) => {
      const raw = currentSaved.selfScores[it.id] ?? 0;
      const clamped = Math.max(0, Math.min(it.points, Number.isFinite(raw) ? raw : 0));
      return sum + clamped;
    }, 0);
  }, [currentSaved.selfScores, subjectiveItems]);

  const totalScore = mcqScore + subjectiveSelfScore;
  const answeredMcqCount = mcqItems.filter((it) => Boolean(currentSaved.mcqAnswers[it.id])).length;

  function sendAlignedMockEvent(
    stage: 'mcq' | 'final',
    totalVal: number,
    mcqVal: number,
    selfVal: number,
  ): void {
    if (typeof window === 'undefined' || !user || isTeacher) return;
    const token = getStoredAccessToken();
    if (!token) return;
    fetch('/api/learning-events/batch', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        events: [
          {
            clientEventId: `aligned-mock:${activePaper.id}:${stage}:${Date.now()}`,
            eventType: 'ALIGNED_MOCK_SUBMIT',
            targetType: 'ALIGNED_MOCK',
            targetId: activePaper.id,
            progress: Math.max(0, Math.min(100, Math.round(totalVal))),
            metadata: {
              paperId: activePaper.id,
              course: activeCourse,
              mcqScore: mcqVal,
              selfScore: selfVal,
              stage,
            },
          },
        ],
      }),
    }).catch(() => {
      /* 本地作答记录不因网络波动丢失 */
    });
  }

  function handleSubmitMcq(): void {
    if (currentSaved.mcqSubmitted) return;
    const computedMcq = mcqItems.reduce(
      (sum, it) => sum + (currentSaved.mcqAnswers[it.id] === it.answer ? it.points : 0),
      0,
    );
    updatePaperState((prev) => ({ ...prev, mcqSubmitted: true }));
    sendAlignedMockEvent('mcq', computedMcq + subjectiveSelfScore, computedMcq, subjectiveSelfScore);
  }

  function handleSubmitFinalScore(): void {
    updatePaperState((prev) => ({ ...prev, finalSubmitted: true }));
    if (isTeacher || !user) {
      setSubmitNotice(`教师预览总分 ${totalScore} / 100（仅学生账号计入统计）`);
      return;
    }
    sendAlignedMockEvent('final', totalScore, mcqScore, subjectiveSelfScore);
    setSubmitNotice(`已上报本卷成绩：${totalScore} / 100`);
  }

  function toggleReveal(itemId: string): void {
    updatePaperState((prev) => {
      const exists = prev.revealedIds.includes(itemId);
      return {
        ...prev,
        revealedIds: exists ? prev.revealedIds.filter((id) => id !== itemId) : [...prev.revealedIds, itemId],
      };
    });
  }

  function handleSelfScoreChange(item: AlignedItem, rawValue: string): void {
    if (rawValue === '') {
      updatePaperState((prev) => {
        const nextScores = { ...prev.selfScores };
        delete nextScores[item.id];
        return { ...prev, selfScores: nextScores, finalSubmitted: false };
      });
      return;
    }
    const parsed = Number(rawValue);
    if (!Number.isFinite(parsed)) return;
    const clamped = Math.max(0, Math.min(item.points, parsed));
    updatePaperState((prev) => ({
      ...prev,
      selfScores: { ...prev.selfScores, [item.id]: clamped },
      finalSubmitted: false,
    }));
  }

  function resetCurrentPaper(): void {
    setSubmitNotice(null);
    updatePaperState(() => EMPTY_SAVED);
  }

  function handleCourseSelect(c: CourseCode): void {
    setPreviewCourse(c);
    try {
      window.sessionStorage.setItem('aligned-mock:teacher-course', c);
    } catch {
      /* 忽略存储受限异常 */
    }
  }

  if (authLoading || !scopeLoaded) {
    return (
      <div className="mx-auto flex min-h-[50vh] max-w-5xl items-center justify-center px-4">
        <p className="text-sm text-slate-400">正在载入对位模拟卷…</p>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 print:max-w-none print:bg-white print:p-0 print:text-black">
      <style>{PRINT_STYLES}</style>

      {/* 顶部返回与标题 */}
      <header className="mb-6">
        <div className="am-print-hide mb-3 flex flex-wrap items-center justify-between gap-2 print:hidden">
          <Link
            href="/final-prep"
            className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-300/25 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-cyan-200 transition hover:bg-cyan-300/10"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            返回期末直通
          </Link>

          <div className="flex flex-wrap items-center gap-2">
            {enrolledCourse && !isTeacher ? (
              <span className="rounded-full border border-emerald-300/30 bg-emerald-300/10 px-3 py-1 text-xs text-emerald-200">
                {className ?? ''} · {enrolledCourse} 班
              </span>
            ) : (
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-slate-400">{isTeacher ? '教师视角：' : '课程切换：'}</span>
                <div className="inline-flex items-center rounded-full border border-cyan-300/30 bg-white/[0.04] p-0.5 text-xs">
                  {(['0872', '3084'] as const).map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => handleCourseSelect(c)}
                      className={cn(
                        'min-h-7 rounded-full px-3 font-semibold transition',
                        activeCourse === c ? 'bg-cyan-300 text-[#001014]' : 'text-slate-300 hover:text-white',
                      )}
                    >
                      {c === '0872' ? '0872 智工' : '3084 机电'}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-300/30 bg-cyan-300/10 px-3 py-1.5 text-xs font-semibold text-cyan-100 transition hover:bg-cyan-300/20"
            >
              <Printer className="h-3.5 w-3.5" />
              打印空白卷
            </button>
          </div>
        </div>

        <div className="flex items-start gap-3">
          <span className="am-print-hide flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-cyan-300/25 bg-cyan-300/10 text-cyan-200 print:hidden">
            <Target className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-xl font-bold text-slate-50 print:text-black">
              {activeCourse} 对位模拟卷与重点清单（{activePaper.id}）
            </h1>
            <p className="mt-0.5 text-xs text-slate-300 print:text-neutral-700">
              按期末题型与考点分布编排的对位模拟卷（非原题）·考前一周优先完成
            </p>
          </div>
        </div>
      </header>

      {/* 教师专属：各班对位模拟完成情况 */}
      {isTeacher ? (
        <section
          aria-label="各班对位模拟完成情况"
          className="am-print-hide mb-6 rounded-2xl border border-emerald-400/25 bg-slate-900/75 p-4 sm:p-5 print:hidden"
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5 text-emerald-300" />
              <h2 className="text-base font-bold text-slate-50">各班对位模拟完成情况</h2>
            </div>
            <button
              type="button"
              onClick={() => void loadTeacherStats()}
              disabled={statsLoading}
              className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-xs text-slate-300 hover:text-white disabled:opacity-50"
            >
              <RefreshCw className={cn('h-3.5 w-3.5', statsLoading && 'animate-spin')} />
              刷新统计
            </button>
          </div>

          {statsError ? (
            <p className="text-xs text-amber-300">{statsError}</p>
          ) : teacherStats === null ? (
            <p className="text-xs text-slate-400">正在载入各班作答汇总…</p>
          ) : teacherStats.length === 0 ? (
            <p className="text-xs text-slate-400">当前学期暂无在册班级数据。</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[540px] border-collapse text-left text-xs text-slate-300">
                <thead>
                  <tr className="border-b border-white/10 text-slate-400">
                    <th className="py-2 pr-3 font-medium">班级</th>
                    <th className="py-2 pr-3 font-medium">在籍学生</th>
                    <th className="py-2 pr-3 font-medium">已参测人数</th>
                    <th className="py-2 pr-3 font-medium">提交总成绩次</th>
                    <th className="py-2 pr-3 font-medium">最新均分</th>
                    <th className="py-2 font-medium">中位分</th>
                  </tr>
                </thead>
                <tbody>
                  {teacherStats.map((cls) => (
                    <tr key={cls.classId} className="border-b border-white/5 last:border-0">
                      <td className="py-2 pr-3 font-semibold text-cyan-200">{cls.className}</td>
                      <td className="py-2 pr-3">{cls.rosterCount}</td>
                      <td className="py-2 pr-3">{cls.distinctStudents}</td>
                      <td className="py-2 pr-3">{cls.finalSubmissions}</td>
                      <td className="py-2 pr-3 font-mono text-emerald-200">
                        {cls.averageScore === null ? '—' : `${cls.averageScore} 分`}
                      </td>
                      <td className="py-2 font-mono text-amber-200">
                        {cls.medianScore === null ? '—' : `${cls.medianScore} 分`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : null}

      {/* 重点清单面板 */}
      <section
        aria-label="重点清单"
        className="am-print-hide mb-6 rounded-2xl border border-cyan-300/25 bg-slate-900/70 p-4 sm:p-5 print:hidden"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ListChecks className="h-5 w-5 text-cyan-300" />
            <h2 className="text-base font-bold text-slate-50">
              {activeCourse} 重点清单（先看考点与作答口诀，再下笔刷模拟）
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setFocusOpen((v) => !v)}
            className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-xs text-slate-300 hover:text-white"
          >
            {focusOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            {focusOpen ? '收起重点清单' : '展开重点清单'}
          </button>
        </div>

        {focusOpen ? (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {focusGroups.map((grp) => (
              <div
                key={grp.section}
                className="rounded-xl border border-white/10 bg-white/[0.03] p-3.5"
              >
                <h3 className="text-sm font-semibold text-cyan-200">{grp.section}</h3>
                <p className="mt-1 rounded bg-cyan-300/10 px-2 py-1 text-xs text-cyan-100">
                  {grp.advice}
                </p>
                <ul className="mt-2 space-y-1 text-xs text-slate-300">
                  {grp.points.map((pt) => (
                    <li key={pt} className="flex items-start gap-1.5">
                      <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-cyan-300" />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        ) : null}
      </section>

      {/* 模拟卷切换 Tabs + 总分看板 */}
      <div className="am-print-hide mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-slate-900/75 p-3.5 print:hidden">
        <div className="inline-flex rounded-xl border border-white/10 bg-white/[0.03] p-1">
          {coursePapers.map((p, idx) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setActiveSetIndex(idx as 0 | 1)}
              className={cn(
                'rounded-lg px-4 py-1.5 text-sm font-semibold transition',
                activeSetIndex === idx
                  ? 'bg-cyan-300 text-[#001014]'
                  : 'text-slate-300 hover:text-white',
              )}
            >
              {idx === 0 ? '对位模拟一' : '对位模拟二'}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="rounded-xl border border-cyan-300/25 bg-cyan-300/10 px-3.5 py-1.5 text-xs text-slate-200">
            客观题：
            <span className="font-bold text-cyan-200">
              {currentSaved.mcqSubmitted ? `${mcqScore} / 30` : '未交卷'}
            </span>
            <span className="mx-2 text-slate-500">|</span>
            主观自评：
            <span className="font-bold text-emerald-200">{subjectiveSelfScore} / 70</span>
            <span className="mx-2 text-slate-500">|</span>
            总分：
            <span className="text-sm font-bold text-amber-200">{totalScore} / 100</span>
          </div>

          {currentSaved.mcqSubmitted ? (
            <button
              type="button"
              onClick={handleSubmitFinalScore}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-400 px-3 py-1.5 text-xs font-bold text-[#00140d] transition hover:bg-emerald-300"
            >
              <Send className="h-3.5 w-3.5" />
              {currentSaved.finalSubmitted ? '再次提交本卷成绩' : '提交本卷成绩'}
            </button>
          ) : null}

          <button
            type="button"
            onClick={resetCurrentPaper}
            className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-xs text-slate-300 hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            清空重练
          </button>
        </div>

        {submitNotice ? (
          <p className="w-full text-right text-xs font-medium text-emerald-300">{submitNotice}</p>
        ) : null}
      </div>

      {/* 试卷标题（打印时呈现） */}
      <div className="mb-4 hidden border-b border-neutral-400 pb-2 print:block">
        <h2 className="text-lg font-bold text-black">{activePaper.title}</h2>
        <p className="mt-1 text-xs text-neutral-700">
          班级：______________  姓名：______________  学号：______________  满分：100 分
        </p>
      </div>

      {/* 按大题分区渲染 */}
      <div className="space-y-8">
        {SECTION_ORDER.map((section) => {
          const items = activePaper.items.filter((it) => it.section === section);
          if (items.length === 0) return null;
          const meta = sectionHeading(activeCourse, section);

          return (
            <section
              key={section}
              className="rounded-2xl border border-white/10 bg-slate-900/60 p-4 sm:p-5 print:border-0 print:bg-white print:p-0"
            >
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5 print:border-neutral-400">
                <div>
                  <h2 className="text-base font-bold text-slate-50 print:text-black">{meta.label}</h2>
                  <p className="text-xs text-slate-400 print:text-neutral-700">{meta.subtitle}</p>
                </div>
                {section === 'mcq' ? (
                  <button
                    type="button"
                    disabled={currentSaved.mcqSubmitted}
                    onClick={handleSubmitMcq}
                    className="am-print-hide inline-flex items-center gap-1.5 rounded-lg bg-cyan-300 px-3.5 py-1.5 text-xs font-bold text-[#001014] transition hover:bg-cyan-200 disabled:cursor-not-allowed disabled:opacity-60 print:hidden"
                  >
                    <FileCheck2 className="h-4 w-4" />
                    {currentSaved.mcqSubmitted
                      ? `已批改（${mcqScore}/30）`
                      : `交卷批改客观题（已选 ${answeredMcqCount}/15）`}
                  </button>
                ) : null}
              </div>

              <div className="space-y-5">
                {items.map((item) => {
                  const isMcq = item.section === 'mcq';
                  const selected = currentSaved.mcqAnswers[item.id];
                  const revealed = currentSaved.revealedIds.includes(item.id);
                  const draft = currentSaved.draftAnswers[item.id] ?? '';
                  const selfVal = currentSaved.selfScores[item.id];
                  const isMcqCorrect = isMcq && currentSaved.mcqSubmitted && selected === item.answer;

                  return (
                    <article
                      key={item.id}
                      className="rounded-xl border border-white/10 bg-white/[0.02] p-4 print:break-inside-avoid print:border-neutral-300 print:bg-white"
                    >
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded bg-cyan-300/15 px-2 py-0.5 text-xs font-bold text-cyan-200 print:bg-neutral-200 print:text-black">
                            第 {item.no} 题（{item.points} 分）
                          </span>
                          <span className="am-print-hide rounded border border-cyan-300/20 bg-white/[0.03] px-2 py-0.5 text-xs text-slate-300 print:hidden">
                            锁定考点：{item.focus}
                          </span>
                        </div>

                        {isMcq && currentSaved.mcqSubmitted ? (
                          <span
                            className={cn(
                              'am-print-hide inline-flex items-center gap-1 text-xs font-semibold print:hidden',
                              isMcqCorrect ? 'text-emerald-300' : 'text-rose-300',
                            )}
                          >
                            {isMcqCorrect ? (
                              <>
                                <CheckCircle2 className="h-4 w-4" /> +{item.points} 分
                              </>
                            ) : (
                              <>
                                <XCircle className="h-4 w-4" /> 0 分
                              </>
                            )}
                          </span>
                        ) : null}
                      </div>

                      <p className="whitespace-pre-line text-sm leading-relaxed text-slate-100 print:text-black">
                        {item.stem}
                      </p>

                      {item.code ? (
                        <pre className="mt-3 overflow-x-auto rounded-lg border border-white/10 bg-slate-950/90 p-3 font-mono text-xs leading-relaxed text-cyan-100 print:border-neutral-400 print:bg-neutral-50 print:text-black">
                          {item.code}
                        </pre>
                      ) : null}

                      {isMcq && item.options ? (
                        <div className="mt-3 grid gap-2 sm:grid-cols-2">
                          {item.options.map((opt, oIdx) => {
                            const letter = ['A', 'B', 'C', 'D'][oIdx] ?? 'A';
                            const checked = selected === opt;
                            const isAnswer = opt === item.answer;
                            return (
                              <button
                                key={opt}
                                type="button"
                                disabled={currentSaved.mcqSubmitted}
                                onClick={() =>
                                  updatePaperState((prev) => ({
                                    ...prev,
                                    mcqAnswers: { ...prev.mcqAnswers, [item.id]: opt },
                                  }))
                                }
                                className={cn(
                                  'flex items-start gap-2 rounded-lg border px-3 py-2 text-left text-xs transition print:border-neutral-300 print:bg-white print:text-black',
                                  currentSaved.mcqSubmitted && isAnswer
                                    ? 'border-emerald-400/60 bg-emerald-400/15 text-emerald-100'
                                    : currentSaved.mcqSubmitted && checked && !isAnswer
                                      ? 'border-rose-400/60 bg-rose-400/15 text-rose-100'
                                      : checked
                                        ? 'border-cyan-300 bg-cyan-300/15 text-cyan-50'
                                        : 'border-white/10 bg-white/[0.02] text-slate-300 hover:border-cyan-300/40 hover:text-white',
                                )}
                              >
                                <span className="font-bold">{letter}.</span>
                                <span>{opt}</span>
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="am-print-hide mt-3 space-y-3 print:hidden">
                          <textarea
                            rows={item.section === 'comprehensive' ? 5 : 3}
                            value={draft}
                            onChange={(e) =>
                              updatePaperState((prev) => ({
                                ...prev,
                                draftAnswers: { ...prev.draftAnswers, [item.id]: e.target.value },
                              }))
                            }
                            placeholder="先在此处手打思路/关键式/汇编代码，写完再翻牌对照采分步骤…"
                            className="w-full rounded-lg border border-white/15 bg-slate-950/70 p-2.5 font-mono text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-300/60 focus:outline-none"
                          />

                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => toggleReveal(item.id)}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-300/30 bg-cyan-300/10 px-3 py-1.5 text-xs font-semibold text-cyan-100 transition hover:bg-cyan-300/20"
                              >
                                {revealed ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                                {revealed ? '收起答案与评分步骤' : '翻看答案与评分步骤'}
                              </button>

                              {item.section === 'drawing' ? (
                                <Link
                                  href="/final-prep#drawings"
                                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-300/30 bg-emerald-300/10 px-2.5 py-1.5 text-xs text-emerald-200 hover:bg-emerald-300/20"
                                >
                                  <BookOpen className="h-3.5 w-3.5" />
                                  打开作图 10 分检查清单
                                </Link>
                              ) : null}
                            </div>

                            <label className="inline-flex items-center gap-1.5 text-xs text-slate-300">
                              <span>对照自评得分：</span>
                              <input
                                type="number"
                                min={0}
                                max={item.points}
                                step={0.5}
                                value={selfVal ?? ''}
                                onChange={(e) => handleSelfScoreChange(item, e.target.value)}
                                className="w-16 rounded border border-white/20 bg-slate-950 px-2 py-1 text-center font-mono text-xs text-emerald-200 focus:border-cyan-300 focus:outline-none"
                              />
                              <span className="text-slate-400">/ {item.points} 分</span>
                            </label>
                          </div>
                        </div>
                      )}

                      {/* 打印空白留白区（仅主观题显示在打印稿上） */}
                      {!isMcq ? (
                        <div className="mt-4 hidden min-h-[110px] border-t border-dashed border-neutral-300 pt-2 text-[11px] text-neutral-500 print:block">
                          作答区：
                        </div>
                      ) : null}

                      {/* 答案、分步评分要点与机理讲解 */}
                      {(isMcq && currentSaved.mcqSubmitted) || (!isMcq && revealed) ? (
                        <div className="am-print-hide mt-3 rounded-lg border border-emerald-400/25 bg-emerald-950/25 p-3 text-xs text-slate-200 print:hidden">
                          <div className="font-semibold text-emerald-200">
                            参考答案：
                            <pre className="mt-1 whitespace-pre-wrap font-mono text-xs font-normal text-emerald-100">
                              {item.answer}
                            </pre>
                          </div>
                          <div className="mt-2">
                            <span className="font-semibold text-cyan-200">评分细则与采分步：</span>
                            <ul className="mt-1 space-y-0.5 text-slate-300">
                              {item.steps.map((st) => (
                                <li key={st} className="flex items-start gap-1.5">
                                  <span className="text-cyan-300">·</span>
                                  <span>{st}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                          <p className="mt-2 border-t border-white/10 pt-2 text-slate-300">
                            <span className="font-semibold text-amber-200">原理解析：</span>
                            {item.explanation}
                          </p>
                        </div>
                      ) : null}
                    </article>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
