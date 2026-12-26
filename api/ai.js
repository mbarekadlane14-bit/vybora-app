/* VYBORA AI endpoint — chat, raw post generation, and iterative post editing.
   Single shared endpoint backed by GROQ_API_KEY. Post modes never return
   introductions, explanations, or commentary: only the publishable text. */
module.exports = async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    res.setHeader('Allow', 'POST, OPTIONS');
    return res.status(204).end();
  }
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  let body = req.body || {};
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch { body = {}; }
  }
  if (body && typeof body === 'object' && body.body && typeof body.body === 'object') body = body.body;

  const { message, language, image, file, mode } = body || {};
  const reqMode = String(mode || '').trim().toLowerCase();
  const isPostMode = reqMode === 'post' || reqMode === 'edit-post';
  const isEditMode = reqMode === 'edit-post';

  const baseLang = String(language || '').trim().toLowerCase().split(/[-_]/)[0];
  const lang = ['ar', 'en', 'fr', 'tr'].includes(baseLang) ? baseLang : 'en';

  // Accept either a data URL (data:image/...;base64,...) or a raw base64 string.
  let imageUrl = '';
  if (typeof image === 'string' && image.trim()) {
    const trimmed = image.trim();
    imageUrl = /^data:image\//i.test(trimmed) ? trimmed : 'data:image/jpeg;base64,' + trimmed.replace(/^data:[^,]*,/, '');
  }

  // Document / file attachment: { name, mime, data }. Text-like files are decoded
  // server-side so the model can genuinely analyse their contents.
  let docText = '';
  let docName = '';
  let docUnsupported = false;
  if (file && typeof file === 'object') {
    docName = String(file.name || 'document').slice(0, 160);
    const mime = String(file.mime || file.type || '');
    const raw = String(file.data || '');
    const b64 = raw.replace(/^data:[^,]*,/, '').replace(/\s+/g, '');
    const isText = /^text\//i.test(mime) ||
      /(json|csv|xml|javascript|x-yaml|markdown|plain)/i.test(mime) ||
      /\.(txt|md|markdown|csv|tsv|json|log|xml|ya?ml|html?|js|mjs|cjs|ts|tsx|jsx|css|scss|py|java|c|cpp|cs|go|rb|php|sql|sh|ini|cfg|env)$/i.test(docName);
    if (b64 && isText) {
      try { docText = Buffer.from(b64, 'base64').toString('utf8').slice(0, 12000); } catch { docText = ''; }
    } else if (b64) {
      docUnsupported = true;
    }
  }

  const q = String(message || '').trim() ||
    (imageUrl ? 'Describe this image.' : docText ? 'Analyze this document.' : 'Hello');

  const groqKey = (process.env.GROQ_API_KEY || '').trim();

  const MSG = {
    missingKey: {
      ar: 'يرجى إضافة GROQ_API_KEY في إعدادات Vercel.',
      en: 'Please add GROQ_API_KEY in Vercel environment settings.',
      fr: 'Veuillez ajouter GROQ_API_KEY dans les paramètres Vercel.',
      tr: 'Lütfen Vercel ortam ayarlarına GROQ_API_KEY ekleyin.'
    },
    connErr: {
      ar: 'خطأ في الاتصال: ', en: 'Connection error: ',
      fr: 'Erreur de connexion : ', tr: 'Bağlantı hatası: '
    },
    docUnsupported: {
      ar: 'تعذّر تحليل هذا النوع من الملفات. الأنواع المدعومة حالياً: الصور وملفات النص (txt، md، csv، json، xml، والكود).',
      en: 'This file type cannot be analyzed yet. Currently supported: images and text files (txt, md, csv, json, xml, code).',
      fr: 'Ce type de fichier ne peut pas encore être analysé. Pris en charge : images et fichiers texte (txt, md, csv, json, xml, code).',
      tr: 'Bu dosya türü henüz analiz edilemiyor. Desteklenenler: görseller ve metin dosyaları (txt, md, csv, json, xml, kod).'
    },
    emptyPost: {
      ar: 'لم يتمكن الذكاء الاصطناعي من إنتاج نص للمنشور. حاول مرة أخرى.',
      en: 'AI did not return publication text. Please try again.',
      fr: 'L’IA n’a pas renvoyé de texte de publication. Réessayez.',
      tr: 'YZ yayın metni döndürmedi. Lütfen tekrar deneyin.'
    }
  };

  // Post modes must surface failures as real HTTP errors so the client can
  // preserve the existing editor content instead of saving an error string as a post.
  // General chat keeps the historical 200 + { reply } contract.
  const fail = (status, text) => {
    if (isPostMode) return res.status(status).json({ error: text, reply: text });
    return res.status(200).json({ reply: text });
  };

  if (!groqKey) return fail(503, MSG.missingKey[lang] || MSG.missingKey.en);

  // A non-text document with no image cannot be analysed — be explicit (no fake success).
  if (docUnsupported && !imageUrl && !docText) {
    return fail(415, MSG.docUnsupported[lang] || MSG.docUnsupported.en);
  }

  const base = 'https://' + 'api' + '.' + 'groq' + '.' + 'com' + '/openai/v1';

  const VISION_CANDIDATES = [
    'meta-llama/llama-4-scout-17b-16e-instruct',
    'meta-llama/llama-4-maverick-17b-128e-instruct',
    'llama-3.2-90b-vision-preview',
    'llama-3.2-11b-vision-preview'
  ];

  /* ------------------------------------------------------------------ */
  /* Strict post-output sanitizer — enforces "publication text only"     */
  /* ------------------------------------------------------------------ */
  const INTRO_AR = /^(?:إليك(?:كم)?|تفضل(?:وا)?|بالطبع|بالتأكيد|بكل\s+سرور|يسعدني|أقدّم\s+لك|أضع\s+بين\s+يديك|هذه\s+هي|هذا\s+هو|النسخة\s+المعدلة|الصيغة\s+الجديدة|الصيغة\s+المعدلة|المنشور\s+المعدّل|النص\s+المعدّل|المنشور\s+المقترح|مسودة\s+منشور|تم\s+تعديل\s+المنشور|تم\s+تحديث\s+المنشور|تم\s+تعديل\s+النص|بعد\s+التعديل)(?=[\s،:：.]|$)/;
  const INTRO_LATIN = /^(?:here(?:'s|\s+is|\s+i'?s)?|sure|of\s+course|certainly|absolutely|i'?d\s+be\s+happy|i\s+can\s+help|this\s+is|the\s+revised|the\s+updated|revised\s+version|updated\s+version|voici|voilà|bien\s+sûr|certainement|la\s+version\s+modifiée|le\s+texte\s+modifié|işte|tabii|elbette|kesinlikle|revize\s+edilmiş|güncellenmiş)\b/i;
  const INTRO_LINE = (s) => INTRO_AR.test(s) || INTRO_LATIN.test(s);

  const INLINE_INTRO = /^\s*(?:إليك(?:كم)?|بالطبع|بالتأكيد|مسودة|منشور\s+مقترح|النسخة\s+المعدلة|here(?:'s|\s+is)|sure|of\s+course|voici|işte|tabii)[^:\n]{0,120}[:：]\s*/i;
  const LABEL_PREFIX = /^\s*(?:المنشور|النص|النسخة|الصيغة|المسودة|post|publication|caption|text|revised\s+post|updated\s+post|gönderi|metin)\s*[:：\-–]\s*/i;
  const TRAILING_META = /(?:هل\s+تريد|هل\s+ترغب|أخبرني\s+إذا|يمكنني\s+أيضاً|هل\s+تود|let\s+me\s+know\s+if|would\s+you\s+like\s+me|do\s+you\s+want\s+me|dites-moi\s+si|söylemek\s+istersen)/i;

  function sanitizePostText(raw) {
    let s = String(raw || '').trim();
    if (!s) return '';
    // Remove markdown code fences if the model wrapped the post.
    if (/^```/.test(s)) {
      s = s.replace(/^```[a-zA-Z0-9_-]*\s*\n?/, '').replace(/\n?```\s*$/, '').trim();
    }
    // Remove wrapping quotation marks around the whole post.
    if (/^["“«'].*["”»']$/s.test(s) && s.length > 2) s = s.slice(1, -1).trim();

    let lines = s.split(/\r?\n/);
    // Drop introductory/meta lines from the beginning only.
    for (let i = 0; i < 3 && lines.length > 1; i++) {
      const first = lines[0].trim();
      if (!first || INTRO_LINE(first) || LABEL_PREFIX.test(first)) lines.shift();
      else break;
    }
    s = lines.join('\n').trim();
    s = s.replace(INLINE_INTRO, '').replace(LABEL_PREFIX, '').trim();

    // Drop trailing AI commentary / follow-up offers (last 2 lines only).
    lines = s.split(/\r?\n/);
    for (let i = 0; i < 2 && lines.length > 1; i++) {
      const idx = lines.length - 1;
      if (!lines[idx].trim() || TRAILING_META.test(lines[idx])) lines.pop();
      else break;
    }
    return lines.join('\n').trim();
  }

  /* ------------------------------------------------------------------ */
  /* System prompts                                                     */
  /* ------------------------------------------------------------------ */
  let systemPrompt = 'You are VYBORA AI, the official AI assistant of the VYBORA social network. Reply intelligently, clearly, and politely in the exact same language the user writes in (Arabic, English, French, Turkish, etc.). ' +
    (imageUrl ? 'When an image is provided, analyze it: describe what you see, read any visible text, and explain the context. ' : '') +
    (docText ? 'When a document is provided, analyse its actual contents: summarize it, answer questions about it, and quote relevant lines when useful. ' : '') +
    'Never mention Groq, Meta, OpenAI, or Google.';

  if (isPostMode) {
    const commonRules =
      'OUTPUT RULES (ABSOLUTE): Return ONLY the final publication text, ready to be published as-is. ' +
      'Start directly with the first sentence of the post. ' +
      'Do NOT write any introduction, greeting, label, heading, explanation, commentary, note about what you changed, or closing remark. ' +
      'Do NOT put the post inside quotation marks or markdown code fences. ' +
      'NEVER begin with phrases such as "إليك منشوراً مقترحاً", "إليك منشوراً جذاباً", "إليك مسودة منشور", "إليك منشوراً باللغة العربية", "بالطبع، إليك", "تم تعديل المنشور", "إليك النسخة المعدلة", "هذه هي الصيغة الجديدة", "Here is", "Sure", "Of course", "Voici", "İşte". ' +
      'Preserve the user\'s exact language, topic, and intention. Keep natural paragraph breaks for long posts. ' +
      'Never mention Groq, Meta, OpenAI, or Google.';

    if (isEditMode) {
      systemPrompt =
        'You are a precise social-media post editor for the VYBORA network. ' +
        'You receive an existing publication text (which may include the user\'s own manual edits) and one editing instruction. ' +
        'Apply the instruction to that exact text and return the COMPLETE revised publication text. ' +
        'Preserve the original intention, voice, and all unaffected sentences and manual edits unless the instruction explicitly asks to change them. ' +
        'When the instruction says to shorten, lengthen, rephrase, delete a paragraph, or change the tone, do exactly that without inventing unrelated content. ' +
        commonRules;
    } else {
      systemPrompt =
        'You are a creative social-media copywriter for the VYBORA network. Write ONE complete, ready-to-publish social post based on the user request. ' +
        'Write in the exact same language as the user request. Keep it natural, engaging, and faithful to the idea. ' +
        commonRules;
    }
  }

  const currentPost = String(body.currentPost ?? body.postText ?? body.editorText ?? '').trim();
  const instruction = String(body.instruction ?? '').trim();

  if (isEditMode && !currentPost) {
    return fail(400, MSG.emptyPost[lang] || MSG.emptyPost.en);
  }

  try {
    const mRes = await fetch(base + '/models', {
      headers: { 'Authorization': 'Bearer ' + groqKey }
    });
    const mData = await mRes.json().catch(() => ({}));
    const list = (mData.data || [])
      .map(m => m.id)
      .filter(id => !id.includes('whisper') && !id.includes('guard') && !id.includes('orpheus') && !id.includes('tts') && !id.includes('compound'));

    const pickVision = () => VISION_CANDIDATES.find(v => list.includes(v)) || VISION_CANDIDATES[0];
    const pickText = () => list.find(id => id.includes('llama-3.3-70b') || id.includes('llama-3.1-8b') || id.includes('llama3') || id.includes('qwen') || id.includes('gemma')) || list[0] || 'llama-3.3-70b-versatile';

    const chosen = imageUrl ? pickVision() : pickText();

    let userMessage;
    if (isEditMode) {
      userMessage =
        'CURRENT PUBLICATION TEXT (includes the user\'s latest manual edits — treat this as the exact source text):\n' +
        '<<<POST_START>>>\n' + currentPost + '\n<<<POST_END>>>\n\n' +
        'EDITING INSTRUCTION:\n' + (instruction || q) + '\n\n' +
        'Rewrite the current publication text according to the instruction above. ' +
        'Return ONLY the complete revised publication text. No notes, no headings, no introduction, no explanation of changes.';
    } else {
      const parts = [];
      parts.push(q);
      if (docText) parts.push('--- Attached document "' + docName + '" ---\n' + docText + '\n--- End of document ---');
      userMessage = parts.join('\n\n');
    }

    const userContent = (!isPostMode && imageUrl)
      ? [{ type: 'text', text: userMessage }, { type: 'image_url', image_url: { url: imageUrl } }]
      : userMessage;

    const completionBody = {
      model: chosen,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userContent }
      ]
    };
    if (isPostMode) completionBody.temperature = 0.7;

    const r = await fetch(base + '/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': 'Bearer ' + groqKey,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(completionBody)
    });
    const data = await r.json().catch(() => ({}));

    // If the chosen vision model is unavailable, retry once with a text-only fallback.
    if (!r.ok && imageUrl) {
      const fallback = await fetch(base + '/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': 'Bearer ' + groqKey,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          model: pickText(),
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userMessage }
          ]
        })
      }).catch(() => null);
      if (fallback) {
        const fbData = await fallback.json().catch(() => ({}));
        const fbReply = fbData?.choices?.[0]?.message?.content;
        if (fbReply) {
          return res.status(200).json({ reply: isPostMode ? sanitizePostText(fbReply) : String(fbReply).trim() });
        }
      }
    }

    const rawReply = data?.choices?.[0]?.message?.content;
    if (!r.ok || !rawReply) {
      const errText = data?.error?.message || ('HTTP ' + r.status);
      // Never send an API error string as a publication text.
      return isPostMode
        ? res.status(502).json({ error: errText, reply: errText })
        : res.status(200).json({ reply: errText });
    }

    if (isPostMode) {
      const clean = sanitizePostText(rawReply);
      if (!clean) return fail(502, MSG.emptyPost[lang] || MSG.emptyPost.en);
      return res.status(200).json({ reply: clean });
    }

    return res.status(200).json({ reply: String(rawReply).trim() });
  } catch (e) {
    return fail(502, (MSG.connErr[lang] || MSG.connErr.en) + e.message);
  }
};
