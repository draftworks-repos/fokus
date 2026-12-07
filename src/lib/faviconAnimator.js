import { FAVICON_FRAMES, HOLD, MOVE } from '../data/favicon';
import { computeFaviconFrameState } from './faviconMath';

const T0 = typeof performance !== 'undefined' ? performance.now() : Date.now();

let cachedPromise = null;
let cachedFrames = null;
let tabStarted = false;
let tabIntervalId = null;

export function getFaviconElapsed() {
  const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
  return (now - T0) / 1000;
}

export function getCachedFaviconFrames() {
  return cachedFrames;
}

function probeTopLeftTransparent(img) {
  try {
    const probe = document.createElement('canvas');
    probe.width = 1;
    probe.height = 1;
    const pCtx = probe.getContext('2d');
    if (!pCtx) return true;
    pCtx.clearRect(0, 0, 1, 1);
    pCtx.drawImage(img, 0, 0, 1, 1, 0, 0, 1, 1);
    const alpha = pCtx.getImageData(0, 0, 1, 1).data[3];
    return alpha < 250;
  } catch {
    return true;
  }
}

function loadSingleImage(frame) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = async () => {
      try {
        if (typeof img.decode === 'function') {
          await img.decode();
        }
      } catch {
        // Fallback to already-loaded image element if decode rejects on decoded frames
      }
      if (!img.naturalWidth || !img.naturalHeight) {
        reject(new Error(`Invalid dimensions for ${frame.src}`));
        return;
      }
      resolve({
        img,
        bg: frame.bg,
        src: frame.src,
        isTransparent: probeTopLeftTransparent(img),
      });
    };
    img.onerror = () => {
      reject(new Error(`Failed to load favicon frame: ${frame.src}`));
    };
    img.src = frame.src;
  });
}

/**
 * Loads and caches all favicon frames once. Returns null cleanly if any frame fails to load.
 */
export function loadFaviconImages() {
  if (cachedFrames) return Promise.resolve(cachedFrames);
  if (cachedPromise) return cachedPromise;

  cachedPromise = Promise.all(FAVICON_FRAMES.map(loadSingleImage))
    .then((frames) => {
      cachedFrames = frames;
      return frames;
    })
    .catch(() => {
      cachedFrames = null;
      return null;
    });

  return cachedPromise;
}

function drawBottleContained(ctx, img, size, centerYOffset, rotDeg) {
  const pad = size * 0.08;
  const maxW = size - pad * 2;
  const maxH = size - pad * 2;
  const aspect = img.naturalWidth / Math.max(1, img.naturalHeight);
  let drawH = maxH;
  let drawW = drawH * aspect;
  if (drawW > maxW) {
    drawW = maxW;
    drawH = drawW / Math.max(0.01, aspect);
  }

  ctx.save();
  ctx.translate(size / 2, size / 2 + centerYOffset);
  if (rotDeg !== 0) {
    ctx.rotate((rotDeg * Math.PI) / 180);
  }
  ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
  ctx.restore();
}

/**
 * Draws a single square frame of the animated bottle favicon onto `ctx` at time `t` (seconds).
 */
export function drawFaviconFrame(ctx, size, t, frames = cachedFrames) {
  if (!ctx || !frames || frames.length === 0) return false;

  const state = computeFaviconFrameState({
    t,
    size,
    hold: HOLD,
    move: MOVE,
    frameCount: frames.length,
  });

  const currentFrame = frames[state.idx];
  const nextFrame = frames[state.nextIdx];
  const radius = size * 0.22;

  ctx.save();
  ctx.clearRect(0, 0, size, size);

  // Rounded-square clip path
  ctx.beginPath();
  ctx.moveTo(radius, 0);
  ctx.lineTo(size - radius, 0);
  ctx.quadraticCurveTo(size, 0, size, radius);
  ctx.lineTo(size, size - radius);
  ctx.quadraticCurveTo(size, size, size - radius, size);
  ctx.lineTo(radius, size);
  ctx.quadraticCurveTo(0, size, 0, size - radius);
  ctx.lineTo(0, radius);
  ctx.quadraticCurveTo(0, 0, radius, 0);
  ctx.closePath();
  ctx.clip();

  // Background fill + bottom-to-top wipe (only for transparent-corner frames)
  if (currentFrame.isTransparent) {
    ctx.fillStyle = currentFrame.bg;
    ctx.fillRect(0, 0, size, size);
  }
  if (state.isMoving && nextFrame.isTransparent && state.wipeHeight > 0) {
    ctx.fillStyle = nextFrame.bg;
    ctx.fillRect(0, size - state.wipeHeight, size, state.wipeHeight);
  }

  if (currentFrame.isTransparent || (state.isMoving && nextFrame.isTransparent)) {
    const sheen = ctx.createLinearGradient(0, 0, 0, size * 0.6);
    sheen.addColorStop(0, 'rgba(255, 255, 255, 0.14)');
    sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, size, size * 0.6);
  }

  if (!state.isMoving) {
    drawBottleContained(ctx, currentFrame.img, size, state.currentY, 0);
  } else {
    drawBottleContained(ctx, currentFrame.img, size, state.currentY, state.currentRotDeg);
    drawBottleContained(ctx, nextFrame.img, size, state.nextY, state.nextRotDeg);
  }

  ctx.restore();
  return true;
}

function replaceTabIcon(dataUrl) {
  if (typeof document === 'undefined' || !document.head) return;
  const oldLinks = document.head.querySelectorAll('link[rel="icon"]');
  oldLinks.forEach((node) => node.remove());

  const link = document.createElement('link');
  link.rel = 'icon';
  link.type = 'image/png';
  link.sizes = '64x64';
  link.href = dataUrl;
  document.head.appendChild(link);
}

/**
 * Starts the synced browser tab icon animation while the desktop app is mounted.
 */
export function startTabFavicon() {
  if (typeof window === 'undefined' || typeof document === 'undefined' || tabStarted) {
    return () => {};
  }
  tabStarted = true;

  let cancelled = false;

  loadFaviconImages().then((frames) => {
    if (cancelled || !frames) return;

    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const renderTick = (timeSec) => {
      if (drawFaviconFrame(ctx, 64, timeSec, frames)) {
        try {
          replaceTabIcon(canvas.toDataURL('image/png'));
        } catch {
          // Ignore canvas export failures
        }
      }
    };

    if (prefersReduced) {
      renderTick(0);
      return;
    }

    renderTick(getFaviconElapsed());
    tabIntervalId = window.setInterval(() => {
      renderTick(getFaviconElapsed());
    }, 80);
  });

  return () => {
    cancelled = true;
    if (tabIntervalId !== null) {
      clearInterval(tabIntervalId);
      tabIntervalId = null;
    }
    tabStarted = false;
  };
}
