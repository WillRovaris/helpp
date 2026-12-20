import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import React, { useEffect, useState } from "react";
import { ScrollView, TouchableOpacity, View } from "react-native";
import { Text } from "../components/Texto";
import { useCasa } from "../casa/CasaContext";
import { Barra } from "../components/ResumoMes";
import { Botao, Cartao, Chip, useEspacoRodape, IconeCategoria } from "../components/ui";
import { useCategorias, useResumoDoMes } from "../data/hooks";
import { tituloGasto } from "../data/tipos";
import { somarPorPrincipal, somarSubcategorias } from "../lib/categorias";
import { formatarReais, hojeISO, MESES } from "../lib/format";
import { calcularAcerto } from "../lib/acerto";
import { nivelLimite } from "../lib/limites";
import { gravarMeta, lerMeta } from "../offline/banco";
import { enviarWhatsApp, textoResumoMes } from "../lib/relatorio";
import { mesAnterior } from "../lib/saldo";
import type { RootStackParamList } from "../navigation/types";
import { BotaoOlho, usePrivacidade } from "../privacidade/PrivacidadeContext";
import { colors, spacing, typography } from "../theme";
import { Icone } from "../components/Icone";

type Props = NativeStackScreenProps<RootStackParamList, "Fechamento">;

const proximoMes = (mes: string) => {
  const [a, m] = mes.split("-").map(Number);
  return m === 12 ? `${a + 1}-01` : `${a}-${String(m + 1).padStart(2, "0")}`;
};

