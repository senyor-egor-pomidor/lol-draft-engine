import { RoleId, RuneTree } from "../data/champions";

export interface LcuTeamSlot {
  cell_id: number;
  champion_id: number;
  champion_pick_intent: number;
  assigned_position: string;
}

export interface LcuChampSelect {
  timer_phase: string;
  is_ban_phase: boolean;
  is_my_turn: boolean;
  my_action_type: string;
  time_left_ms: number;
  local_player_cell_id: number;
  my_team: LcuTeamSlot[];
  their_team: LcuTeamSlot[];
  my_bans: number[];
  their_bans: number[];
}

export interface LcuSnapshot {
  connected: boolean;
  summoner_name: string | null;
  gameflow_phase: string;
  top_mastery_ids: number[];
  champ_select: LcuChampSelect | null;
}

export interface RemoteInfo {
  url: string;
  ip: string;
  port: number;
  token?: string;
}

export interface UpdateInfo {
  has_update: boolean;
  current_version: string;
  latest_version: string;
  download_url: string | null;
  notes: string;
  error: string | null;
}

export type ThemeId = "japan" | "pine" | "zaun" | "sakura" | "obsidian" | "demacia";
export type TabId = "DRAFT" | "LIVE" | "CLASH" | "TRAIN" | "POOL";

export interface ThemeTokens {
  id: ThemeId;
  label: string;
  swatch: [string, string];
  isDark: boolean;
  appBg: string;
  topBarBg: string;
  headerBg: string;
  cardBg: string;
  insetBg: string;
  border: string;
  borderStrong: string;
  text: string;
  muted: string;
  accent: string;
  accentText: string;
  accentSoft: string;
  allyColor: string;
  allySoft: string;
  enemyColor: string;
  enemySoft: string;
  goldText: string;
  goldSoft: string;
  okBadge: string;
  warnBadge: string;
  topStripe: string;
  appBorder: string;
}

