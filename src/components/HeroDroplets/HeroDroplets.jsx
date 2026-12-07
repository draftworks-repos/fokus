import { useEffect, useMemo, useRef } from 'react';
import { gsap } from '../../lib/gsap';
import { HERO_DRIFT_ICE, HERO_DROPLETS, logAssetError } from '../../data/flavors';
import { useFlavor } from '../../context/FlavorContext';
import './HeroDroplets.css';

export default function HeroDroplets({ enterTrigger = true, scrollProgress = 0 }) {
  const { isMobile, reducedMotion } = useFlavor();
  const rootRef = useRef(null);
  const dropletRefs = useRef([]);
  const iceRefs = useRef([]);
  const decorationScale = isMobile ? 0.65 : 1;

  const droplets = useMemo(
    () => (isMobile ? HERO_DROPLETS.slice(0, 22) : HERO_DROPLETS),
    [isMobile]
  );

  useEffect(() => {
    if (reducedMotion || !enterTrigger || !rootRef.current) return;

    const timelines = [];
    let inView = true;

    droplets.forEach((drop, idx) => {
      const el = dropletRefs.current[idx];
      if (!el) return;

      if (drop.mode === 'arc') {
        const tl = gsap.timeline({ repeat: -1, delay: -drop.delay });
        tl.fromTo(
          el,
          { x: 0, y: 0, scale: 0.72, opacity: 0 },
          {
            x: drop.arcDxPx * 0.55 * decorationScale,
            y: -drop.arcRisePx * decorationScale,
            scale: 1,
            opacity: 0.95,
            duration: drop.duration * 0.45,
            ease: 'power2.out',
          }
        ).to(el, {
          x: drop.arcDxPx * decorationScale,
          y: drop.arcFallPx * decorationScale,
          scale: 0.85,
          opacity: 0,
          duration: drop.duration * 0.55,
          ease: 'power2.in',
        });
        timelines.push(tl);
      } else {
        const tl = gsap.timeline({ repeat: -1, yoyo: true, delay: -drop.delay });
        tl.fromTo(
          el,
          { x: -drop.driftDxPx * 0.5, y: -drop.driftDyPx * 0.5, opacity: 0.86 },
          {
            x: drop.driftDxPx,
            y: drop.driftDyPx,
            opacity: 0.96,
            duration: drop.duration,
            ease: 'sine.inOut',
          }
        );
        timelines.push(tl);
      }
    });

    HERO_DRIFT_ICE.forEach((cube, idx) => {
      const el = iceRefs.current[idx];
      if (!el) return;
      const tl = gsap.timeline({ repeat: -1, yoyo: true, delay: -cube.delay });
      tl.fromTo(
        el,
        { x: 0, y: 0, rotation: cube.rotStart },
        {
          x: cube.driftX,
          y: cube.driftY,
          rotation: cube.rotStart + cube.rotDelta,
          duration: cube.duration,
          ease: 'sine.inOut',
        }
      );
      timelines.push(tl);
    });

    const syncPlay = () => {
      const shouldRun = inView && !document.hidden;
      timelines.forEach((t) => {
        if (shouldRun) t.play();
        else t.pause();
      });
    };

    const obs = new IntersectionObserver(
      (entries) => {
        inView = entries[0]?.isIntersecting ?? true;
        syncPlay();
      },
      { threshold: 0.02 }
    );
    obs.observe(rootRef.current);

    document.addEventListener('visibilitychange', syncPlay);
    return () => {
      obs.disconnect();
      document.removeEventListener('visibilitychange', syncPlay);
      timelines.forEach((t) => t.kill());
    };
  }, [decorationScale, droplets, enterTrigger, reducedMotion]);

  const fadeOutOpacity = Math.max(0, 1 - Math.min(1, scrollProgress / 0.2));

  return (
    <div
      ref={rootRef}
      className="hero-droplets"
      style={{ opacity: fadeOutOpacity }}
      aria-hidden="true"
    >
      {droplets.map((drop, idx) => (
        <span
          key={drop.id}
          ref={(el) => {
            dropletRefs.current[idx] = el;
          }}
          className="hero-droplets__dot"
          data-testid="hero-css-droplet"
          style={{
            width: `${drop.sizePx * decorationScale}px`,
            height: `${drop.sizePx * decorationScale}px`,
            left: `${drop.leftPct}%`,
            top: `${isMobile ? 30 + drop.topPct * 0.53 : drop.topPct}%`,
          }}
        />
      ))}

      {HERO_DRIFT_ICE.map((cube, idx) => (
        <div
          key={cube.id}
          ref={(el) => {
            iceRefs.current[idx] = el;
          }}
          className="hero-droplets__ice"
          data-testid="hero-drift-ice"
          style={{
            width: `${cube.sizePx * decorationScale}px`,
            left: `${cube.leftPct}%`,
            top: `${isMobile ? 30 + cube.topPct * 0.53 : cube.topPct}%`,
          }}
        >
          <img
            src={cube.asset.src}
            width={cube.asset.width}
            height={cube.asset.height}
            alt=""
            onError={() => logAssetError(cube.asset.src)}
            className="hero-droplets__ice-img"
          />
        </div>
      ))}
    </div>
  );
}
