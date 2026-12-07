import { useCallback, useMemo, useRef } from 'react';
import { gsap } from '../../lib/gsap';
import { logAssetError } from '../../data/flavors';
import {
  FOOTER_COLOR_CYCLE,
  FOOTER_COPY,
  FOOTER_DESKTOP_PILE,
  FOOTER_LINK_GROUPS,
  FOOTER_META,
  FOOTER_MOBILE_PILE,
} from '../../data/footer';
import { useFlavor } from '../../context/FlavorContext';
import { useFruitPile } from '../../hooks/useFruitPile';
import RubberText from '../../components/RubberText/RubberText';
import BubbleTag from '../../components/BubbleTag/BubbleTag';
import './Footer.css';

function RubberFooterLink({
  item,
  nextCycleColor,
  onNavigate,
  reducedMotion,
}) {
  const charRefs = useRef([]);
  const linkRef = useRef(null);

  const handleEnter = () => {
    const color = nextCycleColor();
    const el = linkRef.current;
    if (el) {
      if (reducedMotion) {
        el.style.color = color;
      } else {
        gsap.to(el, { color, duration: 0.2, ease: 'power2.out', overwrite: 'auto' });
      }
    }

    if (!reducedMotion) {
      const chars = charRefs.current.filter(Boolean);
      if (chars.length > 0) {
        gsap.killTweensOf(chars);
        gsap.fromTo(
          chars,
          { y: 0, scaleY: 1, scaleX: 1 },
          {
            keyframes: [
              { y: -6, scaleY: 1.15, scaleX: 0.92, duration: 0.14, ease: 'power2.out' },
              { y: 0, scaleY: 1, scaleX: 1, duration: 0.42, ease: 'elastic.out(1, 0.45)' },
            ],
            stagger: 0.018,
            overwrite: 'auto',
          }
        );
      }
    }
  };

  const handleLeave = () => {
    const el = linkRef.current;
    if (!el) return;
    if (reducedMotion) {
      el.style.color = '';
    } else {
      gsap.to(el, { color: '#FFF3D6', duration: 0.3, ease: 'power2.out', overwrite: 'auto' });
    }
  };

  const wordTokens = useMemo(() => {
    const tokens = [];
    let offset = 0;
    const parts = item.label.split(' ');
    parts.forEach((word, wIdx) => {
      const letters = Array.from(word).map((ch) => {
        const idx = offset;
        offset += 1;
        return { ch, idx };
      });
      tokens.push({ wordIdx: wIdx, letters });
      if (wIdx < parts.length - 1) {
        offset += 1;
      }
    });
    return tokens;
  }, [item.label]);

  const content = (
    <>
      <span className="footer-link__sr">{item.label}</span>
      <span className="footer-link__visual" aria-hidden="true">
        {wordTokens.map((token, tIdx) => (
          <span key={`${item.id}-w-${token.wordIdx}`} className="footer-link__word">
            {token.letters.map(({ ch, idx }) => (
              <span
                key={`${item.id}-ch-${idx}`}
                ref={(node) => {
                  charRefs.current[idx] = node;
                }}
                className="footer-link__char"
              >
                {ch}
              </span>
            ))}
            {tIdx < wordTokens.length - 1 ? <span className="footer-link__space">&nbsp;</span> : null}
          </span>
        ))}
      </span>
    </>
  );

  if (item.href) {
    return (
      <a
        ref={linkRef}
        href={item.href}
        target={item.external ? '_blank' : undefined}
        rel={item.external ? 'noopener noreferrer' : undefined}
        className="footer-link"
        onMouseEnter={handleEnter}
        onMouseLeave={handleLeave}
        onClick={(e) => {
          if (item.href === '#') e.preventDefault();
        }}
      >
        {content}
      </a>
    );
  }

  return (
    <button
      ref={linkRef}
      type="button"
      className="footer-link footer-link--btn"
      onMouseEnter={handleEnter}
      onMouseLeave={handleLeave}
      onClick={(e) => onNavigate(item, e)}
    >
      {content}
    </button>
  );
}

const WORDMARK_LETTERS = ['F', 'O', 'K', 'U', 'S'];

