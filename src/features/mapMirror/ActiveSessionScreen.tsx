import {
  Activity,
  AlertTriangle,
  Crosshair,
  Pause,
  Play,
  Save,
  Square,
} from "lucide-react";
import { AssignmentValidation } from "./geometry";
import { MinimapPreviewCanvas } from "./MinimapPreviewCanvas";
import {
  CaptureRegion,
  DisplayInfo,
  MirrorProfile,
  MirrorSessionState,
  OutputPlacement,
} from "./types";

interface ActiveSessionScreenProps {
  session: MirrorSessionState;
  adapterMode: "native" | "mock";
  activeProfile: MirrorProfile;
  hasUnsavedChanges: boolean;
  sourceDisplay: DisplayInfo | null;
  outputDisplay: DisplayInfo | null;
  captureRegion: CaptureRegion;
  output: OutputPlacement;
  validation: AssignmentValidation;
  nativePreviewUrl: string | null;
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
  onRecalibrate: () => void;
  onGoToDisplays: () => void;
  onSaveProfile?: () => void;
}

const STATUS_META: Record<
  MirrorSessionState["status"],
  { label: string; tone: "output" | "warning" | "error" | "accent" }
> = {
  idle: { label: "Остановлена", tone: "accent" },
  starting: { label: "Запуск…", tone: "accent" },
  running: { label: "Трансляция активна", tone: "output" },
  paused: { label: "На паузе", tone: "warning" },
  error: { label: "Ошибка сессии", tone: "error" },
};

const PRESET_LABEL: Record<string, string> = {
  "top-center": "Top Center",
  "top-left": "Верх-лево",
  "top-right": "Верх-право",
  center: "Центр",
  "bottom-left": "Низ-лево",
  "bottom-right": "Низ-право",
  fullscreen: "Весь экран",
  custom: "Пользовательская",
};

