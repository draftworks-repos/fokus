import { ASSETS } from './assets';
import { mulberry32 } from '../lib/bottleMath';

export function logAssetError(src) {
  console.error(`Failed to load asset: ${src}`);
}

const rngHero = mulberry32(20250417);
const randRange = (rng, min, max) => min + rng() * (max - min);

/**
 * Exact 10-item Hero Ring Sequence from brief + 11th bridge piece so no identical pieces touch:
 * 0: kiwi-whole, 1: kiwi-slice (rotated 35deg), 2: kiwi-half, 3: ice-cube-01,
 * 4: lemon-wedge, 5: lemon-slice, 6: mint-leaf-01, 7: ice-cube-03,
 * 8: mint-leaf-02, 9: ice-cube-02, 10: angled citrus/kiwi bridge (never matches index 0 or 9).
 */
const HERO_RING_SEQUENCE = [
  { key: 'kiwi-whole', asset: ASSETS.fruits.kiwiLemon.kiwiWhole, baseRot: -12 },
  { key: 'kiwi-slice', asset: ASSETS.fruits.kiwiLemon.kiwiSlice, baseRot: 35 },
  { key: 'kiwi-half', asset: ASSETS.fruits.kiwiLemon.kiwiHalf, baseRot: -18 },
  { key: 'ice-01', asset: ASSETS.waterIce.iceCube01, baseRot: 14 },
  { key: 'lemon-wedge', asset: ASSETS.fruits.kiwiLemon.lemonWedge, baseRot: 22 },
  { key: 'lemon-slice', asset: ASSETS.fruits.kiwiLemon.lemonSlice, baseRot: -8 },
  { key: 'mint-01', asset: ASSETS.mint.leaf01, baseRot: -26 },
  { key: 'ice-03', asset: ASSETS.waterIce.iceCube03, baseRot: 8 },
  { key: 'mint-02', asset: ASSETS.mint.leaf02, baseRot: 28 },
  { key: 'ice-02', asset: ASSETS.waterIce.iceCube02, baseRot: -16 },
];

const RING_1_COUNT = 11;
const RING_2_COUNT = 11;
const RING_2_FRONT_INDICES = new Set([1, 4, 7, 9]);

function buildHeroRingItems() {
  const items = [];
  const stepDeg = 360 / RING_1_COUNT;

  // Ring 1 (inner, behind bottle, partly peeking out): 11 pieces, 8-13svh, +-8deg jitter, radius 1.0
  for (let i = 0; i < RING_1_COUNT; i++) {
    const spec =
      i < HERO_RING_SEQUENCE.length
        ? HERO_RING_SEQUENCE[i]
        : { key: 'lemon-slice-angled', asset: ASSETS.fruits.kiwiLemon.lemonSliceAngled, baseRot: -20 };
    const jitter = randRange(rngHero, -8, 8);
    const angle = (i * stepDeg - 90 + jitter + 360) % 360;
    const size = Number(randRange(rngHero, 8.2, 12.8).toFixed(2));
    const rotRest = Math.round(spec.baseRot + randRange(rngHero, -10, 10));
    const rotHover = rotRest + Math.round(randRange(rngHero, 14, 34) * (i % 2 === 0 ? 1 : -1));

    items.push({
      id: `hero-r1-${i}-${spec.key}`,
      asset: spec.asset,
      ring: 1,
      layer: 'back',
      shadowTier: size >= 11.5 ? 'md' : 'sm',
      angle,
      rxVw: 30,
      rySvh: 30,
      radiusScale: 1.0,
      hoverScale: 1.3,
      size,
      rotRest,
      rotHover,
      phase: Number(randRange(rngHero, 0, Math.PI * 2).toFixed(2)),
    });
  }

  // Ring 2 (outer, 4 front + 7 back): 11 pieces, 5-9svh, radius 1.25, offset by half a step
  const halfStep = stepDeg / 2;
  for (let i = 0; i < RING_2_COUNT; i++) {
    const spec =
      i < HERO_RING_SEQUENCE.length
        ? HERO_RING_SEQUENCE[i]
        : { key: 'kiwi-slice-angled', asset: ASSETS.fruits.kiwiLemon.kiwiSliceAngled, baseRot: 28 };
    const jitter = randRange(rngHero, -8, 8);
    const angle = (i * stepDeg + halfStep - 90 + jitter + 360) % 360;
    const size = Number(randRange(rngHero, 5.4, 8.9).toFixed(2));
    const rotRest = Math.round(spec.baseRot + randRange(rngHero, -14, 14));
    const rotHover = rotRest + Math.round(randRange(rngHero, 18, 38) * (i % 2 === 0 ? -1 : 1));
    const isFront = RING_2_FRONT_INDICES.has(i);

    items.push({
      id: `hero-r2-${i}-${spec.key}`,
      asset: spec.asset,
      ring: 2,
      layer: isFront ? 'front' : 'back',
      shadowTier: 'sm',
      angle,
      rxVw: 30,
      rySvh: 30,
      radiusScale: 1.25,
      hoverScale: 1.3,
      size,
      rotRest,
      rotHover,
      phase: Number(randRange(rngHero, 0, Math.PI * 2).toFixed(2)),
    });
  }

  return items;
}

