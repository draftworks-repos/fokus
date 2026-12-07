export function clamp(value, min, max) {
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

// Match the rendered image inside an object-fit: contain box.
export function computeContainedBottleBounds(width, height, aspectRatio, alignY = 0.5) {
  const imageHeight = Math.min(height, width / aspectRatio);
  const imageWidth = imageHeight * aspectRatio;
  return {
    width: imageWidth,
    height: imageHeight,
    offsetX: (width - imageWidth) / 2,
    offsetY: (height - imageHeight) * alignY,
  };
}

export function easeInOutCubic(t) {
  const p = clamp(t, 0, 1);
  return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
}

export function easeInOutSine(t) {
  const p = clamp(t, 0, 1);
  return -(Math.cos(Math.PI * p) - 1) / 2;
}

/**
 * Deterministic PRNG (mulberry32) so seeded layouts stay identical across reloads.
 */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function computeTravelProgress(scrollY, endScroll) {
  if (!Number.isFinite(endScroll) || endScroll <= 0) {
    return 0;
  }
  return clamp(scrollY / endScroll, 0, 1);
}

/**
 * Compute polar offsets in svh units (0 deg = right, 90 deg = down).
 */
export function computePolarOffset(angleDeg, distSvh) {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    dxSvh: Math.cos(rad) * distSvh || 0,
    dySvh: Math.sin(rad) * distSvh || 0,
  };
}

/**
 * Computes mobile-aware ring radius scale factor: min(1, viewportWidth / 480).
 */
export function getMobileRingScale(viewportWidth, isMobile) {
  if (!isMobile) return 1;
  return Math.min(1, Math.max(240, viewportWidth) / 480);
}

/**
 * Computes elliptical ring pixel offset around an origin and clamps within safe stage bounds
 * so ring items never overlap navbar, foot text, or marquee tape.
 */
export function computeStageRingPosition({
  angleDeg,
  rxPx,
  ryPx,
  radiusScale = 1,
  originPx,
  pieceRadiusPx = 40,
  bounds,
}) {
  const rad = (angleDeg * Math.PI) / 180;
  const rawX = originPx.x + Math.cos(rad) * rxPx * radiusScale;
  const rawY = originPx.y + Math.sin(rad) * ryPx * radiusScale;

  if (!bounds) {
    return { dx: rawX - originPx.x, dy: rawY - originPx.y };
  }

  const minX = bounds.left + pieceRadiusPx;
  const maxX = Math.max(minX, bounds.right - pieceRadiusPx);
  const minY = bounds.top + pieceRadiusPx;
  const maxY = Math.max(minY, bounds.bottom - pieceRadiusPx);

  const clampedX = clamp(rawX, minX, maxX);
  const clampedY = clamp(rawY, minY, maxY);

  return {
    dx: clampedX - originPx.x,
    dy: clampedY - originPx.y,
  };
}

/**
 * Carousel slot for 3-bottle FlavorNav.
 * Returns 0 (center), 1 (right), 2 (left).
 */
export function getCarouselSlot(index, activeIndex, total = 3) {
  if (total <= 0) return 0;
  return (((index - activeIndex) % total) + total) % total;
}

/**
 * Computes viewport-space transform for the traveling BottleStage across N ordered anchors.
 * Segment 0 (hero -> flavor): swing -10vw, tilt -16deg*sin(pi*p).
 * Segment 1 (flavor -> inside): swing -6vw, tilt -12deg*sin(pi*p), scales smoothly to inside size.
 */
