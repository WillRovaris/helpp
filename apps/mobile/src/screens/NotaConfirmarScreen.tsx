import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import React, { useEffect, useState } from "react";
import { Alert, ScrollView, TouchableOpacity, View } from "react-native";
import { Text } from "../components/Texto";
import { useAuth } from "../auth/AuthContext";
import { useCasa } from "../casa/CasaContext";
import { Botao, Cartao, Chip, useEspacoRodape } from "../components/ui";
import { useCartoes, useCategorias } from "../data/hooks";
import { FORMAS_PAGAMENTO, type FormaPagamento } from "../data/tipos";
import { SeletorCategoria } from "../components/SeletorCategoria";
import { chaveDoQr } from "../fiscal/nfce";
import { casarListaComNota } from "../lib/compras";
import { formatarReais, hojeISO, rotuloDia } from "../lib/format";
import { linhas } from "../offline/banco";
import { atualizar, inserir, inserirVarios } from "../offline/repo";
import type { RootStackParamList } from "../navigation/types";
import { colors, spacing, typography } from "../theme";
import { ICONES } from "../components/Icone";

type Props = NativeStackScreenProps<RootStackParamList, "NotaConfirmar">;

// Nota lida: a pessoa confere, escolhe categoria e como pagou, e salva.
// Grava a nota + itens e cria o gasto com o total, ligado à nota.
// Itens podem ser tirados (ex.: algo comprado para outra finalidade, como os doces):
// a despesa fica só com o que sobrou.
export function NotaConfirmarScreen({ navigation, route }: Props) {
  const rodape = useEspacoRodape();
  const { qr, nota } = route.params;
  const { userId } = useAuth();
  const { casa, membros } = useCasa();
  const { categorias } = useCategorias();
  const { cartoes } = useCartoes();

  const [categoriaId, setCategoriaId] = useState<string | null>(null);
  const [forma, setForma] = useState<FormaPagamento>("pix");
  const [cartaoId, setCartaoId] = useState<string | null>(null);
  const [pagoPor, setPagoPor] = useState<string | null>(userId);
  const [salvando, setSalvando] = useState(false);
  /** Índices dos itens tirados da despesa. */
  const [removidos, setRemovidos] = useState<Set<number>>(new Set());

  const itensMantidos = nota.itens.filter((_, i) => !removidos.has(i));
  const valorRemovido = nota.itens.reduce((s, item, i) => (removidos.has(i) ? s + item.valorTotal : s), 0);
  // Total da nota já vem com descontos; tira só o valor dos itens removidos.
  const totalDespesa = Math.max(0, Math.round((nota.total - valorRemovido) * 100) / 100);

  function alternarItem(i: number) {
    setRemovidos((atual) => {
      const novo = new Set(atual);
      if (novo.has(i)) novo.delete(i);
      else novo.add(i);
      return novo;
    });
  }

  // Nota fiscal quase sempre é mercado: já deixa marcado.
  useEffect(() => {
    if (!categoriaId && categorias.length) setCategoriaId((categorias.find((c) => c.icone === "cart") ?? categorias[0]).id);
  }, [categorias, categoriaId]);

  useEffect(() => {
    if (forma === "credito" && !cartaoId && cartoes.length === 1) setCartaoId(cartoes[0].id);
  }, [forma, cartoes, cartaoId]);

  const data = nota.dataCompra ? nota.dataCompra.slice(0, 10) : hojeISO();

  async function salvar() {
    if (!casa) return;
    const chave = chaveDoQr(qr);
    if (!chave) return Alert.alert("Erro", "Chave da nota não encontrada no QR Code.");
    if (itensMantidos.length === 0 || totalDespesa <= 0) return Alert.alert("Nenhum item", "Deixe pelo menos um item na despesa.");
    if (forma === "credito" && !cartaoId) {
      return Alert.alert("Cartão", cartoes.length ? "Escolha qual cartão foi usado." : "Cadastre um cartão primeiro (tela inicial → Cartões).");
    }

    // Nota já lida antes (por este ou pelo outro celular)?
    const jaLida = linhas("notas").find((n) => n.casa_id === casa.id && n.chave_acesso === chave);
    if (jaLida) {
      // Ficou sem os itens (problema da versão 1.3.0): recoloca só os itens, sem duplicar a despesa.
      if (!linhas("nota_itens").some((i) => i.nota_id === jaLida.id)) {
        inserirVarios(
          "nota_itens",
          itensMantidos.map((i) => ({
            nota_id: jaLida.id,
            casa_id: casa.id,
            nome: i.nome,
            quantidade: i.quantidade,
            valor_unitario: i.valorUnitario,
            valor_total: i.valorTotal,
          })),
        );
        return Alert.alert("Itens recuperados", `Essa nota já estava lançada, mas sem a lista do que foi comprado. Os ${itensMantidos.length} itens foram recolocados.`, [
          { text: "OK", onPress: () => navigation.popToTop() },
        ]);
      }
      return Alert.alert("Nota já lançada", "Essa nota fiscal já foi registrada antes.", [{ text: "OK", onPress: () => navigation.popToTop() }]);
    }

    setSalvando(true);
    try {
      // Grava no celular (nota, itens e despesa) e sobe tudo na próxima sincronização, nessa ordem.
      const notaRow = inserir("notas", {
        casa_id: casa.id,
        chave_acesso: chave,
        estabelecimento: nota.estabelecimento,
        cnpj: nota.cnpj || null,
        endereco: nota.endereco || null,
        total: nota.total,
        // A página da SEFAZ mostra horário de Brasília (sem fuso no texto).
        data_compra: nota.dataCompra ? `${nota.dataCompra}-03:00` : null,
        created_by: userId,
      });
      const itensSalvos = inserirVarios(
        "nota_itens",
        itensMantidos.map((i) => ({
          nota_id: notaRow.id,
          casa_id: casa.id,
          nome: i.nome,
          quantidade: i.quantidade,
          valor_unitario: i.valorUnitario,
          valor_total: i.valorTotal,
        })),
      );
      inserir("gastos", {
        casa_id: casa.id,
        valor: totalDespesa,
        data,
        descricao: nota.estabelecimento,
        categoria_id: categoriaId,
        forma_pagamento: forma,
        cartao_id: forma === "credito" ? cartaoId : null,
        pago_por: pagoPor,
        nota_id: notaRow.id,
      });

      // O que estava na lista de compras e veio nesta nota sai da lista e vai para "Compras do mês".
      const pares = casarListaComNota(
        linhas("lista_compras").filter((i) => i.casa_id === casa.id && !i.comprado) as { id: string; nome: string }[],
        itensSalvos as { id: string; nome: string }[],
      );
      for (const { lista, nota: item } of pares) atualizar("lista_compras", lista.id, { comprado: true, comprado_em: data, nota_item_id: item.id });

      navigation.popToTop();
      if (pares.length) {
        const nomes = pares.map((p) => `• ${p.lista.nome} (${p.nota.nome})`).join("\n");
        Alert.alert(`🛒 ${pares.length} ${pares.length === 1 ? "item saiu" : "itens saíram"} da lista de compras`, `Marcado como comprado:\n${nomes}`, [
          {
            text: "Desfazer",
            onPress: () => pares.forEach((p) => atualizar("lista_compras", p.lista.id, { comprado: false, comprado_em: null, nota_item_id: null })),
          },
          { text: "OK" },
        ]);
      }
    } finally {
      setSalvando(false);
    }
  }

  return (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: rodape }}>
      <Cartao>
        <Text style={[typography.body, { fontWeight: "700" }]}>{nota.estabelecimento}</Text>
        <Text style={typography.label}>{rotuloDia(data)}{nota.endereco ? ` · ${nota.endereco}` : ""}</Text>
        <Text style={{ fontSize: 32, fontWeight: "700", color: colors.textPrimary, marginTop: spacing.sm }}>{formatarReais(totalDespesa)}</Text>
        <Text style={typography.label}>
          {itensMantidos.length} {itensMantidos.length === 1 ? "item" : "itens"}
          {removidos.size > 0 ? ` · ${removidos.size} tirado${removidos.size > 1 ? "s" : ""} (${formatarReais(valorRemovido)}) · nota completa ${formatarReais(nota.total)}` : ""}
        </Text>
      </Cartao>

      <Secao titulo="CATEGORIA">
        <SeletorCategoria categorias={categorias} valor={categoriaId} onMudar={setCategoriaId} />
      </Secao>

      <Secao titulo="COMO PAGOU">
        {FORMAS_PAGAMENTO.map((f) => (
          <Chip key={f.valor} rotulo={f.rotulo} ativo={forma === f.valor} onPress={() => setForma(f.valor)} />
        ))}
      </Secao>

      {forma === "credito" && (
        <Secao titulo="CARTÃO">
          {cartoes.length === 0 ? (
            <Botao titulo="+ Cadastrar cartão" variante="secundario" onPress={() => navigation.navigate("CartaoForm", {})} />
          ) : (
            cartoes.map((c) => <Chip key={c.id} rotulo={c.nome} desenho={ICONES.cartao} ativo={cartaoId === c.id} onPress={() => setCartaoId(c.id)} />)
          )}
        </Secao>
      )}

      {membros.length > 1 && (
        <Secao titulo="QUEM PAGOU">
          {membros.map((m) => (
            <Chip key={m.user_id} rotulo={m.user_id === userId ? `${m.nome} (eu)` : m.nome} ativo={pagoPor === m.user_id} onPress={() => setPagoPor(m.user_id)} />
          ))}
        </Secao>
      )}

      <ItensDaNota itens={nota.itens} removidos={removidos} onAlternar={alternarItem} />

      <Botao titulo={`Salvar despesa · ${formatarReais(totalDespesa)}`} onPress={salvar} carregando={salvando} />
    </ScrollView>
  );
}