function buildHeroEdgeItems() {
  const edgeSpecs = [
    {
      id: 'hero-edge-tl',
      asset: ASSETS.fruits.kiwiLemon.kiwiWhole,
      edgeX: -1.5,
      edgeY: 26,
      size: Number(randRange(rngHero, 14.5, 19.2).toFixed(2)),
      rotRest: -22,
      rotHover: -30,
    },
    {
      id: 'hero-edge-bl',
      asset: ASSETS.fruits.kiwiLemon.lemonWedge,
      edgeX: 0,
      edgeY: 64,
      size: Number(randRange(rngHero, 14.2, 18.4).toFixed(2)),
      rotRest: 24,
      rotHover: 34,
    },
    {
      id: 'hero-edge-tr',
      asset: ASSETS.fruits.kiwiLemon.lemonSlice,
      edgeX: 101,
      edgeY: 28,
      size: Number(randRange(rngHero, 15.0, 19.6).toFixed(2)),
      rotRest: 16,
      rotHover: 26,
    },
    {
      id: 'hero-edge-br',
      asset: ASSETS.fruits.kiwiLemon.kiwiHalf,
      edgeX: 100.5,
      edgeY: 63,
      size: Number(randRange(rngHero, 14.4, 18.8).toFixed(2)),
      rotRest: -18,
      rotHover: -28,
    },
  ];

  return edgeSpecs.map((spec, idx) => ({
    ...spec,
    kind: 'edge',
    layer: 'edge',
    shadowTier: 'lg',
    phase: Number((0.4 + idx * 0.85).toFixed(2)),
  }));
}

export const HERO_RING_ITEMS = buildHeroRingItems();
export const HERO_EDGE_ITEMS = buildHeroEdgeItems();
export const HERO_POP_FRUITS = [...HERO_RING_ITEMS, ...HERO_EDGE_ITEMS];
export const HERO_FRUITS = HERO_POP_FRUITS;

/**
 * 7 always-visible base splashes anchored at top edge of Band A, sinking behind it.
 * 5 behind bottle (z: splash), 2 in front of bottle lower part (z: splash-front).
 */
const BASE_SPLASH_OFFSETS_VW = [-30, -20, -11, 9, 18, 27, 33];
const BASE_SPLASH_FRONT_INDEX = new Set([2, 3]);
const BASE_SPLASH_ASSETS = [
  ASSETS.splashes.kiwi,
  ASSETS.splashes.kiwiCurve2,
  ASSETS.splashes.kiwi,
  ASSETS.splashes.kiwiCurve3,
  ASSETS.splashes.kiwiCurve2,
  ASSETS.splashes.kiwi,
  ASSETS.splashes.kiwiCurve3,
];

export const HERO_BASE_SPLASHES = BASE_SPLASH_OFFSETS_VW.map((offsetVw, idx) => ({
  id: `hero-base-splash-${idx}`,
  asset: BASE_SPLASH_ASSETS[idx],
  offsetVw,
  widthVw: Number(randRange(rngHero, 14.5, 25.5).toFixed(2)),
  rotate: Math.round(randRange(rngHero, -28, 28)),
  mirror: idx % 2 === 1 ? -1 : 1,
  layer: BASE_SPLASH_FRONT_INDEX.has(idx) ? 'front' : 'back',
  breathDelay: Number(randRange(rngHero, 0, 1.8).toFixed(2)),
}));

const BURST_SPLASH_ADJUSTMENTS = {
  0: { offsetSvh: -2.5 }, // Middle right
  4: { scaleMultiplier: 1.4, offsetVw: 1.4, offsetSvh: 5.3 }, // Lower left
  5: { scaleMultiplier: 1.24, rotationOverride: -12 }, // Upper left
  7: { scaleMultiplier: 1.25, offsetVw: 1.6 }, // Upper right
  8: { dxVw: -12.8, dySvh: -24, rotationOverride: -30 }, // Top left
  9: { dxVw: 13.4, dySvh: -26, rotationOverride: 30 }, // Top right
};

