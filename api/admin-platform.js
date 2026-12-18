/**
 * POST /api/admin-platform
 * Owner-only platform lists, content management, roles, and basic analytics.
 */
const { requireSuperadmin } = require('./_lib/auth');

const TABLES = new Set([
  'announcements',
  'creator_opportunities',
  'creator_campaigns',
]);
const ROLES = new Set(['player', 'creator', 'organiser', 'moderator']);
const TOURNAMENT_STATUSES = new Set(['draft', 'open', 'closed', 'live', 'completed']);

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const authorization = await requireSuperadmin(req);
  if (authorization.error) {
    return res.status(authorization.status).json({ error: authorization.error });
  }

  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) {
    return res.status(500).json({ error: 'Admin service is not configured.' });
  }

  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const action = typeof body.action === 'string' ? body.action.toLowerCase() : '';
  const headers = {
    apikey: serviceKey,
    Authorization: `Bearer ${serviceKey}`,
    'Content-Type': 'application/json',
  };
  const url = (path) => `${supabaseUrl}/rest/v1/${path}`;

  try {
    if (action === 'metrics') {
      const [players, creators, tournaments, applications, pendingPayments, orders] =
        await Promise.all([
          countRows(url, headers, 'profiles'),
          countRows(url, headers, 'creator_profiles'),
          countRows(url, headers, 'tournaments'),
          countRows(url, headers, 'creator_applications', 'status=eq.pending'),
          countRows(url, headers, 'registrations', 'payment_status=in.(awaiting_payment,pending_verification,payment_submitted)'),
          countRows(url, headers, 'shop_orders', 'payment_status=in.(awaiting_payment,pending_verification)'),
        ]);
      return res.status(200).json({
        success: true,
        metrics: { players, creators, tournaments, pendingApplications: applications, pendingPayments, pendingOrders: orders },
      });
    }

    if (action === 'list_players') {
      const profilesResponse = await fetch(url('profiles?select=id,username,display_name,full_name,email,account_status,created_at&order=created_at.desc&limit=200'), { headers });
      if (!profilesResponse.ok) {
        console.error('Admin player list failed:', await profilesResponse.text());
        return res.status(502).json({ error: 'Could not load players.' });
      }
      const players = await profilesResponse.json();
      if (!players.length) return res.status(200).json({ success: true, players: [] });
      const userIds = players.map((player) => player.id);
      const rolesResponse = await fetch(
        url(`user_roles?select=user_id,role&user_id=in.(${userIds.join(',')})`),
        { headers }
      );
      if (!rolesResponse.ok) {
        console.error('Admin player role lookup failed:', await rolesResponse.text());
        return res.status(502).json({ error: 'Could not load player roles.' });
      }
      const roles = await rolesResponse.json();
      const rolesByUser = new Map();
      roles.forEach((row) => {
        const current = rolesByUser.get(row.user_id) || [];
        current.push(row.role);
        rolesByUser.set(row.user_id, current);
      });
      return res.status(200).json({
        success: true,
        players: players.map((player) => ({ ...player, roles: rolesByUser.get(player.id) || [] })),
      });
    }
    if (action === 'list_creators') {
      return listRows(res, url, headers, 'creator_profiles?select=user_id,display_name,slug,category,verification_status,created_at,twitch_url,youtube_url,tiktok_url,instagram_url&order=created_at.desc&limit=200', 'creators');
    }
    if (action === 'list_tournaments') {
      return listRows(res, url, headers, 'tournaments?select=id,name,format,status,entry_fee,max_players,starts_at,registration_opens_at,registration_closes_at,description,rules,prize_description,organiser_id,created_at&order=created_at.desc&limit=200', 'tournaments');
    }
    if (action === 'list_matches') {
      return listRows(res, url, headers, 'matches?select=id,tournament_id,round_label,match_number,scheduled_at,status,player1_name,player2_name,player1_score,player2_score,winner_name&order=scheduled_at.desc.nullslast&limit=200', 'matches');
    }
    if (action === 'list_activity') {
      return listRows(res, url, headers, 'audit_logs?select=id,actor_id,action,entity_type,entity_id,meta,created_at&order=created_at.desc&limit=200', 'activity');
    }
    if (action === 'list_content') {
      const table = String(body.entity || '');
      if (!TABLES.has(table)) return res.status(400).json({ error: 'Unsupported content type.' });
      return listRows(res, url, headers, `${table}?select=*&order=created_at.desc&limit=200`, 'items');
    }
    if (action === 'save_content') {
      return saveContent(res, url, headers, body, authorization.user.id);
    }
    if (action === 'delete_content') {
      const table = String(body.entity || '');
      const id = String(body.id || '').trim();
      if (!TABLES.has(table) || !isUuid(id)) {
        return res.status(400).json({ error: 'Valid content type and ID are required.' });
      }
      const response = await fetch(url(`${table}?id=eq.${id}`), {
        method: 'DELETE',
        headers: { ...headers, Prefer: 'return=representation' },
      });
      if (!response.ok) {
        console.error('Content delete failed:', await response.text());
        return res.status(502).json({ error: 'Could not delete content.' });
      }
      const rows = await response.json();
      if (!rows.length) return res.status(404).json({ error: 'Content item not found.' });
      await writeAudit(url, headers, authorization.user.id, 'content_deleted', table, id);
      return res.status(200).json({ success: true, message: 'Content deleted.' });
    }
    if (action === 'update_tournament') {
      return updateTournament(res, url, headers, body, authorization.user.id);
    }
    if (action === 'set_role') {
      return setRole(res, url, headers, body, authorization.user.id);
    }

    return res.status(400).json({ error: 'Unknown admin platform action.' });
  } catch (error) {
    console.error('Admin platform request failed:', error);
    return res.status(500).json({ error: 'Admin platform request failed.' });
  }
};

