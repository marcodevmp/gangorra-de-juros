import React from 'react';
import { BookOpen, Calculator, Play, Trophy } from 'lucide-react';
import { SCENARIOS, ScenarioId } from '../engine/economyConfig';
import { ScenarioRecordsMap } from '../engine/recordsStorage';
import { AudioFX } from '../audio/audioFx';
import { MenuBackdropCanvas } from './MenuBackdropCanvas';
import { AudioControls } from './AudioControls';

interface TitleMenuProps {
  selectedScenario: ScenarioId;
  records: ScenarioRecordsMap;
  onSelectScenario: (id: ScenarioId) => void;
  onStartGame: () => void;
  onOpenRules: () => void;
  onOpenFormulas: () => void;
}

const SCENARIO_META: Record<
  ScenarioId,
  {
    rankLabel: string;
    bars: number;
    objectiveTag: string;
    accentText: string;
    accentBg: string;
    selectedBorder: string;
  }
> = {
  equilibrium: {
    rankLabel: 'Missão 01 · Fácil',
    bars: 1,
    objectiveTag: 'Manter estabilidade',
    accentText: 'text-emerald-400',
    accentBg: 'bg-emerald-400',
    selectedBorder: 'border-emerald-400 ring-1 ring-emerald-400/40',
  },
  inflation_pressure: {
    rankLabel: 'Missão 02 · Normal',
    bars: 2,
    objectiveTag: 'Conter alta de preços',
    accentText: 'text-amber-400',
    accentBg: 'bg-amber-400',
    selectedBorder: 'border-amber-400 ring-1 ring-amber-400/40',
  },
  stagflation_fiscal: {
    rankLabel: 'Missão 03 · Difícil',
    bars: 3,
    objectiveTag: 'Reverter crise',
    accentText: 'text-red-400',
    accentBg: 'bg-red-400',
    selectedBorder: 'border-red-400 ring-1 ring-red-400/40',
  },
};

const SCENARIO_ORDER: ScenarioId[] = [
  'equilibrium',
  'inflation_pressure',
  'stagflation_fiscal',
];

