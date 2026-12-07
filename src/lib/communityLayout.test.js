import test from 'node:test';
import assert from 'node:assert/strict';
import { buildDesktopWallLayout, buildMobileWallLayout } from './communityLayout';

const mockPeople = Array.from({ length: 6 }, (_, i) => ({ src: `p${i}`, alt: `p${i}` }));
const mockPosts = Array.from({ length: 8 }, (_, i) => ({ src: `post${i}`, alt: `post${i}` }));
const mockBottles = [
  { flavorId: 'kiwi-lemon', dropColor: '#35d03b', asset: { src: 'b1' } },
  { flavorId: 'mango-pineapple', dropColor: '#ffc21a', asset: { src: 'b2' } },
  { flavorId: 'strawberry-watermelon', dropColor: '#ff3b30', asset: { src: 'b3' } },
];
const mockFruits = Array.from({ length: 6 }, (_, i) => ({ src: `f${i}`, alt: `f${i}` }));
const mockCaptions = Array.from({ length: 8 }, (_, i) => ({
  text: `Caption ${i}`,
  bg: '#0B0B0B',
  color: '#FFF3D6',
}));

test('buildDesktopWallLayout places exact item counts in large-to-small draw order with >= 12vw center spacing', () => {
  const items = buildDesktopWallLayout({
    people: mockPeople,
    posts: mockPosts,
    bottles: mockBottles,
    fruits: mockFruits,
    captions: mockCaptions,
  });

  assert.equal(items.length, 30);
  const byKind = items.reduce((acc, item) => {
    acc[item.kind] = (acc[item.kind] || 0) + 1;
    return acc;
  }, {});
  assert.deepEqual(byKind, {
    person: 5,
    post: 8,
    bottle: 3,
    fruit: 6,
    caption: 8,
  });

  // Large items come first in draw order
  const firstPostIdx = items.findIndex((x) => x.kind === 'post');
  const firstFruitIdx = items.findIndex((x) => x.kind === 'fruit');
  const firstCaptionIdx = items.findIndex((x) => x.kind === 'caption');
  assert.ok(firstPostIdx > 0 && firstFruitIdx > firstPostIdx && firstCaptionIdx > firstFruitIdx);

  // Every pair at least 12vw apart
  for (let i = 0; i < items.length; i += 1) {
    for (let j = i + 1; j < items.length; j += 1) {
      const d = Math.hypot(items[i].xVw - items[j].xVw, ((items[i].yPct - items[j].yPct) / 100) * 68);
      assert.ok(d >= 11.99, `Items ${items[i].id} and ${items[j].id} too close: ${d.toFixed(2)}vw`);
    }
  }

  // Bottles tilted 12-20deg
  items
    .filter((x) => x.kind === 'bottle')
    .forEach((b) => {
      assert.ok(Math.abs(b.rotate) >= 12 && Math.abs(b.rotate) <= 20);
    });
});

test('buildMobileWallLayout outputs reduced collage counts with fruit widths >= 14vw', () => {
  const items = buildMobileWallLayout({
    people: mockPeople,
    posts: mockPosts,
    bottles: mockBottles,
    fruits: mockFruits,
    captions: mockCaptions,
  });

  assert.equal(items.length, 18);
  const byKind = items.reduce((acc, item) => {
    acc[item.kind] = (acc[item.kind] || 0) + 1;
    return acc;
  }, {});
  assert.deepEqual(byKind, {
    person: 3,
    post: 5,
    bottle: 2,
    fruit: 3,
    caption: 5,
  });

  items
    .filter((x) => x.kind === 'fruit' || x.kind === 'post')
    .forEach((item) => {
      assert.ok(item.widthVw >= 14, `${item.id} widthVw=${item.widthVw} < 14`);
    });
});
