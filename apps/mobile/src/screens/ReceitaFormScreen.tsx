import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import React, { useEffect, useState } from "react";
import { Alert, Modal, Pressable, Switch, TouchableOpacity, View } from "react-native";
import { Text, TextInput } from "../components/Texto";
import { useAuth } from "../auth/AuthContext";
import { useCasa } from "../casa/CasaContext";
import { Botao, Chip, estiloInput, TelaFormulario } from "../components/ui";
import { tipoReceita, TIPOS_RECEITA } from "../data/tipos";
import { centavosDoTexto, formatarReais, hojeISO, isoDeTextoBR, MESES, mascaraData, rotuloDia } from "../lib/format";
import { mesAnterior, valorNoMes } from "../lib/saldo";
import { obter } from "../offline/banco";
import { atualizar, excluir, inserir } from "../offline/repo";
import { descartarDetectados } from "../data/detectados";
import type { RootStackParamList } from "../navigation/types";
import { colors, spacing, typography } from "../theme";
import { ICONES } from "../components/Icone";

type Props = NativeStackScreenProps<RootStackParamList, "ReceitaForm">;

const nomeMes = (mes: string) => `${MESES[Number(mes.slice(5, 7)) - 1].toLowerCase()}`;

// Lançar (ou editar) uma entrada de dinheiro. O tipo é escolhido tocando no ícone.
// "Repete todo mês" (ex.: salário) vale do mês da data em diante. "Valor varia todo mês" (renda sem salário
// fixo) permite corrigir o valor de um mês só; o aviso de despesas acima das entradas abre aqui com soEsteMes.
export function ReceitaFormScreen({ navigation, route }: Props) {
  const { receitaId } = route.params;
  const { userId } = useAuth();
  const { casa, membros } = useCasa();
  const existente = receitaId ? obter("receitas", receitaId) : undefined;
  // Mês que a pessoa estava vendo (para editar uma recorrente "daqui para frente").
  const mesVisto = route.params.mes ?? hojeISO().slice(0, 7);
  const preencher = existente ? undefined : route.params.preencher;
  const dataInicial = existente?.data ?? preencher?.data ?? (mesVisto === hojeISO().slice(0, 7) ? hojeISO() : `${mesVisto}-01`);

  const ajustes: Record<string, number> = (existente?.ajustes as Record<string, number> | null) ?? {};
  const valorDeSempre = existente ? Number(existente.valor) : 0;
  const ajusteDoMes = existente?.recorrente ? ajustes[mesVisto] : undefined;
  const [centavos, setCentavos] = useState(existente ? Math.round((existente.recorrente ? valorNoMes({ valor: valorDeSempre, ajustes }, mesVisto) : valorDeSempre) * 100) : Math.round((preencher?.valor ?? 0) * 100));
  const [variavel, setVariavel] = useState<boolean>(!!existente?.variavel);
  const [tipo, setTipo] = useState<string>(existente?.tipo ?? (preencher ? "outro" : "salario"));
  const [descricao, setDescricao] = useState<string>(existente?.descricao ?? preencher?.descricao ?? "");
  const [recebidoPor, setRecebidoPor] = useState<string | null>(existente ? existente.recebido_por : userId);
  const [recorrente, setRecorrente] = useState<boolean>(existente ? !!existente.recorrente : !preencher);
  const [textoData, setTextoData] = useState(dataInicial.split("-").reverse().join("/"));
  const [escolhendoTipo, setEscolhendoTipo] = useState(false);

  useEffect(() => {
    navigation.setOptions({ title: receitaId ? "Editar entrada" : "Lançar entrada" });
  }, [navigation, receitaId]);

  const t = tipoReceita(tipo);
  const data = isoDeTextoBR(textoData);
  // Recorrente que começou antes do mês visto: mudança pode valer só daqui para frente.
  const comecouAntes = !!existente?.recorrente && existente.data.slice(0, 7) < mesVisto;
  // Ao editar uma entrada que repete: a mudança vale só para o mês visto, daqui em diante ou para todos os meses.
  const [alcance, setAlcance] = useState<"mes" | "diante" | "todos">(
    route.params.soEsteMes || existente?.variavel || ajusteDoMes != null ? "mes" : comecouAntes ? "diante" : "todos",
  );

  function escolherTipo(valor: string) {
    setTipo(valor);
    // salário costuma repetir; o resto, não
    if (!receitaId) setRecorrente(valor === "salario");
    setEscolhendoTipo(false);
  }

  function salvar() {
    if (!casa) return;
    if (centavos <= 0) return Alert.alert("Valor", "Digite quanto entrou.");
    if (!data) return Alert.alert("Data", "Complete a data (dd/mm/aaaa).");
    const dados = {
      valor: centavos / 100,
      tipo,
      descricao: descricao.trim() || null,
      data,
      recebido_por: recebidoPor,
      recorrente,
      ate: recorrente ? (existente?.ate ?? null) : null,
      variavel: recorrente && variavel,
    };
    if (!existente) {
      inserir("receitas", { ...dados, casa_id: casa.id, created_by: userId });
      if (route.params.detectadoId) descartarDetectados([route.params.detectadoId]);
      return navigation.goBack();
    }
    if (existente.recorrente && recorrente && alcance === "mes") {
      // Só o valor deste mês muda; os outros meses continuam com o valor de sempre. Tipo, descrição e
      // quem recebeu não dependem do mês, então valem para todos.
      const novos = { ...ajustes, [mesVisto]: centavos / 100 };
      if (centavos / 100 === valorDeSempre) delete novos[mesVisto];
      atualizar("receitas", existente.id, { ajustes: novos, variavel, tipo, descricao: dados.descricao, recebido_por: recebidoPor });
      return navigation.goBack();
    }
    if (existente.recorrente && alcance === "diante" && comecouAntes) {
      // a antiga para no mês anterior; a nova começa no mês visto (levando os ajustes dali em diante)
      const futuros = Object.fromEntries(Object.entries(ajustes).filter(([m]) => m >= mesVisto));
      atualizar("receitas", existente.id, { ate: mesAnterior(mesVisto) });
      inserir("receitas", { ...dados, data: `${mesVisto}-01`, ajustes: futuros, casa_id: casa.id, created_by: userId });
      return navigation.goBack();
    }
    atualizar("receitas", existente.id, dados);
    navigation.goBack();
  }

  function apagar() {
    if (!existente) return;
    if (comecouAntes) {
      return Alert.alert("Parar esta entrada?", `Ela repete todo mês desde ${nomeMes(existente.data)}.`, [
        { text: "Cancelar", style: "cancel" },
        {
          text: `Parar a partir de ${nomeMes(mesVisto)}`,
          onPress: () => {
            atualizar("receitas", existente.id, { ate: mesAnterior(mesVisto) });
            navigation.goBack();
          },
        },
        {
          text: "Apagar de todos os meses",
          style: "destructive",
          onPress: () => {
            excluir("receitas", [existente.id]);
            navigation.goBack();
          },
        },
      ]);
    }
    Alert.alert("Excluir entrada?", "Essa ação não pode ser desfeita.", [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Excluir",
        style: "destructive",
        onPress: () => {
          excluir("receitas", [existente.id]);
          navigation.goBack();
        },
      },
    ]);
  }

  return (
    <TelaFormulario>
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
        <TouchableOpacity
          onPress={() => setEscolhendoTipo(true)}
          accessibilityLabel="Escolher tipo de entrada"
          style={{ alignItems: "center", justifyContent: "center", width: 72, height: 72, borderRadius: 36, borderWidth: 2, borderColor: colors.accent, backgroundColor: colors.surface }}
        >
          <Text style={{ fontSize: 34 }}>{t.emoji}</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => setEscolhendoTipo(true)} style={{ flex: 1 }}>
          <Text style={typography.label}>TIPO DE ENTRADA</Text>
          <Text style={[typography.body, { fontWeight: "700", fontSize: 18 }]}>{t.nome} ▾</Text>
        </TouchableOpacity>
      </View>

      <View style={{ marginTop: spacing.lg, backgroundColor: colors.surface, borderRadius: 18, borderWidth: 1, borderColor: colors.border, paddingVertical: spacing.md, paddingHorizontal: spacing.md, alignItems: "center" }}>
        <Text style={typography.label}>Quanto entrou?</Text>
        <TextInput
          value={formatarReais(centavos / 100)}
          onChangeText={(x) => setCentavos(centavosDoTexto(x))}
          keyboardType="number-pad"
          autoFocus={!receitaId}
          style={{ fontSize: 40, fontWeight: "700", color: colors.accent, paddingVertical: spacing.xs, textAlign: "center", alignSelf: "stretch", letterSpacing: -0.5 }}
        />
      </View>

      {/* Pedido do dono (09/12): escolha bem visível entre entrada só deste mês e entrada que repete. */}
      {/* Entrada que já repete não troca aqui (apagaria os outros meses): para parar, "Excluir entrada" → "Parar a partir de". */}
      {!existente?.recorrente && (
        <>
          <Secao titulo="ESSA ENTRADA VALE">
            <Chip rotulo={`Só em ${data ? nomeMes(data) : "este mês"}`} desenho={ICONES.calendario} ativo={!recorrente} onPress={() => setRecorrente(false)} />
            <Chip rotulo="Todo mês" desenho={ICONES.repetir} ativo={recorrente} onPress={() => setRecorrente(true)} />
          </Secao>
          <Text style={[typography.label, { marginTop: spacing.xs }]}>
            {recorrente ? `Entra sozinha todo mês a partir de ${data ? nomeMes(data) : "…"}.` : "Conta só neste mês; nos outros meses não aparece."}
          </Text>
        </>
      )}

      <Text style={[typography.label, { marginTop: spacing.lg, marginBottom: spacing.sm }]}>DESCRIÇÃO (OPCIONAL)</Text>
      <TextInput value={descricao} onChangeText={setDescricao} placeholder="Ex.: Empresa, cliente, serviço" placeholderTextColor={colors.textSecondary} style={estiloInput()} />

      {membros.length > 1 && (
        <Secao titulo="QUEM RECEBEU">
          {membros.map((m) => (
            <Chip key={m.user_id} rotulo={m.user_id === userId ? `${m.nome} (eu)` : m.nome} ativo={recebidoPor === m.user_id} onPress={() => setRecebidoPor(m.user_id)} />
          ))}
        </Secao>
      )}

      <Secao titulo="DATA DA ENTRADA">
        <TextInput
          value={textoData}
          onChangeText={(x) => setTextoData(mascaraData(x))}
          placeholder="dd/mm/aaaa"
          placeholderTextColor={colors.textSecondary}
          keyboardType="number-pad"
          maxLength={10}
          selectTextOnFocus
          style={[estiloInput(), { minWidth: 150, fontSize: 16 }]}
        />
        <Text style={typography.label}>{data ? rotuloDia(data) : "complete a data"}</Text>
      </Secao>

      {recorrente && (
        <View style={{ flexDirection: "row", alignItems: "center", marginTop: spacing.md }}>
          <View style={{ flex: 1 }}>
            <Text style={[typography.body, { fontWeight: "600" }]}>Valor varia todo mês</Text>
            <Text style={typography.label}>Para quem não tem salário fixo: quando as despesas passarem das entradas, o app pergunta se esta renda foi maior.</Text>
          </View>
          <Switch value={variavel} onValueChange={setVariavel} trackColor={{ true: colors.accent, false: colors.border }} />
        </View>
      )}

      {!!existente?.recorrente && recorrente && (
        <Secao titulo="ESSA MUDANÇA VALE PARA">
          <Chip rotulo={`Só ${nomeMes(mesVisto)}`} ativo={alcance === "mes"} onPress={() => setAlcance("mes")} />
          {comecouAntes && <Chip rotulo={`De ${nomeMes(mesVisto)} em diante`} ativo={alcance === "diante"} onPress={() => setAlcance("diante")} />}
          <Chip rotulo="Todos os meses" ativo={alcance === "todos"} onPress={() => setAlcance("todos")} />
        </Secao>
      )}
      {!!existente?.recorrente && recorrente && alcance === "mes" && (
        <Text style={[typography.label, { marginTop: spacing.xs }]}>
          Só o valor muda em {nomeMes(mesVisto)}. Nos outros meses continua {formatarReais(valorDeSempre)}.
        </Text>
      )}
      {ajusteDoMes != null && (
        <TouchableOpacity
          onPress={() => {
            const novos = { ...ajustes };
            delete novos[mesVisto];
            atualizar("receitas", existente!.id, { ajustes: novos });
            navigation.goBack();
          }}
          style={{ marginTop: spacing.sm }}
        >
          <Text style={[typography.label, { color: colors.accent, fontWeight: "700" }]}>Usar o valor de sempre ({formatarReais(valorDeSempre)}) em {nomeMes(mesVisto)}</Text>
        </TouchableOpacity>
      )}

      <Botao titulo="Salvar" onPress={salvar} style={{ marginTop: spacing.xl }} />
      {existente && <Botao titulo="Excluir entrada" variante="link" onPress={apagar} style={{ marginTop: spacing.sm }} />}

      <Modal visible={escolhendoTipo} transparent animationType="fade" onRequestClose={() => setEscolhendoTipo(false)}>
        <Pressable onPress={() => setEscolhendoTipo(false)} style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "center", padding: spacing.lg }}>
          <Pressable style={{ backgroundColor: colors.background, borderRadius: 16, padding: spacing.md }}>
            <Text style={[typography.label, { marginBottom: spacing.md, textAlign: "center" }]}>QUE TIPO DE ENTRADA É ESSA?</Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: spacing.sm }}>
              {TIPOS_RECEITA.map((op) => (
                <TouchableOpacity
                  key={op.valor}
                  onPress={() => escolherTipo(op.valor)}
                  style={{
                    width: "31%",
                    alignItems: "center",
                    paddingVertical: spacing.sm,
                    borderRadius: 12,
                    borderWidth: 1,
                    borderColor: op.valor === tipo ? colors.accent : colors.border,
                    backgroundColor: colors.surface,
                  }}
                >
                  <Text style={{ fontSize: 28 }}>{op.emoji}</Text>
                  <Text style={[typography.label, { color: colors.textPrimary, textAlign: "center", marginTop: 2 }]} numberOfLines={2}>
                    {op.nome}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </Pressable>
        </Pressable>
      </Modal>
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
