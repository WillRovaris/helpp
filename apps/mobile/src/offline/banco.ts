// Cópia local dos dados da casa (SQLite no celular) + fila do que falta subir.
// O app lê sempre daqui (funciona sem internet); a sincronização (sync.ts)
// envia a fila para o Supabase e traz o que mudou na nuvem.
import { adicionarNaFila, apagarRegistros, contarFila, gravarMetaArmazem, itensDaFila, lerMetaArmazem, limparArmazem, removerDaFila, salvarRegistros, todosRegistros } from "./armazem";
export { prepararArmazem } from "./armazem";

export type Tabela =
  | "casas"
  | "membros"
  | "categorias"
  | "cartoes"
  | "contas_fixas"
  | "notas"
  | "nota_itens"
  | "gastos"
  | "contas_pagamentos"
  | "faturas_pagas"
  | "sugestoes"
  | "receitas"
  | "importacoes"
  | "caixinhas"
  | "caixinha_movimentos"
  | "lista_compras"
  | "produto_grupos"
  | "produto_tipos";

/** Ordem importa: quem é referenciado vem antes (nota antes dos itens e da despesa). */
export const TABELAS: Tabela[] = ["casas", "membros", "categorias", "cartoes", "contas_fixas", "notas", "nota_itens", "gastos", "contas_pagamentos", "faturas_pagas", "sugestoes", "receitas", "importacoes", "caixinhas", "caixinha_movimentos", "lista_compras", "produto_grupos", "produto_tipos"];

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Linha = Record<string, any>;

export type Operacao =
  | { seq?: number; op: "inserir"; tabela: Tabela; dados: Linha }
  | { seq?: number; op: "atualizar"; tabela: Tabela; dados: { id: string; campos: Linha } }
  | { seq?: number; op: "excluir"; tabela: Tabela; dados: { ids: string[] } };


/** Chave de cada linha (membros não tem "id": é o user_id). */
export function idDe(tabela: Tabela, linha: Linha): string {
  return String(tabela === "membros" ? linha.user_id : linha.id);
}

// Memória: tudo carregado uma vez; leituras são instantâneas.
const memoria = new Map<Tabela, Map<string, Linha>>();
function carregar() {
  if (memoria.size) return;
  for (const t of TABELAS) memoria.set(t, new Map());
  for (const r of todosRegistros()) {
    memoria.get(r.tabela as Tabela)?.set(r.id, JSON.parse(r.dados));
  }
}

// Quem quer saber quando uma tabela mudou (as telas, via hooks).
const ouvintes = new Set<(t: Tabela) => void>();
export function ouvirMudancas(fn: (t: Tabela) => void): () => void {
  ouvintes.add(fn);
  return () => {
    ouvintes.delete(fn);
  };
}
function avisar(t: Tabela) {
  for (const fn of ouvintes) fn(t);
}

export function linhas(tabela: Tabela): Linha[] {
  carregar();
  return [...memoria.get(tabela)!.values()];
}

export function obter(tabela: Tabela, id: string): Linha | undefined {
  carregar();
  return memoria.get(tabela)!.get(id);
}

export function gravarLocal(tabela: Tabela, novas: Linha[]) {
  if (!novas.length) return;
  carregar();
  const mapa = memoria.get(tabela)!;
  const regs = novas.map((l) => {
    const id = idDe(tabela, l);
    mapa.set(id, l);
    return { tabela, id, dados: JSON.stringify(l) };
  });
  salvarRegistros(regs);
  avisar(tabela);
}

export function apagarLocal(tabela: Tabela, ids: string[]) {
  if (!ids.length) return;
  carregar();
  const mapa = memoria.get(tabela)!;
  for (const id of ids) mapa.delete(id);
  apagarRegistros(tabela, ids);
  avisar(tabela);
}

/** Troca a tabela inteira (usado quando a nuvem não informa o que mudou). */
export function substituirTabela(tabela: Tabela, todas: Linha[], filtro: (l: Linha) => boolean) {
  carregar();
  const mapa = memoria.get(tabela)!;
  const manter = new Set(todas.map((l) => idDe(tabela, l)));
  const remover = [...mapa.values()].filter((l) => filtro(l) && !manter.has(idDe(tabela, l))).map((l) => idDe(tabela, l));
  apagarLocal(tabela, remover);
  gravarLocal(tabela, todas);
}

// ---- fila do que falta subir

export function enfileirar(op: Operacao) {
  adicionarNaFila(op.op, op.tabela, JSON.stringify(op.dados));
}

export function lerFila(): Operacao[] {
  return itensDaFila()
    .map((r) => ({ seq: r.seq, op: r.op, tabela: r.tabela, dados: JSON.parse(r.dados) }) as Operacao);
}

export function tirarDaFila(seq: number) {
  removerDaFila(seq);
}

/** Quantas despesas (tabela gastos) ainda não subiram — é o que aparece no aviso. */
export function despesasNaFila(): number {
  return contarFila("gastos");
}

export function tamanhoFila(): number {
  return contarFila();
}

// ---- marcadores (última sincronização, cursores etc.)

export function lerMeta(chave: string): string | null {
  return lerMetaArmazem(chave);
}

export function gravarMeta(chave: string, valor: string | null) {
  gravarMetaArmazem(chave, valor);
}

/** Ao sair da conta: apaga a cópia local (outra pessoa pode entrar neste celular). */
export function limparTudo() {
  limparArmazem();
  memoria.clear();
  for (const t of TABELAS) avisar(t);
}
