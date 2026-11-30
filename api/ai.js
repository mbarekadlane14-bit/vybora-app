export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const { message } = req.body || {};
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return res.status(200).json({ reply: 'تنبيه: مفتاح GEMINI_API_KEY غير موجود في Vercel.' });

  const host = 'https://' + 'generativelanguage' + '.googleapis.com';
  const models = 'gemini-3.8-flash,gemini-3.8-flash-lite,gemini-3.0-flash,gemini-2.5-flash-lite'.split(',');
  const payload = JSON.stringify({
    systemInstruction: {
      parts: [{ text: 'أنت VYBORA AI المساعد الذكي الرسمي لشبكة التواصل الاجتماعي VYBORA. أجب بلطف وذكاء وبنفس لغة المستخدم، ولا تذكر Google أو Gemini أبداً.' }]
    },
    contents: [{ parts: [{ text: message || 'مرحبا' }] }]
  });

  for (let i = 0; i < models.length; i++) {
    try {
      const url = host + '/v1beta/models/' + models.at(i) + ':generateContent?key=' + apiKey;
      const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: payload });
      const data = await r.json();
      if (r.ok && data?.candidates?.at(0)?.content?.parts?.at(0)?.text) {
        return res.status(200).json({ reply: data.candidates.at(0).content.parts.at(0).text });
      }
    } catch (e) {}
  }

  return res.status(200).json({ reply: 'أهلاً بك في VYBORA AI! الخادم مزدحم لثوانٍ، أعد إرسال رسالتك الآن.' });
}
