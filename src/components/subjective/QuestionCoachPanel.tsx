'use client';

/**
 * 一屏融合式「强交互解题与采分点核对台」：
 *  - 彻底取消重复横幅与来回切 Tab，100% 基于本题真实考点与采分点；
 *  - 实时扫描学生草稿命中的关键得分锚点（绿=命中，黄=待补）；
 *  - 每个采分点独立卡片：先看“为什么这样考”，点击展开“为什么这样答”，当场点选“✓ 我写对了”自动计分。
 */

import React, { useMemo, useState } from 'react';
import { buildQuestionCoach, checkDraftAgainstAnchors } from '@/lib/question-coaching';
import { cn } from '@/lib/utils';

export type QuestionCoachPanelProps = {
  question: { id: number; origId?: string; chapter: number; title: string; questionText: string; points: number };
  correctAnswer: string;
  rubric: string;
  draftText?: string;
  checkedMap?: Record<string, boolean>;
  onTogglePoint?: (pointId: string, nextChecked: Record<string, boolean>, totalScore: number) => void;
};

export function QuestionCoachPanel({
  question,
  correctAnswer,
  rubric,
  draftText = '',
  checkedMap,
  onTogglePoint,
}: QuestionCoachPanelProps): React.JSX.Element {
  const coach = useMemo(
    () => buildQuestionCoach(question, correctAnswer, rubric),
    [question, correctAnswer, rubric],
  );
  const draftReport = useMemo(
    () => checkDraftAgainstAnchors(draftText, coach.anchors),
    [draftText, coach.anchors],
  );

  const [openSteps, setOpenSteps] = useState<Record<string, boolean>>({});
  const [localChecked, setLocalChecked] = useState<Record<string, boolean>>({});
  const [showFullAnswer, setShowFullAnswer] = useState(false);

  const activeChecked = checkedMap ?? localChecked;

  const setPointScore = (pid: string, val: boolean): void => {
    const next = { ...activeChecked, [pid]: val };
    const sum = Math.min(
      question.points,
      Math.round(coach.rubricPoints.reduce((a, p) => a + (next[p.id] ? p.points : 0), 0) * 10) / 10,
    );
    if (onTogglePoint) onTogglePoint(pid, next, sum);
    else setLocalChecked(next);
  };

  const earnedNow = Math.min(
    question.points,
    Math.round(coach.rubricPoints.reduce((a, p) => a + (activeChecked[p.id] ? p.points : 0), 0) * 10) / 10,
  );

  const allExpanded = coach.steps.every((s) => openSteps[s.id]);

  return (
    <div className="mt-3 space-y-3 rounded-xl border border-cyan-300/20 bg-[#0b1322] p-4">
      {/* 1. 一题一策专属精讲：为什么这样考 + 破题题眼 */}
      <div className="rounded-lg border border-amber-300/20 bg-amber-300/[0.04] p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-amber-200">🧭 为什么这样考（本题专属详解）</span>
          <span className="rounded-full border border-emerald-300/30 bg-emerald-300/10 px-2.5 py-0.5 font-mono text-xs font-bold text-emerald-200">
            当前自评：{earnedNow} / {question.points} 分
          </span>
        </div>
        <p className="mt-1.5 text-xs leading-5 text-slate-200">{coach.whyTestedSummary}</p>
        <p className="mt-1.5 rounded-md border border-cyan-300/20 bg-cyan-300/[0.06] px-2.5 py-1.5 text-xs leading-5 text-cyan-100">
          <strong className="text-cyan-300">🔑 破题题眼：</strong>{coach.keyInsight}
        </p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {coach.knowledgeChips.map((chip) => (
            <span
              key={chip.tag}
              title={chip.why}
              className="rounded-full border border-cyan-300/25 bg-cyan-300/[0.08] px-2.5 py-0.5 text-[11px] text-cyan-100"
            >
              {chip.tag}
            </span>
          ))}
        </div>
      </div>

      {/* 1.5 本题专属「为什么这样答」逐层推导心法 + 专属丢分雷区 */}
      {coach.whyAnsweredSteps.length > 0 && (
        <div className="rounded-lg border border-white/[0.08] bg-white/[0.02] p-3">
          <p className="text-xs font-semibold text-emerald-200">💡 为什么这样答（本题逐层推导详解）</p>
          <ol className="mt-2 space-y-1.5 text-xs leading-5 text-slate-200">
            {coach.whyAnsweredSteps.map((reason, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-emerald-400/20 font-mono text-[10px] font-bold text-emerald-200">
                  {idx + 1}
                </span>
                <span>{reason}</span>
              </li>
            ))}
          </ol>
          {coach.traps.length > 0 && (
            <div className="mt-2.5 rounded-md border border-red-400/25 bg-red-400/[0.07] px-3 py-2 text-xs">
              <p className="font-semibold text-red-200">⚠️ 本题考场高频失分雷区</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-4 text-red-100/90">
                {coach.traps.map((t, i) => <li key={i}>{t}</li>)}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* 2. 草稿关键得分项自动体检（实时双向互动） */}
      {coach.anchors.length > 0 && (
        <div className="rounded-lg border border-white/[0.08] bg-black/25 px-3 py-2.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-slate-200">
              ⚡ 草稿关键得分项即时体检（命中 {draftReport.hit.length}/{draftReport.anchors.length}）
            </span>
            {!draftText.trim() && (
              <span className="text-[11px] text-slate-500">在上方草稿区写下关键指令/十六进制码，此处实时亮绿灯</span>
            )}
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {draftReport.hit.map((k) => (
              <span key={`hit-${k}`} className="rounded border border-emerald-400/40 bg-emerald-400/15 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-200">
                ✓ {k}
              </span>
            ))}
            {draftReport.missed.map((k) => (
              <span key={`miss-${k}`} className="rounded border border-amber-300/25 bg-amber-300/[0.06] px-2 py-0.5 font-mono text-[11px] text-amber-200/80">
                ○ {k}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* 3. 逐条采分点互动卡片（不剧透标题 → 点击看“为什么这样答” → 当场勾选拿分） */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-cyan-200">🧩 为什么这样答 · 逐条采分点互动核对</span>
          <button
            type="button"
            onClick={() => {
              const nextState = !allExpanded;
              const map: Record<string, boolean> = {};
              for (const s of coach.steps) map[s.id] = nextState;
              setOpenSteps(map);
            }}
            className="text-[11px] text-cyan-300 hover:underline"
          >
            {allExpanded ? '全部收起' : '全部展开解析'}
          </button>
        </div>

        {coach.steps.map((step) => {
          const isOpen = Boolean(openSteps[step.id]);
          const isGot = activeChecked[step.id] === true;
          return (
            <div
              key={step.id}
              className={cn(
                'rounded-lg border p-3 transition',
                isGot
                  ? 'border-emerald-300/40 bg-emerald-300/[0.07]'
                  : 'border-white/[0.09] bg-white/[0.02]',
              )}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setOpenSteps((prev) => ({ ...prev, [step.id]: !isOpen }))}
                  className="flex flex-1 items-center gap-2 text-left text-xs font-semibold text-slate-100 hover:text-cyan-200"
                >
                  <span className="rounded bg-cyan-300/15 px-1.5 py-0.5 font-mono text-[11px] text-cyan-200">
                    +{step.points}分
                  </span>
                  <span>{step.promptFocus}</span>
                  <span className="text-[11px] font-normal text-cyan-300/80">
                    {isOpen ? '▲ 收起依据' : '▼ 看为什么这样答'}
                  </span>
                </button>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPointScore(step.id, !isGot)}
                    className={cn(
                      'rounded-md border px-2.5 py-1 text-[11px] font-semibold transition',
                      isGot
                        ? 'border-emerald-400 bg-emerald-400 text-[#00140a]'
                        : 'border-white/15 bg-black/25 text-slate-300 hover:border-emerald-300/50 hover:text-emerald-200',
                    )}
                  >
                    {isGot ? `✓ 已拿 ${step.points} 分` : '✓ 我写对了'}
                  </button>
                </div>
              </div>

              {isOpen && (
                <div className="mt-2.5 space-y-2 border-t border-white/[0.08] pt-2.5">
                  <p className="text-[11px] text-amber-200/90">
                    <strong>采分标准：</strong>{step.rubricText}{step.note ? `（扣分红线：${step.note}）` : ''}
                  </p>
                  <pre className="whitespace-pre-wrap break-words rounded-md bg-black/35 p-2.5 font-mono text-xs leading-5 text-emerald-100/95">
                    {step.answerDetail}
                  </pre>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* 4. 完整标准参考答案（折叠不抢戏） */}
      <div className="border-t border-white/[0.08] pt-2.5">
        <button
          type="button"
          onClick={() => setShowFullAnswer((v) => !v)}
          className="text-xs font-medium text-slate-300 hover:text-cyan-200"
        >
          {showFullAnswer ? '▲ 收起完整标准参考答案' : '📄 展开完整标准参考答案对照'}
        </button>
        {showFullAnswer && (
          <pre className="mt-2 whitespace-pre-wrap break-words rounded-lg border border-emerald-300/20 bg-black/40 p-3 font-mono text-xs leading-5 text-emerald-100/90">
            {correctAnswer}
          </pre>
        )}
      </div>
    </div>
  );
}
