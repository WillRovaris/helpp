import { createNavigationContainerRef, DarkTheme, DefaultTheme, NavigationContainer } from "@react-navigation/native";
import * as Notifications from "expo-notifications";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Linking, Platform, View } from "react-native";
import { useAuth } from "../auth/AuthContext";
import { useCasa } from "../casa/CasaContext";
import { CartaoDetalheScreen } from "../screens/CartaoDetalheScreen";
import { CartaoFormScreen } from "../screens/CartaoFormScreen";
import { CartoesScreen } from "../screens/CartoesScreen";
import { CasaSetupScreen } from "../screens/CasaSetupScreen";
import { CompartilharScreen } from "../screens/CompartilharScreen";
import { ConfiguracoesScreen } from "../screens/ConfiguracoesScreen";
import { SugestoesScreen } from "../screens/SugestoesScreen";
import { SugestoesRecebidasScreen } from "../screens/SugestoesRecebidasScreen";
import { SaldoAnteriorScreen } from "../screens/SaldoAnteriorScreen";
import { PerfilScreen } from "../screens/PerfilScreen";
import { NotificacoesScreen } from "../screens/NotificacoesScreen";
import { TermosScreen } from "../screens/TermosScreen";
import { LimitesScreen } from "../screens/LimitesScreen";
import { ProdutosScreen } from "../screens/ProdutosScreen";
import { ProdutoScreen } from "../screens/ProdutoScreen";
import { FechamentoScreen } from "../screens/FechamentoScreen";
import { CategoriasScreen } from "../screens/CategoriasScreen";
import { CategoriaFormScreen } from "../screens/CategoriaFormScreen";
import { RelatoriosScreen } from "../screens/RelatoriosScreen";
import { EvolucaoScreen } from "../screens/EvolucaoScreen";
import { CaixinhasScreen } from "../screens/CaixinhasScreen";
import { CaixinhaScreen } from "../screens/CaixinhaScreen";
import { CaixinhaFormScreen } from "../screens/CaixinhaFormScreen";
import { AlertasScreen } from "../screens/AlertasScreen";
import { CalendarioScreen } from "../screens/CalendarioScreen";
import { AlimentosScreen } from "../screens/AlimentosScreen";
import { ComprasMesScreen } from "../screens/ComprasMesScreen";
import { ListaComprasScreen } from "../screens/ListaComprasScreen";
import { AssinaturasScreen } from "../screens/AssinaturasScreen";
import { DividasScreen } from "../screens/DividasScreen";
import { DetectadosScreen } from "../screens/DetectadosScreen";
import { CasaScreen } from "../screens/CasaScreen";
import { ContaFormScreen } from "../screens/ContaFormScreen";
import { ContasScreen } from "../screens/ContasScreen";
import { GastoFormScreen } from "../screens/GastoFormScreen";
import { HistoricoScreen } from "../screens/HistoricoScreen";
import { HomeScreen } from "../screens/HomeScreen";
import { ImportarScreen } from "../screens/ImportarScreen";
import { LoginScreen } from "../screens/LoginScreen";
import { PagarContaScreen } from "../screens/PagarContaScreen";
import { NotaConfirmarScreen } from "../screens/NotaConfirmarScreen";
import { NotaConsultaScreen } from "../screens/NotaConsultaScreen";
import { NotaScannerScreen } from "../screens/NotaScannerScreen";
import { EntradasScreen } from "../screens/EntradasScreen";
import { ReceitaFormScreen } from "../screens/ReceitaFormScreen";
import { useTema } from "../tema/TemaContext";
import { colors } from "../theme";
import type { RootStackParamList } from "./types";

const Stack = createNativeStackNavigator<RootStackParamList>();
const navegacao = createNavigationContainerRef<RootStackParamList>();

