import test from 'node:test';
import assert from 'node:assert/strict';
import { buildFooterPilePieces, computePileHeightFromBottom } from './footerPile';

const MOCK_CATALOG = Array.from({ length: 18 }, (_, idx) => ({
  key: `piece-${idx}`,
  shape: idx % 4 === 0 ? 'circle' : idx % 4 === 1 ? 'chamfered' : idx % 4 === 2 ? 'leaf' : 'wedge',
  dropColor: idx < 5 ? '#26B52B' : idx < 9 ? '#FFA200' : idx < 13 ? '#E8251C' : '#FFF3D6',
  asset: { src: `/assets/mock-${idx}.webp`, width: 1000, height: 1000, alt: `mock ${idx}` },
}));

test('buildFooterPilePieces generates exact counts, valid size bounds, no adjacent duplicates, and 8 .lit pieces', () => {
  const desktop = buildFooterPilePieces(MOCK_CATALOG, {
    count: 28,
    minSize: 56,
    maxSize: 120,
    litCount: 8,
  });

  assert.equal(desktop.length, 28);

  let litCount = 0;
  for (let i = 0; i < desktop.length; i += 1) {
    const p = desktop[i];
    assert.ok(p.size >= 56 && p.size <= 120, `Desktop size ${p.size} out of [56, 120]`);
    if (i > 0) {
      assert.notEqual(p.key, desktop[i - 1].key, `Adjacent duplicate key at index ${i}`);
    }
    if (p.isLit) litCount += 1;
  }
  assert.equal(litCount, 8);

  const mobile = buildFooterPilePieces(MOCK_CATALOG, {
    count: 18,
    minSize: 36,
    maxSize: 80,
    litCount: 8,
  });
  assert.equal(mobile.length, 18);
  mobile.forEach((p, idx) => {
    assert.ok(p.size >= 36 && p.size <= 80, `Mobile size ${p.size} out of [36, 80]`);
    if (idx > 0) {
      assert.notEqual(p.key, mobile[idx - 1].key);
    }
  });
});

test('computePileHeightFromBottom ignores static walls and mid-air spawns above viewport', () => {
  const footerHeight = 900;
  const bodies = [
    { isStatic: true, bounds: { min: { y: 0 }, max: { y: 900 } } },
    { isStatic: false, bounds: { min: { y: -220 }, max: { y: -140 } } }, // spawning above
    {
      isStatic: false,
      isSleeping: false,
      position: { x: 400, y: 220 },
      velocity: { x: 0, y: 8.5 },
      bounds: { min: { y: 180 }, max: { y: 260 } },
    }, // falling fast from sky
    { isStatic: false, bounds: { min: { y: 650 }, max: { y: 740 } } },
    { isStatic: false, bounds: { min: { y: 780 }, max: { y: 890 } } },
  ];
  assert.equal(computePileHeightFromBottom(bodies, footerHeight), 250);
});
