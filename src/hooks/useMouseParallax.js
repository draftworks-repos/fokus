import { useEffect, useRef } from 'react';

/**
 * Tracks normalized pointer offset [-1, 1] relative to viewport center
 * and invokes callback on pointer move (paused on mobile, hidden tab, or reduced motion).
 */
export function useMouseParallax(enabled, onMove) {
  const callbackRef = useRef(onMove);
  callbackRef.current = onMove;

  useEffect(() => {
    if (!enabled) return;

    let rafId = 0;
    let targetX = 0;
    let targetY = 0;

    const handlePointerMove = (e) => {
      if (document.hidden) return;
      const vw = window.innerWidth || 1;
      const vh = window.innerHeight || 1;
      targetX = (e.clientX / vw - 0.5) * 2;
      targetY = (e.clientY / vh - 0.5) * 2;

      if (!rafId) {
        rafId = requestAnimationFrame(() => {
          rafId = 0;
          callbackRef.current?.(targetX, targetY);
        });
      }
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [enabled]);
}
