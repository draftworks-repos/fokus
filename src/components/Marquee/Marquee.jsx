import { useEffect, useRef } from 'react';
import { gsap } from '../../lib/gsap';
import { ASSETS } from '../../data/assets';
import { logAssetError } from '../../data/flavors';
import { useFlavor } from '../../context/FlavorContext';
import './Marquee.css';

const BAND_A_ITEMS = [
  { type: 'solid', text: 'NO ADDED SUGAR' },
  { type: 'icon', asset: ASSETS.fruits.kiwiLemon.kiwiSlice },
  { type: 'outline', text: 'STAY FOKUSED' },
  { type: 'icon', asset: ASSETS.fruits.kiwiLemon.lemonSlice },
  { type: 'solid', text: 'BHAI FOKUS KAR' },
  { type: 'icon', asset: ASSETS.fruits.strawberryWatermelon.strawberryWhole },
];

const BAND_B_ITEMS = [
  { type: 'text', text: '400 ML' },
  { type: 'icon', asset: ASSETS.mint.leaf01 },
  { type: 'text', text: '3 FLAVORS' },
  { type: 'icon', asset: ASSETS.mint.leaf02 },
  { type: 'text', text: 'ZERO CHILL' },
  { type: 'icon', asset: ASSETS.mint.leaf01 },
];

function renderItems(items, prefix, copyIdx, iconClass) {
  return items.map((item, idx) => {
    const key = `${prefix}-${copyIdx}-${idx}`;
    if (item.type === 'icon') {
      return (
        <img
          key={key}
          src={item.asset.src}
          width={item.asset.width}
          height={item.asset.height}
          alt=""
          onError={() => logAssetError(item.asset.src)}
          className={iconClass}
        />
      );
    }
    return (
      <span
        key={key}
        className={`marquee-band__text ${
          item.type === 'outline' ? 'marquee-band__text--outline' : ''
        }`}
      >
        {item.text}
      </span>
    );
  });
}

export default function Marquee() {
  const { reducedMotion } = useFlavor();
  const wrapperRef = useRef(null);
  const trackARef = useRef(null);
  const trackBRef = useRef(null);

  useEffect(() => {
    if (reducedMotion || !trackARef.current || !trackBRef.current) return;

    const tweenA = gsap.to(trackARef.current, {
      xPercent: -50,
      duration: 40,
      ease: 'none',
      repeat: -1,
    });

    const tweenB = gsap.fromTo(
      trackBRef.current,
      { xPercent: -50 },
      {
        xPercent: 0,
        duration: 40,
        ease: 'none',
        repeat: -1,
      }
    );

    let lastY = window.scrollY;
    let settleTimer = null;

    const onScroll = () => {
      if (document.hidden) return;
      const dy = Math.abs(window.scrollY - lastY);
      lastY = window.scrollY;
      const boost = 1 + Math.min(4.5, dy * 0.08);

      gsap.to([tweenA, tweenB], { timeScale: boost, duration: 0.16, overwrite: 'auto' });

      if (settleTimer) clearTimeout(settleTimer);
      settleTimer = setTimeout(() => {
        gsap.to([tweenA, tweenB], { timeScale: 1, duration: 0.65, ease: 'power2.out' });
      }, 120);
    };

    let inView = false;
    const syncPlay = () => {
      const shouldRun = inView && !document.hidden;
      if (shouldRun) {
        tweenA.play();
        tweenB.play();
      } else {
        tweenA.pause();
        tweenB.pause();
      }
    };

    tweenA.pause();
    tweenB.pause();

    const obs = new IntersectionObserver(
      (entries) => {
        inView = entries[0]?.isIntersecting ?? false;
        syncPlay();
      },
      { rootMargin: '160px 0px', threshold: 0.01 }
    );
    if (wrapperRef.current) obs.observe(wrapperRef.current);

    window.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('visibilitychange', syncPlay);

    return () => {
      obs.disconnect();
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('visibilitychange', syncPlay);
      if (settleTimer) clearTimeout(settleTimer);
      tweenA.kill();
      tweenB.kill();
    };
  }, [reducedMotion]);

  return (
    <div ref={wrapperRef} className="marquee-seam" aria-hidden="true">
      <div className="marquee-tilt">
        {/* Band A: ink bg, cream text, bottom edge on seam line (inside hero bottom) */}
        <div className="marquee-band marquee-band--front">
          <div ref={trackARef} className="marquee-band__track">
            {[0, 1].map((copyIdx) => (
              <div key={copyIdx} className="marquee-band__group">
                {renderItems(BAND_A_ITEMS, 'a1', copyIdx, 'marquee-band__icon')}
                {renderItems(BAND_A_ITEMS, 'a2', copyIdx, 'marquee-band__icon')}
              </div>
            ))}
          </div>
        </div>

        {/* Band B: yellow bg, ink text, flush below Band A (top of Section 2) */}
        <div className="marquee-band marquee-band--back">
          <div ref={trackBRef} className="marquee-band__track">
            {[0, 1].map((copyIdx) => (
              <div key={copyIdx} className="marquee-band__group">
                {renderItems(BAND_B_ITEMS, 'b1', copyIdx, 'marquee-band__icon marquee-band__icon--b')}
                {renderItems(BAND_B_ITEMS, 'b2', copyIdx, 'marquee-band__icon marquee-band__icon--b')}
                {renderItems(BAND_B_ITEMS, 'b3', copyIdx, 'marquee-band__icon marquee-band__icon--b')}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
