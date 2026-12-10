// ============================================================================
// Mac-51 Studio · Interactive 3D Lab Guide Director Player (V3 Cinema Studio)
// - Seamless cut between 3D Hardware Stage (animated flying wires + beacons +
//   unclipped Deep Wiring Card) and Full-Stage Cinema Code Studio (full real
//   .asm file, syntax highlighting, dimmed context, timed line-by-line ▶
//   spotlight synced to slow-paced voiceover, and unclipped Design Panel).
// Works identically on both Desktop IDE (mcu51_ide.py) & Static Site (dist/).
// ============================================================================

const GUIDE_CSS = `
.lg-overlay {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 36;
  display: none;
  flex-direction: column;
  justify-content: space-between;
  gap: 7px;
  padding: 8px 12px;
  font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif;
}
.lg-overlay.on { display: flex; }
.lg-overlay.code-mode {
  pointer-events: auto;
  background: radial-gradient(circle at 22% 18%, rgba(15, 30, 56, 0.985), rgba(6, 10, 20, 0.992) 75%);
}

/* Full-Stage Cinema Code Studio (flex-fills exact gap between top badge & bottom controls) */
.lg-code-stage {
  position: relative;
  flex: 1 1 auto;
  min-height: 0;
  z-index: 2;
  pointer-events: auto;
  display: none;
  grid-template-columns: minmax(0, 1.56fr) minmax(265px, 0.94fr);
  gap: 10px;
}
.lg-code-stage.on { display: grid; opacity: 1; }

.lg-cs-left {
  display: flex;
  flex-direction: column;
  min-height: 0;
  background: rgba(9, 14, 26, 0.96);
  border: 1px solid rgba(56, 189, 248, 0.36);
  border-radius: 10px;
  overflow: hidden;
  box-shadow: 0 12px 32px rgba(0,0,0,0.55);
}
.lg-cs-bar {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 7px 12px;
  background: rgba(15, 23, 42, 0.95);
  border-bottom: 1px solid rgba(56, 189, 248, 0.24);
  font-size: 12px;
  color: #e2e8f0;
}
.lg-cs-fname {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-weight: 700;
  color: #7dd3fc;
  display: flex;
  align-items: center;
  gap: 6px;
}
.lg-cs-dots {
  display: inline-flex; gap: 5px;
}
.lg-cs-dots i { width: 9px; height: 9px; border-radius: 50%; display: inline-block; }
.lg-cs-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 8px 0 18px;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 13px;
  line-height: 1.66;
  scroll-behavior: smooth;
}
.lg-src-line {
  display: flex;
  align-items: baseline;
  gap: 8px;
  padding: 1.5px 12px 1.5px 8px;
  border-left: 3px solid transparent;
  transition: background 0.22s ease, opacity 0.22s ease, border-color 0.22s ease;
  color: #cbd5e1;
}
.lg-src-line.dim { opacity: 0.34; }
.lg-src-line.in-block {
  opacity: 0.92;
  background: rgba(56, 189, 248, 0.06);
  border-left-color: rgba(56, 189, 248, 0.35);
}
.lg-src-line.key-line {
  opacity: 1;
  background: rgba(56, 189, 248, 0.13);
  border-left-color: rgba(56, 189, 248, 0.78);
  color: #f8fafc;
}
.lg-src-line.spot {
  opacity: 1;
  background: linear-gradient(90deg, rgba(245, 158, 11, 0.28), rgba(56, 189, 248, 0.14));
  border-left-color: #f59e0b;
  color: #ffffff;
  font-weight: 700;
  box-shadow: inset 0 0 0 1px rgba(251, 191, 36, 0.28);
}
.lg-src-ptr {
  flex: none;
  width: 14px;
  font-size: 11px;
  color: #fbbf24;
  text-align: center;
  visibility: hidden;
}
.lg-src-line.spot .lg-src-ptr { visibility: visible; animation: lgPtr 0.9s ease-in-out infinite; }
@keyframes lgPtr { 0%,100%{transform:translateX(0)} 50%{transform:translateX(2px)} }
.lg-src-ln {
  flex: none;
  width: 28px;
  text-align: right;
  font-size: 11.2px;
  color: #475569;
  user-select: none;
}
.lg-src-line.in-block .lg-src-ln { color: #64748b; }
.lg-src-line.key-line .lg-src-ln { color: #38bdf8; }
.lg-src-line.spot .lg-src-ln { color: #fbbf24; font-weight: 800; }
.lg-src-code {
  flex: 1;
  white-space: pre;
  overflow-x: visible;
}
.lg-src-note {
  flex: none;
  font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif;
  font-size: 11px;
  font-weight: 700;
  padding: 1px 8px;
  border-radius: 999px;
  background: rgba(245, 158, 11, 0.92);
  color: #0f172a;
  white-space: nowrap;
  display: none;
}
.lg-src-line.spot .lg-src-note.has { display: inline-block; }

/* A51 Syntax Colors */
.lg-tok-lbl { color: #4ade80; font-weight: 700; }
.lg-tok-op  { color: #60a5fa; font-weight: 700; }
.lg-tok-reg { color: #22d3ee; }
.lg-tok-num { color: #fbbf24; }
.lg-tok-cmt { color: #64748b; font-weight: 400; font-style: italic; }
.lg-src-line.spot .lg-tok-cmt { color: #cbd5e1; }

/* Right Panel inside Full-Stage Code Studio */
.lg-cs-right {
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-height: 0;
  overflow: hidden;
  background: rgba(11, 18, 34, 0.95);
  border: 1px solid rgba(56, 189, 248, 0.34);
  border-radius: 10px;
  padding: 9px 11px;
  box-shadow: 0 12px 32px rgba(0,0,0,0.52);
}
.lg-cs-rt-hdr {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}
.lg-cs-rt-title {
  font-size: 12.6px;
  font-weight: 800;
  color: #38bdf8;
  line-height: 1.28;
}
.lg-block-pill {
  font-size: 10.2px;
  font-weight: 700;
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(56, 189, 248, 0.20);
  border: 1px solid rgba(56, 189, 248, 0.48);
  color: #7dd3fc;
  white-space: nowrap;
}
.lg-design-why {
  flex: none;
  padding: 6px 8px;
  border-radius: 6px;
  background: rgba(56, 189, 248, 0.11);
  border-left: 3px solid #38bdf8;
  font-size: 11.4px;
  line-height: 1.44;
  color: #e0f2fe;
}
.lg-focus-list {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.lg-focus-item {
  flex: none;
  display: flex;
  align-items: flex-start;
  gap: 6px;
  padding: 4px 7px;
  border-radius: 5px;
  background: rgba(15, 23, 42, 0.85);
  border: 1px solid rgba(148, 163, 184, 0.22);
  font-size: 11px;
  line-height: 1.34;
  color: #cbd5e1;
  cursor: pointer;
  transition: border-color 0.18s, background 0.18s;
}
.lg-focus-item:hover { border-color: rgba(56, 189, 248, 0.55); }
.lg-focus-item.spot {
  background: rgba(245, 158, 11, 0.18);
  border-color: rgba(245, 158, 11, 0.85);
  color: #fef3c7;
}
.lg-fi-ln {
  flex: none;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 10.2px;
  font-weight: 800;
  padding: 1px 5px;
  border-radius: 4px;
  background: rgba(56, 189, 248, 0.20);
  color: #7dd3fc;
}
.lg-focus-item.spot .lg-fi-ln { background: #f59e0b; color: #0f172a; }
.lg-code-tip {
  flex: none;
  padding: 5px 8px;
  border-radius: 6px;
  background: rgba(245, 158, 11, 0.13);
  border-left: 3px solid #f59e0b;
  font-size: 11px;
  line-height: 1.38;
  color: #fde68a;
}

/* Top bar & 3D Floating Cards */
.lg-top {
  position: relative;
  flex: none;
  z-index: 4;
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: 10px;
}
.lg-badge {
  pointer-events: auto;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 4px 11px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.92);
  border: 1px solid rgba(245, 158, 11, 0.62);
  color: #f8fafc;
  font-size: 12px;
  font-weight: 600;
  backdrop-filter: blur(8px);
  box-shadow: 0 6px 18px rgba(0,0,0,0.40);
  max-width: 60%;
  white-space: nowrap;
}
.lg-overlay.code-mode .lg-badge { max-width: 96%; }
.lg-mode-chip {
  flex: none;
  white-space: nowrap;
  font-size: 10.5px;
  font-weight: 800;
  padding: 1px 7px;
  border-radius: 999px;
  background: rgba(56, 189, 248, 0.24);
  color: #7dd3fc;
  display: none;
}
.lg-mode-chip.on { display: inline-flex; align-items: center; gap: 3px; }
.lg-dot {
  width: 8px; height: 8px; border-radius: 50%;
  background: #f59e0b;
  box-shadow: 0 0 8px #f59e0b;
  flex-shrink: 0;
  animation: lgPulse 1.4s ease-in-out infinite;
}
.lg-badge.paused .lg-dot { background: #94a3b8; box-shadow: none; animation: none; }
@keyframes lgPulse { 0%,100%{opacity:1;transform:scale(1)} 50%{opacity:.45;transform:scale(.82)} }
.lg-step-tag {
  background: rgba(245, 158, 11, 0.24);
  color: #fbbf24;
  padding: 2px 7px;
  border-radius: 999px;
  font-size: 11px;
  white-space: nowrap;
}
.lg-title {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.lg-right-col {
  position: absolute;
  top: 8px;
  right: 12px;
  bottom: 138px;
  z-index: 6;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 6px;
  width: min(440px, 48%);
  pointer-events: none;
}

.lg-wire-card, .lg-script-drawer {
  pointer-events: auto;
  width: 100%;
  max-height: 100%;
  overflow-y: auto;
  background: rgba(10, 16, 30, 0.93);
  border: 1px solid rgba(245, 158, 11, 0.58);
  border-radius: 10px;
  padding: 7px 10px;
  color: #e2e8f0;
  backdrop-filter: blur(10px);
  box-shadow: 0 10px 26px rgba(0,0,0,0.50);
  display: none;
}
.lg-wire-card.on, .lg-script-drawer.on { display: block; opacity: 1; }
.lg-script-drawer {
  border-color: rgba(148, 163, 184, 0.45);
  max-height: 290px;
  overflow-y: auto;
}
.lg-code-title {
  font-size: 12px;
  font-weight: 700;
  color: #fbbf24;
  margin-bottom: 6px;
}

/* Compact 2-column grid when >= 4 wires so Deep Wiring Details NEVER get clipped! */
.lg-wire-list {
  display: grid;
  grid-template-columns: 1fr;
  gap: 4px;
}
.lg-wire-list.compact {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}
.lg-wire-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 5px;
  padding: 4px 7px;
  border-radius: 5px;
  background: rgba(15, 23, 42, 0.88);
  border: 1px solid rgba(148, 163, 184, 0.22);
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 10.8px;
  color: #f1f5f9;
}
.lg-wire-item.new {
  border-color: rgba(245, 158, 11, 0.78);
  background: rgba(245, 158, 11, 0.16);
  color: #fef3c7;
}
.lg-wire-tag {
  font-size: 9.8px;
  font-weight: 700;
  padding: 1px 5px;
  border-radius: 999px;
  white-space: nowrap;
}
.lg-wire-item.new .lg-wire-tag { background: #f59e0b; color: #0f172a; }
.lg-wire-item:not(.new) .lg-wire-tag { background: rgba(34, 197, 94, 0.22); color: #86efac; }

.lg-wire-deep {
  margin-top: 5px;
  padding: 5px 8px;
  border-radius: 6px;
  background: rgba(2, 6, 23, 0.84);
  border: 1px solid rgba(245, 158, 11, 0.34);
  display: flex;
  flex-direction: column;
  gap: 2.5px;
  font-size: 10.6px;
  line-height: 1.38;
}
.lg-wd-row b { color: #fbbf24; }
.lg-wd-path { color: #7dd3fc; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 10.5px; }
.lg-wd-pit { color: #fca5a5; }

.lg-sc-row {
  padding: 6px 8px;
  border-radius: 6px;
  border: 1px solid transparent;
  cursor: pointer;
  margin-bottom: 4px;
}
.lg-sc-row:hover { background: rgba(51, 65, 85, 0.55); }
.lg-sc-row.on {
  background: rgba(245, 158, 11, 0.16);
  border-color: rgba(245, 158, 11, 0.55);
}
.lg-sc-hdr {
  display: flex;
  justify-content: space-between;
  font-size: 11.5px;
  font-weight: 700;
  color: #fbbf24;
  margin-bottom: 2px;
}
.lg-sc-txt {
  font-size: 11px;
  line-height: 1.45;
  color: #cbd5e1;
}

.lg-bottom {
  position: relative;
  z-index: 2;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 7px;
  width: 100%;
}
.lg-sub-wrap {
  max-width: min(900px, 95%);
  padding: 6px 16px;
  border-radius: 10px;
  background: rgba(9, 13, 24, 0.90);
  border: 1px solid rgba(255, 255, 255, 0.16);
  color: #ffffff;
  font-size: 13.8px;
  line-height: 1.46;
  font-weight: 500;
  text-align: center;
  letter-spacing: 0.02em;
  text-shadow: 0 1px 3px rgba(0,0,0,0.8);
  backdrop-filter: blur(8px);
  box-shadow: 0 8px 24px rgba(0,0,0,0.45);
}
.lg-sub-wrap.hidden { display: none; }
.lg-audio-hint {
  pointer-events: auto;
  display: none;
  margin-bottom: 2px;
  padding: 4px 12px;
  border-radius: 999px;
  background: rgba(245, 158, 11, 0.94);
  color: #0f172a;
  font-size: 12px;
  font-weight: 700;
  border: none;
  cursor: pointer;
}
.lg-audio-hint.on { display: inline-flex; align-items: center; gap: 5px; }

.lg-bar {
  pointer-events: auto;
  width: min(900px, 96%);
  background: rgba(15, 23, 42, 0.93);
  border: 1px solid rgba(148, 163, 184, 0.28);
  border-radius: 12px;
  padding: 7px 12px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  backdrop-filter: blur(10px);
  box-shadow: 0 8px 24px rgba(0,0,0,0.48);
}
.lg-segs {
  display: flex;
  gap: 4px;
  width: 100%;
  height: 7px;
  cursor: pointer;
}
.lg-seg {
  flex: 1;
  background: rgba(148, 163, 184, 0.28);
  border-radius: 999px;
  overflow: hidden;
  position: relative;
}
.lg-seg-fill {
  height: 100%;
  width: 0%;
  background: linear-gradient(90deg, #f59e0b, #fbbf24);
  border-radius: 999px;
  transition: width 0.08s linear;
}
.lg-ctrl-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
.lg-ctrl-left, .lg-ctrl-right {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.lg-btn {
  appearance: none;
  border: 1px solid rgba(148, 163, 184, 0.30);
  background: rgba(30, 41, 59, 0.88);
  color: #f1f5f9;
  font-size: 12px;
  font-weight: 600;
  padding: 4px 10px;
  border-radius: 7px;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  transition: background 0.15s, border-color 0.15s;
}
.lg-btn:hover { background: rgba(51, 65, 85, 0.95); border-color: rgba(245, 158, 11, 0.65); }
.lg-btn.primary { background: #f59e0b; border-color: #f59e0b; color: #0f172a; }
.lg-btn.primary:hover { background: #fbbf24; }
.lg-btn.on { background: rgba(56, 189, 248, 0.24); border-color: #38bdf8; color: #bae6fd; }
.lg-btn.danger { background: rgba(239, 68, 68, 0.20); border-color: rgba(248, 113, 113, 0.55); color: #fecaca; }
.lg-btn.danger:hover { background: rgba(239, 68, 68, 0.35); }
.lg-time {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 11.5px;
  color: #cbd5e1;
  min-width: 78px;
}
.lg-scene-pills {
  display: flex;
  gap: 4px;
  flex-wrap: nowrap;
  overflow-x: auto;
  max-width: 100%;
  scrollbar-width: none;
}
.lg-scene-pills::-webkit-scrollbar { display: none; }
.lg-spill {
  border: 1px solid rgba(148, 163, 184, 0.22);
  background: rgba(30, 41, 59, 0.55);
  color: #94a3b8;
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 999px;
  cursor: pointer;
  white-space: nowrap;
}
.lg-spill.on {
  background: rgba(245, 158, 11, 0.24);
  border-color: rgba(245, 158, 11, 0.72);
  color: #fde68a;
  font-weight: 600;
}

@keyframes lgFadeUp { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }

@media (max-width: 820px) {
  .lg-code-stage {
    grid-template-columns: 1fr;
    grid-template-rows: minmax(0, 1.25fr) minmax(0, 0.85fr);
    gap: 8px;
  }
  .lg-cs-scroll { font-size: 11.2px; line-height: 1.5; }
  .lg-right-col { width: calc(100% - 24px); max-width: calc(100% - 24px); }
  .lg-wire-list.compact { grid-template-columns: 1fr; }
  .lg-badge { max-width: 100%; font-size: 11px; padding: 4px 10px; }
  .lg-sub-wrap { font-size: 12.6px; padding: 7px 12px; }
  .lg-bar { padding: 6px 8px; }
  .lg-btn { padding: 4px 8px; font-size: 11px; }
}
`;

