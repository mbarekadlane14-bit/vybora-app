/* VYBORA Localization & Language Switch Engine — 15 world languages */
(() => {
  'use strict';

  const SUPPORTED = ['ar', 'en', 'fr', 'tr', 'es', 'de', 'it', 'pt', 'ru', 'id', 'hi', 'ur', 'zh', 'ja', 'ko'];
  const RTL_LANGS = ['ar', 'ur'];
  const LANG_NAMES = {
    ar: 'العربية', en: 'English', fr: 'Français', tr: 'Türkçe', es: 'Español', de: 'Deutsch',
    it: 'Italiano', pt: 'Português', ru: 'Русский', id: 'Bahasa Indonesia', hi: 'हिन्दी',
    ur: 'اردو', zh: '中文', ja: '日本語', ko: '한국어'
  };

  function normalizeLang(raw) {
    const base = String(raw || '').trim().toLowerCase().split(/[-_]/)[0];
    return SUPPORTED.includes(base) ? base : 'en';
  }

  function getActiveLang() {
    let manual = false;
    try { manual = localStorage.getItem('vybora_lang_manual') === '1'; } catch {}
    let stored = '';
    try { stored = localStorage.getItem('vybora_lang') || ''; } catch {}
    const device = (navigator.languages && navigator.languages[0]) || navigator.language || document.documentElement.lang || 'en';
    return normalizeLang(manual && stored ? stored : device);
  }

  const STRINGS = {
    ar: {
      aiTagline: 'المساعد الذكي',
      reelsDesc: 'مقاطع قصيرة',
      musicDesc: 'الموسيقى والصوت',
      gamesDesc: 'ألعاب وتحديات',
      studioDesc: 'تعديل الصور والفلاتر',
      archiveDesc: 'المنشورات والقصص والمحادثات',
      settingsDesc: 'الخصوصية والمظهر والحساب',
      adminDesc: 'إدارة التوثيق والبلاغات',
      singlePlayer: 'ألعاب فردية',
      multiplayer: 'ألعاب جماعية',
      multiplayerNote: 'اختر اللعب ضد الروبوت أو محلياً. اللعب عن بُعد مع صديق يحتاج تفعيل قنوات Supabase الآمنة قبل إرسال دعوات حقيقية.',
      gamePianoSub: 'اضغط البلاطات السوداء بسرعة',
      gameFruitTitle: 'تقطيع الفواكه',
      gameFruitSub: 'اقطع الفواكه وتجنب تفويتها',
      gameRacingTitle: 'سباق السيارات',
      gameRacingSub: 'تجنب السيارات والعوائق',
      gameRunnerTitle: 'الجري والمغامرات',
      gameRunnerSub: 'اقفز وتجنب العوائق',
      gameMatchTitle: 'المطابقة والألغاز',
      gameMatchSub: 'طابق ثلاثة رموز أو أكثر',
      gameBubbleSub: 'اجمع الفقاعات المتشابهة',
      gameMemorySub: 'اختبر ذاكرتك',
      gameReactionSub: 'اختبر سرعة رد فعلك',
      gameGuessSub: 'خمن الرقم',
      vsBot: 'ضد الروبوت',
      localTwoPlayers: 'لاعبان محلياً',
      gameLudoSub: 'سباق نرد مبسط',
      gameChessTitle: 'الشطرنج',
      gameChessSub: 'لوحة محلية أولية',
      gameDominoTitle: 'الدومينو',
      gameQuizTitle: 'الأسئلة والمسابقات',
      gameQuizSub: 'اختبر معلوماتك',
      gameDrawTitle: 'الرسم والتخمين',
      gameDrawSub: 'ارسم كلمة وخمّنها',
      gamesLoadErr: 'تعذر تحميل ملف الألعاب games.js. تأكد أنه بجانب index.html ثم أعد النشر.',
      gameLaunchErr: 'حدث خطأ أثناء تشغيل اللعبة: ',
      ticTurn: 'دور اللاعب',
      ticWinner: 'الفائز:',
      ticDraw: 'تعادل',
      playAgain: 'إعادة اللعب',
      movesLabel: 'الحركات:',
      memoryDone: 'اكتملت اللعبة في {n} حركة',
      pressStart: 'اضغط ابدأ',
      start: 'ابدأ',
      waitLabel: 'انتظر...',
      dontTapEarly: 'لا تضغط قبل تغير اللون',
      tapNow: 'اضغط الآن!',
      reactionTime: 'زمن الاستجابة:',
      startedEarly: 'بدأ مبكراً! أعد المحاولة',
      waitGreen: 'انتظر اللون الأخضر ثم اضغط',
      guessRange: 'رقم بين 1 و50',
      guessBtn: 'تخمين',
      newNumber: 'رقم جديد',
      enter1to50: 'أدخل رقماً من 1 إلى 50',
      guessCorrect: 'صحيح! بعد {n} محاولات',
      guessHigher: 'الرقم أكبر',
      guessLower: 'الرقم أصغر',
      youLabel: 'أنت',
      noScoresYet: 'لا توجد نتائج بعد.',
      scoresNeedSql: 'تظهر لوحة النتائج بعد تنفيذ ملف SQL الإضافي.',
      noChallengesYet: 'لا توجد تحديات حالياً.',
      challengesNeedSql: 'تظهر التحديات بعد تنفيذ ملف SQL الإضافي.',
      addFriendsFirst: 'أضف أصدقاء أولاً',
      challengeSent: 'تم إرسال التحدي',
      challengesNeedDb: 'نفّذ تحديث قاعدة البيانات أولاً لإتاحة التحديات',
      resetBtn: 'إعادة ضبط',
      useInPost: 'استخدم في منشور',
      studioLocalNote: 'تتم معالجة الصورة داخل جهازك. لا تُرفع إلى الخادم إلا عند اختيار نشرها أو رفعها بنفسك.',
      pickImageOnly: 'اختر صورة فقط',
      pickImageFirst: 'اختر صورة أولاً',
      imagePrepErr: 'تعذر تجهيز الصورة',
      alreadyInstalled: 'VYBORA مثبت بالفعل',
      verifyModalNote: 'أرسل طلبك لمراجعته من إدارة VYBORA.',
      verifyReasonLabel: 'سبب طلب التوثيق',
      verifyReasonPh: 'اكتب سبب طلب التوثيق وروابط أو معلومات داعمة إن وجدت',
      sendRequest: 'إرسال الطلب',
      writeMoreDetails: 'اكتب تفاصيل أكثر عن طلبك',
      verifySent: 'تم إرسال طلب التوثيق',
      runSqlFirst: 'نفّذ تحديث SQL أولاً: ',
      verifyPageDesc: 'يمكنك طلب شارة التوثيق. تتم مراجعة الطلب يدوياً من الإدارة.',
      directVerifyTitle: 'توثيق حساب مباشرة',
      userUuidPh: 'معرّف المستخدم UUID',
      verifyUserBtn: 'توثيق الحساب',
      unverifyUserBtn: 'إلغاء التوثيق',
      recentAccounts: 'آخر الحسابات',
      enterUserUuid: 'أدخل UUID المستخدم',
      verifyUpdated: 'تم تحديث حالة التوثيق',
      reviewedBtn: 'تمت المراجعة',
      confirmDeleteAcc: 'سيتم حذف الحساب وبيانات المصادقة نهائياً. هل تريد المتابعة؟',
      confirmDeactivateAcc: 'سيتم تعطيل الحساب ومنع تسجيل الدخول. هل تريد المتابعة؟',
      finalConfirmAction: 'تأكيد أخير: هل أنت متأكد من تنفيذ هذا الإجراء؟',
      accountDeleted: 'تم حذف الحساب',
      accountDeactivated: 'تم تعطيل الحساب',
      accountActionFailed: 'تعذر تنفيذ إجراء الحساب',
      noFileSelected: 'لم يتم اختيار ملف',
      signInFirst: 'يجب تسجيل الدخول أولاً',
      fileTooLarge: 'حجم الملف يتجاوز 100MB',
      authFailed: 'فشل تسجيل الدخول أو التحقق',
      loadingChats: 'جاري تحميل المحادثات…',
      discoverPeople: 'اكتشف أشخاصاً على VYBORA',
      faqQ1: 'كيف أغير صورة ملفي؟',
      faqA1: 'افتح الملف الشخصي واضغط أيقونة الكاميرا فوق الصورة.',
      faqQ2: 'كيف أحظر حساباً؟',
      faqA2: 'افتح قائمة خيارات المنشور أو الملف الشخصي واختر الحظر.',
      passPolicyHint: '8 أحرف على الأقل، حرف كبير وصغير ورقم ورمز خاص.',
      passPolicyErr: 'يجب أن تحتوي كلمة المرور على 8+ أحرف وحرف كبير وصغير ورقم ورمز خاص',
      supportNotConfigured: 'لم يتم إعداد وسيلة التواصل الرسمية مع الدعم بعد.',
      nameRequired: 'الاسم مطلوب',
      emailUpdateFailed: 'فشل تحديث البريد الإلكتروني',
      emailVerifyNotice: 'قد يتطلب الأمر تأكيد البريد الإلكتروني',
      phoneUpdateFailed: 'فشل تحديث رقم الهاتف',
      phoneVerifyNotice: 'تم إرسال طلب تحديث الهاتف؛ أدخل رمز SMS عند الطلب',
      curPassRequired: 'كلمة المرور الحالية مطلوبة',
      confirmPassChange: 'هل تؤكد تغيير كلمة السر؟',
      passUpdateFailed: 'فشل تحديث كلمة السر',
      passVerifyFailed: 'فشل التحقق من كلمة السر: ',
      profileUnavailable: 'الملف الشخصي غير متاح',
      emptyAiReply: 'رد فارغ من الذكاء الاصطناعي',
      profileLockLocalNote: 'قفل الملف الشخصي تفضيل محلي؛ يتطلب تفعيل سياسات قاعدة البيانات لفرضه على الآخرين.',
      restoreFailed: 'فشل الاسترجاع: ',
      archiveErr: 'خطأ في الأرشيف: ',
      conversationTitle: 'محادثة',
      openConversation: 'فتح المحادثة',
      archiveChatFailed: 'فشل أرشفة المحادثة: ',
      storyTitle: 'قصة',
      storyArchiveFailed: 'فشل أرشفة القصة: ',
      reactionFailed: 'فشل التفاعل: ',
      deleteFailed: 'فشل الحذف: ',
      commentActionFailed: 'فشل إجراء التعليق: ',
      replyFailed: 'فشل الرد: ',
      commentErr: 'خطأ في التعليق: ',
      profileUpdateErr: 'تحديث الملف الشخصي: ',
      recordingTapStop: 'جارٍ التسجيل — اضغط لإيقافه',
      oneTapLogin: 'الدخول بلمسة واحدة',
      bioLabel: 'نبذة',
      locationLabel: 'الموقع',
      usernameLabel: 'اسم المستخدم',
      relSingle: 'أعزب / عزباء',
      relInRel: 'في علاقة',
      relMarried: 'متزوج / متزوجة',
      relEngaged: 'خاطب / مخطوبة',
      relComplicated: 'الأمر معقد',
      relPreferNot: 'أفضل عدم التحديد',
      reasonPrivacy: 'مخاوف الخصوصية',
      reasonNotifs: 'إشعارات كثيرة جداً',
      reasonBreak: 'أخذ استراحة',
      reasonSecurity: 'الأمان',
      reasonOther: 'أخرى',
      savedLoginExpired: 'انتهت صلاحية الجلسة المحفوظة',
      vyboraMember: 'عضو VYBORA',
      vyboraUser: 'مستخدم VYBORA',
      editCoverShort: 'تعديل صورة الغلاف',
      editAvatarShort: 'تعديل الصورة الشخصية',
      filterOriginal: 'الأصلي',
      filterVivid: 'زاهي',
      filterWarm: 'دافئ',
      filterCool: 'بارد',
      filterMono: 'أبيض وأسود',
      filterVintage: 'كلاسيكي',
      filterSoft: 'ناعم',
      filterDramatic: 'درامي'
    },
    en: {
      aiTagline: 'Smart assistant',
      reelsDesc: 'Short videos',
      musicDesc: 'Music & audio',
      gamesDesc: 'Games & challenges',
      studioDesc: 'Photo edits & filters',
      archiveDesc: 'Posts, stories & chats',
      settingsDesc: 'Privacy, theme & account',
      adminDesc: 'Verification & reports',
      singlePlayer: 'Single Player',
      multiplayer: 'Multiplayer',
      multiplayerNote: 'Play vs bot or locally. Remote friend rooms need verified Supabase Realtime configuration.',
      gamePianoSub: 'Tap the black tiles',
      gameFruitTitle: 'Fruit Slice',
      gameFruitSub: 'Slice falling fruits',
      gameRacingTitle: 'Car Racing',
      gameRacingSub: 'Dodge traffic',
      gameRunnerTitle: 'Runner Adventure',
      gameRunnerSub: 'Jump over obstacles',
      gameMatchTitle: 'Match Puzzle',
      gameMatchSub: 'Match three or more',
      gameBubbleSub: 'Clear matching bubbles',
      gameMemorySub: 'Test your memory',
      gameReactionSub: 'Test your reaction',
      gameGuessSub: 'Guess the number',
      vsBot: 'Vs bot',
      localTwoPlayers: 'Local two players',
      gameLudoSub: 'Dice race',
      gameChessTitle: 'Chess',
      gameChessSub: 'Local board prototype',
      gameDominoTitle: 'Dominoes',
      gameQuizTitle: 'Quiz Challenge',
      gameQuizSub: 'Test your knowledge',
      gameDrawTitle: 'Draw & Guess',
      gameDrawSub: 'Draw and guess',
      gamesLoadErr: 'Could not load games.js. Ensure it is next to index.html and redeploy.',
      gameLaunchErr: 'Failed to launch game: ',
      ticTurn: 'Player turn',
      ticWinner: 'Winner:',
      ticDraw: 'Draw',
      playAgain: 'Play again',
      movesLabel: 'Moves:',
      memoryDone: 'Completed in {n} moves',
      pressStart: 'Press Start',
      start: 'Start',
      waitLabel: 'Wait…',
      dontTapEarly: 'Do not tap before the color changes',
      tapNow: 'Tap now!',
      reactionTime: 'Reaction time:',
      startedEarly: 'Too early! Try again',
      waitGreen: 'Wait for green, then tap',
      guessRange: 'Number between 1 and 50',
      guessBtn: 'Guess',
      newNumber: 'New number',
      enter1to50: 'Enter a number from 1 to 50',
      guessCorrect: 'Correct! In {n} tries',
      guessHigher: 'Higher',
      guessLower: 'Lower',
      youLabel: 'You',
      noScoresYet: 'No scores yet.',
      scoresNeedSql: 'Leaderboard appears after running the SQL upgrade.',
      noChallengesYet: 'No challenges yet.',
      challengesNeedSql: 'Challenges appear after running the SQL upgrade.',
      addFriendsFirst: 'Add friends first',
      challengeSent: 'Challenge sent',
      challengesNeedDb: 'Run the database update first to enable challenges',
      resetBtn: 'Reset',
      useInPost: 'Use in post',
      studioLocalNote: 'Photos are processed on your device and are only uploaded when you choose to publish them.',
      pickImageOnly: 'Please choose an image file only',
      pickImageFirst: 'Choose an image first',
      imagePrepErr: 'Could not prepare image',
      alreadyInstalled: 'VYBORA is already installed',
      verifyModalNote: 'Submit your request for review by VYBORA.',
      verifyReasonLabel: 'Reason for verification',
      verifyReasonPh: 'Describe why your account should be verified and include links if helpful',
      sendRequest: 'Submit request',
      writeMoreDetails: 'Please provide more details',
      verifySent: 'Verification request sent',
      runSqlFirst: 'Run the SQL update first: ',
      verifyPageDesc: 'You can request a verification badge. Requests are reviewed manually.',
      directVerifyTitle: 'Verify account directly',
      userUuidPh: 'User UUID',
      verifyUserBtn: 'Verify account',
      unverifyUserBtn: 'Remove verification',
      recentAccounts: 'Recent accounts',
      enterUserUuid: 'Enter user UUID',
      verifyUpdated: 'Verification status updated',
      reviewedBtn: 'Mark reviewed',
      confirmDeleteAcc: 'Your account and authentication data will be permanently deleted. Continue?',
      confirmDeactivateAcc: 'Your account will be disabled and sign-in blocked. Continue?',
      finalConfirmAction: 'Final confirmation: are you sure you want to proceed?',
      accountDeleted: 'Account deleted',
      accountDeactivated: 'Account deactivated',
      accountActionFailed: 'Account action failed',
      noFileSelected: 'No file selected',
      signInFirst: 'Please sign in first',
      fileTooLarge: 'File size exceeds 100MB',
      authFailed: 'Authentication failed',
      loadingChats: 'Loading conversations…',
      discoverPeople: 'Discover people on VYBORA',
      faqQ1: 'How do I change my profile photo?',
      faqA1: 'Open Profile and tap the camera icon on your photo.',
      faqQ2: 'How do I block an account?',
      faqA2: 'Open a post or profile menu and choose Block.',
      passPolicyHint: 'At least 8 characters, uppercase, lowercase, number and special character.',
      passPolicyErr: 'Password must contain 8+ chars, uppercase, lowercase, number and special character',
      supportNotConfigured: 'The official support contact has not been configured yet.',
      nameRequired: 'Name is required',
      emailUpdateFailed: 'Email update failed',
      emailVerifyNotice: 'Email verification may be required',
      phoneUpdateFailed: 'Phone update failed',
      phoneVerifyNotice: 'Phone update submitted; verify the SMS if requested',
      curPassRequired: 'Current password is required',
      confirmPassChange: 'Confirm password change?',
      passUpdateFailed: 'Password update failed',
      passVerifyFailed: 'Password verification failed: ',
      profileUnavailable: 'Profile unavailable',
      emptyAiReply: 'Empty AI response',
      profileLockLocalNote: 'Profile lock is a local preference; database policies are required to enforce it for others.',
      restoreFailed: 'Restore failed: ',
      archiveErr: 'Archive error: ',
      conversationTitle: 'Conversation',
      openConversation: 'Open conversation',
      archiveChatFailed: 'Archive conversation failed: ',
      storyTitle: 'Story',
      storyArchiveFailed: 'Story archive failed: ',
      reactionFailed: 'Reaction failed: ',
      deleteFailed: 'Delete failed: ',
      commentActionFailed: 'Comment action failed: ',
      replyFailed: 'Reply failed: ',
      commentErr: 'Comment error: ',
      profileUpdateErr: 'Profile update: ',
      recordingTapStop: 'Recording — tap to stop',
      oneTapLogin: 'Continue with saved sign-in',
      bioLabel: 'Bio',
      locationLabel: 'Location',
      usernameLabel: 'Username',
      relSingle: 'Single',
      relInRel: 'In a relationship',
      relMarried: 'Married',
      relEngaged: 'Engaged',
      relComplicated: 'It’s complicated',
      relPreferNot: 'Prefer not to say',
      reasonPrivacy: 'Privacy concerns',
      reasonNotifs: 'Too many notifications',
      reasonBreak: 'Taking a break',
      reasonSecurity: 'Security',
      reasonOther: 'Other',
      savedLoginExpired: 'Saved sign-in expired',
      vyboraMember: 'VYBORA member',
      vyboraUser: 'VYBORA User',
      editCoverShort: 'Edit cover photo',
      editAvatarShort: 'Edit profile photo',
      filterOriginal: 'Original',
      filterVivid: 'Vivid',
      filterWarm: 'Warm',
      filterCool: 'Cool',
      filterMono: 'B&W',
      filterVintage: 'Vintage',
      filterSoft: 'Soft',
      filterDramatic: 'Dramatic'
    },
    fr: {
      aiTagline: 'Assistant intelligent',
      reelsDesc: 'Vidéos courtes',
      musicDesc: 'Musique et audio',
      gamesDesc: 'Jeux et défis',
      studioDesc: 'Retouche photo et filtres',
      archiveDesc: 'Publications, stories et chats',
      settingsDesc: 'Confidentialité, thème et compte',
      adminDesc: 'Vérification et signalements',
      singlePlayer: 'Solo',
      multiplayer: 'Multijoueur',
      multiplayerNote: 'Jouez contre le bot ou en local. Les salons à distance nécessitent Supabase Realtime.',
      gamePianoSub: 'Touchez les touches noires',
      gameFruitTitle: 'Tranche-Fruits',
      gameFruitSub: 'Coupez les fruits qui tombent',
      gameRacingTitle: 'Course auto',
      gameRacingSub: 'Évitez les obstacles',
      gameRunnerTitle: 'Course d’aventure',
      gameRunnerSub: 'Sautez par-dessus les obstacles',
      gameMatchTitle: 'Puzzle Match-3',
      gameMatchSub: 'Alignez trois symboles ou plus',
      gameBubbleSub: 'Associez les bulles identiques',
      gameMemorySub: 'Testez votre mémoire',
      gameReactionSub: 'Testez vos réflexes',
      gameGuessSub: 'Devinez le nombre',
      vsBot: 'Contre le bot',
      localTwoPlayers: '2 joueurs sur place',
      gameLudoSub: 'Course de dés',
      gameChessTitle: 'Échecs',
      gameChessSub: 'Échiquier local',
      gameDominoTitle: 'Dominos',
      gameQuizTitle: 'Quiz',
      gameQuizSub: 'Testez vos connaissances',
      gameDrawTitle: 'Dessiner et deviner',
      gameDrawSub: 'Dessinez un mot à deviner',
      gamesLoadErr: 'Impossible de charger games.js. Vérifiez qu’il se trouve à côté de index.html.',
      gameLaunchErr: 'Erreur lors du lancement du jeu : ',
      ticTurn: 'Tour du joueur',
      ticWinner: 'Gagnant :',
      ticDraw: 'Égalité',
      playAgain: 'Rejouer',
      movesLabel: 'Coups :',
      memoryDone: 'Terminé en {n} coups',
      pressStart: 'Appuyez sur Démarrer',
      start: 'Démarrer',
      waitLabel: 'Patientez…',
      dontTapEarly: 'N’appuyez pas avant le changement de couleur',
      tapNow: 'Appuyez maintenant !',
      reactionTime: 'Temps de réaction :',
      startedEarly: 'Trop tôt ! Réessayez',
      waitGreen: 'Attendez le vert puis appuyez',
      guessRange: 'Nombre entre 1 et 50',
      guessBtn: 'Deviner',
      newNumber: 'Nouveau nombre',
      enter1to50: 'Saisissez un nombre entre 1 et 50',
      guessCorrect: 'Bravo ! En {n} essais',
      guessHigher: 'Plus grand',
      guessLower: 'Plus petit',
      youLabel: 'Vous',
      noScoresYet: 'Aucun score pour le moment.',
      scoresNeedSql: 'Le classement apparaît après la mise à jour SQL.',
      noChallengesYet: 'Aucun défi pour le moment.',
      challengesNeedSql: 'Les défis apparaissent après la mise à jour SQL.',
      addFriendsFirst: 'Ajoutez d’abord des amis',
      challengeSent: 'Défi envoyé',
      challengesNeedDb: 'Exécutez la mise à jour SQL pour activer les défis',
      resetBtn: 'Réinitialiser',
      useInPost: 'Utiliser dans une publication',
      studioLocalNote: 'Les photos sont traitées sur votre appareil et ne sont envoyées que lorsque vous publiez.',
      pickImageOnly: 'Veuillez choisir uniquement une image',
      pickImageFirst: 'Choisissez d’abord une image',
      imagePrepErr: 'Impossible de préparer l’image',
      alreadyInstalled: 'VYBORA est déjà installé',
      verifyModalNote: 'Envoyez votre demande pour examen par l’équipe VYBORA.',
      verifyReasonLabel: 'Motif de la demande',
      verifyReasonPh: 'Expliquez pourquoi votre compte doit être vérifié',
      sendRequest: 'Envoyer la demande',
      writeMoreDetails: 'Veuillez ajouter plus de détails',
      verifySent: 'Demande de vérification envoyée',
      runSqlFirst: 'Exécutez d’abord la mise à jour SQL : ',
      verifyPageDesc: 'Vous pouvez demander le badge vérifié. Les demandes sont examinées manuellement.',
      directVerifyTitle: 'Vérifier un compte directement',
      userUuidPh: 'UUID de l’utilisateur',
      verifyUserBtn: 'Vérifier le compte',
      unverifyUserBtn: 'Retirer la vérification',
      recentAccounts: 'Comptes récents',
      enterUserUuid: 'Saisissez l’UUID utilisateur',
      verifyUpdated: 'Statut de vérification mis à jour',
      reviewedBtn: 'Marquer comme vérifié',
      confirmDeleteAcc: 'Votre compte sera définitivement supprimé. Continuer ?',
      confirmDeactivateAcc: 'Votre compte sera désactivé et la connexion bloquée. Continuer ?',
      finalConfirmAction: 'Confirmation finale : êtes-vous sûr de vouloir continuer ?',
      accountDeleted: 'Compte supprimé',
      accountDeactivated: 'Compte désactivé',
      accountActionFailed: 'Échec de l’action sur le compte',
      noFileSelected: 'Aucun fichier sélectionné',
      signInFirst: 'Veuillez d’abord vous connecter',
      fileTooLarge: 'La taille du fichier dépasse 100 Mo',
      authFailed: 'Échec de l’authentification',
      loadingChats: 'Chargement des conversations…',
      discoverPeople: 'Découvrir des membres sur VYBORA',
      faqQ1: 'Comment changer ma photo de profil ?',
      faqA1: 'Ouvrez votre profil et touchez l’icône appareil photo sur votre image.',
      faqQ2: 'Comment bloquer un compte ?',
      faqA2: 'Ouvrez le menu d’une publication ou d’un profil puis choisissez Bloquer.',
      passPolicyHint: 'Au moins 8 caractères, majuscule, minuscule, chiffre et caractère spécial.',
      passPolicyErr: 'Le mot de passe doit contenir 8+ caractères, majuscule, minuscule, chiffre et symbole',
      supportNotConfigured: 'Le contact officiel du support n’est pas encore configuré.',
      nameRequired: 'Le nom est requis',
      emailUpdateFailed: 'Échec de la mise à jour de l’e-mail',
      emailVerifyNotice: 'Une confirmation par e-mail peut être nécessaire',
      phoneUpdateFailed: 'Échec de la mise à jour du téléphone',
      phoneVerifyNotice: 'Mise à jour envoyée ; vérifiez le SMS si demandé',
      curPassRequired: 'Le mot de passe actuel est requis',
      confirmPassChange: 'Confirmer le changement de mot de passe ?',
      passUpdateFailed: 'Échec de la mise à jour du mot de passe',
      passVerifyFailed: 'Échec de vérification du mot de passe : ',
      profileUnavailable: 'Profil indisponible',
      emptyAiReply: 'Réponse IA vide',
      profileLockLocalNote: 'Le verrouillage du profil est local ; des règles serveur sont requises pour l’appliquer aux autres.',
      restoreFailed: 'Échec de la restauration : ',
      archiveErr: 'Erreur d’archive : ',
      conversationTitle: 'Conversation',
      openConversation: 'Ouvrir la conversation',
      archiveChatFailed: 'Échec de l’archivage : ',
      storyTitle: 'Story',
      storyArchiveFailed: 'Échec de l’archivage de la story : ',
      reactionFailed: 'Échec de la réaction : ',
      deleteFailed: 'Échec de la suppression : ',
      commentActionFailed: 'Échec de l’action : ',
      replyFailed: 'Échec de la réponse : ',
      commentErr: 'Erreur de commentaire : ',
      profileUpdateErr: 'Mise à jour du profil : ',
      recordingTapStop: 'Enregistrement… appuyer pour arrêter',
      oneTapLogin: 'Connexion rapide enregistrée',
      bioLabel: 'Bio',
      locationLabel: 'Lieu',
      usernameLabel: 'Nom d’utilisateur',
      relSingle: 'Célibataire',
      relInRel: 'En couple',
      relMarried: 'Marié(e)',
      relEngaged: 'Fiancé(e)',
      relComplicated: 'C’est compliqué',
      relPreferNot: 'Préfère ne pas préciser',
      reasonPrivacy: 'Confidentialité',
      reasonNotifs: 'Trop de notifications',
      reasonBreak: 'Faire une pause',
      reasonSecurity: 'Sécurité',
      reasonOther: 'Autre',
      savedLoginExpired: 'La session enregistrée a expiré',
      vyboraMember: 'Membre VYBORA',
      vyboraUser: 'Utilisateur VYBORA',
      editCoverShort: 'Modifier la couverture',
      editAvatarShort: 'Modifier la photo de profil',
      filterOriginal: 'Original',
      filterVivid: 'Vif',
      filterWarm: 'Chaud',
      filterCool: 'Froid',
      filterMono: 'N&B',
      filterVintage: 'Vintage',
      filterSoft: 'Doux',
      filterDramatic: 'Dramatique'
    },
    tr: {
      aiTagline: 'Akıllı asistan',
      reelsDesc: 'Kısa videolar',
      musicDesc: 'Müzik ve ses',
      gamesDesc: 'Oyunlar ve meydan okumalar',
      studioDesc: 'Fotoğraf düzenleme ve filtreler',
      archiveDesc: 'Gönderiler, hikâyeler ve sohbetler',
      settingsDesc: 'Gizlilik, tema ve hesap',
      adminDesc: 'Doğrulama ve şikayetler',
      singlePlayer: 'Tek Oyunculu',
      multiplayer: 'Çok Oyunculu',
      multiplayerNote: 'Bota karşı veya aynı cihazda oynayın. Uzak odalar için Supabase Realtime gerekir.',
      gamePianoSub: 'Siyah karelere dokun',
      gameFruitTitle: 'Meyve Kesme',
      gameFruitSub: 'Düşen meyveleri kes',
      gameRacingTitle: 'Araba Yarışı',
      gameRacingSub: 'Engellerden kaç',
      gameRunnerTitle: 'Koşu Macerası',
      gameRunnerSub: 'Engellerin üzerinden atla',
      gameMatchTitle: 'Eşleştirme Bulmacası',
      gameMatchSub: 'En az üç simgeyi eşleştir',
      gameBubbleSub: 'Aynı renk baloncukları patlat',
      gameMemorySub: 'Hafızanı test et',
      gameReactionSub: 'Tepki hızını ölç',
      gameGuessSub: 'Sayıyı tahmin et',
      vsBot: 'Bota karşı',
      localTwoPlayers: 'Aynı cihazda 2 oyuncu',
      gameLudoSub: 'Zar yarışı',
      gameChessTitle: 'Satranç',
      gameChessSub: 'Yerel satranç tahtası',
      gameDominoTitle: 'Domino',
      gameQuizTitle: 'Bilgi Yarışması',
      gameQuizSub: 'Bilgini sına',
      gameDrawTitle: 'Çiz ve Tahmin Et',
      gameDrawSub: 'Kelimeyi çiz ve tahmin et',
      gamesLoadErr: 'games.js yüklenemedi. index.html ile aynı klasörde olduğundan emin olun.',
      gameLaunchErr: 'Oyun başlatılamadı: ',
      ticTurn: 'Sıra',
      ticWinner: 'Kazanan:',
      ticDraw: 'Berabere',
      playAgain: 'Tekrar oyna',
      movesLabel: 'Hamle:',
      memoryDone: '{n} hamlede tamamlandı',
      pressStart: 'Başlat’a dokun',
      start: 'Başlat',
      waitLabel: 'Bekle…',
      dontTapEarly: 'Renk değişmeden dokunma',
      tapNow: 'Şimdi dokun!',
      reactionTime: 'Tepki süresi:',
      startedEarly: 'Çok erken! Tekrar dene',
      waitGreen: 'Yeşil olunca dokun',
      guessRange: '1 ile 50 arasında bir sayı',
      guessBtn: 'Tahmin et',
      newNumber: 'Yeni sayı',
      enter1to50: '1 ile 50 arasında bir sayı girin',
      guessCorrect: 'Doğru! {n} denemede',
      guessHigher: 'Daha büyük',
      guessLower: 'Daha küçük',
      youLabel: 'Sen',
      noScoresYet: 'Henüz skor yok.',
      scoresNeedSql: 'Skor tablosu SQL güncellemesinden sonra görünür.',
      noChallengesYet: 'Henüz meydan okuma yok.',
      challengesNeedSql: 'Meydan okumalar SQL güncellemesinden sonra görünür.',
      addFriendsFirst: 'Önce arkadaş ekleyin',
      challengeSent: 'Meydan okuma gönderildi',
      challengesNeedDb: 'Meydan okumalar için önce veritabanı güncellemesini çalıştırın',
      resetBtn: 'Sıfırla',
      useInPost: 'Gönderide kullan',
      studioLocalNote: 'Fotoğraflar cihazınızda işlenir; yalnızca paylaşmayı seçtiğinizde yüklenir.',
      pickImageOnly: 'Lütfen yalnızca görsel dosyası seçin',
      pickImageFirst: 'Önce bir fotoğraf seçin',
      imagePrepErr: 'Görsel hazırlanamadı',
      alreadyInstalled: 'VYBORA zaten yüklü',
      verifyModalNote: 'Talebinizi VYBORA incelemesi için gönderin.',
      verifyReasonLabel: 'Doğrulama nedeni',
      verifyReasonPh: 'Hesabınızın neden doğrulanması gerektiğini yazın',
      sendRequest: 'Talebi gönder',
      writeMoreDetails: 'Lütfen daha fazla ayrıntı yazın',
      verifySent: 'Doğrulama talebi gönderildi',
      runSqlFirst: 'Önce SQL güncellemesini çalıştırın: ',
      verifyPageDesc: 'Doğrulama rozeti isteyebilirsiniz. Talepler manuel incelenir.',
      directVerifyTitle: 'Hesabı doğrudan doğrula',
      userUuidPh: 'Kullanıcı UUID',
      verifyUserBtn: 'Hesabı doğrula',
      unverifyUserBtn: 'Doğrulamayı kaldır',
      recentAccounts: 'Son hesaplar',
      enterUserUuid: 'Kullanıcı UUID girin',
      verifyUpdated: 'Doğrulama durumu güncellendi',
      reviewedBtn: 'İncelendi',
      confirmDeleteAcc: 'Hesabınız ve kimlik verileriniz kalıcı olarak silinecek. Devam edilsin mi?',
      confirmDeactivateAcc: 'Hesabınız devre dışı bırakılacak ve giriş engellenecek. Devam edilsin mi?',
      finalConfirmAction: 'Son onay: bu işlemi gerçekleştirmek istediğinizden emin misiniz?',
      accountDeleted: 'Hesap silindi',
      accountDeactivated: 'Hesap devre dışı bırakıldı',
      accountActionFailed: 'Hesap işlemi başarısız',
      noFileSelected: 'Dosya seçilmedi',
      signInFirst: 'Lütfen önce giriş yapın',
      fileTooLarge: 'Dosya boyutu 100 MB sınırını aşıyor',
      authFailed: 'Kimlik doğrulama başarısız',
      loadingChats: 'Sohbetler yükleniyor…',
      discoverPeople: 'VYBORA’da insanları keşfet',
      faqQ1: 'Profil fotoğrafımı nasıl değiştiririm?',
      faqA1: 'Profili açın ve fotoğrafınızın üzerindeki kamera simgesine dokunun.',
      faqQ2: 'Bir hesabı nasıl engellerim?',
      faqA2: 'Bir gönderi veya profil menüsünü açıp Engelle’yi seçin.',
      passPolicyHint: 'En az 8 karakter, büyük harf, küçük harf, rakam ve özel karakter.',
      passPolicyErr: 'Şifre en az 8 karakter, büyük/küçük harf, rakam ve özel karakter içermelidir',
      supportNotConfigured: 'Resmi destek iletişimi henüz yapılandırılmadı.',
      nameRequired: 'Ad gereklidir',
      emailUpdateFailed: 'E-posta güncellenemedi',
      emailVerifyNotice: 'E-posta doğrulaması gerekebilir',
      phoneUpdateFailed: 'Telefon güncellenemedi',
      phoneVerifyNotice: 'Telefon güncellemesi gönderildi; istenirse SMS kodunu doğrulayın',
      curPassRequired: 'Mevcut şifre gereklidir',
      confirmPassChange: 'Şifre değişikliği onaylansın mı?',
      passUpdateFailed: 'Şifre güncellenemedi',
      passVerifyFailed: 'Şifre doğrulanamadı: ',
      profileUnavailable: 'Profil kullanılamıyor',
      emptyAiReply: 'Yapay zekâdan boş yanıt geldi',
      profileLockLocalNote: 'Profil kilidi yerel bir tercihtir; diğer kullanıcılar için veritabanı kuralları gerekir.',
      restoreFailed: 'Geri yüklenemedi: ',
      archiveErr: 'Arşiv hatası: ',
      conversationTitle: 'Sohbet',
      openConversation: 'Sohbeti aç',
      archiveChatFailed: 'Sohbet arşivlenemedi: ',
      storyTitle: 'Hikâye',
      storyArchiveFailed: 'Hikâye arşivlenemedi: ',
      reactionFailed: 'Tepki başarısız: ',
      deleteFailed: 'Silinemedi: ',
      commentActionFailed: 'Yorum işlemi başarısız: ',
      replyFailed: 'Yanıt gönderilemedi: ',
      commentErr: 'Yorum hatası: ',
      profileUpdateErr: 'Profil güncellemesi: ',
      recordingTapStop: 'Kaydediliyor… durdurmak için dokunun',
      oneTapLogin: 'Kayıtlı giriş ile devam et',
      bioLabel: 'Hakkında',
      locationLabel: 'Konum',
      usernameLabel: 'Kullanıcı adı',
      relSingle: 'Bekar',
      relInRel: 'İlişkisi var',
      relMarried: 'Evli',
      relEngaged: 'Nişanlı',
      relComplicated: 'Karmaşık',
      relPreferNot: 'Belirtmek istemiyorum',
      reasonPrivacy: 'Gizlilik endişeleri',
      reasonNotifs: 'Çok fazla bildirim',
      reasonBreak: 'Ara veriyorum',
      reasonSecurity: 'Güvenlik',
      reasonOther: 'Diğer',
      savedLoginExpired: 'Kayıtlı oturumun süresi doldu',
      vyboraMember: 'VYBORA üyesi',
      vyboraUser: 'VYBORA Kullanıcısı',
      editCoverShort: 'Kapak fotoğrafını düzenle',
      editAvatarShort: 'Profil fotoğrafını düzenle',
      filterOriginal: 'Orijinal',
      filterVivid: 'Canlı',
      filterWarm: 'Sıcak',
      filterCool: 'Soğuk',
      filterMono: 'S&B',
      filterVintage: 'Vintage',
      filterSoft: 'Yumuşak',
      filterDramatic: 'Dramatik'
    }
  };

  /* Core UI strings for the additional world languages (nav / settings / alerts).
     Any key not present here gracefully falls back to English via getStr(). */
  const WORLD = {
    es: {
      home: 'Inicio', profile: 'Perfil', reels: 'Reels', messenger: 'Mensajes', ai: 'VYBORA AI', notifications: 'Notificaciones', settings: 'Ajustes', friends: 'Amigos', more: 'Más', archive: 'Archivo',
      comment: 'Comentar', share: 'Compartir', like: 'Me gusta', love: 'Me encanta', haha: 'Jaja', wow: 'Asombro', sad: 'Triste', angry: 'Enfadado', reactions: 'Reacciones', report: 'Reportar', block: 'Bloquear', unblock: 'Desbloquear', cancel: 'Cancelar', save: 'Guardar', follow: 'Seguir', following: 'Siguiendo', message: 'Mensaje', publish: 'Publicar', refresh: 'Actualizar', send: 'Enviar', editProfile: 'Editar perfil', logout: 'Cerrar sesión', search: 'Buscar en VYBORA…',
      language: 'Idioma', welcome: 'Bienvenido a VYBORA', login: 'Iniciar sesión', signup: 'Crear cuenta', email: 'Correo', password: 'Contraseña', forgot: '¿Olvidaste tu contraseña?', firstName: 'Nombre', lastName: 'Apellido', gender: 'Género', male: 'Hombre', female: 'Mujer', other: 'Prefiero no decir', createAccount: 'Crear cuenta', verify: 'Verificar cuenta', yourProfile: 'Tu perfil', community: 'Comunidad', privacy: 'Privacidad', addStory: 'Añadir historia', whatsOnMind: '¿Qué estás pensando?', writeMessage: 'Escribe un mensaje…', posts: 'Publicaciones', about: 'Acerca de', appearance: 'Apariencia', account: 'Cuenta', people: 'Personas en VYBORA', loading: 'Cargando…', noPosts: 'Aún no hay publicaciones.', noComments: 'Aún no hay comentarios.', noChats: 'Aún no hay conversaciones.', noNotifs: 'Aún no hay notificaciones.', noPeople: 'Aún no hay otros perfiles.', suggestions: 'Sugerencias', tagline: 'Conecta. Crea. Descubre.', customize: 'Personalizar apariencia', themeLight: 'Claro', themeDark: 'Oscuro', themeSystem: 'Sistema',
      postPrivacy: 'Privacidad de la publicación', privacyPublic: 'Público', privacyFriends: 'Solo amigos', privacyPrivate: 'Solo yo',
      general: 'General', private: 'Privado y seguridad', verification: 'Verificación de cuenta', sound: 'Sonido', normalMode: 'Modo normal', crystalMode: 'Modo cristal', soundSettings: 'Ajustes de sonido', settingsHome: 'Ajustes', back: 'Atrás',
      welcomeBack: 'Bienvenido de nuevo', loggedOut: 'Sesión cerrada', copied: 'Copiado', profileUpdated: 'Perfil actualizado'
    },
    de: {
      home: 'Startseite', profile: 'Profil', reels: 'Reels', messenger: 'Nachrichten', ai: 'VYBORA AI', notifications: 'Benachrichtigungen', settings: 'Einstellungen', friends: 'Freunde', more: 'Mehr', archive: 'Archiv',
      comment: 'Kommentieren', share: 'Teilen', like: 'Gefällt mir', love: 'Liebe', haha: 'Haha', wow: 'Wow', sad: 'Traurig', angry: 'Wütend', reactions: 'Reaktionen', report: 'Melden', block: 'Blockieren', unblock: 'Entsperren', cancel: 'Abbrechen', save: 'Speichern', follow: 'Folgen', following: 'Folgt', message: 'Nachricht', publish: 'Veröffentlichen', refresh: 'Aktualisieren', send: 'Senden', editProfile: 'Profil bearbeiten', logout: 'Abmelden', search: 'VYBORA durchsuchen…',
      language: 'Sprache', welcome: 'Willkommen bei VYBORA', login: 'Anmelden', signup: 'Konto erstellen', email: 'E-Mail', password: 'Passwort', forgot: 'Passwort vergessen?', firstName: 'Vorname', lastName: 'Nachname', gender: 'Geschlecht', male: 'Männlich', female: 'Weiblich', other: 'Keine Angabe', createAccount: 'Konto erstellen', verify: 'Konto bestätigen', yourProfile: 'Dein Profil', community: 'Community', privacy: 'Datenschutz', addStory: 'Story hinzufügen', whatsOnMind: 'Woran denkst du?', writeMessage: 'Nachricht schreiben…', posts: 'Beiträge', about: 'Info', appearance: 'Erscheinungsbild', account: 'Konto', people: 'Personen auf VYBORA', loading: 'Wird geladen…', noPosts: 'Noch keine Beiträge.', noComments: 'Noch keine Kommentare.', noChats: 'Noch keine Unterhaltungen.', noNotifs: 'Noch keine Benachrichtigungen.', noPeople: 'Noch keine weiteren Profile.', suggestions: 'Vorschläge', tagline: 'Verbinden. Erstellen. Entdecken.', customize: 'Erscheinungsbild anpassen', themeLight: 'Hell', themeDark: 'Dunkel', themeSystem: 'System',
      postPrivacy: 'Beitrags-Privatsphäre', privacyPublic: 'Öffentlich', privacyFriends: 'Nur Freunde', privacyPrivate: 'Nur ich',
      general: 'Allgemein', private: 'Privat & Sicherheit', verification: 'Kontoverifizierung', sound: 'Ton', normalMode: 'Normalmodus', crystalMode: 'Kristallmodus', soundSettings: 'Toneinstellungen', settingsHome: 'Einstellungen', back: 'Zurück',
      welcomeBack: 'Willkommen zurück', loggedOut: 'Abgemeldet', copied: 'Kopiert', profileUpdated: 'Profil aktualisiert'
    },
    it: {
      home: 'Home', profile: 'Profilo', reels: 'Reels', messenger: 'Messaggi', ai: 'VYBORA AI', notifications: 'Notifiche', settings: 'Impostazioni', friends: 'Amici', more: 'Altro', archive: 'Archivio',
      comment: 'Commenta', share: 'Condividi', like: 'Mi piace', love: 'Adoro', haha: 'Ahah', wow: 'Wow', sad: 'Triste', angry: 'Arrabbiato', reactions: 'Reazioni', report: 'Segnala', block: 'Blocca', unblock: 'Sblocca', cancel: 'Annulla', save: 'Salva', follow: 'Segui', following: 'Segui già', message: 'Messaggio', publish: 'Pubblica', refresh: 'Aggiorna', send: 'Invia', editProfile: 'Modifica profilo', logout: 'Esci', search: 'Cerca su VYBORA…',
      language: 'Lingua', welcome: 'Benvenuto su VYBORA', login: 'Accedi', signup: 'Crea account', email: 'Email', password: 'Password', forgot: 'Password dimenticata?', firstName: 'Nome', lastName: 'Cognome', gender: 'Genere', male: 'Uomo', female: 'Donna', other: 'Preferisco non dirlo', createAccount: 'Crea account', verify: 'Verifica account', yourProfile: 'Il tuo profilo', community: 'Community', privacy: 'Privacy', addStory: 'Aggiungi storia', whatsOnMind: 'A cosa stai pensando?', writeMessage: 'Scrivi un messaggio…', posts: 'Post', about: 'Informazioni', appearance: 'Aspetto', account: 'Account', people: 'Persone su VYBORA', loading: 'Caricamento…', noPosts: 'Nessun post ancora.', noComments: 'Nessun commento ancora.', noChats: 'Nessuna conversazione ancora.', noNotifs: 'Nessuna notifica ancora.', noPeople: 'Nessun altro profilo ancora.', suggestions: 'Suggerimenti', tagline: 'Connetti. Crea. Scopri.', customize: 'Personalizza aspetto', themeLight: 'Chiaro', themeDark: 'Scuro', themeSystem: 'Sistema',
      postPrivacy: 'Privacy del post', privacyPublic: 'Pubblico', privacyFriends: 'Solo amici', privacyPrivate: 'Solo io',
      general: 'Generale', private: 'Privato e sicurezza', verification: 'Verifica account', sound: 'Suono', normalMode: 'Modalità normale', crystalMode: 'Modalità cristallo', soundSettings: 'Impostazioni suono', settingsHome: 'Impostazioni', back: 'Indietro',
      welcomeBack: 'Bentornato', loggedOut: 'Disconnesso', copied: 'Copiato', profileUpdated: 'Profilo aggiornato'
    },
    pt: {
      home: 'Início', profile: 'Perfil', reels: 'Reels', messenger: 'Mensagens', ai: 'VYBORA AI', notifications: 'Notificações', settings: 'Configurações', friends: 'Amigos', more: 'Mais', archive: 'Arquivo',
      comment: 'Comentar', share: 'Compartilhar', like: 'Curtir', love: 'Amei', haha: 'Haha', wow: 'Uau', sad: 'Triste', angry: 'Bravo', reactions: 'Reações', report: 'Denunciar', block: 'Bloquear', unblock: 'Desbloquear', cancel: 'Cancelar', save: 'Salvar', follow: 'Seguir', following: 'Seguindo', message: 'Mensagem', publish: 'Publicar', refresh: 'Atualizar', send: 'Enviar', editProfile: 'Editar perfil', logout: 'Sair', search: 'Pesquisar no VYBORA…',
      language: 'Idioma', welcome: 'Bem-vindo ao VYBORA', login: 'Entrar', signup: 'Criar conta', email: 'E-mail', password: 'Senha', forgot: 'Esqueceu a senha?', firstName: 'Nome', lastName: 'Sobrenome', gender: 'Gênero', male: 'Homem', female: 'Mulher', other: 'Prefiro não dizer', createAccount: 'Criar conta', verify: 'Verificar conta', yourProfile: 'Seu perfil', community: 'Comunidade', privacy: 'Privacidade', addStory: 'Adicionar story', whatsOnMind: 'No que você está pensando?', writeMessage: 'Escreva uma mensagem…', posts: 'Publicações', about: 'Sobre', appearance: 'Aparência', account: 'Conta', people: 'Pessoas no VYBORA', loading: 'Carregando…', noPosts: 'Ainda sem publicações.', noComments: 'Ainda sem comentários.', noChats: 'Ainda sem conversas.', noNotifs: 'Ainda sem notificações.', noPeople: 'Ainda sem outros perfis.', suggestions: 'Sugestões', tagline: 'Conecte. Crie. Descubra.', customize: 'Personalizar aparência', themeLight: 'Claro', themeDark: 'Escuro', themeSystem: 'Sistema',
      postPrivacy: 'Privacidade da publicação', privacyPublic: 'Público', privacyFriends: 'Somente amigos', privacyPrivate: 'Somente eu',
      general: 'Geral', private: 'Privado e segurança', verification: 'Verificação de conta', sound: 'Som', normalMode: 'Modo normal', crystalMode: 'Modo cristal', soundSettings: 'Configurações de som', settingsHome: 'Configurações', back: 'Voltar',
      welcomeBack: 'Bem-vindo de volta', loggedOut: 'Sessão encerrada', copied: 'Copiado', profileUpdated: 'Perfil atualizado'
    },
    ru: {
      home: 'Главная', profile: 'Профиль', reels: 'Рилсы', messenger: 'Сообщения', ai: 'VYBORA AI', notifications: 'Уведомления', settings: 'Настройки', friends: 'Друзья', more: 'Ещё', archive: 'Архив',
      comment: 'Комментировать', share: 'Поделиться', like: 'Нравится', love: 'Люблю', haha: 'Ха-ха', wow: 'Вау', sad: 'Грустно', angry: 'Злой', reactions: 'Реакции', report: 'Пожаловаться', block: 'Заблокировать', unblock: 'Разблокировать', cancel: 'Отмена', save: 'Сохранить', follow: 'Подписаться', following: 'Вы подписаны', message: 'Сообщение', publish: 'Опубликовать', refresh: 'Обновить', send: 'Отправить', editProfile: 'Изменить профиль', logout: 'Выйти', search: 'Поиск в VYBORA…',
      language: 'Язык', welcome: 'Добро пожаловать в VYBORA', login: 'Войти', signup: 'Создать аккаунт', email: 'Эл. почта', password: 'Пароль', forgot: 'Забыли пароль?', firstName: 'Имя', lastName: 'Фамилия', gender: 'Пол', male: 'Мужчина', female: 'Женщина', other: 'Не указывать', createAccount: 'Создать аккаунт', verify: 'Подтвердить аккаунт', yourProfile: 'Ваш профиль', community: 'Сообщество', privacy: 'Конфиденциальность', addStory: 'Добавить историю', whatsOnMind: 'О чём вы думаете?', writeMessage: 'Напишите сообщение…', posts: 'Записи', about: 'О себе', appearance: 'Внешний вид', account: 'Аккаунт', people: 'Люди в VYBORA', loading: 'Загрузка…', noPosts: 'Пока нет записей.', noComments: 'Пока нет комментариев.', noChats: 'Пока нет бесед.', noNotifs: 'Пока нет уведомлений.', noPeople: 'Пока нет других профилей.', suggestions: 'Рекомендации', tagline: 'Общайтесь. Создавайте. Открывайте.', customize: 'Настроить внешний вид', themeLight: 'Светлая', themeDark: 'Тёмная', themeSystem: 'Системная',
      postPrivacy: 'Приватность записи', privacyPublic: 'Публично', privacyFriends: 'Только друзья', privacyPrivate: 'Только я',
      general: 'Общие', private: 'Приватность и безопасность', verification: 'Подтверждение аккаунта', sound: 'Звук', normalMode: 'Обычный режим', crystalMode: 'Кристальный режим', soundSettings: 'Настройки звука', settingsHome: 'Настройки', back: 'Назад',
      welcomeBack: 'С возвращением', loggedOut: 'Вы вышли', copied: 'Скопировано', profileUpdated: 'Профиль обновлён'
    },
    id: {
      home: 'Beranda', profile: 'Profil', reels: 'Reels', messenger: 'Pesan', ai: 'VYBORA AI', notifications: 'Notifikasi', settings: 'Pengaturan', friends: 'Teman', more: 'Lainnya', archive: 'Arsip',
      comment: 'Komentar', share: 'Bagikan', like: 'Suka', love: 'Cinta', haha: 'Haha', wow: 'Wow', sad: 'Sedih', angry: 'Marah', reactions: 'Reaksi', report: 'Laporkan', block: 'Blokir', unblock: 'Buka blokir', cancel: 'Batal', save: 'Simpan', follow: 'Ikuti', following: 'Mengikuti', message: 'Pesan', publish: 'Terbitkan', refresh: 'Segarkan', send: 'Kirim', editProfile: 'Edit profil', logout: 'Keluar', search: 'Cari di VYBORA…',
      language: 'Bahasa', welcome: 'Selamat datang di VYBORA', login: 'Masuk', signup: 'Buat akun', email: 'Email', password: 'Kata sandi', forgot: 'Lupa kata sandi?', firstName: 'Nama depan', lastName: 'Nama belakang', gender: 'Jenis kelamin', male: 'Pria', female: 'Wanita', other: 'Tidak menyebutkan', createAccount: 'Buat akun', verify: 'Verifikasi akun', yourProfile: 'Profil Anda', community: 'Komunitas', privacy: 'Privasi', addStory: 'Tambah cerita', whatsOnMind: 'Apa yang Anda pikirkan?', writeMessage: 'Tulis pesan…', posts: 'Postingan', about: 'Tentang', appearance: 'Tampilan', account: 'Akun', people: 'Orang di VYBORA', loading: 'Memuat…', noPosts: 'Belum ada postingan.', noComments: 'Belum ada komentar.', noChats: 'Belum ada percakapan.', noNotifs: 'Belum ada notifikasi.', noPeople: 'Belum ada profil lain.', suggestions: 'Saran', tagline: 'Terhubung. Berkarya. Jelajahi.', customize: 'Sesuaikan tampilan', themeLight: 'Terang', themeDark: 'Gelap', themeSystem: 'Sistem',
      postPrivacy: 'Privasi postingan', privacyPublic: 'Publik', privacyFriends: 'Hanya teman', privacyPrivate: 'Hanya saya',
      general: 'Umum', private: 'Privat & keamanan', verification: 'Verifikasi akun', sound: 'Suara', normalMode: 'Mode normal', crystalMode: 'Mode kristal', soundSettings: 'Pengaturan suara', settingsHome: 'Pengaturan', back: 'Kembali',
      welcomeBack: 'Selamat datang kembali', loggedOut: 'Telah keluar', copied: 'Disalin', profileUpdated: 'Profil diperbarui'
    },
    hi: {
      home: 'होम', profile: 'प्रोफ़ाइल', reels: 'रील्स', messenger: 'संदेश', ai: 'VYBORA AI', notifications: 'सूचनाएँ', settings: 'सेटिंग्स', friends: 'मित्र', more: 'और', archive: 'संग्रह',
      comment: 'टिप्पणी', share: 'साझा करें', like: 'पसंद', love: 'पसंद है', haha: 'हाहा', wow: 'वाह', sad: 'दुखी', angry: 'गुस्सा', reactions: 'प्रतिक्रियाएँ', report: 'रिपोर्ट', block: 'ब्लॉक', unblock: 'अनब्लॉक', cancel: 'रद्द करें', save: 'सहेजें', follow: 'फ़ॉलो', following: 'फ़ॉलो कर रहे हैं', message: 'संदेश', publish: 'पोस्ट करें', refresh: 'रीफ़्रेश', send: 'भेजें', editProfile: 'प्रोफ़ाइल संपादित करें', logout: 'लॉग आउट', search: 'VYBORA में खोजें…',
      language: 'भाषा', welcome: 'VYBORA में आपका स्वागत है', login: 'लॉग इन', signup: 'खाता बनाएँ', email: 'ईमेल', password: 'पासवर्ड', forgot: 'पासवर्ड भूल गए?', firstName: 'पहला नाम', lastName: 'उपनाम', gender: 'लिंग', male: 'पुरुष', female: 'महिला', other: 'नहीं बताना', createAccount: 'खाता बनाएँ', verify: 'खाता सत्यापित करें', yourProfile: 'आपकी प्रोफ़ाइल', community: 'समुदाय', privacy: 'गोपनीयता', addStory: 'स्टोरी जोड़ें', whatsOnMind: 'आप क्या सोच रहे हैं?', writeMessage: 'संदेश लिखें…', posts: 'पोस्ट', about: 'परिचय', appearance: 'रूप', account: 'खाता', people: 'VYBORA पर लोग', loading: 'लोड हो रहा है…', noPosts: 'अभी कोई पोस्ट नहीं।', noComments: 'अभी कोई टिप्पणी नहीं।', noChats: 'अभी कोई बातचीत नहीं।', noNotifs: 'अभी कोई सूचना नहीं।', noPeople: 'अभी कोई अन्य प्रोफ़ाइल नहीं।', suggestions: 'सुझाव', tagline: 'जुड़ें। बनाएँ। खोजें।', customize: 'रूप अनुकूलित करें', themeLight: 'हल्का', themeDark: 'गहरा', themeSystem: 'सिस्टम',
      postPrivacy: 'पोस्ट गोपनीयता', privacyPublic: 'सार्वजनिक', privacyFriends: 'केवल मित्र', privacyPrivate: 'केवल मैं',
      general: 'सामान्य', private: 'निजी और सुरक्षा', verification: 'खाता सत्यापन', sound: 'ध्वनि', normalMode: 'सामान्य मोड', crystalMode: 'क्रिस्टल मोड', soundSettings: 'ध्वनि सेटिंग्स', settingsHome: 'सेटिंग्स', back: 'वापस',
      welcomeBack: 'वापसी पर स्वागत है', loggedOut: 'लॉग आउट हो गया', copied: 'कॉपी किया गया', profileUpdated: 'प्रोफ़ाइल अपडेट हुई'
    },
    ur: {
      home: 'ہوم', profile: 'پروفائل', reels: 'رِیلز', messenger: 'پیغامات', ai: 'VYBORA AI', notifications: 'اطلاعات', settings: 'ترتیبات', friends: 'دوست', more: 'مزید', archive: 'محفوظات',
      comment: 'تبصرہ', share: 'شیئر کریں', like: 'پسند', love: 'پسندیدہ', haha: 'ہاہا', wow: 'واہ', sad: 'غمگین', angry: 'غصہ', reactions: 'ردعمل', report: 'رپورٹ', block: 'بلاک', unblock: 'ان بلاک', cancel: 'منسوخ', save: 'محفوظ کریں', follow: 'فالو', following: 'فالو کر رہے ہیں', message: 'پیغام', publish: 'شائع کریں', refresh: 'تازہ کریں', send: 'بھیجیں', editProfile: 'پروفائل میں ترمیم', logout: 'لاگ آؤٹ', search: 'VYBORA میں تلاش کریں…',
      language: 'زبان', welcome: 'VYBORA میں خوش آمدید', login: 'لاگ ان', signup: 'اکاؤنٹ بنائیں', email: 'ای میل', password: 'پاس ورڈ', forgot: 'پاس ورڈ بھول گئے؟', firstName: 'پہلا نام', lastName: 'آخری نام', gender: 'جنس', male: 'مرد', female: 'خاتون', other: 'نہ بتانا', createAccount: 'اکاؤنٹ بنائیں', verify: 'اکاؤنٹ کی تصدیق', yourProfile: 'آپ کی پروفائل', community: 'کمیونٹی', privacy: 'رازداری', addStory: 'اسٹوری شامل کریں', whatsOnMind: 'آپ کیا سوچ رہے ہیں؟', writeMessage: 'پیغام لکھیں…', posts: 'پوسٹس', about: 'تعارف', appearance: 'ظاہری شکل', account: 'اکاؤنٹ', people: 'VYBORA پر لوگ', loading: 'لوڈ ہو رہا ہے…', noPosts: 'ابھی کوئی پوسٹ نہیں۔', noComments: 'ابھی کوئی تبصرہ نہیں۔', noChats: 'ابھی کوئی گفتگو نہیں۔', noNotifs: 'ابھی کوئی اطلاع نہیں۔', noPeople: 'ابھی کوئی دوسری پروفائل نہیں۔', suggestions: 'تجاویز', tagline: 'جڑیں۔ بنائیں۔ دریافت کریں۔', customize: 'ظاہری شکل کو حسبِ ضرورت بنائیں', themeLight: 'روشن', themeDark: 'تاریک', themeSystem: 'سسٹم',
      postPrivacy: 'پوسٹ کی رازداری', privacyPublic: 'عوامی', privacyFriends: 'صرف دوست', privacyPrivate: 'صرف میں',
      general: 'عمومی', private: 'نجی اور سلامتی', verification: 'اکاؤنٹ کی تصدیق', sound: 'آواز', normalMode: 'عام موڈ', crystalMode: 'کرسٹل موڈ', soundSettings: 'آواز کی ترتیبات', settingsHome: 'ترتیبات', back: 'واپس',
      welcomeBack: 'خوش آمدید', loggedOut: 'لاگ آؤٹ ہو گیا', copied: 'کاپی ہو گیا', profileUpdated: 'پروفائل اپ ڈیٹ ہو گئی'
    },
    zh: {
      home: '首页', profile: '个人主页', reels: '短视频', messenger: '消息', ai: 'VYBORA AI', notifications: '通知', settings: '设置', friends: '好友', more: '更多', archive: '归档',
      comment: '评论', share: '分享', like: '赞', love: '爱心', haha: '哈哈', wow: '哇', sad: '难过', angry: '愤怒', reactions: '互动', report: '举报', block: '屏蔽', unblock: '取消屏蔽', cancel: '取消', save: '保存', follow: '关注', following: '已关注', message: '私信', publish: '发布', refresh: '刷新', send: '发送', editProfile: '编辑个人资料', logout: '退出登录', search: '搜索 VYBORA…',
      language: '语言', welcome: '欢迎来到 VYBORA', login: '登录', signup: '创建账号', email: '邮箱', password: '密码', forgot: '忘记密码？', firstName: '名字', lastName: '姓氏', gender: '性别', male: '男', female: '女', other: '不愿透露', createAccount: '创建账号', verify: '验证账号', yourProfile: '你的主页', community: '社区', privacy: '隐私', addStory: '添加动态', whatsOnMind: '你在想什么？', writeMessage: '输入消息…', posts: '帖子', about: '关于', appearance: '外观', account: '账号', people: 'VYBORA 上的用户', loading: '加载中…', noPosts: '还没有帖子。', noComments: '还没有评论。', noChats: '还没有对话。', noNotifs: '还没有通知。', noPeople: '还没有其他主页。', suggestions: '推荐', tagline: '连接。创造。发现。', customize: '自定义外观', themeLight: '浅色', themeDark: '深色', themeSystem: '系统',
      postPrivacy: '帖子隐私', privacyPublic: '公开', privacyFriends: '仅好友', privacyPrivate: '仅自己',
      general: '通用', private: '隐私与安全', verification: '账号认证', sound: '声音', normalMode: '普通模式', crystalMode: '水晶模式', soundSettings: '声音设置', settingsHome: '设置', back: '返回',
      welcomeBack: '欢迎回来', loggedOut: '已退出登录', copied: '已复制', profileUpdated: '个人资料已更新'
    },
    ja: {
      home: 'ホーム', profile: 'プロフィール', reels: 'リール', messenger: 'メッセージ', ai: 'VYBORA AI', notifications: '通知', settings: '設定', friends: '友達', more: 'その他', archive: 'アーカイブ',
      comment: 'コメント', share: 'シェア', like: 'いいね', love: 'ラブ', haha: '笑', wow: 'わあ', sad: '悲しい', angry: '怒り', reactions: 'リアクション', report: '報告', block: 'ブロック', unblock: 'ブロック解除', cancel: 'キャンセル', save: '保存', follow: 'フォロー', following: 'フォロー中', message: 'メッセージ', publish: '投稿', refresh: '更新', send: '送信', editProfile: 'プロフィールを編集', logout: 'ログアウト', search: 'VYBORAを検索…',
      language: '言語', welcome: 'VYBORAへようこそ', login: 'ログイン', signup: 'アカウント作成', email: 'メール', password: 'パスワード', forgot: 'パスワードをお忘れですか？', firstName: '名', lastName: '姓', gender: '性別', male: '男性', female: '女性', other: '回答しない', createAccount: 'アカウント作成', verify: 'アカウントを確認', yourProfile: 'あなたのプロフィール', community: 'コミュニティ', privacy: 'プライバシー', addStory: 'ストーリーを追加', whatsOnMind: '今どんな気分？', writeMessage: 'メッセージを入力…', posts: '投稿', about: '概要', appearance: '外観', account: 'アカウント', people: 'VYBORAのユーザー', loading: '読み込み中…', noPosts: 'まだ投稿がありません。', noComments: 'まだコメントがありません。', noChats: 'まだ会話がありません。', noNotifs: 'まだ通知がありません。', noPeople: 'まだ他のプロフィールがありません。', suggestions: 'おすすめ', tagline: 'つながる。つくる。見つける。', customize: '外観をカスタマイズ', themeLight: 'ライト', themeDark: 'ダーク', themeSystem: 'システム',
      postPrivacy: '投稿の公開範囲', privacyPublic: '公開', privacyFriends: '友達のみ', privacyPrivate: '自分のみ',
      general: '一般', private: 'プライバシーと安全', verification: 'アカウント認証', sound: 'サウンド', normalMode: '通常モード', crystalMode: 'クリスタルモード', soundSettings: 'サウンド設定', settingsHome: '設定', back: '戻る',
      welcomeBack: 'おかえりなさい', loggedOut: 'ログアウトしました', copied: 'コピーしました', profileUpdated: 'プロフィールを更新しました'
    },
    ko: {
      home: '홈', profile: '프로필', reels: '릴스', messenger: '메시지', ai: 'VYBORA AI', notifications: '알림', settings: '설정', friends: '친구', more: '더보기', archive: '보관함',
      comment: '댓글', share: '공유', like: '좋아요', love: '최고', haha: '하하', wow: '와우', sad: '슬픔', angry: '화남', reactions: '반응', report: '신고', block: '차단', unblock: '차단 해제', cancel: '취소', save: '저장', follow: '팔로우', following: '팔로잉', message: '메시지', publish: '게시', refresh: '새로 고침', send: '보내기', editProfile: '프로필 편집', logout: '로그아웃', search: 'VYBORA 검색…',
      language: '언어', welcome: 'VYBORA에 오신 것을 환영합니다', login: '로그인', signup: '계정 만들기', email: '이메일', password: '비밀번호', forgot: '비밀번호를 잊으셨나요?', firstName: '이름', lastName: '성', gender: '성별', male: '남성', female: '여성', other: '밝히지 않음', createAccount: '계정 만들기', verify: '계정 인증', yourProfile: '내 프로필', community: '커뮤니티', privacy: '개인정보', addStory: '스토리 추가', whatsOnMind: '무슨 생각을 하고 있나요?', writeMessage: '메시지를 입력하세요…', posts: '게시물', about: '정보', appearance: '화면', account: '계정', people: 'VYBORA의 사람들', loading: '불러오는 중…', noPosts: '아직 게시물이 없습니다.', noComments: '아직 댓글이 없습니다.', noChats: '아직 대화가 없습니다.', noNotifs: '아직 알림이 없습니다.', noPeople: '아직 다른 프로필이 없습니다.', suggestions: '추천', tagline: '연결하고. 만들고. 발견하세요.', customize: '화면 맞춤 설정', themeLight: '라이트', themeDark: '다크', themeSystem: '시스템',
      postPrivacy: '게시물 공개 범위', privacyPublic: '공개', privacyFriends: '친구만', privacyPrivate: '나만',
      general: '일반', private: '개인정보 및 보안', verification: '계정 인증', sound: '소리', normalMode: '일반 모드', crystalMode: '크리스털 모드', soundSettings: '소리 설정', settingsHome: '설정', back: '뒤로',
      welcomeBack: '다시 오셨네요', loggedOut: '로그아웃되었습니다', copied: '복사됨', profileUpdated: '프로필이 업데이트되었습니다'
    }
  };
  // Merge world strings without overriding the hand-authored ar/en/fr/tr entries.
  Object.keys(WORLD).forEach(l => { STRINGS[l] = { ...(STRINGS[l] || {}), ...WORLD[l] }; });

  function isRTL(lang) { return RTL_LANGS.includes(normalizeLang(lang)); }

  function getStr(lang, key) {
    const l = normalizeLang(lang || getActiveLang());
    return (STRINGS[l] && STRINGS[l][key]) || STRINGS.en[key] || key;
  }

  function pick(map, lang) {
    const l = normalizeLang(lang || getActiveLang());
    return (map && (map[l] || map.en)) || '';
  }

  let isSwitching = false;
  let pendingSettingsTimer = null;

  function applyLanguageSafe(bridge, rawLang) {
    if (!bridge || isSwitching) return;
    isSwitching = true;
    try {
      const lang = normalizeLang(rawLang);
      bridge.state.lang = lang;
      try {
        if (localStorage.getItem('vybora_lang_manual') === '1') {
          localStorage.setItem('vybora_lang', lang);
        }
      } catch {}

      const rtl = isRTL(lang);
      document.documentElement.lang = lang;
      document.documentElement.dir = rtl ? 'rtl' : 'ltr';

      document.querySelectorAll('[data-i18n]').forEach(el => {
        const k = el.dataset.i18n;
        const val = bridge.tr(k);
        if (val) el.textContent = val;
      });
      document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
        const val = bridge.tr(el.dataset.i18nPlaceholder);
        if (val) el.placeholder = val;
      });

      const ls = document.getElementById('languageSelect');
      if (ls) ls.value = lang;
      const sl = document.getElementById('settingsLanguage');
      if (sl) sl.value = lang;
      const vsl = document.getElementById('vySettingsLanguage');
      if (vsl) vsl.value = lang;

      const tm = document.getElementById('themeMode');
      if (tm && tm.options) {
        if (tm.options[0]) tm.options[0].textContent = bridge.tr('themeLight');
        if (tm.options[1]) tm.options[1].textContent = bridge.tr('themeDark');
        if (tm.options[2]) tm.options[2].textContent = bridge.tr('themeSystem');
      }

      const net = document.getElementById('netStatus');
      if (net) net.textContent = navigator.onLine ? bridge.tr('netOnline') : bridge.tr('netOffline');

      const sr = document.getElementById('searchResults');
      if (sr && sr.classList.contains('empty')) {
        sr.textContent = bridge.tr('searchEmptyHint');
      }

      const aiBubble = document.querySelector('#aiMessages .bubble:not(.mine)');
      if (aiBubble && !aiBubble.dataset.userMessages) {
        aiBubble.textContent = bridge.getAiGreeting(lang);
        aiBubble.dir = rtl ? 'rtl' : 'auto';
        aiBubble.style.textAlign = rtl ? 'right' : 'left';
      }

      const mascotLabel = document.querySelector('#vxAiMascot small');
      if (mascotLabel) mascotLabel.textContent = 'VYBORA AI';

      const quickBtn = document.getElementById('vyQuickLoginBtn');
      if (quickBtn) {
        let saved = null;
        try { saved = JSON.parse(localStorage.getItem('vybora_quick_login') || 'null'); } catch {}
        quickBtn.textContent = getStr(lang, 'oneTapLogin') + (saved?.email ? ' · ' + saved.email : '');
      }

      bridge.renderLangSelectorUI();
      if (typeof bridge.navBuild === 'function') bridge.navBuild();
      if (typeof bridge.setupPages === 'function') bridge.setupPages();

      if (window.VYBORA_SEARCH && typeof window.VYBORA_SEARCH.rerenderIfActive === 'function') {
        window.VYBORA_SEARCH.rerenderIfActive();
      }

      if (bridge.state.page === 'settings') {
        clearTimeout(pendingSettingsTimer);
        pendingSettingsTimer = setTimeout(() => {
          if (bridge.state.page === 'settings') {
            bridge.vySettingsUI();
            if (typeof bridge.augmentSettings === 'function') bridge.augmentSettings();
          }
        }, 0);
      }
    } finally {
      isSwitching = false;
    }
  }

  function install(bridge) {
    if (!bridge || bridge._i18nInstalled) return;
    bridge._i18nInstalled = true;
    bridge.setLanguage = lang => applyLanguageSafe(bridge, lang);

    // Ensure device locale changes automatically fall back to a supported language
    window.addEventListener('languagechange', () => {
      try {
        if (localStorage.getItem('vybora_lang_manual') === '1') return;
      } catch {}
      const next = getActiveLang();
      if (next !== bridge.state.lang) {
        applyLanguageSafe(bridge, next);
      }
    });

    // Re-apply once to synchronize nav, pages, and initial placeholders
    applyLanguageSafe(bridge, getActiveLang());
  }

  window.VYBORA_I18N = {
    SUPPORTED,
    RTL_LANGS,
    LANG_NAMES,
    STRINGS,
    normalizeLang,
    getActiveLang,
    isRTL,
    t: (key, lang) => getStr(lang, key),
    pick,
    install
  };
})();
