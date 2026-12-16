// Versão Web: a leitura de PDF usa uma WebView escondida (só no celular). Aqui responde que não dá.
import { useEffect } from "react";
export type { ResultadoPdf } from "./PdfTexto";
import type { ResultadoPdf } from "./PdfTexto";

export function PdfTexto({ onResultado }: { base64: string; senha?: string; onResultado: (r: ResultadoPdf) => void }) {
  useEffect(() => {
    onResultado({ ok: false, precisaSenha: false, erro: "Arquivo PDF só pode ser importado pelo celular. No computador, use CSV, OFX ou Excel." });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}
