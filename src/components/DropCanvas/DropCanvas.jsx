import { useEffect, useRef } from 'react';
import { useFlavor } from '../../context/FlavorContext';
import './DropCanvas.css';

export default function DropCanvas() {
  const wrapRef = useRef(null);
  const canvasRef = useRef(null);
  const { dropBurstRef, reducedMotion, isMobile } = useFlavor();

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas || reducedMotion) {
      dropBurstRef.current = null;
      return;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const particles = [];
    let rafId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();

    let lastTime = performance.now();

    const tick = (now) => {
      if (document.hidden) {
        rafId = 0;
        return;
      }

      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      ctx.clearRect(0, 0, width, height);

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.age += dt;
        if (p.age >= p.life) {
          particles.splice(i, 1);
          continue;
        }

        // Gravity & air drag
        p.vy += 980 * dt;
        p.vx *= Math.pow(0.985, dt * 60);
        p.vy *= Math.pow(0.992, dt * 60);
        p.x += p.vx * dt;
        p.y += p.vy * dt;

        const t = p.age / p.life;
        const radius = p.radius * (1 - t * 0.72);
        const alpha = t < 0.7 ? 1 : Math.max(0, 1 - (t - 0.7) / 0.3);

        if (radius <= 0.4 || alpha <= 0.01) {
          particles.splice(i, 1);
          continue;
        }

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(p.x, p.y);

        if (p.isTeardrop) {
          const speed = Math.hypot(p.vx, p.vy);
          const angle = Math.atan2(p.vy, p.vx);
          const stretch = Math.min(2.3, 1 + speed / 520);
          ctx.rotate(angle);
          ctx.scale(stretch, 1 / Math.sqrt(stretch));
        }

        // Main liquid drop body
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(0, 0, radius, 0, Math.PI * 2);
        ctx.fill();

        // Crisp white highlight dot
        ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.beginPath();
        ctx.arc(-radius * 0.28, -radius * 0.28, Math.max(1.2, radius * 0.26), 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      }

      if (particles.length > 0) {
        rafId = requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, width, height);
        wrap.classList.remove('is-active');
        rafId = 0;
      }
    };

    const startLoop = () => {
      if (!rafId && !document.hidden && particles.length > 0) {
        wrap.classList.add('is-active');
        lastTime = performance.now();
        rafId = requestAnimationFrame(tick);
      }
    };

    dropBurstRef.current = (x, y, color = '#26B52B', requestedCount, options = null) => {
      if (document.hidden || reducedMotion) return;
      const isTrail = options?.mode === 'trail';
      const baseCount = requestedCount ?? (isTrail ? 5 : isMobile ? 9 : 18);
      const count = isMobile ? Math.max(4, Math.round(baseCount * 0.55)) : baseCount;

      const MAX_PARTICLES = 180;
      if (particles.length > MAX_PARTICLES) {
        particles.splice(0, particles.length - MAX_PARTICLES);
      }

      if (isTrail) {
        const vxBias = Math.max(-360, Math.min(360, (options?.vx || 0) * 0.24));
        const vyBias = Math.max(-360, Math.min(360, (options?.vy || 0) * 0.24));

        for (let i = 0; i < count; i++) {
          const angle = Math.random() * Math.PI * 2;
          const speed = 60 + Math.random() * 145;
          const radius = 3.5 + Math.random() * 4.8;
          particles.push({
            x: x + (Math.random() - 0.5) * 10,
            y: y + (Math.random() - 0.5) * 10,
            vx: vxBias + Math.cos(angle) * speed,
            vy: vyBias + Math.sin(angle) * speed - 40,
            radius,
            color,
            life: 0.36 + Math.random() * 0.24,
            age: 0,
            isTeardrop: Math.random() > 0.3,
          });
        }
      } else {
        for (let i = 0; i < count; i++) {
          // Upward-outward spread
          const angle = -Math.PI + Math.random() * Math.PI * 1.15 - Math.PI * 0.075;
          const speed = 150 + Math.random() * 380;
          const radius = (isMobile ? 4.5 : 5.5) + Math.random() * (isMobile ? 6.5 : 8.5);
          particles.push({
            x: x + (Math.random() - 0.5) * 14,
            y: y + (Math.random() - 0.5) * 10,
            vx: Math.cos(angle) * speed + (Math.random() - 0.5) * 90,
            vy: Math.sin(angle) * speed - 60,
            radius,
            color,
            life: 0.52 + Math.random() * 0.38,
            age: 0,
            isTeardrop: Math.random() > 0.35,
          });
        }
      }

      startLoop();
    };

    const onVisibility = () => {
      if (document.hidden && rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      } else if (!document.hidden && particles.length > 0) {
        startLoop();
      }
    };

    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      dropBurstRef.current = null;
      wrap.classList.remove('is-active');
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibility);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [dropBurstRef, isMobile, reducedMotion]);

  return (
    <>
      <svg className="drop-goo-defs" aria-hidden="true">
        <defs>
          <filter id="fokus-drop-goo">
            <feGaussianBlur in="SourceGraphic" stdDeviation="6" result="blur" />
            <feColorMatrix
              in="blur"
              mode="matrix"
              values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9"
              result="goo"
            />
            <feComposite in="SourceGraphic" in2="goo" operator="atop" />
          </filter>
        </defs>
      </svg>
      <div ref={wrapRef} className="drop-canvas-wrap" aria-hidden="true">
        <canvas ref={canvasRef} className="drop-canvas" data-testid="drop-canvas" />
      </div>
    </>
  );
}
