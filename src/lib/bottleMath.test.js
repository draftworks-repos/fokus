import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clamp,
  mulberry32,
  computeTravelProgress,
  computePolarOffset,
  getMobileRingScale,
  computeStageRingPosition,
  getCarouselSlot,
  computeBottleTransform,
  computeContainedBottleBounds,
  computeSunburstGradient,
  getNextFlavorIndex,
  filterFruitsForViewport,
} from './bottleMath.js';

test('bottle travel matches contained image sizes at the hero and flavor handoffs', () => {
  for (const [heroWidth, heroHeight, slotWidth, slotHeight] of [
    [512, 768, 430, 537.6],
    [720, 1080, 430, 756],
    [309.47, 464.2, 218.4, 405.12],
  ]) {
    const hero = computeContainedBottleBounds(heroWidth, heroHeight, 2 / 3);
    const flavor = computeContainedBottleBounds(slotWidth, slotHeight, 2 / 3, 1);
    assert.ok(Math.abs(flavor.offsetY + flavor.height - slotHeight) < 1e-9);
    const anchors = [
      { ...hero, docCenterX: 600, docCenterY: 500 },
      { ...flavor, docCenterX: 600, docCenterY: 1300 },
    ];
    let previousHeight = hero.height;
    for (const scrollY of [0, 2, 100, 400, 700, 800]) {
      const result = computeBottleTransform({
        anchors, scrollY, viewportWidth: 1200, viewportHeight: 800,
        baseHeight: hero.height, endScroll: 800,
      });
      const height = result.scale * hero.height;
      assert.ok(height <= previousHeight + 1e-9);
      if (scrollY === 0) assert.equal(height, hero.height);
      if (scrollY === 2) assert.ok(hero.height - height < 0.001);
      if (scrollY === 800) assert.ok(Math.abs(height - flavor.height) < 1e-9);
      previousHeight = height;
    }
  }
});

test('clamp constrains values within bounds', () => {
  assert.equal(clamp(-5, 0, 1), 0);
  assert.equal(clamp(0.42, 0, 1), 0.42);
  assert.equal(clamp(2.5, 0, 1), 1);
});

test('mulberry32 generates deterministic sequence for a fixed seed', () => {
  const a = mulberry32(42069);
  const b = mulberry32(42069);
  const seqA = Array.from({ length: 6 }, () => a());
  const seqB = Array.from({ length: 6 }, () => b());
  assert.deepEqual(seqA, seqB);
  assert.ok(seqA.every((n) => n >= 0 && n < 1));
});

test('computeTravelProgress clamps to [0, 1] and handles zero endScroll', () => {
  assert.equal(computeTravelProgress(0, 900), 0);
  assert.equal(computeTravelProgress(450, 900), 0.5);
  assert.equal(computeTravelProgress(1200, 900), 1);
  assert.equal(computeTravelProgress(100, 0), 0);
});

test('computePolarOffset converts degrees and svh radius accurately', () => {
  const right = computePolarOffset(0, 20);
  assert.ok(Math.abs(right.dxSvh - 20) < 1e-9);
  assert.ok(Math.abs(right.dySvh) < 1e-9);

  const down = computePolarOffset(90, 15);
  assert.ok(Math.abs(down.dxSvh) < 1e-9);
  assert.ok(Math.abs(down.dySvh - 15) < 1e-9);
});

test('getMobileRingScale scales ring radius by min(1, viewportWidth / 480) on mobile', () => {
  assert.equal(getMobileRingScale(1440, false), 1);
  assert.equal(getMobileRingScale(390, true), 390 / 480);
  assert.equal(getMobileRingScale(520, true), 1);
});

test('computeStageRingPosition clamps pieces inside safe stage bounds', () => {
  const posTop = computeStageRingPosition({
    angleDeg: -90,
    rxPx: 400,
    ryPx: 400,
    radiusScale: 1.25,
    originPx: { x: 720, y: 450 },
    pieceRadiusPx: 50,
    bounds: { left: 20, right: 1420, top: 80, bottom: 720 },
  });
  // Clamped top is 80 + 50 = 130 -> dy = 130 - 450 = -320
  assert.equal(posTop.dy, -320);

  const posBottom = computeStageRingPosition({
    angleDeg: 90,
    rxPx: 400,
    ryPx: 400,
    radiusScale: 1.25,
    originPx: { x: 720, y: 450 },
    pieceRadiusPx: 50,
    bounds: { left: 20, right: 1420, top: 80, bottom: 720 },
  });
  // Clamped bottom is 720 - 50 = 670 -> dy = 670 - 450 = 220
  assert.equal(posBottom.dy, 220);
});

