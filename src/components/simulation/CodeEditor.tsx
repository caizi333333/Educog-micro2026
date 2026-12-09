'use client';

import React, { useRef, useState, useMemo, useCallback, useEffect } from 'react';
import { cn } from '@/lib/utils';
import { validateAssemblyCode, type ValidationResult } from '@/lib/syntax-validator';
import { AlertCircle, AlertTriangle, CheckCircle2, Keyboard, Maximize2, Minimize2, Printer, RotateCcw, ShieldAlert } from 'lucide-react';
import SyntaxHighlighter from './SyntaxHighlighter';

interface CodeEditorProps {
  code: string;
  onCodeChange: (code: string) => void;
  breakpoints: number[];
  onBreakpointToggle: (line: number) => void;
  currentLine: number;
  isRunning: boolean;
  onRun: () => void;
  onStep: () => void;
  onReset: () => void;
  onStop: () => void;
  onSave?: (() => void) | undefined;
  onComplete?: (() => void) | undefined;
  selectedExperiment?: string | null;
  referenceCode?: string;
  experimentTitle?: string;
  className?: string;
  readOnly?: boolean;
}

const LINE_HEIGHT = 20;

function normalizeAsmLine(line: string): string {
  return line.replace(/;.*$/, '').replace(/\s+/g, ' ').trim().toUpperCase();
}

