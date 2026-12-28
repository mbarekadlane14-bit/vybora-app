/* VYBORA STEP 2 — Social (Friends & Following), Profile, Posts reactions,
   Nested/voice comments helpers, Hierarchical Settings and 100-invite verification.
   This module is additive: it hooks into window.VYBORA_BRIDGE and never rewrites index.html. */
(() => {
  'use strict';

  const SUPABASE_URL = 'https://' + 'wruceyzbwfntqzguskgb' + '.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_ikg_nMcRJU1QgG0PwvZqnw_Tmg8aUdT';
  const $ = id => document.getElementById(id);

  let BR = null;                 // bridge
  let refTimer = null;           // referral sync poll

  /* ------------------------------------------------------------------ */
  /* Translations (Arabic / English / French / Turkish)                  */
  /* ------------------------------------------------------------------ */
  const TEXT = {
    en: {
      settings: 'Settings', general: 'General', private: 'Private & security', verification: 'Account verification',
      logoutSection: 'Logout & one-tap login', admin: 'Admin panel',
      theme: 'Theme', light: 'Light', dark: 'Dark', auto: 'Auto',
      accent: 'Primary accent color', language: 'Language',
      notifSounds: 'Notifications & custom sounds', soundTone: 'Notification tone', preview: 'Preview',
      help: 'Help & support', support: 'Contact support',
      personal: 'Personal details', nameLocked: 'Name can be changed once every 30 days',
      email: 'Email', phone: 'Phone', save: 'Save',
      password: 'Strict password change', currentPassword: 'Current password', newPassword: 'New password',
      confirmPassword: 'Confirm new password', changePassword: 'Change password',
      privacy: 'Privacy & blocked accounts', showActivity: 'Show activity status', lockProfile: 'Lock profile',
      blocked: 'Blocked users', unblock: 'Unblock', none: 'None',
      accountActions: 'Deactivate or delete account', reason: 'Reason for leaving', manualPassword: 'Enter your current password manually',
      deactivate: 'Deactivate account', delete: 'Delete account', doubleConfirm: 'This cannot be undone. Confirm once more?',
      verifyTitle: 'Account verification (توثيق الحساب)', referralLink: 'Your invitation link', copy: 'Copy',
      invited: 'invited users', progress: 'Progress', verifyNote: 'Invite 100 users with your link to unlock the verified badge ✓ automatically.',
      unlocked: 'Congratulations! Your account is now verified ✓', needMore: 'users left to unlock verification.',
      unavailable: 'This feature needs a referrals table in Supabase.',
      saveOneTap: 'Save one-tap login', oneTapSaved: 'One-tap login is already saved.', logout: 'Log out', confirmLogout: 'Are you sure you want to log out?',
      friends: 'Friends', requests: 'Requests', following: 'Following', followers: 'Followers', discover: 'Discover',
      friendsCount: 'Friends', addFriend: 'Add Friend', requestSent: 'Request Sent', accept: 'Accept', decline: 'Decline',
      unfriend: 'Unfriend', message: 'Message', follow: 'Follow', followingBtn: 'Following', unfollow: 'Unfollow',
      mutualFriends: 'Friends ✓', incoming: 'Incoming requests', outgoing: 'Sent requests', cancel: 'Cancel',
      noFriends: 'No friends yet.', noRequests: 'No pending requests.', noFollowing: 'Not following anyone yet.',
      noFollowers: 'No followers yet.', noPeople: 'No people found.', loading: 'Loading…',
      newSignups: 'New signups', reports: 'Pending reports', verifyRequests: 'Verification requests',
      approve: 'Approve', reject: 'Reject', reviewed: 'Reviewed', empty: 'Nothing here yet.',
      requestNote: 'A pending report or signup needs your attention.'
    },
    ar: {
      settings: 'الإعدادات', general: 'الإعدادات العامة', private: 'الإعدادات الخاصة والأمان', verification: 'توثيق الحساب',
      logoutSection: 'تسجيل الخروج والدخول بلمسة', admin: 'لوحة المشرف',
      theme: 'المظهر', light: 'فاتح', dark: 'داكن', auto: 'تلقائي',
      accent: 'اللون الرئيسي', language: 'اللغة',
      notifSounds: 'الإشعارات والأصوات المخصصة', soundTone: 'نغمة الإشعار', preview: 'تجربة',
      help: 'المساعدة والدعم', support: 'التواصل مع الدعم',
      personal: 'التفاصيل الشخصية', nameLocked: 'يمكن تغيير الاسم مرة واحدة كل 30 يوماً',
      email: 'البريد الإلكتروني', phone: 'الهاتف', save: 'حفظ',
      password: 'تغيير كلمة السر الصارم', currentPassword: 'كلمة السر الحالية', newPassword: 'كلمة السر الجديدة',
      confirmPassword: 'تأكيد كلمة السر الجديدة', changePassword: 'تغيير كلمة السر',
      privacy: 'الخصوصية والحسابات المحظورة', showActivity: 'إظهار حالة النشاط', lockProfile: 'قفل الملف الشخصي',
      blocked: 'الحسابات المحظورة', unblock: 'إلغاء الحظر', none: 'لا يوجد',
      accountActions: 'تعطيل الحساب أو حذفه', reason: 'سبب المغادرة', manualPassword: 'أدخل كلمة السر الحالية يدوياً',
      deactivate: 'تعطيل الحساب', delete: 'حذف الحساب', doubleConfirm: 'لا يمكن التراجع. أكّد مرة أخرى؟',
      verifyTitle: 'توثيق الحساب', referralLink: 'رابط الدعوة الخاص بك', copy: 'نسخ',
      invited: 'مستخدم مدعو', progress: 'التقدم', verifyNote: 'ادعُ 100 مستخدم عبر رابطك لفتح شارة التوثيق ✓ تلقائياً.',
      unlocked: 'تهانينا! تم توثيق حسابك ✓', needMore: 'مستخدم متبقٍ لفتح التوثيق.',
      unavailable: 'تحتاج هذه الميزة إلى جدول referrals في Supabase.',
      saveOneTap: 'حفظ الدخول بلمسة واحدة', oneTapSaved: 'تم حفظ الدخول بلمسة واحدة بالفعل.', logout: 'تسجيل الخروج', confirmLogout: 'هل أنت متأكد أنك تريد تسجيل الخروج؟',
      friends: 'الأصدقاء', requests: 'طلبات الصداقة', following: 'أتابع', followers: 'المتابعون', discover: 'اكتشف',
      friendsCount: 'الأصدقاء', addFriend: 'إضافة صديق', requestSent: 'تم إرسال الطلب', accept: 'قبول', decline: 'رفض',
      unfriend: 'إزالة الصداقة', message: 'مراسلة', follow: 'متابعة', followingBtn: 'متابَع', unfollow: 'إلغاء المتابعة',
      mutualFriends: 'أصدقاء ✓', incoming: 'طلبات واردة', outgoing: 'طلبات مُرسلة', cancel: 'إلغاء',
      noFriends: 'لا يوجد أصدقاء بعد.', noRequests: 'لا توجد طلبات معلّقة.', noFollowing: 'لا تتابع أحداً بعد.',
      noFollowers: 'لا يوجد متابعون بعد.', noPeople: 'لا يوجد أشخاص.', loading: 'جاري التحميل…',
      newSignups: 'الحسابات الجديدة', reports: 'البلاغات المعلّقة', verifyRequests: 'طلبات التوثيق',
      approve: 'قبول', reject: 'رفض', reviewed: 'تمت المراجعة', empty: 'لا يوجد شيء بعد.',
      requestNote: 'هناك بلاغ أو حساب جديد يحتاج انتباهك.'
    },
    fr: {
      settings: 'Paramètres', general: 'Général', private: 'Confidentialité et sécurité', verification: 'Vérification du compte',
      logoutSection: 'Déconnexion et accès en un geste', admin: 'Espace admin',
      theme: 'Thème', light: 'Clair', dark: 'Sombre', auto: 'Auto',
      accent: 'Couleur principale', language: 'Langue',
      notifSounds: 'Notifications et sons personnalisés', soundTone: 'Son de notification', preview: 'Aperçu',
      help: 'Aide et assistance', support: 'Contacter le support',
      personal: 'Informations personnelles', nameLocked: 'Le nom peut être modifié une fois tous les 30 jours',
      email: 'E-mail', phone: 'Téléphone', save: 'Enregistrer',
      password: 'Changement de mot de passe strict', currentPassword: 'Mot de passe actuel', newPassword: 'Nouveau mot de passe',
      confirmPassword: 'Confirmer le nouveau mot de passe', changePassword: 'Changer le mot de passe',
      privacy: 'Confidentialité et comptes bloqués', showActivity: 'Afficher le statut actif', lockProfile: 'Verrouiller le profil',
      blocked: 'Comptes bloqués', unblock: 'Débloquer', none: 'Aucun',
      accountActions: 'Désactiver ou supprimer le compte', reason: 'Motif', manualPassword: 'Saisissez votre mot de passe actuel',
      deactivate: 'Désactiver le compte', delete: 'Supprimer le compte', doubleConfirm: 'Action irréversible. Confirmer une seconde fois ?',
      verifyTitle: 'Vérification du compte', referralLink: 'Votre lien d’invitation', copy: 'Copier',
      invited: 'utilisateurs invités', progress: 'Progression', verifyNote: 'Invitez 100 utilisateurs avec votre lien pour débloquer le badge vérifié ✓ automatiquement.',
      unlocked: 'Félicitations ! Votre compte est vérifié ✓', needMore: 'utilisateurs restants avant la vérification.',
      unavailable: 'Cette fonctionnalité nécessite une table referrals dans Supabase.',
      saveOneTap: 'Enregistrer la connexion en un geste', oneTapSaved: 'La connexion en un geste est déjà enregistrée.', logout: 'Déconnexion', confirmLogout: 'Voulez-vous vraiment vous déconnecter ?',
      friends: 'Amis', requests: 'Demandes', following: 'Abonnements', followers: 'Abonnés', discover: 'Découvrir',
      friendsCount: 'Amis', addFriend: 'Ajouter', requestSent: 'Demande envoyée', accept: 'Accepter', decline: 'Refuser',
      unfriend: 'Retirer', message: 'Message', follow: 'Suivre', followingBtn: 'Abonné', unfollow: 'Ne plus suivre',
      mutualFriends: 'Amis ✓', incoming: 'Demandes reçues', outgoing: 'Demandes envoyées', cancel: 'Annuler',
      noFriends: 'Aucun ami pour le moment.', noRequests: 'Aucune demande en attente.', noFollowing: 'Aucun abonnement.',
      noFollowers: 'Aucun abonné.', noPeople: 'Aucun utilisateur.', loading: 'Chargement…',
      newSignups: 'Nouvelles inscriptions', reports: 'Signalements en attente', verifyRequests: 'Demandes de vérification',
      approve: 'Approuver', reject: 'Refuser', reviewed: 'Traité', empty: 'Rien pour le moment.',
      requestNote: 'Un signalement ou une inscription attend votre attention.'
    },
    tr: {
      settings: 'Ayarlar', general: 'Genel', private: 'Gizlilik ve güvenlik', verification: 'Hesap doğrulama',
      logoutSection: 'Çıkış ve tek dokunuşla giriş', admin: 'Yönetici paneli',
      theme: 'Tema', light: 'Açık', dark: 'Koyu', auto: 'Otomatik',
      accent: 'Ana vurgu rengi', language: 'Dil',
      notifSounds: 'Bildirimler ve özel sesler', soundTone: 'Bildirim sesi', preview: 'Önizle',
      help: 'Yardım ve destek', support: 'Destek ile iletişim',
      personal: 'Kişisel bilgiler', nameLocked: 'Ad 30 günde bir değiştirilebilir',
      email: 'E-posta', phone: 'Telefon', save: 'Kaydet',
      password: 'Katı şifre değişikliği', currentPassword: 'Mevcut şifre', newPassword: 'Yeni şifre',
      confirmPassword: 'Yeni şifreyi doğrula', changePassword: 'Şifreyi değiştir',
      privacy: 'Gizlilik ve engellenen hesaplar', showActivity: 'Aktiflik durumunu göster', lockProfile: 'Profili kilitle',
      blocked: 'Engellenen kullanıcılar', unblock: 'Engeli kaldır', none: 'Yok',
      accountActions: 'Hesabı devre dışı bırak veya sil', reason: 'Ayrılma nedeni', manualPassword: 'Mevcut şifrenizi elle girin',
      deactivate: 'Hesabı devre dışı bırak', delete: 'Hesabı sil', doubleConfirm: 'Bu işlem geri alınamaz. Bir kez daha onayla?',
      verifyTitle: 'Hesap doğrulama', referralLink: 'Davet bağlantınız', copy: 'Kopyala',
      invited: 'davet edilen kullanıcı', progress: 'İlerleme', verifyNote: 'Doğrulanmış rozeti ✓ otomatik açmak için bağlantınızla 100 kullanıcı davet edin.',
      unlocked: 'Tebrikler! Hesabınız doğrulandı ✓', needMore: 'kullanıcı kaldı.',
      unavailable: 'Bu özellik için Supabase’de referrals tablosu gerekir.',
      saveOneTap: 'Tek dokunuşla girişi kaydet', oneTapSaved: 'Tek dokunuşla giriş zaten kayıtlı.', logout: 'Çıkış yap', confirmLogout: 'Çıkış yapmak istediğinizden emin misiniz?',
      friends: 'Arkadaşlar', requests: 'İstekler', following: 'Takip edilen', followers: 'Takipçiler', discover: 'Keşfet',
      friendsCount: 'Arkadaşlar', addFriend: 'Arkadaş ekle', requestSent: 'İstek gönderildi', accept: 'Kabul et', decline: 'Reddet',
      unfriend: 'Arkadaşlıktan çıkar', message: 'Mesaj', follow: 'Takip et', followingBtn: 'Takip ediliyor', unfollow: 'Takibi bırak',
      mutualFriends: 'Arkadaşlar ✓', incoming: 'Gelen istekler', outgoing: 'Gönderilen istekler', cancel: 'İptal',
      noFriends: 'Henüz arkadaş yok.', noRequests: 'Bekleyen istek yok.', noFollowing: 'Henüz kimse takip edilmiyor.',
      noFollowers: 'Henüz takipçi yok.', noPeople: 'Kişi bulunamadı.', loading: 'Yükleniyor…',
      newSignups: 'Yeni kayıtlar', reports: 'Bekleyen şikayetler', verifyRequests: 'Doğrulama istekleri',
      approve: 'Onayla', reject: 'Reddet', reviewed: 'İncelendi', empty: 'Henüz bir şey yok.',
      requestNote: 'İlginizi bekleyen bir şikayet veya yeni kayıt var.'
    }
  };
  /* Extra strings used by the dedicated settings sub-pages (BATCH 2). */
  const EXTRA_TEXT = {
    en: {
      back: 'Back', settingsHome: 'Settings', appearance: 'Appearance', sound: 'Sound',
      mode: 'App display mode', normalMode: 'Normal mode', crystalMode: 'Crystal / Diamond mode',
      modeNote: 'Crystal mode turns the whole app into translucent frosted crystal glass.',
      crystalOnNote: 'Crystal / Diamond mode is active.', crystalOffNote: 'Normal mode is active.',
      soundSettings: 'Sound settings', masterSound: 'Enable VYBORA sounds', soundNote: 'Pleasant original cues for messages, reactions, comments and more.',
      crystalPack: 'Crystal sound pack', crystalPackNote: 'Bright chimes activate automatically in Crystal mode.',
      volume: 'Volume', presets: 'Preview sounds', testSound: 'Test',
      soundPresetMsgRecv: 'Message received', soundPresetMsgSent: 'Message sent', soundPresetReaction: 'Reaction',
      soundPresetComment: 'Comment', soundPresetPublish: 'Post published', soundPresetFriend: 'Friend request',
      soundPresetNotif: 'Notification', soundPresetSuccess: 'Success',
      notifMaster: 'Push notifications', commentNotifs: 'Comment notifications', languageNote: 'Choose your interface language. Arabic and Urdu switch to right-to-left automatically.',
      appearanceNote: 'Theme, accent color and the Crystal / Diamond mode.',
      savedOk: 'Saved successfully ✓', saving: 'Saving…'
    },
    ar: {
      back: 'رجوع', settingsHome: 'الإعدادات', appearance: 'المظهر', sound: 'الصوت',
      mode: 'وضع عرض التطبيق', normalMode: 'الوضع العادي', crystalMode: 'وضع الكريستال / الألماس',
      modeNote: 'وضع الكريستال يحوّل التطبيق كاملاً إلى زجاج كريستالي شفاف.',
      crystalOnNote: 'وضع الكريستال / الألماس مُفعّل.', crystalOffNote: 'الوضع العادي مُفعّل.',
      soundSettings: 'إعدادات الصوت', masterSound: 'تفعيل أصوات VYBORA', soundNote: 'أصوات أصلية لطيفة للرسائل والتفاعلات والتعليقات وغيرها.',
      crystalPack: 'حزمة صوت الكريستال', crystalPackNote: 'تُفعّل الرنّات اللامعة تلقائياً في وضع الكريستال.',
      volume: 'مستوى الصوت', presets: 'معاينة الأصوات', testSound: 'تجربة',
      soundPresetMsgRecv: 'استلام رسالة', soundPresetMsgSent: 'إرسال رسالة', soundPresetReaction: 'تفاعل',
      soundPresetComment: 'تعليق', soundPresetPublish: 'نشر منشور', soundPresetFriend: 'طلب صداقة',
      soundPresetNotif: 'إشعار', soundPresetSuccess: 'نجاح',
      notifMaster: 'الإشعارات الفورية', commentNotifs: 'إشعارات التعليقات', languageNote: 'اختر لغة الواجهة. العربية والأردية تتحولان تلقائياً إلى الاتجاه من اليمين لليسار.',
      appearanceNote: 'المظهر واللون الرئيسي ووضع الكريستال / الألماس.',
      savedOk: 'تم الحفظ بنجاح ✓', saving: 'جارٍ الحفظ…'
    },
    fr: {
      back: 'Retour', settingsHome: 'Paramètres', appearance: 'Apparence', sound: 'Son',
      mode: "Mode d'affichage", normalMode: 'Mode normal', crystalMode: 'Mode Cristal / Diamant',
      modeNote: "Le mode Cristal transforme toute l'application en verre dépoli translucide.",
      crystalOnNote: 'Le mode Cristal / Diamant est actif.', crystalOffNote: 'Le mode normal est actif.',
      soundSettings: 'Réglages du son', masterSound: 'Activer les sons VYBORA', soundNote: 'Sons originaux agréables pour messages, réactions, commentaires, etc.',
      crystalPack: 'Pack sonore Cristal', crystalPackNote: "Des carillons lumineux s'activent automatiquement en mode Cristal.",
      volume: 'Volume', presets: 'Aperçu des sons', testSound: 'Tester',
      soundPresetMsgRecv: 'Message reçu', soundPresetMsgSent: 'Message envoyé', soundPresetReaction: 'Réaction',
      soundPresetComment: 'Commentaire', soundPresetPublish: 'Publication publiée', soundPresetFriend: "Demande d'ami",
      soundPresetNotif: 'Notification', soundPresetSuccess: 'Succès',
      notifMaster: 'Notifications push', commentNotifs: 'Notifications de commentaires', languageNote: "Choisissez la langue de l'interface. L'arabe et l'ourdou passent automatiquement en droite à gauche.",
      appearanceNote: 'Thème, couleur principale et mode Cristal / Diamant.',
      savedOk: 'Enregistré avec succès ✓', saving: 'Enregistrement…'
    },
    tr: {
      back: 'Geri', settingsHome: 'Ayarlar', appearance: 'Görünüm', sound: 'Ses',
      mode: 'Uygulama görünüm modu', normalMode: 'Normal mod', crystalMode: 'Kristal / Elmas modu',
      modeNote: 'Kristal modu tüm uygulamayı yarı saydam buzlu cam görünümüne çevirir.',
      crystalOnNote: 'Kristal / Elmas modu etkin.', crystalOffNote: 'Normal mod etkin.',
      soundSettings: 'Ses ayarları', masterSound: 'VYBORA seslerini etkinleştir', soundNote: 'Mesajlar, tepkiler, yorumlar ve daha fazlası için hoş özgün sesler.',
      crystalPack: 'Kristal ses paketi', crystalPackNote: 'Parlak çan sesleri Kristal modda otomatik etkinleşir.',
      volume: 'Ses düzeyi', presets: 'Sesleri önizle', testSound: 'Dene',
      soundPresetMsgRecv: 'Mesaj alındı', soundPresetMsgSent: 'Mesaj gönderildi', soundPresetReaction: 'Tepki',
      soundPresetComment: 'Yorum', soundPresetPublish: 'Gönderi paylaşıldı', soundPresetFriend: 'Arkadaşlık isteği',
      soundPresetNotif: 'Bildirim', soundPresetSuccess: 'Başarılı',
      notifMaster: 'Anlık bildirimler', commentNotifs: 'Yorum bildirimleri', languageNote: 'Arayüz dilinizi seçin. Arapça ve Urduca otomatik olarak sağdan sola geçer.',
      appearanceNote: 'Tema, vurgu rengi ve Kristal / Elmas modu.',
      savedOk: 'Başarıyla kaydedildi ✓', saving: 'Kaydediliyor…'
    }
  };
  Object.keys(EXTRA_TEXT).forEach(l => { TEXT[l] = { ...(TEXT[l] || {}), ...EXTRA_TEXT[l] }; });
  function S(key) {
    const lang = (BR && BR.state && BR.state.lang) || 'en';
    return (TEXT[lang] && TEXT[lang][key]) || TEXT.en[key] || key;
  }
  function esc(v) { return BR ? BR.safe(v) : String(v ?? ''); }
  function toast(m) { if (BR && BR.toast) BR.toast(m); }

  /* ------------------------------------------------------------------ */
  /* Styles: friend/follow UI, cover & avatar photos, diamond reactions  */
  /* ------------------------------------------------------------------ */
  function injectStyles() {
    if ($('vySocialStyles')) return;
    const style = document.createElement('style');
    style.id = 'vySocialStyles';
    style.textContent = `
      /* --- Friends & Following --- */
      .vy-social-stats{display:flex;gap:18px;flex-wrap:wrap;margin:6px 0 14px}
      .vy-social-stat{display:grid;text-align:center;min-width:70px;cursor:pointer}
      .vy-social-stat b{font-size:22px;color:var(--accent)}
      .vy-social-stat span{font-size:11px;color:var(--muted)}
      .vy-social-tabs{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px}
      .vy-social-tabs button{padding:8px 13px;border-radius:999px;background:var(--surface2);color:var(--text);font-size:13px;font-weight:700;border:1px solid var(--line)}
      .vy-social-tabs button.active{background:var(--accent);color:#fff;border-color:var(--accent)}
      .vy-social-row{display:flex;align-items:center;gap:10px;padding:10px;border-bottom:1px solid var(--line)}
      .vy-social-row .meta{flex:1;min-width:0;display:grid;gap:2px}
      .vy-social-actions{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}
      .vy-social-actions button{font-size:12px;padding:7px 11px;border-radius:10px}
      .vy-profile-actions{display:flex;gap:8px;flex-wrap:wrap;width:100%;margin-top:12px}
      .vy-profile-actions button{flex:0 0 auto}

      /* --- Cover edit inside bottom corner + compact avatar camera --- */
      .profile-cover .vy-cover-edit,.profile-cover .cover-edit{bottom:12px;inset-inline-end:12px;font-size:12px;padding:7px 11px;border-radius:999px;background:rgba(20,18,35,.62);color:#fff;backdrop-filter:blur(6px);box-shadow:0 4px 14px #0004}
      .profile-cover .vy-cover-edit:hover{background:rgba(20,18,35,.8)}
      .vy-avatar-camera{width:30px;height:30px;font-size:14px;display:grid;place-items:center;padding:0}

      /* --- Glossy 3D diamond / crystal reactions --- */
      .vy-react-pop{gap:12px;padding:12px 14px;align-items:center;overflow:visible}
      .vy-react-pop button{position:relative;width:52px;height:52px;padding:0;font-size:23px;line-height:1;display:grid;place-items:center;
        background:linear-gradient(145deg,#ffffff,#cfd4ec 55%,#aab0d6);
        clip-path:polygon(50% 0%,100% 50%,50% 100%,0% 50%);
        box-shadow:0 6px 16px rgba(var(--accent-rgb),.28);
        transition:transform .15s ease;color:#202033}
      body.dark .vy-react-pop button{background:linear-gradient(145deg,#3b3f57,#262838 55%,#191a26)}
      .vy-react-pop button:before{content:"";position:absolute;inset:0;clip-path:polygon(50% 0%,100% 50%,50% 50%,0% 50%);
        background:linear-gradient(160deg,rgba(255,255,255,.85),rgba(255,255,255,0) 60%);opacity:.75;pointer-events:none}
      .vy-react-pop button:after{content:"";position:absolute;width:9px;height:9px;top:9px;left:12px;border-radius:50%;
        background:radial-gradient(circle,#fff,rgba(255,255,255,0));opacity:.9;animation:vyGemSpark 2.6s ease-in-out infinite}
      .vy-react-pop button:hover,.vy-react-pop button.vx-anim{transform:translateY(-4px) scale(1.08)}
      .vy-react-pop button:hover:before,.vy-react-pop button.vx-anim:before{opacity:1}
      @keyframes vyGemSpark{0%,100%{opacity:.35;transform:scale(.8)}50%{opacity:1;transform:scale(1.2)}}
      @keyframes vyLikeBounce{0%,100%{transform:translateY(0)}30%{transform:translateY(-9px) scale(1.12)}60%{transform:translateY(0) scale(.96)}}
      @keyframes vyLovePulse{0%,100%{transform:scale(1)}25%{transform:scale(1.28)}45%{transform:scale(1.02)}70%{transform:scale(1.16)}}
      @keyframes vyHahaGiggle{0%,100%{transform:rotate(0) translateY(0)}20%{transform:rotate(-11deg) translateY(-5px)}40%{transform:rotate(9deg) translateY(-2px)}60%{transform:rotate(-7deg) translateY(-5px)}80%{transform:rotate(6deg) translateY(-1px)}}
      @keyframes vyWowPop{0%,100%{transform:scale(1)}40%{transform:scale(1.3) rotate(6deg)}70%{transform:scale(.95)}}
      @keyframes vySadCry{0%,100%{transform:translateY(0) rotate(0)}50%{transform:translateY(4px) rotate(-5deg)}}
      @keyframes vyAngryShake{0%,100%{transform:translateX(0) rotate(0)}15%{transform:translateX(-4px) rotate(-6deg)}30%{transform:translateX(5px) rotate(6deg)}45%{transform:translateX(-5px) rotate(-5deg)}60%{transform:translateX(4px) rotate(5deg)}75%{transform:translateX(-3px) rotate(-3deg)}}
      .vy-react-pop button[data-reaction="like"]:hover,.vy-react-pop button[data-reaction="like"].vx-anim{animation:vyLikeBounce .7s ease}
      .vy-react-pop button[data-reaction="love"]:hover,.vy-react-pop button[data-reaction="love"].vx-anim{animation:vyLovePulse .9s ease infinite}
      .vy-react-pop button[data-reaction="haha"]:hover,.vy-react-pop button[data-reaction="haha"].vx-anim{animation:vyHahaGiggle .6s ease infinite}
      .vy-react-pop button[data-reaction="wow"]:hover,.vy-react-pop button[data-reaction="wow"].vx-anim{animation:vyWowPop .7s ease infinite}
      .vy-react-pop button[data-reaction="sad"]:hover,.vy-react-pop button[data-reaction="sad"].vx-anim{animation:vySadCry 1.4s ease infinite}
      .vy-react-pop button[data-reaction="sad"]:hover:after,.vy-react-pop button[data-reaction="sad"].vx-anim:after{top:auto;bottom:6px;left:auto;right:9px;width:6px;height:9px;border-radius:50% 50% 60% 60%;background:#63b9ff;animation:vyTear 1.4s ease infinite}
      @keyframes vyTear{0%{opacity:0;transform:translateY(0)}40%{opacity:1}100%{opacity:0;transform:translateY(12px)}}
      .vy-react-pop button[data-reaction="angry"]:hover,.vy-react-pop button[data-reaction="angry"].vx-anim{animation:vyAngryShake .45s ease infinite}
      .vy-main-react.selected{background:linear-gradient(135deg,rgba(var(--accent-rgb),.22),rgba(var(--accent-rgb),.08));box-shadow:inset 0 0 0 1px rgba(var(--accent-rgb),.4)}

      /* --- Prominent voice comment mic --- */
      .comment-form .voice-comment{width:46px;height:46px;font-size:20px;border-radius:50%;background:var(--accent);color:#fff;
        box-shadow:0 4px 14px rgba(var(--accent-rgb),.45);animation:vyMicPulse 2.6s ease-in-out infinite}
      @keyframes vyMicPulse{0%,100%{transform:scale(1)}50%{transform:scale(1.07)}}

      /* --- Hierarchical settings accordion --- */
      .vy-acc{padding:0;overflow:hidden}
      .vy-acc+.vy-acc{margin-top:12px}
      .vy-acc-head{display:flex;align-items:center;gap:12px;width:100%;padding:15px 16px;background:transparent;color:var(--text);text-align:start}
      .vy-acc-head .vy-acc-ico{width:38px;height:38px;display:grid;place-items:center;border-radius:12px;background:var(--surface2);font-size:19px}
      .vy-acc-head b{flex:1;font-size:15px}
      .vy-acc-head .vy-acc-chev{font-size:20px;color:var(--muted);transition:transform .2s}
      .vy-acc.open .vy-acc-head .vy-acc-chev{transform:rotate(90deg)}
      .vy-acc-body{padding:0 16px;display:none}
      .vy-acc.open .vy-acc-body{display:block;padding-bottom:16px}
      .vy-acc-body h4{margin:14px 0 8px;font-size:14px}
      .vy-progress{height:14px;border-radius:999px;background:var(--surface2);overflow:hidden;margin:10px 0}
      .vy-progress>i{display:block;height:100%;background:linear-gradient(90deg,var(--accent),#9f8bff);transition:width .4s}
      .vy-referral{display:flex;gap:8px;flex-wrap:wrap;margin:8px 0}
      .vy-referral input{flex:1;min-width:0;border:1px solid var(--line);border-radius:10px;background:var(--surface2);color:var(--text);padding:10px}
      .vy-admin-row{padding:10px;border-bottom:1px solid var(--line)}
      .vy-admin-row .vy-social-actions{margin-top:8px}
      .vy-verified-flag{color:#1b9e6b;font-weight:800}

      /* --- Appearance mode cards & sound settings (BATCH 2) --- */
      .vy-mode-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:8px 0}
      .vy-mode-card{display:grid;place-items:center;gap:6px;padding:16px 10px;border-radius:14px;background:var(--surface2);border:2px solid transparent;color:var(--text);font-weight:700;transition:.2s}
      .vy-mode-card span{font-size:26px;line-height:1}
      .vy-mode-card.active{border-color:var(--accent);background:rgba(var(--accent-rgb),.12);color:var(--accent);box-shadow:0 4px 14px rgba(var(--accent-rgb),.18)}
      .vy-sound-pack{display:flex;align-items:center;gap:10px;padding:12px 14px;margin:10px 0;border-radius:14px;background:var(--surface2);border:1px solid var(--line)}
      .vy-sound-pack b{font-size:14px}
      .vy-sound-pack span{flex:1;font-size:12px;color:var(--muted)}
      .vy-sound-pack i{font-style:normal;font-size:11px;font-weight:800;padding:4px 9px;border-radius:999px;background:var(--surface);color:var(--muted)}
      .vy-sound-pack.on{border-color:var(--accent);background:linear-gradient(135deg,rgba(var(--accent-rgb),.16),rgba(var(--accent-rgb),.05))}
      .vy-sound-pack.on i{background:var(--accent);color:#fff}
      .vy-sound-presets{display:flex;flex-wrap:wrap;gap:8px}
      .vy-sound-presets .btn{font-size:12px;padding:8px 12px}
      @media(max-width:700px){.vy-social-stats{gap:12px}.vy-social-stat{min-width:56px}}
    `;
    document.head.appendChild(style);
  }

  /* ------------------------------------------------------------------ */
  /* Referral capture ( ?ref=USER_ID ) and sync                          */
  /* ------------------------------------------------------------------ */
  function captureReferral() {
    try {
      const url = new URL(location.href);
      const ref = url.searchParams.get('ref');
      if (ref && /^[0-9a-fA-F-]{20,}$/.test(ref)) {
        localStorage.setItem('vybora_pending_ref', ref);
        url.searchParams.delete('ref');
        history.replaceState({}, '', url.pathname + (url.searchParams.toString() ? '?' + url.searchParams : '') + url.hash);
      }
    } catch (e) { /* ignore */ }
  }

  async function syncReferral() {
    if (!BR || !BR.state || !BR.state.user) return;
    const ref = localStorage.getItem('vybora_pending_ref');
    if (!ref || ref === BR.state.user.id) return;
    try {
      const doneKey = 'vybora_ref_done_' + BR.state.user.id;
      if (localStorage.getItem(doneKey)) { localStorage.removeItem('vybora_pending_ref'); return; }
      const existing = await BR.api(`/rest/v1/referrals?referrer_id=eq.${encodeURIComponent(ref)}&referred_id=eq.${encodeURIComponent(BR.state.user.id)}&select=id&limit=1`).catch(() => null);
      if (existing === null) return; // table may not exist yet; keep pending
      if (!existing.length) {
        await BR.api('/rest/v1/referrals', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ referrer_id: ref, referred_id: BR.state.user.id }) });
      }
      localStorage.setItem(doneKey, '1');
      localStorage.removeItem('vybora_pending_ref');
    } catch (e) { /* keep pending for a later attempt */ }
  }

  function startReferralSync() {
    clearInterval(refTimer);
    refTimer = setInterval(() => {
      if (!localStorage.getItem('vybora_pending_ref')) { clearInterval(refTimer); refTimer = null; return; }
      syncReferral();
    }, 5000);
    syncReferral();
  }

  async function getReferralCount() {
    if (!BR || !BR.state || !BR.state.user) return null;
    try {
      const rows = await BR.api(`/rest/v1/referrals?referrer_id=eq.${encodeURIComponent(BR.state.user.id)}&select=id&limit=500`);
      return rows.length;
    } catch (e) { return null; }
  }

  async function unlockVerificationIfReady() {
    const count = await getReferralCount();
    if (count === null || count < 100) return count;
    if (BR.state.profile && BR.state.profile.is_verified) return count;
    try {
      await BR.api('/rest/v1/rpc/vybora_admin_set_user_verification_v2', { method: 'POST', body: JSON.stringify({ p_user_id: BR.state.user.id, p_verified: true }) });
    } catch (e) {
      try { await BR.api(`/rest/v1/profiles?id=eq.${encodeURIComponent(BR.state.user.id)}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ is_verified: true }) }); } catch (_) {}
    }
    if (BR.state.profile) BR.state.profile.is_verified = true;
    toast(S('unlocked'));
    return count;
  }

  /* ------------------------------------------------------------------ */
  /* Friends & Following                                                 */
  /* ------------------------------------------------------------------ */
  const ME = () => (BR && BR.state && BR.state.user ? BR.state.user.id : '');
  const F = 'full_name,avatar_url,bio,location,username,is_verified';

  async function profilesByIds(ids) {
    const clean = [...new Set((ids || []).filter(Boolean))];
    if (!clean.length) return new Map();
    const q = clean.map(encodeURIComponent).join(',');
    try {
      const ps = await BR.api(`/rest/v1/profiles?id=in.(${q})&select=id,${F}`);
      return new Map((ps || []).map(p => [p.id, p]));
    } catch (e) {
      try {
        const ps = await BR.api(`/rest/v1/profiles?id=in.(${q})&select=id,full_name,avatar_url`);
        return new Map((ps || []).map(p => [p.id, p]));
      } catch { return new Map(); }
    }
  }

  async function friendRows() {
    const me = ME();
    return BR.api(`/rest/v1/friend_requests?or=(sender_id.eq.${encodeURIComponent(me)},receiver_id.eq.${encodeURIComponent(me)})&select=sender_id,receiver_id,status,id&limit=500`);
  }
  async function followRows(which) {
    const me = ME();
    return which === 'followers'
      ? BR.api(`/rest/v1/follows?following_id=eq.${encodeURIComponent(me)}&select=follower_id,id&limit=500`)
      : BR.api(`/rest/v1/follows?follower_id=eq.${encodeURIComponent(me)}&select=following_id,id&limit=500`);
  }

  async function relationBetween(uid) {
    const me = ME();
    return BR.api(`/rest/v1/friend_requests?or=(and(sender_id.eq.${encodeURIComponent(me)},receiver_id.eq.${encodeURIComponent(uid)}),and(sender_id.eq.${encodeURIComponent(uid)},receiver_id.eq.${encodeURIComponent(me)}))&select=id,sender_id,receiver_id,status&limit=5`).catch(() => []);
  }

  async function sendFriendRequest(uid) {
    const me = ME();
    if (!uid || uid === me) return false;
    // Prevent duplicates and never downgrade an already-accepted friendship.
    const existing = await relationBetween(uid);
    if (Array.isArray(existing) && existing.length) return false;
    await BR.api('/rest/v1/friend_requests', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' }, body: JSON.stringify({ sender_id: me, receiver_id: uid, status: 'pending' }) });
    // Notify the recipient (best-effort — include actor_id when supported by schema).
    BR.api('/rest/v1/notifications', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ recipient_id: uid, actor_id: me, notification_type: 'friend_request', message: 'New friend request' }) })
      .catch(() => BR.api('/rest/v1/notifications', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ recipient_id: uid, notification_type: 'friend_request', message: 'New friend request' }) }))
      .catch(() => {});
    return true;
  }
  async function acceptFriend(id) {
    await BR.api(`/rest/v1/friend_requests?id=eq.${encodeURIComponent(id)}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ status: 'accepted' }) });
  }
  async function removeFriendRequest(id) {
    await BR.api(`/rest/v1/friend_requests?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
  }
  async function followUser(uid) {
    const me = ME();
    if (!uid || uid === me) return;
    await BR.api('/rest/v1/follows', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' }, body: JSON.stringify({ follower_id: me, following_id: uid }) });
  }
  async function unfollowUser(uid) {
    await BR.api(`/rest/v1/follows?follower_id=eq.${encodeURIComponent(ME())}&following_id=eq.${encodeURIComponent(uid)}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
  }

  // Refresh the friends/followers/following counters wherever they are rendered.
  async function refreshCounts() {
    const me = ME();
    if (!me) return;
    const [fr, fol, fing] = await Promise.all([
      friendRows().catch(() => []),
      followRows('followers').catch(() => []),
      followRows('following').catch(() => [])
    ]);
    const set = (id, v) => { const el = $(id); if (el) el.textContent = v; };
    set('vyStatFriends', fr.filter(r => r.status === 'accepted').length);
    set('vyStatFollowers', fol.length);
    set('vyStatFollowing', fing.length);
  }

  function actionBtn(attrs, label, extra = '') {
    const a = Object.entries(attrs).map(([k, v]) => `${k}="${esc(v)}"`).join(' ');
    return `<button type="button" class="${extra}" ${a}>${esc(label)}</button>`;
  }

  function personRow(p, actionsHtml) {
    const badge = BR.vyBadgeIf ? BR.vyBadgeIf(p) : '';
    return `<div class="vy-social-row">${BR.vyAvatar(p.avatar_url, p.full_name, p.id)}
      <div class="meta">${BR.vyProfileLink(p.id, `<b>${esc(p.full_name || p.username || 'VYBORA User')}</b>`)}${badge}<small class="muted">${esc(p.bio ? p.bio.slice(0, 60) : (p.location || ''))}</small></div>
      <div class="vy-social-actions">${actionsHtml}</div></div>`;
  }

  async function renderFriendsTab(tab) {
    const panel = $('vySocialPanel');
    if (!panel) return;
    panel.innerHTML = `<div class="empty">${esc(S('loading'))}</div>`;
    const me = ME();
    try {
      if (tab === 'discover') {
        const rows = await BR.api(`/rest/v1/profiles?id=neq.${encodeURIComponent(me)}&select=id,${F}&limit=30`).catch(() => []);
        panel.innerHTML = rows.map(p => personRow(p, actionBtn({ 'data-vx-add': p.id }, S('addFriend'), 'btn'))).join('') || `<div class="empty">${esc(S('noPeople'))}</div>`;
        return;
      }
      if (tab === 'requests') {
        const rows = await BR.api(`/rest/v1/friend_requests?receiver_id=eq.${encodeURIComponent(me)}&status=eq.pending&select=id,sender_id&limit=200`).catch(() => []);
        const outgoing = await BR.api(`/rest/v1/friend_requests?sender_id=eq.${encodeURIComponent(me)}&status=eq.pending&select=id,receiver_id&limit=200`).catch(() => []);
        const map = await profilesByIds([...rows.map(r => r.sender_id), ...outgoing.map(r => r.receiver_id)]);
        const inc = rows.map(r => personRow(map.get(r.sender_id) || { id: r.sender_id }, actionBtn({ 'data-vx-accept': r.id }, S('accept'), 'btn') + actionBtn({ 'data-vx-remove-req': r.id }, S('decline'), 'btn ghost'))).join('');
        const out = outgoing.map(r => personRow(map.get(r.receiver_id) || { id: r.receiver_id }, `<span class="muted small">${esc(S('requestSent'))}</span> ` + actionBtn({ 'data-vx-remove-req': r.id }, S('cancel'), 'btn ghost'))).join('');
        panel.innerHTML = `<h4>${esc(S('incoming'))}</h4>${inc || `<div class="small muted">${esc(S('noRequests'))}</div>`}<h4>${esc(S('outgoing'))}</h4>${out || `<div class="small muted">${esc(S('noRequests'))}</div>`}`;
        return;
      }
      if (tab === 'friends') {
        const rows = await friendRows();
        const accepted = rows.filter(r => r.status === 'accepted');
        const ids = accepted.map(r => r.sender_id === me ? r.receiver_id : r.sender_id);
        const map = await profilesByIds(ids);
        panel.innerHTML = ids.map(id => personRow(map.get(id) || { id }, actionBtn({ 'data-vx-unfriend': accepted.find(r => (r.sender_id === id || r.receiver_id === id)).id }, S('unfriend'), 'btn ghost') + actionBtn({ 'data-vx-msg': id }, S('message'), 'btn secondary'))).join('') || `<div class="empty">${esc(S('noFriends'))}</div>`;
        return;
      }
      if (tab === 'following' || tab === 'followers') {
        const rows = await followRows(tab);
        const ids = rows.map(r => tab === 'followers' ? r.follower_id : r.following_id);
        const map = await profilesByIds(ids);
        panel.innerHTML = ids.map(id => personRow(map.get(id) || { id }, actionBtn({ 'data-vx-msg': id }, S('message'), 'btn secondary') + (tab === 'following' ? actionBtn({ 'data-vx-unfollow': id }, S('unfollow'), 'btn ghost') : ''))).join('') || `<div class="empty">${esc(tab === 'following' ? S('noFollowing') : S('noFollowers'))}</div>`;
        return;
      }
    } catch (e) {
      panel.innerHTML = `<div class="empty">${esc(e.message)}</div>`;
    }
  }

  let friendsTab = 'friends';

  async function loadPeople() {
    const page = $('friendsPage');
    if (!page) return;
    const me = ME();
    page.innerHTML = `<div class="page-head"><h2>${esc(S('friends'))}</h2><button class="btn secondary" id="refreshPeople">↻</button></div>
      <div class="card right-card">
        <div class="vy-social-stats">
          <div class="vy-social-stat" data-vx-tab="friends"><b id="vyStatFriends">–</b><span>${esc(S('friendsCount'))}</span></div>
          <div class="vy-social-stat" data-vx-tab="followers"><b id="vyStatFollowers">–</b><span>${esc(S('followers'))}</span></div>
          <div class="vy-social-stat" data-vx-tab="following"><b id="vyStatFollowing">–</b><span>${esc(S('following'))}</span></div>
        </div>
        <div class="vy-social-tabs">
          ${['friends', 'requests', 'following', 'followers', 'discover'].map(t => `<button type="button" data-vx-tab="${t}" class="${t === friendsTab ? 'active' : ''}">${esc(S(t))}</button>`).join('')}
        </div>
        <div id="vySocialPanel"></div>
      </div>`;
    $('refreshPeople').onclick = () => loadPeople();
    page.querySelectorAll('[data-vx-tab]').forEach(b => b.onclick = () => {
      friendsTab = b.dataset.vxTab;
      page.querySelectorAll('.vy-social-tabs [data-vx-tab]').forEach(x => x.classList.toggle('active', x === b));
      renderFriendsTab(friendsTab);
    });
    // counts
    Promise.allSettled([
      friendRows().then(rows => { if ($('vyStatFriends')) $('vyStatFriends').textContent = rows.filter(r => r.status === 'accepted').length; }).catch(() => {}),
      followRows('followers').then(rows => { if ($('vyStatFollowers')) $('vyStatFollowers').textContent = rows.length; }).catch(() => {}),
      followRows('following').then(rows => { if ($('vyStatFollowing')) $('vyStatFollowing').textContent = rows.length; }).catch(() => {})
    ]);
    await renderFriendsTab(friendsTab);
  }

  /* Delegated actions for the friends page + discover */
  document__actions();

  function document__actions() {
    if (window.__vySocialActionsBound) return;
    window.__vySocialActionsBound = true;
    document.addEventListener('click', async (e) => {
      const t = e.target.closest('[data-vx-add],[data-vx-accept],[data-vx-remove-req],[data-vx-unfriend],[data-vx-msg],[data-vx-unfollow],[data-vx-stranger-follow],[data-vx-stranger-unfollow]');
      if (!t || t.disabled) return;
      e.preventDefault();
      const d = t.dataset;
      try {
        if (d.vxAdd) {
          const created = await sendFriendRequest(d.vxAdd);
          t.outerHTML = `<span class="muted small">${esc(S('requestSent'))}</span>`;
          if (created) toast(S('requestSent'));
          await refreshCounts();
        }
        else if (d.vxAccept) { await acceptFriend(d.vxAccept); await loadPeople(); await refreshCounts(); }
        else if (d.vxRemoveReq) { await removeFriendRequest(d.vxRemoveReq); await loadPeople(); await refreshCounts(); }
        else if (d.vxUnfriend) { await removeFriendRequest(d.vxUnfriend); await loadPeople(); await refreshCounts(); }
        else if (d.vxUnfollow) { await unfollowUser(d.vxUnfollow); await loadPeople(); await refreshCounts(); }
        else if (d.vxStrangerFollow) { await followUser(d.vxStrangerFollow); await renderProfileActions(BR.state.viewingProfile); await refreshCounts(); }
        else if (d.vxStrangerUnfollow) { await unfollowUser(d.vxStrangerUnfollow); await renderProfileActions(BR.state.viewingProfile); await refreshCounts(); }
        else if (d.vxMsg) { await openDM(d.vxMsg, d.name || t.closest('.vy-social-row')?.querySelector('b')?.textContent || S('message')); }
      } catch (err) { toast(err.message); }
    });
  }

  /* ------------------------------------------------------------------ */
  /* Direct message (Message button)                                     */
  /* ------------------------------------------------------------------ */
  async function openDM(uid, name) {
    if (!uid) return;
    try {
      const r = await BR.api('/rest/v1/rpc/vy_b1_open_personal_dm', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ p_target_user_id: uid }) });
      if (r && r.ok !== false) {
        const cid = r.cid || r.conversation_id || r.id || null;
        if (cid) {
          if (window.VYBORA_B1_NOTIFICATIONS && typeof window.VYBORA_B1_NOTIFICATIONS.exitStageModeClean === 'function') window.VYBORA_B1_NOTIFICATIONS.exitStageModeClean();
          BR.navigate('messages');
          openChatCompat(cid, name);
          return;
        }
      }
      const mine = await BR.api(`/rest/v1/conversation_members?user_id=eq.${encodeURIComponent(ME())}&select=conversation_id`);
      for (const m of mine) {
        const cid = m.conversation_id;
        if (!cid) continue;
        const members = await BR.api(`/rest/v1/conversation_members?conversation_id=eq.${encodeURIComponent(cid)}&select=user_id`).catch(() => []);
        const ids = members.map(x => x.user_id);
        if (ids.includes(uid) && ids.length <= 2) { BR.navigate('messages'); openChatCompat(cid, name); return; }
      }
      const created = await BR.api('/rest/v1/conversations', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ title: name || 'DM', identity_kind: 'personal', created_by: ME(), created_by_identity: 'personal' }) });
      const conv = Array.isArray(created) ? created[0] : created;
      const cid = conv && conv.id;
      if (!cid) throw new Error('Could not start conversation');
      await BR.api('/rest/v1/conversation_members', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' }, body: JSON.stringify([{ conversation_id: cid, user_id: ME() }, { conversation_id: cid, user_id: uid }]) });
      BR.navigate('messages');
      openChatCompat(cid, name);
    } catch (e) { toast(e.message); }
  }
  function openChatCompat(id, title) { if (BR.openChat) BR.openChat(id, title || S('message')); }

  /* ------------------------------------------------------------------ */
  /* Profile action buttons (Add Friend / Follow / Message)              */
  /* ------------------------------------------------------------------ */
  async function renderProfileActions(profile) {
    if (window.VYBORA_V55_UX && window.VYBORA_V55_UX.installed) {
      $('vyProfileActions')?.remove();
      return;
    }
    const page = $('profilePage');
    if (!page || !profile) return;
    const info = page.querySelector('.profile-info');
    if (!info) return;
    let box = $('vyProfileActions');
    if (!box) { box = document.createElement('div'); box.id = 'vyProfileActions'; box.className = 'vy-profile-actions'; info.append(box); }
    box.innerHTML = `<span class="muted small">${esc(S('loading'))}</span>`;
    const uid = profile.id;
    try {
      const [relation, following] = await Promise.all([
        BR.api(`/rest/v1/friend_requests?or=(and(sender_id.eq.${encodeURIComponent(ME())},receiver_id.eq.${encodeURIComponent(uid)}),and(sender_id.eq.${encodeURIComponent(uid)},receiver_id.eq.${encodeURIComponent(ME())}))&select=id,sender_id,receiver_id,status&limit=5`).catch(() => []),
        BR.api(`/rest/v1/follows?follower_id=eq.${encodeURIComponent(ME())}&following_id=eq.${encodeURIComponent(uid)}&select=id&limit=1`).catch(() => [])
      ]);
      const accepted = relation.find(r => r.status === 'accepted');
      const outgoing = relation.find(r => r.sender_id === ME() && r.status === 'pending');
      const incoming = relation.find(r => r.receiver_id === ME() && r.status === 'pending');
      let friendBtn = '';
      if (accepted) friendBtn = actionBtn({ 'data-vx-unfriend': accepted.id }, S('mutualFriends'), 'btn secondary');
      else if (outgoing) friendBtn = `<span class="btn secondary" style="opacity:.7">${esc(S('requestSent'))}</span>`;
      else if (incoming) friendBtn = actionBtn({ 'data-vx-accept': incoming.id }, S('accept'), 'btn') + actionBtn({ 'data-vx-remove-req': incoming.id }, S('decline'), 'btn ghost');
      else friendBtn = actionBtn({ 'data-vx-add': uid }, S('addFriend'), 'btn');
      const followBtn = following.length
        ? actionBtn({ 'data-vx-stranger-unfollow': uid }, S('followingBtn'), 'btn secondary')
        : actionBtn({ 'data-vx-stranger-follow': uid }, S('follow'), 'btn secondary');
      const msgBtn = actionBtn({ 'data-vx-msg': uid }, S('message'), 'btn');
      box.innerHTML = friendBtn + followBtn + msgBtn;
    } catch (e) {
      box.innerHTML = actionBtn({ 'data-vx-msg': uid }, S('message'), 'btn');
    }
  }

  /* ------------------------------------------------------------------ */
  /* Reaction animations trigger (hover / press)                         */
  /* ------------------------------------------------------------------ */
  function bindReactionAnimations() {
    const run = el => { if (!el) return; el.classList.remove('vx-anim'); void el.offsetWidth; el.classList.add('vx-anim'); };
    document.addEventListener('pointerover', e => { const b = e.target.closest('.vy-react-pop button[data-reaction]'); if (b) run(b); }, true);
    document.addEventListener('pointerdown', e => { const b = e.target.closest('.vy-react-pop button[data-reaction]'); if (b) run(b); }, true);
  }

  /* ------------------------------------------------------------------ */
  /* Account verification section (referral link + progress bar)         */
  /* ------------------------------------------------------------------ */
  function referralLink() {
    return `${location.origin}${location.pathname}?ref=${BR.state.user.id}`;
  }

  async function renderVerificationSection(body) {
    const link = referralLink();
    body.innerHTML = `
      <p class="small muted">${esc(S('verifyNote'))}</p>
      <label class="small muted">${esc(S('referralLink'))}</label>
      <div class="vy-referral"><input id="vyRefLink" readonly value="${esc(link)}"><button type="button" class="btn secondary" id="vyRefCopy">${esc(S('copy'))}</button></div>
      <div class="vy-progress"><i id="vyRefBar" style="width:0%"></i></div>
      <div id="vyRefText" class="small muted">${esc(S('loading'))}</div>`;
    $('vyRefCopy').onclick = () => { navigator.clipboard?.writeText(link).then(() => toast(S('copy'))).catch(() => {}); };
    const count = await getReferralCount();
    if (count === null) { $('vyRefText').textContent = S('unavailable'); return; }
    const pct = Math.min(100, Math.round(count / 100 * 100));
    $('vyRefBar').style.width = pct + '%';
    $('vyRefText').innerHTML = pct >= 100
      ? `${BR.vyBadgeHTML ? BR.vyBadgeHTML() : ''}<span class="vy-verified-flag">${esc(S('unlocked'))}</span>`
      : `<b>${count} / 100</b> ${esc(S('invited'))} · ${esc(S('progress'))} ${pct}%${count < 100 ? ` · <b>${100 - count}</b> ${esc(S('needMore'))}` : ''}`;
    if (count >= 100) unlockVerificationIfReady();
  }

  /* ------------------------------------------------------------------ */
  /* Admin panel (new signups + reports + verification requests)         */
  /* ------------------------------------------------------------------ */
  function isAdmin() { return BR && BR.isAdmin && BR.isAdmin(); }

  async function renderAdminSection(body) {
    body.innerHTML = `<div class="empty">${esc(S('loading'))}</div>`;
    const [reports, signups, requests] = await Promise.allSettled([
      BR.api('/rest/v1/reports?select=id,target_type,target_id,reason,status&status=eq.pending&order=created_at.desc&limit=30'),
      BR.api('/rest/v1/profiles?select=id,full_name,created_at,is_verified&order=created_at.desc&limit=15'),
      BR.api('/rest/v1/verification_requests?select=id,user_id,reason,status&status=eq.pending&order=created_at.desc&limit=20')
    ]);
    const r = reports.status === 'fulfilled' ? reports.value : [];
    const s = signups.status === 'fulfilled' ? signups.value : [];
    const v = requests.status === 'fulfilled' ? requests.value : [];
    body.innerHTML = `
      <h4>🚩 ${esc(S('reports'))} (${r.length})</h4>
      ${r.map(x => `<div class="vy-admin-row"><b>${esc(x.target_type)} · ${esc(x.target_id)}</b><p class="small muted">${esc(x.reason || '')}</p><div class="vy-social-actions"><button type="button" class="btn secondary" data-vx-report-done="${esc(x.id)}">${esc(S('reviewed'))}</button></div></div>`).join('') || `<div class="small muted">${esc(S('empty'))}</div>`}
      <h4>✓ ${esc(S('verifyRequests'))} (${v.length})</h4>
      ${v.map(x => `<div class="vy-admin-row"><b>${esc(x.user_id)}</b><p class="small muted">${esc(x.reason || '')}</p><div class="vy-social-actions"><button type="button" class="btn" data-vx-vreq="${esc(x.id)}" data-approve="1">${esc(S('approve'))}</button><button type="button" class="btn ghost" data-vx-vreq="${esc(x.id)}" data-approve="0">${esc(S('reject'))}</button></div></div>`).join('') || `<div class="small muted">${esc(S('empty'))}</div>`}
      <h4>👤 ${esc(S('newSignups'))} (${s.length})</h4>
      ${s.map(u => `<div class="vy-admin-row"><b>${esc(u.full_name || u.id)}</b> ${u.is_verified ? (BR.vyBadgeHTML ? BR.vyBadgeHTML() : '') : ''}<div class="small muted">${u.created_at ? new Date(u.created_at).toLocaleDateString() : ''}</div></div>`).join('') || `<div class="small muted">${esc(S('empty'))}</div>`}`;
    body.querySelectorAll('[data-vx-report-done]').forEach(b => b.onclick = async () => {
      try { await BR.api(`/rest/v1/reports?id=eq.${encodeURIComponent(b.dataset.vxReportDone)}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ status: 'reviewed', reviewed_by: ME(), reviewed_at: new Date().toISOString() }) }); b.closest('.vy-admin-row').remove(); }
      catch (e) { toast(e.message); }
    });
    body.querySelectorAll('[data-vx-vreq]').forEach(b => b.onclick = async () => {
      try { await BR.api('/rest/v1/rpc/vybora_admin_review_verification_v2', { method: 'POST', body: JSON.stringify({ p_request_id: Number(b.dataset.vxVreq), p_approve: b.dataset.approve === '1' }) }); b.closest('.vy-admin-row').remove(); }
      catch (e) { toast(e.message); }
    });
  }

  /* ------------------------------------------------------------------ */
  /* Hierarchical settings (expandable sections + toggles)               */
  /* ------------------------------------------------------------------ */
  function toggle(key, label, checked) {
    return `<label class="vy-toggle-row"><span>${esc(label)}</span><input type="checkbox" data-vx-pref="${esc(key)}" ${checked ? 'checked' : ''}><i></i></label>`;
  }
  function section(id, icon, title, open) {
    return `<div class="vy-acc card ${open ? 'open' : ''}" data-vx-acc="${id}">
      <button type="button" class="vy-acc-head"><span class="vy-acc-ico">${icon}</span><b>${esc(title)}</b><span class="vy-acc-chev">›</span></button>
      <div class="vy-acc-body" id="vyAccBody_${id}"></div></div>`;
  }

  /* ---------------- Dedicated settings sub-pages (BATCH 2) ---------------- */
  const LANG_LIST = [
    ['ar', 'العربية'], ['en', 'English'], ['fr', 'Français'], ['tr', 'Türkçe'], ['es', 'Español'],
    ['de', 'Deutsch'], ['it', 'Italiano'], ['pt', 'Português'], ['ru', 'Русский'], ['id', 'Bahasa Indonesia'],
    ['hi', 'हिन्दी'], ['ur', 'اردو'], ['zh', '中文'], ['ja', '日本語'], ['ko', '한국어']
  ];
  const SOUND_PRESETS = [
    ['message_received', 'soundPresetMsgRecv'], ['message_sent', 'soundPresetMsgSent'],
    ['reaction', 'soundPresetReaction'], ['comment', 'soundPresetComment'], ['publish', 'soundPresetPublish'],
    ['friend_request', 'soundPresetFriend'], ['notification', 'soundPresetNotif'], ['success', 'soundPresetSuccess']
  ];
  const SUB_TITLES = { language: 'language', appearance: 'appearance', notifications: 'notifications', sound: 'soundSettings', privacy: 'privacy', personal: 'personal', password: 'password', account: 'account', verification: 'verification', admin: 'admin', logout: 'logoutSection', help: 'help' };

  const crystalOn = () => !!(window.VYBORA_CRYSTAL && window.VYBORA_CRYSTAL.isOn && window.VYBORA_CRYSTAL.isOn());
  const playSnd = (name) => { try { if (window.VYBORA_SOUNDS) window.VYBORA_SOUNDS.play(name); } catch (e) {} };

  function subHead(title) {
    return `<div class="page-head"><button class="iconbtn" id="vySetBack" aria-label="${esc(S('back'))}" type="button">←</button><h2>${esc(title)}</h2></div>`;
  }
  function tileBtn(id, icon, label, desc = '') {
    return `<button type="button" class="vy-settings-tile" data-vx-sub="${id}"><span class="vy-settings-icon">${icon}</span><span class="vy-settings-tile-text"><b>${esc(label)}</b>${desc ? `<small>${esc(desc)}</small>` : ''}</span><span class="vy-settings-arrow">‹</span></button>`;
  }
  function bindPrefs(scope, after) {
    scope.querySelectorAll('[data-vx-pref]').forEach(x => x.onchange = () => {
      localStorage.setItem('vy_' + x.dataset.vxPref, x.checked ? '1' : '0');
      if (after) after(x);
      syncPrefs();
    });
  }
  function rerender(sub) { const page = $('settingsPage'); if (page) page.dataset.subpage = sub; vySettingsUI(); }

  function bindSaveButton(btn, fn) {
    if (!btn) return;
    btn.onclick = async () => {
      if (btn.disabled) return;
      const orig = btn.textContent;
      btn.disabled = true;
      btn.textContent = S('saving');
      try {
        await fn();
        playSnd('success');
        toast(S('savedOk'));
      } catch (e) {
        toast(e.message);
      } finally {
        btn.disabled = false;
        btn.textContent = orig;
      }
    };
  }

  async function patchProfileResilient(payload) {
    if (!ME() || !Object.keys(payload).length) return;
    let bodyObj = { ...payload };
    for (let i = 0; i < 6; i++) {
      try {
        await BR.api(`/rest/v1/profiles?id=eq.${encodeURIComponent(ME())}`, {
          method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(bodyObj)
        });
        BR.state.profile = { ...(BR.state.profile || {}), ...bodyObj };
        if (typeof BR.invalidateCache === 'function') BR.invalidateCache();
        return;
      } catch (err) {
        const msg = String(err && err.message || '');
        const m = msg.match(/column\s+"?([a-zA-Z0-9_]+)"?\s+of|Could not find the '([a-zA-Z0-9_]+)' column/i);
        const col = m && (m[1] || m[2]);
        if (col && col in bodyObj) { delete bodyObj[col]; if (!Object.keys(bodyObj).length) return; continue; }
        throw err;
      }
    }
  }

  function renderSub(sub, body) {
    if (!body) return;
    if (sub === 'language') {
      body.innerHTML = `<p class="small muted">${esc(S('languageNote'))}</p>
        <div class="vy-lang-grid">${LANG_LIST.map(([c, n]) => `<button type="button" class="vy-lang-btn ${c === BR.state.lang ? 'active' : ''}" data-lang="${c}"><span class="vy-lang-native">${esc(n)}</span><small>${esc(c.toUpperCase())}</small></button>`).join('')}</div>
        <div style="margin-top:14px"><button type="button" class="btn" id="vyLangSave" style="width:100%">${esc(S('save'))}</button></div>`;
      body.querySelectorAll('[data-lang]').forEach(b => b.onclick = () => {
        localStorage.setItem('vybora_lang_manual', '1');
        if (BR.setLanguage) BR.setLanguage(b.dataset.lang);
        rerender('language');
      });
      bindSaveButton($('vyLangSave'), () => patchProfileResilient({ preferred_lang: BR.state.lang }));
      return;
    }
    if (sub === 'appearance') {
      const on = crystalOn();
      body.innerHTML = `<p class="small muted">${esc(S('appearanceNote'))}</p>
        <h4>${esc(S('mode'))}</h4>
        <div class="vy-mode-grid">
          <button type="button" class="vy-mode-card ${!on ? 'active' : ''}" data-mode="normal"><span>🪟</span><b>${esc(S('normalMode'))}</b></button>
          <button type="button" class="vy-mode-card ${on ? 'active' : ''}" data-mode="crystal"><span>💎</span><b>${esc(S('crystalMode'))}</b></button>
        </div>
        <p class="small muted" id="vyModeNote">${esc(on ? S('crystalOnNote') : S('crystalOffNote'))}</p>
        <h4>${esc(S('theme'))}</h4>
        <div class="field"><select id="vySetTheme"><option value="light">${esc(S('light'))}</option><option value="dark">${esc(S('dark'))}</option><option value="system">${esc(S('auto'))}</option></select></div>
        <h4>${esc(S('accent'))}</h4>
        <div class="swatches" id="vySetSwatches"></div>
        <input type="color" id="vySetColor" class="color-input" value="${esc(BR.state.accent)}">
        <div style="margin-top:14px"><button type="button" class="btn" id="vyAppSaveBtn" style="width:100%">${esc(S('save'))}</button></div>`;
      body.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => {
        const want = b.dataset.mode === 'crystal';
        if (window.VYBORA_CRYSTAL) window.VYBORA_CRYSTAL.toggle(want);
        else playSnd(want ? 'crystal_on' : 'toggle_off');
        rerender('appearance');
      });
      $('vySetTheme').value = BR.state.theme;
      $('vySetTheme').onchange = e => BR.themeApply(e.target.value);
      const colors = ['#7257e8', '#1877f2', '#07966f', '#ed7b35', '#e64d91', '#13a7bd', '#bd4b39', '#273449'];
      $('vySetSwatches').innerHTML = colors.map(c => `<button type="button" class="swatch ${c === BR.state.accent ? 'active' : ''}" data-color="${c}" style="background:${c}"></button>`).join('');
      $('vySetSwatches').querySelectorAll('button').forEach(b => b.onclick = () => { BR.colorApply(b.dataset.color); $('vySetColor').value = b.dataset.color; $('vySetSwatches').querySelectorAll('button').forEach(x => x.classList.toggle('active', x === b)); });
      $('vySetColor').oninput = e => BR.colorApply(e.target.value);
      bindSaveButton($('vyAppSaveBtn'), async () => {
        localStorage.setItem('vybora_theme', BR.state.theme);
        localStorage.setItem('vybora_accent', BR.state.accent);
        await patchProfileResilient({ theme_mode: BR.state.theme, accent_color: BR.state.accent, crystal_mode: crystalOn() });
      });
      return;
    }
    if (sub === 'notifications') {
      body.innerHTML = `${toggle('notifications_enabled', S('notifMaster'), localStorage.getItem('vy_notifications_enabled') !== '0')}
        ${toggle('comment_notifications_enabled', S('commentNotifs'), localStorage.getItem('vy_comment_notifications_enabled') !== '0')}
        ${toggle('notification_sounds_enabled', S('soundTone'), localStorage.getItem('vy_notification_sounds_enabled') !== '0')}
        <div style="margin-top:14px"><button type="button" class="btn" id="vyNotifSaveBtn" style="width:100%">${esc(S('save'))}</button></div>`;
      bindPrefs(body);
      bindSaveButton($('vyNotifSaveBtn'), () => syncPrefs(true));
      return;
    }
    if (sub === 'sound') {
      const pack = crystalOn();
      const vols = window.VYBORA_SOUNDS ? Math.round(window.VYBORA_SOUNDS.volume() * 100) : 60;
      body.innerHTML = `<p class="small muted">${esc(S('soundNote'))}</p>
        ${toggle('sounds_enabled', S('masterSound'), localStorage.getItem('vy_sounds_enabled') !== '0')}
        <div class="field"><label>${esc(S('volume'))}</label><input type="range" id="vySoundVol" min="0" max="100" value="${vols}" style="width:100%"></div>
        <div class="vy-sound-pack ${pack ? 'on' : ''}"><b>💎 ${esc(S('crystalPack'))}</b><span>${esc(S('crystalPackNote'))}</span><i>${pack ? 'ON' : 'AUTO'}</i></div>
        <h4>${esc(S('presets'))}</h4>
        <div class="vy-sound-presets">${SOUND_PRESETS.map(([k, label]) => `<button type="button" class="btn secondary" data-snd="${k}">▶ ${esc(S(label))}</button>`).join('')}</div>
        <div style="margin-top:14px"><button type="button" class="btn" id="vySoundSaveBtn" style="width:100%">${esc(S('save'))}</button></div>`;
      bindPrefs(body, x => { if (x.dataset.vxPref === 'sounds_enabled') playSnd(x.checked ? 'toggle_on' : 'toggle_off'); });
      if ($('vySoundVol')) $('vySoundVol').oninput = e => { if (window.VYBORA_SOUNDS) window.VYBORA_SOUNDS.setVolume(Number(e.target.value) / 100); };
      body.querySelectorAll('[data-snd]').forEach(b => b.onclick = () => playSnd(b.dataset.snd));
      bindSaveButton($('vySoundSaveBtn'), () => syncPrefs(true));
      return;
    }
    if (sub === 'privacy') {
      body.innerHTML = `${toggle('account_locked', S('lockProfile'), localStorage.getItem('vy_account_locked') === '1')}
        ${toggle('show_activity', S('showActivity'), localStorage.getItem('vy_show_activity') !== '0')}
        <div style="margin-top:14px"><button type="button" class="btn" id="vyPrivPrefsSaveBtn" style="width:100%">${esc(S('save'))}</button></div>
        <h4 style="margin-top:16px">${esc(S('blocked'))}</h4><div id="vyPrivBlocked" class="small muted">${esc(S('loading'))}</div>`;
      bindPrefs(body);
      bindSaveButton($('vyPrivPrefsSaveBtn'), () => syncPrefs(true));
      renderBlocked();
      return;
    }
    if (sub === 'personal') {
      body.innerHTML = `<div class="field"><label>${esc(S('nameLocked'))}</label><input id="vyPrivName" value="${esc(BR.state.profile?.full_name || '')}"></div>
        <div class="field"><label>${esc(S('email'))}</label><input id="vyPrivEmail" type="email" value="${esc(BR.state.user?.email || '')}"></div>
        <div class="field"><label>${esc(S('phone'))}</label><input id="vyPrivPhone" value="${esc(BR.state.user?.phone || '')}"></div>
        <button type="button" class="btn" id="vyPrivSave">${esc(S('save'))}</button>`;
      $('vyPrivSave').onclick = savePersonal;
      return;
    }
  const SVG_EYE_OPEN = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';
  const SVG_EYE_SLASH = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3 3 18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.9 5.2A11 11 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-4 4.8M6.2 6.2C3.5 8 2 12 2 12s3.5 7 10 7a10 10 0 0 0 3-.5"/></svg>';
  function bindPwdToggles(root) {
    if (!root) return;
    root.querySelectorAll('.vy-set-eye').forEach(btn => {
      btn.innerHTML = SVG_EYE_SLASH;
      btn.onclick = () => {
        const inp = $(btn.dataset.for);
        if (!inp) return;
        const show = inp.type === 'password';
        inp.type = show ? 'text' : 'password';
        btn.innerHTML = show ? SVG_EYE_OPEN : SVG_EYE_SLASH;
      };
    });
  }

  if (sub === 'password') {
      const forgotLabel = ({ ar: 'نسيت كلمة المرور؟', fr: 'Mot de passe oublié ?', tr: 'Şifremi unuttum?', en: 'Forgot password?' }[L()] || 'Forgot password?');
      body.innerHTML = `<div class="field"><div class="password-wrap"><input id="vyPrivCur" type="password" value="" autocomplete="new-password" placeholder="${esc(S('currentPassword'))}" readonly onfocus="this.removeAttribute('readonly')"><button type="button" class="eye vy-set-eye" data-for="vyPrivCur" aria-label="Show password"></button></div></div>
        <div class="field"><div class="password-wrap"><input id="vyPrivNew" type="password" value="" autocomplete="new-password" placeholder="${esc(S('newPassword'))}"><button type="button" class="eye vy-set-eye" data-for="vyPrivNew" aria-label="Show password"></button></div></div>
        <div class="field"><div class="password-wrap"><input id="vyPrivConfirm" type="password" value="" autocomplete="new-password" placeholder="${esc(S('confirmPassword'))}"><button type="button" class="eye vy-set-eye" data-for="vyPrivConfirm" aria-label="Show password"></button></div></div>
        <button type="button" class="btn" id="vyPrivPass">${esc(S('changePassword'))}</button>
        <div style="margin-top:10px;text-align:center"><button type="button" id="vyPrivForgotBtn" class="tool" style="display:inline-flex;margin:0 auto;color:var(--accent,#7257e8);font-size:13px">${esc(forgotLabel)}</button></div>`;
      bindPwdToggles(body);
      $('vyPrivPass').onclick = changePassword;
      $('vyPrivForgotBtn').onclick = () => {
        const pre = BR.state?.profile?.base_email || BR.state?.user?.email || '';
        if (window.VYBORA_AUTH_RECOVERY?.open) window.VYBORA_AUTH_RECOVERY.open(pre);
      };
      return;
    }
    if (sub === 'account') {
      body.innerHTML = `<div class="field"><select id="vyPrivReason"><option value="">—</option><option>${esc('Privacy')}</option><option>${esc('Notifications')}</option><option>${esc('Taking a break')}</option><option>${esc('Other')}</option></select></div>
        <div class="field"><div class="password-wrap"><input id="vyPrivAccPass" type="password" value="" autocomplete="new-password" placeholder="${esc(S('manualPassword'))}" readonly onfocus="this.removeAttribute('readonly')"><button type="button" class="eye vy-set-eye" data-for="vyPrivAccPass" aria-label="Show password"></button></div></div>
        <button type="button" class="btn secondary" id="vyPrivDeactivate">${esc(S('deactivate'))}</button>
        <button type="button" class="btn danger" id="vyPrivDelete">${esc(S('delete'))}</button>`;
      bindPwdToggles(body);
      $('vyPrivDeactivate').onclick = () => secureAccountAction('deactivate');
      $('vyPrivDelete').onclick = () => secureAccountAction('delete');
      return;
    }
    if (sub === 'verification') { renderVerificationSection(body); return; }
    if (sub === 'admin') { renderAdminSection(body); return; }
    if (sub === 'logout') {
      const quickSaved = localStorage.getItem('vy_quick_login_consent') === 'yes';
      body.innerHTML = `<button type="button" class="btn danger" id="vyLogoutBtn" style="width:100%">${esc(S('logout'))}</button>
        <div class="vy-toggle-row" style="margin-top:10px"><span>${esc(S('saveOneTap'))}</span><input type="checkbox" id="vyOneTap" ${quickSaved ? 'checked disabled' : ''}><i></i></div>
        <p class="small muted">${quickSaved ? esc(S('oneTapSaved')) : ''}</p>`;
      $('vyLogoutBtn').onclick = () => { if (BR.vyLogout) BR.vyLogout(); else toast(S('logout')); };
      if (!quickSaved && $('vyOneTap')) $('vyOneTap').onchange = e => {
        if (e.target.checked) { localStorage.setItem('vy_quick_login_consent', 'yes'); localStorage.setItem('vybora_quick_login', JSON.stringify({ refresh_token: BR.state.session?.refresh_token, email: BR.state.user?.email })); toast(S('saveOneTap')); }
        else { localStorage.removeItem('vy_quick_login_consent'); localStorage.removeItem('vybora_quick_login'); }
      };
      return;
    }
    if (sub === 'help') {
      body.innerHTML = `<details><summary>${esc('VYBORA user guide')}</summary><p class="small muted">${esc('Friends, Following, Posts, Comments and Settings are all available from the navigation.')}</p></details>
        <button type="button" class="btn secondary" id="vySupportBtn">${esc(S('support'))}</button>`;
      $('vySupportBtn').onclick = () => toast(S('support'));
      return;
    }
  }

  function vySettingsUI() {
    const page = $('settingsPage');
    if (!page || !BR.state.user) return;
    const sub = page.dataset.subpage || 'root';
    if (sub === 'root') {
      page.innerHTML = subHead(S('settings')) + `<div class="card right-card">
        <h3>${esc(S('general'))}</h3>
        ${tileBtn('appearance', '🎨', S('appearance'))}
        ${tileBtn('language', '🌐', S('language'))}
        ${tileBtn('notifications', '🔔', S('notifications'))}
        ${tileBtn('sound', '🔊', S('soundSettings'))}
        <hr><h3>${esc(S('private'))}</h3>
        ${tileBtn('personal', '👤', S('personal'))}
        ${tileBtn('password', '🔐', S('password'))}
        ${tileBtn('privacy', '🛡️', S('privacy'))}
        ${tileBtn('verification', '✓', S('verification'))}
        ${tileBtn('account', '⚠️', S('account'))}
        ${isAdmin() ? tileBtn('admin', '🛡️', S('admin')) : ''}
        <hr><button type="button" class="btn danger" id="vyLogoutStart" style="width:100%">${esc(S('logout'))}</button></div>`;
      $('vySetBack').onclick = () => BR.navigate('home');
      page.querySelectorAll('[data-vx-sub]').forEach(b => b.onclick = () => rerender(b.dataset.vxSub));
      $('vyLogoutStart').onclick = () => { if (BR.vyLogout) BR.vyLogout(); else toast(S('logout')); };
      return;
    }
    page.innerHTML = subHead(S(SUB_TITLES[sub] || 'settings')) + `<div class="card right-card" id="vySubBody"></div>`;
    $('vySetBack').onclick = () => rerender('root');
    renderSub(sub, $('vySubBody'));
  }

  async function syncPrefs(throwOnError = false) {
    const account_locked = localStorage.getItem('vy_account_locked') === '1';
    const show_activity = localStorage.getItem('vy_show_activity') !== '0';
    const notifications_enabled = localStorage.getItem('vy_notifications_enabled') !== '0';
    const notification_sounds_enabled = localStorage.getItem('vy_notification_sounds_enabled') !== '0';
    const comment_notifications_enabled = localStorage.getItem('vy_comment_notifications_enabled') !== '0';
    const prefs = {
      p_account_locked: account_locked,
      p_show_activity: show_activity,
      p_notifications_enabled: notifications_enabled,
      p_notification_sounds_enabled: notification_sounds_enabled
    };
    try { await BR.api('/rest/v1/rpc/vybora_set_my_preferences', { method: 'POST', body: JSON.stringify(prefs) }); } catch (e) { /* optional RPC */ }
    try {
      await patchProfileResilient({ account_locked, show_activity, notifications_enabled, notification_sounds_enabled, comment_notifications_enabled });
    } catch (e) {
      if (throwOnError) throw e;
    }
  }

  async function savePersonal() {
    const btn = $('vyPrivSave');
    const orig = btn ? btn.textContent : '';
    if (btn) { btn.disabled = true; btn.textContent = S('saving'); }
    const p = BR.state.profile || {};
    const payload = {};
    const nm = $('vyPrivName')?.value.trim() || '';
    const em = $('vyPrivEmail')?.value.trim() || '';
    const ph = $('vyPrivPhone')?.value.trim() || '';
    try {
      if (nm && nm !== p.full_name) {
        const last = p.name_updated_at ? new Date(p.name_updated_at).getTime() : 0;
        if (last && Date.now() - last < 30 * 86400000) throw new Error(S('nameLocked'));
        payload.full_name = nm;
        payload.name_updated_at = new Date().toISOString();
      }
      if (Object.keys(payload).length) {
        await patchProfileResilient(payload);
        if (BR.vyRenderOwnProfilePatch) BR.vyRenderOwnProfilePatch();
      }
      if (em && em !== BR.state.user?.email) {
        const r = await fetch(SUPABASE_URL + '/auth/v1/user', { method: 'PUT', headers: { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + BR.state.session.access_token, 'Content-Type': 'application/json' }, body: JSON.stringify({ email: em }) });
        const d = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(d.msg || d.message || 'Email update failed');
      }
      if (ph && ph !== (BR.state.user?.phone || '')) {
        const r = await fetch(SUPABASE_URL + '/auth/v1/user', { method: 'PUT', headers: { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + BR.state.session.access_token, 'Content-Type': 'application/json' }, body: JSON.stringify({ phone: ph }) });
        const d = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(d.msg || d.message || 'Phone update failed');
        if (BR.state.user) BR.state.user.phone = ph;
      }
      playSnd('success');
      toast(S('savedOk'));
    } catch (e) {
      toast(e.message);
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = orig; }
    }
  }

  async function changePassword() {
    const cur = $('vyPrivCur').value, n = $('vyPrivNew').value, c = $('vyPrivConfirm').value;
    if (!cur) return toast(S('currentPassword'));
    if (n.length < 8 || !/[A-Z]/.test(n) || !/[a-z]/.test(n) || !/[0-9]/.test(n) || !/[^\w\s]/.test(n)) return toast('Use 8+ chars with upper, lower, number and symbol');
    if (n !== c) return toast('Passwords do not match');
    try {
      await BR.auth('token?grant_type=password', { email: BR.state.user.email, password: cur });
      const r = await fetch(SUPABASE_URL + '/auth/v1/user', { method: 'PUT', headers: { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + BR.state.session.access_token, 'Content-Type': 'application/json' }, body: JSON.stringify({ password: n }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.msg || d.message || 'Password update failed');
      ['vyPrivCur', 'vyPrivNew', 'vyPrivConfirm'].forEach(id => { if ($(id)) $(id).value = ''; });
      toast(S('save'));
    } catch (e) { toast(e.message); }
  }

  async function renderBlocked() {
    const box = $('vyPrivBlocked');
    if (!box) return;
    try {
      const rows = await BR.api(`/rest/v1/blocked_users?blocker_id=eq.${encodeURIComponent(ME())}&select=id,blocked_id`);
      if (!rows.length) { box.innerHTML = `<span class="muted">${esc(S('none'))}</span>`; return; }
      const map = await profilesByIds(rows.map(x => x.blocked_id));
      box.innerHTML = rows.map(x => `<div class="vy-social-row">${BR.vyAvatar(map.get(x.blocked_id)?.avatar_url, map.get(x.blocked_id)?.full_name || '', x.blocked_id)}<div class="meta"><b>${esc(map.get(x.blocked_id)?.full_name || 'VYBORA user')}</b></div><div class="vy-social-actions"><button type="button" class="btn secondary" data-vx-unblock="${esc(x.id)}">${esc(S('unblock'))}</button></div></div>`).join('');
      box.querySelectorAll('[data-vx-unblock]').forEach(b => b.onclick = async () => {
        try { await BR.api(`/rest/v1/blocked_users?id=eq.${encodeURIComponent(b.dataset.vxUnblock)}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } }); renderBlocked(); } catch (e) { toast(e.message); }
      });
    } catch (e) { box.textContent = e.message; }
  }

  async function secureAccountAction(kind) {
    const reason = $('vyPrivReason').value, password = $('vyPrivAccPass').value;
    if (!reason) return toast(S('reason'));
    if (!password) return toast(S('manualPassword'));
    if (!BR.vyConfirm || !await BR.vyConfirm(S('doubleConfirm'))) return;
    try {
      const r = await fetch('/api/account-action', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + BR.state.session.access_token }, body: JSON.stringify({ action: kind, reason, password }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.ok) throw new Error(d.error || 'Account action failed');
      localStorage.removeItem('vybora_session'); localStorage.removeItem('vybora_quick_login');
      if (BR.showAuth) BR.showAuth(); else location.reload();
      toast(kind === 'delete' ? 'Account deleted' : 'Account deactivated');
    } catch (e) { toast(e.message); }
  }

  /* ------------------------------------------------------------------ */
  /* Remove the verification button from the Profile (must live in Settings) */
  /* ------------------------------------------------------------------ */
  function watchProfileVerificationButton() {
    const clean = () => { const b = $('vxVerifyProfile'); if (b) b.remove(); };
    clean();
    const page = $('profilePage');
    if (page && !page._vyVerifyObs) {
      page._vyVerifyObs = new MutationObserver(clean);
      page._vyVerifyObs.observe(page, { childList: true, subtree: true });
    }
  }

  /* ------------------------------------------------------------------ */
  /* Install                                                             */
  /* ------------------------------------------------------------------ */
  function install(bridge) {
    if (!bridge || bridge._socialInstalled) return;
    bridge._socialInstalled = true;
    BR = bridge;

    injectStyles();
    captureReferral();
    bindReactionAnimations();

    // Override render entry points that STEP 2 upgrades.
    const baseNavigate = bridge.navigate;
    bridge.navigate = function (...args) {
      baseNavigate.apply(null, args);
      const page = bridge.state.page;
      if (page === 'profile') {
        watchProfileVerificationButton();
        if (bridge.state.viewingProfile) renderProfileActions(bridge.state.viewingProfile);
        else { const b = $('vyProfileActions'); if (b) b.remove(); }
      }
      if (page === 'friends') loadPeople();
      if (page === 'settings') {
        if (typeof bridge.vySettingsUI === 'function') bridge.vySettingsUI();
        else vySettingsUI();
      }
    };
    bridge.loadPeople = loadPeople;
    bridge.vySettingsUI = vySettingsUI;

    // Keep referenced internals wired through the bridge.
    if (typeof bridge.themeApply !== 'function') bridge.themeApply = () => {};

    startReferralSync();
    window.addEventListener('load', () => { startReferralSync(); watchProfileVerificationButton(); });
    window.addEventListener('online', syncReferral);
    setInterval(() => { watchProfileVerificationButton(); }, 4000);
  }

  window.VYBORA_SOCIAL = {
    install, S, isAdmin,
    renderVerificationSection, renderAdminSection, renderBlocked,
    savePersonal, changePassword, secureAccountAction,
    syncPrefs, patchProfileResilient
  };
  if (window.VYBORA_BRIDGE) install(window.VYBORA_BRIDGE);
  else document.addEventListener('DOMContentLoaded', () => { if (window.VYBORA_BRIDGE) install(window.VYBORA_BRIDGE); });
})();
