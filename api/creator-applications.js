/**
 * POST /api/creator-applications
 * actions: apply | list | review
 *
 * apply: public (optional auth)
 * list / review: requires a verified Supabase superadmin session
 */
const { requireSuperadmin } = require('./_lib/auth');

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) {
    return res.status(500).json({ error: 'Service not configured.' });
  }

  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const action = String(body.action || 'apply').toLowerCase();
  const clean = (v, max = 2000) =>
    typeof v === 'string' ? v.trim().slice(0, max) : '';

  // Optional auth user
  let authUserId = null;
  const authHeader = String(req.headers.authorization || '');
  if (authHeader.toLowerCase().startsWith('bearer ')) {
    try {
      const userRes = await fetch(`${supabaseUrl}/auth/v1/user`, {
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${authHeader.slice(7).trim()}`,
        },
      });
      if (userRes.ok) {
        const u = await userRes.json();
        if (u?.id) authUserId = u.id;
      }
    } catch {}
  }

  try {
    if (action === 'apply') {
      const email = clean(body.email, 254).toLowerCase();
      const displayName = clean(body.display_name, 120);
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res.status(400).json({ error: 'Valid email is required.' });
      }
      if (!displayName) {
        return res.status(400).json({ error: 'Display name is required.' });
      }

      const row = {
        user_id: authUserId,
        email,
        display_name: displayName,
        country: clean(body.country, 80) || 'ZA',
        bio: clean(body.bio, 4000) || null,
        category: clean(body.category, 120) || null,
        interests: clean(body.interests, 500) || null,
        twitch_url: clean(body.twitch_url, 300) || null,
        youtube_url: clean(body.youtube_url, 300) || null,
        tiktok_url: clean(body.tiktok_url, 300) || null,
        instagram_url: clean(body.instagram_url, 300) || null,
        other_links: clean(body.other_links, 500) || null,
        status: 'pending',
      };

      const insert = await fetch(
        `${supabaseUrl}/rest/v1/creator_applications`,
        {
          method: 'POST',
          headers: {
            apikey: serviceKey,
            Authorization: `Bearer ${serviceKey}`,
            'Content-Type': 'application/json',
            Prefer: 'return=representation',
          },
          body: JSON.stringify(row),
        }
      );

      if (!insert.ok) {
        console.error(await insert.text());
        return res.status(502).json({
          error: 'Could not submit application. Ensure platform-v2.sql was applied.',
        });
      }

      const rows = await insert.json();
      return res.status(201).json({
        success: true,
        application: Array.isArray(rows) ? rows[0] : rows,
        message: 'Application submitted. NXT will review it shortly.',
      });
    }

    // Admin actions
    const authorization = await requireSuperadmin(req);
    if (authorization.error) {
      return res.status(authorization.status).json({ error: authorization.error });
    }

    if (action === 'list') {
      const status = clean(body.status, 40);
      let q = `creator_applications?select=*&order=created_at.desc&limit=100`;
      if (status) q += `&status=eq.${encodeURIComponent(status)}`;
      const r = await fetch(`${supabaseUrl}/rest/v1/${q}`, {
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
        },
      });
      if (!r.ok) {
        console.error(await r.text());
        return res.status(502).json({ error: 'Could not load applications.' });
      }
      return res.status(200).json({
        success: true,
        applications: await r.json(),
      });
    }

    if (action === 'review') {
      const id = clean(body.application_id, 80);
      const decision = clean(body.decision, 20).toLowerCase(); // approved | rejected
      const note = clean(body.note, 2000);
      if (!id || !['approved', 'rejected'].includes(decision)) {
        return res.status(400).json({
          error: 'application_id and decision (approved|rejected) required.',
        });
      }

      const getRes = await fetch(
        `${supabaseUrl}/rest/v1/creator_applications?id=eq.${encodeURIComponent(id)}&select=*`,
        {
          headers: {
            apikey: serviceKey,
            Authorization: `Bearer ${serviceKey}`,
          },
        }
      );
      const apps = getRes.ok ? await getRes.json() : [];
      const app = Array.isArray(apps) ? apps[0] : null;
      if (!app) return res.status(404).json({ error: 'Application not found.' });

      const reviewResponse = await fetch(
        `${supabaseUrl}/rest/v1/creator_applications?id=eq.${encodeURIComponent(id)}`,
        {
          method: 'PATCH',
          headers: {
            apikey: serviceKey,
            Authorization: `Bearer ${serviceKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            status: decision,
            admin_notes: note || app.admin_notes,
            reviewed_at: new Date().toISOString(),
            reviewed_by: authorization.user.id,
          }),
        }
      );
      if (!reviewResponse.ok) {
        console.error('Creator application review update failed:', await reviewResponse.text());
        return res.status(502).json({ error: 'Could not save the application review.' });
      }

      if (decision === 'approved') {
        // Ensure user has creator role + profile when linked
        if (app.user_id) {
          const roleResponse = await fetch(`${supabaseUrl}/rest/v1/user_roles`, {
            method: 'POST',
            headers: {
              apikey: serviceKey,
              Authorization: `Bearer ${serviceKey}`,
              'Content-Type': 'application/json',
              Prefer: 'resolution=ignore-duplicates',
            },
            body: JSON.stringify({
              user_id: app.user_id,
              role: 'creator',
            }),
          });
          if (!roleResponse.ok) {
            console.error('Creator role assignment failed:', await roleResponse.text());
            return res.status(502).json({
              error: 'Application review was saved, but creator access could not be assigned.',
            });
          }

          const slug = String(app.display_name || 'creator')
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-|-$/g, '')
            .slice(0, 60) || 'creator';

          const profileResponse = await fetch(`${supabaseUrl}/rest/v1/creator_profiles`, {
            method: 'POST',
            headers: {
              apikey: serviceKey,
              Authorization: `Bearer ${serviceKey}`,
              'Content-Type': 'application/json',
              Prefer: 'resolution=merge-duplicates',
            },
            body: JSON.stringify({
              user_id: app.user_id,
              display_name: app.display_name,
              slug: `${slug}-${String(app.user_id).slice(0, 6)}`,
              bio: app.bio,
              category: app.category,
              twitch_url: app.twitch_url,
              youtube_url: app.youtube_url,
              tiktok_url: app.tiktok_url,
              instagram_url: app.instagram_url,
              verification_status: 'approved',
            }),
          });
          if (!profileResponse.ok) {
            console.error('Creator profile provisioning failed:', await profileResponse.text());
            return res.status(502).json({
              error: 'Application review was saved, but the public creator profile could not be created.',
            });
          }
        }
      }

      await fetch(`${supabaseUrl}/rest/v1/audit_logs`, {
        method: 'POST',
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          actor_id: authorization.user.id,
          action: `creator_application_${decision}`,
          entity_type: 'creator_application',
          entity_id: id,
          meta: { email: app.email, note },
        }),
      }).catch(() => {});

      return res.status(200).json({
        success: true,
        message:
          decision === 'approved'
            ? 'Creator approved. Role and profile created when user was linked.'
            : 'Application rejected.',
      });
    }

    return res.status(400).json({ error: 'Unknown action.' });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Request failed.' });
  }
};
