async function requireSuperadmin(req) {
  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) {
    return { status: 500, error: 'Admin service is not configured.' };
  }

  const authorization = String(req.headers.authorization || '');
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    return { status: 401, error: 'Sign in required.' };
  }

  try {
    const userResponse = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${match[1].trim()}`,
      },
    });
    if (!userResponse.ok) {
      return { status: 401, error: 'Invalid or expired session.' };
    }

    const user = await userResponse.json();
    if (!user?.id) {
      return { status: 401, error: 'Invalid session.' };
    }

    const rolesResponse = await fetch(
      `${supabaseUrl}/rest/v1/user_roles?user_id=eq.${encodeURIComponent(user.id)}&select=role`,
      {
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
        },
      }
    );
    if (!rolesResponse.ok) {
      console.error('Admin role lookup failed:', rolesResponse.status);
      return { status: 502, error: 'Could not verify admin access.' };
    }

    const rows = await rolesResponse.json();
    const roles = Array.isArray(rows) ? rows.map((row) => row.role) : [];
    if (!roles.includes('superadmin')) {
      return { status: 403, error: 'Owner access required.' };
    }

    return { user, roles };
  } catch (error) {
    console.error('Admin authorization failed:', error);
    return { status: 502, error: 'Could not verify admin access.' };
  }
}

module.exports = { requireSuperadmin };
