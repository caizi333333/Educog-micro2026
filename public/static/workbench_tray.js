// ============================================================================
// Mac-51 Studio · Side-Mounted Physical Workbench Assembly Tray
// Drag real 8P ribbons, 4-color DuPont wires, and 2.54mm yellow shorting caps
// directly from the side ESD parts mat onto the 3D HC6800-EM3 board!
// Works identically on Desktop IDE (mcu51_ide.py) & Static Web (dist/).
// ============================================================================

const TRAY_CSS = `
.wb-rail {
  position: absolute;
  left: 10px;
  top: 10px;
  bottom: 44px;
  z-index: 22;
  display: flex;
  align-items: flex-start;
  pointer-events: none;
  font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "SF Pro Text", sans-serif;
  user-select: none;
  -webkit-user-select: none;
}
.wb-rail.guide-hidden { display: none !important; }

.wb-panel {
  pointer-events: auto;
  width: 148px;
  max-height: 100%;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding: 6px 7px 7px;
  border-radius: 10px;
  background:
    radial-gradient(circle at 20% 0%, rgba(30, 41, 59, 0.94), rgba(10, 14, 22, 0.95) 75%),
    repeating-linear-gradient(0deg, rgba(148, 163, 184, 0.04) 0 1px, transparent 1px 12px),
    repeating-linear-gradient(90deg, rgba(148, 163, 184, 0.04) 0 1px, transparent 1px 12px);
  border: 1px solid rgba(56, 189, 248, 0.32);
  box-shadow: 0 12px 30px rgba(0, 0, 0, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.06);
  backdrop-filter: blur(8px);
  transition: transform 0.2s ease, opacity 0.2s ease;
}
.wb-rail.collapsed .wb-panel {
  display: none;
}

.wb-toggle-tab {
  pointer-events: auto;
  margin-left: 4px;
  margin-top: 8px;
  padding: 7px 6px;
  border-radius: 0 8px 8px 0;
  border: 1px solid rgba(245, 158, 11, 0.52);
  border-left: none;
  background: rgba(15, 23, 42, 0.92);
  color: #fbbf24;
  font-size: 11px;
  font-weight: 800;
  line-height: 1.25;
  writing-mode: vertical-rl;
  letter-spacing: 1px;
  cursor: pointer;
  box-shadow: 4px 4px 14px rgba(0, 0, 0, 0.42);
}
.wb-rail.collapsed .wb-toggle-tab {
  margin-left: 0;
  border-left: 1px solid rgba(245, 158, 11, 0.52);
  border-radius: 8px;
}
.wb-toggle-tab:hover {
  background: #271a0a;
  color: #fde68a;
}

.wb-hdr {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 5px;
  border-bottom: 1px solid rgba(148, 163, 184, 0.2);
}
.wb-hdr-title {
  font-size: 11.4px;
  font-weight: 800;
  color: #f8fafc;
  letter-spacing: 0.3px;
}
.wb-hdr-tag {
  font-size: 9.5px;
  font-weight: 700;
  padding: 1px 5px;
  border-radius: 999px;
  background: rgba(245, 158, 11, 0.2);
  color: #fbbf24;
  border: 1px solid rgba(245, 158, 11, 0.4);
}

.wb-hint {
  font-size: 10px;
  color: #94a3b8;
  line-height: 1.35;
}

.wb-part {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2.5px;
  padding: 5px 5px 4px;
  border-radius: 7px;
  background: linear-gradient(180deg, rgba(22, 30, 46, 0.95), rgba(13, 18, 29, 0.96));
  border: 1px solid rgba(148, 163, 184, 0.28);
  cursor: grab;
  transition: transform 0.14s ease, border-color 0.14s ease, box-shadow 0.14s ease;
  touch-action: none;
}
.wb-part:hover {
  border-color: #fbbf24;
  transform: translateY(-1px);
  box-shadow: 0 6px 16px rgba(245, 158, 11, 0.18);
}
.wb-part.active-tool {
  border-color: #38bdf8;
  background: linear-gradient(180deg, rgba(14, 42, 68, 0.96), rgba(10, 24, 42, 0.96));
  box-shadow: 0 0 0 1px rgba(56, 189, 248, 0.5), 0 6px 18px rgba(56, 189, 248, 0.22);
}
.wb-part svg {
  width: 112px;
  height: 28px;
  display: block;
  pointer-events: none;
}
.wb-part-name {
  font-size: 11px;
  font-weight: 800;
  color: #f1f5f9;
  text-align: center;
}
.wb-part-sub {
  font-size: 9.6px;
  color: #7dd3fc;
  text-align: center;
  line-height: 1.25;
}

.wb-colors {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  margin-top: 2px;
}
.wb-cdot {
  width: 14px;
  height: 14px;
  border-radius: 50%;
  border: 2px solid rgba(255, 255, 255, 0.25);
  cursor: pointer;
  padding: 0;
  transition: transform 0.12s, border-color 0.12s;
}
.wb-cdot:hover { transform: scale(1.16); }
.wb-cdot.on {
  border-color: #ffffff;
  transform: scale(1.18);
  box-shadow: 0 0 8px rgba(255, 255, 255, 0.65);
}

.wb-sec-lbl {
  font-size: 10px;
  font-weight: 800;
  color: #94a3b8;
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 2px;
}
.wb-jgrid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 4px;
}
.wb-jpill {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 4px 5px;
  border-radius: 5px;
  border: 1px solid rgba(34, 197, 94, 0.45);
  background: rgba(20, 83, 45, 0.26);
  color: #bbf7d0;
  font-size: 10px;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
}
.wb-jpill .dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #22c55e;
  box-shadow: 0 0 6px #22c55e;
  flex: none;
}
.wb-jpill.off {
  border-color: rgba(239, 68, 68, 0.55);
  background: rgba(127, 29, 29, 0.34);
  color: #fecaca;
}
.wb-jpill.off .dot {
  background: #ef4444;
  box-shadow: none;
}

.wb-tools {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 4px;
  margin-top: 2px;
}
.wb-tbtn {
  border: 1px solid rgba(148, 163, 184, 0.3);
  background: rgba(15, 23, 42, 0.9);
  color: #cbd5e1;
  border-radius: 5px;
  padding: 5px 4px;
  font-size: 10.4px;
  font-weight: 700;
  cursor: pointer;
  text-align: center;
}
.wb-tbtn:hover { border-color: #fbbf24; color: #fff; }
.wb-tbtn.wide { grid-column: span 2; }
.wb-tbtn.on {
  background: rgba(192, 132, 252, 0.22);
  border-color: #c084fc;
  color: #f3e8ff;
}

.wb-probe-legend {
  display: none;
  font-size: 9.4px;
  color: #cbd5e1;
  background: rgba(2, 6, 23, 0.72);
  border: 1px solid rgba(192, 132, 252, 0.35);
  border-radius: 5px;
  padding: 4px 5px;
  line-height: 1.4;
}
.wb-probe-legend.on { display: block; }

/* Floating drag ghost & top-center assembly HUD banner */
.wb-ghost {
  position: fixed;
  z-index: 10080;
  pointer-events: none;
  display: none;
  align-items: center;
  gap: 6px;
  padding: 5px 10px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.94);
  border: 1.5px solid #38bdf8;
  color: #f8fafc;
  font-size: 11.4px;
  font-weight: 800;
  box-shadow: 0 8px 22px rgba(0, 0, 0, 0.55);
  white-space: nowrap;
  transform: translate(14px, -50%);
}
.wb-ghost.on { display: inline-flex; }
.wb-ghost.snapped {
  border-color: #fbbf24;
  background: rgba(45, 27, 6, 0.96);
  color: #fef3c7;
}

.wb-banner {
  position: absolute;
  top: 10px;
  left: calc(50% + 76px);
  transform: translateX(-50%);
  z-index: 24;
  display: none;
  align-items: center;
  gap: 8px;
  padding: 5px 12px;
  border-radius: 999px;
  background: rgba(11, 18, 34, 0.95);
  border: 1.5px solid rgba(245, 158, 11, 0.78);
  color: #fef3c7;
  font-size: 11.4px;
  font-weight: 700;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.55);
  white-space: nowrap;
  max-width: calc(100% - 196px);
  overflow: hidden;
  text-overflow: ellipsis;
}
.wb-rail.collapsed ~ .wb-banner { left: 50%; max-width: calc(100% - 80px); }
.wb-banner.on { display: inline-flex; }
.wb-banner-cancel {
  border: 1px solid rgba(248, 113, 113, 0.5);
  background: rgba(127, 29, 29, 0.5);
  color: #fecaca;
  border-radius: 999px;
  padding: 1px 8px;
  font-size: 10.6px;
  font-weight: 700;
  cursor: pointer;
}
`;

