import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Draggable, gsap, ScrollTrigger } from '../../lib/gsap';
import { logAssetError } from '../../data/flavors';
import { COMMUNITY_DESKTOP_ITEMS, COMMUNITY_MOBILE_ITEMS } from '../../data/community';
import { useFlavor } from '../../context/FlavorContext';
import RubberText from '../../components/RubberText/RubberText';
import BubbleTag from '../../components/BubbleTag/BubbleTag';
import './Community.css';

export default function Community() {
  const { isMobile, reducedMotion, triggerBottleBurst } = useFlavor();

  const sectionRef = useRef(null);
  const wallRef = useRef(null);
  const itemRefs = useRef({});
  const innerRefs = useRef({});
  const topZRef = useRef(50);
  const hasEnteredRef = useRef(false);

  const [failedIds, setFailedIds] = useState(() => new Set());

  const items = useMemo(() => {
    const base = isMobile ? COMMUNITY_MOBILE_ITEMS : COMMUNITY_DESKTOP_ITEMS;
    if (failedIds.size === 0) return base;
    return base.filter((item) => !failedIds.has(item.id));
  }, [failedIds, isMobile]);

  const handleImageError = useCallback((itemId, src) => {
    logAssetError(src);
    setFailedIds((prev) => {
      if (prev.has(itemId)) return prev;
      const next = new Set(prev);
      next.add(itemId);
      return next;
    });
  }, []);

  const headerLines = useMemo(
    () => [
      { text: 'THE FOKUS' },
      { text: 'GANG', className: 'community__heading-outline' },
    ],
    []
  );

  // One-shot sticker-slap entrance animation on scroll (big items first)
  useEffect(() => {
    const sectionEl = sectionRef.current;
    const wallEl = wallRef.current;
    if (!sectionEl || !wallEl) return undefined;

    const itemNodes = items
      .map((item) => ({ item, el: itemRefs.current[item.id] }))
      .filter((entry) => Boolean(entry.el));

    if (itemNodes.length === 0) return undefined;

    const alreadySettled = reducedMotion || hasEnteredRef.current;

    // Reset base resting transforms first
    itemNodes.forEach(({ item, el }) => {
      const vars = {
        xPercent: -50,
        yPercent: -50,
        x: 0,
        y: alreadySettled ? 0 : -30,
        rotation: item.rotate,
        scale: alreadySettled ? 1 : 1.5,
        opacity: alreadySettled ? 1 : 0,
      };
      if (reducedMotion) {
        vars.clearProps = 'filter';
      }
      gsap.set(el, vars);
    });

    if (alreadySettled) {
      return undefined;
    }

    const tl = gsap.timeline({ paused: true });

    itemNodes.forEach(({ item, el }, idx) => {
      const startTime = idx * 0.05;
      tl.to(
        el,
        {
          y: 0,
          scale: 1,
          opacity: 1,
          duration: 0.35,
          ease: 'power4.in',
        },
        startTime
      )
        .to(
          el,
          {
            scale: 0.96,
            duration: 0.1,
            ease: 'power2.out',
            onStart: () => el.classList.add('is-squashing'),
          },
          startTime + 0.35
        )
        .to(
          el,
          {
            scale: 1,
            rotation: item.rotate,
            duration: 0.14,
            ease: 'power2.out',
            onComplete: () => el.classList.remove('is-squashing'),
          },
          startTime + 0.45
        );
    });

    const st = ScrollTrigger.create({
      trigger: sectionEl,
      start: 'top 70%',
      once: true,
      onEnter: () => {
        if (hasEnteredRef.current) return;
        hasEnteredRef.current = true;
        tl.play(0);
      },
    });

    return () => {
      st.kill();
      tl.kill();
    };
  }, [items, reducedMotion]);

  // Desktop-only GSAP Draggable interaction (disabled on mobile so vertical scroll stays smooth)
  useEffect(() => {
    const wallEl = wallRef.current;
    if (!wallEl || isMobile) return undefined;

    const instances = [];
    topZRef.current = Math.max(topZRef.current, items.length + 12);

    items.forEach((item) => {
      const el = itemRefs.current[item.id];
      if (!el) return;

      let prevX = 0;
      let burstFiredForGesture = false;

      const [drag] = Draggable.create(el, {
        type: 'x,y',
        bounds: wallEl,
        cursor: 'grab',
        activeCursor: 'grabbing',
        allowEventDefault: false,
        onPress() {
          topZRef.current += 1;
          el.style.zIndex = String(topZRef.current);
          prevX = this.x;
          burstFiredForGesture = false;

          if (!reducedMotion) {
            gsap.to(el, {
              scale: 1.06,
              rotation: item.rotate * 0.2,
              duration: 0.18,
              ease: 'power2.out',
              overwrite: 'auto',
            });
          }
        },
        onDrag() {
          const dx = this.x - prevX;
          prevX = this.x;

          if (!reducedMotion) {
            const tilt = Math.max(-6, Math.min(6, dx * 0.65));
            gsap.to(el, {
              rotation: tilt,
              duration: 0.12,
              ease: 'power2.out',
              overwrite: 'auto',
            });
          }

          if (item.kind === 'bottle' && !burstFiredForGesture && !reducedMotion) {
            burstFiredForGesture = true;
            const rect = el.getBoundingClientRect();
            triggerBottleBurst(
              rect.left + rect.width / 2,
              rect.top + rect.height * 0.48,
              item.dropColor,
              18
            );
          }
        },
        onRelease() {
          if (reducedMotion) return;
          gsap.to(el, {
            scale: 1,
            rotation: item.rotate,
            duration: 0.48,
            ease: 'elastic.out(1, 0.55)',
            overwrite: 'auto',
          });
        },
      });

      if (drag) instances.push(drag);
    });

    return () => {
      instances.forEach((inst) => inst.kill());
    };
  }, [isMobile, items, reducedMotion, triggerBottleBurst]);

  // Mobile tap wiggle (±6deg, 0.4s)
  const handleMobileTap = useCallback(
    (item) => {
      if (!isMobile || reducedMotion) return;
      const inner = innerRefs.current[item.id];
      if (!inner) return;
      gsap.killTweensOf(inner, 'rotation');
      gsap
        .timeline()
        .to(inner, { rotation: -6, duration: 0.08, ease: 'power1.out' })
        .to(inner, { rotation: 6, duration: 0.1, ease: 'power1.inOut' })
        .to(inner, { rotation: -4, duration: 0.09, ease: 'power1.inOut' })
        .to(inner, { rotation: 2.5, duration: 0.07, ease: 'power1.inOut' })
        .to(inner, { rotation: 0, duration: 0.06, ease: 'power2.out' });
    },
    [isMobile, reducedMotion]
  );

  const getItemStyle = (item, idx) => {
    const baseStyle = {
      left: `${item.xVw}vw`,
      top: `${item.yPct}%`,
      zIndex: idx + 2,
    };

    if (item.kind === 'person' || item.kind === 'bottle') {
      baseStyle.height = `${item.heightSvh}svh`;
    } else if (item.kind === 'post') {
      baseStyle.width = `${item.widthVw}vw`;
    } else if (item.kind === 'fruit') {
      if (isMobile) {
        baseStyle.width = `${item.widthVw}vw`;
      } else {
        baseStyle.height = `${item.sizeSvh}svh`;
      }
    }

    return baseStyle;
  };

  return (
    <section
      id="community"
      ref={sectionRef}
      className="community"
      aria-label="The Fokus Gang community wall"
    >
      <div className="container community__header-container">
        <div className="community__header-row">
          <div className="community__header-left">
            <RubberText
              as="h2"
              lines={headerLines}
              className="community__heading rubber-text--spaced"
              mode="scroll"
            />
          </div>

          <div className="community__header-right">
            <p className="community__subtitle">
              Tag @letsfokus. The best posts land on this wall.
            </p>
            <p className="community__hint" aria-hidden="true">
              drag stuff around
            </p>
          </div>
        </div>
      </div>

      <div
        ref={wallRef}
        className="community__wall"
        data-testid="community-wall"
      >
        {items.map((item, idx) => (
          <div
            key={item.id}
            ref={(el) => {
              itemRefs.current[item.id] = el;
            }}
            data-testid={`community-item-${item.kind}`}
            data-item-id={item.id}
            data-flavor={item.flavorId || undefined}
            className={`community__item community__item--${item.kind}`}
            style={getItemStyle(item, idx)}
            onClick={() => handleMobileTap(item)}
          >
            <div
              ref={(el) => {
                innerRefs.current[item.id] = el;
              }}
              className="community__item-inner"
            >
              {item.kind === 'person' && (
                <img
                  src={item.asset.src}
                  width={item.asset.width}
                  height={item.asset.height}
                  alt={item.asset.alt}
                  draggable={false}
                  onError={() => handleImageError(item.id, item.asset.src)}
                  className="community__sticker-img community__person-img community-sticker"
                />
              )}

              {item.kind === 'bottle' && (
                <img
                  src={item.asset.src}
                  width={item.asset.width}
                  height={item.asset.height}
                  alt={item.asset.alt}
                  draggable={false}
                  onError={() => handleImageError(item.id, item.asset.src)}
                  className="community__sticker-img community__bottle-img community-sticker"
                />
              )}

              {item.kind === 'fruit' && (
                <img
                  src={item.asset.src}
                  width={item.asset.width}
                  height={item.asset.height}
                  alt={item.asset.alt}
                  draggable={false}
                  onError={() => handleImageError(item.id, item.asset.src)}
                  className="community__sticker-img community__fruit-img community-sticker"
                />
              )}

              {item.kind === 'post' && (
                <figure className="community-post lit">
                  <span className="community-post__tape community-post__tape--tl" aria-hidden="true" />
                  <span className="community-post__tape community-post__tape--tr" aria-hidden="true" />
                  <div className="community-post__frame">
                    <img
                      src={item.asset.src}
                      width={item.asset.width}
                      height={item.asset.height}
                      alt={item.asset.alt}
                      draggable={false}
                      onError={() => handleImageError(item.id, item.asset.src)}
                      className="community-post__img"
                    />
                    {item.hasPlay && (
                      <span className="community-post__play" aria-label="Video post">
                        <svg viewBox="0 0 20 20" width="14" height="14" aria-hidden="true">
                          <polygon points="5,3 17,10 5,17" fill="currentColor" />
                        </svg>
                      </span>
                    )}
                  </div>
                </figure>
              )}

              {item.kind === 'caption' && (
                <BubbleTag
                  bg={item.bg}
                  color={item.color}
                  rotate={0}
                  className="community-caption lit"
                >
                  {item.text}
                </BubbleTag>
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
