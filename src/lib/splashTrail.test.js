import test from 'node:test';
import assert from 'node:assert/strict';
import { getSplashTrailColor, shouldEmitSplashTrail } from './splashTrail';

test('getSplashTrailColor keeps Kiwi drop color in Hero and active flavor color in later sections', () => {
  const kiwiDrop = '#26B52B';
  const mangoDrop = '#FFA200';
  const berryDrop = '#E8251C';

  assert.equal(
    getSplashTrailColor({ isHero: true, activeDropColor: berryDrop, kiwiDropColor: kiwiDrop }),
    kiwiDrop
  );
  assert.equal(
    getSplashTrailColor({ isHero: false, activeDropColor: mangoDrop, kiwiDropColor: kiwiDrop }),
    mangoDrop
  );
  assert.equal(
    getSplashTrailColor({ isHero: false, activeDropColor: berryDrop, kiwiDropColor: kiwiDrop }),
    berryDrop
  );
});

test('shouldEmitSplashTrail allows free mouse movement across all site sections and blocks drags/excluded UI/touch', () => {
  assert.deepEqual(
    shouldEmitSplashTrail({
      isHidden: false,
      pointerType: 'mouse',
      buttons: 0,
      inSiteSection: true,
      isExcludedTarget: false,
    }),
    { allowed: true, resetPos: false }
  );

  assert.deepEqual(
    shouldEmitSplashTrail({
      isHidden: false,
      pointerType: 'mouse',
      buttons: 1,
      inSiteSection: true,
      isExcludedTarget: false,
    }),
    { allowed: false, resetPos: false }
  );

  assert.deepEqual(
    shouldEmitSplashTrail({
      isHidden: false,
      pointerType: 'mouse',
      buttons: 0,
      inSiteSection: true,
      isExcludedTarget: true,
    }),
    { allowed: false, resetPos: false }
  );

  assert.deepEqual(
    shouldEmitSplashTrail({
      isHidden: false,
      pointerType: 'mouse',
      buttons: 0,
      inSiteSection: false,
      isExcludedTarget: false,
    }),
    { allowed: false, resetPos: true }
  );

  assert.deepEqual(
    shouldEmitSplashTrail({
      isHidden: false,
      pointerType: 'touch',
      buttons: 0,
      inSiteSection: true,
      isExcludedTarget: false,
    }),
    { allowed: false, resetPos: false }
  );
});
