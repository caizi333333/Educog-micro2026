'use client';

/**
 * 紧凑型 IDE 风格答题前交互助手（PreAnswerAssistBar）：
 *  - 互斥单抽屉：点「破题题眼」或「编程思路」最多只展开 1 块，绝不叠开两框把题干挤出屏幕；
 *  - 克制视觉层级：次要状态用浅色 tonal 胶囊，绝不抢主 CTA 按钮风头；
 *  - 实时语法雷达：紧凑贴右展示已识别的 80C51 关键语法与字数统计。
 */

import React, { useMemo, useState } from 'react';
import { detectDraftSyntaxTokens, getPreAnswerAssist } from '@/lib/question-coaching';
import { cn } from '@/lib/utils';

export type PreAnswerAssistBarProps = {
  question: { origId?: string; type?: string; chapter: number; title: string; questionText: string };
  draftText: string;
  onUpdateDraft: (nextText: string) => void;
};

export function PreAnswerAssistBar({
  question,
  draftText,
  onUpdateDraft,
}: PreAnswerAssistBarProps): React.JSX.Element {
  const assist = useMemo(() => getPreAnswerAssist(question), [question]);
  const detectedTokens = useMemo(() => detectDraftSyntaxTokens(draftText), [draftText]);

  const [activeDrawer, setActiveDrawer] = useState<'none' | 'insight' | 'code'>('none');
  const [insertedToast, setInsertedToast] = useState(false);

  const toggleDrawer = (target: 'insight' | 'code'): void => {
    setActiveDrawer((cur) => (cur === target ? 'none' : target));
  };

  const insertSkeleton = (): void => {
    if (!assist.codingHints) return;
    const base = draftText.trim();
    const next = base ? `${base}\n\n${assist.codingHints.skeleton}` : assist.codingHints.skeleton;
    onUpdateDraft(next);
    setInsertedToast(true);
    setTimeout(() => setInsertedToast(false), 2400);
  };

  const appendToken = (token: string): void => {
    const base = draftText.trimEnd();
    const next = base ? `${base}\n    ${token}` : `    ${token}`;
    onUpdateDraft(next);
  };

  return (
    <div className="rounded-t-lg border border-b-0 border-white/[0.1] bg-[#101722] px-3 py-2">
      {/* 单行紧凑工具条 */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => toggleDrawer('insight')}
            className={cn(
              'rounded px-2 py-1 text-xs font-medium transition',
              activeDrawer === 'insight'
                ? 'bg-amber-300/20 text-amber-200 ring-1 ring-inset ring-amber-300/40'
                : 'text-amber-200/85 hover:bg-white/[0.06]',
            )}
          >
            🔑 破题题眼
          </button>

          {assist.isCoding && assist.codingHints && (
            <>
              <span className="text-white/15">|</span>
              <button
                type="button"
                onClick={() => toggleDrawer('code')}
                className={cn(
                  'rounded px-2 py-1 text-xs font-medium transition',
                  activeDrawer === 'code'
                    ? 'bg-cyan-300/20 text-cyan-200 ring-1 ring-inset ring-cyan-300/40'
                    : 'text-cyan-200/85 hover:bg-white/[0.06]',
                )}
              >
                💻 编程提示 & 指令
              </button>
              <span className="text-white/15">|</span>
              <button
                type="button"
                onClick={insertSkeleton}
                className={cn(
                  'rounded px-2 py-1 text-xs font-medium transition',
                  insertedToast
                    ? 'bg-emerald-400/15 text-emerald-300 ring-1 ring-inset ring-emerald-400/30'
                    : 'text-emerald-300/90 hover:bg-emerald-400/10',
                )}
              >
                {insertedToast ? '✓ 已填入骨架（请补 __）' : '🧱 填入汇编骨架'}
              </button>
            </>
          )}
        </div>

        {/* 右侧紧凑实时语法雷达 */}
        <div className="flex flex-wrap items-center gap-1 text-[11px]">
          {detectedTokens.length > 0 ? (
            <>
              <span className="text-slate-500">⚡</span>
              {detectedTokens.slice(0, 4).map((tk) => (
                <span
                  key={tk}
                  className="rounded bg-emerald-400/10 px-1.5 py-0.5 font-mono text-[10px] text-emerald-300"
                >
                  {tk}
                </span>
              ))}
            </>
          ) : (
            <span className="text-[11px] text-slate-500">输入指令/寄存器自动识别</span>
          )}
        </div>
      </div>

      {/* 互斥单抽屉：破题题眼 */}
      {activeDrawer === 'insight' && (
        <div className="mt-2 rounded-md bg-amber-300/[0.07] px-3 py-2 text-xs leading-5 text-amber-100/95">
          <span className="font-semibold text-amber-200">破题题眼（不剧透答案）：</span>
          {assist.keyInsight}
        </div>
      )}

      {/* 互斥单抽屉：编程思路 + 指令胶囊 */}
      {activeDrawer === 'code' && assist.codingHints && (
        <div className="mt-2 rounded-md bg-[#0b111b] px-3 py-2 text-xs">
          <ul className="space-y-1 text-slate-300">
            {assist.codingHints.checklist.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
          <div className="mt-2 flex flex-wrap items-center gap-1 border-t border-white/[0.06] pt-2">
            <span className="mr-1 text-[11px] text-slate-500">点选插入：</span>
            {assist.codingHints.quickTokens.map((tk) => (
              <button
                key={tk}
                type="button"
                onClick={() => appendToken(tk)}
                className="rounded bg-white/[0.05] px-2 py-0.5 font-mono text-[11px] text-cyan-200 transition hover:bg-cyan-300/20"
              >
                +{tk}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
