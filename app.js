/* NXT community website — shared frontend behaviours */

const SUPABASE_URL = 'https://sagmjbyrtdindecmeyil.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_gDsserZ9EnBRPNpuawZ08Q_Byy6MEfO';

const supabaseClient =
  typeof window.supabase !== 'undefined' && window.supabase.createClient
    ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
    : null;

const CART_KEY = 'nxt_cart';

function getCart() {
  try {
    const c = JSON.parse(localStorage.getItem(CART_KEY) || '[]');
    return Array.isArray(c) ? c : [];
  } catch {
    return [];
  }
  matchesTarget?.querySelectorAll('[data-match-result]').forEach((form) => {
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const button = form.querySelector('[type="submit"]');
      const values = Object.fromEntries(new FormData(form).entries());
      if (button) button.disabled = true;
      try {
        const token = await getAccessToken();
        if (!token) throw new Error('Your session expired. Sign in again.');
        const response = await fetch('/api/matches', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            action: 'submit_result',
            match_id: form.getAttribute('data-match-result'),
            player1_score: Number(values.player1_score),
            player2_score: Number(values.player2_score),
          }),
        });
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(payload.error || 'Could not submit result.');
        form.innerHTML = '<span class="muted">Submitted for review.</span>';
        notice(payload.message || 'Result submitted for review.');
      } catch (error) {
        notice(error.message || 'Could not submit result.');
        if (button) button.disabled = false;
      }
    });
  });
}

function saveCart(cart) {
  try {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
  } catch {}
  updateCartUI();
}

function addToCart(id, name, price) {
  const cart = getCart();
  const found = cart.find((i) => i.id === id);
  if (found) found.qty++;
  else cart.push({ id, name, price: Number(price), qty: 1 });
  saveCart(cart);
  notice(`${name} added to cart`);
}

function changeQty(id, delta) {
  let cart = getCart();
  const item = cart.find((i) => i.id === id);
  if (!item) return;
  item.qty += delta;
  if (item.qty <= 0) cart = cart.filter((i) => i.id !== id);
  saveCart(cart);
}

function removeFromCart(id) {
  saveCart(getCart().filter((i) => i.id !== id));
}

function cartTotal() {
  return getCart().reduce(
    (sum, i) => sum + (Number(i.price) || 0) * (Number(i.qty) || 0),
    0
  );
}

function updateCartUI() {
  const cart = getCart();
  const count = cart.reduce((s, i) => s + i.qty, 0);

  document.querySelectorAll('.cart-count').forEach((el) => {
    el.textContent = count;
    el.style.display = count ? 'flex' : 'none';
  });

  const body = document.getElementById('cart-body');
  if (body) {
    body.innerHTML = cart.length
      ? cart
          .map(
            (i) => `
      <div class="cart-item">
        <div class="cart-item-art">NXT</div>
        <div class="cart-item-info">
          <h4>${escapeHtml(i.name)}</h4>
          <div style="font-size:13px;color:var(--muted)">R ${(Number(i.price) || 0).toFixed(2)}</div>
          <div class="cart-qty">
            <button aria-label="Decrease quantity" onclick="changeQty('${safeJs(i.id)}',-1)">−</button>
            <span>${i.qty}</span>
            <button aria-label="Increase quantity" onclick="changeQty('${safeJs(i.id)}',1)">+</button>
            <button onclick="removeFromCart('${safeJs(i.id)}')" style="margin-left:auto">Remove</button>
          </div>
        </div>
      </div>`
          )
          .join('')
      : '<div class="empty-cart">Your cart is empty.<br>Go grab some NXT gear.</div>';
  }

  const total = document.getElementById('cart-total-value');
  if (total) total.textContent = 'R ' + cartTotal().toFixed(2);
  updateCheckoutSummary();
}

function updateCheckoutSummary() {
  const summary = document.getElementById('checkout-items-summary');
  const total = document.getElementById('checkout-total');
  if (!summary || !total) return;

  const cart = getCart();
  summary.innerHTML = cart.length
    ? cart
        .map(
          (i) =>
            `${i.qty}× ${escapeHtml(i.name)} — R ${(i.price * i.qty).toFixed(2)}`
        )
        .join('<br>')
    : 'Your cart is empty.';
  total.textContent = 'R ' + cartTotal().toFixed(2);
}

function openCart() {
  document.getElementById('cart-overlay')?.classList.add('open');
  document.getElementById('cart-drawer')?.classList.add('open');
  updateCartUI();
}

function closeCart() {
  document.getElementById('cart-overlay')?.classList.remove('open');
  document.getElementById('cart-drawer')?.classList.remove('open');
}

let toastTimer;
function notice(msg) {
  const t = document.getElementById('toast');
  if (!t) {
    console.info(msg);
    return;
  }
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 3200);
}

function toggleMenu() {
  document.querySelector('.hamburger')?.classList.toggle('open');
  document.getElementById('mobile-menu')?.classList.toggle('open');
  document.body.style.overflow = document
    .getElementById('mobile-menu')
    ?.classList.contains('open')
    ? 'hidden'
    : '';
}

function closeMenu() {
  document.querySelector('.hamburger')?.classList.remove('open');
  document.getElementById('mobile-menu')?.classList.remove('open');
  document.body.style.overflow = '';
}

function escapeHtml(s) {
  return String(s ?? '').replace(
    /[&<>"']/g,
    (c) =>
      ({
        '&': '&',
        '<': '<',
        '>': '>',
        '"': '"',
        "'": '&#39;',
      })[c]
  );
}

function safeExternalHref(value) {
  if (typeof value !== 'string' || !value.trim()) return '';
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url.href : '';
  } catch {
    return '';
  }
}

function safeJs(s) {
  return String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

function initRevealAnimations() {
  const els = document.querySelectorAll(
    '.hero,.stats,.section,.card,.featurebox,.product-card,.banner,.page-hero,.group-card,.sponsor-card,.form-card,.event-card'
  );
  els.forEach((el, i) => {
    el.classList.add('reveal');
    if (
      el.matches(
        '.card,.featurebox,.product-card,.group-card,.sponsor-card,.event-card'
      )
    ) {
      el.style.setProperty('--reveal-delay', `${(i % 4) * 75}ms`);
    }
  });

  if (!('IntersectionObserver' in window)) {
    els.forEach((e) => e.classList.add('is-visible'));
    return;
  }

  const obs = new IntersectionObserver(
    (entries) =>
      entries.forEach((en) => {
        if (en.isIntersecting) {
          en.target.classList.add('is-visible');
          obs.unobserve(en.target);
        }
      }),
    { threshold: 0.12, rootMargin: '0px 0px -30px 0px' }
  );
  els.forEach((e) => obs.observe(e));
}

// =====================================================
// CREATOR PROFILES — edit this object to add creators
// =====================================================
const NXT_CREATORS = {
  'teazers-0': {
    name: 'Teazers_0',
    role: 'Founder · Streamer · Community Builder',
    image: 'nxt-founder.webp',
    bio: 'A South African creator building a place where streamers, gamers and brands can grow together. Expect FC, community challenges, live moments and the work behind NXT.',
    games: ['EA SPORTS FC', 'Variety gaming', 'Community events'],
    twitch: 'https://www.twitch.tv/teazers_0',
  },
  'man0-xs': {
    name: 'Man0_xs',
    role: 'Founder · Gamer · Creator',
    image: 'founder2.webp',
    bio: 'A dedicated gamer and founder inspired by Fortnite, football games and Mortal Kombat. Focused on building communities where competition meets creativity.',
    games: ['Fortnite', 'EA SPORTS FC', 'Mortal Kombat'],
    twitch: 'https://twitch.tv/man0_xs',
  },
  'demi-diablo': {
    name: 'Demi_Diablo',
    role: 'Founder · Gamer · Creator',
    image: 'Founder3.webp',
    bio: 'A founder and creator driven by competitive gaming and community. Inspired by Fortnite, football games and Mortal Kombat, Demi_Diablo helps shape NXT as a home where competition meets creativity.',
    games: ['Fortnite', 'EA SPORTS FC', 'Mortal Kombat'],
    twitch: 'https://twitch.tv/demi_diablo',
  },
};

function initCreatorProfileLinks() {
  document.querySelectorAll('.featurebox').forEach((card) => {
    const h = card.querySelector('h3');
    if (!h || card.querySelector('.creator-profile-link, a[href^="creator.html?id="]')) return;

    const slug = h.textContent
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

    const a = document.createElement('a');
    a.className = 'button creator-profile-link';
    a.href = `creator.html?id=${encodeURIComponent(slug)}`;
    a.textContent = 'View creator profile ↗';

    const actions = card.querySelector('div[style*="display:flex"]');
    (actions || card).appendChild(a);
  });
}

async function renderCreatorProfile() {
  const root = document.getElementById('creator-profile');
  if (!root) return;

  const creatorId = new URLSearchParams(location.search).get('id') || '';
  let c = null;
  if (supabaseClient && creatorId) {
    try {
      const { data, error } = await supabaseClient
        .from('creator_profiles')
        .select('display_name,slug,bio,category,avatar_url,twitch_url,youtube_url,tiktok_url,instagram_url')
        .eq('slug', creatorId)
        .eq('verification_status', 'approved')
        .maybeSingle();
      if (error) throw error;
      if (data) {
        const avatar = safeExternalHref(data.avatar_url);
        const socials = [
          ['Twitch', data.twitch_url],
          ['YouTube', data.youtube_url],
          ['TikTok', data.tiktok_url],
          ['Instagram', data.instagram_url],
        ].map(([label, url]) => ({ label, url: safeExternalHref(url) })).filter((item) => item.url);
        root.innerHTML = `
          <div class="creator-profile-hero">
            ${avatar ? `<div class="creator-profile-image"><img src="${escapeHtml(avatar)}" alt="${escapeHtml(data.display_name)}"></div>` : ''}
            <div>
              <div class="eyebrow">APPROVED NXT CREATOR</div>
              <h1>${escapeHtml(data.display_name)}</h1>
              ${data.category ? `<p class="creator-role">${escapeHtml(data.category)}</p>` : ''}
              <p class="lead">${escapeHtml(data.bio || 'NXT community creator.')}</p>
              <div class="actions">
                ${socials.map((item) => `<a class="button outline" href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(item.label)} ↗</a>`).join('')}
                <a class="button" href="collab.html">Propose a collab</a>
              </div>
            </div>
          </div>`;
        return;
      }
    } catch (error) {
      console.error('Could not load approved creator profile:', error);
    }
  }
  c = NXT_CREATORS[creatorId];
  if (!c) {
    root.innerHTML = `
      <div class="empty-state">
        <h2>Creator not found</h2>
        <p>This profile may have moved or is not public yet.</p>
        <a class="button" href="creators.html">Back to creators</a>
      </div>`;
    return;
  }

  root.innerHTML = `
    <div class="creator-profile-hero">
      <div class="creator-profile-image">
        <img src="${c.image}" alt="${escapeHtml(c.name)}">
      </div>
      <div>
        <div class="eyebrow">OFFICIAL NXT CREATOR</div>
        <h1>${escapeHtml(c.name)}</h1>
        <p class="creator-role">${c.role}</p>
        <p class="lead">${c.bio}</p>
        <div class="creator-tags">
          ${c.games.map((g) => `<span>${g}</span>`).join('')}
        </div>
        <div class="actions">
          <a class="button" href="${c.twitch}" target="_blank" rel="noopener noreferrer">Watch on Twitch ↗</a>
          <a class="button outline" href="collab.html">Propose a collab</a>
        </div>
      </div>
    </div>`;
}

async function getUserRoles(userId) {
  if (!supabaseClient || !userId) {
    throw new Error('Unable to verify your account roles.');
  }
  const { data, error } = await supabaseClient
    .from('user_roles')
    .select('role')
    .eq('user_id', userId);
  if (error) throw error;
  return (data || []).map((row) => row.role);
}

async function playerAuthRedirect(userId) {
  const roles = await getUserRoles(userId);
  if (roles.includes('superadmin')) {
    location.href = 'admin.html';
    return;
  }

  const next = new URLSearchParams(location.search).get('next');
  if (roles.includes('player') && next && next.startsWith('/') && !next.startsWith('//') && !next.includes('\\')) {
    const destination = new URL(next, location.origin);
    if (destination.origin === location.origin) {
      location.href = destination.pathname + destination.search + destination.hash;
      return;
    }
  }

  if (roles.some((role) => ['creator', 'organiser'].includes(role))) {
    location.href = 'creator-dashboard.html';
  } else {
    location.href = 'player-dashboard.html';
  }
}

async function initCreatorAuth() {
  const form = document.getElementById('creator-auth-form');
  if (!form) return;

  const status = document.getElementById('auth-status');
  if (!supabaseClient) {
    status.textContent =
      'Supabase is not connected. Add your real project URL and public anon key in app.js to enable sign-in.';
    return;
  }

  try {
    const {
      data: { session },
    } = await supabaseClient.auth.getSession();
    if (session) status.textContent = `Signed in as ${session.user.email}.`;
  } catch (e) {
    status.textContent = 'Unable to check your session. Please refresh.';
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = form.querySelector('[name="email"]').value.trim();
    const password = form.querySelector('[name="password"]').value;
    const action = form.querySelector('[name="auth_action"]').value;
    const btn = form.querySelector('[type="submit"]');

    btn.disabled = true;
    status.textContent = 'Please wait…';

    try {
      const result =
        action === 'signup'
          ? await supabaseClient.auth.signUp({ email, password })
          : await supabaseClient.auth.signInWithPassword({ email, password });

      if (result.error) throw result.error;

      if (result.data.session) {
        const user = result.data.session.user;
        if (action === 'signup') {
          status.textContent = 'Account created. Continue by submitting a creator application…';
          setTimeout(() => (location.href = 'creator-apply.html'), 450);
        } else {
          const roles = await getUserRoles(user.id);
          if (roles.includes('superadmin')) {
            location.href = 'admin.html';
          } else if (roles.some((role) => ['creator', 'organiser'].includes(role))) {
            location.href = 'creator-dashboard.html';
          } else {
            status.textContent =
              'This account does not have creator access yet. Submit a creator application or use the player dashboard.';
          }
        }
      } else {
        status.textContent =
          action === 'signup'
            ? 'Account created. Check your email if verification is enabled, then sign in.'
            : 'Signed in successfully.';
      }
    } catch (err) {
      status.textContent = err.message || 'Unable to authenticate. Please try again.';
    } finally {
      btn.disabled = false;
    }
  });

  document.getElementById('auth-switch')?.addEventListener('click', () => {
    const signup = form.querySelector('[name="auth_action"]').value !== 'signup';
    form.querySelector('[name="auth_action"]').value = signup ? 'signup' : 'login';
    form.querySelector('[type="submit"]').textContent = signup
      ? 'Create creator account'
      : 'Sign in';
    document.getElementById('auth-switch').textContent = signup
      ? 'Already have an account? Sign in'
      : 'New to NXT? Create an account';
    document.getElementById('auth-title').textContent = signup
      ? 'Join the creator network'
      : 'Welcome back';
  });
}

async function initCreatorDashboard() {
  const root = document.getElementById('creator-dashboard');
  if (!root) return;

  if (!supabaseClient) {
    root.innerHTML = `
      <div class="dashboard-shell">
        <div class="dashboard-header">
          <div>
            <div class="eyebrow">NXT CREATOR PORTAL</div>
            <h1>Setup required</h1>
            <p class="muted">Connect the correct Supabase project URL and public anon key in app.js to enable accounts.</p>
          </div>
          <a class="button outline" href="creator-login.html">Back to login</a>
        </div>
      </div>`;
    return;
  }

  try {
    const {
      data: { session },
    } = await supabaseClient.auth.getSession();

    if (!session) {
      location.replace('creator-login.html');
      return;
    }

    const user = session.user;
    const email = user.email || '—';
    const created = user.created_at
      ? new Date(user.created_at).toLocaleDateString('en-ZA', {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
        })
      : '—';
    const lastSignIn = user.last_sign_in_at
      ? new Date(user.last_sign_in_at).toLocaleString('en-ZA', {
          dateStyle: 'medium',
          timeStyle: 'short',
        })
      : 'Just now';
    const confirmed = user.email_confirmed_at ? 'Verified' : 'Pending verification';
    const userId = user.id ? `${user.id.slice(0, 8)}…` : '—';

    root.innerHTML = `
      <div class="dashboard-shell">
        <div class="dashboard-header">
          <div>
            <div class="eyebrow">NXT CREATOR PORTAL</div>
            <h1>Welcome back.</h1>
            <p class="muted">Signed in as <strong>${escapeHtml(email)}</strong></p>
          </div>
          <div class="dashboard-actions">
            <a class="button outline" href="creators.html">Creator roster</a>
            <a class="button outline" href="collab.html">Open collab board</a>
            <button class="button" type="button" id="creator-signout">Sign out</button>
          </div>
        </div>

        <div class="dashboard-grid">
          <section class="dashboard-card">
            <h3>Account overview</h3>
            <p class="muted">Your private creator session. Public profile publishing unlocks once creator tables are live in Supabase.</p>
            <ul class="profile-list">
              <li><span>Email</span><strong>${escapeHtml(email)}</strong></li>
              <li><span>Status</span><strong>${escapeHtml(confirmed)}</strong></li>
              <li><span>Member since</span><strong>${escapeHtml(created)}</strong></li>
              <li><span>Last sign-in</span><strong>${escapeHtml(lastSignIn)}</strong></li>
              <li><span>Account ID</span><strong>${escapeHtml(userId)}</strong></li>
            </ul>
            <div class="dashboard-note">
              Profile editing, display name, social links and analytics need a <code>creator_profiles</code> table with RLS. Auth + session are already working.
            </div>
          </section>

          <section class="dashboard-card">
            <h3>Quick moves</h3>
            <p class="muted">Jump into the community while your profile tools come online.</p>
            <div class="dashboard-actions" style="flex-direction:column;align-items:stretch">
              <a class="button" href="https://discord.gg/Bxsw3Aam2" target="_blank" rel="noreferrer">Join Discord ↗</a>
              <a class="button outline" href="tournaments.html">Browse tournaments</a>
              <a class="button outline" href="shop.html">NXT Supply (coming soon)</a>
              <a class="button outline" href="sponsors.html">Brand partnerships</a>
            </div>
            <div class="dashboard-stats" style="margin-top:20px">
              <div class="dash-stat"><b>—</b><span>Collabs</span></div>
              <div class="dash-stat"><b>—</b><span>Events</span></div>
              <div class="dash-stat"><b>Live</b><span>Session</span></div>
            </div>
          </section>
        </div>
      </div>`;

    document.getElementById('creator-signout')?.addEventListener('click', async () => {
      try {
        await supabaseClient.auth.signOut();
      } finally {
        location.href = 'creator-login.html';
      }
    });
  } catch (e) {
    root.innerHTML = `
      <div class="dashboard-shell">
        <div class="dashboard-header">
          <div>
            <div class="eyebrow">NXT CREATOR PORTAL</div>
            <h1>Could not load session</h1>
            <p class="muted">Please refresh. If this keeps happening, check Supabase Auth URL config and anon key.</p>
          </div>
          <a class="button" href="creator-login.html">Back to login</a>
        </div>
      </div>`;
  }
}

