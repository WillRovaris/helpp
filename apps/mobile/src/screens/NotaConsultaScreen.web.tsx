// Versão Web: a consulta da nota abre o site da SEFAZ dentro do app (WebView), que só existe no celular.
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import React from "react";
import { SoNoCelular } from "../components/SoNoCelular";
import type { RootStackParamList } from "../navigation/types";

type Props = NativeStackScreenProps<RootStackParamList, "NotaConsulta">;

export function NotaConsultaScreen({ navigation }: Props) {
  return <SoNoCelular oQue="Ler a nota fiscal" aoVoltar={() => navigation.goBack()} />;
}
