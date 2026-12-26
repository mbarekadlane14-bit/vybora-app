/* VYBORA MASTER BATCH — 12-Category Settings Dashboard, Smart Search,
   Per-User Persistence, Crystal Controls & Hierarchical Navigation.
   Additive module hooking into window.VYBORA_BRIDGE & window.VYBORA_SOCIAL. */
(() => {
  'use strict';

  const $ = id => document.getElementById(id);
  let BR = null;
  let activeCat = 'root';
  let activeSub = null;
  let searchQuery = '';
  let highlightKey = null;
  let userSettings = {};
  let saveTimer = null;
  let saveState = 'idle'; // 'idle' | 'saving' | 'saved' | 'error'
  let navHistory = [];

  const lang = () => (BR && BR.state && BR.state.lang) || (window.vyGetActiveLang && window.vyGetActiveLang()) || 'en';
  const isRtl = () => ['ar', 'ur'].includes(lang());
  const esc = v => (BR && BR.safe ? BR.safe(v) : String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
  const toast = m => { if (BR && BR.toast) BR.toast(m); };
  const uid = () => BR?.state?.user?.id || 'guest';
  const storeKey = () => 'vy_settings_v1_' + uid();
  const crystalOn = () => !!(window.VYBORA_CRYSTAL?.isOn?.());
  const icon = (name, size = 20) => (window.VYBORA_CRYSTAL?.crystalIcon ? window.VYBORA_CRYSTAL.crystalIcon(name, size) : '');

  const I18N = {
    en: {
      settings: 'Settings', subtitle: 'Manage your account, privacy and experience',
      searchPh: 'Search settings...', noResults: 'No matching settings found. Try another keyword.',
      crystalMode: 'Crystal Mode', crystalActive: 'Glass Experience Active', crystalOff: 'Standard Experience',
      previewFx: 'Preview Effects', quickAccess: 'Quick Access',
      notifs: 'Notifications', msgs: 'Messages', friends: 'Friends', myProfile: 'My Profile',
      online: 'Online', resetAll: 'Reset to Default', resetCat: 'Reset Category',
      confirmResetAll: 'Restore all settings to defaults? Your account, posts, messages and friends will NOT be deleted.',
      confirmResetCat: 'Reset this category to default settings?',
      saving: 'Saving…', saved: 'Saved ✓', saveFailed: 'Save failed', retry: 'Retry',
      back: 'Back', save: 'Save', on: 'On', off: 'Off',
      rootIntro: 'Choose a category or search above to jump directly to any setting.'
    },
    ar: {
      settings: 'الإعدادات', subtitle: 'إدارة حسابك والخصوصية وتجربة الاستخدام',
      searchPh: 'ابحث في الإعدادات...', noResults: 'لم يتم العثور على إعدادات مطابقة. جرّب كلمة أخرى.',
      crystalMode: 'الوضع الكريستالي', crystalActive: 'التجربة الزجاجية مفعّلة', crystalOff: 'الوضع القياسي',
      previewFx: 'معاينة التأثيرات', quickAccess: 'وصول سريع',
      notifs: 'الإشعارات', msgs: 'الرسائل', friends: 'الأصدقاء', myProfile: 'ملفي الشخصي',
      online: 'متصل الآن', resetAll: 'استعادة الافتراضي', resetCat: 'إعادة ضبط القسم',
      confirmResetAll: 'هل تريد استعادة جميع الإعدادات الافتراضية؟ لن يتم حذف حسابك أو منشوراتك أو رسائلك أو أصدقائك.',
      confirmResetCat: 'هل تريد إعادة ضبط هذا القسم للإعدادات الافتراضية؟',
      saving: 'جارٍ الحفظ…', saved: 'تم الحفظ ✓', saveFailed: 'فشل الحفظ', retry: 'إعادة المحاولة',
      back: 'رجوع', save: 'حفظ', on: 'مفعّل', off: 'متوقف',
      rootIntro: 'اختر قسماً أو ابحث في الأعلى للانتقال مباشرة إلى أي إعداد.'
    },
    fr: {
      settings: 'Paramètres', subtitle: 'Gérez votre compte, votre confidentialité et votre expérience',
      searchPh: 'Rechercher un paramètre...', noResults: 'Aucun paramètre correspondant trouvé.',
      crystalMode: 'Mode Cristal', crystalActive: 'Expérience Verre Active', crystalOff: 'Mode Standard',
      previewFx: 'Aperçu des effets', quickAccess: 'Accès rapide',
      notifs: 'Notifications', msgs: 'Messages', friends: 'Amis', myProfile: 'Mon profil',
      online: 'En ligne', resetAll: 'Réinitialiser', resetCat: 'Réinitialiser la catégorie',
      confirmResetAll: 'Restaurer tous les paramètres par défaut ? Votre compte, vos publications et vos messages ne seront pas supprimés.',
      confirmResetCat: 'Réinitialiser cette catégorie par défaut ?',
      saving: 'Enregistrement…', saved: 'Enregistré ✓', saveFailed: 'Échec de l’enregistrement', retry: 'Réessayer',
      back: 'Retour', save: 'Enregistrer', on: 'Activé', off: 'Désactivé',
      rootIntro: 'Choisissez une catégorie ou recherchez ci-dessus pour accéder directement à un paramètre.'
    }
  };
  const T = k => {
    const l = lang();
    return (I18N[l] && I18N[l][k]) || I18N.en[k] || k;
  };
  const L3 = (en, ar, fr) => {
    const l = lang();
    if (l === 'ar') return ar || en;
    if (l === 'fr') return fr || en;
    return en;
  };

  /* 12 Categories Metadata */
  const CATEGORIES = [
    { id: 'general', icon: 'settings', en: 'General Settings', ar: 'الإعدادات العامة', fr: 'Paramètres généraux', desc_en: 'App preferences, startup & performance', desc_ar: 'تفضيلات التطبيق والبدء والأداء', desc_fr: 'Préférences, démarrage et performance' },
    { id: 'account_security', icon: 'security', en: 'Account & Security', ar: 'الحساب والأمان', fr: 'Compte et sécurité', desc_en: 'Profile, password, sessions & verification', desc_ar: 'الملف الشخصي، كلمة السر، الجلسات والتوثيق', desc_fr: 'Profil, mot de passe, sessions et vérification' },
    { id: 'privacy', icon: 'privacy', en: 'Privacy & Blocking', ar: 'الخصوصية والحظر', fr: 'Confidentialité et blocage', desc_en: 'Visibility, activity status & blocked users', desc_ar: 'الظهور، حالة النشاط والحسابات المحظورة', desc_fr: 'Visibilité, statut et comptes bloqués' },
    { id: 'interactions', icon: 'likes', en: 'Interactions & Activity', ar: 'التفاعلات والنشاط', fr: 'Interactions et activité', desc_en: 'Reactions, comments, mentions & keywords', desc_ar: 'التفاعلات، التعليقات، الإشارات والكلمات المخفية', desc_fr: 'Réactions, commentaires, mentions et mots' },
    { id: 'chats_friends', icon: 'messages', en: 'Chats & Friends', ar: 'المحادثات والأصدقاء', fr: 'Discussions et amis', desc_en: 'Messaging, read receipts, calls & friends', desc_ar: 'الرسائل، مؤشرات القراءة، المكالمات والأصدقاء', desc_fr: 'Messagerie, confirmations, appels et amis' },
    { id: 'posts_stories', icon: 'create', en: 'Posts & Stories', ar: 'المنشورات والقصص', fr: 'Publications et stories', desc_en: 'Audience, media quality, replies & tags', desc_ar: 'الجمهور، جودة الوسائط، الردود والإشارات', desc_fr: 'Audience, qualité média, réponses et tags' },
    { id: 'appearance', icon: 'games', en: 'Appearance & Customization', ar: 'المظهر والتخصيص', fr: 'Apparence et personnalisation', desc_en: 'Themes, Crystal Mode, wallpapers & colors', desc_ar: 'السمات، الوضع الكريستالي، الخلفيات والألوان', desc_fr: 'Thèmes, Mode Cristal, fonds et couleurs' },
    { id: 'language_accessibility', icon: 'search', en: 'Language & Accessibility', ar: 'اللغة وإمكانية الوصول', fr: 'Langue et accessibilité', desc_en: 'Languages, RTL/LTR, font size & motion', desc_ar: 'اللغات، اتجاه الواجهة، حجم الخط والحركة', desc_fr: 'Langues, RTL/LTR, taille du texte et mouvement' },
    { id: 'notifications_sound', icon: 'notifications', en: 'Notifications & Sound', ar: 'الإشعارات والأصوات', fr: 'Notifications et sons', desc_en: 'Alerts, Quiet Hours & Crystal Sound Pack', desc_ar: 'التنبيهات، ساعات الهدوء وحزمة أصوات كريستال', desc_fr: 'Alertes, heures calmes et pack sonore Cristal' },
    { id: 'archive_data', icon: 'archive', en: 'Archive & Data', ar: 'الأرشيف والبيانات', fr: 'Archives et données', desc_en: 'Archived posts, export data & storage', desc_ar: 'الأرشيف، تصدير البيانات وإدارة التخزين', desc_fr: 'Archives, exportation des données et stockage' },
    { id: 'support_info', icon: 'verification', en: 'Support & Information', ar: 'الدعم والمعلومات', fr: 'Support et informations', desc_en: 'Help center, report bugs, privacy & terms', desc_ar: 'مركز المساعدة، الإبلاغ عن مشكلة والشروط', desc_fr: 'Aide, signaler un bug, confidentialité' },
    { id: 'admin', icon: 'admin', en: 'Admin Tools', ar: 'أدوات المشرف', fr: 'Outils d’administration', desc_en: 'Reports, verifications & moderation', desc_ar: 'البلاغات، طلبات التوثيق والإدارة', desc_fr: 'Signalements, vérifications et modération', adminOnly: true }
  ];

  /* Searchable Settings Index (EN + AR + FR -> exact category, subpage, and control key) */
  const SEARCH_ITEMS = [
    { key: 'default_page', cat: 'general', en: 'Default startup page', ar: 'صفحة البداية الافتراضية', fr: 'Page de démarrage' },
    { key: 'feed_density', cat: 'general', en: 'Feed layout density', ar: 'كثافة عرض المنشورات', fr: 'Densité du fil' },
    { key: 'perf_mode', cat: 'general', en: 'Performance & lazy media', ar: 'الأداء وتحميل الوسائط', fr: 'Performance et chargement' },
    { key: 'data_saver', cat: 'general', en: 'Data saver mode', ar: 'توفير البيانات', fr: 'Économiseur de données' },
    { key: 'personal_info', cat: 'account_security', sub: 'personal', en: 'Personal account information', ar: 'المعلومات الشخصية والحساب', fr: 'Informations personnelles' },
    { key: 'change_password', cat: 'account_security', sub: 'password', en: 'Change password', ar: 'تغيير كلمة المرور', fr: 'Changer le mot de passe' },
    { key: 'verification_100', cat: 'account_security', sub: 'verification', en: 'Account verification (100 invitations)', ar: 'توثيق الحساب (100 دعوة)', fr: 'Vérification du compte' },
    { key: 'active_sessions', cat: 'account_security', sub: 'sessions', en: 'Active sessions & connected devices', ar: 'الجلسات النشطة والأجهزة المتصلة', fr: 'Sessions actives et appareils' },
    { key: 'login_alerts', cat: 'account_security', en: 'Login alerts', ar: 'تنبيهات تسجيل الدخول', fr: 'Alertes de connexion' },
    { key: 'saved_accounts', cat: 'account_security', en: 'Saved accounts & account switching', ar: 'الحسابات المحفوظة وتبديل الحساب', fr: 'Comptes enregistrés et changement' },
    { key: 'deactivate_delete', cat: 'account_security', sub: 'danger', en: 'Deactivate or delete account', ar: 'تعطيل أو حذف الحساب نهائياً', fr: 'Désactiver ou supprimer le compte' },
    { key: 'account_locked', cat: 'privacy', en: 'Lock profile', ar: 'قفل الملف الشخصي', fr: 'Verrouiller le profil' },
    { key: 'show_activity', cat: 'privacy', en: 'Activity status & last seen', ar: 'حالة النشاط وآخر ظهور', fr: 'Statut d’activité et dernière vue' },
    { key: 'hide_visitors', cat: 'privacy', en: 'Profile visit privacy', ar: 'خصوصية زوار الملف الشخصي', fr: 'Confidentialité des visites' },
    { key: 'msg_privacy', cat: 'privacy', en: 'Message & friend request privacy', ar: 'خصوصية الرسائل وطلبات الصداقة', fr: 'Confidentialité messages et amis' },
    { key: 'anon_stats', cat: 'privacy', en: 'Anonymous share & save statistics', ar: 'إخفاء هوية المشاركات والحفظ', fr: 'Statistiques anonymes de partage' },
    { key: 'blocked_users', cat: 'privacy', en: 'Blocked & restricted accounts', ar: 'الحسابات المحظورة والمقيدة', fr: 'Comptes bloqués et restreints' },
    { key: 'reactions_pref', cat: 'interactions', en: 'Likes & reactions preferences', ar: 'تفضيلات الإعجابات والتفاعلات', fr: 'Préférences des réactions' },
    { key: 'hidden_words', cat: 'interactions', en: 'Hidden words & blocked keywords', ar: 'الكلمات المخفية والمحظورة', fr: 'Mots masqués et filtrés' },
    { key: 'activity_history', cat: 'interactions', en: 'Personal activity history', ar: 'سجل النشاط الشخصي', fr: 'Historique d’activité' },
    { key: 'read_receipts', cat: 'chats_friends', en: 'Read receipts', ar: 'مؤشرات قراءة الرسائل', fr: 'Confirmations de lecture' },
    { key: 'voice_autoplay', cat: 'chats_friends', en: 'Voice messages & calling preferences', ar: 'الرسائل الصوتية والمكالمات', fr: 'Messages vocaux et appels' },
    { key: 'friend_suggestions', cat: 'chats_friends', en: 'Friend suggestions & close friends', ar: 'اقتراحات الأصدقاء والأصدقاء المقربون', fr: 'Suggestions et amis proches' },
    { key: 'post_audience', cat: 'posts_stories', en: 'Default post audience & story visibility', ar: 'جمهور المنشورات وظهور القصص', fr: 'Audience des publications et stories' },
    { key: 'media_quality', cat: 'posts_stories', en: 'Image & video quality / autoplay', ar: 'جودة الصور والفيديو والتشغيل التلقائي', fr: 'Qualité média et lecture auto' },
    { key: 'crystal_mode_set', cat: 'appearance', en: 'Crystal Mode & glass effects', ar: 'الوضع الكريستالي وتأثيرات الزجاج', fr: 'Mode Cristal et effets de verre' },
    { key: 'theme_mode', cat: 'appearance', en: 'Light & Dark mode / accent colors', ar: 'الوضع الفاتح والداكن والألوان', fr: 'Mode clair/sombre et couleurs' },
    { key: 'wallpapers', cat: 'appearance', en: 'Static & animated wallpapers', ar: 'الخلفيات الثابتة والمتحركة', fr: 'Fonds d’écran statiques et animés' },
    { key: 'crystal_intensity', cat: 'appearance', en: 'Animation intensity', ar: 'شدة التأثيرات والحركة', fr: 'Intensité des animations' },
    { key: 'lang_pick', cat: 'language_accessibility', en: 'App language & RTL/LTR', ar: 'لغة التطبيق واتجاه العرض', fr: 'Langue et direction RTL/LTR' },
    { key: 'font_scale', cat: 'language_accessibility', en: 'Font size & readability', ar: 'حجم الخط وسهولة القراءة', fr: 'Taille de police et lisibilité' },
    { key: 'reduced_motion', cat: 'language_accessibility', en: 'Reduced motion', ar: 'تقليل الحركة', fr: 'Réduire les animations' },
    { key: 'notif_master', cat: 'notifications_sound', en: 'Notification categories (likes, comments, calls)', ar: 'فئات الإشعارات (إعجاب، تعليق، مكالمات)', fr: 'Catégories de notifications' },
    { key: 'quiet_hours', cat: 'notifications_sound', en: 'Quiet Hours & Do Not Disturb', ar: 'ساعات الهدوء وعدم الإزعاج', fr: 'Heures calmes / Ne pas déranger' },
    { key: 'sound_pack', cat: 'notifications_sound', en: 'Crystal Sound Pack & AUTO mode', ar: 'حزمة أصوات كريستال والوضع التلقائي', fr: 'Pack sonore Cristal et mode AUTO' },
    { key: 'archive_posts', cat: 'archive_data', en: 'Archived posts & stories', ar: 'المنشورات والقصص المؤرشفة', fr: 'Publications et stories archivées' },
    { key: 'export_data', cat: 'archive_data', en: 'Download account data (export)', ar: 'تنزيل بيانات الحساب', fr: 'Télécharger mes données' },
    { key: 'help_support', cat: 'support_info', en: 'Help center, FAQ & report a problem', ar: 'مركز المساعدة، الأسئلة الشائعة والإبلاغ', fr: 'Centre d’aide et signalement' }
  ];

  const DEFAULTS = {
    default_page: 'home', feed_density: 'comfortable', perf_mode: true, data_saver: false, confirm_sensitive: true,
    login_alerts: true, hide_visitors: false, last_seen_vis: 'everyone', msg_privacy: 'everyone',
    friend_req_perm: 'everyone', mention_perm: 'everyone', anon_stats: true,
    reactions_pref: true, comments_pref: true, mention_auto: true, hidden_words: '',
    read_receipts: true, voice_autoplay: true, chat_notifs: true, calls_enabled: true, friend_suggestions: true,
    post_audience: 'public', story_vis: 'friends', story_replies: true, story_sharing: true,
    media_download: true, media_quality: 'high', autoplay_media: true,
    font_scale: '1', high_contrast: false, reduced_motion: false,
    notif_likes: true, notif_comments: true, notif_messages: true, notif_friends: true,
    notif_followers: true, notif_mentions: true, notif_calls: true, notif_system: true,
    vibration: true, quiet_hours_enabled: false, quiet_start: '23:00', quiet_end: '07:00'
  };

  function getSet(k, fallback) {
    if (k in userSettings) return userSettings[k];
    if (k in DEFAULTS) return DEFAULTS[k];
    return fallback;
  }

  function applyRuntimePrefs() {
    const scale = parseFloat(getSet('font_scale', '1')) || 1;
    document.documentElement.style.fontSize = Math.round(scale * 16) + 'px';
    const rm = !!getSet('reduced_motion', false);
    if (window.VYBORA_CRYSTAL?.setReducedMotion) window.VYBORA_CRYSTAL.setReducedMotion(rm);
    document.documentElement.classList.toggle('vy-high-contrast', !!getSet('high_contrast', false));
    try {
      localStorage.setItem('vy_quiet_hours_enabled', getSet('quiet_hours_enabled', false) ? '1' : '0');
      localStorage.setItem('vy_quiet_start', getSet('quiet_start', '23:00'));
      localStorage.setItem('vy_quiet_end', getSet('quiet_end', '07:00'));
    } catch {}
  }

  function loadLocalSettings() {
    try {
      const raw = JSON.parse(localStorage.getItem(storeKey()) || '{}');
      userSettings = { ...DEFAULTS, ...(raw && typeof raw === 'object' ? raw : {}) };
    } catch { userSettings = { ...DEFAULTS }; }
    applyRuntimePrefs();
  }

  async function syncFromSupabase() {
    if (!BR?.state?.session?.access_token) return;
    try {
      const remote = await BR.api('/rest/v1/rpc/vybora_get_my_settings', { method: 'POST', body: '{}' });
      if (remote && typeof remote === 'object' && !Array.isArray(remote)) {
        userSettings = { ...DEFAULTS, ...userSettings, ...remote };
        try { localStorage.setItem(storeKey(), JSON.stringify(userSettings)); } catch {}
        applyRuntimePrefs();
      }
    } catch {}
  }

  function updateSaveStatus(st) {
    saveState = st;
    const pill = $('vySdSaveStatus');
    if (!pill) return;
    if (st === 'idle') { pill.style.display = 'none'; return; }
    pill.style.display = 'inline-flex';
    if (st === 'saving') pill.innerHTML = `<span>⏳ ${esc(T('saving'))}</span>`;
    else if (st === 'saved') pill.innerHTML = `<span style="color:#10b981">${esc(T('saved'))}</span>`;
    else if (st === 'error') pill.innerHTML = `<span style="color:#f87171">${esc(T('saveFailed'))}</span> <button type="button" id="vySdRetrySave" class="btn secondary" style="padding:3px 9px;font-size:11px;min-height:24px">${esc(T('retry'))}</button>`;
    if ($('vySdRetrySave')) $('vySdRetrySave').onclick = () => persistSettingsNow();
  }

  async function persistSettingsNow() {
    try { localStorage.setItem(storeKey(), JSON.stringify(userSettings)); } catch {}
    applyRuntimePrefs();
    if (!BR?.state?.session?.access_token) { updateSaveStatus('saved'); return; }
    updateSaveStatus('saving');
    try {
      await BR.api('/rest/v1/rpc/vybora_save_my_settings', {
        method: 'POST',
        body: JSON.stringify({ p_settings: userSettings })
      });
      if (window.VYBORA_SOCIAL?.syncPrefs) await window.VYBORA_SOCIAL.syncPrefs(true);
      updateSaveStatus('saved');
      setTimeout(() => { if (saveState === 'saved') updateSaveStatus('idle'); }, 2000);
    } catch (err) {
      updateSaveStatus('error');
      BR.toast?.(err?.message || T('saveFailed'));
    }
  }

  function setSetting(k, val) {
    userSettings[k] = val;
    try { localStorage.setItem(storeKey(), JSON.stringify(userSettings)); } catch {}
    applyRuntimePrefs();
    clearTimeout(saveTimer);
    updateSaveStatus('saving');
    saveTimer = setTimeout(persistSettingsNow, 380);
  }

  function injectStyles() {
    if ($('vySettingsDashStyles')) return;
    const st = document.createElement('style');
    st.id = 'vySettingsDashStyles';
    st.textContent = `
      .vy-sd-wrap{display:grid;grid-template-columns:275px minmax(0,1fr);gap:18px;align-items:start}
      .vy-sd-sidebar{position:sticky;top:84px;background:linear-gradient(160deg,rgba(24,20,44,.94),rgba(13,11,26,.96));color:#f4f3ff;border:1px solid rgba(167,139,250,.28);border-radius:20px;padding:16px;box-shadow:0 16px 40px rgba(0,0,0,.35)}
      .vy-sd-main{min-width:0;display:grid;gap:14px}
      .vy-sd-hero{background:linear-gradient(135deg,rgba(44,30,88,.92),rgba(17,15,32,.96));color:#fff;border:1px solid rgba(167,139,250,.32);border-radius:20px;padding:18px 20px;display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;box-shadow:0 12px 32px rgba(20,14,48,.3)}
      .vy-sd-hero-left{display:flex;align-items:center;gap:13px}
      .vy-sd-hero-ico{width:44px;height:44px;border-radius:14px;display:grid;place-items:center;background:linear-gradient(145deg,rgba(139,92,246,.4),rgba(59,130,246,.3));border:1px solid rgba(255,255,255,.25)}
      .vy-sd-search{position:relative;display:flex;align-items:center;background:var(--surface,#fff);border:1px solid rgba(139,92,246,.32);border-radius:14px;padding:0 12px;height:44px;box-shadow:0 4px 16px rgba(0,0,0,.08)}
      .vy-sd-search input{flex:1;min-width:0;border:0;outline:0;background:transparent;color:inherit;font-size:14px;padding:0 8px}
      .vy-sd-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
      .vy-sd-cat{display:flex;align-items:center;gap:12px;padding:14px;border-radius:16px;border:1px solid rgba(139,92,246,.24);background:linear-gradient(150deg,rgba(32,26,58,.9),rgba(17,15,30,.94));color:#f5f4ff;text-align:start;cursor:pointer;transition:transform .15s ease,border-color .15s ease,box-shadow .15s ease}
      .vy-sd-cat:hover{transform:translateY(-2px);border-color:rgba(167,139,250,.65);box-shadow:0 10px 24px rgba(109,40,217,.25)}
      .vy-sd-cat-ico{width:40px;height:40px;border-radius:12px;flex:0 0 40px;display:grid;place-items:center;background:linear-gradient(145deg,rgba(124,58,237,.35),rgba(56,189,248,.22));border:1px solid rgba(255,255,255,.22)}
      .vy-sd-cat-txt{flex:1;min-width:0}
      .vy-sd-cat-txt b{display:block;font-size:14px;margin-bottom:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .vy-sd-cat-txt small{display:block;font-size:11.5px;color:#b8b4d8;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .vy-sd-side-item{width:100%;display:flex;align-items:center;gap:10px;padding:9px 11px;border-radius:12px;background:transparent;color:#dedaf8;border:0;text-align:start;cursor:pointer;font-size:13px;margin-bottom:3px}
      .vy-sd-side-item:hover,.vy-sd-side-item.active{background:linear-gradient(135deg,rgba(139,92,246,.32),rgba(59,130,246,.2));color:#fff}
      .vy-sd-crystal-box{margin:12px 0;padding:11px;border-radius:14px;border:1px solid rgba(167,139,250,.35);background:linear-gradient(145deg,rgba(88,28,135,.32),rgba(30,58,138,.26))}
      .vy-sd-panel{background:var(--surface);border:1px solid var(--line);border-radius:18px;padding:18px;box-shadow:var(--shadow)}
      .vy-sd-row{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:11px 0;border-bottom:1px solid var(--line)}
      .vy-sd-row:last-child{border-bottom:0}
      .vy-sd-highlight{outline:2px solid var(--accent,#8b5cf6);background:rgba(139,92,246,.12);border-radius:12px;padding-inline:8px;transition:background .3s ease}
      .vy-sd-status{display:none;align-items:center;gap:6px;padding:5px 11px;border-radius:999px;font-size:12px;font-weight:700;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.18)}
      .vy-sd-snd-row{display:grid;grid-template-columns:1fr auto auto 90px;align-items:center;gap:8px;padding:9px 0;border-bottom:1px solid var(--line)}
      .vy-sd-snd-row:last-child{border-bottom:0}
      .vy-sd-footer{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:14px 16px;border-radius:16px;background:linear-gradient(145deg,rgba(28,22,52,.92),rgba(14,12,26,.95));color:#fff;border:1px solid rgba(167,139,250,.28)}
      html.vy-high-contrast{--text:#ffffff;--muted:#d4d4e8}
      @media (max-width: 1080px){.vy-sd-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
      @media (max-width: 900px){.vy-sd-wrap{grid-template-columns:1fr}.vy-sd-sidebar{display:none}}
      @media (max-width: 580px){.vy-sd-grid{grid-template-columns:1fr}.vy-sd-snd-row{grid-template-columns:1fr auto}.vy-sd-snd-row input[type=range]{grid-column:1 / -1;width:100%}}
    `;
    document.head.appendChild(st);
  }

  function catTitle(c) { return c ? (c[lang()] || c.en) : T('settings'); }
  function catDesc(c) { return c ? (c['desc_' + lang()] || c.desc_en || '') : ''; }

  function openCategory(catId, sub = null, hlKey = null) {
    if (activeCat !== catId || activeSub !== sub) {
      navHistory.push({ cat: activeCat, sub: activeSub });
    }
    activeCat = catId || 'root';
    activeSub = sub || null;
    highlightKey = hlKey || null;
    searchQuery = '';
    const page = $('settingsPage');
    if (page) page.dataset.subpage = activeCat === 'root' ? 'root' : (activeSub ? `${activeCat}/${activeSub}` : activeCat);
    renderDashboard();
    if (highlightKey) {
      setTimeout(() => {
        const el = document.querySelector(`[data-sd-key="${highlightKey}"]`);
        if (el) {
          el.classList.add('vy-sd-highlight');
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          setTimeout(() => el.classList.remove('vy-sd-highlight'), 2400);
        }
      }, 60);
    }
  }

  function goBack() {
    if (activeSub) {
      activeSub = null;
      renderDashboard();
      return true;
    }
    if (activeCat !== 'root') {
      const prev = navHistory.pop();
      activeCat = prev ? prev.cat : 'root';
      activeSub = prev ? prev.sub : null;
      const page = $('settingsPage');
      if (page) page.dataset.subpage = activeCat;
      renderDashboard();
      return true;
    }
    return false;
  }

  function renderToggleRow(key, label, checked, onChange) {
    return `<label class="vy-toggle-row" data-sd-key="${esc(key)}"><span>${esc(label)}</span><input type="checkbox" data-sd-toggle="${esc(key)}" ${checked ? 'checked' : ''}><i></i></label>`;
  }

  function bindCommonControls(scope) {
    scope.querySelectorAll('[data-sd-toggle]').forEach(inp => {
      inp.onchange = async () => {
        const k = inp.dataset.sdToggle;
        const prev = !inp.checked;
        if (k.startsWith('vy_')) {
          inp.disabled = true;
          updateSaveStatus('saving');
          try { localStorage.setItem(k, inp.checked ? '1' : '0'); } catch {}
          try {
            if (window.VYBORA_SOCIAL?.syncPrefs) await window.VYBORA_SOCIAL.syncPrefs(true);
            updateSaveStatus('saved');
            window.VYBORA_SOUNDS?.play?.(inp.checked ? 'toggle_on' : 'toggle_off');
            setTimeout(() => { if (saveState === 'saved') updateSaveStatus('idle'); }, 2000);
          } catch (err) {
            inp.checked = prev;
            try { localStorage.setItem(k, prev ? '1' : '0'); } catch {}
            updateSaveStatus('error');
            BR.toast?.(err?.message || T('saveFailed'));
          } finally {
            inp.disabled = false;
          }
        } else {
          setSetting(k, inp.checked);
          window.VYBORA_SOUNDS?.play?.(inp.checked ? 'toggle_on' : 'toggle_off');
        }
      };
    });
    scope.querySelectorAll('[data-sd-select]').forEach(sel => {
      sel.onchange = () => setSetting(sel.dataset.sdSelect, sel.value);
    });
  }

  function renderCategoryBody(catId, body) {
    const SOC = window.VYBORA_SOCIAL || {};
    const p = BR?.state?.profile || {};
    const u = BR?.state?.user || {};

    if (catId === 'general') {
      body.innerHTML = `<div class="vy-sd-panel">
        <div class="vy-sd-row" data-sd-key="default_page">
          <span>${esc(L3('Default startup page', 'صفحة البداية الافتراضية', 'Page de démarrage'))}</span>
          <select data-sd-select="default_page" style="max-width:170px">
            <option value="home" ${getSet('default_page') === 'home' ? 'selected' : ''}>${esc(L3('Home Feed', 'الرئيسية', 'Accueil'))}</option>
            <option value="messages" ${getSet('default_page') === 'messages' ? 'selected' : ''}>${esc(T('msgs'))}</option>
            <option value="notifications" ${getSet('default_page') === 'notifications' ? 'selected' : ''}>${esc(T('notifs'))}</option>
            <option value="profile" ${getSet('default_page') === 'profile' ? 'selected' : ''}>${esc(T('myProfile'))}</option>
          </select>
        </div>
        <div class="vy-sd-row" data-sd-key="feed_density">
          <span>${esc(L3('Feed layout density', 'كثافة عرض المنشورات', 'Densité du fil'))}</span>
          <select data-sd-select="feed_density" style="max-width:170px">
            <option value="comfortable" ${getSet('feed_density') === 'comfortable' ? 'selected' : ''}>${esc(L3('Comfortable', 'مريح', 'Confortable'))}</option>
            <option value="compact" ${getSet('feed_density') === 'compact' ? 'selected' : ''}>${esc(L3('Compact', 'مضغوط', 'Compact'))}</option>
          </select>
        </div>
        ${renderToggleRow('perf_mode', L3('Performance optimization & lazy media', 'تحسين الأداء وتحميل الوسائط عند الحاجة', 'Optimisation des performances'), !!getSet('perf_mode', true))}
        ${renderToggleRow('data_saver', L3('Data saver mode', 'وضع توفير البيانات', 'Économiseur de données'), !!getSet('data_saver', false))}
        ${renderToggleRow('confirm_sensitive', L3('Confirm before sensitive actions', 'تأكيد قبل الإجراءات الحساسة', 'Confirmation avant actions sensibles'), !!getSet('confirm_sensitive', true))}
      </div>`;
      bindCommonControls(body);
      return;
    }

    if (catId === 'account_security') {
      if (activeSub === 'personal') {
        body.innerHTML = `<div class="vy-sd-panel" data-sd-key="personal_info">
          <div class="field"><label>${esc(L3('Full name (30-day lock)', 'الاسم الكامل (قفل 30 يوماً)', 'Nom complet'))}</label><input id="vyPrivName" value="${esc(p.full_name || '')}"></div>
          <div class="field"><label>${esc(L3('Email', 'البريد الإلكتروني', 'E-mail'))}</label><input id="vyPrivEmail" type="email" value="${esc(u.email || '')}"></div>
          <div class="field"><label>${esc(L3('Phone', 'الهاتف', 'Téléphone'))}</label><input id="vyPrivPhone" value="${esc(u.phone || '')}"></div>
          <button type="button" class="btn" id="vyPrivSave">${esc(T('save'))}</button>
        </div>`;
        if (SOC.savePersonal) $('vyPrivSave').onclick = SOC.savePersonal;
        return;
      }
      if (activeSub === 'password') {
        const SVG_SLASH = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m3 3 18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.9 5.2A11 11 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-4 4.8M6.2 6.2C3.5 8 2 12 2 12s3.5 7 10 7a10 10 0 0 0 3-.5"/></svg>';
        const SVG_OPEN = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';
        body.innerHTML = `<div class="vy-sd-panel" data-sd-key="change_password">
          <div class="field"><div class="password-wrap"><input id="vyPrivCur" type="password" autocomplete="new-password" placeholder="${esc(L3('Current password', 'كلمة السر الحالية', 'Mot de passe actuel'))}"><button type="button" class="eye vy-sd-eye" data-for="vyPrivCur" aria-label="Show password">${SVG_SLASH}</button></div></div>
          <div class="field"><div class="password-wrap"><input id="vyPrivNew" type="password" autocomplete="new-password" placeholder="${esc(L3('New password (8+ chars, upper, lower, number, symbol)', 'كلمة السر الجديدة (8+ أحرف مع رقم ورمز)', 'Nouveau mot de passe'))}"><button type="button" class="eye vy-sd-eye" data-for="vyPrivNew" aria-label="Show password">${SVG_SLASH}</button></div></div>
          <div class="field"><div class="password-wrap"><input id="vyPrivConfirm" type="password" autocomplete="new-password" placeholder="${esc(L3('Confirm new password', 'تأكيد كلمة السر', 'Confirmer'))}"><button type="button" class="eye vy-sd-eye" data-for="vyPrivConfirm" aria-label="Show password">${SVG_SLASH}</button></div></div>
          <button type="button" class="btn" id="vyPrivPass">${esc(L3('Update password', 'تحديث كلمة السر', 'Mettre à jour'))}</button>
          <div style="margin-top:10px;text-align:center"><button type="button" id="vySdForgot" class="tool" style="display:inline-flex;margin:0 auto;color:var(--accent,#8b5cf6)">${esc(L3('Forgot password?', 'نسيت كلمة المرور؟', 'Mot de passe oublié ?'))}</button></div>
        </div>`;
        body.querySelectorAll('.vy-sd-eye').forEach(b => {
          b.onclick = () => {
            const inp = $(b.dataset.for); if (!inp) return;
            const show = inp.type === 'password';
            inp.type = show ? 'text' : 'password';
            b.innerHTML = show ? SVG_OPEN : SVG_SLASH;
          };
        });
        if (SOC.changePassword) $('vyPrivPass').onclick = SOC.changePassword;
        $('vySdForgot').onclick = () => window.VYBORA_AUTH_RECOVERY?.open?.(p.base_email || u.email || '');
        return;
      }
      if (activeSub === 'verification') {
        body.innerHTML = `<div class="vy-sd-panel" id="vySdVerifHost" data-sd-key="verification_100"></div>`;
        if (SOC.renderVerificationSection) SOC.renderVerificationSection($('vySdVerifHost'));
        return;
      }
      if (activeSub === 'sessions') {
        body.innerHTML = `<div class="vy-sd-panel" data-sd-key="active_sessions">
          <h4>${esc(L3('Current device session', 'جلسة الجهاز الحالي', 'Session actuelle'))}</h4>
          <p class="small muted">${esc(navigator.userAgent.slice(0, 110))}</p>
          <div id="vySdSessList" class="small muted" style="margin:10px 0">${esc(L3('Loading sessions…', 'جارٍ تحميل الجلسات…', 'Chargement…'))}</div>
          <button type="button" class="btn secondary" id="vySdLogoutOthers">${esc(L3('Log out from other devices', 'تسجيل الخروج من الأجهزة الأخرى', 'Déconnecter les autres appareils'))}</button>
        </div>`;
        (async () => {
          try {
            const rows = await BR.api(`/rest/v1/vy_user_sessions?user_id=eq.${encodeURIComponent(uid())}&order=last_active_at.desc`);
            $('vySdSessList').innerHTML = (rows && rows.length)
              ? rows.map(r => `<div class="vy-sd-row"><span>${esc(r.device_label || r.device_id)}</span><small>${esc(new Date(r.last_active_at).toLocaleString())}</small></div>`).join('')
              : esc(L3('Only this active browser session.', 'هذه الجلسة فقط نشطة حالياً.', 'Uniquement cette session.'));
          } catch {
            $('vySdSessList').textContent = L3('Current session is active.', 'الجلسة الحالية نشطة.', 'Session active.');
          }
        })();
        $('vySdLogoutOthers').onclick = async () => {
          try {
            await fetch(BR.supabaseUrl + '/auth/v1/logout?scope=others', {
              method: 'POST', headers: { apikey: BR.supabaseKey, Authorization: 'Bearer ' + BR.state.session.access_token }
            });
            toast(L3('Logged out other devices.', 'تم تسجيل الخروج من الأجهزة الأخرى.', 'Autres appareils déconnectés.'));
          } catch (e) { toast(e.message); }
        };
        return;
      }
      if (activeSub === 'danger') {
        const SVG_SLASH = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m3 3 18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.9 5.2A11 11 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-4 4.8M6.2 6.2C3.5 8 2 12 2 12s3.5 7 10 7a10 10 0 0 0 3-.5"/></svg>';
        const SVG_OPEN = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';
        body.innerHTML = `<div class="vy-sd-panel" data-sd-key="deactivate_delete">
          <div class="field"><select id="vyPrivReason"><option value="">—</option><option>Privacy</option><option>Notifications</option><option>Taking a break</option><option>Other</option></select></div>
          <div class="field"><div class="password-wrap"><input id="vyPrivAccPass" type="password" autocomplete="new-password" placeholder="${esc(L3('Enter current password', 'أدخل كلمة السر الحالية', 'Mot de passe actuel'))}"><button type="button" class="eye" id="vySdAccEye" aria-label="Show password">${SVG_SLASH}</button></div></div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button type="button" class="btn secondary" id="vyPrivDeactivate">${esc(L3('Deactivate account', 'تعطيل الحساب', 'Désactiver'))}</button>
            <button type="button" class="btn danger" id="vyPrivDelete">${esc(L3('Delete permanently', 'حذف الحساب نهائياً', 'Supprimer'))}</button>
          </div>
        </div>`;
        $('vySdAccEye').onclick = () => {
          const inp = $('vyPrivAccPass'); if (!inp) return;
          const show = inp.type === 'password';
          inp.type = show ? 'text' : 'password';
          $('vySdAccEye').innerHTML = show ? SVG_OPEN : SVG_SLASH;
        };
        if (SOC.secureAccountAction) {
          $('vyPrivDeactivate').onclick = () => SOC.secureAccountAction('deactivate');
          $('vyPrivDelete').onclick = () => SOC.secureAccountAction('delete');
        }
        return;
      }
      body.innerHTML = `<div class="vy-sd-panel">
        <button type="button" class="vy-settings-tile" data-sd-sub="personal" data-sd-key="personal_info"><span class="vy-settings-icon">${icon('profile')}</span><span class="vy-settings-tile-text"><b>${esc(L3('Personal Information', 'المعلومات الشخصية', 'Informations personnelles'))}</b></span><span class="vy-settings-arrow">›</span></button>
        <button type="button" class="vy-settings-tile" data-sd-sub="password" data-sd-key="change_password"><span class="vy-settings-icon">${icon('security')}</span><span class="vy-settings-tile-text"><b>${esc(L3('Change Password & Security', 'تغيير كلمة المرور والأمان', 'Mot de passe et sécurité'))}</b></span><span class="vy-settings-arrow">›</span></button>
        <button type="button" class="vy-settings-tile" data-sd-sub="verification" data-sd-key="verification_100"><span class="vy-settings-icon">${icon('verification')}</span><span class="vy-settings-tile-text"><b>${esc(L3('Account Verification (100 Invitations)', 'توثيق الحساب (100 دعوة)', 'Vérification du compte'))}</b></span><span class="vy-settings-arrow">›</span></button>
        <button type="button" class="vy-settings-tile" data-sd-sub="sessions" data-sd-key="active_sessions"><span class="vy-settings-icon">${icon('settings')}</span><span class="vy-settings-tile-text"><b>${esc(L3('Active Sessions & Connected Devices', 'الجلسات النشطة والأجهزة', 'Sessions actives'))}</b></span><span class="vy-settings-arrow">›</span></button>
        <button type="button" class="vy-settings-tile" id="vySdOpenSwitcher" data-sd-key="saved_accounts"><span class="vy-settings-icon">${icon('friends')}</span><span class="vy-settings-tile-text"><b>${esc(L3('Saved Accounts & Account Switching (up to 3)', 'الحسابات المحفوظة وتبديل الحساب', 'Comptes enregistrés'))}</b></span><span class="vy-settings-arrow">›</span></button>
        ${renderToggleRow('login_alerts', L3('Login alerts for new devices', 'تنبيهات تسجيل الدخول من أجهزة جديدة', 'Alertes de connexion'), !!getSet('login_alerts', true))}
        <button type="button" class="vy-settings-tile" data-sd-sub="danger" data-sd-key="deactivate_delete"><span class="vy-settings-icon">${icon('privacy')}</span><span class="vy-settings-tile-text"><b>${esc(L3('Deactivate or Delete Account', 'تعطيل أو حذف الحساب', 'Désactiver ou supprimer'))}</b></span><span class="vy-settings-arrow">›</span></button>
      </div>`;
      body.querySelectorAll('[data-sd-sub]').forEach(b => b.onclick = () => openCategory('account_security', b.dataset.sdSub));
      if ($('vySdOpenSwitcher')) $('vySdOpenSwitcher').onclick = () => window.VYBORA_AUTH_RECOVERY?.openSwitcher?.();
      bindCommonControls(body);
      return;
    }

    if (catId === 'privacy') {
      body.innerHTML = `<div class="vy-sd-panel">
        ${renderToggleRow('vy_account_locked', L3('Lock profile', 'قفل الملف الشخصي', 'Verrouiller le profil'), localStorage.getItem('vy_account_locked') === '1')}
        ${renderToggleRow('vy_show_activity', L3('Show activity status', 'إظهار حالة النشاط', 'Afficher le statut actif'), localStorage.getItem('vy_show_activity') !== '0')}
        ${renderToggleRow('hide_visitors', L3('Hide my profile visits', 'إخفاء زياراتي للملفات الشخصية', 'Masquer mes visites de profil'), !!getSet('hide_visitors', false))}
        ${renderToggleRow('anon_stats', L3('Keep share, copy-link & save counts strictly anonymous', 'إبقاء إحصائيات المشاركة والنسخ والحفظ مجهولة الهوية تماماً', 'Statistiques de partage strictement anonymes'), true)}
        <div class="vy-sd-row" data-sd-key="msg_privacy">
          <span>${esc(L3('Who can message me', 'من يمكنه مراسلتي', 'Qui peut m’envoyer un message'))}</span>
          <select data-sd-select="msg_privacy" style="max-width:160px">
            <option value="everyone" ${getSet('msg_privacy') === 'everyone' ? 'selected' : ''}>${esc(L3('Everyone', 'الجميع', 'Tout le monde'))}</option>
            <option value="friends" ${getSet('msg_privacy') === 'friends' ? 'selected' : ''}>${esc(T('friends'))}</option>
          </select>
        </div>
        <h4 style="margin:14px 0 8px" data-sd-key="blocked_users">${esc(L3('Blocked Accounts', 'الحسابات المحظورة', 'Comptes bloqués'))}</h4>
        <div id="vyPrivBlocked" class="small muted">${esc(L3('Loading…', 'جارٍ التحميل…', 'Chargement…'))}</div>
      </div>`;
      bindCommonControls(body);
      if (SOC.renderBlocked) SOC.renderBlocked();
      return;
    }

    if (catId === 'interactions') {
      body.innerHTML = `<div class="vy-sd-panel">
        ${renderToggleRow('reactions_pref', L3('Show animated Crystal Reactions', 'عرض التفاعلات الكريستالية المتحركة', 'Réactions Cristal animées'), !!getSet('reactions_pref', true))}
        ${renderToggleRow('comments_pref', L3('Allow comments on my posts', 'السماح بالتعليقات على منشوراتي', 'Autoriser les commentaires'), !!getSet('comments_pref', true))}
        ${renderToggleRow('mention_auto', L3('Allow @mentions from friends', 'السماح بالإشارات (@) من الأصدقاء', 'Autoriser les mentions'), !!getSet('mention_auto', true))}
        <div class="field" style="margin-top:12px" data-sd-key="hidden_words">
          <label>${esc(L3('Hidden words & blocked keywords (comma-separated)', 'الكلمات المخفية والمحظورة (مفصولة بفاصلة)', 'Mots masqués (séparés par virgule)'))}</label>
          <input id="vySdHiddenWords" value="${esc(getSet('hidden_words', ''))}" placeholder="spam, ...">
        </div>
        <h4 style="margin:14px 0 8px" data-sd-key="activity_history">${esc(L3('Recent Personal Activity', 'سجل النشاط الشخصي الأخير', 'Activité récente'))}</h4>
        <div id="vySdActHist" class="small muted">${esc(L3('Loading…', 'جارٍ التحميل…', 'Chargement…'))}</div>
      </div>`;
      bindCommonControls(body);
      $('vySdHiddenWords')?.addEventListener('change', e => setSetting('hidden_words', e.target.value));
      (async () => {
        try {
          const posts = await BR.api(`/rest/v1/posts?user_id=eq.${encodeURIComponent(uid())}&select=id,content,created_at&order=created_at.desc&limit=5`);
          $('vySdActHist').innerHTML = (posts && posts.length)
            ? posts.map(x => `<div class="vy-sd-row"><span>${esc((x.content || 'Media post').slice(0, 60))}</span><small>${esc(new Date(x.created_at).toLocaleDateString())}</small></div>`).join('')
            : esc(L3('No recent posts yet.', 'لا يوجد نشاط حديث بعد.', 'Aucune activité récente.'));
        } catch { $('vySdActHist').textContent = ''; }
      })();
      return;
    }

    if (catId === 'chats_friends') {
      body.innerHTML = `<div class="vy-sd-panel">
        ${renderToggleRow('read_receipts', L3('Send read receipts', 'إرسال مؤشرات قراءة الرسائل', 'Confirmations de lecture'), !!getSet('read_receipts', true))}
        ${renderToggleRow('voice_autoplay', L3('Auto-play voice messages', 'تشغيل الرسائل الصوتية تلقائياً', 'Lecture auto des messages vocaux'), !!getSet('voice_autoplay', true))}
        ${renderToggleRow('chat_notifs', L3('Chat notifications', 'إشعارات المحادثات', 'Notifications de discussion'), !!getSet('chat_notifs', true))}
        ${renderToggleRow('calls_enabled', L3('Allow voice & video calls', 'السماح بالمكالمات الصوتية والمرئية', 'Autoriser les appels'), !!getSet('calls_enabled', true))}
        ${renderToggleRow('friend_suggestions', L3('Show friend suggestions', 'عرض اقتراحات الأصدقاء', 'Suggestions d’amis'), !!getSet('friend_suggestions', true))}
        <div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap">
          <button type="button" class="btn secondary" id="vySdGoFriends">${esc(T('friends'))}</button>
          <button type="button" class="btn secondary" id="vySdGoChats">${esc(T('msgs'))}</button>
        </div>
      </div>`;
      bindCommonControls(body);
      $('vySdGoFriends').onclick = () => BR.navigate('friends');
      $('vySdGoChats').onclick = () => BR.navigate('messages');
      return;
    }

    if (catId === 'posts_stories') {
      body.innerHTML = `<div class="vy-sd-panel">
        <div class="vy-sd-row" data-sd-key="post_audience">
          <span>${esc(L3('Default post audience', 'الجمهور الافتراضي للمنشورات', 'Audience par défaut'))}</span>
          <select data-sd-select="post_audience" style="max-width:160px">
            <option value="public" ${getSet('post_audience') === 'public' ? 'selected' : ''}>${esc(L3('Public', 'عام', 'Public'))}</option>
            <option value="friends" ${getSet('post_audience') === 'friends' ? 'selected' : ''}>${esc(T('friends'))}</option>
            <option value="private" ${getSet('post_audience') === 'private' ? 'selected' : ''}>${esc(L3('Only me', 'أنا فقط', 'Moi uniquement'))}</option>
          </select>
        </div>
        ${renderToggleRow('story_replies', L3('Allow story replies', 'السماح بالرد على القصص', 'Réponses aux stories'), !!getSet('story_replies', true))}
        ${renderToggleRow('story_sharing', L3('Allow story sharing', 'السماح بمشاركة القصص', 'Partage des stories'), !!getSet('story_sharing', true))}
        ${renderToggleRow('media_download', L3('Allow media downloads', 'السماح بتنزيل الوسائط', 'Téléchargement des médias'), !!getSet('media_download', true))}
        <div class="vy-sd-row" data-sd-key="media_quality">
          <span>${esc(L3('Image & video upload quality', 'جودة الصور والفيديو', 'Qualité des médias'))}</span>
          <select data-sd-select="media_quality" style="max-width:160px">
            <option value="high" ${getSet('media_quality') === 'high' ? 'selected' : ''}>${esc(L3('High (HD)', 'عالية', 'Haute'))}</option>
            <option value="standard" ${getSet('media_quality') === 'standard' ? 'selected' : ''}>${esc(L3('Standard', 'متوسطة', 'Standard'))}</option>
          </select>
        </div>
        ${renderToggleRow('autoplay_media', L3('Automatic video playback', 'التشغيل التلقائي للفيديو', 'Lecture vidéo automatique'), !!getSet('autoplay_media', true))}
      </div>`;
      bindCommonControls(body);
      return;
    }

    if (catId === 'appearance') {
      const on = crystalOn();
      const intensity = localStorage.getItem('vy_crystal_intensity') || 'medium';
      const colors = ['#7257e8', '#1877f2', '#07966f', '#ed7b35', '#e64d91', '#13a7bd', '#bd4b39', '#273449'];
      body.innerHTML = `<div class="vy-sd-panel">
        <div class="vy-mode-grid" data-sd-key="crystal_mode_set">
          <button type="button" class="vy-mode-card ${!on ? 'active' : ''}" data-mode="normal"><span>${icon('home', 22)}</span><b>${esc(L3('Normal Mode', 'الوضع العادي', 'Mode Normal'))}</b></button>
          <button type="button" class="vy-mode-card ${on ? 'active' : ''}" data-mode="crystal"><span>${icon('verification', 22)}</span><b>${esc(T('crystalMode'))}</b></button>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin:10px 0">
          <button type="button" class="btn secondary" id="vySdPreviewFx">${esc(T('previewFx'))}</button>
          <button type="button" class="btn secondary" id="vySdWallpapers" data-sd-key="wallpapers">${esc(L3('Wallpapers (Static & Animated)', 'الخلفيات الثابتة والمتحركة', 'Fonds d’écran'))}</button>
        </div>
        <div class="vy-sd-row" data-sd-key="theme_mode">
          <span>${esc(L3('Theme mode', 'السمة', 'Thème'))}</span>
          <select id="vySetTheme" style="max-width:160px"><option value="light">${esc(L3('Light', 'فاتح', 'Clair'))}</option><option value="dark">${esc(L3('Dark', 'داكن', 'Sombre'))}</option><option value="system">${esc(L3('System', 'النظام', 'Système'))}</option></select>
        </div>
        <div class="vy-sd-row" data-sd-key="crystal_intensity">
          <span>${esc(L3('Crystal animation intensity', 'شدة تأثيرات الكريستال', 'Intensité des effets'))}</span>
          <select id="vySdIntensity" style="max-width:160px"><option value="low" ${intensity === 'low' ? 'selected' : ''}>Low</option><option value="medium" ${intensity === 'medium' ? 'selected' : ''}>Medium</option><option value="high" ${intensity === 'high' ? 'selected' : ''}>High</option></select>
        </div>
        <div style="margin-top:12px"><b>${esc(L3('Accent color', 'اللون الرئيسي', 'Couleur'))}</b>
          <div class="swatches" style="margin-top:8px">${colors.map(c => `<button type="button" class="swatch ${c === BR.state.accent ? 'active' : ''}" data-color="${c}" style="background:${c}"></button>`).join('')}</div>
          <input type="color" id="vySetColor" class="color-input" value="${esc(BR.state.accent)}" style="margin-top:8px">
        </div>
      </div>`;
      body.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => {
        const want = b.dataset.mode === 'crystal';
        window.VYBORA_CRYSTAL?.toggle(want);
        if (SOC.patchProfileResilient) SOC.patchProfileResilient({ crystal_mode: want }).catch(() => {});
        renderDashboard();
      });
      $('vySdPreviewFx').onclick = e => window.VYBORA_CRYSTAL?.previewEffects?.(e.currentTarget);
      $('vySdWallpapers').onclick = () => {
        if (window.VYBORA_WALLPAPERS?.openPicker) window.VYBORA_WALLPAPERS.openPicker();
        else toast(L3('Open any chat to customize animated wallpapers.', 'افتح أي محادثة لتخصيص الخلفيات.', 'Ouvrez une discussion pour les fonds.'));
      };
      $('vySetTheme').value = BR.state.theme;
      $('vySetTheme').onchange = e => { BR.themeApply(e.target.value); if (SOC.patchProfileResilient) SOC.patchProfileResilient({ theme_mode: e.target.value }).catch(() => {}); };
      $('vySdIntensity').onchange = e => window.VYBORA_CRYSTAL?.setIntensity?.(e.target.value);
      body.querySelectorAll('.swatch').forEach(b => b.onclick = () => {
        BR.colorApply(b.dataset.color); $('vySetColor').value = b.dataset.color;
        if (SOC.patchProfileResilient) SOC.patchProfileResilient({ accent_color: b.dataset.color }).catch(() => {});
        renderDashboard();
      });
      $('vySetColor').oninput = e => BR.colorApply(e.target.value);
      return;
    }

    if (catId === 'language_accessibility') {
      const langs = [['en', 'English'], ['ar', 'العربية'], ['fr', 'Français'], ['tr', 'Türkçe'], ['es', 'Español'], ['de', 'Deutsch'], ['it', 'Italiano'], ['pt', 'Português'], ['ru', 'Русский'], ['id', 'Bahasa Indonesia'], ['hi', 'हिन्दी'], ['ur', 'اردو'], ['zh', '中文'], ['ja', '日本語'], ['ko', '한국어']];
      body.innerHTML = `<div class="vy-sd-panel">
        <div class="vy-lang-grid" data-sd-key="lang_pick">${langs.map(([c, n]) => `<button type="button" class="vy-lang-btn ${c === BR.state.lang ? 'active' : ''}" data-lang="${c}"><span class="vy-lang-native">${esc(n)}</span><small>${esc(c.toUpperCase())}</small></button>`).join('')}</div>
        <div class="vy-sd-row" style="margin-top:12px" data-sd-key="font_scale">
          <span>${esc(L3('Font size & interface scaling', 'حجم الخط ومقياس الواجهة', 'Taille du texte'))}</span>
          <select data-sd-select="font_scale" style="max-width:160px">
            <option value="0.9" ${getSet('font_scale') === '0.9' ? 'selected' : ''}>Small</option>
            <option value="1" ${getSet('font_scale') === '1' ? 'selected' : ''}>Medium</option>
            <option value="1.12" ${getSet('font_scale') === '1.12' ? 'selected' : ''}>Large</option>
            <option value="1.22" ${getSet('font_scale') === '1.22' ? 'selected' : ''}>Extra Large</option>
          </select>
        </div>
        ${renderToggleRow('reduced_motion', L3('Reduced motion (accessibility)', 'تقليل الحركة والتأثيرات', 'Réduire les animations'), !!getSet('reduced_motion', false))}
        ${renderToggleRow('high_contrast', L3('High contrast readability', 'تباين عالٍ للقراءة', 'Contraste élevé'), !!getSet('high_contrast', false))}
      </div>`;
      body.querySelectorAll('[data-lang]').forEach(b => b.onclick = () => {
        localStorage.setItem('vybora_lang_manual', '1');
        BR.setLanguage?.(b.dataset.lang);
        if (SOC.patchProfileResilient) SOC.patchProfileResilient({ preferred_lang: b.dataset.lang }).catch(() => {});
        renderDashboard();
      });
      bindCommonControls(body);
      return;
    }

    if (catId === 'notifications_sound') {
      const SND = window.VYBORA_SOUNDS;
      const pack = SND ? SND.packMode() : 'auto';
      const vol = SND ? Math.round(SND.volume() * 100) : 60;
      const items = SND ? SND.CRYSTAL_PACK : [];
      body.innerHTML = `<div class="vy-sd-panel">
        <h4 style="margin-top:0" data-sd-key="notif_master">${esc(L3('Notification Categories', 'فئات الإشعارات', 'Catégories de notifications'))}</h4>
        ${renderToggleRow('vy_notifications_enabled', L3('Master notifications', 'الإشعارات الرئيسية', 'Notifications principales'), localStorage.getItem('vy_notifications_enabled') !== '0')}
        ${renderToggleRow('notif_likes', L3('Likes & reactions', 'الإعجابات والتفاعلات', 'Mentions J’aime'), !!getSet('notif_likes', true))}
        ${renderToggleRow('vy_comment_notifications_enabled', L3('Comments', 'التعليقات', 'Commentaires'), localStorage.getItem('vy_comment_notifications_enabled') !== '0')}
        ${renderToggleRow('notif_messages', L3('Messages', 'الرسائل', 'Messages'), !!getSet('notif_messages', true))}
        ${renderToggleRow('notif_friends', L3('Friend requests', 'طلبات الصداقة', 'Demandes d’amis'), !!getSet('notif_friends', true))}
        ${renderToggleRow('notif_followers', L3('New followers', 'المتابعون الجدد', 'Nouveaux abonnés'), !!getSet('notif_followers', true))}
        ${renderToggleRow('notif_mentions', L3('Mentions (@)', 'الإشارات (@)', 'Mentions'), !!getSet('notif_mentions', true))}
        ${renderToggleRow('notif_calls', L3('Calls', 'المكالمات', 'Appels'), !!getSet('notif_calls', true))}
        ${renderToggleRow('notif_system', L3('System alerts', 'تنبيهات النظام', 'Alertes système'), !!getSet('notif_system', true))}
        ${renderToggleRow('vibration', L3('Vibration feedback', 'الاهتزاز', 'Vibration'), !!getSet('vibration', true))}
        <div class="vy-sd-row" data-sd-key="quiet_hours">
          <span>${esc(L3('Quiet Hours (Do Not Disturb)', 'ساعات الهدوء (عدم الإزعاج)', 'Heures calmes'))}</span>
          <div style="display:flex;gap:6px;align-items:center">
            <input type="time" id="vySdQuietStart" value="${esc(getSet('quiet_start', '23:00'))}" style="width:auto;padding:4px">
            <span>–</span>
            <input type="time" id="vySdQuietEnd" value="${esc(getSet('quiet_end', '07:00'))}" style="width:auto;padding:4px">
            <input type="checkbox" id="vySdQuietOn" ${getSet('quiet_hours_enabled', false) ? 'checked' : ''}>
          </div>
        </div>
        <h4 style="margin:16px 0 8px" data-sd-key="sound_pack">${esc(L3('Original Crystal Sound Pack', 'حزمة أصوات كريستال الأصلية', 'Pack Sonore Cristal'))}</h4>
        ${renderToggleRow('vy_sounds_enabled', L3('Master Sound ON/OFF', 'تشغيل/إيقاف الصوت الرئيسي', 'Son principal'), localStorage.getItem('vy_sounds_enabled') !== '0')}
        <div class="vy-sd-row"><span>${esc(L3('Master volume', 'مستوى الصوت الرئيسي', 'Volume principal'))}</span><input type="range" id="vySdMasterVol" min="0" max="100" value="${vol}" style="max-width:180px"></div>
        <div class="vy-sd-row">
          <span>${esc(L3('Sound Pack Mode', 'نمط حزمة الصوت', 'Mode pack sonore'))}</span>
          <select id="vySdPackMode" style="max-width:170px">
            <option value="auto" ${pack === 'auto' ? 'selected' : ''}>AUTO (${crystalOn() ? 'Crystal' : 'Standard'})</option>
            <option value="crystal" ${pack === 'crystal' ? 'selected' : ''}>Crystal Pack</option>
            <option value="normal" ${pack === 'normal' ? 'selected' : ''}>Standard Pack</option>
          </select>
        </div>
        <div style="margin-top:10px">${items.map(s => `
          <div class="vy-sd-snd-row">
            <span>${esc(s[lang()] || s.en)}</span>
            <button type="button" class="btn secondary" data-sd-preview="${s.key}" style="padding:5px 10px;min-height:32px;font-size:12px">▶</button>
            <input type="checkbox" data-sd-snd-on="${s.key}" ${SND.isSoundEnabled(s.key) ? 'checked' : ''}>
            <input type="range" min="0" max="100" value="${Math.round(SND.getSoundVolume(s.key) * 100)}" data-sd-snd-vol="${s.key}">
          </div>`).join('')}</div>
        <button type="button" class="btn secondary" id="vySdResetSounds" style="margin-top:12px;width:100%">${esc(L3('Restore Default Sounds', 'استعادة الأصوات الافتراضية', 'Réinitialiser les sons'))}</button>
      </div>`;
      bindCommonControls(body);
      $('vySdQuietOn').onchange = e => setSetting('quiet_hours_enabled', e.target.checked);
      $('vySdQuietStart').onchange = e => setSetting('quiet_start', e.target.value);
      $('vySdQuietEnd').onchange = e => setSetting('quiet_end', e.target.value);
      $('vySdMasterVol').oninput = e => SND?.setVolume(Number(e.target.value) / 100);
      $('vySdPackMode').onchange = e => { SND?.setPackMode(e.target.value); SND?.preview('crystal_success'); };
      body.querySelectorAll('[data-sd-preview]').forEach(b => b.onclick = () => SND?.preview(b.dataset.sdPreview));
      body.querySelectorAll('[data-sd-snd-on]').forEach(c => c.onchange = () => SND?.setSoundEnabled(c.dataset.sdSndOn, c.checked));
      body.querySelectorAll('[data-sd-snd-vol]').forEach(r => r.oninput = () => SND?.setSoundVolume(r.dataset.sdSndVol, Number(r.value) / 100));
      $('vySdResetSounds').onclick = () => { SND?.restoreDefaults(); renderDashboard(); toast(T('saved')); };
      return;
    }

    if (catId === 'archive_data') {
      body.innerHTML = `<div class="vy-sd-panel">
        <button type="button" class="vy-settings-tile" id="vySdGoArchive" data-sd-key="archive_posts"><span class="vy-settings-icon">${icon('archive')}</span><span class="vy-settings-tile-text"><b>${esc(L3('Archived Posts & Stories', 'المنشورات والقصص المؤرشفة', 'Archives'))}</b></span><span class="vy-settings-arrow">›</span></button>
        <button type="button" class="vy-settings-tile" id="vySdExportData" data-sd-key="export_data"><span class="vy-settings-icon">${icon('saving')}</span><span class="vy-settings-tile-text"><b>${esc(L3('Download My Account Data (JSON)', 'تنزيل بيانات حسابي (JSON)', 'Télécharger mes données'))}</b></span><span class="vy-settings-arrow">›</span></button>
        <button type="button" class="vy-settings-tile" id="vySdClearCache"><span class="vy-settings-icon">${icon('settings')}</span><span class="vy-settings-tile-text"><b>${esc(L3('Clear Local Cache (keeps login & data)', 'مسح ذاكرة التخزين المؤقت المحلية', 'Vider le cache local'))}</b></span><span class="vy-settings-arrow">›</span></button>
      </div>`;
      $('vySdGoArchive').onclick = () => BR.navigate('archive');
      $('vySdExportData').onclick = async () => {
        try {
          const [prof, posts] = await Promise.all([
            BR.api(`/rest/v1/profiles?id=eq.${encodeURIComponent(uid())}&select=*`).catch(() => []),
            BR.api(`/rest/v1/posts?user_id=eq.${encodeURIComponent(uid())}&select=*&limit=200`).catch(() => [])
          ]);
          const blob = new Blob([JSON.stringify({ exported_at: new Date().toISOString(), profile: prof[0] || p, posts, settings: userSettings }, null, 2)], { type: 'application/json' });
          const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'vybora-account-data.json'; a.click();
          toast(T('saved'));
        } catch (e) { toast(e.message); }
      };
      $('vySdClearCache').onclick = () => { BR.invalidateCache?.(); toast(T('saved')); };
      return;
    }

    if (catId === 'support_info') {
      body.innerHTML = `<div class="vy-sd-panel" data-sd-key="help_support">
        <details class="vy-acc"><summary>${esc(L3('How does Crystal Mode work?', 'كيف يعمل الوضع الكريستالي؟', 'Comment fonctionne le Mode Cristal ?'))}</summary><p class="small muted">${esc(L3('Crystal Mode transforms surfaces, icons, reactions, and sounds into a translucent glass experience.', 'يحوّل الوضع الكريستالي الواجهة والأيقونات والتفاعلات والأصوات إلى تجربة زجاجية شفافة.', 'Le Mode Cristal transforme l’interface en verre transparent.'))}</p></details>
        <details class="vy-acc"><summary>${esc(L3('How do I verify my account?', 'كيف أوثّق حسابي؟', 'Comment vérifier mon compte ?'))}</summary><p class="small muted">${esc(L3('Invite 100 users from Account & Security → Account Verification.', 'ادعُ 100 مستخدم من قسم الحساب والأمان ← توثيق الحساب.', 'Invitez 100 utilisateurs depuis Compte et sécurité.'))}</p></details>
        <div class="field" style="margin-top:12px"><label>${esc(L3('Report a problem or contact support', 'الإبلاغ عن مشكلة أو التواصل مع الدعم', 'Signaler un problème'))}</label><textarea id="vySdBugText" rows="3" placeholder="${esc(L3('Describe the issue…', 'اشرح المشكلة هنا…', 'Décrivez le problème…'))}"></textarea></div>
        <button type="button" class="btn" id="vySdSendBug">${esc(L3('Send report', 'إرسال البلاغ', 'Envoyer'))}</button>
        <p class="small muted" style="margin-top:14px">VYBORA © 2026 · Version 5.0 · Privacy & Terms</p>
      </div>`;
      $('vySdSendBug').onclick = async () => {
        const txt = $('vySdBugText').value.trim();
        if (!txt) return;
        try {
          await BR.api('/rest/v1/reports', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ reporter_id: uid(), target_type: 'support', target_id: 'app', reason: txt }) });
          $('vySdBugText').value = '';
          toast(T('saved'));
        } catch (e) { toast(e.message); }
      };
      return;
    }

    if (catId === 'admin') {
      if (!SOC.isAdmin?.()) { body.innerHTML = `<div class="vy-sd-panel muted">Unauthorized</div>`; return; }
      body.innerHTML = `<div class="vy-sd-panel" id="vySdAdminHost"></div>`;
      SOC.renderAdminSection?.($('vySdAdminHost'));
    }
  }

  function renderDashboard() {
    const page = $('settingsPage');
    if (!page || !BR?.state?.user) return;
    injectStyles();
    const p = BR.state.profile || {};
    const u = BR.state.user || {};
    const isAdminUser = !!window.VYBORA_SOCIAL?.isAdmin?.();
    const visibleCats = CATEGORIES.filter(c => !c.adminOnly || isAdminUser);
    const arrow = isRtl() ? '→' : '←';
    const curCatObj = CATEGORIES.find(c => c.id === activeCat);
    const title = activeCat === 'root' ? T('settings') : catTitle(curCatObj);

    const avHtml = p.avatar_url
      ? `<div class="avatar" style="width:52px;height:52px"><img src="${esc(p.avatar_url)}" alt="" onerror="window.vyOnAvatarError&&window.vyOnAvatarError(this)"></div>`
      : `<div class="avatar" style="width:52px;height:52px">${BR.vyFallbackAvatarContent ? BR.vyFallbackAvatarContent(p.full_name || 'V') : 'V'}</div>`;

    const sidebarHtml = `
      <aside class="vy-sd-sidebar">
        <div style="display:flex;align-items:center;gap:10px;margin-bottom:14px">
          <span class="logo" style="width:32px;height:32px;font-size:16px">V</span>
          <b>VYBORA</b>
        </div>
        <div style="display:flex;align-items:center;gap:10px;margin-bottom:10px">
          ${avHtml}
          <div style="min-width:0">
            <b style="display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(p.full_name || 'VYBORA User')}${BR.vyBadgeIf ? BR.vyBadgeIf(p) : ''}</b>
            <small style="color:#b8b4d8">${esc(p.username ? '@' + p.username : '')} · 🟢 ${esc(T('online'))}</small>
          </div>
        </div>
        <div class="vy-sd-crystal-box">
          <label style="display:flex;align-items:center;justify-content:space-between;cursor:pointer;gap:8px">
            <span style="display:flex;align-items:center;gap:7px">${icon('verification', 18)} <b>${esc(T('crystalMode'))}</b></span>
            <input type="checkbox" id="vySdCrystalSide" ${crystalOn() ? 'checked' : ''}>
          </label>
          <small style="display:block;color:#c7c2ea;margin-top:4px">${esc(crystalOn() ? T('crystalActive') : T('crystalOff'))}</small>
        </div>
        <div style="margin-bottom:10px">
          <button type="button" class="vy-sd-side-item" data-sd-nav="notifications">${icon('notifications', 17)}<span>${esc(T('notifs'))}</span></button>
          <button type="button" class="vy-sd-side-item" data-sd-nav="messages">${icon('messages', 17)}<span>${esc(T('msgs'))}</span></button>
          <button type="button" class="vy-sd-side-item" data-sd-nav="friends">${icon('friends', 17)}<span>${esc(T('friends'))}</span></button>
          <button type="button" class="vy-sd-side-item" data-sd-nav="profile">${icon('profile', 17)}<span>${esc(T('myProfile'))}</span></button>
        </div>
        <hr style="border:0;border-top:1px solid rgba(255,255,255,.12);margin:8px 0">
        <div>${visibleCats.map(c => `<button type="button" class="vy-sd-side-item ${activeCat === c.id ? 'active' : ''}" data-sd-cat="${c.id}">${icon(c.icon, 16)}<span>${esc(catTitle(c))}</span></button>`).join('')}</div>
      </aside>`;

    const q = searchQuery.trim().toLowerCase();
    const matches = q ? SEARCH_ITEMS.filter(it => {
      if (it.cat === 'admin' && !isAdminUser) return false;
      return (it.en + ' ' + it.ar + ' ' + it.fr).toLowerCase().includes(q);
    }) : [];

    const mainContentHtml = q
      ? `<div class="vy-sd-panel">${matches.length
          ? matches.map(m => {
              const parent = CATEGORIES.find(c => c.id === m.cat);
              return `<button type="button" class="vy-settings-tile" data-sd-jump="${m.cat}|${m.sub || ''}|${m.key}">
                <span class="vy-settings-icon">${icon(parent?.icon || 'settings')}</span>
                <span class="vy-settings-tile-text"><b>${esc(m[lang()] || m.en)}</b><small>${esc(catTitle(parent))}</small></span>
                <span class="vy-settings-arrow">›</span>
              </button>`;
            }).join('')
          : `<p class="muted" style="text-align:center;margin:16px 0">${esc(T('noResults'))}</p>`}</div>`
      : (activeCat === 'root'
          ? `<div class="vy-sd-grid">${visibleCats.map(c => `
              <button type="button" class="vy-sd-cat" data-sd-cat="${c.id}">
                <span class="vy-sd-cat-ico">${icon(c.icon, 22)}</span>
                <span class="vy-sd-cat-txt"><b>${esc(catTitle(c))}</b><small>${esc(catDesc(c))}</small></span>
                <span style="opacity:.6">›</span>
              </button>`).join('')}</div>`
          : `<div id="vySdCatHost"></div>`);

    page.innerHTML = `
      <div class="vy-sd-wrap">
        ${sidebarHtml}
        <div class="vy-sd-main">
          <div class="vy-sd-hero">
            <div class="vy-sd-hero-left">
              <button type="button" class="iconbtn" id="vySdBackBtn" aria-label="${esc(T('back'))}" style="background:rgba(255,255,255,.12);color:#fff">${arrow}</button>
              <div class="vy-sd-hero-ico">${icon(curCatObj?.icon || 'settings', 24)}</div>
              <div>
                <h2 style="margin:0;font-size:20px">${esc(title)}</h2>
                <small style="color:#c9c4eb">${esc(activeCat === 'root' ? T('subtitle') : catDesc(curCatObj))}</small>
              </div>
            </div>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
              <span id="vySdSaveStatus" class="vy-sd-status"></span>
              ${activeCat !== 'root' && activeCat !== 'admin' ? `<button type="button" class="btn secondary" id="vySdResetCat" style="font-size:12px;padding:7px 12px">${esc(T('resetCat'))}</button>` : ''}
            </div>
          </div>

          <div class="vy-sd-search">
            ${icon('search', 18)}
            <input id="vySdSearchInput" value="${esc(searchQuery)}" placeholder="${esc(T('searchPh'))}">
            ${searchQuery ? `<button type="button" id="vySdSearchClear" style="border:0;background:none;color:inherit;cursor:pointer;font-size:16px">✕</button>` : ''}
          </div>

          ${mainContentHtml}

          <div class="vy-sd-footer">
            <div style="display:flex;align-items:center;gap:10px">
              <button type="button" class="btn secondary" id="vySdCrystalFoot">${esc(T('crystalMode'))}: ${crystalOn() ? T('on') : T('off')}</button>
              <button type="button" class="btn secondary" id="vySdPreviewFoot">${esc(T('previewFx'))}</button>
            </div>
            <div style="display:flex;align-items:center;gap:8px">
              <button type="button" class="btn secondary" id="vySdResetAll">${esc(T('resetAll'))}</button>
              <button type="button" class="btn danger" id="vyLogoutStart">${esc(L3('Log out', 'تسجيل الخروج', 'Déconnexion'))}</button>
            </div>
          </div>
        </div>
      </div>`;

    if (activeCat !== 'root' && !q) {
      renderCategoryBody(activeCat, $('vySdCatHost'));
    }

    // Restore the original VYBORA AI settings card inside #settingsPage after renderDashboard replaces innerHTML
    if (window.VYBORA_AI?.injectSettings) {
      window.VYBORA_AI.injectSettings();
    }

    $('vySdBackBtn').onclick = () => {
      if (!goBack()) BR.navigate('home');
    };
    const inp = $('vySdSearchInput');
    inp.oninput = e => { searchQuery = e.target.value; renderDashboard(); const el = $('vySdSearchInput'); if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } };
    if ($('vySdSearchClear')) $('vySdSearchClear').onclick = () => { searchQuery = ''; renderDashboard(); };

    page.querySelectorAll('[data-sd-cat]').forEach(b => b.onclick = () => openCategory(b.dataset.sdCat));
    page.querySelectorAll('[data-sd-nav]').forEach(b => b.onclick = () => BR.navigate(b.dataset.sdNav));
    page.querySelectorAll('[data-sd-jump]').forEach(b => b.onclick = () => {
      const [c, s, k] = b.dataset.sdJump.split('|');
      openCategory(c, s || null, k || null);
    });

    if ($('vySdCrystalSide')) $('vySdCrystalSide').onchange = e => { window.VYBORA_CRYSTAL?.toggle(e.target.checked); renderDashboard(); };
    $('vySdCrystalFoot').onclick = () => { window.VYBORA_CRYSTAL?.toggle(!crystalOn()); renderDashboard(); };
    $('vySdPreviewFoot').onclick = e => window.VYBORA_CRYSTAL?.previewEffects?.(e.currentTarget);
    $('vyLogoutStart').onclick = () => BR.vyLogout?.();

    if ($('vySdResetCat')) {
      $('vySdResetCat').onclick = async () => {
        if (BR.vyConfirm && !await BR.vyConfirm(T('confirmResetCat'))) return;
        const keys = SEARCH_ITEMS.filter(x => x.cat === activeCat).map(x => x.key);
        keys.forEach(k => delete userSettings[k]);
        if (activeCat === 'notifications_sound') window.VYBORA_SOUNDS?.restoreDefaults?.();
        await persistSettingsNow();
        renderDashboard();
      };
    }

    $('vySdResetAll').onclick = async () => {
      if (BR.vyConfirm && !await BR.vyConfirm(T('confirmResetAll'))) return;
      const prevSettings = { ...userSettings };
      userSettings = { ...DEFAULTS };
      updateSaveStatus('saving');
      try {
        if (BR?.state?.session?.access_token) {
          await BR.api('/rest/v1/rpc/vybora_reset_my_settings', { method: 'POST', body: '{}' });
        }
        localStorage.setItem(storeKey(), JSON.stringify(userSettings));
        ['vy_account_locked', 'vy_show_activity', 'vy_notifications_enabled', 'vy_notification_sounds_enabled', 'vy_comment_notifications_enabled'].forEach(k => localStorage.removeItem(k));
        window.VYBORA_SOUNDS?.restoreDefaults?.();
        window.VYBORA_CRYSTAL?.apply?.('normal', false);
        BR.themeApply?.('light');
        applyRuntimePrefs();
        updateSaveStatus('saved');
        renderDashboard();
        toast(T('saved'));
      } catch (err) {
        userSettings = prevSettings;
        updateSaveStatus('error');
        toast(err?.message || T('saveFailed'));
      }
    };
  }

  function install(bridge) {
    if (!bridge || bridge._settingsDashInstalled) return;
    bridge._settingsDashInstalled = true;
    BR = bridge;
    loadLocalSettings();
    bridge.vySettingsUI = renderDashboard;
    window.vySettingsUI = renderDashboard;

    const baseNav = bridge.navigate;
    if (typeof baseNav === 'function') {
      bridge.navigate = function (page) {
        const res = baseNav.apply(this, arguments);
        if (page === 'settings') {
          setTimeout(renderDashboard, 0);
        }
        return res;
      };
    }

    const baseEnter = bridge.enterApp;
    bridge.enterApp = async function (d) {
      await baseEnter(d);
      loadLocalSettings();
      syncFromSupabase();
      if (window.location.hash && window.location.hash.startsWith('#settings')) {
        const parts = window.location.hash.slice(1).split('/');
        activeCat = (parts[1] && parts[1] !== 'root') ? parts[1] : 'root';
        activeSub = parts[2] || null;
        bridge.navigate?.('settings');
      }
    };

    if (bridge.state && bridge.state.user && $('settingsPage')?.classList.contains('active')) {
      renderDashboard();
    }
  }

  window.VYBORA_SETTINGS = { install, render: renderDashboard, openCategory, goBack, getSetting: getSet, setSetting };
  if (window.VYBORA_BRIDGE) install(window.VYBORA_BRIDGE);
  else document.addEventListener('DOMContentLoaded', () => { if (window.VYBORA_BRIDGE) install(window.VYBORA_BRIDGE); });
})();
