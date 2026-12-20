import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import React, { useEffect } from "react";
import { ScrollView, TouchableOpacity, View } from "react-native";
import { Text } from "../components/Texto";
import { useCasa } from "../casa/CasaContext";
import { CartaoAlertas } from "../components/Alertas";
import { Cartao, useEspacoRodape } from "../components/ui";
import { useDetectados } from "../data/detectados";
import { useAlertas } from "../data/hooks";
import type { RootStackParamList } from "../navigation/types";
import { BotaoOlho, usePrivacidade } from "../privacidade/PrivacidadeContext";
import { colors, spacing, typography } from "../theme";
import { Icone } from "../components/Icone";

type Props = NativeStackScreenProps<RootStackParamList, "Alertas">;

// 🔔 da tela inicial: movimentações detectadas nas notificações do banco (esperando conferência) e os alertas espertos.
export function AlertasScreen({ navigation }: Props) {
  const rodape = useEspacoRodape();
  const { mostrarValor } = usePrivacidade();
  const { alertas, dispensar } = useAlertas(mostrarValor);
  const { casa } = useCasa();
  const detectados = useDetectados(casa?.id).lista;

  useEffect(() => {
    navigation.setOptions({ headerRight: () => <BotaoOlho tamanho={24} /> });
  }, [navigation]);

  return (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: rodape }}>
      {detectados.length > 0 && (
        <TouchableOpacity onPress={() => navigation.navigate("Detectados")} activeOpacity={0.8}>
          <Cartao style={{ flexDirection: "row", alignItems: "center", gap: spacing.md, borderColor: colors.accent }}>
            <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surfaceAlt, alignItems: "center", justifyContent: "center" }}>
              <Icone nome="caixaEntrada" tamanho={22} cor={colors.accent} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[typography.body, { fontWeight: "700" }]}>
                {detectados.length === 1 ? "1 movimentação para conferir" : `${detectados.length} movimentações para conferir`}
              </Text>
              <Text style={typography.label}>Lidas das notificações do banco e ainda não lançadas · conferir ›</Text>
            </View>
          </Cartao>
        </TouchableOpacity>
      )}
      <Text style={[typography.body, { color: colors.textSecondary }]}>
        O app compara este mês com a média dos últimos meses e procura cobranças repetidas. Toque num alerta para ver as despesas; o ✕ esconde.
      </Text>
      {alertas.length ? (
        <CartaoAlertas
          alertas={alertas}
          onDispensar={dispensar}
          onAbrir={(a) => (a.categoriaId ? navigation.navigate("Historico", { categoriaId: a.categoriaId }) : a.gastoId ? navigation.navigate("GastoForm", { gastoId: a.gastoId }) : undefined)}
        />
      ) : (
        <Text style={[typography.body, { textAlign: "center", paddingVertical: spacing.lg }]}>Nenhum alerta agora. Tudo dentro do normal!</Text>
      )}
    </ScrollView>
  );
}
