import React from "react";
import { View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { colors, temaEscuroAtivo } from "../theme";
import { Text } from "./Texto";

/**
 * Marca do Helpp (arte do dono, 20/12): três barras inclinadas formando um "H".
 * Mesmo desenho de assets/marca/simbolo.svg; mudar um = mudar o outro.
 */
const BARRAS = [
  "M58 91 Q58 80 68 74 L117 44 Q132 35 132 52 L132 292 Q132 305 121 312 L72 342 Q58 351 58 334 Z",
  "M151 154 Q151 145 160 140 L205 113 Q218 105 218 120 L218 242 Q218 253 208 259 L163 286 Q151 293 151 279 Z",
  "M239 48 Q239 37 250 31 L299 2 Q314 -7 314 10 L314 294 Q314 307 303 314 L254 344 Q239 353 239 336 Z",
];

export function SimboloHelpp({ tamanho = 32, cor }: { tamanho?: number; cor?: string }) {
  const preenchimento = cor ?? (temaEscuroAtivo() ? "#20E88A" : "#15803D");
  return (
    <Svg width={tamanho} height={tamanho} viewBox="-4 -20 380 380" accessibilityLabel="Helpp">
      {BARRAS.map((d) => (
        <Path key={d} d={d} fill={preenchimento} />
      ))}
    </Svg>
  );
}

/** Símbolo + nome "Helpp". */
export function LogoHelpp({ tamanho = 32 }: { tamanho?: number }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: tamanho * 0.12 }}>
      <SimboloHelpp tamanho={tamanho} />
      <Text style={{ fontSize: tamanho * 0.78, fontWeight: "700", letterSpacing: -0.5, color: colors.textPrimary }}>Helpp</Text>
    </View>
  );
}