// Fechamento do mês: quanto entrou, quanto saiu, quanto sobrou, onde mais gastou e quem pagou.
// Abre pelo aviso do dia 1 (notificação ou faixa na tela inicial); padrão = mês que acabou.
export function FechamentoScreen({ navigation, route }: Props) {
  const rodape = useEspacoRodape();
  const { mostrarValor } = usePrivacidade();
  const { casa, membros } = useCasa();
  const { categorias } = useCategorias();
  const [mes, setMes] = useState(route.params?.mes ?? mesAnterior(hojeISO().slice(0, 7)));
  const ano = Number(mes.slice(0, 4));
  const m = Number(mes.slice(5, 7)) - 1;
  const r = useResumoDoMes(ano, m);
  const ant = mesAnterior(mes);
  const rAnt = useResumoDoMes(Number(ant.slice(0, 4)), Number(ant.slice(5, 7)) - 1);

  useEffect(() => {
    navigation.setOptions({ headerRight: () => <BotaoOlho tamanho={24} /> });
  }, [navigation]);

  const temEntradas = r.totalEntradas > 0 || r.saldoAnterior !== 0;
  const categoriaPorId = new Map(categorias.map((c) => [c.id, c]));
  const somas = somarPorPrincipal(r.despesas, categorias);
  const porCategoria = [...somas.entries()].sort((a, b) => b[1] - a[1]);
  const maiores = [...r.despesas].sort((a, b) => b.valor - a.valor).slice(0, 5);
  const estourados = porCategoria.filter(([id, soma]) => {
    const lim = id ? categoriaPorId.get(id)?.limite : null;
    return lim ? nivelLimite(soma, lim) === "passou" : false;
  });
  const totalPassou = estourados.reduce((s, [id, soma]) => s + soma - (categoriaPorId.get(id!)?.limite ?? 0), 0);
  // Tabela estreita: valor sem centavos ("R$ 1.913"), respeitando o olho.
  const valorCurto = (v: number) => mostrarValor(Math.round(v)).replace(/,00$/, "");
  const estiloColuna = { width: 74, textAlign: "right" as const };
  // Comparação só faz sentido se o mês anterior tinha lançamentos de verdade (não um mês quase vazio).
  const diffBruto = rAnt.totalDespesas > 0 ? (r.totalDespesas - rAnt.totalDespesas) / rAnt.totalDespesas : null;
  const diff = diffBruto != null && Math.abs(diffBruto) <= 2 ? diffBruto : null;
  const mesAtual = hojeISO().slice(0, 7);
  // Mês que ainda vai vir: mostra o que já está previsto (parcelas, contas fixas, entradas que repetem).
  const futuro = mes > mesAtual;
  const previstos = futuro ? [...r.despesas].sort((x, y) => (x.data < y.data ? -1 : x.data > y.data ? 1 : 0)) : [];
  const semPessoa = r.despesas.filter((g) => !g.pago_por || !membros.some((p) => p.user_id === g.pago_por)).reduce((s, g) => s + g.valor, 0);

  // Acerto do casal: divisão escolhida fica guardada neste celular.
  const chaveDivisao = `divisao_acerto:${casa?.id}`;
  const [divisao, setDivisao] = useState<"metade" | "proporcional">(() => (lerMeta(chaveDivisao) === "proporcional" ? "proporcional" : "metade"));
  function escolherDivisao(d: "metade" | "proporcional") {
    gravarMeta(chaveDivisao, d);
    setDivisao(d);
  }
  // Despesas "só minha" não entram no acerto.
  const totalPessoal = r.despesas.filter((g) => g.pessoal).reduce((s, g) => s + g.valor, 0);
  const entradaDe = (id: string) => r.entradas.filter((e) => e.recebido_por === id).reduce((s, e) => s + e.valor, 0);
  const temEntradasPorPessoa = membros.length === 2 && membros.every((p) => entradaDe(p.user_id) > 0);
  const acerto =
    membros.length === 2 && r.totalDespesas - semPessoa - totalPessoal > 0
      ? calcularAcerto(
          membros.map((p) => ({
            id: p.user_id,
            nome: p.nome,
            pagou: r.despesas.filter((g) => g.pago_por === p.user_id && !g.pessoal).reduce((s, g) => s + g.valor, 0),
            peso: divisao === "proporcional" && temEntradasPorPessoa ? entradaDe(p.user_id) : 1,
          })),
        )
      : null;
  const colunaAcerto = { width: 84, textAlign: "right" as const };

  function compartilhar() {
    if (!casa) return;
    const texto = textoResumoMes({ nomeCasa: casa.nome, ano, mes: m, gastos: r.despesas, categorias, membros, entradas: r.totalEntradas, saldoAnterior: r.saldoAnterior });
    const linhaAcerto = acerto
      ? acerto.transferencia
        ? `\n\n👫 *Acerto:* ${acerto.transferencia.de} deve ${formatarReais(acerto.transferencia.valor)} para ${acerto.transferencia.para}`
        : "\n\n👫 *Acerto:* contas acertadas"
      : "";
    enviarWhatsApp(texto + linhaAcerto);
  }

  return (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: rodape }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <TouchableOpacity onPress={() => setMes(mesAnterior(mes))} style={{ padding: spacing.sm }} accessibilityLabel="Mês anterior">
          <Icone nome="esquerda" tamanho={22} cor={colors.accent} />
        </TouchableOpacity>
        <Text style={[typography.body, { fontWeight: "700", fontSize: 18 }]}>
          {MESES[m]} {ano}
          {mes === mesAtual ? " (até hoje)" : futuro ? " (previsão)" : ""}
        </Text>
        <TouchableOpacity
          onPress={() => setMes(proximoMes(mes))}
          style={{ padding: spacing.sm }}
          accessibilityLabel="Próximo mês"
        >
          <Icone nome="direita" tamanho={22} cor={colors.accent} />
        </TouchableOpacity>
      </View>

      <Cartao>
        {temEntradas ? (
          <>
            <Text style={typography.label}>{futuro ? (r.sobra >= 0 ? "VAI SOBRAR" : "VAI FALTAR") : r.sobra >= 0 ? "SOBROU" : "FALTOU"}</Text>
            <Text style={{ fontSize: 36, fontWeight: "700", color: r.sobra >= 0 ? colors.accent : colors.danger }}>{mostrarValor(Math.abs(r.sobra))}</Text>
          </>
        ) : (
          <>
            <Text style={typography.label}>DESPESAS</Text>
            <Text style={{ fontSize: 36, fontWeight: "700", color: colors.textPrimary }}>{mostrarValor(r.totalDespesas)}</Text>
          </>
        )}
        <View style={{ marginTop: spacing.md, gap: spacing.xs }}>
          {temEntradas && <Linha rotulo="Entradas" valor={mostrarValor(r.totalEntradas)} cor={colors.accent} />}
          {r.saldoAnterior !== 0 && (
            <Linha rotulo={`Sobra de ${MESES[Number(ant.slice(5, 7)) - 1].toLowerCase()}`} valor={`${r.saldoAnterior < 0 ? "−" : "+"}${mostrarValor(Math.abs(r.saldoAnterior))}`} />
          )}
          <Linha rotulo="Despesas" valor={`−${mostrarValor(r.totalDespesas)}`} cor={colors.danger} />
        </View>
        {diff != null && Math.abs(diff) >= 0.01 && (
          <Text style={[typography.label, { marginTop: spacing.sm, color: diff > 0 ? colors.danger : colors.accent }]}>
            {diff > 0 ? "▲" : "▼"} {Math.round(Math.abs(diff) * 100)}% {diff > 0 ? "a mais" : "a menos"} de despesas que {MESES[Number(ant.slice(5, 7)) - 1].toLowerCase()}
          </Text>
        )}
        {!temEntradas && <Text style={[typography.label, { marginTop: spacing.sm }]}>Lance as entradas do mês para ver quanto sobrou.</Text>}
      </Cartao>

      {futuro && (
        <Cartao>
          <Text style={typography.label}>LANÇAMENTOS PREVISTOS ({previstos.length})</Text>
          <Text style={[typography.label, { marginBottom: spacing.sm }]}>Parcelas, contas fixas e compras no cartão que caem neste mês.</Text>
          {previstos.length === 0 ? (
            <Text style={[typography.body, { color: colors.textSecondary }]}>Nada previsto ainda para este mês.</Text>
          ) : (
            previstos.map((g, i) => {
              const c = g.categoria_id ? categoriaPorId.get(g.categoria_id) : undefined;
              return (
                <View key={g.id} style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingVertical: 6, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}>
                  <IconeCategoria categoria={c} tamanho={28} />
                  <View style={{ flex: 1 }}>
                    <Text style={typography.body} numberOfLines={1}>
                      {tituloGasto(g, c?.nome)}
                    </Text>
                    <Text style={typography.label}>
                      {g.data.split("-").reverse().slice(0, 2).join("/")}
                      {g.contaFixa ? " · conta fixa" : g.cartao_id ? " · cartão" : ""}
                    </Text>
                  </View>
                  <Text style={[typography.body, { fontWeight: "600" }]}>{mostrarValor(g.valor)}</Text>
                </View>
              );
            })
          )}
        </Cartao>
      )}

      {estourados.length > 0 && (
        <Cartao>
          <Text style={[typography.label, { color: colors.danger }]}>
            🚨 {estourados.length} {estourados.length === 1 ? "CATEGORIA PASSOU" : "CATEGORIAS PASSARAM"} DO LIMITE
          </Text>
          <Text style={[typography.label, { marginBottom: spacing.sm }]}>Juntas passaram {mostrarValor(totalPassou)}</Text>
          {/* Tabela: categoria | gastou | limite | passou */}
          <View style={{ flexDirection: "row", paddingBottom: spacing.xs, borderBottomWidth: 1, borderBottomColor: colors.border }}>
            <Text style={[typography.label, { flex: 1 }]}>CATEGORIA</Text>
            <Text style={[typography.label, estiloColuna]}>GASTOU</Text>
            <Text style={[typography.label, estiloColuna]}>LIMITE</Text>
            <Text style={[typography.label, estiloColuna]}>PASSOU</Text>
          </View>
          {estourados.map(([id, soma], i) => {
            const c = categoriaPorId.get(id!)!;
            return (
              <View
                key={id}
                style={{ flexDirection: "row", alignItems: "center", paddingVertical: 6, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}
              >
                <View style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <IconeCategoria categoria={c} tamanho={24} />
                  <Text style={[typography.body, { flexShrink: 1, fontSize: 14 }]} numberOfLines={1}>
                    {c.nome}
                  </Text>
                </View>
                <Text style={[typography.body, estiloColuna, { fontSize: 13 }]}>{valorCurto(soma)}</Text>
                <Text style={[typography.body, estiloColuna, { fontSize: 13, color: colors.textSecondary }]}>{valorCurto(c.limite!)}</Text>
                <Text style={[typography.body, estiloColuna, { fontSize: 13, fontWeight: "700", color: colors.danger }]}>+{valorCurto(soma - c.limite!)}</Text>
              </View>
            );
          })}
        </Cartao>
      )}

      {porCategoria.length > 0 && (
        <Cartao>
          <Text style={[typography.label, { marginBottom: spacing.sm }]}>ONDE MAIS GASTOU</Text>
          {porCategoria.slice(0, 6).map(([id, soma]) => {
            const c = id ? categoriaPorId.get(id) : undefined;
            const subs = id ? somarSubcategorias(r.despesas, categorias, id) : [];
            return (
              <View key={id ?? "sem"} style={{ paddingVertical: spacing.xs }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, flexShrink: 1 }}>
                    <IconeCategoria categoria={c} tamanho={28} />
                    <Text style={typography.body} numberOfLines={1}>
                      {c?.nome ?? "Sem categoria"}
                    </Text>
                  </View>
                  <Text style={typography.body}>
                    <Text style={{ fontWeight: "600" }}>{mostrarValor(soma)}</Text>
                    <Text style={typography.label}>  {Math.round((soma / r.totalDespesas) * 100)}%</Text>
                  </Text>
                </View>
                <Barra fracao={soma / porCategoria[0][1]} cor={c?.cor ?? colors.textSecondary} />
                {subs.length > 0 && <Text style={[typography.label, { marginTop: 4 }]}>{subs.map((s) => `${s.nome} ${mostrarValor(s.total)}`).join(" · ")}</Text>}
              </View>
            );
          })}
        </Cartao>
      )}

      {maiores.length > 0 && (
        <Cartao>
          <Text style={[typography.label, { marginBottom: spacing.sm }]}>MAIORES DESPESAS</Text>
          {maiores.map((g) => {
            const c = g.categoria_id ? categoriaPorId.get(g.categoria_id) : undefined;
            return (
              <View key={g.id} style={{ flexDirection: "row", alignItems: "center", paddingVertical: spacing.xs }}>
                <IconeCategoria categoria={c} style={{ marginRight: spacing.sm }} />
                <Text style={[typography.body, { flex: 1 }]} numberOfLines={1}>
                  {tituloGasto(g, c?.nome)}
                </Text>
                <Text style={[typography.body, { fontWeight: "600" }]}>{mostrarValor(g.valor)}</Text>
              </View>
            );
          })}
        </Cartao>
      )}

      {acerto && (
        <Cartao>
          <Text style={typography.label}>ACERTO DO CASAL</Text>
          <Text style={[typography.label, { marginBottom: spacing.sm }]}>Quanto cada um pagou das despesas e quanto seria a parte de cada um.</Text>
          <View style={{ flexDirection: "row", gap: spacing.sm, marginBottom: spacing.md }}>
            <Chip rotulo="½ Meio a meio" ativo={divisao === "metade"} onPress={() => escolherDivisao("metade")} />
            <Chip rotulo="Pelas entradas" ativo={divisao === "proporcional"} onPress={() => escolherDivisao("proporcional")} />
          </View>
          {divisao === "proporcional" && !temEntradasPorPessoa && (
            <Text style={[typography.label, { marginBottom: spacing.sm, color: colors.warning }]}>
              Lance as entradas com &quot;quem recebeu&quot; para dividir pela renda de cada um. Por enquanto fica meio a meio.
            </Text>
          )}
          {/* Tabela: pessoa | pagou | parte | diferença */}
          <View style={{ flexDirection: "row", paddingBottom: spacing.xs, borderBottomWidth: 1, borderBottomColor: colors.border }}>
            <Text style={[typography.label, { flex: 1 }]}>PESSOA</Text>
            <Text style={[typography.label, colunaAcerto]}>PAGOU</Text>
            <Text style={[typography.label, colunaAcerto]}>PARTE</Text>
          </View>
          {acerto.pessoas.map((p) => (
            <View key={p.id} style={{ flexDirection: "row", alignItems: "center", paddingVertical: 6 }}>
              <Text style={[typography.body, { flex: 1 }]} numberOfLines={1}>
                👤 {p.nome} <Text style={typography.label}>({Math.round(p.percentual * 100)}%)</Text>
              </Text>
              <Text style={[typography.body, colunaAcerto, { fontSize: 14 }]}>{valorCurto(p.pagou)}</Text>
              <Text style={[typography.body, colunaAcerto, { fontSize: 14, color: colors.textSecondary }]}>{valorCurto(p.parte)}</Text>
            </View>
          ))}
          <View style={{ marginTop: spacing.sm, padding: spacing.md, borderRadius: 12, backgroundColor: colors.background }}>
            {acerto.transferencia ? (
              <Text style={[typography.body, { fontWeight: "700", textAlign: "center" }]}>
                💸 {acerto.transferencia.de} deve {mostrarValor(acerto.transferencia.valor)} para {acerto.transferencia.para}
              </Text>
            ) : (
              <Text style={[typography.body, { fontWeight: "700", textAlign: "center", color: colors.accent }]}>Contas acertadas: cada um pagou a sua parte</Text>
            )}
          </View>
          {totalPessoal > 0 && (
            <Text style={[typography.label, { marginTop: spacing.sm }]}>Fora da conta: {mostrarValor(totalPessoal)} em despesas &quot;só minha&quot; (👤).</Text>
          )}
          {semPessoa > 0 && (
            <Text style={[typography.label, { marginTop: spacing.sm }]}>
              Fora da conta: {mostrarValor(semPessoa)} sem &quot;quem pagou&quot; (contas fixas em aberto sem responsável).
            </Text>
          )}
        </Cartao>
      )}

      <Botao titulo="Enviar resumo no WhatsApp" variante="secundario" onPress={compartilhar} />
    </ScrollView>
  );
}

function Linha({ rotulo, valor, cor }: { rotulo: string; valor: string; cor?: string }) {
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
      <Text style={typography.body}>{rotulo}</Text>
      <Text style={[typography.body, { fontWeight: "600", color: cor ?? colors.textPrimary }]}>{valor}</Text>
    </View>
  );
}
