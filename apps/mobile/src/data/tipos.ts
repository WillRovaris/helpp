export type FormaPagamento = "dinheiro" | "pix" | "debito" | "credito";

export const FORMAS_PAGAMENTO: { valor: FormaPagamento; rotulo: string }[] = [
  { valor: "pix", rotulo: "Pix" },
  { valor: "debito", rotulo: "Débito" },
  { valor: "credito", rotulo: "Crédito" },
  { valor: "dinheiro", rotulo: "Dinheiro" },
];

export interface Categoria {
  id: string;
  nome: string;
  icone: string;
  cor: string;
  ordem: number;
  /** Limite de gasto por mês, só nas principais (vazio = sem limite). */
  limite?: number | null;
  /** Categoria principal; vazio = esta é uma principal. */
  pai_id?: string | null;
}

export interface Cartao {
  id: string;
  nome: string;
  limite: number;
  dia_fechamento: number;
  dia_vencimento: number;
}

export interface Gasto {
  id: string;
  valor: number;
  data: string;
  descricao: string | null;
  categoria_id: string | null;
  forma_pagamento: FormaPagamento;
  cartao_id: string | null;
  pago_por: string | null;
  nota_id: string | null;
  /** Dia em que o dinheiro sai (define o mês). Vazio = calculado (cartão: vencimento da fatura). */
  data_pagamento?: string | null;
  parcelamento_id?: string | null;
  parcela?: number | null;
  parcelas?: number | null;
  /** Despesa "só minha": conta no total, mas fica fora do acerto do casal. */
  pessoal?: boolean | null;
  /** Conta fixa do mês ainda não paga, mostrada como despesa (não existe na tabela gastos). */
  contaFixa?: { contaId: string; competencia: string; valorVaria: boolean; icone?: string | null };
}

// O banco guarda o nome do ícone; sem pacote de ícones por enquanto, cada um vira um emoji.
const EMOJI: Record<string, string> = {
  cart: "🛒",
  home: "🏠",
  receipt: "🧾",
  car: "🚗",
  medkit: "💊",
  "game-controller": "🎮",
  restaurant: "🍽️",
  paw: "🐾",
  "ellipsis-horizontal": "📦",
  pricetag: "🏷️",
  school: "🎓",
  shirt: "👕",
  gift: "🎁",
  airplane: "✈️",
  cash: "💸",
  church: "⛪",
};

/** Texto do gasto nas listas: descrição (ou categoria) + "(2/10)" se for parcela. */
export function tituloGasto(g: Gasto, nomeCategoria: string | undefined): string {
  const base = g.descricao || nomeCategoria || "Sem categoria";
  return g.parcelas && g.parcelas > 1 ? `${base} (${g.parcela}/${g.parcelas})` : base;
}

export function emojiCategoria(icone: string | undefined): string {
  if (!icone) return "🏷️";
  // Categorias padrão guardam um nome ("cart"); as criadas no app guardam o próprio emoji.
  return EMOJI[icone] ?? (/^[a-z-]+$/.test(icone) ? "🏷️" : icone);
}

/** Emojis para escolher ao criar/editar categoria. */
export const EMOJIS_CATEGORIA = [
  "🛒", "🏠", "🧾", "🚗", "⛽", "🚌", "💊", "🏥", "🦷", "🎮", "🍽️", "🍔", "☕", "🍺", "🐾", "🎓",
  "📚", "👕", "👟", "💄", "💇", "🎁", "✈️", "🏖️", "💸", "⛪", "💡", "💧", "📱", "🌐", "📺", "🎬",
  "🏋️", "⚽", "👶", "🧸", "🧹", "🔧", "🛠️", "🪴", "💼", "🏦", "💳", "📈", "🎂", "🎉", "🍰", "📦",
];

/** Cores para escolher ao criar/editar categoria. */
export const CORES_CATEGORIA = ["#16A34A", "#0EA5E9", "#6366F1", "#F59E0B", "#EF4444", "#A855F7", "#F97316", "#A16207", "#2563EB", "#DB2777", "#0891B2", "#0F766E", "#7C3AED", "#64748B"];

