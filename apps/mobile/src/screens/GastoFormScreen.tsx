import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import React, { useEffect, useState } from "react";
import { Alert, Switch, TouchableOpacity, View } from "react-native";
import { Text, TextInput } from "../components/Texto";
import { useAuth } from "../auth/AuthContext";
import { useCasa } from "../casa/CasaContext";
import { Botao, Chip, estiloInput, TelaFormulario } from "../components/ui";
import { mesDeReferencia, useCartoes, useCategorias } from "../data/hooks";
import { despesasDoMes, entradasDoMes, totalDaCategoriaNoMes } from "../data/limites";
import { avisoLimite } from "../lib/limites";
import { emojiCategoria, FORMAS_PAGAMENTO, type FormaPagamento, type Receita, tipoReceita } from "../data/tipos";
import { SeletorCategoria } from "../components/SeletorCategoria";
import { idPrincipal } from "../lib/categorias";
import { diaMes, faturaDaCompra, somarMeses } from "../lib/fatura";
import { centavosDoTexto, formatarReais, gerarUuid, hojeISO, isoDeTextoBR, MESES, mascaraData, rotuloDia, somarDias } from "../lib/format";
import { passouDasEntradas } from "../lib/saldo";
import { gravarMeta, lerMeta, linhas, obter } from "../offline/banco";
import { atualizar, excluir as excluirRegistros, inserir, inserirVarios } from "../offline/repo";
import { type DespesaComparavel, pareceMesmaDespesa } from "../lib/duplicadas";
import { descartarDetectados } from "../data/detectados";
import type { RootStackParamList } from "../navigation/types";
import { colors, spacing, typography } from "../theme";
import { ItensDaNota } from "./NotaConfirmarScreen";
import { Icone, ICONES, type NomeIcone } from "../components/Icone";

/** Desenho de cada forma de pagamento nos chips. */
const ICONE_FORMA: Record<string, NomeIcone> = { pix: "raio", debito: "carteira", credito: "cartao", dinheiro: "dinheiro" };

type Props = NativeStackScreenProps<RootStackParamList, "GastoForm">;

const OPCOES_PARCELAS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const MESES_CURTOS = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
const MESES_LONGOS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

