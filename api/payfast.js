/**
 * /api/payfast — PayFast only (init + ITN + status)
 * Env: PAYFAST_MERCHANT_ID, PAYFAST_MERCHANT_KEY, PAYFAST_PASSPHRASE?,
 *      PAYFAST_SANDBOX?, SITE_URL?, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
 */
const crypto = require('crypto');

function clean(v, max = 255) {
  return typeof v === 'string' ? v.trim().slice(0, max) : '';
}

function pfEncode(val) {
  return encodeURIComponent(String(val).trim()).replace(/%20/g, '+');
}

function buildSignature(fields, passphrase) {
  const parts = [];
  for (const [key, value] of Object.entries(fields)) {
    if (value === undefined || value === null || value === '') continue;
    if (key === 'signature') continue;
    parts.push(`${key}=${pfEncode(value)}`);
  }
  if (passphrase) parts.push(`passphrase=${pfEncode(passphrase)}`);
  return crypto.createHash('md5').update(parts.join('&')).digest('hex');
}

function processUrl() {
  const sandbox =
    String(process.env.PAYFAST_SANDBOX || '').toLowerCase() === 'true' ||
    process.env.PAYFAST_SANDBOX === '1';
  return sandbox
    ? 'https://sandbox.payfast.co.za/eng/process'
    : 'https://www.payfast.co.za/eng/process';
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
  const nameFirst = clean(body.name_first, 100) || 'NXT';
  const returnPath = clean(body.return_path, 200) || '/tournaments.html';
  const cancelPath = clean(body.cancel_path, 200) || returnPath;

  if (!mPaymentId) return res.status(400).json({ error: 'm_payment_id is required.' });
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'A valid email is required.' });
  }
  if (!Number.isFinite(amount) || amount < 1) {
    return res.status(400).json({ error: 'Amount must be at least R 1.00.' });
  }

  const base = siteBase(req);
  if (!base) {
    return res.status(500).json({ error: 'Could not resolve site URL. Set SITE_URL on Vercel.' });
  }

  const amountStr = amount.toFixed(2);
  const fields = {
    merchant_id: merchantId,
    merchant_key: merchantKey,
    return_url: `${base}${returnPath.startsWith('/') ? returnPath : '/' + returnPath}${returnPath.includes('?') ? '&' : '?'}payment=return&ref=${encodeURIComponent(mPaymentId)}`,
    cancel_url: `${base}${cancelPath.startsWith('/') ? cancelPath : '/' + cancelPath}${cancelPath.includes('?') ? '&' : '?'}payment=cancelled&ref=${encodeURIComponent(mPaymentId)}`,
    notify_url: `${base}/api/payfast`,
    name_first: nameFirst,
    email_address: email,
    m_payment_id: mPaymentId,
    amount: amountStr,
    item_name: itemName.slice(0, 100),
    custom_str1: type.slice(0, 50),
    custom_str2: clean(String(body.metadata?.tournament_id || body.metadata?.order_id || ''), 50),
  };
  fields.signature = buildSignature(fields, passphrase || undefined);

  return res.status(200).json({
    success: true,
    process_url: processUrl(),
    fields,
    m_payment_id: mPaymentId,
    amount: amountStr,
  });
}

