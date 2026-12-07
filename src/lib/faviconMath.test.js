import test from 'node:test';
import assert from 'node:assert/strict';
import { computeFaviconFrameState } from './faviconMath.js';

test('computeFaviconFrameState produces gentle rest bob during HOLD and vertical wipe swap during MOVE', () => {
  const size = 100;
  const hold = 0.8;
  const move = 0.45;

  // Mid-rest in frame 0 (local = 0.2 -> sin(pi/2) = 1 -> +3.5px bob)
  const rest = computeFaviconFrameState({ t: 0.2, size, hold, move, frameCount: 3 });
  assert.equal(rest.idx, 0);
  assert.equal(rest.nextIdx, 1);
  assert.equal(rest.isMoving, false);
  assert.ok(Math.abs(rest.currentY - 3.5) < 0.01);
  assert.equal(rest.wipeHeight, 0);

  // Mid-transition in frame 0 -> 1 (local = 0.8 + 0.225 = 1.025 -> m = 0.5)
  const midMove = computeFaviconFrameState({ t: 1.025, size, hold, move, frameCount: 3 });
  assert.equal(midMove.idx, 0);
  assert.equal(midMove.nextIdx, 1);
  assert.equal(midMove.isMoving, true);
  assert.ok(Math.abs(midMove.m - 0.5) < 0.001);
  assert.ok(midMove.currentY < 0);
  assert.ok(midMove.currentRotDeg < 0);
  assert.ok(Math.abs(midMove.wipeHeight - 50) < 0.1);

  // Wraps cleanly to frame 1 after step = 1.25s
  const frame1 = computeFaviconFrameState({ t: 1.3, size, hold, move, frameCount: 3 });
  assert.equal(frame1.idx, 1);
  assert.equal(frame1.nextIdx, 2);

  // Near end of move shows small overshoot (easeOutBack > 1 -> nextY < 0)
  const overshoot = computeFaviconFrameState({ t: 1.18, size, hold, move, frameCount: 3 });
  assert.equal(overshoot.isMoving, true);
  assert.ok(overshoot.nextY < 0);
});