export const THEMES: Record<ThemeId, ThemeTokens> = {
  japan: {
    id: "japan",
    label: "Япония",
    swatch: ["#F7F3EB", "#D92B3A"],
    isDark: false,
    appBg: "bg-[#F7F3EB]",
    topBarBg: "bg-[#18171A]",
    headerBg: "bg-[#EFE9DD]",
    cardBg: "bg-white shadow-sm",
    insetBg: "bg-[#F2ECE1]",
    border: "border-[#E2D9C8]",
    borderStrong: "border-[#CFC2AC]",
    text: "text-[#18171A]",
    muted: "text-[#5E574E]",
    accent: "bg-[#D92B3A] text-white hover:bg-[#C12230]",
    accentText: "text-[#C81E2E]",
    accentSoft: "bg-[#D92B3A]/10 text-[#B81D2A] border-[#D92B3A]/35",
    allyColor: "text-[#1E3A5F]",
    allySoft: "bg-[#1E3A5F]/10 text-[#1E3A5F] border-[#1E3A5F]/30",
    enemyColor: "text-[#C81E2E]",
    enemySoft: "bg-[#D92B3A]/10 text-[#B81D2A] border-[#D92B3A]/35",
    goldText: "text-[#9A6B12]",
    goldSoft: "bg-[#B8860B]/12 text-[#8C5E08] border-[#B8860B]/35",
    okBadge: "bg-emerald-700/10 border-emerald-700/25 text-emerald-800",
    warnBadge: "bg-[#D92B3A]/12 border-[#D92B3A]/35 text-[#B81D2A]",
    topStripe: "bg-gradient-to-r from-[#D92B3A] via-[#F7F3EB] to-[#D92B3A]",
    appBorder: "border-[#D92B3A]/40",
  },
  pine: {
    id: "pine",
    label: "Хвоя",
    swatch: ["#091612", "#D4A853"],
    isDark: true,
    appBg: "bg-[#091612]",
    topBarBg: "bg-[#06100D]",
    headerBg: "bg-[#0D1E18]",
    cardBg: "bg-[#12261F]",
    insetBg: "bg-[#0B1914]",
    border: "border-[#234237]",
    borderStrong: "border-[#325E4E]",
    text: "text-[#EFF6F2]",
    muted: "text-[#96B5A7]",
    accent: "bg-[#D4A853] text-[#091612] hover:bg-[#E0B663]",
    accentText: "text-[#E5BC6B]",
    accentSoft: "bg-[#D4A853]/15 text-[#E5BC6B] border-[#D4A853]/40",
    allyColor: "text-[#4ADE80]",
    allySoft: "bg-[#34D399]/12 text-[#6EE7B7] border-[#34D399]/30",
    enemyColor: "text-[#F87171]",
    enemySoft: "bg-[#EF4444]/14 text-[#FCA5A5] border-[#EF4444]/35",
    goldText: "text-[#E5BC6B]",
    goldSoft: "bg-[#D4A853]/15 text-[#E5BC6B] border-[#D4A853]/35",
    okBadge: "bg-emerald-500/12 border-emerald-400/30 text-emerald-300",
    warnBadge: "bg-rose-500/15 border-rose-400/35 text-rose-300",
    topStripe: "bg-gradient-to-r from-[#2D6A4F] via-[#D4A853] to-[#2D6A4F]",
    appBorder: "border-[#2D6A4F]/50",
  },
  zaun: {
    id: "zaun",
    label: "Заун",
    swatch: ["#0B1014", "#10B981"],
    isDark: true,
    appBg: "bg-[#0B1014]",
    topBarBg: "bg-[#070A0D]",
    headerBg: "bg-[#10171D]",
    cardBg: "bg-[#141D24]",
    insetBg: "bg-[#0D1318]",
    border: "border-[#22323D]",
    borderStrong: "border-[#2E4656]",
    text: "text-[#ECFDF5]",
    muted: "text-[#8FA8B8]",
    accent: "bg-[#10B981] text-[#04120D] hover:bg-[#34D399]",
    accentText: "text-[#34D399]",
    accentSoft: "bg-[#10B981]/15 text-[#6EE7B7] border-[#10B981]/40",
    allyColor: "text-[#38BDF8]",
    allySoft: "bg-[#38BDF8]/12 text-[#7DD3FC] border-[#38BDF8]/30",
    enemyColor: "text-[#FB7185]",
    enemySoft: "bg-[#FB7185]/14 text-[#FDA4AF] border-[#FB7185]/35",
    goldText: "text-[#FBBF24]",
    goldSoft: "bg-[#F59E0B]/15 text-[#FCD34D] border-[#F59E0B]/35",
    okBadge: "bg-emerald-500/12 border-emerald-400/30 text-emerald-300",
    warnBadge: "bg-rose-500/15 border-rose-400/35 text-rose-300",
    topStripe: "bg-gradient-to-r from-[#10B981] via-[#F59E0B] to-[#10B981]",
    appBorder: "border-[#10B981]/45",
  },
  sakura: {
    id: "sakura",
    label: "Сакура",
    swatch: ["#FDF4F6", "#BE185D"],
    isDark: false,
    appBg: "bg-[#FDF4F6]",
    topBarBg: "bg-[#2A121C]",
    headerBg: "bg-[#F9E6EB]",
    cardBg: "bg-white shadow-sm",
    insetBg: "bg-[#FAEDF0]",
    border: "border-[#F0CFD8]",
    borderStrong: "border-[#DFB0BE]",
    text: "text-[#2A121C]",
    muted: "text-[#7A4B5C]",
    accent: "bg-[#BE185D] text-white hover:bg-[#9D174D]",
    accentText: "text-[#BE185D]",
    accentSoft: "bg-[#BE185D]/10 text-[#9D174D] border-[#BE185D]/35",
    allyColor: "text-[#4338CA]",
    allySoft: "bg-[#4338CA]/10 text-[#3730A3] border-[#4338CA]/30",
    enemyColor: "text-[#BE123C]",
    enemySoft: "bg-[#BE123C]/10 text-[#9F1239] border-[#BE123C]/35",
    goldText: "text-[#B45309]",
    goldSoft: "bg-[#D97706]/12 text-[#92400E] border-[#D97706]/35",
    okBadge: "bg-emerald-700/10 border-emerald-700/25 text-emerald-800",
    warnBadge: "bg-[#BE123C]/12 border-[#BE123C]/35 text-[#9F1239]",
    topStripe: "bg-gradient-to-r from-[#EC4899] via-[#FDF4F6] to-[#BE185D]",
    appBorder: "border-[#BE185D]/35",
  },
  obsidian: {
    id: "obsidian",
    label: "Обсидиан",
    swatch: ["#09090B", "#38BDF8"],
    isDark: true,
    appBg: "bg-[#09090B]",
    topBarBg: "bg-[#050506]",
    headerBg: "bg-[#111114]",
    cardBg: "bg-[#16161A]",
    insetBg: "bg-[#0F0F12]",
    border: "border-[#27272A]",
    borderStrong: "border-[#3F3F46]",
    text: "text-[#FAFAFA]",
    muted: "text-[#A1A1AA]",
    accent: "bg-[#38BDF8] text-[#082F49] hover:bg-[#7DD3FC]",
    accentText: "text-[#38BDF8]",
    accentSoft: "bg-[#38BDF8]/15 text-[#7DD3FC] border-[#38BDF8]/40",
    allyColor: "text-[#38BDF8]",
    allySoft: "bg-[#38BDF8]/12 text-[#7DD3FC] border-[#38BDF8]/30",
    enemyColor: "text-[#F87171]",
    enemySoft: "bg-[#EF4444]/14 text-[#FCA5A5] border-[#EF4444]/35",
    goldText: "text-[#FACC15]",
    goldSoft: "bg-[#EAB308]/15 text-[#FDE047] border-[#EAB308]/35",
    okBadge: "bg-emerald-500/12 border-emerald-400/30 text-emerald-300",
    warnBadge: "bg-rose-500/15 border-rose-400/35 text-rose-300",
    topStripe: "bg-gradient-to-r from-[#38BDF8] via-[#818CF8] to-[#38BDF8]",
    appBorder: "border-[#38BDF8]/40",
  },
  demacia: {
    id: "demacia",
    label: "Демасия",
    swatch: ["#F8FAFC", "#1D4ED8"],
    isDark: false,
    appBg: "bg-[#F8FAFC]",
    topBarBg: "bg-[#0F172A]",
    headerBg: "bg-[#EEF2F7]",
    cardBg: "bg-white shadow-sm",
    insetBg: "bg-[#F1F5F9]",
    border: "border-[#CBD5E1]",
    borderStrong: "border-[#94A3B8]",
    text: "text-[#0F172A]",
    muted: "text-[#475569]",
    accent: "bg-[#1D4ED8] text-white hover:bg-[#1E40AF]",
    accentText: "text-[#1D4ED8]",
    accentSoft: "bg-[#1D4ED8]/10 text-[#1E40AF] border-[#1D4ED8]/35",
    allyColor: "text-[#1D4ED8]",
    allySoft: "bg-[#1D4ED8]/10 text-[#1E40AF] border-[#1D4ED8]/30",
    enemyColor: "text-[#DC2626]",
    enemySoft: "bg-[#DC2626]/10 text-[#B91C1C] border-[#DC2626]/35",
    goldText: "text-[#B45309]",
    goldSoft: "bg-[#D97706]/12 text-[#92400E] border-[#D97706]/35",
    okBadge: "bg-emerald-700/10 border-emerald-700/25 text-emerald-800",
    warnBadge: "bg-[#DC2626]/10 border-[#DC2626]/35 text-[#B91C1C]",
    topStripe: "bg-gradient-to-r from-[#1D4ED8] via-[#D97706] to-[#1D4ED8]",
    appBorder: "border-[#1D4ED8]/35",
  },
};