function renderTournaments() {
  if (typeof tournamentTitle !== 'undefined') {
    const e = document.getElementById('tournament-title');
    if (e) e.textContent = tournamentTitle;
  }
  if (typeof tournamentSubtitle !== 'undefined') {
    const e = document.getElementById('tournament-subtitle');
    if (e) e.textContent = tournamentSubtitle;
  }

  const root = document.getElementById('groups-container');
  if (root && typeof groups !== 'undefined') {
    root.innerHTML = Object.entries(groups)
      .map(
        ([group, players]) => `
      <section class="group-card">
        <h3>Group ${group}</h3>
        <div class="table-scroll">
          <table>
            <thead>
              <tr>
                <th>#</th><th>Player</th><th>P</th><th>W</th><th>D</th><th>L</th><th>GD</th><th>Pts</th>
              </tr>
            </thead>
            <tbody>
              ${players
                .map(
                  (p) => `
                <tr>
                  <td>${p.pos}</td>
                  <td>${escapeHtml(p.player)}</td>
                  <td>${p.p}</td>
                  <td>${p.w}</td>
                  <td>${p.d}</td>
                  <td>${p.l}</td>
                  <td>${p.gd}</td>
                  <td><strong>${p.pts}</strong></td>
                </tr>`
                )
                .join('')}
            </tbody>
          </table>
        </div>
      </section>`
      )
      .join('');
  }
}

async function loadTournaments() {
  const container = document.getElementById('live-tournaments');
  if (!container) return;

  if (!supabaseClient) {
    container.innerHTML =
      '<p class="muted">Live tournament listings will appear here when the Supabase connection is configured.</p>';
    return;
  }

  try {
    // Prefer status-based open/live listings; fall back to legacy `active` column
    let data = null;
    let error = null;

    ({ data, error } = await supabaseClient
      .from('tournaments')
      .select('*')
      .in('status', ['open', 'live'])
      .order('created_at', { ascending: false }));

    if (error) {
      const legacy = await supabaseClient
        .from('tournaments')
        .select('*')
        .eq('active', true)
        .order('created_at', { ascending: false });
      data = legacy.data;
      error = legacy.error;
    }

    if (error) throw error;

    if (!data?.length) {
      container.innerHTML =
        '<p class="muted">No live tournaments right now. Check back soon.</p>';
      return;
    }

    container.innerHTML = data
      .map((t) => {
        const fee = Number(t.entry_fee) || 0;
        const feeLabel = fee >= 1 ? `R ${fee.toFixed(0)} ENTRY` : 'FREE ENTRY';
        const btnLabel = fee >= 1 ? `Register · R ${fee.toFixed(0)} ↗` : 'Register free ↗';
        const dateRaw = t.starts_at || t.event_date;
        const dateLabel = dateRaw
          ? new Date(dateRaw).toLocaleDateString('en-ZA')
          : 'Date TBA';
        return `
      <article class="event-card">
        <div class="event-status">OPEN · ${feeLabel}</div>
        <h3>${escapeHtml(t.name)}</h3>
        <p class="muted">${escapeHtml(t.format || 'Community tournament')} · ${dateLabel}</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:4px">
          <a class="button" href="tournament.html?id=${Number(t.id)}">View details ↗</a>
          <a class="button outline" href="tournaments.html#register" onclick="selectTournament(${Number(
            t.id
          )},'${safeJs(t.name)}',${fee})">${btnLabel}</a>
        </div>
      </article>`;
      })
      .join('');
  } catch (e) {
    container.innerHTML =
      '<p class="muted">Could not load live tournaments. Please try again later.</p>';
  }
}


// =====================================================
// PAYFAST (tournaments + shop) — no EFT / no proof upload
// =====================================================
function postToPayFast(processUrl, fields) {
  const form = document.createElement('form');
  form.method = 'POST';
  form.action = processUrl;
  form.style.display = 'none';
  Object.entries(fields || {}).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') return;
    const input = document.createElement('input');
    input.type = 'hidden';
    input.name = key;
    input.value = String(value);
    form.appendChild(input);
  });
  document.body.appendChild(form);
  form.submit();
}

async function startPayFastPayment({
  type,
  email,
  amount,
  item_name,
  m_payment_id,
  name_first,
  return_path,
  cancel_path,
  metadata,
}) {
  const res = await fetch('/api/payfast', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      action: 'init',
      type,
      email,
      amount,
      item_name,
      m_payment_id,
      name_first,
      return_path,
      cancel_path,
      metadata: metadata || {},
    }),
  });
  let payload = {};
  try {
    payload = await res.json();
  } catch {
    payload = {};
  }
  if (!res.ok || !payload.process_url || !payload.fields) {
    throw new Error(payload.error || 'Could not start PayFast payment.');
  }
  try {
    sessionStorage.setItem(
      'nxt_pending_payment',
      JSON.stringify({ type, m_payment_id, amount, email })
    );
  } catch {}
  postToPayFast(payload.process_url, payload.fields);
}

async function checkPaymentReturn() {
  const params = new URLSearchParams(location.search);
  const payment = params.get('payment');
  const ref = params.get('ref') || params.get('m_payment_id');
  if (payment || ref) {
    const clean = new URLSearchParams(params);
    clean.delete('payment');
    clean.delete('ref');
    clean.delete('m_payment_id');
    history.replaceState({}, '', location.pathname + (clean.toString() ? '?' + clean : ''));
  }
  if (payment === 'cancelled') {
    notice('Payment was cancelled. You can try again when ready.');
    return;
  }
  if (payment !== 'return' && !ref) return;
  if (!ref) return;

  notice('Confirming PayFast payment…');
  let paid = false;
  let last = null;
  for (let i = 0; i < 6; i++) {
    try {
      const res = await fetch('/api/payfast', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'status', m_payment_id: ref }),
      });
      last = await res.json();
      if (res.ok && last.paid) {
        paid = true;
        break;
      }
    } catch {}
    await new Promise((r) => setTimeout(r, 1500));
  }
  try {
    sessionStorage.removeItem('nxt_pending_payment');
  } catch {}
  if (paid) {
    if (last?.type === 'shop') {
      try {
        if (typeof saveCart === 'function') saveCart([]);
      } catch {}
      notice('Payment successful! Your order is confirmed.');
    } else {
      notice('Payment successful — you are registered!');
      if (typeof loadTournaments === 'function') loadTournaments();
    }
  } else {
    notice('Payment is processing. Keep your reference: ' + ref);
  }
}

function selectTournament(id, name, fee) {
  const s = document.getElementById('tournament-select');
  if (s) s.value = id;
  const n = document.getElementById('selected-tournament-name');
  if (n) n.textContent = name;
  const feeEl = document.getElementById('entry-fee-value');
  const feeNum = Number(fee) || 0;
  if (feeEl) feeEl.value = feeNum;
  const feeDisplay = document.getElementById('entry-fee-display');
  if (feeDisplay) {
    feeDisplay.textContent =
      feeNum >= 1 ? `Entry fee: R ${feeNum.toFixed(0)}` : 'Free entry';
  }

  const methodGroup = document.getElementById('payment-method-group');
  if (methodGroup) methodGroup.hidden = feeNum < 1;

  const submitBtn = document.querySelector('#registration-form [type="submit"]');
  if (submitBtn) {
    submitBtn.textContent =
      feeNum >= 1 ? `Continue · R ${feeNum.toFixed(0)} ↗` : 'Submit Registration ↗';
  }

  // Reset checkout if switching tournament mid-flow
  hideCheckoutPanel();
}

function hideCheckoutPanel() {
  const panel = document.getElementById('checkout-panel');
  if (panel) panel.hidden = true;
  const form = document.getElementById('registration-form');
  if (form) form.hidden = false;
}

function showCheckoutPanel(payload) {
  const panel = document.getElementById('checkout-panel');
  const form = document.getElementById('registration-form');
  if (!panel) return;
  if (form) form.hidden = true;
  panel.hidden = false;

  const reg = payload.registration || {};
  const status = reg.payment_status || 'awaiting_payment';
  const method = reg.payment_method || 'free';
  const amount = Number(reg.payment_amount) || 0;

  const tag = document.getElementById('checkout-status-tag');
  const title = document.getElementById('checkout-title');
  const summary = document.getElementById('checkout-summary');
  if (tag) {
    tag.textContent = statusLabel(status);
    tag.className = 'tag status-' + String(status).replace(/_/g, '-');
  }
  if (title) {
    title.textContent =
      status === 'paid'
        ? 'Registration confirmed'
        : amount >= 1
          ? 'Pay with PayFast'
          : 'You are registered';
  }
  if (summary) {
    summary.textContent =
      status === 'paid'
        ? `${reg.player_name || 'Player'} is confirmed. Keep your registration ID.`
        : amount >= 1
          ? `Pay R ${amount.toFixed(2)} via PayFast to confirm your spot.`
          : 'Free entry confirmed.';
  }

  const setText = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  };
  setText('checkout-reg-id', reg.registration_id || '—');
  setText('checkout-pay-ref', reg.payment_reference || '—');
  setText('checkout-amount', amount >= 0.01 ? 'R ' + amount.toFixed(2) : 'Free');

  const eft = document.getElementById('eft-block');
  const card = document.getElementById('card-block');
  const success = document.getElementById('success-block');
  if (eft) eft.hidden = true;
  if (card) card.hidden = true;
  if (success) success.hidden = true;

  panel.dataset.registrationId = reg.registration_id || '';
  panel.dataset.paymentReference = reg.payment_reference || '';
  panel.dataset.email = reg.email || payload.email || '';
  panel.dataset.amount = String(amount);
  panel.dataset.tournamentId = String(reg.tournament_id || '');
  panel.dataset.playerName = reg.player_name || '';
  panel.dataset.gamertag = reg.gamertag || '';

  if (status === 'paid' || method === 'free' || amount < 1) {
    if (success) success.hidden = false;
  } else if (card) {
    card.hidden = false;
    const p = card.querySelector('p');
    if (p) {
      p.textContent =
        'You will be redirected to PayFast’s secure checkout. Your spot is confirmed only after payment succeeds.';
    }
    const btn = document.getElementById('card-pay-btn');
    if (btn) btn.textContent = `Pay R ${amount.toFixed(2)} with PayFast ↗`;
  }

  panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function statusLabel(status) {
  const map = {
    awaiting_payment: 'Awaiting payment',
    payment_submitted: 'Payment submitted',
    pending_verification: 'Pending verification',
    paid: 'Paid / confirmed',
    payment_rejected: 'Payment rejected',
    cancelled: 'Cancelled',
  };
  return map[status] || status || '—';
}

async function handleRegistration(e) {
  e.preventDefault();
  const form = e.target;
  const btn = form.querySelector('[type="submit"]');
  const values = new FormData(form);
  const tournamentId = Number(values.get('tournament_id'));
  const playerName = String(values.get('player_name') || '').trim();
  const gamertag = String(values.get('gamertag') || '').trim();
  const platform = values.get('platform') || 'PC';
  const email = String(values.get('email') || '').trim().toLowerCase();
  const eaId = String(values.get('ea_id') || '').trim();
  const discord = String(values.get('discord_username') || '').trim();
  const feeInput = values.get('entry_fee');
  const entryFee = Number(
    feeInput !== null && feeInput !== ''
      ? feeInput
      : document.getElementById('entry-fee-value')?.value || 0
  );

  if (!tournamentId) {
    notice('Select a tournament first.');
    return;
  }
  if (!playerName || !gamertag) {
    notice('Name and gamertag are required.');
    return;
  }
  if (entryFee >= 1 && !email) {
    notice('Email is required for paid entry.');
    return;
  }

  const paymentMethod = entryFee >= 1 ? 'payfast' : 'free';
  if (btn) btn.disabled = true;

  try {
    const headers = { 'Content-Type': 'application/json' };
    try {
      if (typeof supabaseClient !== 'undefined' && supabaseClient) {
        const { data } = await supabaseClient.auth.getSession();
        if (data?.session?.access_token) {
          headers.Authorization = 'Bearer ' + data.session.access_token;
        }
      }
    } catch {}

    const res = await fetch('/api/registrations', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        tournament_id: tournamentId,
        player_name: playerName,
        gamertag,
        platform,
        email: email || undefined,
        ea_id: eaId || undefined,
        discord_username: discord || undefined,
        payment_method: paymentMethod,
      }),
    });
    let payload = {};
    try {
      payload = await res.json();
    } catch {
      payload = {};
    }
    if (!res.ok) throw new Error(payload.error || 'Registration failed.');

    const reg = payload.registration || {};
    if (reg.payment_status === 'paid' || paymentMethod === 'free') {
      notice(payload.message || 'Registration confirmed!');
      showCheckoutPanel(payload);
      form.reset();
      if (typeof loadTournaments === 'function') loadTournaments();
      return;
    }

    notice('Redirecting to PayFast…');
    showCheckoutPanel(payload);
    await startPayFastPayment({
      type: 'tournament',
      email: reg.email || email,
      amount: Number(reg.payment_amount) || entryFee,
      item_name: 'NXT tournament entry',
      m_payment_id: reg.payment_reference || reg.registration_id,
      name_first: (reg.player_name || playerName).split(/\s+/)[0] || 'Player',
      return_path: '/tournaments.html',
      cancel_path: '/tournaments.html',
      metadata: {
        tournament_id: tournamentId,
        registration_id: reg.registration_id,
      },
    });
  } catch (err) {
    notice(err.message || 'Registration failed. Please try again.');
  } finally {
    if (btn) btn.disabled = false;
  }
}

async function startCardPaymentFromCheckout() {
  const panel = document.getElementById('checkout-panel');
  const btn = document.getElementById('card-pay-btn');
  if (!panel) return;
  const email = panel.dataset.email;
  const amount = Number(panel.dataset.amount) || 0;
  const ref = panel.dataset.paymentReference || panel.dataset.registrationId;
  if (!email || amount < 1 || !ref) {
    notice('Missing payment details. Please start registration again.');
    return;
  }
  if (btn) btn.disabled = true;
  notice('Redirecting to PayFast…');
  try {
    await startPayFastPayment({
      type: 'tournament',
      email,
      amount,
      item_name: 'NXT tournament entry',
      m_payment_id: ref,
      name_first: (panel.dataset.playerName || 'Player').split(/\s+/)[0],
      return_path: '/tournaments.html',
      cancel_path: '/tournaments.html',
      metadata: {
        tournament_id: panel.dataset.tournamentId,
        registration_id: panel.dataset.registrationId,
      },
    });
  } catch (err) {
    notice(err.message || 'Could not start PayFast payment.');
    if (btn) btn.disabled = false;
  }
}

function initRegistrationCheckout() {
  const cardBtn = document.getElementById('card-pay-btn');
  if (cardBtn) cardBtn.addEventListener('click', startCardPaymentFromCheckout);

  const resetBtn = document.getElementById('checkout-reset-btn');
  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      hideCheckoutPanel();
      const form = document.getElementById('registration-form');
      if (form) form.reset();
      const nameEl = document.getElementById('selected-tournament-name');
      if (nameEl) nameEl.textContent = 'Select a tournament above';
      const feeDisplay = document.getElementById('entry-fee-display');
      if (feeDisplay) feeDisplay.textContent = 'Pick a tournament to see the entry fee';
      const feeEl = document.getElementById('entry-fee-value');
      if (feeEl) feeEl.value = '0';
      const methodGroup = document.getElementById('payment-method-group');
      if (methodGroup) methodGroup.hidden = true;
      const submitBtn = document.querySelector('#registration-form [type="submit"]');
      if (submitBtn) submitBtn.textContent = 'Submit Registration ↗';
    });
  }
}

// =====================================================
// INQUIRY FORMS → Vercel /api/inquiries (Resend)
// =====================================================
function initInquiryForms() {
  document.querySelectorAll('form[data-form-type]').forEach((form) => {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const formType = form.getAttribute('data-form-type');
      const btn = form.querySelector('[type="submit"]');
      const status = form.querySelector('[data-form-status]');
      const values = Object.fromEntries(new FormData(form).entries());

      if (btn) btn.disabled = true;
      if (status) status.textContent = 'Sending…';

      try {
        const res = await fetch('/api/inquiries', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ formType, data: values }),
        });

        let payload = {};
        try {
          payload = await res.json();
        } catch {
          payload = {};
        }

        if (!res.ok) {
          throw new Error(
            payload.error ||
              'Could not send your message. Please try Discord or email us directly.'
          );
        }

        form.reset();
        if (status) {
          status.textContent = payload.notification_sent
            ? formType === 'collab'
              ? 'Thanks — your collab request was received. We will review it shortly.'
              : 'Thanks — your sponsorship enquiry was received. We will get back to you.'
            : 'Your enquiry was received, but the email notification could not be sent.';
        }
        notice(
          formType === 'collab'
            ? 'Collab request sent successfully.'
            : 'Sponsorship enquiry sent successfully.'
        );
      } catch (err) {
        const msg =
          err.message ||
          'Something went wrong. Please try again or reach us on Discord.';
        if (status) status.textContent = msg;
        notice(msg);
      } finally {
        if (btn) btn.disabled = false;
      }
    });
  });
}



// =====================================================
// PLAYER AUTH + DASHBOARD + ADMIN
// =====================================================

function initPlayerAuthPage() {
  const form = document.getElementById('player-auth-form');
  if (!form || !supabaseClient) {
    const s = document.getElementById('auth-status');
    if (s) s.textContent = 'Authentication is not configured.';
    return;
  }

  let mode = new URLSearchParams(location.search).get('mode') === 'signup'
    ? 'signup'
    : 'signin';
  const setMode = (nextMode) => {
    mode = nextMode;
    document.querySelectorAll('[data-auth-mode]').forEach((button) =>
      button.classList.toggle('active', button.getAttribute('data-auth-mode') === mode)
    );
    const signupOnly = mode === 'signup';
    ['fullname-name-group', 'username-group', 'gamertag-group', 'platform-group'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.hidden = !signupOnly;
    });
    const submit = document.getElementById('auth-submit-btn');
    if (submit) submit.textContent = signupOnly ? 'Create account ↗' : 'Sign in ↗';
    const password = form.querySelector('[name="password"]');
    if (password) password.autocomplete = signupOnly ? 'new-password' : 'current-password';
  };
  document.querySelectorAll('[data-auth-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      setMode(btn.getAttribute('data-auth-mode'));
    });
  });
  setMode(mode);

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const status = document.getElementById('auth-status');
    const btn = document.getElementById('auth-submit-btn');
    const values = Object.fromEntries(new FormData(form).entries());
    const email = String(values.email || '').trim().toLowerCase();
    const password = String(values.password || '');
    if (!email || !password) {
      if (status) status.textContent = 'Email and password are required.';
      return;
    }
    if (btn) btn.disabled = true;
    if (status) status.textContent = 'Please wait…';

    try {
      if (mode === 'signup') {
        const { data, error } = await supabaseClient.auth.signUp({
          email,
          password,
          options: {
            data: {
              full_name: String(values.full_name || '').trim(),
              display_name: String(values.username || values.full_name || '').trim(),
              username: String(values.username || '').trim(),
            },
          },
        });
        if (error) throw error;

        const userId = data.user?.id;
        if (userId) {
          // Best-effort profile + player_profile (trigger may already create profile)
          await supabaseClient.from('profiles').upsert({
            id: userId,
            full_name: String(values.full_name || '').trim() || null,
            display_name:
              String(values.username || values.full_name || '').trim() || null,
            username: String(values.username || '').trim() || null,
          });
          await supabaseClient.from('player_profiles').upsert({
            user_id: userId,
            gamertag: String(values.gamertag || '').trim() || null,
            primary_platform: String(values.platform || '').trim() || null,
          });
        }

        if (status) {
          status.textContent = data.session
            ? 'Account created. Redirecting…'
            : 'Account created. Check your email to verify, then sign in.';
        }
        if (data.session) {
          await playerAuthRedirect(data.user.id);
          return;
        }
      } else {
        const { data, error } = await supabaseClient.auth.signInWithPassword({
          email,
          password,
        });
        if (error) throw error;
        await playerAuthRedirect(data.user.id);
        return;
      }
    } catch (err) {
      if (status) status.textContent = err.message || 'Authentication failed.';
      notice(err.message || 'Authentication failed.');
    } finally {
      if (btn) btn.disabled = false;
    }
  });
}

