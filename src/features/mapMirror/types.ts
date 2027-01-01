export type DisplayId = string;

export type DisplayOrientation =
  | "landscape"
  | "portrait"
  | "landscape_flipped"
  | "portrait_flipped";

export type DisplayStatus = "available" | "unavailable" | "disconnected";

export interface DisplayRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface DisplayInfo {
  id: DisplayId;
  name: string;
  model?: string;
  diagonalInches?: number;
  /** Physical/virtual desktop coordinates in pixels. May be negative relative to primary origin (0, 0). */
  bounds: DisplayRect;
  /** Usable desktop work area excluding taskbar/docks. */
  workArea: DisplayRect;
  /** DPI scale factor (e.g. 1.0 = 100%, 1.25 = 125%, 1.5 = 150%, 2.0 = 200%). */
  scaleFactor: number;
  refreshRateHz: number | null;
  orientation: DisplayOrientation;
  isPrimary: boolean;
  status: DisplayStatus;
  statusReason?: string;
}

/** Capture rectangle in pixels relative to the top-left of the source display. */
export interface CaptureRegion {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type OutputBackground = "black" | "transparent" | "surface" | "blur";

export type OutputPresetId =
  | "top-center"
  | "top-left"
  | "top-right"
  | "center"
  | "bottom-left"
  | "bottom-right"
  | "fullscreen"
  | "custom";

export type TargetFps = 0 | 30 | 60 | 90 | 120 | 144;

/** Output window geometry and rendering parameters on the output display. */
export interface OutputPlacement {
  x: number;
  y: number;
  width: number;
  height: number;
  scale: number;
  targetFps: TargetFps;
  background: OutputBackground;
  fullscreen: boolean;
  preserveAspectRatio: boolean;
  preset: OutputPresetId;
  topMarginPx: number;
  snapToEdges: boolean;
}

export type GameProfileTag = "lol" | "dota2" | "custom";

export interface MirrorProfile {
  id: string;
  name: string;
  builtIn: boolean;
  gameTag: GameProfileTag;
  sourceDisplayId: DisplayId | null;
  outputDisplayId: DisplayId | null;
  captureRegion: CaptureRegion;
  aspectLocked: boolean;
  output: OutputPlacement;
  updatedAt: string;
  normalized?: CaptureRegion;
}

export type SessionStatus = "idle" | "starting" | "running" | "paused" | "error";

export interface SessionTelemetry {
  /** Real measured FPS from native backend, or null when unavailable. Never fabricated. */
  actualFps: number | null;
  actualFpsSource: "native" | "unavailable";
  frameDrops: number | null;
  latencyMs: number | null;
  processingMs?: number;
  cpuPercent?: number | null;
  workingSetBytes?: number | null;
  startedAt: string | null;
}

export type MirrorErrorCode =
  | "DISPLAY_CONFLICT"
  | "SOURCE_UNAVAILABLE"
  | "OUTPUT_UNAVAILABLE"
  | "DISPLAY_DISCONNECTED"
  | "CAPTURE_PERMISSION_DENIED"
  | "INVALID_REGION"
  | "BACKEND_UNAVAILABLE"
  | "SESSION_START_FAILED";

export interface MirrorError {
  code: MirrorErrorCode;
  message: string;
  recoverable: boolean;
  detail?: string;
}

export interface MirrorSessionState {
  status: SessionStatus;
  phase?: string;
  sessionId: string | null;
  profileId: string | null;
  profileName: string | null;
  sourceDisplayId: DisplayId | null;
  outputDisplayId: DisplayId | null;
  captureRegion: CaptureRegion | null;
  output: OutputPlacement | null;
  telemetry: SessionTelemetry;
  error: MirrorError | null;
}

export interface StartMirrorSessionRequest {
  gameTag?: GameProfileTag;
  square?: boolean;
  surface?: string;
  profileId: string;
  profileName: string;
  sourceDisplayId: DisplayId;
  outputDisplayId: DisplayId;
  captureRegion: CaptureRegion;
  output: OutputPlacement;
}

export interface PreviewFrameResult {
  source: "native" | "mock";
  /** Data URL or blob URL when native backend returns a real frame; null in mock mode. */
  imageUrl: string | null;
  capturedAt: string;
  width: number;
  height: number;
}

export type MapMirrorEvent =
  | { type: "displays_changed"; displays: DisplayInfo[] }
  | { type: "session_changed"; session: MirrorSessionState }
  | { type: "error"; error: MirrorError };

export type MockScenarioId =
  | "quad"
  | "triple"
  | "dual"
  | "single"
  | "quad-issue"
  | "empty"
  | "error";

export interface MapMirrorAdapter {
  readonly mode: "native" | "mock";
  listDisplays(): Promise<DisplayInfo[]>;
  getSession(): Promise<MirrorSessionState>;
  startSession(request: StartMirrorSessionRequest): Promise<MirrorSessionState>;
  pauseSession(): Promise<MirrorSessionState>;
  resumeSession(): Promise<MirrorSessionState>;
  stopSession(): Promise<MirrorSessionState>;
  updateCaptureRegion(region: CaptureRegion): Promise<MirrorSessionState>;
  updateOutput(output: OutputPlacement): Promise<MirrorSessionState>;
  capturePreviewFrame(displayId: DisplayId, region?: CaptureRegion): Promise<PreviewFrameResult>;
  subscribe(listener: (event: MapMirrorEvent) => void): () => void;
  /** Optional mock-only scenario switcher for QA and browser demo. */
  setMockScenario?(scenario: MockScenarioId): Promise<DisplayInfo[]>;
  getMockScenario?(): MockScenarioId;
}

export type MapMirrorScreenId = "displays" | "profiles" | "calibration" | "output" | "session";
