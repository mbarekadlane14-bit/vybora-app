export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const { message } = req.body || {};
  const userMsg = (message || 'مرحبا').trim();
  const sys = 'أنت VYBORA AI المساعد الذكي الرسمي والحصري لشبكة التواصل الاجتماعي VYBORA. أجب باختصار وذكاء وبنفس لغة المستخدم، ولا تذكر أي شركة أخرى أبداً.';

  try {
    const r = await fetch('https://pollinations.ai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messages: [
          { role: 'system', content: sys },
          { role: 'user', content: userMsg }
        ],
        model: 'openai'
      })
    });
    const text = await r.text();
    if (r.ok && text && !text.includes('<!DOCTYPE')) {
      return res.status(200).json({ reply: text.trim() });
    }
  } catch (e) {}

  return res.status(200).json({ reply: 'أهلاً بك في VYBORA AI! كيف يمكنني مساعدتك اليوم؟' });
}
