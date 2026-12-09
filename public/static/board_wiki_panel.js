// ============================================================================
// Mac-51 Studio · Board Hardware & Plugin Popularization Wiki (16 Modules)
// Shared module used by BOTH Desktop IDE (04 // 定制板图与拓展) & Static Site
// (dist/ + 51.sunyancai.com + Windows Offline Portable Package).
// ============================================================================

const WIKI_CSS = `
.wk-strip {
  display: flex;
  flex-wrap: nowrap;
  gap: 5px;
  overflow-x: auto;
  padding: 6px 10px;
  background: #0d131d;
  border-bottom: 1px solid #222d3d;
  scrollbar-width: thin;
}
.wk-chip {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 9px;
  border-radius: 999px;
  border: 1px solid #2b384b;
  background: #141d2b;
  color: #cbd5e1;
  font-size: 11.2px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  transition: border-color .15s, background .15s, color .15s;
}
.wk-chip:hover { border-color: rgba(56, 189, 248, 0.6); color: #f8fafc; }
.wk-chip.on {
  background: linear-gradient(135deg, rgba(245, 158, 11, 0.24), rgba(56, 189, 248, 0.16));
  border-color: #f59e0b;
  color: #fef3c7;
}

.wk-siblings {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin-bottom: 7px;
}
.wk-sib-btn {
  border: 1px solid rgba(56, 189, 248, 0.36);
  background: rgba(15, 23, 42, 0.78);
  color: #93c5fd;
  font-size: 11px;
  font-weight: 700;
  padding: 3px 9px;
  border-radius: 6px;
  cursor: pointer;
}
.wk-sib-btn.on {
  background: rgba(56, 189, 248, 0.24);
  border-color: #38bdf8;
  color: #f0f9ff;
}

.wk-head-meta {
  font-size: 10.8px;
  color: #94a3b8;
  margin: -2px 0 6px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
.wk-cat-tag {
  background: rgba(56, 189, 248, 0.16);
  color: #7dd3fc;
  border: 1px solid rgba(56, 189, 248, 0.35);
  padding: 1px 6px;
  border-radius: 999px;
  font-size: 10.2px;
  font-weight: 700;
}
.wk-tagline {
  font-size: 12px;
  font-weight: 700;
  color: #fde68a;
  margin-bottom: 7px;
  line-height: 1.45;
}

.wk-audio-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 9px;
  margin-bottom: 7px;
  border-radius: 8px;
  background: linear-gradient(135deg, rgba(245, 158, 11, 0.14), rgba(15, 23, 42, 0.92));
  border: 1px solid rgba(245, 158, 11, 0.45);
}
.wk-play-btn {
  flex: none;
  border: none;
  border-radius: 6px;
  background: #f59e0b;
  color: #0f172a;
  font-size: 11.5px;
  font-weight: 800;
  padding: 4px 10px;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.wk-play-btn:hover { background: #fbbf24; }
.wk-play-btn.playing { background: #38bdf8; color: #082f49; }
.wk-prog-wrap {
  flex: 1;
  min-width: 60px;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.wk-prog-track {
  height: 5px;
  border-radius: 999px;
  background: rgba(148, 163, 184, 0.25);
  overflow: hidden;
  cursor: pointer;
}
.wk-prog-fill {
  height: 100%;
  width: 0%;
  background: linear-gradient(90deg, #f59e0b, #38bdf8);
  border-radius: 999px;
  transition: width 0.1s linear;
}
.wk-prog-txt {
  display: flex;
  justify-content: space-between;
  font-size: 10.2px;
  color: #cbd5e1;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
}
.wk-caption {
  display: none;
  margin: -2px 0 7px;
  padding: 6px 9px;
  border-radius: 6px;
  background: rgba(15, 23, 42, 0.9);
  border-left: 3px solid #f59e0b;
  font-size: 11.4px;
  line-height: 1.5;
  color: #fef3c7;
}
.wk-caption.on { display: block; }

.wk-blocks {
  display: flex;
  flex-direction: column;
  gap: 5px;
  margin-bottom: 8px;
}
.wk-blk {
  padding: 6px 8px;
  border-radius: 6px;
  background: rgba(9, 14, 24, 0.88);
  border: 1px solid #223044;
  font-size: 11.4px;
  line-height: 1.5;
  color: #dbeafe;
}
.wk-blk b { color: #38bdf8; }
.wk-blk.life { border-left: 3px solid #4ade80; }
.wk-blk.life b { color: #4ade80; }
.wk-blk.pin { border-left: 3px solid #38bdf8; }
.wk-blk.pit { border-left: 3px solid #f87171; background: rgba(69, 10, 10, 0.24); color: #fecaca; }
.wk-blk.pit b { color: #fca5a5; }
.wk-pin-mono {
  display: block;
  margin-top: 3px;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 10.6px;
  color: #67e8f9;
}

.wk-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.wk-act-btn {
  border: 1px solid #334155;
  background: #1e293b;
  color: #f1f5f9;
  font-size: 11.2px;
  font-weight: 700;
  padding: 5px 10px;
  border-radius: 6px;
  cursor: pointer;
}
.wk-act-btn:hover { border-color: #38bdf8; background: #263449; }
.wk-act-btn.pri { background: #f59e0b; border-color: #f59e0b; color: #0f172a; }
.wk-act-btn.pri:hover { background: #fbbf24; }
.wk-act-btn.focus3d { background: rgba(56, 189, 248, 0.18); border-color: #38bdf8; color: #bae6fd; }
.wk-act-btn.focus3d:hover { background: rgba(56, 189, 248, 0.30); }

/* Sidebar Catalog Mode (for Static Site 📚 器件科普 tab) */
.wk-cat-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-bottom: 8px;
}
.wk-cat-btn {
  border: 1px solid #2b384b;
  background: #111827;
  color: #94a3b8;
  font-size: 10.6px;
  font-weight: 700;
  padding: 3px 7px;
  border-radius: 999px;
  cursor: pointer;
}
.wk-cat-btn.on {
  background: rgba(245, 158, 11, 0.22);
  border-color: #f59e0b;
  color: #fde68a;
}
.wk-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 5px;
  margin-bottom: 10px;
}
.wk-card-mini {
  text-align: left;
  border: 1px solid #233044;
  background: #0f172a;
  color: #e2e8f0;
  padding: 6px 8px;
  border-radius: 7px;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 2px;
  transition: border-color .15s, background .15s;
}
.wk-card-mini:hover { border-color: rgba(56, 189, 248, 0.6); }
.wk-card-mini.on {
  border-color: #f59e0b;
  background: linear-gradient(135deg, rgba(245, 158, 11, 0.18), rgba(15, 23, 42, 0.95));
}
.wk-cm-t { font-size: 11.4px; font-weight: 700; color: #f8fafc; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.wk-cm-s { font-size: 10px; color: #94a3b8; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.wk-detail-box {
  background: #0d1526;
  border: 1px solid rgba(56, 189, 248, 0.32);
  border-radius: 9px;
  padding: 10px 11px;
}
.wk-detail-hdr {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  margin-bottom: 4px;
}
.wk-detail-title { font-size: 13px; font-weight: 800; color: #f8fafc; }
.wk-detail-badge {
  flex: none;
  font-size: 10px;
  font-weight: 700;
  padding: 1px 6px;
  border-radius: 4px;
  background: rgba(245, 158, 11, 0.2);
  border: 1px solid rgba(245, 158, 11, 0.45);
  color: #fde047;
}
`;

