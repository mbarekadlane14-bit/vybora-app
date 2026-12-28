/* VYBORA STAGE — PART 2 (Core)
 * Independent professional identity system (Stages) built on top of the
 * existing personal account. Additive module: no existing features removed.
 */
(() => {
  'use strict';

  const STAGE_TYPES = ['STAGE', 'CREATOR', 'BRAND', 'GROUP'];
  const ROLE_RANK = { owner: 5, administrator: 4, editor: 3, moderator: 2, analyst: 1 };
  const LS_KEY = 'vybora_active_identity_v1';

  let BR = null;
  let state = {
    myStages: [],
    active: { type: 'personal', stageId: null },
    viewingStageId: null,
    viewingStage: null,
    followerStatus: null,
    members: [],
    followers: [],
    loading: false,
    profileTab: 'all',
    stageMetrics: null,
    stageSettingsSection: 'general',
    wizard: { step: 1, data: defaultWizard() }
  };

  function defaultWizard() {
    return {
      stage_type: 'STAGE',
      name: '',
      handle: '',
      category: '',
      description: '',
      bio: '',
      country: '',
      contact_info: '',
      avatar_url: '',
      cover_url: '',
      theme_color: '#7257e8',
      theme_mode: 'cinematic',
      visibility: 'public',
      allow_follow: 'public',
      allow_comments: 'public',
      allow_mentions: 'public',
      allow_messages: 'followers',
      default_post_visibility: 'public'
    };
  }

  // Some early Stage labels were saved with broken Arabic bytes. Keep the UI
  // correct by falling back to trusted Arabic text keyed by the English label.
  const AR_FALLBACK = {
    "A clear one-line description": "وصف واضح من سطر واحد",
    "A flexible professional presence": "حضور احترافي مرن",
    "Activate": "تفعيل",
    "Active": "نشط",
    "Add": "إضافة",
    "Add team member": "إضافة عضو للفريق",
    "Administrator": "مدير",
    "Analyst": "محلل",
    "Anyone": "أي شخص",
    "Approval required (next phases)": "يتطلب موافقة (المراحل القادمة)",
    "Back": "رجوع",
    "Bio": "نبذة",
    "Blocked": "محظور",
    "By clicking \"Create Stage\", an independent stage linked to your current account will be created.": "بالضغط على «إنشاء منصة» سيتم إنشاء منصة مستقلة مرتبطة بحسابك الحالي.",
    "Cancel": "إلغاء",
    "Cannot access this stage": "لا يمكن الوصول إلى هذه المنصة",
    "Category": "الفئة",
    "Choose a stage type": "اختر نوع المنصة",
    "Choose the stage type that fits you. You can create more stages later.": "اختر نوع المنصة المناسب لك. يمكنك إنشاء منصات أخرى لاحقًا.",
    "Choose whether to use your personal account or one of your stages. You will not be logged out.": "اختر استخدام حسابك الشخصي أو إحدى منصاتك. لن يتم تسجيل خروجك.",
    "Close": "إغلاق",
    "Comments": "التعليقات",
    "Contact info (optional)": "معلومات التواصل (اختياري)",
    "Copy link": "نسخ الرابط",
    "Country": "الدولة",
    "Country / location": "الدولة / الموقع",
    "Cover image": "صورة الغلاف",
    "Cover upload failed: ": "فشل رفع الغلاف: ",
    "Create a New Stage": "إنشاء منصة جديدة",
    "Create a professional stage linked to your personal account without creating a new account. Own multiple stages and manage them from one place.": "أنشئ منصة احترافية مرتبطة بحسابك الشخصي دون إنشاء حساب جديد. املك عدة منصات وأدرها من مكان واحد.",
    "Create an independent professional identity": "أنشئ هوية احترافية مستقلة",
    "Create Stage": "إنشاء المنصة",
    "Create VYBORA STAGE": "إنشاء VYBORA STAGE",
    "Creating...": "جارٍ الإنشاء...",
    "Current": "الحالي",
    "Current identity": "الهوية الحالية",
    "Default post visibility": "خصوصية المنشور الافتراضية",
    "Deleted": "محذوفة",
    "Deletion pending": "بانتظار الحذف",
    "Description": "الوصف",
    "Edit": "تعديل",
    "Edit stage": "تعديل المنصة",
    "Editor": "محرر",
    "Enter user UUID for now (safe initial version). Name search can be added next.": "أدخل معرف المستخدم UUID حاليًا (نسخة أولية آمنة). يمكن إضافة البحث بالاسم لاحقًا.",
    "Everyone": "الجميع",
    "Example: Adlane Studio": "مثال: Adlane Studio",
    "Follow": "متابعة",
    "Follow request sent": "تم إرسال طلب المتابعة",
    "Followed": "تمت المتابعة",
    "Follower removed": "تمت إزالة المتابع",
    "Followers": "المتابعون",
    "For a community, team, or project": "للمجتمع أو الفريق أو المشروع",
    "For businesses and brands": "للشركات والعلامات التجارية",
    "For communities and teams": "للمجتمعات والفرق",
    "For creators": "للمبدعين",
    "For creators and content makers": "للمبدعين وصنّاع المحتوى",
    "Full bio": "النبذة الكاملة",
    "General professional presence": "حضور احترافي عام",
    "Handle must be at least 3 characters": "يجب أن يكون المعرف 3 أحرف على الأقل",
    "Hide temporarily while keeping data": "إخفاء مؤقت مع الحفاظ على البيانات",
    "Identity preview": "معاينة الهوية",
    "Image upload failed: ": "فشل رفع الصورة: ",
    "Independent followers and privacy": "متابعون وخصوصية مستقلون",
    "Independent professional identity": "هوية احترافية مستقلة",
    "Info": "معلومات",
    "Invalid user id": "معرف مستخدم غير صالح",
    "Loading stage...": "جارٍ تحميل المنصة...",
    "Manage stage status": "إدارة حالة المنصة",
    "Managed by me": "أديرها أنا",
    "Member added": "تمت إضافة العضو",
    "Messages": "الرسائل",
    "Moderator": "مشرف",
    "Move to deletion pending (recoverable before permanent deletion)": "نقل إلى بانتظار الحذف (قابل للاستعادة قبل الحذف النهائي)",
    "Multiple stages under one account": "منصات متعددة تحت حساب واحد",
    "Music, tech, business...": "موسيقى، تقنية، أعمال...",
    "My Stages": "منصاتي",
    "Name": "الاسم",
    "New avatar": "صورة جديدة",
    "New cover": "غلاف جديد",
    "Next": "التالي",
    "No one": "لا أحد",
    "No stages yet": "لا توجد منصات بعد",
    "No stages yet. Start your first professional Stage.": "لا توجد منصات بعد. ابدأ بإنشاء منصتك الاحترافية الأولى.",
    "Only me (private)": "أنا فقط (خاص)",
    "Open": "فتح",
    "Owned by me": "أملكها أنا",
    "Owner": "المالك",
    "Personal": "شخصي",
    "Personal account": "الحساب الشخصي",
    "Personal Profile": "الملف الشخصي",
    "Privacy": "الخصوصية",
    "Private": "خاص",
    "Profile image": "صورة الملف",
    "Public": "عام",
    "Refresh": "تحديث",
    "Remove this member?": "إزالة هذا العضو؟",
    "Removed": "تمت الإزالة",
    "Request deletion": "طلب الحذف",
    "Request pending": "الطلب قيد الانتظار",
    "Restore normal operation": "استعادة التشغيل الطبيعي",
    "Review": "مراجعة",
    "Review before creating. The stage will be linked to your current personal account.": "راجع قبل الإنشاء. ستُربط المنصة بحسابك الشخصي الحالي.",
    "Role": "الدور",
    "Role updated": "تم تحديث الدور",
    "Save": "حفظ",
    "Saved": "تم الحفظ",
    "Short description": "وصف قصير",
    "Stage": "منصة",
    "Stage color": "لون المنصة",
    "Stage created successfully": "تم إنشاء المنصة بنجاح",
    "Stage creation returned no data": "لم تُرجع عملية الإنشاء بيانات",
    "Stage database migration is not applied yet (PART 2 SQL).": "لم يتم تطبيق ترحيل قاعدة بيانات المنصة بعد (SQL الجزء 2).",
    "Stage DB migration is not applied yet.": "لم يتم تطبيق ترحيل قاعدة بيانات المنصة بعد.",
    "Stage identity activated": "تم تفعيل هوية المنصة",
    "Stage link copied": "تم نسخ رابط المنصة",
    "Stage name": "اسم المنصة",
    "Stage name is too short": "اسم المنصة قصير جدًا",
    "Stage not found or access denied.": "المنصة غير موجودة أو الوصول مرفوض.",
    "Stage status updated": "تم تحديث حالة المنصة",
    "Stage types": "أنواع المنصات",
    "Stage visibility": "ظهور المنصة",
    "Switch": "تبديل",
    "Switch identity": "تبديل الهوية",
    "Switched": "تم التبديل",
    "Switched to personal account": "تم التبديل إلى الحساب الشخصي",
    "Switched to stage": "تم التبديل إلى المنصة",
    "Team roles and permissions": "أدوار الفريق وصلاحياته",
    "Temporarily deactivate": "إيقاف مؤقت",
    "Temporarily deactivated": "متوقف مؤقتًا",
    "The username is used in the link and must be unique.": "يُستخدم المعرف في الرابط ويجب أن يكون فريدًا.",
    "These are initial settings. You can change them later from Backstage.": "هذه إعدادات أولية يمكنك تغييرها لاحقًا من Backstage.",
    "This handle is already taken": "هذا المعرف مستخدم بالفعل",
    "Type": "النوع",
    "Unfollow": "إلغاء المتابعة",
    "Unfollowed": "تم إلغاء المتابعة",
    "Unique username": "معرف فريد",
    "Use as identity": "استخدام كهوية",
    "Visibility": "الخصوصية",
    "Visual theme": "السمة البصرية",
    "Visuals": "العناصر البصرية",
    "Who can comment": "من يمكنه التعليق",
    "Who can follow": "من يمكنه المتابعة",
    "Who can mention": "من يمكنه الإشارة",
    "Who can message": "من يمكنه المراسلة",
    "Why VYBORA STAGE?": "لماذا VYBORA STAGE؟",
    "Write a professional bio...": "اكتب نبذة احترافية...",
    "You are using this identity": "أنت تستخدم هذه الهوية",
    "You are using your personal account": "أنت تستخدم حسابك الشخصي",
    "You can deactivate, reactivate, or request deletion. Your personal account will never be deleted.": "يمكنك الإيقاف المؤقت أو إعادة التفعيل أو طلب الحذف. لن يُحذف حسابك الشخصي أبدًا.",
    "You can edit visuals later from stage settings.": "يمكنك تعديل العناصر البصرية لاحقًا من إعدادات المنصة.",
    "You do not have a Stage yet.": "لا تملك منصة بعد.",
    "You must be logged in": "يجب تسجيل الدخول",
    "Your professional identity, independently": "هويتك الاحترافية، بشكل مستقل",
    "Your role: ": "دورك: "
  };
  const T = (ar, en, fr, tr) => {
    const l = (BR && BR.state && BR.state.lang) || (window.vyGetActiveLang && window.vyGetActiveLang()) || 'en';
    if (l === 'ar') {
      const cleanAr = /[\u0600-\u06FF]/.test(String(ar || '')) ? String(ar) : null;
      return cleanAr || AR_FALLBACK[String(en)] || String(en);
    }
    if (l === 'fr') return fr || en;
    if (l === 'tr') return tr || en;
    return en;
  };

  const esc = (s) => (BR && BR.safe) ? BR.safe(s) : String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const uid = () => BR?.state?.user?.id || BR?.state?.session?.user?.id || null;
  const api = (p, o) => BR.api(p, o);
  const toast = (m) => BR.toast ? BR.toast(m) : console.log(m);
  const modal = (h) => BR.modal ? BR.modal(h) : alert(String(h).replace(/<[^>]+>/g, ''));
  const closeModal = () => BR.closeModal ? BR.closeModal() : null;

  function loadActive() {
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (!raw) return { type: 'personal', stageId: null };
      const v = JSON.parse(raw);
      if (v && v.type === 'stage' && v.stageId) return { type: 'stage', stageId: v.stageId, handle: v.handle || '', name: v.name || '' };
    } catch {}
    return { type: 'personal', stageId: null };
  }
  function saveActive(a, silent=false) {
    state.active = a;
    try { localStorage.setItem(LS_KEY, JSON.stringify(a)); } catch {}
    renderIdentityBadge();
    syncStageChrome();
    document.dispatchEvent(new CustomEvent('vy:identity-changed', { detail: { ...a } }));
    // Entering a Stage swaps the whole interface to that identity (idempotent).
    if (a && a.type === 'stage') setTimeout(() => { try { enterActiveStageIfNeeded(); } catch {} }, 0);
    // Persist the identity server-side so a reload/device switch keeps the mode.
    // Best-effort only: cached localStorage remains authoritative for instant UI.
    if (!silent) state._identityPickedAt = Date.now();
    if (!silent && uid()) {
      api('/rest/v1/rpc/vybora_set_active_identity', {
        method: 'POST',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify({
          p_mode: a && a.type === 'stage' ? 'stage' : 'personal',
          p_stage_id: a && a.type === 'stage' ? a.stageId : null
        })
      }).catch(() => {});
      updateStageNotificationBadge();
    }
  }

  async function hydrateActiveFromDb(){
    const me = uid(); if (!me || !state.myStages.length) return;
    // Never let a stale server row override a choice the user just made locally.
    if (state._identityHydrated || Date.now() - (state._identityPickedAt || 0) < 10000) return;
    let rows;
    try {
      rows = await api(`/rest/v1/vy_user_active_identity?user_id=eq.${encodeURIComponent(me)}&select=mode,stage_id&limit=1`);
    } catch { return; }
    if (!Array.isArray(rows)) return;
    const row = rows[0] || null;
    if (!row) { state._identityHydrated = true; return; }
    if (row.mode === 'stage' && row.stage_id) {
      const s = state.myStages.find(x => x.id === row.stage_id);
      if (!s) return; // stages still loading: retry on the next refresh
      if (state.active.type !== 'stage' || state.active.stageId !== s.id) {
        saveActive({ type:'stage', stageId:s.id, handle:s.handle, name:s.name }, true);
      }
    } else if (row.mode === 'personal' && state.active.type === 'stage') {
      saveActive({ type:'personal', stageId:null }, true);
    }
    state._identityHydrated = true;
  }

  function can(role, action) {
    const r = ROLE_RANK[role] || 0;
    const map = {
      view_backstage: 1,
      manage_content: 3,
      moderate: 2,
      manage_settings: 4,
      manage_team: 4,
      manage_roles: 5,
      delete_stage: 5,
      transfer: 5,
      analytics: 1
    };
    return r >= (map[action] || 99);
  }

  function rawStageRole(stage) {
    if (!stage) return null;
    if (stage.owner_user_id === uid() || stage.owner_id === uid()) return 'owner';
    const m = (stage.vy_stage_members || stage.members || []).find(x => x.user_id === uid() && x.status === 'active');
    if (m) return m.role;
    const mine = state.myStages.find(s => s.id === stage.id);
    return mine?._myRole || null;
  }

  function activeRole(stage) {
    if (!stage) return null;
    // Stage settings, content, and management are strictly exclusive to the Stage's own interface.
    const active = getActiveStage();
    if (!isStageModeActive() || !active || active.id !== stage.id) return null;
    return rawStageRole(stage);
  }

  let myStagesSeq = 0;
  async function fetchMyStages() {
    const me = uid(); if (!me) { state.myStages = []; return []; }
    const seq = ++myStagesSeq;
    try {
      // Owners: vy_stages.owner_user_id is the canonical owner column; owner_id is
      // kept as a legacy fallback so older databases still resolve.
      let ownedErr = null;
      let owned = await api(`/rest/v1/vy_stages?owner_user_id=eq.${encodeURIComponent(me)}&status=neq.deleted&select=*&order=created_at.desc`).catch(e => { ownedErr = e; return null; });
      if (!Array.isArray(owned) && ownedErr && /column|schema|owner_user_id/i.test(String(ownedErr.message || ownedErr))) {
        owned = await api(`/rest/v1/vy_stages?owner_id=eq.${encodeURIComponent(me)}&status=neq.deleted&select=*&order=created_at.desc`).catch(e => { ownedErr = e; return null; });
      }
      const ownedOk = Array.isArray(owned);
      // Memberships: queried separately (no fragile nested join) so RLS on the
      // relation can never hide a Stage the user manages.
      const memberRows = await api(`/rest/v1/vy_stage_members?user_id=eq.${encodeURIComponent(me)}&status=eq.active&select=stage_id,role,status`).catch(() => null);
      const membersOk = Array.isArray(memberRows);
      if (!ownedOk && !membersOk) return state.myStages; // keep the last good cache
      const ownedList = ownedOk ? owned : [];
      const memberList = membersOk ? memberRows : [];
      const roleMap = new Map(memberList.map(r => [r.stage_id, r.role]));
      const known = new Set(ownedList.map(s => s.id));
      const memberIds = [...new Set(memberList.map(r => r.stage_id).filter(id => id && !known.has(id)))];
      let memberStages = [];
      if (memberIds.length) {
        // Chunked lookups keep URLs short and let one restricted chunk fail alone.
        const chunks = [];
        for (let i = 0; i < memberIds.length; i += 40) chunks.push(memberIds.slice(i, i + 40));
        const results = await Promise.all(chunks.map(ids => api(`/rest/v1/vy_stages?id=in.(${ids.map(encodeURIComponent).join(',')})&status=neq.deleted&select=*`).catch(() => [])));
        results.forEach(list => { if (Array.isArray(list)) memberStages.push(...list); });
      }
      if (seq !== myStagesSeq) return state.myStages;
      const mergedRaw = [...ownedList, ...memberStages];
      if (!ownedOk || !membersOk) {
        // Partial answer: keep cached Stages instead of dropping them.
        (state.myStages || []).forEach(s => { if (!mergedRaw.some(x => x.id === s.id)) mergedRaw.push(s); });
      }
      const merged = mergedRaw.map(s => ({
        ...s,
        _myRole: (s.owner_user_id === me || s.owner_id === me) ? 'owner' : (roleMap.get(s.id) || s._myRole || null)
      }));
      const seen = new Set();
      state.myStages = merged
        .filter(s => { if (!s || !s.id || seen.has(s.id)) return false; seen.add(s.id); return true; })
        // Owned Stages first, then managed ones, alphabetically inside each group.
        .sort((a, b) => {
          const ao = a._myRole === 'owner' ? 0 : 1;
          const bo = b._myRole === 'owner' ? 0 : 1;
          if (ao !== bo) return ao - bo;
          return String(a.name || '').localeCompare(String(b.name || ''), undefined, { sensitivity: 'base' });
        });
      // Validate the active identity only when both sources answered completely.
      if (ownedOk && membersOk && state.active.type === 'stage' && !state.myStages.some(s => s.id === state.active.stageId)) {
        saveActive({ type: 'personal', stageId: null });
      } else {
        renderIdentityBadge();
      }
      if (ownedOk && membersOk) hydrateActiveFromDb().catch(()=>{});
      updateStageNotificationBadge();
      return state.myStages;
    } catch (e) {
      console.warn('VYBORA STAGE load failed:', e.message || e);
      return state.myStages || [];
    }
  }

  function getActiveStage() {
    if (state.active.type !== 'stage') return null;
    return state.myStages.find(s => s.id === state.active.stageId) || null;
  }

  function isActingAsStage() { return state.active.type === 'stage' && !!getActiveStage(); }

  function ensureStyles() {
    if (document.getElementById('vy-stage-styles')) return;
    const st = document.createElement('style');
    st.id = 'vy-stage-styles';
    st.textContent = `
      .vys-hero{position:relative;overflow:hidden;border-radius:22px;background:radial-gradient(circle at 15% 20%, rgba(0,220,255,.18), transparent 30%), radial-gradient(circle at 85% 10%, rgba(114,87,232,.35), transparent 35%), linear-gradient(160deg,#090812 0%,#17122d 45%,#0a0b14 100%);color:#f5f4ff;border:1px solid rgba(140,120,255,.25);box-shadow:0 18px 50px rgba(0,0,0,.35)}
      .vys-hero .vys-cover{height:220px;background:linear-gradient(120deg,rgba(114,87,232,.65),rgba(0,210,255,.18)),#18142a;background-size:cover;background-position:center;position:relative}
      .vys-hero .vys-cover img{width:100%;height:100%;object-fit:cover;display:block;filter:saturate(1.05) contrast(1.02)}
      .vys-hero .vys-cover .vys-cover-cam{position:absolute;right:12px;top:12px;width:38px;height:38px;border-radius:12px;background:rgba(12,10,22,.66);color:#fff;backdrop-filter:blur(10px);cursor:pointer;box-shadow:0 6px 18px rgba(0,0,0,.35);display:grid;place-items:center;font-size:17px;opacity:0}
      .vys-hero .vys-cover:hover .vys-cover-cam{opacity:1}
      .vys-hero-body{display:flex;gap:16px;align-items:flex-end;padding:0 18px 18px;margin-top:-44px;flex-wrap:wrap}
      .vys-avatar{width:112px;height:112px;border-radius:28px;border:4px solid rgba(18,16,30,.95);background:linear-gradient(145deg,#7257e8,#1dd3d3);display:grid;place-items:center;font-size:34px;font-weight:900;color:#fff;overflow:hidden;box-shadow:0 10px 30px rgba(0,0,0,.35);flex:0 0 auto;position:relative}
      .vys-avatar .vys-avatar-cam{position:absolute;right:-2px;bottom:-2px;width:32px;height:32px;border-radius:50%;background:rgba(12,10,22,.66);color:#fff;backdrop-filter:blur(10px);cursor:pointer;box-shadow:0 6px 18px rgba(0,0,0,.35);display:grid;place-items:center;font-size:14px;opacity:0}
      .vys-avatar:hover .vys-avatar-cam{opacity:1}
      .vys-avatar img{width:100%;height:100%;object-fit:cover;display:block}
      .vys-avatar svg{width:32px;height:32px}
      .vys-name{font-size:28px;font-weight:900;line-height:1.1;margin:0}
      .vys-handle{color:#bfb7ff;font-size:13px;margin-top:4px}
      .vys-badges{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}
      .vys-badge{padding:6px 10px;border-radius:999px;font-size:11px;font-weight:800;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.12);backdrop-filter:blur(10px)}
      .vys-badge.accent{background:rgba(114,87,232,.22);border-color:rgba(114,87,232,.45);color:#e9e4ff}
      .vys-badge.cyan{background:rgba(0,210,255,.12);border-color:rgba(0,210,255,.35);color:#c9fbff}
      .vys-actions{margin-inline-start:auto;display:flex;gap:8px;flex-wrap:wrap;padding-bottom:8px}
      .vys-btn{border:0;border-radius:14px;padding:11px 16px;font-weight:800;cursor:pointer}
      .vys-btn.primary{background:linear-gradient(135deg,#7257e8,#35d0d8);color:#fff;box-shadow:0 8px 24px rgba(114,87,232,.28)}
      .vys-btn.ghost{background:rgba(255,255,255,.07);color:#f4f2ff;border:1px solid rgba(255,255,255,.12)}
      .vys-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}
      .vys-card{background:var(--surface);border:1px solid var(--line);border-radius:18px;padding:16px;box-shadow:var(--shadow)}
      .vys-card.dark{background:linear-gradient(180deg,rgba(20,18,35,.96),rgba(12,12,20,.96));border-color:rgba(120,100,220,.2);color:#f2efff}
      .vys-muted{color:var(--muted)} .vys-card.dark .vys-muted{color:#aaa3c9}
      .vys-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin-top:14px}
      .vys-stat{padding:14px;border-radius:16px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08)}
      .vys-stat b{display:block;font-size:20px;color:#fff}
      .vys-stat span{font-size:11px;color:#b9b2d8}
      .vys-list{display:grid;gap:10px}
      .vys-item{display:flex;align-items:center;gap:12px;padding:12px;border-radius:14px;background:var(--surface2);border:1px solid var(--line)}
      .vys-item .meta{flex:1;min-width:0}
      .vys-item .meta b{display:block;font-size:14px}
      .vys-item .meta span{display:block;font-size:12px;color:var(--muted)}
      .vys-pill{padding:5px 9px;border-radius:999px;background:rgba(var(--accent-rgb),.12);color:var(--accent);font-size:11px;font-weight:800}
      .vys-switcher{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:16px;background:linear-gradient(135deg,rgba(114,87,232,.16),rgba(0,210,255,.08));border:1px solid rgba(114,87,232,.22);margin:10px 0}
      .vys-switcher .dot{width:10px;height:10px;border-radius:50%;background:#35d0d8;box-shadow:0 0 0 5px rgba(53,208,216,.12)}
      .vys-wizard-steps{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px}
      .vys-step{padding:7px 10px;border-radius:999px;font-size:11px;font-weight:800;background:var(--surface2);color:var(--muted);border:1px solid var(--line)}
      .vys-step.active{background:rgba(114,87,232,.16);color:var(--accent);border-color:rgba(114,87,232,.35)}
      .vys-type-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
      .vys-type{padding:16px;border-radius:16px;border:1px solid var(--line);background:var(--surface2);cursor:pointer;text-align:start}
      .vys-type.selected{border-color:rgba(114,87,232,.55);background:rgba(114,87,232,.10);box-shadow:inset 0 0 0 1px rgba(114,87,232,.35)}
      .vys-type b{display:block;margin-bottom:4px}
      .vys-form-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}
      .vys-field{display:grid;gap:6px;margin:8px 0}
      .vys-field label{font-size:12px;font-weight:800}
      .vys-field input,.vys-field select,.vys-field textarea{width:100%;padding:12px 13px;border-radius:12px;border:1px solid var(--line);background:var(--surface2);color:var(--text);outline:0}
      .vys-field textarea{min-height:90px;resize:vertical}
      .vys-preview{border-radius:18px;overflow:hidden;border:1px solid rgba(114,87,232,.25);background:#100f1a;color:#fff}
      .vys-preview .p-cover{height:110px;background:linear-gradient(120deg,#7257e8,#18d0dd);background-size:cover;background-position:center}
      .vys-preview .p-body{padding:0 14px 14px;margin-top:-28px}
      .vys-preview .p-av{width:64px;height:64px;border-radius:18px;border:3px solid #100f1a;background:#2a2442;display:grid;place-items:center;font-weight:900;overflow:hidden}
      .vys-preview .p-av img{width:100%;height:100%;object-fit:cover}
      .vys-kv{display:grid;grid-template-columns:140px 1fr;gap:8px;padding:8px 0;border-bottom:1px dashed var(--line);font-size:13px}
      .vys-danger{border-color:rgba(220,70,96,.35)!important}
      .vys-empty{padding:28px;text-align:center;color:var(--muted)}
      .vys-id-trigger{display:inline-flex;align-items:center;gap:8px;background:transparent;border:0;padding:0;margin:0;color:inherit;font:inherit;cursor:pointer;max-width:100%;min-width:0}
      .vys-id-trigger .vys-id-arrow{display:inline-grid;place-items:center;color:var(--muted);flex:0 0 auto}
      .vys-id-trigger:hover .vys-id-arrow{color:var(--accent)}
      #vyIdentityNameWrap{position:relative;max-width:100%;min-width:0}
      .vys-id-dropdown{position:fixed;top:0;left:0;width:min(320px,90vw);max-width:min(320px,90vw);box-sizing:border-box;background:var(--surface);border:1px solid var(--line);border-radius:18px;box-shadow:0 18px 40px rgba(0,0,0,.18);padding:8px;z-index:120;text-align:start;overflow:hidden;overflow-y:auto;max-height:min(70vh,460px);overscroll-behavior:contain;-webkit-overflow-scrolling:touch}
      .vys-id-dropdown.hidden{display:none!important}
      .vys-id-dd-head{font-size:11px;font-weight:800;color:var(--muted);padding:8px 10px 6px;text-transform:uppercase;letter-spacing:.04em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .vys-id-label{font-size:11px;font-weight:800;color:var(--muted);padding:6px 10px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .vys-id-sep{height:1px;background:var(--line);margin:6px 4px}
      .vys-id-item{width:100%;max-width:100%;min-width:0;box-sizing:border-box;display:flex;align-items:center;gap:10px;padding:10px;border:0;border-radius:12px;background:transparent;color:var(--text);cursor:pointer;text-align:start;overflow:hidden}
      .vys-id-item:hover{background:rgba(var(--accent-rgb),.08)}
      .vys-id-item.active{background:rgba(var(--accent-rgb),.10)}
      .vys-id-av{width:38px;height:38px;border-radius:12px;background:linear-gradient(145deg,var(--accent),#23cfd6);color:#fff;display:grid;place-items:center;font-weight:900;overflow:hidden;flex:0 0 auto}
      .vys-id-av img{width:100%;height:100%;object-fit:cover;display:block}
      .vys-id-av.plus{background:rgba(var(--accent-rgb),.14);color:var(--accent);font-size:22px}
      .vys-id-meta{display:grid;gap:2px;min-width:0;flex:1;overflow:hidden}
      .vys-id-meta b,.vys-id-meta small{display:block;max-width:100%;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .vys-id-meta b{font-size:13px}
      .vys-id-meta small{font-size:11px;color:var(--muted)}
      .vys-id-role{flex:0 0 auto;max-width:64px;padding:3px 7px;border-radius:999px;font-size:9px;font-weight:900;text-transform:uppercase;letter-spacing:.03em;background:rgba(114,87,232,.14);color:#9f8cff;border:1px solid rgba(114,87,232,.28);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .vys-id-role.owner{background:linear-gradient(135deg,rgba(114,87,232,.3),rgba(53,208,216,.2));color:#e7e1ff}
      .vys-id-check{flex:0 0 auto;color:var(--accent);font-weight:900;font-size:13px;line-height:1}
      .vys-id-empty{padding:12px 10px;font-size:12px;color:var(--muted)}
      @media(max-width:700px){.vys-id-dropdown{width:min(320px,90vw);max-width:min(320px,90vw)}}
      .vys-inline-note{font-size:12px;color:var(--muted);margin-top:6px}
      .vys-tabs{display:flex;gap:8px;flex-wrap:wrap;margin-top:14px}
      .vys-tab{padding:10px 12px;border-radius:12px;border:1px solid var(--line);background:var(--surface);color:var(--muted);font-weight:800;cursor:pointer;transition:.2s ease;white-space:nowrap}
      .vys-tab:hover{border-color:rgba(114,87,232,.35);color:var(--text)}
      .vys-tab.active{background:linear-gradient(135deg,rgba(114,87,232,.18),rgba(83,193,235,.10));color:var(--accent);border-color:rgba(114,87,232,.42);box-shadow:0 0 0 1px rgba(83,193,235,.08) inset}
      .vys-card,.vys-item,.vys-stage-card,.vys-hero{backdrop-filter:saturate(120%) blur(2px)}
      .vys-btn{transition:transform .14s ease, box-shadow .2s ease, border-color .2s ease}
      .vys-btn:hover{transform:translateY(-1px);box-shadow:0 8px 24px rgba(0,0,0,.18)}
      .vys-btn:active{transform:translateY(0)}
      .vys-hero{box-shadow:0 18px 60px rgba(0,0,0,.22), 0 0 0 1px rgba(114,87,232,.10) inset}
      .vys-cover{background:radial-gradient(1200px 260px at 10% 0%, rgba(143,99,255,.45), transparent 55%), linear-gradient(135deg,#1b1235 0%, #3b1f74 35%, #0f6c8d 100%)}
      .vys-muted-note{color:var(--muted);font-size:12px;line-height:1.7}
      @media(max-width:700px){.vys-grid,.vys-form-grid,.vys-type-grid{grid-template-columns:1fr}.vys-stats{grid-template-columns:repeat(2,minmax(0,1fr))}.vys-hero .vys-cover{height:160px}.vys-avatar{width:88px;height:88px;border-radius:22px}.vys-name{font-size:22px}.vys-actions{width:100%;margin-inline-start:0}.vys-kv{grid-template-columns:1fr;gap:2px}.vys-tabs{overflow:auto;flex-wrap:nowrap;padding-bottom:4px;-webkit-overflow-scrolling:touch}.vys-hero-body{padding:0 14px 14px}.vys-actions .vys-btn{flex:1;justify-content:center}.vys-id-dropdown{width:min(320px,86vw)}}
      .vys-media-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:12px;margin-top:12px}
      .vys-media-card{border:1px solid var(--line);border-radius:16px;overflow:hidden;background:var(--surface2);display:flex;flex-direction:column;min-width:0}
      .vys-media-card img,.vys-media-card video{width:100%;height:140px;object-fit:cover;display:block;background:#0c0b14}
      .vys-media-text{padding:14px;font-size:13px;line-height:1.6;min-height:140px;display:flex;align-items:center;justify-content:center;text-align:center;color:var(--muted)}
      .vys-media-card .vys-media-meta{padding:8px 10px;font-size:11px;color:var(--muted);display:flex;justify-content:space-between;gap:8px;align-items:center}
      .vys-tab:focus-visible,.vys-btn:focus-visible,.vys-id-item:focus-visible,.vys-item button:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
      .vys-toolbar{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:10px 0}
      .vys-toolbar select{max-width:220px}
      .vys-stat-row{display:flex;gap:8px;flex-wrap:wrap;margin:8px 0 12px}
      .vys-chip{padding:6px 10px;border-radius:999px;background:rgba(var(--accent-rgb),.10);border:1px solid rgba(var(--accent-rgb),.22);font-size:11px;font-weight:800;color:var(--accent)}
      .vys-role{padding:4px 8px;border-radius:999px;font-size:10px;font-weight:900;text-transform:uppercase;letter-spacing:.04em;background:rgba(114,87,232,.14);color:#8f7bff;border:1px solid rgba(114,87,232,.3)}
      .vys-role.owner{background:linear-gradient(135deg,rgba(114,87,232,.3),rgba(53,208,216,.2));color:#e7e1ff}
      .vys-section-title{font-size:12px;font-weight:900;color:var(--muted);text-transform:uppercase;letter-spacing:.05em;margin:16px 0 8px}
      @media (prefers-reduced-motion: reduce){.vys-btn,.vys-tab,.vys-switcher-menu{transition:none!important}}

      /* ---- Stage V2: mobile-first glass profile ---- */
      .vys-hero-v2{position:relative;overflow:hidden;border-radius:24px;border:1px solid rgba(154,132,255,.28);color:#f6f3ff;background:radial-gradient(900px 320px at 8% -10%,rgba(157,108,255,.5),transparent 58%),radial-gradient(700px 280px at 92% 0%,rgba(0,211,255,.2),transparent 55%),linear-gradient(165deg,#08070f 0%,#17112d 48%,#090a12 100%);box-shadow:0 22px 60px rgba(0,0,0,.36),inset 0 1px 0 rgba(255,255,255,.08);backdrop-filter:blur(16px) saturate(130%)}
      .vys-hero-v2 .vys-cover{position:relative;height:190px;background:radial-gradient(circle at 18% 20%,rgba(255,255,255,.14),transparent 32%),linear-gradient(125deg,#2b1b58 0%,#4b2a86 42%,#0f6d86 100%);background-size:cover;background-position:center}
      .vys-hero-v2 .vys-cover::after{content:"";position:absolute;inset:0;background:linear-gradient(to bottom,transparent 45%,rgba(8,7,15,.72) 100%)}
      .vys-hero-v2 .vys-cover img{width:100%;height:100%;object-fit:cover;display:block}
      .vys-cover-brand{position:absolute;z-index:2;left:0;right:0;top:14px;display:flex;align-items:center;justify-content:center;gap:8px;color:#fff;text-shadow:0 2px 14px rgba(0,0,0,.55);pointer-events:none}
      .vys-cover-brand .mark{width:28px;height:28px;border-radius:8px;background:linear-gradient(135deg,#7257e8,#35d0d8);display:grid;place-items:center;font-weight:900;font-size:15px;box-shadow:0 6px 16px rgba(0,0,0,.35)}
      .vys-cover-brand .word{font-weight:900;font-size:15px;letter-spacing:.02em}
      .vys-cover-brand .word i{font-style:italic;font-weight:800;color:#c9b8ff}
      @media(max-width:700px){.vys-cover-brand{top:10px}.vys-cover-brand .word{font-size:13px}}
      .vys-cover-cam,.vys-avatar-cam{position:absolute;z-index:3;display:grid;place-items:center;border:1px solid rgba(255,255,255,.26);background:rgba(12,10,22,.66);color:#fff;backdrop-filter:blur(10px);cursor:pointer;box-shadow:0 6px 18px rgba(0,0,0,.35)}
      .vys-cover-cam{right:12px;top:12px;width:38px;height:38px;border-radius:12px;font-size:17px}
      .vys-avatar-cam{right:-2px;bottom:-2px;width:32px;height:32px;border-radius:50%;font-size:14px;border:2px solid #100d1d}
      .vys-hero-v2-body{display:grid;grid-template-columns:auto minmax(0,1fr);gap:14px;padding:0 16px 16px;margin-top:-50px;position:relative;z-index:2}
      .vys-hero-v2 .vys-avatar{position:relative;width:100px;height:100px;border-radius:50%;border:4px solid #100d1d;background:linear-gradient(145deg,#7257e8,#1dd3d3);box-shadow:0 12px 32px rgba(0,0,0,.42)}
      .vys-hero-v2-meta{min-width:0;padding-top:48px}
      .vys-name-row{display:flex;align-items:center;gap:7px;min-width:0;flex-wrap:wrap}
      .vys-name-row .vys-name{font-size:25px;font-weight:900;line-height:1.15;overflow-wrap:anywhere}
      .vys-vibe{display:inline-flex;align-items:center;gap:6px;margin-top:8px;padding:6px 10px;border-radius:999px;font-size:11px;font-weight:800;background:linear-gradient(135deg,rgba(114,87,232,.34),rgba(0,210,255,.18));border:1px solid rgba(180,160,255,.3);color:#efeaff;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .vys-vibe .vy-vibe-dot{width:7px;height:7px;border-radius:50%;background:#5ee0c8;box-shadow:0 0 0 4px rgba(94,224,200,.14);flex:0 0 auto}
      .vys-vibe-float{position:absolute;right:12px;bottom:12px;z-index:3;margin-top:0;max-width:calc(100% - 132px);background:rgba(14,11,28,.78);backdrop-filter:blur(12px) saturate(140%);box-shadow:0 8px 24px rgba(0,0,0,.32)}
      .vys-subline{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:6px;color:#c9c1ec;font-size:12px;min-width:0}
      .vys-subline .sep{opacity:.55}
      .vys-subline a{color:#9ee8f5;text-decoration:none;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:100%}
      .vys-bio{margin-top:9px;color:#ded8f5;line-height:1.7;font-size:13px;white-space:pre-wrap;overflow-wrap:anywhere}
      .vys-counts{display:flex;gap:18px;flex-wrap:wrap;margin-top:12px}
      .vys-count{display:grid;gap:1px;cursor:default}
      .vys-count b{font-size:16px;color:#fff;line-height:1.1}
      .vys-count span{font-size:10px;color:#b9b1d9;letter-spacing:.02em}
      .vys-hero-v2-actions{grid-column:1/-1;display:flex;gap:8px;flex-wrap:wrap;padding-top:4px}
      .vys-hero-v2-actions .vys-btn{flex:1 1 auto;min-width:96px;text-align:center;font-size:12px;padding:10px 12px}
      .vys-btn.danger-ghost{background:rgba(220,70,96,.12);color:#ffc9d3;border:1px solid rgba(220,70,96,.32)}
      .vys-profile-pills{display:flex;gap:8px;overflow-x:auto;flex-wrap:nowrap;padding:6px 2px 9px;margin-top:10px;scrollbar-width:none;-webkit-overflow-scrolling:touch}
      .vys-profile-pills::-webkit-scrollbar{display:none}
      .vys-pill-btn{flex:0 0 auto;white-space:nowrap;padding:9px 13px;border-radius:999px;border:1px solid rgba(var(--accent-rgb),.2);background:rgba(255,255,255,.03);color:var(--muted);font-weight:800;font-size:12px;cursor:pointer}
      .vys-pill-btn.active{background:linear-gradient(135deg,rgba(114,87,232,.3),rgba(53,208,216,.16));color:#fff;border-color:rgba(154,132,255,.45)}
      .vys-quick{margin-top:12px;border-radius:18px;padding:13px 14px;background:linear-gradient(180deg,rgba(21,18,38,.92),rgba(11,11,19,.92));border:1px solid rgba(140,120,255,.2);color:#f2efff}
      .vys-quick h4{margin:0 0 9px;font-size:12px;letter-spacing:.03em;color:#cfc6ff}
      .vys-quick-meta{display:flex;gap:10px;flex-wrap:wrap;font-size:10px;color:#b7afd5;margin:-3px 0 9px}
      .vys-quick-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
      .vys-quick-grid>div{padding:9px;border-radius:12px;background:rgba(255,255,255,.045);border:1px solid rgba(255,255,255,.07);min-width:0}
      .vys-quick-grid b{display:block;font-size:16px;color:#fff;overflow:hidden;text-overflow:ellipsis}
      .vys-quick-grid span{font-size:10px;color:#b7afd5;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:block}
      .vys-skel{position:relative;overflow:hidden;background:rgba(255,255,255,.06);border-radius:10px;color:transparent!important;min-height:14px}
      .vys-skel::after{content:"";position:absolute;inset:0;transform:translateX(-100%);background:linear-gradient(90deg,transparent,rgba(255,255,255,.16),transparent);animation:vys-skel 1.2s infinite}
      @keyframes vys-skel{to{transform:translateX(100%)}}
      .vys-media-thumb{width:100%;height:100%;object-fit:cover;display:block;border-radius:12px}
      .vys-settings-layout{display:grid;grid-template-columns:190px minmax(0,1fr);gap:14px}
      .vys-settings-nav{display:grid;gap:6px;align-content:start}
      .vys-settings-nav button{display:flex;align-items:center;gap:9px;width:100%;padding:10px 11px;border-radius:12px;border:1px solid var(--line);background:var(--surface2);color:var(--muted);font-weight:800;font-size:12px;cursor:pointer;text-align:start}
      .vys-settings-nav button.active{background:rgba(114,87,232,.14);color:var(--accent);border-color:rgba(114,87,232,.4)}
      .vys-settings-panel{min-width:0}
      .vys-link-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
      .vys-link-row input{flex:1;min-width:160px}
      .vx-nav button,.vx-mobile button,.vx-side button{position:relative}
      /* Seven compact mobile items must never overflow; long labels ellipsize. */
      .vx-mobile button{padding-inline:2px}
      .vx-mobile button span{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .vy-stage-nav-badge{top:2px;right:2px}
      @media(max-width:700px){
        .vys-hero-v2 .vys-cover{height:160px}
        .vys-hero-v2-body{gap:11px;padding:0 13px 14px;margin-top:-44px}
        .vys-hero-v2 .vys-avatar{width:84px;height:84px;border-radius:50%}
        .vys-vibe-float{right:10px;bottom:10px;max-width:calc(100% - 112px)}
        .vys-hero-v2-meta{padding-top:40px}
        .vys-name-row .vys-name{font-size:21px}
        .vys-quick-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
        .vys-settings-layout{grid-template-columns:1fr}
        .vys-settings-nav{display:flex;overflow-x:auto;flex-wrap:nowrap;padding-bottom:5px;scrollbar-width:none}
        .vys-settings-nav::-webkit-scrollbar{display:none}
        .vys-settings-nav button{width:auto;flex:0 0 auto;white-space:nowrap}
      }
      @media (prefers-reduced-motion: reduce){.vys-skel::after{animation:none}}

      /* Stage mode keeps the shell but swaps every personal control for the Stage one. */
      body.vy-stage-mode .right-side{display:none!important}
      body.vy-stage-mode .left-side .profile-mini,
      body.vy-stage-mode .left-side #sideNav,
      body.vy-stage-mode .left-side #vyIdentitySwitcher,
      body.vy-stage-mode .left-side > .panel + .panel{display:none!important}
      body.vy-stage-mode .layout{grid-template-columns:250px minmax(0,1fr)!important;max-width:1420px}
      @media(max-width:900px){body.vy-stage-mode .layout{grid-template-columns:minmax(0,1fr)!important}}
      body.vy-stage-mode .searchbox,
      body.vy-stage-mode #messagesBtn,
      body.vy-stage-mode #notifBtn,
      body.vy-stage-mode #topAvatar{display:none!important}
      body.vy-stage-mode #desktopNav > button{display:none!important}
      body.vy-stage-mode #mobileNav{display:flex!important;visibility:visible!important;pointer-events:auto!important}
      body.vy-stage-mode #profilePage{display:none!important}
      body.vy-stage-mode .main{padding-bottom:92px}
      .vy-stage-top-identity{display:inline-flex;align-items:center;gap:8px;max-width:260px;min-width:0;padding:4px 10px 4px 5px;border-radius:999px;border:1px solid rgba(114,87,232,.35);background:linear-gradient(135deg,rgba(114,87,232,.16),rgba(0,210,255,.08));color:var(--text);cursor:pointer}
      .vy-stage-top-identity:hover{border-color:rgba(114,87,232,.55)}
      .vy-stage-top-identity .vy-stage-top-av{width:30px;height:30px;border-radius:50%;flex:0 0 auto;border:0;font-size:13px;background:linear-gradient(145deg,#7257e8,#1dd3d3);display:grid;place-items:center;overflow:hidden;color:#fff;font-weight:900}
      .vy-stage-top-identity .vy-stage-top-av img{width:100%;height:100%;object-fit:cover;display:block}
      .vy-stage-top-meta{display:grid;gap:0;min-width:0;text-align:start}
      .vy-stage-top-meta b,.vy-stage-top-meta small{max-width:158px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .vy-stage-top-meta b{font-size:12px;line-height:1.25}
      .vy-stage-top-meta small{font-size:9.5px;color:var(--muted);line-height:1.2}
      @media(max-width:700px){.vy-stage-top-identity{max-width:46px;padding:4px}.vy-stage-top-identity .vy-stage-top-meta,.vy-stage-top-identity .vys-id-arrow{display:none}}
      .vys-stage-layout{display:flex;gap:16px;align-items:flex-start;margin-top:12px}
      html[dir="rtl"] .vys-stage-layout{flex-direction:row-reverse}
      .vys-stage-main{flex:1 1 auto;min-width:0}
      .vys-manage-side{flex:0 0 292px;width:292px;position:sticky;top:86px;max-height:calc(100vh - 100px);overflow:auto;display:grid;gap:4px;background:var(--surface);border:1px solid var(--line);border-radius:18px;padding:12px;box-shadow:var(--shadow);overscroll-behavior:contain}
      @media(max-width:1100px){.vys-manage-side{flex-basis:250px;width:250px}}
      .vys-manage-head{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:2px 4px 10px;border-bottom:1px solid var(--line);margin-bottom:4px}
      .vys-manage-head b{font-size:13px}
      .vys-manage-group{display:grid;gap:2px}
      .vys-manage-group > h5{margin:9px 7px 3px;font-size:9.5px;letter-spacing:.08em;text-transform:uppercase;color:var(--muted);font-weight:900}
      .vys-manage-item{display:flex;align-items:center;gap:9px;width:100%;padding:8px 9px;border-radius:11px;border:1px solid transparent;background:transparent;color:var(--text);font-size:12px;font-weight:700;cursor:pointer;text-align:start;min-width:0}
      .vys-manage-item:hover{background:rgba(var(--accent-rgb),.08)}
      .vys-manage-item.active{background:linear-gradient(135deg,rgba(114,87,232,.20),rgba(53,208,216,.10));border-color:rgba(114,87,232,.42);color:var(--accent)}
      .vys-manage-item .ic{width:20px;text-align:center;flex:0 0 auto;font-size:14px;line-height:1}
      .vys-manage-item .lb{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .vys-manage-exit{border-color:rgba(220,70,96,.28);background:rgba(220,70,96,.08);color:#e0596f}
      .vys-manage-exit:hover{background:rgba(220,70,96,.14)}
      .vys-manage-open{display:none!important}
      .vys-drawer-overlay{position:fixed;inset:0;background:rgba(5,4,12,.55);z-index:80;opacity:0;pointer-events:none;transition:opacity .2s ease}
      .vys-drawer-overlay.open{opacity:1;pointer-events:auto}
      .vys-drawer{position:fixed;top:0;right:0;bottom:0;width:min(330px,92vw);z-index:81;background:var(--surface);border-inline-start:1px solid var(--line);box-shadow:-18px 0 50px rgba(0,0,0,.28);transform:translateX(105%);transition:transform .22s ease,visibility .22s ease;display:flex;flex-direction:column;min-height:0;visibility:hidden;pointer-events:none}
      .vys-drawer.open{transform:none;visibility:visible;pointer-events:auto}
      .vys-drawer-body{flex:1;min-height:0;overflow:auto;padding:12px;display:grid;gap:4px;align-content:start;overscroll-behavior:contain}
      .vys-mobile-nav{display:none}
      @media(max-width:899px){
        .vys-stage-layout{display:block}
        .vys-manage-side{display:none}
        .vys-manage-open{display:inline-flex!important}
      }
      @media(max-width:900px){
        body.vy-stage-mode .main{padding-bottom:84px}
        .vys-mobile-nav{display:flex;position:fixed;bottom:0;left:0;right:0;z-index:60;background:var(--surface);border-top:1px solid var(--line);padding:5px max(5px,env(safe-area-inset-left)) calc(5px + env(safe-area-inset-bottom));justify-content:space-around}
        .vys-mobile-nav button{flex:1;display:grid;justify-items:center;gap:2px;padding:6px 2px;background:transparent;border:0;color:var(--muted);font-size:9px;font-weight:800;min-width:0}
        .vys-mobile-nav button .ic{font-size:16px;line-height:1}
        .vys-mobile-nav button span:last-child{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
        .vys-mobile-nav button.active{color:var(--accent)}
      }

      /* ---- Stage social profile experience ---- */
      .vys-workspace{display:grid;gap:12px}
      .vys-workspace-head{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap}
      .vys-side-nav{display:grid;gap:4px;padding-top:4px}
      .vys-side-item{display:flex;align-items:center;gap:11px;padding:10px 11px;border-radius:12px;border:1px solid transparent;background:transparent;color:var(--text);font-weight:800;font-size:13px;cursor:pointer;text-align:start;width:100%}
      .vys-side-item:hover{background:rgba(var(--accent-rgb),.07)}
      .vys-side-item.active{background:linear-gradient(135deg,rgba(114,87,232,.22),rgba(53,208,216,.10));border-color:rgba(114,87,232,.4);color:var(--accent)}
      .vys-side-item .ic{width:22px;text-align:center;flex:0 0 auto;font-size:17px;line-height:1}
      .vys-side-item .lb{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .vys-side-badge{margin-top:10px;display:flex;align-items:center;gap:9px;padding:9px;border-radius:14px;background:linear-gradient(135deg,rgba(114,87,232,.25),rgba(0,210,255,.12));border:1px solid rgba(114,87,232,.4);cursor:pointer;text-align:start;color:var(--text);width:100%}
      .vys-side-badge .vys-avatar{width:34px;height:34px;border-radius:10px;font-size:13px;border:0}
      .vys-side-badge b{display:block;font-size:12px;line-height:1.2}
      .vys-side-badge small{color:var(--muted);font-size:10px;line-height:1.2;display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .vys-compose-card{background:var(--surface);border:1px solid var(--line);border-radius:18px;padding:12px;box-shadow:var(--shadow)}
      .vys-compose-top{display:flex;gap:10px;align-items:center}
      .vys-compose-top .vys-avatar{width:40px;height:40px;border-radius:50%;border:0;font-size:14px}
      .vys-compose-input{flex:1;min-width:0;padding:11px 14px;border-radius:999px;border:1px solid var(--line);background:var(--surface2);color:var(--text);text-align:start;cursor:pointer;font-size:12.5px}
      .vys-compose-input:hover{border-color:rgba(114,87,232,.4)}
      .vys-compose-tools{display:flex;gap:6px;flex-wrap:wrap;margin-top:10px;border-top:1px solid var(--line);padding-top:10px}
      .vys-compose-tool{display:inline-flex;align-items:center;gap:6px;padding:8px 10px;border-radius:10px;border:1px solid transparent;background:transparent;color:var(--muted);font-weight:800;font-size:11.5px;cursor:pointer}
      .vys-compose-tool:hover{background:rgba(var(--accent-rgb),.08);color:var(--accent)}
      .vys-compose-tool.photo{color:#4fb3ff}.vys-compose-tool.live{color:#ff5d7a}.vys-compose-tool.story{color:#f0a742}
      .vys-feed-layout{display:grid;grid-template-columns:minmax(0,1fr) 252px;gap:12px;align-items:start;margin-top:12px}
      .vys-feed-main{display:grid;gap:12px;min-width:0}
      .vys-feed-rail{display:grid;gap:12px;position:sticky;top:86px;min-width:0}
      @media(max-width:1150px){.vys-feed-layout{grid-template-columns:minmax(0,1fr)}.vys-feed-rail{position:static}}
      .vys-post{background:var(--surface);border:1px solid var(--line);border-radius:18px;padding:14px;box-shadow:var(--shadow)}
      .vys-post-head{display:flex;gap:10px;align-items:center}
      .vys-post-head .vys-avatar{width:42px;height:42px;border-radius:50%;border-width:2px;font-size:15px}
      .vys-post-head .meta{flex:1;min-width:0}
      .vys-post-head .meta b{display:block;font-size:13px}
      .vys-post-head .meta span{display:block;font-size:11px;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .vys-post-menu{border:0;background:transparent;color:var(--muted);font-size:18px;cursor:pointer;padding:4px 8px;border-radius:8px}
      .vys-post-menu:hover{background:rgba(var(--accent-rgb),.1);color:var(--accent)}
      .vys-post-content{margin-top:10px;line-height:1.8;white-space:pre-wrap;overflow-wrap:anywhere}
      .vys-post-media{margin-top:10px;border-radius:14px;overflow:hidden;border:1px solid var(--line);background:#0c0b14;cursor:pointer}
      .vys-post-media img,.vys-post-media video{display:block;width:100%;max-height:520px;object-fit:contain;background:#0c0b14}
      .vys-post-media audio{width:100%;padding:10px}
      .vys-post-stats{display:flex;gap:12px;flex-wrap:wrap;font-size:11px;color:var(--muted);margin-top:9px}
      .vys-post-actions{display:flex;gap:4px;margin-top:9px;border-top:1px solid var(--line);padding-top:7px;flex-wrap:wrap}
      .vys-post-action{flex:1;display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:8px;border-radius:9px;border:0;background:transparent;color:var(--muted);font-weight:800;font-size:11.5px;cursor:pointer;min-width:70px}
      .vys-post-action:hover{background:rgba(var(--accent-rgb),.08);color:var(--accent)}
      .vys-post-action.active{color:#e0567a}
      .vys-comment-row{display:flex;gap:8px;align-items:flex-start;padding:8px 0;border-bottom:1px dashed var(--line)}
      .vys-comment-row .avatar{width:30px;height:30px;border-radius:50%;font-size:11px;flex:0 0 auto}
      .vys-comment-row .body{flex:1;min-width:0;font-size:12.5px;line-height:1.6}
      .vys-comment-row .body b{font-size:12px}
      .vys-comment-row .body span{display:block;color:var(--muted);font-size:10px}
      .vys-comment-box{display:flex;gap:8px;margin-top:10px}
      .vys-comment-box input{flex:1;min-width:0;padding:10px 12px;border-radius:999px;border:1px solid var(--line);background:var(--surface2);color:var(--text)}
      .vys-rail-card{background:var(--surface);border:1px solid var(--line);border-radius:18px;padding:13px;box-shadow:var(--shadow)}
      .vys-rail-card h4{margin:0 0 9px;font-size:12px;letter-spacing:.03em;color:var(--muted);text-transform:uppercase}
      .vys-rail-video{display:flex;gap:8px;align-items:center;padding:6px 0;cursor:pointer;border-radius:10px}
      .vys-rail-video:hover{background:rgba(var(--accent-rgb),.06)}
      .vys-rail-video .thumb{width:64px;height:44px;border-radius:9px;overflow:hidden;background:#0c0b14;flex:0 0 auto;display:grid;place-items:center;color:#fff}
      .vys-rail-video .thumb img,.vys-rail-video .thumb video{width:100%;height:100%;object-fit:cover}
      .vys-rail-video .meta{min-width:0;font-size:11px}
      .vys-rail-video .meta b{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:11.5px}
      .vys-rail-video .meta span{color:var(--muted);font-size:10px}
      .vys-search-box{display:flex;gap:8px;margin-bottom:10px}
      .vys-search-box input{flex:1;min-width:0;padding:11px 13px;border-radius:12px;border:1px solid var(--line);background:var(--surface2);color:var(--text)}
      .vys-notif-row{display:flex;gap:10px;align-items:flex-start;padding:10px 0;border-bottom:1px dashed var(--line)}
      .vys-notif-row .ic{width:34px;height:34px;border-radius:10px;display:grid;place-items:center;background:rgba(114,87,232,.14);flex:0 0 auto}
      .vys-notif-row .body{flex:1;min-width:0;font-size:12.5px}
      .vys-notif-row .body b{display:block;font-size:12.5px}
      .vys-notif-row .body span{color:var(--muted);font-size:10.5px}
      .vys-notif-row.unread{background:linear-gradient(90deg,rgba(114,87,232,.07),transparent)}
      .vys-photo-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:8px}
      .vys-photo-tile{position:relative;aspect-ratio:1;border-radius:12px;overflow:hidden;background:#0c0b14;border:1px solid var(--line);cursor:pointer}
      .vys-photo-tile img,.vys-photo-tile video{width:100%;height:100%;object-fit:cover;display:block}
      .vys-photo-tile .play{position:absolute;inset:0;display:grid;place-items:center;color:#fff;font-size:26px;text-shadow:0 2px 10px #000;pointer-events:none}
      .vys-stat-mini{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}
      .vys-stat-mini>div{padding:9px;border-radius:11px;background:var(--surface2);border:1px solid var(--line);min-width:0}
      .vys-stat-mini b{display:block;font-size:15px;overflow:hidden;text-overflow:ellipsis}
      .vys-stat-mini span{font-size:9.5px;color:var(--muted);display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      @media(max-width:700px){
        .vys-post{padding:11px;border-radius:15px}
        .vys-post-actions{gap:0}
        .vys-post-action{min-width:0;font-size:10.5px;padding:7px 4px}
        .vys-post-action .lbl{display:none}
      }
    `;
    document.head.appendChild(st);
  }

  const VYS_SVG = {
    home: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    videos: '<rect x="2" y="5" width="20" height="14" rx="3"/><path d="m10 9 5 3-5 3z" fill="currentColor" stroke="none"/>',
    photos: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="m21 16-5-5-6 6-3-3-4 4"/>',
    stories: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/>',
    about: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><path d="M12 8h.01"/>',
    bell: '<path d="M18 8.5a6 6 0 1 0-12 0c0 6.5-2.5 8.5-2.5 8.5h17S18 15 18 8.5"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>',
    menu: '<path d="M4 6h16"/><path d="M4 12h16"/><path d="M4 18h16"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
    plus: '<path d="M12 5v14"/><path d="M5 12h14"/>',
    live: '<circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none"/><path d="M16.24 7.76a6 6 0 0 1 0 8.49m-8.48-.01a6 6 0 0 1 0-8.49m11.31-2.82a10 10 0 0 1 0 14.14m-14.14 0a10 10 0 0 1 0-14.14"/>',
    camera: '<path d="M4 8h2.8l1.6-2.2h7.2L17.2 8H20a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.4"/>',
    dashboard: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 13.5a7.9 7.9 0 0 0 0-3l1.9-1.4-2-3.4-2.2.9a7.9 7.9 0 0 0-2.6-1.5L14.2 2h-4l-.3 2.2A7.9 7.9 0 0 0 7.3 5.6l-2.2-.9-2 3.4L5 9.5a7.9 7.9 0 0 0 0 3l-1.9 1.4 2 3.4 2.2-.9a7.9 7.9 0 0 0 2.6 1.5l.3 2.1h4l.3-2.1a7.9 7.9 0 0 0 2.6-1.5l2.2.9 2-3.4z"/>',
    edit: '<path d="M4 20h4L20 8l-4-4L4 16z"/><path d="M14 6l4 4"/>',
    palette: '<path d="M12 3a9 9 0 0 0 0 18c1.4 0 2-1 2-2 0-1.6-1.4-1.8-1.4-3.2 0-1 .8-1.8 1.9-1.8H18a3 3 0 0 0 3-3c0-4.4-4-8-9-8z"/>',
    sparkles: '<path d="M12 3l1.8 4.7L18.5 9l-4.7 1.8L12 15.5l-1.8-4.7L5.5 9l4.7-1.3z"/>',
    layers: '<path d="m12 2 9 5-9 5-9-5 9-5z"/><path d="m3 12 9 5 9-5"/><path d="m3 17 9 5 9-5"/>',
    calendar: '<rect x="3" y="4.5" width="18" height="16" rx="2.2"/><path d="M3 9.5h18"/><path d="M8 2.5v4"/><path d="M16 2.5v4"/>',
    users: '<circle cx="9" cy="8" r="3.4"/><path d="M3.5 20a5.5 5.5 0 0 1 11 0"/><path d="M16 5.2a3 3 0 0 1 0 5.6"/><path d="M17.5 14.7A5.5 5.5 0 0 1 21 20"/>',
    comment: '<path d="M21 11.5a8.5 8.5 0 0 1-12.6 7.4L3 21l1.9-5.1A8.5 8.5 0 1 1 21 11.5Z"/>',
    shield: '<path d="M12 3l7 3v6c0 4.5-3 8-7 9-4-1-7-4.5-7-9V6z"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3c2.6 2.6 2.6 15.4 0 18"/><path d="M12 3c-2.6 2.6-2.6 15.4 0 18"/>',
    lock: '<rect x="4" y="10" width="16" height="10" rx="2.2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
    check: '<path d="M4 12.5l5 5L20 6.5"/>',
    flag: '<path d="M4 21V4"/><path d="M4 4h13l-2 4 2 4H4"/>',
    chart: '<path d="M3 3v18h18"/><path d="M7 16v-4"/><path d="M12 16V8"/><path d="M17 16v-7"/>',
    file: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0"/><path d="M12 18v3"/>',
    share: '<path d="M12 16V3m-5 5 5-5 5 5M5 13v7h14v-7"/>',
    back: '<path d="M19 12H5"/><path d="M12 19l-7-7 7-7"/>',
    exit: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5"/><path d="M21 12H9"/>',
    close: '<path d="M6 6l12 12"/><path d="M18 6L6 18"/>'
  };
  function vysIcon(name, size = 18) {
    return `<svg class="vys-svg" viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true">${VYS_SVG[name] || VYS_SVG.menu}</svg>`;
  }

  function stageInitial(name) { return (String(name || 'S').trim()[0] || 'S').toUpperCase(); }
  function stageAvatarHTML(stage, cls='vys-avatar') {
    const url = stage?.avatar_url || '';
    const name = stage?.name || 'Stage';
    if (url) return `<div class="${cls}"><img src="${esc(url)}" alt="" onerror="this.style.display='none';this.parentElement.textContent='${esc(stageInitial(name))}'"></div>`;
    return `<div class="${cls}">${esc(stageInitial(name))}</div>`;
  }
  function fmtNum(n) {
    if (n === null || n === undefined || n === '') return '—';
    if (typeof n === 'string') return n; // already formatted, e.g. "1000+"
    const v = Math.max(0, Number(n) || 0);
    // Latin digits + grouping stay consistent with the rest of the app in all languages.
    try { return v.toLocaleString('en-US'); } catch { return String(v); }
  }
  function stagePrimaryLink(stage, settings) {
    const links = settings?.links || stage?.settings?.links || [];
    const first = Array.isArray(links) ? links.find(x => x && (x.url || x.href)) : null;
    let raw = first ? (first.url || first.href) : (settings?.general?.website || stage?.contact_info || '');
    raw = String(raw || '').trim();
    if (!raw) return null;
    // contact_info is free text; never turn an email/phone into a bogus URL.
    const looksLinkable = /^(https?:\/\/|www\.)/i.test(raw) || /^[^\s@]+\.[a-z]{2,}(\/\S*)?$/i.test(raw);
    if (!first && !looksLinkable) return null;
    const label = first && first.label ? first.label : raw.replace(/^https?:\/\//i,'').replace(/\/$/,'');
    const url = /^https?:\/\//i.test(raw) ? raw : 'https://' + raw;
    return { label, url };
  }
  function stageVibe(stage, settings) {
    return (settings?.general?.vibe || settings?.appearance?.vibe || stage?.settings?.vibe || '').toString().trim().slice(0, 80);
  }
  async function fetchStageCounts(stage, posts=null, members=null) {
    const ownerId = stage?.owner_user_id || stage?.owner_id || null;
    const [postRows, followRows, memberRows] = await Promise.all([
      posts
        ? Promise.resolve(posts.filter(p => (p.post_status || 'published') === 'published'))
        : api(`/rest/v1/posts?select=id&stage_id=eq.${encodeURIComponent(stage.id)}&or=(post_status.is.null,post_status.eq.published)&limit=1000`).catch(()=>null),
      ownerId ? api(`/rest/v1/vy_stage_followers?user_id=eq.${encodeURIComponent(ownerId)}&status=eq.active&follower_stage_id=is.null&select=stage_id&limit=1000`).catch(()=>null) : Promise.resolve([]),
      canManageStage(stage) ? (members ? Promise.resolve(members) : fetchMembers(stage.id).catch(()=>null)) : Promise.resolve(null)
    ]);
    // null means "unavailable" (RLS/network), rendered as — instead of a fake 0.
    // A capped answer is marked + rather than presented as an exact count.
    return {
      followers: Math.max(0, Number(stage?.follower_count) || 0),
      following: Array.isArray(followRows) ? (followRows.length >= 1000 ? '1000+' : followRows.length) : null,
      posts: Array.isArray(postRows) ? (postRows.length >= 1000 ? '1000+' : postRows.length) : null,
      members: Array.isArray(memberRows) ? memberRows.filter(m => (m.status || 'active') === 'active').length : null
    };
  }
  function stageProfilePillsHTML(active) {
    const pills = [
      ['all', T('المنشورات','Posts','Publications','Gönderiler')],
      ['photos', T('الصور','Photos','Photos','Fotoğraflar')],
      ['videos', T('الفيديوهات','Videos','Vidéos','Videolar')],
      ['stories', T('القصص','Stories','Stories','Hikâyeler')],
      ['about', T('حول','About','À propos','Hakkında')]
    ];
    return `<div class="vys-profile-pills" role="tablist" aria-label="${esc(T('أقسام الملف','Profile sections','Sections du profil','Profil bölümleri'))}">${pills.map(([k,l])=>`<button type="button" role="tab" aria-selected="${active===k?'true':'false'}" class="vys-pill-btn ${active===k?'active':''}" data-profile-tab="${k}">${esc(l)}</button>`).join('')}</div>`;
  }
  function stageQuickCardHTML(stage, m) {
    const c = m || {};
    const meta = [stage?.category, stage?.country].filter(Boolean).join(' · ');
    const since = stage?.created_at ? new Date(stage.created_at).toLocaleDateString() : '';
    return `<div class="vys-quick"><h4>${esc(T('إحصائيات المسرح','Stage stats','Statistiques de la stage','Stage istatistikleri'))}</h4>
      ${(meta || since) ? `<div class="vys-quick-meta">${meta?`<span>${esc(meta)}</span>`:''}${since?`<span>${esc(T('منذ','Since','Depuis','Tarihinden'))} ${esc(since)}</span>`:''}</div>` : ''}
      <div class="vys-quick-grid">
        <div><b>${esc(fmtNum(c.followers ?? stage?.follower_count ?? 0))}</b><span>${esc(T('متابعون','Followers','Abonnés','Takipçi'))}</span></div>
        <div><b>${esc(fmtNum(c.following))}</b><span>${esc(T('متابَعات','Following','Abonnements','Takip'))}</span></div>
        <div><b>${esc(fmtNum(c.posts))}</b><span>${esc(T('منشورات','Posts','Publications','Gönderi'))}</span></div>
        <div><b>${esc(canManageStage(stage) ? fmtNum(c.members) : '—')}</b><span>${esc(T('الفريق','Team','Équipe','Ekip'))}</span></div>
      </div></div>`;
  }
  async function updateStageNotificationBadge(){
    const badges = document.querySelectorAll('.vy-stage-nav-badge');
    if (!badges.length || !uid()) return;
    try {
      // Stage-scoped unread notifications only (never the personal inbox count).
      const rows = await api(`/rest/v1/notifications?recipient_id=eq.${encodeURIComponent(uid())}&is_read=eq.false&notification_type=like.stage*&select=id&limit=100`).catch(()=>null);
      if (!Array.isArray(rows)) return;
      const count = rows.length;
      badges.forEach(badge => {
        badge.textContent = count > 99 ? '99+' : String(count);
        badge.classList.toggle('hidden', count === 0);
      });
      const mobBadge = document.getElementById('vyStageMobileNotifBadge');
      if (mobBadge) {
        mobBadge.textContent = count > 99 ? '99+' : String(count);
        mobBadge.classList.toggle('hidden', count === 0);
      }
    } catch {}
  }
  function mountStageNotificationBadge(){
    const buttons = [...document.querySelectorAll('[data-page="stages"]')];
    if (!buttons.length) return;
    buttons.forEach(btn => {
      if (btn.querySelector('.vy-stage-nav-badge')) return;
      const b = document.createElement('span');
      b.className = 'badge vy-stage-nav-badge hidden';
      b.setAttribute('aria-hidden','true');
      btn.appendChild(b);
    });
    updateStageNotificationBadge();
  }

  function roleLabel(role) {
    const map = {
      owner: T('المالك','Owner','Owner','Sahip'),
      administrator: T('مدير','Administrator','Administrateur','Administrator'),
      editor: T('محرر','Editor','Editor','Editor'),
      moderator: T('مشرف','Moderator','Moderator','Moderator'),
      analyst: T('محلل','Analyst','Analyste','Analist')
    };
    return map[role] || role || '';
  }
  function roleShort(role) {
    const map = {
      owner: T('مالك','Owner','Owner','Sahip'),
      administrator: T('مدير','Admin','Admin','Admin'),
      editor: T('محرر','Editor','Editor','Editor'),
      moderator: T('مشرف','Mod','Mod','Mod'),
      analyst: T('محلل','Analyst','Analyst','Analist')
    };
    return map[role] || roleLabel(role);
  }
  function typeLabel(type) {
    const map = {
      STAGE: 'VYBORA STAGE',
      CREATOR: 'VYBORA CREATOR',
      BRAND: 'VYBORA BRAND',
      GROUP: 'VYBORA GROUP'
    };
    return map[type] || type;
  }
  function statusLabel(s) {
    const map = {
      active: T('نشط','Active','Actif','Aktif'),
      deactivated: T('متوقف مؤقتًا','Temporarily deactivated','Temporarily deactivated','Temporarily deactivated'),
      deletion_pending: T('بانتظار الحذف','Deletion pending','Suppression en attente','Silme beklemede'),
      deleted: T('محذوفة','Deleted','Deleted','Silindi')
    };
    return map[s] || s;
  }

  async function uploadStageImage(stage, field) {
    if (!can(myRoleFor(stage), 'manage_settings')) {
      toast(T('ليست لديك صلاحية','No permission','Permission refusée','İzin yok'));
      return;
    }
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = async () => {
      const file = input.files && input.files[0];
      if (!file) return;
      const old = document.getElementById(field === 'cover_url' ? 'vyStageCoverCam' : 'vyStageAvatarCam');
      if (old) old.textContent = '…';
      try {
        const url = await BR.uploadMedia(file, 'stages/' + stage.id + '/profile');
        await api(`/rest/v1/vy_stages?id=eq.${encodeURIComponent(stage.id)}`, {
          method: 'PATCH',
          headers: { Prefer: 'return=minimal' },
          body: JSON.stringify({ [field]: url, updated_at: new Date().toISOString() })
        });
        await fetchMyStages();
        toast(T('تم الحفظ','Saved','Enregistré','Kaydedildi'));
        state.viewingStage = { ...stage, [field]: url };
        await renderStageView(stage.id);
      } catch (e) {
        toast(String(e?.message || e));
        if (old) old.textContent = field === 'cover_url' ? '📷' : '📸';
      }
    };
    input.click();
  }
  function myRoleFor(stage) { return activeRole(stage); }

  function openStageShare(stage) {
    const url = location.origin + location.pathname + '#stage=' + encodeURIComponent(stage.id);
    const title = stage.name || 'VYBORA Stage';
    modal(`<div class="modal-head"><h3>${esc(T('مشاركة المنصة','Share stage','Partager la stage','Stage paylaş'))}</h3><button type="button" class="iconbtn" aria-label="Close" onclick="(window.VYBORA_STAGE&&VYBORA_STAGE.closeModal())">✕</button></div>
      <div style="text-align:center;display:grid;gap:10px;justify-items:center">
        <div style="padding:10px;border-radius:16px;background:#fff;max-width:230px">
          <img src="https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(url)}" alt="QR" style="width:200px;height:200px;display:block" onerror="this.style.display='none';this.parentElement.textContent='QR'">
        </div>
        <div class="small muted" style="word-break:break-all;max-width:100%">${esc(url)}</div>
        <div class="vys-link-row" style="justify-content:center">
          <button class="btn" id="vyShareCopy">${esc(T('نسخ الرابط','Copy link','Copier le lien','Bağlantıyı kopyala'))}</button>
          <button class="btn secondary" id="vyShareNative">${esc(T('مشاركة','Share','Partager','Paylaş'))}</button>
        </div>
      </div>`);
    document.getElementById('vyShareCopy').onclick = async () => {
      try { await navigator.clipboard.writeText(url); toast(T('تم نسخ رابط المنصة','Stage link copied','Lien copié','Stage bağlantısı kopyalandı')); }
      catch { prompt(T('انسخ الرابط','Copy link','Copier le lien','Bağlantıyı kopyala'), url); }
    };
    document.getElementById('vyShareNative').onclick = async () => {
      try { if (navigator.share) { await navigator.share({ title, text: '@' + (stage.handle||''), url }); return; } }
      catch {}
      toast(T('المشاركة المباشرة غير متاحة على هذا الجهاز','Native share is not available here','Partage natif indisponible','Yerel paylaşım kullanılamıyor'));
    };
  }

  function openStageMoreMenu(stage, myRole) {
    const manager = !!myRole;
    const canSettings = can(myRole, 'manage_settings');
    const inStageMode = isStageModeActive();
    // Determine if we can show follow/unfollow (always available unless already following/managed)
    const isFollowing = state.followerStatus?.status === 'active';
    const isPending = state.followerStatus?.status === 'pending';
    modal(`<div class="modal-head"><h3>${esc(T('خيارات المسرح','Stage options','Options de la stage','Stage seçenekleri'))}</h3><button type="button" class="iconbtn" aria-label="Close" onclick="(window.VYBORA_STAGE&&VYBORA_STAGE.closeModal())">✕</button></div>
      <div class="vys-list">
        ${manager ? `<button type="button" class="vys-item" data-smm="edit" style="cursor:pointer;width:100%;text-align:start"><div class="meta"><b>${esc(T('تعديل معلومات المسرح','Edit Stage information','Modifier les informations','Stage bilgilerini düzenle'))}</b><span>${esc(T('الاسم، النبذة، الفئة، الخصوصية','Name, bio, category, privacy','Nom, bio, categorie, gizlilik'))}</span></div></button>` : ''}
        ${manager ? `<button type="button" class="vys-item" data-smm="visuals" style="cursor:pointer;width:100%;text-align:start"><div class="meta"><b>${esc(T('تغيير الصورة والغلاف','Change avatar & cover','Changer l’avatar et la couverture','Avatar ve kapağı değiştir'))}</b></div></button>` : ''}
        <button type="button" class="vys-item" data-smm="share" style="cursor:pointer;width:100%;text-align:start"><div class="meta"><b>${esc(T('مشاركة المسرح','Share the Stage','Partager la stage','Stage’i paylaş'))}</b></div></button>
        <button type="button" class="vys-item" data-smm="follow" style="cursor:pointer;width:100%;text-align:start"><div class="meta"><b>${isFollowing ? T('إلغاء المتابعة','Unfollow','Se désabonner','Takibi bırak') : T('متابعة','Follow','Suivre','Takip et')}</b><span>${esc(T('متابعة المسرح','Follow the Stage','Suivre la stage','Stage takip et'))}</span></div></button>
        ${canSettings ? `<button type="button" class="vys-item" data-smm="settings" style="cursor:pointer;width:100%;text-align:start"><div class="meta"><b>${esc(T('إدارة المسرح والإعدادات','Stage management & settings','Gestion et paramètres','Stage yönetimi ve ayarları'))}</b></div></button>` : ''}
        <button type="button" class="vys-item" data-smm="view-as" style="cursor:pointer;width:100%;text-align:start"><div class="meta"><b>${esc(T('عرض المسرح كغيرك','View Stage as others','Voir la stage comme les autres','Diğerleri olarak Stage gör'))}</b></div></button>
        <button type="button" class="vys-item" data-smm="report" style="cursor:pointer;width:100%;text-align:start"><div class="meta"><b>${esc(T('الإبلاغ عن المسرح','Report Stage','Signaler la stage','Stage'i bildir'))}</b></div></button>
        <button type="button" class="vys-item" data-smm="switch" style="cursor:pointer;width:100%;text-align:start"><div class="meta"><b>${esc(T('تبديل الهوية','Switch identity','Changer d’identité','Kimlik değiştir'))}</b></div></button>
        ${inStageMode ? `<button type="button" class="vys-item" data-smm="exit" style="cursor:pointer;width:100%;text-align:start"><div class="meta"><b style="color:#e0596f">${esc(T('العودة إلى الملف الشخصي','Return to Personal Profile','Retour au profil personnel','Kişisel Profile dön'))}</b></div></button>` : ''}
      </div>`);
    document.querySelectorAll('[data-smm]').forEach(b => {
      b.onclick = () => {
        const a = b.dataset.smm;
        closeModal();
        if (a === 'edit') return openEditStage(stage);
        if (a === 'visuals') return selectStageSection(stage, 'settings:appearance');
        if (a === 'share') return openStageShare(stage);
        if (a === 'follow') {
          // Toggle follow/unfollow
          if (isFollowing || isPending) {
            // Unfollow
            toggleFollow(stage).then(() => {
              renderStageView(stage.id);
              toast(T('تم إلغاء المتابعة','Unfollowed','Désabonné','Takip bırakıldı'));
            });
          } else {
            // Follow
            toggleFollow(stage).then(() => {
              renderStageView(stage.id);
              toast(T('تمت المتابعة','Followed','Abonné','Takip edildi'));
            });
          }
        }
        if (a === 'view-as') {
          // View Stage as visitor - render with no management controls
          state.viewingStage = stage;
          state.stageTab = 'overview';
          state.profileTab = 'all';
          renderStageView(stage.id);
        }
        if (a === 'report') {
          // Report Stage
          const reason = prompt(T('سبب الإبلاغ','Report reason','Motif','Bildirim nedeni'), '');
          if (!reason) return;
          // TODO: Implement Stage reporting
          toast(T('تم إرسال البلاغ','Report submitted','Signalement envoyé','Bildirim gönderildi'));
        }
        if (a === 'switch') return openIdentitySwitcher();
        if (a === 'settings') return selectStageSection(stage, 'settings:general');
        if (a === 'exit') return exitStageIdentity();
      };
    });
  }

  // ---------- UI: identity switcher ----------
  function renderIdentityBadge() {
    ensureStyles();
    const mountPoints = [document.getElementById('sideNav')?.parentElement, document.querySelector('.left-side .panel')].filter(Boolean);
    mountPoints.forEach(panel => {
      let box = panel.querySelector('#vyIdentitySwitcher');
      if (!box) {
        box = document.createElement('div');
        box.id = 'vyIdentitySwitcher';
        // insert near profile-mini
        const mini = panel.querySelector('.profile-mini');
        if (mini && mini.parentElement === panel) mini.insertAdjacentElement('afterend', box);
        else panel.prepend(box);
      }
      const active = getActiveStage();
      if (!uid()) { box.innerHTML = ''; return; }
      box.className = 'vys-switcher';
      box.innerHTML = `
        <span class="dot" style="${active ? '' : 'background:#8f86c9;box-shadow:0 0 0 5px rgba(143,134,201,.12)'}"></span>
        <div style="flex:1;min-width:0">
          <div style="font-size:12px;font-weight:900;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(active ? active.name : (BR?.state?.profile?.full_name || 'VYBORA'))}</div>
          <div style="font-size:11px;color:var(--muted)">${active ? esc('@'+(active.handle||'')) + ' · ' + esc(typeLabel(active.stage_type)) : esc(T('أنت تستخدم حسابك الشخصي','You are using your personal account','Vous utilisez votre compte personnel','You are using your personal account'))}</div>
        </div>
        <button type="button" class="btn secondary" id="vyOpenIdentitySwitch" style="padding:8px 10px;font-size:12px">${esc(T('تبديل','Switch','Changer','Switch'))}</button>
      `;
      box.querySelector('#vyOpenIdentitySwitch').onclick = openIdentitySwitcher;
    });
  }

  function openIdentitySwitcher() {
    const meName = BR?.state?.profile?.full_name || BR?.state?.user?.email || 'Personal';
    const active = getActiveStage();
    const stages = state.myStages || [];
    modal(`
      <div class="modal-head"><h3>${esc(T('تبديل الهوية','Switch identity','Switch identity','Switch identity'))}</h3><button type="button" class="iconbtn" aria-label="Close" onclick="(window.VYBORA_STAGE&&VYBORA_STAGE.closeModal())">✕</button></div>
      <p class="muted small">${esc(T('اختر استخدام حسابك الشخصي أو إحدى منصاتك. لن يتم تسجيل خروجك.','Choose whether to use your personal account or one of your stages. You will not be logged out.','Choisissez votre compte personnel ou une de vos stages.','Choose whether to use your personal account or one of your stages. You will not be logged out.'))}</p>
      <div class="vys-list">
        <button type="button" class="vys-item" id="vySwitchPersonal" style="text-align:start;width:100%;cursor:pointer;${!active?'outline:2px solid rgba(114,87,232,.35)':''}">
          <div class="avatar">${esc((meName||'V').trim()[0]||'V')}</div>
          <div class="meta"><b>${esc(meName)}</b><span>${esc(T('الحساب الشخصي','Personal account','Compte personnel','Personal account'))}</span></div>
          ${!active?`<span class="vys-pill">${esc(T('الحالي','Current','Actuel','Current'))}</span>`:''}
        </button>
        ${stages.map(s => `
          <button type="button" class="vys-item" data-switch-stage="${esc(s.id)}" style="text-align:start;width:100%;cursor:pointer;${active?.id===s.id?'outline:2px solid rgba(114,87,232,.35)':''}">
            ${stageAvatarHTML(s,'avatar')}
            <div class="meta"><b>${esc(s.name)}</b><span>@${esc(s.handle||'')} · ${esc(typeLabel(s.stage_type))}</span></div>
            ${active?.id===s.id?`<span class="vys-pill">${esc(T('الحالي','Current','Actuel','Current'))}</span>`:`<span class="small muted">${esc(roleLabel(s._myRole))}</span>`}
          </button>
        `).join('') || `<div class="vys-empty">${esc(T('لا تملك منصة بعد.','You do not have a Stage yet.','You do not have a Stage yet.','You do not have a Stage yet.'))}</div>`}
      </div>
      <div class="modal-actions" style="justify-content:space-between">
        <button type="button" class="btn secondary" id="vyCreateStageFromSwitch">+ ${esc(T('إنشاء VYBORA STAGE','Create VYBORA STAGE','Create VYBORA STAGE','Create VYBORA STAGE'))}</button>
        <button type="button" class="btn ghost" onclick="(window.VYBORA_STAGE&&VYBORA_STAGE.closeModal())">${esc(T('إغلاق','Close','Fermer','Kapat'))}</button>
      </div>
    `);
    document.getElementById('vySwitchPersonal').onclick = () => { closeModal(); exitStageIdentity(); };
    document.querySelectorAll('[data-switch-stage]').forEach(btn => btn.onclick = () => {
      const s = state.myStages.find(x=>x.id===btn.dataset.switchStage); if (!s) return;
      saveActive({type:'stage', stageId:s.id, handle:s.handle, name:s.name});
      closeModal();
      toast(T('تم التبديل إلى المنصة','Switched to stage','Switched to stage','Switched to stage'));
      openStage(s.id);
    });
    document.getElementById('vyCreateStageFromSwitch').onclick = () => { closeModal(); openWizard(); };
  }

  function mountCreateEntryPoints() {
    // More page tile
    const moreGrid = document.querySelector('#morePage .vx-menu-grid');
    if (moreGrid && !moreGrid.querySelector('[data-go="stages"]')) {
      const btn = document.createElement('button');
      btn.className = 'vx-menu-tile';
      btn.dataset.go = 'stages';
      btn.innerHTML = `<span class="vx-menu-icon" style="background:linear-gradient(135deg,rgba(114,87,232,.28),rgba(0,210,255,.18));color:#9f8cff">◈ </span><span><b>${esc('VYBORA STAGE')}</b><small>${esc(T('أنشئ هوية احترافية مستقلة','Create an independent professional identity','Create an independent professional identity','Create an independent professional identity'))}</small></span><span class="vx-chevron">›</span>`;
      btn.onclick = () => navigate('stages');
      moreGrid.insertBefore(btn, moreGrid.firstChild);
    }
    // Profile menu action
    const profileMenu = document.getElementById('profileOptions');
    // side nav link
    const side = document.getElementById('sideNav');
    if (side && !side.querySelector('[data-page="stages"]')) {
      const b = document.createElement('button');
      b.className = 'side-link';
      b.dataset.page = 'stages';
      b.innerHTML = '<span style="font-size:18px">◈ </span><span>VYBORA STAGE</span>';
      b.onclick = () => navigate('stages');
      side.appendChild(b);
    }
  }

  function navigate(page) {
    if (BR && typeof BR.navigate === 'function') return BR.navigate(page);
  }

  // ---------- Stage Mode: the active Stage as an independent account ----------
  function isStageModeActive() { return document.body.classList.contains('vy-stage-mode'); }
  function stageModeStage() { return uid() ? getActiveStage() : null; }

  function mountStageTopIdentity(stage) {
    const actions = document.querySelector('.top-actions');
    if (!actions || !stage) return;
    let el = document.getElementById('vyStageTopIdentity');
    if (!el) {
      el = document.createElement('button');
      el.type = 'button';
      el.id = 'vyStageTopIdentity';
      el.className = 'vy-stage-top-identity';
      el.setAttribute('aria-haspopup', 'menu');
      el.setAttribute('aria-expanded', 'false');
      actions.insertBefore(el, actions.firstChild);
    }
    el.innerHTML = `${stageAvatarHTML(stage, 'vy-stage-top-av')}<span class="vy-stage-top-meta"><b>${esc(stage.name)}</b><small>${esc(typeLabel(stage.stage_type))}</small></span><span class="vys-id-arrow" aria-hidden="true">▾</span>`;
    el.onclick = (e) => { e.preventDefault(); e.stopPropagation(); toggleTopIdentityDropdown(el); };
  }

  function toggleTopIdentityDropdown(anchor) {
    let dd = document.getElementById('vyTopIdentityDropdown');
    if (!dd) {
      dd = document.createElement('div');
      dd.id = 'vyTopIdentityDropdown';
      dd.className = 'vys-id-dropdown hidden';
      dd.setAttribute('role', 'menu');
      document.body.appendChild(dd);
    }
    const open = dd.classList.contains('hidden');
    closeIdentityDropdown();
    if (!open) return;
    dd._anchor = anchor;
    renderIdentityDropdown(dd, 'stage');
    dd.classList.remove('hidden');
    anchor.setAttribute('aria-expanded', 'true');
    placeIdentityDropdown(dd, anchor);
  }

  function stageMobileItems(stage) {
    const canM = canManageStage(stage);
    const items = [
      ['home', 'home', T('الرئيسية','Home','Accueil','Ana Sayfa')],
      ['photos', 'photos', T('الصور','Photos','Photos','Fotoğraflar')],
      ['videos', 'videos', T('الفيديوهات','Videos','Vidéos','Videolar')],
      ['reels', 'sparkles', T('الريلز','Reels','Reels','Reels')],
      ['stories', 'stories', T('القصص','Stories','Stories','Hikâyeler')],
      ['live', 'live', T('البث المباشر','Live','Live','Canlı')],
    ];
    if (canM) {
      items.push(['manage', 'menu', T('الإدارة','Manage','Gérer','Yönet')]);
    } else {
      items.push(['followers', 'users', T('المتابعون','Followers','Abonnés','Takipçi')]);
    }
    return items;
  }
  function mountStageMobileNav(stage) {
    if (!stage) return;
    let bar = document.getElementById('vyStageMobileNav');
    if (!bar) { bar = document.createElement('nav'); bar.id = 'vyStageMobileNav'; bar.className = 'vys-mobile-nav'; bar.setAttribute('aria-label', T('التنقل السريع','Stage navigation','Navigation Stage','Stage gezinme')); document.body.appendChild(bar); }
    const current = state.stageTab || 'overview';
    const currentSocial = current === 'overview' ? (state.profileTab || 'all') : current;
    const manageActive = ['settings','team','verification','reports','insights','logs','backstage','comments','audience','content','media','stories','events','voice','realm','community','ai'].includes(current);
    bar.innerHTML = stageMobileItems(stage).map(([k,ic,l]) => {
      const active = k === 'manage' ? manageActive
        : k === 'home' ? (current === 'overview' && currentSocial === 'all')
        : k === 'videos' ? currentSocial === 'videos'
        : k === 'live' ? current === 'live'
        : k === 'about' ? currentSocial === 'about'
        : k === 'notifications' ? current === 'stage-notifications'
        : false;
      const badge = k === 'notifications' ? `<span class="vys-mobile-badge hidden" id="vyStageMobileNotifBadge" aria-hidden="true"></span>` : '';
      return `<button type="button" data-vys-mobile="${k}" class="${active?'active':''}" aria-label="${esc(l)}" title="${esc(l)}"><span class="ic" aria-hidden="true">${vysIcon(ic, 22)}</span>${badge}</button>`;
    }).join('');
    bar.querySelectorAll('[data-vys-mobile]').forEach(b => {
      b.onclick = () => {
        if (b.dataset.vysMobile === 'manage') return openStageDrawer();
        if (b.dataset.vysMobile === 'live') { state.stageTab = 'live'; return renderStageView(stage.id); }
        goStageSocial(stage, b.dataset.vysMobile);
      };
    });
  }

  function stageSideNavItems(stage) {
    const canM = canManageStage(stage);
    const items = [
      ['home', 'home', T('الرئيسية','Home','Accueil','Ana Sayfa')],
      ['photos', 'photos', T('الصور','Photos','Photos','Fotoğraflar')],
      ['videos', 'videos', T('الفيديوهات','Videos','Vidéos','Videolar')],
      ['reels', 'sparkles', T('الريلز','Reels','Reels','Reels')],
      ['stories', 'stories', T('القصص','Stories','Stories','Hikâyeler')],
      ['live', 'live', T('البث المباشر','Live','Live','Canlı')],
      ['followers', 'users', T('المتابعون','Followers','Abonnés','Takipçi')],
    ];
    if (canM) {
      items.push(['create', 'plus', T('إنشاء منشور','Create post','Créer une publication','Gönderi oluştur')]);
      items.push(['about', 'about', T('حول المسرح','About the Stage','À propos de la stage','Stage hakkında')]);
    } else {
      items.push(['about', 'about', T('حول المسرح','About the Stage','À propos de la stage','Stage hakkında')]);
    }
    items.push(['search', 'search', T('البحث','Search','Rechercher','Ara')]);
    return items;
  }
  function mountStageSideNav(stage) {
    const panel = document.querySelector('.left-side .panel');
    if (!panel || !stage) return;
    let box = document.getElementById('vyStageSideNav');
    if (!box) {
      box = document.createElement('div');
      box.id = 'vyStageSideNav';
      box.className = 'vys-side-nav';
      panel.prepend(box);
    }
    const current = state.stageTab || 'overview';
    const currentSocial = current === 'overview' ? (state.profileTab || 'all') : current;
    const activeOf = (k) => k === 'home' ? (current === 'overview' && currentSocial === 'all')
      : k === 'videos' ? currentSocial === 'videos'
      : k === 'photos' ? currentSocial === 'photos'
      : k === 'live' ? current === 'live'
      : k === 'about' ? currentSocial === 'about'
      : k === 'notifications' ? current === 'stage-notifications'
      : k === 'relationships' ? current === 'b1-relationships'
      : k === 'search' ? current === 'stage-search'
      : false;
    box.innerHTML = stageSideNavItems(stage).map(([k,ic,l]) => `<button type="button" class="vys-side-item ${activeOf(k)?'active':''}" data-vys-side="${k}"><span class="ic" aria-hidden="true">${vysIcon(ic, 18)}</span><span class="lb">${esc(l)}</span></button>`).join('')
      + `<button type="button" class="vys-side-badge" id="vyStageSideBadge">${stageAvatarHTML(stage,'vys-avatar')}<span style="min-width:0"><b>${esc(stage.name)}</b><small><bdi dir="ltr">@${esc(stage.handle||'')}</bdi> · ${esc(typeLabel(stage.stage_type))}</small></span></button>`;
    box.querySelectorAll('[data-vys-side]').forEach(b => {
      b.onclick = () => {
        if (b.dataset.vysSide === 'live') { state.stageTab = 'live'; return renderStageView(stage.id); }
        goStageSocial(stage, b.dataset.vysSide);
      };
    });
    const badge = box.querySelector('#vyStageSideBadge');
    if (badge) badge.onclick = () => openIdentitySwitcher();
  }

  function goStageSocial(stage, dest) {
    if (!stage || !dest) return;
    if (dest === 'create') return openStageComposer(stage);
    if (dest === 'search') state.stageTab = 'stage-search';
    else if (dest === 'notifications') state.stageTab = 'stage-notifications';
    else if (dest === 'relationships') state.stageTab = 'b1-relationships';
    else {
      state.stageTab = 'overview';
      state.profileTab = dest === 'home' ? 'all' : dest;
    }
    renderStageView(stage.id);
    if (window.matchMedia && window.matchMedia('(max-width:899px)').matches) {
      setTimeout(() => document.getElementById('vyStageTabBody')?.scrollIntoView({ behavior:'smooth', block:'start' }), 250);
    }
  }

  // Management lives in its own workspace: the social profile header is never
  // shown around settings, and settings never sit underneath the Stage cover.
  function isStageWorkspaceTab(tab) {
    return !['overview', 'stage-search', 'stage-notifications', undefined, null, ''].includes(tab);
  }

  let _drawerPrevFocus = null;
  function ensureStageDrawerHost() {
    let host = document.getElementById('vyStageDrawerHost');
    if (host) return host;
    host = document.createElement('div');
    host.id = 'vyStageDrawerHost';
    host.innerHTML = `<div class="vys-drawer-overlay" id="vyStageDrawerOverlay"></div>
      <aside class="vys-drawer" id="vyStageDrawer" role="dialog" aria-modal="true" aria-label="${esc(T('إدارة المسرح','Stage Management & Settings','Gestion de la stage','Stage Yönetimi'))}">
        <div class="vys-drawer-body" id="vyStageDrawerBody"></div>
      </aside>`;
    document.body.appendChild(host);
    host.querySelector('#vyStageDrawerOverlay').onclick = closeStageDrawer;
    // Touch swipe-to-close (RTL: swipe right, LTR: swipe left)
    const drawer = host.querySelector('#vyStageDrawer');
    let startX = 0;
    drawer.addEventListener('touchstart', (e) => { startX = e.touches?.[0]?.clientX || 0; }, { passive: true });
    drawer.addEventListener('touchend', (e) => {
      const endX = e.changedTouches?.[0]?.clientX || 0;
      const dx = endX - startX;
      const isRtl = document.documentElement.dir === 'rtl';
      if ((isRtl && dx > 64) || (!isRtl && dx < -64)) closeStageDrawer();
    }, { passive: true });
    return host;
  }
  function openStageDrawer() {
    const stage = state.viewingStage;
    if (!stage || !canManageStage(stage)) return;
    _drawerPrevFocus = document.activeElement;
    const host = ensureStageDrawerHost();
    const body = host.querySelector('#vyStageDrawerBody');
    if (body) syncStageManageChrome(stage, myRoleFor(stage));
    host.querySelector('#vyStageDrawerOverlay').classList.add('open');
    host.querySelector('#vyStageDrawer').classList.add('open');
    setTimeout(() => host.querySelector('#vyStageDrawerClose')?.focus?.(), 60);
  }
  function closeStageDrawer() {
    const host = document.getElementById('vyStageDrawerHost');
    if (!host) return;
    host.querySelector('#vyStageDrawerOverlay')?.classList.remove('open');
    host.querySelector('#vyStageDrawer')?.classList.remove('open');
    try { _drawerPrevFocus?.focus?.(); } catch {}
    _drawerPrevFocus = null;
  }

  function stageManageGroups(myRole) {
    const allowed = (perm) => !perm || can(myRole, perm);
    const groups = [
      { title: T('الرئيسية','Home','Accueil','Ana Sayfa'), items: [
        ['insights', T('لوحة تحكم المسرح','Stage dashboard','Tableau de bord','Stage paneli'), 'dashboard', 'analytics'],
        ['overview', T('ملف المسرح','Stage profile','Profil de la stage','Stage profili'), 'home']
      ]},
      { title: T('الهوية والظهور','Identity & presence','Identité et présence','Kimlik ve görünüm'), items: [
        ['settings:general', T('تعديل معلومات المسرح','Edit Stage info','Informations de la stage','Stage bilgileri'), 'edit', 'manage_settings'],
        ['settings:appearance', T('الصورة والغلاف والمظهر','Profile, cover & theme','Apparence et couverture','Görünüm ve kapak'), 'palette', 'manage_settings'],
        ['ai', T('الذكاء الاصطناعي والردود','AI & auto replies','IA et réponses','Yapay zekâ'), 'sparkles'],
        ['settings:ai', T('إعدادات ذكاء VYBORA','VYBORA AI settings','Paramètres IA','VYBORA AI ayarları'), 'sparkles', 'manage_settings']
      ]},
      { title: T('المحتوى والبث','Content & live','Contenu et live','İçerik ve canlı'), items: [
        ['live', T('البث المباشر','Live streaming','Diffusion en direct','Canlı yayın'), 'live'],
        ['content', T('إدارة المحتوى','Content management','Gestion du contenu','İçerik yönetimi'), 'layers'],
        ['stories', T('القصص','Stories','Stories','Hikâyeler'), 'stories'],
        ['media', T('الوسائط','Media','Médias','Medya'), 'photos'],
        ['events', T('الفعاليات','Events','Événements','Etkinlikler'), 'calendar'],
        ['community', T('المجتمع','Community','Communauté','Topluluk'), 'users'],
        ['voice', T('الصوتيات','Voice drops','Audio','Ses kayıtları'), 'mic'],
        ['realm', 'REALM', 'layers']
      ]},
      { title: T('الجمهور','Audience','Audience','Kitle'), items: [
        ['audience', T('الجمهور والمتابعون','Audience & followers','Audience et abonnés','Kitle ve takipçiler'), 'users', 'moderate'],
        ['b1-relationships', T('العلاقات والمتابعون','Relationships & Followers','Relations et abonnés','İlişkiler ve takipçiler'), 'users'],
        ['comments', T('التعليقات','Comments','Commentaires','Yorumlar'), 'comment', 'moderate']
      ]},
      { title: T('الإعدادات والأمان','Settings & security','Paramètres et sécurité','Ayarlar ve güvenlik'), items: [
        ['team', T('المشرفون والأدوار','Admins & roles','Équipe et rôles','Ekip ve roller'), 'users', 'manage_team'],
        ['settings:privacy', T('الخصوصية والصلاحيات','Privacy & permissions','Confidentialité','Gizlilik'), 'shield', 'manage_settings'],
        ['settings:notifications', T('تفضيلات الإشعارات','Notification preferences','Notifications','Bildirimler'), 'bell', 'manage_settings'],
        ['settings:language', T('اللغة','Language','Langue','Dil'), 'globe', 'manage_settings'],
        ['settings:management', T('إدارة المسرح والأمان','Security & lifecycle','Gestion et sécurité','Güvenlik'), 'lock', 'manage_settings'],
        ['verification', T('التوثيق','Verification','Vérification','Doğrulama'), 'check', 'manage_settings'],
        ['reports', T('البلاغات والاستئنافات','Reports & appeals','Signalements','Şikayetler'), 'flag', 'moderate'],
        ['logs', T('سجل النشاط','Activity log','Journal d’activité','Etkinlik kaydı'), 'file', 'view_backstage'],
        ['backstage', 'Backstage', 'settings', 'view_backstage']
      ]}
    ];
    return groups
      .map(g => ({ ...g, items: g.items.filter(it => allowed(it[3])) }))
      .filter(g => g.items.length);
  }

  function isManageItemActive(key) {
    const [tab, section] = key.split(':');
    if ((state.stageTab || 'overview') !== tab) return false;
    if (tab !== 'settings') return true;
    return (state.stageSettingsSection || 'general') === (section || 'general');
  }

  function stageManageSidebarHTML(stage, myRole, { drawer = false } = {}) {
    const groups = stageManageGroups(myRole);
    return `<div class="vys-drawer-head">
        ${stageAvatarHTML(stage, 'vys-avatar')}
        <div style="min-width:0;flex:1">
          <b style="display:block;font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(stage.name)}</b>
          <div class="small muted" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap"><bdi dir="ltr">@${esc(stage.handle || '')}</bdi> · ${esc(roleLabel(myRole))}</div>
        </div>
        ${drawer
          ? `<button type="button" class="iconbtn" id="vyStageDrawerClose" aria-label="${esc(T('إغلاق','Close','Fermer','Kapat'))}">${vysIcon('close', 18)}</button>`
          : `<span class="vys-chip">${esc(typeLabel(stage.stage_type))}</span>`}
      </div>
      ${groups.map(g => `<div class="vys-manage-group">
        <h5>${esc(g.title)}</h5>
        ${g.items.map(([key, label, ic]) => `<button type="button" class="vys-manage-item ${isManageItemActive(key) ? 'active' : ''}" data-vys-nav="${esc(key)}"><span class="ic" aria-hidden="true">${vysIcon(ic, 17)}</span><span class="lb">${esc(label)}</span></button>`).join('')}
      </div>`).join('')}
      <div class="vys-manage-group" style="margin-top:8px">
        <button type="button" class="vys-manage-item vys-manage-exit" data-vys-nav="exit-personal"><span class="ic" aria-hidden="true">${vysIcon('exit', 17)}</span><span class="lb">${esc(T('العودة إلى الملف الشخصي','Return to Personal Profile','Retour au profil personnel','Kişisel Profile dön'))}</span></button>
      </div>`;
  }

  function bindStageManageNav(scope, stage) {
    if (!scope) return;
    scope.querySelectorAll('[data-vys-nav]').forEach(btn => {
      btn.onclick = () => selectStageSection(stage, btn.dataset.vysNav);
    });
    const close = scope.querySelector('#vyStageDrawerClose');
    if (close) close.onclick = closeStageDrawer;
  }

  function syncStageManageChrome(stage, myRole) {
    if (!stage) return;
    const side = document.getElementById('vyStageManageSide');
    if (side) { side.innerHTML = stageManageSidebarHTML(stage, myRole); bindStageManageNav(side, stage); }
    const host = ensureStageDrawerHost();
    const body = host.querySelector('#vyStageDrawerBody');
    if (body) { body.innerHTML = stageManageSidebarHTML(stage, myRole, { drawer: true }); bindStageManageNav(body, stage); }
  }

  function selectStageSection(stage, key) {
    if (!stage || !key) return;
    if (key === 'exit-personal') { closeStageDrawer(); return exitStageIdentity(); }
    if (key === 'manage') return openStageDrawer();
    const [tab, section] = key.split(':');
    state.stageTab = tab;
    if (section) state.stageSettingsSection = section;
    closeStageDrawer();
    renderStageView(stage.id);
    if (window.matchMedia && window.matchMedia('(max-width:899px)').matches) {
      setTimeout(() => document.getElementById('vyStageTabBody')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 250);
    }
  }

  function syncStageChrome() {
    const stage = stageModeStage();
    if (!stage) { teardownStageChrome(); return false; }
    if (!document.body.classList.contains('vy-stage-mode')) {
      const cur = BR?.state?.page;
      state._personalPageBeforeStage = (cur && cur !== 'stageView') ? cur : 'profile';
    }
    document.body.classList.add('vy-stage-mode');
    mountStageTopIdentity(stage);
    mountStageSideNav(stage);
    mountStageMobileNav(stage);
    return true;
  }

  function enterActiveStageIfNeeded() {
    if (!syncStageChrome()) return;
    const stage = getActiveStage();
    if (!stage) return;
    if (BR?.state?.page === 'stageView' && state.viewingStageId) return;
    openStage(stage.id);
  }

  function teardownStageChrome() {
    document.body.classList.remove('vy-stage-mode');
    document.getElementById('vyStageTopIdentity')?.remove();
    document.getElementById('vyTopIdentityDropdown')?.remove();
    document.getElementById('vyStageMobileNav')?.remove();
    document.getElementById('vyStageSideNav')?.remove();
    closeStageDrawer();
    document.getElementById('vyStageDrawerHost')?.remove();
  }

  function exitStageIdentity() {
    const wasStage = isStageModeActive();
    const backPage = state._personalPageBeforeStage || 'profile';
    state._personalPageBeforeStage = null;
    saveActive({ type: 'personal', stageId: null });
    teardownStageChrome();
    try { if (BR && BR.state) BR.state.viewingProfile = null; } catch {}
    navigate(backPage);
    try { if (typeof window.vyRenderOwnProfilePatch === 'function' && backPage === 'profile') window.vyRenderOwnProfilePatch(); } catch {}
    if (wasStage) toast(T('تم التبديل إلى الحساب الشخصي','Switched to personal account','Switched to personal account','Switched to personal account'));
  }

  // ---------- Pages ----------
  function ensureStagePages() {
    const main = document.querySelector('#appView .main');
    if (!main) return;
    if (!document.getElementById('stagesPage')) {
      const s = document.createElement('section');
      s.id = 'stagesPage';
      s.className = 'page';
      s.innerHTML = `<div id="vyStagesRoot"></div>`;
      main.appendChild(s);
    }
    if (!document.getElementById('stageViewPage')) {
      const s = document.createElement('section');
      s.id = 'stageViewPage';
      s.className = 'page';
      s.innerHTML = `<div id="vyStageViewRoot"></div>`;
      main.appendChild(s);
    }
  }

  function renderStagesHome() {
    ensureStyles();
    const root = document.getElementById('vyStagesRoot'); if (!root) return;
    const active = getActiveStage();
    root.innerHTML = `
      <div class="vys-hero">
        <div class="vys-cover" style="background:radial-gradient(circle at 20% 20%,rgba(0,220,255,.24),transparent 28%),radial-gradient(circle at 80% 0%,rgba(114,87,232,.6),transparent 35%),linear-gradient(140deg,#0b0914,#1a1434 55%,#0a1018)">
          <div style="padding:18px;display:flex;justify-content:space-between;gap:10px;align-items:flex-start">
            <div>
              <div class="vys-badge cyan" style="display:inline-flex;margin-bottom:10px">VYBORA STAGE</div>
              <h2 style="margin:0;font-size:30px;line-height:1.1">${esc(T('هويتك الاحترافية، بشكل مستقل','Your professional identity, independently','Your professional identity, independently','Your professional identity, independently'))}</h2>
              <p style="margin:10px 0 0;max-width:640px;color:#cbc4ee;font-size:14px;line-height:1.7">${esc(T('أنشئ منصة احترافية مرتبطة بحسابك الشخصي دون إنشاء حساب جديد. املك عدة منصات وأدرها من مكان واحد.','Create a professional stage linked to your personal account without creating a new account. Own multiple stages and manage them from one place.','Create a professional stage linked to your personal account without creating a new account. Own multiple stages and manage them from one place.','Create a professional stage linked to your personal account without creating a new account. Own multiple stages and manage them from one place.'))}</p>
            </div>
            <button type="button" class="vys-btn primary" id="vyOpenStageWizard">+ ${esc(T('إنشاء VYBORA STAGE','Create VYBORA STAGE','Create VYBORA STAGE','Create VYBORA STAGE'))}</button>
          </div>
        </div>
        <div style="padding:0 18px 18px">
          <div class="vys-stats">
            <div class="vys-stat"><b>${esc(String(state.myStages.length))}</b><span>${esc(T('منصاتي','My stages','Mes stages','Sahnelerim'))}</span></div>
            <div class="vys-stat"><b>${esc(active?T('منصة','Stage','Stage','Stage'):T('شخصي','Personal','Personnel','Personal'))}</b><span>${esc(T('الهوية الحالية','Current identity','Current identity','Current identity'))}</span></div>
            <div class="vys-stat"><b>${esc(String(state.myStages.filter(s=>s._myRole==='owner').length))}</b><span>${esc(T('أملكها أنا','Owned by me','Owned by me','Owned by me'))}</span></div>
            <div class="vys-stat"><b>${esc(String(state.myStages.filter(s=>s._myRole && s._myRole!=='owner').length))}</b><span>${esc(T('أديرها أنا','Managed by me','Managed by me','Managed by me'))}</span></div>
          </div>
        </div>
      </div>

      <div class="card right-card" style="margin-top:16px">
        <div class="page-head"><h3 style="margin:0">${esc(T('منصاتي','My Stages','Mes Stages','Sahnelerim'))}</h3><button class="btn secondary" id="vyRefreshStages">${esc(T('تحديث','Refresh','Actualiser','Yenile'))}</button></div>
        <div class="vys-list" id="vyMyStagesList">
          ${state.myStages.length ? state.myStages.map(s => `
            <div class="vys-item">
              ${stageAvatarHTML(s,'avatar')}
              <div class="meta">
                <b>${esc(s.name)} ${s.is_verified?'<span class="vx-verified" role="img" aria-label="Verified" title="Verified"></span>':''}</b>
                <span>@${esc(s.handle||'')} · ${esc(typeLabel(s.stage_type))} · ${esc(roleLabel(s._myRole))}</span>
                <span style="margin-top:4px">${esc(statusLabel(s.status))} · ${esc(String(s.follower_count||0))} ${esc(T('متابع','followers','followers','followers'))}</span>
              </div>
              <div style="display:flex;gap:6px;flex-wrap:wrap">
                <button class="btn secondary" data-open-stage="${esc(s.id)}">${esc(T('فتح','Open','Ouvrir','Open'))}</button>
                <button class="btn ghost" data-switch-stage="${esc(s.id)}">${esc(T('تبديل','Switch','Basculer','Switch'))}</button>
                ${s._myRole==='owner' ? `<button class="btn ghost" data-ownership-stage="${esc(s.id)}">🔐 ${esc(T('الملكية','Ownership','Propriété','Sahiplik'))}</button>` : ''}
              </div>
            </div>
          `).join('') : `<div class="vys-empty">${esc(T('لا توجد منصات بعد. ابدأ بإنشاء منصتك الاحترافية الأولى.','No stages yet. Start your first professional Stage.','Aucune stage pour le moment.','No stages yet. Start your first professional Stage.'))}</div>`}
        </div>
      </div>

      <div class="vys-grid" style="margin-top:16px">
        <div class="vys-card">
          <h3 style="margin:0 0 8px">${esc(T('لماذا VYBORA STAGE؟','Why VYBORA STAGE?','Pourquoi VYBORA STAGE ?','Neden VYBORA STAGE?'))}</h3>
          <div class="small muted" style="line-height:1.8">
            <div>• ${esc(T('هوية احترافية مستقلة','Independent professional identity','Independent professional identity','Independent professional identity'))}</div>
            <div>• ${esc(T('منصات متعددة تحت حساب واحد','Multiple stages under one account','Plusieurs stages avec un seul compte','Tek hesapla birden fazla stage'))}</div>
            <div>• ${esc(T('أدوار الفريق وصلاحياته','Team roles and permissions','Team roles and permissions','Ekip rolleri ve izinler'))}</div>
            <div>• ${esc(T('متابعون وخصوصية مستقلون','Independent followers and privacy','Independent followers and privacy','Independent followers and privacy'))}</div>
          </div>
        </div>
        <div class="vys-card">
          <h3 style="margin:0 0 8px">${esc(T('أنواع المنصات','Stage types','Types de stage','Stage types'))}</h3>
          <div class="vys-list">
            <div class="vys-item"><div class="meta"><b>VYBORA STAGE</b><span>${esc(T('حضور احترافي عام','General professional presence','General professional presence','General professional presence'))}</span></div></div>
            <div class="vys-item"><div class="meta"><b>VYBORA CREATOR</b><span>${esc(T('للمبدعين','For creators','For creators','For creators'))}</span></div></div>
            <div class="vys-item"><div class="meta"><b>VYBORA BRAND</b><span>${esc(T('للشركات والعلامات التجارية','For businesses and brands','Pour marques','For businesses and brands'))}</span></div></div>
            <div class="vys-item"><div class="meta"><b>VYBORA GROUP</b><span>${esc(T('للمجتمعات والفرق','For communities and teams','For communities and teams','For communities and teams'))}</span></div></div>
          </div>
        </div>
      </div>
    `;
    root.querySelector('#vyOpenStageWizard').onclick = openWizard;
    root.querySelector('#vyRefreshStages').onclick = async ()=>{ await fetchMyStages(); renderStagesHome(); };
    root.querySelectorAll('[data-open-stage]').forEach(b=>b.onclick=()=>openStage(b.dataset.openStage));
    root.querySelectorAll('[data-switch-stage]').forEach(b=>b.onclick=()=>{
      const s=state.myStages.find(x=>x.id===b.dataset.switchStage); if(!s) return;
      saveActive({type:'stage',stageId:s.id,handle:s.handle,name:s.name}); renderStagesHome(); toast(T('تم التبديل','Switched','Switched','Switched'));
    });
    root.querySelectorAll('[data-ownership-stage]').forEach(b=>b.onclick=()=>{
      const s=state.myStages.find(x=>x.id===b.dataset.ownershipStage); if(s) openStageOwnershipModal(s);
    });
  }

  function openStageOwnershipModal(stage) {
    if (!stage || rawStageRole(stage) !== 'owner') {
      return toast(T('متاح لمالك المسرح فقط','Available to Stage owner only','Réservé au propriétaire','Yalnızca sahibe açıktır'));
    }
    const verifyPassword = async (pass) => {
      const email = BR?.state?.user?.email;
      if (!email) throw new Error(T('تعذر التحقق من البريد الإلكتروني','Email unavailable','E-mail indisponible','E-posta bulunamadı'));
      if (!pass) throw new Error(T('أدخل كلمة مرور حسابك الشخصي للتحقق','Enter your personal account password to verify','Entrez votre mot de passe','Doğrulamak için şifrenizi girin'));
      await BR.auth('token?grant_type=password', { email, password: pass });
    };
    modal(`
      <div class="modal-head"><h3>🔐 ${esc(T('إدارة ملكية المسرح','Stage Ownership','Propriété de la Stage','Stage Sahipliği'))}</h3><button type="button" class="iconbtn" aria-label="Close" onclick="(window.VYBORA_STAGE&&VYBORA_STAGE.closeModal())">✕</button></div>
      <p class="small muted">${esc(T('من الحساب الشخصي، يمكنك فقط نقل الملكية أو فصل الارتباط أو حذف المسرح. جميع إعدادات ومحتوى المسرح تُدار حصرياً من داخل المسرح نفسه.','From your personal account, you may only transfer ownership, disconnect, or delete this Stage. All Stage settings and content are managed exclusively inside the Stage.','Depuis votre compte personnel, vous pouvez uniquement transférer, dissocier ou supprimer cette Stage.','Kişisel hesaptan yalnızca sahiplik devri, bağlantıyı kesme veya silme yapılabilir.'))}</p>
      <div class="vys-field"><label>${esc(T('كلمة مرور حسابك الشخصي (مطلوبة للتحقق)','Your personal password (required for verification)','Mot de passe personnel (requis)','Kişisel şifreniz (doğrulama için gerekli)'))}</label><input id="vyOwnPass" type="password" autocomplete="current-password" placeholder="••••••••"></div>
      <hr style="border:none;border-top:1px solid var(--line);margin:12px 0">
      <div class="vys-field"><label>${esc(T('نقل الملكية إلى (UUID المستخدم المستلم)','Transfer ownership to (recipient User UUID)','Transférer à (UUID utilisateur)','Sahipliği devret (Alıcı Kullanıcı UUID)'))}</label><input id="vyOwnTransferTo" dir="ltr" placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"></div>
      <div class="modal-actions" style="justify-content:flex-start;flex-wrap:wrap;gap:8px;margin-bottom:14px">
        <button type="button" class="btn secondary" id="vyOwnTransferBtn">↗ ${esc(T('بدء نقل الملكية','Transfer ownership','Transférer','Sahipliği devret'))}</button>
        <button type="button" class="btn secondary" id="vyOwnDisconnectBtn">⛓️‍💥 ${esc(T('فصل عن الحساب الشخصي','Disconnect from account','Dissocier du compte','Hesaptan ayır'))}</button>
      </div>
      <hr style="border:none;border-top:1px solid var(--line);margin:12px 0">
      <div class="vys-field"><label>${esc(T('اكتب معرف المسرح للتأكيد قبل الحذف:','Type Stage handle to confirm deletion:','Saisissez l’identifiant pour supprimer :','Silmek için Stage kullanıcı adını yazın:'))} <b dir="ltr">@${esc(stage.handle||'')}</b></label><input id="vyOwnDeleteHandle" dir="ltr" placeholder="@${esc(stage.handle||'')}"></div>
      <div class="modal-actions" style="justify-content:flex-start">
        <button type="button" class="btn danger" id="vyOwnDeleteBtn">🗑 ${esc(T('حذف المسرح نهائياً','Delete Stage','Supprimer la Stage','Stage’i sil'))}</button>
      </div>
    `);
    document.getElementById('vyOwnTransferBtn').onclick = async () => {
      const btn = document.getElementById('vyOwnTransferBtn');
      const pass = document.getElementById('vyOwnPass')?.value || '';
      const to = document.getElementById('vyOwnTransferTo')?.value?.trim() || '';
      if (!/^[0-9a-f-]{20,}$/i.test(to)) return toast(T('UUID غير صالح','Invalid UUID','UUID invalide','Geçersiz UUID'));
      if (to === uid()) return toast(T('لا يمكنك النقل لنفسك','Cannot transfer to yourself','Impossible de transférer à vous-même','Kendinize devredemezsiniz'));
      btn.disabled = true;
      try {
        await verifyPassword(pass);
        if (!await (BR.vyConfirm ? BR.vyConfirm(T('بدء طلب نقل الملكية؟','Start ownership transfer request?','Démarrer le transfert ?','Transfer başlatılsın mı?')) : confirm('Start ownership transfer?'))) { btn.disabled = false; return; }
        await api('/rest/v1/vy_stage_ownership_transfers', {
          method: 'POST',
          headers: { Prefer: 'return=minimal' },
          body: JSON.stringify({ stage_id: stage.id, from_user_id: uid(), to_user_id: to, status: 'pending' })
        });
        closeModal();
        toast(T('تم إنشاء طلب نقل الملكية','Ownership transfer request created','Demande de transfert créée','Transfer isteği oluşturuldu'));
      } catch (e) { toast(String(e?.message || e)); btn.disabled = false; }
    };
    document.getElementById('vyOwnDisconnectBtn').onclick = async () => {
      const btn = document.getElementById('vyOwnDisconnectBtn');
      const pass = document.getElementById('vyOwnPass')?.value || '';
      btn.disabled = true;
      try {
        await verifyPassword(pass);
        if (!await (BR.vyConfirm ? BR.vyConfirm(T('هل أنت متأكد من فصل هذا المسرح عن حسابك الشخصي؟','Are you sure you want to disconnect this Stage from your personal account?','Dissocier cette Stage de votre compte ?','Bu Stage’i kişisel hesabınızdan ayırmak istiyor musunuz?')) : confirm('Disconnect Stage?'))) { btn.disabled = false; return; }
        await api('/rest/v1/rpc/vybora_stage_disconnect_owner', {
          method: 'POST',
          body: JSON.stringify({ p_stage_id: stage.id })
        });
        if (state.active.type === 'stage' && state.active.stageId === stage.id) {
          saveActive({ type: 'personal', stageId: null });
        }
        closeModal();
        await fetchMyStages();
        renderStagesHome();
        toast(T('تم فصل المسرح عن حسابك الشخصي','Stage disconnected from your personal account','Stage dissociée','Stage hesaptan ayrıldı'));
      } catch (e) { toast(String(e?.message || e)); btn.disabled = false; }
    };
    document.getElementById('vyOwnDeleteBtn').onclick = async () => {
      const btn = document.getElementById('vyOwnDeleteBtn');
      const pass = document.getElementById('vyOwnPass')?.value || '';
      const typed = (document.getElementById('vyOwnDeleteHandle')?.value || '').trim().replace(/^@/, '').toLowerCase();
      if (typed !== String(stage.handle || '').toLowerCase()) {
        return toast(T('معرف المسرح غير متطابق','Stage handle does not match','Identifiant incorrect','Kullanıcı adı eşleşmiyor'));
      }
      btn.disabled = true;
      try {
        await verifyPassword(pass);
        if (!await (BR.vyConfirm ? BR.vyConfirm(T('تأكيد نهائي: هل تريد حذف هذا المسرح؟','Final confirmation: delete this Stage?','Confirmation finale : supprimer cette Stage ?','Son onay: bu Stage silinsin mi?')) : confirm('Delete Stage?'))) { btn.disabled = false; return; }
        try {
          await api('/rest/v1/rpc/vybora_stage_delete_owned', {
            method: 'POST',
            body: JSON.stringify({ p_stage_id: stage.id })
          });
        } catch {
          await api(`/rest/v1/vy_stages?id=eq.${encodeURIComponent(stage.id)}`, {
            method: 'PATCH',
            headers: { Prefer: 'return=minimal' },
            body: JSON.stringify({ status: 'deleted', deleted_at: new Date().toISOString(), updated_at: new Date().toISOString() })
          });
        }
        if (state.active.type === 'stage' && state.active.stageId === stage.id) {
          saveActive({ type: 'personal', stageId: null });
        }
        closeModal();
        await fetchMyStages();
        renderStagesHome();
        toast(T('تم حذف المسرح','Stage deleted','Stage supprimée','Stage silindi'));
      } catch (e) { toast(String(e?.message || e)); btn.disabled = false; }
    };
  }
  // ---------- Wizard ----------
  function openWizard() {
    state.wizard = { step: 1, data: defaultWizard() };
    renderWizard();
  }

  function wizardStepLabel(n) {
    const labels = [
      T('النوع','Type','Type','Type'),
      T('معلومات','Info','Infos','Bilgi'),
      T('العناصر البصرية','Visuals','Visuel','Visuals'),
      T('الخصوصية','Privacy','Privacy','Gizlilik'),
      T('مراجعة','Review','Review','Review')
    ];
    return labels[n-1] || '';
  }

  function renderWizard() {
    ensureStyles();
    const w = state.wizard; const d = w.data;
    const step = w.step;
    const steps = [1,2,3,4,5].map(n=>`<span class="vys-step ${n===step?'active':''}">${n}. ${esc(wizardStepLabel(n))}</span>`).join('');

    let body = '';
    if (step === 1) {
      body = `
        <p class="muted small">${esc(T('اختر نوع المنصة المناسب لك. يمكنك إنشاء منصات أخرى لاحقًا.','Choose the stage type that fits you. You can create more stages later.','Choisissez le type de stage.','Choose the stage type that fits you. You can create more stages later.'))}</p>
        <div class="vys-type-grid">
          ${STAGE_TYPES.map(tp => `
            <button type="button" class="vys-type ${d.stage_type===tp?'selected':''}" data-w-type="${tp}">
              <b>${esc(typeLabel(tp))}</b>
              <span class="small muted">${esc(tp==='CREATOR'?T('للمبدعين وصنّاع المحتوى','For creators and content makers','For creators and content makers','For creators and content makers'):tp==='BRAND'?T('للشركات والعلامات التجارية','For businesses and brands','Pour entreprises/marques','For businesses and brands'):tp==='GROUP'?T('للمجتمع أو الفريق أو المشروع','For a community, team, or project','For a community, team, or project','For a community, team, or project'):T('حضور احترافي مرن','A flexible professional presence','A flexible professional presence','A flexible professional presence'))}</span>
            </button>`).join('')}
        </div>`;
    } else if (step === 2) {
      body = `
        <div class="vys-form-grid">
          <div class="vys-field"><label>${esc(T('اسم المنصة','Stage name','Nom de la stage','Stage name'))} *</label><input id="vwName" value="${esc(d.name)}" maxlength="80" placeholder="${esc(T('مثال: Adlane Studio','Example: Adlane Studio','Ex: Adlane Studio','Example: Adlane Studio'))}"></div>
          <div class="vys-field"><label>${esc(T('معرف فريد','Unique username','Unique username','Unique username'))} *</label><input id="vwHandle" value="${esc(d.handle)}" maxlength="40" placeholder="adlane.studio" dir="ltr"></div>
        </div>
        <div class="vys-form-grid">
          <div class="vys-field"><label>${esc(T('الفئة','Category','Category','Kategori'))}</label><input id="vwCategory" value="${esc(d.category)}" placeholder="${esc(T('موسيقى، تقنية، أعمال...','Music, tech, business...','Musique, tech, business...','Music, tech, business...'))}"></div>
          <div class="vys-field"><label>${esc(T('الدولة / الموقع','Country / location','Pays / lieu','Country / location'))}</label><input id="vwCountry" value="${esc(d.country)}"></div>
        </div>
        <div class="vys-field"><label>${esc(T('وصف قصير','Short description','Description courte','Short description'))}</label><input id="vwDesc" value="${esc(d.description)}" maxlength="140" placeholder="${esc(T('وصف واضح من سطر واحد','A clear one-line description','Une description claire','A clear one-line description'))}"></div>
        <div class="vys-field"><label>${esc(T('النبذة الكاملة','Full bio','Full bio','Tam biyografi'))}</label><textarea id="vwBio" placeholder="${esc(T('اكتب نبذة احترافية...','Write a professional bio...','Write a professional bio...','Write a professional bio...'))}">${esc(d.bio)}</textarea></div>
        <div class="vys-field"><label>${esc(T('معلومات التواصل (اختياري)','Contact info (optional)','Contact (optionnel)','Contact info (optional)'))}</label><input id="vwContact" value="${esc(d.contact_info)}" placeholder="email / website / phone"></div>
        <div class="vys-inline-note">${esc(T('يُستخدم المعرف في الرابط ويجب أن يكون فريدًا.','The username is used in the link and must be unique.','The username is used in the link and must be unique.','The username is used in the link and must be unique.'))}</div>
      `;
    } else if (step === 3) {
      body = `
        <div class="vys-form-grid">
          <div>
            <div class="vys-field"><label>${esc(T('صورة الملف','Profile image','Image de profil','Profil resmi'))}</label><input id="vwAvatarFile" type="file" accept="image/*"></div>
            <div class="vys-field"><label>${esc(T('صورة الغلاف','Cover image','Image de couverture','Kapak resmi'))}</label><input id="vwCoverFile" type="file" accept="image/*"></div>
            <div class="vys-field"><label>${esc(T('لون المنصة','Stage color','Couleur','Renk'))}</label><div style="display:flex;gap:10px;align-items:center"><input id="vwColor" type="color" value="${esc(d.theme_color||'#7257e8')}" style="width:56px;height:44px;padding:4px"><input id="vwColorText" value="${esc(d.theme_color||'#7257e8')}" dir="ltr"></div></div>
            <div class="vys-field"><label>${esc(T('السمة البصرية','Visual theme','Visual theme','Visual theme'))}</label><select id="vwTheme"><option value="cinematic" ${d.theme_mode==='cinematic'?'selected':''}>Cinematic</option><option value="crystal" ${d.theme_mode==='crystal'?'selected':''}>Crystal</option><option value="minimal" ${d.theme_mode==='minimal'?'selected':''}>Minimal</option></select></div>
          </div>
          <div>
            <label style="font-size:12px;font-weight:800;display:block;margin-bottom:8px">${esc(T('معاينة الهوية','Identity preview','Identity preview','Identity preview'))}</label>
            <div class="vys-preview">
              <div class="p-cover" id="vwPrevCover" style="${d.cover_url?`background-image:url('${esc(d.cover_url)}')`:''}"></div>
              <div class="p-body">
                <div class="p-av" id="vwPrevAvatar">${d.avatar_url?`<img src="${esc(d.avatar_url)}" alt="">`:esc(stageInitial(d.name||'S'))}</div>
                <div style="margin-top:10px;font-weight:900;font-size:18px" id="vwPrevName">${esc(d.name||T('اسم المنصة','Stage name','Nom','Ad'))}</div>
                <div style="font-size:12px;color:#b8b1dd" id="vwPrevHandle">@${esc(d.handle||'username')}</div>
                <div style="margin-top:8px;display:flex;gap:6px;flex-wrap:wrap"><span class="vys-badge accent" id="vwPrevType">${esc(typeLabel(d.stage_type))}</span><span class="vys-badge cyan">${esc(d.category||T('الفئة','Category','Category','Kategori'))}</span></div>
              </div>
            </div>
            <div class="vys-inline-note">${esc(T('يمكنك تعديل العناصر البصرية لاحقًا من إعدادات المنصة.','You can edit visuals later from stage settings.','Vous pourrez modifier cela plus tard.','You can edit visuals later from stage settings.'))}</div>
          </div>
        </div>
      `;
    } else if (step === 4) {
      body = `
        <div class="vys-form-grid">
          <div class="vys-field"><label>${esc(T('ظهور المنصة','Stage visibility','Stage visibility','Stage visibility'))}</label><select id="vwVisibility"><option value="public" ${d.visibility==='public'?'selected':''}>${esc(T('عام','Public','Publique','Public'))}</option><option value="private" ${d.visibility==='private'?'selected':''}>${esc(T('خاص','Private','Private','Gizli'))}</option></select></div>
          <div class="vys-field"><label>${esc(T('من يمكنه المتابعة','Who can follow','Qui peut suivre','Kim takip edebilir'))}</label><select id="vwFollow"><option value="public" ${d.allow_follow==='public'?'selected':''}>${esc(T('أي شخص','Anyone','Tout le monde','Herkes'))}</option><option value="approval" ${d.allow_follow==='approval'?'selected':''}>${esc(T('يتطلب موافقة (المراحل القادمة)','Approval required (next phases)','Approbation requise','Onay gerekli'))}</option></select></div>
          <div class="vys-field"><label>${esc(T('من يمكنه التعليق','Who can comment','Qui peut commenter','Kim yorum yapabilir'))}</label><select id="vwComments"><option value="public" ${d.allow_comments==='public'?'selected':''}>${esc(T('الجميع','Everyone','Tout le monde','Herkes'))}</option><option value="followers" ${d.allow_comments==='followers'?'selected':''}>${esc(T('متابع','Followers','Followers','Followers'))}</option><option value="none" ${d.allow_comments==='none'?'selected':''}>${esc(T('لا أحد','No one','Personne','No one'))}</option></select></div>
          <div class="vys-field"><label>${esc(T('من يمكنه الإشارة','Who can mention','Qui peut mentionner','Kim bahsedebilir'))}</label><select id="vwMentions"><option value="public" ${d.allow_mentions==='public'?'selected':''}>${esc(T('الجميع','Everyone','Tout le monde','Herkes'))}</option><option value="followers" ${d.allow_mentions==='followers'?'selected':''}>${esc(T('متابع','Followers','Followers','Followers'))}</option><option value="none" ${d.allow_mentions==='none'?'selected':''}>${esc(T('لا أحد','No one','Personne','No one'))}</option></select></div>
          <div class="vys-field"><label>${esc(T('من يمكنه المراسلة','Who can message','Qui peut envoyer un message','Kim mesaj atabilir'))}</label><select id="vwMessages"><option value="public" ${d.allow_messages==='public'?'selected':''}>${esc(T('الجميع','Everyone','Tout le monde','Herkes'))}</option><option value="followers" ${d.allow_messages==='followers'?'selected':''}>${esc(T('متابع','Followers','Followers','Followers'))}</option><option value="none" ${d.allow_messages==='none'?'selected':''}>${esc(T('لا أحد','No one','Personne','No one'))}</option></select></div>
          <div class="vys-field"><label>${esc(T('خصوصية المنشور الافتراضية','Default post visibility','Default post visibility','Default post visibility'))}</label><select id="vwPostVis"><option value="public" ${d.default_post_visibility==='public'?'selected':''}>${esc(T('عام','Public','Publique','Public'))}</option><option value="followers" ${d.default_post_visibility==='followers'?'selected':''}>${esc(T('متابع','Followers','Followers','Followers'))}</option><option value="private" ${d.default_post_visibility==='private'?'selected':''}>${esc(T('أنا فقط (خاص)','Only me (private)','Moi uniquement','Sadece ben'))}</option></select></div>
        </div>
        <div class="vys-inline-note">${esc(T('هذه إعدادات أولية يمكنك تغييرها لاحقًا من Backstage.','These are initial settings. You can change them later from Backstage.','These are initial settings. You can change them later from Backstage.','These are initial settings. You can change them later from Backstage.'))}</div>
      `;
    } else if (step === 5) {
      body = `
        <p class="muted small">${esc(T('راجع قبل الإنشاء. ستُربط المنصة بحسابك الشخصي الحالي.','Review before creating. The stage will be linked to your current personal account.','Review before creating. The stage will be linked to your current personal account.','Review before creating. The stage will be linked to your current personal account.'))}</p>
        <div class="vys-preview" style="margin-bottom:14px">
          <div class="p-cover" style="${d.cover_url?`background-image:url('${esc(d.cover_url)}')`:''}"></div>
          <div class="p-body">
            <div class="p-av">${d.avatar_url?`<img src="${esc(d.avatar_url)}" alt="">`:esc(stageInitial(d.name||'S'))}</div>
            <div style="margin-top:10px;font-weight:900;font-size:18px">${esc(d.name||'-')}</div>
            <div style="font-size:12px;color:#b8b1dd">@${esc(d.handle||'-')} · ${esc(typeLabel(d.stage_type))}</div>
            <div style="margin-top:8px;color:#ddd7ff;font-size:13px">${esc(d.description||'')}</div>
          </div>
        </div>
        <div class="vys-card" style="padding:0 14px">
          ${kv(T('النوع','Type','Type','Type'), typeLabel(d.stage_type))}
          ${kv(T('الفئة','Category','Category','Kategori'), d.category||'-')}
          ${kv(T('الدولة','Country','Pays','Country'), d.country||'-')}
          ${kv(T('الخصوصية','Visibility','Visibility','Visibility'), d.visibility)}
          ${kv(T('التعليقات','Comments','Commentaires','Yorumlar'), d.allow_comments)}
          ${kv(T('الرسائل','Messages','Messages','Mesajlar'), d.allow_messages)}
          ${kv(T('خصوصية المنشور الافتراضية','Default post visibility','Default post visibility','Default post visibility'), d.default_post_visibility)}
        </div>
        <div class="vys-inline-note" style="margin-top:10px">${esc(T('بالضغط على «إنشاء منصة» سيتم إنشاء منصة مستقلة مرتبطة بحسابك الحالي.','By clicking "Create Stage", an independent stage linked to your current account will be created.','By clicking "Create Stage", an independent stage linked to your current account will be created.','By clicking "Create Stage", an independent stage linked to your current account will be created.'))}</div>
      `;
    }

    modal(`
      <div class="modal-head"><h3>${esc(T('إنشاء VYBORA STAGE','Create VYBORA STAGE','Create VYBORA STAGE','Create VYBORA STAGE'))}</h3><button type="button" class="iconbtn" aria-label="Close" onclick="(window.VYBORA_STAGE&&VYBORA_STAGE.closeModal())">✕</button></div>
      <div class="vys-wizard-steps">${steps}</div>
      <div id="vyWizardBody">${body}</div>
      <div class="modal-actions" style="justify-content:space-between">
        <button type="button" class="btn secondary" id="vwBack" ${step===1?'disabled':''}>${esc(T('رجوع','Back','Retour','Geri'))}</button>
        <div style="display:flex;gap:8px">
          <button type="button" class="btn ghost" onclick="(window.VYBORA_STAGE&&VYBORA_STAGE.closeModal())">${esc(T('إلغاء','Cancel','Annuler','Cancel'))}</button>
          ${step < 5 ? `<button type="button" class="btn" id="vwNext">${esc(T('التالي','Next','Suivant','Next'))}</button>`
            : `<button type="button" class="btn" id="vwCreate">${esc(T('إنشاء المنصة','Create Stage','Create Stage','Create Stage'))}</button>`}
        </div>
      </div>
    `);
    bindWizard(step);
  }

  function kv(k,v){ return `<div class="vys-kv"><span class="muted">${esc(k)}</span><b>${esc(String(v??'-'))}</b></div>`; }

  function collectWizardStep(step) {
    const d = state.wizard.data;
    if (step === 1) {
      const sel = document.querySelector('[data-w-type].selected');
      if (sel) d.stage_type = sel.dataset.wType;
    }
    if (step === 2) {
      d.name = (document.getElementById('vwName')?.value || '').trim();
      d.handle = (document.getElementById('vwHandle')?.value || '').trim().toLowerCase().replace(/[^a-z0-9_.]/g,'');
      d.category = (document.getElementById('vwCategory')?.value || '').trim();
      d.country = (document.getElementById('vwCountry')?.value || '').trim();
      d.description = (document.getElementById('vwDesc')?.value || '').trim();
      d.bio = (document.getElementById('vwBio')?.value || '').trim();
      d.contact_info = (document.getElementById('vwContact')?.value || '').trim();
    }
    if (step === 3) {
      d.theme_color = (document.getElementById('vwColorText')?.value || document.getElementById('vwColor')?.value || '#7257e8').trim();
      d.theme_mode = document.getElementById('vwTheme')?.value || 'cinematic';
    }
    if (step === 4) {
      d.visibility = document.getElementById('vwVisibility')?.value || 'public';
      d.allow_follow = document.getElementById('vwFollow')?.value || 'public';
      d.allow_comments = document.getElementById('vwComments')?.value || 'public';
      d.allow_mentions = document.getElementById('vwMentions')?.value || 'public';
      d.allow_messages = document.getElementById('vwMessages')?.value || 'followers';
      d.default_post_visibility = document.getElementById('vwPostVis')?.value || 'public';
    }
  }

  async function validateStep(step) {
    const d = state.wizard.data;
    if (step === 1) {
      if (!STAGE_TYPES.includes(d.stage_type)) { toast(T('اختر نوع المنصة','Choose a stage type','Choisissez un type','Choose a stage type')); return false; }
    }
    if (step === 2) {
      if ((d.name||'').trim().length < 2) { toast(T('اسم المنصة قصير جدًا','Stage name is too short','Nom trop court','Stage name is too short')); return false; }
      if ((d.handle||'').trim().length < 3) { toast(T('يجب أن يكون المعرف 3 أحرف على الأقل','Handle must be at least 3 characters','Handle trop court','Handle must be at least 3 characters')); return false; }
      // unique handle check (live)
      try {
        const rows = await api(`/rest/v1/vy_stages?handle=ilike.${encodeURIComponent(d.handle)}&status=neq.deleted&select=id&limit=1`);
        if (rows && rows.length) { toast(T('هذا المعرف مستخدم بالفعل','This handle is already taken','This handle is already taken','This handle is already taken')); return false; }
      } catch (e) {
        // If table not deployed yet, do not block local UI testing; creation will fail with clear message.
        console.warn('Handle check skipped:', e.message || e);
      }
    }
    return true;
  }
  function bindWizard(step) {
    const d = state.wizard.data;
    document.querySelectorAll('[data-w-type]').forEach(btn => {
      btn.onclick = () => { document.querySelectorAll('[data-w-type]').forEach(x=>x.classList.remove('selected')); btn.classList.add('selected'); d.stage_type = btn.dataset.wType; const p=document.getElementById('vwPrevType'); if(p) p.textContent = typeLabel(d.stage_type); };
    });
    const back = document.getElementById('vwBack');
    if (back) back.onclick = () => { collectWizardStep(step); if (state.wizard.step>1){ state.wizard.step--; renderWizard(); } };
    const next = document.getElementById('vwNext');
    if (next) next.onclick = async () => {
      collectWizardStep(step);
      if (!(await validateStep(step))) return;
      state.wizard.step = Math.min(5, step+1);
      renderWizard();
    };
    const create = document.getElementById('vwCreate');
    if (create) create.onclick = submitCreate;

    // live preview bindings
    const name = document.getElementById('vwName');
    const handle = document.getElementById('vwHandle');
    if (name) name.oninput = () => { d.name = name.value; const p=document.getElementById('vwPrevName'); if(p) p.textContent=d.name||T('اسم المنصة','Stage name','Nom','Ad'); const a=document.getElementById('vwPrevAvatar'); if(a && !d.avatar_url) a.textContent = stageInitial(d.name||'S'); };
    if (handle) handle.oninput = () => { handle.value = handle.value.toLowerCase().replace(/[^a-z0-9_.]/g,''); d.handle = handle.value; const p=document.getElementById('vwPrevHandle'); if(p) p.textContent='@'+(d.handle||'username'); };
    const color = document.getElementById('vwColor');
    const colorText = document.getElementById('vwColorText');
    if (color && colorText) {
      color.oninput = () => { colorText.value = color.value; d.theme_color = color.value; };
      colorText.oninput = () => { if(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(colorText.value)) { color.value = colorText.value; d.theme_color = colorText.value; } };
    }
    const av = document.getElementById('vwAvatarFile');
    if (av) av.onchange = async () => {
      const f = av.files?.[0]; if (!f) return;
      try {
        const url = await BR.uploadMedia(f, 'stages/avatars');
        d.avatar_url = url;
        const prev = document.getElementById('vwPrevAvatar'); if (prev) prev.innerHTML = `<img src="${esc(url)}" alt="">`;
      } catch(e) { toast(T('فشل رفع الصورة: ','Image upload failed: ','Image upload failed: ','Image upload failed: ') + (e.message||e)); }
    };
    const cv = document.getElementById('vwCoverFile');
    if (cv) cv.onchange = async () => {
      const f = cv.files?.[0]; if (!f) return;
      try {
        const url = await BR.uploadMedia(f, 'stages/covers');
        d.cover_url = url;
        const prev = document.getElementById('vwPrevCover'); if (prev) prev.style.backgroundImage = `url('${url}')`;
      } catch(e) { toast(T('فشل رفع الغلاف: ','Cover upload failed: ','Cover upload failed: ','Cover upload failed: ') + (e.message||e)); }
    };
  }

  async function submitCreate() {
    collectWizardStep(5);
    const d = state.wizard.data;
    if (!(await validateStep(2))) { state.wizard.step = 2; renderWizard(); return; }
    const btn = document.getElementById('vwCreate');
    if (btn) { btn.disabled = true; btn.textContent = T('جارٍ الإنشاء...','Creating...','Creating...','Creating...'); }
    try {
      let stage = null;
      // Prefer RPC (server-validated)
      try {
        const res = await api('/rest/v1/rpc/vybora_stage_create', {
          method: 'POST',
          body: JSON.stringify({
            p_name: d.name, p_handle: d.handle, p_stage_type: d.stage_type, p_category: d.category || null,
            p_description: d.description || null, p_bio: d.bio || null, p_country: d.country || null, p_contact_info: d.contact_info || null,
            p_avatar_url: d.avatar_url || null, p_cover_url: d.cover_url || null, p_theme_color: d.theme_color || '#7257e8',
            p_theme_mode: d.theme_mode || 'cinematic', p_visibility: d.visibility, p_allow_follow: d.allow_follow,
            p_allow_comments: d.allow_comments, p_allow_mentions: d.allow_mentions, p_allow_messages: d.allow_messages,
            p_default_post_visibility: d.default_post_visibility
          })
        });
        stage = Array.isArray(res) ? res[0] : res;
      } catch (rpcErr) {
        // fallback to direct insert (RLS enforces owner)
        console.warn('Stage RPC unavailable, falling back to table insert:', rpcErr.message || rpcErr);
        const rows = await api('/rest/v1/vy_stages', {
          method: 'POST',
          headers: { Prefer: 'return=representation' },
          body: JSON.stringify({
            owner_user_id: uid(), stage_type: d.stage_type, name: d.name, handle: d.handle.toLowerCase(), category: d.category || null,
            description: d.description || null, bio: d.bio || null, country: d.country || null, contact_info: d.contact_info || null,
            avatar_url: d.avatar_url || null, cover_url: d.cover_url || null, theme_color: d.theme_color || '#7257e8',
            theme_mode: d.theme_mode || 'cinematic', visibility: d.visibility, allow_follow: d.allow_follow,
            allow_comments: d.allow_comments, allow_mentions: d.allow_mentions, allow_messages: d.allow_messages,
            default_post_visibility: d.default_post_visibility, status: 'active'
          })
        });
        stage = Array.isArray(rows) ? rows[0] : rows;
        // ensure owner member row (if trigger not installed)
        if (stage?.id) {
          try { await api('/rest/v1/vy_stage_members', { method:'POST', headers:{Prefer:'resolution=merge-duplicates,return=minimal'}, body: JSON.stringify({ stage_id: stage.id, user_id: uid(), role:'owner', status:'active' }) }); } catch {}
        }
      }

      if (!stage || !stage.id) throw new Error(T('لم تُرجع عملية الإنشاء بيانات','Stage creation returned no data','Stage creation returned no data','Stage creation returned no data'));
      await fetchMyStages();
      saveActive({ type:'stage', stageId: stage.id, handle: stage.handle, name: stage.name });
      closeModal();
      toast(T('تم إنشاء المنصة بنجاح','Stage created successfully','Stage created successfully','Stage created successfully'));
      openStage(stage.id);
      renderStagesHome();
    } catch (e) {
      console.error('Stage create failed', e);
      const msg = String(e?.message || e);
      let nice = msg;
      if (/stage_handle_taken|duplicate|unique/i.test(msg)) nice = T('هذا المعرف مستخدم بالفعل','This handle is already taken','This handle is already taken','This handle is already taken');
      if (/not_authenticated/i.test(msg)) nice = T('يجب تسجيل الدخول','You must be logged in','Connexion requise','You must be logged in');
      if (/relation .*vy_stages.* does not exist/i.test(msg)) nice = T('لم يتم تطبيق ترحيل قاعدة بيانات المنصة بعد (SQL الجزء 2).','Stage database migration is not applied yet (PART 2 SQL).','Stage database migration is not applied yet (PART 2 SQL).','Stage database migration is not applied yet (PART 2 SQL).');
      toast(nice);
      if (btn) { btn.disabled = false; btn.textContent = T('إنشاء المنصة','Create Stage','Create Stage','Create Stage'); }
    }
  }
  // ---------- Stage view / profile ----------
  async function openStage(stageId) {
    if (!stageId) return;
    if (state.viewingStageId !== stageId) { state.profileTab = 'all'; state.stageTab = 'overview'; state.stageSettingsSection = 'general'; }
    state.viewingStageId = stageId;
    state.contentFilter = 'all';
    state.contentLimit = 20;
    ensureStagePages();
    navigate('stageView');
    // Keep the Stage id in the address so reload and the shared QR link reopen it.
    try { history.replaceState(null, '', location.pathname + location.search + '#stage=' + encodeURIComponent(stageId)); } catch {}
    await renderStageView(stageId);
  }
  function stageDeepLinkId(){
    try {
      const h = new URLSearchParams((location.hash || '').replace(/^#/, ''));
      const q = new URLSearchParams((location.search || '').replace(/^\?/, ''));
      return h.get('stage') || q.get('stage') || null;
    } catch { return null; }
  }
  function openStageFromDeepLink(){
    const id = stageDeepLinkId();
    if (!id || !uid() || !/^[0-9a-f-]{20,}$/i.test(id) || id === state._deepLinkOpened) return;
    state._deepLinkOpened = id;
    openStage(id);
  }

  async function fetchStage(stageId) {
    const rows = await api(`/rest/v1/vy_stages?id=eq.${encodeURIComponent(stageId)}&select=*`).catch(() => []);
    return Array.isArray(rows) ? rows[0] : rows;
  }

  async function fetchFollowerStatus(stageId) {
    const me = uid(); if (!me) return null;
    const rows = await api(`/rest/v1/vy_stage_followers?stage_id=eq.${encodeURIComponent(stageId)}&user_id=eq.${encodeURIComponent(me)}&follower_stage_id=is.null&select=id,status&limit=1`).catch(()=>[]);
    return (rows && rows[0]) || null;
  }

  async function fetchMembers(stageId) {
    const rows = await api(`/rest/v1/vy_stage_members?stage_id=eq.${encodeURIComponent(stageId)}&select=id,user_id,role,status,created_at&order=created_at.asc`).catch(()=>[]);
    return rows || [];
  }
  async function fetchFollowers(stageId) {
    const rows = await api(`/rest/v1/vy_stage_followers?stage_id=eq.${encodeURIComponent(stageId)}&follower_stage_id=is.null&select=id,user_id,status,created_at&order=created_at.desc&limit=100`).catch(()=>[]);
    return rows || [];
  }
  async function enrichProfiles(rows, idKey='user_id') {
    const ids = [...new Set((rows||[]).map(r=>r[idKey]).filter(Boolean))];
    if (!ids.length) return {};
    const q = ids.map(encodeURIComponent).join(',');
    const ps = await api(`/rest/v1/profiles?id=in.(${q})&select=id,full_name,avatar_url,username`).catch(()=>[]);
    const map = {};
    (ps||[]).forEach(p=>map[p.id]=p);
    return map;
  }

  async function renderStageView(stageId) {
    ensureStyles();
    const root = document.getElementById('vyStageViewRoot'); if (!root) return;
    root.innerHTML = `<div class="vys-hero-v2" aria-busy="true">
      <div class="vys-cover"></div>
      <div class="vys-hero-v2-body">
        <div class="vys-skel" style="width:100px;height:100px;border-radius:50%"></div>
        <div class="vys-hero-v2-meta" style="padding-top:48px">
          <div class="vys-skel" style="width:55%;height:26px;margin-bottom:10px"></div>
          <div class="vys-skel" style="width:35%;height:14px;margin-bottom:10px"></div>
          <div class="vys-skel" style="width:80%;height:14px"></div>
        </div>
      </div>
    </div>`;
    try {
      const stage = await fetchStage(stageId);
      if (!stage) { root.innerHTML = `<div class="card right-card"><div class="empty">${esc(T('المنصة غير موجودة أو الوصول مرفوض.','Stage not found or access denied.','Stage introuvable.','Stage not found or access denied.'))}</div></div>`; return; }
      state.viewingStage = stage;
      const active = getActiveStage();
      const isActiveIdentity = !!(active && active.id === stage.id && isStageModeActive());
      const actualRole = rawStageRole(stage);
      const myRole = isActiveIdentity ? actualRole : null;
      const follower = await fetchFollowerStatus(stageId);
      state.followerStatus = follower;
      const isFollowing = follower?.status === 'active';
      const isPending = follower?.status === 'pending';
      const canManage = isActiveIdentity && !!actualRole;
      const canSettings = isActiveIdentity && can(actualRole,'manage_settings');
      const canTeam = isActiveIdentity && can(actualRole,'manage_team');
      const isOwner = isActiveIdentity && (actualRole === 'owner' || stage.owner_user_id === uid() || stage.owner_id === uid());
      const settings = await fetchStageSettings(stageId).catch(()=>null);
      state.viewingSettings = settings;

      // fetch counts/lists only for managers
      let members = [], followers = [], profiles = {};
      if (canManage) {
        [members, followers] = await Promise.all([fetchMembers(stageId), fetchFollowers(stageId)]);
        profiles = await enrichProfiles([...members, ...followers]);
        state.members = members; state.followers = followers;
      }
      const vibe = stageVibe(stage, settings);
      const link = stagePrimaryLink(stage, settings);
      const counts = await fetchStageCounts(stage, null, canManage ? members : null).catch(()=>null);
      state.stageMetrics = counts;

      const cover = stage.cover_url ? `<img src="${esc(stage.cover_url)}" alt="" loading="lazy" onerror="this.style.display='none'">` : '';
      const profileHTML = `
        <div class="vys-hero-v3">
          <div class="vys-cover">${cover}
            <div class="vys-cover-topbar">
              <div style="display:flex;align-items:center;gap:8px">
                ${isStageModeActive() ? '' : `<button type="button" class="vys-icon-pill" id="vyStageBackBtn" aria-label="${esc(T('رجوع','Back','Retour','Geri'))}">${vysIcon('back', 18)}</button>`}
                <span class="vys-cover-brand-tag"><span class="dot"></span><span>VYBORA STAGE</span></span>
              </div>
              <div style="display:flex;align-items:center;gap:8px">
                ${!isStageModeActive() ? `
                    <button type="button" class="vys-icon-pill" id="vyStageMoreBtn" aria-label="${esc(T('خيارات المسرح','Stage options','Options de la stage','Stage seçenekleri'))}">${vysIcon('menu', 17)}</button>
                    ${canManage || isOwner ? `<button type="button" class="vys-icon-pill" id="vyStageEditBtn" aria-label="${esc(T('تعديل معلومات المسرح','Edit Stage information','Modifier les informations','Stage bilgilerini düzenle'))}">${vysIcon('edit', 17)}</button>` : ''}
                    <button type="button" class="vys-icon-pill" id="vyStageSearchBtn" aria-label="${esc(T('بحث عام','General VYBORA search','Recherche VYBORA générale','Genel VYBORA arama'))}">${vysIcon('search', 17)}</button>
                  ` : ''}
        </div>
          </div>
          <div class="vys-hero-v3-body">
            <div class="vys-avatar-wrap">
              ${stageAvatarHTML(stage,'vys-avatar')}
              ${canSettings ? `<button type="button" class="vys-avatar-cam" id="vyStageAvatarCam" aria-label="${esc(T('تغيير الصورة','Change avatar','Changer l’avatar','Avatar değiştir'))}">${vysIcon('camera', 14)}</button>` : ''}
            </div>
            <div class="vys-hero-v3-meta">
              <div class="vys-name-row">
                <h1 class="vys-name">${esc(stage.name)}</h1>
                ${stage.is_verified?'<span class="vx-verified" role="img" aria-label="Verified" title="Verified"></span>':''}
              </div>
              <div class="vys-subline">
                <span><bdi dir="ltr">@${esc(stage.handle||'')}</bdi></span><span>·</span><span>${esc(typeLabel(stage.stage_type))}</span>
                ${stage.category?`<span>·</span><span>${esc(stage.category)}</span>`:''}
              </div>
              ${link?`<div class="vys-subline"><a href="${esc(link.url)}" target="_blank" rel="noopener noreferrer" style="color:#9ee8f5;text-decoration:none">${esc(link.label)}</a></div>`:''}
              ${(stage.bio||stage.description)?`<div class="vys-bio">${esc(stage.bio||stage.description)}</div>`:''}
              <div class="vys-counts">
                <div class="vys-count"><b>${esc(fmtNum(counts?.followers ?? (Number(stage.follower_count)||0)))}</b><span>${esc(T('متابعون','Followers','Abonnés','Takipçi'))}</span></div>
                <div class="vys-count"><b>${esc(fmtNum(counts?.following))}</b><span>${esc(T('متابَعات','Following','Abonnements','Takip'))}</span></div>
                <div class="vys-count"><b>${esc(fmtNum(counts?.posts))}</b><span>${esc(T('منشورات','Posts','Publications','Gönderi'))}</span></div>
              </div>
            </div>
            <div class="vys-hero-v3-actions">
              ${myRole ? `
                <button type="button" class="vys-btn vys-btn-live" id="vyStageLiveBtn">${vysIcon('live', 16)} ${esc(T('بث مباشر','Go Live','En direct','Canlı'))}</button>
                <button type="button" class="vys-btn ghost" id="vyStageShareBtn">${vysIcon('share', 15)} ${esc(T('مشاركة','Share','Partager','Paylaş'))}</button>
              ` : `
                ${actualRole ? `<button type="button" class="vys-btn primary" id="vyStageUseIdentity">${esc(T('الدخول لإدارة المسرح','Switch to Stage to manage','Basculer vers la Stage','Yönetmek için Stage’e geç'))}</button>` : ''}
                <button type="button" class="vys-btn ${isFollowing?'ghost':'primary'}" id="vyStageFollowBtn">${esc(isFollowing?T('إلغاء المتابعة','Unfollow','Se désabonner','Takibi bırak'):isPending?T('طلب معلق','Request pending','Demande en attente','İstek bekliyor'):T('متابعة','Follow','Suivre','Takip et'))}</button>
                <button type="button" class="vys-btn ghost" id="vyStageMsgBtn">${vysIcon('comment', 15)} ${esc(T('رسالة','Message','Message','Mesaj'))}</button>
                <button type="button" class="vys-btn ghost" id="vyStageShareBtn">${vysIcon('share', 15)} ${esc(T('مشاركة','Share','Partager','Paylaş'))}</button>
              `}
            </div>
          </div>
        </div>

        <div class="vys-stage-layout">
          <div class="vys-stage-main">
            ${stageProfilePillsHTML(state.profileTab || 'all')}
            <div id="vyStageTabBody"></div>
          </div>
          ${canManage ? `<aside class="vys-manage-side" id="vyStageManageSide" aria-label="${esc(T('إدارة المسرح','Stage Management & Settings','Gestion de la stage','Stage Yönetimi'))}"></aside>` : ''}
        </div>
      `;
      const workspaceHTML = `<div class="vys-workspace">
        <div class="vys-workspace-head">
          <button type="button" class="vys-btn ghost" id="vyStageWorkspaceBack">← ${esc(T('العودة إلى ملف المسرح','Back to Stage profile','Retour au profil de la stage','Stage profiline dön'))}</button>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
            <span class="vys-chip">${esc(T('إدارة المسرح','Stage Management','Gestion de la stage','Stage Yönetimi'))}</span>
            <button type="button" class="vys-btn ghost vys-manage-open" id="vyStageManageBtn" aria-label="${esc(T('إدارة المسرح','Stage Management & Settings','Gestion de la stage','Stage Yönetimi'))}">☰ ${esc(T('إدارة المسرح','Manage stage','Gérer la stage','Stage yönetimi'))}</button>
          </div>
        </div>
        <div id="vyStageTabBody"></div>
      </div>`;
      root.innerHTML = isStageWorkspaceTab(state.stageTab) ? workspaceHTML : profileHTML;

      bindStageView(stage, myRole);
      bindStageProfilePills(stage);
      if (canManage) {
        mountStageIdentitySelector(stage);
        syncStageManageChrome(stage, myRole);
      }
      // Put the verification badge between the name and the chevron.
      const idWrap = root.querySelector('.vys-id-trigger-stage');
      const vBadge = root.querySelector('.vys-name-row .vx-verified');
      if (idWrap && vBadge && !idWrap.contains(vBadge)) idWrap.insertBefore(vBadge, idWrap.querySelector('.vys-id-arrow') || null);
      const wsBack = root.querySelector('#vyStageWorkspaceBack');
      if (wsBack) wsBack.onclick = () => { state.stageTab = 'overview'; state.profileTab = 'all'; renderStageView(stage.id); };
      bindStageTabs(stage);
      await renderStageTab(stage, state.stageTab || 'overview');
      if (isStageModeActive()) syncStageChrome();
    } catch (e) {
      console.error('renderStageView failed', e);
      const msg = String(e?.message||e);
      root.innerHTML = `<div class="card right-card"><div class="empty">${esc(/relation .*vy_stages.* does not exist/i.test(msg)?T('لم يتم تطبيق ترحيل قاعدة بيانات المنصة بعد.','Stage DB migration is not applied yet.','Stage DB migration is not applied yet.','Stage DB migration is not applied yet.'):msg)}</div></div>`;
    }
  }
  function bindStageProfilePills(stage){
    document.querySelectorAll('[data-profile-tab]').forEach(btn=>{
      btn.onclick=()=>{
        state.profileTab=btn.dataset.profileTab;
        state.stageTab='overview';
        renderStageView(stage.id);
      };
    });
  }

  function bindStageView(stage, myRole) {
    const byId = (id)=>document.getElementById(id);
    const backBtn = byId('vyStageBackBtn');
    if (backBtn) backBtn.onclick = () => navigate('stages');
    const useBtn = byId('vyStageUseIdentity');
    if (useBtn) useBtn.onclick = () => { saveActive({type:'stage',stageId:stage.id,handle:stage.handle,name:stage.name}); toast(T('تم تفعيل هوية المنصة','Stage identity activated','Stage identity activated','Stage identity activated')); renderStageView(stage.id); };
    const followBtn = byId('vyStageFollowBtn');
    if (followBtn) followBtn.onclick = async () => {
      const prev = followBtn.textContent;
      followBtn.disabled = true;
      followBtn.textContent = '…';
      const ok = await toggleFollow(stage);
      if (!ok) { followBtn.disabled = false; followBtn.textContent = prev; }
    };
    const editBtn = byId('vyStageEditBtn');
    if (editBtn) editBtn.onclick = () => openEditStage(stage);
    const coverBtn = byId('vyStageCoverCam');
    if (coverBtn) coverBtn.onclick = () => uploadStageImage(stage, 'cover_url');
    const avatarBtn = byId('vyStageAvatarCam');
    if (avatarBtn) avatarBtn.onclick = () => uploadStageImage(stage, 'avatar_url');
    const dashBtn = byId('vyStageDashBtn');
    if (dashBtn) dashBtn.onclick = () => { state.stageTab='insights'; renderStageView(stage.id); document.getElementById('vyStageTabBody')?.scrollIntoView({behavior:'smooth',block:'start'}); };
    const liveBtn = byId('vyStageLiveBtn');
    if (liveBtn) liveBtn.onclick = () => openLiveEditor(stage);
    const settingsBtn = byId('vyStageSettingsBtn');
    if (settingsBtn) settingsBtn.onclick = () => selectStageSection(stage, 'settings:general');
    const manageBtn = byId('vyStageManageBtn');
    if (manageBtn) manageBtn.onclick = () => openStageDrawer();
    const moreBtn = byId('vyStageMoreBtn');
    if (moreBtn) moreBtn.onclick = () => openStageMoreMenu(stage, myRole);
    const searchBtn = byId('vyStageSearchBtn');
    if (searchBtn) searchBtn.onclick = () => {
      // Open general VYBORA search
      if (BR && BR.navigate) BR.navigate('search');
      else window.location.hash = '#/search';
    };
    const msgBtn = byId('vyStageMsgBtn');
    if (msgBtn) msgBtn.onclick = async () => {
      if (msgBtn.dataset.busy === '1') return;
      const owner = stage.owner_user_id || stage.owner_id;
      const V56 = window.VYBORA_STAGE_MESSAGING_V56;
      if (!V56) {
        return toast(T('الرسائل غير متاحة الآن','Messaging is unavailable','Messagerie indisponible','Mesajlaşma kullanılamıyor'));
      }
      msgBtn.dataset.busy = '1';
      try {
        // V56: Stage identity routing — never redirect to the owner's personal DM.
        if (String(owner || '') === String(uid())) {
          await V56.messageMyStage(stage.id);
        } else {
          await V56.startDirectMessage(stage);
        }
      } catch (e) {
        toast(e?.message || T('تعذّر فتح المحادثة','Could not open conversation','Impossible d’ouvrir la conversation','Sohbet açılamadı'));
      } finally {
        setTimeout(() => { delete msgBtn.dataset.busy; }, 500);
      }
    };
    const shareBtn = byId('vyStageShareBtn');
    if (shareBtn) shareBtn.onclick = () => openStageShare(stage);
    const lifecycleBtn = byId('vyStageLifecycleBtn');
    if (lifecycleBtn) lifecycleBtn.onclick = () => openLifecycle(stage);
    const addMemberBtn = byId('vyStageAddMemberBtn');
    if (addMemberBtn) addMemberBtn.onclick = () => openAddMember(stage);
    document.querySelectorAll('[data-remove-member]').forEach(b=>b.onclick=()=>removeMember(stage,b.dataset.removeMember));
    document.querySelectorAll('[data-role-member]').forEach(b=>b.onclick=()=>changeMemberRole(stage,b.dataset.roleMember));
    document.querySelectorAll('[data-remove-follower]').forEach(b=>b.onclick=()=>removeFollower(stage,b.dataset.removeFollower));
    document.querySelectorAll('[data-block-follower]').forEach(b=>b.onclick=()=>blockFollower(stage,b.dataset.blockFollower));
  }

  async function toggleFollow(stage) {
    const me = uid(); if (!me) return;
    try {
      const current = await fetchFollowerStatus(stage.id);
      if (current && (current.status === 'active' || current.status === 'pending')) {
        const res = await api('/rest/v1/rpc/vy_b1_stage_unfollow', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ p_stage_id: stage.id, p_actor_stage_id: null }) });
        if (res && res.ok === false) throw new Error(res.error || res.message || 'Unfollow failed');
        toast(T('تم إلغاء المتابعة','Unfollowed','Unfollowed','Unfollowed'));
      } else {
        const status = (stage.visibility === 'private' || stage.allow_follow === 'approval') ? 'pending' : 'active';
        const res = await api('/rest/v1/rpc/vy_b1_stage_follow', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ p_stage_id: stage.id, p_actor_stage_id: null }) });
        if (res && res.ok === false) throw new Error(res.error || res.message || 'Follow failed');
        if (res && res.status === 'pending') toast(T('تم إرسال طلب المتابعة','Follow request sent','Follow request sent','Follow request sent'));
        else toast(T('تمت المتابعة','Followed','Followed','Takip edildi'));
      }
      await fetchMyStages();
      await renderStageView(stage.id);
      return true;
    } catch (e) { console.error(e); toast(String(e?.message||e)); return false; }
  }

  function openEditStage(stage) {
    const alreadyHave = (val) => val != null && String(val).trim() !== '';
    modal(`
      <div class="modal-head"><h3>${esc(T('تعديل المنصة','Edit stage','Modifier la stage','Edit stage'))}</h3><button type="button" class="iconbtn" aria-label="Close" onclick="(window.VYBORA_STAGE&&VYBORA_STAGE.closeModal())">✕</button></div>
      <!-- 7.1 Identity -->
      <div class="vys-section"><h4>${esc(T('الهوية','Identity','Identité','Kimlik'))}</h4>
        <div class="vys-field"><label>${esc(T('الاسم','Name','Nom','Ad'))}</label><input id="veName" value="${esc(stage.name||'')}"></div>
        <div class="vys-field"><label>${esc(T('المعرف المستخدم','Username/public identifier','Identifiant utilisateur','Kullanıcı adı'))}</label><input id="veHandle" value="${esc(stage.handle||'')}"></div>
        <div class="vys-field"><label>${esc(T('الفئة','Category','Catégorie','Kategori'))}</label><input id="veCat" value="${esc(stage.category||'')}"></div>
        <div class="vys-field"><label>${esc(T('الوصف','Description','Description','Description'))}</label><textarea id="veBio">${esc(stage.bio||'')}</textarea></div>
      </div>
      <!-- 7.2 Contact information -->
      <div class="vys-section"><h4>${esc(T('معلومات التواصل','Contact information','Coordonnées','İletişim bilgileri'))}</h4>
        <div class="vys-field"><label>${esc(T('البريد الإلكتروني','Email','Email','E-posta'))}</label><input id="veEmail" type="email" value="${esc(stage.contact_info || '')}"></div>
        <div class="vys-field"><label>${esc(T('الهاتف','Phone','Téléphone','Telefon'))}</label><input id="vePhone" type="tel" value="${esc(stage.phone || '')}"></div>
        <div class="vys-field"><label>${esc(T('الموقع الإلكتروني','Website','Site web','Website'))}</label><input id="veWebsite" type="url" value="${esc(stage.website || '')}"></div>
      </div>
      <!-- 7.3 Location -->
      <div class="vys-section"><h4>${esc(T('المكان','Location','Emplacement','Konum'))}</h4>
        <div class="vys-field"><label>${esc(T('الدولة','Country','Pays','Country'))}</label><input id="veCountry" value="${esc(stage.country||'')}"></div>
        <div class="vys-field"><label>${esc(T('المدينة','City','Ville','City'))}</label><input id="veCity" value="${esc(stage.city||'')}"></div>
      </div>
      <!-- 7.4 Working hours (optional) -->
      <div class="vys-section"><h4>${esc(T('ساعات العمل','Working hours','Horaires de travail','Çalışma saatleri'))}</h4>
        <p class="vys-muted-small">${esc(T('اختياري لقسم الأعمال. يعرض للمدراء فقط.', 'Optional for business stages. Displayed to managers only.', 'Optionnel pour les stages d\'entreprise. Affiché uniquement par les managers.', 'İşletme aşamaları için seçeneklidir. Sadece yöneticiler tarafından görüntülenir.'))}</p>
        <div class="vys-field"><label>${esc(T('ساعات الفتح','Opening hours','Heures d\'ouverture','Açılış saatleri'))}</label><input id="veOpeningHours" type="time" value="${stage.working_hours?.opening || ''}"></div>
        <div class="vys-field"><label>${esc(T('ساعات الإغلاق','Closing hours','Heures de fermeture','Kapanış saatleri'))}</label><input id="veClosingHours" type="time" value="${stage.working_hours?.closing || ''}"></div>
        <div class="vys-field"><label>${esc(T('أيام التشغيل','Days of operation','Jours de fonctionnement','Çalışma günleri'))}</label><input id="veDays" value="${stage.working_hours?.days || ''}"></div>
        <div class="vys-field"><label>${esc(T('إغلاقات مؤقتة','Temporary closures','Fermetures temporaires','Geçici kapatma'))}</label><input id="veTempClosure" type="text" value="${stage.working_hours?.temp_closure || ''}"></div>
      </div>
      <!-- 7.5 Additional information -->
      <div class="vys-section"><h4>${esc(T('معلومات إضافية','Additional information','Informations supplémentaires','Ekstra bilgi'))}</h4>
        <div class="vys-field"><label>${esc(T('اللغة','Language','Langue','Dil'))}</label><input id="veLanguage" value="${stage.language || ''}"></div>
        <div class="vys-field"><label>${esc(T('وقت المنطقة','Timezone','Fuseau horaire','Zaman dilimi'))}</label><input id="veTimezone" value="${stage.timezone || ''}"></div>
      </div>
      <div class="modal-actions"><button class="btn ghost" onclick="(window.VYBORA_STAGE&&VYBORA_STAGE.closeModal())">${esc(T('إلغاء','Cancel','Annuler','İptal'))}</button><button class="btn" id="veSave">${esc(T('حفظ','Save','Enregistrer','Kaydet'))}</button></div>
    `);
    // Save handler
    document.getElementById('veSave').onclick = async () => {
      const btn = document.getElementById('veSave'); btn.disabled=true;
      try {
        let avatar_url = stage.avatar_url || null;
        let cover_url = stage.cover_url || null;
        const av = document.getElementById('veAvatar')?.files?.[0];
        const cv = document.getElementById('veCover')?.files?.[0];
        if (av) avatar_url = await BR.uploadMedia(av, `stages/${stage.id}/avatar`);
        if (cv) cover_url = await BR.uploadMedia(cv, `stages/${stage.id}/cover`);
        await api(`/rest/v1/vy_stages?id=eq.${encodeURIComponent(stage.id)}`, {
          method:'PATCH', headers:{Prefer:'return=minimal'},
          body: JSON.stringify({
            name: document.getElementById('veName').value.trim(),
            handle: document.getElementById('veHandle').value.trim() || null,
            category: document.getElementById('veCat').value.trim() || null,
            bio: document.getElementById('veBio').value.trim() || null,
            contact_info: document.getElementById('veEmail').value.trim() || null,
            phone: document.getElementById('vePhone').value.trim() || null,
            website: document.getElementById('veWebsite').value.trim() || null,
            country: document.getElementById('veCountry').value.trim() || null,
            city: document.getElementById('veCity').value.trim() || null,
            visibility: document.getElementById('veVis')?.value || 'public',
              allow_comments: document.getElementById('veComments')?.value || 'public',
              allow_messages: document.getElementById('veMessages')?.value || 'followers',
              default_post_visibility: document.getElementById('vePostVis')?.value || 'public',
              working_hours: {
                opening: document.getElementById('veOpeningHours')?.value || null,
                closing: document.getElementById('veClosingHours')?.value || null,
                days: document.getElementById('veDays')?.value || null,
                temp_closure: document.getElementById('veTempClosure')?.value.trim() || null
              },
            avatar_url, cover_url,
            updated_at: new Date().toISOString()
          })
        });
        closeModal(); toast(T('تم الحفظ','Saved','Saved','Kaydedildi')); await fetchMyStages(); await renderStageView(stage.id);
      } catch(e){ console.error(e); toast(String(e?.message||e)); btn.disabled=false; }
    };
    // Avatar upload
    const avInput = document.getElementById('veAvatar');
    if (avInput) {
      avInput.onchange = async () => {
        const file = avInput.files && avInput.files[0];
        if (!file) return;
        document.getElementById('veAvatar').parentElement.textContent = '…';
        try {
          const url = await BR.uploadMedia(file, `stages/${stage.id}/avatar`);
          await api(`/rest/v1/vy_stages?id=eq.${encodeURIComponent(stage.id)}`, {
            method:'PATCH', headers:{Prefer:'return=minimal'},
            body: JSON.stringify({ avatar_url: url, updated_at: new Date().toISOString() })
          });
          closeModal(); toast(T('تم الحفظ','Saved','Saved','Kaydedildi')); await fetchMyStages(); await renderStageView(stage.id);
        } catch (e) {
          toast(String(e?.message||e));
          document.getElementById('veAvatar').parentElement.textContent = '📸';
        }
      };
    }
    // Cover upload
    const cvInput = document.getElementById('veCover');
    if (cvInput) {
      cvInput.onchange = async () => {
        const file = cvInput.files && cvInput.files[0];
        if (!file) return;
        document.getElementById('veCover').parentElement.textContent = '…';
        try {
          const url = await BR.uploadMedia(file, `stages/${stage.id}/cover`);
          await api(`/rest/v1/vy_stages?id=eq.${encodeURIComponent(stage.id)}`, {
            method:'PATCH', headers:{Prefer:'return=minimal'},
            body: JSON.stringify({ cover_url: url, updated_at: new Date().toISOString() })
          });
          closeModal(); toast(T('تم الحفظ','Saved','Saved','Kaydedildi')); await fetchMyStages(); await renderStageView(stage.id);
        } catch (e) {
          toast(String(e?.message||e));
          document.getElementById('veCover').parentElement.textContent = '📷';
        }
      };
    }
  }
  function openLifecycle(stage) {
    modal(`
      <div class="modal-head"><h3>${esc(T('إدارة حالة المنصة','Manage stage status','Manage stage status','Manage stage status'))}</h3><button type="button" class="iconbtn" aria-label="Close" onclick="(window.VYBORA_STAGE&&VYBORA_STAGE.closeModal())">✕</button></div>
      <p class="muted small">${esc(T('يمكنك الإيقاف المؤقت أو إعادة التفعيل أو طلب الحذف. لن يُحذف حسابك الشخصي أبدًا.','You can deactivate, reactivate, or request deletion. Your personal account will never be deleted.','You can deactivate, reactivate, or request deletion. Your personal account will never be deleted.','You can deactivate, reactivate, or request deletion. Your personal account will never be deleted.'))}</p>
      <div class="vys-list">
        <button class="vys-item" id="vyStageSetActive" style="cursor:pointer"><div class="meta"><b>${esc(T('تفعيل','Activate','Activer','Activate'))}</b><span>${esc(T('استعادة التشغيل الطبيعي','Restore normal operation','Restore normal operation','Restore normal operation'))}</span></div></button>
        <button class="vys-item" id="vyStageSetDeactivated" style="cursor:pointer"><div class="meta"><b>${esc(T('إيقاف مؤقت','Temporarily deactivate','Temporarily deactivate','Temporarily deactivate'))}</b><span>${esc(T('إخفاء مؤقت مع الحفاظ على البيانات','Hide temporarily while keeping data','Masquer temporairement','Verileri koruyarak gizle'))}</span></div></button>
        <button class="vys-item" id="vyStageSetDeletePending" style="cursor:pointer"><div class="meta"><b>${esc(T('طلب الحذف','Request deletion','Demander la suppression','Request deletion'))}</b><span>${esc(T('نقل إلى بانتظار الحذف (قابل للاستعادة قبل الحذف النهائي)','Move to deletion pending (recoverable before permanent deletion)','Mise en attente de suppression','Silme beklemesine al'))}</span></div></button>
      </div>
      <div class="modal-actions"><button class="btn ghost" onclick="(window.VYBORA_STAGE&&VYBORA_STAGE.closeModal())">${esc(T('إغلاق','Close','Fermer','Kapat'))}</button></div>
    `);
    const run = async (status) => {
      try {
        try {
          await api('/rest/v1/rpc/vybora_stage_set_status', { method:'POST', body: JSON.stringify({ p_stage_id: stage.id, p_status: status }) });
        } catch {
          await api(`/rest/v1/vy_stages?id=eq.${encodeURIComponent(stage.id)}`, { method:'PATCH', headers:{Prefer:'return=minimal'}, body: JSON.stringify({ status, deactivated_at: status==='deactivated'?new Date().toISOString():stage.deactivated_at, deletion_requested_at: status==='deletion_pending'?new Date().toISOString():stage.deletion_requested_at, deleted_at: status==='deleted'?new Date().toISOString():stage.deleted_at, updated_at:new Date().toISOString() }) });
        }
        closeModal(); toast(T('تم تحديث حالة المنصة','Stage status updated','Stage status updated','Stage status updated')); await fetchMyStages(); await renderStageView(stage.id); renderStagesHome();
      } catch(e){ console.error(e); toast(String(e?.message||e)); }
    };
    document.getElementById('vyStageSetActive').onclick = ()=>run('active');
    document.getElementById('vyStageSetDeactivated').onclick = ()=>run('deactivated');
    document.getElementById('vyStageSetDeletePending').onclick = ()=>run('deletion_pending');
  }

  async function openAddMember(stage) {
    modal(`
      <div class="modal-head"><h3>${esc(T('إضافة عضو للفريق','Add team member','Ajouter un membre','Add team member'))}</h3><button type="button" class="iconbtn" aria-label="Close" onclick="(window.VYBORA_STAGE&&VYBORA_STAGE.closeModal())">✕</button></div>
      <p class="muted small">${esc(T('أدخل معرف المستخدم UUID حاليًا (نسخة أولية آمنة). يمكن إضافة البحث بالاسم لاحقًا.','Enter user UUID for now (safe initial version). Name search can be added next.','Enter user UUID for now (safe initial version). Name search can be added next.','Enter user UUID for now (safe initial version). Name search can be added next.'))}</p>
      <div class="vys-field"><label>User ID (UUID)</label><input id="vmUserId" dir="ltr" placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"></div>
      <div class="vys-field"><label>${esc(T('الدور','Role','Role','Rol'))}</label><select id="vmRole"><option value="administrator">Administrator</option><option value="editor">Editor</option><option value="moderator">Moderator</option><option value="analyst">Analyst</option></select></div>
      <div class="modal-actions"><button class="btn ghost" onclick="(window.VYBORA_STAGE&&VYBORA_STAGE.closeModal())">${esc(T('إلغاء','Cancel','Annuler','Cancel'))}</button><button class="btn" id="vmAdd">${esc(T('إضافة','Add','Ajouter','Ekle'))}</button></div>
    `);
    document.getElementById('vmAdd').onclick = async () => {
      const userId = document.getElementById('vmUserId').value.trim();
      const role = document.getElementById('vmRole').value;
      if (!/^[0-9a-f-]{20,}$/i.test(userId)) return toast(T('معرف مستخدم غير صالح','Invalid user id','ID invalide','Invalid user id'));
      try {
        await api('/rest/v1/vy_stage_members', { method:'POST', headers:{Prefer:'resolution=merge-duplicates,return=minimal'}, body: JSON.stringify({ stage_id: stage.id, user_id: userId, role, status:'active', invited_by: uid() }) });
        closeModal(); toast(T('تمت إضافة العضو','Member added','Member added','Member added')); await renderStageView(stage.id);
      } catch(e){ console.error(e); toast(String(e?.message||e)); }
    };
  }

  async function removeMember(stage, userId) {
    if (!confirm(T('إزالة هذا العضو؟','Remove this member?','Retirer ce membre ?','Remove this member?'))) return;
    try { await api(`/rest/v1/vy_stage_members?stage_id=eq.${encodeURIComponent(stage.id)}&user_id=eq.${encodeURIComponent(userId)}`, { method:'DELETE', headers:{Prefer:'return=minimal'} }); toast(T('تمت الإزالة','Removed','Removed','Removed')); await renderStageView(stage.id); }
    catch(e){ toast(String(e?.message||e)); }
  }
  async function changeMemberRole(stage, userId) {
    const role = prompt('Role: administrator / editor / moderator / analyst', 'editor');
    if (!role) return;
    if (!['administrator','editor','moderator','analyst'].includes(role)) return toast('Invalid role');
    try { await api(`/rest/v1/vy_stage_members?stage_id=eq.${encodeURIComponent(stage.id)}&user_id=eq.${encodeURIComponent(userId)}`, { method:'PATCH', headers:{Prefer:'return=minimal'}, body: JSON.stringify({ role, updated_at:new Date().toISOString() }) }); toast(T('تم تحديث الدور','Role updated','Role updated','Role updated')); await renderStageView(stage.id); }
    catch(e){ toast(String(e?.message||e)); }
  }
  async function removeFollower(stage, userId) {
    try { await api(`/rest/v1/vy_stage_followers?stage_id=eq.${encodeURIComponent(stage.id)}&user_id=eq.${encodeURIComponent(userId)}&follower_stage_id=is.null`, { method:'DELETE', headers:{Prefer:'return=minimal'} }); toast(T('تمت إزالة المتابع','Follower removed','Follower removed','Follower removed')); await renderStageView(stage.id); }
    catch(e){ toast(String(e?.message||e)); }
  }
  async function blockFollower(stage, userId) {
    try {
      await api('/rest/v1/vy_stage_blocks', { method:'POST', headers:{Prefer:'resolution=merge-duplicates,return=minimal'}, body: JSON.stringify({ stage_id: stage.id, user_id: userId, blocked_by: uid() }) });
      await api(`/rest/v1/vy_stage_followers?stage_id=eq.${encodeURIComponent(stage.id)}&user_id=eq.${encodeURIComponent(userId)}&follower_stage_id=is.null`, { method:'PATCH', headers:{Prefer:'return=minimal'}, body: JSON.stringify({ status:'blocked' }) });
      toast(T('محظور','Blocked','Blocked','Engellendi')); await renderStageView(stage.id);
    } catch(e){ toast(String(e?.message||e)); }
  }
  // ---------- Integration / install ----------
  function patchProfileMenu() {
    // add to existing profile menu when opened
    const orig = BR?.vyOpenProfileMenu;
    // handled via DOM observer fallback below
  }

  function ensureCreateButtonInProfile() {
    const profileCard = document.getElementById('profilePage')?.querySelector('.card');
    if (profileCard && !document.getElementById('vyCreateStageProfileBtn')) {
      const btn = document.createElement('button');
      btn.id = 'vyCreateStageProfileBtn';
      btn.type = 'button';
      btn.className = 'btn secondary';
      btn.style.margin = '10px 16px 0';
      btn.textContent = '+ ' + T('إنشاء VYBORA STAGE','Create VYBORA STAGE','Create VYBORA STAGE','Create VYBORA STAGE');
      btn.onclick = openWizard;
      const tabs = profileCard.querySelector('.tabs');
      if (tabs) tabs.insertAdjacentElement('beforebegin', btn);
      else profileCard.appendChild(btn);
    }
    mountProfileIdentitySelector();
  }

  // Keep a body-level identity popover fully inside the viewport (RTL & LTR safe).
  function placeIdentityDropdown(dd, anchor) {
    if (!dd || !anchor || !document.contains(anchor)) return;
    const a = anchor.getBoundingClientRect();
    const vw = document.documentElement.clientWidth || window.innerWidth;
    const vh = document.documentElement.clientHeight || window.innerHeight;
    const margin = 10;
    const width = Math.min(320, Math.round(vw * 0.9));
    dd.style.width = width + 'px';
    dd.style.maxWidth = width + 'px';
    const h = Math.min(dd.scrollHeight || dd.offsetHeight || 0, 460);
    let left;
    const spaceRight = vw - a.left - margin;
    const spaceLeft = a.right - margin;
    if (spaceRight >= width) left = a.left;
    else if (spaceLeft >= width) left = a.right - width;
    else left = a.left;
    left = Math.max(margin, Math.min(left, vw - width - margin));
    let top = a.bottom + 10;
    const below = vh - a.bottom - 2 * margin;
    const above = a.top - 2 * margin;
    let maxH = Math.min(460, Math.max(160, below));
    if (h > below && above > below) {
      maxH = Math.min(460, above);
      top = Math.max(margin, a.top - Math.min(h, maxH) - 10);
    } else if (h > below) {
      maxH = Math.min(460, Math.max(160, vh - 2 * margin));
      top = Math.max(margin, vh - Math.min(h, maxH) - margin);
    }
    // The anchor can be partially off-screen (e.g. a programmatic open or a
    // scrolled page); never let the popover leave the viewport vertically.
    if (h > 0) top = Math.max(margin, Math.min(top, vh - Math.min(h, maxH) - margin));
    dd.style.left = Math.round(left) + 'px';
    dd.style.top = Math.round(top) + 'px';
    dd.style.right = 'auto';
    dd.style.bottom = 'auto';
    dd.style.maxHeight = Math.round(maxH) + 'px';
  }

  let ddFitFrame = 0;
  function scheduleDropdownFit() {
    if (ddFitFrame || typeof requestAnimationFrame !== 'function') return;
    ddFitFrame = requestAnimationFrame(() => {
      ddFitFrame = 0;
      document.querySelectorAll('.vys-id-dropdown:not(.hidden)').forEach(dd => {
        if (dd._anchor && document.contains(dd._anchor)) placeIdentityDropdown(dd, dd._anchor);
        else closeIdentityDropdown();
      });
    });
  }

  function mountProfileIdentitySelector() {
    const nameEl = document.getElementById('profileName');
    if (!nameEl) return;
    // Wrap name in a clickable selector trigger (idempotent)
    let wrap = document.getElementById('vyIdentityNameWrap');
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.id = 'vyIdentityNameWrap';
      wrap.className = 'vys-id-trigger';
      wrap.setAttribute('role', 'button');
      wrap.tabIndex = 0;
      wrap.setAttribute('aria-haspopup', 'menu');
      wrap.setAttribute('aria-expanded', 'false');
      wrap.setAttribute('aria-controls', 'vyIdentityDropdown');
      // place before nameEl, then move nameEl inside
      nameEl.parentElement.insertBefore(wrap, nameEl);
      wrap.appendChild(nameEl);
      const arrow = document.createElement('span');
      arrow.className = 'vys-id-arrow';
      arrow.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="m6 9 6 6 6-6"/></svg>';
      wrap.appendChild(arrow);
      // Popover lives on <body>: no clipping by cards, no nested buttons.
      const dd = document.createElement('div');
      dd.id = 'vyIdentityDropdown';
      dd.className = 'vys-id-dropdown hidden';
      dd.setAttribute('role', 'menu');
      dd._anchor = wrap;
      document.body.appendChild(dd);
      wrap.onclick = async (e) => {
        e.preventDefault(); e.stopPropagation();
        const panel = document.getElementById('vyIdentityDropdown');
        if (!panel) return;
        const open = panel.classList.contains('hidden');
        closeIdentityDropdown();
        if (open) {
          renderIdentityDropdown(panel, 'personal');
          panel.classList.remove('hidden');
          wrap.setAttribute('aria-expanded','true');
          placeIdentityDropdown(panel, wrap);
        }
      };
      wrap.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); wrap.click(); } };
      // prevent profile page header click side effects
      nameEl.style.cursor = 'pointer';
    } else {
      // ensure name element stays inside wrapper if re-rendered
      if (!wrap.contains(nameEl)) {
        wrap.insertBefore(nameEl, wrap.querySelector('.vys-id-arrow') || null);
      }
    }
    refreshIdentityDropdownIfOpen();
  }

  function closeIdentityDropdown() {
    document.querySelectorAll('.vys-id-dropdown').forEach(d => {
      d.classList.add('hidden');
      if (d._anchor && !document.contains(d._anchor)) d.remove();
    });
    document.querySelectorAll('.vys-id-trigger').forEach(t => t.setAttribute('aria-expanded','false'));
    document.getElementById('vyStageTopIdentity')?.setAttribute('aria-expanded','false');
  }

  function renderIdentityDropdown(panel, contextType) {
    const me = uid();
    if (!me) { panel.innerHTML = ''; return Promise.resolve(); }
    const paint = () => {
      const myStages = state.myStages || [];
      const active = getActiveStage();
      const p = BR?.state?.profile || {};
      const personalName = p.full_name || BR?.state?.user?.email?.split('@')[0] || 'Personal';
      const personalAvatar = p.avatar_url || '';
      const personalInitial = ((personalName.trim()[0]||'V').toUpperCase());
      const avatarMini = (url, initial) => url
        ? `<span class="vys-id-av"><img src="${esc(url)}" alt="" onerror="this.style.display='none';this.parentElement.textContent='${esc(initial)}'"></span>`
        : `<span class="vys-id-av">${esc(initial)}</span>`;

      panel.innerHTML = `
        <div class="vys-id-dd-head">${esc(T('تبديل الهوية','Switch identity','Switch identity','Switch identity'))}</div>
        <button type="button" class="vys-id-item ${!active?'active':''}" data-idpick="personal">
          ${avatarMini(personalAvatar, personalInitial)}
          <span class="vys-id-meta"><b>${esc(personalName)}</b><small>${esc(T('الملف الشخصي','Personal Profile','Profil personnel','Personal Profile'))}</small></span>
          ${!active?'<span class="vys-id-check">✓</span>':''}
        </button>
        <div class="vys-id-sep"></div>
        <div class="vys-id-label">${esc(T('منصاتي','My Stages','Mes Stages','Sahnelerim'))}</div>
        ${myStages.length ? myStages.map(s => `
          <button type="button" class="vys-id-item ${active?.id===s.id?'active':''}" data-idpick-stage="${esc(s.id)}">
            ${avatarMini(s.avatar_url, stageInitial(s.name))}
            <span class="vys-id-meta"><b>${esc(s.name)}</b><small><bdi dir="ltr">@${esc(s.handle||'')}</bdi> · ${esc(typeLabel(s.stage_type))}</small></span>
            ${s._myRole ? `<span class="vys-id-role ${s._myRole === 'owner' ? 'owner' : ''}">${esc(roleShort(s._myRole))}</span>` : ''}
            ${active?.id===s.id?'<span class="vys-id-check" aria-label="Active">✓</span>':''}
          </button>
        `).join('') : `<div class="vys-id-empty">${esc(T('لا توجد منصات بعد','No stages yet','Aucune stage','No stages yet'))}</div>`}
        <div class="vys-id-sep"></div>
        <button type="button" class="vys-id-item create" data-idpick="create">
          <span class="vys-id-av plus">+</span>
          <span class="vys-id-meta"><b>${esc(T('إنشاء STAGE','Create STAGE','Créer STAGE','STAGE oluştur'))}</b><small>${esc(T('هوية احترافية مستقلة','Independent professional identity','Independent professional identity','Independent professional identity'))}</small></span>
        </button>
      `;

      panel.querySelector('[data-idpick="personal"]').onclick = (e) => {
        e.preventDefault(); e.stopPropagation(); closeIdentityDropdown();
        exitStageIdentity();
      };
      panel.querySelectorAll('[data-idpick-stage]').forEach(btn => btn.onclick = (e) => {
        e.preventDefault(); e.stopPropagation(); closeIdentityDropdown();
        const s = myStages.find(x => x.id === btn.dataset.idpickStage);
        if (!s) { toast(T('لا يمكن الوصول إلى هذه المنصة','Cannot access this stage','Cannot access this stage','Cannot access this stage')); return; }
        saveActive({type:'stage', stageId:s.id, handle:s.handle, name:s.name});
        openStage(s.id);
        toast(T('تم التبديل إلى المنصة','Switched to stage','Switched to stage','Switched to stage'));
      });
      panel.querySelector('[data-idpick="create"]').onclick = (e) => {
        e.preventDefault(); e.stopPropagation(); closeIdentityDropdown(); openWizard();
      };
    };
    // Paint instantly from the last known list, then repaint when the live
    // owner + membership merge answers (never blocks opening the dropdown).
    paint();
    return fetchMyStages().then(() => {
      if (panel.isConnected && !panel.classList.contains('hidden')) { paint(); placeIdentityDropdown(panel, panel._anchor); }
    }).catch(() => {});
  }

  function refreshIdentityDropdownIfOpen() {
    const panel = document.getElementById('vyIdentityDropdown');
    if (panel && !panel.classList.contains('hidden')) {
      renderIdentityDropdown(panel, 'personal')
        .then(() => placeIdentityDropdown(panel, panel._anchor))
        .catch(() => {});
    }
  }

  // stage view identity selector (same menu) mounted near stage name
  function mountStageIdentitySelector(stage) {
    const root = document.getElementById('vyStageViewRoot'); if (!root) return;
    const nameEl = root.querySelector('.vys-name');
    if (!nameEl || nameEl.closest('.vys-id-trigger-stage')) return;
    // Drop stale hidden stage popovers left behind by a previous stage render.
    document.querySelectorAll('.vys-id-dropdown.hidden').forEach(d => { if (d.id !== 'vyIdentityDropdown') d.remove(); });
    const wrap = document.createElement('div');
    wrap.className = 'vys-id-trigger vys-id-trigger-stage';
    wrap.setAttribute('role', 'button');
    wrap.tabIndex = 0;
    wrap.setAttribute('aria-haspopup', 'menu');
    wrap.setAttribute('aria-expanded', 'false');
    wrap.style.position = 'relative';
    wrap.style.background = 'transparent';
    wrap.style.border = '0';
    wrap.style.padding = '0';
    wrap.style.margin = '0';
    wrap.style.color = 'inherit';
    wrap.style.textAlign = 'inherit';
    wrap.style.cursor = 'pointer';
    wrap.style.display = 'inline-flex';
    wrap.style.alignItems = 'center';
    wrap.style.gap = '8px';
    nameEl.parentElement.insertBefore(wrap, nameEl);
    wrap.appendChild(nameEl);
    const arrow = document.createElement('span');
    arrow.className = 'vys-id-arrow';
    arrow.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="m6 9 6 6 6-6"/></svg>';
    wrap.appendChild(arrow);
    const dd = document.createElement('div');
    dd.className = 'vys-id-dropdown hidden';
    dd.setAttribute('role','menu');
    dd._anchor = wrap;
    document.body.appendChild(dd);
    wrap.onclick = async (e) => {
      e.preventDefault(); e.stopPropagation();
      const open = dd.classList.contains('hidden');
      closeIdentityDropdown();
      if (open) {
        renderIdentityDropdown(dd, 'stage');
        dd.classList.remove('hidden');
        wrap.setAttribute('aria-expanded','true');
        placeIdentityDropdown(dd, wrap);
      }
    };
    wrap.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); wrap.click(); } };
  }

  function hookNavigation() {
    if (!BR) return;
    const base = BR.navigate;
    // wrap navigate to render stage pages
    const wrapped = function(page) {
      closeIdentityDropdown();
      // While acting as a Stage, the Stage interface is the account: personal
      // pages are never shown and the Stage view is the only destination.
      if (isStageModeActive() && page !== 'stageView') {
        const active = getActiveStage();
        if (state.viewingStageId) page = 'stageView';
        else if (active) { openStage(active.id); return; }
      }
      if (typeof base === 'function') base(page);
      else {
        // fallback
        document.querySelectorAll('.page').forEach(p=>p.classList.remove('active'));
        const el = document.getElementById(page+'Page'); if (el) el.classList.add('active');
      }
      if (page === 'stages') { ensureStagePages(); renderStagesHome(); fetchMyStages().then(renderStagesHome); }
      mountCreateEntryPoints();
      mountStageNotificationBadge();
      if (page === 'notifications') setTimeout(updateStageNotificationBadge, 1500);
      renderIdentityBadge();
      ensureCreateButtonInProfile();
    };
    try { BR.navigate = wrapped; } catch {}
    // The app calls its own lexical navigate() for most buttons; patch the
    // global binding too so Stage mode cannot be bypassed by internal calls.
    try { if (typeof window.navigate === 'function' && window.navigate !== wrapped) window.navigate = wrapped; } catch {}
  }

  function install(bridge) {
    BR = bridge;
    ensureStyles();
    if (window.VYBORA_STAGE_LIVE) window.VYBORA_STAGE_LIVE.install(bridge, { T, esc });
    state.active = loadActive();
    ensureStagePages();

    // expose closeModal fallback
    if (!BR.closeModal && typeof window.closeModal === 'function') BR.closeModal = window.closeModal;
    if (!BR.modal && typeof window.modal === 'function') BR.modal = window.modal;

    hookNavigation();
    installBridgePatches();
    // The app also opens the composer through lexical references, so observe the
    // modal root instead of relying only on the wrapped bridge function.
    const modalRootEl = document.getElementById('modalRoot');
    if (modalRootEl && typeof MutationObserver === 'function') {
      const mo = new MutationObserver(() => {
        try { if (modalRootEl.querySelector('#vyPostContent, #postText')) injectComposerIdentity(); } catch {}
        try { if (modalRootEl.querySelector('#vyStoryText')) injectStoryIdentity(); } catch {}
      });
      mo.observe(modalRootEl, { childList:true, subtree:true });
    }
    mountCreateEntryPoints();
    mountStageNotificationBadge();
    setTimeout(mountStageNotificationBadge, 600);
    renderIdentityBadge();
    ensureCreateButtonInProfile();
    setTimeout(openStageFromDeepLink, 0);
    window.addEventListener('hashchange', openStageFromDeepLink);

    // load stages after auth/profile ready
    if (uid()) fetchMyStages().then(() => { renderIdentityBadge(); mountCreateEntryPoints(); mountStageNotificationBadge(); enterActiveStageIfNeeded(); });

    // re-render when profile menu opens / DOM changes
    document.addEventListener('click', (e) => {
      const t = e.target;
      if (t && (t.id === 'profileOptions' || t.closest?.('#profileOptions'))) {
        setTimeout(() => {
          const menu = document.querySelector('#modalRoot .post-menu');
          if (menu && !menu.querySelector('#vyCreateStageMenuBtn')) {
            const b = document.createElement('button');
            b.id = 'vyCreateStageMenuBtn';
            b.className = 'btn secondary';
            b.textContent = '◈  ' + T('إنشاء VYBORA STAGE','Create VYBORA STAGE','Create VYBORA STAGE','Create VYBORA STAGE');
            b.onclick = () => { if (BR.closeModal) BR.closeModal(); openWizard(); };
            menu.prepend(b);
            const my = document.createElement('button');
            my.className = 'btn secondary';
            my.textContent = '◈  ' + T('منصاتي','My Stages','Mes Stages','Sahnelerim');
            my.onclick = () => { if (BR.closeModal) BR.closeModal(); navigate('stages'); };
            menu.prepend(my);
          }
        }, 60);
      }
    });

    // keep in sync after login
    window.addEventListener('vy:auth-ready', () => { state._deepLinkOpened = null; fetchMyStages().then(() => { renderIdentityBadge(); enterActiveStageIfNeeded(); }).then(openStageFromDeepLink); });
    document.addEventListener('DOMContentLoaded', () => { mountCreateEntryPoints(); renderIdentityBadge(); ensureCreateButtonInProfile(); });
    document.addEventListener('click', (e) => { if (!e.target?.closest?.('.vys-id-trigger, .vys-id-dropdown')) closeIdentityDropdown(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { closeIdentityDropdown(); closeStageDrawer(); } });
    window.addEventListener('resize', scheduleDropdownFit);
    window.addEventListener('scroll', scheduleDropdownFit, true);
  }

  function refresh() { return fetchMyStages().then(()=>{ renderIdentityBadge(); mountStageNotificationBadge(); syncStageChrome(); if (BR?.state?.page==='stages') renderStagesHome(); }); }

  window.VYBORA_STAGE = {
    install,
    refresh,
    openWizard,
    openStage,
    restoreStageView: async (stageId, tab = 'overview', settingsSection = 'general') => {
      if (!stageId) return;
      state.viewingStageId = stageId;
      state.stageTab = tab || 'overview';
      state.stageSettingsSection = settingsSection || 'general';
      ensureStagePages();
      navigate('stageView');
      await renderStageView(stageId);
    },
    openIdentitySwitcher,
    getActive: () => ({ ...state.active, stage: getActiveStage() }),
    getMyStages: () => state.myStages.slice(),
    isActingAsStage,
    // Bind the shared composer/story payloads to the active Stage identity.
    tagComposerPayload: (payload, isEdit=false) => {
      const active = getActiveStage();
      if (isEdit || !active || !payload || payload.stage_id) return payload;
      payload.stage_id = active.id;
      payload.stage_visibility = payload.stage_visibility || (payload.privacy === 'friends' ? 'followers' : payload.privacy === 'private' ? 'private' : 'public');
      payload.content_kind = payload.content_kind || 'post';
      payload.post_status = payload.post_status || 'published';
      return payload;
    },
    tagStoryPayload: (payload) => {
      const active = getActiveStage();
      if (!active || !payload || payload.stage_id) return payload;
      payload.stage_id = active.id;
      payload.visibility = payload.visibility || payload.privacy || 'public';
      return payload;
    },
    can,
    closeModal: () => { try { if (BR?.closeModal) return BR.closeModal(); } catch {} if (typeof window.closeModal==='function') return window.closeModal(); const r=document.getElementById('modalRoot'); if(r) r.innerHTML=''; },
    _state: state
  };
  // ---------- PART 3: STAGE CONTENT / SETTINGS / MANAGEMENT (real, additive) ----------
  function canManageStage(stage){ const r = activeRole(stage); return can(r,'manage_content') || can(r,'manage_settings') || can(r,'moderate') || can(r,'manage_team'); }
  function canModerateStage(stage){ return can(activeRole(stage),'moderate'); }
  function canManageSettings(stage){ return can(activeRole(stage),'manage_settings'); }

  function stageTabsHTML(activeTab, myRole){
    const manager = !!myRole;
    const allowed = (perm) => !perm || can(myRole, perm);
    const tabs = [
      ['overview', T('نظرة عامة','Overview','Aperçu','Genel')],
      ['ai', T('الذكاء الاصطناعي','Stage AI','IA de la Stage','Stage AI')],
      ['content', T('المحتوى','Content','Contenu','İçerik')],
      ['stories', T('القصص','Stories','Stories','Hikayeler')],
      ['media', T('الوسائط','Media','Médias','Medya')],
      ['events', T('الأحداث','Events','Événements','Etkinlikler')],
      ['voice', 'Voice Drops'],
      ['realm', 'REALM'],
      ['live', T('بث مباشر','Live','Live','Canlı')],
      ['community', T('المجتمع','Community','Communauté','Topluluk')]
    ];
    if (manager) {
      [
        ['backstage', 'Backstage', 'view_backstage'],
        ['audience', T('الجمهور','Audience','Audience','Kitle'), 'moderate'],
        ['comments', T('التعليقات','Comments','Commentaires','Yorumlar'), 'moderate'],
        ['team', T('الفريق','Team','Équipe','Ekip'), 'manage_team'],
        ['verification', T('التحقق','Verification','Vérification','Doğrulama'), 'manage_settings'],
        ['reports', T('البلاغات','Reports','Signalements','Şikayetler'), 'moderate'],
        ['insights', T('الإحصاءات','Insights','Statistiques','Analiz'), 'analytics'],
        ['logs', T('السجل','Log','Journal','Kayıt'), 'view_backstage'],
        ['settings', T('الإعدادات','Settings','Paramètres','Ayarlar'), 'manage_settings']
      ].forEach(([k,l,perm]) => { if (allowed(perm)) tabs.push([k,l]); });
    }
    const current = tabs.some(t => t[0] === activeTab) ? activeTab : 'overview';
    return `<div class="vys-tabs" role="tablist" aria-label="${esc(T('أقسام المنصة','Stage sections','Sections de la stage','Stage bölümleri'))}">${tabs.map(([k,l])=>`<button type="button" role="tab" aria-selected="${current===k?'true':'false'}" class="vys-tab ${current===k?'active':''}" data-stage-tab="${k}">${esc(l)}</button>`).join('')}</div>`;
  }

  async function fetchStagePosts(stageId, {includeHidden=false, limit=60}={}){
    let q = `/rest/v1/posts?select=*&stage_id=eq.${encodeURIComponent(stageId)}&order=is_pinned.desc,created_at.desc&limit=${Math.max(1, Number(limit)||60)}`;
    if(!includeHidden) q += `&or=(post_status.is.null,post_status.eq.published,post_status.eq.scheduled)`;
    return await api(q).catch(()=>[]);
  }
  async function fetchStageStories(stageId){
    return await api(`/rest/v1/stories?select=*&stage_id=eq.${encodeURIComponent(stageId)}&order=created_at.desc&limit=40`).catch(()=>[]);
  }
  async function fetchStageSettings(stageId){
    const rows = await api(`/rest/v1/vy_stage_settings?stage_id=eq.${encodeURIComponent(stageId)}&select=*&limit=1`).catch(()=>[]);
    return (rows&&rows[0]) || null;
  }
  async function upsertStageSettings(stageId, patch){
    const payload = { stage_id: stageId, ...patch, updated_at: new Date().toISOString() };
    return await api('/rest/v1/vy_stage_settings', { method:'POST', headers:{Prefer:'resolution=merge-duplicates,return=representation'}, body: JSON.stringify(payload) }).catch(async (e)=>{
      // fallback patch
      return await api(`/rest/v1/vy_stage_settings?stage_id=eq.${encodeURIComponent(stageId)}`, { method:'PATCH', headers:{Prefer:'return=representation'}, body: JSON.stringify(patch) });
    });
  }

  // PART 5: Stage AI is an additive module (vybora-stage-ai.js). The Stage view
  // only delegates; all AI logic, data isolation and UI live in the module.
  async function renderStageAiTab(stage, myRole){
    const root = document.getElementById('vyStageTabBody'); if(!root) return;
    if(!window.VYBORA_STAGE_AI || typeof window.VYBORA_STAGE_AI.renderTab !== 'function'){
      root.innerHTML = `<div class="vys-empty">${esc(T('وحدة Stage AI غير محمّلة.','Stage AI module is not loaded.','Module IA non chargé.','Stage AI modülü yüklenmedi.'))}</div>`;
      return;
    }
    return window.VYBORA_STAGE_AI.renderTab(root, stage, {
      myRole,
      manager: !!myRole,
      canManage: canManageStage(stage),
      canConfigure: ['owner','administrator'].includes(myRole)
    });
  }

  async function renderStageTab(stage, tab){
    const root = document.getElementById('vyStageTabBody'); if(!root) return;
    if (tab === 'stage-notifications') { if (window.VYBORA_B1_NOTIFICATIONS) return window.VYBORA_B1_NOTIFICATIONS.renderStageInto(root, stage.id); }
    if (tab === 'b1-relationships') { if (window.VYBORA_B1_RELATIONSHIPS) return window.VYBORA_B1_RELATIONSHIPS.renderStageRelationshipsInto(root, stage.id); }
    const myRole = activeRole(stage);
    const manager = !!myRole;
    const TAB_PERMISSION = { backstage:'view_backstage', audience:'moderate', comments:'moderate', team:'manage_team', verification:'manage_settings', reports:'moderate', insights:'analytics', logs:'view_backstage', settings:'manage_settings' };
    const requiredPerm = TAB_PERMISSION[tab];
    if (requiredPerm && !can(myRole, requiredPerm)) {
      toast(T('ليست لديك صلاحية','No permission','Permission refusée','İzin yok'));
      tab = 'overview';
      state.stageTab = 'overview';
    }
    const settings = await fetchStageSettings(stage.id).catch(()=>null);
    state.viewingSettings = settings;
    if(tab === 'overview') return renderStageOverview(stage, settings);
    if(tab === 'ai') return renderStageAiTab(stage, myRole);
    if(tab === 'content') return renderStageContent(stage, settings, manager);
    if(tab === 'stories') return renderStageStories(stage, settings, manager);
    if(tab === 'media') return renderStageMedia(stage, settings, manager);
    if(tab === 'backstage') return renderStageBackstage(stage, settings, manager);
    if(tab === 'voice') return renderStageVoice(stage, settings, manager);
    if(tab === 'realm') return renderStageRealm(stage, settings, manager);
    if(tab === 'events') return renderStageEvents(stage, settings, manager);
    if(tab === 'live') return renderStageLive(stage, settings, manager);
    if(tab === 'audience') return renderStageAudience(stage, settings, manager);
    if(tab === 'community') return renderStageCommunity(stage, settings, manager);
    if(tab === 'comments') return renderStageComments(stage, settings, manager);
    if(tab === 'team') return renderStageTeam(stage, settings, manager);
    if(tab === 'verification') return renderStageVerification(stage, settings, manager);
    if(tab === 'reports') return renderStageReports(stage, settings, manager);
    if(tab === 'settings') return renderStageSettings(stage, settings, manager);
    if(tab === 'insights') return renderStageInsights(stage, settings, manager);
    if(tab === 'logs') return renderStageLogs(stage, settings, manager);
    if(tab === 'stage-search') return renderStageSearch(stage);
    if(tab === 'stage-notifications') return renderStageNotifications(stage);
    return renderStageOverview(stage, settings);
  }

  function bindStageTabs(stage){
    document.querySelectorAll('[data-stage-tab]').forEach(btn=>{
      btn.setAttribute('role','tab');
      btn.onclick=()=>{ state.stageTab = btn.dataset.stageTab; renderStageView(stage.id); };
    });
  }

  async function renderStageOverview(stage, settings){
    const root = document.getElementById('vyStageTabBody'); if(!root) return;
    const manager = canManageStage(stage);
    const posts = await fetchStagePosts(stage.id,{includeHidden:manager}).catch(()=>[]);
    const visible = posts.filter(p => (p.post_status||'published') !== 'deleted');
    const tab = state.profileTab || 'all';
    const quick = stageQuickCardHTML(stage, state.stageMetrics || await fetchStageCounts(stage, posts, state.members).catch(()=>null));
    let panel = '';

    if (tab === 'photos' || tab === 'videos') {
      const wantImage = tab === 'photos';
      const media = visible.filter(p => {
        const t = String(p.media_type || p.media_url || '').toLowerCase();
        return wantImage ? (t.includes('image') || /\.(jpg|jpeg|png|gif|webp)(\?|$)/.test(t)) : (t.includes('video') || /\.(mp4|webm|mov)(\?|$)/.test(t));
      });
      panel = `<div class="page-head"><h3 style="margin:0">${esc(wantImage?T('الصور','Photos','Photos','Fotoğraflar'):T('الفيديو','Videos','Vidéos','Videolar'))}</h3><span class="small muted">${esc(String(media.length))}</span></div>
        ${media.length?`<div class="vys-photo-grid">${media.map(p=>`<div class="vys-photo-tile" data-stage-media-post="${esc(p.id)}" role="button" tabindex="0" title="${esc((p.content||'').slice(0,80))}">${wantImage?`<img src="${esc(p.media_url)}" alt="" loading="lazy" onerror="this.style.display='none'">`:`<video src="${esc(p.media_url)}" muted preload="metadata" playsinline></video><span class="play">▶</span>`}</div>`).join('')}</div>`:`<div class="vys-empty">${esc(T('لا توجد وسائط من هذا النوع بعد.','No media of this type yet.','Aucun média de ce type.','Bu türde medya yok.'))}</div>`}`;
    } else if (tab === 'stories') {
      const [stories, lives] = await Promise.all([
        fetchStageStories(stage.id).catch(()=>[]),
        api(`/rest/v1/vy_stage_live_sessions?stage_id=eq.${encodeURIComponent(stage.id)}&select=*&order=created_at.desc&limit=20`).catch(()=>[])
      ]);
      const storyRows = (stories||[]).filter(s => !s.deleted_at && !s.archived_at);
      const liveRows = (Array.isArray(lives) ? lives : []).filter(l => l.status === 'live');
      let seenMap = {};
      try { seenMap = JSON.parse(localStorage.getItem('vy_seen_stage_stories_v1') || '{}'); } catch {}
      panel = `<div class="page-head"><h3 style="margin:0">${esc(T('القصص والبث المباشر','Stories & Live','Stories & Live','Hikâyeler ve Canlı'))}</h3></div>
        ${liveRows.length && window.VYBORA_STAGE_LIVE ? `<div class="vys-section-title">${esc(T('مباشر الآن','Live Now','En direct','Şimdi Canlı'))}</div><div class="vys-live-discovery-grid">${liveRows.map(l => window.VYBORA_STAGE_LIVE.liveDiscoveryCardHTML({ ...l, stage })).join('')}</div>` : ''}
        ${storyRows.length ? `<div class="vys-story-strip">${storyRows.map((s, idx) => {
          const isSeen = !!seenMap[String(s.id)];
          const thumb = s.media_url && !String(s.media_type||'').startsWith('video') ? `<img src="${esc(s.media_url)}" alt="" loading="lazy">` : (s.media_url ? `<video src="${esc(s.media_url)}" muted preload="metadata"></video>` : esc(stageInitial(stage.name)));
          return `<button type="button" class="vys-story-circle" data-open-story-idx="${idx}">
            <div class="vys-story-ring ${isSeen ? 'seen' : ''}"><div class="vys-story-ring-inner">${thumb}</div></div>
            <span>${esc((s.text_content || stage.name || 'Story').slice(0, 14))}</span>
          </button>`;
        }).join('')}</div>` : `<div class="vys-empty">${esc(T('لا توجد قصص نشطة حالياً.','No active stories right now.','Aucune story active.','Aktif hikâye yok.'))}</div>`}`;
      setTimeout(() => {
        root.querySelectorAll('[data-open-story-idx]').forEach(btn => {
          btn.onclick = () => openStageStoryViewer(stage, storyRows, Number(btn.dataset.openStoryIdx) || 0);
        });
        root.querySelectorAll('[data-watch-live]').forEach(card => {
          card.onclick = () => {
            const s = liveRows.find(r => String(r.id) === String(card.dataset.watchLive));
            if (s && window.VYBORA_STAGE_LIVE) window.VYBORA_STAGE_LIVE.openLiveViewer(stage, s);
          };
        });
      }, 0);
    } else if (tab === 'about') {
      const link = stagePrimaryLink(stage, settings);
      panel = `<div class="page-head"><h3 style="margin:0">${esc(T('حول المنصة','About this stage','À propos de la stage','Stage hakkında'))}</h3></div>
        <div class="vys-list">
          <div class="vys-item"><div class="meta"><b>${esc(T('الوصف','Description','Description','Açıklama'))}</b><span>${esc(stage.bio||stage.description||'—')}</span></div></div>
          <div class="vys-item"><div class="meta"><b>${esc(T('الفئة','Category','Catégorie','Kategori'))}</b><span>${esc(stage.category||'—')}</span></div></div>
          <div class="vys-item"><div class="meta"><b>${esc(T('البلد','Country','Pays','Ülke'))}</b><span>${esc(stage.country||'—')}</span></div></div>
          ${link?`<div class="vys-item"><div class="meta"><b>${esc(T('رابط','Link','Lien','Bağlantı'))}</b><span><a href="${esc(link.url)}" target="_blank" rel="noopener noreferrer">${esc(link.label)}</a></span></div></div>`:''}
          <div class="vys-item"><div class="meta"><b>${esc(T('الخصوصية','Privacy','Confidentialité','Gizlilik'))}</b><span>${esc(stage.visibility==='private'?T('خاص','Private','Privée','Gizli'):T('عام','Public','Publique','Herkese açık'))}</span></div></div>
        </div>`;
    } else if (tab === 'followers') {
      const list = manager ? (state.followers || await fetchFollowers(stage.id).catch(()=>[])) : await fetchFollowers(stage.id).catch(()=>[]);
      const profiles = await enrichProfiles(list).catch(()=>({}));
      const emptyFollowers = (Number(stage.follower_count) || 0) > 0
        ? T('قائمة المتابعين غير متاحة للعرض','The followers list isn’t available to view','La liste des abonnés n’est pas accessible','Takipçi listesi görüntülenemiyor')
        : T('لا يوجد متابعون بعد.','No followers yet.','Aucun abonné.','Henüz takipçi yok.');
      panel = `<div class="page-head"><h3 style="margin:0">${esc(T('المتابعون','Followers','Abonnés','Takipçiler'))} <span class="small muted">${esc(fmtNum(stage.follower_count))}</span></h3></div>
        ${(list&&list.length)?`<div class="vys-list">${list.slice(0,60).map(f=>`<div class="vys-item"><div class="meta"><b>${esc(profiles[f.user_id]?.full_name || f.user_id)}</b><span>${esc(f.status||'active')}</span></div></div>`).join('')}</div>`:`<div class="vys-empty">${esc(emptyFollowers)}</div>`}`;
    } else {
      const engagement = await loadStageEngagement(visible).catch(()=>({}));
      panel = `${manager ? stageComposerCard(stage) : ''}
        ${visible.length ? `<div class="vys-feed-main" id="vyStageFeed">${visible.slice(0,20).map(p=>stagePostCard(stage,p,engagement[String(p.id)]||{})).join('')}</div>` : `<div class="vys-card"><div class="vys-empty">${esc(T('لا توجد منشورات بعد. انشر أول محتوى للمنصة.','No stage posts yet. Publish your first stage content.','Aucune publication.','Henüz gönderi yok.'))}</div></div>`}`;
    }

    const isFeed = !['photos','videos','stories','about','followers'].includes(tab);
    root.innerHTML = `<div class="vys-feed-layout">
      <div class="vys-feed-main">${isFeed ? panel : `<div class="vys-card">${panel}</div>`}</div>
      <aside class="vys-feed-rail">${quick}${stageLatestVideosCard(stage, visible)}</aside>
    </div>`;
    bindStageOverview(stage, root, visible);
    bindStagePostActions(stage, root);
  }
  function stagePostRow(stage,p,compact=false){
    const when = p.created_at ? new Date(p.created_at).toLocaleString() : '';
    const kind = p.content_kind || 'post';
    const status = p.post_status || 'published';
    const badge = [status!=='published'?status:null, p.is_pinned?'pinned':null, p.is_featured?'featured':null, kind!=='post'?kind:null].filter(Boolean).join(' · ');
    const body = esc((p.content||'').slice(0, compact?160:400) || (p.media_url ? `[${p.media_type||'media'}]` : ''));
    return `<div class="vys-item" style="align-items:flex-start">
      <div class="meta">
        <b>${esc(stage.name)} <span class="small muted">@${esc(stage.handle||'')}</span></b>
        <span>${esc(when)} ${badge?`· ${esc(badge)}`:''}</span>
        <div style="margin-top:6px;white-space:pre-wrap;line-height:1.7">${body}${(p.content||'').length>(compact?160:400)?'…':''}</div>
        ${p.media_url && (p.media_type||'').startsWith('image') ? `<img src="${esc(p.media_url)}" alt="" style="margin-top:8px;max-width:100%;border-radius:12px;border:1px solid var(--line)">`:''}
        ${p.media_url && (p.media_type||'').startsWith('video') ? `<video src="${esc(p.media_url)}" controls style="margin-top:8px;max-width:100%;border-radius:12px;border:1px solid var(--line)"></video>`:''}
        ${p.media_url && (p.media_type||'').startsWith('audio') ? `<audio src="${esc(p.media_url)}" controls style="margin-top:8px;width:100%"></audio>`:''}
      </div>
      ${canManageStage(stage)?`<div style="display:flex;gap:6px;flex-wrap:wrap">
        <button class="btn ghost" data-stage-post-edit="${esc(p.id)}">${esc(T('تعديل','Edit','Modifier','Düzenle'))}</button>
        <button class="btn ghost" data-stage-post-pin="${esc(p.id)}">${esc(p.is_pinned?T('إلغاء التثبيت','Unpin','Détacher','Sabitlemeyi kaldır'):T('تثبيت','Pin','Épingler','Sabitle'))}</button>
        ${(status==='deleted'||status==='archived')
          ? `<button class="btn ghost" data-stage-post-restore="${esc(p.id)}">${esc(T('استعادة','Restore','Restaurer','Geri yükle'))}</button>`
          : `<button class="btn ghost" data-stage-post-hide="${esc(p.id)}">${esc(status==='hidden'?T('إظهار','Unhide','Afficher','Göster'):T('إخفاء','Hide','Masquer','Gizle'))}</button>
             <button class="btn ghost" data-stage-post-archive="${esc(p.id)}">${esc(T('أرشفة','Archive','Archiver','Arşivle'))}</button>
             <button class="btn ghost" data-stage-post-del="${esc(p.id)}">${esc(T('حذف','Delete','Supprimer','Sil'))}</button>`}
      </div>`:''}
    </div>`;
  }

  function bindStagePostActions(stage, root){
    root.querySelectorAll('[data-stage-post-edit]').forEach(b=>b.onclick=async()=>{ const p = await fetchPostById(b.dataset.stagePostEdit); if(p) openStageComposer(stage,p); });
    root.querySelectorAll('[data-stage-post-pin]').forEach(b=>b.onclick=()=>togglePostFlag(stage,b.dataset.stagePostPin,'is_pinned'));
    root.querySelectorAll('[data-stage-post-hide]').forEach(b=>b.onclick=()=>toggleHidePost(stage,b.dataset.stagePostHide));
    root.querySelectorAll('[data-stage-post-archive]').forEach(b=>b.onclick=()=>archiveStagePost(stage,b.dataset.stagePostArchive));
    root.querySelectorAll('[data-stage-post-restore]').forEach(b=>b.onclick=()=>restoreStagePost(stage,b.dataset.stagePostRestore));
    root.querySelectorAll('[data-stage-post-del]').forEach(b=>b.onclick=()=>deleteStagePost(stage,b.dataset.stagePostDel));
  }

  // ---------- Stage social layer: feed, reactions, comments, composer ----------
  function postIdValue(id) { return /^\d+$/.test(String(id)) ? Number(id) : String(id); }

  async function loadStageEngagement(posts) {
    const ids = (posts || []).map(p => String(p.id)).filter(Boolean);
    const map = {};
    ids.forEach(id => { map[id] = { likes: 0, comments: 0, mine: false }; });
    if (!ids.length) return map;
    const list = ids.map(encodeURIComponent).join(',');
    const [likeRows, commentRows] = await Promise.all([
      api(`/rest/v1/likes?post_id=in.(${list})&select=id,post_id,user_id,reaction_type`).catch(() => []),
      api(`/rest/v1/comments?post_id=in.(${list})&select=id,post_id`).catch(() => [])
    ]);
    (likeRows || []).forEach(r => { const k = String(r.post_id); if (!map[k]) return; map[k].likes++; if (r.user_id === uid()) map[k].mine = true; });
    (commentRows || []).forEach(r => { const k = String(r.post_id); if (map[k]) map[k].comments++; });
    return map;
  }

  function stagePostMediaHTML(p, clickable = true) {
    if (!p || !p.media_url) return '';
    const t = String(p.media_type || '');
    const open = clickable ? ` data-stage-media-open="${esc(p.id)}"` : '';
    if (t.startsWith('video')) return `<div class="vys-post-media"${open}><video src="${esc(p.media_url)}" controls preload="metadata" playsinline></video></div>`;
    if (t.startsWith('audio')) return `<div class="vys-post-media"><audio src="${esc(p.media_url)}" controls></audio></div>`;
    return `<div class="vys-post-media"${open}><img src="${esc(p.media_url)}" alt="" loading="lazy" onerror="this.style.display='none'"></div>`;
  }

  function stagePostCard(stage, p, m = {}) {
    const when = p.created_at ? new Date(p.created_at).toLocaleString() : '';
    const status = p.post_status || 'published';
    const vis = p.stage_visibility || p.privacy || 'public';
    const badge = [status !== 'published' ? status : null, p.is_pinned ? T('مثبت','Pinned','Épinglé','Sabit') : null, p.is_featured ? T('مميز','Featured','En vedette','Öne çıkan') : null].filter(Boolean).join(' · ');
    return `<article class="vys-post" data-stage-post-card="${esc(p.id)}">
      <div class="vys-post-head">
        ${stageAvatarHTML(stage, 'vys-avatar')}
        <div class="meta">
          <b>${esc(stage.name)} ${stage.is_verified ? '<span class="vx-verified" role="img" aria-label="Verified" title="Verified"></span>' : ''}</b>
          <span><bdi dir="ltr">@${esc(stage.handle || '')}</bdi> · ${esc(when)} · ${esc(vis)}${badge ? ' · ' + esc(badge) : ''}</span>
        </div>
        <button type="button" class="vys-post-menu" data-stage-post-more="${esc(p.id)}" aria-label="${esc(T('خيارات','Options','Options','Seçenekler'))}">⋯</button>
      </div>
      ${p.content ? `<div class="vys-post-content">${esc(p.content)}</div>` : ''}
      ${stagePostMediaHTML(p)}
      <div class="vys-post-stats">
        <span data-like-count="${esc(p.id)}">♥ ${esc(fmtNum(m.likes || 0))}</span>
        <span data-comment-count="${esc(p.id)}">💬 ${esc(fmtNum(m.comments || 0))}</span>
      </div>
      <div class="vys-post-actions">
        <button type="button" class="vys-post-action ${m.mine ? 'active' : ''}" data-stage-like="${esc(p.id)}">♥ <span class="lbl">${esc(T('إعجاب','Like','J’aime','Beğen'))}</span></button>
        <button type="button" class="vys-post-action" data-stage-comment="${esc(p.id)}">💬 <span class="lbl">${esc(T('تعليق','Comment','Commenter','Yorum'))}</span></button>
        <button type="button" class="vys-post-action" data-stage-share="${esc(p.id)}">↗ <span class="lbl">${esc(T('مشاركة','Share','Partager','Paylaş'))}</span></button>
      </div>
    </article>`;
  }

  function stageComposerCard(stage) {
    return `<div class="vys-compose-card" id="vyStageComposerCard">
      <div class="vys-compose-top">
        ${stageAvatarHTML(stage, 'vys-avatar')}
        <textarea id="vyInlineStageText" class="vys-compose-input" rows="1" placeholder="${esc(T('أنشئ منشورًا للمسرح...','Create a post for the Stage...','Créez une publication pour la stage...','Stage için gönderi oluştur...'))}" style="cursor:text;resize:vertical;min-height:42px;text-align:start"></textarea>
      </div>
      <div class="vys-compose-tools">
        <button type="button" class="vys-compose-tool photo" data-vy-compose="photo">📷 ${esc(T('صورة/كاميرا','Photo / Camera','Photo / Caméra','Fotoğraf / Kamera'))}</button>
        <button type="button" class="vys-compose-tool photo" data-vy-compose="camera">📸 ${esc(T('كاميرا','Camera','Caméra','Kamera'))}</button>
        <button type="button" class="vys-compose-tool live" data-vy-compose="live">🔴 ${esc(T('بث مباشر','Live','Live','Canlı'))}</button>
        <button type="button" class="vys-compose-tool story" data-vy-compose="story">⏱ ${esc(T('قصة 24 ساعة','24h story','Story 24 h','24 saatlik hikâye'))}</button>
        <button type="button" class="vys-compose-tool" data-vy-compose="publish" style="margin-inline-start:auto;color:var(--accent)">➤ ${esc(T('نشر','Publish','Publier','Yayınla'))}</button>
      </div>
    </div>`;
  }

  function stageLatestVideosCard(stage, posts) {
    const vids = (posts || []).filter(p => String(p.media_type || '').startsWith('video') && p.media_url).slice(0, 4);
    if (!vids.length) return '';
    return `<div class="vys-rail-card"><h4>${esc(T('أحدث الفيديوهات','Latest videos','Dernières vidéos','Son videolar'))}</h4>
      ${vids.map(p => `<div class="vys-rail-video" data-rail-video="${esc(p.id)}">
        <div class="thumb"><video src="${esc(p.media_url)}" muted preload="metadata" playsinline></video></div>
        <div class="meta"><b>${esc((p.content || T('فيديو من المسرح','Stage video','Vidéo de la stage','Stage videosu')).slice(0, 60))}</b><span>${esc(p.created_at ? new Date(p.created_at).toLocaleDateString() : '')}</span></div>
      </div>`).join('')}
    </div>`;
  }

  function bindStageOverview(stage, root, posts) {
    const byId = (id) => (posts || []).find(p => String(p.id) === String(id));
    bindStageComposer(stage, root);
    root.querySelectorAll('[data-stage-like]').forEach(b => { b.onclick = () => toggleStagePostLike(stage, b.dataset.stageLike, b); });
    root.querySelectorAll('[data-stage-comment]').forEach(b => { b.onclick = () => { const p = byId(b.dataset.stageComment); if (p) openStagePostDetail(stage, p); }; });
    root.querySelectorAll('[data-stage-share]').forEach(b => { b.onclick = () => { const p = byId(b.dataset.stageShare); if (p) shareStagePost(stage, p); }; });
    root.querySelectorAll('[data-stage-media-open]').forEach(el => { el.onclick = (e) => { if (e.target.closest('video,audio')) return; const p = byId(el.dataset.stageMediaOpen); if (p) openStageMediaViewer(stage, p); }; });
    root.querySelectorAll('[data-stage-post-more]').forEach(b => { b.onclick = () => { const p = byId(b.dataset.stagePostMore); if (p) openStagePostMenu(stage, p); }; });
    root.querySelectorAll('[data-stage-media-post]').forEach(el => { el.onclick = () => { const p = byId(el.dataset.stageMediaPost); if (p) openStageMediaViewer(stage, p); }; });
    root.querySelectorAll('[data-rail-video]').forEach(el => { el.onclick = () => { const p = byId(el.dataset.railVideo); if (p) openStageMediaViewer(stage, p); }; });
    // Stage post like counts open the unified reactors list (same interface
    // as posts/comments).
    root.querySelectorAll('[data-like-count]').forEach(el => {
      el.style.cursor = 'pointer';
      el.addEventListener('click', e => {
        e.stopPropagation();
        const pid = el.dataset.likeCount;
        if (window.VYBORA_REACTORS_LIST?.open) window.VYBORA_REACTORS_LIST.open({ type: 'post', id: pid });
      });
    });
  }

  function bindStageComposer(stage, root) {
    const card = root.querySelector('#vyStageComposerCard');
    if (!card) return;
    const pick = (capture) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = capture ? 'image/*' : 'image/*,video/*';
      if (capture) input.capture = 'environment';
      input.hidden = true;
      card.appendChild(input);
      input.onchange = async () => {
        const f = input.files?.[0];
        input.value = '';
        if (f) await quickStageMediaPost(stage, f);
      };
      return input;
    };
    const galleryInput = pick(false);
    const cameraInput = pick(true);
    card.querySelectorAll('[data-vy-compose]').forEach(b => {
      b.onclick = async () => {
        const k = b.dataset.vyCompose;
        if (k === 'photo') return galleryInput.click();
        if (k === 'camera') return cameraInput.click();
        if (k === 'story') return openStageStoryComposer(stage);
        if (k === 'live') return openLiveEditor(stage);
        if (k === 'publish') return publishInlineStagePost(stage);
      };
    });
  }

  async function toggleStagePostLike(stage, postId, btn) {
    if (!uid()) return;
    const actStage = window.VYBORA_STAGE_SOCIAL?.activeStage?.() || null;
    try {
      const mine = await api(`/rest/v1/likes?post_id=eq.${encodeURIComponent(postId)}&user_id=eq.${encodeURIComponent(uid())}&select=id&limit=1`);
      const existing = Array.isArray(mine) ? mine[0] : null;
      if (existing) await api(`/rest/v1/likes?id=eq.${encodeURIComponent(existing.id)}`, { method:'DELETE', headers:{ Prefer:'return=minimal' } });
      else {
        const body = { post_id: postIdValue(postId), user_id: uid(), reaction_type: 'like', reaction: 'like' };
        if (actStage?.id) body.actor_stage_id = actStage.id;
        try { await api('/rest/v1/likes', { method:'POST', headers:{ Prefer:'return=minimal' }, body: JSON.stringify(body) }); }
        catch (err) {
          if (body.actor_stage_id) { delete body.actor_stage_id; await api('/rest/v1/likes', { method:'POST', headers:{ Prefer:'return=minimal' }, body: JSON.stringify(body) }); }
          else throw err;
        }
        const ownerId = stage.owner_user_id || stage.owner_id;
        if (ownerId && window.VYBORA_STAGE_SOCIAL) {
          const who = actStage?.name || BR?.state?.profile?.full_name || 'VYBORA member';
          window.VYBORA_STAGE_SOCIAL.sendTwoWayNotification({
            recipientId: ownerId,
            type: 'stage_like',
            message: `${who} liked a post on ${stage.name}`,
            stageId: stage.id,
            actorStage: actStage,
            postId
          });
        }
      }
      const all = await api(`/rest/v1/likes?post_id=eq.${encodeURIComponent(postId)}&select=id`).catch(() => []);
      const card = btn.closest('.vys-post');
      const countEl = card?.querySelector('[data-like-count]');
      if (countEl) countEl.textContent = `♥ ${(all || []).length}`;
      btn.classList.toggle('active', !existing);
    } catch (e) { toast(String(e?.message || e)); }
  }

  async function openStagePostDetail(stage, post) {
    modal(`<div class="modal-head"><h3>${esc(T('منشور المسرح','Stage post','Publication de la stage','Stage gönderisi'))}</h3><button type="button" class="iconbtn" aria-label="Close" onclick="(window.VYBORA_STAGE&&VYBORA_STAGE.closeModal())">✕</button></div>
      <div style="display:flex;gap:10px;align-items:center">
        ${stageAvatarHTML(stage, 'vys-avatar')}
        <div style="min-width:0"><b>${esc(stage.name)} ${stage.is_verified ? '<span class="vx-verified" role="img" aria-label="Verified"></span>' : ''}</b><div class="small muted"><bdi dir="ltr">@${esc(stage.handle || '')}</bdi> · ${esc(post.created_at ? new Date(post.created_at).toLocaleString() : '')}</div></div>
      </div>
      ${post.content ? `<p style="white-space:pre-wrap;line-height:1.8;margin:12px 0">${esc(post.content)}</p>` : ''}
      ${stagePostMediaHTML(post, false)}
      <div class="vys-section-title">${esc(T('التعليقات','Comments','Commentaires','Yorumlar'))}</div>
      <div id="vyPostCommentList" class="vys-list"></div>
      <div class="vys-comment-box">
        <input id="vyPostCommentInput" placeholder="${esc(T('اكتب تعليقًا...','Write a comment...','Écrire un commentaire...','Yorum yaz...'))}">
        <button class="btn" id="vyPostCommentSend">${esc(T('إرسال','Send','Envoyer','Gönder'))}</button>
      </div>`);
    const list = document.getElementById('vyPostCommentList');
    const load = async () => {
      if (list) list.innerHTML = `<div class="small muted">${esc(T('جارٍ التحميل...','Loading…','Chargement…','Yükleniyor…'))}</div>`;
      let rows = await api(`/rest/v1/comments?post_id=eq.${encodeURIComponent(post.id)}&select=*&order=created_at.asc&limit=80`).catch(() => []);
      if (window.VYBORA_STAGE_SOCIAL) rows = await window.VYBORA_STAGE_SOCIAL.enrichCommentsWithStages(rows).catch(() => rows);
      const profiles = await enrichProfiles(rows).catch(() => ({}));
      if (!list) return;
      const ownerId = stage.owner_user_id || stage.owner_id;
      list.innerHTML = (rows || []).length
        ? rows.map(c => {
            const p = profiles[c.user_id] || {};
            const actorSt = c._actorStage || null;
            const asThisStage = !actorSt && ownerId && c.user_id === ownerId;
            const name = actorSt ? actorSt.name : (asThisStage ? stage.name : (p.full_name || 'VYBORA'));
            const avatar = actorSt ? actorSt.avatar_url : (asThisStage ? stage.avatar_url : p.avatar_url);
            const initial = ((name || 'U').trim()[0] || 'U').toUpperCase();
            return `<div class="vys-comment-row">
              <div class="avatar">${avatar ? `<img src="${esc(avatar)}" alt="" style="width:100%;height:100%;object-fit:cover">` : esc(initial)}</div>
              <div class="body"><b>${esc(name)}</b> ${(actorSt || asThisStage) ? `<span class="vys-pill">STAGE</span>` : ''} <span>${esc(c.created_at ? new Date(c.created_at).toLocaleString() : '')}</span>${esc(c.content || '')}</div>
            </div>`;
          }).join('')
        : `<div class="vys-empty">${esc(T('لا توجد تعليقات بعد.','No comments yet.','Aucun commentaire.','Henüz yorum yok.'))}</div>`;
    };
    await load();
    const send = document.getElementById('vyPostCommentSend');
    if (send) send.onclick = async () => {
      const input = document.getElementById('vyPostCommentInput');
      const content = (input?.value || '').trim();
      if (!content) return;
      const actStage = window.VYBORA_STAGE_SOCIAL?.activeStage?.() || null;
      try {
        const body = { post_id: postIdValue(post.id), user_id: uid(), content };
        if (actStage?.id) body.actor_stage_id = actStage.id;
        try { await api('/rest/v1/comments', { method:'POST', headers:{ Prefer:'return=minimal' }, body: JSON.stringify(body) }); }
        catch (err) {
          if (body.actor_stage_id) { delete body.actor_stage_id; await api('/rest/v1/comments', { method:'POST', headers:{ Prefer:'return=minimal' }, body: JSON.stringify(body) }); }
          else throw err;
        }
        const ownerId = stage.owner_user_id || stage.owner_id;
        if (ownerId && window.VYBORA_STAGE_SOCIAL) {
          const who = actStage?.name || BR?.state?.profile?.full_name || 'VYBORA member';
          window.VYBORA_STAGE_SOCIAL.sendTwoWayNotification({
            recipientId: ownerId,
            type: 'stage_comment',
            message: `${who} commented on ${stage.name}: "${content.slice(0, 60)}"`,
            stageId: stage.id,
            actorStage: actStage,
            postId: post.id
          });
        }
        if (input) input.value = '';
        await load();
        toast(T('تم إرسال التعليق','Comment sent','Commentaire envoyé','Yorum gönderildi'));
      } catch (e) { toast(String(e?.message || e)); }
    };
  }

  function openStageMediaViewer(stage, post) {
    const t = String(post.media_type || '');
    modal(`<div class="modal-head"><h3>${esc(T('معاينة الوسائط','Media preview','Aperçu du média','Medya önizleme'))}</h3><button type="button" class="iconbtn" aria-label="Close" onclick="(window.VYBORA_STAGE&&VYBORA_STAGE.closeModal())">✕</button></div>
      ${t.startsWith('video') ? `<video src="${esc(post.media_url)}" controls playsinline style="width:100%;max-height:70vh;border-radius:12px"></video>`
        : t.startsWith('audio') ? `<audio src="${esc(post.media_url)}" controls style="width:100%"></audio>`
        : `<img src="${esc(post.media_url)}" alt="" style="width:100%;max-height:70vh;object-fit:contain;border-radius:12px">`}
      ${post.content ? `<p style="white-space:pre-wrap;margin-top:10px">${esc(post.content)}</p>` : ''}`);
  }

  async function shareStagePost(stage, post) {
    const url = location.origin + location.pathname + '#stage=' + encodeURIComponent(stage.id);
    try { await navigator.clipboard.writeText(url); toast(T('تم نسخ رابط المسرح','Stage link copied','Lien copié','Stage bağlantısı kopyalandı')); }
    catch { prompt(T('انسخ الرابط','Copy link','Copier le lien','Bağlantıyı kopyala'), url); }
  }

  function openStagePostMenu(stage, post) {
    const manager = canManageStage(stage);
    const status = post.post_status || 'published';
    modal(`<div class="modal-head"><h3>${esc(T('خيارات المنشور','Post options','Options de la publication','Gönderi seçenekleri'))}</h3><button type="button" class="iconbtn" aria-label="Close" onclick="(window.VYBORA_STAGE&&VYBORA_STAGE.closeModal())">✕</button></div>
      <div class="vys-list">
        <button type="button" class="vys-item" data-spm="open" style="cursor:pointer;width:100%;text-align:start"><div class="meta"><b>${esc(T('فتح المنشور والتعليقات','Open post & comments','Ouvrir la publication et les commentaires','Gönderiyi ve yorumları aç'))}</b></div></button>
        <button type="button" class="vys-item" data-spm="share" style="cursor:pointer;width:100%;text-align:start"><div class="meta"><b>${esc(T('مشاركة','Share','Partager','Paylaş'))}</b></div></button>
        ${manager ? `
          <button type="button" class="vys-item" data-spm="edit" style="cursor:pointer;width:100%;text-align:start"><div class="meta"><b>${esc(T('تعديل المنشور','Edit post','Modifier la publication','Gönderiyi düzenle'))}</b></div></button>
          <button type="button" class="vys-item" data-spm="pin" style="cursor:pointer;width:100%;text-align:start"><div class="meta"><b>${esc(post.is_pinned ? T('إلغاء التثبيت','Unpin','Détacher','Sabitlemeyi kaldır') : T('تثبيت','Pin','Épingler','Sabitle'))}</b></div></button>
          <button type="button" class="vys-item" data-spm="hide" style="cursor:pointer;width:100%;text-align:start"><div class="meta"><b>${esc(status === 'hidden' ? T('إظهار','Unhide','Afficher','Göster') : T('إخفاء','Hide','Masquer','Gizle'))}</b></div></button>
          <button type="button" class="vys-item" data-spm="archive" style="cursor:pointer;width:100%;text-align:start"><div class="meta"><b>${esc(T('أرشفة','Archive','Archiver','Arşivle'))}</b></div></button>
          <button type="button" class="vys-item" data-spm="delete" style="cursor:pointer;width:100%;text-align:start"><div class="meta"><b style="color:#e0596f">${esc(T('حذف','Delete','Supprimer','Sil'))}</b></div></button>
        ` : ''}
      </div>`);
    document.querySelectorAll('[data-spm]').forEach(b => {
      b.onclick = async () => {
        const a = b.dataset.spm;
        closeModal();
        if (a === 'open') return openStagePostDetail(stage, post);
        if (a === 'share') return shareStagePost(stage, post);
        if (a === 'edit') return openStageComposer(stage, post);
        if (a === 'pin') return togglePostFlag(stage, post.id, 'is_pinned');
        if (a === 'hide') return toggleHidePost(stage, post.id);
        if (a === 'archive') return archiveStagePost(stage, post.id);
        if (a === 'delete') return deleteStagePost(stage, post.id);
      };
    });
  }

  async function ensureStageIdentityForPublish(stage) {
    const active = getActiveStage();
    if (active && active.id === stage.id) return true;
    if (!can(myRoleFor(stage), 'manage_content')) {
      toast(T('ليست لديك صلاحية النشر','You cannot publish for this Stage','Vous ne pouvez pas publier','Bu Stage için yayın yapamazsınız'));
      return false;
    }
    saveActive({ type:'stage', stageId: stage.id, handle: stage.handle, name: stage.name });
    toast(T('تم تفعيل هوية المنصة للنشر','Stage identity activated for publishing','Identité stage activée','Stage kimliği etkinleştirildi'));
    return true;
  }

  function stagePostPayload(stage, fields = {}) {
    const visibility = fields.visibility || 'public';
    return {
      user_id: uid(),
      stage_id: stage.id,
      content: fields.content || '',
      media_url: fields.media_url || null,
      media_type: fields.media_type || null,
      privacy: visibility === 'followers' ? 'friends' : (visibility === 'private' ? 'private' : 'public'),
      stage_visibility: visibility,
      content_kind: fields.kind || 'post',
      post_status: fields.status || 'published',
      published_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };
  }

  async function publishInlineStagePost(stage) {
    const ta = document.getElementById('vyInlineStageText');
    const content = (ta?.value || '').trim();
    if (!content) return toast(T('اكتب نصًا أولًا','Write something first','Écrivez quelque chose','Önce bir şey yazın'));
    if (!uid()) return;
    if (!(await ensureStageIdentityForPublish(stage))) return;
    try {
      await api('/rest/v1/posts', { method:'POST', headers:{ Prefer:'return=representation' }, body: JSON.stringify(stagePostPayload(stage, { content })) });
      if (ta) ta.value = '';
      toast(T('تم نشر منشور المسرح','Stage post published','Publication publiée','Stage gönderisi yayınlandı'));
      await fetchMyStages();
      renderStageView(stage.id);
    } catch (e) { toast(String(e?.message || e)); }
  }

  async function quickStageMediaPost(stage, file) {
    if (!uid() || !file) return;
    if (!(await ensureStageIdentityForPublish(stage))) return;
    try {
      const url = await BR.uploadMedia(file, `stages/${stage.id}/posts`);
      await api('/rest/v1/posts', { method:'POST', headers:{ Prefer:'return=representation' }, body: JSON.stringify(stagePostPayload(stage, { media_url: url, media_type: file.type || 'image/*' })) });
      toast(T('تم نشر الوسائط في المسرح','Media published to the Stage','Média publié','Medya yayınlandı'));
      await fetchMyStages();
      renderStageView(stage.id);
    } catch (e) { toast(String(e?.message || e)); }
  }

  async function archiveStagePost(stage, postId){
    try{
      await api(`/rest/v1/posts?id=eq.${encodeURIComponent(postId)}`, { method:'PATCH', headers:{Prefer:'return=minimal'}, body: JSON.stringify({ post_status:'archived', archived_at:new Date().toISOString(), updated_at:new Date().toISOString() }) });
      try { await api('/rest/v1/vy_stage_audit_log', { method:'POST', headers:{Prefer:'return=minimal'}, body: JSON.stringify({ stage_id: stage.id, actor_user_id: uid(), action: 'post_archived', target_type:'post', target_id:String(postId), details:{} }) }); } catch {}
      toast(T('تمت أرشفة المنشور','Post archived','Publication archivée','Gönderi arşivlendi')); renderStageView(stage.id);
    }catch(e){ toast(String(e?.message||e)); }
  }
  async function restoreStagePost(stage, postId){
    try{
      await api(`/rest/v1/posts?id=eq.${encodeURIComponent(postId)}`, { method:'PATCH', headers:{Prefer:'return=minimal'}, body: JSON.stringify({ post_status:'published', deleted_at:null, archived_at:null, updated_at:new Date().toISOString() }) });
      try { await api('/rest/v1/vy_stage_audit_log', { method:'POST', headers:{Prefer:'return=minimal'}, body: JSON.stringify({ stage_id: stage.id, actor_user_id: uid(), action: 'post_restored', target_type:'post', target_id:String(postId), details:{} }) }); } catch {}
      toast(T('تمت استعادة المنشور','Post restored','Publication restaurée','Gönderi geri yüklendi')); renderStageView(stage.id);
    }catch(e){ toast(String(e?.message||e)); }
  }

  async function fetchPostById(id){
    const rows = await api(`/rest/v1/posts?id=eq.${encodeURIComponent(id)}&select=*`).catch(()=>[]);
    return Array.isArray(rows)?rows[0]:rows;
  }

  async function renderStageContent(stage, settings, manager){
    const root = document.getElementById('vyStageTabBody'); if(!root) return;
    const filter = state.contentFilter || 'all';
    const limit = state.contentLimit || 20;
    const posts = await fetchStagePosts(stage.id,{includeHidden:manager, limit});
    const statusOf = p => p.post_status || 'published';
    const visible = filter === 'all'
      ? posts.filter(p => statusOf(p) !== 'deleted' && statusOf(p) !== 'archived')
      : filter === 'deleted' ? posts.filter(p => statusOf(p) === 'deleted')
      : filter === 'archived' ? posts.filter(p => statusOf(p) === 'archived')
      : posts.filter(p => statusOf(p) === filter);
    const counts = posts.reduce((a,p)=>{ const s=statusOf(p); a[s]=(a[s]||0)+1; return a; }, {});
    const filters = manager
      ? [['all',T('الكل','All','Tout','Tümü')],['published',T('منشور','Published','Publié','Yayında')],['draft',T('مسودة','Draft','Brouillon','Taslak')],['scheduled',T('مجدول','Scheduled','Planifié','Zamanlı')],['hidden',T('مخفي','Hidden','Masqué','Gizli')],['archived',T('مؤرشف','Archived','Archivé','Arşiv')],['deleted',T('المحذوفات','Recycle bin','Corbeille','Geri dönüşüm')]]
      : [['all',T('الكل','All','Tout','Tümü')],['published',T('منشور','Published','Publié','Yayında')]];
    root.innerHTML = `
      <div class="card right-card">
        <div class="page-head"><h3 style="margin:0">${esc(T('إدارة محتوى المنصة','Stage content management','Gestion du contenu','Stage içerik yönetimi'))}</h3>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            ${manager?`<button class="btn secondary" id="vyStageNewPost2">${esc(T('منشور جديد','New post','Nouvelle publication','Yeni gönderi'))}</button>
            <button class="btn ghost" id="vyStageNewStory">${esc(T('ستوري للمنصة','Stage story','Story de stage','Stage hikayesi'))}</button>`:''}
            <button class="btn ghost" id="vyStageContentRefresh">${esc(T('تحديث','Refresh','Actualiser','Yenile'))}</button>
          </div>
        </div>
        <p class="small muted">${esc(T('المنشورات هنا مرتبطة بالمنصة (stage_id) وتُنشر بهوية المنصة النشطة.','Posts here are linked to this stage (stage_id) and published under the active stage identity.','Publications liées à cette stage.','Gönderiler bu stage’e bağlıdır.'))}</p>
        <div class="vys-toolbar"><label class="small muted" for="vyContentFilter">${esc(T('تصفية','Filter','Filtrer','Filtre'))}</label>
          <select id="vyContentFilter">${filters.map(([k,l])=>`<option value="${k}" ${filter===k?'selected':''}>${esc(l)} (${k==='all'?posts.length:(counts[k]||0)})</option>`).join('')}</select>
          ${manager && filter==='deleted'?`<button class="btn ghost" id="vyPurgeDeleted">${esc(T('حذف نهائي للمحذوفات','Permanently delete deleted posts','Supprimer définitivement','Kalıcı sil'))}</button>`:''}
        </div>
        <div class="vys-list">${visible.length?visible.map(p=>stagePostRow(stage,p,false)).join(''):`<div class="vys-empty">${esc(filter==='deleted'?T('سلة المحذوفات فارغة.','Recycle bin is empty.','Corbeille vide.','Geri dönüşüm kutusu boş.'):T('لا يوجد محتوى بعد.','No content yet.','Aucun contenu.','İçerik yok.'))}</div>`}</div>
        ${posts.length >= limit ? `<div style="text-align:center;margin-top:12px"><button class="btn secondary" id="vyStageLoadMore">${esc(T('تحميل المزيد','Load more','Charger plus','Daha fazla'))}</button></div>`:''}
      </div>`;
    const np=root.querySelector('#vyStageNewPost2'); if(np) np.onclick=()=>openStageComposer(stage);
    const ns=root.querySelector('#vyStageNewStory'); if(ns) ns.onclick=()=>openStageStoryComposer(stage);
    const rf=root.querySelector('#vyStageContentRefresh'); if(rf) rf.onclick=()=>renderStageTab(stage,'content');
    const sel=root.querySelector('#vyContentFilter'); if(sel) sel.onchange=()=>{ state.contentFilter=sel.value; renderStageTab(stage,'content'); };
    const lm=root.querySelector('#vyStageLoadMore'); if(lm) lm.onclick=()=>{ state.contentLimit=(state.contentLimit||20)+20; renderStageTab(stage,'content'); };
    const purge=root.querySelector('#vyPurgeDeleted');
    if(purge) purge.onclick=async()=>{
      if(!confirm(T('حذف كل المنشورات المحذوفة نهائيًا؟ لا يمكن التراجع.','Permanently delete all deleted posts? This cannot be undone.','Supprimer définitivement ? Irréversible.','Kalıcı olarak silinsin mi? Geri alınamaz.'))) return;
      try{
        const rows = posts.filter(p=>statusOf(p)==='deleted');
        for(const p of rows){ await api(`/rest/v1/posts?id=eq.${encodeURIComponent(p.id)}`,{method:'DELETE',headers:{Prefer:'return=minimal'}}); }
        try{ await api('/rest/v1/vy_stage_audit_log',{method:'POST',headers:{Prefer:'return=minimal'},body:JSON.stringify({stage_id:stage.id,actor_user_id:uid(),action:'posts_purged',target_type:'stage',target_id:String(stage.id),details:{count:rows.length}})}); }catch{}
        toast(T('تم الحذف النهائي','Permanently deleted','Supprimé définitivement','Kalıcı silindi')); renderStageTab(stage,'content');
      }catch(e){ toast(String(e?.message||e)); }
    };
    bindStagePostActions(stage, root);
  }

  function openStageComposer(stage, post=null){
    if(!can(myRoleFor(stage),'manage_content')) return toast(T('ليست لديك صلاحية النشر','You cannot publish for this Stage','Vous ne pouvez pas publier','Bu Stage için yayın yapamazsınız'));
    // require active identity = this stage to prevent cross-posting confusion
    const active = getActiveStage();
    if(!active || active.id !== stage.id){
      return modal(`<div class="modal-head"><h3>${esc(T('تفعيل هوية المنصة','Activate stage identity','Activer l’identité','Stage kimliğini etkinleştir'))}</h3><button type="button" class="iconbtn" aria-label="Close" onclick="(window.VYBORA_STAGE&&VYBORA_STAGE.closeModal())">✕</button></div><p class="muted">${esc(T('للنشر باسم هذه المنصة يجب تفعيلها كهوية نشطة أولاً حتى لا يحدث نشر بالهوية الخطأ.','To publish as this stage, activate it as the active identity first to prevent cross-posting.','Activez cette stage avant de publier.','Yanlış kimlikle paylaşmamak için önce bu stage’i etkinleştirin.'))}</p><div class="modal-actions"><button class="btn ghost" onclick="(window.VYBORA_STAGE&&VYBORA_STAGE.closeModal())">${esc(T('إلغاء','Cancel','Annuler','İptal'))}</button><button class="btn" id="vyUseStageThenPost">${esc(T('تفعيل ثم متابعة','Activate and continue','Activer et continuer','Etkinleştir ve devam et'))}</button></div>`) || (document.getElementById('vyUseStageThenPost').onclick=()=>{ saveActive({type:'stage',stageId:stage.id,handle:stage.handle,name:stage.name}); closeModal(); openStageComposer(stage,post); });
    }
    const p = post||{};
    modal(`
      <div class="modal-head"><h3>${esc(post?T('تعديل منشور المنصة','Edit stage post','Modifier la publication','Stage gönderisini düzenle'):T('منشور جديد للمنصة','New stage post','Nouvelle publication de stage','Yeni stage gönderisi'))}</h3><button type="button" class="iconbtn" aria-label="Close" onclick="(window.VYBORA_STAGE&&VYBORA_STAGE.closeModal())">✕</button></div>
      <div class="vys-switcher" style="margin-top:0"><span class="dot"></span><div style="min-width:0"><div style="font-size:12px;font-weight:900">${esc(T('النشر باسم: ','Publishing as: ','Publication en tant que: ','Şu kimlikle yayınlanıyor: '))}${esc(stage.name)}</div><div style="font-size:11px;color:var(--muted)">@${esc(stage.handle||'')}</div></div></div>
      <div class="vys-field"><label>${esc(T('النص','Text','Texte','Metin'))}</label><textarea id="vspText" placeholder="${esc(T('اكتب منشور المنصة...','Write a stage post...','Écrivez une publication...','Stage gönderisi yazın...'))}">${esc(p.content||'')}</textarea></div>
      <div class="vys-form-grid">
        <div class="vys-field"><label>${esc(T('نوع المحتوى','Content type','Type','İçerik türü'))}</label><select id="vspKind"><option value="post">Post</option><option value="announcement">Announcement</option><option value="music">Music</option><option value="audio">Audio</option><option value="backstage">Backstage</option></select></div>
        <div class="vys-field"><label>${esc(T('الخصوصية','Visibility','Visibilité','Görünürlük'))}</label><select id="vspVis"><option value="public">Public</option><option value="followers">Followers</option><option value="private">Private</option></select></div>
      </div>
      <div class="vys-form-grid">
        <div class="vys-field"><label>${esc(T('وسائط (صورة/فيديو/صوت)','Media (image/video/audio)','Média','Medya'))}</label><input id="vspMedia" type="file" accept="image/*,video/*,audio/*"></div>
        <div class="vys-field"><label>${esc(T('الحالة','Status','Statut','Durum'))}</label><select id="vspStatus"><option value="published">Published</option><option value="draft">Draft</option><option value="scheduled">Scheduled</option><option value="hidden">Hidden</option></select></div>
      </div>
      <div id="vspMediaPreview" style="margin:6px 0">${p.media_url ? stageMediaPreview(p.media_url, p.media_type, '') : ''}</div>
      <div class="vys-form-grid">
        <div class="vys-field"><label>${esc(T('جدولة (اختياري)','Schedule (optional)','Planifier','Zamanla'))}</label><input id="vspSchedule" type="datetime-local" value="${p.scheduled_at?new Date(p.scheduled_at).toISOString().slice(0,16):''}"></div>
        <div class="vys-field"><label>${esc(T('خيارات','Options','Options','Seçenekler'))}</label><div style="display:flex;gap:10px;flex-wrap:wrap;padding:10px 0"><label><input type="checkbox" id="vspPinned" ${p.is_pinned?'checked':''}> ${esc(T('تثبيت','Pin','Épingler','Sabitle'))}</label><label><input type="checkbox" id="vspFeatured" ${p.is_featured?'checked':''}> ${esc(T('مميز','Featured','En vedette','Öne çıkan'))}</label><label><input type="checkbox" id="vspComments" ${p.allow_comments!==false?'checked':''}> ${esc(T('السماح بالتعليقات','Allow comments','Autoriser commentaires','Yorumlara izin ver'))}</label></div></div>
      </div>
      <div class="modal-actions"><button class="btn ghost" onclick="(window.VYBORA_STAGE&&VYBORA_STAGE.closeModal())">${esc(T('إلغاء','Cancel','Annuler','İptal'))}</button><button class="btn" id="vspSave">${esc(post?T('حفظ','Save','Enregistrer','Kaydet'):T('نشر','Publish','Publier','Yayınla'))}</button></div>
    `);
    if(p.content_kind) document.getElementById('vspKind').value = p.content_kind;
    if(p.stage_visibility) document.getElementById('vspVis').value = p.stage_visibility;
    if(p.post_status) document.getElementById('vspStatus').value = p.post_status;
    const mediaInp = document.getElementById('vspMedia');
    const prevBox = document.getElementById('vspMediaPreview');
    if (mediaInp && prevBox) {
      mediaInp.onchange = () => {
        const f = mediaInp.files?.[0];
        if (!f) { prevBox.innerHTML = p.media_url ? stageMediaPreview(p.media_url, p.media_type, '') : ''; return; }
        const url = URL.createObjectURL(f);
        if (f.type.startsWith('video/')) prevBox.innerHTML = `<video src="${url}" controls playsinline style="width:100%;max-height:220px;border-radius:12px;background:#0c0b14"></video>`;
        else if (f.type.startsWith('audio/')) prevBox.innerHTML = `<audio src="${url}" controls style="width:100%"></audio>`;
        else prevBox.innerHTML = `<img src="${url}" alt="" style="width:100%;max-height:220px;object-fit:contain;border-radius:12px;background:#0c0b14">`;
      };
    }
    document.getElementById('vspSave').onclick = ()=>saveStagePost(stage, post);
  }
  async function saveStagePost(stage, existingPost=null){
    const btn=document.getElementById('vspSave'); if(btn) btn.disabled=true;
    try{
      const content = (document.getElementById('vspText')?.value||'').trim();
      const kind = document.getElementById('vspKind')?.value || 'post';
      const visibility = document.getElementById('vspVis')?.value || 'public';
      const status = document.getElementById('vspStatus')?.value || 'published';
      const schedule = document.getElementById('vspSchedule')?.value || '';
      const pinned = !!document.getElementById('vspPinned')?.checked;
      const featured = !!document.getElementById('vspFeatured')?.checked;
      const allowComments = !!document.getElementById('vspComments')?.checked;
      const file = document.getElementById('vspMedia')?.files?.[0];
      let media_url = existingPost?.media_url || null;
      let media_type = existingPost?.media_type || null;
      if(file){ media_url = await BR.uploadMedia(file, `stages/${stage.id}/posts`); media_type = file.type || (file.name.match(/\.(mp4|webm|mov)$/i)?'video/mp4':file.name.match(/\.(mp3|wav|ogg|m4a)$/i)?'audio/mpeg':'image/*'); }
      if(!content && !media_url) { toast(T('اكتب نصاً أو أضف وسائط','Write text or add media','Ajoutez du texte ou un média','Metin veya medya ekleyin')); if(btn) btn.disabled=false; return; }

      const payload = {
        user_id: uid(),
        stage_id: stage.id,
        content,
        media_url,
        media_type,
        privacy: visibility === 'followers' ? 'friends' : (visibility === 'private' ? 'private' : 'public'),
        stage_visibility: visibility,
        content_kind: kind,
        post_status: status === 'scheduled' ? 'scheduled' : status,
        scheduled_at: schedule ? new Date(schedule).toISOString() : null,
        published_at: status === 'published' ? (existingPost?.published_at || new Date().toISOString()) : existingPost?.published_at || null,
        is_pinned: pinned,
        is_featured: featured,
        allow_comments: allowComments,
        comments_locked: !allowComments,
        updated_at: new Date().toISOString()
      };

      if(existingPost?.id){
        await api(`/rest/v1/posts?id=eq.${encodeURIComponent(existingPost.id)}`, { method:'PATCH', headers:{Prefer:'return=minimal'}, body: JSON.stringify(payload) });
        toast(T('تم تحديث المنشور','Post updated','Publication mise à jour','Gönderi güncellendi'));
      } else {
        const rows = await api('/rest/v1/posts', { method:'POST', headers:{Prefer:'return=representation'}, body: JSON.stringify(payload) });
        const created = Array.isArray(rows)?rows[0]:rows;
        toast(status==='draft'?T('تم حفظ المسودة','Draft saved','Brouillon enregistré','Taslak kaydedildi'):status==='scheduled'?T('تمت الجدولة','Scheduled','Planifié','Zamanlandı'):T('تم نشر منشور المنصة','Stage post published','Publication publiée','Stage gönderisi yayınlandı'));
        try { await api('/rest/v1/vy_stage_audit_log', { method:'POST', headers:{Prefer:'return=minimal'}, body: JSON.stringify({ stage_id: stage.id, actor_user_id: uid(), action: 'post_created', target_type:'post', target_id: String(created?.id||''), details:{kind,status} }) }); } catch {}
      }
      closeModal();
      renderStageView(stage.id);
      // refresh personal home feed loader safely if present
      try { if (BR && typeof BR.loadFeed === 'function' && BR.state?.page==='home') BR.loadFeed(); } catch {}
    }catch(e){
      console.error(e);
      const msg = String(e?.message||e);
      if(/column .*stage_id.* does not exist|schema cache/i.test(msg)) toast(T('يجب تطبيق Migration PART 3 أولاً لإضافة أعمدة stage على posts/stories.','Apply PART 3 migration first to add stage columns on posts/stories.','Appliquez la migration PART 3.','Önce PART 3 migration uygulanmalı.'));
      else toast(msg);
      if(btn) btn.disabled=false;
    }
  }

  async function togglePostFlag(stage, postId, field){
    try{
      const p = await fetchPostById(postId); if(!p) return;
      await api(`/rest/v1/posts?id=eq.${encodeURIComponent(postId)}`, { method:'PATCH', headers:{Prefer:'return=minimal'}, body: JSON.stringify({ [field]: !p[field], updated_at: new Date().toISOString() }) });
      renderStageView(stage.id);
    }catch(e){ toast(String(e?.message||e)); }
  }
  async function toggleHidePost(stage, postId){
    try{
      const p = await fetchPostById(postId); if(!p) return;
      const next = (p.post_status||'published') === 'hidden' ? 'published' : 'hidden';
      await api(`/rest/v1/posts?id=eq.${encodeURIComponent(postId)}`, { method:'PATCH', headers:{Prefer:'return=minimal'}, body: JSON.stringify({ post_status: next, updated_at: new Date().toISOString() }) });
      toast(next==='hidden'?T('تم إخفاء المنشور','Post hidden','Publication masquée','Gönderi gizlendi'):T('تم إظهار المنشور','Post visible','Publication visible','Gönderi görünür'));
      renderStageView(stage.id);
    }catch(e){ toast(String(e?.message||e)); }
  }
  async function deleteStagePost(stage, postId){
    if(!confirm(T('حذف هذا المنشور؟ سيتم نقله إلى حالة محذوفة قابلة للاسترجاع.','Delete this post? It will be moved to deleted state (recoverable).','Supprimer ?','Silinsin mi?'))) return;
    try{
      await api(`/rest/v1/posts?id=eq.${encodeURIComponent(postId)}`, { method:'PATCH', headers:{Prefer:'return=minimal'}, body: JSON.stringify({ post_status:'deleted', deleted_at: new Date().toISOString(), updated_at:new Date().toISOString() }) });
      try { await api('/rest/v1/vy_stage_audit_log', { method:'POST', headers:{Prefer:'return=minimal'}, body: JSON.stringify({ stage_id: stage.id, actor_user_id: uid(), action: 'post_deleted', target_type:'post', target_id:String(postId), details:{} }) }); } catch {}
      toast(T('تم نقل المنشور إلى المحذوفات','Moved to deleted','Déplacé vers supprimés','Silinenlere taşındı')); renderStageView(stage.id);
    }catch(e){ toast(String(e?.message||e)); }
  }
  async function openStageStoryComposer(stage){
    const active = getActiveStage();
    if(!active || active.id !== stage.id){
      saveActive({type:'stage',stageId:stage.id,handle:stage.handle,name:stage.name});
      toast(T('تم تفعيل هوية المنصة للنشر','Stage identity activated for publishing','Identité stage activée','Stage kimliği etkinleştirildi'));
    }
    // Use existing story composer, but tag by temporarily setting a publish hook
    if (typeof BR?.vyOpenStory === 'function') {
      // set one-time stage context used by patched publish below
      window.__vyStageStoryTarget = { stageId: stage.id, stageName: stage.name };
      BR.vyOpenStory();
      toast(T('سيتم نشر هذه القصة باسم المنصة النشطة.','This story will be published as the active stage.','Story publiée pour la stage active.','Bu hikaye aktif stage olarak yayınlanacak.'));
    } else {
      toast(T('محرر القصص غير متاح حالياً','Story editor unavailable','Éditeur de story indisponible','Hikaye düzenleyici yok'));
    }
  }

  async function renderStageBackstage(stage, settings, manager){
    const root=document.getElementById('vyStageTabBody'); if(!root) return;
    const plans = await api(`/rest/v1/vy_stage_membership_plans?stage_id=eq.${encodeURIComponent(stage.id)}&order=created_at.desc`).catch(()=>[]);
    const subsCount = (await api(`/rest/v1/vy_stage_subscriptions?stage_id=eq.${encodeURIComponent(stage.id)}&select=id`).catch(()=>[])).length;
    root.innerHTML = `
      <div class="vys-grid">
        <div class="vys-card"><div class="page-head"><h3 style="margin:0">Backstage</h3>${manager?`<button class="btn secondary" id="vyAddPlan">${esc(T('إضافة باقة','Add plan','Ajouter un plan','Plan ekle'))}</button>`:''}</div>
          <p class="small muted">${esc(T('محتوى حصري/اشتراكات: البنية جاهزة (خطط، اشتراكات، صلاحيات وصول). تفعيل الدفع الحقيقي يتطلب مزود دفع معتمد (Stripe/غيره) ومفاتيح خارجية.','Exclusive content/subscriptions: architecture is ready (plans, subscriptions, access). Real payment activation requires an approved provider (Stripe/etc.) and external keys.','Architecture prête; paiement réel nécessite fournisseur.','Mimari hazır; gerçek ödeme sağlayıcı gerektirir.'))}</p>
          <div class="vys-list">${plans.length?plans.map(pl=>`<div class="vys-item"><div class="meta"><b>${esc(pl.name)}</b><span>${esc(pl.interval)} · ${esc(String(pl.price_cents||0))} ${esc(pl.currency||'USD')} · ${pl.is_active? 'active':'inactive'}</span></div>${manager?`<button class="btn ghost" data-plan-toggle="${esc(pl.id)}" data-active="${pl.is_active?'1':'0'}">${esc(pl.is_active?T('تعطيل','Disable','Désactiver','Devre dışı'):T('تفعيل','Enable','Activer','Etkinleştir'))}</button>`:''}</div>`).join(''):`<div class="vys-empty">${esc(T('لا توجد باقات بعد.','No plans yet.','Aucun plan.','Plan yok.'))}</div>`}</div></div>
        <div class="vys-card"><h3 style="margin:0 0 8px">${esc(T('الوصول والاشتراكات','Access & subscriptions','Accès & abonnements','Erişim ve abonelikler'))}</h3>
          <div class="vys-list"><div class="vys-item"><div class="meta"><b>${esc(T('المشتركين/السجلات','Subscribers/records','Abonnés','Aboneler'))}</b><span>${esc(String(subsCount))}</span></div></div>
          <div class="vys-item"><div class="meta"><b>${esc(T('حالة الدفع','Payment status','Paiement','Ödeme'))}</b><span>${esc(T('غير مفعّل (يتطلب مزود دفع ومفاتيح سرية على الخادم).','Not activated (requires payment provider + server-side secret keys).','Non activé.','Etkin değil.'))}</span></div></div>
          <div class="vys-item"><div class="meta"><b>${esc(T('حماية الوسائط','Media protection','Protection média','Medya koruması'))}</b><span>${esc(T('يجب تفعيل سياسات وصول خاصة للوسائط عند ربط مزود التخزين/الدفع.','Private media access policies required when storage/payment provider is connected.','Politiques d’accès privé requises.','Özel medya politikaları gerekir.'))}</span></div></div></div></div>
      </div>`;
    const add=root.querySelector('#vyAddPlan'); if(add) add.onclick=()=>openPlanEditor(stage);
    root.querySelectorAll('[data-plan-toggle]').forEach(b=>b.onclick=async()=>{ try{ await api(`/rest/v1/vy_stage_membership_plans?id=eq.${encodeURIComponent(b.dataset.planToggle)}`,{method:'PATCH',headers:{Prefer:'return=minimal'},body:JSON.stringify({is_active:b.dataset.active!=='1',updated_at:new Date().toISOString()})}); renderStageTab(stage,'backstage'); }catch(e){toast(String(e?.message||e));} });
  }
  function openPlanEditor(stage){
    modal(`<div class="modal-head"><h3>${esc(T('إضافة باقة Backstage','Add Backstage plan','Ajouter un plan','Backstage planı ekle'))}</h3><button type="button" class="iconbtn" aria-label="Close" onclick="(window.VYBORA_STAGE&&VYBORA_STAGE.closeModal())">✕</button></div>
      <div class="vys-field"><label>${esc(T('الاسم','Name','Nom','Ad'))}</label><input id="vpName" placeholder="Premium"></div>
      <div class="vys-form-grid"><div class="vys-field"><label>${esc(T('السعر (سنت)','Price cents','Prix (cents)','Fiyat (cent)'))}</label><input id="vpPrice" type="number" min="0" value="0"></div><div class="vys-field"><label>${esc(T('المدة','Interval','Intervalle','Süre'))}</label><select id="vpInterval"><option value="free">free</option><option value="monthly">monthly</option><option value="yearly">yearly</option><option value="one_time">one_time</option></select></div></div>
      <div class="vys-field"><label>${esc(T('الوصف','Description','Description','Açıklama'))}</label><textarea id="vpDesc"></textarea></div>
      <div class="modal-actions"><button class="btn ghost" onclick="(window.VYBORA_STAGE&&VYBORA_STAGE.closeModal())">${esc(T('إلغاء','Cancel','Annuler','İptal'))}</button><button class="btn" id="vpSave">${esc(T('حفظ','Save','Enregistrer','Kaydet'))}</button></div>`);
    document.getElementById('vpSave').onclick=async()=>{ try{ await api('/rest/v1/vy_stage_membership_plans',{method:'POST',headers:{Prefer:'return=minimal'},body:JSON.stringify({stage_id:stage.id,name:document.getElementById('vpName').value.trim()||'Plan',price_cents:Number(document.getElementById('vpPrice').value||0),interval:document.getElementById('vpInterval').value,description:document.getElementById('vpDesc').value.trim()||null,is_active:true})}); closeModal(); toast(T('تم الحفظ','Saved','Enregistré','Kaydedildi')); renderStageTab(stage,'backstage'); }catch(e){toast(String(e?.message||e));} };
  }
  // ---------- PART 4: dashboard sections (stories, media, team, community, verification, reports) ----------
  function stageRoleBadge(role){
    const label = roleLabel(role || '');
    return `<span class="vys-role ${role==='owner'?'owner':''}">${esc(label)}</span>`;
  }
  function stageMediaPreview(url, type, text){
    const t = String(type||'');
    if(!url) return `<div class="vys-media-text">${esc(String(text||'').slice(0,180)||'—')}</div>`;
    if(t.startsWith('video')) return `<video src="${esc(url)}" controls playsinline preload="metadata"></video>`;
    if(t.startsWith('audio')) return `<div style="padding:14px"><audio src="${esc(url)}" controls style="width:100%"></audio></div>`;
    return `<img src="${esc(url)}" alt="" loading="lazy" onerror="this.style.display='none'">`;
  }

  async function renderStageStories(stage, settings, manager){
    const root=document.getElementById('vyStageTabBody'); if(!root) return;
    const rows = await fetchStageStories(stage.id);
    const now = Date.now();
    root.innerHTML = `<div class="card right-card">
      <div class="page-head"><h3 style="margin:0">${esc(T('قصص المنصة','Stage stories','Stories de la stage','Stage hikayeleri'))}</h3>
        ${manager?`<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn secondary" id="vyStageNewStory2">${esc(T('ستوري جديدة','New story','Nouvelle story','Yeni hikaye'))}</button><button class="btn ghost" id="vyStageArchiveStories">${esc(T('أرشفة المنتهية','Archive expired','Archiver expirées','Süresi dolanları arşivle'))}</button></div>`:''}
      </div>
      <p class="small muted">${esc(T('القصص مرتبطة بهذه المنصة. الأرشفة تحول القصة المنتهية إلى Highlight دائم.','Stories linked to this stage. Archiving turns an expired story into a permanent highlight.','Stories liées à cette stage. L’archivage transforme une story expirée en highlight.','Bu stage’e bağlı hikayeler. Arşivleme, süresi dolan hikayeyi kalıcı highlight yapar.'))}</p>
      <div class="vys-media-grid">${rows.length?rows.map(s=>{
        const exp = s.expires_at ? new Date(s.expires_at).getTime() : 0;
        const isExpired = exp && exp < now;
        return `<div class="vys-media-card">${stageMediaPreview(s.media_url, s.media_type, s.text_content)}
          <div class="vys-media-meta"><span>${esc(new Date(s.created_at).toLocaleString())}</span><span>${esc(isExpired?T('منتهية','Expired','Expirée','Süresi dolmuş'):T('نشطة','Active','Active','Aktif'))}</span></div>
          ${s.is_highlight?`<div class="vys-media-meta"><span class="vys-chip">${esc(s.highlight_title||'Highlight')}</span></div>`:''}
          ${manager?`<div style="display:flex;gap:6px;flex-wrap:wrap;padding:8px 10px 10px">
            ${!s.is_highlight?`<button class="btn ghost" data-story-hl="${esc(s.id)}">${esc(T('أرشفة كـ Highlight','Archive as highlight','Archiver en highlight','Highlight olarak arşivle'))}</button>`:''}
            <button class="btn ghost" data-story-del="${esc(s.id)}">${esc(T('حذف','Delete','Supprimer','Sil'))}</button>
          </div>`:''}
        </div>`;
      }).join(''):`<div class="vys-empty">${esc(T('لا توجد قصص بعد.','No stories yet.','Aucune story.','Hikaye yok.'))}</div>`}</div>
    </div>`;
    const ns=root.querySelector('#vyStageNewStory2'); if(ns) ns.onclick=()=>openStageStoryComposer(stage);
    root.querySelectorAll('[data-story-del]').forEach(b=>b.onclick=async()=>{
      if(!confirm(T('حذف القصة؟','Delete story?','Supprimer la story ?','Hikaye silinsin mi?'))) return;
      try{ await api(`/rest/v1/stories?id=eq.${encodeURIComponent(b.dataset.storyDel)}`,{method:'DELETE',headers:{Prefer:'return=minimal'}}); toast(T('تم الحذف','Deleted','Supprimée','Silindi')); renderStageTab(stage,'stories'); }catch(e){ toast(String(e?.message||e)); }
    });
    root.querySelectorAll('[data-story-hl]').forEach(b=>b.onclick=async()=>{
      try{ await api(`/rest/v1/stories?id=eq.${encodeURIComponent(b.dataset.storyHl)}`,{method:'PATCH',headers:{Prefer:'return=minimal'},body:JSON.stringify({is_highlight:true,highlight_title:stage.name})}); toast(T('تمت الأرشفة','Archived','Archivée','Arşivlendi')); renderStageTab(stage,'stories'); }catch(e){ toast(String(e?.message||e)); }
    });
    const arch=root.querySelector('#vyStageArchiveStories');
    if(arch) arch.onclick=async()=>{
      if(!confirm(T('أرشفة كل القصص المنتهية كـ Highlights؟','Archive all expired stories as highlights?','Archiver toutes les stories expirées ?','Süresi dolan tüm hikayeler arşivlensin mi?'))) return;
      const expired = rows.filter(s=>s.expires_at && new Date(s.expires_at).getTime()<Date.now() && !s.is_highlight).map(s=>s.id);
      if(!expired.length) return toast(T('لا توجد قصص منتهية.','No expired stories.','Aucune story expirée.','Süresi dolan hikaye yok.'));
      try{ for(const id of expired){ await api(`/rest/v1/stories?id=eq.${encodeURIComponent(id)}`,{method:'PATCH',headers:{Prefer:'return=minimal'},body:JSON.stringify({is_highlight:true,highlight_title:stage.name})}); } toast(T('تمت الأرشفة','Archived','Archivé','Arşivlendi')); renderStageTab(stage,'stories'); }catch(e){ toast(String(e?.message||e)); }
    };
  }

  async function renderStageMedia(stage, settings, manager){
    const root=document.getElementById('vyStageTabBody'); if(!root) return;
    const [posts, stories] = await Promise.all([fetchStagePosts(stage.id,{includeHidden:manager}), fetchStageStories(stage.id)]);
    const items = [];
    posts.forEach(p=>{ if(p.media_url) items.push({url:p.media_url,type:p.media_type||'',text:p.content||'',at:p.created_at,kind:'post',id:p.id}); });
    stories.forEach(s=>{ if(s.media_url) items.push({url:s.media_url,type:s.media_type||'',text:s.text_content||'',at:s.created_at,kind:'story',id:s.id}); });
    items.sort((a,b)=> new Date(b.at||0) - new Date(a.at||0));
    const f = state.mediaFilter || 'all';
    const filtered = items.filter(it => f==='all' || String(it.type||'').startsWith(f));
    root.innerHTML = `<div class="card right-card">
      <div class="page-head"><h3 style="margin:0">${esc(T('مكتبة الوسائط','Media library','Bibliothèque média','Medya kütüphanesi'))}</h3><span class="small muted">${esc(String(items.length))} ${esc(T('عنصر','items','éléments','öğe'))}</span></div>
      <div class="vys-toolbar"><label class="small muted" for="vyMediaFilter">${esc(T('النوع','Type','Type','Tür'))}</label>
        <select id="vyMediaFilter">${[['all',T('الكل','All','Tout','Tümü')],['image',T('صور','Images','Images','Görseller')],['video',T('فيديو','Video','Vidéo','Video')],['audio',T('صوت','Audio','Audio','Ses')]].map(([k,l])=>`<option value="${k}" ${f===k?'selected':''}>${esc(l)}</option>`).join('')}</select></div>
      <div class="vys-media-grid">${filtered.length?filtered.map(it=>`<div class="vys-media-card" data-media-open="${esc(it.url)}" data-media-type="${esc(it.type)}" role="button" tabindex="0" style="cursor:pointer">
        ${stageMediaPreview(it.url, it.type, it.text)}
        <div class="vys-media-meta"><span>${esc(it.kind)}</span><span>${esc(it.at?new Date(it.at).toLocaleDateString():'')}</span></div>
      </div>`).join(''):`<div class="vys-empty">${esc(T('لا توجد وسائط بعد.','No media yet.','Aucun média.','Medya yok.'))}</div>`}</div>
    </div>`;
    const sel=root.querySelector('#vyMediaFilter'); if(sel) sel.onchange=()=>{ state.mediaFilter=sel.value; renderStageTab(stage,'media'); };
    root.querySelectorAll('[data-media-open]').forEach(b=>{
      b.onclick=()=>{
        const url=b.dataset.mediaOpen; const type=b.dataset.mediaType||'';
        modal(`<div class="modal-head"><h3>${esc(T('معاينة','Preview','Aperçu','Önizleme'))}</h3><button type="button" class="iconbtn" aria-label="Close" type="button" onclick="(window.VYBORA_STAGE&&VYBORA_STAGE.closeModal())">✕</button></div>${stageMediaPreview(url,type,'')}`);
      };
      b.onkeydown=(e)=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); b.click(); } };
    });
  }

  async function renderStageTeam(stage, settings, manager){
    const root=document.getElementById('vyStageTabBody'); if(!root) return;
    const myRole = activeRole(stage);
    const canTeam = can(myRole,'manage_team');
    const members = await fetchMembers(stage.id);
    const profiles = await enrichProfiles(members);
    root.innerHTML = `<div class="card right-card">
      <div class="page-head"><h3 style="margin:0">${esc(T('فريق المنصة','Stage team','Équipe de la stage','Stage ekibi'))}</h3>${canTeam?`<button class="btn secondary" id="vyTeamAdd">${esc(T('إضافة عضو','Add member','Ajouter un membre','Üye ekle'))}</button>`:''}</div>
      <p class="small muted">${esc(T('الأدوار: المالك، المدير، المحرر، المشرف، المحلل. الصلاحيات الحساسة للمالك والمدير فقط.','Roles: owner, administrator, editor, moderator, analyst. Sensitive permissions are owner/administrator only.','Rôles : propriétaire, administrateur, éditeur, modérateur, analyste.','Roller: sahip, yönetici, editör, moderatör, analist.'))}</p>
      <div class="vys-list">${members.length?members.map(m=>{
        const p=profiles[m.user_id]||{};
        return `<div class="vys-item"><div class="avatar" style="width:38px;height:38px;border-radius:12px;background:linear-gradient(145deg,#7257e8,#23cfd6);color:#fff;display:grid;place-items:center;font-weight:900;overflow:hidden">${p.avatar_url?`<img src="${esc(p.avatar_url)}" alt="" style="width:100%;height:100%;object-fit:cover">`:esc(((p.full_name||'U').trim()[0]||'U').toUpperCase())}</div>
          <div class="meta"><b>${esc(p.full_name||m.user_id)}</b><span>@${esc(p.username||'')} · ${esc(m.status||'active')} · ${esc(m.created_at?new Date(m.created_at).toLocaleDateString():'')}</span></div>
          ${stageRoleBadge(m.role)}
          ${canTeam && m.role!=='owner' ? `<div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn ghost" data-team-role="${esc(m.user_id)}">${esc(T('تغيير الدور','Change role','Changer rôle','Rolü değiştir'))}</button><button class="btn ghost" data-team-remove="${esc(m.user_id)}">${esc(T('إزالة','Remove','Retirer','Kaldır'))}</button></div>`:''}
        </div>`;
      }).join(''):`<div class="vys-empty">${esc(T('لا يوجد أعضاء.','No members.','Aucun membre.','Üye yok.'))}</div>`}</div>
    </div>`;
    const add=root.querySelector('#vyTeamAdd'); if(add) add.onclick=()=>openAddMember(stage);
    root.querySelectorAll('[data-team-role]').forEach(b=>b.onclick=()=>changeMemberRole(stage,b.dataset.teamRole));
    root.querySelectorAll('[data-team-remove]').forEach(b=>b.onclick=()=>removeMember(stage,b.dataset.teamRemove));
  }

  async function renderStageCommunity(stage, settings, manager){
    const root=document.getElementById('vyStageTabBody'); if(!root) return;
    const followers = await fetchFollowers(stage.id);
    const pending = followers.filter(f=>f.status==='pending');
    const active = followers.filter(f=>f.status==='active');
    const blocks = manager ? await api(`/rest/v1/vy_stage_blocks?stage_id=eq.${encodeURIComponent(stage.id)}&select=id,user_id,created_at&order=created_at.desc&limit=100`).catch(()=>[]) : [];
    const profiles = await enrichProfiles([...followers, ...(blocks||[])]);
    const who = (row)=>{ const p=profiles[row.user_id]||{}; const nm=p.full_name||row.user_id; return `<div class="meta"><b>${esc(nm)}</b><span>@${esc(p.username||'')} ${row.created_at?('· '+esc(new Date(row.created_at).toLocaleDateString())):''}</span></div>`; };
    root.innerHTML = `<div class="card right-card">
      <div class="page-head"><h3 style="margin:0">${esc(T('مجتمع المنصة','Stage community','Communauté de la stage','Stage topluluğu'))}</h3></div>
      <div class="vys-stat-row"><span class="vys-chip">${esc(T('متابعون نشطون','Active followers','Abonnés actifs','Aktif takipçiler'))}: ${esc(String(active.length))}</span>${manager?`<span class="vys-chip">${esc(T('طلبات معلقة','Pending requests','Demandes en attente','Bekleyen istekler'))}: ${esc(String(pending.length))}</span>`:''}</div>
      ${manager && pending.length?`<div class="vys-section-title">${esc(T('طلبات المتابعة','Follow requests','Demandes de suivi','Takip istekleri'))}</div>
      <div class="vys-list">${pending.map(f=>`<div class="vys-item">${who(f)}<div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn" data-fa-approve="${esc(f.user_id)}">${esc(T('قبول','Approve','Accepter','Onayla'))}</button><button class="btn ghost" data-fa-reject="${esc(f.user_id)}">${esc(T('رفض','Reject','Refuser','Reddet'))}</button></div></div>`).join('')}</div>`:''}
      <div class="vys-section-title">${esc(T('المتابعون','Followers','Abonnés','Takipçiler'))}</div>
      <div class="vys-list">${active.length?active.map(f=>`<div class="vys-item">${who(f)}${manager?`<div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn ghost" data-af-remove="${esc(f.user_id)}">${esc(T('إزالة','Remove','Retirer','Kaldır'))}</button><button class="btn ghost" data-af-block="${esc(f.user_id)}">${esc(T('حظر','Block','Bloquer','Engelle'))}</button></div>`:''}</div>`).join(''):`<div class="vys-empty">${esc(T('لا يوجد متابعون بعد.','No followers yet.','Aucun abonné.','Takipçi yok.'))}</div>`}</div>
      ${manager?`<div class="vys-section-title">${esc(T('المحظورون','Blocked','Bloqués','Engellenenler'))}</div>
      <div class="vys-list">${(blocks||[]).length?blocks.map(b=>`<div class="vys-item">${who(b)}<button class="btn ghost" data-unblock="${esc(b.user_id)}">${esc(T('إلغاء الحظر','Unblock','Débloquer','Engeli kaldır'))}</button></div>`).join(''):`<div class="vys-empty">${esc(T('لا يوجد محظورون.','No blocked users.','Aucun bloqué.','Engellenen yok.'))}</div>`}</div>`:''}
    </div>`;
    root.querySelectorAll('[data-fa-approve]').forEach(b=>b.onclick=async()=>{ try{ await api(`/rest/v1/vy_stage_followers?stage_id=eq.${encodeURIComponent(stage.id)}&user_id=eq.${encodeURIComponent(b.dataset.faApprove)}&follower_stage_id=is.null`,{method:'PATCH',headers:{Prefer:'return=minimal'},body:JSON.stringify({status:'active'})}); toast(T('تم القبول','Approved','Accepté','Onaylandı')); renderStageTab(stage,'community'); }catch(e){ toast(String(e?.message||e)); } });
    root.querySelectorAll('[data-fa-reject]').forEach(b=>b.onclick=async()=>{ try{ await api(`/rest/v1/vy_stage_followers?stage_id=eq.${encodeURIComponent(stage.id)}&user_id=eq.${encodeURIComponent(b.dataset.faReject)}&follower_stage_id=is.null`,{method:'DELETE',headers:{Prefer:'return=minimal'}}); toast(T('تم الرفض','Rejected','Refusé','Reddedildi')); renderStageTab(stage,'community'); }catch(e){ toast(String(e?.message||e)); } });
    root.querySelectorAll('[data-af-remove]').forEach(b=>b.onclick=()=>removeFollower(stage,b.dataset.afRemove));
    root.querySelectorAll('[data-af-block]').forEach(b=>b.onclick=()=>blockFollower(stage,b.dataset.afBlock));
    root.querySelectorAll('[data-unblock]').forEach(b=>b.onclick=async()=>{
      if(!confirm(T('إلغاء الحظر؟ سيتمكن المستخدم من المتابعة مجددًا.','Unblock? The user will be able to follow again.','Débloquer ? L’utilisateur pourra suivre à nouveau.','Engel kaldırılsın mı? Kullanıcı tekrar takip edebilir.'))) return;
      try{ await api(`/rest/v1/vy_stage_blocks?stage_id=eq.${encodeURIComponent(stage.id)}&user_id=eq.${encodeURIComponent(b.dataset.unblock)}`,{method:'DELETE',headers:{Prefer:'return=minimal'}}); await api(`/rest/v1/vy_stage_followers?stage_id=eq.${encodeURIComponent(stage.id)}&user_id=eq.${encodeURIComponent(b.dataset.unblock)}&follower_stage_id=is.null`,{method:'DELETE',headers:{Prefer:'return=minimal'}}); toast(T('تم إلغاء الحظر','Unblocked','Débloqué','Engel kaldırıldı')); renderStageTab(stage,'community'); }catch(e){ toast(String(e?.message||e)); }
    });
  }

  async function renderStageVerification(stage, settings, manager){
    const root=document.getElementById('vyStageTabBody'); if(!root) return;
    const isOwner = activeRole(stage)==='owner';
    const requests = await api(`/rest/v1/vy_stage_verification_requests?stage_id=eq.${encodeURIComponent(stage.id)}&select=*&order=created_at.desc&limit=20`).catch(()=>[]);
    const pending = (requests||[]).find(r=>r.status==='pending');
    const statusTxt = stage.is_verified ? T('موثقة','Verified','Vérifiée','Doğrulanmış') : pending ? T('قيد المراجعة','Under review','En cours d’examen','İnceleniyor') : T('غير موثقة','Not verified','Non vérifiée','Doğrulanmamış');
    root.innerHTML = `<div class="card right-card">
      <div class="page-head"><h3 style="margin:0">${esc(T('التحقق من المنصة','Stage verification','Vérification de la stage','Stage doğrulaması'))}</h3><span class="vys-chip">${esc(statusTxt)}</span></div>
      <p class="small muted">${esc(T('التحقق يميز الهويات الرسمية والبارزة. تتم المراجعة يدويًا من إدارة VYBORA؛ لا يتم منح الشارة تلقائيًا ولن تظهر شارة قبل الموافقة الفعلية.','Verification distinguishes official and notable identities. Review is manual by VYBORA administration; the badge is never granted automatically and never shown before actual approval.','La vérification est revue manuellement par VYBORA.','Doğrulama VYBORA yönetimi tarafından elle incelenir.'))}</p>
      ${stage.is_verified?`<div class="vys-item"><div class="meta"><b>${esc(T('المنصة موثقة','Stage is verified','Stage vérifiée','Stage doğrulandı'))}</b><span>${esc(T('تمت الموافقة على التحقق لهذه المنصة.','Verification was approved for this stage.','Vérification approuvée.','Bu stage için doğrulama onaylandı.'))}</span></div><span class="vx-verified" role="img" aria-label="Verified" title="Verified"></span></div>`:''}
      ${isOwner && !stage.is_verified && !pending ? `<div class="vys-field"><label>${esc(T('لماذا يجب التحقق من المنصة؟','Why should this stage be verified?','Pourquoi vérifier cette stage ?','Bu stage neden doğrulanmalı?'))}</label><textarea id="vyVerifNote" placeholder="${esc(T('اذكر سببًا واضحًا وروابط رسمية إن وجدت.','Give a clear reason and official links if any.','Indiquez une raison claire et des liens officiels.','Net bir gerekçe ve varsa resmi bağlantılar yazın.'))}"></textarea></div>
        <button class="btn" id="vyVerifSubmit">${esc(T('إرسال طلب التحقق','Submit verification request','Envoyer la demande','Doğrulama isteği gönder'))}</button>`:''}
      <div class="vys-section-title">${esc(T('سجل الطلبات','Request history','Historique','İstek geçmişi'))}</div>
      <div class="vys-list">${(requests||[]).length?requests.map(r=>`<div class="vys-item"><div class="meta"><b>${esc(r.status)}</b><span>${esc(new Date(r.created_at).toLocaleString())} ${r.note?('· '+esc(r.note)):''}</span></div></div>`).join(''):`<div class="vys-empty">${esc(T('لا توجد طلبات سابقة.','No previous requests.','Aucune demande précédente.','Önceki istek yok.'))}</div>`}</div>
    </div>`;
    const submit=root.querySelector('#vyVerifSubmit');
    if(submit) submit.onclick=async()=>{
      const note=(document.getElementById('vyVerifNote')?.value||'').trim();
      if(note.length<10) return toast(T('أضف سببًا أوضح (10 أحرف على الأقل).','Add a clearer reason (at least 10 characters).','Raison trop courte.','Daha açık bir gerekçe yazın.'));
      submit.disabled=true;
      try{ await api('/rest/v1/vy_stage_verification_requests',{method:'POST',headers:{Prefer:'return=minimal'},body:JSON.stringify({stage_id:stage.id,requested_by:uid(),status:'pending',note})});
        try{ await api('/rest/v1/vy_stage_audit_log',{method:'POST',headers:{Prefer:'return=minimal'},body:JSON.stringify({stage_id:stage.id,actor_user_id:uid(),action:'verification_requested',target_type:'stage',target_id:String(stage.id),details:{}})}); }catch{}
        toast(T('تم إرسال الطلب','Request sent','Demande envoyée','İstek gönderildi')); renderStageTab(stage,'verification');
      }catch(e){ toast(String(e?.message||e)); submit.disabled=false; }
    };
  }

  async function renderStageReports(stage, settings, manager){
    const root=document.getElementById('vyStageTabBody'); if(!root) return;
    const reports = await api(`/rest/v1/vy_stage_reports?stage_id=eq.${encodeURIComponent(stage.id)}&select=*&order=created_at.desc&limit=50`).catch(()=>[]);
    const myAppeals = await api(`/rest/v1/vy_stage_appeals?stage_id=eq.${encodeURIComponent(stage.id)}&user_id=eq.${encodeURIComponent(uid())}&select=*&order=created_at.desc&limit=20`).catch(()=>[]);
    root.innerHTML = `<div class="card right-card">
      <div class="page-head"><h3 style="margin:0">${esc(T('البلاغات والاستئنافات','Reports & appeals','Signalements et recours','Şikayetler ve itirazlar'))}</h3></div>
      ${manager?`<div class="vys-section-title">${esc(T('بلاغات هذه المنصة','Reports for this stage','Signalements de la stage','Bu stage için şikayetler'))}</div>
      <div class="vys-list">${(reports||[]).length?reports.map(r=>`<div class="vys-item" style="align-items:flex-start"><div class="meta"><b>${esc(r.target_type)}: ${esc(String(r.target_id||'').slice(0,40))}</b><span>${esc(r.status)} · ${esc(new Date(r.created_at).toLocaleString())}</span><div class="small" style="margin-top:6px">${esc(r.reason||'')}${r.details?' — '+esc(r.details):''}</div>${r.resolution_note?`<div class="small muted">${esc(r.resolution_note)}</div>`:''}</div>
        ${r.status==='open'||r.status==='reviewing'?`<div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn ghost" data-rep-resolve="${esc(r.id)}">${esc(T('حل','Resolve','Résoudre','Çöz'))}</button><button class="btn ghost" data-rep-reject="${esc(r.id)}">${esc(T('رفض','Reject','Rejeter','Reddet'))}</button></div>`:''}</div>`).join(''):`<div class="vys-empty">${esc(T('لا توجد بلاغات.','No reports.','Aucun signalement.','Şikayet yok.'))}</div>`}</div>`:''}
      <div class="vys-section-title">${esc(T('استئنافاتي','My appeals','Mes recours','İtirazlarım'))}</div>
      <div class="vys-field"><label>${esc(T('رسالة الاستئناف','Appeal message','Message du recours','İtiraz mesajı'))}</label><textarea id="vyAppealMsg" placeholder="${esc(T('اشرح سبب الاستئناف على قرار أو بلاغ.','Explain why you are appealing a decision or report.','Expliquez votre recours.','Bir karara veya şikayete neden itiraz ettiğinizi açıklayın.'))}"></textarea></div>
      <button class="btn secondary" id="vyAppealSubmit">${esc(T('إرسال استئناف','Submit appeal','Envoyer le recours','İtiraz gönder'))}</button>
      <div class="vys-list" style="margin-top:12px">${(myAppeals||[]).length?myAppeals.map(a=>`<div class="vys-item"><div class="meta"><b>${esc(a.status)}</b><span>${esc(new Date(a.created_at).toLocaleString())}</span><div class="small" style="margin-top:4px">${esc(a.message)}</div>${a.decision_note?`<div class="small muted">${esc(a.decision_note)}</div>`:''}</div></div>`).join(''):`<div class="vys-empty">${esc(T('لا توجد استئنافات.','No appeals.','Aucun recours.','İtiraz yok.'))}</div>`}</div>
    </div>`;
    root.querySelectorAll('[data-rep-resolve]').forEach(b=>b.onclick=()=>resolveStageReport(stage,b.dataset.repResolve,'resolved'));
    root.querySelectorAll('[data-rep-reject]').forEach(b=>b.onclick=()=>resolveStageReport(stage,b.dataset.repReject,'rejected'));
    const sub=root.querySelector('#vyAppealSubmit');
    if(sub) sub.onclick=async()=>{
      const message=(document.getElementById('vyAppealMsg')?.value||'').trim();
      if(message.length<10) return toast(T('اكتب استئنافًا أوضح.','Write a clearer appeal.','Recours trop court.','Daha açık bir itiraz yazın.'));
      sub.disabled=true;
      try{ await api('/rest/v1/vy_stage_appeals',{method:'POST',headers:{Prefer:'return=minimal'},body:JSON.stringify({stage_id:stage.id,user_id:uid(),message,status:'open'})}); toast(T('تم إرسال الاستئناف','Appeal sent','Recours envoyé','İtiraz gönderildi')); renderStageTab(stage,'reports'); }catch(e){ toast(String(e?.message||e)); sub.disabled=false; }
    };
  }
  async function resolveStageReport(stage, reportId, status){
    const note = prompt(T('ملاحظة القرار (اختياري)','Resolution note (optional)','Note de décision (facultatif)','Karar notu (isteğe bağlı)'));
    if(note === null) return;
    try{ await api(`/rest/v1/vy_stage_reports?id=eq.${encodeURIComponent(reportId)}`,{method:'PATCH',headers:{Prefer:'return=minimal'},body:JSON.stringify({status,resolution_note:note||null,resolved_by:uid(),updated_at:new Date().toISOString()})}); toast(T('تم تحديث البلاغ','Report updated','Signalement mis à jour','Şikayet güncellendi')); renderStageTab(stage,'reports'); }catch(e){ toast(String(e?.message||e)); }
  }

  // ---------- Bridge patches: make existing composer stage-aware (additive, no index rewrite) ----------
  function installBridgePatches(){
    if(!BR) return;
    // Wrap open composer to show active identity indicator
    const origOpen = BR.vyOpenComposer;
    if(typeof origOpen === 'function'){
      const wrapped = function(edit=null){
        const r = origOpen.apply(this, arguments);
        try{ injectComposerIdentity(edit); }catch(e){ console.warn('stage composer inject', e); }
        return r;
      };
      try { BR.vyOpenComposer = wrapped; } catch {}
      // also patch global reference used by inline onclicks
      try { window.vyOpenComposer = wrapped; } catch {}
    }

    // Wrap open story to tag stage story
    const origStory = BR.vyOpenStory || window.vyOpenStory;
    if(typeof origStory === 'function'){
      const wrappedS = function(){
        const r = origStory.apply(this, arguments);
        try{ injectStoryIdentity(); }catch(e){ console.warn('stage story inject', e); }
        return r;
      };
      try { BR.vyOpenStory = wrappedS; } catch {}
      try { window.vyOpenStory = wrappedS; } catch {}
    }

    // Wrap API to inject stage_id on post/story inserts when active identity is stage
    const origApi = BR.api;
    if(typeof origApi === 'function' && !origApi.__vyStageWrapped){
      const wrappedApi = async function(path, opts={}){
        try{
          const p = String(path||'');
          const method = String((opts&&opts.method)||'GET').toUpperCase();
          const active = getActiveStage();
          if(active && (method==='POST' || method==='PATCH')){
            // post insert/update
            if(p.startsWith('/rest/v1/posts') && opts.body && typeof opts.body === 'string'){
              const body = JSON.parse(opts.body);
              // Only inject for creates (POST) or updates to stage posts when no explicit stage_id set
              if(method==='POST' && !body.stage_id && body.user_id === uid()){
                // if this is a personal-profile auto post (avatar/cover) keep personal unless explicitly stage action
                const isProfileAuto = typeof body.content === 'string' && /updated (his|her|their) (profile|cover) picture/i.test(body.content);
                if(!isProfileAuto){
                  body.stage_id = active.id;
                  body.stage_visibility = body.stage_visibility || (body.privacy==='friends'?'followers': body.privacy==='private'?'private':'public');
                  body.content_kind = body.content_kind || 'post';
                  body.post_status = body.post_status || 'published';
                  opts = { ...opts, body: JSON.stringify(body) };
                }
              }
            }
            // story insert
            if(method==='POST' && p.startsWith('/rest/v1/stories') && opts.body && typeof opts.body === 'string'){
              const body = JSON.parse(opts.body);
              if(!body.stage_id && body.user_id === uid()){
                body.stage_id = active.id;
                body.visibility = body.visibility || body.privacy || 'public';
                opts = { ...opts, body: JSON.stringify(body) };
              }
            }
          }
          // enrich feed: when loading posts, also allow stage posts to show stage name (client-side enrichment after fetch)
          const res = await origApi.call(this, p, opts);
          return res;
        }catch(e){
          // if stage_id column missing (migration not applied), retry without it
          const msg = String(e?.message||e);
          if(/stage_id|stage_visibility|content_kind|post_status|visibility.*stories|column/i.test(msg) && opts && typeof opts.body === 'string'){
            try{
              const body = JSON.parse(opts.body);
              delete body.stage_id; delete body.stage_visibility; delete body.content_kind; delete body.post_status; delete body.is_pinned; delete body.is_featured; delete body.scheduled_at; delete body.published_at; delete body.allow_comments; delete body.comments_locked; delete body.deleted_at; delete body.archived_at; delete body.visibility;
              return await origApi.call(this, path, { ...opts, body: JSON.stringify(body) });
            }catch{}
          }
          throw e;
        }
      };
      wrappedApi.__vyStageWrapped = true;
      try { BR.api = wrappedApi; } catch {}
      try { window.api = wrappedApi; } catch {}
    }
  }

  function insertComposerBanner(textarea, banner){
    if (!textarea || !banner) return;
    const field = textarea.closest('.field') || textarea.parentElement;
    const host = (field && field.parentElement) || textarea.closest('.modal,.vy-modal') || document.getElementById('modalRoot');
    if (!host) return;
    if (field && field.parentElement === host) host.insertBefore(banner, field);
    else host.prepend(banner);
  }

  function injectComposerIdentity(edit){
    const modalRoot = document.getElementById('modalRoot'); if(!modalRoot) return;
    const ta = modalRoot.querySelector('#vyPostContent, #postText'); if(!ta) return;
    if(modalRoot.querySelector('.vy-stage-compose-banner')) return;
    const active = getActiveStage();
    const banner = document.createElement('div');
    banner.className = 'vys-switcher vy-stage-compose-banner';
    banner.style.margin = '0 0 10px 0';
    if(active){
      banner.innerHTML = `<span class="dot"></span><div style="min-width:0"><div style="font-size:12px;font-weight:900">${esc(T('النشر باسم المنصة: ','Publishing as Stage: ','Publication en tant que Stage: ','Stage olarak yayınlanıyor: '))}${esc(active.name)}</div><div style="font-size:11px;color:var(--muted)">@${esc(active.handle||'')} · ${esc(T('سيتم ربط المنشور بهذه المنصة','Post will be linked to this stage','Le post sera lié à cette stage','Gönderi bu stage’e bağlanacak'))}</div></div><button type="button" class="btn secondary" id="vyComposeAsPersonal" style="padding:7px 10px;font-size:12px">${esc(T('التبديل للشخصي','Use personal','Utiliser personnel','Kişisele geç'))}</button>`;
      insertComposerBanner(ta, banner);
      banner.querySelector('#vyComposeAsPersonal').onclick = ()=>{ saveActive({type:'personal',stageId:null}); banner.remove(); injectComposerIdentity(edit); };
    } else {
      banner.innerHTML = `<span class="dot" style="background:#8f86c9;box-shadow:0 0 0 5px rgba(143,134,201,.12)"></span><div style="min-width:0"><div style="font-size:12px;font-weight:900">${esc(T('النشر باسم الحساب الشخصي','Publishing as personal account','Publication en tant que compte personnel','Kişisel hesap olarak yayınlanıyor'))}</div><div style="font-size:11px;color:var(--muted)">${esc(T('لن يتم ربط هذا المنشور بأي Stage.','This post will not be linked to any Stage.','Ce post ne sera pas lié à une Stage.','Bu gönderi bir Stage’e bağlanmayacak.'))}</div></div>${state.myStages.length?`<button type="button" class="btn secondary" id="vyComposeAsStage" style="padding:7px 10px;font-size:12px">${esc(T('نشر كمنصة','Publish as Stage','Publier en Stage','Stage olarak yayınla'))}</button>`:''}`;
      insertComposerBanner(ta, banner);
      const b = banner.querySelector('#vyComposeAsStage'); if(b) b.onclick = ()=>{ openIdentitySwitcher(); };
    }
  }

  function injectStoryIdentity(){
    const modalRoot = document.getElementById('modalRoot'); if(!modalRoot) return;
    if(modalRoot.querySelector('.vy-stage-story-banner')) return;
    const active = getActiveStage(); if(!active) return;
    const head = modalRoot.querySelector('.modal-head');
    const banner = document.createElement('div');
    banner.className = 'vys-switcher vy-stage-story-banner';
    banner.style.margin = '10px 0';
    banner.innerHTML = `<span class="dot"></span><div style="min-width:0"><div style="font-size:12px;font-weight:900">${esc(T('ستوري باسم المنصة: ','Story as Stage: ','Story en tant que Stage: ','Stage olarak hikaye: '))}${esc(active.name)}</div><div style="font-size:11px;color:var(--muted)">@${esc(active.handle||'')}</div></div>`;
    if(head) head.insertAdjacentElement('afterend', banner);
  }
  async function renderStageVoice(stage, settings, manager){
    const root=document.getElementById('vyStageTabBody'); if(!root) return;
    const rows = await api(`/rest/v1/vy_stage_voice_drops?stage_id=eq.${encodeURIComponent(stage.id)}&order=created_at.desc&limit=50`).catch(()=>[]);
    root.innerHTML = `<div class="card right-card"><div class="page-head"><h3 style="margin:0">Voice Drops</h3>${manager?`<button class="btn secondary" id="vyAddVoice">${esc(T('إضافة صوت','Add voice drop','Ajouter audio','Ses ekle'))}</button>`:''}</div>
      <p class="small muted">${esc(T('نظام صوت احترافي مرتبط بالمنصة. التسجيل المباشر يعتمد على دعم المتصفح؛ الرفع متاح الآن.','Professional stage-linked audio. Direct recording depends on browser support; upload is available now.','Audio pro lié à la stage.','Stage’e bağlı profesyonel ses.'))}</p>
      <div class="vys-list">${rows.length?rows.map(v=>`<div class="vys-item" style="align-items:flex-start"><div class="meta"><b>${esc(v.title||'Voice Drop')}</b><span>${esc(new Date(v.created_at).toLocaleString())} · ${esc(v.visibility||'public')}</span>${v.description?`<div class="small" style="margin-top:6px;white-space:pre-wrap">${esc(v.description)}</div>`:''}<audio controls src="${esc(v.audio_url)}" style="width:100%;margin-top:8px"></audio></div>${manager?`<button class="btn ghost" data-voice-del="${esc(v.id)}">${esc(T('حذف','Delete','Supprimer','Sil'))}</button>`:''}</div>`).join(''):`<div class="vys-empty">${esc(T('لا توجد تسجيلات صوتية بعد.','No voice drops yet.','Aucun audio.','Ses yok.'))}</div>`}</div></div>`;
    const add=root.querySelector('#vyAddVoice'); if(add) add.onclick=()=>openVoiceDropEditor(stage);
    root.querySelectorAll('[data-voice-del]').forEach(b=>b.onclick=async()=>{ if(!confirm(T('حذف التسجيل؟','Delete voice drop?','Supprimer ?','Silinsin mi?'))) return; try{ await api(`/rest/v1/vy_stage_voice_drops?id=eq.${encodeURIComponent(b.dataset.voiceDel)}`,{method:'DELETE',headers:{Prefer:'return=minimal'}}); renderStageTab(stage,'voice'); }catch(e){toast(String(e?.message||e));} });
  }
  function openVoiceDropEditor(stage){
    modal(`<div class="modal-head"><h3>Voice Drop</h3><button type="button" class="iconbtn" aria-label="Close" onclick="(window.VYBORA_STAGE&&VYBORA_STAGE.closeModal())">✕</button></div>
      <div class="vys-field"><label>${esc(T('العنوان','Title','Titre','Başlık'))}</label><input id="vvTitle"></div>
      <div class="vys-field"><label>${esc(T('الوصف','Description','Description','Açıklama'))}</label><textarea id="vvDesc"></textarea></div>
      <div class="vys-form-grid"><div class="vys-field"><label>${esc(T('ملف الصوت','Audio file','Fichier audio','Ses dosyası'))}</label><input id="vvFile" type="file" accept="audio/*"></div><div class="vys-field"><label>${esc(T('الخصوصية','Visibility','Visibilité','Görünürlük'))}</label><select id="vvVis"><option value="public">Public</option><option value="followers">Followers</option><option value="private">Private</option></select></div></div>
      <div class="modal-actions"><button class="btn ghost" onclick="(window.VYBORA_STAGE&&VYBORA_STAGE.closeModal())">${esc(T('إلغاء','Cancel','Annuler','İptal'))}</button><button class="btn" id="vvSave">${esc(T('نشر','Publish','Publier','Yayınla'))}</button></div>`);
    document.getElementById('vvSave').onclick=async()=>{
      const btn=document.getElementById('vvSave'); btn.disabled=true;
      try{
        const f=document.getElementById('vvFile').files?.[0]; if(!f) throw new Error(T('اختر ملف صوت','Choose an audio file','Choisissez un audio','Ses dosyası seçin'));
        const url = await BR.uploadMedia(f, `stages/${stage.id}/voice`);
        await api('/rest/v1/vy_stage_voice_drops',{method:'POST',headers:{Prefer:'return=minimal'},body:JSON.stringify({stage_id:stage.id,user_id:uid(),title:document.getElementById('vvTitle').value.trim()||f.name,description:document.getElementById('vvDesc').value.trim()||null,audio_url:url,visibility:document.getElementById('vvVis').value,status:'published'})});
        closeModal(); toast(T('تم نشر الصوت','Voice drop published','Audio publié','Ses yayınlandı')); renderStageTab(stage,'voice');
      }catch(e){ toast(String(e?.message||e)); btn.disabled=false; }
    };
  }

  async function renderStageRealm(stage, settings, manager){
    const root=document.getElementById('vyStageTabBody'); if(!root) return;
    const cols = await api(`/rest/v1/vy_stage_collections?stage_id=eq.${encodeURIComponent(stage.id)}&order=is_pinned.desc,created_at.desc`).catch(()=>[]);
    root.innerHTML = `<div class="card right-card"><div class="page-head"><h3 style="margin:0">REALM</h3>${manager?`<button class="btn secondary" id="vyAddCollection">${esc(T('مجموعة جديدة','New collection','Nouvelle collection','Yeni koleksiyon'))}</button>`:''}</div>
      <p class="small muted">${esc(T('مجموعات إبداعية (صور/فيديو/موسيقى/مشاريع) مرتبطة بالمنصة.','Creative collections (photos/videos/music/projects) linked to this stage.','Collections créatives liées à la stage.','Stage’e bağlı yaratıcı koleksiyonlar.'))}</p>
      <div class="vys-list">${cols.length?cols.map(c=>`<div class="vys-item"><div class="meta"><b>${esc(c.title)}</b><span>${esc(c.kind||'collection')} · ${c.is_public?'public':'private'}</span>${c.description?`<div class="small muted">${esc(c.description)}</div>`:''}</div>${manager?`<button class="btn ghost" data-col-del="${esc(c.id)}">${esc(T('حذف','Delete','Supprimer','Sil'))}</button>`:''}</div>`).join(''):`<div class="vys-empty">${esc(T('لا توجد مجموعات بعد.','No collections yet.','Aucune collection.','Koleksiyon yok.'))}</div>`}</div></div>`;
    root.querySelector('#vyAddCollection')?.addEventListener('click',()=>openCollectionEditor(stage));
    root.querySelectorAll('[data-col-del]').forEach(b=>b.onclick=async()=>{ if(!confirm(T('حذف المجموعة؟','Delete collection?','Supprimer ?','Silinsin mi?'))) return; try{ await api(`/rest/v1/vy_stage_collections?id=eq.${encodeURIComponent(b.dataset.colDel)}`,{method:'DELETE',headers:{Prefer:'return=minimal'}}); renderStageTab(stage,'realm'); }catch(e){toast(String(e?.message||e));} });
  }
  function openCollectionEditor(stage){
    modal(`<div class="modal-head"><h3>${esc(T('مجموعة REALM','REALM collection','Collection REALM','REALM koleksiyonu'))}</h3><button type="button" class="iconbtn" aria-label="Close" onclick="(window.VYBORA_STAGE&&VYBORA_STAGE.closeModal())">✕</button></div>
      <div class="vys-field"><label>${esc(T('العنوان','Title','Titre','Başlık'))}</label><input id="vcTitle"></div>
      <div class="vys-form-grid"><div class="vys-field"><label>${esc(T('النوع','Kind','Type','Tür'))}</label><select id="vcKind"><option value="collection">Collection</option><option value="gallery">Gallery</option><option value="playlist">Playlist</option><option value="project">Project</option><option value="music">Music</option></select></div><div class="vys-field"><label>${esc(T('عام؟','Public?','Public ?','Herkese açık mı?'))}</label><select id="vcPublic"><option value="true">Public</option><option value="false">Private</option></select></div></div>
      <div class="vys-field"><label>${esc(T('الوصف','Description','Description','Açıklama'))}</label><textarea id="vcDesc"></textarea></div>
      <div class="modal-actions"><button class="btn ghost" onclick="(window.VYBORA_STAGE&&VYBORA_STAGE.closeModal())">${esc(T('إلغاء','Cancel','Annuler','İptal'))}</button><button class="btn" id="vcSave">${esc(T('حفظ','Save','Enregistrer','Kaydet'))}</button></div>`);
    document.getElementById('vcSave').onclick=async()=>{ try{ await api('/rest/v1/vy_stage_collections',{method:'POST',headers:{Prefer:'return=minimal'},body:JSON.stringify({stage_id:stage.id,title:document.getElementById('vcTitle').value.trim()||'Collection',kind:document.getElementById('vcKind').value,is_public:document.getElementById('vcPublic').value==='true',description:document.getElementById('vcDesc').value.trim()||null,created_by:uid()})}); closeModal(); toast(T('تم الحفظ','Saved','Enregistré','Kaydedildi')); renderStageTab(stage,'realm'); }catch(e){toast(String(e?.message||e));} };
  }
  async function renderStageEvents(stage, settings, manager){
    const root=document.getElementById('vyStageTabBody'); if(!root) return;
    const rows = await api(`/rest/v1/vy_stage_events?stage_id=eq.${encodeURIComponent(stage.id)}&order=starts_at.desc.nullslast,created_at.desc`).catch(()=>[]);
    const regs = await api(`/rest/v1/vy_stage_event_registrations?stage_id=eq.${encodeURIComponent(stage.id)}&select=event_id,user_id,status`).catch(()=>[]);
    const mine = new Map((regs||[]).filter(r=>r.user_id===uid() && r.status==='registered').map(r=>[r.event_id,true]));
    const counts = (regs||[]).reduce((a,r)=>{ if(r.status==='registered') a[r.event_id]=(a[r.event_id]||0)+1; return a; },{});
    root.innerHTML = `<div class="card right-card"><div class="page-head"><h3 style="margin:0">${esc(T('الأحداث','Events','Événements','Etkinlikler'))}</h3>${manager?`<button class="btn secondary" id="vyAddEvent">${esc(T('حدث جديد','New event','Nouvel événement','Yeni etkinlik'))}</button>`:''}</div>
      <div class="vys-list">${rows.length?rows.map(ev=>`<div class="vys-item"><div class="meta"><b>${esc(ev.title)}</b><span>${esc(ev.status||'scheduled')} ${ev.starts_at?('· '+new Date(ev.starts_at).toLocaleString()):''}${manager?` · ${esc(T('مسجلون','Registered','Inscrits','Kayıtlı'))}: ${esc(String(counts[ev.id]||0))}`:''}</span>${ev.description?`<div class="small muted">${esc(ev.description)}</div>`:''}</div>${manager?`<div style="display:flex;gap:6px"><button class="btn ghost" data-event-edit="${esc(ev.id)}">${esc(T('تعديل','Edit','Modifier','Düzenle'))}</button><button class="btn ghost" data-event-del="${esc(ev.id)}">${esc(T('حذف','Delete','Supprimer','Sil'))}</button></div>`:(ev.registration_enabled?`<button class="btn ${mine.get(ev.id)?'ghost':''}" data-event-reg="${esc(ev.id)}" data-registered="${mine.get(ev.id)?'1':'0'}">${esc(mine.get(ev.id)?T('إلغاء التسجيل','Cancel registration','Annuler l’inscription','Kaydı iptal et'):T('تسجيل','Register','S’inscrire','Kayıt ol'))}</button>`:'')}</div>`).join(''):`<div class="vys-empty">${esc(T('لا توجد أحداث.','No events yet.','Aucun événement.','Etkinlik yok.'))}</div>`}</div></div>`;
    root.querySelector('#vyAddEvent')?.addEventListener('click',()=>openEventEditor(stage));
    root.querySelectorAll('[data-event-del]').forEach(b=>b.onclick=async()=>{ if(!confirm(T('حذف الحدث؟','Delete event?','Supprimer ?','Silinsin mi?'))) return; try{ await api(`/rest/v1/vy_stage_events?id=eq.${encodeURIComponent(b.dataset.eventDel)}`,{method:'DELETE',headers:{Prefer:'return=minimal'}}); renderStageTab(stage,'events'); }catch(e){toast(String(e?.message||e));} });
    root.querySelectorAll('[data-event-edit]').forEach(b=>b.onclick=async()=>{ const row=(await api(`/rest/v1/vy_stage_events?id=eq.${encodeURIComponent(b.dataset.eventEdit)}&select=*`).catch(()=>[]))[0]; if(row) openEventEditor(stage,row); });
    root.querySelectorAll('[data-event-reg]').forEach(b=>b.onclick=async()=>{
      const registered = b.dataset.registered==='1';
      try{
        if(registered){
          await api(`/rest/v1/vy_stage_event_registrations?event_id=eq.${encodeURIComponent(b.dataset.eventReg)}&user_id=eq.${encodeURIComponent(uid())}`,{method:'PATCH',headers:{Prefer:'return=minimal'},body:JSON.stringify({status:'canceled'})});
        } else {
          await api('/rest/v1/vy_stage_event_registrations',{method:'POST',headers:{Prefer:'resolution=merge-duplicates,return=minimal'},body:JSON.stringify({event_id:b.dataset.eventReg,stage_id:stage.id,user_id:uid(),status:'registered'})});
        }
        toast(registered?T('تم إلغاء التسجيل','Registration canceled','Inscription annulée','Kayıt iptal edildi'):T('تم التسجيل','Registered','Inscrit','Kayıt olundu'));
        renderStageTab(stage,'events');
      }catch(e){ toast(String(e?.message||e)); }
    });
  }
  function openEventEditor(stage, ev=null){
    const e=ev||{};
    modal(`<div class="modal-head"><h3>${esc(ev?T('تعديل حدث','Edit event','Modifier événement','Etkinliği düzenle'):T('حدث جديد','New event','Nouvel événement','Yeni etkinlik'))}</h3><button type="button" class="iconbtn" aria-label="Close" onclick="(window.VYBORA_STAGE&&VYBORA_STAGE.closeModal())">✕</button></div>
      <div class="vys-field"><label>${esc(T('العنوان','Title','Titre','Başlık'))}</label><input id="veTitle" value="${esc(e.title||'')}"></div>
      <div class="vys-field"><label>${esc(T('الوصف','Description','Description','Açıklama'))}</label><textarea id="veDesc">${esc(e.description||'')}</textarea></div>
      <div class="vys-form-grid"><div class="vys-field"><label>${esc(T('البداية','Starts at','Début','Başlangıç'))}</label><input id="veStart" type="datetime-local" value="${e.starts_at?new Date(e.starts_at).toISOString().slice(0,16):''}"></div><div class="vys-field"><label>${esc(T('النهاية','Ends at','Fin','Bitiş'))}</label><input id="veEnd" type="datetime-local" value="${e.ends_at?new Date(e.ends_at).toISOString().slice(0,16):''}"></div></div>
      <div class="vys-form-grid"><div class="vys-field"><label>${esc(T('الموقع/الرابط','Location/URL','Lieu/URL','Konum/URL'))}</label><input id="veLoc" value="${esc(e.location_text||e.online_url||'')}"></div><div class="vys-field"><label>${esc(T('الحالة','Status','Statut','Durum'))}</label><select id="veStatus"><option value="scheduled">scheduled</option><option value="draft">draft</option><option value="live">live</option><option value="ended">ended</option><option value="canceled">canceled</option></select></div></div>
      <label style="display:flex;align-items:center;gap:8px;margin:6px 0 10px"><input type="checkbox" id="veReg" ${e.registration_enabled?'checked':''}> <span class="small">${esc(T('السماح بالتسجيل في الحدث','Allow event registration','Autoriser l’inscription','Etkinlik kaydına izin ver'))}</span></label>
      <div class="modal-actions"><button class="btn ghost" onclick="(window.VYBORA_STAGE&&VYBORA_STAGE.closeModal())">${esc(T('إلغاء','Cancel','Annuler','İptal'))}</button><button class="btn" id="veSave2">${esc(T('حفظ','Save','Enregistrer','Kaydet'))}</button></div>`);
    if(e.status) document.getElementById('veStatus').value=e.status;
    document.getElementById('veSave2').onclick=async()=>{ try{ const payload={stage_id:stage.id,created_by:uid(),title:document.getElementById('veTitle').value.trim(),description:document.getElementById('veDesc').value.trim()||null,starts_at:document.getElementById('veStart').value?new Date(document.getElementById('veStart').value).toISOString():null,ends_at:document.getElementById('veEnd').value?new Date(document.getElementById('veEnd').value).toISOString():null,location_text:document.getElementById('veLoc').value.trim()||null,status:document.getElementById('veStatus').value,registration_enabled:!!document.getElementById('veReg')?.checked,updated_at:new Date().toISOString()}; if(!payload.title) return toast(T('العنوان مطلوب','Title required','Titre requis','Başlık gerekli')); if(ev){ await api(`/rest/v1/vy_stage_events?id=eq.${encodeURIComponent(ev.id)}`,{method:'PATCH',headers:{Prefer:'return=minimal'},body:JSON.stringify(payload)}); } else { await api('/rest/v1/vy_stage_events',{method:'POST',headers:{Prefer:'return=minimal'},body:JSON.stringify(payload)}); } closeModal(); toast(T('تم الحفظ','Saved','Enregistré','Kaydedildi')); renderStageTab(stage,'events'); }catch(err){toast(String(err?.message||err));} };
  }

  function openStageStoryViewer(stage, stories, startIdx = 0) {
    if (!stories || !stories.length) return;
    let idx = Math.max(0, Math.min(startIdx, stories.length - 1));
    let seenMap = {};
    try { seenMap = JSON.parse(localStorage.getItem('vy_seen_stage_stories_v1') || '{}'); } catch {}

    const render = () => {
      const s = stories[idx];
      seenMap[String(s.id)] = Date.now();
      try { localStorage.setItem('vy_seen_stage_stories_v1', JSON.stringify(seenMap)); } catch {}
      const t = String(s.media_type || '');
      modal(`
        <div class="modal-head">
          <div style="display:flex;align-items:center;gap:8px;min-width:0">
            ${stageAvatarHTML(stage, 'vys-avatar')}
            <div style="min-width:0">
              <b style="display:block;font-size:13px">${esc(stage.name)}</b>
              <span class="small muted">${esc(s.created_at ? new Date(s.created_at).toLocaleString() : '')} · ${idx + 1}/${stories.length}</span>
            </div>
          </div>
          <button type="button" class="iconbtn" aria-label="Close" onclick="(window.VYBORA_STAGE&&VYBORA_STAGE.closeModal())">${vysIcon('close', 18)}</button>
        </div>
        <div style="position:relative;border-radius:14px;overflow:hidden;background:#090812;min-height:260px;display:grid;place-items:center">
          ${s.media_url ? (t.startsWith('video') ? `<video src="${esc(s.media_url)}" controls autoplay playsinline style="width:100%;max-height:65vh"></video>` : `<img src="${esc(s.media_url)}" alt="" style="width:100%;max-height:65vh;object-fit:contain">`) : `<div style="padding:28px;color:#fff;text-align:center;font-size:16px;line-height:1.7">${esc(s.text_content || '')}</div>`}
        </div>
        ${s.media_url && s.text_content ? `<p style="margin:10px 0 0;white-space:pre-wrap">${esc(s.text_content)}</p>` : ''}
        <div style="display:flex;justify-content:space-between;gap:8px;margin-top:12px">
          <button type="button" class="btn ghost" id="vyStoryPrev" ${idx === 0 ? 'disabled' : ''}>${esc(T('السابق','Previous','Précédent','Önceki'))}</button>
          <button type="button" class="btn" id="vyStoryNext">${esc(idx < stories.length - 1 ? T('التالي','Next','Suivant','Sonraki') : T('إغلاق','Close','Fermer','Kapat'))}</button>
        </div>
      `);
      document.getElementById('vyStoryPrev').onclick = () => { if (idx > 0) { idx--; render(); } };
      document.getElementById('vyStoryNext').onclick = () => { if (idx < stories.length - 1) { idx++; render(); } else { closeModal(); renderStageView(stage.id); } };
    };
    render();
  }

  async function renderStageLive(stage, settings, manager){
    const root=document.getElementById('vyStageTabBody'); if(!root) return;
    if (window.VYBORA_STAGE_LIVE) return window.VYBORA_STAGE_LIVE.renderStageLiveTab(root, stage, manager);
    root.innerHTML = `<div class="vys-empty">${esc(T('وحدة البث المباشر غير محملة','Live module not loaded','Module live non chargé','Canlı modül yüklenmedi'))}</div>`;
  }
  function openLiveEditor(stage){
    if (window.VYBORA_STAGE_LIVE) return window.VYBORA_STAGE_LIVE.openLiveEditor(stage, null, () => renderStageView(stage.id));
  }
  async function renderStageAudience(stage, settings, manager){
    const root=document.getElementById('vyStageTabBody'); if(!root) return;
    const followers = await fetchFollowers(stage.id).catch(()=>[]);
    const profiles = await enrichProfiles(followers);
    root.innerHTML = `<div class="card right-card"><div class="page-head"><h3 style="margin:0">${esc(T('إدارة الجمهور','Audience management','Gestion de l’audience','Kitle yönetimi'))}</h3><span class="small muted">${esc(String(stage.follower_count||followers.length||0))}</span></div>
      <div class="vys-list">${followers.length?followers.map(f=>{ const p=profiles[f.user_id]||{}; return `<div class="vys-item"><div class="avatar">${esc(((p.full_name||'U').trim()[0]||'U').toUpperCase())}</div><div class="meta"><b>${esc(p.full_name||f.user_id)}</b><span>${esc(f.status)} · ${esc(new Date(f.created_at).toLocaleDateString())}</span></div>${manager?`<button class="btn ghost" data-af-remove="${esc(f.user_id)}">${esc(T('إزالة','Remove','Retirer','Kaldır'))}</button><button class="btn ghost" data-af-block="${esc(f.user_id)}">${esc(T('حظر','Block','Bloquer','Engelle'))}</button>`:''}</div>`; }).join(''):`<div class="vys-empty">${esc(T('لا يوجد جمهور بعد.','No audience yet.','Aucune audience.','Kitle yok.'))}</div>`}</div></div>`;
    root.querySelectorAll('[data-af-remove]').forEach(b=>b.onclick=()=>removeFollower(stage,b.dataset.afRemove));
    root.querySelectorAll('[data-af-block]').forEach(b=>b.onclick=()=>blockFollower(stage,b.dataset.afBlock));
  }

  async function renderStageSearch(stage){
    const root = document.getElementById('vyStageTabBody'); if (!root) return;
    const activeLives = window.VYBORA_STAGE_LIVE ? await window.VYBORA_STAGE_LIVE.fetchActiveLives().catch(() => []) : [];
    const suggestedStages = await api('/rest/v1/vy_stages?visibility=eq.public&status=eq.active&select=id,name,handle,avatar_url,is_verified,follower_count,stage_type&order=follower_count.desc&limit=8').catch(() => []);
    root.innerHTML = `<div class="vys-card">
      <div class="page-head"><h3 style="margin:0">${esc(T('اكتشاف المسارح والبحث','Stage Discovery & Search','Découverte et recherche','Stage Keşfi ve Arama'))}</h3></div>
      <div class="vys-search-box">
        <input id="vyStageSearchInput" placeholder="${esc(T('ابحث عن مسرح (@handle) أو في المنشورات...','Search Stages (@handle) or posts...','Rechercher des Stages ou publications...','Stage veya gönderi ara...'))}" value="${esc(state.stageSearchQuery || '')}">
        <button type="button" class="btn" id="vyStageSearchBtn">${esc(T('بحث','Search','Rechercher','Ara'))}</button>
      </div>
      <div id="vyStageSearchResults"></div>
      ${activeLives.length && window.VYBORA_STAGE_LIVE ? `<div class="vys-section-title">${esc(T('بث مباشر نشط الآن','Active Live Broadcasts','Diffusions en direct','Aktif Canlı Yayınlar'))}</div><div class="vys-live-discovery-grid">${activeLives.map(l => window.VYBORA_STAGE_LIVE.liveDiscoveryCardHTML(l)).join('')}</div>` : ''}
      ${suggestedStages.length ? `<div class="vys-section-title">${esc(T('مسارح مقترحة','Suggested Stages','Stages suggérées','Önerilen Stage’ler'))}</div>
        <div class="vys-list">${suggestedStages.map(s => `<div class="vys-item" style="cursor:pointer" data-open-stage-id="${esc(s.id)}">${stageAvatarHTML(s, 'vys-avatar')}<div class="meta"><b>${esc(s.name)} ${s.is_verified ? '<span class="vx-verified"></span>' : ''}</b><span><bdi dir="ltr">@${esc(s.handle || '')}</bdi> · ${esc(fmtNum(s.follower_count || 0))} ${esc(T('متابع','followers','abonnés','takipçi'))}</span></div></div>`).join('')}</div>` : ''}
    </div>`;
    root.querySelectorAll('[data-open-stage-id]').forEach(el => { el.onclick = () => openStage(el.dataset.openStageId); });
    root.querySelectorAll('[data-watch-live]').forEach(card => {
      card.onclick = () => {
        const l = activeLives.find(x => String(x.id) === String(card.dataset.watchLive));
        if (l && window.VYBORA_STAGE_LIVE) window.VYBORA_STAGE_LIVE.openLiveViewer(l.stage || stage, l);
      };
    });
    const input = document.getElementById('vyStageSearchInput');
    const results = document.getElementById('vyStageSearchResults');
    const run = async () => {
      const q = (input?.value || '').trim().replace(/^@/, '');
      state.stageSearchQuery = q;
      if (q.length < 2) {
        results.innerHTML = `<div class="vys-empty">${esc(T('اكتب حرفين على الأقل.','Type at least 2 characters.','Tapez au moins 2 caractères.','En az 2 karakter yazın.'))}</div>`;
        return;
      }
      results.innerHTML = `<div class="small muted">${esc(T('جارٍ البحث...','Searching…','Recherche…','Aranıyor…'))}</div>`;
      const [foundStages, foundPeople, rows] = await Promise.all([
        api(`/rest/v1/vy_stages?visibility=eq.public&status=eq.active&or=(name.ilike.${encodeURIComponent('*'+q+'*')},handle.ilike.${encodeURIComponent('*'+q+'*')})&select=id,name,handle,avatar_url,is_verified,follower_count&limit=10`).catch(() => []),
        api(`/rest/v1/profiles?or=(full_name.ilike.${encodeURIComponent('*'+q+'*')},username.ilike.${encodeURIComponent('*'+q+'*')})&select=id,full_name,username,avatar_url,is_verified&limit=10`).catch(() => []),
        api(`/rest/v1/posts?stage_id=eq.${encodeURIComponent(stage.id)}&content=ilike.${encodeURIComponent('*' + q + '*')}&or=(post_status.is.null,post_status.neq.deleted)&select=*&order=created_at.desc&limit=20`).catch(() => [])
      ]);
      const engagement = await loadStageEngagement(rows || []).catch(() => ({}));
      const stagesHTML = (foundStages || []).length ? `<div class="vys-section-title">${esc(T('المسارح','Stages','Stages','Stage’ler'))}</div><div class="vys-list">${foundStages.map(s => `<div class="vys-item" style="cursor:pointer" data-found-stage="${esc(s.id)}">${stageAvatarHTML(s, 'vys-avatar')}<div class="meta"><b>${esc(s.name)}</b><span>@${esc(s.handle || '')}</span></div></div>`).join('')}</div>` : '';
      const peopleHTML = (foundPeople || []).length ? `<div class="vys-section-title">${esc(T('الأشخاص','People','Personnes','Kişiler'))}</div><div class="vys-list">${foundPeople.map(p => `<div class="vys-item"><div class="avatar">${p.avatar_url?`<img src="${esc(p.avatar_url)}" alt="" style="width:100%;height:100%;object-fit:cover">`:esc(((p.full_name||'U')[0]||'U').toUpperCase())}</div><div class="meta"><b>${esc(p.full_name || 'VYBORA')}</b><span>${p.username ? '@'+esc(p.username) : ''}</span></div><button type="button" class="btn secondary" data-follow-person="${esc(p.id)}">${esc(T('متابعة','Follow','Suivre','Takip et'))}</button></div>`).join('')}</div>` : '';
      const postsHTML = (rows || []).length ? `<div class="vys-section-title">${esc(T('المنشورات','Posts','Publications','Gönderiler'))}</div><div class="vys-feed-main">${rows.map(p => stagePostCard(stage, p, engagement[String(p.id)] || {})).join('')}</div>` : '';
      results.innerHTML = (stagesHTML || peopleHTML || postsHTML) ? (stagesHTML + peopleHTML + postsHTML) : `<div class="vys-empty">${esc(T('لا توجد نتائج.','No results.','Aucun résultat.','Sonuç yok.'))}</div>`;
      results.querySelectorAll('[data-found-stage]').forEach(el => { el.onclick = () => openStage(el.dataset.foundStage); });
      results.querySelectorAll('[data-follow-person]').forEach(btn => {
        btn.onclick = async () => {
          const targetId = btn.dataset.followPerson;
          const actStage = window.VYBORA_STAGE_SOCIAL?.activeStage?.() || stage;
          try {
            const body = { follower_id: uid(), following_id: targetId, actor_stage_id: actStage?.id || null };
            try { await api('/rest/v1/follows', { method:'POST', headers:{ Prefer:'resolution=ignore-duplicates,return=minimal' }, body: JSON.stringify(body) }); }
            catch { delete body.actor_stage_id; await api('/rest/v1/follows', { method:'POST', headers:{ Prefer:'resolution=ignore-duplicates,return=minimal' }, body: JSON.stringify(body) }); }
            if (window.VYBORA_STAGE_SOCIAL) {
              window.VYBORA_STAGE_SOCIAL.sendTwoWayNotification({
                recipientId: targetId,
                type: 'stage_follow',
                message: `${actStage?.name || stage.name} started following you`,
                stageId: actStage?.id || stage.id,
                actorStage: actStage
              });
            }
            btn.textContent = T('متابَع','Following','Abonné','Takip ediliyor');
            btn.disabled = true;
          } catch (e) { toast(String(e?.message || e)); }
        };
      });
      bindStageOverview(stage, results, rows || []);
    };
    document.getElementById('vyStageSearchBtn').onclick = run;
    input?.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); run(); } });
    if ((state.stageSearchQuery || '').length >= 2) run();
  }

  async function renderStageNotifications(stage){
    const root = document.getElementById('vyStageTabBody'); if (!root) return;
    if (window.VYBORA_B1_NOTIFICATIONS) return window.VYBORA_B1_NOTIFICATIONS.renderStageInto(root, stage.id);
    root.innerHTML = `<div class="vys-card">
      <div class="page-head"><h3 style="margin:0">${esc(T('إشعارات المسرح','Stage notifications','Notifications de la stage','Stage bildirimleri'))}</h3>
        <button type="button" class="btn secondary" id="vyStageNotifRefresh">${esc(T('تحديث','Refresh','Actualiser','Yenile'))}</button>
      </div>
      <div class="vys-list" id="vyStageNotifList"><div class="vys-empty">${esc(T('جارٍ التحميل...','Loading…','Chargement…','Yükleniyor…'))}</div></div>
    </div>`;
    const list = document.getElementById('vyStageNotifList');
    const load = async () => {
      list.innerHTML = `<div class="vys-empty">${esc(T('جارٍ التحميل...','Loading…','Chargement…','Yükleniyor…'))}</div>`;
      let rows = await api(`/rest/v1/notifications?recipient_id=eq.${encodeURIComponent(uid())}&metadata->>stage_id=eq.${encodeURIComponent(stage.id)}&select=*&order=created_at.desc&limit=60`).catch(() => null);
      if (!Array.isArray(rows)) {
        const all = await api(`/rest/v1/notifications?recipient_id=eq.${encodeURIComponent(uid())}&select=*&order=created_at.desc&limit=150`).catch(() => []);
        rows = (all || []).filter(n => String(n.metadata?.stage_id || '') === String(stage.id));
      }
      const profiles = await enrichProfiles((rows || []).map(r => ({ user_id: r.actor_id }))).catch(() => ({}));
      list.innerHTML = (rows || []).length ? rows.map(n => {
        const p = profiles[n.actor_id] || {};
        const type = String(n.notification_type || '');
        const ic = type.includes('follow') ? '♟' : type.includes('comment') ? '💬' : type.includes('verification') ? '✔' : type.includes('report') ? '⚑' : '🔔';
        return `<div class="vys-notif-row ${n.is_read ? '' : 'unread'}">
          <span class="ic" aria-hidden="true">${ic}</span>
          <div class="body"><b>${esc(n.message || type || '')}</b><span>${esc(p.full_name || '')} · ${esc(n.created_at ? new Date(n.created_at).toLocaleString() : '')}</span></div>
          ${n.is_read ? '' : `<span class="vys-pill">${esc(T('جديد','New','Nouveau','Yeni'))}</span>`}
        </div>`;
      }).join('') : `<div class="vys-empty">${esc(T('لا توجد إشعارات للمسرح.','No Stage notifications yet.','Aucune notification de la stage.','Henüz Stage bildirimi yok.'))}</div>`;
      const unread = (rows || []).filter(n => !n.is_read).map(n => n.id);
      if (unread.length) {
        const ids = unread.map(encodeURIComponent).join(',');
        api(`/rest/v1/notifications?id=in.(${ids})`, { method:'PATCH', headers:{ Prefer:'return=minimal' }, body: JSON.stringify({ is_read: true }) }).catch(() => {});
      }
    };
    await load();
    const rf = document.getElementById('vyStageNotifRefresh');
    if (rf) rf.onclick = load;
  }

  async function renderStageComments(stage, settings, manager){
    const root=document.getElementById('vyStageTabBody'); if(!root) return;
    // show comments on stage posts
    const posts = await fetchStagePosts(stage.id,{includeHidden:true}).catch(()=>[]);
    const ids = posts.map(p=>p.id).filter(Boolean);
    let comments = [];
    if(ids.length){
      const q = ids.slice(0,30).map(encodeURIComponent).join(',');
      comments = await api(`/rest/v1/comments?post_id=in.(${q})&select=*&order=created_at.desc&limit=60`).catch(()=>[]);
    }
    const profiles = await enrichProfiles(comments);
    root.innerHTML = `<div class="card right-card"><div class="page-head"><h3 style="margin:0">${esc(T('إدارة التعليقات','Comment management','Gestion des commentaires','Yorum yönetimi'))}</h3></div>
      <p class="small muted">${esc(T('إدارة تعليقات منشورات هذه المنصة فقط.','Manage comments for this stage\'s posts only.','Gérez les commentaires de cette stage uniquement.','Yalnızca bu stage’in yorumları.'))}</p>
      <div class="vys-list">${comments.length?comments.map(c=>{ const p=profiles[c.user_id]||{}; return `<div class="vys-item" style="align-items:flex-start"><div class="meta"><b>${esc(p.full_name||c.user_id||'User')}</b><span>post #${esc(c.post_id)} · ${esc(new Date(c.created_at).toLocaleString())}</span><div style="margin-top:6px;white-space:pre-wrap">${esc(c.content||'')}</div></div>${manager?`<div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn ghost" data-c-hide="${esc(c.id)}">${esc(T('إخفاء','Hide','Masquer','Gizle'))}</button><button class="btn ghost" data-c-del="${esc(c.id)}">${esc(T('حذف','Delete','Supprimer','Sil'))}</button></div>`:''}</div>`; }).join(''):`<div class="vys-empty">${esc(T('لا توجد تعليقات.','No comments.','Aucun commentaire.','Yorum yok.'))}</div>`}</div></div>`;
    root.querySelectorAll('[data-c-del]').forEach(b=>b.onclick=async()=>{ if(!confirm(T('حذف التعليق؟','Delete comment?','Supprimer ?','Silinsin mi?'))) return; try{ await api(`/rest/v1/comments?id=eq.${encodeURIComponent(b.dataset.cDel)}`,{method:'DELETE',headers:{Prefer:'return=minimal'}}); try{ await api('/rest/v1/vy_stage_audit_log',{method:'POST',headers:{Prefer:'return=minimal'},body:JSON.stringify({stage_id:stage.id,actor_user_id:uid(),action:'comment_deleted',target_type:'comment',target_id:String(b.dataset.cDel),details:{}})});}catch{} toast(T('محذوفة','Deleted','Supprimé','Silindi')); renderStageTab(stage,'comments'); }catch(e){toast(String(e?.message||e));} });
    root.querySelectorAll('[data-c-hide]').forEach(b=>b.onclick=async()=>{ try{ await api(`/rest/v1/comments?id=eq.${encodeURIComponent(b.dataset.cHide)}`,{method:'PATCH',headers:{Prefer:'return=minimal'},body:JSON.stringify({content:'[hidden by stage moderation]'})}); try{ await api('/rest/v1/vy_stage_audit_log',{method:'POST',headers:{Prefer:'return=minimal'},body:JSON.stringify({stage_id:stage.id,actor_user_id:uid(),action:'comment_hidden',target_type:'comment',target_id:String(b.dataset.cHide),details:{}})});}catch{} toast(T('تم الإخفاء','Hidden','Masqué','Gizlendi')); renderStageTab(stage,'comments'); }catch(e){toast(String(e?.message||e));} });
  }

  async function renderStageSettings(stage, settings, manager){
    const root=document.getElementById('vyStageTabBody'); if(!root) return;
    const s=settings||{};
    if (!can(myRoleFor(stage),'manage_settings')) {
      root.innerHTML = `<div class="vys-empty">${esc(T('ليست لديك صلاحية الإعدادات','You cannot manage these settings','Accès refusé','Ayar yetkisi yok'))}</div>`;
      return;
    }
    const section = state.stageSettingsSection || 'general';
    const sections = [
      ['general', T('عام','General','Général','Genel'), '⚙️'],
      ['language', T('اللغة','Language','Langue','Dil'), '🌐'],
      ['appearance', T('المظهر','Appearance','Apparence','Görünüm'), '🎨'],
      ['ai', T('Stage AI','Stage AI','Stage AI','Stage AI'), '✨'],
      ['privacy', T('الخصوصية والصلاحيات','Privacy & permissions','Confidentialité','Gizlilik'), '🛡️'],
      ['notifications', T('الإشعارات','Notifications','Notifications','Bildirimler'), '🔔'],
      ['management', T('الإدارة والأمان','Management & security','Gestion & sécurité','Yönetim & güvenlik'), '🔐']
    ];
    const nav = sections.map(([k,l,ic])=>`<button type="button" data-stset="${k}" class="${section===k?'active':''}"><span>${ic}</span><span>${esc(l)}</span></button>`).join('');
    let body = '';
    let saveId = 'ssSave';

    if (section === 'general') {
      body = `<div class="vys-form-grid">
        <div class="vys-field"><label>${esc(T('الاسم','Name','Nom','Ad'))}</label><input id="sgName" value="${esc(stage.name||'')}"></div>
        <div class="vys-field"><label>${esc(T('المعرّف','Handle','Identifiant','Kullanıcı adı'))}</label><input id="sgHandle" dir="ltr" value="${esc(stage.handle||'')}"></div>
        <div class="vys-field"><label>${esc(T('الفئة','Category','Catégorie','Kategori'))}</label><input id="sgCategory" value="${esc(stage.category||'')}"></div>
        <div class="vys-field"><label>${esc(T('البلد','Country','Pays','Ülke'))}</label><input id="sgCountry" value="${esc(stage.country||'')}"></div>
      </div>
      <div class="vys-field"><label>${esc(T('السيرة الذاتية','Bio','Biographie','Biyografi'))}</label><textarea id="sgBio">${esc(stage.bio||'')}</textarea></div>
      <div class="vys-field"><label>${esc(T('الوصف','Description','Description','Açıklama'))}</label><textarea id="sgDesc">${esc(stage.description||'')}</textarea></div>
      <div class="vys-field"><label>${esc(T('رابط التواصل','Contact link','Lien de contact','İletişim bağlantısı'))}</label><input id="sgContact" dir="ltr" value="${esc(stage.contact_info||'')}"></div>`;
    } else if (section === 'language') {
      const lang = (s.general||{}).language || BR?.state?.lang || 'en';
      body = `<p class="small muted">${esc(T('اختر لغة واجهة هذه المنصة. تُحفظ في إعدادات المنصة ولا تغيّر لغة حسابك الشخصي.','Choose the interface language for this Stage. Stored in Stage settings and does not change your personal account language.','Langue de cette stage.','Bu stage’in dili.'))}</p>
        <div class="vys-field"><label>${esc(T('لغة المنصة','Stage language','Langue de la stage','Stage dili'))}</label>
          <select id="slLang">${[['ar','العربية'],['en','English'],['fr','Français'],['tr','Türkçe'],['es','Español'],['de','Deutsch']].map(([v,l])=>`<option value="${v}" ${lang===v?'selected':''}>${l}</option>`).join('')}</select>
        </div>`;
    } else if (section === 'appearance') {
      body = `<div class="vys-form-grid">
        <div class="vys-field"><label>${esc(T('لون الثيم','Theme color','Couleur du thème','Tema rengi'))}</label><input type="color" id="saColor" value="${esc(stage.theme_color||'#7257e8')}"></div>
        <div class="vys-field"><label>${esc(T('نمط الثيم','Theme mode','Mode du thème','Tema modu'))}</label><select id="saMode">${[...new Set(['cinematic','crystal','minimal','dark','light', stage.theme_mode].filter(Boolean))].map(v=>`<option value="${esc(v)}" ${stage.theme_mode===v?'selected':''}>${esc(v)}</option>`).join('')}</select></div>
      </div>
      <div class="vys-field"><label>${esc(T('فقاعة الحالة / Vibe (اختياري)','Status / Vibe bubble (optional)','Bulle de statut (optionnel)','Durum balonu (isteğe bağlı)'))}</label><input id="saVibe" maxlength="80" value="${esc(stageVibe(stage,s))}" placeholder="${esc(T('مثال: متاح للتعاون','e.g. Open for collaborations','Ex : collaborations','Ör: iş birliğine açık'))}"></div>`;
    } else if (section === 'ai') {
      body = `<p class="small muted">${esc(T('إعدادات Stage AI تُدار داخل وحدة الذكاء الاصطناعي نفسها وتستخدم نفس صلاحيات المنصة.','Stage AI settings are managed inside the AI module with the same Stage permissions.','Paramètres IA gérés dans le module dédié.','Stage AI ayarları aynı modülde yönetilir.'))}</p><div id="vyStageAiSettingsHost"></div>`;
      saveId = '';
    } else if (section === 'privacy') {
      body = `<div class="vys-form-grid">
        <div class="vys-field"><label>${esc(T('الظهور','Visibility','Visibilité','Görünürlük'))}</label><select id="spVis"><option value="public" ${stage.visibility==='public'?'selected':''}>${esc(T('عام','Public','Publique','Herkese açık'))}</option><option value="private" ${stage.visibility==='private'?'selected':''}>${esc(T('خاص','Private','Privée','Gizli'))}</option></select></div>
        <div class="vys-field"><label>${esc(T('المتابعة','Follow','Suivre','Takip'))}</label><select id="spFollow"><option value="public" ${stage.allow_follow==='public'?'selected':''}>${esc(T('عامة','Public','Publique','Açık'))}</option><option value="approval" ${stage.allow_follow==='approval'?'selected':''}>${esc(T('بموافقة','Approval','Approbation','Onaylı'))}</option></select></div>
        <div class="vys-field"><label>${esc(T('التعليقات','Comments','Commentaires','Yorumlar'))}</label><select id="spComments">${[['public',T('عامة','Public','Publique','Açık')],['followers',T('للمتابعين','Followers','Abonnés','Takipçiler')],['none',T('مغلقة','None','Aucun','Kapalı')]].map(([v,l])=>`<option value="${v}" ${stage.allow_comments===v?'selected':''}>${esc(l)}</option>`).join('')}</select></div>
        <div class="vys-field"><label>${esc(T('الرسائل','Messages','Messages','Mesajlar'))}</label><select id="spMessages">${[['public',T('عامة','Public','Publique','Açık')],['followers',T('للمتابعين','Followers','Abonnés','Takipçiler')],['none',T('مغلقة','None','Aucun','Kapalı')]].map(([v,l])=>`<option value="${v}" ${stage.allow_messages===v?'selected':''}>${esc(l)}</option>`).join('')}</select></div>
      </div>
      <div class="vys-field"><label>${esc(T('خصوصية المنشور الافتراضية','Default post visibility','Visibilité par défaut','Varsayılan gönderi gizliliği'))}</label><select id="spPost">${[['public',T('عام','Public','Publique','Herkese açık')],['followers',T('للمتابعين','Followers','Abonnés','Takipçiler')],['private',T('خاص','Private','Privée','Gizli')]].map(([v,l])=>`<option value="${v}" ${stage.default_post_visibility===v?'selected':''}>${esc(l)}</option>`).join('')}</select></div>`;
    } else if (section === 'notifications') {
      body = `<p class="small muted">${esc(T('تحكم في الإشعارات التي تصلك عن نشاط منصتك. تُطبّق على الخادم عند إرسال الإشعارات.','Control notifications about your stage activity. Enforced server-side when notifications are sent.','Contrôlez les notifications de votre stage.','Stage bildirimlerini kontrol edin.'))}</p>
        <div class="vys-form-grid" style="gap:6px">
          ${[['all',T('الكل (رئيسي)','All (master)','Tout (maître)','Tümü (ana)')],['stage_follower',T('متابعون جدد','New followers','Nouveaux abonnés','Yeni takipçiler')],['stage_comment',T('تعليقات','Comments','Commentaires','Yorumlar')],['stage_team_invite',T('الفريق والأدوار','Team & roles','Équipe et rôles','Ekip ve roller')],['stage_verification',T('التحقق','Verification','Vérification','Doğrulama')],['stage_report',T('البلاغات','Reports','Signalements','Şikayetler')],['stage_story',T('القصص','Stories','Stories','Hikayeler')]].map(([k,l])=>`<label style="display:flex;align-items:center;gap:8px;padding:8px 10px;border:1px solid var(--line);border-radius:12px;background:var(--surface2)"><input type="checkbox" id="ssNotif_${k}" ${((s.notifications||{})[k]!=='false')?'checked':''}> <span class="small">${esc(l)}</span></label>`).join('')}
        </div>`;
    } else {
      body = `<div class="vys-form-grid">
        <div class="vys-field"><label>${esc(T('رسالة ترحيب','Welcome message','Message de bienvenue','Karşılama mesajı'))}</label><input id="ssWelcome" value="${esc(s.welcome_message||'')}"></div>
        <div class="vys-field"><label>${esc(T('إعلان أعلى الصفحة','Announcement banner','Bannière','Duyuru banner'))}</label><input id="ssBanner" value="${esc(s.announcement_banner||'')}"></div>
        <div class="vys-field"><label>${esc(T('وضع الصيانة','Maintenance mode','Mode maintenance','Bakım modu'))}</label><select id="ssMaint"><option value="false">Off</option><option value="true">On</option></select></div>
        <div class="vys-field"><label>${esc(T('تصفية الكلمات (مفصولة بفواصل)','Banned words (comma separated)','Mots interdits','Yasaklı kelimeler'))}</label><input id="ssBanned" value="${esc(((s.moderation||{}).banned_words||[]).join(','))}"></div>
      </div>
      <hr style="border:none;border-top:1px solid var(--line);margin:14px 0">
      <h4 style="margin:0 0 8px">${esc(T('التصدير والنسخ','Export / backup','Export / sauvegarde','Dışa aktarma'))}</h4>
      <button class="btn secondary" id="ssExport">${esc(T('طلب تصدير','Request export','Demander export','Dışa aktarma iste'))}</button>
      <div id="ssExportState" class="small muted" style="margin-top:8px"></div>
      <hr style="border:none;border-top:1px solid var(--line);margin:14px 0">
      <h4 style="margin:0 0 8px">${esc(T('نقل الملكية (آمن)','Ownership transfer (secure)','Transfert de propriété','Sahiplik transferi'))}</h4>
      ${activeRole(stage)==='owner'?`<div class="vys-form-grid"><div class="vys-field"><label>${esc(T('معرف المستخدم المستلم (UUID)','Recipient user UUID','UUID destinataire','Alıcı kullanıcı UUID'))}</label><input id="ssTransferTo" dir="ltr" placeholder="uuid"></div><div class="vys-field" style="align-content:end"><button class="btn secondary" id="ssTransferBtn">${esc(T('بدء طلب النقل','Start transfer request','Démarrer transfert','Transfer isteği başlat'))}</button></div></div>`:`<div class="small muted">${esc(T('متاح للمالك فقط.','Owner only.','Propriétaire uniquement.','Yalnızca sahip.'))}</div>`}
      <div class="vys-list" id="ssTransferList" style="margin-top:10px"></div>
      ${activeRole(stage)==='owner'?`<hr style="border:none;border-top:1px solid var(--line);margin:14px 0">
      <h4 style="margin:0 0 8px">${esc(T('حالة المنصة والأمان','Stage lifecycle & security','Cycle de vie et sécurité','Stage yaşam döngüsü'))}</h4>
      <p class="small muted">${esc(T('إيقاف مؤقت أو إعادة تفعيل أو طلب حذف. الإجراءات الحساسة تتطلب تأكيدًا وتُسجّل في سجل المنصة.','Deactivate, reactivate, or request deletion. Sensitive actions require confirmation and are audited.','Désactiver, réactiver ou demander la suppression.','Devre dışı bırak, yeniden etkinleştir veya silme talep et.'))}</p>
      <button class="btn ghost" id="ssLifecycle">${esc(T('إدارة حالة المنصة','Manage stage status','Gérer le statut','Stage durumunu yönet'))}</button>`:''}`;
    }

    root.innerHTML = `<div class="card right-card"><div class="page-head"><h3 style="margin:0">${esc(T('مركز إعدادات المنصة','Stage Settings Center','Centre de paramètres de la stage','Stage Ayar Merkezi'))}</h3><span class="small muted">@${esc(stage.handle||'')}</span></div>
      <div class="vys-settings-layout"><div class="vys-settings-nav">${nav}</div><div class="vys-settings-panel">${body}
        ${saveId?`<div class="modal-actions" style="justify-content:flex-start;margin-top:12px"><button class="btn" id="${saveId}">${esc(T('حفظ الإعدادات','Save settings','Enregistrer','Ayarları kaydet'))}</button></div>`:''}
      </div></div></div>`;

    root.querySelectorAll('[data-stset]').forEach(b=>b.onclick=()=>{ state.stageSettingsSection=b.dataset.stset; renderStageTab(stage,'settings'); });
    if (section === 'ai') {
      const host = root.querySelector('#vyStageAiSettingsHost');
      if (host && window.VYBORA_STAGE_AI && typeof window.VYBORA_STAGE_AI.renderTab === 'function') {
        try { await window.VYBORA_STAGE_AI.renderTab(host, stage, { myRole:myRoleFor(stage), manager:true, canManage:true, canConfigure:['owner','administrator'].includes(myRoleFor(stage)) }); } catch(e){ host.innerHTML = `<div class="vys-empty">${esc(String(e?.message||e))}</div>`; }
      } else if (host) host.innerHTML = `<div class="vys-empty">${esc(T('وحدة Stage AI غير محمّلة.','Stage AI module is not loaded.','Module IA non chargé.','Stage AI modülü yüklenmedi.'))}</div>`;
      return;
    }

    const save = root.querySelector('#'+saveId);
    if (save) save.onclick = async () => {
      try {
        if (section === 'general') {
          const handle = (document.getElementById('sgHandle')?.value||'').toLowerCase().replace(/[^a-z0-9_.]/g,'');
          if (handle.length < 3) return toast(T('المعرّف يجب أن يكون 3 أحرف على الأقل','Handle must be at least 3 characters','Identifiant trop court','Kullanıcı adı en az 3 karakter'));
          await api(`/rest/v1/vy_stages?id=eq.${encodeURIComponent(stage.id)}`, { method:'PATCH', headers:{Prefer:'return=minimal'}, body: JSON.stringify({ name:document.getElementById('sgName').value.trim()||stage.name, handle, category:document.getElementById('sgCategory').value.trim()||null, country:document.getElementById('sgCountry').value.trim()||null, bio:document.getElementById('sgBio').value.trim()||null, description:document.getElementById('sgDesc').value.trim()||null, contact_info:document.getElementById('sgContact').value.trim()||null, updated_at:new Date().toISOString() }) });
          if (state.active.type==='stage' && state.active.stageId===stage.id) {
            saveActive({ type:'stage', stageId:stage.id, handle, name:document.getElementById('sgName').value.trim()||stage.name }, true);
          }
        } else if (section === 'language') {
          await upsertStageSettings(stage.id, { general:{ ...(s.general||{}), language:document.getElementById('slLang').value } });
        } else if (section === 'appearance') {
          await api(`/rest/v1/vy_stages?id=eq.${encodeURIComponent(stage.id)}`, { method:'PATCH', headers:{Prefer:'return=minimal'}, body: JSON.stringify({ theme_color:document.getElementById('saColor').value, theme_mode:document.getElementById('saMode').value, updated_at:new Date().toISOString() }) });
          await upsertStageSettings(stage.id, { appearance:{ ...(s.appearance||{}), vibe:document.getElementById('saVibe').value.trim()||null } });
        } else if (section === 'privacy') {
          await api(`/rest/v1/vy_stages?id=eq.${encodeURIComponent(stage.id)}`, { method:'PATCH', headers:{Prefer:'return=minimal'}, body: JSON.stringify({ visibility:document.getElementById('spVis').value, allow_follow:document.getElementById('spFollow').value, allow_comments:document.getElementById('spComments').value, allow_messages:document.getElementById('spMessages').value, default_post_visibility:document.getElementById('spPost').value, updated_at:new Date().toISOString() }) });
        } else if (section === 'notifications') {
          const notifKeys=['all','stage_follower','stage_comment','stage_team_invite','stage_verification','stage_report','stage_story'];
          const notifications={...(s.notifications||{})};
          notifKeys.forEach(k=>{ const el=document.getElementById('ssNotif_'+k); if(el) notifications[k]=el.checked?'true':'false'; });
          await upsertStageSettings(stage.id,{notifications});
        } else {
          const notifKeys=['all','stage_follower','stage_comment','stage_team_invite','stage_verification','stage_report','stage_story'];
          const notifications={...(s.notifications||{})};
          notifKeys.forEach(k=>{ const el=document.getElementById('ssNotif_'+k); if(el) notifications[k]=el.checked?'true':'false'; });
          await upsertStageSettings(stage.id,{welcome_message:document.getElementById('ssWelcome').value.trim()||null,announcement_banner:document.getElementById('ssBanner').value.trim()||null,maintenance_mode:document.getElementById('ssMaint').value==='true',moderation:{...(s.moderation||{}),banned_words:document.getElementById('ssBanned').value.split(',').map(x=>x.trim()).filter(Boolean)},notifications});
        }
        toast(T('تم الحفظ','Saved','Enregistré','Kaydedildi'));
        await fetchMyStages();
        renderStageView(stage.id);
      } catch(e){ toast(String(e?.message||e)); }
    };

    root.querySelector('#ssMaint') && (root.querySelector('#ssMaint').value = String(!!s.maintenance_mode));
    root.querySelector('#ssExport') && (root.querySelector('#ssExport').onclick = async()=>{ try{ await api('/rest/v1/vy_stage_export_requests',{method:'POST',headers:{Prefer:'return=minimal'},body:JSON.stringify({stage_id:stage.id,requested_by:uid(),status:'pending',export_type:'full'})}); const st=document.getElementById('ssExportState'); if(st) st.textContent=T('تم تسجيل طلب التصدير. يتطلب معالج خادم/Edge لإنتاج الملف.','Export request recorded. Requires server/edge worker to generate file.','Demande enregistrée. Traitement serveur requis.','İstek kaydedildi. Sunucu işlemi gerekir.'); toast(T('تم تسجيل الطلب','Request recorded','Demande enregistrée','İstek kaydedildi')); }catch(e){ toast(String(e?.message||e)); } });
    const trBtn=root.querySelector('#ssTransferBtn'); if(trBtn) trBtn.onclick=async()=>{ const to=document.getElementById('ssTransferTo').value.trim(); if(!/^[0-9a-f-]{20,}$/i.test(to)) return toast(T('UUID غير صالح','Invalid UUID','UUID invalide','Geçersiz UUID')); if(!confirm(T('بدء طلب نقل الملكية؟ لن يتم النقل بدون قبول المستلم.','Start ownership transfer request? Transfer will not complete without recipient acceptance.','Démarrer le transfert ?','Transfer başlatılsın mı?'))) return; try{ await api('/rest/v1/vy_stage_ownership_transfers',{method:'POST',headers:{Prefer:'return=minimal'},body:JSON.stringify({stage_id:stage.id,from_user_id:uid(),to_user_id:to,status:'pending'})}); toast(T('تم إنشاء طلب النقل','Transfer request created','Demande créée','Transfer isteği oluşturuldu')); renderStageTab(stage,'settings'); }catch(e){ toast(String(e?.message||e)); } };
    const lcBtn=root.querySelector('#ssLifecycle'); if(lcBtn) lcBtn.onclick=()=>openLifecycle(stage);
    if (section === 'management') await renderTransferInbox(stage);
  }
  async function renderTransferInbox(stage){
    const box=document.getElementById('ssTransferList'); if(!box) return;
    const me=uid();
    const rows = await api(`/rest/v1/vy_stage_ownership_transfers?stage_id=eq.${encodeURIComponent(stage.id)}&status=in.(pending,accepted)&select=*&order=requested_at.desc&limit=10`).catch(()=>[]);
    if(!(rows||[]).length){ box.innerHTML=`<div class="small muted">${esc(T('لا توجد طلبات نقل ملكية معلقة.','No pending ownership transfers.','Aucun transfert en attente.','Bekleyen sahiplik transferi yok.'))}</div>`; return; }
    const profiles = await enrichProfiles(rows.flatMap(r=>[{user_id:r.from_user_id},{user_id:r.to_user_id}]));
    box.innerHTML = rows.map(r=>{
      const from=profiles[r.from_user_id]?.full_name||r.from_user_id;
      const to=profiles[r.to_user_id]?.full_name||r.to_user_id;
      const mineTo = r.to_user_id===me, mineFrom = r.from_user_id===me;
      return `<div class="vys-item"><div class="meta"><b>${esc(from)} → ${esc(to)}</b><span>${esc(r.status)} · ${esc(new Date(r.requested_at).toLocaleString())}</span></div>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          ${r.status==='pending' && mineTo ? `<button class="btn" data-tr-accept="${esc(r.id)}">${esc(T('قبول','Accept','Accepter','Kabul et'))}</button><button class="btn ghost" data-tr-reject="${esc(r.id)}">${esc(T('رفض','Reject','Refuser','Reddet'))}</button>`:''}
          ${r.status==='pending' && mineFrom ? `<button class="btn ghost" data-tr-cancel="${esc(r.id)}">${esc(T('إلغاء الطلب','Cancel request','Annuler','İsteği iptal et'))}</button>`:''}
          ${r.status==='accepted' && mineTo ? `<button class="btn" data-tr-complete="${esc(r.id)}">${esc(T('إتمام النقل','Complete transfer','Finaliser','Transferi tamamla'))}</button>`:''}
        </div></div>`;
    }).join('');
    const patch=async(id,patchBody,msg)=>{ try{ await api(`/rest/v1/vy_stage_ownership_transfers?id=eq.${encodeURIComponent(id)}`,{method:'PATCH',headers:{Prefer:'return=minimal'},body:JSON.stringify({...patchBody,responded_at:new Date().toISOString()})}); toast(msg); renderStageTab(stage,'settings'); }catch(e){ toast(String(e?.message||e)); } };
    box.querySelectorAll('[data-tr-accept]').forEach(b=>b.onclick=()=>patch(b.dataset.trAccept,{status:'accepted'},T('تم القبول. يمكن للمالك الجديد إتمام النقل.','Accepted. The recipient can now complete the transfer.','Accepté.','Kabul edildi.')));
    box.querySelectorAll('[data-tr-reject]').forEach(b=>b.onclick=()=>patch(b.dataset.trReject,{status:'rejected'},T('تم الرفض','Rejected','Refusé','Reddedildi')));
    box.querySelectorAll('[data-tr-cancel]').forEach(b=>b.onclick=()=>patch(b.dataset.trCancel,{status:'canceled'},T('تم الإلغاء','Canceled','Annulé','İptal edildi')));
    box.querySelectorAll('[data-tr-complete]').forEach(b=>b.onclick=async()=>{
      if(!confirm(T('إتمام نقل الملكية نهائيًا؟ ستصبح مالك المنصة.','Complete the transfer permanently? You will become the stage owner.','Finaliser le transfert ?','Transfer kalıcı olarak tamamlansın mı?'))) return;
      try{ await api('/rest/v1/rpc/vybora_stage_complete_transfer',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({p_transfer_id:b.dataset.trComplete})}); toast(T('تم نقل الملكية','Ownership transferred','Propriété transférée','Sahiplik devredildi')); await fetchMyStages(); renderStageTab(stage,'settings'); }catch(e){ toast(String(e?.message||e)); }
    });
  }
  async function renderStageInsights(stage){
    const root=document.getElementById('vyStageTabBody'); if(!root) return;
    const [posts, events, voice, lives, notifs] = await Promise.all([
      fetchStagePosts(stage.id,{includeHidden:true}).catch(()=>[]),
      api(`/rest/v1/vy_stage_events?stage_id=eq.${encodeURIComponent(stage.id)}&select=id`).catch(()=>[]),
      api(`/rest/v1/vy_stage_voice_drops?stage_id=eq.${encodeURIComponent(stage.id)}&select=id`).catch(()=>[]),
      api(`/rest/v1/vy_stage_live_sessions?stage_id=eq.${encodeURIComponent(stage.id)}&select=id,title,status,created_at,viewer_count&order=created_at.desc&limit=10`).catch(()=>[]),
      api(`/rest/v1/notifications?recipient_id=eq.${encodeURIComponent(uid())}&metadata->>stage_id=eq.${encodeURIComponent(stage.id)}&select=id,message,created_at,is_read&order=created_at.desc&limit=5`).catch(()=>[])
    ]);
    const published = posts.filter(p=> (p.post_status||'published')==='published');
    const drafts = posts.filter(p=> (p.post_status||'')==='draft').length;
    const scheduled = posts.filter(p=> (p.post_status||'')==='scheduled').length;
    const followers = Number(stage.follower_count) || 0;
    const engagement = await loadStageEngagement(published.slice(0, 30)).catch(() => ({}));
    let totalLikes = 0, totalComments = 0;
    Object.values(engagement).forEach(e => { totalLikes += Number(e.likes)||0; totalComments += Number(e.comments)||0; });
    const recentBars = published.slice(0, 7).reverse();
    const maxScore = Math.max(1, ...recentBars.map(p => {
      const e = engagement[String(p.id)] || {};
      return (Number(e.likes)||0) + (Number(e.comments)||0);
    }));
    const activeLive = (lives || []).find(l => l.status === 'live');

    root.innerHTML = `<div class="card right-card">
      <div class="page-head">
        <h3 style="margin:0;display:flex;align-items:center;gap:8px">${vysIcon('dashboard', 20)} ${esc(T('لوحة تحكم المسرح','Stage Dashboard','Tableau de bord','Stage Paneli'))}</h3>
        <button type="button" class="btn secondary" id="vyDashGoLive">${vysIcon('live', 15)} ${esc(T('بث مباشر','Go Live','En direct','Canlı'))}</button>
      </div>
      <div class="vys-stats" style="margin-top:8px">
        <div class="vys-stat" style="background:var(--surface2);border-color:var(--line)"><b style="color:var(--text)">${esc(fmtNum(followers))}</b><span>${esc(T('المتابعون','Followers','Abonnés','Takipçiler'))}</span></div>
        <div class="vys-stat" style="background:var(--surface2);border-color:var(--line)"><b style="color:var(--text)">${esc(fmtNum(published.length))}</b><span>${esc(T('المنشورات','Published posts','Publications','Gönderiler'))}</span></div>
        <div class="vys-stat" style="background:var(--surface2);border-color:var(--line)"><b style="color:var(--text)">${esc(fmtNum(totalLikes))}</b><span>${esc(T('الإعجابات','Total likes','J’aime','Beğeniler'))}</span></div>
        <div class="vys-stat" style="background:var(--surface2);border-color:var(--line)"><b style="color:var(--text)">${esc(fmtNum(totalComments))}</b><span>${esc(T('التعليقات','Total comments','Commentaires','Yorumlar'))}</span></div>
        <div class="vys-stat" style="background:var(--surface2);border-color:var(--line)"><b style="color:var(--text)">${esc(String(drafts + scheduled))}</b><span>${esc(T('مسودات/مجدولة','Drafts / Scheduled','Brouillons / Planifiés','Taslak / Zamanlı'))}</span></div>
        <div class="vys-stat" style="background:var(--surface2);border-color:var(--line)"><b style="color:var(--text)">${esc(String((lives||[]).length))}</b><span>${esc(T('جلسات البث','Live sessions','Sessions live','Canlı oturumlar'))}</span></div>
        <div class="vys-stat" style="background:var(--surface2);border-color:var(--line)"><b style="color:var(--text)">${esc(String((events||[]).length))}</b><span>${esc(T('الفعاليات','Events','Événements','Etkinlikler'))}</span></div>
        <div class="vys-stat" style="background:var(--surface2);border-color:var(--line)"><b style="color:var(--text)">${esc(String((voice||[]).length))}</b><span>Voice Drops</span></div>
      </div>

      ${recentBars.length ? `
        <div class="vys-section-title">${esc(T('أداء أحدث المنشورات (إعجابات + تعليقات)','Recent Post Engagement (Likes + Comments)','Engagement récent','Son Gönderi Etkileşimi'))}</div>
        <div class="vys-chart-bars">
          ${recentBars.map((p, i) => {
            const e = engagement[String(p.id)] || {};
            const val = (Number(e.likes)||0) + (Number(e.comments)||0);
            const pct = Math.max(8, Math.round((val / maxScore) * 100));
            return `<div class="vys-chart-col" title="${esc((p.content||'Post').slice(0,40))} (${val})"><div class="vys-chart-bar" style="height:${pct}%"></div><span>#${i+1} (${val})</span></div>`;
          }).join('')}
        </div>
      ` : ''}

      ${activeLive ? `<div class="vys-item" style="margin-top:12px;border-color:rgba(255,59,107,.4)"><span class="vys-live-badge">LIVE</span><div class="meta"><b>${esc(activeLive.title)}</b><span>${esc(String(activeLive.viewer_count||0))} ${esc(T('مشاهد','viewers','spectateurs','izleyici'))}</span></div><button type="button" class="btn" id="vyDashOpenLive">${esc(T('إدارة البث','Manage live','Gérer le live','Yönet'))}</button></div>` : ''}

      ${(notifs||[]).length ? `<div class="vys-section-title">${esc(T('أحدث الإشعارات','Recent Notifications','Notifications récentes','Son Bildirimler'))}</div>
        <div class="vys-list">${notifs.map(n => `<div class="vys-item"><div class="meta"><b>${esc(n.message || '')}</b><span>${esc(n.created_at ? new Date(n.created_at).toLocaleString() : '')}</span></div></div>`).join('')}</div>` : ''}
    </div>`;
    root.querySelector('#vyDashGoLive')?.addEventListener('click', () => openLiveEditor(stage));
    root.querySelector('#vyDashOpenLive')?.addEventListener('click', () => { state.stageTab = 'live'; renderStageView(stage.id); });
  }

  async function renderStageLogs(stage){
    const root=document.getElementById('vyStageTabBody'); if(!root) return;
    const rows = await api(`/rest/v1/vy_stage_audit_log?stage_id=eq.${encodeURIComponent(stage.id)}&select=*&order=created_at.desc&limit=80`).catch(()=>[]);
    root.innerHTML = `<div class="card right-card"><div class="page-head"><h3 style="margin:0">${esc(T('سجل النشاط','Activity log','Journal d’activité','Etkinlik kaydı'))}</h3></div>
      <div class="vys-list">${rows.length?rows.map(r=>`<div class="vys-item"><div class="meta"><b>${esc(r.action||'action')}</b><span>${esc(new Date(r.created_at).toLocaleString())} · ${esc(r.actor_user_id||'')} ${r.target_type?('· '+esc(r.target_type)+':'+esc(r.target_id||'')) : ''}</span></div></div>`).join(''):`<div class="vys-empty">${esc(T('لا يوجد سجل بعد.','No log entries yet.','Aucun journal.','Kayıt yok.'))}</div>`}</div></div>`;
  }
})();
