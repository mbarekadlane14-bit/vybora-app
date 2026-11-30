export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const { message } = req.body || {};
  const q = (message || 'مرحبا').trim();
  const sys = 'أنت VYBORA AI المساعد الذكي الرسمي لشبكة التواصل الاجتماعي VYBORA. أجب بذكاء وتفصيل مفيد حسب سؤال المستخدم (بحوث، أفكار، كتابة، شروحات) واجعل إجابتك منظمة في فقرات ونقاط واضحة بنفس لغة المستخدم. لا تذكر أبداً أي شركة خارجية مثل Google أو OpenAI أو Gemini.';

  try {
    const pUrl = 'https://' + 'text.pollinations.ai/' + encodeURIComponent(q) + '?system=' + encodeURIComponent(sys) + '&seed=' + Math.floor(Math.random() * 99999);
    const r = await fetch(pUrl);
    const txt = await r.text();
    if (r.ok && txt && txt.trim().length > 2 && !txt.includes('<!DOCTYPE')) {
      return res.status(200).json({ reply: txt.trim() });
    }
  } catch (e) {}

  try {
    const apiKey = (process.env.GEMINI_API_KEY || '').trim();
    if (apiKey) {
      const gUrl = 'https://' + '://googleapis.com' + apiKey;
      const gr = await fetch(gUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: sys }] },
          contents: [{ parts: [{ text: q }] }]
        })
      });
      const gd = await gr.json();
      const gReply = gd?.candidates?.at(0)?.content?.parts?.at(0)?.text;
      if (gReply) return res.status(200).json({ reply: gReply.trim() });
    }
  } catch (e) {}

  return res.status(200).json({ reply: 'مرحباً! أنا VYBORA AI. أعد إرسال سؤالك وسأجيبك بالتفصيل.' });
}
