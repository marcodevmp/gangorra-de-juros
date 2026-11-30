import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { ECONOMY_CONFIG } from '../engine/economyConfig';
import { PreviewEffects } from '../engine/economyEngine';

interface TransmissionNetworkProps {
  proposedRate: number;
  creditCost: number;
  gdpGrowth: number;
  inflation: number;
  debtToGdp: number;
  preview: PreviewEffects;
}

type NodeId = 'selic' | 'credit' | 'gdp' | 'inflation' | 'debt';

interface PopoverCoords {
  left: number;
  top: number;
}

export const TransmissionNetwork: React.FC<TransmissionNetworkProps> = ({
  proposedRate,
  gdpGrowth,
  inflation,
  debtToGdp,
  preview,
}) => {
  const [activeNode, setActiveNode] = useState<NodeId | null>(null);
  const [popoverCoords, setPopoverCoords] = useState<PopoverCoords>({ left: 24, top: 24 });
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const creditColor =
    preview.proposedRealRate < 0
      ? '#EF4444'
      : preview.proposedRealRate < 4.0
      ? '#38BDF8'
      : preview.proposedRealRate > 6.5
      ? '#F59E0B'
      : '#10B981';

  const gdpArrowColor =
    preview.expectedGdpDirection === 'up'
      ? '#10B981'
      : preview.expectedGdpDirection === 'down'
      ? '#F59E0B'
      : '#64748B';

  const inflationArrowColor =
    preview.expectedInflationDirection === 'up'
      ? inflation > 6.5 || preview.proposedRealRate < 0
        ? '#EF4444'
        : '#F59E0B'
      : preview.expectedInflationDirection === 'down'
      ? '#10B981'
      : '#64748B';

  const debtArrowColor =
    preview.expectedDebtDirection === 'up'
      ? '#EF4444'
      : preview.expectedDebtDirection === 'down'
      ? '#10B981'
      : '#64748B';

  const markerFor = (hex: string) =>
    hex === '#EF4444'
      ? 'red'
      : hex === '#F59E0B'
      ? 'amber'
      : hex === '#38BDF8'
      ? 'sky'
      : hex === '#10B981'
      ? 'emerald'
      : 'slate';

  const positionPopoverFromRect = (rect: DOMRect) => {
    const cardW = Math.min(324, window.innerWidth - 24);
    const cardH = 195;
    const pad = 12;

    // Tenta posicionar à direita ou à esquerda do nó clicado; se não couber, posiciona abaixo/acima
    let left = rect.right + 12;
    if (left + cardW > window.innerWidth - pad) {
      left = rect.left - cardW - 12;
    }
    if (left < pad) {
      left = Math.max(pad, Math.min(window.innerWidth - cardW - pad, rect.left + rect.width / 2 - cardW / 2));
    }

    let top = rect.top + rect.height / 2 - cardH / 2;
    if (top + cardH > window.innerHeight - pad) {
      top = window.innerHeight - cardH - pad;
    }
    if (top < pad) {
      top = pad;
    }

    setPopoverCoords({ left, top });
  };

  const handleNodeClick = (nodeId: NodeId, e: React.MouseEvent<SVGGElement>) => {
    e.stopPropagation();
    if (activeNode === nodeId) {
      setActiveNode(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    positionPopoverFromRect(rect);
    setActiveNode(nodeId);
  };

  // Fechar ao clicar fora ou pressionar Esc
  useEffect(() => {
    if (!activeNode) return;

    const handleOutsideClick = (ev: MouseEvent) => {
      if (popoverRef.current && popoverRef.current.contains(ev.target as Node)) {
        return;
      }
      setActiveNode(null);
    };

    const handleEsc = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        setActiveNode(null);
      }
    };

    window.addEventListener('mousedown', handleOutsideClick);
    window.addEventListener('keydown', handleEsc);
    return () => {
      window.removeEventListener('mousedown', handleOutsideClick);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [activeNode]);

  const getActiveNodeDetails = (id: NodeId) => {
    switch (id) {
      case 'selic': {
        const border =
          preview.proposedRealRate < 0
            ? 'border-red-500/80'
            : preview.stance === 'CONTRACIONISTA'
            ? 'border-amber-500/80'
            : 'border-emerald-500/80';
        return {
          title: 'Taxa Básica (Selic)',
          borderClass: border,
          impactLabel: `Selic ${proposedRate.toFixed(2).replace('.', ',')}% · Juro Real ${
            preview.proposedRealRate >= 0 ? '+' : ''
          }${preview.proposedRealRate.toFixed(2).replace('.', ',')}% (${preview.stance})`,
          explanation:
            'É o único instrumento direto do Banco Central para definir o custo básico do dinheiro na economia. Comparando o juro real (i - π) ao neutro (4,50%), define se a política estimula ou contém a demanda.',
        };
      }
      case 'credit': {
        const border =
          preview.proposedCreditCost > 18
            ? 'border-red-500/80'
            : preview.proposedCreditCost > 13.5
            ? 'border-amber-500/80'
            : 'border-emerald-500/80';
        return {
          title: 'Custo Médio do Crédito',
          borderClass: border,
          impactLabel: `Taxa ${preview.proposedCreditCost.toFixed(2).replace('.', ',')}% · Spread +${preview.proposedSpread.toFixed(2).replace('.', ',')} p.p.`,
          explanation:
            'Reage no mesmo trimestre à Taxa Básica somada ao spread de risco dos bancos. Quando a dívida pública ou a inflação fogem do controle, o spread sobe e encarece empréstimos.',
        };
      }
      case 'gdp': {
        const border =
          gdpGrowth < -1.5
            ? 'border-red-500/80'
            : gdpGrowth < 0.8 || gdpGrowth > 5.0
            ? 'border-amber-500/80'
            : 'border-emerald-500/80';
        const bias =
          preview.expectedGdpDirection === 'up'
            ? 'Tendência t+1: Aceleração'
            : preview.expectedGdpDirection === 'down'
            ? 'Tendência t+1: Desaceleração'
            : 'Tendência t+1: Estável';
        return {
          title: 'Consumo, Investimento e PIB',
          borderClass: border,
          impactLabel: `PIB atual ${gdpGrowth >= 0 ? '+' : ''}${gdpGrowth.toFixed(2).replace('.', ',')}% · ${bias}`,
          explanation:
            'Responde com defasagem de 1 trimestre ao hiato dos juros (r* - r) e ao custo do crédito. Juros reais baixos estimulam consumo e investimento, enquanto juros altos arrefecem a atividade.',
        };
      }
      case 'inflation': {
        const border =
          inflation > 12
            ? 'border-red-500/80'
            : inflation > ECONOMY_CONFIG.INFLATION_BAND_HIGH || inflation < 2.0
            ? 'border-amber-500/80'
            : 'border-emerald-500/80';
        const bias =
          preview.expectedInflationDirection === 'up'
            ? 'Pressão de alta'
            : preview.expectedInflationDirection === 'down'
            ? 'Trajetória de queda'
            : 'Estável';
        return {
          title: 'Inflação Anualizada (IPCA)',
          borderClass: border,
          impactLabel: `IPCA ${inflation.toFixed(2).replace('.', ',')}% a.a. · ${bias}`,
          explanation:
            'Pela Curva de Phillips, resulta da inércia passada somada à pressão do PIB acima do potencial (2,5%) com defasagem de 1 a 2 trimestres. Juros reais acima de r* ancoram expectativas.',
        };
      }
      case 'debt': {
        const border =
          debtToGdp >= 98
            ? 'border-red-500/80'
            : debtToGdp >= 82
            ? 'border-amber-500/80'
            : 'border-emerald-500/80';
        const rMinusG = preview.proposedRealRate - gdpGrowth;
        return {
          title: 'Dívida Pública (% do PIB)',
          borderClass: border,
          impactLabel: `Dívida ${debtToGdp.toFixed(1).replace('.', ',')}% PIB · Diferencial (r - g): ${
            rMinusG >= 0 ? '+' : ''
          }${rMinusG.toFixed(1).replace('.', ',')} p.p.`,
          explanation:
            'Juros reais superiores ao crescimento do PIB (r > g) elevam o custo de rolagem da dívida pública. Por outro lado, crescimento econômico sólido aumenta a arrecadação tributária e dilui o endividamento.',
        };
      }
    }
  };

  const activeDetails = activeNode ? getActiveNodeDetails(activeNode) : null;

  return (
    <div
      ref={containerRef}
      data-tour="transmission-panel"
      className="rounded-xl bg-[#0F172A] border border-slate-800 p-3.5 flex flex-col flex-1 min-h-0 justify-between gap-2"
    >
      <div className="flex items-center justify-between gap-2 shrink-0">
        <div>
          <h2 className="text-[15px] sm:text-base font-semibold text-slate-100">
            Causa e Consequência
          </h2>
          <p className="text-[13px] text-slate-400">
            Clique em um bloco para ver a teoria econômica
          </p>
        </div>
        <div className="hidden sm:flex items-center gap-3 text-[13px] text-slate-300 shrink-0">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-0.5 bg-emerald-500 inline-block" /> Alívio
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-0.5 bg-amber-500 inline-block" /> Aperto
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-0.5 bg-red-500 inline-block" /> Risco
          </span>
        </div>
      </div>

      {/* Diagrama Vertical Compacto otimizado para a Coluna Central */}
      <div className="flex-1 min-h-0 flex items-center justify-center">
        <svg
          viewBox="0 0 420 410"
          className="w-full h-full max-h-[450px] select-none"
          preserveAspectRatio="xMidYMid meet"
          role="img"
          aria-label="Diagrama vertical de transmissão da política monetária"
        >
          <defs>
            <marker id="v-arrow-emerald" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#10B981" />
            </marker>
            <marker id="v-arrow-amber" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#F59E0B" />
            </marker>
            <marker id="v-arrow-red" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#EF4444" />
            </marker>
            <marker id="v-arrow-sky" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#38BDF8" />
            </marker>
            <marker id="v-arrow-slate" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#64748B" />
            </marker>
          </defs>

          {/* Seta 1: Selic -> Crédito */}
          <path
            d="M 210 74 L 210 108"
            fill="none"
            stroke={creditColor}
            strokeWidth={Math.abs(preview.realRateGap) > 2 ? 3.2 : 2.2}
            strokeDasharray="6 4"
            className="animate-flow-arrow"
            markerEnd={`url(#v-arrow-${markerFor(creditColor)})`}
          />
          <text x="220" y="95" fill="#94A3B8" fontSize="12.5" fontFamily="Plus Jakarta Sans, sans-serif">
            Efeito imediato
          </text>

          {/* Seta 2: Crédito -> Consumo/PIB */}
          <path
            d="M 210 176 L 210 210"
            fill="none"
            stroke={gdpArrowColor}
            strokeWidth={preview.expectedGdpDirection !== 'neutral' ? 3 : 2}
            strokeDasharray="6 4"
            className={preview.expectedGdpDirection !== 'neutral' ? 'animate-flow-arrow-fast' : 'animate-flow-arrow'}
            markerEnd={`url(#v-arrow-${markerFor(gdpArrowColor)})`}
          />
          <text x="220" y="197" fill="#94A3B8" fontSize="12.5" fontFamily="Plus Jakarta Sans, sans-serif">
            Efeito em 1 turno
          </text>

          {/* Seta 3: PIB -> Inflação */}
          <path
            d="M 162 278 C 138 296, 114 304, 106 322"
            fill="none"
            stroke={inflationArrowColor}
            strokeWidth={preview.expectedInflationDirection !== 'neutral' ? 3 : 2}
            strokeDasharray="6 4"
            className={preview.expectedInflationDirection === 'up' ? 'animate-flow-arrow-fast' : 'animate-flow-arrow'}
            markerEnd={`url(#v-arrow-${markerFor(inflationArrowColor)})`}
          />
          <text x="16" y="302" textAnchor="start" fill="#94A3B8" fontSize="12" fontFamily="Plus Jakarta Sans, sans-serif">
            Efeito em 2 turnos
          </text>

          {/* Seta 4: PIB & Juros -> Dívida */}
          <path
            d="M 258 278 C 282 296, 306 304, 314 322"
            fill="none"
            stroke={debtArrowColor}
            strokeWidth={preview.expectedDebtDirection !== 'neutral' ? 3 : 2}
            strokeDasharray="6 4"
            className="animate-flow-arrow"
            markerEnd={`url(#v-arrow-${markerFor(debtArrowColor)})`}
          />
          <text x="322" y="302" textAnchor="start" fill="#94A3B8" fontSize="11.5" fontFamily="Plus Jakarta Sans, sans-serif">
            Peso dos juros
          </text>

          {/* Seta 5: Feedback Dívida/Inflação -> Spread */}
          <path
            d="M 382 332 C 414 270, 412 180, 342 142"
            fill="none"
            stroke={debtToGdp > 85 || inflation > 6.5 ? '#F59E0B' : '#334155'}
            strokeWidth={debtToGdp > 85 || inflation > 6.5 ? 2.2 : 1.4}
            strokeDasharray="4 4"
            markerEnd={`url(#v-arrow-${debtToGdp > 85 || inflation > 6.5 ? 'amber' : 'slate'})`}
          />

          {/* Nó 1: Taxa Básica (Selic) */}
          <g onClick={(e) => handleNodeClick('selic', e)} className="cursor-pointer">
            <rect
              x="76"
              y="6"
              width="268"
              height="68"
              rx="10"
              fill={activeNode === 'selic' ? '#17233B' : '#111A2E'}
              stroke={activeNode === 'selic' ? '#F59E0B' : '#334155'}
              strokeWidth={activeNode === 'selic' ? 2 : 1}
            />
            <text x="92" y="29" fill="#CBD5E1" fontSize="15" fontWeight="600">
              Taxa Básica (Selic)
            </text>
            <text x="92" y="57" fill="#F59E0B" fontSize="22" fontWeight="700" fontFamily="IBM Plex Mono, monospace">
              {proposedRate.toFixed(2).replace('.', ',')}%
            </text>
            <text x="328" y="56" textAnchor="end" fill="#94A3B8" fontSize="13" fontFamily="IBM Plex Mono, monospace">
              Juro Real {preview.proposedRealRate >= 0 ? '+' : ''}{preview.proposedRealRate.toFixed(2).replace('.', ',')}%
            </text>
          </g>

          {/* Nó 2: Custo do Crédito */}
          <g onClick={(e) => handleNodeClick('credit', e)} className="cursor-pointer">
            <rect
              x="76"
              y="108"
              width="268"
              height="68"
              rx="10"
              fill={activeNode === 'credit' ? '#17233B' : '#111A2E'}
              stroke={activeNode === 'credit' ? '#F59E0B' : '#334155'}
              strokeWidth={activeNode === 'credit' ? 2 : 1}
            />
            <text x="92" y="131" fill="#CBD5E1" fontSize="15" fontWeight="600">
              Custo do Crédito
            </text>
            <text x="92" y="159" fill="#F8FAFC" fontSize="22" fontWeight="700" fontFamily="IBM Plex Mono, monospace">
              {preview.proposedCreditCost.toFixed(2).replace('.', ',')}%
            </text>
            <text x="328" y="158" textAnchor="end" fill="#94A3B8" fontSize="13.5" fontFamily="IBM Plex Mono, monospace">
              Spread +{preview.proposedSpread.toFixed(1).replace('.', ',')}
            </text>
          </g>

          {/* Nó 3: Consumo & PIB */}
          <g onClick={(e) => handleNodeClick('gdp', e)} className="cursor-pointer">
            <rect
              x="76"
              y="210"
              width="268"
              height="68"
              rx="10"
              fill={activeNode === 'gdp' ? '#17233B' : '#111A2E'}
              stroke={activeNode === 'gdp' ? '#F59E0B' : '#334155'}
              strokeWidth={activeNode === 'gdp' ? 2 : 1}
            />
            <text x="92" y="233" fill="#CBD5E1" fontSize="15" fontWeight="600">
              Consumo & PIB
            </text>
            <text x="92" y="261" fill="#F8FAFC" fontSize="22" fontWeight="700" fontFamily="IBM Plex Mono, monospace">
              {gdpGrowth >= 0 ? '+' : ''}{gdpGrowth.toFixed(2).replace('.', ',')}%
            </text>
            <text
              x="328"
              y="260"
              textAnchor="end"
              fill={preview.expectedGdpDirection === 'up' ? '#10B981' : preview.expectedGdpDirection === 'down' ? '#F59E0B' : '#94A3B8'}
              fontSize="13.5"
              fontFamily="IBM Plex Mono, monospace"
            >
              {preview.expectedGdpDirection === 'up' ? '▲ Acelera' : preview.expectedGdpDirection === 'down' ? '▼ Freia' : '● Estável'}
            </text>
          </g>

          {/* Nó 4A: Inflação (IPCA) */}
          <g onClick={(e) => handleNodeClick('inflation', e)} className="cursor-pointer">
            <rect
              x="14"
              y="324"
              width="184"
              height="76"
              rx="10"
              fill={activeNode === 'inflation' ? '#17233B' : '#111A2E'}
              stroke={activeNode === 'inflation' ? '#F59E0B' : inflation > 6 ? '#EF4444' : '#334155'}
              strokeWidth={activeNode === 'inflation' ? 2 : 1}
            />
            <text x="28" y="348" fill="#CBD5E1" fontSize="15" fontWeight="600">
              Inflação (IPCA)
            </text>
            <text x="28" y="378" fill="#F8FAFC" fontSize="22" fontWeight="700" fontFamily="IBM Plex Mono, monospace">
              {inflation.toFixed(1).replace('.', ',')}%
            </text>
            <text
              x="184"
              y="377"
              textAnchor="end"
              fill={
                preview.expectedInflationDirection === 'up'
                  ? inflationArrowColor
                  : preview.expectedInflationDirection === 'down'
                  ? '#10B981'
                  : '#94A3B8'
              }
              fontSize="13"
              fontFamily="IBM Plex Mono, monospace"
            >
              {preview.expectedInflationDirection === 'up'
                ? '▲ Pressiona'
                : preview.expectedInflationDirection === 'down'
                ? '▼ Cede'
                : '● Estável'}
            </text>
          </g>

          {/* Nó 4B: Dívida Pública */}
          <g onClick={(e) => handleNodeClick('debt', e)} className="cursor-pointer">
            <rect
              x="222"
              y="324"
              width="184"
              height="76"
              rx="10"
              fill={activeNode === 'debt' ? '#17233B' : '#111A2E'}
              stroke={activeNode === 'debt' ? '#F59E0B' : debtToGdp > 95 ? '#EF4444' : '#334155'}
              strokeWidth={activeNode === 'debt' ? 2 : 1}
            />
            <text x="236" y="348" fill="#CBD5E1" fontSize="15" fontWeight="600">
              Dívida / PIB
            </text>
            <text x="236" y="378" fill="#F8FAFC" fontSize="22" fontWeight="700" fontFamily="IBM Plex Mono, monospace">
              {debtToGdp.toFixed(1).replace('.', ',')}%
            </text>
            <text
              x="392"
              y="377"
              textAnchor="end"
              fill={preview.expectedDebtDirection === 'up' ? '#EF4444' : preview.expectedDebtDirection === 'down' ? '#10B981' : '#94A3B8'}
              fontSize="13"
              fontFamily="IBM Plex Mono, monospace"
            >
              {preview.expectedDebtDirection === 'up' ? '▲ Sobe' : preview.expectedDebtDirection === 'down' ? '▼ Cai' : '● Estável'}
            </text>
          </g>
        </svg>
      </div>

      {/* Popover Flutuante com detecção de bordas da janela (nunca é cortado pelo overflow: hidden) */}
      {activeDetails && (
        <div
          ref={popoverRef}
          role="dialog"
          aria-label={activeDetails.title}
          style={{
            left: `${popoverCoords.left}px`,
            top: `${popoverCoords.top}px`,
          }}
          className={`fixed z-50 w-[312px] max-w-[calc(100vw-24px)] rounded-xl bg-[#1E293B] border ${activeDetails.borderClass} shadow-2xl p-4 space-y-2`}
        >
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-[15px] font-semibold text-slate-50 leading-snug">
              {activeDetails.title}
            </h3>
            <button
              type="button"
              onClick={() => setActiveNode(null)}
              aria-label="Fechar explicação do bloco"
              className="p-1 rounded-md text-slate-400 hover:text-slate-100 hover:bg-slate-700/60 transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="text-[13.5px] font-mono font-medium text-amber-300 tabular-nums leading-snug">
            {activeDetails.impactLabel}
          </div>

          <p className="text-[14px] leading-[1.45] text-slate-200">
            {activeDetails.explanation}
          </p>
        </div>
      )}
    </div>
  );
};
