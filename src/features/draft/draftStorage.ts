import { Draft, EMPTY_DRAFT, TURNS } from "../../engine/draftSession";

export const DRAFT_STORAGE_KEY = "lol_draft_manual_v1";
export type SavedDraft = Draft & { draftId: string };

export function parseSavedDraft(raw: string | null): SavedDraft | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw);
    if (!value || value.version !== 1 || typeof value.draftId !== "string" ||
        !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(value.draftId) ||
        !Array.isArray(value.actions) || value.actions.length > TURNS.length ||
        !Number.isSafeInteger(value.revision) || value.revision < value.actions.length ||
        value.revision >= Number.MAX_SAFE_INTEGER) return null;
    const seen = new Set<string>();
    for (const [index, id] of value.actions.entries()) {
      if (id === null && TURNS[index].kind === "ban") continue;
      if (typeof id !== "string" || !/^[A-Za-z0-9]{1,48}$/.test(id) || seen.has(id)) return null;
      seen.add(id);
    }
    return { draftId: value.draftId, revision: value.revision, actions: value.actions };
  } catch {
    return null;
  }
}

export function startDraft(storage: Pick<Storage, "getItem"> | null, draftId: string): SavedDraft {
  try {
    return parseSavedDraft(storage?.getItem(DRAFT_STORAGE_KEY) ?? null) ?? { ...EMPTY_DRAFT, draftId };
  } catch {
    return { ...EMPTY_DRAFT, draftId };
  }
}

export function saveDraft(storage: Pick<Storage, "getItem" | "setItem">, before: SavedDraft, after: Draft): SavedDraft {
  const latest = parseSavedDraft(storage.getItem(DRAFT_STORAGE_KEY));
  if (latest && (latest.draftId !== before.draftId || latest.revision !== before.revision ||
      latest.actions.some((id, i) => before.actions[i] !== id) || latest.actions.length !== before.actions.length)) {
    throw new Error("Черновик изменён в другом окне. Загружена актуальная версия.");
  }
  const next = { ...after, draftId: before.draftId };
  storage.setItem(DRAFT_STORAGE_KEY, JSON.stringify({ version: 1, ...next }));
  return next;
}