/**
 * Splashes that burst outward on bottle hover or tap.
 */
export const HERO_BURST_SPLASHES = Array.from({ length: 10 }, (_, idx) => {
  const baseAngle = ((idx / 8) * Math.PI * 2 + randRange(rngHero, -0.22, 0.22)) % (Math.PI * 2);
  const distVw = Number(randRange(rngHero, 10.5, 21.8).toFixed(2));
  const distSvh = Number(randRange(rngHero, 10, 20).toFixed(2));
  const targetScale = Number(randRange(rngHero, 0.22, 0.44).toFixed(3));
  const adjustment = BURST_SPLASH_ADJUSTMENTS[idx];
  return {
    id: `hero-burst-splash-${idx}`,
    dxVw: adjustment?.dxVw ?? Number((Math.cos(baseAngle) * distVw).toFixed(2)),
    dySvh: adjustment?.dySvh ?? Number((Math.sin(baseAngle) * distSvh).toFixed(2)),
    offsetVw: adjustment?.offsetVw ?? 0,
    offsetSvh: adjustment?.offsetSvh ?? 0,
    targetScale: targetScale * (adjustment?.scaleMultiplier ?? 1),
    rotationOverride: adjustment?.rotationOverride,
    mirror: idx % 2 === 0 ? 1 : -1,
  };
}).filter((_, idx) => idx !== 6); // The upward center splash stays hidden behind the bottle.

/**
 * 36 CSS droplets (22 on mobile): round 4-16px, independent speeds/phases.
 * First 16 rise from splash copies then fall with gravity & loop; remaining 20 drift slowly.
 */
export const HERO_DROPLETS = Array.from({ length: 36 }, (_, idx) => {
  const isArc = idx < 16;
  return {
    id: `hero-drop-${idx}`,
    mode: isArc ? 'arc' : 'drift',
    sizePx: Number(randRange(rngHero, 4.5, 15.5).toFixed(1)),
    leftPct: Number(
      (isArc ? randRange(rngHero, 22, 78) : randRange(rngHero, 8, 92)).toFixed(2)
    ),
    topPct: Number(
      (isArc ? randRange(rngHero, 70, 84) : randRange(rngHero, 16, 76)).toFixed(2)
    ),
    arcDxPx: Math.round(randRange(rngHero, -65, 65)),
    arcRisePx: Math.round(randRange(rngHero, 85, 195)),
    arcFallPx: Math.round(randRange(rngHero, 110, 210)),
    driftDxPx: Math.round(randRange(rngHero, -22, 22)),
    driftDyPx: Math.round(randRange(rngHero, -28, 28)),
    duration: Number(
      (isArc ? randRange(rngHero, 1.85, 3.2) : randRange(rngHero, 4.2, 7.6)).toFixed(2)
    ),
    delay: Number(randRange(rngHero, 0, 3.4).toFixed(2)),
  };
});

/**
 * 6 small drifting ice-cube PNG copies (24-40px) rotating slowly.
 */
const ICE_ASSETS = [
  ASSETS.waterIce.iceCube01,
  ASSETS.waterIce.iceCube02,
  ASSETS.waterIce.iceCube03,
];

export const HERO_DRIFT_ICE = Array.from({ length: 6 }, (_, idx) => ({
  id: `hero-drift-ice-${idx}`,
  asset: ICE_ASSETS[idx % ICE_ASSETS.length],
  sizePx: Math.round(randRange(rngHero, 24, 40)),
  leftPct: Number((idx % 2 === 0 ? randRange(rngHero, 12, 34) : randRange(rngHero, 66, 88)).toFixed(1)),
  topPct: Number(randRange(rngHero, 20, 74).toFixed(1)),
  rotStart: Math.round(randRange(rngHero, -35, 35)),
  rotDelta: Math.round(randRange(rngHero, 22, 55) * (idx % 2 === 0 ? 1 : -1)),
  driftX: Math.round(randRange(rngHero, -16, 16)),
  driftY: Math.round(randRange(rngHero, -18, 18)),
  duration: Number(randRange(rngHero, 5.2, 8.5).toFixed(2)),
  delay: Number(randRange(rngHero, 0, 2.5).toFixed(2)),
}));

