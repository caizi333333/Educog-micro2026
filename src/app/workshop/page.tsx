'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ExternalLink, Loader2, MonitorPlay, RefreshCw } from 'lucide-react';
import { getStoredAccessToken } from '@/lib/auth-storage';

type Phase = 'launching' | 'ready' | 'error';

/**
 * 心智工坊（嵌入式）：51.sunyancai.com 数字孪生实验台内嵌进平台。
 * 用 launchToken 完成免密登录，学生无感进入；失败可重试或新标签打开。
 */
export default function WorkshopPage() {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>('launching');
  const [launchUrl, setLaunchUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const launch = useCallback(async (): Promise<void> => {
    setPhase('launching');
    setError(null);
    try {
      const token = getStoredAccessToken();
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token && token !== 'cookie-session') headers.Authorization = `Bearer ${token}`;
      const res = await fetch('/api/workshop/launch', {
        method: 'POST',
        credentials: 'include',
        headers,
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.launchUrl) {
        setError(json?.error || '进入心智工坊失败，请稍后重试');
        setPhase('error');
        return;
      }
      // 深链转发：/workshop?exp=<labId>（教师布置/任务页入口）拼进工坊 iframe URL，
      // 由工坊首页启动时预选中对应实验，学生不必再手动找。
      let url = json.launchUrl as string;
      try {
        const exp = new URLSearchParams(window.location.search).get('exp');
        if (exp && /^[A-Za-z0-9_]{1,64}$/.test(exp)) {
          url += `${url.includes('?') ? '&' : '?'}exp=${encodeURIComponent(exp)}`;
        }
      } catch { /* 参数异常时按默认入口进入 */ }
      setLaunchUrl(url);
      setPhase('ready');
    } catch {
      setError('网络异常，无法连接心智工坊');
      setPhase('error');
    }
  }, []);

  useEffect(() => {
    void launch();
  }, [launch]);

  return (
    <div className="flex h-screen flex-col bg-[#0b1020]">
      <header className="flex h-12 shrink-0 items-center gap-3 border-b border-violet-300/20 bg-[#0d1226] px-3">
        <button
          type="button"
          onClick={() => router.push('/hyper?section=labs')}
          className="flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs text-slate-300 transition-colors hover:bg-white/5 hover:text-slate-100"
        >
          <ArrowLeft aria-hidden="true" className="h-3.5 w-3.5" />
          返回实验工作台
        </button>
        <div className="flex items-center gap-2 text-sm font-semibold text-violet-200">
          <MonitorPlay aria-hidden="true" className="h-4 w-4" />
          心智工坊 · 数字孪生实验台
        </div>
        {launchUrl && (
          <a
            href={launchUrl}
            target="_blank"
            rel="noopener"
            className="ml-auto flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs text-slate-400 transition-colors hover:bg-white/5 hover:text-slate-200"
          >
            <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />
            新标签打开
          </a>
        )}
      </header>

      <div className="relative min-h-0 flex-1">
        {phase === 'ready' && launchUrl && (
          <iframe
            src={launchUrl}
            className="h-full w-full border-0"
            allow="fullscreen"
            title="心智工坊 · 8051 数字孪生实验台"
          />
        )}

        {phase === 'launching' && (
          <div className="flex h-full flex-col items-center justify-center gap-3 text-slate-400">
            <Loader2 aria-hidden="true" className="h-8 w-8 animate-spin text-violet-300" />
            <p className="text-sm">正在进入心智工坊…</p>
          </div>
        )}

        {phase === 'error' && (
          <div className="flex h-full flex-col items-center justify-center gap-4 px-6 text-center">
            <p className="text-sm text-amber-200" role="alert">{error}</p>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => void launch()}
                className="flex items-center gap-2 rounded-md bg-violet-300 px-4 py-2 text-sm font-semibold text-[#12081f] transition-opacity hover:opacity-90"
              >
                <RefreshCw aria-hidden="true" className="h-4 w-4" />
                重试
              </button>
              {launchUrl && (
                <a
                  href={launchUrl}
                  target="_blank"
                  rel="noopener"
                  className="flex items-center gap-2 rounded-md border border-slate-500/40 px-4 py-2 text-sm text-slate-300 hover:bg-white/5"
                >
                  <ExternalLink aria-hidden="true" className="h-4 w-4" />
                  新标签打开
                </a>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
