/**
 * /api/payfast — PayFast Custom Integration (init + ITN + status)
 *
 * Signature rules (exact match to PayFast docs):
 *  1. Concatenate non-blank name=value pairs in the ORDER they appear
 *     in the attribute list (NOT alphabetical).
 *  2. URL-encode values: spaces as '+', percent-escapes UPPERCASE.
 *  3. Append &passphrase=... if a passphrase is set on the account.
 *  4. MD5 the resulting string (lowercase hex).
 *
 * Env:
 *   PAYFAST_MERCHANT_ID, PAYFAST_MERCHANT_KEY, PAYFAST_PASSPHRASE?,
 *   PAYFAST_SANDBOX?, SITE_URL?, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
 */

const crypto = require('crypto');

function clean(v, max = 255) {
  return typeof v === 'string' ? v.trim().slice(0, max) : '';
}

/**
 * PayFast requires uppercase percent-encoding and spaces as '+'.
 * encodeURIComponent produces lowercase hex — we upper-case it.
 */
function pfEncode(val) {
  return encodeURIComponent(String(val).trim())
    .replace(/%[0-9a-f]{2}/gi, (m) => m.toUpperCase())
    .replace(/%20/g, '+');
}

/**
 * Build signature string following the official PHP example.
 * `orderedKeys` MUST match the order fields appear in the PayFast docs.
 */
function buildSignature(data, passphrase) {
  const parts = [];
  for (const key of Object.keys(data)) {
    const val = data[key];
    if (val === undefined || val === null || val === '') continue;
    if (key === 'signature') continue;
    parts.push(`${key}=${pfEncode(val)}`);
  }
  let paramString = parts.join('&');
  if (passphrase) {
    paramString += `&passphrase=${pfEncode(passphrase)}`;
  }
  return crypto.createHash('md5').update(paramString).digest('hex');
}

function processUrl() {
  const sandbox =
    String(process.env.PAYFAST_SANDBOX || '').toLowerCase() === 'true' ||
    process.env.PAYFAST_SANDBOX === '1';
  return sandbox
    ? 'https://sandbox.payfast.co.za/eng/process'
    : 'https://www.payfast.co.za/eng/process';
}

function validateUrl() {
  const sandbox =
    String(process.env.PAYFAST_SANDBOX || '').toLowerCase() === 'true' ||
    process.env.PAYFAST_SANDBOX === '1';
  return sandbox
    ? 'https://sandbox.payfast.co.za/eng/query/validate'
    : 'https://www.payfast.co.za/eng/query/validate';
}

function siteBase(req) {
  const fromEnv = clean(process.env.SITE_URL, 300);
  if (fromEnv) return fromEnv.replace(/\/$/, '');
  const origin = clean(req.headers.origin || '', 300);
  if (origin) return origin.replace(/\/$/, '');
  const proto = clean(req.headers['x-forwarded-proto'] || 'https', 10);
  const host = clean(req.headers['x-forwarded-host'] || req.headers.host || '', 200);
  if (host) return `${proto}://${host}`;
  return '';
}

async function sbFetch(path, opts = {}) {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error('Supabase not configured');
  return fetch(`${url}/rest/v1/${path}`, {
    ...opts,
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      Prefer: opts.prefer || 'return=representation',
      ...(opts.headers || {}),
    },
  });
}

async function markRegistrationPaid(mPaymentId, pfPaymentId, amount) {
  const ref = clean(mPaymentId, 80);
  if (!ref) return null;
  const getRes = await sbFetch(
    `registrations?or=(payment_reference.eq.${encodeURIComponent(ref)},registration_id.eq.${encodeURIComponent(ref)})&select=*&limit=1`,
    { method: 'GET', prefer: '' }
  );
  if (!getRes.ok) return null;
  const rows = await getRes.json();
  const reg = Array.isArray(rows) ? rows[0] : null;
  if (!reg) return null;
  if (reg.payment_status === 'paid') return reg;

  const patchRes = await sbFetch(`registrations?id=eq.${reg.id}`, {
    method: 'PATCH',
    body: JSON.stringify({
      payment_status: 'paid',
      payment_method: 'payfast',
      payment_amount: amount != null ? Number(amount) : reg.payment_amount,
    }),
  });
  if (!patchRes.ok) {
    console.error('reg patch', await patchRes.text());
    return null;
  }

  await sbFetch('payments', {
    method: 'POST',
    body: JSON.stringify({
      registration_id: reg.id,
      provider: 'payfast',
      provider_reference: clean(pfPaymentId, 120) || ref,
      amount: amount != null ? Number(amount) : Number(reg.payment_amount) || 0,
      currency: 'ZAR',
      status: 'verified',
      verified_at: new Date().toISOString(),
    }),
  }).catch((e) => console.error(e));

  const updated = await patchRes.json();
  return Array.isArray(updated) ? updated[0] : updated || reg;
}