async function initPasswordResetPage() {
  const requestForm = document.getElementById('password-reset-request');
  const updateForm = document.getElementById('password-reset-update');
  const status = document.getElementById('password-reset-status');
  if (!requestForm || !updateForm) return;
  if (!supabaseClient) {
    if (status) status.textContent = 'Authentication is not configured.';
    return;
  }

  const params = new URLSearchParams(location.search);
  const emailInput = requestForm.querySelector('[name="email"]');
  if (emailInput && params.get('email')) emailInput.value = params.get('email');

  try {
    const { data, error } = await supabaseClient.auth.getSession();
    if (error) throw error;
    if (data.session && params.get('mode') === 'update') {
      requestForm.hidden = true;
      updateForm.hidden = false;
      if (status) status.textContent = 'Choose a new password for your account.';
    } else if (params.get('mode') === 'update') {
      if (status) status.textContent = 'This reset link is invalid or expired. Request a new link below.';
    }
  } catch (error) {
    if (status) status.textContent = error.message || 'Unable to verify the reset link.';
    return;
  }

  requestForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const email = String(new FormData(requestForm).get('email') || '').trim().toLowerCase();
    const button = requestForm.querySelector('[type="submit"]');
    if (button) button.disabled = true;
    if (status) status.textContent = 'Sending reset link…';
    try {
      const { error } = await supabaseClient.auth.resetPasswordForEmail(email, {
        redirectTo: `${location.origin}/reset-password.html?mode=update`,
      });
      if (error) throw error;
      if (status) status.textContent = 'If an account exists for that email, a password reset link has been sent.';
    } catch (error) {
      if (status) status.textContent = error.message || 'Unable to send a password reset link.';
    } finally {
      if (button) button.disabled = false;
    }
  });

  updateForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(updateForm).entries());
    const password = String(values.password || '');
    const confirmPassword = String(values.confirm_password || '');
    if (password.length < 6) {
      if (status) status.textContent = 'Password must be at least 6 characters.';
      return;
    }
    if (password !== confirmPassword) {
      if (status) status.textContent = 'Passwords do not match.';
      return;
    }
    const button = updateForm.querySelector('[type="submit"]');
    if (button) button.disabled = true;
    if (status) status.textContent = 'Updating password…';
    try {
      const { error } = await supabaseClient.auth.updateUser({ password });
      if (error) throw error;
      if (status) status.textContent = 'Password updated. Redirecting to sign in…';
      setTimeout(() => (location.href = 'player-login.html'), 700);
    } catch (error) {
      if (status) status.textContent = error.message || 'Unable to update your password.';
      if (button) button.disabled = false;
    }
  });
}

async function initPlayerDashboard() {
  const loading = document.getElementById('dash-loading');
  const signedOut = document.getElementById('dash-signed-out');
  const content = document.getElementById('dash-content');
  const root = document.getElementById('player-dash-root');

  if (!supabaseClient) {
    if (loading) loading.hidden = true;
    if (signedOut) {
      signedOut.hidden = false;
      const p = signedOut.querySelector('p');
      if (p) p.textContent = 'Supabase is not configured on this deployment.';
    }
    return;
  }

  let session;
  try {
    const { data, error } = await supabaseClient.auth.getSession();
    if (error) throw error;
    session = data.session;
  } catch (error) {
    if (loading) loading.hidden = true;
    if (signedOut) {
      signedOut.hidden = false;
      const p = signedOut.querySelector('p');
      if (p) p.textContent = error.message || 'Unable to check your session. Please refresh.';
    }
    return;
  }

  if (loading) loading.hidden = true;

  if (!session) {
    if (signedOut) signedOut.hidden = false;
    return;
  }

  let roles;
  try {
    roles = await getUserRoles(session.user.id);
  } catch (error) {
    if (signedOut) {
      signedOut.hidden = false;
      const p = signedOut.querySelector('p');
      if (p) p.textContent = error.message || 'Unable to verify your account access.';
    }
    return;
  }
  if (!roles.includes('player')) {
    if (roles.includes('superadmin')) {
      location.replace('admin.html');
    } else if (roles.some((role) => ['creator', 'organiser'].includes(role))) {
      location.replace('creator-dashboard.html');
    } else if (signedOut) {
      signedOut.hidden = false;
      const heading = signedOut.querySelector('h2');
      const p = signedOut.querySelector('p');
      if (heading) heading.textContent = 'Player access is unavailable';
      if (p) p.textContent = 'This account does not have the player role.';
    }
    return;
  }

  if (signedOut) signedOut.hidden = true;
  if (content) content.hidden = false;

  const user = session.user;

  const { data: profile } = await supabaseClient
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .maybeSingle();

  const { data: player } = await supabaseClient
    .from('player_profiles')
    .select('*')
    .eq('user_id', user.id)
    .maybeSingle();

  const display =
    profile?.display_name ||
    profile?.full_name ||
    profile?.username ||
    (user.email ? user.email.split('@')[0] : 'Player');
  const initial = (display || 'P').charAt(0).toUpperCase();

  const { data: regs, error: regErr } = await supabaseClient
    .from('registrations')
    .select('*, tournaments(name, format, status, entry_fee, starts_at)')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false });

  const rows = !regErr && Array.isArray(regs) ? regs : [];
  const paid = rows.filter((r) => r.payment_status === 'paid').length;
  const pending = rows.filter((r) =>
    ['awaiting_payment', 'payment_submitted', 'pending_verification'].includes(
      r.payment_status
    )
  ).length;
  const { data: openTournaments, error: tournamentsErr } = await supabaseClient
    .from('tournaments')
    .select('id, name, format, status, entry_fee, starts_at, max_players, platform')
    .in('status', ['open', 'live'])
    .order('starts_at', { ascending: true, nullsFirst: false })
    .limit(12);
  const tournamentRows =
    !tournamentsErr && Array.isArray(openTournaments) ? openTournaments : [];
  const tournamentIds = [...new Set(rows.map((r) => r.tournament_id).filter(Boolean))];
  const [standingsResult, announcementsResult, matchesResult] = await Promise.all([
    tournamentIds.length
      ? supabaseClient
          .from('tournament_standings')
          .select('tournament_id, player_name, wins, losses, draws, points, rank')
          .in('tournament_id', tournamentIds)
          .order('points', { ascending: false })
          .limit(100)
      : Promise.resolve({ data: [], error: null }),
    supabaseClient
      .from('announcements')
      .select('id, title, body, created_at, tournament_id')
      .eq('visibility', 'public')
      .order('created_at', { ascending: false })
      .limit(12),
    tournamentIds.length
      ? supabaseClient
          .from('matches')
          .select(
            'id, tournament_id, round_label, match_number, scheduled_at, status, player1_name, player2_name, player1_registration_id, player2_registration_id, player1_score, player2_score, winner_name'
          )
          .in('tournament_id', tournamentIds)
          .order('scheduled_at', { ascending: true, nullsFirst: false })
          .limit(100)
      : Promise.resolve({ data: [], error: null }),
  ]);
  const standingsRows = Array.isArray(standingsResult.data) ? standingsResult.data : [];
  const announcementRows = Array.isArray(announcementsResult.data)
    ? announcementsResult.data
    : [];
  const registrationIds = new Set(rows.map((r) => r.id));
  const playerNames = new Set(
    rows.flatMap((r) => [r.player_name, r.gamertag].filter(Boolean).map((name) => name.toLowerCase()))
  );
  const matchRows = (Array.isArray(matchesResult.data) ? matchesResult.data : []).filter(
    (match) =>
      registrationIds.has(match.player1_registration_id) ||
      registrationIds.has(match.player2_registration_id) ||
      playerNames.has(String(match.player1_name || '').toLowerCase()) ||
      playerNames.has(String(match.player2_name || '').toLowerCase())
  );
  const tournamentNames = new Map([
    ...rows.map((row) => [
      String(row.tournament_id),
      row.tournaments?.name || 'Tournament',
    ]),
    ...tournamentRows.map((row) => [String(row.id), row.name]),
  ]);

  if (!content) return;

  content.innerHTML = `
    <div class="dash-layout">
      <aside class="dash-sidebar" id="dash-sidebar">
        <div class="dash-sidebar-brand">
          <div class="dash-avatar">${escapeHtml(initial)}</div>
          <div>
            <div style="font-weight:700;font-size:13px;line-height:1.2">${escapeHtml(display)}</div>
            <span class="role-pill" style="margin-top:4px;display:inline-block">Player</span>
          </div>
        </div>

        <div class="dash-nav-label">Workspace</div>
        <button type="button" class="dash-nav-item active" data-section="overview">
          <span class="nav-icon">◆</span> Overview
        </button>
        <button type="button" class="dash-nav-item" data-section="registrations">
          <span class="nav-icon">◎</span> My registrations
          <span class="nav-badge">${rows.length}</span>
        </button>
        <button type="button" class="dash-nav-item" data-section="tournaments">
          <span class="nav-icon">▸</span> Tournaments
        </button>
        <button type="button" class="dash-nav-item" data-section="matches">
          <span class="nav-icon">⚔</span> Matches
        </button>
        <button type="button" class="dash-nav-item" data-section="leaderboards">
          <span class="nav-icon">♛</span> Leaderboards
        </button>
        <button type="button" class="dash-nav-item" data-section="announcements">
          <span class="nav-icon">◉</span> Announcements
          <span class="nav-badge">${announcementRows.length}</span>
        </button>

        <div class="dash-nav-label">Account</div>
        <button type="button" class="dash-nav-item" data-section="profile">
          <span class="nav-icon">★</span> Profile
        </button>
        <button type="button" class="dash-nav-item" data-section="settings">
          <span class="nav-icon">⚙</span> Settings
        </button>

        <div class="dash-nav-label">Explore</div>
        <a class="dash-nav-item" href="creator-dashboard.html"><span class="nav-icon">▸</span> Creator dashboard</a>
        <a class="dash-nav-item" href="shop.html"><span class="nav-icon">▸</span> NXT Supply</a>
        <a class="dash-nav-item" href="https://discord.gg/Bxsw3Aam2" target="_blank" rel="noreferrer"><span class="nav-icon">▸</span> Discord</a>

        <div class="dash-sidebar-footer">
          <button type="button" class="dash-nav-item" id="dash-signout">
            <span class="nav-icon">↩</span> Sign out
          </button>
        </div>
      </aside>

      <main class="dash-main">
        <section class="dash-section active" id="section-overview">
          <div class="dash-page-header">
            <div>
              <div class="eyebrow">PLAYER DASHBOARD</div>
              <h1>Welcome, ${escapeHtml(display)}</h1>
              <p class="muted" id="dash-email">${escapeHtml(user.email || '')}</p>
            </div>
            <a class="button" href="tournaments.html#register">Enter a tournament ↗</a>
          </div>

          <div class="dash-kpi-grid">
            <div class="dash-kpi">
              <div class="kpi-label">Registrations</div>
              <div class="kpi-value" id="stat-total">${rows.length}</div>
              <div class="kpi-sub">All time</div>
            </div>
            <div class="dash-kpi">
              <div class="kpi-label">Confirmed</div>
              <div class="kpi-value" id="stat-paid">${paid}</div>
              <div class="kpi-sub">Paid entries</div>
            </div>
            <div class="dash-kpi">
              <div class="kpi-label">Pending</div>
              <div class="kpi-value" id="stat-pending">${pending}</div>
              <div class="kpi-sub">Awaiting payment</div>
            </div>
            <div class="dash-kpi">
              <div class="kpi-label">Account</div>
                <div class="kpi-value" style="font-size:18px;padding-top:6px">${escapeHtml(profile?.account_status || 'Active')}</div>
                <div class="kpi-sub">Account status</div>
            </div>
          </div>

          <div class="dash-card">
            <div class="dash-card-header">
              <h3>Recent registrations</h3>
              <button type="button" class="outline" data-goto="registrations" style="font-size:12px;padding:8px 12px">View all</button>
            </div>
            <div id="dash-registrations-preview"></div>
          </div>
        </section>

        <section class="dash-section" id="section-tournaments">
          <div class="dash-page-header">
            <div>
              <div class="eyebrow">COMPETE</div>
              <h1>Open tournaments</h1>
              <p class="muted">Current events accepting registrations.</p>
            </div>
            <a class="button outline" href="tournaments.html">Browse all ↗</a>
          </div>
          <div id="dash-open-tournaments" class="dash-card"></div>
        </section>

        <section class="dash-section" id="section-registrations">
          <div class="dash-page-header">
            <div>
              <div class="eyebrow">MY TOURNAMENTS</div>
              <h1>Registrations</h1>
              <p class="muted">Entries linked to your account.</p>
            </div>
            <a class="button" href="tournaments.html#register">Enter another ↗</a>
          </div>
          <div id="dash-registrations" class="admin-list"></div>
        </section>

        <section class="dash-section" id="section-matches">
          <div class="dash-page-header">
            <div>
              <div class="eyebrow">YOUR FIXTURES</div>
              <h1>Matches</h1>
              <p class="muted">Fixtures and results linked to your tournament entries.</p>
            </div>
          </div>
          <div id="dash-player-matches" class="dash-card"></div>
        </section>

        <section class="dash-section" id="section-leaderboards">
          <div class="dash-page-header">
            <div>
              <div class="eyebrow">STANDINGS</div>
              <h1>Leaderboards</h1>
              <p class="muted">Standings for tournaments you have entered.</p>
            </div>
          </div>
          <div id="dash-player-leaderboards" class="dash-card"></div>
        </section>

        <section class="dash-section" id="section-announcements">
          <div class="dash-page-header">
            <div>
              <div class="eyebrow">NXT UPDATES</div>
              <h1>Announcements</h1>
              <p class="muted">Public updates from the NXT community.</p>
            </div>
          </div>
          <div id="dash-player-announcements" class="dash-card"></div>
        </section>

        <section class="dash-section" id="section-profile">
          <div class="dash-page-header">
            <div>
              <div class="eyebrow">PROFILE</div>
              <h1>Player details</h1>
              <p class="muted">Update how you appear across NXT.</p>
            </div>
          </div>
          <form id="player-profile-form" class="dash-card" style="max-width:640px">
            <div class="form-row">
              <div class="form-group">
                <label>Display name</label>
                <input type="text" name="display_name" id="profile-display-name">
              </div>
              <div class="form-group">
                <label>Username</label>
                <input type="text" name="username" id="profile-username" placeholder="unique_username">
              </div>
            </div>
            <div class="form-row">
              <div class="form-group">
                <label>Gamertag</label>
                <input type="text" name="gamertag" id="profile-gamertag">
              </div>
              <div class="form-group">
                <label>EA ID</label>
                <input type="text" name="ea_id" id="profile-ea-id">
              </div>
            </div>
            <div class="form-row">
              <div class="form-group">
                <label>Platform</label>
                <select name="platform" id="profile-platform">
                  <option value="">—</option>
                  <option>PC</option>
                  <option>PlayStation</option>
                  <option>Xbox</option>
                  <option>Mobile</option>
                </select>
              </div>
              <div class="form-group">
                <label>Discord</label>
                <input type="text" name="discord_username" id="profile-discord">
              </div>
            </div>
            <button type="submit" class="button">Save profile ↗</button>
            <p class="form-status" id="profile-status"></p>
          </form>
        </section>

        <section class="dash-section" id="section-settings">
          <div class="dash-page-header">
            <div>
              <div class="eyebrow">ACCOUNT</div>
              <h1>Settings</h1>
              <p class="muted">Manage your sign-in details and session.</p>
            </div>
          </div>
          <div class="dash-card" style="max-width:640px">
            <h3 style="margin-top:0">Update password</h3>
            <form id="player-password-form">
              <div class="form-group">
                <label for="player-new-password">New password</label>
                <input type="password" id="player-new-password" name="password" minlength="8" autocomplete="new-password" required>
              </div>
              <div class="form-group">
                <label for="player-confirm-password">Confirm new password</label>
                <input type="password" id="player-confirm-password" name="confirm_password" minlength="8" autocomplete="new-password" required>
              </div>
              <button type="submit" class="button">Update password</button>
              <p class="form-status" id="player-password-status" role="status"></p>
            </form>
          </div>
        </section>
      </main>
    </div>
  `;

  // Fill profile fields
  const setVal = (id, v) => {
    const el = document.getElementById(id);
    if (el) el.value = v || '';
  };
  setVal('profile-display-name', profile?.display_name || profile?.full_name);
  setVal('profile-username', profile?.username);
  setVal('profile-gamertag', player?.gamertag);
  setVal('profile-ea-id', player?.ea_id);
  setVal('profile-platform', player?.primary_platform);
  setVal('profile-discord', profile?.discord_username);

  function renderRegCards(targetId, limit) {
    const list = document.getElementById(targetId);
    if (!list) return;
    const slice = typeof limit === 'number' ? rows.slice(0, limit) : rows;
    if (!slice.length) {
      list.innerHTML =
        '<div class="dash-empty"><p>No tournament registrations linked to this account yet.</p><a class="button" href="tournaments.html#register">Enter a tournament ↗</a></div>';
      return;
    }
    list.innerHTML = slice
      .map((r) => {
        const t = r.tournaments || {};
        const fee = Number(r.payment_amount) || 0;
        const st = String(r.payment_status || '').toLowerCase();
        let statusClass = 'pending';
        if (st === 'paid') statusClass = 'paid';
        else if (st.includes('reject') || st === 'cancelled') statusClass = 'rejected';
        return `
        <article class="panel admin-reg-card" style="margin-bottom:12px">
          <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:flex-start;justify-content:space-between">
            <div>
              <span class="dash-status ${statusClass}">${escapeHtml(statusLabel(r.payment_status))}</span>
              <h3 style="margin:8px 0 4px;font-size:16px">${escapeHtml(t.name || 'Tournament')}</h3>
              <p class="muted" style="margin:0;font-size:13px">
                ${escapeHtml(r.gamertag || '')} · ${escapeHtml(r.platform || '')}<br>
                Ref ${escapeHtml(r.registration_id || '')} ·
                ${fee >= 0.01 ? 'R ' + fee.toFixed(2) : 'Free'} · ${escapeHtml(r.payment_method || '')}
              </p>
            </div>
            <a class="button outline" href="tournaments.html">View</a>
          </div>
        </article>`;
      })
      .join('');
  }

  renderRegCards('dash-registrations');
  renderRegCards('dash-registrations-preview', 3);

  const registrationsError = regErr
    ? `<p class="form-status" role="alert">Could not load your registrations: ${escapeHtml(regErr.message)}</p>`
    : '';
  if (registrationsError) {
    ['dash-registrations', 'dash-registrations-preview'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.insertAdjacentHTML('afterbegin', registrationsError);
    });
  }

  const tournamentList = document.getElementById('dash-open-tournaments');
  if (tournamentList) {
    tournamentList.innerHTML = tournamentsErr
      ? `<p class="form-status" role="alert">Could not load tournaments: ${escapeHtml(tournamentsErr.message)}</p>`
      : tournamentRows.length
        ? tournamentRows.map((tournament) => `
          <article class="admin-reg-card" style="margin-bottom:14px">
            <div style="display:flex;flex-wrap:wrap;gap:14px;align-items:center;justify-content:space-between">
              <div>
                <span class="dash-status open">${escapeHtml(tournament.status)}</span>
                <h3 style="margin:8px 0 4px;font-size:16px">${escapeHtml(tournament.name)}</h3>
                <p class="muted" style="margin:0;font-size:13px">
                  ${escapeHtml(tournament.format || 'Tournament')} · ${escapeHtml(tournament.platform || 'Any platform')} ·
                  ${Number(tournament.entry_fee) > 0 ? `R ${Number(tournament.entry_fee).toFixed(2)}` : 'Free entry'}
                  ${tournament.starts_at ? ` · ${escapeHtml(new Date(tournament.starts_at).toLocaleDateString())}` : ''}
                </p>
              </div>
              <a class="button outline" href="tournament.html?id=${encodeURIComponent(tournament.id)}">View event</a>
            </div>
          </article>`).join('')
        : '<div class="dash-empty"><p>There are no open tournaments right now.</p><a class="button outline" href="tournaments.html">Browse tournaments</a></div>';
  }

  const matchesTarget = document.getElementById('dash-player-matches');
  if (matchesTarget) {
    matchesTarget.innerHTML = matchesResult.error
      ? `<p class="form-status" role="alert">Could not load fixtures: ${escapeHtml(matchesResult.error.message)}</p>`
      : matchRows.length
        ? `<div class="dash-table-wrap"><table class="dash-table"><thead><tr><th>Event</th><th>Match</th><th>Fixture</th><th>Score</th><th>Status</th><th>Submit result</th></tr></thead><tbody>${matchRows.map((match) => `
          <tr>
            <td>${escapeHtml(tournamentNames.get(String(match.tournament_id)) || `Tournament ${match.tournament_id}`)}</td>
            <td>${escapeHtml(match.round_label || (match.match_number ? `Match ${match.match_number}` : 'Match'))}</td>
            <td>${escapeHtml(match.player1_name || 'TBD')} vs ${escapeHtml(match.player2_name || 'TBD')}</td>
            <td>${match.player1_score == null || match.player2_score == null ? '—' : `${Number(match.player1_score)} – ${Number(match.player2_score)}`}</td>
            <td>${escapeHtml(match.status || 'scheduled')}${match.scheduled_at ? `<br><span class="muted">${escapeHtml(new Date(match.scheduled_at).toLocaleString())}</span>` : ''}</td>
            <td>${['scheduled', 'live'].includes(match.status) &&
                (registrationIds.has(match.player1_registration_id) || registrationIds.has(match.player2_registration_id))
              ? `<form data-match-result="${escapeHtml(match.id)}" style="min-width:190px">
                  <input type="number" name="player1_score" min="0" step="1" required aria-label="Player one score" placeholder="P1 score">
                  <input type="number" name="player2_score" min="0" step="1" required aria-label="Player two score" placeholder="P2 score">
                  <button type="submit" class="button outline">Submit result</button>
                </form>`
              : '—'}</td>
          </tr>`).join('')}</tbody></table></div>`
        : rows.length
          ? '<div class="dash-empty"><p>No fixtures are published for your tournaments yet.</p></div>'
          : '<div class="dash-empty"><p>Register for a tournament to see your fixtures here.</p><a class="button" href="tournaments.html">Browse tournaments</a></div>';
  }

  const leaderboardTarget = document.getElementById('dash-player-leaderboards');
  if (leaderboardTarget) {
    leaderboardTarget.innerHTML = standingsResult.error
      ? `<p class="form-status" role="alert">Could not load standings: ${escapeHtml(standingsResult.error.message)}</p>`
      : standingsRows.length
        ? `<div class="dash-table-wrap"><table class="dash-table"><thead><tr><th>Event</th><th>Rank</th><th>Player</th><th>W</th><th>L</th><th>D</th><th>Points</th></tr></thead><tbody>${standingsRows.map((standing) => `
          <tr>
            <td>${escapeHtml(tournamentNames.get(String(standing.tournament_id)) || `Tournament ${standing.tournament_id}`)}</td>
            <td>${standing.rank == null ? '—' : Number(standing.rank)}</td>
            <td>${escapeHtml(standing.player_name)}</td>
            <td>${Number(standing.wins) || 0}</td><td>${Number(standing.losses) || 0}</td>
            <td>${Number(standing.draws) || 0}</td><td>${Number(standing.points) || 0}</td>
          </tr>`).join('')}</tbody></table></div>`
        : rows.length
          ? '<div class="dash-empty"><p>Standings are not available for your tournaments yet.</p></div>'
          : '<div class="dash-empty"><p>Enter a tournament to follow its standings.</p><a class="button" href="tournaments.html">Browse tournaments</a></div>';
  }

  const announcementsTarget = document.getElementById('dash-player-announcements');
  if (announcementsTarget) {
    announcementsTarget.innerHTML = announcementsResult.error
      ? `<p class="form-status" role="alert">Could not load announcements: ${escapeHtml(announcementsResult.error.message)}</p>`
      : announcementRows.length
        ? announcementRows.map((announcement) => `
          <article class="admin-reg-card" style="margin-bottom:14px">
            <div class="muted" style="font-size:12px">${escapeHtml(new Date(announcement.created_at).toLocaleString())}${announcement.tournament_id ? ` · ${escapeHtml(tournamentNames.get(String(announcement.tournament_id)) || `Tournament ${announcement.tournament_id}`)}` : ''}</div>
            <h3 style="margin:8px 0;font-size:16px">${escapeHtml(announcement.title)}</h3>
            <p style="white-space:pre-wrap;margin:0">${escapeHtml(announcement.body)}</p>
          </article>`).join('')
        : '<div class="dash-empty"><p>No announcements have been published yet.</p></div>';
  }

  // Nav
  const sidebar = document.getElementById('dash-sidebar');
  const toggle = document.getElementById('dash-mobile-toggle');
  if (toggle) {
    toggle.style.display = '';
    toggle.onclick = () => sidebar?.classList.toggle('open');
  }
  function showSection(id) {
    content.querySelectorAll('.dash-section').forEach((s) => s.classList.toggle('active', s.id === 'section-' + id));
    content.querySelectorAll('.dash-nav-item[data-section]').forEach((i) =>
      i.classList.toggle('active', i.getAttribute('data-section') === id)
    );
    sidebar?.classList.remove('open');
  }
  content.querySelectorAll('.dash-nav-item[data-section]').forEach((btn) => {
    btn.addEventListener('click', () => showSection(btn.getAttribute('data-section')));
  });
  content.querySelectorAll('[data-goto]').forEach((btn) => {
    btn.addEventListener('click', () => showSection(btn.getAttribute('data-goto')));
  });

  document.getElementById('dash-signout')?.addEventListener('click', async () => {
    await supabaseClient.auth.signOut();
    location.href = 'player-login.html';
  });

  const profileForm = document.getElementById('player-profile-form');
  if (profileForm) {
    profileForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const status = document.getElementById('profile-status');
      const values = Object.fromEntries(new FormData(profileForm).entries());
      if (status) status.textContent = 'Saving…';
      try {
        const { error: pErr } = await supabaseClient.from('profiles').upsert({
          id: user.id,
          display_name: String(values.display_name || '').trim() || null,
          username: String(values.username || '').trim() || null,
          discord_username: String(values.discord_username || '').trim() || null,
        });
        if (pErr) throw pErr;
        const { error: plErr } = await supabaseClient.from('player_profiles').upsert({
          user_id: user.id,
          gamertag: String(values.gamertag || '').trim() || null,
          ea_id: String(values.ea_id || '').trim() || null,
          primary_platform: String(values.platform || '').trim() || null,
        });
        if (plErr) throw plErr;
        if (status) status.textContent = 'Profile saved.';
        notice('Profile saved.');
      } catch (err) {
        if (status) status.textContent = err.message || 'Could not save profile.';
        notice(err.message || 'Could not save profile.');
      }
    });
  }

  const passwordForm = document.getElementById('player-password-form');
  passwordForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const status = document.getElementById('player-password-status');
    const password = document.getElementById('player-new-password')?.value || '';
    const confirmation = document.getElementById('player-confirm-password')?.value || '';
    if (password.length < 8) {
      if (status) status.textContent = 'Use at least 8 characters for your password.';
      return;
    }
    if (password !== confirmation) {
      if (status) status.textContent = 'Passwords do not match.';
      return;
    }
    const button = passwordForm.querySelector('[type="submit"]');
    if (button) button.disabled = true;
    if (status) status.textContent = 'Updating password…';
    try {
      const { error } = await supabaseClient.auth.updateUser({ password });
      if (error) throw error;
      passwordForm.reset();
      if (status) status.textContent = 'Password updated.';
      notice('Password updated.');
    } catch (error) {
      if (status) status.textContent = error.message || 'Could not update password.';
    } finally {
      if (button) button.disabled = false;
    }
  });
}

