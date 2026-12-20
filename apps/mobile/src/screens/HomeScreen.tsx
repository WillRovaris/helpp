import { useFocusEffect } from "@react-navigation/native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import React, { useCallback, useEffect, useState } from "react";
import { ScrollView, TouchableOpacity, View } from "react-native";
import { Text } from "../components/Texto";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "../auth/AuthContext";
import { useCasa } from "../casa/CasaContext";
import { Avatar } from "../components/Avatar";
import { BarraInferior } from "../components/BarraInferior";
import { Icone, type NomeIcone } from "../components/Icone";
import { LogoHelpp } from "../components/Logo";
import { Barra, PorCategoria, textoComparacao } from "../components/ResumoMes";
import { StatusSincronizacao } from "../components/StatusSincronizacao";
import { useDetectados } from "../data/detectados";
import { Cartao, IconeCategoria } from "../components/ui";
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
  const { alertas } = useAlertas(mostrarValor);
  const { casa, meuNome, membros } = useCasa();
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

  const hora = hoje.getHours();
  const saudacao = hora < 12 ? "Bom dia" : hora < 18 ? "Boa tarde" : "Boa noite";
  const eu = membros.find((m) => m.user_id === userId);
  const casal = membros.length >= 2;
  const nomeDe = (id: string | null) => membros.find((m) => m.user_id === id)?.nome ?? null;
  // Disponível = entradas do mês + sobra do mês anterior; quanto dele já foi.
  const disponivel = entradasMes + saldoMesAnterior.saldo;
  const temEntradas = entradasMes > 0 || saldoMesAnterior.saldo !== 0;
  const sobra = disponivel - total;
  const usoDisponivel = disponivel > 0 ? total / disponivel : 1;
  const corUso = usoDisponivel >= 1 ? colors.danger : usoDisponivel >= 0.8 ? colors.warning : colors.accent;
  const avisos = alertas.length + detectados.length;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
    <SafeAreaView style={{ flex: 1 }} edges={["top", "left", "right"]}>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xl }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.xs }}>
          <View style={{ flex: 1 }}>
            <LogoHelpp tamanho={26} />
          </View>
          {/* Sino: alertas espertos + movimentações detectadas nas notificações do banco. */}
          <TouchableOpacity onPress={() => navigation.navigate("Alertas")} style={{ padding: spacing.sm }} accessibilityLabel="Notificações">
            <Icone nome="sino" tamanho={24} cor={colors.textPrimary} />
            {avisos > 0 && <Bolinha numero={avisos} />}
          </TouchableOpacity>
          {/* Avatar: perfil e configurações (bolinha = sugestão nova de outra pessoa). */}
          <TouchableOpacity onPress={() => navigation.navigate("Configuracoes")} style={{ padding: 4 }} accessibilityLabel="Configurações e perfil">
            <Avatar id={userId ?? "eu"} nome={eu?.nome ?? meuNome ?? "?"} tamanho={36} />
            {sugestoesDeOutros > 0 && <Bolinha numero={sugestoesDeOutros} />}
          </TouchableOpacity>
        </View>

        <View>
          <Text style={[typography.title, { fontSize: 24 }]}>
            {saudacao}, {meuNome}!
          </Text>
          <Text style={typography.subtitle}>{casal ? "Nossa vida financeira" : casa.nome}</Text>
        </View>

        <StatusSincronizacao />

        {/* Primeiros dias do mês: aviso do fechamento do mês que acabou (✕ esconde). */}
        {hoje.getDate() <= 7 && !fechamentoVisto && (
          <TouchableOpacity onPress={() => navigation.navigate("Fechamento", {})} activeOpacity={0.8}>
            <Cartao style={{ flexDirection: "row", alignItems: "center", gap: spacing.md, borderColor: colors.accent }}>
              <Icone nome="calendarioDias" tamanho={24} cor={colors.accent} />
              <View style={{ flex: 1 }}>
                <Text style={[typography.body, { fontWeight: "700" }]}>{MESES[mesAnterior.getMonth()]} fechou!</Text>
                <Text style={typography.label}>
                  {resumoAnterior.totalEntradas > 0 || resumoAnterior.saldoAnterior !== 0
                    ? `${resumoAnterior.sobra >= 0 ? "Sobrou" : "Faltou"} ${mostrarValor(Math.abs(resumoAnterior.sobra))} · ver o balanço ›`
                    : `Despesas ${mostrarValor(resumoAnterior.totalDespesas)} · ver o balanço ›`}
                </Text>
              </View>
              <TouchableOpacity onPress={esconderFechamento} hitSlop={10} accessibilityLabel="Esconder aviso">
                <Icone nome="fechar" tamanho={20} cor={colors.textSecondary} />
              </TouchableOpacity>
            </Cartao>
          </TouchableOpacity>
        )}

        {/* Cartão principal do mês (‹ › troca o mês; tocar no valor abre os movimentos). */}
        <Cartao style={{ padding: spacing.lg }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <View style={{ flexDirection: "row", alignItems: "center", backgroundColor: colors.surfaceAlt, borderRadius: 999, borderWidth: 1, borderColor: colors.border }}>
              <TouchableOpacity onPress={() => mudarMes(-1)} hitSlop={8} accessibilityLabel="Mês anterior" style={{ padding: 6 }}>
                <Icone nome="esquerda" tamanho={18} cor={colors.textSecondary} />
              </TouchableOpacity>
              <Text style={[typography.body, { fontWeight: "600", fontSize: 14, minWidth: 86, textAlign: "center" }]}>
                {MESES[mesVisto]}
                {anoVisto !== hoje.getFullYear() ? ` ${anoVisto}` : ""}
              </Text>
              <TouchableOpacity onPress={() => mudarMes(1)} hitSlop={8} accessibilityLabel="Próximo mês" style={{ padding: 6 }}>
                <Icone nome="direita" tamanho={18} cor={colors.textSecondary} />
              </TouchableOpacity>
            </View>
            <BotaoOlho tamanho={24} />
          </View>
          {!ehMesAtual && (
            <TouchableOpacity onPress={() => setVisto(new Date(hoje.getFullYear(), hoje.getMonth(), 1))} hitSlop={8} style={{ marginTop: 6 }}>
              <Text style={[typography.label, { color: colors.accent }]}>{ehFuturo ? "Previsão · " : ""}voltar para o mês atual</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity onPress={() => navigation.navigate("Historico", { mes: mesVistoISO })} activeOpacity={0.8} style={{ marginTop: spacing.md }}>
            <Text style={typography.label}>Despesas do mês</Text>
            <Text style={{ fontSize: 34, fontWeight: "700", color: colors.textPrimary, marginTop: 2, letterSpacing: -0.5 }}>{mostrarValor(total)}</Text>
            {comparacao && <Text style={[typography.label, { color: comparacao.cor, fontWeight: "600" }]}>{comparacao.texto}</Text>}
          </TouchableOpacity>

          {temEntradas ? (
            <TouchableOpacity onPress={() => navigation.navigate("Entradas", { mes: mesVistoISO })} activeOpacity={0.8} style={{ marginTop: spacing.md }}>
              <Barra fracao={usoDisponivel} cor={corUso} />
              <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: spacing.md }}>
                <View>
                  <Text style={typography.label}>Entradas</Text>
                  <Text style={[typography.body, { fontWeight: "700", fontSize: 16 }]}>{mostrarValor(entradasMes)}</Text>
                  {saldoMesAnterior.saldo !== 0 && (
                    <Text style={[typography.label, { fontSize: 11 }]}>
                      {saldoMesAnterior.saldo < 0 ? "−" : "+"} sobra de {MESES[antesDoVisto.getMonth()].toLowerCase()} {mostrarValor(Math.abs(saldoMesAnterior.saldo))}
                    </Text>
                  )}
                </View>
                <View style={{ alignItems: "flex-end" }}>
                  <Text style={typography.label}>{sobra < 0 ? "Passou" : "Disponível"}</Text>
                  <Text style={[typography.body, { fontWeight: "700", fontSize: 16, color: sobra < 0 ? colors.danger : colors.accent }]}>{mostrarValor(Math.abs(sobra))}</Text>
                  <Text style={[typography.label, { fontSize: 11 }]}>{Math.round(usoDisponivel * 100)}% usado</Text>
                </View>
              </View>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity onPress={() => navigation.navigate("Entradas", { mes: mesVistoISO })} style={{ marginTop: spacing.md }}>
              <Text style={[typography.label, { color: colors.accent }]}>+ Lançar as entradas do mês para ver quanto sobra (opcional)</Text>
            </TouchableOpacity>
          )}
        </Cartao>

        {/* Atalhos rápidos */}
        <View style={{ flexDirection: "row", gap: spacing.sm }}>
          <Atalho icone="adicionar" rotulo="Lançar" onPress={() => navigation.navigate("GastoForm", {})} destaque />
          <Atalho icone="compras" rotulo="Compras" numero={itensParaComprar} onPress={() => navigation.navigate("ListaCompras")} />
          <Atalho icone="recibo" rotulo="Contas" alerta={pendentesUrgentes.length > 0} onPress={() => navigation.navigate("Contas", { mes: mesVistoISO })} />
          <Atalho icone="relatorios" rotulo="Relatórios" alerta={temFaturaAVencer} onPress={() => navigation.navigate("Relatorios")} />
        </View>

        {contasMes.length > 0 && (
          <TouchableOpacity onPress={() => navigation.navigate("Contas", { mes: mesVistoISO })} activeOpacity={0.8}>
            <Cartao>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                <Text style={[typography.body, { fontWeight: "700" }]}>Contas fixas</Text>
                <Text style={[typography.label, { color: colors.accent }]}>
                  {contasMes.length - contasAbertas.length} de {contasMes.length} pagas ›
                </Text>
              </View>
              {pendentesUrgentes.length === 0 ? (
                <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, marginTop: spacing.sm }}>
                  <Icone nome={contasAbertas.length ? "relogio" : "okCirculo"} tamanho={18} cor={contasAbertas.length ? colors.textSecondary : colors.accent} />
                  <Text style={[typography.body, { flex: 1, color: contasAbertas.length ? colors.textPrimary : colors.accent }]} numberOfLines={1}>
                    {contasAbertas.length ? `Próxima: ${contasAbertas[0].conta.nome} · ${textoSituacao(contasAbertas[0]).toLowerCase()}` : "Todas pagas este mês"}
                  </Text>
                </View>
              ) : (
                pendentesUrgentes.slice(0, 3).map((c) => (
                  <View key={c.conta.id} style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, marginTop: spacing.sm }}>
                    <Icone nome={c.situacao === "atrasada" ? "alerta" : "relogio"} tamanho={18} cor={corSituacao(c)} />
                    <Text style={[typography.body, { flex: 1, color: corSituacao(c) }]} numberOfLines={1}>
                      {c.conta.nome}
                      {c.conta.valor ? ` (${mostrarValor(c.conta.valor)})` : ""} · {textoSituacao(c).toLowerCase()}
                    </Text>
                  </View>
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
                    <Text style={typography.label} numberOfLines={1}>
                      {cat?.nome ? `${cat.nome} · ` : ""}
                      {rotuloDia(g.data)}
                      {quem ? ` · ${quem}` : ""}
                    </Text>
                  </View>
                  <Text style={[typography.body, { fontWeight: "600", color: colors.danger }]}>−{mostrarValor(g.valor)}</Text>
                </TouchableOpacity>
              );
            })}
          </Cartao>
        )}
      </ScrollView>
    </SafeAreaView>
    <BarraInferior atual="Home" />
    </View>
  );
}

