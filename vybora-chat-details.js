/* VYBORA Phase 2 — Conversation Information & Settings Panel
   Dedicated Messenger-inspired details screen covering Profile & Communication,
   Personalization, Privacy & Notifications, and Conversation Management.
   Hooks cleanly into window.VYBORA_CHAT_UI and window.VYBORA_CHAT. */
(() => {
  'use strict';

  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ICONS = window.VYBORA_ICONS;
  const svg = (n, s) => (ICONS && ICONS.ico ? ICONS.ico(n, s || 18) : '');

  let BR = null;
  let activeCtx = null;

  /* ------------------------------------------------------------------ */
  /* Localization (AR, EN, FR, TR)                                      */
  /* ------------------------------------------------------------------ */
  const TEXT = {
    en: {
      title: 'Conversation Info', back: 'Back',
      profileBtn: 'Profile', audioBtn: 'Audio', videoBtn: 'Video', muteBtn: 'Mute', unmuteBtn: 'Unmute',
      secProfile: 'Profile & Communication',
      viewProfile: 'View Profile', viewProfileDesc: 'Open profile details, bio, and posts',
      voiceCall: 'Voice Call', voiceCallDesc: 'Start an encrypted WebRTC voice call',
      videoCall: 'Video Call', videoCallDesc: 'Start a live face-to-face video call',
      screenshot: 'Screenshot', shotFull: 'Full conversation screenshot',
      sharedMedia: 'View Shared Media', sharedMediaDesc: 'Browse photos and videos sent in this chat',
      sharedFiles: 'View Shared Files', sharedFilesDesc: 'Access documents and attachments shared here',
      sharedLinks: 'View Shared Links', sharedLinksDesc: 'Review web links shared in messages',
      sharedAudio: 'View Shared Voice Messages', sharedAudioDesc: 'Listen to voice notes and audio sent in this chat',
      secPersonal: 'Personalization',
      chatTheme: 'Chat Wallpaper Studio', chatThemeDesc: 'Premium wallpapers with categories, adjustments, and personal/shared options',
      chatColor: 'Change Chat Color', chatColorDesc: 'Customize outgoing message bubble color',
      defaultEmoji: 'Change Default Emoji', defaultEmojiDesc: 'Choose the quick-send reaction emoji',
      nicknames: 'Set Custom Nicknames', nicknamesDesc: 'Assign custom display names in this chat',
      appearance: 'Customize Conversation Appearance', appearanceDesc: 'Adjust bubble shape, text size, and spacing',
      secPrivacy: 'Privacy & Notifications',
      muteNotifs: 'Mute Notifications', muteNotifsDesc: 'Silence alerts temporarily or indefinitely',
      notifSound: 'Customize Notification Sounds', notifSoundDesc: 'Select a unique ring or chime for this chat',
      disappearing: 'Disappearing Messages', disappearingDesc: 'Auto-expire new messages after a timer',
      restrictConv: 'Restrict Conversation', restrictConvDesc: 'Hide previews and mute without blocking',
      unrestrictConv: 'Unrestrict Conversation', unrestrictConvDesc: 'Restore normal chat notifications and previews',
      blockUser: 'Block User', blockUserDesc: 'Prevent messages and calls from this user',
      unblockUser: 'Unblock User', unblockUserDesc: 'Allow this user to message you again',
      reportConv: 'Report Conversation or User', reportConvDesc: 'Flag abuse, spam, or policy violations',
      secManage: 'Conversation Management',
      createGroup: 'Create Group with Other Friends', createGroupDesc: 'Start a new group chat with selected friends',
      shareContact: 'Share Contact', shareContactDesc: 'Send a friend’s profile card to this chat',
      manageMembers: 'Manage Group Members', manageMembersDesc: 'Add, remove, or update group participants',
      deleteConv: 'Delete Conversation', deleteConvDesc: 'Permanently remove this conversation',
      noMedia: 'No shared photos or videos yet.',
      noFiles: 'No shared files yet.',
      noLinks: 'No shared links yet.',
      noAudio: 'No shared voice messages yet.',
      pickColor: 'Choose Bubble Color', customColor: 'Custom color', save: 'Save', reset: 'Reset', cancel: 'Cancel',
      saved: 'Saved ✓',
      nickPlaceholder: 'Enter nickname…',
      lockMyNick: 'Lock My Nickname',
      lockMyNickDesc: 'Prevent others from changing your name in this chat',
      nickLockedByUser: 'This user has locked their nickname',
      nickOwnLabel: 'Their nickname',
      shapeLabel: 'Bubble shape', shapeRounded: 'Rounded', shapePill: 'Pill', shapeClassic: 'Classic',
      densityLabel: 'Spacing', densityComfort: 'Comfortable', densityCompact: 'Compact',
      sizeLabel: 'Text size', sizeSmall: 'Small', sizeMedium: 'Medium', sizeLarge: 'Large',
      mute15m: 'For 15 minutes', mute1h: 'For 1 hour', mute8h: 'For 8 hours', mute24h: 'For 24 hours', muteForever: 'Until I turn it back on', turnOn: 'Unmute notifications',
      soundDefault: 'App default', soundTest: 'Test',
      disOff: 'Off', dis1h: '1 hour', dis24h: '24 hours', dis7d: '7 days',
      disConfirm: 'Apply disappearing messages timer to new messages in this chat?',
      restrictConfirm: 'Restrict this conversation? Notifications will be silenced and previews hidden.',
      unrestrictConfirm: 'Remove restriction from this conversation?',
      blockConfirm: 'Block this user? They will no longer be able to message you.',
      unblockConfirm: 'Unblock this user?',
      pickMemberBlock: 'Choose a member to block',
      reportTarget: 'What do you want to report?', reportUser: 'User', reportChat: 'Conversation',
      reportReason: 'Reason', reportDetails: 'Additional details (optional)', submitReport: 'Submit Report',
      reportConfirm: 'Send this report to VYBORA moderation?',
      reportSent: 'Report submitted',
      groupName: 'Group name', groupNamePh: 'Enter group name…', groupPhoto: 'Group photo (optional)',
      selectFriends: 'Select friends', createBtn: 'Create Group', pickAtLeastOne: 'Select at least one person',
      groupCreated: 'Group created ✓',
      shareContactPick: 'Choose a contact to share', contactShared: 'Contact shared ✓',
      addMember: 'Add members', removeMember: 'Remove', leaveGroup: 'Leave Group',
      removeConfirm: 'Remove {name} from this group?',
      leaveConfirm: 'Leave this group conversation?',
      editGroupInfo: 'Edit Group Name & Photo', groupUpdated: 'Group updated ✓',
      deleteConfirm: 'Delete this conversation? This action cannot be undone.',
      deleteScopeTitle: 'Delete conversation', deleteForMe: 'Delete for me only', deleteForEveryone: 'Delete for everyone / both sides',
      deletedToast: 'Conversation deleted',
      activeStatus: 'Active', offStatus: 'Off',
      adminBadge: 'Admin', download: 'Download'
    },
    ar: {
      title: 'معلومات المحادثة', back: 'رجوع',
      profileBtn: 'الملف', audioBtn: 'صوت', videoBtn: 'فيديو', muteBtn: 'كتم', unmuteBtn: 'إلغاء الكتم',
      secProfile: 'الملف الشخصي والتواصل',
      viewProfile: 'عرض الملف الشخصي', viewProfileDesc: 'فتح تفاصيل الملف الشخصي والمنشورات',
      voiceCall: 'مكالمة صوتية', voiceCallDesc: 'بدء مكالمة صوتية مشفرة عبر WebRTC',
      videoCall: 'مكالمة فيديو', videoCallDesc: 'بدء مكالمة فيديو مباشرة وجهاً لوجه',
      screenshot: 'لقطة شاشة', shotFull: 'لقطة للمحادثة كاملة',
      sharedMedia: 'عرض الوسائط المشتركة', sharedMediaDesc: 'تصفح الصور ومقاطع الفيديو المرسلة هنا',
      sharedFiles: 'عرض الملفات المشتركة', sharedFilesDesc: 'الوصول إلى المستندات والملفات المرفقة',
      sharedLinks: 'عرض الروابط المشتركة', sharedLinksDesc: 'مراجعة روابط الويب المتبادلة في الرسائل',
      sharedAudio: 'عرض الرسائل الصوتية المشتركة', sharedAudioDesc: 'الاستماع إلى الرسائل الصوتية والمقاطع المرسلة هنا',
      secPersonal: 'التخصيص',
      chatTheme: 'استوديو خلفيات المحادثة', chatThemeDesc: 'خلفيات مميزة مع فئات وتعديلات وخيارات شخصية ومشتركة',
      chatColor: 'تغيير لون الدردشة', chatColorDesc: 'تخصيص لون فقاعات رسائلك الصادرة',
      defaultEmoji: 'تغيير الرمز التعبيري الافتراضي', defaultEmojiDesc: 'اختر رمز التفاعل السريع لهذه المحادثة',
      nicknames: 'تعيين ألقاب مخصصة', nicknamesDesc: 'تحديد أسماء مستعارة للمشاركين في المحادثة',
      appearance: 'تخصيص مظهر المحادثة', appearanceDesc: 'ضبط شكل الفقاعات وحجم النص والتباعد',
      secPrivacy: 'الخصوصية والإشعارات',
      muteNotifs: 'كتم الإشعارات', muteNotifsDesc: 'إيقاف التنبيهات مؤقتاً أو حتى إشعار آخر',
      notifSound: 'تخصيص أصوات الإشعارات', notifSoundDesc: 'اختر نغمة إشعار مميزة لهذه المحادثة',
      disappearing: 'الرسائل المختفية', disappearingDesc: 'اختفاء الرسائل الجديدة تلقائياً بعد مدة',
      restrictConv: 'تقييد المحادثة', restrictConvDesc: 'إخفاء المعاينة وكتم التنبيهات دون حظر',
      unrestrictConv: 'إلغاء تقييد المحادثة', unrestrictConvDesc: 'استعادة الإشعارات والمعاينة الطبيعية',
      blockUser: 'حظر المستخدم', blockUserDesc: 'منع الرسائل والمكالمات من هذا المستخدم',
      unblockUser: 'إلغاء حظر المستخدم', unblockUserDesc: 'السماح لهذا المستخدم بمراسلتك مجدداً',
      reportConv: 'الإبلاغ عن المحادثة أو المستخدم', reportConvDesc: 'الإبلاغ عن إساءة أو رسائل مزعجة',
      secManage: 'إدارة المحادثة',
      createGroup: 'إنشاء مجموعة مع أصدقاء آخرين', createGroupDesc: 'بدء محادثة جماعية جديدة مع أصدقائك',
      shareContact: 'مشاركة جهة اتصال', shareContactDesc: 'إرسال بطاقة ملف صديق داخل هذه المحادثة',
      manageMembers: 'إدارة أعضاء المجموعة', manageMembersDesc: 'إضافة أعضاء أو إزالتهم وتعديل المجموعة',
      deleteConv: 'حذف المحادثة', deleteConvDesc: 'إزالة هذه المحادثة نهائياً',
      noMedia: 'لا توجد صور أو مقاطع فيديو مشتركة بعد.',
      noFiles: 'لا توجد ملفات مشتركة بعد.',
      noLinks: 'لا توجد روابط مشتركة بعد.',
      noAudio: 'لا توجد رسائل صوتية مشتركة بعد.',
      pickColor: 'اختر لون الفقاعات', customColor: 'لون مخصص', save: 'حفظ', reset: 'إعادة تعيين', cancel: 'إلغاء',
      saved: 'تم الحفظ ✓',
      nickPlaceholder: 'أدخل لقباً…',
      lockMyNick: 'قفل كنيتي',
      lockMyNickDesc: 'منع الآخرين من تغيير اسمك في هذه المحادثة',
      nickLockedByUser: 'قام هذا المستخدم بقفل كنيته',
      nickOwnLabel: 'كنيته',
      shapeLabel: 'شكل الفقاعة', shapeRounded: 'دائري', shapePill: 'بيضاوي', shapeClassic: 'كلاسيكي',
      densityLabel: 'التباعد', densityComfort: 'مريح', densityCompact: 'مضغوط',
      sizeLabel: 'حجم النص', sizeSmall: 'صغير', sizeMedium: 'متوسط', sizeLarge: 'كبير',
      mute15m: 'لمدة 15 دقيقة', mute1h: 'لمدة ساعة واحدة', mute8h: 'لمدة 8 ساعات', mute24h: 'لمدة 24 ساعة', muteForever: 'حتى أعيد تفعيلها', turnOn: 'إلغاء كتم الإشعارات',
      soundDefault: 'افتراضي التطبيق', soundTest: 'تجربة',
      disOff: 'متوقف', dis1h: 'ساعة واحدة', dis24h: '24 ساعة', dis7d: '7 أيام',
      disConfirm: 'تطبيق مؤقت اختفاء الرسائل على الرسائل الجديدة؟',
      restrictConfirm: 'هل تريد تقييد هذه المحادثة؟ سيتم كتم التنبيهات وإخفاء المعاينة.',
      unrestrictConfirm: 'إلغاء تقييد هذه المحادثة؟',
      blockConfirm: 'هل تريد حظر هذا المستخدم؟ لن يتمكن من مراسلتك.',
      unblockConfirm: 'هل تريد إلغاء حظر هذا المستخدم؟',
      pickMemberBlock: 'اختر عضواً لحظره',
      reportTarget: 'ما الذي تريد الإبلاغ عنه؟', reportUser: 'المستخدم', reportChat: 'المحادثة',
      reportReason: 'السبب', reportDetails: 'تفاصيل إضافية (اختياري)', submitReport: 'إرسال البلاغ',
      reportConfirm: 'إرسال هذا البلاغ إلى فريق مراجعة VYBORA؟',
      reportSent: 'تم إرسال البلاغ',
      groupName: 'اسم المجموعة', groupNamePh: 'أدخل اسم المجموعة…', groupPhoto: 'صورة المجموعة (اختياري)',
      selectFriends: 'اختر الأصدقاء', createBtn: 'إنشاء المجموعة', pickAtLeastOne: 'اختر شخصاً واحداً على الأقل',
      groupCreated: 'تم إنشاء المجموعة ✓',
      shareContactPick: 'اختر جهة اتصال لمشاركتها', contactShared: 'تمت مشاركة جهة الاتصال ✓',
      addMember: 'إضافة أعضاء', removeMember: 'إزالة', leaveGroup: 'مغادرة المجموعة',
      removeConfirm: 'إزالة {name} من المجموعة؟',
      leaveConfirm: 'هل تريد مغادرة هذه المجموعة؟',
      editGroupInfo: 'تعديل اسم وصورة المجموعة', groupUpdated: 'تم تحديث المجموعة ✓',
      deleteConfirm: 'هل تريد حذف هذه المحادثة نهائياً؟ لا يمكن التراجع عن هذا الإجراء.',
      deleteScopeTitle: 'حذف المحادثة', deleteForMe: 'حذف لديّ فقط', deleteForEveryone: 'حذف لدى الجميع / من كلا الجهتين',
      deletedToast: 'تم حذف المحادثة',
      activeStatus: 'مفعّل', offStatus: 'متوقف',
      adminBadge: 'مشرف', download: 'تنزيل'
    },
    fr: {
      title: 'Infos de la discussion', back: 'Retour',
      profileBtn: 'Profil', audioBtn: 'Audio', videoBtn: 'Vidéo', muteBtn: 'Muet', unmuteBtn: 'Son activé',
      secProfile: 'Profil et communication',
      viewProfile: 'Voir le profil', viewProfileDesc: 'Ouvrir les informations et publications du profil',
      voiceCall: 'Appel vocal', voiceCallDesc: 'Démarrer un appel vocal WebRTC',
      videoCall: 'Appel vidéo', videoCallDesc: 'Démarrer un appel vidéo en direct',
      screenshot: 'Capture', shotFull: 'Capture de toute la conversation',
      sharedMedia: 'Médias partagés', sharedMediaDesc: 'Parcourir les photos et vidéos échangées',
      sharedFiles: 'Fichiers partagés', sharedFilesDesc: 'Accéder aux documents partagés',
      sharedLinks: 'Liens partagés', sharedLinksDesc: 'Voir les liens web envoyés ici',
      sharedAudio: 'Messages vocaux partagés', sharedAudioDesc: 'Écouter les notes vocales et audios partagés',
      secPersonal: 'Personnalisation',
      chatTheme: 'Changer le thème', chatThemeDesc: 'Choisir une ambiance pour cette discussion',
      chatColor: 'Changer la couleur', chatColorDesc: 'Personnaliser la couleur des bulles',
      defaultEmoji: 'Changer l’émoji par défaut', defaultEmojiDesc: 'Choisir l’émoji de réaction rapide',
      nicknames: 'Définir des surnoms', nicknamesDesc: 'Attribuer des surnoms dans cette discussion',
      appearance: 'Personnaliser l’apparence', appearanceDesc: 'Style des bulles, taille du texte et espacement',
      secPrivacy: 'Confidentialité et notifications',
      muteNotifs: 'Mettre en sourdine', muteNotifsDesc: 'Couper les alertes temporairement ou toujours',
      notifSound: 'Sons de notification', notifSoundDesc: 'Choisir une sonnerie propre à cette discussion',
      disappearing: 'Messages éphémères', disappearingDesc: 'Supprimer automatiquement les nouveaux messages',
      restrictConv: 'Restreindre la discussion', restrictConvDesc: 'Masquer l’aperçu sans bloquer',
      unrestrictConv: 'Lever la restriction', unrestrictConvDesc: 'Rétablir les notifications normales',
      blockUser: 'Bloquer l’utilisateur', blockUserDesc: 'Empêcher cet utilisateur de vous contacter',
      unblockUser: 'Débloquer l’utilisateur', unblockUserDesc: 'Autoriser à nouveau les messages',
      reportConv: 'Signaler la discussion ou l’utilisateur', reportConvDesc: 'Signaler un abus ou du spam',
      secManage: 'Gestion de la discussion',
      createGroup: 'Créer un groupe avec d’autres amis', createGroupDesc: 'Démarrer une nouvelle discussion de groupe',
      shareContact: 'Partager un contact', shareContactDesc: 'Envoyer la fiche d’un ami dans ce chat',
      manageMembers: 'Gérer les membres du groupe', manageMembersDesc: 'Ajouter, retirer ou modifier le groupe',
      deleteConv: 'Supprimer la discussion', deleteConvDesc: 'Supprimer définitivement cette discussion',
      noMedia: 'Aucun média partagé.', noFiles: 'Aucun fichier partagé.', noLinks: 'Aucun lien partagé.', noAudio: 'Aucun message vocal partagé.',
      pickColor: 'Couleur des bulles', customColor: 'Couleur personnalisée', save: 'Enregistrer', reset: 'Réinitialiser', cancel: 'Annuler',
      saved: 'Enregistré ✓', nickPlaceholder: 'Surnom…',
      lockMyNick: 'Verrouiller mon surnom',
      lockMyNickDesc: 'Empêcher les autres de changer votre nom dans cette discussion',
      nickLockedByUser: 'Cet utilisateur a verrouillé son surnom',
      nickOwnLabel: 'Son surnom',
      shapeLabel: 'Forme', shapeRounded: 'Arrondi', shapePill: 'Pilule', shapeClassic: 'Classique',
      densityLabel: 'Densité', densityComfort: 'Confortable', densityCompact: 'Compact',
      sizeLabel: 'Taille du texte', sizeSmall: 'Petit', sizeMedium: 'Moyen', sizeLarge: 'Grand',
      mute15m: '15 minutes', mute1h: '1 heure', mute8h: '8 heures', mute24h: '24 heures', muteForever: 'Jusqu’à réactivation', turnOn: 'Réactiver les notifications',
      soundDefault: 'Par défaut', soundTest: 'Tester',
      disOff: 'Désactivé', dis1h: '1 heure', dis24h: '24 heures', dis7d: '7 jours',
      disConfirm: 'Activer les messages éphémères pour les nouveaux messages ?',
      restrictConfirm: 'Restreindre cette discussion ?', unrestrictConfirm: 'Lever la restriction ?',
      blockConfirm: 'Bloquer cet utilisateur ?', unblockConfirm: 'Débloquer cet utilisateur ?',
      pickMemberBlock: 'Choisir un membre à bloquer',
      reportTarget: 'Cible du signalement', reportUser: 'Utilisateur', reportChat: 'Discussion',
      reportReason: 'Motif', reportDetails: 'Détails (facultatif)', submitReport: 'Envoyer',
      reportConfirm: 'Envoyer ce signalement ?', reportSent: 'Signalement envoyé',
      groupName: 'Nom du groupe', groupNamePh: 'Nom du groupe…', groupPhoto: 'Photo du groupe (facultatif)',
      selectFriends: 'Sélectionner des amis', createBtn: 'Créer le groupe', pickAtLeastOne: 'Sélectionnez au moins une personne',
      groupCreated: 'Groupe créé ✓', shareContactPick: 'Choisir un contact', contactShared: 'Contact partagé ✓',
      addMember: 'Ajouter des membres', removeMember: 'Retirer', leaveGroup: 'Quitter le groupe',
      removeConfirm: 'Retirer {name} du groupe ?', leaveConfirm: 'Quitter ce groupe ?',
      editGroupInfo: 'Modifier le groupe', groupUpdated: 'Groupe mis à jour ✓',
      deleteConfirm: 'Supprimer définitivement cette discussion ?',
      deleteScopeTitle: 'Supprimer la discussion', deleteForMe: 'Supprimer pour moi', deleteForEveryone: 'Supprimer pour tous / des deux côtés',
      deletedToast: 'Discussion supprimée',
      activeStatus: 'Actif', offStatus: 'Désactivé', adminBadge: 'Admin', download: 'Télécharger'
    },
    tr: {
      title: 'Sohbet Bilgileri', back: 'Geri',
      profileBtn: 'Profil', audioBtn: 'Sesli', videoBtn: 'Video', muteBtn: 'Sessiz', unmuteBtn: 'Sesi Aç',
      secProfile: 'Profil ve İletişim',
      viewProfile: 'Profili Görüntüle', viewProfileDesc: 'Profil ayrıntılarını ve gönderileri aç',
      voiceCall: 'Sesli Arama', voiceCallDesc: 'Şifreli WebRTC sesli arama başlat',
      videoCall: 'Görüntülü Arama', videoCallDesc: 'Canlı görüntülü görüşme başlat',
      screenshot: 'Ekran görüntüsü', shotFull: 'Tüm sohbetin ekran görüntüsü',
      sharedMedia: 'Paylaşılan Medya', sharedMediaDesc: 'Bu sohbetteki fotoğraf ve videolar',
      sharedFiles: 'Paylaşılan Dosyalar', sharedFilesDesc: 'Paylaşılan belgeler ve ekler',
      sharedLinks: 'Paylaşılan Bağlantılar', sharedLinksDesc: 'Mesajlardaki web bağlantıları',
      sharedAudio: 'Paylaşılan Sesli Mesajlar', sharedAudioDesc: 'Bu sohbetteki sesli notları ve sesleri dinleyin',
      secPersonal: 'Kişiselleştirme',
      chatTheme: 'Sohbet Temasını Değiştir', chatThemeDesc: 'Sohbet için hazır bir tema seçin',
      chatColor: 'Sohbet Rengini Değiştir', chatColorDesc: 'Giden mesaj balon rengini özelleştirin',
      defaultEmoji: 'Varsayılan Emojiyi Değiştir', defaultEmojiDesc: 'Hızlı tepki emojisini belirleyin',
      nicknames: 'Özel Takma Adlar Belirle', nicknamesDesc: 'Katılımcılar için özel adlar atayın',
      appearance: 'Sohbet Görünümünü Özelleştir', appearanceDesc: 'Balon şekli, metin boyutu ve aralık',
      secPrivacy: 'Gizlilik ve Bildirimler',
      muteNotifs: 'Bildirimleri Sessize Al', muteNotifsDesc: 'Uyarıları geçici veya kalıcı kapatın',
      notifSound: 'Bildirim Seslerini Özelleştir', notifSoundDesc: 'Bu sohbete özel bir zil seçin',
      disappearing: 'Kaybolan Mesajlar', disappearingDesc: 'Yeni mesajlar süre sonunda silinir',
      restrictConv: 'Sohbeti Kısıtla', restrictConvDesc: 'Engellemeden sessize al ve gizle',
      unrestrictConv: 'Kısıtlamayı Kaldır', unrestrictConvDesc: 'Normal bildirimlere dön',
      blockUser: 'Kullanıcıyı Engelle', blockUserDesc: 'Bu kişiden mesaj ve aramaları engelle',
      unblockUser: 'Engeli Kaldır', unblockUserDesc: 'Mesajlara yeniden izin ver',
      reportConv: 'Sohbeti veya Kullanıcıyı Bildir', reportConvDesc: 'Kötüye kullanım veya spam bildir',
      secManage: 'Sohbet Yönetimi',
      createGroup: 'Diğer Arkadaşlarla Grup Oluştur', createGroupDesc: 'Seçili arkadaşlarla yeni grup sohbeti başlat',
      shareContact: 'Kişi Paylaş', shareContactDesc: 'Bu sohbete bir arkadaş kartı gönder',
      manageMembers: 'Grup Üyelerini Yönet', manageMembersDesc: 'Üye ekle, çıkar veya grubu düzenle',
      deleteConv: 'Sohbeti Sil', deleteConvDesc: 'Bu sohbeti kalıcı olarak kaldır',
      noMedia: 'Henüz paylaşılan medya yok.', noFiles: 'Henüz paylaşılan dosya yok.', noLinks: 'Henüz paylaşılan bağlantı yok.', noAudio: 'Henüz paylaşılan sesli mesaj yok.',
      pickColor: 'Balon Rengi Seç', customColor: 'Özel renk', save: 'Kaydet', reset: 'Sıfırla', cancel: 'İptal',
      saved: 'Kaydedildi ✓', nickPlaceholder: 'Takma ad…',
      lockMyNick: 'Takma Adımı Kilitle',
      lockMyNickDesc: 'Bu sohbette başkalarının adınızı değiştirmesini önleyin',
      nickLockedByUser: 'Bu kullanıcı takma adını kilitledi',
      nickOwnLabel: 'Takma adı',
      shapeLabel: 'Balon şekli', shapeRounded: 'Yuvarlak', shapePill: 'Hap', shapeClassic: 'Klasik',
      densityLabel: 'Aralık', densityComfort: 'Rahat', densityCompact: 'Sıkı',
      sizeLabel: 'Metin boyutu', sizeSmall: 'Küçük', sizeMedium: 'Orta', sizeLarge: 'Büyük',
      mute15m: '15 dakika', mute1h: '1 saat', mute8h: '8 saat', mute24h: '24 saat', muteForever: 'Tekrar açana kadar', turnOn: 'Sesi aç',
      soundDefault: 'Varsayılan', soundTest: 'Test',
      disOff: 'Kapalı', dis1h: '1 saat', dis24h: '24 saat', dis7d: '7 gün',
      disConfirm: 'Yeni mesajlar için kaybolan mesaj zamanlayıcısı uygulansın mı?',
      restrictConfirm: 'Bu sohbet kısıtlansın mı?', unrestrictConfirm: 'Kısıtlama kaldırılsın mı?',
      blockConfirm: 'Bu kullanıcı engellensin mi?', unblockConfirm: 'Engel kaldırılsın mı?',
      pickMemberBlock: 'Engellenecek üyeyi seçin',
      reportTarget: 'Ne bildirmek istiyorsunuz?', reportUser: 'Kullanıcı', reportChat: 'Sohbet',
      reportReason: 'Neden', reportDetails: 'Ek detaylar (isteğe bağlı)', submitReport: 'Bildir',
      reportConfirm: 'Bu bildirim gönderilsin mi?', reportSent: 'Bildirim gönderildi',
      groupName: 'Grup adı', groupNamePh: 'Grup adı girin…', groupPhoto: 'Grup fotoğrafı (isteğe bağlı)',
      selectFriends: 'Arkadaş seç', createBtn: 'Grup Oluştur', pickAtLeastOne: 'En az bir kişi seçin',
      groupCreated: 'Grup oluşturuldu ✓', shareContactPick: 'Paylaşılacak kişiyi seçin', contactShared: 'Kişi paylaşıldı ✓',
      addMember: 'Üye ekle', removeMember: 'Çıkar', leaveGroup: 'Gruptan Ayrıl',
      removeConfirm: '{name} gruptan çıkarılsın mı?', leaveConfirm: 'Bu gruptan ayrılmak istiyor musunuz?',
      editGroupInfo: 'Grup Adını ve Fotoğrafını Düzenle', groupUpdated: 'Grup güncellendi ✓',
      deleteConfirm: 'Bu sohbet kalıcı olarak silinsin mi?',
      deleteScopeTitle: 'Sohbeti sil', deleteForMe: 'Sadece benden sil', deleteForEveryone: 'Herkes için / iki taraftan sil',
      deletedToast: 'Sohbet silindi',
      activeStatus: 'Aktif', offStatus: 'Kapalı', adminBadge: 'Yönetici', download: 'İndir'
    }
  };

  function curLang() {
    const r = String((BR && BR.state && BR.state.lang) || document.documentElement.lang || 'en').toLowerCase().split(/[-_]/)[0];
    return ['ar', 'en', 'fr', 'tr'].includes(r) ? r : 'en';
  }
  function T(k, vars) {
    const l = curLang();
    let s = (TEXT[l] && TEXT[l][k]) || TEXT.en[k] || k;
    if (vars) Object.entries(vars).forEach(([a, b]) => { s = s.replace('{' + a + '}', b); });
    return s;
  }
  const me = () => (BR && BR.state && BR.state.user) || null;
  const api = (...a) => BR.api(...a);

  /* ------------------------------------------------------------------ */
  /* Styles                                                             */
  /* ------------------------------------------------------------------ */
  function injectStyles() {
    if ($('vyChatDetailsStyles')) return;
    const st = document.createElement('style');
    st.id = 'vyChatDetailsStyles';
    st.textContent = `
      .vy-details-pane{position:absolute;inset:0;z-index:18;background:var(--bg);display:flex;flex-direction:column;overflow:hidden;animation:vyDetIn .2s ease-out}
      @keyframes vyDetIn{from{opacity:0;transform:translateX(14px)}to{opacity:1;transform:none}}
      [dir="rtl"] .vy-details-pane{animation-name:vyDetInRtl}
      @keyframes vyDetInRtl{from{opacity:0;transform:translateX(-14px)}to{opacity:1;transform:none}}

      .vy-det-head{display:flex;align-items:center;gap:10px;padding:12px 14px;background:var(--surface);border-bottom:1px solid var(--line);flex:0 0 auto}
      .vy-det-head h3{margin:0;font-size:16px;font-weight:800;flex:1}
      .vy-det-scroll{flex:1;min-height:0;overflow-y:auto;padding:16px clamp(12px,3vw,18px) 28px;display:grid;gap:14px;align-content:start}

      .vy-det-hero{background:var(--surface);border:1px solid var(--line);border-radius:20px;padding:20px 14px 16px;display:grid;justify-items:center;text-align:center;gap:8px;box-shadow:var(--shadow)}
      .vy-det-hero .avatar{width:76px;height:76px;font-size:28px;border:3px solid rgba(var(--accent-rgb),.28)}
      .vy-det-hero h2{margin:4px 0 0;font-size:18px;font-weight:800}
      .vy-det-hero-sub{font-size:12.5px;color:var(--muted)}
      .vy-det-quick{display:flex;gap:14px;flex-wrap:wrap;justify-content:center;margin-top:8px}
      .vy-det-qbtn{display:grid;justify-items:center;gap:5px;background:transparent;color:var(--text);font-size:11.5px;font-weight:700}
      .vy-det-qbtn i{width:42px;height:42px;border-radius:50%;background:rgba(var(--accent-rgb),.12);color:var(--accent);display:grid;place-items:center;font-style:normal;font-size:18px;transition:background .15s,color .15s}
      .vy-det-qbtn:hover i{background:var(--accent);color:#fff}

      .vy-det-sec{background:var(--surface);border:1px solid var(--line);border-radius:18px;overflow:hidden;box-shadow:var(--shadow)}
      .vy-det-sec-title{padding:12px 15px 6px;font-size:12px;font-weight:800;text-transform:uppercase;letter-spacing:.4px;color:var(--accent)}
      .vy-det-row{width:100%;display:flex;align-items:center;gap:12px;padding:12px clamp(12px,3vw,15px);background:transparent;color:var(--text);text-align:start;border-top:1px solid var(--line);transition:background .14s}
      .vy-det-row:first-of-type{border-top:0}
      .vy-det-row:hover{background:var(--surface2)}
      .vy-det-row.danger{color:var(--danger)}
      .vy-det-ic{width:38px;height:38px;border-radius:12px;background:rgba(var(--accent-rgb),.1);color:var(--accent);display:grid;place-items:center;font-size:18px;flex:0 0 auto}
      .vy-det-row.danger .vy-det-ic{background:rgba(220,70,96,.12);color:var(--danger)}
      .vy-det-txt{flex:1;min-width:0;display:grid;gap:2px}
      .vy-det-txt b{font-size:13.5px;font-weight:700}
      .vy-det-txt small{font-size:11.5px;color:var(--muted);line-height:1.35}
      .vy-det-pill{font-size:11px;font-weight:700;padding:4px 9px;border-radius:999px;background:var(--surface2);color:var(--muted);flex:0 0 auto}
      .vy-det-chev{color:var(--muted);font-size:18px;flex:0 0 auto}
      [dir="rtl"] .vy-det-chev{transform:scaleX(-1)}
      @media (max-width:560px){
        .vy-det-head{padding:10px clamp(10px,3vw,14px)}
        .vy-det-scroll{padding:12px clamp(10px,3vw,14px) 24px;gap:12px}
        .vy-det-hero{padding:16px 12px}
        .vy-det-row{padding-block:11px}
      }

      /* Shared galleries & pickers */
      .vy-media-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;max-height:60vh;overflow:auto}
      .vy-media-tile{aspect-ratio:1;border-radius:11px;overflow:hidden;background:#000;position:relative;cursor:pointer}
      .vy-media-tile img,.vy-media-tile video{width:100%;height:100%;object-fit:cover;display:block}
      .vy-list-scroll{display:grid;gap:8px;max-height:58vh;overflow:auto}
      .vy-item-card{display:flex;align-items:center;gap:10px;padding:10px;border-radius:13px;background:var(--surface2);border:1px solid var(--line)}
      .vy-item-card-meta{flex:1;min-width:0}
      .vy-item-card-meta b{display:block;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .vy-item-card-meta small{display:block;font-size:11px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .vy-color-grid{display:flex;flex-wrap:wrap;gap:10px;margin:10px 0}
      .vy-color-dot{width:36px;height:36px;border-radius:50%;border:3px solid var(--surface);outline:2px solid var(--line)}
      .vy-color-dot.active{outline:3px solid var(--accent)}
      .vy-emoji-pick-grid{display:grid;grid-template-columns:repeat(6,1fr);gap:6px;margin:10px 0}
      .vy-emoji-pick-grid button{font-size:24px;padding:8px;border-radius:12px;background:var(--surface2)}
      .vy-emoji-pick-grid button.active{outline:2px solid var(--accent);background:rgba(var(--accent-rgb),.14)}
      .vy-friend-chk{display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:12px;background:var(--surface2);cursor:pointer}
      .vy-friend-chk input{width:18px;height:18px;accent-color:var(--accent)}

      /* Nicknames */
      .vy-nick-in{width:100%;padding:9px 11px;border-radius:10px;border:1px solid var(--line);background:var(--surface);color:var(--text);font-size:13px;outline:none}
      .vy-nick-in:focus{border-color:var(--accent)}
      .vy-nick-in:disabled{opacity:.6;cursor:not-allowed}
      .vy-nick-locked{display:flex;align-items:center;gap:5px;width:100%;font-size:11.5px;font-weight:600;color:var(--warn,#e2a23b);padding:2px 2px 0}
      .vy-nick-locked svg{width:13px;height:13px;flex:0 0 auto}
      .vy-nick-own{width:100%;font-size:11px;color:var(--muted);padding:2px 2px 0}
    `;
    document.head.append(st);
  }

  /* ------------------------------------------------------------------ */
  /* Conversation Settings Persistence                                  */
  /* ------------------------------------------------------------------ */
  async function persistConvSettings(ctx, patch) {
    const next = Object.assign({}, ctx.conv?.settings || {}, patch);
    if (ctx.conv) ctx.conv.settings = next;
    ctx.saveConvPrefsLocal(ctx.convId, patch);
    try {
      await ctx.resilientWrite('conversations', 'PATCH', `?id=eq.${encodeURIComponent(ctx.convId)}`, { settings: next }, 'return=minimal');
    } catch { }
  }

  /* ------------------------------------------------------------------ */
  /* Open / Close Details Screen                                        */
  /* ------------------------------------------------------------------ */
  function close() {
    const pane = $('vyChatDetailsPane');
    if (pane) pane.remove();
  }

  function isOpen() {
    return !!$('vyChatDetailsPane');
  }

  function open(ctx) {
    if (!ctx || !ctx.convId) return;
    activeCtx = ctx;
    const view = $('chatView');
    if (!view) return;
    close();

    const pane = document.createElement('div');
    pane.id = 'vyChatDetailsPane';
    pane.className = 'vy-details-pane';
    view.append(pane);
    renderDetails(pane, ctx);
  }

  function renderDetails(pane, ctx) {
    const group = ctx.isGroup;
    const otherMem = !group ? ctx.members.find(m => m.user_id !== me()?.id) : null;
    const otherProf = otherMem ? ctx.profiles.get(otherMem.user_id) : null;
    const myMem = ctx.members.find(m => m.user_id === me()?.id);

    const title = group
      ? (ctx.conv?.title || 'Group')
      : (ctx.nicknameFor(otherMem?.user_id) || otherProf?.full_name || ctx.conv?.title || 'Chat');
    const avatar = group ? (ctx.conv?.avatar_url || '') : (otherProf?.avatar_url || '');
    const online = !group && ctx.isOnline(otherProf);
    const sub = group
      ? `${ctx.members.length} ${curLang() === 'ar' ? 'أعضاء' : 'members'}`
      : (ctx.statusLabel(otherProf) || (otherProf?.username ? '@' + otherProf.username : ''));

    const muted = ctx.isMuted(ctx.convId, myMem);
    const restricted = ctx.isRestricted(ctx.convId, myMem);
    const disTtl = ctx.getConvPrefs(ctx.convId).disappearingTtl || ctx.conv?.settings?.disappearingTtl || 0;
    const disText = disTtl === 3600 ? T('dis1h') : disTtl === 86400 ? T('dis24h') : disTtl === 604800 ? T('dis7d') : T('offStatus');
    const defEmoji = ctx.getDisplayEmoji(ctx.convId);
    const blocked = !group && otherMem && ($('vyBannerUnblock') != null);

    const row = (id, icon, label, desc, extra = '', danger = false) => `
      <button type="button" class="vy-det-row ${danger ? 'danger' : ''}" id="${id}">
        <span class="vy-det-ic">${icon}</span>
        <span class="vy-det-txt"><b>${esc(label)}</b><small>${esc(desc)}</small></span>
        ${extra ? `<span class="vy-det-pill">${esc(extra)}</span>` : ''}
        <span class="vy-det-chev">${svg('chevron-right', 18)}</span>
      </button>`;

    pane.innerHTML = `
      <div class="vy-det-head">
        <button type="button" class="vy-ch-back" id="vyDetBack" aria-label="${esc(T('back'))}">
          <svg viewBox="0 0 24 24"><path d="m15 18-6-6 6-6"/></svg>
        </button>
        <h3>${esc(T('title'))}</h3>
      </div>
      <div class="vy-det-scroll">
        <div class="vy-det-hero">
          ${ctx.avatarNode(avatar, title, online)}
          <h2>${esc(title)}</h2>
          ${sub ? `<div class="vy-det-hero-sub">${esc(sub)}</div>` : ''}
          <div class="vy-det-quick">
            <button type="button" class="vy-det-qbtn" id="vyDqProfile"><i>${svg('user')}</i><span>${esc(T('profileBtn'))}</span></button>
            <button type="button" class="vy-det-qbtn" id="vyDqAudio"><i>${svg('phone')}</i><span>${esc(T('audioBtn'))}</span></button>
            <button type="button" class="vy-det-qbtn" id="vyDqVideo"><i>${svg('video')}</i><span>${esc(T('videoBtn'))}</span></button>
            <button type="button" class="vy-det-qbtn" id="vyDqMute"><i>${muted ? svg('bell') : svg('bell-off')}</i><span>${esc(muted ? T('unmuteBtn') : T('muteBtn'))}</span></button>
          </div>
        </div>

        <div class="vy-det-sec">
          <div class="vy-det-sec-title">${esc(T('secProfile'))}</div>
          ${row('vyDetViewProfile', svg('user'), T('viewProfile'), T('viewProfileDesc'))}
          ${row('vyDetAudioCall', svg('phone'), T('voiceCall'), T('voiceCallDesc'))}
          ${row('vyDetVideoCall', svg('video'), T('videoCall'), T('videoCallDesc'))}
          ${row('vyDetSharedMedia', svg('image'), T('sharedMedia'), T('sharedMediaDesc'))}
          ${row('vyDetSharedFiles', svg('file'), T('sharedFiles'), T('sharedFilesDesc'))}
          ${row('vyDetSharedLinks', svg('link'), T('sharedLinks'), T('sharedLinksDesc'))}
          ${row('vyDetSharedAudio', svg('mic'), T('sharedAudio'), T('sharedAudioDesc'))}
          ${row('vyDetShot', svg('screenshot'), T('screenshot'), T('shotFull'))}
        </div>

        <div class="vy-det-sec">
          <div class="vy-det-sec-title">${esc(T('secPersonal'))}</div>
          ${row('vyDetWallpaper', svg('image'), T('chatTheme'), T('chatThemeDesc'))}
          ${row('vyDetColor', svg('edit'), T('chatColor'), T('chatColorDesc'))}
          ${row('vyDetEmoji', defEmoji, T('defaultEmoji'), T('defaultEmojiDesc'), defEmoji)}
          ${row('vyDetNicknames', svg('user'), T('nicknames'), T('nicknamesDesc'))}
          ${row('vyDetAppearance', svg('settings'), T('appearance'), T('appearanceDesc'))}
        </div>

        <div class="vy-det-sec">
          <div class="vy-det-sec-title">${esc(T('secPrivacy'))}</div>
          ${row('vyDetMute', muted ? svg('bell') : svg('bell-off'), T('muteNotifs'), T('muteNotifsDesc'), muted ? T('activeStatus') : T('offStatus'))}
          ${row('vyDetSound', svg('speaker'), T('notifSound'), T('notifSoundDesc'))}
          ${row('vyDetDisappear', svg('clock'), T('disappearing'), T('disappearingDesc'), disText)}
          ${row('vyDetRestrict', svg('lock'), restricted ? T('unrestrictConv') : T('restrictConv'), restricted ? T('unrestrictConvDesc') : T('restrictConvDesc'), restricted ? T('activeStatus') : '')}
          ${row('vyDetBlock', svg('block'), blocked ? T('unblockUser') : T('blockUser'), blocked ? T('unblockUserDesc') : T('blockUserDesc'), '', !blocked)}
          ${row('vyDetReport', svg('info'), T('reportConv'), T('reportConvDesc'), '', true)}
        </div>

        <div class="vy-det-sec">
          <div class="vy-det-sec-title">${esc(T('secManage'))}</div>
          ${row('vyDetCreateGroup', svg('user'), T('createGroup'), T('createGroupDesc'))}
          ${row('vyDetShareContact', svg('user'), T('shareContact'), T('shareContactDesc'))}
          ${row('vyDetManageMembers', svg('settings'), T('manageMembers'), T('manageMembersDesc'), group ? String(ctx.members.length) : '')}
          ${row('vyDetDeleteConv', svg('trash'), T('deleteConv'), T('deleteConvDesc'), '', true)}
        </div>
      </div>
    `;

    wireDetailsActions(pane, ctx, { otherMem, myMem, muted, restricted, blocked });
  }

  function wireDetailsActions(pane, ctx, info) {
    const viewProfileAction = () => {
      if (!ctx.isGroup && info.otherMem) {
        close();
        ctx.openUserProfile(info.otherMem.user_id);
      } else {
        openGroupMembersModal(ctx, true);
      }
    };

    $('vyDetBack').onclick = close;
    $('vyDqProfile').onclick = viewProfileAction;
    $('vyDetViewProfile').onclick = viewProfileAction;
    $('vyDqAudio').onclick = $('vyDetAudioCall').onclick = () => window.VYBORA_CHAT?.startCall?.('audio');
    $('vyDqVideo').onclick = $('vyDetVideoCall').onclick = () => window.VYBORA_CHAT?.startCall?.('video');
    $('vyDqMute').onclick = $('vyDetMute').onclick = () => openMuteModal(ctx, pane);

    $('vyDetSharedMedia').onclick = () => openSharedMedia(ctx);
    $('vyDetSharedFiles').onclick = () => openSharedFiles(ctx);
    $('vyDetSharedLinks').onclick = () => openSharedLinks(ctx);
    $('vyDetSharedAudio').onclick = () => openSharedAudio(ctx);
    $('vyDetShot').onclick = () => { close(); window.VYBORA_CHAT_UI?.openScreenshot?.('full'); };

    $('vyDetWallpaper').onclick = () => openWallpaperModal(ctx);
    $('vyDetColor').onclick = () => openColorModal(ctx);
    $('vyDetColor').onclick = () => openColorModal(ctx);
    $('vyDetEmoji').onclick = () => openDefaultEmojiModal(ctx, pane);
    $('vyDetNicknames').onclick = () => openNicknamesModal(ctx, pane);
    $('vyDetAppearance').onclick = () => openAppearanceModal(ctx);

    $('vyDetSound').onclick = () => openSoundModal(ctx);
    $('vyDetDisappear').onclick = () => openDisappearingModal(ctx, pane);
    $('vyDetRestrict').onclick = () => toggleRestrict(ctx, pane, info.restricted);
    $('vyDetBlock').onclick = () => handleBlock(ctx, pane, info);
    $('vyDetReport').onclick = () => openReportModal(ctx, info.otherMem);

    $('vyDetCreateGroup').onclick = () => openCreateGroup(ctx);
    $('vyDetShareContact').onclick = () => openShareContactModal(ctx);
    $('vyDetManageMembers').onclick = () => openGroupMembersModal(ctx, false);
    $('vyDetDeleteConv').onclick = () => deleteConversation(ctx);
  }

  /* ------------------------------------------------------------------ */
  /* Shared Media, Files & Links                                        */
  /* ------------------------------------------------------------------ */
  async function fetchAllConvMessages(cid) {
    return await activeCtx.freshApi(`/rest/v1/messages?conversation_id=eq.${encodeURIComponent(cid)}&select=*&order=created_at.desc&limit=250`);
  }

  async function openSharedMedia(ctx) {
    BR.modal(`<div class="modal-head"><h3>${svg('image')} ${esc(T('sharedMedia'))}</h3><button class="iconbtn" aria-label="close" onclick="closeModal()">${svg('close')}</button></div><div id="vySharedMediaBody" class="empty">${esc(BR.tr('loading'))}</div>`);
    try {
      const rows = await fetchAllConvMessages(ctx.convId);
      const media = (rows || []).filter(m =>
        m.media_url && (m.message_type === 'image' || m.message_type === 'video' || /\.(png|jpe?g|webp|gif|mp4|mov|webm)(\?|$)/i.test(m.media_url))
      );
      const box = $('vySharedMediaBody');
      if (!box) return;
      if (!media.length) { box.className = 'empty'; box.textContent = T('noMedia'); return; }
      box.className = 'vy-media-grid';
      box.innerHTML = media.map(m => {
        const isVid = m.message_type === 'video' || /\.(mp4|mov|webm|m4v)(\?|$)/i.test(m.media_url);
        return isVid
          ? `<div class="vy-media-tile"><video src="${esc(m.media_url)}" controls playsinline preload="metadata"></video></div>`
          : `<div class="vy-media-tile" data-lb="${esc(m.media_url)}"><img src="${esc(m.media_url)}" alt="" loading="lazy"></div>`;
      }).join('');
      box.querySelectorAll('[data-lb]').forEach(t => t.onclick = () => ctx.openLightbox(t.dataset.lb));
    } catch (e) { $('vySharedMediaBody').textContent = e.message; }
  }

  async function openSharedFiles(ctx) {
    BR.modal(`<div class="modal-head"><h3>${svg('file')} ${esc(T('sharedFiles'))}</h3><button class="iconbtn" aria-label="close" onclick="closeModal()">${svg('close')}</button></div><div id="vySharedFilesBody" class="empty">${esc(BR.tr('loading'))}</div>`);
    try {
      const rows = await fetchAllConvMessages(ctx.convId);
      const files = (rows || []).filter(m => m.message_type === 'file' && m.media_url);
      const box = $('vySharedFilesBody');
      if (!box) return;
      if (!files.length) { box.className = 'empty'; box.textContent = T('noFiles'); return; }
      box.className = 'vy-list-scroll';
      box.innerHTML = files.map(m => {
        const name = m.file_name || m.metadata?.file_name || m.body || 'File';
        return `<div class="vy-item-card">
          <span style="font-size:22px">${svg('file', 22)}</span>
          <div class="vy-item-card-meta"><b>${esc(name)}</b><small>${esc(new Date(m.created_at).toLocaleString())}</small></div>
          <a class="btn secondary" href="${esc(m.media_url)}" target="_blank" rel="noopener" download="${esc(name)}" style="padding:7px 11px;font-size:12px">${esc(T('download'))}</a>
        </div>`;
      }).join('');
    } catch (e) { $('vySharedFilesBody').textContent = e.message; }
  }

  async function openSharedLinks(ctx) {
    BR.modal(`<div class="modal-head"><h3>${svg('link')} ${esc(T('sharedLinks'))}</h3><button class="iconbtn" aria-label="close" onclick="closeModal()">${svg('close')}</button></div><div id="vySharedLinksBody" class="empty">${esc(BR.tr('loading'))}</div>`);
    try {
      const rows = await fetchAllConvMessages(ctx.convId);
      const links = [];
      (rows || []).forEach(m => {
        const txt = String(m.content || m.body || '');
        const found = txt.match(/https?:\/\/[^\s<>"']+/gi) || [];
        found.forEach(url => links.push({ url, created_at: m.created_at }));
      });
      const box = $('vySharedLinksBody');
      if (!box) return;
      if (!links.length) { box.className = 'empty'; box.textContent = T('noLinks'); return; }
      box.className = 'vy-list-scroll';
      box.innerHTML = links.map(l => {
        let host = l.url;
        try { host = new URL(l.url).hostname; } catch { }
        return `<a class="vy-item-card" href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">
          <span style="font-size:20px">${svg('link', 20)}</span>
          <div class="vy-item-card-meta"><b>${esc(host)}</b><small>${esc(l.url)}</small></div>
        </a>`;
      }).join('');
    } catch (e) { $('vySharedLinksBody').textContent = e.message; }
  }

  async function openSharedAudio(ctx) {
    BR.modal(`<div class="modal-head"><h3>${svg('mic')} ${esc(T('sharedAudio'))}</h3><button class="iconbtn" aria-label="close" onclick="closeModal()">${svg('close')}</button></div><div id="vySharedAudioBody" class="empty">${esc(BR.tr('loading'))}</div>`);
    try {
      const rows = await fetchAllConvMessages(ctx.convId);
      const audio = (rows || []).filter(m => m.media_url && (m.message_type === 'audio' || m.message_type === 'voice' || /\.(webm|ogg|mp3|m4a|wav|opus)(\?|$)/i.test(m.media_url)));
      const box = $('vySharedAudioBody');
      if (!box) return;
      if (!audio.length) { box.className = 'empty'; box.textContent = T('noAudio'); return; }
      box.className = 'vy-list-scroll';
      box.innerHTML = audio.map(m => {
        const who = ctx.displayNameFor ? ctx.displayNameFor(m.sender_id) : '';
        const dur = m.metadata && m.metadata.duration ? fmtDur(m.metadata.duration) : '';
        return `<div class="vy-item-card">
          <span style="font-size:20px">${svg('mic', 20)}</span>
          <div class="vy-item-card-meta" style="flex:1">
            <b>${esc(who)}${dur ? ' · ' + esc(dur) : ''}</b>
            <small>${esc(new Date(m.created_at).toLocaleString())}</small>
            <audio src="${esc(m.media_url)}" controls preload="metadata" style="width:100%;margin-top:6px"></audio>
          </div>
        </div>`;
      }).join('');
    } catch (e) { $('vySharedAudioBody').textContent = e.message; }
  }

  function fmtDur(sec) {
    sec = Math.max(0, Math.round(Number(sec) || 0));
    return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
  }

  /* ------------------------------------------------------------------ */
  /* Personalization (Wallpaper, Color, Default Emoji, Nicknames, Appearance)*/
  /* ------------------------------------------------------------------ */
  function openWallpaperModal(ctx) {
    if (window.VYBORA_WALLPAPERS && window.VYBORA_WALLPAPERS.openForConversation) {
      window.VYBORA_WALLPAPERS.openForConversation(ctx.convId);
    } else {
      BR.toast('Wallpaper module not loaded');
    }
  }

  function openThemeModal(ctx) {
    if (window.VYBORA_CHAT?.openThemePicker) {
      window.VYBORA_CHAT.openThemePicker();
      const applyBtn = $('vyThemeApply');
      if (applyBtn) {
        const old = applyBtn.onclick;
        applyBtn.onclick = async () => {
          old();
          const savedTheme = window.VYBORA_CHAT.themeGet(ctx.convId);
          await persistConvSettings(ctx, { theme: savedTheme });
        };
      }
      const resetBtn = $('vyThemeReset');
      if (resetBtn) {
        const oldReset = resetBtn.onclick;
        resetBtn.onclick = async () => {
          oldReset();
          await persistConvSettings(ctx, { theme: null });
        };
      }
    }
  }

  function openColorModal(ctx) {
    const swatches = ['#7257e8', '#a855f7', '#ec4899', '#ef4444', '#f97316', '#10b981', '#06b6d4', '#2563eb', '#1e293b'];
    const cur = window.VYBORA_CHAT?.themeGet?.(ctx.convId) || {};
    let chosen = cur.out || '#7257e8';
    BR.modal(`<div class="modal-head"><h3>${svg('edit')} ${esc(T('chatColor'))}</h3><button class="iconbtn" aria-label="close" onclick="closeModal()">${svg('close')}</button></div>
      <p class="small muted">${esc(T('pickColor'))}</p>
      <div class="vy-color-grid" id="vyColSwatches">${swatches.map(c => `<button type="button" class="vy-color-dot ${chosen === c ? 'active' : ''}" data-c="${c}" style="background:${c}"></button>`).join('')}</div>
      <div class="field" style="display:flex;align-items:center;gap:10px"><input type="color" id="vyColCustom" value="${/^#[0-9a-f]{6}$/i.test(chosen) ? chosen : '#7257e8'}" style="width:52px;height:40px;padding:2px"><span class="small muted">${esc(T('customColor'))}</span></div>
      <div class="modal-actions"><button class="btn secondary" id="vyColReset">${esc(T('reset'))}</button><button class="btn" id="vyColSave">${esc(T('save'))}</button></div>`);

    const applyColor = async val => {
      const nextTheme = Object.assign({}, cur, { preset: cur.preset || 'classic', out: val });
      window.VYBORA_CHAT?.themeSave?.(ctx.convId, nextTheme);
      window.VYBORA_CHAT?.applyChatTheme?.();
      await persistConvSettings(ctx, { theme: nextTheme });
    };
    $('vyColSwatches').querySelectorAll('button').forEach(b => b.onclick = () => {
      chosen = b.dataset.c;
      $('vyColSwatches').querySelectorAll('button').forEach(x => x.classList.toggle('active', x === b));
      $('vyColCustom').value = chosen;
    });
    $('vyColCustom').oninput = e => { chosen = e.target.value; };
    $('vyColReset').onclick = async () => {
      await applyColor('');
      BR.closeModal();
      BR.toast(T('saved'));
    };
    $('vyColSave').onclick = async () => {
      await applyColor(chosen);
      BR.closeModal();
      BR.toast(T('saved'));
    };
  }

  function openDefaultEmojiModal(ctx, pane) {
    const options = ['👍', '❤️', '💜', '🔥', '😂', '😍', '🎉', '🙏', '✨', '💯', '🤩', '🫶', '😎', '🥳', '👏', '🤝', '🌸', '🚀'];
    const cur = ctx.getDisplayEmoji(ctx.convId);
    BR.modal(`<div class="modal-head"><h3>${esc(cur)} ${esc(T('defaultEmoji'))}</h3><button class="iconbtn" aria-label="close" onclick="closeModal()">${svg('close')}</button></div>
      <div class="vy-emoji-pick-grid" id="vyDefEmojiGrid">${options.map(e => `<button type="button" class="${cur === e ? 'active' : ''}" data-e="${e}">${e}</button>`).join('')}</div>`);
    $('vyDefEmojiGrid').querySelectorAll('button').forEach(b => b.onclick = async () => {
      const em = b.dataset.e;
      await persistConvSettings(ctx, { defaultEmoji: em });
      ctx.renderChatHeader();
      BR.closeModal();
      renderDetails(pane, ctx);
      BR.toast(T('saved'));
    });
  }

  async function rpc(name, body) {
    return api('/rest/v1/rpc/' + name, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: JSON.stringify(body || {})
    });
  }

  function openNicknamesModal(ctx, pane) {
    const list = ctx.members;
    const myId = me()?.id;
    const myMem = list.find(m => m.user_id === myId);
    const iLocked = !!(myMem && (myMem.nickname_locked === true || myMem.nickname_locked === 'true'));

    const rowFor = m => {
      const p = ctx.profiles.get(m.user_id);
      const isMe = m.user_id === myId;
      const priv = (ctx.privateNicks && ctx.privateNicks.get(m.user_id)) || '';
      const own = isMe ? (priv || m.nickname || '') : priv;
      const targetLocked = !!(m.nickname_locked === true || m.nickname_locked === 'true');
      const locked = !isMe && targetLocked;
      const lockedNote = locked ? `<div class="vy-nick-locked">${svg('lock', 13)}<span>${esc(T('nickLockedByUser'))}</span></div>` : '';
      const ownHint = (!isMe && !locked && m.nickname) ? `<div class="vy-nick-own">${esc(T('nickOwnLabel'))}: ${esc(m.nickname)}</div>` : '';
      return `<div class="vy-item-card" style="flex-wrap:wrap">
        ${ctx.avatarNode(p?.avatar_url, p?.full_name || 'User', false)}
        <div class="vy-item-card-meta"><b>${esc(p?.full_name || 'VYBORA User')}${isMe ? ' • ' + esc(T('you')) : ''}</b></div>
        <input class="vy-nick-in" data-uid="${esc(m.user_id)}" value="${esc(own)}" placeholder="${esc(T('nickPlaceholder'))}" ${locked ? 'disabled' : ''} style="width:100%;padding:9px 11px;border-radius:10px;border:1px solid var(--line);background:var(--surface);color:var(--text);${locked ? 'opacity:.6' : ''}">
        ${ownHint}
        ${lockedNote}
      </div>`;
    };

    const lockRow = `<div class="vy-item-card" style="background:rgba(var(--accent-rgb),.08);border-color:rgba(var(--accent-rgb),.28)">
      <div class="vy-det-ic">${svg('lock')}</div>
      <div class="vy-item-card-meta"><b>${esc(T('lockMyNick'))}</b><small>${esc(T('lockMyNickDesc'))}</small></div>
      <label class="vy-switch"><input type="checkbox" id="vyNickLockToggle" ${iLocked ? 'checked' : ''}><span class="vy-switch-track"><span class="vy-switch-thumb"></span></span></label>
    </div>`;

    BR.modal(`<div class="modal-head"><h3>${svg('user')} ${esc(T('nicknames'))}</h3><button class="iconbtn" aria-label="close" onclick="closeModal()">${svg('close')}</button></div>
      <div class="vy-list-scroll" id="vyNickList">${lockRow}${list.map(rowFor).join('')}</div>
      <div class="modal-actions"><button class="btn secondary" onclick="closeModal()">${esc(T('cancel'))}</button><button class="btn" id="vyNickSave">${esc(T('save'))}</button></div>`);

    const lockToggle = $('vyNickLockToggle');
    if (lockToggle) lockToggle.onchange = async () => {
      const want = lockToggle.checked;
      if (myMem) myMem.nickname_locked = want;
      try {
        await rpc('vybora_set_nickname_lock', { p_conversation_id: ctx.convId, p_locked: want });
      } catch {
        try { await ctx.resilientWrite('conversation_members', 'PATCH', `?conversation_id=eq.${encodeURIComponent(ctx.convId)}&user_id=eq.${encodeURIComponent(myId)}`, { nickname_locked: want }, 'return=minimal'); } catch { }
      }
      BR.toast(T('saved'));
      openNicknamesModal(ctx, pane);
    };

    $('vyNickSave').onclick = async () => {
      const nickMap = {};
      const jobs = [];
      $('vyNickList').querySelectorAll('.vy-nick-in').forEach(inp => {
        const uid = inp.dataset.uid;
        const val = inp.value.trim();
        const mem = ctx.members.find(x => x.user_id === uid);
        if (uid === myId) {
          if (mem) mem.nickname = val || null;
          jobs.push(rpc('vybora_set_nickname', { p_conversation_id: ctx.convId, p_target_user_id: uid, p_nickname: val || null })
            .catch(() => ctx.resilientWrite('conversation_members', 'PATCH', `?conversation_id=eq.${encodeURIComponent(ctx.convId)}&user_id=eq.${encodeURIComponent(uid)}`, { nickname: val || null }, 'return=minimal').catch(() => { })));
          return;
        }
        if (val) nickMap[uid] = val;
        const targetLocked = !!(mem && (mem.nickname_locked === true || mem.nickname_locked === 'true'));
        if (targetLocked) return;
        jobs.push(rpc('vybora_set_nickname', { p_conversation_id: ctx.convId, p_target_user_id: uid, p_nickname: val || null })
          .then(() => { if (val) ctx.privateNicks?.set(uid, val); else ctx.privateNicks?.delete(uid); })
          .catch(() => { }));
      });
      await Promise.all(jobs);
      await persistConvSettings(ctx, { nicknames: nickMap });
      ctx.renderChatHeader();
      BR.closeModal();
      renderDetails(pane, ctx);
      BR.toast(T('saved'));
    };
  }

  function openAppearanceModal(ctx) {
    const app = Object.assign({ shape: 'rounded', density: 'comfortable', textSize: 'medium' }, ctx.getConvPrefs(ctx.convId).appearance || {});
    BR.modal(`<div class="modal-head"><h3>${svg('settings')} ${esc(T('appearance'))}</h3><button class="iconbtn" aria-label="close" onclick="closeModal()">${svg('close')}</button></div>
      <div class="field"><label>${esc(T('shapeLabel'))}</label>
        <select id="vyAppShape">
          <option value="rounded">${esc(T('shapeRounded'))}</option>
          <option value="pill">${esc(T('shapePill'))}</option>
          <option value="classic">${esc(T('shapeClassic'))}</option>
        </select>
      </div>
      <div class="field"><label>${esc(T('densityLabel'))}</label>
        <select id="vyAppDensity">
          <option value="comfortable">${esc(T('densityComfort'))}</option>
          <option value="compact">${esc(T('densityCompact'))}</option>
        </select>
      </div>
      <div class="field"><label>${esc(T('sizeLabel'))}</label>
        <select id="vyAppSize">
          <option value="small">${esc(T('sizeSmall'))}</option>
          <option value="medium">${esc(T('sizeMedium'))}</option>
          <option value="large">${esc(T('sizeLarge'))}</option>
        </select>
      </div>
      <div class="modal-actions"><button class="btn secondary" onclick="closeModal()">${esc(T('cancel'))}</button><button class="btn" id="vyAppSave">${esc(T('save'))}</button></div>`);

    $('vyAppShape').value = app.shape;
    $('vyAppDensity').value = app.density;
    $('vyAppSize').value = app.textSize;
    $('vyAppSave').onclick = async () => {
      const next = { shape: $('vyAppShape').value, density: $('vyAppDensity').value, textSize: $('vyAppSize').value };
      await persistConvSettings(ctx, { appearance: next });
      ctx.applyAppearance();
      BR.closeModal();
      BR.toast(T('saved'));
    };
  }

  /* ------------------------------------------------------------------ */
  /* Privacy & Notifications                                            */
  /* ------------------------------------------------------------------ */
  function openMuteModal(ctx, pane) {
    const myMem = ctx.members.find(m => m.user_id === me()?.id);
    const currentlyMuted = ctx.isMuted(ctx.convId, myMem);
    const opts = [
      ['15m', T('mute15m'), 15 * 60000],
      ['1h', T('mute1h'), 3600000],
      ['8h', T('mute8h'), 8 * 3600000],
      ['24h', T('mute24h'), 24 * 3600000],
      ['forever', T('muteForever'), null]
    ];
    BR.modal(`<div class="modal-head"><h3>${svg('bell-off')} ${esc(T('muteNotifs'))}</h3><button class="iconbtn" aria-label="close" onclick="closeModal()">${svg('close')}</button></div>
      <div class="vy-list-scroll">
        ${currentlyMuted ? `<button type="button" class="btn" id="vyUnmuteNow">${esc(T('turnOn'))}</button>` : ''}
        ${opts.map(([k, lbl]) => `<button type="button" class="btn secondary" data-mk="${k}">${esc(lbl)}</button>`).join('')}
      </div>`);

    const applyMute = async isoVal => {
      ctx.saveConvPrefsLocal(ctx.convId, { mutedUntil: isoVal });
      if (myMem) myMem.muted_until = isoVal;
      try {
        await ctx.resilientWrite('conversation_members', 'PATCH', `?conversation_id=eq.${encodeURIComponent(ctx.convId)}&user_id=eq.${encodeURIComponent(me().id)}`, { muted_until: isoVal }, 'return=minimal');
      } catch { }
      BR.closeModal();
      renderDetails(pane, ctx);
      BR.toast(T('saved'));
    };
    if ($('vyUnmuteNow')) $('vyUnmuteNow').onclick = () => applyMute(null);
    opts.forEach(([k, , ms]) => {
      const btn = document.querySelector(`[data-mk="${k}"]`);
      if (btn) btn.onclick = () => applyMute(ms ? new Date(Date.now() + ms).toISOString() : '9999-12-31T23:59:59.000Z');
    });
  }

  function openSoundModal(ctx) {
    const myMem = ctx.members.find(m => m.user_id === me()?.id);
    const cur = myMem?.notification_sound || ctx.getConvPrefs(ctx.convId).sound || '';
    const sounds = ['', 'vybora', 'echo', 'chime', 'pop', 'none'];
    BR.modal(`<div class="modal-head"><h3>${svg('speaker')} ${esc(T('notifSound'))}</h3><button class="iconbtn" aria-label="close" onclick="closeModal()">${svg('close')}</button></div>
      <div class="vy-list-scroll" id="vySndList">${sounds.map(s => `
        <div class="vy-item-card">
          <div class="vy-item-card-meta"><b>${esc(s ? s.toUpperCase() : T('soundDefault'))}</b></div>
          ${s !== 'none' ? `<button type="button" class="btn ghost" data-test="${esc(s)}" style="padding:6px 10px;font-size:12px">${esc(T('soundTest'))}</button>` : ''}
          <button type="button" class="btn ${cur === s ? '' : 'secondary'}" data-pick="${esc(s)}" style="padding:6px 12px;font-size:12px">${cur === s ? svg('check', 16) : esc(T('save'))}</button>
        </div>
      `).join('')}</div>`);

    $('vySndList').querySelectorAll('[data-test]').forEach(b => b.onclick = () => window.VYBORA_CHAT?.playVySound?.(b.dataset.test || undefined));
    $('vySndList').querySelectorAll('[data-pick]').forEach(b => b.onclick = async () => {
      const val = b.dataset.pick;
      ctx.saveConvPrefsLocal(ctx.convId, { sound: val });
      if (myMem) myMem.notification_sound = val || null;
      try {
        await ctx.resilientWrite('conversation_members', 'PATCH', `?conversation_id=eq.${encodeURIComponent(ctx.convId)}&user_id=eq.${encodeURIComponent(me().id)}`, { notification_sound: val || null }, 'return=minimal');
      } catch { }
      BR.closeModal();
      BR.toast(T('saved'));
    });
  }

  function openDisappearingModal(ctx, pane) {
    const cur = ctx.getConvPrefs(ctx.convId).disappearingTtl || ctx.conv?.settings?.disappearingTtl || 0;
    const opts = [[0, T('disOff')], [3600, T('dis1h')], [86400, T('dis24h')], [604800, T('dis7d')]];
    BR.modal(`<div class="modal-head"><h3>${svg('clock')} ${esc(T('disappearing'))}</h3><button class="iconbtn" aria-label="close" onclick="closeModal()">${svg('close')}</button></div>
      <div class="vy-list-scroll">${opts.map(([v, lbl]) => `<button type="button" class="btn ${cur === v ? '' : 'secondary'}" data-ttl="${v}">${esc(lbl)}</button>`).join('')}</div>`);
    opts.forEach(([v]) => {
      const btn = document.querySelector(`[data-ttl="${v}"]`);
      if (btn) btn.onclick = async () => {
        if (!await BR.vyConfirm(T('disConfirm'))) return;
        await persistConvSettings(ctx, { disappearingTtl: v });
        BR.closeModal();
        renderDetails(pane, ctx);
        BR.toast(T('saved'));
      };
    });
  }

  async function toggleRestrict(ctx, pane, currentlyRestricted) {
    const ok = await BR.vyConfirm(currentlyRestricted ? T('unrestrictConfirm') : T('restrictConfirm'));
    if (!ok) return;
    const next = !currentlyRestricted;
    ctx.saveConvPrefsLocal(ctx.convId, { restricted: next });
    const myMem = ctx.members.find(m => m.user_id === me()?.id);
    if (myMem) myMem.is_restricted = next;
    try {
      await ctx.resilientWrite('conversation_members', 'PATCH', `?conversation_id=eq.${encodeURIComponent(ctx.convId)}&user_id=eq.${encodeURIComponent(me().id)}`, { is_restricted: next }, 'return=minimal');
    } catch { }
    ctx.renderBanner();
    renderDetails(pane, ctx);
    BR.toast(T('saved'));
  }

  async function handleBlock(ctx, pane, info) {
    if (!ctx.isGroup && info.otherMem) {
      const uid = info.otherMem.user_id;
      const ok = await BR.vyConfirm(info.blocked ? T('unblockConfirm') : T('blockConfirm'));
      if (!ok) return;
      try {
        if (info.blocked) {
          await api(`/rest/v1/blocked_users?blocker_id=eq.${encodeURIComponent(me().id)}&blocked_id=eq.${encodeURIComponent(uid)}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
        } else {
          await api('/rest/v1/blocked_users', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' }, body: JSON.stringify({ blocker_id: me().id, blocked_id: uid, block_type: 'user' }) });
        }
        await ctx.refreshChat({ keepDetails: true });
        open(window.VYBORA_CHAT_UI.getDetailsContext());
        BR.toast(T('saved'));
      } catch (e) { BR.toast(e.message); }
      return;
    }

    // Group: let user choose which member to block
    const others = ctx.members.filter(m => m.user_id !== me()?.id);
    BR.modal(`<div class="modal-head"><h3>${svg('block')} ${esc(T('pickMemberBlock'))}</h3><button class="iconbtn" aria-label="close" onclick="closeModal()">${svg('close')}</button></div>
      <div class="vy-list-scroll">${others.map(m => {
        const p = ctx.profiles.get(m.user_id);
        return `<div class="vy-item-card">
          ${ctx.avatarNode(p?.avatar_url, p?.full_name || 'User', false)}
          <div class="vy-item-card-meta"><b>${esc(p?.full_name || 'VYBORA User')}</b></div>
          <button type="button" class="btn danger" data-blk="${esc(m.user_id)}" style="padding:6px 11px;font-size:12px">${esc(T('blockUser'))}</button>
        </div>`;
      }).join('')}</div>`);
    document.querySelectorAll('[data-blk]').forEach(b => b.onclick = async () => {
      if (!await BR.vyConfirm(T('blockConfirm'))) return;
      try {
        await api('/rest/v1/blocked_users', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' }, body: JSON.stringify({ blocker_id: me().id, blocked_id: b.dataset.blk, block_type: 'user' }) });
        BR.closeModal();
        BR.toast(T('saved'));
      } catch (e) { BR.toast(e.message); }
    });
  }

  function openReportModal(ctx, otherMem) {
    const reasons = ['spam', 'abuse', 'violence', 'nudity', 'falseInfo', 'other'];
    BR.modal(`<div class="modal-head"><h3>${svg('info')} ${esc(T('reportConv'))}</h3><button class="iconbtn" aria-label="close" onclick="closeModal()">${svg('close')}</button></div>
      ${!ctx.isGroup && otherMem ? `<div class="field"><label>${esc(T('reportTarget'))}</label>
        <select id="vyRepTarget"><option value="user">${esc(T('reportUser'))}</option><option value="conversation">${esc(T('reportChat'))}</option></select>
      </div>` : ''}
      <div class="field"><label>${esc(T('reportReason'))}</label>
        <select id="vyRepReason">${reasons.map(r => `<option value="${r}">${esc(BR.vyT(r))}</option>`).join('')}</select>
      </div>
      <div class="field"><label>${esc(T('reportDetails'))}</label><textarea id="vyRepNotes" placeholder="${esc(T('reportDetails'))}"></textarea></div>
      <div class="modal-actions"><button class="btn secondary" onclick="closeModal()">${esc(T('cancel'))}</button><button class="btn danger" id="vyRepSubmit">${esc(T('submitReport'))}</button></div>`);

    $('vyRepSubmit').onclick = async () => {
      if (!await BR.vyConfirm(T('reportConfirm'))) return;
      const targetType = ($('vyRepTarget')?.value) || 'conversation';
      const targetId = targetType === 'user' && otherMem ? otherMem.user_id : ctx.convId;
      const reasonTxt = BR.vyT($('vyRepReason').value) + ($('vyRepNotes').value.trim() ? ' — ' + $('vyRepNotes').value.trim() : '');
      try {
        await api('/rest/v1/reports', {
          method: 'POST', headers: { Prefer: 'return=minimal' },
          body: JSON.stringify({ reporter_id: me().id, target_type: targetType, target_id: String(targetId), reason: reasonTxt })
        });
        BR.closeModal();
        BR.toast(T('reportSent'));
      } catch (e) { BR.toast(e.message); }
    };
  }

  /* ------------------------------------------------------------------ */
  /* Conversation Management (Create Group, Share Contact, Members, Del)*/
  /* ------------------------------------------------------------------ */
  async function openCreateGroup(ctx = null) {
    if (!me()) return;
    BR.modal(`<div class="modal-head"><h3>${svg('user')} ${esc(T('createGroup'))}</h3><button class="iconbtn" aria-label="close" onclick="closeModal()">${svg('close')}</button></div>
      <div class="field"><label>${esc(T('groupName'))}</label><input id="vyGrpName" placeholder="${esc(T('groupNamePh'))}"></div>
      <div class="field"><label>${esc(T('groupPhoto'))}</label><input id="vyGrpFile" type="file" accept="image/*"></div>
      <div class="field"><label>${esc(T('selectFriends'))}</label><div id="vyGrpFriends" class="vy-list-scroll"><div class="empty">${esc(BR.tr('loading'))}</div></div></div>
      <div class="modal-actions"><button class="btn secondary" onclick="closeModal()">${esc(T('cancel'))}</button><button class="btn" id="vyGrpCreate">${esc(T('createBtn'))}</button></div>`);

    const preselected = new Set();
    if (ctx && !ctx.isGroup) {
      const other = ctx.members.find(m => m.user_id !== me().id);
      if (other) preselected.add(other.user_id);
    }

    try {
      const people = await api(`/rest/v1/profiles?id=neq.${encodeURIComponent(me().id)}&select=id,full_name,avatar_url&limit=60`);
      const box = $('vyGrpFriends');
      box.innerHTML = (people || []).map(p => `
        <label class="vy-friend-chk">
          <input type="checkbox" value="${esc(p.id)}" ${preselected.has(p.id) ? 'checked' : ''}>
          <span>${esc(p.full_name || 'VYBORA User')}</span>
        </label>
      `).join('') || `<div class="empty">—</div>`;
    } catch (e) { $('vyGrpFriends').textContent = e.message; }

    $('vyGrpCreate').onclick = async () => {
      const selected = [...document.querySelectorAll('#vyGrpFriends input:checked')].map(i => i.value);
      if (!selected.length) return BR.toast(T('pickAtLeastOne'));
      const title = $('vyGrpName').value.trim() || 'VYBORA Group';
      const file = $('vyGrpFile').files?.[0];
      const btn = $('vyGrpCreate');
      btn.disabled = true;
      try {
        let avatar_url = null;
        if (file) avatar_url = await BR.uploadMedia(file, 'groups');
        const rw = window.VYBORA_CHAT_UI?.getDetailsContext?.().resilientWrite || ((t, m, q, p, pr) => api(`/rest/v1/${t}${q}`, { method: m, headers: { Prefer: pr }, body: JSON.stringify(p) }));
        const created = await rw('conversations', 'POST', '', { title, created_by: me().id, is_group: true, avatar_url }, 'return=representation');
        const conv = Array.isArray(created) ? created[0] : created;
        if (!conv?.id) throw new Error('Group creation failed');
        const memberRows = [{ conversation_id: conv.id, user_id: me().id, role: 'admin' }, ...selected.map(uid => ({ conversation_id: conv.id, user_id: uid, role: 'member' }))];
        await rw('conversation_members', 'POST', '', memberRows, 'resolution=ignore-duplicates,return=minimal');
        BR.closeModal();
        close();
        BR.navigate('messages');
        await window.VYBORA_CHAT_UI?.openChat?.(conv.id, title);
        BR.toast(T('groupCreated'));
      } catch (e) {
        btn.disabled = false;
        BR.toast(e.message);
      }
    };
  }

  async function openShareContactModal(ctx) {
    BR.modal(`<div class="modal-head"><h3>${svg('user')} ${esc(T('shareContactPick'))}</h3><button class="iconbtn" aria-label="close" onclick="closeModal()">${svg('close')}</button></div>
      <div id="vyShareContactList" class="vy-list-scroll"><div class="empty">${esc(BR.tr('loading'))}</div></div>`);
    try {
      const people = await api(`/rest/v1/profiles?id=neq.${encodeURIComponent(me().id)}&select=id,full_name,avatar_url&limit=60`);
      const box = $('vyShareContactList');
      box.innerHTML = (people || []).map(p => `
        <div class="vy-item-card" style="cursor:pointer" data-cid="${esc(p.id)}">
          ${ctx.avatarNode(p.avatar_url, p.full_name || 'User', false)}
          <div class="vy-item-card-meta"><b>${esc(p.full_name || 'VYBORA User')}</b></div>
          <button type="button" class="btn secondary" style="padding:6px 11px;font-size:12px">${svg('send', 16)}</button>
        </div>
      `).join('') || `<div class="empty">—</div>`;
      box.querySelectorAll('[data-cid]').forEach(el => el.onclick = async () => {
        const p = people.find(x => x.id === el.dataset.cid);
        if (!p) return;
        BR.closeModal();
        await window.VYBORA_CHAT_UI?.sendPayload?.({
          message_type: 'contact',
          body: JSON.stringify({ id: p.id, full_name: p.full_name, avatar_url: p.avatar_url }),
          metadata: { contact: { id: p.id, full_name: p.full_name, avatar_url: p.avatar_url } }
        });
        BR.toast(T('contactShared'));
      });
    } catch (e) { $('vyShareContactList').textContent = e.message; }
  }

  async function openGroupMembersModal(ctx, profileModeOnly = false) {
    if (!ctx.isGroup && !profileModeOnly) {
      return openCreateGroup(ctx);
    }
    const isAdmin = ctx.conv?.created_by === me()?.id || ctx.members.some(m => m.user_id === me()?.id && m.role === 'admin');
    BR.modal(`<div class="modal-head"><h3>${svg('user')} ${esc(profileModeOnly ? T('viewProfile') : T('manageMembers'))}</h3><button class="iconbtn" aria-label="close" onclick="closeModal()">${svg('close')}</button></div>
      ${!profileModeOnly && isAdmin ? `<div style="display:flex;gap:8px;margin:10px 0;flex-wrap:wrap">
        <button type="button" class="btn secondary" id="vyEditGrpBtn" style="font-size:12px">${svg('edit', 14)} ${esc(T('editGroupInfo'))}</button>
        <button type="button" class="btn" id="vyAddMemBtn" style="font-size:12px">${svg('plus', 14)} ${esc(T('addMember'))}</button>
      </div>` : ''}
      <div id="vyMembersList" class="vy-list-scroll">${ctx.members.map(m => {
        const p = ctx.profiles.get(m.user_id);
        const name = p?.full_name || 'VYBORA User';
        const canRemove = !profileModeOnly && isAdmin && m.user_id !== me()?.id;
        return `<div class="vy-item-card">
          ${ctx.avatarNode(p?.avatar_url, name, ctx.isOnline(p))}
          <div class="vy-item-card-meta">
            <b>${esc(name)}${m.role === 'admin' ? ` <small style="color:var(--accent)">(${esc(T('adminBadge'))})</small>` : ''}</b>
            <small>${esc(ctx.statusLabel(p))}</small>
          </div>
          <button type="button" class="btn secondary" data-vprof="${esc(m.user_id)}" style="padding:6px 10px;font-size:12px">${esc(T('profileBtn'))}</button>
          ${canRemove ? `<button type="button" class="btn danger" data-rm="${esc(m.user_id)}" data-rname="${esc(name)}" style="padding:6px 10px;font-size:12px">${esc(T('removeMember'))}</button>` : ''}
        </div>`;
      }).join('')}</div>
      ${!profileModeOnly ? `<div class="modal-actions"><button type="button" class="btn danger" id="vyLeaveGrpBtn">${esc(T('leaveGroup'))}</button></div>` : ''}`);

    document.querySelectorAll('[data-vprof]').forEach(b => b.onclick = () => { BR.closeModal(); close(); ctx.openUserProfile(b.dataset.vprof); });
    document.querySelectorAll('[data-rm]').forEach(b => b.onclick = async () => {
      if (!await BR.vyConfirm(T('removeConfirm', { name: b.dataset.rname }))) return;
      try {
        await api(`/rest/v1/conversation_members?conversation_id=eq.${encodeURIComponent(ctx.convId)}&user_id=eq.${encodeURIComponent(b.dataset.rm)}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
        await ctx.refreshChat({ keepDetails: true });
        BR.closeModal();
        open($('vyChatDetailsPane') ? window.VYBORA_CHAT_UI.getDetailsContext() : ctx);
      } catch (e) { BR.toast(e.message); }
    });
    if ($('vyLeaveGrpBtn')) $('vyLeaveGrpBtn').onclick = async () => {
      if (!await BR.vyConfirm(T('leaveConfirm'))) return;
      try {
        await api(`/rest/v1/conversation_members?conversation_id=eq.${encodeURIComponent(ctx.convId)}&user_id=eq.${encodeURIComponent(me().id)}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
        BR.closeModal();
        ctx.closeChat();
      } catch (e) { BR.toast(e.message); }
    };
    if ($('vyEditGrpBtn')) $('vyEditGrpBtn').onclick = () => openEditGroupInfo(ctx);
    if ($('vyAddMemBtn')) $('vyAddMemBtn').onclick = () => openAddMembersModal(ctx);
  }

  function openEditGroupInfo(ctx) {
    BR.modal(`<div class="modal-head"><h3>${svg('edit')} ${esc(T('editGroupInfo'))}</h3><button class="iconbtn" aria-label="close" onclick="closeModal()">${svg('close')}</button></div>
      <div class="field"><label>${esc(T('groupName'))}</label><input id="vyEdGrpName" value="${esc(ctx.conv?.title || '')}"></div>
      <div class="field"><label>${esc(T('groupPhoto'))}</label><input id="vyEdGrpFile" type="file" accept="image/*"></div>
      <div class="modal-actions"><button class="btn secondary" onclick="closeModal()">${esc(T('cancel'))}</button><button class="btn" id="vyEdGrpSave">${esc(T('save'))}</button></div>`);
    $('vyEdGrpSave').onclick = async () => {
      const title = $('vyEdGrpName').value.trim();
      const file = $('vyEdGrpFile').files?.[0];
      try {
        const patch = {};
        if (title) patch.title = title;
        if (file) patch.avatar_url = await BR.uploadMedia(file, 'groups');
        if (Object.keys(patch).length) {
          await ctx.resilientWrite('conversations', 'PATCH', `?id=eq.${encodeURIComponent(ctx.convId)}`, patch, 'return=minimal');
        }
        BR.closeModal();
        await ctx.refreshChat({ keepDetails: true });
        open(window.VYBORA_CHAT_UI.getDetailsContext());
        BR.toast(T('groupUpdated'));
      } catch (e) { BR.toast(e.message); }
    };
  }

  async function openAddMembersModal(ctx) {
    const existing = new Set(ctx.members.map(m => m.user_id));
    BR.modal(`<div class="modal-head"><h3>${svg('plus')} ${esc(T('addMember'))}</h3><button class="iconbtn" aria-label="close" onclick="closeModal()">${svg('close')}</button></div>
      <div id="vyAddMemList" class="vy-list-scroll"><div class="empty">${esc(BR.tr('loading'))}</div></div>
      <div class="modal-actions"><button class="btn secondary" onclick="closeModal()">${esc(T('cancel'))}</button><button class="btn" id="vyAddMemGo">${esc(T('save'))}</button></div>`);
    try {
      const people = await api(`/rest/v1/profiles?id=neq.${encodeURIComponent(me().id)}&select=id,full_name&limit=60`);
      const candidates = (people || []).filter(p => !existing.has(p.id));
      $('vyAddMemList').innerHTML = candidates.map(p => `<label class="vy-friend-chk"><input type="checkbox" value="${esc(p.id)}"><span>${esc(p.full_name || 'VYBORA User')}</span></label>`).join('') || `<div class="empty">—</div>`;
    } catch (e) { $('vyAddMemList').textContent = e.message; }
    $('vyAddMemGo').onclick = async () => {
      const ids = [...document.querySelectorAll('#vyAddMemList input:checked')].map(i => i.value);
      if (!ids.length) return BR.closeModal();
      try {
        await api('/rest/v1/conversation_members', {
          method: 'POST',
          headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' },
          body: JSON.stringify(ids.map(uid => ({ conversation_id: ctx.convId, user_id: uid, role: 'member' })))
        });
        BR.closeModal();
        await ctx.refreshChat({ keepDetails: true });
        open(window.VYBORA_CHAT_UI.getDetailsContext());
      } catch (e) { BR.toast(e.message); }
    };
  }

  async function deleteConversation(ctx) {
    const scope = await new Promise(resolve => {
      BR.modal(`<div class="modal-head"><h3>${svg('trash')} ${esc(T('deleteScopeTitle'))}</h3><button class="iconbtn" aria-label="close" onclick="closeModal()">${svg('close')}</button></div>
        <div class="post-menu" style="display:grid;gap:8px">
          <button class="btn secondary" id="vyDetDelMine">${esc(T('deleteForMe'))}</button>
          <button class="btn danger" id="vyDetDelAll">${esc(T('deleteForEveryone'))}</button>
        </div>
        <div class="modal-actions"><button class="btn secondary" onclick="closeModal()">${esc(T('cancel'))}</button></div>`);
      const done = v => { BR.closeModal?.(); resolve(v); };
      $('vyDetDelMine').onclick = () => done('me');
      $('vyDetDelAll').onclick = async () => {
        if (BR.vyConfirm && !await BR.vyConfirm(T('deleteConfirm'))) return;
        done('everyone');
      };
      const root = $('modalRoot');
      if (root) root.onclick = e => { if (e.target === root) resolve(null); };
    });
    if (!scope) return;
    try {
      const fxTarget = document.querySelector('.vy-det-hero') || document.querySelector(`[data-cid="${CSS.escape(String(ctx.convId))}"]`);
      try { if (fxTarget) window.VYBORA_TRASH?.suck?.(fxTarget); else window.VYBORA_SOUNDS?.play?.('balloon_deflate'); } catch { }
      if (scope === 'me') {
        try {
          await api('/rest/v1/rpc/vybora_delete_conversation_for_me', {
            method: 'POST',
            body: JSON.stringify({ p_conversation_id: ctx.convId })
          });
        } catch {
          try {
            await api(`/rest/v1/conversation_members?conversation_id=eq.${encodeURIComponent(ctx.convId)}&user_id=eq.${encodeURIComponent(me().id)}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ is_hidden: true }) });
          } catch {
            await api(`/rest/v1/conversation_members?conversation_id=eq.${encodeURIComponent(ctx.convId)}&user_id=eq.${encodeURIComponent(me().id)}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
          }
        }
      } else {
        try {
          await api('/rest/v1/rpc/vybora_delete_conversation_everyone', {
            method: 'POST',
            body: JSON.stringify({ p_conversation_id: ctx.convId })
          });
        } catch {
          try {
            await api(`/rest/v1/conversations?id=eq.${encodeURIComponent(ctx.convId)}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
          } catch {
            await api(`/rest/v1/conversation_members?conversation_id=eq.${encodeURIComponent(ctx.convId)}&user_id=eq.${encodeURIComponent(me().id)}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
          }
        }
      }
      try {
        localStorage.removeItem('vybora_conv_prefs_' + ctx.convId);
        localStorage.removeItem('vybora_chat_theme_' + ctx.convId);
      } catch { }
      window.VYBORA_CHAT_UI?.refresh?.();
      close();
      ctx.closeChat();
      BR.toast(T('deletedToast'));
    } catch (e) { BR.toast(e.message); }
  }

  /* ------------------------------------------------------------------ */
  /* Install                                                            */
  /* ------------------------------------------------------------------ */
  function install(bridge) {
    if (!bridge || bridge._chatDetailsInstalled) return;
    bridge._chatDetailsInstalled = true;
    BR = bridge;
    injectStyles();
  }

  window.VYBORA_CHAT_DETAILS = { install, open, close, isOpen, openCreateGroup };
  if (window.VYBORA_BRIDGE) install(window.VYBORA_BRIDGE);
  else document.addEventListener('DOMContentLoaded', () => { if (window.VYBORA_BRIDGE) install(window.VYBORA_BRIDGE); });
})();
