import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";

export type Rect = { x: number; y: number; width: number; height: number };
export type Monitor = Rect & {
  id: string;
  primary: boolean;
  dpi: number;
  hz: number | null;
  rotation: number;
};

export type Profile = {
  name: string;
  game: "league" | "dota2" | "custom";
  source: string;
  target: string;
  crop: Rect;
  square: boolean;
  mode: "fullscreen" | "windowed";
  placement: "topCenter" | "center" | "bottomCenter" | "custom";
  x: number;
  y: number;
  width: number;
  height: number;
  scale: number;
  background: string;
  keepAspect: boolean;
  hideUi: boolean;
  fps: 0 | 30 | 60 | 90 | 120 | 144;
};

export type Status = {
  revision: number;
  phase: "idle" | "paused" | "selecting" | "starting" | "running" | "recovering" | "error";
  error: string | null;
  profile: Profile | null;
  stats: Stats | null;
};

export type Stats = {
  fps: number;
  dropped: number;
  processingMs: number;
  latencyMs: number | null;
  workingSetBytes: number | null;
  cpuPercent: number | null;
};

// Physical source-local pixels. Never add virtual desktop offsets or WebView DPI.
export function normalizeCrop(r: Rect, source: Pick<Monitor, "width" | "height">): Rect {
  return {
    x: r.x / source.width,
    y: r.y / source.height,
    width: r.width / source.width,
    height: r.height / source.height,
  };
}

export function pixelCrop(r: Rect, source: Pick<Monitor, "width" | "height">, square: boolean): Rect {
  const x = Math.round(r.x * source.width);
  const y = Math.round(r.y * source.height);
  const width = Math.round((r.x + r.width) * source.width) - x;
  const height = Math.round((r.y + r.height) * source.height) - y;
  const side = Math.min(width, height);
  return { x, y, width: square ? side : width, height: square ? side : height };
}

export const mapMirror = {
  editor: () => invoke<unknown>("map_mirror_editor"),
  saveEditor: (value: unknown) => invoke<void>("map_mirror_save_editor", { value }),
  pause: () => invoke<void>("map_mirror_pause"),
  monitors: () => invoke<Monitor[]>("map_mirror_monitors"),
  profiles: () => invoke<Profile[]>("map_mirror_profiles"),
  save: (profiles: Profile[]) => invoke<void>("map_mirror_save", { profiles }),
  select: (source: string, square: boolean) => invoke<Rect>("map_mirror_select", { source, square }),
  start: (profile: Profile) => invoke<void>("map_mirror_start", { profile }),
  stop: () => invoke<void>("map_mirror_stop"),
  status: () => invoke<Status>("map_mirror_status"),
  subscribe: (handler: (value: Status) => void) =>
    listen<Status>("map-mirror-status", event => handler(event.payload)),
};
