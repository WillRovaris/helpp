import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import React, { useEffect, useState } from "react";
import { ScrollView, TouchableOpacity, View } from "react-native";
import { useAuth } from "../auth/AuthContext";
import { useCasa } from "../casa/CasaContext";
import { Avatar } from "../components/Avatar";
import { BarraInferior } from "../components/BarraInferior";
import { Icone, type NomeIcone } from "../components/Icone";
import { Barra } from "../components/ResumoMes";
import { Text } from "../components/Texto";
import { Cartao, Chip, IconeCategoria } from "../components/ui";
import { tituloGasto } from "../data/tipos";
import { useCaixinhas, useCategorias, useResumoDoMes, useUltimosGastos } from "../data/hooks";
import { calcularAcerto } from "../lib/acerto";
import { planoCaixinha } from "../lib/caixinhas";
import { principaisDe, somarPorPrincipal } from "../lib/categorias";
import { hojeISO, MESES, rotuloDia } from "../lib/format";
import type { RootStackParamList } from "../navigation/types";
import { gravarMeta, lerMeta } from "../offline/banco";
import { BotaoOlho, usePrivacidade } from "../privacidade/PrivacidadeContext";
import { colors, spacing, typography } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "Casa">;

/**
 * Aba "Casal" (remodelação 20/12, etapa 5): a vida financeira da casa num lugar só — mês com ‹ ›,
 * quem colocou o quê (entradas e o que cada um pagou), acerto com a divisão escolhida ali mesmo,
 * compartilhadas × só minhas, orçamento, caixinhas com o progresso e os últimos lançamentos.
 * Quem mora sozinho vê "Minha casa" e o convite (compartilhar é opcional).
 */
