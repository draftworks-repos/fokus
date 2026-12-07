export function easeInCubic(x) {
  const t = Math.min(1, Math.max(0, x));
  return t * t * t;
}

export function easeOutBack(x) {
  const t = Math.min(1, Math.max(0, x));
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

/**
 * Pure favicon animation state at time `t` (seconds) for canvas of `size` px.
 */
export function computeFaviconFrameState({
  t,
  size,
  hold = 0.8,
  move = 0.45,
  frameCount = 3,
}) {
  const step = hold + move;
  const safeT = Math.max(0, Number.isFinite(t) ? t : 0);
  const stepIndex = Math.floor(safeT / step);
  const idx = ((stepIndex % frameCount) + frameCount) % frameCount;
  const nextIdx = (idx + 1) % frameCount;
  const local = safeT - stepIndex * step;
  const isMoving = local >= hold;

  if (!isMoving) {
    const restBob = Math.sin((local * 2 * Math.PI) / hold) * size * 0.035;
    return {
      idx,
      nextIdx,
      local,
      isMoving: false,
      m: 0,
      currentY: restBob,
      currentRotDeg: 0,
      nextY: size * 1.05,
      nextRotDeg: 8,
      wipeHeight: 0,
    };
  }

  const m = Math.min(1, Math.max(0, (local - hold) / move));
  const outEase = easeInCubic(m);
  const inEase = easeOutBack(m);

  return {
    idx,
    nextIdx,
    local,
    isMoving: true,
    m,
    currentY: -outEase * size * 1.05,
    currentRotDeg: -8 * m,
    nextY: (1 - inEase) * size * 1.05,
    nextRotDeg: 8 * (1 - m),
    wipeHeight: m * size,
  };
}
