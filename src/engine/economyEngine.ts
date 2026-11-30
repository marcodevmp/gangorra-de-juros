/**
 * EconomyEngine
 * Motor determinístico de simulação macroeconômica baseada em canais de transmissão,
 * defasagens temporais (t-1, t-2), dinâmica fiscal realista e Consultor Econômico.
 */

import {
  CriticalCardId,
  ECONOMY_CONFIG,
  EndReason,
  MacroShock,
  PolicyStance,
  SCENARIOS,
  ScenarioId,
} from './economyConfig';

export interface QuarterSnapshot {
  quarter: number; // 0 = início do mandato, 1..16 = após reuniões
  nominalRate: number;
  realRate: number;
  inflation: number;
  gdpGrowth: number;
  creditCost: number;
  bankSpread: number;
  debtToGdp: number;
  popularity: number;
  stance: PolicyStance;
  minuteNote: string;
  activeShock: MacroShock | null;
}

export interface TurnDeltas {
  nominalRate: number;
  realRate: number;
  inflation: number;
  gdpGrowth: number;
  creditCost: number;
  debtToGdp: number;
  popularity: number;
}

export interface PreviewEffects {
  proposedNominalRate: number;
  proposedRealRate: number;
  proposedCreditCost: number;
  proposedSpread: number;
  stance: PolicyStance;
  realRateGap: number; // r* - r (>0 expansionista, <0 contracionista)
  expectedGdpDirection: 'up' | 'neutral' | 'down';
  expectedInflationDirection: 'up' | 'neutral' | 'down';
  expectedDebtDirection: 'up' | 'neutral' | 'down';
  seesawTargetAngle: number; // -1 (estímulo forte à esquerda) a +1 (aperto forte à direita)
  disequilibriumMagnitude: number; // 0 a 1
}

export interface EconomicHint {
  headline: string;
  diagnosis: string;
  recommendation: string;
  suggestedBias: 'hike' | 'hold' | 'cut';
}

export interface SimulationState {
  scenarioId: ScenarioId;
  quarter: number; // turno atual prestes a ser decidido (1..16)
  nominalRate: number;
  realRate: number;
  inflation: number;
  gdpGrowth: number;
  prevGdpGrowth: number;
  creditCost: number;
  bankSpread: number;
  debtToGdp: number;
  popularity: number;
  history: QuarterSnapshot[];
  lastDeltas: TurnDeltas;
  shownCriticalCards: CriticalCardId[];
  pendingCriticalCard: CriticalCardId | null;
  upcomingShock: MacroShock | null;
  endReason: EndReason | null;
  highInflationStreak: number;
  hintsConsulted: number;
  lastHintQuarter: number;
}