export function ActiveSessionScreen({
  session,
  adapterMode,
  activeProfile,
  hasUnsavedChanges,
  sourceDisplay,
  outputDisplay,
  captureRegion,
  output,
  validation,
  nativePreviewUrl,
  onStart,
  onPause,
  onResume,
  onStop,
  onRecalibrate,
  onGoToDisplays,
  onSaveProfile,
}: ActiveSessionScreenProps) {
  const statusInfo = STATUS_META[session.status];
  const isRunning = session.status === "running";
  const isPaused = session.status === "paused";
  const isActive = isRunning || isPaused || session.status === "starting";

  // Honest telemetry: never render fabricated FPS as real data
  const hasRealFps =
    session.telemetry.actualFpsSource === "native" &&
    typeof session.telemetry.actualFps === "number" &&
    Number.isFinite(session.telemetry.actualFps);

  return (
    <div className="mm-split mm-screen-stage">
      {/* Left: Compact Active Session Control Cockpit */}
      <section className="mm-panel" aria-label="Активная трансляция">
        <div className="mm-panel-head">
          <h2>
            <Activity size={16} /> Состояние трансляции
          </h2>
          <span className="mm-badge" data-tone={statusInfo.tone}>
            {statusInfo.label}
          </span>
        </div>

        {/* Status rail */}
        <div
          className="mm-banner"
          data-tone={
            isRunning ? "success" : isPaused ? "warning" : session.status === "error" ? "error" : "info"
          }
          role="status"
        >
          <div>
            <strong>
              {isRunning
                ? "Дублирование области активно"
                : isPaused
                  ? "Трансляция приостановлена"
                  : session.status === "error"
                    ? "Не удалось продолжить трансляцию"
                    : session.phase === "recovering" ? "Восстановление" : session.status === "starting" ? "Ожидание" : "Готово к запуску"}
            </strong>
            <div className="mm-panel-sub mt-0.5">
              {session.error
                ? session.error.message
                : isActive
                  ? adapterMode === "mock"
                    ? "Запущено в браузерном демо-режиме. В Desktop-приложении Windows работает нативный захват WGC + D3D11."
                    : isRunning ? "Нативный захват экрана работает в реальном времени." : isPaused ? "Окно закрыто. Настройки сохранены до продолжения." : "Ожидание Windows"
                  : validation.valid
                    ? "Маршрут, профиль и область вывода настроены."
                    : validation.error?.message || "Завершите настройку мониторов перед запуском."}
            </div>
          </div>
        </div>

        {/* Error / conflict shortcut */}
        {!validation.valid && (
          <div className="mm-banner" data-tone="warning">
            <div className="flex items-start gap-2">
              <AlertTriangle size={15} className="shrink-0 mt-0.5" style={{ color: "var(--d-warning)" }} />
              <span>{validation.error?.message}</span>
            </div>
            <button type="button" className="mm-btn mm-btn-sm" onClick={onGoToDisplays}>
              Экраны
            </button>
          </div>
        )}

        {/* Core Route & Telemetry Spec Grid */}
        <div className="mm-kv-grid">
          <div className="mm-kv">
            <small>Источник (Source)</small>
            <strong>{sourceDisplay ? sourceDisplay.name : "Не назначен"}</strong>
            {sourceDisplay && (
              <span className="mm-mono text-[10.5px]" style={{ color: "var(--d-muted)" }}>
                {captureRegion.width}×{captureRegion.height} @ {captureRegion.x},{captureRegion.y}
              </span>
            )}
          </div>
          <div className="mm-kv">
            <small>Монитор вывода (Output)</small>
            <strong>{outputDisplay ? outputDisplay.name : "Не назначен"}</strong>
            {outputDisplay && (
              <span className="mm-mono text-[10.5px]" style={{ color: "var(--d-muted)" }}>
                {PRESET_LABEL[output.preset] ?? output.preset} · {output.width}×{output.height}
              </span>
            )}
          </div>
          <div className="mm-kv">
            <small>Активный профиль</small>
            <strong>
              {activeProfile.name}
              {hasUnsavedChanges ? " *" : ""}
            </strong>
            <span className="text-[10.5px]" style={{ color: "var(--d-muted)" }}>
              {activeProfile.builtIn ? "Встроенный" : "Пользовательский"} · цель {output.targetFps ? output.targetFps + " FPS" : "Auto"}
            </span>
          </div>
          <div className="mm-kv">
            <small>Фактический FPS</small>
            <strong className="mm-mono">
              {hasRealFps ? `${Math.round(session.telemetry.actualFps!)} FPS` : "Нет данных"}
            </strong>
            <span className="text-[10.5px]" style={{ color: "var(--d-muted)" }}>
              {hasRealFps
                ? "Нативная телеметрия"
                : adapterMode === "mock"
                  ? "Ожидание нативного backend"
                  : "Метрика не поступила"}
            </span>
          </div>
        </div>

        {hasRealFps && (
          <div className="flex flex-col gap-1">
            <div className="mm-telemetry-strip" aria-label="Нативная телеметрия процесса">
              <div className="mm-telemetry-cell">
                <small>CPU</small>
                <strong className="mm-mono">
                  {session.telemetry.cpuPercent != null ? `${session.telemetry.cpuPercent.toFixed(2)}%` : "—"}
                </strong>
              </div>
              <div className="mm-telemetry-cell">
                <small>RAM</small>
                <strong className="mm-mono">
                  {session.telemetry.workingSetBytes ? `${Math.round(session.telemetry.workingSetBytes / 1048576)} МБ` : "—"}
                </strong>
              </div>
              <div className="mm-telemetry-cell">
                <small>Обработка</small>
                <strong className="mm-mono">
                  {session.telemetry.processingMs != null ? `${session.telemetry.processingMs.toFixed(2)} мс` : "—"}
                </strong>
              </div>
              <div className="mm-telemetry-cell">
                <small>Пропуски</small>
                <strong className="mm-mono">{session.telemetry.frameDrops ?? "—"}</strong>
              </div>
              <div className="mm-telemetry-cell">
                <small>Возраст кадра</small>
                <strong className="mm-mono">
                  {session.telemetry.latencyMs != null ? `${session.telemetry.latencyMs.toFixed(1)} мс` : "—"}
                </strong>
              </div>
            </div>
            <span className="text-[10.5px]" style={{ color: "var(--d-muted)" }}>
              Обработка — время CPU в Rust до Present, не полная задержка между панелями.
            </span>
          </div>
        )}
        {/* Primary transport actions */}
        <div className="flex items-center gap-2 flex-wrap pt-1">
          {!isActive ? (
            <button
              type="button"
              className="mm-btn mm-btn-primary flex-1"
              disabled={!validation.valid}
              onClick={onStart}
            >
              <Play size={14} /> Запустить трансляцию
            </button>
          ) : (
            <>
              {isRunning ? (
                <button type="button" className="mm-btn flex-1" onClick={onPause}>
                  <Pause size={14} /> Пауза
                </button>
              ) : (
                <button type="button" className="mm-btn mm-btn-primary flex-1" disabled={!isPaused} onClick={onResume}>
                  <Play size={14} /> Продолжить
                </button>
              )}
              <button type="button" className="mm-btn mm-btn-danger flex-1" onClick={onStop}>
                <Square size={14} /> Остановить
              </button>
            </>
          )}

          <button type="button" className="mm-btn" onClick={onRecalibrate}>
            <Crosshair size={14} /> Повторная калибровка
          </button>

          {onSaveProfile && hasUnsavedChanges && (
            <button type="button" className="mm-btn" onClick={onSaveProfile}>
              <Save size={13} /> Сохранить в профиль
            </button>
          )}
        </div>
      </section>

      {/* Right: Compact Live Preview Card */}
      <aside className="mm-panel" aria-label="Контрольный предпросмотр сессии">
        <div className="mm-panel-head">
          <h2>Контроль области</h2>
          <span className="mm-badge">{adapterMode === "mock" ? "Макет (Mock)" : "Схема"}</span>
        </div>

        <div
          className="w-full rounded-[6px] border p-3 flex items-center justify-center relative"
          style={{
            background: "var(--d-field)",
            borderColor: isRunning ? "var(--d-success)" : "var(--d-line)",
            minHeight: "184px",
          }}
        >
          <div
            className="border rounded-[4px] overflow-hidden relative"
            style={{
              borderColor: isRunning ? "var(--d-success)" : "var(--d-line)",
              aspectRatio: `${captureRegion.width} / ${captureRegion.height}`,
              height: "152px",
              opacity: isPaused ? 0.58 : 1,
              transition: "opacity 180ms ease",
            }}
          >
            <MinimapPreviewCanvas
              mode="crop"
              gameTag={activeProfile.gameTag}
              sourceWidth={sourceDisplay?.bounds.width ?? 2560}
              sourceHeight={sourceDisplay?.bounds.height ?? 1440}
              captureRegion={captureRegion}
              nativeImageUrl={nativePreviewUrl}
              label="Контрольный предпросмотр области захвата"
            />
            {isPaused && (
              <div
                className="absolute inset-0 flex items-center justify-center text-[11px] font-extrabold uppercase tracking-wider"
                style={{ background: "rgba(10, 14, 20, 0.55)", color: "#f2f3f5" }}
              >
                Пауза
              </div>
            )}
          </div>
        </div>

        <div className="text-[11.5px] leading-snug" style={{ color: "var(--d-muted)" }}>
          {adapterMode === "mock"
            ? "Телеметрия FPS, CPU, RAM и живой вывод доступны в нативном Desktop-приложении Windows 11."
            : "Показатели обновляются напрямую из нативного конвейера захвата WGC + D3D11."}
        </div>
      </aside>
    </div>
  );
}