const SVG_RIBBON_8P = `
<svg viewBox="0 0 120 36" fill="none">
  <rect x="4" y="6" width="16" height="24" rx="2.5" fill="#e2e8f0" stroke="#64748b" stroke-width="1.4"/>
  <rect x="7" y="10" width="4" height="16" rx="1" fill="#334155"/>
  <rect x="100" y="6" width="16" height="24" rx="2.5" fill="#e2e8f0" stroke="#64748b" stroke-width="1.4"/>
  <rect x="109" y="10" width="4" height="16" rx="1" fill="#334155"/>
  <path d="M20 9 C45 3, 75 3, 100 9" stroke="#ef4444" stroke-width="2.4" stroke-linecap="round"/>
  <path d="M20 12.2 C45 6.4, 75 6.4, 100 12.2" stroke="#f1f5f9" stroke-width="2.1"/>
  <path d="M20 15.2 C45 9.6, 75 9.6, 100 15.2" stroke="#cbd5e1" stroke-width="2.1"/>
  <path d="M20 18.2 C45 12.8, 75 12.8, 100 18.2" stroke="#f1f5f9" stroke-width="2.1"/>
  <path d="M20 21.2 C45 16.0, 75 16.0, 100 21.2" stroke="#cbd5e1" stroke-width="2.1"/>
  <path d="M20 24.2 C45 19.2, 75 19.2, 100 24.2" stroke="#f1f5f9" stroke-width="2.1"/>
  <path d="M20 27.2 C45 22.4, 75 22.4, 100 27.2" stroke="#cbd5e1" stroke-width="2.1"/>
</svg>`;