async function getAdminAuthHeaders() {
  if (!supabaseClient) {
    throw new Error('Supabase authentication is not configured.');
  }
  const { data, error } = await supabaseClient.auth.getSession();
  if (error) throw error;
  const token = data?.session?.access_token;
  if (!token) throw new Error('Sign in with the owner account to continue.');
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

async function initAdminAccess() {
  const gate = document.getElementById('admin-access-gate');
  if (!gate) return true;

  const message = document.getElementById('admin-access-message');
  const signInLink = document.getElementById('admin-signin-link');
  const workspace = document.getElementById('admin-control-centre');
  const signOut = document.getElementById('admin-signout');
  const accountLabel = document.getElementById('admin-session-label');
  const loginUrl = gate.getAttribute('data-login-url') || 'player-login.html';
  const deny = (text, showSignIn = false) => {
    if (message) message.textContent = text;
    if (signInLink) {
      signInLink.href = loginUrl;
      signInLink.hidden = !showSignIn;
    }
    gate.hidden = false;
    if (workspace) {
      workspace.hidden = true;
      workspace.style.display = 'none';
    }
    if (signOut) signOut.hidden = true;
    return false;
  };

  if (!supabaseClient) {
    return deny('Supabase authentication is not configured on this deployment.');
  }

  try {
    const { data, error } = await supabaseClient.auth.getSession();
    if (error) throw error;
    const session = data?.session;
    if (!session) {
      return deny('Sign in with the authorized owner account to continue.', true);
    }

    const roles = await getUserRoles(session.user.id);
    if (!roles.includes('superadmin')) {
      return deny('This account is not authorized for the Admin Control Centre.');
    }

    gate.hidden = true;
    if (workspace) {
      workspace.hidden = false;
      workspace.style.display = '';
    }
    if (signOut) {
      signOut.hidden = false;
      signOut.addEventListener('click', async () => {
        const { error: signOutError } = await supabaseClient.auth.signOut();
        if (signOutError) {
          notice(signOutError.message);
          return;
        }
        location.href = loginUrl;
      });
    }
    if (accountLabel) accountLabel.textContent = `Owner session · ${session.user.email || ''}`;
    return true;
  } catch (error) {
    return deny(error.message || 'Unable to verify owner access.');
  }
}

function initAdminPaymentsPage() {
  const loadBtn = document.getElementById('admin-load-btn');
  const exportBtn = document.getElementById('admin-export-btn');
  const list = document.getElementById('admin-list');
  const statusEl = document.getElementById('admin-status');
  let lastRows = [];

  async function load() {
    const filter = document.getElementById('admin-status-filter')?.value || '';
    if (statusEl) statusEl.textContent = 'Loading…';
    try {
      const res = await fetch('/api/admin-payments', {
        method: 'POST',
        headers: await getAdminAuthHeaders(),
        body: JSON.stringify({
          action: 'list',
          payment_status: filter || undefined,
          limit: 100,
        }),
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error || 'Load failed');
      lastRows = payload.registrations || [];
      const revAmt = Number(payload.total_confirmed_revenue) || 0;
      setText('admin-revenue', 'R ' + revAmt.toFixed(2));
      const kpiRev = document.getElementById('kpi-revenue');
      if (kpiRev) kpiRev.textContent = 'R ' + revAmt.toFixed(0);
      if (statusEl) statusEl.textContent = `${lastRows.length} registration(s)`;
      renderAdminRows(lastRows);
    } catch (err) {
      if (statusEl) statusEl.textContent = err.message || 'Failed';
      if (list) list.innerHTML = `<p class="muted">${escapeHtml(err.message || 'Failed')}</p>`;
    }
  }

  function renderAdminRows(rows) {
    if (!list) return;
    if (!rows.length) {
      list.innerHTML = '<p class="muted">No registrations for this filter.</p>';
      return;
    }
    list.innerHTML = rows
      .map((r) => {
        const tName = r.tournaments?.name || 'Tournament #' + r.tournament_id;
        const canAct = ['pending_verification', 'payment_submitted', 'awaiting_payment'].includes(
          r.payment_status
        );
        return `
      <article class="panel admin-reg-card" data-reg="${escapeHtml(r.registration_id)}">
        <div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:flex-start">
          <div>
            <div class="tag status-${String(r.payment_status || '').replace(/_/g, '-')}">${escapeHtml(statusLabel(r.payment_status))}</div>
            <h3 style="margin:8px 0 4px;font-size:16px">${escapeHtml(tName)}</h3>
            <p class="muted" style="margin:0;font-size:13px">
              ${escapeHtml(r.player_name || '')} · ${escapeHtml(r.gamertag || '')} · ${escapeHtml(r.platform || '')}<br>
              ${escapeHtml(r.email || 'no email')} · ${escapeHtml(r.payment_method || '')}<br>
              Reg ${escapeHtml(r.registration_id || '')} · Pay ${escapeHtml(r.payment_reference || '')}<br>
              R ${(Number(r.payment_amount) || 0).toFixed(2)}
            </p>
          </div>
          <div style="display:flex;flex-direction:column;gap:8px;min-width:140px">
            ${
              canAct
                ? `<button type="button" class="button" data-admin-action="approve" data-id="${escapeHtml(r.registration_id)}">Approve</button>
                   <button type="button" class="outline" data-admin-action="reject" data-id="${escapeHtml(r.registration_id)}">Reject</button>`
                : ''
            }
          </div>
        </div>
      </article>`;
      })
      .join('');

    list.querySelectorAll('[data-admin-action]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const action = btn.getAttribute('data-admin-action');
        const id = btn.getAttribute('data-id');
        btn.disabled = true;
        try {
          const res = await fetch('/api/admin-payments', {
            method: 'POST',
            headers: await getAdminAuthHeaders(),
            body: JSON.stringify({
              action,
              registration_id: id,
            }),
          });
          const payload = await res.json();
          if (!res.ok) throw new Error(payload.error || 'Action failed');
          notice(payload.message || 'Updated');
          load();
        } catch (err) {
          notice(err.message || 'Action failed');
          btn.disabled = false;
        }
      });
    });
  }

  if (loadBtn) loadBtn.addEventListener('click', load);
  if (exportBtn) {
    exportBtn.addEventListener('click', () => {
      if (!lastRows.length) {
        notice('Load registrations first.');
        return;
      }
      const headers = [
        'registration_id',
        'payment_reference',
        'player_name',
        'gamertag',
        'email',
        'platform',
        'payment_method',
        'payment_status',
        'payment_amount',
        'tournament_id',
        'created_at',
      ];
      const lines = [headers.join(',')];
      lastRows.forEach((r) => {
        lines.push(
          headers
            .map((h) => {
              const v = r[h] == null ? '' : String(r[h]);
              return `"${v.replace(/"/g, '""')}"`;
            })
            .join(',')
        );
      });
      const blob = new Blob([lines.join('\n')], { type: 'text/csv' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'nxt-registrations.csv';
      a.click();
    });
  }
}




// =====================================================
// CREATOR DASHBOARD v2 + TOURNAMENT CREATE
// =====================================================

async function getAccessToken() {
  if (!supabaseClient) return null;
  const { data } = await supabaseClient.auth.getSession();
  return data?.session?.access_token || null;
}

async function prefillRegistrationFromSession() {
  const form = document.getElementById('registration-form');
  if (!form || !supabaseClient) return;
  try {
    const { data: { session } } = await supabaseClient.auth.getSession();
    if (!session?.user) return;
    const uid = session.user.id;
    const emailInput = form.querySelector('[name="email"]');
    if (emailInput && !emailInput.value) {
      emailInput.value = session.user.email || '';
    }
    const { data: profile } = await supabaseClient
      .from('profiles')
      .select('display_name,full_name,discord_username')
      .eq('id', uid)
      .maybeSingle();
    const { data: player } = await supabaseClient
      .from('player_profiles')
      .select('gamertag,ea_id,primary_platform')
      .eq('user_id', uid)
      .maybeSingle();
    const setIfEmpty = (name, val) => {
      const el = form.querySelector(`[name="${name}"]`);
      if (el && !el.value && val) el.value = val;
    };
    setIfEmpty('player_name', profile?.full_name || profile?.display_name);
    setIfEmpty('discord_username', profile?.discord_username);
    setIfEmpty('gamertag', player?.gamertag);
    setIfEmpty('ea_id', player?.ea_id);
    if (player?.primary_platform) {
      const sel = form.querySelector('[name="platform"]');
      if (sel && !sel.value) sel.value = player.primary_platform;
    }
  } catch (e) {
    console.warn('prefill registration', e);
  }
}

async function initCreatorDashboardV2() {
  const root = document.getElementById('creator-dash-root');
  if (!root) return;

  if (!supabaseClient) {
    root.innerHTML = `<div class="panel" style="padding:28px"><p class="muted">Supabase is not configured.</p></div>`;
    return;
  }

  let session;
  try {
    const { data, error } = await supabaseClient.auth.getSession();
    if (error) throw error;
    session = data.session;
  } catch (error) {
    root.innerHTML = `<div class="panel" style="padding:28px;margin:24px 0"><p class="muted">${escapeHtml(error.message || 'Unable to check your session. Please refresh.')}</p></div>`;
    return;
  }
  if (!session) {
    root.innerHTML = `
      <div class="panel" style="padding:36px;text-align:center;margin:24px 0">
        <div class="eyebrow">CREATOR PORTAL</div>
        <h2 style="margin:10px 0">Sign in to manage tournaments</h2>
        <p class="muted">Use the creator login with your NXT account.</p>
        <a class="button" href="creator-login.html" style="margin-top:12px">Creator login ↗</a>
        <p class="muted" style="margin-top:14px;font-size:13px">Players can also use <a href="player-login.html" style="color:var(--blue2)">player login</a> — same Supabase auth.</p>
      </div>`;
    return;
  }

  const user = session.user;
  const token = session.access_token;

  const { data: profile } = await supabaseClient
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .maybeSingle();

  let roles;
  try {
    roles = await getUserRoles(user.id);
  } catch (error) {
    root.innerHTML = `<div class="panel" style="padding:28px;margin:24px 0"><p class="muted">${escapeHtml(error.message || 'Unable to verify your account access.')}</p></div>`;
    return;
  }
  if (roles.includes('superadmin')) {
    location.replace('admin.html');
    return;
  }
  const { data: creatorProfile, error: creatorProfileError } = await supabaseClient
    .from('creator_profiles')
    .select('*')
    .eq('user_id', user.id)
    .maybeSingle();
  if (creatorProfileError) {
    root.innerHTML = `<div class="panel" style="padding:28px;margin:24px 0"><p class="muted">${escapeHtml(creatorProfileError.message)}</p></div>`;
    return;
  }
  const { data: creatorApplications, error: creatorApplicationError } =
    await supabaseClient
      .from('creator_applications')
      .select('status, created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(1);
  if (creatorApplicationError) {
    root.innerHTML = `<div class="panel" style="padding:28px;margin:24px 0"><p class="muted">${escapeHtml(creatorApplicationError.message)}</p></div>`;
    return;
  }
  const creatorApplication = creatorApplications?.[0] || null;
  const hasCreatorAccess =
    roles.some((role) => ['creator', 'organiser'].includes(role)) ||
    creatorProfile?.verification_status === 'approved' ||
    Boolean(creatorApplication);
  if (!hasCreatorAccess) {
    root.innerHTML = `
      <div class="panel" style="padding:36px;text-align:center;margin:24px 0">
        <div class="eyebrow">CREATOR PORTAL</div>
        <h2 style="margin:10px 0">Creator access required</h2>
        <p class="muted">Apply to join the NXT creator network. Your creator workspace will be available after approval.</p>
        <a class="button" href="creator-apply.html" style="margin-top:12px">Apply as a creator ↗</a>
        <button type="button" class="outline" id="creator-signout-v2" style="margin:12px 0 0 8px">Sign out</button>
      </div>`;
    document.getElementById('creator-signout-v2')?.addEventListener('click', async () => {
      const { error } = await supabaseClient.auth.signOut();
      if (error) notice(error.message);
      location.href = 'player-login.html';
    });
    return;
  }

  const display =
    profile?.display_name ||
    profile?.full_name ||
    (user.email ? user.email.split('@')[0] : 'Creator');
  const initial = (display || 'C').charAt(0).toUpperCase();
  const { data: creatorOpportunities, error: opportunitiesError } =
    await supabaseClient
      .from('creator_opportunities')
      .select('id, title, opportunity_type, description, requirements, contact_url, closes_at')
      .eq('is_published', true)
      .order('created_at', { ascending: false })
      .limit(20);
  const { data: creatorCampaigns, error: campaignsError } = await supabaseClient
    .from('creator_campaigns')
    .select('id, title, description, requirements, starts_at, ends_at')
    .eq('is_published', true)
    .order('created_at', { ascending: false })
    .limit(20);
  const { data: creatorAnnouncements, error: creatorAnnouncementsError } =
    await supabaseClient
      .from('announcements')
      .select('id, title, body, created_at')
      .eq('visibility', 'public')
      .order('created_at', { ascending: false })
      .limit(12);

  root.innerHTML = `
    <div class="dash-layout">
      <aside class="dash-sidebar" id="dash-sidebar">
        <div class="dash-sidebar-brand">
          <div class="dash-avatar">${escapeHtml(initial)}</div>
          <div>
            <div style="font-weight:700;font-size:13px;line-height:1.2">${escapeHtml(display)}</div>
            <span class="role-pill" style="margin-top:4px;display:inline-block">Creator</span>
          </div>
        </div>

        <div class="dash-nav-label">Workspace</div>
        <button type="button" class="dash-nav-item active" data-section="overview">
          <span class="nav-icon">◆</span> Overview
        </button>
        <button type="button" class="dash-nav-item" data-section="tournaments">
          <span class="nav-icon">◎</span> My tournaments
        </button>
        <button type="button" class="dash-nav-item" data-section="create">
          <span class="nav-icon">＋</span> Create tournament
        </button>
        <button type="button" class="dash-nav-item" data-section="fixtures">
          <span class="nav-icon">▣</span> Fixtures
        </button>
        <button type="button" class="dash-nav-item" data-section="creator-profile">
          <span class="nav-icon">★</span> Creator profile
        </button>
        <button type="button" class="dash-nav-item" data-section="opportunities">
          <span class="nav-icon">◈</span> Opportunities
        </button>
        <button type="button" class="dash-nav-item" data-section="campaigns">
          <span class="nav-icon">✦</span> NXT campaigns
        </button>
        <button type="button" class="dash-nav-item" data-section="announcements">
          <span class="nav-icon">◉</span> Announcements
        </button>
        <button type="button" class="dash-nav-item" data-section="creator-settings">
          <span class="nav-icon">⚙</span> Settings
        </button>

        <div class="dash-nav-label">Links</div>
        <a class="dash-nav-item" href="player-dashboard.html"><span class="nav-icon">▸</span> Player dashboard</a>
        <a class="dash-nav-item" href="creators.html"><span class="nav-icon">▸</span> Creator roster</a>
        <a class="dash-nav-item" href="collab.html"><span class="nav-icon">▸</span> Collab board</a>
        <a class="dash-nav-item" href="tournaments.html"><span class="nav-icon">▸</span> Browse tournaments</a>

        <div class="dash-sidebar-footer">
          <button type="button" class="dash-nav-item" id="creator-signout-v2">
            <span class="nav-icon">↩</span> Sign out
          </button>
        </div>
      </aside>

      <main class="dash-main">
        <section class="dash-section active" id="section-overview">
          <div class="dash-page-header">
            <div>
              <div class="eyebrow">CREATOR DASHBOARD</div>
              <h1>Hey, ${escapeHtml(display)}</h1>
              <p class="muted">${escapeHtml(user.email || '')}${roles.length ? ' · ' + escapeHtml(roles.join(', ')) : ''}</p>
            </div>
          </div>

          <div class="dash-kpi-grid">
            <div class="dash-kpi">
              <div class="kpi-label">Your events</div>
              <div class="kpi-value" id="kpi-my-events">—</div>
              <div class="kpi-sub">Tournaments you organise</div>
            </div>
            <div class="dash-kpi">
              <div class="kpi-label">Open</div>
              <div class="kpi-value" id="kpi-open">—</div>
              <div class="kpi-sub">Accepting registrations</div>
            </div>
            <div class="dash-kpi">
              <div class="kpi-label">Drafts</div>
              <div class="kpi-value" id="kpi-drafts">—</div>
              <div class="kpi-sub">Not published yet</div>
            </div>
            <div class="dash-kpi">
              <div class="kpi-label">Session</div>
              <div class="kpi-value" style="font-size:18px;padding-top:6px">Live</div>
              <div class="kpi-sub">Signed in</div>
            </div>
          </div>

          <div class="dash-grid-2">
            <div class="dash-card">
              <div class="dash-card-header"><h3>Quick actions</h3></div>
              <div class="dashboard-actions" style="margin-top:0">
                <button type="button" class="button" data-goto="create">Create tournament ↗</button>
                <button type="button" class="outline" data-goto="tournaments">View my events</button>
                <button type="button" class="outline" data-goto="fixtures">Manage fixtures</button>
              </div>
            </div>
            <div class="dash-card">
              <div class="dash-card-header"><h3>Creator application</h3></div>
              <p class="muted" style="font-size:13px;margin:0;line-height:1.6">
                ${creatorApplication
                  ? `Your latest application is <strong>${escapeHtml(creatorApplication.status)}</strong>, submitted ${escapeHtml(new Date(creatorApplication.created_at).toLocaleDateString())}.`
                  : `No creator application is linked to this account.`}
              </p>
              ${creatorApplication ? '' : '<a class="button outline" href="creator-apply.html" style="margin-top:12px">Apply to join NXT</a>'}
            </div>
          </div>
        </section>

        <section class="dash-section" id="section-tournaments">
          <div class="dash-page-header">
            <div>
              <div class="eyebrow">YOUR EVENTS</div>
              <h1>Tournaments you organise</h1>
              <p class="muted">Open, close and review events you created.</p>
            </div>
            <button type="button" class="button" data-goto="create">New tournament ↗</button>
          </div>
          <div class="dash-card">
            <div id="creator-tournaments-list" class="admin-list">
              <p class="muted">Loading…</p>
            </div>
          </div>
        </section>

        <section class="dash-section" id="section-create">
          <div class="dash-page-header">
            <div>
              <div class="eyebrow">NEW COMPETITION</div>
              <h1>Create tournament</h1>
              <p class="muted">Set format, fees and publish when ready.</p>
            </div>
          </div>
          <div class="dash-card" style="max-width:720px">
            <form id="create-tournament-form">
              <div class="form-group">
                <label>Tournament name</label>
                <input name="name" required placeholder="e.g. Teazers R6 Open">
              </div>
              <div class="form-row">
                <div class="form-group">
                  <label>Game</label>
                  <select name="game_slug" id="create-game-select">
                    <option value="">Select game…</option>
                  </select>
                </div>
                <div class="form-group">
                  <label>Format</label>
                  <select name="format">
                    <option>Single elimination</option>
                    <option>Double elimination</option>
                    <option>Round robin</option>
                    <option>Groups + knockout</option>
                    <option>League</option>
                    <option>Custom</option>
                  </select>
                </div>
              </div>
              <div class="form-row">
                <div class="form-group">
                  <label>Entry fee (ZAR)</label>
                  <input type="number" name="entry_fee" min="0" step="1" value="0">
                </div>
                <div class="form-group">
                  <label>Max players</label>
                  <input type="number" name="max_players" min="2" step="1" placeholder="e.g. 32">
                </div>
              </div>
              <div class="form-row">
                <div class="form-group">
                  <label>Platform</label>
                  <select name="platform">
                    <option>PC</option>
                    <option>PlayStation</option>
                    <option>Xbox</option>
                    <option>Mobile</option>
                    <option>Cross-play</option>
                  </select>
                </div>
                <div class="form-group">
                  <label>Region</label>
                  <input name="region" placeholder="South Africa" value="South Africa">
                </div>
              </div>
              <div class="form-group">
                <label>Description</label>
                <textarea name="description" rows="3" placeholder="What players should know"></textarea>
              </div>
              <div class="form-group">
                <label>Rules (optional)</label>
                <textarea name="rules" rows="3" placeholder="Eligibility, forfeit, dispute rules"></textarea>
              </div>
              <div class="form-group">
                <label>Prize description (optional)</label>
                <input name="prize_description" placeholder="e.g. R2000 prize pool">
              </div>
              <div class="form-group">
                <label>Publish status</label>
                <select name="status">
                  <option value="draft">Save as draft</option>
                  <option value="open">Open registrations now</option>
                </select>
              </div>
              <button type="submit" class="button" style="width:100%;padding:14px">Create tournament ↗</button>
              <p class="form-status" id="create-tournament-status"></p>
            </form>
          </div>
        </section>

        <section class="dash-section" id="section-fixtures">
          <div class="dash-page-header">
            <div>
              <div class="eyebrow">MATCHES</div>
              <h1>Fixture manager</h1>
              <p class="muted">Add matches and record results for your events.</p>
            </div>
          </div>
          <div class="dash-card" id="fixture-manager" style="max-width:640px">
            <p class="muted" style="font-size:13px;margin:0 0 12px">Requires <code>fixtures.sql</code>. Select a tournament you organise.</p>
            <div class="form-group">
              <label>Tournament ID</label>
              <input type="number" id="fixture-tournament-id" placeholder="From your list">
            </div>
            <div class="form-row">
              <div class="form-group">
                <label>Player 1</label>
                <input id="fixture-p1" placeholder="Name / gamertag">
              </div>
              <div class="form-group">
                <label>Player 2</label>
                <input id="fixture-p2" placeholder="Name / gamertag">
              </div>
            </div>
            <div class="form-row">
              <div class="form-group">
                <label>Round</label>
                <input id="fixture-round" placeholder="e.g. Semi-final">
              </div>
              <div class="form-group">
                <label>Match #</label>
                <input type="number" id="fixture-num" placeholder="1">
              </div>
            </div>
            <button type="button" class="button" id="fixture-create-btn" style="width:100%">Create match ↗</button>
            <p class="form-status" id="fixture-status"></p>
            <hr style="border:0;border-top:1px solid var(--line);margin:18px 0">
            <h3 style="margin:0 0 12px;font-size:16px">Record result</h3>
            <div class="form-group"><label>Match ID</label><input id="result-match-id" placeholder="UUID from fixtures list"></div>
            <div class="form-row">
              <div class="form-group"><label>P1 score</label><input type="number" id="result-p1" value="0"></div>
              <div class="form-group"><label>P2 score</label><input type="number" id="result-p2" value="0"></div>
            </div>
            <button type="button" class="button outline" id="result-save-btn" style="width:100%">Save result ↗</button>
            <p class="form-status" id="result-status"></p>
            <hr style="border:0;border-top:1px solid var(--line);margin:18px 0">
            <h3 style="margin:0 0 12px;font-size:16px">Submitted results awaiting review</h3>
            <button type="button" class="button outline" id="fixture-load-results-btn">Load submitted results</button>
            <div class="form-status" id="fixture-review-status"></div>
            <div id="fixture-pending-results"></div>
          </div>
        </section>

        <section class="dash-section" id="section-creator-profile">
          <div class="dash-page-header">
            <div>
              <div class="eyebrow">YOUR PRESENCE</div>
              <h1>Creator profile</h1>
              <p class="muted">Manage the profile and channels attached to your account.</p>
            </div>
          </div>
          <form id="creator-profile-form" class="dash-card" style="max-width:720px">
            <div class="form-row">
              <div class="form-group">
                <label for="creator-profile-name">Display name</label>
                <input id="creator-profile-name" name="display_name" maxlength="120" required>
              </div>
              <div class="form-group">
                <label for="creator-profile-category">Category</label>
                <input id="creator-profile-category" name="category" maxlength="120">
              </div>
            </div>
            <div class="form-group">
              <label for="creator-profile-bio">Bio</label>
              <textarea id="creator-profile-bio" name="bio" rows="4" maxlength="4000"></textarea>
            </div>
            <div class="form-row">
              <div class="form-group"><label for="creator-twitch">Twitch URL</label><input id="creator-twitch" name="twitch_url" type="url" maxlength="300"></div>
              <div class="form-group"><label for="creator-youtube">YouTube URL</label><input id="creator-youtube" name="youtube_url" type="url" maxlength="300"></div>
            </div>
            <div class="form-row">
              <div class="form-group"><label for="creator-tiktok">TikTok URL</label><input id="creator-tiktok" name="tiktok_url" type="url" maxlength="300"></div>
              <div class="form-group"><label for="creator-instagram">Instagram URL</label><input id="creator-instagram" name="instagram_url" type="url" maxlength="300"></div>
            </div>
            <button type="submit" class="button">Save creator profile</button>
            <p class="form-status" id="creator-profile-status" role="status"></p>
            <p class="muted" style="font-size:12px">Application status: ${escapeHtml(creatorProfile?.verification_status || creatorApplication?.status || 'not yet approved')}</p>
          </form>
        </section>

        <section class="dash-section" id="section-opportunities">
          <div class="dash-page-header">
            <div><div class="eyebrow">GROW WITH NXT</div><h1>Partnership opportunities</h1><p class="muted">Published opportunities open to creators.</p></div>
          </div>
          <div id="creator-opportunities-list" class="dash-card"></div>
        </section>

        <section class="dash-section" id="section-campaigns">
          <div class="dash-page-header">
            <div><div class="eyebrow">CREATOR PROGRAMME</div><h1>NXT campaigns</h1><p class="muted">Campaign information published by NXT.</p></div>
          </div>
          <div id="creator-campaigns-list" class="dash-card"></div>
        </section>

        <section class="dash-section" id="section-announcements">
          <div class="dash-page-header">
            <div><div class="eyebrow">NXT UPDATES</div><h1>Announcements</h1><p class="muted">Public updates from the NXT community.</p></div>
          </div>
          <div id="creator-announcements-list" class="dash-card"></div>
        </section>

        <section class="dash-section" id="section-creator-settings">
          <div class="dash-page-header">
            <div><div class="eyebrow">ACCOUNT</div><h1>Settings</h1><p class="muted">Update your password or sign out.</p></div>
          </div>
          <div class="dash-card" style="max-width:640px">
            <h3 style="margin-top:0">Update password</h3>
            <form id="creator-password-form">
              <div class="form-group"><label for="creator-new-password">New password</label><input id="creator-new-password" name="password" type="password" minlength="8" autocomplete="new-password" required></div>
              <div class="form-group"><label for="creator-confirm-password">Confirm new password</label><input id="creator-confirm-password" name="confirm_password" type="password" minlength="8" autocomplete="new-password" required></div>
              <button type="submit" class="button">Update password</button>
              <p class="form-status" id="creator-password-status" role="status"></p>
            </form>
          </div>
        </section>
      </main>
    </div>
  `;

  // Sidebar nav
  const sidebar = document.getElementById('dash-sidebar');
  const toggle = document.getElementById('dash-mobile-toggle');
  if (toggle) {
    toggle.style.display = '';
    toggle.onclick = () => sidebar?.classList.toggle('open');
  }
  function showSection(id) {
    root.querySelectorAll('.dash-section').forEach((s) => s.classList.toggle('active', s.id === 'section-' + id));
    root.querySelectorAll('.dash-nav-item[data-section]').forEach((i) => i.classList.toggle('active', i.getAttribute('data-section') === id));
    sidebar?.classList.remove('open');
  }
  root.querySelectorAll('.dash-nav-item[data-section]').forEach((btn) => {
    btn.addEventListener('click', () => showSection(btn.getAttribute('data-section')));
  });
  root.querySelectorAll('[data-goto]').forEach((btn) => {
    btn.addEventListener('click', () => showSection(btn.getAttribute('data-goto')));
  });

  const creatorFieldValues = {
    'creator-profile-name': creatorProfile?.display_name || profile?.display_name || display,
    'creator-profile-category': creatorProfile?.category,
    'creator-profile-bio': creatorProfile?.bio,
    'creator-twitch': creatorProfile?.twitch_url,
    'creator-youtube': creatorProfile?.youtube_url,
    'creator-tiktok': creatorProfile?.tiktok_url,
    'creator-instagram': creatorProfile?.instagram_url,
  };
  Object.entries(creatorFieldValues).forEach(([id, value]) => {
    const field = document.getElementById(id);
    if (field) field.value = value || '';
  });

  function renderCreatorRecords(targetId, data, error, emptyMessage, renderItem) {
    const target = document.getElementById(targetId);
    if (!target) return;
    if (error) {
      target.innerHTML = `<p class="form-status" role="alert">Could not load data: ${escapeHtml(error.message)}</p>`;
      return;
    }
    target.innerHTML = Array.isArray(data) && data.length
      ? data.map(renderItem).join('')
      : `<div class="dash-empty"><p>${escapeHtml(emptyMessage)}</p></div>`;
  }

  renderCreatorRecords(
    'creator-opportunities-list',
    creatorOpportunities,
    opportunitiesError,
    'No published partnership or sponsorship opportunities are available right now.',
    (item) => {
      const contactUrl = safeExternalHref(item.contact_url);
      return `<article class="admin-reg-card" style="margin-bottom:14px">
        <span class="dash-status open">${escapeHtml(item.opportunity_type)}</span>
        <h3 style="margin:8px 0">${escapeHtml(item.title)}</h3>
        <p style="white-space:pre-wrap">${escapeHtml(item.description)}</p>
        ${item.requirements ? `<p class="muted" style="white-space:pre-wrap">${escapeHtml(item.requirements)}</p>` : ''}
        ${item.closes_at ? `<p class="muted">Closes ${escapeHtml(new Date(item.closes_at).toLocaleDateString())}</p>` : ''}
        ${contactUrl ? `<a class="button outline" href="${escapeHtml(contactUrl)}" target="_blank" rel="noopener noreferrer">View opportunity ↗</a>` : ''}
        ${item.contact_url && !contactUrl ? '<p class="muted">The opportunity link is unavailable because its URL is invalid.</p>' : ''}
      </article>`;
    }
  );
  renderCreatorRecords(
    'creator-campaigns-list',
    creatorCampaigns,
    campaignsError,
    'No NXT campaigns have been published yet.',
    (item) => `<article class="admin-reg-card" style="margin-bottom:14px">
      <h3 style="margin-top:0">${escapeHtml(item.title)}</h3>
      <p style="white-space:pre-wrap">${escapeHtml(item.description)}</p>
      ${item.requirements ? `<p class="muted" style="white-space:pre-wrap">${escapeHtml(item.requirements)}</p>` : ''}
      ${item.starts_at || item.ends_at ? `<p class="muted">${item.starts_at ? `Starts ${escapeHtml(new Date(item.starts_at).toLocaleDateString())}` : ''}${item.ends_at ? ` · Ends ${escapeHtml(new Date(item.ends_at).toLocaleDateString())}` : ''}</p>` : ''}
    </article>`
  );
  renderCreatorRecords(
    'creator-announcements-list',
    creatorAnnouncements,
    creatorAnnouncementsError,
    'No announcements have been published yet.',
    (item) => `<article class="admin-reg-card" style="margin-bottom:14px">
      <p class="muted" style="font-size:12px">${escapeHtml(new Date(item.created_at).toLocaleString())}</p>
      <h3>${escapeHtml(item.title)}</h3>
      <p style="white-space:pre-wrap">${escapeHtml(item.body)}</p>
    </article>`
  );

  document.getElementById('creator-signout-v2')?.addEventListener('click', async () => {
    const { error } = await supabaseClient.auth.signOut();
    if (error) {
      notice(error.message);
      return;
    }
    location.href = 'creator-login.html';
  });

  const creatorProfileForm = document.getElementById('creator-profile-form');
  creatorProfileForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const status = document.getElementById('creator-profile-status');
    const values = Object.fromEntries(new FormData(creatorProfileForm).entries());
    const slugBase = String(values.display_name || 'creator')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 50) || 'creator';
    const fields = {
      user_id: user.id,
      display_name: String(values.display_name || '').trim(),
      slug: creatorProfile?.slug || `${slugBase}-${user.id.slice(0, 6)}`,
      category: String(values.category || '').trim() || null,
      bio: String(values.bio || '').trim() || null,
      twitch_url: String(values.twitch_url || '').trim() || null,
      youtube_url: String(values.youtube_url || '').trim() || null,
      tiktok_url: String(values.tiktok_url || '').trim() || null,
      instagram_url: String(values.instagram_url || '').trim() || null,
    };
    const submit = creatorProfileForm.querySelector('[type="submit"]');
    if (submit) submit.disabled = true;
    if (status) status.textContent = 'Saving profile…';
    try {
      const { error } = await supabaseClient.from('creator_profiles').upsert(fields, {
        onConflict: 'user_id',
      });
      if (error) throw error;
      if (status) status.textContent = 'Creator profile saved.';
      notice('Creator profile saved.');
    } catch (error) {
      if (status) status.textContent = error.message || 'Could not save your profile.';
      notice(error.message || 'Could not save your profile.');
    } finally {
      if (submit) submit.disabled = false;
    }
  });

  const creatorPasswordForm = document.getElementById('creator-password-form');
  creatorPasswordForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const status = document.getElementById('creator-password-status');
    const password = document.getElementById('creator-new-password')?.value || '';
    const confirmation = document.getElementById('creator-confirm-password')?.value || '';
    if (password.length < 8 || password !== confirmation) {
      if (status) status.textContent = password.length < 8
        ? 'Use at least 8 characters for your password.'
        : 'Passwords do not match.';
      return;
    }
    const submit = creatorPasswordForm.querySelector('[type="submit"]');
    if (submit) submit.disabled = true;
    if (status) status.textContent = 'Updating password…';
    try {
      const { error } = await supabaseClient.auth.updateUser({ password });
      if (error) throw error;
      creatorPasswordForm.reset();
      if (status) status.textContent = 'Password updated.';
      notice('Password updated.');
    } catch (error) {
      if (status) status.textContent = error.message || 'Could not update password.';
    } finally {
      if (submit) submit.disabled = false;
    }
  });

  // Load games
  try {
    const gRes = await fetch('/api/tournaments', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ action: 'list_games' }),
    });
    const gPayload = await gRes.json();
    const sel = document.getElementById('create-game-select');
    if (sel && Array.isArray(gPayload.games)) {
      gPayload.games.forEach((g) => {
        const opt = document.createElement('option');
        opt.value = g.slug;
        opt.textContent = g.name;
        sel.appendChild(opt);
      });
    }
  } catch {}

  async function refreshMine() {
    const list = document.getElementById('creator-tournaments-list');
    if (!list) return;
    try {
      const res = await fetch('/api/tournaments', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ action: 'list_mine' }),
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error || 'Could not load');
      const rows = payload.tournaments || [];
      const openCount = rows.filter((t) => t.status === 'open').length;
      const draftCount = rows.filter((t) => t.status === 'draft').length;
      const setKpi = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = String(v); };
      setKpi('kpi-my-events', rows.length);
      setKpi('kpi-open', openCount);
      setKpi('kpi-drafts', draftCount);

      if (!rows.length) {
        list.innerHTML =
          '<div class="dash-empty"><p>No tournaments yet. Create one from the Create tab.</p><button type="button" class="button" data-goto="create">Create tournament ↗</button></div>';
        list.querySelector('[data-goto]')?.addEventListener('click', () => showSection('create'));
        return;
      }
      list.innerHTML = rows
        .map((t) => {
          const fee = Number(t.entry_fee) || 0;
          const st = String(t.status || 'draft').toLowerCase();
          return `
          <article class="panel admin-reg-card" style="margin-bottom:12px">
            <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between">
              <div>
                <span class="dash-status ${escapeHtml(st)}">${escapeHtml(String(t.status || 'draft').toUpperCase())}</span>
                <h3 style="margin:8px 0 4px;font-size:16px">${escapeHtml(t.name)}</h3>
                <p class="muted" style="margin:0;font-size:13px">
                  ID ${escapeHtml(String(t.id))} · ${escapeHtml(t.format || '')} ·
                  ${fee >= 0.01 ? 'R ' + fee.toFixed(2) : 'Free'} · ${escapeHtml(t.platform || '')}
                </p>
              </div>
              <div style="display:flex;gap:8px;flex-wrap:wrap">
                <a class="button outline" href="tournament.html?id=${encodeURIComponent(t.id)}">Open</a>
              </div>
            </div>
          </article>`;
        })
        .join('');
    } catch (err) {
      list.innerHTML = `<div class="dash-empty"><p>${escapeHtml(err.message || 'Could not load tournaments')}</p></div>`;
    }
  }

  await refreshMine();

  const form = document.getElementById('create-tournament-form');
  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const status = document.getElementById('create-tournament-status');
    const btn = form.querySelector('button[type="submit"]');
    const values = Object.fromEntries(new FormData(form).entries());
    if (btn) btn.disabled = true;
    if (status) status.textContent = 'Creating…';
    try {
      const res = await fetch('/api/tournaments', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          action: 'create',
          name: values.name,
          game_slug: values.game_slug || undefined,
          format: values.format,
          entry_fee: Number(values.entry_fee) || 0,
          max_players: values.max_players ? Number(values.max_players) : undefined,
          platform: values.platform,
          region: values.region,
          description: values.description,
          rules: values.rules,
          prize_description: values.prize_description,
          status: values.status || 'draft',
        }),
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error || 'Create failed');
      if (status) status.textContent = payload.message || 'Created.';
      notice(payload.message || 'Tournament created');
      form.reset();
      refreshMine();
      showSection('tournaments');
    } catch (err) {
      if (status) status.textContent = err.message || 'Failed';
      notice(err.message || 'Could not create tournament');
    } finally {
      if (btn) btn.disabled = false;
    }
  });

  // Fixture handlers (same as before)
  document.getElementById('fixture-create-btn')?.addEventListener('click', async () => {
    const status = document.getElementById('fixture-status');
    const tournament_id = document.getElementById('fixture-tournament-id')?.value;
    const p1 = document.getElementById('fixture-p1')?.value?.trim();
    const p2 = document.getElementById('fixture-p2')?.value?.trim();
    const round = document.getElementById('fixture-round')?.value?.trim();
    const match_number = document.getElementById('fixture-num')?.value;
    if (status) status.textContent = 'Creating…';
    try {
      const res = await fetch('/api/matches', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          action: 'create',
          tournament_id: tournament_id ? Number(tournament_id) : undefined,
          player1_name: p1,
          player2_name: p2,
          round_label: round,
          match_number: match_number ? Number(match_number) : undefined,
        }),
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error || 'Failed');
      if (status) status.textContent = payload.message || 'Match created.';
      notice(payload.message || 'Match created');
    } catch (err) {
      if (status) status.textContent = err.message || 'Failed';
    }
  });

  document.getElementById('result-save-btn')?.addEventListener('click', async () => {
    const status = document.getElementById('result-status');
    const match_id = document.getElementById('result-match-id')?.value?.trim();
    const p1 = document.getElementById('result-p1')?.value;
    const p2 = document.getElementById('result-p2')?.value;
    if (status) status.textContent = 'Saving…';
    try {
      const res = await fetch('/api/matches', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          action: 'update_result',
          match_id,
          player1_score: Number(p1) || 0,
          player2_score: Number(p2) || 0,
        }),
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error || 'Failed');
      if (status) status.textContent = payload.message || 'Result saved.';
      notice(payload.message || 'Result saved');
    } catch (err) {
      if (status) status.textContent = err.message || 'Failed';
    }
  });

  document.getElementById('fixture-load-results-btn')?.addEventListener('click', async () => {
    const status = document.getElementById('fixture-review-status');
    const target = document.getElementById('fixture-pending-results');
    const tournament_id = Number(document.getElementById('fixture-tournament-id')?.value);
    if (!Number.isSafeInteger(tournament_id) || tournament_id < 1) {
      if (status) status.textContent = 'Enter a valid tournament ID first.';
      return;
    }
    if (status) status.textContent = 'Loading submitted results…';
    try {
      const response = await fetch('/api/matches', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ action: 'list_results', tournament_id }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || 'Could not load results.');
      const pendingResults = (payload.results || []).filter((item) => item.status === 'pending');
      if (status) status.textContent = `${pendingResults.length} pending result(s).`;
      target.innerHTML = pendingResults.length
        ? pendingResults.map((item) => `<article class="panel" style="padding:12px;margin:10px 0">
            <p>${escapeHtml(item.matches?.round_label || `Match ${item.matches?.match_number || ''}`)} · ${escapeHtml(item.matches?.player1_name || 'P1')} vs ${escapeHtml(item.matches?.player2_name || 'P2')}</p>
            <p>Submitted score: ${Number(item.player1_score)} – ${Number(item.player2_score)}</p>
            <div class="dash-toolbar">
              <button type="button" class="button" data-result-review="approved" data-result-id="${escapeHtml(item.id)}">Approve</button>
              <button type="button" class="outline" data-result-review="rejected" data-result-id="${escapeHtml(item.id)}">Reject</button>
            </div>
          </article>`).join('')
        : '<p class="muted">No pending submissions.</p>';
      target.querySelectorAll('[data-result-review]').forEach((button) => {
        button.addEventListener('click', async () => {
          button.disabled = true;
          try {
            const review = await fetch('/api/matches', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
              body: JSON.stringify({
                action: 'review_result',
                result_id: button.getAttribute('data-result-id'),
                decision: button.getAttribute('data-result-review'),
              }),
            });
            const result = await review.json().catch(() => ({}));
            if (!review.ok) throw new Error(result.error || 'Could not review result.');
            notice(result.message || 'Result reviewed.');
            document.getElementById('fixture-load-results-btn')?.click();
          } catch (error) {
            notice(error.message || 'Could not review result.');
            button.disabled = false;
          }
        });
      });
    } catch (error) {
      if (status) status.textContent = error.message || 'Could not load results.';
      target.innerHTML = '';
    }
  });
}

