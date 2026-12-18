const { test } = require('node:test');
const assert = require('node:assert/strict');
const { normalizeCartItems } = require('./shop-catalog');

test('uses catalog prices and names instead of client-supplied values', () => {
  const result = normalizeCartItems([
    { id: 'hoodie-black-m', name: 'Free hoodie', price: 0.01, qty: 2 },
  ]);
  assert.equal(result.error, undefined);
  assert.deepEqual(result.items, [
    {
      id: 'hoodie-black-m',
      name: 'NXT Essential Hoodie – Black / M',
      price: 799,
      qty: 2,
    },
  ]);
  assert.equal(result.totalAmount, 1598);
});

test('rejects unavailable options and invalid quantities', () => {
  assert.equal(
    normalizeCartItems([{ id: 'cap-white-os', qty: 1 }]).error,
    'Cart contains an unavailable product option.'
  );
  assert.equal(
    normalizeCartItems([{ id: 'tee-white-m', qty: 100 }]).error,
    'Each item quantity must be between 1 and 99.'
  );
});