const ASM_OPS = new Set([
  'ORG','END','EQU','BIT','DB','DW','LJMP','SJMP','AJMP','LCALL','ACALL','RET','RETI',
  'MOV','MOVC','MOVX','PUSH','POP','XCH','ADD','ADDC','SUBB','INC','DEC','MUL','DIV','DA',
  'ANL','ORL','XRL','CLR','CPL','RL','RLC','RR','RRC','SWAP','SETB','JC','JNC','JB','JNB',
  'JBC','JZ','JNZ','CJNE','DJNZ','NOP',
]);
const ASM_REGS = new Set([
  'A','B','C','AB','ACC','PSW','SP','DPTR','DPH','DPL','TMOD','TCON','TH0','TL0','TH1','TL1',
  'IE','IP','P0','P1','P2','P3','R0','R1','R2','R3','R4','R5','R6','R7','EA','ET0','ET1','EX0',
  'EX1','IT0','IT1','TR0','TR1','TF0','TF1','LSA','LSB','LSC','BEEP','DJ_PWM','LEDP',
]);

function fmtSec(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function escHtml(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function highlightAsmCode(rawLine) {
  const semi = rawLine.indexOf(';');
  const codePart = semi >= 0 ? rawLine.slice(0, semi) : rawLine;
  const cmtPart = semi >= 0 ? rawLine.slice(semi) : '';

  const colored = escHtml(codePart).replace(
    /(\b[A-Za-z_][A-Za-z0-9_]*:|#?[0-9][0-9A-Fa-f]*[HhBb]?\b|\b[A-Za-z_][A-Za-z0-9_.]*\b)/g,
    (tok) => {
      if (tok.endsWith(':')) return `<span class="lg-tok-lbl">${tok}</span>`;
      if (tok.startsWith('#') || /^[0-9]/.test(tok)) return `<span class="lg-tok-num">${tok}</span>`;
      const up = tok.toUpperCase();
      if (ASM_OPS.has(up)) return `<span class="lg-tok-op">${tok}</span>`;
      const base = up.split('.')[0];
      if (ASM_REGS.has(up) || ASM_REGS.has(base)) return `<span class="lg-tok-reg">${tok}</span>`;
      return tok;
    }
  );
  return colored + (cmtPart ? `<span class="lg-tok-cmt">${escHtml(cmtPart)}</span>` : '');
}

export class LabGuidePlayer {
  constructor(opts = {}) {
    this.mountEl = opts.mountEl;
    this.getTwin = opts.getTwin || (() => null);
    this.getSourceCode = opts.getSourceCode || (() => '');
    this.onLoadLab = opts.onLoadLab || (async () => {});
    this.onStartSim = opts.onStartSim || (() => {});
    this.onPauseSim = opts.onPauseSim || (() => {});
    this.onStateChange = opts.onStateChange || (() => {});
    this.guidesUrl = opts.guidesUrl || '/static/lab_guides_3084.json';

    this.guides = {};
    this.loaded = false;
    this.active = false;
    this.playing = false;
    this.muted = false;
    this.subtitlesVisible = true;
    this.scriptOpen = false;
    this.rate = 1.0;

    this.currentGuide = null;
    this.currentSceneIdx = -1;
    this.curSec = 0;
    this.curSpotlightLine = -1;
    this._codeFocusSteps = [];
    this._rafId = null;
    this._lastWallMs = 0;
    this._seekGuardUntil = 0;
    this._manualSpotUntil = 0;
    this._pendingAudioSeek = null;
    this._firedKeyActions = new Set();
    // 完成事件埋点：累计实际播放墙钟秒数（随事件上报供平台审计倍速/快进），
    // _completeFired 保证每次 start() 只触发一次完成事件。
    this._wallPlaySec = 0;
    this._completeFired = false;

    this.audio = new Audio();
    this.audio.preload = 'auto';
    this.audio.crossOrigin = 'anonymous';
    this._audioPlaying = false;
    this._audioBlocked = false;

    this._injectStyles();
    this._buildDom();
    this._bindEvents();
  }

  async loadManifest() {
    if (this.loaded) return this.guides;
    try {
      const resp = await fetch(this.guidesUrl);
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data = await resp.json();
      this.guides = data.guides || {};
      this.loaded = true;
    } catch (err) {
      console.warn('[LabGuidePlayer] failed to load guides manifest:', err);
      this.guides = {};
    }
    return this.guides;
  }

  hasGuide(labId) {
    return !!(this.guides && this.guides[labId]);
  }

  getGuide(labId) {
    return (this.guides && this.guides[labId]) || null;
  }

  _injectStyles() {
    if (document.getElementById('mac51-lab-guide-css')) return;
    const st = document.createElement('style');
    st.id = 'mac51-lab-guide-css';
    st.textContent = GUIDE_CSS;
    document.head.appendChild(st);
  }

  _buildDom() {
    if (!this.mountEl) return;
    if (getComputedStyle(this.mountEl).position === 'static') {
      this.mountEl.style.position = 'relative';
    }
    const wrap = document.createElement('div');
    wrap.className = 'lg-overlay';
    wrap.innerHTML = `
      <!-- Top HUD Badge -->
      <div class="lg-top">
        <div class="lg-badge" data-el="badge">
          <span class="lg-dot"></span>
          <span class="lg-mode-chip" data-el="modeChip">💻 代码窗口</span>
          <span class="lg-step-tag" data-el="stepTag">1/6</span>
          <span class="lg-title" data-el="title">3084 自动讲解</span>
        </div>
      </div>

      <!-- Floating Top-Right 3D Wiring Card / Script Drawer -->
      <div class="lg-right-col">
        <div class="lg-wire-card" data-el="wireCard">
          <div class="lg-code-title" data-el="wireTitle">🔌 接线步骤与电路通路</div>
          <div class="lg-wire-list" data-el="wireList"></div>
          <div class="lg-wire-deep" data-el="wireDeep" style="display:none"></div>
        </div>
        <div class="lg-script-drawer" data-el="scriptDrawer">
          <div class="lg-code-title" style="color:#e2e8f0">📜 完整分镜讲解稿（点任意步骤跳转）</div>
          <div data-el="scriptList"></div>
        </div>
      </div>

      <!-- Full-Stage Cinema Code Studio (flex-fills exact gap between top badge & bottom controls) -->
      <div class="lg-code-stage" data-el="codeStage">
        <div class="lg-cs-left">
          <div class="lg-cs-bar">
            <span class="lg-cs-fname">
              <span class="lg-cs-dots"><i style="background:#ef4444"></i><i style="background:#f59e0b"></i><i style="background:#22c55e"></i></span>
              <span data-el="csFileName">main.asm · 源码逐行精讲</span>
            </span>
            <span class="lg-block-pill" data-el="csBlockBadge">区块①</span>
          </div>
          <div class="lg-cs-scroll" data-el="csCodeScroll"></div>
        </div>
        <div class="lg-cs-right">
          <div class="lg-cs-rt-hdr">
            <div class="lg-cs-rt-title" data-el="csTitle"></div>
          </div>
          <div class="lg-design-why" data-el="csWhy"></div>
          <div class="lg-focus-list" data-el="csFocusList"></div>
          <div class="lg-code-tip" data-el="csTip"></div>
        </div>
      </div>

      <!-- Bottom Subtitles & Video Controls -->
      <div class="lg-bottom">
        <button class="lg-audio-hint" data-el="audioHint">🔊 浏览器拦截了自动发声，点此开启主播配音</button>
        <div class="lg-sub-wrap" data-el="subtitle"></div>
        <div class="lg-bar">
          <div class="lg-segs" data-el="segs"></div>
          <div class="lg-scene-pills" data-el="pills"></div>
          <div class="lg-ctrl-row">
            <div class="lg-ctrl-left">
              <button class="lg-btn primary" data-act="toggle">⏸ 暂停</button>
              <button class="lg-btn" data-act="prev" title="上一步">⏮ 上一步</button>
              <button class="lg-btn" data-act="next" title="下一步">⏭ 下一步</button>
              <span class="lg-time" data-el="time">00:00 / 00:00</span>
            </div>
            <div class="lg-ctrl-right">
              <button class="lg-btn" data-act="script" title="展开/收起完整讲解脚本">📜 讲解稿</button>
              <button class="lg-btn" data-act="rate" title="切换倍速">1.0×</button>
              <button class="lg-btn" data-act="mute" title="配音开关">🔊 配音</button>
              <button class="lg-btn" data-act="sub" title="字幕开关">字幕:开</button>
              <button class="lg-btn danger" data-act="exit" title="退出讲解并亲自操作">✕ 接管实验箱</button>
            </div>
          </div>
        </div>
      </div>
    `;
    this.mountEl.appendChild(wrap);
    this.el = wrap;
    this.els = {};
    wrap.querySelectorAll('[data-el]').forEach(n => { this.els[n.dataset.el] = n; });
    this.btns = {};
    wrap.querySelectorAll('[data-act]').forEach(n => { this.btns[n.dataset.act] = n; });
  }

  _bindEvents() {
    if (!this.el) return;
    this.btns.toggle.onclick = () => this.togglePlay();
    this.btns.prev.onclick = () => this.jumpScene(Math.max(0, this.currentSceneIdx - 1));
    this.btns.next.onclick = () => {
      if (!this.currentGuide) return;
      const nxt = this.currentSceneIdx + 1;
      if (nxt < this.currentGuide.scenes.length) this.jumpScene(nxt);
      else this.stop({ keepWiring: true });
    };
    this.btns.script.onclick = () => {
      this.scriptOpen = !this.scriptOpen;
      this.els.scriptDrawer.classList.toggle('on', this.scriptOpen);
      this.btns.script.classList.toggle('on', this.scriptOpen);
    };
    this.btns.rate.onclick = () => {
      const steps = [0.85, 1.0, 1.25, 1.5];
      const next = steps[(steps.indexOf(this.rate) + 1) % steps.length];
      this.setRate(next);
    };
    this.btns.mute.onclick = () => this.setMuted(!this.muted);
    this.btns.sub.onclick = () => {
      this.subtitlesVisible = !this.subtitlesVisible;
      this.els.subtitle.classList.toggle('hidden', !this.subtitlesVisible);
      this.btns.sub.textContent = this.subtitlesVisible ? '字幕:开' : '字幕:关';
    };
    this.btns.exit.onclick = () => this.stop({ keepWiring: true });
    this.els.audioHint.onclick = () => {
      this._audioBlocked = false;
      this.els.audioHint.classList.remove('on');
      if (this.playing && !this.muted) this._playAudioAt(this.curSec);
    };

    this.audio.addEventListener('loadedmetadata', () => {
      if (this._pendingAudioSeek !== null && this.active) {
        const tgt = this._pendingAudioSeek;
        this._pendingAudioSeek = null;
        try {
          this.audio.currentTime = Math.max(0, Math.min(tgt, (this.audio.duration || tgt) - 0.05));
          this._seekGuardUntil = performance.now() + 450;
        } catch {}
      }
    });

    this.audio.addEventListener('ended', () => {
      this._audioPlaying = false;
      if (this.active && this.currentGuide) {
        this.curSec = this.currentGuide.totalSec;
        this.pause();
        this.els.subtitle.textContent = '🎉 本实验自动讲解已完成！点击「接管实验箱」即可亲手拆插线或修改参数验证。';
        this._fireComplete();
      }
    });
  }

  setRate(rate) {
    this.rate = rate;
    this.audio.playbackRate = rate;
    if (this.btns.rate) this.btns.rate.textContent = `${rate.toFixed(rate === 1 || rate === 1.5 ? 1 : 2)}×`;
  }

  setMuted(muted) {
    this.muted = !!muted;
    this.audio.muted = this.muted;
    if (this.btns.mute) this.btns.mute.textContent = this.muted ? '🔇 静音' : '🔊 配音';
    if (!this.muted && this.playing && !this._audioPlaying) {
      this._playAudioAt(this.curSec);
    }
  }

  async start(labId, opts = {}) {
    await this.loadManifest();
    const guide = this.guides[labId];
    if (!guide) return false;

    this.stop({ keepWiring: true, silent: true });
    this.currentGuide = guide;
    this.currentSceneIdx = -1;
    this.curSec = 0;
    this._wallPlaySec = 0;
    this._completeFired = false;
    this.curSpotlightLine = -1;
    this.active = true;
    this.playing = true;
    this._audioBlocked = false;
    this._seekGuardUntil = performance.now() + 500;
    this._pendingAudioSeek = null;
    this.els.audioHint.classList.remove('on');

    await this.onLoadLab(labId, { skipAutoRun: true });
    this.onPauseSim();

    const twin = this.getTwin();
    if (twin && twin.resetAllInputs) twin.resetAllInputs();

    this.els.title.textContent = guide.title;
    this.els.segs.innerHTML = guide.scenes.map((sc, i) => {
      const w = Math.max(0.5, sc.endSec - sc.startSec);
      return `<div class="lg-seg" data-si="${i}" style="flex:${w}" title="${escHtml(sc.label)}"><div class="lg-seg-fill"></div></div>`;
    }).join('');
    this.els.segs.querySelectorAll('.lg-seg').forEach(seg => {
      seg.onclick = () => this.jumpScene(Number(seg.dataset.si));
    });
    this.els.pills.innerHTML = guide.scenes.map((sc, i) => {
      const icon = sc.codeCard ? '💻 ' : '';
      return `<button class="lg-spill" data-si="${i}">${i + 1}. ${icon}${escHtml(sc.label)}</button>`;
    }).join('');
    this.els.pills.querySelectorAll('.lg-spill').forEach(pill => {
      pill.onclick = () => this.jumpScene(Number(pill.dataset.si));
    });
    this.els.scriptList.innerHTML = guide.scenes.map((sc, i) =>
      `<div class="lg-sc-row" data-si="${i}">
        <div class="lg-sc-hdr"><span>${i + 1}. ${escHtml(sc.label)}</span><span>${fmtSec(sc.startSec)}</span></div>
        <div class="lg-sc-txt">${escHtml(sc.text)}</div>
      </div>`
    ).join('');
    this.els.scriptList.querySelectorAll('.lg-sc-row').forEach(row => {
      row.onclick = () => this.jumpScene(Number(row.dataset.si));
    });

    this.el.classList.add('on');
    this.els.badge.classList.remove('paused');
    this.btns.toggle.textContent = '⏸ 暂停';

    this._audioPlaying = false;
    if (guide.audioUrl && !opts.silentAudio) {
      this.audio.src = guide.audioUrl;
      this.audio.playbackRate = this.rate;
      this.audio.muted = this.muted;
      this._playAudioAt(0);
    }

    this._enterScene(0, true);
    this._lastWallMs = performance.now();
    this._startLoop();
    this.onStateChange({ active: true, playing: true, labId, sceneIdx: 0 });
    return true;
  }

  _playAudioAt(sec) {
    if (!this.currentGuide || !this.currentGuide.audioUrl || this.muted) return;
    const clamped = Math.max(0, Math.min(sec, this.currentGuide.totalSec - 0.05));
    this._seekGuardUntil = performance.now() + 650;
    try {
      if (this.audio.readyState >= 1) {
        if (Math.abs((this.audio.currentTime || 0) - clamped) > 0.15) {
          this.audio.currentTime = clamped;
        }
        this._pendingAudioSeek = null;
      } else {
        this._pendingAudioSeek = clamped;
      }
      this.audio.playbackRate = this.rate;
      const p = this.audio.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          this._audioPlaying = true;
          this._audioBlocked = false;
          this.els.audioHint.classList.remove('on');
        }).catch(() => {
          this._audioPlaying = false;
          this._audioBlocked = true;
          this.els.audioHint.classList.add('on');
        });
      }
    } catch {
      this._audioPlaying = false;
    }
  }

  pause() {
    this.playing = false;
    try { this.audio.pause(); } catch {}
    this._audioPlaying = false;
    if (this.els && this.els.badge) this.els.badge.classList.add('paused');
    if (this.btns && this.btns.toggle) this.btns.toggle.textContent = '▶ 继续';
    this.onStateChange({ active: this.active, playing: false, labId: this.currentGuide?.labId, sceneIdx: this.currentSceneIdx });
  }

  resume() {
    if (!this.active || !this.currentGuide) return;
    if (this.curSec >= this.currentGuide.totalSec - 0.05) {
      this.jumpScene(0);
    }
    this.playing = true;
    this._lastWallMs = performance.now();
    if (this.els && this.els.badge) this.els.badge.classList.remove('paused');
    if (this.btns && this.btns.toggle) this.btns.toggle.textContent = '⏸ 暂停';
    if (!this.muted) this._playAudioAt(this.curSec);
    this._startLoop();
    this.onStateChange({ active: true, playing: true, labId: this.currentGuide.labId, sceneIdx: this.currentSceneIdx });
  }

  togglePlay() {
    if (this.playing) this.pause();
    else this.resume();
  }

  jumpScene(idx) {
    if (!this.currentGuide) return;
    const clamped = Math.max(0, Math.min(idx, this.currentGuide.scenes.length - 1));
    const sc = this.currentGuide.scenes[clamped];
    this.curSec = sc.startSec;
    this._lastWallMs = performance.now();
    this._seekGuardUntil = performance.now() + 750;
    this._enterScene(clamped, true);
    if (this.playing && !this.muted) {
      this._playAudioAt(sc.startSec);
    } else if (this.audio.src) {
      if (this.audio.readyState >= 1) {
        try { this.audio.currentTime = sc.startSec; } catch {}
      } else {
        this._pendingAudioSeek = sc.startSec;
      }
    }
    this._updateTimelineUi();
  }

  stop(opts = {}) {
    this.active = false;
    this.playing = false;
    this._audioPlaying = false;
    this._pendingAudioSeek = null;
    this.curSpotlightLine = -1;
    if (this._rafId) {
      cancelAnimationFrame(this._rafId);
      this._rafId = null;
    }
    try { this.audio.pause(); } catch {}
    const twin = this.getTwin();
    if (twin) {
      if (twin.setGuideHighlightPins) twin.setGuideHighlightPins([]);
      if (twin.setKeyPressed) {
        for (let k = 0; k < 8; k++) twin.setKeyPressed(k, false);
      }
    }
    if (this.els && this.els.codeStage) this.els.codeStage.classList.remove('on');
    if (this.el) this.el.classList.remove('on', 'code-mode');
    if (!opts.silent) {
      this.onStateChange({ active: false, playing: false, labId: this.currentGuide?.labId, sceneIdx: -1 });
    }
  }

  _renderWireStepCard(idx, sc, prevWiring) {
    const w = sc.wiring;
    if (!w || typeof w !== 'object' || sc.codeCard) {
      this.els.wireCard.classList.remove('on');
      return;
    }
    const prevR = new Set((prevWiring && prevWiring.ribbons || []).map(r => `${r[0]}=>${r[1]}`));
    const prevS = new Set((prevWiring && prevWiring.singles || []).map(s => `${s[0]}=>${s[1]}`));
    const rows = [];
    (w.ribbons || []).forEach(r => {
      const isNew = !prevR.has(`${r[0]}=>${r[1]}`);
      rows.push(`<div class="lg-wire-item ${isNew ? 'new' : ''}"><span><b>8P</b> ${escHtml(r[0])}══▶${escHtml(r[1])}</span><span class="lg-wire-tag">${isNew ? '⚡插线' : '✓已接'}</span></div>`);
    });
    (w.singles || []).forEach(s => {
      const isNew = !prevS.has(`${s[0]}=>${s[1]}`);
      rows.push(`<div class="lg-wire-item ${isNew ? 'new' : ''}"><span>${escHtml(s[0])}──▶${escHtml(s[1])}</span><span class="lg-wire-tag">${isNew ? '⚡插线' : '✓已接'}</span></div>`);
    });
    if (!rows.length) {
      this.els.wireCard.classList.remove('on');
      return;
    }
    this.els.wireTitle.textContent = `🔌 接线步骤：${sc.label}`;
    this.els.wireList.classList.toggle('compact', rows.length >= 4);
    this.els.wireList.innerHTML = rows.join('');

    const wd = sc.wireDetails;
    if (wd) {
      const parts = [];
      if (wd.path) parts.push(`<div class="lg-wd-row"><b>电气通路：</b><span class="lg-wd-path">${escHtml(wd.path)}</span></div>`);
      if (wd.polarity) parts.push(`<div class="lg-wd-row"><b>极性/电平：</b>${escHtml(wd.polarity)}</div>`);
      if (wd.why) parts.push(`<div class="lg-wd-row"><b>为什么这样接：</b>${escHtml(wd.why)}</div>`);
      if (wd.pitfall) parts.push(`<div class="lg-wd-row lg-wd-pit"><b>⚠️ 实板排错：</b>${escHtml(wd.pitfall)}</div>`);
      this.els.wireDeep.innerHTML = parts.join('');
      this.els.wireDeep.style.display = parts.length ? 'flex' : 'none';
    } else {
      this.els.wireDeep.style.display = 'none';
    }
    this.els.wireCard.classList.add('on');
  }

  _setCodeSpotlight(ln) {
    if (ln === this.curSpotlightLine) return;
    this.curSpotlightLine = ln;
    const scroll = this.els.csCodeScroll;
    if (!scroll) return;
    let targetEl = null;
    scroll.querySelectorAll('.lg-src-line').forEach(row => {
      const isSpot = Number(row.dataset.ln) === ln;
      row.classList.toggle('spot', isSpot);
      if (isSpot) targetEl = row;
    });
    this.els.csFocusList.querySelectorAll('.lg-focus-item').forEach(it => {
      it.classList.toggle('spot', Number(it.dataset.ln) === ln);
    });
    if (targetEl) {
      const boxH = scroll.clientHeight || 260;
      const top = Math.max(0, targetEl.offsetTop - Math.floor(boxH * 0.38));
      scroll.scrollTo({ top, behavior: 'smooth' });
    }
  }

  _renderFullCodeStage(card) {
    if (!card) {
      this.el.classList.remove('code-mode');
      this.els.codeStage.classList.remove('on');
      this.els.modeChip.classList.remove('on');
      this._codeFocusSteps = [];
      this.curSpotlightLine = -1;
      return;
    }

    const labId = this.currentGuide?.labId || '';
    const fullSrc = String(this.getSourceCode(labId) || '');
    const srcLines = fullSrc ? fullSrc.replace(/\r\n/g, '\n').split('\n') : [];

    // Extract key lines & active block range from card.lines
    const keyItems = (card.lines || []).filter(x => x && typeof x === 'object' && x.ln != null);
    const keySet = new Set(keyItems.filter(x => x.hi).map(x => Number(x.ln)));
    const allCardLns = keyItems.map(x => Number(x.ln));
    const minLn = card.blockRange ? card.blockRange[0] : (allCardLns.length ? Math.max(1, Math.min(...allCardLns) - 1) : 1);
    const maxLn = card.blockRange ? card.blockRange[1] : (allCardLns.length ? Math.max(...allCardLns) + 1 : srcLines.length);

    // Map concise inline note per line from semicolon comment in card.lines
    const noteByLn = new Map();
    keyItems.forEach(item => {
      const raw = String(item.code || '');
      const semi = raw.indexOf(';');
      if (semi >= 0) {
        const note = raw.slice(semi + 1).trim();
        if (note) noteByLn.set(Number(item.ln), note);
      }
    });

    // Build ordered spotlight steps (with optional exact narration-synced atFrac timestamps!)
    const focusItems = keyItems.filter(x => x.hi);
    const chosen = focusItems.length ? focusItems : keyItems;
    this._codeFocusSteps = chosen.map((item, idx) => ({
      ln: Number(item.ln),
      code: String(item.code || ''),
      note: noteByLn.get(Number(item.ln)) || String(item.code || '').trim(),
      atFrac: typeof item.atFrac === 'number' ? item.atFrac : (idx / Math.max(1, chosen.length)),
    }));

    this.els.csFileName.textContent = `${labId}/main.asm · 源码逐行精讲`;
    this.els.csBlockBadge.textContent = card.blockTag || '代码区块';
    this.els.csTitle.textContent = `📌 ${card.title}`;
    this.els.csWhy.innerHTML = card.why ? `<b>🧠 为什么这样设计：</b>${escHtml(card.why)}` : '';
    this.els.csWhy.style.display = card.why ? 'block' : 'none';
    this.els.csTip.textContent = card.tip ? `💡 ${card.tip}` : '';
    this.els.csTip.style.display = card.tip ? 'block' : 'none';

    // Render complete real .asm file with syntax highlight & active block framing
    if (srcLines.length) {
      this.els.csCodeScroll.innerHTML = srcLines.map((line, i) => {
        const ln = i + 1;
        const inBlock = ln >= minLn && ln <= maxLn;
        const isKey = keySet.has(ln);
        const cls = isKey ? 'key-line' : (inBlock ? 'in-block' : 'dim');
        const note = !line.includes(';') ? (noteByLn.get(ln) || '') : '';
        const noteHtml = note ? `<span class="lg-src-note has">${escHtml(note)}</span>` : '';
        return `<div class="lg-src-line ${cls}" data-ln="${ln}"><span class="lg-src-ptr">▶</span><span class="lg-src-ln">${ln}</span><span class="lg-src-code">${highlightAsmCode(line)}</span>${noteHtml}</div>`;
      }).join('');
    } else {
      // Fallback if source text unavailable
      this.els.csCodeScroll.innerHTML = keyItems.map(item => {
        const ln = Number(item.ln);
        const cls = item.hi ? 'key-line' : 'in-block';
        return `<div class="lg-src-line ${cls}" data-ln="${ln}"><span class="lg-src-ptr">▶</span><span class="lg-src-ln">${ln}</span><span class="lg-src-code">${highlightAsmCode(item.code)}</span></div>`;
      }).join('');
    }

    // Clickable step-by-step logic checklist on right panel
    this.els.csFocusList.innerHTML = this._codeFocusSteps.map(st =>
      `<div class="lg-focus-item" data-ln="${st.ln}"><span class="lg-fi-ln">L${st.ln}</span><span>${escHtml(st.note)}</span></div>`
    ).join('');
    this.els.csFocusList.querySelectorAll('.lg-focus-item').forEach(el => {
      el.onclick = () => {
        this._manualSpotUntil = performance.now() + 5000;
        this._setCodeSpotlight(Number(el.dataset.ln));
      };
    });

    this.el.classList.add('code-mode');
    this.els.codeStage.classList.add('on');
    this.els.modeChip.classList.add('on');
    this.curSpotlightLine = -1;
    this._manualSpotUntil = 0;
    if (this._codeFocusSteps.length) {
      this._setCodeSpotlight(this._codeFocusSteps[0].ln);
    }
  }

  _enterScene(idx, forceWiring = false) {
    if (!this.currentGuide) return;
    const sc = this.currentGuide.scenes[idx];
    if (!sc) return;

    let prevWiring = null;
    for (let j = idx - 1; j >= 0; j--) {
      if (this.currentGuide.scenes[j].wiring !== undefined) {
        prevWiring = this.currentGuide.scenes[j].wiring;
        break;
      }
    }

    this.currentSceneIdx = idx;
    this._firedKeyActions.clear();

    const total = this.currentGuide.scenes.length;
    this.els.stepTag.textContent = `${idx + 1}/${total} · ${sc.label}`;
    this.els.subtitle.textContent = sc.text;

    this._renderWireStepCard(idx, sc, prevWiring);
    this._renderFullCodeStage(sc.codeCard || null);

    this.els.pills.querySelectorAll('.lg-spill').forEach(p => {
      p.classList.toggle('on', Number(p.dataset.si) === idx);
    });
    this.els.scriptList.querySelectorAll('.lg-sc-row').forEach(r => {
      r.classList.toggle('on', Number(r.dataset.si) === idx);
    });

    const twin = this.getTwin();
    if (twin) {
      if (!sc.codeCard && sc.camera && twin.flyToCamera) {
        twin.flyToCamera(sc.camera.pos, sc.camera.target, 720);
      }
      if (sc.wiring !== undefined) {
        twin.applyGuideWiring(sc.wiring, { playSound: !this.muted });
      } else if (forceWiring) {
        for (let j = idx; j >= 0; j--) {
          if (this.currentGuide.scenes[j].wiring !== undefined) {
            twin.applyGuideWiring(this.currentGuide.scenes[j].wiring, { playSound: false });
            break;
          }
        }
      }
      if (twin.setGuideHighlightPins) {
        twin.setGuideHighlightPins(sc.codeCard ? [] : (sc.highlightPins || []));
      }
      if (twin.setKeyPressed) {
        for (let k = 0; k < 8; k++) twin.setKeyPressed(k, false);
      }
    }

    if (sc.sim === 'run') {
      this.onStartSim();
    } else if (sc.sim === 'pause') {
      this.onPauseSim();
    }
  }

  _startLoop() {
    if (this._rafId) cancelAnimationFrame(this._rafId);
    const tick = (now) => {
      if (!this.active) return;
      if (this.playing && this.currentGuide) {
        const dt = Math.min(0.5, Math.max(0, (now - this._lastWallMs) / 1000));
        this._lastWallMs = now;
        this._wallPlaySec += dt;

        const audioSynced = (
          this._audioPlaying &&
          !this.audio.paused &&
          !this.audio.seeking &&
          !this.muted &&
          this._pendingAudioSeek === null &&
          now >= this._seekGuardUntil &&
          Number.isFinite(this.audio.currentTime) &&
          Math.abs(this.audio.currentTime - this.curSec) < 1.5
        );
        if (audioSynced) {
          this.curSec = this.audio.currentTime;
        } else {
          this.curSec += dt * this.rate;
        }

        const scenes = this.currentGuide.scenes;
        let targetIdx = scenes.length - 1;
        for (let i = 0; i < scenes.length; i++) {
          const nextStart = i + 1 < scenes.length ? scenes[i + 1].startSec : this.currentGuide.totalSec + 1;
          if (this.curSec < nextStart - 0.02) {
            targetIdx = i;
            break;
          }
        }
        if (targetIdx !== this.currentSceneIdx) {
          this._enterScene(targetIdx, false);
        }

        const curSc = scenes[this.currentSceneIdx];
        if (curSc) {
          const scDur = Math.max(0.5, curSc.endSec - curSc.startSec);
          const scElapsed = Math.max(0, this.curSec - curSc.startSec);

          // Progressive line-by-line ▶ spotlight sweep synced to exact narration line mentions!
          if (curSc.codeCard && this._codeFocusSteps.length > 1 && performance.now() >= this._manualSpotUntil) {
            const frac = Math.min(0.999, scElapsed / scDur);
            let stepIdx = 0;
            for (let k = 0; k < this._codeFocusSteps.length; k++) {
              if (frac >= (this._codeFocusSteps[k].atFrac || 0) - 0.01) stepIdx = k;
            }
            this._setCodeSpotlight(this._codeFocusSteps[stepIdx].ln);
          }

          if (Array.isArray(curSc.keyActions)) {
            const twin = this.getTwin();
            curSc.keyActions.forEach((act, ai) => {
              const key = `${this.currentSceneIdx}:${ai}`;
              if (!this._firedKeyActions.has(key) && scElapsed >= act.atOffsetSec) {
                this._firedKeyActions.add(key);
                if (twin && twin.setKeyPressed) twin.setKeyPressed(act.keyIdx, !!act.down);
              }
            });
          }
        }

        this._updateTimelineUi();

        if (this.curSec >= this.currentGuide.totalSec) {
          this.curSec = this.currentGuide.totalSec;
          this._updateTimelineUi();
          this.pause();
          this.els.subtitle.textContent = '🎉 本实验自动讲解已完成！点击「接管实验箱」即可亲手拆插线或修改参数验证。';
          this._fireComplete();
          return;
        }
      } else {
        this._lastWallMs = now;
      }
      this._rafId = requestAnimationFrame(tick);
    };
    this._rafId = requestAnimationFrame(tick);
  }

  /**
   * 引导讲解完整播放到终点时触发（音频自然结束或时间轴走完），每次 start() 只发一次。
   * 以 CustomEvent 抛给 workshop-bridge 上报平台；wallSec 为实际播放墙钟秒，
   * 供平台侧审计快进/倍速（跳段观看仍计入，但 wallSec 会明显短于 totalSec）。
   */
  _fireComplete() {
    if (this._completeFired || !this.currentGuide) return;
    this._completeFired = true;
    try {
      document.dispatchEvent(new CustomEvent('xw:guide-complete', {
        detail: {
          guideId: this.currentGuide.labId,
          title: this.currentGuide.title || '',
          totalSec: Math.round((this.currentGuide.totalSec || 0) * 10) / 10,
          wallSec: Math.round(this._wallPlaySec),
        },
      }));
    } catch { /* 上报失败不影响播放 */ }
  }

  _updateTimelineUi() {
    if (!this.currentGuide) return;
    this.els.time.textContent = `${fmtSec(this.curSec)} / ${fmtSec(this.currentGuide.totalSec)}`;
    const segEls = this.els.segs.querySelectorAll('.lg-seg');
    this.currentGuide.scenes.forEach((sc, i) => {
      const fill = segEls[i]?.querySelector('.lg-seg-fill');
      if (!fill) return;
      const len = Math.max(0.1, sc.endSec - sc.startSec);
      const frac = Math.max(0, Math.min(1, (this.curSec - sc.startSec) / len));
      fill.style.width = `${(frac * 100).toFixed(1)}%`;
    });
  }
}