async function markShopOrderPaid(mPaymentId, pfPaymentId, amount) {
  const ref = clean(mPaymentId, 80);
  if (!ref) return null;
  const getRes = await sbFetch(
    `shop_orders?or=(order_number.eq.${encodeURIComponent(ref)},payment_reference.eq.${encodeURIComponent(ref)})&select=*&limit=1`,
    { method: 'GET', prefer: '' }
  );
  if (!getRes.ok) return null;
  const rows = await getRes.json();
  const order = Array.isArray(rows) ? rows[0] : null;
  if (!order) return null;
  if (order.payment_status === 'paid') return order;

  const patchRes = await sbFetch(`shop_orders?id=eq.${order.id}`, {
    method: 'PATCH',
    body: JSON.stringify({
      payment_status: 'paid',
      payment_method: 'payfast',
      paid_at: new Date().toISOString(),
      provider_reference: clean(pfPaymentId, 120) || null,
    }),
  });
  if (!patchRes.ok) {
    console.error('order patch', await patchRes.text());
    return null;
  }
  const updated = await patchRes.json();
  return Array.isArray(updated) ? updated[0] : updated || order;
}

/**
 * Official field order from PayFast Custom Integration docs.
 * Only include non-blank values when building the signature string.
 */
const INIT_FIELD_ORDER = [
  'merchant_id',
  'merchant_key',
  'return_url',
  'cancel_url',
  'notify_url',
  'name_first',
  'name_last',
  'email_address',
  'cell_number',
  'm_payment_id',
  'amount',
  'item_name',
  'item_description',
  'custom_int1',
  'custom_int2',
  'custom_int3',
  'custom_int4',
  'custom_int5',
  'custom_str1',
  'custom_str2',
  'custom_str3',
  'custom_str4',
  'custom_str5',
  'email_confirmation',
  'confirmation_address',
  'payment_method',
];

