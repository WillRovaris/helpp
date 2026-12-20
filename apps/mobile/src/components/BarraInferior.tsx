import { StackActions, useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useState } from "react";
import { Modal, Platform, Pressable, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useCasa } from "../casa/CasaContext";
import type { RootStackParamList } from "../navigation/types";
import { colors, spacing, typography } from "../theme";
import { Icone, type NomeIcone } from "./Icone";
import { Text } from "./Texto";

/** As 4 telas principais (abas). O "+" do meio não é tela: abre a escolha do que lançar. */
export type Aba = "Home" | "Historico" | "Relatorios" | "Casa";

const ABAS: { rota: Aba; rotulo: string; icone: NomeIcone }[] = [
  { rota: "Home", rotulo: "Início", icone: "inicio" },
  { rota: "Historico", rotulo: "Movimentos", icone: "movimentos" },
  { rota: "Relatorios", rotulo: "Análises", icone: "analises" },
  { rota: "Casa", rotulo: "Casal", icone: "casal" },
];

/**
 * Barra fixa embaixo (remodelação 20/12): Início · Movimentos · + · Análises · Casal.
 * Por baixo continua a mesma pilha de telas: Início fica sempre no fundo e as outras abas
 * trocam de lugar com a atual — o "voltar" do Android sempre leva ao Início.
 */
export function BarraInferior({ atual }: { atual: Aba }) {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const insets = useSafeAreaInsets();
  const { membros } = useCasa();
  const [lancando, setLancando] = useState(false);

  function ir(rota: Aba) {
    if (rota === atual) return;
    if (rota === "Home") return navigation.dispatch(StackActions.popToTop());
    const params = rota === "Historico" ? {} : undefined;
    if (atual !== "Home") return navigation.dispatch(StackActions.replace(rota, params));
    if (rota === "Historico") navigation.navigate("Historico", {});
    else navigation.navigate(rota);
  }

  function lancar(rota: "GastoForm" | "ReceitaForm" | "NotaScanner") {
    setLancando(false);
    if (rota === "NotaScanner") navigation.navigate("NotaScanner");
    else navigation.navigate(rota, {});
  }

  const item = (a: (typeof ABAS)[number]) => {
    const ativo = a.rota === atual;
    const cor = ativo ? colors.accent : colors.textSecondary;
    const rotulo = a.rota === "Casa" && membros.length < 2 ? "Minha casa" : a.rotulo;
    return (
      <TouchableOpacity
        key={a.rota}
        onPress={() => ir(a.rota)}
        style={{ flex: 1, alignItems: "center", paddingVertical: 6, gap: 3 }}
        accessibilityRole="tab"
        accessibilityState={{ selected: ativo }}
        accessibilityLabel={rotulo}
      >
        <Icone nome={a.icone} tamanho={22} cor={cor} />
        <Text style={{ fontSize: 11, fontWeight: ativo ? "700" : "500", color: cor }} numberOfLines={1}>
          {rotulo}
        </Text>
      </TouchableOpacity>
    );
  };

  return (
    <>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          backgroundColor: colors.surface,
          borderTopWidth: 1,
          borderTopColor: colors.border,
          paddingTop: 6,
          paddingBottom: Math.max(insets.bottom, 8),
          paddingHorizontal: spacing.xs,
        }}
      >
        {item(ABAS[0])}
        {item(ABAS[1])}
        <View style={{ flex: 1, alignItems: "center" }}>
          <TouchableOpacity
            onPress={() => setLancando(true)}
            accessibilityLabel="Lançar"
            activeOpacity={0.85}
            style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: colors.accent, alignItems: "center", justifyContent: "center", marginTop: -18, borderWidth: 4, borderColor: colors.background }}
          >
            <Icone nome="adicionar" tamanho={26} cor={colors.accentContrast} espessura={2.6} />
          </TouchableOpacity>
        </View>
        {item(ABAS[2])}
        {item(ABAS[3])}
      </View>

      <Modal visible={lancando} transparent animationType="fade" onRequestClose={() => setLancando(false)}>
        <Pressable onPress={() => setLancando(false)} style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "flex-end" }}>
          <Pressable
            style={{
              backgroundColor: colors.background,
              borderTopLeftRadius: 22,
              borderTopRightRadius: 22,
              padding: spacing.lg,
              paddingBottom: insets.bottom + spacing.lg,
              gap: spacing.sm,
              borderTopWidth: 1,
              borderColor: colors.border,
            }}
          >
            <Text style={[typography.label, { textAlign: "center", marginBottom: spacing.xs }]}>O QUE VOCÊ QUER LANÇAR?</Text>
            <OpcaoLancamento icone="saida" titulo="Despesa" detalhe="Compra, conta, Pix, cartão" cor={colors.danger} onPress={() => lancar("GastoForm")} />
            <OpcaoLancamento icone="entrada" titulo="Entrada" detalhe="Salário, atividade extra, comissão, bônus" cor={colors.accent} onPress={() => lancar("ReceitaForm")} />
            {Platform.OS !== "web" && (
              <OpcaoLancamento icone="qrcode" titulo="Ler nota fiscal" detalhe="Aponte a câmera para o QR Code da nota" cor={colors.info} onPress={() => lancar("NotaScanner")} />
            )}
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

function OpcaoLancamento({ icone, titulo, detalhe, cor, onPress }: { icone: NomeIcone; titulo: string; detalhe: string; cor: string; onPress: () => void }) {
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.8}
      style={{ flexDirection: "row", alignItems: "center", gap: spacing.md, padding: spacing.md, borderRadius: 16, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface }}
    >
      <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surfaceAlt, alignItems: "center", justifyContent: "center" }}>
        <Icone nome={icone} tamanho={22} cor={cor} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[typography.body, { fontWeight: "700", fontSize: 16 }]}>{titulo}</Text>
        <Text style={typography.label}>{detalhe}</Text>
      </View>
      <Icone nome="direita" tamanho={20} cor={colors.textSecondary} />
    </TouchableOpacity>
  );
}
