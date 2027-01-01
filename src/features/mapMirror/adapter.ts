import { validateDisplayAssignment } from "./geometry";
import {
  CaptureRegion,
  DisplayId,
  DisplayInfo,
  MapMirrorAdapter,
  MapMirrorEvent,
  MirrorSessionState,
  MockScenarioId,
  OutputPlacement,
  PreviewFrameResult,
  StartMirrorSessionRequest,
} from "./types";

/**
 * Built-in hardware topologies for the isolated Mock adapter.
 * Layout rendering NEVER hardcodes these — it reads bounds/DPI/orientation dynamically.
 */
export const MOCK_DISPLAY_SCENARIOS: Record<MockScenarioId, DisplayInfo[]> = {
  /**
   * 4-monitor desk setup matching user workspace:
   * - Top 34" ultrawide 3440×1440 (negative X & Y relative to primary)
   * - Center Lenovo 27" 2560×1440 at origin (0, 0), 125% DPI
   * - Left portrait side monitor 1080×1920 (negative X)
   * - Right landscape side monitor 1920×1080 (positive X, 150% DPI)
   */
  quad: [
    {
      id: "disp-top-34",
      name: "UltraWide 34\"",
      model: "34\" WQHD",
      diagonalInches: 34,
      bounds: { x: -440, y: -1440, width: 3440, height: 1440 },
      workArea: { x: -440, y: -1440, width: 3440, height: 1400 },
      scaleFactor: 1.0,
      refreshRateHz: 144,
      orientation: "landscape",
      isPrimary: false,
      status: "available",
    },
    {
      id: "disp-center-27",
      name: "Lenovo 27\"",
      model: "Lenovo 27\" QHD",
      diagonalInches: 27,
      bounds: { x: 0, y: 0, width: 2560, height: 1440 },
      workArea: { x: 0, y: 0, width: 2560, height: 1392 },
      scaleFactor: 1.25,
      refreshRateHz: 165,
      orientation: "landscape",
      isPrimary: true,
      status: "available",
    },
    {
      id: "disp-left-side",
      name: "Side Left 24\"",
      model: "24\" FHD Portrait",
      diagonalInches: 24,
      bounds: { x: -1080, y: 0, width: 1080, height: 1920 },
      workArea: { x: -1080, y: 0, width: 1080, height: 1872 },
      scaleFactor: 1.0,
      refreshRateHz: 60,
      orientation: "portrait",
      isPrimary: false,
      status: "available",
    },
    {
      id: "disp-right-side",
      name: "Side Right 24\"",
      model: "24\" FHD",
      diagonalInches: 24,
      bounds: { x: 2560, y: 180, width: 1920, height: 1080 },
      workArea: { x: 2560, y: 180, width: 1920, height: 1032 },
      scaleFactor: 1.5,
      refreshRateHz: 75,
      orientation: "landscape",
      isPrimary: false,
      status: "available",
    },
  ],

  triple: [
    {
      id: "disp-top-34",
      name: "UltraWide 34\"",
      model: "34\" WQHD",
      diagonalInches: 34,
      bounds: { x: -440, y: -1440, width: 3440, height: 1440 },
      workArea: { x: -440, y: -1440, width: 3440, height: 1400 },
      scaleFactor: 1.0,
      refreshRateHz: 144,
      orientation: "landscape",
      isPrimary: false,
      status: "available",
    },
    {
      id: "disp-center-27",
      name: "Lenovo 27\"",
      model: "Lenovo 27\" QHD",
      diagonalInches: 27,
      bounds: { x: 0, y: 0, width: 2560, height: 1440 },
      workArea: { x: 0, y: 0, width: 2560, height: 1392 },
      scaleFactor: 1.25,
      refreshRateHz: 165,
      orientation: "landscape",
      isPrimary: true,
      status: "available",
    },
    {
      id: "disp-left-side",
      name: "Side Left 24\"",
      model: "24\" FHD Portrait",
      diagonalInches: 24,
      bounds: { x: -1080, y: 0, width: 1080, height: 1920 },
      workArea: { x: -1080, y: 0, width: 1080, height: 1872 },
      scaleFactor: 1.0,
      refreshRateHz: 60,
      orientation: "portrait",
      isPrimary: false,
      status: "available",
    },
  ],

  dual: [
    {
      id: "disp-center-27",
      name: "Lenovo 27\"",
      model: "Lenovo 27\" QHD",
      diagonalInches: 27,
      bounds: { x: 0, y: 0, width: 2560, height: 1440 },
      workArea: { x: 0, y: 0, width: 2560, height: 1392 },
      scaleFactor: 1.25,
      refreshRateHz: 165,
      orientation: "landscape",
      isPrimary: true,
      status: "available",
    },
    {
      id: "disp-right-side",
      name: "Side Right 24\"",
      model: "24\" FHD",
      diagonalInches: 24,
      bounds: { x: 2560, y: 180, width: 1920, height: 1080 },
      workArea: { x: 2560, y: 180, width: 1920, height: 1032 },
      scaleFactor: 1.0,
      refreshRateHz: 144,
      orientation: "landscape",
      isPrimary: false,
      status: "available",
    },
  ],

  single: [
    {
      id: "disp-center-27",
      name: "Lenovo 27\"",
      model: "Lenovo 27\" QHD",
      diagonalInches: 27,
      bounds: { x: 0, y: 0, width: 2560, height: 1440 },
      workArea: { x: 0, y: 0, width: 2560, height: 1392 },
      scaleFactor: 1.25,
      refreshRateHz: 165,
      orientation: "landscape",
      isPrimary: true,
      status: "available",
    },
  ],

  "quad-issue": [
    {
      id: "disp-top-34",
      name: "UltraWide 34\"",
      model: "34\" WQHD",
      diagonalInches: 34,
      bounds: { x: -440, y: -1440, width: 3440, height: 1440 },
      workArea: { x: -440, y: -1440, width: 3440, height: 1400 },
      scaleFactor: 1.0,
      refreshRateHz: 144,
      orientation: "landscape",
      isPrimary: false,
      status: "available",
    },
    {
      id: "disp-center-27",
      name: "Lenovo 27\"",
      model: "Lenovo 27\" QHD",
      diagonalInches: 27,
      bounds: { x: 0, y: 0, width: 2560, height: 1440 },
      workArea: { x: 0, y: 0, width: 2560, height: 1392 },
      scaleFactor: 1.25,
      refreshRateHz: 165,
      orientation: "landscape",
      isPrimary: true,
      status: "available",
    },
    {
      id: "disp-left-side",
      name: "Side Left 24\"",
      model: "24\" FHD Portrait",
      diagonalInches: 24,
      bounds: { x: -1080, y: 0, width: 1080, height: 1920 },
      workArea: { x: -1080, y: 0, width: 1080, height: 1872 },
      scaleFactor: 1.0,
      refreshRateHz: 60,
      orientation: "portrait",
      isPrimary: false,
      status: "unavailable",
      statusReason: "Защищённый вывод (DRM / HDCP)",
    },
    {
      id: "disp-right-side",
      name: "Side Right 24\"",
      model: "24\" FHD",
      diagonalInches: 24,
      bounds: { x: 2560, y: 180, width: 1920, height: 1080 },
      workArea: { x: 2560, y: 180, width: 1920, height: 1032 },
      scaleFactor: 1.75,
      refreshRateHz: 75,
      orientation: "landscape",
      isPrimary: false,
      status: "disconnected",
      statusReason: "Кабель DisplayPort отключён",
    },
  ],

  empty: [],
  error: [],
};

