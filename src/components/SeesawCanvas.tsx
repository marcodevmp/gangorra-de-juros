import React, { useEffect, useRef } from 'react';
import { ECONOMY_CONFIG } from '../engine/economyConfig';

interface SeesawCanvasProps {
  targetAngleNorm: number;
  disequilibrium: number;
  realRate: number;
  inflation: number;
  gdpGrowth: number;
  debtToGdp: number;
  stance: string;
}

/**
 * SeesawCanvas
 * Renderiza "A Gangorra Econômica" em 60fps via HTML5 Canvas + requestAnimationFrame,
 * preenchendo dinamicamente o espaço disponível da coluna sem gerar scroll.
 */
export const SeesawCanvas: React.FC<SeesawCanvasProps> = ({
  targetAngleNorm,
  disequilibrium,
  realRate,
  inflation,
  gdpGrowth,
  debtToGdp,
  stance,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const simParamsRef = useRef({
    targetAngleNorm,
    disequilibrium,
    realRate,
    inflation,
    gdpGrowth,
    debtToGdp,
    stance,
  });

  useEffect(() => {
    simParamsRef.current = {
      targetAngleNorm,
      disequilibrium,
      realRate,
      inflation,
      gdpGrowth,
      debtToGdp,
      stance,
    };
  }, [targetAngleNorm, disequilibrium, realRate, inflation, gdpGrowth, debtToGdp, stance]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = container.clientWidth;
    let height = container.clientHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      if (!container || !canvas) return;
      width = Math.max(260, container.clientWidth);
      height = Math.max(155, container.clientHeight);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    let currentAngle = simParamsRef.current.targetAngleNorm * 0.34;
    let angularVelocity = 0;
    let elapsed = 0;
    let lastTime = performance.now();
    let rafId = 0;

    const renderFrame = (now: number) => {
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
      elapsed += dt;

      const params = simParamsRef.current;
      const maxRad = 0.33;
      const targetRad = params.targetAngleNorm * maxRad;

      if (reducedMotion) {
        currentAngle = targetRad;
      } else {
        const stiffness = 28;
        const damping = 7.5;
        const force = (targetRad - currentAngle) * stiffness;
        angularVelocity += (force - angularVelocity * damping) * dt;
        currentAngle += angularVelocity * dt;
      }

      let shakeX = 0;
      let shakeY = 0;
      if (!reducedMotion && params.disequilibrium > 0.68) {
        const intensity = (params.disequilibrium - 0.68) * 4.8;
        shakeX = Math.sin(elapsed * 42) * intensity;
        shakeY = Math.cos(elapsed * 37) * (intensity * 0.5);
      }

      const rStar = ECONOMY_CONFIG.NEUTRAL_REAL_RATE;
      let accentColor = '#F59E0B';
      let zoneLabel = 'INFLAÇÃO ELEVADA';

      if (params.realRate < rStar - 0.5) {
        zoneLabel = 'ESTÍMULO / PRESSÃO';
        accentColor = params.realRate < 0 || params.inflation > 8.5 ? '#EF4444' : '#F59E0B';
      } else if (params.realRate > rStar + 0.5) {
        zoneLabel = 'APERTO MONETÁRIO';
        accentColor = params.gdpGrowth < -1.0 || params.realRate > rStar + 4.5 ? '#EF4444' : '#F59E0B';
      } else if (params.inflation <= 5.0 && params.inflation >= 2.0) {
        zoneLabel = 'EQUILÍBRIO';
        accentColor = '#10B981';
      } else {
        zoneLabel = 'INFLAÇÃO ELEVADA';
        accentColor = params.inflation > 8.5 ? '#EF4444' : '#F59E0B';
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, width, height);

      // Grade de coordenadas sutil
      ctx.strokeStyle = 'rgba(30, 41, 59, 0.5)';
      ctx.lineWidth = 1;
      const gridStep = 36;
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

      const cx = width * 0.5 + shakeX;
      const pivotY = height * 0.68 + shakeY;
      const beamHalf = Math.min(width * 0.38, 175);

      // Arco medidor acima do pivô
      const arcRadius = Math.min(height * 0.32, beamHalf * 0.46, 68);
      ctx.save();
      ctx.translate(cx, pivotY);

      ctx.beginPath();
      ctx.arc(0, 0, arcRadius, Math.PI + 0.35, -0.35, false);
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, arcRadius, -Math.PI / 2 - 0.24, -Math.PI / 2 + 0.24, false);
      ctx.strokeStyle = 'rgba(16, 185, 129, 0.55)';
      ctx.lineWidth = 5;
      ctx.stroke();

      const pointerAngle = -Math.PI / 2 + currentAngle * 1.45;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(pointerAngle) * (arcRadius - 6), Math.sin(pointerAngle) * (arcRadius - 6));
      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.fillStyle = '#94A3B8';
      ctx.font = '600 12px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`Juro Neutro: ${ECONOMY_CONFIG.NEUTRAL_REAL_RATE.toFixed(1).replace('.', ',')}%`, 0, -arcRadius - 8);
      ctx.restore();

      // Base / Fulcro
      const baseHeight = Math.min(height * 0.22, 46);
      ctx.beginPath();
      ctx.moveTo(cx, pivotY + 5);
      ctx.lineTo(cx - 22, pivotY + baseHeight);
      ctx.lineTo(cx + 22, pivotY + baseHeight);
      ctx.closePath();
      ctx.fillStyle = '#162033';
      ctx.fill();
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(cx - beamHalf * 0.85, pivotY + baseHeight);
      ctx.lineTo(cx + beamHalf * 0.85, pivotY + baseHeight);
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Viga rotativa
      ctx.save();
      ctx.translate(cx, pivotY);
      ctx.rotate(currentAngle);

      ctx.beginPath();
      ctx.roundRect(-beamHalf, -4.5, beamHalf * 2, 9, 4.5);
      ctx.fillStyle = '#1E293B';
      ctx.fill();
      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 1.8;
      ctx.stroke();

      const leftX = -beamHalf + 24;
      const rightX = beamHalf - 24;
      const leftLoad = Math.max(
        0.2,
        Math.min(1, (params.gdpGrowth + 3) / 9 + (params.realRate < 4.5 ? (4.5 - params.realRate) * 0.06 : 0))
      );
      const rightLoad = Math.max(
        0.2,
        Math.min(1, (params.realRate + 2) / 12 + (1 - Math.min(1, params.inflation / 16)) * 0.25)
      );

      const drawWeightPan = (
        px: number,
        loadNorm: number,
        title: string,
        sideColor: string
      ) => {
        ctx.beginPath();
        ctx.moveTo(px - 20, -5);
        ctx.lineTo(px + 20, -5);
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 2;
        ctx.stroke();

        const blockCount = 3;
        const activeBlocks = Math.max(1, Math.round(loadNorm * blockCount));
        const blockW = 36;
        const blockH = 8;
        for (let b = 0; b < blockCount; b++) {
          const by = -16 - b * (blockH + 3);
          const active = b < activeBlocks;
          ctx.beginPath();
          ctx.roundRect(px - blockW / 2, by, blockW, blockH, 2);
          ctx.fillStyle = active ? sideColor : 'rgba(30, 41, 59, 0.45)';
          ctx.fill();
        }

        ctx.fillStyle = '#E2E8F0';
        ctx.font = '600 13px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(title, px, -54);
      };

      const leftColor = params.targetAngleNorm < -0.35 ? '#F59E0B' : '#38BDF8';
      const rightColor = params.targetAngleNorm > 0.35 ? '#EF4444' : '#10B981';

      drawWeightPan(leftX, leftLoad, 'Estímulo', leftColor);
      drawWeightPan(rightX, rightLoad, 'Estabilidade', rightColor);

      ctx.restore();

      // Eixo Central
      ctx.beginPath();
      ctx.arc(cx, pivotY, 8, 0, Math.PI * 2);
      ctx.fillStyle = '#0B1120';
      ctx.fill();
      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 2.8;
      ctx.stroke();

      // Status superior direto
      ctx.fillStyle = accentColor;
      ctx.font = '600 13px "IBM Plex Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText(zoneLabel, 14, 22);

      ctx.fillStyle = '#94A3B8';
      ctx.font = '500 13px "IBM Plex Mono", monospace';
      ctx.textAlign = 'right';
      ctx.fillText(
        `PIB ${params.gdpGrowth >= 0 ? '+' : ''}${params.gdpGrowth.toFixed(1).replace('.', ',')}% · Inflação ${params.inflation.toFixed(1).replace('.', ',')}%`,
        width - 14,
        22
      );

      ctx.restore();
      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full min-h-[160px] rounded-lg bg-[#090E1A] border border-slate-800/90 overflow-hidden"
    >
      <canvas
        ref={canvasRef}
        aria-label="Simulação física da Gangorra Econômica"
        className="block w-full h-full"
      />
    </div>
  );
};
