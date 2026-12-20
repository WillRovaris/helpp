import React, { forwardRef } from "react";
import { Platform, StyleSheet, Text as RNText, TextInput as RNTextInput, type TextInputProps, type TextProps } from "react-native";
import { fontePorPeso } from "../theme";

/**
 * Text e TextInput do app: iguais aos do React Native, mas com a fonte Inter no peso certo.
 * Todas as telas importam daqui (não de "react-native"), então trocar a fonte é só mexer aqui.
 * Se a fonte ainda não carregou (ou falhou), o sistema usa a fonte padrão — nada quebra.
 */
function comFonte(style: TextProps["style"]) {
  const plano = StyleSheet.flatten(style) ?? {};
  if (plano.fontFamily) return style; // quem escolheu outra fonte (ex.: números monoespaçados) fica com ela
  const fontFamily = fontePorPeso(plano.fontWeight);
  // No Android, o peso junto com a fonte já em negrito deixa a letra "dupla"; o arquivo da fonte já tem o peso.
  return [style, { fontFamily }, Platform.OS === "android" ? { fontWeight: "normal" as const } : null];
}

export const Text = forwardRef<RNText, TextProps>(function Text(props, ref) {
  return <RNText ref={ref} {...props} style={comFonte(props.style)} />;
});

export const TextInput = forwardRef<RNTextInput, TextInputProps>(function TextInput(props, ref) {
  return <RNTextInput ref={ref} {...props} style={comFonte(props.style as TextProps["style"])} />;
});

export type { TextProps, TextInputProps };