export const IDLE_SESSION: MirrorSessionState = {
  status: "idle",
  sessionId: null,
  profileId: null,
  profileName: null,
  sourceDisplayId: null,
  outputDisplayId: null,
  captureRegion: null,
  output: null,
  telemetry: {
    actualFps: null,
    actualFpsSource: "unavailable",
    frameDrops: null,
    latencyMs: null,
    startedAt: null,
  },
  error: null,
};

export class MockMapMirrorAdapter implements MapMirrorAdapter {
  readonly mode = "mock" as const;
  private scenario: MockScenarioId;
  private displays: DisplayInfo[];
  private session: MirrorSessionState;
  private listeners = new Set<(event: MapMirrorEvent) => void>();

  constructor(initialScenario: MockScenarioId = "quad") {
    this.scenario = initialScenario;
    this.displays = this.cloneDisplays(MOCK_DISPLAY_SCENARIOS[initialScenario] ?? MOCK_DISPLAY_SCENARIOS.quad);
    this.session = { ...IDLE_SESSION, telemetry: { ...IDLE_SESSION.telemetry } };
  }

  private cloneDisplays(items: DisplayInfo[]): DisplayInfo[] {
    return items.map((d) => ({
      ...d,
      bounds: { ...d.bounds },
      workArea: { ...d.workArea },
    }));
  }

