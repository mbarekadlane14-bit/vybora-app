export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const { message } = req.body || {};
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return res.status(200).json({ reply: 'تنبيه: مفتاح GEMINI_API_KEY غير موجود في Vercel.' });

  const bodyData = JSON.stringify({
    systemInstruction: {
      parts: [{ text: 'أنت VYBORA AI المساعد الذكي الرسمي لشبكة VYBORA. أجب بلطف وبنفس لغة المستخدم، ولا تذكر Google أو Gemini أبداً.' }]
    },
    contents: [{ parts: [{ text: message || 'مرحبا' }] }]
  });

  try {
    let r = await fetch(`https://googleapis.com{apiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: bodyData
    });
    let data = await r.json();

    if (!r.ok) {
      r = await fetch(`https://googleapis.com{apiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: bodyData
      });
      data = await r.json();
    }

    if (!r.ok) {
      return res.status(200).json({ reply: 'سبب الرفض: ' + (data?.error?.message || r.status) });
    }

    const reply = data?.candidates?.at(0)?.content?.parts?.at(0)?.text || 'أهلاً بك في VYBORA AI! كيف يمكنني مساعدتك اليوم؟';
    return res.status(200).json({ reply });
  } catch (e) {
    return res.status(200).json({ reply: 'خطأ في الشبكة: ' + e.message });
  }
}