function svgDupontWire(hexStr) {
  return `
<svg viewBox="0 0 120 36" fill="none">
  <rect x="6" y="13" width="15" height="10" rx="1.6" fill="#1e293b" stroke="#94a3b8" stroke-width="1.2"/>
  <rect x="2" y="16.5" width="4" height="3" fill="#facc15"/>
  <rect x="99" y="13" width="15" height="10" rx="1.6" fill="#1e293b" stroke="#94a3b8" stroke-width="1.2"/>
  <rect x="114" y="16.5" width="4" height="3" fill="#facc15"/>
  <path d="M21 18 C42 4, 78 32, 99 18" stroke="${hexStr}" stroke-width="3.6" stroke-linecap="round"/>
</svg>`;
}

const SVG_JUMPER_CAP = `
<svg viewBox="0 0 120 36" fill="none">
  <rect x="42" y="7" width="36" height="22" rx="4" fill="#eab308" stroke="#fef08a" stroke-width="1.5"/>
  <rect x="48" y="11" width="9" height="14" rx="1.5" fill="#713f12"/>
  <rect x="63" y="11" width="9" height="14" rx="1.5" fill="#713f12"/>
  <circle cx="52.5" cy="18" r="2.6" fill="#fde047"/>
  <circle cx="67.5" cy="18" r="2.6" fill="#fde047"/>
  <path d="M52.5 18 H67.5" stroke="#fde047" stroke-width="2.2"/>
</svg>`;

