import React, { useEffect, useState } from 'react';
import {
  X,
  BookOpen,
  Calculator,
  AlertTriangle,
  ShieldAlert,
  Compass,
  Volume2,
  Music,
  Eye,
  Landmark,
} from 'lucide-react';
import {
  CRITICAL_CARDS,
  CriticalCardId,
  ECONOMIC_FORMULAS,
  ECONOMY_CONFIG,
} from '../engine/economyConfig';
import { SimulationState } from '../engine/economyEngine';
import { AudioFX, AudioStateSnapshot } from '../audio/audioFx';

interface ModalWrapperProps {
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  maxWidthClass?: string;
}

const ModalWrapper: React.FC<ModalWrapperProps> = ({
  onClose,
  title,
  children,
  maxWidthClass = 'max-w-2xl',
}) => {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#050914]/85"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className={`w-full ${maxWidthClass} max-h-[88vh] flex flex-col rounded-xl bg-[#0F172A] border border-slate-700/80 shadow-2xl overflow-hidden`}
      >
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-slate-800">
          <h2 className="text-lg font-semibold text-slate-100">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="Fechar janela"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto space-y-5 text-sm text-slate-300 leading-relaxed">
          {children}
        </div>
      </div>
    </div>
  );
};

export const HowToPlayModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  return (
    <ModalWrapper onClose={onClose} title="Como Jogar e Regras do Mandato">
      <div className="flex items-start gap-3">
        <BookOpen className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
        <div>
          <h3 className="font-semibold text-slate-100 mb-1">Seu Papel: Presidente do Banco Central</h3>
          <p>
            Você conduz a política monetária por um mandato de <strong>4 anos (16 trimestres)</strong>.
            A cada reunião trimestral, sua única decisão direta é definir a <strong>Taxa Básica de Juros nominal</strong> (entre 2,00% e 25,00% a.a.) e encerrar a reunião.
          </p>
        </div>
      </div>

      <div className="border-t border-slate-800 pt-4 space-y-3">
        <h3 className="font-semibold text-slate-100">O Dilema da Gangorra e as Defasagens</h3>
        <ul className="space-y-2 text-slate-300 list-disc pl-5">
          <li>
            <strong>Canal Imediato (Crédito):</strong> Ao alterar os juros nominais, o Custo Médio do Crédito e a Taxa de Juros Real mudam no mesmo trimestre.
          </li>
          <li>
            <strong>Defasagem de 1 Trimestre (PIB e Consumo):</strong> Juros reais abaixo do neutro (<span className="font-mono text-emerald-400">r* = {ECONOMY_CONFIG.NEUTRAL_REAL_RATE.toFixed(1)}%</span>) aceleram o consumo e o PIB no trimestre seguinte. Juros acima de r* esfriam a economia.
          </li>
          <li>
            <strong>Defasagem de 1 a 2 Trimestres (Inflação):</strong> A inflação reage com atraso ao aquecimento da demanda (Curva de Phillips) e possui inércia própria.
          </li>
          <li>
            <strong>Dinâmica Fiscal (Dívida Pública):</strong> Juros reais altos encarecem a dívida; recessões reduzem a arrecadação tributária. Cuidado com o efeito bola de neve.
          </li>
        </ul>
      </div>

      <div className="border-t border-slate-800 pt-4 grid sm:grid-cols-2 gap-4">
        <div className="rounded-lg bg-[#090E1A] border border-slate-800 p-3.5">
          <h4 className="font-semibold text-emerald-400 mb-1.5">Metas de Sucesso</h4>
          <p className="text-xs text-slate-300">
            Completar os 16 trimestres mantendo a inflação dentro da banda de meta (<strong>3,0% a 4,5% a.a.</strong>), PIB próximo ao potencial (<strong>2,5% a.a.</strong>) e dívida sob controle.
          </p>
        </div>
        <div className="rounded-lg bg-[#090E1A] border border-slate-800 p-3.5">
          <h4 className="font-semibold text-red-400 mb-1.5">Condições de Derrota Imediata</h4>
          <ul className="text-xs text-slate-300 space-y-1">
            <li>· Hiperinflação: Inflação acima do teto crítico (20%–24%)</li>
            <li>· Depressão Severa: PIB abaixo do piso (-6% a -7,5%)</li>
            <li>· Crise da Dívida: Dívida Pública acima de 115%–125% do PIB</li>
            <li>· Crise Política: Popularidade abaixo de 10%–15%</li>
          </ul>
        </div>
      </div>

      <div className="flex justify-end pt-2">
        <button
          type="button"
          onClick={onClose}
          className="px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
        >
          Fechar Instruções
        </button>
      </div>
    </ModalWrapper>
  );
};

