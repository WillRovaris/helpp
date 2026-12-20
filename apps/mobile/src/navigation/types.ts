import type { NotaLida } from "../fiscal/nfce";

export type RootStackParamList = {
  Login: undefined;
  CasaSetup: undefined;
  Home: undefined;
  Compartilhar: undefined;
  Configuracoes: undefined;
  GastoForm: {
    gastoId?: string;
    /** Vem da tela Detectados (notificação do banco): campos já preenchidos. */
    preencher?: { valor?: number; descricao?: string | null; data?: string; forma?: "credito" | "debito" | "pix"; cartaoId?: string | null };
    detectadoId?: string;
  };
  Historico: { categoriaId?: string; mes?: string; escopo?: "compartilhadas" | "minhas" };
  Entradas: { mes?: string } | undefined;
  ReceitaForm: { receitaId?: string; mes?: string; soEsteMes?: boolean; preencher?: { valor?: number; descricao?: string | null; data?: string }; detectadoId?: string };
  Importar: undefined;
  Contas: { mes?: string } | undefined;
  ContaForm: { contaId?: string; preencher?: { nome?: string; valor?: number; dia?: number; categoriaId?: string | null; meses?: number } };
  PagarConta: { contaId: string; competencia: string };
  NotaScanner: undefined;
  NotaConsulta: { qr: string };
  NotaConfirmar: { qr: string; nota: NotaLida };
  Cartoes: undefined;
  CartaoDetalhe: { cartaoId: string };
  CartaoForm: { cartaoId?: string };
  Sugestoes: undefined;
  SugestoesRecebidas: undefined;
  SaldoAnterior: { mes: string };
  Perfil: undefined;
  Notificacoes: undefined;
  Termos: undefined;
  Limites: undefined;
  Produtos: undefined;
  Produto: { chave: string };
  Fechamento: { mes?: string } | undefined;
  Categorias: undefined;
  CategoriaForm: { categoriaId?: string; paiId?: string } | undefined;
  Relatorios: undefined;
  Evolucao: undefined;
  Caixinhas: undefined;
  Caixinha: { caixinhaId: string };
  CaixinhaForm: { caixinhaId?: string } | undefined;
  Alertas: undefined;
  Calendario: undefined;
  ListaCompras: undefined;
  ComprasMes: { mes?: string } | undefined;
  Alimentos: { mes?: string } | undefined;
  Assinaturas: undefined;
  Dividas: undefined;
  Detectados: undefined;
  /** Aba "Casal" / "Minha casa". */
  Casa: undefined;
};
