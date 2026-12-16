import React, { useEffect, useRef, useMemo } from 'react';

const BULB_COLORS = ['#ef4444', '#22c55e', '#fbbf24', '#f8fafc'];

function drawCrystal(ctx, x, y, r, rot, alpha) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.shadowColor = 'rgba(56, 130, 195, 0.55)';
  ctx.shadowBlur = 5;
  ctx.strokeStyle = `rgba(245, 252, 255, ${alpha})`;
  ctx.lineWidth = Math.max(1.15, r * 0.22);
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -r);
    ctx.moveTo(0, -r * 0.55);
    ctx.lineTo(r * 0.28, -r * 0.8);
    ctx.moveTo(0, -r * 0.55);
    ctx.lineTo(-r * 0.28, -r * 0.8);
    ctx.stroke();
  }
  ctx.restore();
}

export default function ChristmasModeOverlay({ active }) {
  const canvasRef = useRef(null);
  const windTargetRef = useRef(0);

  const bulbs = useMemo(
    () =>
      Array.from({ length: 30 }, (_, i) => {
        // Gentle scalloped droop along each swag of 5 bulbs
        const posInSwag = i % 5;
        const swagDrops = [3, 8, 11, 8, 3];
        return {
          id: i,
          color: BULB_COLORS[i % BULB_COLORS.length],
          delay: ((i * 0.31) % 2.2).toFixed(2) + 's',
          dur: (1.8 + (i % 4) * 0.45).toFixed(2) + 's',
          drop: swagDrops[posInSwag]
        };
      }),
    []
  );

  useEffect(() => {
    if (!active) return;

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let wind = 0.24;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const flakeCount = reducedMotion ? 26 : Math.min(115, Math.max(68, Math.floor(width / 15)));
    const flakes = Array.from({ length: flakeCount }, (_, idx) => {
      // 0: distant white dot, 1: medium snow dot, 2: 6-point crystal, 3: warm golden bokeh sparkle
      const layer = idx % 14 === 0 ? 3 : idx % 8 === 0 ? 2 : idx % 3 === 0 ? 1 : 0;
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        r:
          layer === 2
            ? 5.2 + Math.random() * 3.6
            : layer === 3
              ? 2.2 + Math.random() * 2.0
              : layer === 1
                ? 2.4 + Math.random() * 2.2
                : 1.1 + Math.random() * 1.5,
        vy:
          layer === 2
            ? 0.9 + Math.random() * 0.75
            : layer === 3
              ? 0.45 + Math.random() * 0.45
              : layer === 1
                ? 0.7 + Math.random() * 0.75
                : 0.4 + Math.random() * 0.55,
        vx: (Math.random() - 0.5) * 0.45,
        phase: Math.random() * Math.PI * 2,
        rot: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 0.02,
        alpha:
          layer === 2
            ? 0.65 + Math.random() * 0.25
            : layer === 3
              ? 0.38 + Math.random() * 0.35
              : layer === 1
                ? 0.5 + Math.random() * 0.38
                : 0.28 + Math.random() * 0.34,
        layer
      };
    });

    const onMouseMove = (e) => {
      const norm = (e.clientX / Math.max(1, width) - 0.5) * 2;
      windTargetRef.current = norm * 0.85;
    };

    window.addEventListener('resize', resize);
    window.addEventListener('mousemove', onMouseMove, { passive: true });

    const renderFrame = () => {
      ctx.clearRect(0, 0, width, height);
      wind += (windTargetRef.current - wind) * 0.032;

      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        if (!reducedMotion) {
          f.phase += 0.018;
          f.y += f.vy;
          f.x += f.vx + wind * (f.layer === 3 ? 0.5 : (f.layer + 1) * 0.42) + Math.sin(f.phase) * (0.3 + f.layer * 0.14);
          f.rot += f.vr;

          if (f.y > height + 18) {
            f.y = -16;
            f.x = Math.random() * width;
          }
          if (f.x > width + 20) f.x = -16;
          if (f.x < -20) f.x = width + 16;
        }

        if (f.layer === 2) {
          drawCrystal(ctx, f.x, f.y, f.r, f.rot, f.alpha);
        } else if (f.layer === 3) {
          // Subtle twinkling warm Christmas gold dust
          const twinkle = 0.55 + 0.45 * Math.sin(f.phase * 2.1);
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(253, 224, 71, ${f.alpha * twinkle})`;
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(248, 252, 255, ${f.alpha})`;
          ctx.fill();
          if (f.layer === 1) {
            ctx.strokeStyle = `rgba(125, 185, 232, ${f.alpha * 0.52})`;
            ctx.lineWidth = 0.75;
            ctx.stroke();
          }
        }
      }

      if (!reducedMotion) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    renderFrame();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('mousemove', onMouseMove);
    };
  }, [active]);

  if (!active) return null;

  return (
    <div className="xmas-overlay" aria-hidden="true">
      {/* Festive Candy-Cane Micro-Stripe at very top edge */}
      <div className="xmas-candy-stripe" />

      {/* Subtle Frost Vignette & Cozy Corner Snowdrifts */}
      <div className="xmas-frost-vignette" />
      <div className="xmas-snowdrift-left" />
      <div className="xmas-snowdrift-right" />

      {/* Scalloped Evergreen Pine Garland + Twinkling Red/Green/Gold/White Bulbs */}
      <div className="xmas-garland-wrap">
        <svg className="xmas-garland-svg" viewBox="0 0 1200 28" preserveAspectRatio="none">
          <path
            d="M0,2 Q100,24 200,4 Q300,24 400,4 Q500,24 600,4 Q700,24 800,4 Q900,24 1000,4 Q1100,24 1200,2"
            fill="none"
            stroke="#166534"
            strokeWidth="5"
            strokeLinecap="round"
            opacity="0.82"
          />
          <path
            d="M0,2 Q100,24 200,4 Q300,24 400,4 Q500,24 600,4 Q700,24 800,4 Q900,24 1000,4 Q1100,24 1200,2"
            fill="none"
            stroke="#22c55e"
            strokeWidth="2"
            strokeDasharray="6 8"
            opacity="0.65"
          />
        </svg>
        <div className="xmas-lights-bar">
          {bulbs.map((b) => (
            <span
              key={b.id}
              className="xmas-bulb"
              style={{
                '--bulb-color': b.color,
                '--bulb-delay': b.delay,
                '--bulb-dur': b.dur,
                '--bulb-drop': `${b.drop}px`
              }}
            />
          ))}
        </div>
      </div>

      {/* 60fps Multi-Depth Snowflakes, Crystals & Warm Gold Sparkles */}
      <canvas ref={canvasRef} className="xmas-snow-canvas" />
    </div>
  );
}
