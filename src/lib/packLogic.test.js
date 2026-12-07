import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createEmptySlots,
  addFlavorToPack,
  removeFlavorFromPack,
  computePackStats,
  buildTwoOfEachSlots,
  buildSurpriseAdditions,
  getActiveEdgeDecorations,
} from './packLogic.js';

const MOCK_FLAVORS = [
  { id: 'kiwi-lemon', price: 60 },
  { id: 'mango-pineapple', price: 60 },
  { id: 'strawberry-watermelon', price: 60 },
];

test('addFlavorToPack fills front row left-to-right then back row and stops at 6/6', () => {
  let slots = createEmptySlots(6);
  for (let i = 0; i < 6; i++) {
    const res = addFlavorToPack(slots, 'kiwi-lemon');
    assert.equal(res.addedIndex, i);
    slots = res.nextSlots;
  }
  const fullAttempt = addFlavorToPack(slots, 'mango-pineapple');
  assert.equal(fullAttempt.addedIndex, -1);
  assert.deepEqual(fullAttempt.nextSlots, slots);
});

test('removeFlavorFromPack removes the last placed bottle of that flavor', () => {
  const initial = ['kiwi-lemon', 'mango-pineapple', 'kiwi-lemon', null, null, null];
  const res = removeFlavorFromPack(initial, 'kiwi-lemon');
  assert.equal(res.removedIndex, 2);
  assert.deepEqual(res.nextSlots, ['kiwi-lemon', 'mango-pineapple', null, null, null, null]);

  const missing = removeFlavorFromPack(res.nextSlots, 'strawberry-watermelon');
  assert.equal(missing.removedIndex, -1);
});

test('computePackStats totals counts, remaining, and rupees price accurately', () => {
  const slots = ['kiwi-lemon', 'mango-pineapple', 'kiwi-lemon', null, null, null];
  const stats = computePackStats(slots, MOCK_FLAVORS);
  assert.equal(stats.totalCount, 3);
  assert.equal(stats.remaining, 3);
  assert.equal(stats.totalPrice, 180);
  assert.equal(stats.counts['kiwi-lemon'], 2);
  assert.equal(stats.counts['mango-pineapple'], 1);
  assert.equal(stats.counts['strawberry-watermelon'], 0);
});

test('buildTwoOfEachSlots produces 2 of each flavor totaling 6', () => {
  const slots = buildTwoOfEachSlots(MOCK_FLAVORS.map((f) => f.id));
  const stats = computePackStats(slots, MOCK_FLAVORS);
  assert.equal(stats.totalCount, 6);
  assert.equal(stats.counts['kiwi-lemon'], 2);
  assert.equal(stats.counts['mango-pineapple'], 2);
  assert.equal(stats.counts['strawberry-watermelon'], 2);
});

test('buildSurpriseAdditions fills only remaining empty cells', () => {
  const slots = ['kiwi-lemon', null, 'mango-pineapple', null, null, null];
  const ids = MOCK_FLAVORS.map((f) => f.id);
  const res = buildSurpriseAdditions(slots, ids, () => 0.5);
  assert.equal(res.additions.length, 4);
  assert.deepEqual(
    res.additions.map((a) => a.cellIndex),
    [1, 3, 4, 5]
  );
  assert.equal(res.nextSlots[0], 'kiwi-lemon');
  assert.equal(res.nextSlots[2], 'mango-pineapple');
});

test('getActiveEdgeDecorations caps at 3 fruits per flavor and max 6 total on mobile', () => {
  const makeFruit = (id, idx) => ({ id: `${id}-${idx}`, kind: 'fruit' });
  const specs = {
    fruitsByFlavor: {
      'kiwi-lemon': [0, 1, 2].map((i) => makeFruit('k', i)),
      'mango-pineapple': [0, 1, 2].map((i) => makeFruit('m', i)),
      'strawberry-watermelon': [0, 1, 2].map((i) => makeFruit('s', i)),
    },
    iceByFlavor: {
      'kiwi-lemon': { id: 'ice-k', kind: 'ice' },
      'mango-pineapple': { id: 'ice-m', kind: 'ice' },
      'strawberry-watermelon': { id: 'ice-s', kind: 'ice' },
    },
  };
  const counts = { 'kiwi-lemon': 5, 'mango-pineapple': 2, 'strawberry-watermelon': 2 };
  const ids = ['kiwi-lemon', 'mango-pineapple', 'strawberry-watermelon'];

  const desktop = getActiveEdgeDecorations(counts, specs, ids, false);
  // kiwi: 3 fruits + 1 ice = 4; mango: 2+1 = 3; strawberry: 2+1 = 3 -> 10
  assert.equal(desktop.length, 10);

  const mobile = getActiveEdgeDecorations(counts, specs, ids, true);
  assert.equal(mobile.length, 6);
});
