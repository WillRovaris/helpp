import React from "react";
import { View } from "react-native";
import { colors } from "../theme";
import { Text } from "./Texto";

// Cores fixas por pessoa (a mesma pessoa tem sempre a mesma cor, em qualquer celular).
const CORES = ["#22C55E", "#38BDF8", "#A78BFA", "#F472B6", "#FBBF24", "#FB923C"];

function corDe(id: string): string {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return CORES[h % CORES.length];
}

/** Iniciais do nome num círculo colorido (o app não guarda foto de perfil). */
export function Avatar({ id, nome, tamanho = 36, borda }: { id: string; nome: string; tamanho?: number; borda?: boolean }) {
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  const iniciais = ((partes[0]?.[0] ?? "?") + (partes.length > 1 ? partes[partes.length - 1][0] : "")).toUpperCase();
  return (
    <View
      style={{
        width: tamanho,
        height: tamanho,
        borderRadius: tamanho / 2,
        backgroundColor: corDe(id),
        alignItems: "center",
        justifyContent: "center",
        borderWidth: borda ? 3 : 0,
        borderColor: colors.background,
      }}
    >
      <Text style={{ fontSize: tamanho * 0.38, fontWeight: "700", color: "#0B0F0D" }}>{iniciais}</Text>
    </View>
  );
}
