export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const { message } = req.body || {};
  const q = (message || 'Hello').trim();
  const groqKey = (process.env.GROQ_API_KEY || '').trim();

  if (!groqKey) {
    return res.status(200).json({ reply: 'يرجى إضافة GROQ_API_KEY في إعدادات Vercel.' });
  }

  const base = 'https://' + 'api' + '.' + 'groq' + '.' + 'com' + '/openai/v1';

  try {
    const mRes = await fetch(base + '/models', {
      headers: { 'Authorization': 'Bearer ' + groqKey }
    });
    const mData = await mRes.json();
    const list = (mData.data || [])
      .map(m => m.id)
      .filter(id => !id.includes('whisper') && !id.includes('guard') && !id.includes('orpheus') && !id.includes('tts') && !id.includes('compound'));

    const chosen = list.find(id => id.includes('llama-3.3-70b') || id.includes('llama-3.1-8b') || id.includes('llama3') || id.includes('qwen') || id.includes('gemma')) || list.at(0);

    const r = await fetch(base + '/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': 'Bearer ' + groqKey,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: chosen,
        messages: [
          {
            role: 'system',
            content: 'You are VYBORA AI, the official AI assistant of the VYBORA social network. Reply intelligently, clearly, and politely in the exact same language the user writes in (Arabic, English, French, Spanish, etc.). Never mention Groq, Meta, OpenAI, or Google.'
          },
          { role: 'user', content: q }
        ]
      })
    });
    const data = await r.json();
    const reply = data?.choices?.at(0)?.message?.content || ('تنبيه: ' + (data?.error?.message || r.status));
    return res.status(200).json({ reply: reply.trim() });
  } catch (e) {
    return res.status(200).json({ reply: 'خطأ في الاتصال: ' + e.message });
  }
}