export function RootNavigator() {
  const { session, loading: authLoading } = useAuth();
  const { casa, loading: casaLoading } = useCasa();
  const { escuro } = useTema();

  // Tocar num lembrete abre a tela dele (contas ou cartões).
  // Versão Web não tem lembretes (Platform não muda durante o uso, então o hook é sempre o mesmo).
  const resposta = Platform.OS === "web" ? null : Notifications.useLastNotificationResponse();
  const respostaTratada = useRef<string | null>(null);
  const temCasa = !!casa;
  useEffect(() => {
    if (!resposta || !temCasa || !navegacao.isReady()) return;
    const id = resposta.notification.request.identifier;
    if (respostaTratada.current === id) return;
    respostaTratada.current = id;
    const tela = resposta.notification.request.content.data?.tela;
    if (tela === "Contas" || tela === "Cartoes") navegacao.navigate(tela);
    else if (tela === "Fechamento") navegacao.navigate("Fechamento", {});
    else if (tela === "Lancar") navegacao.navigate("GastoForm", {});
  }, [resposta, temCasa]);

  // Tocar no aviso "💳 Movimentação detectada" (feito pelo Android, fora do JS) abre helpp://detectados.
  const [pronto, setPronto] = useState(false);
  const [abrirDetectados, setAbrirDetectados] = useState(false);
  useEffect(() => {
    if (Platform.OS !== "android") return;
    const ver = (url: string | null) => {
      if (url && url.startsWith("helpp://detectados")) setAbrirDetectados(true);
    };
    Linking.getInitialURL().then(ver).catch(() => {});
    const sub = Linking.addEventListener("url", (e) => ver(e.url));
    return () => sub.remove();
  }, []);
  useEffect(() => {
    if (!abrirDetectados || !temCasa || !pronto || !navegacao.isReady()) return;
    setAbrirDetectados(false);
    navegacao.navigate("Detectados");
  }, [abrirDetectados, temCasa, pronto]);

  const base = escuro ? DarkTheme : DefaultTheme;
  const temaNavegacao = {
    ...base,
    colors: { ...base.colors, primary: colors.accent, background: colors.background, card: colors.surface, text: colors.textPrimary, border: colors.border },
  };

  if (authLoading || (session && casaLoading)) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: colors.background }}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  return (
    <NavigationContainer theme={temaNavegacao} ref={navegacao} onReady={() => setPronto(true)}>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {!session ? (
          <Stack.Screen name="Login" component={LoginScreen} />
        ) : !casa ? (
          <Stack.Screen name="CasaSetup" component={CasaSetupScreen} />
        ) : (
          <>
            <Stack.Screen name="Home" component={HomeScreen} />
            <Stack.Screen name="Compartilhar" component={CompartilharScreen} options={{ headerShown: true, title: "Compartilhar a casa" }} />
            <Stack.Screen name="Configuracoes" component={ConfiguracoesScreen} options={{ headerShown: true, title: "Configurações" }} />
            <Stack.Screen name="Sugestoes" component={SugestoesScreen} options={{ headerShown: true, title: "Sugestões e melhorias" }} />
            <Stack.Screen name="SugestoesRecebidas" component={SugestoesRecebidasScreen} options={{ headerShown: true, title: "Sugestões recebidas" }} />
            <Stack.Screen name="SaldoAnterior" component={SaldoAnteriorScreen} options={{ headerShown: true, title: "Saldo do mês anterior" }} />
            <Stack.Screen name="Perfil" component={PerfilScreen} options={{ headerShown: true, title: "Perfil" }} />
            <Stack.Screen name="Notificacoes" component={NotificacoesScreen} options={{ headerShown: true, title: "Lembretes" }} />
            <Stack.Screen name="Termos" component={TermosScreen} options={{ headerShown: true, title: "Termos de Uso" }} />
            <Stack.Screen name="Limites" component={LimitesScreen} options={{ headerShown: true, title: "Limites por categoria" }} />
            <Stack.Screen name="Produtos" component={ProdutosScreen} options={{ headerShown: true, title: "Preço dos produtos" }} />
            <Stack.Screen name="Produto" component={ProdutoScreen} options={{ headerShown: true, title: "Produto" }} />
            <Stack.Screen name="Fechamento" component={FechamentoScreen} options={{ headerShown: true, title: "Balanço do mês" }} />
            <Stack.Screen name="Categorias" component={CategoriasScreen} options={{ headerShown: true, title: "Categorias" }} />
            <Stack.Screen name="CategoriaForm" component={CategoriaFormScreen} options={{ headerShown: true, title: "Categoria" }} />
            {/* Abas da barra de baixo: troca sem animação de "empurrar" (fade), como num app de abas. */}
            <Stack.Screen name="Relatorios" component={RelatoriosScreen} options={{ headerShown: true, title: "Análises", animation: "fade", headerBackVisible: false, headerLeft: () => null }} />
            <Stack.Screen name="Casa" component={CasaScreen} options={{ headerShown: true, title: "Casal", animation: "fade", headerBackVisible: false, headerLeft: () => null }} />
            <Stack.Screen name="Evolucao" component={EvolucaoScreen} options={{ headerShown: true, title: "Evolução dos meses" }} />
            <Stack.Screen name="Caixinhas" component={CaixinhasScreen} options={{ headerShown: true, title: "Caixinhas" }} />
            <Stack.Screen name="Caixinha" component={CaixinhaScreen} options={{ headerShown: true, title: "Caixinha" }} />
            <Stack.Screen name="CaixinhaForm" component={CaixinhaFormScreen} options={{ headerShown: true, title: "Caixinha" }} />
            <Stack.Screen name="Alertas" component={AlertasScreen} options={{ headerShown: true, title: "Notificações" }} />
            <Stack.Screen name="Calendario" component={CalendarioScreen} options={{ headerShown: true, title: "Calendário" }} />
            <Stack.Screen name="ListaCompras" component={ListaComprasScreen} options={{ headerShown: true, title: "Lista de compras" }} />
            <Stack.Screen name="ComprasMes" component={ComprasMesScreen} options={{ headerShown: true, title: "Compras do mês" }} />
            <Stack.Screen name="Alimentos" component={AlimentosScreen} options={{ headerShown: true, title: "Tipos de Alimentos" }} />
            <Stack.Screen name="Assinaturas" component={AssinaturasScreen} options={{ headerShown: true, title: "Assinaturas" }} />
            <Stack.Screen name="Detectados" component={DetectadosScreen} options={{ headerShown: true, title: "Movimentações detectadas" }} />
            <Stack.Screen name="Dividas" component={DividasScreen} options={{ headerShown: true, title: "Dívidas e parcelamentos" }} />
            <Stack.Screen name="GastoForm" component={GastoFormScreen} options={{ headerShown: true, title: "Nova despesa" }} />
            <Stack.Screen name="Historico" component={HistoricoScreen} options={{ headerShown: true, title: "Movimentos", animation: "fade" }} />
            <Stack.Screen name="Cartoes" component={CartoesScreen} options={{ headerShown: true, title: "Cartões" }} />
            <Stack.Screen name="CartaoDetalhe" component={CartaoDetalheScreen} options={{ headerShown: true, title: "Fatura" }} />
            <Stack.Screen name="CartaoForm" component={CartaoFormScreen} options={{ headerShown: true, title: "Cartão" }} />
            <Stack.Screen name="Entradas" component={EntradasScreen} options={{ headerShown: true, title: "Entradas do mês" }} />
            <Stack.Screen name="ReceitaForm" component={ReceitaFormScreen} options={{ headerShown: true, title: "Lançar entrada" }} />
            <Stack.Screen name="Importar" component={ImportarScreen} options={{ headerShown: true, title: "Importar extrato ou fatura" }} />
            <Stack.Screen name="Contas" component={ContasScreen} options={{ headerShown: true, title: "Contas fixas" }} />
            <Stack.Screen name="ContaForm" component={ContaFormScreen} options={{ headerShown: true, title: "Conta fixa" }} />
            <Stack.Screen name="PagarConta" component={PagarContaScreen} options={{ headerShown: true, title: "Pagar conta" }} />
            <Stack.Screen name="NotaScanner" component={NotaScannerScreen} options={{ headerShown: true, title: "Ler nota fiscal" }} />
            <Stack.Screen name="NotaConsulta" component={NotaConsultaScreen} options={{ headerShown: true, title: "Consultando nota" }} />
            <Stack.Screen name="NotaConfirmar" component={NotaConfirmarScreen} options={{ headerShown: true, title: "Confirmar nota" }} />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
