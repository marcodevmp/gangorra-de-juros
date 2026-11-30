import React, { useEffect, useRef } from 'react';
import { ScenarioId } from '../engine/economyConfig';

interface MenuBackdropCanvasProps {
  selectedScenario: ScenarioId;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * MenuBackdropCanvas
 * Fundo vivo em tela cheia (100vw x 100vh) para a Tela Título:
 * - Gangorra Monumental Animada que inclina fisicamente em tempo real ao trocar de cenário
 * - Iluminação ambiental dinâmica (Esmeralda no Fácil, Âmbar no Normal, Carmesim no Difícil)
 * - Partículas flutuantes sutis e linhas de gráfico macroeconômico pulsando ao fundo
 */
export const MenuBackdropCanvas: React.FC<MenuBackdropCanvasProps> = ({
  selectedScenario,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const scenarioRef = useRef<ScenarioId>(selectedScenario);

  useEffect(() => {
    scenarioRef.current = selectedScenario;
  }, [selectedScenario]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
    };

    resize();
    window.addEventListener('resize', resize);

    // Partículas flutuantes sutis
    const particles: Particle[] = Array.from({ length: 34 }, (_, i) => ({
      x: ((i * 97) % 100) / 100,
      y: ((i * 53) % 100) / 100,
      vx: ((i % 5) - 2) * 0.004,
      vy: -0.006 - (i % 4) * 0.003,
      r: 1.2 + (i % 3) * 0.7,
      alpha: 0.14 + (i % 4) * 0.07,
    }));

    // Estado interpolado da física e iluminação
    let currentAngle = 0;
    let angularVelocity = 0;
    let colorR = 16;
    let colorG = 185;
    let colorB = 129;
    let elapsed = 0;
    let lastTime = performance.now();
    let rafId = 0;

    const getScenarioTarget = (id: ScenarioId) => {
      if (id === 'equilibrium') {
        return { angle: -0.035, rgb: [16, 185, 129] as const, wobble: 0.014 };
      }
      if (id === 'inflation_pressure') {
        return { angle: -0.2, rgb: [245, 158, 11] as const, wobble: 0.024 };
      }
      return { angle: 0.27, rgb: [239, 68, 68] as const, wobble: 0.038 };
    };

    const draw = (now: number) => {
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
      elapsed += dt;

      const target = getScenarioTarget(scenarioRef.current);
      const sway = reducedMotion ? 0 : Math.sin(elapsed * 1.15) * target.wobble;
      const targetAngle = target.angle + sway;

      if (reducedMotion) {
        currentAngle = targetAngle;
      } else {
        const stiffness = 18;
        const damping = 5.4;
        const force = (targetAngle - currentAngle) * stiffness;
        angularVelocity += (force - angularVelocity * damping) * dt;
        currentAngle += angularVelocity * dt;
      }

      const colorBlend = Math.min(1, dt * 4.5);
      colorR = lerp(colorR, target.rgb[0], colorBlend);
      colorG = lerp(colorG, target.rgb[1], colorBlend);
      colorB = lerp(colorB, target.rgb[2], colorBlend);

      const accentRgba = (a: number) =>
        `rgba(${Math.round(colorR)}, ${Math.round(colorG)}, ${Math.round(colorB)}, ${a})`;

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, width, height);

      // 1. Iluminação ambiental radial reativa ao cenário
      const glowX = width * 0.5;
      const glowY = height * 0.42;
      const glowRadius = Math.max(width, height) * 0.65;
      const bgGlow = ctx.createRadialGradient(glowX, glowY, 10, glowX, glowY, glowRadius);
      bgGlow.addColorStop(0, accentRgba(0.16));
      bgGlow.addColorStop(0.48, accentRgba(0.055));
      bgGlow.addColorStop(1, 'rgba(11, 17, 32, 0)');
      ctx.fillStyle = bgGlow;
      ctx.fillRect(0, 0, width, height);

      // 2. Grade arquitetônica sutil
      ctx.strokeStyle = 'rgba(30, 41, 59, 0.35)';
      ctx.lineWidth = 1;
      const gridStep = 64;
      for (let x = gridStep; x < width; x += gridStep) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }
      for (let y = gridStep; y < height; y += gridStep) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }

