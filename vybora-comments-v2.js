/* ==========================================================================
 * VYBORA — BATCH 2: Advanced Comment Interaction & Management System
 * --------------------------------------------------------------------------
 * Additive module hooked via window.VYBORA_BRIDGE.
 * Preserves all existing comments, replies, ownership, permissions, Stage
 * actor attribution, voice comments, reactions, Crystal Mode, dark/light/auto
 * themes, and RTL/LTR.
 *
 * Features:
 *  - Clean comment UI (no permanently visible three-dot menus or empty Like buttons)
 *  - Tap-to-interact contextual action panel for main comments & nested replies
 *  - Real in-app comment editing (Supabase PATCH + ownership check + realtime sync)
 *  - Real comment deletion (in-app confirm + nested reply handling + safe scope)
 *  - Comment copy (copies exact comment text with fallback + feedback toast)
 *  - Dedicated comment reporting panel (9 categories + explanation + dedupe)
 *  - Realtime synchronization via Supabase Realtime WebSocket (public.comments)
 * ========================================================================== */
(() => {
  'use strict';
  if (window.__VYBORA_COMMENTS_V2__) return;
  window.__VYBORA_COMMENTS_V2__ = true;

  let BR = null;
  let installed = false;
  let activeSheet = null;
  let rtWs = null;
  let rtHeartbeat = null;
  let rtRef = 0;
  let rtReconnectTimer = null;
  let rtToken = '';

  const SUPABASE_URL = 'https://' + 'wruceyzbwfntqzguskgb' + '.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_ikg_nMcRJU1QgG0PwvZqnw_Tmg8aUdT';

  const $ = id => document.getElementById(id);
  const st = () => BR?.state || window.state || {};
  const uid = () => st().user?.id || st().session?.user?.id || null;
  const lang = () => String(st().lang || document.documentElement.lang || 'ar').slice(0, 2).toLowerCase();
  const isRtl = () => document.documentElement.dir === 'rtl' || lang() === 'ar';
  const esc = v => (BR && BR.safe)
    ? BR.safe(v)
    : String(v == null ? '' : v).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const toast = m => { try { (BR?.toast || window.toast)?.(m); } catch {} };
  const T = (ar, en, fr, tr) => {
    const l = lang();
    return l === 'ar' ? ar : l === 'fr' ? (fr || en) : l === 'tr' ? (tr || en) : en;
  };

  function api(path, opts) {
    if (BR && typeof BR.api === 'function') return BR.api(path, opts);
    if (typeof window.api === 'function') return window.api(path, opts);
    const token = st().session?.access_token || SUPABASE_KEY;
    const headers = { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json', ...((opts && opts.headers) || {}) };
    return fetch(SUPABASE_URL + path, { ...(opts || {}), headers }).then(async r => {
      const txt = await r.text();
      let d = null;
      try { d = txt ? JSON.parse(txt) : null; } catch { d = txt; }
      if (!r.ok) throw new Error((d && (d.message || d.msg || d.error)) || ('HTTP ' + r.status));
      return d;
    });
  }

  const REPORT_CATEGORIES = [
    { key: 'spam', ar: 'محتوى مزعج (سبام)', en: 'Spam', fr: 'Spam', tr: 'Spam' },
    { key: 'harassment', ar: 'مضايقة أو تنمّر', en: 'Harassment or bullying', fr: 'Harcèlement ou intimidation', tr: 'Taciz veya zorbalık' },
    { key: 'hate_speech', ar: 'خطاب كراهية', en: 'Hate speech', fr: 'Discours de haine', tr: 'Nefret söylemi' },
    { key: 'violence', ar: 'عنف أو تهديدات', en: 'Violence or threats', fr: 'Violence ou menaces', tr: 'Şiddet veya tehdit' },
    { key: 'inappropriate', ar: 'محتوى غير لائق', en: 'Inappropriate content', fr: 'Contenu inapproprié', tr: 'Uygunsuz içerik' },
    { key: 'impersonation', ar: 'انتحال شخصية', en: 'Impersonation', fr: 'Usurpation d’identité', tr: 'Kimliğe bürünme' },
    { key: 'false_info', ar: 'معلومات مضللة أو كاذبة', en: 'False or misleading information', fr: 'Informations fausses ou trompeuses', tr: 'Yanlış veya yanıltıcı bilgi' },
    { key: 'privacy', ar: 'انتهاك الخصوصية', en: 'Privacy violation', fr: 'Violation de la vie privée', tr: 'Gizlilik ihlali' },
    { key: 'other', ar: 'سبب آخر', en: 'Other', fr: 'Autre', tr: 'Diğer' }
  ];

  function injectCSS() {
    if ($('vyCommentsV2Css')) return;
    const style = document.createElement('style');
    style.id = 'vyCommentsV2Css';
    style.textContent = `
      /* Batch 2: Clean comment UI — hide permanently visible three-dot menus and empty Like pills */
      .comment .comment-menu {
        display: none !important;
      }
      .comment .vy-creact.vy-cm-react-trigger {
        display: inline-flex !important;
      }
      .comment .vy-creact.vy-cm-react-badge[data-has-count="0"] {
        display: none !important;
      }
      .comment-bubble {
        cursor: pointer;
        user-select: text;
        -webkit-tap-highlight-color: rgba(139, 92, 246, 0.14);
        transition: background-color 0.15s ease, transform 0.1s ease;
        position: relative;
        min-width: 0;
        overflow-wrap: anywhere;
        word-break: break-word;
      }
      .comment-bubble:active {
        transform: scale(0.99);
      }
      .comment.vy-cm-selected > .comment-bubble {
        outline: 2px solid rgba(139, 92, 246, 0.55);
      }
      .vy-cm-body {
        white-space: pre-wrap;
        word-break: break-word;
        overflow-wrap: anywhere;
        line-height: 1.55;
        margin-top: 2px;
      }
      .vy-cm-head {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 6px;
        min-width: 0;
      }
      .vy-cm-edited {
        font-size: 10.5px;
        color: var(--muted, #94a3b8);
        font-weight: 600;
      }
      .vy-cm-time {
        font-size: 10.5px;
        color: var(--muted, #94a3b8);
      }
      .vy-cm-react-badge {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 2px 7px;
        border-radius: 999px;
        background: var(--surface, rgba(255,255,255,0.08));
        border: 1px solid var(--line, rgba(168,85,247,0.28));
        font-size: 11px;
        font-weight: 700;
        color: var(--text);
        cursor: pointer;
      }
      .vy-cm-react-badge.active {
        border-color: var(--accent, #8b5cf6);
        color: var(--accent, #a78bfa);
        background: rgba(var(--accent-rgb, 139, 92, 246), 0.14);
      }
      .vy-cm-react-badge .vy-creact-ico {
        display: inline-flex;
        align-items: center;
      }

      /* Tap-to-interact bottom sheet / contextual action panel */
      .vy-cm-sheet-back {
        position: fixed;
        inset: 0;
        z-index: 2147483400;
        background: rgba(6, 3, 18, 0.58);
        backdrop-filter: blur(6px);
        -webkit-backdrop-filter: blur(6px);
        display: flex;
        align-items: flex-end;
        justify-content: center;
        padding: max(12px, env(safe-area-inset-top, 0px)) max(10px, env(safe-area-inset-right, 0px)) 0 max(10px, env(safe-area-inset-left, 0px));
        animation: vyCmFadeIn 0.16s ease;
        overscroll-behavior: contain;
      }
      .vy-cm-sheet {
        width: min(520px, 100%);
        max-height: calc(var(--vy-vvh, 100dvh) - 24px - env(safe-area-inset-top, 0px));
        overflow-y: auto;
        overflow-x: hidden;
        -webkit-overflow-scrolling: touch;
        background: var(--surface, #1b1d29);
        color: var(--text, #f2f2f8);
        border: 1px solid var(--line, rgba(168, 85, 247, 0.35));
        border-bottom: 0;
        border-radius: 22px 22px 0 0;
        padding: 10px 14px calc(16px + env(safe-area-inset-bottom, 0px));
        box-shadow: 0 -16px 48px rgba(0, 0, 0, 0.45);
        display: grid;
        gap: 8px;
        animation: vyCmSlideUp 0.2s cubic-bezier(.22, .61, .36, 1);
      }
      html.vy-crystal-mode .vy-cm-sheet {
        background: var(--surface, rgba(32, 36, 68, 0.72));
        backdrop-filter: var(--vy-glass-blur, blur(18px));
        -webkit-backdrop-filter: var(--vy-glass-blur, blur(18px));
        border-color: var(--vy-diamond-border, rgba(196, 212, 255, 0.38));
      }
      @media (min-width: 720px) {
        .vy-cm-sheet-back {
          align-items: center;
          padding-bottom: max(12px, env(safe-area-inset-bottom, 0px));
        }
        .vy-cm-sheet {
          border-bottom: 1px solid var(--line, rgba(168, 85, 247, 0.35));
          border-radius: 22px;
          padding-bottom: 16px;
        }
      }
      .vy-cm-handle {
        width: 40px;
        height: 4px;
        border-radius: 999px;
        background: var(--line, rgba(168, 85, 247, 0.35));
        margin: 0 auto 4px;
      }
      .vy-cm-preview {
        padding: 9px 12px;
        border-radius: 12px;
        background: var(--surface2, rgba(255, 255, 255, 0.06));
        border: 1px solid var(--line, rgba(168, 85, 247, 0.16));
        font-size: 12.5px;
        color: var(--muted, #b6aad6);
        max-height: 76px;
        overflow: hidden;
        text-overflow: ellipsis;
        display: -webkit-box;
        -webkit-line-clamp: 3;
        -webkit-box-orient: vertical;
        word-break: break-word;
      }
      .vy-cm-preview b {
        color: var(--text, #f6f3ff);
        font-weight: 800;
        margin-inline-end: 6px;
      }
      .vy-cm-react-row {
        display: flex;
        align-items: center;
        justify-content: space-around;
        gap: 6px;
        padding: 6px 4px;
        border-radius: 14px;
        background: var(--surface2, rgba(255, 255, 255, 0.05));
        border: 1px solid var(--line, rgba(168, 85, 247, 0.14));
      }
      .vy-cm-react-opt {
        flex: 1 1 0;
        min-width: 0;
        min-height: 42px;
        border-radius: 11px;
        border: 0;
        background: transparent;
        color: var(--text);
        display: grid;
        place-items: center;
        font-size: 20px;
        cursor: pointer;
        transition: transform 0.12s ease, background-color 0.12s ease;
      }
      .vy-cm-react-opt:hover,
      .vy-cm-react-opt.active {
        background: rgba(var(--accent-rgb, 139, 92, 246), 0.2);
        transform: scale(1.1);
      }
      .vy-cm-actions {
        display: grid;
        gap: 5px;
      }
      .vy-cm-act {
        width: 100%;
        min-height: 46px;
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 10px 14px;
        border-radius: 13px;
        border: 1px solid transparent;
        background: var(--surface2, rgba(255, 255, 255, 0.06));
        color: var(--text, #f6f3ff);
        font-size: 14px;
        font-weight: 700;
        text-align: start;
        cursor: pointer;
        transition: background-color 0.14s ease, transform 0.1s ease;
      }
      .vy-cm-act:active { transform: scale(0.985); }
      .vy-cm-act:hover { background: rgba(var(--accent-rgb, 139, 92, 246), 0.16); }
      .vy-cm-act.danger {
        color: var(--danger, #e11d48);
        background: rgba(220, 70, 96, 0.1);
        border-color: rgba(220, 70, 96, 0.2);
      }
      .vy-cm-act .vy-cm-ic {
        width: 24px;
        height: 24px;
        display: grid;
        place-items: center;
        font-size: 16px;
        flex: 0 0 24px;
      }
      .vy-cm-title-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 2px 2px 6px;
        border-bottom: 1px solid var(--line, rgba(168, 85, 247, 0.2));
      }
      .vy-cm-title-row h3 {
        margin: 0;
        font-size: 16px;
        font-weight: 900;
      }
      .vy-cm-close {
        width: 34px;
        height: 34px;
        border-radius: 10px;
        border: 1px solid var(--line, rgba(168, 85, 247, 0.25));
        background: var(--surface2, rgba(255, 255, 255, 0.06));
        color: var(--text);
        display: grid;
        place-items: center;
        font-size: 16px;
        cursor: pointer;
      }
      .vy-cm-textarea {
        width: 100%;
        min-height: 110px;
        max-height: 220px;
        padding: 12px;
        border-radius: 14px;
        border: 1px solid var(--line, rgba(168, 85, 247, 0.35));
        background: var(--surface2, rgba(255, 255, 255, 0.06));
        color: var(--text);
        font: inherit;
        font-size: 14.5px;
        line-height: 1.6;
        resize: vertical;
        outline: none;
        box-sizing: border-box;
      }
      .vy-cm-textarea:focus {
        border-color: var(--accent, #8b5cf6);
      }
      .vy-cm-btn-row {
        display: flex;
        gap: 8px;
        justify-content: flex-end;
        flex-wrap: wrap;
        margin-top: 4px;
      }
      .vy-cm-report-list {
        display: grid;
        gap: 6px;
      }
      .vy-cm-report-opt {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 10px 12px;
        border-radius: 12px;
        border: 1px solid var(--line, rgba(168, 85, 247, 0.2));
        background: var(--surface2, rgba(255, 255, 255, 0.05));
        color: var(--text);
        font-size: 13.5px;
        font-weight: 700;
        cursor: pointer;
        text-align: start;
      }
      .vy-cm-report-opt input[type="radio"] {
        accent-color: var(--accent, #8b5cf6);
        width: 17px;
        height: 17px;
        flex: 0 0 auto;
        margin: 0;
      }
      .vy-cm-report-opt.selected {
        border-color: var(--accent, #8b5cf6);
        background: rgba(var(--accent-rgb, 139, 92, 246), 0.16);
      }
      .vy-cm-note {
        font-size: 12px;
        color: var(--muted, #b6aad6);
        line-height: 1.5;
        margin: 0;
      }
      @keyframes vyCmFadeIn { from { opacity: 0 } to { opacity: 1 } }
      @keyframes vyCmSlideUp { from { transform: translateY(28px); opacity: 0.6 } to { transform: none; opacity: 1 } }
    `;
    document.head.appendChild(style);
  }

  function closeActiveSheet() {
    document.querySelectorAll('.comment.vy-cm-selected').forEach(el => el.classList.remove('vy-cm-selected'));
    if (activeSheet) {
      try { activeSheet.remove(); } catch {}
      activeSheet = null;
    }
    document.querySelectorAll('.vy-cm-sheet-back').forEach(el => el.remove());
    // Also close any open reaction picker or unified reactors list so only
    // one overlay can be active at a time.
    if (window.VYBORA_COMMENT_REACTIONS?.closePicker) {
      try { window.VYBORA_COMMENT_REACTIONS.closePicker(); } catch {}
    }
    if (window.VYBORA_REACTORS_LIST?.close) {
      try { window.VYBORA_REACTORS_LIST.close(); } catch {}
    }
  }

  function openSheet(html, row) {
    closeActiveSheet();
    // Close any other overlay (legacy modal, reactors list, reaction picker).
    if (typeof window.closeModal === 'function') {
      try { window.closeModal(); } catch {}
    }
    const back = document.createElement('div');
    back.className = 'vy-cm-sheet-back';
    back.setAttribute('data-vy-fullscreen', '1');
    back.dir = isRtl() ? 'rtl' : 'ltr';
    back.innerHTML = `<div class="vy-cm-sheet" role="dialog" aria-modal="true">${html}</div>`;
    back.addEventListener('click', e => {
      if (e.target === back) closeActiveSheet();
    });
    if (row) row.classList.add('vy-cm-selected');
    document.body.appendChild(back);
    activeSheet = back;
    return back;
  }

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && activeSheet) closeActiveSheet();
  });

  async function copyText(text) {
    const clean = String(text || '').trim();
    if (!clean) {
      toast(T('لا يوجد نص لنسخه', 'Nothing to copy', 'Rien à copier', 'Kopyalanacak metin yok'));
      return;
    }
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(clean);
      } else {
        throw new Error('fallback');
      }
    } catch {
      const ta = document.createElement('textarea');
      ta.value = clean;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); } catch {}
      ta.remove();
    }
    toast(T('تم نسخ التعليق ✓', 'Comment copied ✓', 'Commentaire copié ✓', 'Yorum kopyalandı ✓'));
  }

  function getCommentMeta(row) {
    const bodyEl = row.querySelector('.vy-cm-body');
    const rawText = row.dataset.rawText !== undefined
      ? row.dataset.rawText
      : (bodyEl ? bodyEl.textContent : '');
    const author = row.querySelector('.vy-cm-head b')?.textContent?.trim() || T('عضو', 'Member', 'Membre', 'Üye');
    const isChild = row.classList.contains('vy-child-comment');
    const childCount = isChild ? 0 : (row.querySelectorAll('.vy-replies .vy-child-comment').length || 0);
    return {
      cid: row.dataset.comment,
      ownerId: row.dataset.owner,
      rawText: String(rawText || ''),
      author,
      isChild,
      childCount
    };
  }

  function openEditDialog(row, card, postId) {
    const me = uid();
    const meta = getCommentMeta(row);
    if (!me || String(meta.ownerId) !== String(me)) {
      toast(T('لا يمكنك تعديل تعليق لا يخصك', 'You can only edit your own comments', 'Vous ne pouvez modifier que vos propres commentaires', 'Yalnızca kendi yorumlarınızı düzenleyebilirsiniz'));
      return;
    }
    const back = openSheet(`
      <div class="vy-cm-handle"></div>
      <div class="vy-cm-title-row">
        <h3>✎ ${esc(T('تعديل التعليق', 'Edit comment', 'Modifier le commentaire', 'Yorumu düzenle'))}</h3>
        <button type="button" class="vy-cm-close" data-cm-close aria-label="Close">✕</button>
      </div>
      <textarea class="vy-cm-textarea" id="vyCmEditInput" dir="auto" maxlength="2000" placeholder="${esc(T('اكتب التعليق…', 'Write your comment…', 'Écrivez votre commentaire…', 'Yorumunuzu yazın…'))}">${esc(meta.rawText)}</textarea>
      <div class="vy-cm-btn-row">
        <button type="button" class="btn secondary" data-cm-close>${esc(T('إلغاء', 'Cancel', 'Annuler', 'İptal'))}</button>
        <button type="button" class="btn" id="vyCmEditSave">${esc(T('حفظ التعديل', 'Save changes', 'Enregistrer', 'Kaydet'))}</button>
      </div>
    `, row);

    back.querySelectorAll('[data-cm-close]').forEach(b => b.onclick = closeActiveSheet);
    const input = back.querySelector('#vyCmEditInput');
    const saveBtn = back.querySelector('#vyCmEditSave');
    setTimeout(() => { try { input.focus(); input.setSelectionRange(input.value.length, input.value.length); } catch {} }, 40);

    saveBtn.onclick = async () => {
      const next = input.value.trim();
      if (!next) {
        toast(T('لا يمكن حفظ تعليق فارغ', 'Comment cannot be empty', 'Le commentaire ne peut pas être vide', 'Yorum boş olamaz'));
        return;
      }
      if (next === meta.rawText.trim()) {
        closeActiveSheet();
        return;
      }
      saveBtn.disabled = true;
      input.disabled = true;
      saveBtn.textContent = T('جارٍ الحفظ…', 'Saving…', 'Enregistrement…', 'Kaydediliyor…');
      try {
        const nowIso = new Date().toISOString();
        const url = `/rest/v1/comments?id=eq.${encodeURIComponent(meta.cid)}&user_id=eq.${encodeURIComponent(me)}`;
        try {
          await api(url, {
            method: 'PATCH',
            headers: { Prefer: 'return=representation' },
            body: JSON.stringify({ content: next, updated_at: nowIso })
          });
        } catch (err) {
          if (/updated_at|column|schema/i.test(String(err?.message || ''))) {
            await api(url, {
              method: 'PATCH',
              headers: { Prefer: 'return=representation' },
              body: JSON.stringify({ content: next })
            });
          } else {
            throw err;
          }
        }
        // Update UI immediately
        row.dataset.rawText = next;
        const bodyEl = row.querySelector('.vy-cm-body');
        if (bodyEl) bodyEl.textContent = next;
        const head = row.querySelector('.vy-cm-head');
        if (head && !head.querySelector('.vy-cm-edited')) {
          const badge = document.createElement('span');
          badge.className = 'vy-cm-edited';
          badge.textContent = T('· تم التعديل', '· Edited', '· Modifié', '· Düzenlendi');
          head.appendChild(badge);
        }
        closeActiveSheet();
        toast(T('تم تعديل التعليق ✓', 'Comment updated ✓', 'Commentaire mis à jour ✓', 'Yorum güncellendi ✓'));
      } catch (err) {
        saveBtn.disabled = false;
        input.disabled = false;
        saveBtn.textContent = T('حفظ التعديل', 'Save changes', 'Enregistrer', 'Kaydet');
        toast(T('تعذّر تعديل التعليق: ', 'Failed to edit comment: ', 'Échec de la modification : ', 'Yorum düzenlenemedi: ') + (err?.message || err));
      }
    };
  }

  function isContentOwner(card) {
    const me = uid();
    if (!me || !card) return false;
    if (String(card.dataset.owner || '') === String(me)) return true;
    const postStageId = card.dataset.stageId || '';
    if (postStageId) {
      try {
        const activeStageId = window.VYBORA_STAGE?.getActive?.()?.stageId;
        if (window.VYBORA_STAGE?.isActingAsStage?.() && activeStageId && String(activeStageId) === String(postStageId)) {
          return true;
        }
      } catch {}
    }
    return false;
  }

  function openDeleteConfirm(row, card, postId) {
    const me = uid();
    const meta = getCommentMeta(row);
    const isOwner = me && String(meta.ownerId) === String(me);
    const isPostOwner = isContentOwner(card);
    if (!isOwner && !isPostOwner) {
      toast(T('ليست لديك صلاحية حذف هذا التعليق', 'You do not have permission to delete this comment', 'Vous n’avez pas la permission de supprimer ce commentaire', 'Bu yorumu silme izniniz yok'));
      return;
    }
    const extraNote = meta.childCount > 0
      ? T(`سيتم أيضاً حذف ${meta.childCount} من الردود المرتبطة بهذا التعليق.`, `${meta.childCount} linked repl${meta.childCount === 1 ? 'y' : 'ies'} will also be removed.`, `${meta.childCount} réponse(s) liée(s) seront également supprimées.`, `Bu yoruma bağlı ${meta.childCount} yanıt da silinecek.`)
      : T('لا يمكن التراجع عن هذا الإجراء.', 'This action cannot be undone.', 'Cette action est irréversible.', 'Bu işlem geri alınamaz.');

    const back = openSheet(`
      <div class="vy-cm-handle"></div>
      <div class="vy-cm-title-row">
        <h3>${esc(T('حذف التعليق؟', 'Delete comment?', 'Supprimer le commentaire ?', 'Yorum silinsin mi?'))}</h3>
        <button type="button" class="vy-cm-close" data-cm-close aria-label="Close">✕</button>
      </div>
      <div class="vy-cm-preview"><b>${esc(meta.author)}</b>${esc(meta.rawText || T('[تعليق صوتي]', '[Voice comment]', '[Commentaire vocal]', '[Sesli yorum]'))}</div>
      <p class="vy-cm-note">${esc(extraNote)}</p>
      <div class="vy-cm-btn-row">
        <button type="button" class="btn secondary" data-cm-close>${esc(T('إلغاء', 'Cancel', 'Annuler', 'İptal'))}</button>
        <button type="button" class="btn danger" id="vyCmDelConfirm">${esc(T('حذف نهائياً', 'Delete', 'Supprimer', 'Sil'))}</button>
      </div>
    `, row);

    back.querySelectorAll('[data-cm-close]').forEach(b => b.onclick = closeActiveSheet);
    const delBtn = back.querySelector('#vyCmDelConfirm');
    delBtn.onclick = async () => {
      delBtn.disabled = true;
      delBtn.textContent = T('جارٍ الحذف…', 'Deleting…', 'Suppression…', 'Siliniyor…');
      try {
        // Delete child replies belonging ONLY to this parent comment first (handles schemas without ON DELETE CASCADE).
        if (!meta.isChild && meta.childCount > 0) {
          await api(`/rest/v1/comments?parent_id=eq.${encodeURIComponent(meta.cid)}`, {
            method: 'DELETE',
            headers: { Prefer: 'return=minimal' }
          }).catch(() => {});
        }
        const scope = isOwner ? `&user_id=eq.${encodeURIComponent(me)}` : '';
        await api(`/rest/v1/comments?id=eq.${encodeURIComponent(meta.cid)}${scope}`, {
          method: 'DELETE',
          headers: { Prefer: 'return=minimal' }
        });
        try { window.VYBORA_TRASH?.suck?.(row); } catch {}
        closeActiveSheet();
        if (typeof window.loadComments === 'function') await window.loadComments(card, postId);
        else row.remove();
        toast(T('تم حذف التعليق', 'Comment deleted', 'Commentaire supprimé', 'Yorum silindi'));
      } catch (err) {
        delBtn.disabled = false;
        delBtn.textContent = T('حذف نهائياً', 'Delete', 'Supprimer', 'Sil');
        toast(T('تعذّر حذف التعليق: ', 'Failed to delete comment: ', 'Échec de la suppression : ', 'Yorum silinemedi: ') + (err?.message || err));
      }
    };
  }

  function openReportPanel(targetType, targetId, row) {
    const me = uid();
    if (!me) {
      toast(T('يرجى تسجيل الدخول أولاً', 'Please sign in first', 'Veuillez vous connecter', 'Lütfen önce giriş yapın'));
      return;
    }
    let selected = REPORT_CATEGORIES[0].key;
    const catLabel = c => T(c.ar, c.en, c.fr, c.tr);
    const back = openSheet(`
      <div class="vy-cm-handle"></div>
      <div class="vy-cm-title-row">
        <h3>🚩 ${esc(T('الإبلاغ عن التعليق', 'Report comment', 'Signaler le commentaire', 'Yorumu bildir'))}</h3>
        <button type="button" class="vy-cm-close" data-cm-close aria-label="Close">✕</button>
      </div>
      <p class="vy-cm-note">${esc(T('اختر سبب الإبلاغ. لن يتم حذف التعليق تلقائياً وسيتم الحفاظ على خصوصية هويتك.', 'Choose a reason for reporting. The comment will not be deleted automatically and your identity stays private.', 'Choisissez un motif. Le commentaire ne sera pas supprimé automatiquement et votre identité reste confidentielle.', 'Bir bildirim nedeni seçin. Yorum otomatik olarak silinmez ve kimliğiniz gizli tutulur.'))}</p>
      <div class="vy-cm-report-list" id="vyCmReportList">
        ${REPORT_CATEGORIES.map((c, idx) => `
          <label class="vy-cm-report-opt${idx === 0 ? ' selected' : ''}">
            <input type="radio" name="vyCmReportCat" value="${esc(c.key)}" ${idx === 0 ? 'checked' : ''}>
            <span>${esc(catLabel(c))}</span>
          </label>
        `).join('')}
      </div>
      <textarea class="vy-cm-textarea" id="vyCmReportDetails" dir="auto" style="min-height:76px" maxlength="600" placeholder="${esc(T('توضيح إضافي (اختياري)…', 'Additional details (optional)…', 'Détails supplémentaires (facultatif)…', 'Ek açıklama (isteğe bağlı)…'))}"></textarea>
      <div class="vy-cm-btn-row">
        <button type="button" class="btn secondary" data-cm-close>${esc(T('إلغاء', 'Cancel', 'Annuler', 'İptal'))}</button>
        <button type="button" class="btn danger" id="vyCmReportSend">${esc(T('إرسال البلاغ', 'Submit report', 'Envoyer le signalement', 'Bildirimi gönder'))}</button>
      </div>
    `, row);

    back.querySelectorAll('[data-cm-close]').forEach(b => b.onclick = closeActiveSheet);
    back.querySelectorAll('input[name="vyCmReportCat"]').forEach(radio => {
      radio.onchange = () => {
        selected = radio.value;
        back.querySelectorAll('.vy-cm-report-opt').forEach(lbl => lbl.classList.toggle('selected', lbl.querySelector('input')?.checked));
      };
    });

    const sendBtn = back.querySelector('#vyCmReportSend');
    sendBtn.onclick = async () => {
      const cat = REPORT_CATEGORIES.find(c => c.key === selected) || REPORT_CATEGORIES[0];
      const details = (back.querySelector('#vyCmReportDetails')?.value || '').trim();
      const reasonText = details ? `${cat.en}: ${details}` : cat.en;

      sendBtn.disabled = true;
      sendBtn.textContent = T('جارٍ الإرسال…', 'Submitting…', 'Envoi…', 'Gönderiliyor…');
      try {
        // Prevent duplicate reports by the same reporter on the same target
        const existing = await api(
          `/rest/v1/reports?reporter_id=eq.${encodeURIComponent(me)}&target_type=eq.${encodeURIComponent(targetType)}&target_id=eq.${encodeURIComponent(String(targetId))}&select=id&limit=1`
        ).catch(() => []);
        if (Array.isArray(existing) && existing.length > 0) {
          closeActiveSheet();
          toast(T('لقد أبلغت عن هذا التعليق مسبقاً.', 'You have already reported this comment.', 'Vous avez déjà signalé ce commentaire.', 'Bu yorumu zaten bildirdiniz.'));
          return;
        }

        const payload = {
          reporter_id: me,
          target_type: String(targetType),
          target_id: String(targetId),
          reason: reasonText,
          category: cat.key,
          details: details || null
        };
        try {
          await api('/rest/v1/reports', {
            method: 'POST',
            headers: { Prefer: 'return=minimal' },
            body: JSON.stringify(payload)
          });
        } catch (err) {
          const msg = String(err?.message || '');
          if (/23505|duplicate|unique/i.test(msg)) {
            closeActiveSheet();
            toast(T('لقد أبلغت عن هذا التعليق مسبقاً.', 'You have already reported this comment.', 'Vous avez déjà signalé ce commentaire.', 'Bu yorumu zaten bildirdiniz.'));
            return;
          }
          if (/category|details|column|schema/i.test(msg)) {
            await api('/rest/v1/reports', {
              method: 'POST',
              headers: { Prefer: 'return=minimal' },
              body: JSON.stringify({
                reporter_id: me,
                target_type: String(targetType),
                target_id: String(targetId),
                reason: reasonText
              })
            });
          } else {
            throw err;
          }
        }
        closeActiveSheet();
        toast(T('تم إرسال البلاغ بنجاح ✓ شكراً لمساعدتك.', 'Report submitted ✓ Thank you for helping keep VYBORA safe.', 'Signalement envoyé ✓ Merci.', 'Bildirim gönderildi ✓ Teşekkürler.'));
      } catch (err) {
        sendBtn.disabled = false;
        sendBtn.textContent = T('إرسال البلاغ', 'Submit report', 'Envoyer le signalement', 'Bildirimi gönder');
        const msg = String(err?.message || '');
        if (/23505|duplicate|unique/i.test(msg)) {
          closeActiveSheet();
          toast(T('لقد أبلغت عن هذا التعليق مسبقاً.', 'You have already reported this comment.', 'Vous avez déjà signalé ce commentaire.', 'Bu yorumu zaten bildirdiniz.'));
          return;
        }
        toast(T('تعذّر إرسال البلاغ: ', 'Failed to submit report: ', 'Échec du signalement : ', 'Bildirim gönderilemedi: ') + msg);
      }
    };
  }

  function openCommentActionSheet(row, card, postId, isMine, isPostOwner) {
    const meta = getCommentMeta(row);
    const parentTargetRow = meta.isChild ? (row.closest('.comment:not(.vy-child-comment)') || row) : row;
    const parentTargetId = parentTargetRow.dataset.comment || meta.cid;
    const curReactionBtn = row.querySelector('.vy-creact');
    const curReact = curReactionBtn?.dataset?.current || '';
    const reactKeys = [
      ['like', '👍'],
      ['love', '❤️'],
      ['haha', '😂'],
      ['wow', '😮'],
      ['sad', '😢'],
      ['angry', '😡']
    ];

    const items = [];
    if (isMine) {
      items.push({ id: 'edit', ic: '✎', label: T('تعديل التعليق', 'Edit comment', 'Modifier', 'Düzenle') });
      items.push({ id: 'copy', ic: '📋', label: T('نسخ التعليق', 'Copy comment', 'Copier', 'Kopyala') });
      items.push({ id: 'reply', ic: '↩', label: T('رد', 'Reply', 'Répondre', 'Yanıtla') });
      items.push({ id: 'delete', ic: '🗑', label: T('حذف التعليق', 'Delete comment', 'Supprimer', 'Sil'), danger: true });
    } else if (isPostOwner) {
      items.push({ id: 'reply', ic: '↩', label: T('رد', 'Reply', 'Répondre', 'Yanıtla') });
      items.push({ id: 'copy', ic: '📋', label: T('نسخ التعليق', 'Copy comment', 'Copier', 'Kopyala') });
      items.push({ id: 'hide', ic: '👁', label: T('إخفاء من العرض', 'Hide', 'Masquer', 'Gizle') });
      items.push({ id: 'report', ic: '🚩', label: T('الإبلاغ عن التعليق', 'Report comment', 'Signaler', 'Bildir') });
      items.push({ id: 'delete', ic: '🗑', label: T('حذف التعليق', 'Delete comment', 'Supprimer', 'Sil'), danger: true });
    } else {
      items.push({ id: 'reply', ic: '↩', label: T('رد', 'Reply', 'Répondre', 'Yanıtla') });
      items.push({ id: 'copy', ic: '📋', label: T('نسخ التعليق', 'Copy comment', 'Copier', 'Kopyala') });
      items.push({ id: 'report', ic: '🚩', label: T('الإبلاغ عن التعليق', 'Report comment', 'Signaler', 'Bildir'), danger: true });
    }

    const back = openSheet(`
      <div class="vy-cm-handle"></div>
      <div class="vy-cm-preview"><b>${esc(meta.author)}</b>${esc(meta.rawText || T('[تعليق صوتي]', '[Voice comment]', '[Commentaire vocal]', '[Sesli yorum]'))}</div>
      <div class="vy-cm-react-row">
        ${reactKeys.map(([k, emo]) => `
          <button type="button" class="vy-cm-react-opt${curReact === k ? ' active' : ''}" data-cm-react="${k}" aria-label="${esc(k)}">
            ${window.VYBORA_REACTIONS ? window.VYBORA_REACTIONS.renderIcon(k, 'sm') : emo}
          </button>
        `).join('')}
      </div>
      <div class="vy-cm-actions">
        ${items.map(it => `
          <button type="button" class="vy-cm-act${it.danger ? ' danger' : ''}" data-cm-act="${it.id}">
            <span class="vy-cm-ic">${it.ic}</span>
            <span>${esc(it.label)}</span>
          </button>
        `).join('')}
      </div>
    `, row);

    // Quick reactions preserve reaction capability without permanently visible empty Like buttons
    back.querySelectorAll('[data-cm-react]').forEach(btn => {
      btn.onclick = () => {
        const chosen = btn.dataset.cmReact;
        closeActiveSheet();
        const reactBtn = row.querySelector('.vy-creact');
        if (reactBtn && typeof window.vyCommentReact === 'function') {
          window.vyCommentReact(reactBtn, card, postId, chosen);
        }
      };
    });

    back.querySelectorAll('[data-cm-act]').forEach(btn => {
      btn.onclick = () => {
        // Close the action panel when an action is selected.
        closeActiveSheet();
        const act = btn.dataset.cmAct;
        if (act === 'edit') {
          openEditDialog(row, card, postId);
        } else if (act === 'delete') {
          openDeleteConfirm(row, card, postId);
        } else if (act === 'copy') {
          closeActiveSheet();
          copyText(meta.rawText);
        } else if (act === 'reply') {
          closeActiveSheet();
          if (typeof window.vyReplyToComment === 'function') {
            window.vyReplyToComment(card, postId, parentTargetId, parentTargetRow);
            if (meta.isChild) {
              const inp = parentTargetRow.querySelector('.vy-inline-reply input');
              if (inp && meta.author && !inp.value.startsWith('@')) {
                inp.value = '@' + meta.author + ' ';
                try { inp.focus(); } catch {}
              }
            }
          }
        } else if (act === 'hide') {
          closeActiveSheet();
          row.remove();
        } else if (act === 'report') {
          openReportPanel('comment', meta.cid, row);
        }
      };
    });
  }

  function renderCleanCommentItem(c, isChild) {
    const p = c.profiles || {};
    const name = p.full_name || 'VYBORA member';
    const av = BR?.vyAvatar ? BR.vyAvatar(p.avatar_url, name, c.user_id) : (window.vyAvatar ? window.vyAvatar(p.avatar_url, name, c.user_id) : '');
    const link = BR?.vyProfileLink ? BR.vyProfileLink(c.user_id, `<b>${esc(name)}</b>`) : `<b>${esc(name)}</b>`;
    const badge = BR?.vyBadgeIf ? BR.vyBadgeIf(p) : '';
    const edited = c.updated_at && c.created_at && (new Date(c.updated_at).getTime() - new Date(c.created_at).getTime() > 2000);
    const content = String(c.content || '');
    const audio = c.audio_url ? `<audio controls preload="none" src="${esc(c.audio_url)}"></audio>` : '';
    const ico = window.VYBORA_REACTIONS ? window.VYBORA_REACTIONS.renderIcon('like', 'sm') : '👍';
    // Facebook-style like action: the visible label is always "Like" and no
    // emoji is displayed next to it. The reaction color changes to the VYBORA
    // theme when the current user has reacted.
    const reactLabel = 'Like';
    const timeHtml = c.created_at
      ? `<div class="vy-cm-time" data-vy-time="${esc(c.created_at)}" datetime="${esc(c.created_at)}">${esc(window.VYBORA_TIME ? window.VYBORA_TIME.format(c.created_at) : new Date(c.created_at).toLocaleString())}</div>`
      : '';

    return `
      <div class="comment${isChild ? ' vy-child-comment' : ''}" data-comment="${esc(c.id)}" data-owner="${esc(c.user_id)}" data-raw-text="${esc(content)}">
        ${av}
        <div class="comment-bubble" role="button" tabindex="0">
          <div class="vy-cm-head">
            ${link}${badge}
            ${edited ? `<span class="vy-cm-edited">${esc(T('· تم التعديل', '· Edited', '· Modifié', '· Düzenlendi'))}</span>` : ''}
          </div>
          ${content ? `<div class="vy-cm-body">${esc(content)}</div>` : ''}
          ${audio}
          ${timeHtml}
          <div class="vy-reactions-row">
            <button type="button" class="vy-like-btn vy-creact vy-cm-react-trigger" data-react-trigger="1" data-vy-like-action="1" data-cid="${esc(c.id)}" aria-haspopup="menu" aria-expanded="false" aria-label="${esc(reactLabel)}">
              <span class="vy-creact-label">${esc(reactLabel)}</span>
            </button>
            <span class="vy-creact-wrap">
              <button type="button" class="vy-creact vy-cm-react-badge" data-cid="${esc(c.id)}" data-has-count="0" aria-label="${esc(T('عرض التفاعلات', 'View reactions', 'Voir les réactions', 'Tepkileri gör'))}">
                <span class="vy-creact-ico">${ico}</span>
                <span class="vy-creact-n">0</span>
              </button>
            </span>
          </div>
          ${!isChild ? `<button type="button" class="vy-reply-btn">${esc(BR?.vyS ? BR.vyS('reply') : T('رد', 'Reply'))}</button>` : ''}
          ${!isChild ? `<span class="vy-show-replies-slot"></span>` : ''}
        </div>
      </div>`;
  }

  // Targets that are existing interactive controls inside a comment must not
  // trigger the comment action panel when pressed.
  function cmIsInteractiveTarget(target) {
    if (!target || !target.closest) return false;
    return !!target.closest('button, input, textarea, select, label, audio, video, .vy-inline-reply, .vy-reply-btn, .vy-show-replies, .vy-creact, .vy-cm-react-opt, .comment-menu, [data-profile-id], [data-open-stage], [data-cm-act], [data-cm-react]');
  }

  // Permanent document-level event delegation for ALL comments & replies (old, new,
  // dynamically loaded, scrolled, refreshed, Posts, Photos, Reels, and Stages).
  function resolveCommentRowFromTarget(target) {
    if (!target || !target.closest) return null;
    if (cmIsInteractiveTarget(target)) return null;
    const bubble = target.closest('.comment > .comment-bubble');
    if (!bubble) return null;
    return bubble.closest('.comment[data-comment]');
  }

  function openMenuForRow(row) {
    if (!row || !row.isConnected) return;
    const card = row.closest('.post, .vy-v55-sheet.post, article[data-post]');
    const postId = card?.dataset?.post || row.dataset.postId || '';
    const me = uid();
    const isMine = !!(me && String(row.dataset.owner) === String(me));
    const isPostOwner = isContentOwner(card);
    openCommentActionSheet(row, card, postId, isMine, isPostOwner);
  }

  // Persistent long-press timer state - lives for the lifetime of the session
  let globalLpState = {
    timer: null,
    firedUntil: 0,
    activeRow: null,
    startX: 0,
    startY: 0
  };

  function installDelegatedCommentHandlers() {
    if (window.__VY_CM_V2_DELEGATED__) return;
    window.__VY_CM_V2_DELEGATED__ = true;

    // Re-use the persistent global state so long-press works regardless of
    // page navigation, comment refresh, or new comment insertion.
    if (globalLpState.timer === null) {
      globalLpState.timer = null;
      globalLpState.firedUntil = 0;
      globalLpState.activeRow = null;
      globalLpState.startX = 0;
      globalLpState.startY = 0;
    }

    let lp = globalLpState;

    const cancelPress = () => {
      if (lp.timer) {
        clearTimeout(lp.timer);
        lp.timer = null;
      }
      lp.firedUntil = 0;
      lp.activeRow = null;
    };

    const startPress = (row, x, y) => {
      cancelPress();
      lp.activeRow = row;
      lp.startX = x || 0;
      lp.startY = y || 0;
      lp.timer = setTimeout(() => {
        const targetRow = lp.activeRow;
        cancelPress();
        if (targetRow && targetRow.isConnected) {
          lp.firedUntil = Date.now() + 750;
          openMenuForRow(targetRow);
        }
      }, 400);
    };

    document.addEventListener('pointerdown', e => {
      if (e.button !== undefined && e.button !== 0) return;
      const row = resolveCommentRowFromTarget(e.target);
      if (!row) return;
      startPress(row, e.clientX, e.clientY);
    }, { passive: true });

    document.addEventListener('pointermove', e => {
      if (!lp.timer) return;
      const dx = Math.abs((e.clientX || 0) - lp.startX);
      const dy = Math.abs((e.clientY || 0) - lp.startY);
      // Allow slight finger jitter (<= 10px) while immediately cancelling on scroll
      if (dx > 10 || dy > 10) cancelPress();
    }, { passive: true });

    ['pointerup', 'pointercancel', 'scroll'].forEach(ev => {
      document.addEventListener(ev, cancelPress, { passive: true, capture: ev === 'scroll' });
    });

    document.addEventListener('contextmenu', e => {
      const row = resolveCommentRowFromTarget(e.target);
      if (!row) return;
      e.preventDefault();
      e.stopPropagation();
      cancelPress();
      lp.firedUntil = Date.now() + 750;
      openMenuForRow(row);
    });

    document.addEventListener('click', e => {
      const row = resolveCommentRowFromTarget(e.target);
      if (!row) return;
      if (Date.now() < lp.firedUntil) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      // Respect active manual text selection
      const sel = window.getSelection?.();
      if (sel && sel.toString().trim().length > 0) return;
      e.stopPropagation();
      openMenuForRow(row);
    });
  }

  // Kept as a no-op helper for backwards compatibility; all comments are handled
  // permanently by installDelegatedCommentHandlers().
  function bindTapToInteract() {
    installDelegatedCommentHandlers();
  }

  async function enhancedLoadComments(card, id) {
    const list = card?.querySelector?.('.comment-list');
    if (!list) return;
    list.innerHTML = `<div class="small muted">${esc(BR?.tr ? BR.tr('loading') : T('جارٍ التحميل…', 'Loading…'))}</div>`;
    try {
      let rows = await api(`/rest/v1/comments?post_id=eq.${encodeURIComponent(id)}&select=*&order=created_at.asc&limit=150`);
      rows = Array.isArray(rows) ? rows : [];
      if (BR?.vyLoadProfileMap) rows = await BR.vyLoadProfileMap(rows);
      else if (typeof window.vyLoadProfileMap === 'function') rows = await window.vyLoadProfileMap(rows);
      if (window.VYBORA_STAGE_SOCIAL?.enrichCommentsWithStages) {
        rows = await window.VYBORA_STAGE_SOCIAL.enrichCommentsWithStages(rows).catch(() => rows);
      }

      const byParent = new Map();
      rows.filter(x => x.parent_id !== null && x.parent_id !== undefined).forEach(x => {
        const k = String(x.parent_id);
        if (!byParent.has(k)) byParent.set(k, []);
        byParent.get(k).push(x);
      });
      const roots = rows.filter(x => x.parent_id === null || x.parent_id === undefined);

      if (!roots.length) {
        list.innerHTML = `<div class="small muted">${esc(BR?.tr ? BR.tr('noComments') : T('لا توجد تعليقات بعد', 'No comments yet'))}</div>`;
        return;
      }

      list.innerHTML = roots.map(parent => {
        const children = byParent.get(String(parent.id)) || [];
        const parentHtml = renderCleanCommentItem(parent, false);
        if (!children.length) return parentHtml;
        const repliesHtml = `<div class="vy-replies hidden">${children.map(ch => renderCleanCommentItem(ch, true)).join('')}</div>`;
        const showLabel = `${BR?.vyS ? BR.vyS('showReplies') : T('عرض الردود', 'Show replies')} (${children.length})`;
        return parentHtml
          .replace('<span class="vy-show-replies-slot"></span>', `<button type="button" class="vy-show-replies">${esc(showLabel)}</button>`)
          .replace(/<\/div>\s*<\/div>\s*$/, `${repliesHtml}</div></div>`);
      }).join('');

      // Bind reply toggle, inline reply, tap-to-interact on both main comments and nested replies
      list.querySelectorAll('.comment:not(.vy-child-comment)').forEach(row => {
        const cid = row.dataset.comment;
        row.querySelector('.vy-reply-btn')?.addEventListener('click', e => {
          e.stopPropagation();
          if (typeof window.vyReplyToComment === 'function') window.vyReplyToComment(card, id, cid, row);
        });
        row.querySelector('.vy-show-replies')?.addEventListener('click', e => {
          e.stopPropagation();
          const box = row.querySelector('.vy-replies');
          if (!box) return;
          box.classList.toggle('hidden');
          const hideTxt = BR?.vyS ? BR.vyS('hideReplies') : T('إخفاء الردود', 'Hide replies');
          const showTxt = `${BR?.vyS ? BR.vyS('showReplies') : T('عرض الردود', 'Show replies')} (${box.children.length})`;
          e.currentTarget.textContent = box.classList.contains('hidden') ? showTxt : hideTxt;
        });
      });

      list.querySelectorAll('.comment').forEach(row => bindTapToInteract(row, card, id));
      window.VYBORA_TIME?.refreshAll();

      // Reaction summary badges (only shown when count > 0) -> dedicated full-screen Reactions page.
      // The permanent "تفاعل" trigger is handled by the unified picker in vybora-engagement-v69.js.
      list.querySelectorAll('.vy-cm-react-badge').forEach(b => {
        b.addEventListener('click', e => {
          e.stopPropagation();
          const cid = b.dataset.cid;
          if (window.VYBORA_COMMENT_REACTIONS_PAGE?.open && Number(b.querySelector('.vy-creact-n')?.textContent || 0) > 0) {
            window.VYBORA_COMMENT_REACTIONS_PAGE.open(cid, { commentEl: b.closest('.comment') });
          } else if (typeof window.vyCommentReact === 'function') {
            window.vyCommentReact(b, card, id);
          }
        });
      });

      const cids = [...new Set(rows.map(r => r.id))];
      if (cids.length) await syncReactionVisibility(list, cids);
    } catch (err) {
      list.innerHTML = `<div class="small muted">${esc(err?.message || err)}</div>`;
    }
  }

  async function syncReactionVisibility(list, ids) {
    if (!list || !ids?.length) return;
    if (window.VYBORA_COMMENT_REACTIONS?.sync) {
      return window.VYBORA_COMMENT_REACTIONS.sync(list, ids);
    }
    try {
      const clean = [...new Set(ids.map(v => String(v || '').trim()).filter(Boolean))];
      if (!clean.length) return;
      const rows = await api(`/rest/v1/comment_reactions?comment_id=in.(${clean.map(encodeURIComponent).join(',')})&select=comment_id,user_id,reaction_type`)
        .catch(() => api(`/rest/v1/comment_reactions?comment_id=in.(${clean.map(encodeURIComponent).join(',')})&select=comment_id,user_id`));
      const counts = new Map();
      const mine = new Map();
      const typesMap = new Map();
      const me = uid();
      (rows || []).forEach(r => {
        const k = String(r.comment_id);
        const rt = String(r.reaction_type || 'like').toLowerCase();
        counts.set(k, (counts.get(k) || 0) + 1);
        if (!typesMap.has(k)) typesMap.set(k, new Map());
        typesMap.get(k).set(rt, (typesMap.get(k).get(rt) || 0) + 1);
        if (me && String(r.user_id) === String(me)) mine.set(k, rt);
      });
      list.querySelectorAll('.vy-creact').forEach(b => {
        const cid = String(b.dataset.cid || '');
        const c = counts.get(cid) || 0;
        const rt = mine.get(cid) || '';
        const n = b.querySelector('.vy-creact-n');
        if (n) n.textContent = String(c);
        b.dataset.hasCount = c > 0 ? '1' : '0';
        b.dataset.current = rt;
        b.classList.toggle('active', !!rt);
        const icoBox = b.querySelector('.vy-creact-ico');
        if (icoBox) {
          const perType = typesMap.get(cid);
          const topTypes = perType
            ? [...perType.entries()].sort((a, z) => z[1] - a[1]).slice(0, 3).map(x => x[0])
            : [rt || 'like'];
          icoBox.innerHTML = topTypes.map(t =>
            window.VYBORA_REACTIONS ? window.VYBORA_REACTIONS.renderIcon(t, 'sm') : ({ like: '👍', love: '❤️', haha: '😂', wow: '😮', sad: '😢', angry: '😡' }[t] || '👍')
          ).join('');
        }
      });
    } catch {}
  }

  function startRealtimeComments() {
    const token = st().session?.access_token;
    if (!token) return;
    if (rtWs && rtWs.readyState <= 1 && rtToken === token) return;
    stopRealtimeComments();
    rtToken = token;
    const base = BR?.supabaseUrl || SUPABASE_URL;
    const key = BR?.supabaseKey || SUPABASE_KEY;
    const wsUrl = base.replace(/^https/i, 'wss') + '/realtime/v1/websocket?apikey=' + encodeURIComponent(key) + '&vsn=1.0.0';
    try {
      rtWs = new WebSocket(wsUrl);
    } catch { return; }

    rtWs.onopen = () => {
      try {
        rtWs.send(JSON.stringify({
          topic: 'realtime:public:comments',
          event: 'phx_join',
          payload: {
            config: {
              broadcast: { self: false },
              presence: { key: '' },
              postgres_changes: [
                { event: '*', schema: 'public', table: 'comments' },
                { event: '*', schema: 'public', table: 'comment_reactions' }
              ]
            },
            access_token: token
          },
          ref: String(++rtRef)
        }));
      } catch {}
      rtHeartbeat = setInterval(() => {
        if (rtWs && rtWs.readyState === 1) {
          try { rtWs.send(JSON.stringify({ topic: 'phoenix', event: 'heartbeat', payload: {}, ref: String(++rtRef) })); } catch {}
        }
      }, 28000);
    };

    rtWs.onmessage = ev => {
      try {
        const msg = JSON.parse(ev.data);
        if (msg.event !== 'postgres_changes') return;
        const data = msg.payload?.data;
        if (!data) return;
        if (data.table === 'comment_reactions') {
          const cid = data.record?.comment_id ?? data.old_record?.comment_id;
          if (cid == null) return;
          const el = document.querySelector(`.comment[data-comment="${CSS.escape(String(cid))}"]`);
          const list = el?.closest('.comment-list');
          if (list) {
            const cids = [...new Set([...list.querySelectorAll('.vy-creact')].map(b => b.dataset.cid).filter(Boolean))];
            if (cids.length) syncReactionVisibility(list, cids);
          }
          return;
        }
        const postId = data.record?.post_id ?? data.old_record?.post_id;
        if (postId == null) return;
        // Refresh ONLY open comment areas matching this postId
        document.querySelectorAll(`.post[data-post="${CSS.escape(String(postId))}"]`).forEach(card => {
          const area = card.querySelector('.comment-area');
          if (area && !area.classList.contains('hidden')) {
            enhancedLoadComments(card, postId);
          }
        });
      } catch {}
    };

    rtWs.onclose = () => {
      clearInterval(rtHeartbeat);
      rtHeartbeat = null;
      if (st().session?.access_token) {
        rtReconnectTimer = setTimeout(startRealtimeComments, 5000);
      }
    };
  }

  function stopRealtimeComments() {
    clearTimeout(rtReconnectTimer);
    rtReconnectTimer = null;
    clearInterval(rtHeartbeat);
    rtHeartbeat = null;
    if (rtWs) {
      try { rtWs.close(); } catch {}
      rtWs = null;
    }
  }

  function install(bridge) {
    if (installed) return;
    installed = true;
    BR = bridge || window.VYBORA_BRIDGE || null;
    injectCSS();
    installDelegatedCommentHandlers();

    // Override legacy globals cleanly while preserving all call sites
    window.loadComments = enhancedLoadComments;
    window.vyCommentMenu = openCommentActionSheet;
    window.vyReportModal = (type, id) => {
      if (type === 'comment') return openReportPanel('comment', id, null);
      return openReportPanel(type || 'content', id, null);
    };
    window.vyLoadCommentReactions = syncReactionVisibility;

    startRealtimeComments();
    window.addEventListener('vy:auth-ready', startRealtimeComments);
  }

  window.VYBORA_COMMENTS_V2 = {
    install,
    openMenu: openCommentActionSheet,
    openReport: openReportPanel,
    close: closeActiveSheet
  };

  if (window.VYBORA_BRIDGE) install(window.VYBORA_BRIDGE);
  else document.addEventListener('DOMContentLoaded', () => {
    if (window.VYBORA_BRIDGE) install(window.VYBORA_BRIDGE);
  });
})();
