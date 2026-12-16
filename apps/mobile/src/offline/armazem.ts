// Onde a cópia local fica guardada no CELULAR: SQLite (expo-sqlite).
// No navegador quem entra é armazem.web.ts (mesmas funções, guardado no IndexedDB).
import * as SQLite from "expo-sqlite";

export interface Registro {
  tabela: string;
  id: string;
  dados: string;
}
export interface ItemFila {
  seq: number;
  op: string;
  tabela: string;
  dados: string;
}

const db = SQLite.openDatabaseSync("helpp.db");
db.execSync(`
  create table if not exists registros (tabela text not null, id text not null, dados text not null, primary key (tabela, id));
  create table if not exists fila (seq integer primary key autoincrement, op text not null, tabela text not null, dados text not null, criado_em text not null);
  create table if not exists meta (chave text primary key, valor text);
`);

/** No celular o banco abre na hora; no navegador é preciso esperar carregar. */
export async function prepararArmazem(): Promise<void> {}

export function todosRegistros(): Registro[] {
  return db.getAllSync<Registro>("select tabela, id, dados from registros");
}

export function salvarRegistros(lista: Registro[]) {
  db.withTransactionSync(() => {
    for (const r of lista) db.runSync("insert or replace into registros (tabela, id, dados) values (?, ?, ?)", r.tabela, r.id, r.dados);
  });
}

export function apagarRegistros(tabela: string, ids: string[]) {
  db.withTransactionSync(() => {
    for (const id of ids) db.runSync("delete from registros where tabela = ? and id = ?", tabela, id);
  });
}

export function adicionarNaFila(op: string, tabela: string, dados: string) {
  db.runSync("insert into fila (op, tabela, dados, criado_em) values (?, ?, ?, ?)", op, tabela, dados, new Date().toISOString());
}

export function itensDaFila(): ItemFila[] {
  return db.getAllSync<ItemFila>("select seq, op, tabela, dados from fila order by seq");
}

export function removerDaFila(seq: number) {
  db.runSync("delete from fila where seq = ?", seq);
}

export function contarFila(tabela?: string): number {
  return tabela
    ? (db.getFirstSync<{ n: number }>("select count(*) as n from fila where tabela = ?", tabela)?.n ?? 0)
    : (db.getFirstSync<{ n: number }>("select count(*) as n from fila")?.n ?? 0);
}

export function lerMetaArmazem(chave: string): string | null {
  return db.getFirstSync<{ valor: string }>("select valor from meta where chave = ?", chave)?.valor ?? null;
}

export function gravarMetaArmazem(chave: string, valor: string | null) {
  if (valor == null) db.runSync("delete from meta where chave = ?", chave);
  else db.runSync("insert or replace into meta (chave, valor) values (?, ?)", chave, valor);
}

export function limparArmazem() {
  db.execSync("delete from registros; delete from fila; delete from meta;");
}
