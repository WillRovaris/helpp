import { useFocusEffect } from "@react-navigation/native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import React, { useCallback, useEffect, useState } from "react";
import { Modal, Pressable, ScrollView, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "../auth/AuthContext";
import { useCasa } from "../casa/CasaContext";
import { CartaoSobra, PorCategoria, textoComparacao } from "../components/ResumoMes";
import { StatusSincronizacao } from "../components/StatusSincronizacao";
import { useDetectados } from "../data/detectados";
import { CartaoAlertas } from "../components/Alertas";
import { Botao, Cartao, useEspacoRodape, IconeCategoria } from "../components/ui";
import { useAlertas, useCartoes, useCategorias, useContasFixas, useEntradasDoMes, useFaturasPagas, useGastosCredito, useGastosDoMes, useListaCompras, usePagamentosDoMes, useResumoDoMes, useSaldoAnterior, useSugestoes, useUltimosGastos } from "../data/hooks";
import { reagendarLembretes } from "../lembretes/lembretes";
import { migrarRendasParaEntradas } from "../data/migrarRendas";
import { useSincronizacao } from "../offline/SincronizacaoContext";
import { gravarMeta, lerMeta } from "../offline/banco";
import { competencia, contasComoDespesas, contasDoMes, textoSituacao } from "../lib/contas";
import { corSituacao } from "./ContasScreen";
import { tituloGasto } from "../data/tipos";
import { resumirCartao, somarMeses } from "../lib/fatura";
import { hojeISO, MESES, rotuloDia } from "../lib/format";
import type { RootStackParamList } from "../navigation/types";
import { colors, spacing, typography } from "../theme";
import { BotaoOlho, usePrivacidade } from "../privacidade/PrivacidadeContext";

type Props = NativeStackScreenProps<RootStackParamList, "Home">;

export function HomeScreen({ navigation }: Props) {
  const { mostrarValor } = usePrivacidade();
  const { alertas, dispensar: dispensarAlerta } = useAlertas(mostrarValor);
  const rodape = useEspacoRodape();
  const { casa, meuNome } = useCasa();
  const detectados = useDetectados(casa?.id).lista;
  const { userId } = useAuth();
  // Sugestão nova de outra pessoa da casa: bolinha no ⚙️ (fica em Configurações → Sugestões e melhorias).
  const { pendentes: sugestoesPendentes } = useSugestoes();
  const sugestoesDeOutros = sugestoesPendentes.filter((s) => s.created_by && s.created_by !== userId).length;
  const hoje = new Date();
  // Mês que a tela mostra (‹ ›): total, entradas, sobra, contas fixas e categorias seguem ele.
  const [visto, setVisto] = useState(() => new Date(hoje.getFullYear(), hoje.getMonth(), 1));
  const anoVisto = visto.getFullYear();
  const mesVisto = visto.getMonth();
  const ehMesAtual = anoVisto === hoje.getFullYear() && mesVisto === hoje.getMonth();
  const ehFuturo = visto > hoje;
  const mesVistoISO = `${anoVisto}-${String(mesVisto + 1).padStart(2, "0")}`;
  const mudarMes = (delta: number) => setVisto(new Date(anoVisto, mesVisto + delta, 1));
  const { gastos, recarregar } = useGastosDoMes(anoVisto, mesVisto);
  // O aviso "Outubro fechou!" é sempre do mês que acabou de verdade, não do mês escolhido.
  const mesAnterior = new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1);
  const antesDoVisto = new Date(anoVisto, mesVisto - 1, 1);
  const [escolhendoLancamento, setEscolhendoLancamento] = useState(false);
  const resumoAnterior = useResumoDoMes(mesAnterior.getFullYear(), mesAnterior.getMonth());
  const chaveFechamento = `fechamento_visto:${casa?.id}:${mesAnterior.getFullYear()}-${mesAnterior.getMonth()}`;
  const [fechamentoVisto, setFechamentoVisto] = useState(() => !!lerMeta(chaveFechamento));
  function esconderFechamento() {
    gravarMeta(chaveFechamento, "1");
    setFechamentoVisto(true);
  }
  const { gastos: gastosAnteriores } = useGastosDoMes(antesDoVisto.getFullYear(), antesDoVisto.getMonth());
  const saldoMesAnterior = useSaldoAnterior(anoVisto, mesVisto);
  const { total: entradasMes } = useEntradasDoMes(anoVisto, mesVisto);
  const { ultimaSync } = useSincronizacao();
  // Renda cadastrada antes vira "Salário" que repete todo mês (uma vez, depois de sincronizar).
  useEffect(() => {
    if (casa && ultimaSync) migrarRendasParaEntradas(casa);
  }, [casa, ultimaSync]);
  const { categorias } = useCategorias();
  const { itens: listaCompras } = useListaCompras();
  const itensParaComprar = listaCompras.filter((i) => !i.comprado).length;
  const { ultimos, recarregar: recarregarUltimos } = useUltimosGastos(5);
  const { cartoes } = useCartoes();
  const { faturaPaga, recarregar: recarregarFaturasPagas } = useFaturasPagas();
  const comp = competencia(anoVisto, mesVisto);
  const { contas, recarregar: recarregarContas } = useContasFixas();
  const { pagamentos, recarregar: recarregarPag } = usePagamentosDoMes(comp);
  const { gastosCredito, recarregar: recarregarCredito } = useGastosCredito(somarMeses(hojeISO(), -3));

  useFocusEffect(
    useCallback(() => {
      recarregar();
      recarregarCredito();
      recarregarContas();
      recarregarPag();
      recarregarUltimos();
      recarregarFaturasPagas();
      if (casa) reagendarLembretes(casa.id);
    }, [recarregar, recarregarCredito, recarregarContas, recarregarPag, recarregarUltimos, recarregarFaturasPagas, casa]),
  );

  if (!casa) return null;

  // Mês atual: os dois meses só até o dia de hoje, para a comparação ser justa. Mês passado: o mês inteiro.
  // Mês futuro: sem comparação (ainda é previsão).
  const ateODia = (lista: typeof gastos) => (ehMesAtual ? lista.filter((g) => Number(g.data.slice(8, 10)) <= hoje.getDate()) : lista).reduce((s, g) => s + g.valor, 0);
  const comparacao = ehFuturo
    ? null
    : textoComparacao(ateODia(gastos), ateODia(gastosAnteriores), ehMesAtual ? undefined : MESES[antesDoVisto.getMonth()].toLowerCase());
  const categoriaPorId = new Map(categorias.map((c) => [c.id, c]));
  const contasMes = contasDoMes(contas, pagamentos, comp, hojeISO());
  const temFaturaAVencer = cartoes.some((c) => {
    const r = resumirCartao(gastosCredito.filter((g) => g.cartao_id === c.id), c, hojeISO(), (v) => faturaPaga(c.id, v));
    return !!r.fechada && !r.fechada.paga;
  });
  // Total do mês = despesas lançadas + contas fixas do mês ainda não pagas (um custo só).
  const despesasMes = [...gastos, ...contasComoDespesas(contasMes, comp)];
  const total = despesasMes.reduce((s, g) => s + g.valor, 0);
  const contasAbertas = contasMes.filter((c) => !c.pagamento);
  const pendentesUrgentes = contasAbertas.filter((c) => c.situacao === "atrasada" || c.situacao === "vence-logo");

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={["top", "left", "right"]}>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: rodape }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
          <View style={{ flex: 1 }}>
            <Text style={typography.subtitle}>Olá, {meuNome}</Text>
            <Text style={typography.title}>{casa.nome}</Text>
          </View>
          <BotaoOlho />
          <TouchableOpacity onPress={() => navigation.navigate("Configuracoes")} style={{ padding: spacing.sm }} accessibilityLabel="Configurações">
            <Text style={{ fontSize: 24 }}>⚙️</Text>
            {sugestoesDeOutros > 0 && (
              <View style={{ position: "absolute", top: 2, right: 0, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: colors.danger, alignItems: "center", justifyContent: "center", paddingHorizontal: 4 }}>
                <Text style={{ color: "#fff", fontSize: 11, fontWeight: "700" }}>{sugestoesDeOutros}</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>

        <StatusSincronizacao />

        {/* Movimentações lidas das notificações do banco, esperando conferência. */}
        {detectados.length > 0 && (
          <TouchableOpacity onPress={() => navigation.navigate("Detectados")} activeOpacity={0.8}>
            <Cartao style={{ flexDirection: "row", alignItems: "center", gap: spacing.md, borderColor: colors.accent }}>
              <Text style={{ fontSize: 26 }}>📥</Text>
              <View style={{ flex: 1 }}>
                <Text style={[typography.body, { fontWeight: "700" }]}>
                  {detectados.length === 1 ? "1 movimentação detectada" : `${detectados.length} movimentações detectadas`}
                </Text>
                <Text style={typography.label}>Das notificações do banco · conferir ›</Text>
              </View>
            </Cartao>
          </TouchableOpacity>
        )}

        {/* Primeiros dias do mês: aviso do fechamento do mês que acabou (✕ esconde). */}
        {hoje.getDate() <= 7 && !fechamentoVisto && (
          <TouchableOpacity onPress={() => navigation.navigate("Fechamento", {})} activeOpacity={0.8}>
            <Cartao style={{ flexDirection: "row", alignItems: "center", gap: spacing.md, borderColor: colors.accent }}>
              <Text style={{ fontSize: 26 }}>📅</Text>
              <View style={{ flex: 1 }}>
                <Text style={[typography.body, { fontWeight: "700" }]}>{MESES[mesAnterior.getMonth()]} fechou!</Text>
                <Text style={typography.label}>
                  {resumoAnterior.totalEntradas > 0 || resumoAnterior.saldoAnterior !== 0
                    ? `${resumoAnterior.sobra >= 0 ? "Sobrou" : "Faltou"} ${mostrarValor(Math.abs(resumoAnterior.sobra))} · ver o balanço ›`
                    : `Despesas ${mostrarValor(resumoAnterior.totalDespesas)} · ver o balanço ›`}
                </Text>
              </View>
              <TouchableOpacity onPress={esconderFechamento} hitSlop={10} accessibilityLabel="Esconder aviso">
                <Text style={{ fontSize: 18, color: colors.textSecondary }}>✕</Text>
              </TouchableOpacity>
            </Cartao>
          </TouchableOpacity>
        )}

        <Cartao>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: spacing.xs }}>
            <TouchableOpacity onPress={() => mudarMes(-1)} hitSlop={10} accessibilityLabel="Mês anterior" style={{ paddingHorizontal: spacing.sm }}>
              <Text style={{ fontSize: 24, color: colors.accent }}>‹</Text>
            </TouchableOpacity>
            <View style={{ alignItems: "center" }}>
              <Text style={[typography.body, { fontWeight: "700" }]}>
                {MESES[mesVisto]} {anoVisto !== hoje.getFullYear() ? anoVisto : ""}
                {ehFuturo ? " (previsão)" : ""}
              </Text>
              {!ehMesAtual && (
                <TouchableOpacity onPress={() => setVisto(new Date(hoje.getFullYear(), hoje.getMonth(), 1))} hitSlop={8}>
                  <Text style={[typography.label, { color: colors.accent }]}>voltar para o mês atual</Text>
                </TouchableOpacity>
              )}
            </View>
            <TouchableOpacity onPress={() => mudarMes(1)} hitSlop={10} accessibilityLabel="Próximo mês" style={{ paddingHorizontal: spacing.sm }}>
              <Text style={{ fontSize: 24, color: colors.accent }}>›</Text>
            </TouchableOpacity>
          </View>
          <TouchableOpacity onPress={() => navigation.navigate("Historico", { mes: mesVistoISO })} activeOpacity={0.8}>
            <Text style={typography.label}>DESPESAS DE {MESES[mesVisto].toUpperCase()}</Text>
            <Text style={{ fontSize: 34, fontWeight: "700", color: colors.textPrimary, marginTop: spacing.xs }}>{mostrarValor(total)}</Text>
            {comparacao && <Text style={[typography.label, { color: comparacao.cor }]}>{comparacao.texto}</Text>}
            <Text style={[typography.label, { color: colors.accent, marginTop: spacing.xs }]}>Ver histórico ›</Text>
          </TouchableOpacity>
          <View style={{ marginTop: spacing.md }}>
            <CartaoSobra
              total={total}
              entradas={entradasMes}
              saldoAnterior={saldoMesAnterior.saldo}
              nomeMesAnterior={MESES[antesDoVisto.getMonth()]}
              onPress={() => navigation.navigate("Entradas", { mes: mesVistoISO })}
            />
          </View>
        </Cartao>

        <Botao titulo="+ Lançamento" onPress={() => setEscolhendoLancamento(true)} style={{ minHeight: 58 }} />
        <Botao
          titulo={`🛒 Lista de compras${itensParaComprar ? ` (${itensParaComprar})` : ""}`}
          onPress={() => navigation.navigate("ListaCompras")}
          style={{ minHeight: 58 }}
        />
        <Botao
          titulo={`📊 Relatórios${temFaturaAVencer ? "  ⏰" : ""}`}
          variante="secundario"
          onPress={() => navigation.navigate("Relatorios")}
          style={{ minHeight: 58 }}
        />

        <CartaoAlertas
          alertas={alertas}
          max={2}
          onDispensar={dispensarAlerta}
          onVerTodos={() => navigation.navigate("Alertas")}
          onAbrir={(a) => (a.categoriaId ? navigation.navigate("Historico", { categoriaId: a.categoriaId }) : a.gastoId ? navigation.navigate("GastoForm", { gastoId: a.gastoId }) : undefined)}
        />

        {/* "+ Lançamento": escolhe entre despesa e receita. */}
        <Modal visible={escolhendoLancamento} transparent animationType="fade" onRequestClose={() => setEscolhendoLancamento(false)}>
          <Pressable onPress={() => setEscolhendoLancamento(false)} style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" }}>
            <Pressable style={{ backgroundColor: colors.background, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: spacing.lg, paddingBottom: rodape, gap: spacing.md }}>
              <Text style={[typography.label, { textAlign: "center" }]}>O QUE VOCÊ QUER LANÇAR?</Text>
              <OpcaoLancamento
                emoji="💸"
                titulo="Lançar despesa"
                detalhe="Compra, conta, Pix, cartão, nota fiscal"
                cor={colors.danger}
                onPress={() => {
                  setEscolhendoLancamento(false);
                  navigation.navigate("GastoForm", {});
                }}
              />
              <OpcaoLancamento
                emoji="💰"
                titulo="Lançar receita"
                detalhe="Salário, atividade extra, comissão, bônus"
                cor={colors.accent}
                onPress={() => {
                  setEscolhendoLancamento(false);
                  navigation.navigate("ReceitaForm", {});
                }}
              />
            </Pressable>
          </Pressable>
        </Modal>

        {contasMes.length > 0 && (
          <TouchableOpacity onPress={() => navigation.navigate("Contas", { mes: mesVistoISO })} activeOpacity={0.8}>
            <Cartao>
              <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                <Text style={typography.label}>CONTAS FIXAS</Text>
                <Text style={[typography.label, { color: colors.accent }]}>
                  {contasMes.length - contasAbertas.length} de {contasMes.length} pagas ›
                </Text>
              </View>
              {pendentesUrgentes.length === 0 ? (
                <Text style={[typography.body, { marginTop: spacing.xs, color: contasAbertas.length ? colors.textPrimary : colors.accent }]}>
                  {contasAbertas.length ? `Próxima: ${contasAbertas[0].conta.nome} · ${textoSituacao(contasAbertas[0]).toLowerCase()}` : "✅ Todas pagas este mês"}
                </Text>
              ) : (
                pendentesUrgentes.slice(0, 3).map((c) => (
                  <Text key={c.conta.id} style={[typography.body, { marginTop: spacing.xs, color: corSituacao(c) }]}>
                    {c.situacao === "atrasada" ? "⚠️" : "⏰"} {c.conta.nome}{c.conta.valor ? ` (${mostrarValor(c.conta.valor)})` : ""} · {textoSituacao(c).toLowerCase()}
                  </Text>
                ))
              )}
            </Cartao>
          </TouchableOpacity>
        )}



        <PorCategoria
          gastos={despesasMes}
          categorias={categorias}
          onPressCategoria={(id) => navigation.navigate("Historico", id ? { categoriaId: id, mes: mesVistoISO } : { mes: mesVistoISO })}
          onDefinirLimites={() => navigation.navigate("Limites")}
        />

        {ultimos.length > 0 && (
          <Cartao style={{ paddingVertical: spacing.xs }}>
            <Text style={[typography.label, { paddingVertical: spacing.sm }]}>ÚLTIMOS LANÇAMENTOS</Text>
            {ultimos.map((g, i) => {
              const cat = g.categoria_id ? categoriaPorId.get(g.categoria_id) : undefined;
              return (
                <TouchableOpacity
                  key={g.id}
                  onPress={() => navigation.navigate("GastoForm", { gastoId: g.id })}
                  style={{ flexDirection: "row", alignItems: "center", paddingVertical: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border }}
                >
                  <IconeCategoria categoria={cat} style={{ marginRight: spacing.sm }} />
                  <View style={{ flex: 1 }}>
                    <Text style={typography.body} numberOfLines={1}>{tituloGasto(g, cat?.nome)}</Text>
                    <Text style={typography.label}>{rotuloDia(g.data)}</Text>
                  </View>
                  <Text style={[typography.body, { fontWeight: "600" }]}>{mostrarValor(g.valor)}</Text>
                </TouchableOpacity>
              );
            })}
          </Cartao>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

/** Opção grande do "+ Lançamento" (despesa ou receita). */
function OpcaoLancamento({ emoji, titulo, detalhe, cor, onPress }: { emoji: string; titulo: string; detalhe: string; cor: string; onPress: () => void }) {
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.8}
      style={{ flexDirection: "row", alignItems: "center", gap: spacing.md, padding: spacing.md, borderRadius: 14, borderWidth: 1, borderColor: cor, backgroundColor: colors.surface }}
    >
      <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: cor, alignItems: "center", justifyContent: "center" }}>
        <Text style={{ fontSize: 24 }}>{emoji}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[typography.body, { fontWeight: "700", fontSize: 17 }]}>{titulo}</Text>
        <Text style={typography.label}>{detalhe}</Text>
      </View>
      <Text style={{ color: colors.textSecondary, fontSize: 20 }}>›</Text>
    </TouchableOpacity>
  );
}
