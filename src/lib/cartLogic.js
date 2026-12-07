export const CART_FLAVOR_IDS = [
  'kiwi-lemon',
  'mango-pineapple',
  'strawberry-watermelon',
];

const SHORT_FLAVOR_LABELS = {
  'kiwi-lemon': 'Kiwi Lemon',
  'mango-pineapple': 'Mango',
  'strawberry-watermelon': 'Strawberry',
};

export function normalizePackCounts(counts = {}) {
  const normalized = {};
  for (const id of CART_FLAVOR_IDS) {
    const n = Number(counts[id] || 0);
    normalized[id] = Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  }
  return normalized;
}

export function getPackKey(counts = {}) {
  const norm = normalizePackCounts(counts);
  return CART_FLAVOR_IDS.map((id) => `${id}:${norm[id]}`).join('|');
}

export function computeSinglePackPrice(counts, priceById) {
  const norm = normalizePackCounts(counts);
  return CART_FLAVOR_IDS.reduce(
    (sum, id) => sum + norm[id] * (Number(priceById[id]) || 0),
    0
  );
}

export function addPackToItems(items, counts, createId = null) {
  const norm = normalizePackCounts(counts);
  const key = getPackKey(norm);
  const totalBottles = CART_FLAVOR_IDS.reduce((s, id) => s + norm[id], 0);
  if (totalBottles <= 0) return items;

  const existingIdx = items.findIndex((item) => getPackKey(item.counts) === key);
  if (existingIdx !== -1) {
    return items.map((item, idx) =>
      idx === existingIdx ? { ...item, qty: item.qty + 1 } : item
    );
  }

  const nextId =
    typeof createId === 'function'
      ? createId()
      : `pack-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

  return [...items, { id: nextId, counts: norm, qty: 1 }];
}

export function setCartItemQty(items, id, qty) {
  const nextQty = Math.floor(Number(qty) || 0);
  if (nextQty <= 0) {
    return items.filter((item) => item.id !== id);
  }
  return items.map((item) => (item.id === id ? { ...item, qty: nextQty } : item));
}

export function removeCartItemById(items, id) {
  return items.filter((item) => item.id !== id);
}

export function computeCartTotals(items, priceById) {
  let itemCount = 0;
  let total = 0;
  for (const item of items) {
    const qty = Math.max(0, Math.floor(Number(item.qty) || 0));
    if (qty <= 0) continue;
    itemCount += qty;
    total += computeSinglePackPrice(item.counts, priceById) * qty;
  }
  return { itemCount, total };
}

export function formatPackBreakdown(counts, flavors = []) {
  const norm = normalizePackCounts(counts);
  const nameMap = {};
  for (const f of flavors) {
    nameMap[f.id] = SHORT_FLAVOR_LABELS[f.id] || f.name;
  }
  return CART_FLAVOR_IDS.filter((id) => norm[id] > 0)
    .map((id) => `${norm[id]} ${nameMap[id] || SHORT_FLAVOR_LABELS[id] || id}`)
    .join(', ');
}

export function aggregateFlavorList(items, flavors = []) {
  const totals = normalizePackCounts({});
  for (const item of items) {
    const qty = Math.max(0, Math.floor(Number(item.qty) || 0));
    if (qty <= 0) continue;
    const norm = normalizePackCounts(item.counts);
    for (const id of CART_FLAVOR_IDS) {
      totals[id] += norm[id] * qty;
    }
  }

  const nameById = {};
  for (const f of flavors) {
    nameById[f.id] = f.name;
  }

  const lines = CART_FLAVOR_IDS.filter((id) => totals[id] > 0).map((id) => ({
    id,
    name: nameById[id] || id,
    qty: totals[id],
  }));

  const totalBottles = lines.reduce((sum, l) => sum + l.qty, 0);
  const plainText = lines.map((l) => `${l.qty} x ${l.name}`).join('\n');

  return { lines, totalBottles, plainText };
}

export function sanitizeStoredCartItems(raw) {
  if (!Array.isArray(raw)) return [];
  const clean = [];
  const seenKeys = new Set();

  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const qty = Math.floor(Number(entry.qty) || 0);
    if (qty <= 0) continue;
    const counts = normalizePackCounts(entry.counts);
    const bottles = CART_FLAVOR_IDS.reduce((s, id) => s + counts[id], 0);
    if (bottles <= 0) continue;
    const key = getPackKey(counts);
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);
    clean.push({
      id: typeof entry.id === 'string' && entry.id ? entry.id : `pack-${clean.length + 1}`,
      counts,
      qty,
    });
  }
  return clean;
}

export function loadCartItems(storage, key) {
  try {
    if (!storage) return [];
    const raw = storage.getItem(key);
    if (!raw) return [];
    return sanitizeStoredCartItems(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function saveCartItems(storage, key, items) {
  try {
    if (!storage) return;
    storage.setItem(key, JSON.stringify(items));
  } catch {
    // Ignore storage quota or private-mode access errors
  }
}
