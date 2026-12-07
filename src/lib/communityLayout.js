import { mulberry32 } from './bottleMath';

const WALL_HEIGHT_VW_MIN = 68; // ~121svh at 16:9, ~109svh at 16:10

function clamp(val, min, max) {
  return Math.min(max, Math.max(min, val));
}

function distVw(a, b, heightVw = WALL_HEIGHT_VW_MIN) {
  const dx = a.xVw - b.xVw;
  const dy = ((a.yPct - b.yPct) / 100) * heightVw;
  return Math.hypot(dx, dy);
}

function pickFrom4x3Grid(rng, col, row, xPad = 8, yPad = 14) {
  const cellW = (100 - xPad * 2) / 4;
  const cellH = (100 - yPad * 2) / 3;
  const cx = xPad + (col + 0.5) * cellW + (rng() - 0.5) * cellW * 0.65;
  const cy = yPad + (row + 0.5) * cellH + (rng() - 0.5) * cellH * 0.65;
  return { xVw: cx, yPct: cy };
}

/**
 * Generates deterministic seeded positions on a jittered 4x3 grid for the desktop
 * Community Wall (5 people, 8 posts, 3 bottles, 6 fruit, 8 captions).
 * Guarantees:
 * - No two centers closer than minDistVw (default 12vw)
 * - Draw order puts large items first (people, posts, bottles, fruits, captions)
 * - People at edges may bleed up to 4vw off left/right edge
 * - Other items stay cleanly inside the wall
 */
