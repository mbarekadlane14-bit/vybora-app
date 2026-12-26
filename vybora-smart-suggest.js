/* VYBORA — Smart Suggestion Studio (Part 2)
 * Full-screen generation & iterative AI editing workspace.
 * Reuses the existing /api/ai endpoint and VYBORA_PUBLISH publishing pipeline.
 * Additive module: overrides only vyOpenSmart / AI post-page entry points. */
(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const UI = {
    ar: {
      title: 'اقتراح ذكي',
      subtitle: 'اكتب فكرتك، ثم اقرأ المنشور وعدّله بحرية قبل النشر',
      close: 'إغلاق',
      templates: 'قوالب جاهزة',
      ideaLabel: 'فكرة المنشور',
      ideaPlaceholder: 'اكتب فكرة المنشور الذي تريد توليده…',
      generate: 'توليد المنشور',
      regenerate: 'توليد نسخة جديدة',
      generating: 'جارٍ التوليد…',
      editorLabel: 'نص المنشور',
      editorPlaceholder: 'سيظهر المنشور هنا لتقرأه بالكامل وتعدّله مباشرة قبل النشر…',
      edit: 'تعديل',
      copy: 'نسخ',
      copied: 'تم نسخ النص',
      publish: 'نشر',
      publishing: 'جارٍ النشر…',
      toComposer: 'إضافة وسائط',
      instructionLabel: 'كيف تريد تعديل المنشور؟',
      instructionPlaceholder: 'اكتب تعليمات التعديل، مثل: اجعل المنشور أطول، أو اجعله أكثر احترافية…',
      revise: 'تعديل النص',
      revising: 'جارٍ تعديل النص…',
      privacy: 'الخصوصية',
      statusIdle: 'ابدأ بكتابة فكرة ثم اضغط توليد المنشور',
      statusGenerated: 'تم التوليد — يمكنك التعديل مباشرة',
      statusManual: 'تعديل يدوي — محفوظ للنشر',
      statusRevised: 'تم التعديل بالذكاء الاصطناعي',
      chars: 'حرف',
      words: 'كلمة',
      enterIdea: 'اكتب فكرة المنشور أولاً',
      enterInstruction: 'اكتب تعليمات التعديل أولاً',
      emptyEditor: 'لا يوجد نص بعد. ولّد منشوراً أو اكتب نصاً أولاً',
      noLogin: 'يرجى تسجيل الدخول أولاً',
      generateFail: 'تعذر توليد المنشور',
      reviseFail: 'تعذر تعديل النص — تم الحفاظ على النص الحالي',
      publishFail: 'فشل النشر',
      copyFail: 'تعذر نسخ النص',
      published: 'تم النشر بنجاح',
      revisedOk: 'تم تعديل النص',
      generatedOk: 'تم توليد المنشور',
      concurrentEdit: 'تغيّر النص يدوياً أثناء المعالجة؛ تم الحفاظ على تعديلك الأخير',
      chips: [
        'اجعل المنشور أطول.',
        'اجعله أكثر احترافية.',
        'اختصر النص.',
        'أضف تفاصيل جديدة.',
        'اجعل أسلوبه فلسفياً.',
        'اجعله أكثر تأثيراً.',
        'احذف الفقرة الأخيرة.',
        'أعد صياغة المقدمة.',
        'اجعله مناسباً للنشر على VYBORA.'
      ],
      templates: [
        'شارك إنجازاً صغيراً حققته اليوم وما تعلمته منه.',
        'اسأل أصدقاءك عن أفضل نصيحة غيرت حياتهم.',
        'اكتب عن هدف تعمل على تحقيقه هذا الأسبوع.',
        'شارك تجربة أو مكاناً تنصح الآخرين باكتشافه.'
      ],
      privacyLabels: { public: 'عام', friends: 'الأصدقاء فقط', private: 'أنا فقط' }
    },
    en: {
      title: 'Smart suggestion',
      subtitle: 'Share an idea, then read and freely edit your post before publishing',
      close: 'Close',
      templates: 'Ready-made ideas',
      ideaLabel: 'Post idea',
      ideaPlaceholder: 'Describe what you want to write about…',
      generate: 'Generate post',
      regenerate: 'Generate a new version',
      generating: 'Generating…',
      editorLabel: 'Post text',
      editorPlaceholder: 'Your generated post will appear here so you can read and edit it directly…',
      edit: 'Edit',
      copy: 'Copy',
      copied: 'Copied to clipboard',
      publish: 'Publish',
      publishing: 'Publishing…',
      toComposer: 'Add media',
      instructionLabel: 'How would you like to edit the post?',
      instructionPlaceholder: 'e.g. Make the post longer, or make it more professional…',
      revise: 'Edit text',
      revising: 'Editing text…',
      privacy: 'Privacy',
      statusIdle: 'Enter an idea and generate a post to begin',
      statusGenerated: 'Generated — edit freely',
      statusManual: 'Manually edited — ready to publish',
      statusRevised: 'Revised with AI',
      chars: 'characters',
      words: 'words',
      enterIdea: 'Enter a post idea first',
      enterInstruction: 'Enter an editing instruction first',
      emptyEditor: 'No text yet. Generate a post or write one first',
      noLogin: 'Please sign in first',
      generateFail: 'Could not generate the post',
      reviseFail: 'Could not revise the text — your current text was preserved',
      publishFail: 'Publish failed',
      copyFail: 'Could not copy the text',
      published: 'Published successfully',
      revisedOk: 'Text revised',
      generatedOk: 'Post generated',
      concurrentEdit: 'The text was edited manually during processing; your latest edit was preserved',
      chips: [
        'Make the post longer.',
        'Make it more professional.',
        'Shorten the text.',
        'Add more details.',
        'Give it a philosophical tone.',
        'Make it more impactful.',
        'Delete the last paragraph.',
        'Rewrite the introduction.',
        'Make it suitable for VYBORA.'
      ],
      templates: [
        'Share a small win from today and what you learned.',
        'Ask your friends for the best advice they ever received.',
        'Write about a goal you are working toward this week.',
        'Share an experience or place you recommend exploring.'
      ],
      privacyLabels: { public: 'Public', friends: 'Friends only', private: 'Only me' }
    },
    fr: {
      title: 'Suggestion intelligente',
      subtitle: 'Partagez une idée, puis lisez et modifiez librement votre publication',
      close: 'Fermer',
      templates: 'Idées prêtes',
      ideaLabel: 'Idée de publication',
      ideaPlaceholder: 'Décrivez ce que vous souhaitez publier…',
      generate: 'Générer la publication',
      regenerate: 'Générer une nouvelle version',
      generating: 'Rédaction…',
      editorLabel: 'Texte de la publication',
      editorPlaceholder: 'La publication générée apparaîtra ici pour être lue et modifiée…',
      edit: 'Modifier',
      copy: 'Copier',
      copied: 'Texte copié',
      publish: 'Publier',
      publishing: 'Publication…',
      toComposer: 'Ajouter un média',
      instructionLabel: 'Comment souhaitez-vous modifier la publication ?',
      instructionPlaceholder: 'Ex. : Allongez le texte, ou rendez-le plus professionnel…',
      revise: 'Modifier le texte',
      revising: 'Modification…',
      privacy: 'Confidentialité',
      statusIdle: 'Saisissez une idée pour commencer',
      statusGenerated: 'Généré — modifiable librement',
      statusManual: 'Modifié manuellement — prêt à publier',
      statusRevised: 'Modifié par l’IA',
      chars: 'caractères',
      words: 'mots',
      enterIdea: 'Saisissez d’abord une idée',
      enterInstruction: 'Saisissez d’abord une instruction',
      emptyEditor: 'Aucun texte pour le moment',
      noLogin: 'Veuillez vous connecter',
      generateFail: 'Impossible de générer la publication',
      reviseFail: 'Impossible de modifier le texte — le texte actuel a été conservé',
      publishFail: 'Échec de la publication',
      copyFail: 'Impossible de copier le texte',
      published: 'Publié avec succès',
      revisedOk: 'Texte modifié',
      generatedOk: 'Publication générée',
      concurrentEdit: 'Le texte a été modifié manuellement pendant le traitement ; votre dernière modification a été conservée',
      chips: [
        'Rendez la publication plus longue.',
        'Rendez-la plus professionnelle.',
        'Raccourcissez le texte.',
        'Ajoutez de nouveaux détails.',
        'Donnez-lui un ton philosophique.',
        'Rendez-la plus percutante.',
        'Supprimez le dernier paragraphe.',
        'Réécrivez l’introduction.',
        'Adaptez-la à VYBORA.'
      ],
      templates: [
        'Partagez une petite réussite d’aujourd’hui et ce que vous avez appris.',
        'Demandez à vos amis le meilleur conseil qu’ils aient reçu.',
        'Parlez d’un objectif sur lequel vous travaillez cette semaine.',
        'Partagez un lieu ou une expérience à découvrir.'
      ],
      privacyLabels: { public: 'Public', friends: 'Amis uniquement', private: 'Moi uniquement' }
    },
    tr: {
      title: 'Akıllı öneri',
      subtitle: 'Bir fikir yazın, gönderiyi okuyun ve yayınlamadan önce özgürce düzenleyin',
      close: 'Kapat',
      templates: 'Hazır fikirler',
      ideaLabel: 'Gönderi fikri',
      ideaPlaceholder: 'Yazmak istediğiniz konuyu anlatın…',
      generate: 'Gönderi oluştur',
      regenerate: 'Yeni sürüm oluştur',
      generating: 'Yazılıyor…',
      editorLabel: 'Gönderi metni',
      editorPlaceholder: 'Oluşturulan gönderi burada görünecek; okuyup doğrudan düzenleyebilirsiniz…',
      edit: 'Düzenle',
      copy: 'Kopyala',
      copied: 'Metin kopyalandı',
      publish: 'Paylaş',
      publishing: 'Paylaşılıyor…',
      toComposer: 'Medya ekle',
      instructionLabel: 'Gönderiyi nasıl düzenlemek istersiniz?',
      instructionPlaceholder: 'Örn. Gönderiyi uzat veya daha profesyonel hale getir…',
      revise: 'Metni düzenle',
      revising: 'Metin düzenleniyor…',
      privacy: 'Gizlilik',
      statusIdle: 'Başlamak için bir fikir yazın',
      statusGenerated: 'Oluşturuldu — serbestçe düzenleyebilirsiniz',
      statusManual: 'Elle düzenlendi — yayına hazır',
      statusRevised: 'YZ ile düzenlendi',
      chars: 'karakter',
      words: 'kelime',
      enterIdea: 'Önce bir gönderi fikri yazın',
      enterInstruction: 'Önce bir düzenleme talimatı yazın',
      emptyEditor: 'Henüz metin yok',
      noLogin: 'Lütfen önce giriş yapın',
      generateFail: 'Gönderi oluşturulamadı',
      reviseFail: 'Metin düzenlenemedi — mevcut metin korundu',
      publishFail: 'Paylaşım başarısız',
      copyFail: 'Metin kopyalanamadı',
      published: 'Başarıyla paylaşıldı',
      revisedOk: 'Metin düzenlendi',
      generatedOk: 'Gönderi oluşturuldu',
      concurrentEdit: 'İşlem sırasında metin elle düzenlendi; son değişikliğiniz korundu',
      chips: [
        'Gönderiyi uzat.',
        'Daha profesyonel hale getir.',
        'Metni kısalt.',
        'Yeni detaylar ekle.',
        'Felsefi bir üslup ver.',
        'Daha etkileyici hale getir.',
        'Son paragrafı sil.',
        'Girişi yeniden yaz.',
        'VYBORA için uygun hale getir.'
      ],
      templates: [
        'Bugün elde ettiğin küçük bir başarıyı ve öğrendiğini paylaş.',
        'Arkadaşlarına aldıkları en iyi tavsiyeyi sor.',
        'Bu hafta üzerinde çalıştığın bir hedeften bahset.',
        'Keşfedilmesini önerdiğin bir yer veya deneyim paylaş.'
      ],
      privacyLabels: { public: 'Herkese açık', friends: 'Yalnızca arkadaşlar', private: 'Sadece ben' }
    }
  };

  let BR = null;
  let overlay = null;
  let busy = false;
  let revisionCount = 0;
  let status = 'idle';
  let session = { prompt: '', text: '', instruction: '', privacy: 'public' };

  const curLang = () => {
    try {
      const l = (BR && BR.state && BR.state.lang) || (window.state && window.state.lang) ||
        (document.documentElement.lang || 'en');
      const b = String(l).toLowerCase().split(/[-_]/)[0];
      return ['ar', 'en', 'fr', 'tr'].includes(b) ? b : 'en';
    } catch { return 'en'; }
  };
  const T = (k) => (UI[curLang()] && UI[curLang()][k]) || UI.en[k] || k;
  const isAr = () => curLang() === 'ar';

  const toast = (m) => {
    try {
      if (BR && typeof BR.toast === 'function') return BR.toast(m);
      if (typeof window.toast === 'function') return window.toast(m);
    } catch { /* ignore */ }
    console.log(m);
  };

  const getState = () => (BR && BR.state) || window.state || {};
  const callApi = (path, opts) => {
    if (BR && typeof BR.api === 'function') return BR.api(path, opts);
    return fetch(path, opts).then(async (r) => {
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || d.message || ('HTTP ' + r.status));
      return d;
    });
  };

  /* Client-side mirror of the server sanitizer (defense in depth). */
  const INTRO_AR = /^(?:إليك(?:كم)?|تفضل(?:وا)?|بالطبع|بالتأكيد|بكل\s+سرور|يسعدني|هذه\s+هي|هذا\s+هو|النسخة\s+المعدلة|الصيغة\s+الجديدة|الصيغة\s+المعدلة|المنشور\s+المعدّل|النص\s+المعدّل|المنشور\s+المقترح|مسودة\s+منشور|تم\s+تعديل\s+المنشور|تم\s+تعديل\s+النص|بعد\s+التعديل)(?=[\s،:：.]|$)/;
  const INTRO_LATIN = /^(?:here(?:'s|\s+is|\s+i'?s)?|sure|of\s+course|certainly|absolutely|this\s+is|the\s+revised|the\s+updated|revised\s+version|updated\s+version|voici|bien\s+sûr|işte|tabii|elbette)\b/i;
  const INLINE_INTRO = /^\s*(?:إليك(?:كم)?|بالطبع|بالتأكيد|مسودة|منشور\s+مقترح|النسخة\s+المعدلة|here(?:'s|\s+is)|sure|of\s+course|voici|işte|tabii)[^:\n]{0,120}[:：]\s*/i;
  const LABEL_PREFIX = /^\s*(?:المنشور|النص|النسخة|الصيغة|المسودة|post|publication|caption|text|revised\s+post|updated\s+post|gönderi|metin)\s*[:：\-–]\s*/i;

  function sanitizeClient(raw) {
    let s = String(raw || '').trim();
    if (!s) return '';
    if (/^```/.test(s)) s = s.replace(/^```[a-zA-Z0-9_-]*\s*\n?/, '').replace(/\n?```\s*$/, '').trim();
    if (/^["“«'].*["”»']$/s.test(s) && s.length > 2) s = s.slice(1, -1).trim();
    let lines = s.split(/\r?\n/);
    for (let i = 0; i < 3 && lines.length > 1; i++) {
      const first = lines[0].trim();
      if (!first || INTRO_AR.test(first) || INTRO_LATIN.test(first) || LABEL_PREFIX.test(first)) lines.shift();
      else break;
    }
    s = lines.join('\n').trim().replace(INLINE_INTRO, '').replace(LABEL_PREFIX, '').trim();
    return s;
  }

  function injectStyles() {
    if ($('vySmartStudioCSS')) return;
    const st = document.createElement('style');
    st.id = 'vySmartStudioCSS';
    st.textContent = `
    #vySmartStudio{position:fixed;inset:0;z-index:400;background:var(--bg);color:var(--text);display:flex;flex-direction:column;font-family:inherit}
    #vySmartStudio *{box-sizing:border-box}
    #vySmartStudio[hidden]{display:none!important}
    #vySmartStudio .vyss-head{display:flex;align-items:center;gap:12px;padding:14px clamp(14px,3vw,32px);background:var(--surface);border-bottom:1px solid var(--line);box-shadow:var(--shadow);flex:0 0 auto}
    #vySmartStudio .vyss-head h2{margin:0;font-size:clamp(18px,2vw,22px);font-weight:900;display:flex;align-items:center;gap:9px}
    #vySmartStudio .vyss-sub{font-size:12px;color:var(--muted);margin-top:3px;line-height:1.5}
    #vySmartStudio .vyss-head-main{min-width:0;flex:1}
    #vySmartStudio .vyss-close{width:42px;height:42px;border-radius:13px;background:var(--surface2);color:var(--text);font-size:22px;display:grid;place-items:center;flex:0 0 auto}
    #vySmartStudio .vyss-scroll{flex:1 1 auto;overflow-y:auto;-webkit-overflow-scrolling:touch;touch-action:pan-y;padding:clamp(14px,3vw,30px)}
    #vySmartStudio .vyss-wrap{max-width:920px;margin:0 auto;display:flex;flex-direction:column;gap:18px;padding-bottom:36px}
    #vySmartStudio .vyss-card{background:var(--surface);border:1px solid var(--line);border-radius:20px;padding:clamp(16px,2.4vw,26px);box-shadow:var(--shadow)}
    #vySmartStudio .vyss-card-title{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:12px}
    #vySmartStudio .vyss-card-title h3{margin:0;font-size:16px;font-weight:800}
    #vySmartStudio .vyss-chips{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0 14px}
    #vySmartStudio .vyss-chip{padding:7px 12px;border-radius:999px;background:var(--surface2);color:var(--text);border:1px solid var(--line);font-size:12.5px;text-align:start;transition:.15s;line-height:1.5}
    #vySmartStudio .vyss-chip:hover{border-color:var(--accent);color:var(--accent)}
    #vySmartStudio textarea{width:100%;background:var(--surface2);color:var(--text);border:1px solid var(--line);border-radius:16px;padding:14px 16px;outline:0;font:inherit;transition:border-color .15s,box-shadow .15s}
    #vySmartStudio textarea:focus{border-color:var(--accent);box-shadow:0 0 0 3px rgba(var(--accent-rgb),.14)}
    #vySmartStudio #vyssPrompt{min-height:88px;resize:vertical;font-size:15px;line-height:1.7}
    #vySmartStudio #vyssEditor{min-height:clamp(300px,46vh,620px);resize:vertical;font-size:clamp(16px,1.25vw,19px);line-height:2;padding:clamp(18px,2.4vw,28px);overflow-y:auto;white-space:pre-wrap;overflow-wrap:break-word;tab-size:4}
    #vySmartStudio #vyssInstruction{min-height:66px;resize:vertical;font-size:15px;line-height:1.6}
    #vySmartStudio .vyss-row{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-top:14px}
    #vySmartStudio .vyss-row .btn{min-height:44px;padding:11px 18px;border-radius:13px;font-weight:800;font-size:14px}
    #vySmartStudio .vyss-spacer{flex:1 1 auto}
    #vySmartStudio .vyss-meta{display:flex;gap:10px;flex-wrap:wrap;align-items:center;font-size:12px;color:var(--muted)}
    #vySmartStudio .vyss-status{display:inline-flex;align-items:center;gap:6px;padding:5px 11px;border-radius:999px;background:rgba(var(--accent-rgb),.11);color:var(--accent);font-weight:700;font-size:12px}
    #vySmartStudio .vyss-error{display:none;padding:10px 14px;border-radius:12px;background:rgba(220,70,96,.12);color:var(--danger);font-size:13px;font-weight:700;margin-top:10px}
    #vySmartStudio .vyss-error.show{display:block}
    #vySmartStudio .vyss-loading{display:none;align-items:center;gap:9px;font-size:13px;color:var(--accent);font-weight:700;margin-top:10px}
    #vySmartStudio .vyss-loading.show{display:flex}
    #vySmartStudio .vyss-dot{width:8px;height:8px;border-radius:50%;background:var(--accent);animation:vyssPulse .8s infinite alternate}
    @keyframes vyssPulse{to{opacity:.25;transform:scale(.7)}}
    #vySmartStudio .vyss-privacy{padding:10px 13px;border:1px solid var(--line);border-radius:12px;background:var(--surface2);color:var(--text);font-size:13px;outline:0}
    #vySmartStudio button:disabled{opacity:.6;cursor:not-allowed;transform:none}
    @media(max-width:700px){
      #vySmartStudio .vyss-head{padding:10px 12px}
      #vySmartStudio .vyss-scroll{padding:12px}
      #vySmartStudio .vyss-card{padding:14px;border-radius:16px}
      #vySmartStudio #vyssEditor{min-height:44vh;font-size:16px;line-height:1.9;padding:15px}
      #vySmartStudio .vyss-row .btn{flex:1 1 calc(50% - 10px);text-align:center}
      #vySmartStudio .vyss-spacer{display:none}
    }
    `;
    (document.head || document.documentElement).appendChild(st);
  }

  function build() {
    injectStyles();
    const u = UI[curLang()] || UI.en;
    overlay = document.createElement('div');
    overlay.id = 'vySmartStudio';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.dir = isAr() ? 'rtl' : 'ltr';
    overlay.innerHTML = `
      <div class="vyss-head">
        <div class="vyss-head-main">
          <h2 id="vyssTitle">✨ ${esc(u.title)}</h2>
          <div class="vyss-sub" id="vyssSub">${esc(u.subtitle)}</div>
        </div>
        <button type="button" class="vyss-close" id="vyssClose" aria-label="${esc(u.close)}" title="${esc(u.close)}">×</button>
      </div>
      <div class="vyss-scroll">
        <div class="vyss-wrap">
          <section class="vyss-card" aria-label="${esc(u.ideaLabel)}">
            <div class="vyss-card-title"><h3 id="vyssIdeaHeading">${esc(u.ideaLabel)}</h3><button type="button" class="vyss-chip" id="vyssTemplatesToggle">${esc(u.templates)} ▾</button></div>
            <div class="vyss-chips hidden" id="vyssTemplates"></div>
            <textarea id="vyssPrompt" dir="${isAr() ? 'rtl' : 'ltr'}" lang="${esc(curLang())}" placeholder="${esc(u.ideaPlaceholder)}"></textarea>
            <div class="vyss-row">
              <button type="button" class="btn" id="vyssGenerate">✦ ${esc(u.generate)}</button>
            </div>
            <div class="vyss-loading" id="vyssGenLoading"><span class="vyss-dot"></span><span>${esc(u.generating)}</span></div>
            <div class="vyss-error" id="vyssGenError" role="alert"></div>
          </section>

          <section class="vyss-card" aria-label="${esc(u.editorLabel)}">
            <div class="vyss-card-title">
              <h3 id="vyssEditorHeading">${esc(u.editorLabel)}</h3>
              <div class="vyss-meta"><span class="vyss-status" id="vyssStatus">${esc(u.statusIdle)}</span><span id="vyssCount"></span></div>
            </div>
            <textarea id="vyssEditor" dir="${isAr() ? 'rtl' : 'ltr'}" lang="${esc(curLang())}" placeholder="${esc(u.editorPlaceholder)}" spellcheck="true"></textarea>
            <div class="vyss-row">
              <button type="button" class="btn secondary" id="vyssEdit">✎ ${esc(u.edit)}</button>
              <button type="button" class="btn secondary" id="vyssCopy">⧉ ${esc(u.copy)}</button>
              <button type="button" class="btn ghost" id="vyssToComposer">🖼 ${esc(u.toComposer)}</button>
              <span class="vyss-spacer"></span>
              <select class="vyss-privacy" id="vyssPrivacy" aria-label="${esc(u.privacy)}"></select>
              <button type="button" class="btn" id="vyssPublish">📤 ${esc(u.publish)}</button>
            </div>
            <div class="vyss-error" id="vyssPublishError" role="alert"></div>
          </section>

          <section class="vyss-card" aria-label="${esc(u.instructionLabel)}">
            <div class="vyss-card-title"><h3 id="vyssInstructionHeading">✎ ${esc(u.instructionLabel)}</h3></div>
            <div class="vyss-chips" id="vyssChips"></div>
            <textarea id="vyssInstruction" dir="${isAr() ? 'rtl' : 'ltr'}" lang="${esc(curLang())}" placeholder="${esc(u.instructionPlaceholder)}"></textarea>
            <div class="vyss-row">
              <button type="button" class="btn" id="vyssRevise">✨ ${esc(u.revise)}</button>
            </div>
            <div class="vyss-loading" id="vyssRevLoading"><span class="vyss-dot"></span><span>${esc(u.revising)}</span></div>
            <div class="vyss-error" id="vyssRevError" role="alert"></div>
          </section>
        </div>
      </div>`;
    document.body.appendChild(overlay);

    const el = (id) => $(id);
    el('vyssClose').onclick = close;
    el('vyssTemplatesToggle').onclick = () => el('vyssTemplates').classList.toggle('hidden');
    el('vyssGenerate').onclick = generate;
    el('vyssEdit').onclick = () => {
      const ed = el('vyssEditor');
      ed.focus();
      ed.setSelectionRange(ed.value.length, ed.value.length);
      ed.scrollTop = ed.scrollHeight;
    };
    el('vyssCopy').onclick = copy;
    el('vyssToComposer').onclick = toComposer;
    el('vyssPublish').onclick = publish;
    el('vyssRevise').onclick = revise;
    el('vyssEditor').addEventListener('input', () => {
      session.text = el('vyssEditor').value;
      if (status !== 'manual') status = 'manual';
      syncUI();
    });
    el('vyssPrompt').addEventListener('input', () => { session.prompt = el('vyssPrompt').value; });
    el('vyssInstruction').addEventListener('input', () => { session.instruction = el('vyssInstruction').value; });
    el('vyssPrivacy').addEventListener('change', () => { session.privacy = el('vyssPrivacy').value; });
    el('vyssPrompt').addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); generate(); } });
    el('vyssInstruction').addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); revise(); } });
    document.addEventListener('keydown', onKey);
  }

  function onKey(e) {
    if (e.key === 'Escape' && overlay && !overlay.hidden) close();
  }

  function applyTranslations() {
    if (!overlay) return;
    const u = UI[curLang()] || UI.en;
    const el = (id) => $(id);
    overlay.dir = isAr() ? 'rtl' : 'ltr';
    el('vyssTitle').textContent = '✨ ' + u.title;
    el('vyssSub').textContent = u.subtitle;
    el('vyssIdeaHeading').textContent = u.ideaLabel;
    el('vyssEditorHeading').textContent = u.editorLabel;
    el('vyssInstructionHeading').textContent = '✎ ' + u.instructionLabel;
    el('vyssClose').setAttribute('aria-label', u.close);
    el('vyssClose').title = u.close;
    el('vyssTemplatesToggle').textContent = u.templates + ' ▾';
    el('vyssPrompt').placeholder = u.ideaPlaceholder;
    el('vyssPrompt').dir = el('vyssEditor').dir = el('vyssInstruction').dir = isAr() ? 'rtl' : 'ltr';
    el('vyssPrompt').lang = el('vyssEditor').lang = el('vyssInstruction').lang = curLang();
    el('vyssEditor').placeholder = u.editorPlaceholder;
    el('vyssInstruction').placeholder = u.instructionPlaceholder;
    el('vyssGenerate').textContent = '✦ ' + (session.text.trim() ? u.regenerate : u.generate);
    el('vyssEdit').textContent = '✎ ' + u.edit;
    el('vyssCopy').textContent = '⧉ ' + u.copy;
    el('vyssToComposer').textContent = '🖼 ' + u.toComposer;
    el('vyssPublish').textContent = '📤 ' + u.publish;
    el('vyssRevise').textContent = '✨ ' + u.revise;
    el('vyssGenLoading').lastElementChild.textContent = u.generating;
    el('vyssRevLoading').lastElementChild.textContent = u.revising;

    el('vyssChips').innerHTML = u.chips.map((c) => `<button type="button" class="vyss-chip" data-instruction="${esc(c)}">${esc(c)}</button>`).join('');
    el('vyssChips').querySelectorAll('[data-instruction]').forEach((b) => {
      b.onclick = () => { el('vyssInstruction').value = b.dataset.instruction; session.instruction = b.dataset.instruction; el('vyssInstruction').focus(); };
    });
    el('vyssTemplates').innerHTML = u.templates.map((t) => `<button type="button" class="vyss-chip" data-template="${esc(t)}">${esc(t)}</button>`).join('');
    el('vyssTemplates').querySelectorAll('[data-template]').forEach((b) => {
      b.onclick = () => { el('vyssPrompt').value = b.dataset.template; session.prompt = b.dataset.template; el('vyssTemplates').classList.add('hidden'); el('vyssPrompt').focus(); };
    });
    const prev = el('vyssPrivacy').value || session.privacy || 'public';
    el('vyssPrivacy').innerHTML = Object.entries(u.privacyLabels).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('');
    el('vyssPrivacy').value = prev;
    hideErrors();
    syncUI();
  }

  function hideErrors() {
    if (!overlay) return;
    ['vyssGenError', 'vyssRevError', 'vyssPublishError'].forEach(id => { const e = $(id); if (e) { e.textContent = ''; e.classList.remove('show'); } });
  }
  function showError(id, text) {
    const e = $(id);
    if (e) { e.textContent = String(text || ''); e.classList.add('show'); }
  }

  function syncUI() {
    if (!overlay) return;
    const u = UI[curLang()] || UI.en;
    const text = $('vyssEditor').value;
    const chars = text.length;
    const words = text.trim() ? text.trim().split(/\s+/).length : 0;
    $('vyssCount').textContent = `${chars} ${u.chars} · ${words} ${u.words}`;
    $('vyssGenerate').textContent = '✦ ' + (text.trim() ? u.regenerate : u.generate);
    let statusText = u.statusIdle;
    if (status === 'generated') statusText = u.statusGenerated;
    else if (status === 'manual') statusText = u.statusManual;
    else if (status === 'revised') statusText = u.statusRevised + (revisionCount > 1 ? ` (${revisionCount})` : '');
    $('vyssStatus').textContent = statusText;
    const hasText = !!text.trim();
    $('vyssPublish').disabled = busy || !hasText;
    $('vyssCopy').disabled = !hasText;
    $('vyssToComposer').disabled = !hasText;
    $('vyssRevise').disabled = busy || !hasText;
    $('vyssGenerate').disabled = busy;
  }

  async function requestAi(payload) {
    const r = await fetch('/api/ai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok || d.error) throw new Error(d.error || d.message || ('AI HTTP ' + r.status));
    const reply = d.reply || d.output || d.message;
    if (!reply || typeof reply !== 'string') throw new Error((UI[curLang()] || UI.en).aiError || 'Empty AI reply');
    return sanitizeClient(reply);
  }

  function setBusy(isBusy) {
    busy = isBusy;
    const u = UI[curLang()] || UI.en;
    ['vyssGenerate', 'vyssRevise', 'vyssPublish', 'vyssCopy', 'vyssToComposer'].forEach(id => { const b = $(id); if (b) b.disabled = isBusy; });
    $('vyssGenerate').textContent = '✦ ' + (isBusy ? u.generating : (session.text.trim() ? u.regenerate : u.generate));
    $('vyssRevise').textContent = '✨ ' + (isBusy ? u.revising : u.revise);
    $('vyssPublish').textContent = '📤 ' + (isBusy ? u.publishing : u.publish);
    $('vyssGenLoading').classList.toggle('show', isBusy && $('vyssGenLoading').dataset.kind === 'gen');
    $('vyssRevLoading').classList.toggle('show', isBusy && $('vyssRevLoading').dataset.kind === 'rev');
  }

  async function generate() {
    if (busy) return;
    const u = UI[curLang()] || UI.en;
    const prompt = $('vyssPrompt').value.trim();
    hideErrors();
    if (!prompt) { toast(u.enterIdea); $('vyssPrompt').focus(); return; }
    $('vyssGenLoading').dataset.kind = 'gen';
    setBusy(true);
    try {
      // Existing text is never cleared until the new generation succeeds.
      const clean = await requestAi({ mode: 'post', message: prompt, language: curLang() });
      if (!clean) throw new Error(u.generateFail);
      $('vyssEditor').value = clean;
      session.text = clean;
      session.prompt = $('vyssPrompt').value;
      status = 'generated';
      revisionCount = 0;
      $('vyssGenLoading').dataset.kind = '';
      setBusy(false);
      syncUI();
      toast(u.generatedOk);
      const ed = $('vyssEditor');
      ed.focus();
      ed.scrollTop = 0;
    } catch (e) {
      $('vyssGenLoading').dataset.kind = '';
      setBusy(false);
      showError('vyssGenError', (e && e.message) || u.generateFail);
      toast((e && e.message) ? `${u.generateFail}: ${e.message}` : u.generateFail);
      syncUI();
    }
  }

  async function revise() {
    if (busy) return;
    const u = UI[curLang()] || UI.en;
    const currentText = $('vyssEditor').value; // ALWAYS the latest text, including manual edits
    const instruction = $('vyssInstruction').value.trim();
    hideErrors();
    if (!currentText.trim()) { toast(u.emptyEditor); $('vyssEditor').focus(); return; }
    if (!instruction) { toast(u.enterInstruction); $('vyssInstruction').focus(); return; }
    $('vyssRevLoading').dataset.kind = 'rev';
    setBusy(true);
    try {
      const clean = await requestAi({
        mode: 'edit-post',
        message: instruction,
        instruction: instruction,
        currentPost: currentText,
        language: curLang()
      });
      if (!clean) throw new Error(u.reviseFail);
      // Guard against manual edits made while the request was in flight.
      if ($('vyssEditor').value === currentText) {
        $('vyssEditor').value = clean;
        session.text = clean;
        status = 'revised';
        revisionCount += 1;
        $('vyssInstruction').value = '';
        session.instruction = '';
        toast(u.revisedOk);
        const ed = $('vyssEditor');
        ed.focus();
        ed.scrollTop = 0;
      } else {
        toast(u.concurrentEdit);
      }
      $('vyssRevLoading').dataset.kind = '';
      setBusy(false);
      syncUI();
    } catch (e) {
      // On any failure the existing editor content is preserved verbatim.
      $('vyssRevLoading').dataset.kind = '';
      setBusy(false);
      showError('vyssRevError', (e && e.message) || u.reviseFail);
      toast((e && e.message) ? `${u.reviseFail}: ${e.message}` : u.reviseFail);
      syncUI();
    }
  }

  async function copy() {
    const val = $('vyssEditor').value;
    const u = UI[curLang()] || UI.en;
    if (!val.trim()) return toast(u.emptyEditor);
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) await navigator.clipboard.writeText(val);
      else throw new Error('clipboard unavailable');
      toast(u.copied);
    } catch {
      try {
        const ed = $('vyssEditor');
        ed.focus(); ed.select();
        const ok = document.execCommand('copy');
        ed.setSelectionRange(ed.value.length, ed.value.length);
        if (!ok) throw new Error('copy failed');
        toast(u.copied);
      } catch { toast(u.copyFail); }
    }
  }

  function toComposer() {
    const text = $('vyssEditor').value.trim();
    if (!text) return toast((UI[curLang()] || UI.en).emptyEditor);
    const privacy = $('vyssPrivacy').value || 'public';
    const opener = (typeof window.vyOpenComposer === 'function' && window.vyOpenComposer) ||
      (BR && BR.vyOpenComposer) || null;
    if (!opener) return toast((UI[curLang()] || UI.en).publishFail);
    close();
    opener({ content: text, privacy });
  }

  async function publish() {
    if (busy) return;
    const u = UI[curLang()] || UI.en;
    const text = $('vyssEditor').value.trim(); // exact approved text, no regeneration
    hideErrors();
    if (!text) return toast(u.emptyEditor);
    const st = getState();
    const user = st && st.user;
    if (!user || !user.id) return toast(u.noLogin);

    const V = window.VYBORA_PUBLISH;
    setBusy(true);
    try {
      if (V && typeof V.setProgress === 'function') V.setProgress(10, (V.msg && V.msg('publishing')) || u.publishing);
      const payload = { content: text, privacy: $('vyssPrivacy').value || 'public' };
      try { if (window.VYBORA_STAGE && typeof window.VYBORA_STAGE.tagComposerPayload === 'function') window.VYBORA_STAGE.tagComposerPayload(payload, false); } catch { /* stage tagging is optional */ }
      if (V && typeof V.createPost === 'function') {
        await V.createPost(payload);
      } else {
        await callApi('/rest/v1/posts', {
          method: 'POST',
          headers: { Prefer: 'return=representation' },
          body: JSON.stringify(payload)
        });
      }
      if (V && typeof V.hideProgress === 'function') V.hideProgress();
      const successId = 'vyss-' + Date.now();
      try { if (V && typeof V.showPublishSuccess === 'function') V.showPublishSuccess(successId); } catch { /* best effort */ }
      try { if (typeof window.vyShowPublishBanner === 'function') window.vyShowPublishBanner(u.published); } catch { /* best effort */ }
      toast(u.published);
      close(true);
      try { if (typeof window.vyInvalidateCache === 'function') window.vyInvalidateCache(); } catch { /* best effort */ }
      try {
        const loader = (BR && BR.loadFeed) || window.loadFeed;
        if (typeof loader === 'function') await loader();
      } catch { /* best effort */ }
      try {
        if (st.page === 'profile') {
          const my = (BR && BR.loadMyPosts) || window.loadMyPosts;
          if (typeof my === 'function') await my();
        } else if (st.page === 'stageView' && window.VYBORA_STAGE && typeof window.VYBORA_STAGE.refresh === 'function') {
          await window.VYBORA_STAGE.refresh();
        } else if (st.page && st.page !== 'home' && BR && typeof BR.navigate === 'function') {
          BR.navigate('home');
        }
      } catch { /* best effort */ }
    } catch (e) {
      if (V && typeof V.hideProgress === 'function') V.hideProgress();
      setBusy(false);
      showError('vyssPublishError', (e && e.message) || u.publishFail);
      toast(`${u.publishFail}: ${(e && e.message) || ''}`);
      syncUI();
    }
  }

  function open(opts = null) {
    if (!overlay) build();
    applyTranslations();
    if (opts && typeof opts.initialText === 'string' && opts.initialText) {
      const clean = sanitizeClient(opts.initialText);
      if (clean && !$('vyssEditor').value.trim()) {
        $('vyssEditor').value = clean;
        session.text = clean;
        status = 'generated';
      }
    }
    if (opts && typeof opts.prompt === 'string' && opts.prompt && !$('vyssPrompt').value.trim()) {
      $('vyssPrompt').value = opts.prompt;
      session.prompt = opts.prompt;
    }
    $('vyssPrompt').value = session.prompt || $('vyssPrompt').value;
    $('vyssEditor').value = session.text || $('vyssEditor').value;
    $('vyssInstruction').value = session.instruction || '';
    $('vyssPrivacy').value = session.privacy || 'public';
    overlay.hidden = false;
    document.body.style.overflow = 'hidden';
    syncUI();
    const focusTarget = $('vyssEditor').value.trim() ? $('vyssEditor') : $('vyssPrompt');
    setTimeout(() => { try { focusTarget.focus(); } catch { /* ignore */ } }, 60);
  }

  function close(clearSession = false) {
    if (!overlay) return;
    overlay.hidden = true;
    document.body.style.overflow = '';
    hideErrors();
    if (clearSession) {
      session = { prompt: '', text: '', instruction: '', privacy: 'public' };
      revisionCount = 0;
      status = 'idle';
      $('vyssPrompt').value = '';
      $('vyssEditor').value = '';
      $('vyssInstruction').value = '';
    }
  }

  function install(bridge) {
    if (bridge) BR = bridge;
    else if (!BR) BR = window.VYBORA_BRIDGE || null;
    // Override every known Smart Suggestion entry point.
    window.vyOpenSmart = () => open();
    try { if (window.VYBORA_BRIDGE) window.VYBORA_BRIDGE.vyOpenSmart = window.vyOpenSmart; } catch { /* ignore */ }
    try { if (BR) BR.vyOpenSmart = window.vyOpenSmart; } catch { /* ignore */ }
    const bindSuggest = () => { const b = $('suggestPost'); if (b) b.onclick = window.vyOpenSmart; };
    bindSuggest();
    setTimeout(bindSuggest, 300);
    setTimeout(bindSuggest, 1200);
  }

  window.VYBORA_SMART_SUGGEST = {
    install,
    open,
    close,
    sanitizeClient,
    isOpen: () => !!(overlay && !overlay.hidden)
  };

  // Auto-install when the bridge appears, so ai.js / v55-ux delegate correctly.
  if (window.VYBORA_BRIDGE) install(window.VYBORA_BRIDGE);
  else document.addEventListener('DOMContentLoaded', () => install(window.VYBORA_BRIDGE || null));
})();
