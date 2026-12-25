/* ============================================================
 * VYBORA STAGE AI — PART 5 (frontend module)
 * Personalized AI representative for every VYBORA Stage:
 *  - owner dashboard: settings, personality, knowledge library,
 *    fixed auto-replies, conversations (human takeover), privacy,
 *    real analytics, preview/testing
 *  - visitor chat with the Stage AI
 *  - mandatory visible AI signature on every AI message
 *
 * Additive module. Personal messaging is untouched.
 * Requires: VYBORA-STAGE-PART5-AI-MIGRATION.sql + api/stage-ai.js
 * ============================================================ */
(() => {
  'use strict';

  let BR = null;
  const AI_SIGNATURE = 'مولّد بواسطة VYBORA AI';
  const enc = encodeURIComponent;

  /* ------------------------------ state ------------------------------ */
  const S = {
    stageId: null,
    stage: null,
    ctx: null,
    sub: 'overview',
    body: null,
    settings: null,
    settingsLoaded: false,
    knowledge: [],
    knowledgeLoaded: false,
    rules: [],
    rulesLoaded: false,
    convs: [],
    convsLoaded: false,
    analytics: null,
    analyticsError: null,
    profiles: {},
    convId: null,
    conv: null,
    convMessages: [],
    members: [],
    editKnowledgeId: null,
    editRuleId: null,
    knowledgeFilter: { q: '', cat: '' },
    convFilter: 'all',
    convSearch: '',
    testHistory: [],
    dbError: null,
    vis: { info: null, convId: null, messages: [], busy: false, timer: null, greetShown: false }
  };

  /* ------------------------------ i18n ------------------------------ */
  const T = (ar, en, fr, tr) => {
    const l = (BR && BR.state && BR.state.lang) || 'en';
    if (l === 'ar') return ar || en;
    if (l === 'fr') return fr || en;
    if (l === 'tr') return tr || en;
    return en;
  };

  /* ------------------------------ helpers ------------------------------ */
  const esc = (s) => (BR && BR.safe) ? BR.safe(s) : String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const api = (p, o) => BR.api(p, o);
  const uid = () => BR?.state?.user?.id || null;
  const accessToken = () => BR?.state?.session?.access_token || '';
  const toast = (m) => BR.toast ? BR.toast(m) : console.log(m);
  const fmtDate = (v) => v ? new Date(v).toLocaleString() : '';
  const num = (v) => (v === null || v === undefined) ? '—' : Number(v).toLocaleString();

  function uuid() {
    try { if (crypto && crypto.randomUUID) return crypto.randomUUID(); } catch {}
    return 'm-' + Date.now() + '-' + Math.random().toString(36).slice(2, 10);
  }

  function errText(e) {
    const m = String(e?.message || e || '');
    if (/does not exist|schema cache|Could not find the table|42P01/i.test(m)) {
      return T('لم يتم تطبيق ترحيل قاعدة بيانات Stage AI بعد. شغّل VYBORA-STAGE-PART5-AI-MIGRATION.sql في Supabase.',
        'Stage AI database migration is not applied yet. Run VYBORA-STAGE-PART5-AI-MIGRATION.sql in Supabase.',
        'La migration IA Stage n’est pas appliquée. Exécutez VYBORA-STAGE-PART5-AI-MIGRATION.sql.',
        'Stage AI veritabanı geçişi uygulanmadı. VYBORA-STAGE-PART5-AI-MIGRATION.sql çalıştırın.');
    }
    if (/row-level security|permission denied|not authorized/i.test(m)) {
      return T('ليست لديك صلاحية لهذا الإجراء.', 'You do not have permission for this action.', 'Permission refusée.', 'Bu işlem için izniniz yok.');
    }
    if (/Too many messages/i.test(m)) {
      return T('رسائل كثيرة جدًا. انتظر لحظة ثم أعد المحاولة.', 'Too many messages. Please wait a moment.', 'Trop de messages, patientez.', 'Çok fazla mesaj. Biraz bekleyin.');
    }
    return m || T('حدث خطأ غير متوقع.', 'Something went wrong.', 'Une erreur est survenue.', 'Bir hata oluştu.');
  }

  /* ------------------------------ catalogs ------------------------------ */
  const MODES = [
    { k: 'fixed', ar: 'ردود تلقائية ثابتة', en: 'Fixed automatic replies', da: 'إجابات جاهزة تُطابق حسب الكلمات المفتاحية والأولوية.', de: 'Predefined answers matched by keywords and priority.' },
    { k: 'personalized', ar: 'ردود ذكاء مخصصة', en: 'Personalized AI responses', da: 'ردود طبيعية مبنية على نبذة المالك وأسلوب حديثه.', de: 'Natural replies based on the owner bio and speaking style.' },
    { k: 'advanced', ar: 'VYBORA AI المتقدم', en: 'Advanced VYBORA AI', da: 'فهم متقدم، سياق المحادثة، ومكتبة معرفة كاملة.', de: 'Advanced understanding, conversation context and the full knowledge library.' }
  ];
  const PRESETS = [
    { k: 'firm', ar: 'حازم وجاد', en: 'Firm & Serious' },
    { k: 'playful', ar: 'مرح وعفوي', en: 'Playful & Casual' },
    { k: 'friendly', ar: 'ودود', en: 'Friendly' },
    { k: 'formal', ar: 'رسمي', en: 'Formal' },
    { k: 'professional', ar: 'احترافي', en: 'Professional' },
    { k: 'custom', ar: 'مخصص', en: 'Custom' }
  ];
  const LENGTHS = [
    { k: 'concise', ar: 'موجز', en: 'Concise' },
    { k: 'medium', ar: 'متوسط', en: 'Medium' },
    { k: 'detailed', ar: 'مفصل', en: 'Detailed' }
  ];
  const LANGS = [
    { k: 'auto', ar: 'تلقائي (حسب لغة الزائر)', en: 'Auto (visitor language)' },
    { k: 'ar', ar: 'العربية', en: 'Arabic' },
    { k: 'fr', ar: 'الفرنسية', en: 'French' },
    { k: 'en', ar: 'الإنجليزية', en: 'English' },
    { k: 'tr', ar: 'التركية', en: 'Turkish' },
    { k: 'es', ar: 'الإسبانية', en: 'Spanish' },
    { k: 'de', ar: 'الألمانية', en: 'German' }
  ];
  const KNOW_CATS = [
    { k: 'biography', ar: 'السيرة الشخصية', en: 'Personal biography' },
    { k: 'professional', ar: 'المسيرة المهنية', en: 'Professional biography' },
    { k: 'faq', ar: 'الأسئلة الشائعة', en: 'FAQ' },
    { k: 'services', ar: 'الخدمات', en: 'Services' },
    { k: 'products', ar: 'المنتجات', en: 'Products' },
    { k: 'projects', ar: 'المشاريع', en: 'Projects' },
    { k: 'achievements', ar: 'الإنجازات', en: 'Achievements' },
    { k: 'schedule', ar: 'المواعيد العامة', en: 'Public schedule' },
    { k: 'announcements', ar: 'الإعلانات', en: 'Announcements' },
    { k: 'links', ar: 'روابط رسمية', en: 'Official links' },
    { k: 'contact', ar: 'معلومات التواصل', en: 'Contact information' },
    { k: 'general', ar: 'معلومات إضافية', en: 'Additional information' }
  ];
  function labelOf(list, key) {
    const item = list.find(x => x.k === key);
    if (!item) return key || '';
    const l = BR?.state?.lang;
    return l === 'ar' ? item.ar : item.en;
  }
  const catLabel = (k) => labelOf(KNOW_CATS, k);
  const presetLabel = (k) => labelOf(PRESETS, k);
  const lengthLabel = (k) => labelOf(LENGTHS, k);
  const langLabel = (k) => labelOf(LANGS, k);

  function defaultSettings(stageId) {
    return {
      stage_id: stageId, enabled: false, response_mode: 'fixed', auto_reply_enabled: true,
      assistant_name: '', personality_preset: 'friendly', custom_personality: '',
      owner_bio: '', speaking_style: '', extra_instructions: '',
      response_length: 'medium', preferred_language: 'auto', formality: 'natural',
      emoji_usage: 'minimal', tone: '', greeting_enabled: true, greeting_message: '',
      fallback_message: '', allowed_topics: '', prohibited_topics: '',
      visitor_access: 'followers', retention_days: 90, context_messages: 12, max_reply_chars: 1200
    };
  }

  /* ------------------------------ small UI helpers ------------------------------ */
  const field = (label, inner, hint) => `<div class="vys-field"><label>${esc(label)}</label>${inner}${hint ? `<div class="vai-hint">${esc(hint)}</div>` : ''}</div>`;
  const inp = (id, value, attrs = '') => `<input id="${id}" value="${esc(value ?? '')}" ${attrs}>`;
  const ta = (id, value, attrs = '') => `<textarea id="${id}" ${attrs}>${esc(value ?? '')}</textarea>`;
  const sel = (id, options, value) => `<select id="${id}">${options.map(o => `<option value="${esc(o.k)}" ${String(value ?? '') === String(o.k) ? 'selected' : ''}>${esc(BR?.state?.lang === 'ar' ? o.ar : o.en)}</option>`).join('')}</select>`;
  const sw = (id, checked, label) => `<label class="vai-switch"><input type="checkbox" id="${id}" ${checked ? 'checked' : ''}><span class="vai-slider"></span><span class="vai-switch-lbl">${esc(label)}</span></label>`;
  const pill = (text, cls = '') => `<span class="vai-pill ${cls}">${esc(text)}</span>`;

  function stageAvatar(stage, cls = '') {
    if (stage && stage.avatar_url) return `<img class="vai-av ${cls}" src="${esc(stage.avatar_url)}" alt="">`;
    const ch = String((stage && stage.name) || 'S').trim().slice(0, 1).toUpperCase();
    return `<span class="vai-av vai-av-fallback ${cls}">${esc(ch)}</span>`;
  }
  function userAvatar(profile, id, cls = '') {
    const p = profile || {};
    if (p.avatar_url) return `<img class="vai-av ${cls}" src="${esc(p.avatar_url)}" alt="">`;
    const ch = String(p.full_name || p.username || id || 'V').trim().slice(0, 1).toUpperCase();
    return `<span class="vai-av vai-av-fallback ${cls}">${esc(ch)}</span>`;
  }
  const displayName = (profile, id) => profile?.full_name || profile?.username || (id ? String(id).slice(0, 8) : 'Visitor');

  const sigHTML = () => `<div class="vai-sig" title="AI-generated content"><span class="vai-sig-dot"></span>${esc(AI_SIGNATURE)}</div>`;

  function messageBubble(m, stage, opts = {}) {
    const when = fmtDate(m.created_at);
    if (m.role === 'assistant') {
      return `<div class="vai-msg assistant">
        ${stageAvatar(stage)}
        <div class="vai-bubble">
          <div class="vai-bubble-head"><b>${esc(stage?.name || 'Stage')}</b><span class="vai-chip vai-chip-ai">AI</span>${m.response_mode === 'fallback' ? `<span class="vai-chip">${esc(T('رد احتياطي', 'Fallback', 'Fallback', 'Yedek'))}</span>` : ''}<span class="vai-when">${esc(when)}</span></div>
          <div class="vai-text">${esc(m.content)}</div>
          ${sigHTML()}
        </div>
      </div>`;
    }
    if (m.role === 'owner') {
      const ownerName = opts.selfView ? T('فريق المنصة', 'Stage team', 'Équipe de la Stage', 'Stage ekibi') : displayName(S.profiles[m.sender_user_id], m.sender_user_id);
      const p = opts.selfView ? { full_name: ownerName } : (S.profiles[m.sender_user_id] || {});
      return `<div class="vai-msg owner">
        ${userAvatar(p, m.sender_user_id)}
        <div class="vai-bubble">
          <div class="vai-bubble-head"><b>${esc(ownerName)}</b><span class="vai-chip vai-chip-human">${esc(T('رد بشري', 'Human', 'Humain', 'İnsan'))}</span><span class="vai-when">${esc(when)}</span></div>
          <div class="vai-text">${esc(m.content)}</div>
        </div>
      </div>`;
    }
    if (m.role === 'system') {
      return `<div class="vai-msg system"><div class="vai-system">${esc(m.content)}</div></div>`;
    }
    const visitorName = opts.selfView ? T('أنت', 'You', 'Vous', 'Siz') : displayName(S.profiles[m.visitor_id], m.visitor_id);
    const p = opts.selfView ? { full_name: visitorName } : (S.profiles[m.visitor_id] || {});
    return `<div class="vai-msg visitor">
      ${userAvatar(p, m.visitor_id)}
      <div class="vai-bubble">
        <div class="vai-bubble-head"><b>${esc(visitorName)}</b><span class="vai-when">${esc(when)}</span></div>
        <div class="vai-text">${esc(m.content)}</div>
      </div>
    </div>`;
  }

  /* ------------------------------ endpoint ------------------------------ */
  async function callStageAi(payload) {
    const token = accessToken();
    if (!token) { const e = new Error('login_required'); e.code = 'login_required'; throw e; }
    const r = await fetch('/api/stage-ai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: JSON.stringify(payload)
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) {
      const e = new Error(data.error || ('HTTP ' + r.status));
      e.status = r.status; e.data = data;
      throw e;
    }
    return data;
  }
  function endpointErrorText(e) {
    if (e?.code === 'login_required') return T('سجّل الدخول أولاً.', 'Log in first.', 'Connectez-vous.', 'Önce giriş yapın.');
    if (e?.status === 404) return T('خدمة Stage AI غير متاحة في هذا النشر. تحقق من api/stage-ai.js.', 'The Stage AI service is not available in this deployment (api/stage-ai.js).', 'Service IA Stage indisponible.', 'Stage AI servisi bu dağıtımda yok.');
    const code = e?.data?.error || e?.message || '';
    if (code === 'ai_unavailable') return T('خدمة الذكاء الاصطناعي غير متاحة الآن. يمكن لمالك المنصة الرد يدويًا.', 'The AI service is unavailable right now. The Stage owner can still reply manually.', 'Le service IA est indisponible.', 'AI servisi şu anda kullanılamıyor.');
    if (code === 'rate_limited') return T('محاولات كثيرة. انتظر قليلًا.', 'Too many requests. Please wait.', 'Trop de requêtes.', 'Çok fazla istek.');
    if (code === 'invalid_session' || e?.status === 401) return T('جلستك منتهية. سجّل الدخول من جديد.', 'Your session expired. Log in again.', 'Session expirée.', 'Oturumunuz sona erdi.');
    return esc(code || 'error');
  }

  /* ------------------------------ data loaders ------------------------------ */
  async function loadSettings(stageId, force = false) {
    if (S.settingsLoaded && !force && S.settings && S.settings.stage_id === stageId) return S.settings;
    try {
      const rows = await api(`/rest/v1/stage_ai_settings?stage_id=eq.${enc(stageId)}&select=*&limit=1`);
      S.settings = (rows && rows[0]) || defaultSettings(stageId);
      S.dbError = null;
    } catch (e) {
      S.dbError = errText(e);
      S.settings = defaultSettings(stageId);
    }
    S.settingsLoaded = true;
    return S.settings;
  }
  async function saveSettings(patch) {
    const stageId = S.stageId;
    const payload = { stage_id: stageId, ...patch };
    try {
      const rows = await api('/rest/v1/stage_ai_settings', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
        body: JSON.stringify(payload)
      });
      S.settings = { ...defaultSettings(stageId), ...(S.settings || {}), ...(rows && rows[0] ? rows[0] : payload) };
      S.settingsLoaded = true;
      S.dbError = null;
      toast(T('تم حفظ إعدادات الذكاء الاصطناعي', 'Stage AI settings saved', 'Paramètres IA enregistrés', 'Stage AI ayarları kaydedildi'));
      return true;
    } catch (e) {
      toast(errText(e));
      return false;
    }
  }
  async function loadKnowledge(stageId, force = false) {
    if (S.knowledgeLoaded && !force && S.stageId === stageId) return S.knowledge;
    try {
      S.knowledge = await api(`/rest/v1/stage_ai_knowledge?stage_id=eq.${enc(stageId)}&select=*&order=sort_order.asc,created_at.desc&limit=300`) || [];
      S.dbError = null;
    } catch (e) {
      S.knowledge = [];
      S.dbError = errText(e);
    }
    S.knowledgeLoaded = true;
    return S.knowledge;
  }
  async function loadRules(stageId, force = false) {
    if (S.rulesLoaded && !force && S.stageId === stageId) return S.rules;
    try {
      S.rules = await api(`/rest/v1/stage_ai_auto_replies?stage_id=eq.${enc(stageId)}&select=*&order=priority.desc,created_at.asc&limit=300`) || [];
      S.dbError = null;
    } catch (e) {
      S.rules = [];
      S.dbError = errText(e);
    }
    S.rulesLoaded = true;
    return S.rules;
  }
  async function loadConvs(stageId, force = false) {
    if (S.convsLoaded && !force && S.stageId === stageId) return S.convs;
    try {
      S.convs = await api(`/rest/v1/stage_ai_conversations?stage_id=eq.${enc(stageId)}&select=*&order=last_message_at.desc.nullslast,created_at.desc&limit=200`) || [];
      await loadProfiles(S.convs.map(c => c.visitor_id));
      S.dbError = null;
    } catch (e) {
      S.convs = [];
      S.dbError = errText(e);
    }
    S.convsLoaded = true;
    return S.convs;
  }
  async function loadProfiles(ids) {
    const list = [...new Set((ids || []).filter(Boolean))].filter(id => !S.profiles[id]);
    if (!list.length) return;
    try {
      const rows = await api(`/rest/v1/profiles?id=in.(${list.map(enc).join(',')})&select=id,full_name,username,avatar_url`);
      (rows || []).forEach(r => { S.profiles[r.id] = r; });
    } catch { /* names fall back to ids */ }
  }
  async function loadMembers(stageId) {
    try {
      S.members = await api(`/rest/v1/vy_stage_members?stage_id=eq.${enc(stageId)}&status=eq.active&select=user_id,role&order=created_at.asc`) || [];
      await loadProfiles(S.members.map(m => m.user_id));
    } catch { S.members = []; }
    return S.members;
  }
  async function loadAnalytics(stageId) {
    S.analyticsError = null;
    try {
      S.analytics = await api('/rest/v1/rpc/vybora_stage_ai_analytics', { method: 'POST', body: JSON.stringify({ p_stage_id: stageId }) });
    } catch (e) {
      S.analytics = null;
      S.analyticsError = errText(e);
    }
    return S.analytics;
  }

  /* ------------------------------ install / styles ------------------------------ */
  function ensureStyles() {
    if (document.getElementById('vaiStyles')) return;
    const st = document.createElement('style');
    st.id = 'vaiStyles';
    st.textContent = `
      .vai-wrap{display:grid;gap:14px}
      .vai-hero{display:flex;gap:14px;align-items:center;flex-wrap:wrap;padding:16px;border-radius:18px;background:linear-gradient(135deg,rgba(114,87,232,.16),rgba(0,210,255,.07));border:1px solid rgba(114,87,232,.25)}
      .vai-hero .vai-hero-meta{flex:1;min-width:200px}
      .vai-hero h3{margin:0;font-size:18px}
      .vai-hero p{margin:4px 0 0;color:var(--muted);font-size:12px}
      .vai-av{width:42px;height:42px;border-radius:14px;object-fit:cover;display:grid;place-items:center;background:linear-gradient(145deg,#7257e8,#1dd3d3);color:#fff;font-weight:900;flex:0 0 auto;overflow:hidden}
      .vai-av-fallback{display:grid}
      .vai-av.vai-av-sm{width:30px;height:30px;border-radius:10px;font-size:12px}
      .vai-subtabs{margin:0}
      .vai-body{display:grid;gap:14px}
      .vai-card{background:var(--surface);border:1px solid var(--line);border-radius:18px;padding:16px;box-shadow:var(--shadow)}
      .vai-card h4{margin:0 0 10px;font-size:15px;display:flex;align-items:center;gap:8px;flex-wrap:wrap}
      .vai-card .vai-desc{color:var(--muted);font-size:12px;line-height:1.6;margin:0 0 10px}
      .vai-grid2{display:grid;grid-template-columns:1fr 1fr;gap:10px}
      .vai-grid3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
      .vai-row{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
      .vai-row .vai-spacer{flex:1}
      .vai-hint{font-size:11px;color:var(--muted)}
      .vai-pill{display:inline-flex;align-items:center;gap:5px;padding:4px 9px;border-radius:999px;background:rgba(var(--accent-rgb),.12);color:var(--accent);font-size:11px;font-weight:800}
      .vai-pill.ok{background:rgba(35,190,120,.14);color:#23be78}
      .vai-pill.warn{background:rgba(240,170,40,.16);color:#d99312}
      .vai-pill.off{background:rgba(140,140,160,.16);color:var(--muted)}
      .vai-pill.danger{background:rgba(220,70,96,.14);color:#dc4660}
      .vai-switch{display:inline-flex;align-items:center;gap:9px;cursor:pointer;user-select:none;font-size:13px;font-weight:700}
      .vai-switch input{position:absolute;opacity:0;width:0;height:0}
      .vai-slider{width:40px;height:22px;border-radius:999px;background:rgba(140,140,160,.35);position:relative;transition:.2s;flex:0 0 auto}
      .vai-slider:after{content:'';position:absolute;top:3px;inset-inline-start:3px;width:16px;height:16px;border-radius:50%;background:#fff;transition:.2s}
      .vai-switch input:checked + .vai-slider{background:linear-gradient(135deg,#7257e8,#1dd3d3)}
      .vai-switch input:checked + .vai-slider:after{inset-inline-start:21px}
      .vai-modes{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
      .vai-mode{border:1px solid var(--line);border-radius:14px;padding:12px;background:var(--surface2);cursor:pointer;display:grid;gap:5px;font-size:12px}
      .vai-mode input{accent-color:var(--accent)}
      .vai-mode b{font-size:13px}
      .vai-mode span{color:var(--muted);line-height:1.5}
      .vai-mode.active{border-color:rgba(114,87,232,.55);background:rgba(114,87,232,.08);box-shadow:inset 0 0 0 1px rgba(114,87,232,.25)}
      .vai-chat{display:grid;gap:10px}
      .vai-chat-head{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding-bottom:10px;border-bottom:1px solid var(--line)}
      .vai-chat-head .vai-chat-title{flex:1;min-width:150px}
      .vai-chat-head b{display:block}
      .vai-chat-head small{color:var(--muted)}
      .vai-msgs{display:grid;gap:10px;max-height:440px;overflow:auto;padding:4px 2px}
      .vai-msg{display:flex;gap:8px;align-items:flex-start;max-width:92%}
      .vai-msg.visitor,.vai-msg.owner{align-self:flex-end;flex-direction:row-reverse}
      .vai-msg.assistant{align-self:flex-start}
      .vai-bubble{border:1px solid var(--line);background:var(--surface2);border-radius:14px;padding:9px 11px;min-width:0}
      .vai-msg.assistant .vai-bubble{background:linear-gradient(180deg,rgba(114,87,232,.10),rgba(29,211,211,.05));border-color:rgba(114,87,232,.25)}
      .vai-msg.owner .vai-bubble{background:rgba(35,190,120,.08);border-color:rgba(35,190,120,.28)}
      .vai-bubble-head{display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:11px;margin-bottom:4px}
      .vai-bubble-head b{font-size:12px}
      .vai-when{color:var(--muted);font-size:10px;margin-inline-start:auto}
      .vai-text{font-size:13px;line-height:1.65;white-space:pre-wrap;word-break:break-word}
      .vai-chip{font-size:9px;font-weight:900;letter-spacing:.03em;padding:2px 6px;border-radius:999px;background:rgba(var(--accent-rgb),.14);color:var(--accent);text-transform:uppercase}
      .vai-chip-ai{background:linear-gradient(135deg,#7257e8,#1dd3d3);color:#fff}
      .vai-chip-human{background:rgba(35,190,120,.16);color:#1a9c61}
      .vai-sig{display:flex;align-items:center;gap:5px;margin-top:6px;font-size:9.5px;color:var(--muted);letter-spacing:.01em;border-top:1px dashed var(--line);padding-top:5px}
      .vai-sig-dot{width:6px;height:6px;border-radius:50%;background:linear-gradient(135deg,#7257e8,#1dd3d3);flex:0 0 auto}
      .vai-compose{display:flex;gap:8px;align-items:flex-end}
      .vai-compose textarea{flex:1;min-height:44px;max-height:130px;resize:vertical;padding:10px 12px;border-radius:12px;border:1px solid var(--line);background:var(--surface2);color:var(--text);outline:0}
      .vai-note{font-size:11px;color:var(--muted);line-height:1.6;display:flex;gap:6px;align-items:flex-start}
      .vai-empty{padding:22px;text-align:center;color:var(--muted);border:1px dashed var(--line);border-radius:14px;font-size:13px}
      .vai-kb-item,.vai-rule-item,.vai-conv-item{display:flex;gap:10px;align-items:flex-start;padding:11px;border-radius:13px;background:var(--surface2);border:1px solid var(--line)}
      .vai-kb-item .vai-kb-meta,.vai-rule-item .vai-kb-meta,.vai-conv-item .vai-kb-meta{flex:1;min-width:0}
      .vai-kb-item b,.vai-rule-item b,.vai-conv-item b{font-size:13px;display:block}
      .vai-kb-item .vai-kb-text{font-size:12px;color:var(--muted);margin-top:3px;line-height:1.55;white-space:pre-wrap;word-break:break-word}
      .vai-kb-actions{display:flex;gap:5px;flex-wrap:wrap;justify-content:flex-end}
      .vai-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
      .vai-stat{padding:12px;border-radius:13px;background:var(--surface2);border:1px solid var(--line)}
      .vai-stat b{display:block;font-size:18px}
      .vai-stat span{font-size:10.5px;color:var(--muted)}
      .vai-bars{display:grid;gap:5px;margin-top:8px}
      .vai-bar{display:grid;grid-template-columns:84px 1fr 40px;gap:8px;align-items:center;font-size:11px}
      .vai-bar .vai-bar-track{height:8px;border-radius:999px;background:var(--surface2);overflow:hidden}
      .vai-bar .vai-bar-fill{height:100%;border-radius:999px;background:linear-gradient(90deg,#7257e8,#1dd3d3)}
      .vai-conv-item{cursor:pointer}
      .vai-conv-item:hover{border-color:rgba(114,87,232,.35)}
      .vai-conv-item.unread .vai-kb-meta b:after{content:'';display:inline-block;width:7px;height:7px;border-radius:50%;background:#35d0d8;margin-inline-start:6px;vertical-align:middle}
      .vai-thread{display:grid;gap:10px}
      .vai-thread-head{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
      .vai-thread-actions{display:flex;gap:6px;flex-wrap:wrap}
      .vai-tester{display:grid;gap:8px}
      .vai-tester-out{padding:10px 12px;border-radius:12px;background:var(--surface2);border:1px dashed var(--line);font-size:13px;white-space:pre-wrap;min-height:20px}
      .vai-notice{padding:10px 12px;border-radius:12px;border:1px solid rgba(240,170,40,.35);background:rgba(240,170,40,.08);font-size:12px;line-height:1.6}
      .vai-danger-zone{border-color:rgba(220,70,96,.35)!important}
      .vai-preview-chat{display:grid;gap:8px;max-height:320px;overflow:auto;padding:6px;border:1px dashed var(--line);border-radius:12px}
      .vai-mini{font-size:11px;color:var(--muted)}
      @media(max-width:760px){
        .vai-grid2,.vai-modes{grid-template-columns:1fr}
        .vai-stats{grid-template-columns:repeat(2,minmax(0,1fr))}
        .vai-msg{max-width:100%}
        .vai-grid3{grid-template-columns:1fr}
        .vai-bar{grid-template-columns:66px 1fr 34px}
      }
    `;
    document.head.appendChild(st);
  }

  function install(bridge) {
    BR = bridge;
    ensureStyles();
  }

  /* ------------------------------ entry: renderTab ------------------------------ */
  async function renderTab(root, stage, ctx = {}) {
    if (!root) return;
    const myRole = ctx.myRole || null;
    const canManage = !!myRole;
    const canConfigure = ['owner', 'administrator'].includes(myRole);

    if (S.stageId !== stage.id) {
      // Reset per-stage UI state (never leak one stage's data into another).
      S.stageId = stage.id; S.settings = null; S.settingsLoaded = false;
      S.knowledge = []; S.knowledgeLoaded = false; S.rules = []; S.rulesLoaded = false;
      S.convs = []; S.convsLoaded = false; S.analytics = null; S.analyticsError = null;
      S.convId = null; S.conv = null; S.convMessages = []; S.profiles = {}; S.members = [];
      S.editKnowledgeId = null; S.editRuleId = null; S.testHistory = [];
      S.knowledgeFilter = { q: '', cat: '' }; S.convFilter = 'all'; S.convSearch = '';
      S.vis = { info: null, convId: null, messages: [], busy: false, timer: null, greetShown: false };
      S.sub = canManage ? 'overview' : 'chat';
    }
    S.stage = stage;
    S.ctx = { ...ctx, canManage, canConfigure };
    clearVisitorTimer();

    if (!canManage) return renderVisitor(root, stage);
    return renderDashboard(root, stage);
  }

  /* ============================================================
   * VISITOR CHAT
   * ============================================================ */
  function clearVisitorTimer() {
    if (S.vis && S.vis.timer) { clearInterval(S.vis.timer); S.vis.timer = null; }
  }

  function accessReason(reason) {
    const map = {
      login_required: T('سجّل الدخول لتتمكن من محادثة ذكاء المنصة الاصطناعي.', 'Log in to chat with this Stage AI.', 'Connectez-vous pour discuter avec l’IA de la Stage.', 'Stage AI ile sohbet için giriş yapın.'),
      followers_only: T('تابع المنصة أولاً لتتمكن من المحادثة.', 'Follow the Stage first to chat.', 'Suivez la Stage pour discuter.', 'Sohbet için önce Stage’i takip edin.'),
      visitors_disabled: T('المحادثة مع الذكاء الاصطناعي غير متاحة للزوار حاليًا.', 'Visitors cannot chat with this Stage AI right now.', 'Les visiteurs ne peuvent pas discuter pour le moment.', 'Ziyaretçiler şu anda sohbet edemiyor.'),
      private_stage: T('هذه المنصة خاصة ومحادثتها متاحة للمتابعين.', 'This Stage is private; its AI chat is for followers.', 'Stage privée : réservée aux abonnés.', 'Bu Stage gizli; sohbet takipçilere açık.'),
      stage_unavailable: T('هذه المنصة غير متاحة حاليًا.', 'This Stage is unavailable.', 'Stage indisponible.', 'Stage kullanılamıyor.'),
      disabled: T('مالك المنصة لم يفعّل المساعد الذكي بعد.', 'The Stage owner has not enabled the AI assistant yet.', 'L’IA de la Stage n’est pas activée.', 'Stage AI henüz etkin değil.')
    };
    return map[reason] || T('المحادثة غير متاحة حاليًا.', 'Chat is not available right now.', 'Chat indisponible.', 'Sohbet kullanılamıyor.');
  }

  async function fetchPublicInfo(stageId) {
    try {
      return await api('/rest/v1/rpc/vybora_stage_ai_public_info', { method: 'POST', body: JSON.stringify({ p_stage_id: stageId }) });
    } catch (e) {
      return { available: false, can_chat: false, reason: 'error', error: errText(e) };
    }
  }

  async function fetchVisitorConversation(stageId) {
    const me = uid();
    if (!me) return null;
    try {
      const rows = await api(`/rest/v1/stage_ai_conversations?stage_id=eq.${enc(stageId)}&visitor_id=eq.${enc(me)}&select=*&limit=1`);
      return (rows && rows[0]) || null;
    } catch { return null; }
  }
  async function fetchVisitorMessages(convId) {
    if (!convId) return [];
    try {
      return await api(`/rest/v1/stage_ai_messages?conversation_id=eq.${enc(convId)}&select=id,conversation_id,role,content,is_ai_generated,ai_signature,response_mode,created_at,visitor_id,sender_user_id&order=created_at.asc&limit=120`) || [];
    } catch { return []; }
  }

  async function renderVisitor(root, stage) {
    const info = await fetchPublicInfo(stage.id);
    S.vis.info = info;
    const conv = info.can_chat ? await fetchVisitorConversation(stage.id) : null;
    S.vis.convId = conv ? conv.id : null;
    if (conv) {
      await api('/rest/v1/rpc/vybora_stage_ai_touch', { method: 'POST', body: JSON.stringify({ p_conversation_id: conv.id }) }).catch(() => {});
      S.vis.messages = await fetchVisitorMessages(conv.id);
    } else {
      S.vis.messages = [];
    }

    const unavailable = !info.can_chat;
    root.innerHTML = `
      <div class="vai-wrap">
        <div class="vai-card">
          <div class="vai-chat-head">
            ${stageAvatar(stage)}
            <div class="vai-chat-title">
              <b>${esc(stage.name)} <span class="vai-chip vai-chip-ai">AI</span></b>
              <small>${esc(info.assistant_name || (stage.name + ' AI'))} · ${esc(T('ممثل الذكاء الاصطناعي للمنصة', 'AI representative of this Stage', 'Représentant IA de la Stage', 'Bu Stage’in AI temsilcisi'))}</small>
            </div>
            <button class="btn secondary" id="vaiVisRefresh" type="button">${esc(T('تحديث', 'Refresh', 'Actualiser', 'Yenile'))}</button>
          </div>

          ${unavailable ? `
            <div class="vai-empty" style="margin-top:12px">${esc(accessReason(info.reason))}${info.error ? `<div class="vai-mini" style="margin-top:6px">${esc(info.error)}</div>` : ''}</div>
          ` : `
            <div class="vai-msgs" id="vaiVisMsgs" style="margin-top:12px">
              ${greetingHTML(stage, info)}
              ${S.vis.messages.map(m => messageBubble(m, stage, { selfView: true })).join('')}
            </div>
            ${conv && (conv.ai_paused || conv.control_mode === 'human') ? `<div class="vai-notice">${esc(T('المالك أو الفريق يتولى هذه المحادثة الآن. قد تتأخر ردود الذكاء الاصطناعي.', 'The Stage owner/team has taken over this conversation. AI replies may be paused.', 'Le propriétaire a pris le contrôle de cette conversation.', 'Stage sahibi bu konuşmayı devraldı.'))}</div>` : ''}
            <div class="vai-compose">
              <textarea id="vaiVisInput" rows="1" maxlength="4000" placeholder="${esc(T('اكتب رسالتك للمنصة…', 'Write your message to the Stage…', 'Écrivez votre message…', 'Stage’e mesajınızı yazın…'))}"></textarea>
              <button class="btn" id="vaiVisSend" type="button">${esc(T('إرسال', 'Send', 'Envoyer', 'Gönder'))}</button>
            </div>
            <div class="vai-note">🛡️ ${esc(T('كل رد من الذكاء الاصطناعي يحمل توقيعًا دائمًا. قد يتدخل مالك المنصة البشري في أي وقت.', 'Every AI reply carries a permanent signature. The human Stage owner may join at any time.', 'Chaque réponse IA est signée. Le propriétaire humain peut intervenir.', 'Her AI yanıtı kalıcı bir imza taşır. İnsan sahip her an katılabilir.'))}</div>
          `}
        </div>
      </div>`;

    const refresh = root.querySelector('#vaiVisRefresh');
    if (refresh) refresh.onclick = () => renderVisitor(root, stage);
    const send = root.querySelector('#vaiVisSend');
    if (send) send.onclick = () => sendVisitorMessage(root, stage);
    const input = root.querySelector('#vaiVisInput');
    if (input) {
      input.onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendVisitorMessage(root, stage); } };
    }
    const msgs = root.querySelector('#vaiVisMsgs');
    if (msgs) msgs.scrollTop = msgs.scrollHeight;

    clearVisitorTimer();
    if (!unavailable) {
      S.vis.timer = setInterval(async () => {
        if (!document.body.contains(root) || (BR?.state?.page && BR.state.page !== 'stageView')) { clearVisitorTimer(); return; }
        if (!S.vis.convId) return;
        const rows = await fetchVisitorMessages(S.vis.convId);
        if (rows.length !== S.vis.messages.length) { S.vis.messages = rows; renderVisitor(root, stage); }
      }, 25000);
    }
  }

  function greetingHTML(stage, info) {
    if (!info.greeting) return '';
    return `<div class="vai-msg assistant">
      ${stageAvatar(stage)}
      <div class="vai-bubble">
        <div class="vai-bubble-head"><b>${esc(stage.name)}</b><span class="vai-chip vai-chip-ai">AI</span></div>
        <div class="vai-text">${esc(info.greeting)}</div>
        ${sigHTML()}
      </div>
    </div>`;
  }

  async function sendVisitorMessage(root, stage) {
    if (S.vis.busy) return;
    const input = root.querySelector('#vaiVisInput');
    const btn = root.querySelector('#vaiVisSend');
    const text = String(input?.value || '').trim();
    if (!text) return;
    if (!uid()) { toast(accessReason('login_required')); return; }
    S.vis.busy = true;
    if (btn) { btn.disabled = true; btn.textContent = T('جارٍ الإرسال…', 'Sending…', 'Envoi…', 'Gönderiliyor…'); }
    try {
      const opened = await api('/rest/v1/rpc/vybora_stage_ai_open_conversation', { method: 'POST', body: JSON.stringify({ p_stage_id: stage.id }) });
      const convId = opened.conversation_id;
      S.vis.convId = convId;
      const clientId = uuid();
      let rows = await api('/rest/v1/stage_ai_messages', {
        method: 'POST',
        headers: { Prefer: 'resolution=ignore-duplicates,return=representation' },
        body: JSON.stringify({
          conversation_id: convId, stage_id: stage.id, visitor_id: uid(), sender_user_id: uid(),
          role: 'visitor', content: text, is_ai_generated: false, client_message_id: clientId
        })
      });
      if (input) input.value = '';
      if (!rows || !rows.length) {
        rows = await api(`/rest/v1/stage_ai_messages?conversation_id=eq.${enc(convId)}&client_message_id=eq.${enc(clientId)}&select=*`);
      }
      const saved = rows && rows[0];
      S.vis.messages = await fetchVisitorMessages(convId);
      renderVisitor(root, stage);
      if (saved) {
        const data = await callStageAi({ action: 'reply', stage_id: stage.id, conversation_id: convId, message_id: saved.id }).catch(e => ({ ok: false, error: endpointErrorText(e) }));
        if (data && data.ok === false) {
          toast(data.error === 'ai_unavailable' ? endpointErrorText({ data: { error: 'ai_unavailable' } }) : String(data.error || 'AI error'));
        }
        S.vis.messages = await fetchVisitorMessages(convId);
        renderVisitor(root, stage);
      }
    } catch (e) {
      toast(errText(e));
      if (btn) { btn.disabled = false; }
    } finally {
      S.vis.busy = false;
      const b = root.querySelector('#vaiVisSend');
      if (b) { b.disabled = false; b.textContent = T('إرسال', 'Send', 'Envoyer', 'Gönder'); }
    }
  }

  /* ============================================================
   * OWNER DASHBOARD
   * ============================================================ */
  async function renderDashboard(root, stage) {
    await loadSettings(stage.id);
    const settings = S.settings || defaultSettings(stage.id);
    const tabs = [
      ['overview', T('الرئيسية', 'Overview', 'Aperçu', 'Genel')],
      ['personality', T('الشخصية', 'Personality', 'Personnalité', 'Kişilik')],
      ['knowledge', T('المعرفة', 'Knowledge', 'Connaissances', 'Bilgi')],
      ['replies', T('الردود الثابتة', 'Fixed replies', 'Réponses fixes', 'Sabit yanıtlar')],
      ['conversations', T('المحادثات', 'Conversations', 'Conversations', 'Konuşmalar')],
      ['privacy', T('الخصوصية', 'Privacy', 'Confidentialité', 'Gizlilik')],
      ['analytics', T('الإحصاءات', 'Analytics', 'Statistiques', 'Analitik')],
      ['test', T('اختبار', 'Test', 'Test', 'Test')]
    ];
    if (!tabs.some(t => t[0] === S.sub)) S.sub = 'overview';
    root.innerHTML = `
      <div class="vai-wrap">
        <div class="vai-hero">
          ${stageAvatar(stage)}
          <div class="vai-hero-meta">
            <h3>${esc(stage.name)} · ${esc(T('ذكاء المنصة', 'Stage AI', 'IA de la Stage', 'Stage AI'))}</h3>
            <p>${esc(settings.assistant_name || (stage.name + ' AI'))} · ${settings.enabled ? esc(T('مفعّل', 'Enabled', 'Activé', 'Etkin')) : esc(T('متوقف', 'Disabled', 'Désactivé', 'Kapalı'))} · ${esc(labelOf(MODES, settings.response_mode))}</p>
          </div>
          <div class="vai-row">
            ${settings.enabled ? pill(T('يعمل', 'Online', 'En ligne', 'Çevrimiçi'), 'ok') : pill(T('متوقف', 'Offline', 'Hors ligne', 'Kapalı'), 'off')}
            ${pill(labelOf(MODES, settings.response_mode))}
          </div>
        </div>
        <div class="vys-tabs vai-subtabs" role="tablist">
          ${tabs.map(([k, l]) => `<button type="button" role="tab" class="vys-tab ${S.sub === k ? 'active' : ''}" data-vai-sub="${k}">${esc(l)}</button>`).join('')}
        </div>
        ${!S.ctx.canConfigure ? `<div class="vai-notice">${esc(T('عرض فقط: إعدادات الذكاء الاصطناعي قابلة للتعديل من المالك أو المدير.', 'Read-only: only the Stage owner or an administrator can change AI settings.', 'Lecture seule : propriétaire ou administrateur uniquement.', 'Salt okunur: yalnızca sahip veya yönetici değiştirebilir.'))}</div>` : ''}
        ${S.dbError ? `<div class="vai-notice">${esc(S.dbError)}</div>` : ''}
        <div id="vaiBody" class="vai-body"><div class="vai-empty">${esc(T('جارٍ التحميل…', 'Loading…', 'Chargement…', 'Yükleniyor…'))}</div></div>
      </div>`;
    root.querySelectorAll('[data-vai-sub]').forEach(b => {
      b.onclick = () => { S.sub = b.dataset.vaiSub; renderDashboard(root, stage); };
    });
    S.body = root.querySelector('#vaiBody');
    await renderSub(S.body, stage);
  }

  async function renderSub(body, stage) {
    if (!body) return;
    switch (S.sub) {
      case 'personality': await loadSettings(stage.id); return renderPersonality(body);
      case 'knowledge': await loadKnowledge(stage.id); return renderKnowledge(body);
      case 'replies': await loadRules(stage.id); return renderReplies(body);
      case 'conversations': await loadConvs(stage.id); await loadMembers(stage.id); return renderConversations(body, stage);
      case 'privacy': await loadSettings(stage.id); return renderPrivacy(body);
      case 'analytics': await loadAnalytics(stage.id); return renderAnalytics(body);
      case 'test': await loadSettings(stage.id); await loadRules(stage.id); return renderTest(body);
      default: await loadSettings(stage.id); await loadAnalytics(stage.id); return renderOverview(body, stage);
    }
  }
  const rerender = () => renderSub(S.body, S.stage);

  /* ------------------------------ overview ------------------------------ */
  function renderOverview(body) {
    const s = S.settings || defaultSettings(S.stageId);
    const a = S.analytics;
    body.innerHTML = `
      <div class="vai-card">
        <h4>${esc(T('التحكم الرئيسي', 'Main controls', 'Contrôles principaux', 'Ana kontroller'))}</h4>
        <div class="vai-row" style="justify-content:space-between">
          ${sw('vaiEnabled', s.enabled, T('تفعيل مساعد المنصة الذكي', 'Enable the Stage AI assistant', 'Activer l’assistant IA', 'Stage AI asistanını etkinleştir'))}
          ${pill(s.enabled ? T('الحالة: يعمل', 'Status: online', 'Statut : en ligne', 'Durum: açık') : T('الحالة: متوقف', 'Status: offline', 'Statut : hors ligne', 'Durum: kapalı'), s.enabled ? 'ok' : 'off')}
        </div>
        <div class="vai-hint" style="margin:6px 0 12px">${esc(T('عند الإيقاف لا يرد الذكاء الاصطناعي على أي رسالة، وتبقى المحادثات السابقة محفوظة.', 'When disabled, the AI never replies and previous conversations stay stored.', 'Désactivé : l’IA ne répond plus, les conversations restent.', 'Kapalıyken AI yanıt vermez; eski konuşmalar korunur.'))}</div>

        <label style="font-size:12px;font-weight:800">${esc(T('وضع الرد', 'Response mode', 'Mode de réponse', 'Yanıt modu'))}</label>
        <div class="vai-modes" style="margin:8px 0 12px">
          ${MODES.map(m => `
            <label class="vai-mode ${s.response_mode === m.k ? 'active' : ''}" data-mode-card="${m.k}">
              <span class="vai-row" style="gap:6px"><input type="radio" name="vaiMode" value="${m.k}" ${s.response_mode === m.k ? 'checked' : ''}> <b>${esc(BR?.state?.lang === 'ar' ? m.ar : m.en)}</b></span>
              <span>${esc(BR?.state?.lang === 'ar' ? m.da : m.de)}</span>
            </label>`).join('')}
        </div>

        <div class="vai-grid2">
          ${field(T('من يمكنه المحادثة', 'Who can chat', 'Qui peut discuter', 'Kim sohbet edebilir'), sel('vaiAccess', [
            { k: 'public', ar: 'الجميع', en: 'Everyone' },
            { k: 'followers', ar: 'المتابعون فقط', en: 'Followers only' },
            { k: 'none', ar: 'الزوار ممنوعون (الفريق فقط)', en: 'No visitors (team only)' }
          ], s.visitor_access))}
          <div class="vys-field"><label>${esc(T('الرد التلقائي', 'Automatic replies', 'Réponses automatiques', 'Otomatik yanıt'))}</label>${sw('vaiAutoReply', s.auto_reply_enabled, T('تشغيل الرد التلقائي على رسائل الزوار', 'Auto-reply to visitor messages', 'Répondre automatiquement', 'Ziyaretçilere otomatik yanıt'))}</div>
        </div>

        <div class="vai-row" style="margin-top:10px">
          <button class="btn" id="vaiSaveMain" type="button">${esc(T('حفظ', 'Save', 'Enregistrer', 'Kaydet'))}</button>
          <span class="vai-spacer"></span>
          <span class="vai-mini">${esc(T('هذه الإعدادات تُطبَّق على الردود القادمة فورًا.', 'Applies to new replies immediately.', 'S’applique immédiatement.', 'Yeni yanıtlara hemen uygulanır.'))}</span>
        </div>
      </div>

      <div class="vai-card">
        <h4>${esc(T('ملخص سريع', 'Quick snapshot', 'Aperçu rapide', 'Hızlı özet'))}</h4>
        ${a ? `
          <div class="vai-stats">
            <div class="vai-stat"><b>${num(a.conversations)}</b><span>${esc(T('محادثات', 'Conversations', 'Conversations', 'Konuşmalar'))}</span></div>
            <div class="vai-stat"><b>${num(a.ai_messages)}</b><span>${esc(T('ردود الذكاء', 'AI replies', 'Réponses IA', 'AI yanıtları'))}</span></div>
            <div class="vai-stat"><b>${num(a.visitor_messages)}</b><span>${esc(T('رسائل الزوار', 'Visitor messages', 'Messages visiteurs', 'Ziyaretçi mesajları'))}</span></div>
            <div class="vai-stat"><b>${num(a.takeovers)}</b><span>${esc(T('تدخل بشري', 'Human takeovers', 'Reprises humaines', 'İnsan devralmaları'))}</span></div>
          </div>` : `<div class="vai-empty">${esc(S.analyticsError || T('لا توجد إحصاءات بعد.', 'No analytics yet.', 'Pas encore de statistiques.', 'Henüz analitik yok.'))}</div>`}
        <div class="vai-grid2" style="margin-top:12px">
          <div class="vai-kb-item">
            <div class="vai-kb-meta"><b>${esc(T('الردود الثابتة', 'Fixed replies', 'Réponses fixes', 'Sabit yanıtlar'))}</b><span class="vai-mini">${esc(T('قواعد جاهزة تُطابق رسالة الزائر.', 'Ready rules matched against visitor messages.', 'Règles prêtes.', 'Hazır kurallar.'))}</span></div>
            <button class="btn secondary" data-jump="replies" type="button">${esc(T('إدارة', 'Manage', 'Gérer', 'Yönet'))}</button>
          </div>
          <div class="vai-kb-item">
            <div class="vai-kb-meta"><b>${esc(T('مكتبة المعرفة', 'Knowledge library', 'Base de connaissances', 'Bilgi kütüphanesi'))}</b><span class="vai-mini">${esc(T('المعلومات المسموح للذكاء استخدامها.', 'Information the AI is allowed to use.', 'Informations autorisées.', 'AI’nın kullanabileceği bilgiler.'))}</span></div>
            <button class="btn secondary" data-jump="knowledge" type="button">${esc(T('إدارة', 'Manage', 'Gérer', 'Yönet'))}</button>
          </div>
        </div>
      </div>`;

    body.querySelectorAll('[data-mode-card]').forEach(card => {
      card.onclick = () => {
        body.querySelectorAll('[data-mode-card]').forEach(c => c.classList.remove('active'));
        card.classList.add('active');
        const radio = card.querySelector('input[type=radio]');
        if (radio) radio.checked = true;
      };
    });
    body.querySelectorAll('[data-jump]').forEach(b => b.onclick = () => { S.sub = b.dataset.jump; renderDashboard(document.getElementById('vyStageTabBody'), S.stage); });
    const save = body.querySelector('#vaiSaveMain');
    if (save) save.onclick = async () => {
      if (!S.ctx.canConfigure) return toast(T('ليست لديك صلاحية.', 'No permission.', 'Permission refusée.', 'İzin yok.'));
      const mode = body.querySelector('input[name="vaiMode"]:checked')?.value || 'fixed';
      save.disabled = true;
      await saveSettings({
        enabled: !!body.querySelector('#vaiEnabled')?.checked,
        response_mode: mode,
        auto_reply_enabled: !!body.querySelector('#vaiAutoReply')?.checked,
        visitor_access: body.querySelector('#vaiAccess')?.value || 'followers'
      });
      save.disabled = false;
      rerender();
    };
  }

  /* ------------------------------ personality ------------------------------ */
  function renderPersonality(body) {
    const s = S.settings || defaultSettings(S.stageId);
    body.innerHTML = `
      <div class="vai-card">
        <h4>${esc(T('هوية المساعد', 'Assistant identity', 'Identité de l’assistant', 'Asistan kimliği'))}</h4>
        ${field(T('اسم المساعد الظاهر', 'Assistant display name', 'Nom affiché', 'Görünen ad'), inp('vaiName', s.assistant_name, `maxlength="60" placeholder="${esc(S.stage?.name || 'Stage')} AI"`))}
        <div class="vys-field">
          <label>${esc(T('نبذة عني وأسلوب حديثي للذكاء', 'Owner Bio & Speaking Style', 'Bio & style de parole', 'Sahip biyografisi ve konuşma tarzı'))}</label>
          <div class="vai-hint" style="margin-bottom:4px">Owner Bio &amp; Speaking Style — نبذة عني وأسلوب حديثي للذكاء</div>
          ${ta('vaiOwnerBio', s.owner_bio, `rows="5" maxlength="6000" placeholder="${esc(T('مثال: اسمي… أعمل في… أحب… تواصل مع الزوار بأسلوب… ولا تخترع تفاصيل شخصية.', 'Example: My name is… I work in… I enjoy… Talk to visitors in a friendly way… never invent personal details.', 'Exemple : je m’appelle…', 'Örnek: adım… işim…'))}`)}
        </div>
        ${field(T('أسلوب الحديث المفضل', 'Preferred speaking style', 'Style de parole', 'Konuşma tarzı'), ta('vaiSpeakingStyle', s.speaking_style, 'rows="2" maxlength="3000"'))}
        ${field(T('تعليمات إضافية', 'Additional instructions', 'Instructions supplémentaires', 'Ek talimatlar'), ta('vaiExtra', s.extra_instructions, 'rows="2" maxlength="4000"'))}
      </div>

      <div class="vai-card">
        <h4>${esc(T('الشخصية والتواصل', 'Personality & communication', 'Personnalité & communication', 'Kişilik ve iletişim'))}</h4>
        <div class="vai-grid2">
          ${field(T('نمط الشخصية', 'Personality preset', 'Préréglage', 'Kişilik ön ayarı'), sel('vaiPreset', PRESETS, s.personality_preset))}
          ${field(T('طول الرد', 'Response length', 'Longueur', 'Yanıt uzunluğu'), sel('vaiLength', LENGTHS, s.response_length))}
          ${field(T('اللغة المفضلة', 'Preferred language', 'Langue préférée', 'Tercih edilen dil'), sel('vaiLang', LANGS, s.preferred_language))}
          ${field(T('مستوى الرسمية', 'Formality', 'Formalité', 'Resmiyet'), sel('vaiFormality', [
            { k: 'natural', ar: 'طبيعي', en: 'Natural' },
            { k: 'casual', ar: 'عفوي', en: 'Casual' },
            { k: 'polite', ar: 'مؤدب', en: 'Polite' },
            { k: 'formal', ar: 'رسمي', en: 'Formal' }
          ], s.formality))}
          ${field(T('استخدام الرموز التعبيرية', 'Emoji usage', 'Émojis', 'Emoji kullanımı'), sel('vaiEmoji', [
            { k: 'none', ar: 'بدون', en: 'None' },
            { k: 'minimal', ar: 'قليل جدًا', en: 'Minimal' },
            { k: 'expressive', ar: 'معبّر', en: 'Expressive' }
          ], s.emoji_usage))}
          ${field(T('نبرة الرد', 'Response tone', 'Ton', 'Ton'), inp('vaiTone', s.tone, 'maxlength="120" placeholder="warm, confident…"'))}
        </div>
        ${field(T('تعليمات الشخصية المخصصة (تُستخدم مع «مخصص»)', 'Custom personality instructions (used with Custom)', 'Instructions personnalisées', 'Özel kişilik talimatları'), ta('vaiCustomPersonality', s.custom_personality, 'rows="3" maxlength="4000"'))}
      </div>

      <div class="vai-card">
        <h4>${esc(T('التحية والرد الاحتياطي', 'Greeting & fallback', 'Accueil & secours', 'Karşılama ve yedek'))}</h4>
        <div class="vai-row">${sw('vaiGreetingEnabled', s.greeting_enabled, T('إظهار رسالة الترحيب للزوار', 'Show a greeting to visitors', 'Afficher un accueil', 'Ziyaretçilere karşılama göster'))}</div>
        ${field(T('رسالة الترحيب', 'Greeting message', 'Message d’accueil', 'Karşılama mesajı'), ta('vaiGreeting', s.greeting_message, 'rows="2" maxlength="600"'))}
        ${field(T('الرد الاحتياطي', 'Fallback message', 'Message de secours', 'Yedek yanıt'), ta('vaiFallback', s.fallback_message, 'rows="2" maxlength="600"'), T('يُستخدم عند تعذر الذكاء أو عدم معرفة الإجابة.', 'Used when the AI is unavailable or has no answer.', 'Utilisé si l’IA est indisponible.', 'AI kullanılamadığında kullanılır.'))}
      </div>

      <div class="vai-card">
        <h4>${esc(T('حدود الموضوعات والحدود التقنية', 'Topics & technical limits', 'Sujets & limites', 'Konular ve sınırlar'))}</h4>
        <div class="vai-grid2">
          ${field(T('موضوعات مسموح بها', 'Allowed topics', 'Sujets autorisés', 'İzin verilen konular'), ta('vaiAllowed', s.allowed_topics, 'rows="2" maxlength="1500"'))}
          ${field(T('موضوعات ممنوعة', 'Prohibited topics', 'Sujets interdits', 'Yasak konular'), ta('vaiProhibited', s.prohibited_topics, 'rows="2" maxlength="1500"'))}
          ${field(T('أقصى طول للرد (حرف)', 'Max reply length (chars)', 'Longueur max', 'Maks. yanıt'), inp('vaiMaxChars', s.max_reply_chars, 'type="number" min="120" max="4000"'))}
          ${field(T('رسائل السياق السابقة', 'Previous messages in context', 'Messages de contexte', 'Bağlam mesajları'), inp('vaiCtx', s.context_messages, 'type="number" min="4" max="30"'))}
        </div>
        <div class="vai-row" style="margin-top:8px">
          <button class="btn" id="vaiSavePersonality" type="button">${esc(T('حفظ الشخصية', 'Save personality', 'Enregistrer', 'Kaydet'))}</button>
        </div>
      </div>`;

    const save = body.querySelector('#vaiSavePersonality');
    if (save) save.onclick = async () => {
      if (!S.ctx.canConfigure) return toast(T('ليست لديك صلاحية.', 'No permission.', 'Permission refusée.', 'İzin yok.'));
      save.disabled = true;
      await saveSettings({
        assistant_name: body.querySelector('#vaiName')?.value.trim() || null,
        owner_bio: body.querySelector('#vaiOwnerBio')?.value.trim() || null,
        speaking_style: body.querySelector('#vaiSpeakingStyle')?.value.trim() || null,
        extra_instructions: body.querySelector('#vaiExtra')?.value.trim() || null,
        personality_preset: body.querySelector('#vaiPreset')?.value || 'friendly',
        custom_personality: body.querySelector('#vaiCustomPersonality')?.value.trim() || null,
        response_length: body.querySelector('#vaiLength')?.value || 'medium',
        preferred_language: body.querySelector('#vaiLang')?.value || 'auto',
        formality: body.querySelector('#vaiFormality')?.value || 'natural',
        emoji_usage: body.querySelector('#vaiEmoji')?.value || 'minimal',
        tone: body.querySelector('#vaiTone')?.value.trim() || null,
        greeting_enabled: !!body.querySelector('#vaiGreetingEnabled')?.checked,
        greeting_message: body.querySelector('#vaiGreeting')?.value.trim() || null,
        fallback_message: body.querySelector('#vaiFallback')?.value.trim() || null,
        allowed_topics: body.querySelector('#vaiAllowed')?.value.trim() || null,
        prohibited_topics: body.querySelector('#vaiProhibited')?.value.trim() || null,
        max_reply_chars: Math.max(120, Math.min(4000, Number(body.querySelector('#vaiMaxChars')?.value) || 1200)),
        context_messages: Math.max(4, Math.min(30, Number(body.querySelector('#vaiCtx')?.value) || 12))
      });
      save.disabled = false;
      rerender();
    };
  }

  /* ------------------------------ knowledge ------------------------------ */
  function filteredKnowledge() {
    const f = S.knowledgeFilter;
    return (S.knowledge || []).filter(k => {
      if (f.cat && k.category !== f.cat) return false;
      if (f.q) {
        const q = f.q.toLowerCase();
        if (!((k.title || '') + ' ' + (k.content || '') + ' ' + (k.category || '')).toLowerCase().includes(q)) return false;
      }
      return true;
    });
  }

  function renderKnowledge(body) {
    const editing = S.editKnowledgeId ? (S.knowledge || []).find(k => k.id === S.editKnowledgeId) : null;
    const cats = [{ k: '', ar: 'كل الفئات', en: 'All categories' }, ...KNOW_CATS];
    body.innerHTML = `
      <div class="vai-card">
        <h4>${esc(editing ? T('تعديل معلومة', 'Edit knowledge', 'Modifier', 'Bilgiyi düzenle') : T('إضافة معلومة معتمدة', 'Add approved knowledge', 'Ajouter une connaissance', 'Onaylı bilgi ekle'))}</h4>
        <div class="vai-grid2">
          ${field(T('الفئة', 'Category', 'Catégorie', 'Kategori'), sel('vaiKbCat', KNOW_CATS, editing?.category || 'general'))}
          ${field(T('العنوان (اختياري)', 'Title (optional)', 'Titre', 'Başlık'), inp('vaiKbTitle', editing?.title || '', 'maxlength="160"'))}
        </div>
        ${field(T('المحتوى', 'Content', 'Contenu', 'İçerik'), ta('vaiKbContent', editing?.content || '', 'rows="4" maxlength="8000"'), T('مثال: الخدمات: تصميم الهوية البصرية — من 50 دولارًا.', 'Example: Services: brand identity design — from $50.', 'Exemple : services…', 'Örnek: hizmetler…'))}
        <div class="vai-row">
          <button class="btn" id="vaiKbSave" type="button">${esc(editing ? T('حفظ التعديل', 'Save changes', 'Enregistrer', 'Kaydet') : T('إضافة', 'Add', 'Ajouter', 'Ekle'))}</button>
          ${editing ? `<button class="btn ghost" id="vaiKbCancel" type="button">${esc(T('إلغاء', 'Cancel', 'Annuler', 'İptal'))}</button>` : ''}
          <span class="vai-spacer"></span>
          <span class="vai-mini">${esc(T('تُستخدم هذه المعلومات فقط في ردود الذكاء بعد الحفظ.', 'Only saved knowledge is used by the AI.', 'Seules les connaissances enregistrées sont utilisées.', 'Yalnızca kayıtlı bilgiler kullanılır.'))}</span>
        </div>
      </div>

      <div class="vai-card">
        <div class="vai-row">
          <h4 style="margin:0">${esc(T('مكتبة المعرفة', 'Knowledge library', 'Base de connaissances', 'Bilgi kütüphanesi'))} <span class="vai-pill">${S.knowledge.length}</span></h4>
          <span class="vai-spacer"></span>
          <button class="btn secondary" id="vaiKbRefresh" type="button">${esc(T('تحديث', 'Refresh', 'Actualiser', 'Yenile'))}</button>
        </div>
        <div class="vai-grid2" style="margin:10px 0">
          <input id="vaiKbSearch" value="${esc(S.knowledgeFilter.q)}" placeholder="${esc(T('ابحث في المعرفة…', 'Search knowledge…', 'Rechercher…', 'Bilgide ara…'))}">
          <select id="vaiKbFilter">${cats.map(c => `<option value="${esc(c.k)}" ${S.knowledgeFilter.cat === c.k ? 'selected' : ''}>${esc(BR?.state?.lang === 'ar' ? c.ar : c.en)}</option>`).join('')}</select>
        </div>
        <div id="vaiKbListWrap">${knowledgeListHTML()}</div>
      </div>`;

    const save = body.querySelector('#vaiKbSave');
    if (save) save.onclick = async () => {
      if (!S.ctx.canConfigure) return toast(T('ليست لديك صلاحية.', 'No permission.', 'Permission refusée.', 'İzin yok.'));
      const content = body.querySelector('#vaiKbContent')?.value.trim();
      if (!content) return toast(T('أضف محتوى المعلومة.', 'Add the knowledge content.', 'Ajoutez le contenu.', 'İçerik ekleyin.'));
      const payload = {
        stage_id: S.stageId,
        category: body.querySelector('#vaiKbCat')?.value || 'general',
        title: body.querySelector('#vaiKbTitle')?.value.trim() || null,
        content
      };
      save.disabled = true;
      try {
        if (S.editKnowledgeId) {
          await api(`/rest/v1/stage_ai_knowledge?id=eq.${enc(S.editKnowledgeId)}&stage_id=eq.${enc(S.stageId)}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(payload) });
        } else {
          await api('/rest/v1/stage_ai_knowledge', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ ...payload, created_by: uid() }) });
        }
        S.editKnowledgeId = null;
        await loadKnowledge(S.stageId, true);
        toast(T('تم الحفظ', 'Saved', 'Enregistré', 'Kaydedildi'));
        rerender();
      } catch (e) { toast(errText(e)); save.disabled = false; }
    };
    const cancel = body.querySelector('#vaiKbCancel');
    if (cancel) cancel.onclick = () => { S.editKnowledgeId = null; rerender(); };
    const refresh = body.querySelector('#vaiKbRefresh');
    if (refresh) refresh.onclick = async () => { await loadKnowledge(S.stageId, true); rerender(); };
    const search = body.querySelector('#vaiKbSearch');
    if (search) search.oninput = () => {
      S.knowledgeFilter.q = search.value;
      const wrap = body.querySelector('#vaiKbListWrap');
      if (wrap) { wrap.innerHTML = knowledgeListHTML(); bindKnowledgeList(body); }
    };
    const filter = body.querySelector('#vaiKbFilter');
    if (filter) filter.onchange = () => { S.knowledgeFilter.cat = filter.value; rerender(); };
    bindKnowledgeList(body);
  }

  function knowledgeListHTML() {
    const list = filteredKnowledge();
    if (!list.length) return `<div class="vai-empty">${esc(T('لا توجد معلومات مطابقة.', 'No matching knowledge.', 'Aucune connaissance.', 'Eşleşen bilgi yok.'))}</div>`;
    return `<div class="vys-list">${list.map(k => `
      <div class="vai-kb-item">
        <div class="vai-kb-meta">
          <b>${esc(k.title || catLabel(k.category))} ${k.is_active === false ? pill(T('معطّل', 'Inactive', 'Inactif', 'Pasif'), 'off') : ''}</b>
          <span class="vai-mini">${esc(catLabel(k.category))} · ${esc(fmtDate(k.created_at))}</span>
          <div class="vai-kb-text">${esc((k.content || '').slice(0, 220))}${(k.content || '').length > 220 ? '…' : ''}</div>
        </div>
        <div class="vai-kb-actions">
          <button class="btn ghost" data-kb-toggle="${esc(k.id)}" data-active="${k.is_active === false ? '0' : '1'}" type="button">${esc(k.is_active === false ? T('تفعيل', 'Enable', 'Activer', 'Etkinleştir') : T('تعطيل', 'Disable', 'Désactiver', 'Devre dışı'))}</button>
          <button class="btn ghost" data-kb-edit="${esc(k.id)}" type="button">${esc(T('تعديل', 'Edit', 'Modifier', 'Düzenle'))}</button>
          <button class="btn ghost" data-kb-del="${esc(k.id)}" type="button">${esc(T('حذف', 'Delete', 'Supprimer', 'Sil'))}</button>
        </div>
      </div>`).join('')}</div>`;
  }

  function bindKnowledgeList(body) {
    body.querySelectorAll('[data-kb-edit]').forEach(b => b.onclick = () => { S.editKnowledgeId = b.dataset.kbEdit; rerender(); });
    body.querySelectorAll('[data-kb-del]').forEach(b => b.onclick = async () => {
      if (!S.ctx.canConfigure) return toast(T('ليست لديك صلاحية.', 'No permission.', 'Permission refusée.', 'İzin yok.'));
      if (!confirm(T('حذف هذه المعلومة من مكتبة الذكاء؟', 'Delete this knowledge entry?', 'Supprimer cette connaissance ?', 'Bu bilgi silinsin mi?'))) return;
      try {
        await api(`/rest/v1/stage_ai_knowledge?id=eq.${enc(b.dataset.kbDel)}&stage_id=eq.${enc(S.stageId)}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
        await loadKnowledge(S.stageId, true);
        toast(T('تم الحذف', 'Deleted', 'Supprimée', 'Silindi'));
        rerender();
      } catch (e) { toast(errText(e)); }
    });
    body.querySelectorAll('[data-kb-toggle]').forEach(b => b.onclick = async () => {
      if (!S.ctx.canConfigure) return toast(T('ليست لديك صلاحية.', 'No permission.', 'Permission refusée.', 'İzin yok.'));
      try {
        await api(`/rest/v1/stage_ai_knowledge?id=eq.${enc(b.dataset.kbToggle)}&stage_id=eq.${enc(S.stageId)}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ is_active: b.dataset.active !== '1' }) });
        await loadKnowledge(S.stageId, true);
        rerender();
      } catch (e) { toast(errText(e)); }
    });
  }

  /* ------------------------------ fixed replies ------------------------------ */
  function normalizeText(s) {
    return String(s || '').toLowerCase()
      .replace(/[\u064B-\u065F\u0670]/g, '')
      .replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
      .replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
  }
  function matchRule(rules, message, language) {
    const text = normalizeText(message);
    const langScore = (r) => (!language || !r.language || r.language === 'auto' || r.language === language) ? 1 : 0;
    const enabled = (rules || []).filter(r => r && r.is_enabled !== false)
      .sort((a, b) => (langScore(b) - langScore(a)) || ((Number(b.priority) || 0) - (Number(a.priority) || 0)));
    for (const rule of enabled) {
      if (rule.is_fallback) continue;
      const keys = (rule.keywords || []).map(normalizeText).filter(Boolean);
      const q = normalizeText(rule.question);
      if (rule.match_mode === 'exact') {
        if (q && q === text) return rule;
        if (keys.some(k => k === text)) return rule;
      } else if (rule.match_mode === 'contains') {
        if (q && text.includes(q)) return rule;
        if (keys.some(k => text.includes(k))) return rule;
      } else {
        const tokens = text.split(' ');
        const hit = (k) => k.includes(' ') ? text.includes(k) : tokens.some(t => t === k || (k.length >= 4 && t.includes(k)));
        if (keys.some(hit)) return rule;
      }
    }
    return enabled.find(r => r.is_fallback) || null;
  }

  function renderReplies(body) {
    const editing = S.editRuleId ? (S.rules || []).find(r => r.id === S.editRuleId) : null;
    const sorted = [...(S.rules || [])].sort((a, b) => (Number(b.priority) || 0) - (Number(a.priority) || 0));
    body.innerHTML = `
      <div class="vai-card">
        <h4>${esc(editing ? T('تعديل قاعدة رد', 'Edit reply rule', 'Modifier la règle', 'Kuralı düzenle') : T('إضافة رد تلقائي ثابت', 'Add a fixed automatic reply', 'Ajouter une réponse fixe', 'Sabit yanıt ekle'))}</h4>
        <div class="vai-grid2">
          ${field(T('السؤال / العبارة المتوقعة', 'Expected question', 'Question attendue', 'Beklenen soru'), inp('vaiRuleQ', editing?.question || '', 'maxlength="300"'))}
          ${field(T('الكلمات المفتاحية (مفصولة بفاصلة)', 'Keywords (comma separated)', 'Mots-clés (virgules)', 'Anahtar kelimeler (virgül)'), inp('vaiRuleKeys', (editing?.keywords || []).join(', '), 'maxlength="600"'))}
        </div>
        ${field(T('الرد', 'Answer', 'Réponse', 'Yanıt'), ta('vaiRuleA', editing?.answer || '', 'rows="3" maxlength="4000"'))}
        <div class="vai-grid3">
          ${field(T('طريقة المطابقة', 'Match mode', 'Mode', 'Eşleşme'), sel('vaiRuleMode', [
            { k: 'keywords', ar: 'كلمات مفتاحية', en: 'Keywords' },
            { k: 'contains', ar: 'يحتوي النص', en: 'Contains text' },
            { k: 'exact', ar: 'تطابق تام', en: 'Exact match' }
          ], editing?.match_mode || 'keywords'))}
          ${field(T('الأولوية', 'Priority', 'Priorité', 'Öncelik'), inp('vaiRulePriority', editing?.priority ?? 0, 'type="number" step="1"'))}
          ${field(T('اللغة', 'Language', 'Langue', 'Dil'), sel('vaiRuleLang', LANGS, editing?.language || 'auto'))}
        </div>
        <div class="vai-row" style="margin-top:4px">
          ${sw('vaiRuleEnabled', editing ? editing.is_enabled !== false : true, T('مفعّل', 'Enabled', 'Activée', 'Etkin'))}
          ${sw('vaiRuleFallback', !!editing?.is_fallback, T('رد احتياطي افتراضي', 'Default fallback reply', 'Réponse de secours', 'Varsayılan yedek yanıt'))}
        </div>
        <div class="vai-row" style="margin-top:10px">
          <button class="btn" id="vaiRuleSave" type="button">${esc(editing ? T('حفظ التعديل', 'Save changes', 'Enregistrer', 'Kaydet') : T('إضافة القاعدة', 'Add rule', 'Ajouter', 'Kural ekle'))}</button>
          ${editing ? `<button class="btn ghost" id="vaiRuleCancel" type="button">${esc(T('إلغاء', 'Cancel', 'Annuler', 'İptal'))}</button>` : ''}
          <span class="vai-spacer"></span>
          <span class="vai-mini">${esc(T('الأولوية الأعلى تُختبر أولًا. القاعدة الاحتياطية تُستخدم عند عدم وجود مطابقة.', 'Higher priority is matched first. Fallback is used when nothing matches.', 'Priorité plus élevée d’abord.', 'Yüksek öncelik önce denenir.'))}</span>
        </div>
      </div>

      <div class="vai-card">
        <h4>${esc(T('اختبار مطابقة', 'Test matching', 'Tester', 'Eşleşmeyi test et'))}</h4>
        <div class="vai-tester">
          <div class="vai-row"><input id="vaiRuleTestInput" placeholder="${esc(T('اكتب رسالة زائر…', 'Type a visitor message…', 'Message du visiteur…', 'Ziyaretçi mesajı…'))}" style="flex:1"><button class="btn secondary" id="vaiRuleTestBtn" type="button">${esc(T('اختبار', 'Test', 'Tester', 'Test'))}</button></div>
          <div class="vai-tester-out" id="vaiRuleTestOut">${esc(T('سيظهر هنا الرد المطابق.', 'The matched reply appears here.', 'La réponse correspondante s’affiche ici.', 'Eşleşen yanıt burada görünür.'))}</div>
        </div>
      </div>

      <div class="vai-card">
        <div class="vai-row"><h4 style="margin:0">${esc(T('قواعد الردود', 'Reply rules', 'Règles de réponse', 'Yanıt kuralları'))} <span class="vai-pill">${(S.rules || []).length}</span></h4><span class="vai-spacer"></span><button class="btn secondary" id="vaiRuleRefresh" type="button">${esc(T('تحديث', 'Refresh', 'Actualiser', 'Yenile'))}</button></div>
        ${sorted.length ? `<div class="vys-list" style="margin-top:10px">${sorted.map(r => `
          <div class="vai-rule-item">
            <div class="vai-kb-meta">
              <b>${esc(r.question || (r.keywords || []).join(', ') || T('بدون سؤال', 'No question', 'Sans question', 'Soru yok'))} ${r.is_fallback ? pill(T('احتياطي', 'Fallback', 'Secours', 'Yedek'), 'warn') : ''} ${r.is_enabled === false ? pill(T('معطّل', 'Off', 'Désactivée', 'Kapalı'), 'off') : pill(T('مفعّل', 'On', 'Activée', 'Açık'), 'ok')}</b>
              <span class="vai-mini">${esc(T('أولوية', 'Priority', 'Priorité', 'Öncelik'))}: ${esc(r.priority ?? 0)} · ${esc(r.match_mode || 'keywords')}${(r.keywords || []).length ? ' · ' + esc((r.keywords || []).join(', ')) : ''}</span>
              <div class="vai-kb-text">${esc((r.answer || '').slice(0, 200))}</div>
            </div>
            <div class="vai-kb-actions">
              <button class="btn ghost" data-rule-toggle="${esc(r.id)}" data-enabled="${r.is_enabled === false ? '0' : '1'}" type="button">${esc(r.is_enabled === false ? T('تفعيل', 'Enable', 'Activer', 'Etkinleştir') : T('تعطيل', 'Disable', 'Désactiver', 'Kapat'))}</button>
              <button class="btn ghost" data-rule-edit="${esc(r.id)}" type="button">${esc(T('تعديل', 'Edit', 'Modifier', 'Düzenle'))}</button>
              <button class="btn ghost" data-rule-del="${esc(r.id)}" type="button">${esc(T('حذف', 'Delete', 'Supprimer', 'Sil'))}</button>
            </div>
          </div>`).join('')}</div>` : `<div class="vai-empty" style="margin-top:10px">${esc(T('لا توجد قواعد بعد.', 'No rules yet.', 'Aucune règle.', 'Henüz kural yok.'))}</div>`}
      </div>`;

    const save = body.querySelector('#vaiRuleSave');
    if (save) save.onclick = async () => {
      if (!S.ctx.canConfigure) return toast(T('ليست لديك صلاحية.', 'No permission.', 'Permission refusée.', 'İzin yok.'));
      const answer = body.querySelector('#vaiRuleA')?.value.trim();
      if (!answer) return toast(T('اكتب الرد.', 'Write the answer.', 'Écrivez la réponse.', 'Yanıtı yazın.'));
      const keywords = String(body.querySelector('#vaiRuleKeys')?.value || '').split(/[,،]/).map(x => x.trim()).filter(Boolean).slice(0, 30);
      const payload = {
        stage_id: S.stageId,
        question: body.querySelector('#vaiRuleQ')?.value.trim() || null,
        answer,
        keywords,
        match_mode: body.querySelector('#vaiRuleMode')?.value || 'keywords',
        priority: Number(body.querySelector('#vaiRulePriority')?.value) || 0,
        is_enabled: !!body.querySelector('#vaiRuleEnabled')?.checked,
        is_fallback: !!body.querySelector('#vaiRuleFallback')?.checked,
        language: body.querySelector('#vaiRuleLang')?.value || 'auto'
      };
      save.disabled = true;
      try {
        if (S.editRuleId) {
          await api(`/rest/v1/stage_ai_auto_replies?id=eq.${enc(S.editRuleId)}&stage_id=eq.${enc(S.stageId)}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(payload) });
        } else {
          await api('/rest/v1/stage_ai_auto_replies', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(payload) });
        }
        S.editRuleId = null;
        await loadRules(S.stageId, true);
        toast(T('تم الحفظ', 'Saved', 'Enregistré', 'Kaydedildi'));
        rerender();
      } catch (e) { toast(errText(e)); save.disabled = false; }
    };
    const cancel = body.querySelector('#vaiRuleCancel');
    if (cancel) cancel.onclick = () => { S.editRuleId = null; rerender(); };
    const refresh = body.querySelector('#vaiRuleRefresh');
    if (refresh) refresh.onclick = async () => { await loadRules(S.stageId, true); rerender(); };
    const testBtn = body.querySelector('#vaiRuleTestBtn');
    if (testBtn) testBtn.onclick = () => {
      const msg = body.querySelector('#vaiRuleTestInput')?.value || '';
      const out = body.querySelector('#vaiRuleTestOut');
      const rule = matchRule(S.rules || [], msg);
      if (!rule) { out.textContent = T('لا توجد قاعدة مطابقة ولن يُرسل أي رد.', 'No rule matched; no reply would be sent.', 'Aucune règle ne correspond.', 'Eşleşen kural yok.'); return; }
      out.textContent = `${rule.is_fallback ? T('رد احتياطي', 'Fallback', 'Secours', 'Yedek') : T('قاعدة مطابقة', 'Matched rule', 'Règle trouvée', 'Kural eşleşti')} (#${String(rule.id).slice(0, 8)})\n${rule.answer}`;
    };
    body.querySelectorAll('[data-rule-edit]').forEach(b => b.onclick = () => { S.editRuleId = b.dataset.ruleEdit; rerender(); });
    body.querySelectorAll('[data-rule-del]').forEach(b => b.onclick = async () => {
      if (!S.ctx.canConfigure) return toast(T('ليست لديك صلاحية.', 'No permission.', 'Permission refusée.', 'İzin yok.'));
      if (!confirm(T('حذف قاعدة الرد؟', 'Delete this reply rule?', 'Supprimer cette règle ?', 'Bu kural silinsin mi?'))) return;
      try {
        await api(`/rest/v1/stage_ai_auto_replies?id=eq.${enc(b.dataset.ruleDel)}&stage_id=eq.${enc(S.stageId)}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
        await loadRules(S.stageId, true);
        rerender();
      } catch (e) { toast(errText(e)); }
    });
    body.querySelectorAll('[data-rule-toggle]').forEach(b => b.onclick = async () => {
      if (!S.ctx.canConfigure) return toast(T('ليست لديك صلاحية.', 'No permission.', 'Permission refusée.', 'İzin yok.'));
      try {
        await api(`/rest/v1/stage_ai_auto_replies?id=eq.${enc(b.dataset.ruleToggle)}&stage_id=eq.${enc(S.stageId)}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ is_enabled: b.dataset.enabled !== '1' }) });
        await loadRules(S.stageId, true);
        rerender();
      } catch (e) { toast(errText(e)); }
    });
  }

  /* ------------------------------ conversations ------------------------------ */
  async function loadConvMessages(convId) {
    try {
      S.convMessages = await api(`/rest/v1/stage_ai_messages?conversation_id=eq.${enc(convId)}&select=*&order=created_at.asc&limit=300`) || [];
      await loadProfiles(S.convMessages.map(m => m.sender_user_id || m.visitor_id));
    } catch (e) {
      S.convMessages = [];
      toast(errText(e));
    }
  }

  function convStatusPill(c) {
    if (c.status === 'handled') return pill(T('تمت المعالجة', 'Handled', 'Traitée', 'İşlendi'), 'ok');
    if (c.status === 'archived') return pill(T('مؤرشفة', 'Archived', 'Archivée', 'Arşiv'), 'off');
    return pill(T('مفتوحة', 'Open', 'Ouverte', 'Açık'));
  }
  function convControlPill(c) {
    if (c.ai_paused || c.control_mode === 'human') return pill(T('بشري', 'Human', 'Humain', 'İnsan'), 'warn');
    return pill(T('ذكاء اصطناعي', 'AI', 'IA', 'AI'), 'ok');
  }

  function convUnread(c) {
    if (!c.last_message_at || c.last_message_role !== 'visitor') return false;
    return !c.owner_last_seen || new Date(c.last_message_at).getTime() > new Date(c.owner_last_seen).getTime();
  }

  function renderConversations(body, stage) {
    if (S.convId) return renderThread(body, stage);
    const q = String(S.convSearch || '').trim().toLowerCase();
    const list = (S.convs || []).filter(c => {
      if (S.convFilter === 'human' ? !(c.ai_paused || c.control_mode === 'human') : S.convFilter !== 'all' && c.status !== S.convFilter) return false;
      if (!q) return true;
      const p = S.profiles[c.visitor_id] || {};
      return (displayName(p, c.visitor_id) + ' ' + (c.last_message_preview || '')).toLowerCase().includes(q);
    });
    body.innerHTML = `
      <div class="vai-card">
        <div class="vai-row">
          <h4 style="margin:0">${esc(T('محادثات الزوار', 'Visitor conversations', 'Conversations des visiteurs', 'Ziyaretçi konuşmaları'))} <span class="vai-pill">${(S.convs || []).length}</span></h4>
          <span class="vai-spacer"></span>
          <input id="vaiConvSearch" value="${esc(S.convSearch || '')}" placeholder="${esc(T('ابحث…', 'Search…', 'Rechercher…', 'Ara…'))}" style="width:150px">
          <select id="vaiConvFilter" style="width:auto">
            <option value="all" ${S.convFilter === 'all' ? 'selected' : ''}>${esc(T('الكل', 'All', 'Tout', 'Tümü'))}</option>
            <option value="open" ${S.convFilter === 'open' ? 'selected' : ''}>${esc(T('مفتوحة', 'Open', 'Ouvertes', 'Açık'))}</option>
            <option value="handled" ${S.convFilter === 'handled' ? 'selected' : ''}>${esc(T('معالجة', 'Handled', 'Traitées', 'İşlendi'))}</option>
            <option value="human" ${S.convFilter === 'human' ? 'selected' : ''}>${esc(T('تدخل بشري', 'Human takeover', 'Reprise humaine', 'İnsan devraldı'))}</option>
          </select>
          <button class="btn secondary" id="vaiConvRefresh" type="button">${esc(T('تحديث', 'Refresh', 'Actualiser', 'Yenile'))}</button>
        </div>
        ${list.length ? `<div class="vys-list" style="margin-top:10px">${list.map(c => {
          const p = S.profiles[c.visitor_id] || {};
          return `<div class="vai-conv-item ${convUnread(c) ? 'unread' : ''}" data-conv="${esc(c.id)}">
            ${userAvatar(p, c.visitor_id)}
            <div class="vai-kb-meta">
              <b>${esc(displayName(p, c.visitor_id))}</b>
              <span class="vai-mini">${esc(c.last_message_preview || T('لا رسائل بعد', 'No messages yet', 'Aucun message', 'Henüz mesaj yok'))}</span>
              <span class="vai-mini">${esc(fmtDate(c.last_message_at || c.created_at))}</span>
            </div>
            <div class="vai-kb-actions">${convControlPill(c)}${convStatusPill(c)}</div>
          </div>`;
        }).join('')}</div>` : `<div class="vai-empty" style="margin-top:10px">${esc(T('لا توجد محادثات مطابقة.', 'No matching conversations.', 'Aucune conversation correspondante.', 'Eşleşen konuşma yok.'))}</div>`}
      </div>`;
    const f = body.querySelector('#vaiConvFilter');
    if (f) f.onchange = () => { S.convFilter = f.value; rerender(); };
    const search = body.querySelector('#vaiConvSearch');
    if (search) search.oninput = () => { S.convSearch = search.value; rerender(); };
    const rf = body.querySelector('#vaiConvRefresh');
    if (rf) rf.onclick = async () => { await loadConvs(S.stageId, true); rerender(); };
    body.querySelectorAll('[data-conv]').forEach(el => el.onclick = async () => {
      S.convId = el.dataset.conv;
      S.conv = (S.convs || []).find(c => c.id === S.convId) || null;
      if (S.conv) {
        S.conv.owner_last_seen = new Date().toISOString();
        api(`/rest/v1/stage_ai_conversations?id=eq.${enc(S.convId)}&stage_id=eq.${enc(S.stageId)}`, {
          method: 'PATCH', headers: { Prefer: 'return=minimal' },
          body: JSON.stringify({ owner_last_seen: S.conv.owner_last_seen })
        }).catch(() => {});
      }
      await loadConvMessages(S.convId);
      rerender();
    });
  }

  function renderThread(body, stage) {
    const c = S.conv || (S.convs || []).find(x => x.id === S.convId) || {};
    const p = S.profiles[c.visitor_id] || {};
    const assigned = c.assigned_to ? (S.profiles[c.assigned_to] || {}) : null;
    const memberOptions = [{ k: '', ar: 'غير معيّن', en: 'Unassigned' }, ...(S.members || []).map(m => ({ k: m.user_id, ar: displayName(S.profiles[m.user_id], m.user_id), en: displayName(S.profiles[m.user_id], m.user_id) }))];
    body.innerHTML = `
      <div class="vai-card vai-thread">
        <div class="vai-thread-head">
          ${userAvatar(p, c.visitor_id)}
          <div style="flex:1;min-width:160px">
            <b>${esc(displayName(p, c.visitor_id))}</b>
            <div class="vai-mini">${esc(T('محادثة مع', 'Conversation with', 'Conversation avec', 'Şununla konuşma'))} ${esc(stage.name)} · ${esc(fmtDate(c.created_at))}</div>
          </div>
          ${convControlPill(c)} ${convStatusPill(c)}
          <button class="btn ghost" id="vaiThreadBack" type="button">← ${esc(T('رجوع', 'Back', 'Retour', 'Geri'))}</button>
        </div>
        <div class="vai-thread-actions" style="margin:10px 0">
          ${c.ai_paused || c.control_mode === 'human'
            ? `<button class="btn secondary" data-conv-resume="1" type="button">${esc(T('استئناف الذكاء الاصطناعي', 'Resume AI', 'Reprendre l’IA', 'AI’yı sürdür'))}</button>`
            : `<button class="btn secondary" data-conv-pause="1" type="button">${esc(T('إيقاف الذكاء والتولي', 'Pause AI & take over', 'Pause IA & reprendre', 'AI’yı duraklat & devral'))}</button>`}
          ${c.status === 'handled'
            ? `<button class="btn secondary" data-conv-reopen="1" type="button">${esc(T('إعادة فتح', 'Reopen', 'Rouvrir', 'Yeniden aç'))}</button>`
            : `<button class="btn secondary" data-conv-handle="1" type="button">${esc(T('تمت المعالجة', 'Mark handled', 'Marquer traitée', 'İşlendi'))}</button>`}
          <select id="vaiAssign" style="width:auto">
            ${memberOptions.map(o => `<option value="${esc(o.k)}" ${String(c.assigned_to || '') === String(o.k) ? 'selected' : ''}>${esc(BR?.state?.lang === 'ar' ? o.ar : o.en)}</option>`).join('')}
          </select>
          <span class="vai-spacer"></span>
          <button class="btn ghost" data-conv-del="1" type="button">${esc(T('حذف المحادثة', 'Delete conversation', 'Supprimer', 'Konuşmayı sil'))}</button>
        </div>
        ${assigned ? `<div class="vai-mini">${esc(T('مسندة إلى', 'Assigned to', 'Assignée à', 'Atandı'))}: ${esc(displayName(assigned, c.assigned_to))}</div>` : ''}

        <div class="vai-msgs" id="vaiThreadMsgs" style="max-height:460px;margin-top:8px">
          ${(S.convMessages || []).map(m => messageBubble(m, stage)).join('') || `<div class="vai-empty">${esc(T('لا رسائل بعد.', 'No messages yet.', 'Aucun message.', 'Henüz mesaj yok.'))}</div>`}
        </div>

        <div class="vai-compose" style="margin-top:10px">
          <textarea id="vaiOwnerInput" rows="1" maxlength="4000" placeholder="${esc(T('اكتب ردًا بشريًا… (سيتم إيقاف الذكاء تلقائيًا)', 'Write a human reply… (AI pauses automatically)', 'Réponse humaine…', 'İnsan yanıtı…'))}"></textarea>
          <button class="btn" id="vaiOwnerSend" type="button">${esc(T('إرسال', 'Send', 'Envoyer', 'Gönder'))}</button>
        </div>
        <div class="vai-note" style="margin-top:8px">⚠️ ${esc(T('الردود اليدوية لا تحمل توقيع الذكاء الاصطناعي، ويتم تمييزها كرد بشري.', 'Manual replies never carry the AI signature and are marked as human.', 'Les réponses manuelles sont marquées humaines.', 'Manuel yanıtlar insan olarak işaretlenir.'))}</div>
      </div>`;

    body.querySelector('#vaiThreadBack').onclick = () => { S.convId = null; S.conv = null; S.convMessages = []; rerender(); };
    const patchConv = async (patch) => {
      try {
        await api(`/rest/v1/stage_ai_conversations?id=eq.${enc(S.convId)}&stage_id=eq.${enc(S.stageId)}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(patch) });
        await loadConvs(S.stageId, true);
        S.conv = (S.convs || []).find(x => x.id === S.convId) || { ...c, ...patch };
        rerender();
      } catch (e) { toast(errText(e)); }
    };
    const pause = body.querySelector('[data-conv-pause]');
    if (pause) pause.onclick = () => patchConv({ ai_paused: true, control_mode: 'human', controlled_by: uid() });
    const resume = body.querySelector('[data-conv-resume]');
    if (resume) resume.onclick = () => patchConv({ ai_paused: false, control_mode: 'ai', controlled_by: null });
    const handle = body.querySelector('[data-conv-handle]');
    if (handle) handle.onclick = () => patchConv({ status: 'handled' });
    const reopen = body.querySelector('[data-conv-reopen]');
    if (reopen) reopen.onclick = () => patchConv({ status: 'open' });
    const assign = body.querySelector('#vaiAssign');
    if (assign) assign.onchange = () => patchConv({ assigned_to: assign.value || null });
    const del = body.querySelector('[data-conv-del]');
    if (del) del.onclick = async () => {
      if (!confirm(T('حذف هذه المحادثة وكل رسائلها نهائيًا؟', 'Permanently delete this conversation and all its messages?', 'Supprimer définitivement cette conversation ?', 'Bu konuşma ve tüm mesajları kalıcı olarak silinsin mi?'))) return;
      try {
        await api(`/rest/v1/stage_ai_conversations?id=eq.${enc(S.convId)}&stage_id=eq.${enc(S.stageId)}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
        S.convId = null; S.conv = null; S.convMessages = [];
        await loadConvs(S.stageId, true);
        toast(T('تم الحذف', 'Deleted', 'Supprimée', 'Silindi'));
        rerender();
      } catch (e) { toast(errText(e)); }
    };
    const send = body.querySelector('#vaiOwnerSend');
    if (send) send.onclick = async () => {
      const input = body.querySelector('#vaiOwnerInput');
      const text = String(input?.value || '').trim();
      if (!text) return;
      send.disabled = true;
      try {
        if (!(c.ai_paused || c.control_mode === 'human')) {
          await api(`/rest/v1/stage_ai_conversations?id=eq.${enc(S.convId)}&stage_id=eq.${enc(S.stageId)}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ ai_paused: true, control_mode: 'human', controlled_by: uid() }) });
        }
        await api('/rest/v1/stage_ai_messages', {
          method: 'POST',
          headers: { Prefer: 'return=minimal' },
          body: JSON.stringify({
            conversation_id: S.convId, stage_id: S.stageId, visitor_id: c.visitor_id,
            sender_user_id: uid(), role: 'owner', content: text, is_ai_generated: false
          })
        });
        input.value = '';
        await loadConvMessages(S.convId);
        await loadConvs(S.stageId, true);
        S.conv = (S.convs || []).find(x => x.id === S.convId) || S.conv;
        rerender();
      } catch (e) { toast(errText(e)); send.disabled = false; }
    };
    const msgs = body.querySelector('#vaiThreadMsgs');
    if (msgs) msgs.scrollTop = msgs.scrollHeight;
  }

  /* ------------------------------ privacy ------------------------------ */
  function renderPrivacy(body) {
    const s = S.settings || defaultSettings(S.stageId);
    body.innerHTML = `
      <div class="vai-card">
        <h4>${esc(T('الخصوصية والصلاحيات', 'Privacy & permissions', 'Confidentialité & permissions', 'Gizlilik ve izinler'))}</h4>
        <div class="vai-grid2">
          ${field(T('من يمكنه المحادثة', 'Who can chat', 'Qui peut discuter', 'Kim sohbet edebilir'), sel('vaiPrivAccess', [
            { k: 'public', ar: 'الجميع', en: 'Everyone' },
            { k: 'followers', ar: 'المتابعون فقط', en: 'Followers only' },
            { k: 'none', ar: 'لا أحد (الفريق فقط)', en: 'No visitors (team only)' }
          ], s.visitor_access))}
          ${field(T('مدة الاحتفاظ بالمحادثات (أيام)', 'Conversation retention (days)', 'Conservation (jours)', 'Saklama (gün)'), inp('vaiRetention', s.retention_days, 'type="number" min="1" max="3650"'), T('تُحذف المحادثات القديمة عند تشغيل مهمة التنظيف المجدولة.', 'Old conversations are removed when the scheduled cleanup runs.', 'Nettoyage planifié.', 'Zamanlanmış temizlikle silinir.'))}
        </div>
        <div class="vai-row" style="margin-top:8px"><button class="btn" id="vaiSavePrivacy" type="button">${esc(T('حفظ', 'Save', 'Enregistrer', 'Kaydet'))}</button></div>
      </div>

      <div class="vai-card">
        <h4>${esc(T('كيف تُحمى بيانات المنصة', 'How Stage data is protected', 'Protection des données', 'Veri koruması'))}</h4>
        <ul class="vai-mini" style="line-height:1.8;margin:0;padding-inline-start:18px">
          <li>${esc(T('كل منصة لها إعداداتها ومكتبة معرفتها ومحادثاتها المعزولة عبر RLS.', 'Every Stage has isolated settings, knowledge and conversations enforced by RLS.', 'Chaque Stage est isolée par RLS.', 'Her Stage RLS ile izole edilir.'))}</li>
          <li>${esc(T('الزائر يرى محادثته فقط، ولا يصل إلى إعدادات المنصة أو مكتبة المعرفة.', 'A visitor can only read their own conversation, never the Stage settings or knowledge library.', 'Le visiteur ne voit que sa conversation.', 'Ziyaretçi yalnızca kendi konuşmasını görür.'))}</li>
          <li>${esc(T('ردود الذكاء تُنشأ على الخادم فقط، ولا يمكن للواجهة تزوير توقيع VYBORA AI.', 'AI replies are created server-side only; the browser can never forge the VYBORA AI signature.', 'Les réponses IA sont créées côté serveur.', 'AI yanıtları yalnızca sunucuda oluşturulur.'))}</li>
          <li>${esc(T('مفاتيح الذكاء الاصطناعي تبقى على الخادم ولا تظهر في المتصفح.', 'AI provider keys stay on the server and never appear in the browser.', 'Les clés restent côté serveur.', 'AI anahtarları sunucuda kalır.'))}</li>
        </ul>
      </div>

      <div class="vai-card vai-danger-zone">
        <h4>${esc(T('منطقة خطرة', 'Danger zone', 'Zone sensible', 'Tehlikeli bölge'))}</h4>
        <p class="vai-desc">${esc(T('حذف كل محادثات الذكاء الاصطناعي لهذه المنصة نهائيًا. لا يمكن التراجع.', 'Permanently delete all Stage AI conversations for this Stage. This cannot be undone.', 'Supprimer définitivement toutes les conversations IA.', 'Tüm AI konuşmalarını kalıcı olarak sil.'))}</p>
        <button class="btn ghost" id="vaiPurgeConvs" type="button">${esc(T('حذف كل المحادثات', 'Delete all conversations', 'Tout supprimer', 'Tüm konuşmaları sil'))}</button>
      </div>`;

    const save = body.querySelector('#vaiSavePrivacy');
    if (save) save.onclick = async () => {
      if (!S.ctx.canConfigure) return toast(T('ليست لديك صلاحية.', 'No permission.', 'Permission refusée.', 'İzin yok.'));
      await saveSettings({
        visitor_access: body.querySelector('#vaiPrivAccess')?.value || 'followers',
        retention_days: Math.max(1, Math.min(3650, Number(body.querySelector('#vaiRetention')?.value) || 90))
      });
      rerender();
    };
    const purge = body.querySelector('#vaiPurgeConvs');
    if (purge) purge.onclick = async () => {
      if (!S.ctx.canManage) return toast(T('ليست لديك صلاحية.', 'No permission.', 'Permission refusée.', 'İzin yok.'));
      if (!confirm(T('حذف كل المحادثات والرسائل؟', 'Delete all conversations and messages?', 'Supprimer toutes les conversations ?', 'Tüm konuşmalar silinsin mi?'))) return;
      if (!confirm(T('تأكيد نهائي: لا يمكن التراجع.', 'Final confirmation: this cannot be undone.', 'Confirmation finale.', 'Son onay: geri alınamaz.'))) return;
      try {
        await api(`/rest/v1/stage_ai_conversations?stage_id=eq.${enc(S.stageId)}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
        await loadConvs(S.stageId, true);
        S.convId = null; S.convMessages = [];
        toast(T('تم الحذف', 'Deleted', 'Supprimé', 'Silindi'));
        rerender();
      } catch (e) { toast(errText(e)); }
    };
  }

  /* ------------------------------ analytics ------------------------------ */
  function renderAnalytics(body) {
    const a = S.analytics;
    if (!a) {
      body.innerHTML = `<div class="vai-card"><h4>${esc(T('الإحصاءات', 'Analytics', 'Statistiques', 'Analitik'))}</h4><div class="vai-empty">${esc(S.analyticsError || T('لا توجد بيانات.', 'No data.', 'Aucune donnée.', 'Veri yok.'))}</div><div class="vai-row" style="margin-top:10px"><button class="btn secondary" id="vaiAnRefresh" type="button">${esc(T('إعادة المحاولة', 'Retry', 'Réessayer', 'Tekrar dene'))}</button></div></div>`;
    } else {
      const maxDay = Math.max(1, ...(a.daily || []).map(d => Number(d.count) || 0));
      body.innerHTML = `
        <div class="vai-card">
          <div class="vai-row"><h4 style="margin:0">${esc(T('إحصاءات حقيقية من قاعدة البيانات', 'Real analytics from the database', 'Statistiques réelles', 'Gerçek analitik'))}</h4><span class="vai-spacer"></span><button class="btn secondary" id="vaiAnRefresh" type="button">${esc(T('تحديث', 'Refresh', 'Actualiser', 'Yenile'))}</button></div>
          <div class="vai-stats" style="margin-top:10px">
            <div class="vai-stat"><b>${num(a.conversations)}</b><span>${esc(T('إجمالي المحادثات', 'Total conversations', 'Conversations', 'Konuşmalar'))}</span></div>
            <div class="vai-stat"><b>${num(a.messages)}</b><span>${esc(T('إجمالي الرسائل', 'Total messages', 'Messages', 'Mesajlar'))}</span></div>
            <div class="vai-stat"><b>${num(a.ai_messages)}</b><span>${esc(T('رسائل الذكاء', 'AI messages', 'Messages IA', 'AI mesajları'))}</span></div>
            <div class="vai-stat"><b>${num(a.visitor_messages)}</b><span>${esc(T('رسائل الزوار', 'Visitor messages', 'Messages visiteurs', 'Ziyaretçi mesajları'))}</span></div>
            <div class="vai-stat"><b>${num(a.human_messages)}</b><span>${esc(T('ردود بشرية', 'Human replies', 'Réponses humaines', 'İnsan yanıtları'))}</span></div>
            <div class="vai-stat"><b>${num(a.takeovers)}</b><span>${esc(T('تدخلات بشرية', 'Human takeovers', 'Reprises', 'Devralmalar'))}</span></div>
            <div class="vai-stat"><b>${num(a.open_conversations)}</b><span>${esc(T('مفتوحة', 'Open', 'Ouvertes', 'Açık'))}</span></div>
            <div class="vai-stat"><b>${num(a.unanswered)}</b><span>${esc(T('أسئلة دون رد', 'Unanswered questions', 'Sans réponse', 'Yanıtsız'))}</span></div>
          </div>
          <div class="vai-mini" style="margin-top:8px">${esc(T('التوزيع', 'Distribution', 'Répartition', 'Dağılım'))}: AI ${num(a.ai_messages)} · ${esc(T('بشري', 'Human', 'Humain', 'İnsan'))} ${num(a.human_messages)} · ${esc(T('زوار', 'Visitors', 'Visiteurs', 'Ziyaretçiler'))} ${num(a.visitor_messages)}</div>
        </div>

        <div class="vai-card">
          <h4>${esc(T('الاستخدام والتكلفة', 'Usage & cost', 'Utilisation & coût', 'Kullanım ve maliyet'))}</h4>
          <div class="vai-stats">
            <div class="vai-stat"><b>${num(a.usage_records)}</b><span>${esc(T('عمليات توليد', 'Generations', 'Générations', 'Üretimler'))}</span></div>
            <div class="vai-stat"><b>${num(a.tokens_total)}</b><span>${esc(T('إجمالي الرموز', 'Total tokens', 'Tokens', 'Token'))}</span></div>
            <div class="vai-stat"><b>${num(a.errors_total)}</b><span>${esc(T('أخطاء', 'Errors', 'Erreurs', 'Hatalar'))}</span></div>
            <div class="vai-stat"><b>${a.has_cost_data ? '—' : '—'}</b><span>${esc(T('التكلفة غير متاحة من المزود في هذا النشر', 'Cost is not available from the provider in this deployment', 'Coût indisponible', 'Maliyet mevcut değil'))}</span></div>
          </div>
          <div class="vai-hint" style="margin-top:6px">${esc(T('لا تُعرض تكلفة تقديرية كأنها فاتورة حقيقية.', 'Estimated costs are never shown as real charges.', 'Aucun coût estimé affiché comme réel.', 'Tahmini maliyet gerçek gibi gösterilmez.'))}</div>
        </div>

        <div class="vai-card">
          <h4>${esc(T('أكثر الأسئلة تكرارًا', 'Most frequent questions', 'Questions fréquentes', 'Sık sorulanlar'))}</h4>
          ${(a.top_questions || []).length ? `<div class="vys-list">${a.top_questions.map(q => `<div class="vai-kb-item"><div class="vai-kb-meta"><b>${esc(q.count)}×</b><div class="vai-kb-text">${esc(q.question)}</div></div></div>`).join('')}</div>` : `<div class="vai-empty">${esc(T('لا توجد أسئلة بعد.', 'No questions yet.', 'Aucune question.', 'Henüz soru yok.'))}</div>`}
        </div>

        <div class="vai-card">
          <h4>${esc(T('أسئلة دون رد', 'Unanswered questions', 'Questions sans réponse', 'Yanıtsız sorular'))}</h4>
          ${(a.unanswered_questions || []).length ? `<div class="vys-list">${a.unanswered_questions.map(q => `<div class="vai-kb-item"><div class="vai-kb-meta"><b>${esc(q.count)}×</b><div class="vai-kb-text">${esc(q.question)}</div></div></div>`).join('')}</div>` : `<div class="vai-empty">${esc(T('لا توجد أسئلة دون رد.', 'No unanswered questions.', 'Aucune question sans réponse.', 'Yanıtsız soru yok.'))}</div>`}
        </div>

        <div class="vai-card">
          <h4>${esc(T('النشاط خلال 14 يومًا', 'Activity over 14 days', 'Activité sur 14 jours', '14 günlük etkinlik'))}</h4>
          ${(a.daily || []).length ? `<div class="vai-bars">${a.daily.map(d => `<div class="vai-bar"><span>${esc(d.day)}</span><div class="vai-bar-track"><div class="vai-bar-fill" style="width:${Math.round((Number(d.count) || 0) / maxDay * 100)}%"></div></div><b>${esc(d.count)}</b></div>`).join('')}</div>` : `<div class="vai-empty">${esc(T('لا يوجد نشاط مسجل.', 'No recorded activity.', 'Aucune activité.', 'Etkinlik yok.'))}</div>`}
        </div>`;
    }
    const rf = body.querySelector('#vaiAnRefresh');
    if (rf) rf.onclick = async () => { await loadAnalytics(S.stageId); rerender(); };
  }

  /* ------------------------------ testing / preview ------------------------------ */
  function renderTest(body) {
    const s = S.settings || defaultSettings(S.stageId);
    body.innerHTML = `
      <div class="vai-card">
        <h4>${esc(T('معاينة المساعد (بدون إرسال لزوار حقيقيين)', 'Assistant preview (no real visitor receives it)', 'Aperçu de l’assistant', 'Asistan önizlemesi'))}</h4>
        <div class="vai-note" style="margin-bottom:8px">🧪 ${esc(T('تستخدم هذه المعاينة الإعدادات المحفوظة حاليًا. الوضع الحالي:', 'This preview uses the currently saved configuration. Current mode:', 'Aperçu avec la configuration enregistrée.', 'Önizleme kayıtlı yapılandırmayı kullanır.'))} <b>${esc(labelOf(MODES, s.response_mode))}</b></div>
        <div class="vai-preview-chat" id="vaiTestChat">
          ${(S.testHistory || []).map(m => m.role === 'assistant'
            ? `<div class="vai-msg assistant">${stageAvatar(S.stage)}<div class="vai-bubble"><div class="vai-bubble-head"><b>${esc(S.stage?.name || 'Stage')}</b><span class="vai-chip vai-chip-ai">AI</span></div><div class="vai-text">${esc(m.content)}</div>${sigHTML()}</div></div>`
            : `<div class="vai-msg visitor"><div class="vai-bubble"><div class="vai-bubble-head"><b>${esc(T('أنت', 'You', 'Vous', 'Siz'))}</b></div><div class="vai-text">${esc(m.content)}</div></div></div>`).join('') || `<div class="vai-empty">${esc(T('اكتب رسالة تجريبية بالأسفل.', 'Write a test message below.', 'Écrivez un message test.', 'Aşağıya test mesajı yazın.'))}</div>`}
        </div>
        <div class="vai-compose" style="margin-top:8px">
          <textarea id="vaiTestInput" rows="1" maxlength="2000" placeholder="${esc(T('اكتب رسالة كأنك زائر…', 'Write a message as a visitor…', 'Écrivez comme un visiteur…', 'Ziyaretçi gibi yazın…'))}"></textarea>
          <button class="btn" id="vaiTestSend" type="button">${esc(T('إرسال', 'Send', 'Envoyer', 'Gönder'))}</button>
          <button class="btn ghost" id="vaiTestClear" type="button">${esc(T('مسح', 'Clear', 'Effacer', 'Temizle'))}</button>
        </div>
        <div class="vai-mini" style="margin-top:6px" id="vaiTestStatus"></div>
      </div>

      <div class="vai-card">
        <h4>${esc(T('اختبار سريع للردود الثابتة', 'Quick fixed-reply test', 'Test des réponses fixes', 'Sabit yanıt testi'))}</h4>
        <div class="vai-tester">
          <div class="vai-row"><input id="vaiQuickTest" placeholder="${esc(T('رسالة زائر…', 'Visitor message…', 'Message…', 'Mesaj…'))}" style="flex:1"><button class="btn secondary" id="vaiQuickTestBtn" type="button">${esc(T('اختبار', 'Test', 'Tester', 'Test'))}</button></div>
          <div class="vai-tester-out" id="vaiQuickTestOut">${esc(T('سيظهر هنا الرد المطابق.', 'Matched reply appears here.', 'La réponse apparaît ici.', 'Eşleşen yanıt burada.'))}</div>
        </div>
      </div>`;

    const send = body.querySelector('#vaiTestSend');
    if (send) send.onclick = async () => {
      const input = body.querySelector('#vaiTestInput');
      const message = String(input?.value || '').trim();
      if (!message) return;
      const status = body.querySelector('#vaiTestStatus');
      send.disabled = true;
      if (status) status.textContent = T('جارٍ التفكير…', 'Thinking…', 'Réflexion…', 'Düşünüyor…');
      S.testHistory.push({ role: 'visitor', content: message });
      if (input) input.value = '';
      try {
        const data = await callStageAi({ action: 'preview', stage_id: S.stageId, message, history: S.testHistory.slice(0, -1) });
        if (data.ok && data.reply) {
          S.testHistory.push({ role: 'assistant', content: data.reply });
        } else if (data.matched === false) {
          S.testHistory.push({ role: 'assistant', content: T('لا توجد قاعدة مطابقة، لذلك لن يُرسل أي رد للزائر.', 'No rule matched, so no reply would be sent.', 'Aucune règle ne correspond.', 'Eşleşen kural yok.') });
        } else {
          S.testHistory.push({ role: 'assistant', content: endpointErrorText({ data }) });
        }
      } catch (e) {
        S.testHistory.push({ role: 'assistant', content: endpointErrorText(e) });
      } finally {
        send.disabled = false;
        if (status) status.textContent = '';
        rerender();
        const box = document.querySelector('#vaiTestChat');
        if (box) box.scrollTop = box.scrollHeight;
      }
    };
    const clear = body.querySelector('#vaiTestClear');
    if (clear) clear.onclick = () => { S.testHistory = []; rerender(); };
    const qt = body.querySelector('#vaiQuickTestBtn');
    if (qt) qt.onclick = () => {
      const rule = matchRule(S.rules || [], body.querySelector('#vaiQuickTest')?.value || '');
      body.querySelector('#vaiQuickTestOut').textContent = rule ? rule.answer : T('لا توجد قاعدة مطابقة.', 'No matching rule.', 'Aucune règle.', 'Eşleşen kural yok.');
    };
  }

  /* ------------------------------ exports ------------------------------ */
  window.VYBORA_STAGE_AI = {
    install,
    renderTab,
    _state: S,
    _helpers: { matchRule, normalizeText }
  };
})();