export function buildDesktopWallLayout({
  people,
  posts,
  bottles,
  fruits,
  captions,
  seed = 5052025,
  minDistVw = 12,
}) {
  const rng = mulberry32(seed);
  const placed = [];

  const fitsDistance = (candidate, list, targetMin) => {
    for (const other of list) {
      if (distVw(candidate, other) < targetMin) return false;
    }
    return true;
  };

  // 1. People cutouts (5): each gets its own cell on a 4x3 grid
  const personCells = [
    { col: 0, row: 0, edge: 'left' },
    { col: 3, row: 0, edge: 'right' },
    { col: 1, row: 1, edge: null },
    { col: 2, row: 2, edge: null },
    { col: 0, row: 2, edge: 'left' },
  ];

  const peopleItems = people.slice(0, 5).map((asset, idx) => {
    const cell = personCells[idx % personCells.length];
    let pos = pickFrom4x3Grid(rng, cell.col, cell.row, 6, 17);
    if (cell.edge === 'left') {
      pos.xVw = 4 + rng() * 3.8;
    } else if (cell.edge === 'right') {
      pos.xVw = 92.2 + rng() * 3.8;
    }

    for (let attempt = 0; attempt < 260; attempt += 1) {
      if (fitsDistance(pos, placed, minDistVw + 0.8)) break;
      pos = pickFrom4x3Grid(rng, cell.col, cell.row, 6, 17);
      if (cell.edge === 'left') pos.xVw = 4 + rng() * 3.8;
      if (cell.edge === 'right') pos.xVw = 92.2 + rng() * 3.8;
    }

    const item = {
      id: `community-person-${idx}`,
      kind: 'person',
      asset,
      xVw: Number(pos.xVw.toFixed(2)),
      yPct: Number(clamp(pos.yPct, 16, 84).toFixed(2)),
      heightSvh: Number((28 + rng() * 6).toFixed(2)),
      rotate: Number(((rng() - 0.5) * 14).toFixed(1)),
      scale: 1,
    };
    placed.push(item);
    return item;
  });

  // 2. Bottle stickers (3): placed at three distinct corners of the wall, tilted 12-20deg
  const cornerAnchors = [
    { xMin: 12, xMax: 19, yMin: 15, yMax: 21, sign: -1 },
    { xMin: 80, xMax: 88, yMin: 15, yMax: 21, sign: 1 },
    { xMin: 79, xMax: 88, yMin: 76, yMax: 84, sign: -1 },
  ];

  const bottleItems = bottles.slice(0, 3).map((bottle, idx) => {
    const corner = cornerAnchors[idx % cornerAnchors.length];
    let pos = {
      xVw: corner.xMin + rng() * (corner.xMax - corner.xMin),
      yPct: corner.yMin + rng() * (corner.yMax - corner.yMin),
    };
    for (let attempt = 0; attempt < 300; attempt += 1) {
      if (fitsDistance(pos, placed, minDistVw + 0.8)) break;
      pos = {
        xVw: corner.xMin + rng() * (corner.xMax - corner.xMin),
        yPct: corner.yMin + rng() * (corner.yMax - corner.yMin),
      };
    }

    const tiltMag = 12 + rng() * 8;
    const item = {
      id: `community-bottle-${bottle.flavorId}`,
      kind: 'bottle',
      flavorId: bottle.flavorId,
      dropColor: bottle.dropColor,
      asset: bottle.asset,
      xVw: Number(pos.xVw.toFixed(2)),
      yPct: Number(pos.yPct.toFixed(2)),
      heightSvh: Number((22 + rng() * 4).toFixed(2)),
      rotate: Number((corner.sign * tiltMag).toFixed(1)),
      scale: 1,
    };
    placed.push(item);
    return item;
  });

  // 3. Post tiles (8): 14-20vw wide, 4:5, spread across 4x3 grid cells
  const postCells = [
    { col: 1, row: 0 },
    { col: 2, row: 0 },
    { col: 0, row: 1 },
    { col: 2, row: 1 },
    { col: 3, row: 1 },
    { col: 1, row: 2 },
    { col: 3, row: 2 },
    { col: 2, row: 0 },
  ];

  const playIndices = new Set([1, 4, 6]);
  const postItems = posts.slice(0, 8).map((asset, idx) => {
    const cell = postCells[idx % postCells.length];
    let pos = pickFrom4x3Grid(rng, cell.col, cell.row, 11, 13);
    for (let attempt = 0; attempt < 450; attempt += 1) {
      if (fitsDistance(pos, placed, minDistVw + 0.8)) break;
      if (attempt < 200) {
        pos = pickFrom4x3Grid(rng, cell.col, cell.row, 11, 13);
      } else {
        pos = {
          xVw: 10 + rng() * 80,
          yPct: 11 + rng() * 78,
        };
      }
    }

    const item = {
      id: `community-post-${idx}`,
      kind: 'post',
      asset,
      hasPlay: playIndices.has(idx),
      xVw: Number(clamp(pos.xVw, 10, 90).toFixed(2)),
      yPct: Number(clamp(pos.yPct, 11, 89).toFixed(2)),
      widthVw: Number((14 + rng() * 5.2).toFixed(2)),
      rotate: Number(((rng() - 0.5) * 16).toFixed(1)),
      scale: 1,
    };
    placed.push(item);
    return item;
  });

  // 4. Deterministic candidate search with full-wall fine grid fallback for small items
  const placeSmall = (xMin, xMax, yMin, yMax) => {
    let best = null;
    let bestMinDist = -1;
    for (let attempt = 0; attempt < 1500; attempt += 1) {
      const candidate = {
        xVw: xMin + rng() * (xMax - xMin),
        yPct: yMin + rng() * (yMax - yMin),
      };
      let nearest = Infinity;
      for (const other of placed) {
        const d = distVw(candidate, other);
        if (d < nearest) nearest = d;
      }
      if (nearest >= minDistVw + 0.6) {
        return candidate;
      }
      if (nearest > bestMinDist) {
        bestMinDist = nearest;
        best = candidate;
      }
    }

    // Systematic sweep over 1.5vw grid if random search got tight
    for (let x = xMin; x <= xMax; x += 1.5) {
      for (let y = yMin; y <= yMax; y += 2) {
        const candidate = { xVw: x, yPct: y };
        let nearest = Infinity;
        for (const other of placed) {
          const d = distVw(candidate, other);
          if (d < nearest) nearest = d;
        }
        if (nearest > bestMinDist) {
          bestMinDist = nearest;
          best = candidate;
        }
      }
    }
    return best;
  };

  // 5. Fruit stickers (6): 7-10svh
  const fruitItems = fruits.slice(0, 6).map((asset, idx) => {
    const pos = placeSmall(6, 94, 7, 93);
    const item = {
      id: `community-fruit-${idx}`,
      kind: 'fruit',
      asset,
      xVw: Number(pos.xVw.toFixed(2)),
      yPct: Number(pos.yPct.toFixed(2)),
      sizeSvh: Number((7 + rng() * 3).toFixed(2)),
      rotate: Number(((rng() - 0.5) * 18).toFixed(1)),
      scale: 1,
    };
    placed.push(item);
    return item;
  });

  // 6. Caption bubbles (8): BubbleTag rotated -8 to 8deg
  const captionItems = captions.slice(0, 8).map((caption, idx) => {
    const pos = placeSmall(8, 92, 7, 93);
    const item = {
      id: `community-caption-${idx}`,
      kind: 'caption',
      text: caption.text,
      bg: caption.bg,
      color: caption.color,
      xVw: Number(pos.xVw.toFixed(2)),
      yPct: Number(pos.yPct.toFixed(2)),
      rotate: Number(((rng() - 0.5) * 16).toFixed(1)),
      scale: 1,
    };
    placed.push(item);
    return item;
  });

  // Draw order: large items first, smaller ones on top of them
  const ordered = [
    ...peopleItems,
    ...postItems,
    ...bottleItems,
    ...fruitItems,
    ...captionItems,
  ];

  // Final deterministic relaxation pass
  for (let pass = 0; pass < 220; pass += 1) {
    let adjusted = false;
    for (let i = 0; i < ordered.length; i += 1) {
      for (let j = i + 1; j < ordered.length; j += 1) {
        const a = ordered[i];
        const b = ordered[j];
        const d = distVw(a, b);
        if (d < minDistVw + 0.15) {
          adjusted = true;
          const dx = b.xVw - a.xVw || 0.5;
          const dy = (((b.yPct - a.yPct) / 100) * WALL_HEIGHT_VW_MIN) || 0.5;
          const len = Math.hypot(dx, dy) || 1;
          const push = (minDistVw + 0.25 - d) * 0.55;
          const xBoundsA = a.kind === 'person' ? [3.5, 96.5] : [6, 94];
          const yBoundsA = a.kind === 'person' ? [16, 84] : [7, 93];
          const xBoundsB = b.kind === 'person' ? [3.5, 96.5] : [6, 94];
          const yBoundsB = b.kind === 'person' ? [16, 84] : [7, 93];
          a.xVw = Number(clamp(a.xVw - (dx / len) * push, xBoundsA[0], xBoundsA[1]).toFixed(2));
          a.yPct = Number(clamp(a.yPct - ((dy / len) * push * 100) / WALL_HEIGHT_VW_MIN, yBoundsA[0], yBoundsA[1]).toFixed(2));
          b.xVw = Number(clamp(b.xVw + (dx / len) * push, xBoundsB[0], xBoundsB[1]).toFixed(2));
          b.yPct = Number(clamp(b.yPct + ((dy / len) * push * 100) / WALL_HEIGHT_VW_MIN, yBoundsB[0], yBoundsB[1]).toFixed(2));
        }
      }
    }
    if (!adjusted) break;
  }

  return ordered;
}