  private emit(event: MapMirrorEvent) {
    this.listeners.forEach((fn) => fn(event));
  }

  getMockScenario(): MockScenarioId {
    return this.scenario;
  }

  async setMockScenario(scenario: MockScenarioId): Promise<DisplayInfo[]> {
    this.scenario = scenario;
    this.displays = this.cloneDisplays(MOCK_DISPLAY_SCENARIOS[scenario] ?? []);

    if (scenario === "error") {
      const err = {
        code: "CAPTURE_PERMISSION_DENIED" as const,
        message: "Не удалось получить доступ к Desktop Duplication API (симуляция ошибки).",
        recoverable: true,
        detail: "DXGI_ERROR_ACCESS_DENIED",
      };
      this.session = {
        ...IDLE_SESSION,
        status: "error",
        error: err,
        telemetry: { ...IDLE_SESSION.telemetry },
      };
      this.emit({ type: "displays_changed", displays: this.cloneDisplays(this.displays) });
      this.emit({ type: "session_changed", session: { ...this.session } });
      this.emit({ type: "error", error: err });
      throw new Error(err.message);
    }

    if (this.session.status === "running" || this.session.status === "paused") {
      const check = validateDisplayAssignment(
        this.session.sourceDisplayId,
        this.session.outputDisplayId,
        this.displays,
      );
      if (!check.valid && check.error) {
        this.session = {
          ...this.session,
          status: "error",
          error: check.error,
        };
        this.emit({ type: "session_changed", session: { ...this.session } });
      }
    } else if (this.session.status === "error") {
      this.session = { ...IDLE_SESSION, telemetry: { ...IDLE_SESSION.telemetry } };
      this.emit({ type: "session_changed", session: { ...this.session } });
    }

    this.emit({ type: "displays_changed", displays: this.cloneDisplays(this.displays) });
    return this.cloneDisplays(this.displays);
  }

  async listDisplays(): Promise<DisplayInfo[]> {
    if (this.scenario === "error") {
      throw new Error("Не удалось перечислить мониторы: Desktop Duplication API недоступен.");
    }
    return this.cloneDisplays(this.displays);
  }

  async getSession(): Promise<MirrorSessionState> {
    return {
      ...this.session,
      telemetry: { ...this.session.telemetry },
    };
  }

