/* VYBORA — Advanced Message Interaction System
   Facebook-Messenger-inspired interactions that build on the existing chat
   pipeline in vybora-chat-ui.js (messages / conversations / conversation_members
   + message_reactions + message_deletions).

   Features: long-press / right-click contextual menu, reactions with counts and
   viewer list, edit (with "Edited" label), delete for me vs delete for everyone,
   reply with jump-to-quote, forward to one or many conversations, and a full
   multi-select mode with bulk actions.

   This module is additive and modular: it hooks the internal render pipeline
   exposed as window.VYBORA_CHAT_UI._ext and never rewrites index.html. */
(() => {
  'use strict';

  const SUPABASE_URL = 'https://' + 'wruceyzbwfntqzguskgb' + '.supabase.co';
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  let BR = null;   // window.VYBORA_BRIDGE
  let EXT = null;  // window.VYBORA_CHAT_UI._ext

  /* ------------------------------------------------------------------ */
  /* Localization (EN / AR / FR / TR)                                    */
  /* ------------------------------------------------------------------ */
  const TEXT = {
    en: {
      react: 'React to Message', reply: 'Reply', copy: 'Copy', copied: 'Copied',
      edit: 'Edit', edited: 'Edited', editTitle: 'Edit message', save: 'Save',
      del: 'Delete', deleteForMe: 'Delete for me', deleteForEveryone: 'Delete for everyone',
      deleteTitle: 'Delete message', confirmDeleteMe: 'Delete this message for you only?',
      confirmDeleteEveryone: 'Delete this message for everyone?', deletedForMe: 'Message deleted for you',
      forward: 'Forward', forwardTo: 'Forward to…', forwarded: 'Forwarded', fwdSent: 'Message forwarded',
      selectMultiple: 'Select multiple', moreOptions: 'More options', menu: 'Message options',
      select: 'Select', cancel: 'Cancel', cancelSelection: 'Cancel',
      selected: '{n} selected', forwardSelected: 'Forward selected', deleteSelected: 'Delete selected',
      confirmDeleteSelected: 'Delete the {n} selected messages?',
      viewers: 'Reactions', noViewers: 'No reactions yet', reactedBy: 'Reacted by {name}',
      msgInfo: 'Message details', sentAt: 'Sent at', from: 'From', type: 'Type', textType: 'Text',
      mediaType: 'Attachment', noText: 'This message has no text to edit',
      onlySender: 'You can only edit your own messages', needText: 'Enter the new text',
      savedOk: 'Saved successfully ✓', editOk: 'Message edited', noConversations: 'No conversations available',
      forwardUnsupported: 'This message cannot be forwarded', deleteFailed: 'Could not delete',
      noSelection: 'Select at least one conversation', shotSelected: 'Screenshot selected',
      pin: 'Pin message', unpin: 'Unpin message', pinnedTitle: 'Pinned message'
    },
    ar: {
      react: 'التفاعل مع الرسالة', reply: 'رد', copy: 'نسخ', copied: 'تم النسخ',
      edit: 'تعديل', edited: 'تم التعديل', editTitle: 'تعديل الرسالة', save: 'حفظ',
      del: 'حذف', deleteForMe: 'حذف لديّ فقط', deleteForEveryone: 'حذف لدى الجميع / من كلا الجهتين',
      deleteTitle: 'حذف الرسالة', confirmDeleteMe: 'حذف هذه الرسالة عندك فقط؟',
      confirmDeleteEveryone: 'حذف هذه الرسالة للجميع؟', deletedForMe: 'تم حذف الرسالة عندك',
      forward: 'إعادة توجيه', forwardTo: 'إعادة التوجيه إلى…', forwarded: 'رسالة محوّلة', fwdSent: 'تم إعادة توجيه الرسالة',
      selectMultiple: 'تحديد رسائل متعددة', moreOptions: 'خيارات أخرى', menu: 'خيارات الرسالة',
      select: 'تحديد', cancel: 'إلغاء', cancelSelection: 'إلغاء',
      selected: 'تم تحديد {n}', forwardSelected: 'إعادة توجيه المحدّد', deleteSelected: 'حذف المحدّد',
      confirmDeleteSelected: 'حذف الرسائل المحددة ({n})؟',
      viewers: 'التفاعلات', noViewers: 'لا توجد تفاعلات بعد', reactedBy: 'تفاعل {name}',
      msgInfo: 'تفاصيل الرسالة', sentAt: 'وقت الإرسال', from: 'من', type: 'النوع', textType: 'نص',
      mediaType: 'مرفق', noText: 'لا يوجد نص لتعديله في هذه الرسالة',
      onlySender: 'يمكنك تعديل رسائلك فقط', needText: 'أدخل النص الجديد',
      savedOk: 'تم الحفظ بنجاح ✓', editOk: 'تم تعديل الرسالة', noConversations: 'لا توجد محادثات متاحة',
      forwardUnsupported: 'لا يمكن إعادة توجيه هذه الرسالة', deleteFailed: 'تعذّر الحذف',
      noSelection: 'اختر محادثة واحدة على الأقل', shotSelected: 'لقطة للمحدد',
      pin: 'تثبيت الرسالة', unpin: 'إلغاء التثبيت', pinnedTitle: 'رسالة مثبّتة'
    },
    fr: {
      react: 'Réagir au message', reply: 'Répondre', copy: 'Copier', copied: 'Copié',
      edit: 'Modifier', edited: 'Modifié', editTitle: 'Modifier le message', save: 'Enregistrer',
      del: 'Supprimer', deleteForMe: 'Supprimer pour moi', deleteForEveryone: 'Supprimer pour tous',
      deleteTitle: 'Supprimer le message', confirmDeleteMe: 'Supprimer ce message pour vous uniquement ?',
      confirmDeleteEveryone: 'Supprimer ce message pour tout le monde ?', deletedForMe: 'Message supprimé pour vous',
      forward: 'Transférer', forwardTo: 'Transférer vers…', forwarded: 'Transféré', fwdSent: 'Message transféré',
      selectMultiple: 'Sélection multiple', moreOptions: 'Plus d’options', menu: 'Options du message',
      select: 'Sélectionner', cancel: 'Annuler', cancelSelection: 'Annuler',
      selected: '{n} sélectionné(s)', forwardSelected: 'Transférer la sélection', deleteSelected: 'Supprimer la sélection',
      confirmDeleteSelected: 'Supprimer les {n} messages sélectionnés ?',
      viewers: 'Réactions', noViewers: 'Aucune réaction', reactedBy: 'Réagi par {name}',
      msgInfo: 'Détails du message', sentAt: 'Envoyé à', from: 'De', type: 'Type', textType: 'Texte',
      mediaType: 'Pièce jointe', noText: 'Ce message n’a pas de texte à modifier',
      onlySender: 'Vous ne pouvez modifier que vos messages', needText: 'Saisissez le nouveau texte',
      savedOk: 'Enregistré avec succès ✓', editOk: 'Message modifié', noConversations: 'Aucune conversation disponible',
      forwardUnsupported: 'Ce message ne peut pas être transféré', deleteFailed: 'Échec de la suppression',
      noSelection: 'Sélectionnez au moins une conversation', shotSelected: 'Capturer la sélection',
      pin: 'Épingler le message', unpin: 'Détacher le message', pinnedTitle: 'Message épinglé'
    },
    tr: {
      react: 'Mesaja tepki ver', reply: 'Yanıtla', copy: 'Kopyala', copied: 'Kopyalandı',
      edit: 'Düzenle', edited: 'Düzenlendi', editTitle: 'Mesajı düzenle', save: 'Kaydet',
      del: 'Sil', deleteForMe: 'Benden sil', deleteForEveryone: 'Herkes için sil',
      deleteTitle: 'Mesajı sil', confirmDeleteMe: 'Bu mesaj yalnızca sizin için silinsin mi?',
      confirmDeleteEveryone: 'Bu mesaj herkes için silinsin mi?', deletedForMe: 'Mesaj sizin için silindi',
      forward: 'İlet', forwardTo: 'Şuraya ilet…', forwarded: 'İletildi', fwdSent: 'Mesaj iletildi',
      selectMultiple: 'Birden çok seç', moreOptions: 'Diğer seçenekler', menu: 'Mesaj seçenekleri',
      select: 'Seç', cancel: 'İptal', cancelSelection: 'İptal',
      selected: '{n} seçildi', forwardSelected: 'Seçilenleri ilet', deleteSelected: 'Seçilenleri sil',
      confirmDeleteSelected: 'Seçilen {n} mesaj silinsin mi?',
      viewers: 'Tepkiler', noViewers: 'Henüz tepki yok', reactedBy: '{name} tepki verdi',
      msgInfo: 'Mesaj ayrıntıları', sentAt: 'Gönderim', from: 'Kimden', type: 'Tür', textType: 'Metin',
      mediaType: 'Ek', noText: 'Bu mesajda düzenlenecek metin yok',
      onlySender: 'Yalnızca kendi mesajlarınızı düzenleyebilirsiniz', needText: 'Yeni metni girin',
      savedOk: 'Başarıyla kaydedildi ✓', editOk: 'Mesaj düzenlendi', noConversations: 'Kullanılabilir sohbet yok',
      forwardUnsupported: 'Bu mesaj iletilemez', deleteFailed: 'Silinemedi',
      noSelection: 'En az bir sohbet seçin', shotSelected: 'Seçilenleri görüntüle',
      pin: 'Mesajı sabitle', unpin: 'Sabitlemeyi kaldır', pinnedTitle: 'Sabitlenmiş mesaj'
    }
  };

  function curLang() {
    const r = String((BR && BR.state && BR.state.lang) || document.documentElement.lang || 'en').toLowerCase().split(/[-_]/)[0];
    return ['ar', 'en', 'fr', 'tr'].includes(r) ? r : 'en';
  }
  function S(k, vars) {
    const l = curLang();
    let s = (TEXT[l] && TEXT[l][k]) || TEXT.en[k] || k;
    if (vars) Object.entries(vars).forEach(([a, b]) => { s = s.replace('{' + a + '}', b); });
    return s;
  }
  const isRTL = () => getComputedStyle(document.documentElement).direction === 'rtl' || curLang() === 'ar';

  const me = () => (EXT && EXT.me && EXT.me()) || (BR && BR.state && BR.state.user) || null;
  function snd(name) { try { window.VYBORA_SOUNDS?.play?.(name); } catch { } }
  function haptic(ms) { try { navigator.vibrate && navigator.vibrate(ms || 12); } catch { } }
  // Unified monochrome VYBORA icon set (falls back to a neutral dot when absent).
  const ICO = (n, s = 18) => (window.VYBORA_ICONS && window.VYBORA_ICONS.ico ? window.VYBORA_ICONS.ico(n, s) : '•');

  /* ------------------------------------------------------------------ */
  /* Local UI state                                                      */
  /* ------------------------------------------------------------------ */
  const ui = {
    hidden: new Set(),       // message ids deleted for me
    selected: new Set(),     // multi-select ids
    multi: false,
    convId: null,
    hiddenLoadedFor: null,
    suppressClick: false,
    pinned: new Set(),       // message ids pinned in the open conversation
    pinnedRows: new Map(),   // message id -> pinned_messages row id
    pinnedLoadedFor: null
  };
  const REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '😡', '🙏', '🔥', '🎉', '💯'];

  const findMsg = mid => (EXT?.state?.messages || []).find(m => m.id === mid);
  const isMine = m => !!m && m.sender_id === me()?.id;
  const msgText = m => String((m && (m.content || m.body)) || '');
  const isTextMsg = m => !m || !m.message_type || m.message_type === 'text';
  const canForward = m => !!m && (msgText(m) || m.media_url);

  /* ------------------------------------------------------------------ */
  /* Styles                                                             */
  /* ------------------------------------------------------------------ */
  function injectStyles() {
    if ($('vyMiStyles')) return;
    const st = document.createElement('style');
    st.id = 'vyMiStyles';
    st.textContent = `
      /* Menu + popovers share a floating purple-accented surface */
      .vy-mi-menu{position:fixed;z-index:3000;min-width:214px;max-width:min(86vw,300px);max-height:min(72vh,440px);overflow-y:auto;
        background:var(--surface,#1b1d29);color:var(--text,#f2f2f8);border:1px solid var(--line,#303244);border-radius:16px;
        box-shadow:0 18px 48px rgba(20,14,60,.34);padding:7px;animation:vyMiPop .15s ease-out}
      @keyframes vyMiPop{from{opacity:0;transform:scale(.94) translateY(6px)}to{opacity:1;transform:none}}
      .vy-mi-menu.rtl{direction:rtl}
      .vy-mi-item{display:flex;align-items:center;gap:11px;width:100%;padding:11px 12px;border-radius:11px;background:transparent;
        color:var(--text,#f2f2f8);font-size:14.5px;font-weight:600;text-align:start;line-height:1.2}
      .vy-mi-item:hover,.vy-mi-item:focus{background:rgba(var(--accent-rgb,114,87,232),.14);outline:none}
      .vy-mi-item[disabled]{opacity:.4;pointer-events:none}
      .vy-mi-item.danger{color:#e0536e}
      .vy-mi-item .vy-mi-ic{width:22px;height:22px;display:grid;place-items:center;font-size:16px;flex:0 0 22px}
      .vy-mi-menu .vy-mi-sep{height:1px;margin:6px 8px;background:var(--line,#303244)}
      /* Reaction picker */
      .vy-mi-react-pick{position:fixed;z-index:3000;display:flex;gap:2px;padding:7px 8px;background:var(--surface,#1b1d29);
        border:1px solid var(--line,#303244);border-radius:999px;box-shadow:0 14px 38px rgba(20,14,60,.34);animation:vyMiPop .15s ease-out}
      .vy-mi-react-pick button{width:38px;height:38px;border-radius:50%;background:transparent;font-size:22px;line-height:1;transition:transform .12s}
      .vy-mi-react-pick button:hover{transform:scale(1.28)}
      /* Viewer popover */
      .vy-mi-viewers{position:fixed;z-index:3000;min-width:190px;max-width:min(82vw,280px);max-height:min(60vh,360px);overflow-y:auto;
        background:var(--surface,#1b1d29);border:1px solid var(--line,#303244);border-radius:14px;box-shadow:0 18px 48px rgba(20,14,60,.34);padding:9px}
      .vy-mi-viewer-row{display:flex;align-items:center;gap:9px;padding:7px 6px;font-size:14px}
      .vy-mi-viewer-row .vy-mi-vemoji{font-size:17px}
      .vy-mi-viewer-head{font-weight:800;font-size:13px;opacity:.75;padding:4px 6px 8px}
      /* Inline labels inside bubbles */
      .vy-mi-fwd{font-size:11.5px;font-weight:700;opacity:.8;font-style:italic;margin-bottom:3px;display:flex;align-items:center;gap:5px}
      .vy-mi-edited{font-size:11px;opacity:.7;font-style:italic}
      /* Multi-select */
      .vy-mrow.vy-mi-sel .vy-bubble{outline:2px solid var(--accent,#7257e8);outline-offset:1px}
      .vy-mrow.vy-mi-check::before{content:'✓';position:absolute;inset-inline-start:-26px;top:50%;transform:translateY(-50%);
        width:20px;height:20px;border-radius:50%;background:var(--surface,#1b1d29);border:2px solid var(--line,#303244);
        display:grid;place-items:center;font-size:12px;font-weight:900;color:transparent}
      .vy-mrow.vy-mi-check.vy-mi-sel::before{background:var(--accent,#7257e8);border-color:var(--accent,#7257e8);color:#fff}
      #chatMessages.vy-mi-mode .vy-mrow{cursor:pointer;position:relative}
      #chatMessages.vy-mi-mode .vy-msg-acts{display:none!important}
      .vy-mi-bar{position:fixed;left:0;right:0;bottom:0;z-index:1200;display:flex;align-items:center;gap:8px;flex-wrap:wrap;
        padding:10px 12px calc(10px + env(safe-area-inset-bottom));background:var(--surface,#1b1d29);border-top:1px solid var(--line,#303244);
        box-shadow:0 -10px 26px rgba(20,14,60,.16)}
      .vy-mi-bar b{flex:1 1 100%;font-size:13px;opacity:.8;font-weight:800}
      .vy-mi-bar .btn{padding:9px 13px;border-radius:11px;font-weight:700;font-size:13.5px}
      .vy-mi-bar .btn.ghost{background:var(--surface2,#262838);color:var(--text,#f2f2f8)}
      .vy-mi-bar .btn.danger{background:#dc4660;color:#fff}
      .vy-mi-bar .btn:disabled{opacity:.45;pointer-events:none}
      /* Forward modal */
      .vy-mi-fwd-list{display:grid;gap:6px;max-height:52vh;overflow-y:auto;margin:6px 0}
      .vy-mi-fwd-row{display:flex;align-items:center;gap:11px;padding:10px 11px;border-radius:12px;background:var(--surface2,#262838);cursor:pointer}
      .vy-mi-fwd-row.sel{outline:2px solid var(--accent,#7257e8)}
      .vy-mi-fwd-row .vy-mi-fwd-av{width:38px;height:38px;border-radius:50%;overflow:hidden;background:var(--surface,#1b1d29);display:grid;place-items:center;font-weight:800;flex:0 0 38px}
      .vy-mi-fwd-row .vy-mi-fwd-av img{width:100%;height:100%;object-fit:cover}
      .vy-mi-fwd-meta{flex:1;min-width:0}
      .vy-mi-fwd-meta b{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .vy-mi-fwd-meta small{opacity:.7}
      .vy-mi-fwd-row .vy-mi-fwd-tick{width:22px;height:22px;border-radius:50%;border:2px solid var(--line,#303244);display:grid;place-items:center;color:transparent;font-weight:900;font-size:12px}
      .vy-mi-fwd-row.sel .vy-mi-fwd-tick{background:var(--accent,#7257e8);border-color:var(--accent,#7257e8);color:#fff}
      /* Pinned message bar (top of the open conversation) */
      .vy-pin-bar{display:flex;align-items:center;gap:9px;margin:6px 10px;padding:8px 11px;border-radius:12px;
        background:var(--surface2,#262838);border:1px solid var(--line,#303244);cursor:pointer;position:relative;z-index:6}
      .vy-pin-bar.hidden{display:none}
      .vy-pin-bar .vy-pin-ic{display:inline-flex;color:var(--accent,#7257e8);flex:0 0 auto}
      .vy-pin-bar .vy-pin-body{flex:1;min-width:0}
      .vy-pin-bar .vy-pin-lbl{font-size:11px;font-weight:800;color:var(--accent,#7257e8);text-transform:uppercase;letter-spacing:.02em}
      .vy-pin-bar .vy-pin-txt{font-size:12.5px;color:var(--muted,#9aa0b4);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .vy-pin-bar .vy-pin-x{display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;border:0;border-radius:50%;
        background:transparent;color:var(--muted,#9aa0b4);cursor:pointer;flex:0 0 auto}
      .vy-pin-bar .vy-pin-x:hover{background:rgba(var(--accent-rgb,114,87,232),.14);color:var(--accent,#7257e8)}
    `;
    document.head.append(st);
  }

  /* ------------------------------------------------------------------ */
  /* Message lookup + jump                                              */
  /* ------------------------------------------------------------------ */
  function jumpToMessage(mid) {
    const box = $('chatMessages');
    if (!box || !mid) return;
    const target = box.querySelector(`.vy-mrow[data-mid="${CSS.escape(mid)}"]`);
    if (!target) return;
    target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    target.classList.remove('vy-msg-highlight');
    void target.offsetWidth;
    target.classList.add('vy-msg-highlight');
  }

  /* ------------------------------------------------------------------ */
  /* Contextual menu                                                    */
  /* ------------------------------------------------------------------ */
  function closeFloaters() {
    document.querySelectorAll('.vy-mi-menu,.vy-mi-react-pick,.vy-mi-viewers').forEach(x => x.remove());
    document.removeEventListener('click', outsideClose, true);
    document.removeEventListener('keydown', escClose, true);
    window.removeEventListener('resize', closeFloaters);
  }
  function outsideClose(ev) {
    if (!ev.target.closest('.vy-mi-menu,.vy-mi-react-pick,.vy-mi-viewers')) closeFloaters();
  }
  function escClose(ev) { if (ev.key === 'Escape') closeFloaters(); }

  function positionFloater(el, x, y, anchorBelow) {
    const pad = 8;
    const w = el.offsetWidth, h = el.offsetHeight;
    let left = x - w / 2;
    let top = anchorBelow ? y + 8 : y - h - 8;
    left = Math.max(pad, Math.min(window.innerWidth - w - pad, left));
    top = Math.max(pad, Math.min(window.innerHeight - h - pad, top));
    el.style.left = left + 'px';
    el.style.top = top + 'px';
  }

  function menuItem(key, icon, label, opts = {}) {
    return `<button type="button" class="vy-mi-item ${opts.danger ? 'danger' : ''}" data-mi-act="${key}" ${opts.disabled ? 'disabled' : ''}>
      <span class="vy-mi-ic">${icon}</span><span>${esc(label)}</span></button>`;
  }

  function openMenu(mid, pt, mode) {
    closeFloaters();
    const m = findMsg(mid);
    if (!m) return;
    const mine = isMine(m);
    const hasText = !!msgText(m);
    const menu = document.createElement('div');
    menu.className = 'vy-mi-menu' + (isRTL() ? ' rtl' : '');

    if (mode === 'more') {
      menu.innerHTML = `
        ${menuItem('info', ICO('info'), S('msgInfo'))}
        ${mine ? menuItem('delEveryone', ICO('trash'), S('deleteForEveryone'), { danger: true }) : ''}
        ${ui.pinned.has(mid) ? menuItem('pin', ICO('pin-off'), S('unpin')) : menuItem('pin', ICO('pin'), S('pin'))}
        ${menuItem('select', ICO('check'), S('selectMultiple'))}
        ${menuItem('back', ICO('chevron-left'), S('cancel'))}`;
    } else {
      menu.innerHTML = `
        ${menuItem('react', ICO('heart'), S('react'))}
        ${menuItem('reply', ICO('reply'), S('reply'))}
        ${menuItem('copy', ICO('copy'), S('copy'), { disabled: !msgText(m) && !m.media_url })}
        ${mine && isTextMsg(m) ? menuItem('edit', ICO('edit'), S('edit')) : ''}
        ${ui.pinned.has(mid) ? menuItem('pin', ICO('pin-off'), S('unpin')) : menuItem('pin', ICO('pin'), S('pin'))}
        ${menuItem('del', ICO('trash'), S('del'), { danger: true })}
        ${menuItem('forward', ICO('forward'), S('forward'), { disabled: !canForward(m) })}
        ${menuItem('select', ICO('check'), S('selectMultiple'))}
        <div class="vy-mi-sep"></div>
        ${menuItem('more', ICO('more'), S('moreOptions'))}`;
    }

    // §10 extras (Save, Remind me, Translate, Private note) — additive extension.
    try {
      const ex = window.VYBORA_MSG_EXTRAS;
      const items = ex && ex.menuItems ? (ex.menuItems(mid) || []) : [];
      if (items.length) {
        menu.insertAdjacentHTML('beforeend', '<div class="vy-mi-sep"></div>' +
          items.map(it => menuItem(it.act, it.icon, it.label, it.opts || {})).join(''));
      }
    } catch { }

    document.body.append(menu);
    // Measure before final placement, then clamp inside the viewport.
    menu.style.left = Math.max(8, pt.x) + 'px';
    menu.style.top = Math.max(8, pt.y) + 'px';
    positionFloater(menu, pt.x, pt.y, pt.y < window.innerHeight / 2);

    menu.querySelectorAll('[data-mi-act]').forEach(b => b.onclick = ev => {
      ev.stopPropagation();
      const act = b.dataset.miAct;
      closeFloaters();
      handleAct(act, mid, pt);
    });

    setTimeout(() => {
      document.addEventListener('click', outsideClose, true);
      document.addEventListener('keydown', escClose, true);
      window.addEventListener('resize', closeFloaters);
    }, 0);
  }

  function handleAct(act, mid, pt) {
    const m = findMsg(mid);
    if (!m) return;
    switch (act) {
      case 'react': return openReactPicker(mid, pt);
      case 'reply': {
        if (EXT?.state) { EXT.state.replyTo = m; EXT.renderReplyBanner?.(); }
        $('chatInput')?.focus();
        return;
      }
      case 'copy': return copyMessage(m);
      case 'edit': return editMessage(mid);
      case 'del': return deleteDialog(mid);
      case 'delEveryone': return deleteEveryone(mid);
      case 'forward': return openForward([mid]);
      case 'pin': return togglePin(mid);
      case 'select': return enterMulti(mid);
      case 'more': return openMenu(mid, pt, 'more');
      case 'back': return openMenu(mid, pt, 'main');
      case 'info': return messageInfo(m);
      default:
        try { if (window.VYBORA_MSG_EXTRAS && window.VYBORA_MSG_EXTRAS.handleAct && window.VYBORA_MSG_EXTRAS.handleAct(act, mid, pt)) return; } catch { }
    }
  }

  function copyMessage(m) {
    const text = msgText(m);
    const value = text || m.media_url || '';
    if (!value) return;
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(value).catch(() => { });
    else { const t = document.createElement('textarea'); t.value = value; document.body.append(t); t.select(); try { document.execCommand('copy'); } catch { } t.remove(); }
    BR?.toast?.(S('copied'));
    snd('tap');
  }

  /* ---------------------- Reactions ---------------------- */
  function openReactPicker(mid, pt) {
    closeFloaters();
    const pop = document.createElement('div');
    pop.className = 'vy-mi-react-pick';
    pop.innerHTML = REACTIONS.map(e => `<button type="button" data-e="${e}">${e}</button>`).join('');
    document.body.append(pop);
    const x = (pt && pt.x) || window.innerWidth / 2;
    const y = (pt && pt.y) || window.innerHeight / 2;
    positionFloater(pop, x, y, false);
    pop.querySelectorAll('button').forEach(b => b.onclick = ev => {
      ev.stopPropagation();
      closeFloaters();
      haptic(10);
      EXT?.toggleReaction?.(mid, b.dataset.e);
    });
    setTimeout(() => { document.addEventListener('click', outsideClose, true); document.addEventListener('keydown', escClose, true); }, 0);
  }

  function openViewers(mid, pt) {
    closeFloaters();
    const list = (EXT?.state?.reactions?.get(mid)) || [];
    const box = document.createElement('div');
    box.className = 'vy-mi-viewers';
    const profMap = EXT?.state?.profiles;
    box.innerHTML = `<div class="vy-mi-viewer-head">${esc(S('viewers'))}</div>` + (list.length
      ? list.map(r => {
          const p = profMap && profMap.get(r.user_id);
          const name = EXT.displayNameFor(r.user_id) || p?.full_name || '';
          const av = p?.avatar_url
            ? `<img src="${esc(p.avatar_url)}" alt="" style="width:24px;height:24px;border-radius:50%;object-fit:cover;flex:none" onerror="this.style.display='none'">`
            : `<span style="width:24px;height:24px;border-radius:50%;background:var(--surface2);display:grid;place-items:center;font-size:11px;font-weight:800;flex:none">${BR?.vyFallbackAvatarContent ? BR.vyFallbackAvatarContent(name) : esc((name || '•').slice(0, 1).toUpperCase())}</span>`;
          return `<div class="vy-mi-viewer-row">${av}<span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(name)}</span><span class="vy-mi-vemoji">${esc(r.emoji)}</span></div>`;
        }).join('')
      : `<div class="vy-mi-viewer-row" style="opacity:.7">${esc(S('noViewers'))}</div>`);
    document.body.append(box);
    const x = (pt && pt.x) || window.innerWidth / 2;
    const y = (pt && pt.y) || window.innerHeight / 2;
    positionFloater(box, x, y, false);
    setTimeout(() => { document.addEventListener('click', outsideClose, true); document.addEventListener('keydown', escClose, true); }, 0);
  }

  /* ---------------------- Edit ---------------------- */
  function editMessage(mid) {
    const m = findMsg(mid);
    if (!m) return;
    if (!isMine(m)) { BR?.toast?.(S('onlySender')); return; }
    if (!isTextMsg(m)) { BR?.toast?.(S('noText')); return; }
    const current = msgText(m);
    BR.modal(`<div class="modal-head"><h3>${esc(S('editTitle'))}</h3><button class="iconbtn" onclick="closeModal()" aria-label="close">${ICO('close', 18)}</button></div>
      <div class="field"><textarea id="vyMiEditText" dir="auto">${esc(current)}</textarea></div>
      <div class="modal-actions"><button class="btn secondary" onclick="closeModal()">${esc(S('cancel'))}</button>
      <button class="btn" id="vyMiEditSave">${esc(S('save'))}</button></div>`);
    const ta = $('vyMiEditText');
    if (ta) { ta.focus(); try { ta.setSelectionRange(ta.value.length, ta.value.length); } catch { } }
    const saveBtn = $('vyMiEditSave');
    if (!saveBtn) return;
    saveBtn.onclick = async () => {
      const val = ta.value.trim();
      if (!val) { BR?.toast?.(S('needText')); return; }
      if (val === current) { BR.closeModal?.(); return; }
      saveBtn.disabled = true;
      try {
        const nowIso = new Date().toISOString();
        await EXT.resilientWrite('messages', 'PATCH', `?id=eq.${encodeURIComponent(mid)}`,
          { content: val, body: val, is_edited: true, edited_at: nowIso }, 'return=minimal');
        // Keep the in-memory message so order is preserved and UI is instant.
        m.content = val; m.body = val; m.is_edited = true; m.edited_at = nowIso;
        EXT.renderMessagesList?.(false);
        BR.closeModal?.();
        snd('success');
        BR?.toast?.(S('editOk'));
      } catch (e) {
        BR?.toast?.(e.message || S('needText'));
      } finally {
        saveBtn.disabled = false;
      }
    };
  }

  /* ---------------------- Delete ---------------------- */
  function animateTrash(ids) {
    const box = $('chatMessages');
    let target = null;
    (ids || []).forEach(id => {
      if (!box || !id) return;
      const row = box.querySelector(`.vy-mrow[data-mid="${CSS.escape(String(id))}"]`);
      if (row) target = row;
    });
    try {
      if (target) window.VYBORA_TRASH?.suck?.(target);
      else window.VYBORA_SOUNDS?.play?.('balloon_deflate');
    } catch (e) { }
  }
  function deleteDialog(mid) {
    const m = findMsg(mid);
    if (!m) return;
    const mine = isMine(m);
    BR.modal(`<div class="modal-head"><h3>${esc(S('deleteTitle'))}</h3><button class="iconbtn" onclick="closeModal()" aria-label="close">${ICO('close', 18)}</button></div>
      <div class="post-menu" style="display:grid;gap:8px">
        <button class="btn secondary" id="vyMiDelMe">${esc(S('deleteForMe'))}</button>
        ${mine ? `<button class="btn danger" id="vyMiDelAll">${esc(S('deleteForEveryone'))}</button>` : ''}
      </div>
      <div class="modal-actions"><button class="btn secondary" onclick="closeModal()">${esc(S('cancel'))}</button></div>`);
    $('vyMiDelMe').onclick = () => { BR.closeModal?.(); deleteForMe([mid]); };
    const allBtn = $('vyMiDelAll');
    if (allBtn) allBtn.onclick = () => { BR.closeModal?.(); deleteEveryone(mid); };
  }

  async function deleteForMe(ids) {
    const uid = me()?.id;
    if (!uid) return;
    animateTrash(ids);
    let ok = 0;
    for (const id of ids) {
      try {
        await EXT.api('/rest/v1/message_deletions', {
          method: 'POST',
          headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
          body: JSON.stringify({ message_id: id, user_id: uid })
        });
      } catch { /* table optional — still hide locally */ }
      ui.hidden.add(id);
      ok++;
    }
    EXT?.renderMessagesList?.(false);
    if (ok) { snd('success'); BR?.toast?.(S('deletedForMe')); }
    else BR?.toast?.(S('deleteFailed'));
  }

  async function deleteEveryone(mid) {
    const m = findMsg(mid);
    if (!m || !isMine(m)) { BR?.toast?.(S('onlySender')); return; }
    const okConfirm = BR?.vyConfirm ? await BR.vyConfirm(S('confirmDeleteEveryone')) : window.confirm(S('confirmDeleteEveryone'));
    if (!okConfirm) return;
    animateTrash([mid]);
    try {
      await deleteMessageEveryoneServer(mid);
      ui.selected.delete(mid);
      EXT?.renderMessagesList?.(false);
      snd('toggle_off');
    } catch (e) { BR?.toast?.(e.message || S('deleteFailed')); }
  }

  // Server-authorised "delete for everyone": prefer the RPC (sender-only, sets
  // is_deleted tombstone + blanks body/media). Falls back to a raw DELETE only
  // when the RPC is not yet deployed, so old installs still function.
  async function deleteMessageEveryoneServer(mid) {
    if (window.__vyMsgDelRpcOk !== false) {
      try {
        await EXT.api('/rest/v1/rpc/vybora_delete_message_everyone', {
          method: 'POST',
          headers: { Prefer: 'return=minimal' },
          body: JSON.stringify({ p_message_id: mid })
        });
        window.__vyMsgDelRpcOk = true;
        if (EXT?.state) EXT.state.messages = EXT.state.messages.filter(x => x.id !== mid);
        return;
      } catch (e) {
        // 404 => RPC missing (old DB); anything else is a real auth/RLS error.
        const msg = String(e?.message || e);
        if (!/404|not found|could not find/i.test(msg)) { window.__vyMsgDelRpcOk = true; throw e; }
        window.__vyMsgDelRpcOk = false;
      }
    }
    await EXT.api(`/rest/v1/messages?id=eq.${encodeURIComponent(mid)}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
    if (EXT?.state) EXT.state.messages = EXT.state.messages.filter(x => x.id !== mid);
  }

  async function deleteSelected() {
    const ids = [...ui.selected];
    if (!ids.length) return;
    const okConfirm = BR?.vyConfirm ? await BR.vyConfirm(S('confirmDeleteSelected', { n: ids.length })) : window.confirm(S('confirmDeleteSelected', { n: ids.length }));
    if (!okConfirm) return;
    animateTrash(ids);
    for (const id of ids) {
      const m = findMsg(id);
      if (m && isMine(m)) await deleteEveryoneForce(id);
      else await deleteForMe([id]);
    }
    ui.selected.clear();
    exitMulti();
    EXT?.renderMessagesList?.(false);
  }

  async function deleteEveryoneForce(mid) {
    try {
      await deleteMessageEveryoneServer(mid);
    } catch { }
  }

  /* ---------------------- Message info ---------------------- */
  function messageInfo(m) {
    const sender = EXT.displayNameFor(m.sender_id);
    const when = m.created_at ? new Date(m.created_at).toLocaleString() : '';
    const typeLabel = isTextMsg(m) ? S('textType') : S('mediaType');
    const fwd = isForwarded(m) ? `<p>• ${esc(S('forwarded'))}</p>` : '';
    BR.modal(`<div class="modal-head"><h3>${esc(S('msgInfo'))}</h3><button class="iconbtn" onclick="closeModal()" aria-label="close">${ICO('close', 18)}</button></div>
      <p><b>${esc(S('from'))}:</b> ${esc(sender)}</p>
      <p><b>${esc(S('type'))}:</b> ${esc(typeLabel)}</p>
      ${when ? `<p><b>${esc(S('sentAt'))}:</b> ${esc(when)}</p>` : ''}
      ${m.is_edited ? `<p>• ${esc(S('edited'))}</p>` : ''}
      ${fwd}
      <div class="modal-actions"><button class="btn secondary" onclick="closeModal()">${esc(S('cancel'))}</button></div>`);
  }

  /* ---------------------- Forward ---------------------- */
  function isForwarded(m) {
    const meta = (m && m.metadata && typeof m.metadata === 'object') ? m.metadata : {};
    return !!(m && (m.is_forwarded || meta.forwarded));
  }

  async function openForward(ids) {
    const src = ids.map(findMsg).filter(canForward);
    if (!src.length) { BR?.toast?.(S('forwardUnsupported')); return; }
    const uid = me()?.id;
    BR.modal(`<div class="modal-head"><h3>${esc(S('forwardTo'))}</h3><button class="iconbtn" onclick="closeModal()" aria-label="close">${ICO('close', 18)}</button></div>
      <div class="vy-mi-fwd-list" id="vyMiFwdList"><div class="muted small" style="padding:10px">…</div></div>
      <div class="modal-actions"><button class="btn secondary" onclick="closeModal()">${esc(S('cancel'))}</button>
      <button class="btn" id="vyMiFwdGo">${esc(S('forward'))}</button></div>`);
    const listEl = $('vyMiFwdList');
    const goBtn = $('vyMiFwdGo');
    const chosen = new Set();

    let convos = [];
    const dmOtherByConv = new Map();
    try {
      const rows = await EXT.api(`/rest/v1/conversation_members?user_id=eq.${encodeURIComponent(uid)}&select=conversation_id,conversations(id,title,is_group,avatar_url,last_message)`);
      convos = rows.map(r => r.conversations || { id: r.conversation_id }).filter(c => c && c.id);
      const dmIds = convos.filter(c => !c.is_group).map(c => c.id);
      if (dmIds.length) {
        const mems = await EXT.api(`/rest/v1/conversation_members?conversation_id=in.(${dmIds.map(encodeURIComponent).join(',')})&select=conversation_id,user_id`).catch(() => []);
        const otherIds = [...new Set((mems || []).map(m => m.user_id).filter(id => id && id !== uid))];
        let pMap = new Map();
        if (otherIds.length) {
          const ps = await EXT.api(`/rest/v1/profiles?id=in.(${otherIds.map(encodeURIComponent).join(',')})&select=id,full_name,avatar_url`).catch(() => []);
          pMap = new Map((ps || []).map(p => [p.id, p]));
        }
        (mems || []).forEach(m => {
          if (m.user_id !== uid && !dmOtherByConv.has(m.conversation_id)) {
            dmOtherByConv.set(m.conversation_id, pMap.get(m.user_id) || null);
          }
        });
      }
    } catch { convos = []; }

    if (!convos.length) {
      listEl.innerHTML = `<div class="muted small" style="padding:10px">${esc(S('noConversations'))}</div>`;
      if (goBtn) goBtn.disabled = true;
      return;
    }

    listEl.innerHTML = convos.map(c => {
      const other = !c.is_group ? dmOtherByConv.get(c.id) : null;
      const title = c.is_group ? (c.title || S('groupChat')) : (other?.full_name || c.title || (c.last_message ? String(c.last_message).slice(0, 34) : S('groupChat')));
      const avUrl = c.is_group ? (c.avatar_url || '') : (other?.avatar_url || '');
      const fallback = BR?.vyFallbackAvatarContent ? BR.vyFallbackAvatarContent(title) : esc(String(title)[0] || '•');
      const av = avUrl ? `<img src="${esc(avUrl)}" alt="" onerror="this.parentElement.innerHTML='${fallback.replace(/'/g, '&#39;')}'">` : fallback;
      return `<button type="button" class="vy-mi-fwd-row" data-cid="${esc(c.id)}">
        <span class="vy-mi-fwd-av">${av}</span>
        <span class="vy-mi-fwd-meta"><b>${esc(title)}</b><small>${c.is_group ? ICO('group', 14) : ICO('user', 14)}</small></span>
        <span class="vy-mi-fwd-tick">${ICO('check', 13)}</span></button>`;
    }).join('');

    listEl.querySelectorAll('[data-cid]').forEach(row => row.onclick = () => {
      const cid = row.dataset.cid;
      if (chosen.has(cid)) { chosen.delete(cid); row.classList.remove('sel'); }
      else { chosen.add(cid); row.classList.add('sel'); }
    });

    goBtn.onclick = async () => {
      if (!chosen.size) { BR?.toast?.(S('noSelection')); return; }
      goBtn.disabled = true;
      let sent = 0;
      const targets = [...chosen];
      for (const cid of targets) {
        for (const m of src) {
          const payload = buildForwardPayload(m, cid, uid);
          try { await EXT.resilientWrite('messages', 'POST', '', payload, 'return=minimal'); sent++; }
          catch (e) { /* keep going for other targets */ }
        }
        try {
          const previewSrc = src[0];
          await EXT.resilientWrite('conversations', 'PATCH', `?id=eq.${encodeURIComponent(cid)}`, {
            last_message: EXT.msgPreviewText(previewSrc),
            last_message_at: new Date().toISOString()
          }, 'return=minimal');
        } catch { }
      }
      BR.closeModal?.();
      goBtn.disabled = false;
      if (sent) {
        snd('message_sent');
        BR?.toast?.(S('fwdSent'));
        if (targets.includes(EXT.state.convId)) BR.loadMessages?.();
      } else {
        BR?.toast?.(S('forwardUnsupported'));
      }
    };
  }

  function buildForwardPayload(m, cid, uid) {
    const meta = (m.metadata && typeof m.metadata === 'object') ? { ...m.metadata } : {};
    meta.forwarded = true;
    meta.forwarded_from = { id: m.id, sender_id: m.sender_id, sender_name: EXT.displayNameFor(m.sender_id) };
    const out = {
      conversation_id: cid,
      sender_id: uid,
      message_type: m.message_type || 'text',
      body: m.content || m.body || '',
      is_forwarded: true,
      metadata: meta
    };
    if (m.media_url) out.media_url = m.media_url;
    if (m.file_name) out.file_name = m.file_name;
    if (m.file_size != null) out.file_size = m.file_size;
    if (m.mime_type) out.mime_type = m.mime_type;
    return out;
  }

  /* ---------------------- Multi-select ---------------------- */
  function enterMulti(mid) {
    ui.multi = true;
    if (mid) ui.selected.add(mid);
    applyMultiUI();
  }
  function exitMulti() {
    ui.multi = false;
    ui.selected.clear();
    applyMultiUI();
  }
  function toggleSel(mid) {
    if (ui.selected.has(mid)) ui.selected.delete(mid); else ui.selected.add(mid);
    applyMultiUI();
  }
  function applyMultiUI() {
    const box = $('chatMessages');
    if (!box) return;
    box.classList.toggle('vy-mi-mode', ui.multi);
    box.querySelectorAll('.vy-mrow[data-mid]').forEach(row => {
      const on = ui.selected.has(row.dataset.mid);
      row.classList.toggle('vy-mi-sel', on);
      row.classList.toggle('vy-mi-check', ui.multi);
    });
    const host = document.body;
    let bar = $('vyMiBar');
    if (!ui.multi) { if (bar) bar.remove(); return; }
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'vyMiBar';
      bar.className = 'vy-mi-bar';
      host.append(bar);
    }
    bar.innerHTML = `<b>${esc(S('selected', { n: ui.selected.size }))}</b>
      <button type="button" class="btn ghost" data-mi-bulk="shot">${ICO('screenshot', 16)} ${esc(S('shotSelected'))}</button>
      <button type="button" class="btn" data-mi-bulk="forward">${esc(S('forwardSelected'))}</button>
      <button type="button" class="btn danger" data-mi-bulk="delete">${esc(S('deleteSelected'))}</button>
      <button type="button" class="btn ghost" data-mi-bulk="cancel">${esc(S('cancelSelection'))}</button>`;
    bar.querySelectorAll('[data-mi-bulk]').forEach(b => b.onclick = () => {
      const a = b.dataset.miBulk;
      if (a === 'cancel') return exitMulti();
      if (a === 'shot') {
        const ids = [...ui.selected];
        if (!ids.length) { BR?.toast?.(S('noSelection')); return; }
        window.VYBORA_CHAT_UI?.openScreenshot?.('selected');
        return;
      }
      if (a === 'forward') { const ids = [...ui.selected]; exitMulti(); openForward(ids); return; }
      if (a === 'delete') return deleteSelected();
    });
  }

  /* ------------------------------------------------------------------ */
  /* Render decoration (runs after every chat-ui render)                 */
  /* ------------------------------------------------------------------ */
  function loadHiddenFor(cid) {
    const uid = me()?.id;
    if (!uid || !cid) return;
    if (ui.hiddenLoadedFor === cid) return;
    ui.hiddenLoadedFor = cid;
    EXT.api(`/rest/v1/message_deletions?user_id=eq.${encodeURIComponent(uid)}&select=message_id&limit=2000`)
      .then(rows => {
        if (ui.hiddenLoadedFor !== cid) return;
        (rows || []).forEach(r => r.message_id && ui.hidden.add(r.message_id));
        if (ui.hidden.size) EXT.renderMessagesList?.(false);
      })
      .catch(() => { });
  }

  /* ------------------------------------------------------------------ */
  /* Pinned messages (server-backed via pinned_messages)                 */
  /* ------------------------------------------------------------------ */
  function ensurePinnedBar() {
    const view = $('chatView');
    if (!view) return null;
    let bar = $('vyPinnedBar');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'vyPinnedBar';
      bar.className = 'vy-pin-bar hidden';
      const header = $('vyChatHeader');
      if (header && header.parentNode === view) view.insertBefore(bar, header.nextSibling);
      else view.insertBefore(bar, view.firstChild);
    }
    return bar;
  }

  function loadPinnedFor(cid) {
    if (!cid || ui.pinnedLoadedFor === cid) return;
    ui.pinnedLoadedFor = cid;
    ui.pinned.clear(); ui.pinnedRows.clear();
    EXT.api(`/rest/v1/pinned_messages?conversation_id=eq.${encodeURIComponent(cid)}&select=id,message_id&order=created_at.desc&limit=50`)
      .then(rows => {
        if (ui.pinnedLoadedFor !== cid) return;
        (rows || []).forEach(r => { if (r.message_id) { ui.pinned.add(r.message_id); ui.pinnedRows.set(r.message_id, r.id); } });
        renderPinnedBar();
      })
      .catch(() => renderPinnedBar());
  }

  function renderPinnedBar() {
    const bar = ensurePinnedBar();
    if (!bar) return;
    const msgs = EXT?.state?.messages || [];
    const list = msgs.filter(m => ui.pinned.has(m.id));
    if (!list.length) { bar.classList.add('hidden'); bar.innerHTML = ''; return; }
    const top = list[list.length - 1];
    const sender = EXT.displayNameFor(top.sender_id) || '';
    const preview = (EXT.msgPreviewText ? EXT.msgPreviewText(top) : (top.content || top.body || '')) || '';
    bar.classList.remove('hidden');
    bar.innerHTML = `
      <span class="vy-pin-ic">${ICO('pin', 16)}</span>
      <div class="vy-pin-body">
        <div class="vy-pin-lbl">${esc(S('pinnedTitle'))}${list.length > 1 ? ' · ' + list.length : ''}</div>
        <div class="vy-pin-txt">${esc(sender)}: ${esc(preview)}</div>
      </div>
      <button type="button" class="vy-pin-x" aria-label="${esc(S('unpin'))}">${ICO('close', 16)}</button>`;
    bar.onclick = ev => {
      if (ev.target.closest('.vy-pin-x')) { ev.stopPropagation(); togglePin(top.id); return; }
      jumpToMessage(top.id);
    };
  }

  async function togglePin(mid) {
    const cid = EXT?.state?.convId;
    if (!cid || !mid) return;
    const on = ui.pinned.has(mid);
    try {
      if (on) {
        const rowId = ui.pinnedRows.get(mid);
        const query = rowId
          ? `?id=eq.${encodeURIComponent(rowId)}`
          : `?conversation_id=eq.${encodeURIComponent(cid)}&message_id=eq.${encodeURIComponent(mid)}`;
        await EXT.resilientWrite('pinned_messages', 'DELETE', query, null, 'return=minimal');
        ui.pinned.delete(mid); ui.pinnedRows.delete(mid);
      } else {
        const res = await EXT.api('/rest/v1/pinned_messages', {
          method: 'POST',
          headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
          body: JSON.stringify({ conversation_id: cid, message_id: mid, pinned_by: me()?.id })
        });
        ui.pinned.add(mid);
        if (Array.isArray(res) && res[0] && res[0].id) ui.pinnedRows.set(mid, res[0].id);
      }
      renderPinnedBar();
      snd(on ? 'toggle_off' : 'toggle_on');
      BR?.toast?.(on ? S('unpin') : S('pin'));
    } catch (e) {
      BR?.toast?.(e.message || S('deleteFailed'));
    }
  }

  function decorate(box) {
    const convId = EXT?.state?.convId;
    if (convId) { ui.convId = convId; loadHiddenFor(convId); loadPinnedFor(convId); }
    // Drop messages deleted for me + annotate edited / forwarded.
    box.querySelectorAll('.vy-mrow[data-mid]').forEach(row => {
      const mid = row.dataset.mid;
      if (ui.hidden.has(mid)) { row.remove(); return; }
      const m = findMsg(mid);
      if (!m) return;
      const bubble = row.querySelector('.vy-bubble');
      if (bubble && isForwarded(m) && !bubble.querySelector('.vy-mi-fwd')) {
        const tag = document.createElement('div');
        tag.className = 'vy-mi-fwd';
        tag.innerHTML = ICO('forward', 13) + '<span>' + esc(S('forwarded')) + '</span>';
        bubble.prepend(tag);
      }
      if (m.is_edited) {
        const meta = row.querySelector('.vy-msg-meta');
        const label = meta ? meta.querySelector('.vy-mi-edited') : null;
        if (meta && !label) {
          const sp = document.createElement('span');
          sp.className = 'vy-mi-edited';
          sp.textContent = ' · ' + S('edited');
          meta.append(sp);
        }
      }
    });
    bindRowInteractions(box);
    renderPinnedBar();
    applyMultiUI();
  }

  function bindRowInteractions(box) {
    box.querySelectorAll('.vy-mrow[data-mid]').forEach(row => {
      if (row.dataset.miBound) return;
      row.dataset.miBound = '1';
      const mid = row.dataset.mid;
      let timer = null, startX = 0, startY = 0, moved = false;

      // Desktop: right-click contextual menu
      row.addEventListener('contextmenu', ev => {
        ev.preventDefault();
        openMenu(mid, { x: ev.clientX, y: ev.clientY });
      });

      // Mobile: long-press (subtle haptic) — passive so scrolling is never blocked
      row.addEventListener('touchstart', ev => {
        if (ui.multi) return;
        const t = ev.touches[0];
        startX = t.clientX; startY = t.clientY; moved = false;
        timer = setTimeout(() => {
          if (moved) return;
          ui.suppressClick = true;
          haptic(14);
          openMenu(mid, { x: t.clientX, y: t.clientY });
          setTimeout(() => { ui.suppressClick = false; }, 600);
        }, 480);
      }, { passive: true });
      row.addEventListener('touchmove', ev => {
        const t = ev.touches[0];
        if (Math.abs(t.clientX - startX) > 10 || Math.abs(t.clientY - startY) > 10) {
          moved = true;
          if (timer) { clearTimeout(timer); timer = null; }
        }
      }, { passive: true });
      row.addEventListener('touchend', () => { if (timer) { clearTimeout(timer); timer = null; } }, { passive: true });
      row.addEventListener('touchcancel', () => { if (timer) { clearTimeout(timer); timer = null; } }, { passive: true });

      // Multi-select toggling
      row.addEventListener('click', ev => {
        if (ui.suppressClick) { ev.stopPropagation(); ev.preventDefault(); return; }
        if (!ui.multi) return;
        if (ev.target.closest('.vy-msg-acts,.vy-voice-card,a[href],[data-lightbox],[data-jump],[data-react-toggle]')) return;
        ev.stopPropagation();
        ev.preventDefault();
        toggleSel(mid);
      }, true);
    });

    // Reactions pills: tap toggles, long-press / right-click shows viewers.
    box.querySelectorAll('.vy-react-pill[data-react-toggle]').forEach(pill => {
      if (pill.dataset.miVBound) return;
      pill.dataset.miVBound = '1';
      const mid = pill.dataset.reactToggle;
      // Own the tap behaviour so a long-press (viewer list) never also toggles.
      pill.onclick = ev => {
        if (ui.suppressClick) { ev.preventDefault(); ev.stopPropagation(); return; }
        EXT.toggleReaction?.(mid, pill.dataset.emoji);
      };
      let t2 = null, x2 = 0, y2 = 0, mv2 = false;
      pill.addEventListener('contextmenu', ev => { ev.preventDefault(); openViewers(mid, { x: ev.clientX, y: ev.clientY }); });
      pill.addEventListener('touchstart', ev => {
        const t = ev.touches[0]; x2 = t.clientX; y2 = t.clientY; mv2 = false;
        t2 = setTimeout(() => {
          if (mv2) return;
          ui.suppressClick = true;
          haptic(10);
          openViewers(mid, { x: t.clientX, y: t.clientY });
          setTimeout(() => { ui.suppressClick = false; }, 500);
        }, 460);
      }, { passive: true });
      pill.addEventListener('touchmove', ev => {
        const t = ev.touches[0];
        if (Math.abs(t.clientX - x2) > 10 || Math.abs(t.clientY - y2) > 10) { mv2 = true; if (t2) { clearTimeout(t2); t2 = null; } }
      }, { passive: true });
      pill.addEventListener('touchend', () => { if (t2) { clearTimeout(t2); t2 = null; } }, { passive: true });
    });
  }

  /* ------------------------------------------------------------------ */
  /* Install                                                            */
  /* ------------------------------------------------------------------ */
  function hookWhenReady() {
    EXT = window.VYBORA_CHAT_UI && window.VYBORA_CHAT_UI._ext;
    if (!EXT) return setTimeout(hookWhenReady, 200);
    injectStyles();
    EXT.onWire(decorate);
    // If a conversation is already rendered, decorate it now.
    const box = $('chatMessages');
    if (box) { try { decorate(box); } catch { } }
  }

  function install(bridge) {
    if (!bridge || bridge._miInstalled) return;
    bridge._miInstalled = true;
    BR = bridge;
    hookWhenReady();
    // Clear any open floaters / multi-select when leaving the messages view.
    const baseNav = BR.navigate;
    if (typeof baseNav === 'function') {
      BR.navigate = function (...args) {
        baseNav.apply(this, args);
        if (BR.state && BR.state.page !== 'messages') {
          closeFloaters();
          if (ui.multi) exitMulti();
          const bar = $('vyMiBar');
          if (bar) bar.remove();
        }
      };
    }
  }

  function reloadHidden() {
    ui.hiddenLoadedFor = null;
    ui.pinnedLoadedFor = null;
    ui.hidden.clear();
    ui.pinned.clear();
    ui.pinnedRows.clear();
    const cid = EXT?.state?.convId;
    if (cid) loadHiddenFor(cid);
  }
  const selectedIds = () => [...ui.selected];

  window.VYBORA_MSG_INTERACTIONS = { install, openMenu, openForward, openViewers, reloadHidden, selectedIds, animateTrash };

  if (window.VYBORA_BRIDGE && window.VYBORA_CHAT_UI) install(window.VYBORA_BRIDGE);
  else document.addEventListener('DOMContentLoaded', () => { if (window.VYBORA_BRIDGE) install(window.VYBORA_BRIDGE); });
})();