export const FormulasModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  return (
    <ModalWrapper onClose={onClose} title="Conceitos e Fórmulas do Simulador" maxWidthClass="max-w-3xl">
      <div className="flex items-start gap-3 pb-2 border-b border-slate-800">
        <Calculator className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
        <p className="text-slate-300">
          O motor macroeconômico do jogo opera de forma determinística a partir das equações estruturais abaixo, permitindo analisar claramente cada canal de transmissão.
        </p>
      </div>

      <div className="space-y-4">
        {ECONOMIC_FORMULAS.map((item) => (
          <div
            key={item.title}
            className="rounded-lg bg-[#090E1A] border border-slate-800 p-4 space-y-2"
          >
            <h3 className="font-semibold text-slate-100">{item.title}</h3>
            <div className="px-3 py-2 rounded bg-[#0F172A] border border-slate-800 font-mono text-xs sm:text-sm text-amber-300 overflow-x-auto">
              {item.equation}
            </div>
            <p className="text-xs text-slate-400 font-mono">{item.variables}</p>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">{item.pedagogy}</p>
          </div>
        ))}
      </div>

      <div className="flex justify-end pt-2">
        <button
          type="button"
          onClick={onClose}
          className="px-5 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 font-medium text-sm transition-colors cursor-pointer whitespace-nowrap"
        >
          Voltar
        </button>
      </div>
    </ModalWrapper>
  );
};

interface HelpModalProps {
  onClose: () => void;
  onStartTour: () => void;
}

/**
 * Modal unificado de Ajuda da tela de jogo (PLAYING) com 2 abas e botão para iniciar o Tour Guiado.
 */
