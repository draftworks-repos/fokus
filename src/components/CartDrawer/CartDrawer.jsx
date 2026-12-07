import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { gsap } from '../../lib/gsap';
import { PACK_FLAVORS, PACK_FLAVORS_BY_ID } from '../../data/pack';
import {
  CART_FLAVOR_IDS,
  computeSinglePackPrice,
  formatPackBreakdown,
} from '../../lib/cartLogic';
import { useCart } from '../../context/CartContext';
import { useFlavor } from '../../context/FlavorContext';
import BubbleTag from '../BubbleTag/BubbleTag';
import './CartDrawer.css';

const PRICE_BY_ID = PACK_FLAVORS.reduce((acc, f) => {
  acc[f.id] = f.price;
  return acc;
}, {});

function getFocusableElements(container) {
  if (!container) return [];
  return Array.from(
    container.querySelectorAll(
      'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )
  ).filter((el) => !el.hasAttribute('disabled') && el.offsetParent !== null);
}

export default function CartDrawer() {
  const {
    items,
    itemCount,
    total,
    isDrawerOpen,
    isOrderOpen,
    closeDrawer,
    setQty,
    removeItem,
    openOrderPopup,
    cartTagElRef,
  } = useCart();
  const { reducedMotion } = useFlavor();

  const [isRendered, setIsRendered] = useState(isDrawerOpen);
  const [removingIds, setRemovingIds] = useState(() => new Set());

  const backdropRef = useRef(null);
  const panelRef = useRef(null);
  const closeBtnRef = useRef(null);
  const orderBtnRef = useRef(null);
  const grainRef = useRef(null);
  const rowRefs = useRef({});
  const seenIdsRef = useRef(new Set(items.map((i) => i.id)));
  const wasOpenRef = useRef(false);
  const removeTimersRef = useRef([]);

  // Sync mount/unmount with GSAP slide/fade animation
  useEffect(() => {
    if (isDrawerOpen) {
      setIsRendered(true);
    }
  }, [isDrawerOpen]);

  useEffect(() => {
    const timers = removeTimersRef.current;
    return () => {
      timers.forEach((id) => clearTimeout(id));
    };
  }, []);

  // Generate subtle cream grain texture inside drawer when mounted
  useEffect(() => {
    if (!isRendered) return;
    const el = grainRef.current;
    if (!el || el.style.backgroundImage) return;
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const img = ctx.createImageData(128, 128);
    const data = img.data;
    for (let i = 0; i < data.length; i += 4) {
      const v = Math.random() > 0.5 ? 255 : 0;
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
      data[i + 3] = Math.floor(Math.random() * 255);
    }
    ctx.putImageData(img, 0, 0);
    el.style.backgroundImage = `url(${c.toDataURL('image/png')})`;
  }, [isRendered]);

  useLayoutEffect(() => {
    if (!isRendered) return undefined;
    const backdrop = backdropRef.current;
    const panel = panelRef.current;
    if (!backdrop || !panel) return undefined;

    if (isDrawerOpen) {
      gsap.killTweensOf([backdrop, panel]);
      if (reducedMotion) {
        gsap.set(panel, { x: '0%' });
        gsap.fromTo(
          [backdrop, panel],
          { opacity: 0 },
          { opacity: 1, duration: 0.2, ease: 'power1.out' }
        );
      } else {
        gsap.fromTo(
          backdrop,
          { opacity: 0 },
          { opacity: 1, duration: 0.3, ease: 'power2.out' }
        );
        gsap.fromTo(
          panel,
          { x: '100%', opacity: 1 },
          { x: '0%', opacity: 1, duration: 0.5, ease: 'power4.out' }
        );
      }
    } else {
      gsap.killTweensOf([backdrop, panel]);
      if (reducedMotion) {
        gsap.to([backdrop, panel], {
          opacity: 0,
          duration: 0.2,
          ease: 'power1.out',
          onComplete: () => setIsRendered(false),
        });
      } else {
        gsap.to(backdrop, { opacity: 0, duration: 0.28, ease: 'power2.in' });
        gsap.to(panel, {
          x: '100%',
          duration: 0.34,
          ease: 'power3.in',
          onComplete: () => setIsRendered(false),
        });
      }
    }

    return undefined;
  }, [isDrawerOpen, isRendered, reducedMotion]);

  // Animate newly added rows dropping in from above with a squash on landing
  useLayoutEffect(() => {
    if (!isRendered || !isDrawerOpen) {
      seenIdsRef.current = new Set(items.map((i) => i.id));
      return;
    }

    const prevSeen = seenIdsRef.current;
    const newlyAdded = items.filter((item) => !prevSeen.has(item.id));
    seenIdsRef.current = new Set(items.map((i) => i.id));

    if (reducedMotion || newlyAdded.length === 0) return;

    newlyAdded.forEach((item) => {
      const row = rowRefs.current[item.id];
      if (!row) return;
      gsap.fromTo(
        row,
        { y: -30, opacity: 0, scaleY: 1, scaleX: 1 },
        {
          y: 0,
          opacity: 1,
          duration: 0.26,
          ease: 'power2.in',
          onComplete: () => {
            gsap.fromTo(
              row,
              { scaleY: 0.9, scaleX: 1.07, transformOrigin: '50% 100%' },
              {
                scaleY: 1,
                scaleX: 1,
                duration: 0.42,
                ease: 'elastic.out(1, 0.5)',
                clearProps: 'transform',
              }
            );
          },
        }
      );
    });
  }, [isDrawerOpen, isRendered, items, reducedMotion]);

  // Focus management: focus inside on open, return focus to Navbar Cart tag on close
  useEffect(() => {
    if (isDrawerOpen && !wasOpenRef.current) {
      wasOpenRef.current = true;
      requestAnimationFrame(() => {
        closeBtnRef.current?.focus();
      });
    } else if (!isDrawerOpen && wasOpenRef.current) {
      wasOpenRef.current = false;
      if (!isOrderOpen) {
        cartTagElRef.current?.focus();
      }
    }
  }, [cartTagElRef, isDrawerOpen, isOrderOpen]);

  // Esc close & focus trap while open (yields to OrderPopup when popup is open)
  useEffect(() => {
    if (!isDrawerOpen || isOrderOpen) return undefined;

    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeDrawer();
        return;
      }

      if (e.key === 'Tab' && panelRef.current) {
        const focusable = getFocusableElements(panelRef.current);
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
        } else if (!panelRef.current.contains(document.activeElement)) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [closeDrawer, isDrawerOpen, isOrderOpen]);

  // Block wheel and touchmove on backdrop so page behind never scrolls (without overflow:hidden on body/html)
  useEffect(() => {
    if (!isRendered) return undefined;
    const backdrop = backdropRef.current;
    if (!backdrop) return undefined;

    const blockScroll = (e) => {
      e.preventDefault();
    };

    backdrop.addEventListener('wheel', blockScroll, { passive: false });
    backdrop.addEventListener('touchmove', blockScroll, { passive: false });
    return () => {
      backdrop.removeEventListener('wheel', blockScroll);
      backdrop.removeEventListener('touchmove', blockScroll);
    };
  }, [isRendered]);

  const handleAnimatedRemove = useCallback(
    (id) => {
      if (removingIds.has(id)) return;
      const row = rowRefs.current[id];
      if (reducedMotion || !row) {
        removeItem(id);
        return;
      }

      setRemovingIds((prev) => {
        const next = new Set(prev);
        next.add(id);
        return next;
      });

      const currentHeight = row.offsetHeight;
      gsap.set(row, { height: currentHeight, overflow: 'hidden' });
      gsap
        .timeline({
          onComplete: () => {
            removeItem(id);
            setRemovingIds((prev) => {
              const next = new Set(prev);
              next.delete(id);
              return next;
            });
          },
        })
        .to(row, { x: 64, opacity: 0, duration: 0.2, ease: 'power2.in' })
        .to(
          row,
          {
            height: 0,
            paddingTop: 0,
            paddingBottom: 0,
            marginBottom: 0,
            borderWidth: 0,
            duration: 0.15,
            ease: 'power2.out',
          },
          '-=0.05'
        );
    },
    [reducedMotion, removeItem, removingIds]
  );

  const handleDecrement = (item) => {
    if (item.qty <= 1) {
      handleAnimatedRemove(item.id);
    } else {
      setQty(item.id, item.qty - 1);
    }
  };

  const handleBuildPackJump = () => {
    closeDrawer();
    const target = document.getElementById('build-pack');
    if (!target) return;
    if (reducedMotion) {
      target.scrollIntoView();
    } else {
      gsap.to(window, {
        duration: 0.9,
        scrollTo: { y: target, autoKill: true },
        ease: 'power3.inOut',
      });
    }
  };

  if (!isRendered) return null;

  return (
    <div className="cart-drawer-root" aria-hidden={!isDrawerOpen}>
      <div
        ref={backdropRef}
        className="cart-drawer__backdrop"
        onClick={closeDrawer}
        data-testid="cart-drawer-backdrop"
      />

      <aside
        id="cart-drawer"
        ref={panelRef}
        className="cart-drawer__panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="cart-drawer-heading"
        data-testid="cart-drawer"
      >
        <div ref={grainRef} className="cart-drawer__grain" aria-hidden="true" />

        <div className="cart-drawer__header">
          <div className="cart-drawer__title-group">
            <h2 id="cart-drawer-heading" className="cart-drawer__title">
              CART
            </h2>
            <span
              className="cart-drawer__badge"
              aria-label={`${itemCount} packs in cart`}
              data-testid="cart-drawer-badge"
            >
              {itemCount}
            </span>
          </div>

          <BubbleTag
            ref={closeBtnRef}
            as="button"
            type="button"
            variant="ink"
            rotate={2}
            className="cart-drawer__close"
            aria-label="Close cart"
            onClick={closeDrawer}
          >
            ×
          </BubbleTag>
        </div>

        <div className="cart-drawer__body">
          {items.length === 0 ? (
            <div className="cart-drawer__empty" data-testid="cart-empty-state">
              <div className="cart-drawer__empty-crate" aria-hidden="true">
                <span className="cart-drawer__empty-stripe" />
                <span className="cart-drawer__empty-stripe" />
                <span className="cart-drawer__empty-stripe" />
              </div>
              <p className="cart-drawer__empty-text">Crate khaali hai.</p>
              <BubbleTag
                as="button"
                type="button"
                variant="ink"
                rotate={-2}
                className="cart-drawer__empty-cta"
                onClick={handleBuildPackJump}
              >
                Build a pack
              </BubbleTag>
            </div>
          ) : (
            <ul className="cart-drawer__list" aria-label="Packs in cart">
              {items.map((item) => {
                const packPrice = computeSinglePackPrice(item.counts, PRICE_BY_ID);
                const linePrice = packPrice * item.qty;
                const breakdown = formatPackBreakdown(item.counts, PACK_FLAVORS);
                const presentFlavors = CART_FLAVOR_IDS.filter(
                  (fId) => (item.counts[fId] || 0) > 0
                );

                return (
                  <li
                    key={item.id}
                    ref={(el) => {
                      rowRefs.current[item.id] = el;
                    }}
                    className="cart-drawer__item"
                    data-testid={`cart-item-${item.id}`}
                  >
                    <div className="cart-drawer__cluster" aria-hidden="true">
                      {presentFlavors.map((fId) => {
                        const flavor = PACK_FLAVORS_BY_ID[fId];
                        if (!flavor) return null;
                        return (
                          <div key={fId} className="cart-drawer__cluster-bottle">
                            <img
                              src={flavor.bottle.src}
                              width={flavor.bottle.width}
                              height={flavor.bottle.height}
                              alt=""
                              className="cart-drawer__cluster-img lit--sm"
                            />
                            <span className="cart-drawer__cluster-qty">
                              x{item.counts[fId]}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    <div className="cart-drawer__item-info">
                      <div className="cart-drawer__item-top">
                        <div>
                          <h3 className="cart-drawer__item-title">Fokus 6-pack</h3>
                          <p className="cart-drawer__item-breakdown">{breakdown}</p>
                        </div>
                        <span className="cart-drawer__item-price">₹{linePrice}</span>
                      </div>

                      <div className="cart-drawer__item-actions">
                        <div className="cart-drawer__stepper">
                          <BubbleTag
                            as="button"
                            type="button"
                            variant="ink"
                            rotate={-2}
                            className="cart-drawer__step-btn"
                            aria-label="Decrease pack quantity"
                            onClick={() => handleDecrement(item)}
                          >
                            -
                          </BubbleTag>

                          <BubbleTag
                            variant="cream"
                            rotate={1}
                            className="cart-drawer__step-qty"
                            data-testid="cart-item-qty"
                          >
                            {item.qty}
                          </BubbleTag>

                          <BubbleTag
                            as="button"
                            type="button"
                            variant="ink"
                            rotate={2}
                            className="cart-drawer__step-btn"
                            aria-label="Increase pack quantity"
                            onClick={() => setQty(item.id, item.qty + 1)}
                          >
                            +
                          </BubbleTag>
                        </div>

                        <button
                          type="button"
                          className="cart-drawer__remove"
                          onClick={() => handleAnimatedRemove(item.id)}
                        >
                          remove
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="cart-drawer__footer">
          <div className="cart-drawer__subtotal-row">
            <span className="cart-drawer__subtotal-label">Subtotal</span>
            <span className="cart-drawer__subtotal-val" data-testid="cart-subtotal">
              ₹{total}
            </span>
          </div>
          <p className="cart-drawer__note">
            Prices are indicative. You'll complete your order on the platform you choose.
          </p>
          <BubbleTag
            ref={orderBtnRef}
            as="button"
            type="button"
            variant="ink"
            rotate={-1}
            disabled={items.length === 0}
            className={`cart-drawer__order-btn ${items.length === 0 ? 'is-disabled' : ''}`}
            onClick={() => openOrderPopup(orderBtnRef.current)}
          >
            Order
          </BubbleTag>
        </div>
      </aside>
    </div>
  );
}
