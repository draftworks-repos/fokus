import { mulberry32 } from './bottleMath';

/**
 * Generates deterministic seeded fruit/ice/mint pile pieces for the footer.
 * - Cycles through the 18 unique asset specs in fixed order so no two adjacent pieces match.
 * - Distributes sizes as ~10% small, ~60% medium, ~30% large (desktop 56..120px, mobile 36..80px).
 * - Marks only the 8 largest pieces with `isLit: true` for the shared `.lit` drop shadow.
 * - Also computes deterministic static pile positions along the bottom for reduced-motion mode.
 */
export function buildFooterPilePieces(
  catalog,
  {
    count = 28,
    minSize = 56,
    maxSize = 120,
    litCount = 8,
    seed = 20260619,
  } = {}
) {
  if (!Array.isArray(catalog) || catalog.length === 0 || count <= 0) {
    return [];
  }

  const rng = mulberry32(seed);
  const smallTarget = Math.max(1, Math.round(count * 0.1));
  const largeTarget = Math.max(1, Math.round(count * 0.3));
  const mediumTarget = Math.max(0, count - smallTarget - largeTarget);

  const buckets = [
    ...Array(smallTarget).fill('small'),
    ...Array(mediumTarget).fill('medium'),
    ...Array(largeTarget).fill('large'),
  ];

  // Deterministic Fisher-Yates shuffle on size buckets
  for (let i = buckets.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = buckets[i];
    buckets[i] = buckets[j];
    buckets[j] = tmp;
  }

  const span = maxSize - minSize;
  const pickSizeForBucket = (bucket) => {
    if (bucket === 'small') {
      return Math.round(minSize + rng() * (span * 0.2));
    }
    if (bucket === 'large') {
      return Math.round(minSize + span * 0.68 + rng() * (span * 0.32));
    }
    return Math.round(minSize + span * 0.24 + rng() * (span * 0.42));
  };

  // Pick a deterministic starting offset, then cycle cleanly so adjacent items never match
  const startOffset = Math.floor(rng() * catalog.length);
  const rawPieces = Array.from({ length: count }, (_, idx) => {
    const spec = catalog[(startOffset + idx) % catalog.length];
    const size = pickSizeForBucket(buckets[idx] || 'medium');
    const spawnXPct = Number((8 + ((idx + 0.5) / count) * 84 + (rng() - 0.5) * 6).toFixed(2));
    const staticXPct = Number((6 + ((idx + 0.5) / count) * 88 + (rng() - 0.5) * 5).toFixed(2));
    const rowLayer = idx % 3;
    const staticBottomPx = Math.round(10 + rowLayer * (size * 0.42) + rng() * 14);
    const staticRotate = Number(((rng() - 0.5) * 44).toFixed(1));

    return {
      id: `footer-pile-${idx}`,
      index: idx,
      key: spec.key,
      shape: spec.shape,
      dropColor: spec.dropColor,
      asset: spec.asset,
      size,
      spawnXPct: Math.min(93, Math.max(7, spawnXPct)),
      vxSeed: Number(((rng() - 0.5) * 2.4).toFixed(3)),
      vySeed: Number((1.2 + rng() * 1.8).toFixed(3)),
      angVelSeed: Number(((rng() - 0.5) * 0.06).toFixed(4)),
      staticXPct: Math.min(94, Math.max(6, staticXPct)),
      staticBottomPx,
      staticRotate,
      isLit: false,
    };
  });

  // Apply .lit shadow to only the 8 largest pieces (tie-break deterministically by index)
  const sortedBySizeDesc = [...rawPieces].sort((a, b) => b.size - a.size || a.index - b.index);
  const litIds = new Set(sortedBySizeDesc.slice(0, litCount).map((p) => p.id));

  return rawPieces.map((piece) => ({
    ...piece,
    isLit: litIds.has(piece.id),
  }));
}

/**
 * Computes pile bounding height from the footer bottom edge based on active dynamic bodies.
 */
export function computePileHeightFromBottom(bodies, footerHeight) {
  if (!Array.isArray(bodies) || bodies.length === 0 || footerHeight <= 0) return 0;
  let minY = footerHeight;
  for (const body of bodies) {
    if (!body || body.isStatic) continue;
    // Ignore freshly spawned pieces still falling down from above the pile
    const vy = body.velocity ? body.velocity.y : 0;
    const isFallingFromSky = !body.isSleeping && vy > 2 && body.position && body.position.y < footerHeight * 0.6;
    if (isFallingFromSky) continue;
    if (body.bounds && body.bounds.max.y > 0 && body.bounds.min.y < minY) {
      minY = Math.max(0, body.bounds.min.y);
    }
  }
  return Math.max(0, footerHeight - minY);
}
