// placeholder copy, verify claims with the brand
import { ASSETS } from './assets';
import { mulberry32 } from '../lib/bottleMath';

const HOTSPOT_SPOTS = {
  label: { xPct: 50, yPct: 53 },
  upper: { xPct: 56, yPct: 29 },
  lower: { xPct: 44, yPct: 77 },
  cap: { xPct: 50, yPct: 8 },
};

/**
 * Generates deterministic swarm pieces around a loose ellipse (rx 34vw, ry 34svh)
 * with +-15% seeded jitter, avoiding header, callout, stepper, and navbar zones.
 * Guarantees no two adjacent pieces share the exact same asset src.
 */
function buildSwarm({
  seed,
  variants,
  totalCount,
  largeSizeRange = [22, 26],
  medSizeRange = [10, 14],
  smallSizeRange = [4, 7],
  medCount = 4,
  blurCount = 3,
  fixedSizes,
}) {
  const rng = mulberry32(seed);
  const items = [];

  // Build non-repeating sequence of variants around the ellipse (including wrap-around)
  const chosenVariants = [];
  for (let i = 0; i < totalCount; i++) {
    const pool = variants.filter((v, idx) => {
      if (chosenVariants.length > 0 && v.src === chosenVariants[i - 1].src) return false;
      if (i === totalCount - 1 && chosenVariants.length > 0 && v.src === chosenVariants[0].src) {
        return variants.length <= 2 ? true : false;
      }
      return idx >= 0;
    });
    const pickPool = pool.length > 0 ? pool : variants;
    chosenVariants.push(pickPool[Math.floor(rng() * pickPool.length)]);
  }

  // Size distribution: 1 large, medCount medium, remaining small (or explicit fixedSizes)
  const sizes =
    fixedSizes ||
    Array.from({ length: totalCount }, (_, i) => {
      if (i === 0) {
        return largeSizeRange[0] + rng() * (largeSizeRange[1] - largeSizeRange[0]);
      }
      if (i <= medCount) {
        return medSizeRange[0] + rng() * (medSizeRange[1] - medSizeRange[0]);
      }
      return smallSizeRange[0] + rng() * (smallSizeRange[1] - smallSizeRange[0]);
    });

  // Shuffle size roles deterministically while picking indices evenly around angles
  for (let i = sizes.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [sizes[i], sizes[j]] = [sizes[j], sizes[i]];
  }

  // Choose 3 outer/large pieces to blur (5px)
  const indexedBySize = sizes
    .map((s, idx) => ({ s, idx }))
    .sort((a, b) => b.s - a.s);
  const blurIndices = new Set(indexedBySize.slice(0, blurCount).map((entry) => entry.idx));

  // Distribute angles cleanly around 360 deg with safe-zone nudging
  const angleStep = 360 / totalCount;

  for (let i = 0; i < totalCount; i++) {
    const baseAngle = -140 + i * angleStep + (rng() - 0.5) * (angleStep * 0.48);
    const rad = (baseAngle * Math.PI) / 180;
    const radiusScale = (blurIndices.has(i) ? 1.18 : 0.88 + rng() * 0.34) * (0.85 + rng() * 0.3);

    // Loose ellipse rx 34vw, ry 34svh around center (50vw, 52svh)
    let xVw = 50 + Math.cos(rad) * 34 * radiusScale;
    let ySvh = 52 + Math.sin(rad) * 34 * radiusScale;

    // Keep off top navbar + top-left header, right-edge stepper, and bottom corner callouts
    if (ySvh < 24 && xVw < 36) ySvh = 27 + rng() * 8;
    if (ySvh < 15) ySvh = 16 + rng() * 6;
    if (xVw > 84 && ySvh > 22 && ySvh < 78) xVw = 78 - rng() * 6;
    if (ySvh > 73 && (xVw < 32 || xVw > 68)) ySvh = 66 - rng() * 8;
    if (ySvh > 88) ySvh = 82 - rng() * 6;

    // Avoid center ~14vw column directly dead-center over bottle label unless back layer
    const isFront = i % 5 !== 0 && i % 2 === 1 ? true : rng() > 0.42;
    const layer = blurIndices.has(i) ? 'front' : isFront ? 'front' : 'back';
    if (Math.abs(xVw - 50) < 11) {
      xVw = xVw < 50 ? 34 - rng() * 6 : 66 + rng() * 6;
    }

    const sizeSvh = Number(sizes[i].toFixed(2));
    const shadowTier = sizeSvh >= 16 ? 'lg' : sizeSvh >= 9 ? 'md' : 'sm';

    items.push({
      id: `sw-${seed}-${i}`,
      asset: chosenVariants[i],
      xVw: Number(xVw.toFixed(2)),
      ySvh: Number(ySvh.toFixed(2)),
      sizeSvh,
      rotate: Number(((rng() - 0.5) * 100).toFixed(1)), // -50deg .. +50deg
      mirror: rng() > 0.45 ? 1 : -1,
      layer,
      blurred: blurIndices.has(i),
      shadowTier,
      bobPhase: Number((rng() * 6).toFixed(2)),
      bobAmp: Number((4 + rng() * 2.5).toFixed(2)),
      mobileOrder: i,
    });
  }

  return items;
}