const WIRE_COLORS = [
  { name: '红线', hex: 0xef4444, css: '#ef4444' },
  { name: '蓝线', hex: 0x38bdf8, css: '#38bdf8' },
  { name: '绿线', hex: 0x22c55e, css: '#22c55e' },
  { name: '黄线', hex: 0xf59e0b, css: '#f59e0b' },
];

const JUMPER_DEFS = [
  { id: 'J21',   label: 'J21 锁存' },
  { id: 'J15',   label: 'J15 138' },
  { id: 'J_TXD', label: 'J-TXD' },
  { id: 'J_RXD', label: 'J-RXD' },
];

export class WorkbenchAssemblyTray {
  constructor(opts = {}) {
    this.mountEl = opts.mountEl;
    this.getTwin = opts.getTwin || (() => null);
    this.onToast = opts.onToast || (() => {});

    this.collapsed = window.innerWidth <= 920;
    this.wireColorIdx = 0;
    this.dragState = null; // { mode: 'ribbon'|'wire'|'jumper', step: 1|2, fromGroup, fromPin, colorHex, lastSnap }

    this._injectStyles();
    this._buildDom();
    this._bindEvents();
    this.syncJumpers();
  }

  _injectStyles() {
    if (document.getElementById('wb-tray-css')) return;
    const st = document.createElement('style');
    st.id = 'wb-tray-css';
    st.textContent = TRAY_CSS;
    document.head.appendChild(st);
  }

  _buildDom() {
    const rail = document.createElement('div');
    rail.className = 'wb-rail' + (this.collapsed ? ' collapsed' : '');
    rail.innerHTML = `
      <div class="wb-panel">
        <div class="wb-hdr">
          <span class="wb-hdr-title">🧰 实板装配台</span>
          <span class="wb-hdr-tag">拖拽装机</span>
        </div>
        <div class="wb-hint">直接拖到 3D 排座/排针松手，单击已插导线可拔除</div>

        <div class="wb-part" data-part="ribbon" title="拖到板载 8P 排座（如 JP11→J12 或 JP11→JP1）松手装配">
          ${SVG_RIBBON_8P}
          <div class="wb-part-name">8P 扁平排线</div>
          <div class="wb-part-sub">拖到 8P 插排松手 (红边对齐0脚)</div>
        </div>

        <div class="wb-part" data-part="wire" title="拖到任意两个单排针松手连线（如 P3.2→KEY1）">
          <div class="wb-wire-svg">${svgDupontWire(WIRE_COLORS[0].css)}</div>
          <div class="wb-part-name">单根杜邦跳线</div>
          <div class="wb-colors">
            ${WIRE_COLORS.map((c, i) => `<button type="button" class="wb-cdot ${i === 0 ? 'on' : ''}" data-cidx="${i}" style="background:${c.css}" title="切换${c.name}"></button>`).join('')}
          </div>
        </div>

        <div class="wb-part" data-part="jumper" title="拖到 J21 / J15 / J-TXD / J-RXD 短路座松手扣合">
          ${SVG_JUMPER_CAP}
          <div class="wb-part-name">2.54mm 短路帽</div>
          <div class="wb-part-sub">拖至 J21 / J15 / 串口座扣合</div>
        </div>

        <div class="wb-sec-lbl"><span>板载短路帽状态</span><span>点按拔插</span></div>
        <div class="wb-jgrid">
          ${JUMPER_DEFS.map(j => `<button type="button" class="wb-jpill" data-jid="${j.id}"><span class="dot"></span><span>${j.label}</span></button>`).join('')}
        </div>

        <div class="wb-tools">
          <button type="button" class="wb-tbtn wide" data-act="probe" title="实时着色显示高电平(红)/低电平(蓝)/高频脉冲(紫)">⚡ 3D 电平透视</button>
          <button type="button" class="wb-tbtn" data-act="undo">↩ 撤销</button>
          <button type="button" class="wb-tbtn" data-act="clear">🧹 清空</button>
        </div>
        <div class="wb-probe-legend">
          <span style="color:#ff5b6e">● 红=高电平1</span> · <span style="color:#38bdf8">● 蓝=低电平0</span><br/>
          <span style="color:#c084fc">● 紫=高频脉冲 / PWM</span>
        </div>
      </div>
      <button type="button" class="wb-toggle-tab" title="展开/收起左侧实体配件装配台">${this.collapsed ? '🧰 装配台' : '◀ 收起'}</button>
    `;

    const banner = document.createElement('div');
    banner.className = 'wb-banner';
    banner.innerHTML = `<span class="wb-banner-txt"></span><button type="button" class="wb-banner-cancel">Esc 取消</button>`;

    const ghost = document.createElement('div');
    ghost.className = 'wb-ghost';

    this.mountEl.appendChild(rail);
    this.mountEl.appendChild(banner);
    document.body.appendChild(ghost);

    this.el = rail;
    this.toggleBtn = rail.querySelector('.wb-toggle-tab');
    this.wireSvgBox = rail.querySelector('.wb-wire-svg');
    this.probeBtn = rail.querySelector('[data-act="probe"]');
    this.probeLegend = rail.querySelector('.wb-probe-legend');
    this.banner = banner;
    this.bannerTxt = banner.querySelector('.wb-banner-txt');
    this.ghost = ghost;
  }

