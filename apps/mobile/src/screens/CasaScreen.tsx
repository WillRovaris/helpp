import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import React, { useEffect } from "react";
import { ScrollView, TouchableOpacity, View } from "react-native";
import { useAuth } from "../auth/AuthContext";
import { useCasa } from "../casa/CasaContext";
import { Avatar } from "../components/Avatar";
import { BarraInferior } from "../components/BarraInferior";
import { Icone, type NomeIcone } from "../components/Icone";
import { Barra } from "../components/ResumoMes";
import { Text } from "../components/Texto";
import { Cartao, IconeCategoria } from "../components/ui";
import { tituloGasto } from "../data/tipos";
import { useCaixinhas, useCategorias, useResumoDoMes, useUltimosGastos } from "../data/hooks";
import { calcularAcerto } from "../lib/acerto";
import { principaisDe, somarPorPrincipal } from "../lib/categorias";
import { MESES, rotuloDia } from "../lib/format";
import type { RootStackParamList } from "../navigation/types";
import { lerMeta } from "../offline/banco";
import { BotaoOlho, usePrivacidade } from "../privacidade/PrivacidadeContext";
import { colors, spacing, typography } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "Casa">;

/**
 * Aba "Casal" (remodelação 20/12): a vida financeira da casa num lugar só — quem é da casa, despesas
 * compartilhadas × só minhas, acerto do casal, orçamento (soma dos limites), caixinhas e os últimos
 * lançamentos com quem lançou. Quem mora sozinho vê "Minha casa" e o convite (compartilhar é opcional).
 */
