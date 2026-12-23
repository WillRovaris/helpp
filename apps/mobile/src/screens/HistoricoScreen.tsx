import { useFocusEffect } from "@react-navigation/native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { HeaderHeightContext } from "@react-navigation/elements";
import React, { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { KeyboardAvoidingView, ScrollView, TouchableOpacity, View } from "react-native";
import { Text, TextInput } from "../components/Texto";
import { BarraInferior } from "../components/BarraInferior";
import { Icone, ICONES } from "../components/Icone";
import { useAuth } from "../auth/AuthContext";
import { useCasa } from "../casa/CasaContext";
import { ResultadosBusca } from "../components/BuscaDespesas";
import { Cartao as CartaoUI, Chip, IconeCategoria } from "../components/ui";
import { useCartoes, useCategorias, useContasFixas, useEntradasDoMes, useGastosDoMes, usePagamentosDoMes } from "../data/hooks";
import { competencia, contasComoDespesas, contasDoMes } from "../lib/contas";
import { FORMAS_PAGAMENTO, type Gasto, type Receita, tipoReceita, tituloGasto } from "../data/tipos";
import { SeletorCategoria } from "../components/SeletorCategoria";
import { idsDaFamilia } from "../lib/categorias";
import { hojeISO, MESES, rotuloDia } from "../lib/format";
import type { RootStackParamList } from "../navigation/types";
import { colors, radius, spacing, typography } from "../theme";
import { BotaoOlho, usePrivacidade } from "../privacidade/PrivacidadeContext";
import { linhas as linhasLocais, ouvirMudancas } from "../offline/banco";

type Props = NativeStackScreenProps<RootStackParamList, "Historico">;

type Tipo = "tudo" | "despesas" | "entradas";
type Escopo = "todas" | "compartilhadas" | "minhas";

/** Uma linha da lista: despesa (ou conta fixa a pagar) ou entrada. */
type Movimento = { tipo: "despesa"; data: string; g: Gasto } | { tipo: "entrada"; data: string; r: Receita };

/** Dia em que a entrada cai no mês mostrado (recorrente repete no mesmo dia; mês curto = último dia). */
function dataNoMes(r: Receita, ano: number, mes: number): string {
  if (!r.recorrente) return r.data;
  const ultimo = new Date(ano, mes + 1, 0).getDate();
  const dia = Math.min(Number(r.data.slice(8, 10)) || 1, ultimo);
  return `${ano}-${String(mes + 1).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
}

export function HistoricoScreen({ navigation, route }: Props) {
  const { mostrarValor } = usePrivacidade();
  // Olho no cabeçalho: mostra/esconde os valores (mesmo controle da tela inicial).
  useEffect(() => {
    navigation.setOptions({ headerRight: () => <BotaoOlho tamanho={24} /> });
  }, [navigation]);
  const hoje = new Date();
  // Abre no mês escolhido na tela inicial (YYYY-MM), ou no atual.
  const mesInicial = route.params?.mes;
  const [ano, setAno] = useState(mesInicial ? Number(mesInicial.slice(0, 4)) : hoje.getFullYear());
  const [mes, setMes] = useState(mesInicial ? Number(mesInicial.slice(5, 7)) - 1 : hoje.getMonth());
  const [filtroCategoria, setFiltroCategoria] = useState<string | null>(route.params?.categoriaId ?? null);
  const [filtroPessoa, setFiltroPessoa] = useState<string | null>(null);
  /** "pix" | "debito" | "dinheiro" | "credito" (qualquer cartão) | "cartao:<id>" (um cartão). */
  const [filtroPagamento, setFiltroPagamento] = useState<string | null>(null);
  const [tipo, setTipo] = useState<Tipo>(route.params?.categoriaId || route.params?.escopo ? "despesas" : "tudo");
  const [escopo, setEscopo] = useState<Escopo>(route.params?.escopo ?? "todas");
  const [filtrosAbertos, setFiltrosAbertos] = useState(!!route.params?.categoriaId);
  const [busca, setBusca] = useState("");
  // Ao tocar na busca, a tela rola até o campo ficar no topo (acima do teclado).
  const rolagem = useRef<ScrollView>(null);
  const posicaoBusca = useRef(0);
  const alturaCabecalho = useContext(HeaderHeightContext) ?? 0;
  const subirBusca = () => setTimeout(() => rolagem.current?.scrollTo({ y: Math.max(0, posicaoBusca.current - spacing.sm), animated: true }), 150);

  const { userId } = useAuth();
  const { membros } = useCasa();
  const casal = membros.length > 1;
  const { categorias } = useCategorias();
  const { cartoes } = useCartoes();
  const { gastos, carregando, recarregar } = useGastosDoMes(ano, mes);
  const { entradas } = useEntradasDoMes(ano, mes);
  const comp = competencia(ano, mes);
  const { contas, recarregar: recarregarContas } = useContasFixas();
  const { pagamentos, recarregar: recarregarPag } = usePagamentosDoMes(comp);

  useFocusEffect(
    useCallback(() => {
      recarregar();
      recarregarContas();
      recarregarPag();
    }, [recarregar, recarregarContas, recarregarPag]),
  );

  function mudarMes(delta: number) {
    const d = new Date(ano, mes + delta, 1);
    setAno(d.getFullYear());
    setMes(d.getMonth());
  }

  const passaPagamento = (g: Gasto) => {
    if (!filtroPagamento) return true;
    if (g.contaFixa) return false; // conta ainda não paga não tem forma de pagamento
    if (filtroPagamento.startsWith("cartao:")) return g.cartao_id === filtroPagamento.slice(7);
    return g.forma_pagamento === filtroPagamento;
  };
  // De quem é a despesa: quem pagou; se ninguém foi marcado, quem lançou.
  const donoDa = (g: Gasto) => g.pago_por ?? ((g as Gasto & { created_by?: string | null }).created_by ?? null);
  const passaEscopo = (g: Gasto) =>
    escopo === "todas" ? true : escopo === "compartilhadas" ? !g.pessoal : !!g.pessoal && g.pago_por === userId;
  // Contas fixas do mês ainda não pagas entram como despesas comuns (no dia do vencimento).
  const contasAPagar = contasComoDespesas(contasDoMes(contas, pagamentos, comp, hojeISO()), comp);
  // Filtrar uma principal mostra também as subcategorias dela.
  const familiaFiltro = filtroCategoria ? idsDaFamilia(filtroCategoria, categorias) : null;
  const despesas = [...gastos, ...contasAPagar].filter(
    (g) => (!familiaFiltro || (!!g.categoria_id && familiaFiltro.has(g.categoria_id))) && (!filtroPessoa || donoDa(g) === filtroPessoa) && passaPagamento(g) && passaEscopo(g),
  );
  // Categoria e forma de pagamento são só de despesa: com elas marcadas, as entradas saem da lista.
  const entradasFiltradas =
    filtroCategoria || filtroPagamento
      ? []
      : entradas.filter((r) => {
          if (filtroPessoa && r.recebido_por !== filtroPessoa) return false;
          if (escopo === "minhas") return r.recebido_por === userId;
          return true;
        });
  const totalDespesas = despesas.reduce((s, g) => s + g.valor, 0);
  const totalEntradas = entradasFiltradas.reduce((s, r) => s + r.valor, 0);
  const saldo = totalEntradas - totalDespesas;
  // A pessoa fica nos botões de fora; o funil conta categoria, forma de pagamento e Da casa/Só minhas.
  const qtdFiltros = (filtroCategoria ? 1 : 0) + (filtroPagamento ? 1 : 0) + (escopo !== "todas" ? 1 : 0);

  const movimentos: Movimento[] = useMemo(() => {
    const lista: Movimento[] = [];
    if (tipo !== "entradas") for (const g of despesas) lista.push({ tipo: "despesa", data: g.data, g });
    if (tipo !== "despesas") for (const r of entradasFiltradas) lista.push({ tipo: "entrada", data: dataNoMes(r, ano, mes), r });
    return lista.sort((a, b) => (a.data < b.data ? 1 : a.data > b.data ? -1 : 0));
  }, [despesas, entradasFiltradas, tipo, ano, mes]);

  const porDia = useMemo(() => {
    const grupos: { data: string; itens: Movimento[] }[] = [];
    for (const m of movimentos) {
      const ultimo = grupos[grupos.length - 1];
      if (ultimo && ultimo.data === m.data) ultimo.itens.push(m);
      else grupos.push({ data: m.data, itens: [m] });
    }
    return grupos;
  }, [movimentos]);

  const categoriaPorId = new Map(categorias.map((c) => [c.id, c]));
  // Itens das notas fiscais (lidos do celular), agrupados pela nota.
  const [itensAbertos, setItensAbertos] = useState<Set<string>>(new Set());
  const [versaoItens, setVersaoItens] = useState(0);
  useEffect(() => ouvirMudancas((t) => t === "nota_itens" && setVersaoItens((v) => v + 1)), []);
  const itensPorNota = useMemo(() => {
    const mapa = new Map<string, { nome: string; quantidade: number; valorTotal: number }[]>();
    for (const it of linhasLocais("nota_itens")) {
      const lista = mapa.get(it.nota_id) ?? [];
      lista.push({ nome: it.nome, quantidade: Number(it.quantidade), valorTotal: Number(it.valor_total) });
      mapa.set(it.nota_id, lista);
    }
    return mapa;
  }, [versaoItens]);
  function alternarItens(id: string) {
    setItensAbertos((atual) => {
      const novo = new Set(atual);
      if (novo.has(id)) novo.delete(id);
      else novo.add(id);
      return novo;
    });
  }
  const cartaoPorId = new Map(cartoes.map((c) => [c.id, c]));
  const nomePessoa = new Map(membros.map((m) => [m.user_id, m.nome]));
  const ehMesAtual = ano === hoje.getFullYear() && mes === hoje.getMonth();
  // Meses à frente mostram o que já está programado (parcelas, faturas de cartão).
  const ehFuturo = ano > hoje.getFullYear() || (ano === hoje.getFullYear() && mes > hoje.getMonth());
  const mesISO = `${ano}-${String(mes + 1).padStart(2, "0")}`;

  const emBusca = busca.trim().length >= 2;

  function limparFiltros() {
    setFiltroCategoria(null);
    setFiltroPagamento(null);
    setEscopo("todas");
  }

  function linhaDespesa(g: Gasto) {
    const cat = g.categoria_id ? categoriaPorId.get(g.categoria_id) : undefined;
    const forma =
      g.forma_pagamento === "credito" && g.cartao_id
        ? cartaoPorId.get(g.cartao_id)?.nome ?? "Crédito"
        : FORMAS_PAGAMENTO.find((f) => f.valor === g.forma_pagamento)?.rotulo;
    const detalhes = g.contaFixa
      ? ["Conta fixa · a pagar", casal && g.pago_por ? nomePessoa.get(g.pago_por) : null].filter(Boolean).join(" · ")
      : [cat?.nome, forma, casal && g.pago_por ? nomePessoa.get(g.pago_por) : null, g.pessoal ? "só minha" : null].filter(Boolean).join(" · ");
    const itens = g.nota_id ? (itensPorNota.get(g.nota_id) ?? []) : [];
    const aberto = itensAbertos.has(g.id);
    return (
      <View key={g.id}>
        <TouchableOpacity
          onPress={() =>
            g.contaFixa
              ? navigation.navigate("PagarConta", { contaId: g.contaFixa.contaId, competencia: g.contaFixa.competencia })
              : navigation.navigate("GastoForm", { gastoId: g.id })
          }
          style={{ flexDirection: "row", alignItems: "center", paddingVertical: spacing.sm }}
        >
          <IconeCategoria categoria={cat} emoji={g.contaFixa?.icone ?? undefined} style={{ marginRight: spacing.sm }} />
          <View style={{ flex: 1 }}>
            <Text style={[typography.body, { fontWeight: "600" }]} numberOfLines={1}>
              {tituloGasto(g, cat?.nome)}
            </Text>
            <Text style={typography.label} numberOfLines={1}>
              {detalhes}
            </Text>
          </View>
          <Text style={[typography.body, { fontWeight: "700", color: g.contaFixa ? colors.warning : colors.textPrimary, marginLeft: spacing.sm }]}>
            {g.contaFixa?.valorVaria ? "valor varia" : `− ${mostrarValor(g.valor)}`}
          </Text>
        </TouchableOpacity>
        {/* Despesa de nota fiscal: o que foi comprado, abre e fecha aqui mesmo */}
        {itens.length > 0 && (
          <TouchableOpacity onPress={() => alternarItens(g.id)} style={{ paddingBottom: spacing.sm, marginLeft: 48, flexDirection: "row", alignItems: "center", gap: 4 }}>
            <Icone nome="recibo" tamanho={14} cor={colors.accent} />
            <Text style={[typography.label, { color: colors.accent }]}>
              {itens.length} {itens.length === 1 ? "item" : "itens"} da nota {aberto ? "▴" : "▾"}
            </Text>
          </TouchableOpacity>
        )}
        {aberto &&
          itens.map((it, k) => (
            <View key={k} style={{ flexDirection: "row", marginLeft: 48, paddingVertical: 3 }}>
              <Text style={[typography.label, { flex: 1, color: colors.textPrimary }]} numberOfLines={2}>
                {it.quantidade !== 1 ? `${String(it.quantidade).replace(".", ",")} × ` : ""}
                {it.nome}
              </Text>
              <Text style={[typography.label, { marginLeft: spacing.sm }]}>{mostrarValor(it.valorTotal)}</Text>
            </View>
          ))}
        {aberto && <View style={{ height: spacing.sm }} />}
      </View>
    );
  }

  function linhaEntrada(r: Receita) {
    const t = tipoReceita(r.tipo);
    const detalhes = ["Entrada", r.recorrente ? "todo mês" : null, casal && r.recebido_por ? nomePessoa.get(r.recebido_por) : null].filter(Boolean).join(" · ");
    return (
      <TouchableOpacity
        key={`r:${r.id}`}
        onPress={() => navigation.navigate("ReceitaForm", { receitaId: r.id, mes: mesISO })}
        style={{ flexDirection: "row", alignItems: "center", paddingVertical: spacing.sm }}
      >
        <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.accentSoft, alignItems: "center", justifyContent: "center", marginRight: spacing.sm }}>
          <Icone nome="entrada" tamanho={18} cor={colors.accentContrast} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[typography.body, { fontWeight: "600" }]} numberOfLines={1}>
            {r.descricao || t.nome}
          </Text>
          <Text style={typography.label} numberOfLines={1}>
            {detalhes}
          </Text>
        </View>
        <Text style={[typography.body, { fontWeight: "700", color: colors.accent, marginLeft: spacing.sm }]}>+ {mostrarValor(r.valor)}</Text>
      </TouchableOpacity>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.background }} behavior="padding" keyboardVerticalOffset={alturaCabecalho}>
      <ScrollView ref={rolagem} style={{ backgroundColor: colors.background }} contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xl }} keyboardShouldPersistTaps="handled">
        {/* Busca no topo */}
        <View
          onLayout={(e) => (posicaoBusca.current = e.nativeEvent.layout.y)}
          style={{ flexDirection: "row", alignItems: "center", backgroundColor: colors.surface, borderRadius: 999, borderWidth: 1, borderColor: colors.border, paddingHorizontal: spacing.md, height: 48 }}
        >
          <Icone nome="buscar" tamanho={18} cor={colors.textSecondary} />
          <TextInput
            value={busca}
            onChangeText={(t) => {
              setBusca(t);
              subirBusca();
            }}
            onFocus={subirBusca}
            placeholder="Buscar despesa (nome, loja, valor…)"
            placeholderTextColor={colors.textSecondary}
            returnKeyType="search"
            numberOfLines={1}
            style={[typography.body, { flex: 1, marginLeft: spacing.sm, paddingVertical: 0, height: 46 }]}
          />
          {busca.length > 0 && (
            <TouchableOpacity onPress={() => setBusca("")} hitSlop={10} accessibilityLabel="Limpar busca">
              <Icone nome="fechar" tamanho={18} cor={colors.textSecondary} />
            </TouchableOpacity>
          )}
        </View>

        {emBusca ? (
          <ResultadosBusca termo={busca} categorias={categorias} onAbrir={(id) => navigation.navigate("GastoForm", { gastoId: id })} />
        ) : (
          <>
            {/* Mês (‹ ›) */}
            <View style={{ alignItems: "center" }}>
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
              {!ehMesAtual && (
                <TouchableOpacity
                  onPress={() => {
                    setAno(hoje.getFullYear());
                    setMes(hoje.getMonth());
                  }}
                  hitSlop={8}
                  style={{ marginTop: 6 }}
                >
                  <Text style={[typography.label, { color: colors.accent }]}>{ehFuturo ? "Previsão · " : ""}voltar para o mês atual</Text>
                </TouchableOpacity>
              )}
            </View>

            {ehFuturo && (
              <Text style={[typography.label, { textAlign: "center" }]}>
                Mostra o que já está programado para este mês: parcelas, faturas de cartão, contas fixas e entradas que repetem.
              </Text>
            )}

            {/* Resumo: entradas, despesas e saldo do que está na tela */}
            <CartaoUI style={{ flexDirection: "row", paddingVertical: spacing.md }}>
              <Resumo rotulo="Entradas" valor={mostrarValor(totalEntradas)} cor={colors.accent} onPress={() => setTipo(tipo === "entradas" ? "tudo" : "entradas")} />
              <View style={{ width: 1, backgroundColor: colors.border }} />
              <Resumo rotulo="Despesas" valor={mostrarValor(totalDespesas)} cor={colors.danger} onPress={() => setTipo(tipo === "despesas" ? "tudo" : "despesas")} />
              <View style={{ width: 1, backgroundColor: colors.border }} />
              <Resumo rotulo={saldo >= 0 ? "Sobra" : "Falta"} valor={mostrarValor(Math.abs(saldo))} cor={saldo >= 0 ? colors.textPrimary : colors.danger} />
            </CartaoUI>

            {/* Tudo · Despesas · Entradas */}
            <View style={{ flexDirection: "row", backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, padding: 4 }}>
              {(
                [
                  { valor: "tudo", rotulo: "Tudo" },
                  { valor: "despesas", rotulo: "Despesas" },
                  { valor: "entradas", rotulo: "Entradas" },
                ] as const
              ).map((o) => {
                const ativo = tipo === o.valor;
                return (
                  <TouchableOpacity
                    key={o.valor}
                    onPress={() => setTipo(o.valor)}
                    style={{ flex: 1, paddingVertical: 8, borderRadius: radius.sm, alignItems: "center", backgroundColor: ativo ? colors.accent : "transparent" }}
                  >
                    <Text style={[typography.body, { fontWeight: "700", fontSize: 14, color: ativo ? colors.accentContrast : colors.textSecondary }]}>{o.rotulo}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Casal: de quem é (Todas · cada pessoa); e o botão de filtros */}
            <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, flexWrap: "wrap" }}>
              {casal ? (
                <>
                  <Chip rotulo="Todas" ativo={!filtroPessoa} onPress={() => setFiltroPessoa(null)} />
                  {membros.map((m) => (
                    <Chip key={m.user_id} rotulo={m.nome} desenho={ICONES.pessoa} ativo={filtroPessoa === m.user_id} onPress={() => setFiltroPessoa(filtroPessoa === m.user_id ? null : m.user_id)} />
                  ))}
                </>
              ) : null}
              {casal && escopo !== "todas" && (
                <Chip rotulo={`${escopo === "minhas" ? "Só minhas" : "Da casa"}  ✕`} ativo onPress={() => setEscopo("todas")} />
              )}
              <View style={{ flex: 1 }} />
              <TouchableOpacity
                onPress={() => setFiltrosAbertos(!filtrosAbertos)}
                accessibilityLabel="Filtros"
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                  paddingHorizontal: spacing.md,
                  paddingVertical: 8,
                  borderRadius: 999,
                  borderWidth: 1,
                  borderColor: qtdFiltros > 0 ? colors.accent : colors.border,
                  backgroundColor: filtrosAbertos ? colors.surfaceAlt : colors.surface,
                }}
              >
                <Icone nome="filtro" tamanho={16} cor={qtdFiltros > 0 ? colors.accent : colors.textSecondary} />
                {(!casal || qtdFiltros > 0) && (
                  <Text style={[typography.body, { fontSize: 14, fontWeight: "600", color: qtdFiltros > 0 ? colors.accent : colors.textPrimary }]}>
                    {casal ? qtdFiltros : `Filtros${qtdFiltros > 0 ? ` (${qtdFiltros})` : ""}`}
                  </Text>
                )}
              </TouchableOpacity>
            </View>

            {filtrosAbertos && (
              <CartaoUI style={{ gap: spacing.sm }}>
                <Text style={typography.label}>Categoria</Text>
                <SeletorCategoria categorias={categorias} valor={filtroCategoria} onMudar={setFiltroCategoria} limpar rotuloTodas="Todas" emLinha />

                <Text style={[typography.label, { marginTop: spacing.xs }]}>Como pagou</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }}>
                  <Chip rotulo="Todos" ativo={!filtroPagamento} onPress={() => setFiltroPagamento(null)} />
                  {[
                    { valor: "pix", rotulo: "Pix" },
                    { valor: "debito", rotulo: "Débito" },
                    { valor: "dinheiro", rotulo: "Dinheiro" },
                    { valor: "credito", rotulo: "Todos os cartões" },
                    ...cartoes.map((c) => ({ valor: `cartao:${c.id}`, rotulo: c.nome })),
                  ].map((o) => (
                    <Chip key={o.valor} rotulo={o.rotulo} ativo={filtroPagamento === o.valor} onPress={() => setFiltroPagamento(filtroPagamento === o.valor ? null : o.valor)} />
                  ))}
                </ScrollView>

                {casal && (
                  <>
                    <Text style={[typography.label, { marginTop: spacing.xs }]}>Despesas da casa ou só minhas</Text>
                    <View style={{ flexDirection: "row", gap: spacing.sm, flexWrap: "wrap" }}>
                      <Chip rotulo="Todas" ativo={escopo === "todas"} onPress={() => setEscopo("todas")} />
                      <Chip rotulo="Da casa" ativo={escopo === "compartilhadas"} onPress={() => setEscopo(escopo === "compartilhadas" ? "todas" : "compartilhadas")} />
                      <Chip rotulo="Só minhas" ativo={escopo === "minhas"} onPress={() => setEscopo(escopo === "minhas" ? "todas" : "minhas")} />
                    </View>
                  </>
                )}

                {qtdFiltros > 0 && (
                  <TouchableOpacity onPress={limparFiltros} style={{ alignSelf: "flex-start", marginTop: spacing.xs }}>
                    <Text style={[typography.label, { color: colors.accent, fontWeight: "700" }]}>Limpar filtros</Text>
                  </TouchableOpacity>
                )}
                {(filtroCategoria || filtroPagamento) && tipo !== "despesas" && (
                  <Text style={typography.label}>Com categoria ou forma de pagamento marcada, aparecem só as despesas.</Text>
                )}
              </CartaoUI>
            )}

            {!carregando && movimentos.length === 0 && (
              <Text style={[typography.body, { color: colors.textSecondary, textAlign: "center", marginTop: spacing.lg }]}>
                {tipo === "entradas" ? "Nenhuma entrada por aqui." : tipo === "despesas" ? "Nenhuma despesa por aqui." : "Nenhum movimento por aqui."}
                {qtdFiltros > 0
                  ? escopo === "minhas"
                    ? "\nO filtro \"Só minhas\" mostra só as despesas marcadas como \"só minha\" (fora do acerto). Toque no ✕ para ver todas."
                    : "\nHá filtros ligados — toque no funil e em \"Limpar filtros\"."
                  : ""}
              </Text>
            )}

            {porDia.map((grupo) => {
              const saidas = grupo.itens.reduce((s, m) => s + (m.tipo === "despesa" ? m.g.valor : 0), 0);
              const entrou = grupo.itens.reduce((s, m) => s + (m.tipo === "entrada" ? m.r.valor : 0), 0);
              return (
                <View key={grupo.data}>
                  <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: spacing.xs, paddingHorizontal: 2 }}>
                    <Text style={[typography.label, { fontWeight: "700" }]}>{rotuloDia(grupo.data)}</Text>
                    <Text style={typography.label}>
                      {entrou > 0 ? `+ ${mostrarValor(entrou)}` : ""}
                      {entrou > 0 && saidas > 0 ? "   " : ""}
                      {saidas > 0 ? `− ${mostrarValor(saidas)}` : ""}
                    </Text>
                  </View>
                  <CartaoUI style={{ paddingVertical: spacing.xs }}>
                    {grupo.itens.map((m, i) => (
                      <View key={m.tipo === "despesa" ? m.g.id : `r:${m.r.id}`} style={{ borderTopWidth: i === 0 ? 0 : 1, borderTopColor: colors.border }}>
                        {m.tipo === "despesa" ? linhaDespesa(m.g) : linhaEntrada(m.r)}
                      </View>
                    ))}
                  </CartaoUI>
                </View>
              );
            })}
          </>
        )}
      </ScrollView>
      <BarraInferior atual="Historico" />
    </KeyboardAvoidingView>
  );
}

function Resumo({ rotulo, valor, cor, onPress }: { rotulo: string; valor: string; cor: string; onPress?: () => void }) {
  return (
    <TouchableOpacity onPress={onPress} disabled={!onPress} activeOpacity={0.7} style={{ flex: 1, alignItems: "center", paddingHorizontal: 4 }}>
      <Text style={typography.label}>{rotulo}</Text>
      <Text style={[typography.body, { fontWeight: "700", color: cor, marginTop: 2 }]} numberOfLines={1} adjustsFontSizeToFit>
        {valor}
      </Text>
    </TouchableOpacity>
  );
}
