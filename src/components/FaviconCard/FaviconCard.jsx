import { useEffect, useRef, useState } from 'react';
import {
  drawFaviconFrame,
  getCachedFaviconFrames,
  getFaviconElapsed,
  loadFaviconImages,
} from '../../lib/faviconAnimator';
import { useFlavor } from '../../context/FlavorContext';
import './FaviconCard.css';

export default function FaviconCard({ active = false, boost = false, className = '' }) {
  const { reducedMotion } = useFlavor();
  const canvasRef = useRef(null);
  const [frames, setFrames] = useState(() => getCachedFaviconFrames());
  const boostUntilRef = useRef(0);
  const boostOffsetRef = useRef(0);
  const prevBoostRef = useRef(false);

  useEffect(() => {
    let mounted = true;
    if (!frames) {
      loadFaviconImages().then((loaded) => {
        if (mounted && loaded) setFrames(loaded);
      });
    }
    return () => {
      mounted = false;
    };
  }, [frames]);

  // Trigger a 0.8s 1.6x clock speed boost when hovered
  useEffect(() => {
    if (boost && !prevBoostRef.current) {
      boostUntilRef.current = performance.now() + 800;
    }
    prevBoostRef.current = boost;
  }, [boost]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !frames) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    if (reducedMotion) {
      drawFaviconFrame(ctx, 192, 0, frames);
      return undefined;
    }

    if (!active) {
      return undefined;
    }

    let rafId = 0;
    let lastNow = performance.now();

    const tick = (now) => {
      const dtSec = Math.min(0.05, Math.max(0, (now - lastNow) / 1000));
      lastNow = now;

      if (now < boostUntilRef.current) {
        boostOffsetRef.current += dtSec * 0.6;
      }

      drawFaviconFrame(ctx, 192, getFaviconElapsed() + boostOffsetRef.current, frames);
      rafId = requestAnimationFrame(tick);
    };

    drawFaviconFrame(ctx, 192, getFaviconElapsed() + boostOffsetRef.current, frames);
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
    };
  }, [active, frames, reducedMotion]);

  if (!frames) {
    return (
      <div className={`favicon-card favicon-card--fallback ${className}`} aria-hidden="true">
        <span className="favicon-card__fallback-letter">F</span>
      </div>
    );
  }

  return (
    <div className={`favicon-card ${className}`} aria-hidden="true">
      <canvas
        ref={canvasRef}
        width={192}
        height={192}
        className="favicon-card__canvas"
        data-testid="favicon-card-canvas"
      />
    </div>
  );
}
