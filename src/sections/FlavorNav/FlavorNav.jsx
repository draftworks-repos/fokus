import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { gsap, ScrollTrigger } from '../../lib/gsap';
import { FLAVORS, FLAVORS_BY_ID, logAssetError } from '../../data/flavors';
import {
  computeSunburstGradient,
  getCarouselSlot,
  getNextFlavorIndex,
} from '../../lib/bottleMath';
import { useFlavor } from '../../context/FlavorContext';
import RubberText from '../../components/RubberText/RubberText';
import PopFruits from '../../components/PopFruits/PopFruits';
import BubbleTag from '../../components/BubbleTag/BubbleTag';
import './FlavorNav.css';

const FLAVOR_PIN = 0.35; // fraction of viewport height, tune here

function getSlotTargets(slot, isMobile) {
  if (slot === 0) {
    return { xVw: 0, ySvh: 0, scale: 1, rotate: 0, zIndex: 20 };
  }
  if (slot === 1) {
    return {
      xVw: isMobile ? 28 : 14,
      ySvh: 0,
      scale: isMobile ? 0.52 : 0.58,
      rotate: 7,
      zIndex: 12,
    };
  }
  return {
    xVw: isMobile ? -28 : -14,
    ySvh: 0,
    scale: isMobile ? 0.52 : 0.58,
    rotate: -7,
    zIndex: 12,
  };
}

