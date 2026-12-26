import { useEffect, useRef } from "react";

function createParticle(w, h, type, colorA, colorB) {
  const upTypes = new Set(["embers", "bubbles", "wisps", "dragon_orbs", "fireflies", "pearl_motes"]);
  const fallTypes = new Set(["snow", "sakura", "leaves", "shards"]);
  return {
    x: Math.random() * w,
    y: Math.random() * h,
    vx:
      type === "wind" || type === "dark_slash"
        ? 2.2 + Math.random() * 2.4
        : (Math.random() - 0.5) * 1.1,
    vy: upTypes.has(type)
      ? -(0.6 + Math.random() * 1.5)
      : fallTypes.has(type)
        ? 0.6 + Math.random() * 1.3
        : (Math.random() - 0.5) * 1.0,
    size: 2.2 + Math.random() * 4.5,
    alpha: 0.35 + Math.random() * 0.55,
    phase: Math.random() * Math.PI * 2,
    color: Math.random() > 0.45 ? colorA : colorB,
  };
}

/**
 * 60fps Elemental VFX Canvas Overlay (pure React hooks, zero dependencies).
 * Renders type-authentic animated particles + click shockwaves over anime key art.
 */
export function ElementalCanvas({
  particleType = "embers",
  colorA = "#ef4444",
  colorB = "#f59e0b",
  burstKey = 0,
}) {
  const canvasRef = useRef(null);
  const particlesRef = useRef([]);
  const shockwavesRef = useRef([]);

  useEffect(() => {
    if (burstKey > 0) {
      const canvas = canvasRef.current;
      const cx = (canvas?.width || 600) * 0.3;
      const cy = (canvas?.height || 200) * 0.5;
      shockwavesRef.current.push({ x: cx, y: cy, r: 10, maxR: 280, alpha: 0.9, color: colorB });
      for (let i = 0; i < 18; i += 1) {
        const ang = (Math.PI * 2 * i) / 18;
        const speed = 3 + Math.random() * 4;
        particlesRef.current.push({
          x: cx,
          y: cy,
          vx: Math.cos(ang) * speed,
          vy: Math.sin(ang) * speed,
          size: 3 + Math.random() * 4,
          alpha: 1,
          phase: 0,
          life: 48,
          color: i % 2 === 0 ? colorA : colorB,
        });
      }
    }
  }, [burstKey, colorA, colorB]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const prefersReduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    if (prefersReduced) return undefined;

    const ctx = canvas.getContext("2d");
    let frameId = null;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.floor(rect.width));
      canvas.height = Math.max(1, Math.floor(rect.height));
    };
    resize();
    window.addEventListener("resize", resize);

    particlesRef.current = Array.from({ length: 34 }, () =>
      createParticle(canvas.width, canvas.height, particleType, colorA, colorB)
    );

    let tick = 0;
    const render = () => {
      tick += 1;
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      // Draw shockwave rings on Power Charge
      shockwavesRef.current = shockwavesRef.current.filter((sw) => sw.alpha > 0.03);
      for (const sw of shockwavesRef.current) {
        sw.r += 9;
        sw.alpha *= 0.92;
        ctx.save();
        ctx.globalAlpha = sw.alpha;
        ctx.strokeStyle = sw.color;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Draw subtle lightning forks for Electric mode
      if (particleType === "lightning" && tick % 24 < 3) {
        ctx.save();
        ctx.strokeStyle = colorA;
        ctx.shadowColor = colorB;
        ctx.shadowBlur = 10;
        ctx.lineWidth = 2;
        ctx.globalAlpha = 0.7;
        let lx = Math.random() * w;
        let ly = 0;
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        for (let s = 0; s < 5; s += 1) {
          lx += (Math.random() - 0.5) * 44;
          ly += h / 5;
          ctx.lineTo(lx, ly);
        }
        ctx.stroke();
        ctx.restore();
      }

      // Update & draw particles
      const list = particlesRef.current;
      for (let i = list.length - 1; i >= 0; i -= 1) {
        const p = list[i];
        p.x += p.vx + Math.sin(tick * 0.04 + p.phase) * 0.45;
        p.y += p.vy;

        if (typeof p.life === "number") {
          p.life -= 1;
          p.alpha = Math.max(0, p.life / 48);
          if (p.life <= 0) {
            list.splice(i, 1);
            continue;
          }
        } else {
          if (p.y < -12) p.y = h + 8;
          if (p.y > h + 12) p.y = -8;
          if (p.x < -12) p.x = w + 8;
          if (p.x > w + 12) p.x = -8;
        }

        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;
        ctx.strokeStyle = p.color;

        if (particleType === "sakura" || particleType === "leaves") {
          ctx.translate(p.x, p.y);
          ctx.rotate(tick * 0.03 + p.phase);
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size * 1.4, p.size * 0.65, 0, 0, Math.PI * 2);
          ctx.fill();
        } else if (particleType === "wind" || particleType === "dark_slash") {
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - p.vx * 11, p.y - p.vy * 4);
          ctx.stroke();
        } else if (particleType === "ripples" || particleType === "bubbles") {
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 1.2, 0, Math.PI * 2);
          ctx.stroke();
        } else if (particleType === "impacts" || particleType === "steel_glints") {
          ctx.translate(p.x, p.y);
          ctx.rotate(Math.PI / 4);
          ctx.fillRect(-p.size * 0.7, -p.size * 0.7, p.size * 1.4, p.size * 1.4);
        } else {
          ctx.shadowColor = p.color;
          ctx.shadowBlur = 8;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      frameId = requestAnimationFrame(render);
    };

    frameId = requestAnimationFrame(render);
    return () => {
      window.removeEventListener("resize", resize);
      if (frameId !== null) cancelAnimationFrame(frameId);
    };
  }, [particleType, colorA, colorB]);

  return <canvas ref={canvasRef} className="elemental-canvas" aria-hidden="true" />;
}
