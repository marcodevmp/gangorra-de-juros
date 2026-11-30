import React, { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export interface TutorialStep {
  selector: string;
  title: string;
  description: string;
  accent?: 'amber' | 'emerald';
}

export const TUTORIAL_STEPS: TutorialStep[] = [
  {
    selector: '[data-tour="rate-panel"]',
    title: 'Painel da Taxa Básica de Juros',
    description:
      'Use o controle deslizante ou os botões para definir a taxa básica nominal. Observe sempre o Juro Real (taxa menos inflação) e se a postura está expansionista ou contracionista.',
    accent: 'amber',
  },
  {
    selector: '[data-tour="seesaw-panel"]',
    title: 'A Gangorra Econômica',
    description:
      'Representa em tempo real o dilema do Banco Central: inclina à esquerda com estímulo de curto prazo (PIB) e à direita com aperto monetário voltado à estabilidade de preços e fiscal.',
    accent: 'emerald',
  },
  {
    selector: '[data-tour="transmission-panel"]',
    title: 'Diagrama de Causa e Consequência',
    description:
      'Acompanhe como sua decisão se propaga pelo crédito até o PIB, inflação e dívida pública. Clique em qualquer bloco do diagrama a qualquer momento para abrir sua explicação detalhada.',
    accent: 'amber',
  },
  {
    selector: '[data-tour="indicators-panel"]',
    title: 'Indicadores Macroeconômicos',
    description:
      'Monitore os 5 indicadores vitais e seus gráficos de tendência. Se Inflação, Recessão do PIB, Dívida Pública ou Popularidade cruzarem os limites críticos, o mandato é encerrado.',
    accent: 'emerald',
  },
  {
    selector: '[data-tour="header-tools"]',
    title: 'Consultor, Ajuda e Trimestres',
    description:
      'No cabeçalho você acompanha os 16 trimestres (4 anos) do mandato, consulta o botão Dica (Consultor Econômico) e acessa Ajuda (Regras, Fórmulas e Tour) ou Configurações.',
    accent: 'amber',
  },
  {
    selector: '[data-tour="ata-button"]',
    title: 'Ata do Comitê e Choques',
    description:
      'Clique em Ata para consultar o histórico dos trimestres anteriores, ler uma reflexão sobre os dilemas do turno atual e revisar os choques externos que afetaram a economia.',
    accent: 'emerald',
  },
  {
    selector: '[data-tour="commit-button"]',
    title: 'Encerrar Reunião do Comitê',
    description:
      'Quando estiver seguro da taxa escolhida, clique aqui para confirmar o trimestre. Lembre-se de que PIB e inflação respondem com defasagem de 1 a 2 trimestres.',
    accent: 'amber',
  },
];

interface SpotlightTutorialProps {
  isOpen: boolean;
  onComplete: () => void;
  onSkip: () => void;
}

interface RectBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

export const SpotlightTutorial: React.FC<SpotlightTutorialProps> = ({
  isOpen,
  onComplete,
  onSkip,
}) => {
  const [stepIndex, setStepIndex] = useState(0);
  const [targetBox, setTargetBox] = useState<RectBox | null>(null);
  const [cardPos, setCardPos] = useState<{ left: number; top: number }>({ left: 24, top: 24 });

  const currentStep = TUTORIAL_STEPS[stepIndex];
  const isLast = stepIndex === TUTORIAL_STEPS.length - 1;

  const measureTarget = useCallback(() => {
    if (!isOpen || !currentStep) return;
    const el = document.querySelector(currentStep.selector);
    if (!el) return;

    const r = el.getBoundingClientRect();
    const pad = 6;
    const box: RectBox = {
      left: Math.max(4, r.left - pad),
      top: Math.max(4, r.top - pad),
      width: Math.min(window.innerWidth - 8, r.width + pad * 2),
      height: Math.min(window.innerHeight - 8, r.height + pad * 2),
    };
    setTargetBox(box);

    // Posiciona o cartão flutuante ao lado, abaixo ou acima sem jamais sair da tela
    const cardW = Math.min(360, window.innerWidth - 24);
    const cardH = 225;
    const margin = 14;

    let left = box.left + box.width + margin;
    let top = box.top;

    // Se não couber à direita, tenta à esquerda
    if (left + cardW > window.innerWidth - margin) {
      left = box.left - cardW - margin;
    }

    // Se não couber nem à esquerda, posiciona abaixo ou acima centralizado
    if (left < margin) {
      left = Math.max(
        margin,
        Math.min(window.innerWidth - cardW - margin, box.left + box.width / 2 - cardW / 2)
      );
      if (box.top + box.height + margin + cardH <= window.innerHeight - margin) {
        top = box.top + box.height + margin;
      } else {
        top = Math.max(margin, box.top - cardH - margin);
      }
    } else {
      top = Math.max(margin, Math.min(window.innerHeight - cardH - margin, box.top));
    }

    setCardPos({ left, top });
  }, [currentStep, isOpen]);

  useEffect(() => {
    if (isOpen) {
      setStepIndex(0);
    }
  }, [isOpen]);

  useLayoutEffect(() => {
    measureTarget();
  }, [measureTarget, stepIndex, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onResize = () => measureTarget();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [isOpen, measureTarget]);

  // Atalhos de teclado: Seta Direita, Seta Esquerda, Esc
  useEffect(() => {
    if (!isOpen) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onSkip();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        e.stopPropagation();
        if (isLast) {
          onComplete();
        } else {
          setStepIndex((i) => Math.min(TUTORIAL_STEPS.length - 1, i + 1));
        }
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        e.stopPropagation();
        setStepIndex((i) => Math.max(0, i - 1));
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [isLast, isOpen, onComplete, onSkip]);

  if (!isOpen || !currentStep || !targetBox) return null;

  const isEmerald = currentStep.accent === 'emerald';
  const spotlightBorder = isEmerald ? 'border-emerald-400' : 'border-amber-400';
  const spotlightGlow = isEmerald
    ? '0 0 0 9999px rgba(2, 6, 23, 0.78), 0 0 26px rgba(16, 185, 129, 0.4)'
    : '0 0 0 9999px rgba(2, 6, 23, 0.78), 0 0 26px rgba(245, 158, 11, 0.42)';

  return (
    <div
      className="fixed inset-0 z-50"
      role="dialog"
      aria-modal="true"
      aria-label={`Tutorial: ${currentStep.title}`}
    >
      {/* Camada bloqueadora invisível atrás do cartão */}
      <div className="fixed inset-0 z-[58]" />

      {/* Janela de Destaque (Spotlight) */}
      <div
        aria-hidden="true"
        style={{
          left: `${targetBox.left}px`,
          top: `${targetBox.top}px`,
          width: `${targetBox.width}px`,
          height: `${targetBox.height}px`,
          boxShadow: spotlightGlow,
        }}
        className={`fixed z-[59] rounded-xl border-2 ${spotlightBorder} pointer-events-none transition-all duration-200`}
      />

      {/* Cartão Flutuante de Explicação */}
      <div
        style={{
          left: `${cardPos.left}px`,
          top: `${cardPos.top}px`,
        }}
        className="fixed z-[60] w-[360px] max-w-[calc(100vw-24px)] rounded-xl bg-[#1E293B] border border-slate-600/90 shadow-2xl p-5 space-y-3 transition-all duration-200"
      >
        <div className="flex items-center justify-between gap-2 text-[13px] font-mono">
          <span className={isEmerald ? 'text-emerald-400 font-semibold' : 'text-amber-400 font-semibold'}>
            Passo {stepIndex + 1} de {TUTORIAL_STEPS.length}
          </span>
          <button
            type="button"
            onClick={onSkip}
            className="text-slate-300 hover:text-white underline underline-offset-2 cursor-pointer transition-colors"
          >
            Pular Tutorial
          </button>
        </div>

        <h3 className="text-base font-semibold text-slate-50 leading-snug">
          {currentStep.title}
        </h3>

        <p className="text-[14px] leading-[1.45] text-slate-200">
          {currentStep.description}
        </p>

        <div className="pt-2 border-t border-slate-700/80 flex items-center justify-between gap-3">
          <button
            type="button"
            disabled={stepIndex === 0}
            onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 disabled:pointer-events-none text-[13.5px] font-medium text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
          >
            <ChevronLeft className="w-4 h-4" />
            Anterior
          </button>

          <button
            type="button"
            onClick={() => {
              if (isLast) {
                onComplete();
              } else {
                setStepIndex((i) => Math.min(TUTORIAL_STEPS.length - 1, i + 1));
              }
            }}
            className="inline-flex items-center gap-1 px-4 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[13.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>{isLast ? 'Concluir e Jogar' : 'Próximo'}</span>
            {!isLast && <ChevronRight className="w-4 h-4" />}
          </button>
        </div>
      </div>
    </div>
  );
};