export default function Footer() {
  const {
    requestFlavorSwap,
    triggerBottleBurst,
    isMobile,
    reducedMotion,
  } = useFlavor();

  const footerRef = useRef(null);
  const interactiveRef = useRef(null);
  const wordmarkLetterRefs = useRef([]);
  const hoveredWordIdxRef = useRef(-1);
  const leaveTimersRef = useRef([]);
  const cycleIndexRef = useRef(0);

  const nextCycleColor = useCallback(() => {
    const color = FOOTER_COLOR_CYCLE[cycleIndexRef.current % FOOTER_COLOR_CYCLE.length];
    cycleIndexRef.current += 1;
    return color;
  }, []);

  const pileSource = isMobile ? FOOTER_MOBILE_PILE : FOOTER_DESKTOP_PILE;

  const handlePopBurst = useCallback(
    (x, y, dropColor) => {
      triggerBottleBurst(x, y, dropColor, isMobile ? 9 : 15, 0);
    },
    [isMobile, triggerBottleBurst]
  );

  const { renderedPieces, setPieceRef } = useFruitPile({
    footerRef,
    interactiveRef,
    pieces: pileSource,
    isMobile,
    reducedMotion,
    onPopBurst: handlePopBurst,
  });

  const handleLinkNavigate = useCallback(
    (item, e) => {
      if (item.action === 'scrollTop') {
        if (reducedMotion) {
          window.scrollTo(0, 0);
        } else {
          gsap.killTweensOf(window);
          gsap.to(window, {
            duration: 1.4,
            scrollTo: { y: 0, autoKill: false },
            ease: 'power3.inOut',
          });
        }
        return;
      }

      if (item.flavorId) {
        const rect = e.currentTarget.getBoundingClientRect();
        requestFlavorSwap(item.flavorId, {
          x: rect.left + rect.width / 2,
          y: rect.top + rect.height / 2,
        });
      }

      if (item.target) {
        const targetEl = document.querySelector(item.target);
        if (!targetEl) return;
        const root = targetEl.closest('.pin-spacer') || targetEl;
        const targetY =
          item.target === '#flavors' ? root.offsetTop + (isMobile ? 60 : 120) : root;

        if (reducedMotion) {
          if (typeof targetY === 'number') window.scrollTo(0, targetY);
          else targetEl.scrollIntoView();
        } else {
          gsap.killTweensOf(window);
          gsap.to(window, {
            duration: 1.15,
            scrollTo: { y: targetY, autoKill: false },
            ease: 'power3.inOut',
          });
        }
      }
    },
    [isMobile, reducedMotion, requestFlavorSwap]
  );

  const activateWordmarkLetter = useCallback(
    (idx) => {
      const el = wordmarkLetterRefs.current[idx];
      if (!el) return;
      if (leaveTimersRef.current[idx]) {
        clearTimeout(leaveTimersRef.current[idx]);
        leaveTimersRef.current[idx] = null;
      }

      const color = nextCycleColor();
      if (reducedMotion) {
        el.style.color = color;
        return;
      }

      gsap.to(el, {
        scale: 1.06,
        color,
        duration: 0.62,
        ease: 'elastic.out(1, 0.45)',
        overwrite: 'auto',
      });
    },
    [nextCycleColor, reducedMotion]
  );

  const deactivateWordmarkLetter = useCallback(
    (idx) => {
      const el = wordmarkLetterRefs.current[idx];
      if (!el) return;
      if (leaveTimersRef.current[idx]) {
        clearTimeout(leaveTimersRef.current[idx]);
      }

      leaveTimersRef.current[idx] = setTimeout(() => {
        if (reducedMotion) {
          el.style.color = '';
          return;
        }
        gsap.to(el, {
          scale: 1,
          color: '#FFF3D6',
          duration: 0.42,
          ease: 'power2.out',
          overwrite: 'auto',
        });
      }, 600);
    },
    [reducedMotion]
  );

  // Coordinate-based letter hover tracking so transparent physics layer never blocks wordmark hover
  const handleFooterPointerMove = useCallback(
    (e) => {
      if (isMobile || e.pointerType === 'touch') return;
      const letters = wordmarkLetterRefs.current;
      let hitIdx = -1;
      for (let i = 0; i < letters.length; i += 1) {
        const el = letters[i];
        if (!el) continue;
        const r = el.getBoundingClientRect();
        if (
          e.clientX >= r.left &&
          e.clientX <= r.right &&
          e.clientY >= r.top &&
          e.clientY <= r.bottom
        ) {
          hitIdx = i;
          break;
        }
      }

      if (hitIdx !== hoveredWordIdxRef.current) {
        if (hoveredWordIdxRef.current >= 0) {
          deactivateWordmarkLetter(hoveredWordIdxRef.current);
        }
        hoveredWordIdxRef.current = hitIdx;
        if (hitIdx >= 0) {
          activateWordmarkLetter(hitIdx);
        }
      }
    },
    [activateWordmarkLetter, deactivateWordmarkLetter, isMobile]
  );

  const handleFooterPointerLeave = useCallback(() => {
    if (hoveredWordIdxRef.current >= 0) {
      deactivateWordmarkLetter(hoveredWordIdxRef.current);
      hoveredWordIdxRef.current = -1;
    }
  }, [deactivateWordmarkLetter]);

  const statementLines = useMemo(() => [FOOTER_COPY.statement], []);

  return (
    <footer
      id="footer"
      ref={footerRef}
      className="footer"
      aria-label="Footer"
      onPointerMove={handleFooterPointerMove}
      onPointerLeave={handleFooterPointerLeave}
    >
      {/* Layer 1: Giant cut-off FOKUS wordmark at bottom */}
      <div className="footer__wordmark-wrap" aria-hidden="true">
        <div className="footer__wordmark" data-testid="footer-wordmark">
          {WORDMARK_LETTERS.map((letter, idx) => (
            <span
              key={`footer-wm-${idx}`}
              ref={(el) => {
                wordmarkLetterRefs.current[idx] = el;
              }}
              className="footer__wordmark-letter"
            >
              {letter}
            </span>
          ))}
        </div>
      </div>

      {/* Layer 2: Fruit pile (above wordmark z:4, below info links z:20) */}
      <div className="footer__pile" data-testid="footer-pile" aria-hidden="true">
        {renderedPieces.map((piece) => {
          const uid = piece.uid || piece.id;
          const style = reducedMotion
            ? {
                width: `${piece.size}px`,
                height: `${piece.size}px`,
                left: `${piece.staticXPct}%`,
                bottom: `${piece.staticBottomPx}px`,
                transform: `translateX(-50%) rotate(${piece.staticRotate}deg)`,
              }
            : {
                width: `${piece.size}px`,
                height: `${piece.size}px`,
                transform: `translate3d(-9999px, -9999px, 0)`,
              };

          return (
            <img
              key={`${isMobile ? 'm' : 'd'}-${uid}`}
              ref={setPieceRef(uid)}
              src={piece.asset.src}
              width={piece.asset.width}
              height={piece.asset.height}
              alt=""
              draggable={false}
              onError={() => logAssetError(piece.asset.src)}
              data-testid="footer-pile-piece"
              data-piece-key={piece.key}
              className={`footer-pile__piece ${piece.isLit ? 'lit' : ''}`}
              style={style}
            />
          );
        })}
      </div>

      {/* Transparent interactive layer for Matter.MouseConstraint & click/tap popping */}
      {!reducedMotion && (
        <div
          ref={interactiveRef}
          className="footer__interactive-layer"
          data-testid="footer-pile-interactive"
          aria-hidden="true"
        />
      )}

      {/* Layer 3: Info (top ~55%, inside shared container) */}
      <div className="container footer__info">
        <div className="footer__top-row">
          <div className="footer__brand-col">
            <RubberText
              as="h2"
              lines={statementLines}
              className="footer__statement"
              mode="scroll"
            />
            <p className="footer__tagline">{FOOTER_COPY.tagline}</p>
          </div>

          <nav className="footer__groups" aria-label="Footer navigation">
            {FOOTER_LINK_GROUPS.map((group) => (
              <div key={group.id} className="footer__group">
                <h3 className="footer__group-title">{group.title}</h3>
                <ul className="footer__link-list">
                  {group.links.map((item) => (
                    <li key={item.id} className="footer__link-item">
                      {item.isBubbleTag ? (
                        <BubbleTag
                          as="button"
                          type="button"
                          bg="#FFF3D6"
                          color="#0B0B0B"
                          rotate={-2}
                          className="footer__wapas-tag"
                          onClick={(e) => handleLinkNavigate(item, e)}
                        >
                          {item.label}
                        </BubbleTag>
                      ) : (
                        <RubberFooterLink
                          item={item}
                          nextCycleColor={nextCycleColor}
                          onNavigate={handleLinkNavigate}
                          reducedMotion={reducedMotion}
                        />
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>

        <div className="footer__meta-row">
          <span>{FOOTER_META.copyright}</span>
          <span>{FOOTER_META.credit}</span>
        </div>
      </div>
    </footer>
  );
}