function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fmtSec(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export class BoardWikiManager {
  constructor(opts = {}) {
    this.wikiUrl = opts.wikiUrl || '/static/board_modules_wiki.json';
    this.onFocus3D = opts.onFocus3D || (() => {});
    this.onRunLab = opts.onRunLab || (() => {});
    this.onSelectModule = opts.onSelectModule || (() => {});

    this.modules = [];
    this.byId = new Map();
    this.byHotspot = new Map();
    this.loaded = false;
    this.activeId = 'mcu_core';
    this.activeCategory = '全部';

    this.audio = new Audio();
    this.audio.preload = 'none';
    this.playingId = null;
    this._activeControls = null;

    this._injectStyles();
    this._bindAudioEvents();
  }

  _injectStyles() {
    if (document.getElementById('mac51-board-wiki-css')) return;
    const st = document.createElement('style');
    st.id = 'mac51-board-wiki-css';
    st.textContent = WIKI_CSS;
    document.head.appendChild(st);
  }

  _bindAudioEvents() {
    this.audio.addEventListener('timeupdate', () => this._syncAudioUI());
    this.audio.addEventListener('ended', () => {
      this.playingId = null;
      this._syncAudioUI();
    });
    this.audio.addEventListener('pause', () => this._syncAudioUI());
    this.audio.addEventListener('play', () => this._syncAudioUI());
  }

  async load() {
    if (this.loaded) return this.modules;
    try {
      const resp = await fetch(this.wikiUrl);
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data = await resp.json();
      this.modules = data.modules || [];
      this.byId.clear();
      this.byHotspot.clear();
      this.modules.forEach(m => {
        this.byId.set(m.id, m);
        const hs = m.boardHotspot || m.id;
        if (!this.byHotspot.has(hs)) this.byHotspot.set(hs, []);
        this.byHotspot.get(hs).push(m);
      });
      this.loaded = true;
    } catch (err) {
      console.warn('[BoardWikiManager] load failed:', err);
    }
    return this.modules;
  }

  resolveByKey(key) {
    if (this.byId.has(key)) return this.byId.get(key);
    const list = this.byHotspot.get(key);
    if (list && list.length) return list[0];
    return this.modules[0] || null;
  }

  getSiblings(mod) {
    if (!mod) return [];
    const list = this.byHotspot.get(mod.boardHotspot || mod.id) || [];
    return list.length > 1 ? list : [];
  }

  stopAudio() {
    try { this.audio.pause(); } catch {}
    this.playingId = null;
    this._syncAudioUI();
  }

  toggleAudio(mod) {
    if (!mod || !mod.audioUrl) return;
    if (this.playingId === mod.id && !this.audio.paused) {
      this.audio.pause();
      return;
    }
    if (this.playingId !== mod.id) {
      this.playingId = mod.id;
      this.audio.src = mod.audioUrl;
      this.audio.currentTime = 0;
    }
    this.audio.play().catch(() => {});
    this._syncAudioUI();
  }

  _syncAudioUI() {
    const c = this._activeControls;
    if (!c) return;
    const isThis = this.playingId === c.modId;
    const isPlaying = isThis && !this.audio.paused && !this.audio.ended;
    const dur = (isThis && Number.isFinite(this.audio.duration) && this.audio.duration > 0)
      ? this.audio.duration
      : (c.fallbackDur || 25);
    const cur = isThis ? (this.audio.currentTime || 0) : 0;
    const pct = Math.max(0, Math.min(100, (cur / Math.max(0.5, dur)) * 100));

    if (c.playBtn) {
      c.playBtn.classList.toggle('playing', isPlaying);
      c.playBtn.textContent = isPlaying ? '⏸ 暂停科普' : '🔊 语音科普';
    }
    if (c.fillEl) c.fillEl.style.width = `${pct.toFixed(1)}%`;
    if (c.timeEl) c.timeEl.textContent = `${fmtSec(cur)} / ${fmtSec(dur)}`;
    if (c.capEl) c.capEl.classList.toggle('on', isPlaying || (isThis && cur > 0.1));
  }

  renderQuickStrip(stripEl, activeId, onPick) {
    if (!stripEl || !this.modules.length) return;
    stripEl.className = 'wk-strip';
    stripEl.innerHTML = this.modules.map(m =>
      `<button class="wk-chip ${m.id === activeId ? 'on' : ''}" data-wid="${esc(m.id)}" title="${esc(m.name)} (${esc(m.category)})">${esc(m.icon)} ${esc(m.shortName || m.name)}</button>`
    ).join('');
    stripEl.querySelectorAll('.wk-chip').forEach(btn => {
      btn.onclick = () => {
        const id = btn.dataset.wid;
        if (onPick) onPick(id);
      };
    });
  }

  renderDetail(containerEl, modId, opts = {}) {
    const mod = this.resolveByKey(modId);
    if (!mod || !containerEl) return null;
    if (this.playingId && this.playingId !== mod.id) {
      this.stopAudio();
    }
    this.activeId = mod.id;

    const sibs = this.getSiblings(mod);
    const sibHtml = sibs.length ? `<div class="wk-siblings">${sibs.map(s =>
      `<button class="wk-sib-btn ${s.id === mod.id ? 'on' : ''}" data-sib="${esc(s.id)}">${esc(s.icon)} ${esc(s.shortName || s.name)}</button>`
    ).join('')}</div>` : '';

    const hdrHtml = opts.includeHeader ? `
      <div class="wk-detail-hdr">
        <span class="wk-detail-title">${esc(mod.icon)} ${esc(mod.name)}</span>
        <span class="wk-detail-badge">${esc(mod.badge)}</span>
      </div>` : '';

    containerEl.innerHTML = `
      ${hdrHtml}
      ${sibHtml}
      <div class="wk-head-meta">
        <span class="wk-cat-tag">${esc(mod.category)}</span>
        <span class="mono">${esc(mod.model)}</span>
      </div>
      <div class="wk-tagline">✨ ${esc(mod.tagline)}</div>
      <div class="wk-audio-bar">
        <button class="wk-play-btn" data-wk="play">🔊 语音科普</button>
        <div class="wk-prog-wrap">
          <div class="wk-prog-track" data-wk="track"><div class="wk-prog-fill" data-wk="fill"></div></div>
          <div class="wk-prog-txt"><span>AI 课堂科普配音（点击收听）</span><span data-wk="time">00:00 / ${fmtSec(mod.audioSec)}</span></div>
        </div>
      </div>
      <div class="wk-caption" data-wk="cap">🎙️ ${esc(mod.narration)}</div>
      <div class="wk-blocks">
        <div class="wk-blk life"><b>🌍 生活中的它：</b>${esc(mod.whatIsIt)}</div>
        <div class="wk-blk"><b>⚙️ 电路与原理：</b>${esc(mod.principle)}</div>
        <div class="wk-blk pin">
          <b>🔌 引脚与接法：</b>${esc(mod.wiringTip)}
          <span class="wk-pin-mono">${esc(mod.pinout)}</span>
        </div>
        <div class="wk-blk pit"><b>⚠️ 实板避坑：</b>${esc(mod.pitfall)}</div>
      </div>
      <div class="wk-actions">
        <button class="wk-act-btn focus3d" data-wk="focus3d">🔍 3D 实板特写定位</button>
        ${(mod.labs || []).map(lb =>
          `<button class="wk-act-btn pri" data-wk-lab="${esc(lb.fid)}">${esc(lb.label)}</button>`
        ).join('')}
      </div>
    `;

    const playBtn = containerEl.querySelector('[data-wk="play"]');
    const trackEl = containerEl.querySelector('[data-wk="track"]');
    const fillEl = containerEl.querySelector('[data-wk="fill"]');
    const timeEl = containerEl.querySelector('[data-wk="time"]');
    const capEl = containerEl.querySelector('[data-wk="cap"]');

    this._activeControls = { modId: mod.id, fallbackDur: mod.audioSec || 25, playBtn, fillEl, timeEl, capEl };
    this._syncAudioUI();

    if (playBtn) playBtn.onclick = () => this.toggleAudio(mod);
    if (trackEl) {
      trackEl.onclick = (e) => {
        if (this.playingId !== mod.id) {
          this.toggleAudio(mod);
          return;
        }
        const rect = trackEl.getBoundingClientRect();
        const frac = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
        if (Number.isFinite(this.audio.duration) && this.audio.duration > 0) {
          this.audio.currentTime = frac * this.audio.duration;
          this._syncAudioUI();
        }
      };
    }

    containerEl.querySelectorAll('[data-sib]').forEach(b => {
      b.onclick = () => {
        const sid = b.dataset.sib;
        if (opts.onPickSibling) opts.onPickSibling(sid);
        else this.renderDetail(containerEl, sid, opts);
      };
    });

    const f3d = containerEl.querySelector('[data-wk="focus3d"]');
    if (f3d) f3d.onclick = () => this.onFocus3D(mod);

    containerEl.querySelectorAll('[data-wk-lab]').forEach(b => {
      b.onclick = () => {
        this.stopAudio();
        this.onRunLab(b.dataset.wkLab, mod);
      };
    });

    return mod;
  }

  renderSidebarCatalog(mountEl) {
    if (!mountEl || !this.modules.length) return;
    const cats = ['全部', ...Array.from(new Set(this.modules.map(m => m.category)))];
    const filtered = this.activeCategory === '全部'
      ? this.modules
      : this.modules.filter(m => m.category === this.activeCategory);
    if (!filtered.some(m => m.id === this.activeId) && filtered.length) {
      this.activeId = filtered[0].id;
    }

    mountEl.innerHTML = `
      <div style="font-size:11.2px;color:#94a3b8;margin-bottom:6px;line-height:1.45">
        点选任意板载器件/按键/插件，查看通俗科普、电路原理、实板排错并一键 <b style="color:#7dd3fc">3D 特写</b> 或 <b style="color:#fbbf24">语音讲解</b>：
      </div>
      <div class="wk-cat-bar">${cats.map(c =>
        `<button class="wk-cat-btn ${c === this.activeCategory ? 'on' : ''}" data-cat="${esc(c)}">${esc(c)}${c === '全部' ? `(${this.modules.length})` : ''}</button>`
      ).join('')}</div>
      <div class="wk-grid">${filtered.map(m =>
        `<button class="wk-card-mini ${m.id === this.activeId ? 'on' : ''}" data-mid="${esc(m.id)}">
          <span class="wk-cm-t">${esc(m.icon)} ${esc(m.shortName || m.name)}</span>
          <span class="wk-cm-s">${esc(m.badge)} · ${Math.round(m.audioSec || 25)}s</span>
        </button>`
      ).join('')}</div>
      <div class="wk-detail-box" data-wk="detail"></div>
    `;

    const detailEl = mountEl.querySelector('[data-wk="detail"]');
    this.renderDetail(detailEl, this.activeId, {
      includeHeader: true,
      onPickSibling: (sid) => {
        this.activeId = sid;
        this.activeCategory = '全部';
        this.renderSidebarCatalog(mountEl);
        const mod = this.byId.get(sid);
        if (mod) this.onSelectModule(mod);
      },
    });

    mountEl.querySelectorAll('.wk-cat-btn').forEach(btn => {
      btn.onclick = () => {
        this.activeCategory = btn.dataset.cat;
        this.renderSidebarCatalog(mountEl);
      };
    });
    mountEl.querySelectorAll('.wk-card-mini').forEach(btn => {
      btn.onclick = () => {
        this.activeId = btn.dataset.mid;
        mountEl.querySelectorAll('.wk-card-mini').forEach(x => x.classList.toggle('on', x.dataset.mid === this.activeId));
        const mod = this.renderDetail(detailEl, this.activeId, {
          includeHeader: true,
          onPickSibling: (sid) => {
            this.activeId = sid;
            this.activeCategory = '全部';
            this.renderSidebarCatalog(mountEl);
          },
        });
        if (mod) {
          this.onSelectModule(mod);
          this.onFocus3D(mod, { gentle: true });
        }
      };
    });
  }
}