  _bindEvents() {
    this.toggleBtn.onclick = () => {
      this.collapsed = !this.collapsed;
      this.el.classList.toggle('collapsed', this.collapsed);
      this.toggleBtn.textContent = this.collapsed ? '🧰 装配台' : '◀ 收起';
    };

    // DuPont wire color selector
    this.el.querySelectorAll('.wb-cdot').forEach(btn => {
      btn.addEventListener('pointerdown', e => e.stopPropagation());
      btn.onclick = e => {
        e.stopPropagation();
        this.wireColorIdx = Number(btn.dataset.cidx) || 0;
        this.el.querySelectorAll('.wb-cdot').forEach(b => b.classList.toggle('on', b === btn));
        this.wireSvgBox.innerHTML = svgDupontWire(WIRE_COLORS[this.wireColorIdx].css);
      };
    });

    // Direct jumper status toggle pills
    this.el.querySelectorAll('.wb-jpill').forEach(btn => {
      btn.onclick = () => {
        const twin = this.getTwin();
        if (twin && twin.toggleJumper) {
          twin.toggleJumper(btn.dataset.jid);
          this.syncJumpers();
        }
      };
    });

    // Quick utility tools
    this.el.querySelector('[data-act="undo"]').onclick = () => {
      const twin = this.getTwin();
      if (twin && twin.undoWire) twin.undoWire();
    };
    this.el.querySelector('[data-act="clear"]').onclick = () => {
      const twin = this.getTwin();
      if (twin && twin.loadPreset) twin.loadPreset('clear');
    };
    this.probeBtn.onclick = () => {
      const twin = this.getTwin();
      if (!twin || !twin.setLogicProbe) return;
      const on = twin.setLogicProbe(!twin.logicProbeEnabled);
      this.probeBtn.classList.toggle('on', on);
      this.probeLegend.classList.toggle('on', on);
    };

    this.banner.querySelector('.wb-banner-cancel').onclick = () => this.cancelAssembly();

    // Drag-start from each side physical part
    this.el.querySelectorAll('.wb-part').forEach(card => {
      card.addEventListener('pointerdown', e => {
        if (e.button !== 0 && e.pointerType === 'mouse') return;
        e.preventDefault();
        e.stopPropagation();
        const mode = card.dataset.part;
        this._beginAssembly(mode, e.clientX, e.clientY);
      });
    });

    // Global drag tracking across tray + 3D board canvas
    window.addEventListener('pointermove', e => {
      if (!this.dragState) return;
      this._updateAssemblyMove(e.clientX, e.clientY);
    });

    window.addEventListener('pointerup', e => {
      if (!this.dragState) return;
      this._handleAssemblyPointerUp(e.clientX, e.clientY);
    });

    window.addEventListener('keydown', e => {
      if (e.key === 'Escape' && this.dragState) this.cancelAssembly();
    });
  }

