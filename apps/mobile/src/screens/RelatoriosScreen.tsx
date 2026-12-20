import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import React, { useState } from "react";
import { ScrollView, TouchableOpacity, View } from "react-native";
import { Text } from "../components/Texto";
import { BarraInferior } from "../components/BarraInferior";
import { Icone, type NomeIcone } from "../components/Icone";
import { useAlertas, useAssinaturas, useCalculoMensal, useCartoes, useCategorias, useFaturasPagas, useGastosCredito, useResumoDoMes } from "../data/hooks";
import { BarrasMeses, type ColunaMes, type Fatia, Rosca } from "../components/Graficos";
import { somarPorPrincipal } from "../lib/categorias";
import { MESES } from "../lib/format";
import { BotaoOlho, usePrivacidade } from "../privacidade/PrivacidadeContext";
import { resumirCartao, somarMeses } from "../lib/fatura";
import { hojeISO } from "../lib/format";
import type { RootStackParamList } from "../navigation/types";
import { colors, spacing, typography } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "Relatorios">;

// Relatórios (botão da tela inicial): atalhos para as telas de consulta.
export function RelatoriosScreen({ navigation }: Props) {
  const { cartoes } = useCartoes();
  const { gastosCredito } = useGastosCredito(somarMeses(hojeISO(), -3));
  const { faturaPaga } = useFaturasPagas();
  const { mostrarValor } = usePrivacidade();
  const { alertas } = useAlertas(mostrarValor);
  const { assinaturas } = useAssinaturas();

  // Mês escolhido (‹ › ou tocando numa coluna do gráfico): a rosca e o quadro seguem ele.
  const hoje = new Date();
  const [escolhido, setEscolhido] = useState(() => new Date(hoje.getFullYear(), hoje.getMonth(), 1));
  const ano = escolhido.getFullYear();
  const mes = escolhido.getMonth();
  const chave = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  const mesISO = chave(escolhido);
  const mudarMes = (delta: number) => setEscolhido(new Date(ano, mes + delta, 1));

  const { categorias } = useCategorias();
  const resumo = useResumoDoMes(ano, mes);
  const calc = useCalculoMensal();

  // Rosca: as 5 categorias principais que mais pesaram + "Outras".
  const porCategoria = somarPorPrincipal(resumo.despesas, categorias);
  const ordenadas = [...porCategoria.entries()].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  // Cada fatia usa a cor da própria categoria; se duas categorias tiverem a mesma cor,
  // a segunda ganha uma cor reserva (paleta testada para daltonismo) para não confundir.
  const usadas = new Set<string>();
  const reservas = ["#338ced", "#e76624", "#00a888", "#d28e05", "#e24d8b", "#9887ef", "#eb6263", "#0aac23"];
  const fatias: Fatia[] = ordenadas.slice(0, 5).map(([id, valor]) => {
    const c = id ? categorias.find((x) => x.id === id) : undefined;
    let cor = (c?.cor ?? colors.textSecondary).toLowerCase();
    if (usadas.has(cor)) cor = maisDiferente(reservas, [...usadas]) ?? cor;
    usadas.add(cor);
    return { id: id ?? "sem", nome: c?.nome ?? "Sem categoria", valor, cor };
  });
  const resto = ordenadas.slice(5).reduce((s, [, v]) => s + v, 0);
  if (resto > 0) fatias.push({ id: "outras", nome: "Outras", valor: resto, cor: colors.border });
  const totalMes = resumo.totalDespesas;

  // Barras: 6 meses terminando no mês atual (ou no escolhido, se ele estiver fora dessa janela).
  const atual = new Date(hoje.getFullYear(), hoje.getMonth(), 1);
  const fim = escolhido > atual || escolhido < new Date(atual.getFullYear(), atual.getMonth() - 5, 1) ? escolhido : atual;
  const colunas: ColunaMes[] = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(fim.getFullYear(), fim.getMonth() - 5 + i, 1);
    const m = chave(d);
    return { mes: m, rotulo: MESES[d.getMonth()].slice(0, 3), entradas: calc.entradasDoMes(m), despesas: calc.despesaDoMes(m), previsao: d > atual };
  });
  const resultado = resumo.totalEntradas - totalMes;
  const temFaturaAVencer = cartoes.some((c) => {
    const r = resumirCartao(gastosCredito.filter((g) => g.cartao_id === c.id), c, hojeISO(), (v) => faturaPaga(c.id, v));
    return !!r.fechada && !r.fechada.paga;
  });

  const itens: { icone: NomeIcone; titulo: string; detalhe: string; cor: string; alerta?: boolean; abrir: () => void }[] = [
    { icone: "entrada", titulo: "Entradas do mês", detalhe: "Salários, extras e a sobra do mês anterior", cor: colors.accent, abrir: () => navigation.navigate("Entradas", {}) },
    { icone: "carteira", titulo: "Balanço", detalhe: "Quanto entrou, saiu e sobrou · meses passados e previsão", cor: "#6366F1", abrir: () => navigation.navigate("Fechamento", {}) },
    { icone: "linha", titulo: "Evolução dos meses", detalhe: "Gráfico de entradas × despesas mês a mês", cor: "#0F766E", abrir: () => navigation.navigate("Evolucao") },
    { icone: "calendario", titulo: "Calendário", detalhe: "O que vence em cada dia do mês", cor: "#0891B2", abrir: () => navigation.navigate("Calendario") },
    {
      icone: "ideia",
      titulo: `Alertas${alertas.length ? ` (${alertas.length})` : ""}`,
      detalhe: alertas.length ? alertas[0].titulo : "Categoria acima da média, cobrança repetida",
      cor: colors.warning,
      abrir: () => navigation.navigate("Alertas"),
    },
    {
      icone: "cartao",
      titulo: "Cartões",
      alerta: temFaturaAVencer,
      detalhe: temFaturaAVencer ? "Tem fatura fechada para pagar" : "Faturas, vencimentos e limite",
      cor: "#F59E0B",
      abrir: () => navigation.navigate("Cartoes"),
    },
    { icone: "recibo", titulo: "Contas fixas", detalhe: "O que já foi pago e o que vai vencer", cor: "#0EA5E9", abrir: () => navigation.navigate("Contas") },
    { icone: "banco", titulo: "Dívidas e parcelamentos", detalhe: "Quanto falta pagar e quando termina", cor: "#B45309", abrir: () => navigation.navigate("Dividas") },
    {
      icone: "repetir",
      titulo: `Assinaturas${assinaturas.length ? ` (${assinaturas.length})` : ""}`,
      detalhe: "Cobranças que se repetem todo mês",
      cor: "#7C3AED",
      abrir: () => navigation.navigate("Assinaturas"),
    },
    { icone: "cofrinho", titulo: "Caixinhas", detalhe: "Dinheiro guardado para seus objetivos", cor: "#E11D48", abrir: () => navigation.navigate("Caixinhas") },
    { icone: "compras", titulo: "Lista de compras", detalhe: "Com o preço e o mercado mais barato de cada item", cor: "#16A34A", abrir: () => navigation.navigate("ListaCompras") },
    { icone: "lista", titulo: "Compras do mês", detalhe: "Tudo o que foi comprado no mercado, mês a mês", cor: "#65A30D", abrir: () => navigation.navigate("ComprasMes") },
    { icone: "alimentos", titulo: "Tipos de Alimentos", detalhe: "Quanto vai em carnes, frutas, frios, lácteos...", cor: "#EA580C", abrir: () => navigation.navigate("Alimentos") },
    { icone: "etiqueta", titulo: "Preço dos produtos", detalhe: "Compare preços entre mercados", cor: "#DB2777", abrir: () => navigation.navigate("Produtos") },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xl }}>
      {/* Mês (‹ ›) */}
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <View style={{ flexDirection: "row", alignItems: "center", backgroundColor: colors.surfaceAlt, borderRadius: 999, borderWidth: 1, borderColor: colors.border }}>
          <TouchableOpacity onPress={() => mudarMes(-1)} hitSlop={8} accessibilityLabel="Mês anterior" style={{ padding: 8 }}>
            <Icone nome="esquerda" tamanho={18} cor={colors.textSecondary} />
          </TouchableOpacity>
          <Text style={[typography.body, { fontWeight: "600", minWidth: 120, textAlign: "center" }]}>
            {MESES[mes]} {ano}
          </Text>
          <TouchableOpacity onPress={() => mudarMes(1)} hitSlop={8} accessibilityLabel="Próximo mês" style={{ padding: 8 }}>
            <Icone nome="direita" tamanho={18} cor={colors.textSecondary} />
          </TouchableOpacity>
        </View>
        <BotaoOlho tamanho={24} />
      </View>

      {/* Para onde foi o dinheiro: rosca por categoria principal */}
      <View style={{ padding: spacing.md, borderRadius: 18, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, gap: spacing.md }}>
        <Text style={[typography.body, { fontWeight: "700", fontSize: 16 }]}>Para onde foi o dinheiro</Text>
        {fatias.length === 0 ? (
          <Text style={[typography.label, { textAlign: "center", paddingVertical: spacing.lg }]}>Nenhuma despesa neste mês.</Text>
        ) : (
          <>
            <View style={{ alignItems: "center" }}>
              <Rosca fatias={fatias} centro={mostrarValor(totalMes)} subcentro="Despesas" />
            </View>
            <View>
              {fatias.map((f, i) => (
                <TouchableOpacity
                  key={f.id}
                  disabled={f.id === "outras" || f.id === "sem"}
                  onPress={() => navigation.navigate("Historico", { categoriaId: f.id, mes: mesISO })}
                  style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingVertical: 8, borderTopWidth: i === 0 ? 0 : 1, borderTopColor: colors.border }}
                >
                  <View style={{ width: 12, height: 12, borderRadius: 4, backgroundColor: f.cor }} />
                  <Text style={[typography.body, { flex: 1 }]} numberOfLines={1}>
                    {f.nome}
                  </Text>
                  <Text style={[typography.label, { width: 44, textAlign: "right" }]}>{totalMes > 0 ? `${Math.round((f.valor / totalMes) * 100)}%` : ""}</Text>
                  <Text style={[typography.body, { fontWeight: "600", minWidth: 96, textAlign: "right" }]}>{mostrarValor(f.valor)}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </>
        )}
      </View>

      {/* Entradas × despesas dos últimos meses */}
      <View style={{ padding: spacing.md, borderRadius: 18, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, gap: spacing.md }}>
        <Text style={[typography.body, { fontWeight: "700", fontSize: 16 }]}>Entradas × despesas</Text>
        <BarrasMeses colunas={colunas} escolhido={mesISO} onEscolher={(m) => setEscolhido(new Date(Number(m.slice(0, 4)), Number(m.slice(5, 7)) - 1, 1))} />
        <View style={{ flexDirection: "row", borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.sm }}>
          <ValorResumo rotulo={`Entrou em ${MESES[mes].slice(0, 3).toLowerCase()}`} valor={mostrarValor(resumo.totalEntradas)} cor={colors.accent} />
          <ValorResumo rotulo="Saiu" valor={mostrarValor(totalMes)} cor={colors.danger} />
          <ValorResumo rotulo={resultado >= 0 ? "Sobrou" : "Faltou"} valor={mostrarValor(Math.abs(resultado))} cor={resultado >= 0 ? colors.textPrimary : colors.danger} />
        </View>
        <TouchableOpacity onPress={() => navigation.navigate("Fechamento", { mes: mesISO })} style={{ alignSelf: "center" }}>
          <Text style={[typography.label, { color: colors.accent, fontWeight: "700" }]}>Ver o balanço de {MESES[mes].toLowerCase()} ›</Text>
        </TouchableOpacity>
      </View>

      <Text style={[typography.body, { fontWeight: "700", fontSize: 16, marginTop: spacing.sm }]}>Mais relatórios</Text>
      {itens.map((i) => (
        <TouchableOpacity
          key={i.titulo}
          onPress={i.abrir}
          activeOpacity={0.8}
          style={{ flexDirection: "row", alignItems: "center", gap: spacing.md, padding: spacing.md, borderRadius: 18, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface }}
        >
          <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surfaceAlt, alignItems: "center", justifyContent: "center" }}>
            <Icone nome={i.icone} tamanho={22} cor={i.alerta ? colors.warning : colors.accent} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[typography.body, { fontWeight: "700", fontSize: 16 }]}>{i.titulo}</Text>
            <Text style={typography.label}>{i.detalhe}</Text>
          </View>
          <Icone nome="direita" tamanho={20} cor={colors.textSecondary} />
        </TouchableOpacity>
      ))}
    </ScrollView>
    <BarraInferior atual="Relatorios" />
    </View>
  );
}

function ValorResumo({ rotulo, valor, cor }: { rotulo: string; valor: string; cor: string }) {
  return (
    <View style={{ flex: 1, alignItems: "center" }}>
      <Text style={typography.label}>{rotulo}</Text>
      <Text style={[typography.body, { fontWeight: "700", color: cor }]} numberOfLines={1} adjustsFontSizeToFit>
        {valor}
      </Text>
    </View>
  );
}

/** Distância simples entre duas cores (#rrggbb). */
function distanciaCor(a: string, b: string) {
  const n = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16) || 0;
  return Math.hypot(n(a, 0) - n(b, 0), n(a, 1) - n(b, 1), n(a, 2) - n(b, 2));
}

/** Entre as cores reserva, a que fica mais longe de todas as já usadas na rosca. */
function maisDiferente(reservas: string[], usadas: string[]): string | undefined {
  let melhor: string | undefined;
  let maior = -1;
  for (const r of reservas) {
    const perto = Math.min(...usadas.map((u) => distanciaCor(r, u)));
    if (perto > maior) {
      maior = perto;
      melhor = r;
    }
  }
  return melhor;
}