/** Número vermelho em cima de um ícone. */
function Bolinha({ numero }: { numero: number }) {
  return (
    <View style={{ position: "absolute", top: 0, right: -2, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: colors.danger, alignItems: "center", justifyContent: "center", paddingHorizontal: 4, borderWidth: 2, borderColor: colors.background }}>
      <Text style={{ color: "#fff", fontSize: 10, fontWeight: "700" }}>{numero > 99 ? "99+" : numero}</Text>
    </View>
  );
}

/** Atalho quadrado da tela inicial. */
function Atalho({ icone, rotulo, onPress, numero, alerta, destaque }: { icone: NomeIcone; rotulo: string; onPress: () => void; numero?: number; alerta?: boolean; destaque?: boolean }) {
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.85}
      accessibilityLabel={rotulo}
      style={{ flex: 1, alignItems: "center", gap: 6, paddingVertical: spacing.md, borderRadius: 18, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface }}
    >
      <View style={{ width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: destaque ? colors.accent : colors.surfaceAlt }}>
        <Icone nome={icone} tamanho={20} cor={destaque ? colors.accentContrast : colors.accent} />
      </View>
      <Text style={{ fontSize: 12, fontWeight: "600", color: colors.textPrimary }} numberOfLines={1}>{rotulo}</Text>
      {(numero ?? 0) > 0 && <Bolinha numero={numero!} />}
      {alerta && !numero && <View style={{ position: "absolute", top: 8, right: 10, width: 10, height: 10, borderRadius: 5, backgroundColor: colors.warning }} />}
    </TouchableOpacity>
  );
}
