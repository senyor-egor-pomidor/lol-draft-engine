import { useMemo, useRef, useState } from "react";
import {
  ArrowUp,
  ChevronDown,
  Maximize2,
  MonitorPlay,
  Move,
  Save,
  SlidersHorizontal,
} from "lucide-react";
import {
  clampOutputPlacement,
  computeOutputPreset,
  findDisplayDirectlyAbove,
  formatDpiPercent,
} from "./geometry";
import { MinimapPreviewCanvas } from "./MinimapPreviewCanvas";
import {
  CaptureRegion,
  DisplayInfo,
  GameProfileTag,
  OutputBackground,
  OutputPlacement,
  OutputPresetId,
  TargetFps,
} from "./types";

interface OutputScreenProps {
  native: boolean;
  displays: DisplayInfo[];
  sourceDisplay: DisplayInfo | null;
  outputDisplay: DisplayInfo | null;
  gameTag: GameProfileTag;
  captureRegion: CaptureRegion;
  output: OutputPlacement;
  nativePreviewUrl: string | null;
  canApplyNative?: boolean;
  isActiveSession?: boolean;
  hasUnsavedChanges?: boolean;
  onApplyNativePreview?: () => void;
  onSaveProfile?: () => void;
  onChangeOutput: (next: OutputPlacement) => void;
  onGoToDisplays: () => void;
}

const FPS_OPTIONS: TargetFps[] = [30, 60, 90, 120, 144];
const SCALE_CHIPS = [1, 1.25, 1.6, 2];

const PRESETS: { id: OutputPresetId; label: string; primary?: boolean }[] = [
  { id: "top-center", label: "Top Center", primary: true },
  { id: "top-left", label: "Верх-лево" },
  { id: "top-right", label: "Верх-право" },
  { id: "center", label: "Центр" },
  { id: "bottom-left", label: "Низ-лево" },
  { id: "bottom-right", label: "Низ-право" },
  { id: "fullscreen", label: "Весь экран" },
];

const BG_OPTIONS: { id: OutputBackground; label: string }[] = [
  { id: "black", label: "Чёрный" },
  { id: "transparent", label: "Прозрачный" },
  { id: "surface", label: "Фон темы" },
  { id: "blur", label: "Размытие" },
];