async function countRows(url, headers, table, filter = '') {
  const query = `${table}?select=id${filter ? `&${filter}` : ''}`;
  const response = await fetch(url(query), {
    headers: { ...headers, Prefer: 'count=exact', Range: '0-0' },
  });
  if (!response.ok) {
    throw new Error(`Could not count ${table}.`);
  }
  const range = response.headers.get('content-range') || '';
  const total = range.match(/\/(\d+)$/);
  if (!total) throw new Error(`Could not read ${table} count.`);
  return Number(total[1]);
}

async function listRows(res, url, headers, query, key) {
  const response = await fetch(url(query), { headers });
  if (!response.ok) {
    console.error(`Admin list query failed (${key}):`, await response.text());
    return res.status(502).json({ error: `Could not load ${key}.` });
  }
  return res.status(200).json({ success: true, [key]: await response.json() });
}

async function saveContent(res, url, headers, body, actorId) {
  const table = String(body.entity || '');
  if (!TABLES.has(table)) return res.status(400).json({ error: 'Unsupported content type.' });

  const clean = (value, max) => typeof value === 'string' ? value.trim().slice(0, max) : '';
  const record = {};
  if (table === 'announcements') {
    record.title = clean(body.title, 180);
    record.body = clean(body.body, 8000);
    record.visibility = body.is_published === true ? 'public' : 'private';
    const tournamentId = body.tournament_id ? Number(body.tournament_id) : null;
    if (body.tournament_id && (!Number.isInteger(tournamentId) || tournamentId < 1)) {
      return res.status(400).json({ error: 'Invalid tournament ID.' });
    }
    record.tournament_id = tournamentId;
    record.author_id = actorId;
    if (!record.title || !record.body) {
      return res.status(400).json({ error: 'Announcement title and body are required.' });
    }
  } else if (table === 'creator_opportunities') {
    record.title = clean(body.title, 180);
    record.opportunity_type = clean(body.opportunity_type, 30);
    record.description = clean(body.description, 8000);
    record.requirements = clean(body.requirements, 5000) || null;
    record.contact_url = safeHttpsUrl(body.contact_url);
    if (body.contact_url && !record.contact_url) {
      return res.status(400).json({ error: 'Opportunity contact URL must use HTTPS.' });
    }
    record.closes_at = clean(body.closes_at, 40) || null;
    if (record.closes_at && Number.isNaN(new Date(record.closes_at).getTime())) {
      return res.status(400).json({ error: 'Invalid opportunity closing date.' });
    }
    record.is_published = body.is_published === true;
    if (!record.title || !record.description ||
        !['partnership', 'sponsorship', 'campaign'].includes(record.opportunity_type)) {
      return res.status(400).json({ error: 'Opportunity title, type, and description are required.' });
    }
  } else {
    record.title = clean(body.title, 180);
    record.description = clean(body.description, 8000);
    record.requirements = clean(body.requirements, 5000) || null;
    record.starts_at = clean(body.starts_at, 40) || null;
    record.ends_at = clean(body.ends_at, 40) || null;
    if ((record.starts_at && Number.isNaN(new Date(record.starts_at).getTime())) ||
        (record.ends_at && Number.isNaN(new Date(record.ends_at).getTime()))) {
      return res.status(400).json({ error: 'Invalid campaign dates.' });
    }
    if (record.starts_at && record.ends_at && new Date(record.ends_at) < new Date(record.starts_at)) {
      return res.status(400).json({ error: 'Campaign end must be after its start.' });
    }
    record.is_published = body.is_published === true;
    if (!record.title || !record.description) {
      return res.status(400).json({ error: 'Campaign title and description are required.' });
    }
  }

  const id = String(body.id || '').trim();
  const isUpdate = Boolean(id);
  if (isUpdate && !isUuid(id)) return res.status(400).json({ error: 'Invalid content ID.' });
  const response = await fetch(
    url(isUpdate ? `${table}?id=eq.${id}` : table),
    {
      method: isUpdate ? 'PATCH' : 'POST',
      headers: { ...headers, Prefer: 'return=representation' },
      body: JSON.stringify(record),
    }
  );
  if (!response.ok) {
    console.error('Content save failed:', await response.text());
    return res.status(502).json({ error: 'Could not save content.' });
  }
  const rows = await response.json();
  const saved = Array.isArray(rows) ? rows[0] : null;
  if (!saved) return res.status(isUpdate ? 404 : 502).json({ error: isUpdate ? 'Content item not found.' : 'Content was not saved.' });
  await writeAudit(url, headers, actorId, isUpdate ? 'content_updated' : 'content_created', table, saved.id);
  return res.status(isUpdate ? 200 : 201).json({ success: true, item: saved });
}

