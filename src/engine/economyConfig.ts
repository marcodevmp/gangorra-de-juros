/**
 * ECONOMY_CONFIG & Catálogo Pedagógico
 * Parâmetros calibrados para simular a transmissão da política monetária
 * em um mandato presidencial de Banco Central (4 anos / 16 trimestres).
 */

export type GameState = 'MENU' | 'PLAYING' | 'CRITICAL_CARD' | 'SUMMARY';

export type ScenarioId = 'equilibrium' | 'inflation_pressure' | 'stagflation_fiscal';

export type PolicyStance = 'EXPANSIONISTA' | 'NEUTRA' | 'CONTRACIONISTA';

export type EndReason =
  | 'VICTORY'
  | 'HYPERINFLATION'
  | 'DEPRESSION'
  | 'DEBT_CRISIS'
  | 'POLITICAL_CRISIS';

export type CriticalCardId =
  | 'NEGATIVE_REAL_RATE'
  | 'OVERHEATING'
  | 'DEBT_TRAP'
  | 'MONETARY_CONTRACTION'
  | 'INFLATION_INERTIA';

export interface MacroShock {
  id: string;
  quarter: number;
  title: string;
  category: 'Oferta' | 'Fiscal' | 'Externo' | 'Produtividade';
  description: string;
  economicMechanism: string;
  inflationDelta: number;
  gdpDelta: number;
  fiscalDelta: number; // impacto no resultado primário trimestral (% PIB)
  spreadDelta: number; // impacto adicional no spread bancário (p.p.)
}

export interface ScenarioLimits {
  maxInflation: number;
  minGdp: number;
  maxDebt: number;
  minPopularity: number;
}

export interface ScenarioConfig {
  id: ScenarioId;
  name: string;
  difficultyLabel: string;
  subtitle: string;
  description: string;
  initialRate: number;
  initialInflation: number;
  initialGdp: number;
  initialDebt: number;
  initialPopularity: number;
  structuralPrimaryBalanceQ: number; // superávit (+) ou déficit (-) primário estrutural por trimestre (% PIB)
  limits: ScenarioLimits;
  shocks: MacroShock[];
}

export interface CriticalCardDefinition {
  id: CriticalCardId;
  title: string;
  conceptTag: string;
  summary: string;
  theoryExplanation: string;
  policyImplication: string;
  severity: 'warning' | 'critical';
}

export const ECONOMY_CONFIG = {
  TOTAL_QUARTERS: 16,
  QUARTERS_PER_YEAR: 4,

  // Limites da variável de controle (Taxa Básica Nominal - Selic)
  MIN_NOMINAL_RATE: 2.0,
  MAX_NOMINAL_RATE: 25.0,
  RATE_STEP: 0.25,

  // Parâmetros estruturais da economia
  NEUTRAL_REAL_RATE: 4.5, // r* = 4,50% a.a.
  POTENTIAL_GDP_GROWTH: 2.5, // g* = 2,50% a.a.
  INFLATION_TARGET: 3.75, // Centro da meta = 3,75% a.a.
  INFLATION_BAND_LOW: 3.0,
  INFLATION_BAND_HIGH: 4.5,

  // Canal do Crédito (recalibrado para evitar aperto desproporcional)
  BASE_BANK_SPREAD: 3.2, // p.p. acima da taxa básica
  DEBT_SPREAD_THRESHOLD: 70.0,
  DEBT_SPREAD_SENSITIVITY: 0.05,
  INFLATION_SPREAD_THRESHOLD: 5.0,
  INFLATION_SPREAD_SENSITIVITY: 0.2,

  // Dinâmica do PIB (defasagem de 1 trimestre)
  GDP_PERSISTENCE: 0.42,
  REAL_RATE_GAP_GDP_SENSITIVITY: 0.54,
  CREDIT_DRAG_THRESHOLD: 13.0,
  CREDIT_DRAG_SENSITIVITY: 0.1,
  PURCHASING_POWER_THRESHOLD: 8.0,
  PURCHASING_POWER_SENSITIVITY: 0.15,

  // Curva de Phillips + Inércia Inflacionária (efeito visível em 2 a 3 trimestres)
  PHILLIPS_LAG1_WEIGHT: 0.28,
  PHILLIPS_LAG2_WEIGHT: 0.16,
  EXPECTATION_ANCHOR_STRONG: 0.15,
  EXPECTATION_ANCHOR_WEAK: 0.09,
  REAL_RATE_DISINFLATION_FACTOR: 0.24,

  // Dinâmica Fiscal: parcela de rolagem trimestral da dívida (maturidade média)
  DEBT_ROLLOVER_SENSITIVITY: 0.62,
} as const;

