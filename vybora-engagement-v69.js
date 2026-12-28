/* ==========================================================================
 * VYBORA — V69: Unified Comment Reactions, Real Timestamps & Real Engagement
 * --------------------------------------------------------------------------
 * Additive module installed before the inline app script. It preserves every
 * existing feature, provides a single comment-reaction picker for touch, mouse
 * and keyboard in RTL/LTR, real created_at timestamps with relative refresh,
 * real DB-backed engagement summaries (never literal "تراه" or fake views),
 * and the localized comment-composer placeholder.
 * ========================================================================== */
(() => {
  'use strict';
  if (window.__VYBORA_ENGAGEMENT_V69__) return;
  window.__VYBORA_ENGAGEMENT_V69__ = true;

  const SUPABASE_URL = 'https://' + 'wruceyzbwfntqzguskgb' + '.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_ikg_nMcRJU1QgG0PwvZqnw_Tmg8aUdT';
  const KEYS = ['like', 'love', 'haha', 'wow', 'sad', 'angry'];
  const EMOJI = { like: '👍', love: '❤️', haha: '😂', wow: '😮', sad: '😢', angry: '😡' };
  const LABEL = {
    like:   ['إعجاب', 'Like',  'J’aime', 'Beğen'],
    love:   ['أحببته', 'Love',  'J’adore', 'Harika'],
    haha:   ['أضحكني', 'Haha',  'Haha',    'Haha'],
    wow:    ['أدهشني', 'Wow',   'Wouah',   'İnanılmaz'],
    sad:    ['أحزنني', 'Sad',   'Triste',  'Üzgün'],
    angry:  ['أغضبني', 'Angry', 'Grrr',    'Kızgın']
  };

  const BR = () => window.VYBORA_BRIDGE || null;
  const st = () => BR()?.state || window.state || {};
  const uid = () => st().user?.id || st().session?.user?.id || null;
  const lang = () => String(st().lang || document.documentElement.lang || 'ar').slice(0, 2).toLowerCase();
  const esc = v => (BR()?.safe)
    ? BR().safe(v)
    : String(v == null ? '' : v).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const toast = m => { try { (BR()?.toast || window.toast)?.(m); } catch {} };
  const T = (ar, en, fr, tr) => {
    const l = lang();
    return l === 'ar' ? ar : l === 'fr' ? (fr || en) : l === 'tr' ? (tr || en) : en;
  };

  function api(path, opts) {
    if (BR() && typeof BR().api === 'function') return BR().api(path, opts);
    if (typeof window.api === 'function') return window.api(path, opts);
    const token = st().session?.access_token || SUPABASE_KEY;
    const headers = { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json', ...((opts && opts.headers) || {}) };
    return fetch(SUPABASE_URL + path, { ...(opts || {}), headers }).then(async r => {
      const txt = await r.text();
      let d = null;
      try { d = txt ? JSON.parse(txt) : null; } catch { d = txt; }
      if (!r.ok) {
        const err = new Error((d && (d.message || d.msg || d.error)) || ('HTTP ' + r.status));
        err.status = r.status;
        throw err;
      }
      return d;
    });
  }

  /* ------------------------------------------------------------ Time engine */
  const LOCALE = { ar: 'ar', en: 'en-US', fr: 'fr-FR', tr: 'tr-TR' };
  const Time = {
    format(iso, opts = {}) {
      if (!iso) return '';
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return '';
      const l = lang();
      const locale = LOCALE[l] || LOCALE.en;
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || undefined;
      const diffSec = Math.floor((Date.now() - d.getTime()) / 1000);
      const absOpts = { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', ...(tz ? { timeZone: tz } : {}) };
      const absolute = new Intl.DateTimeFormat(locale, absOpts).format(d);
      const title = new Intl.DateTimeFormat(locale, { ...absOpts, timeZoneName: 'short' }).format(d);
      if (opts.titleEl) opts.titleEl.title = title;
      if (diffSec < -60) return absolute;
      if (diffSec < 60) return T('الآن', 'just now', 'à l’instant', 'şimdi');
      if (diffSec < 3600) {
        const n = Math.floor(diffSec / 60);
        return T(`قبل ${n} دقيقة`, `${n} min ago`, `il y a ${n} min`, `${n} dk önce`);
      }
      if (diffSec < 86400) {
        const n = Math.floor(diffSec / 3600);
        return T(`قبل ${n} ساعة`, `${n} hr ago`, `il y a ${n} h`, `${n} sa önce`);
      }
      if (diffSec < 172800) return T('أمس', 'Yesterday', 'Hier', 'Dün');
      if (diffSec < 604800) {
        const n = Math.floor(diffSec / 86400);
        return T(`قبل ${n} أيام`, `${n} days ago`, `il y a ${n} j`, `${n} gün önce`);
      }
      return absolute;
    },
    refreshAll() {
      document.querySelectorAll('[data-vy-time]').forEach(el => {
        const iso = el.dataset.vyTime || el.getAttribute('datetime') || '';
        if (!iso) return;
        const d = new Date(iso);
        if (Number.isNaN(d.getTime())) return;
        const locale = LOCALE[lang()] || LOCALE.en;
        const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || undefined;
        const title = new Intl.DateTimeFormat(locale, {
          year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
          ...(tz ? { timeZone: tz } : {}), timeZoneName: 'short'
        }).format(d);
        if (el.title !== title) el.title = title;
        const txt = Time.format(iso);
        if (txt && el.textContent !== txt) el.textContent = txt;
      });
    }
  };

  if (!window.__VY_V69_TIME_TIMER__) {
    window.__VY_V69_TIME_TIMER__ = true;
    setInterval(Time.refreshAll, 60000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) Time.refreshAll(); });
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', Time.refreshAll, { once: true });
    else Time.refreshAll();
  }

  /* ------------------------------------------------------ Reaction engine */
  const rowsByComment = new Map();
  let pickerEl = null;
  let pickerTrigger = null;
  let longPressTimer = null;
  let longPressFiredUntil = 0;

  function icon(type, size = 'sm') {
    const k = KEYS.includes(type) ? type : 'like';
    if (window.VYBORA_REACTIONS?.renderIcon) {
      try { return window.VYBORA_REACTIONS.renderIcon(k, size); } catch {}
    }
    return `<span>${EMOJI[k]}</span>`;
  }

  function labelOf(type) {
    const idx = lang() === 'ar' ? 0 : lang() === 'fr' ? 2 : lang() === 'tr' ? 3 : 1;
    return (LABEL[type] || LABEL.like)[idx] || LABEL.like[1];
  }

  function closePicker() {
    if (pickerTrigger?.isConnected) pickerTrigger.setAttribute('aria-expanded', 'false');
    document.querySelectorAll('.vy-creact-pop, .vy-v69-picker, .vy-cm-react-pop').forEach(el => el.remove());
    pickerEl = null;
    pickerTrigger = null;
  }

  function openPicker(trigger, onPick) {
    if (!trigger || !trigger.isConnected) return;
    closePicker();
    pickerTrigger = trigger;
    trigger.setAttribute('aria-expanded', 'true');

    const picker = document.createElement('div');
    picker.id = 'vyV69ReactPicker';
    picker.className = 'vy-creact-pop vy-v69-picker';
    picker.setAttribute('role', 'menu');
    picker.setAttribute('aria-label', T('اختر تفاعلاً', 'Choose a reaction', 'Choisir une réaction', 'Tepki seçin'));
    picker.dir = document.documentElement.dir === 'rtl' ? 'rtl' : 'ltr';
    picker.innerHTML = KEYS.map(k => `
      <button type="button" role="menuitem" data-vy-react="${k}"
        title="${esc(labelOf(k))}" aria-label="${esc(labelOf(k))}">${icon(k, 'lg')} <span>${esc(labelOf(k))}</span></button>
    `).join('');
    document.body.appendChild(picker);
    pickerEl = picker;

    const r = trigger.getBoundingClientRect();
    const w = picker.offsetWidth || 236;
    const h = picker.offsetHeight || 48;
    const left = Math.max(8, Math.min(r.left + r.width / 2 - w / 2, window.innerWidth - w - 8));
    const top = r.top > h + 16 ? r.top - h - 8 : Math.min(r.bottom + 8, window.innerHeight - h - 8);
    picker.style.left = left + 'px';
    picker.style.top = top + 'px';

    const btns = [...picker.querySelectorAll('[data-vy-react]')];
    btns.forEach(b => {
      b.addEventListener('click', e => {
        e.stopPropagation();
        const type = b.dataset.vyReact;
        closePicker();
        try { trigger.focus({ preventScroll: true }); } catch {}
        onPick?.(type);
      });
    });
    picker.addEventListener('keydown', e => {
      const i = btns.indexOf(document.activeElement);
      const rtl = picker.dir === 'rtl';
      if (e.key === 'Escape') {
        e.preventDefault(); e.stopPropagation(); closePicker();
        try { trigger.focus({ preventScroll: true }); } catch {}
      } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        const dir = (e.key === 'ArrowRight') ? (rtl ? -1 : 1) : (rtl ? 1 : -1);
        btns[(i < 0 ? 0 : (i + dir + btns.length) % btns.length)]?.focus();
      } else if (e.key === 'Home') {
        e.preventDefault(); btns[0]?.focus();
      } else if (e.key === 'End') {
        e.preventDefault(); btns[btns.length - 1]?.focus();
      }
    });
    btns[Math.max(0, KEYS.indexOf(trigger.dataset.current || 'like'))]?.focus({ preventScroll: true });
  }

  function resolveTrigger(el) {
    if (!el || el.closest?.('#vyV69ReactPicker, .vy-creact-pop, .vy-cm-react-pop')) return null;
    const t = el.closest?.('[data-react-trigger], .vy-cm-react-trigger');
    return t || null;
  }

  // The Facebook-style "لايك" action button (data-vy-like-action).
  function isLikeActionTrigger(el) {
    if (!el) return false;
    return !!(el.dataset.vyLikeAction || (el.hasAttribute && el.hasAttribute('data-vy-like-action')));
  }

  function triggerPicker(trigger) {
    const cid = trigger.dataset.cid || trigger.closest('[data-cid]')?.dataset.cid;
    if (!cid) return;
    if (pickerEl && pickerTrigger === trigger) { closePicker(); return; }
    openPicker(trigger, chosen => {
      const card = trigger.closest('.post, .vy-v55-sheet.post') || trigger.closest('.comment')?.closest('.post');
      toggle(trigger, { chosenType: chosen, card });
    });
  }

  function bindGlobalInput() {
    if (window.__VY_V69_INPUT_BOUND__) return;
    window.__VY_V69_INPUT_BOUND__ = true;

    let startX = 0;
    let startY = 0;
    const clearPress = () => { clearTimeout(longPressTimer); longPressTimer = null; };
    const startPress = (trigger, x, y) => {
      clearPress();
      startX = x || 0;
      startY = y || 0;
      longPressFiredUntil = 0;
      longPressTimer = setTimeout(() => {
        longPressFiredUntil = Date.now() + 700;
        triggerPicker(trigger);
      }, 350);
    };

    document.addEventListener('touchstart', e => {
      const t = resolveTrigger(e.target);
      const pt = e.touches && e.touches[0];
      if (t) startPress(t, pt?.clientX, pt?.clientY);
    }, { passive: true });
    document.addEventListener('touchmove', e => {
      if (!longPressTimer) return;
      const pt = e.touches && e.touches[0];
      if (!pt) { clearPress(); return; }
      if (Math.abs(pt.clientX - startX) > 10 || Math.abs(pt.clientY - startY) > 10) clearPress();
    }, { passive: true });
    ['touchend', 'touchcancel'].forEach(ev =>
      document.addEventListener(ev, clearPress, { passive: true })
    );

    document.addEventListener('mousedown', e => {
      const t = resolveTrigger(e.target);
      if (!t) return;
      if (e.button === 2) return;
      startPress(t, e.clientX, e.clientY);
    });
    ['mouseup', 'mouseleave'].forEach(ev => document.addEventListener(ev, clearPress, { passive: true }));

    // Desktop hover: reveal 6-reaction picker above the Like action
    let hoverOpenTimer = null;
    let hoverCloseTimer = null;
    document.addEventListener('mouseover', e => {
      if (e.target.closest?.('#vyV69ReactPicker')) { clearTimeout(hoverCloseTimer); return; }
      const t = resolveTrigger(e.target);
      if (!t || !isLikeActionTrigger(t)) return;
      clearTimeout(hoverCloseTimer);
      if (pickerEl && pickerTrigger === t) return;
      clearTimeout(hoverOpenTimer);
      hoverOpenTimer = setTimeout(() => {
        if (t.isConnected) triggerPicker(t);
      }, 320);
    });
    document.addEventListener('mouseout', e => {
      const fromPicker = e.target.closest?.('#vyV69ReactPicker');
      const fromTrig = resolveTrigger(e.target);
      if (!fromPicker && !fromTrig) return;
      clearTimeout(hoverOpenTimer);
      clearTimeout(hoverCloseTimer);
      hoverCloseTimer = setTimeout(() => {
        const hovered = document.querySelector('#vyV69ReactPicker:hover, [data-vy-like-action]:hover');
        if (!hovered && pickerEl) closePicker();
      }, 260);
    });

    document.addEventListener('contextmenu', e => {
      const t = resolveTrigger(e.target);
      if (!t) return;
      e.preventDefault();
      e.stopPropagation();
      clearPress();
      longPressFiredUntil = Date.now() + 700;
      triggerPicker(t);
    });

    document.addEventListener('click', e => {
      const t = resolveTrigger(e.target);
      if (!t) {
        if (pickerEl && !e.target.closest?.('#vyV69ReactPicker')) closePicker();
        return;
      }
      e.stopPropagation();
      if (Date.now() < longPressFiredUntil) { e.preventDefault(); return; }
      if (isLikeActionTrigger(t)) {
        // Normal tap/click on the "لايك" action: toggle the default Like
        // (add 👍 if none, remove 👍 if already liked, switch to 👍 if the
        // user has a different reaction).
        try { toggle(t, { chosenType: 'like' }); } catch {}
        return;
      }
      triggerPicker(t);
    });

    document.addEventListener('keydown', e => {
      const t = resolveTrigger(e.target);
      if (!t) return;
      if (isLikeActionTrigger(t)) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          e.stopPropagation();
          try { toggle(t, { chosenType: 'like' }); } catch {}
        } else if (e.key === 'ArrowDown') {
          e.preventDefault();
          e.stopPropagation();
          triggerPicker(t);
        }
        return;
      }
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
        e.preventDefault();
        e.stopPropagation();
        triggerPicker(t);
      }
    });

    ['scroll', 'resize'].forEach(ev =>
      document.addEventListener(ev, () => { if (pickerEl) closePicker(); }, { passive: true, capture: true })
    );
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && pickerEl) closePicker(); });
  }

  function paint(cid) {
    const rows = rowsByComment.get(String(cid)) || [];
    const me = uid();
    const byType = new Map();
    let mine = '';
    rows.forEach(r => {
      const k = KEYS.includes(String(r.reaction_type || '').toLowerCase())
        ? String(r.reaction_type).toLowerCase() : 'like';
      byType.set(k, (byType.get(k) || 0) + 1);
      if (me && String(r.user_id) === String(me)) mine = k;
    });
    const total = rows.length;
    const topTypes = [...byType.entries()].sort((a, z) => z[1] - a[1]).slice(0, 3).map(x => x[0]);
    const icoHtml = topTypes.length ? topTypes.map(k => icon(k, 'sm')).join('') : icon('like', 'sm');

    document.querySelectorAll(`[data-cid="${CSS.escape(String(cid))}"]`).forEach(el => {
      const isTrigger = !!(el.dataset.reactTrigger || el.classList.contains('vy-cm-react-trigger'));
      el.dataset.current = mine || '';
      el.classList.toggle('active', !!mine);
      if (isTrigger) {
        // Facebook-style like action: the visible label is always "لايك"
        // and no emoji is displayed next to it. Only the color (the active
        // class) changes when the current user has reacted.
        const label = el.querySelector('.vy-creact-label');
        if (el.dataset.vyLikeAction || el.hasAttribute('data-vy-like-action')) {
          if (label) label.textContent = 'لايك';
          el.setAttribute('aria-label', 'لايك');
        } else {
          if (label) label.textContent = mine ? labelOf(mine) : T('تفاعل', 'React', 'Réagir', 'Tepki ver');
          el.setAttribute('aria-label', mine
            ? T(`تفاعلك: ${labelOf(mine)} · تغيير التفاعل`, `Reacted: ${labelOf(mine)} · Change reaction`, `Réaction : ${labelOf(mine)} · Modifier`, `Tepkiniz: ${labelOf(mine)}`)
            : T('تفاعل', 'React', 'Réagir', 'Tepki ver'));
        }
      } else {
        const n = el.querySelector('.vy-creact-n');
        if (n) n.textContent = String(total);
        el.dataset.hasCount = total > 0 ? '1' : '0';
        const ico = el.querySelector('.vy-creact-ico');
        if (ico) ico.innerHTML = icoHtml;
      }
    });
  }

  async function fetchRows(cids) {
    const clean = [...new Set((cids || []).map(v => String(v || '').trim()).filter(Boolean))];
    if (!clean.length) return [];
    const q = clean.map(encodeURIComponent).join(',');
    const rows = await api(`/rest/v1/comment_reactions?comment_id=in.(${q})&select=comment_id,user_id,reaction_type`)
      .catch(() => api(`/rest/v1/comment_reactions?comment_id=in.(${q})&select=comment_id,user_id`));
    clean.forEach(c => rowsByComment.delete(c));
    (rows || []).forEach(r => {
      const k = String(r.comment_id);
      if (!rowsByComment.has(k)) rowsByComment.set(k, []);
      rowsByComment.get(k).push(r);
    });
    clean.forEach(paint);
    return rows || [];
  }

  async function sync(list, ids) {
    const target = list || document;
    const clean = [...new Set((ids || [...target.querySelectorAll('[data-cid]')].map(el => el.dataset.cid))
      .map(v => String(v || '').trim()).filter(Boolean))];
    if (!clean.length) return;
    await fetchRows(clean);
    Engagement.refreshVisible();
  }

  async function toggle(btn, opts = {}) {
    if (!btn || btn.dataset.busy) return false;
    const rawCid = btn.dataset.cid || btn.closest('[data-cid]')?.dataset.cid;
    const me = uid();
    if (!rawCid || !me) { toast(T('يرجى تسجيل الدخول أولاً', 'Please sign in first', 'Connectez-vous d’abord', 'Önce giriş yapın')); return false; }
    const cid = String(rawCid);
    const cidNum = /^\d+$/.test(cid) ? Number(cid) : cid;
    const chosenType = opts.chosenType && KEYS.includes(opts.chosenType) ? opts.chosenType : '';
    btn.dataset.busy = '1';
    try {
      if (!rowsByComment.has(cid)) await fetchRows([cid]);
      const before = (rowsByComment.get(cid) || []).map(r => ({ ...r }));
      const mineRow = before.find(r => String(r.user_id) === String(me));
      const curType = mineRow ? String(mineRow.reaction_type || 'like').toLowerCase() : '';
      const remove = (!chosenType && !!curType) || (chosenType && curType === chosenType);
      const update = chosenType && curType && curType !== chosenType;
      const insert = chosenType && !curType;
      const nextType = update || insert ? chosenType : '';

      // Optimistic UI update (rolled back automatically on any DB error)
      const optimistic = before.filter(r => String(r.user_id) !== String(me));
      if (nextType) optimistic.push({ comment_id: cidNum, user_id: me, reaction_type: nextType });
      rowsByComment.set(cid, optimistic);
      paint(cid);

      if (remove && mineRow) {
        await api(`/rest/v1/comment_reactions?comment_id=eq.${encodeURIComponent(cid)}&user_id=eq.${encodeURIComponent(me)}`,
          { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
        try { window.vySnd?.('toggle_off'); } catch {}
      } else if (update && mineRow) {
        await api(`/rest/v1/comment_reactions?comment_id=eq.${encodeURIComponent(cid)}&user_id=eq.${encodeURIComponent(me)}`,
          { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ reaction_type: chosenType }) });
        try { window.VYBORA_REACTIONS?.burst(btn, chosenType); window.vySnd?.('reaction'); } catch {}
      } else if (insert) {
        await api('/rest/v1/comment_reactions',
          { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
            body: JSON.stringify({ comment_id: cidNum, user_id: me, reaction_type: chosenType }) });
        try { window.VYBORA_REACTIONS?.burst(btn, chosenType); window.vySnd?.('reaction'); } catch {}
      }
      // Re-read the real database state for this comment and repaint.
      await fetchRows([cid]).catch(() => {});
      // Keep the unified reactors list (if open) in sync.
      if (typeof window.VYBORA_REACTORS_LIST?.refreshTarget === 'function') {
        try { window.VYBORA_REACTORS_LIST.refreshTarget(cid); } catch {}
      }
      Engagement.invalidate();
      Engagement.refreshVisible();
      return true;
    } catch (e) {
      rowsByComment.set(cid, (rowsByComment.get(cid) || []).filter(r => String(r.user_id) !== String(uid())));
      // Restore exact pre-request snapshot before repainting
      await fetchRows([cid]).catch(() => { rowsByComment.set(cid, []); paint(cid); });
      const msg = String(e?.message || e || '');
      if (e?.status === 401 || /jwt|authorization|authenticated/i.test(msg)) {
        toast(T('يرجى تسجيل الدخول لتفاعل التعليقات', 'Please sign in to react to comments', 'Connectez-vous pour réagir aux commentaires', 'Yorumlara tepki vermek için giriş yapın'));
      } else if (/permission denied|42501/i.test(msg)) {
        toast(T('تعذّر التفاعل: شغّل ملف VYBORA-PART3-REPAIR-STAGE-IS-SELF-AND-COMMENT-REACTIONS.sql في Supabase',
          'Comment reactions need SQL migration: run VYBORA-PART3-REPAIR-STAGE-IS-SELF-AND-COMMENT-REACTIONS.sql in Supabase',
          'Réactions indisponibles : exécutez la migration SQL comment_reactions',
          'Yorum tepkileri için SQL migrationı gerekli'));
      } else {
        toast(msg);
      }
      return false;
    } finally {
      delete btn.dataset.busy;
    }
  }

  /* --------------------------------------------------- Engagement summary */
  const Engagement = {
    cache: new Map(),
    viewsAvailable: null,
    viewedPosts: new Set(),
    viewObserver: null,

    invalidate(postId) {
      if (postId) this.cache.delete(String(postId));
      else this.cache.clear();
    },

    fmt(n) {
      return new Intl.NumberFormat(LOCALE[lang()] || LOCALE.en).format(n);
    },

    async fetchFor(postIds) {
      const clean = [...new Set(postIds.map(String).filter(Boolean))];
      if (!clean.length) return;
      const q = clean.map(encodeURIComponent).join(',');
      const [likeRows, commentRows] = await Promise.all([
        api(`/rest/v1/likes?post_id=in.(${q})&select=post_id,user_id,reaction_type,reaction`).catch(() => []),
        api(`/rest/v1/comments?post_id=in.(${q})&select=id,post_id`).catch(() => [])
      ]);
      const commentIds = (commentRows || []).map(r => r.id);
      const cq = commentIds.map(encodeURIComponent).join(',');
      const crRows = cq
        ? await api(`/rest/v1/comment_reactions?comment_id=in.(${cq})&select=comment_id,user_id,reaction_type`).catch(() => [])
        : [];
      let viewRows = null;
      if (this.viewsAvailable !== false) {
        try {
          viewRows = await api(`/rest/v1/post_views?post_id=in.(${q})&select=post_id`);
          this.viewsAvailable = true;
        } catch { this.viewsAvailable = false; }
      }
      const byPost = new Map();
      clean.forEach(id => byPost.set(id, { likes: [], comments: [], commentReactions: [], views: 0 }));
      (likeRows || []).forEach(r => byPost.get(String(r.post_id))?.likes.push(r));
      (commentRows || []).forEach(r => byPost.get(String(r.post_id))?.comments.push(r));
      const commentToPost = new Map((commentRows || []).map(r => [String(r.id), String(r.post_id)]));
      (crRows || []).forEach(r => {
        const pid = commentToPost.get(String(r.comment_id));
        if (pid) byPost.get(pid)?.commentReactions.push(r);
      });
      (viewRows || []).forEach(r => { const e = byPost.get(String(r.post_id)); if (e) e.views++; });
      byPost.forEach((v, id) => this.cache.set(id, { ...v, hasViews: viewRows !== null }));
      clean.forEach(paintEngagement);
    },

    async refresh(postIds) {
      const ids = [...new Set((postIds || []).map(String).filter(Boolean))];
      if (!ids.length) return;
      const missing = ids.filter(id => !this.cache.has(id));
      if (missing.length) await this.fetchFor(missing);
      else ids.forEach(paintEngagement);
    },

    async refreshVisible() {
      const ids = [...new Set([...document.querySelectorAll('[data-engagement-post]')]
        .map(el => el.dataset.engagementPost).filter(Boolean))];
      if (ids.length) await this.refresh(ids);
    },

    async recordView(postId) {
      const id = String(postId || '');
      if (!id || !uid() || this.viewedPosts.has(id) || this.viewsAvailable === false) return;
      this.viewedPosts.add(id);
      try {
        await api('/rest/v1/rpc/vybora_record_post_view', {
          method: 'POST', body: JSON.stringify({ p_post_id: /^\d+$/.test(id) ? Number(id) : id })
        });
      } catch { return; }
      const viewsAvailable = this.viewsAvailable === true;
      if (viewsAvailable) {
        // Re-read real views from DB; never increment locally without a real row.
        this.invalidate(id);
        await this.fetchFor([id]);
      }
    },

    installObserver() {
      if (this.viewObserver) return;
      if (!('IntersectionObserver' in window)) return;
      this.viewObserver = new IntersectionObserver(entries => {
        entries.forEach(entry => {
          if (!entry.isIntersecting || entry.intersectionRatio < 0.55) return;
          const id = entry.target.dataset.post;
          if (id) this.recordView(id);
          this.viewObserver.unobserve(entry.target);
        });
      }, { threshold: [0.55] });
      const observe = () => {
        document.querySelectorAll('.card.post[data-post]').forEach(card => {
          if (!card.dataset.vyViewObserved) {
            card.dataset.vyViewObserved = '1';
            this.viewObserver.observe(card);
          }
        });
      };
      observe();
      new MutationObserver(observe).observe(document.body, { childList: true, subtree: true });
    }
  };

  function paintEngagement(postId) {
    const data = Engagement.cache.get(String(postId));
    if (!data) return;
    const me = uid();
    const totalReactions = data.likes.length + data.commentReactions.length;
    const myReacted = !!(me && data.likes.some(r => String(r.user_id) === String(me)));
    const reactsText = (myReacted && totalReactions > 1)
      ? T(`أنت و${Engagement.fmt(totalReactions - 1)} آخرون`, `You and ${Engagement.fmt(totalReactions - 1)} others`, `Vous et ${Engagement.fmt(totalReactions - 1)} autres`, `Siz ve ${Engagement.fmt(totalReactions - 1)} kişi`)
      : `${Engagement.fmt(totalReactions)} ${T('تفاعل', totalReactions === 1 ? 'reaction' : 'reactions', totalReactions === 1 ? 'réaction' : 'réactions', 'tepki')}`;
    const cmtText = `${Engagement.fmt(data.comments.length)} ${T('تعليق', data.comments.length === 1 ? 'comment' : 'comments', data.comments.length === 1 ? 'commentaire' : 'commentaires', 'yorum')}`;
    const viewsText = (data.hasViews && data.views > 0) ? `👁 ${Engagement.fmt(data.views)}` : '';

    document.querySelectorAll(`[data-engagement-post="${CSS.escape(String(postId))}"]`).forEach(box => {
      let reactEl = box.querySelector('[data-engagement="reactions"]');
      let cmtEl = box.querySelector('[data-engagement="comments"]');
      let viewEl = box.querySelector('[data-engagement="views"]');
      if (!reactEl) {
        box.innerHTML = `<button type="button" class="vy-eng-item vy-reaction-count vy-eng-reactions" data-engagement="reactions" data-post-id="${esc(String(postId))}"></button>`
          + `<button type="button" class="vy-eng-item vy-eng-comments" data-engagement="comments"></button>`
          + `<span class="vy-eng-item vy-eng-views" data-engagement="views"></span>`;
        reactEl = box.querySelector('[data-engagement="reactions"]');
        cmtEl = box.querySelector('[data-engagement="comments"]');
        viewEl = box.querySelector('[data-engagement="views"]');
        reactEl.onclick = () => {
          if (typeof window.vyShowReactors === 'function') window.vyShowReactors(String(postId));
        };
        cmtEl.onclick = () => {
          const card = box.closest('.post');
          card?.querySelector('.show-comments')?.click();
        };
      }
      if (reactEl) reactEl.textContent = reactsText;
      if (cmtEl) cmtEl.textContent = cmtText;
      if (viewEl) viewEl.textContent = viewsText;
      if (viewEl) viewEl.hidden = !viewsText;
    });

    // Reel counters (real likes / real comments instead of non-existent post columns)
    document.querySelectorAll(`.vy-v55-reel-slide[data-post="${CSS.escape(String(postId))}"]`).forEach(slide => {
      const l = slide.querySelector('.vy-v55-like small');
      const c = slide.querySelector('.vy-v55-cmt small');
      if (l) l.textContent = Engagement.fmt(data.likes.length);
      if (c) c.textContent = Engagement.fmt(data.comments.length);
    });
  }

  /* ----------------------------------------------- Comment placeholder */
  function commentPlaceholder() {
    const l = lang();
    if (l === 'ar') return 'اكتب تعليقاً...';
    if (l === 'fr') return 'Écrire un commentaire...';
    if (l === 'tr') return 'Yorum yaz...';
    return 'Write a comment...';
  }

  function applyCommentPlaceholders() {
    const ph = commentPlaceholder();
    document.querySelectorAll('.comment-input, #vyV55CmtInput, [data-vy-comment-input]').forEach(inp => {
      if (inp.dataset.i18nPlaceholder || inp.id === 'chatInput') return;
      if (inp.placeholder !== ph) inp.placeholder = ph;
    });
  }

  function injectStyles() {
    if (document.getElementById('vyV69Css')) return;
    const style = document.createElement('style');
    style.id = 'vyV69Css';
    style.textContent = `
      .vy-v69-picker{position:fixed!important;inset:auto!important;z-index:2147483450!important}
      .vy-creact.vy-cm-react-trigger{display:inline-flex!important;align-items:center;gap:5px;padding:3px 9px;border-radius:999px;
        background:rgba(var(--accent-rgb,139,92,246),.08);border:1px solid var(--line,rgba(168,85,247,.28));
        color:var(--muted,#b6aad6);font-size:11.5px;font-weight:700;cursor:pointer;touch-action:manipulation}
      .vy-creact.vy-cm-react-trigger.active{color:var(--accent,#a78bfa);border-color:var(--accent,#8b5cf6);
        background:rgba(var(--accent-rgb,139,92,246),.16)}
      .vy-creact.vy-cm-react-trigger .vy-creact-ico{display:none !important}
      .vy-creact.vy-cm-react-trigger:focus-visible,.vy-creact-pop button:focus-visible{outline:2px solid var(--accent,#8b5cf6);outline-offset:2px}
      .vy-creact.vy-cm-react-badge[data-has-count="0"]{display:none}
      .vy-cm-time{display:block;font-size:10.5px;color:var(--muted,#94a3b8);margin-top:4px;line-height:1.3}
      .vy-reply-actions{display:flex;align-items:center;flex-wrap:wrap;gap:6px;margin-top:7px}
      .vy-engagement-bar{display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:10px 2px;
        border-bottom:1px solid var(--line);color:var(--muted);font-size:12px}
      .vy-eng-item{background:transparent;border:0;padding:0;color:inherit;font:inherit;cursor:pointer}
      .vy-eng-item:hover{color:var(--accent)}
      .vy-eng-views{cursor:default}
    `;
    document.head.appendChild(style);
  }

  /* ------------------------------------------------------------ Install */
  function install() {
    injectStyles();
    bindGlobalInput();
    applyCommentPlaceholders();
    Engagement.installObserver();
    Engagement.refreshVisible();
    if (!window.__VY_V69_OBSERVER__) {
      window.__VY_V69_OBSERVER__ = true;
      new MutationObserver(muts => {
        applyCommentPlaceholders();
        if (muts.some(m => m.type === 'childList') && document.querySelector('[data-vy-time]:not([title])')) {
          Time.refreshAll();
        }
      }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['placeholder'] });
      document.addEventListener('vy:auth-ready', () => { applyCommentPlaceholders(); Engagement.invalidate(); Engagement.refreshVisible(); });
      document.addEventListener('vybora:engagement-changed', () => { Engagement.invalidate(); Engagement.refreshVisible(); });
    }
    if (!window.__VY_V69_GLOBALS__) {
      window.__VY_V69_GLOBALS__ = true;
      window.vyCommentReact = (btn, card, postId, chosenType) => toggle(btn, { chosenType, card, postId });
      window.vyOpenCommentReactPop = (btn) => {
        const cid = btn?.dataset?.cid || btn?.closest('[data-cid]')?.dataset?.cid;
        if (!cid) return;
        const card = btn?.closest('.post, .vy-v55-sheet.post');
        openPicker(btn, chosen => toggle(btn, { chosenType: chosen, card }));
      };
      window.vyLoadCommentReactions = (list, ids) => sync(list, ids);
    }
  }

  window.VYBORA_TIME = Time;
  window.VYBORA_COMMENT_REACTIONS = {
    KEYS, EMOJI, icon, labelOf, openPicker, closePicker, toggle, sync, paint,
    placeholder: commentPlaceholder, applyPlaceholders: applyCommentPlaceholders
  };
  window.VYBORA_ENGAGEMENT = Engagement;

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install, { once: true });
  else install();
})();