export default function FlavorNav() {
  const {
    activeFlavorId,
    activeIndex,
    activeFlavor,
    flavors,
    isSwapping,
    swapEvent,
    requestFlavorSwap,
    registerAnchor,
    unregisterAnchor,
    scrollProgress,
    travelState,
    triggerBottleBurst,
    isMobile,
    reducedMotion,
  } = useFlavor();

  const sectionRef = useRef(null);
  const slotRef = useRef(null);
  const wipeRef = useRef(null);
  const splashElsRef = useRef([]);
  const clusterRefs = useRef([]);
  const bottleCardRefs = useRef([]);

  const [baseFlavorId, setBaseFlavorId] = useState(activeFlavorId);
  const [wipeFlavorId, setWipeFlavorId] = useState(null);
  const [splashFlavorId, setSplashFlavorId] = useState(activeFlavorId);
  const [fruitsFlavorId, setFruitsFlavorId] = useState(activeFlavorId);
  const [fruitsSwapPhase, setFruitsSwapPhase] = useState('idle');
  const [isCenterPopped, setIsCenterPopped] = useState(false);

  const touchStartXRef = useRef(null);
  const swapOriginRef = useRef({ x: 0, y: 0 });
  const centerPopTimerRef = useRef(null);

  const baseFlavor = FLAVORS_BY_ID[baseFlavorId] || activeFlavor;
  const wipeFlavor = wipeFlavorId ? FLAVORS_BY_ID[wipeFlavorId] : null;
  const splashFlavor = FLAVORS_BY_ID[splashFlavorId] || activeFlavor;
  const fruitsFlavor = FLAVORS_BY_ID[fruitsFlavorId] || activeFlavor;

  const baseSunburst = useMemo(
    () => computeSunburstGradient(baseFlavor.colors.bg, baseFlavor.colors.ray, 14),
    [baseFlavor.colors.bg, baseFlavor.colors.ray]
  );

  const wipeSunburst = useMemo(
    () =>
      wipeFlavor
        ? computeSunburstGradient(wipeFlavor.colors.bg, wipeFlavor.colors.ray, 14)
        : undefined,
    [wipeFlavor]
  );

  useEffect(() => {
    const el = slotRef.current;
    if (!el) return;
    registerAnchor('flavor', el, 1);
    return () => unregisterAnchor('flavor');
  }, [registerAnchor, unregisterAnchor]);

  // Brief sticky pin on #flavors (created before later triggers via refreshPriority: 10)
  useEffect(() => {
    if (reducedMotion || !sectionRef.current) return;

    const st = ScrollTrigger.create({
      trigger: sectionRef.current,
      start: 'top top',
      end: () => `+=${(window.innerWidth <= 768 ? 0.3 : FLAVOR_PIN) * window.innerHeight}`,
      pin: true,
      pinSpacing: true,
      anticipatePin: 1,
      invalidateOnRefresh: true,
      refreshPriority: 10,
    });

    ScrollTrigger.refresh();
    return () => {
      st.kill();
    };
  }, [reducedMotion]);

  // Commit the selected flavor when the swap finishes, including after a throttled animation.
  useEffect(() => {
    if (reducedMotion || !isSwapping) {
      setBaseFlavorId(activeFlavorId);
      setWipeFlavorId(null);
      setSplashFlavorId(activeFlavorId);
      setFruitsFlavorId(activeFlavorId);
      setFruitsSwapPhase('idle');
      const splashEls = splashElsRef.current.filter(Boolean);
      if (splashEls.length > 0) {
        splashEls.forEach((el, idx) => {
          const cfg = activeFlavor.navSplashes[idx];
          if (!cfg) return;
          gsap.set(el, {
            scaleY: 1,
            scaleX: cfg.mirror,
            rotation: cfg.rotate,
            opacity: 1,
          });
        });
      }
    }
  }, [activeFlavor, activeFlavorId, isSwapping, reducedMotion]);

  // Pause Section 2 sunbursts when offscreen or hidden
  useEffect(() => {
    if (reducedMotion || !sectionRef.current) return;
    let inView = false;
    const sync = () => {
      const state = inView && !document.hidden ? 'running' : 'paused';
      sectionRef.current?.querySelectorAll('.flavor-nav__sunburst').forEach((sb) => {
        sb.style.animationPlayState = state;
      });
    };

    const obs = new IntersectionObserver(
      (entries) => {
        inView = entries[0]?.isIntersecting ?? false;
        sync();
      },
      { threshold: 0.02 }
    );
    obs.observe(sectionRef.current);
    document.addEventListener('visibilitychange', sync);
    return () => {
      obs.disconnect();
      document.removeEventListener('visibilitychange', sync);
    };
  }, [reducedMotion]);

  const sideRiseProgress = useMemo(() => {
    if (reducedMotion) return 1;
    return Math.min(1, Math.max(0, (scrollProgress - 0.55) / 0.45));
  }, [reducedMotion, scrollProgress]);

  // Position all 3 carousel bottles standing on the 8svh ground line
  useEffect(() => {
    if (isSwapping) return;

    FLAVORS.forEach((_, idx) => {
      const el = bottleCardRefs.current[idx];
      if (!el) return;
      const slot = getCarouselSlot(idx, activeIndex, FLAVORS.length);
      const t = getSlotTargets(slot, isMobile);
      const xPx = (t.xVw * window.innerWidth) / 100;
      const riseOffsetSvh = slot === 0 ? 0 : (1 - sideRiseProgress) * 26;
      const yPx = ((t.ySvh + riseOffsetSvh) * window.innerHeight) / 100;

      gsap.set(el, {
        x: xPx,
        y: yPx,
        scale: t.scale,
        scaleX: t.scale,
        scaleY: t.scale,
        rotation: t.rotate,
        zIndex: t.zIndex,
        opacity: slot === 0 ? 1 : Math.min(1, sideRiseProgress * 1.3),
      });
    });
  }, [activeIndex, isMobile, isSwapping, sideRiseProgress]);

  // Animate 9 bottle-base splashes erupting when Hero bottle lands (p = 1)
  useEffect(() => {
    if (reducedMotion) return;

    const onSlotSplash = (e) => {
      if (e.detail?.slot !== 'flavor') return;
      splashFlavor.navSplashes.forEach((cfg, idx) => {
        const el = splashElsRef.current[idx];
        if (!el) return;
        gsap.fromTo(
          el,
          {
            scaleY: 0,
            scaleX: cfg.mirror * 0.85,
            rotation: cfg.rotate,
            opacity: 0,
            transformOrigin: '50% 100%',
          },
          {
            scaleY: 1,
            scaleX: cfg.mirror,
            rotation: cfg.rotate,
            opacity: 1,
            duration: 0.68,
            delay: idx * 0.025,
            ease: 'back.out(1.5)',
            overwrite: 'auto',
          }
        );
      });
    };

    window.addEventListener('fokus:slot-splash', onSlotSplash);
    return () => window.removeEventListener('fokus:slot-splash', onSlotSplash);
  }, [reducedMotion, splashFlavor.navSplashes]);

  // Animate bottom-left & bottom-right corner fruit clusters during flavor swap
  useEffect(() => {
    if (reducedMotion) return;
    const els = clusterRefs.current.filter(Boolean);
    if (els.length === 0) return;

    if (fruitsSwapPhase === 'suck') {
      els.forEach((el, idx) => {
        const cfg = fruitsFlavor.bottomClusters[idx];
        if (!cfg) return;
        gsap.to(el, {
          x: cfg.side === 'left' ? -40 : 40,
          y: 32,
          scale: 0.4,
          opacity: 0,
          duration: 0.3,
          ease: 'power2.in',
          overwrite: 'auto',
        });
      });
    } else if (fruitsSwapPhase === 'enter') {
      els.forEach((el, idx) => {
        const cfg = fruitsFlavor.bottomClusters[idx];
        if (!cfg) return;
        gsap.fromTo(
          el,
          {
            x: cfg.side === 'left' ? -45 : 45,
            y: 38,
            scale: 0.45,
            rotation: cfg.rot * 0.5,
            opacity: 0,
          },
          {
            x: 0,
            y: 0,
            scale: 1,
            rotation: cfg.rot,
            opacity: 1,
            duration: 0.68,
            delay: idx * 0.03,
            ease: 'elastic.out(1, 0.5)',
            overwrite: 'auto',
          }
        );
      });
    } else {
      els.forEach((el, idx) => {
        const cfg = fruitsFlavor.bottomClusters[idx];
        if (!cfg) return;
        gsap.set(el, { x: 0, y: 0, scale: 1, rotation: cfg.rot, opacity: 1 });
      });
    }
  }, [fruitsFlavor.bottomClusters, fruitsSwapPhase, reducedMotion]);

  // Start each swap from the positions currently on screen.
  useLayoutEffect(() => {
    if (reducedMotion || !swapEvent) return;

    const sectionEl = sectionRef.current;
    if (!sectionEl) return;

    const rect = sectionEl.getBoundingClientRect();
    swapOriginRef.current = {
      x: Math.max(0, Math.min(rect.width, swapEvent.originX - rect.left)),
      y: Math.max(0, Math.min(rect.height, swapEvent.originY - rect.top)),
    };

    const toIdx = FLAVORS.findIndex((f) => f.id === swapEvent.toId);
    const toFlavor = FLAVORS[toIdx] || activeFlavor;

    setWipeFlavorId(swapEvent.toId);
    setFruitsSwapPhase('suck');

    // Exactly ONE big splash event per swap
    triggerBottleBurst(
      swapEvent.originX,
      swapEvent.originY,
      toFlavor.colors.drop,
      isMobile ? 10 : 18,
      0
    );

    const ctx = gsap.context(() => {
      // 1. All 3 bottles animate to new slots
      FLAVORS.forEach((_, idx) => {
        const el = bottleCardRefs.current[idx];
        if (!el) return;
        const slot = getCarouselSlot(idx, toIdx, FLAVORS.length);
        const t = getSlotTargets(slot, isMobile);
        const xPx = (t.xVw * window.innerWidth) / 100;
        const yPx = (t.ySvh * window.innerHeight) / 100;

        gsap.set(el, { zIndex: t.zIndex, delay: 0.34 });

        const bTl = gsap.timeline();
        bTl.to(el, {
          x: xPx,
          y: yPx,
          rotation: t.rotate,
          scale: t.scale,
          duration: 0.9,
          ease: 'expo.out',
          overwrite: 'auto',
        });

        if (slot === 0) {
          const btnEl = el.querySelector('.flavor-nav__bottle-btn');
          if (btnEl) {
            bTl
              .to(
                btnEl,
                {
                  scaleX: 1.06,
                  scaleY: 0.94,
                  duration: 0.16,
                  ease: 'power2.out',
                },
                0.52
              )
              .to(
                btnEl,
                {
                  scaleX: 1,
                  scaleY: 1,
                  duration: 0.34,
                  ease: 'elastic.out(1, 0.5)',
                },
                0.68
              );
          }
        }
      });

      // 3. Old 9 bottle splashes shrink/fade, then new flavor splashes erupt
      const splashEls = splashElsRef.current.filter(Boolean);
      if (splashEls.length > 0) {
        gsap.to(splashEls, {
          scaleY: 0.3,
          opacity: 0,
          duration: 0.24,
          ease: 'power2.in',
          overwrite: 'auto',
        });

        gsap.delayedCall(0.24, () => {
          setSplashFlavorId(swapEvent.toId);
          toFlavor.navSplashes.forEach((cfg, idx) => {
            const el = splashElsRef.current[idx];
            if (!el) return;
            gsap.fromTo(
              el,
              {
                scaleY: 0,
                scaleX: cfg.mirror * 0.85,
                rotation: cfg.rotate,
                opacity: 0,
                transformOrigin: '50% 100%',
              },
              {
                scaleY: 1,
                scaleX: cfg.mirror,
                rotation: cfg.rotate,
                opacity: 1,
                duration: 0.62,
                delay: idx * 0.02,
                ease: 'back.out(1.5)',
                overwrite: 'auto',
              }
            );
          });
        });
      }

      gsap.delayedCall(0.36, () => {
        setFruitsFlavorId(swapEvent.toId);
        setFruitsSwapPhase('enter');
      });
      gsap.delayedCall(1.22, () => {
        setFruitsSwapPhase('idle');
      });
    }, sectionRef);

    // Reverting the preceding swap would put the bottles back in their old slots.
    return () => ctx.kill(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reducedMotion, swapEvent]);

  // Expanding clip-path circle wipe once wipe layer mounts
  useLayoutEffect(() => {
    if (reducedMotion || !wipeFlavorId || !wipeRef.current) return;
    const { x: relX, y: relY } = swapOriginRef.current;
    const tween = gsap.fromTo(
      wipeRef.current,
      { clipPath: `circle(0px at ${relX}px ${relY}px)` },
      {
        clipPath: `circle(150vmax at ${relX}px ${relY}px)`,
        duration: 0.8,
        ease: 'power3.inOut',
        onComplete: () => {
          setBaseFlavorId(wipeFlavorId);
          setWipeFlavorId(null);
        },
      }
    );
    return () => tween.kill();
  }, [reducedMotion, wipeFlavorId]);

  const stepFlavor = useCallback(
    (direction) => {
      if (isSwapping) return;
      const nextIdx = getNextFlavorIndex(activeIndex, direction, flavors.length);
      const nextFlavor = flavors[nextIdx];
      if (!nextFlavor) return;

      const slotRect = slotRef.current?.getBoundingClientRect();
      const origin = slotRect
        ? { x: slotRect.left + slotRect.width / 2, y: slotRect.top + slotRect.height / 2 }
        : undefined;
      requestFlavorSwap(nextFlavor.id, origin);
    },
    [activeIndex, flavors, isSwapping, requestFlavorSwap]
  );

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      const section = sectionRef.current;
      if (!section) return;
      const rect = section.getBoundingClientRect();
      const inView = rect.top < window.innerHeight * 0.75 && rect.bottom > window.innerHeight * 0.25;
      if (!inView) return;

      e.preventDefault();
      stepFlavor(e.key === 'ArrowRight' ? 1 : -1);
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [stepFlavor]);

  const handleTouchStart = (e) => {
    if (e.touches && e.touches.length === 1) {
      touchStartXRef.current = e.touches[0].clientX;
    }
  };

  const handleTouchEnd = (e) => {
    if (touchStartXRef.current === null || !e.changedTouches?.[0]) return;
    const dx = e.changedTouches[0].clientX - touchStartXRef.current;
    touchStartXRef.current = null;
    if (Math.abs(dx) > 48) {
      stepFlavor(dx < 0 ? 1 : -1);
    }
  };

  const handleBottleClick = (flavor, isCenter, e) => {
    if (isCenter) {
      if (centerPopTimerRef.current) clearTimeout(centerPopTimerRef.current);
      setIsCenterPopped(true);
      const rect = e.currentTarget.getBoundingClientRect();
      triggerBottleBurst(
        rect.left + rect.width / 2,
        rect.top + rect.height * 0.45,
        flavor.colors.drop,
        isMobile ? 9 : 16,
        0
      );
      centerPopTimerRef.current = setTimeout(() => {
        setIsCenterPopped(false);
      }, 1050);
      return;
    }

    if (isSwapping) return;
    const rect = e.currentTarget.getBoundingClientRect();
    requestFlavorSwap(flavor.id, {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    });
  };

  const handleCenterHover = (flavor, isCenter, e) => {
    if (!isCenter || isSwapping) return;
    setIsCenterPopped(true);
    const rect = e.currentTarget.getBoundingClientRect();
    triggerBottleBurst(
      e.clientX || rect.left + rect.width / 2,
      e.clientY || rect.top + rect.height * 0.42,
      flavor.colors.drop,
      isMobile ? 9 : 15,
      240
    );
  };

  const handleCenterLeave = (isCenter) => {
    if (isCenter) setIsCenterPopped(false);
  };

  const headingLines = useMemo(
    () => [
      { text: 'PICK YOUR' },
      {
        text: 'FOKUS',
        className: 'flavor-nav__heading-outline',
        style: {
          color: 'transparent',
          WebkitTextStrokeColor: activeFlavor.colors.deep,
        },
      },
    ],
    [activeFlavor.colors.deep]
  );

  const isCenterVisible = reducedMotion || travelState.settledAnchorIndex === 1;
  const backSplashes = splashFlavor.navSplashes.filter((s) => s.layer === 'back');
  const frontSplashes = splashFlavor.navSplashes.filter((s) => s.layer === 'front');

  const renderSplashCopy = (cfg, poolIdx) => (
    <div
      key={cfg.id}
      ref={(el) => {
        splashElsRef.current[poolIdx] = el;
      }}
      className={`flavor-nav__splash-copy flavor-nav__splash-copy--${cfg.layer}`}
      data-testid="flavornav-splash-copy"
      style={{
        width: `${cfg.widthVw}vw`,
        left: `calc(50% + ${cfg.offsetVw}vw)`,
        transform: `translateX(-50%) rotate(${cfg.rotate}deg) scaleX(${cfg.mirror})`,
      }}
    >
      <img
        src={splashFlavor.splash.src}
        width={splashFlavor.splash.width}
        height={splashFlavor.splash.height}
        alt=""
        onError={() => logAssetError(splashFlavor.splash.src)}
        className="flavor-nav__splash-img"
      />
    </div>
  );

  return (
    <section
      id="flavors"
      ref={sectionRef}
      className="flavor-nav"
      aria-label="Flavor Navigator"
      data-active-flavor={activeFlavor.id}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Base flat background + Section 2 sunburst */}
      <div
        className="flavor-nav__bg-base"
        style={{ backgroundColor: baseFlavor.colors.bg }}
        aria-hidden="true"
      >
        <div className="flavor-nav__sunburst" style={{ backgroundImage: baseSunburst }} />
      </div>

      {/* Expanding circular clip-path wipe layer during swap */}
      {wipeFlavor && (
        <div
          ref={wipeRef}
          className="flavor-nav__bg-wipe"
          style={{ backgroundColor: wipeFlavor.colors.bg }}
          aria-hidden="true"
        >
          <div className="flavor-nav__sunburst" style={{ backgroundImage: wipeSunburst }} />
        </div>
      )}

      {/* Back-layer PopFruits around center bottle */}
      <PopFruits
        items={fruitsFlavor.navFruits}
        layerFilter="back"
        originX={50}
        originY={57}
        mode="flavornav"
        isPopped={isCenterPopped}
        swapPhase={fruitsSwapPhase}
      />

      {/* 5 Splash copies BEHIND the bottles' lower bases */}
      <div className="flavor-nav__splashes flavor-nav__splashes--back" aria-hidden="true">
        {backSplashes.map((cfg) => {
          const poolIdx = splashFlavor.navSplashes.findIndex((item) => item.id === cfg.id);
          return renderSplashCopy(cfg, poolIdx);
        })}
      </div>

      {/* Shared container UI (z: 16 — sits BELOW bottle group in z-order and outside center +-28vw) */}
      <div className="container flavor-nav__container">
        <div className="flavor-nav__header">
          <RubberText
            as="h2"
            lines={headingLines}
            className="flavor-nav__heading rubber-text--spaced"
            mode={swapEvent ? 'swap' : 'scroll'}
            swapKey={activeFlavor.id}
          />
          <p className="flavor-nav__hint">tap a bottle</p>
        </div>

        <div className="flavor-nav__details">
          <RubberText
            as="h3"
            lines={[activeFlavor.name]}
            className="flavor-nav__name"
            mode="swap"
            swapKey={`name-${activeFlavor.id}`}
          />
          <p className="flavor-nav__tagline">{activeFlavor.tagline}</p>

          <div className="flavor-nav__tags">
            <BubbleTag
              variant="cream"
              color={activeFlavor.colors.deep}
              rotate={-3}
              className="flavor-nav__tag"
            >
              400 ml
            </BubbleTag>
            <BubbleTag
              variant="cream"
              color={activeFlavor.colors.deep}
              rotate={2}
              className="flavor-nav__tag"
            >
              No added sugar
            </BubbleTag>
          </div>
        </div>
      </div>

      {/* Center 3-bottle carousel standing on ground line 8svh above bottom (z: 20 > text UI) */}
      <div className="flavor-nav__carousel">
        <div
          id="flavor-bottle-slot"
          ref={slotRef}
          className="flavor-nav__bottle-slot"
          aria-hidden="true"
        />

        {FLAVORS.map((flavor, idx) => {
          const slot = getCarouselSlot(idx, activeIndex, FLAVORS.length);
          const isCenter = slot === 0;
          const hideCenterDuringTravel = isCenter && !isCenterVisible;

          return (
            <div
              key={flavor.id}
              ref={(el) => {
                bottleCardRefs.current[idx] = el;
              }}
              className={`flavor-nav__carousel-item ${
                isCenter ? 'is-center' : 'is-side'
              } ${hideCenterDuringTravel ? 'is-travel-hidden' : ''}`}
            >
              <div className="flavor-nav__ground-shadow" aria-hidden="true" />
              <button
                type="button"
                className="flavor-nav__bottle-btn"
                aria-label={
                  isCenter
                    ? `${flavor.name} — active flavor, tap to splash`
                    : `Switch to ${flavor.name}`
                }
                aria-pressed={isCenter}
                disabled={isSwapping && !isCenter}
                onClick={(e) => handleBottleClick(flavor, isCenter, e)}
                onMouseEnter={(e) => handleCenterHover(flavor, isCenter, e)}
                onMouseLeave={() => handleCenterLeave(isCenter)}
              >
                <img
                  src={flavor.bottle.src}
                  width={flavor.bottle.width}
                  height={flavor.bottle.height}
                  alt={flavor.bottle.alt}
                  onError={() => logAssetError(flavor.bottle.src)}
                  className="flavor-nav__bottle-img"
                />
              </button>
            </div>
          );
        })}
      </div>

      {/* 4 small Splash copies IN FRONT of bottles' lower 15% */}
      <div className="flavor-nav__splashes flavor-nav__splashes--front" aria-hidden="true">
        {frontSplashes.map((cfg) => {
          const poolIdx = splashFlavor.navSplashes.findIndex((item) => item.id === cfg.id);
          return renderSplashCopy(cfg, poolIdx);
        })}
      </div>

      {/* Front-layer PopFruits around center bottle */}
      <PopFruits
        items={fruitsFlavor.navFruits}
        layerFilter="front"
        originX={50}
        originY={57}
        mode="flavornav"
        isPopped={isCenterPopped}
        swapPhase={fruitsSwapPhase}
      />

      {/* Bottom-left & bottom-right active-flavor edge fruit clusters */}
      <div className="flavor-nav__clusters" aria-hidden="true">
        {fruitsFlavor.bottomClusters.map((item, idx) => {
          const widthStyle = isMobile
            ? `clamp(36px, ${item.size}svh, 22vw)`
            : `${item.size}svh`;
          const posStyle =
            item.side === 'left'
              ? { left: `${item.leftVw}vw`, bottom: `${item.bottomSvh}svh` }
              : { right: `${item.rightVw}vw`, bottom: `${item.bottomSvh}svh` };

          return (
            <div
              key={item.id}
              ref={(el) => {
                clusterRefs.current[idx] = el;
              }}
              className="flavor-nav__cluster-item"
              data-testid={`cluster-${item.side}`}
              style={{
                width: widthStyle,
                zIndex: item.z,
                transform: `rotate(${item.rot}deg)`,
                ...posStyle,
              }}
            >
              <img
                src={item.asset.src}
                width={item.asset.width}
                height={item.asset.height}
                alt=""
                onError={() => logAssetError(item.asset.src)}
                className="flavor-nav__cluster-img"
              />
            </div>
          );
        })}
      </div>

    </section>
  );
}
