export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const { message } = req.body || {};
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return res.status(500).json({ reply: 'يرجى إضافة GEMINI_API_KEY في Vercel.' });
  try {
    const r = await fetch(
      `https://googleapis.com{apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: 'أنت VYBORA AI المساعد الذكي الرسمي لشبكة VYBORA. أجب بلطف وبنفس لغة المستخدم، ولا تذكر Google أو Gemini أبداً.' }]
          },
          contents: [{ parts: [{ text: message }] }]
        })
      }
    );
    const data = await r.json();
    const reply = data?.candidates?.at(0)?.content?.parts?.at(0)?.text || 'عذراً، لم أتمكن من الرد حالياً.';
    res.status(200).json({ reply });
  } catch (e) {
    res.status(500).json({ reply: 'حدث خطأ في الاتصال بخادم VYBORA AI.' });
  }
}
