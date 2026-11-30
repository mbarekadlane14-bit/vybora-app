export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }
  const { message } = req.body || {};
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ reply: 'مفتاح VYBORA AI غير مفعّل في إعدادات الخادم.' });
  }
  try {
    const response = await fetch(
      `https://googleapis.com{apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{
              text: 'أنت المساعد الذكي الرسمي والحصري لشبكة التواصل الاجتماعي VYBORA، واسمك VYBORA AI. عندما يسألك أي مستخدم من أنت أو من صنعك، أجب دائماً بأنك VYBORA AI المساعد الذكي المدمج في منصة VYBORA لمساعدة المستخدمين في الكتابة، الأفكار، والإجابة عن أسئلتهم. لا تذكر أبداً أي اسم خارجي أو شركة أخرى مثل Google أو Gemini.'
            }]
          },
          contents: [{ parts: [{ text: message }] }]
        })
      }
    );
    const data = await response.json();
    const reply = data?.candidates?.?.content?.parts?.?.text || 'عذراً، لم أتمكن من الرد حالياً.';
    return res.status(200).json({ reply });
  } catch (error) {
    return res.status(500).json({ reply: 'حدث خطأ أثناء الاتصال بخادم VYBORA AI.' });
  }
}
