import {
  ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Baby, Banknote, Beer, Bell, Blocks, BookOpen, Briefcase, Bus, Cake, Calendar,
  CalendarDays, Camera, Car, ChartColumn, ChartLine, ChartPie, Check, ChevronDown, ChevronLeft, ChevronRight, Church, CircleCheck, ClipboardList, Cloud,
  Clapperboard, Clock, Coffee, Coins, CreditCard, Download, Droplet, Dumbbell, Ellipsis, Eye, EyeOff, FileText, FileUp, Footprints,
  Fuel, Funnel, Gamepad2, Gift, Globe, GraduationCap, Hammer, HandCoins, Heart, HeartHandshake, Hospital, House, Inbox, Info,
  KeyRound, Landmark, Lightbulb, ListChecks, Lock, LogOut, Mail, MessageCircle, Moon, Package, PartyPopper, PawPrint, Pencil,
  Phone, PiggyBank, Pill, Plane, Plus, QrCode, Receipt, RefreshCw, Salad, Repeat, Scissors, ScrollText, Search, Settings, Share2,
  ShieldCheck, Shirt, ShoppingCart, Smartphone, Sparkles, SprayCan, Sprout, Stethoscope, Sun, Tag, Target, TreePalm,
  TrendingDown, TrendingUp, TriangleAlert, Trash2, Trophy, Tv, Upload, User, Users, Utensils, UtensilsCrossed, Wallet, WifiOff,
  Wrench, X, Zap, type LucideIcon,
} from "lucide-react-native";
import React from "react";
import { colors } from "../theme";

/**
 * Ícones do Helpp: todos do mesmo conjunto (Lucide, traço uniforme). As telas usam SEMPRE este
 * componente com um nome em português — trocar o desenho de um ícone é só mudar aqui.
 */
export const ICONES = {
  inicio: House, movimentos: ArrowLeftRight, adicionar: Plus, analises: ChartPie, casal: Users, pessoa: User,
  compras: ShoppingCart, calendario: Calendar, calendarioDias: CalendarDays, relatorios: ChartColumn, linha: ChartLine,
  meta: Target, sino: Bell, configuracoes: Settings, olho: Eye, olhoFechado: EyeOff,
  direita: ChevronRight, esquerda: ChevronLeft, baixo: ChevronDown, fechar: X, ok: Check, okCirculo: CircleCheck,
  editar: Pencil, apagar: Trash2, buscar: Search, filtro: Funnel, carteira: Wallet, cartao: CreditCard, recibo: Receipt,
  entrada: ArrowDownLeft, saida: ArrowUpRight, subiu: TrendingUp, desceu: TrendingDown, alerta: TriangleAlert, info: Info,
  repetir: Repeat, relogio: Clock, cofrinho: PiggyBank, banco: Landmark, dinheiro: Banknote, moedas: Coins,
  caixaEntrada: Inbox, baixar: Download, enviar: Upload, importar: FileUp, compartilhar: Share2, sair: LogOut,
  cadeado: Lock, chave: KeyRound, escudo: ShieldCheck, sol: Sun, lua: Moon, documento: FileText, termos: ScrollText,
  qrcode: QrCode, camera: Camera, lista: ListChecks, ideia: Lightbulb, mensagem: MessageCircle, email: Mail,
  telefone: Phone, semInternet: WifiOff, sincronizar: RefreshCw, mais: Ellipsis, parceria: HeartHandshake, coracao: Heart,
  etiqueta: Tag, pacote: Package, raio: Zap, alimentos: Salad, nuvem: Cloud, trofeu: Trophy,
} satisfies Record<string, LucideIcon>;

export type NomeIcone = keyof typeof ICONES;

export function Icone({ nome, tamanho = 22, cor, espessura = 2 }: { nome: NomeIcone; tamanho?: number; cor?: string; espessura?: number }) {
  const Desenho = ICONES[nome];
  return <Desenho size={tamanho} color={cor ?? colors.textPrimary} strokeWidth={espessura} />;
}

/**
 * Ícone de categoria. As categorias padrão guardam um nome ("cart"); as criadas no app guardam o emoji
 * escolhido. Os dois viram o desenho equivalente; emoji sem equivalente continua aparecendo como emoji.
 */
const DE_CATEGORIA: Record<string, LucideIcon> = {
  "✅": Check, cart: ShoppingCart, "🛒": ShoppingCart, home: House, "🏠": House, receipt: Receipt, "🧾": Receipt, car: Car, "🚗": Car,
  "⛽": Fuel, "🚌": Bus, medkit: Pill, "💊": Pill, "🏥": Hospital, "🦷": Stethoscope, "game-controller": Gamepad2, "🎮": Gamepad2,
  restaurant: Utensils, "🍽️": Utensils, "🍔": UtensilsCrossed, "☕": Coffee, "🍺": Beer, paw: PawPrint, "🐾": PawPrint,
  school: GraduationCap, "🎓": GraduationCap, "📚": BookOpen, shirt: Shirt, "👕": Shirt, "👟": Footprints, "💄": Sparkles,
  "💇": Scissors, gift: Gift, "🎁": Gift, airplane: Plane, "✈️": Plane, "🏖️": TreePalm, cash: HandCoins, "💸": HandCoins,
  church: Church, "⛪": Church, "💡": Lightbulb, "💧": Droplet, "📱": Smartphone, "🌐": Globe, "📺": Tv, "🎬": Clapperboard,
  "🏋️": Dumbbell, "⚽": Trophy, "👶": Baby, "🧸": Blocks, "🧹": SprayCan, "🔧": Wrench, "🛠️": Hammer, "🪴": Sprout,
  "💼": Briefcase, "🏦": Landmark, "💳": CreditCard, "📈": TrendingUp, "🎂": Cake, "🎉": PartyPopper, "🍰": Cake, "📦": Package,
  "ellipsis-horizontal": Package, pricetag: Tag, "🏷️": Tag, "🔁": Repeat, "📄": FileText, "🛡️": ShieldCheck, "💵": Banknote,
  "📋": ClipboardList, "💪": Dumbbell, "🩺": Stethoscope, "💰": Banknote, "🍕": UtensilsCrossed, "🎵": PartyPopper, "🚕": Car,
  "🏍️": Car, "🚲": Bus, "🛍️": ShoppingCart, "🧴": Sparkles, "🐶": PawPrint, "🐱": PawPrint, "📖": BookOpen,
};

// Emojis às vezes vêm com ou sem o "seletor de variação" (U+FE0F): compara sem ele.
const semVariacao = (t: string) => t.replace(/\uFE0F/g, "");
const NORMALIZADO: Record<string, LucideIcon> = Object.fromEntries(Object.entries(DE_CATEGORIA).map(([k, v]) => [semVariacao(k), v]));

export function desenhoDaCategoria(icone: string | null | undefined): LucideIcon | null {
  if (!icone) return Tag;
  return NORMALIZADO[semVariacao(icone)] ?? null;
}