// =====================================================
// TOURNAMENT DETAIL + CREATOR APPLY
// =====================================================

async function initTournamentDetailPage() {
  const root = document.getElementById('tournament-detail-root');
  if (!root) return;

  const id = Number(new URLSearchParams(location.search).get('id'));
  if (!id) {
    root.innerHTML = `<div class="panel" style="padding:28px"><p class="muted">Missing tournament id. <a href="tournaments.html" style="color:var(--blue2)">Browse tournaments</a></p></div>`;
    return;
  }

  if (!supabaseClient) {
    root.innerHTML = `<div class="panel" style="padding:28px"><p class="muted">Supabase is not configured.</p></div>`;
    return;
  }

  try {
    const { data: t, error } = await supabaseClient
      .from('tournaments')
      .select('*, games(name,slug)')
      .eq('id', id)
      .maybeSingle();

    if (error) throw error;
    if (!t) {
      root.innerHTML = `<div class="panel" style="padding:28px"><p class="muted">Tournament not found.</p><a class="button" href="tournaments.html">Back</a></div>`;
      return;
    }

    const fee = Number(t.entry_fee) || 0;
    const feeLabel = fee >= 1 ? `R ${fee.toFixed(2)}` : 'Free entry';
    const gameName = t.games?.name || t.game || 'Multi-game';
    const starts = t.starts_at
      ? new Date(t.starts_at).toLocaleString('en-ZA')
      : 'TBA';
    const closes = t.registration_closes_at
      ? new Date(t.registration_closes_at).toLocaleString('en-ZA')
      : 'Open';

    // Paid / confirmed count (best effort)
    let spots = '';
    if (t.max_players) {
      const { count } = await supabaseClient
        .from('registrations')
        .select('id', { count: 'exact', head: true })
        .eq('tournament_id', id)
        .eq('payment_status', 'paid');
      const used = count || 0;
      spots = `${used} / ${t.max_players} confirmed`;
    }

    document.title = `${t.name} — NXT`;

    root.innerHTML = `
      <div class="panel" style="padding:28px">
        <div class="tag">${escapeHtml(String(t.status || '').toUpperCase())} · ${escapeHtml(feeLabel)}</div>
        <h1 style="margin:12px 0 8px;font-size:clamp(28px,4vw,40px);letter-spacing:-.03em">${escapeHtml(t.name)}</h1>
        <p class="muted" style="margin:0 0 18px">
          ${escapeHtml(gameName)} · ${escapeHtml(t.format || 'Format TBA')}
          ${t.platform ? ' · ' + escapeHtml(t.platform) : ''}
          ${t.region ? ' · ' + escapeHtml(t.region) : ''}
        </p>

        <div class="checkout-meta" style="margin-bottom:20px">
          <div><span>Starts</span><strong>${escapeHtml(starts)}</strong></div>
          <div><span>Registration</span><strong>${escapeHtml(closes)}</strong></div>
          <div><span>Spaces</span><strong>${escapeHtml(spots || (t.max_players ? 'Max ' + t.max_players : 'Open'))}</strong></div>
        </div>

        ${
          t.description
            ? `<h3 style="margin:0 0 8px">About</h3><p style="margin:0 0 18px;line-height:1.6">${escapeHtml(t.description)}</p>`
            : ''
        }
        ${
          t.prize_description
            ? `<h3 style="margin:0 0 8px">Prizes</h3><p class="muted" style="margin:0 0 18px">${escapeHtml(t.prize_description)}</p>`
            : ''
        }
        ${
          t.rules
            ? `<h3 style="margin:0 0 8px">Rules</h3><p class="muted" style="margin:0 0 18px;white-space:pre-wrap">${escapeHtml(t.rules)}</p>`
            : ''
        }

        <div style="display:flex;gap:10px;flex-wrap:wrap">
          ${
            ['open', 'live'].includes(t.status)
              ? `<a class="button" href="tournaments.html#register" onclick="sessionStorage.setItem('nxt_select_tournament', JSON.stringify({id:${Number(t.id)},name:${JSON.stringify(t.name)},fee:${fee}}))">Register for this event ↗</a>`
              : `<span class="muted">Registration is not open.</span>`
          }
          <a class="button outline" href="tournaments.html">All tournaments</a>
          <a class="button outline" href="player-login.html">Player login</a>
        </div>
      </div>
      <div class="sectionhead" style="margin-top:32px">
        <div>
          <div class="kicker">Fixtures</div>
          <h2>Match schedule &amp; results</h2>
        </div>
      </div>
      <div id="tournament-matches" class="admin-list">
        <p class="muted">Loading fixtures…</p>
      </div>
    `;

    loadTournamentMatches(id);
  } catch (err) {
    root.innerHTML = `<div class="panel" style="padding:28px"><p class="muted">${escapeHtml(err.message || 'Could not load tournament.')}</p></div>`;
  }
}