export const TitleMenu: React.FC<TitleMenuProps> = ({
  selectedScenario,
  records,
  onSelectScenario,
  onStartGame,
  onOpenRules,
  onOpenFormulas,
}) => {
  return (
    <div
      onPointerDown={() => AudioFX.unlockAndStartMusic()}
      className="h-[100dvh] max-h-[100vh] w-full bg-[#0B1120] text-slate-100 flex flex-col justify-between relative overflow-hidden"
    >
      {/* Fundo Vivo em Tela Cheia com Gangorra Monumental Reativa */}
      <MenuBackdropCanvas selectedScenario={selectedScenario} />

      {/* Vinheta sutil para contraste tipográfico perfeito */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[1] bg-gradient-to-b from-[#0B1120]/70 via-transparent to-[#0B1120]/85"
      />

      {/* Barra Superior de Jogo */}
      <header className="relative z-10 max-w-6xl w-full mx-auto px-5 pt-4 flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onMouseEnter={() => AudioFX.playHover()}
            onClick={() => {
              AudioFX.playSelect();
              onOpenRules();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F172A]/85 border border-slate-800 hover:border-slate-600 text-[13px] font-medium text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
          >
            <BookOpen className="w-3.5 h-3.5 text-amber-400" />
            <span>Regras</span>
          </button>
          <button
            type="button"
            onMouseEnter={() => AudioFX.playHover()}
            onClick={() => {
              AudioFX.playSelect();
              onOpenFormulas();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F172A]/85 border border-slate-800 hover:border-slate-600 text-[13px] font-medium text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Calculator className="w-3.5 h-3.5 text-emerald-400" />
            <span>Fórmulas</span>
          </button>
        </div>

        <AudioControls />
      </header>

      {/* Bloco Central: Logotipo, Cartas de Missão e Botão Principal */}
      <main className="relative z-10 max-w-5xl w-full mx-auto px-5 py-2 flex-1 min-h-0 flex flex-col items-center justify-center gap-6">
        {/* Logotipo Central do Jogo */}
        <div className="text-center space-y-2.5">
          <div className="inline-flex items-center px-3 py-1 rounded-md bg-[#0F172A]/90 border border-amber-500/35 text-[12px] font-mono font-semibold tracking-widest text-amber-400 uppercase">
            DESAFIO DO BANCO CENTRAL • 16 TURNOS
          </div>

          <h1 className="font-display text-4xl sm:text-5xl lg:text-[54px] font-bold tracking-tight text-slate-50 leading-none drop-shadow-[0_6px_24px_rgba(2,6,23,0.9)]">
            GANGORRA MONETÁRIA
          </h1>

          <p className="text-[15px] sm:text-base text-slate-300 font-medium">
            Domine os juros, contenha a inflação e equilibre a economia.
          </p>
        </div>

        {/* Cartas de Missão Compactas */}
        <section
          aria-label="Cartas de Missão"
          className="w-full grid grid-cols-1 md:grid-cols-3 gap-3.5"
        >
          {SCENARIO_ORDER.map((id) => {
            const sc = SCENARIOS[id];
            const meta = SCENARIO_META[id];
            const record = records[id];
            const isSelected = selectedScenario === id;

            return (
              <button
                key={sc.id}
                type="button"
                onMouseEnter={() => AudioFX.playHover()}
                onClick={() => {
                  AudioFX.playSelect();
                  onSelectScenario(sc.id);
                }}
                className={`text-left rounded-xl p-4 border backdrop-blur-sm transition-all duration-150 cursor-pointer flex flex-col justify-between gap-3 ${
                  isSelected
                    ? `bg-[#111C33]/92 ${meta.selectedBorder} -translate-y-0.5 shadow-[0_14px_34px_rgba(2,6,23,0.75)]`
                    : 'bg-[#0F172A]/82 border-slate-800/90 hover:border-slate-600 hover:-translate-y-0.5'
                }`}
              >
                {/* Topo da Carta: Patente + Barras de Dificuldade */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className={`text-[13px] font-mono font-semibold ${meta.accentText}`}>
                      {meta.rankLabel}
                    </span>
                    <div
                      className="flex items-end gap-1 h-3.5"
                      aria-label={`Dificuldade ${meta.bars} de 3`}
                    >
                      {[1, 2, 3].map((level) => (
                        <span
                          key={level}
                          className={`w-1.5 rounded-sm ${
                            level === 1 ? 'h-2' : level === 2 ? 'h-2.5' : 'h-3.5'
                          } ${level <= meta.bars ? meta.accentBg : 'bg-slate-700'}`}
                        />
                      ))}
                    </div>
                  </div>

                  <div>
                    <h2 className="font-display text-lg font-bold text-slate-50 leading-snug">
                      {sc.name}
                    </h2>
                    <div className="text-[13px] font-medium text-slate-300 mt-0.5">
                      Objetivo: <span className="text-slate-100">{meta.objectiveTag}</span>
                    </div>
                  </div>
                </div>

                {/* 4 Números Iniciais */}
                <div className="grid grid-cols-4 gap-1.5 py-2 px-2 rounded-lg bg-[#090E1A]/90 border border-slate-800/90 text-center font-mono tabular-nums">
                  <div>
                    <div className="text-[11px] text-slate-400">Selic</div>
                    <div className="text-[13px] font-semibold text-slate-100">
                      {sc.initialRate.toFixed(1).replace('.', ',')}%
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-400">IPCA</div>
                    <div className="text-[13px] font-semibold text-slate-100">
                      {sc.initialInflation.toFixed(1).replace('.', ',')}%
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-400">PIB</div>
                    <div className="text-[13px] font-semibold text-slate-100">
                      {sc.initialGdp >= 0 ? '+' : ''}
                      {sc.initialGdp.toFixed(1).replace('.', ',')}%
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-400">Dívida</div>
                    <div className="text-[13px] font-semibold text-slate-100">
                      {sc.initialDebt.toFixed(0)}%
                    </div>
                  </div>
                </div>

                {/* Melhor Recorde / Patente */}
                <div className="flex items-center justify-between gap-2 text-[13px] font-mono pt-0.5">
                  <span className="inline-flex items-center gap-1.5 text-slate-400">
                    <Trophy className={`w-3.5 h-3.5 ${record ? 'text-amber-400' : 'text-slate-600'}`} />
                    <span>Recorde:</span>
                  </span>
                  {record ? (
                    <span className="font-semibold text-amber-300 tabular-nums">
                      Nota {record.grade} · {record.score} pts
                    </span>
                  ) : (
                    <span className="text-slate-500">Sem registro</span>
                  )}
                </div>
              </button>
            );
          })}
        </section>

        {/* Botão Principal Estilo Videogame */}
        <div className="flex flex-col items-center gap-2.5">
          <button
            type="button"
            onMouseEnter={() => AudioFX.playHover()}
            onClick={() => {
              AudioFX.unlockAndStartMusic();
              AudioFX.playSelect();
              onStartGame();
            }}
            className="group relative overflow-hidden inline-flex items-center justify-center gap-3 px-9 py-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-lg tracking-wide shadow-[0_0_28px_rgba(245,158,11,0.38)] hover:shadow-[0_0_38px_rgba(245,158,11,0.58)] hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] transition-all duration-150 cursor-pointer whitespace-nowrap"
          >
            {/* Brilho sutil animado */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/40 to-transparent animate-cta-sheen"
            />
            <Play className="w-5 h-5 fill-slate-950 relative z-10" />
            <span className="relative z-10">INICIAR MANDATO</span>
          </button>
        </div>
      </main>

      {/* Linha única discreta de atalhos (sem rodapé técnico) */}
      <div className="relative z-10 pb-3.5 text-center text-[13px] font-mono text-slate-400 shrink-0">
        Enter Iniciar · Setas Ajustar Juros · M Música
      </div>
    </div>
  );
};