async function handleItn(req, res, rawBody) {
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
  const orderedKeys = [
    'm_payment_id', 'pf_payment_id', 'payment_status', 'item_name', 'item_description',
    'amount_gross', 'amount_fee', 'amount_net',
    'custom_str1', 'custom_str2', 'custom_str3', 'custom_str4', 'custom_str5',
    'custom_int1', 'custom_int2', 'custom_int3', 'custom_int4', 'custom_int5',
    'name_first', 'name_last', 'email_address', 'merchant_id',
  ];
  const sigFields = {};
  for (const k of orderedKeys) {
    if (params[k] !== undefined && params[k] !== '') sigFields[k] = params[k];
  }
  for (const k of Object.keys(params)) {
    if (k === 'signature') continue;
    if (sigFields[k] === undefined && params[k] !== '') sigFields[k] = params[k];
  }

  const expected = buildSignature(sigFields, passphrase || undefined);
  if (receivedSig && expected !== receivedSig) {
    const alpha = {};
    Object.keys(params)
      .filter((k) => k !== 'signature' && params[k] !== '')
      .sort()
      .forEach((k) => { alpha[k] = params[k]; });
    const expected2 = buildSignature(alpha, passphrase || undefined);
    if (expected2 !== receivedSig) {
      console.error('PayFast ITN signature mismatch');
      return res.status(400).send('Invalid signature');
    }
  }

  const status = clean(params.payment_status, 40).toUpperCase();
  const mPaymentId = clean(params.m_payment_id, 100);
  const pfPaymentId = clean(params.pf_payment_id, 100);
  const amountGross = Number(params.amount_gross) || null;
  const type = clean(params.custom_str1, 40) || 'tournament';

  if (status === 'COMPLETE') {
    try {
      if (type === 'shop') await markShopOrderPaid(mPaymentId, pfPaymentId, amountGross);
      else await markRegistrationPaid(mPaymentId, pfPaymentId, amountGross);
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
          success: true, type: 'tournament', paid: reg.payment_status === 'paid',
          status: reg.payment_status, registration: reg,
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
          success: true, type: 'shop', paid: order.payment_status === 'paid',
          status: order.payment_status, order,
        });
      }
    }
    return res.status(404).json({ error: 'Payment reference not found.' });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: 'Could not check payment status.' });
  }
}

function payfastDiagnostics() {
  // Deliberately report metadata only. Never return or log credential values.
  const rawMerchantId = typeof process.env.PAYFAST_MERCHANT_ID === 'string'
    ? process.env.PAYFAST_MERCHANT_ID : '';
  const rawMerchantKey = typeof process.env.PAYFAST_MERCHANT_KEY === 'string'
    ? process.env.PAYFAST_MERCHANT_KEY : '';
  const rawPassphrase = typeof process.env.PAYFAST_PASSPHRASE === 'string'
    ? process.env.PAYFAST_PASSPHRASE : '';
  const merchantId = clean(rawMerchantId, 40);
  const merchantKey = clean(rawMerchantKey, 40);
  const passphrase = clean(rawPassphrase, 120);
  const sandbox =
    String(process.env.PAYFAST_SANDBOX || '').toLowerCase() === 'true' ||
    process.env.PAYFAST_SANDBOX === '1';

  return {
    service: 'payfast',
    environment: sandbox ? 'sandbox' : 'live',
    endpoint: processUrl(),
    merchantId: {
      present: Boolean(merchantId),
      trimmedLength: merchantId.length,
      expectedEightDigits: /^\d{8}$/.test(merchantId),
      hasOuterWhitespace: rawMerchantId !== rawMerchantId.trim(),
      hasQuoteCharacters: /[\"']/.test(rawMerchantId),
    },
    merchantKey: {
      present: Boolean(merchantKey),
      trimmedLength: merchantKey.length,
      hasOuterWhitespace: rawMerchantKey !== rawMerchantKey.trim(),
      hasQuoteCharacters: /[\"']/.test(rawMerchantKey),
      exceedsCodeLimit: rawMerchantKey.trim().length > 40,
    },
    passphrase: {
      configured: Boolean(passphrase),
      trimmedLength: passphrase.length,
      hasOuterWhitespace: rawPassphrase !== rawPassphrase.trim(),
      hasQuoteCharacters: /[\"']/.test(rawPassphrase),
    },
    credentialsLoaded: Boolean(merchantId && merchantKey),
    note: 'Credential values are intentionally never returned.',
  };
}

module.exports = async function handler(req, res) {
  const contentType = String(req.headers['content-type'] || '');
  if (req.method === 'GET') {
    let diagnostic = false;
    try {
      diagnostic = new URL(req.url, 'https://nxtgg.online').searchParams.get('diagnostic') === '1';
    } catch (_) {}
    if (diagnostic) return res.status(200).json(payfastDiagnostics());
    return res.status(200).json({ ok: true, service: 'payfast' });
  }
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST, GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }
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
