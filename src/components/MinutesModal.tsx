import React, { useMemo, useState } from 'react';
import {
  X,
  ClipboardList,
  Zap,
  Compass,
  TrendingUp,
  TrendingDown,
  Minus,
  ShieldCheck,
  Calendar,
} from 'lucide-react';
import {
  ECONOMY_CONFIG,
  MacroShock,
  PolicyStance,
  SCENARIOS,
} from '../engine/economyConfig';
import { QuarterSnapshot, SimulationState } from '../engine/economyEngine';

interface MinutesModalProps {
  state: SimulationState;
  onClose: () => void;
}

interface ReflectionPrompt {
  title: string;
  body: string;
  tone: 'amber' | 'sky' | 'crimson' | 'emerald';
}

function buildQuarterReflection(state: SimulationState): ReflectionPrompt {
  const { inflation, gdpGrowth, debtToGdp, realRate, upcomingShock } = state;
  const rStar = ECONOMY_CONFIG.NEUTRAL_REAL_RATE;
  const highInflation = inflation > ECONOMY_CONFIG.INFLATION_BAND_HIGH;
  const weakGdp = gdpGrowth < 1.5;
  const strongGdp = gdpGrowth >= 2.8;
  const highDebt = debtToGdp >= 84;

  const shockSuffix = upcomingShock
    ? ` Além disso, o evento "${upcomingShock.title}" (${upcomingShock.category}) incide sobre este turno — vale ponderar se seus efeitos pedem reação imediata ou absorção gradual.`
    : '';

  // 1. Dívida elevada + inflação ainda pressionada
  if (highDebt && (highInflation || realRate > rStar + 1.0)) {
    return {
      title: 'Tensão entre Estabilidade de Preços e Sustentabilidade Fiscal',
      body: `O custo de rolagem da dívida (${debtToGdp.toFixed(1).replace('.', ',')}% do PIB) exige atenção ao patamar do juro real, enquanto a ancoragem da inflação (${inflation.toFixed(1).replace('.', ',')}%) continua necessária. Como equilibrar o combate aos preços e a trajetória fiscal sem provocar contração excessiva?${shockSuffix}`,
      tone: 'crimson',
    };
  }

  // 2. Juro real negativo ou muito estimulativo com inflação acima da meta
  if (realRate < 0.5 && highInflation) {
    return {
      title: 'Juro Real Comprimido e Risco de Inércia',
      body: `Mesmo que a Selic nominal pareça elevada, descontada a inflação de ${inflation.toFixed(1).replace('.', ',')}% o juro real (${realRate.toFixed(2).replace('.', ',')}%) segue abaixo do neutro (4,50%). Que grau de firmeza monetária é necessário para frear a demanda sem gerar um choque abrupto no crédito?${shockSuffix}`,
      tone: 'crimson',
    };
  }

  // 3. Inflação alta + PIB forte
  if (highInflation && strongGdp) {
    return {
      title: 'Atividade Aquecida e Defasagem dos Juros',
      body: `A atividade aquecida (PIB em +${gdpGrowth.toFixed(1).replace('.', ',')}%) pressiona os preços acima da meta, mas o efeito dos juros leva até 2 trimestres para aparecer na inflação. Até que ponto vale apertar o crédito agora sem comprometer o crescimento futuro?${shockSuffix}`,
      tone: 'amber',
    };
  }

  // 4. Inflação alta + PIB fraco (estagflação)
  if (highInflation && weakGdp) {
    return {
      title: 'Dilema entre Inflação Persistente e Atividade Fraca',
      body: `Os preços seguem pressionados (${inflation.toFixed(1).replace('.', ',')}%) mesmo com o PIB desacelerando (${gdpGrowth.toFixed(1).replace('.', ',')}%). Priorizar a desinflação exige paciência com os custos sobre o produto, enquanto ceder cedo demais pode consolidar a inércia. Qual risco pesa mais neste ponto do mandato?${shockSuffix}`,
      tone: 'amber',
    };
  }

  // 5. Inflação controlada + PIB fraco
  if (!highInflation && weakGdp) {
    return {
      title: 'Margem de Alívio vs. Cautela Inflacionária',
      body: `Com os preços sob relativo controle (${inflation.toFixed(1).replace('.', ',')}%) e a atividade desacelerando (${gdpGrowth.toFixed(1).replace('.', ',')}%), há espaço para aliviar o custo do crédito — mas um corte rápido demais pode reativar a inércia inflacionária. Qual ritmo preserva o equilíbrio?${shockSuffix}`,
      tone: 'sky',
    };
  }

  // 6. Inflação acima da banda com PIB moderado
  if (highInflation) {
    return {
      title: 'Convergência Gradual Rumo à Meta',
      body: `A inflação (${inflation.toFixed(1).replace('.', ',')}%) ainda supera o teto da banda (4,5%), mas a atividade caminha em ritmo moderado. As decisões recentes já estão trabalhando nas defasagens de t+1 e t+2, ou o juro real atual ainda precisa de ajuste adicional?${shockSuffix}`,
      tone: 'amber',
    };
  }

  // 7. Cenário próximo do equilíbrio
  return {
    title: 'Sintonia Fina e Observação das Defasagens',
    body: `Com a inflação (${inflation.toFixed(1).replace('.', ',')}%) e o PIB (${gdpGrowth >= 0 ? '+' : ''}${gdpGrowth.toFixed(1).replace('.', ',')}%) próximos das faixas ideais, o desafio é evitar oscilações bruscas enquanto os efeitos das últimas reuniões se dissipam. Manter a postura atual ou antecipar riscos à frente?${shockSuffix}`,
    tone: 'emerald',
  };
}