async function updateTournament(res, url, headers, body, actorId) {
  const id = Number(body.tournament_id);
  if (!Number.isSafeInteger(id) || id < 1) {
    return res.status(400).json({ error: 'Valid tournament_id is required.' });
  }
  const clean = (value, max) => typeof value === 'string' ? value.trim().slice(0, max) : '';
  const patch = {};
  for (const [field, max] of Object.entries({
    name: 180, format: 120, description: 5000, platform: 40, region: 80,
    prize_description: 2000, rules: 8000,
  })) {
    if (typeof body[field] === 'string') patch[field] = clean(body[field], max) || null;
  }
  if (body.status !== undefined) {
    if (!TOURNAMENT_STATUSES.has(body.status)) return res.status(400).json({ error: 'Invalid tournament status.' });
    patch.status = body.status;
  }
  if (body.entry_fee !== undefined) {
    const fee = Number(body.entry_fee);
    if (!Number.isFinite(fee) || fee < 0) return res.status(400).json({ error: 'Invalid entry fee.' });
    patch.entry_fee = fee;
  }
  if (body.max_players !== undefined) {
    const maximum = body.max_players === null || body.max_players === '' ? null : Number(body.max_players);
    if (maximum !== null && (!Number.isInteger(maximum) || maximum < 2)) {
      return res.status(400).json({ error: 'max_players must be at least 2.' });
    }
    patch.max_players = maximum;
  }
  for (const field of ['starts_at', 'registration_opens_at', 'registration_closes_at']) {
    if (body[field] !== undefined) {
      const value = body[field] ? new Date(body[field]) : null;
      if (body[field] && Number.isNaN(value.getTime())) {
        return res.status(400).json({ error: `Invalid ${field.replace(/_/g, ' ')} date.` });
      }
      patch[field] = value?.toISOString() || null;
    }
  }
  if (!Object.keys(patch).length) return res.status(400).json({ error: 'No tournament fields to update.' });

  const response = await fetch(url(`tournaments?id=eq.${id}`), {
    method: 'PATCH',
    headers: { ...headers, Prefer: 'return=representation' },
    body: JSON.stringify(patch),
  });
  if (!response.ok) {
    console.error('Tournament update failed:', await response.text());
    return res.status(502).json({ error: 'Could not update tournament.' });
  }
  const rows = await response.json();
  if (!Array.isArray(rows) || !rows[0]) return res.status(404).json({ error: 'Tournament not found.' });
  await writeAudit(url, headers, actorId, 'tournament_updated', 'tournament', id, patch);
  return res.status(200).json({ success: true, tournament: rows[0] });
}

async function setRole(res, url, headers, body, actorId) {
  const userId = String(body.user_id || '').trim();
  const role = String(body.role || '').trim();
  const operation = String(body.operation || '').toLowerCase();
  if (!isUuid(userId) || !ROLES.has(role) || !['grant', 'revoke'].includes(operation)) {
    return res.status(400).json({ error: 'Valid user_id, role, and grant/revoke operation are required.' });
  }
  if (userId === actorId && role === 'player' && operation === 'revoke') {
    return res.status(400).json({ error: 'The current owner cannot revoke their own player role here.' });
  }

  const response = await fetch(
    url(`user_roles?user_id=eq.${userId}&role=eq.${role}`),
    operation === 'grant'
      ? {
          method: 'POST',
          headers: { ...headers, Prefer: 'resolution=ignore-duplicates,return=representation' },
          body: JSON.stringify({ user_id: userId, role, granted_by: actorId }),
        }
      : { method: 'DELETE', headers: { ...headers, Prefer: 'return=representation' } }
  );
  if (!response.ok) {
    console.error('Role update failed:', await response.text());
    return res.status(502).json({ error: 'Could not update user role.' });
  }
  await writeAudit(url, headers, actorId, `role_${operation}`, 'user_role', userId, { role });
  return res.status(200).json({ success: true, message: `Role ${operation} complete.` });
}

async function writeAudit(url, headers, actorId, action, entityType, entityId, meta = {}) {
  const response = await fetch(url('audit_logs'), {
    method: 'POST',
    headers: { ...headers, Prefer: 'return=minimal' },
    body: JSON.stringify({
      actor_id: actorId,
      action,
      entity_type: entityType,
      entity_id: String(entityId),
      meta,
    }),
  });
  if (!response.ok) console.error('Admin audit write failed:', await response.text());
}

function isUuid(value) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

function safeHttpsUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' ? parsed.href : null;
  } catch {
    return null;
  }
}
