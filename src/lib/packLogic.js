export const DEFAULT_CAPACITY = 6;

export function createEmptySlots(capacity = DEFAULT_CAPACITY) {
  return Array.from({ length: capacity }, () => null);
}

/**
 * Fill order: front row left-to-right (0,1,2), then back row left-to-right (3,4,5).
 * Returns { nextSlots, addedIndex } where addedIndex is -1 if pack is already full.
 */
export function addFlavorToPack(slots, flavorId) {
  const idx = slots.findIndex((cell) => cell === null);
  if (idx === -1) {
    return { nextSlots: slots, addedIndex: -1 };
  }
  const nextSlots = [...slots];
  nextSlots[idx] = flavorId;
  return { nextSlots, addedIndex: idx };
}

/**
 * Removes the last placed bottle of `flavorId` and empties that cell.
 * Returns { nextSlots, removedIndex } where removedIndex is -1 if none exist.
 */
export function removeFlavorFromPack(slots, flavorId) {
  let lastIdx = -1;
  for (let i = slots.length - 1; i >= 0; i--) {
    if (slots[i] === flavorId) {
      lastIdx = i;
      break;
    }
  }
  if (lastIdx === -1) {
    return { nextSlots: slots, removedIndex: -1 };
  }
  const nextSlots = [...slots];
  nextSlots[lastIdx] = null;
  return { nextSlots, removedIndex: lastIdx };
}

/**
 * Computes per-flavor counts, total bottle count, remaining slots, and total price in INR.
 */
export function computePackStats(slots, packFlavors) {
  const counts = {};
  const priceMap = {};
  for (const f of packFlavors) {
    counts[f.id] = 0;
    priceMap[f.id] = f.price;
  }

  let totalCount = 0;
  let totalPrice = 0;
  for (const cellFlavorId of slots) {
    if (!cellFlavorId) continue;
    counts[cellFlavorId] = (counts[cellFlavorId] || 0) + 1;
    totalCount += 1;
    totalPrice += priceMap[cellFlavorId] || 0;
  }

  return {
    counts,
    totalCount,
    remaining: Math.max(0, slots.length - totalCount),
    totalPrice,
  };
}

/**
 * Sets a 2/2/2 balanced pack across the 6 slots (1 of each in front row, 1 of each in back row).
 */
export function buildTwoOfEachSlots(flavorIds) {
  if (!Array.isArray(flavorIds) || flavorIds.length === 0) return [];
  return Array.from({ length: DEFAULT_CAPACITY }, (_, i) => flavorIds[i % flavorIds.length]);
}

/**
 * Fills remaining empty slots randomly from `flavorIds` using provided rng() in [0, 1).
 * Returns { nextSlots, additions: Array<{ cellIndex, flavorId }> }.
 */
export function buildSurpriseAdditions(slots, flavorIds, rng = Math.random) {
  const additions = [];
  const nextSlots = [...slots];
  if (!Array.isArray(flavorIds) || flavorIds.length === 0) {
    return { nextSlots, additions };
  }

  for (let i = 0; i < nextSlots.length; i++) {
    if (nextSlots[i] === null) {
      const pickIdx = Math.min(flavorIds.length - 1, Math.floor(rng() * flavorIds.length));
      const flavorId = flavorIds[pickIdx];
      nextSlots[i] = flavorId;
      additions.push({ cellIndex: i, flavorId });
    }
  }
  return { nextSlots, additions };
}

/**
 * Computes active edge reward decorations from per-flavor counts.
 * Up to 3 fruit pieces + 1 ice cube per active flavor; mobile caps total at 6 pieces.
 */
export function getActiveEdgeDecorations(counts, edgeSpecs, flavorIds, isMobile) {
  const active = [];
  for (const id of flavorIds) {
    const count = counts[id] || 0;
    if (count <= 0) continue;
    const fruitCount = Math.min(3, count);
    const pool = edgeSpecs.fruitsByFlavor[id] || [];
    for (let i = 0; i < fruitCount; i++) {
      if (pool[i]) active.push(pool[i]);
    }
    if (edgeSpecs.iceByFlavor[id]) {
      active.push(edgeSpecs.iceByFlavor[id]);
    }
  }

  if (!isMobile || active.length <= 6) return active;

  // On mobile keep fruits prioritized before ice cubes up to max 6 total
  const fruits = active.filter((p) => p.kind === 'fruit').slice(0, 5);
  const ice = active.filter((p) => p.kind === 'ice').slice(0, Math.max(0, 6 - fruits.length));
  return [...fruits, ...ice];
}
