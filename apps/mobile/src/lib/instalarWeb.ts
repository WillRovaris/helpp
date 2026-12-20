// Instalar o Helpp da Web como app (PWA). Só faz sentido no navegador; no celular nativo tudo devolve "não".
// O convite do navegador (`beforeinstallprompt`) é guardado em window.__convitePWA pelo public/index.html.

type ConvitePWA = { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

function janela(): (Window & { __convitePWA?: ConvitePWA | null }) | null {
  return typeof window !== "undefined" && typeof window.matchMedia === "function" ? (window as never) : null;
}

/** Já está aberto como app instalado (tela cheia, sem barra do navegador)? */
export function abertoComoApp(): boolean {
  const w = janela();
  if (!w) return false;
  return w.matchMedia("(display-mode: standalone)").matches || (w.navigator as { standalone?: boolean }).standalone === true;
}

/** iPhone/iPad: o Safari não tem botão de instalar; é pelo Compartilhar. */
export function ehIOS(): boolean {
  const w = janela();
  if (!w) return false;
  const ua = w.navigator.userAgent;
  return /iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && w.navigator.maxTouchPoints > 1);
}

/** O navegador deixou instalar direto (Chrome/Edge no Android e no computador)? */
export function podeInstalarDireto(): boolean {
  return !!janela()?.__convitePWA;
}

/** Abre a janela de instalação do navegador. Devolve true se a pessoa aceitou. */
export async function instalar(): Promise<boolean> {
  const w = janela();
  const convite = w?.__convitePWA;
  if (!w || !convite) return false;
  await convite.prompt();
  const { outcome } = await convite.userChoice;
  w.__convitePWA = null;
  return outcome === "accepted";
}
