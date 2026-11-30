import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  RotateCcw,
  Gavel,
  Zap,
  ChevronLeft,
  Lightbulb,
  X,
  TrendingUp,
  Snowflake,
  CheckCircle2,
  HelpCircle,
  Settings,
  ClipboardList,
} from 'lucide-react';
import {
  ECONOMY_CONFIG,
  GameState,
  SCENARIOS,
  ScenarioId,
} from './engine/economyConfig';
import {
  SimulationState,
  advanceQuarter,
  computePreviewEffects,
  createInitialState,
  evaluateEndGame,
  generateEconomicHint,
} from './engine/economyEngine';
import { AudioFX } from './audio/audioFx';
import { SeesawCanvas } from './components/SeesawCanvas';
import { TransmissionNetwork } from './components/TransmissionNetwork';
import { IndicatorSparkline } from './components/IndicatorSparkline';
import {
  CriticalCardModal,
  FormulasModal,
  HelpModal,
  HowToPlayModal,
  SettingsModal,
  WelcomeModal,
} from './components/Modals';
import { TitleMenu } from './components/TitleMenu';
import { SummaryScreen } from './components/SummaryScreen';
import { SpotlightTutorial } from './components/SpotlightTutorial';
import { MinutesModal } from './components/MinutesModal';
import {
  ScenarioRecordsMap,
  loadScenarioRecords,
  saveScenarioRecord,
} from './engine/recordsStorage';

const TUTORIAL_STORAGE_KEY = 'gangorra_tutorial_seen';
const WELCOME_STORAGE_KEY = 'gangorra_welcome_seen';

function clampRate(val: number): number {
  const stepped = Math.round(val / ECONOMY_CONFIG.RATE_STEP) * ECONOMY_CONFIG.RATE_STEP;
  return Math.max(
    ECONOMY_CONFIG.MIN_NOMINAL_RATE,
    Math.min(ECONOMY_CONFIG.MAX_NOMINAL_RATE, Math.round(stepped * 100) / 100)
  );
}