export const SCENARIOS: Record<ScenarioId, ScenarioConfig> = {
  equilibrium: {
    id: 'equilibrium',
    name: 'Equilíbrio Inicial',
    difficultyLabel: 'Fácil',
    subtitle: 'Economia ancorada com choques moderados',
    description:
      'Inflação próxima ao centro da meta, crescimento no potencial e dívida pública sob controle. Ideal para observar as defasagens da taxa de juros.',
    initialRate: 8.25,
    initialInflation: 3.8,
    initialGdp: 2.5,
    initialDebt: 62.0,
    initialPopularity: 74.0,
    structuralPrimaryBalanceQ: 0.26,
    limits: {
      maxInflation: 20.0,
      minGdp: -6.0,
      maxDebt: 115.0,
      minPopularity: 15.0,
    },
    shocks: [
      {
        id: 'eq_q4_commodities',
        quarter: 4,
        title: 'Boom Global de Commodities',
        category: 'Externo',
        description:
          'Alta da demanda externa eleva preços de exportação agrícola e mineral.',
        economicMechanism: '+0,8 p.p. PIB · +0,7 p.p. IPCA · Melhora arrecadação',
        inflationDelta: 0.7,
        gdpDelta: 0.8,
        fiscalDelta: -0.3,
        spreadDelta: 0,
      },
      {
        id: 'eq_q8_energy',
        quarter: 8,
        title: 'Choque Temporário de Energia',
        category: 'Oferta',
        description:
          'Estiagem aciona termelétricas e encarece energia elétrica e fretes.',
        economicMechanism: '+1,3 p.p. IPCA · -0,4 p.p. PIB',
        inflationDelta: 1.3,
        gdpDelta: -0.4,
        fiscalDelta: 0,
        spreadDelta: 0.15,
      },
      {
        id: 'eq_q12_fiscal',
        quarter: 12,
        title: 'Pressão por Expansão Fiscal',
        category: 'Fiscal',
        description:
          'Pacote de gastos correntes amplia demanda agregada e déficit primário.',
        economicMechanism: '+0,5 p.p. PIB · +0,6 p.p. IPCA · +0,45% Dívida',
        inflationDelta: 0.6,
        gdpDelta: 0.5,
        fiscalDelta: 0.45,
        spreadDelta: 0.3,
      },
    ],
  },

  inflation_pressure: {
    id: 'inflation_pressure',
    name: 'Pressão Inflacionária',
    difficultyLabel: 'Normal',
    subtitle: 'Economia aquecida exige aperto gradual',
    description:
      'Economia em forte ritmo de consumo com juro real abaixo do neutro. Ajustes consistentes na taxa básica contêm a inflação em 2 a 3 trimestres.',
    initialRate: 9.75,
    initialInflation: 6.4,
    initialGdp: 3.8,
    initialDebt: 72.0,
    initialPopularity: 68.0,
    structuralPrimaryBalanceQ: 0.22,
    limits: {
      maxInflation: 22.0,
      minGdp: -6.5,
      maxDebt: 120.0,
      minPopularity: 12.0,
    },
    shocks: [
      {
        id: 'inf_q3_fiscal',
        quarter: 3,
        title: 'Pacote de Estímulo Creditício',
        category: 'Fiscal',
        description:
          'Subsídios e gastos públicos aquecem a demanda com baixa ociosidade.',
        economicMechanism: '+0,6 p.p. PIB · +0,7 p.p. IPCA · +0,45% Dívida',
        inflationDelta: 0.7,
        gdpDelta: 0.6,
        fiscalDelta: 0.45,
        spreadDelta: 0.25,
      },
      {
        id: 'inf_q7_capital',
        quarter: 7,
        title: 'Aperto Global e Câmbio',
        category: 'Externo',
        description:
          'Juros externos mais altos pressionam o câmbio e o custo de captação.',
        economicMechanism: '+1,0 p.p. IPCA · +0,9 p.p. Spread · -0,4 p.p. PIB',
        inflationDelta: 1.0,
        gdpDelta: -0.4,
        fiscalDelta: 0.1,
        spreadDelta: 0.9,
      },
      {
        id: 'inf_q11_supply',
        quarter: 11,
        title: 'Choque Agrícola e Combustíveis',
        category: 'Oferta',
        description:
          'Quebra de safra e alta do petróleo pressionam alimentos e transportes.',
        economicMechanism: '+1,2 p.p. IPCA · -0,4 p.p. PIB',
        inflationDelta: 1.2,
        gdpDelta: -0.4,
        fiscalDelta: 0.05,
        spreadDelta: 0.2,
      },
      {
        id: 'inf_q14_productivity',
        quarter: 14,
        title: 'Ganho Logístico e Produtividade',
        category: 'Produtividade',
        description:
          'Novos corredores logísticos reduzem custos e ampliam a oferta agregada.',
        economicMechanism: '-0,8 p.p. IPCA · +0,7 p.p. PIB',
        inflationDelta: -0.8,
        gdpDelta: 0.7,
        fiscalDelta: -0.2,
        spreadDelta: -0.25,
      },
    ],
  },

  stagflation_fiscal: {
    id: 'stagflation_fiscal',
    name: 'Estagflação e Risco Fiscal',
    difficultyLabel: 'Difícil',
    subtitle: 'Inflação alta, PIB fraco e dívida elevada',
    description:
      'Cenário desafiador, porém recuperável: ancore a inflação primeiro com juros reais positivos e reduza a taxa gradualmente assim que os preços cederem.',
    initialRate: 11.75,
    initialInflation: 8.2,
    initialGdp: 0.9,
    initialDebt: 86.0,
    initialPopularity: 56.0,
    structuralPrimaryBalanceQ: 0.02,
    limits: {
      maxInflation: 24.0,
      minGdp: -7.5,
      maxDebt: 125.0,
      minPopularity: 10.0,
    },
    shocks: [
      {
        id: 'stag_q3_energy',
        quarter: 3,
        title: 'Choque de Energia e Insumos',
        category: 'Oferta',
        description:
          'Encarecimento global de energia pressiona custos industriais.',
        economicMechanism: '+1,3 p.p. IPCA · -0,5 p.p. PIB · +0,4 p.p. Spread',
        inflationDelta: 1.3,
        gdpDelta: -0.5,
        fiscalDelta: 0.15,
        spreadDelta: 0.4,
      },
      {
        id: 'stag_q7_fiscal',
        quarter: 7,
        title: 'Ruído Fiscal e Prêmio de Risco',
        category: 'Fiscal',
        description:
          'Incerteza orçamentária eleva o prêmio de risco exigido sobre títulos.',
        economicMechanism: '+0,8 p.p. IPCA · +1,1 p.p. Spread · +0,45% Dívida',
        inflationDelta: 0.8,
        gdpDelta: -0.3,
        fiscalDelta: 0.45,
        spreadDelta: 1.1,
      },
      {
        id: 'stag_q10_capital',
        quarter: 10,
        title: 'Aversão Global ao Risco',
        category: 'Externo',
        description:
          'Fluxo externo restrito encarece o crédito corporativo e público.',
        economicMechanism: '+0,7 p.p. IPCA · +0,9 p.p. Spread · -0,4 p.p. PIB',
        inflationDelta: 0.7,
        gdpDelta: -0.4,
        fiscalDelta: 0.2,
        spreadDelta: 0.9,
      },
      {
        id: 'stag_q13_commodities',
        quarter: 13,
        title: 'Safra Recorde e Alívio Externo',
        category: 'Produtividade',
        description:
          'Safra recorde reduz preços de alimentos e fortalece a balança comercial.',
        economicMechanism: '-1,4 p.p. IPCA · +1,0 p.p. PIB · Alívio fiscal',
        inflationDelta: -1.4,
        gdpDelta: 1.0,
        fiscalDelta: -0.4,
        spreadDelta: -0.5,
      },
    ],
  },
};

