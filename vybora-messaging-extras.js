/* ============================================================================
   VYBORA — MESSAGING EXTRAS  (vybora-messaging-extras.js)
   ----------------------------------------------------------------------------
   Implements the advanced messaging features that sit on top of the core chat:

     • Private notes            (vy_conversation_notes)
     • Message reminders        (vy_message_reminders)
     • Scheduled messages       (vy_scheduled_messages)
     • Saved / important msgs   (vy_saved_messages)
     • Auto drafts              (vy_message_drafts + local mirror)
     • Conversation folders     (vy_conversation_folders + _map)
     • Secret conversations     (vy_secret_conversations, PIN access-control)
     • Message translation      (non-destructive; keeps the original text)

   Everything is additive and backed by the real V3 migration. When a table is
   not reachable yet (migration not applied) each feature degrades gracefully to
   a local-only behaviour instead of showing fake data.
   ============================================================================ */
(function () {
  'use strict';

  const LS_DRAFT = 'vybora_drafts_v1';
  const LS_PIN = 'vybora_secret_pin_v1';
  const LS_UNLOCK = 'vybora_secret_unlocked_v1';
  const LS_TRANS_TARGET = 'vybora_translate_target';

  /* ------------------------------------------------------------------ */
  /* Text (en / ar / fr / tr)                                           */
  /* ------------------------------------------------------------------ */
  const TEXT = {
    en: {
      saveMsg: 'Save message', unsaveMsg: 'Remove from saved', savedToast: 'Saved to important',
      unsavedToast: 'Removed from saved', remindMe: 'Remind me', translate: 'Translate',
      translating: 'Translating…', translateFail: 'Translation unavailable', original: 'Original',
      note: 'Private note', noteTitle: 'Private note', notePh: 'Write a note only you can see…',
      noteSaved: 'Note saved', savedTitle: 'Saved messages', savedEmpty: 'No saved messages yet.',
      remindersTitle: 'Message reminders', remindersEmpty: 'No reminders set.',
      scheduleTitle: 'Schedule message', schedulePh: 'Message to send later…', scheduleAt: 'Send at',
      scheduled: 'Message scheduled', scheduledTitle: 'Scheduled messages', scheduledEmpty: 'No scheduled messages.',
      cancel: 'Cancel', save: 'Save', delete: 'Delete', close: 'Close',
      in15: 'In 15 minutes', in1h: 'In 1 hour', in3h: 'In 3 hours', tomorrow: 'Tomorrow morning',
      custom: 'Custom…', sendNow: 'Send now',
      foldersTitle: 'Conversation folders', folderNew: 'New folder', folderName: 'Folder name',
      folderPh: 'e.g. Family, Work…', folderEmpty: 'No folders yet. Create one to organise chats.',
      allChats: 'All', addToFolder: 'Add conversations', assign: 'Save', folderSaved: 'Folder saved',
      folderDeleteConfirm: 'Delete this folder?', noConvs: 'No conversations yet.',
      secretTitle: 'Secret conversations', secretDesc: 'Access-control lock only — messages are not end-to-end encrypted.',
      setupPin: 'Set a PIN', changePin: 'Change PIN', unlock: 'Unlock', lockNow: 'Lock now',
      enterPin: 'Enter your PIN', pinSet: 'PIN saved', pinWrong: 'Wrong PIN', pinLen: 'PIN must be 4–8 digits',
      markSecret: 'Mark as secret', unmarkSecret: 'Remove secret', secretEmpty: 'No secret conversations.',
      lockBadge: 'Secret', draftsTitle: 'Drafts', draftSaved: 'Draft saved', draftCleared: 'Draft discarded',
      noteLabel: 'Note', noteEmpty: 'No note yet.', scheduledBadge: 'Scheduled',
      error: 'Something went wrong'
    },
    ar: {
      saveMsg: 'حفظ الرسالة', unsaveMsg: 'إزالة من المحفوظات', savedToast: 'تم الحفظ في المهمة',
      unsavedToast: 'تمت الإزالة من المحفوظات', remindMe: 'ذكّرني', translate: 'ترجمة',
      translating: 'جارٍ الترجمة…', translateFail: 'الترجمة غير متاحة', original: 'الأصل',
      note: 'ملاحظة خاصة', noteTitle: 'ملاحظة خاصة', notePh: 'اكتب ملاحظة تراها أنت فقط…',
      noteSaved: 'تم حفظ الملاحظة', savedTitle: 'الرسائل المحفوظة', savedEmpty: 'لا توجد رسائل محفوظة بعد.',
      remindersTitle: 'تذكيرات الرسائل', remindersEmpty: 'لا توجد تذكيرات.',
      scheduleTitle: 'جدولة رسالة', schedulePh: 'رسالة تُرسل لاحقاً…', scheduleAt: 'وقت الإرسال',
      scheduled: 'تمت جدولة الرسالة', scheduledTitle: 'الرسائل المجدولة', scheduledEmpty: 'لا توجد رسائل مجدولة.',
      cancel: 'إلغاء', save: 'حفظ', delete: 'حذف', close: 'إغلاق',
      in15: 'خلال 15 دقيقة', in1h: 'خلال ساعة', in3h: 'خلال 3 ساعات', tomorrow: 'صباح الغد',
      custom: 'مخصص…', sendNow: 'إرسال الآن',
      foldersTitle: 'مجلدات المحادثات', folderNew: 'مجلد جديد', folderName: 'اسم المجلد',
      folderPh: 'مثال: العائلة، العمل…', folderEmpty: 'لا توجد مجلدات بعد. أنشئ مجلداً لتنظيم محادثاتك.',
      allChats: 'الكل', addToFolder: 'إضافة محادثات', assign: 'حفظ', folderSaved: 'تم حفظ المجلد',
      folderDeleteConfirm: 'حذف هذا المجلد؟', noConvs: 'لا توجد محادثات بعد.',
      secretTitle: 'المحادثات السرية', secretDesc: 'قفل للوصول فقط — الرسائل غير مشفّرة طرفاً لطرف.',
      setupPin: 'تعيين رمز', changePin: 'تغيير الرمز', unlock: 'فتح', lockNow: 'قفل الآن',
      enterPin: 'أدخل رمزك', pinSet: 'تم حفظ الرمز', pinWrong: 'رمز خاطئ', pinLen: 'يجب أن يكون الرمز 4–8 أرقام',
      markSecret: 'تعيين كسرية', unmarkSecret: 'إزالة السرية', secretEmpty: 'لا توجد محادثات سرية.',
      lockBadge: 'سرية', draftsTitle: 'المسودات', draftSaved: 'تم حفظ المسودة', draftCleared: 'تم تجاهل المسودة',
      noteLabel: 'ملاحظة', noteEmpty: 'لا توجد ملاحظة.', scheduledBadge: 'مجدولة',
      error: 'حدث خطأ ما'
    },
    fr: {
      saveMsg: 'Enregistrer le message', unsaveMsg: 'Retirer des enregistrés', savedToast: 'Ajouté aux importants',
      unsavedToast: 'Retiré des enregistrés', remindMe: 'Me rappeler', translate: 'Traduire',
      translating: 'Traduction…', translateFail: 'Traduction indisponible', original: 'Original',
      note: 'Note privée', noteTitle: 'Note privée', notePh: 'Écrivez une note visible par vous seul…',
      noteSaved: 'Note enregistrée', savedTitle: 'Messages enregistrés', savedEmpty: 'Aucun message enregistré.',
      remindersTitle: 'Rappels de messages', remindersEmpty: 'Aucun rappel.',
      scheduleTitle: 'Programmer le message', schedulePh: 'Message à envoyer plus tard…', scheduleAt: 'Envoyer à',
      scheduled: 'Message programmé', scheduledTitle: 'Messages programmés', scheduledEmpty: 'Aucun message programmé.',
      cancel: 'Annuler', save: 'Enregistrer', delete: 'Supprimer', close: 'Fermer',
      in15: 'Dans 15 minutes', in1h: 'Dans 1 heure', in3h: 'Dans 3 heures', tomorrow: 'Demain matin',
      custom: 'Personnalisé…', sendNow: 'Envoyer maintenant',
      foldersTitle: 'Dossiers de discussions', folderNew: 'Nouveau dossier', folderName: 'Nom du dossier',
      folderPh: 'ex. Famille, Travail…', folderEmpty: 'Aucun dossier. Créez-en un pour organiser.',
      allChats: 'Tout', addToFolder: 'Ajouter des discussions', assign: 'Enregistrer', folderSaved: 'Dossier enregistré',
      folderDeleteConfirm: 'Supprimer ce dossier ?', noConvs: 'Aucune discussion.',
      secretTitle: 'Discussions secrètes', secretDesc: 'Verrouillage d’accès uniquement — pas de chiffrement de bout en bout.',
      setupPin: 'Définir un code', changePin: 'Changer le code', unlock: 'Déverrouiller', lockNow: 'Verrouiller',
      enterPin: 'Entrez votre code', pinSet: 'Code enregistré', pinWrong: 'Code incorrect', pinLen: 'Le code doit comporter 4 à 8 chiffres',
      markSecret: 'Marquer comme secret', unmarkSecret: 'Retirer le secret', secretEmpty: 'Aucune discussion secrète.',
      lockBadge: 'Secret', draftsTitle: 'Brouillons', draftSaved: 'Brouillon enregistré', draftCleared: 'Brouillon supprimé',
      noteLabel: 'Note', noteEmpty: 'Aucune note.', scheduledBadge: 'Programmé',
      error: 'Une erreur est survenue'
    },
    tr: {
      saveMsg: 'Mesajı kaydet', unsaveMsg: 'Kayıtlardan çıkar', savedToast: 'Önemlilere kaydedildi',
      unsavedToast: 'Kayıtlardan çıkarıldı', remindMe: 'Hatırlat', translate: 'Çevir',
      translating: 'Çeviriliyor…', translateFail: 'Çeviri kullanılamıyor', original: 'Özgün',
      note: 'Özel not', noteTitle: 'Özel not', notePh: 'Sadece sizin görebileceğiniz bir not yazın…',
      noteSaved: 'Not kaydedildi', savedTitle: 'Kayıtlı mesajlar', savedEmpty: 'Henüz kayıtlı mesaj yok.',
      remindersTitle: 'Mesaj hatırlatıcıları', remindersEmpty: 'Hatırlatıcı yok.',
      scheduleTitle: 'Mesajı planla', schedulePh: 'Sonra gönderilecek mesaj…', scheduleAt: 'Gönderim saati',
      scheduled: 'Mesaj planlandı', scheduledTitle: 'Planlanan mesajlar', scheduledEmpty: 'Planlanan mesaj yok.',
      cancel: 'İptal', save: 'Kaydet', delete: 'Sil', close: 'Kapat',
      in15: '15 dakika içinde', in1h: '1 saat içinde', in3h: '3 saat içinde', tomorrow: 'Yarın sabah',
      custom: 'Özel…', sendNow: 'Şimdi gönder',
      foldersTitle: 'Sohbet klasörleri', folderNew: 'Yeni klasör', folderName: 'Klasör adı',
      folderPh: 'örn. Aile, İş…', folderEmpty: 'Klasör yok. Sohbetleri düzenlemek için oluşturun.',
      allChats: 'Tümü', addToFolder: 'Sohbet ekle', assign: 'Kaydet', folderSaved: 'Klasör kaydedildi',
      folderDeleteConfirm: 'Bu klasör silinsin mi?', noConvs: 'Sohbet yok.',
      secretTitle: 'Gizli sohbetler', secretDesc: 'Yalnızca erişim kilidi — mesajlar uçtan uca şifreli değil.',
      setupPin: 'PIN belirle', changePin: 'PIN değiştir', unlock: 'Aç', lockNow: 'Şimdi kilitle',
      enterPin: 'PIN girin', pinSet: 'PIN kaydedildi', pinWrong: 'Yanlış PIN', pinLen: 'PIN 4–8 haneli olmalı',
      markSecret: 'Gizli olarak işaretle', unmarkSecret: 'Gizliliği kaldır', secretEmpty: 'Gizli sohbet yok.',
      lockBadge: 'Gizli', draftsTitle: 'Taslaklar', draftSaved: 'Taslak kaydedildi', draftCleared: 'Taslak silindi',
      noteLabel: 'Not', noteEmpty: 'Not yok.', scheduledBadge: 'Planlandı',
      error: 'Bir şeyler ters gitti'
    }
  };

  let BR = null;
  const EXT = () => (window.VYBORA_CHAT_UI && window.VYBORA_CHAT_UI._ext) || null;
  const curLang = () => {
    const r = String((BR && BR.state && BR.state.lang) || document.documentElement.lang || 'en').toLowerCase().split(/[-_]/)[0];
    return ['ar', 'en', 'fr', 'tr'].includes(r) ? r : 'en';
  };
  const T = k => { const l = curLang(); return (TEXT[l] && TEXT[l][k]) || TEXT.en[k] || k; };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const me = () => (BR && BR.state && BR.state.user) || (EXT() && EXT().me && EXT().me()) || null;
  const ICO = (n, s = 18) => (window.VYBORA_ICONS && window.VYBORA_ICONS.ico ? window.VYBORA_ICONS.ico(n, s) : '');
  const toast = m => { try { BR && BR.toast && BR.toast(m); } catch { } };
  const modal = h => { try { BR && BR.modal && BR.modal(h); } catch { } };
  const closeModal = () => { try { BR && BR.closeModal && BR.closeModal(); } catch { } };
  const api = (p, o) => (EXT() ? EXT().api(p, o) : BR.api(p, o));
  const write = (table, method, query, payload, prefer = 'return=minimal') =>
    (EXT() && EXT().resilientWrite)
      ? EXT().resilientWrite(table, method, query, payload, prefer)
      : api(`/rest/v1/${table}${query}`, { method, headers: { Prefer: prefer }, body: JSON.stringify(payload) });
  const uuid = () => (typeof crypto !== 'undefined' && crypto.randomUUID) ? crypto.randomUUID() : (Date.now().toString(36) + Math.random().toString(36).slice(2, 10));
  const convId = () => (EXT() && EXT().state && EXT().state.convId) || null;
  const nowMs = () => Date.now();

  /* ------------------------------------------------------------------ */
  /* Styles                                                             */
  /* ------------------------------------------------------------------ */
  function injectStyles() {
    if (document.getElementById('vyExtrasStyles')) return;
    const st = document.createElement('style');
    st.id = 'vyExtrasStyles';
    st.textContent = `
      .vy-x-list{display:grid;gap:8px;max-height:min(58vh,520px);overflow:auto;overscroll-behavior:contain}
      .vy-x-card{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:13px;background:var(--surface2);border:1px solid var(--line)}
      .vy-x-card .vy-x-ic{width:36px;height:36px;border-radius:11px;background:rgba(var(--accent-rgb),.12);color:var(--accent);display:grid;place-items:center;flex:0 0 auto}
      .vy-x-meta{flex:1;min-width:0}
      .vy-x-meta b{display:block;font-size:13px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .vy-x-meta small{display:block;font-size:11px;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .vy-x-empty{padding:16px;text-align:center;color:var(--muted);font-size:12.5px}
      .vy-x-input,.vy-x-select{width:100%;padding:10px 12px;border-radius:11px;border:1px solid var(--line);background:var(--surface);color:var(--text);font-size:13px;outline:none}
      .vy-x-input:focus,.vy-x-select:focus{border-color:var(--accent)}
      .vy-x-actions{display:flex;gap:8px;justify-content:flex-end;margin-top:12px;flex-wrap:wrap}
      .vy-x-btn{padding:9px 15px;border-radius:12px;font-size:13px;font-weight:700;border:1px solid var(--line);background:var(--surface);color:var(--text)}
      .vy-x-btn.primary{background:var(--accent);color:#fff;border-color:transparent}
      .vy-x-btn.danger{color:#e5484d}
      .vy-x-fchips{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0;max-height:40vh;overflow:auto}
      .vy-x-fchip{display:flex;align-items:center;gap:7px;padding:7px 11px;border-radius:999px;border:1px solid var(--line);background:var(--surface);color:var(--text);font-size:12px;font-weight:600;cursor:pointer}
      .vy-x-fchip.on{background:rgba(var(--accent-rgb),.14);border-color:var(--accent);color:var(--accent)}
      .vy-x-fchip .avatar{width:22px;height:22px;font-size:10px}
      .vy-x-rows{display:grid;gap:6px;border:1px solid var(--line);border-radius:14px;overflow:hidden}
      .vy-x-row{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:11px 13px;border-bottom:1px solid var(--line)}
      .vy-x-row:last-child{border-bottom:0}
      .vy-x-row label{font-size:13px;font-weight:700}
      .vy-x-row input[type=radio]{accent-color:var(--accent);width:18px;height:18px}

      /* Folder bar */
      .vy-folders{display:flex;gap:6px;overflow-x:auto;padding:0 0 10px;scrollbar-width:none}
      .vy-folders::-webkit-scrollbar{display:none}
      .vy-folder-chip{flex:0 0 auto;display:inline-flex;align-items:center;gap:6px;padding:6px 12px;border-radius:999px;border:1px solid var(--line);background:var(--surface2);color:var(--muted);font-size:12px;font-weight:700;cursor:pointer}
      .vy-folder-chip.active{background:var(--accent);color:#fff;border-color:transparent}
      .vy-folder-chip.add{color:var(--accent);border-style:dashed}

      /* Secret lock badge + blurred previews */
      .vy-chat-item.vy-secret .vy-ci-last,.vy-chat-item.vy-secret .vy-ci-sub{filter:blur(4px);user-select:none}
      .vy-secret-badge{display:inline-flex;align-items:center;gap:3px;font-size:10px;font-weight:800;color:var(--accent);background:rgba(var(--accent-rgb),.14);padding:1px 7px;border-radius:999px;margin-inline-start:6px}
      .vy-secret-badge svg{width:11px;height:11px}

      /* Translation under bubble */
      .vy-trans{margin-top:6px;padding-top:6px;border-top:1px dashed var(--line);font-size:.92em;opacity:.92}
      .vy-trans-label{display:flex;align-items:center;gap:5px;font-size:10.5px;font-weight:800;color:var(--accent);text-transform:uppercase;letter-spacing:.04em;margin-bottom:2px}
      .vy-trans-label svg{width:12px;height:12px}
      .vy-draft-badge{display:inline-flex;align-items:center;gap:4px;font-size:10.5px;font-weight:800;color:#e2a23b}
    `;
    document.head.appendChild(st);
  }

  /* ------------------------------------------------------------------ */
  /* 1. Message-menu extensions (§9)                                    */
  /* ------------------------------------------------------------------ */
  function msgText(m) { if (!m) return ''; return String(m.body || m.content || (m.metadata && m.metadata.text) || ''); }
  function findMsg(mid) { const s = EXT() && EXT().state; if (!s) return null; return (s.messages || []).find(x => String(x.id) === String(mid)) || null; }
  function displayName(uid) {
    const e = EXT();
    if (e && e.nicknameFor) { try { return e.nicknameFor(uid) || 'VYBORA User'; } catch { } }
    const p = e && e.state && e.state.profiles && e.state.profiles.get(uid);
    return (p && p.full_name) || 'VYBORA User';
  }

  /* Saved set, loaded per conversation */
  const savedSet = new Set();
  async function loadSaved() {
    const cid = convId(), uid = me()?.id;
    savedSet.clear();
    if (!cid || !uid) return;
    try {
      const rows = await api(`/rest/v1/vy_saved_messages?user_id=eq.${encodeURIComponent(uid)}&conversation_id=eq.${encodeURIComponent(cid)}&select=message_id`);
      (rows || []).forEach(r => r && r.message_id && savedSet.add(String(r.message_id)));
    } catch { }
  }

  function menuItems(mid) {
    const m = findMsg(mid);
    if (!m) return [];
    const hasText = !!msgText(m);
    const items = [];
    items.push({ act: 'vyxSave', icon: ICO('bookmark', 18), label: savedSet.has(String(mid)) ? T('unsaveMsg') : T('saveMsg') });
    items.push({ act: 'vyxRemind', icon: ICO('clock', 18), label: T('remindMe') });
    if (hasText) items.push({ act: 'vyxTranslate', icon: ICO('translate', 18), label: T('translate') });
    items.push({ act: 'vyxNote', icon: ICO('note', 18), label: T('note') });
    return items;
  }

  function handleAct(act, mid, pt) {
    switch (act) {
      case 'vyxSave': return toggleSave(mid);
      case 'vyxRemind': return openRemindDialog(mid);
      case 'vyxTranslate': return translateMessage(mid);
      case 'vyxNote': return openNoteDialog();
      default: return false;
    }
  }

  async function toggleSave(mid) {
    const cid = convId(), uid = me()?.id;
    if (!cid || !uid) return true;
    const key = String(mid);
    const isSaved = savedSet.has(key);
    try {
      if (isSaved) {
        await api(`/rest/v1/vy_saved_messages?user_id=eq.${encodeURIComponent(uid)}&message_id=eq.${encodeURIComponent(mid)}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
        savedSet.delete(key);
        toast(T('unsavedToast'));
      } else {
        await write('vy_saved_messages', 'POST', '', { user_id: uid, message_id: mid, conversation_id: cid }, 'return=minimal');
        savedSet.add(key);
        toast(T('savedToast'));
      }
    } catch { toast(T('error')); }
    return true;
  }

  /* ------------------------------------------------------------------ */
  /* 2. Reminders                                                       */
  /* ------------------------------------------------------------------ */
  function openRemindDialog(mid) {
    const m = findMsg(mid);
    const snippet = m ? msgText(m).slice(0, 60) : '';
    const opts = [
      ['15m', T('in15'), 15 * 60e3],
      ['1h', T('in1h'), 3600e3],
      ['3h', T('in3h'), 3 * 3600e3],
      ['tom', T('tomorrow'), tomorrowMorning() - nowMs()],
      ['custom', T('custom'), 0]
    ];
    modal(`<div class="modal-head"><h3>${ICO('clock')} ${esc(T('remindMe'))}</h3><button class="iconbtn" aria-label="close" onclick="closeModal()">${ICO('close')}</button></div>
      <div class="vy-x-rows">${opts.map(([v, l]) => `<div class="vy-x-row"><label for="vyXRem_${v}">${esc(l)}</label><input type="radio" id="vyXRem_${v}" name="vyXRem" value="${v}" ${v === '1h' ? 'checked' : ''}></div>`).join('')}</div>
      <div id="vyXRemCustom" style="display:none;margin-top:10px"><input type="datetime-local" class="vy-x-input" id="vyXRemAt"></div>
      <div class="modal-actions"><button class="btn secondary" onclick="closeModal()">${esc(T('cancel'))}</button><button class="btn" id="vyXRemGo">${esc(T('save'))}</button></div>`);
    const custom = document.getElementById('vyXRemCustom');
    document.querySelectorAll('input[name="vyXRem"]').forEach(r => r.onchange = () => { custom.style.display = r.value === 'custom' ? '' : 'none'; });
    document.getElementById('vyXRemGo').onclick = async () => {
      const sel = document.querySelector('input[name="vyXRem"]:checked');
      let at = 0;
      if (!sel) return;
      if (sel.value === 'custom') {
        const v = document.getElementById('vyXRemAt').value;
        if (!v) return;
        at = new Date(v).getTime();
      } else {
        const found = opts.find(o => o[0] === sel.value);
        at = nowMs() + (found ? found[2] : 3600e3);
      }
      const cid = convId(), uid = me()?.id;
      try {
        await write('vy_message_reminders', 'POST', '', { user_id: uid, conversation_id: cid, message_id: mid, remind_at: new Date(at).toISOString(), note: snippet }, 'return=minimal');
        toast(T('save'));
      } catch (e) {
        const msg = String(e?.message||e||'');
        if (/403|permission|PGRST301/i.test(msg)) toast((curLang()==='ar'?'?? ???? ??????? ????? ????????. ???? ??? SQL ????? ????????.':'Folders table needs migration/permissions (run V3 SQL).'));
        else toast(T('error'));
      }
      closeModal();
    };
  }

  function tomorrowMorning() { const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(9, 0, 0, 0); return d.getTime(); }

  async function dispatchReminders() {
    const uid = me()?.id; if (!uid) return;
    try {
      const rows = await api(`/rest/v1/vy_message_reminders?user_id=eq.${encodeURIComponent(uid)}&done=eq.false&remind_at=lte.${encodeURIComponent(new Date().toISOString())}&select=id,note`);
      for (const r of (rows || [])) {
        toast((r.note ? r.note + ' — ' : '') + T('remindMe'));
        try { window.VYBORA_SOUNDS?.play?.('crystal_notif'); } catch { }
        await api(`/rest/v1/vy_message_reminders?id=eq.${encodeURIComponent(r.id)}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ done: true }) }).catch(() => { });
      }
    } catch { }
  }

  /* ------------------------------------------------------------------ */
  /* 3. Scheduled messages                                              */
  /* ------------------------------------------------------------------ */
  function openScheduleDialog(prefill) {
    const cid = convId();
    if (!cid) { toast(T('error')); return; }
    const val = prefill != null ? prefill : (document.getElementById('chatInput')?.value || '');
    modal(`<div class="modal-head"><h3>${ICO('calendar')} ${esc(T('scheduleTitle'))}</h3><button class="iconbtn" aria-label="close" onclick="closeModal()">${ICO('close')}</button></div>
      <textarea class="vy-x-input" id="vyXSchedBody" rows="3" placeholder="${esc(T('schedulePh'))}">${esc(val)}</textarea>
      <div class="field" style="margin-top:10px"><label>${esc(T('scheduleAt'))}</label><input type="datetime-local" class="vy-x-input" id="vyXSchedAt"></div>
      <div class="modal-actions"><button class="btn secondary" onclick="closeModal()">${esc(T('cancel'))}</button><button class="btn" id="vyXSchedGo">${esc(T('save'))}</button></div>`);
    const dt = document.getElementById('vyXSchedAt');
    const d = new Date(nowMs() + 3600e3);
    dt.value = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    document.getElementById('vyXSchedGo').onclick = async () => {
      const body = document.getElementById('vyXSchedBody').value.trim();
      const when = document.getElementById('vyXSchedAt').value;
      if (!body || !when) return;
      try {
        await api('/rest/v1/rpc/vybora_schedule_message', {
          method: 'POST',
          body: JSON.stringify({
            p_conversation_id: cid,
            p_payload: { body, content: body, message_type: 'text' },
            p_send_at: new Date(when).toISOString()
          })
        });
        toast(T('scheduled'));
        const inp = document.getElementById('chatInput'); if (inp) { inp.value = ''; inp.dispatchEvent(new Event('input')); }
        clearDraftLocal(cid);
      } catch { toast(T('error')); }
      closeModal();
    };
  }

  let dispatchScheduledBusy = false;
  async function dispatchScheduled() {
    const uid = me()?.id; if (!uid || dispatchScheduledBusy) return;
    dispatchScheduledBusy = true;
    /* vybora_dispatch_due_scheduled_messages is service_role-only by design,
       so it cannot be called from the browser. Dispatch our own due messages
       using the real schema: sender_id / payload / send_at / status. */
    try {
      const rows = await api(`/rest/v1/vy_scheduled_messages?sender_id=eq.${encodeURIComponent(uid)}&status=eq.pending&send_at=lte.${encodeURIComponent(new Date().toISOString())}&select=id,conversation_id,payload,send_at,status`);
      for (const r of (rows || [])) {
        try {
          const payload = (r.payload && typeof r.payload === 'object') ? r.payload : {};
          const body = String(payload.body ?? payload.content ?? '');
          const messageType = String(payload.message_type || 'text');
          await write('messages', 'POST', '', {
            conversation_id: r.conversation_id, sender_id: uid, body,
            message_type: messageType, metadata: { ...(payload.metadata || {}), scheduled: true }
          }, 'return=minimal');
          await api(`/rest/v1/vy_scheduled_messages?id=eq.${encodeURIComponent(r.id)}`, {
            method: 'PATCH', headers: { Prefer: 'return=minimal' },
            body: JSON.stringify({ status: 'sent', sent_at: new Date().toISOString() })
          }).catch(() => { });
          const e = EXT();
          if (e && e.state && String(e.state.convId) === String(r.conversation_id) && e.loadMessages) e.loadMessages(true);
        } catch { }
      }
    } catch { }
    finally { dispatchScheduledBusy = false; }
  }

  /* ------------------------------------------------------------------ */
  /* 4. Saved messages viewer                                           */
  /* ------------------------------------------------------------------ */
  async function openSaved() {
    const uid = me()?.id; if (!uid) return;
    modal(`<div class="modal-head"><h3>${ICO('bookmark')} ${esc(T('savedTitle'))}</h3><button class="iconbtn" aria-label="close" onclick="closeModal()">${ICO('close')}</button></div>
      <div class="vy-x-list" id="vyXSaved"><div class="vy-x-empty">…</div></div>`);
    const box = document.getElementById('vyXSaved');
    try {
      const rows = await api(`/rest/v1/vy_saved_messages?user_id=eq.${encodeURIComponent(uid)}&select=message_id,conversation_id,created_at&order=created_at.desc&limit=100`);
      if (!rows || !rows.length) { box.innerHTML = `<div class="vy-x-empty">${esc(T('savedEmpty'))}</div>`; return; }
      const ids = rows.map(r => r.message_id).filter(Boolean);
      let msgs = [];
      if (ids.length) { try { msgs = await api(`/rest/v1/messages?id=in.(${ids.map(encodeURIComponent).join(',')})&select=id,body,content,sender_id,message_type,created_at`); } catch { } }
      const mmap = new Map((msgs || []).map(m => [String(m.id), m]));
      box.innerHTML = rows.map(r => {
        const m = mmap.get(String(r.message_id)) || {};
        const text = msgText(m) || '—';
        return `<div class="vy-x-card"><span class="vy-x-ic">${ICO('bookmark', 17)}</span>
          <div class="vy-x-meta"><b>${esc(text.slice(0, 120))}</b><small>${esc(displayName(m.sender_id))}</small></div></div>`;
      }).join('');
    } catch { box.innerHTML = `<div class="vy-x-empty">${esc(T('savedEmpty'))}</div>`; }
  }

  /* ------------------------------------------------------------------ */
  /* 5. Private notes                                                   */
  /* ------------------------------------------------------------------ */
  function openNoteDialog() {
    const cid = convId(); if (!cid) { toast(T('error')); return; }
    modal(`<div class="modal-head"><h3>${ICO('note')} ${esc(T('noteTitle'))}</h3><button class="iconbtn" aria-label="close" onclick="closeModal()">${ICO('close')}</button></div>
      <textarea class="vy-x-input" id="vyXNoteBody" rows="5" placeholder="${esc(T('notePh'))}">${esc(currentNote || '')}</textarea>
      <div class="modal-actions"><button class="btn secondary" onclick="closeModal()">${esc(T('cancel'))}</button><button class="btn" id="vyXNoteSave">${esc(T('save'))}</button></div>`);
    document.getElementById('vyXNoteSave').onclick = async () => {
      const body = document.getElementById('vyXNoteBody').value;
      const uid = me()?.id;
      try {
        await write('vy_conversation_notes', 'POST', '?on_conflict=user_id,conversation_id', { user_id: uid, conversation_id: cid, body }, 'resolution=merge-duplicates,return=minimal');
        currentNote = body;
        toast(T('noteSaved'));
      } catch { toast(T('error')); }
      closeModal();
    };
  }
  let currentNote = '';
  async function loadNote() {
    const cid = convId(), uid = me()?.id;
    currentNote = '';
    if (!cid || !uid) return;
    try {
      const rows = await api(`/rest/v1/vy_conversation_notes?user_id=eq.${encodeURIComponent(uid)}&conversation_id=eq.${encodeURIComponent(cid)}&select=body`);
      currentNote = (rows && rows[0] && rows[0].body) || '';
    } catch { }
  }

  /* ------------------------------------------------------------------ */
  /* 6. Auto drafts                                                     */
  /* ------------------------------------------------------------------ */
  function readDrafts() { try { return JSON.parse(localStorage.getItem(LS_DRAFT) || '{}') || {}; } catch { return {}; } }
  function writeDrafts(o) { try { localStorage.setItem(LS_DRAFT, JSON.stringify(o)); } catch { } }
  function setDraftLocal(cid, text) { const d = readDrafts(); if (text) d[cid] = { text, at: nowMs() }; else delete d[cid]; writeDrafts(d); }
  function getDraftLocal(cid) { const d = readDrafts(); return (d[cid] && d[cid].text) || ''; }
  function clearDraftLocal(cid) { const d = readDrafts(); delete d[cid]; writeDrafts(d); }

  let draftTimer = null;
  function bindDraftInput() {
    const inp = document.getElementById('chatInput');
    if (!inp || inp._vyxDraftBound) return;
    inp._vyxDraftBound = true;
    inp.addEventListener('input', () => {
      const cid = convId(); if (!cid) return;
      clearTimeout(draftTimer);
      draftTimer = setTimeout(() => {
        const text = inp.value.trim();
        setDraftLocal(cid, text);
        const uid = me()?.id;
        if (uid) {
          write('vy_message_drafts', 'POST', '?on_conflict=user_id,conversation_id', { user_id: uid, conversation_id: cid, body: inp.value }, 'resolution=merge-duplicates,return=minimal').catch(() => { });
        }
      }, 700);
    });
  }
  function restoreDraft() {
    const cid = convId(); if (!cid) return;
    const inp = document.getElementById('chatInput');
    if (!inp || inp.value.trim()) return;
    const text = getDraftLocal(cid);
    if (text) { inp.value = text; inp.dispatchEvent(new Event('input')); }
  }

  /* ------------------------------------------------------------------ */
  /* 7. Conversation folders                                            */
  /* ------------------------------------------------------------------ */
  let folders = [];          // [{id,name}]
  let folderMap = new Map(); // convId -> folderId
  let activeFolder = 'all';

  let foldersUnavailable = false;
  async function loadFolders() {
    const uid = me()?.id; if (!uid) return;
    if (foldersUnavailable) { folders = []; folderMap = new Map(); return; }
    try {
      const rows = await api(`/rest/v1/vy_conversation_folders?user_id=eq.${encodeURIComponent(uid)}&select=id,name&order=created_at.asc`);
      folders = rows || [];
    } catch (e) { folders = []; if (String(e?.message||e).match(/403|404|permission|relation|does not exist|PGRST/i)) foldersUnavailable = true; }
    try {
      const map = await api(`/rest/v1/vy_conversation_folder_map?user_id=eq.${encodeURIComponent(uid)}&select=conversation_id,folder_id`);
      folderMap = new Map((map || []).map(r => [String(r.conversation_id), String(r.folder_id)]));
    } catch (e) { folderMap = new Map(); if (String(e?.message||e).match(/403|404|permission|relation|does not exist|PGRST/i)) foldersUnavailable = true; }
  }

  function ensureFolderBar() {
    const list = document.getElementById('chatList');
    if (!list || !list.parentNode) return;
    if (foldersUnavailable && !folders.length) { document.getElementById('vyFoldersBar')?.remove(); return; }
    if (document.getElementById('vyFoldersBar')) { renderFolderBar(); return; }
    const bar = document.createElement('div');
    bar.id = 'vyFoldersBar';
    bar.className = 'vy-folders';
    list.parentNode.insertBefore(bar, list);
    renderFolderBar();
  }

  function renderFolderBar() {
    const bar = document.getElementById('vyFoldersBar');
    if (!bar) return;
    const hasUnified = !!document.getElementById('vyUmFilterBar');
    const chips = hasUnified
      ? []
      : [`<button type="button" class="vy-folder-chip ${activeFolder === 'all' ? 'active' : ''}" data-vyf="all">${ICO('folder', 13)}<span>${esc(T('allChats'))}</span></button>`];
    folders.forEach(f => chips.push(`<button type="button" class="vy-folder-chip ${activeFolder === String(f.id) ? 'active' : ''}" data-vyf="${esc(f.id)}"><span>${esc(f.name)}</span></button>`));
    chips.push(`<button type="button" class="vy-folder-chip add" data-vyf="__manage">${ICO('plus', 13)}<span>${esc(T('folderNew'))}</span></button>`);
    bar.innerHTML = chips.join('');
    bar.querySelectorAll('[data-vyf]').forEach(b => b.onclick = () => {
      const v = b.dataset.vyf;
      if (v === '__manage') { openFoldersManager(); return; }
      activeFolder = v;
      renderFolderBar();
      applyFolderFilter();
    });
  }

  function applyFolderFilter() {
    const list = document.getElementById('chatList');
    if (!list) return;
    list.querySelectorAll('.vy-chat-item').forEach(row => {
      const cid = row.dataset.cid;
      const show = activeFolder === 'all' || String(folderMap.get(String(cid))) === String(activeFolder);
      row.style.display = show ? '' : 'none';
    });
  }

  async function openFoldersManager() {
    injectStyles();
    modal(`<div class="modal-head"><h3>${ICO('folder')} ${esc(T('foldersTitle'))}</h3><button class="iconbtn" aria-label="close" onclick="closeModal()">${ICO('close')}</button></div>
      <div class="vy-x-list" id="vyXFolderList"><div class="vy-x-empty">…</div></div>
      <div class="vy-x-actions" style="justify-content:flex-start;margin-top:12px">
        <button class="vy-x-btn primary" id="vyXFolderNew">${ICO('plus', 15)} ${esc(T('folderNew'))}</button>
      </div>`);
    renderFoldersList();
    document.getElementById('vyXFolderNew').onclick = () => editFolder(null);
  }

  function renderFoldersList() {
    const box = document.getElementById('vyXFolderList');
    if (!box) return;
    if (!folders.length) { box.innerHTML = `<div class="vy-x-empty">${esc(T('folderEmpty'))}</div>`; return; }
    box.innerHTML = folders.map(f => `<div class="vy-x-card"><span class="vy-x-ic">${ICO('folder', 17)}</span>
      <div class="vy-x-meta"><b>${esc(f.name)}</b></div>
      <button class="vy-x-btn" data-fadd="${esc(f.id)}">${esc(T('addToFolder'))}</button>
      <button class="vy-x-btn danger" data-fdel="${esc(f.id)}" aria-label="${esc(T('delete'))}">${ICO('trash', 15)}</button></div>`).join('');
    box.querySelectorAll('[data-fadd]').forEach(b => b.onclick = () => assignToFolder(b.dataset.fadd));
    box.querySelectorAll('[data-fdel]').forEach(b => b.onclick = async () => {
      const uid = me()?.id;
      try { await api(`/rest/v1/vy_conversation_folders?id=eq.${encodeURIComponent(b.dataset.fdel)}&user_id=eq.${encodeURIComponent(uid)}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } }); } catch { }
      await loadFolders(); renderFoldersList(); renderFolderBar();
    });
  }

  function editFolder(folder) {
    modal(`<div class="modal-head"><h3>${ICO('folder')} ${esc(T('folderNew'))}</h3><button class="iconbtn" aria-label="close" onclick="closeModal()">${ICO('close')}</button></div>
      <div class="field"><label>${esc(T('folderName'))}</label><input class="vy-x-input" id="vyXFName" value="${esc(folder ? folder.name : '')}" placeholder="${esc(T('folderPh'))}"></div>
      <div class="modal-actions"><button class="btn secondary" onclick="closeModal()">${esc(T('cancel'))}</button><button class="btn" id="vyXFSave">${esc(T('save'))}</button></div>`);
    document.getElementById('vyXFSave').onclick = async () => {
      const name = document.getElementById('vyXFName').value.trim(); if (!name) return;
      const uid = me()?.id;
      try {
        if (folder) await write('vy_conversation_folders', 'PATCH', `?id=eq.${encodeURIComponent(folder.id)}&user_id=eq.${encodeURIComponent(uid)}`, { name }, 'return=minimal');
        else await write('vy_conversation_folders', 'POST', '', { user_id: uid, name }, 'return=minimal');
        await loadFolders();
        closeModal();
        openFoldersManager();
        renderFolderBar();
        toast(T('folderSaved'));
      } catch { toast(T('error')); }
    };
  }

  async function assignToFolder(folderId) {
    const uid = me()?.id;
    const list = document.getElementById('chatList');
    const all = (EXT() && EXT().state && EXT().state.chats) || [];
    if (!all.length) { toast(T('noConvs')); return; }
    const rowsHtml = all.map(c => {
      const cid = c.id;
      const on = String(folderMap.get(String(cid))) === String(folderId);
      return `<button type="button" class="vy-x-fchip ${on ? 'on' : ''}" data-cid="${esc(cid)}">${ICO('check', 13)}<span>${esc(c.title || 'Chat')}</span></button>`;
    }).join('');
    modal(`<div class="modal-head"><h3>${ICO('folder')} ${esc(T('addToFolder'))}</h3><button class="iconbtn" aria-label="close" onclick="closeModal()">${ICO('close')}</button></div>
      <div class="vy-x-fchips" id="vyXFAssign">${rowsHtml}</div>
      <div class="modal-actions"><button class="btn secondary" onclick="closeModal()">${esc(T('cancel'))}</button><button class="btn" id="vyXFAssignSave">${esc(T('assign'))}</button></div>`);
    const chosen = new Set();
    all.forEach(c => { if (String(folderMap.get(String(c.id))) === String(folderId)) chosen.add(String(c.id)); });
    document.getElementById('vyXFAssign').querySelectorAll('[data-cid]').forEach(b => b.onclick = () => {
      const cid = b.dataset.cid;
      if (chosen.has(cid)) { chosen.delete(cid); b.classList.remove('on'); } else { chosen.add(cid); b.classList.add('on'); }
    });
    document.getElementById('vyXFAssignSave').onclick = async () => {
      try {
        for (const c of all) {
          const cid = String(c.id);
          const was = String(folderMap.get(cid)) === String(folderId);
          const will = chosen.has(cid);
          if (will && !was) await write('vy_conversation_folder_map', 'POST', '', { user_id: uid, conversation_id: cid, folder_id: folderId }, 'return=minimal');
          else if (!will && was) await api(`/rest/v1/vy_conversation_folder_map?user_id=eq.${encodeURIComponent(uid)}&conversation_id=eq.${encodeURIComponent(cid)}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
        }
        await loadFolders();
        closeModal();
        renderFolderBar();
        applyFolderFilter();
        toast(T('folderSaved'));
      } catch { toast(T('error')); }
    };
  }

  /* ------------------------------------------------------------------ */
  /* 8. Secret conversations (access-control lock only)                 */
  /* ------------------------------------------------------------------ */
  let secretIds = new Set();
  let unlocked = new Set();
  function readPin() { try { return localStorage.getItem(LS_PIN) || ''; } catch { return ''; } }
  function writePin(p) { try { localStorage.setItem(LS_PIN, p); } catch { } }
  async function hash(pin) {
    try {
      const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('vybora:' + pin));
      return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
    } catch { return 'plain:' + pin; }
  }
  function readUnlocked() { try { return JSON.parse(sessionStorage.getItem(LS_UNLOCK) || '[]') || []; } catch { return []; } }
  function writeUnlocked(a) { try { sessionStorage.setItem(LS_UNLOCK, JSON.stringify(a)); } catch { } }

  async function loadSecret() {
    const uid = me()?.id; secretIds = new Set();
    if (!uid) return;
    try {
      const rows = await api(`/rest/v1/vy_secret_conversations?user_id=eq.${encodeURIComponent(uid)}&select=conversation_id`);
      (rows || []).forEach(r => r && r.conversation_id && secretIds.add(String(r.conversation_id)));
    } catch { }
    unlocked = new Set(readUnlocked().map(String));
    decorateSecretRows();
  }

  function decorateSecretRows() {
    const list = document.getElementById('chatList');
    if (!list) return;
    list.querySelectorAll('.vy-chat-item').forEach(row => {
      const cid = String(row.dataset.cid);
      row.classList.toggle('vy-secret', secretIds.has(cid));
      const has = row.querySelector('.vy-secret-badge');
      if (secretIds.has(cid) && !has) {
        const nameEl = row.querySelector('.vy-ch-name, .vy-ci-name') || row;
        const b = document.createElement('span');
        b.className = 'vy-secret-badge';
        b.innerHTML = `${ICO('lock', 11)}<span>${esc(T('lockBadge'))}</span>`;
        nameEl.appendChild(b);
      } else if (!secretIds.has(cid) && has) {
        has.remove();
      }
    });
  }

  async function toggleSecretConv(cid) {
    const uid = me()?.id; if (!uid || !cid) return;
    if (!readPin()) { await setupPin(); if (!readPin()) return; }
    const has = secretIds.has(String(cid));
    try {
      if (has) {
        await api(`/rest/v1/vy_secret_conversations?user_id=eq.${encodeURIComponent(uid)}&conversation_id=eq.${encodeURIComponent(cid)}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
        secretIds.delete(String(cid));
        toast(T('unmarkSecret'));
      } else {
        await write('vy_secret_conversations', 'POST', '', { user_id: uid, conversation_id: cid }, 'return=minimal');
        secretIds.add(String(cid));
        toast(T('markSecret'));
      }
      decorateSecretRows();
      await loadSecret();
    } catch { toast(T('error')); }
  }

  function setupPin() {
    modal(`<div class="modal-head"><h3>${ICO('shield')} ${esc(T('setupPin'))}</h3><button class="iconbtn" aria-label="close" onclick="closeModal()">${ICO('close')}</button></div>
      <div class="field"><label>${esc(T('enterPin'))}</label><input class="vy-x-input" id="vyXPin" type="password" inputmode="numeric" maxlength="8" autocomplete="new-password"></div>
      <div class="modal-actions"><button class="btn secondary" onclick="closeModal()">${esc(T('cancel'))}</button><button class="btn" id="vyXPinSave">${esc(T('save'))}</button></div>`);
    document.getElementById('vyXPinSave').onclick = async () => {
      const p = document.getElementById('vyXPin').value.trim();
      if (!/^\d{4,8}$/.test(p)) { toast(T('pinLen')); return; }
      writePin(await hash(p));
      toast(T('pinSet'));
      closeModal();
      renderFolderBar();
    };
  }

  function promptUnlock(cid, onOk) {
    modal(`<div class="modal-head"><h3>${ICO('lock')} ${esc(T('enterPin'))}</h3><button class="iconbtn" aria-label="close" onclick="closeModal()">${ICO('close')}</button></div>
      <div class="field"><input class="vy-x-input" id="vyXPinTry" type="password" inputmode="numeric" maxlength="8" autocomplete="off"></div>
      <div class="modal-actions"><button class="btn secondary" onclick="closeModal()">${esc(T('cancel'))}</button><button class="btn" id="vyXPinGo">${esc(T('unlock'))}</button></div>`);
    const go = async () => {
      const p = document.getElementById('vyXPinTry').value.trim();
      if (await hash(p) === readPin()) {
        unlocked.add(String(cid));
        writeUnlocked(Array.from(unlocked));
        closeModal();
        onOk && onOk();
      } else { toast(T('pinWrong')); }
    };
    document.getElementById('vyXPinGo').onclick = go;
    document.getElementById('vyXPinTry').addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
  }

  function guardSecretClick(ev) {
    const row = ev.target.closest && ev.target.closest('.vy-chat-item');
    if (!row) return;
    const cid = String(row.dataset.cid);
    if (!secretIds.has(cid)) return;
    if (unlocked.has(cid)) return;
    ev.preventDefault();
    ev.stopPropagation();
    promptUnlock(cid, () => { row.click(); });
  }

  /* ------------------------------------------------------------------ */
  /* 9. Translation (non-destructive)                                   */
  /* ------------------------------------------------------------------ */
  const TRANS_TARGET = { ar: 'en', en: 'ar', fr: 'en', tr: 'en' };
  async function translateMessage(mid) {
    const m = findMsg(mid);
    if (!m) return true;
    const text = msgText(m).trim();
    if (!text) return true;
    const target = TRANS_TARGET[curLang()] || 'en';
    const row = document.querySelector(`.vy-mrow[data-mid="${CSS.escape(String(mid))}"]`);
    const bubble = row ? (row.querySelector('.vy-bubble') || row) : null;
    if (bubble && !bubble.querySelector('.vy-trans')) {
      const box = document.createElement('div');
      box.className = 'vy-trans';
      box.innerHTML = `<div class="vy-trans-label">${ICO('translate', 12)}<span>${esc(T('translating'))}</span></div><div class="vy-trans-body"></div>`;
      bubble.appendChild(box);
      try {
        const res = await fetch('/api/ai', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ message: `Translate the following text into ${target}. Reply with only the translation, no notes:\n\n${text}`, language: target })
        });
        const data = await res.json().catch(() => ({}));
        const out = String(data.reply || data.message || '').trim();
        box.querySelector('.vy-trans-label span').textContent = target.toUpperCase();
        box.querySelector('.vy-trans-body').textContent = out || T('translateFail');
      } catch {
        box.querySelector('.vy-trans-label span').textContent = T('translateFail');
      }
    }
    return true;
  }

  /* ------------------------------------------------------------------ */
  /* 10. Composer schedule button                                       */
  /* ------------------------------------------------------------------ */
  function ensureComposerExtras() {
    const send = document.getElementById('sendMessage');
    if (!send || document.getElementById('vyxScheduleBtn')) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'vyxScheduleBtn';
    btn.className = 'vy-in-icon';
    btn.title = T('scheduleTitle');
    btn.setAttribute('aria-label', T('scheduleTitle'));
    btn.innerHTML = ICO('calendar', 19);
    btn.onclick = () => openScheduleDialog();
    const mic = document.getElementById('vyMicBtn');
    if (mic && mic.parentNode) mic.parentNode.insertBefore(btn, mic);
    else send.parentNode.insertBefore(btn, send);
  }

  /* ------------------------------------------------------------------ */
  /* 11. Details-pane rows hook                                         */
  /* ------------------------------------------------------------------ */
  function hookDetails() {
    /* Add extras rows into the open details pane's Personalization section. */
    const pane = document.getElementById('vyChatDetailsPane');
    if (!pane) return;
    const personal = pane.querySelectorAll('.vy-det-sec')[1];
    if (!personal || personal.querySelector('[data-vyx]')) return;
    const mk = (id, icon, label, desc) => `<button type="button" class="vy-det-row" data-vyx="${id}">
      <span class="vy-det-ic">${ICO(icon)}</span>
      <span class="vy-det-txt"><b>${esc(label)}</b><small>${esc(desc)}</small></span>
      <span class="vy-det-chev">${ICO('chevron-right', 18)}</span></button>`;
    personal.insertAdjacentHTML('beforeend',
      mk('note', 'note', T('noteTitle'), T('note')) +
      mk('saved', 'bookmark', T('savedTitle'), T('savedTitle')) +
      mk('scheduled', 'calendar', T('scheduledTitle'), T('scheduledTitle')) +
      mk('secret', 'shield', T('secretTitle'), T('secretDesc'))
    );
    personal.querySelectorAll('[data-vyx]').forEach(b => b.onclick = () => {
      const k = b.dataset.vyx;
      if (k === 'note') return openNoteDialog();
      if (k === 'saved') return openSaved();
      if (k === 'scheduled') return openScheduledList();
      if (k === 'secret') return toggleSecretConv(convId());
    });
  }

  async function openScheduledList() {
    const uid = me()?.id; if (!uid) return;
    modal(`<div class="modal-head"><h3>${ICO('calendar')} ${esc(T('scheduledTitle'))}</h3><button class="iconbtn" aria-label="close" onclick="closeModal()">${ICO('close')}</button></div>
      <div class="vy-x-list" id="vyXSchedList"><div class="vy-x-empty">…</div></div>`);
    const box = document.getElementById('vyXSchedList');
    try {
      const rows = await api(`/rest/v1/vy_scheduled_messages?sender_id=eq.${encodeURIComponent(uid)}&status=eq.pending&select=id,payload,send_at&order=send_at.asc`);
      if (!rows || !rows.length) { box.innerHTML = `<div class="vy-x-empty">${esc(T('scheduledEmpty'))}</div>`; return; }
      box.innerHTML = rows.map(r => {
        const payload = (r.payload && typeof r.payload === 'object') ? r.payload : {};
        const body = String(payload.body ?? payload.content ?? '');
        return `<div class="vy-x-card"><span class="vy-x-ic">${ICO('calendar', 17)}</span>
          <div class="vy-x-meta"><b>${esc(body.slice(0, 90))}</b><small>${esc(new Date(r.send_at).toLocaleString())}</small></div>
          <button class="vy-x-btn danger" data-sdel="${esc(r.id)}">${ICO('trash', 15)}</button></div>`;
      }).join('');
      box.querySelectorAll('[data-sdel]').forEach(b => b.onclick = async () => {
        try { await api(`/rest/v1/vy_scheduled_messages?id=eq.${encodeURIComponent(b.dataset.sdel)}&sender_id=eq.${encodeURIComponent(uid)}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } }); } catch { }
        openScheduledList();
      });
    } catch { box.innerHTML = `<div class="vy-x-empty">${esc(T('scheduledEmpty'))}</div>`; }
  }

  function openSecretManager() {
    injectStyles();
    modal(`<div class="modal-head"><h3>${ICO('shield')} ${esc(T('secretTitle'))}</h3><button class="iconbtn" aria-label="close" onclick="closeModal()">${ICO('close')}</button></div>
      <p style="font-size:12px;color:var(--muted);margin:2px 0 10px">${esc(T('secretDesc'))}</p>
      <div class="vy-x-list" id="vyXSecretList"><div class="vy-x-empty">…</div></div>
      <div class="vy-x-actions" style="justify-content:flex-start;margin-top:12px">
        <button class="vy-x-btn" id="vyXSecretPin">${esc(readPin() ? T('changePin') : T('setupPin'))}</button>
        <button class="vy-x-btn" id="vyXSecretLock">${esc(T('lockNow'))}</button>
      </div>`);
    renderSecretList();
    document.getElementById('vyXSecretPin').onclick = () => setupPin();
    document.getElementById('vyXSecretLock').onclick = () => { unlocked.clear(); writeUnlocked([]); toast(T('lockNow')); };
  }

  function renderSecretList() {
    const box = document.getElementById('vyXSecretList');
    if (!box) return;
    const all = (EXT() && EXT().state && EXT().state.chats) || [];
    if (!all.length) { box.innerHTML = `<div class="vy-x-empty">${esc(T('noConvs'))}</div>`; return; }
    box.innerHTML = all.map(c => {
      const cid = String(c.id), on = secretIds.has(cid);
      return `<div class="vy-x-card"><span class="vy-x-ic">${ICO(on ? 'lock' : 'shield', 17)}</span>
        <div class="vy-x-meta"><b>${esc(c.title || 'Chat')}</b></div>
        <button class="vy-x-btn ${on ? 'danger' : 'primary'}" data-stog="${esc(cid)}">${esc(on ? T('unmarkSecret') : T('markSecret'))}</button></div>`;
    }).join('');
    box.querySelectorAll('[data-stog]').forEach(b => b.onclick = async () => { await toggleSecretConv(b.dataset.stog); renderSecretList(); });
  }

  /* ------------------------------------------------------------------ */
  /* Observe chat list for folders / secret decoration                  */
  /* ------------------------------------------------------------------ */
  function observeList() {
    if (window._vyxListObserver) return;
    const target = document.getElementById('chatList');
    if (!target) return;
    window._vyxListObserver = new MutationObserver(() => {
      ensureFolderBar();
      decorateSecretRows();
      applyFolderFilter();
    });
    window._vyxListObserver.observe(target, { childList: true, subtree: false });
  }

  function observeDetails() {
    if (window._vyxDetObserver) return;
    const view = document.getElementById('chatView');
    if (!view) return;
    window._vyxDetObserver = new MutationObserver(() => { try { hookDetails(); } catch { } });
    window._vyxDetObserver.observe(view, { childList: true, subtree: true });
    try { hookDetails(); } catch { }
  }

  function onChatOpen() {
    loadSaved();
    loadNote();
    restoreDraft();
    bindDraftInput();
    ensureComposerExtras();
  }

  /* ------------------------------------------------------------------ */
  /* Install                                                            */
  /* ------------------------------------------------------------------ */
  function install(bridge) {
    if (!bridge || bridge._msgExtrasInstalled) return;
    bridge._msgExtrasInstalled = true;
    BR = bridge;
    injectStyles();

    const boot = () => {
      try { ensureFolderBar(); } catch { }
      try { observeList(); } catch { }
      try { observeDetails(); } catch { }
      try { loadFolders().then(() => { renderFolderBar(); applyFolderFilter(); }); } catch { }
      try { loadSecret(); } catch { }
      try { ensureComposerExtras(); } catch { }
      try { bindDraftInput(); } catch { }
    };

    boot();
    /* Re-run the pieces that depend on chat-core render passes. */
    if (EXT() && EXT().onWire) {
      EXT().onWire(() => { ensureComposerExtras(); observeList(); bindDraftInput(); });
    }
    setInterval(boot, 2000);

    /* Hooks that run whenever a conversation is opened. */
    const origOpen = bridge.openChat;
    if (typeof origOpen === 'function' && !window._vyxOpenWrapped) {
      window._vyxOpenWrapped = true;
      bridge.openChat = async function (...a) {
        const r = await origOpen.apply(this, a);
        setTimeout(onChatOpen, 60);
        return r;
      };
    }
    document.addEventListener('click', () => { setTimeout(onChatOpen, 40); }, true);

    /* Secret-conversation click guard. */
    document.addEventListener('click', guardSecretClick, true);

    /* Dispatchers — single guarded poller across reloads / re-installs. */
    if (!window.__VYX_SCHED_POLL__) {
      window.__VYX_SCHED_POLL__ = true;
      dispatchScheduled().catch(() => { });
      dispatchReminders().catch(() => { });
      setInterval(() => { dispatchScheduled().catch(() => { }); dispatchReminders().catch(() => { }); }, 60000);
    }

    /* Repaint folders/secret when preferences such as language change. */
    document.addEventListener('vybora:msgprefs', () => { try { renderFolderBar(); decorateSecretRows(); } catch { } });
  }

  window.VYBORA_MSG_EXTRAS = {
    install,
    /* §9 message-menu integration surface (consumed by vybora-message-interactions.js) */
    menuItems,
    handleAct,
    /* Standalone surfaces */
    openSaved, openNoteDialog, openScheduledList, openFoldersManager, openScheduleDialog,
    openSecretManager,
    toggleSecretConv, isSecret: cid => secretIds.has(String(cid)),
    count: () => ({ folders: folders.length, secret: secretIds.size, saved: savedSet.size })
  };

  if (window.VYBORA_BRIDGE) install(window.VYBORA_BRIDGE);
  else document.addEventListener('DOMContentLoaded', () => { if (window.VYBORA_BRIDGE) install(window.VYBORA_BRIDGE); });
})();