  _beginAssembly(mode, clientX, clientY) {
    const twin = this.getTwin();
    if (!twin || !twin.setAssemblyDropPreview) return;
    this.cancelAssembly();
    const c = WIRE_COLORS[this.wireColorIdx] || WIRE_COLORS[0];
    this.dragState = {
      mode,
      step: 1,
      fromGroup: null,
      fromPin: null,
      colorHex: c.hex,
      colorName: c.name,
      startX: clientX,
      startY: clientY,
      dragging: true,
      lastSnap: null,
    };
    this.el.querySelectorAll('.wb-part').forEach(p => p.classList.toggle('active-tool', p.dataset.part === mode));
    this._updateBanner();
    this._updateAssemblyMove(clientX, clientY);
  }

  _updateBanner() {
    const ds = this.dragState;
    if (!ds) {
      this.banner.classList.remove('on');
      return;
    }
    let msg = '';
    if (ds.mode === 'jumper') {
      msg = '🟨 装配 [2.54mm 短路帽] → 拖至发光跳线座 (J21 / J15 / J-TXD / J-RXD) 松手扣合';
    } else if (ds.mode === 'ribbon') {
      msg = ds.step === 1
        ? '🔌 装配 [8P 扁平排线] ① 拖至起点 8P 排座（如 JP11 / JP10 / JP8）松手'
        : `🔌 装配 [8P 扁平排线] ② 起点已锁 [${ds.fromGroup}] → 移动并点击目标 8P 排座（如 J12 / JP1 / JP3）`;
    } else if (ds.mode === 'wire') {
      msg = ds.step === 1
        ? `🧵 装配 [${ds.colorName}杜邦线] ① 拖至起点排针（如 P3.2 / P1.5）松手`
        : `🧵 装配 [${ds.colorName}杜邦线] ② 起点已锁 [${ds.fromPin}] → 移动并点击目标排针（如 KEY1 / BUZZ_IN）`;
    }
    this.bannerTxt.textContent = msg;
    this.banner.classList.add('on');
  }

  _updateAssemblyMove(clientX, clientY) {
    const ds = this.dragState;
    const twin = this.getTwin();
    if (!ds || !twin) return;
    const snap = twin.setAssemblyDropPreview(ds.mode, clientX, clientY, {
      fromGroup: ds.fromGroup,
      fromPin: ds.fromPin,
      colorHex: ds.colorHex,
    });
    ds.lastSnap = snap;

    this.ghost.style.left = clientX + 'px';
    this.ghost.style.top = clientY + 'px';
    this.ghost.classList.add('on');
    this.ghost.classList.toggle('snapped', !!snap.snapped);
    const pinTip = document.getElementById('twinPinTip');
    if (pinTip) pinTip.style.display = 'none';

    if (ds.mode === 'jumper') {
      this.ghost.textContent = snap.snapped
        ? `🟨 松手${snap.installed ? '拔除' : '扣合'}：${snap.label}`
        : '🟨 2.54mm 短路帽 · 拖到跳线座';
    } else if (ds.mode === 'ribbon') {
      if (ds.step === 1) {
        this.ghost.textContent = snap.snapped ? `🔌 锁定起点：${snap.label}` : '🔌 8P 扁平排线 · 拖到 8P 排座';
      } else {
        this.ghost.textContent = snap.snapped ? `🔌 点击对接：${ds.fromGroup} ══▶ ${snap.targetGroup}` : `🔌 ${ds.fromGroup} ══▶ 选目标 8P 排座`;
      }
    } else if (ds.mode === 'wire') {
      if (ds.step === 1) {
        this.ghost.textContent = snap.snapped ? `🧵 锁定起点：${snap.targetPin}` : `🧵 ${ds.colorName}杜邦线 · 拖到排针`;
      } else {
        this.ghost.textContent = snap.snapped ? `🧵 点击对接：${ds.fromPin} ──▶ ${snap.targetPin}` : `🧵 ${ds.fromPin} ──▶ 选目标排针`;
      }
    }
  }