function buildNavSplashes(seed) {
  const rng = mulberry32(seed);
  // 5 behind bottles, 4 in front of bottles' lower 15%
  const backOffsets = [-22, -11, 0, 12, 23];
  const frontOffsets = [-15, -4, 6, 17];

  const back = backOffsets.map((offsetVw, idx) => ({
    id: `nav-splash-back-${idx}`,
    layer: 'back',
    offsetVw,
    widthVw: Number(randRange(rng, 13, 21).toFixed(2)),
    rotate: Math.round(randRange(rng, -22, 22)),
    mirror: idx % 2 === 1 ? -1 : 1,
  }));

  const front = frontOffsets.map((offsetVw, idx) => ({
    id: `nav-splash-front-${idx}`,
    layer: 'front',
    offsetVw,
    widthVw: Number(randRange(rng, 8.5, 13.5).toFixed(2)),
    rotate: Math.round(randRange(rng, -18, 18)),
    mirror: idx % 2 === 0 ? -1 : 1,
  }));

  return [...back, ...front];
}

function buildNavRingFruits(prefix, seed, pool) {
  const rng = mulberry32(seed);
  const count = 10;
  const stepDeg = 360 / count;
  const frontSet = new Set([1, 4, 8]);

  return Array.from({ length: count }, (_, i) => {
    const asset = pool[i % pool.length];
    const jitter = randRange(rng, -7, 7);
    const angle = (i * stepDeg - 90 + jitter + 360) % 360;
    const isOuter = i % 2 === 1;
    const size = Number(randRange(rng, isOuter ? 6.2 : 8.5, isOuter ? 9.5 : 13.5).toFixed(2));
    const rotRest = Math.round(randRange(rng, -26, 26));
    const rotHover = rotRest + Math.round(randRange(rng, 14, 30) * (i % 2 === 0 ? 1 : -1));
    return {
      id: `${prefix}-ring-${i}`,
      asset,
      ring: isOuter ? 2 : 1,
      layer: frontSet.has(i) ? 'front' : 'back',
      shadowTier: size >= 11 ? 'md' : 'sm',
      angle,
      rxVw: 22,
      rySvh: 26,
      radiusScale: isOuter ? 1.24 : 0.96,
      hoverScale: 1.3,
      size,
      rotRest,
      rotHover,
      phase: Number(randRange(rng, 0, Math.PI * 2).toFixed(2)),
    };
  });
}

function buildCornerClusters(prefix, seed, pool) {
  const rng = mulberry32(seed);
  // 5 active-flavor fruits overlapping bottom-left, cropped by section edge
  const leftPositions = [
    { leftVw: -2.4, bottomSvh: 6.5, size: 13.4, rot: -16 },
    { leftVw: 4.5, bottomSvh: 0.4, size: 11.4, rot: 22 },
    { leftVw: 10.6, bottomSvh: 4.2, size: 9.2, rot: -24 },
    { leftVw: 1.2, bottomSvh: 15.8, size: 8.8, rot: 30 },
    { leftVw: 15.4, bottomSvh: -0.6, size: 8.4, rot: 12 },
  ];

  // Smaller mirrored cluster bottom-right
  const rightPositions = [
    { rightVw: -2.0, bottomSvh: 4.8, size: 10.2, rot: 18 },
    { rightVw: 4.6, bottomSvh: 0.2, size: 8.8, rot: -22 },
    { rightVw: 9.8, bottomSvh: 3.0, size: 7.4, rot: 28 },
  ];

  const left = leftPositions.map((pos, idx) => ({
    id: `${prefix}-cl-${idx}`,
    side: 'left',
    asset: pool[idx % pool.length],
    leftVw: pos.leftVw,
    bottomSvh: pos.bottomSvh,
    size: Number((pos.size + randRange(rng, -0.5, 0.7)).toFixed(2)),
    rot: pos.rot,
    z: 2 + idx,
  }));

  const right = rightPositions.map((pos, idx) => ({
    id: `${prefix}-cr-${idx}`,
    side: 'right',
    asset: pool[(idx + 2) % pool.length],
    rightVw: pos.rightVw,
    bottomSvh: pos.bottomSvh,
    size: Number((pos.size + randRange(rng, -0.4, 0.5)).toFixed(2)),
    rot: pos.rot,
    z: 2 + idx,
  }));

  return [...left, ...right];
}

