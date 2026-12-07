import { useEffect, useRef } from 'react';
import { gsap, ScrollTrigger } from '../lib/gsap';
import { computeBottleTransform, computeContainedBottleBounds } from '../lib/bottleMath';
import { ASSETS } from '../data/assets';

/**
 * Drives the fixed BottleStage while scrolling between Hero (p = 0) and Section 2 center slot (p = 1).
 * Applies exact 1:1 viewport transforms on scroll so hand-offs at p = 0 and p = 1 never jump.
 */
export function useBottleTravel({
  stageRef,
  getOrderedAnchors,
  anchorVersion,
  enabled,
  onProgress,
  onLand,
  onScrollEmit,
}) {
  const callbacksRef = useRef({ onProgress, onLand, onScrollEmit });
  callbacksRef.current = { onProgress, onLand, onScrollEmit };

  useEffect(() => {
    const stageEl = stageRef.current;
    if (!stageEl || !enabled) return;
    const stageLayer = stageEl.parentElement;
    const crateFront = document.querySelector('#build-pack .pack-crate__front-wall');

    let measurements = [];
    let viewportWidth = window.innerWidth;
    let viewportHeight = window.innerHeight;
    let baseHeight = 1;
    let targetEndScrolls = [];
    let wasLandedSeg0 = false;
    let wasLandedSeg1 = false;
    let wasLandedSeg2 = false;
    let lastScrollY = window.scrollY;
    let lastEmitTime = 0;

    let seg1StartScroll = 0;
    let seg2StartScroll = 0;
    let segStyles = { 0: 'swing', 1: 'swing', 2: 'drop' };

    const measure = () => {
      const anchors = getOrderedAnchors();
      viewportWidth = window.innerWidth;
      viewportHeight = window.innerHeight;
      const sy = window.scrollY;

      const flavorSection = document.getElementById('flavors');
      const flavorPinSpacer = flavorSection?.closest('.pin-spacer') || flavorSection;
      const flavorRect = flavorSection?.getBoundingClientRect();
      const flavorTopDoc = flavorPinSpacer ? flavorPinSpacer.offsetTop : undefined;
      const flavorPinDist =
        flavorPinSpacer && flavorSection && flavorPinSpacer !== flavorSection
          ? Math.max(0, flavorPinSpacer.offsetHeight - flavorSection.offsetHeight)
          : 0;

      const insideSection = document.getElementById('inside');
      const insidePinSpacer = insideSection?.closest('.pin-spacer') || insideSection;
      const insideRect = insideSection?.getBoundingClientRect();
      const insideTopDoc = insidePinSpacer ? insidePinSpacer.offsetTop : undefined;
      const insidePinDist =
        insidePinSpacer && insideSection && insidePinSpacer !== insideSection
          ? Math.max(0, insidePinSpacer.offsetHeight - insideSection.offsetHeight)
          : 0;

      const buildPackSection = document.getElementById('build-pack');
      const buildPackRect = buildPackSection?.getBoundingClientRect();
      const buildPackTopDoc = buildPackSection ? buildPackSection.offsetTop : undefined;

      segStyles = { 0: 'swing', 1: 'swing', 2: 'drop' };

      measurements = anchors
        .map(({ id, element, imageElement, travelStyle }, idx) => {
          if (!element) return null;
          if (idx > 0 && travelStyle) {
            segStyles[idx - 1] = travelStyle;
          }
          const slotRect = element.getBoundingClientRect();
          // Read layout dimensions so entrance squash and hover tilt cannot change the anchor size.
          const imageStyle = imageElement ? getComputedStyle(imageElement) : null;
          const boxWidth = imageStyle ? parseFloat(imageStyle.width) : slotRect.width;
          const boxHeight = imageStyle ? parseFloat(imageStyle.height) : slotRect.height;
          const bottle = ASSETS.bottles.kiwiLemon;
          const fitted = computeContainedBottleBounds(
            boxWidth,
            boxHeight,
            bottle.width / bottle.height,
            id === 'flavor' ? 1 : 0.5
          );
          const rect = {
            left: slotRect.left + (slotRect.width - boxWidth) / 2 + fitted.offsetX,
            top: slotRect.top + (slotRect.height - boxHeight) / 2 + fitted.offsetY,
            width: fitted.width,
            height: fitted.height,
          };
          if (id === 'flavor' && flavorSection && flavorRect && Number.isFinite(flavorTopDoc)) {
            const localCenterY = rect.top - flavorRect.top + rect.height / 2;
            return {
              id,
              travelStyle,
              docCenterX: rect.left + rect.width / 2,
              docCenterY: flavorTopDoc + localCenterY,
              width: rect.width,
              height: rect.height,
            };
          }
          if (id === 'inside' && insideSection && insideRect && Number.isFinite(insideTopDoc)) {
            const localCenterY = rect.top - insideRect.top + rect.height / 2;
            return {
              id,
              travelStyle,
              docCenterX: rect.left + rect.width / 2,
              docCenterY: insideTopDoc + localCenterY,
              width: rect.width,
              height: rect.height,
            };
          }
          if (
            id === 'crate-cell-1' &&
            buildPackSection &&
            buildPackRect &&
            Number.isFinite(buildPackTopDoc)
          ) {
            const localCenterY = rect.top - buildPackRect.top + rect.height / 2;
            return {
              id,
              travelStyle: travelStyle || 'drop',
              docCenterX: rect.left + rect.width / 2,
              docCenterY: buildPackTopDoc + localCenterY,
              width: rect.width,
              height: rect.height,
            };
          }
          return {
            id,
            travelStyle,
            docCenterX: rect.left + rect.width / 2,
            docCenterY: rect.top + sy + rect.height / 2,
            width: rect.width,
            height: rect.height,
          };
        })
        .filter(Boolean);

      const seg0End = Number.isFinite(flavorTopDoc) ? Math.max(1, flavorTopDoc) : undefined;
      seg1StartScroll = Number.isFinite(seg0End) ? seg0End + flavorPinDist : 0;
      const seg1End =
        Number.isFinite(seg0End) && Number.isFinite(insideTopDoc)
          ? Math.max(seg1StartScroll + 1, insideTopDoc)
          : undefined;
      seg2StartScroll = Number.isFinite(seg1End) ? seg1End + insidePinDist : 0;
      const seg2End =
        Number.isFinite(seg1End) && Number.isFinite(buildPackTopDoc)
          ? Math.max(seg2StartScroll + 1, buildPackTopDoc)
          : undefined;

      targetEndScrolls = [seg0End, seg1End, seg2End].filter((n) => Number.isFinite(n));

      if (measurements.length > 0) {
        baseHeight = Math.max(1, measurements[0].height);
        stageEl.style.height = `${baseHeight}px`;
        stageEl.style.width = `${measurements[0].width}px`;
      }
    };

    const applyTransform = () => {
      if (measurements.length === 0) return;

      const sy = window.scrollY;
      const result = computeBottleTransform({
        anchors: measurements,
        scrollY: sy,
        viewportWidth,
        viewportHeight,
        baseHeight,
        endScrolls: targetEndScrolls,
        seg1Start: seg1StartScroll,
        seg2Start: seg2StartScroll,
        segmentStyles: segStyles,
      });

      const targetX = result.x - measurements[0].width / 2;
      const targetY = result.y - baseHeight / 2;

      const isActiveFlight = result.segmentProgress > 0.002 && !result.landed;

      // The fixed travel layer sits outside the crate. Cut the front panel's actual
      // viewport rectangle out of this layer while the bottle crosses the rim.
      if (result.activeSegmentIndex === 2 && crateFront) {
        const { left, top, right, bottom } = crateFront.getBoundingClientRect();
        stageLayer.style.clipPath = `polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0,
          ${left}px ${top}px, ${right}px ${top}px, ${right}px ${bottom}px,
          ${left}px ${bottom}px, ${left}px ${top}px)`;
      } else if (stageLayer.style.clipPath) {
        stageLayer.style.removeProperty('clip-path');
      }

      gsap.set(stageEl, {
        x: targetX,
        y: targetY,
        rotation: result.rotate,
        scaleX: result.scaleX,
        scaleY: result.scaleY,
        force3D: true,
      });

      callbacksRef.current.onProgress?.(result.progress, result.landed, {
        activeSegmentIndex: result.activeSegmentIndex,
        segmentProgress: result.segmentProgress,
        isTraveling: isActiveFlight,
        settledAnchorIndex: isActiveFlight ? null : result.activeSegmentIndex + Number(result.landed),
        landed: result.landed,
      });

      // Velocity droplets during swing flights only (drop travel has impact burst only)
      const dy = Math.abs(sy - lastScrollY);
      lastScrollY = sy;
      const now = performance.now();
      if (
        result.activeSegmentIndex < 2 &&
        result.segmentProgress > 0.1 &&
        result.segmentProgress < 0.9 &&
        dy > 16 &&
        now - lastEmitTime > 95
      ) {
        lastEmitTime = now;
        callbacksRef.current.onScrollEmit?.(result.x, result.y, result.activeSegmentIndex);
      }

      if (result.activeSegmentIndex === 0) {
        if (result.landed && !wasLandedSeg0) {
          wasLandedSeg0 = true;
          callbacksRef.current.onLand?.(
            result.x,
            result.y + baseHeight * result.scale * 0.42,
            0
          );
        } else if (!result.landed && result.segmentProgress < 0.9) {
          wasLandedSeg0 = false;
        }
      } else if (result.activeSegmentIndex === 1) {
        wasLandedSeg0 = true;
        if (result.landed && !wasLandedSeg1) {
          wasLandedSeg1 = true;
          callbacksRef.current.onLand?.(
            result.x,
            result.y + baseHeight * result.scale * 0.35,
            1
          );
        } else if (!result.landed && result.segmentProgress < 0.9) {
          wasLandedSeg1 = false;
        }
      } else if (result.activeSegmentIndex === 2) {
        wasLandedSeg0 = true;
        wasLandedSeg1 = true;
        if (result.landed && !wasLandedSeg2) {
          wasLandedSeg2 = true;
          callbacksRef.current.onLand?.(
            result.x,
            result.y + baseHeight * result.scale * 0.3,
            2
          );
        } else if (result.segmentProgress < 0.95) {
          wasLandedSeg2 = false;
        }
      }
    };

    measure();
    applyTransform();

    const onScroll = () => {
      if (document.hidden) return;
      // Match the settled layout on departure, including any changes made by the loader.
      if (lastScrollY <= 0 && window.scrollY > 0) measure();
      applyTransform();
    };

    const onResizeOrRefresh = () => {
      measure();
      applyTransform();
    };

    // Image decoding can resize the hero button without a window resize or scroll refresh.
    const heroImage = getOrderedAnchors().find(({ id }) => id === 'hero')?.imageElement;
    const imageResizeObserver = new ResizeObserver(onResizeOrRefresh);
    if (heroImage) imageResizeObserver.observe(heroImage);

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResizeOrRefresh);
    window.addEventListener('orientationchange', onResizeOrRefresh);
    ScrollTrigger.addEventListener('refresh', onResizeOrRefresh);

    return () => {
      stageLayer.style.removeProperty('clip-path');
      imageResizeObserver.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResizeOrRefresh);
      window.removeEventListener('orientationchange', onResizeOrRefresh);
      ScrollTrigger.removeEventListener('refresh', onResizeOrRefresh);
    };
  }, [stageRef, getOrderedAnchors, anchorVersion, enabled]);
}
