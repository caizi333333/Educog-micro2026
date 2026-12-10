
'use client';

import { useState, useMemo, useEffect, useRef } from 'react';
import { SHOW_DATA_PROVENANCE_NOTICE } from '@/lib/env';
import { WORKSHOP_PRIMARY } from '@/lib/workshop-rollout';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { z } from 'zod';
import type { PublicQuestion, QuestionSource } from '@/lib/quiz-data';
import { knowledgePoints } from '@/lib/knowledge-points';
import {
  ADDRESSING_QUIZ_ID,
  ADDRESSING_REMEDIATION_STEP_ID,
  ADDRESSING_TOPIC_ID,
  AI_LITERACY_QUIZ_ID,
  AI_LITERACY_TOPIC_ID,
  getModuleIdForChapter,
} from '@/lib/lesson-tasks';
import {
  FINAL_OBJECTIVE_CHOICE_COUNT,
  FINAL_OBJECTIVE_QUIZ_ID,
  FINAL_OBJECTIVE_SEED_PATTERN,
  FINAL_OBJECTIVE_TOPIC_ID,
} from '@/lib/final-objective-sample';
import { examTagFor } from '@/lib/exam-scope';
import type { CourseCode } from '@/lib/course-scope';
import { Button } from '@/components/ui/button';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import {
  ArrowRight,
  BarChart4,
  BookCopy,
  Check,
  CheckCircle,
  ChevronDown,
  ChevronsLeft,
  ChevronsRight,
  ClipboardCheck,
  Flag,
  Flame,
  GitBranch,
  LayoutGrid,
  Lightbulb,
  ListChecks,
  Loader2,
  RotateCcw,
  Sparkles,
  Target,
  XCircle,
  Zap,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { processAchievementResponse } from '@/hooks/use-achievement-notifications';
import { getStoredAccessToken } from '@/lib/auth-storage';

type AnswersState = Record<string, string>;
type ScorePerKa = { [ka: string]: { correct: number; total: number; score: number } };
type QuestionResult = {
  correct: boolean; correctAnswer: string; explanation?: string;
  source?: QuestionSource;
};

function QuestionExplanation({ result }: { result?: QuestionResult }): React.ReactNode {
  if (!result?.explanation) return null;
  const source = result.source;
  const guideIsValid = source?.kind === 'guide' && /^(exp0[1-9]|proj0[1-4])$/.test(source.experimentId)
    && typeof source.section === 'string' && Boolean(source.section.trim())
    && source.page === undefined && source.url === `/simulation?experiment=${source.experimentId}&view=guide`;
  const slideIsValid = source && (source.kind === undefined || source.kind === 'slide')
    && Number.isInteger(source.page) && source.page > 0 && source.page <= 167
    && source.url === `/resources/course/course-slides.pdf#page=${source.page}`;
  return (
    <div className="mt-3 border-t border-white/[0.08] pt-3 text-sm leading-6 text-slate-300">
      <p><span className="font-medium text-slate-100">解析：</span>{result.explanation}</p>
      {(guideIsValid || slideIsValid) && source && <a href={source.url} target="_blank" rel="noreferrer" className="mt-2 inline-flex min-h-11 items-center text-xs text-cyan-200 underline underline-offset-4">对照{source.title} · {source.kind === 'guide' ? `“${source.section}”` : `PDF第${source.page}页`}</a>}
    </div>
  );
}
type QuizDataProvenance = {
  mode: 'DEMO' | 'REAL' | 'MIXED';
  label: string;
  note: string;
};
type QuizEvidence = {
  dataProvenance: QuizDataProvenance;
  asOf: string;
  sampleSize: { questions: number; answered?: number };
};
type SubmissionResult = {
  ownerId?: string;
  attemptId: string;
  quizId: string;
  score: number;
  totalQuestions: number;
  correctAnswers: number;
  weakAreas: string[];
  scoresByKA: ScorePerKa;
  questionResults: Record<string, QuestionResult>;
  duplicate?: boolean;
};
type ReceiptReview = {
  order: 'recorded' | 'unavailable';
  questions: Array<{
    id: number;
    question: PublicQuestion | null;
    questionSource: 'snapshot' | 'current-bank' | 'unavailable';
    selectedAnswer: string | null;
    supplement?: { explanation: string; source: QuestionSource };
  }>;
};
type VerifiedReceipt = SubmissionResult & { review?: ReceiptReview };

function SubmittedQuestionReview({ receipt }: { receipt: VerifiedReceipt }): React.JSX.Element {
  const [onlyIncorrect, setOnlyIncorrect] = useState(false);
  const review = receipt.review;
  if (!review) {
    return <p className="mt-5 text-sm leading-6 text-amber-100" role="status">本次回执的作答详情不足，暂时只能查看原成绩摘要。</p>;
  }
  const orderedQuestions = review.order === 'recorded'
    ? review.questions
    : [...review.questions].sort((a, b) => a.id - b.id);
  const incorrectQuestions = orderedQuestions.filter((item) => receipt.questionResults[String(item.id)]?.correct === false);
  const visibleQuestions = onlyIncorrect ? incorrectQuestions : orderedQuestions;
  return (
    <section id="submitted-question-review" aria-labelledby="submitted-question-review-title" className="mt-6 border-t border-white/[0.1] pt-5">
      <h2 id="submitted-question-review-title" className="text-lg font-semibold text-slate-50">本次作答与错题回看</h2>
      <p className="mt-2 text-sm leading-6 text-slate-400">仅供回看，不会修改原作答或再次交卷；原判分、正确答案及原有解析按回执显示，当前课程补充说明另行标注。</p>
      <p className="mt-2 text-sm text-slate-400">
        {review.order === 'recorded' ? '以下按已保存的原作答题序显示。' : '原作答题序未保存，以下按题号排列。'}
      </p>
      {orderedQuestions.some((item) => item.questionSource === 'current-bank') && (
        <p className="mt-2 text-sm leading-6 text-amber-100">部分原题干未保存，标注的题干和选项按当前题库回看；原判分、正确答案和原有解析仍来自原回执。</p>
      )}
      {orderedQuestions.length !== receipt.totalQuestions && (
        <p className="mt-2 text-sm text-amber-100" role="status">原回执共 {receipt.totalQuestions} 题，目前可定位 {orderedQuestions.length} 条作答详情，其余详情不足。</p>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        <Button type="button" aria-pressed={!onlyIncorrect} onClick={() => setOnlyIncorrect(false)} className="min-h-11 border border-white/[0.12] bg-white/[0.04] text-slate-100">查看全部（{orderedQuestions.length}）</Button>
        <Button type="button" aria-pressed={onlyIncorrect} onClick={() => setOnlyIncorrect(true)} className="min-h-11 border border-white/[0.12] bg-white/[0.04] text-slate-100">只看错题（{incorrectQuestions.length}）</Button>
      </div>
      <div className="mt-4 space-y-4">
        {visibleQuestions.map((item) => {
          const result = receipt.questionResults[String(item.id)];
          const question = item.question;
          return (
            <article key={item.id} aria-labelledby={`receipt-question-${item.id}`} className="rounded-md border border-white/[0.1] bg-black/20 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 id={`receipt-question-${item.id}`} className="font-semibold text-slate-100">
                  {review.order === 'recorded' ? `原第 ${orderedQuestions.indexOf(item) + 1} 题（题号 ${item.id}）` : `题号 ${item.id}`}
                </h3>
                <span className={cn('text-xs', result?.correct ? 'text-emerald-200' : 'text-amber-100')}>
                  原判分：{result ? result.correct ? '答对' : '未答对' : '未保存'}
                </span>
              </div>
              {question ? (
                <>
                  {item.questionSource === 'current-bank' && <p className="mt-2 text-xs text-amber-100">题干与选项：按当前题库回看</p>}
                  <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-200">{question.questionText}</p>
                  {question.type === 'multiple-choice' ? (
                    <ul className="mt-3 space-y-2 text-sm text-slate-300">
                      {question.options.map((option, index) => <li key={`${index}-${option}`} className="rounded border border-white/[0.08] px-3 py-2">{option}</li>)}
                    </ul>
                  ) : <pre className="mt-3 overflow-auto whitespace-pre-wrap rounded border border-white/[0.08] p-3 text-sm text-slate-300">{question.code}</pre>}
                </>
              ) : <p className="mt-3 text-sm text-amber-100">本题题干暂不可用；保留本题原作答与判分。</p>}
              <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                <div className="rounded border border-white/[0.08] p-3"><dt className="text-slate-500">你的原选择</dt><dd className="mt-1 whitespace-pre-wrap break-words text-slate-100">{item.selectedAnswer === null ? '原选择未保存' : item.selectedAnswer === '' ? '未作答' : item.selectedAnswer}</dd></div>
                <div className="rounded border border-emerald-300/15 p-3"><dt className="text-slate-500">原回执正确答案</dt><dd className="mt-1 whitespace-pre-wrap break-words text-emerald-200">{result?.correctAnswer || '原正确答案未保存'}</dd></div>
              </dl>
              <QuestionExplanation result={result} />
              {result && !result.explanation && item.supplement && (
                <div className="mt-4 rounded border border-cyan-300/20 bg-cyan-300/[0.05] p-3">
                  <h4 className="text-sm font-medium text-cyan-100">当前课程补充说明（原回执未保存解析）</h4>
                  <QuestionExplanation result={{ ...result, explanation: item.supplement.explanation, source: item.supplement.source }} />
                </div>
              )}
            </article>
          );
        })}
        {onlyIncorrect && visibleQuestions.length === 0 && <p className="text-sm text-slate-300">已保存的逐题判分中没有错题。</p>}
      </div>
    </section>
  );
}

const publicQuestionSchema = z.discriminatedUnion('type', [
  z.object({
    id: z.number().int(),
    type: z.literal('multiple-choice'),
    questionText: z.string(),
    options: z.array(z.string()),
    ka: z.string(),
    chapter: z.number().int(),
  }),
  z.object({
    id: z.number().int(),
    type: z.literal('code-completion'),
    questionText: z.string(),
    code: z.string(),
    ka: z.string(),
    chapter: z.number().int(),
  }),
]);

const dataProvenanceSchema = z.object({
  mode: z.enum(['DEMO', 'REAL', 'MIXED']),
  label: z.string().min(1),
  note: z.string().min(1),
});

const quizEvidenceSchema = z.object({
  dataProvenance: dataProvenanceSchema,
  asOf: z.string().datetime(),
  sampleSize: z.object({
    questions: z.number().int().nonnegative(),
    answered: z.number().int().nonnegative().optional(),
  }),
});

const questionsResponseSchema = quizEvidenceSchema.extend({
  data: z.array(publicQuestionSchema),
  extensionHidden: z.number().int().nonnegative().optional(),
});

const scorePerKaSchema = z.record(z.string(), z.object({
  correct: z.number().int().min(0),
  total: z.number().int().min(0),
  score: z.number().min(0).max(100),
}));

const questionSourceSchema = z.union([
  z.object({ kind: z.literal('slide').optional(), title: z.string(), page: z.number().int().positive(), url: z.string() }),
  z.object({ kind: z.literal('guide'), title: z.string(), experimentId: z.string(), section: z.string(), url: z.string(), page: z.never().optional() }),
]);

const submissionResultSchema = z.object({
  ownerId: z.string().min(1).optional(),
  attemptId: z.string().min(1).max(128),
  quizId: z.string().min(1).max(128),
  score: z.number().min(0).max(100),
  totalQuestions: z.number().int().min(0),
  correctAnswers: z.number().int().min(0),
  weakAreas: z.array(z.string()),
  scoresByKA: scorePerKaSchema,
  questionResults: z.record(z.string(), z.object({
    correct: z.boolean(),
    correctAnswer: z.string(),
    explanation: z.string().optional(),
    source: questionSourceSchema.optional(),
  })),
  duplicate: z.boolean().optional(),
});

const submissionResponseSchema = submissionResultSchema.merge(quizEvidenceSchema).extend({
  success: z.literal(true),
  ownerId: z.string().min(1),
});

const verifiedReceiptResponseSchema = quizEvidenceSchema.extend({
  success: z.literal(true),
  receipt: submissionResultSchema.extend({
    ownerId: z.string().min(1),
    assessmentMode: z.enum(['initial', 'retest']),
    pathId: z.string().nullable(),
    review: z.object({
      order: z.enum(['recorded', 'unavailable']),
      questions: z.array(z.object({
        id: z.number().int(),
        question: publicQuestionSchema.nullable(),
        questionSource: z.enum(['snapshot', 'current-bank', 'unavailable']),
        selectedAnswer: z.string().nullable(),
        supplement: z.object({ explanation: z.string().min(1), source: questionSourceSchema }).optional(),
      }).refine((item) => item.question === null || item.question.id === item.id)),
    }).refine((review) => new Set(review.questions.map((item) => item.id)).size === review.questions.length).optional(),
  }),
});

const pendingSubmissionSchema = z.object({
  attemptId: z.string().min(8).max(128),
  quizId: z.string(),
  assessmentMode: z.enum(['initial', 'retest']),
  pathId: z.string().nullable(),
  body: z.string().min(1),
  createdAt: z.string(),
});

type PendingSubmission = z.infer<typeof pendingSubmissionSchema>;

const QUIZ_SUBMIT_TIMEOUT_MS = 20_000;
const QUIZ_RECEIPT_TIMEOUT_MS = 15_000;
const QUIZ_QUESTIONS_TIMEOUT_MS = 15_000;
const PENDING_SUBMISSION_MAX_AGE_MS = 24 * 60 * 60 * 1000;

class QuizRequestTimeoutError extends Error {
  constructor() {
    super('测评请求超时');
    this.name = 'QuizRequestTimeoutError';
  }
}

async function fetchQuizRequest(
  input: RequestInfo | URL,
  init: RequestInit,
  timeoutMs: number,
): Promise<{ ok: boolean; status: number; json: () => Promise<unknown> }> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(input, { ...init, signal: controller.signal });
    const data: unknown = await response.json().catch((error: unknown) => {
      if (controller.signal.aborted) throw error;
      return {};
    });
    return { ok: response.ok, status: response.status, json: async () => data };
  } catch (error) {
    if (controller.signal.aborted) throw new QuizRequestTimeoutError();
    throw error;
  } finally {
    window.clearTimeout(timeoutId);
  }
}

function isRetryableSubmissionStatus(status: number): boolean {
  return status === 408 || status === 425 || status === 429 || status >= 500;
}

function getAccessTokenSafely(): string | null {
  try {
    return getStoredAccessToken();
  } catch {
    return null;
  }
}

const savedProgressSchema = z.object({
  currentQuestionIndex: z.number().int().optional(),
  answerStatus: z.record(z.string(), z.enum(['correct', 'incorrect'])).optional(),
  questionOrderIds: z.array(z.number().int()).optional(),
  timestamp: z.string().optional(),
});

function errorMessageOf(value: unknown, fallback: string): string {
  if (typeof value !== 'object' || value === null) return fallback;
  const error = (value as Record<string, unknown>).error;
  return typeof error === 'string' && error.trim() ? error : fallback;
}

const HIERARCHICAL_ID = /^\d+(\.\d+)*$/;
const KP_NAME_BY_ID: Record<string, { name: string; chapter: number; level: number }> = ((): Record<string, { name: string; chapter: number; level: number }> => {
  const m: Record<string, { name: string; chapter: number; level: number }> = {};
  for (const p of knowledgePoints) m[p.id] = { name: p.name, chapter: p.chapter, level: p.level };
  return m;
})();

// Render the `ka` field. If it matches a knowledge-graph node id (e.g. '7.4.3'),
// surface as a clickable chip linking to /knowledge-graph?node=id and prefix
// the chip text with the resolved node name. Otherwise render as plain text.
function KaChip({ ka, className }: { ka: string; className?: string }): React.JSX.Element {
  if (!HIERARCHICAL_ID.test(ka)) {
    return <span className={cn('font-medium text-slate-100', className)}>{ka}</span>;
  }
  const node = KP_NAME_BY_ID[ka];
  return (
    <Link
      href={`/knowledge-graph?node=${encodeURIComponent(ka)}`}
      target="_blank"
      rel="noreferrer"
      className={cn(
        'inline-flex min-h-11 items-center gap-1 rounded-md border border-cyan-300/30 bg-cyan-300/[0.08] px-3 py-2 text-xs text-cyan-100 hover:border-cyan-300/50 hover:bg-cyan-300/[0.14]',
        className,
      )}
      title={node ? `CH${node.chapter} · L${node.level} · 点击在知识图谱中查看` : `节点 ${ka}`}
    >
      <span className="font-mono opacity-70">#{ka}</span>
      {node && <span>{node.name}</span>}
    </Link>
  );
}

function QuizEvidenceBanner({ evidence }: { evidence: QuizEvidence | null }): React.JSX.Element | null {
  if (!SHOW_DATA_PROVENANCE_NOTICE) return null;
  if (!evidence) {
    return (
      <div role="status" className="rounded-md border border-cyan-300/20 bg-cyan-300/[0.07] px-4 py-3 text-xs text-cyan-50/75">
        正在核验题集身份、截止时间和样本量…
      </div>
    );
  }
  const { dataProvenance } = evidence;
  return (
    <div
      role="note"
      className={cn(
        'rounded-md border px-4 py-3',
        dataProvenance.mode === 'REAL'
          ? 'border-emerald-300/25 bg-emerald-300/[0.08] text-emerald-50'
          : 'border-amber-300/25 bg-amber-300/[0.08] text-amber-50',
      )}
    >
      <div className="text-sm font-semibold">{dataProvenance.label}</div>
      <p className="mt-1 text-xs leading-5 opacity-80">{dataProvenance.note}</p>
    </div>
  );
}

// 判定前归一化：忽略大小写、压缩空白（含换行）为单空格、去掉逗号后的空格，
// 使 "MOVC A, @A+DPTR" 与 "MOVC A,@A+DPTR" 等价
// Fisher-Yates shuffle algorithm
const shuffleArray = (array: PublicQuestion[]): PublicQuestion[] => {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j]!, shuffled[i]!];
  }
  return shuffled;
};

