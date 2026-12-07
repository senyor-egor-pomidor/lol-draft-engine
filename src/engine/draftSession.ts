export type Side = "blue" | "red";
export type ActionKind = "ban" | "pick";
export type Phase = "ban1" | "pick1" | "ban2" | "pick2";
export type Turn = { phase: Phase; kind: ActionKind; side: Side };

const phases: [Phase, ActionKind, string][] = [
  ["ban1", "ban", "BRBRBR"],
  ["pick1", "pick", "BRRBBR"],
  ["ban2", "ban", "RBRB"],
  ["pick2", "pick", "RBBR"],
];

export const TURNS: readonly Turn[] = phases.flatMap(([phase, kind, sequence]) =>
  [...sequence].map((side) => ({ phase, kind, side: side === "B" ? "blue" : "red" })),
);
export const PHASE_LABEL = { ban1: "Первая волна банов", pick1: "Первая волна пиков", ban2: "Вторая волна банов", pick2: "Финальные пики" };
export type Draft = { revision: number; actions: readonly (string | null)[] };
type Change =
  | { type: "record"; champion: string | null }
  | { type: "correct"; index: number; champion: string | null }
  | { type: "undo" | "reset" };

export const EMPTY_DRAFT: Draft = { revision: 0, actions: [] };
export const currentTurn = (draft: Draft) => TURNS[draft.actions.length] as Turn | undefined;

export function changeDraft(draft: Draft, change: Change, allowed: ReadonlySet<string>, expectedRevision: number): Draft {
  if (expectedRevision !== draft.revision) throw new Error("Состояние изменилось. Повторите действие.");
  const revision = draft.revision + 1;
  if (change.type === "reset") return { revision, actions: [] };
  if (!Number.isSafeInteger(draft.revision) || draft.revision < 0 || draft.actions.length > TURNS.length) {
    throw new Error("Некорректное состояние. Сбросьте драфт.");
  }
  const actions = [...draft.actions];
  if (change.type === "undo") {
    if (!actions.length) throw new Error("Нет действий для отмены.");
    actions.pop();
    return { revision, actions };
  }
  if (!("champion" in change)) throw new Error("Неизвестное действие.");
  const index = change.type === "correct" ? change.index : actions.length;
  if (!Number.isInteger(index) || index < 0 || !TURNS[index] || (change.type === "correct" && index >= actions.length)) {
    throw new Error("Этот ход недоступен.");
  }
  actions[index] = change.champion;
  const seen = new Set<string>();
  for (const [step, id] of actions.entries()) {
    if (id === null && TURNS[step].kind === "ban") continue;
    if (id === null || !allowed.has(id)) throw new Error("Выберите чемпиона из каталога.");
    if (seen.has(id)) throw new Error("Этот чемпион уже выбран или заблокирован.");
    seen.add(id);
  }
  return { revision, actions };
}

export function teamChampions(draft: Draft, side: Side, kind: ActionKind): string[] {
  return draft.actions.flatMap((id, index) =>
    id && TURNS[index]?.kind === kind && TURNS[index].side === side ? [id] : [],
  );
}

export const teamPicks = (draft: Draft, side: Side) => teamChampions(draft, side, "pick");

export type ClientTurn =
  | { source: "client"; status: "unavailable" | "inactive"; kind: null; localTurn: false }
  | { source: "client"; status: "selection"; kind: ActionKind; localTurn: boolean };

export function observeClientTurn(snapshot: import("../types/app").LcuSnapshot): ClientTurn {
  if (!snapshot.connected) return { source: "client", status: "unavailable", kind: null, localTurn: false };
  if (snapshot.gameflow_phase !== "ChampSelect" || !snapshot.champ_select) {
    return { source: "client", status: "inactive", kind: null, localTurn: false };
  }
  return {
    source: "client", status: "selection",
    kind: snapshot.champ_select.is_ban_phase ? "ban" : "pick",
    localTurn: snapshot.champ_select.is_my_turn,
  };
}
