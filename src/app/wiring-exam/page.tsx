'use client';

/**
 * 连线作图训练（三期）：三道作图题按考试形态交互连线,净表判分。
 * 界面 deliberately 朴素——对标试卷手感,不做游戏化动效。
 */

import React, { useState } from 'react';
import Link from 'next/link';
import { WIRING_TASKS } from '@/lib/wiring-exam';
import { WiringCanvas } from '@/components/wiring/wiring-canvas';
import { cn } from '@/lib/utils';

export default function WiringExamPage(): React.JSX.Element {
  const [activeId, setActiveId] = useState<string>(WIRING_TASKS[0]!.id);
  const task = WIRING_TASKS.find((t) => t.id === activeId) ?? WIRING_TASKS[0]!;

  return (
    <main className="mx-auto max-w-5xl px-4 py-8">
      <header>
        <p className="text-xs uppercase tracking-widest text-slate-500">期末直通 · 作图 10 分特训</p>
        <h1 className="mt-1 text-xl font-bold text-white">交互连线作图</h1>
        <p className="mt-2 max-w-3xl text-xs leading-5 text-slate-400">
          和试卷作图同一口径：该连的连全、不该连的不连。点击两个端子连线,点已连的线可删除;
          判分按电气连通性——菊链、母线汇接等正确接法都算对。绿=接通,红=接错,缺线在报告里点名。
        </p>
      </header>

      <nav className="mt-5 flex flex-wrap gap-2">
        {WIRING_TASKS.map((t) => (
          <button key={t.id} type="button" onClick={() => setActiveId(t.id)}
            className={cn(
              'rounded-lg border px-3.5 py-2 text-xs transition',
              t.id === activeId
                ? 'border-cyan-300/60 bg-cyan-300/[0.12] text-cyan-100'
                : 'border-white/[0.1] bg-white/[0.03] text-slate-300 hover:border-cyan-300/30',
            )}>
            {t.title}
          </button>
        ))}
      </nav>

      <section className="mt-5">
        <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4">
          <h2 className="text-base font-semibold text-white">
            {task.title}
            <span className="ml-2 text-xs font-normal text-slate-500">{task.subtitle}</span>
          </h2>
          <p className="mt-2 text-sm leading-6 text-slate-300">{task.prompt}</p>
          <div className="mt-4">
            <WiringCanvas key={task.id} task={task} />
          </div>
        </div>
      </section>

      <p className="mt-6 text-xs text-slate-500">
        返回 <Link href="/final-prep" className="text-cyan-300 hover:underline">期末直通</Link>
        {' · '}配合 <Link href="/full-mock" className="text-cyan-300 hover:underline">期末全真模拟</Link> 的作图大题一起练
      </p>
    </main>
  );
}
