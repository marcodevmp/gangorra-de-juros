import React, { useEffect, useRef, useState } from 'react';

export interface IndicatorGaugeConfig {
  min: number;
  max: number;
  idealRange: [number, number];
  dangerLowEnd?: number; // tudo abaixo disso é zona de Game Over
  dangerHighStart?: number; // tudo acima disso é zona de Game Over
}

interface IndicatorSparklineProps {
  label: string;
  value: number;
  delta: number;
  unit: string;
  decimals?: number;
  series: number[];
  statusText: string;
  statusTone: 'emerald' | 'amber' | 'crimson' | 'neutral';
  targetBand?: [number, number];
  referenceText: string;
  gauge: IndicatorGaugeConfig;
}

function useAnimatedNumber(target: number, durationMs: number = 280): number {
  const [display, setDisplay] = useState(target);
  const prevRef = useRef(target);

  useEffect(() => {
    const startVal = prevRef.current;
    const diff = target - startVal;
    if (Math.abs(diff) < 0.001) {
      setDisplay(target);
      prevRef.current = target;
      return;
    }

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) {
      setDisplay(target);
      prevRef.current = target;
      return;
    }

    const startTime = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      const progress = Math.min(1, (now - startTime) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(startVal + diff * eased);
      if (progress < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        prevRef.current = target;
      }
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, durationMs]);

  return display;
}

export const IndicatorSparkline: React.FC<IndicatorSparklineProps> = ({
  label,
  value,
  delta,
  unit,
  decimals = 2,
  series,
  statusText,
  statusTone,
  targetBand,
  referenceText,
  gauge,
}) => {
  const animatedValue = useAnimatedNumber(value);

  const toneColorMap = {
    emerald: { text: 'text-emerald-400', stroke: '#10B981', fill: 'rgba(16, 185, 129, 0.14)' },
    amber: { text: 'text-amber-400', stroke: '#F59E0B', fill: 'rgba(245, 158, 11, 0.14)' },
    crimson: { text: 'text-red-400', stroke: '#EF4444', fill: 'rgba(239, 68, 68, 0.16)' },
    neutral: { text: 'text-slate-300', stroke: '#94A3B8', fill: 'rgba(148, 163, 184, 0.12)' },
  }[statusTone];

  // Sparkline SVG
  const w = 104;
  const h = 34;
  const pad = 3;

  const allValues = targetBand ? [...series, targetBand[0], targetBand[1]] : series;
  const minVal = Math.min(...allValues);
  const maxVal = Math.max(...allValues);
  const range = Math.max(0.5, maxVal - minVal);

  const toY = (v: number) => h - pad - ((v - minVal) / range) * (h - pad * 2);

  const points = series.map((v, idx) => {
    const x = series.length === 1 ? w / 2 : (idx / (series.length - 1)) * (w - pad * 2) + pad;
    const y = toY(v);
    return { x, y };
  });

  const linePath = points
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');

  const areaPath =
    points.length > 1
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${h} L ${points[0].x.toFixed(1)} ${h} Z`
      : '';

  const formattedVal = animatedValue.toFixed(decimals).replace('.', ',');
  const isZeroDelta = Math.abs(delta) < 0.005;
  const formattedDelta = isZeroDelta
    ? `(${(0).toFixed(decimals).replace('.', ',')})`
    : `(${delta > 0 ? '+' : ''}${delta.toFixed(decimals).replace('.', ',')})`;

  // Cálculos da barra de progresso Meta / Perigo
  const gaugeSpan = Math.max(1, gauge.max - gauge.min);
  const toPct = (v: number) =>
    Math.max(0, Math.min(100, ((v - gauge.min) / gaugeSpan) * 100));

  const idealLeftPct = toPct(gauge.idealRange[0]);
  const idealWidthPct = Math.max(2, toPct(gauge.idealRange[1]) - idealLeftPct);

  const dangerLowWidthPct =
    gauge.dangerLowEnd !== undefined ? toPct(gauge.dangerLowEnd) : 0;
  const dangerHighLeftPct =
    gauge.dangerHighStart !== undefined ? toPct(gauge.dangerHighStart) : 100;
  const dangerHighWidthPct =
    gauge.dangerHighStart !== undefined ? Math.max(0, 100 - dangerHighLeftPct) : 0;

  const markerPct = Math.max(1, Math.min(99, toPct(value)));

  return (
    <div className="rounded-xl bg-[#0F172A] border border-slate-800 px-3.5 py-2.5 flex flex-col justify-between gap-2 min-h-0">
      {/* Linha superior: Nome + Status à esquerda, Sparkline à direita */}
      <div className="flex items-center justify-between gap-3 min-w-0">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-[14.5px]">
            <span className="font-semibold text-slate-200 truncate">{label}</span>
            <span className="text-slate-600" aria-hidden="true">·</span>
            <span className={`font-mono text-[13.5px] font-medium shrink-0 ${toneColorMap.text}`}>
              {statusText}
            </span>
          </div>

          <div className="flex items-baseline gap-2 mt-1">
            <div className="font-mono text-[23px] leading-none font-bold text-slate-50 tabular-nums">
              {formattedVal}
              <span className="text-[13.5px] font-medium text-slate-400 ml-1">{unit}</span>
            </div>
            <div className="font-mono text-[13.5px] tabular-nums text-slate-400">
              {formattedDelta}
            </div>
          </div>
        </div>

        {/* Sparkline compacto */}
        <div className="w-[100px] sm:w-[112px] h-[40px] shrink-0 bg-[#090E1A] rounded-md border border-slate-800/80 overflow-hidden">
          <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-full" preserveAspectRatio="none">
            {targetBand && (
              <rect
                x={0}
                y={toY(targetBand[1])}
                width={w}
                height={Math.max(2, toY(targetBand[0]) - toY(targetBand[1]))}
                fill="rgba(16, 185, 129, 0.12)"
              />
            )}
            {areaPath && <path d={areaPath} fill={toneColorMap.fill} />}
            {points.length > 1 && (
              <path
                d={linePath}
                fill="none"
                stroke={toneColorMap.stroke}
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
            {points.length > 0 && (
              <circle
                cx={points[points.length - 1].x}
                cy={points[points.length - 1].y}
                r="2.8"
                fill={toneColorMap.stroke}
              />
            )}
          </svg>
        </div>
      </div>

      {/* Barra visual de Meta (verde) e Perigo (vermelho) + marcador */}
      <div className="space-y-1.5">
        <div className="relative h-2 w-full rounded-full bg-slate-800/90">
          {dangerLowWidthPct > 0 && (
            <div
              className="absolute inset-y-0 left-0 rounded-l-full bg-red-500/60"
              style={{ width: `${dangerLowWidthPct}%` }}
            />
          )}
          {dangerHighWidthPct > 0 && (
            <div
              className="absolute inset-y-0 rounded-r-full bg-red-500/60"
              style={{
                left: `${dangerHighLeftPct}%`,
                width: `${dangerHighWidthPct}%`,
              }}
            />
          )}
          <div
            className="absolute inset-y-0 bg-emerald-500/55 rounded-full"
            style={{
              left: `${idealLeftPct}%`,
              width: `${idealWidthPct}%`,
            }}
          />
          {/* Marcador da posição atual */}
          <div
            className="absolute -top-[3px] w-2 h-3.5 rounded-sm bg-slate-50 border border-slate-950 shadow-sm transition-all duration-200"
            style={{ left: `calc(${markerPct}% - 4px)` }}
          />
        </div>

        <div className="text-[13px] leading-tight text-slate-400 truncate">
          {referenceText}
        </div>
      </div>
    </div>
  );
};
