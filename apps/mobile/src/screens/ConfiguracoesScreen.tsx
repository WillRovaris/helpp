import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import React from "react";
import { Alert, Platform, ScrollView, TouchableOpacity, View } from "react-native";
import { Avatar } from "../components/Avatar";
import { Icone, type NomeIcone } from "../components/Icone";
import { Text } from "../components/Texto";
import { useAuth } from "../auth/AuthContext";
import { useCasa } from "../casa/CasaContext";
import { Cartao, useEspacoRodape } from "../components/ui";
import { useSugestoes } from "../data/hooks";
import { versaoDoApp } from "../lib/versao";
import { abertoComoApp, ehIOS, instalar, podeInstalarDireto } from "../lib/instalarWeb";
import { tamanhoFila } from "../offline/banco";
import type { RootStackParamList } from "../navigation/types";
import { colors, spacing, typography } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "Configuracoes">;

export function ConfiguracoesScreen({ navigation }: Props) {
  const rodape = useEspacoRodape();
  const { signOut, userId } = useAuth();
  const { membros, meuNome } = useCasa();
  const { pendentes } = useSugestoes();

  function sair() {
    const n = tamanhoFila();
    const aviso = n
      ? `⚠️ ${n} ${n === 1 ? "lançamento ainda não subiu" : "lançamentos ainda não subiram"} para a nuvem (sem internet). Se sair agora, ${n === 1 ? "ele será perdido" : "eles serão perdidos"}. Conecte à internet e espere sincronizar antes de sair.`
      : "Seus dados continuam salvos na nuvem. É só entrar de novo depois.";
    Alert.alert("Sair da conta?", aviso, [
      { text: "Cancelar", style: "cancel" },
      { text: "Sair", style: "destructive", onPress: signOut },
    ]);
  }

  // Web: instalar como app (Chrome/Edge abrem a janela do navegador; iPhone e outros recebem o passo a passo).
  async function instalarNoAparelho() {
    if (podeInstalarDireto()) {
      await instalar();
      return;
    }
    Alert.alert(
      "Instalar o Helpp",
      ehIOS()
        ? "No Safari do iPhone: toque em Compartilhar (o quadrado com a seta para cima) e depois em \"Adicionar à Tela de Início\". O Helpp aparece com o ícone dele, como um app."
        : "No menu do navegador (⋮ ou ⋯), toque em \"Instalar app\" ou \"Adicionar à tela inicial\". O Helpp aparece com o ícone dele, como um app.",
    );
  }

  return (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={{ padding: spacing.lg, gap: spacing.sm, paddingBottom: rodape }}>
      {/* Quem está usando */}
      <TouchableOpacity onPress={() => navigation.navigate("Perfil")} activeOpacity={0.85}>
        <Cartao style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
          <Avatar id={userId ?? "eu"} nome={meuNome ?? "?"} tamanho={52} />
          <View style={{ flex: 1 }}>
            <Text style={[typography.body, { fontWeight: "700", fontSize: 17 }]}>{meuNome ?? "Meu perfil"}</Text>
            <Text style={typography.label}>Nome, telefone, tema e senha</Text>
          </View>
          <Icone nome="direita" tamanho={20} cor={colors.textSecondary} />
        </Cartao>
      </TouchableOpacity>

      <Text style={[typography.label, { marginTop: spacing.sm }]}>Dinheiro da casa</Text>
      <Cartao style={{ paddingVertical: spacing.xs }}>
        <Item icone="entrada" titulo="Entradas do mês" onPress={() => navigation.navigate("Entradas", {})} />
        <Item icone="carteira" titulo="Balanço do mês" onPress={() => navigation.navigate("Fechamento", {})} borda />
        <Item icone="cartao" titulo="Cartões" onPress={() => navigation.navigate("Cartoes")} borda />
        <Item icone="recibo" titulo="Contas fixas" onPress={() => navigation.navigate("Contas")} borda />
        <Item icone="etiqueta" titulo="Categorias" onPress={() => navigation.navigate("Categorias")} borda />
        <Item icone="meta" titulo="Limites por categoria" onPress={() => navigation.navigate("Limites")} borda />
        <Item icone="compras" titulo="Preço dos produtos" onPress={() => navigation.navigate("Produtos")} borda />
      </Cartao>

      <Text style={[typography.label, { marginTop: spacing.sm }]}>Lançar mais rápido</Text>
      <Cartao style={{ paddingVertical: spacing.xs }}>
        <Item icone="importar" titulo="Importar extrato ou fatura" onPress={() => navigation.navigate("Importar")} />
        {Platform.OS === "android" && <Item icone="telefone" titulo="Lançar pelas notificações do banco" onPress={() => navigation.navigate("Detectados")} borda />}
        <Item icone="sino" titulo="Lembretes" onPress={() => navigation.navigate("Notificacoes")} borda />
        {Platform.OS === "web" && !abertoComoApp() && <Item icone="baixar" titulo="Instalar o Helpp neste aparelho" onPress={instalarNoAparelho} borda />}
      </Cartao>

      <Text style={[typography.label, { marginTop: spacing.sm }]}>Casa e ajuda</Text>
      <Cartao style={{ paddingVertical: spacing.xs }}>
        <Item
          icone="casal"
          titulo={membros.length > 1 ? "Casa compartilhada" : "Compartilhar com alguém"}
          detalhe={membros.length > 1 ? membros.map((m) => m.nome).join(" e ") : "Opcional"}
          onPress={() => navigation.navigate("Compartilhar")}
        />
        <Item
          icone="ideia"
          titulo="Sugestões e melhorias"
          detalhe={pendentes.length ? `${pendentes.length} pendente${pendentes.length > 1 ? "s" : ""}` : undefined}
          alerta={pendentes.length > 0}
          onPress={() => navigation.navigate("Sugestoes")}
          borda
        />
        <Item icone="termos" titulo="Termos de Uso e Privacidade" onPress={() => navigation.navigate("Termos")} borda />
      </Cartao>

      <TouchableOpacity onPress={sair} style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.sm, paddingVertical: spacing.md, marginTop: spacing.sm }}>
        <Icone nome="sair" tamanho={18} cor={colors.danger} />
        <Text style={[typography.body, { color: colors.danger, fontWeight: "600" }]}>Sair da conta</Text>
      </TouchableOpacity>
      <Text style={[typography.label, { textAlign: "center" }]}>Helpp · versão {versaoDoApp()}</Text>
    </ScrollView>
  );
}

function Item({ icone, titulo, detalhe, alerta, onPress, borda }: { icone: NomeIcone; titulo: string; detalhe?: string; alerta?: boolean; onPress: () => void; borda?: boolean }) {
  return (
    <TouchableOpacity
      onPress={onPress}
      style={{ flexDirection: "row", alignItems: "center", gap: spacing.md, paddingVertical: spacing.sm + 2, borderTopWidth: borda ? 1 : 0, borderTopColor: colors.border }}
    >
      <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.surfaceAlt, alignItems: "center", justifyContent: "center" }}>
        <Icone nome={icone} tamanho={18} cor={alerta ? colors.warning : colors.accent} />
      </View>
      <Text style={[typography.body, { flex: 1, fontWeight: "600" }]}>{titulo}</Text>
      {detalhe && <Text style={[typography.label, { marginRight: spacing.xs, color: alerta ? colors.warning : colors.textSecondary }]}>{detalhe}</Text>}
      <Icone nome="direita" tamanho={18} cor={colors.textSecondary} />
    </TouchableOpacity>
  );
}
