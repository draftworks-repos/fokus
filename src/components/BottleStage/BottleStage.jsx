import { useCallback, useEffect, useRef } from 'react';
import { ASSETS } from '../../data/assets';
import { FLAVORS_BY_ID, logAssetError } from '../../data/flavors';
import { useFlavor } from '../../context/FlavorContext';
import { useBottleTravel } from '../../hooks/useBottleTravel';
import './BottleStage.css';

export default function BottleStage() {
  const {
    activeFlavor,
    isMobile,
    reducedMotion,
    getOrderedAnchors,
    anchorVersion,
    scrollProgress,
    setScrollProgress,
    travelState,
    setTravelState,
    resetToKiwiSilent,
    triggerBottleBurst,
  } = useFlavor();

  const stageRef = useRef(null);
  const resetSilentRef = useRef(resetToKiwiSilent);
  resetSilentRef.current = resetToKiwiSilent;

  useEffect(() => {
    if (scrollProgress < 0.05 && activeFlavor.id !== 'kiwi-lemon') {
      resetToKiwiSilent();
    }
  }, [activeFlavor.id, resetToKiwiSilent, scrollProgress]);

  useEffect(() => {
    const onScrollTop = () => {
      if (window.scrollY < 10 && activeFlavor.id !== 'kiwi-lemon') {
        resetSilentRef.current();
      }
    };
    window.addEventListener('scroll', onScrollTop, { passive: true });
    return () => window.removeEventListener('scroll', onScrollTop);
  }, [activeFlavor.id]);

  useBottleTravel({
    stageRef,
    getOrderedAnchors,
    anchorVersion,
    enabled: !reducedMotion,
    onProgress: useCallback(
      (p, _landed, nextTravel) => {
        setScrollProgress(p);
        if (nextTravel) {
          setTravelState(nextTravel);
        }
        if (p < 0.05) {
          resetSilentRef.current();
        }
      },
      [setScrollProgress, setTravelState]
    ),
    onLand: useCallback(
      (landX, landY, segmentIdx = 0) => {
        if (segmentIdx !== 2) {
          triggerBottleBurst(landX, landY, activeFlavor.colors.drop, isMobile ? 10 : 18);
        }
        const slotName =
          segmentIdx === 2 ? 'crate-cell-1' : segmentIdx === 1 ? 'inside' : 'flavor';
        window.dispatchEvent(
          new CustomEvent('fokus:slot-splash', {
            detail: { slot: slotName, flavorId: activeFlavor.id, landX, landY },
          })
        );
      },
      [activeFlavor.colors.drop, activeFlavor.id, isMobile, triggerBottleBurst]
    ),
    onScrollEmit: useCallback(
      (bx, by, segmentIdx = 0) => {
        const dropColor =
          segmentIdx >= 1
            ? activeFlavor.colors.drop
            : FLAVORS_BY_ID['kiwi-lemon'].colors.drop;
        triggerBottleBurst(bx, by, dropColor, isMobile ? 4 : 7);
      },
      [activeFlavor.colors.drop, isMobile, triggerBottleBurst]
    ),
  });

  if (reducedMotion) {
    return null;
  }

  const bottleAsset =
    travelState.activeSegmentIndex >= 1 ? activeFlavor.bottle : ASSETS.bottles.kiwiLemon;

  return (
    <div className="bottle-stage-layer" aria-hidden="true">
      <div ref={stageRef} className="bottle-stage" data-testid="bottle-stage" style={{ opacity: travelState.isTraveling ? 1 : 0 }}>
        <img
          src={bottleAsset.src}
          width={bottleAsset.width}
          height={bottleAsset.height}
          alt=""
          onError={() => logAssetError(bottleAsset.src)}
          className="bottle-stage__img"
        />
      </div>
    </div>
  );
}