export const CRITICAL_CARDS: Record<CriticalCardId, CriticalCardDefinition> = {
  NEGATIVE_REAL_RATE: {
    id: 'NEGATIVE_REAL_RATE',
    title: 'Juro Real Negativo e Ilusão Nominal',
    conceptTag: 'Equação de Fisher',
    severity: 'warning',
    summary:
      'A Taxa Básica Nominal está abaixo da Inflação Atual, tornando a Taxa de Juros Real negativa (r < 0%).',
    theoryExplanation:
      'Pela Equação de Fisher (r ≈ i - π), o custo real do dinheiro depende do poder de compra. Quando r < 0%, quem toma empréstimos paga menos em termos reais do que recebeu, estimulando consumo imediato e fuga de moeda para ativos reais.',
    policyImplication:
      'Mesmo juros nominais aparentemente altos são expansionistas se a inflação superar esse patamar. Pelo Princípio de Taylor, o Banco Central precisa elevar o juro nominal mais do que a alta da inflação para conter preços.',
  },
  OVERHEATING: {
    id: 'OVERHEATING',
    title: 'Superaquecimento e Pressão de Demanda',
    conceptTag: 'Curva de Phillips',
    severity: 'warning',
    summary:
      'O crescimento do PIB superou fortemente o produto potencial (2,5% a.a.), pressionando a capacidade produtiva.',
    theoryExplanation:
      'Quando a demanda agregada cresce acima da capacidade instalada da economia (hiato do produto positivo), empresas enfrentam escassez de mão de obra e insumos, repassando custos aos preços finais nos 1 a 2 trimestres seguintes.',
    policyImplication:
      'O estímulo monetário traz popularidade rápida no curto prazo, mas cria inflação persistente com defasagem temporal. Retirar estímulos cedo evita apertos severos depois.',
  },
  DEBT_TRAP: {
    id: 'DEBT_TRAP',
    title: 'Risco de Armadilha da Dívida (Bola de Neve)',
    conceptTag: 'Dinâmica Fiscal e Dominância',
    severity: 'critical',
    summary:
      'A Dívida Pública ultrapassou 95% do PIB sob juro real superior ao crescimento econômico (r > g).',
    theoryExplanation:
      'A variação da relação Dívida/PIB segue Δb ≈ (r - g)·b - resultado primário. Quando o juro real (r) excede o crescimento do PIB (g) sobre um estoque elevado de dívida (b), o serviço dos juros faz a dívida crescer mesmo sem novos gastos.',
    policyImplication:
      'Juros muito altos elevam o spread bancário e agravam a trajetória fiscal; porém, cortar juros artificialmente com inflação alta desancora expectativas. Busque convergir a inflação para permitir cortes graduais e seguros.',
  },
  MONETARY_CONTRACTION: {
    id: 'MONETARY_CONTRACTION',
    title: 'Desaceleração por Aperto Monetário',
    conceptTag: 'Canal do Crédito e Defasagem',
    severity: 'warning',
    summary:
      'O juro real muito acima do neutro (r > r* + 3 p.p.) encareceu o crédito e começou a contrair o PIB.',
    theoryExplanation:
      'A política monetária opera com defasagens: a elevação da taxa básica encarece o custo do crédito imediatamente, mas o impacto pleno sobre investimento, consumo e PIB ocorre 1 trimestre depois.',
    policyImplication:
      'Recalibre com antecedência: assim que a inflação mostrar tendência consistente de queda, há espaço para cortes graduais visando evitar recessão desnecessária.',
  },
  INFLATION_INERTIA: {
    id: 'INFLATION_INERTIA',
    title: 'Desancoragem e Inércia Inflacionária',
    conceptTag: 'Expectativas de Inflação',
    severity: 'critical',
    summary:
      'A inflação permaneceu acima de 10% a.a. por dois trimestres consecutivos, contaminando reajustes futuros.',
    theoryExplanation:
      'Quando a inflação alta persiste, agentes econômicos passam a indexar contratos, salários e aluguéis à inflação passada (inércia) e deixam de acreditar na meta do Banco Central.',
    policyImplication:
      'Reverter uma inflação inercial exige manter o juro real claramente acima da taxa neutra (r > r*) por 2 a 3 trimestres até que o hiato do produto esfrie e reconquiste credibilidade.',
  },
};

