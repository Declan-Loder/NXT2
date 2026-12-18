const { afterEach, test } = require('node:test');
const assert = require('node:assert/strict');
const { requireSuperadmin } = require('./auth');

const originalFetch = global.fetch;
const originalEnv = {
  SUPABASE_URL: process.env.SUPABASE_URL,
  SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
};

afterEach(() => {
  global.fetch = originalFetch;
  for (const [key, value] of Object.entries(originalEnv)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

function configureSupabase(fetchImpl) {
  process.env.SUPABASE_URL = 'https://project.example';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-role-key';
  global.fetch = fetchImpl;
}

test('requires a bearer session', async () => {
  configureSupabase(() => {
    throw new Error('fetch should not be called');
  });

  const result = await requireSuperadmin({ headers: {} });
  assert.equal(result.status, 401);
});

test('rejects authenticated users without the superadmin role', async () => {
  configureSupabase(async (url) => {
    if (url.endsWith('/auth/v1/user')) {
      return Response.json({ id: 'user-1' }, { status: 200 });
    }
    return Response.json([{ role: 'admin' }], { status: 200 });
  });

  const result = await requireSuperadmin({
    headers: { authorization: 'Bearer user-session-token' },
  });
  assert.equal(result.status, 403);
});

test('accepts a verified user with the superadmin role', async () => {
  configureSupabase(async (url) => {
    if (url.endsWith('/auth/v1/user')) {
      return Response.json({ id: 'owner-1', email: 'owner@example.test' });
    }
    return Response.json([{ role: 'superadmin' }]);
  });

  const result = await requireSuperadmin({
    headers: { authorization: 'Bearer owner-session-token' },
  });
  assert.equal(result.user.id, 'owner-1');
  assert.deepEqual(result.roles, ['superadmin']);
});