export default function App() {
  const [gameState, setGameState] = useState<GameState>('MENU');
  const [selectedScenario, setSelectedScenario] = useState<ScenarioId>('equilibrium');
  const [simState, setSimState] = useState<SimulationState>(() =>
    createInitialState('equilibrium')
  );
  const [proposedRate, setProposedRate] = useState<number>(
    SCENARIOS.equilibrium.initialRate
  );
  const [records, setRecords] = useState<ScenarioRecordsMap>(() =>
    loadScenarioRecords()
  );
  const [showRulesModal, setShowRulesModal] = useState<boolean>(false);
  const [showFormulasModal, setShowFormulasModal] = useState<boolean>(false);
  const [showHelpModal, setShowHelpModal] = useState<boolean>(false);
  const [showSettingsModal, setShowSettingsModal] = useState<boolean>(false);
  const [showMinutesModal, setShowMinutesModal] = useState<boolean>(false);
  const [hasUnreadMinute, setHasUnreadMinute] = useState<boolean>(false);
  const [showWelcomeModal, setShowWelcomeModal] = useState<boolean>(false);
  const [showAdvisor, setShowAdvisor] = useState<boolean>(false);
  const [showTutorial, setShowTutorial] = useState<boolean>(false);

  // Ativação automática segura da trilha sonora na primeira interação do jogador
  useEffect(() => {
    const unlockOnce = () => {
      AudioFX.unlockAndStartMusic();
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('keydown', unlockOnce);
    };
    window.addEventListener('pointerdown', unlockOnce, { passive: true });
    window.addEventListener('keydown', unlockOnce);
    return () => {
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('keydown', unlockOnce);
    };
  }, []);

  // Música dinâmica na partida (tensão sutil quando algum indicador entra em zona crítica)
  useEffect(() => {
    const inGameplay = gameState === 'PLAYING' || gameState === 'CRITICAL_CARD';
    const isCritical =
      simState.inflation > 10.5 ||
      simState.gdpGrowth < -1.2 ||
      simState.debtToGdp >= 95 ||
      simState.popularity < 30 ||
      simState.realRate < 0;
    AudioFX.setMusicContext(inGameplay, isCritical);
  }, [
    gameState,
    simState.debtToGdp,
    simState.gdpGrowth,
    simState.inflation,
    simState.popularity,
    simState.realRate,
  ]);

  const startScenario = useCallback((scenarioId: ScenarioId) => {
    const fresh = createInitialState(scenarioId);
    setSimState(fresh);
    setProposedRate(fresh.nominalRate);
    setShowAdvisor(false);
    setShowHelpModal(false);
    setShowSettingsModal(false);
    setShowMinutesModal(false);
    setHasUnreadMinute(fresh.upcomingShock !== null);
    setGameState('PLAYING');
    try {
      const welcomeSeen = localStorage.getItem(WELCOME_STORAGE_KEY) === 'true';
      const tutorialSeen = localStorage.getItem(TUTORIAL_STORAGE_KEY) === 'true';
      if (!welcomeSeen) {
        setShowWelcomeModal(true);
        setShowTutorial(false);
      } else if (!tutorialSeen) {
        setShowWelcomeModal(false);
        setShowTutorial(true);
      }
    } catch {
      // ignore storage errors
    }
    AudioFX.playGavel();
  }, []);

  const handleCloseTutorial = useCallback(() => {
    setShowTutorial(false);
    try {
      localStorage.setItem(TUTORIAL_STORAGE_KEY, 'true');
    } catch {
      // ignore storage errors
    }
  }, []);

  const handleWelcomeStartWithTour = useCallback(() => {
    setShowWelcomeModal(false);
    try {
      localStorage.setItem(WELCOME_STORAGE_KEY, 'true');
    } catch {
      // ignore storage errors
    }
    setShowTutorial(true);
  }, []);

  const handleWelcomeGoDirect = useCallback(() => {
    setShowWelcomeModal(false);
    setShowTutorial(false);
    try {
      localStorage.setItem(WELCOME_STORAGE_KEY, 'true');
      localStorage.setItem(TUTORIAL_STORAGE_KEY, 'true');
    } catch {
      // ignore storage errors
    }
  }, []);

  const handleStartFromMenu = useCallback(() => {
    startScenario(selectedScenario);
  }, [selectedScenario, startScenario]);

  const handleRestartMandate = useCallback(() => {
    startScenario(simState.scenarioId);
  }, [simState.scenarioId, startScenario]);

  const handleRateChange = useCallback((nextRate: number) => {
    const clamped = clampRate(nextRate);
    setProposedRate((prev) => {
      if (prev !== clamped) {
        AudioFX.playTick((clamped - ECONOMY_CONFIG.MIN_NOMINAL_RATE) / 2);
      }
      return clamped;
    });
  }, []);

  const handleToggleAdvisor = useCallback(() => {
    setShowAdvisor((prev) => {
      const opening = !prev;
      if (opening) {
        AudioFX.playTick(5);
        setSimState((curr) =>
          curr.lastHintQuarter === curr.quarter
            ? curr
            : {
                ...curr,
                hintsConsulted: curr.hintsConsulted + 1,
                lastHintQuarter: curr.quarter,
              }
        );
      }
      return opening;
    });
  }, []);

  const handleCommitQuarter = useCallback(() => {
    if (gameState !== 'PLAYING') return;

    const next = advanceQuarter(simState, proposedRate);
    setSimState(next);
    setProposedRate(next.nominalRate);
    setShowAdvisor(false);
    setShowMinutesModal(false);

    if (next.endReason !== null) {
      const endEval = evaluateEndGame(next);
      const updatedRecords = saveScenarioRecord(
        next.scenarioId,
        endEval.grade,
        endEval.score,
        next.endReason === 'VICTORY'
      );
      setRecords(updatedRecords);
      AudioFX.playEndChord(next.endReason === 'VICTORY');
      setGameState('SUMMARY');
      return;
    }

    setHasUnreadMinute(true);

    if (next.pendingCriticalCard !== null) {
      AudioFX.playCriticalAlert();
      setGameState('CRITICAL_CARD');
      return;
    }

    AudioFX.playGavel();
  }, [gameState, proposedRate, simState]);

  const handleAcknowledgeCriticalCard = useCallback(() => {
    setSimState((prev) => ({ ...prev, pendingCriticalCard: null }));
    setGameState('PLAYING');
    AudioFX.playTick(4);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (showTutorial) {
        return;
      }

      if (
        showRulesModal ||
        showFormulasModal ||
        showHelpModal ||
        showSettingsModal ||
        showMinutesModal ||
        showWelcomeModal
      ) {
        if (e.key === 'Escape') {
          setShowRulesModal(false);
          setShowFormulasModal(false);
          setShowHelpModal(false);
          setShowSettingsModal(false);
          setShowMinutesModal(false);
          if (showWelcomeModal) {
            handleWelcomeGoDirect();
          }
        }
        return;
      }

      if (showAdvisor && e.key === 'Escape') {
        setShowAdvisor(false);
        return;
      }

      if (e.key === 'm' || e.key === 'M') {
        AudioFX.unlockAndStartMusic();
        AudioFX.toggleMusic();
        return;
      }

      if (gameState === 'MENU' && e.key === 'Enter') {
        handleStartFromMenu();
        return;
      }

      if (gameState === 'PLAYING') {
        if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
          e.preventDefault();
          handleRateChange(proposedRate + ECONOMY_CONFIG.RATE_STEP);
        } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
          e.preventDefault();
          handleRateChange(proposedRate - ECONOMY_CONFIG.RATE_STEP);
        } else if (e.key === 'Enter' && document.activeElement?.tagName !== 'BUTTON') {
          e.preventDefault();
          handleCommitQuarter();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    gameState,
    handleCommitQuarter,
    handleRateChange,
    handleStartFromMenu,
    handleWelcomeGoDirect,
    proposedRate,
    showAdvisor,
    showFormulasModal,
    showHelpModal,
    showMinutesModal,
    showRulesModal,
    showSettingsModal,
    showTutorial,
    showWelcomeModal,
  ]);

  const preview = useMemo(
    () => computePreviewEffects(simState, proposedRate),
    [simState, proposedRate]
  );

  const advisorHint = useMemo(
    () => generateEconomicHint(simState, proposedRate),
    [simState, proposedRate]
  );

  const evaluation = useMemo(() => evaluateEndGame(simState), [simState]);

  if (gameState === 'MENU') {
    return (
      <>
        <TitleMenu
          selectedScenario={selectedScenario}
          records={records}
          onSelectScenario={(id) => {
            setSelectedScenario(id);
          }}
          onStartGame={handleStartFromMenu}
          onOpenRules={() => setShowRulesModal(true)}
          onOpenFormulas={() => setShowFormulasModal(true)}
        />
        {showRulesModal && <HowToPlayModal onClose={() => setShowRulesModal(false)} />}
        {showFormulasModal && <FormulasModal onClose={() => setShowFormulasModal(false)} />}
      </>
    );
  }

  if (gameState === 'SUMMARY') {
    return (
      <SummaryScreen
        state={simState}
        evaluation={evaluation}
        onRestartScenario={handleRestartMandate}
        onBackToMenu={() => setGameState('MENU')}
      />
    );
  }

  const scenario = SCENARIOS[simState.scenarioId];

  // Séries históricas
  const inflationSeries = simState.history.map((h) => h.inflation);
  const gdpSeries = simState.history.map((h) => h.gdpGrowth);
  const creditSeries = simState.history.map((h) => h.creditCost);
  const debtSeries = simState.history.map((h) => h.debtToGdp);
  const popSeries = simState.history.map((h) => h.popularity);

  const inflationStatus =
    simState.inflation > 12
      ? { text: 'Desancorada', tone: 'crimson' as const }
      : simState.inflation > ECONOMY_CONFIG.INFLATION_BAND_HIGH || simState.inflation < 2.0
      ? { text: 'Fora da Meta', tone: 'amber' as const }
      : { text: 'Na Meta', tone: 'emerald' as const };

  const gdpStatus =
    simState.gdpGrowth < 0
      ? { text: 'Recessão', tone: 'crimson' as const }
      : simState.gdpGrowth < 1.2
      ? { text: 'Estagnação', tone: 'amber' as const }
      : simState.gdpGrowth < 1.5
      ? { text: 'Lento', tone: 'amber' as const }
      : simState.gdpGrowth <= 3.5
      ? { text: 'Sustentável', tone: 'emerald' as const }
      : { text: 'Aquecido', tone: 'amber' as const };

  const creditStatus =
    simState.creditCost > 18
      ? { text: 'Restritivo', tone: 'crimson' as const }
      : simState.creditCost > 13.5
      ? { text: 'Elevado', tone: 'amber' as const }
      : { text: 'Moderado', tone: 'emerald' as const };

  const debtStatus =
    simState.debtToGdp >= 98
      ? { text: 'Risco Fiscal', tone: 'crimson' as const }
      : simState.debtToGdp >= 82
      ? { text: 'Atenção', tone: 'amber' as const }
      : { text: 'Estável', tone: 'emerald' as const };

  const popStatus =
    simState.popularity < 30
      ? { text: 'Crise', tone: 'crimson' as const }
      : simState.popularity < 50
      ? { text: 'Desgaste', tone: 'amber' as const }
      : { text: 'Sustentado', tone: 'emerald' as const };

  const stanceLabel =
    preview.proposedRealRate < 0
      ? 'Expansionista (Real Negativo)'
      : preview.stance === 'EXPANSIONISTA'
      ? 'Expansionista'
      : preview.stance === 'CONTRACIONISTA'
      ? 'Contracionista'
      : 'Neutra';

  const stanceColor =
    preview.proposedRealRate < 0
      ? 'text-red-400'
      : preview.stance === 'EXPANSIONISTA'
      ? 'text-sky-400'
      : preview.stance === 'CONTRACIONISTA'
      ? 'text-amber-400'
      : 'text-emerald-400';

  const rateDelta = proposedRate - simState.nominalRate;

  // Diagnóstico Rápido em 1 linha simples e direta (baseado no estado atual)
  const quickDiagnosis =
    simState.inflation > ECONOMY_CONFIG.INFLATION_BAND_HIGH || simState.realRate < 3.5
      ? {
          icon: TrendingUp,
          text: 'Economia aquecida/inflação alta: SUBA a Selic para frear preços.',
          colorClass: 'text-amber-300 border-amber-500/35 bg-amber-500/10',
          iconClass: 'text-amber-400',
        }
      : simState.gdpGrowth < 1.5 && simState.inflation <= 5.5
      ? {
          icon: Snowflake,
          text: 'Economia lenta: BAIXE a Selic para estimular crescimento e empregos.',
          colorClass: 'text-sky-300 border-sky-500/35 bg-sky-500/10',
          iconClass: 'text-sky-400',
        }
      : {
          icon: CheckCircle2,
          text: 'Economia equilibrada: mantenha ou faça ajustes finos na Selic.',
          colorClass: 'text-emerald-300 border-emerald-500/35 bg-emerald-500/10',
          iconClass: 'text-emerald-400',
        };

  // Previsão de impacto imediato/próximos turnos ao mover o slider da Selic
  const sliderForecastText =
    preview.proposedRealRate < 0
      ? `Selic em ${proposedRate.toFixed(2).replace('.', ',')}% → Estímulo forte (juro abaixo da inflação); pressiona preços`
      : preview.stance === 'EXPANSIONISTA'
      ? `Selic em ${proposedRate.toFixed(2).replace('.', ',')}% → Estimula consumo e PIB, mas pressiona a inflação`
      : preview.stance === 'CONTRACIONISTA'
      ? `Selic em ${proposedRate.toFixed(2).replace('.', ',')}% → Freia consumo e reduz inflação nos próximos turnos`
      : `Selic em ${proposedRate.toFixed(2).replace('.', ',')}% → Postura neutra; mantém ritmo atual sem choques`;

  const DiagnosisIcon = quickDiagnosis.icon;

  return (
    <div className="min-h-[100dvh] lg:h-[100dvh] lg:max-h-[100vh] lg:overflow-hidden w-full bg-[#0B1120] text-slate-100 flex flex-col">
      {/* Cabeçalho Fino (52px) */}
      <header className="h-[52px] shrink-0 border-b border-slate-800/90 bg-[#0B1120] px-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setGameState('MENU')}
            className="inline-flex items-center gap-1 text-[13px] font-medium text-slate-400 hover:text-slate-100 transition-colors cursor-pointer shrink-0"
          >
            <ChevronLeft className="w-4 h-4" />
            Menu
          </button>
          <span className="text-slate-700" aria-hidden="true">
            |
          </span>
          <span className="font-display text-base sm:text-lg font-bold text-slate-50 whitespace-nowrap shrink-0">
            Gangorra Monetária
          </span>
        </div>

        <div data-tour="header-tools" className="flex items-center gap-3 sm:gap-4 min-w-0">
          <div className="flex items-center gap-2.5 text-[14px] font-mono tabular-nums whitespace-nowrap">
            <span className="font-semibold text-amber-400">
              T{simState.quarter}/{ECONOMY_CONFIG.TOTAL_QUARTERS}
            </span>
            <span className="text-slate-600 hidden sm:inline" aria-hidden="true">
              ·
            </span>
            <span className="text-slate-300 hidden sm:inline">{scenario.name}</span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={handleToggleAdvisor}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                showAdvisor
                  ? 'bg-amber-500/15 border-amber-500 text-amber-300'
                  : 'bg-[#0F172A] border-slate-800 hover:border-amber-500/60 text-slate-200'
              }`}
            >
              <Lightbulb className="w-3.5 h-3.5 text-amber-400" />
              <span>Dica</span>
            </button>

            <button
              type="button"
              data-tour="ata-button"
              onClick={() => {
                setShowAdvisor(false);
                setShowHelpModal(false);
                setShowSettingsModal(false);
                setHasUnreadMinute(false);
                setShowMinutesModal(true);
              }}
              className={`relative inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                showMinutesModal
                  ? 'bg-sky-500/15 border-sky-500 text-sky-300'
                  : 'bg-[#0F172A] border-slate-800 hover:border-sky-500/60 text-slate-200'
              }`}
            >
              <ClipboardList className="w-3.5 h-3.5 text-sky-400" />
              <span>Ata</span>
              {hasUnreadMinute && (
                <span
                  aria-label="Nova atualização na Ata"
                  className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-amber-400 ring-2 ring-[#0B1120]"
                />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setShowAdvisor(false);
                setShowSettingsModal(false);
                setShowMinutesModal(false);
                setShowHelpModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#0F172A] border border-slate-800 hover:border-emerald-500/60 text-[13px] font-medium text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
            >
              <HelpCircle className="w-3.5 h-3.5 text-emerald-400" />
              <span>Ajuda</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setShowAdvisor(false);
                setShowHelpModal(false);
                setShowMinutesModal(false);
                setShowSettingsModal(true);
              }}
              aria-label="Configurações"
              title="Configurações"
              className="inline-flex items-center justify-center p-2 rounded-lg bg-[#0F172A] border border-slate-800 hover:border-slate-600 text-slate-200 transition-colors cursor-pointer"
            >
              <Settings className="w-4 h-4 text-slate-300" />
            </button>

            <button
              type="button"
              onClick={handleRestartMandate}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#0F172A] border border-slate-800 hover:border-slate-700 text-[13px] font-medium text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
              title="Reiniciar Mandato"
            >
              <RotateCcw className="w-3.5 h-3.5 text-slate-400" />
              <span className="hidden md:inline">Reiniciar</span>
            </button>
          </div>
        </div>
      </header>

      {/* Popover Opcional: Consultor Econômico */}
      {showAdvisor && (
        <div
          role="dialog"
          aria-label="Consultor Econômico"
          className="fixed top-[60px] right-4 z-40 w-[min(420px,calc(100vw-2rem))] rounded-xl bg-[#111A2E] border border-amber-500/60 shadow-2xl p-4 space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2 text-[14px] font-semibold text-amber-400">
              <Lightbulb className="w-4 h-4 shrink-0" />
              <span>Consultor Econômico · T{simState.quarter}</span>
            </div>
            <button
              type="button"
              onClick={() => setShowAdvisor(false)}
              aria-label="Fechar dica"
              className="p-1 rounded-md text-slate-400 hover:text-slate-100 hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="text-[15px] font-semibold text-slate-50">
            {advisorHint.headline}
          </div>
          <p className="text-[13px] text-slate-300 leading-relaxed">
            {advisorHint.diagnosis}
          </p>
          <p className="text-[13px] font-medium text-emerald-300 leading-relaxed pt-1 border-t border-slate-800">
            {advisorHint.recommendation}
          </p>
        </div>
      )}

      {/* Grid Compacto de 3 Colunas (100% dentro de 100dvh) */}
      <main className="flex-1 min-h-0 max-w-[1440px] w-full mx-auto p-3 grid grid-cols-1 lg:grid-cols-12 gap-3">
        {/* COLUNA ESQUERDA: Controle de Juros & Gangorra */}
        <div className="lg:col-span-4 flex flex-col gap-3 min-h-0">
          <section
            data-tour="rate-panel"
            aria-label="Controle da Taxa Básica de Juros"
            className="shrink-0 rounded-xl bg-[#0F172A] border border-slate-800 p-3.5 space-y-2.5"
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-[16px] font-semibold text-slate-50">
                  Taxa Básica (Selic)
                </h2>
                <button
                  type="button"
                  onClick={handleToggleAdvisor}
                  className="inline-flex items-center gap-1 text-[13px] text-amber-400 hover:text-amber-300 transition-colors cursor-pointer mt-0.5"
                >
                  <Lightbulb className="w-3.5 h-3.5" />
                  <span>Pedir Dica</span>
                </button>
              </div>

              <div className="text-right font-mono tabular-nums">
                <div className="text-[28px] leading-none font-bold text-amber-400">
                  {proposedRate.toFixed(2).replace('.', ',')}%
                </div>
                <div className="text-[13px] text-slate-400 mt-1">
                  {rateDelta >= 0 ? '+' : ''}
                  {rateDelta.toFixed(2).replace('.', ',')} p.p. vs T{simState.quarter - 1}
                </div>
              </div>
            </div>

            {/* Slider */}
            <div className="space-y-1">
              <input
                type="range"
                min={ECONOMY_CONFIG.MIN_NOMINAL_RATE}
                max={ECONOMY_CONFIG.MAX_NOMINAL_RATE}
                step={ECONOMY_CONFIG.RATE_STEP}
                value={proposedRate}
                onChange={(e) => handleRateChange(parseFloat(e.target.value))}
                aria-label="Taxa Básica de Juros Nominal"
                className="monetary-slider w-full"
              />
              <div className="flex justify-between text-[13px] font-mono text-slate-400 tabular-nums">
                <span>2%</span>
                <span>8%</span>
                <span>14%</span>
                <span>20%</span>
                <span>25%</span>
              </div>
            </div>

            {/* Botões de incremento */}
            <div className="grid grid-cols-4 gap-2">
              {[-0.5, -0.25, 0.25, 0.5].map((step) => (
                <button
                  key={step}
                  type="button"
                  onClick={() => handleRateChange(proposedRate + step)}
                  className="py-1.5 px-2 rounded-lg bg-[#090E1A] border border-slate-800 hover:border-amber-500/60 hover:text-amber-300 font-mono text-[13px] font-semibold text-slate-200 transition-colors cursor-pointer tabular-nums whitespace-nowrap"
                >
                  {step > 0
                    ? `+${step.toFixed(2).replace('.', ',')}`
                    : step.toFixed(2).replace('.', ',')}
                </button>
              ))}
            </div>

            {/* Juro Real + Previsão de impacto em destaque ao mover o slider */}
            <div className="rounded-lg bg-[#090E1A] border border-slate-800 px-3 py-2 space-y-1">
              <div className="flex items-center justify-between gap-2 text-[13.5px] font-mono tabular-nums">
                <span className="text-slate-300">
                  Juro Real:{' '}
                  <strong className={stanceColor}>
                    {preview.proposedRealRate >= 0 ? '+' : ''}
                    {preview.proposedRealRate.toFixed(2).replace('.', ',')}%
                  </strong>
                </span>
                <span className={`font-semibold ${stanceColor}`}>{stanceLabel}</span>
              </div>
              <div className="text-[13px] font-medium text-amber-200/95 leading-snug">
                {sliderForecastText}
              </div>
            </div>

            {/* Indicador de Diagnóstico Rápido */}
            <div
              className={`rounded-lg border px-2.5 py-1.5 flex items-center gap-2 text-[13px] font-medium ${quickDiagnosis.colorClass}`}
            >
              <DiagnosisIcon className={`w-4 h-4 shrink-0 ${quickDiagnosis.iconClass}`} />
              <span className="whitespace-normal leading-[1.3]">{quickDiagnosis.text}</span>
            </div>

            {/* Botão Confirmar Turno */}
            <button
              type="button"
              data-tour="commit-button"
              onClick={handleCommitQuarter}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.99] text-slate-950 font-semibold text-[15px] transition-all cursor-pointer whitespace-nowrap"
            >
              <Gavel className="w-4 h-4" />
              Encerrar Reunião (T{simState.quarter}/16)
            </button>
          </section>

          {/* Gangorra Econômica redimensionável */}
          <section
            data-tour="seesaw-panel"
            aria-label="A Gangorra Econômica"
            className="flex-1 min-h-0 rounded-xl bg-[#0F172A] border border-slate-800 p-3.5 flex flex-col gap-2"
          >
            <div className="flex items-center justify-between gap-2 shrink-0">
              <h2 className="text-[15px] font-semibold text-slate-100">
                A Gangorra Econômica
              </h2>
              <span className="text-[13px] font-mono text-slate-300 tabular-nums">
                Juro Neutro: {ECONOMY_CONFIG.NEUTRAL_REAL_RATE.toFixed(2).replace('.', ',')}%
              </span>
            </div>
            <div className="flex-1 min-h-0">
              <SeesawCanvas
                targetAngleNorm={preview.seesawTargetAngle}
                disequilibrium={preview.disequilibriumMagnitude}
                realRate={preview.proposedRealRate}
                inflation={simState.inflation}
                gdpGrowth={simState.gdpGrowth}
                debtToGdp={simState.debtToGdp}
                stance={preview.stance}
              />
            </div>
          </section>
        </div>

        {/* COLUNA CENTRAL: Causa e Consequência (+ Evento se houver) */}
        <div className="lg:col-span-4 flex flex-col gap-3 min-h-0">
          {simState.upcomingShock && (
            <div className="shrink-0 rounded-xl bg-[#161B2E] border border-amber-500/50 px-3.5 py-2.5 space-y-0.5">
              <div className="flex items-center justify-between gap-2 text-[13px] font-mono text-amber-400">
                <span className="inline-flex items-center gap-1.5 font-semibold truncate">
                  <Zap className="w-3.5 h-3.5 shrink-0" />
                  {simState.upcomingShock.title}
                </span>
                <span className="shrink-0">{simState.upcomingShock.category}</span>
              </div>
              <p className="text-[13px] text-slate-200 truncate">
                {simState.upcomingShock.economicMechanism}
              </p>
            </div>
          )}

          <TransmissionNetwork
            proposedRate={proposedRate}
            creditCost={simState.creditCost}
            gdpGrowth={simState.gdpGrowth}
            inflation={simState.inflation}
            debtToGdp={simState.debtToGdp}
            preview={preview}
          />
        </div>

        {/* COLUNA DIREITA: 5 Indicadores com altura redistribuída */}
        <div className="lg:col-span-4 flex flex-col min-h-0">
          <section
            data-tour="indicators-panel"
            aria-label="Indicadores Macroeconômicos"
            className="flex-1 min-h-0 grid grid-rows-5 gap-2.5"
          >
            <IndicatorSparkline
              label="Inflação (IPCA)"
              value={simState.inflation}
              delta={simState.lastDeltas.inflation}
              unit="% a.a."
              series={inflationSeries}
              statusText={inflationStatus.text}
              statusTone={inflationStatus.tone}
              targetBand={[
                ECONOMY_CONFIG.INFLATION_BAND_LOW,
                ECONOMY_CONFIG.INFLATION_BAND_HIGH,
              ]}
              referenceText={`Meta: 3,0% a 4,5% · Crítico: >${scenario.limits.maxInflation}%`}
              gauge={{
                min: 0,
                max: scenario.limits.maxInflation + 2,
                idealRange: [3.0, 4.5],
                dangerHighStart: scenario.limits.maxInflation,
              }}
            />

            <IndicatorSparkline
              label="PIB Anual"
              value={simState.gdpGrowth}
              delta={simState.lastDeltas.gdpGrowth}
              unit="% a.a."
              series={gdpSeries}
              statusText={gdpStatus.text}
              statusTone={gdpStatus.tone}
              referenceText={`Ideal: 1,5% a 3,5% · Crítico: <${scenario.limits.minGdp.toFixed(1).replace('.', ',')}%`}
              gauge={{
                min: scenario.limits.minGdp - 1,
                max: 7,
                idealRange: [1.5, 3.5],
                dangerLowEnd: scenario.limits.minGdp,
              }}
            />

            <IndicatorSparkline
              label="Custo do Crédito"
              value={simState.creditCost}
              delta={simState.lastDeltas.creditCost}
              unit="% a.a."
              series={creditSeries}
              statusText={creditStatus.text}
              statusTone={creditStatus.tone}
              referenceText="Ideal: até 13,5% · Elevado: >18,0%"
              gauge={{
                min: 4,
                max: 28,
                idealRange: [6, 13.5],
                dangerHighStart: 21,
              }}
            />

            <IndicatorSparkline
              label="Dívida Pública"
              value={simState.debtToGdp}
              delta={simState.lastDeltas.debtToGdp}
              unit="% PIB"
              decimals={1}
              series={debtSeries}
              statusText={debtStatus.text}
              statusTone={debtStatus.tone}
              referenceText={`Seguro: até 80% · Crítico: >${scenario.limits.maxDebt}%`}
              gauge={{
                min: 40,
                max: scenario.limits.maxDebt + 5,
                idealRange: [45, 80],
                dangerHighStart: scenario.limits.maxDebt,
              }}
            />

            <IndicatorSparkline
              label="Popularidade"
              value={simState.popularity}
              delta={simState.lastDeltas.popularity}
              unit="%"
              decimals={0}
              series={popSeries}
              statusText={popStatus.text}
              statusTone={popStatus.tone}
              referenceText={`Estável: >50% · Crítico: <${scenario.limits.minPopularity}%`}
              gauge={{
                min: 0,
                max: 100,
                idealRange: [50, 95],
                dangerLowEnd: scenario.limits.minPopularity,
              }}
            />
          </section>
        </div>
      </main>

      {/* Modais, Ata do Comitê, Boas-vindas e Tutorial Interativo */}
      {showMinutesModal && (
        <MinutesModal
          state={simState}
          onClose={() => setShowMinutesModal(false)}
        />
      )}
      {showHelpModal && (
        <HelpModal
          onClose={() => setShowHelpModal(false)}
          onStartTour={() => setShowTutorial(true)}
        />
      )}
      {showSettingsModal && (
        <SettingsModal
          onClose={() => setShowSettingsModal(false)}
          onReopenWelcome={() => setShowWelcomeModal(true)}
        />
      )}
      {showWelcomeModal && gameState === 'PLAYING' && (
        <WelcomeModal
          onStartWithTour={handleWelcomeStartWithTour}
          onGoDirectToGame={handleWelcomeGoDirect}
        />
      )}
      <SpotlightTutorial
        isOpen={showTutorial && gameState === 'PLAYING' && !showWelcomeModal}
        onComplete={handleCloseTutorial}
        onSkip={handleCloseTutorial}
      />
      {gameState === 'CRITICAL_CARD' && simState.pendingCriticalCard && (
        <CriticalCardModal
          cardId={simState.pendingCriticalCard}
          state={simState}
          onAcknowledge={handleAcknowledgeCriticalCard}
        />
      )}
    </div>
  );
}
