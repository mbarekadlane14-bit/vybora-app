/* VYBORA STAGE — TikTok-Style Interactive Live Studio & Pre-Live Wizard
 * - 5-Step Pre-Live Setup Wizard (Draft persistence, Connection Health, Camera/Audio-Only, Specific Followers, Safety/Moderation)
 * - Full-Screen 5 -> 0 Countdown & Transition
 * - Real-Time WebRTC Broadcaster Studio (Host Moderation, Auto-Filter, Co-Host Queue, Replay Recording, Post-Live Summary)
 * - Pro Viewer Player (Gatekeeper, Slow Mode, Floating Hearts, Live Comments, Reconnection)
 */
(() => {
  'use strict';

  const ICE_SERVERS = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' }
  ];

  const BUILTIN_BAD_WORDS = [
    'كلب', 'حمار', 'غبي', 'تافه', 'احمق', 'حقير', 'لعنة', 'قذر', 'وسخ',
    'idiot', 'stupid', 'trash', 'loser', 'fuck', 'shit', 'bitch', 'asshole',
    'merde', 'putain', 'connard', 'salope', 'imbecile'
  ];

  let _proColsSupported = null;
  function detectProCols(row) {
    if (row && typeof row === 'object') {
      _proColsSupported = ('peak_viewers' in row || 'privacy' in row || 'broadcast_mode' in row);
    }
    return _proColsSupported === true;
  }

  let BR = null;
  let _T = (ar, en) => en;
  let _esc = (s) => String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));

  function ctx() {
    const api = (...a) => BR.api(...a);
    const toast = (m) => BR.toast ? BR.toast(m) : alert(m);
    const uid = () => BR.state?.user?.id || null;
    const myName = () => BR.state?.profile?.full_name || BR.state?.user?.email?.split('@')[0] || 'Viewer';
    return { api, toast, uid, myName };
  }

  function svg(d, size = 20) {
    return `<svg class="vys-svg" viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true">${d}</svg>`;
  }

  const ICONS = {
    live: '<circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none"/><path d="M16.24 7.76a6 6 0 0 1 0 8.49m-8.48-.01a6 6 0 0 1 0-8.49m11.31-2.82a10 10 0 0 1 0 14.14m-14.14 0a10 10 0 0 1 0-14.14"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0"/><path d="M12 18v3"/><path d="M9 21h6"/>',
    micOff: '<path d="M15 5a3 3 0 0 0-6 0v4"/><path d="M5 11a7 7 0 0 0 10.5 6"/><path d="M12 18v3"/><path d="M9 21h6"/><path d="M3 3l18 18"/>',
    cam: '<rect x="2" y="6" width="13" height="12" rx="2.5"/><path d="M15 10.5l6-3.5v10l-6-3.5"/>',
    camOff: '<path d="M15 10.5l6-3.5v10l-3.2-1.9"/><rect x="2" y="6" width="13" height="12" rx="2.5"/><path d="M2 2l20 20"/>',
    flip: '<path d="M3 12a9 9 0 0 1 15.2-6.5L21 8"/><path d="M21 3.5V8h-4.5"/><path d="M21 12a9 9 0 0 1-15.2 6.5L3 16"/><path d="M3 20.5V16h4.5"/>',
    eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/>',
    send: '<path d="M22 2L11 13"/><path d="M22 2l-7 20-4-9-9-4 20-7z"/>',
    close: '<path d="M6 6l12 12"/><path d="M18 6L6 18"/>',
    back: '<path d="M19 12H5"/><path d="M12 19l-7-7 7-7"/>',
    image: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="8.5" cy="9.5" r="1.6"/><path d="M21 16l-5-5-6 6-3-3-4 4"/>',
    calendar: '<rect x="3" y="4.5" width="18" height="16" rx="2.2"/><path d="M3 9.5h18"/><path d="M8 2.5v4"/><path d="M16 2.5v4"/>',
    volOn: '<path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16 9.2a3.6 3.6 0 0 1 0 5.6"/>',
    volOff: '<path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16.5 9.5l5 5"/><path d="M21.5 9.5l-5 5"/>',
    expand: '<path d="M4 9V4h5"/><path d="M20 15v5h-5"/><path d="M15 4h5v5"/><path d="M9 20H4v-5"/>',
    shield: '<path d="M12 3l7 3v6c0 4.5-3 8-7 9-4-1-7-4.5-7-9V6z"/>',
    heart: '<path d="M12 20s-6.6-4.4-9-8.6A4.7 4.7 0 0 1 12 6.4a4.7 4.7 0 0 1 9 5C18.6 15.6 12 20 12 20z"/>',
    phoneOff: '<path d="M10.7 13.3a16 16 0 0 0 3.4 2.6l1.3-1.2a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2v2.6a2 2 0 0 1-2.2 2 19.5 19.5 0 0 1-8.5-3 19.2 19.2 0 0 1-5.9-5.9 19.5 19.5 0 0 1-3-8.6A2 2 0 0 1 4.4 2h2.6a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9"/><path d="M2 2l20 20"/>'
  };

  /* ---------------- Text Normalization & Auto-Filter ---------------- */
  function normalizeFilterText(s) {
    return String(s || '')
      .toLowerCase()
      .replace(/[\u064B-\u065F\u0670\u0640\u200B-\u200F\uFEFF]/g, '')
      .replace(/[أإآ]/g, 'ا')
      .replace(/ى/g, 'ي')
      .replace(/ة/g, 'ه')
      .replace(/[.,!?;:'"()\[\]{}*_~`]+/g, ' ')
      .replace(/(.)\1{2,}/g, '$1$1')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function isCommentBlocked(text, modSettings) {
    if (!modSettings?.auto_filter) return false;
    const norm = normalizeFilterText(text);
    if (!norm) return false;
    const custom = Array.isArray(modSettings.blocked_words) ? modSettings.blocked_words : [];
    const list = [...BUILTIN_BAD_WORDS, ...custom].map(normalizeFilterText).filter(Boolean);
    return list.some(w => norm.includes(w));
  }

  /* ---------------- Supabase Realtime Phoenix Channel Helper ---------------- */
  function openLiveChannel(sessionId, { onEvent, onStatus }) {
    const key = BR.supabaseKey || '';
    const token = BR.state?.session?.access_token || key;
    const base = BR.supabaseUrl || '';
    if (!base) { onStatus?.('error'); return { send: () => {}, close: () => {} }; }
    const wsUrl = base.replace(/^https/i, 'wss') + '/realtime/v1/websocket?apikey=' + encodeURIComponent(key) + '&vsn=1.0.0';
    const topic = 'realtime:vy-stage-live-' + sessionId;
    let ws = null;
    let ref = 0;
    let hb = null;
    let closed = false;

    const connect = () => {
      if (closed) return;
      onStatus?.('connecting');
      ws = new WebSocket(wsUrl);
      ws.onopen = () => {
        ws.send(JSON.stringify({
          topic,
          event: 'phx_join',
          payload: { config: { broadcast: { self: false }, presence: { key: '' } }, access_token: token },
          ref: String(++ref)
        }));
        onStatus?.('connected');
        hb = setInterval(() => {
          try { if (ws.readyState === 1) ws.send(JSON.stringify({ topic: 'phoenix', event: 'heartbeat', payload: {}, ref: String(++ref) })); } catch {}
        }, 25000);
      };
      ws.onmessage = (ev) => {
        try {
          const m = JSON.parse(ev.data);
          if (m.event === 'broadcast' && m.payload) {
            let eventName = m.payload.event;
            let data = m.payload.payload;
            if (!eventName && data && data.event) { eventName = data.event; data = data.payload || data; }
            if (eventName) onEvent?.(eventName, data || {});
          }
        } catch {}
      };
      ws.onclose = () => {
        clearInterval(hb);
        if (!closed) { onStatus?.('reconnecting'); setTimeout(connect, 2200); }
      };
      ws.onerror = () => { onStatus?.('error'); };
    };

    connect();
    return {
      send(event, payload) {
        try {
          if (ws && ws.readyState === 1) {
            ws.send(JSON.stringify({ topic, event: 'broadcast', payload: { event, payload }, ref: String(++ref) }));
          }
        } catch {}
      },
      close() { closed = true; clearInterval(hb); try { ws?.close(); } catch {} }
    };
  }

  /* ---------------- Step 1–5 Pre-Live Setup Wizard ---------------- */
  async function openLiveEditor(stage, existing = null, onSaved = null) {
    const { api, toast, uid } = ctx();
    const isPersonal = !!(stage && stage.isPersonal);
    const draftKey = isPersonal ? ('vy_live_draft_personal_' + (uid() || 'me')) : ('vy_live_draft_' + stage.id);
    let savedDraft = {};
    try { savedDraft = JSON.parse(localStorage.getItem(draftKey) || '{}'); } catch {}
    const s = existing || {};

    const draft = {
      step: 1,
      broadcast_mode: s.broadcast_mode || savedDraft.broadcast_mode || 'video',
      facingMode: 'user',
      mirrored: true,
      filter: savedDraft.filter || 'none',
      title: s.title || savedDraft.title || '',
      topic: s.topic || savedDraft.topic || 'Chatting',
      pinned_goal: s.pinned_goal || savedDraft.pinned_goal || '',
      cover_url: s.settings?.cover_url || savedDraft.cover_url || stage.cover_url || '',
      privacy: s.privacy || s.settings?.privacy || savedDraft.privacy || 'public',
      allowed_viewers: Array.isArray(savedDraft.allowed_viewers) ? savedDraft.allowed_viewers : [],
      allow_comments: s.moderation_settings?.allow_comments ?? savedDraft.allow_comments ?? true,
      followers_only_chat: s.moderation_settings?.followers_only_chat ?? savedDraft.followers_only_chat ?? false,
      slow_mode_seconds: Number(s.moderation_settings?.slow_mode_seconds ?? savedDraft.slow_mode_seconds ?? 0),
      auto_filter: s.moderation_settings?.auto_filter ?? savedDraft.auto_filter ?? true,
      blocked_words_text: (s.moderation_settings?.blocked_words || []).join(', ') || savedDraft.blocked_words_text || '',
      allow_reactions: s.moderation_settings?.allow_reactions ?? savedDraft.allow_reactions ?? true,
      allow_guest_requests: s.moderation_settings?.allow_guest_requests ?? savedDraft.allow_guest_requests ?? true,
      save_replay: s.save_replay ?? savedDraft.save_replay ?? true,
      scheduled_at: ''
    };

    const persistDraft = () => {
      try { localStorage.setItem(draftKey, JSON.stringify(draft)); } catch {}
    };

    let previewStream = null;
    let previewAudioCtx = null;
    let eqRaf = null;
    let followersCache = null;

    const cleanupStream = () => {
      if (eqRaf) cancelAnimationFrame(eqRaf);
      eqRaf = null;
      if (previewAudioCtx) {
        try { previewAudioCtx.close(); } catch {}
        previewAudioCtx = null;
      }
      if (previewStream) {
        previewStream.getTracks().forEach(t => { try { t.stop(); } catch {} });
        previewStream = null;
      }
    };

    const shell = document.createElement('div');
    shell.className = 'vys-prelive-shell';
    document.body.appendChild(shell);

    const checkConnectionHealth = () => {
      const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
      if (!navigator.onLine) return { ok: false, label: _T('غير متصل', 'Offline') };
      if (conn && ((conn.downlink && conn.downlink < 1.2) || (conn.rtt && conn.rtt > 350))) {
        return { ok: false, label: _T('اتصال غير مستقر — يُنصح بالبث الصوتي', 'Unstable — Audio-Only suggested') };
      }
      return { ok: true, label: _T('جودة الاتصال: ممتازة', 'Connection: Good') };
    };

    const startPreviewStream = async (videoEl, eqEl) => {
      cleanupStream();
      if (!navigator.mediaDevices?.getUserMedia) return;
      try {
        const constraints = draft.broadcast_mode === 'video'
          ? { video: { facingMode: draft.facingMode }, audio: true }
          : { video: false, audio: true };
        previewStream = await navigator.mediaDevices.getUserMedia(constraints);
        if (videoEl && draft.broadcast_mode === 'video') {
          videoEl.srcObject = previewStream;
          videoEl.className = `vys-filter-${draft.filter} ${draft.mirrored && draft.facingMode === 'user' ? 'mirrored' : ''}`;
        }
        if (eqEl && draft.broadcast_mode === 'audio') {
          try {
            previewAudioCtx = new (window.AudioContext || window.webkitAudioContext)();
            const src = previewAudioCtx.createMediaStreamSource(previewStream);
            const an = previewAudioCtx.createAnalyser();
            an.fftSize = 32;
            src.connect(an);
            const data = new Uint8Array(an.frequencyBinCount);
            const bars = eqEl.querySelectorAll('i');
            const tick = () => {
              if (!previewStream) return;
              an.getByteFrequencyData(data);
              bars.forEach((b, idx) => {
                const v = data[idx % data.length] || 0;
                b.style.height = Math.max(8, Math.round((v / 255) * 40)) + 'px';
              });
              eqRaf = requestAnimationFrame(tick);
            };
            tick();
          } catch {}
        }
      } catch (e) {
        toast(_T('تعذر الوصول للكاميرا/الميكروفون', 'Camera/Mic permission required'));
      }
    };

    const loadFollowersList = async () => {
      if (followersCache) return followersCache;
      const rows = isPersonal
        ? await api(`/rest/v1/follows?following_id=eq.${encodeURIComponent(uid())}&select=follower_id&limit=150`)
            .then(r => (r || []).map(x => ({ user_id: x.follower_id })))
            .catch(() => [])
        : await api(`/rest/v1/vy_stage_followers?stage_id=eq.${encodeURIComponent(stage.id)}&status=eq.active&select=user_id&limit=150`).catch(() => []);
      const ids = (rows || []).map(r => r.user_id).filter(Boolean);
      if (!ids.length) { followersCache = []; return []; }
      const profs = await api(`/rest/v1/profiles?id=in.(${ids.map(encodeURIComponent).join(',')})&select=id,full_name,username,avatar_url`).catch(() => []);
      followersCache = profs || [];
      return followersCache;
    };

    const renderStep = async () => {
      persistDraft();
      const health = checkConnectionHealth();
      shell.innerHTML = `
        <div class="vys-prelive-header">
          <button type="button" class="vys-icon-pill" id="vpBackBtn" aria-label="Back">${svg(draft.step === 1 ? ICONS.close : ICONS.back, 18)}</button>
          <b style="font-size:15px">${_esc(_T('استوديو البث المباشر', 'Live Broadcast Studio'))}</b>
          <span class="vys-health-pill ${health.ok ? '' : 'unstable'}">${_esc(health.label)}</span>
        </div>
        <div class="vys-prelive-steps">
          ${[1, 2, 3, 4].map(n => `<div class="vys-prelive-step-dot ${draft.step >= n ? 'active' : ''}"></div>`).join('')}
        </div>
        <div class="vys-prelive-body">
          <div class="vys-prelive-card" id="vpCard"></div>
        </div>
      `;

      const card = shell.querySelector('#vpCard');
      shell.querySelector('#vpBackBtn').onclick = () => {
        if (draft.step === 1) { cleanupStream(); shell.remove(); }
        else { draft.step--; renderStep(); }
      };

      if (draft.step === 1) {
        let devStatus = _T('جاهز للفحص', 'Ready');
        try {
          const devs = await navigator.mediaDevices?.enumerateDevices?.() || [];
          const hasCam = devs.some(d => d.kind === 'videoinput');
          const hasMic = devs.some(d => d.kind === 'audioinput');
          devStatus = (hasCam ? '📷 ' : '') + (hasMic ? '🎙 ' : '') + _T('الكاميرا والميكروفون متاحان', 'Camera & Mic detected');
        } catch {}
        card.innerHTML = `
          <div style="text-align:center;padding:8px 0">
            <div style="display:inline-flex;align-items:center;gap:10px;padding:8px 14px;border-radius:999px;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.12);margin-bottom:12px">
              <div class="vys-avatar" style="width:36px;height:36px;border-radius:50%;font-size:14px">${stage.avatar_url ? `<img src="${_esc(stage.avatar_url)}" alt="">` : _esc((stage.name || 'S')[0])}</div>
              <div style="text-align:start">
                <b style="display:block;font-size:13px">${_esc(stage.name)}</b>
                <span style="font-size:11px;color:#b8afd9">@${_esc(stage.handle || '')}</span>
              </div>
            </div>
            <h2 style="margin:6px 0 4px;font-size:20px">${_esc(_T('استعد للبث المباشر', 'Ready to Go Live'))}</h2>
            <p class="small" style="color:#b8afd9;margin:0 0 10px">${_esc(devStatus)}</p>
            <button type="button" class="vys-launch-orb" id="vpLaunchBtn">
              <div style="text-align:center">
                ${svg(ICONS.live, 34)}
                <div style="font-size:11px;font-weight:900;margin-top:4px">${_esc(_T('بدء البث', 'Start Live'))}</div>
              </div>
            </button>
            ${!health.ok ? `<button type="button" class="btn ghost" id="vpSwitchAudioHint" style="margin-top:8px">${_esc(_T('التبديل للبث الصوتي فقط', 'Switch to Audio-Only'))}</button>` : ''}
          </div>
        `;
        card.querySelector('#vpLaunchBtn').onclick = () => { draft.step = 2; renderStep(); };
        card.querySelector('#vpSwitchAudioHint')?.addEventListener('click', () => { draft.broadcast_mode = 'audio'; draft.step = 2; renderStep(); });
      }

      else if (draft.step === 2) {
        card.innerHTML = `
          <h3 style="margin:0 0 10px;font-size:16px">${_esc(_T('وضع البث والمعاينة', 'Broadcast Mode & Preview'))}</h3>
          <div style="display:flex;gap:8px;margin-bottom:12px">
            <button type="button" class="vys-pill-btn ${draft.broadcast_mode === 'video' ? 'active' : ''}" id="vpModeVid" style="flex:1;justify-content:center">${svg(ICONS.cam, 15)} ${_esc(_T('بث بالكاميرا', 'Video Live'))}</button>
            <button type="button" class="vys-pill-btn ${draft.broadcast_mode === 'audio' ? 'active' : ''}" id="vpModeAud" style="flex:1;justify-content:center">${svg(ICONS.mic, 15)} ${_esc(_T('بث صوتي فقط', 'Audio-Only'))}</button>
          </div>
          <div class="vys-preview-stage" id="vpPreviewBox">
            ${draft.broadcast_mode === 'video'
              ? `<video id="vpLocalVideo" autoplay muted playsinline></video>`
              : `${draft.cover_url ? `<img class="vys-audio-bg" src="${_esc(draft.cover_url)}" alt="">` : ''}
                 <div style="position:relative;z-index:2;text-align:center;padding:16px;background:rgba(10,8,20,.6);border-radius:16px;backdrop-filter:blur(8px)">
                   <div class="vys-eq-waves" id="vpEq">${'<i></i>'.repeat(9)}</div>
                   <div style="font-size:12px;margin-top:6px;font-weight:800">${_esc(_T('البث الصوتي المباشر', 'Audio-Only Live'))}</div>
                 </div>`}
          </div>
          ${draft.broadcast_mode === 'video' ? `
            <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px">
              <button type="button" class="btn secondary" id="vpFlipCam">${svg(ICONS.flip, 15)} ${_esc(draft.facingMode === 'user' ? _T('الكاميرا الخلفية', 'Back Camera') : _T('الكاميرا الأمامية', 'Front Camera'))}</button>
              <button type="button" class="btn secondary" id="vpMirrorCam">${_esc(_T('عكس المرآة', 'Mirror'))}: ${draft.mirrored ? 'ON' : 'OFF'}</button>
            </div>
            <div class="vys-profile-pills" style="margin-top:0">
              ${[['none', _T('عادي', 'Normal')], ['warm', _T('دافئ', 'Warm')], ['crisp', _T('واضح', 'Crisp')], ['beauty', _T('تجميل خفيف', 'Soft Beauty')], ['violet', _T('فيبورا', 'Violet')]].map(([k, l]) =>
                `<button type="button" class="vys-pill-btn ${draft.filter === k ? 'active' : ''}" data-vp-filter="${k}">${_esc(l)}</button>`
              ).join('')}
            </div>
          ` : `
            <label class="btn secondary" style="display:inline-flex;align-items:center;gap:6px;margin-bottom:10px;cursor:pointer">
              ${svg(ICONS.image, 15)} ${_esc(_T('اختر صورة خلفية للبث الصوتي', 'Choose Audio Background Image'))}
              <input type="file" id="vpAudioCoverInp" accept="image/*" hidden>
            </label>
          `}
          <div style="display:flex;justify-content:flex-end;margin-top:12px">
            <button type="button" class="btn" id="vpNext3">${_esc(_T('التالي: التفاصيل والجمهور', 'Next: Details & Audience'))}</button>
          </div>
        `;
        await startPreviewStream(card.querySelector('#vpLocalVideo'), card.querySelector('#vpEq'));
        card.querySelector('#vpModeVid').onclick = () => { draft.broadcast_mode = 'video'; renderStep(); };
        card.querySelector('#vpModeAud').onclick = () => { draft.broadcast_mode = 'audio'; renderStep(); };
        card.querySelector('#vpFlipCam')?.addEventListener('click', () => { draft.facingMode = draft.facingMode === 'user' ? 'environment' : 'user'; renderStep(); });
        card.querySelector('#vpMirrorCam')?.addEventListener('click', () => {
          draft.mirrored = !draft.mirrored;
          const v = card.querySelector('#vpLocalVideo');
          if (v) v.classList.toggle('mirrored', draft.mirrored && draft.facingMode === 'user');
          card.querySelector('#vpMirrorCam').textContent = `${_T('عكس المرآة', 'Mirror')}: ${draft.mirrored ? 'ON' : 'OFF'}`;
        });
        card.querySelectorAll('[data-vp-filter]').forEach(b => {
          b.onclick = () => {
            draft.filter = b.dataset.vpFilter;
            const v = card.querySelector('#vpLocalVideo');
            if (v) v.className = `vys-filter-${draft.filter} ${draft.mirrored && draft.facingMode === 'user' ? 'mirrored' : ''}`;
            card.querySelectorAll('[data-vp-filter]').forEach(x => x.classList.toggle('active', x.dataset.vpFilter === draft.filter));
          };
        });
        card.querySelector('#vpAudioCoverInp')?.addEventListener('change', async (e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          try {
            toast(_T('جارٍ رفع الصورة...', 'Uploading...'));
            draft.cover_url = await BR.uploadMedia(f, isPersonal ? `personal-live/${uid()}` : `stages/${stage.id}/live`);
            renderStep();
          } catch (err) { toast(String(err?.message || err)); }
        });
        card.querySelector('#vpNext3').onclick = () => { draft.step = 3; renderStep(); };
      }

      else if (draft.step === 3) {
        card.innerHTML = `
          <h3 style="margin:0 0 10px;font-size:16px">${_esc(_T('تفاصيل البث وتحديد الجمهور', 'Broadcast Details & Audience'))}</h3>
          <div class="vys-field"><label>${_esc(_T('عنوان البث *', 'Live Title *'))}</label><input id="vpTitle" maxlength="140" value="${_esc(draft.title)}" placeholder="${_esc(_T('بث مباشر من مسرح فيبورا...', 'Live from VYBORA Stage...'))}"></div>
          <div class="vys-form-grid">
            <div class="vys-field"><label>${_esc(_T('الموضوع / الفئة', 'Topic / Category'))}</label>
              <select id="vpTopic">${['Chatting', 'Gaming', 'Music', 'Q&A', 'Education', 'News'].map(t => `<option value="${t}" ${draft.topic === t ? 'selected' : ''}>${t}</option>`).join('')}</select>
            </div>
            <div class="vys-field"><label>${_esc(_T('هدف البث المثبت (اختياري)', 'Pinned Live Goal (optional)'))}</label><input id="vpGoal" maxlength="80" value="${_esc(draft.pinned_goal)}" placeholder="${_esc(_T('مثال: 500 قلب ❤️', 'e.g. 500 Hearts ❤️'))}"></div>
          </div>
          <div class="vys-field">
            <label>${_esc(_T('من يشاهد البث؟', 'Who Can Watch?'))}</label>
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              ${[['public', _T('الجميع', 'Everyone')], ['followers', _T('المتابعون فقط', 'Followers Only')], ['specific_followers', _T('متابعون محددون', 'Specific Followers')]].map(([k, l]) =>
                `<button type="button" class="vys-pill-btn ${draft.privacy === k ? 'active' : ''}" data-vp-priv="${k}">${_esc(l)}</button>`
              ).join('')}
            </div>
          </div>
          <div id="vpSpecificBox" style="display:${draft.privacy === 'specific_followers' ? 'block' : 'none'}">
            <input id="vpFollowerSearch" placeholder="${_esc(_T('ابحث بالاسم أو @username...', 'Search by name or @username...'))}" style="width:100%;padding:9px 12px;border-radius:10px;border:1px solid rgba(154,132,255,.25);background:rgba(10,8,20,.6);color:#fff;margin-top:6px">
            <div class="vys-follower-picker" id="vpFollowerList"><div class="small muted">${_esc(_T('جارٍ التحميل...', 'Loading...'))}</div></div>
          </div>
          <div style="display:flex;justify-content:space-between;gap:8px;margin-top:14px">
            <button type="button" class="btn ghost" id="vpPrev2">${_esc(_T('السابق', 'Back'))}</button>
            <button type="button" class="btn" id="vpNext4">${_esc(_T('التالي: الأمان والتعليقات', 'Next: Safety & Chat'))}</button>
          </div>
        `;
        const renderFollowers = async (q = '') => {
          const box = card.querySelector('#vpFollowerList');
          if (!box) return;
          const list = await loadFollowersList();
          const ql = q.trim().toLowerCase().replace(/^@/, '');
          const filtered = ql ? list.filter(u => (u.full_name || '').toLowerCase().includes(ql) || (u.username || '').toLowerCase().includes(ql)) : list;
          box.innerHTML = filtered.length ? filtered.map(u => {
            const checked = draft.allowed_viewers.includes(u.id);
            return `<label class="vys-follower-row">
              <input type="checkbox" data-pick-viewer="${_esc(u.id)}" ${checked ? 'checked' : ''}>
              <div class="avatar" style="width:28px;height:28px;border-radius:50%;font-size:11px">${u.avatar_url ? `<img src="${_esc(u.avatar_url)}" alt="">` : _esc((u.full_name || 'U')[0])}</div>
              <div style="min-width:0;flex:1"><b style="display:block;font-size:12.5px">${_esc(u.full_name || 'VYBORA')}</b><span style="font-size:11px;color:#b8afd9">${u.username ? '@' + _esc(u.username) : ''}</span></div>
            </label>`;
          }).join('') : `<div class="small muted" style="padding:10px;text-align:center">${_esc(_T('لا يوجد متابعون مطابقون', 'No matching followers'))}</div>`;
          box.querySelectorAll('[data-pick-viewer]').forEach(cb => {
            cb.onchange = () => {
              const id = cb.dataset.pickViewer;
              if (cb.checked && !draft.allowed_viewers.includes(id)) draft.allowed_viewers.push(id);
              if (!cb.checked) draft.allowed_viewers = draft.allowed_viewers.filter(x => x !== id);
              persistDraft();
            };
          });
        };
        if (draft.privacy === 'specific_followers') renderFollowers();
        card.querySelectorAll('[data-vp-priv]').forEach(b => {
          b.onclick = () => {
            draft.privacy = b.dataset.vpPriv;
            card.querySelectorAll('[data-vp-priv]').forEach(x => x.classList.toggle('active', x.dataset.vpPriv === draft.privacy));
            const box = card.querySelector('#vpSpecificBox');
            if (box) box.style.display = draft.privacy === 'specific_followers' ? 'block' : 'none';
            if (draft.privacy === 'specific_followers') renderFollowers(card.querySelector('#vpFollowerSearch')?.value || '');
          };
        });
        card.querySelector('#vpFollowerSearch')?.addEventListener('input', e => renderFollowers(e.target.value));
        card.querySelector('#vpPrev2').onclick = () => { draft.step = 2; renderStep(); };
        card.querySelector('#vpNext4').onclick = () => {
          draft.title = (card.querySelector('#vpTitle')?.value || '').trim();
          draft.topic = card.querySelector('#vpTopic')?.value || 'Chatting';
          draft.pinned_goal = (card.querySelector('#vpGoal')?.value || '').trim();
          if (!draft.title) { toast(_T('يرجى إدخال عنوان البث', 'Live title is required')); return; }
          if (draft.privacy === 'specific_followers' && !draft.allowed_viewers.length) {
            toast(_T('اختر متابعاً واحداً على الأقل', 'Select at least one follower'));
            return;
          }
          draft.step = 4;
          renderStep();
        };
      }

      else if (draft.step === 4) {
        card.innerHTML = `
          <h3 style="margin:0 0 10px;font-size:16px">${_esc(_T('إعدادات البث والتعليقات والأمان', 'Live Moderation & Safety'))}</h3>
          <label class="vy-toggle-row"><span>${_esc(_T('حظر التعليقات المسيئة تلقائياً', 'Auto-filter offensive comments'))}</span><input type="checkbox" id="vpAutoFilter" ${draft.auto_filter ? 'checked' : ''}><i></i></label>
          <label class="vy-toggle-row"><span>${_esc(_T('السماح بالتعليقات', 'Allow comments'))}</span><input type="checkbox" id="vpAllowComments" ${draft.allow_comments ? 'checked' : ''}><i></i></label>
          <label class="vy-toggle-row"><span>${_esc(_T('تعليقات المتابعين فقط', 'Followers-only chat'))}</span><input type="checkbox" id="vpFollowersChat" ${draft.followers_only_chat ? 'checked' : ''}><i></i></label>
          <label class="vy-toggle-row"><span>${_esc(_T('السماح بالتفاعلات والقلوب', 'Allow reactions & hearts'))}</span><input type="checkbox" id="vpAllowReact" ${draft.allow_reactions ? 'checked' : ''}><i></i></label>
          <label class="vy-toggle-row"><span>${_esc(_T('السماح بطلبات الضيوف (Co-Host)', 'Allow Guest / Co-Host requests'))}</span><input type="checkbox" id="vpAllowGuests" ${draft.allow_guest_requests ? 'checked' : ''}><i></i></label>
          <label class="vy-toggle-row"><span>${_esc(_T('حفظ البث كفيديو في المسرح بعد الانتهاء', 'Save replay to Stage Videos'))}</span><input type="checkbox" id="vpSaveReplay" ${draft.save_replay ? 'checked' : ''}><i></i></label>
          <div class="vys-form-grid" style="margin-top:8px">
            <div class="vys-field"><label>${_esc(_T('وضع التعليق البطيء', 'Slow Mode'))}</label>
              <select id="vpSlowMode">
                <option value="0" ${draft.slow_mode_seconds === 0 ? 'selected' : ''}>${_esc(_T('إيقاف', 'Off'))}</option>
                <option value="5" ${draft.slow_mode_seconds === 5 ? 'selected' : ''}>5s</option>
                <option value="15" ${draft.slow_mode_seconds === 15 ? 'selected' : ''}>15s</option>
                <option value="30" ${draft.slow_mode_seconds === 30 ? 'selected' : ''}>30s</option>
              </select>
            </div>
            <div class="vys-field"><label>${_esc(_T('جدولة (اختياري)', 'Schedule (optional)'))}</label><input type="datetime-local" id="vpScheduleAt" value="${_esc(draft.scheduled_at)}"></div>
          </div>
          <div class="vys-field"><label>${_esc(_T('كلمات محظورة إضافية (مفصولة بفاصلة)', 'Blocked words (comma-separated)'))}</label><input id="vpBlockedWords" value="${_esc(draft.blocked_words_text)}" placeholder="spam, ..."></div>
          <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-top:14px">
            <button type="button" class="btn ghost" id="vpPrev3">${_esc(_T('السابق', 'Back'))}</button>
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              <button type="button" class="btn secondary" id="vpScheduleSave">${svg(ICONS.calendar, 15)} ${_esc(_T('جدولة', 'Schedule'))}</button>
              <button type="button" class="btn" id="vpGoCountdown" style="background:linear-gradient(135deg,#ff3b6b,#7257e8);color:#fff;border:0">${svg(ICONS.live, 15)} ${_esc(_T('التالي: بدء البث', 'Go Live'))}</button>
            </div>
          </div>
        `;
        const syncModDraft = () => {
          draft.auto_filter = !!card.querySelector('#vpAutoFilter')?.checked;
          draft.allow_comments = !!card.querySelector('#vpAllowComments')?.checked;
          draft.followers_only_chat = !!card.querySelector('#vpFollowersChat')?.checked;
          draft.allow_reactions = !!card.querySelector('#vpAllowReact')?.checked;
          draft.allow_guest_requests = !!card.querySelector('#vpAllowGuests')?.checked;
          draft.save_replay = !!card.querySelector('#vpSaveReplay')?.checked;
          draft.slow_mode_seconds = Number(card.querySelector('#vpSlowMode')?.value || 0);
          draft.blocked_words_text = card.querySelector('#vpBlockedWords')?.value || '';
          draft.scheduled_at = card.querySelector('#vpScheduleAt')?.value || '';
          persistDraft();
        };
        card.querySelector('#vpPrev3').onclick = () => { syncModDraft(); draft.step = 3; renderStep(); };
        card.querySelector('#vpScheduleSave').onclick = async () => {
          syncModDraft();
          if (!draft.scheduled_at) { toast(_T('اختر موعد الجدولة أولاً', 'Pick a schedule date/time')); return; }
          await createAndLaunchSession(false);
        };
        card.querySelector('#vpGoCountdown').onclick = () => {
          syncModDraft();
          runCountdownAndLaunch();
        };
      }
    };

    const buildSessionPayload = (isLive) => {
      const nowIso = new Date().toISOString();
      const blockedWords = draft.blocked_words_text.split(',').map(w => w.trim()).filter(Boolean);
      return {
        stage_id: isPersonal ? null : stage.id,
        identity_type: isPersonal ? 'personal' : 'stage',
        host_user_id: isPersonal ? uid() : null,
        created_by: uid(),
        title: draft.title || 'Live',
        description: draft.topic || null,
        status: isLive ? 'live' : 'scheduled',
        provider: 'webrtc',
        privacy: draft.privacy,
        broadcast_mode: draft.broadcast_mode,
        topic: draft.topic,
        pinned_goal: draft.pinned_goal || null,
        save_replay: !!draft.save_replay,
        scheduled_at: draft.scheduled_at ? new Date(draft.scheduled_at).toISOString() : null,
        started_at: isLive ? nowIso : null,
        viewer_count: 0,
        moderation_settings: {
          allow_comments: draft.allow_comments,
          followers_only_chat: draft.followers_only_chat,
          slow_mode_seconds: draft.slow_mode_seconds,
          auto_filter: draft.auto_filter,
          blocked_words: blockedWords,
          allow_reactions: draft.allow_reactions,
          allow_guest_requests: draft.allow_guest_requests
        },
        settings: { ...(s.settings || {}), cover_url: draft.cover_url || null, privacy: draft.privacy },
        updated_at: nowIso
      };
    };

    const isCreatingLock = { active: false };
    const createAndLaunchSession = async (isLive) => {
      if (isCreatingLock.active) return;
      isCreatingLock.active = true;
      try {
      const payload = buildSessionPayload(isLive);
      const basePayload = {
        stage_id: payload.stage_id,
        identity_type: payload.identity_type,
        host_user_id: payload.host_user_id,
        created_by: payload.created_by,
        title: payload.title,
        description: payload.description,
        status: payload.status,
        provider: 'webrtc',
        scheduled_at: payload.scheduled_at,
        started_at: payload.started_at,
        viewer_count: 0,
        settings: { ...payload.settings, broadcast_mode: draft.broadcast_mode, topic: draft.topic, pinned_goal: draft.pinned_goal, save_replay: draft.save_replay, moderation_settings: payload.moderation_settings },
        updated_at: payload.updated_at
      };
      const isMissingColErr = (err) => {
        const msg = String(err?.message || err || '');
        return err?.status === 400 && /column|schema|could not find|PGRST204/i.test(msg);
      };
      let saved = null;
      if (_proColsSupported !== false) {
        try {
          const rows = await api('/rest/v1/vy_stage_live_sessions', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify(payload) });
          saved = Array.isArray(rows) ? rows[0] : rows;
          detectProCols(saved);
        } catch (err) {
          if (!isMissingColErr(err)) throw err;
          _proColsSupported = false;
          // Retry with basePayload; if identity_type/host_user_id also absent on legacy schema, strip them for Stage only
          try {
            const rows = await api('/rest/v1/vy_stage_live_sessions', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify(basePayload) });
            saved = Array.isArray(rows) ? rows[0] : rows;
          } catch (err2) {
            if (!isPersonal && isMissingColErr(err2)) {
              const legacy = { ...basePayload };
              delete legacy.identity_type;
              delete legacy.host_user_id;
              const rows = await api('/rest/v1/vy_stage_live_sessions', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify(legacy) });
              saved = Array.isArray(rows) ? rows[0] : rows;
            } else {
              throw err2;
            }
          }
        }
      } else {
        try {
          const rows = await api('/rest/v1/vy_stage_live_sessions', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify(basePayload) });
          saved = Array.isArray(rows) ? rows[0] : rows;
        } catch (err2) {
          if (!isPersonal && isMissingColErr(err2)) {
            const legacy = { ...basePayload };
            delete legacy.identity_type;
            delete legacy.host_user_id;
            const rows = await api('/rest/v1/vy_stage_live_sessions', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify(legacy) });
            saved = Array.isArray(rows) ? rows[0] : rows;
          } else {
            throw err2;
          }
        }
      }

      if (saved && draft.privacy === 'specific_followers' && draft.allowed_viewers.length) {
        const avRows = draft.allowed_viewers.map(u => ({ session_id: saved.id, user_id: u }));
        await api('/rest/v1/vy_stage_live_allowed_viewers', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' }, body: JSON.stringify(avRows) }).catch(() => {});
      }

      try { localStorage.removeItem(draftKey); } catch {}
      if (isLive && saved) {
        const reusedStream = previewStream;
        previewStream = null;
        if (eqRaf) cancelAnimationFrame(eqRaf);
        if (previewAudioCtx) { try { previewAudioCtx.close(); } catch {} previewAudioCtx = null; }
        shell.remove();
        openLiveStudio(stage, { ...saved, _draft: draft, _initialStream: reusedStream }, onSaved);
      } else {
        cleanupStream();
        shell.remove();
        toast(_T('تمت جدولة البث بنجاح', 'Broadcast scheduled'));
        onSaved?.();
      }
      } finally {
        isCreatingLock.active = false;
      }
    };

    const runCountdownAndLaunch = () => {
      let count = 5;
      const ov = document.createElement('div');
      ov.className = 'vys-countdown-overlay';
      ov.innerHTML = `
        <div>
          <div style="font-size:14px;color:#cfc6ff;margin-bottom:16px">${_esc(_T('سيتم بدء البث المباشر خلال...', 'Going live in...'))}</div>
          <div class="vys-countdown-ring" id="vpCdNum">5</div>
          <div style="margin-top:18px;font-size:13px;color:#b8afd9">${_esc(_T('استعد للبث!', 'Get ready!'))}</div>
          <button type="button" class="btn ghost" id="vpCdCancel" style="margin-top:18px">${_esc(_T('إلغاء', 'Cancel'))}</button>
        </div>
      `;
      document.body.appendChild(ov);
      let canceled = false;
      const numEl = ov.querySelector('#vpCdNum');
      const iv = setInterval(async () => {
        if (canceled) return;
        count--;
        if (count > 0) {
          numEl.textContent = String(count);
        } else if (count === 0) {
          numEl.textContent = '0';
          numEl.style.fontSize = '38px';
        } else {
          clearInterval(iv);
          ov.remove();
          try { await createAndLaunchSession(true); }
          catch (err) { toast(String(err?.message || err)); }
        }
      }, 950);
      ov.querySelector('#vpCdCancel').onclick = () => { canceled = true; clearInterval(iv); ov.remove(); };
    };

    renderStep();
  }

  /* ---------------- Audio-Only Canvas+Audio Replay Stream Helper ---------------- */
  function createAudioCanvasStream(audioStream, coverUrl, titleText) {
    const canvas = document.createElement('canvas');
    canvas.width = 720;
    canvas.height = 720;
    const c2d = canvas.getContext('2d');
    let bgImg = null;
    if (coverUrl) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => { bgImg = img; };
      img.src = coverUrl;
    }
    let phase = 0;
    const iv = setInterval(() => {
      if (!c2d) return;
      phase += 0.18;
      if (bgImg) {
        c2d.drawImage(bgImg, 0, 0, canvas.width, canvas.height);
        c2d.fillStyle = 'rgba(10, 8, 22, 0.55)';
        c2d.fillRect(0, 0, canvas.width, canvas.height);
      } else {
        const g = c2d.createLinearGradient(0, 0, canvas.width, canvas.height);
        g.addColorStop(0, '#140f28');
        g.addColorStop(1, '#2a1854');
        c2d.fillStyle = g;
        c2d.fillRect(0, 0, canvas.width, canvas.height);
      }
      // Animated equalizer bars
      const bars = 11;
      const barW = 14;
      const gap = 10;
      const totalW = bars * barW + (bars - 1) * gap;
      const startX = (canvas.width - totalW) / 2;
      const baseY = canvas.height / 2 + 20;
      c2d.fillStyle = '#35d0d8';
      for (let i = 0; i < bars; i++) {
        const h = 24 + Math.round(Math.abs(Math.sin(phase + i * 0.55)) * 74);
        c2d.fillRect(startX + i * (barW + gap), baseY - h, barW, h);
      }
      c2d.fillStyle = '#ffffff';
      c2d.font = 'bold 28px system-ui, sans-serif';
      c2d.textAlign = 'center';
      c2d.fillText(String(titleText || 'VYBORA Audio Live').slice(0, 42), canvas.width / 2, baseY + 65);
    }, 66);
    const vidStream = canvas.captureStream ? canvas.captureStream(15) : new MediaStream();
    const combined = new MediaStream([
      ...vidStream.getVideoTracks(),
      ...(audioStream ? audioStream.getAudioTracks() : [])
    ]);
    return {
      stream: combined,
      stop() {
        clearInterval(iv);
        vidStream.getTracks().forEach(t => { try { t.stop(); } catch {} });
      }
    };
  }

  /* ---------------- Step 5: TikTok-Style Broadcaster Live Studio ---------------- */
  async function openLiveStudio(stage, session, onEnded = null) {
    const { api, toast, uid, myName } = ctx();
    const draft = session._draft || {};
    const hasProCols = _proColsSupported === true || (session && ('peak_viewers' in session || 'privacy' in session || 'broadcast_mode' in session));
    const modSettings = session.moderation_settings || session.settings?.moderation_settings || draft || {};
    const mode = session.broadcast_mode || session.settings?.broadcast_mode || draft.broadcast_mode || 'video';
    const audioCoverUrl = session.settings?.cover_url || draft.cover_url || stage.cover_url || '';
    let facingMode = draft.facingMode || 'user';
    let mirrored = draft.mirrored ?? true;
    let micEnabled = true;
    let camEnabled = mode === 'video';
    let stream = session._initialStream || null;
    const peers = new Map();
    const mutedUsers = new Set();
    const kickedUsers = new Set();
    const modUsers = new Set();
    const guestQueue = [];
    const startedAt = Date.now();
    let timerIv = null;
    let channel = null;
    let peakViewers = 0;
    let filteredCount = 0;
    let mediaRecorder = null;
    let audioCanvasRec = null;
    let studioAudioCtx = null;
    let studioEqRaf = null;
    const recordedChunks = [];

    const host = document.createElement('div');
    host.className = 'vys-live-stage-overlay';
    host.innerHTML = `
      <div class="vys-live-video-wrap">
        ${mode === 'video'
          ? `<video id="vyStudioVideo" class="${mirrored && facingMode === 'user' ? 'mirrored' : ''} vys-filter-${_esc(draft.filter || 'none')}" autoplay muted playsinline></video>`
          : `${audioCoverUrl ? `<img src="${_esc(audioCoverUrl)}" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0.45">` : ''}
             <div style="position:relative;z-index:2;text-align:center;padding:18px;background:rgba(10,8,20,.55);border-radius:18px;backdrop-filter:blur(8px)"><div class="vys-eq-waves" id="vyStudioEq">${'<i></i>'.repeat(11)}</div><div style="margin-top:8px;font-weight:800">${_esc(stage.name)} · Audio Live</div></div>`}
        <div class="vys-live-hud-top">
          <div class="vys-live-hud-left">
            <span class="vys-live-badge">LIVE</span>
            <span style="font-size:12px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:140px">${_esc(session.title || stage.name)}</span>
            <span id="vyStudioConn" style="font-size:11px;color:#35d0d8">${_esc(_T('متصل', 'Connected'))}</span>
          </div>
          <div class="vys-live-hud-right">
            <span class="vys-live-timer" id="vyStudioTimer">00:00:00</span>
            <span class="vys-live-viewers-pill" id="vyStudioViewers">${svg(ICONS.eye, 14)} <span>0</span></span>
          </div>
        </div>
        ${session.pinned_goal ? `<div class="vys-live-goal-banner">🎯 ${_esc(session.pinned_goal)}</div>` : ''}
        <div class="vys-hearts-layer" id="vyStudioHearts"></div>
        <div class="vys-live-chat-overlay" id="vyStudioChat"><div id="vyStudioPinnedMsg"></div></div>
      </div>
      <div class="vys-live-controls-bar">
        ${mode === 'video' ? `<button type="button" class="vys-studio-btn" id="vyStudioFlip" title="${_esc(_T('تبديل الكاميرا', 'Switch camera'))}">${svg(ICONS.flip, 20)}</button>` : ''}
        <button type="button" class="vys-studio-btn" id="vyStudioMic" title="${_esc(_T('كتم/تشغيل الميكروفون', 'Mute/unmute mic'))}">${svg(ICONS.mic, 20)}</button>
        ${mode === 'video' ? `<button type="button" class="vys-studio-btn" id="vyStudioCam" title="${_esc(_T('تشغيل/إيقاف الكاميرا', 'Camera on/off'))}">${svg(ICONS.cam, 20)}</button>` : ''}
        <button type="button" class="vys-studio-btn" id="vyStudioGuests" title="${_esc(_T('طلبات الضيوف', 'Guest requests'))}">${svg(ICONS.shield, 20)}</button>
        <button type="button" class="vys-studio-btn end" id="vyStudioEnd">${svg(ICONS.phoneOff, 17)} ${_esc(_T('إنهاء البث', 'End live'))}</button>
      </div>
    `;
    document.body.appendChild(host);

    const videoEl = host.querySelector('#vyStudioVideo');
    const videoWrapEl = host.querySelector('.vys-live-video-wrap');
    const chatEl = host.querySelector('#vyStudioChat');
    const pinnedEl = host.querySelector('#vyStudioPinnedMsg');
    const heartsEl = host.querySelector('#vyStudioHearts');
    const viewersEl = host.querySelector('#vyStudioViewers span');
    const connEl = host.querySelector('#vyStudioConn');
    const timerEl = host.querySelector('#vyStudioTimer');

    const rxCtrl = window.VYBORA_LIVE_REACTIONS?.createController?.({
      hostEl: host,
      videoWrap: videoWrapEl,
      session,
      stage,
      isHost: true,
      channelRef: () => channel,
      getUser: () => ({ id: uid(), name: myName() }),
      guestQueue,
      onApproveGuest: (g) => {
        g.status = 'accepted';
        channel?.send('guest_approved', { userId: g.userId });
        toast(`${_T('تمت الموافقة على', 'Approved')} ${g.name}`);
      },
      onRejectGuest: (_g, idx) => {
        guestQueue.splice(idx, 1);
      },
      api,
      toast
    }) || null;

    const spawnHeart = () => {
      if (!heartsEl) return;
      const h = document.createElement('span');
      h.className = 'vys-float-heart';
      h.textContent = ['💜', '❤️', '🔥', '✨'][Math.floor(Math.random() * 4)];
      h.style.right = (8 + Math.random() * 34) + 'px';
      heartsEl.appendChild(h);
      setTimeout(() => h.remove(), 2200);
    };

    const logAudit = (action, targetUserId = null, details = {}) => {
      api('/rest/v1/vy_stage_live_audit_log', {
        method: 'POST',
        headers: { Prefer: 'return=minimal' },
        body: JSON.stringify({ session_id: session.id, actor_user_id: uid(), action, target_user_id: targetUserId, details })
      }).catch(() => {});
    };

    const openModPopover = (commenter) => {
      if (!commenter?.userId) return;
      BR.modal(`
        <div class="modal-head"><h3>${_esc(_T('أدوات المشرف', 'Moderation Tools'))}</h3><button type="button" class="iconbtn" onclick="VYBORA_STAGE.closeModal()">${svg(ICONS.close, 18)}</button></div>
        <p class="small muted">${_esc(commenter.name)}</p>
        <div class="post-menu" style="display:grid;gap:8px">
          <button type="button" class="btn secondary" id="vmPin">📌 ${_esc(_T('تثبيت التعليق', 'Pin comment'))}</button>
          <button type="button" class="btn secondary" id="vmMute">🔇 ${_esc(_T('منع من التعليق فقط', 'Mute from commenting'))}</button>
          <button type="button" class="btn secondary" id="vmMod">⭐ ${_esc(_T('تعيين كمشرف للبث', 'Assign as Live Moderator'))}</button>
          <button type="button" class="btn danger" id="vmKick">🚫 ${_esc(_T('حظر وطرد من البث', 'Kick & block from live'))}</button>
        </div>
      `);
      document.getElementById('vmPin').onclick = () => {
        if (pinnedEl) pinnedEl.innerHTML = `<div class="vys-pinned-comment">📌 <b>${_esc(commenter.name)}:</b> ${_esc(commenter.text)}</div>`;
        channel?.send('pin_comment', { name: commenter.name, text: commenter.text });
        logAudit('pin_comment', commenter.userId, { text: commenter.text });
        BR.closeModal();
      };
      document.getElementById('vmMute').onclick = () => {
        mutedUsers.add(commenter.userId);
        channel?.send('user_muted', { userId: commenter.userId });
        api('/rest/v1/vy_stage_live_moderators?on_conflict=session_id,user_id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ session_id: session.id, user_id: commenter.userId, assigned_by: uid(), is_moderator: false, is_muted: true }) }).catch(() => {});
        logAudit('mute_user', commenter.userId);
        toast(_T('تم منع المستخدم من التعليق', 'User muted'));
        BR.closeModal();
      };
      document.getElementById('vmMod').onclick = () => {
        modUsers.add(commenter.userId);
        channel?.send('user_mod', { userId: commenter.userId });
        api('/rest/v1/vy_stage_live_moderators?on_conflict=session_id,user_id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ session_id: session.id, user_id: commenter.userId, assigned_by: uid(), is_moderator: true }) }).catch(() => {});
        logAudit('assign_moderator', commenter.userId);
        toast(_T('تم تعيينه مشرفاً للبث', 'Assigned as moderator'));
        BR.closeModal();
      };
      document.getElementById('vmKick').onclick = () => {
        kickedUsers.add(commenter.userId);
        channel?.send('viewer_kicked', { userId: commenter.userId });
        api('/rest/v1/vy_stage_live_moderators?on_conflict=session_id,user_id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ session_id: session.id, user_id: commenter.userId, assigned_by: uid(), is_moderator: false, is_kicked: true }) }).catch(() => {});
        logAudit('kick_user', commenter.userId);
        toast(_T('تم طرد المستخدم وحظره من البث', 'User kicked from live'));
        BR.closeModal();
      };
    };

    const appendChat = (author, text, meta = {}) => {
      const row = document.createElement('div');
      row.className = 'vys-live-chat-msg';
      if (meta.userId) row.style.cursor = 'pointer';
      row.innerHTML = `<b>${_esc(author)}</b>${meta.isMod ? '<span class="vys-pill" style="font-size:9px;padding:1px 5px;margin-inline-end:4px">MOD</span>' : ''}<span>${_esc(text)}</span>`;
      if (meta.userId) row.onclick = () => openModPopover({ userId: meta.userId, name: author, text });
      chatEl.appendChild(row);
      chatEl.scrollTop = chatEl.scrollHeight;
    };

    const syncViewerCount = () => {
      const count = peers.size;
      if (count > peakViewers) peakViewers = count;
      if (viewersEl) viewersEl.textContent = String(count);
      channel?.send('viewer_count', { count });
      const patchBody = hasProCols ? { viewer_count: count, peak_viewers: peakViewers } : { viewer_count: count };
      api(`/rest/v1/vy_stage_live_sessions?id=eq.${encodeURIComponent(session.id)}`, {
        method: 'PATCH',
        headers: { Prefer: 'return=minimal' },
        body: JSON.stringify(patchBody)
      }).catch(() => {});
    };

    if (!stream) {
      try {
        stream = await navigator.mediaDevices.getUserMedia(mode === 'video' ? { video: { facingMode }, audio: true } : { video: false, audio: true });
      } catch (e) {
        toast(_T('تعذر الوصول للكاميرا/الميكروفون', 'Camera/Mic denied'));
        host.remove();
        return;
      }
    }
    if (videoEl && mode === 'video') videoEl.srcObject = stream;
    if (mode === 'audio') {
      const studioEqEl = host.querySelector('#vyStudioEq');
      if (studioEqEl) {
        try {
          studioAudioCtx = new (window.AudioContext || window.webkitAudioContext)();
          const src = studioAudioCtx.createMediaStreamSource(stream);
          const an = studioAudioCtx.createAnalyser();
          an.fftSize = 32;
          src.connect(an);
          const data = new Uint8Array(an.frequencyBinCount);
          const bars = studioEqEl.querySelectorAll('i');
          const tick = () => {
            if (!studioAudioCtx) return;
            an.getByteFrequencyData(data);
            bars.forEach((b, idx) => {
              const v = data[idx % data.length] || 0;
              b.style.height = Math.max(8, Math.round((v / 255) * 40)) + 'px';
            });
            studioEqRaf = requestAnimationFrame(tick);
          };
          tick();
        } catch {}
      }
    }

    if ((session.save_replay || session.settings?.save_replay || draft.save_replay) && window.MediaRecorder) {
      try {
        let recStream = stream;
        if (mode === 'audio') {
          audioCanvasRec = createAudioCanvasStream(stream, audioCoverUrl, session.title || stage.name);
          recStream = audioCanvasRec.stream;
        }
        const mime = ['video/webm;codecs=vp8,opus', 'video/webm'].find(m => MediaRecorder.isTypeSupported?.(m));
        mediaRecorder = mime ? new MediaRecorder(recStream, { mimeType: mime }) : new MediaRecorder(recStream);
        mediaRecorder.ondataavailable = (e) => { if (e.data?.size) recordedChunks.push(e.data); };
        mediaRecorder.start(2000);
      } catch {}
    }

    timerIv = setInterval(() => {
      const sec = Math.floor((Date.now() - startedAt) / 1000);
      const h = String(Math.floor(sec / 3600)).padStart(2, '0');
      const m = String(Math.floor((sec % 3600) / 60)).padStart(2, '0');
      const s = String(sec % 60).padStart(2, '0');
      timerEl.textContent = `${h}:${m}:${s}`;
    }, 1000);

    channel = openLiveChannel(session.id, {
      onStatus(st) {
        if (connEl) connEl.textContent = st === 'connected' ? _T('متصل', 'Connected') : _T('إعادة الاتصال...', 'Reconnecting...');
      },
      async onEvent(ev, data) {
        if (ev === 'viewer_join' && data.viewerId) {
          if (data.userId && kickedUsers.has(data.userId)) {
            channel.send('viewer_kicked', { userId: data.userId });
            return;
          }
          const vid = String(data.viewerId);
          if (peers.has(vid)) { try { peers.get(vid).close(); } catch {} peers.delete(vid); }
          const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
          peers.set(vid, pc);
          stream.getTracks().forEach(t => pc.addTrack(t, stream));
          pc.onicecandidate = (e) => {
            if (e.candidate) channel.send('webrtc_ice', { to: vid, from: 'broadcaster', candidate: e.candidate.toJSON ? e.candidate.toJSON() : e.candidate });
          };
          pc.onconnectionstatechange = () => {
            if (['failed', 'closed', 'disconnected'].includes(pc.connectionState)) { peers.delete(vid); syncViewerCount(); }
          };
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          channel.send('webrtc_offer', { to: vid, sdp: offer });
          syncViewerCount();
        } else if (ev === 'viewer_leave' && data.viewerId) {
          const pc = peers.get(String(data.viewerId));
          if (pc) { try { pc.close(); } catch {} peers.delete(String(data.viewerId)); syncViewerCount(); }
        } else if (ev === 'webrtc_answer' && data.from && data.sdp) {
          const pc = peers.get(String(data.from));
          if (pc && !pc.currentRemoteDescription) await pc.setRemoteDescription(new RTCSessionDescription(data.sdp)).catch(() => {});
        } else if (ev === 'webrtc_ice' && data.from && data.to === 'broadcaster' && data.candidate) {
          const pc = peers.get(String(data.from));
          if (pc) await pc.addIceCandidate(new RTCIceCandidate(data.candidate)).catch(() => {});
        } else if (ev === 'live_comment' && data.text) {
          if (data.userId && (mutedUsers.has(data.userId) || kickedUsers.has(data.userId))) return;
          if (isCommentBlocked(data.text, modSettings)) { filteredCount++; return; }
          appendChat(data.name || _T('مشاهد', 'Viewer'), data.text, { userId: data.userId, isMod: modUsers.has(data.userId) });
        } else if (ev === 'live_heart') {
          spawnHeart();
        } else if (ev === 'live_reaction_tap' || ev === 'reaction_visibility_changed') {
          rxCtrl?.handleEvent?.(ev, data);
        } else if (ev === 'guest_request' && data.userId) {
          if (!guestQueue.some(g => g.userId === data.userId)) {
            guestQueue.push({ userId: data.userId, name: data.name || 'Viewer' });
            toast(`${data.name || 'Viewer'} ${_T('يطلب الانضمام كضيف', 'requested to co-host')}`);
          }
        }
      }
    });

    host.querySelector('#vyStudioMic').onclick = () => {
      micEnabled = !micEnabled;
      stream.getAudioTracks().forEach(t => { t.enabled = micEnabled; });
      const b = host.querySelector('#vyStudioMic');
      b.classList.toggle('off', !micEnabled);
      b.innerHTML = svg(micEnabled ? ICONS.mic : ICONS.micOff, 20);
    };

    host.querySelector('#vyStudioCam')?.addEventListener('click', () => {
      camEnabled = !camEnabled;
      stream.getVideoTracks().forEach(t => { t.enabled = camEnabled; });
      const b = host.querySelector('#vyStudioCam');
      b.classList.toggle('off', !camEnabled);
      b.innerHTML = svg(camEnabled ? ICONS.cam : ICONS.camOff, 20);
    });

    host.querySelector('#vyStudioFlip')?.addEventListener('click', async () => {
      const prevMode = facingMode;
      facingMode = facingMode === 'user' ? 'environment' : 'user';
      try {
        const oldTrack = stream?.getVideoTracks()[0];
        if (oldTrack) { stream.removeTrack(oldTrack); try { oldTrack.stop(); } catch {} }
        const nextStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode }, audio: false });
        const newTrack = nextStream.getVideoTracks()[0];
        if (!newTrack) return;
        newTrack.enabled = camEnabled;
        stream?.addTrack(newTrack);
        if (videoEl) { videoEl.srcObject = stream; videoEl.classList.toggle('mirrored', mirrored && facingMode === 'user'); }
        peers.forEach(pc => {
          const sender = pc.getSenders().find(s => s.track && s.track.kind === 'video');
          if (sender) sender.replaceTrack(newTrack).catch(() => {});
        });
      } catch {
        facingMode = prevMode;
        toast(_T('لا يمكن تبديل الكاميرا', 'Cannot switch camera'));
      }
    });

    host.querySelector('#vyStudioGuests').onclick = () => {
      if (rxCtrl?.openDrawer) {
        rxCtrl.openDrawer('analytics');
        return;
      }
      BR.modal(`
        <div class="modal-head"><h3>${_esc(_T('طلبات الضيوف', 'Guest / Co-Host Queue'))}</h3><button type="button" class="iconbtn" onclick="VYBORA_STAGE.closeModal()">${svg(ICONS.close, 18)}</button></div>
        <div class="vys-list">${guestQueue.length ? guestQueue.map((g, idx) => `<div class="vys-item"><div class="meta"><b>${_esc(g.name)}</b></div><button type="button" class="btn" data-approve-guest="${idx}">${_esc(_T('قبول', 'Approve'))}</button></div>`).join('') : `<div class="vys-empty">${_esc(_T('لا توجد طلبات حالياً', 'No guest requests'))}</div>`}</div>
      `);
      document.querySelectorAll('[data-approve-guest]').forEach(b => {
        b.onclick = () => {
          const g = guestQueue[Number(b.dataset.approveGuest)];
          if (g) { channel?.send('guest_approved', { userId: g.userId }); toast(`${_T('تمت الموافقة على', 'Approved')} ${g.name}`); }
          BR.closeModal();
        };
      });
    };

    // Heartbeat keeps live session fresh against TTL cleanup on crashes/network drops
    let studioEnded = false;
    const heartbeatIv = setInterval(() => {
      if (studioEnded) return;
      const nowIso = new Date().toISOString();
      api(`/rest/v1/vy_stage_live_sessions?id=eq.${encodeURIComponent(session.id)}`, {
        method: 'PATCH',
        headers: { Prefer: 'return=minimal' },
        body: JSON.stringify({ updated_at: nowIso, viewer_count: viewerCount })
      }).catch(() => {});
    }, 25000);

    // Notify badges immediately that this live session is active
    try { window.dispatchEvent(new CustomEvent('vy:live-state-changed', { detail: { sessionId: session.id, status: 'live', stageId: stage?.isPersonal ? null : stage?.id, hostUserId: BR?.state?.user?.id || null } })); } catch {}

    function sendEndKeepalive(endedAtIso) {
      try {
        const base = BR?.supabaseUrl || '';
        const key = BR?.supabaseKey || '';
        const token = BR?.state?.session?.access_token || key;
        if (!base || !key) return;
        fetch(`${base}/rest/v1/vy_stage_live_sessions?id=eq.${encodeURIComponent(session.id)}`, {
          method: 'PATCH',
          keepalive: true,
          headers: {
            apikey: key,
            Authorization: 'Bearer ' + token,
            'Content-Type': 'application/json',
            Prefer: 'return=minimal'
          },
          body: JSON.stringify({ status: 'ended', ended_at: endedAtIso, updated_at: endedAtIso, viewer_count: 0 })
        }).catch(() => {});
      } catch {}
    }

    const onPageHide = () => {
      if (studioEnded) return;
      studioEnded = true;
      clearInterval(heartbeatIv);
      clearInterval(timerIv);
      try { channel?.send('live_ended', {}); } catch {}
      try { channel?.close(); } catch {}
      try { stream?.getTracks().forEach(t => { try { t.stop(); } catch {} }); } catch {}
      sendEndKeepalive(new Date().toISOString());
    };
    window.addEventListener('pagehide', onPageHide, { once: true });

    host.querySelector('#vyStudioEnd').onclick = async () => {
      if (studioEnded) return;
      const endBtn = host.querySelector('#vyStudioEnd');
      if (endBtn && endBtn.dataset.ending === '1') return;
      if (endBtn) endBtn.dataset.ending = '1';

      let ok = false;
      try {
        ok = BR.vyConfirm
          ? await BR.vyConfirm(_T('هل تريد إنهاء البث المباشر الآن؟', 'End this live broadcast now?'))
          : confirm(_T('هل تريد إنهاء البث المباشر الآن؟', 'End this live broadcast now?'));
      } catch {
        ok = confirm(_T('هل تريد إنهاء البث المباشر الآن؟', 'End this live broadcast now?'));
      }
      if (!ok) {
        if (endBtn) delete endBtn.dataset.ending;
        return;
      }

      studioEnded = true;
      window.removeEventListener('pagehide', onPageHide);
      if (endBtn) { endBtn.disabled = true; }
      const durationStr = timerEl?.textContent || '00:00:00';
      const endedAt = new Date().toISOString();

      try {
        clearInterval(heartbeatIv);
        clearInterval(timerIv);
        if (studioEqRaf) cancelAnimationFrame(studioEqRaf);
        if (studioAudioCtx) { try { studioAudioCtx.close(); } catch {} studioAudioCtx = null; }
        try { channel?.send('live_ended', {}); } catch {}
        try { channel?.close(); } catch {}
        peers.forEach(pc => { try { pc.close(); } catch {} });
        peers.clear();

        if (mediaRecorder && mediaRecorder.state !== 'inactive') {
          await new Promise(resolve => {
            const t = setTimeout(resolve, 900);
            mediaRecorder.addEventListener('stop', () => { clearTimeout(t); resolve(); }, { once: true });
            try { mediaRecorder.stop(); } catch { clearTimeout(t); resolve(); }
          });
        }
      } finally {
        if (audioCanvasRec) { try { audioCanvasRec.stop(); } catch {} audioCanvasRec = null; }
        try { rxCtrl?.destroy?.(); } catch {}
        try { stream?.getTracks().forEach(t => { try { t.stop(); } catch {} }); } catch {}
        if (videoEl) { try { videoEl.pause?.(); videoEl.srcObject = null; } catch {} }
        try { host.remove(); } catch {}
      }

      const endBody = {
        status: 'ended',
        ended_at: endedAt,
        updated_at: endedAt,
        viewer_count: 0,
        ...(hasProCols ? { peak_viewers: peakViewers } : {})
      };
      // Notify UI immediately so live rings/pills disappear without waiting for DB round-trip
      try { window.dispatchEvent(new CustomEvent('vy:live-state-changed', { detail: { sessionId: session.id, status: 'ended', stageId: stage?.isPersonal ? null : stage?.id, hostUserId: BR?.state?.user?.id || null } })); } catch {}

      // Persist end state with retry + keepalive fallback
      api(`/rest/v1/vy_stage_live_sessions?id=eq.${encodeURIComponent(session.id)}`, {
        method: 'PATCH',
        headers: { Prefer: 'return=minimal' },
        body: JSON.stringify(endBody)
      }).catch(async () => {
        try {
          await api(`/rest/v1/vy_stage_live_sessions?id=eq.${encodeURIComponent(session.id)}`, {
            method: 'PATCH',
            headers: { Prefer: 'return=minimal' },
            body: JSON.stringify({ status: 'ended', ended_at: endedAt, updated_at: endedAt, viewer_count: 0 })
          });
        } catch {
          sendEndKeepalive(endedAt);
        }
      });

      showPostLiveSummary(stage, session, { durationStr, peakViewers, filteredCount, recordedChunks, hasProCols, onEnded });
    };
  }

  function showPostLiveSummary(stage, session, { durationStr, peakViewers, filteredCount, recordedChunks, hasProCols, onEnded }) {
    const { api, toast, uid } = ctx();
    const hasReplay = recordedChunks && recordedChunks.length > 0;
    BR.modal(`
      <div class="modal-head"><h3>${_esc(_T('ملخص البث المباشر', 'Post-Live Summary'))}</h3><button type="button" class="iconbtn" id="plSumClose">${svg(ICONS.close, 18)}</button></div>
      <div class="vys-stats" style="margin-top:8px">
        <div class="vys-stat" style="background:var(--surface2);border-color:var(--line)"><b style="color:var(--text)">${_esc(durationStr)}</b><span>${_esc(_T('المدة', 'Duration'))}</span></div>
        <div class="vys-stat" style="background:var(--surface2);border-color:var(--line)"><b style="color:var(--text)">${peakViewers}</b><span>${_esc(_T('ذروة المشاهدين', 'Peak Viewers'))}</span></div>
        <div class="vys-stat" style="background:var(--surface2);border-color:var(--line)"><b style="color:var(--text)">${filteredCount}</b><span>${_esc(_T('تعليقات محجوبة', 'Filtered Comments'))}</span></div>
      </div>
      <div class="modal-actions" style="display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end;margin-top:14px">
        ${hasReplay ? `<button type="button" class="btn secondary" id="plDownloadReplay">${_esc(_T('تحميل الفيديو', 'Download Video'))}</button>` : ''}
        ${hasReplay ? `<button type="button" class="btn" id="plPublishReplay">${_esc(stage?.isPersonal ? _T('نشر كفيديو في ملفك الشخصي', 'Publish Replay to Profile') : _T('نشر كفيديو في المسرح', 'Publish Replay to Stage'))}</button>` : ''}
        <button type="button" class="btn secondary" id="plDoneBtn">${_esc(_T('إغلاق', 'Close'))}</button>
      </div>
    `);
    document.getElementById('plSumClose').onclick = () => { BR.closeModal(); onEnded?.(); };
    document.getElementById('plDoneBtn').onclick = () => { BR.closeModal(); onEnded?.(); };
    document.getElementById('plDownloadReplay')?.addEventListener('click', () => {
      try {
        const blob = new Blob(recordedChunks, { type: 'video/webm' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `vybora-live-${session.id || Date.now()}.webm`;
        document.body.appendChild(a);
        a.click();
        setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
      } catch (err) { toast(String(err?.message || err)); }
    });
    document.getElementById('plPublishReplay')?.addEventListener('click', async (e) => {
      const btn = e.target;
      btn.disabled = true;
      try {
        const blob = new Blob(recordedChunks, { type: 'video/webm' });
        const file = new File([blob], `${stage?.isPersonal ? 'personal' : 'stage'}-live-${session.id}.webm`, { type: 'video/webm' });
        toast(_T('جارٍ رفع الإعادة...', 'Uploading replay...'));
        const url = await BR.uploadMedia(file, stage?.isPersonal ? `personal-live/${uid()}/posts` : `stages/${stage.id}/posts`);
        const postBody = stage?.isPersonal
          ? {
              user_id: uid(),
              stage_id: null,
              content: `${session.title || 'Live Replay'}`,
              media_url: url,
              media_type: 'video/webm',
              privacy: 'public'
            }
          : {
              user_id: uid(),
              stage_id: stage.id,
              content: `${session.title || 'Live Replay'}`,
              media_url: url,
              media_type: 'video/webm',
              privacy: 'public',
              stage_visibility: 'public',
              content_kind: 'post',
              post_status: 'published',
              published_at: new Date().toISOString(),
              allow_comments: true
            };
        await api('/rest/v1/posts', {
          method: 'POST',
          headers: { Prefer: 'return=minimal' },
          body: JSON.stringify(postBody)
        });
        if (hasProCols) {
          api(`/rest/v1/vy_stage_live_sessions?id=eq.${encodeURIComponent(session.id)}`, {
            method: 'PATCH',
            headers: { Prefer: 'return=minimal' },
            body: JSON.stringify({ replay_url: url })
          }).catch(() => {});
        }
        toast(stage?.isPersonal
          ? _T('تم نشر الإعادة في ملفك الشخصي', 'Replay published to your profile')
          : _T('تم نشر الإعادة في فيديوهات المسرح', 'Replay published to Stage Videos'));
        BR.closeModal();
        onEnded?.();
      } catch (err) { toast(String(err?.message || err)); btn.disabled = false; }
    });
  }

  /* ---------------- Pro Viewer Interface ---------------- */
  function openLiveViewer(stage, session) {
    const { api, toast, uid, myName } = ctx();
    const myId = uid();
    const viewerId = (myId || 'anon') + '-' + Math.random().toString(36).slice(2, 8);
    const modSettings = session.moderation_settings || session.settings?.moderation_settings || {};
    const allowComments = modSettings.allow_comments !== false;
    const followersOnlyChat = !!modSettings.followers_only_chat;
    const allowReactions = modSettings.allow_reactions !== false;
    const slowSec = Number(modSettings.slow_mode_seconds || 0);
    let lastCommentAt = 0;
    let isMutedHere = false;
    const isPersonal = session.identity_type === 'personal' || !session.stage_id || !!stage?.isPersonal;
    let canChatAsFollower = !followersOnlyChat || (myId && (isPersonal ? (session.host_user_id === myId || session.created_by === myId) : stage?.owner_id === myId));
    let pc = null;
    let channel = null;
    let muted = false;

    if (followersOnlyChat && !canChatAsFollower && myId) {
      if (isPersonal && session.host_user_id) {
        api(`/rest/v1/follows?following_id=eq.${encodeURIComponent(session.host_user_id)}&follower_id=eq.${encodeURIComponent(myId)}&select=id&limit=1`)
          .then(r => { if (Array.isArray(r) && r.length) canChatAsFollower = true; })
          .catch(() => {});
      } else if (stage?.id) {
        api(`/rest/v1/vy_stage_followers?stage_id=eq.${encodeURIComponent(stage.id)}&user_id=eq.${encodeURIComponent(myId)}&status=eq.active&select=id&limit=1`)
          .then(r => { if (Array.isArray(r) && r.length) canChatAsFollower = true; })
          .catch(() => {});
      }
    }

    const host = document.createElement('div');
    host.className = 'vys-live-stage-overlay';
    host.innerHTML = `
      <div class="vys-live-video-wrap">
        <video id="vyViewerVideo" autoplay playsinline></video>
        <div id="vyViewerState" style="position:absolute;inset:0;display:grid;place-items:center;text-align:center;padding:24px;pointer-events:none">
          <div style="background:rgba(10,9,20,.78);padding:14px 20px;border-radius:16px;border:1px solid rgba(255,255,255,.15)">
            <b style="display:block;margin-bottom:4px">${_esc(session.title || stage?.name || 'Live')}</b>
            <span id="vyViewerStatusText" style="font-size:12px;color:#35d0d8">${_esc(_T('جاري الاتصال بالبث...', 'Connecting to live stream...'))}</span>
          </div>
        </div>
        <div class="vys-live-hud-top">
          <div class="vys-live-hud-left">
            <span class="vys-live-badge">LIVE</span>
            <span style="font-size:12px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:170px">${_esc(stage?.name || session.title || 'VYBORA Live')}</span>
          </div>
          <div class="vys-live-hud-right">
            <span class="vys-live-viewers-pill" id="vyViewerCount">${svg(ICONS.eye, 14)} <span>${Number(session.viewer_count) || 0}</span></span>
            <button type="button" class="vys-icon-pill" id="vyViewerClose" aria-label="Close">${svg(ICONS.close, 18)}</button>
          </div>
        </div>
        ${session.pinned_goal ? `<div class="vys-live-goal-banner">🎯 ${_esc(session.pinned_goal)}</div>` : ''}
        <div class="vys-hearts-layer" id="vyViewerHearts"></div>
        <div class="vys-live-chat-overlay" id="vyViewerChat"><div id="vyViewerPinnedMsg"></div></div>
      </div>
      <div class="vys-live-controls-bar">
        <button type="button" class="vys-studio-btn" id="vyViewerMute" title="${_esc(_T('كتم الصوت', 'Mute/Unmute'))}">${svg(ICONS.volOn, 20)}</button>
        <button type="button" class="vys-studio-btn" id="vyViewerFs" title="${_esc(_T('ملء الشاشة', 'Fullscreen'))}">${svg(ICONS.expand, 20)}</button>
        ${allowReactions ? `<button type="button" class="vys-studio-btn" id="vyViewerHeart" title="${_esc(_T('إعجاب', 'Send heart'))}">${svg(ICONS.heart, 20)}</button>` : ''}
        ${modSettings.allow_guest_requests ? `<button type="button" class="vys-studio-btn" id="vyViewerGuestReq" title="${_esc(_T('طلب ضيف', 'Request guest'))}">${svg(ICONS.mic, 20)}</button>` : ''}
        ${allowComments ? `<div class="vys-live-viewer-input"><input id="vyViewerCommentInput" placeholder="${_esc(_T('اكتب تعليقاً مباشراً...', 'Write a live comment...'))}"><button type="button" class="vys-studio-btn" id="vyViewerCommentSend">${svg(ICONS.send, 18)}</button></div>` : `<span class="small muted">${_esc(_T('التعليقات مغلقة', 'Comments disabled'))}</span>`}
      </div>
    `;
    document.body.appendChild(host);

    const videoEl = host.querySelector('#vyViewerVideo');
    const videoWrapEl = host.querySelector('.vys-live-video-wrap');
    const stateBox = host.querySelector('#vyViewerState');
    const statusText = host.querySelector('#vyViewerStatusText');
    const chatEl = host.querySelector('#vyViewerChat');
    const pinnedEl = host.querySelector('#vyViewerPinnedMsg');
    const heartsEl = host.querySelector('#vyViewerHearts');
    const countEl = host.querySelector('#vyViewerCount span');

    const viewerRxCtrl = window.VYBORA_LIVE_REACTIONS?.createController?.({
      hostEl: host,
      videoWrap: videoWrapEl,
      session,
      stage,
      isHost: false,
      channelRef: () => channel,
      getUser: () => ({ id: myId, name: myName() }),
      onRequestGuest: modSettings.allow_guest_requests ? () => {
        channel?.send('guest_request', { userId: myId, name: myName() });
        toast(_T('تم إرسال طلب الانضمام للمضيف', 'Guest request sent to host'));
      } : null,
      api,
      toast
    }) || null;

    const spawnHeart = () => {
      if (!heartsEl) return;
      const h = document.createElement('span');
      h.className = 'vys-float-heart';
      h.textContent = ['💜', '❤️', '🔥', '✨'][Math.floor(Math.random() * 4)];
      h.style.right = (8 + Math.random() * 34) + 'px';
      heartsEl.appendChild(h);
      setTimeout(() => h.remove(), 2200);
    };

    const appendChat = (author, text, isStage = false) => {
      const row = document.createElement('div');
      row.className = 'vys-live-chat-msg';
      row.innerHTML = `<b>${_esc(author)}</b>${isStage ? '<span class="vys-pill" style="font-size:9px;padding:1px 5px;margin-inline-end:5px">STAGE</span>' : ''}<span>${_esc(text)}</span>`;
      chatEl.appendChild(row);
      chatEl.scrollTop = chatEl.scrollHeight;
    };

    if (session.provider_playback_url && session.provider !== 'webrtc') {
      videoEl.src = session.provider_playback_url;
      videoEl.controls = true;
      videoEl.onplaying = () => { if (stateBox) stateBox.style.display = 'none'; };
    }

    channel = openLiveChannel(session.id, {
      onStatus(st) {
        if (st === 'connected') channel.send('viewer_join', { viewerId, userId: myId, name: myName() });
        else if (st === 'reconnecting' && statusText) statusText.textContent = _T('إعادة الاتصال...', 'Reconnecting...');
      },
      async onEvent(ev, data) {
        if (ev === 'webrtc_offer' && data.to === viewerId && data.sdp) {
          if (pc) { try { pc.close(); } catch {} }
          pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
          pc.ontrack = (e) => {
            if (e.streams && e.streams[0]) { videoEl.srcObject = e.streams[0]; if (stateBox) stateBox.style.display = 'none'; }
          };
          pc.onicecandidate = (e) => {
            if (e.candidate) channel.send('webrtc_ice', { to: 'broadcaster', from: viewerId, candidate: e.candidate.toJSON ? e.candidate.toJSON() : e.candidate });
          };
          await pc.setRemoteDescription(new RTCSessionDescription(data.sdp));
          const ans = await pc.createAnswer();
          await pc.setLocalDescription(ans);
          channel.send('webrtc_answer', { from: viewerId, sdp: ans });
        } else if (ev === 'webrtc_ice' && data.to === viewerId && data.candidate) {
          if (pc) await pc.addIceCandidate(new RTCIceCandidate(data.candidate)).catch(() => {});
        } else if (ev === 'viewer_count' && typeof data.count === 'number') {
          if (countEl) countEl.textContent = String(data.count);
        } else if (ev === 'live_comment' && data.text) {
          if (!isCommentBlocked(data.text, modSettings)) appendChat(data.name || _T('مشاهد', 'Viewer'), data.text, !!data.isStage);
        } else if (ev === 'pin_comment' && data.text && pinnedEl) {
          pinnedEl.innerHTML = `<div class="vys-pinned-comment">📌 <b>${_esc(data.name)}:</b> ${_esc(data.text)}</div>`;
        } else if (ev === 'live_heart') {
          spawnHeart();
        } else if (ev === 'live_reaction_tap' || ev === 'reaction_visibility_changed') {
          viewerRxCtrl?.handleEvent?.(ev, data);
        } else if (ev === 'user_muted' && data.userId === myId) {
          isMutedHere = true;
          toast(_T('تم منعك من التعليق في هذا البث', 'You were muted in this live'));
        } else if (ev === 'viewer_kicked' && data.userId === myId) {
          channel?.close();
          try { pc?.close(); } catch {}
          host.remove();
          toast(_T('تم إخراجك من البث المباشر', 'You were removed from this live broadcast'));
        } else if (ev === 'guest_approved' && data.userId === myId) {
          toast(_T('وافق المضيف على طلبك للانضمام!', 'Host approved your guest request!'));
        } else if (ev === 'live_ended') {
          if (stateBox) stateBox.style.display = 'grid';
          if (statusText) statusText.textContent = _T('انتهى البث المباشر', 'Broadcast has ended');
        }
      }
    });

    const sendComment = () => {
      if (isMutedHere) { toast(_T('تم منعك من التعليق', 'You are muted')); return; }
      if (!canChatAsFollower) { toast(_T('التعليقات للمتابعين فقط', 'Followers-only chat is enabled')); return; }
      const inp = host.querySelector('#vyViewerCommentInput');
      const text = (inp?.value || '').trim();
      if (!text) return;
      if (slowSec > 0 && (Date.now() - lastCommentAt) < slowSec * 1000) {
        toast(_T('يرجى الانتظار (الوضع البطيء)', 'Please wait (Slow Mode)'));
        return;
      }
      inp.value = '';
      lastCommentAt = Date.now();
      const actSt = window.VYBORA_STAGE_SOCIAL?.activeStage?.() || null;
      const author = actSt ? actSt.name : myName();
      const isStage = !!actSt;
      // Soft reject: show locally to sender if blocked, never broadcast to room
      if (isCommentBlocked(text, modSettings)) {
        appendChat(author, text, isStage);
        return;
      }
      appendChat(author, text, isStage);
      channel.send('live_comment', { userId: myId, name: author, text, isStage });
    };

    host.querySelector('#vyViewerCommentSend')?.addEventListener('click', sendComment);
    host.querySelector('#vyViewerCommentInput')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); sendComment(); } });
    host.querySelector('#vyViewerHeart')?.addEventListener('click', () => { spawnHeart(); channel.send('live_heart', {}); });
    host.querySelector('#vyViewerGuestReq')?.addEventListener('click', () => {
      channel.send('guest_request', { userId: myId, name: myName() });
      toast(_T('تم إرسال طلب الانضمام للمضيف', 'Guest request sent to host'));
    });
    host.querySelector('#vyViewerMute').onclick = () => {
      muted = !muted;
      videoEl.muted = muted;
      host.querySelector('#vyViewerMute').innerHTML = svg(muted ? ICONS.volOff : ICONS.volOn, 20);
    };
    host.querySelector('#vyViewerFs').onclick = () => {
      if (!document.fullscreenElement) host.requestFullscreen?.().catch(() => {});
      else document.exitFullscreen?.().catch(() => {});
    };
    host.querySelector('#vyViewerClose').onclick = () => {
      viewerRxCtrl?.destroy?.();
      channel?.send('viewer_leave', { viewerId });
      channel?.close();
      try { pc?.close(); } catch {}
      host.remove();
    };
  }

  const LIVE_TTL_MS = 3 * 60 * 1000; // 3 minutes without heartbeat => considered stale

  function isSessionFresh(row) {
    if (!row || row.status !== 'live') return false;
    const raw = row.updated_at || row.started_at || row.created_at;
    const ts = Date.parse(raw || '');
    if (!Number.isFinite(ts)) return false;
    return (Date.now() - ts) < LIVE_TTL_MS;
  }

  /* ---------------- Discovery & Stage Live Tab ---------------- */
  async function fetchActiveLives({ identityType = null, stageId = null } = {}) {
    if (!BR?.state?.user) return [];
    const { api } = ctx();
    let q = '/rest/v1/vy_stage_live_sessions?status=eq.live&select=*&order=started_at.desc&limit=20';
    if (identityType === 'personal') q += '&stage_id=is.null';
    else if (identityType === 'stage' && stageId) q += `&stage_id=eq.${encodeURIComponent(stageId)}`;
    else if (identityType === 'stage') q += '&stage_id=not.is.null';
    const rawRows = await api(q).catch(() => []);
    if (!Array.isArray(rawRows) || !rawRows.length) return [];
    const rows = rawRows.filter(r => {
      if (!isSessionFresh(r)) return false;
      if (identityType === 'personal') return !r.stage_id && r.identity_type !== 'stage';
      if (identityType === 'stage') return !!r.stage_id && r.identity_type !== 'personal';
      return true;
    });
    if (!rows.length) return [];
    detectProCols(rows[0]);
    const stageIds = [...new Set(rows.map(r => r.stage_id).filter(Boolean))];
    const hostIds = [...new Set(rows.filter(r => !r.stage_id && (r.host_user_id || r.created_by)).map(r => r.host_user_id || r.created_by))];
    let stageMap = {};
    let hostMap = {};
    if (stageIds.length) {
      const stages = await api(`/rest/v1/vy_stages?id=in.(${stageIds.map(encodeURIComponent).join(',')})&select=id,name,handle,avatar_url,cover_url,is_verified`).catch(() => []);
      (stages || []).forEach(s => { stageMap[s.id] = s; });
    }
    if (hostIds.length) {
      const hosts = await api(`/rest/v1/profiles?id=in.(${hostIds.map(encodeURIComponent).join(',')})&select=id,full_name,username,avatar_url,cover_url,is_verified`).catch(() => []);
      (hosts || []).forEach(h => {
        hostMap[h.id] = { id: h.id, name: h.full_name || 'VYBORA', handle: h.username || '', avatar_url: h.avatar_url || '', cover_url: h.cover_url || '', is_verified: !!h.is_verified, isPersonal: true };
      });
    }
    return rows.map(r => ({
      ...r,
      stage: r.stage_id ? (stageMap[r.stage_id] || null) : (hostMap[r.host_user_id || r.created_by] || { id: r.host_user_id || r.created_by, name: 'VYBORA', isPersonal: true })
    }));
  }

  function personalIdentityFromState() {
    const p = BR?.state?.profile || {};
    const u = BR?.state?.user || {};
    return {
      id: u.id || p.id,
      name: p.full_name || u.email?.split('@')[0] || 'VYBORA',
      handle: p.username || '',
      avatar_url: p.avatar_url || '',
      cover_url: p.cover_url || '',
      isPersonal: true
    };
  }

  function openPersonalLiveEditor(onSaved = null) {
    const me = personalIdentityFromState();
    if (!me.id) return;
    return openLiveEditor(me, null, onSaved);
  }

  async function renderPersonalLiveTab(root, userId, isOwn) {
    const { api, toast } = ctx();
    const identity = isOwn ? personalIdentityFromState() : { id: userId, name: 'VYBORA', isPersonal: true };
    const rawRows = await api(`/rest/v1/vy_stage_live_sessions?stage_id=is.null&host_user_id=eq.${encodeURIComponent(userId)}&order=created_at.desc&limit=20`).catch(() => []);
    // Strict isolation: never show Stage lives in personal profile
    const rows = (Array.isArray(rawRows) ? rawRows : []).filter(r => !r.stage_id && r.identity_type !== 'stage');
    if (Array.isArray(rows) && rows.length) detectProCols(rows[0]);
    const active = rows.filter(r => r.status === 'live');
    const scheduled = rows.filter(r => r.status === 'scheduled');
    const past = rows.filter(r => r.status === 'ended' || r.status === 'canceled');

    root.innerHTML = `
      <div class="card right-card">
        <div class="page-head">
          <h3 style="margin:0;display:flex;align-items:center;gap:8px">${svg(ICONS.live, 20)} ${_esc(_T('البث المباشر الشخصي', 'Personal Live Streaming'))}</h3>
          ${isOwn ? `<button type="button" class="btn" id="vyPersonalLiveCreateBtn" style="background:linear-gradient(135deg,#ff3b6b,#7257e8);color:#fff;border:0">${svg(ICONS.live, 15)} ${_esc(_T('بدء بث مباشر', 'Go Live Studio'))}</button>` : ''}
        </div>
        ${active.length ? `
          <div class="vys-section-title">${_esc(_T('مباشر الآن', 'Live Now'))}</div>
          <div class="vys-live-discovery-grid">${active.map(l => liveDiscoveryCardHTML({ ...l, stage: identity })).join('')}</div>
        ` : ''}
        <div class="vys-section-title">${_esc(_T('الجلسات المجدولة', 'Scheduled Broadcasts'))}</div>
        <div class="vys-list">
          ${scheduled.length ? scheduled.map(l => `
            <div class="vys-item">
              <div class="meta">
                <b>${_esc(l.title)}</b>
                <span>${l.scheduled_at ? new Date(l.scheduled_at).toLocaleString() : ''} · ${_esc(l.privacy || l.settings?.privacy || 'public')}</span>
              </div>
              ${isOwn ? `<button type="button" class="btn" data-start-personal-scheduled="${_esc(l.id)}">${_esc(_T('بدء الآن', 'Start now'))}</button>` : ''}
            </div>
          `).join('') : `<div class="vys-empty">${_esc(_T('لا توجد جلسات مجدولة.', 'No scheduled broadcasts.'))}</div>`}
        </div>
        ${past.length ? `
          <div class="vys-section-title">${_esc(_T('جلسات سابقة', 'Past Broadcasts'))}</div>
          <div class="vys-list">${past.slice(0, 6).map(l => `<div class="vys-item"><div class="meta"><b>${_esc(l.title)}</b><span>${_esc(l.status)} · ${l.peak_viewers ? _esc(String(l.peak_viewers)) + ' peak · ' : ''}${l.ended_at ? new Date(l.ended_at).toLocaleDateString() : ''}</span></div></div>`).join('')}</div>
        ` : ''}
      </div>
    `;

    root.querySelector('#vyPersonalLiveCreateBtn')?.addEventListener('click', () => openPersonalLiveEditor(() => renderPersonalLiveTab(root, userId, isOwn)));
    root.querySelectorAll('[data-watch-live]').forEach(card => {
      card.onclick = () => {
        const s = rows.find(r => String(r.id) === String(card.dataset.watchLive));
        if (s) openLiveViewer(identity, s);
      };
    });
    root.querySelectorAll('[data-start-personal-scheduled]').forEach(btn => {
      btn.onclick = async () => {
        const s = rows.find(r => String(r.id) === String(btn.dataset.startPersonalScheduled));
        if (!s) return;
        try {
          const nowIso = new Date().toISOString();
          await api(`/rest/v1/vy_stage_live_sessions?id=eq.${encodeURIComponent(s.id)}`, {
            method: 'PATCH',
            headers: { Prefer: 'return=minimal' },
            body: JSON.stringify({ status: 'live', started_at: nowIso, updated_at: nowIso })
          });
          openLiveStudio(identity, { ...s, status: 'live', started_at: nowIso }, () => renderPersonalLiveTab(root, userId, isOwn));
        } catch (e) { toast(String(e?.message || e)); }
      };
    });
  }

  function isValidMediaUrl(u) {
    const s = String(u || '').trim();
    return /^(https?:\/\/|blob:|data:(image|video)\/)/i.test(s);
  }

  function liveDiscoveryCardHTML(session) {
    const st = session.stage || {};
    const isPersonal = !session.stage_id || session.identity_type === 'personal' || !!st.isPersonal;
    const rawCover = session.settings?.cover_url || st.cover_url || '';
    const cover = isValidMediaUrl(rawCover) ? rawCover : '';
    const rawAv = st.avatar_url || '';
    const av = isValidMediaUrl(rawAv) ? rawAv : '';
    const identityLabel = isPersonal ? _T('شخصي', 'Personal') : 'STAGE';
    const watchLabel = _T('مشاهدة البث', 'Watch LIVE');
    return `
      <article class="vys-live-card" role="button" tabindex="0" data-watch-live="${_esc(session.id)}" data-watch-stage="${_esc(session.stage_id || '')}" data-watch-identity="${isPersonal ? 'personal' : 'stage'}">
        <div class="vys-live-thumb" style="background:radial-gradient(circle at 20% 20%,rgba(255,59,107,.35),transparent 45%),linear-gradient(145deg,#141126,#2a1746 60%,#11192e);position:relative;display:grid;place-items:center">
          ${cover ? `<img src="${_esc(cover)}" alt="" loading="lazy" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover" onerror="this.remove()">` : ''}
          <span aria-hidden="true" style="opacity:.45;color:#fff;position:relative;z-index:0">${svg(ICONS.live, 34)}</span>
          <div class="vys-live-thumb-top" style="z-index:2">
            <span class="vys-live-badge">LIVE</span>
            <span class="vys-live-viewers-pill">${svg(ICONS.eye, 13)} ${Number(session.viewer_count) || 0}</span>
          </div>
          <span class="vys-live-watch-pill" style="position:absolute;bottom:8px;inset-inline-end:8px;z-index:2;background:rgba(15,12,28,.78);color:#fff;font-size:11px;font-weight:800;padding:4px 10px;border-radius:999px;border:1px solid rgba(255,59,107,.5)">${_esc(watchLabel)}</span>
        </div>
        <div class="vys-live-card-body">
          <div class="vys-avatar">${av ? `<img src="${_esc(av)}" alt="" onerror="this.remove()">` : _esc((st.name || 'V')[0].toUpperCase())}</div>
          <div class="meta">
            <b>${_esc(session.title || st.name || 'Live')}</b>
            <span>${_esc(st.name || '')} ${st.handle ? '· @' + _esc(st.handle) : ''} · <span class="vys-pill" style="font-size:9px;padding:1px 6px">${_esc(identityLabel)}</span></span>
          </div>
        </div>
      </article>
    `;
  }

  async function renderStageLiveTab(root, stage, manager) {
    const { api, toast } = ctx();
    const rawRows = await api(`/rest/v1/vy_stage_live_sessions?stage_id=eq.${encodeURIComponent(stage.id)}&order=created_at.desc&limit=20`).catch(() => []);
    // Strict isolation: never show personal lives inside a Stage tab
    const rows = (Array.isArray(rawRows) ? rawRows : []).filter(r => r.stage_id && String(r.stage_id) === String(stage.id) && r.identity_type !== 'personal');
    if (Array.isArray(rows) && rows.length) detectProCols(rows[0]);
    const active = rows.filter(r => r.status === 'live');
    const scheduled = rows.filter(r => r.status === 'scheduled');
    const past = rows.filter(r => r.status === 'ended' || r.status === 'canceled');

    root.innerHTML = `
      <div class="card right-card">
        <div class="page-head">
          <h3 style="margin:0;display:flex;align-items:center;gap:8px">${svg(ICONS.live, 20)} ${_esc(_T('البث المباشر', 'Live Streaming'))}</h3>
          ${manager ? `<button type="button" class="btn" id="vyLiveCreateBtn" style="background:linear-gradient(135deg,#ff3b6b,#7257e8);color:#fff;border:0">${svg(ICONS.live, 15)} ${_esc(_T('بدء بث مباشر', 'Go Live Studio'))}</button>` : ''}
        </div>
        ${active.length ? `
          <div class="vys-section-title">${_esc(_T('مباشر الآن', 'Live Now'))}</div>
          <div class="vys-live-discovery-grid">${active.map(l => liveDiscoveryCardHTML({ ...l, stage })).join('')}</div>
        ` : ''}
        <div class="vys-section-title">${_esc(_T('الجلسات المجدولة', 'Scheduled Broadcasts'))}</div>
        <div class="vys-list">
          ${scheduled.length ? scheduled.map(l => `
            <div class="vys-item">
              <div class="meta">
                <b>${_esc(l.title)}</b>
                <span>${l.scheduled_at ? new Date(l.scheduled_at).toLocaleString() : ''} · ${_esc(l.privacy || l.settings?.privacy || 'public')}</span>
              </div>
              ${manager ? `<button type="button" class="btn" data-start-scheduled="${_esc(l.id)}">${_esc(_T('بدء الآن', 'Start now'))}</button>` : ''}
            </div>
          `).join('') : `<div class="vys-empty">${_esc(_T('لا توجد جلسات مجدولة.', 'No scheduled broadcasts.'))}</div>`}
        </div>
        ${past.length ? `
          <div class="vys-section-title">${_esc(_T('جلسات سابقة', 'Past Broadcasts'))}</div>
          <div class="vys-list">${past.slice(0, 6).map(l => `<div class="vys-item"><div class="meta"><b>${_esc(l.title)}</b><span>${_esc(l.status)} · ${l.peak_viewers ? _esc(String(l.peak_viewers)) + ' peak · ' : ''}${l.ended_at ? new Date(l.ended_at).toLocaleDateString() : ''}</span></div></div>`).join('')}</div>
        ` : ''}
      </div>
    `;

    root.querySelector('#vyLiveCreateBtn')?.addEventListener('click', () => openLiveEditor(stage, null, () => renderStageLiveTab(root, stage, manager)));
    root.querySelectorAll('[data-watch-live]').forEach(card => {
      card.onclick = () => {
        const s = rows.find(r => String(r.id) === String(card.dataset.watchLive));
        if (s) openLiveViewer(stage, s);
      };
    });
    root.querySelectorAll('[data-start-scheduled]').forEach(btn => {
      btn.onclick = async () => {
        const s = rows.find(r => String(r.id) === String(btn.dataset.startScheduled));
        if (!s) return;
        try {
          const nowIso = new Date().toISOString();
          await api(`/rest/v1/vy_stage_live_sessions?id=eq.${encodeURIComponent(s.id)}`, {
            method: 'PATCH',
            headers: { Prefer: 'return=minimal' },
            body: JSON.stringify({ status: 'live', started_at: nowIso, updated_at: nowIso })
          });
          openLiveStudio(stage, { ...s, status: 'live', started_at: nowIso }, () => renderStageLiveTab(root, stage, manager));
        } catch (e) { toast(String(e?.message || e)); }
      };
    });
  }

  /* ---------------- Active / Suggested Live Discovery Modal ---------------- */
  async function openLiveDiscovery(initialFilter = 'all') {
    let activeFilter = initialFilter;
    let cachedLives = [];

    const renderBody = () => {
      const box = document.getElementById('vyLiveDiscGrid');
      if (!box) return;
      const filtered = cachedLives.filter(s => {
        if (activeFilter === 'personal') return !s.stage_id && s.identity_type !== 'stage';
        if (activeFilter === 'stage') return !!s.stage_id && s.identity_type !== 'personal';
        return true;
      });
      if (!filtered.length) {
        box.innerHTML = `<div class="vys-empty" style="grid-column:1/-1;padding:28px 16px;text-align:center">
          <div style="font-size:28px;margin-bottom:8px;opacity:.75">${svg(ICONS.live, 32)}</div>
          <b>${_esc(_T('لا يوجد بث مباشر نشط الآن', 'No active live streams right now'))}</b>
          <p class="small muted" style="margin:6px 0 0">${_esc(_T('كن أول من يبدأ بثاً مباشراً أو عد لاحقاً لاكتشاف البثوث المقترحة.', 'Be the first to go live or check back soon for suggested broadcasts.'))}</p>
        </div>`;
        return;
      }
      box.innerHTML = filtered.map(l => liveDiscoveryCardHTML(l)).join('');
      box.querySelectorAll('[data-watch-live]').forEach(card => {
        card.onclick = () => {
          const s = filtered.find(x => String(x.id) === String(card.dataset.watchLive));
          if (!s) return;
          BR.closeModal?.();
          openLiveViewer(s.stage || { id: s.stage_id || s.host_user_id, name: s.title || 'Live', isPersonal: !s.stage_id }, s);
        };
      });
    };

    const load = async () => {
      const box = document.getElementById('vyLiveDiscGrid');
      if (box) box.innerHTML = `<div class="vys-empty" style="grid-column:1/-1;padding:24px;text-align:center">${_esc(_T('جارٍ البحث عن البثوث النشطة...', 'Loading active live streams...'))}</div>`;
      cachedLives = await fetchActiveLives().catch(() => []);
      renderBody();
    };

    BR.modal(`
      <div class="modal-head">
        <h3 style="display:flex;align-items:center;gap:8px;margin:0">${svg(ICONS.live, 20)} ${_esc(_T('بث مباشر مقترح', 'Suggested Live'))}</h3>
        <div style="display:flex;align-items:center;gap:6px">
          <button type="button" class="btn secondary" id="vyLiveDiscRefresh" style="min-height:36px;padding:6px 10px;font-size:12px">${_esc(_T('تحديث', 'Refresh'))}</button>
          <button type="button" class="iconbtn" id="vyLiveDiscClose" aria-label="close">${svg(ICONS.close, 18)}</button>
        </div>
      </div>
      <div style="display:flex;gap:8px;margin:10px 0 12px;flex-wrap:wrap" id="vyLiveDiscFilters">
        <button type="button" class="btn ${activeFilter === 'all' ? '' : 'secondary'}" data-lf="all" style="min-height:36px;padding:6px 14px;font-size:12.5px">${_esc(_T('الكل', 'All'))}</button>
        <button type="button" class="btn ${activeFilter === 'personal' ? '' : 'secondary'}" data-lf="personal" style="min-height:36px;padding:6px 14px;font-size:12.5px">${_esc(_T('الأشخاص', 'People'))}</button>
        <button type="button" class="btn ${activeFilter === 'stage' ? '' : 'secondary'}" data-lf="stage" style="min-height:36px;padding:6px 14px;font-size:12.5px">${_esc(_T('المسارح', 'Stages'))}</button>
        <button type="button" class="btn" id="vyLiveDiscStart" style="margin-inline-start:auto;min-height:36px;padding:6px 14px;font-size:12.5px;background:linear-gradient(135deg,#ff214f,#7c3aed);color:#fff;border:0">+ ${_esc(_T('ابدأ بثاً مباشراً', 'Go Live'))}</button>
      </div>
      <div id="vyLiveDiscGrid" class="vys-live-discovery-grid" style="min-height:140px;max-height:60vh;overflow-y:auto"></div>
    `);

    document.getElementById('vyLiveDiscClose')?.addEventListener('click', () => BR.closeModal?.());
    document.getElementById('vyLiveDiscRefresh')?.addEventListener('click', load);
    document.getElementById('vyLiveDiscStart')?.addEventListener('click', () => {
      if (!BR?.state?.user?.id) { BR.toast?.(_T('سجّل الدخول أولاً', 'Please sign in first')); return; }
      BR.closeModal?.();
      openPersonalLiveEditor();
    });
    document.querySelectorAll('#vyLiveDiscFilters [data-lf]').forEach(btn => {
      btn.onclick = () => {
        activeFilter = btn.dataset.lf;
        document.querySelectorAll('#vyLiveDiscFilters [data-lf]').forEach(b => b.classList.toggle('secondary', b.dataset.lf !== activeFilter));
        renderBody();
      };
    });

    await load();
  }

  window.VYBORA_STAGE_LIVE = {
    install(bridge, helpers) {
      BR = bridge;
      if (helpers?.T) _T = helpers.T;
      if (helpers?.esc) _esc = helpers.esc;
    },
    openLiveEditor,
    openLiveStudio,
    openLiveViewer,
    openLiveDiscovery,
    fetchActiveLives,
    isSessionFresh,
    liveDiscoveryCardHTML,
    renderStageLiveTab,
    openPersonalLiveEditor,
    renderPersonalLiveTab
  };
})();