function formatStanceLabel(stance: PolicyStance): { text: string; className: string } {
  if (stance === 'EXPANSIONISTA') {
    return { text: 'Expansionista', className: 'text-sky-300 bg-sky-500/15 border-sky-500/35' };
  }
  if (stance === 'CONTRACIONISTA') {
    return { text: 'Contracionista', className: 'text-amber-300 bg-amber-500/15 border-amber-500/35' };
  }
  return { text: 'Neutra', className: 'text-emerald-300 bg-emerald-500/15 border-emerald-500/35' };
}

function formatSigned(value: number, decimals: number = 2): string {
  const formatted = Math.abs(value).toFixed(decimals).replace('.', ',');
  if (value > 0.004) return `+${formatted}`;
  if (value < -0.004) return `-${formatted}`;
  return (0).toFixed(decimals).replace('.', ',');
}

function formatShockImpacts(shock: MacroShock): string[] {
  const impacts: string[] = [];
  if (Math.abs(shock.gdpDelta) >= 0.01) {
    impacts.push(`${formatSigned(shock.gdpDelta, 1)} p.p. PIB`);
  }
  if (Math.abs(shock.inflationDelta) >= 0.01) {
    impacts.push(`${formatSigned(shock.inflationDelta, 1)} p.p. IPCA`);
  }
  if (Math.abs(shock.fiscalDelta) >= 0.01) {
    impacts.push(`${formatSigned(shock.fiscalDelta, 2)}% Dívida`);
  }
  if (Math.abs(shock.spreadDelta) >= 0.01) {
    impacts.push(`${formatSigned(shock.spreadDelta, 2)} p.p. Spread`);
  }
  return impacts;
}

function categoryBadgeClass(category: MacroShock['category']): string {
  switch (category) {
    case 'Oferta':
      return 'text-amber-300 bg-amber-500/15 border-amber-500/35';
    case 'Fiscal':
      return 'text-red-300 bg-red-500/15 border-red-500/35';
    case 'Externo':
      return 'text-sky-300 bg-sky-500/15 border-sky-500/35';
    case 'Produtividade':
      return 'text-emerald-300 bg-emerald-500/15 border-emerald-500/35';
  }
}