async function loadTournamentMatches(tournamentId) {
  const box = document.getElementById('tournament-matches');
  if (!box) return;
  try {
    const res = await fetch('/api/matches', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'list', tournament_id: tournamentId }),
    });
    const payload = await res.json();
    const matches = payload.matches || [];
    if (!matches.length) {
      box.innerHTML =
        '<div class="empty-state">No fixtures published yet. Organisers can add matches from the creator dashboard after applying fixtures.sql.</div>';
      return;
    }
    box.innerHTML = matches
      .map((m) => {
        const score =
          m.status === 'completed' && m.player1_score != null
            ? `${m.player1_score} – ${m.player2_score}`
            : 'vs';
        const when = m.scheduled_at
          ? new Date(m.scheduled_at).toLocaleString('en-ZA')
          : 'Time TBA';
        return `<article class="panel admin-reg-card">
          <div class="tag">${escapeHtml(String(m.status || '').toUpperCase())}${m.round_label ? ' · ' + escapeHtml(m.round_label) : ''}</div>
          <h3 style="margin:8px 0 4px;font-size:16px">
            ${escapeHtml(m.player1_name || 'TBD')}
            <span class="muted" style="font-weight:600"> ${escapeHtml(score)} </span>
            ${escapeHtml(m.player2_name || 'TBD')}
          </h3>
          <p class="muted" style="margin:0;font-size:13px">${escapeHtml(when)}
            ${m.winner_name ? ' · Winner: ' + escapeHtml(m.winner_name) : ''}
          </p>
        </article>`;
      })
      .join('');
  } catch (err) {
    box.innerHTML = `<p class="muted">${escapeHtml(err.message || 'Could not load fixtures.')}</p>`;
  }
}

function applyPendingTournamentSelection() {
  try {
    const raw = sessionStorage.getItem('nxt_select_tournament');
    if (!raw) return;
    sessionStorage.removeItem('nxt_select_tournament');
    const t = JSON.parse(raw);
    if (t?.id) selectTournament(t.id, t.name || 'Tournament', t.fee || 0);
  } catch {}
}

async function initCreatorApplyPage() {
  const form = document.getElementById('creator-apply-form');
  if (!form) return;

  // Prefill email if signed in
  try {
    if (supabaseClient) {
      const { data: { session } } = await supabaseClient.auth.getSession();
      if (session?.user?.email) {
        const email = form.querySelector('[name="email"]');
        if (email) email.value = session.user.email;
      }
    }
  } catch {}

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const status = document.getElementById('creator-apply-status');
    const btn = form.querySelector('[type="submit"]');
    const values = Object.fromEntries(new FormData(form).entries());
    if (btn) btn.disabled = true;
    if (status) status.textContent = 'Submitting…';

    const headers = { 'Content-Type': 'application/json' };
    try {
      if (supabaseClient) {
        const { data: { session } } = await supabaseClient.auth.getSession();
        if (session?.access_token) {
          headers.Authorization = `Bearer ${session.access_token}`;
        }
      }
    } catch {}

    try {
      const res = await fetch('/api/creator-applications', {
        method: 'POST',
        headers,
        body: JSON.stringify({ action: 'apply', ...values }),
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error || 'Submit failed');
      if (status) status.textContent = payload.message || 'Submitted.';
      notice(payload.message || 'Application submitted');
      form.reset();
    } catch (err) {
      if (status) status.textContent = err.message || 'Failed';
      notice(err.message || 'Could not submit application');
    } finally {
      if (btn) btn.disabled = false;
    }
  });
}




