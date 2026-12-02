const SUPABASE_URL = process.env.SUPABASE_URL || ('https://' + 'wruceyzbwfntqzguskgb' + '.supabase.co');
const ANON_KEY = process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_PUBLISHABLE_KEY;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  if (!ANON_KEY || !SERVICE_KEY) {
    return res.status(500).json({ error: 'Set SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY in Vercel Environment Variables.' });
  }
  const authHeader = req.headers.authorization || '';
  const accessToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
  const { action, reason, password } = req.body || {};
  if (!accessToken || !password || !['deactivate', 'delete'].includes(action) || !String(reason || '').trim()) {
    return res.status(400).json({ error: 'Missing or invalid action details.' });
  }
  try {
    // Resolve the signed-in account from the access token.
    const userRes = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
      headers: { apikey: ANON_KEY, Authorization: `Bearer ${accessToken}` }
    });
    const user = await userRes.json();
    if (!userRes.ok || !user.id || !user.email) return res.status(401).json({ error: 'Session is invalid or expired.' });

    // Verify the password again on the server and ensure it belongs to the same account.
    const verifyRes = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
      method: 'POST',
      headers: { apikey: ANON_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: user.email, password })
    });
    const verified = await verifyRes.json();
    if (!verifyRes.ok || verified.user?.id !== user.id) return res.status(401).json({ error: 'Current password is incorrect.' });

    if (action === 'deactivate') {
      const banRes = await fetch(`${SUPABASE_URL}/auth/v1/admin/users/${user.id}`, {
        method: 'PUT',
        headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ ban_duration: '876000h', user_metadata: { ...user.user_metadata, vybora_deactivation_reason: String(reason).slice(0, 500) } })
      });
      const banData = await banRes.json().catch(() => ({}));
      if (!banRes.ok) return res.status(502).json({ error: banData.msg || banData.message || 'Could not deactivate account.' });
      await fetch(`${SUPABASE_URL}/rest/v1/profiles?id=eq.${encodeURIComponent(user.id)}`, {
        method: 'PATCH',
        headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
        body: JSON.stringify({ account_status: 'deactivated' })
      });
      return res.status(200).json({ ok: true, action: 'deactivate' });
    }

    const deleteRes = await fetch(`${SUPABASE_URL}/auth/v1/admin/users/${user.id}`, {
      method: 'DELETE',
      headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}` }
    });
    if (!deleteRes.ok) {
      const d = await deleteRes.json().catch(() => ({}));
      return res.status(502).json({ error: d.msg || d.message || 'Could not delete account.' });
    }
    return res.status(200).json({ ok: true, action: 'delete' });
  } catch (error) {
    return res.status(500).json({ error: error.message || 'Account action failed.' });
  }
};