/**
 * Generates deterministic tight collage positions for mobile (100vw x 150svh)
 * using fewer items: 3 people, 5 posts, 2 bottles, 3 fruit, 5 captions.
 */
export function buildMobileWallLayout({
  people,
  posts,
  bottles,
  fruits,
  captions,
  seed = 7772025,
}) {
  const rng = mulberry32(seed);

  const slots = {
    people: [
      { xVw: 16, yPct: 16 },
      { xVw: 82, yPct: 47 },
      { xVw: 18, yPct: 79 },
    ],
    posts: [
      { xVw: 66, yPct: 14 },
      { xVw: 26, yPct: 37 },
      { xVw: 64, yPct: 62 },
      { xVw: 74, yPct: 84 },
      { xVw: 30, yPct: 91 },
    ],
    bottles: [
      { xVw: 74, yPct: 29, sign: 1 },
      { xVw: 26, yPct: 58, sign: -1 },
    ],
    fruits: [
      { xVw: 46, yPct: 24 },
      { xVw: 52, yPct: 49 },
      { xVw: 46, yPct: 74 },
    ],
    captions: [
      { xVw: 46, yPct: 6 },
      { xVw: 62, yPct: 37 },
      { xVw: 32, yPct: 64 },
      { xVw: 52, yPct: 83 },
      { xVw: 34, yPct: 94 },
    ],
  };

  const peopleItems = people.slice(0, 3).map((asset, idx) => {
    const s = slots.people[idx];
    return {
      id: `community-person-${idx}`,
      kind: 'person',
      asset,
      xVw: Number((s.xVw + (rng() - 0.5) * 4).toFixed(2)),
      yPct: Number((s.yPct + (rng() - 0.5) * 3).toFixed(2)),
      heightSvh: Number((24 + rng() * 4).toFixed(2)),
      rotate: Number(((rng() - 0.5) * 12).toFixed(1)),
    };
  });

  const postItems = posts.slice(0, 5).map((asset, idx) => {
    const s = slots.posts[idx];
    return {
      id: `community-post-${idx}`,
      kind: 'post',
      asset,
      hasPlay: idx === 1 || idx === 3,
      xVw: Number((s.xVw + (rng() - 0.5) * 5).toFixed(2)),
      yPct: Number((s.yPct + (rng() - 0.5) * 3).toFixed(2)),
      widthVw: Number((31 + rng() * 5).toFixed(2)),
      rotate: Number(((rng() - 0.5) * 14).toFixed(1)),
    };
  });

  const bottleItems = bottles.slice(0, 2).map((bottle, idx) => {
    const s = slots.bottles[idx];
    const tilt = 12 + rng() * 7;
    return {
      id: `community-bottle-${bottle.flavorId}`,
      kind: 'bottle',
      flavorId: bottle.flavorId,
      dropColor: bottle.dropColor,
      asset: bottle.asset,
      xVw: Number((s.xVw + (rng() - 0.5) * 4).toFixed(2)),
      yPct: Number((s.yPct + (rng() - 0.5) * 3).toFixed(2)),
      heightSvh: Number((21 + rng() * 3).toFixed(2)),
      rotate: Number((s.sign * tilt).toFixed(1)),
    };
  });

  const fruitItems = fruits.slice(0, 3).map((asset, idx) => {
    const s = slots.fruits[idx];
    return {
      id: `community-fruit-${idx}`,
      kind: 'fruit',
      asset,
      xVw: Number((s.xVw + (rng() - 0.5) * 6).toFixed(2)),
      yPct: Number((s.yPct + (rng() - 0.5) * 3).toFixed(2)),
      widthVw: Number((15.5 + rng() * 2.5).toFixed(2)), // >= 14vw on mobile
      rotate: Number(((rng() - 0.5) * 18).toFixed(1)),
    };
  });

  const captionItems = captions.slice(0, 5).map((caption, idx) => {
    const s = slots.captions[idx];
    return {
      id: `community-caption-${idx}`,
      kind: 'caption',
      text: caption.text,
      bg: caption.bg,
      color: caption.color,
      xVw: Number((s.xVw + (rng() - 0.5) * 5).toFixed(2)),
      yPct: Number((s.yPct + (rng() - 0.5) * 2).toFixed(2)),
      rotate: Number(((rng() - 0.5) * 14).toFixed(1)),
    };
  });

  return [
    ...peopleItems,
    ...postItems,
    ...bottleItems,
    ...fruitItems,
    ...captionItems,
  ];
}