/** Lista de itens da nota. Com `onAlternar`, cada item ganha um botão para tirar/voltar da despesa. */
export function ItensDaNota({
  itens,
  removidos,
  onAlternar,
}: {
  itens: { nome: string; quantidade: number; valorTotal: number }[];
  removidos?: Set<number>;
  onAlternar?: (indice: number) => void;
}) {
  return (
    <Cartao style={{ paddingVertical: spacing.xs }}>
      <Text style={[typography.label, { paddingVertical: spacing.sm }]}>
        ITENS DA NOTA{onAlternar ? " · toque no ✕ para tirar da despesa" : ""}
      </Text>
      {itens.map((i, idx) => {
        const tirado = removidos?.has(idx) ?? false;
        return (
          <View key={idx} style={{ flexDirection: "row", alignItems: "center", paddingVertical: 6, borderTopWidth: 1, borderTopColor: colors.border, opacity: tirado ? 0.45 : 1 }}>
            <Text style={[typography.body, { flex: 1, fontSize: 14, textDecorationLine: tirado ? "line-through" : "none" }]} numberOfLines={2}>
              {i.quantidade !== 1 ? `${String(i.quantidade).replace(".", ",")} × ` : ""}
              {i.nome}
            </Text>
            <Text style={[typography.body, { fontSize: 14, marginLeft: spacing.sm, textDecorationLine: tirado ? "line-through" : "none" }]}>{formatarReais(i.valorTotal)}</Text>
            {onAlternar && (
              <TouchableOpacity
                onPress={() => onAlternar(idx)}
                accessibilityLabel={tirado ? "Voltar item para a despesa" : "Tirar item da despesa"}
                style={{ marginLeft: spacing.sm, width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: tirado ? colors.accent : colors.danger }}
              >
                <Text style={{ color: tirado ? colors.accent : colors.danger, fontWeight: "700" }}>{tirado ? "↺" : "✕"}</Text>
              </TouchableOpacity>
            )}
          </View>
        );
      })}
    </Cartao>
  );
}

function Secao({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <View>
      <Text style={[typography.label, { marginBottom: spacing.sm }]}>{titulo}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>{children}</View>
    </View>
  );
}
