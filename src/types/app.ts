import draftTokens from "../design/draft-tokens.json";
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
export type TabId = "DRAFT" | "LIVE" | "CLASH" | "TRAIN" | "POOL" | "MIRROR";
export type MirrorNavStatus = "idle" | "starting" | "running" | "paused" | "error";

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

const semanticClasses = {
  appBg: "bg-[var(--d-bg)]",
  topBarBg: "bg-neutral-950",
  headerBg: "bg-[var(--d-surface)]",
  cardBg: "bg-[var(--d-surface)]",
  insetBg: "bg-[var(--d-field)]",
  border: "border-[var(--d-line)]",
  borderStrong: "border-[var(--d-line)]",
  text: "text-[var(--d-text)]",
  muted: "text-[var(--d-muted)]",
  accent: "bg-[var(--d-accent)] text-[var(--d-onAccent)] hover:brightness-110",
  accentText: "text-[var(--d-accent)]",
  accentSoft: "bg-[var(--d-accent)]/10 text-[var(--d-accent)] border-[var(--d-accent)]/40",
  allyColor: "text-[var(--d-blue)]",
  allySoft: "bg-[var(--d-blue)]/10 text-[var(--d-blue)] border-[var(--d-blue)]/40",
  enemyColor: "text-[var(--d-red)]",
  enemySoft: "bg-[var(--d-red)]/10 text-[var(--d-red)] border-[var(--d-red)]/40",
  goldText: "text-[var(--d-warning)]",
  goldSoft: "bg-[var(--d-warning)]/10 text-[var(--d-warning)] border-[var(--d-warning)]/40",
  okBadge: "text-[var(--d-success)] border-[var(--d-success)]/40",
  warnBadge: "text-[var(--d-error)] border-[var(--d-error)]/40",
  topStripe: "bg-[var(--d-accent)]",
  appBorder: "border-[var(--d-line)]",
};

export const THEMES = Object.fromEntries(
  (Object.keys(draftTokens.themes) as ThemeId[]).map((id) => {
    const theme = draftTokens.themes[id];
    return [id, { ...semanticClasses, id, label: theme.label, swatch: [theme.bg, theme.accent], isDark: !theme.light }];
  }),
) as Record<ThemeId, ThemeTokens>;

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
