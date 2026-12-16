import React, { useEffect, useState } from "react";
import { ActivityIndicator, Platform, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AuthProvider } from "./src/auth/AuthContext";
import { CasaProvider } from "./src/casa/CasaContext";
import { AlertaWeb } from "./src/components/AlertaWeb";
import { RootNavigator } from "./src/navigation/RootNavigator";
import { prepararArmazem } from "./src/offline/banco";
import { SincronizacaoProvider } from "./src/offline/SincronizacaoContext";
import { PrivacidadeProvider } from "./src/privacidade/PrivacidadeContext";
import { TemaProvider, useTema } from "./src/tema/TemaContext";
import { colors } from "./src/theme";

const WEB = Platform.OS === "web";

/** No computador, o app fica centralizado com largura de celular grande/tablet; as laterais seguem o tema. */
function MolduraWeb({ children }: { children: React.ReactNode }) {
  useTema(); // redesenha quando o tema (claro/escuro) muda
  if (!WEB) return <>{children}</>;
  return (
    <View style={{ flex: 1, alignItems: "center", backgroundColor: colors.surface }}>
      <View style={{ flex: 1, width: "100%", maxWidth: 640, borderLeftWidth: 1, borderRightWidth: 1, borderColor: colors.border }}>{children}</View>
    </View>
  );
}

export default function App() {
  // Versão Web: a cópia local (IndexedDB do navegador) precisa carregar antes de qualquer tela ler dados.
  // No celular o SQLite abre na hora.
  const [pronto, setPronto] = useState(!WEB);
  useEffect(() => {
    if (WEB) prepararArmazem().finally(() => setPronto(true));
  }, []);

  if (!pronto) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <AuthProvider>
        <CasaProvider>
          <SincronizacaoProvider>
            <TemaProvider>
              <PrivacidadeProvider>
                <MolduraWeb>
                  <RootNavigator />
                  {WEB && <AlertaWeb />}
                </MolduraWeb>
              </PrivacidadeProvider>
            </TemaProvider>
          </SincronizacaoProvider>
        </CasaProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
