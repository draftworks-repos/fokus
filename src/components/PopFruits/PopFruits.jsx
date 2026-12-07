import { useEffect, useMemo, useRef } from 'react';
import { gsap } from '../../lib/gsap';
import {
  clamp,
  computeStageRingPosition,
  getMobileRingScale,
} from '../../lib/bottleMath';
import { logAssetError } from '../../data/flavors';
import { useMouseParallax } from '../../hooks/useMouseParallax';
import { useFlavor } from '../../context/FlavorContext';
import './PopFruits.css';

const LAYER_PARALLAX_PX = {
  back: 10,
  front: 24,
  edge: 34,
};

function getStageBounds(mode, vw, vh, isMobileHero) {
  const navH = clamp(vh * 0.08, 64, 88);
  const tapeAH = clamp(vw * 0.075, 60, 112);
  const tapeBH = 0.62 * tapeAH;

  if (mode === 'hero') {
    const footOffset = tapeAH + vw * 0.04 + vh * 0.03;
    return {
      left: 10,
      right: vw - 10,
      top: navH + 8,
      bottom: isMobileHero ? vh - tapeAH - 8 : Math.max(navH + 140, vh - footOffset - 10),
    };
  }

  return {
    left: 10,
    right: vw - 10,
    top: tapeBH + vw * 0.06 + 8,
    bottom: vh - vh * 0.08,
  };
}