export const FLAVORS = [
  {
    id: 'kiwi-lemon',
    name: 'Kiwi Lemon',
    tagline: 'Sour. Sharp. Sorted.',
    bottle: ASSETS.bottles.kiwiLemon,
    splash: ASSETS.splashes.kiwi,
    colors: {
      bg: '#35D03B',
      ray: '#2DB833',
      deep: '#0F5A16',
      drop: '#26B52B',
    },
    navFruits: buildNavRingFruits('nav-kiwi', 1011, [
      ASSETS.fruits.kiwiLemon.kiwiWhole,
      ASSETS.fruits.kiwiLemon.kiwiSlice,
      ASSETS.fruits.kiwiLemon.kiwiHalf,
      ASSETS.waterIce.iceCube01,
      ASSETS.fruits.kiwiLemon.lemonWedge,
      ASSETS.fruits.kiwiLemon.lemonSlice,
      ASSETS.mint.leaf01,
      ASSETS.waterIce.iceCube03,
      ASSETS.mint.leaf02,
      ASSETS.waterIce.iceCube02,
    ]),
    navSplashes: buildNavSplashes(3101),
    bottomClusters: buildCornerClusters('kiwi', 4101, [
      ASSETS.fruits.kiwiLemon.kiwiWhole,
      ASSETS.fruits.kiwiLemon.lemonSlice,
      ASSETS.fruits.kiwiLemon.kiwiHalf,
      ASSETS.mint.leaf01,
      ASSETS.fruits.kiwiLemon.lemonWedge,
      ASSETS.waterIce.iceCube01,
    ]),
  },
  {
    id: 'mango-pineapple',
    name: 'Mango Pineapple',
    tagline: 'Tropical, no sugar drama.',
    bottle: ASSETS.bottles.mangoPineapple,
    splash: ASSETS.splashes.mango,
    colors: {
      bg: '#FFC21A',
      ray: '#FFAB00',
      deep: '#6B4100',
      drop: '#FFA200',
    },
    navFruits: buildNavRingFruits('nav-mango', 2022, [
      ASSETS.fruits.mangoPineapple.mangoWhole,
      ASSETS.fruits.mangoPineapple.mangoCube,
      ASSETS.fruits.mangoPineapple.mangoHalf,
      ASSETS.waterIce.iceCube02,
      ASSETS.fruits.mangoPineapple.pineappleChunk,
      ASSETS.fruits.mangoPineapple.pineappleRing,
      ASSETS.mint.leaf02,
      ASSETS.waterIce.iceCube03,
      ASSETS.mint.leaf01,
      ASSETS.fruits.mangoPineapple.mangoHedgehog,
    ]),
    navSplashes: buildNavSplashes(3202),
    bottomClusters: buildCornerClusters('mango', 4202, [
      ASSETS.fruits.mangoPineapple.mangoWhole,
      ASSETS.fruits.mangoPineapple.pineappleRing,
      ASSETS.fruits.mangoPineapple.mangoHalf,
      ASSETS.mint.leaf02,
      ASSETS.fruits.mangoPineapple.pineappleChunk,
      ASSETS.fruits.mangoPineapple.mangoCube,
    ]),
  },
  {
    id: 'strawberry-watermelon',
    name: 'Strawberry Watermelon',
    tagline: 'Lal, cool, zero chill.',
    bottle: ASSETS.bottles.strawberryWatermelon,
    splash: ASSETS.splashes.strawberry,
    colors: {
      bg: '#FF3B30',
      ray: '#E02A21',
      deep: '#7A0F0B',
      drop: '#E8251C',
    },
    navFruits: buildNavRingFruits('nav-berry', 3033, [
      ASSETS.fruits.strawberryWatermelon.strawberryWhole,
      ASSETS.fruits.strawberryWatermelon.watermelonSlice,
      ASSETS.fruits.strawberryWatermelon.strawberryHalf,
      ASSETS.waterIce.iceCube03,
      ASSETS.fruits.strawberryWatermelon.watermelonWedge,
      ASSETS.fruits.strawberryWatermelon.watermelonCube,
      ASSETS.mint.leaf01,
      ASSETS.waterIce.iceCube01,
      ASSETS.mint.leaf02,
      ASSETS.waterIce.iceCube02,
    ]),
    navSplashes: buildNavSplashes(3303),
    bottomClusters: buildCornerClusters('berry', 4303, [
      ASSETS.fruits.strawberryWatermelon.watermelonSlice,
      ASSETS.fruits.strawberryWatermelon.strawberryWhole,
      ASSETS.fruits.strawberryWatermelon.watermelonWedge,
      ASSETS.mint.leaf01,
      ASSETS.fruits.strawberryWatermelon.strawberryHalf,
      ASSETS.fruits.strawberryWatermelon.watermelonCube,
    ]),
  },
];

export const FLAVORS_BY_ID = FLAVORS.reduce((acc, flavor) => {
  acc[flavor.id] = flavor;
  return acc;
}, {});