  _handleAssemblyPointerUp(clientX, clientY) {
    const ds = this.dragState;
    const twin = this.getTwin();
    if (!ds || !twin) return;
    const moved = Math.hypot(clientX - ds.startX, clientY - ds.startY);
    const snap = twin.setAssemblyDropPreview(ds.mode, clientX, clientY, {
      fromGroup: ds.fromGroup,
      fromPin: ds.fromPin,
      colorHex: ds.colorHex,
    });

    // If user just clicked the tray card (< 10px movement), stay in active click-to-place mode!
    if (ds.dragging && moved < 10 && !snap.snapped) {
      ds.dragging = false;
      this._updateBanner();
      return;
    }

    if (ds.mode === 'jumper') {
      if (snap.snapped && snap.targetId) {
        const res = twin.commitAssemblyDrop('jumper', { targetId: snap.targetId });
        this.syncJumpers();
        this.onToast(`🟨 ${snap.label} 已${res.enabled ? '扣合短接' : '拔除断开'}`);
      }
      this.cancelAssembly();
      return;
    }

    if (ds.mode === 'ribbon') {
      if (ds.step === 1) {
        if (snap.snapped && snap.targetGroup) {
          ds.fromGroup = snap.targetGroup;
          ds.step = 2;
          ds.dragging = false;
          twin.sound?.playWireSnap(true);
          this._updateBanner();
          this._updateAssemblyMove(clientX, clientY);
          return;
        }
        this.cancelAssembly();
        return;
      } else {
        if (snap.snapped && snap.targetGroup && snap.targetGroup !== ds.fromGroup) {
          twin.commitAssemblyDrop('ribbon', { fromGroup: ds.fromGroup, toGroup: snap.targetGroup });
          this.onToast(`🔌 已装配 8P 排线：${ds.fromGroup} ══▶ ${snap.targetGroup}`);
        }
        this.cancelAssembly();
        return;
      }
    }

    if (ds.mode === 'wire') {
      if (ds.step === 1) {
        if (snap.snapped && snap.targetPin) {
          ds.fromPin = snap.targetPin;
          ds.step = 2;
          ds.dragging = false;
          twin.sound?.playWireSnap(true);
          this._updateBanner();
          this._updateAssemblyMove(clientX, clientY);
          return;
        }
        this.cancelAssembly();
        return;
      } else {
        if (snap.snapped && snap.targetPin && snap.targetPin !== ds.fromPin) {
          twin.commitAssemblyDrop('wire', { fromPin: ds.fromPin, toPin: snap.targetPin, colorHex: ds.colorHex });
          this.onToast(`🧵 已装配${ds.colorName}：${ds.fromPin} ↔ ${snap.targetPin}`);
        }
        this.cancelAssembly();
        return;
      }
    }
  }

  cancelAssembly() {
    this.dragState = null;
    const twin = this.getTwin();
    if (twin && twin.clearAssemblyPreview) twin.clearAssemblyPreview();
    this.el.querySelectorAll('.wb-part').forEach(p => p.classList.remove('active-tool'));
    this.ghost.classList.remove('on', 'snapped');
    this.banner.classList.remove('on');
  }

  syncJumpers() {
    const twin = this.getTwin();
    const st = (twin && twin.getJumperStates) ? twin.getJumperStates() : { J21: true, J15: true, J_TXD: true, J_RXD: true };
    this.el.querySelectorAll('.wb-jpill').forEach(btn => {
      const on = !!st[btn.dataset.jid];
      btn.classList.toggle('off', !on);
      btn.title = on ? `${btn.dataset.jid} 已短接（点击拔除）` : `${btn.dataset.jid} 已拔出断开（点击扣回或拖入短路帽）`;
    });
  }

  setHiddenForGuide(hidden) {
    if (hidden && this.dragState) this.cancelAssembly();
    this.el.classList.toggle('guide-hidden', !!hidden);
  }
}
