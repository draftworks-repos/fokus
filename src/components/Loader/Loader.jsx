import { useEffect, useRef, useState } from 'react';
import { WarningIcon } from '@phosphor-icons/react/dist/icons/Warning';
import { gsap } from '../../lib/gsap';
import { preloadAssets } from '../../lib/preload';
import { ASSETS } from '../../data/assets';
import { FLAVORS, HERO_BASE_SPLASHES, HERO_DRIFT_ICE, HERO_FRUITS } from '../../data/flavors';
import { useFlavor } from '../../context/FlavorContext';
import './Loader.css';

const SLOW_CONNECTION_DELAY_MS = 5000;

const LETTERS = [
  { char: 'F', x: 75 },
  { char: 'O', x: 185 },
  { char: 'K', x: 300 },
  { char: 'U', x: 415 },
  { char: 'S', x: 525 },
];

export default function Loader() {
  const { setLoaderDone, reducedMotion } = useFlavor();
  const [hidden, setHidden] = useState(false);
  const [showSlowConnection, setShowSlowConnection] = useState(false);

  const panelRef = useRef(null);
  const wordmarkRef = useRef(null);
  const progressTrackRef = useRef(null);
  const progressCounterRef = useRef(null);
  const letterRefs = useRef([]);
  const shadowRefs = useRef([]);
  const groupRefs = useRef([]);

  useEffect(() => {
    const allFlavorFruitUrls = FLAVORS.flatMap((f) => [
      ...f.navFruits.map((item) => item.asset.src),
      ...f.bottomClusters.map((item) => item.asset.src),
    ]);
    const heroUrls = Array.from(
      new Set([
        ASSETS.bottles.kiwiLemon.src,
        ASSETS.bottles.mangoPineapple.src,
        ASSETS.bottles.strawberryWatermelon.src,
        ASSETS.splashes.kiwiStraight.src,
        ...HERO_BASE_SPLASHES.map(({ asset }) => asset.src),
        ASSETS.splashes.mango.src,
        ASSETS.splashes.strawberry.src,
        ...HERO_FRUITS.map((f) => f.asset.src),
        ...HERO_DRIFT_ICE.map((f) => f.asset.src),
        ...allFlavorFruitUrls,
      ])
    );

    const params = new URLSearchParams(window.location.search);
    const autostart = params.get('autostart') === '1';

    if (autostart) {
      preloadAssets(heroUrls);
      setLoaderDone(true);
      setHidden(true);
      return;
    }

    const track = progressTrackRef.current;
    const counter = progressCounterRef.current;
    if (!track || !counter) return;

    document.body.classList.add('is-loading');

    let cancelled = false;
    const progress = { value: 0 };
    setShowSlowConnection(false);
    const slowConnectionTimer = window.setTimeout(() => {
      setShowSlowConnection(true);
    }, SLOW_CONNECTION_DELAY_MS);

    const cancelLoading = () => {
      cancelled = true;
      window.clearTimeout(slowConnectionTimer);
      gsap.killTweensOf(progress);
      document.body.classList.remove('is-loading');
    };

    const renderProgress = () => {
      track.style.setProperty('--loader-progress', progress.value);
      const percentage = `${Math.floor(progress.value * 100)}%`;
      if (counter.textContent !== percentage) counter.textContent = percentage;
    };

    renderProgress();

    const updateBar = (target) => {
      if (reducedMotion) {
        progress.value = target;
        renderProgress();
        return;
      }
      return gsap.to(progress, {
        value: target,
        duration: 0.35,
        ease: 'power2.out',
        overwrite: true,
        onUpdate: renderProgress,
      });
    };

    const assetsPromise = preloadAssets(heroUrls, (p) => {
      if (!cancelled && p < 1) updateBar(p);
    }).then(() => {
      window.clearTimeout(slowConnectionTimer);
      if (!cancelled) return updateBar(1);
    });

    if (reducedMotion) {
      Promise.all([assetsPromise, new Promise((r) => setTimeout(r, 350))]).then(() => {
        if (cancelled) return;
        gsap.to(panelRef.current, {
          opacity: 0,
          duration: 0.6,
          ease: 'power2.out',
          onComplete: () => {
            if (cancelled) return;
            document.body.classList.remove('is-loading');
            setLoaderDone(true);
            setHidden(true);
          },
        });
      });
      return cancelLoading;
    }

    const minDurationPromise = new Promise((r) => setTimeout(r, 2400));

    const ctx = gsap.context(() => {
      const letters = letterRefs.current.filter(Boolean);
      const shadows = shadowRefs.current.filter(Boolean);
      const groups = groupRefs.current.filter(Boolean);

      gsap.set(groups, { transformOrigin: 'center center' });

      const introTl = gsap.timeline();

      // 1. Marker stroke-in
      introTl.to(letters, {
        strokeDashoffset: 0,
        duration: 0.72,
        stagger: 0.18,
        ease: 'power2.inOut',
      });

      // 2. Cream fill + elastic squash-and-stretch pop
      introTl.to(
        letters,
        {
          fill: '#FFF3D6',
          strokeWidth: 0,
          duration: 0.18,
          stagger: 0.06,
        },
        '-=0.35'
      );

      introTl.fromTo(
        groups,
        { scaleX: 1.16, scaleY: 0.84 },
        {
          scaleX: 1,
          scaleY: 1,
          duration: 0.65,
          stagger: 0.06,
          ease: 'elastic.out(1, 0.45)',
        },
        '<'
      );

      // 3. Ink extruded shadow slides in
      introTl.fromTo(
        shadows,
        { opacity: 0, x: -10, y: -10 },
        {
          opacity: 1,
          x: 0,
          y: 0,
          duration: 0.35,
          stagger: 0.04,
          ease: 'power3.out',
        },
        '-=0.45'
      );

      // 4. One playful wave bounce
      introTl.to(groups, {
        y: -22,
        duration: 0.24,
        stagger: 0.05,
        ease: 'sine.out',
        yoyo: true,
        repeat: 1,
      });

      const introPromise = new Promise((resolve) => {
        introTl.eventCallback('onComplete', resolve);
      });

      Promise.all([assetsPromise, minDurationPromise, introPromise]).then(() => {
        if (cancelled || !panelRef.current || !wordmarkRef.current) return;
        const navTarget = document.getElementById('navbar-logo-target');
        const wordRect = wordmarkRef.current.getBoundingClientRect();

        let dx = 0;
        let dy = -window.innerHeight * 0.42;
        let targetScale = 0.22;

        if (navTarget) {
          const targetRect = navTarget.getBoundingClientRect();
          dx = targetRect.left + targetRect.width / 2 - (wordRect.left + wordRect.width / 2);
          dy = targetRect.top + targetRect.height / 2 - (wordRect.top + wordRect.height / 2);
          targetScale = Math.max(0.12, targetRect.width / Math.max(1, wordRect.width));
        }

        const exitTl = gsap.timeline({
          onComplete: () => {
            if (cancelled) return;
            document.body.classList.remove('is-loading');
            setLoaderDone(true);
            setHidden(true);
          },
        });

        exitTl
          .to(
            shadows,
            {
              opacity: 0,
              duration: 0.25,
              ease: 'power2.out',
            },
            0
          )
          .to(
            wordmarkRef.current,
            {
              x: dx,
              y: dy,
              scale: targetScale,
              duration: 0.85,
              ease: 'power4.inOut',
            },
            0
          )
          .to(
            panelRef.current,
            {
              clipPath: 'inset(0% 0% 100% 0%)',
              duration: 0.9,
              ease: 'power4.inOut',
            },
            0.05
          )
          .call(
            () => {
              if (!cancelled) setLoaderDone(true);
            },
            null,
            0.35
          );
      });
    }, panelRef);

    return () => {
      cancelLoading();
      ctx.revert();
    };
  }, [reducedMotion, setLoaderDone]);

  if (hidden) return null;

  return (
    <div
      ref={panelRef}
      className="fokus-loader"
      role="status"
      aria-label="Loading FOKUS storefront"
      data-testid="fokus-loader"
    >
      <div ref={wordmarkRef} className="fokus-loader__wordmark-wrap">
        <svg
          className="fokus-loader__svg"
          viewBox="0 0 600 180"
          aria-label="FOKUS"
        >
          {LETTERS.map((item, idx) => (
            <g
              key={item.char}
              ref={(el) => {
                groupRefs.current[idx] = el;
              }}
            >
              <text
                ref={(el) => {
                  shadowRefs.current[idx] = el;
                }}
                x={item.x + 6}
                y={96}
                className="fokus-loader__letter-shadow"
              >
                {item.char}
              </text>
              <text
                ref={(el) => {
                  letterRefs.current[idx] = el;
                }}
                x={item.x}
                y={90}
                className="fokus-loader__letter-text"
              >
                {item.char}
              </text>
            </g>
          ))}
        </svg>
      </div>
      {showSlowConnection && (
        <p className="fokus-loader__connection-notice">
          <WarningIcon size={18} weight="fill" aria-hidden="true" />
          <span>Your connection seems slow. Still loading…</span>
        </p>
      )}
      <div ref={progressTrackRef} className="fokus-loader__bar-track" aria-hidden="true">
        <div className="fokus-loader__bar-fill" />
        <span ref={progressCounterRef} className="fokus-loader__bar-counter">0%</span>
      </div>
    </div>
  );
}
