import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addPackToItems,
  aggregateFlavorList,
  computeCartTotals,
  formatPackBreakdown,
  loadCartItems,
  removeCartItemById,
  saveCartItems,
  setCartItemQty,
} from './cartLogic.js';

const PRICE_BY_ID = {
  'kiwi-lemon': 60,
  'mango-pineapple': 60,
  'strawberry-watermelon': 60,
};

const FLAVORS = [
  { id: 'kiwi-lemon', name: 'Kiwi Lemon' },
  { id: 'mango-pineapple', name: 'Mango Pineapple' },
  { id: 'strawberry-watermelon', name: 'Strawberry Watermelon' },
];

test('addPackToItems merges identical flavor mixes by incrementing qty and appends distinct mixes', () => {
  const mixA = { 'kiwi-lemon': 2, 'mango-pineapple': 2, 'strawberry-watermelon': 2 };
  const mixB = { 'kiwi-lemon': 6, 'mango-pineapple': 0, 'strawberry-watermelon': 0 };

  let items = addPackToItems([], mixA, () => 'p1');
  assert.equal(items.length, 1);
  assert.equal(items[0].qty, 1);

  items = addPackToItems(items, mixA, () => 'p2');
  assert.equal(items.length, 1);
  assert.equal(items[0].qty, 2);

  items = addPackToItems(items, mixB, () => 'p3');
  assert.equal(items.length, 2);
  assert.equal(items[1].id, 'p3');

  const totals = computeCartTotals(items, PRICE_BY_ID);
  assert.equal(totals.itemCount, 3);
  assert.equal(totals.total, 1080);
});

test('setCartItemQty and removeCartItemById update totals and delete at zero', () => {
  const mix = { 'kiwi-lemon': 3, 'mango-pineapple': 3, 'strawberry-watermelon': 0 };
  let items = addPackToItems([], mix, () => 'p1');
  items = setCartItemQty(items, 'p1', 4);
  assert.equal(items[0].qty, 4);

  items = setCartItemQty(items, 'p1', 0);
  assert.equal(items.length, 0);

  items = addPackToItems([], mix, () => 'p2');
  items = removeCartItemById(items, 'p2');
  assert.equal(items.length, 0);
});

test('formatPackBreakdown and aggregateFlavorList build readable strings and summed flavor totals', () => {
  const mixA = { 'kiwi-lemon': 2, 'mango-pineapple': 2, 'strawberry-watermelon': 2 };
  const mixB = { 'kiwi-lemon': 4, 'mango-pineapple': 0, 'strawberry-watermelon': 2 };
  assert.equal(formatPackBreakdown(mixA, FLAVORS), '2 Kiwi Lemon, 2 Mango, 2 Strawberry');

  let items = addPackToItems([], mixA, () => 'p1');
  items = setCartItemQty(items, 'p1', 2); // 4 kiwi, 4 mango, 4 straw
  items = addPackToItems(items, mixB, () => 'p2'); // +4 kiwi, +2 straw

  const agg = aggregateFlavorList(items, FLAVORS);
  assert.equal(agg.totalBottles, 18);
  assert.equal(
    agg.plainText,
    '8 x Kiwi Lemon\n4 x Mango Pineapple\n6 x Strawberry Watermelon'
  );
});

test('loadCartItems and saveCartItems handle empty, malformed, and throwing storage safely', () => {
  const store = new Map();
  const fakeStorage = {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => store.set(k, v),
  };

  assert.deepEqual(loadCartItems(fakeStorage, 'cart'), []);
  store.set('cart', '{bad-json');
  assert.deepEqual(loadCartItems(fakeStorage, 'cart'), []);

  const items = addPackToItems([], { 'kiwi-lemon': 6 }, () => 'p1');
  saveCartItems(fakeStorage, 'cart', items);
  assert.equal(loadCartItems(fakeStorage, 'cart').length, 1);

  const throwingStorage = {
    getItem: () => {
      throw new Error('blocked');
    },
    setItem: () => {
      throw new Error('quota');
    },
  };
  assert.deepEqual(loadCartItems(throwingStorage, 'cart'), []);
  assert.doesNotThrow(() => saveCartItems(throwingStorage, 'cart', items));
});
