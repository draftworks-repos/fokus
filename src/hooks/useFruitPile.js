import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Matter from 'matter-js';
import { gsap } from '../lib/gsap';
import { computePileHeightFromBottom } from '../lib/footerPile';

const { Bodies, Body, Composite, Engine, Mouse, MouseConstraint, Query, Sleeping } = Matter;

function createBodyForPiece(piece, x, y) {
  const { size, shape } = piece;
  const density = 0.001 * (size / 80);
  const common = {
    restitution: 0.35,
    friction: 0.4,
    frictionAir: 0.01,
    density,
    sleepThreshold: 45,
    label: piece.id,
  };

  if (shape === 'chamfered') {
    return Bodies.rectangle(x, y, size * 0.84, size * 0.84, {
      ...common,
      chamfer: { radius: 6 },
    });
  }

  if (shape === 'leaf') {
    return Bodies.rectangle(x, y, size * 0.9, size * 0.42, {
      ...common,
      chamfer: { radius: 4 },
    });
  }

  if (shape === 'wedge') {
    return Bodies.trapezoid(x, y, size * 0.92, size * 0.6, 0.72, common);
  }

  // Circle for slices, whole fruit, halves, rings
  return Bodies.circle(x, y, size * 0.43, common);
}

export function useFruitPile({
  footerRef,
  interactiveRef,
  pieces,
  isMobile,
  reducedMotion,
  onPopBurst,
}) {
  const [renderedPieces, setRenderedPieces] = useState(() =>
    pieces.map((p) => ({ ...p, uid: p.id, active: true }))
  );

  const imgRefs = useRef(new Map());
  const engineRef = useRef(null);
  const wallsRef = useRef([]);
  const bodyToUidRef = useRef(new Map());
  const uidToEntryRef = useRef(new Map()); // { piece, body, el, lastSlept }
  const isVisibleRef = useRef(false);
  const hasSpawnedRef = useRef(false);
  const timersRef = useRef([]);
  const pendingRespawnsRef = useRef([]); // { timerId, targetUid }
  const seqRef = useRef(100);
  const boundsRef = useRef({ width: 1200, height: 900 });
  const piecesRef = useRef(pieces);
  piecesRef.current = pieces;

  const onPopBurstRef = useRef(onPopBurst);
  onPopBurstRef.current = onPopBurst;

  const setPieceRef = useCallback(
    (uid) => (el) => {
      if (el) {
        imgRefs.current.set(uid, el);
        const entry = uidToEntryRef.current.get(uid);
        if (entry) entry.el = el;
      } else {
        imgRefs.current.delete(uid);
      }
    },
    []
  );

  // Sync renderedPieces when desktop <-> mobile changes
  useEffect(() => {
    setRenderedPieces(pieces.map((p) => ({ ...p, uid: p.id, active: true })));
  }, [pieces]);

  useEffect(() => {
    const footerEl = footerRef.current;
    const interactiveEl = interactiveRef.current;
    if (!footerEl || reducedMotion) return undefined;

    // Reset state for clean mount / viewport switch
    const timers = timersRef.current;
    timers.forEach((t) => clearTimeout(t));
    timersRef.current = [];
    pendingRespawnsRef.current.forEach((r) => clearTimeout(r.timerId));
    pendingRespawnsRef.current = [];
    bodyToUidRef.current.clear();
    uidToEntryRef.current.clear();
    hasSpawnedRef.current = false;

    const engine = Engine.create({ enableSleeping: true });
    engine.gravity.y = 1.1;
    engineRef.current = engine;

    const measureFooter = () => {
      const rect = footerEl.getBoundingClientRect();
      return {
        width: Math.max(300, Math.round(rect.width || window.innerWidth)),
        height: Math.max(520, Math.round(rect.height || window.innerHeight)),
      };
    };

    const buildBounds = (width, height) => {
      if (wallsRef.current.length > 0) {
        Composite.remove(engine.world, wallsRef.current);
        wallsRef.current = [];
      }

      const floorThickness = 80;
      const wallThickness = 120;
      const wallHeight = height + 3200;

      // Static floor 10px above footer bottom edge
      const floor = Bodies.rectangle(
        width / 2,
        height - 10 + floorThickness / 2,
        width + 240,
        floorThickness,
        { isStatic: true, friction: 0.6, restitution: 0.2, label: 'footer-floor' }
      );

      // Left & right walls extending far above the footer so spawned pieces never escape
      const leftWall = Bodies.rectangle(
        -wallThickness / 2,
        height - wallHeight / 2 + 120,
        wallThickness,
        wallHeight,
        { isStatic: true, friction: 0.3, restitution: 0.3, label: 'footer-wall-left' }
      );

      const rightWall = Bodies.rectangle(
        width + wallThickness / 2,
        height - wallHeight / 2 + 120,
        wallThickness,
        wallHeight,
        { isStatic: true, friction: 0.3, restitution: 0.3, label: 'footer-wall-right' }
      );

      wallsRef.current = [floor, leftWall, rightWall];
      Composite.add(engine.world, wallsRef.current);
      boundsRef.current = { width, height };
    };

    const initialSize = measureFooter();
    buildBounds(initialSize.width, initialSize.height);

    const spawnBodyForPiece = (piece, uid, xOverride = null) => {
      if (!engineRef.current) return;
      const { width } = boundsRef.current;
      const pad = Math.max(36, piece.size * 0.55);
      const rawX =
        xOverride !== null ? xOverride : (piece.spawnXPct / 100) * width;
      const x = Math.min(width - pad, Math.max(pad, rawX));
      const y = -piece.size * 0.65 - 24;

      const body = createBodyForPiece(piece, x, y);
      Body.setVelocity(body, { x: piece.vxSeed, y: piece.vySeed });
      Body.setAngularVelocity(body, piece.angVelSeed);

      bodyToUidRef.current.set(body.id, uid);
      const el = imgRefs.current.get(uid) || null;
      uidToEntryRef.current.set(uid, {
        piece,
        body,
        el,
        lastSlept: false,
      });

      if (el) {
        gsap.set(el, { opacity: 1, scale: 1 });
      }

      Composite.add(engine.world, body);
    };

    const startInitialRain = () => {
      if (hasSpawnedRef.current) return;
      hasSpawnedRef.current = true;
      piecesRef.current.forEach((piece, idx) => {
        const t = setTimeout(() => {
          spawnBodyForPiece(piece, piece.id);
        }, idx * 70);
        timersRef.current.push(t);
      });
    };

    // Desktop mouse drag + wheel listener removal
    let mouseConstraint = null;
    if (!isMobile && interactiveEl) {
      const mouse = Mouse.create(interactiveEl);
      // Remove all wheel listeners so page scrolling over the footer is never blocked
      mouse.element.removeEventListener('wheel', mouse.mousewheel);
      mouse.element.removeEventListener('mousewheel', mouse.mousewheel);
      mouse.element.removeEventListener('DOMMouseScroll', mouse.mousewheel);

      mouseConstraint = MouseConstraint.create(engine, {
        mouse,
        constraint: {
          stiffness: 0.2,
          render: { visible: false },
        },
      });
      Composite.add(engine.world, mouseConstraint);
    }

    const syncTransform = (entry) => {
      const el = entry.el || imgRefs.current.get(entry.piece.uid || entry.piece.id);
      if (!el) return;
      entry.el = el;
      const { x, y } = entry.body.position;
      const half = entry.piece.size / 2;
      el.style.transform = `translate3d(${(x - half).toFixed(2)}px, ${(y - half).toFixed(
        2
      )}px, 0) rotate(${entry.body.angle.toFixed(4)}rad)`;
    };

    // Pop a piece under pointer (used for both desktop click <=4px and mobile tap <8px)
    const popAtClientPoint = (clientX, clientY) => {
      if (!engineRef.current) return;
      const rect = footerEl.getBoundingClientRect();
      const localPoint = {
        x: clientX - rect.left,
        y: clientY - rect.top,
      };

      const dynamicBodies = Array.from(uidToEntryRef.current.values()).map((e) => e.body);
      const hits = Query.point(dynamicBodies, localPoint);
      if (!hits || hits.length === 0) return;

      const hitBody = hits[hits.length - 1];
      const uid = bodyToUidRef.current.get(hitBody.id);
      if (!uid) return;

      const entry = uidToEntryRef.current.get(uid);
      if (!entry) return;

      // Remove popped body immediately from world & tracking maps
      Composite.remove(engine.world, hitBody);
      bodyToUidRef.current.delete(hitBody.id);
      uidToEntryRef.current.delete(uid);

      // Fire ONE DropCanvas burst in matching flavor color
      if (onPopBurstRef.current) {
        onPopBurstRef.current(clientX, clientY, entry.piece.dropColor);
      }

      // Scale to 1.4 and fade out in 0.2s, then remove old node
      const el = entry.el || imgRefs.current.get(uid);
      if (el) {
        gsap.to(el, {
          scale: 1.4,
          opacity: 0,
          duration: 0.2,
          ease: 'power2.out',
          onComplete: () => {
            setRenderedPieces((prev) => prev.filter((item) => item.uid !== uid));
          },
        });
      } else {
        setRenderedPieces((prev) => prev.filter((item) => item.uid !== uid));
      }

      // Enforce pile height cap (< 40% of footer height): cancel oldest respawn if too high
      const currentHeight = computePileHeightFromBottom(
        Array.from(uidToEntryRef.current.values()).map((e) => e.body),
        boundsRef.current.height
      );

      if (currentHeight > boundsRef.current.height * 0.4) {
        const oldest = pendingRespawnsRef.current.shift();
        if (oldest) {
          clearTimeout(oldest.timerId);
        }
        return;
      }

      // Respawn a replacement of the same piece type from above after 0.8s
      const nextUid = `${entry.piece.key}-respawn-${seqRef.current++}`;
      const replacementPiece = {
        ...entry.piece,
        uid: nextUid,
        spawnXPct: Number((12 + Math.random() * 76).toFixed(2)),
      };

      const respawnTimer = setTimeout(() => {
        pendingRespawnsRef.current = pendingRespawnsRef.current.filter(
          (r) => r.targetUid !== nextUid
        );

        const latestPileHeight = computePileHeightFromBottom(
          Array.from(uidToEntryRef.current.values()).map((e) => e.body),
          boundsRef.current.height
        );
        if (latestPileHeight > boundsRef.current.height * 0.4) {
          return;
        }

        setRenderedPieces((prev) => [...prev, { ...replacementPiece, active: true }]);
        requestAnimationFrame(() => {
          spawnBodyForPiece(replacementPiece, nextUid);
        });
      }, 800);

      pendingRespawnsRef.current.push({ timerId: respawnTimer, targetUid: nextUid });
    };

    // Desktop click vs drag detection (<= 4px)
    let downPos = null;
    const onPointerDown = (e) => {
      if (e.pointerType === 'touch') return;
      downPos = { x: e.clientX, y: e.clientY };
    };
    const onPointerUp = (e) => {
      if (e.pointerType === 'touch' || !downPos) return;
      const dist = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
      downPos = null;
      if (dist <= 4) {
        popAtClientPoint(e.clientX, e.clientY);
      }
    };

    // Mobile tap (< 8px movement on touchend)
    let touchStartPos = null;
    const onTouchStart = (e) => {
      if (e.touches && e.touches.length === 1) {
        touchStartPos = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      }
    };
    const onTouchEnd = (e) => {
      if (!touchStartPos || !e.changedTouches?.[0]) return;
      const t = e.changedTouches[0];
      const dist = Math.hypot(t.clientX - touchStartPos.x, t.clientY - touchStartPos.y);
      touchStartPos = null;
      if (dist < 8) {
        popAtClientPoint(t.clientX, t.clientY);
      }
    };

    if (interactiveEl) {
      if (!isMobile) {
        interactiveEl.addEventListener('pointerdown', onPointerDown);
        interactiveEl.addEventListener('pointerup', onPointerUp);
      } else {
        interactiveEl.addEventListener('touchstart', onTouchStart, { passive: true });
        interactiveEl.addEventListener('touchend', onTouchEnd, { passive: true });
      }
    }

    // GSAP ticker updates Matter physics & DOM transforms only when >= 10% visible and not hidden
    const onTick = (_time, deltaMs) => {
      if (!isVisibleRef.current || document.hidden || !engineRef.current) return;
      const totalMs = Math.min(100, Math.max(8, deltaMs || 16.667));
      const substeps = Math.min(6, Math.max(1, Math.ceil(totalMs / 16.667)));
      const substepMs = totalMs / substeps;
      for (let s = 0; s < substeps; s += 1) {
        Engine.update(engineRef.current, substepMs);
      }

      const { height: footerH } = boundsRef.current;
      const activeBodies = [];

      uidToEntryRef.current.forEach((entry) => {
        const { body } = entry;
        activeBodies.push(body);
        // Skip DOM writes for sleeping bodies after syncing their final resting position
        if (body.isSleeping && entry.lastSlept) {
          return;
        }
        entry.lastSlept = body.isSleeping;
        syncTransform(entry);
      });

      if (
        pendingRespawnsRef.current.length > 0 &&
        computePileHeightFromBottom(activeBodies, footerH) > footerH * 0.4
      ) {
        const oldest = pendingRespawnsRef.current.shift();
        if (oldest) clearTimeout(oldest.timerId);
      }
    };

    gsap.ticker.add(onTick);

    // IntersectionObserver: start rain at 20%, run engine while >= 10%, pause otherwise
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        const ratio = entry.intersectionRatio;
        isVisibleRef.current = entry.isIntersecting && ratio >= 0.1;
        if (entry.isIntersecting && ratio >= 0.2 && !hasSpawnedRef.current) {
          startInitialRain();
        }
      },
      { threshold: [0, 0.1, 0.2, 0.5] }
    );
    observer.observe(footerEl);

    // Debounced 200ms resize: rebuild floor & walls, clamp bodies, wake all bodies
    let resizeTimer = null;
    const onResize = () => {
      if (resizeTimer) clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (!engineRef.current) return;
        const nextSize = measureFooter();
        buildBounds(nextSize.width, nextSize.height);

        uidToEntryRef.current.forEach((entry) => {
          const { body, piece } = entry;
          const half = piece.size * 0.45;
          const clampedX = Math.min(nextSize.width - half, Math.max(half, body.position.x));
          const maxY = nextSize.height - 10 - half;
          const clampedY = Math.min(maxY, body.position.y);
          Body.setPosition(body, { x: clampedX, y: clampedY });
          Sleeping.set(body, false);
          entry.lastSlept = false;
          syncTransform(entry);
        });
      }, 200);
    };

    window.addEventListener('resize', onResize);

    return () => {
      observer.disconnect();
      gsap.ticker.remove(onTick);
      window.removeEventListener('resize', onResize);
      if (resizeTimer) clearTimeout(resizeTimer);

      timersRef.current.forEach((t) => clearTimeout(t));
      timersRef.current = [];
      pendingRespawnsRef.current.forEach((r) => clearTimeout(r.timerId));
      pendingRespawnsRef.current = [];

      if (interactiveEl) {
        interactiveEl.removeEventListener('pointerdown', onPointerDown);
        interactiveEl.removeEventListener('pointerup', onPointerUp);
        interactiveEl.removeEventListener('touchstart', onTouchStart);
        interactiveEl.removeEventListener('touchend', onTouchEnd);
      }

      if (mouseConstraint) {
        Composite.remove(engine.world, mouseConstraint);
      }
      Composite.clear(engine.world, false);
      Engine.clear(engine);
      engineRef.current = null;
      bodyToUidRef.current.clear();
      uidToEntryRef.current.clear();
    };
  }, [footerRef, interactiveRef, isMobile, reducedMotion]);

  const staticPieces = useMemo(
    () => (reducedMotion ? pieces.map((p) => ({ ...p, uid: p.id })) : []),
    [pieces, reducedMotion]
  );

  return {
    renderedPieces: reducedMotion ? staticPieces : renderedPieces,
    setPieceRef,
  };
}