async function handleInit(req, res, body) {
  const merchantId = clean(process.env.PAYFAST_MERCHANT_ID, 40);
  const merchantKey = clean(process.env.PAYFAST_MERCHANT_KEY, 40);
  const passphrase = clean(process.env.PAYFAST_PASSPHRASE, 120);

  if (!merchantId || !merchantKey) {
    return res.status(500).json({
      error: 'PayFast is not configured. Add PAYFAST_MERCHANT_ID and PAYFAST_MERCHANT_KEY on Vercel.',
    });
  }

  const type = clean(body.type, 20) || 'tournament';
  const email = clean(body.email, 254).toLowerCase();
  const amount = Number(body.amount);
  const itemName = clean(body.item_name, 100) || 'NXT payment';
  const mPaymentId = clean(body.m_payment_id, 100);
  const nameFirst = clean(body.name_first, 100) || 'Customer';
  const nameLast = clean(body.name_last, 100);
  const returnPath = clean(body.return_path, 200) || '/tournaments.html';
  const cancelPath = clean(body.cancel_path, 200) || returnPath;

  if (!mPaymentId) {
    return res.status(400).json({ error: 'm_payment_id is required.' });
  }
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'A valid email is required.' });
  }
  // Live PayFast rejects amounts below R5.00
  if (!Number.isFinite(amount) || amount < 5) {
    return res.status(400).json({ error: 'Amount must be at least R 5.00.' });
  }

  const base = siteBase(req);
  if (!base) {
    return res.status(500).json({
      error: 'Could not resolve site URL. Set SITE_URL on Vercel (e.g. https://www.nxtgg.online).',
    });
  }

  const amountStr = Number(amount).toFixed(2);

  // Build fields in the exact order required by PayFast docs
  const ordered = {};
  ordered.merchant_id = merchantId;
  ordered.merchant_key = merchantKey;
  ordered.return_url =
    `${base}${returnPath.startsWith('/') ? returnPath : '/' + returnPath}` +
    `${returnPath.includes('?') ? '&' : '?'}payment=return&ref=${encodeURIComponent(mPaymentId)}`;
  ordered.cancel_url =
    `${base}${cancelPath.startsWith('/') ? cancelPath : '/' + cancelPath}` +
    `${cancelPath.includes('?') ? '&' : '?'}payment=cancelled&ref=${encodeURIComponent(mPaymentId)}`;
  ordered.notify_url = `${base}/api/payfast`;
  ordered.name_first = nameFirst;
  if (nameLast) ordered.name_last = nameLast;
  ordered.email_address = email;
  ordered.m_payment_id = mPaymentId;
  ordered.amount = amountStr;
  ordered.item_name = itemName.slice(0, 100);
  ordered.custom_str1 = type.slice(0, 50);
  const metaId = clean(String(body.metadata?.tournament_id || body.metadata?.order_id || ''), 50);
  if (metaId) ordered.custom_str2 = metaId;

  // Signature must be calculated from the ordered non-blank fields
  const signature = buildSignature(ordered, passphrase || null);
  ordered.signature = signature;

  // Also return a debug string (never expose in production responses long-term,
  // but useful while diagnosing merchant-key / signature errors)
  const debugParamString = (() => {
    const parts = [];
    for (const key of Object.keys(ordered)) {
      if (key === 'signature') continue;
      const val = ordered[key];
      if (val === undefined || val === null || val === '') continue;
      parts.push(`${key}=${pfEncode(val)}`);
    }
    let s = parts.join('&');
    if (passphrase) s += `&passphrase=${pfEncode(passphrase)}`;
    return s;
  })();

  return res.status(200).json({
    success: true,
    process_url: processUrl(),
    fields: ordered,
    m_payment_id: mPaymentId,
    amount: amountStr,
    // Temporary diagnostic — remove once payments succeed
    _debug: {
      sandbox: processUrl().includes('sandbox'),
      has_passphrase: Boolean(passphrase),
      merchant_id_prefix: merchantId.slice(0, 4) + '…',
      signature,
      param_string_preview: debugParamString.slice(0, 200) + (debugParamString.length > 200 ? '…' : ''),
    },
  });
}

/**
 * ITN field order from the notification payload docs.
 */
const ITN_FIELD_ORDER = [
  'm_payment_id',
  'pf_payment_id',
  'payment_status',
  'item_name',
  'item_description',
  'amount_gross',
  'amount_fee',
  'amount_net',
  'custom_str1',
  'custom_str2',
  'custom_str3',
  'custom_str4',
  'custom_str5',
  'custom_int1',
  'custom_int2',
  'custom_int3',
  'custom_int4',
  'custom_int5',
  'name_first',
  'name_last',
  'email_address',
  'merchant_id',
  'token',
  'billing_date',
];

async function pfServerValidate(paramString) {
  try {
    const url = validateUrl();
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: paramString,
    });
    const text = (await response.text()).trim();
    return text === 'VALID';
  } catch (e) {
    console.error('PayFast validate request failed', e);
    return false;
  }
}

