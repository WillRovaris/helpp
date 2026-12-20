// Versão Web: aviso para as telas que só funcionam no celular (câmera da nota, site da SEFAZ).
import React from "react";
import { View } from "react-native";
import { Text } from "./Texto";
import { colors, spacing, typography } from "../theme";
import { Botao } from "./ui";

export function SoNoCelular({ oQue, aoVoltar }: { oQue: string; aoVoltar: () => void }) {
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.xl, backgroundColor: colors.background }}>
      <Text style={{ fontSize: 48 }}>📱</Text>
      <Text style={[typography.body, { fontWeight: "700", textAlign: "center", marginTop: spacing.md }]}>{oQue} só funciona no celular</Text>
      <Text style={[typography.label, { textAlign: "center", marginTop: spacing.sm }]}>
        Use o app Helpp no celular para isso. O que for lançado lá aparece aqui sozinho.
      </Text>
      <Botao titulo="Voltar" onPress={aoVoltar} style={{ marginTop: spacing.xl }} />
    </View>
  );
}
