/**
 * POST /api/admin-partnerships
 * Superadmin-only partnership enquiry CRM.
 *
 * Actions: list | history | update
 * Requires: SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY
 */
const { requireSuperadmin } = require('./_lib/auth');

const STATUSES = new Set(['new', 'contacted', 'qualified', 'closed', 'declined']);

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
    return res.status(500).json({ error: 'Partnership service is not configured.' });
  }

  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const action = typeof body.action === 'string' ? body.action.toLowerCase() : 'list';
  const headers = {
    apikey: serviceKey,
    Authorization: `Bearer ${serviceKey}`,
    'Content-Type': 'application/json',
  };

  try {
    if (action === 'list') {
      const status = typeof body.status === 'string' ? body.status.trim() : '';
      if (status && !STATUSES.has(status)) {
        return res.status(400).json({ error: 'Invalid enquiry status.' });
      }
      const limit = Math.min(100, Math.max(1, Number(body.limit) || 50));
      let query = `partnership_enquiries?select=*&order=created_at.desc&limit=${limit}`;
      if (status) query += `&status=eq.${encodeURIComponent(status)}`;
      const response = await fetch(`${supabaseUrl}/rest/v1/${query}`, { headers });
      if (!response.ok) {
        console.error('Partnership enquiry list failed:', await response.text());
        return res.status(502).json({ error: 'Could not load partnership enquiries.' });
      }
      return res.status(200).json({ success: true, enquiries: await response.json() });
    }

    const enquiryId = typeof body.enquiry_id === 'string' ? body.enquiry_id.trim() : '';
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(enquiryId)) {
      return res.status(400).json({ error: 'A valid enquiry_id is required.' });
    }

    if (action === 'history') {
      const response = await fetch(
        `${supabaseUrl}/rest/v1/partnership_contact_history?enquiry_id=eq.${enquiryId}&select=id,note,actor_id,created_at&order=created_at.desc&limit=100`,
        { headers }
      );
      if (!response.ok) {
        console.error('Partnership history lookup failed:', await response.text());
        return res.status(502).json({ error: 'Could not load contact history.' });
      }
      return res.status(200).json({ success: true, history: await response.json() });
    }

    if (action === 'update') {
      const status = typeof body.status === 'string' ? body.status.trim() : '';
      const note = typeof body.note === 'string' ? body.note.trim().slice(0, 2000) : '';
      if (!status && !note) {
        return res.status(400).json({ error: 'Provide a status change or contact note.' });
      }
      if (status && !STATUSES.has(status)) {
        return res.status(400).json({ error: 'Invalid enquiry status.' });
      }

      const patch = {};
      if (status) patch.status = status;
      if (Object.keys(patch).length) {
        const updateResponse = await fetch(
          `${supabaseUrl}/rest/v1/partnership_enquiries?id=eq.${enquiryId}`,
          {
            method: 'PATCH',
            headers: { ...headers, Prefer: 'return=representation' },
            body: JSON.stringify(patch),
          }
        );
        if (!updateResponse.ok) {
          console.error('Partnership enquiry update failed:', await updateResponse.text());
          return res.status(502).json({ error: 'Could not update enquiry.' });
        }
        const rows = await updateResponse.json();
        if (!Array.isArray(rows) || !rows[0]) {
          return res.status(404).json({ error: 'Enquiry not found.' });
        }
      }

      if (note) {
        const historyResponse = await fetch(
          `${supabaseUrl}/rest/v1/partnership_contact_history`,
          {
            method: 'POST',
            headers: { ...headers, Prefer: 'return=minimal' },
            body: JSON.stringify({
              enquiry_id: enquiryId,
              actor_id: authorization.user.id,
              note,
            }),
          }
        );
        if (!historyResponse.ok) {
          console.error('Partnership contact note failed:', await historyResponse.text());
          return res.status(502).json({
            error: status
              ? 'Status updated, but the contact note could not be saved.'
              : 'Could not save contact note.',
          });
        }
      }

      await fetch(`${supabaseUrl}/rest/v1/audit_logs`, {
        method: 'POST',
        headers: { ...headers, Prefer: 'return=minimal' },
        body: JSON.stringify({
          actor_id: authorization.user.id,
          action: note ? 'partnership_contact_logged' : 'partnership_status_updated',
          entity_type: 'partnership_enquiry',
          entity_id: enquiryId,
          meta: { status: status || null },
        }),
      }).catch((error) => console.error('Partnership audit log failed:', error));

      return res.status(200).json({ success: true, message: 'Enquiry updated.' });
    }

    return res.status(400).json({ error: 'Unknown action.' });
  } catch (error) {
    console.error('Admin partnership request failed:', error);
    return res.status(500).json({ error: 'Partnership request failed.' });
  }
};
