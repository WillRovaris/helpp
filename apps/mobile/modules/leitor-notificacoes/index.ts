// Leitor das notificações dos bancos (só Android, a partir do APK 1.5.0).
// No navegador ou num APK sem o módulo, tudo responde "não disponível" em vez de quebrar.
import { requireOptionalNativeModule } from "expo-modules-core";
import { Platform } from "react-native";

interface Nativo {
  temPermissao(): boolean;
  abrirConfiguracao(): void;
  abrirInfoDoApp(): void;
  lerPendentes(): string;
  removerPendentes(ids: string[]): void;
}

const nativo = Platform.OS === "android" ? requireOptionalNativeModule<Nativo>("LeitorNotificacoes") : null;

export interface NotificacaoBanco {
  id: string;
  /** Pacote do app que avisou, ex.: "com.nu.production". */
  app: string;
  titulo: string;
  texto: string;
  /** Quando chegou (milissegundos). */
  quando: number;
}

export const leitorDisponivel = !!nativo;

export function temPermissao(): boolean {
  try {
    return !!nativo?.temPermissao();
  } catch {
    return false;
  }
}

export function abrirConfiguracao() {
  nativo?.abrirConfiguracao();
}

export function abrirInfoDoApp() {
  nativo?.abrirInfoDoApp();
}

export function lerPendentes(): NotificacaoBanco[] {
  try {
    return nativo ? (JSON.parse(nativo.lerPendentes()) as NotificacaoBanco[]) : [];
  } catch {
    return [];
  }
}

export function removerPendentes(ids: string[]) {
  if (ids.length) nativo?.removerPendentes(ids);
}
