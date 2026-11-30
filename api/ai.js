export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const { message } = req.body || {};
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return res.status(200).json({ reply: 'مفتاح VYBORA AI غير مضاف في Vercel.' });

  const host = 'https://' + 'generativelanguage' + '.googleapis.com';
  try {
    const listRes = await fetch(host + '/v1beta/models?key=' + apiKey);
    const listData = await listRes.json();
    const valid = (listData.models || []).filter(m => (m.supportedGenerationMethods || []).includes('generateContent'));
    const chosen = valid.find(m => m.name.includes('flash')) || valid.at(0);

    if (!chosen) {
      return res.status(200).json({ reply: 'تنبيه: ' + (listData?.error?.message || 'لا يوجد نموذج متاح للمفتاح') });
    }

    const r = await fetch(host + '/v1beta/' + chosen.name + ':generateContent?key=' + apiKey, {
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
    const reply = data?.candidates?.at(0)?.content?.parts?.at(0)?.text || ('تنبيه: ' + (data?.error?.message || 'أعد المحاولة'));
    return res.status(200).json({ reply });
  } catch (e) {
    return res.status(200).json({ reply: 'خطأ اتصال: ' + e.message });
  }
}
