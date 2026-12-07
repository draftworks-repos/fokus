import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { gsap } from '../../lib/gsap';
import { FLAVORS_BY_ID, logAssetError } from '../../data/flavors';
import { PACK_CAPACITY, PACK_EDGE_SPECS, PACK_FLAVORS, PACK_FLAVORS_BY_ID } from '../../data/pack';
import {
  addFlavorToPack,
  buildSurpriseAdditions,
  buildTwoOfEachSlots,
  computePackStats,
  createEmptySlots,
  getActiveEdgeDecorations,
  removeFlavorFromPack,
} from '../../lib/packLogic';
import { useFlavor } from '../../context/FlavorContext';
import { useCart } from '../../context/CartContext';
import RubberText from '../../components/RubberText/RubberText';
import BubbleTag from '../../components/BubbleTag/BubbleTag';
import './BuildPack.css';

const PACK_FLAVOR_IDS = PACK_FLAVORS.map((f) => f.id);

export default function BuildPack() {
  const {
    activeFlavor,
    registerAnchor,
    unregisterAnchor,
    travelState,
    triggerBottleBurst,
    isMobile,
    reducedMotion,
  } = useFlavor();
  const { addPack, openDrawer, cartTagElRef } = useCart();

  const sectionRef = useRef(null);
  const crateWrapRef = useRef(null);
  const flightLayerRef = useRef(null);
  const thumbRefs = useRef({});
  const cellSlotRefs = useRef([]);
  const cellBottleWrapRefs = useRef([]);
  const addCtaRef = useRef(null);
  const decorElRefs = useRef({});
  const exitDecorElRefs = useRef({});

  const [slots, setSlots] = useState(() => createEmptySlots(PACK_CAPACITY));
  const slotsRef = useRef(slots);
  slotsRef.current = slots;

  const [flyingCells, setFlyingCells] = useState(() => new Set());
  const [exitingDecor, setExitingDecor] = useState([]);

  const prevDecorMapRef = useRef(new Map());
  const exitTimerRef = useRef(null);
  const flightTimersRef = useRef([]);

  const stats = useMemo(() => computePackStats(slots, PACK_FLAVORS), [slots]);
  const isFull = stats.totalCount >= PACK_CAPACITY;

  // Register crate cell 1 as 4th anchor in generic bottle travel list (drop style)
  useEffect(() => {
    const el = cellSlotRefs.current[0];
    if (!el) return;
    registerAnchor('crate-cell-1', el, 3, { travelStyle: 'drop' });
    return () => unregisterAnchor('crate-cell-1');
  }, [registerAnchor, unregisterAnchor]);

  useEffect(() => {
    const timers = flightTimersRef.current;
    return () => {
      if (exitTimerRef.current) clearTimeout(exitTimerRef.current);
      timers.forEach((t) => clearTimeout(t));
    };
  }, []);

  const shakeCrate = useCallback(() => {
    const crate = crateWrapRef.current;
    if (!crate || reducedMotion) return;
    gsap.killTweensOf(crate, 'x');
    gsap.fromTo(
      crate,
      { x: -6 },
      {
        x: 6,
        duration: 0.06,
        repeat: 3,
        yoyo: true,
        ease: 'power1.inOut',
        clearProps: 'x',
      }
    );
  }, [reducedMotion]);

  const triggerCellImpact = useCallback(
    (cellIndex, flavorMeta) => {
      if (reducedMotion) return;
      const wrapEl = cellBottleWrapRefs.current[cellIndex];
      const crateEl = crateWrapRef.current;
      const slotEl = cellSlotRefs.current[cellIndex];

      if (wrapEl) {
        gsap.fromTo(
          wrapEl,
          { scaleY: 0.88, scaleX: 1.1, transformOrigin: '50% 100%' },
          {
            scaleY: 1,
            scaleX: 1,
            duration: 0.5,
            ease: 'elastic.out(1, 0.48)',
            overwrite: 'auto',
          }
        );
      }

      if (crateEl) {
        gsap.killTweensOf(crateEl, 'y');
        gsap
          .timeline()
          .to(crateEl, { y: 5, duration: 0.08, ease: 'power2.out' })
          .to(crateEl, { y: 0, duration: 0.24, ease: 'power2.out' });
      }

      if (slotEl && flavorMeta) {
        const rect = slotEl.getBoundingClientRect();
        triggerBottleBurst(
          rect.left + rect.width / 2,
          rect.top + rect.height * 0.46,
          flavorMeta.dropColor || flavorMeta.colors?.drop,
          isMobile ? 10 : 18
        );
      }
    },
    [isMobile, reducedMotion, triggerBottleBurst]
  );

  // Listen for Section 3 -> Section 4 landing event on crate cell 1
  useEffect(() => {
    const onSlotLanding = (e) => {
      if (e.detail?.slot !== 'crate-cell-1') return;
      const landingFlavorId = e.detail.flavorId || activeFlavor.id;
      const currentSlots = slotsRef.current;

      // If cell 1 is empty at hand-off, fill it with active flavor; otherwise leave as is
      let visualFlavorId = currentSlots[0];
      if (currentSlots[0] === null) {
        visualFlavorId = landingFlavorId;
        const next = [...currentSlots];
        next[0] = landingFlavorId;
        slotsRef.current = next;
        setSlots(next);
      }

      const flavorMeta =
        PACK_FLAVORS_BY_ID[visualFlavorId] || FLAVORS_BY_ID[visualFlavorId] || activeFlavor;
      requestAnimationFrame(() => {
        triggerCellImpact(0, flavorMeta);
      });
    };

    window.addEventListener('fokus:slot-splash', onSlotLanding);
    return () => window.removeEventListener('fokus:slot-splash', onSlotLanding);
  }, [activeFlavor, triggerCellImpact]);

  const setCellFlying = useCallback((cellIdx, isFlying) => {
    setFlyingCells((prev) => {
      const next = new Set(prev);
      if (isFlying) next.add(cellIdx);
      else next.delete(cellIdx);
      return next;
    });
  }, []);

  const spawnDropFlight = useCallback(
    (flavorId, targetCellIdx, delaySec = 0) => {
      const flavor = PACK_FLAVORS_BY_ID[flavorId];
      const layer = flightLayerRef.current;
      const thumbEl = thumbRefs.current[flavorId];
      const slotEl = cellSlotRefs.current[targetCellIdx];

      if (!flavor || !layer || !thumbEl || !slotEl || reducedMotion) {
        return;
      }

      setCellFlying(targetCellIdx, true);

      const startTimer = setTimeout(() => {
        const fromRect = thumbEl.getBoundingClientRect();
        const toRect = slotEl.getBoundingClientRect();
        const isBackRow = targetCellIdx >= 3;
        const targetHeight = toRect.height * (isBackRow ? 0.92 : 1);
        const targetWidth = toRect.width * (isBackRow ? 0.92 : 1);

        const clone = document.createElement('img');
        clone.src = flavor.bottle.src;
        clone.alt = '';
        clone.className = 'build-pack__flight-img lit';
        layer.appendChild(clone);

        const liftPx = Math.round(window.innerHeight * 0.06);
        const startCenterX = fromRect.left + fromRect.width / 2;
        const startCenterY = fromRect.top + fromRect.height / 2;
        const endCenterX = toRect.left + toRect.width / 2;
        const endCenterY = toRect.top + toRect.height / 2;

        gsap.set(clone, {
          position: 'fixed',
          left: startCenterX - fromRect.width / 2,
          top: startCenterY - fromRect.height / 2,
          width: fromRect.width,
          height: fromRect.height,
          x: 0,
          y: 0,
          scale: 1,
        });

        const scaleToTarget = targetHeight / Math.max(1, fromRect.height);
        const dx = endCenterX - startCenterX;
        const dy = endCenterY - startCenterY;

        const tl = gsap.timeline({
          onComplete: () => {
            clone.remove();
            setCellFlying(targetCellIdx, false);
            requestAnimationFrame(() => {
              triggerCellImpact(targetCellIdx, flavor);
            });
          },
        });

        tl.to(clone, {
          y: -liftPx,
          duration: 0.15,
          ease: 'power2.out',
        }).to(clone, {
          x: dx,
          y: dy,
          scale: scaleToTarget,
          width: fromRect.width,
          height: fromRect.height,
          duration: 0.45,
          ease: 'power2.in',
        });

        void targetWidth;
      }, delaySec * 1000);

      flightTimersRef.current.push(startTimer);
    },
    [reducedMotion, setCellFlying, triggerCellImpact]
  );

  const spawnReturnFlight = useCallback(
    (flavorId, fromCellIdx) => {
      const flavor = PACK_FLAVORS_BY_ID[flavorId];
      const layer = flightLayerRef.current;
      const thumbEl = thumbRefs.current[flavorId];
      const slotEl = cellSlotRefs.current[fromCellIdx];

      if (!flavor || !layer || !thumbEl || !slotEl || reducedMotion) {
        return;
      }

      const fromRect = slotEl.getBoundingClientRect();
      const toRect = thumbEl.getBoundingClientRect();
      const isBackRow = fromCellIdx >= 3;
      const startW = fromRect.width * (isBackRow ? 0.92 : 1);
      const startH = fromRect.height * (isBackRow ? 0.92 : 1);

      const clone = document.createElement('img');
      clone.src = flavor.bottle.src;
      clone.alt = '';
      clone.className = 'build-pack__flight-img lit';
      layer.appendChild(clone);

      const startCenterX = fromRect.left + fromRect.width / 2;
      const startCenterY = fromRect.top + fromRect.height / 2;
      const endCenterX = toRect.left + toRect.width / 2;
      const endCenterY = toRect.top + toRect.height / 2;

      gsap.set(clone, {
        position: 'fixed',
        left: startCenterX - startW / 2,
        top: startCenterY - startH / 2,
        width: startW,
        height: startH,
        x: 0,
        y: 0,
        scale: 1,
        opacity: 1,
      });

      const scaleToThumb = toRect.height / Math.max(1, startH);
      const dx = endCenterX - startCenterX;
      const dy = endCenterY - startCenterY;

      gsap.to(clone, {
        x: dx,
        y: dy,
        scale: scaleToThumb,
        opacity: 0.25,
        duration: 0.4,
        ease: 'back.in(1.4)',
        onComplete: () => {
          clone.remove();
        },
      });
    },
    [reducedMotion]
  );

  const handleAddFlavor = (flavorId) => {
    const { nextSlots, addedIndex } = addFlavorToPack(slotsRef.current, flavorId);
    if (addedIndex === -1) {
      shakeCrate();
      return;
    }
    slotsRef.current = nextSlots;
    setSlots(nextSlots);
    spawnDropFlight(flavorId, addedIndex, 0);
  };

  const handleRemoveFlavor = (flavorId) => {
    const { nextSlots, removedIndex } = removeFlavorFromPack(slotsRef.current, flavorId);
    if (removedIndex === -1) return;
    spawnReturnFlight(flavorId, removedIndex);
    slotsRef.current = nextSlots;
    setSlots(nextSlots);
  };

  const handleSurpriseMe = () => {
    const { nextSlots, additions } = buildSurpriseAdditions(slotsRef.current, PACK_FLAVOR_IDS);
    if (additions.length === 0) {
      shakeCrate();
      return;
    }
    slotsRef.current = nextSlots;
    setSlots(nextSlots);
    additions.forEach((add, idx) => {
      spawnDropFlight(add.flavorId, add.cellIndex, idx * 0.12);
    });
  };

  const handleTwoOfEach = () => {
    const nextSlots = buildTwoOfEachSlots(PACK_FLAVOR_IDS);
    slotsRef.current = nextSlots;
    setSlots(nextSlots);

    if (!reducedMotion) {
      nextSlots.forEach((fId, idx) => {
        spawnDropFlight(fId, idx, idx * 0.08);
      });
    }
  };

  const handleAddPackToCart = () => {
    if (!isFull) return;
    const addedCounts = { ...stats.counts };
    const snapshotSlots = [...slotsRef.current];
    const emptySlots = createEmptySlots(PACK_CAPACITY);

    if (reducedMotion || !flightLayerRef.current || !crateWrapRef.current) {
      slotsRef.current = emptySlots;
      setSlots(emptySlots);
      addPack(addedCounts);
      openDrawer();
      return;
    }

    const layer = flightLayerRef.current;
    const crateRect = crateWrapRef.current.getBoundingClientRect();

    // Drop and fade the 6 crate bottles out as the crate resets
    snapshotSlots.forEach((flavorId, cellIdx) => {
      const flavor = flavorId ? PACK_FLAVORS_BY_ID[flavorId] : null;
      const slotEl = cellSlotRefs.current[cellIdx];
      if (!flavor || !slotEl) return;
      const rect = slotEl.getBoundingClientRect();
      const isBackRow = cellIdx >= 3;
      const w = rect.width * (isBackRow ? 0.92 : 1);
      const h = rect.height * (isBackRow ? 0.92 : 1);

      const dropClone = document.createElement('img');
      dropClone.src = flavor.bottle.src;
      dropClone.alt = '';
      dropClone.className = 'build-pack__flight-img lit--sm';
      layer.appendChild(dropClone);

      gsap.set(dropClone, {
        position: 'fixed',
        left: rect.left + (rect.width - w) / 2,
        top: rect.top + (rect.height - h) / 2,
        width: w,
        height: h,
        opacity: 1,
      });

      gsap.to(dropClone, {
        y: Math.round(window.innerHeight * 0.14),
        rotation: (cellIdx % 2 === 0 ? -1 : 1) * 10,
        opacity: 0,
        duration: 0.42,
        delay: cellIdx * 0.025,
        ease: 'power2.in',
        onComplete: () => dropClone.remove(),
      });
    });

    slotsRef.current = emptySlots;
    setSlots(emptySlots);

    // Create 64px wide crate chip with 6 mini bottle thumbnails
    const chip = document.createElement('div');
    chip.className = 'build-pack__crate-chip';
    snapshotSlots.forEach((flavorId) => {
      const flavor = flavorId ? PACK_FLAVORS_BY_ID[flavorId] : activeFlavor;
      const thumb = document.createElement('img');
      thumb.src = flavor.bottle.src;
      thumb.alt = '';
      thumb.className = 'build-pack__crate-chip-img';
      chip.appendChild(thumb);
    });
    layer.appendChild(chip);

    const chipW = 64;
    const chipH = chip.offsetHeight || 48;
    const startX = crateRect.left + crateRect.width / 2 - chipW / 2;
    const startY = crateRect.top + crateRect.height * 0.42 - chipH / 2;

    const cartTarget = cartTagElRef.current;
    const targetRect = cartTarget
      ? cartTarget.getBoundingClientRect()
      : { left: window.innerWidth - 96, top: 24, width: 64, height: 32 };
    const endX = targetRect.left + targetRect.width / 2 - chipW / 2;
    const endY = targetRect.top + targetRect.height / 2 - chipH / 2;

    const dx = endX - startX;
    const dy = endY - startY;
    const arcLift = Math.max(48, Math.round(window.innerHeight * 0.12));

    gsap.set(chip, {
      position: 'fixed',
      left: startX,
      top: startY,
      width: chipW,
      x: 0,
      y: 0,
      scale: 1,
      opacity: 1,
    });

    const proxy = { p: 0 };
    gsap.to(proxy, {
      p: 1,
      duration: 0.7,
      ease: 'power2.inOut',
      onUpdate: () => {
        const p = proxy.p;
        const x = dx * p;
        const y = dy * p - Math.sin(p * Math.PI) * arcLift;
        const scale = 1 - 0.65 * p;
        const opacity = p > 0.85 ? Math.max(0.2, 1 - (p - 0.85) * 4) : 1;
        gsap.set(chip, { x, y, scale, opacity });
      },
      onComplete: () => {
        chip.remove();
        addPack(addedCounts);

        const freshTarget = cartTagElRef.current || cartTarget;
        if (freshTarget) {
          gsap.fromTo(
            freshTarget,
            { scale: 1.2 },
            {
              scale: 1,
              duration: 0.48,
              ease: 'elastic.out(1, 0.45)',
              overwrite: 'auto',
              clearProps: 'transform',
            }
          );
          const rect = freshTarget.getBoundingClientRect();
          triggerBottleBurst(
            rect.left + rect.width / 2,
            rect.top + rect.height / 2,
            activeFlavor.colors.drop,
            isMobile ? 10 : 18
          );
        }

        const openTimer = setTimeout(() => {
          openDrawer();
        }, 300);
        flightTimersRef.current.push(openTimer);
      },
    });
  };

  // Edge reward decorations derived from counts (up to 3 fruit + 1 ice per flavor, max 6 mobile)
  const activeDecor = useMemo(
    () => getActiveEdgeDecorations(stats.counts, PACK_EDGE_SPECS, PACK_FLAVOR_IDS, isMobile),
    [isMobile, stats.counts]
  );

  // Animate entering & exiting edge decorations
  useLayoutEffect(() => {
    const prevMap = prevDecorMapRef.current;
    const nextMap = new Map(activeDecor.map((d) => [d.id, d]));

    const added = activeDecor.filter((d) => !prevMap.has(d.id));
    const removed = Array.from(prevMap.values()).filter((d) => !nextMap.has(d.id));
    prevDecorMapRef.current = nextMap;

    if (reducedMotion) return;

    added.forEach((item) => {
      const el = decorElRefs.current[item.id];
      if (!el) return;
      const fromX = item.side === 'left' ? -60 : 60;
      gsap.fromTo(
        el,
        { x: fromX, scale: 0.35, opacity: 0, rotation: item.rotate * 0.6 },
        {
          x: 0,
          scale: 1,
          opacity: 1,
          rotation: item.rotate,
          duration: 0.48,
          ease: 'back.out(1.65)',
          overwrite: 'auto',
        }
      );
    });

    if (removed.length > 0) {
      setExitingDecor(removed);
      if (exitTimerRef.current) clearTimeout(exitTimerRef.current);
      exitTimerRef.current = setTimeout(() => {
        setExitingDecor([]);
      }, 420);
    }
  }, [activeDecor, reducedMotion]);

  useLayoutEffect(() => {
    if (reducedMotion || exitingDecor.length === 0) return;
    exitingDecor.forEach((item) => {
      const el = exitDecorElRefs.current[item.id];
      if (!el) return;
      gsap.fromTo(
        el,
        { y: 0, opacity: 1, rotation: item.rotate },
        {
          y: '18svh',
          opacity: 0,
          scale: 0.72,
          rotation: item.rotate + (item.side === 'left' ? -18 : 18),
          duration: 0.38,
          ease: 'power2.in',
        }
      );
    });
  }, [exitingDecor, reducedMotion]);

  const headerLines = useMemo(
    () => [
      { text: 'BUILD YOUR' },
      { text: 'PACK', className: 'build-pack__heading-outline' },
    ],
    []
  );

  // Cell 1 visibility: hidden while Segment 2 bottle is mid-drop so stage bottle hands off cleanly
  const isCell1HiddenByTravel = !reducedMotion && travelState.settledAnchorIndex !== 3;

  const cell1DropShadowOpacity = useMemo(() => {
    if (reducedMotion) return slots[0] ? 0.35 : 0;
    if (travelState.activeSegmentIndex === 2 && !travelState.landed) {
      return Number((0.35 * Math.min(1, Math.max(0, travelState.segmentProgress))).toFixed(3));
    }
    if (slots[0] && !flyingCells.has(0)) return 0.35;
    return 0;
  }, [flyingCells, reducedMotion, slots, travelState.activeSegmentIndex, travelState.landed, travelState.segmentProgress]);

  const renderCrateCell = (cellIdx) => {
    const cellFlavorId = slots[cellIdx];
    const flavor = cellFlavorId ? PACK_FLAVORS_BY_ID[cellFlavorId] : null;
    const isHiddenFlight = flyingCells.has(cellIdx);
    const isHiddenTravel = cellIdx === 0 && isCell1HiddenByTravel;
    const showBottle = Boolean(flavor) && !isHiddenFlight && !isHiddenTravel;

    const shadowOpacity =
      cellIdx === 0 ? cell1DropShadowOpacity : showBottle ? 0.35 : 0;

    return (
      <div
        key={`crate-cell-${cellIdx}`}
        className={`pack-crate__cell pack-crate__cell--${cellIdx < 3 ? 'front' : 'back'}`}
        data-testid={`crate-cell-${cellIdx + 1}`}
        data-filled={flavor ? flavor.id : 'empty'}
      >
        {/* Static anchor slot (cell 1 registered as #pack-crate-cell-1-slot for drop travel) */}
        <div
          id={cellIdx === 0 ? 'pack-crate-cell-1-slot' : undefined}
          ref={(el) => {
            cellSlotRefs.current[cellIdx] = el;
          }}
          className="pack-crate__cell-slot"
        >
          {/* Soft ellipse contact shadow */}
          <div
            className="pack-crate__cell-shadow"
            style={{ opacity: shadowOpacity }}
            aria-hidden="true"
          />

          {/* Pure CSS faint outlined bottle silhouette when empty or hidden */}
          {!showBottle && (
            <div className="pack-crate__silhouette" aria-hidden="true">
              <span className="pack-crate__sil-cap" />
              <span className="pack-crate__sil-neck" />
              <span className="pack-crate__sil-body" />
            </div>
          )}

          {/* Placed bottle */}
          {flavor && (
            <div
              ref={(el) => {
                cellBottleWrapRefs.current[cellIdx] = el;
              }}
              className={`pack-crate__bottle-wrap ${showBottle ? 'is-visible' : 'is-hidden'}`}
            >
              <img
                src={flavor.bottle.src}
                width={flavor.bottle.width}
                height={flavor.bottle.height}
                alt={`${flavor.name} bottle in slot ${cellIdx + 1}`}
                onError={() => logAssetError(flavor.bottle.src)}
                className="pack-crate__bottle-img lit--sm"
              />
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <section
      id="build-pack"
      ref={sectionRef}
      className="build-pack"
      aria-label="Build your pack"
      data-pack-count={stats.totalCount}
    >
      {/* Giant ghost word "PACK" centered behind crate */}
      <div className="build-pack__ghost-layer" aria-hidden="true">
        <span className="build-pack__ghost-word">PACK</span>
      </div>

      {/* Edge reward fruit & ice decorations cropped by left/right edges */}
      <div className="build-pack__decor-layer" aria-hidden="true">
        {activeDecor.map((item) => (
          <div
            key={item.id}
            ref={(el) => {
              decorElRefs.current[item.id] = el;
            }}
            className="build-pack__decor-item"
            data-testid="pack-edge-decor"
            data-flavor={item.flavorId}
            style={{
              left: isMobile
                ? `${item.side === 'left' ? -3.2 : 103.2}vw`
                : `${item.xVw}vw`,
              top: `${item.ySvh}svh`,
              width: isMobile
                ? `clamp(30px, ${item.sizeSvh}svh, 14.5vw)`
                : `${item.sizeSvh}svh`,
              transform: `translate(-50%, -50%) rotate(${item.rotate}deg)`,
            }}
          >
            <img
              src={item.asset.src}
              width={item.asset.width}
              height={item.asset.height}
              alt=""
              onError={() => logAssetError(item.asset.src)}
              className="build-pack__decor-img lit--sm"
            />
          </div>
        ))}

        {exitingDecor.map((item) => (
          <div
            key={`exit-${item.id}`}
            ref={(el) => {
              exitDecorElRefs.current[item.id] = el;
            }}
            className="build-pack__decor-item"
            style={{
              left: isMobile
                ? `${item.side === 'left' ? -3.2 : 103.2}vw`
                : `${item.xVw}vw`,
              top: `${item.ySvh}svh`,
              width: isMobile
                ? `clamp(30px, ${item.sizeSvh}svh, 14.5vw)`
                : `${item.sizeSvh}svh`,
              transform: `translate(-50%, -50%) rotate(${item.rotate}deg)`,
            }}
          >
            <img
              src={item.asset.src}
              width={item.asset.width}
              height={item.asset.height}
              alt=""
              className="build-pack__decor-img lit--sm"
            />
          </div>
        ))}
      </div>

      {/* Temporary clone flight portal for + / - / Surprise animations */}
      <div ref={flightLayerRef} className="build-pack__flight-layer" aria-hidden="true" />

      {/* Main container grid */}
      <div className="container build-pack__container">
        <div className="build-pack__grid">
          {/* 1. Top-left header */}
          <div className="build-pack__header">
            <RubberText
              as="h2"
              lines={headerLines}
              className="build-pack__heading rubber-text--spaced"
              mode="scroll"
            />
          </div>

          {/* 2. Left column: 3 flavor rows */}
          <div className="build-pack__rows" role="group" aria-label="Choose pack flavors">
            {PACK_FLAVORS.map((flavor) => {
              const count = stats.counts[flavor.id] || 0;
              return (
                <div key={flavor.id} className="build-pack__row" data-flavor-row={flavor.id}>
                  <img
                    ref={(el) => {
                      thumbRefs.current[flavor.id] = el;
                    }}
                    src={flavor.bottle.src}
                    width={flavor.bottle.width}
                    height={flavor.bottle.height}
                    alt={flavor.bottle.alt}
                    onError={() => logAssetError(flavor.bottle.src)}
                    className="build-pack__row-thumb lit--sm"
                  />

                  <div className="build-pack__row-info">
                    <span className="build-pack__row-name">{flavor.name}</span>
                    <span className="build-pack__row-price">₹{flavor.price}</span>
                  </div>

                  <div className="build-pack__stepper">
                    <BubbleTag
                      as="button"
                      type="button"
                      variant="cream"
                      rotate={-2}
                      disabled={count === 0}
                      className={`build-pack__step-btn ${count === 0 ? 'is-disabled' : ''}`}
                      aria-label={`Remove ${flavor.name}`}
                      onClick={() => handleRemoveFlavor(flavor.id)}
                    >
                      -
                    </BubbleTag>

                    <BubbleTag
                      variant="ink"
                      rotate={1}
                      className="build-pack__step-count"
                      data-testid={`pack-count-${flavor.id}`}
                    >
                      {count}
                    </BubbleTag>

                    <BubbleTag
                      as="button"
                      type="button"
                      variant="cream"
                      rotate={2}
                      aria-disabled={isFull}
                      className={`build-pack__step-btn ${isFull ? 'is-disabled' : ''}`}
                      aria-label={`Add ${flavor.name}`}
                      onClick={() => handleAddFlavor(flavor.id)}
                    >
                      +
                    </BubbleTag>
                  </div>
                </div>
              );
            })}
          </div>

          {/* 3. Center column: Pure CSS 6-pack crate */}
          <div className="build-pack__crate-col">
            <div ref={crateWrapRef} className="pack-crate__wrap" data-testid="pack-crate">
              <div className="pack-crate__ground-shadow" aria-hidden="true" />

              <div className="pack-crate__box">
                {/* Back inner wall & floor depth */}
                <div className="pack-crate__back-wall" aria-hidden="true" />
                <div className="pack-crate__side-wall pack-crate__side-wall--left" aria-hidden="true" />
                <div className="pack-crate__side-wall pack-crate__side-wall--right" aria-hidden="true" />

                {/* Back row (cells 4, 5, 6 -> scale .92, translateY -12%, z 1) */}
                <div className="pack-crate__row pack-crate__row--back">
                  {[3, 4, 5].map(renderCrateCell)}
                </div>

                {/* Front row (cells 1, 2, 3 -> z 2) */}
                <div className="pack-crate__row pack-crate__row--front">
                  {[0, 1, 2].map(renderCrateCell)}
                </div>

                {/* Front wall covering lower 34% of front-row bottles (z 3) */}
                <div className="pack-crate__front-wall" aria-hidden="true">
                  <span className="pack-crate__stripe" />
                  <span className="pack-crate__stencil">FOKUS</span>
                  <span className="pack-crate__stripe" />
                </div>
              </div>
            </div>
          </div>

          {/* 4. Right column top: Summary count, total, CTA */}
          <div className="build-pack__summary-main">
            <div className="build-pack__summary-numbers">
              <div className="build-pack__count" data-testid="pack-count-total">
                {stats.totalCount}/6
              </div>
              <div className="build-pack__total" data-testid="pack-price-total">
                ₹{stats.totalPrice}
              </div>
            </div>

            <div className="build-pack__cta-wrap">
              <BubbleTag
                ref={addCtaRef}
                as="button"
                type="button"
                variant="cream"
                rotate={-1.5}
                disabled={!isFull}
                className={`build-pack__add-cta ${!isFull ? 'is-disabled' : ''}`}
                onClick={handleAddPackToCart}
              >
                {isFull ? 'Add pack to cart' : `Fill ${stats.remaining} more`}
              </BubbleTag>
            </div>
          </div>

          {/* 5. Right column bottom (last on mobile): Preset quick-fill tags */}
          <div className="build-pack__presets">
            <BubbleTag
              as="button"
              type="button"
              variant="ink"
              rotate={-2}
              className="build-pack__preset-btn"
              onClick={handleSurpriseMe}
            >
              Surprise me
            </BubbleTag>
            <BubbleTag
              as="button"
              type="button"
              variant="ink"
              rotate={2}
              className="build-pack__preset-btn"
              onClick={handleTwoOfEach}
            >
              2 of each
            </BubbleTag>
          </div>
        </div>
      </div>
    </section>
  );
}
