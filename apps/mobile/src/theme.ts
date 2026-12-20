// Visual "verde-escuro premium" (remodelação de 20/12, pedido do dono): escuro é o padrão,
// claro continua como opção. `colors` e `typography` leem a paleta ATUAL a cada render
// (getters), então trocar o tema e redesenhar o app basta — ver TemaProvider.

export type Paleta = {
  /** Fundo das telas. */
  background: string;
  /** Cards. */
  surface: string;
  /** Dentro de cards: campos, chips, trilhos de barra. */
  surfaceAlt: string;
  border: string;
  textPrimary: string;
  textSecondary: string;
  /** Verde da marca: botões principais, entradas, ícones de destaque. */
  accent: string;
  /** Texto/ícone em cima do verde. */
  accentContrast: string;
  /** Verde claro: destaques suaves, fundo de selecionado. */
  accentSoft: string;
  /** Despesas e ações de apagar. */
  danger: string;
  warning: string;
  info: string;
};

export const PALETA_CLARA: Paleta = {
  background: "#F4F7F5",
  surface: "#FFFFFF",
  surfaceAlt: "#EDF2EF",
  border: "#DDE5E0",
  textPrimary: "#0B0F0D",
  textSecondary: "#5B6B62",
  accent: "#16A34A",
  accentContrast: "#FFFFFF",
  accentSoft: "#DCFCE7",
  danger: "#DC2626",
  warning: "#D97706",
  info: "#0284C7",
};

export const PALETA_ESCURA: Paleta = {
  background: "#0B0F0D",
  surface: "#121E18",
  surfaceAlt: "#1E2D25",
  border: "#2A3B31",
  textPrimary: "#F0F5F2",
  textSecondary: "#9CAAA1",
  accent: "#22C55E",
  accentContrast: "#052E16",
  accentSoft: "#A7F3D0",
  danger: "#F87171",
  warning: "#FBBF24",
  info: "#38BDF8",
};

let atual: Paleta = PALETA_CLARA;

/** Chamado só pelo TemaProvider. */
export function aplicarPaleta(p: Paleta) {
  atual = p;
}

export function temaEscuroAtivo(): boolean {
  return atual === PALETA_ESCURA;
}

export const colors: Paleta = {
  get background() { return atual.background; },
  get surface() { return atual.surface; },
  get border() { return atual.border; },
  get textPrimary() { return atual.textPrimary; },
  get textSecondary() { return atual.textSecondary; },
  get accent() { return atual.accent; },
  get accentContrast() { return atual.accentContrast; },
  get danger() { return atual.danger; },
  get warning() { return atual.warning; },
  get surfaceAlt() { return atual.surfaceAlt; },
  get accentSoft() { return atual.accentSoft; },
  get info() { return atual.info; },
};

/**
 * Fonte Inter: um arquivo por peso (no Android o peso não escolhe o arquivo sozinho).
 * O componente Text de components/Texto.tsx troca fontWeight pela fonte certa.
 */
export const FONTES = {
  "400": "Inter_400Regular",
  "500": "Inter_500Medium",
  "600": "Inter_600SemiBold",
  "700": "Inter_700Bold",
  "800": "Inter_800ExtraBold",
} as const;

export function fontePorPeso(peso: unknown): string {
  const p = peso === "bold" ? "700" : peso === "normal" || peso == null ? "400" : String(peso);
  const n = Math.min(800, Math.max(400, Math.round(Number(p) / 100) * 100 || 400));
  return FONTES[String(n) as keyof typeof FONTES];
}

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
};

export const radius = {
  sm: 10,
  md: 14,
  lg: 18,
};

export const typography = {
  get title() { return { fontSize: 26, fontWeight: "700" as const, color: atual.textPrimary }; },
  get subtitle() { return { fontSize: 16, fontWeight: "500" as const, color: atual.textSecondary }; },
  get body() { return { fontSize: 15, fontWeight: "400" as const, color: atual.textPrimary }; },
  get price() { return { fontSize: 20, fontWeight: "700" as const, color: atual.textPrimary }; },
  get label() { return { fontSize: 12, fontWeight: "500" as const, color: atual.textSecondary }; },
};
