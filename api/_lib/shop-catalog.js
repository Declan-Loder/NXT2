const PRODUCTS = Object.freeze({
  hoodie: { name: 'NXT Essential Hoodie', price: 799, colors: ['black', 'white'], sizes: ['s', 'm', 'l', 'xl', 'xxl'] },
  tee: { name: 'NXT Essential T-Shirt', price: 349, colors: ['black', 'white'], sizes: ['s', 'm', 'l', 'xl', 'xxl'] },
  cap: { name: 'NXT Essential Cap', price: 299, colors: ['black'], sizes: ['os'] },
});

function normalizeCartItems(input) {
  if (!Array.isArray(input) || input.length === 0 || input.length > 20) {
    return { error: 'Cart must contain between 1 and 20 items.' };
  }

  const grouped = new Map();
  for (const raw of input) {
    if (!raw || typeof raw !== 'object' || typeof raw.id !== 'string') {
      return { error: 'Cart contains an invalid product.' };
    }

    const id = raw.id.trim().toLowerCase();
    const match = id.match(/^(hoodie|tee|cap)-(black|white)-(s|m|l|xl|xxl|os)$/);
    if (!match) return { error: 'Cart contains an unavailable product option.' };

    const [, productId, color, size] = match;
    const product = PRODUCTS[productId];
    if (!product.colors.includes(color) || !product.sizes.includes(size)) {
      return { error: 'Cart contains an unavailable product option.' };
    }

    const quantity = Number(raw.qty);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 99) {
      return { error: 'Each item quantity must be between 1 and 99.' };
    }
    const combinedQuantity = (grouped.get(id)?.qty || 0) + quantity;
    if (combinedQuantity > 99) {
      return { error: 'Each item quantity must be between 1 and 99.' };
    }

    const colorName = color[0].toUpperCase() + color.slice(1);
    const sizeName = size === 'os' ? 'One size' : size.toUpperCase();
    grouped.set(id, {
      id,
      name: `${product.name} – ${colorName} / ${sizeName}`,
      price: product.price,
      qty: combinedQuantity,
    });
  }

  const items = [...grouped.values()];
  const totalAmount = items.reduce((sum, item) => sum + item.price * item.qty, 0);
  if (!Number.isSafeInteger(Math.round(totalAmount * 100)) || totalAmount <= 0) {
    return { error: 'Order total is invalid.' };
  }
  return { items, totalAmount };
}

module.exports = { normalizeCartItems };