/**
 * Generates Beat 3 Ice Cold swarm: 5 larger ice cubes (3 variants, 10-14svh)
 * + 12 small ice fragments (ice-cube-03 at 3-5svh).
 */
function buildIceSwarm(seed) {
  const iceVariants = [
    ASSETS.waterIce.iceCube01,
    ASSETS.waterIce.iceCube02,
    ASSETS.waterIce.iceCube03,
  ];
  const cubeSizes = [13.6, 12.2, 11.4, 10.8, 10.3];
  const fragSizes = [4.9, 4.4, 4.1, 3.8, 4.6, 3.4, 4.3, 3.6, 4.8, 3.9, 4.2, 3.3];

  const cubes = buildSwarm({
    seed: seed + 11,
    variants: iceVariants,
    totalCount: 5,
    blurCount: 3,
    fixedSizes: cubeSizes,
  });

  const fragments = buildSwarm({
    seed: seed + 29,
    variants: [ASSETS.waterIce.iceCube03],
    totalCount: 12,
    blurCount: 0,
    fixedSizes: fragSizes,
  });

  return [...cubes, ...fragments].map((item, idx) => ({
    ...item,
    id: `ice-${seed}-${idx}`,
  }));
}

/**
 * Generates 24 deterministic CSS droplets (4-14px) with individual size, speed, and phase.
 */
function buildInsideDroplets(seed) {
  const rng = mulberry32(seed);
  return Array.from({ length: 24 }, (_, idx) => {
    const angle = (idx / 24) * Math.PI * 2 + (rng() - 0.5) * 0.3;
    const dist = 0.65 + rng() * 0.55;
    let xVw = 50 + Math.cos(angle) * 33 * dist;
    let ySvh = 52 + Math.sin(angle) * 34 * dist;
    if (Math.abs(xVw - 50) < 10) {
      xVw = xVw < 50 ? 37 : 63;
    }
    if (ySvh < 14) ySvh = 16 + rng() * 5;
    if (ySvh > 86) ySvh = 82 - rng() * 5;

    return {
      id: `in-drop-${idx}`,
      xVw: Number(xVw.toFixed(2)),
      ySvh: Number(ySvh.toFixed(2)),
      sizePx: Math.round(4 + rng() * 10),
      duration: Number((2.2 + rng() * 2.6).toFixed(2)),
      delay: Number((-rng() * 4.5).toFixed(2)),
      risePx: Math.round(14 + rng() * 20),
      driftX: Math.round((rng() - 0.5) * 14),
    };
  });
}

