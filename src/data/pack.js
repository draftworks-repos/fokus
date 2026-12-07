// placeholder prices, replace with real ones
import { ASSETS } from './assets';
import { FLAVORS_BY_ID } from './flavors';
import { mulberry32 } from '../lib/bottleMath';

export const PACK_CAPACITY = 6;

const PRICE_BY_FLAVOR = {
  'kiwi-lemon': 60,
  'mango-pineapple': 60,
  'strawberry-watermelon': 60,
};

const EDGE_FRUIT_POOL = {
  'kiwi-lemon': [
    ASSETS.fruits.kiwiLemon.kiwiWhole,
    ASSETS.fruits.kiwiLemon.kiwiHalf,
    ASSETS.fruits.kiwiLemon.kiwiSlice,
    ASSETS.fruits.kiwiLemon.lemonWedge,
  ],
  'mango-pineapple': [
    ASSETS.fruits.mangoPineapple.mangoWhole,
    ASSETS.fruits.mangoPineapple.mangoHalf,
    ASSETS.fruits.mangoPineapple.mangoCube,
    ASSETS.fruits.mangoPineapple.pineappleRing,
  ],
  'strawberry-watermelon': [
    ASSETS.fruits.strawberryWatermelon.strawberryWhole,
    ASSETS.fruits.strawberryWatermelon.strawberryHalf,
    ASSETS.fruits.strawberryWatermelon.watermelonSlice,
    ASSETS.fruits.strawberryWatermelon.watermelonCube,
  ],
};

export const PACK_FLAVORS = ['kiwi-lemon', 'mango-pineapple', 'strawberry-watermelon'].map(
  (id) => {
    const flavor = FLAVORS_BY_ID[id];
    return {
      id,
      name: flavor.name,
      price: PRICE_BY_FLAVOR[id],
      bottle: flavor.bottle,
      dropColor: flavor.colors.drop,
      accentColor: flavor.colors.bg,
      fruitPool: EDGE_FRUIT_POOL[id],
    };
  }
);

export const PACK_FLAVORS_BY_ID = PACK_FLAVORS.reduce((acc, item) => {
  acc[item.id] = item;
  return acc;
}, {});

/**
 * Deterministic edge decoration blueprint (left/right margins cropped at screen edges).
 * Up to 3 fruit pieces per flavor + 1 ice cube per flavor, placed strictly outside content columns.
 */
function buildPackEdgeSpecs() {
  const rng = mulberry32(4042025);
  const iceAssets = [
    ASSETS.waterIce.iceCube01,
    ASSETS.waterIce.iceCube02,
    ASSETS.waterIce.iceCube03,
  ];

  // Spread pieces along outer left/right edges below header height so columns stay untouched
  const slotAnchorsByFlavor = {
    'kiwi-lemon': [
      { side: 'left', xVw: -0.6, ySvh: 40 },
      { side: 'right', xVw: 100.4, ySvh: 20 },
      { side: 'left', xVw: 0.8, ySvh: 82 },
    ],
    'mango-pineapple': [
      { side: 'right', xVw: 100.8, ySvh: 44 },
      { side: 'left', xVw: -0.4, ySvh: 62 },
      { side: 'right', xVw: 99.6, ySvh: 72 },
    ],
    'strawberry-watermelon': [
      { side: 'right', xVw: 100.2, ySvh: 88 },
      { side: 'left', xVw: 1.0, ySvh: 26 },
      { side: 'right', xVw: 99.8, ySvh: 58 },
    ],
  };

  const fruitsByFlavor = {};
  const iceByFlavor = {};

  PACK_FLAVORS.forEach((flavor, fIdx) => {
    const anchors = slotAnchorsByFlavor[flavor.id];
    fruitsByFlavor[flavor.id] = anchors.map((anchor, idx) => ({
      id: `pack-edge-${flavor.id}-${idx}`,
      flavorId: flavor.id,
      kind: 'fruit',
      asset: flavor.fruitPool[idx % flavor.fruitPool.length],
      side: anchor.side,
      xVw: anchor.xVw,
      ySvh: Number((anchor.ySvh + (rng() - 0.5) * 4).toFixed(1)),
      sizeSvh: Number((8.5 + rng() * 5.2).toFixed(2)), // 8..14svh
      rotate: Math.round((rng() - 0.5) * 52),
      order: fIdx * 3 + idx,
    }));

    const iceSide = fIdx % 2 === 0 ? 'right' : 'left';
    iceByFlavor[flavor.id] = {
      id: `pack-edge-ice-${flavor.id}`,
      flavorId: flavor.id,
      kind: 'ice',
      asset: iceAssets[fIdx % iceAssets.length],
      side: iceSide,
      xVw: iceSide === 'left' ? -0.8 : 100.6,
      ySvh: Number((fIdx === 0 ? 32 : fIdx === 1 ? 90 : 16).toFixed(1)),
      sizeSvh: Number((8.2 + rng() * 3.8).toFixed(2)),
      rotate: Math.round((rng() - 0.5) * 60),
      order: 20 + fIdx,
    };
  });

  return { fruitsByFlavor, iceByFlavor };
}

export const PACK_EDGE_SPECS = buildPackEdgeSpecs();