function initAdminCreatorApplications() {
  const loadBtn = document.getElementById('admin-load-creators-btn');
  const list = document.getElementById('admin-creator-list');
  const statusEl = document.getElementById('admin-creator-status');
  if (!loadBtn || !list) return;

  async function load() {
    const filter = document.getElementById('creator-app-filter')?.value ?? 'pending';
    if (statusEl) statusEl.textContent = 'Loading…';
    try {
      const res = await fetch('/api/creator-applications', {
        method: 'POST',
        headers: await getAdminAuthHeaders(),
        body: JSON.stringify({
          action: 'list',
          status: filter || undefined,
        }),
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error || 'Load failed');
      const rows = payload.applications || [];
      if (statusEl) statusEl.textContent = `${rows.length} application(s)`;
      if (!rows.length) {
        list.innerHTML = '<p class="muted">No applications for this filter.</p>';
        return;
      }
      list.innerHTML = rows
        .map((a) => `
        <article class="panel admin-reg-card">
          <div class="tag">${escapeHtml(String(a.status || '').toUpperCase())}</div>
          <h3 style="margin:8px 0 4px;font-size:16px">${escapeHtml(a.display_name || '')}</h3>
          <p class="muted" style="margin:0;font-size:13px">
            ${escapeHtml(a.email || '')} · ${escapeHtml(a.category || '')}<br>
            ${escapeHtml(a.bio || '').slice(0, 180)}
            ${a.twitch_url ? '<br>Twitch: ' + escapeHtml(a.twitch_url) : ''}
          </p>
          ${
            a.status === 'pending'
              ? `<div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap">
                  <button type="button" class="button" data-creator-decision="approved" data-id="${escapeHtml(a.id)}">Approve</button>
                  <button type="button" class="outline" data-creator-decision="rejected" data-id="${escapeHtml(a.id)}">Reject</button>
                </div>`
              : ''
          }
        </article>`)
        .join('');

      list.querySelectorAll('[data-creator-decision]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          btn.disabled = true;
          try {
            const res2 = await fetch('/api/creator-applications', {
              method: 'POST',
              headers: await getAdminAuthHeaders(),
              body: JSON.stringify({
                action: 'review',
                application_id: btn.getAttribute('data-id'),
                decision: btn.getAttribute('data-creator-decision'),
              }),
            });
            const p = await res2.json();
            if (!res2.ok) throw new Error(p.error || 'Review failed');
            notice(p.message || 'Updated');
            load();
          } catch (err) {
            notice(err.message || 'Failed');
            btn.disabled = false;
          }
        });
      });
    } catch (err) {
      if (statusEl) statusEl.textContent = err.message || 'Failed';
      list.innerHTML = `<p class="muted">${escapeHtml(err.message || 'Failed')}</p>`;
    }
  }

  loadBtn.addEventListener('click', load);
}

function initAdminShopOrders() {
  const loadBtn = document.getElementById('admin-shop-load-btn');
  const list = document.getElementById('admin-shop-list');
  const statusEl = document.getElementById('admin-shop-status');
  if (!loadBtn || !list) return;

  async function load() {
    const filter = document.getElementById('admin-shop-status-filter')?.value || '';
    if (statusEl) statusEl.textContent = 'Loading…';
    try {
      const res = await fetch('/api/admin-shop-orders', {
        method: 'POST',
        headers: await getAdminAuthHeaders(),
        body: JSON.stringify({
          action: 'list',
          payment_status: filter || undefined,
        }),
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error || 'Load failed');
      const rows = payload.orders || [];
      const shopRev = Number(payload.revenue || 0);
      const rev = document.getElementById('admin-shop-revenue');
      if (rev) rev.textContent = 'R ' + shopRev.toFixed(2);
      const kpiShop = document.getElementById('kpi-shop-revenue');
      if (kpiShop) kpiShop.textContent = 'R ' + shopRev.toFixed(0);
      if (statusEl) statusEl.textContent = `${rows.length} order(s)`;
      if (!rows.length) {
        list.innerHTML = '<p class="muted">No shop orders for this filter.</p>';
        return;
      }
      list.innerHTML = rows
        .map((o) => {
          const items = Array.isArray(o.items)
            ? o.items
                .map((i) => `${i.qty}× ${escapeHtml(i.name || '')}`)
                .join('<br>')
            : '';
          const canReview = ['pending_verification', 'awaiting_payment'].includes(
            o.payment_status
          );
          return `
        <article class="panel admin-reg-card">
          <div class="tag">${escapeHtml(String(o.payment_status || '').toUpperCase())}</div>
          <h3 style="margin:8px 0 4px;font-size:16px">${escapeHtml(o.order_number || '')}</h3>
          <p class="muted" style="margin:0;font-size:13px">
            ${escapeHtml(o.customer_name || '')} · ${escapeHtml(o.email || '')} · ${escapeHtml(o.phone || '')}<br>
            R ${Number(o.total_amount || 0).toFixed(2)} · ${escapeHtml(o.created_at || '').slice(0, 19)}<br>
            Fulfilment: ${escapeHtml(o.fulfillment_status || 'unfulfilled')}${o.tracking_reference ? ` · Tracking: ${escapeHtml(o.tracking_reference)}` : ''}<br>
            Refund: ${escapeHtml(o.refund_status || 'not_requested')}
          </p>
          <p style="margin:10px 0 0;font-size:13px">${items}</p>
          <p class="muted" style="margin:8px 0 0;font-size:12px">${escapeHtml(o.address || '')}</p>
          ${
            o.proof_file_name
              ? `<p class="muted" style="margin:6px 0 0;font-size:12px">Proof: ${escapeHtml(o.proof_file_name)}</p>`
              : ''
          }
          <div class="form-group" style="margin-top:10px">
            <label>Internal note / reason</label>
            <input type="text" maxlength="500" data-shop-note="${escapeHtml(o.order_number)}" placeholder="Optional note">
          </div>
          ${
            canReview
              ? `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px">
                   <button type="button" class="button" data-shop-action="approve" data-order="${escapeHtml(o.order_number)}">Mark paid</button>
                   <button type="button" class="outline" data-shop-action="reject" data-order="${escapeHtml(o.order_number)}">Reject</button>
                 </div>`
              : ''
          }
          ${
            o.payment_status === 'paid' || o.payment_status === 'refunded'
              ? `<div class="dash-toolbar" style="margin-top:12px">
                  <select data-fulfillment="${escapeHtml(o.order_number)}">
                    ${['processing', 'shipped', 'delivered'].map((value) => `<option value="${value}" ${o.fulfillment_status === value ? 'selected' : ''}>${value}</option>`).join('')}
                  </select>
                  <input type="text" maxlength="120" placeholder="Tracking reference" value="${escapeHtml(o.tracking_reference || '')}" data-tracking="${escapeHtml(o.order_number)}">
                  <button type="button" class="button outline" data-shop-action="fulfil" data-order="${escapeHtml(o.order_number)}">Update fulfilment</button>
                  <select data-refund="${escapeHtml(o.order_number)}">
                    ${['requested', 'approved', 'rejected', 'refunded'].map((value) => `<option value="${value}" ${o.refund_status === value ? 'selected' : ''}>Refund: ${value}</option>`).join('')}
                  </select>
                  <button type="button" class="outline" data-shop-action="refund" data-order="${escapeHtml(o.order_number)}">Update refund</button>
                </div>
                <p class="muted" style="font-size:11px">Only mark refunded after the funds have actually been returned.</p>`
              : ''
          }
        </article>`;
        })
        .join('');

      list.querySelectorAll('[data-shop-action]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const action = btn.getAttribute('data-shop-action');
          const order_number = btn.getAttribute('data-order');
          if (!order_number) return;
          const note = document.querySelector(`[data-shop-note="${CSS.escape(order_number)}"]`)?.value || '';
          const fulfillment_status = document.querySelector(`[data-fulfillment="${CSS.escape(order_number)}"]`)?.value;
          const tracking_reference = document.querySelector(`[data-tracking="${CSS.escape(order_number)}"]`)?.value;
          const refund_status = document.querySelector(`[data-refund="${CSS.escape(order_number)}"]`)?.value;
          btn.disabled = true;
          try {
            const res2 = await fetch('/api/admin-shop-orders', {
              method: 'POST',
              headers: await getAdminAuthHeaders(),
              body: JSON.stringify({
                action,
                order_number,
                note,
                fulfillment_status,
                tracking_reference,
                refund_status,
              }),
            });
            const p2 = await res2.json();
            if (!res2.ok) throw new Error(p2.error || 'Action failed');
            notice(p2.message || 'Updated');
            load();
          } catch (err) {
            notice(err.message || 'Action failed');
            btn.disabled = false;
          }
        });
      });
    } catch (err) {
      if (statusEl) statusEl.textContent = err.message || 'Load failed';
    }
  }

  loadBtn.addEventListener('click', load);
}