export function getRuneTreeStyle(tree: RuneTree, isDark: boolean) {
  if (isDark) {
    const map: Record<RuneTree, string> = {
      Точность: "border-[#D4A853]/45 bg-[#D4A853]/12 text-[#F0CB7C]",
      Доминация: "border-rose-400/45 bg-rose-500/12 text-rose-300",
      Колдовство: "border-sky-400/45 bg-sky-500/12 text-sky-300",
      Храбрость: "border-emerald-400/45 bg-emerald-500/12 text-emerald-300",
      Вдохновение: "border-cyan-400/45 bg-cyan-500/12 text-cyan-300",
    };
    return map[tree];
  }
  const map: Record<RuneTree, string> = {
    Точность: "border-[#B8860B]/40 bg-[#B8860B]/10 text-[#8A5A00]",
    Доминация: "border-[#D92B3A]/40 bg-[#D92B3A]/10 text-[#B81D2A]",
    Колдовство: "border-[#1E3A5F]/35 bg-[#1E3A5F]/10 text-[#1E3A5F]",
    Храбрость: "border-emerald-700/35 bg-emerald-700/10 text-emerald-800",
    Вдохновение: "border-teal-700/35 bg-teal-700/10 text-teal-800",
  };
  return map[tree];
}

export const POS_TO_ROLE: Record<string, RoleId> = {
  top: "TOP",
  jungle: "JGL",
  middle: "MID",
  bottom: "BOT",
  utility: "SUP",
};

export const GAMEFLOW_RU: Record<string, string> = {
  Disconnected: "Не подключён",
  None: "Главное меню",
  Lobby: "Лобби",
  Matchmaking: "Поиск игры",
  ReadyCheck: "Принятие!",
  ChampSelect: "Выбор чемпионов",
  InProgress: "В игре",
  WaitingForStats: "Статистика",
  EndOfGame: "Конец игры",
};

export const CLASS_FILTERS = [
  { id: "ALL", label: "Все" },
  { id: "Fighter", label: "Воины" },
  { id: "Mage", label: "Маги" },
  { id: "Assassin", label: "Убийцы" },
  { id: "Tank", label: "Танки" },
  { id: "Marksman", label: "Стрелки" },
  { id: "Support", label: "Саппорты" },
];