// Lançar (ou editar) um gasto. Pensado para ser rápido: valor → categoria →
// salvar. O resto já vem preenchido com o mais comum.
export function GastoFormScreen({ navigation, route }: Props) {
  const gastoId = route.params?.gastoId;
  const { userId } = useAuth();
  const { casa, membros } = useCasa();
  const { categorias } = useCategorias();
  const { cartoes } = useCartoes();

  const [centavos, setCentavos] = useState(0);
  const [categoriaId, setCategoriaId] = useState<string | null>(null);
  const [forma, setForma] = useState<FormaPagamento>("pix");
  const [cartaoId, setCartaoId] = useState<string | null>(null);
  const [pagoPor, setPagoPor] = useState<string | null>(userId);
  const [pessoal, setPessoal] = useState(false);
  const [data, setData] = useState(hojeISO());
  /** Data digitada (dd/mm/aaaa). Já vem com a data de hoje; a pessoa edita se foi em outro dia. */
  const [outraData, setOutraData] = useState(hojeISO().split("-").reverse().join("/"));
  /** Cartão: dia em que vai pagar. null = vencimento da fatura (calculado). */
  const [pagamento, setPagamento] = useState<string | null>(null);
  const [outroPagamento, setOutroPagamento] = useState("");
  /** A despesa carregada para edição já tinha data de pagamento (precisa limpar se virar Pix). */
  const [pagamentoCarregado, setPagamentoCarregado] = useState(false);
  const [descricao, setDescricao] = useState("");
  /** 1 = à vista. Só vale para gasto novo. */
  const [parcelas, setParcelas] = useState(1);
  const [parcelasOutro, setParcelasOutro] = useState("");
  const [escolhendoParcelas, setEscolhendoParcelas] = useState(false);
  const [usarOutro, setUsarOutro] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [carregandoGasto, setCarregandoGasto] = useState(!!gastoId);
  const [notaId, setNotaId] = useState<string | null>(null);
  const [parcelamento, setParcelamento] = useState<{ id: string; parcela: number; parcelas: number } | null>(null);
  const [itensNota, setItensNota] = useState<{ nome: string; quantidade: number; valorTotal: number }[]>([]);

  useEffect(() => {
    navigation.setOptions({ title: gastoId ? "Editar despesa" : "Lançar despesa" });
    if (!gastoId) {
      // Veio de uma notificação do banco (tela Detectados): já preenche o que deu para ler.
      const p = route.params?.preencher;
      if (p) {
        if (p.valor) setCentavos(Math.round(p.valor * 100));
        if (p.descricao) setDescricao(p.descricao);
        if (p.data) {
          setData(p.data);
          setOutraData(p.data.split("-").reverse().join("/"));
        }
        if (p.forma) setForma(p.forma);
        if (p.cartaoId) setCartaoId(p.cartaoId);
      }
      return;
    }
    {
      const g = obter("gastos", gastoId);
      {
        if (g) {
          setCentavos(Math.round(Number(g.valor) * 100));
          setCategoriaId(g.categoria_id);
          setForma(g.forma_pagamento);
          setCartaoId(g.cartao_id);
          setPagoPor(g.pago_por);
          setPessoal(!!g.pessoal);
          setData(g.data);
          if (g.data_pagamento) {
            setPagamentoCarregado(true);
            setPagamento(g.data_pagamento);
            setOutroPagamento(g.data_pagamento.split("-").reverse().join("/"));
          }
          setOutraData(g.data.split("-").reverse().join("/"));
          setDescricao(g.descricao ?? "");
          setNotaId(g.nota_id);
          if (g.parcelamento_id) setParcelamento({ id: g.parcelamento_id, parcela: g.parcela, parcelas: g.parcelas });
          if (g.nota_id) {
            const itens = linhas("nota_itens").filter((i) => i.nota_id === g.nota_id);
            setItensNota(itens.map((i) => ({ nome: i.nome, quantidade: Number(i.quantidade), valorTotal: Number(i.valor_total) })));
          }
        }
        setCarregandoGasto(false);
      }
    }
  }, [gastoId, navigation]);

  // Crédito com um cartão só: já seleciona ele.
  useEffect(() => {
    if (forma === "credito" && !cartaoId && cartoes.length === 1) setCartaoId(cartoes[0].id);
  }, [forma, cartoes, cartaoId]);


  const cartao = cartoes.find((c) => c.id === cartaoId);
  const fatura = forma === "credito" && cartao ? faturaDaCompra(data, cartao.dia_fechamento, cartao.dia_vencimento) : null;
  // No cartão, o mês da despesa é o do pagamento: o dia informado ou o vencimento da fatura.
  const pagamentoEfetivo = forma === "credito" ? (pagamento ?? fatura?.vencimento ?? data) : data;

  /** Valor de cada parcela em centavos; a sobra do arredondamento vai na 1ª. */
  function valoresParcelas(total: number, n: number): number[] {
    const base = Math.floor(total / n);
    return Array.from({ length: n }, (_, i) => (i === 0 ? base + (total - base * n) : base));
  }

  async function salvar() {
    if (!casa) return;
    if (centavos <= 0) return Alert.alert("Valor", "Digite quanto foi a despesa.");
    if (!gastoId && parcelas > 1 && centavos < parcelas) return Alert.alert("Parcelas", "O valor é pequeno demais para tantas parcelas.");
    let dataFinal = data;
    {
      const iso = isoDeTextoBR(outraData);
      if (!iso) return Alert.alert("Data", "Complete a data: dia/mês/ano, por exemplo 05/10/2026.");
      dataFinal = iso;
    }
    if (forma === "credito" && !cartaoId) {
      return Alert.alert("Cartão", cartoes.length ? "Escolha qual cartão foi usado." : "Cadastre um cartão primeiro (+ Novo cartão).");
    }
    // Cartão: dia do pagamento informado, ou o vencimento da fatura da data da compra.
    let pagamentoFinal: string | null = null;
    if (forma === "credito" && cartao) {
      if (outroPagamento.trim() && pagamento) {
        const iso = isoDeTextoBR(outroPagamento);
        if (!iso) return Alert.alert("Data do pagamento", "Complete a data: dia/mês/ano, por exemplo 25/11/2026.");
        pagamentoFinal = iso;
      } else {
        pagamentoFinal = faturaDaCompra(dataFinal, cartao.dia_fechamento, cartao.dia_vencimento).vencimento;
      }
    }

    const base = {
      casa_id: casa.id,
      descricao: descricao.trim() || null,
      categoria_id: categoriaId,
      forma_pagamento: forma,
      cartao_id: forma === "credito" ? cartaoId : null,
      pago_por: pagoPor,
      pessoal,
    };
    // data_pagamento só entra quando importa (cartão, ou limpar ao trocar de cartão para Pix):
    // assim Pix/débito continuam funcionando mesmo antes do SQL 08.
    const comPagamento = (valor: string | null) => (valor || pagamentoCarregado ? { data_pagamento: valor } : {});

    setSalvando(true);
    // Despesa nova: avisa se alguém da casa já lançou uma igual (mesmo valor, data próxima, parecida).
    if (!gastoId) {
      const valorComparado = (parcelas > 1 ? valoresParcelas(centavos, parcelas)[0] : centavos) / 100;
      const repetida = await procurarRepetida({ valor: valorComparado, data: dataFinal, descricao: descricao.trim() || null, categoria_id: categoriaId });
      if (repetida && !(await confirmarRepetida(repetida))) {
        setSalvando(false);
        return;
      }
    }
    // Limite da categoria principal: compara o total do mês antes e depois de gravar.
    const categoria = categoriaId ? categorias.find((c) => c.id === idPrincipal(categoriaId, categorias)) : undefined;
    const mesDaDespesa = mesDeReferencia({ data: dataFinal, cartao_id: forma === "credito" ? cartaoId : null, data_pagamento: pagamentoFinal }, cartoes);
    const antes = categoria?.limite ? totalDaCategoriaNoMes(casa.id, categoria.id, mesDaDespesa) : 0;
    const despesasAntes = despesasDoMes(casa.id, mesDaDespesa);

    // Grava no celular (aparece na hora) e sobe para a nuvem na sincronização.
    if (gastoId) {
      atualizar("gastos", gastoId, { ...base, valor: centavos / 100, data: dataFinal, ...comPagamento(pagamentoFinal) });
    } else if (parcelas > 1) {
      // Uma linha por parcela, cada uma no seu mês, todas com o mesmo parcelamento_id.
      const grupo = gerarUuid();
      const registros = valoresParcelas(centavos, parcelas).map((v, i) => ({
        ...base,
        valor: v / 100,
        data: somarMeses(dataFinal, i),
        ...comPagamento(pagamentoFinal ? somarMeses(pagamentoFinal, i) : null),
        parcelamento_id: grupo,
        parcela: i + 1,
        parcelas,
      }));
      inserirVarios("gastos", registros);
    } else {
      inserir("gastos", { ...base, valor: centavos / 100, data: dataFinal, ...comPagamento(pagamentoFinal) });
    }
    setSalvando(false);
    if (route.params?.detectadoId) descartarDetectados([route.params.detectadoId]);
    const aviso = categoria?.limite ? avisoLimite(categoria.nome, antes, totalDaCategoriaNoMes(casa.id, categoria.id, mesDaDespesa), categoria.limite) : null;
    const sair = () => navigation.goBack();
    const depoisDoLimite = () => {
      if (!perguntarEntradas(mesDaDespesa, despesasAntes, sair)) sair();
    };
    if (aviso) return Alert.alert(aviso.titulo, aviso.texto, [{ text: "OK", onPress: depoisDoLimite }], { cancelable: false });
    depoisDoLimite();
  }

  /**
   * Pedido do dono: quando a despesa faz as despesas do mês passarem das entradas, pergunta se a renda
   * que varia (ex.: a da Thamara, sem salário fixo) foi maior e oferece ajustar só aquele mês.
   * Salários fixos ficam de fora. Avisa uma vez por mês (de novo só se as entradas mudarem).
   */
  function perguntarEntradas(mes: string, despesasAntes: number, sair: () => void): boolean {
    if (!casa) return false;
    const entradas = entradasDoMes(casa.id, mes);
    const totalEntradas = Math.round(entradas.reduce((s, r) => s + r.valor, 0) * 100) / 100;
    const despesasDepois = despesasDoMes(casa.id, mes);
    if (!passouDasEntradas(despesasAntes, despesasDepois, totalEntradas)) return false;
    const chave = `aviso_entradas:${casa.id}:${mes}`;
    if (lerMeta(chave) === String(totalEntradas)) return false;
    gravarMeta(chave, String(totalEntradas));

    const nome = (r: Receita) => {
      const quem = membros.length > 1 ? membros.find((m) => m.user_id === r.recebido_por)?.nome : null;
      return quem ? `${tipoReceita(r.tipo).nome.toLowerCase()} de ${quem}` : r.descricao || tipoReceita(r.tipo).nome.toLowerCase();
    };
    const variaveis = entradas.filter((r) => r.recorrente && r.variavel);
    const botoes = variaveis.slice(0, 2).map((r) => ({
      text: `Ajustar ${nome(r)}`,
      onPress: () => navigation.replace("ReceitaForm", { receitaId: r.id, mes, soEsteMes: true }),
    }));
    if (!botoes.length) botoes.push({ text: "Lançar entrada", onPress: () => navigation.replace("ReceitaForm", { mes }) });
    const nomeMes = MESES[Number(mes.slice(5, 7)) - 1].toLowerCase();
    Alert.alert(
      "💡 As despesas passaram das entradas",
      `Em ${nomeMes}, as despesas (${formatarReais(despesasDepois)}) passaram das entradas (${formatarReais(totalEntradas)}) em ${formatarReais(despesasDepois - totalEntradas)}.\n\n` +
        (variaveis.length
          ? "A renda deste mês foi maior? Ajuste só o valor deste mês; os outros meses não mudam."
          : "Entrou mais dinheiro este mês? Lance a entrada.\n\nDica: em quem não tem salário fixo, marque \"Valor varia todo mês\" na entrada para ajustar direto daqui."),
      [{ text: "Agora não", style: "cancel", onPress: sair }, ...botoes],
      { cancelable: false },
    );
    return true;
  }

  /** Procura despesa igual já lançada (até 1 dia de diferença), na cópia do celular (funciona sem internet). */
  async function procurarRepetida(nova: DespesaComparavel): Promise<(DespesaComparavel & { pago_por: string | null }) | null> {
    if (!casa) return null;
    const achada = linhas("gastos")
      .filter((g) => g.casa_id === casa.id)
      .map((g) => ({ valor: Number(g.valor), data: g.data, descricao: g.descricao, categoria_id: g.categoria_id, pago_por: g.pago_por ?? g.created_by ?? null }))
      .find((g) => pareceMesmaDespesa(nova, g));
    return achada ?? null;
  }

  function confirmarRepetida(g: DespesaComparavel & { pago_por: string | null }): Promise<boolean> {
    const quem = membros.find((m) => m.user_id === g.pago_por);
    const cat = categorias.find((c) => c.id === g.categoria_id);
    const autor = quem ? (quem.user_id === userId ? "Você já lançou" : `${quem.nome} lançou`) : "Já existe";
    return new Promise((resolver) =>
      Alert.alert(
        "⚠️ Essa despesa parece já ter sido lançada",
        `${autor} em ${g.data.split("-").reverse().slice(0, 2).join("/")}: ${cat ? `${emojiCategoria(cat.icone)} ${cat.nome} · ` : ""}${g.descricao ? `${g.descricao} · ` : ""}${formatarReais(g.valor)}\n\nLançar mesmo assim?`,
        [
          { text: "Cancelar", style: "cancel", onPress: () => resolver(false) },
          { text: "Lançar", onPress: () => resolver(true) },
        ],
        { cancelable: true, onDismiss: () => resolver(false) },
      ),
    );
  }

  async function apagar(todasParcelas: boolean) {
    const ids = todasParcelas && parcelamento ? linhas("gastos").filter((g) => g.parcelamento_id === parcelamento.id).map((g) => g.id) : [gastoId!];
    // Gasto de uma conta fixa paga: a conta volta a ficar em aberto (o pagamento sai antes da despesa).
    excluirRegistros("contas_pagamentos", linhas("contas_pagamentos").filter((p) => ids.includes(p.gasto_id)).map((p) => p.id));
    excluirRegistros("gastos", ids);
    // Gasto que veio de nota: apaga a nota (e os itens) junto, para ela poder ser lida de novo.
    if (notaId) {
      excluirRegistros("nota_itens", linhas("nota_itens").filter((i) => i.nota_id === notaId).map((i) => i.id));
      excluirRegistros("notas", [notaId]);
    }
    navigation.goBack();
  }

  function excluir() {
    if (parcelamento) {
      Alert.alert("Excluir parcela?", `Esta é a parcela ${parcelamento.parcela} de ${parcelamento.parcelas}.`, [
        { text: "Cancelar", style: "cancel" },
        { text: "Só esta", onPress: () => apagar(false) },
        { text: "Todas", style: "destructive", onPress: () => apagar(true) },
      ]);
      return;
    }
    Alert.alert("Excluir despesa?", "Essa ação não pode ser desfeita.", [
      { text: "Cancelar", style: "cancel" },
      { text: "Excluir", style: "destructive", onPress: () => apagar(false) },
    ]);
  }

  if (carregandoGasto) return <View style={{ flex: 1, backgroundColor: colors.background }} />;

  const valorParcela = parcelas > 1 ? valoresParcelas(centavos, parcelas) : [];

  return (
    <TelaFormulario>
      {!gastoId && (
        <View style={{ flexDirection: "row", gap: spacing.sm, marginBottom: spacing.lg }}>
          <Atalho icone="camera" titulo="Ler nota" onPress={() => navigation.navigate("NotaScanner")} />
          <Atalho icone="importar" titulo="Importar arquivo" onPress={() => navigation.navigate("Importar")} />
          <Atalho icone="recibo" titulo="Contas fixas" onPress={() => navigation.navigate("Contas")} />
        </View>
      )}

      <View style={{ backgroundColor: colors.surface, borderRadius: 18, borderWidth: 1, borderColor: colors.border, paddingVertical: spacing.md, paddingHorizontal: spacing.md, alignItems: "center" }}>
        <Text style={typography.label}>{parcelas > 1 ? "Valor total da compra" : "Quanto custou?"}</Text>
        <TextInput
          value={formatarReais(centavos / 100)}
          onChangeText={(t) => setCentavos(centavosDoTexto(t))}
          keyboardType="number-pad"
          autoFocus={!gastoId}
          style={{ fontSize: 40, fontWeight: "700", color: colors.textPrimary, paddingVertical: spacing.xs, textAlign: "center", alignSelf: "stretch", letterSpacing: -0.5 }}
        />
        {parcelamento && (
          <Text style={[typography.label, { color: colors.accent }]}>
            Parcela {parcelamento.parcela} de {parcelamento.parcelas}
          </Text>
        )}
      </View>

      <Text style={[typography.label, { marginTop: spacing.lg, marginBottom: spacing.sm }]}>DESCRIÇÃO (OPCIONAL)</Text>
      <TextInput value={descricao} onChangeText={setDescricao} placeholder="Ex.: Nome do mercado, farmácia, gasolina" placeholderTextColor={colors.textSecondary} style={estiloInput()} />

      <Secao titulo="CATEGORIA">
        <SeletorCategoria categorias={categorias} valor={categoriaId} onMudar={setCategoriaId} limpar onNova={(paiId) => navigation.navigate("CategoriaForm", { paiId })} />
      </Secao>

      <Secao titulo="COMO PAGOU">
        {FORMAS_PAGAMENTO.map((f) => (
          <Chip key={f.valor} rotulo={f.rotulo} desenho={ICONES[ICONE_FORMA[f.valor] ?? "carteira"]} ativo={forma === f.valor} onPress={() => setForma(f.valor)} />
        ))}
      </Secao>

      {forma === "credito" && (
        <Secao titulo="CARTÃO">
          {cartoes.map((c) => (
            <Chip key={c.id} rotulo={c.nome} desenho={ICONES.cartao} ativo={cartaoId === c.id} onPress={() => setCartaoId(c.id)} />
          ))}
          <Chip rotulo="+ Novo cartão" ativo={false} onPress={() => navigation.navigate("CartaoForm", {})} />
        </Secao>
      )}
      {fatura && cartao && (
        <View style={{ marginTop: spacing.lg }}>
          <Text style={[typography.label, { marginBottom: spacing.sm }]}>VAI PAGAR EM</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, alignItems: "center" }}>
            <Chip
              rotulo={`${diaMes(fatura.vencimento)} · vencimento da fatura`}
              ativo={!pagamento}
              onPress={() => {
                setPagamento(null);
                setOutroPagamento("");
              }}
            />
            <TextInput
              value={outroPagamento}
              onChangeText={(t) => {
                const m = mascaraData(t);
                setOutroPagamento(m);
                const iso = isoDeTextoBR(m);
                setPagamento(iso ?? (m ? pagamento ?? fatura.vencimento : null));
              }}
              placeholder="outro dia (dd/mm/aaaa)"
              placeholderTextColor={colors.textSecondary}
              keyboardType="number-pad"
              maxLength={10}
              style={[estiloInput(), { borderRadius: 999, paddingVertical: 6, minWidth: 170, fontSize: 14, borderColor: pagamento ? colors.accent : colors.border }]}
            />
          </View>
          <Text style={[typography.label, { marginTop: spacing.xs, color: colors.accent }]}>
            {parcelas > 1 ? "1ª parcela conta" : "Conta"} em {MESES_LONGOS[Number(pagamentoEfetivo.slice(5, 7)) - 1]} (pagamento em {diaMes(pagamentoEfetivo)})
          </Text>
        </View>
      )}

      {!gastoId && (
        <>
          <TouchableOpacity
            onPress={() => setEscolhendoParcelas(!escolhendoParcelas)}
            activeOpacity={0.8}
            style={{
              marginTop: spacing.lg,
              flexDirection: "row",
              alignItems: "center",
              alignSelf: "flex-start",
              gap: spacing.sm,
              borderWidth: 1,
              borderColor: parcelas > 1 ? colors.accent : colors.border,
              backgroundColor: colors.surface,
              borderRadius: 999,
              paddingHorizontal: 14,
              paddingVertical: 8,
            }}
          >
            <Icone nome="repetir" tamanho={16} cor={parcelas > 1 ? colors.accent : colors.textSecondary} />
            <Text style={[typography.body, { fontWeight: "600", color: parcelas > 1 ? colors.accent : colors.textPrimary }]}>
              Parcelamento{parcelas > 1 ? `: ${parcelas}x` : ""}
            </Text>
            <Text style={{ color: colors.textSecondary }}>{escolhendoParcelas ? "▴" : "▾"}</Text>
          </TouchableOpacity>

          {escolhendoParcelas && (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, marginTop: spacing.sm }}>
              {OPCOES_PARCELAS.map((n) => (
                <Chip
                  key={n}
                  rotulo={n === 1 ? "1x (à vista)" : `${n}x`}
                  ativo={parcelas === n && !usarOutro}
                  onPress={() => {
                    setParcelas(n);
                    setUsarOutro(false);
                    setParcelasOutro("");
                    setEscolhendoParcelas(false);
                  }}
                />
              ))}
              <Chip rotulo="Outro" ativo={usarOutro} onPress={() => setUsarOutro(true)} />
            </View>
          )}
          {escolhendoParcelas && usarOutro && (
            <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, marginTop: spacing.sm }}>
              <Text style={typography.body}>Quantas parcelas?</Text>
              <TextInput
                value={parcelasOutro}
                autoFocus
                onChangeText={(t) => {
                  const n = t.replace(/\D/g, "").slice(0, 2);
                  setParcelasOutro(n);
                  const v = parseInt(n, 10);
                  if (v >= 2 && v <= 48) setParcelas(v);
                }}
                placeholder="Ex.: 18"
                placeholderTextColor={colors.textSecondary}
                keyboardType="number-pad"
                style={[estiloInput(), { width: 90, textAlign: "center" }]}
              />
            </View>
          )}

          {parcelas > 1 && centavos > 0 && (
            <View style={{ marginTop: spacing.sm }}>
              <Text style={[typography.label, { color: colors.accent, marginBottom: 4 }]}>
                {parcelas}x de {formatarReais(valorParcela[parcelas - 1] / 100)}
                {" — mês em que cada parcela é paga:"}
              </Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                {valorParcela.map((v, i) => {
                  const ref = somarMeses(pagamentoEfetivo, i);
                  return (
                    <Text key={i} style={[typography.label, { borderWidth: 1, borderColor: colors.border, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 }]}>
                      {i + 1}ª {MESES_CURTOS[Number(ref.slice(5, 7)) - 1]}/{ref.slice(2, 4)} · {formatarReais(v / 100)}
                    </Text>
                  );
                })}
              </View>
            </View>
          )}
        </>
      )}

      {membros.length > 1 && (
        <Secao titulo="QUEM PAGOU">
          {membros.map((m) => (
            <Chip key={m.user_id} rotulo={m.user_id === userId ? `${m.nome} (eu)` : m.nome} ativo={pagoPor === m.user_id} onPress={() => setPagoPor(m.user_id)} />
          ))}
        </Secao>
      )}

      {membros.length > 1 && (
        <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md, marginTop: spacing.lg }}>
          <View style={{ flex: 1 }}>
            <Text style={[typography.body, { fontWeight: "600" }]}>Despesa só minha</Text>
            <Text style={typography.label}>Conta no total do mês, mas fica fora do acerto do casal.</Text>
          </View>
          <Switch value={pessoal} onValueChange={setPessoal} trackColor={{ true: colors.accent, false: colors.border }} />
        </View>
      )}

      {/* Fora do cartão, esta é a data em que o dinheiro sai (define o mês). No cartão, é a data da compra. */}
      <Secao titulo={forma === "credito" ? "DATA DA COMPRA" : "DATA DO PAGAMENTO"}>
        <TextInput
          value={outraData}
          onChangeText={(t) => {
            const m = mascaraData(t);
            setOutraData(m);
            const iso = isoDeTextoBR(m);
            if (iso) setData(iso);
          }}
          placeholder="dd/mm/aaaa"
          placeholderTextColor={colors.textSecondary}
          keyboardType="number-pad"
          maxLength={10}
          selectTextOnFocus
          style={[estiloInput(), { minWidth: 150, fontSize: 16 }]}
        />
        <Text style={typography.label}>{isoDeTextoBR(outraData) ? rotuloDia(isoDeTextoBR(outraData)!) : "complete a data"}</Text>
      </Secao>

      <Botao titulo={parcelas > 1 ? `Salvar ${parcelas} parcelas` : "Salvar"} onPress={salvar} carregando={salvando} style={{ marginTop: spacing.xl }} />
      {gastoId && <Botao titulo="Excluir despesa" variante="link" onPress={excluir} style={{ marginTop: spacing.sm }} />}
      {itensNota.length > 0 && (
        <View style={{ marginTop: spacing.lg }}>
          <ItensDaNota itens={itensNota} />
        </View>
      )}
    </TelaFormulario>
  );
}

function Secao({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <View style={{ marginTop: spacing.lg }}>
      <Text style={[typography.label, { marginBottom: spacing.sm }]}>{titulo}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, alignItems: "center" }}>{children}</View>
    </View>
  );
}

/** Botão quadrado de atalho no topo de "Lançar despesa". */
function Atalho({ icone, titulo, onPress }: { icone: NomeIcone; titulo: string; onPress: () => void }) {
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.8}
      style={{
        flex: 1,
        minHeight: 84,
        alignItems: "center",
        justifyContent: "center",
        padding: spacing.sm,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.surface,
      }}
    >
      <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surfaceAlt, alignItems: "center", justifyContent: "center" }}>
        <Icone nome={icone} tamanho={20} cor={colors.accent} />
      </View>
      <Text style={[typography.label, { color: colors.textPrimary, textAlign: "center", marginTop: 4 }]} numberOfLines={2}>
        {titulo}
      </Text>
    </TouchableOpacity>
  );
}
