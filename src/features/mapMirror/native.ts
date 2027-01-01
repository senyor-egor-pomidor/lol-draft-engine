import { mapMirror, normalizeCrop, pixelCrop, type Monitor, type Profile, type Status } from "../../mapMirror";
import { IDLE_SESSION } from "./adapter";
import { createBuiltInProfiles, parseProfile } from "./profiles";
import type {
  CaptureRegion, DisplayInfo, MapMirrorAdapter, MapMirrorEvent, MirrorProfile,
  MirrorSessionState, OutputPlacement, PreviewFrameResult, StartMirrorSessionRequest,
} from "./types";

export function displayInfo(m: Monitor, index: number): DisplayInfo {
  const { x, y, width, height } = m;
  return {
    id: m.id, name: "Экран " + (index + 1) + (m.primary ? " · основной" : ""),
    bounds: { x, y, width, height }, workArea: { x, y, width, height },
    scaleFactor: m.dpi / 96, refreshRateHz: m.hz, isPrimary: m.primary,
    orientation: m.rotation === 90 ? "portrait" : m.rotation === 180 ? "landscape_flipped"
      : m.rotation === 270 ? "portrait_flipped" : "landscape",
    status: "available",
  };
}

export function toNative(r: StartMirrorSessionRequest, source: Monitor): Profile {
  const o = r.output;
  if (source.id !== r.sourceDisplayId || source.id === r.outputDisplayId)
    throw new Error("Проверьте назначение мониторов");
  return {
    name: r.profileName, game: r.gameTag === "lol" ? "league" : r.gameTag ?? "custom",
    source: source.id, target: r.outputDisplayId, crop: normalizeCrop(r.captureRegion, source),
    square: !!r.square, mode: o.fullscreen ? "fullscreen" : "windowed",
    placement: o.preset === "top-center" && !o.topMarginPx ? "topCenter" :
      o.preset === "center" ? "center" : "custom",
    x: o.x, y: o.y, width: o.width, height: o.height, scale: 1,
    keepAspect: o.preserveAspectRatio, hideUi: true, fps: o.targetFps,
    background: o.background === "surface" ? r.surface ?? "#191e25" : "#000000",
  };
}

export type Editor = { profiles: MirrorProfile[]; active: string };

export function parseEditor(raw: unknown): Editor {
  if (raw === null) return { profiles: createBuiltInProfiles(null, null), active: "builtin-lol" };
  const editor = raw as Editor;
  const profiles = editor.profiles.map(item => {
    const p = parseProfile(item);
    const c = p?.normalized;
    if (!p || ![0,30,60,90,120,144].includes(p.output.targetFps) ||
        !["black","surface"].includes(p.output.background) ||
        !["top-center","center","top-left","top-right","bottom-left","bottom-right","fullscreen","custom"].includes(p.output.preset) ||
        (c && !(c.x >= 0 && c.y >= 0 && c.width > 0 && c.height > 0 &&
          c.x+c.width <= 1.000000000001 && c.y+c.height <= 1.000000000001))) {
      throw new Error("Ошибка профиля Map Mirror. Проверьте map-mirror-editor-v1.json");
    }
    return p;
  });
  if (!profiles.some(p => p.id === editor.active)) throw new Error("Активный профиль отсутствует");
  return { profiles, active: editor.active };
}

export class NativeMapMirrorAdapter implements MapMirrorAdapter {
  readonly mode = "native";
  private monitors: Monitor[] = [];
  private snapshot?: Status;
  private listeners = new Set<(e: MapMirrorEvent) => void>();
  private commands = Promise.resolve();
  private request?: StartMirrorSessionRequest;
  private startedAt: string | null = null;
  private readId = 0;
  private starting = false;

  constructor(private api = mapMirror) {}

  async listDisplays() {
    const id = ++this.readId;
    const monitors = await this.api.monitors();
    if (id === this.readId) this.monitors = monitors;
    return this.monitors.map(displayInfo);
  }

  private accept(s: Status): MirrorSessionState {
    if (!this.snapshot || s.revision > this.snapshot.revision) {
      this.snapshot = s;
      if (s.phase === "running" && !this.startedAt) this.startedAt = new Date().toISOString();
      if (["idle","starting","error"].includes(s.phase)) this.startedAt = null;
      this.emit({ type: "session_changed", session: this.state() });
    }
    return this.state();
  }

