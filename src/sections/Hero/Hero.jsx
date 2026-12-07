import { useCallback, useEffect, useRef, useState } from 'react';
import { gsap } from '../../lib/gsap';
import { ASSETS } from '../../data/assets';
import {
  FLAVORS_BY_ID,
  HERO_BASE_SPLASHES,
  HERO_BURST_SPLASHES,
  HERO_POP_FRUITS,
  logAssetError,
} from '../../data/flavors';
import { useMouseParallax } from '../../hooks/useMouseParallax';
import { useFlavor } from '../../context/FlavorContext';
import RubberText from '../../components/RubberText/RubberText';
import PopFruits from '../../components/PopFruits/PopFruits';
import HeroDroplets from '../../components/HeroDroplets/HeroDroplets';
import BubbleTag from '../../components/BubbleTag/BubbleTag';
import './Hero.css';

const burstSplashAsset = ASSETS.splashes.kiwiStraight;

export default function Hero() {
  const {
    loaderDone,
    scrollProgress,
    travelState,
    registerAnchor,
    unregisterAnchor,
    triggerBottleBurst,
    isMobile,
    reducedMotion,
  } = useFlavor();

  const sectionRef = useRef(null);
  const slotRef = useRef(null);
  const bottleTiltRef = useRef(null);
  const bottleBodyRef = useRef(null);
  const bottleImageRef = useRef(null);
  const wordmarkParallaxRef = useRef(null);
  const baseSplashGroupRef = useRef(null);
  const frontSplashGroupRef = useRef(null);
  const baseSplashRefs = useRef([]);
  const burstSplashRefs = useRef([]);
  const burstBreathTweensRef = useRef([]);
  const burstFadeTimerRef = useRef(null);
  const burstActiveRef = useRef(false);
  const autoPopTimerRef = useRef(null);

  const [isBottlePopped, setIsBottlePopped] = useState(false);

  const kiwiFlavor = FLAVORS_BY_ID['kiwi-lemon'];

  // Register hero bottle slot anchor for BottleStage scroll travel
  useEffect(() => {
    const el = slotRef.current;
    if (!el) return;
    registerAnchor('hero', el, 0, { imageElement: bottleImageRef.current });
    return () => unregisterAnchor('hero');
  }, [registerAnchor, unregisterAnchor]);

  // Mouse parallax: L1 wordmark -6px, base splashes +6px, bottle rotateZ +-4deg
  useMouseParallax(!reducedMotion && !isMobile && loaderDone, (nx, ny) => {
    if (wordmarkParallaxRef.current) {
      gsap.to(wordmarkParallaxRef.current, {
        x: nx * -6,
        y: ny * -6,
        duration: 0.6,
        ease: 'power2.out',
        overwrite: 'auto',
      });
    }
    if (baseSplashGroupRef.current) {
      gsap.to(baseSplashGroupRef.current, {
        x: nx * 6,
        y: ny * 6,
        duration: 0.55,
        ease: 'power2.out',
        overwrite: 'auto',
      });
    }
    if (bottleTiltRef.current && scrollProgress <= 0.002) {
      gsap.to(bottleTiltRef.current, {
        rotation: nx * 4,
        duration: 0.45,
        ease: 'power2.out',
        overwrite: 'auto',
      });
    }
  });

  const baseBreathTweensRef = useRef([]);

  // Base 7 splashes erupt from Band A + Bottle rises cleanly on loaderDone
  useEffect(() => {
    if (reducedMotion || !loaderDone) return;

    baseBreathTweensRef.current = [];
    const ctx = gsap.context(() => {
      const baseEls = baseSplashRefs.current.filter(Boolean);
      baseEls.forEach((el, idx) => {
        const cfg = HERO_BASE_SPLASHES[idx];
        if (!cfg) return;
        gsap.fromTo(
          el,
          {
            scaleY: 0,
            scaleX: cfg.mirror * 0.86,
            rotation: cfg.rotate,
            opacity: 1,
            transformOrigin: '50% 100%',
          },
          {
            scaleY: 1,
            scaleX: cfg.mirror,
            rotation: cfg.rotate,
            opacity: 1,
            duration: 0.78,
            delay: idx * 0.04,
            ease: 'back.out(1.45)',
            onComplete: () => {
              const breath = gsap.to(el, {
                scaleY: 1.045,
                rotation: cfg.rotate + (idx % 2 === 0 ? 1.5 : -1.5),
                duration: 2.6 + (idx % 3) * 0.4,
                delay: cfg.breathDelay,
                ease: 'sine.inOut',
                yoyo: true,
                repeat: -1,
              });
              baseBreathTweensRef.current.push(breath);
            },
          }
        );
      });

      if (bottleBodyRef.current) {
        const tl = gsap.timeline();
        tl.fromTo(
          bottleBodyRef.current,
          { y: '34svh', scaleX: 0.95, scaleY: 1.05, opacity: 1 },
          {
            y: 0,
            scaleX: 1,
            scaleY: 1,
            opacity: 1,
            duration: 0.78,
            ease: 'back.out(1.4)',
          }
        ).to(bottleBodyRef.current, {
          scaleX: 1.03,
          scaleY: 0.97,
          duration: 0.14,
          yoyo: true,
          repeat: 1,
          ease: 'sine.inOut',
        });
      }
    }, sectionRef);

    return () => {
      ctx.revert();
      if (autoPopTimerRef.current) clearTimeout(autoPopTimerRef.current);
      if (burstFadeTimerRef.current) clearTimeout(burstFadeTimerRef.current);
    };
  }, [loaderDone, reducedMotion]);

  // Pause Hero splash breathing tweens when offscreen or hidden
  useEffect(() => {
    if (reducedMotion || !sectionRef.current) return;
    let inView = true;
    const sync = () => {
      const shouldRun = inView && !document.hidden;
      [...baseBreathTweensRef.current, ...burstBreathTweensRef.current].forEach((tw) => {
        if (!tw) return;
        if (shouldRun) tw.play();
        else tw.pause();
      });
    };

    const obs = new IntersectionObserver(
      (entries) => {
        inView = entries[0]?.isIntersecting ?? true;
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

  // Clear burst breath tweens helper
  const clearBurstBreath = useCallback(() => {
    burstBreathTweensRef.current.forEach((tw) => tw?.kill());
    burstBreathTweensRef.current = [];
  }, []);

  // Burst the pooled splash copies outward from behind the lower bottle
  const fireBurstSplashes = useCallback(() => {
    const hero = sectionRef.current;
    if (!hero || reducedMotion || burstActiveRef.current) return;
    burstActiveRef.current = true;
    if (burstFadeTimerRef.current) {
      clearTimeout(burstFadeTimerRef.current);
      burstFadeTimerRef.current = null;
    }
    clearBurstBreath();

    const travelWidth = Math.min(hero.clientWidth, hero.clientHeight * 1.45);
    const travelHeight = hero.clientHeight * (isMobile ? 0.38 : 0.62);

    HERO_BURST_SPLASHES.forEach((cfg, idx) => {
      const el = burstSplashRefs.current[idx];
      if (!el) return;

      gsap.killTweensOf(el);
      const dxPx = (cfg.dxVw * travelWidth) / 100;
      const dyPx = (cfg.dySvh * travelHeight) / 100;
      const rotation = cfg.rotationOverride ?? (Math.atan2(dyPx, dxPx) * 180) / Math.PI + 90;

      gsap.fromTo(
        el,
        {
          x: 0,
          y: 0,
          xPercent: -50,
          yPercent: -50,
          scaleX: 0,
          scaleY: 0,
          rotation: cfg.rotationOverride ?? rotation - 18,
          opacity: 1,
        },
        {
          x: dxPx + (cfg.offsetVw * travelWidth) / 100,
          y: dyPx + (cfg.offsetSvh * travelHeight) / 100,
          scaleX: cfg.targetScale * cfg.mirror,
          scaleY: cfg.targetScale,
          rotation,
          opacity: 0.96,
          duration: 0.85,
          delay: idx * 0.025,
          ease: 'elastic.out(1, 0.5)',
          onComplete: () => {
            if (!burstActiveRef.current) return;
            const breath = gsap.to(el, {
              rotation: cfg.rotationOverride ?? rotation + (idx % 2 === 0 ? 1.5 : -1.5),
              scaleY: cfg.targetScale * 1.04,
              duration: 2.2 + (idx % 3) * 0.35,
              ease: 'sine.inOut',
              yoyo: true,
              repeat: -1,
            });
            burstBreathTweensRef.current.push(breath);
          },
        }
      );
    });
  }, [clearBurstBreath, isMobile, reducedMotion]);

  // Fade out burst splashes over 1.2s and return them to the pool
  const releaseBurstSplashes = useCallback(() => {
    if (!burstActiveRef.current) return;
    burstActiveRef.current = false;
    clearBurstBreath();

    burstSplashRefs.current.forEach((el) => {
      if (!el) return;
      gsap.killTweensOf(el);
      gsap.to(el, {
        opacity: 0,
        duration: 1.2,
        ease: 'power2.out',
        onComplete: () => {
          if (!burstActiveRef.current) {
            gsap.set(el, { x: 0, y: 0, scaleX: 0, scaleY: 0, opacity: 0 });
          }
        },
      });
    });
  }, [clearBurstBreath]);

  // Scroll p = 0..0.2: base splashes & burst splashes drop down and fade out
  useEffect(() => {
    if (reducedMotion || !loaderDone) return;
    const t = Math.min(1, Math.max(0, scrollProgress / 0.2));

    if (scrollProgress > 0.03 && burstActiveRef.current) {
      releaseBurstSplashes();
      setIsBottlePopped(false);
    }

    gsap.to([baseSplashGroupRef.current, frontSplashGroupRef.current], {
      y: t * 80,
      opacity: 1 - t,
      duration: 0.18,
      overwrite: 'auto',
    });
  }, [loaderDone, reducedMotion, releaseBurstSplashes, scrollProgress]);

  const handleBottleEnter = (e) => {
    if (scrollProgress > 0.02) return;
    if (autoPopTimerRef.current) clearTimeout(autoPopTimerRef.current);
    setIsBottlePopped(true);
    fireBurstSplashes();

    const rect = slotRef.current?.getBoundingClientRect();
    const x = e?.clientX || (rect ? rect.left + rect.width / 2 : window.innerWidth / 2);
    const y = e?.clientY || (rect ? rect.top + rect.height * 0.42 : window.innerHeight * 0.48);
    triggerBottleBurst(x, y, kiwiFlavor.colors.drop, isMobile ? 9 : 16, 220);
  };

  const handleBottleLeave = () => {
    setIsBottlePopped(false);
    releaseBurstSplashes();
  };

  const handleHeroMouseLeave = () => {
    setIsBottlePopped(false);
    releaseBurstSplashes();
  };

  const handleBottleTap = (e) => {
    if (scrollProgress > 0.02) return;
    if (autoPopTimerRef.current) clearTimeout(autoPopTimerRef.current);

    setIsBottlePopped(true);
    fireBurstSplashes();

    const rect = slotRef.current?.getBoundingClientRect();
    const x = e?.clientX || (rect ? rect.left + rect.width / 2 : window.innerWidth / 2);
    const y = e?.clientY || (rect ? rect.top + rect.height * 0.42 : window.innerHeight * 0.48);
    triggerBottleBurst(x, y, kiwiFlavor.colors.drop, isMobile ? 10 : 18, 0);

    // On touch/click without pointer leave, auto-settle ring & fade burst gently
    if (isMobile) {
      autoPopTimerRef.current = setTimeout(() => {
        setIsBottlePopped(false);
      }, 1150);
      burstFadeTimerRef.current = setTimeout(() => {
        releaseBurstSplashes();
      }, 2200);
    }
  };

  const handlePickFlavorClick = () => {
    const target = document.getElementById('flavors');
    if (!target) return;
    const flavorRoot = target.closest('.pin-spacer') || target;
    const targetY = flavorRoot.offsetTop + (isMobile ? 60 : 120);
    if (reducedMotion) {
      window.scrollTo(0, targetY);
    } else {
      gsap.to(window, {
        duration: 1.05,
        scrollTo: { y: targetY, autoKill: true },
        ease: 'power3.inOut',
      });
    }
  };

  const isBottleHandedOff = !reducedMotion && travelState.settledAnchorIndex !== 0;
  const backSplashes = HERO_BASE_SPLASHES.filter((s) => s.layer === 'back');
  const frontSplashes = HERO_BASE_SPLASHES.filter((s) => s.layer === 'front');

  const renderBaseSplash = (cfg, poolIndex) => {
    const isInnerMobileSplash = isMobile && Math.abs(cfg.offsetVw) <= 20;
    const widthScale = isInnerMobileSplash ? (cfg.layer === 'front' ? 1.2 : 1.45) : 1;
    const widthVw = cfg.widthVw * widthScale;
    // Place each front splash beyond the center of the bottle, accounting for its width.
    const offsetVw = isMobile && cfg.layer === 'front'
      ? Math.sign(cfg.offsetVw) * (widthVw / 2 + 9)
      : cfg.offsetVw * (isMobile ? 0.72 : 1);

    return (
      <div
        key={cfg.id}
        ref={(el) => {
          baseSplashRefs.current[poolIndex] = el;
        }}
        className={`hero__base-splash hero__base-splash--${cfg.layer}`}
        data-testid="hero-base-splash"
        style={{
          width: `${widthVw}vw`,
          left: `calc(50% + ${offsetVw}vw)`,
          '--splash-vertical-offset': `${(offsetVw * 0.0524).toFixed(2)}vw`,
          transform: `translateX(-50%) rotate(${cfg.rotate}deg) scaleX(${cfg.mirror})`,
        }}
      >
        <img
          src={cfg.asset.src}
          width={cfg.asset.width}
          height={cfg.asset.height}
          alt=""
          onError={() => logAssetError(cfg.asset.src)}
          className="hero__base-splash-img"
        />
      </div>
    );
  };

  return (
    <section
      id="hero"
      ref={sectionRef}
      className="hero"
      aria-label="FOKUS Hero"
      onMouseLeave={handleHeroMouseLeave}
    >
      {/* L1 Giant extruded FOKUS wordmark (flat solid #35D03B background, no sunburst in Hero) */}
      <div className="hero__wordmark-layer" aria-hidden="true">
        <div ref={wordmarkParallaxRef} className="hero__wordmark-parallax">
          <RubberText
            as="h1"
            lines={['FOKUS']}
            className="hero__wordmark"
            mode="hero"
            scrollProgress={scrollProgress}
          />
        </div>
      </div>

      {/* L2 Pooled burst splashes behind the lower bottle + 5 back base splashes */}
      <div ref={baseSplashGroupRef} className="hero__splash-stage" aria-hidden="true">
        <div className="hero__burst-origin">
          {HERO_BURST_SPLASHES.map((cfg, idx) => (
            <div
              key={cfg.id}
              ref={(el) => {
                burstSplashRefs.current[idx] = el;
              }}
              className="hero__burst-splash"
              data-testid="hero-burst-splash"
            >
              <img
                src={burstSplashAsset.src}
                width={burstSplashAsset.width}
                height={burstSplashAsset.height}
                alt=""
                onError={() => logAssetError(burstSplashAsset.src)}
                className="hero__burst-splash-img"
              />
            </div>
          ))}
        </div>

        <div className="hero__base-splashes hero__base-splashes--back">
          {backSplashes.map((cfg) => {
            const poolIdx = HERO_BASE_SPLASHES.findIndex((item) => item.id === cfg.id);
            return renderBaseSplash(cfg, poolIdx);
          })}
        </div>
      </div>

      {/* L3 Back-layer fruits (Ring 1 inner + 7 of Ring 2, sharp, top-left lighting) */}
      <PopFruits
        items={HERO_POP_FRUITS}
        layerFilter="back"
        originX={50}
        originY={54}
        mode="hero"
        isPopped={isBottlePopped}
        enterTrigger={loaderDone}
        scrollOutProgress={scrollProgress}
      />

      {/* L4 Center Hero Bottle (~100svh, top ~4svh, lower base extends behind marquee tape) */}
      <div
        id="hero-bottle-slot"
        ref={slotRef}
        className={`hero__bottle-slot ${isBottleHandedOff ? 'is-handed-off' : ''}`}
      >
        <div ref={bottleTiltRef} className="hero__bottle-tilt">
          <div ref={bottleBodyRef} className="hero__bottle-body">
            <button
              type="button"
              className="hero__bottle-trigger"
              aria-label="Kiwi Lemon FOKUS bottle — hover or tap to pop fruits"
              onMouseEnter={handleBottleEnter}
              onMouseLeave={handleBottleLeave}
              onClick={handleBottleTap}
            >
              <img
                ref={bottleImageRef}
                src={ASSETS.bottles.kiwiLemon.src}
                width={ASSETS.bottles.kiwiLemon.width}
                height={ASSETS.bottles.kiwiLemon.height}
                alt={ASSETS.bottles.kiwiLemon.alt}
                fetchPriority="high"
                onError={() => logAssetError(ASSETS.bottles.kiwiLemon.src)}
                className="hero__bottle-img"
              />
              <span className="hero__bottle-sticker" aria-hidden="true">
                400 ml
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* L4b 2 base splashes in front of the bottle's lower part, below the marquee tape */}
      <div ref={frontSplashGroupRef} className="hero__base-splashes hero__base-splashes--front" aria-hidden="true">
        {frontSplashes.map((cfg) => {
          const poolIdx = HERO_BASE_SPLASHES.findIndex((item) => item.id === cfg.id);
          return renderBaseSplash(cfg, poolIdx);
        })}
      </div>

      {/* L5 Front-layer fruits (4 outer Ring 2 pieces, sharp) + CSS droplets + 6 small drifting ice cubes */}
      <PopFruits
        items={HERO_POP_FRUITS}
        layerFilter="front"
        originX={50}
        originY={54}
        mode="hero"
        isPopped={isBottlePopped}
        enterTrigger={loaderDone}
        scrollOutProgress={scrollProgress}
      />

      <HeroDroplets enterTrigger={loaderDone} scrollProgress={scrollProgress} />

      {/* L5b 4 large foreground pieces cropped at screen edges (5px blur) */}
      <PopFruits
        items={HERO_POP_FRUITS}
        layerFilter="edge"
        originX={50}
        originY={54}
        mode="hero"
        isPopped={isBottlePopped}
        enterTrigger={loaderDone}
        scrollOutProgress={scrollProgress}
      />

      {/* L6 Shared Container Foot Zone UI (offset by tape Band A + 4vw + 3svh) */}
      <div className="container hero__ui">
        <div className="hero__foot">
          <div className="hero__bottom-left">
            <p className="hero__sub">NO ADDED SUGAR. ALL FOKUS.</p>
            <BubbleTag
              as="button"
              type="button"
              variant="ink"
              className="hero__cta"
              onClick={handlePickFlavorClick}
            >
              Pick your flavor
            </BubbleTag>
          </div>

          <span className="hero__meta-text">400 ML &middot; 3 FLAVORS</span>
        </div>
      </div>
    </section>
  );
}