export const INSIDE_DROPLETS = buildInsideDroplets(77319);

const ICE_BEAT_SHARED = {
  id: 'ice-cold',
  number: '03 / 04',
  name: 'Ice cold',
  word: 'ICE COLD',
  line: 'Thanda. Bahut thanda.',
  hotspot: HOTSPOT_SPOTS.lower,
  tagText: 'Ice cold',
  isIceBeat: true,
  swarm: buildIceSwarm(51203),
};

function makeZeroBeat(flavorFruits, seed) {
  return {
    id: 'zero-sugar',
    number: '04 / 04',
    name: 'Zero added sugar',
    word: 'ZERO SUGAR',
    line: 'Zero. Seedha zero.',
    hotspot: HOTSPOT_SPOTS.cap,
    tagText: 'Zero added sugar',
    extraTag: 'NO ADDED SUGAR',
    isZeroBeat: true,
    swarm: buildSwarm({
      seed,
      variants: [
        ...flavorFruits,
        ASSETS.mint.leaf01,
        ASSETS.mint.leaf02,
      ],
      totalCount: 14,
      medCount: 4,
      blurCount: 3,
    }),
  };
}

export const INGREDIENTS_BY_FLAVOR = {
  'kiwi-lemon': [
    {
      id: 'kiwi',
      number: '01 / 04',
      name: 'Kiwi',
      word: 'KIWI',
      line: 'Tangy, thoda wild.',
      hotspot: HOTSPOT_SPOTS.label,
      tagText: 'Kiwi',
      swarm: buildSwarm({
        seed: 10101,
        variants: [
          ASSETS.fruits.kiwiLemon.kiwiWhole,
          ASSETS.fruits.kiwiLemon.kiwiHalf,
          ASSETS.fruits.kiwiLemon.kiwiSlice,
          ASSETS.fruits.kiwiLemon.kiwiSliceAngled,
        ],
        totalCount: 16,
        medCount: 4,
        blurCount: 3,
      }),
    },
    {
      id: 'lemon',
      number: '02 / 04',
      name: 'Lemon',
      word: 'LEMON',
      line: 'Woh zing jo jaga de.',
      hotspot: HOTSPOT_SPOTS.upper,
      tagText: 'Lemon',
      swarm: buildSwarm({
        seed: 10202,
        variants: [
          ASSETS.fruits.kiwiLemon.lemonSlice,
          ASSETS.fruits.kiwiLemon.lemonSliceAngled,
          ASSETS.fruits.kiwiLemon.lemonWedge,
        ],
        totalCount: 16,
        medCount: 4,
        blurCount: 3,
      }),
    },
    ICE_BEAT_SHARED,
    makeZeroBeat(
      [
        ASSETS.fruits.kiwiLemon.kiwiSlice,
        ASSETS.fruits.kiwiLemon.lemonSlice,
        ASSETS.fruits.kiwiLemon.kiwiHalf,
        ASSETS.fruits.kiwiLemon.lemonWedge,
      ],
      10404
    ),
  ],
  'mango-pineapple': [
    {
      id: 'mango',
      number: '01 / 04',
      name: 'Mango',
      word: 'MANGO',
      line: 'Meetha, bina cheeni ke.',
      hotspot: HOTSPOT_SPOTS.label,
      tagText: 'Mango',
      swarm: buildSwarm({
        seed: 20101,
        variants: [
          ASSETS.fruits.mangoPineapple.mangoWhole,
          ASSETS.fruits.mangoPineapple.mangoHalf,
          ASSETS.fruits.mangoPineapple.mangoCube,
          ASSETS.fruits.mangoPineapple.mangoHedgehog,
        ],
        totalCount: 16,
        medCount: 4,
        blurCount: 3,
      }),
    },
    {
      id: 'pineapple',
      number: '02 / 04',
      name: 'Pineapple',
      word: 'PINEAPPLE',
      line: 'Tropical tadka.',
      hotspot: HOTSPOT_SPOTS.upper,
      tagText: 'Pineapple',
      swarm: buildSwarm({
        seed: 20202,
        variants: [
          ASSETS.fruits.mangoPineapple.pineappleRing,
          ASSETS.fruits.mangoPineapple.pineappleChunk,
        ],
        totalCount: 16,
        medCount: 4,
        blurCount: 3,
      }),
    },
    ICE_BEAT_SHARED,
    makeZeroBeat(
      [
        ASSETS.fruits.mangoPineapple.mangoCube,
        ASSETS.fruits.mangoPineapple.pineappleRing,
        ASSETS.fruits.mangoPineapple.mangoHalf,
        ASSETS.fruits.mangoPineapple.pineappleChunk,
      ],
      20404
    ),
  ],
  'strawberry-watermelon': [
    {
      id: 'strawberry',
      number: '01 / 04',
      name: 'Strawberry',
      word: 'STRAWBERRY',
      line: 'Lal, thoda sharp.',
      hotspot: HOTSPOT_SPOTS.label,
      tagText: 'Strawberry',
      swarm: buildSwarm({
        seed: 30101,
        variants: [
          ASSETS.fruits.strawberryWatermelon.strawberryWhole,
          ASSETS.fruits.strawberryWatermelon.strawberryHalf,
        ],
        totalCount: 16,
        medCount: 4,
        blurCount: 3,
      }),
    },
    {
      id: 'watermelon',
      number: '02 / 04',
      name: 'Watermelon',
      word: 'WATERMELON',
      line: 'Garmi ka jawab.',
      hotspot: HOTSPOT_SPOTS.upper,
      tagText: 'Watermelon',
      swarm: buildSwarm({
        seed: 30202,
        variants: [
          ASSETS.fruits.strawberryWatermelon.watermelonSlice,
          ASSETS.fruits.strawberryWatermelon.watermelonCube,
          ASSETS.fruits.strawberryWatermelon.watermelonWedge,
        ],
        totalCount: 16,
        medCount: 4,
        blurCount: 3,
      }),
    },
    ICE_BEAT_SHARED,
    makeZeroBeat(
      [
        ASSETS.fruits.strawberryWatermelon.strawberryWhole,
        ASSETS.fruits.strawberryWatermelon.watermelonSlice,
        ASSETS.fruits.strawberryWatermelon.strawberryHalf,
        ASSETS.fruits.strawberryWatermelon.watermelonCube,
      ],
      30404
    ),
  ],
};

