/**
 * 心智工坊 · 心智育才单点登录桥
 *
 * 职责（全部尽力而为，任何失败都不影响宿主仿真页面）：
 *  1. 读取 URL ?t=<launchToken> → POST {EDU_API}/api/workshop/session 换 12h 会话；
 *  2. 在线登录版门禁：API 可达且无有效会话时，全屏登录门覆盖实验台——
 *     用心智育才账号密码登录（POST {EDU_API}/api/workshop/login 直签 12h 会话）才能进入；
 *     API 不可达（离线 U 盘/断网）时自动降级开放，不记分也不拦截；
 *  3. 渲染右下角登录徽标（姓名 / 班级 / 返回心智育才 / 退出）；
 *  4. 周期性把学习事件批量上报到 {EDU_API}/api/workshop/events（写入 LearningEvent）。
 *
 * EDU_API 默认 https://sunyancai.top，
 * 可用 ?edu=https://xxx 覆盖（本地联调），或 window.__EDU_API__ 预置。
 */
(function () {
  'use strict';

  var params = new URLSearchParams(location.search);
  var EDU_API = (params.get('edu') || window.__EDU_API__ || 'https://sunyancai.top').replace(/\/+$/, '');
  var STORAGE_KEY = 'xw_session_v1';
  var FLUSH_MS = 15000;
  var HEARTBEAT_MS = 60000;

  var state = { token: null, profile: null, queue: [], sessionStart: 0, heartbeatCount: 0 };

  function store() {
    try {
      if (state.token) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ token: state.token, profile: state.profile, at: Date.now() }));
      } else {
        localStorage.removeItem(STORAGE_KEY);
      }
    } catch (e) { /* ignore */ }
  }

  function load() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      var data = JSON.parse(raw);
      if (data && data.token && data.profile) return data;
    } catch (e) { /* ignore */ }
    return null;
  }

  function api(path, options) {
    options = options || {};
    options.headers = Object.assign({ 'Content-Type': 'application/json' }, options.headers || {});
    return fetch(EDU_API + path, options).then(function (r) { return r.json().catch(function () { return null; }); });
  }

  function report(events, useBeacon) {
    if (!state.token || !events.length) return;
    var body = JSON.stringify({ token: state.token, events: events });
    if (useBeacon && navigator.sendBeacon) {
      try {
        navigator.sendBeacon(EDU_API + '/api/workshop/events', new Blob([body], { type: 'application/json' }));
        return;
      } catch (e) { /* fall through to fetch */ }
    }
    api('/api/workshop/events', { method: 'POST', body: body }).catch(function () {});
  }

  function enqueue(event) {
    if (!state.token) return;
    state.queue.push(Object.assign({ clientTime: new Date().toISOString() }, event));
    if (state.queue.length >= 10) flush();
  }

  function flush(useBeacon) {
    if (!state.queue.length) return;
    var batch = state.queue.splice(0, state.queue.length);
    report(batch, useBeacon);
  }

  function track(eventType, targetType, targetId, extra) {
    if (!state.token) return;
    var ev = { eventType: eventType, targetType: targetType };
    if (targetId) ev.targetId = String(targetId).slice(0, 128);
    if (extra && extra.duration !== undefined) ev.duration = Math.round(extra.duration);
    if (extra && extra.progress !== undefined) ev.progress = Math.round(extra.progress);
    if (extra && extra.metadata) ev.metadata = extra.metadata;
    enqueue(ev);
  }

  // ---------- UI ----------

  var badge = null;
  function ensureBadge() {
    if (badge || !state.profile) return badge;
    badge = document.createElement('div');
    badge.id = 'xw-badge';
    badge.style.cssText = [
      'position:fixed', 'right:14px', 'bottom:14px', 'z-index:2147483000',
      'display:flex', 'align-items:center', 'gap:10px',
      'padding:9px 12px', 'border-radius:12px',
      'background:rgba(13,17,23,0.92)', 'border:1px solid rgba(167,139,250,0.35)',
      'color:#e2e8f0', 'font:12px/1.4 -apple-system,"PingFang SC","Microsoft YaHei",sans-serif',
      'box-shadow:0 8px 28px rgba(0,0,0,0.45)', 'backdrop-filter:blur(8px)',
      'max-width:min(92vw,380px)'
    ].join(';');

    var info = document.createElement('div');
    info.style.cssText = 'min-width:0';
    var title = document.createElement('div');
    title.style.cssText = 'font-weight:700;font-size:12px;color:#c4b5fd;letter-spacing:.04em';
    title.textContent = '心智工坊';
    var sub = document.createElement('div');
    sub.style.cssText = 'color:#94a3b8;font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis';
    var who = state.profile.name || '同学';
    var cls = state.profile.className ? ' · ' + state.profile.className : '';
    sub.textContent = '已登录 ' + who + cls;
    sub.title = '已登录 ' + who + cls + '（数据将同步到心智育才）';
    info.appendChild(title);
    info.appendChild(sub);

    var mkBtn = function (text, href, primary) {
      var el = document.createElement(href ? 'a' : 'button');
      el.textContent = text;
      el.style.cssText = [
        'flex:none', 'padding:4px 9px', 'border-radius:8px', 'font-size:11px', 'cursor:pointer',
        'text-decoration:none', 'border:1px solid ' + (primary ? 'rgba(167,139,250,0.6)' : 'rgba(148,163,184,0.35)'),
        'background:' + (primary ? 'rgba(167,139,250,0.18)' : 'transparent'),
        'color:' + (primary ? '#ddd6fe' : '#cbd5e1')
      ].join(';');
      if (href) { el.href = href; el.target = '_blank'; el.rel = 'noopener'; }
      return el;
    };

    var home = mkBtn('心智育才', EDU_API, true);
    var out = mkBtn('退出');
    out.addEventListener('click', function () {
      flush(true);
      state.token = null; state.profile = null;
      store();
      if (badge && badge.parentNode) badge.parentNode.removeChild(badge);
      badge = null;
      probeAndGate();
    });

    badge.appendChild(info);
    badge.appendChild(home);
    badge.appendChild(out);
    (document.body || document.documentElement).appendChild(badge);
    return badge;
  }

  // ---------- 独立登录（不经主站，同一套账号） ----------

  var loginEntry = null;
  var loginModal = null;

  function removeLoginEntry() {
    if (loginEntry && loginEntry.parentNode) loginEntry.parentNode.removeChild(loginEntry);
    loginEntry = null;
  }

  function closeLoginModal() {
    if (loginModal && loginModal.parentNode) loginModal.parentNode.removeChild(loginModal);
    loginModal = null;
  }

  function applySession(res, via) {
    state.token = res.token;
    state.profile = res.profile;
    state.sessionStart = Date.now();
    store();
    removeGate();
    removeLoginEntry();
    ensureBadge();
    track('session_start', 'session', null, { metadata: { via: via } });
    // 课程隔离：会话就绪后重挂实验列表过滤（首次换签晚于列表渲染，需补一刀）
    try { if (typeof window.__xwApplyCourseFilter === 'function') window.__xwApplyCourseFilter(); } catch (e) { /* 忽略 */ }
  }

  // 登录表单 builder：返回 { el, focus } —— 弹窗与全屏门禁共用。
  // onSuccess 由调用方决定后续动作；offlineLink=true 时在网络错误后显示「离线进入」。
  function buildLoginForm(opts) {
    opts = opts || {};
    var card = document.createElement('div');

    var title = document.createElement('div');
    title.style.cssText = 'font-weight:700;font-size:15px;color:#c4b5fd;margin-bottom:4px';
    title.textContent = opts.titleText || '登录心智工坊';
    var hint = document.createElement('div');
    hint.style.cssText = 'color:#94a3b8;font-size:11px;margin-bottom:14px';
    hint.textContent = opts.hintText || '用心智育才的学号和密码，登录后积分同步累计';

    function mkInput(ph, type) {
      var el = document.createElement('input');
      el.type = type;
      el.placeholder = ph;
      el.style.cssText = [
        'width:100%', 'box-sizing:border-box', 'margin-bottom:10px', 'padding:9px 11px',
        'border-radius:9px', 'border:1px solid rgba(148,163,184,0.35)',
        'background:rgba(30,41,59,0.7)', 'color:#e2e8f0', 'font-size:13px', 'outline:none'
      ].join(';');
      return el;
    }
    var userInput = mkInput('学号 / 用户名', 'text');
    userInput.name = 'username';
    userInput.autocomplete = 'username';
    var passInput = mkInput('密码', 'password');
    passInput.name = 'password';
    passInput.autocomplete = 'current-password';

    var errBox = document.createElement('div');
    errBox.style.cssText = 'color:#f87171;font-size:11px;min-height:16px;margin-bottom:8px';

    var offlineBox = document.createElement('div');
    offlineBox.style.cssText = 'display:none;text-align:center;margin-bottom:8px';
    var offlineLink = document.createElement('a');
    offlineLink.textContent = '网络异常？离线进入（不记积分）';
    offlineLink.style.cssText = 'color:#64748b;font-size:11px;cursor:pointer;text-decoration:underline';
    offlineLink.addEventListener('click', function () {
      if (opts.onOffline) opts.onOffline();
    });
    offlineBox.appendChild(offlineLink);

    var row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:10px;justify-content:flex-end';
    var submitBtn = document.createElement('button');
    submitBtn.textContent = '登录';
    submitBtn.style.cssText = 'padding:7px 18px;border-radius:9px;border:1px solid rgba(167,139,250,0.6);background:rgba(167,139,250,0.25);color:#ddd6fe;font-size:12px;font-weight:600;cursor:pointer';

    var busy = false;
    function submit() {
      if (busy) return;
      var username = userInput.value.trim();
      var password = passInput.value;
      if (!username || !password) { errBox.textContent = '请输入学号和密码'; return; }
      busy = true;
      submitBtn.textContent = '登录中…';
      errBox.textContent = '';
      api('/api/workshop/login', { method: 'POST', body: JSON.stringify({ username: username, password: password }) })
        .then(function (res) {
          busy = false;
          submitBtn.textContent = '登录';
          if (res && res.token && res.profile) {
            if (opts.onSuccess) opts.onSuccess(res);
          } else {
            errBox.textContent = (res && res.error) || '登录失败，请稍后重试';
          }
        })
        .catch(function () {
          busy = false;
          submitBtn.textContent = '登录';
          errBox.textContent = '网络异常，请稍后重试';
          if (opts.offlineLink) offlineBox.style.display = 'block';
        });
    }
    submitBtn.addEventListener('click', submit);
    passInput.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') submit(); });
    userInput.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') passInput.focus(); });

    if (opts.cancelable) {
      var cancelBtn = document.createElement('button');
      cancelBtn.textContent = '取消';
      cancelBtn.style.cssText = 'padding:7px 14px;border-radius:9px;border:1px solid rgba(148,163,184,0.35);background:transparent;color:#cbd5e1;font-size:12px;cursor:pointer';
      cancelBtn.addEventListener('click', function () { if (opts.onCancel) opts.onCancel(); });
      row.appendChild(cancelBtn);
    }
    row.appendChild(submitBtn);
    card.appendChild(title);
    card.appendChild(hint);
    card.appendChild(userInput);
    card.appendChild(passInput);
    card.appendChild(errBox);
    card.appendChild(offlineBox);
    card.appendChild(row);
    return { el: card, focus: function () { userInput.focus(); } };
  }

  function openLoginModal() {
    if (loginModal) return;
    var overlay = document.createElement('div');
    overlay.style.cssText = [
      'position:fixed', 'inset:0', 'z-index:2147483001',
      'background:rgba(2,6,23,0.72)', 'backdrop-filter:blur(4px)',
      'display:flex', 'align-items:center', 'justify-content:center', 'padding:20px'
    ].join(';');
    var card = document.createElement('div');
    card.style.cssText = [
      'width:min(92vw,340px)', 'border-radius:16px', 'padding:22px 20px 18px',
      'background:rgba(13,17,23,0.98)', 'border:1px solid rgba(167,139,250,0.4)',
      'color:#e2e8f0', 'font:13px/1.5 -apple-system,"PingFang SC","Microsoft YaHei",sans-serif',
      'box-shadow:0 16px 48px rgba(0,0,0,0.6)'
    ].join(';');
    var form = buildLoginForm({
      cancelable: true,
      onCancel: closeLoginModal,
      onSuccess: function (res) {
        closeLoginModal();
        applySession(res, 'password');
      },
    });
    card.appendChild(form.el);
    overlay.appendChild(card);
    overlay.addEventListener('click', function (ev) { if (ev.target === overlay) closeLoginModal(); });
    (document.body || document.documentElement).appendChild(overlay);
    loginModal = overlay;
    setTimeout(form.focus, 30);
  }

  // ---------- 在线登录版门禁 ----------

  var gate = null;

  function removeGate() {
    if (gate && gate.parentNode) gate.parentNode.removeChild(gate);
    gate = null;
  }

  function renderGate() {
    if (gate || state.token) return;
    var overlay = document.createElement('div');
    overlay.style.cssText = [
      'position:fixed', 'inset:0', 'z-index:2147483002',
      'background:linear-gradient(160deg,#020617 0%,#0f172a 55%,#1e1b4b 100%)',
      'display:flex', 'align-items:center', 'justify-content:center', 'padding:20px',
      'font-family:-apple-system,"PingFang SC","Microsoft YaHei",sans-serif'
    ].join(';');

    var wrap = document.createElement('div');
    wrap.style.cssText = 'width:min(92vw,380px);text-align:center';

    var brand = document.createElement('div');
    brand.style.cssText = 'font-size:30px;font-weight:800;letter-spacing:.08em;color:#c4b5fd;margin-bottom:6px;text-shadow:0 0 32px rgba(167,139,250,0.45)';
    brand.textContent = '心智工坊';
    var sub = document.createElement('div');
    sub.style.cssText = 'color:#94a3b8;font-size:12px;margin-bottom:6px;letter-spacing:.04em';
    sub.textContent = '80C51 实板接线与仿真实验室 · 与心智育才同一套账号';
    var points = document.createElement('div');
    points.style.cssText = 'display:inline-block;color:#fde68a;font-size:12px;margin-bottom:20px;padding:5px 12px;border-radius:999px;border:1px solid rgba(253,230,138,0.3);background:rgba(253,230,138,0.07)';
    points.textContent = '登录后实操时长计入积分与学时，教师端记录学习状态';

    var card = document.createElement('div');
    card.style.cssText = [
      'border-radius:16px', 'padding:22px 20px 18px', 'text-align:left',
      'background:rgba(13,17,23,0.92)', 'border:1px solid rgba(167,139,250,0.4)',
      'color:#e2e8f0', 'font-size:13px', 'box-shadow:0 16px 48px rgba(0,0,0,0.6)'
    ].join(';');
    var form = buildLoginForm({
      offlineLink: true,
      hintText: '学号 / 用户名 + 密码（找老师领取的账号）',
      onSuccess: function (res) {
        removeGate();
        applySession(res, 'password');
      },
      onOffline: function () {
        removeGate();
      },
    });
    card.appendChild(form.el);

    var foot = document.createElement('div');
    foot.style.cssText = 'color:#475569;font-size:11px;margin-top:18px';
    foot.textContent = '没有账号或忘记密码？找任课老师重置';

    wrap.appendChild(brand);
    wrap.appendChild(sub);
    wrap.appendChild(points);
    wrap.appendChild(card);
    wrap.appendChild(foot);
    overlay.appendChild(wrap);
    (document.body || document.documentElement).appendChild(overlay);
    gate = overlay;
    setTimeout(form.focus, 30);
  }

  // 门禁决策：API 可达 → 强制登录；不可达（离线 U盘/断网）→ 降级开放
  function probeAndGate() {
    var done = false;
    var timer = setTimeout(function () {
      if (done) return;
      done = true;
      // 超时按离线处理，不挡路
    }, 4000);
    try {
      fetch(EDU_API + '/api/workshop/me', { method: 'GET', cache: 'no-store' })
        .then(function () {
          if (done) return;
          done = true;
          clearTimeout(timer);
          renderGate();
        })
        .catch(function () {
          if (done) return;
          done = true;
          clearTimeout(timer);
          // 网络错误 = 离线场景，开放使用
        });
    } catch (e) { /* 离线开放 */ }
  }

  function renderLoginEntry() {
    if (loginEntry || state.token) return;
    var btn = document.createElement('button');
    btn.textContent = '登录 · 心智工坊';
    btn.style.cssText = [
      'position:fixed', 'right:14px', 'bottom:14px', 'z-index:2147483000',
      'padding:8px 14px', 'border-radius:12px', 'cursor:pointer', 'font-size:12px',
      'border:1px solid rgba(167,139,250,0.45)', 'background:rgba(13,17,23,0.92)',
      'color:#c4b5fd', 'box-shadow:0 8px 28px rgba(0,0,0,0.45)', 'backdrop-filter:blur(8px)',
      'font-family:-apple-system,"PingFang SC","Microsoft YaHei",sans-serif'
    ].join(';');
    btn.title = '用心智育才账号登录，实操积分同步累计';
    btn.addEventListener('click', openLoginModal);
    (document.body || document.documentElement).appendChild(btn);
    loginEntry = btn;
  }

  // ---------- 事件采集 ----------

  function collectExperiments() {
    // 宿主页面实验按钮：.lab-btn[data-id]（桌面）/向后兼容选择器
    document.addEventListener('click', function (ev) {
      var t = ev.target && ev.target.closest ? ev.target.closest('.lab-btn[data-id], [data-lab-id]') : null;
      if (!t) return;
      var id = t.getAttribute('data-id') || t.getAttribute('data-lab-id');
      var title = (t.querySelector && t.querySelector('.lt') ? t.querySelector('.lt').textContent : '') || id;
      track('experiment_open', 'experiment', id, { metadata: { title: String(title).slice(0, 80) } });
    }, true);

    // 引导讲解完整播放完成 → 实验完成事件（平台侧写入 UserExperiment，
    // 是教师端完成分布/成就/门禁的唯一成效数据来源）。
    document.addEventListener('xw:guide-complete', function (ev) {
      var d = (ev && ev.detail) || {};
      if (!d.guideId) return;
      track('experiment_complete', 'experiment', d.guideId, {
        duration: typeof d.wallSec === 'number' ? d.wallSec : undefined,
        progress: 100,
        metadata: {
          title: String(d.title || '').slice(0, 80),
          totalSec: d.totalSec,
          wallSec: d.wallSec,
        },
      });
    });
  }

  var lastInteraction = 0;
  ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(function (type) {
    document.addEventListener(type, function () { lastInteraction = Date.now(); }, { passive: true, capture: true });
  });

  function heartbeat() {
    if (!state.token || !state.sessionStart) return;
    // 防挂机刷分：页面不可见，或超过 5 分钟没有任何交互，不计学习时长。
    if (document.visibilityState !== 'visible') return;
    if (lastInteraction && Date.now() - lastInteraction > 5 * 60 * 1000) return;
    if (!lastInteraction) {
      // 尚未交互过的会话：只给首次心跳一个机会，之后必须有过交互。
      if (state.heartbeatCount > 0) return;
    }
    state.heartbeatCount += 1;
    // 心跳按增量计：每次固定上报 HEARTBEAT_MS/1000 秒，服务端统一累加进学习时长积分。
    track('heartbeat', 'session', null, { duration: Math.round(HEARTBEAT_MS / 1000), metadata: { page: location.pathname } });
  }

  // ---------- 启动 ----------

  function stripLaunchParam() {
    try {
      var url = new URL(location.href);
      if (url.searchParams.has('t')) {
        url.searchParams.delete('t');
        history.replaceState(history.state, '', url.pathname + (url.search || '') + url.hash);
      }
    } catch (e) { /* ignore */ }
  }

  function boot() {
    var launchToken = params.get('t');
    if (launchToken) {
      stripLaunchParam();
      api('/api/workshop/session', { method: 'POST', body: JSON.stringify({ token: launchToken }) })
        .then(function (res) {
          if (res && res.token && res.profile) {
            applySession(res, 'launch');
          } else {
            probeAndGate();
          }
        })
        .catch(function () { probeAndGate(); });
      return;
    }

    var saved = load();
    if (!saved) { probeAndGate(); return; }
    state.token = saved.token;
    state.profile = saved.profile;
    state.sessionStart = Date.now();

    // 校验会话是否仍有效；失效则清掉徽标
    api('/api/workshop/me?token=' + encodeURIComponent(state.token))
      .then(function (res) {
        if (res && res.profile) {
          state.profile = res.profile;
          store();
          ensureBadge();
          track('session_start', 'session', null, { metadata: { via: 'resume' } });
        } else {
          state.token = null; state.profile = null; store();
          probeAndGate();
        }
      })
      .catch(function () {
        // 网络异常时仍展示徽标并尝试上报（离线 U 盘场景无所谓）
        ensureBadge();
      });
  }

  function start() {
    try {
      boot();
      collectExperiments();
      setInterval(function () { flush(false); }, FLUSH_MS);
      setInterval(heartbeat, HEARTBEAT_MS);
      window.addEventListener('pagehide', function () { flush(true); });
      document.addEventListener('visibilitychange', function () {
        if (document.visibilityState === 'hidden') flush(true);
      });
    } catch (e) { /* never break host page */ }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
