// Versão Web: no navegador o Alert.alert do React Native não mostra nada. Este componente troca o
// Alert.alert por uma janelinha igual à do celular (título, texto e botões), para todos os avisos e
// confirmações do app funcionarem sem mudar as telas.
import React, { useEffect, useState } from "react";
import { Alert, type AlertButton, Modal, Pressable, View } from "react-native";
import { Text } from "./Texto";
import { colors, radius, spacing, typography } from "../theme";

interface Aviso {
  titulo: string;
  texto?: string;
  botoes: AlertButton[];
}

export function AlertaWeb() {
  const [fila, setFila] = useState<Aviso[]>([]);

  useEffect(() => {
    Alert.alert = (titulo, texto, botoes) => {
      setFila((f) => [...f, { titulo, texto, botoes: botoes?.length ? botoes : [{ text: "OK" }] }]);
    };
  }, []);

  const atual = fila[0];
  if (!atual) return null;
  const fechar = (b?: AlertButton) => {
    setFila((f) => f.slice(1));
    b?.onPress?.();
  };
  const cancelar = atual.botoes.find((b) => b.style === "cancel");

  return (
    <Modal transparent animationType="fade" visible onRequestClose={() => fechar(cancelar)}>
      <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.45)", alignItems: "center", justifyContent: "center", padding: spacing.lg }}>
        <View style={{ width: "100%", maxWidth: 420, backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg }}>
          <Text style={[typography.body, { fontWeight: "700", fontSize: 18 }]}>{atual.titulo}</Text>
          {!!atual.texto && <Text style={[typography.body, { marginTop: spacing.sm, color: colors.textSecondary }]}>{atual.texto}</Text>}
          <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "flex-end", gap: spacing.sm, marginTop: spacing.lg }}>
            {atual.botoes.map((b, i) => (
              <Pressable
                key={i}
                onPress={() => fechar(b)}
                style={{ paddingVertical: spacing.sm, paddingHorizontal: spacing.md, borderRadius: radius.md, backgroundColor: b.style === "cancel" ? "transparent" : colors.background }}
              >
                <Text style={{ fontWeight: "700", color: b.style === "destructive" ? colors.danger : colors.accent }}>{b.text ?? "OK"}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      </View>
    </Modal>
  );
}
