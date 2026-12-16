// Movimentações lidas das notificações dos bancos que ainda esperam a pessoa conferir (pedido do dono,
// 16/12: "pedir confirmação"). Ficam só neste celular, guardadas pelo leitor nativo; ao lançar ou
// descartar, saem da lista.
import { useCallback, useEffect, useState } from "react";
import { AppState } from "react-native";
import { lerPendentes, removerPendentes, type NotificacaoBanco } from "../../modules/leitor-notificacoes";
import { lerNotificacao, type Movimento } from "../lib/notificacoesBanco";
import { linhas } from "../offline/banco";

export interface Detectado {
  notificacao: NotificacaoBanco;
  /** null = não entendi o texto (a pessoa pode lançar à mão ou descartar). */
  movimento: Movimento | null;
  /** Já existe despesa/entrada com o mesmo valor em até 1 dia (provável repetida). */
  pareceLancado: boolean;
}

const avisos = new Set<() => void>();
function avisarMudanca() {
  for (const f of avisos) f();
}

function jaLancado(casaId: string, m: Movimento): boolean {
  const dia = (iso: string) => new Date(`${iso}T12:00:00`).getTime();
  const perto = (iso: string) => Math.abs(dia(iso) - dia(m.data)) <= 86400000;
  const tabela = m.tipo === "recebido" ? "receitas" : "gastos";
  return linhas(tabela).some((l) => l.casa_id === casaId && Math.abs(Number(l.valor) - m.valor) < 0.005 && perto(String(l.data)));
}

export function detectadosAgora(casaId: string): Detectado[] {
  return lerPendentes()
    .sort((a, b) => b.quando - a.quando)
    .map((n) => {
      const movimento = lerNotificacao(n);
      return { notificacao: n, movimento, pareceLancado: movimento ? jaLancado(casaId, movimento) : false };
    });
}

export function descartarDetectados(ids: string[]) {
  removerPendentes(ids);
  avisarMudanca();
}

/** Lista atualizada ao abrir o app, ao voltar para ele e quando algo é lançado/descartado. */
export function useDetectados(casaId: string | undefined) {
  const [lista, setLista] = useState<Detectado[]>([]);
  const atualizar = useCallback(() => setLista(casaId ? detectadosAgora(casaId) : []), [casaId]);
  useEffect(() => {
    atualizar();
    avisos.add(atualizar);
    const sub = AppState.addEventListener("change", (s) => s === "active" && atualizar());
    return () => {
      avisos.delete(atualizar);
      sub.remove();
    };
  }, [atualizar]);
  return { lista, atualizar };
}
