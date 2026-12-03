(function (global) {
  'use strict';

  var lastSentAt = Object.create(null);

  function clamp(v, lo, hi) {
    var n = Number(v);
    if (!Number.isFinite(n)) return lo;
    return Math.min(hi, Math.max(lo, n));
  }

  /**
   * §5.5 统一百分制计分：
   * score = 基础分(60) × 正确率 + 速度加成(0..20) + 连击/无错加成(0..20)，封顶 100
   */
  function calcScore(opts) {
    var o = opts || {};
    var accuracy = clamp(o.accuracy == null ? 1 : o.accuracy, 0, 1);
    var elapsed = Math.max(0, Number(o.elapsedSec) || 0);
    var parSec = Math.max(10, Number(o.parSec) || 90);
    var speedBonus = 0;
    if (accuracy >= 0.5) {
      if (elapsed <= parSec) {
        speedBonus = 20;
      } else {
        speedBonus = Math.max(0, Math.round(20 * (1 - (elapsed - parSec) / (parSec * 1.5))));
      }
    }
    var bonus = 0;
    if (typeof o.streakRatio === 'number') {
      bonus = Math.round(20 * clamp(o.streakRatio, 0, 1));
    } else {
      var mistakes = Math.max(0, Number(o.mistakes) || 0);
      bonus = Math.max(0, 20 - mistakes * 5);
    }
    return Math.min(100, Math.round(60 * accuracy + speedBonus + bonus));
  }

  /**
   * §5.5 统一星级阈值：≥90 三星、≥75 两星、≥60 一星、<60 不给星
   */
  function calcStars(score) {
    var s = Number(score) || 0;
    if (s >= 90) return 3;
    if (s >= 75) return 2;
    if (s >= 60) return 1;
    return 0;
  }

  function showToast(text) {
    if (typeof document === 'undefined' || !document.body) return;
    var id = 'edu-game-bridge-toast';
    var old = document.getElementById(id);
    if (old && old.parentNode) old.parentNode.removeChild(old);
    var el = document.createElement('div');
    el.id = id;
    el.textContent = text;
    el.style.cssText = [
      'position:fixed',
      'right:16px',
      'bottom:58px',
      'z-index:9999',
      'padding:8px 14px',
      'border-radius:10px',
      'background:rgba(15,27,48,0.95)',
      'border:1px solid rgba(56,189,248,0.45)',
      'color:#e2e8f0',
      'font-size:12px',
      'font-weight:700',
      'font-family:"PingFang SC","Microsoft YaHei",sans-serif',
      'box-shadow:0 10px 28px rgba(0,0,0,0.45)',
      'pointer-events:none',
      'opacity:0',
      'transform:translateY(6px)',
      'transition:opacity .2s ease, transform .2s ease'
    ].join(';');
    document.body.appendChild(el);
    requestAnimationFrame(function () {
      el.style.opacity = '1';
      el.style.transform = 'translateY(0)';
    });
    setTimeout(function () {
      el.style.opacity = '0';
      el.style.transform = 'translateY(6px)';
      setTimeout(function () {
        if (el.parentNode) el.parentNode.removeChild(el);
      }, 240);
    }, 3200);
  }

  function reportAttempt(opts) {
    var o = opts || {};
    var slug = String(o.slug || '').trim();
    if (!slug) return Promise.resolve({ ok: false, skipped: true });
    if (typeof location === 'undefined' || !/^https?:$/.test(location.protocol)) {
      return Promise.resolve({ ok: false, offline: true });
    }

    var now = Date.now();
    var dedupeKey = slug + ':' + (o.level != null ? o.level : 1);
    if (lastSentAt[dedupeKey] && now - lastSentAt[dedupeKey] < 2000) {
      return Promise.resolve({ ok: false, deduped: true });
    }
    lastSentAt[dedupeKey] = now;

    var score = Math.round(clamp(o.score, 0, 100));
    var stars = o.stars == null ? calcStars(score) : Math.round(clamp(o.stars, 0, 3));
    var durationSec = Math.max(0, Math.round(Number(o.durationSec) || 0));
    var minPlausible = Math.max(1, Number(o.minPlausibleSec) || 3);
    var totalCount = Math.max(1, Math.round(Number(o.totalCount) || 1));
    var correctCount = Math.round(clamp(o.correctCount == null ? totalCount : o.correctCount, 0, totalCount));
    var flaggedFast = score >= 95 && durationSec < minPlausible;

    var detail = Object.assign({}, o.detail || {}, {
      stars: stars,
      level: o.level != null ? o.level : 1,
      totalLevels: o.totalLevels != null ? o.totalLevels : 1,
      flaggedFast: flaggedFast
    });

    return fetch('/api/quiz/static-attempt', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        quizId: 'game:' + slug,
        quizVersion: o.version || 'v1',
        score: score,
        totalQuestions: totalCount,
        correctAnswers: correctCount,
        timeSpentSec: durationSec,
        duration: durationSec,
        payload: detail,
        detail: detail
      })
    })
      .then(function (r) {
        if (r && r.ok) {
          var starTxt = stars > 0 ? (' ' + '★'.repeat(stars)) : '';
          showToast('✓ 已同步平台成绩 · ' + score + ' 分' + starTxt);
          try {
            if (global.parent && global.parent !== global && location.origin && location.origin !== 'null') {
              global.parent.postMessage(
                { type: 'edu-game:attempt', slug: slug, score: score, stars: stars },
                location.origin
              );
            }
          } catch (e) {
            // ignore cross-origin or detached iframe errors
          }
          return { ok: true, score: score, stars: stars };
        }
        return { ok: false, status: r ? r.status : 0 };
      })
      .catch(function () {
        return { ok: false };
      });
  }

  global.EduGameBridge = {
    calcScore: calcScore,
    calcStars: calcStars,
    reportAttempt: reportAttempt
  };
})(typeof window !== 'undefined' ? window : globalThis);