export interface EvaluationResult {
  grade: 'S' | 'A' | 'B' | 'C' | 'D';
  profileTitle: string;
  profileDescription: string;
  score: number;
  avgInflation: number;
  avgGdp: number;
  finalDebt: number;
  finalPopularity: number;
  quartersInTarget: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function getPolicyStance(realRate: number): PolicyStance {
  const diff = realRate - ECONOMY_CONFIG.NEUTRAL_REAL_RATE;
  if (diff < -0.5) return 'EXPANSIONISTA';
  if (diff > 0.5) return 'CONTRACIONISTA';
  return 'NEUTRA';
}

export function computeBankSpread(
  debtToGdp: number,
  inflation: number,
  shockSpread: number = 0
): number {
  const debtPremium =
    Math.max(0, debtToGdp - ECONOMY_CONFIG.DEBT_SPREAD_THRESHOLD) *
    ECONOMY_CONFIG.DEBT_SPREAD_SENSITIVITY;
  const inflationPremium =
    Math.max(0, inflation - ECONOMY_CONFIG.INFLATION_SPREAD_THRESHOLD) *
    ECONOMY_CONFIG.INFLATION_SPREAD_SENSITIVITY;
  return round2(
    ECONOMY_CONFIG.BASE_BANK_SPREAD + debtPremium + inflationPremium + shockSpread
  );
}

export function createInitialState(scenarioId: ScenarioId): SimulationState {
  const cfg = SCENARIOS[scenarioId];
  const realRate = round2(cfg.initialRate - cfg.initialInflation);
  const spread = computeBankSpread(cfg.initialDebt, cfg.initialInflation, 0);
  const creditCost = round2(cfg.initialRate + spread);
  const stance = getPolicyStance(realRate);
  const firstShock = cfg.shocks.find((s) => s.quarter === 1) ?? null;

  const initialSnapshot: QuarterSnapshot = {
    quarter: 0,
    nominalRate: cfg.initialRate,
    realRate,
    inflation: cfg.initialInflation,
    gdpGrowth: cfg.initialGdp,
    creditCost,
    bankSpread: spread,
    debtToGdp: cfg.initialDebt,
    popularity: cfg.initialPopularity,
    stance,
    minuteNote: `Posse em "${cfg.name}": Selic ${cfg.initialRate
      .toFixed(2)
      .replace('.', ',')}%, IPCA ${cfg.initialInflation
      .toFixed(1)
      .replace('.', ',')}% e PIB ${cfg.initialGdp >= 0 ? '+' : ''}${cfg.initialGdp
      .toFixed(1)
      .replace('.', ',')}%.`,
    activeShock: null,
  };

  return {
    scenarioId,
    quarter: 1,
    nominalRate: cfg.initialRate,
    realRate,
    inflation: cfg.initialInflation,
    gdpGrowth: cfg.initialGdp,
    prevGdpGrowth: cfg.initialGdp,
    creditCost,
    bankSpread: spread,
    debtToGdp: cfg.initialDebt,
    popularity: cfg.initialPopularity,
    history: [initialSnapshot],
    lastDeltas: {
      nominalRate: 0,
      realRate: 0,
      inflation: 0,
      gdpGrowth: 0,
      creditCost: 0,
      debtToGdp: 0,
      popularity: 0,
    },
    shownCriticalCards: [],
    pendingCriticalCard: null,
    upcomingShock: firstShock,
    endReason: null,
    highInflationStreak: cfg.initialInflation > 10 ? 1 : 0,
    hintsConsulted: 0,
    lastHintQuarter: -1,
  };
}

/**
 * Calcula em tempo real os efeitos direcionais e o equilíbrio da gangorra
 * conforme o jogador movimenta o slider de juros ANTES de confirmar a reunião.
 */
export function computePreviewEffects(
  state: SimulationState,
  proposedNominalRate: number
): PreviewEffects {
  const shockSpread = state.upcomingShock?.spreadDelta ?? 0;
  const proposedRealRate = round2(proposedNominalRate - state.inflation);
  const proposedSpread = computeBankSpread(state.debtToGdp, state.inflation, shockSpread);
  const proposedCreditCost = round2(proposedNominalRate + proposedSpread);
  const stance = getPolicyStance(proposedRealRate);

  const realRateGap = round2(ECONOMY_CONFIG.NEUTRAL_REAL_RATE - proposedRealRate);

  let expectedGdpDirection: 'up' | 'neutral' | 'down' = 'neutral';
  if (realRateGap > 0.6) expectedGdpDirection = 'up';
  else if (realRateGap < -0.6) expectedGdpDirection = 'down';

  const currentOutputGap = state.gdpGrowth - ECONOMY_CONFIG.POTENTIAL_GDP_GROWTH;
  const netInflationImpulse =
    currentOutputGap * 0.28 +
    realRateGap * 0.24 +
    (state.upcomingShock?.inflationDelta ?? 0) * 0.45;
  let expectedInflationDirection: 'up' | 'neutral' | 'down' = 'neutral';
  if (
    (stance === 'EXPANSIONISTA' && expectedGdpDirection === 'up') ||
    netInflationImpulse > 0.22
  ) {
    expectedInflationDirection = 'up';
  } else if (
    stance === 'CONTRACIONISTA' &&
    (expectedGdpDirection === 'down' || netInflationImpulse < -0.15)
  ) {
    expectedInflationDirection = 'down';
  }

  const rMinusG = proposedRealRate - state.gdpGrowth;
  let expectedDebtDirection: 'up' | 'neutral' | 'down' = 'neutral';
  if (rMinusG > 2.6 || state.debtToGdp > 92) expectedDebtDirection = 'up';
  else if (rMinusG < 0.8 && state.gdpGrowth > 1.8) expectedDebtDirection = 'down';

  const inflationImbalance = (state.inflation - ECONOMY_CONFIG.INFLATION_TARGET) / 8.0;
  const gdpImbalance = (state.gdpGrowth - ECONOMY_CONFIG.POTENTIAL_GDP_GROWTH) / 6.0;
  const rateTilt = (proposedRealRate - ECONOMY_CONFIG.NEUTRAL_REAL_RATE) / 6.5;

  const rawTilt = rateTilt - 0.35 * inflationImbalance - 0.3 * gdpImbalance;
  const seesawTargetAngle = clamp(rawTilt, -1, 1);

  const imbalanceScore = Math.max(
    Math.abs(seesawTargetAngle),
    clamp((state.inflation - 5.5) / 12, 0, 1),
    clamp((1.0 - state.gdpGrowth) / 6, 0, 1),
    clamp((state.debtToGdp - 88) / 30, 0, 1)
  );

  return {
    proposedNominalRate,
    proposedRealRate,
    proposedCreditCost,
    proposedSpread,
    stance,
    realRateGap,
    expectedGdpDirection,
    expectedInflationDirection,
    expectedDebtDirection,
    seesawTargetAngle,
    disequilibriumMagnitude: clamp(imbalanceScore, 0, 1),
  };
}

/**
 * Gera diagnóstico contextual em tempo real para o botão "💡 Consultor Econômico".
 */
export function generateEconomicHint(
  state: SimulationState,
  proposedRate: number
): EconomicHint {
  const realRate = round2(proposedRate - state.inflation);
  const rStar = ECONOMY_CONFIG.NEUTRAL_REAL_RATE;
  const inflationDelta = state.lastDeltas.inflation;
  const gdpDelta = state.lastDeltas.gdpGrowth;
  const rMinusG = round2(realRate - state.gdpGrowth);

  const shockNote = state.upcomingShock
    ? ` Atenção ao evento "${state.upcomingShock.title}" (${state.upcomingShock.economicMechanism}).`
    : '';

  // Caso 1: Juro real negativo com inflação acima da meta
  if (realRate < 0 && state.inflation > ECONOMY_CONFIG.INFLATION_BAND_HIGH) {
    const neededForNeutral = round2(state.inflation + rStar);
    return {
      headline: 'Juro Real Negativo e Inflação Pressionada',
      diagnosis: `Com Selic em ${proposedRate.toFixed(2).replace('.', ',')}% e inflação em ${state.inflation.toFixed(1).replace('.', ',')}%, o juro real (${realRate.toFixed(2).replace('.', ',')}%) está negativo e estimula a demanda.`,
      recommendation: `Eleve a taxa básica em direção a ${Math.min(25, neededForNeutral).toFixed(2).replace('.', ',')}% para tornar o juro real positivo acima de r* (4,50%) e conter os preços.${shockNote}`,
      suggestedBias: 'hike',
    };
  }

  // Caso 2: Inflação alta e ainda subindo ou sem juro real restritivo
  if (
    state.inflation > ECONOMY_CONFIG.INFLATION_BAND_HIGH + 0.8 &&
    (realRate <= rStar + 0.5 || inflationDelta > 0.15)
  ) {
    return {
      headline: 'Inflação Acima da Banda Exige Firmeza',
      diagnosis: `A inflação (${state.inflation.toFixed(1).replace('.', ',')}%) supera o teto da meta (4,5%) e o juro real proposto (${realRate.toFixed(2).replace('.', ',')}%) ainda não aperta o suficiente para derrubar a inércia.`,
      recommendation: `Considere subir a Selic (+0,50 a +1,00 p.p.) para manter o juro real acima de ${(rStar + 1.2).toFixed(1).replace('.', ',')}% por 2 a 3 trimestres.${shockNote}`,
      suggestedBias: 'hike',
    };
  }

  // Caso 3: Economia superaquecida mesmo com inflação moderada
  if (state.gdpGrowth > 4.2 && realRate < rStar) {
    return {
      headline: 'Atividade Superaquecida Antecipa Inflação',
      diagnosis: `O PIB cresce a ${state.gdpGrowth.toFixed(1).replace('.', ',')}% (acima do potencial de 2,5%) com política expansionista (r < r*). Pela Curva de Phillips, isso pressionará preços em t+1/t+2.`,
      recommendation: `Retire o estímulo gradualmente levando o juro real para perto do neutro (4,50%) antes que a inflação acelere.${shockNote}`,
      suggestedBias: 'hike',
    };
  }

  // Caso 4: Inflação já cedendo + juros travando PIB e pressionando Dívida/PIB
  if (
    state.inflation <= 5.6 &&
    inflationDelta <= 0 &&
    realRate > rStar + 1.5 &&
    (state.gdpGrowth < 1.5 || gdpDelta < -0.3 || (state.debtToGdp > 82 && rMinusG > 3.5))
  ) {
    return {
      headline: 'Espaço para Alívio Monetário Gradual',
      diagnosis: `A inflação (${state.inflation.toFixed(1).replace('.', ',')}%) já perdeu força, mas o juro real elevado (${realRate.toFixed(2).replace('.', ',')}%) está freando o PIB (${state.gdpGrowth.toFixed(1).replace('.', ',')}%) e encarecendo a dívida (${state.debtToGdp.toFixed(1).replace('.', ',')}% PIB).`,
      recommendation: `Há espaço para cortes graduais (-0,25 a -0,50 p.p.) aproximando o juro real do neutro (4,50%) sem perder a âncora inflacionária.${shockNote}`,
      suggestedBias: 'cut',
    };
  }

  // Caso 5: Recessão aguda com inflação moderada
  if (state.gdpGrowth < 0 && state.inflation < 7.0 && realRate > rStar) {
    return {
      headline: 'Risco Recessivo e Efeito Bola de Neve',
      diagnosis: `O PIB recua (${state.gdpGrowth.toFixed(1).replace('.', ',')}%) sob juro real restritivo (${realRate.toFixed(2).replace('.', ',')}%) e diferencial r - g de +${rMinusG.toFixed(1).replace('.', ',')} p.p. sobre a dívida.`,
      recommendation: `Reduza a taxa gradualmente para aliviar o custo do crédito e reativar a arrecadação nos próximos trimestres.${shockNote}`,
      suggestedBias: 'cut',
    };
  }

  // Caso 6: Equilíbrio ou transição bem calibrada
  return {
    headline: 'Política Bem Calibrada — Observe as Defasagens',
    diagnosis: `O juro real proposto (${realRate >= 0 ? '+' : ''}${realRate.toFixed(2).replace('.', ',')}%) está coerente com a inflação (${state.inflation.toFixed(1).replace('.', ',')}%) e o ritmo do PIB (${state.gdpGrowth >= 0 ? '+' : ''}${state.gdpGrowth.toFixed(1).replace('.', ',')}%).`,
    recommendation: `Mantenha a taxa ou faça ajustes finos de ±0,25 p.p., aguardando os efeitos defasados (t+1 e t+2) antes de movimentos bruscos.${shockNote}`,
    suggestedBias: 'hold',
  };
}

function detectCriticalCard(
  nextState: SimulationState,
  endReason: EndReason | null
): CriticalCardId | null {
  if (endReason !== null) return null;

  const shown = new Set(nextState.shownCriticalCards);

  if (nextState.realRate < 0 && !shown.has('NEGATIVE_REAL_RATE')) {
    return 'NEGATIVE_REAL_RATE';
  }
  if (
    nextState.debtToGdp >= 96 &&
    nextState.realRate > nextState.gdpGrowth + 1.5 &&
    !shown.has('DEBT_TRAP')
  ) {
    return 'DEBT_TRAP';
  }
  if (nextState.highInflationStreak >= 2 && !shown.has('INFLATION_INERTIA')) {
    return 'INFLATION_INERTIA';
  }
  if (
    nextState.gdpGrowth > 4.6 &&
    nextState.inflation > ECONOMY_CONFIG.INFLATION_BAND_HIGH &&
    !shown.has('OVERHEATING')
  ) {
    return 'OVERHEATING';
  }
  if (
    nextState.realRate > ECONOMY_CONFIG.NEUTRAL_REAL_RATE + 3.2 &&
    nextState.lastDeltas.gdpGrowth < -0.45 &&
    !shown.has('MONETARY_CONTRACTION')
  ) {
    return 'MONETARY_CONTRACTION';
  }

  return null;
}

/**
 * Ata curta de até 2 linhas objetivas para o painel compacto.
 */
function buildMinuteNote(
  quarter: number,
  chosenRate: number,
  prevRate: number,
  newState: {
    realRate: number;
    inflation: number;
    gdpGrowth: number;
    debtToGdp: number;
  },
  deltas: TurnDeltas,
  shock: MacroShock | null
): string {
  const rateDiff = chosenRate - prevRate;
  const action =
    rateDiff > 0.01
      ? `Selic +${rateDiff.toFixed(2).replace('.', ',')} p.p. (${chosenRate.toFixed(2).replace('.', ',')}%)`
      : rateDiff < -0.01
      ? `Selic ${rateDiff.toFixed(2).replace('.', ',')} p.p. (${chosenRate.toFixed(2).replace('.', ',')}%)`
      : `Selic mantida em ${chosenRate.toFixed(2).replace('.', ',')}%`;

  const gdpSign = deltas.gdpGrowth >= 0 ? '+' : '';
  const infSign = deltas.inflation >= 0 ? '+' : '';
  const shockPart = shock ? ` Choque: ${shock.title}.` : '';

  return `T${quarter}: ${action} (real ${newState.realRate >= 0 ? '+' : ''}${newState.realRate.toFixed(1).replace('.', ',')}%). IPCA ${newState.inflation.toFixed(1).replace('.', ',')}% (${infSign}${deltas.inflation.toFixed(1).replace('.', ',')}) · PIB ${newState.gdpGrowth >= 0 ? '+' : ''}${newState.gdpGrowth.toFixed(1).replace('.', ',')}% (${gdpSign}${deltas.gdpGrowth.toFixed(1).replace('.', ',')}).${shockPart}`;
}

/**
 * Avança um trimestre aplicando as equações macroeconômicas recalibradas.
 */
export function advanceQuarter(
  state: SimulationState,
  chosenNominalRate: number
): SimulationState {
  const cfg = SCENARIOS[state.scenarioId];
  const currentQuarter = state.quarter;
  const activeShock = cfg.shocks.find((s) => s.quarter === currentQuarter) ?? null;

  const shockInflation = activeShock?.inflationDelta ?? 0;
  const shockGdp = activeShock?.gdpDelta ?? 0;
  const shockFiscal = activeShock?.fiscalDelta ?? 0;
  const shockSpread = activeShock?.spreadDelta ?? 0;

  // 1. Canal imediato: Custo do Crédito
  const newSpread = computeBankSpread(state.debtToGdp, state.inflation, shockSpread);
  const newCreditCost = round2(chosenNominalRate + newSpread);

  // 2. PIB com defasagem de 1 trimestre
  const prevRealRateGap = ECONOMY_CONFIG.NEUTRAL_REAL_RATE - state.realRate;
  const creditDrag =
    Math.max(0, state.creditCost - ECONOMY_CONFIG.CREDIT_DRAG_THRESHOLD) *
    ECONOMY_CONFIG.CREDIT_DRAG_SENSITIVITY;
  const purchasingPowerDrag =
    Math.max(0, state.inflation - ECONOMY_CONFIG.PURCHASING_POWER_THRESHOLD) *
    ECONOMY_CONFIG.PURCHASING_POWER_SENSITIVITY;

  const targetGdp =
    ECONOMY_CONFIG.POTENTIAL_GDP_GROWTH +
    ECONOMY_CONFIG.REAL_RATE_GAP_GDP_SENSITIVITY * prevRealRateGap -
    creditDrag -
    purchasingPowerDrag;

  const immediateRateShiftDrag = (chosenNominalRate - state.nominalRate) * -0.06;
  const rawGdp =
    ECONOMY_CONFIG.GDP_PERSISTENCE * state.gdpGrowth +
    (1 - ECONOMY_CONFIG.GDP_PERSISTENCE) * targetGdp +
    immediateRateShiftDrag +
    shockGdp;
  const newGdpGrowth = round2(clamp(rawGdp, -12.0, 12.0));

  // 3. Inflação (Curva de Phillips + Inércia + Ancoragem visível em 2-3 trimestres)
  const outputGapLag1 = state.gdpGrowth - ECONOMY_CONFIG.POTENTIAL_GDP_GROWTH;
  const outputGapLag2 = state.prevGdpGrowth - ECONOMY_CONFIG.POTENTIAL_GDP_GROWTH;
  const demandPressure =
    ECONOMY_CONFIG.PHILLIPS_LAG1_WEIGHT * outputGapLag1 +
    ECONOMY_CONFIG.PHILLIPS_LAG2_WEIGHT * outputGapLag2;

  const anchorWeight =
    state.inflation <= 5.5 || state.realRate > ECONOMY_CONFIG.NEUTRAL_REAL_RATE + 0.5
      ? ECONOMY_CONFIG.EXPECTATION_ANCHOR_STRONG
      : ECONOMY_CONFIG.EXPECTATION_ANCHOR_WEAK;
  const expectationPull = anchorWeight * (ECONOMY_CONFIG.INFLATION_TARGET - state.inflation);

  const realRatePolicyEffect =
    -ECONOMY_CONFIG.REAL_RATE_DISINFLATION_FACTOR *
    (state.realRate - ECONOMY_CONFIG.NEUTRAL_REAL_RATE);

  const rawInflation =
    state.inflation + demandPressure + expectationPull + realRatePolicyEffect + shockInflation;
  const newInflation = round2(clamp(rawInflation, 0.5, 35.0));

  // 4. Taxa de Juros Real (Equação de Fisher)
  const newRealRate = round2(chosenNominalRate - newInflation);
  const newStance = getPolicyStance(newRealRate);

  // 5. Dívida Pública (% PIB) com rolagem gradual por maturidade (0.62)
  const snowballEffect =
    ((newRealRate - newGdpGrowth) / 400) *
    state.debtToGdp *
    ECONOMY_CONFIG.DEBT_ROLLOVER_SENSITIVITY;
  const cyclicalRevenue = (0.34 * (newGdpGrowth - ECONOMY_CONFIG.POTENTIAL_GDP_GROWTH)) / 4;
  const primaryBalanceQ = cfg.structuralPrimaryBalanceQ + cyclicalRevenue - shockFiscal;
  const newDebtToGdp = round2(clamp(state.debtToGdp + snowballEffect - primaryBalanceQ, 20.0, 150.0));

  // 6. Popularidade / Sustentabilidade do Mandato
  const inflationPenalty =
    newInflation > ECONOMY_CONFIG.INFLATION_BAND_HIGH
      ? Math.pow(newInflation - ECONOMY_CONFIG.INFLATION_BAND_HIGH, 1.08) * 0.56
      : newInflation < 1.5
      ? (1.5 - newInflation) * 0.9
      : -1.4;

  const growthEffect =
    newGdpGrowth >= 1.2
      ? Math.min(3.2, (newGdpGrowth - 1.2) * 1.05)
      : (newGdpGrowth - 1.2) * 1.55;

  const debtConfidencePenalty = newDebtToGdp > 100 ? (newDebtToGdp - 100) * 0.16 : 0;
  const abruptMoveFriction = Math.abs(chosenNominalRate - state.nominalRate) >= 2.25 ? 0.5 : 0;

  const newPopularity = round2(
    clamp(
      state.popularity + growthEffect - inflationPenalty - debtConfidencePenalty - abruptMoveFriction,
      0,
      100
    )
  );

  const deltas: TurnDeltas = {
    nominalRate: round2(chosenNominalRate - state.nominalRate),
    realRate: round2(newRealRate - state.realRate),
    inflation: round2(newInflation - state.inflation),
    gdpGrowth: round2(newGdpGrowth - state.gdpGrowth),
    creditCost: round2(newCreditCost - state.creditCost),
    debtToGdp: round2(newDebtToGdp - state.debtToGdp),
    popularity: round2(newPopularity - state.popularity),
  };

  const minuteNote = buildMinuteNote(
    currentQuarter,
    chosenNominalRate,
    state.nominalRate,
    {
      realRate: newRealRate,
      inflation: newInflation,
      gdpGrowth: newGdpGrowth,
      debtToGdp: newDebtToGdp,
    },
    deltas,
    activeShock
  );

  const snapshot: QuarterSnapshot = {
    quarter: currentQuarter,
    nominalRate: chosenNominalRate,
    realRate: newRealRate,
    inflation: newInflation,
    gdpGrowth: newGdpGrowth,
    creditCost: newCreditCost,
    bankSpread: newSpread,
    debtToGdp: newDebtToGdp,
    popularity: newPopularity,
    stance: newStance,
    minuteNote,
    activeShock,
  };

  // Condições de Derrota Antecipada (ajustadas por cenário)
  let endReason: EndReason | null = null;
  if (newInflation > cfg.limits.maxInflation) {
    endReason = 'HYPERINFLATION';
  } else if (newGdpGrowth < cfg.limits.minGdp) {
    endReason = 'DEPRESSION';
  } else if (newDebtToGdp > cfg.limits.maxDebt) {
    endReason = 'DEBT_CRISIS';
  } else if (newPopularity < cfg.limits.minPopularity) {
    endReason = 'POLITICAL_CRISIS';
  } else if (currentQuarter >= ECONOMY_CONFIG.TOTAL_QUARTERS) {
    endReason = 'VICTORY';
  }

  const nextQuarterNumber = currentQuarter + 1;
  const upcomingShock =
    endReason === null ? cfg.shocks.find((s) => s.quarter === nextQuarterNumber) ?? null : null;

  const nextState: SimulationState = {
    scenarioId: state.scenarioId,
    quarter: nextQuarterNumber,
    nominalRate: chosenNominalRate,
    realRate: newRealRate,
    inflation: newInflation,
    gdpGrowth: newGdpGrowth,
    prevGdpGrowth: state.gdpGrowth,
    creditCost: newCreditCost,
    bankSpread: newSpread,
    debtToGdp: newDebtToGdp,
    popularity: newPopularity,
    history: [...state.history, snapshot],
    lastDeltas: deltas,
    shownCriticalCards: state.shownCriticalCards,
    pendingCriticalCard: null,
    upcomingShock,
    endReason,
    highInflationStreak: newInflation > 10 ? state.highInflationStreak + 1 : 0,
    hintsConsulted: state.hintsConsulted,
    lastHintQuarter: state.lastHintQuarter,
  };

  const triggeredCard = detectCriticalCard(nextState, endReason);
  if (triggeredCard) {
    nextState.pendingCriticalCard = triggeredCard;
    nextState.shownCriticalCards = [...nextState.shownCriticalCards, triggeredCard];
  }

  return nextState;
}

/**
 * Avalia o desempenho completo do mandato para a tela final de relatório.
 * Nota: consultar o Consultor Econômico (hintsConsulted) NUNCA penaliza a nota.
 */
export function evaluateEndGame(state: SimulationState): EvaluationResult {
  const played = state.history.slice(1);
  const count = Math.max(1, played.length);

  const avgInflation = round2(played.reduce((acc, s) => acc + s.inflation, 0) / count);
  const avgGdp = round2(played.reduce((acc, s) => acc + s.gdpGrowth, 0) / count);
  const quartersInTarget = played.filter(
    (s) =>
      s.inflation >= ECONOMY_CONFIG.INFLATION_BAND_LOW &&
      s.inflation <= ECONOMY_CONFIG.INFLATION_BAND_HIGH
  ).length;

  const finalDebt = state.debtToGdp;
  const finalPopularity = state.popularity;
  const limits = SCENARIOS[state.scenarioId].limits;

  if (state.endReason && state.endReason !== 'VICTORY') {
    const failTitles: Record<Exclude<EndReason, 'VICTORY'>, { title: string; desc: string }> = {
      HYPERINFLATION: {
        title: 'Desancoragem Severa',
        desc: `A inflação ultrapassou ${limits.maxInflation.toFixed(0)}% a.a., corroendo o poder de compra e destruindo a credibilidade da moeda.`,
      },
      DEPRESSION: {
        title: 'Ortodoxia Excessiva',
        desc: `O aperto monetário contraiu o PIB abaixo de ${limits.minGdp.toFixed(1)}%, gerando grave depressão.`,
      },
      DEBT_CRISIS: {
        title: 'Dominância Fiscal',
        desc: `A Dívida Pública rompeu ${limits.maxDebt.toFixed(0)}% do PIB sob efeito bola de neve, inviabilizando a rolagem de títulos.`,
      },
      POLITICAL_CRISIS: {
        title: 'Perda de Sustentabilidade',
        desc: `A combinação de inflação elevada e estagnação reduziu a sustentabilidade do mandato abaixo de ${limits.minPopularity.toFixed(0)}%.`,
      },
    };
    const info = failTitles[state.endReason];
    return {
      grade: 'D',
      profileTitle: info.title,
      profileDescription: info.desc,
      score: Math.round(clamp((played.length / ECONOMY_CONFIG.TOTAL_QUARTERS) * 40, 5, 42)),
      avgInflation,
      avgGdp,
      finalDebt,
      finalPopularity,
      quartersInTarget,
    };
  }

  const inflationDeviation = Math.abs(state.inflation - ECONOMY_CONFIG.INFLATION_TARGET);
  const inflationScore = clamp(36 - inflationDeviation * 4.8 + quartersInTarget * 0.9, 0, 40);
  const gdpScore = clamp(25 - Math.abs(avgGdp - 2.5) * 4.2 + (avgGdp > 1.4 ? 5 : 0), 0, 30);
  const initialDebt = SCENARIOS[state.scenarioId].initialDebt;
  const debtChange = finalDebt - initialDebt;
  const fiscalScore = clamp(18 - Math.max(0, debtChange) * 0.55 - Math.max(0, finalDebt - 92) * 0.35, 0, 20);
  const popScore = clamp((finalPopularity / 100) * 10, 0, 10);

  const totalScore = Math.round(clamp(inflationScore + gdpScore + fiscalScore + popScore, 0, 100));

  let grade: EvaluationResult['grade'] = 'C';
  if (totalScore >= 85) grade = 'S';
  else if (totalScore >= 73) grade = 'A';
  else if (totalScore >= 58) grade = 'B';
  else if (totalScore >= 44) grade = 'C';
  else grade = 'D';

  let profileTitle = 'Equilibrista Institucional';
  let profileDescription =
    'Conduziu a taxa básica com prudência, mantendo a gangorra entre crescimento econômico e estabilidade de preços.';

  if (avgInflation > 6.5 && avgGdp > 2.2) {
    profileTitle = 'Populista Inflacionário';
    profileDescription =
      'Priorizou estímulos de curto prazo com juros reais baixos; manteve atividade aquecida, mas deixou herança inflacionária elevada.';
  } else if (state.inflation <= 4.5 && avgGdp < 1.1) {
    profileTitle = 'Ortodoxo Rigoroso';
    profileDescription =
      'Manteve o controle implacável da inflação com juros reais elevados, sacrificando parte relevante do crescimento do PIB.';
  } else if (grade === 'S' || grade === 'A') {
    profileTitle = 'Equilibrista Institucional';
    profileDescription =
      'Dominou as defasagens da política monetária e absorveu choques exógenos preservando metas de inflação, emprego e estabilidade fiscal.';
  } else if (finalDebt > 94) {
    profileTitle = 'Gestor sob Tensão Fiscal';
    profileDescription =
      'Completou o mandato, mas a trajetória da dívida pública elevou o spread bancário e exigiu equilíbrio delicado dos juros.';
  }

  return {
    grade,
    profileTitle,
    profileDescription,
    score: totalScore,
    avgInflation,
    avgGdp,
    finalDebt,
    finalPopularity,
    quartersInTarget,
  };
}
