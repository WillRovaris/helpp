// Onde a cópia local fica guardada no NAVEGADOR (versão Web): tudo em memória e salvo no
// IndexedDB do navegador. Mesmas funções de armazem.ts (celular, SQLite). O SQLite do Expo na Web
// ainda está em teste e exige cabeçalhos especiais no site, por isso não é usado aqui.
import type { ItemFila, Registro } from "./armazem";
export type { ItemFila, Registro } from "./armazem";

const NOME = "helpp";
const LOJA = "dados";

const registros = new Map<string, Registro>(); // chave = tabela|id
let fila: ItemFila[] = [];
let proximoSeq = 1;
const meta = new Map<string, string>();

let banco: IDBDatabase | null = null;

function abrir(): Promise<IDBDatabase> {
  return new Promise((ok, erro) => {
    const pedido = indexedDB.open(NOME, 1);
    pedido.onupgradeneeded = () => pedido.result.createObjectStore(LOJA);
    pedido.onsuccess = () => ok(pedido.result);
    pedido.onerror = () => erro(pedido.error);
  });
}

function ler<T>(chave: string): Promise<T | undefined> {
  return new Promise((ok) => {
    if (!banco) return ok(undefined);
    const pedido = banco.transaction(LOJA, "readonly").objectStore(LOJA).get(chave);
    pedido.onsuccess = () => ok(pedido.result as T | undefined);
    pedido.onerror = () => ok(undefined);
  });
}

// Grava em segundo plano, juntando várias mudanças seguidas numa só escrita.
const pendentes = new Set<"registros" | "fila" | "meta">();
let agendado = false;
function salvar(parte: "registros" | "fila" | "meta") {
  pendentes.add(parte);
  if (agendado) return;
  agendado = true;
  setTimeout(gravarAgora, 300);
}
function gravarAgora() {
  agendado = false;
  if (!banco || !pendentes.size) return;
  const loja = banco.transaction(LOJA, "readwrite").objectStore(LOJA);
  for (const p of pendentes) {
    if (p === "registros") loja.put([...registros.values()], "registros");
    if (p === "fila") loja.put({ fila, proximoSeq }, "fila");
    if (p === "meta") loja.put([...meta.entries()], "meta");
  }
  pendentes.clear();
}
// Fechou a aba logo depois de lançar algo: grava na hora.
if (typeof window !== "undefined") window.addEventListener("pagehide", gravarAgora);

/** Carrega o que estava guardado no navegador. O app espera isso antes de abrir. */
export async function prepararArmazem(): Promise<void> {
  if (banco || typeof indexedDB === "undefined") return;
  try {
    banco = await abrir();
    const regs = (await ler<Registro[]>("registros")) ?? [];
    for (const r of regs) registros.set(`${r.tabela}|${r.id}`, r);
    const f = await ler<{ fila: ItemFila[]; proximoSeq: number }>("fila");
    if (f) {
      fila = f.fila;
      proximoSeq = f.proximoSeq;
    }
    for (const [k, v] of (await ler<[string, string][]>("meta")) ?? []) meta.set(k, v);
  } catch {
    banco = null; // navegador sem IndexedDB (ex.: aba anônima antiga): funciona só enquanto a página estiver aberta
  }
}

export function todosRegistros(): Registro[] {
  return [...registros.values()];
}

export function salvarRegistros(lista: Registro[]) {
  for (const r of lista) registros.set(`${r.tabela}|${r.id}`, r);
  salvar("registros");
}

export function apagarRegistros(tabela: string, ids: string[]) {
  for (const id of ids) registros.delete(`${tabela}|${id}`);
  salvar("registros");
}

export function adicionarNaFila(op: string, tabela: string, dados: string) {
  fila.push({ seq: proximoSeq++, op, tabela, dados });
  salvar("fila");
}

export function itensDaFila(): ItemFila[] {
  return [...fila];
}

export function removerDaFila(seq: number) {
  fila = fila.filter((i) => i.seq !== seq);
  salvar("fila");
}

export function contarFila(tabela?: string): number {
  return tabela ? fila.filter((i) => i.tabela === tabela).length : fila.length;
}

export function lerMetaArmazem(chave: string): string | null {
  return meta.get(chave) ?? null;
}

export function gravarMetaArmazem(chave: string, valor: string | null) {
  if (valor == null) meta.delete(chave);
  else meta.set(chave, valor);
  salvar("meta");
}

export function limparArmazem() {
  registros.clear();
  fila = [];
  meta.clear();
  salvar("registros");
  salvar("fila");
  salvar("meta");
}