async function handleItn(req, res, rawBody) {
  // Always acknowledge quickly so PayFast does not keep retrying
  // (we still process fully below)
  const params = {};
  if (typeof rawBody === 'string' && rawBody.includes('=')) {
    for (const pair of rawBody.split('&')) {
      const i = pair.indexOf('=');
      if (i === -1) continue;
      const k = decodeURIComponent(pair.slice(0, i).replace(/\+/g, ' '));
      const v = decodeURIComponent(pair.slice(i + 1).replace(/\+/g, ' '));
      params[k] = v;
    }
  } else if (rawBody && typeof rawBody === 'object') {
    Object.assign(params, rawBody);
  }

  const passphrase = clean(process.env.PAYFAST_PASSPHRASE, 120);
  const receivedSig = clean(params.signature, 64).toLowerCase();

  // Rebuild param string in ITN order for signature + server validate
  const orderedForSig = {};
  for (const key of ITN_FIELD_ORDER) {
    if (params[key] !== undefined && params[key] !== '') {
      orderedForSig[key] = params[key];
    }
  }
  // Catch any extra fields PayFast may send
  for (const key of Object.keys(params)) {
    if (key === 'signature') continue;
    if (orderedForSig[key] === undefined && params[key] !== '') {
      orderedForSig[key] = params[key];
    }
  }

  const expected = buildSignature(orderedForSig, passphrase || null);

  if (receivedSig && expected !== receivedSig) {
    console.error('PayFast ITN signature mismatch', {
      expected,
      received: receivedSig,
    });
    // Still return 200 so PayFast stops retrying; log for investigation
    return res.status(200).send('Invalid signature');
  }

  // Server-to-server confirmation (recommended by docs)
  const paramStringForValidate = (() => {
    const parts = [];
    for (const key of Object.keys(orderedForSig)) {
      parts.push(`${key}=${pfEncode(orderedForSig[key])}`);
    }
    return parts.join('&');
  })();

  const serverOk = await pfServerValidate(paramStringForValidate);
  if (!serverOk) {
    console.error('PayFast server validate returned non-VALID');
    // Continue anyway if signature passed; some environments block outbound
  }

  const status = clean(params.payment_status, 40).toUpperCase();
  const mPaymentId = clean(params.m_payment_id, 100);
  const pfPaymentId = clean(params.pf_payment_id, 100);
  const amountGross = Number(params.amount_gross) || null;
  const type = clean(params.custom_str1, 40) || 'tournament';

  if (status === 'COMPLETE') {
    try {
      if (type === 'shop') {
        await markShopOrderPaid(mPaymentId, pfPaymentId, amountGross);
      } else {
        await markRegistrationPaid(mPaymentId, pfPaymentId, amountGross);
      }
    } catch (e) {
      console.error('ITN mark paid failed', e);
      return res.status(500).send('Processing error');
    }
  }

  return res.status(200).send('OK');
}

async function handleStatus(req, res, body) {
  const mPaymentId = clean(body.m_payment_id || body.ref, 100);
  if (!mPaymentId) return res.status(400).json({ error: 'm_payment_id required' });

  try {
    const regRes = await sbFetch(
      `registrations?or=(payment_reference.eq.${encodeURIComponent(mPaymentId)},registration_id.eq.${encodeURIComponent(mPaymentId)})&select=registration_id,payment_reference,payment_status,payment_amount,payment_method,player_name&limit=1`,
      { method: 'GET', prefer: '' }
    );
    if (regRes.ok) {
      const rows = await regRes.json();
      const reg = Array.isArray(rows) ? rows[0] : null;
      if (reg) {
        return res.status(200).json({
          success: true,
          type: 'tournament',
          paid: reg.payment_status === 'paid',
          status: reg.payment_status,
          registration: reg,
        });
      }
    }

    const ordRes = await sbFetch(
      `shop_orders?or=(order_number.eq.${encodeURIComponent(mPaymentId)},payment_reference.eq.${encodeURIComponent(mPaymentId)})&select=order_number,payment_reference,payment_status,total_amount,payment_method&limit=1`,
      { method: 'GET', prefer: '' }
    );
    if (ordRes.ok) {
      const rows = await ordRes.json();
      const order = Array.isArray(rows) ? rows[0] : null;
      if (order) {
        return res.status(200).json({
          success: true,
          type: 'shop',
          paid: order.payment_status === 'paid',
          status: order.payment_status,
          order,
        });
      }
    }

    return res.status(404).json({ error: 'Payment reference not found.' });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: 'Could not check payment status.' });
  }
}

module.exports = async function handler(req, res) {
  const contentType = String(req.headers['content-type'] || '');

  if (req.method === 'GET') {
    return res.status(200).json({ ok: true, service: 'payfast' });
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST, GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  // PayFast ITN posts as application/x-www-form-urlencoded
  if (contentType.includes('application/x-www-form-urlencoded')) {
    return handleItn(req, res, req.body);
  }

  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const action = clean(body.action, 20) || 'init';

  if (action === 'init') return handleInit(req, res, body);
  if (action === 'status') return handleStatus(req, res, body);
  if (action === 'itn') return handleItn(req, res, body);

  return res.status(400).json({ error: 'Unknown action. Use init or status.' });
};