export function OutputScreen({
  native,
  displays,
  sourceDisplay,
  outputDisplay,
  gameTag,
  captureRegion,
  output,
  nativePreviewUrl,
  canApplyNative = false,
  isActiveSession = false,
  hasUnsavedChanges = false,
  onApplyNativePreview,
  onSaveProfile,
  onChangeOutput,
  onGoToDisplays,
}: OutputScreenProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    originX: number;
    originY: number;
  } | null>(null);
  const [advancedOpen, setAdvancedOpen] = useState(false);

  const upperDisplay = useMemo(
    () => findDisplayDirectlyAbove(outputDisplay, displays),
    [outputDisplay, displays],
  );

  if (!outputDisplay) {
    return (
      <section className="mm-panel mm-screen-stage">
        <div className="mm-banner" data-tone="warning">
          <div>
            <strong>Монитор вывода не выбран</strong>
            <div className="mm-panel-sub mt-0.5">
              Назначьте монитор вывода (Output) на экране «Экраны», чтобы расположить окно карты.
            </div>
          </div>
          <button type="button" className="mm-btn mm-btn-sm mm-btn-primary" onClick={onGoToDisplays}>
            К экранам
          </button>
        </div>
      </section>
    );
  }

  const outW = outputDisplay.bounds.width;
  const outH = outputDisplay.bounds.height;
  const srcW = sourceDisplay?.bounds.width ?? 2560;
  const srcH = sourceDisplay?.bounds.height ?? 1440;

  const leftPct = (output.x / outW) * 100;
  const topPct = (output.y / outH) * 100;
  const widthPct = (output.width / outW) * 100;
  const heightPct = (output.height / outH) * 100;

  const isHorizontallyCentered = Math.abs(output.x - Math.round((outW - output.width) / 2)) <= 6;

  const applyPreset = (preset: OutputPresetId) => {
    onChangeOutput(computeOutputPreset(preset, outputDisplay, captureRegion, output));
  };

  const applyScale = (nextScale: number) => {
    const ratio = captureRegion.height > 0 ? captureRegion.width / captureRegion.height : 1;
    const width = Math.round(captureRegion.width * nextScale);
    const height = output.preserveAspectRatio
      ? Math.round(width / ratio)
      : Math.round(captureRegion.height * nextScale);
    const base: OutputPlacement = {
      ...output,
      scale: nextScale,
      fullscreen: false,
      width,
      height,
    };
    if (output.preset !== "custom" && output.preset !== "fullscreen") {
      onChangeOutput(computeOutputPreset(output.preset, outputDisplay, captureRegion, base));
    } else {
      onChangeOutput(clampOutputPlacement({ ...base, preset: "custom" }, outputDisplay, captureRegion));
    }
  };

  const beginDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (output.fullscreen) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging({
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      originX: output.x,
      originY: output.y,
    });
  };

  const handleMove = (e: React.PointerEvent) => {
    if (!dragging || dragging.pointerId !== e.pointerId || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const dx = ((e.clientX - dragging.startClientX) / rect.width) * outW;
    const dy = ((e.clientY - dragging.startClientY) / rect.height) * outH;
    onChangeOutput(
      clampOutputPlacement(
        {
          ...output,
          preset: "custom",
          fullscreen: false,
          x: dragging.originX + dx,
          y: dragging.originY + dy,
        },
        outputDisplay,
        captureRegion,
      ),
    );
  };

  const endDrag = (e: React.PointerEvent) => {
    if (dragging && dragging.pointerId === e.pointerId) {
      setDragging(null);
    }
  };

  const updateDimension = (field: "x" | "y" | "width" | "height", raw: string) => {
    const num = Number(raw);
    if (!Number.isFinite(num)) return;
    const next: OutputPlacement = {
      ...output,
      preset: "custom",
      fullscreen: false,
      [field]: num,
    };
    if (field === "height" && output.preserveAspectRatio) { next.width = Math.round(num * captureRegion.width / captureRegion.height); next.scale=Number((num / captureRegion.height).toFixed(2)); }
    if (field === "width" && captureRegion.width > 0) {
      next.scale = Number((num / captureRegion.width).toFixed(2));
    }
    onChangeOutput(clampOutputPlacement(next, outputDisplay, captureRegion));
  };

  const windowBgClass =
    output.background === "transparent"
      ? "mm-checkerboard"
      : output.background === "black"
        ? "bg-black"
        : output.background === "blur"
          ? "bg-black/60 backdrop-blur-sm"
          : "";

  return (
    <div className="mm-split mm-screen-stage">
      {/* Left: Visual Target Monitor Preview */}
      <section className="mm-panel" aria-label="Предпросмотр монитора вывода">
        <div className="mm-panel-head">
          <h2>
            <Move size={16} /> Размещение на экране вывода
            <span className="mm-badge" data-tone="output">
              {outputDisplay.name}
            </span>
          </h2>
          <span className="mm-mono text-[11px]" style={{ color: "var(--d-muted)" }}>
            {outW}×{outH} · DPI {formatDpiPercent(outputDisplay.scaleFactor)}
          </span>
        </div>

        {/* Spatial cue computed dynamically from virtual desktop geometry */}
        {upperDisplay && (
          <div
            className="flex items-center justify-center gap-1.5 px-2.5 py-1 rounded-[5px] border text-[11px] font-bold"
            style={{
              background: "color-mix(in srgb, var(--d-blue) 10%, var(--d-field))",
              borderColor: "color-mix(in srgb, var(--d-blue) 45%, var(--d-line))",
              color: "var(--d-blue)",
            }}
          >
            <ArrowUp size={12} />
            <span>
              Сверху расположен {upperDisplay.name} ({upperDisplay.bounds.width}×{upperDisplay.bounds.height}) — пресет Top Center ставит карту прямо под ним
            </span>
          </div>
        )}

        {/* Second monitor visual canvas */}
        <div
          ref={stageRef}
          className="mm-stage-shell"
          style={{
            aspectRatio: `${outW} / ${outH}`,
            maxHeight: "380px",
            backgroundColor: "var(--d-field)",
            backgroundImage:
              "linear-gradient(to right, color-mix(in srgb, var(--d-line) 24%, transparent) 1px, transparent 1px), linear-gradient(to bottom, color-mix(in srgb, var(--d-line) 24%, transparent) 1px, transparent 1px)",
            backgroundSize: "24px 24px",
          }}
          onPointerMove={handleMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
        >
          {/* Center vertical alignment guide */}
          <div
            className="absolute inset-y-0 left-1/2 pointer-events-none"
            style={{
              width: "1px",
              borderLeft: `1px dashed ${isHorizontallyCentered ? "var(--d-success)" : "var(--d-line)"}`,
              opacity: isHorizontallyCentered ? 0.9 : 0.45,
            }}
          />

          {/* Top edge reference strip */}
          <div
            className="absolute inset-x-0 top-0 pointer-events-none"
            style={{
              height: "2px",
              background: output.y <= 4 ? "var(--d-success)" : "transparent",
              opacity: 0.75,
            }}
          />

          {/* Draggable Output Minimap Frame */}
          <div
            className={`mm-output-window ${windowBgClass}`}
            data-dragging={Boolean(dragging)}
            data-animate={!dragging}
            onPointerDown={beginDrag}
            style={{
              left: `${leftPct}%`,
              top: `${topPct}%`,
              width: `${widthPct}%`,
              height: `${heightPct}%`,
              backgroundColor: output.background === "surface" ? "var(--d-surface)" : undefined,
            }}
            role="region"
            aria-label={`Область вывода: X ${output.x}, Y ${output.y}, ${output.width} на ${output.height}`}
          >
            <MinimapPreviewCanvas
              mode="crop"
              gameTag={gameTag}
              sourceWidth={srcW}
              sourceHeight={srcH}
              captureRegion={captureRegion}
              nativeImageUrl={nativePreviewUrl}
              compact
              className={output.preserveAspectRatio ? "" : "!object-fill"}
              label="Предпросмотр мини-карты на втором мониторе"
            />
            <div
              className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded text-[9.5px] font-bold mm-mono pointer-events-none whitespace-nowrap truncate max-w-[calc(100%-8px)]"
              style={{
                background: "rgba(8, 12, 18, 0.86)",
                color: "#f2f3f5",
              }}
            >
              {output.fullscreen ? "FULLSCREEN" : `${output.width}×${output.height} · ${output.x},${output.y}`}
            </div>
          </div>

          {/* Subtle monitor watermark */}
          <span
            className="absolute bottom-1.5 right-2 mm-mono text-[10px] pointer-events-none"
            style={{ color: "var(--d-muted)" }}
          >
            {outputDisplay.name} · {outW}×{outH}
          </span>
        </div>

        {/* Presets row — Top Center hero preset first */}
        <div className="flex flex-col gap-1.5">
          <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: "var(--d-muted)" }}>
            Пресеты позиции
          </span>
          <div className="flex items-center gap-1.5 flex-wrap">
            {PRESETS.map((p) => {
              const active = output.preset === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  className={`mm-btn mm-btn-sm ${p.primary && active ? "mm-btn-primary" : ""}`}
                  aria-pressed={active}
                  onClick={() => applyPreset(p.id)}
                >
                  {p.label}
                  {p.primary && (
                    <span
                      className="mm-mono text-[9.5px] px-1 rounded"
                      style={{
                        background: active ? "rgba(0,0,0,0.18)" : "color-mix(in srgb, var(--d-accent) 18%, transparent)",
                        color: active ? "inherit" : "var(--d-accent)",
                      }}
                    >
                      Основной
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Right: Output Settings */}
      <aside className="mm-panel" aria-label="Настройки вывода">
        <div className="mm-panel-head">
          <h2>Параметры вывода</h2>
          <span className="mm-badge mm-mono">{output.targetFps ? output.targetFps + " FPS" : "Auto"}</span>
        </div>

        {/* Scale slider + quick chips */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-[12px]">
            <span className="font-bold">Масштаб</span>
            <span className="mm-mono font-bold">{Math.round(output.scale * 100)}%</span>
          </div>
          <input
            type="range"
            min={0.5}
            max={3}
            step={0.05}
            value={output.scale}
            disabled={output.fullscreen}
            onChange={(e) => applyScale(Number(e.target.value))}
            aria-label="Масштаб окна вывода"
            className="w-full accent-[var(--d-accent)] cursor-pointer"
          />
          <div className="grid grid-cols-4 gap-1">
            {SCALE_CHIPS.map((s) => (
              <button
                key={s}
                type="button"
                className="mm-btn mm-btn-sm mm-mono"
                disabled={output.fullscreen}
                aria-pressed={!output.fullscreen && Math.abs(output.scale - s) < 0.03}
                onClick={() => applyScale(s)}
              >
                {Math.round(s * 100)}%
              </button>
            ))}
          </div>
        </div>

        {/* Size & Position numeric inputs */}
        <div className="grid grid-cols-2 gap-2">
          <label className="flex flex-col gap-1 text-[11px] font-bold" style={{ color: "var(--d-muted)" }}>
            Ширина (px)
            <input
              type="number"
              className="mm-input mm-input-mono"
              value={output.width}
              disabled={output.fullscreen}
              min={96}
              max={outW}
              onChange={(e) => updateDimension("width", e.target.value)}
            />
          </label>
          <label className="flex flex-col gap-1 text-[11px] font-bold" style={{ color: "var(--d-muted)" }}>
            Высота (px)
            <input
              type="number"
              className="mm-input mm-input-mono"
              value={output.height}
              disabled={output.fullscreen}
              min={96}
              max={outH}
              onChange={(e) => updateDimension("height", e.target.value)}
            />
          </label>
          <label className="flex flex-col gap-1 text-[11px] font-bold" style={{ color: "var(--d-muted)" }}>
            Позиция X (px)
            <input
              type="number"
              className="mm-input mm-input-mono"
              value={output.x}
              disabled={output.fullscreen}
              min={0}
              max={outW - output.width}
              onChange={(e) => updateDimension("x", e.target.value)}
            />
          </label>
          <label className="flex flex-col gap-1 text-[11px] font-bold" style={{ color: "var(--d-muted)" }}>
            Позиция Y (px)
            <input
              type="number"
              className="mm-input mm-input-mono"
              value={output.y}
              disabled={output.fullscreen}
              min={0}
              max={outH - output.height}
              onChange={(e) => updateDimension("y", e.target.value)}
            />
          </label>
        </div>

        {/* Target FPS selector */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: "var(--d-muted)" }}>
              Целевая частота (FPS)
            </span>
            <span className="text-[10.5px]" style={{ color: "var(--d-muted)" }}>
              Рекомендуется 60
            </span>
          </div>
          <div className="mm-fps-grid">
            {([...FPS_OPTIONS, 0] as TargetFps[]).map((fps) => (
              <button
                key={fps}
                type="button"
                className="mm-btn mm-btn-sm mm-mono"
                title={fps === 60 ? "Рекомендуемый режим: стабильные 60 FPS" : fps === 0 ? "Частота выдачи WGC по умолчанию" : `${fps} FPS`}
                aria-pressed={output.targetFps === fps}
                onClick={() => onChangeOutput({ ...output, targetFps: fps })}
              >
                {fps || "Auto"}
              </button>
            ))}
          </div>
        </div>

        {/* Fullscreen & Aspect ratio toggles */}
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            className="mm-btn mm-btn-sm"
            aria-pressed={output.preserveAspectRatio}
            onClick={() => {
              const nextPreserve = !output.preserveAspectRatio;
              onChangeOutput(
                clampOutputPlacement(
                  { ...output, preserveAspectRatio: nextPreserve },
                  outputDisplay,
                  captureRegion,
                ),
              );
            }}
          >
            Пропорции {output.preserveAspectRatio ? "ВКЛ" : "ВЫКЛ"}
          </button>
          <button
            type="button"
            className="mm-btn mm-btn-sm"
            aria-pressed={output.fullscreen}
            onClick={() => {
              if (output.fullscreen) {
                onChangeOutput(
                  computeOutputPreset("top-center", outputDisplay, captureRegion, {
                    ...output,
                    fullscreen: false,
                  }),
                );
              } else {
                applyPreset("fullscreen");
              }
            }}
          >
            <Maximize2 size={12} /> {output.fullscreen ? "Оконный" : "Полный экран"}
          </button>
        </div>

        {/* Smoothly expandable additional settings */}
        <div className="border-t pt-2" style={{ borderColor: "var(--d-line)" }}>
          <button
            type="button"
            className="mm-btn mm-btn-sm w-full justify-between"
            aria-expanded={advancedOpen}
            onClick={() => setAdvancedOpen((v) => !v)}
          >
            <span className="inline-flex items-center gap-1.5">
              <SlidersHorizontal size={13} /> Фон и дополнительные параметры
            </span>
            <ChevronDown
              size={14}
              style={{
                transform: advancedOpen ? "rotate(180deg)" : "rotate(0deg)",
                transition: "transform 200ms ease",
              }}
            />
          </button>

          <div className="mm-collapse" data-open={advancedOpen}>
            <div className="pt-2.5 flex flex-col gap-2.5">
              <div className="flex flex-col gap-1">
                <span className="text-[11px] font-bold" style={{ color: "var(--d-muted)" }}>
                  Фон окна вывода
                </span>
                <div className="grid grid-cols-2 gap-1">
                  {BG_OPTIONS.filter(bg => !native || bg.id === "black" || bg.id === "surface").map((bg) => (
                    <button
                      key={bg.id}
                      type="button"
                      className="mm-btn mm-btn-sm"
                      aria-pressed={output.background === bg.id}
                      onClick={() => onChangeOutput({ ...output, background: bg.id })}
                    >
                      {bg.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 items-end">
                <label className="flex flex-col gap-1 text-[11px] font-bold" style={{ color: "var(--d-muted)" }}>
                  Отступ от края (px)
                  <input
                    type="number"
                    className="mm-input mm-input-mono"
                    min={0}
                    max={200}
                    value={output.topMarginPx}
                    onChange={(e) => {
                      const topMarginPx = Math.max(0, Math.min(200, Number(e.target.value) || 0));
                      const next = { ...output, topMarginPx };
                      if (output.preset !== "custom" && output.preset !== "fullscreen") {
                        onChangeOutput(computeOutputPreset(output.preset, outputDisplay, captureRegion, next));
                      } else {
                        onChangeOutput(next);
                      }
                    }}
                  />
                </label>

                <button
                  type="button"
                  className="mm-btn mm-btn-sm"
                  aria-pressed={output.snapToEdges}
                  onClick={() => onChangeOutput({ ...output, snapToEdges: !output.snapToEdges })}
                >
                  Прилипание: {output.snapToEdges ? "ВКЛ" : "ВЫКЛ"}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Native preview & save controls anchored cleanly inside Output settings */}
        {native && onApplyNativePreview && (
          <div className="flex items-center gap-2 pt-2 border-t flex-wrap" style={{ borderColor: "var(--d-line)" }}>
            <button
              type="button"
              className="mm-btn mm-btn-primary flex-1"
              disabled={!canApplyNative}
              onClick={onApplyNativePreview}
            >
              <MonitorPlay size={14} /> {isActiveSession ? "Применить к выводу" : "Превью на мониторе"}
            </button>
            {onSaveProfile && (
              <button
                type="button"
                className="mm-btn"
                disabled={!canApplyNative || !hasUnsavedChanges}
                onClick={onSaveProfile}
                title={hasUnsavedChanges ? "Сохранить изменения в текущий профиль" : "Все изменения сохранены"}
              >
                <Save size={13} /> {hasUnsavedChanges ? "Сохранить" : "Сохранено"}
              </button>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}