export function CasaScreen({ navigation }: Props) {
  const { userId } = useAuth();
  const { casa, membros } = useCasa();
  const { mostrarValor } = usePrivacidade();
  const casal = membros.length >= 2;
  const hoje = new Date();
  const r = useResumoDoMes(hoje.getFullYear(), hoje.getMonth());
  const { categorias } = useCategorias();
  const { caixinhas, totalGuardado } = useCaixinhas();
  const { ultimos } = useUltimosGastos(6);

  useEffect(() => {
    navigation.setOptions({ title: casal ? "Casal" : "Minha casa", headerRight: () => <BotaoOlho tamanho={24} /> });
  }, [navigation, casal]);

  if (!casa) return null;

  const nomeDe = (id: string | null | undefined) => membros.find((m) => m.user_id === id)?.nome ?? null;
  const pessoais = r.despesas.filter((g) => g.pessoal);
  const soMinhas = pessoais.filter((g) => g.pago_por === userId).reduce((s, g) => s + g.valor, 0);
  const compartilhadas = r.totalDespesas - pessoais.reduce((s, g) => s + g.valor, 0);

  // Orçamento = soma dos limites das categorias; gasto = o que já foi nelas neste mês.
  const principais = principaisDe(categorias).filter((c) => c.limite);
  const somas = somarPorPrincipal(r.despesas, categorias);
  const orcamento = principais.reduce((s, c) => s + (c.limite ?? 0), 0);
  const gastoNoOrcamento = principais.reduce((s, c) => s + (somas.get(c.id) ?? 0), 0);
  const usoOrcamento = orcamento > 0 ? gastoNoOrcamento / orcamento : 0;

  // Acerto do mês atual, com a mesma divisão escolhida no Balanço (guardada neste celular).
  const proporcional = lerMeta(`divisao_acerto:${casa.id}`) === "proporcional";
  const entradaDe = (id: string) => r.entradas.filter((e) => e.recebido_por === id).reduce((s, e) => s + e.valor, 0);
  const temEntradasPorPessoa = membros.length === 2 && membros.every((p) => entradaDe(p.user_id) > 0);
  const acerto =
    membros.length === 2
      ? calcularAcerto(
          membros.map((p) => ({
            id: p.user_id,
            nome: p.nome,
            pagou: r.despesas.filter((g) => g.pago_por === p.user_id && !g.pessoal).reduce((s, g) => s + g.valor, 0),
            peso: proporcional && temEntradasPorPessoa ? entradaDe(p.user_id) : 1,
          })),
        )
      : null;
  const categoriaPorId = new Map(categorias.map((c) => [c.id, c]));
  const mes = MESES[hoje.getMonth()].toLowerCase();

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xl }}>
        <View style={{ alignItems: "center", paddingVertical: spacing.sm }}>
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            {membros.slice(0, 2).map((m, i) => (
              <View key={m.user_id} style={{ marginLeft: i ? -14 : 0 }}>
                <Avatar id={m.user_id} nome={m.nome} tamanho={72} borda />
              </View>
            ))}
          </View>
          {casal && (
            <View style={{ marginTop: -14, width: 30, height: 30, borderRadius: 15, backgroundColor: colors.accent, alignItems: "center", justifyContent: "center", borderWidth: 3, borderColor: colors.background }}>
              <Icone nome="coracao" tamanho={14} cor={colors.accentContrast} />
            </View>
          )}
          <Text style={[typography.title, { fontSize: 22, marginTop: spacing.sm }]}>{casal ? "Nossa vida financeira" : "Minha vida financeira"}</Text>
          <Text style={[typography.label, { textAlign: "center", marginTop: 2 }]}>
            {casal ? `${membros.map((m) => m.nome).join(" e ")} · ${casa.nome}` : casa.nome}
          </Text>
        </View>

        <View style={{ flexDirection: "row", gap: spacing.sm }}>
          {casal ? (
            <>
              <Bloco icone="casal" titulo="Compartilhadas" valor={mostrarValor(compartilhadas)} detalhe={`despesas de ${mes}`} onPress={() => navigation.navigate("Historico", {})} />
              <Bloco icone="pessoa" titulo="Só minhas" valor={mostrarValor(soMinhas)} detalhe="fora do acerto" onPress={() => navigation.navigate("Historico", {})} />
            </>
          ) : (
            <Bloco icone="carteira" titulo="Despesas" valor={mostrarValor(r.totalDespesas)} detalhe={`em ${mes}`} onPress={() => navigation.navigate("Historico", {})} />
          )}
        </View>
        <View style={{ flexDirection: "row", gap: spacing.sm }}>
          <Bloco
            icone="meta"
            titulo="Caixinhas"
            valor={caixinhas.length ? mostrarValor(totalGuardado) : "Criar"}
            detalhe={caixinhas.length ? `${caixinhas.length} ${caixinhas.length === 1 ? "ativa" : "ativas"}` : "guardar para uma meta"}
            onPress={() => navigation.navigate("Caixinhas")}
          />
          <Bloco
            icone="analises"
            titulo="Orçamento"
            valor={orcamento > 0 ? mostrarValor(orcamento) : "Definir"}
            detalhe={orcamento > 0 ? `${Math.round(usoOrcamento * 100)}% usado` : "limites por categoria"}
            fracao={orcamento > 0 ? usoOrcamento : undefined}
            onPress={() => navigation.navigate("Limites")}
          />
        </View>

        {acerto && (
          <TouchableOpacity onPress={() => navigation.navigate("Fechamento", { mes: `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, "0")}` })} activeOpacity={0.85}>
            <Cartao>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: spacing.sm }}>
                <Text style={[typography.body, { fontWeight: "700" }]}>Acerto de {mes}</Text>
                <Text style={[typography.label, { color: colors.accent }]}>{proporcional && temEntradasPorPessoa ? "pelas entradas" : "meio a meio"} ›</Text>
              </View>
              {acerto.pessoas.map((p) => (
                <View key={p.id} style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingVertical: 4 }}>
                  <Avatar id={p.id} nome={p.nome} tamanho={28} />
                  <Text style={[typography.body, { flex: 1 }]} numberOfLines={1}>{p.nome}</Text>
                  <Text style={typography.label}>pagou </Text>
                  <Text style={[typography.body, { fontWeight: "600" }]}>{mostrarValor(p.pagou)}</Text>
                </View>
              ))}
              <View style={{ marginTop: spacing.sm, padding: spacing.sm, borderRadius: 12, backgroundColor: colors.surfaceAlt }}>
                <Text style={[typography.body, { textAlign: "center", fontWeight: "600" }]}>
                  {acerto.total <= 0
                    ? "Nenhuma despesa dividida ainda este mês."
                    : acerto.transferencia
                      ? `${acerto.transferencia.de} deve ${mostrarValor(acerto.transferencia.valor)} para ${acerto.transferencia.para}`
                      : "Tudo acertado até agora"}
                </Text>
              </View>
            </Cartao>
          </TouchableOpacity>
        )}

        {!casal && (
          <TouchableOpacity onPress={() => navigation.navigate("Compartilhar")} activeOpacity={0.85}>
            <Cartao style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
              <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surfaceAlt, alignItems: "center", justifyContent: "center" }}>
                <Icone nome="parceria" tamanho={22} cor={colors.accent} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[typography.body, { fontWeight: "700" }]}>Dividir a casa com alguém</Text>
                <Text style={typography.label}>Opcional: convide quem divide as contas com você. Cada um lança do seu celular.</Text>
              </View>
              <Icone nome="direita" tamanho={20} cor={colors.textSecondary} />
            </Cartao>
          </TouchableOpacity>
        )}

        {ultimos.length > 0 && (
          <Cartao style={{ paddingVertical: spacing.xs }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: spacing.sm }}>
              <Text style={[typography.body, { fontWeight: "700" }]}>Últimos lançamentos</Text>
              <TouchableOpacity onPress={() => navigation.navigate("Historico", {})} hitSlop={8}>
                <Text style={[typography.label, { color: colors.accent }]}>Ver todos ›</Text>
              </TouchableOpacity>
            </View>
            {ultimos.map((g) => {
              const cat = g.categoria_id ? categoriaPorId.get(g.categoria_id) : undefined;
              const quem = casal ? nomeDe(g.pago_por) : null;
              return (
                <TouchableOpacity
                  key={g.id}
                  onPress={() => navigation.navigate("GastoForm", { gastoId: g.id })}
                  style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingVertical: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border }}
                >
                  <IconeCategoria categoria={cat} />
                  <View style={{ flex: 1 }}>
                    <Text style={typography.body} numberOfLines={1}>{tituloGasto(g, cat?.nome)}</Text>
                    <Text style={typography.label}>
                      {rotuloDia(g.data)}
                      {quem ? ` · ${quem}` : ""}
                      {g.pessoal ? " · pessoal" : ""}
                    </Text>
                  </View>
                  <Text style={[typography.body, { fontWeight: "600", color: colors.danger }]}>−{mostrarValor(g.valor)}</Text>
                </TouchableOpacity>
              );
            })}
          </Cartao>
        )}
      </ScrollView>
      <BarraInferior atual="Casa" />
    </View>
  );
}

/** Quadradinho de resumo (2 por linha). */
function Bloco({ icone, titulo, valor, detalhe, fracao, onPress }: { icone: NomeIcone; titulo: string; valor: string; detalhe: string; fracao?: number; onPress: () => void }) {
  const cor = fracao == null ? colors.accent : fracao > 1 ? colors.danger : fracao >= 0.8 ? colors.warning : colors.accent;
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.85} style={{ flex: 1 }}>
      <Cartao style={{ gap: 4, minHeight: 118 }}>
        <Icone nome={icone} tamanho={22} cor={colors.accent} />
        <Text style={[typography.label, { marginTop: spacing.xs }]}>{titulo}</Text>
        <Text style={[typography.body, { fontSize: 17, fontWeight: "700" }]} numberOfLines={1}>{valor}</Text>
        {fracao != null && <Barra fracao={fracao} cor={cor} />}
        <Text style={[typography.label, { fontSize: 11 }]} numberOfLines={1}>{detalhe}</Text>
      </Cartao>
    </TouchableOpacity>
  );
}