test('getCarouselSlot maps indices to 0=center, 1=right, 2=left', () => {
  assert.equal(getCarouselSlot(0, 0, 3), 0);
  assert.equal(getCarouselSlot(1, 0, 3), 1);
  assert.equal(getCarouselSlot(2, 0, 3), 2);
  assert.equal(getCarouselSlot(0, 1, 3), 2);
  assert.equal(getCarouselSlot(1, 1, 3), 0);
  assert.equal(getCarouselSlot(2, 1, 3), 1);
});

test('computeBottleTransform interpolates hero to flavor slot with -10vw swing and -16deg tilt', () => {
  const anchors = [
    { id: 'hero', docCenterX: 720, docCenterY: 486, width: 420, height: 900 },
    { id: 'flavor', docCenterX: 720, docCenterY: 1350, width: 280, height: 630 },
  ];

  const atStart = computeBottleTransform({
    anchors,
    scrollY: 0,
    viewportWidth: 1440,
    viewportHeight: 900,
    baseHeight: 900,
  });
  assert.equal(atStart.progress, 0);
  assert.equal(atStart.x, 720);
  assert.equal(atStart.y, 486);
  assert.equal(atStart.rotate, 0);
  assert.equal(atStart.scale, 1);
  assert.equal(atStart.landed, false);

  const atMid = computeBottleTransform({
    anchors,
    scrollY: 450,
    viewportWidth: 1440,
    viewportHeight: 900,
    baseHeight: 900,
  });
  assert.equal(atMid.progress, 0.5);
  assert.ok(atMid.rotate < -15.9 && atMid.rotate > -16.1);
  assert.ok(Math.abs(atMid.x - (720 - 144)) < 1);

  const atLand = computeBottleTransform({
    anchors,
    scrollY: 900,
    viewportWidth: 1440,
    viewportHeight: 900,
    baseHeight: 900,
  });
  assert.equal(atLand.progress, 1);
  assert.equal(atLand.landed, true);
  assert.equal(atLand.x, 720);
  assert.equal(atLand.y, 450);
  assert.ok(Math.abs(atLand.rotate) < 1e-9);
  assert.ok(Math.abs(atLand.scale - 0.7) < 1e-6);
});

test('computeBottleTransform handles Segment 1 (flavor -> inside) with -12deg swing and scale-up', () => {
  const anchors = [
    { id: 'hero', docCenterX: 720, docCenterY: 486, width: 420, height: 900 },
    { id: 'flavor', docCenterX: 720, docCenterY: 1350, width: 280, height: 576 },
    { id: 'inside', docCenterX: 720, docCenterY: 2450, width: 420, height: 792 },
  ];
  const endScrolls = [1008, 1908];

  const atSeg1Start = computeBottleTransform({
    anchors,
    scrollY: 1008,
    viewportWidth: 1440,
    viewportHeight: 900,
    baseHeight: 900,
    endScrolls,
  });
  assert.equal(atSeg1Start.activeSegmentIndex, 0);
  assert.equal(atSeg1Start.progress, 1);
  assert.equal(atSeg1Start.landed, true);

  const atSeg1Mid = computeBottleTransform({
    anchors,
    scrollY: 1458,
    viewportWidth: 1440,
    viewportHeight: 900,
    baseHeight: 900,
    endScrolls,
  });
  assert.equal(atSeg1Mid.activeSegmentIndex, 1);
  assert.equal(atSeg1Mid.progress, 1);
  assert.ok(Math.abs(atSeg1Mid.segmentProgress - 0.5) < 1e-9);
  assert.ok(atSeg1Mid.rotate < -11.9 && atSeg1Mid.rotate > -12.1);
  assert.ok(atSeg1Mid.scale > 0.64 && atSeg1Mid.scale < 0.88);
  assert.equal(atSeg1Mid.landed, false);

  const atSeg1End = computeBottleTransform({
    anchors,
    scrollY: 1908,
    viewportWidth: 1440,
    viewportHeight: 900,
    baseHeight: 900,
    endScrolls,
  });
  assert.equal(atSeg1End.activeSegmentIndex, 1);
  assert.equal(atSeg1End.segmentProgress, 1);
  assert.equal(atSeg1End.landed, true);
  assert.ok(Math.abs(atSeg1End.rotate) < 1e-9);
  assert.ok(Math.abs(atSeg1End.scale - 0.88) < 1e-6);
});

