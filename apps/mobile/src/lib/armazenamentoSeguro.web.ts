// Versão Web: o navegador não tem o cofre do Android. O login fica no armazenamento do navegador
// (AsyncStorage na Web = localStorage), como em qualquer site. Sair da conta apaga.
import AsyncStorage from "@react-native-async-storage/async-storage";

export const armazenamentoSeguro = {
  getItem: (chave: string) => AsyncStorage.getItem(chave),
  setItem: (chave: string, valor: string) => AsyncStorage.setItem(chave, valor),
  removeItem: (chave: string) => AsyncStorage.removeItem(chave),
};