export interface FormulaReference {
  title: string;
  equation: string;
  variables: string;
  pedagogy: string;
}

export const ECONOMIC_FORMULAS: FormulaReference[] = [
  {
    title: '1. Equação de Fisher (Juro Real)',
    equation: 'Juro Real = Selic − Inflação',
    variables:
      'Desconta a inflação da taxa Selic para mostrar o efeito real dos juros. Compara-se ao Juro Neutro (4,50% a.a.): abaixo dele a economia acelera; acima dele, freia.',
    pedagogy:
      'Compara o custo do dinheiro descontada a inflação. A postura monetária depende de r frente ao Juro Neutro (r* = 4,50% a.a.): se r < r*, estimula; se r > r*, contrai.',
  },
  {
    title: '2. Canal do Crédito e Spread Bancário',
    equation: 'Custo do Crédito = Selic + Spread Bancário',
    variables:
      'Define quanto custa pegar empréstimos na prática. O Spread Bancário é a margem de risco cobrada pelos bancos e sobe quando a Dívida Pública ou a Inflação fogem do controle.',
    pedagogy:
      'Reage imediatamente à decisão do Comitê. Dívida acima de 70% do PIB e inflação elevada aumentam o prêmio de risco e o spread bancário.',
  },
  {
    title: '3. Demanda Agregada e PIB (Defasagem de 1 Trimestre)',
    equation: 'PIB = Ritmo Anterior + Estímulo (Juro Neutro − Juro Real) − Freio do Crédito',
    variables:
      'O crescimento parte do ritmo do trimestre anterior: juros reais abaixo do neutro (4,50%) estimulam o consumo no turno seguinte, enquanto crédito caro ou inflação alta reduzem a atividade.',
    pedagogy:
      'Cortar juros abaixo do neutro acelera consumo e investimento no trimestre seguinte; juros muito restritivos ou inflação alta freiam a atividade.',
  },
  {
    title: '4. Curva de Phillips com Inércia (Defasagem de 1 a 2 Trimestres)',
    equation: 'Inflação = Inflação Anterior + Pressão do PIB − Freio dos Juros Reais',
    variables:
      'Os preços carregam parte da inflação passada (inércia), sobem quando o PIB cresce acima da capacidade normal (2,50%) e recuam após 1 a 2 trimestres de juros reais elevados.',
    pedagogy:
      'Juros reais acima de r* exercem força desinflacionária clara em 2 a 3 trimestres, reduzindo o hiato do produto e ancorando expectativas.',
  },
  {
    title: '5. Dinâmica da Dívida Pública',
    equation: 'Variação da Dívida = Peso dos Juros (Juro Real − PIB) − Resultado Primário',
    variables:
      'Mede o avanço da dívida em relação ao tamanho da economia: se o Juro Real superar o crescimento do PIB, os juros fazem a dívida crescer mais rápido do que a arrecadação (Resultado Primário) consegue abater.',
    pedagogy:
      'Juros reais altos aumentam o custo de rolagem, enquanto o crescimento do PIB eleva a arrecadação tributária e dilui a razão Dívida/PIB.',
  },
];