export const HelpModal: React.FC<HelpModalProps> = ({ onClose, onStartTour }) => {
  const [activeTab, setActiveTab] = useState<'rules' | 'concepts'>('rules');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#050914]/85"
      role="dialog"
      aria-modal="true"
      aria-label="Central de Ajuda"
    >
      <div className="w-full max-w-3xl max-h-[88vh] flex flex-col rounded-xl bg-[#0F172A] border border-slate-700/80 shadow-2xl overflow-hidden">
        {/* Cabeçalho com Abas */}
        <div className="px-5 pt-4 pb-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 p-1 rounded-lg bg-[#090E1A] border border-slate-800">
            <button
              type="button"
              onClick={() => setActiveTab('rules')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-[13.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'rules'
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <BookOpen className="w-4 h-4" />
              Como Jogar & Regras
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('concepts')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-[13.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'concepts'
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Calculator className="w-4 h-4" />
              Conceitos & Fórmulas
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="Fechar ajuda"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Conteúdo da Aba Selecionada */}
        <div className="p-5 overflow-y-auto space-y-4 text-[14px] text-slate-300 leading-relaxed flex-1">
          {activeTab === 'rules' ? (
            <>
              <div className="space-y-1.5">
                <h3 className="text-base font-semibold text-slate-100">
                  Objetivo do Mandato (16 Trimestres / 4 Anos)
                </h3>
                <p>
                  Você preside o Banco Central e define a cada trimestre a <strong>Taxa Básica de Juros (Selic)</strong> entre 2,00% e 25,00% ao ano. Seu objetivo é completar os 16 trimestres equilibrando inflação na meta, crescimento econômico sustentável e dívida pública controlada.
                </p>
              </div>

              <div className="space-y-2 border-t border-slate-800 pt-4">
                <h3 className="text-base font-semibold text-slate-100">
                  Metas de Desempenho e Defasagens
                </h3>
                <ul className="space-y-2 list-disc pl-5">
                  <li>
                    <strong>Meta de Inflação:</strong> Mantenha o IPCA entre <strong>3,0% e 4,5% a.a.</strong> (centro em 3,75%).
                  </li>
                  <li>
                    <strong>Crescimento Ideal do PIB:</strong> Entre <strong>1,5% e 3,5% a.a.</strong> (potencial estrutural de 2,5%).
                  </li>
                  <li>
                    <strong>Defasagens Temporais:</strong> Mudanças na Selic afetam o Crédito imediatamente, o PIB em <strong>1 turno</strong> e a Inflação em <strong>1 a 2 turnos</strong>.
                  </li>
                </ul>
              </div>

              <div className="grid sm:grid-cols-2 gap-3 border-t border-slate-800 pt-4">
                <div className="rounded-lg bg-[#090E1A] border border-slate-800 p-3.5">
                  <h4 className="font-semibold text-emerald-400 mb-1">Vitória no Mandato</h4>
                  <p className="text-[13px] text-slate-300">
                    Chegar ao fim do 16º trimestre sem romper os limites críticos. Ao final, você recebe uma nota de <strong>S a D</strong> e seu perfil de gestor.
                  </p>
                </div>
                <div className="rounded-lg bg-[#090E1A] border border-slate-800 p-3.5">
                  <h4 className="font-semibold text-red-400 mb-1">Condições de Derrota Imediata</h4>
                  <ul className="text-[13px] text-slate-300 space-y-1">
                    <li>· Hiperinflação (acima do teto do cenário)</li>
                    <li>· Depressão Severa (queda acentuada do PIB)</li>
                    <li>· Crise da Dívida / Dominância Fiscal</li>
                    <li>· Perda de Sustentabilidade Política</li>
                  </ul>
                </div>
              </div>
            </>
          ) : (
            <div className="space-y-3.5">
              <p className="text-[14px] text-slate-300">
                Entenda as relações econômicas usadas pelo motor determinístico do simulador:
              </p>
              {ECONOMIC_FORMULAS.map((item) => (
                <div
                  key={item.title}
                  className="rounded-lg bg-[#090E1A] border border-slate-800 p-4 space-y-1.5"
                >
                  <h3 className="text-[15px] font-semibold text-slate-100">{item.title}</h3>
                  <div className="px-3 py-2 rounded bg-[#0F172A] border border-slate-800 font-mono text-[13px] text-amber-300 overflow-x-auto">
                    {item.equation}
                  </div>
                  <p className="text-[12.5px] text-slate-400 font-mono">{item.variables}</p>
                  <p className="text-[13.5px] text-slate-200 leading-relaxed">{item.pedagogy}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Rodapé com botão do Tour Guiado */}
        <div className="px-5 py-3.5 border-t border-slate-800 bg-[#090E1A]/60 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              onClose();
              onStartTour();
            }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-500/15 border border-emerald-500/60 hover:bg-emerald-500/25 text-emerald-300 font-semibold text-[13.5px] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Compass className="w-4 h-4" />
            Iniciar Tour Guiado pela Tela
          </button>

          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 font-medium text-[13.5px] transition-colors cursor-pointer whitespace-nowrap"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
};

interface SettingsModalProps {
  onClose: () => void;
  onReopenWelcome: () => void;
}

/**
 * Modal / Popover de Configurações acessível pelo botão de engrenagem na tela de jogo.
 */
export const SettingsModal: React.FC<SettingsModalProps> = ({
  onClose,
  onReopenWelcome,
}) => {
  const [audioSnap, setAudioSnap] = useState<AudioStateSnapshot>(() =>
    AudioFX.getSnapshot()
  );

  useEffect(() => {
    return AudioFX.subscribe(setAudioSnap);
  }, []);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#050914]/75"
      role="dialog"
      aria-modal="true"
      aria-label="Configurações"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-xl bg-[#0F172A] border border-slate-700 shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-800">
          <h2 className="text-base font-semibold text-slate-100">Configurações</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar configurações"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Toggle Música Ambiente */}
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <Music className="w-4 h-4 text-emerald-400 shrink-0" />
              <div>
                <div className="text-[14px] font-medium text-slate-100">Música Ambiente</div>
                <div className="text-[12.5px] text-slate-400">Trilha procedural contínua</div>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={audioSnap.musicEnabled}
              onClick={() => {
                AudioFX.unlockAndStartMusic();
                AudioFX.toggleMusic();
              }}
              className={`relative w-11 h-6 rounded-full transition-colors cursor-pointer shrink-0 ${
                audioSnap.musicEnabled ? 'bg-emerald-500' : 'bg-slate-700'
              }`}
            >
              <span
                className={`block w-4 h-4 rounded-full bg-white transition-transform ${
                  audioSnap.musicEnabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {/* Slider Volume da Música (0% a 100%, padrão 75%) */}
          <div className="rounded-lg bg-[#090E1A] border border-slate-800/90 px-3.5 py-2.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="music-volume-slider"
                className="text-[13.5px] font-medium text-slate-200"
              >
                Volume da Música
              </label>
              <span className="font-mono text-[13px] font-semibold text-emerald-400 tabular-nums">
                {audioSnap.musicVolume}%
              </span>
            </div>
            <input
              id="music-volume-slider"
              type="range"
              min={0}
              max={100}
              step={1}
              value={audioSnap.musicVolume}
              onChange={(e) => {
                AudioFX.unlockAndStartMusic();
                AudioFX.setMusicVolume(Number(e.target.value));
              }}
              aria-label="Volume da Música Ambiente"
              className={`volume-slider w-full ${
                audioSnap.musicEnabled ? 'opacity-100' : 'opacity-60'
              }`}
            />
          </div>

          {/* Toggle Efeitos Sonoros (SFX) */}
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <Volume2 className="w-4 h-4 text-amber-400 shrink-0" />
              <div>
                <div className="text-[14px] font-medium text-slate-100">Efeitos Sonoros (SFX)</div>
                <div className="text-[12.5px] text-slate-400">Cliques, alertas e decisões</div>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={audioSnap.sfxEnabled}
              onClick={() => {
                AudioFX.unlockAndStartMusic();
                AudioFX.toggleSfx();
              }}
              className={`relative w-11 h-6 rounded-full transition-colors cursor-pointer shrink-0 ${
                audioSnap.sfxEnabled ? 'bg-amber-500' : 'bg-slate-700'
              }`}
            >
              <span
                className={`block w-4 h-4 rounded-full bg-white transition-transform ${
                  audioSnap.sfxEnabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          <div className="border-t border-slate-800 pt-3">
            <button
              type="button"
              onClick={() => {
                onClose();
                onReopenWelcome();
              }}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#090E1A] border border-slate-700 hover:border-slate-500 text-[13.5px] font-medium text-slate-200 transition-colors cursor-pointer"
            >
              <Eye className="w-4 h-4 text-slate-400" />
              Rever Tela de Boas-Vindas
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface WelcomeModalProps {
  onStartWithTour: () => void;
  onGoDirectToGame: () => void;
}

/**
 * Tela Sobreposta de Boas-Vindas ao entrar no jogo pela primeira vez (ou ao rever em Configurações).
 */
export const WelcomeModal: React.FC<WelcomeModalProps> = ({
  onStartWithTour,
  onGoDirectToGame,
}) => {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#020617]/85"
      role="dialog"
      aria-modal="true"
      aria-label="Boas-vindas ao Gangorra Monetária"
    >
      <div className="w-full max-w-2xl max-h-[92vh] flex flex-col rounded-xl bg-[#0F172A] border border-amber-500/40 shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-800 flex items-center gap-3">
          <Landmark className="w-5 h-5 text-amber-400 shrink-0" />
          <div>
            <h2 className="font-display text-xl font-bold text-slate-50">
              Posse na Presidência do Banco Central
            </h2>
            <p className="text-[13px] text-slate-400">
              Guia rápido antes de iniciar o Trimestre 1
            </p>
          </div>
        </div>

        <div className="p-6 overflow-y-auto space-y-4 text-[14.5px] leading-relaxed text-slate-200">
          {/* Bloco 1 */}
          <div className="rounded-lg bg-[#090E1A] border border-slate-800 p-4 space-y-1">
            <h3 className="text-[15px] font-semibold text-amber-400">
              1. Como o Jogo Funciona
            </h3>
            <p className="text-[14px] text-slate-200">
              Você preside o Banco Central por 4 anos (16 trimestres). A cada turno, ajuste apenas a{' '}
              <strong>Taxa Básica de Juros (Selic)</strong> e encerre a reunião para acompanhar os resultados.
            </p>
          </div>

          {/* Bloco 2 */}
          <div className="rounded-lg bg-[#090E1A] border border-slate-800 p-4 space-y-2">
            <h3 className="text-[15px] font-semibold text-emerald-400">
              2. Conceitos-Chave
            </h3>
            <ul className="space-y-1.5 text-[14px] text-slate-200">
              <li>
                <strong>Juro Real (Selic - Inflação):</strong> É o que realmente acelera ou freia a economia; se ficar negativo, os preços sobem rápido.
              </li>
              <li>
                <strong>Defasagem Temporal:</strong> A Selic leva <strong>1 turno</strong> para afetar o consumo/PIB e <strong>2 turnos</strong> para refletir na inflação.
              </li>
              <li>
                <strong>A Gangorra:</strong> Juros baixos estimulam o PIB no curto prazo, mas geram inflação; juros altos seguram os preços, mas encarecem o crédito e a dívida pública.
              </li>
            </ul>
          </div>

          {/* Bloco 3 */}
          <div className="rounded-lg bg-[#090E1A] border border-slate-800 p-4 space-y-2">
            <h3 className="text-[15px] font-semibold text-sky-400">
              3. Dicas Rápidas
            </h3>
            <ul className="space-y-1.5 text-[14px] text-slate-200">
              <li>
                <strong>Inflação acima de 4,5% ou Juro Real negativo?</strong> Suba a Selic para pisar no freio.
              </li>
              <li>
                <strong>PIB fraco (&lt; 1,5%) com inflação sob controle?</strong> Reduza a Selic aos poucos para estimular a atividade.
              </li>
              <li>
                <strong>Evite mudanças bruscas:</strong> Faça ajustes graduais e observe a reação nos turnos seguintes.
              </li>
            </ul>
          </div>
        </div>

        <div className="px-6 py-4 border-t border-slate-800 bg-[#090E1A]/70 flex flex-col sm:flex-row items-center justify-end gap-3">
          <button
            type="button"
            onClick={onGoDirectToGame}
            className="w-full sm:w-auto px-5 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 font-medium text-[14px] transition-colors cursor-pointer whitespace-nowrap"
          >
            Ir Direto para o Jogo
          </button>
          <button
            type="button"
            onClick={onStartWithTour}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-[14px] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Compass className="w-4 h-4" />
            Começar com Tour Guiado
          </button>
        </div>
      </div>
    </div>
  );
};

interface CriticalCardModalProps {
  cardId: CriticalCardId;
  state: SimulationState;
  onAcknowledge: () => void;
}

export const CriticalCardModal: React.FC<CriticalCardModalProps> = ({
  cardId,
  state,
  onAcknowledge,
}) => {
  const card = CRITICAL_CARDS[cardId];
  const isCritical = card.severity === 'critical';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#050914]/90"
      role="dialog"
      aria-modal="true"
      aria-label={card.title}
    >
      <div
        className={`w-full max-w-xl rounded-xl bg-[#0F172A] border ${
          isCritical ? 'border-red-500/60' : 'border-amber-500/60'
        } shadow-2xl overflow-hidden`}
      >
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            {isCritical ? (
              <ShieldAlert className="w-5 h-5 text-red-400 shrink-0" />
            ) : (
              <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />
            )}
            <span
              className={`text-xs font-mono font-semibold uppercase tracking-wider ${
                isCritical ? 'text-red-400' : 'text-amber-400'
              }`}
            >
              Alerta Pedagógico · {card.conceptTag}
            </span>
          </div>
          <span className="text-xs font-mono text-slate-400 tabular-nums">
            Trimestre {state.quarter - 1}/16
          </span>
        </div>

        <div className="p-6 space-y-4">
          <h2 className="text-xl font-semibold text-slate-50">{card.title}</h2>
          <p className="text-sm font-medium text-slate-200 leading-relaxed">{card.summary}</p>

          <div className="grid grid-cols-3 gap-3 rounded-lg bg-[#090E1A] border border-slate-800 p-3 text-center">
            <div>
              <div className="text-[11px] text-slate-400">Juro Real (r)</div>
              <div className="font-mono text-sm font-semibold text-slate-100 tabular-nums">
                {state.realRate >= 0 ? '+' : ''}
                {state.realRate.toFixed(2).replace('.', ',')}%
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">Inflação</div>
              <div className="font-mono text-sm font-semibold text-slate-100 tabular-nums">
                {state.inflation.toFixed(2).replace('.', ',')}%
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">PIB / Dívida</div>
              <div className="font-mono text-sm font-semibold text-slate-100 tabular-nums">
                {state.gdpGrowth >= 0 ? '+' : ''}
                {state.gdpGrowth.toFixed(1).replace('.', ',')}% · {state.debtToGdp.toFixed(0)}%
              </div>
            </div>
          </div>

          <div className="space-y-2 text-sm text-slate-300 leading-relaxed">
            <p>
              <strong className="text-slate-100">Teoria Econômica: </strong>
              {card.theoryExplanation}
            </p>
            <p>
              <strong className="text-amber-400">Implicação para o Mandato: </strong>
              {card.policyImplication}
            </p>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="button"
              onClick={onAcknowledge}
              className="px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
            >
              Entendi, continuar mandato
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
