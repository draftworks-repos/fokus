import { useEffect, useLayoutEffect, useRef } from 'react';
import { gsap, SplitText } from '../../lib/gsap';
import { useFlavor } from '../../context/FlavorContext';
import './RubberText.css';

export default function RubberText({
  lines,
  as: Tag = 'h1',
  className = '',
  mode = 'hero',
  swapKey = '',
  scrollProgress = 0,
}) {
  const containerRef = useRef(null);
  const charsRef = useRef([]);
  const settleTimerRef = useRef(null);
  const { loaderDone, reducedMotion } = useFlavor();

  const fullText = lines
    .map((line) => (typeof line === 'string' ? line : line.text))
    .join(' ');

  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    if (reducedMotion) {
      charsRef.current = [];
      return;
    }

    const ctx = gsap.context(() => {
      const split = SplitText.create(el, {
        type: 'words,chars',
        wordsClass: 'rubber-word',
        charsClass: 'rubber-char',
      });
      charsRef.current = split.chars || [];

      if (mode === 'hero') {
        if (!loaderDone) {
          gsap.set(charsRef.current, { opacity: 0, y: 50, scaleY: 0.72, scaleX: 1.15 });
        } else {
          gsap.fromTo(
            charsRef.current,
            { opacity: 0, y: 55, scaleY: 0.7, scaleX: 1.16 },
            {
              opacity: 1,
              y: 0,
              scaleY: 1,
              scaleX: 1,
              duration: 0.85,
              stagger: 0.035,
              ease: 'elastic.out(1, 0.48)',
            }
          );
        }
      } else if (mode === 'scroll') {
        gsap.fromTo(
          charsRef.current,
          { opacity: 0, y: 48, scaleY: 0.76, scaleX: 1.12 },
          {
            opacity: 1,
            y: 0,
            scaleY: 1,
            scaleX: 1,
            duration: 0.8,
            stagger: 0.032,
            ease: 'elastic.out(1, 0.5)',
            scrollTrigger: {
              trigger: el,
              start: 'top 86%',
              once: true,
            },
          }
        );
      } else if (mode === 'swap') {
        gsap.fromTo(
          charsRef.current,
          { opacity: 0, y: 34, scaleY: 0.74, scaleX: 1.14 },
          {
            opacity: 1,
            y: 0,
            scaleY: 1,
            scaleX: 1,
            duration: 0.72,
            stagger: 0.025,
            ease: 'elastic.out(1, 0.5)',
          }
        );
      }
    }, containerRef);

    return () => {
      charsRef.current = [];
      ctx.revert();
    };
  }, [fullText, loaderDone, mode, reducedMotion, swapKey]);

  // Hero scroll velocity sine wave + p=0..0.2 subtle fall
  useEffect(() => {
    if (mode !== 'hero' || reducedMotion || !loaderDone) return;

    let lastY = window.scrollY;
    let phase = 0;

    const onScroll = () => {
      if (document.hidden) return;
      const chars = charsRef.current;
      if (!chars || chars.length === 0) return;

      const currentY = window.scrollY;
      const delta = currentY - lastY;
      lastY = currentY;
      phase += delta * 0.04;

      const velocityAmp = Math.min(22, Math.abs(delta) * 0.45);
      const dipFactor = Math.min(1, scrollProgress / 0.2) * 14;

      chars.forEach((ch, idx) => {
        const wave = Math.sin(idx * 0.75 + phase) * velocityAmp;
        gsap.to(ch, {
          y: wave + dipFactor,
          duration: 0.18,
          ease: 'power2.out',
          overwrite: 'auto',
        });
      });

      if (settleTimerRef.current) clearTimeout(settleTimerRef.current);
      settleTimerRef.current = setTimeout(() => {
        const currentDip = Math.min(1, window.scrollY / (window.innerHeight * 0.22)) * 12;
        chars.forEach((ch) => {
          gsap.to(ch, {
            y: currentDip,
            duration: 0.55,
            ease: 'elastic.out(1, 0.55)',
            overwrite: 'auto',
          });
        });
      }, 110);
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (settleTimerRef.current) clearTimeout(settleTimerRef.current);
    };
  }, [loaderDone, mode, reducedMotion, scrollProgress]);

  return (
    <Tag className={`rubber-text ${className}`} aria-label={fullText}>
      <span key={`${fullText}-${swapKey}`} ref={containerRef} className="rubber-text__group">
        {lines.map((line, i) => {
          const text = typeof line === 'string' ? line : line.text;
          const style = typeof line === 'object' ? line.style : undefined;
          const lineClass = typeof line === 'object' && line.className ? line.className : '';
          return (
            <span
              key={`${i}-${text}`}
              className={`rubber-text__line ${lineClass}`}
              style={style}
              aria-hidden={!reducedMotion ? 'true' : undefined}
            >
              {text}
            </span>
          );
        })}
      </span>
    </Tag>
  );
}