export const MinutesModal: React.FC<MinutesModalProps> = ({ state, onClose }) => {
  const [activeTab, setActiveTab] = useState<'reports' | 'shocks'>('reports');

  const reflection = useMemo(() => buildQuarterReflection(state), [state]);
  const scenario = SCENARIOS[state.scenarioId];

  // Histórico ordenado do trimestre mais recente para o T0
  const chronologicalDesc = useMemo(() => {
    const items: Array<{ snap: QuarterSnapshot; prev: QuarterSnapshot | null }> = [];
    for (let i = state.history.length - 1; i >= 0; i--) {
      items.push({
        snap: state.history[i],
        prev: i > 0 ? state.history[i - 1] : null,
      });
    }
    return items;
  }, [state.history]);

  // Choques exógenos que já ocorreram na partida atual (T1 até o último turno encerrado)
  const occurredShocks = useMemo(
    () =>
      state.history
        .filter((h) => h.activeShock !== null)
        .map((h) => h.activeShock as MacroShock)
        .reverse(),
    [state.history]
  );

  const reflectionToneStyles = {
    amber: 'border-amber-500/45 bg-amber-500/10 text-amber-300',
    sky: 'border-sky-500/45 bg-sky-500/10 text-sky-300',
    crimson: 'border-red-500/45 bg-red-500/10 text-red-300',
    emerald: 'border-emerald-500/45 bg-emerald-500/10 text-emerald-300',
  }[reflection.tone];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#050914]/85"
      role="dialog"
      aria-modal="true"
      aria-label="Ata do Comitê"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl max-h-[88vh] flex flex-col rounded-xl bg-[#0F172A] border border-slate-700/80 shadow-2xl overflow-hidden"
      >
        {/* Cabeçalho com Abas */}
        <div className="px-5 pt-4 pb-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center gap-2 text-slate-100 font-semibold text-base mr-1">
              <ClipboardList className="w-4.5 h-4.5 text-sky-400" />
              <span>Ata do Comitê</span>
            </div>

            <div className="flex items-center gap-1.5 p-1 rounded-lg bg-[#090E1A] border border-slate-800">
              <button
                type="button"
                onClick={() => setActiveTab('reports')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[13.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === 'reports'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Compass className="w-3.5 h-3.5" />
                Relatórios & Reflexão do Turno
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('shocks')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[13.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === 'shocks'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Zap className="w-3.5 h-3.5" />
                Choques & Eventos ({occurredShocks.length})
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="Fechar Ata do Comitê"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Corpo com rolagem interna suave */}
        <div className="p-5 overflow-y-auto space-y-5 text-[14.5px] leading-relaxed text-slate-200 flex-1">
          {activeTab === 'reports' ? (
            <>
              {/* Bloco Superior: Reflexão do Trimestre Atual */}
              <section
                aria-label="Reflexão do Trimestre Atual"
                className={`rounded-xl border p-4 space-y-2 ${reflectionToneStyles}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[12.5px] font-mono font-semibold uppercase tracking-wider">
                    Reflexão do Trimestre T{state.quarter}/{ECONOMY_CONFIG.TOTAL_QUARTERS} · {scenario.name}
                  </span>
                  <span className="text-[12.5px] font-mono text-slate-300">
                    Cenário em aberto · Decisão do Comitê
                  </span>
                </div>
                <h3 className="text-[16px] font-semibold text-slate-50">
                  {reflection.title}
                </h3>
                <p className="text-[14.5px] text-slate-200 leading-relaxed">
                  {reflection.body}
                </p>
              </section>

              {/* Lista Cronológica: Histórico dos Trimestres Anteriores */}
              <section aria-label="Histórico dos Trimestres Anteriores" className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-[15px] font-semibold text-slate-100">
                    Histórico Cronológico das Reuniões
                  </h3>
                  <span className="text-[13px] font-mono text-slate-400">
                    Mais recente → Posse (T0)
                  </span>
                </div>

                <div className="space-y-2.5">
                  {chronologicalDesc.map(({ snap, prev }) => {
                    const stanceInfo = formatStanceLabel(snap.stance);
                    const infDelta = prev ? snap.inflation - prev.inflation : 0;
                    const gdpDelta = prev ? snap.gdpGrowth - prev.gdpGrowth : 0;
                    const debtDelta = prev ? snap.debtToGdp - prev.debtToGdp : 0;
                    const popDelta = prev ? snap.popularity - prev.popularity : 0;

                    return (
                      <article
                        key={snap.quarter}
                        className="rounded-xl bg-[#090E1A] border border-slate-800 p-3.5 space-y-2.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="px-2 py-0.5 rounded-md bg-slate-800 text-amber-300 font-mono text-[13px] font-semibold">
                              {snap.quarter === 0 ? 'Posse (T0)' : `Trimestre T${snap.quarter}`}
                            </span>
                            <span className="font-mono text-[14px] text-slate-100 font-semibold tabular-nums">
                              Selic {snap.nominalRate.toFixed(2).replace('.', ',')}%
                            </span>
                            <span className="text-slate-600" aria-hidden="true">·</span>
                            <span className="font-mono text-[13.5px] text-slate-300 tabular-nums">
                              Juro Real {formatSigned(snap.realRate, 2)}%
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded border text-[12px] font-medium ${stanceInfo.className}`}
                            >
                              {stanceInfo.text}
                            </span>
                          </div>

                          {snap.activeShock && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/40 text-amber-300 text-[12px] font-medium">
                              <Zap className="w-3 h-3" />
                              {snap.activeShock.title}
                            </span>
                          )}
                        </div>

                        <p className="text-[14px] text-slate-300 leading-snug">
                          {snap.minuteNote}
                        </p>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 border-t border-slate-800/80 text-[13px] font-mono tabular-nums">
                          <MetricMini
                            label="IPCA"
                            value={`${snap.inflation.toFixed(2).replace('.', ',')}%`}
                            delta={prev ? `${formatSigned(infDelta, 2)}` : 'Inicial'}
                            deltaDir={infDelta > 0.01 ? 'up' : infDelta < -0.01 ? 'down' : 'flat'}
                          />
                          <MetricMini
                            label="PIB"
                            value={`${formatSigned(snap.gdpGrowth, 2)}%`}
                            delta={prev ? `${formatSigned(gdpDelta, 2)}` : 'Inicial'}
                            deltaDir={gdpDelta > 0.01 ? 'up' : gdpDelta < -0.01 ? 'down' : 'flat'}
                          />
                          <MetricMini
                            label="Dívida"
                            value={`${snap.debtToGdp.toFixed(1).replace('.', ',')}%`}
                            delta={prev ? `${formatSigned(debtDelta, 1)}` : 'Inicial'}
                            deltaDir={debtDelta > 0.05 ? 'up' : debtDelta < -0.05 ? 'down' : 'flat'}
                          />
                          <MetricMini
                            label="Pop."
                            value={`${snap.popularity.toFixed(0)}%`}
                            delta={prev ? `${formatSigned(popDelta, 0)}` : 'Inicial'}
                            deltaDir={popDelta > 0.4 ? 'up' : popDelta < -0.4 ? 'down' : 'flat'}
                          />
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            </>
          ) : (
            <section aria-label="Histórico de Choques Externos" className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-[15.5px] font-semibold text-slate-100">
                    Choques Macroeconômicos Ocorridos na Partida
                  </h3>
                  <p className="text-[13.5px] text-slate-400">
                    Eventos exógenos aplicados ao cenário {scenario.name} até o momento.
                  </p>
                </div>
              </div>

              {occurredShocks.length === 0 ? (
                <div className="rounded-xl bg-[#090E1A] border border-slate-800 p-6 text-center space-y-2.5">
                  <ShieldCheck className="w-8 h-8 text-emerald-400 mx-auto" />
                  <h4 className="text-[15.5px] font-semibold text-slate-100">
                    Cenário sem choques externos até o momento
                  </h4>
                  <p className="text-[14px] text-slate-400 max-w-lg mx-auto leading-relaxed">
                    Nenhum choque macroeconômico exógeno ocorreu nos trimestres já encerrados desta partida. Os resultados até aqui refletem diretamente sua condução da taxa básica de juros.
                  </p>
                  {state.upcomingShock && (
                    <p className="text-[13.5px] text-amber-300 pt-1">
                      Aviso: o evento &ldquo;{state.upcomingShock.title}&rdquo; está previsto para este trimestre T{state.quarter} e será registrado aqui após o encerramento da reunião.
                    </p>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  {occurredShocks.map((shock) => {
                    const impacts = formatShockImpacts(shock);
                    return (
                      <article
                        key={`${shock.id}-${shock.quarter}`}
                        className="rounded-xl bg-[#090E1A] border border-slate-800 p-4 space-y-2.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-slate-800 text-amber-300 font-mono text-[13px] font-semibold">
                              <Calendar className="w-3.5 h-3.5" />
                              T{shock.quarter}
                            </span>
                            <h4 className="text-[15.5px] font-semibold text-slate-50">
                              {shock.title}
                            </h4>
                          </div>

                          <span
                            className={`px-2.5 py-0.5 rounded-md border text-[12.5px] font-semibold ${categoryBadgeClass(
                              shock.category
                            )}`}
                          >
                            {shock.category}
                          </span>
                        </div>

                        <p className="text-[14.5px] text-slate-300 leading-relaxed">
                          {shock.description}
                        </p>

                        <div className="pt-2 border-t border-slate-800/80 flex flex-wrap items-center gap-2 text-[13.5px] font-mono text-amber-200">
                          <span className="text-slate-400 font-sans text-[13px]">
                            Impactos aplicados:
                          </span>
                          <span>{impacts.join(' • ')}</span>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          )}
        </div>

        {/* Rodapé */}
        <div className="px-5 py-3 border-t border-slate-800 bg-[#090E1A]/60 flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 font-medium text-[14px] transition-colors cursor-pointer whitespace-nowrap"
          >
            Fechar Ata
          </button>
        </div>
      </div>
    </div>
  );
};

interface MetricMiniProps {
  label: string;
  value: string;
  delta: string;
  deltaDir: 'up' | 'down' | 'flat';
}

const MetricMini: React.FC<MetricMiniProps> = ({ label, value, delta, deltaDir }) => {
  return (
    <div className="rounded-lg bg-[#0F172A] border border-slate-800/80 px-2.5 py-1.5 flex items-center justify-between gap-1.5">
      <div>
        <div className="text-[11.5px] text-slate-400">{label}</div>
        <div className="text-[13.5px] font-semibold text-slate-100">{value}</div>
      </div>
      <div className="flex items-center gap-0.5 text-[12px] text-slate-400">
        {deltaDir === 'up' ? (
          <TrendingUp className="w-3 h-3 text-slate-400" />
        ) : deltaDir === 'down' ? (
          <TrendingDown className="w-3 h-3 text-slate-400" />
        ) : (
          <Minus className="w-3 h-3 text-slate-500" />
        )}
        <span>{delta}</span>
      </div>
    </div>
  );
};
