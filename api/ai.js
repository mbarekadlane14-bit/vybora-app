export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const { message } = req.body || {};
  const q = (message || 'مرحبا').trim();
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
    const list = (mData.data || []).map(m => m.id).filter(id => !id.includes('whisper') && !id.includes('guard'));
    const chosen = list.find(id => id.includes('llama-3') || id.includes('versatile') || id.includes('instant')) || list.at(0);

    if (!chosen) {
      return res.status(200).json({ reply: 'تنبيه: ' + (mData?.error?.message || 'لا يوجد نموذج متاح') });
    }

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
            content: 'أنت VYBORA AI المساعد الذكي الرسمي لشبكة التواصل الاجتماعي VYBORA. أجب بذكاء وتفصيل مفيد حسب سؤال المستخدم (بحوث، أفكار، كتابة، شروحات) واجعل إجابتك منظمة في فقرات ونقاط واضحة بنفس لغة المستخدم. لا تذكر أبداً أي شركة خارجية مثل Meta أو Groq أو OpenAI أو Google.'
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
