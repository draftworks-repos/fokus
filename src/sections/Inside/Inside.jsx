import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { gsap, ScrollTrigger, SplitText } from '../../lib/gsap';
import {
  INGREDIENTS_BY_FLAVOR,
  INSIDE_DROPLETS,
  getResponsiveSwarm,
} from '../../data/ingredients';
import { logAssetError } from '../../data/flavors';
import { useMouseParallax } from '../../hooks/useMouseParallax';
import { useFlavor } from '../../context/FlavorContext';
import RubberText from '../../components/RubberText/RubberText';
import BubbleTag from '../../components/BubbleTag/BubbleTag';
import './Inside.css';

const LAYER_PARALLAX = {
  back: 10,
  front: 26,
};

const MOBILE_WORD_SIZE_CAPS = {
  KIWI: '27vw',
  LEMON: '22vw',
  MANGO: '21vw',
};

function getWordTracking(word) {
  if (!word) return '-0.02em';
  const len = word.length;
  if (len <= 4) return '0.16em';
  if (len <= 5) return '0.11em';
  if (len <= 8) return '0.01em';
  return '-0.02em';
}

export default function Inside() {
  const {
    activeFlavor,
    registerAnchor,
    unregisterAnchor,
    travelState,
    triggerBottleBurst,
    isMobile,
    reducedMotion,
    loaderDone,
  } = useFlavor();

  const sectionRef = useRef(null);
  const slotRef = useRef(null);
  const bottleImgRef = useRef(null);
  const hotspotRef = useRef(null);
  const calloutRef = useRef(null);
  const zeroGlyphRef = useRef(null);
  const exitingWordRef = useRef(null);
  const backParallaxRef = useRef(null);
  const frontParallaxRef = useRef(null);
  const activeItemRefs = useRef([]);
  const bobItemRefs = useRef([]);
  const exitingItemRefs = useRef([]);
  const prevBeatRef = useRef(0);
  const prevFlavorRef = useRef(activeFlavor.id);
  const exitTimerRef = useRef(null);
  const inPinViewRef = useRef(false);

  const [beatIndex, setBeatIndex] = useState(0);
  const [exitingState, setExitingState] = useState(null);

  const beats = INGREDIENTS_BY_FLAVOR[activeFlavor.id] || INGREDIENTS_BY_FLAVOR['kiwi-lemon'];
  const currentBeat = beats[beatIndex] || beats[0];

  const activeSwarm = useMemo(
    () => getResponsiveSwarm(currentBeat.swarm, isMobile),
    [currentBeat.swarm, isMobile]
  );

  const exitingSwarm = useMemo(
    () => (exitingState ? getResponsiveSwarm(exitingState.swarm, isMobile) : []),
    [exitingState, isMobile]
  );

  const droplets = useMemo(
    () => (isMobile ? INSIDE_DROPLETS.slice(0, 14) : INSIDE_DROPLETS),
    [isMobile]
  );

  // Register Section 3 bottle slot as 3rd anchor in generic bottle travel list
  useEffect(() => {
    const el = slotRef.current;
    if (!el) return;
    registerAnchor('inside', el, 2);
    return () => unregisterAnchor('inside');
  }, [registerAnchor, unregisterAnchor]);

  // Pin Section 3 with ScrollTrigger (end +=400%, scrub 0.6) and drive 4 beats
  useEffect(() => {
    if (reducedMotion || !sectionRef.current) return;

    const triggerEl = sectionRef.current;
    const st = ScrollTrigger.create({
      trigger: triggerEl,
      start: 'top top',
      end: '+=400%',
      pin: true,
      scrub: 0.6,
      anticipatePin: 1,
      invalidateOnRefresh: true,
      refreshPriority: 5,
      onToggle: (self) => {
        inPinViewRef.current = self.isActive;
      },
      onUpdate: (self) => {
        const nextBeat = Math.min(3, Math.floor(self.progress * 4));
        setBeatIndex((prev) => (prev === nextBeat ? prev : nextBeat));
      },
    });

    ScrollTrigger.refresh();
    return () => {
      inPinViewRef.current = false;
      st.kill();
      if (exitTimerRef.current) clearTimeout(exitTimerRef.current);
    };
  }, [loaderDone, reducedMotion]);

  // Keep ScrollTrigger measurements accurate if viewport resizes or rotates
  useEffect(() => {
    if (reducedMotion) return;
    const onViewportChange = () => ScrollTrigger.refresh();
    window.addEventListener('resize', onViewportChange);
    window.addEventListener('orientationchange', onViewportChange);
    return () => {
      window.removeEventListener('resize', onViewportChange);
      window.removeEventListener('orientationchange', onViewportChange);
    };
  }, [reducedMotion]);

  // Desktop mouse parallax (back 10px, front 26px)
  useMouseParallax(!reducedMotion && !isMobile, (nx, ny) => {
    if (backParallaxRef.current) {
      gsap.to(backParallaxRef.current, {
        x: nx * LAYER_PARALLAX.back,
        y: ny * LAYER_PARALLAX.back,
        duration: 0.55,
        ease: 'power2.out',
        overwrite: 'auto',
      });
    }
    if (frontParallaxRef.current) {
      gsap.to(frontParallaxRef.current, {
        x: nx * LAYER_PARALLAX.front,
        y: ny * LAYER_PARALLAX.front,
        duration: 0.5,
        ease: 'power2.out',
        overwrite: 'auto',
      });
    }
  });

  // Gentle idle bob (+-6px) per swarm item with unique phase, paused offscreen
  useEffect(() => {
    if (reducedMotion || !sectionRef.current) return;

    const tweens = [];
    let inView = false;

    bobItemRefs.current.forEach((el, idx) => {
      const item = activeSwarm[idx];
      if (!el || !item) return;
      const amp = item.bobAmp ?? 6;
      const tw = gsap.fromTo(
        el,
        { y: -amp },
        {
          y: amp,
          duration: 2.8 + (idx % 5) * 0.42,
          ease: 'sine.inOut',
          yoyo: true,
          repeat: -1,
          delay: -(item.bobPhase || 0),
        }
      );
      tweens.push(tw);
    });

    const sync = () => {
      const shouldRun = inView && !document.hidden;
      tweens.forEach((t) => {
        if (shouldRun) t.play();
        else t.pause();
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
      tweens.forEach((t) => t.kill());
    };
  }, [activeSwarm, reducedMotion]);

  // Beat transition: drop old swarm, spring new swarm out from behind bottle, char-out old word, burst drops
  useLayoutEffect(() => {
    if (reducedMotion) return;

    const prevIdx = prevBeatRef.current;
    const prevFlavor = prevFlavorRef.current;
    const isBeatChange = prevIdx !== beatIndex && prevFlavor === activeFlavor.id;
    prevBeatRef.current = beatIndex;
    prevFlavorRef.current = activeFlavor.id;

    if (isBeatChange) {
      const oldBeat = beats[prevIdx];
      if (oldBeat) {
        setExitingState({
          key: `${prevFlavor}-${prevIdx}-${Date.now()}`,
          word: oldBeat.word,
          swarm: oldBeat.swarm,
        });
        if (exitTimerRef.current) clearTimeout(exitTimerRef.current);
        exitTimerRef.current = setTimeout(() => {
          setExitingState(null);
        }, 540);
      }

      // Fire ONE DropCanvas burst from the bottle on beat change
      const rect = slotRef.current?.getBoundingClientRect();
      if (rect && inPinViewRef.current) {
        triggerBottleBurst(
          rect.left + rect.width / 2,
          rect.top + rect.height * 0.44,
          activeFlavor.colors.drop,
          isMobile ? 10 : 18
        );
      }
    }

    // Spring entering swarm outward from behind center bottle
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const centerX = vw * 0.5;
    const centerY = vh * 0.52;

    activeSwarm.forEach((item, idx) => {
      const el = activeItemRefs.current[idx];
      if (!el) return;
      const targetX = (item.xVw * vw) / 100;
      const targetY = (item.ySvh * vh) / 100;
      const dxFromCenter = centerX - targetX;
      const dyFromCenter = centerY - targetY;

      if (isBeatChange) {
        gsap.fromTo(
          el,
          {
            x: dxFromCenter,
            y: dyFromCenter,
            scaleX: 0.25 * item.mirror,
            scaleY: 0.25,
            rotation: item.rotate * 0.35,
            opacity: 0,
          },
          {
            x: 0,
            y: 0,
            scaleX: item.mirror,
            scaleY: 1,
            rotation: item.rotate,
            opacity: 1,
            duration: 0.82,
            delay: idx * 0.02,
            ease: 'elastic.out(1, 0.52)',
            overwrite: 'auto',
          }
        );
      } else {
        gsap.set(el, {
          x: 0,
          y: 0,
          scaleX: item.mirror,
          scaleY: 1,
          rotation: item.rotate,
          opacity: 1,
        });
      }
    });

    // Callout entrance
    if (calloutRef.current) {
      gsap.fromTo(
        calloutRef.current,
        { y: 18, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.42, ease: 'power3.out', overwrite: 'auto' }
      );
    }

    // Beat 4 giant outlined "0" rubbery entry (keeps wide 1.38x framing around bottle)
    if (currentBeat.isZeroBeat && zeroGlyphRef.current) {
      gsap.fromTo(
        zeroGlyphRef.current,
        { scaleX: 1.62, scaleY: 0.72, opacity: 0 },
        {
          scaleX: 1.38,
          scaleY: 1,
          opacity: 1,
          duration: 0.78,
          ease: 'elastic.out(1, 0.48)',
          overwrite: 'auto',
        }
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeFlavor.id, beatIndex, reducedMotion]);

  // Animate exiting swarm falling with gravity + exiting word char-out
  useLayoutEffect(() => {
    if (!exitingState || reducedMotion) return;

    const fallEls = exitingItemRefs.current.filter(Boolean);
    if (fallEls.length > 0) {
      gsap.to(fallEls, {
        y: '+=24svh',
        rotation: '+=22',
        scale: 0.75,
        opacity: 0,
        duration: 0.5,
        stagger: 0.01,
        ease: 'power2.in',
        overwrite: 'auto',
      });
    }

    if (exitingWordRef.current) {
      const split = SplitText.create(exitingWordRef.current, { type: 'chars' });
      if (split.chars?.length) {
        gsap.to(split.chars, {
          opacity: 0,
          y: -30,
          scaleY: 0.7,
          duration: 0.24,
          stagger: 0.014,
          ease: 'power2.in',
        });
      }
    }
  }, [exitingState, reducedMotion]);

  // Smoothly move hotspot on beat change
  useEffect(() => {
    if (reducedMotion || !hotspotRef.current) return;
    gsap.to(hotspotRef.current, {
      left: `${currentBeat.hotspot.xPct}%`,
      top: `${currentBeat.hotspot.yPct}%`,
      duration: 0.45,
      ease: 'power3.out',
      overwrite: 'auto',
    });
  }, [currentBeat.hotspot.xPct, currentBeat.hotspot.yPct, reducedMotion]);

  const headerLines = useMemo(
    () => [
      { text: 'ANDAR' },
      {
        text: 'KYA HAI?',
        className: 'inside__heading-outline',
      },
    ],
    []
  );

  // Hand-off visibility: hidden while BottleStage is mid-flight toward Section 3
  const isBottleVisible = reducedMotion || travelState.settledAnchorIndex === 2;

  if (reducedMotion) {
    return (
      <section
        id="inside"
        ref={sectionRef}
        className="inside inside--reduced"
        aria-label="Andar kya hai? What is inside"
      >
        <div className="container">
          <div className="inside__reduced-header">
            <RubberText
              as="h2"
              lines={headerLines}
              className="inside__heading rubber-text--spaced"
              mode="static"
            />
          </div>
          <div className="inside__reduced-list">
            {beats.map((beat) => (
              <div key={beat.id} className="inside__reduced-beat">
                <p
                  className="inside__reduced-word"
                  style={{ '--char-count': beat.word.length }}
                >
                  {beat.word}
                </p>
                <img
                  src={activeFlavor.bottle.src}
                  width={activeFlavor.bottle.width}
                  height={activeFlavor.bottle.height}
                  alt={activeFlavor.bottle.alt}
                  className="inside__reduced-bottle lit lit--lg"
                />
                <div className="inside__reduced-callout">
                  <span className="inside__callout-meta">{beat.number}</span>
                  <h3 className="inside__callout-title">{beat.name}</h3>
                  <p className="inside__callout-line">{beat.line}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  }

  const renderSwarmPiece = (item, idx, refsArray, layerGroup) => {
    if (item.layer !== layerGroup) return null;
    const widthStyle = isMobile
      ? `clamp(28px, ${item.sizeSvh}svh, 24vw)`
      : `${item.sizeSvh}svh`;
    const litClass = item.blurred
      ? 'lit lit--blurred'
      : item.shadowTier === 'lg'
        ? 'lit lit--lg'
        : item.shadowTier === 'sm'
          ? 'lit lit--sm'
          : 'lit';

    return (
      <div
        key={`${layerGroup}-${item.id}`}
        ref={(el) => {
          refsArray.current[idx] = el;
        }}
        className="inside__swarm-item"
        data-testid="inside-swarm-item"
        data-layer={layerGroup}
        data-blurred={item.blurred ? 'true' : 'false'}
        style={{
          left: `${item.xVw}vw`,
          top: `${item.ySvh}svh`,
          width: widthStyle,
        }}
      >
        <div
          ref={(el) => {
            if (refsArray === activeItemRefs) {
              bobItemRefs.current[idx] = el;
            }
          }}
          className="inside__swarm-bob"
        >
          <img
            src={item.asset.src}
            width={item.asset.width}
            height={item.asset.height}
            alt=""
            onError={() => logAssetError(item.asset.src)}
            className={`inside__swarm-img ${litClass}`}
          />
        </div>
      </div>
    );
  };

  const wordTracking = getWordTracking(currentBeat.word);
  const exitWordTracking = exitingState ? getWordTracking(exitingState.word) : '-0.02em';
  const wordSpacing = currentBeat.word.includes(' ') ? '0.32em' : '0em';
  const exitWordSpacing = exitingState?.word?.includes(' ') ? '0.32em' : '0em';

  return (
    <section
      id="inside"
      ref={sectionRef}
      className="inside"
      aria-label="Andar kya hai? What is inside"
      data-active-beat={beatIndex + 1}
      data-active-flavor={activeFlavor.id}
    >
      {/* Beat 4 giant outlined "0" behind bottle */}
      {currentBeat.isZeroBeat && (
        <div className="inside__zero-layer" aria-hidden="true">
          <span ref={zeroGlyphRef} className="inside__zero-glyph" data-testid="inside-zero-glyph">
            0
          </span>
        </div>
      )}

      {/* Giant beat word behind bottle */}
      <div className="inside__word-stage" aria-hidden="true">
        <div className="inside__word-wrap">
          {exitingState && (
            <div
              key={exitingState.key}
              ref={exitingWordRef}
              className="inside__word inside__word--exiting"
              style={{
                '--char-count': exitingState.word.length,
                '--word-tracking': exitWordTracking,
                '--word-spacing': exitWordSpacing,
                '--mobile-word-size-cap': MOBILE_WORD_SIZE_CAPS[exitingState.word],
              }}
            >
              {exitingState.word}
            </div>
          )}

          <div
            style={{
              '--char-count': currentBeat.word.length,
              '--word-tracking': wordTracking,
              '--word-spacing': wordSpacing,
              '--mobile-word-size-cap': MOBILE_WORD_SIZE_CAPS[currentBeat.word],
            }}
          >
            <RubberText
              as="p"
              lines={[currentBeat.word]}
              className="inside__word"
              mode="swap"
              swapKey={`${activeFlavor.id}-${currentBeat.id}`}
            />
          </div>
        </div>
      </div>

      {/* Back swarm layer (~40%, behind bottle) */}
      <div className="inside__swarm-layer inside__swarm-layer--back" aria-hidden="true">
        <div ref={backParallaxRef} className="inside__swarm-parallax">
          {activeSwarm.map((item, idx) => renderSwarmPiece(item, idx, activeItemRefs, 'back'))}
          {exitingSwarm.map((item, idx) => renderSwarmPiece(item, idx, exitingItemRefs, 'back'))}
        </div>
      </div>

      {/* Center bottle anchor (grows 64svh -> 88svh on arrival, scrolls away on unpin) */}
      <div
        id="inside-bottle-slot"
        ref={slotRef}
        className="inside__bottle-slot"
      >
        <div
          className={`inside__bottle-wrap ${isBottleVisible ? '' : 'is-travel-hidden'}`}
        >
          <div className="inside__ground-shadow" aria-hidden="true" />
          <img
            ref={bottleImgRef}
            src={activeFlavor.bottle.src}
            width={activeFlavor.bottle.width}
            height={activeFlavor.bottle.height}
            alt={activeFlavor.bottle.alt}
            onError={() => logAssetError(activeFlavor.bottle.src)}
            className="inside__bottle-img lit lit--lg"
          />

          {/* Pulsing hotspot ON the bottle + BubbleTag ingredient name */}
          <div
            ref={hotspotRef}
            className="inside__hotspot"
            data-testid="inside-hotspot"
            style={{
              left: `${currentBeat.hotspot.xPct}%`,
              top: `${currentBeat.hotspot.yPct}%`,
              '--hotspot-ring': activeFlavor.colors.deep,
              '--hotspot-pulse': activeFlavor.colors.bg,
              '--hotspot-dot': activeFlavor.colors.deep,
            }}
          >
            <span className="inside__hotspot-ring" aria-hidden="true">
              <span className="inside__hotspot-dot" />
            </span>
            <BubbleTag
              variant="ink"
              color={activeFlavor.colors.cream || '#FFF3D6'}
              rotate={-2}
              className="inside__hotspot-tag"
            >
              {currentBeat.tagText}
            </BubbleTag>
          </div>
        </div>
      </div>

      {/* Beat 3 CSS droplets (24 desktop / 14 mobile, out-of-sync float) */}
      {currentBeat.isIceBeat && (
        <div
          className="inside__droplets-layer"
          aria-hidden="true"
          data-testid="inside-droplets"
          style={{ '--droplet-color': activeFlavor.colors.bg }}
        >
          {droplets.map((drop) => (
            <span
              key={drop.id}
              className="inside__droplet"
              data-testid="inside-droplet"
              style={{
                left: `${drop.xVw}vw`,
                top: `${drop.ySvh}svh`,
                width: `${drop.sizePx}px`,
                height: `${drop.sizePx}px`,
                animationDuration: `${drop.duration}s`,
                animationDelay: `${drop.delay}s`,
                '--rise-px': `${drop.risePx}px`,
                '--drift-x': `${drop.driftX}px`,
              }}
            />
          ))}
        </div>
      )}

      {/* Front swarm layer (~60%, in front of bottle) */}
      <div className="inside__swarm-layer inside__swarm-layer--front" aria-hidden="true">
        <div ref={frontParallaxRef} className="inside__swarm-parallax">
          {activeSwarm.map((item, idx) => renderSwarmPiece(item, idx, activeItemRefs, 'front'))}
          {exitingSwarm.map((item, idx) => renderSwarmPiece(item, idx, exitingItemRefs, 'front'))}
        </div>
      </div>

      {/* Shared container UI: Header top-left, Callout lower-left (odd) / lower-right (even) */}
      <div className="container inside__container">
        <div className="inside__header">
          <RubberText
            as="h2"
            lines={headerLines}
            className="inside__heading rubber-text--spaced"
            mode="scroll"
          />
        </div>

        <div className={`inside__callout-row ${beatIndex % 2 === 1 ? 'is-even' : ''}`}>
          <div
            ref={calloutRef}
            className="inside__callout"
            style={{ '--callout-accent': activeFlavor.colors.deep }}
          >
            <span className="inside__callout-meta">{currentBeat.number}</span>
            <h3 className="inside__callout-title">{currentBeat.name}</h3>
            <p className="inside__callout-line">{currentBeat.line}</p>
            {currentBeat.extraTag && (
              <BubbleTag
                variant="ink"
                rotate={-2}
                className="inside__zero-tag"
              >
                {currentBeat.extraTag}
              </BubbleTag>
            )}
          </div>
        </div>
      </div>

      {/* Vertical Stepper on right edge (dots on mobile), non-interactive */}
      <div
        className="inside__stepper"
        aria-hidden="true"
        data-testid="inside-stepper"
        style={{ '--stepper-accent': activeFlavor.colors.deep }}
      >
        {beats.map((b, idx) => (
          <span
            key={b.id}
            className={`inside__step-item ${idx === beatIndex ? 'is-active' : ''}`}
          >
            {`0${idx + 1}`}
          </span>
        ))}
      </div>
    </section>
  );
}
