import type { ContaFixa, Gasto, PagamentoConta } from "../data/tipos";
import { dataDeISO, dataISO } from "./format";

/** Competência (YYYY-MM-01) de um mês; `mes` é 0–11. */
export function competencia(ano: number, mes: number): string {
  return dataISO(new Date(ano, mes, 1));
}

/** Data de vencimento da conta no mês da competência (dia 31 em fevereiro vira 28/29). */
export function vencimentoNoMes(comp: string, dia: number): string {
  const d = dataDeISO(comp);
  const ultimo = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  return dataISO(new Date(d.getFullYear(), d.getMonth(), Math.min(dia, ultimo)));
}

/** Diferença em meses entre duas competências (YYYY-MM-..). */
function mesesEntre(de: string, ate: string): number {
  return (Number(ate.slice(0, 4)) - Number(de.slice(0, 4))) * 12 + (Number(ate.slice(5, 7)) - Number(de.slice(5, 7)));
}

/**
 * Se a conta vale no mês e, quando tem prazo, qual parcela é ("3 de 12").
 * null = fora do período (antes do início ou depois do último mês).
 */
export function periodoNoMes(conta: { inicio?: string | null; meses?: number | null }, comp: string): { parcela: number; total: number } | { parcela: null; total: null } | null {
  if (!conta.inicio) return { parcela: null, total: null };
  const n = mesesEntre(conta.inicio, comp);
  if (n < 0) return null;
  if (conta.meses == null) return { parcela: null, total: null };
  if (n >= conta.meses) return null;
  return { parcela: n + 1, total: conta.meses };
}

export type SituacaoConta = "paga" | "atrasada" | "vence-logo" | "a-vencer";

export interface ContaDoMes {
  conta: ContaFixa;
  vencimento: string;
  pagamento: PagamentoConta | null;
  situacao: SituacaoConta;
  /** Dias até o vencimento (negativo = atrasada). */
  dias: number;
  /** Conta com prazo: parcela deste mês (ex.: 3 de 12). */
  parcela: { atual: number; total: number } | null;
}

/** Junta contas e pagamentos de um mês, ordenando: atrasadas, vencendo, a vencer, pagas. */
export function contasDoMes(contas: ContaFixa[], pagamentos: PagamentoConta[], comp: string, hoje: string): ContaDoMes[] {
  const porConta = new Map(pagamentos.map((p) => [p.conta_id, p]));
  const msDia = 86400000;
  const lista = contas.flatMap((conta) => {
    const periodo = periodoNoMes(conta, comp);
    if (!periodo) return []; // fora do período da conta
    const pagamento = porConta.get(conta.id) ?? null;
    // Conta só pesa a partir do mês em que foi cadastrada (se não foi paga antes disso). Mesma regra em
    // tela inicial, Histórico, Contas, limites, sobra e Balanço.
    if (!pagamento && conta.created_at && String(conta.created_at).slice(0, 7) > comp.slice(0, 7)) return [];
    const vencimento = vencimentoNoMes(comp, conta.dia_vencimento);
    const dias = Math.round((dataDeISO(vencimento).getTime() - dataDeISO(hoje).getTime()) / msDia);
    const situacao: SituacaoConta = pagamento ? "paga" : dias < 0 ? "atrasada" : dias <= 3 ? "vence-logo" : "a-vencer";
    const parcela = periodo.parcela != null ? { atual: periodo.parcela, total: periodo.total } : null;
    return [{ conta, vencimento, pagamento, situacao, dias, parcela }];
  });
  const ordem: Record<SituacaoConta, number> = { atrasada: 0, "vence-logo": 1, "a-vencer": 2, paga: 3 };
  return lista.sort((a, b) => ordem[a.situacao] - ordem[b.situacao] || a.vencimento.localeCompare(b.vencimento));
}

export function textoSituacao(c: ContaDoMes): string {
  if (c.situacao === "paga") return "Paga";
  if (c.dias < 0) return c.dias === -1 ? "Venceu ontem" : `Atrasada há ${-c.dias} dias`;
  if (c.dias === 0) return "Vence hoje";
  if (c.dias === 1) return "Vence amanhã";
  return `Vence em ${c.dias} dias`;
}

/**
 * Contas fixas do mês ainda não pagas, no formato de despesa: entram no total e
 * na lista junto com as outras (no dia do vencimento). Quando pagas, já viraram
 * despesa de verdade e não aparecem aqui.
 */
export function contasComoDespesas(lista: ContaDoMes[], comp: string): Gasto[] {
  return lista
    .filter((c) => !c.pagamento)
    .map((c) => ({
      id: `conta:${c.conta.id}:${comp}`,
      valor: c.conta.valor ?? 0,
      data: c.vencimento,
      descricao: c.conta.nome,
      categoria_id: c.conta.categoria_id,
      forma_pagamento: "debito" as const,
      cartao_id: null,
      pago_por: c.conta.pago_por ?? null, // quem é o responsável pela conta
      nota_id: null,
      parcela: c.parcela?.atual ?? null,
      parcelas: c.parcela?.total ?? null,
      contaFixa: { contaId: c.conta.id, competencia: comp, valorVaria: c.conta.valor == null, icone: c.conta.icone },
    }));
}
