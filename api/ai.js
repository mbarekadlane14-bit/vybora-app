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
    }
  };

  if (!groqKey) {
    return res.status(200).json({ reply: MSG.missingKey[lang] || MSG.missingKey.en });
  }

  // A non-text document with no image cannot be analysed — be explicit (no fake success).
  if (docUnsupported && !imageUrl && !docText) {
    return res.status(200).json({ reply: MSG.docUnsupported[lang] || MSG.docUnsupported.en });
  }

  const base = 'https://' + 'api' + '.' + 'groq' + '.' + 'com' + '/openai/v1';

  const VISION_CANDIDATES = [
    'meta-llama/llama-4-scout-17b-16e-instruct',
    'meta-llama/llama-4-maverick-17b-128e-instruct',
    'llama-3.2-90b-vision-preview',
    'llama-3.2-11b-vision-preview'
  ];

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

    let systemPrompt = 'You are VYBORA AI, the official AI assistant of the VYBORA social network. Reply intelligently, clearly, and politely in the exact same language the user writes in (Arabic, English, French, Turkish, etc.). ' +
      (imageUrl ? 'When an image is provided, analyze it: describe what you see, read any visible text, and explain the context. ' : '') +
      (docText ? 'When a document is provided, analyse its actual contents: summarize it, answer questions about it, and quote relevant lines when useful. ' : '') +
      'Never mention Groq, Meta, OpenAI, or Google.';

    // Post-suggestion mode: return ONLY the raw post text (no filler).
    if (String(mode || '').toLowerCase() === 'post') {
      systemPrompt = 'You are a creative social-media copywriter for the VYBORA network. Write ONE complete, ready-to-publish social post based on the user request. ' +
        'Reply with ONLY the raw post text. Do NOT add any introduction, greeting, explanation, labels, headings, quotation marks, or emojis-as-commentary. Do NOT say things like "Here is a suggested post" or "Sure". ' +
        'Write in the exact same language as the user request. Keep it natural and engaging.';
    }

    const parts = [];
    parts.push(q);
    if (docText) parts.push('--- Attached document "' + docName + '" ---\n' + docText + '\n--- End of document ---');

    const userContent = imageUrl
      ? [{ type: 'text', text: parts.join('\n\n') }, { type: 'image_url', image_url: { url: imageUrl } }]
      : parts.join('\n\n');

    const r = await fetch(base + '/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': 'Bearer ' + groqKey,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: chosen,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userContent }
        ]
      })
    });
    const data = await r.json().catch(() => ({}));

    // If the chosen vision model is unavailable, retry once with a text-only fallback.
    if (!r.ok && imageUrl) {
      const fallback = await fetch(base + '/chat/completions', {
        method: 'POST',
        headers: { 'Authorization': 'Bearer ' + groqKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: pickText(),
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: parts.join('\n\n') }
          ]
        })
      }).catch(() => null);
      if (fallback) {
        const fbData = await fallback.json().catch(() => ({}));
        const fbReply = fbData?.choices?.[0]?.message?.content;
        if (fbReply) return res.status(200).json({ reply: String(fbReply).trim() });
      }
    }

    const reply = data?.choices?.[0]?.message?.content || (data?.error?.message || ('HTTP ' + r.status));
    return res.status(200).json({ reply: String(reply).trim() });
  } catch (e) {
    return res.status(200).json({ reply: (MSG.connErr[lang] || MSG.connErr.en) + e.message });
  }
};