export function computeBottleTransform({
  anchors,
  scrollY,
  viewportWidth,
  viewportHeight,
  baseHeight,
  endScroll: customEndScroll,
  endScrolls,
  seg1Start: customSeg1Start,
  seg2Start: customSeg2Start,
  segmentStyles,
}) {
  if (!anchors || anchors.length === 0 || baseHeight <= 0) {
    return {
      x: 0,
      y: 0,
      scale: 1,
      scaleX: 1,
      scaleY: 1,
      rotate: 0,
      progress: 0,
      segmentProgress: 0,
      activeSegmentIndex: 0,
      landed: false,
    };
  }

  if (anchors.length === 1) {
    const a = anchors[0];
    const s = a.height / baseHeight;
    return {
      x: a.docCenterX,
      y: a.docCenterY - scrollY,
      scale: s,
      scaleX: s,
      scaleY: s,
      rotate: 0,
      progress: 0,
      segmentProgress: 0,
      activeSegmentIndex: 0,
      landed: true,
    };
  }

  const seg0End = Math.max(
    1,
    Number.isFinite(endScrolls?.[0])
      ? endScrolls[0]
      : Number.isFinite(customEndScroll)
        ? customEndScroll
        : anchors[1].docCenterY - viewportHeight / 2
  );

  const seg1Start = Number.isFinite(customSeg1Start) ? Math.max(seg0End, customSeg1Start) : seg0End;
  const hasSeg1 = anchors.length >= 3 && Number.isFinite(endScrolls?.[1]) && endScrolls[1] > seg1Start + 1;
  const seg1EndVal = hasSeg1 ? endScrolls[1] : seg1Start;
  const seg2Start = Number.isFinite(customSeg2Start)
    ? Math.max(seg1EndVal, customSeg2Start)
    : seg1EndVal;
  const hasSeg2 =
    hasSeg1 && anchors.length >= 4 && Number.isFinite(endScrolls?.[2]) && endScrolls[2] > seg2Start + 1;

  // Use Segment 2 (inside -> crate-cell-1) once scroll passes Section 3 pin end (seg2Start)
  const activeSegmentIndex =
    hasSeg2 && scrollY > seg2Start ? 2 : hasSeg1 && scrollY > seg1Start ? 1 : 0;

  if (activeSegmentIndex === 0) {
    const from = anchors[0];
    const to = anchors[1];
    const p = clamp(scrollY / seg0End, 0, 1);
    const eased = easeInOutCubic(p);

    const fromViewportX = from.docCenterX;
    const fromViewportY = from.docCenterY - scrollY;
    // Hold steady at pinned viewport center while scrollY is inside [seg0End, seg1Start]
    const effectiveScrollY = Math.min(scrollY, seg0End);
    const toViewportX = to.docCenterX;
    const toViewportY = to.docCenterY - effectiveScrollY;

    const arcWave = Math.sin(Math.PI * p);
    const arcOffsetX = arcWave * (-0.1 * viewportWidth) || 0;
    const rotate = -16 * arcWave || 0;

    const x = lerp(fromViewportX, toViewportX, eased) + arcOffsetX;
    const y = lerp(fromViewportY, toViewportY, eased);
    const targetHeight = lerp(from.height, to.height, eased);
    const scale = targetHeight / baseHeight;

    let squashAmt = 0;
    if (p > 0.92 && p < 1) {
      const u = (p - 0.92) / 0.08;
      squashAmt = Math.sin(u * Math.PI) * 0.055;
    }

    return {
      x,
      y,
      scale,
      scaleX: scale * (1 + squashAmt),
      scaleY: scale * (1 - squashAmt),
      rotate,
      progress: p,
      segmentProgress: p,
      activeSegmentIndex: 0,
      landed: p >= 0.998,
    };
  }

  if (activeSegmentIndex === 1) {
    // Segment 1: flavor (anchors[1]) -> inside (anchors[2]) ('swing' default)
    const from = anchors[1];
    const to = anchors[2];
    const seg1End = Math.max(seg1Start + 1, endScrolls[1]);
    const p1 = clamp((scrollY - seg1Start) / (seg1End - seg1Start), 0, 1);
    const eased1 = easeInOutCubic(p1);

    const pinShift = seg1Start - seg0End;
    const fromViewportX = from.docCenterX;
    const fromViewportY = from.docCenterY + pinShift - scrollY;
    const toViewportX = to.docCenterX;
    // Hold steady during Section 3 pin plateau [seg1End, seg2Start]
    const effectiveInsideScrollY = Math.min(scrollY, seg1End);
    const toViewportY = to.docCenterY - effectiveInsideScrollY;

    const arcWave1 = Math.sin(Math.PI * p1);
    const arcOffsetX1 = arcWave1 * (-0.06 * viewportWidth) || 0;
    const rotate1 = -12 * arcWave1 || 0;

    const x1 = lerp(fromViewportX, toViewportX, eased1) + arcOffsetX1;
    const y1 = lerp(fromViewportY, toViewportY, eased1);
    const targetHeight1 = lerp(from.height, to.height, eased1);
    const scale1 = targetHeight1 / baseHeight;

    let squashAmt1 = 0;
    if (p1 > 0.92 && p1 < 1) {
      const u = (p1 - 0.92) / 0.08;
      squashAmt1 = Math.sin(u * Math.PI) * 0.04;
    }

    return {
      x: x1,
      y: y1,
      scale: scale1,
      scaleX: scale1 * (1 + squashAmt1),
      scaleY: scale1 * (1 - squashAmt1),
      rotate: rotate1,
      progress: 1,
      segmentProgress: p1,
      activeSegmentIndex: 1,
      landed: p1 >= 0.998,
    };
  }

  // Segment 2: inside (anchors[2]) -> crate cell 1 (anchors[3]) ('drop' style)
  const from = anchors[2];
  const to = anchors[3];
  const seg2End = Math.max(seg2Start + 1, endScrolls[2]);
  const p2 = clamp((scrollY - seg2Start) / (seg2End - seg2Start), 0, 1);
  const style2 = segmentStyles?.[2] || to.travelStyle || 'drop';

  const insidePinShift = seg2Start - seg1EndVal;
  const fromViewportX = from.docCenterX;
  const fromViewportY = from.docCenterY + insidePinShift - scrollY;
  const toViewportX = to.docCenterX;
  const toViewportY = to.docCenterY - scrollY;

  if (style2 === 'drop') {
    const startScale = from.height / baseHeight;
    const endScale = to.height / baseHeight;
    const scale = lerp(startScale, endScale, Math.pow(p2, 0.8));

    const x = lerp(fromViewportX, toViewportX, easeInOutSine(p2));
    const y = lerp(fromViewportY, toViewportY, Math.pow(p2, 2.4));
    const rotate = 6 * Math.sin(2 * Math.PI * p2) * (1 - p2) || 0;

    return {
      x,
      y,
      scale,
      scaleX: scale,
      scaleY: scale,
      rotate,
      progress: 1,
      segmentProgress: p2,
      activeSegmentIndex: 2,
      landed: p2 >= 0.998,
    };
  }

  // Fallback generic swing if ever configured as 'swing'
  const eased2 = easeInOutCubic(p2);
  const arcWave2 = Math.sin(Math.PI * p2);
  const targetHeight2 = lerp(from.height, to.height, eased2);
  const scale2 = targetHeight2 / baseHeight;
  return {
    x: lerp(fromViewportX, toViewportX, eased2) + arcWave2 * (-0.06 * viewportWidth),
    y: lerp(fromViewportY, toViewportY, eased2),
    scale: scale2,
    scaleX: scale2,
    scaleY: scale2,
    rotate: -12 * arcWave2 || 0,
    progress: 1,
    segmentProgress: p2,
    activeSegmentIndex: 2,
    landed: p2 >= 0.998,
  };
}

/**
 * Generates hard-stop conic-gradient sunburst CSS string.
 */
export function computeSunburstGradient(bg, ray, rayCount = 14) {
  const step = 360 / (rayCount * 2);
  const stops = [];
  for (let i = 0; i < rayCount * 2; i++) {
    const start = (i * step).toFixed(2);
    const end = ((i + 1) * step).toFixed(2);
    const color = i % 2 === 0 ? bg : ray;
    stops.push(`${color} ${start}deg ${end}deg`);
  }
  return `conic-gradient(from 0deg, ${stops.join(', ')})`;
}

/**
 * Computes next flavor index with wrap-around for arrow keys / swipe.
 */
export function getNextFlavorIndex(currentIndex, direction, total) {
  if (total <= 0) return 0;
  return (((currentIndex + direction) % total) + total) % total;
}

/**
 * Caps fruits on mobile while preserving visual balance.
 */
export function filterFruitsForViewport(fruits, isMobile, maxMobile = 7) {
  if (!Array.isArray(fruits)) return [];
  if (!isMobile || fruits.length <= maxMobile) return fruits;
  return fruits.slice(0, maxMobile);
}
