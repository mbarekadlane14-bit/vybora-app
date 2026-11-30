export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const { message } = req.body || {};
  const q = (message || 'مرحبا').trim();
  const sys = 'أنت VYBORA AI المساعد الذكي الرسمي لشبكة التواصل الاجتماعي VYBORA. أجب بذكاء وتفصيل مفيد حسب سؤال المستخدم (بحوث، أفكار، كتابة، شروحات) واجعل إجابتك منظمة في فقرات ونقاط واضحة بنفس لغة المستخدم. لا تذكر أبداً أي شركة خارجية مثل Google أو OpenAI أو Gemini.';

  const providers = ['openai', 'mistral', 'searchgpt', 'llama'];
  for (let i = 0; i < providers.length; i++) {
    try {
      const pUrl = 'https://' + 'text.pollinations.ai/' + encodeURIComponent(q) + '?system=' + encodeURIComponent(sys) + '&model=' + providers.at(i) + '&seed=' + Date.now() + i;
      const r = await fetch(pUrl);
      const txt = await r.text();
      if (r.ok && txt && txt.trim().length > 2 && !txt.includes('<!DOCTYPE') && !txt.includes('Rate limit')) {
        return res.status(200).json({ reply: txt.trim() });
      }
    } catch (e) {}
    await new Promise(ok => setTimeout(ok, 1200));
  }

  return res.status(200).json({ reply: 'أهلاً بك في VYBORA AI! انتظر 3 ثوانٍ وأعد إرسال سؤالك وسأجيبك بالتفصيل.' });
}
