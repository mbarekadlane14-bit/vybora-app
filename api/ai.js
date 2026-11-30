export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const { message } = req.body || {};
  const q = (message || 'مرحبا').trim();
  const groqKey = (process.env.GROQ_API_KEY || '').trim();

  if (!groqKey) {
    return res.status(200).json({ reply: 'يرجى إضافة GROQ_API_KEY في إعدادات Vercel.' });
  }

  const groqUrl = 'https://' + 'api' + '.' + 'groq' + '.' + 'com' + '/openai/v1/chat/completions';

  try {
    const r = await fetch(groqUrl, {
      method: 'POST',
      headers: {
        'Authorization': 'Bearer ' + groqKey,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: 'llama-3.3-70b-versatile',
        messages: [
          {
            role: 'system',
            content: 'أنت VYBORA AI المساعد الذكي الرسمي لشبكة التواصل الاجتماعي VYBORA. أجب بذكاء وتفصيل مفيد حسب سؤال المستخدم (بحوث، أفكار، كتابة، شروحات) واجعل إجابتك منظمة في فقرات ونقاط واضحة بنفس لغة المستخدم. لا تذكر أبداً أي شركة خارجية مثل Meta أو Groq أو OpenAI أو Google.'
          },
          { role: 'user', content: q }
        ]
      })
    });
    const rawText = await r.text();
    let data = {};
    try { data = JSON.parse(rawText); } catch (err) {}
    const reply = data?.choices?.at(0)?.message?.content || ('تنبيه (' + r.status + '): ' + (data?.error?.message || rawText.slice(0, 120)));
    return res.status(200).json({ reply: reply.trim() });
  } catch (e) {
    return res.status(200).json({ reply: 'خطأ في الاتصال: ' + e.message });
  }
}