/**
 * Selects responsive swarm items: desktop keeps full 14-17 pieces;
 * mobile caps at 9 pieces (1 large, 3 medium, 5 small), spread across quadrants.
 */
export function getResponsiveSwarm(swarm, isMobile) {
  if (!isMobile || !Array.isArray(swarm)) return swarm || [];
  const sorted = [...swarm].sort((a, b) => b.sizeSvh - a.sizeSvh);
  const large = sorted.slice(0, 1);
  const largeQuad = `${large[0]?.xVw < 50 ? 'L' : 'R'}${large[0]?.ySvh < 52 ? 'T' : 'B'}`;
  const usedQuads = new Set([largeQuad]);

  const medium = [];
  for (const item of sorted.slice(1)) {
    if (medium.length >= 3) break;
    const q = `${item.xVw < 50 ? 'L' : 'R'}${item.ySvh < 52 ? 'T' : 'B'}`;
    if (!usedQuads.has(q)) {
      usedQuads.add(q);
      medium.push(item);
    }
  }
  for (const item of sorted.slice(1)) {
    if (medium.length >= 3) break;
    if (!medium.includes(item)) medium.push(item);
  }

  const chosenIds = new Set([...large, ...medium].map((i) => i.id));
  const remainingSmall = sorted.filter((i) => !chosenIds.has(i.id)).slice(-5);
  return [...large, ...medium, ...remainingSmall];
}
