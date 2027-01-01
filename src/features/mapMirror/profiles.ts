import { CaptureRegion, DisplayId, MirrorProfile, OutputPlacement } from "./types";

export const PROFILES_STORAGE_KEY = "lol_draft_map_mirror_profiles_v1";
export const ACTIVE_PROFILE_KEY = "lol_draft_map_mirror_active_profile_v1";

const DEFAULT_TOP_CENTER_OUTPUT: OutputPlacement = {
  x: 1010,
  y: 0,
  width: 541,
  height: 541,
  scale: 1.6,
  targetFps: 60,
  background: "black",
  fullscreen: false,
  preserveAspectRatio: true,
  preset: "top-center",
  topMarginPx: 0,
  snapToEdges: true,
};

export function createBuiltInProfiles(
  defaultSourceId: DisplayId | null = "disp-top-34",
  defaultOutputId: DisplayId | null = "disp-center-27",
): MirrorProfile[] {
  const timestamp = "2027-01-01T00:00:00.000Z";
  return [
    {
      id: "builtin-lol",
      name: "League of Legends",
      builtIn: true,
      gameTag: "lol",
      sourceDisplayId: defaultSourceId,
      outputDisplayId: defaultOutputId,
      captureRegion: { x: 3085, y: 1085, width: 338, height: 338 },
      aspectLocked: true,
      output: { ...DEFAULT_TOP_CENTER_OUTPUT },
      updatedAt: timestamp,
    },
    {
      id: "builtin-dota2",
      name: "Dota 2",
      builtIn: true,
      gameTag: "dota2",
      sourceDisplayId: defaultSourceId,
      outputDisplayId: defaultOutputId,
      captureRegion: { x: 14, y: 1066, width: 360, height: 360 },
      aspectLocked: true,
      output: {
        ...DEFAULT_TOP_CENTER_OUTPUT,
        x: 992,
        width: 576,
        height: 576,
        scale: 1.6,
      },
      updatedAt: timestamp,
    },
    {
      id: "builtin-custom",
      name: "Custom",
      builtIn: true,
      gameTag: "custom",
      sourceDisplayId: defaultSourceId,
      outputDisplayId: defaultOutputId,
      captureRegion: { x: 1504, y: 547, width: 432, height: 346 },
      aspectLocked: false,
      output: {
        ...DEFAULT_TOP_CENTER_OUTPUT,
        x: 956,
        width: 648,
        height: 519,
        scale: 1.5,
      },
      updatedAt: timestamp,
    },
  ];
}

function isValidRegion(r: unknown): r is CaptureRegion {
  if (!r || typeof r !== "object") return false;
  const o = r as Record<string, unknown>;
  return (
    typeof o.x === "number" &&
    typeof o.y === "number" &&
    typeof o.width === "number" &&
    typeof o.height === "number" &&
    Number.isFinite(o.x) &&
    Number.isFinite(o.y) &&
    o.width >= 32 &&
    o.height >= 32
  );
}

function isValidOutput(out: unknown): out is OutputPlacement {
  if (!out || typeof out !== "object") return false;
  const o = out as Record<string, unknown>;
  return (
    typeof o.x === "number" &&
    typeof o.y === "number" &&
    typeof o.width === "number" &&
    typeof o.height === "number" &&
    typeof o.scale === "number" &&
    typeof o.targetFps === "number" &&
    typeof o.fullscreen === "boolean" &&
    typeof o.preserveAspectRatio === "boolean"
  );
}

