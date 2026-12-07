import { useEffect, useRef } from 'react';
import { FLAVORS_BY_ID } from '../../data/flavors';
import { useFlavor } from '../../context/FlavorContext';
import {
  SPLASH_EXCLUDE_SELECTOR,
  SPLASH_SECTION_SELECTOR,
  getSplashTrailColor,
  shouldEmitSplashTrail,
} from '../../lib/splashTrail';
import './SplashTrail.css';

const SPAWN_DISTANCE_PX = 42;
const MIN_INTERVAL_MS = 28;
const KIWI_DROP_COLOR = FLAVORS_BY_ID['kiwi-lemon'].colors.drop;

export default function SplashTrail() {
  const {
    activeFlavor,
    isMobile,
    reducedMotion,
    loaderDone,
    triggerCursorSplash,
  } = useFlavor();

  const lastPosRef = useRef(null);
  const lastSpawnTimeRef = useRef(0);
  const accumDistRef = useRef(0);
  const activeDropColorRef = useRef(activeFlavor.colors.drop);

  useEffect(() => {
    activeDropColorRef.current = activeFlavor.colors.drop;
  }, [activeFlavor.colors.drop]);

  useEffect(() => {
    if (reducedMotion || isMobile || !loaderDone) return undefined;

    const isTouchViewport = window.matchMedia('(pointer: coarse)').matches;
    if (isTouchViewport) return undefined;

    const onPointerMove = (e) => {
      const target = e.target;
      if (!(target instanceof Element)) return;

      const sectionMatch = target.closest(SPLASH_SECTION_SELECTOR);
      const isExcludedTarget = Boolean(target.closest(SPLASH_EXCLUDE_SELECTOR));

      const decision = shouldEmitSplashTrail({
        isHidden: document.hidden,
        pointerType: e.pointerType,
        buttons: e.buttons,
        inSiteSection: Boolean(sectionMatch),
        isExcludedTarget,
      });

      if (!decision.allowed) {
        lastPosRef.current = decision.resetPos
          ? null
          : { x: e.clientX, y: e.clientY, t: performance.now() };
        return;
      }

      const now = performance.now();
      const prev = lastPosRef.current;
      if (!prev) {
        lastPosRef.current = { x: e.clientX, y: e.clientY, t: now };
        return;
      }

      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      const dist = Math.hypot(dx, dy);
      const dtSec = Math.max(0.008, (now - prev.t) / 1000);

      lastPosRef.current = { x: e.clientX, y: e.clientY, t: now };
      accumDistRef.current += dist;

      if (
        accumDistRef.current >= SPAWN_DISTANCE_PX &&
        now - lastSpawnTimeRef.current >= MIN_INTERVAL_MS
      ) {
        accumDistRef.current %= SPAWN_DISTANCE_PX;
        lastSpawnTimeRef.current = now;
        const vx = dx / dtSec;
        const vy = dy / dtSec;
        const dropColor = getSplashTrailColor({
          isHero: sectionMatch.id === 'hero',
          activeDropColor: activeDropColorRef.current,
          kiwiDropColor: KIWI_DROP_COLOR,
        });
        triggerCursorSplash(e.clientX, e.clientY, vx, vy, dropColor, 5);
      }
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
    };
  }, [isMobile, loaderDone, reducedMotion, triggerCursorSplash]);

  // All splash rendering uses DropCanvas liquid drops (no PNG sprites)
  return null;
}
