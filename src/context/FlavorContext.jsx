import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { FLAVORS, FLAVORS_BY_ID } from '../data/flavors';

const FlavorContext = createContext(null);

export function FlavorProvider({ children }) {
  const [activeFlavorId, setActiveFlavorId] = useState(FLAVORS[0].id);
  const [isSwapping, setIsSwapping] = useState(false);
  const [swapEvent, setSwapEvent] = useState(null);
  const [loaderDone, setLoaderDone] = useState(false);
  const [cartCount, setCartCount] = useState(0);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [travelState, setTravelState] = useState({
    activeSegmentIndex: 0,
    segmentProgress: 0,
    settledAnchorIndex: 0,
    isSettled: true,
    isTraveling: false,
    landed: false,
  });

  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 768px)').matches : false
  );
  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  );

  const anchorsMapRef = useRef(new Map());
  const [anchorVersion, setAnchorVersion] = useState(0);

  const dropBurstRef = useRef(null);
  const swapTimerRef = useRef(null);
  const lastHoverBurstRef = useRef(0);

  useEffect(() => {
    const mobileMq = window.matchMedia('(max-width: 768px)');
    const motionMq = window.matchMedia('(prefers-reduced-motion: reduce)');

    const onMobileChange = () => setIsMobile(mobileMq.matches);
    const onMotionChange = (e) => setReducedMotion(e.matches);

    onMobileChange();
    mobileMq.addEventListener('change', onMobileChange);
    window.addEventListener('resize', onMobileChange);
    motionMq.addEventListener('change', onMotionChange);
    return () => {
      mobileMq.removeEventListener('change', onMobileChange);
      window.removeEventListener('resize', onMobileChange);
      motionMq.removeEventListener('change', onMotionChange);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (swapTimerRef.current) clearTimeout(swapTimerRef.current);
    };
  }, []);

  const registerAnchor = useCallback((id, element, order = 0, options = {}) => {
    if (!element) return;
    anchorsMapRef.current.set(id, { id, element, order, ...options });
    setAnchorVersion((v) => v + 1);
  }, []);

  const unregisterAnchor = useCallback((id) => {
    if (anchorsMapRef.current.has(id)) {
      anchorsMapRef.current.delete(id);
      setAnchorVersion((v) => v + 1);
    }
  }, []);

  const getOrderedAnchors = useCallback(() => {
    return Array.from(anchorsMapRef.current.values()).sort((a, b) => a.order - b.order);
  }, []);

  // Bottle-only liquid drop burst
  const triggerBottleBurst = useCallback(
    (x, y, color, count, throttleMs = 0) => {
      if (reducedMotion || !dropBurstRef.current) return;
      if (throttleMs > 0) {
        const now = performance.now();
        if (now - lastHoverBurstRef.current < throttleMs) return;
        lastHoverBurstRef.current = now;
      }
      const active = FLAVORS_BY_ID[activeFlavorId] || FLAVORS[0];
      const finalColor = color || active.colors.drop;
      const finalCount = count ?? (isMobile ? 9 : 18);
      dropBurstRef.current(x, y, finalColor, finalCount);
    },
    [activeFlavorId, isMobile, reducedMotion]
  );

  // Cursor splash trail emitted through DropCanvas
  const triggerCursorSplash = useCallback(
    (x, y, vx = 0, vy = 0, color, count = 5) => {
      if (reducedMotion || !dropBurstRef.current) return;
      const active = FLAVORS_BY_ID[activeFlavorId] || FLAVORS[0];
      const finalColor = color || active.colors.drop;
      dropBurstRef.current(x, y, finalColor, count, { mode: 'trail', vx, vy });
    },
    [activeFlavorId, reducedMotion]
  );

  // Silent reset to kiwi-lemon when user scrolls back to Hero (p < 0.05)
  const resetToKiwiSilent = useCallback(() => {
    if (activeFlavorId === FLAVORS[0].id && !isSwapping) return;
    if (swapTimerRef.current) clearTimeout(swapTimerRef.current);
    setIsSwapping(false);
    setSwapEvent(null);
    setActiveFlavorId(FLAVORS[0].id);
  }, [activeFlavorId, isSwapping]);

  const requestFlavorSwap = useCallback(
    (targetId, origin) => {
      if (isSwapping || targetId === activeFlavorId || !FLAVORS_BY_ID[targetId]) {
        return;
      }

      const fromId = activeFlavorId;
      const originX = origin?.x ?? window.innerWidth / 2;
      const originY = origin?.y ?? window.innerHeight / 2;

      if (reducedMotion) {
        setActiveFlavorId(targetId);
        return;
      }

      setIsSwapping(true);
      setActiveFlavorId(targetId);
      setSwapEvent({
        fromId,
        toId: targetId,
        originX,
        originY,
        seq: Date.now(),
      });

      if (swapTimerRef.current) clearTimeout(swapTimerRef.current);
      swapTimerRef.current = setTimeout(() => {
        setIsSwapping(false);
      }, 1050);
    },
    [activeFlavorId, isSwapping, reducedMotion]
  );

  const activeIndex = useMemo(() => {
    const idx = FLAVORS.findIndex((f) => f.id === activeFlavorId);
    return idx >= 0 ? idx : 0;
  }, [activeFlavorId]);

  const activeFlavor = FLAVORS[activeIndex] || FLAVORS[0];

  const value = useMemo(
    () => ({
      activeFlavorId,
      activeIndex,
      activeFlavor,
      flavors: FLAVORS,
      isSwapping,
      swapEvent,
      requestFlavorSwap,
      resetToKiwiSilent,
      loaderDone,
      setLoaderDone,
      cartCount,
      setCartCount,
      scrollProgress,
      setScrollProgress,
      travelState,
      setTravelState,
      isMobile,
      reducedMotion,
      registerAnchor,
      unregisterAnchor,
      getOrderedAnchors,
      anchorVersion,
      dropBurstRef,
      triggerBottleBurst,
      triggerCursorSplash,
    }),
    [
      activeFlavorId,
      activeIndex,
      activeFlavor,
      isSwapping,
      swapEvent,
      requestFlavorSwap,
      resetToKiwiSilent,
      loaderDone,
      cartCount,
      scrollProgress,
      travelState,
      isMobile,
      reducedMotion,
      registerAnchor,
      unregisterAnchor,
      getOrderedAnchors,
      anchorVersion,
      triggerBottleBurst,
      triggerCursorSplash,
    ]
  );

  return <FlavorContext.Provider value={value}>{children}</FlavorContext.Provider>;
}

export function useFlavor() {
  const ctx = useContext(FlavorContext);
  if (!ctx) {
    throw new Error('useFlavor must be used inside FlavorProvider');
  }
  return ctx;
}