  private state(): MirrorSessionState {
    const s = this.snapshot;
    if (!s) return IDLE_SESSION;
    const p = s.profile;
    const source = this.monitors.find(m => m.id === p?.source);
    const stats = s.stats;
    const status = s.phase === "selecting" || s.phase === "recovering" ? "starting" : s.phase;
    const req = this.request?.profileName === p?.name ? this.request : undefined;
    return {
      status, phase: s.phase, sessionId: this.startedAt,
      sourceDisplayId: p?.source ?? null, outputDisplayId: p?.target ?? null,
      profileName: p?.name ?? null, profileId: req?.profileId ?? null,
      captureRegion: p && source ? pixelCrop(p.crop, source, p.square) : null,
      output: p ? {
        x:p.x, y:p.y, width:p.width, height:p.height, scale:1,
        targetFps:p.fps, fullscreen:p.mode === "fullscreen", preserveAspectRatio:p.keepAspect,
        preset:req?.output.preset ?? (p.placement === "topCenter" ? "top-center" : "custom"),
        background:p.background === "#000000" ? "black" : "surface",
        topMarginPx:req?.output.topMarginPx ?? 0, snapToEdges:false,
      } : null,
      telemetry: {
        actualFps:stats?.fps ?? null, actualFpsSource:stats ? "native" : "unavailable",
        latencyMs:stats?.latencyMs ?? null, frameDrops:stats?.dropped ?? null,
        processingMs:stats?.processingMs, workingSetBytes:stats?.workingSetBytes,
        cpuPercent:stats?.cpuPercent, startedAt:this.startedAt,
      },
      error:s.error ? {code:s.phase === "recovering" ? "DISPLAY_DISCONNECTED" : "SESSION_START_FAILED",
        message:s.error, recoverable:true} : null,
    };
  }

  private emit(e: MapMirrorEvent) { this.listeners.forEach(fn => fn(e)); }
  private fail = (error: unknown) => this.emit({ type:"error", error:{
    code:"BACKEND_UNAVAILABLE", message:"Map Mirror: " + String(error), recoverable:true,
  }});

  subscribe(fn: (e:MapMirrorEvent) => void) {
    this.listeners.add(fn);
    let disposed = false;
    let off: (() => void) | undefined;
    this.api.subscribe(s => { if (!disposed) this.accept(s); }).then(unlisten => {
      if (disposed) { unlisten(); return; }
      off = unlisten;
      return this.getSession();
    }).catch(this.fail);
    return () => { disposed = true; off?.(); this.listeners.delete(fn); };
  }

  async getSession() { return this.accept(await this.api.status()); }

  private enqueue(action: () => Promise<void>) {
    const operation = this.commands.then(async () => {
      await action();
      return this.getSession();
    });
    this.commands = operation.then(() => {}, this.fail);
    return operation.catch(() => this.state());
  }

  async startSession(req: StartMirrorSessionRequest) {
    if (this.starting) return this.state();
    this.starting = true;
    try {
      return await this.enqueue(async () => {
        const source = this.monitors.find(m => m.id === req.sourceDisplayId);
        if (!source) throw new Error("Экран-источник недоступен");
        this.request = req;
        await this.api.start(toNative(req,source));
      });
    } finally { this.starting = false; }
  }

  stopSession() { return this.enqueue(() => this.api.stop()); }
  pauseSession() { return this.enqueue(() => this.api.pause()); }
  resumeSession() {
    const s = this.snapshot;
    return this.enqueue(async () => {
      if (s?.phase === "paused" && s.profile) await this.api.start(s.profile);
    });
  }

  async select(id: string, square: boolean) {
    const monitor = this.monitors.find(m => m.id === id);
    if (!monitor) throw new Error("Источник недоступен");
    await this.commands;
    await this.api.stop();
    return pixelCrop(await this.api.select(id,square), monitor,square);
  }

  // The editor applies a complete configuration on explicit Start / Preview only.
  async updateCaptureRegion(_region:CaptureRegion) { return this.state(); }
  async updateOutput(_output:OutputPlacement) { return this.state(); }
  async capturePreviewFrame(): Promise<PreviewFrameResult> {
    throw new Error("Просмотр доступен в отдельном окне Windows");
  }
}
