// Entende o texto das notificações dos bancos (pedido do dono, 16/12): compra no cartão, Pix enviado,
// Pix/transferência/depósito recebido. Lógica pura (sem React Native) para dar para testar com node.
// Cada banco escreve de um jeito: quando um texto real não for entendido, ajustar as regras aqui.

export type TipoMovimento = "compra" | "pix_enviado" | "recebido";

export interface Movimento {
  tipo: TipoMovimento;
  valor: number;
  /** Lugar da compra ou "PIX - Nome" / nome de quem mandou. */
  descricao: string | null;
  /** Débito (compra no débito ou Pix enviado) ou crédito (cartão). */
  forma: "credito" | "debito" | "pix";
  /** Últimos 4 dígitos do cartão, se a notificação disser. */
  finalCartao: string | null;
  banco: string;
  /** YYYY-MM-DD do dia em que a notificação chegou. */
  data: string;
}

const NOMES_BANCO: [string, string][] = [
  ["nu.production", "Nubank"],
  ["nubank", "Nubank"],
  ["c6bank", "C6"],
  ["digio", "Digio"],
  ["br.com.bb", "Banco do Brasil"],
  ["bb.android", "Banco do Brasil"],
  ["caixa", "Caixa"],
  ["bradesco", "Bradesco"],
  ["itau", "Itaú"],
  ["santander", "Santander"],
  ["intermedium", "Inter"],
  ["bancointer", "Inter"],
  ["picpay", "PicPay"],
  ["mercadopago", "Mercado Pago"],
  ["neon", "Neon"],
  ["sicoob", "Sicoob"],
  ["sicredi", "Sicredi"],
  ["pagbank", "PagBank"],
  ["pagseguro", "PagBank"],
  ["willbank", "Will Bank"],
];

export function nomeDoBanco(pacote: string): string {
  const p = pacote.toLowerCase();
  return NOMES_BANCO.find(([pedaco]) => p.includes(pedaco))?.[1] ?? pacote;
}

const semAcento = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "");

/** "1.234,56" → 1234.56 */
function numero(texto: string): number {
  return Number(texto.replace(/\./g, "").replace(",", "."));
}

function dataLocal(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Deixa "PADARIA DO ZE LTDA" como "Padaria Do Ze Ltda" (igual à importação). */
function capitalizar(s: string): string {
  return s
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim()
    .replace(/(^|\s)(\S)/g, (_, esp: string, l: string) => esp + l.toUpperCase());
}

/** Pega o trecho depois de uma palavra-chave até o fim da frase. */
function trechoDepois(texto: string, chaves: RegExp): string | null {
  const m = texto.match(chaves);
  if (!m || m.index == null) return null;
  let resto = texto.slice(m.index + m[0].length);
  resto = resto.split(/\s+(?:para o cartão|no cartão|com o cartão|cartão final|final \d|às \d|as \d|em \d{2}\/\d{2}|via pix|pelo pix|foi aprovad|aprovad|no valor|de r\$)/i)[0];
  resto = resto.split(/[.!\n]|,\s/)[0];
  resto = resto.replace(/R\$\s?[\d.]+,\d{2}/g, "").trim();
  return resto.length >= 2 ? resto : null;
}

/**
 * Lê uma notificação de banco. Devolve null quando não é uma movimentação que o Helpp lança
 * (compra recusada, fatura fechada, limite, propaganda, estorno...).
 */
export function lerNotificacao(n: { app: string; titulo: string; texto: string; quando: number }): Movimento | null {
  const completo = `${n.titulo}. ${n.texto}`.replace(/\s+/g, " ");
  const t = semAcento(completo).toLowerCase();
  const valorTxt = completo.match(/R\$\s?(\d{1,3}(?:\.\d{3})*,\d{2}|\d+,\d{2})/);
  if (!valorTxt) return null;
  const valor = numero(valorTxt[1]);
  if (!(valor > 0)) return null;

  // Não é movimentação: avisos de fatura, limite, recusa, estorno, agendamento, cobrança a pagar.
  if (/recusad|negad|nao aprovad|nao autorizad|estorn|devolvid|cancelad|fatura (fechou|fechada|vence|disponivel)|limite (disponivel|aumentou)|agendad|boleto (vence|disponivel)|cashback|rendeu|rendimento/.test(t)) return null;

  const banco = nomeDoBanco(n.app);
  const data = dataLocal(n.quando);
  const finalCartao = t.match(/final\s*(\d{4})/)?.[1] ?? null;

  // Dinheiro que entrou na conta.
  if (/(voce )?recebeu|recebid[oa]|transferencia recebida|pix recebido|deposito|credito em conta|caiu na (sua )?conta/.test(t)) {
    // Nome de quem mandou: "de MARIA SILVA" (pula o "de R$ 300,00").
    const quem = trechoDepois(completo, /\b(?:de|do|da)\s+(?!R\$)(?=[A-ZÀ-Ú])/);
    return { tipo: "recebido", valor, descricao: quem ? capitalizar(quem) : null, forma: "pix", finalCartao: null, banco, data };
  }

  // Pix / transferência que saiu.
  if (/pix (enviado|realizado|feito)|transferencia (enviada|realizada)|voce (enviou|transferiu|fez um pix)|pagamento (de pix |via pix )?(realizado|efetuado|enviado)/.test(t)) {
    const para = trechoDepois(completo, /\bpara\s+/i);
    return { tipo: "pix_enviado", valor, descricao: para ? `PIX - ${capitalizar(para)}` : "PIX", forma: "pix", finalCartao: null, banco, data };
  }

  // Compra no cartão.
  if (/compra|aprovad|cartao/.test(t)) {
    const lugar = trechoDepois(completo, /\b(?:em|no estabelecimento|na loja)\s+(?!\d)/i);
    const debito = /debito/.test(t) && !/credito/.test(t);
    return { tipo: "compra", valor, descricao: lugar ? capitalizar(lugar) : null, forma: debito ? "debito" : "credito", finalCartao, banco, data };
  }

  return null;
}

/** Cartão cadastrado que combina com o banco da notificação (pelo nome), se for só um. */
export function cartaoDoBanco<C extends { id: string; nome: string }>(banco: string, cartoes: C[]): C | null {
  const b = semAcento(banco).toLowerCase();
  const achados = cartoes.filter((c) => semAcento(c.nome).toLowerCase().includes(b) || (b === "banco do brasil" && /\bbb\b/i.test(c.nome)));
  return achados.length === 1 ? achados[0] : null;
}
