import React from "react";
import { TouchableOpacity, View } from "react-native";
import Svg, { Circle, G } from "react-native-svg";
import { Text } from "./Texto";
import { colors, spacing, typography } from "../theme";

export type Fatia = { id: string; nome: string; valor: number; cor: string };

/**
 * Rosca (donut) com o total no meio. Fatias separadas por um vão da cor do fundo,
 * começando no topo e seguindo no sentido do relógio, na ordem recebida (maior primeiro).
 */
export function Rosca({ fatias, tamanho = 180, espessura = 22, centro, subcentro }: { fatias: Fatia[]; tamanho?: number; espessura?: number; centro: string; subcentro?: string }) {
  const total = fatias.reduce((s, f) => s + f.valor, 0);
  const r = (tamanho - espessura) / 2;
  const circ = 2 * Math.PI * r;
  const vao = fatias.length > 1 ? 3 : 0;
  let andou = 0;
  return (
    <View style={{ width: tamanho, height: tamanho, alignItems: "center", justifyContent: "center" }}>
      <Svg width={tamanho} height={tamanho} style={{ position: "absolute" }}>
        <G rotation={-90} origin={`${tamanho / 2}, ${tamanho / 2}`}>
          <Circle cx={tamanho / 2} cy={tamanho / 2} r={r} stroke={colors.surfaceAlt} strokeWidth={espessura} fill="none" />
          {total > 0 &&
            fatias.map((f) => {
              const comp = (f.valor / total) * circ;
              const visivel = Math.max(comp - vao, 0.5);
              const el = (
                <Circle
                  key={f.id}
                  cx={tamanho / 2}
                  cy={tamanho / 2}
                  r={r}
                  stroke={f.cor}
                  strokeWidth={espessura}
                  fill="none"
                  strokeDasharray={`${visivel} ${circ - visivel}`}
                  strokeDashoffset={-andou}
                />
              );
              andou += comp;
              return el;
            })}
        </G>
      </Svg>
      <Text style={typography.label}>{subcentro}</Text>
      <Text style={[typography.body, { fontWeight: "700", fontSize: 20 }]} numberOfLines={1} adjustsFontSizeToFit>
        {centro}
      </Text>
    </View>
  );
}

export type ColunaMes = { mes: string; rotulo: string; entradas: number; despesas: number; previsao?: boolean };

/**
 * Barras de entradas × despesas por mês (uma escala só). Tocar numa coluna escolhe o mês.
 * Os valores ficam fora das barras (no quadro abaixo do gráfico), para respeitar o modo privacidade.
 */
export function BarrasMeses({ colunas, escolhido, onEscolher, altura = 140 }: { colunas: ColunaMes[]; escolhido: string; onEscolher: (mes: string) => void; altura?: number }) {
  const maximo = Math.max(1, ...colunas.flatMap((c) => [c.entradas, c.despesas]));
  const h = (v: number) => (v <= 0 ? 0 : Math.max(3, (v / maximo) * altura));
  return (
    <View>
      <View style={{ flexDirection: "row", alignItems: "flex-end", height: altura + 4, borderBottomWidth: 1, borderBottomColor: colors.border }}>
        {colunas.map((c) => {
          const ativo = c.mes === escolhido;
          return (
            <TouchableOpacity
              key={c.mes}
              onPress={() => onEscolher(c.mes)}
              activeOpacity={0.7}
              accessibilityLabel={`${c.rotulo}${c.previsao ? " (previsão)" : ""}`}
              style={{ flex: 1, height: "100%", flexDirection: "row", alignItems: "flex-end", justifyContent: "center", gap: 2, backgroundColor: ativo ? colors.surfaceAlt : "transparent", borderTopLeftRadius: 8, borderTopRightRadius: 8, opacity: c.previsao ? 0.5 : 1 }}
            >
              <View style={{ width: 10, height: h(c.entradas), backgroundColor: colors.accent, borderTopLeftRadius: 4, borderTopRightRadius: 4 }} />
              <View style={{ width: 10, height: h(c.despesas), backgroundColor: colors.danger, borderTopLeftRadius: 4, borderTopRightRadius: 4 }} />
            </TouchableOpacity>
          );
        })}
      </View>
      <View style={{ flexDirection: "row", marginTop: 6 }}>
        {colunas.map((c) => (
          <Text key={c.mes} style={[typography.label, { flex: 1, textAlign: "center", fontWeight: c.mes === escolhido ? "700" : "400", color: c.mes === escolhido ? colors.textPrimary : colors.textSecondary }]}>
            {c.rotulo}
          </Text>
        ))}
      </View>
      <View style={{ flexDirection: "row", gap: spacing.md, marginTop: spacing.sm, justifyContent: "center" }}>
        <Legenda cor={colors.accent} nome="Entradas" />
        <Legenda cor={colors.danger} nome="Despesas" />
      </View>
    </View>
  );
}

export function Legenda({ cor, nome }: { cor: string; nome: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
      <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: cor }} />
      <Text style={typography.label}>{nome}</Text>
    </View>
  );
}
