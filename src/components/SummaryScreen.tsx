import React from 'react';
import { RotateCcw, Home, Award, AlertOctagon, Lightbulb } from 'lucide-react';
import { SCENARIOS } from '../engine/economyConfig';
import { EvaluationResult, SimulationState } from '../engine/economyEngine';

interface SummaryScreenProps {
  state: SimulationState;
  evaluation: EvaluationResult;
  onRestartScenario: () => void;
  onBackToMenu: () => void;
}

export const SummaryScreen: React.FC<SummaryScreenProps> = ({
  state,
  evaluation,
  onRestartScenario,
  onBackToMenu,
}) => {
  const isVictory = state.endReason === 'VICTORY';
  const scenario = SCENARIOS[state.scenarioId];

  const gradeColor =
    evaluation.grade === 'S' || evaluation.grade === 'A'
      ? 'text-emerald-400 border-emerald-500/50'
      : evaluation.grade === 'B'
      ? 'text-amber-400 border-amber-500/50'
      : 'text-red-400 border-red-500/50';

  const history = state.history;
  const w = 680;
  const h = 210;
  const padX = 36;
  const padY = 20;

  const allSeries = history.flatMap((s) => [s.inflation, s.gdpGrowth, s.nominalRate]);
  const minY = Math.min(-6, Math.floor(Math.min(...allSeries) - 1));
  const maxY = Math.max(12, Math.ceil(Math.max(...allSeries) + 1));
  const yRange = Math.max(1, maxY - minY);

  const toX = (idx: number) =>
    history.length <= 1 ? padX : padX + (idx / (history.length - 1)) * (w - padX * 2);
  const toY = (val: number) => h - padY - ((val - minY) / yRange) * (h - padY * 2);

  const makePath = (getter: (s: (typeof history)[number]) => number) =>
    history
      .map((s, idx) => `${idx === 0 ? 'M' : 'L'} ${toX(idx).toFixed(1)} ${toY(getter(s)).toFixed(1)}`)
      .join(' ');

  return (
    <div className="min-h-screen w-full bg-[#0B1120] text-slate-100 py-8 px-4 sm:px-6 flex items-center justify-center">
      <div className="w-full max-w-5xl rounded-xl bg-[#0F172A] border border-slate-800 p-6 sm:p-8 space-y-6">
        {/* Cabeçalho do Relatório */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-6 border-b border-slate-800">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
              {isVictory ? (
                <Award className="w-4 h-4 text-emerald-400" />
              ) : (
                <AlertOctagon className="w-4 h-4 text-red-400" />
              )}
              <span className={isVictory ? 'text-emerald-400' : 'text-red-400'}>
                {isVictory
                  ? 'MANDATO CONCLUÍDO (16/16 TRIMESTRES)'
                  : `MANDATO INTERROMPIDO (T${state.history.length - 1}/16)`}
              </span>
              <span className="text-slate-500">·</span>
              <span className="text-slate-400">{scenario.name}</span>
            </div>

            <h1 className="font-display text-3xl font-bold text-slate-50">
              {evaluation.profileTitle}
            </h1>
            <p className="text-sm text-slate-300 max-w-2xl leading-relaxed">
              {evaluation.profileDescription}
            </p>
          </div>

          <div
            className={`shrink-0 w-28 h-28 rounded-xl bg-[#090E1A] border ${gradeColor} flex flex-col items-center justify-center`}
          >
            <span className="text-xs font-mono text-slate-400">Nota Final</span>
            <span className={`font-display text-5xl font-bold ${gradeColor.split(' ')[0]}`}>
              {evaluation.grade}
            </span>
            <span className="text-xs font-mono text-slate-400 tabular-nums">
              {evaluation.score}/100 pts
            </span>
          </div>
        </div>

        {/* Métricas Consolidadas */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <div className="rounded-lg bg-[#090E1A] border border-slate-800 p-3.5">
            <div className="text-xs text-slate-400">Inflação Média</div>
            <div className="font-mono text-xl font-semibold text-slate-100 tabular-nums mt-1">
              {evaluation.avgInflation.toFixed(2).replace('.', ',')}%
            </div>
            <div className="text-xs text-slate-400 mt-0.5">
              Final: {state.inflation.toFixed(2).replace('.', ',')}%
            </div>
          </div>

          <div className="rounded-lg bg-[#090E1A] border border-slate-800 p-3.5">
            <div className="text-xs text-slate-400">PIB Médio Anual</div>
            <div className="font-mono text-xl font-semibold text-slate-100 tabular-nums mt-1">
              {evaluation.avgGdp >= 0 ? '+' : ''}
              {evaluation.avgGdp.toFixed(2).replace('.', ',')}%
            </div>
            <div className="text-xs text-slate-400 mt-0.5">
              Final: {state.gdpGrowth >= 0 ? '+' : ''}
              {state.gdpGrowth.toFixed(2).replace('.', ',')}%
            </div>
          </div>

          <div className="rounded-lg bg-[#090E1A] border border-slate-800 p-3.5">
            <div className="text-xs text-slate-400">Trimestres na Meta</div>
            <div className="font-mono text-xl font-semibold text-emerald-400 tabular-nums mt-1">
              {evaluation.quartersInTarget}/{state.history.length - 1}
            </div>
            <div className="text-xs text-slate-400 mt-0.5">Banda 3,0% – 4,5%</div>
          </div>

          <div className="rounded-lg bg-[#090E1A] border border-slate-800 p-3.5">
            <div className="text-xs text-slate-400">Dívida Pública Final</div>
            <div className="font-mono text-xl font-semibold text-slate-100 tabular-nums mt-1">
              {evaluation.finalDebt.toFixed(1).replace('.', ',')}%
            </div>
            <div className="text-xs text-slate-400 mt-0.5">
              Inicial: {scenario.initialDebt.toFixed(0)}% PIB
            </div>
          </div>

          <div className="rounded-lg bg-[#090E1A] border border-slate-800 p-3.5 col-span-2 sm:col-span-1">
            <div className="text-xs text-slate-400">Popularidade Final</div>
            <div className="font-mono text-xl font-semibold text-slate-100 tabular-nums mt-1">
              {evaluation.finalPopularity.toFixed(0)}%
            </div>
            <div className="text-xs text-slate-400 mt-0.5">
              Mínimo: {scenario.limits.minPopularity}%
            </div>
          </div>
        </div>

        {/* Gráfico Histórico */}
        <div className="rounded-xl bg-[#090E1A] border border-slate-800 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-semibold text-slate-200">
              Trajetória Macroeconômica do Mandato (T0 a T{history.length - 1})
            </h2>
            <div className="flex items-center gap-4 text-xs font-mono">
              <span className="inline-flex items-center gap-1.5 text-amber-400">
                <span className="w-3 h-0.5 bg-amber-400 inline-block" /> Selic (%)
              </span>
              <span className="inline-flex items-center gap-1.5 text-red-400">
                <span className="w-3 h-0.5 bg-red-400 inline-block" /> Inflação (%)
              </span>
              <span className="inline-flex items-center gap-1.5 text-emerald-400">
                <span className="w-3 h-0.5 bg-emerald-400 inline-block" /> PIB (%)
              </span>
            </div>
          </div>

          <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-48 sm:h-56">
            <line
              x1={padX}
              y1={toY(0)}
              x2={w - padX}
              y2={toY(0)}
              stroke="#334155"
              strokeDasharray="4 4"
            />
            <text x={padX - 6} y={toY(0) + 3} textAnchor="end" fill="#64748B" fontSize="10" fontFamily="IBM Plex Mono, monospace">
              0%
            </text>

            <rect
              x={padX}
              y={toY(4.5)}
              width={w - padX * 2}
              height={Math.max(2, toY(3.0) - toY(4.5))}
              fill="rgba(16, 185, 129, 0.1)"
            />

            <path d={makePath((s) => s.nominalRate)} fill="none" stroke="#F59E0B" strokeWidth="2.2" />
            <path d={makePath((s) => s.inflation)} fill="none" stroke="#EF4444" strokeWidth="2.2" />
            <path d={makePath((s) => s.gdpGrowth)} fill="none" stroke="#10B981" strokeWidth="2.2" />

            {history.map((s, idx) => (
              <text
                key={s.quarter}
                x={toX(idx)}
                y={h - 4}
                textAnchor="middle"
                fill="#64748B"
                fontSize="10"
                fontFamily="IBM Plex Mono, monospace"
              >
                T{s.quarter}
              </text>
            ))}
          </svg>
        </div>

        {/* Rodapé com registro discreto do Consultor Econômico e Ações */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2">
          <div className="inline-flex items-center gap-2 text-xs text-slate-400">
            <Lightbulb className="w-4 h-4 text-amber-400 shrink-0" />
            <span>
              Consultor Econômico:{' '}
              <strong className="font-mono text-slate-200 tabular-nums">
                {state.hintsConsulted}
              </strong>{' '}
              {state.hintsConsulted === 1 ? 'consulta' : 'consultas'} durante o mandato (sem penalidade na nota)
            </span>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-3 w-full sm:w-auto">
            <button
              type="button"
              onClick={onBackToMenu}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
            >
              <Home className="w-4 h-4" />
              Trocar Cenário
            </button>
            <button
              type="button"
              onClick={onRestartScenario}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              Jogar Novamente
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