      // 3. Linhas de gráfico macroeconômico pulsando discretamente ao fundo
      const drawPulseCurve = (
        baseYRatio: number,
        amp: number,
        freq: number,
        phase: number,
        alpha: number
      ) => {
        ctx.beginPath();
        const steps = 48;
        for (let i = 0; i <= steps; i++) {
          const px = (i / steps) * width;
          const tNorm = i / steps;
          const wave =
            Math.sin(tNorm * freq + elapsed * 0.55 + phase) * amp +
            Math.cos(tNorm * freq * 1.7 - elapsed * 0.35) * (amp * 0.45);
          const py = height * baseYRatio + wave;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.strokeStyle = accentRgba(alpha);
        ctx.lineWidth = 1.6;
        ctx.stroke();
      };

      const pulseFactor = reducedMotion ? 1 : 0.8 + Math.sin(elapsed * 1.6) * 0.2;
      drawPulseCurve(0.28, 22, 6.2, 0.4, 0.12 * pulseFactor);
      drawPulseCurve(0.76, 18, 5.1, 2.2, 0.09 * pulseFactor);

      // 4. Gangorra Monumental Animada centralizada no fundo
      const cx = width * 0.5;
      const pivotY = height * 0.5;
      const beamHalf = Math.min(width * 0.42, 460);

      // Arco de calibração monumental atrás do pivô
      const arcR = Math.min(beamHalf * 0.48, height * 0.28);
      ctx.save();
      ctx.translate(cx, pivotY);
      ctx.beginPath();
      ctx.arc(0, 0, arcR, Math.PI + 0.3, -0.3, false);
      ctx.strokeStyle = 'rgba(51, 65, 85, 0.36)';
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, arcR * 0.84, -Math.PI / 2 - 0.35, -Math.PI / 2 + 0.35, false);
      ctx.strokeStyle = accentRgba(0.32);
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.restore();

      // Fulcro monumental translúcido
      const baseH = Math.min(height * 0.24, 155);
      ctx.beginPath();
      ctx.moveTo(cx, pivotY + 10);
      ctx.lineTo(cx - 54, pivotY + baseH);
      ctx.lineTo(cx + 54, pivotY + baseH);
      ctx.closePath();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.62)';
      ctx.fill();
      ctx.strokeStyle = accentRgba(0.34);
      ctx.lineWidth = 2;
      ctx.stroke();

      // Viga monumental rotativa
      ctx.save();
      ctx.translate(cx, pivotY);
      ctx.rotate(currentAngle);

      // Brilho da viga
      ctx.beginPath();
      ctx.roundRect(-beamHalf, -7, beamHalf * 2, 14, 7);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.fill();
      ctx.strokeStyle = accentRgba(0.65);
      ctx.lineWidth = 2.4;
      ctx.stroke();

      // Pesos monumentais nos pratos (silhuetas minimalistas)
      const drawMonumentWeight = (px: number, blocks: number, alignLeft: boolean) => {
        ctx.beginPath();
        ctx.moveTo(px - 44, -8);
        ctx.lineTo(px + 44, -8);
        ctx.strokeStyle = 'rgba(100, 116, 139, 0.55)';
        ctx.lineWidth = 2.5;
        ctx.stroke();

        for (let b = 0; b < blocks; b++) {
          const bw = 72 - b * 8;
          const bh = 14;
          const by = -26 - b * (bh + 5);
          ctx.beginPath();
          ctx.roundRect(px - bw / 2, by, bw, bh, 3);
          ctx.fillStyle = alignLeft
            ? 'rgba(56, 189, 248, 0.22)'
            : accentRgba(0.24);
          ctx.fill();
          ctx.strokeStyle = alignLeft
            ? 'rgba(56, 189, 248, 0.42)'
            : accentRgba(0.45);
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }
      };

      const leftBlocks = scenarioRef.current === 'inflation_pressure' ? 4 : 3;
      const rightBlocks = scenarioRef.current === 'stagflation_fiscal' ? 4 : 3;
      drawMonumentWeight(-beamHalf + 58, leftBlocks, true);
      drawMonumentWeight(beamHalf - 58, rightBlocks, false);

      ctx.restore();

      // Eixo central luminoso
      ctx.beginPath();
      ctx.arc(cx, pivotY, 14, 0, Math.PI * 2);
      ctx.fillStyle = '#0B1120';
      ctx.fill();
      ctx.strokeStyle = accentRgba(0.85);
      ctx.lineWidth = 3.5;
      ctx.stroke();

      // 5. Partículas flutuantes sutis
      particles.forEach((p) => {
        if (!reducedMotion) {
          p.x = (p.x + p.vx * dt + 1) % 1;
          p.y = (p.y + p.vy * dt + 1) % 1;
        }
        ctx.beginPath();
        ctx.arc(p.x * width, p.y * height, p.r, 0, Math.PI * 2);
        ctx.fillStyle = accentRgba(p.alpha);
        ctx.fill();
      });

      ctx.restore();
      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 w-screen h-screen pointer-events-none z-0"
    />
  );
};
