import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { gsap } from '../../lib/gsap';
import { PACK_FLAVORS } from '../../data/pack';
import { PLATFORMS } from '../../data/platforms';
import { aggregateFlavorList } from '../../lib/cartLogic';
import { useCart } from '../../context/CartContext';
import { useFlavor } from '../../context/FlavorContext';
import BubbleTag from '../BubbleTag/BubbleTag';
import FaviconCard from '../FaviconCard/FaviconCard';
import './OrderPopup.css';

function getFocusableElements(container) {
  if (!container) return [];
  return Array.from(
    container.querySelectorAll(
      'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )
  ).filter((el) => !el.hasAttribute('disabled') && el.offsetParent !== null);
}

function getTagTextColor(bgHex) {
  // High-contrast ink on bright yellow/lime, cream/white on saturated dark/orange/red
  if (bgHex === '#F8CB46' || bgHex === '#84C225') return '#0B0B0B';
  return '#FFF3D6';
}

async function copyPlainText(text) {
  try {
    if (navigator?.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
    return true;
  } catch {
    return false;
  }
}

export default function OrderPopup() {
  const { items, total, isOrderOpen, closeOrderPopup, orderReturnFocusRef } = useCart();
  const { isMobile, reducedMotion, triggerBottleBurst } = useFlavor();

  const [isRendered, setIsRendered] = useState(isOrderOpen);
  const [copiedLabel, setCopiedLabel] = useState(false);
  const [mobileDetailsOpen, setMobileDetailsOpen] = useState(false);
  const [failedIcons, setFailedIcons] = useState(() => new Set());
  const [fokusHovered, setFokusHovered] = useState(false);
  const [toastText, setToastText] = useState('');

  const backdropRef = useRef(null);
  const dialogRef = useRef(null);
  const closeBtnRef = useRef(null);
  const cardRefs = useRef([]);
  const iconRefs = useRef([]);
  const copyTimerRef = useRef(null);
  const openTabTimerRef = useRef(null);
  const toastTimerRef = useRef(null);
  const swipeStartYRef = useRef(null);
  const swipeDeltaYRef = useRef(0);
  const wasOpenRef = useRef(false);
  const isMobileRef = useRef(isMobile);
  isMobileRef.current = isMobile;

  const enabledPlatforms = useMemo(
    () => PLATFORMS.filter((p) => p.enabled),
    []
  );
  const normalPlatforms = useMemo(
    () => enabledPlatforms.filter((p) => !p.featured),
    [enabledPlatforms]
  );
  const featuredPlatform = useMemo(
    () => enabledPlatforms.find((p) => p.featured) || null,
    [enabledPlatforms]
  );

  const packSummary = useMemo(
    () => aggregateFlavorList(items, PACK_FLAVORS),
    [items]
  );

  useEffect(() => {
    if (isOrderOpen) {
      setIsRendered(true);
      setMobileDetailsOpen(false);
      setToastText('');
      setCopiedLabel(false);
    }
  }, [isOrderOpen]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      if (openTabTimerRef.current) clearTimeout(openTabTimerRef.current);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  useLayoutEffect(() => {
    if (!isRendered) return undefined;
    const backdrop = backdropRef.current;
    const dialog = dialogRef.current;
    if (!backdrop || !dialog) return undefined;

    const cards = cardRefs.current.filter(Boolean);
    const mobileView = isMobileRef.current;

    if (isOrderOpen) {
      gsap.killTweensOf([backdrop, dialog, ...cards]);
      if (reducedMotion) {
        gsap.set(dialog, { clearProps: 'transform' });
        gsap.fromTo(
          [backdrop, dialog],
          { opacity: 0 },
          { opacity: 1, duration: 0.2, ease: 'power1.out' }
        );
        gsap.set(cards, { opacity: 1, y: 0 });
      } else {
        gsap.fromTo(
          backdrop,
          { opacity: 0 },
          { opacity: 1, duration: 0.28, ease: 'power2.out' }
        );

        if (mobileView) {
          gsap.fromTo(
            dialog,
            { y: '100%', opacity: 1 },
            {
              y: '0%',
              opacity: 1,
              duration: 0.45,
              ease: 'power4.out',
              clearProps: 'transform',
            }
          );
        } else {
          gsap.fromTo(
            dialog,
            { y: 26, scale: 0.95, opacity: 0 },
            {
              y: 0,
              scale: 1,
              opacity: 1,
              duration: 0.38,
              ease: 'back.out(1.4)',
              clearProps: 'transform',
            }
          );
        }

        if (cards.length > 0) {
          gsap.fromTo(
            cards,
            { y: 18, opacity: 0 },
            {
              y: 0,
              opacity: 1,
              duration: 0.34,
              stagger: 0.05,
              delay: 0.1,
              ease: 'power2.out',
              clearProps: 'opacity,transform',
            }
          );
        }
      }
    } else {
      gsap.killTweensOf([backdrop, dialog]);
      if (reducedMotion) {
        gsap.to([backdrop, dialog], {
          opacity: 0,
          duration: 0.2,
          ease: 'power1.out',
          onComplete: () => setIsRendered(false),
        });
      } else if (mobileView) {
        gsap.to(backdrop, { opacity: 0, duration: 0.24, ease: 'power2.in' });
        gsap.to(dialog, {
          y: '100%',
          duration: 0.3,
          ease: 'power3.in',
          onComplete: () => setIsRendered(false),
        });
      } else {
        gsap.to([backdrop, dialog], {
          opacity: 0,
          duration: 0.22,
          ease: 'power2.in',
          onComplete: () => setIsRendered(false),
        });
      }
    }

    return undefined;
  }, [isOrderOpen, isRendered, reducedMotion]);

  // Focus open & return focus to "Order" button on close
  useEffect(() => {
    if (isOrderOpen && !wasOpenRef.current) {
      wasOpenRef.current = true;
      requestAnimationFrame(() => {
        closeBtnRef.current?.focus();
      });
    } else if (!isOrderOpen && wasOpenRef.current) {
      wasOpenRef.current = false;
      orderReturnFocusRef.current?.focus();
    }
  }, [isOrderOpen, orderReturnFocusRef]);

  // Esc & focus trap
  useEffect(() => {
    if (!isOrderOpen) return undefined;

    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeOrderPopup();
        return;
      }

      if (e.key === 'Tab' && dialogRef.current) {
        const focusable = getFocusableElements(dialogRef.current);
        if (focusable.length === 0) {
          e.preventDefault();
          return;
        }
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        } else if (!dialogRef.current.contains(document.activeElement)) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [closeOrderPopup, isOrderOpen]);

  // Block wheel and touchmove on backdrop so page behind stays pinned cleanly
  useEffect(() => {
    if (!isRendered) return undefined;
    const backdrop = backdropRef.current;
    if (!backdrop) return undefined;

    const blockScroll = (e) => e.preventDefault();
    backdrop.addEventListener('wheel', blockScroll, { passive: false });
    backdrop.addEventListener('touchmove', blockScroll, { passive: false });
    return () => {
      backdrop.removeEventListener('wheel', blockScroll);
      backdrop.removeEventListener('touchmove', blockScroll);
    };
  }, [isRendered]);

  const handleCopyList = useCallback(async () => {
    const text = packSummary.plainText || 'Fokus 6-pack';
    await copyPlainText(text);
    setCopiedLabel(true);
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => setCopiedLabel(false), 1500);
  }, [packSummary.plainText]);

  const handleCardHover = (platform, idx, cardEl) => {
    if (isMobile || reducedMotion || !cardEl) return;
    const rect = cardEl.getBoundingClientRect();
    triggerBottleBurst(
      rect.left + rect.width / 2,
      rect.top + rect.height / 2,
      platform.color,
      10
    );

    if (platform.featured) {
      setFokusHovered(true);
      return;
    }

    const iconEl = iconRefs.current[idx];
    if (iconEl) {
      gsap.killTweensOf(iconEl);
      gsap
        .timeline()
        .to(iconEl, { rotation: -6, duration: 0.09, ease: 'power1.out' })
        .to(iconEl, { rotation: 6, duration: 0.12, ease: 'power1.inOut' })
        .to(iconEl, { rotation: 0, duration: 0.14, ease: 'power2.out' });
    }
  };

  const handleCardClick = async (platform) => {
    const text = packSummary.plainText || 'Fokus 6-pack';
    await copyPlainText(text);
    setToastText(`Pack list copied. Opening ${platform.name}...`);

    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToastText('');
    }, 2600);

    if (openTabTimerRef.current) clearTimeout(openTabTimerRef.current);
    openTabTimerRef.current = setTimeout(() => {
      window.open(platform.url, '_blank', 'noopener');
    }, 600);
  };

  // Mobile sheet swipe-down gesture
  const onHandleTouchStart = (e) => {
    if (!isMobile || !e.touches?.[0]) return;
    swipeStartYRef.current = e.touches[0].clientY;
    swipeDeltaYRef.current = 0;
  };

  const onHandleTouchMove = (e) => {
    if (!isMobile || swipeStartYRef.current === null || !e.touches?.[0]) return;
    const dy = Math.max(0, e.touches[0].clientY - swipeStartYRef.current);
    swipeDeltaYRef.current = dy;
    if (dialogRef.current) {
      gsap.set(dialogRef.current, { y: dy });
    }
  };

  const onHandleTouchEnd = () => {
    if (!isMobile || swipeStartYRef.current === null) return;
    const dy = swipeDeltaYRef.current;
    swipeStartYRef.current = null;
    swipeDeltaYRef.current = 0;
    if (dy > 72) {
      closeOrderPopup();
    } else if (dialogRef.current) {
      gsap.to(dialogRef.current, { y: 0, duration: 0.25, ease: 'power2.out' });
    }
  };

  if (!isRendered) return null;

  return (
    <div className="order-popup-root" aria-hidden={!isOrderOpen}>
      <div
        ref={backdropRef}
        className="order-popup__backdrop"
        onClick={closeOrderPopup}
        data-testid="order-popup-backdrop"
      />

      <div className="order-popup__stage">
        <div
          ref={dialogRef}
          className="order-popup__dialog"
          role="dialog"
          aria-modal="true"
          aria-labelledby="order-popup-heading"
          data-testid="order-popup"
        >
          {/* Mobile drag handle */}
          <div
            className="order-popup__sheet-handle"
            onTouchStart={onHandleTouchStart}
            onTouchMove={onHandleTouchMove}
            onTouchEnd={onHandleTouchEnd}
            aria-hidden="true"
          >
            <span className="order-popup__sheet-pill" />
          </div>

          <BubbleTag
            ref={closeBtnRef}
            as="button"
            type="button"
            variant="ink"
            rotate={2}
            className="order-popup__close"
            aria-label="Close order popup"
            onClick={closeOrderPopup}
          >
            ×
          </BubbleTag>

          <div className="order-popup__columns">
            {/* Left column (Desktop 36% receipt / Mobile collapsible single-line bar) */}
            <div className="order-popup__left">
              <div className="order-popup__mobile-summary">
                <span className="order-popup__mobile-summary-text">
                  {packSummary.totalBottles} bottles · ₹{total}
                </span>
                <button
                  type="button"
                  className="order-popup__details-toggle"
                  aria-expanded={mobileDetailsOpen}
                  onClick={() => setMobileDetailsOpen((v) => !v)}
                >
                  {mobileDetailsOpen ? 'hide details' : 'details'}
                </button>
              </div>

              <div
                className={`order-popup__receipt ${
                  mobileDetailsOpen ? 'is-mobile-expanded' : ''
                }`}
              >
                <h3 className="order-popup__receipt-title">Your pack</h3>

                <ul className="order-popup__receipt-list" data-testid="order-receipt-list">
                  {packSummary.lines.map((line) => (
                    <li key={line.id} className="order-popup__receipt-line">
                      <span>{line.qty} x {line.name}</span>
                    </li>
                  ))}
                </ul>

                <div className="order-popup__receipt-divider" aria-hidden="true" />

                <div className="order-popup__receipt-total-row">
                  <span className="order-popup__receipt-total-label">Total</span>
                  <span className="order-popup__receipt-total-val">₹{total}</span>
                </div>

                <BubbleTag
                  as="button"
                  type="button"
                  variant="ink"
                  rotate={-1.5}
                  className="order-popup__copy-btn"
                  onClick={handleCopyList}
                >
                  {copiedLabel ? 'Copied' : 'Copy my pack list'}
                </BubbleTag>
              </div>
            </div>

            {/* Right column (64% platforms) */}
            <div className="order-popup__right">
              <h2 id="order-popup-heading" className="order-popup__heading">
                Kahan se mangwana hai?
              </h2>
              <p className="order-popup__sub">
                Pick a platform. It opens in a new tab.
              </p>

              <div className="order-popup__grid">
                {normalPlatforms.map((platform, idx) => {
                  const hasFailed = failedIcons.has(platform.id);
                  const tagTextColor = getTagTextColor(platform.color);

                  return (
                    <button
                      key={platform.id}
                      ref={(el) => {
                        cardRefs.current[idx] = el;
                      }}
                      type="button"
                      className="platform-card"
                      style={{ '--platform-color': platform.color }}
                      data-testid={`platform-card-${platform.id}`}
                      onMouseEnter={(e) => handleCardHover(platform, idx, e.currentTarget)}
                      onClick={() => handleCardClick(platform)}
                    >
                      <div
                        ref={(el) => {
                          iconRefs.current[idx] = el;
                        }}
                        className="platform-card__icon-wrap"
                      >
                        {hasFailed ? (
                          <span
                            className="platform-card__fallback"
                            style={{
                              backgroundColor: platform.color,
                              color: tagTextColor,
                            }}
                            data-testid={`platform-fallback-${platform.id}`}
                            aria-hidden="true"
                          >
                            {platform.name.charAt(0).toUpperCase()}
                          </span>
                        ) : (
                          <img
                            src={platform.icon}
                            alt={`${platform.name} logo`}
                            className="platform-card__icon"
                            onError={() => {
                              setFailedIcons((prev) => {
                                const next = new Set(prev);
                                next.add(platform.id);
                                return next;
                              });
                            }}
                          />
                        )}
                      </div>

                      <span className="platform-card__name">{platform.name}</span>

                      <BubbleTag
                        variant="ink"
                        bg={platform.color}
                        color={tagTextColor}
                        rotate={idx % 2 === 0 ? -1.5 : 1.5}
                        className="platform-card__tag"
                      >
                        {platform.tag}
                      </BubbleTag>
                    </button>
                  );
                })}
              </div>

              {featuredPlatform && (
                <button
                  ref={(el) => {
                    cardRefs.current[normalPlatforms.length] = el;
                  }}
                  type="button"
                  className="platform-card platform-card--featured"
                  data-testid="platform-card-fokus-shop"
                  onMouseEnter={(e) =>
                    handleCardHover(featuredPlatform, normalPlatforms.length, e.currentTarget)
                  }
                  onMouseLeave={() => setFokusHovered(false)}
                  onClick={() => handleCardClick(featuredPlatform)}
                >
                  <FaviconCard
                    active={isOrderOpen}
                    boost={fokusHovered}
                    className="platform-card__favicon"
                  />

                  <div className="platform-card__featured-copy">
                    <span className="platform-card__featured-title">
                      {featuredPlatform.name}
                    </span>
                    <span className="platform-card__featured-sub">
                      Direct from the brand
                    </span>
                    <BubbleTag
                      variant="ink"
                      rotate={-1.5}
                      className="platform-card__featured-tag"
                    >
                      {featuredPlatform.tag}
                    </BubbleTag>
                  </div>
                </button>
              )}
            </div>
          </div>

          {toastText && (
            <div className="order-popup__toast" role="status" data-testid="order-toast">
              {toastText}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