test('computeBottleTransform holds still during Section 2 pin plateau [seg0End, seg1Start]', () => {
  const anchors = [
    { id: 'hero', docCenterX: 720, docCenterY: 486, width: 420, height: 900 },
    { id: 'flavor', docCenterX: 720, docCenterY: 1380, width: 280, height: 630 },
    { id: 'inside', docCenterX: 720, docCenterY: 2740, width: 420, height: 792 },
  ];
  const endScrolls = [900, 2223];
  const seg1Start = 1215; // 315px Section 2 pin

  const midPin = computeBottleTransform({
    anchors,
    scrollY: 1050,
    viewportWidth: 1440,
    viewportHeight: 900,
    baseHeight: 900,
    endScrolls,
    seg1Start,
  });
  assert.equal(midPin.activeSegmentIndex, 0);
  assert.equal(midPin.landed, true);
  assert.equal(midPin.y, 1380 - 900);

  const afterPinMid = computeBottleTransform({
    anchors,
    scrollY: 1719, // halfway between 1215 and 2223
    viewportWidth: 1440,
    viewportHeight: 900,
    baseHeight: 900,
    endScrolls,
    seg1Start,
  });
  assert.equal(afterPinMid.activeSegmentIndex, 1);
  assert.ok(Math.abs(afterPinMid.segmentProgress - 0.5) < 1e-9);
  assert.equal(afterPinMid.landed, false);
});

test('computeBottleTransform handles Segment 2 (inside -> crate cell 1) drop style with straight gravity drop and wobble', () => {
  const anchors = [
    { id: 'hero', docCenterX: 720, docCenterY: 486, width: 420, height: 900 },
    { id: 'flavor', docCenterX: 720, docCenterY: 1380, width: 280, height: 630 },
    { id: 'inside', docCenterX: 720, docCenterY: 2740, width: 420, height: 792 },
    { id: 'crate-cell-1', docCenterX: 540, docCenterY: 7000, width: 180, height: 270, travelStyle: 'drop' },
  ];
  const endScrolls = [900, 2223, 6723];
  const seg1Start = 1215;
  const seg2Start = 5823; // after 3600px Section 3 pin

  // At p = 0.5 (scrollY = 5823 + 450 = 6273)
  const midDrop = computeBottleTransform({
    anchors,
    scrollY: 6273,
    viewportWidth: 1440,
    viewportHeight: 900,
    baseHeight: 900,
    endScrolls,
    seg1Start,
    seg2Start,
  });
  assert.equal(midDrop.activeSegmentIndex, 2);
  assert.ok(Math.abs(midDrop.segmentProgress - 0.5) < 1e-9);
  // Straight easeInOutSine(0.5) = 0.5 -> midpoint between 720 and 540 = 630 (zero swing offset!)
  assert.ok(Math.abs(midDrop.x - 630) < 1e-6);
  // 6 * sin(pi) * 0.5 = 0 at p=0.5, check p=0.25 for wobble peak
  const quarterDrop = computeBottleTransform({
    anchors,
    scrollY: 5823 + 225,
    viewportWidth: 1440,
    viewportHeight: 900,
    baseHeight: 900,
    endScrolls,
    seg1Start,
    seg2Start,
  });
  // At p=0.25: 6 * sin(pi/2) * 0.75 = 4.5deg
  assert.ok(Math.abs(quarterDrop.rotate - 4.5) < 1e-6);
  for (const drop of [quarterDrop, midDrop]) {
    assert.equal(drop.scaleX, drop.scale);
    assert.equal(drop.scaleY, drop.scale);
  }

  // At landing (p = 1)
  const landedDrop = computeBottleTransform({
    anchors,
    scrollY: 6723,
    viewportWidth: 1440,
    viewportHeight: 900,
    baseHeight: 900,
    endScrolls,
    seg1Start,
    seg2Start,
  });
  assert.equal(landedDrop.activeSegmentIndex, 2);
  assert.equal(landedDrop.landed, true);
  assert.ok(Math.abs(landedDrop.x - 540) < 1e-6);
  assert.ok(Math.abs(landedDrop.y - (7000 - 6723)) < 1e-6);
  assert.ok(Math.abs(landedDrop.scale - 0.3) < 1e-6);
  assert.ok(Math.abs(landedDrop.rotate) < 1e-6);
});

test('computeSunburstGradient builds hard-stop conic gradient', () => {
  const grad = computeSunburstGradient('#35D03B', '#2DB833', 2);
  assert.ok(grad.startsWith('conic-gradient(from 0deg,'));
  assert.ok(grad.includes('#35D03B 0.00deg 90.00deg'));
});

test('getNextFlavorIndex wraps cleanly in both directions', () => {
  assert.equal(getNextFlavorIndex(0, 1, 3), 1);
  assert.equal(getNextFlavorIndex(2, 1, 3), 0);
  assert.equal(getNextFlavorIndex(0, -1, 3), 2);
});

test('filterFruitsForViewport caps fruits at 7 on mobile', () => {
  const items = Array.from({ length: 11 }, (_, i) => ({ id: i }));
  assert.equal(filterFruitsForViewport(items, false).length, 11);
  assert.equal(filterFruitsForViewport(items, true).length, 7);
});
