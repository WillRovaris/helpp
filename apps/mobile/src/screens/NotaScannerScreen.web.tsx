// Versão Web: ler o QR da nota fiscal precisa da câmera e do site da SEFAZ dentro do app (só no celular).
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import React from "react";
import { SoNoCelular } from "../components/SoNoCelular";
import type { RootStackParamList } from "../navigation/types";

type Props = NativeStackScreenProps<RootStackParamList, "NotaScanner">;

export function NotaScannerScreen({ navigation }: Props) {
  return <SoNoCelular oQue="Ler a nota fiscal" aoVoltar={() => navigation.goBack()} />;
}