export function parseProfile(item: unknown): MirrorProfile | null {
  if (!item || typeof item !== "object") return null;
  const o = item as Record<string, unknown>;
  if (
    typeof o.id !== "string" ||
    !o.id.trim() ||
    typeof o.name !== "string" ||
    !o.name.trim() ||
    !isValidRegion(o.captureRegion) ||
    !isValidOutput(o.output)
  ) {
    return null;
  }
  const gameTag = o.gameTag === "lol" || o.gameTag === "dota2" ? o.gameTag : "custom";
  return {
    id: o.id,
    normalized: o.normalized as CaptureRegion | undefined,
    name: o.name.trim(),
    builtIn: Boolean(o.builtIn),
    gameTag,
    sourceDisplayId: typeof o.sourceDisplayId === "string" ? o.sourceDisplayId : null,
    outputDisplayId: typeof o.outputDisplayId === "string" ? o.outputDisplayId : null,
    captureRegion: { ...o.captureRegion },
    aspectLocked: typeof o.aspectLocked === "boolean" ? o.aspectLocked : true,
    output: {
      ...DEFAULT_TOP_CENTER_OUTPUT,
      ...o.output,
    },
    updatedAt: typeof o.updatedAt === "string" ? o.updatedAt : new Date().toISOString(),
  };
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function loadProfiles(storage?: StorageLike): MirrorProfile[] {
  const defaults = createBuiltInProfiles();
  if (!storage) return defaults;
  try {
    const raw = storage.getItem(PROFILES_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return defaults;
    const valid = parsed.map(parseProfile).filter((p): p is MirrorProfile => p !== null);
    const byId = new Map<string, MirrorProfile>();
    // Always guarantee all 3 built-in profiles exist while allowing saved edits.
    for (const d of defaults) byId.set(d.id, d);
    for (const p of valid) {
      if (byId.has(p.id)) {
        const base = byId.get(p.id)!;
        byId.set(p.id, { ...p, builtIn: base.builtIn, gameTag: base.gameTag });
      } else {
        byId.set(p.id, { ...p, builtIn: false });
      }
    }
    return [...byId.values()];
  } catch {
    return defaults;
  }
}

export function persistProfiles(profiles: MirrorProfile[], storage?: StorageLike): void {
  if (!storage) return;
  try {
    storage.setItem(PROFILES_STORAGE_KEY, JSON.stringify(profiles));
  } catch {
    /* ignore quota errors */
  }
}

export function createUserProfile(
  profiles: MirrorProfile[],
  name: string,
  template: Pick<
    MirrorProfile,
    "sourceDisplayId" | "outputDisplayId" | "captureRegion" | "aspectLocked" | "output" | "gameTag"
  >,
  idFactory: () => string = () =>
    `custom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
): { profiles: MirrorProfile[]; created: MirrorProfile } {
  const trimmed = name.trim();
  if (!trimmed) {
    throw new Error("Укажите название профиля.");
  }
  const created: MirrorProfile = {
    id: idFactory(),
    name: trimmed,
    builtIn: false,
    gameTag: template.gameTag ?? "custom",
    sourceDisplayId: template.sourceDisplayId,
    outputDisplayId: template.outputDisplayId,
    captureRegion: { ...template.captureRegion },
    aspectLocked: template.aspectLocked,
    output: { ...template.output },
    updatedAt: new Date().toISOString(),
  };
  return { profiles: [...profiles, created], created };
}

export function renameUserProfile(
  profiles: MirrorProfile[],
  profileId: string,
  nextName: string,
): MirrorProfile[] {
  const trimmed = nextName.trim();
  if (!trimmed) {
    throw new Error("Название профиля не может быть пустым.");
  }
  const target = profiles.find((p) => p.id === profileId);
  if (!target) {
    throw new Error("Профиль не найден.");
  }
  if (target.builtIn) {
    throw new Error("Встроенный профиль нельзя переименовать — создайте копию.");
  }
  const now = new Date().toISOString();
  return profiles.map((p) => (p.id === profileId ? { ...p, name: trimmed, updatedAt: now } : p));
}

export function saveProfileChanges(
  profiles: MirrorProfile[],
  profileId: string,
  patch: Pick<
    MirrorProfile,
    "sourceDisplayId" | "outputDisplayId" | "captureRegion" | "aspectLocked" | "output"
  >,
): MirrorProfile[] {
  const target = profiles.find((p) => p.id === profileId);
  if (!target) {
    throw new Error("Профиль не найден.");
  }
  const now = new Date().toISOString();
  return profiles.map((p) =>
    p.id === profileId
      ? {
          ...p,
          sourceDisplayId: patch.sourceDisplayId,
          outputDisplayId: patch.outputDisplayId,
          captureRegion: { ...patch.captureRegion },
          aspectLocked: patch.aspectLocked,
          output: { ...patch.output },
          updatedAt: now,
        }
      : p,
  );
}

export function duplicateUserProfile(
  profiles: MirrorProfile[],
  profileId: string,
  idFactory?: () => string,
): { profiles: MirrorProfile[]; created: MirrorProfile } {
  const source = profiles.find((p) => p.id === profileId);
  if (!source) {
    throw new Error("Профиль для дублирования не найден.");
  }
  const baseName = `${source.name} (копия)`;
  const existingNames = new Set(profiles.map((p) => p.name.toLowerCase()));
  let candidate = baseName;
  let counter = 2;
  while (existingNames.has(candidate.toLowerCase())) {
    candidate = `${source.name} (копия ${counter++})`;
  }
  return createUserProfile(
    profiles,
    candidate,
    {
      sourceDisplayId: source.sourceDisplayId,
      outputDisplayId: source.outputDisplayId,
      captureRegion: source.captureRegion,
      aspectLocked: source.aspectLocked,
      output: source.output,
      gameTag: source.gameTag,
    },
    idFactory,
  );
}

export function deleteUserProfile(
  profiles: MirrorProfile[],
  profileId: string,
): MirrorProfile[] {
  const target = profiles.find((p) => p.id === profileId);
  if (!target) {
    throw new Error("Профиль не найден.");
  }
  if (target.builtIn) {
    throw new Error("Встроенный профиль нельзя удалить.");
  }
  return profiles.filter((p) => p.id !== profileId);
}

export function resetBuiltInProfile(
  profiles: MirrorProfile[],
  profileId: string, native=false,
): MirrorProfile[] {
  const builtInDefault = (native ? createBuiltInProfiles(null,null) : createBuiltInProfiles()).find((p) => p.id === profileId);
  if (!builtInDefault) return profiles;
  return profiles.map((p) => (p.id === profileId ? { ...builtInDefault, updatedAt: new Date().toISOString() } : p));
}

export function hasUnsavedProfileChanges(
  saved: MirrorProfile | undefined,
  working: Pick<
    MirrorProfile,
    "sourceDisplayId" | "outputDisplayId" | "captureRegion" | "aspectLocked" | "output"
  >,
): boolean {
  if (!saved) return false;
  return (
    saved.sourceDisplayId !== working.sourceDisplayId ||
    saved.outputDisplayId !== working.outputDisplayId ||
    saved.aspectLocked !== working.aspectLocked ||
    saved.captureRegion.x !== working.captureRegion.x ||
    saved.captureRegion.y !== working.captureRegion.y ||
    saved.captureRegion.width !== working.captureRegion.width ||
    saved.captureRegion.height !== working.captureRegion.height ||
    saved.output.x !== working.output.x ||
    saved.output.y !== working.output.y ||
    saved.output.width !== working.output.width ||
    saved.output.height !== working.output.height ||
    saved.output.scale !== working.output.scale ||
    saved.output.targetFps !== working.output.targetFps ||
    saved.output.background !== working.output.background ||
    saved.output.fullscreen !== working.output.fullscreen ||
    saved.output.preserveAspectRatio !== working.output.preserveAspectRatio ||
    saved.output.preset !== working.output.preset ||
    saved.output.topMarginPx !== working.output.topMarginPx ||
    saved.output.snapToEdges !== working.output.snapToEdges
  );
}