export interface ContaFixa {
  id: string;
  nome: string;
  /** null = valor muda todo mês (luz, água). */
  valor: number | null;
  dia_vencimento: number;
  categoria_id: string | null;
  /** Primeiro mês em que vale (YYYY-MM-01). Vazio = desde sempre. */
  inicio?: string | null;
  /** Por quantos meses. Vazio = sem prazo. */
  meses?: number | null;
  created_at?: string | null;
  /** Quem da casa paga esta conta (user_id). */
  pago_por?: string | null;
  /** Como costuma ser paga: já vem marcado no "Paguei". Vazio = escolhe na hora. */
  forma_pagamento?: FormaPagamento | null;
  cartao_id?: string | null;
  /** Emoji próprio da conta (ex.: 📱). Vazio = o da categoria. */
  icone?: string | null;
}

export interface PagamentoConta {
  id: string;
  conta_id: string;
  competencia: string;
  valor: number;
  pago_em: string;
  gasto_id: string | null;
}

export interface FaturaPaga {
  id: string;
  cartao_id: string;
  vencimento: string;
  valor: number | null;
  pago_em: string;
}

export interface Sugestao {
  id: string;
  texto: string;
  feita: boolean;
  feita_em: string | null;
  created_by: string | null;
  created_at: string;
  /** Situação dada pela equipe do Helpp (SQL 15/27): nova, analisando, planejada, feita, recusada. */
  status?: string | null;
  /** Resposta da equipe do Helpp, que a pessoa vê no app. */
  resposta?: string | null;
}

/** Entrada de dinheiro (salário, extra...). Recorrente = repete todo mês desde o mês da data até `ate` (YYYY-MM). */
export interface Receita {
  id: string;
  valor: number;
  tipo: string;
  descricao: string | null;
  data: string;
  recebido_por: string | null;
  recorrente: boolean;
  ate: string | null;
  created_at: string;
  /** "Valor varia todo mês" (renda sem salário fixo): o app sugere ajustar quando as despesas passam das entradas (SQL 29). */
  variavel?: boolean;
  /** Valor corrigido de meses específicos: "2026-12" → 4200 (SQL 29). */
  ajustes?: Record<string, number> | null;
}

/** Tipos de entrada (ícone escolhido na hora de lançar). */
export const TIPOS_RECEITA: { valor: string; emoji: string; nome: string }[] = [
  { valor: "salario", emoji: "💼", nome: "Salário" },
  { valor: "extra", emoji: "🛠️", nome: "Atividade extra" },
  { valor: "comissao", emoji: "🤝", nome: "Comissão" },
  { valor: "bonus", emoji: "🎁", nome: "Bônus" },
  { valor: "aposta", emoji: "🎲", nome: "Aposta" },
  { valor: "venda", emoji: "🏷️", nome: "Venda" },
  { valor: "rendimento", emoji: "📈", nome: "Rendimentos" },
  { valor: "reembolso", emoji: "↩️", nome: "Reembolso" },
  { valor: "presente", emoji: "💝", nome: "Presente / ajuda" },
  { valor: "outro", emoji: "💰", nome: "Outra entrada" },
];

export function tipoReceita(valor: string | null | undefined) {
  return TIPOS_RECEITA.find((t) => t.valor === valor) ?? TIPOS_RECEITA[TIPOS_RECEITA.length - 1];
}

/** Arquivo de extrato/fatura que foi importado (histórico na tela de importar). */
export interface Importacao {
  id: string;
  arquivo: string | null;
  formato: string | null;
  banco: string | null;
  tipo: string | null;
  cartao_id: string | null;
  lancamentos: number;
  total: number | null;
  periodo_inicio: string | null;
  periodo_fim: string | null;
  created_by: string | null;
  created_at: string;
  /** Nome dado pela pessoa (ex.: "Extrato Bradesco conta salário"); vazio = automático. */
  nome?: string | null;
}

/** Caixinha: dinheiro guardado para um objetivo (viagem, reserva...). */
export interface Caixinha {
  id: string;
  nome: string;
  emoji: string;
  cor: string;
  meta: number | null;
  data_alvo: string | null;
  arquivada: boolean;
  created_at: string;
}

/** Guardou (+) ou tirou (−) dinheiro de uma caixinha. */
export interface MovimentoCaixinha {
  id: string;
  caixinha_id: string;
  valor: number;
  data: string;
  descricao: string | null;
  created_by: string | null;
  created_at: string;
}

/** Item da lista de compras da casa. */
export interface ItemLista {
  id: string;
  nome: string;
  quantidade: number;
  comprado: boolean;
  /** Dia da compra (YYYY-MM-DD), gravado ao marcar ou pela nota. */
  comprado_em?: string | null;
  /** Item da nota fiscal que marcou este como comprado. */
  nota_item_id?: string | null;
  created_at: string;
  updated_at?: string | null;
}