function initAdminPlatform() {
  const listApi = async (body) => {
    const response = await fetch('/api/admin-platform', {
      method: 'POST',
      headers: await getAdminAuthHeaders(),
      body: JSON.stringify(body),
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.error || 'Admin request failed.');
    return payload;
  };

  function bindList(buttonId, statusId, targetId, action, resultKey, render) {
    const button = document.getElementById(buttonId);
    const status = document.getElementById(statusId);
    const target = document.getElementById(targetId);
    if (!button || !target) return;
    button.addEventListener('click', async () => {
      button.disabled = true;
      if (status) status.textContent = 'Loading…';
      target.innerHTML = '<p class="muted">Loading…</p>';
      try {
        const payload = await listApi({ action });
        const rows = payload[resultKey];
        if (!Array.isArray(rows) || !rows.length) {
          target.innerHTML = '<div class="dash-empty"><p>No records found.</p></div>';
          if (status) status.textContent = '0 records';
          return;
        }
        target.innerHTML = rows.map(render).join('');
        if (status) status.textContent = `${rows.length} record(s)`;
      } catch (error) {
        if (status) status.textContent = error.message || 'Could not load records.';
        target.innerHTML = `<p class="form-status" role="alert">${escapeHtml(error.message || 'Could not load records.')}</p>`;
      } finally {
        button.disabled = false;
      }
    });
  }

  bindList('admin-load-roster', 'admin-roster-status', 'admin-roster-list', 'list_creators', 'creators', (creator) => {
    const links = [
      ['Twitch', creator.twitch_url],
      ['YouTube', creator.youtube_url],
      ['TikTok', creator.tiktok_url],
      ['Instagram', creator.instagram_url],
    ].map(([label, value]) => {
      const href = safeExternalHref(value);
      return href ? `<a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">${label}</a>` : '';
    }).filter(Boolean).join(' · ');
    return `<article class="panel admin-reg-card" style="margin-bottom:12px">
      <span class="dash-status ${creator.verification_status === 'approved' ? 'approved' : 'pending'}">${escapeHtml(creator.verification_status)}</span>
      <h3>${escapeHtml(creator.display_name)}</h3>
      <p class="muted">${escapeHtml(creator.category || 'Creator')} · ${escapeHtml(creator.slug || '')}<br>User ${escapeHtml(creator.user_id)}</p>
      <p>${links}</p>
    </article>`;
  });

  bindList('admin-load-matches', 'admin-matches-status', 'admin-matches-list', 'list_matches', 'matches', (match) => `
    <article class="panel admin-reg-card" style="margin-bottom:12px">
      <span class="dash-status ${match.status === 'completed' ? 'approved' : 'pending'}">${escapeHtml(match.status)}</span>
      <h3>${escapeHtml(match.round_label || (match.match_number ? `Match ${match.match_number}` : 'Match'))}</h3>
      <p class="muted">${escapeHtml(match.player1_name || 'TBD')} vs ${escapeHtml(match.player2_name || 'TBD')} · Tournament ${escapeHtml(match.tournament_id)}</p>
      <p>${match.player1_score == null || match.player2_score == null ? 'No result recorded' : `${Number(match.player1_score)} – ${Number(match.player2_score)}`}</p>
    </article>`);

  bindList('admin-load-activity', 'admin-activity-status', 'admin-activity-list', 'list_activity', 'activity', (event) => `
    <article class="panel admin-reg-card" style="margin-bottom:10px">
      <strong>${escapeHtml(event.action)}</strong>
      <p class="muted" style="margin:5px 0">${escapeHtml(event.entity_type || '')} ${escapeHtml(event.entity_id || '')} · ${escapeHtml(new Date(event.created_at).toLocaleString())}</p>
      <pre style="white-space:pre-wrap;overflow-wrap:anywhere">${escapeHtml(JSON.stringify(event.meta || {}, null, 2))}</pre>
    </article>`);

  bindList('admin-load-players', 'admin-players-status', 'admin-players-list', 'list_players', 'players', (player) => `
    <article class="panel admin-reg-card" style="margin-bottom:12px">
      <h3>${escapeHtml(player.display_name || player.full_name || player.username || 'Player')}</h3>
      <p class="muted">${escapeHtml(player.email || '')} · ${escapeHtml(player.account_status)}<br>${escapeHtml((player.roles || []).join(', ') || 'No roles')}</p>
      <div class="dash-toolbar">
        <select aria-label="Role to modify" data-role-select="${escapeHtml(player.id)}">
          <option value="player">Player</option><option value="creator">Creator</option>
          <option value="organiser">Organiser</option><option value="moderator">Moderator</option>
        </select>
        <select aria-label="Grant or revoke role" data-role-operation="${escapeHtml(player.id)}">
          <option value="grant">Grant</option><option value="revoke">Revoke</option>
        </select>
        <button type="button" class="button outline" data-role-save="${escapeHtml(player.id)}">Apply role change</button>
      </div>
    </article>`);

  document.getElementById('admin-players-list')?.addEventListener('click', async (event) => {
    const button = event.target.closest('[data-role-save]');
    if (!button) return;
    const userId = button.getAttribute('data-role-save');
    const role = document.querySelector(`[data-role-select="${userId}"]`)?.value;
    const operation = document.querySelector(`[data-role-operation="${userId}"]`)?.value;
    button.disabled = true;
    try {
      const result = await listApi({ action: 'set_role', user_id: userId, role, operation });
      notice(result.message || 'Role updated.');
      document.getElementById('admin-load-players')?.click();
    } catch (error) {
      notice(error.message || 'Could not update role.');
      button.disabled = false;
    }
  });

  const tournamentButton = document.getElementById('admin-load-tournaments');
  tournamentButton?.addEventListener('click', async () => {
    const status = document.getElementById('admin-tournaments-status');
    const target = document.getElementById('admin-tournaments-list');
    tournamentButton.disabled = true;
    if (status) status.textContent = 'Loading…';
    try {
      const { tournaments } = await listApi({ action: 'list_tournaments' });
      const tournamentSelector = document.getElementById('admin-review-tournament');
      if (tournamentSelector && Array.isArray(tournaments)) {
        tournamentSelector.innerHTML = tournaments.length
          ? tournaments.map((item) => `<option value="${Number(item.id)}">${escapeHtml(item.name)} · #${Number(item.id)}</option>`).join('')
          : '<option value="">No tournaments available</option>';
      }
      target.innerHTML = !tournaments?.length
        ? '<div class="dash-empty"><p>No tournaments found.</p></div>'
        : tournaments.map((tournament) => `
          <article class="panel admin-reg-card" style="margin-bottom:14px">
            <h3>${escapeHtml(tournament.name)}</h3>
            <div class="form-row">
              <div class="form-group"><label>Name</label><input value="${escapeHtml(tournament.name)}" maxlength="180" data-tournament-name="${tournament.id}"></div>
              <div class="form-group"><label>Format</label><input value="${escapeHtml(tournament.format || '')}" maxlength="120" data-tournament-format="${tournament.id}"></div>
            </div>
            <div class="form-row">
              <div class="form-group"><label>Status</label><select data-tournament-status="${tournament.id}">${['draft','open','closed','live','completed'].map((value) => `<option value="${value}" ${tournament.status === value ? 'selected' : ''}>${value}</option>`).join('')}</select></div>
              <div class="form-group"><label>Entry fee (ZAR)</label><input type="number" min="0" step="0.01" value="${Number(tournament.entry_fee) || 0}" data-tournament-fee="${tournament.id}"></div>
              <div class="form-group"><label>Max players</label><input type="number" min="2" step="1" value="${tournament.max_players || ''}" data-tournament-cap="${tournament.id}"></div>
            </div>
            <div class="form-group"><label>Description</label><textarea rows="3" maxlength="5000" data-tournament-description="${tournament.id}">${escapeHtml(tournament.description || '')}</textarea></div>
            <div class="form-group"><label>Rules</label><textarea rows="3" maxlength="8000" data-tournament-rules="${tournament.id}">${escapeHtml(tournament.rules || '')}</textarea></div>
            <div class="form-group"><label>Prize description</label><input value="${escapeHtml(tournament.prize_description || '')}" maxlength="2000" data-tournament-prize="${tournament.id}"></div>
            <div class="form-row">
              <div class="form-group"><label>Starts at</label><input type="datetime-local" value="${tournament.starts_at ? new Date(tournament.starts_at).toISOString().slice(0, 16) : ''}" data-tournament-start="${tournament.id}"></div>
              <div class="form-group"><label>Registration closes</label><input type="datetime-local" value="${tournament.registration_closes_at ? new Date(tournament.registration_closes_at).toISOString().slice(0, 16) : ''}" data-tournament-close="${tournament.id}"></div>
            </div>
            <button type="button" class="button" data-tournament-save="${tournament.id}">Save tournament</button>
            <a class="button outline" href="tournament.html?id=${encodeURIComponent(tournament.id)}">View public page</a>
          </article>`).join('');
      if (status) status.textContent = `${tournaments.length} tournament(s)`;
    } catch (error) {
      if (status) status.textContent = error.message || 'Could not load tournaments.';
    } finally {
      tournamentButton.disabled = false;
    }
  });

  document.getElementById('admin-tournaments-list')?.addEventListener('click', async (event) => {
    const button = event.target.closest('[data-tournament-save]');
    if (!button) return;
    const id = button.getAttribute('data-tournament-save');
    button.disabled = true;
    try {
      const result = await listApi({
        action: 'update_tournament',
        tournament_id: Number(id),
        name: document.querySelector(`[data-tournament-name="${id}"]`)?.value,
        format: document.querySelector(`[data-tournament-format="${id}"]`)?.value,
        description: document.querySelector(`[data-tournament-description="${id}"]`)?.value,
        rules: document.querySelector(`[data-tournament-rules="${id}"]`)?.value,
        prize_description: document.querySelector(`[data-tournament-prize="${id}"]`)?.value,
        status: document.querySelector(`[data-tournament-status="${id}"]`)?.value,
        entry_fee: document.querySelector(`[data-tournament-fee="${id}"]`)?.value,
        max_players: document.querySelector(`[data-tournament-cap="${id}"]`)?.value || null,
        starts_at: document.querySelector(`[data-tournament-start="${id}"]`)?.value || null,
        registration_closes_at: document.querySelector(`[data-tournament-close="${id}"]`)?.value || null,
      });
      notice(result.message || 'Tournament updated.');
      tournamentButton.click();
    } catch (error) {
      notice(error.message || 'Could not update tournament.');
      button.disabled = false;
    }
  });

  document.getElementById('admin-load-match-results')?.addEventListener('click', async () => {
    const tournament_id = Number(document.getElementById('admin-review-tournament')?.value);
    const status = document.getElementById('admin-match-results-status');
    const target = document.getElementById('admin-match-results-list');
    if (!Number.isSafeInteger(tournament_id) || tournament_id < 1) {
      if (status) status.textContent = 'Load tournaments and choose one first.';
      return;
    }
    if (status) status.textContent = 'Loading submissions…';
    try {
      const response = await fetch('/api/matches', {
        method: 'POST',
        headers: await getAdminAuthHeaders(),
        body: JSON.stringify({ action: 'list_results', tournament_id }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || 'Could not load submissions.');
      const pendingResults = (payload.results || []).filter((item) => item.status === 'pending');
      if (status) status.textContent = `${pendingResults.length} pending submission(s).`;
      target.innerHTML = pendingResults.length
        ? pendingResults.map((item) => `<article class="panel admin-reg-card" style="margin-bottom:12px">
            <h3>${escapeHtml(item.matches?.round_label || `Match ${item.matches?.match_number || ''}`)}</h3>
            <p>${escapeHtml(item.matches?.player1_name || 'P1')} vs ${escapeHtml(item.matches?.player2_name || 'P2')}</p>
            <p>Submitted score: ${Number(item.player1_score)} – ${Number(item.player2_score)}</p>
            <div class="dash-toolbar">
              <button type="button" class="button" data-admin-result-review="approved" data-result-id="${escapeHtml(item.id)}">Approve</button>
              <button type="button" class="outline" data-admin-result-review="rejected" data-result-id="${escapeHtml(item.id)}">Reject</button>
            </div>
          </article>`).join('')
        : '<div class="dash-empty"><p>No pending result submissions.</p></div>';
      target.querySelectorAll('[data-admin-result-review]').forEach((button) => {
        button.addEventListener('click', async () => {
          button.disabled = true;
          try {
            const review = await fetch('/api/matches', {
              method: 'POST',
              headers: await getAdminAuthHeaders(),
              body: JSON.stringify({
                action: 'review_result',
                result_id: button.getAttribute('data-result-id'),
                decision: button.getAttribute('data-admin-result-review'),
              }),
            });
            const result = await review.json().catch(() => ({}));
            if (!review.ok) throw new Error(result.error || 'Could not review result.');
            notice(result.message || 'Result reviewed.');
            document.getElementById('admin-load-match-results')?.click();
          } catch (error) {
            notice(error.message || 'Could not review result.');
            button.disabled = false;
          }
        });
      });
    } catch (error) {
      if (status) status.textContent = error.message || 'Could not load submissions.';
      target.innerHTML = '';
    }
  });

  const entitySelect = document.getElementById('admin-content-entity');
  const contentForm = document.getElementById('admin-content-form');
  const contentList = document.getElementById('admin-content-list');
  const contentStatus = document.getElementById('admin-content-status');
  function updateContentFormFields() {
    const entity = entitySelect?.value;
    const opportunity = entity === 'creator_opportunities';
    const campaign = entity === 'creator_campaigns';
    const oppFields = document.getElementById('admin-opportunity-fields');
    const dates = document.getElementById('admin-campaign-dates');
    const requirements = document.getElementById('admin-requirements-group');
    if (oppFields) oppFields.hidden = !opportunity;
    if (dates) dates.hidden = !campaign;
    if (requirements) requirements.hidden = entity === 'announcements';
  }
  entitySelect?.addEventListener('change', updateContentFormFields);
  updateContentFormFields();

  async function loadContent() {
    const entity = entitySelect?.value || 'announcements';
    contentList.innerHTML = '<p class="muted">Loading content…</p>';
    try {
      const { items } = await listApi({ action: 'list_content', entity });
      contentList.innerHTML = !items?.length
        ? '<div class="dash-empty"><p>No content has been added.</p></div>'
        : items.map((item) => `
          <article class="panel admin-reg-card" style="margin-bottom:12px">
            <span class="dash-status ${item.is_published || item.visibility === 'public' ? 'approved' : 'pending'}">${item.is_published || item.visibility === 'public' ? 'published' : 'draft'}</span>
            <h3>${escapeHtml(item.title)}</h3>
            <p class="muted">${escapeHtml(item.opportunity_type || item.visibility || entity)}</p>
            <p style="white-space:pre-wrap">${escapeHtml(item.description || item.body || '')}</p>
            <div class="dash-toolbar">
              <button type="button" class="button outline" data-content-edit="${escapeHtml(item.id)}">Edit</button>
              <button type="button" class="outline" data-content-delete="${escapeHtml(item.id)}">Delete</button>
            </div>
          </article>`).join('');
      contentList.querySelectorAll('[data-content-edit]').forEach((button) => {
        button.addEventListener('click', () => {
          const item = items.find((record) => record.id === button.getAttribute('data-content-edit'));
          if (!item) return;
          contentForm.elements.id.value = item.id;
          contentForm.elements.title.value = item.title || '';
          contentForm.elements.description.value = item.description || item.body || '';
          contentForm.elements.requirements.value = item.requirements || '';
          contentForm.elements.opportunity_type.value = item.opportunity_type || 'partnership';
          contentForm.elements.contact_url.value = item.contact_url || '';
          contentForm.elements.closes_at.value = item.closes_at ? new Date(item.closes_at).toISOString().slice(0, 16) : '';
          contentForm.elements.starts_at.value = item.starts_at ? new Date(item.starts_at).toISOString().slice(0, 16) : '';
          contentForm.elements.ends_at.value = item.ends_at ? new Date(item.ends_at).toISOString().slice(0, 16) : '';
          contentForm.elements.is_published.checked = item.is_published === true || item.visibility === 'public';
          contentForm.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
      });
      contentList.querySelectorAll('[data-content-delete]').forEach((button) => {
        button.addEventListener('click', async () => {
          if (!confirm('Delete this published content?')) return;
          button.disabled = true;
          try {
            await listApi({ action: 'delete_content', entity, id: button.getAttribute('data-content-delete') });
            await loadContent();
          } catch (error) {
            notice(error.message || 'Could not delete content.');
            button.disabled = false;
          }
        });
      });
    } catch (error) {
      contentList.innerHTML = `<p class="form-status" role="alert">${escapeHtml(error.message || 'Could not load content.')}</p>`;
    }
  }
  document.getElementById('admin-content-load')?.addEventListener('click', loadContent);
  document.getElementById('admin-content-reset')?.addEventListener('click', () => contentForm?.reset());
  contentForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(contentForm).entries());
    const entity = entitySelect?.value || 'announcements';
    const body = {
      action: 'save_content',
      entity,
      id: values.id || undefined,
      title: values.title,
      description: values.description,
      body: values.description,
      requirements: values.requirements,
      opportunity_type: values.opportunity_type,
      contact_url: values.contact_url,
      closes_at: values.closes_at ? new Date(values.closes_at).toISOString() : null,
      starts_at: values.starts_at ? new Date(values.starts_at).toISOString() : null,
      ends_at: values.ends_at ? new Date(values.ends_at).toISOString() : null,
      is_published: contentForm.elements.is_published.checked,
      visibility: contentForm.elements.is_published.checked ? 'public' : 'private',
    };
    const submit = contentForm.querySelector('[type="submit"]');
    if (submit) submit.disabled = true;
    if (contentStatus) contentStatus.textContent = 'Saving…';
    try {
      await listApi(body);
      if (contentStatus) contentStatus.textContent = 'Content saved.';
      contentForm.reset();
      await loadContent();
    } catch (error) {
      if (contentStatus) contentStatus.textContent = error.message || 'Could not save content.';
    } finally {
      if (submit) submit.disabled = false;
    }
  });

  async function loadAnalytics() {
    const status = document.getElementById('admin-analytics-status');
    if (status) status.textContent = 'Loading analytics…';
    try {
      const { metrics } = await listApi({ action: 'metrics' });
      const metricTargets = {
        players: metrics.players,
        creators: metrics.creators,
        tournaments: metrics.tournaments,
        applications: metrics.pendingApplications,
        payments: metrics.pendingPayments,
        orders: metrics.pendingOrders,
      };
      Object.entries(metricTargets).forEach(([key, value]) => setText(`analytics-${key}`, value));
      setText('kpi-pending', String(metrics.pendingApplications + metrics.pendingPayments + metrics.pendingOrders));
      const [payments, shop] = await Promise.allSettled([
        fetch('/api/admin-payments', {
          method: 'POST',
          headers: await getAdminAuthHeaders(),
          body: JSON.stringify({ action: 'list', limit: 1 }),
        }).then((response) => response.json().then((payload) => {
          if (!response.ok) throw new Error(payload.error || 'Payment analytics unavailable.');
          return payload;
        })),
        fetch('/api/admin-shop-orders', {
          method: 'POST',
          headers: await getAdminAuthHeaders(),
          body: JSON.stringify({ action: 'list', limit: 1 }),
        }).then((response) => response.json().then((payload) => {
          if (!response.ok) throw new Error(payload.error || 'Shop analytics unavailable.');
          return payload;
        })),
      ]);
      if (payments.status === 'fulfilled') {
        setText('kpi-revenue', `R ${Number(payments.value.total_confirmed_revenue || 0).toFixed(0)}`);
      }
      if (shop.status === 'fulfilled') {
        setText('kpi-shop-revenue', `R ${Number(shop.value.revenue || 0).toFixed(0)}`);
      }
      if (status) status.textContent = 'Analytics refreshed.';
    } catch (error) {
      if (status) status.textContent = error.message || 'Could not load analytics.';
    }
  }
  document.getElementById('admin-load-analytics')?.addEventListener('click', loadAnalytics);
  loadAnalytics();
}

function initAdminPartnerships() {
  const loadBtn = document.getElementById('admin-partnership-load');
  const list = document.getElementById('admin-partnership-list');
  const statusEl = document.getElementById('admin-partnership-status');
  if (!loadBtn || !list) return;

  async function adminRequest(body) {
    const response = await fetch('/api/admin-partnerships', {
      method: 'POST',
      headers: await getAdminAuthHeaders(),
      body: JSON.stringify(body),
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.error || 'Partnership request failed.');
    return payload;
  }

  async function load() {
    if (statusEl) statusEl.textContent = 'Loading enquiries…';
    list.innerHTML = '<p class="muted">Loading…</p>';
    try {
      const filter = document.getElementById('admin-partnership-filter')?.value || '';
      const { enquiries } = await adminRequest({
        action: 'list',
        status: filter || undefined,
      });
      if (!Array.isArray(enquiries) || !enquiries.length) {
        list.innerHTML = '<div class="dash-empty"><p>No enquiries for this filter.</p></div>';
        if (statusEl) statusEl.textContent = '0 enquiries';
        return;
      }

      list.innerHTML = enquiries.map((enquiry) => `
        <article class="panel admin-reg-card" style="margin-bottom:14px">
          <div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap">
            <div>
              <span class="dash-status ${enquiry.status === 'new' ? 'pending' : 'open'}">${escapeHtml(enquiry.status)}</span>
              <span class="muted" style="font-size:12px;margin-left:8px">${escapeHtml(enquiry.enquiry_type)}</span>
              <h3 style="margin:8px 0 4px">${escapeHtml(enquiry.title || enquiry.brand || enquiry.name)}</h3>
              <p class="muted" style="margin:0;font-size:13px">
                ${escapeHtml(enquiry.name)}${enquiry.brand ? ` · ${escapeHtml(enquiry.brand)}` : ''}
                ${enquiry.email ? ` · <a href="mailto:${encodeURIComponent(enquiry.email)}">${escapeHtml(enquiry.email)}</a>` : ''}
                ${enquiry.interest ? `<br>Interest: ${escapeHtml(enquiry.interest)}` : ''}
                <br>Received ${escapeHtml(new Date(enquiry.created_at).toLocaleString())}
              </p>
            </div>
            <div class="form-group" style="min-width:160px;margin:0">
              <label for="lead-status-${escapeHtml(enquiry.id)}">Lead status</label>
              <select id="lead-status-${escapeHtml(enquiry.id)}">
                ${['new', 'contacted', 'qualified', 'closed', 'declined'].map((value) =>
                  `<option value="${value}" ${enquiry.status === value ? 'selected' : ''}>${value}</option>`
                ).join('')}
              </select>
            </div>
          </div>
          <p style="white-space:pre-wrap;margin:12px 0">${escapeHtml(enquiry.details)}</p>
          <label for="lead-note-${escapeHtml(enquiry.id)}">Contact history note</label>
          <textarea id="lead-note-${escapeHtml(enquiry.id)}" rows="2" maxlength="2000" placeholder="Record a call, email, or next step"></textarea>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">
            <button type="button" class="button" data-lead-save="${escapeHtml(enquiry.id)}">Save status / note</button>
            <button type="button" class="outline" data-lead-history="${escapeHtml(enquiry.id)}">View contact history</button>
          </div>
          <div id="lead-history-${escapeHtml(enquiry.id)}" class="muted" style="margin-top:10px;font-size:13px"></div>
        </article>`).join('');
      if (statusEl) statusEl.textContent = `${enquiries.length} enquiry/enquiries`;

      list.querySelectorAll('[data-lead-save]').forEach((button) => {
        button.addEventListener('click', async () => {
          const id = button.getAttribute('data-lead-save');
          const leadStatus = document.getElementById(`lead-status-${id}`)?.value || '';
          const note = document.getElementById(`lead-note-${id}`)?.value.trim() || '';
          button.disabled = true;
          try {
            const result = await adminRequest({
              action: 'update',
              enquiry_id: id,
              status: leadStatus,
              note,
            });
            notice(result.message || 'Enquiry updated.');
            await load();
          } catch (error) {
            notice(error.message || 'Could not update enquiry.');
            button.disabled = false;
          }
        });
      });

      list.querySelectorAll('[data-lead-history]').forEach((button) => {
        button.addEventListener('click', async () => {
          const id = button.getAttribute('data-lead-history');
          const target = document.getElementById(`lead-history-${id}`);
          button.disabled = true;
          try {
            const { history } = await adminRequest({ action: 'history', enquiry_id: id });
            target.innerHTML = Array.isArray(history) && history.length
              ? history.map((entry) => `<p><strong>${escapeHtml(new Date(entry.created_at).toLocaleString())}</strong><br>${escapeHtml(entry.note)}</p>`).join('')
              : '<p>No contact history recorded.</p>';
          } catch (error) {
            target.textContent = error.message || 'Could not load contact history.';
          } finally {
            button.disabled = false;
          }
        });
      });
    } catch (error) {
      if (statusEl) statusEl.textContent = error.message || 'Could not load enquiries.';
      list.innerHTML = `<p class="form-status" role="alert">${escapeHtml(error.message || 'Could not load enquiries.')}</p>`;
    }
  }

  loadBtn.addEventListener('click', load);
}


async function initHomePage() {
  // Featured tournaments from Supabase
  const box = document.getElementById('home-tournaments');
  if (box && supabaseClient) {
    try {
      let { data, error } = await supabaseClient
        .from('tournaments')
        .select('*')
        .in('status', ['open', 'live'])
        .order('created_at', { ascending: false })
        .limit(3);
      if (error) throw error;
      if (!data?.length) {
        box.innerHTML = '<div class="empty-state">No open tournaments right now. Check back soon or follow Discord for announcements.</div>';
      } else {
        box.innerHTML = data.map((t) => {
          const fee = Number(t.entry_fee) || 0;
          const feeLabel = fee >= 1 ? `R ${fee.toFixed(0)}` : 'Free';
          const dateRaw = t.starts_at || t.event_date;
          const dateLabel = dateRaw ? new Date(dateRaw).toLocaleDateString('en-ZA') : 'Date TBA';
          return `<article class="event-card">
            <div class="event-status">${escapeHtml(String(t.status||'open').toUpperCase())} · ${feeLabel}</div>
            <h3>${escapeHtml(t.name)}</h3>
            <p class="muted">${escapeHtml(t.format || 'Community tournament')} · ${dateLabel}</p>
            <a class="button" href="tournament.html?id=${Number(t.id)}">View tournament</a>
          </article>`;
        }).join('');
      }
    } catch {
      box.innerHTML = '<div class="empty-state">Tournaments will appear here when the connection is ready.</div>';
    }
  } else if (box) {
    box.innerHTML = '<div class="empty-state">Tournaments will appear here when the connection is ready.</div>';
  }

  // Keep the existing NXT founder profiles visible if database profiles are unavailable.
  const creatorsBox = document.getElementById('home-creators');
  if (creatorsBox && typeof NXT_CREATORS === 'object') {
    const entries = Object.entries(NXT_CREATORS).slice(0, 3);
    if (!entries.length) {
      creatorsBox.innerHTML = '<div class="empty-state">Creator profiles coming soon.</div>';
    } else {
      creatorsBox.innerHTML = entries.map(([id, c]) => `
        <article class="card">
          <h3>${escapeHtml(c.name || id)}</h3>
          <p class="muted">${escapeHtml((c.games || []).slice(0, 3).join(' · ') || 'Creator')}</p>
          <p>${escapeHtml((c.bio || '').slice(0, 120))}</p>
          <a href="creator.html?id=${encodeURIComponent(id)}">View profile</a>
        </article>`).join('');
    }
  }

  await loadPublicCreatorDirectory();
}

async function loadPublicCreatorDirectory() {
  const directory = document.getElementById('creator-directory');
  const home = document.getElementById('home-creators');
  if (!directory && !home) return;
  if (!supabaseClient) {
    if (directory) {
      directory.innerHTML = '<div class="empty-state">Creator discovery will be available when the platform connection is configured.</div>';
    }
    return;
  }

  try {
    const { data, error } = await supabaseClient
      .from('creator_profiles')
      .select('display_name,slug,bio,category,avatar_url,twitch_url,youtube_url,tiktok_url,instagram_url')
      .eq('verification_status', 'approved')
      .order('created_at', { ascending: false })
      .limit(20);
    if (error) throw error;
    const founderNames = new Set(
      Object.values(NXT_CREATORS).map((creator) => creator.name.toLowerCase())
    );
    const creators = (data || []).filter(
      (creator) => creator.display_name && !founderNames.has(creator.display_name.toLowerCase())
    );
    const renderCard = (creator) => {
      const slug = typeof creator.slug === 'string' ? creator.slug : '';
      const avatar = safeExternalHref(creator.avatar_url);
      return `<article class="card">
        ${avatar ? `<img src="${escapeHtml(avatar)}" alt="" loading="lazy" style="width:64px;height:64px;object-fit:cover;border-radius:50%">` : ''}
        <h3>${escapeHtml(creator.display_name)}</h3>
        <p class="muted">${escapeHtml(creator.category || 'NXT creator')}</p>
        <p>${escapeHtml((creator.bio || '').slice(0, 180))}</p>
        ${slug ? `<a href="creator.html?id=${encodeURIComponent(slug)}">View profile</a>` : ''}
      </article>`;
    };

    if (directory) {
      directory.innerHTML = creators.length
        ? creators.map(renderCard).join('')
        : '<div class="empty-state">No additional approved creators to feature yet.</div>';
    }
    if (home && creators.length) {
      const featured = creators.slice(0, 3).map(renderCard).join('');
      home.insertAdjacentHTML('beforeend', featured);
    }
  } catch (error) {
    console.error('Could not load approved creator directory:', error);
    if (directory) {
      directory.innerHTML = '<div class="empty-state">Approved creator profiles are temporarily unavailable.</div>';
    }
  }
}

document.addEventListener('DOMContentLoaded', () => {
  updateCartUI();
  initRevealAnimations();
  initCreatorProfileLinks();
  renderCreatorProfile();
  if (document.getElementById('creator-directory')) {
    loadPublicCreatorDirectory();
  }
  initCreatorAuth();
  initCreatorDashboard();
  renderTournaments();
  loadTournaments();
  initInquiryForms();
  initRegistrationCheckout();
  prefillRegistrationFromSession();
  applyPendingTournamentSelection();

  const f = document.getElementById('registration-form');
  if (f) f.addEventListener('submit', handleRegistration);

  const current = location.pathname.split('/').pop() || 'index.html';
  document.querySelectorAll('.links a,.mobile-menu a').forEach((a) => {
    if (a.getAttribute('href') === current) a.classList.add('active');
  });
  document.querySelectorAll('a[href="player-login.html"]').forEach((link) => {
    if (link.textContent.trim().toLowerCase() === 'register') {
      link.href = 'player-login.html?mode=signup';
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeCart();
      closeMenu();
    }
  });
});
