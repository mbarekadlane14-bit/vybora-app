/* VYBORA Post Composer - full-screen dedicated composer (VYBORA identity)
 * Reuses existing publish/upload/state helpers from index.html + stage integration.
 */
(() => {
  'use strict';
  if (window.__VYBORA_POST_COMPOSER__) return;
  window.__VYBORA_POST_COMPOSER__ = true;

  const DRAFT_KEY = 'vybora_post_draft_v1';
  const $ = (id) => document.getElementById(id);
  const BR = () => window.VYBORA_BRIDGE || window.VYBORA || null;
  const st = () => BR()?.state || window.state || {};
  const uid = () => st().user?.id || window.curUser?.id || window.currentUser?.id || null;
  const prof = () => st().profile || {};
  const lang = () => (st().lang || document.documentElement.lang || 'ar').toLowerCase();
  const isAr = () => lang().startsWith('ar');
  const T = (ar, en, fr, tr) => { const l = lang(); return l.startsWith('ar') ? ar : l.startsWith('fr') ? (fr || en) : l.startsWith('tr') ? (tr || en) : en; };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, m => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[m]));
  const toast = (m) => { try { if (typeof window.toast === 'function') return window.toast(m); } catch {} console.log(m); };
  const safe = (v) => (typeof window.safe === 'function' ? window.safe(v) : esc(v));
  const vyT = (k) => (typeof window.vyT === 'function' ? window.vyT(k) : k);
  const avatarHTML = (url, name) => {
    if (typeof window.avatarHTML === 'function') return window.avatarHTML(url, name);
    const letter = esc((name || 'V').trim().charAt(0) || 'V');
    return url ? `<div class="avatar"><img src="${esc(url)}" alt=""></div>` : `<div class="avatar">${letter}</div>`;
  };

  const BG_PRESETS = [
    { id: '', label: '—', bg: '', color: '' },
    { id: 'g1', label: '', bg: 'linear-gradient(135deg,#7257e8 0%, #b06ab3 100%)', color: '#fff' },
    { id: 'g2', label: '', bg: 'linear-gradient(135deg,#4f46e5 0%, #7c3aed 45%, #c026d3 100%)', color: '#fff' },
    { id: 'g3', label: '', bg: 'linear-gradient(135deg,#0f172a 0%, #312e81 100%)', color: '#f8f7ff' },
    { id: 'g4', label: '', bg: 'linear-gradient(135deg,#1f1147 0%, #7257e8 100%)', color: '#fff' },
    { id: 'g5', label: '', bg: 'linear-gradient(135deg,#111827 0%, #374151 100%)', color: '#f5f3ff' },
    { id: 'g6', label: '', bg: 'linear-gradient(135deg,#ff7a59 0%, #e64d91 100%)', color: '#fff' },
    { id: 'g7', label: '', bg: 'linear-gradient(135deg,#059669 0%, #34d399 100%)', color: '#06281d' },
    { id: 'g8', label: '', bg: 'linear-gradient(135deg,#0ea5e9 0%, #6366f1 100%)', color: '#fff' },
    { id: 'g9', label: '', bg: 'linear-gradient(135deg,#3f1d5c 0%, #1f1638 100%)', color: '#f3e8ff' },
    { id: 's1', label: '', bg: '#7257e8', color: '#fff' },
    { id: 's2', label: '', bg: '#1b1d29', color: '#f5f3ff' },
    { id: 's3', label: '', bg: '#f5f1ff', color: '#2e1f5e' }
  ];

  let mounted = false;
  let mode = 'create'; // create | edit
  let editingPost = null;
  let mediaItems = []; // {id,file,url,kind,name}
  let selectedBg = BG_PRESETS[0];
  let draftTimer = null;
  let lastActivePage = null;
  let busy = false;

  function activeIdentity() {
    try {
      const as = window.VYBORA_STAGE?.getActive?.();
      if (as?.stage && window.VYBORA_STAGE?.isActingAsStage?.()) {
        return { type: 'stage', id: as.stage.id, name: as.stage.name || as.stage.title || 'VYBORA STAGE', avatar: as.stage.avatar_url || as.stage.image_url || '' };
      }
    } catch {}
    const p = prof();
    return { type: 'personal', id: uid(), name: p.full_name || st().user?.email || 'VYBORA', avatar: p.avatar_url || '' };
  }

  function feelings() {
    const l = lang();
    const map = {
      ar:['😊 سعيد','❤️ محبوب','😎 رائع','😢 حزين','🔥 متحمس','🙏 ممتن','🤔 متفكر','😴 مرهق','🎉 يحتفل','💪 قوي'],
      en:['😊 Happy','❤️ Loved','😎 Cool','😢 Sad','🔥 Excited','🙏 Grateful','🤔 Thoughtful','😴 Tired','🎉 Celebrating','💪 Strong'],
      fr:['😊 Heureux','❤️ Aimé','😎 Cool','😢 Triste','🔥 Motivé','🙏 Reconnaissant','🤔 Pensif','😴 Fatigué','🎉 En fête','💪 Fort'],
      tr:['😊 Mutlu','❤️ Sevilen','😎 Harika','😢 Üzgün','🔥 Heyecanlı','🙏 Minnettar','🤔 Düşünceli','😴 Yorgun','🎉 Kutluyor','💪 Güçlü']
    };
    return map[l.startsWith('ar')?'ar':l.startsWith('fr')?'fr':l.startsWith('tr')?'tr':'en'];
  }

  function ensureCSS() {
    if ($('vyComposerCss')) return;
    const style = document.createElement('style');
    style.id = 'vyComposerCss';
    style.textContent = `
      #vyComposerPage{display:none;position:fixed;inset:0;z-index:500;background:rgba(10,8,20,.55);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);padding:0;overflow:hidden;width:100%;height:var(--vy-vvh,100dvh);max-height:var(--vy-vvh,100dvh)}
      #vyComposerPage.active{display:flex;flex-direction:column}
      body.vy-composer-open{overflow:hidden}
      .vycp-shell{flex:1;min-height:0;height:100%;width:100%;display:flex;align-items:flex-start;justify-content:center;padding:18px;overflow:auto;overscroll-behavior:contain}
      .vycp-card{width:min(980px,100%);max-height:100%;display:flex;flex-direction:column;background:var(--surface,#1b1d29);color:var(--text,#f2f2f8);border:1px solid rgba(var(--accent-rgb,114,87,232),.22);border-radius:24px;box-shadow:0 20px 60px rgba(0,0,0,.28);overflow:hidden;margin:auto}
      body:not(.dark) .vycp-card{background:#fff;color:#202033}
      .vycp-header{flex:0 0 auto;position:relative;z-index:5;display:flex;align-items:center;gap:12px;padding:14px 18px;border-bottom:1px solid var(--line,#e7e7ef);background:inherit}
      .vycp-title{flex:1;min-width:0;text-align:center;font-size:20px;font-weight:900;margin:0;letter-spacing:.2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .vycp-back{width:42px;height:42px;flex:0 0 42px;border-radius:14px;border:1px solid var(--line,#e7e7ef);background:var(--surface2,#f0eff8);color:inherit;display:grid;place-items:center;font-size:20px}
      .vycp-back:hover{background:rgba(var(--accent-rgb,114,87,232),.12);color:var(--accent,#7257e8)}
      .vycp-publish{flex:0 0 auto;min-width:96px;padding:10px 18px;border-radius:14px;border:0;background:linear-gradient(135deg,var(--accent,#7257e8),#9a7dff);color:#fff;font-weight:800;box-shadow:0 8px 20px rgba(var(--accent-rgb,114,87,232),.28)}
      .vycp-publish[disabled]{opacity:.45;cursor:not-allowed;box-shadow:none;filter:grayscale(.2)}
      .vycp-body{flex:1;min-height:0;overflow-y:auto;overflow-x:hidden;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;display:grid;grid-template-columns:minmax(0,1.5fr) minmax(280px,.9fr);gap:0;align-content:start}
      .vycp-main{padding:18px 18px 10px;min-width:0}
      .vycp-side{padding:18px;border-inline-start:1px solid var(--line,#e7e7ef);background:linear-gradient(180deg,rgba(var(--accent-rgb,114,87,232),.05),transparent 30%)}
      .vycp-identity{display:flex;align-items:center;gap:12px;margin-bottom:14px}
      .vycp-identity .avatar{width:48px;height:48px;border-radius:50%;overflow:hidden;background:var(--surface2,#f0eff8);display:grid;place-items:center;font-weight:800;color:var(--accent,#7257e8);flex:0 0 48px}
      .vycp-identity .avatar img{width:100%;height:100%;object-fit:cover}
      .vycp-id-meta{display:grid;gap:6px}
      .vycp-id-name{font-weight:800;font-size:15px}
      .vycp-privacy{display:inline-flex;align-items:center;gap:6px;padding:7px 10px;border-radius:10px;border:1px solid rgba(var(--accent-rgb,114,87,232),.28);background:rgba(var(--accent-rgb,114,87,232),.08);color:inherit;font-size:12px;font-weight:700;width:max-content;max-width:100%}
      .vycp-privacy select{border:0;background:transparent;color:inherit;font:inherit;outline:0;max-width:180px}
      .vycp-privacy option{color:#111}
      .vycp-editor-wrap{border:1px solid rgba(var(--accent-rgb,114,87,232),.18);border-radius:20px;background:var(--surface2,#f7f6fb);overflow:hidden}
      body.dark .vycp-editor-wrap{background:#202233}
      .vycp-editor{min-height:220px;padding:18px;position:relative;display:flex;align-items:flex-start}
      .vycp-editor.has-bg{min-height:300px;align-items:center;justify-content:center;text-align:center}
      .vycp-textarea{width:100%;min-height:180px;border:0;outline:0;resize:vertical;background:transparent;color:inherit;font-size:22px;line-height:1.7;padding:0}
      .vycp-editor.has-bg .vycp-textarea{min-height:120px;font-size:28px;font-weight:800;text-align:center;resize:none}
      .vycp-textarea::placeholder{color:#8a8aa0}
      .vycp-editor.has-bg .vycp-textarea::placeholder{color:rgba(255,255,255,.78)}
      .vycp-editor-tools{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 14px;border-top:1px solid var(--line,#e7e7ef);background:rgba(255,255,255,.35)}
      body.dark .vycp-editor-tools{background:rgba(0,0,0,.12)}
      .vycp-inline-tools{display:flex;gap:6px;flex-wrap:wrap}
      .vycp-tool-btn{width:38px;height:38px;border-radius:11px;border:0;background:transparent;color:var(--muted,#77798b);display:grid;place-items:center;font-size:18px}
      .vycp-tool-btn:hover{background:rgba(var(--accent-rgb,114,87,232),.1);color:var(--accent,#7257e8)}
      .vycp-char{font-size:12px;color:var(--muted,#77798b)}
      .vycp-section{margin-top:16px}
      .vycp-section-title{font-size:13px;font-weight:800;color:var(--muted,#77798b);margin:0 0 10px;display:flex;align-items:center;justify-content:space-between;gap:8px}
      .vycp-bg-row{display:flex;gap:10px;overflow:auto;padding:4px 2px 6px;scrollbar-width:thin}
      .vycp-bg{width:38px;height:38px;border-radius:12px;border:2px solid transparent;flex:0 0 38px;cursor:pointer;position:relative;box-shadow:inset 0 0 0 1px rgba(255,255,255,.18)}
      .vycp-bg.is-none{background:var(--surface2,#eee);box-shadow:inset 0 0 0 1px rgba(0,0,0,.12)}
      .vycp-bg.is-none:before{content:'×';position:absolute;inset:0;display:grid;place-items:center;color:#888;font-size:18px;font-weight:700}
      .vycp-bg.active{border-color:var(--accent,#7257e8);transform:scale(1.06)}
      .vycp-media-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:10px}
      .vycp-media-item{position:relative;border-radius:16px;overflow:hidden;background:#111827;aspect-ratio:1/1;border:1px solid var(--line,#e7e7ef)}
      .vycp-media-item img,.vycp-media-item video{width:100%;height:100%;object-fit:cover;display:block}
      .vycp-media-remove{position:absolute;top:8px;inset-inline-start:8px;width:30px;height:30px;border-radius:10px;border:0;background:rgba(0,0,0,.58);color:#fff}
      .vycp-media-move{position:absolute;bottom:8px;inset-inline-start:8px;display:flex;gap:6px}
      .vycp-media-move button{width:30px;height:30px;border-radius:10px;border:0;background:rgba(0,0,0,.58);color:#fff;font-size:12px}
      .vycp-media-badge{position:absolute;bottom:8px;inset-inline-end:8px;padding:4px 8px;border-radius:999px;background:rgba(0,0,0,.58);color:#fff;font-size:10px;font-weight:700}
      .vycp-add-card{margin-top:14px;border:1px solid var(--line,#e7e7ef);border-radius:18px;padding:14px;background:var(--surface,#fff)}
      body.dark .vycp-add-card{background:#1b1d29}
      .vycp-add-head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:12px}
      .vycp-add-head b{font-size:15px}
      .vycp-add-icons{display:flex;gap:8px;flex-wrap:wrap}
      .vycp-add-icon{width:44px;height:44px;border-radius:14px;border:1px solid rgba(var(--accent-rgb,114,87,232),.16);background:rgba(var(--accent-rgb,114,87,232),.06);font-size:20px;display:grid;place-items:center}
      .vycp-add-icon:hover{transform:translateY(-1px);background:rgba(var(--accent-rgb,114,87,232),.14)}
      .vycp-tools-list{display:grid;gap:8px}
      .vycp-tool-row{display:flex;align-items:center;gap:12px;padding:12px 10px;border-radius:14px;border:1px solid transparent;background:transparent;color:inherit;text-align:start;width:100%}
      .vycp-tool-row:hover{background:rgba(var(--accent-rgb,114,87,232),.08);border-color:rgba(var(--accent-rgb,114,87,232),.16)}
      .vycp-tool-ic{width:38px;height:38px;border-radius:12px;display:grid;place-items:center;font-size:18px;background:rgba(var(--accent-rgb,114,87,232),.1);flex:0 0 38px}
      .vycp-tool-meta{display:grid;gap:2px;min-width:0}
      .vycp-tool-meta b{font-size:14px}
      .vycp-tool-meta small{font-size:12px;color:var(--muted,#77798b);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .vycp-chip-row{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}
      .vycp-chip{display:inline-flex;align-items:center;gap:8px;padding:8px 10px;border-radius:999px;background:rgba(var(--accent-rgb,114,87,232),.1);color:inherit;font-size:12px;font-weight:700}
      .vycp-chip button{border:0;background:transparent;color:inherit;font-size:14px;line-height:1}
      .vycp-preview{margin-top:18px;border:1px solid var(--line,#e7e7ef);border-radius:18px;padding:14px;background:var(--surface,#fff)}
      body.dark .vycp-preview{background:#1b1d29}
      .vycp-preview-card{border-radius:16px;border:1px solid var(--line,#e7e7ef);overflow:hidden;background:var(--surface2,#f7f6fb)}
      body.dark .vycp-preview-card{background:#232537}
      .vycp-preview-head{display:flex;align-items:center;gap:10px;padding:12px}
      .vycp-preview-head .avatar{width:38px;height:38px;border-radius:50%;overflow:hidden;background:#ddd;display:grid;place-items:center}
      .vycp-preview-head .avatar img{width:100%;height:100%;object-fit:cover}
      .vycp-preview-name{font-weight:800;font-size:13px}
      .vycp-preview-time{font-size:11px;color:var(--muted,#77798b)}
      .vycp-preview-content{padding:0 12px 12px;white-space:pre-wrap;line-height:1.7;font-size:14px}
      .vycp-preview-content.has-bg{margin:0 12px 12px;padding:28px 18px;border-radius:14px;text-align:center;font-size:22px;font-weight:800}
      .vycp-preview-media{display:grid;grid-template-columns:repeat(2,1fr);gap:2px;background:#000}
      .vycp-preview-media.single{grid-template-columns:1fr}
      .vycp-preview-media img,.vycp-preview-media video{width:100%;height:220px;object-fit:cover;display:block}
      .vycp-preview-media.single img,.vycp-preview-media.single video{height:320px}
      .vycp-modal-back{position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:700;display:none;align-items:center;justify-content:center;padding:16px}
      .vycp-modal-back.show{display:flex}
      .vycp-modal{width:min(520px,100%);max-height:85vh;overflow:auto;background:var(--surface,#fff);color:var(--text,#222);border-radius:20px;padding:18px;border:1px solid var(--line,#e7e7ef)}
      .vycp-modal h3{margin:0 0 12px;font-size:18px}
      /* Home composer trigger (v55) */
      body.vy-v55-ux #homePage .card.composer .vy-v55-post-trigger{flex:1 1 auto;width:100%;min-height:48px;padding:12px 14px;border-radius:24px;border:1px solid rgba(168,85,247,.35)!important;background:rgba(20,12,40,.55)!important;color:#b6a9d6!important;font-size:15px;line-height:1.45;outline:none;box-shadow:none!important;text-align:start;cursor:text;display:flex;align-items:center}
      body.vy-v55-ux #homePage .card.composer .vy-v55-post-trigger:hover{border-color:rgba(168,85,247,.62)!important;background:rgba(30,18,58,.72)!important}
      body.vy-v55-ux #homePage .card.composer #vyV55GalleryBtn{color:#dcd3ff!important}
      body.vy-v55-ux #homePage .card.composer #vyV55GalleryBtn svg{width:22px;height:22px;stroke:currentColor;fill:none}
      .vycp-field{display:grid;gap:6px;margin:10px 0}
      .vycp-field label{font-size:13px;font-weight:700}
      .vycp-field input,.vycp-field textarea,.vycp-field select{width:100%;padding:12px 13px;border-radius:12px;border:1px solid var(--line,#e7e7ef);background:var(--surface2,#f7f6fb);color:inherit;font:inherit}
      .vycp-field textarea{min-height:90px;resize:vertical}
      .vycp-modal-actions{display:flex;gap:8px;justify-content:flex-end;margin-top:14px}
      .vycp-btn{padding:10px 16px;border-radius:12px;border:1px solid var(--line,#e7e7ef);background:var(--surface2,#f0eff8);color:inherit;font-weight:700}
      .vycp-btn.primary{background:var(--accent,#7257e8);color:#fff;border-color:transparent}
      .vycp-drop-hint{font-size:12px;color:var(--muted,#77798b);margin-top:8px}
      @media (max-width: 900px){.vycp-body{grid-template-columns:1fr}.vycp-side{border-inline-start:0;border-top:1px solid var(--line,#e7e7ef)}}
      @media (max-width: 700px){
        .vycp-shell{padding:0;overflow:hidden}
        .vycp-card{height:100%;max-height:100%;min-height:0;border-radius:0;border:0;width:100%;margin:0}
        .vycp-header{padding:max(12px,env(safe-area-inset-top,0px)) max(12px,env(safe-area-inset-right,0px)) 12px max(12px,env(safe-area-inset-left,0px))}
        .vycp-title{font-size:18px}
        .vycp-body{padding-bottom:max(20px,env(safe-area-inset-bottom,0px))}
        .vycp-main,.vycp-side{padding:14px max(12px,env(safe-area-inset-right,0px)) 14px max(12px,env(safe-area-inset-left,0px));min-width:0}
        .vycp-textarea{font-size:20px;min-height:160px}
        .vycp-editor.has-bg .vycp-textarea{font-size:24px}
        .vycp-preview-media img,.vycp-preview-media video{height:170px}
        .vycp-preview-media.single img,.vycp-preview-media.single video{height:260px}
      }
    `;
    document.head.appendChild(style);
  }
  function ensurePage() {
    ensureCSS();
    let page = $('vyComposerPage');
    if (page) return page;
    page = document.createElement('section');
    page.id = 'vyComposerPage';
    page.className = 'vy-composer-page';
    page.setAttribute('aria-hidden', 'true');
    page.innerHTML = `
      <div class="vycp-shell">
        <div class="vycp-card" role="dialog" aria-modal="true" aria-label="${esc(T('إنشاء منشور','Create post','Créer une publication','Gönderi oluştur'))}">
          <div class="vycp-header">
            <button type="button" class="vycp-back" id="vycpBack" aria-label="${esc(T('رجوع','Back','Retour','Geri'))}">←</button>
            <h2 class="vycp-title" id="vycpTitle">${esc(T('إنشاء منشور','Create post','Créer une publication','Gönderi oluştur'))}</h2>
            <button type="button" class="vycp-publish" id="vycpPublish" disabled>${esc(T('نشر','Post','Publier','Paylaş'))}</button>
          </div>
          <div class="vycp-body">
            <div class="vycp-main">
              <div class="vycp-identity">
                <div id="vycpAvatar"></div>
                <div class="vycp-id-meta">
                  <div class="vycp-id-name" id="vycpName"></div>
                  <label class="vycp-privacy" title="${esc(T('الخصوصية','Privacy','Confidentialité','Gizlilik'))}">
                    <span>🌐</span>
                    <select id="vycpPrivacy">
                      <option value="public">${esc(T('العامة','Public','Public','Herkese açık'))}</option>
                      <option value="friends">${esc(T('الأصدقاء','Friends','Amis','Arkadaşlar'))}</option>
                      <option value="private">${esc(T('أنا فقط','Only me','Moi uniquement','Sadece ben'))}</option>
                    </select>
                  </label>
                </div>
              </div>

              <div class="vycp-editor-wrap">
                <div class="vycp-editor" id="vycpEditor">
                  <textarea id="vycpText" class="vycp-textarea" dir="auto" placeholder="${esc(T('بم تفكر؟',"What's on your mind?",'À quoi pensez-vous ?','Ne düşünüyorsun?'))}"></textarea>
                </div>
                <div class="vycp-editor-tools">
                  <div class="vycp-inline-tools">
                    <button type="button" class="vycp-tool-btn" id="vycpEmojiBtn" title="${esc(T('إيموجي','Emoji','Emoji','Emoji'))}">😊</button>
                    <button type="button" class="vycp-tool-btn" id="vycpMentionBtn" title="${esc(T('إشارة','Mention','Mention','Bahset'))}">@</button>
                    <button type="button" class="vycp-tool-btn" id="vycpHashBtn" title="${esc(T('هاشتاغ','Hashtag','Hashtag','Etiket'))}">#</button>
                  </div>
                  <div class="vycp-char" id="vycpChar">0</div>
                </div>
              </div>

              <div class="vycp-section">
                <div class="vycp-section-title"><span>${esc(T('خلفيات المنشور','Post backgrounds','Arrière-plans','Gönderi arka planları'))}</span><span class="small muted">${esc(T('اختياري','Optional','Optionnel','İsteğe bağlı'))}</span></div>
                <div class="vycp-bg-row" id="vycpBgRow"></div>
              </div>

              <div class="vycp-section" id="vycpMediaSection" style="display:none">
                <div class="vycp-section-title"><span>${esc(T('الصور والفيديو','Photos & videos','Photos et vidéos','Fotoğraf ve video'))}</span><button type="button" class="btn secondary" id="vycpAddMoreMedia" style="padding:6px 10px;font-size:12px">+ ${esc(T('إضافة','Add','Ajouter','Ekle'))}</button></div>
                <div class="vycp-media-grid" id="vycpMediaGrid"></div>
                <div class="vycp-drop-hint">${esc(T('يمكنك اختيار عدة صور/فيديوهات، إزالة أو إعادة ترتيب قبل النشر.','You can select multiple photos/videos, remove or reorder before posting.','Vous pouvez sélectionner plusieurs photos/vidéos, les supprimer ou les réorganiser.','Birden fazla fotoğraf/video seçebilir, yayınlamadan önce silebilir veya sıralayabilirsiniz.'))}</div>
              </div>

              <div class="vycp-chip-row" id="vycpMetaChips"></div>

              <div class="vycp-add-card">
                <div class="vycp-add-head">
                  <b>${esc(T('إضافة إلى منشورك','Add to your post','Ajouter à votre publication','Gönderine ekle'))}</b>
                  <div class="vycp-add-icons">
                    <button type="button" class="vycp-add-icon" id="vycpQuickPhoto" title="${esc(T('صورة/فيديو','Photo/video','Photo/vidéo','Fotoğraf/video'))}">🖼️</button>
                    <button type="button" class="vycp-add-icon" id="vycpQuickTag" title="${esc(T('إشارة أشخاص','Tag people','Identifier des personnes','Kişileri etiketle'))}">👤</button>
                    <button type="button" class="vycp-add-icon" id="vycpQuickFeeling" title="${esc(T('شعور/نشاط','Feeling/activity','Humeur/activité','Duygu/etkinlik'))}">😊</button>
                    <button type="button" class="vycp-add-icon" id="vycpQuickLocation" title="${esc(T('موقع','Location','Lieu','Konum'))}">📍</button>
                  </div>
                </div>
                <div class="vycp-tools-list">
                  <button type="button" class="vycp-tool-row" id="vycpToolPhoto"><span class="vycp-tool-ic">🖼️</span><span class="vycp-tool-meta"><b>${esc(T('صور/فيديو','Photo/video','Photo/vidéo','Fotoğraf/video'))}</b><small>${esc(T('من المعرض أو الكاميرا (متعدد)','From gallery or camera (multiple)','Depuis la galerie ou la caméra (multiple)','Galeriden veya kameradan (çoklu)'))}</small></span></button>
                  <button type="button" class="vycp-tool-row" id="vycpToolTag"><span class="vycp-tool-ic">👥</span><span class="vycp-tool-meta"><b>${esc(T('الإشارة إلى أشخاص','Tag people','Identifier des personnes','Kişileri etiketle'))}</b><small>${esc(T('أضف أسماء أو @إشارات','Add names or @mentions','Ajoutez des noms ou @mentions','İsim veya @bahset ekle'))}</small></span></button>
                  <button type="button" class="vycp-tool-row" id="vycpToolFeeling"><span class="vycp-tool-ic">✨</span><span class="vycp-tool-meta"><b>${esc(T('شعور/نشاط','Feeling/activity','Humeur/activité','Duygu/etkinlik'))}</b><small>${esc(T('شارك ما تشعر به','Share how you feel','Partagez ce que vous ressentez','Ne hissettiğini paylaş'))}</small></span></button>
                  <button type="button" class="vycp-tool-row" id="vycpToolLocation"><span class="vycp-tool-ic">📍</span><span class="vycp-tool-meta"><b>${esc(T('زيارة موقع','Check in','Lieu','Konum'))}</b><small>${esc(T('أضف مكاناً للمنشور','Add a place to your post','Ajoutez un lieu','Gönderine konum ekle'))}</small></span></button>
                  <button type="button" class="vycp-tool-row" id="vycpToolMusic"><span class="vycp-tool-ic">🎵</span><span class="vycp-tool-meta"><b>${esc(T('موسيقى','Music','Musique','Müzik'))}</b><small>${esc(T('أرفق رابط صوت/موسيقى','Attach an audio/music link','Joindre un lien audio/musique','Ses/müzik bağlantısı ekle'))}</small></span></button>
                  <button type="button" class="vycp-tool-row" id="vycpToolEvent"><span class="vycp-tool-ic">📅</span><span class="vycp-tool-meta"><b>${esc(T('إنشاء حدث','Create event','Créer un événement','Etkinlik oluştur'))}</b><small>${esc(T('حدث للمسرح أو بطاقة حدث','Stage event or event card','Événement Stage ou carte','Stage etkinliği veya etkinlik kartı'))}</small></span></button>
                  <button type="button" class="vycp-tool-row" id="vycpToolLive"><span class="vycp-tool-ic">🔴</span><span class="vycp-tool-meta"><b>${esc(T('بث مباشر','Live video','Vidéo en direct','Canlı yayın'))}</b><small>${esc(T('ابدأ بثاً مباشراً','Start a live broadcast','Démarrer un direct','Canlı yayın başlat'))}</small></span></button>
                </div>
              </div>
            </div>

            <div class="vycp-side">
              <div class="vycp-section-title"><span>${esc(T('معاينة','Preview','Aperçu','Önizleme'))}</span></div>
              <div class="vycp-preview-card">
                <div class="vycp-preview-head">
                  <div id="vycpPrevAvatar"></div>
                  <div>
                    <div class="vycp-preview-name" id="vycpPrevName"></div>
                    <div class="vycp-preview-time" id="vycpPrevMeta">${esc(T('الآن · عامة','Now · Public','Maintenant · Public','Şimdi · Herkese açık'))}</div>
                  </div>
                </div>
                <div id="vycpPrevContent" class="vycp-preview-content" style="display:none"></div>
                <div id="vycpPrevMedia" class="vycp-preview-media" style="display:none"></div>
              </div>
              <div class="small muted" style="margin-top:12px;line-height:1.7">${esc(T('تظهر المعاينة بشكل قريب من شكل المنشور في VYBORA. يتم حفظ المسودة تلقائياً.','Preview is close to how your post appears in VYBORA. Draft is saved automatically.','Aperçu proche du rendu VYBORA. Brouillon enregistré automatiquement.','Önizleme VYBORA’daki görünüme yakındır. Taslak otomatik kaydedilir.'))}</div>
            </div>
          </div>
        </div>
      </div>

      <input id="vycpFileInput" type="file" accept="image/*,video/*" multiple style="display:none">
      <input id="vycpCameraPhoto" type="file" accept="image/*" capture="environment" style="display:none">
      <input id="vycpCameraVideo" type="file" accept="video/*" capture="environment" style="display:none">
      <input type="hidden" id="vycpFeeling" value="">
      <input type="hidden" id="vycpLocationValue" value="">
      <input type="hidden" id="vycpTagsValue" value="">
      <input type="hidden" id="vycpMusicValue" value="">
      <input type="hidden" id="vycpEventValue" value="">

      <div class="vycp-modal-back" id="vycpModalBack"><div class="vycp-modal" id="vycpModal"></div></div>
    `;
    document.body.appendChild(page);
    bindPage();
    return page;
  }
  function bindPage() {
    $('vycpBack').onclick = closeComposer;
    $('vycpPublish').onclick = publish;
    $('vycpText').addEventListener('input', () => { autoGrow(); syncPreview(); scheduleDraft(); syncPublishState(); });
    $('vycpText').addEventListener('paste', () => setTimeout(() => { autoGrow(); syncPreview(); scheduleDraft(); syncPublishState(); }, 0));
    $('vycpPrivacy').addEventListener('change', () => { syncPreview(); scheduleDraft(); });
    $('vycpEmojiBtn').onclick = () => insertAtCursor('😊 ');
    $('vycpMentionBtn').onclick = () => { insertAtCursor('@'); openTagModal(); };
    $('vycpHashBtn').onclick = () => insertAtCursor('#');

    const pickMedia = () => $('vycpFileInput').click();
    const openMediaChooser = () => {
      openMiniModal(`
        <h3>${esc(T('إضافة صور/فيديو','Add photos/video','Ajouter photos/vidéo','Fotoğraf/video ekle'))}</h3>
        <div style="display:grid;gap:10px;margin-top:10px">
          <button type="button" class="vycp-tool-row" id="vycpPickGallery"><span class="vycp-tool-ic">🖼️</span><span class="vycp-tool-meta"><b>${esc(T('المعرض','Gallery','Galerie','Galeri'))}</b><small>${esc(T('اختيار عدة صور أو فيديوهات','Choose multiple photos or videos','Choisir plusieurs photos ou vidéos','Birden fazla fotoğraf veya video seç'))}</small></span></button>
          <button type="button" class="vycp-tool-row" id="vycpPickCameraPhoto"><span class="vycp-tool-ic">📷</span><span class="vycp-tool-meta"><b>${esc(T('الكاميرا (صورة)','Camera (photo)','Caméra (photo)','Kamera (fotoğraf)'))}</b><small>${esc(T('التقاط صورة الآن','Take a photo now','Prendre une photo','Şimdi fotoğraf çek'))}</small></span></button>
          <button type="button" class="vycp-tool-row" id="vycpPickCameraVideo"><span class="vycp-tool-ic">🎥</span><span class="vycp-tool-meta"><b>${esc(T('الكاميرا (فيديو)','Camera (video)','Caméra (vidéo)','Kamera (video)'))}</b><small>${esc(T('تسجيل فيديو الآن','Record a video now','Enregistrer une vidéo','Şimdi video kaydet'))}</small></span></button>
        </div>
        <div class="vycp-modal-actions"><button type="button" class="vycp-btn" id="vycpMediaCancel">${esc(T('إلغاء','Cancel','Annuler','İptal'))}</button></div>
      `);
      $('vycpMediaCancel').onclick = closeMiniModal;
      $('vycpPickGallery').onclick = () => { closeMiniModal(); pickMedia(); };
      $('vycpPickCameraPhoto').onclick = () => { closeMiniModal(); $('vycpCameraPhoto').click(); };
      $('vycpPickCameraVideo').onclick = () => { closeMiniModal(); $('vycpCameraVideo').click(); };
    };
    $('vycpQuickPhoto').onclick = openMediaChooser;
    $('vycpToolPhoto').onclick = openMediaChooser;
    $('vycpAddMoreMedia').onclick = openMediaChooser;
    $('vycpFileInput').addEventListener('change', (e) => { addFiles(e.target.files); e.target.value = ''; });
    $('vycpCameraPhoto').addEventListener('change', (e) => { addFiles(e.target.files); e.target.value = ''; });
    $('vycpCameraVideo').addEventListener('change', (e) => { addFiles(e.target.files); e.target.value = ''; });

    $('vycpQuickTag').onclick = openTagModal;
    $('vycpToolTag').onclick = openTagModal;
    $('vycpQuickFeeling').onclick = openFeelingModal;
    $('vycpToolFeeling').onclick = openFeelingModal;
    $('vycpQuickLocation').onclick = openLocationModal;
    $('vycpToolLocation').onclick = openLocationModal;
    $('vycpToolMusic').onclick = openMusicModal;
    $('vycpToolEvent').onclick = openEventModal;
    $('vycpToolLive').onclick = openLive;

    $('vycpModalBack').addEventListener('click', (e) => { if (e.target.id === 'vycpModalBack') closeMiniModal(); });
    buildBgRow();
    window.addEventListener('popstate', onPopState);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && vyComposerPage?.classList.contains('active')) { if (vycpModalBack?.classList.contains('show')) { closeMiniModal(); return; } closeComposer(); } });
  }

  function onPopState() {
    const page = $('vyComposerPage');
    if (!page || !page.classList.contains('active')) return;
    // if user navigated back, just close without pushing history again
    if (location.hash !== '#composer') {
      closeComposer(false, true);
    }
  }

  function buildBgRow() {
    const row = $('vycpBgRow');
    row.innerHTML = BG_PRESETS.map((bg, i) => {
      const none = !bg.bg;
      return `<button type="button" class="vycp-bg ${none ? 'is-none' : ''} ${i===0?'active':''}" data-bg-index="${i}" title="${none ? esc(T('بدون','None','Aucun','Yok')) : ''}" style="${none ? '' : `background:${bg.bg};`}"></button>`;
    }).join('');
    row.querySelectorAll('[data-bg-index]').forEach(btn => btn.onclick = () => setBg(Number(btn.dataset.bgIndex)));
  }

  function setBg(index) {
    selectedBg = BG_PRESETS[index] || BG_PRESETS[0];
    $('vycpBgRow').querySelectorAll('.vycp-bg').forEach((b, i) => b.classList.toggle('active', i === index));
    const ed = $('vycpEditor');
    const ta = $('vycpText');
    if (selectedBg.bg) {
      ed.style.background = selectedBg.bg;
      ed.style.color = selectedBg.color || '#fff';
      ta.style.color = selectedBg.color || '#fff';
      ed.classList.add('has-bg');
    } else {
      ed.style.background = '';
      ed.style.color = '';
      ta.style.color = '';
      ed.classList.remove('has-bg');
    }
    syncPreview();
    scheduleDraft();
  }

  function autoGrow() {
    const ta = $('vycpText');
    if (!ta) return;
    if ($('vycpEditor').classList.contains('has-bg')) { ta.style.height = 'auto'; ta.style.height = Math.max(120, ta.scrollHeight) + 'px'; return; }
    ta.style.height = 'auto';
    ta.style.height = Math.max(160, Math.min(520, ta.scrollHeight)) + 'px';
  }

  function insertAtCursor(text) {
    const ta = $('vycpText');
    if (!ta) return;
    const start = ta.selectionStart ?? ta.value.length;
    const end = ta.selectionEnd ?? ta.value.length;
    ta.value = ta.value.slice(0, start) + text + ta.value.slice(end);
    const pos = start + text.length;
    ta.focus();
    ta.setSelectionRange(pos, pos);
    autoGrow(); syncPreview(); scheduleDraft(); syncPublishState();
  }
  function getDraftIdentityKey() {
    const id = activeIdentity();
    return `${id.type}:${id.id || 'anon'}`;
  }

  function collectDraft() {
    return {
      v: 1,
      identityKey: getDraftIdentityKey(),
      mode,
      editId: editingPost?.id || null,
      text: $('vycpText')?.value || '',
      privacy: $('vycpPrivacy')?.value || 'public',
      bgIndex: BG_PRESETS.indexOf(selectedBg),
      feeling: $('vycpFeeling')?.value || '',
      location: $('vycpLocationValue')?.value || '',
      tags: $('vycpTagsValue')?.value || '',
      music: $('vycpMusicValue')?.value || '',
      event: JSON.parse($('vycpEventValue')?.value || 'null'),
      // media files cannot be persisted reliably; keep metadata only for info
      mediaNames: mediaItems.map(m => ({ name: m.name, kind: m.kind }))
    };
  }

  function saveDraft() {
    try {
      if (mode === 'edit') return; // don't overwrite create draft while editing
      const d = collectDraft();
      const hasContent = (d.text && d.text.trim()) || mediaItems.length || d.feeling || d.location || d.tags || d.music || d.event || d.bgIndex > 0;
      if (!hasContent) { localStorage.removeItem(DRAFT_KEY); return; }
      localStorage.setItem(DRAFT_KEY, JSON.stringify(d));
    } catch {}
  }
  function scheduleDraft() { clearTimeout(draftTimer); draftTimer = setTimeout(saveDraft, 350); }
  function loadDraft() {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (!raw) return null;
      const d = JSON.parse(raw);
      if (!d || d.v !== 1) return null;
      if (d.identityKey && d.identityKey !== getDraftIdentityKey()) return null;
      return d;
    } catch { return null; }
  }
  function clearDraft() { try { localStorage.removeItem(DRAFT_KEY); } catch {} }

  function openMiniModal(html) {
    const back = $('vycpModalBack');
    const box = $('vycpModal');
    box.innerHTML = html;
    back.classList.add('show');
  }
  function closeMiniModal() { $('vycpModalBack')?.classList.remove('show'); $('vycpModal').innerHTML = ''; }

  function openTagModal() {
    const current = $('vycpTagsValue')?.value || '';
    openMiniModal(`
      <h3>${esc(T('الإشارة إلى أشخاص','Tag people','Identifier des personnes','Kişileri etiketle'))}</h3>
      <div class="vycp-field"><label>${esc(T('الأسماء أو الحسابات','Names or handles','Noms ou identifiants','İsimler veya hesaplar'))}</label><textarea id="vycpTagInput" placeholder="${esc(T('مثال: @ahmad, سارة','Example: @ahmad, Sarah','Exemple: @ahmad, Sarah','Örnek: @ahmad, Sarah'))}">${esc(current)}</textarea></div>
      <div class="small muted">${esc(T('اكتب @اسم أو الأسماء مفصولة بفاصلة. ستُضاف إلى المنشور كإشارات نصية.','Type @name or names separated by commas. They will be added to the post as text mentions.','Saisissez @nom ou des noms séparés par des virgules.','@isim veya virgülle ayrılmış isimler yazın.'))}</div>
      <div class="vycp-modal-actions"><button type="button" class="vycp-btn" id="vycpTagCancel">${esc(T('إلغاء','Cancel','Annuler','İptal'))}</button><button type="button" class="vycp-btn primary" id="vycpTagSave">${esc(T('حفظ','Save','Enregistrer','Kaydet'))}</button></div>
    `);
    $('vycpTagCancel').onclick = closeMiniModal;
    $('vycpTagSave').onclick = () => {
      const v = $('vycpTagInput').value.trim();
      $('vycpTagsValue').value = v;
      if (v) {
        const tags = v.split(',').map(s=>s.trim()).filter(Boolean);
        const text = $('vycpText');
        const existing = text.value;
        const toAdd = tags.filter(t => !existing.includes(t.startsWith('@')?t:('@'+t.replace(/^@/,'')))).map(t => t.startsWith('@')?t:('@'+t.replace(/^@/,'')));
        if (toAdd.length) {
          const sep = existing && !/\s$/.test(existing) ? ' ' : '';
          text.value = existing + sep + toAdd.join(' ');
        }
      }
      closeMiniModal(); renderMetaChips(); autoGrow(); syncPreview(); scheduleDraft(); syncPublishState();
    };
  }

  function openFeelingModal() {
    const list = feelings();
    const cur = $('vycpFeeling').value;
    openMiniModal(`
      <h3>${esc(T('بم تشعر؟','How are you feeling?','Comment vous sentez-vous ?','Nasıl hissediyorsun?'))}</h3>
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:8px">
        ${list.map(f => `<button type="button" class="vycp-btn" data-feel="${esc(f)}" style="text-align:start;${cur===f?'border-color:var(--accent,#7257e8);background:rgba(114,87,232,.1)':''}">${esc(f)}</button>`).join('')}
      </div>
      <div class="vycp-modal-actions"><button type="button" class="vycp-btn" id="vycpFeelClear">${esc(T('إزالة','Remove','Retirer','Kaldır'))}</button><button type="button" class="vycp-btn" id="vycpFeelCancel">${esc(T('إلغاء','Cancel','Annuler','İptal'))}</button></div>
    `);
    $('vycpModal').querySelectorAll('[data-feel]').forEach(b => b.onclick = () => { $('vycpFeeling').value = b.dataset.feel; closeMiniModal(); renderMetaChips(); syncPreview(); scheduleDraft(); });
    $('vycpFeelClear').onclick = () => { $('vycpFeeling').value = ''; closeMiniModal(); renderMetaChips(); syncPreview(); scheduleDraft(); };
    $('vycpFeelCancel').onclick = closeMiniModal;
  }

  function openLocationModal() {
    const cur = $('vycpLocationValue').value || '';
    openMiniModal(`
      <h3>${esc(T('إضافة موقع','Add location','Ajouter un lieu','Konum ekle'))}</h3>
      <div class="vycp-field"><label>${esc(T('الموقع','Location','Lieu','Konum'))}</label><input id="vycpLocInput" value="${esc(cur)}" placeholder="${esc(T('مثال: الرياض، السعودية','Example: Riyadh, Saudi Arabia','Exemple : Paris, France','Örnek: İstanbul, Türkiye'))}"></div>
      <div class="vycp-modal-actions"><button type="button" class="vycp-btn" id="vycpLocCancel">${esc(T('إلغاء','Cancel','Annuler','İptal'))}</button><button type="button" class="vycp-btn primary" id="vycpLocSave">${esc(T('حفظ','Save','Enregistrer','Kaydet'))}</button></div>
    `);
    $('vycpLocCancel').onclick = closeMiniModal;
    $('vycpLocSave').onclick = () => { $('vycpLocationValue').value = $('vycpLocInput').value.trim(); closeMiniModal(); renderMetaChips(); syncPreview(); scheduleDraft(); };
  }

  function openMusicModal() {
    const cur = $('vycpMusicValue').value || '';
    openMiniModal(`
      <h3>${esc(T('إرفاق موسيقى','Attach music','Joindre de la musique','Müzik ekle'))}</h3>
      <div class="vycp-field"><label>${esc(T('رابط الصوت/الموسيقى','Audio/music URL','Lien audio/musique','Ses/müzik bağlantısı'))}</label><input id="vycpMusicInput" value="${esc(cur)}" placeholder="https://..."></div>
      <div class="small muted">${esc(T('يمكنك لصق رابط مباشر لملف صوتي تملكه أو لديك حق استخدامه.','Paste a direct audio URL you own or are licensed to use.','Collez une URL audio directe que vous êtes autorisé à utiliser.','Kullanma hakkına sahip olduğunuz doğrudan bir ses bağlantısı yapıştırın.'))}</div>
      <div class="vycp-modal-actions"><button type="button" class="vycp-btn" id="vycpMusicClear">${esc(T('إزالة','Remove','Retirer','Kaldır'))}</button><button type="button" class="vycp-btn" id="vycpMusicCancel">${esc(T('إلغاء','Cancel','Annuler','İptal'))}</button><button type="button" class="vycp-btn primary" id="vycpMusicSave">${esc(T('حفظ','Save','Enregistrer','Kaydet'))}</button></div>
    `);
    $('vycpMusicClear').onclick = () => { $('vycpMusicValue').value = ''; closeMiniModal(); renderMetaChips(); scheduleDraft(); };
    $('vycpMusicCancel').onclick = closeMiniModal;
    $('vycpMusicSave').onclick = () => { $('vycpMusicValue').value = $('vycpMusicInput').value.trim(); closeMiniModal(); renderMetaChips(); scheduleDraft(); };
  }
  function openEventModal() {
    // If acting as stage and stage event editor exists, use it.
    try {
      const actingStage = window.VYBORA_STAGE?.isActingAsStage?.() && window.VYBORA_STAGE?.getActive?.()?.stage;
      if (actingStage && typeof window.openEventEditor === 'function') {
        closeMiniModal();
        window.openEventEditor(actingStage, null);
        toast(T('تم فتح محرر أحداث المسرح. بعد الحفظ يمكنك نشر منشور عن الحدث.','Stage event editor opened. After saving you can post about the event.','Éditeur d’événement Stage ouvert.','Stage etkinlik düzenleyicisi açıldı.'));
        return;
      }
    } catch {}
    // Fallback lightweight event card metadata (stored locally in draft/payload-safe)
    const cur = JSON.parse($('vycpEventValue').value || 'null') || {};
    openMiniModal(`
      <h3>${esc(T('إنشاء حدث','Create event','Créer un événement','Etkinlik oluştur'))}</h3>
      <div class="vycp-field"><label>${esc(T('اسم الحدث','Event name','Nom de l’événement','Etkinlik adı'))}</label><input id="vycpEvTitle" value="${esc(cur.title||'')}"></div>
      <div class="vycp-field"><label>${esc(T('التاريخ/الوقت','Date/time','Date/heure','Tarih/saat'))}</label><input id="vycpEvWhen" type="datetime-local" value="${esc(cur.when||'')}"></div>
      <div class="vycp-field"><label>${esc(T('الموقع','Location','Lieu','Konum'))}</label><input id="vycpEvLoc" value="${esc(cur.location||'')}"></div>
      <div class="vycp-field"><label>${esc(T('الوصف','Description','Description','Açıklama'))}</label><textarea id="vycpEvDesc">${esc(cur.description||'')}</textarea></div>
      <div class="vycp-modal-actions"><button type="button" class="vycp-btn" id="vycpEvClear">${esc(T('إزالة','Remove','Retirer','Kaldır'))}</button><button type="button" class="vycp-btn" id="vycpEvCancel">${esc(T('إلغاء','Cancel','Annuler','İptal'))}</button><button type="button" class="vycp-btn primary" id="vycpEvSave">${esc(T('حفظ','Save','Enregistrer','Kaydet'))}</button></div>
    `);
    $('vycpEvClear').onclick = () => { $('vycpEventValue').value = ''; closeMiniModal(); renderMetaChips(); scheduleDraft(); };
    $('vycpEvCancel').onclick = closeMiniModal;
    $('vycpEvSave').onclick = () => {
      const ev = { title: $('vycpEvTitle').value.trim(), when: $('vycpEvWhen').value, location: $('vycpEvLoc').value.trim(), description: $('vycpEvDesc').value.trim() };
      if (!ev.title && !ev.when && !ev.location && !ev.description) { $('vycpEventValue').value = ''; }
      else {
        $('vycpEventValue').value = JSON.stringify(ev);
        // also append a friendly line to text if empty
        const ta = $('vycpText');
        if (!ta.value.trim() && ev.title) {
          ta.value = `📅 ${ev.title}${ev.when ? '\n🕒 ' + ev.when.replace('T',' ') : ''}${ev.location ? '\n📍 ' + ev.location : ''}${ev.description ? '\n' + ev.description : ''}`;
        }
      }
      closeMiniModal(); renderMetaChips(); autoGrow(); syncPreview(); scheduleDraft(); syncPublishState();
    };
  }

  function openLive() {
    closeMiniModal();
    // Use existing live flows (stage or personal)
    try {
      if (window.VYBORA_STAGE_LIVE?.openPersonalLiveEditor) {
        // if acting as stage, prefer stage live editor via stage module; else personal
        const actingStage = window.VYBORA_STAGE?.isActingAsStage?.() && window.VYBORA_STAGE?.getActive?.()?.stage;
        if (actingStage && window.VYBORA_STAGE_LIVE?.openLiveEditor) {
          window.VYBORA_STAGE_LIVE.openLiveEditor(actingStage, null, () => {});
          return;
        }
        window.VYBORA_STAGE_LIVE.openPersonalLiveEditor();
        return;
      }
    } catch (e) { console.warn(e); }
    toast(T('وحدة البث المباشر غير متاحة حالياً','Live module is not available right now','Module live indisponible','Canlı modülü şu anda kullanılamıyor'));
  }

  function addFiles(fileList) {
    const files = Array.from(fileList || []).filter(f => f && /^(image|video)\//i.test(f.type || ''));
    if (!files.length) return;
    for (const f of files) {
      const id = 'm_' + Math.random().toString(36).slice(2, 9);
      const url = URL.createObjectURL(f);
      mediaItems.push({ id, file: f, url, kind: f.type.startsWith('video/') ? 'video' : 'image', name: f.name || '' });
    }
    // cap to 20 for sanity
    if (mediaItems.length > 20) mediaItems = mediaItems.slice(0, 20);
    // if background is selected and media added, keep bg only for text-only posts? Facebook removes bg when media added; do same.
    if (mediaItems.length && selectedBg.bg) setBg(0);
    renderMedia(); syncPreview(); scheduleDraft(); syncPublishState();
  }
  function removeMedia(id) {
    const idx = mediaItems.findIndex(m => m.id === id);
    if (idx < 0) return;
    try { URL.revokeObjectURL(mediaItems[idx].url); } catch {}
    mediaItems.splice(idx, 1);
    renderMedia(); syncPreview(); scheduleDraft(); syncPublishState();
  }
  function moveMedia(id, dir) {
    const idx = mediaItems.findIndex(m => m.id === id);
    if (idx < 0) return;
    const j = idx + dir;
    if (j < 0 || j >= mediaItems.length) return;
    const [it] = mediaItems.splice(idx, 1);
    mediaItems.splice(j, 0, it);
    renderMedia(); syncPreview(); scheduleDraft();
  }
  function renderMedia() {
    const sec = $('vycpMediaSection');
    const grid = $('vycpMediaGrid');
    if (!mediaItems.length) { sec.style.display = 'none'; grid.innerHTML = ''; return; }
    sec.style.display = '';
    grid.innerHTML = mediaItems.map((m, i) => `
      <div class="vycp-media-item" data-mid="${esc(m.id)}">
        ${m.kind === 'video' ? `<video src="${esc(m.url)}" muted playsinline></video>` : `<img src="${esc(m.url)}" alt="">`}
        <button type="button" class="vycp-media-remove" data-remove="${esc(m.id)}" aria-label="${esc(T('إزالة','Remove','Retirer','Kaldır'))}">×</button>
        <div class="vycp-media-move">
          <button type="button" data-move="${esc(m.id)}" data-dir="-1" aria-label="${esc(T('يسار','Left','Gauche','Sol'))}">◀</button>
          <button type="button" data-move="${esc(m.id)}" data-dir="1" aria-label="${esc(T('يمين','Right','Droite','Sağ'))}">▶</button>
        </div>
        <span class="vycp-media-badge">${m.kind === 'video' ? '🎬' : '📷'} ${i+1}/${mediaItems.length}</span>
      </div>
    `).join('');
    grid.querySelectorAll('[data-remove]').forEach(b => b.onclick = () => removeMedia(b.dataset.remove));
    grid.querySelectorAll('[data-move]').forEach(b => b.onclick = () => moveMedia(b.dataset.move, Number(b.dataset.dir)));
  }

  function renderMetaChips() {
    const chips = [];
    const feeling = $('vycpFeeling').value;
    const loc = $('vycpLocationValue').value.trim();
    const tags = $('vycpTagsValue').value.trim();
    const music = $('vycpMusicValue').value.trim();
    const event = JSON.parse($('vycpEventValue').value || 'null');
    if (feeling) chips.push({ k:'feeling', label: feeling, onRemove: () => { $('vycpFeeling').value=''; } });
    if (loc) chips.push({ k:'loc', label: '📍 ' + loc, onRemove: () => { $('vycpLocationValue').value=''; } });
    if (tags) chips.push({ k:'tags', label: '👥 ' + tags, onRemove: () => { $('vycpTagsValue').value=''; } });
    if (music) chips.push({ k:'music', label: '🎵 ' + T('موسيقى','Music','Musique','Müzik'), onRemove: () => { $('vycpMusicValue').value=''; } });
    if (event?.title) chips.push({ k:'event', label: '📅 ' + event.title, onRemove: () => { $('vycpEventValue').value=''; } });
    const box = $('vycpMetaChips');
    box.innerHTML = chips.map(c => `<span class="vycp-chip"><span>${esc(c.label)}</span><button type="button" data-chip="${c.k}" aria-label="remove">×</button></span>`).join('');
    box.querySelectorAll('[data-chip]').forEach(b => b.onclick = () => {
      const c = chips.find(x => x.k === b.dataset.chip);
      if (c) c.onRemove();
      renderMetaChips(); syncPreview(); scheduleDraft(); syncPublishState();
    });
  }
  function syncIdentityUI() {
    const id = activeIdentity();
    $('vycpAvatar').innerHTML = avatarHTML(id.avatar, id.name);
    $('vycpName').textContent = id.name;
    $('vycpPrevAvatar').innerHTML = avatarHTML(id.avatar, id.name);
    $('vycpPrevName').textContent = id.name;
  }

  function privacyLabel(v) {
    if (v === 'friends') return T('الأصدقاء','Friends','Amis','Arkadaşlar');
    if (v === 'private') return T('أنا فقط','Only me','Moi uniquement','Sadece ben');
    return T('العامة','Public','Public','Herkese açık');
  }

  function syncPublishState() {
    const hasText = ($('vycpText')?.value || '').trim().length > 0;
    const hasMedia = mediaItems.length > 0;
    let hasEvent = false;
    try { hasEvent = !!(JSON.parse($('vycpEventValue')?.value || 'null')?.title); } catch {}
    const can = (hasText || hasMedia || hasEvent) && !busy;
    const btn = $('vycpPublish');
    if (btn) btn.disabled = !can;
    const charEl = $('vycpChar');
    if (charEl) charEl.textContent = String(($('vycpText')?.value || '').length);
  }

  function syncPreview() {
    const text = ($('vycpText')?.value || '').trim();
    const prev = $('vycpPrevContent');
    const pMedia = $('vycpPrevMedia');
    if (text) {
      prev.style.display = '';
      prev.textContent = text;
      if (selectedBg.bg && !mediaItems.length) {
        prev.classList.add('has-bg');
        prev.style.background = selectedBg.bg;
        prev.style.color = selectedBg.color || '#fff';
      } else {
        prev.classList.remove('has-bg');
        prev.style.background = '';
        prev.style.color = '';
      }
    } else {
      prev.style.display = 'none';
      prev.textContent = '';
      prev.classList.remove('has-bg');
      prev.style.background = ''; prev.style.color = '';
    }
    if (mediaItems.length) {
      pMedia.style.display = '';
      pMedia.className = 'vycp-preview-media' + (mediaItems.length === 1 ? ' single' : '');
      pMedia.innerHTML = mediaItems.slice(0, 4).map(m => m.kind === 'video'
        ? `<video src="${esc(m.url)}" muted playsinline></video>`
        : `<img src="${esc(m.url)}" alt="">`
      ).join('');
    } else {
      pMedia.style.display = 'none';
      pMedia.innerHTML = '';
      pMedia.className = 'vycp-preview-media';
    }
    const p = $('vycpPrivacy').value;
    $('vycpPrevMeta').textContent = T('الآن','Now','Maintenant','Şimdi') + ' · ' + privacyLabel(p);
  }

  function openComposer(opts = null) {
    const edit = opts && typeof opts === 'object' && opts.id ? opts : null;
    const presetFiles = Array.isArray(opts?.files) ? opts.files : null;
    const preset = (!edit && opts && typeof opts === 'object') ? opts : null;
    mode = edit ? 'edit' : 'create';
    editingPost = edit ? { ...edit } : null;
    ensurePage();
    syncIdentityUI();
    $('vycpTitle').textContent = edit ? T('تعديل المنشور','Edit post','Modifier la publication','Gönderiyi düzenle') : T('إنشاء منشور','Create post','Créer une publication','Gönderi oluştur');
    $('vycpPublish').textContent = edit ? T('حفظ','Save','Enregistrer','Kaydet') : T('نشر','Post','Publier','Paylaş');

    // reset
    mediaItems.forEach(m => { try { URL.revokeObjectURL(m.url); } catch {} });
    mediaItems = [];
    $('vycpText').value = '';
    $('vycpPrivacy').value = 'public';
    $('vycpFeeling').value = '';
    $('vycpLocationValue').value = '';
    $('vycpTagsValue').value = '';
    $('vycpMusicValue').value = '';
    $('vycpEventValue').value = '';
    setBg(0);

    if (edit) {
      $('vycpText').value = edit.content || '';
      $('vycpPrivacy').value = edit.privacy || 'public';
      if (edit.feeling) $('vycpFeeling').value = edit.feeling;
      if (edit.location) $('vycpLocationValue').value = edit.location;
      const bgIdx = BG_PRESETS.findIndex(b => b.bg && b.bg === edit.bg_style);
      if (bgIdx > 0) setBg(bgIdx);
      // existing media shown as preview (cannot be reordered as file) - keep reference
      const existingUrl = edit.video_url || edit.image_url || edit.media_url || '';
      if (existingUrl) {
        const kind = (edit.media_type === 'video' || edit.video_url) ? 'video' : 'image';
        mediaItems.push({ id: 'existing_1', existing: true, url: existingUrl, kind, name: 'current' });
      }
    } else {
      const draft = (!presetFiles || !presetFiles.length) ? loadDraft() : null;
      if (draft) {
        $('vycpText').value = draft.text || '';
        $('vycpPrivacy').value = draft.privacy || 'public';
        $('vycpFeeling').value = draft.feeling || '';
        $('vycpLocationValue').value = draft.location || '';
        $('vycpTagsValue').value = draft.tags || '';
        $('vycpMusicValue').value = draft.music || '';
        $('vycpEventValue').value = draft.event ? JSON.stringify(draft.event) : '';
        if (Number.isFinite(draft.bgIndex) && draft.bgIndex > 0) setBg(draft.bgIndex);
        if (draft.mediaNames && draft.mediaNames.length) {
          toast(T('تمت استعادة المسودة (أعد اختيار الوسائط إن لزم).','Draft restored (reselect media if needed).','Brouillon restauré (resélectionnez les médias si nécessaire).','Taslak geri yüklendi (gerekirse medyayı yeniden seçin).'));
        }
      }
      // Prefill from non-edit presets (e.g. Smart Suggestion passes {content})
      if (preset && !presetFiles?.length) {
        if (typeof preset.content === 'string' && preset.content.trim()) $('vycpText').value = preset.content;
        if (preset.privacy) $('vycpPrivacy').value = preset.privacy;
        if (preset.feeling) $('vycpFeeling').value = preset.feeling;
        if (preset.location) $('vycpLocationValue').value = preset.location;
        if (preset.bg_style) {
          const bgIdx = BG_PRESETS.findIndex(b => b.bg && b.bg === preset.bg_style);
          if (bgIdx > 0) setBg(bgIdx);
        }
      }
    }

    renderMedia();
    renderMetaChips();
    autoGrow();
    syncPreview();
    syncPublishState();

    if (presetFiles && presetFiles.length) {
      addFiles(presetFiles);
    }

    // show page
    const page = $('vyComposerPage');
    lastActivePage = st().page || 'home';
    page.classList.add('active');
    page.setAttribute('aria-hidden', 'false');
    document.body.classList.add('vy-composer-open');
    try { if (location.hash !== '#composer') history.pushState({ vyComposer: true }, '', '#composer'); } catch {}
    setTimeout(() => $('vycpText')?.focus(), 60);
  }

  function closeComposer(save = true, fromPop = false) {
    const page = $('vyComposerPage');
    if (!page) return;
    if (save) saveDraft();
    page.classList.remove('active');
    page.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('vy-composer-open');
    closeMiniModal();
    // cleanup object URLs (not existing)
    mediaItems.forEach(m => { if (!m.existing) { try { URL.revokeObjectURL(m.url); } catch {} } });
    mediaItems = [];
    editingPost = null;
    mode = 'create';
    if (!fromPop && location.hash === '#composer') {
      try { history.back(); } catch { try { location.hash = ''; } catch {} }
    }
  }
  async function uploadOne(file) {
    if (typeof window.uploadMedia === 'function') return await window.uploadMedia(file, 'posts');
    // fallback: shouldn't happen
    throw new Error('uploadMedia unavailable');
  }

  function buildPayload() {
    const content = ($('vycpText')?.value || '').trim();
    const privacy = $('vycpPrivacy')?.value || 'public';
    const feeling = $('vycpFeeling')?.value || null;
    const locationVal = $('vycpLocationValue')?.value.trim() || null;
    const music = $('vycpMusicValue')?.value.trim() || null;
    const tags = $('vycpTagsValue')?.value.trim() || null;
    const event = JSON.parse($('vycpEventValue')?.value || 'null');
    let finalContent = content;
    if (music && !/https?:\/\//i.test(finalContent.includes(music) ? music : '')) {
      // append music link visibly
      finalContent = finalContent ? (finalContent + '\n\n🎵 ' + music) : ('🎵 ' + music);
    }
    if (event?.title && !finalContent.includes(event.title)) {
      const block = `\n\n📅 ${event.title}${event.when ? '\n🕒 ' + String(event.when).replace('T',' ') : ''}${event.location ? '\n📍 ' + event.location : ''}${event.description ? '\n' + event.description : ''}`;
      finalContent = (finalContent ? finalContent : '') + block;
    }
    const payload = {
      content: finalContent.trim(),
      privacy,
      feeling: feeling || null,
      location: locationVal || null,
      bg_style: (!mediaItems.length && selectedBg.bg) ? selectedBg.bg : null
    };
    // harmless extra metadata; vyResilientWrite will strip unknown columns if needed
    if (tags) payload.tags_text = tags;
    if (music) payload.music_url = music;
    return payload;
  }

  async function publish() {
    if (busy) return;
    const text = ($('vycpText')?.value || '').trim();
    const hasEvent = !!(JSON.parse($('vycpEventValue')?.value || 'null')?.title);
    if (!text && !mediaItems.length && !hasEvent) { toast(T('اكتب شيئاً أو أضف وسائط','Write something or add media','Écrivez quelque chose ou ajoutez un média','Bir şey yazın veya medya ekleyin')); return; }
    const btn = $('vycpPublish');
    busy = true; syncPublishState();
    const orig = btn.textContent;
    btn.textContent = T('جارٍ النشر...','Publishing...','Publication...','Paylaşılıyor...');

    let cleanupOrphans = null;
    try {
      const isEdit = mode === 'edit' && editingPost?.id;
      const base = buildPayload();
      // Tag stage identity (reuses existing system)
      try { window.VYBORA_STAGE?.tagComposerPayload?.(base, !!isEdit); } catch {}

      const newFiles = mediaItems.filter(m => m.file instanceof File);
      const existingMedia = mediaItems.find(m => m.existing);
      const V = window.VYBORA_PUBLISH;
      if (!V || !V.uploadFiles || !V.createPost || !V.removeStorageObjects || !V.extractStoragePath) {
        throw new Error(T('نظام النشر غير متاح','Publishing pipeline unavailable','Pipeline de publication indisponible','Yayınlama sistemi kullanılamıyor'));
      }
      // Upload every new file first (real progress), then create the posts.
      const uploaded = [];
      const byFile = new Map();
      const createdPaths = new Set();
      cleanupOrphans = async function () {
        const paths = uploaded.filter(function (u) { return u.path && !createdPaths.has(u.path); }).map(function (u) { return u.path; });
        if (paths.length) { try { await V.removeStorageObjects(paths); } catch (e) {} }
      };
      if (newFiles.length) {
        V.setProgress(0, V.msg('uploadProgress'));
        const urls = await V.uploadFiles(newFiles.map(function (m) { return m.file; }), 'posts', function (pct) {
          // Real upload progress occupies 0% -> 88%; remaining 88% -> 100% is DB confirmation.
          const scaled = Math.min(88, Math.round((pct / 100) * 88));
          V.setProgress(scaled, V.msg('uploadProgress'));
        });
        for (let i = 0; i < urls.length; i++) {
          const url = String(urls[i] || '');
          if (!url) throw new Error(V.msg('uploadFailed'));
          const entry = { url: url, path: V.extractStoragePath(url), file: newFiles[i] };
          uploaded.push(entry);
          byFile.set(newFiles[i], entry);
        }
        if (V.startSmoothProgress) V.startSmoothProgress(88, 95, V.msg('publishing'), 80);
      } else {
        if (V.startSmoothProgress) V.startSmoothProgress(0, 90, V.msg('publishingPost'), 75);
      }

      const doOnePost = async (payload, mediaFile, existing) => {
        const p = { ...payload };
        if (mediaFile) {
          const entry = byFile.get(mediaFile);
          if (!entry || !entry.url) throw new Error(V.msg('uploadFailed'));
          p.media_url = entry.url;
          p.media_type = mediaFile.type.startsWith('video/') ? 'video' : 'image';
          if (p.media_type === 'video') { p.video_url = entry.url; p.image_url = null; }
          else { p.image_url = entry.url; p.video_url = null; }
          // do not mark as committed until DB confirms
        } else if (existing) {
          p.media_url = existing.url;
          p.media_type = existing.kind;
          if (existing.kind === 'video') { p.video_url = existing.url; p.image_url = null; }
          else { p.image_url = existing.url; p.video_url = null; }
        }
        let result;
        if (isEdit) {
          result = await window.vyResilientWrite(`/rest/v1/posts?id=eq.${encodeURIComponent(editingPost.id)}`, 'PATCH', p);
        } else {
          const resolvedUid = uid() || (V.resolveAuthUser ? (await V.resolveAuthUser())?.id : null);
          if (resolvedUid) p.user_id = resolvedUid;
          result = await V.createPost(p);
        }
        if (mediaFile) {
          const entry = byFile.get(mediaFile);
          if (entry && entry.path) createdPaths.add(entry.path);
        }
        return result;
      };

      let firstRow = null;
      if (isEdit) {
        // single post edit; if user selected a new file, use first new file, else keep existing
        const f = newFiles[0] || null;
        firstRow = await doOnePost(base, f, !f ? existingMedia : null);
      } else if (newFiles.length === 0) {
        firstRow = await doOnePost(base, null, null);
      } else {
        // Multiple files: upload each and create a post per media (preserves existing multi-upload behavior).
        // First post carries the full caption/metadata; subsequent posts attach media with same metadata.
        for (let i = 0; i < newFiles.length; i++) {
          const payloadForThis = { ...base, content: i === 0 ? (base.content || '') : (base.content || '') };
          const row = await doOnePost(payloadForThis, newFiles[i], null);
          if (i === 0) firstRow = row;
        }
      }

      if (!isEdit && !firstRow) {
        throw new Error(T('تعذّر النشر، حاول مرة أخرى','Could not publish, please try again','Échec de la publication, réessayez','Yayınlanamadı, tekrar deneyin'));
      }

      try { if (typeof window.vyInvalidateCache === 'function') window.vyInvalidateCache(); } catch {}
      // Only finish the bar to 100% AFTER Supabase confirms publication, then close & celebrate
      if (V.finishProgressTo100) {
        await V.finishProgressTo100(V.msg('publishDone'), 280);
      }
      try { V.hideProgress(); } catch {}
      clearDraft();
      closeComposer(false);
      const opId = 'vycp-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6);
      try {
        if (V && typeof V.showPublishSuccess === 'function') V.showPublishSuccess(opId);
        else toast(T('تم نشر منشورك بنجاح', 'Published successfully', 'Publié avec succès', 'Başarıyla yayınlandı'));
      } catch {}

      // refresh feed/profile
      try { if (typeof window.loadFeed === 'function') await window.loadFeed(); } catch {}
      try { if (st().page === 'profile' && typeof window.loadMyPosts === 'function') await window.loadMyPosts(); } catch {}
      // Also refresh stage view if on stage
      try {
        const s = st();
        if (s.page === 'stageView' && typeof window.VYBORA_STAGE?.refresh === 'function') {
          // stage view has its own rendering; easiest to refresh
          window.VYBORA_STAGE.refresh().catch(()=>{});
        }
      } catch {}

    } catch (e) {
      console.error('VYBORA composer publish error', e);
      try { if (window.VYBORA_PUBLISH?.hideProgress) window.VYBORA_PUBLISH.hideProgress(); } catch {}
      try { if (typeof cleanupOrphans === 'function') await cleanupOrphans(); } catch {}
      toast(String(e?.message || e || T('حدث خطأ','Error','Erreur','Hata')));
    } finally {
      busy = false;
      btn.textContent = orig;
      syncPublishState();
    }
  }
  // Public API + override old composer
  function install() {
    ensureCSS();
    // Override global vyOpenComposer (used by index + other modules)
    window.vyOpenComposer = function(edit = null) { openComposer(edit); };
    // Also expose on VYBORA bridge
    try {
      const BRG = window.VYBORA_BRIDGE || window.VYBORA;
      if (BRG) { BRG.vyOpenComposer = window.vyOpenComposer; }
    } catch {}
    // Wrap BRIDGE object after it's created (index sets it late)
    const wrapBridge = () => {
      try { if (window.VYBORA_BRIDGE && window.VYBORA_BRIDGE.vyOpenComposer !== window.vyOpenComposer) window.VYBORA_BRIDGE.vyOpenComposer = window.vyOpenComposer; } catch {}
      try { if (window.BRIDGE && window.BRIDGE.vyOpenComposer !== window.vyOpenComposer) window.BRIDGE.vyOpenComposer = window.vyOpenComposer; } catch {}
      try { if (window.VYBORA && window.VYBORA.vyOpenComposer !== window.vyOpenComposer) window.VYBORA.vyOpenComposer = window.vyOpenComposer; } catch {}
    };
    wrapBridge();
    setTimeout(wrapBridge, 0);
    setTimeout(wrapBridge, 500);
    setTimeout(wrapBridge, 1500);
    document.addEventListener('DOMContentLoaded', wrapBridge);
    window.addEventListener('load', wrapBridge);
  }

  window.VYBORA_POST_COMPOSER = {
    open: openComposer,
    close: closeComposer,
    isOpen: () => !!$('vyComposerPage')?.classList.contains('active'),
    saveDraft,
    clearDraft
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install);
  else install();
})();







