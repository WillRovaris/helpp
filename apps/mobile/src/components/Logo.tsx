import React from "react";
import { View } from "react-native";
import Svg, { Path, Rect } from "react-native-svg";
import { colors, temaEscuroAtivo } from "../theme";
import { Text } from "./Texto";

/**
 * Marca do Helpp: duas colunas (as duas pessoas / as contas) ligadas por uma ponte = "H".
 * Mesmo desenho dos arquivos em assets/marca (simbolo.svg); mudar um = mudar o outro.
 */
export function SimboloHelpp({ tamanho = 32, cor, corPonte }: { tamanho?: number; cor?: string; corPonte?: string }) {
  const escuro = temaEscuroAtivo();
  const principal = cor ?? (escuro ? "#22C55E" : "#15803D");
  const ponte = corPonte ?? cor ?? (escuro ? "#86EFAC" : "#22C55E");
  return (
    <Svg width={tamanho} height={tamanho} viewBox="0 0 100 100" accessibilityLabel="Helpp">
      <Rect x={16} y={24} width={22} height={60} rx={11} fill={principal} />
      <Rect x={62} y={16} width={22} height={60} rx={11} fill={principal} />
      <Path d="M27 63 L73 39" stroke={ponte} strokeWidth={16} strokeLinecap="round" />
    </Svg>
  );
}

/** Símbolo + nome "Helpp". */
export function LogoHelpp({ tamanho = 32 }: { tamanho?: number }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: tamanho * 0.22 }}>
      <SimboloHelpp tamanho={tamanho} />
      <Text style={{ fontSize: tamanho * 0.78, fontWeight: "700", letterSpacing: -0.5, color: colors.textPrimary }}>Helpp</Text>
    </View>
  );
}