export default function PopFruits({
  items,
  layerFilter, // 'back' | 'front' | 'edge' | undefined
  originX = 50,
  originY = 52,
  mode = 'hero', // 'hero' | 'flavornav'
  isPopped = false,
  enterTrigger = true,
  scrollOutProgress = 0,
  swapPhase = 'idle', // 'idle' | 'suck' | 'enter'
  maxMobileCount,
}) {
  const { isMobile, reducedMotion } = useFlavor();
  const isMobileHero = isMobile && mode === 'hero';
  const ringOriginY = isMobileHero ? 60 : originY;
  const mobileSizeScale = isMobileHero ? 0.58 : 1;
  const minMobileWidthPx = isMobileHero ? 18 : 36;
  const maxMobileWidthVw = isMobileHero ? 13 : 22;
  const containerRef = useRef(null);
  const itemRefs = useRef([]);
  const parallaxRefs = useRef([]);
  const bobRefs = useRef([]);
  const parallaxSettersRef = useRef([]);

  const visibleItems = useMemo(() => {
    const filtered = layerFilter ? items.filter((item) => item.layer === layerFilter) : items;
    if (!isMobile || maxMobileCount === undefined) return filtered;
    return filtered.slice(0, maxMobileCount);
  }, [isMobile, items, layerFilter, maxMobileCount]);

  useEffect(() => {
    if (reducedMotion || isMobile) {
      parallaxSettersRef.current = [];
      return;
    }

    parallaxSettersRef.current = parallaxRefs.current.map((el) => {
      if (!el) return null;
      return {
        xTo: gsap.quickTo(el, 'x', { duration: 0.55, ease: 'power2.out' }),
        yTo: gsap.quickTo(el, 'y', { duration: 0.55, ease: 'power2.out' }),
      };
    });
  }, [visibleItems, isMobile, reducedMotion]);

  useMouseParallax(!reducedMotion && !isMobile, (nx, ny) => {
    visibleItems.forEach((item, idx) => {
      const setter = parallaxSettersRef.current[idx];
      if (!setter) return;
      const amp = LAYER_PARALLAX_PX[item.layer] ?? 12;
      setter.xTo(nx * amp);
      setter.yTo(ny * amp);
    });
  });

  // Gentle idle bob (unique phase per item, paused offscreen / hidden)
  useEffect(() => {
    if (reducedMotion || !containerRef.current) return;

    const tweens = [];
    let inView = true;

    bobRefs.current.forEach((el, idx) => {
      const item = visibleItems[idx];
      if (!el || !item) return;

      const tween = gsap.fromTo(
        el,
        { y: -5 },
        {
          y: 5,
          duration: 3.1 + (idx % 4) * 0.45,
          ease: 'sine.inOut',
          yoyo: true,
          repeat: -1,
          delay: -(item.phase || 0),
        }
      );
      tweens.push(tween);
    });

    const syncPlay = () => {
      const shouldRun = inView && !document.hidden;
      tweens.forEach((t) => {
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
    obs.observe(containerRef.current);

    document.addEventListener('visibilitychange', syncPlay);
    return () => {
      obs.disconnect();
      document.removeEventListener('visibilitychange', syncPlay);
      tweens.forEach((t) => t.kill());
    };
  }, [visibleItems, reducedMotion]);

  const getCoordsPx = (item, useHover = false) => {
    const vw = window.innerWidth;
    const vh = isMobileHero && containerRef.current ? containerRef.current.clientHeight : window.innerHeight;

    if (item.kind === 'edge') {
      const shiftX = useHover ? (item.edgeX < 50 ? -16 : 16) : 0;
      return { x: shiftX, y: 0 };
    }

    const originPx = { x: (originX / 100) * vw, y: (ringOriginY / 100) * vh };
    const rxPx = ((item.rxVw ?? 30) * vw) / 100;
    // Leave room around the bottle's shoulder and keep the lower arc above the tape.
    const isUpperArc = item.angle % 360 > 180;
    const rySvh = isMobileHero ? (isUpperArc ? 19 : 11) : (item.rySvh ?? 30);
    const ryPx = (rySvh * vh) / 100;
    const ringScale = isMobileHero ? 1 : getMobileRingScale(vw, isMobile);
    const radiusScale =
      (item.radiusScale ?? 1) * (useHover ? item.hoverScale ?? 1.3 : 1) * ringScale;
    const scaledPiecePx = (item.size * mobileSizeScale * vh) / 100;
    const piecePx = isMobile
      ? clamp(scaledPiecePx, minMobileWidthPx, (vw * maxMobileWidthVw) / 100)
      : scaledPiecePx;
    const bounds = getStageBounds(mode, vw, vh, isMobileHero);

    const { dx, dy } = computeStageRingPosition({
      angleDeg: item.angle,
      rxPx,
      ryPx,
      radiusScale,
      originPx,
      pieceRadiusPx: piecePx * 0.5,
      bounds,
    });

    return { x: dx, y: dy };
  };

  const prevSwapPhaseRef = useRef(swapPhase);
  const lastPoppedRef = useRef(isPopped);

  useEffect(() => {
    const els = itemRefs.current.filter(Boolean);
    const prevPhase = prevSwapPhaseRef.current;
    prevSwapPhaseRef.current = swapPhase;
    if (els.length === 0) return;

    if (reducedMotion) {
      visibleItems.forEach((item, idx) => {
        const el = itemRefs.current[idx];
        if (!el) return;
        const pos = getCoordsPx(item, false);
        gsap.set(el, {
          x: pos.x,
          y: pos.y,
          rotation: item.rotRest,
          scale: 1,
          opacity: 1,
        });
      });
      return;
    }

    if (mode === 'hero') {
      if (!enterTrigger) {
        gsap.set(els, { x: 0, y: 0, scale: 0.25, opacity: 0 });
      } else {
        visibleItems.forEach((item, idx) => {
          const el = itemRefs.current[idx];
          if (!el) return;
          const pos = getCoordsPx(item, false);
          gsap.fromTo(
            el,
            {
              x: item.kind === 'edge' ? pos.x : 0,
              y: item.kind === 'edge' ? pos.y : 0,
              scale: item.kind === 'edge' ? 0.85 : 0.35,
              rotation: item.rotRest * 0.5,
              opacity: 1,
            },
            {
              x: pos.x,
              y: pos.y,
              scale: 1,
              rotation: item.rotRest,
              opacity: 1,
              duration: 0.72,
              delay: idx * 0.025,
              ease: 'back.out(1.4)',
              overwrite: 'auto',
            }
          );
        });
      }
    } else if (mode === 'flavornav') {
      if (swapPhase === 'suck') {
        visibleItems.forEach((_, idx) => {
          const el = itemRefs.current[idx];
          if (!el) return;
          gsap.to(el, {
            x: 0,
            y: 0,
            scale: 0.22,
            rotation: 0,
            opacity: 0,
            duration: 0.34,
            ease: 'power2.in',
            overwrite: 'auto',
          });
        });
      } else if (swapPhase === 'enter') {
        visibleItems.forEach((item, idx) => {
          const el = itemRefs.current[idx];
          if (!el) return;
          const pos = getCoordsPx(item, false);
          gsap.fromTo(
            el,
            { x: 0, y: 0, scale: 0.22, rotation: 0, opacity: 0 },
            {
              x: pos.x,
              y: pos.y,
              scale: 1,
              rotation: item.rotRest,
              opacity: 1,
              duration: 0.7,
              delay: idx * 0.035,
              ease: 'elastic.out(1, 0.5)',
              overwrite: 'auto',
            }
          );
        });
      } else if (prevPhase !== 'enter') {
        visibleItems.forEach((item, idx) => {
          const el = itemRefs.current[idx];
          if (!el) return;
          const pos = getCoordsPx(item, false);
          gsap.set(el, {
            x: pos.x,
            y: pos.y,
            rotation: item.rotRest,
            scale: 1,
            opacity: 1,
          });
        });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enterTrigger, isMobile, mode, reducedMotion, swapPhase, visibleItems]);

  // Hover / tap bottle spring out to radius x1.3 with elastic.out and stagger 0.02
  useEffect(() => {
    const popChanged = lastPoppedRef.current !== isPopped;
    lastPoppedRef.current = isPopped;
    if (reducedMotion || !enterTrigger || swapPhase !== 'idle' || !popChanged) return;
    if (mode === 'hero' && scrollOutProgress > 0.03) return;

    visibleItems.forEach((item, idx) => {
      const el = itemRefs.current[idx];
      if (!el) return;
      const pos = getCoordsPx(item, isPopped);
      const rot = isPopped ? item.rotHover : item.rotRest;

      if (isPopped) {
        gsap.to(el, {
          x: pos.x,
          y: pos.y,
          rotation: rot,
          scale: 1,
          duration: 0.76,
          delay: idx * 0.02,
          ease: 'elastic.out(1, 0.45)',
          overwrite: 'auto',
        });
      } else {
        gsap.to(el, {
          x: pos.x,
          y: pos.y,
          rotation: rot,
          scale: 1,
          duration: 0.5,
          delay: idx * 0.012,
          ease: 'power3.inOut',
          overwrite: 'auto',
        });
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enterTrigger, isMobile, isPopped, mode, reducedMotion, scrollOutProgress, swapPhase, visibleItems]);

  // Reposition cleanly on window resize
  useEffect(() => {
    const onResize = () => {
      if (swapPhase !== 'idle') return;
      visibleItems.forEach((item, idx) => {
        const el = itemRefs.current[idx];
        if (!el) return;
        const pos = getCoordsPx(item, isPopped);
        gsap.set(el, { x: pos.x, y: pos.y, rotation: isPopped ? item.rotHover : item.rotRest });
      });
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isMobile, isPopped, swapPhase, visibleItems]);

  // Hero scroll-out during p = 0..0.2
  useEffect(() => {
    if (mode !== 'hero' || reducedMotion || !enterTrigger) return;
    const t = Math.min(1, Math.max(0, scrollOutProgress / 0.2));
    if (t <= 0.005) return;

    visibleItems.forEach((item, idx) => {
      const el = itemRefs.current[idx];
      if (!el) return;
      const basePos = getCoordsPx(item, false);
      const factor = 1 + 0.42 * t;

      gsap.to(el, {
        x: basePos.x * factor,
        y: basePos.y * factor,
        rotation: item.rotHover,
        opacity: 1 - t,
        scale: 1 - t * 0.18,
        duration: 0.22,
        delay: idx * 0.01,
        ease: 'power2.out',
        overwrite: 'auto',
      });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enterTrigger, mode, reducedMotion, scrollOutProgress, visibleItems]);

  const edgeItems = visibleItems.filter((item) => item.kind === 'edge');
  const ringItems = visibleItems.filter((item) => item.kind !== 'edge');

  const renderFruitNode = (item, idx) => {
    const widthStyle = isMobile
      ? `clamp(${minMobileWidthPx}px, ${item.size * mobileSizeScale}svh, ${maxMobileWidthVw}vw)`
      : `${item.size}svh`;

    const extraPos =
      item.kind === 'edge'
        ? { left: `${item.edgeX}%`, top: `${item.edgeY + (isMobileHero ? 6 : 0)}%` }
        : undefined;

    return (
      <div
        key={item.id}
        ref={(el) => {
          itemRefs.current[idx] = el;
        }}
        className={`pop-fruit pop-fruit--${item.layer}`}
        data-shadow={item.shadowTier || 'md'}
        style={{ width: widthStyle, ...extraPos }}
      >
        <div
          ref={(el) => {
            parallaxRefs.current[idx] = el;
          }}
          className="pop-fruit__parallax"
        >
          <div
            ref={(el) => {
              bobRefs.current[idx] = el;
            }}
            className="pop-fruit__bob"
          >
            <img
              src={item.asset.src}
              width={item.asset.width}
              height={item.asset.height}
              alt=""
              onError={() => logAssetError(item.asset.src)}
              className="pop-fruit__img"
            />
          </div>
        </div>
      </div>
    );
  };

  return (
    <div
      ref={containerRef}
      className={`pop-fruits ${layerFilter ? `pop-fruits--${layerFilter}` : ''}`}
      aria-hidden="true"
    >
      {ringItems.length > 0 && (
        <div
          className="pop-fruits__origin"
          style={{ left: `${originX}%`, top: `${ringOriginY}%` }}
        >
          {visibleItems.map((item, idx) =>
            item.kind !== 'edge' ? renderFruitNode(item, idx) : null
          )}
        </div>
      )}

      {edgeItems.length > 0 &&
        visibleItems.map((item, idx) =>
          item.kind === 'edge' ? renderFruitNode(item, idx) : null
        )}
    </div>
  );
}
