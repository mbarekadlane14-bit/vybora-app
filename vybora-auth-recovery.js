/* VYBORA BATCH 1 — Auth Recovery & Saved Accounts (Item 2 + Item 3)
   ------------------------------------------------------------------
   This module is fully additive. It hooks into window.VYBORA_BRIDGE and
   never rewrites index.html. It provides:
     * A complete 5-stage password recovery flow (email OR username).
     * A saved-accounts manager on the login screen (avatar + name + ⋮ menu).
   No success message is ever shown unless Supabase actually returns OK. */
(() => {
  'use strict';

  const $ = id => document.getElementById(id);
  let BR = null;

  /* ------------------------------------------------------------------ */
  /* Translations (Arabic / English / French / Turkish)                  */
  /* ------------------------------------------------------------------ */
  const TEXT = {
    ar: {
      title: 'استعادة كلمة المرور', stage1: 'الخطوة 1: تعرّف على حسابك',
      s1Prompt: 'أدخل بريدك الإلكتروني أو اسم المستخدم للمتابعة.', identifier: 'البريد الإلكتروني أو اسم المستخدم',
      cont: 'متابعة', stage2: 'الخطوة 2: تأكيد الحساب',
      s2Sent: 'أرسلنا رمز تحقق من 8 أرقام إلى البريد المرتبط بحسابك:', s2Privacy: 'لأمانك لا نعرض عنوان البريد كاملاً.',
      stage3: 'الخطوة 3: تأكيد الرمز', s3Prompt: 'أدخل رمز التحقق المكوّن من 8 أرقام المرسل إلى بريدك:',
      confirm: 'تأكيد الرمز', resend: 'إعادة إرسال الرمز', stage4: 'الخطوة 4: كلمة مرور جديدة',
      newPass: 'كلمة المرور الجديدة (8 أحرف على الأقل)', confirmPass: 'تأكيد كلمة المرور', savePass: 'حفظ كلمة المرور',
      stage5: 'الخطوة 5: تسجيل الدخول', s5Q: 'هل تريد حفظ معلومات تسجيل الدخول على هذا الجهاز؟',
      s5Note: 'نعم = تبقى مسجّلاً الدخول لاحقاً · لا = جلسة لهذا الوقت فقط.', yes: 'نعم، احفظني', no: 'لا، هذه المرة فقط',
      back: 'رجوع', cancel: 'إلغاء', saving: 'جارٍ الحفظ…', verifying: 'جارٍ التحقق…', sending: 'جارٍ الإرسال…',
      errId: 'يرجى إدخال بريد إلكتروني أو اسم مستخدم صحيح', errCode: '❌ الرمز غير صحيح أو منتهي الصلاحية.',
      errPassLen: 'يجب أن تكون كلمة المرور 8 أحرف على الأقل', errPassMatch: 'كلمتا المرور غير متطابقتين',
      errNet: '⚠️ تعذّر الاتصال بالخادم، تحقق من الإنترنت وحاول مجدداً.', okSent: '✅ تم إرسال رمز التحقق.',
      okResent: '✅ تم إرسال رمز جديد.', okSaved: '✅ تم تحديث كلمة المرور. تم تسجيل دخولك.',
      usernameHint: 'لإرسال رمز على اسم المستخدم يتطلب الأمر تفعيل دالة آمنة على الخادم. يرجى استخدام البريد الإلكتروني.',
      needEmail: 'يرجى إدخال البريد الإلكتروني',
      saTitle: 'الحسابات المحفوظة على هذا الجهاز', saManage: 'إدارة', saRemove: 'إزالة الحساب من هذا الجهاز',
      saRemoveNote: 'محلي فقط — لا يُحذف الحساب من قاعدة البيانات.', saDisable: 'نسيان حفظ تسجيل الدخول',
      saEnable: 'تفعيل حفظ تسجيل الدخول', saDisabled: 'تعطيل — يتطلب كلمة المرور', saTipDisabled: 'أدخل كلمة المرور للمتابعة. يمكنك استخدام «نسيت كلمة المرور؟».',
      saForgot: 'هل نسيت كلمة المرور؟',
      savedLoginExpired: 'انتهت صلاحية الحفظ، سجّل الدخول من جديد.'
    },
    en: {
      title: 'Password recovery', stage1: 'Step 1: Identify your account',
      s1Prompt: 'Enter your email or username to continue.', identifier: 'Email or username',
      cont: 'Continue', stage2: 'Step 2: Confirm account',
      s2Sent: 'We sent an 8-digit verification code to the email on your account:', s2Privacy: 'For your safety we do not display the full address.',
      stage3: 'Step 3: Verify code', s3Prompt: 'Enter the 8-digit verification code sent to your email:',
      confirm: 'Verify code', resend: 'Resend code', stage4: 'Step 4: New password',
      newPass: 'New password (at least 8 characters)', confirmPass: 'Confirm password', savePass: 'Save password',
      stage5: 'Step 5: Sign in', s5Q: 'Do you want to save login info on this device?',
      s5Note: 'Yes = stay signed in later · No = this session only.', yes: 'Yes, save me', no: 'No, just this time',
      back: 'Back', cancel: 'Cancel', saving: 'Saving…', verifying: 'Verifying…', sending: 'Sending…',
      errId: 'Please enter a valid email or username', errCode: '❌ Invalid or expired code.',
      errPassLen: 'Password must be at least 8 characters', errPassMatch: 'Passwords do not match',
      errNet: '⚠️ Unable to reach the server. Check your connection and try again.', okSent: '✅ Verification code sent.',
      okResent: '✅ A new code has been sent.', okSaved: '✅ Password updated. You are signed in.',
      usernameHint: 'Sending a code to a username requires a secure server function. Please use your email instead.',
      needEmail: 'Please enter your email',
      saTitle: 'Saved accounts on this device', saManage: 'Manage', saRemove: 'Remove account from this device',
      saRemoveNote: 'Local only — the account is never deleted from the database.', saDisable: 'Forget / disable saved login info',
      saEnable: 'Enable saved login info', saDisabled: 'Disabled — password required', saTipDisabled: 'Enter your password to continue. You can always use “Forgot password?”.',
      saForgot: 'Forgot password?',
      savedLoginExpired: 'Saved login expired, please sign in again.'
    },
    fr: {
      title: 'Récupération du mot de passe', stage1: 'Étape 1 : Identifiez votre compte',
      s1Prompt: 'Saisissez votre e-mail ou nom d’utilisateur pour continuer.', identifier: 'E-mail ou nom d’utilisateur',
      cont: 'Continuer', stage2: 'Étape 2 : Confirmer le compte',
      s2Sent: 'Nous avons envoyé un code à 8 chiffres à l’e-mail de votre compte :', s2Privacy: 'Pour votre sécurité, nous n’affichons pas l’adresse complète.',
      stage3: 'Étape 3 : Vérifier le code', s3Prompt: 'Saisissez le code à 8 chiffres envoyé à votre e-mail :',
      confirm: 'Vérifier le code', resend: 'Renvoyer le code', stage4: 'Étape 4 : Nouveau mot de passe',
      newPass: 'Nouveau mot de passe (8 caractères min.)', confirmPass: 'Confirmer le mot de passe', savePass: 'Enregistrer',
      stage5: 'Étape 5 : Connexion', s5Q: 'Voulez-vous enregistrer les identifiants sur cet appareil ?',
      s5Note: 'Oui = rester connecté · Non = cette session uniquement.', yes: 'Oui, enregistrer', no: 'Non, cette fois seulement',
      back: 'Retour', cancel: 'Annuler', saving: 'Enregistrement…', verifying: 'Vérification…', sending: 'Envoi…',
      errId: 'Saisissez un e-mail ou nom d’utilisateur valide', errCode: '❌ Code invalide ou expiré.',
      errPassLen: 'Le mot de passe doit contenir au moins 8 caractères', errPassMatch: 'Les mots de passe ne correspondent pas',
      errNet: '⚠️ Serveur injoignable. Vérifiez votre connexion.', okSent: '✅ Code de vérification envoyé.',
      okResent: '✅ Un nouveau code a été envoyé.', okSaved: '✅ Mot de passe mis à jour. Vous êtes connecté.',
      usernameHint: 'L’envoi à un nom d’utilisateur nécessite une fonction serveur sécurisée. Utilisez votre e-mail.',
      needEmail: 'Veuillez saisir votre e-mail',
      saTitle: 'Comptes enregistrés sur cet appareil', saManage: 'Gérer', saRemove: 'Retirer le compte de cet appareil',
      saRemoveNote: 'Local uniquement — le compte n’est jamais supprimé de la base.', saDisable: 'Oublier / désactiver la connexion enregistrée',
      saEnable: 'Activer la connexion enregistrée', saDisabled: 'Désactivé — mot de passe requis', saTipDisabled: 'Saisissez votre mot de passe. Vous pouvez toujours utiliser « Mot de passe oublié ? ».',
      saForgot: 'Mot de passe oublié ?',
      savedLoginExpired: 'Connexion enregistrée expirée, reconnectez-vous.'
    },
    tr: {
      title: 'Şifre kurtarma', stage1: 'Adım 1: Hesabınızı tanımlayın',
      s1Prompt: 'Devam etmek için e-posta veya kullanıcı adınızı girin.', identifier: 'E-posta veya kullanıcı adı',
      cont: 'Devam', stage2: 'Adım 2: Hesabı doğrula',
      s2Sent: 'Hesabınızdaki e-posta adresine 8 haneli bir doğrulama kodu gönderdik:', s2Privacy: 'Güvenliğiniz için adresin tamamını göstermiyoruz.',
      stage3: 'Adım 3: Kodu doğrula', s3Prompt: 'E-postanıza gönderilen 8 haneli kodu girin:',
      confirm: 'Kodu doğrula', resend: 'Kodu tekrar gönder', stage4: 'Adım 4: Yeni şifre',
      newPass: 'Yeni şifre (en az 8 karakter)', confirmPass: 'Şifreyi doğrula', savePass: 'Şifreyi kaydet',
      stage5: 'Adım 5: Giriş', s5Q: 'Giriş bilgileri bu cihazda kaydedilsin mi?',
      s5Note: 'Evet = sonra da giriş yap · Hayır = yalnızca bu oturum.', yes: 'Evet, kaydet', no: 'Hayır, sadece bu kez',
      back: 'Geri', cancel: 'İptal', saving: 'Kaydediliyor…', verifying: 'Doğrulanıyor…', sending: 'Gönderiliyor…',
      errId: 'Geçerli bir e-posta veya kullanıcı adı girin', errCode: '❌ Kod geçersiz veya süresi dolmuş.',
      errPassLen: 'Şifre en az 8 karakter olmalıdır', errPassMatch: 'Şifreler eşleşmiyor',
      errNet: '⚠️ Sunucuya ulaşılamadı. Bağlantınızı kontrol edin.', okSent: '✅ Doğrulama kodu gönderildi.',
      okResent: '✅ Yeni bir kod gönderildi.', okSaved: '✅ Şifre güncellendi. Giriş yapıldı.',
      usernameHint: 'Kullanıcı adına kod göndermek güvenli bir sunucu işlevi gerektirir. Lütfen e-posta kullanın.',
      needEmail: 'Lütfen e-posta adresinizi girin',
      saTitle: 'Bu cihazdaki kayıtlı hesaplar', saManage: 'Yönet', saRemove: 'Hesabı bu cihazdan kaldır',
      saRemoveNote: 'Yalnızca yerel — hesap veritabanından asla silinmez.', saDisable: 'Kayıtlı girişi unut / devre dışı bırak',
      saEnable: 'Kayıtlı girişi etkinleştir', saDisabled: 'Devre dışı — şifre gerekli', saTipDisabled: 'Devam etmek için şifrenizi girin. “Şifremi unuttum” her zaman kullanılabilir.',
      saForgot: 'Şifremi unuttum?',
      savedLoginExpired: 'Kayıtlı girişin süresi doldu, tekrar giriş yapın.'
    }
  };

  const accountStorageKey = 'vybora_saved_accounts';
  const consentKey = 'vy_quick_login_consent';

  function lang() {
    try { return (window.vyGetActiveLang && window.vyGetActiveLang()) || 'en'; }
    catch { return 'en'; }
  }
  function T(k) { const l = lang(); return (TEXT[l] && TEXT[l][k]) || TEXT.en[k] || k; }
  function esc(v) { return BR && BR.safe ? BR.safe(v) : String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
  function toast(msg) { if (BR && BR.toast) BR.toast(msg); }

  /* ------------------------------------------------------------------ */
  /* Small helpers                                                       */
  /* ------------------------------------------------------------------ */
  function side() { return ((document.documentElement.lang || 'ar').toLowerCase().split('-')[0] === 'ar') ? 'rtl' : 'ltr'; }

  function overlay(inner) {
    let ov = $('vyRecoveryBox');
    if (ov) ov.remove();
    ov = document.createElement('div');
    ov.id = 'vyRecoveryBox';
    ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.65);display:flex;align-items:center;justify-content:center;z-index:999999;padding:16px';
    ov.innerHTML = `<div dir="${side()}" style="background:var(--surface,#fff);color:var(--text,#111);border-radius:20px;max-width:420px;width:100%;padding:22px;box-shadow:0 14px 40px rgba(0,0,0,.35);max-height:92vh;overflow:auto">${inner}</div>`;
    document.body.appendChild(ov);
    return ov;
  }

  // 60-second countdown timer on a resend button. Real Supabase results only.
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
    const s = String(email || '');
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

  /* ------------------------------------------------------------------ */
  /* 5-stage password recovery                                          */
  /* ------------------------------------------------------------------ */
  function openRecovery() {
    let email = '';
    let session = null;

    function close() { const ov = $('vyRecoveryBox'); if (ov) ov.remove(); }

    function step1() {
      overlay(`
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
          <h3 style="margin:0">${esc(T('title'))}</h3>
          <button type="button" id="vyRecClose" style="border:0;background:none;font-size:20px;cursor:pointer;color:inherit">✕</button>
        </div>
        <p class="small" style="color:var(--muted);margin:0 0 8px">${esc(T('stage1'))}</p>
        <p class="small" style="color:var(--muted);margin:0 0 12px">${esc(T('s1Prompt'))}</p>
        <input id="vyRecId" autocomplete="username" placeholder="${esc(T('identifier'))}" style="width:100%;padding:12px;border:1px solid var(--line,#ccc);border-radius:12px;margin-bottom:14px;background:var(--surface2,#fff);color:inherit">
        <button id="vyRecContinue" class="btn" style="width:100%">${esc(T('cont'))}</button>`);
      $('vyRecClose').onclick = close;
      $('vyRecId').focus();
      $('vyRecContinue').onclick = async () => {
        const id = $('vyRecId').value.trim();
        if (!id) { toast(T('errId')); return; }
        if (id.includes('@')) { email = id; await send(email); return; }
        // Username: attempt a secure server lookup; degrade honestly if absent.
        const btn = $('vyRecContinue'); btn.disabled = true; const base = btn.textContent; btn.textContent = T('sending');
        try {
          const r = await BR.api('/rest/v1/rpc/vybora_email_by_username', { method: 'POST', body: JSON.stringify({ p_username: id }) });
          const found = typeof r === 'string' ? r : (Array.isArray(r) ? (r[0]?.email || r[0]) : (r && r.email));
          if (found && String(found).includes('@')) { email = String(found); btn.textContent = base; btn.disabled = false; await send(email); return; }
          throw new Error('no-server-lookup');
        } catch (e) {
          btn.textContent = base; btn.disabled = false;
          toast(T('usernameHint'));
        }
      };
    }

    async function send(addr) {
      const btns = [$('vyRecContinue')].filter(Boolean);
      btns.forEach(b => { b.disabled = true; });
      try {
        await rawAuth('recover', { email: addr });   // real Supabase recover; throws on failure
        toast(T('okSent'));
        step2();
      } catch (e) {
        btns.forEach(b => { b.disabled = false; });
        toast(String(e.message || e));
      }
    }

    function step2() {
      overlay(`
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
          <h3 style="margin:0">${esc(T('stage2'))}</h3>
          <button type="button" id="vyRecClose" style="border:0;background:none;font-size:20px;cursor:pointer;color:inherit">✕</button>
        </div>
        <p class="small" style="color:var(--muted);margin:0 0 10px">${esc(T('s2Sent'))}</p>
        <p style="font-weight:800;text-align:center;letter-spacing:1px;margin:0 0 6px" dir="ltr">${esc(maskEmail(email))}</p>
        <p class="small" style="color:var(--muted);margin:0 0 14px">${esc(T('s2Privacy'))}</p>
        <button id="vyRecToOtp" class="btn" style="width:100%">${esc(T('cont'))}</button>`);
      $('vyRecClose').onclick = close;
      $('vyRecToOtp').onclick = () => step3();
    }

    function step3() {
      overlay(`
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
          <h3 style="margin:0">${esc(T('stage3'))}</h3>
          <button type="button" id="vyRecClose" style="border:0;background:none;font-size:20px;cursor:pointer;color:inherit">✕</button>
        </div>
        <p class="small" style="color:var(--muted);margin:0 0 10px">${esc(T('s3Prompt'))}</p>
        <input id="vyRecOtp" inputmode="numeric" autocomplete="one-time-code" maxlength="8" placeholder="00000000" dir="ltr" style="width:100%;padding:12px;font-size:22px;letter-spacing:6px;text-align:center;border:2px solid var(--accent,#7257e8);border-radius:12px;background:var(--surface2,#fff);color:inherit;margin-bottom:12px">
        <button id="vyRecConfirm" class="btn" style="width:100%">${esc(T('confirm'))}</button>
        <button id="vyRecResend" type="button" style="width:100%;margin-top:10px;background:none;border:0;color:var(--accent,#7257e8);font-size:13px;cursor:pointer">${esc(T('resend'))}</button>
        <button id="vyRecBack1" type="button" style="width:100%;margin-top:6px;background:none;border:0;color:var(--muted);font-size:13px;cursor:pointer">${esc(T('back'))}</button>`);
      $('vyRecClose').onclick = close;
      $('vyRecOtp').focus();
      $('vyRecBack1').onclick = () => step1();

      $('vyRecConfirm').onclick = async () => {
        const token = ($('vyRecOtp').value || '').trim();
        if (token.length < 8) { toast(T('errCode')); return; }
        const btn = $('vyRecConfirm'); btn.disabled = true; const base = btn.textContent; btn.textContent = T('verifying');
        try {
          const d = await rawAuth('verify', { type: 'recovery', email, token });
          if (!d || !d.access_token) throw new Error(T('errCode'));
          session = d;
          step4();
        } catch (e) {
          toast(String(e.message || e) || T('errCode'));
        } finally {
          if (btn && document.body.contains(btn)) { btn.disabled = false; btn.textContent = base; }
        }
      };

      $('vyRecResend').onclick = async () => {
        const btn = $('vyRecResend');
        if (btn._vyTimer) return;
        btn.disabled = true; const base = btn.textContent; btn.textContent = T('sending');
        try {
          await rawAuth('resend', { type: 'recovery', email });   // real Supabase resend
          btn.textContent = base;
          toast(T('okResent'));
          startCountdown(btn, 60);
        } catch (e) {
          btn.textContent = base; btn.disabled = false;
          toast(String(e.message || e));
        }
      };
    }

    function step4() {
      overlay(`
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
          <h3 style="margin:0">${esc(T('stage4'))}</h3>
          <button type="button" id="vyRecClose" style="border:0;background:none;font-size:20px;cursor:pointer;color:inherit">✕</button>
        </div>
        <div class="field"><div style="position:relative">
          <input id="vyRecP1" type="password" autocomplete="new-password" placeholder="${esc(T('newPass'))}" style="width:100%;padding:12px;padding-inline-end:44px;border:1px solid var(--line,#ccc);border-radius:12px;background:var(--surface2,#fff);color:inherit">
          <button type="button" class="vy-rec-eye" data-for="vyRecP1" aria-label="Show password" style="position:absolute;top:0;inset-inline-end:0;height:100%;width:42px;border:0;background:none;cursor:pointer;color:var(--muted)">👁</button>
        </div></div>
        <div class="field"><div style="position:relative">
          <input id="vyRecP2" type="password" autocomplete="new-password" placeholder="${esc(T('confirmPass'))}" style="width:100%;padding:12px;padding-inline-end:44px;border:1px solid var(--line,#ccc);border-radius:12px;background:var(--surface2,#fff);color:inherit">
          <button type="button" class="vy-rec-eye" data-for="vyRecP2" aria-label="Show password" style="position:absolute;top:0;inset-inline-end:0;height:100%;width:42px;border:0;background:none;cursor:pointer;color:var(--muted)">👁</button>
        </div></div>
        <button id="vyRecSave" class="btn" style="width:100%">${esc(T('savePass'))}</button>`);
      $('vyRecClose').onclick = close;
      document.querySelectorAll('#vyRecoveryBox .vy-rec-eye').forEach(b => {
        b.onclick = () => {
          const inp = $(b.dataset.for); if (!inp) return;
          const show = inp.type === 'password';
          inp.type = show ? 'text' : 'password';
          b.textContent = show ? '🙈' : '👁';
        };
      });
      $('vyRecSave').onclick = async () => {
        const p1 = $('vyRecP1').value, p2 = $('vyRecP2').value;
        if (p1.length < 8) { toast(T('errPassLen')); return; }
        if (p1 !== p2) { toast(T('errPassMatch')); return; }
        const btn = $('vyRecSave'); btn.disabled = true; const base = btn.textContent; btn.textContent = T('saving');
        try {
          const res = await fetch(BR.supabaseUrl + '/auth/v1/user', {
            method: 'PUT',
            headers: { apikey: BR.supabaseKey, Authorization: 'Bearer ' + session.access_token, 'Content-Type': 'application/json' },
            body: JSON.stringify({ password: p1 })
          });
          const d = await res.json().catch(() => ({}));
          if (!res.ok) throw new Error(d.msg || d.message || d.error_description || `HTTP ${res.status}`);
          toast(T('okSaved'));
          step5();
        } catch (e) {
          toast(String(e.message || e));
        } finally {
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
        try { localStorage.setItem(consentKey, 'yes'); recordAccount(session); } catch (e) {}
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
          // Session only: forget this account on the device entirely.
          const em = (sess && sess.user && sess.user.email || '').toLowerCase();
          const list = loadAccounts().filter(a => (a.email || '').toLowerCase() !== em);
          saveAccounts(list);
          try { localStorage.removeItem('vybora_session'); localStorage.removeItem('vybora_quick_login'); } catch (e) {}
          renderSavedAccounts();
        }
      } catch (e) {
        toast(String(e.message || e));
      }
    }

    step1();
  }

  /* ------------------------------------------------------------------ */
  /* Saved accounts manager (login screen)                               */
  /* ------------------------------------------------------------------ */
  function loadAccounts() {
    try {
      const raw = JSON.parse(localStorage.getItem(accountStorageKey) || '[]');
      if (Array.isArray(raw)) return raw.filter(a => a && a.email);
    } catch (e) {}
    // Migrate legacy single quick-login entry.
    try {
      const legacy = JSON.parse(localStorage.getItem('vybora_quick_login') || 'null');
      if (legacy && legacy.email) return [Object.assign({}, legacy)];
    } catch (e) {}
    return [];
  }
  function saveAccounts(list) {
    try { localStorage.setItem(accountStorageKey, JSON.stringify(list)); } catch (e) {}
  }

  // Strips the +acc2 / +acc3 alias so cards always show the clean base email.
  function baseOf(email) {
    const e = String(email || '').toLowerCase();
    const at = e.indexOf('@');
    if (at < 0) return e;
    return e.slice(0, at).replace(/\+acc\d+$/, '') + e.slice(at);
  }

  // Two saved cards refer to the same account when their user ids match (or, for
  // legacy entries without an id, when their stored emails match).
  function sameAcct(x, y) {
    if (x && y && x.id && y.id) return String(x.id) === String(y.id);
    return (x?.email || '').toLowerCase() === (y?.email || '').toLowerCase();
  }

  function recordAccount(sess) {
    if (!sess || !sess.user) return;
    const authEmail = (sess.user.email || '').toLowerCase();
    if (!authEmail) return;
    const base = baseOf(authEmail);
    const p = (BR.state && BR.state.profile) || {};
    // De-duplicate by user id so all 3 accounts that share one base email are kept.
    const list = loadAccounts().filter(a => {
      if (sess.user.id && a.id) return String(a.id) !== String(sess.user.id);
      return baseOf(a.email) !== base;
    });
    list.unshift({
      id: sess.user.id,
      email: authEmail,
      base: base,
      name: p.full_name || sess.user.user_metadata?.full_name || base.split('@')[0],
      avatar: p.avatar_url || '',
      refresh_token: sess.refresh_token || '',
      disabled: false
    });
    saveAccounts(list.slice(0, 8));
    try { localStorage.setItem('vybora_quick_login', JSON.stringify({ refresh_token: sess.refresh_token, email: base })); } catch (e) {}
  }

  function renderSavedAccounts() {
    const card = document.querySelector('#authView .auth-card');
    if (!card) return;
    const consent = localStorage.getItem(consentKey) === 'yes';
    const accounts = consent ? loadAccounts() : [];
    // The legacy single-button quick login is replaced by this richer list.
    const legacyBtn = $('vyQuickLoginBtn'); if (legacyBtn) legacyBtn.remove();
    let box = $('vySavedAccounts');
    if (!accounts.length) { if (box) box.remove(); return; }
    if (!box) {
      box = document.createElement('div');
      box.id = 'vySavedAccounts';
      box.style.cssText = 'margin-top:14px';
      const loginForm = $('loginForm');
      (loginForm || card).append(box);
    }
    box.innerHTML = `<div class="small muted" style="margin:0 0 8px;text-align:center">${esc(T('saTitle'))}</div>` +
      accounts.map((a, i) => `
        <div class="vy-saved-account" data-i="${i}" style="display:flex;align-items:center;gap:10px;padding:8px;border:1px solid var(--line,#e7e7ef);border-radius:14px;margin-bottom:8px;cursor:pointer">
          ${a.avatar ? `<div class="avatar" data-vy-fallback="${esc(a.name || a.email || '')}"><img src="${esc(a.avatar)}" alt="" onerror="window.vyOnAvatarError&&window.vyOnAvatarError(this)"></div>` : `<div class="avatar">${BR?.vyFallbackAvatarContent ? BR.vyFallbackAvatarContent(a.name || a.email || '') : esc((a.name || a.email || 'U')[0].toUpperCase())}</div>`}
          <div style="flex:1;min-width:0;text-align:start">
            <b style="display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(a.name || a.email)}</b>
            <span class="small muted">${esc(a.disabled ? T('saDisabled') : (a.base || baseOf(a.email)))}</span>
          </div>
          <button type="button" class="iconbtn vy-saved-manage" data-i="${i}" title="${esc(T('saManage'))}" style="flex:none">⋮</button>
        </div>`).join('');

    box.querySelectorAll('.vy-saved-account').forEach(row => {
      row.onclick = e => {
        if (e.target.closest('.vy-saved-manage')) return;
        const a = accounts[Number(row.dataset.i)];
        if (a.disabled || !a.refresh_token) usePassword(a);
        else quickLogin(a, row);
      };
    });
    box.querySelectorAll('.vy-saved-manage').forEach(b => {
      b.onclick = e => { e.stopPropagation(); openManage(accounts[Number(b.dataset.i)]); };
    });
  }

  function usePassword(a) {
    const em = $('loginEmail'), pw = $('loginPassword');
    if (em) em.value = a.email || '';
    if (pw) { pw.value = ''; pw.focus(); }
    toast(T('saTipDisabled'));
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
        // The saved token is genuinely invalid (not a transient network error):
        // require the password next time but keep the card visible.
        const list = loadAccounts();
        const cur = list.find(x => sameAcct(x, a));
        if (cur) { cur.disabled = true; cur.refresh_token = ''; saveAccounts(list); }
        renderSavedAccounts();
        throw new Error(d.msg || d.error_description || d.message || T('savedLoginExpired'));
      }
      await BR.enterApp(d);
    } catch (e) {
      toast(String(e.message || e));
    } finally {
      if (row) row.style.opacity = '';
    }
  }

  function openManage(a) {
    overlay(`
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
        <h3 style="margin:0">${esc(a.name || a.email)}</h3>
        <button type="button" id="vySaClose" style="border:0;background:none;font-size:20px;cursor:pointer;color:inherit">✕</button>
      </div>
      <button id="vySaRemove" class="btn danger" style="width:100%">${esc(T('saRemove'))}</button>
      <p class="small muted" style="margin:6px 0 12px">${esc(T('saRemoveNote'))}</p>
      <button id="vySaToggle" class="btn secondary" style="width:100%">${esc(a.disabled ? T('saEnable') : T('saDisable'))}</button>
      <p class="small muted" style="margin:6px 0 0">${esc(T('saTipDisabled'))}</p>
      <button id="vySaForgot" type="button" style="width:100%;margin-top:8px;background:none;border:0;color:var(--accent,#7257e8);font-size:13px;cursor:pointer;padding:6px">${esc(T('saForgot'))}</button>`);
    $('vySaClose').onclick = () => { const ov = $('vyRecoveryBox'); if (ov) ov.remove(); };
    $('vySaForgot').onclick = () => { openRecovery(); };
    $('vySaRemove').onclick = () => {
      const list = loadAccounts().filter(x => !sameAcct(x, a));
      saveAccounts(list);
      if (!list.length) { try { localStorage.removeItem('vybora_quick_login'); } catch (e) {} }
      const ov = $('vyRecoveryBox'); if (ov) ov.remove();
      renderSavedAccounts();
    };
    $('vySaToggle').onclick = () => {
      const list = loadAccounts();
      const cur = list.find(x => sameAcct(x, a));
      if (cur) { cur.disabled = !cur.disabled; saveAccounts(list); }
      const ov = $('vyRecoveryBox'); if (ov) ov.remove();
      renderSavedAccounts();
    };
  }

  /* ------------------------------------------------------------------ */
  /* Install                                                             */
  /* ------------------------------------------------------------------ */
  function hookForgot() {
    const btn = $('forgotBtn');
    if (btn) {
      btn.onclick = e => { if (e) e.preventDefault(); openRecovery(); };
    }
    // Any other "Forgot password?" control (settings password screen etc.).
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

  function install(bridge) {
    if (!bridge || bridge._authRecoveryInstalled) return;
    bridge._authRecoveryInstalled = true;
    BR = bridge;

    hookForgot();

    // Wrap enterApp to remember accounts the user accepted to save.
    const baseEnter = bridge.enterApp;
    bridge.enterApp = async function (d) {
      await baseEnter(d);
      try { if (localStorage.getItem(consentKey) === 'yes') recordAccount(d); } catch (e) {}
      renderSavedAccounts();
    };

    // Wrap showAuth so the saved accounts list renders on every auth screen.
    const baseShowAuth = bridge.showAuth;
    bridge.showAuth = function (which) {
      if (typeof baseShowAuth === 'function') baseShowAuth(which);
      setTimeout(renderSavedAccounts, 0);
    };

    const boot = () => { hookForgot(); renderSavedAccounts(); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
  }

  window.VYBORA_AUTH_RECOVERY = { install, open: openRecovery, renderSavedAccounts };

  if (window.VYBORA_BRIDGE) install(window.VYBORA_BRIDGE);
  else document.addEventListener('DOMContentLoaded', () => { if (window.VYBORA_BRIDGE) install(window.VYBORA_BRIDGE); });
})();