const CodeEditor: React.FC<CodeEditorProps> = ({
  code,
  onCodeChange,
  breakpoints,
  onBreakpointToggle,
  currentLine,
  isRunning,
  selectedExperiment,
  referenceCode,
  experimentTitle,
  className,
  readOnly = false,
}) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const highlightRef = useRef<HTMLDivElement>(null);
  const lineNumbersRef = useRef<HTMLDivElement>(null);
  const refScrollRef = useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [scrollLeft, setScrollLeft] = useState(0);
  const [cursorLine, setCursorLine] = useState(1);
  const [cursorCol, setCursorCol] = useState(1);
  const [practiceMode, setPracticeMode] = useState(false);
  const [isMaximized, setIsMaximized] = useState(false);
  const [refSnapshot, setRefSnapshot] = useState('');
  const [pasteAlert, setPasteAlert] = useState<string | null>(null);

  useEffect(() => {
    if (!isMaximized) return;
    const onWinKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsMaximized(false);
    };
    window.addEventListener('keydown', onWinKey);
    return () => window.removeEventListener('keydown', onWinKey);
  }, [isMaximized]);

  useEffect(() => {
    if (practiceMode && referenceCode) {
      setRefSnapshot(referenceCode);
      setPasteAlert(null);
    }
  }, [selectedExperiment, referenceCode, practiceMode]);

  const validation: ValidationResult = useMemo(() => {
    return validateAssemblyCode(code);
  }, [code]);

  const handleScroll = useCallback((e: React.UIEvent<HTMLTextAreaElement>) => {
    const el = e.currentTarget;
    const top = el.scrollTop;
    const left = el.scrollLeft;
    setScrollTop(top);
    setScrollLeft(left);
    if (lineNumbersRef.current) lineNumbersRef.current.scrollTop = top;
    if (refScrollRef.current) refScrollRef.current.scrollTop = top;
    if (highlightRef.current) {
      highlightRef.current.scrollTop = top;
      highlightRef.current.scrollLeft = left;
    }
  }, []);

  const handleCursorChange = useCallback(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    const pos = ta.selectionStart;
    const textBefore = ta.value.substring(0, pos);
    const line = textBefore.split('\n').length;
    const col = pos - textBefore.lastIndexOf('\n');
    setCursorLine(line);
    setCursorCol(col);
  }, []);

  const handleKeyDown = useCallback((e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Escape' && isMaximized) {
      e.preventDefault();
      setIsMaximized(false);
      return;
    }
    if (practiceMode && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v') {
      e.preventDefault();
      setPasteAlert('手敲模式已禁用 Ctrl/Cmd+V 粘贴，请逐行手动输入');
      return;
    }
    // F9：在光标所在行切换断点
    if (e.key === 'F9') {
      e.preventDefault();
      onBreakpointToggle(cursorLine);
      return;
    }
    // Tab insertion
    if (e.key === 'Tab') {
      if (readOnly) return;
      e.preventDefault();
      const ta = e.currentTarget;
      const start = ta.selectionStart;
      const end = ta.selectionEnd;
      const newCode = code.substring(0, start) + '    ' + code.substring(end);
      setPasteAlert(null);
      onCodeChange(newCode);
      requestAnimationFrame(() => {
        ta.selectionStart = ta.selectionEnd = start + 4;
      });
    }
  }, [code, onCodeChange, onBreakpointToggle, cursorLine, readOnly, practiceMode, isMaximized]);

  const handleTogglePractice = useCallback(() => {
    if (!practiceMode) {
      const target = referenceCode || code;
      setRefSnapshot(target);
      setPracticeMode(true);
      setPasteAlert(null);
      if (!readOnly) onCodeChange('');
      requestAnimationFrame(() => textareaRef.current?.focus());
    } else {
      if (code.trim().length > 0 && typeof window !== 'undefined' && !window.confirm('退出对照手敲模式并恢复完整参考代码吗？')) {
        return;
      }
      setPracticeMode(false);
      setPasteAlert(null);
      if (!readOnly && refSnapshot) onCodeChange(refSnapshot);
    }
  }, [practiceMode, referenceCode, code, readOnly, onCodeChange, refSnapshot]);

  const handlePrintCode = useCallback(() => {
    if (typeof window === 'undefined') return;
    const src = (practiceMode && refSnapshot ? refSnapshot : (referenceCode || code)).replace(/\r\n/g, '\n');
    const title = experimentTitle || '8051 汇编参考程序';
    const escHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const rows = src.split('\n').map((ln, idx) =>
      `<tr><td style="width:36px;text-align:right;color:#666;padding-right:10px;border-right:1px solid #ddd">${idx + 1}</td><td style="padding-left:10px;white-space:pre">${escHtml(ln)}</td></tr>`,
    ).join('');
    const w = window.open('', '_blank', 'width=900,height=720');
    if (!w) {
      setPasteAlert('浏览器拦截了打印窗口，请允许弹窗后重试');
      return;
    }
    w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${escHtml(title)}</title><style>body{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:12px;line-height:1.5;margin:18mm;color:#111}h2{font-family:sans-serif;font-size:15px;margin:0 0 10px}table{border-collapse:collapse;width:100%}</style></head><body><h2>${escHtml(title)}（手敲对照打印单）</h2><table>${rows}</table><script>window.onload=function(){window.print();};</script></body></html>`);
    w.document.close();
  }, [practiceMode, refSnapshot, referenceCode, code, experimentTitle]);

  const lines = code.split('\n');
  const errorLines = new Set(validation.errors.map(e => e.line));
  const warningLines = new Set(validation.warnings.map(w => w.line));
  const errorCount = validation.errors.length;
  const warnCount = validation.warnings.length;

  const refCompare = useMemo(() => {
    if (!practiceMode) return { rows: [] as Array<{ line: string; status: 'empty' | 'ok' | 'err' | 'pending' }>, matched: 0, total: 0 };
    const rLines = refSnapshot.replace(/\r\n/g, '\n').split('\n');
    let matched = 0;
    let total = 0;
    const rows = rLines.map((line, i) => {
      const nr = normalizeAsmLine(line);
      if (!nr) return { line, status: 'empty' as const };
      total++;
      const nu = normalizeAsmLine(lines[i] || '');
      if (nu === nr) {
        matched++;
        return { line, status: 'ok' as const };
      }
      if (nu.length > 0) return { line, status: 'err' as const };
      return { line, status: 'pending' as const };
    });
    return { rows, matched, total };
  }, [practiceMode, refSnapshot, lines]);

  return (
    <div className={cn(
      'flex flex-col h-full',
      isMaximized && 'fixed inset-0 z-50 bg-[#0d1216] shadow-2xl',
      className,
    )}>
      {/* Practice & Print Toolbar */}
      <div className="flex flex-shrink-0 flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] bg-[#0a0f13] px-3 py-1.5 text-[11px]">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handleTogglePractice}
            disabled={readOnly}
            className={cn(
              'inline-flex items-center gap-1.5 rounded border px-2 py-1 font-medium transition',
              practiceMode
                ? 'border-cyan-300/50 bg-cyan-400/15 text-cyan-200 hover:bg-cyan-400/25'
                : 'border-white/15 bg-white/[0.04] text-slate-300 hover:border-cyan-300/40 hover:text-white',
              readOnly && 'cursor-not-allowed opacity-50',
            )}
          >
            {practiceMode ? <RotateCcw className="h-3.5 w-3.5" /> : <Keyboard className="h-3.5 w-3.5" />}
            {practiceMode ? '退出手敲并恢复代码' : '对照手敲（防复制）'}
          </button>
          <button
            type="button"
            onClick={() => {
              setIsMaximized(v => !v);
              requestAnimationFrame(() => textareaRef.current?.focus());
            }}
            className={cn(
              'inline-flex items-center gap-1.5 rounded border px-2 py-1 font-medium transition',
              isMaximized
                ? 'border-amber-300/50 bg-amber-400/15 text-amber-200 hover:bg-amber-400/25'
                : 'border-white/15 bg-white/[0.04] text-slate-300 hover:border-cyan-300/40 hover:text-white',
            )}
            title="全屏放大对照区（Esc 退出）"
          >
            {isMaximized ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            {isMaximized ? '退出全屏 (Esc)' : '放大对照'}
          </button>
          <button
            type="button"
            onClick={handlePrintCode}
            className="inline-flex items-center gap-1.5 rounded border border-white/15 bg-white/[0.04] px-2 py-1 font-medium text-slate-300 transition hover:border-cyan-300/40 hover:text-white"
            title="打印带行号的标准参考代码单"
          >
            <Printer className="h-3.5 w-3.5" />
            打印代码
          </button>
        </div>
        {practiceMode && (
          <div className="font-mono text-[11px] font-semibold text-emerald-300">
            已敲对 {refCompare.matched}/{refCompare.total} 行
            {refCompare.total > 0 ? ` (${Math.round((refCompare.matched * 100) / refCompare.total)}%)` : ''}
          </div>
        )}
      </div>

      {pasteAlert && (
        <div className="flex flex-shrink-0 items-center gap-2 border-b border-amber-400/30 bg-amber-500/10 px-3 py-1 text-[11px] text-amber-200">
          <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-amber-300" />
          <span>{pasteAlert}</span>
        </div>
      )}

      {/* Editor body: optional left read-only reference + right student editor */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden bg-[#0d1216]">
        {practiceMode && (
          <div
            className="flex w-[47%] min-w-[220px] flex-shrink-0 flex-col border-r border-white/[0.1] bg-[#090d11] select-none"
            onCopy={(e) => { e.preventDefault(); setPasteAlert('参考区已禁用复制，请逐行手动敲入右侧编辑区'); }}
            onCut={(e) => { e.preventDefault(); setPasteAlert('参考区已禁用剪切，请逐行手动敲入右侧编辑区'); }}
            onContextMenu={(e) => { e.preventDefault(); setPasteAlert('参考区已禁用右键复制，请逐行手动敲入右侧编辑区'); }}
            onDragStart={(e) => e.preventDefault()}
          >
            <div className="flex flex-shrink-0 items-center justify-between border-b border-white/[0.08] bg-[#0b1015] px-3 py-1 text-[10px] text-cyan-200/80">
              <span>📋 标准参考代码（只读 · 禁止复制）</span>
              <span className="font-mono text-[#6f8588]">✓ 正确 · ✗ 差异</span>
            </div>
            <div ref={refScrollRef} className="flex-1 overflow-auto px-2 py-3 font-mono text-[12.5px]" style={{ lineHeight: `${LINE_HEIGHT}px` }}>
              {refCompare.rows.map((row, idx) => {
                const ln = idx + 1;
                const isCur = ln === cursorLine;
                return (
                  <div
                    key={ln}
                    className={cn(
                      'flex items-baseline gap-2 rounded px-1.5 whitespace-pre',
                      isCur && 'bg-cyan-300/[0.12]',
                      !isCur && row.status === 'ok' && 'bg-emerald-500/[0.08]',
                      !isCur && row.status === 'err' && 'bg-rose-500/[0.10]',
                    )}
                    style={{ minHeight: `${LINE_HEIGHT}px` }}
                  >
                    <span className="w-6 shrink-0 text-right text-[11px] text-[#596b70] tabular-nums">{ln}</span>
                    <span className={cn(
                      'w-3 shrink-0 text-center text-[11px] font-bold',
                      row.status === 'ok' ? 'text-emerald-400' : row.status === 'err' ? 'text-rose-400' : 'text-transparent',
                    )}>
                      {row.status === 'ok' ? '✓' : row.status === 'err' ? '✗' : '.'}
                    </span>
                    <span className={cn(
                      row.status === 'ok' ? 'text-emerald-100/90' : 'text-slate-200',
                    )}>
                      {row.line || ' '}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Gutter */}
        <div
          ref={lineNumbersRef}
          className="w-[60px] flex-shrink-0 select-none overflow-hidden border-r border-white/[0.08] bg-[#0a0f13]"
          style={{ lineHeight: `${LINE_HEIGHT}px` }}
        >
          <div className="py-3">
            {lines.map((_, i) => {
              const lineNum = i + 1;
              const hasBP = breakpoints.includes(lineNum);
              const isCurrent = currentLine === lineNum;
              const hasError = errorLines.has(lineNum);
              const hasWarning = warningLines.has(lineNum);

              return (
                <div
                  key={lineNum}
                  className={cn(
                    "h-5 flex items-center justify-end pr-2 cursor-pointer text-[11px] font-mono relative group",
                    isCurrent && "bg-cyan-300/[0.10]",
                    hasBP && "bg-red-500/10",
                  )}
                  onClick={() => onBreakpointToggle(lineNum)}
                >
                  {/* Error/warning indicator in gutter */}
                  {hasError && !hasBP && (
                    <div className="absolute left-1 top-1/2 -translate-y-1/2 w-2 h-2 rounded-sm bg-red-500/80" />
                  )}
                  {hasWarning && !hasError && !hasBP && (
                    <div className="absolute left-1 top-1/2 -translate-y-1/2 w-2 h-2 rounded-sm bg-yellow-500/60" />
                  )}

                  {/* Breakpoint dot */}
                  {hasBP && (
                    <div className="absolute left-1.5 top-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-red-500 shadow-[0_0_6px_rgba(239,68,68,0.5)] group-hover:scale-110 transition-transform" />
                  )}

                  {/* Current line arrow */}
                  {isCurrent && !hasBP && (
                    <div className="absolute left-1.5 top-1/2 -translate-y-1/2">
                      <div className="h-0 w-0 border-b-[4px] border-l-[6px] border-t-[4px] border-transparent border-l-amber-300 drop-shadow-[0_0_3px_rgba(252,211,77,0.55)]" />
                    </div>
                  )}

                  <span className={cn(
                    "tabular-nums transition-colors",
                    isCurrent
                      ? "text-amber-300 font-bold"
                      : cursorLine === lineNum
                        ? "text-[#a6c2c4]"
                        : "text-[#596b70]"
                  )}>
                    {lineNum}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Code area: highlight overlay + textarea */}
        <div className="flex-1 relative min-w-0 overflow-hidden">
          {/* Current line highlight with left accent */}
          {currentLine > 0 && (
            <div
              className="absolute left-0 right-0 pointer-events-none z-[1]"
              style={{
                top: `${12 + (currentLine - 1) * LINE_HEIGHT - scrollTop}px`,
                height: `${LINE_HEIGHT}px`,
              }}
            >
              <div className="absolute inset-0 bg-amber-300/[0.08]" />
              <div className="absolute bottom-0 left-0 top-0 w-[2px] bg-amber-300 shadow-[0_0_8px_rgba(252,211,77,0.35)]" />
            </div>
          )}

          {/* Active cursor line highlight (dim) */}
          {currentLine <= 0 && cursorLine > 0 && (
            <div
              className="pointer-events-none absolute left-0 right-0 z-[1] bg-cyan-300/[0.045]"
              style={{
                top: `${12 + (cursorLine - 1) * LINE_HEIGHT - scrollTop}px`,
                height: `${LINE_HEIGHT}px`,
              }}
            />
          )}

          {/* Error line highlights */}
          {Array.from(errorLines).map(ln => (
            <div
              key={`err-${ln}`}
              className="pointer-events-none absolute left-0 right-0 z-[1] border-l-2 border-red-500/50 bg-red-500/[0.08]"
              style={{
                top: `${12 + (ln - 1) * LINE_HEIGHT - scrollTop}px`,
                height: `${LINE_HEIGHT}px`,
              }}
            />
          ))}

          {/* Syntax highlighting overlay (read-only, behind textarea) */}
          <div
            ref={highlightRef}
            className="absolute inset-0 overflow-hidden pointer-events-none z-[2]"
            aria-hidden="true"
          >
            <SyntaxHighlighter
              code={code}
              className="px-4 py-3"
              style={{
                transform: `translate(${-scrollLeft}px, ${-scrollTop}px)`,
              }}
            />
          </div>

          {/* Transparent textarea (captures input) */}
          <textarea
            ref={textareaRef}
            value={code}
            onChange={(e) => {
              const nextVal = e.target.value;
              if (practiceMode && nextVal.length - code.length > 8) {
                setPasteAlert('检测到异常大段插入，已拦截，请手动逐行输入');
                return;
              }
              if (pasteAlert) setPasteAlert(null);
              onCodeChange(nextVal);
            }}
            onPaste={(e) => {
              if (!practiceMode) return;
              e.preventDefault();
              setPasteAlert('手敲模式已禁用粘贴，请对照左侧逐行手动输入');
            }}
            onDrop={(e) => {
              if (!practiceMode) return;
              e.preventDefault();
              setPasteAlert('手敲模式已禁用拖放文本，请手动输入');
            }}
            onContextMenu={(e) => {
              if (!practiceMode) return;
              e.preventDefault();
              setPasteAlert('手敲模式已禁用右键菜单粘贴');
            }}
            onScroll={handleScroll}
            onClick={handleCursorChange}
            onKeyUp={handleCursorChange}
            onKeyDown={handleKeyDown}
            className="absolute inset-0 z-[3] h-full w-full resize-none border-0 bg-transparent px-4 py-3 font-mono text-[13px] caret-cyan-300 selection:bg-cyan-300/20 focus:outline-none focus:ring-0"
            style={{
              color: 'transparent',
              caretColor: '#38d7e6',
              lineHeight: `${LINE_HEIGHT}px`,
              tabSize: 4,
              WebkitTextFillColor: 'transparent',
            }}
            placeholder="在此输入 8051 汇编代码..."
            spellCheck={false}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            readOnly={readOnly}
            aria-readonly={readOnly}
          />
        </div>
      </div>

      {/* Bottom status bar */}
      <div className="flex flex-shrink-0 items-center justify-between border-t border-white/[0.08] bg-[#0a0f13] px-3 py-1 text-[11px]">
        <div className="flex items-center gap-3">
          {errorCount > 0 ? (
            <div className="flex items-center gap-1 text-red-400">
              <AlertCircle className="w-3 h-3" />
              <span>{errorCount} 错误</span>
            </div>
          ) : warnCount > 0 ? (
            <div className="flex items-center gap-1 text-yellow-400">
              <AlertTriangle className="w-3 h-3" />
              <span>{warnCount} 警告</span>
            </div>
          ) : (
            <div className="flex items-center gap-1 text-emerald-400">
              <CheckCircle2 className="w-3 h-3" />
              <span>语法正确</span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-3 text-[#6f8588]">
          <span>行 {cursorLine}, 列 {cursorCol}</span>
          <span className="text-[#3f5155]">|</span>
          <span>{lines.length} 行</span>
          <span className="text-[#3f5155]">|</span>
          <span>8051 ASM</span>
          <span className="text-[#3f5155]">|</span>
          <span>UTF-8</span>
        </div>
      </div>

      {/* Validation errors panel */}
      {errorCount + warnCount > 0 && (
        <div className="max-h-28 flex-shrink-0 overflow-auto border-t border-white/[0.08] bg-[#0d1216]">
          <div className="px-3 py-1.5 space-y-0.5">
            {validation.errors.map((err, i) => (
              <div key={`e${i}`} className="flex items-start gap-2 text-[11px] py-0.5 hover:bg-[#313244]/30 px-1 rounded cursor-pointer transition-colors">
                <AlertCircle className="w-3 h-3 text-red-400 mt-0.5 flex-shrink-0" />
                <span className="text-red-300">
                  <span className="text-red-400/70 font-mono">[{err.line}:{err.column}]</span> {err.message}
                </span>
              </div>
            ))}
            {validation.warnings.map((warn, i) => (
              <div key={`w${i}`} className="flex items-start gap-2 text-[11px] py-0.5 hover:bg-[#313244]/30 px-1 rounded cursor-pointer transition-colors">
                <AlertTriangle className="w-3 h-3 text-yellow-400 mt-0.5 flex-shrink-0" />
                <span className="text-yellow-300">
                  <span className="text-yellow-400/70 font-mono">[{warn.line}:{warn.column}]</span> {warn.message}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default CodeEditor;
