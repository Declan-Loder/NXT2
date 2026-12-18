const { test } = require('node:test');
const assert = require('node:assert/strict');
const {
  canManageTournament,
  canOrganiseTournament,
} = require('./tournament-permissions');

test('creator and approved creator capabilities remain available', () => {
  assert.equal(canOrganiseTournament(new Set(['creator'])), true);
  assert.equal(canOrganiseTournament(new Set(), true), true);
});

test('the legacy admin role alone cannot create tournaments', () => {
  assert.equal(canOrganiseTournament(new Set(['admin'])), false);
});

test('organisers can manage their own tournaments only', () => {
  const creatorRoles = new Set(['creator']);
  assert.equal(canManageTournament(creatorRoles, 'creator-1', 'creator-1'), true);
  assert.equal(canManageTournament(creatorRoles, 'creator-1', 'creator-2'), false);
});

test('only superadmins can manage tournaments owned by someone else', () => {
  const adminRoles = new Set(['admin']);
  const superadminRoles = new Set(['superadmin']);
  assert.equal(canManageTournament(adminRoles, 'admin-1', 'creator-1'), false);
  assert.equal(canManageTournament(superadminRoles, 'owner-1', 'creator-1'), true);
});
