export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const { message } = req.body || {};
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return res.status(200).json({ reply: 'تنبيه: مفتاح GEMINI_API_KEY غير موجود في Vercel.' });

  const host = 'https://' + 'generativelanguage' + '.googleapis.com';
  const url = host + '/v1beta/models/gemini-2.5-flash:generateContent?key=' + apiKey;

  try {
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: 'أنت VYBORA AI المساعد الذكي الرسمي لشبكة التواصل الاجتماعي VYBORA. أجب بلطف وذكاء وبنفس لغة المستخدم، ولا تذكر Google أو Gemini أبداً.' }]
        },
        contents: [{ parts: [{ text: message || 'مرحبا' }] }]
      })
    });
    const data = await r.json();
    if (!r.ok) {
      return res.status(200).json({ reply: 'سبب الرفض: ' + (data?.error?.message || r.status) });
    }
    const reply = data?.candidates?.at(0)?.content?.parts?.at(0)?.text || 'أهلاً بك في VYBORA AI!';
    return res.status(200).json({ reply });
  } catch (e) {
    return res.status(200).json({ reply: 'تفاصيل الخطأ: ' + (e.cause?.message || e.message) });
  }
}
