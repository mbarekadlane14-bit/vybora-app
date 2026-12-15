/* VYBORA BATCH 5 — Auth Recovery, Facebook-Style Saved Accounts,
   Password Security & Multi-Account Switcher
   ------------------------------------------------------------------
   Additive module hooking into window.VYBORA_BRIDGE.
   - Real Supabase password recovery (email or @username, 6–8 digit OTP,
     recovery link #access_token=...&type=recovery, and multi-account picker).
   - Facebook-style vertical saved accounts list with avatar, name/username,
     and 3-dot menu ("Remove Account" local-only).
   - Dedicated password-entry screen when a saved account session expires.
   - Explicit "Save login info?" choice; never stores plaintext passwords.
   - In-app Account Switcher supporting up to 3 accounts per verified email. */
(() => {
  'use strict';

  const $ = id => document.getElementById(id);
  let BR = null;

  const TEXT = {
    ar: {
      title: 'استعادة كلمة المرور', stage1: 'الخطوة 1: تعرّف على حسابك',
      s1Prompt: 'أدخل بريدك الإلكتروني أو اسم المستخدم للمتابعة.', identifier: 'البريد الإلكتروني أو اسم المستخدم',
      cont: 'متابعة', stage2: 'الخطوة 2: تأكيد الحساب',
      s2Sent: 'أرسلنا رمز تحقق أو رابط استعادة إلى البريد المرتبط بحسابك:', s2Privacy: 'لأمانك لا نعرض عنوان البريد كاملاً.',
      stage3: 'الخطوة 3: تأكيد الرمز', s3Prompt: 'أدخل رمز التحقق (6 إلى 8 أرقام) المرسل إلى بريدك:',
      confirm: 'تأكيد الرمز', resend: 'إعادة إرسال الرمز', stage4: 'الخطوة 4: كلمة مرور جديدة',
      newPass: 'كلمة المرور الجديدة (8 أحرف على الأقل)', confirmPass: 'تأكيد كلمة المرور', savePass: 'حفظ كلمة المرور',
      stage5: 'الخطوة 5: تسجيل الدخول', s5Q: 'هل تريد حفظ معلومات تسجيل الدخول على هذا الجهاز؟',
      s5Note: 'نعم = تبقى مسجّلاً الدخول لاحقاً · لا = جلسة لهذا الوقت فقط.', yes: 'نعم، احفظني', no: 'لا، هذه المرة فقط',
      back: 'رجوع', cancel: 'إلغاء', saving: 'جارٍ الحفظ…', verifying: 'جارٍ التحقق…', sending: 'جارٍ الإرسال…',
      errId: 'يرجى إدخال بريد إلكتروني أو اسم مستخدم صحيح', errCode: '❌ الرمز غير صحيح أو منتهي الصلاحية.',
      errPassLen: 'يجب أن تتكون كلمة المرور من 8 أحرف على الأقل', errPassMatch: 'كلمتا المرور غير متطابقتين',
      errNet: '⚠️ تعذّر الاتصال بالخادم، تحقق من الإنترنت وحاول مجدداً.', okSent: '✅ تم إرسال رمز/رابط التحقق إلى بريدك.',
      okResent: '✅ تم إرسال رمز جديد.', okSaved: '✅ تم تحديث كلمة المرور. تم تسجيل دخولك.',
      okSavedAuto: '✅ تم تحديث كلمة المرور بنجاح! جاري الدخول إلى حسابك...',
      noAcctFound: 'لم يتم العثور على حساب مطابق. تأكد من البريد الإلكتروني أو اسم المستخدم.',
      noEmailAcctBanner: 'هذا البريد الإلكتروني غير مرتبط بأي حساب في VYBORA.',
      createWithEmail: 'إنشاء حساب بهذا البريد',
      rateLimitErr: 'تم إرسال عدد كبير جداً من الطلبات (429). يرجى الانتظار قليلاً ثم المحاولة مجدداً.',
      serverErr: 'حدث خطأ في الخادم أثناء إرسال رمز الاستعادة. يرجى المحاولة لاحقاً.',
      pickAcctTitle: 'اختر الحساب المراد استعادته',
      pickAcctHint: 'هذا البريد مرتبط بأكثر من حساب فيبورا. اختر الحساب المطلوب:',
      saTitle: 'الحسابات المحفوظة على هذا الجهاز', saManage: 'خيارات الحساب',
      saRemove: 'إزالة الحساب', saRemoveSub: 'إزالة من الحسابات المحفوظة على هذا الجهاز فقط — لن يُحذف حسابك من VYBORA.',
      saDisable: 'نسيان حفظ تسجيل الدخول (طلب كلمة المرور)',
      saEnable: 'تفعيل الدخول السريع', saDisabled: 'اضغط لإدخال كلمة المرور',
      saTipDisabled: 'انتهت صلاحية الجلسة المحفوظة. أدخل كلمة المرور للمتابعة.',
      saForgot: 'هل نسيت كلمة المرور؟',
      savedLoginExpired: 'انتهت صلاحية الجلسة المحفوظة. يرجى إدخال كلمة المرور.',
      pwdScreenTitle: 'تسجيل الدخول إلى حسابك',
      pwdEnter: 'أدخل كلمة المرور',
      pwdLogin: 'تسجيل الدخول',
      pwdWrong: 'كلمة المرور غير صحيحة.',
      pwdOther: 'استخدام حساب آخر',
      savePromptTitle: 'حفظ معلومات تسجيل الدخول؟',
      savePromptBody: 'هل تريد حفظ هذا الحساب على هذا الجهاز لتسجيل الدخول بنقرة واحدة لاحقاً؟ (لا يتم حفظ كلمة المرور أبداً)',
      saveYes: 'نعم، احفظ الحساب', saveNo: 'ليس الآن',
      switcherTitle: 'تبديل الحساب',
      switcherSub: 'يمكنك إنشاء وإدارة حتى 3 حسابات مستقلة بنفس البريد الإلكتروني.',
      switcherCurrent: 'الحساب النشط',
      switcherAdd: 'إضافة / إنشاء حساب جديد (حتى 3)',
      switcherUseOther: 'تسجيل الدخول بحساب آخر',
      switcherMax: 'تم الوصول للحد الأقصى (3 حسابات لهذا البريد).'
    },
    en: {
      title: 'Password recovery', stage1: 'Step 1: Identify your account',
      s1Prompt: 'Enter your email or username to continue.', identifier: 'Email or username',
      cont: 'Continue', stage2: 'Step 2: Confirm account',
      s2Sent: 'We sent a verification code / recovery link to the email on your account:', s2Privacy: 'For your safety we do not display the full address.',
      stage3: 'Step 3: Verify code', s3Prompt: 'Enter the verification code (6–8 digits) sent to your email:',
      confirm: 'Verify code', resend: 'Resend code', stage4: 'Step 4: New password',
      newPass: 'New password (at least 8 characters)', confirmPass: 'Confirm password', savePass: 'Save password',
      stage5: 'Step 5: Sign in', s5Q: 'Do you want to save login info on this device?',
      s5Note: 'Yes = stay signed in later · No = this session only.', yes: 'Yes, save me', no: 'No, just this time',
      back: 'Back', cancel: 'Cancel', saving: 'Saving…', verifying: 'Verifying…', sending: 'Sending…',
      errId: 'Please enter a valid email or username', errCode: '❌ Invalid or expired code.',
      errPassLen: 'Password must be at least 8 characters', errPassMatch: 'Passwords do not match',
      errNet: '⚠️ Unable to reach the server. Check your connection and try again.', okSent: '✅ Verification code / recovery email sent.',
      okResent: '✅ A new code has been sent.', okSaved: '✅ Password updated. You are signed in.',
      okSavedAuto: '✅ Password updated successfully! Signing you into your account...',
      noAcctFound: 'No matching account found. Check your email or username.',
      noEmailAcctBanner: 'This email address is not associated with any VYBORA account.',
      createWithEmail: 'Create an account with this email',
      rateLimitErr: 'Too many requests (429). Please wait a moment and try again.',
      serverErr: 'Server error while sending recovery email. Please try again later.',
      pickAcctTitle: 'Choose account to recover',
      pickAcctHint: 'Multiple VYBORA accounts share this email. Select the one you want to recover:',
      saTitle: 'Saved accounts on this device', saManage: 'Account options',
      saRemove: 'Remove Account', saRemoveSub: 'Removes saved login from this device only. Your VYBORA account is not deleted.',
      saDisable: 'Require password next time',
      saEnable: 'Enable quick login', saDisabled: 'Tap to enter password',
      saTipDisabled: 'Saved session expired. Enter your password to continue.',
      saForgot: 'Forgot password?',
      savedLoginExpired: 'Saved login expired. Please enter your password.',
      pwdScreenTitle: 'Log in to your account',
      pwdEnter: 'Enter your password',
      pwdLogin: 'Log in',
      pwdWrong: 'Incorrect password.',
      pwdOther: 'Use another account',
      savePromptTitle: 'Save login info?',
      savePromptBody: 'Do you want to save this account on this device for faster sign-in next time? Your password is never stored.',
      saveYes: 'Save login info', saveNo: 'Not now',
      switcherTitle: 'Switch Account',
      switcherSub: 'You can create and use up to 3 independent accounts with the same email.',
      switcherCurrent: 'Active',
      switcherAdd: 'Create new account (up to 3)',
      switcherUseOther: 'Log in to another account',
      switcherMax: 'Maximum of 3 accounts reached for this email.'
    },
    fr: {
      title: 'Récupération du mot de passe', stage1: 'Étape 1 : Identifiez votre compte',
      s1Prompt: 'Saisissez votre e-mail ou nom d’utilisateur pour continuer.', identifier: 'E-mail ou nom d’utilisateur',
      cont: 'Continuer', stage2: 'Étape 2 : Confirmer le compte',
      s2Sent: 'Nous avons envoyé un code ou lien de récupération à l’e-mail de votre compte :', s2Privacy: 'Pour votre sécurité, nous n’affichons pas l’adresse complète.',
      stage3: 'Étape 3 : Vérifier le code', s3Prompt: 'Saisissez le code de vérification (6 à 8 chiffres) envoyé à votre e-mail :',
      confirm: 'Vérifier le code', resend: 'Renvoyer le code', stage4: 'Étape 4 : Nouveau mot de passe',
      newPass: 'Nouveau mot de passe (8 caractères min.)', confirmPass: 'Confirmer le mot de passe', savePass: 'Enregistrer',
      stage5: 'Étape 5 : Connexion', s5Q: 'Voulez-vous enregistrer les identifiants sur cet appareil ?',
      s5Note: 'Oui = rester connecté · Non = cette session uniquement.', yes: 'Oui, enregistrer', no: 'Non, cette fois seulement',
      back: 'Retour', cancel: 'Annuler', saving: 'Enregistrement…', verifying: 'Vérification…', sending: 'Envoi…',
      errId: 'Saisissez un e-mail ou nom d’utilisateur valide', errCode: '❌ Code invalide ou expiré.',
      errPassLen: 'Le mot de passe doit contenir au moins 8 caractères', errPassMatch: 'Les mots de passe ne correspondent pas',
      errNet: '⚠️ Serveur injoignable. Vérifiez votre connexion.', okSent: '✅ Code de vérification envoyé.',
      okResent: '✅ Un nouveau code a été envoyé.', okSaved: '✅ Mot de passe mis à jour. Vous êtes connecté.',
      okSavedAuto: '✅ Mot de passe mis à jour avec succès ! Connexion en cours...',
      noAcctFound: 'Aucun compte correspondant trouvé.',
      noEmailAcctBanner: "Cette adresse e-mail n'est associée à aucun compte VYBORA.",
      createWithEmail: 'Créer un compte avec cet e-mail',
      rateLimitErr: 'Trop de tentatives (429). Veuillez patienter avant de réessayer.',
      serverErr: 'Erreur serveur lors de l’envoi. Veuillez réessayer plus tard.',
      pickAcctTitle: 'Choisir le compte à récupérer',
      pickAcctHint: 'Plusieurs comptes VYBORA partagent cet e-mail. Sélectionnez celui à récupérer :',
      saTitle: 'Comptes enregistrés sur cet appareil', saManage: 'Options du compte',
      saRemove: 'Remove Account / Retirer le compte', saRemoveSub: 'Retire uniquement la connexion enregistrée sur cet appareil. Votre compte n’est pas supprimé.',
      saDisable: 'Exiger le mot de passe la prochaine fois',
      saEnable: 'Activer la connexion rapide', saDisabled: 'Appuyez pour saisir le mot de passe',
      saTipDisabled: 'Session enregistrée expirée. Saisissez votre mot de passe.',
      saForgot: 'Mot de passe oublié ?',
      savedLoginExpired: 'Session expirée, veuillez saisir votre mot de passe.',
      pwdScreenTitle: 'Connexion à votre compte',
      pwdEnter: 'Saisissez votre mot de passe',
      pwdLogin: 'Connexion',
      pwdWrong: 'Mot de passe incorrect.',
      pwdOther: 'Utiliser un autre compte',
      savePromptTitle: 'Enregistrer les informations de connexion ?',
      savePromptBody: 'Voulez-vous enregistrer ce compte sur cet appareil ? Votre mot de passe n’est jamais stocké.',
      saveYes: 'Enregistrer', saveNo: 'Pas maintenant',
      switcherTitle: 'Changer de compte',
      switcherSub: 'Vous pouvez gérer jusqu’à 3 comptes indépendants avec le même e-mail.',
      switcherCurrent: 'Actif',
      switcherAdd: 'Créer un nouveau compte (max 3)',
      switcherUseOther: 'Se connecter à un autre compte',
      switcherMax: 'Maximum de 3 comptes atteint pour cet e-mail.'
    },
    tr: {
      title: 'Şifre kurtarma', stage1: 'Adım 1: Hesabınızı tanımlayın',
      s1Prompt: 'Devam etmek için e-posta veya kullanıcı adınızı girin.', identifier: 'E-posta veya kullanıcı adı',
      cont: 'Devam', stage2: 'Adım 2: Hesabı doğrula',
      s2Sent: 'Hesabınızdaki e-posta adresine doğrulama kodu / kurtarma bağlantısı gönderdik:', s2Privacy: 'Güvenliğiniz için adresin tamamını göstermiyoruz.',
      stage3: 'Adım 3: Kodu doğrula', s3Prompt: 'E-postanıza gönderilen doğrulama kodunu (6–8 hane) girin:',
      confirm: 'Kodu doğrula', resend: 'Kodu tekrar gönder', stage4: 'Adım 4: Yeni şifre',
      newPass: 'Yeni şifre (en az 8 karakter)', confirmPass: 'Şifreyi doğrula', savePass: 'Şifreyi kaydet',
      stage5: 'Adım 5: Giriş', s5Q: 'Giriş bilgileri bu cihazda kaydedilsin mi?',
      s5Note: 'Evet = sonra da giriş yap · Hayır = yalnızca bu oturum.', yes: 'Evet, kaydet', no: 'Hayır, sadece bu kez',
      back: 'Geri', cancel: 'İptal', saving: 'Kaydediliyor…', verifying: 'Doğrulanıyor…', sending: 'Gönderiliyor…',
      errId: 'Geçerli bir e-posta veya kullanıcı adı girin', errCode: '❌ Kod geçersiz veya süresi dolmuş.',
      errPassLen: 'Şifre en az 8 karakter olmalıdır', errPassMatch: 'Şifreler eşleşmiyor',
      errNet: '⚠️ Sunucuya ulaşılamadı. Bağlantınızı kontrol edin.', okSent: '✅ Doğrulama kodu gönderildi.',
      okResent: '✅ Yeni bir kod gönderildi.', okSaved: '✅ Şifre güncellendi. Giriş yapıldı.',
      okSavedAuto: '✅ Şifre başarıyla güncellendi! Hesabınıza giriş yapılıyor...',
      noAcctFound: 'Eşleşen hesap bulunamadı.',
      noEmailAcctBanner: 'Bu e-posta adresi hiçbir VYBORA hesabıyla ilişkili değil.',
      createWithEmail: 'Bu e-postayla hesap oluştur',
      rateLimitErr: 'Çok fazla istek (429). Lütfen biraz bekleyip tekrar deneyin.',
      serverErr: 'Kurtarma e-postası gönderilirken sunucu hatası oluştu.',
      pickAcctTitle: 'Kurtarılacak hesabı seçin',
      pickAcctHint: 'Bu e-posta birden fazla VYBORA hesabıyla ilişkili. Kurtarmak istediğinizi seçin:',
      saTitle: 'Bu cihazdaki kayıtlı hesaplar', saManage: 'Hesap seçenekleri',
      saRemove: 'Remove Account / Hesabı Kaldır', saRemoveSub: 'Yalnızca bu cihazdaki kayıtlı girişi kaldırır. Hesabınız silinmez.',
      saDisable: 'Bir dahaki sefere şifre iste',
      saEnable: 'Hızlı girişi etkinleştir', saDisabled: 'Şifre girmek için dokunun',
      saTipDisabled: 'Kayıtlı oturumun süresi doldu. Şifrenizi girin.',
      saForgot: 'Şifremi unuttum?',
      savedLoginExpired: 'Kayıtlı girişin süresi doldu, lütfen şifrenizi girin.',
      pwdScreenTitle: 'Hesabınıza giriş yapın',
      pwdEnter: 'Şifrenizi girin',
      pwdLogin: 'Giriş yap',
      pwdWrong: 'Hatalı şifre.',
      pwdOther: 'Başka hesap kullan',
      savePromptTitle: 'Giriş bilgileri kaydedilsin mi?',
      savePromptBody: 'Daha hızlı giriş için bu hesabı bu cihaza kaydetmek ister misiniz? Şifreniz asla saklanmaz.',
      saveYes: 'Kaydet', saveNo: 'Şimdi değil',
      switcherTitle: 'Hesap Değiştir',
      switcherSub: 'Aynı e-posta ile en fazla 3 bağımsız hesap kullanabilirsiniz.',
      switcherCurrent: 'Aktif',
      switcherAdd: 'Yeni hesap oluştur (en fazla 3)',
      switcherUseOther: 'Başka bir hesaba giriş yap',
      switcherMax: 'Bu e-posta için 3 hesap sınırına ulaşıldı.'
    }
  };

  const accountStorageKey = 'vybora_saved_accounts';
  const consentKey = 'vy_quick_login_consent';
  const deviceIdKey = 'vybora_device_id';

  function lang() {
    try { return (window.vyGetActiveLang && window.vyGetActiveLang()) || 'en'; }
    catch { return 'en'; }
  }
  function T(k) { const l = lang(); return (TEXT[l] && TEXT[l][k]) || TEXT.en[k] || k; }
  const SVG_EYE_OPEN = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';
  const SVG_EYE_SLASH = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3 3 18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.9 5.2A11 11 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-4 4.8M6.2 6.2C3.5 8 2 12 2 12s3.5 7 10 7a10 10 0 0 0 3-.5"/></svg>';

  function esc(v) { return BR && BR.safe ? BR.safe(v) : String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
  function toast(msg) { if (BR && BR.toast) BR.toast(msg); }

  function getDeviceId() {
    try {
      let id = localStorage.getItem(deviceIdKey);
      if (!id) {
        id = (crypto && crypto.randomUUID) ? crypto.randomUUID() : ('dev_' + Date.now() + '_' + Math.random().toString(36).slice(2, 10));
        localStorage.setItem(deviceIdKey, id);
      }
      return id;
    } catch { return 'dev_default'; }
  }

  function side() { return ((document.documentElement.lang || 'ar').toLowerCase().split('-')[0] === 'ar') ? 'rtl' : 'ltr'; }

  function closeOverlay() {
    const ov = $('vyRecoveryBox');
    if (ov) ov.remove();
  }

  function overlay(inner, onBack) {
    let ov = $('vyRecoveryBox');
    if (ov) ov.remove();
    ov = document.createElement('div');
    ov.id = 'vyRecoveryBox';
    ov.dataset.vyOverlay = '1';
    ov._vyBack = typeof onBack === 'function' ? onBack : closeOverlay;
    ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.65);backdrop-filter:blur(4px);display:flex;align-items:center;justify-content:center;z-index:999999;padding:16px';
    ov.innerHTML = `<div dir="${side()}" style="background:var(--surface,#fff);color:var(--text,#111);border-radius:20px;max-width:420px;width:100%;padding:22px;box-shadow:0 14px 40px rgba(0,0,0,.35);max-height:92vh;overflow:auto">${inner}</div>`;
    ov.addEventListener('click', e => { if (e.target === ov) closeOverlay(); });
    document.body.appendChild(ov);
    try {
      if (!window.__vyFromBack && (!history.state || history.state.vyModal !== 'recovery')) {
        history.pushState({ vyModal: 'recovery' }, '', '#recovery');
      }
    } catch {}
    return ov;
  }

  function startCountdown(btn, seconds, onDone) {
    if (!btn || btn._vyTimer) return false;
    let t = Number(seconds) || 60;
    const base = btn.dataset.vyBase || btn.textContent;
    btn.dataset.vyBase = base;
    btn.disabled = true;
    const render = () => { btn.textContent = `${base} (${t}s)`; };
    render();
    btn._vyTimer = setInterval(() => {
      t -= 1;
      if (t <= 0) {
        clearInterval(btn._vyTimer); btn._vyTimer = null;
        btn.disabled = false; btn.textContent = base;
        if (typeof onDone === 'function') onDone();
        return;
      }
      render();
    }, 1000);
    return true;
  }

  function maskEmail(email) {
    const s = String(baseOf(email) || email || '');
    const at = s.indexOf('@');
    if (at < 1) return s ? s[0] + '***' : '';
    const name = s.slice(0, at), domain = s.slice(at);
    const shown = name.slice(0, 1);
    return `${shown}${'*'.repeat(Math.max(1, Math.min(4, name.length - 1 || 1)))}${domain}`;
  }

  async function rawAuth(path, body, token) {
    const headers = { apikey: BR.supabaseKey, 'Content-Type': 'application/json' };
    if (token) headers.Authorization = 'Bearer ' + token;
    const res = await fetch(BR.supabaseUrl + '/auth/v1/' + path, { method: 'POST', headers, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.msg || data.error_description || data.message || data.error || `HTTP ${res.status}`);
    return data;
  }

  function redirectUrl() {
    try { return window.location.origin + window.location.pathname; }
    catch { return ''; }
  }

  /* ------------------------------------------------------------------ */
  /* 5-stage password recovery (Email / @username + multi-account + link) */
  /* ------------------------------------------------------------------ */
  function openRecovery(prefill) {
    let email = '';
    let displayMask = '';
    let session = null;

    function close() { closeOverlay(); }

    function renderAvatar(a) {
      if (a && a.avatar_url) {
        return `<div class="avatar"><img src="${esc(a.avatar_url)}" alt="" onerror="window.vyOnAvatarError&&window.vyOnAvatarError(this)"></div>`;
      }
      const label = (a && (a.full_name || a.username || 'V')) || 'V';
      return `<div class="avatar">${BR?.vyFallbackAvatarContent ? BR.vyFallbackAvatarContent(label) : esc(label[0].toUpperCase())}</div>`;
    }

    function stepPickAccount(accounts) {
      overlay(`
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
          <h3 style="margin:0">${esc(T('pickAcctTitle'))}</h3>
          <button type="button" id="vyRecClose" style="border:0;background:none;font-size:20px;cursor:pointer;color:inherit">✕</button>
        </div>
        <p class="small" style="color:var(--muted);margin:0 0 12px">${esc(T('pickAcctHint'))}</p>
        <div id="vyRecPickList">
          ${accounts.map((a, idx) => `
            <button type="button" class="vy-rec-pick" data-idx="${idx}" style="width:100%;display:flex;align-items:center;gap:10px;padding:10px;border:1px solid var(--line,#e7e7ef);border-radius:14px;background:var(--surface2,#f8f9fc);color:inherit;margin-bottom:8px;cursor:pointer;text-align:start">
              ${renderAvatar(a)}
              <div style="flex:1;min-width:0">
                <b style="display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(a.full_name || a.username || 'VYBORA')}</b>
                <span class="small muted">${esc(a.username ? '@' + a.username : a.masked_email || '')}</span>
              </div>
              <span style="opacity:.6">›</span>
            </button>`).join('')}
        </div>
        <button id="vyRecPickBack" type="button" class="btn secondary" style="width:100%;margin-top:4px">${esc(T('back'))}</button>`, () => step1());
      $('vyRecClose').onclick = close;
      $('vyRecPickBack').onclick = () => step1();
      document.querySelectorAll('#vyRecPickList .vy-rec-pick').forEach(btn => {
        btn.onclick = async () => {
          const picked = accounts[Number(btn.dataset.idx)];
          if (!picked || !picked.auth_email) return;
          email = picked.auth_email;
          displayMask = picked.masked_email || maskEmail(email);
          btn.disabled = true;
          await send(email);
        };
      });
    }

    function showStep1Alert(message, enteredIdentifier) {
      const box = $('vyRecAlert');
      if (!box) { toast(message); return; }
      const isEmail = String(enteredIdentifier || '').includes('@');
      box.innerHTML = `
        <div role="alert" style="background:rgba(239,68,68,.12);border:1px solid rgba(239,68,68,.45);color:var(--text,#111);border-radius:14px;padding:12px 14px;margin-bottom:14px">
          <p style="margin:0 0 10px;font-size:13.5px;font-weight:600;line-height:1.45">${esc(message)}</p>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            ${isEmail ? `<button type="button" id="vyRecCreateAcct" class="btn" style="flex:1;min-width:150px;padding:9px 12px;font-size:13px">${esc(T('createWithEmail'))}</button>` : ''}
            <button type="button" id="vyRecAlertBack" class="btn secondary" style="flex:0 0 auto;padding:9px 14px;font-size:13px">${esc(T('back'))}</button>
          </div>
        </div>`;
      if ($('vyRecCreateAcct')) {
        $('vyRecCreateAcct').onclick = () => {
          const cleanEmail = String(enteredIdentifier || '').trim();
          close();
          if (typeof BR?.showAuth === 'function') BR.showAuth('signup');
          const suEmail = $('signupEmail');
          if (suEmail) { suEmail.value = cleanEmail; suEmail.focus(); }
        };
      }
      if ($('vyRecAlertBack')) {
        $('vyRecAlertBack').onclick = () => {
          box.innerHTML = '';
          $('vyRecId')?.focus();
        };
      }
    }

    function step1() {
      const initVal = typeof prefill === 'string' ? prefill : (prefill && (prefill.username || prefill.base || prefill.email) ? (prefill.username || prefill.base || prefill.email) : '');
      overlay(`
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
          <h3 style="margin:0">${esc(T('title'))}</h3>
          <button type="button" id="vyRecClose" style="border:0;background:none;font-size:20px;cursor:pointer;color:inherit">✕</button>
        </div>
        <p class="small" style="color:var(--muted);margin:0 0 8px">${esc(T('stage1'))}</p>
        <p class="small" style="color:var(--muted);margin:0 0 12px">${esc(T('s1Prompt'))}</p>
        <div id="vyRecAlert"></div>
        <input id="vyRecId" autocomplete="username" value="${esc(initVal)}" placeholder="${esc(T('identifier'))}" style="width:100%;padding:12px;border:1px solid var(--line,#ccc);border-radius:12px;margin-bottom:14px;background:var(--surface2,#fff);color:inherit">
        <button id="vyRecContinue" class="btn" style="width:100%">${esc(T('cont'))}</button>`);
      $('vyRecClose').onclick = close;
      $('vyRecId').focus();

      // If opened from a specific saved account card with a known auth_email, send directly
      if (prefill && typeof prefill === 'object' && prefill.email) {
        email = prefill.email;
        displayMask = maskEmail(email);
      }

      $('vyRecContinue').onclick = async () => {
        const id = $('vyRecId').value.trim();
        if (!id) { toast(T('errId')); return; }
        if ($('vyRecAlert')) $('vyRecAlert').innerHTML = '';
        const btn = $('vyRecContinue');
        btn.disabled = true; const base = btn.textContent; btn.textContent = T('sending');
        try {
          if (prefill && typeof prefill === 'object' && prefill.email && (id === prefill.base || id === prefill.email || id === prefill.username)) {
            email = prefill.email;
            displayMask = maskEmail(email);
            await send(email, id);
            return;
          }

          // Verify account existence via secure multi-account lookup RPCs first
          let rows = null;
          let lookupOk = false;
          for (const rpc of ['vybora_lookup_recovery_accounts', 'vybora_resolve_login_candidates', 'vybora_resolve_login_account']) {
            try {
              const r = await BR.api('/rest/v1/rpc/' + rpc, {
                method: 'POST',
                body: JSON.stringify({ p_identifier: id })
              });
              if (Array.isArray(r)) { rows = r; lookupOk = true; break; }
            } catch {}
          }

          if (Array.isArray(rows) && rows.length === 1 && (rows[0].auth_email || rows[0].email)) {
            email = rows[0].auth_email || rows[0].email;
            displayMask = rows[0].masked_email || maskEmail(email);
            await send(email, id);
            return;
          }
          if (Array.isArray(rows) && rows.length > 1) {
            btn.disabled = false; btn.textContent = base;
            stepPickAccount(rows);
            return;
          }
          if (lookupOk && (!rows || rows.length === 0)) {
            btn.disabled = false; btn.textContent = base;
            showStep1Alert(id.includes('@') ? T('noEmailAcctBanner') : T('noAcctFound'), id);
            return;
          }

          // Fallback: check profiles table directly when RPCs are unavailable
          try {
            const clean = id.toLowerCase().replace(/^@/, '');
            const enc = encodeURIComponent(clean);
            const profs = await BR.api(
              id.includes('@')
                ? `/rest/v1/profiles?base_email=ilike.${enc}&select=id&limit=1`
                : `/rest/v1/profiles?username=ilike.${enc}&select=id&limit=1`
            );
            if (Array.isArray(profs) && profs.length === 0) {
              btn.disabled = false; btn.textContent = base;
              showStep1Alert(id.includes('@') ? T('noEmailAcctBanner') : T('noAcctFound'), id);
              return;
            }
          } catch {}

          // Fallback for username-only legacy RPC or direct email
          if (!id.includes('@')) {
            try {
              const r = await BR.api('/rest/v1/rpc/vybora_email_by_username', { method: 'POST', body: JSON.stringify({ p_username: id }) });
              const found = typeof r === 'string' ? r : (Array.isArray(r) ? (r[0]?.email || r[0]) : (r && r.email));
              if (found && String(found).includes('@')) {
                email = String(found);
                displayMask = maskEmail(email);
                await send(email, id);
                return;
              }
            } catch {}
            btn.disabled = false; btn.textContent = base;
            showStep1Alert(T('noAcctFound'), id);
            return;
          }

          // Direct email fallback (only if neither RPC nor profiles check could run)
          email = id.toLowerCase();
          displayMask = maskEmail(email);
          await send(email, id);
        } catch (e) {
          btn.disabled = false; btn.textContent = base;
          showStep1Alert(String(e.message || e), id);
        }
      };
    }

    async function send(addr, rawId) {
      const btns = [$('vyRecContinue')].filter(Boolean);
      btns.forEach(b => { b.disabled = true; });
      try {
        const redir = redirectUrl();
        const qs = redir ? `?redirect_to=${encodeURIComponent(redir)}` : '';
        await rawAuth('recover' + qs, { email: addr });
        toast(T('okSent'));
        step2();
      } catch (e) {
        btns.forEach(b => { b.disabled = false; b.textContent = T('cont'); });
        const msg = String(e.message || e);
        const friendly = /429|rate|too many/i.test(msg)
          ? T('rateLimitErr')
          : (/500|502|503|server/i.test(msg) ? T('serverErr') : msg);
        showStep1Alert(friendly, rawId || addr);
      }
    }

    function step2() {
      overlay(`
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
          <h3 style="margin:0">${esc(T('stage2'))}</h3>
          <button type="button" id="vyRecClose" style="border:0;background:none;font-size:20px;cursor:pointer;color:inherit">✕</button>
        </div>
        <p class="small" style="color:var(--muted);margin:0 0 10px">${esc(T('s2Sent'))}</p>
        <p style="font-weight:800;text-align:center;letter-spacing:1px;margin:0 0 6px" dir="ltr">${esc(displayMask || maskEmail(email))}</p>
        <p class="small" style="color:var(--muted);margin:0 0 14px">${esc(T('s2Privacy'))}</p>
        <button id="vyRecToOtp" class="btn" style="width:100%">${esc(T('cont'))}</button>
        <button id="vyRecBack2" type="button" style="width:100%;margin-top:8px;background:none;border:0;color:var(--muted);font-size:13px;cursor:pointer">${esc(T('back'))}</button>`, () => step1());
      $('vyRecClose').onclick = close;
      $('vyRecToOtp').onclick = () => step3();
      $('vyRecBack2').onclick = () => step1();
    }

    function step3() {
      overlay(`
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
          <h3 style="margin:0">${esc(T('stage3'))}</h3>
          <button type="button" id="vyRecClose" style="border:0;background:none;font-size:20px;cursor:pointer;color:inherit">✕</button>
        </div>
        <p class="small" style="color:var(--muted);margin:0 0 10px">${esc(T('s3Prompt'))}</p>
        <input id="vyRecOtp" inputmode="numeric" autocomplete="one-time-code" maxlength="8" placeholder="••••••" dir="ltr" style="width:100%;padding:12px;font-size:22px;letter-spacing:6px;text-align:center;border:2px solid var(--accent,#7257e8);border-radius:12px;background:var(--surface2,#fff);color:inherit;margin-bottom:12px">
        <div id="vyRecS3Msg" style="display:none;margin-bottom:12px"></div>
        <button id="vyRecConfirm" class="btn" style="width:100%">${esc(T('confirm'))}</button>
        <button id="vyRecResend" type="button" style="width:100%;margin-top:10px;background:none;border:0;color:var(--accent,#7257e8);font-size:13px;cursor:pointer">${esc(T('resend'))}</button>
        <button id="vyRecBack1" type="button" style="width:100%;margin-top:6px;background:none;border:0;color:var(--muted);font-size:13px;cursor:pointer">${esc(T('back'))}</button>`, () => step2());
      $('vyRecClose').onclick = close;
      $('vyRecOtp').focus();
      $('vyRecBack1').onclick = () => step2();

      const showStep3Msg = (type, msg) => {
        const box = $('vyRecS3Msg');
        if (!box) return;
        if (!msg) { box.style.display = 'none'; box.innerHTML = ''; return; }
        const isOk = type === 'success';
        box.style.display = 'block';
        box.innerHTML = `<div role="${isOk ? 'status' : 'alert'}" style="background:${isOk ? 'rgba(16,185,129,.14)' : 'rgba(239,68,68,.12)'};border:1px solid ${isOk ? 'rgba(16,185,129,.5)' : 'rgba(239,68,68,.45)'};color:${isOk ? '#10b981' : 'var(--text,#111)'};border-radius:12px;padding:10px 12px;font-size:13px;font-weight:600;line-height:1.45">${esc(msg)}</div>`;
      };

      $('vyRecOtp')?.addEventListener('input', () => showStep3Msg(null, ''));

      $('vyRecConfirm').onclick = async () => {
        showStep3Msg(null, '');
        const token = ($('vyRecOtp').value || '').replace(/\s+/g, '').trim();
        if (!/^\d{6,8}$/.test(token)) { showStep3Msg('error', T('errCode')); return; }
        const btn = $('vyRecConfirm'); btn.disabled = true; const base = btn.textContent; btn.textContent = T('verifying');
        try {
          const d = await rawAuth('verify', { type: 'recovery', email, token });
          if (!d || !d.access_token) throw new Error(T('errCode'));
          session = d;
          step4();
        } catch (e) {
          showStep3Msg('error', String(e.message || e) || T('errCode'));
        } finally {
          if (btn && document.body.contains(btn)) { btn.disabled = false; btn.textContent = base; }
        }
      };

      $('vyRecResend').onclick = async () => {
        const btn = $('vyRecResend');
        if (btn._vyTimer) return;
        showStep3Msg(null, '');
        btn.disabled = true; const base = btn.textContent; btn.textContent = T('sending');
        try {
          const redir = redirectUrl();
          const qs = redir ? `?redirect_to=${encodeURIComponent(redir)}` : '';
          await rawAuth('recover' + qs, { email });
          btn.textContent = base;
          showStep3Msg('success', T('okResent'));
          startCountdown(btn, 60);
        } catch (e) {
          btn.textContent = base; btn.disabled = false;
          showStep3Msg('error', String(e.message || e));
        }
      };
    }

    function step4(externalSession) {
      if (externalSession) session = externalSession;
      overlay(`
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
          <h3 style="margin:0">${esc(T('stage4'))}</h3>
          <button type="button" id="vyRecClose" style="border:0;background:none;font-size:20px;cursor:pointer;color:inherit">✕</button>
        </div>
        <div class="field"><div style="position:relative">
          <input id="vyRecP1" type="password" autocomplete="new-password" placeholder="${esc(T('newPass'))}" style="width:100%;padding:12px;padding-inline-end:44px;border:1px solid var(--line,#ccc);border-radius:12px;background:var(--surface2,#fff);color:inherit">
          <button type="button" class="vy-rec-eye" data-for="vyRecP1" aria-label="Show password" style="position:absolute;top:0;inset-inline-end:0;height:100%;width:42px;border:0;background:none;cursor:pointer;color:var(--muted);display:flex;align-items:center;justify-content:center">${SVG_EYE_SLASH}</button>
        </div></div>
        <div class="field"><div style="position:relative">
          <input id="vyRecP2" type="password" autocomplete="new-password" placeholder="${esc(T('confirmPass'))}" style="width:100%;padding:12px;padding-inline-end:44px;border:1px solid var(--line,#ccc);border-radius:12px;background:var(--surface2,#fff);color:inherit">
          <button type="button" class="vy-rec-eye" data-for="vyRecP2" aria-label="Show password" style="position:absolute;top:0;inset-inline-end:0;height:100%;width:42px;border:0;background:none;cursor:pointer;color:var(--muted);display:flex;align-items:center;justify-content:center">${SVG_EYE_SLASH}</button>
        </div></div>
        <div id="vyRecP4Msg" style="display:none;margin-bottom:12px"></div>
        <button id="vyRecSave" class="btn" style="width:100%">${esc(T('savePass'))}</button>`);
      $('vyRecClose').onclick = close;

      const showStep4Msg = (type, msg) => {
        const box = $('vyRecP4Msg');
        if (!box) return;
        if (!msg) { box.style.display = 'none'; box.innerHTML = ''; return; }
        const isOk = type === 'success';
        box.style.display = 'block';
        box.innerHTML = `<div role="${isOk ? 'status' : 'alert'}" style="background:${isOk ? 'rgba(16,185,129,.14)' : 'rgba(239,68,68,.12)'};border:1px solid ${isOk ? 'rgba(16,185,129,.5)' : 'rgba(239,68,68,.45)'};color:${isOk ? '#10b981' : 'var(--text,#111)'};border-radius:12px;padding:10px 12px;font-size:13.5px;font-weight:600;line-height:1.45">${esc(msg)}</div>`;
      };

      ['vyRecP1', 'vyRecP2'].forEach(id => {
        $(id)?.addEventListener('input', () => showStep4Msg(null, ''));
      });

      document.querySelectorAll('#vyRecoveryBox .vy-rec-eye').forEach(b => {
        b.onclick = () => {
          const inp = $(b.dataset.for); if (!inp) return;
          const show = inp.type === 'password';
          inp.type = show ? 'text' : 'password';
          b.innerHTML = show ? SVG_EYE_OPEN : SVG_EYE_SLASH;
        };
      });
      $('vyRecSave').onclick = async () => {
        showStep4Msg(null, '');
        const p1 = $('vyRecP1').value, p2 = $('vyRecP2').value;
        if (p1.length < 8) { showStep4Msg('error', T('errPassLen')); return; }
        if (p1 !== p2) { showStep4Msg('error', T('errPassMatch')); return; }
        const btn = $('vyRecSave'); btn.disabled = true; const base = btn.textContent; btn.textContent = T('saving');
        try {
          const res = await fetch(BR.supabaseUrl + '/auth/v1/user', {
            method: 'PUT',
            headers: { apikey: BR.supabaseKey, Authorization: 'Bearer ' + session.access_token, 'Content-Type': 'application/json' },
            body: JSON.stringify({ password: p1 })
          });
          const d = await res.json().catch(() => ({}));
          if (!res.ok) throw new Error(d.msg || d.message || d.error_description || `HTTP ${res.status}`);
          if (d && d.id) session.user = d;
          showStep4Msg('success', T('okSavedAuto'));
          setTimeout(async () => {
            close();
            try {
              if (window.location.hash === '#recovery') {
                history.replaceState(history.state || {}, '', window.location.pathname + window.location.search);
              }
            } catch {}
            if (session && session.access_token) {
              try {
                await enter(session);
                return;
              } catch {}
            }
            if (typeof BR?.showAuth === 'function') BR.showAuth('login');
            if ($('loginEmail') && email) $('loginEmail').value = baseOf(email);
          }, 1000);
        } catch (e) {
          showStep4Msg('error', String(e.message || e));
          if (btn && document.body.contains(btn)) { btn.disabled = false; btn.textContent = base; }
        }
      };
    }

    function step5() {
      overlay(`
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
          <h3 style="margin:0">${esc(T('stage5'))}</h3>
          <button type="button" id="vyRecClose" style="border:0;background:none;font-size:20px;cursor:pointer;color:inherit">✕</button>
        </div>
        <p style="margin:0 0 6px">${esc(T('s5Q'))}</p>
        <p class="small" style="color:var(--muted);margin:0 0 14px">${esc(T('s5Note'))}</p>
        <button id="vyRecYes" class="btn" style="width:100%">${esc(T('yes'))}</button>
        <button id="vyRecNo" class="btn secondary" style="width:100%;margin-top:8px">${esc(T('no'))}</button>`);
      $('vyRecClose').onclick = close;
      $('vyRecYes').onclick = async () => {
        try { localStorage.setItem(consentKey, 'yes'); recordAccount(session, true); } catch (e) {}
        close();
        await enter(session);
      };
      $('vyRecNo').onclick = async () => {
        close();
        await enter(session, true);
      };
    }

    async function enter(sess, sessionOnly) {
      try {
        await BR.enterApp(sess);
        if (sessionOnly) {
          const uid = sess?.user?.id;
          const em = (sess?.user?.email || '').toLowerCase();
          const list = loadAccounts().filter(a => uid ? String(a.id) !== String(uid) : (a.email || '').toLowerCase() !== em);
          saveAccounts(list);
          try { localStorage.removeItem('vybora_quick_login'); } catch (e) {}
          renderSavedAccounts();
        }
      } catch (e) {
        toast(String(e.message || e));
      }
    }

    if (prefill && typeof prefill === 'object' && prefill._recoverySession) {
      step4(prefill._recoverySession);
    } else {
      step1();
    }
  }

  /* ------------------------------------------------------------------ */
  /* Recovery link (#access_token=...&type=recovery) handler            */
  /* ------------------------------------------------------------------ */
  async function checkRecoveryHash() {
    const hash = window.location.hash || '';
    if (!hash.includes('access_token=') || !hash.includes('type=recovery')) return;
    try {
      const params = new URLSearchParams(hash.slice(1));
      const access_token = params.get('access_token');
      const refresh_token = params.get('refresh_token') || '';
      const expires_in = Number(params.get('expires_in') || 3600);
      if (!access_token) return;
      history.replaceState(history.state || {}, '', window.location.pathname + window.location.search);
      const res = await fetch(BR.supabaseUrl + '/auth/v1/user', {
        headers: { apikey: BR.supabaseKey, Authorization: 'Bearer ' + access_token }
      });
      const user = await res.json().catch(() => null);
      if (!res.ok || !user || !user.id) return;
      openRecovery({ _recoverySession: { access_token, refresh_token, expires_in, user } });
    } catch (e) {
      console.warn('Recovery hash check failed:', e);
    }
  }

  /* ------------------------------------------------------------------ */
  /* Saved accounts storage (no passwords ever stored)                  */
  /* ------------------------------------------------------------------ */
  function loadAccounts() {
    try {
      const raw = JSON.parse(localStorage.getItem(accountStorageKey) || '[]');
      if (Array.isArray(raw)) return raw.filter(a => a && a.email);
    } catch (e) {}
    try {
      const legacy = JSON.parse(localStorage.getItem('vybora_quick_login') || 'null');
      if (legacy && legacy.email) return [Object.assign({}, legacy)];
    } catch (e) {}
    return [];
  }
  function saveAccounts(list) {
    try { localStorage.setItem(accountStorageKey, JSON.stringify(list)); } catch (e) {}
  }

  function baseOf(email) {
    const e = String(email || '').toLowerCase();
    const at = e.indexOf('@');
    if (at < 0) return e;
    return e.slice(0, at).replace(/\+acc\d+$/, '') + e.slice(at);
  }

  function sameAcct(x, y) {
    if (x && y && x.id && y.id) return String(x.id) === String(y.id);
    return (x?.email || '').toLowerCase() === (y?.email || '').toLowerCase();
  }

  function recordAccount(sess, forceSave) {
    if (!sess || !sess.user) return;
    const authEmail = (sess.user.email || '').toLowerCase();
    if (!authEmail) return;
    const base = baseOf(authEmail);
    const p = (BR && BR.state && BR.state.profile) || {};
    const existing = loadAccounts().find(a => (sess.user.id && a.id) ? String(a.id) === String(sess.user.id) : (a.email || '').toLowerCase() === authEmail);
    const shouldSaveToken = forceSave === true || (!existing && localStorage.getItem(consentKey) === 'yes') || (existing && !existing.disabled);
    const list = loadAccounts().filter(a => {
      if (sess.user.id && a.id) return String(a.id) !== String(sess.user.id);
      return (a.email || '').toLowerCase() !== authEmail;
    });
    list.unshift({
      id: sess.user.id,
      email: authEmail,
      base: p.base_email || base,
      username: p.username || '',
      name: p.full_name || sess.user.user_metadata?.full_name || base.split('@')[0],
      avatar: p.avatar_url || '',
      refresh_token: shouldSaveToken ? (sess.refresh_token || '') : '',
      disabled: !shouldSaveToken
    });
    saveAccounts(list.slice(0, 8));
    if (shouldSaveToken && sess.refresh_token) {
      try { localStorage.setItem('vybora_quick_login', JSON.stringify({ refresh_token: sess.refresh_token, email: base })); } catch (e) {}
    }
    if (sess.access_token) {
      BR.api('/rest/v1/rpc/vybora_upsert_device_saved_account', {
        method: 'POST',
        body: JSON.stringify({ p_device_id: getDeviceId(), p_remember_enabled: shouldSaveToken })
      }).catch(() => {});
    }
  }

  /* ------------------------------------------------------------------ */
  /* Facebook-style Saved Accounts List                                 */
  /* ------------------------------------------------------------------ */
  function renderSavedAccounts() {
    const card = document.querySelector('#authView .auth-card');
    if (!card) return;
    const accounts = loadAccounts();
    const legacyBtn = $('vyQuickLoginBtn'); if (legacyBtn) legacyBtn.remove();
    let box = $('vySavedAccounts');
    if (!accounts.length) { if (box) box.remove(); return; }
    if (!box) {
      box = document.createElement('div');
      box.id = 'vySavedAccounts';
      box.style.cssText = 'margin-top:16px;padding-top:14px;border-top:1px solid var(--line,#e7e7ef)';
      const loginForm = $('loginForm');
      (loginForm || card).append(box);
    }
    box.innerHTML = `<div class="small muted" style="margin:0 0 10px;text-align:center;font-weight:600">${esc(T('saTitle'))}</div>` +
      accounts.map((a, i) => {
        const displayName = (a.name && !String(a.name).includes('@')) ? a.name : ((a.username && !String(a.username).includes('@')) ? a.username : 'VYBORA User');
        return `
        <div class="vy-saved-account" data-i="${i}" style="display:flex;align-items:center;gap:11px;padding:10px;border:1px solid var(--line,#e7e7ef);border-radius:14px;margin-bottom:8px;cursor:pointer;background:var(--surface2,rgba(255,255,255,.04));transition:transform .12s ease">
          ${a.avatar ? `<div class="avatar" data-vy-fallback="${esc(displayName)}"><img src="${esc(a.avatar)}" alt="" onerror="window.vyOnAvatarError&&window.vyOnAvatarError(this)"></div>` : `<div class="avatar">${BR?.vyFallbackAvatarContent ? BR.vyFallbackAvatarContent(displayName) : esc(displayName[0].toUpperCase())}</div>`}
          <div style="flex:1;min-width:0;text-align:start">
            <b style="display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(displayName)}</b>
          </div>
          <button type="button" class="iconbtn vy-saved-manage" data-i="${i}" aria-label="${esc(T('saManage'))}" title="${esc(T('saManage'))}" style="flex:none;font-size:18px;width:34px;height:34px;border-radius:50%">⋮</button>
        </div>`;
      }).join('');

    box.querySelectorAll('.vy-saved-account').forEach(row => {
      row.onclick = e => {
        if (e.target.closest('.vy-saved-manage')) return;
        const a = accounts[Number(row.dataset.i)];
        if (!a) return;
        if (a.disabled || !a.refresh_token) openAccountPasswordModal(a);
        else quickLogin(a, row);
      };
    });
    box.querySelectorAll('.vy-saved-manage').forEach(b => {
      b.onclick = e => { e.stopPropagation(); openManage(accounts[Number(b.dataset.i)]); };
    });
  }

  /* ------------------------------------------------------------------ */
  /* Dedicated Password Entry Screen for Expired / Disabled Account     */
  /* ------------------------------------------------------------------ */
  function openAccountPasswordModal(a, noticeMsg) {
    const label = (a.name && !String(a.name).includes('@')) ? a.name : (a.username || 'VYBORA User');
    const sub = a.username ? ('@' + a.username) : '';
    overlay(`
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px">
        <h3 style="margin:0">${esc(T('pwdScreenTitle'))}</h3>
        <button type="button" id="vyPwdClose" style="border:0;background:none;font-size:20px;cursor:pointer;color:inherit">✕</button>
      </div>
      <div style="display:flex;flex-direction:column;align-items:center;text-align:center;margin-bottom:16px">
        ${a.avatar ? `<div class="avatar" style="width:68px;height:68px;font-size:24px;margin-bottom:8px"><img src="${esc(a.avatar)}" alt="" onerror="window.vyOnAvatarError&&window.vyOnAvatarError(this)"></div>` : `<div class="avatar" style="width:68px;height:68px;font-size:24px;margin-bottom:8px">${BR?.vyFallbackAvatarContent ? BR.vyFallbackAvatarContent(label) : esc(label[0].toUpperCase())}</div>`}
        <b style="font-size:17px">${esc(label)}</b>
        <span class="small muted">${esc(sub)}</span>
      </div>
      ${noticeMsg ? `<p class="small" style="color:var(--accent,#7257e8);text-align:center;margin:0 0 12px">${esc(noticeMsg)}</p>` : ''}
      <form id="vyAccountPwdForm">
        <div class="field" style="margin-bottom:12px">
          <div style="position:relative">
            <input id="vyAcctPwdInput" type="password" autocomplete="current-password" placeholder="${esc(T('pwdEnter'))}" required style="width:100%;padding:12px;padding-inline-end:44px;border:1px solid var(--line,#ccc);border-radius:12px;background:var(--surface2,#fff);color:inherit">
            <button type="button" id="vyAcctPwdEye" aria-label="Show password" style="position:absolute;top:0;inset-inline-end:0;height:100%;width:42px;border:0;background:none;cursor:pointer;color:var(--muted);display:flex;align-items:center;justify-content:center">${SVG_EYE_SLASH}</button>
          </div>
        </div>
        <button id="vyAcctPwdSubmit" class="btn" style="width:100%">${esc(T('pwdLogin'))}</button>
      </form>
      <button id="vyAcctPwdForgot" type="button" style="width:100%;margin-top:10px;background:none;border:0;color:var(--accent,#7257e8);font-size:13px;cursor:pointer;padding:6px">${esc(T('saForgot'))}</button>
      <button id="vyAcctPwdOther" type="button" class="btn secondary" style="width:100%;margin-top:6px">${esc(T('pwdOther'))}</button>
    `);

    $('vyPwdClose').onclick = closeOverlay;
    $('vyAcctPwdOther').onclick = () => { closeOverlay(); $('loginEmail')?.focus(); };
    $('vyAcctPwdForgot').onclick = () => openRecovery(a);
    $('vyAcctPwdEye').onclick = () => {
      const inp = $('vyAcctPwdInput');
      const show = inp.type === 'password';
      inp.type = show ? 'text' : 'password';
      $('vyAcctPwdEye').innerHTML = show ? SVG_EYE_OPEN : SVG_EYE_SLASH;
    };
    setTimeout(() => $('vyAcctPwdInput')?.focus(), 50);

    $('vyAccountPwdForm').onsubmit = async e => {
      e.preventDefault();
      const pw = $('vyAcctPwdInput').value;
      if (!pw) return;
      const btn = $('vyAcctPwdSubmit');
      btn.disabled = true; const base = btn.textContent; btn.textContent = T('verifying');
      try {
        const d = await rawAuth('token?grant_type=password', { email: a.email, password: pw });
        if (!d || !d.access_token) throw new Error(T('pwdWrong'));
        askSaveLoginAfterSuccess(d);
      } catch (err) {
        btn.disabled = false; btn.textContent = base;
        toast(String(err.message || T('pwdWrong')));
      }
    };
  }

  function askSaveLoginAfterSuccess(sess) {
    overlay(`
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
        <h3 style="margin:0">${esc(T('savePromptTitle'))}</h3>
        <button type="button" id="vySaveAskClose" style="border:0;background:none;font-size:20px;cursor:pointer;color:inherit">✕</button>
      </div>
      <p class="small" style="color:var(--muted);margin:0 0 16px">${esc(T('savePromptBody'))}</p>
      <button id="vySaveAskYes" class="btn" style="width:100%">${esc(T('saveYes'))}</button>
      <button id="vySaveAskNo" type="button" class="btn secondary" style="width:100%;margin-top:8px">${esc(T('saveNo'))}</button>
    `);
    const finish = async (shouldSave) => {
      closeOverlay();
      try {
        if (shouldSave) {
          localStorage.setItem(consentKey, 'yes');
        }
        await BR.enterApp(sess);
        recordAccount(sess, shouldSave);
        renderSavedAccounts();
      } catch (err) {
        toast(String(err.message || err));
      }
    };
    $('vySaveAskClose').onclick = () => finish(false);
    $('vySaveAskYes').onclick = () => finish(true);
    $('vySaveAskNo').onclick = () => finish(false);
  }

  async function quickLogin(a, row) {
    if (row) row.style.opacity = '.55';
    try {
      const res = await fetch(BR.supabaseUrl + '/auth/v1/token?grant_type=refresh_token', {
        method: 'POST', headers: { apikey: BR.supabaseKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: a.refresh_token })
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok || !d.access_token) {
        const list = loadAccounts();
        const cur = list.find(x => sameAcct(x, a));
        if (cur) { cur.disabled = true; cur.refresh_token = ''; saveAccounts(list); }
        renderSavedAccounts();
        openAccountPasswordModal(cur || a, T('savedLoginExpired'));
        return;
      }
      await BR.enterApp(d);
    } catch (e) {
      toast(String(e.message || e));
    } finally {
      if (row) row.style.opacity = '';
    }
  }

  function openManage(a) {
    const titleName = (a.name && !String(a.name).includes('@')) ? a.name : (a.username || 'VYBORA User');
    overlay(`
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
        <h3 style="margin:0">${esc(titleName)}</h3>
        <button type="button" id="vySaClose" style="border:0;background:none;font-size:20px;cursor:pointer;color:inherit">✕</button>
      </div>
      <button id="vySaRemove" class="btn danger" style="width:100%">${esc(T('saRemove'))}</button>
      <p class="small muted" style="margin:6px 0 12px">${esc(T('saRemoveSub'))}</p>
      <button id="vySaToggle" class="btn secondary" style="width:100%">${esc(a.disabled ? T('saEnable') : T('saDisable'))}</button>
      <button id="vySaForgot" type="button" style="width:100%;margin-top:10px;background:none;border:0;color:var(--accent,#7257e8);font-size:13px;cursor:pointer;padding:6px">${esc(T('saForgot'))}</button>
      <button id="vySaCancel" type="button" class="btn ghost" style="width:100%;margin-top:4px">${esc(T('cancel'))}</button>`);
    $('vySaClose').onclick = closeOverlay;
    $('vySaCancel').onclick = closeOverlay;
    $('vySaForgot').onclick = () => openRecovery(a);
    $('vySaRemove').onclick = () => {
      const list = loadAccounts().filter(x => !sameAcct(x, a));
      saveAccounts(list);
      if (!list.length) { try { localStorage.removeItem('vybora_quick_login'); } catch (e) {} }
      closeOverlay();
      renderSavedAccounts();
    };
    $('vySaToggle').onclick = () => {
      const list = loadAccounts();
      const cur = list.find(x => sameAcct(x, a));
      if (cur) {
        cur.disabled = !cur.disabled;
        if (cur.disabled) cur.refresh_token = '';
        saveAccounts(list);
      }
      closeOverlay();
      renderSavedAccounts();
    };
  }

  /* ------------------------------------------------------------------ */
  /* In-App Account Switcher (up to 3 accounts per verified email)      */
  /* ------------------------------------------------------------------ */
  async function openAccountSwitcher() {
    const meId = BR?.state?.user?.id;
    const saved = loadAccounts();
    let linked = [];
    if (BR?.state?.session?.access_token) {
      try {
        const rows = await BR.api('/rest/v1/rpc/vybora_my_linked_accounts', { method: 'POST', body: '{}' });
        if (Array.isArray(rows)) linked = rows;
      } catch {}
    }

    // Merge linked accounts with saved device accounts
    const byId = new Map();
    linked.forEach(r => {
      const s = saved.find(x => String(x.id) === String(r.user_id));
      byId.set(String(r.user_id), {
        id: r.user_id,
        email: r.auth_email,
        base: r.base_email,
        username: r.username || '',
        name: r.full_name || r.username || r.base_email,
        avatar: r.avatar_url || '',
        refresh_token: s ? s.refresh_token : '',
        disabled: s ? !!s.disabled : true,
        slot: r.slot_number
      });
    });
    saved.forEach(s => {
      const k = String(s.id || s.email);
      if (!byId.has(k)) byId.set(k, s);
    });
    const list = [...byId.values()];
    const linkedCount = linked.length || 1;

    overlay(`
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
        <h3 style="margin:0">${esc(T('switcherTitle'))}</h3>
        <button type="button" id="vySwClose" style="border:0;background:none;font-size:20px;cursor:pointer;color:inherit">✕</button>
      </div>
      <p class="small muted" style="margin:0 0 12px">${esc(T('switcherSub'))}</p>
      <div id="vySwList">
        ${list.map((a, i) => {
          const isCur = meId && String(a.id) === String(meId);
          return `<div class="vy-sw-item" data-i="${i}" style="display:flex;align-items:center;gap:10px;padding:10px;border:1px solid ${isCur ? 'var(--accent,#7257e8)' : 'var(--line,#e7e7ef)'};border-radius:14px;margin-bottom:8px;cursor:${isCur ? 'default' : 'pointer'}">
            ${a.avatar ? `<div class="avatar"><img src="${esc(a.avatar)}" alt="" onerror="window.vyOnAvatarError&&window.vyOnAvatarError(this)"></div>` : `<div class="avatar">${BR?.vyFallbackAvatarContent ? BR.vyFallbackAvatarContent(a.name || a.email || '') : esc((a.name || a.email || 'U')[0].toUpperCase())}</div>`}
            <div style="flex:1;min-width:0;text-align:start">
              <b style="display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(a.name || a.username || a.base || a.email)}</b>
              <span class="small muted">${esc(a.username ? '@' + a.username : (a.base || baseOf(a.email)))}</span>
            </div>
            ${isCur ? `<span class="small" style="color:var(--accent,#7257e8);font-weight:700">${esc(T('switcherCurrent'))}</span>` : '<span>›</span>'}
          </div>`;
        }).join('')}
      </div>
      ${linkedCount < 3
        ? `<button id="vySwAdd" class="btn" style="width:100%;margin-top:6px">${esc(T('switcherAdd'))}</button>`
        : `<p class="small muted" style="text-align:center;margin:8px 0">${esc(T('switcherMax'))}</p>`}
      <button id="vySwOther" class="btn secondary" style="width:100%;margin-top:8px">${esc(T('switcherUseOther'))}</button>
    `);

    $('vySwClose').onclick = closeOverlay;
    $('vySwList').querySelectorAll('.vy-sw-item').forEach(row => {
      row.onclick = () => {
        const a = list[Number(row.dataset.i)];
        if (!a || (meId && String(a.id) === String(meId))) return;
        if (a.refresh_token && !a.disabled) quickLogin(a, row);
        else openAccountPasswordModal(a);
      };
    });
    if ($('vySwAdd')) {
      $('vySwAdd').onclick = () => {
        closeOverlay();
        if (typeof window.vyOpenOfficialSignupModal === 'function') window.vyOpenOfficialSignupModal();
        else {
          BR.showAuth('signup');
        }
      };
    }
    $('vySwOther').onclick = () => {
      closeOverlay();
      BR.showAuth('login');
    };
  }

  /* ------------------------------------------------------------------ */
  /* Install                                                             */
  /* ------------------------------------------------------------------ */
  function hookForgot() {
    const btn = $('forgotBtn');
    if (btn) btn.onclick = e => { if (e) e.preventDefault(); openRecovery(); };
    if (!window.__vyRecoveryDelegated) {
      window.__vyRecoveryDelegated = true;
      document.addEventListener('click', e => {
        const el = e.target.closest('#forgotBtn,[data-i18n="forgot"],.tool');
        if (!el) return;
        const txt = (el.textContent || '').trim();
        const isForgot = el.id === 'forgotBtn' || el.dataset?.i18n === 'forgot' || /نسيت كلمة المرور|Forgot password|Mot de passe oublié|Şifremi unuttum/i.test(txt);
        if (!isForgot) return;
        e.preventDefault(); e.stopImmediatePropagation();
        openRecovery();
      }, true);
    }
  }

  function injectSwitchAccountButtons() {
    if (!BR || !BR.state || !BR.state.user) return;
    const settingsLogout = $('vyLogoutStart') || $('logoutBtn');
    if (settingsLogout && settingsLogout.parentNode && !$('vySwitchAccSettingsBtn')) {
      const btn = document.createElement('button');
      btn.id = 'vySwitchAccSettingsBtn';
      btn.type = 'button';
      btn.className = 'btn secondary';
      btn.style.cssText = 'margin-inline-end:8px;margin-bottom:8px';
      btn.textContent = '👥 ' + T('switcherTitle');
      btn.onclick = () => openAccountSwitcher();
      settingsLogout.parentNode.insertBefore(btn, settingsLogout);
    }
    const profActions = $('vyProfileActions');
    if (profActions && !$('vySwitchAccProfileBtn') && BR.state.viewingProfile?.id === BR.state.user?.id) {
      const pbtn = document.createElement('button');
      pbtn.id = 'vySwitchAccProfileBtn';
      pbtn.type = 'button';
      pbtn.className = 'btn secondary';
      pbtn.textContent = '👥 ' + T('switcherTitle');
      pbtn.onclick = () => openAccountSwitcher();
      profActions.appendChild(pbtn);
    }
  }

  function install(bridge) {
    if (!bridge || bridge._authRecoveryInstalled) return;
    bridge._authRecoveryInstalled = true;
    BR = bridge;

    hookForgot();

    const baseEnter = bridge.enterApp;
    bridge.enterApp = async function (d) {
      await baseEnter(d);
      try {
        if (localStorage.getItem(consentKey) === 'yes') recordAccount(d, true);
      } catch (e) {}
      renderSavedAccounts();
      setTimeout(injectSwitchAccountButtons, 120);
    };

    const baseShowAuth = bridge.showAuth;
    bridge.showAuth = function (which) {
      if (typeof baseShowAuth === 'function') baseShowAuth(which);
      setTimeout(renderSavedAccounts, 0);
    };

    try {
      const mo = new MutationObserver(() => injectSwitchAccountButtons());
      const sp = $('settingsPage'), pp = $('profilePage');
      if (sp) mo.observe(sp, { childList: true, subtree: true });
      if (pp) mo.observe(pp, { childList: true, subtree: true });
    } catch {}

    const boot = () => {
      hookForgot();
      renderSavedAccounts();
      checkRecoveryHash();
      injectSwitchAccountButtons();
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
  }

  window.VYBORA_AUTH_RECOVERY = {
    install,
    open: openRecovery,
    openSwitcher: openAccountSwitcher,
    openPasswordFor: openAccountPasswordModal,
    askSaveLogin: askSaveLoginAfterSuccess,
    recordAccount,
    renderSavedAccounts,
    closeOverlay
  };

  if (window.VYBORA_BRIDGE) install(window.VYBORA_BRIDGE);
  else document.addEventListener('DOMContentLoaded', () => { if (window.VYBORA_BRIDGE) install(window.VYBORA_BRIDGE); });
})();
