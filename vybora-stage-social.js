/* VYBORA STAGE — Full Two-Way Social Network Integration
 * Connects Personal Accounts and Stages into one unified ecosystem:
 * - Unified Feed with All / People / Stages / Following filters
 * - Stage-attributed post cards in the main feed (never showing personal owner)
 * - Two-way likes, comments, replies, and notifications with Stage or Personal identity
 * - Stage <-> User discovery and mention/follow helpers
 */
(() => {
  'use strict';

  let BR = null;
  let feedFilter = 'all'; // 'all' | 'people' | 'stages' | 'following'
  const stageCache = new Map();
  const notifSentCache = new Set();

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const lang = () => BR?.state?.lang || document.documentElement.lang || 'en';
  const T = (ar, en, fr, tr) => {
    const l = String(lang()).slice(0, 2);
    if (l === 'ar') return ar;
    if (l === 'fr') return fr || en;
    if (l === 'tr') return tr || en;
    return en;
  };
  const uid = () => BR?.state?.user?.id || null;
  const api = (...a) => BR.api(...a);

  function activeStage() {
    try {
      return window.VYBORA_STAGE?.isActingAsStage?.() ? window.VYBORA_STAGE.getActive()?.stage || null : null;
    } catch { return null; }
  }

  /* ---------------- Stage Metadata Cache ---------------- */
  async function fetchStageMap(ids) {
    const uniq = [...new Set((ids || []).filter(Boolean).map(String))];
    const missing = uniq.filter(id => !stageCache.has(id));
    if (missing.length && BR?.api) {
      try {
        const q = missing.map(encodeURIComponent).join(',');
        const rows = await api(`/rest/v1/vy_stages?id=in.(${q})&select=id,name,handle,avatar_url,is_verified,stage_type,owner_user_id`);
        (rows || []).forEach(s => stageCache.set(String(s.id), s));
      } catch {}
    }
    const out = {};
    uniq.forEach(id => { if (stageCache.has(id)) out[id] = stageCache.get(id); });
    return out;
  }

  async function enrichPostsWithStages(rows) {
    if (!Array.isArray(rows) || !rows.length) return rows;
    const ids = rows.map(p => p.stage_id).filter(Boolean);
    if (!ids.length) return rows;
    const map = await fetchStageMap(ids);
    return rows.map(p => p.stage_id ? { ...p, _stage: map[String(p.stage_id)] || p._stage || null } : p);
  }

  async function enrichCommentsWithStages(rows) {
    if (!Array.isArray(rows) || !rows.length) return rows;
    const ids = rows.map(c => c.actor_stage_id).filter(Boolean);
    if (!ids.length) return rows;
    const map = await fetchStageMap(ids);
    return rows.map(c => c.actor_stage_id ? { ...c, _actorStage: map[String(c.actor_stage_id)] || null } : c);
  }

  /* ---------------- Two-Way Notifications ---------------- */
  async function sendTwoWayNotification({ recipientId, type, message, stageId = null, actorStage = null, postId = null }) {
    const meId = uid();
    if (!meId || !recipientId || String(recipientId) === String(meId)) return;
    const dedupeKey = `${meId}:${recipientId}:${type}:${postId || ''}:${actorStage?.id || 'user'}`;
    if (notifSentCache.has(dedupeKey)) return;
    notifSentCache.add(dedupeKey);
    setTimeout(() => notifSentCache.delete(dedupeKey), 30000);

    const metadata = {
      actor_id: meId,
      post_id: postId || null,
      stage_id: stageId || null,
      actor_stage_id: actorStage?.id || null,
      actor_stage_name: actorStage?.name || null,
      actor_stage_avatar: actorStage?.avatar_url || null
    };

    const payload = {
      recipient_id: recipientId,
      actor_id: meId,
      notification_type: type,
      message,
      metadata,
      is_read: false
    };
    if (actorStage?.id) payload.actor_stage_id = actorStage.id;
    if (stageId) payload.target_stage_id = stageId;

    try {
      await api('/rest/v1/notifications', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(payload) });
    } catch {
      // Fallback if actor_stage_id / target_stage_id columns are not migrated yet
      delete payload.actor_stage_id;
      delete payload.target_stage_id;
      await api('/rest/v1/notifications', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(payload) }).catch(() => {});
    }
  }

  /* ---------------- Unified Feed Filter Bar & Post Card ---------------- */
  function ensureFeedFilterBar() {
    const feed = document.getElementById('feed');
    if (!feed || document.getElementById('vyFeedFilterBar')) return;
    const bar = document.createElement('div');
    bar.id = 'vyFeedFilterBar';
    bar.className = 'vys-profile-pills';
    bar.style.cssText = 'margin:0 0 10px;padding:4px 2px;';
    const filters = [
      ['all', T('الكل', 'All', 'Tout', 'Tümü')],
      ['people', T('الأشخاص', 'People', 'Personnes', 'Kişiler')],
      ['stages', T('المسارح', 'Stages', 'Stages', 'Stage’ler')],
      ['following', T('المتابَعون', 'Following', 'Abonnements', 'Takip edilenler')]
    ];
    bar.innerHTML = filters.map(([k, lbl]) =>
      `<button type="button" class="vys-pill-btn ${feedFilter === k ? 'active' : ''}" data-feed-filter="${k}">${esc(lbl)}</button>`
    ).join('');
    feed.parentNode.insertBefore(bar, feed);
    bar.querySelectorAll('[data-feed-filter]').forEach(btn => {
      btn.onclick = () => {
        feedFilter = btn.dataset.feedFilter;
        bar.querySelectorAll('[data-feed-filter]').forEach(b => b.classList.toggle('active', b.dataset.feedFilter === feedFilter));
        BR?.loadFeed?.();
      };
    });
  }

  async function filterFeedRows(rows, friendIds) {
    if (!Array.isArray(rows)) return [];
    let list = rows;
    if (feedFilter === 'people') {
      list = list.filter(p => !p.stage_id);
    } else if (feedFilter === 'stages') {
      list = list.filter(p => !!p.stage_id);
    } else if (feedFilter === 'following') {
      let followedStageIds = new Set();
      if (uid()) {
        const fs = await api(`/rest/v1/vy_stage_followers?user_id=eq.${encodeURIComponent(uid())}&status=eq.active&follower_stage_id=is.null&select=stage_id`).catch(() => []);
        (fs || []).forEach(x => followedStageIds.add(String(x.stage_id)));
      }
      const fset = friendIds instanceof Set ? friendIds : new Set(friendIds || []);
      list = list.filter(p => p.stage_id ? followedStageIds.has(String(p.stage_id)) : (fset.has(p.user_id) || p.user_id === uid()));
    }
    return enrichPostsWithStages(list);
  }

  function installPostCardPatch() {
    if (!BR || typeof BR.postCard !== 'function') return;
    const basePostCard = BR.postCard;
    const patched = function (p) {
      if (p && p.stage_id && p._stage) {
        const st = p._stage;
        const clone = {
          ...p,
          profiles: {
            ...(p.profiles || {}),
            full_name: st.name,
            avatar_url: st.avatar_url || '',
            is_verified: !!st.is_verified
          }
        };
        let html = basePostCard(clone);
        // Inject Stage badge & clickable Stage link in place of personal profile link
        const stageBadge = `<span class="vys-pill" style="margin-inline-start:6px;font-size:10px;padding:2px 7px">STAGE</span>`;
        html = html.replace(
          `<b class="post-name">${esc(st.name)}</b>`,
          `<b class="post-name">${esc(st.name)}</b>${stageBadge}`
        );
        html = html.replace(
          /class="card post"/,
          `class="card post vy-stage-feed-post" data-stage-id="${esc(st.id)}"`
        );
        return html;
      }
      return basePostCard(p);
    };
    BR.postCard = patched;
    try { if (typeof window.postCard === 'function') window.postCard = patched; } catch {}

    // Delegate click on Stage feed post author to open Stage instead of personal profile
    if (!window._vyStageFeedClickBound) {
      window._vyStageFeedClickBound = true;
      document.addEventListener('click', (e) => {
        const link = e.target?.closest?.('.vy-stage-feed-post .vy-profile-link, .vy-stage-feed-post .avatar');
        if (!link) return;
        const card = link.closest('.vy-stage-feed-post');
        const stageId = card?.dataset?.stageId;
        if (stageId && window.VYBORA_STAGE?.openStage) {
          e.preventDefault();
          e.stopPropagation();
          window.VYBORA_STAGE.openStage(stageId);
        }
      }, true);
    }
  }

  /* ---------------- Active Identity Banner in Main Feed ---------------- */
  function syncActingBanner() {
    const st = activeStage();
    let banner = document.getElementById('vyActiveStageActionBanner');
    const feed = document.getElementById('feed');
    if (!st || !feed || document.body.classList.contains('vy-stage-mode')) {
      banner?.remove();
      return;
    }
    if (!banner) {
      banner = document.createElement('div');
      banner.id = 'vyActiveStageActionBanner';
      banner.className = 'vys-switcher';
      banner.style.marginBottom = '10px';
      feed.parentNode.insertBefore(banner, feed);
    }
    banner.innerHTML = `<span class="dot"></span><div style="flex:1;min-width:0"><b style="font-size:12.5px">${esc(T('تتفاعل الآن باسم المسرح:', 'Interacting as Stage:', 'Interaction en tant que Stage:', 'Stage olarak etkileşim:'))} ${esc(st.name)}</b></div>`;
  }

  function install(bridge) {
    BR = bridge;
    installPostCardPatch();
    ensureFeedFilterBar();
    syncActingBanner();
  }

  window.VYBORA_STAGE_SOCIAL = {
    install,
    ensureFeedFilterBar,
    filterFeedRows,
    enrichPostsWithStages,
    enrichCommentsWithStages,
    fetchStageMap,
    sendTwoWayNotification,
    activeStage,
    getFeedFilter: () => feedFilter,
    setFeedFilter: (f) => { feedFilter = f; }
  };
})();