export function CasaScreen({ navigation }: Props) {
  const { userId } = useAuth();
  const { casa, membros } = useCasa();
  const { mostrarValor } = usePrivacidade();
  const casal = membros.length >= 2;
  const hoje = new Date();
  const [visto, setVisto] = useState(() => new Date(hoje.getFullYear(), hoje.getMonth(), 1));
  const ano = visto.getFullYear();
  const mesN = visto.getMonth();
  const mesISO = `${ano}-${String(mesN + 1).padStart(2, "0")}`;
  const ehMesAtual = ano === hoje.getFullYear() && mesN === hoje.getMonth();
  const r = useResumoDoMes(ano, mesN);
  const { categorias } = useCategorias();
  const { caixinhas, totalGuardado } = useCaixinhas();
  const { ultimos } = useUltimosGastos(6);

  // Divisão do acerto: a mesma guardada pelo Balanço (neste celular).
  const chaveDivisao = `divisao_acerto:${casa?.id}`;
  const [divisao, setDivisao] = useState<"metade" | "proporcional">(() => (lerMeta(chaveDivisao) === "proporcional" ? "proporcional" : "metade"));
  function escolherDivisao(d: "metade" | "proporcional") {
    gravarMeta(chaveDivisao, d);
    setDivisao(d);
  }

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

  // Quem colocou o quê: entradas de cada um e o que cada um pagou das despesas da casa.
  const entradaDe = (id: string) => r.entradas.filter((e) => e.recebido_por === id).reduce((s, e) => s + e.valor, 0);
  const temEntradasPorPessoa = membros.length === 2 && membros.every((p) => entradaDe(p.user_id) > 0);
  const proporcional = divisao === "proporcional" && temEntradasPorPessoa;
  const acerto =
    membros.length === 2
      ? calcularAcerto(
          membros.map((p) => ({
            id: p.user_id,
            nome: p.nome,
            pagou: r.despesas.filter((g) => g.pago_por === p.user_id && !g.pessoal).reduce((s, g) => s + g.valor, 0),
            peso: proporcional ? entradaDe(p.user_id) : 1,
          })),
        )
      : null;
  // Cores das duas pessoas na barra (verde do app e azul de informação).
  const corPessoa = [colors.accent, colors.info];

  const categoriaPorId = new Map(categorias.map((c) => [c.id, c]));
  const mes = MESES[mesN].toLowerCase();
  const hojeTxt = hojeISO();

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

        {/* Mês (‹ ›): blocos e acerto seguem o mês escolhido */}
        <View style={{ alignItems: "center" }}>
          <View style={{ flexDirection: "row", alignItems: "center", backgroundColor: colors.surfaceAlt, borderRadius: 999, borderWidth: 1, borderColor: colors.border }}>
            <TouchableOpacity onPress={() => setVisto(new Date(ano, mesN - 1, 1))} hitSlop={8} accessibilityLabel="Mês anterior" style={{ padding: 8 }}>
              <Icone nome="esquerda" tamanho={18} cor={colors.textSecondary} />
            </TouchableOpacity>
            <Text style={[typography.body, { fontWeight: "600", minWidth: 120, textAlign: "center" }]}>
              {MESES[mesN]} {ano}
            </Text>
            <TouchableOpacity onPress={() => setVisto(new Date(ano, mesN + 1, 1))} hitSlop={8} accessibilityLabel="Próximo mês" style={{ padding: 8 }}>
              <Icone nome="direita" tamanho={18} cor={colors.textSecondary} />
            </TouchableOpacity>
          </View>
          {!ehMesAtual && (
            <TouchableOpacity onPress={() => setVisto(new Date(hoje.getFullYear(), hoje.getMonth(), 1))} hitSlop={8} style={{ marginTop: 6 }}>
              <Text style={[typography.label, { color: colors.accent }]}>voltar para o mês atual</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Quem colocou o quê + acerto (casal) */}
        {acerto && (
          <Cartao style={{ gap: spacing.sm }}>
            <Text style={[typography.body, { fontWeight: "700", fontSize: 16 }]}>Quem colocou o quê em {mes}</Text>

            {/* Barra dividida: quanto cada um pagou das despesas da casa */}
            {acerto.total > 0 && (
              <View style={{ flexDirection: "row", height: 12, borderRadius: 6, overflow: "hidden", gap: 2, backgroundColor: colors.surfaceAlt }}>
                {acerto.pessoas.map((p, i) =>
                  p.pagou > 0 ? <View key={p.id} style={{ flex: p.pagou, backgroundColor: corPessoa[i] }} /> : null,
                )}
              </View>
            )}

            {acerto.pessoas.map((p, i) => (
              <View key={p.id} style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingVertical: 4 }}>
                <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: corPessoa[i] }} />
                <Avatar id={p.id} nome={p.nome} tamanho={30} />
                <View style={{ flex: 1 }}>
                  <Text style={[typography.body, { fontWeight: "600" }]} numberOfLines={1}>
                    {p.nome}
                  </Text>
                  <Text style={typography.label} numberOfLines={1}>
                    recebeu {mostrarValor(entradaDe(p.id))} · parte de {Math.round(p.percentual * 100)}%
                  </Text>
                </View>
                <View style={{ alignItems: "flex-end" }}>
                  <Text style={typography.label}>pagou</Text>
                  <Text style={[typography.body, { fontWeight: "700" }]}>{mostrarValor(p.pagou)}</Text>
                </View>
              </View>
            ))}

            <Text style={[typography.label, { marginTop: spacing.xs }]}>Como dividir</Text>
            <View style={{ flexDirection: "row", gap: spacing.sm }}>
              <Chip rotulo="Meio a meio" ativo={!proporcional} onPress={() => escolherDivisao("metade")} />
              <Chip rotulo="Pelas entradas" ativo={proporcional} onPress={() => escolherDivisao("proporcional")} />
            </View>
            {divisao === "proporcional" && !temEntradasPorPessoa && (
              <Text style={typography.label}>Para dividir pelas entradas, cada um precisa ter uma entrada lançada neste mês (com "quem recebeu").</Text>
            )}

            <View style={{ padding: spacing.sm, borderRadius: 12, backgroundColor: colors.surfaceAlt, flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
              <Icone nome={acerto.transferencia ? "parceria" : "okCirculo"} tamanho={20} cor={colors.accent} />
              <Text style={[typography.body, { flex: 1, fontWeight: "600" }]}>
                {acerto.total <= 0
                  ? "Nenhuma despesa dividida neste mês."
                  : acerto.transferencia
                    ? `${acerto.transferencia.de} deve ${mostrarValor(acerto.transferencia.valor)} para ${acerto.transferencia.para}`
                    : "Tudo acertado"}
              </Text>
            </View>
            <TouchableOpacity onPress={() => navigation.navigate("Fechamento", { mes: mesISO })} style={{ alignSelf: "center" }} hitSlop={8}>
              <Text style={[typography.label, { color: colors.accent, fontWeight: "700" }]}>Ver o balanço de {mes} ›</Text>
            </TouchableOpacity>
          </Cartao>
        )}

        <View style={{ flexDirection: "row", gap: spacing.sm }}>
          {casal ? (
            <>
              <Bloco
                icone="casal"
                titulo="Compartilhadas"
                valor={mostrarValor(compartilhadas)}
                detalhe={`despesas de ${mes}`}
                onPress={() => navigation.navigate("Historico", { mes: mesISO, escopo: "compartilhadas" })}
              />
              <Bloco icone="pessoa" titulo="Só minhas" valor={mostrarValor(soMinhas)} detalhe="fora do acerto" onPress={() => navigation.navigate("Historico", { mes: mesISO, escopo: "minhas" })} />
            </>
          ) : (
            <>
              <Bloco icone="entrada" titulo="Entradas" valor={mostrarValor(r.totalEntradas)} detalhe={`em ${mes}`} onPress={() => navigation.navigate("Entradas", { mes: mesISO })} />
              <Bloco icone="saida" titulo="Despesas" valor={mostrarValor(r.totalDespesas)} detalhe={`em ${mes}`} onPress={() => navigation.navigate("Historico", { mes: mesISO })} />
            </>
          )}
        </View>
        <View style={{ flexDirection: "row", gap: spacing.sm }}>
          <Bloco
            icone="cofrinho"
            titulo="Caixinhas"
            valor={caixinhas.length ? mostrarValor(totalGuardado) : "Criar"}
            detalhe={caixinhas.length ? "guardado no total" : "guardar para uma meta"}
            onPress={() => navigation.navigate("Caixinhas")}
          />
          <Bloco
            icone="meta"
            titulo="Orçamento"
            valor={orcamento > 0 ? mostrarValor(orcamento) : "Definir"}
            detalhe={orcamento > 0 ? `${Math.round(usoOrcamento * 100)}% usado` : "limites por categoria"}
            fracao={orcamento > 0 ? usoOrcamento : undefined}
            onPress={() => navigation.navigate("Limites")}
          />
        </View>

        {/* Caixinhas com meta: quanto já foi guardado */}
        {caixinhas.length > 0 && (
          <Cartao style={{ gap: spacing.sm }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <Text style={[typography.body, { fontWeight: "700" }]}>{casal ? "Nossas metas" : "Minhas metas"}</Text>
              <TouchableOpacity onPress={() => navigation.navigate("Caixinhas")} hitSlop={8}>
                <Text style={[typography.label, { color: colors.accent }]}>Ver todas ›</Text>
              </TouchableOpacity>
            </View>
            {caixinhas.slice(0, 3).map((c) => {
              const plano = planoCaixinha(c.saldo, c.meta, c.data_alvo, hojeTxt);
              return (
                <TouchableOpacity key={c.id} onPress={() => navigation.navigate("Caixinha", { caixinhaId: c.id })} style={{ gap: 6, paddingVertical: 4 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
                    <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: c.cor, alignItems: "center", justifyContent: "center" }}>
                      <Text style={{ fontSize: 16 }}>{c.emoji}</Text>
                    </View>
                    <Text style={[typography.body, { flex: 1, fontWeight: "600" }]} numberOfLines={1}>
                      {c.nome}
                    </Text>
                    <Text style={[typography.body, { fontWeight: "700" }]}>{mostrarValor(c.saldo)}</Text>
                  </View>
                  {plano.progresso != null && (
                    <>
                      <Barra fracao={plano.progresso} cor={colors.accent} />
                      <Text style={typography.label}>
                        {Math.round(plano.progresso * 100)}% de {mostrarValor(c.meta ?? 0)}
                        {plano.porMes ? ` · guarde ${mostrarValor(plano.porMes)}/mês` : ""}
                      </Text>
                    </>
                  )}
                </TouchableOpacity>
              );
            })}
          </Cartao>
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
                    <Text style={[typography.body, { fontWeight: "600" }]} numberOfLines={1}>
                      {tituloGasto(g, cat?.nome)}
                    </Text>
                    <Text style={typography.label}>
                      {rotuloDia(g.data)}
                      {quem ? ` · ${quem}` : ""}
                      {g.pessoal ? " · só minha" : ""}
                    </Text>
                  </View>
                  <Text style={[typography.body, { fontWeight: "700" }]}>− {mostrarValor(g.valor)}</Text>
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
        <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.surfaceAlt, alignItems: "center", justifyContent: "center" }}>
          <Icone nome={icone} tamanho={18} cor={colors.accent} />
        </View>
        <Text style={[typography.label, { marginTop: spacing.xs }]}>{titulo}</Text>
        <Text style={[typography.body, { fontSize: 17, fontWeight: "700" }]} numberOfLines={1}>
          {valor}
        </Text>
        {fracao != null && <Barra fracao={fracao} cor={cor} />}
        <Text style={[typography.label, { fontSize: 11 }]} numberOfLines={1}>
          {detalhe}
        </Text>
      </Cartao>
    </TouchableOpacity>
  );
}
