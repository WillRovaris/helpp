import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import React from "react";
import { Alert, ScrollView, TouchableOpacity, View } from "react-native";
import { Text } from "../components/Texto";
import { abrirConfiguracao, abrirInfoDoApp, leitorDisponivel, temPermissao } from "../../modules/leitor-notificacoes";
import { useCasa } from "../casa/CasaContext";
import { Botao, Cartao, useEspacoRodape } from "../components/ui";
import { descartarDetectados, useDetectados, type Detectado } from "../data/detectados";
import { useCartoes } from "../data/hooks";
import { rotuloDia } from "../lib/format";
import { cartaoDoBanco, nomeDoBanco } from "../lib/notificacoesBanco";
import type { RootStackParamList } from "../navigation/types";
import { usePrivacidade } from "../privacidade/PrivacidadeContext";
import { colors, spacing, typography } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "Detectados">;

const ROTULO = { compra: "💳 Compra", pix_enviado: "↗️ Pix enviado", recebido: "↙️ Dinheiro recebido" } as const;

// Movimentações lidas das notificações dos bancos, esperando a pessoa conferir (pedido do dono, 16/12).
export function DetectadosScreen({ navigation }: Props) {
  const rodape = useEspacoRodape();
  const { casa } = useCasa();
  const { cartoes } = useCartoes();
  const { lista, atualizar } = useDetectados(casa?.id);
  const ligado = temPermissao();
  const { mostrarValor } = usePrivacidade();

  function lancar(d: Detectado) {
    const m = d.movimento;
    const id = d.notificacao.id;
    if (m?.tipo === "recebido") {
      return navigation.navigate("ReceitaForm", { preencher: { valor: m.valor, descricao: m.descricao, data: m.data }, detectadoId: id });
    }
    const cartao = m?.forma === "credito" ? cartaoDoBanco(m.banco, cartoes) : null;
    navigation.navigate("GastoForm", {
      preencher: m
        ? { valor: m.valor, descricao: m.descricao, data: m.data, forma: m.forma, cartaoId: cartao?.id ?? null }
        : { descricao: d.notificacao.texto.slice(0, 60) },
      detectadoId: id,
    });
  }

  function descartar(d: Detectado) {
    Alert.alert("Descartar?", "Ela sai da lista e não é lançada.", [
      { text: "Cancelar", style: "cancel" },
      { text: "Descartar", style: "destructive", onPress: () => descartarDetectados([d.notificacao.id]) },
    ]);
  }

  if (!leitorDisponivel) {
    return (
      <View style={{ flex: 1, padding: spacing.xl, justifyContent: "center", backgroundColor: colors.background }}>
        <Text style={[typography.body, { textAlign: "center" }]}>
          📱 Ler as notificações dos bancos só funciona no app Android, a partir da versão 1.5.0. Instale o APK novo para usar.
        </Text>
      </View>
    );
  }

  return (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: rodape }}>
      <Cartao>
        <Text style={[typography.body, { fontWeight: "700" }]}>{ligado ? "✅ Lendo as notificações dos bancos" : "📲 Lançar pelas notificações do banco"}</Text>
        <Text style={[typography.label, { marginTop: spacing.xs }]}>
          Quando chega um aviso de compra no cartão, Pix enviado ou dinheiro recebido do app do banco, o Helpp guarda aqui para você conferir e lançar com um toque. Só lê apps de banco, só no seu celular.
        </Text>
        {!ligado && (
          <>
            <Botao titulo="Ligar acesso às notificações" onPress={abrirConfiguracao} style={{ marginTop: spacing.md }} />
            <Text style={[typography.label, { marginTop: spacing.sm }]}>
              Na tela que abrir, ative o Helpp. Se o Android disser "Configuração restrita", toque abaixo, depois em ⋮ (canto de cima) → "Permitir configurações restritas", e tente de novo.
            </Text>
            <TouchableOpacity onPress={abrirInfoDoApp} style={{ marginTop: spacing.sm }}>
              <Text style={[typography.label, { color: colors.accent, fontWeight: "700" }]}>Abrir informações do Helpp ›</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={atualizar} style={{ marginTop: spacing.sm }}>
              <Text style={[typography.label, { color: colors.accent, fontWeight: "700" }]}>Já liguei, verificar ↻</Text>
            </TouchableOpacity>
          </>
        )}
      </Cartao>

      {lista.length === 0 ? (
        <Text style={[typography.body, { textAlign: "center", paddingVertical: spacing.lg, color: colors.textSecondary }]}>Nenhuma movimentação esperando conferência.</Text>
      ) : (
        lista.map((d) => {
          const m = d.movimento;
          const banco = m?.banco ?? nomeDoBanco(d.notificacao.app);
          return (
            <Cartao key={d.notificacao.id}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
                <View style={{ flex: 1 }}>
                  <Text style={typography.label}>
                    {m ? ROTULO[m.tipo] : "❓ Não entendi"} · {banco} · {rotuloDia(m?.data ?? new Date(d.notificacao.quando).toISOString().slice(0, 10))}
                  </Text>
                  <Text style={[typography.body, { fontWeight: "700", marginTop: 2 }]}>{m?.descricao ?? d.notificacao.titulo}</Text>
                  {!m && <Text style={[typography.label, { marginTop: 2 }]}>{d.notificacao.texto}</Text>}
                </View>
                {m && <Text style={[typography.body, { fontWeight: "700", color: m.tipo === "recebido" ? colors.accent : colors.textPrimary }]}>{mostrarValor(m.valor)}</Text>}
              </View>
              {d.pareceLancado && <Text style={[typography.label, { marginTop: spacing.xs, color: colors.warning }]}>⚠️ Já existe um lançamento com esse valor nesse dia. Confira antes.</Text>}
              <View style={{ flexDirection: "row", gap: spacing.sm, marginTop: spacing.sm }}>
                <Botao titulo={m?.tipo === "recebido" ? "Lançar entrada" : "Lançar despesa"} onPress={() => lancar(d)} style={{ flex: 1 }} />
                <Botao titulo="Descartar" variante="secundario" onPress={() => descartar(d)} style={{ flex: 1 }} />
              </View>
            </Cartao>
          );
        })
      )}
    </ScrollView>
  );
}