  async startSession(request: StartMirrorSessionRequest): Promise<MirrorSessionState> {
    if (this.scenario === "error") {
      const err = {
        code: "CAPTURE_PERMISSION_DENIED" as const,
        message: "Нет прав на захват экрана (симуляция ошибки backend).",
        recoverable: true,
      };
      this.session = { ...IDLE_SESSION, status: "error", error: err };
      this.emit({ type: "session_changed", session: { ...this.session } });
      return { ...this.session };
    }

    const validation = validateDisplayAssignment(
      request.sourceDisplayId,
      request.outputDisplayId,
      this.displays,
    );
    if (!validation.valid && validation.error) {
      this.session = {
        ...IDLE_SESSION,
        status: "error",
        profileId: request.profileId,
        profileName: request.profileName,
        sourceDisplayId: request.sourceDisplayId,
        outputDisplayId: request.outputDisplayId,
        error: validation.error,
      };
      this.emit({ type: "session_changed", session: { ...this.session } });
      return { ...this.session };
    }

    if (request.captureRegion.width < 64 || request.captureRegion.height < 64) {
      const err = {
        code: "INVALID_REGION" as const,
        message: "Область захвата слишком мала (минимум 64×64 px).",
        recoverable: true,
      };
      this.session = { ...IDLE_SESSION, status: "error", error: err };
      this.emit({ type: "session_changed", session: { ...this.session } });
      return { ...this.session };
    }

    // Honest telemetry: mock adapter NEVER fabricates actual FPS.
    this.session = {
      status: "running",
      sessionId: `mock-session-${Date.now().toString(36)}`,
      profileId: request.profileId,
      profileName: request.profileName,
      sourceDisplayId: request.sourceDisplayId,
      outputDisplayId: request.outputDisplayId,
      captureRegion: { ...request.captureRegion },
      output: { ...request.output },
      telemetry: {
        actualFps: null,
        actualFpsSource: "unavailable",
        frameDrops: null,
        latencyMs: null,
        startedAt: new Date().toISOString(),
      },
      error: null,
    };
    this.emit({ type: "session_changed", session: { ...this.session } });
    return { ...this.session };
  }

  async pauseSession(): Promise<MirrorSessionState> {
    if (this.session.status !== "running") return { ...this.session };
    this.session = { ...this.session, status: "paused" };
    this.emit({ type: "session_changed", session: { ...this.session } });
    return { ...this.session };
  }

  async resumeSession(): Promise<MirrorSessionState> {
    if (this.session.status !== "paused") return { ...this.session };
    this.session = { ...this.session, status: "running", error: null };
    this.emit({ type: "session_changed", session: { ...this.session } });
    return { ...this.session };
  }

  async stopSession(): Promise<MirrorSessionState> {
    this.session = { ...IDLE_SESSION, telemetry: { ...IDLE_SESSION.telemetry } };
    this.emit({ type: "session_changed", session: { ...this.session } });
    return { ...this.session };
  }

  async updateCaptureRegion(region: CaptureRegion): Promise<MirrorSessionState> {
    if (this.session.status === "running" || this.session.status === "paused") {
      this.session = { ...this.session, captureRegion: { ...region } };
      this.emit({ type: "session_changed", session: { ...this.session } });
    }
    return { ...this.session };
  }

  async updateOutput(output: OutputPlacement): Promise<MirrorSessionState> {
    if (this.session.status === "running" || this.session.status === "paused") {
      this.session = { ...this.session, output: { ...output } };
      this.emit({ type: "session_changed", session: { ...this.session } });
    }
    return { ...this.session };
  }

  async capturePreviewFrame(
    displayId: DisplayId,
    region?: CaptureRegion,
  ): Promise<PreviewFrameResult> {
    const disp = this.displays.find((d) => d.id === displayId);
    return {
      source: "mock",
      imageUrl: null,
      capturedAt: new Date().toISOString(),
      width: region?.width ?? disp?.bounds.width ?? 2560,
      height: region?.height ?? disp?.bounds.height ?? 1440,
    };
  }

  subscribe(listener: (event: MapMirrorEvent) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
}

export function createMapMirrorAdapter(initialScenario: MockScenarioId = "quad"): MapMirrorAdapter {
  if (typeof window !== "undefined" && ("__TAURI_INTERNALS__" in window ||
      new URLSearchParams(location.search).get("demo") !== "1")) {
    throw new Error("Демоадаптер доступен только в браузере с ?demo=1");
  }
  return new MockMapMirrorAdapter(initialScenario);
}