function safeStorageGet(key: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeStorageSet(key: string, value: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    window.localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function safeStorageRemove(key: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Storage may be unavailable in private or restricted browser contexts.
  }
}

function safeStorageGetWithMigration(targetKey: string, anonymousKey?: string): string | null {
  const stored = safeStorageGet(targetKey);
  if (stored !== null) {
    if (anonymousKey && anonymousKey !== targetKey) safeStorageRemove(anonymousKey);
    return stored;
  }
  if (!anonymousKey || anonymousKey === targetKey) return null;
  const anonymousDraft = safeStorageGet(anonymousKey);
  if (anonymousDraft === null) return null;
  if (safeStorageSet(targetKey, anonymousDraft)) safeStorageRemove(anonymousKey);
  return anonymousDraft;
}

export function QuizClient(): React.JSX.Element {
  const { user } = useAuth();
  const currentUserIdRef = useRef(user?.id);
  currentUserIdRef.current = user?.id;
  const { toast } = useToast();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [quizQuestions, setQuizQuestions] = useState<PublicQuestion[]>([]);
  const [shuffledQuestions, setShuffledQuestions] = useState<PublicQuestion[]>([]);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState<AnswersState>({});
  const [answerStatus, setAnswerStatus] = useState<{ [key: number]: 'correct' | 'incorrect' }>({});
  const [showResults, setShowResults] = useState(false);
  const [submissionResult, setSubmissionResult] = useState<SubmissionResult | null>(null);
  const [submittedReceipt, setSubmittedReceipt] = useState<VerifiedReceipt | null>(null);
  const [receiptEvidence, setReceiptEvidence] = useState<QuizEvidence | null>(null);
  const [showReceiptReview, setShowReceiptReview] = useState(false);
  const [receiptVerificationStatus, setReceiptVerificationStatus] = useState<'checking' | 'ready' | 'error'>('checking');
  const [receiptVerificationError, setReceiptVerificationError] = useState<string | null>(null);
  const [receiptVerificationAttempt, setReceiptVerificationAttempt] = useState(0);
  const [questionLoadError, setQuestionLoadError] = useState<string | null>(null);
  const [quizEvidence, setQuizEvidence] = useState<QuizEvidence | null>(null);
  const [courseCode, setCourseCode] = useState<CourseCode | null>(null);
  const [showExtension, setShowExtension] = useState(false);
  const [extensionHiddenCount, setExtensionHiddenCount] = useState(0);
  const [isGeneratingPlan, setIsGeneratingPlan] = useState(false);
  const [isSavingResults, setIsSavingResults] = useState(false);
  const [hasPendingSubmission, setHasPendingSubmission] = useState(false);
  const [flaggedIds, setFlaggedIds] = useState<Record<number, true>>({});
  const [autoAdvance, setAutoAdvance] = useState(false);
  const [questionLimit, setQuestionLimit] = useState<5 | 10 | 'all'>(10);
  const [confirmEarlySubmit, setConfirmEarlySubmit] = useState(false);
  const [reviewFilter, setReviewFilter] = useState<'missed' | 'all' | 'correct'>('missed');
  const startedAtRef = useRef(Date.now());
  const skipNextAnswerSaveRef = useRef(true);
  const attemptIdRef = useRef<string | null>(null);
  const submissionInFlightRef = useRef(false);
  const submissionVersionRef = useRef(0);
  const pendingSubmissionRef = useRef<PendingSubmission | null>(null);
  const questionHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const autoAdvanceTimerRef = useRef<number | null>(null);
  const questionPoolRef = useRef<PublicQuestion[]>([]);
  const keydownHandlerRef = useRef<(e: KeyboardEvent) => void>(() => {});

  // ?chapter=N filters the quiz to that chapter only. Preserved across the
  // session so navigation between questions doesn't drop the filter.
  const rawTopicFilter = searchParams?.get('topic') ?? null;
  const rawModeFilter = searchParams?.get('mode') ?? null;
  const rawChapterFilter = searchParams?.get('chapter') ?? null;
  const rawSeedFilter = searchParams?.get('seed') ?? null;
  const requestedAttemptId = searchParams?.get('attemptId') ?? null;
  const filterValidationError = useMemo((): string | null => {
    if (requestedAttemptId !== null && (requestedAttemptId.trim().length === 0 || requestedAttemptId.length > 128)) {
      return '测评回看链接中的回执编号无效，请返回任务页重新进入。';
    }
    if (rawTopicFilter !== null && rawTopicFilter !== ADDRESSING_TOPIC_ID && rawTopicFilter !== AI_LITERACY_TOPIC_ID && rawTopicFilter !== FINAL_OBJECTIVE_TOPIC_ID) {
      return '测评链接中的主题参数无效，请返回任务页重新进入。';
    }
    if (rawModeFilter !== null && rawModeFilter !== 'initial' && rawModeFilter !== 'retest') {
      return '测评链接中的阶段参数无效，请返回任务页重新进入。';
    }
    if (rawModeFilter !== null && rawTopicFilter !== ADDRESSING_TOPIC_ID) {
      return '测评阶段必须与专项主题同时使用，请返回任务页重新进入。';
    }
    if (rawTopicFilter !== null && rawChapterFilter !== null) {
      return '专项测评与章节测评不能同时进入，请返回任务页重新选择。';
    }
    if (rawChapterFilter !== null) {
      const chapter = Number(rawChapterFilter);
      if (!Number.isInteger(chapter) || chapter < 1 || chapter > 10) {
        return '测评链接中的章节编号无效，请返回课程页重新进入。';
      }
    }
    if (rawSeedFilter !== null && rawTopicFilter !== FINAL_OBJECTIVE_TOPIC_ID) {
      return '组卷编号只能与期末客观模拟同时使用。';
    }
    if (rawSeedFilter !== null && !FINAL_OBJECTIVE_SEED_PATTERN.test(rawSeedFilter)) {
      return '测评链接中的组卷编号无效，请重新组卷。';
    }
    return null;
  }, [rawChapterFilter, rawModeFilter, rawTopicFilter, rawSeedFilter, requestedAttemptId]);

  // 一键组卷：仅期末客观模拟使用；非法/缺失时回落 null（发布种子标准卷）。
  const finalObjectiveSeed = useMemo(() => {
    if (rawTopicFilter !== FINAL_OBJECTIVE_TOPIC_ID) return null;
    if (!rawSeedFilter || !FINAL_OBJECTIVE_SEED_PATTERN.test(rawSeedFilter)) return null;
    return rawSeedFilter;
  }, [rawSeedFilter, rawTopicFilter]);

  const chapterFilter = useMemo((): number | null => {
    const raw = rawChapterFilter;
    const n = raw ? parseInt(raw, 10) : NaN;
    return Number.isInteger(n) && n >= 1 && n <= 10 ? n : null;
  }, [rawChapterFilter]);

  const topicFilter = rawTopicFilter === ADDRESSING_TOPIC_ID
    ? ADDRESSING_TOPIC_ID
    : rawTopicFilter === AI_LITERACY_TOPIC_ID
      ? AI_LITERACY_TOPIC_ID
      : rawTopicFilter === FINAL_OBJECTIVE_TOPIC_ID
        ? FINAL_OBJECTIVE_TOPIC_ID
        : null;
  const assessmentMode = rawModeFilter === 'retest' ? 'retest' : 'initial';
  const taskPathId = searchParams?.get('taskPathId') ?? undefined;
  const resolvedQuizId = topicFilter === ADDRESSING_TOPIC_ID
    ? ADDRESSING_QUIZ_ID
    : topicFilter === AI_LITERACY_TOPIC_ID
      ? AI_LITERACY_QUIZ_ID
      : topicFilter === FINAL_OBJECTIVE_TOPIC_ID
        ? FINAL_OBJECTIVE_QUIZ_ID
    : chapterFilter !== null
      ? `quiz-ch${chapterFilter}`
      : 'comprehensive-assessment';
  const preserveFinalSectionOrder = topicFilter === FINAL_OBJECTIVE_TOPIC_ID;
  const supportsFlexibleMode = !taskPathId && topicFilter === null;
  const requiresCompleteSubmission = true;

  const sourceQuestions = useMemo(
    () => {
      if (topicFilter === ADDRESSING_TOPIC_ID) {
        return quizQuestions.filter((question) => question.ka === '3.1' || question.ka.startsWith('3.1.'));
      }
      if (topicFilter === AI_LITERACY_TOPIC_ID) {
        return quizQuestions.filter((question) => question.ka === '10.5' || question.ka.startsWith('10.5.'));
      }
      return chapterFilter !== null ? quizQuestions.filter((question) => question.chapter === chapterFilter) : quizQuestions;
    },
    [chapterFilter, quizQuestions, topicFilter],
  );

  // 首测、再次测评和其他试卷分别保存草稿，刷新后可恢复且不会串卷。
  // 期末客观模拟带组卷种子时按种子分卷存草稿：换卷互不影响，回旧链接可续答。
  const quizSessionKey = taskPathId
    ? `${resolvedQuizId}-${assessmentMode}-task-${taskPathId}`
    : `${resolvedQuizId}-${assessmentMode}${finalObjectiveSeed ? `-seed-${finalObjectiveSeed}` : ''}`;
  const currentQuizContext = `${user?.id ?? 'anonymous'}:${quizSessionKey}:${requestedAttemptId ?? 'active'}`;
  const currentQuizContextRef = useRef(currentQuizContext);
  currentQuizContextRef.current = currentQuizContext;
  useEffect(() => {
    submissionVersionRef.current += 1;
    submissionInFlightRef.current = false;
    if (autoAdvanceTimerRef.current !== null) {
      window.clearTimeout(autoAdvanceTimerRef.current);
      autoAdvanceTimerRef.current = null;
    }
    setIsSavingResults(false);
    setSubmissionResult(null);
    setSubmittedReceipt(null);
    setReceiptEvidence(null);
    setAnswerStatus({});
    setFlaggedIds({});
    setConfirmEarlySubmit(false);
    setQuestionLimit(!taskPathId && topicFilter === null ? 10 : 'all');
    setReviewFilter('missed');
    setShowResults(false);
    setShowReceiptReview(requestedAttemptId !== null);
  }, [currentQuizContext, requestedAttemptId, taskPathId, topicFilter]);

  useEffect(() => {
    if (safeStorageGet('quiz-auto-advance') === 'true') {
      setAutoAdvance(true);
    }
    return (): void => {
      if (autoAdvanceTimerRef.current !== null) {
        window.clearTimeout(autoAdvanceTimerRef.current);
        autoAdvanceTimerRef.current = null;
      }
    };
  }, []);
  const anonymousProgressKey = `quiz-progress-${quizSessionKey}`;
  const anonymousAnswerStorageKey = `quiz-answers-${quizSessionKey}`;
  const anonymousAttemptStorageKey = `quiz-attempt-${quizSessionKey}`;
  const anonymousPendingStorageKey = `quiz-pending-${quizSessionKey}`;
  const progressKey = user ? `quiz-progress-${user.id}-${quizSessionKey}` : `quiz-progress-${quizSessionKey}`;
  const answerStorageKey = user ? `quiz-answers-${user.id}-${quizSessionKey}` : `quiz-answers-${quizSessionKey}`;
  const attemptStorageKey = user ? `quiz-attempt-${user.id}-${quizSessionKey}` : `quiz-attempt-${quizSessionKey}`;
  const pendingStorageKey = user ? `quiz-pending-${user.id}-${quizSessionKey}` : `quiz-pending-${quizSessionKey}`;
  const receiptStorageKey = user ? `quiz-receipt-${user.id}-${quizSessionKey}` : `quiz-receipt-${quizSessionKey}`;

  useEffect(() => {
    if (requestedAttemptId !== null) {
      pendingSubmissionRef.current = null;
      setHasPendingSubmission(false);
      return;
    }
    let attemptId = safeStorageGetWithMigration(
      attemptStorageKey,
      user ? anonymousAttemptStorageKey : undefined,
    );
    pendingSubmissionRef.current = null;
    setHasPendingSubmission(false);
    const rawPending = safeStorageGetWithMigration(
      pendingStorageKey,
      user ? anonymousPendingStorageKey : undefined,
    );
    if (rawPending) {
      try {
        const parsedPending: unknown = JSON.parse(rawPending);
        const validatedPending = pendingSubmissionSchema.safeParse(parsedPending);
        const pending = validatedPending.success ? validatedPending.data : null;
        const createdAt = pending ? new Date(pending.createdAt).getTime() : NaN;
        const contextMatches = Boolean(pending
          && pending.quizId === resolvedQuizId
          && pending.assessmentMode === assessmentMode
          && pending.pathId === (taskPathId ?? null)
          && Number.isFinite(createdAt)
          && Date.now() - createdAt < PENDING_SUBMISSION_MAX_AGE_MS);
        if (pending && contextMatches) {
          pendingSubmissionRef.current = pending;
          setHasPendingSubmission(true);
          attemptId = pending.attemptId;
          safeStorageSet(attemptStorageKey, pending.attemptId);
        } else {
          safeStorageRemove(pendingStorageKey);
        }
      } catch {
        safeStorageRemove(pendingStorageKey);
      }
    }
    attemptIdRef.current = attemptId;
  }, [
    anonymousAttemptStorageKey,
    anonymousPendingStorageKey,
    assessmentMode,
    attemptStorageKey,
    pendingStorageKey,
    requestedAttemptId,
    resolvedQuizId,
    taskPathId,
    user,
  ]);

  // 课程视角只用于考试标签的分值区间；未归属时回退 0872/3084 合并区间。
  // 回执只读回看不发额外请求；未登录时 /api/course-scope 必然 401，直接跳过。
  useEffect(() => {
    if (requestedAttemptId !== null || !user?.id) return;
    let active = true;
    (async () => {
      try {
        const res = await fetch('/api/course-scope', { cache: 'no-store' });
        if (!res.ok) return;
        const payload = (await res.json()) as { data?: { courseCode?: string | null } };
        const code = payload.data?.courseCode;
        if (active && (code === '0872' || code === '3084')) setCourseCode(code);
      } catch { /* 标签回退合并区间 */ }
    })();
    return (): void => { active = false; };
  }, [requestedAttemptId, user?.id]);

  // 题目接口只返回学生作答所需字段；正确答案仅在交卷成功后随本次结果返回。
  useEffect(() => {
    let active = true;
    async function loadQuestions(): Promise<void> {
      setQuestionLoadError(null);
      setQuizEvidence(null);
      setExtensionHiddenCount(0);
      if (filterValidationError) {
        setQuizQuestions([]);
        setQuestionLoadError(filterValidationError);
        return;
      }
      if (requestedAttemptId !== null) return;
      try {
        const params = new URLSearchParams();
        if (topicFilter) params.set('topic', topicFilter);
        if (chapterFilter !== null) params.set('chapter', String(chapterFilter));
        if (topicFilter === ADDRESSING_TOPIC_ID) params.set('mode', assessmentMode);
        if (topicFilter === FINAL_OBJECTIVE_TOPIC_ID && finalObjectiveSeed) params.set('seed', finalObjectiveSeed);
        if (showExtension) params.set('ext', '1');
        const query = params.toString();
        const res = await fetchQuizRequest(
          `/api/quiz/questions${query ? `?${query}` : ''}`,
          { cache: 'no-store' },
          QUIZ_QUESTIONS_TIMEOUT_MS,
        );
        if (res.ok) {
          const rawJson: unknown = await res.json();
          const parsedJson = questionsResponseSchema.safeParse(rawJson);
          if (active && parsedJson.success) {
            const hidden = parsedJson.data.extensionHidden ?? 0;
            setExtensionHiddenCount(hidden);
            if (parsedJson.data.data.length > 0) {
              setQuizQuestions(parsedJson.data.data);
              setQuizEvidence({
                dataProvenance: parsedJson.data.dataProvenance,
                asOf: parsedJson.data.asOf,
                sampleSize: parsedJson.data.sampleSize,
              });
              return;
            }
            // 本章节全部为拓展题：不报错，交给页面提示「显示拓展题」。
            if (hidden > 0) {
              setQuizQuestions([]);
              return;
            }
          }
        }
        if (active) setQuestionLoadError('题目加载失败，请刷新后重试。');
      } catch (error) {
        if (active) setQuestionLoadError(error instanceof QuizRequestTimeoutError
          ? '正式题目加载超时，请重试。'
          : '网络异常，暂时无法加载正式题目。');
      }
    }
    setQuizQuestions([]);
    void loadQuestions();
    return (): void => { active = false; };
  }, [assessmentMode, chapterFilter, filterValidationError, finalObjectiveSeed, requestedAttemptId, showExtension, topicFilter]);

  useEffect(() => {
    let active = true;
    async function verifyStoredReceipt(): Promise<void> {
      setSubmittedReceipt(null);
      setReceiptEvidence(null);
      setReceiptVerificationError(null);
      if (filterValidationError) {
        setReceiptVerificationStatus('ready');
        return;
      }
      const raw = requestedAttemptId === null ? safeStorageGet(receiptStorageKey) : null;
      if (!raw && requestedAttemptId === null) {
        setReceiptVerificationStatus('ready');
        return;
      }
      let localReceipt: SubmissionResult | null = null;
      try {
        const parsedReceipt: unknown = raw ? JSON.parse(raw) : null;
        const receipt = submissionResultSchema.safeParse(parsedReceipt);
        localReceipt = receipt.success ? receipt.data : null;
      } catch { /* invalid local receipt */ }
      if (!localReceipt && requestedAttemptId === null) {
        safeStorageRemove(receiptStorageKey);
        setReceiptVerificationStatus('ready');
        return;
      }
      if (!user) {
        // 未登录时不使用任何本地提交结论；答案草稿仍可继续编辑。
        setReceiptVerificationStatus(requestedAttemptId === null ? 'ready' : 'error');
        if (requestedAttemptId !== null) setReceiptVerificationError('请先登录本人账号，再查看已提交的测评回执。');
        return;
      }
      const accessToken = getAccessTokenSafely();
      if (!accessToken) {
        setReceiptVerificationStatus('error');
        setReceiptVerificationError('登录状态已失效，暂时无法核对已有测评回执。');
        return;
      }

      setReceiptVerificationStatus('checking');
      const verifyingUserId = user.id;
      const verifyingContext = currentQuizContext;
      const targetAttemptId = requestedAttemptId ?? localReceipt!.attemptId;
      try {
        const response = await fetchQuizRequest(`/api/quiz/history?attemptId=${encodeURIComponent(targetAttemptId)}&expectedUserId=${encodeURIComponent(verifyingUserId)}`, {
          headers: { Authorization: `Bearer ${accessToken}` },
          cache: 'no-store',
        }, QUIZ_RECEIPT_TIMEOUT_MS);
        const rawResponse: unknown = await response.json().catch((): Record<string, never> => ({}));
        if (!active || currentUserIdRef.current !== verifyingUserId || currentQuizContextRef.current !== verifyingContext) return;
        if (response.status === 404) {
          if (requestedAttemptId !== null) throw new Error('未找到本人账号下的这次测评回执，请核对回看链接。');
          safeStorageRemove(receiptStorageKey);
          setReceiptVerificationStatus('ready');
          return;
        }
        if (!response.ok) {
          throw new Error(response.status === 401
            ? '登录状态已失效，暂时无法核对已有测评回执。'
            : errorMessageOf(rawResponse, '已有测评回执核对失败，请重试。'));
        }
        const verified = verifiedReceiptResponseSchema.safeParse(rawResponse);
        const verifiedPayload = verified.success ? verified.data : null;
        const receipt = verifiedPayload?.receipt ?? null;
        if (!receipt) throw new Error('测评回执格式不完整，暂时无法核对，请重试。');
        if (receipt && receipt.ownerId !== user.id) {
          throw new Error('登录账号已变更，请重新登录后核对本人测评回执。');
        }
        const contextMatches = Boolean(receipt
          && receipt.attemptId === targetAttemptId
          && receipt.quizId === resolvedQuizId
          && receipt.assessmentMode === assessmentMode
          && receipt.pathId === (taskPathId ?? null));
        if (!receipt || !contextMatches) {
          if (requestedAttemptId !== null) throw new Error('本次回执与链接中的测评或任务不一致，请从原任务的回执入口重新进入。');
          safeStorageRemove(receiptStorageKey);
          setReceiptVerificationStatus('ready');
          return;
        }
        setReceiptEvidence({
          dataProvenance: verifiedPayload!.dataProvenance,
          asOf: verifiedPayload!.asOf,
          sampleSize: verifiedPayload!.sampleSize,
        });
        setSubmittedReceipt(receipt);
        setReceiptVerificationStatus('ready');
      } catch (error) {
        if (!active || currentUserIdRef.current !== verifyingUserId || currentQuizContextRef.current !== verifyingContext) return;
        setReceiptVerificationStatus('error');
        setReceiptVerificationError(error instanceof Error ? error.message : '已有测评回执核对失败，请重试。');
      }
    }
    void verifyStoredReceipt();
    return (): void => { active = false; };
  }, [assessmentMode, currentQuizContext, filterValidationError, receiptStorageKey, receiptVerificationAttempt, requestedAttemptId, resolvedQuizId, taskPathId, user]);

  useEffect(() => {
    if (requestedAttemptId !== null) {
      setShuffledQuestions([]);
      questionPoolRef.current = [];
      return;
    }
    // Shuffling is done on the client-side to avoid hydration mismatch
    // 章节参数或题库变化时重建题集，保证按章练习只出该章题目
    const pool = preserveFinalSectionOrder ? [...sourceQuestions] : shuffleArray(sourceQuestions);
    let next: PublicQuestion[] = supportsFlexibleMode
      ? pool.slice(0, Math.min(10, pool.length))
      : pool;
    let restoredPool = pool;
    let nextLimit: 5 | 10 | 'all' = supportsFlexibleMode ? 10 : 'all';
    let savedProgress: z.infer<typeof savedProgressSchema> | null = null;

    if (typeof window !== 'undefined') {
      try {
        const rawProgress = safeStorageGetWithMigration(
          progressKey,
          user ? anonymousProgressKey : undefined,
        );
        const parsedProgress: unknown = rawProgress ? JSON.parse(rawProgress) : null;
        const validatedProgress = savedProgressSchema.safeParse(parsedProgress);
        savedProgress = validatedProgress.success ? validatedProgress.data : null;
        const savedIds = savedProgress?.questionOrderIds;
        if (Array.isArray(savedIds) && savedIds.length > 0 && savedIds.length <= sourceQuestions.length) {
          const byId = new Map(sourceQuestions.map((question) => [question.id, question]));
          const seenIds = new Set<number>();
          const restoredOrder = savedIds
            .filter((id) => {
              if (seenIds.has(id) || !byId.has(id)) return false;
              seenIds.add(id);
              return true;
            })
            .map((id) => byId.get(id))
            .filter((question): question is PublicQuestion => Boolean(question));
          const canUseSubset = supportsFlexibleMode || restoredOrder.length === sourceQuestions.length;
          if (restoredOrder.length === savedIds.length && canUseSubset) {
            next = restoredOrder;
            restoredPool = [...restoredOrder, ...pool.filter((q) => !seenIds.has(q.id))];
            if (!supportsFlexibleMode || (restoredOrder.length === sourceQuestions.length && sourceQuestions.length > 10)) {
              nextLimit = 'all';
            } else if (restoredOrder.length === 5 && sourceQuestions.length > 5) {
              nextLimit = 5;
            } else {
              nextLimit = 10;
            }
          }
        }
      } catch (error) {
        console.warn('Failed to parse quiz progress:', error);
      }
    }
    questionPoolRef.current = restoredPool;
    setQuestionLimit(nextLimit);
    setShuffledQuestions(next);
    setCurrentQuestionIndex(0);
    // 报告只在当次交卷后展示，不从存储恢复
    setShowResults(false);

    // 尝试恢复测评进度
    if (typeof window !== 'undefined') {
      try {
        if (savedProgress) {
          // 检查是否在24小时内
          const isRecent = typeof savedProgress.timestamp === 'string'
            && new Date().getTime() - new Date(savedProgress.timestamp).getTime() < 24 * 60 * 60 * 1000;
          if (isRecent && typeof savedProgress.currentQuestionIndex === 'number') {
            // 越界时收敛到合法范围，避免"题目加载错误"死页
            const clamped = Math.min(Math.max(savedProgress.currentQuestionIndex, 0), Math.max(next.length - 1, 0));
            setCurrentQuestionIndex(clamped);
            setAnswerStatus({});
          }
        }
      } catch (error) {
        console.warn('Failed to load quiz progress:', error);
      }
    }
  }, [anonymousProgressKey, preserveFinalSectionOrder, progressKey, requestedAttemptId, sourceQuestions, supportsFlexibleMode, user]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (requestedAttemptId !== null) return;
    // 切卷时先跳过本轮保存，避免旧试卷的闭包状态覆盖待恢复草稿。
    skipNextAnswerSaveRef.current = true;
    try {
      const saved = safeStorageGetWithMigration(
        answerStorageKey,
        user ? anonymousAnswerStorageKey : undefined,
      );
      const parsedAnswers: unknown = saved ? JSON.parse(saved) : {};
      const validatedAnswers = z.record(z.string(), z.string()).safeParse(parsedAnswers);
      setAnswers(validatedAnswers.success ? validatedAnswers.data : {});
    } catch (error) {
      console.warn('Failed to load saved quiz answers:', error);
      setAnswers({});
    }
  }, [anonymousAnswerStorageKey, answerStorageKey, requestedAttemptId, user]);

  // 保存答案到localStorage
  useEffect(() => {
    if (requestedAttemptId !== null) return;
    if (typeof window !== 'undefined') {
      if (skipNextAnswerSaveRef.current) {
        skipNextAnswerSaveRef.current = false;
        return;
      }
      try {
        localStorage.setItem(answerStorageKey, JSON.stringify(answers));
      } catch (error) {
        console.warn('Failed to save quiz answers:', error);
      }
    }
  }, [answerStorageKey, answers, requestedAttemptId]);

  // 保存测评进度，index 传入最新题号避免闭包里的旧值
  const saveQuizProgress = (
    index = currentQuestionIndex,
    statuses: { [key: number]: 'correct' | 'incorrect' } = answerStatus,
    questionsList: PublicQuestion[] = shuffledQuestions,
  ): void => {
    if (typeof window !== 'undefined') {
      try {
        const progress = {
          currentQuestionIndex: index,
          answerStatus: statuses,
          questionOrderIds: questionsList.map((question) => question.id),
          timestamp: new Date().toISOString()
        };
        localStorage.setItem(progressKey, JSON.stringify(progress));
      } catch (error) {
        console.warn('Failed to save quiz progress:', error);
      }
    }
  };

  const handleQuestionLimitChange = (nextLimit: 5 | 10 | 'all'): void => {
    if (!supportsFlexibleMode || isSavingResults || hasPendingSubmission) return;
    clearAutoAdvanceTimer();
    setConfirmEarlySubmit(false);
    const existingIds = new Set(shuffledQuestions.map((question) => question.id));
    const pool = questionPoolRef.current.length === sourceQuestions.length
      ? questionPoolRef.current
      : [...shuffledQuestions, ...sourceQuestions.filter((question) => !existingIds.has(question.id))];
    questionPoolRef.current = pool;
    const currentFirst = [
      ...shuffledQuestions.filter((question) => (answers[question.id] ?? '').trim() !== ''),
      ...shuffledQuestions.filter((question) => (answers[question.id] ?? '').trim() === ''),
    ];
    const orderedIds = new Set(currentFirst.map((question) => question.id));
    const fullOrdered = [...currentFirst, ...pool.filter((question) => !orderedIds.has(question.id))];
    const targetCount = nextLimit === 'all' ? fullOrdered.length : Math.min(nextLimit, fullOrdered.length);
    const nextSlice = fullOrdered.slice(0, targetCount);
    setQuestionLimit(nextLimit);
    setShuffledQuestions(nextSlice);
    setCurrentQuestionIndex(0);
    saveQuizProgress(0, answerStatus, nextSlice);
  };

  const clearAutoAdvanceTimer = (): void => {
    if (autoAdvanceTimerRef.current !== null) {
      window.clearTimeout(autoAdvanceTimerRef.current);
      autoAdvanceTimerRef.current = null;
    }
  };

  const handleAnswerChange = (questionId: number, answer: string): void => {
    if (requestedAttemptId !== null) return;
    if (pendingSubmissionRef.current || submissionInFlightRef.current) return;
    setAnswers((prev) => ({ ...prev, [questionId]: answer }));
  };

  const goToQuestion = (index: number): void => {
    if (!Number.isInteger(index) || index < 0 || index >= shuffledQuestions.length) return;
    clearAutoAdvanceTimer();
    setCurrentQuestionIndex(index);
    saveQuizProgress(index);
    window.requestAnimationFrame(() => questionHeadingRef.current?.focus({ preventScroll: true }));
  };

  const handleNext = (): void => {
    if (currentQuestionIndex < shuffledQuestions.length - 1) {
      goToQuestion(currentQuestionIndex + 1);
    }
  };

  const handlePrevious = (): void => {
    if (currentQuestionIndex > 0) {
      goToQuestion(currentQuestionIndex - 1);
    }
  };

  const selectOptionWithAutoAdvance = (questionId: number, answer: string): void => {
    handleAnswerChange(questionId, answer);
    const activeQuestion = shuffledQuestions[currentQuestionIndex];
    if (
      autoAdvance
      && activeQuestion?.id === questionId
      && activeQuestion.type === 'multiple-choice'
      && currentQuestionIndex < shuffledQuestions.length - 1
      && !pendingSubmissionRef.current
      && !submissionInFlightRef.current
      && !answerStatus[questionId]
    ) {
      clearAutoAdvanceTimer();
      const targetIndex = currentQuestionIndex + 1;
      autoAdvanceTimerRef.current = window.setTimeout(() => {
        autoAdvanceTimerRef.current = null;
        goToQuestion(targetIndex);
      }, 220);
    }
  };

  const toggleFlagQuestion = (questionId: number): void => {
    setFlaggedIds((prev) => {
      if (prev[questionId]) {
        const next = { ...prev };
        delete next[questionId];
        return next;
      }
      return { ...prev, [questionId]: true };
    });
  };

  const toggleAutoAdvance = (): void => {
    setAutoAdvance((prev) => {
      const next = !prev;
      safeStorageSet('quiz-auto-advance', String(next));
      return next;
    });
  };

  const jumpToNextUnanswered = (): void => {
    const total = shuffledQuestions.length;
    if (total === 0) return;
    for (let offset = 1; offset <= total; offset += 1) {
      const idx = (currentQuestionIndex + offset) % total;
      const question = shuffledQuestions[idx];
      if (question && (answers[question.id] ?? '').trim() === '') {
        goToQuestion(idx);
        return;
      }
    }
  };

  const jumpToNextFlagged = (): void => {
    const total = shuffledQuestions.length;
    if (total === 0) return;
    for (let offset = 1; offset <= total; offset += 1) {
      const idx = (currentQuestionIndex + offset) % total;
      const question = shuffledQuestions[idx];
      if (question && flaggedIds[question.id]) {
        goToQuestion(idx);
        return;
      }
    }
  };

  keydownHandlerRef.current = (e: KeyboardEvent): void => {
    if (
      showResults
      || submittedReceipt
      || requestedAttemptId !== null
      || filterValidationError
      || shuffledQuestions.length === 0
      || e.metaKey
      || e.ctrlKey
      || e.altKey
    ) {
      return;
    }
    const activeQuestion = shuffledQuestions[currentQuestionIndex];
    if (!activeQuestion) return;
    const locked = Boolean(answerStatus[activeQuestion.id]) || isSavingResults || hasPendingSubmission;
    const target = e.target as HTMLElement | null;
    const isTextInput = Boolean(
      target
      && (
        target.tagName === 'TEXTAREA'
        || target.isContentEditable
        || (target.tagName === 'INPUT' && !['radio', 'checkbox', 'button', 'submit'].includes((target as HTMLInputElement).type))
      ),
    );
    if (isTextInput) {
      if (e.key === 'Enter' && !e.shiftKey && currentQuestionIndex < shuffledQuestions.length - 1) {
        e.preventDefault();
        handleNext();
      }
      return;
    }
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      handlePrevious();
      return;
    }
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      handleNext();
      return;
    }
    if (e.key === 'f' || e.key === 'F') {
      e.preventDefault();
      toggleFlagQuestion(activeQuestion.id);
      return;
    }
    if (!locked && activeQuestion.type === 'multiple-choice') {
      const key = e.key.toUpperCase();
      let optionIndex = -1;
      if (/^[1-9]$/.test(key)) {
        optionIndex = Number(key) - 1;
      } else if (/^[A-Z]$/.test(key)) {
        optionIndex = key.charCodeAt(0) - 65;
      }
      if (optionIndex >= 0 && optionIndex < activeQuestion.options.length) {
        e.preventDefault();
        selectOptionWithAutoAdvance(activeQuestion.id, activeQuestion.options[optionIndex]!);
      }
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent): void => keydownHandlerRef.current(e);
    window.addEventListener('keydown', onKeyDown);
    return (): void => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleSubmitQuiz = async (options?: { allowEarly?: boolean }): Promise<void> => {
    if (requestedAttemptId !== null) return;
    if (submissionInFlightRef.current) return;
    clearAutoAdvanceTimer();
    const isRetryingPendingSubmission = pendingSubmissionRef.current !== null;
    const allowEarly = Boolean(options?.allowEarly) && supportsFlexibleMode;
    const gradedQuestions = allowEarly
      ? shuffledQuestions.filter((question) => (answers[question.id] ?? '').trim() !== '')
      : shuffledQuestions;
    // 服务端正式题集包含被隐藏的拓展题时，即使展示题全部答完也按部分提交判分。
    const isPartialSubmission = supportsFlexibleMode
      && (gradedQuestions.length < sourceQuestions.length || extensionHiddenCount > 0);

    if (!isRetryingPendingSubmission && gradedQuestions.length === 0) {
      toast({
        title: '请先至少作答 1 题',
        description: '选定答案后即可提前或完成交卷。',
        variant: 'destructive',
      });
      return;
    }

    if (!isRetryingPendingSubmission && !allowEarly && requiresCompleteSubmission && answeredCount !== shuffledQuestions.length) {
      toast({
        title: '还有题目未作答',
        description: `请完成剩余 ${shuffledQuestions.length - answeredCount} 道题后再交卷。`,
        variant: 'destructive',
      });
      return;
    }
    if (!user) {
      toast({
        title: '请先登录再交卷',
        description: '答案草稿已保留，登录后可以继续提交。',
        variant: 'destructive',
      });
      router.push(`/login?from=${encodeURIComponent(`/quiz?${searchParams?.toString() ?? ''}`)}`);
      return;
    }

    const accessToken = getAccessTokenSafely();
    if (!accessToken) {
      toast({
        title: '登录已过期',
        description: '答案草稿仍在，重新登录后可以继续交卷。',
        variant: 'destructive',
      });
      router.push(`/login?from=${encodeURIComponent(`/quiz?${searchParams?.toString() ?? ''}`)}`);
      return;
    }

    submissionInFlightRef.current = true;
    const submissionVersion = ++submissionVersionRef.current;
    const submittingUserId = user.id;
    const submittingContext = currentQuizContext;
    setIsSavingResults(true);
    try {
      let attemptId = attemptIdRef.current ?? safeStorageGet(attemptStorageKey);
      if (!attemptId) {
        attemptId = typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `attempt_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
      }
      attemptIdRef.current = attemptId;
      safeStorageSet(attemptStorageKey, attemptId);
      let pendingSubmission = pendingSubmissionRef.current;
      if (!pendingSubmission || pendingSubmission.attemptId !== attemptId) {
        const scopedAnswers = Object.fromEntries(
          gradedQuestions
            .map((question) => [String(question.id), answers[String(question.id)] ?? ''] as const)
            .filter(([, answer]) => answer.trim().length > 0),
        );
        pendingSubmission = {
          attemptId,
          quizId: resolvedQuizId,
          assessmentMode,
          pathId: taskPathId ?? null,
          createdAt: new Date().toISOString(),
          body: JSON.stringify({
            expectedUserId: submittingUserId,
            quizId: resolvedQuizId,
            assessmentMode,
            topicId: topicFilter,
            questionSetSeed: topicFilter === FINAL_OBJECTIVE_TOPIC_ID && finalObjectiveSeed ? finalObjectiveSeed : undefined,
            moduleId: topicFilter === ADDRESSING_TOPIC_ID
              ? 'module-1'
              : topicFilter === AI_LITERACY_TOPIC_ID
                ? 'module-5'
              : chapterFilter !== null
                ? getModuleIdForChapter(chapterFilter) ?? undefined
                : undefined,
            chapterId: topicFilter === ADDRESSING_TOPIC_ID
              ? 'ch3'
              : topicFilter === AI_LITERACY_TOPIC_ID
                ? 'ch10'
                : chapterFilter ? `ch${chapterFilter}` : undefined,
            pathId: taskPathId,
            attemptId,
            score: 0,
            totalQuestions: gradedQuestions.length,
            questionOrderIds: gradedQuestions.map((question) => question.id),
            ...(isPartialSubmission ? { allowPartial: true } : {}),
            correctAnswers: 0,
            timeSpent: Math.round((Date.now() - startedAtRef.current) / 1000),
            answers: scopedAnswers,
          }),
        };
        pendingSubmissionRef.current = pendingSubmission;
        setHasPendingSubmission(true);
        safeStorageSet(pendingStorageKey, JSON.stringify(pendingSubmission));
      }

      // Older saved requests lack the account field. Keep their answer and
      // attempt identifiers unchanged while binding the retry to its owner.
      const pendingBody: unknown = JSON.parse(pendingSubmission.body);
      if (!pendingBody || typeof pendingBody !== 'object' || Array.isArray(pendingBody)) {
        throw new Error('保存的交卷请求无效');
      }
      const pendingOwner = (pendingBody as { expectedUserId?: unknown }).expectedUserId;
      if (pendingOwner !== undefined && pendingOwner !== submittingUserId) {
        toast({ title: '交卷未完成', description: '保存的交卷请求属于其他账号，请重新登录原账号。', variant: 'destructive' });
        return;
      }
      if (pendingOwner === undefined) {
        pendingSubmission = { ...pendingSubmission, body: JSON.stringify({ ...pendingBody, expectedUserId: submittingUserId }) };
        pendingSubmissionRef.current = pendingSubmission;
        safeStorageSet(pendingStorageKey, JSON.stringify(pendingSubmission));
      }

      let acceptedResult: SubmissionResult | null = null;
      let achievementPayload: unknown = null;
      let finalError = '测评结果暂未确认，答案和本次交卷编号已保留，请稍后重试。';
      let shouldRedirectToLogin = false;

      // 首次请求发生超时、网络中断、可重试服务错误或回执不完整时，
      // 使用完全相同的请求体自动恢复一次；服务端按 attemptId 幂等处理。
      for (let requestAttempt = 0; requestAttempt < 2 && !acceptedResult; requestAttempt += 1) {
        if (submissionVersionRef.current !== submissionVersion || currentUserIdRef.current !== submittingUserId || currentQuizContextRef.current !== submittingContext) return;
        let response: Awaited<ReturnType<typeof fetchQuizRequest>>;
        try {
          response = await fetchQuizRequest('/api/quiz/submit', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${accessToken}`,
            },
            body: pendingSubmission.body,
          }, QUIZ_SUBMIT_TIMEOUT_MS);
        } catch (error) {
          const ambiguous = error instanceof TypeError || error instanceof QuizRequestTimeoutError;
          if (ambiguous && requestAttempt === 0) continue;
          finalError = ambiguous
            ? '网络异常，测评结果暂未确认；答案和本次交卷编号已保留，重试不会重复计分。'
            : '交卷请求失败，答案草稿仍在，请稍后重试。';
          break;
        }

        const data: unknown = await response.json().catch((): Record<string, never> => ({}));
        if (submissionVersionRef.current !== submissionVersion || currentUserIdRef.current !== submittingUserId || currentQuizContextRef.current !== submittingContext) return;
        if (!response.ok) {
          if (isRetryableSubmissionStatus(response.status) && requestAttempt === 0) continue;
          finalError = response.status === 401
            ? '登录已过期，答案和本次交卷编号仍已保留。重新登录后可继续交卷。'
            : errorMessageOf(data, '测评结果未保存，请检查网络后重试。');
          const accountChanged = Boolean(data && typeof data === 'object' && 'code' in data && data.code === 'ACCOUNT_CHANGED');
          shouldRedirectToLogin = response.status === 401 || accountChanged;
          if (!isRetryableSubmissionStatus(response.status) && response.status !== 401) {
            pendingSubmissionRef.current = null;
            setHasPendingSubmission(false);
            safeStorageRemove(pendingStorageKey);
            if (response.status === 409) {
              attemptIdRef.current = null;
              safeStorageRemove(attemptStorageKey);
            }
          }
          break;
        }

        const parsedResult = submissionResponseSchema.safeParse(data);
        const result = parsedResult.success ? parsedResult.data : null;
        if (result && result.ownerId !== submittingUserId) {
          finalError = '登录账号已变更，未采用其他账号的测评回执；答案草稿已保留，请重新登录。';
          shouldRedirectToLogin = true;
          break;
        }
        if (result?.quizId === resolvedQuizId) {
          setQuizEvidence({
            dataProvenance: result.dataProvenance,
            asOf: result.asOf,
            sampleSize: result.sampleSize,
          });
          acceptedResult = result;
          achievementPayload = data;
          break;
        }
        finalError = '服务端已响应，但测评回执与当前试卷不一致；本次交卷编号已保留，请重试核对。';
        if (requestAttempt === 0) continue;
      }

      if (!acceptedResult) {
        toast({ title: '交卷未完成', description: finalError, variant: 'destructive' });
        if (shouldRedirectToLogin) {
          router.push(`/login?from=${encodeURIComponent(`/quiz?${searchParams?.toString() ?? ''}`)}`);
        }
        return;
      }

      const result = acceptedResult;
      const missedCount = Object.values(result.questionResults).filter((item) => !item.correct).length;
      pendingSubmissionRef.current = null;
      setHasPendingSubmission(false);
      setConfirmEarlySubmit(false);
      safeStorageRemove(pendingStorageKey);
      setSubmissionResult(result);
      setSubmittedReceipt(result);
      setReviewFilter(missedCount > 0 ? 'missed' : 'all');
      setAnswerStatus(Object.fromEntries(
        Object.entries(result.questionResults).map(([id, value]) => [Number(id), value.correct ? 'correct' : 'incorrect']),
      ));
      setShowResults(true);
      safeStorageRemove(answerStorageKey);
      safeStorageRemove(progressKey);
      safeStorageSet(receiptStorageKey, JSON.stringify(result));
      safeStorageSet(
        `assessment-results-${user.id}`,
        JSON.stringify({
          saved: true,
          attemptId: result.attemptId,
          weakKAs: result.weakAreas,
          totalScore: result.score,
          scores: result.scoresByKA,
          quizId: result.quizId,
          assessmentMode,
          timestamp: new Date().toISOString(),
        }),
      );
      safeStorageRemove(`analytics_${user.id}`);
      safeStorageRemove(`analytics_${user.id}_time`);
      try {
        processAchievementResponse(achievementPayload);
      } catch (achievementError) {
        console.warn('测评已保存，但成就提示处理失败:', achievementError);
      }
      toast({
        title: result.duplicate ? '已恢复原提交结果' : '测评结果已保存',
        description: result.duplicate ? '本次尝试没有重复计分。' : '报告使用服务端判定结果。',
      });
    } catch (error) {
      if (submissionVersionRef.current !== submissionVersion || currentUserIdRef.current !== submittingUserId || currentQuizContextRef.current !== submittingContext) return;
      console.error('Failed to save quiz results to server:', error);
      toast({
        title: '交卷未完成',
        description: '网络异常，答案草稿仍在，请恢复网络后重试。',
        variant: 'destructive',
      });
    } finally {
      if (submissionVersionRef.current === submissionVersion) {
        submissionInFlightRef.current = false;
        setIsSavingResults(false);
      }
    }
  };

  const startFreshWithLimit = (nextLimit: 5 | 10 | 'all'): void => {
    if (requestedAttemptId !== null) return;
    clearAutoAdvanceTimer();
    const pool = preserveFinalSectionOrder ? [...sourceQuestions] : shuffleArray(sourceQuestions);
    questionPoolRef.current = pool;
    const resolvedLimit = supportsFlexibleMode ? nextLimit : 'all';
    const targetCount = resolvedLimit === 'all' ? pool.length : Math.min(resolvedLimit, pool.length);
    setQuestionLimit(resolvedLimit);
    setShuffledQuestions(pool.slice(0, targetCount));
    setCurrentQuestionIndex(0);
    setAnswers({});
    setAnswerStatus({});
    setFlaggedIds({});
    setConfirmEarlySubmit(false);
    setReviewFilter('missed');
    setShowResults(false);
    setSubmissionResult(null);
    setSubmittedReceipt(null);
    setReceiptVerificationStatus('ready');
    setReceiptVerificationError(null);
    startedAtRef.current = Date.now();
    attemptIdRef.current = null;
    pendingSubmissionRef.current = null;
    setHasPendingSubmission(false);
    // 清除保存的数据
    safeStorageRemove(answerStorageKey);
    safeStorageRemove(progressKey);
    safeStorageRemove(attemptStorageKey);
    safeStorageRemove(pendingStorageKey);
    safeStorageRemove(receiptStorageKey);
  };

  const handleRestart = (): void => {
    startFreshWithLimit(questionLimit);
  };

  const handleGeneratePlan = async (): Promise<void> => {
    setIsGeneratingPlan(true);
    
    try {
      // 验证薄弱知识点
      if (weakKAs.length === 0) {
        // 如果没有薄弱点，仍然可以生成一个通用的学习计划
        // No weak areas found, generating general learning plan
      }

      // 只把本次交卷的试卷编号交给学习路径。薄弱点仍由服务端记录核验，
      // 避免稍后提交的其他试卷把这条诊断报告悄悄换掉。
      const params = new URLSearchParams();
      if (submissionResult?.quizId) {
        params.set('quizId', submissionResult.quizId);
        params.set('mode', assessmentMode);
      }
      const query = params.toString();
      router.push(query ? `/learning-path?${query}` : '/learning-path');
    } catch (error) {
      console.error('Error generating learning plan:', error);
      alert(error instanceof Error ? error.message : '生成学习计划时发生错误，请稍后重试');
    } finally {
      setIsGeneratingPlan(false);
    }
  };
  
  const scores = submissionResult?.scoresByKA ?? {};
  const totalScore = submissionResult?.score ?? 0;
  const weakKAs = submissionResult?.weakAreas ?? [];
  const totalCorrect = submissionResult?.correctAnswers ?? 0;
  const addressingRemediationHref = ((): string => {
    const params = new URLSearchParams({
      quizId: ADDRESSING_QUIZ_ID,
      mode: 'initial',
    });
    if (taskPathId) {
      params.set('pathId', taskPathId);
      params.set('taskPathId', taskPathId);
      params.set('taskStepId', ADDRESSING_REMEDIATION_STEP_ID);
    }
    return `/weak-nodes?${params.toString()}`;
  })();

  // 章节参数没有对应题目时给出返回入口，避免一直停在加载态
  if (!submittedReceipt && quizQuestions.length > 0 && sourceQuestions.length === 0) {
    return (
      <div className="-m-4 flex min-h-[calc(100vh-3.5rem)] flex-col items-center justify-center gap-4 bg-[#070a0d] px-4 text-center text-slate-100 sm:-m-6" role="status">
        <p className="text-sm text-slate-400">该章节暂无题目，不以其他章节题目代替。</p>
        <Button asChild className="min-h-11 bg-cyan-300 text-[#001014] hover:bg-cyan-200">
          <Link href="/quiz">返回全部题目</Link>
        </Button>
      </div>
    );
  }

  if (questionLoadError && (!submittedReceipt || filterValidationError)) {
    return (
      <div className="-m-4 flex min-h-[calc(100vh-3.5rem)] flex-col items-center justify-center gap-4 bg-[#070a0d] px-4 text-center text-slate-100 sm:-m-6" role="alert">
        <XCircle className="h-8 w-8 text-red-400" />
        <p className="text-sm text-slate-400">{questionLoadError}</p>
        {filterValidationError ? (
          <Button asChild className="min-h-11 bg-cyan-300 text-[#001014] hover:bg-cyan-200">
            <Link href="/tasks">返回我的任务</Link>
          </Button>
        ) : (
          <Button type="button" onClick={() => window.location.reload()} className="min-h-11 bg-cyan-300 text-[#001014] hover:bg-cyan-200">重新加载题集</Button>
        )}
      </div>
    );
  }

  if (receiptVerificationStatus === 'checking') {
    return (
      <div className="-m-4 flex min-h-[calc(100vh-3.5rem)] flex-col items-center justify-center gap-3 bg-[#070a0d] px-4 text-center text-slate-100 sm:-m-6" role="status" aria-live="polite">
        <Loader2 className="h-8 w-8 animate-spin text-cyan-200" />
        <p className="text-sm text-slate-400">正在核对已有测评回执…</p>
        <p className="text-xs text-slate-600">核对完成前不会开放重复交卷。</p>
      </div>
    );
  }

  if (receiptVerificationStatus === 'error') {
    return (
      <div className="-m-4 flex min-h-[calc(100vh-3.5rem)] flex-col items-center justify-center gap-4 bg-[#070a0d] px-4 text-center text-slate-100 sm:-m-6">
        <XCircle className="h-8 w-8 text-amber-400" />
        <p className="max-w-md text-sm text-slate-400" role="alert">{receiptVerificationError ?? '已有测评回执核对失败，请重试。'}</p>
        <div className="flex flex-wrap justify-center gap-2">
          {!user && requestedAttemptId !== null && (
            <Button asChild className="min-h-11 bg-cyan-300 text-[#001014] hover:bg-cyan-200">
              <Link href={`/login?from=${encodeURIComponent(`/quiz?${searchParams?.toString() ?? ''}`)}`}>登录本人账号</Link>
            </Button>
          )}
          <Button type="button" onClick={() => setReceiptVerificationAttempt((value) => value + 1)} className="min-h-11 bg-cyan-300 text-[#001014] hover:bg-cyan-200">
            重新核对
          </Button>
          <Button asChild variant="outline" className="min-h-11 border-white/[0.12] bg-white/[0.04] text-slate-200 hover:bg-white/[0.08]">
            <Link href="/tasks">返回我的任务</Link>
          </Button>
        </div>
      </div>
    );
  }

  if (submittedReceipt && !(showResults && submissionResult)) {
    return (
      <div className="-m-4 flex min-h-[calc(100vh-3.5rem)] items-start justify-center bg-[#070a0d] px-4 py-6 text-slate-100 sm:-m-6">
        <div className="w-full max-w-3xl rounded-md border border-emerald-300/25 bg-[#0c1117] p-6 shadow-2xl shadow-black/30">
          <div className="flex items-start gap-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-emerald-300/30 bg-emerald-300/[0.1]">
              <CheckCircle className="h-5 w-5 text-emerald-300" />
            </div>
            <div className="min-w-0">
              <div className="font-mono text-[11px] tracking-[0.06em] text-emerald-200">已提交记录</div>
              <h1 className="mt-2 text-xl font-semibold text-slate-50">
                {assessmentMode === 'retest' ? '再次测评已经提交' : '本次测评已经提交'}
              </h1>
              <p className="mt-2 text-sm leading-6 text-slate-400">
                服务端已保存本次结果，刷新和重新登录不会再次交卷。成绩为
                <span className="mx-1 font-mono font-semibold text-emerald-200">{submittedReceipt.score.toFixed(0)}%</span>。
              </p>
            </div>
          </div>
          <div className="mt-5">
            <QuizEvidenceBanner evidence={receiptEvidence ?? quizEvidence} />
          </div>
          <p className="mt-4 text-sm text-slate-300">原回执共 {submittedReceipt.totalQuestions} 题，答对 {submittedReceipt.correctAnswers} 题。</p>
          {!submittedReceipt.review && <p className="mt-2 text-sm leading-6 text-amber-100">本次回执的作答详情不足，暂时只能查看原成绩摘要。</p>}
          <div className="mt-5 flex flex-wrap gap-2">
            <Button type="button" disabled={!submittedReceipt.review} aria-expanded={showReceiptReview && Boolean(submittedReceipt.review)} aria-controls={submittedReceipt.review ? 'submitted-question-review' : undefined} onClick={() => setShowReceiptReview((value) => !value)} className="min-h-11 bg-cyan-300 text-[#001014] hover:bg-cyan-200">
              {showReceiptReview ? '收起本次作答与错题' : '查看本次作答与错题'}
            </Button>
            {topicFilter === ADDRESSING_TOPIC_ID
              && assessmentMode !== 'retest' && (
              <Button asChild className="bg-cyan-300 text-[#001014] hover:bg-cyan-200">
                <Link href={addressingRemediationHref}>
                  {submittedReceipt.weakAreas.length > 0 ? '查看薄弱点与补学入口' : '确认本次诊断并继续'}
                </Link>
              </Button>
            )}
            {topicFilter === AI_LITERACY_TOPIC_ID && (
              <Button asChild className="bg-cyan-300 text-[#001014] hover:bg-cyan-200">
                <Link href="/knowledge-graph?chapter=10&node=10.5">返回10.5责任使用清单</Link>
              </Button>
            )}
            <Button
              asChild
              className={assessmentMode === 'retest'
                ? 'bg-cyan-300 text-[#001014] hover:bg-cyan-200'
                : 'border border-white/[0.1] bg-white/[0.04] text-slate-200 hover:bg-white/[0.08]'}
            >
              <Link href="/tasks">{assessmentMode === 'retest' ? '返回任务查看完成回执' : '返回我的任务'}</Link>
            </Button>
            {!taskPathId && requestedAttemptId === null && (
              <Button type="button" onClick={handleRestart} variant="ghost" className="text-slate-400 hover:text-slate-100">
                开始新一次测评
              </Button>
            )}
          </div>
          {showReceiptReview && submittedReceipt.review && <SubmittedQuestionReview key={submittedReceipt.attemptId} receipt={submittedReceipt} />}
        </div>
      </div>
    );
  }


  // 本章节/本卷全部为期末拓展题：不进入答题流程，给出「显示拓展题」入口。
  if (!submittedReceipt && quizQuestions.length === 0 && extensionHiddenCount > 0 && !showExtension) {
    return (
      <div className="-m-4 flex min-h-[calc(100vh-3.5rem)] flex-col items-center justify-center gap-4 bg-[#070a0d] px-4 text-center text-slate-100 sm:-m-6" role="status">
        <p className="max-w-md text-sm leading-6 text-slate-300">
          {chapterFilter !== null
            ? `第 ${chapterFilter} 章内容均为拓展单元，2026 秋期末不考。`
            : '本次题集均为拓展内容，2026 秋期末不考。'}
        </p>
        <p className="text-xs text-slate-500">已隐藏 {extensionHiddenCount} 道拓展题。</p>
        <div className="flex flex-wrap justify-center gap-2">
          <Button type="button" onClick={() => setShowExtension(true)} className="min-h-11 bg-cyan-300 text-[#001014] hover:bg-cyan-200">
            显示拓展题
          </Button>
          <Button asChild variant="outline" className="min-h-11 border-white/[0.12] bg-white/[0.04] text-slate-200 hover:bg-white/[0.08]">
            <Link href="/quiz">返回综合测评</Link>
          </Button>
        </div>
      </div>
    );
  }

  if (shuffledQuestions.length === 0) {
    return (
      <div className="-m-4 flex min-h-[calc(100vh-3.5rem)] items-center justify-center bg-[#070a0d] px-4 text-slate-100 sm:-m-6" role="status" aria-live="polite">
        <Loader2 className="h-8 w-8 animate-spin text-cyan-200" />
        <p className="ml-4 text-sm text-slate-400">正在准备当前题集…</p>
      </div>
    );
  }

  const currentQuestion = shuffledQuestions[currentQuestionIndex];
  if (!currentQuestion) {
    return (
      <div className="-m-4 flex min-h-[calc(100vh-3.5rem)] items-center justify-center bg-[#070a0d] px-4 text-center text-slate-100 sm:-m-6" role="alert">
        <p className="text-sm text-amber-100">当前题目索引与题集不一致，请刷新页面重新核对。</p>
      </div>
    );
  }
  
  const isCurrentQuestionChecked = !!answerStatus[currentQuestion.id];
  const isCurrentAnswerCorrect = answerStatus[currentQuestion.id] === 'correct';
  const isAnswerInputLocked = isCurrentQuestionChecked || isSavingResults || hasPendingSubmission;
  const isCurrentFlagged = Boolean(flaggedIds[currentQuestion.id]);
  // 各项计数只在当前题集范围内统计，保证章节卷分母正确
  const answeredCount = shuffledQuestions.filter((question) => (answers[question.id] ?? '').trim() !== '').length;
  const unansweredCount = shuffledQuestions.length - answeredCount;
  const flaggedCount = shuffledQuestions.filter((question) => flaggedIds[question.id]).length;
  const correctAnsweredCount = totalCorrect;
  const answerProgress = shuffledQuestions.length > 0 ? (answeredCount / shuffledQuestions.length) * 100 : 0;
  const currentAnswer = answers[currentQuestion.id] ?? '';
  const scoreEntries = Object.entries(scores).sort(([, a], [, b]) => a.score - b.score);
  const missedQuestions = shuffledQuestions.filter(
    (question) => submissionResult?.questionResults?.[String(question.id)]?.correct === false,
  );
  const correctQuestions = shuffledQuestions.filter(
    (question) => submissionResult?.questionResults?.[String(question.id)]?.correct === true,
  );


  const gradedReportQuestions = shuffledQuestions.filter(
    (question) => Boolean(submissionResult?.questionResults?.[String(question.id)]),
  );
  const reportAllQuestions = gradedReportQuestions.length > 0 ? gradedReportQuestions : shuffledQuestions;
  const maxStreak = ((): number => {
    let best = 0;
    let current = 0;
    for (const question of reportAllQuestions) {
      if (submissionResult?.questionResults?.[String(question.id)]?.correct) {
        current += 1;
        if (current > best) best = current;
      } else {
        current = 0;
      }
    }
    return best;
  })();

  const visibleReportQuestions = reviewFilter === 'missed'
    ? missedQuestions
    : reviewFilter === 'correct'
      ? correctQuestions
      : reportAllQuestions;

  if (showResults && submissionResult) {
    const clampedScore = Math.min(100, Math.max(0, totalScore));
    const ringRadius = 46;
    const ringCircumference = 2 * Math.PI * ringRadius;
    const ringOffset = ringCircumference * (1 - clampedScore / 100);
    const tierTone = clampedScore >= 80
      ? { stroke: '#34d399', badge: '表现出色 · 核心概念很稳', badgeClass: 'border-emerald-300/35 bg-emerald-300/[0.12] text-emerald-100' }
      : clampedScore >= 60
        ? { stroke: '#22d3ee', badge: '稳步推进 · 补齐薄弱项会更稳', badgeClass: 'border-cyan-300/35 bg-cyan-300/[0.12] text-cyan-100' }
        : { stroke: '#fbbf24', badge: '摸底完成 · 对照解析再练一轮', badgeClass: 'border-amber-300/35 bg-amber-300/[0.12] text-amber-100' };

    return (
      <div className="-m-4 min-h-[calc(100vh-3.5rem)] animate-fade-in overflow-auto bg-[#070a0d] bg-[radial-gradient(ellipse_75%_40%_at_50%_-8%,rgba(34,211,238,0.12),transparent_70%)] text-slate-100 sm:-m-6">
        <div className="border-b border-white/[0.07] bg-[#0c1117]/90 backdrop-blur-xl">
          <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-5 lg:flex-row lg:items-end lg:justify-between md:px-6">
            <div>
              <div className="mb-2.5 inline-flex items-center gap-2 rounded-full border border-cyan-300/25 bg-cyan-300/[0.08] px-3 py-1 text-xs text-cyan-100">
                <BarChart4 className="h-3.5 w-3.5" />
                测评诊断报告 · 80C51
              </div>
              <h1 id="quiz-report-title" className="text-2xl font-semibold tracking-tight text-slate-50 md:text-3xl">
                {topicFilter === ADDRESSING_TOPIC_ID
                  ? assessmentMode === 'retest' ? '3.1 寻址方式 · 再次作答报告' : '3.1 寻址方式 · 首次作答报告'
                  : topicFilter === AI_LITERACY_TOPIC_ID
                    ? 'AI素养情境测评报告'
                    : topicFilter === FINAL_OBJECTIVE_TOPIC_ID
                      ? '期末客观模拟报告'
                    : '测试诊断报告'}
              </h1>
              <p className="mt-1.5 max-w-2xl text-sm leading-6 text-slate-400">
                本次成绩与知识点掌握度已保存。以下为你整理了错题解析与巩固建议，可直接跳转复习或生成补学路径。
              </p>
              <span className="sr-only">测试完成！</span>
              <span className="sr-only">这是您的诊断报告。</span>
              <span className="sr-only">您回答了 {answeredCount} 道题，答对 {correctAnsweredCount} 道题。</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {supportsFlexibleMode && sourceQuestions.length > 5 && (
                <Button
                  type="button"
                  onClick={() => startFreshWithLimit(5)}
                  className="min-h-11 rounded-xl border border-cyan-300/30 bg-cyan-300/[0.08] text-cyan-100 hover:bg-cyan-300/[0.16]"
                >
                  <Zap className="mr-1.5 h-4 w-4" />
                  再来 5 题快练
                </Button>
              )}
              <Button
                type="button"
                onClick={handleRestart}
                className="min-h-11 rounded-xl border border-white/[0.1] bg-white/[0.04] text-slate-200 hover:bg-white/[0.08] hover:text-slate-50"
              >
                <RotateCcw className="mr-2 h-4 w-4" />
                重新测试
                <span className="sr-only">再试一次</span>
              </Button>
              {assessmentMode === 'retest' ? (
                <Button asChild className="min-h-11 rounded-xl bg-cyan-300 text-[#001014] hover:bg-cyan-200">
                  <Link href="/tasks">继续：返回任务回执<ArrowRight className="ml-2 h-4 w-4" /></Link>
                </Button>
              ) : topicFilter === ADDRESSING_TOPIC_ID ? (
                <Button asChild className="min-h-11 rounded-xl bg-cyan-300 text-[#001014] hover:bg-cyan-200">
                  <Link href={addressingRemediationHref}>继续：查看补学清单<ArrowRight className="ml-2 h-4 w-4" /></Link>
                </Button>
              ) : topicFilter === AI_LITERACY_TOPIC_ID ? (
                <Button asChild className="min-h-11 rounded-xl bg-cyan-300 text-[#001014] hover:bg-cyan-200">
                  <Link href="/knowledge-graph?chapter=10&node=10.5">继续：核对责任使用清单<ArrowRight className="ml-2 h-4 w-4" /></Link>
                </Button>
              ) : weakKAs.length > 0 ? (
                <Button onClick={handleGeneratePlan} disabled={isGeneratingPlan} className="min-h-11 rounded-xl bg-cyan-300 text-[#001014] hover:bg-cyan-200">
                  {isGeneratingPlan ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                  {isGeneratingPlan ? '正在生成路径…' : '继续：生成补学路径'}
                  {!isGeneratingPlan && <ArrowRight className="ml-2 h-4 w-4" />}
                </Button>
              ) : (
                <Button asChild className="min-h-11 rounded-xl bg-cyan-300 text-[#001014] hover:bg-cyan-200">
                  <Link href={WORKSHOP_PRIMARY ? '/workshop' : '/simulation'}>
                    {WORKSHOP_PRIMARY ? '继续：进入实战工坊' : '继续：进入仿真实践'}
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </Link>
                </Button>
              )}
            </div>
          </div>
        </div>

        <div className="mx-auto max-w-6xl px-4 pt-5 md:px-6">
          <QuizEvidenceBanner evidence={quizEvidence} />
        </div>

        <section aria-labelledby="quiz-report-title" className="mx-auto grid max-w-6xl items-start gap-5 px-4 py-5 xl:grid-cols-[minmax(0,1fr)_320px] md:px-6">
          <section className="space-y-5">
            {/* Hero Celebration Card */}
            <div className="rounded-2xl border border-white/[0.09] bg-[#0c121a]/90 p-5 sm:p-6 shadow-xl shadow-black/30">
              <div className="flex flex-col gap-6 lg:flex-row lg:items-center">
                <div className="flex items-center gap-5">
                  <div className="relative flex h-28 w-28 shrink-0 items-center justify-center">
                    <svg className="h-28 w-28 -rotate-90" viewBox="0 0 112 112" aria-hidden="true">
                      <circle
                        cx="56"
                        cy="56"
                        r={ringRadius}
                        fill="none"
                        stroke="rgba(255,255,255,0.08)"
                        strokeWidth="8"
                      />
                      <circle
                        cx="56"
                        cy="56"
                        r={ringRadius}
                        fill="none"
                        stroke={tierTone.stroke}
                        strokeWidth="8"
                        strokeLinecap="round"
                        strokeDasharray={ringCircumference}
                        strokeDashoffset={ringOffset}
                      />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <span className="font-mono text-2xl font-bold text-slate-50">{totalScore.toFixed(0)}%</span>
                      <span className="text-[10px] text-slate-400">本次得分</span>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <div className={cn('inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium', tierTone.badgeClass)}>
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                      {tierTone.badge}
                    </div>
                    {maxStreak >= 2 && (
                      <div className="flex items-center gap-1.5 text-xs font-medium text-amber-200">
                        <Flame className="h-4 w-4 text-amber-300" aria-hidden="true" />
                        最高连对 {maxStreak} 题
                      </div>
                    )}
                    <p className="text-xs text-slate-400">
                      本轮共计分 {submissionResult.totalQuestions} 题，答对 {correctAnsweredCount} 题
                    </p>
                  </div>
                </div>

                <div className="grid flex-1 gap-3 sm:grid-cols-2 xl:grid-cols-4 stagger-children">
                  <div className="glass-hover animate-slide-up rounded-xl border border-white/[0.08] bg-black/25 p-4 transition-all">
                    <div className="chip-mark mb-2.5 flex h-7 w-7 items-center justify-center rounded-md"><ClipboardCheck className="h-3.5 w-3.5 text-cyan-100" /></div>
                    <div className="font-mono text-2xl text-slate-50 stat-glow">{submissionResult.totalQuestions}</div>
                    <div className="text-xs text-slate-400">计分题数</div>
                  </div>
                  <div className="glass-hover animate-slide-up rounded-xl border border-white/[0.08] bg-black/25 p-4 transition-all">
                    <div className="chip-mark mb-2.5 flex h-7 w-7 items-center justify-center rounded-md"><CheckCircle className="h-3.5 w-3.5 text-emerald-100" /></div>
                    <div className="font-mono text-2xl text-slate-50 stat-glow">{correctAnsweredCount}</div>
                    <div className="text-xs text-slate-400">答对题</div>
                  </div>
                  <div className="glass-hover animate-slide-up rounded-xl border border-white/[0.08] bg-black/25 p-4 transition-all">
                    <div className="chip-mark mb-2.5 flex h-7 w-7 items-center justify-center rounded-md"><Target className="h-3.5 w-3.5 text-amber-100" /></div>
                    <div className="font-mono text-2xl text-slate-50 stat-glow">{weakKAs.length}</div>
                    <div className="text-xs text-slate-400">待巩固知识点</div>
                  </div>
                  <div className="glass-hover animate-slide-up rounded-xl border border-white/[0.08] bg-black/25 p-4 transition-all">
                    <div className="chip-mark mb-2.5 flex h-7 w-7 items-center justify-center rounded-md"><ListChecks className="h-3.5 w-3.5 text-slate-200" /></div>
                    <div className="font-mono text-2xl text-slate-50 stat-glow">{shuffledQuestions.length}</div>
                    <div className="text-xs text-slate-400">本组题量</div>
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-[#0c121a]/90">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] px-5 py-4">
                <div>
                  <h2 className="text-lg font-semibold text-slate-50">知识点掌握度</h2>
                  <span className="sr-only">知识原子掌握度分析</span>
                  <p className="mt-1 text-xs text-slate-400">按得分从低到高排序，薄弱环节优先前置。</p>
                </div>
                <span className="rounded-full border border-white/[0.08] bg-black/20 px-3 py-1 font-mono text-xs text-slate-400">
                  {scoreEntries.length} 个知识点
                </span>
              </div>
              <div className="grid gap-3 p-5 lg:grid-cols-2">
                {scoreEntries.map(([ka, result]) => (
                  <div key={ka} className="glass-hover animate-slide-up rounded-xl border border-white/[0.08] bg-black/20 p-4 transition-all">
                    <div className="mb-3 flex items-center justify-between gap-3">
                      <span className="min-w-0">
                        <KaChip ka={ka} />
                      </span>
                      <span
                        className={cn(
                          'shrink-0 font-mono text-sm font-semibold',
                          result.score < 50 ? 'text-red-300' : result.score < 80 ? 'text-amber-300' : 'text-emerald-300'
                        )}
                      >
                        {result.score.toFixed(0)}%
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-white/[0.08]">
                      <div
                        className={cn(
                          'h-full rounded-full transition-all duration-500',
                          result.score < 50 ? 'bg-gradient-to-r from-red-400 to-amber-400' : result.score < 80 ? 'bg-gradient-to-r from-amber-300 to-yellow-300' : 'bg-gradient-to-r from-cyan-300 to-emerald-300'
                        )}
                        style={{ width: `${Math.min(100, Math.max(0, result.score))}%` }}
                      />
                    </div>
                    <div className="mt-2 font-mono text-[11px] text-slate-400">答对 {result.correct}/{result.total} 题</div>
                  </div>
                ))}
                {scoreEntries.length === 0 && (
                  <div className="rounded-xl border border-amber-300/20 bg-amber-300/[0.06] p-4 text-sm leading-6 text-amber-100 lg:col-span-2" role="status">
                    暂未收到各知识点分项统计。
                  </div>
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-[#0c121a]/90">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] px-5 py-4">
                <div>
                  <h2 className="text-lg font-semibold text-slate-50">逐题解析回看</h2>
                  <p className="mt-1 text-xs text-slate-400">直观对比你的选择与正确答案，快速定位讲义。</p>
                </div>
                <div className="flex flex-wrap gap-1.5" role="group" aria-label="题目筛选">
                  <button
                    type="button"
                    aria-pressed={reviewFilter === 'missed'}
                    onClick={() => setReviewFilter('missed')}
                    className={cn(
                      'min-h-10 rounded-full border px-3.5 py-1.5 text-xs font-medium transition',
                      reviewFilter === 'missed'
                        ? 'border-red-300/50 bg-red-300/[0.14] text-red-100'
                        : 'border-white/[0.08] bg-white/[0.03] text-slate-400 hover:bg-white/[0.07] hover:text-slate-200',
                    )}
                  >
                    错题 ({missedQuestions.length})
                  </button>
                  <button
                    type="button"
                    aria-pressed={reviewFilter === 'all'}
                    onClick={() => setReviewFilter('all')}
                    className={cn(
                      'min-h-10 rounded-full border px-3.5 py-1.5 text-xs font-medium transition',
                      reviewFilter === 'all'
                        ? 'border-cyan-300/50 bg-cyan-300/[0.14] text-cyan-100'
                        : 'border-white/[0.08] bg-white/[0.03] text-slate-400 hover:bg-white/[0.07] hover:text-slate-200',
                    )}
                  >
                    全部 ({reportAllQuestions.length})
                  </button>
                  <button
                    type="button"
                    aria-pressed={reviewFilter === 'correct'}
                    onClick={() => setReviewFilter('correct')}
                    className={cn(
                      'min-h-10 rounded-full border px-3.5 py-1.5 text-xs font-medium transition',
                      reviewFilter === 'correct'
                        ? 'border-emerald-300/50 bg-emerald-300/[0.14] text-emerald-100'
                        : 'border-white/[0.08] bg-white/[0.03] text-slate-400 hover:bg-white/[0.07] hover:text-slate-200',
                    )}
                  >
                    答对 ({correctQuestions.length})
                  </button>
                </div>
              </div>
              <div className="space-y-3 p-5">
                {visibleReportQuestions.map((question) => {
                  const qResult = submissionResult.questionResults[String(question.id)];
                  const isCorrect = qResult?.correct === true;
                  const pickedAnswer = answers[question.id] ?? '';
                  return (
                    <div
                      key={question.id}
                      className={cn(
                        'rounded-xl border p-4 sm:p-5',
                        isCorrect
                          ? 'border-emerald-300/20 bg-emerald-300/[0.05]'
                          : 'border-red-300/20 bg-red-300/[0.06]',
                      )}
                    >
                      <div className="flex items-start gap-3">
                        {isCorrect ? (
                          <CheckCircle className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
                        ) : (
                          <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-300" />
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-medium leading-6 text-slate-100">
                            第 {shuffledQuestions.findIndex(item => item.id === question.id) + 1} 题：{question.questionText}
                          </div>

                          {question.type === 'multiple-choice' && (
                            <div className="mt-3 grid gap-2 sm:grid-cols-2">
                              {question.options.map((opt, idx) => {
                                const isOptCorrect = opt === qResult?.correctAnswer;
                                const isOptPickedWrong = !isCorrect && opt === pickedAnswer;
                                return (
                                  <div
                                    key={opt}
                                    className={cn(
                                      'flex items-center gap-2 rounded-lg border px-3 py-2 text-xs',
                                      isOptCorrect
                                        ? 'border-emerald-300/45 bg-emerald-300/[0.12] text-emerald-100'
                                        : isOptPickedWrong
                                          ? 'border-red-300/45 bg-red-300/[0.12] text-red-100'
                                          : 'border-white/[0.06] bg-black/20 text-slate-400',
                                    )}
                                  >
                                    <span className="min-w-0 flex-1">{String.fromCharCode(65 + idx)}. {opt}</span>
                                    {isOptCorrect && <Check className="h-3.5 w-3.5 shrink-0 text-emerald-300" aria-hidden="true" />}
                                  </div>
                                );
                              })}
                            </div>
                          )}

                          <div className="mt-3 grid gap-2 text-xs text-slate-400 sm:grid-cols-2">
                            <div className="rounded-lg border border-white/[0.08] bg-black/20 p-2.5">
                              <span className="text-slate-500">你的答案：</span>
                              <span className={cn('ml-1 font-semibold text-slate-200', question.type === 'code-completion' && 'font-code')}>
                                {pickedAnswer || '未作答'}
                              </span>
                            </div>
                            <div className="rounded-lg border border-emerald-300/20 bg-emerald-300/[0.06] p-2.5">
                              <span className="text-slate-500">正确答案：</span>
                              <span className={cn('ml-1 font-semibold text-emerald-200', question.type === 'code-completion' && 'font-code')}>
                                {qResult?.correctAnswer || '以教师复核结果为准'}
                              </span>
                            </div>
                          </div>
                          <QuestionExplanation result={qResult} />
                          <div className="mt-3 flex flex-wrap items-center gap-3">
                            <Button asChild variant="link" size="sm" className="h-auto p-0 text-cyan-200 hover:text-cyan-100">
                              <Link href={`/lesson-notes?unit=${question.chapter}`}>
                                <BookCopy className="mr-1.5 h-4 w-4" />
                                第 {question.chapter} 章讲义
                              </Link>
                            </Button>
                            <Button asChild variant="link" size="sm" className="h-auto p-0 text-slate-300 hover:text-slate-100">
                              <Link href={`/#item-${question.chapter}`}>
                                课程第 {question.chapter} 章
                              </Link>
                            </Button>
                            <KaChip ka={question.ka} />
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
                {visibleReportQuestions.length === 0 && (
                  <div className="flex items-center gap-3 rounded-xl border border-emerald-300/20 bg-emerald-300/[0.08] p-4 text-sm text-emerald-100">
                    <CheckCircle className="h-4 w-4" />
                    {reviewFilter === 'missed' ? '本次测试没有错题。' : '当前筛选下暂无题目。'}
                  </div>
                )}
              </div>
            </div>
          </section>

          <aside className="space-y-5 xl:sticky xl:top-20 xl:self-start">
            <div className="rounded-2xl border border-white/[0.08] bg-[#0c121a]/90 p-5">
              <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-slate-50">
                <Lightbulb className="h-4 w-4 text-amber-300" />
                下一步建议
              </div>
              {assessmentMode === 'retest' ? (
                <div className="space-y-3">
                  {weakKAs.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {weakKAs.slice(0, 8).map((ka) => (
                        <KaChip key={ka} ka={ka} className="border-amber-300/20 bg-amber-300/[0.08] text-amber-100" />
                      ))}
                    </div>
                  )}
                  <div className="rounded-md border border-emerald-300/20 bg-emerald-300/[0.08] p-3 text-sm text-emerald-100">
                    再次测评结果已保存。可返回任务页查看完成状态。
                  </div>
                  <Button asChild className="w-full min-h-11 bg-cyan-300 text-[#001014] hover:bg-cyan-200">
                    <Link href="/tasks">
                      <ClipboardCheck className="mr-2 h-4 w-4" />
                      返回任务查看完成回执
                    </Link>
                  </Button>
                </div>
              ) : topicFilter === ADDRESSING_TOPIC_ID ? (
                <div className="space-y-4">
                  {weakKAs.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {weakKAs.slice(0, 8).map((ka) => (
                        <KaChip key={ka} ka={ka} className="border-amber-300/20 bg-amber-300/[0.08] text-amber-100" />
                      ))}
                    </div>
                  ) : (
                    <div className="rounded-md border border-emerald-300/20 bg-emerald-300/[0.08] p-3 text-sm text-emerald-100">
                      本次专项测评未发现薄弱节点，可确认本次诊断并继续后续学习。
                    </div>
                  )}
                  <Button asChild className="w-full min-h-11 bg-cyan-300 text-[#001014] hover:bg-cyan-200">
                    <Link href={addressingRemediationHref}>
                      <GitBranch className="mr-2 h-4 w-4" />
                      {weakKAs.length > 0 ? '按测评记录补学' : '确认本次诊断并继续'}
                    </Link>
                  </Button>
                </div>
              ) : topicFilter === AI_LITERACY_TOPIC_ID ? (
                <div className="space-y-4">
                  {weakKAs.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {weakKAs.map((ka) => (
                        <KaChip key={ka} ka={ka} className="border-amber-300/20 bg-amber-300/[0.08] text-amber-100" />
                      ))}
                    </div>
                  ) : (
                    <div className="rounded-md border border-emerald-300/20 bg-emerald-300/[0.08] p-3 text-sm text-emerald-100">
                      五个AI素养情境均已通过。后续使用AI时仍需保留核验、引用和修改记录。
                    </div>
                  )}
                  <Button asChild className="w-full min-h-11 bg-cyan-300 text-[#001014] hover:bg-cyan-200">
                    <Link href="/knowledge-graph?chapter=10&node=10.5">
                      <GitBranch className="mr-2 h-4 w-4" />
                      返回10.5查看责任使用清单
                    </Link>
                  </Button>
                </div>
              ) : weakKAs.length > 0 ? (
                <div className="space-y-4">
                  <div className="flex flex-wrap gap-2">
                    {weakKAs.slice(0, 8).map((ka) => (
                      <KaChip key={ka} ka={ka} className="border-amber-300/20 bg-amber-300/[0.08] text-amber-100" />
                    ))}
                  </div>
                  <Button
                    onClick={handleGeneratePlan}
                    className="w-full min-h-11 bg-cyan-300 text-[#001014] hover:bg-cyan-200"
                    disabled={isGeneratingPlan}
                  >
                    {isGeneratingPlan ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        生成中...
                      </>
                    ) : (
                      <>
                        <GitBranch className="mr-2 h-4 w-4" />
                        生成学习计划
                        <span className="sr-only">获取个性化学习计划</span>
                      </>
                    )}
                  </Button>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="rounded-md border border-emerald-300/20 bg-emerald-300/[0.08] p-3 text-sm text-emerald-100">
                    当前没有明显薄弱项，可以继续动手练一练硬件与电路。
                  </div>
                  <Button asChild className="w-full min-h-11 bg-cyan-300 text-[#001014] hover:bg-cyan-200">
                    <Link href={WORKSHOP_PRIMARY ? '/workshop' : '/simulation'}>
                      {WORKSHOP_PRIMARY ? '进入实战工坊' : '进入仿真实验'}
                    </Link>
                  </Button>
                </div>
              )}

              {!taskPathId && (
                <div className="mt-4 flex flex-col gap-2 border-t border-white/[0.08] pt-4 text-xs">
                  {topicFilter !== FINAL_OBJECTIVE_TOPIC_ID && (
                    <Link
                      href={`/quiz?topic=${FINAL_OBJECTIVE_TOPIC_ID}`}
                      className="flex min-h-10 items-center justify-between rounded-md border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-slate-300 hover:bg-white/[0.07] hover:text-slate-100"
                    >
                      <span>挑战期末客观模拟</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  )}
                  <Link
                    href="/games"
                    className="flex min-h-10 items-center justify-between rounded-md border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-slate-300 hover:bg-white/[0.07] hover:text-slate-100"
                  >
                    <span>去闯关小游戏巩固手感</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              )}
            </div>
          </aside>
        </section>
      </div>
    );
  }


  const totalFinalObjectiveCount = FINAL_OBJECTIVE_CHOICE_COUNT;

  // 一键组卷：时间戳+随机尾部生成新种子，push 进历史（后退可回上一套卷续答）。
  const regenerateFinalObjectivePaper = (): void => {
    if (submissionResult) {
      // 已交卷的卷面随时可换，无需确认
    } else if (answeredCount > 0) {
      const ok = window.confirm('换一套卷会生成全新题目。当前卷的作答已按卷面编号自动保存，浏览器后退即可回到本卷续答。确认换卷？');
      if (!ok) return;
    }
    const serial = Date.now().toString(36);
    const rand = Math.random().toString(36).slice(2, 8);
    router.push(`/quiz?topic=${FINAL_OBJECTIVE_TOPIC_ID}&seed=s${serial}-${rand}`);
  };
  const backToFinalObjectiveStandard = (): void => {
    router.push(`/quiz?topic=${FINAL_OBJECTIVE_TOPIC_ID}`);
  };
  const isComprehensiveMode = !chapterFilter && !topicFilter;
  // 自测卷与固定卷都允许提前交卷：模拟考试也允许提前交卷，按已作答评分并在报告中注明。
  const canEarlySubmit = !hasPendingSubmission && answeredCount > 0 && answeredCount < shuffledQuestions.length;
  const encouragementText = hasPendingSubmission
    ? '正在等待确认上一次交卷回执，请直接重试核对'
    : answeredCount === 0
      ? '选一个答案开始，支持随时提前交卷'
      : unansweredCount === 0
        ? '全部答完！点击右侧立即揭晓成绩与解析'
        : unansweredCount <= 2
          ? `还差最后 ${unansweredCount} 题，马上收尾`
          : `已答 ${answeredCount}/${shuffledQuestions.length} · 保持节奏`;

  return (
    <div className="-m-4 min-h-[calc(100vh-3.5rem)] overflow-auto bg-[#070a0d] bg-[radial-gradient(ellipse_75%_40%_at_50%_-8%,rgba(34,211,238,0.12),transparent_70%)] text-slate-100 sm:-m-6">
      {/* Studio Top Bar */}
      <div className="sticky top-0 z-20 border-b border-white/[0.06] bg-[#070a0d]/85 backdrop-blur-xl">
        <div className="mx-auto max-w-3xl px-4 py-3 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 id="quiz-assessment-title" className="text-base font-semibold tracking-tight text-slate-50 sm:text-lg">
                {topicFilter === ADDRESSING_TOPIC_ID
                  ? assessmentMode === 'retest' ? '3.1 寻址方式 · 再次测评' : '3.1 寻址方式 · 专项测评'
                  : topicFilter === AI_LITERACY_TOPIC_ID
                    ? '10.5 AI素养与责任使用 · 情境测评'
                  : topicFilter === FINAL_OBJECTIVE_TOPIC_ID
                    ? '期末客观模拟'
                  : chapterFilter ? `第 ${chapterFilter} 章 测验` : '综合测评'}
              </h1>

              {!taskPathId && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <Link
                    href="/quiz"
                    className={cn(
                      'inline-flex min-h-9 items-center rounded-full border px-3 py-1 text-xs font-medium transition',
                      isComprehensiveMode
                        ? 'border-cyan-300/60 bg-cyan-300/[0.15] text-cyan-50'
                        : 'border-white/[0.1] bg-white/[0.04] text-slate-300 hover:bg-white/[0.08] hover:text-slate-100',
                    )}
                  >
                    {chapterFilter !== null || topicFilter !== null ? '返回综合' : '综合'}
                  </Link>
                  <Link
                    href={`/quiz?topic=${FINAL_OBJECTIVE_TOPIC_ID}`}
                    className={cn(
                      'inline-flex min-h-9 items-center rounded-full border px-3 py-1 text-xs font-medium transition',
                      topicFilter === FINAL_OBJECTIVE_TOPIC_ID
                        ? 'border-cyan-300/60 bg-cyan-300/[0.15] text-cyan-50'
                        : 'border-white/[0.1] bg-white/[0.04] text-slate-300 hover:border-cyan-300/35 hover:text-cyan-100',
                    )}
                  >
                    期末客观模拟 · {totalFinalObjectiveCount} 题
                  </Link>
                  <details className="group relative">
                    <summary className="flex min-h-9 cursor-pointer list-none items-center gap-1 rounded-full border border-white/[0.1] bg-white/[0.04] px-3 py-1 text-xs font-medium text-slate-300 hover:bg-white/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-200">
                      <span>{chapterFilter ? `第 ${chapterFilter} 章` : '按章刷题'}</span>
                      <ChevronDown className="h-3.5 w-3.5 transition-transform group-open:rotate-180" aria-hidden="true" />
                    </summary>
                    <div className="absolute left-0 z-30 mt-2 w-[272px] rounded-2xl border border-white/[0.12] bg-[#0d141c]/95 p-3 shadow-2xl shadow-black/70 backdrop-blur-xl sm:w-[310px]">
                      <div className="mb-2 text-[11px] font-medium text-slate-400">选择章节直接开练</div>
                      <div className="grid grid-cols-5 gap-1.5">
                        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((ch) => {
                          const isExtensionUnit = ch === 4 || ch === 9 || ch === 10;
                          return (
                            <Link
                              key={ch}
                              href={`/quiz?chapter=${ch}`}
                              className={cn(
                                'flex min-h-9 flex-col items-center justify-center rounded-lg border text-xs transition',
                                chapterFilter === ch
                                  ? 'border-cyan-300/60 bg-cyan-300/[0.18] font-semibold text-cyan-50'
                                  : 'border-white/[0.08] bg-white/[0.03] text-slate-300 hover:border-cyan-300/35 hover:text-cyan-100',
                              )}
                            >
                              <span>{ch}章</span>
                              {isExtensionUnit && (
                                <span className="text-[9px] font-normal leading-3 text-amber-300/90">拓展·不考</span>
                              )}
                            </Link>
                          );
                        })}
                      </div>
                      <div className="mt-1.5 text-[10px] leading-4 text-slate-500">4/9/10 章为拓展单元，2026 秋期末不考；其余章节默认隐藏电机、并行扩展等拓展题。</div>
                      <div className="mt-2.5 border-t border-white/[0.08] pt-2">
                        <div className="mb-1.5 text-[11px] text-slate-500">第 8 章讲义随堂测</div>
                        <div className="flex flex-wrap gap-1.5">
                          <Link href="/lesson-notes?note=u8-quiz-part1" className="rounded-md border border-white/[0.08] bg-white/[0.03] px-2 py-1 text-[11px] text-slate-300 hover:text-cyan-100">上节测</Link>
                          <Link href="/lesson-notes?note=u8-quiz-part2" className="rounded-md border border-white/[0.08] bg-white/[0.03] px-2 py-1 text-[11px] text-slate-300 hover:text-cyan-100">下节测</Link>
                          <Link href="/lesson-notes?note=u8-exam-pack" className="rounded-md border border-white/[0.08] bg-white/[0.03] px-2 py-1 text-[11px] text-slate-300 hover:text-cyan-100">压轴包</Link>
                        </div>
                      </div>
                    </div>
                  </details>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {topicFilter === null && (extensionHiddenCount > 0 || showExtension) && (
                <button
                  type="button"
                  aria-pressed={showExtension}
                  disabled={isSavingResults || hasPendingSubmission}
                  onClick={() => setShowExtension((value) => !value)}
                  className={cn(
                    'inline-flex min-h-9 items-center rounded-full border px-3 py-1 text-xs font-medium transition disabled:opacity-50',
                    showExtension
                      ? 'border-amber-300/50 bg-amber-300/[0.14] text-amber-100'
                      : 'border-white/[0.1] bg-white/[0.04] text-slate-300 hover:bg-white/[0.08] hover:text-slate-100',
                  )}
                >
                  {showExtension ? '收起拓展题' : `显示拓展题（${extensionHiddenCount} 题期末不考）`}
                </button>
              )}
              {supportsFlexibleMode && sourceQuestions.length > 5 && (
                <div className="inline-flex items-center rounded-full border border-white/[0.1] bg-white/[0.03] p-0.5 text-xs" role="group" aria-label="练习题量">
                  {([5, 10, 'all'] as const).map((limit) => {
                    if (limit === 10 && sourceQuestions.length <= 10) return null;
                    const active = questionLimit === limit;
                    const label = limit === 5 ? '5题快练' : limit === 10 ? '10题巩固' : `全卷(${sourceQuestions.length}题)`;
                    return (
                      <button
                        key={String(limit)}
                        type="button"
                        aria-pressed={active}
                        disabled={isSavingResults || hasPendingSubmission}
                        onClick={() => handleQuestionLimitChange(limit)}
                        className={cn(
                          'min-h-8 rounded-full px-2.5 py-1 text-xs font-medium transition disabled:opacity-50',
                          active
                            ? 'bg-cyan-300 text-[#001014] shadow-sm'
                            : 'text-slate-400 hover:text-slate-100',
                        )}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* 抽屉式答题卡 */}
              <details className="group relative">
                <summary className="flex min-h-9 cursor-pointer list-none items-center gap-1.5 rounded-full border border-white/[0.12] bg-white/[0.04] px-3 py-1 text-xs font-medium text-slate-200 hover:bg-white/[0.09] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-200">
                  <LayoutGrid className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
                  <span>题目导航 · 第 {currentQuestionIndex + 1}/{shuffledQuestions.length} 题</span>
                  <ChevronDown className="h-3.5 w-3.5 text-slate-400 transition-transform group-open:rotate-180" aria-hidden="true" />
                </summary>
                <div className="absolute right-0 z-30 mt-2 w-[300px] rounded-2xl border border-white/[0.12] bg-[#0d141c]/95 p-4 shadow-2xl shadow-black/75 backdrop-blur-xl sm:w-[340px]">
                  <div className="mb-3 flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-100">答题卡</span>
                    <span className="font-mono text-xs text-slate-400">已答 {answeredCount}/{shuffledQuestions.length}</span>
                  </div>
                  <div className="grid max-h-[260px] grid-cols-5 gap-2 overflow-y-auto pr-1">
                    {shuffledQuestions.map((question, index) => {
                      const status = answerStatus[question.id];
                      const hasAnswer = !!answers[question.id]?.trim();
                      const isCurrent = index === currentQuestionIndex;
                      const isFlagged = Boolean(flaggedIds[question.id]);
                      return (
                        <button
                          key={question.id}
                          type="button"
                          onClick={() => goToQuestion(index)}
                          className={cn(
                            'relative flex aspect-square min-h-10 items-center justify-center rounded-lg border font-mono text-xs transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-100',
                            isCurrent && 'border-cyan-300 bg-cyan-300/20 font-semibold text-cyan-50 ring-1 ring-cyan-300/40',
                            !isCurrent && status === 'correct' && 'border-emerald-300/40 bg-emerald-300/[0.12] text-emerald-100',
                            !isCurrent && status === 'incorrect' && 'border-red-300/40 bg-red-300/[0.12] text-red-100',
                            !isCurrent && !status && hasAnswer && 'border-emerald-400/40 bg-emerald-400/15 text-emerald-100',
                            !isCurrent && !status && !hasAnswer && 'border-white/[0.08] bg-white/[0.03] text-slate-400 hover:border-white/20 hover:text-slate-100',
                          )}
                          aria-label={`第 ${index + 1} 题`}
                          aria-current={isCurrent ? 'step' : undefined}
                        >
                          <span>{index + 1}</span>
                          {isFlagged && (
                            <span
                              aria-hidden="true"
                              className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-amber-300"
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                  <div className="mt-3 space-y-2.5 border-t border-white/[0.08] pt-3 text-xs text-slate-400">
                    {(unansweredCount > 0 || flaggedCount > 0) && (
                      <div className="flex flex-wrap gap-2">
                        {unansweredCount > 0 && (
                          <button
                            type="button"
                            onClick={jumpToNextUnanswered}
                            className="min-h-9 flex-1 rounded-lg border border-white/[0.1] bg-white/[0.04] px-2.5 py-1.5 text-xs text-slate-200 hover:bg-white/[0.08]"
                          >
                            跳到未答题
                          </button>
                        )}
                        {flaggedCount > 0 && (
                          <button
                            type="button"
                            onClick={jumpToNextFlagged}
                            className="min-h-9 rounded-lg border border-amber-300/30 bg-amber-300/[0.1] px-2.5 py-1.5 text-xs text-amber-100 hover:bg-amber-300/[0.18]"
                          >
                            待查 ({flaggedCount})
                          </button>
                        )}
                      </div>
                    )}
                    <div className="flex items-center justify-between gap-2">
                      <KaChip ka={currentQuestion.ka} />
                      {flaggedCount > 0 && <span className="text-[11px] text-amber-300">已标 {flaggedCount} 题</span>}
                    </div>
                    <div className="text-[11px] leading-5 text-slate-500">
                      正确答案将在交卷成功后由服务端统一返回。
                    </div>
                  </div>
                </div>
              </details>
            </div>
          </div>

          {topicFilter === FINAL_OBJECTIVE_TOPIC_ID && (
            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-slate-400">
              <span>
                {FINAL_OBJECTIVE_CHOICE_COUNT} 道单选，80C51 口径、不计时。
                {finalObjectiveSeed ? `本卷编号 ${finalObjectiveSeed}` : '本卷为标准卷'}
              </span>
              <button
                type="button"
                onClick={regenerateFinalObjectivePaper}
                className="rounded-full border border-cyan-300/40 bg-cyan-300/10 px-2.5 py-0.5 font-medium text-cyan-200 transition hover:border-cyan-200/60 hover:bg-cyan-300/20"
              >
                换一套卷
              </button>
              {finalObjectiveSeed && (
                <button
                  type="button"
                  onClick={backToFinalObjectiveStandard}
                  className="rounded-full border border-white/[0.12] px-2.5 py-0.5 text-slate-400 transition hover:border-white/25 hover:text-slate-200"
                >
                  回标准卷
                </button>
              )}
            </div>
          )}

          {/* Interactive Segmented Progress Rail */}
          <div className="mt-3 flex items-center gap-3">
            {shuffledQuestions.length <= 25 ? (
              <div className="flex flex-1 items-center gap-1.5" role="group" aria-label="题目进度条">
                {shuffledQuestions.map((question, index) => {
                  const hasAnswer = !!answers[question.id]?.trim();
                  const isCurrent = index === currentQuestionIndex;
                  const isFlagged = Boolean(flaggedIds[question.id]);
                  return (
                    <button
                      key={question.id}
                      type="button"
                      onClick={() => goToQuestion(index)}
                      aria-label={`进度第 ${index + 1} 题`}
                      title={`第 ${index + 1} 题${isFlagged ? '（待查）' : hasAnswer ? '（已答）' : ''}`}
                      className={cn(
                        'h-2 flex-1 rounded-full transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300',
                        isCurrent
                          ? 'h-2.5 bg-cyan-300 shadow-[0_0_12px_rgba(103,232,249,0.75)]'
                          : isFlagged
                            ? 'bg-amber-300/85 hover:bg-amber-300'
                            : hasAnswer
                              ? 'bg-emerald-400/80 hover:bg-emerald-300'
                              : 'bg-white/[0.12] hover:bg-white/25',
                      )}
                    />
                  );
                })}
              </div>
            ) : (
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/[0.1]">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-cyan-300 to-emerald-400 transition-all duration-300"
                  style={{ width: `${answerProgress}%` }}
                />
              </div>
            )}
            <span className="shrink-0 font-mono text-xs text-slate-400">
              {answeredCount}/{shuffledQuestions.length}
            </span>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-3xl px-4 pt-4 sm:px-6">
        <QuizEvidenceBanner evidence={quizEvidence} />
      </div>

      {/* Centered Single-Question Immersion Stage */}
      <section aria-labelledby="quiz-assessment-title" className="mx-auto max-w-2xl px-4 pb-10 pt-5 sm:px-6">
        <div
          key={currentQuestion.id}
          className="animate-slide-up rounded-2xl border border-white/[0.09] bg-[#0c121a]/85 p-6 shadow-[0_24px_64px_-24px_rgba(0,0,0,0.85)] backdrop-blur-md sm:p-8"
        >
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-full border border-cyan-300/30 bg-cyan-300/[0.1] px-3 py-1 font-mono font-medium text-cyan-100">
                第 {currentQuestionIndex + 1} / {shuffledQuestions.length} 题
              </span>
              <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-slate-300">
                第 {currentQuestion.chapter} 章
              </span>
              <span className="text-slate-400">
                {currentQuestion.type === 'code-completion' ? '代码填空' : '单选题'}
              </span>
              {topicFilter === null && (() => {
                const tag = examTagFor(currentQuestion, courseCode);
                return (
                  <span
                    className={cn(
                      'rounded-full border px-2.5 py-1 text-[11px]',
                      tag.stars === 0
                        ? 'border-amber-300/30 bg-amber-300/[0.08] text-amber-200'
                        : 'border-white/[0.08] bg-white/[0.03] text-slate-400',
                    )}
                    title="2026 秋期末考查口径"
                  >
                    {tag.stars > 0
                      ? `${tag.chapterLabel} ${'★'.repeat(tag.stars)} · ${tag.typeLabel}`
                      : `${tag.chapterLabel} · ${tag.typeLabel}`}
                  </span>
                );
              })()}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => toggleFlagQuestion(currentQuestion.id)}
                aria-pressed={isCurrentFlagged}
                className={cn(
                  'inline-flex min-h-9 items-center gap-1 rounded-full border px-3 py-1 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300',
                  isCurrentFlagged
                    ? 'border-amber-300/60 bg-amber-300/[0.16] text-amber-100'
                    : 'border-white/[0.08] bg-white/[0.03] text-slate-400 hover:bg-white/[0.08] hover:text-slate-200',
                )}
              >
                <Flag className="h-3 w-3" aria-hidden="true" />
                {isCurrentFlagged ? '已标记待查' : '标记待查'}
              </button>
              <button
                type="button"
                onClick={toggleAutoAdvance}
                aria-pressed={autoAdvance}
                disabled={isAnswerInputLocked}
                title="选择单选题选项后自动跳到下一题"
                className={cn(
                  'inline-flex min-h-9 items-center gap-1 rounded-full border px-3 py-1 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 disabled:opacity-50',
                  autoAdvance
                    ? 'border-cyan-300/60 bg-cyan-300/[0.15] text-cyan-100'
                    : 'border-white/[0.08] bg-white/[0.03] text-slate-400 hover:bg-white/[0.08] hover:text-slate-200',
                )}
              >
                <Zap className="h-3 w-3" aria-hidden="true" />
                选完自动切题
              </button>
            </div>
          </div>

          <h2
            ref={questionHeadingRef}
            tabIndex={-1}
            className="text-xl font-semibold leading-8 tracking-[-0.01em] text-slate-50 focus-visible:outline-none sm:text-[22px] sm:leading-9"
          >
            {currentQuestion.questionText}
          </h2>

          <div className="mt-6 space-y-5">
            {hasPendingSubmission && (
              <div
                className="rounded-xl border border-amber-300/30 bg-amber-300/[0.08] px-4 py-3 text-sm leading-6 text-amber-100"
                role="status"
              >
                原交卷结果尚待确认，答案已锁定。再次提交将按原答题内容核对，不会改写本次尝试。
              </div>
            )}

            {currentQuestion.type === 'multiple-choice' && (
              <RadioGroup
                value={currentAnswer}
                onValueChange={(value) => selectOptionWithAutoAdvance(currentQuestion.id, value)}
                onKeyDownCapture={(e) => {
                  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
                    e.preventDefault();
                  }
                }}
                className="space-y-3"
                disabled={isAnswerInputLocked}
              >
                {currentQuestion.options.map((option, index) => {
                  const correctAnswer = submissionResult?.questionResults[String(currentQuestion.id)]?.correctAnswer;
                  const isCorrectOption = option === correctAnswer;
                  const isSelectedOption = currentAnswer === option;
                  return (
                    <Label
                      key={option}
                      className={cn(
                        'group/opt relative flex min-h-[60px] cursor-pointer items-center gap-3.5 rounded-xl border border-b-[3px] px-4 py-3.5 transition-all duration-150 sm:px-5',
                        'border-white/[0.1] border-b-white/[0.16] bg-white/[0.03] text-slate-200 hover:-translate-y-[1px] hover:border-cyan-300/40 hover:bg-white/[0.06] active:translate-y-[1px] active:border-b',
                        isAnswerInputLocked && 'cursor-default hover:translate-y-0 hover:border-white/[0.1] hover:bg-white/[0.03] active:translate-y-0',
                        !isCurrentQuestionChecked && isSelectedOption && 'border-cyan-400/80 border-b-cyan-400 bg-cyan-400/[0.14] text-white shadow-[0_0_24px_rgba(34,211,238,0.16)] hover:border-cyan-400/80 hover:bg-cyan-400/[0.16]',
                        isCurrentQuestionChecked && isCorrectOption && 'border-emerald-300/60 border-b-emerald-400 bg-emerald-300/[0.12] text-emerald-100',
                        isCurrentQuestionChecked && !isCorrectOption && isSelectedOption && 'border-red-300/60 border-b-red-400 bg-red-300/[0.12] text-red-100',
                      )}
                    >
                      <RadioGroupItem value={option} id={`${currentQuestion.id}-${index}`} aria-label={option} className="sr-only" />
                      <span
                        className={cn(
                          'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border font-mono text-sm font-bold transition-colors',
                          !isCurrentQuestionChecked && isSelectedOption
                            ? 'border-cyan-300 bg-cyan-300 text-[#001014]'
                            : 'border-white/[0.14] bg-black/30 text-slate-400 group-hover/opt:border-cyan-300/40 group-hover/opt:text-cyan-100',
                        )}
                      >
                        {String.fromCharCode(65 + index)}
                      </span>
                      <span className="min-w-0 flex-1 text-sm leading-6 sm:text-base">{option}</span>
                      {!isCurrentQuestionChecked && isSelectedOption && (
                        <span className="animate-scale-in flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-cyan-300/20 text-cyan-200" aria-hidden="true">
                          <Check className="h-3.5 w-3.5" />
                        </span>
                      )}
                    </Label>
                  );
                })}
              </RadioGroup>
            )}

            {currentQuestion.type === 'code-completion' && ((): React.JSX.Element => {
              const codeCompletionQuestion = currentQuestion as Extract<PublicQuestion, { type: 'code-completion' }>;
              const codeParts = codeCompletionQuestion.code.split('___');
              return (
                <div className="space-y-3 rounded-xl border border-white/[0.08] bg-[#05080d] p-4">
                  {codeParts[0] && (
                    <div className="overflow-x-auto">
                      <pre className="font-code text-sm leading-6 text-slate-300"><code>{codeParts[0]}</code></pre>
                    </div>
                  )}
                  <Input
                    className={cn(
                      'h-12 border-cyan-300/25 bg-[#0b1118] font-code text-base text-slate-100 placeholder:text-slate-500 focus-visible:border-cyan-300 focus-visible:ring-cyan-300/50',
                      isCurrentQuestionChecked && isCurrentAnswerCorrect && 'border-emerald-300/50 focus-visible:ring-emerald-300/70',
                      isCurrentQuestionChecked && !isCurrentAnswerCorrect && 'border-red-300/50 focus-visible:ring-red-300/70'
                    )}
                    placeholder="在此处输入代码..."
                    aria-label={`第 ${currentQuestionIndex + 1} 题代码答案`}
                    value={currentAnswer}
                    onChange={(e) => handleAnswerChange(currentQuestion.id, e.target.value)}
                    disabled={isAnswerInputLocked}
                    autoCapitalize="off"
                    autoComplete="off"
                    autoCorrect="off"
                    spellCheck={false}
                  />
                  {codeParts[1] && (
                    <div className="overflow-x-auto">
                      <pre className="font-code text-sm leading-6 text-slate-300"><code>{codeParts[1]}</code></pre>
                    </div>
                  )}
                  <p className="text-[11px] text-slate-500">大小写与逗号后空格自动兼容 · 按 Enter 可跳下一题</p>
                </div>
              );
            })()}

            {isCurrentQuestionChecked && (
              <div
                className={cn(
                  'rounded-xl border p-4',
                  isCurrentAnswerCorrect ? 'border-emerald-300/25 bg-emerald-300/[0.08]' : 'border-red-300/25 bg-red-300/[0.08]'
                )}
              >
                <div className="flex items-start gap-3">
                  {isCurrentAnswerCorrect ? (
                    <CheckCircle className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
                  ) : (
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-300" />
                  )}
                  <div className="min-w-0">
                    <div className={cn('text-sm font-semibold', isCurrentAnswerCorrect ? 'text-emerald-100' : 'text-red-100')}>
                      {isCurrentAnswerCorrect ? '回答正确！' : '回答错误'}
                    </div>
                    {!isCurrentAnswerCorrect && (
                      <div className="mt-2 text-sm text-slate-300">
                        正确答案：
                        <span className="font-code font-semibold text-slate-50">
                          {submissionResult?.questionResults[String(currentQuestion.id)]?.correctAnswer ?? '以服务端结果为准'}
                        </span>
                      </div>
                    )}
                    <QuestionExplanation result={submissionResult?.questionResults[String(currentQuestion.id)]} />
                    <Button asChild variant="link" size="sm" className="mt-2 h-auto p-0 text-cyan-200 hover:text-cyan-100">
                      <Link href={`/#item-${currentQuestion.chapter}`}>
                        <BookCopy className="mr-2 h-4 w-4" />
                        复习第 {currentQuestion.chapter} 章的相关知识点
                      </Link>
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Floating Action Dock */}
        <div className="mt-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
              {encouragementText}
            </span>
            <span className="hidden text-[11px] text-slate-500 sm:inline">
              A–D / 1–4 选答案 · ← → 切题 · F 标记
            </span>
          </div>

          {confirmEarlySubmit && canEarlySubmit && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300/30 bg-amber-300/[0.08] px-4 py-3 text-xs text-amber-100">
              <span>仅按已作答的 {answeredCount} 题评分并展示解析，确认现在交卷吗？</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmEarlySubmit(false)}
                  className="min-h-9 rounded-lg border border-white/[0.12] bg-white/[0.05] px-3 py-1.5 text-xs text-slate-200 hover:bg-white/[0.1]"
                >
                  继续答题
                </button>
                <button
                  type="button"
                  disabled={isSavingResults}
                  onClick={() => {
                    void handleSubmitQuiz({ allowEarly: true });
                  }}
                  className="min-h-9 rounded-lg bg-amber-300 px-3.5 py-1.5 text-xs font-semibold text-[#001014] hover:bg-amber-200 disabled:opacity-50"
                >
                  确认交卷
                </button>
              </div>
            </div>
          )}

          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                onClick={handlePrevious}
                disabled={currentQuestionIndex === 0}
                className="min-h-11 rounded-xl border border-white/[0.1] bg-white/[0.04] px-4 text-slate-200 hover:bg-white/[0.08] hover:text-slate-50"
              >
                <ChevronsLeft className="mr-1.5 h-4 w-4" />
                上一题
              </Button>
              {canEarlySubmit && !confirmEarlySubmit && (
                <Button
                  type="button"
                  onClick={() => setConfirmEarlySubmit(true)}
                  className="min-h-11 rounded-xl border border-white/[0.1] bg-white/[0.04] px-3.5 text-xs text-slate-300 hover:border-amber-300/40 hover:text-amber-100"
                >
                  提前交卷 ({answeredCount}题)
                </Button>
              )}
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              {!hasPendingSubmission && requiresCompleteSubmission && unansweredCount > 0 && (
                <Button
                  type="button"
                  onClick={jumpToNextUnanswered}
                  className="min-h-11 rounded-xl border border-white/[0.1] bg-white/[0.04] text-slate-200 hover:bg-white/[0.08] hover:text-slate-50"
                >
                  定位未答题
                </Button>
              )}
              <Button
                type="button"
                onClick={handleNext}
                disabled={currentQuestionIndex >= shuffledQuestions.length - 1}
                className="min-h-11 rounded-xl border-b-[3px] border-cyan-500 bg-cyan-300 px-5 font-semibold text-[#001014] hover:bg-cyan-200 active:translate-y-[1px] active:border-b"
              >
                下一题
                <ChevronsRight className="ml-1.5 h-4 w-4" />
              </Button>
              <Button
                type="button"
                onClick={() => {
                  void handleSubmitQuiz();
                }}
                disabled={isSavingResults || (!hasPendingSubmission && (answeredCount === 0 || (requiresCompleteSubmission && answeredCount !== shuffledQuestions.length)))}
                aria-busy={isSavingResults}
                title={hasPendingSubmission
                  ? '按原答题内容重新核对本次交卷'
                  : requiresCompleteSubmission && answeredCount !== shuffledQuestions.length
                    ? `还有 ${unansweredCount} 道题未作答`
                    : undefined}
                className={cn(
                  'min-h-11 rounded-xl border border-b-[3px] px-5 transition active:translate-y-[1px] active:border-b',
                  hasPendingSubmission || answeredCount === shuffledQuestions.length
                    ? 'border-emerald-300/60 border-b-emerald-400 bg-emerald-400 font-semibold text-[#00140d] hover:bg-emerald-300'
                    : 'border-white/[0.1] border-b-white/[0.14] bg-white/[0.04] text-slate-400',
                )}
              >
                {isSavingResults ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                {hasPendingSubmission
                  ? isSavingResults ? '正在核对原交卷...' : '重新核对原交卷'
                  : requiresCompleteSubmission && answeredCount !== shuffledQuestions.length
                    ? `还需完成 ${unansweredCount} 题`
                    : '完成并查看报告'}
              </Button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
