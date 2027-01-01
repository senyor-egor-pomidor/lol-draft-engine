import { useEffect, useRef, useState } from "react";
import {
  Check,
  Crosshair,
  Keyboard,
  Lock,
  Scan,
  Unlock,
  X,
} from "lucide-react";
import {
  NUDGE_SHIFT_STEP_PX,
  NUDGE_STEP_PX,
  ResizeCorner,
  clampCaptureRegion,
  defaultGameCaptureRegion,
  formatAspectRatio,
  nudgeCaptureRegion,
  resizeCaptureRegionFromCorner,
} from "./geometry";
import { MinimapPreviewCanvas } from "./MinimapPreviewCanvas";
import { CaptureRegion, DisplayInfo, GameProfileTag } from "./types";

interface CalibrationScreenProps {
  sourceDisplay: DisplayInfo | null;
  gameTag: GameProfileTag;
  draftRef: React.MutableRefObject<CaptureRegion | null>;
  committedRegion: CaptureRegion;
  aspectLocked: boolean;
  adapterMode: "native" | "mock";
  nativePreviewUrl: string | null;
  picking?: boolean;
  onToggleAspectLock: (locked: boolean) => void;
  onPick?: () => void;
  onConfirmRegion: (region: CaptureRegion) => void;
  onCancelCalibration: () => void;
  onGoToDisplays: () => void;
}

type DragState =
  | {
      kind: "move";
      pointerId: number;
      startClientX: number;
      startClientY: number;
      origin: CaptureRegion;
    }
  | {
      kind: "resize";
      corner: ResizeCorner;
      pointerId: number;
      startClientX: number;
      startClientY: number;
      origin: CaptureRegion;
    };

export function CalibrationScreen({
  sourceDisplay,
  gameTag,
  draftRef,
  committedRegion,
  aspectLocked,
  adapterMode,
  nativePreviewUrl,
  picking = false,
  onToggleAspectLock,
  onPick,
  onConfirmRegion,
  onCancelCalibration,
  onGoToDisplays,
}: CalibrationScreenProps) {
  const [draft, setDraft] = useState<CaptureRegion>(() => committedRegion);
  useEffect(() => {draftRef.current=draft;},[draft,draftRef]);
  const [drag, setDrag] = useState<DragState | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setDraft(committedRegion);
  }, [committedRegion, sourceDisplay?.id]);

  if (!sourceDisplay) {
    return (
      <section className="mm-panel mm-screen-stage">
        <div className="mm-banner" data-tone="warning">
          <div>
            <strong>Монитор-источник не выбран</strong>
            <div className="mm-panel-sub mt-0.5">
              Назначьте источник (Source) на экране «Экраны», чтобы выделить область захвата.
            </div>
          </div>
          <button type="button" className="mm-btn mm-btn-sm mm-btn-primary" onClick={onGoToDisplays}>
            К экранам
          </button>
        </div>
      </section>
    );
  }

  const dispW = sourceDisplay.bounds.width;
  const dispH = sourceDisplay.bounds.height;
  const isDirty =
    draft.x !== committedRegion.x ||
    draft.y !== committedRegion.y ||
    draft.width !== committedRegion.width ||
    draft.height !== committedRegion.height;

  const leftPct = (draft.x / dispW) * 100;
  const topPct = (draft.y / dispH) * 100;
  const widthPct = (draft.width / dispW) * 100;
  const heightPct = (draft.height / dispH) * 100;

  const beginMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).dataset.corner) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setDrag({
      kind: "move",
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origin: draft,
    });
  };

  const beginResize = (corner: ResizeCorner, e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setDrag({
      kind: "resize",
      corner,
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origin: draft,
    });
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!drag || drag.pointerId !== e.pointerId || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const dxPx = ((e.clientX - drag.startClientX) / rect.width) * dispW;
    const dyPx = ((e.clientY - drag.startClientY) / rect.height) * dispH;

    if (drag.kind === "move") {
      setDraft(
        clampCaptureRegion(
          {
            ...drag.origin,
            x: drag.origin.x + dxPx,
            y: drag.origin.y + dyPx,
          },
          sourceDisplay,
        ),
      );
    } else {
      setDraft(
        resizeCaptureRegionFromCorner(
          drag.origin,
          drag.corner,
          dxPx,
          dyPx,
          sourceDisplay,
          aspectLocked,
        ),
      );
    }
  };

  const endPointer = (e: React.PointerEvent) => {
    if (drag && drag.pointerId === e.pointerId) {
      setDrag(null);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    const step = e.shiftKey ? NUDGE_SHIFT_STEP_PX : NUDGE_STEP_PX;
    if (e.key === "ArrowLeft" || e.key === "ArrowRight" || e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      const dx = e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0;
      const dy = e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0;
      if (e.altKey) {
        setDraft((prev) =>
          resizeCaptureRegionFromCorner(prev, "se", dx, dy, sourceDisplay, aspectLocked),
        );
      } else {
        setDraft((prev) => nudgeCaptureRegion(prev, dx, dy, sourceDisplay));
      }
    } else if (e.key === "Enter") {
      e.preventDefault();
      onConfirmRegion(draft);
    } else if (e.key === "Escape") {
      e.preventDefault();
      setDraft(committedRegion);
      onCancelCalibration();
    }
  };

  const updateNumericField = (field: keyof CaptureRegion, raw: string) => {
    const value = Number(raw);
    if (!Number.isFinite(value)) return;
    if (onPick && aspectLocked && (field === "width" || field === "height")) {
      const side = Math.max(64, Math.min(dispW,dispH,Math.round(value)));
      setDraft(clampCaptureRegion({...draft,width:side,height:side},sourceDisplay));
      return;
    }
    if (aspectLocked && (field === "width" || field === "height")) {
      const ratio = draft.height > 0 ? draft.width / draft.height : 1;
      if (field === "width") {
        setDraft(
          clampCaptureRegion(
            { ...draft, width: value, height: Math.round(value / ratio) },
            sourceDisplay,
          ),
        );
      } else {
        setDraft(
          clampCaptureRegion(
            { ...draft, height: value, width: Math.round(value * ratio) },
            sourceDisplay,
          ),
        );
      }
      return;
    }
    setDraft(clampCaptureRegion({ ...draft, [field]: value }, sourceDisplay));
  };

  return (
    <div className="mm-split mm-screen-stage">
      {/* Left: Interactive Source Viewport + Dimmed Mask */}
      <section className="mm-panel" aria-label="Выделение области захвата">
        <div className="mm-panel-head">
          <h2>
            <Crosshair size={16} /> Область захвата
            <span className="mm-badge" data-tone="source">
              {sourceDisplay.name}
            </span>
          </h2>
          <div className="flex items-center gap-1.5 flex-wrap">
            {onPick && (
              <button
                type="button"
                className="mm-btn mm-btn-sm mm-btn-primary"
                disabled={picking}
                onClick={onPick}
              >
                <Scan size={13} /> {picking ? "Выбор на экране…" : "Выделить на экране"}
              </button>
            )}
            <button
              type="button"
              className="mm-btn mm-btn-sm"
              onClick={() => setDraft(defaultGameCaptureRegion("lol", sourceDisplay))}
            >
              LoL (низ-право)
            </button>
            <button
              type="button"
              className="mm-btn mm-btn-sm"
              onClick={() => setDraft(defaultGameCaptureRegion("dota2", sourceDisplay))}
            >
              Dota 2 (низ-лево)
            </button>
            <button
              type="button"
              className="mm-btn mm-btn-sm"
              onClick={() => {setDraft(defaultGameCaptureRegion("custom", sourceDisplay)); if(onPick) onToggleAspectLock(false);}}
            >
              Центр
            </button>
          </div>
        </div>

        {/* Source display stage with dimmed outer area */}
        <div
          ref={stageRef}
          className="mm-stage-shell"
          style={{ aspectRatio: `${dispW} / ${dispH}`, maxHeight: "390px" }}
          onPointerMove={handlePointerMove}
          onPointerUp={endPointer}
          onPointerCancel={endPointer}
        >
          <MinimapPreviewCanvas
            mode="full"
            gameTag={gameTag}
            sourceWidth={dispW}
            sourceHeight={dispH}
            nativeImageUrl={nativePreviewUrl}
            label={`Экран источника ${sourceDisplay.name}`}
          />

          {/* Dimmed surrounding area (4-quadrant mask) */}
          <div
            className="absolute inset-x-0 top-0 pointer-events-none"
            style={{ height: `${topPct}%`, background: "rgba(5, 8, 12, 0.66)" }}
          />
          <div
            className="absolute inset-x-0 bottom-0 pointer-events-none"
            style={{ height: `${Math.max(0, 100 - topPct - heightPct)}%`, background: "rgba(5, 8, 12, 0.66)" }}
          />
          <div
            className="absolute left-0 pointer-events-none"
            style={{
              top: `${topPct}%`,
              height: `${heightPct}%`,
              width: `${leftPct}%`,
              background: "rgba(5, 8, 12, 0.66)",
            }}
          />
          <div
            className="absolute right-0 pointer-events-none"
            style={{
              top: `${topPct}%`,
              height: `${heightPct}%`,
              width: `${Math.max(0, 100 - leftPct - widthPct)}%`,
              background: "rgba(5, 8, 12, 0.66)",
            }}
          />

          {/* Draggable & resizable capture rectangle */}
          <div
            role="application"
            tabIndex={0}
            aria-label={`Рамка захвата: X ${draft.x}, Y ${draft.y}, ширина ${draft.width}, высота ${draft.height} пикселей`}
            className="mm-crop-box"
            onPointerDown={beginMove}
            onKeyDown={handleKeyDown}
            style={{
              left: `${leftPct}%`,
              top: `${topPct}%`,
              width: `${widthPct}%`,
              height: `${heightPct}%`,
            }}
          >
            {/* Subtle interior crosshair */}
            <div
              className="absolute inset-0 pointer-events-none opacity-45"
              style={{
                backgroundImage:
                  "linear-gradient(to right, transparent calc(50% - 0.5px), var(--d-accent) 50%, transparent calc(50% + 0.5px)), linear-gradient(to bottom, transparent calc(50% - 0.5px), var(--d-accent) 50%, transparent calc(50% + 0.5px))",
              }}
            />

            {/* Floating coordinate pill (edge-aware so it never clips) */}
            <div
              className="absolute px-1.5 py-0.5 rounded text-[10px] font-bold mm-mono pointer-events-none whitespace-nowrap"
              style={{
                background: "var(--d-accent)",
                color: "var(--d-onAccent)",
                ...(leftPct > 55 ? { right: 0 } : { left: 0 }),
                ...(topPct < 14 ? { top: "calc(100% + 5px)" } : { bottom: "calc(100% + 5px)" }),
              }}
            >
              {draft.width}×{draft.height} @ {draft.x},{draft.y}
            </div>

            {/* 4 Corner resize handles */}
            {(["nw", "ne", "sw", "se"] as ResizeCorner[]).map((corner) => (
              <button
                key={corner}
                type="button"
                data-corner={corner}
                className="mm-crop-handle"
                aria-label={`Изменить размер за угол ${corner.toUpperCase()}`}
                onPointerDown={(e) => beginResize(corner, e)}
              />
            ))}
          </div>

          {adapterMode === "mock" && (
            <span
              className="absolute bottom-2 left-2 px-1.5 py-0.5 rounded text-[10px] font-bold pointer-events-none"
              style={{
                background: "rgba(10, 14, 20, 0.78)",
                color: "#d4dce4",
                border: "1px solid rgba(255,255,255,0.14)",
              }}
            >
              Симуляция источника · {dispW}×{dispH}
            </span>
          )}
        </div>

        {/* Keyboard precision hint */}
        <div className="flex items-center justify-between gap-2 flex-wrap text-[11px]" style={{ color: "var(--d-muted)" }}>
          <span className="inline-flex items-center gap-1.5">
            <Keyboard size={13} />
            Кликните на рамку: стрелки ±1 px · Shift + стрелки ±16 px · Alt + стрелки — размер
          </span>
          <span className="mm-mono">
            Пропорции: {formatAspectRatio(draft.width, draft.height)}
          </span>
        </div>
      </section>

      {/* Right: Pixel Inputs, Aspect Lock, Live Crop Preview, Confirm/Cancel */}
      <aside className="mm-panel" aria-label="Точные параметры захвата">
        <div className="mm-panel-head">
          <h2>Координаты и предпросмотр</h2>
          <button
            type="button"
            className="mm-btn mm-btn-sm"
            aria-pressed={aspectLocked}
            onClick={() => {
              if (onPick && !aspectLocked) {
                const side = Math.min(draft.width,draft.height);
                setDraft({...draft,width:side,height:side});
              }
              onToggleAspectLock(!aspectLocked);
            }}
          >
            {aspectLocked ? <Lock size={12} /> : <Unlock size={12} />}
            {aspectLocked ? (onPick ? "Квадрат" : "Пропорции фикс.") : "Свободные"}
          </button>
        </div>

        {/* Pixel coordinate inputs */}
        <div className="grid grid-cols-2 gap-2">
          <label className="flex flex-col gap-1 text-[11px] font-bold" style={{ color: "var(--d-muted)" }}>
            X (px)
            <input
              type="number"
              className="mm-input mm-input-mono"
              value={draft.x}
              min={0}
              max={dispW - draft.width}
              onChange={(e) => updateNumericField("x", e.target.value)}
            />
          </label>
          <label className="flex flex-col gap-1 text-[11px] font-bold" style={{ color: "var(--d-muted)" }}>
            Y (px)
            <input
              type="number"
              className="mm-input mm-input-mono"
              value={draft.y}
              min={0}
              max={dispH - draft.height}
              onChange={(e) => updateNumericField("y", e.target.value)}
            />
          </label>
          <label className="flex flex-col gap-1 text-[11px] font-bold" style={{ color: "var(--d-muted)" }}>
            Ширина (px)
            <input
              type="number"
              className="mm-input mm-input-mono"
              value={draft.width}
              min={64}
              max={dispW}
              onChange={(e) => updateNumericField("width", e.target.value)}
            />
          </label>
          <label className="flex flex-col gap-1 text-[11px] font-bold" style={{ color: "var(--d-muted)" }}>
            Высота (px)
            <input
              type="number"
              className="mm-input mm-input-mono"
              value={draft.height}
              min={64}
              max={dispH}
              onChange={(e) => updateNumericField("height", e.target.value)}
            />
          </label>
        </div>

        {/* Live cropped preview */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-[11px]" style={{ color: "var(--d-muted)" }}>
            <span className="font-bold uppercase tracking-wider">{onPick ? "Схема области" : "Предпросмотр результата"}</span>
            <span className="mm-mono">
              {draft.width}×{draft.height} ({formatAspectRatio(draft.width, draft.height)})
            </span>
          </div>
          <div
            className="w-full rounded-[6px] border overflow-hidden flex items-center justify-center p-2"
            style={{
              background: "var(--d-field)",
              borderColor: "var(--d-line)",
              height: "152px",
            }}
          >
            <div
              className="border rounded-[4px] overflow-hidden max-w-full max-h-full"
              style={{
                borderColor: "var(--d-accent)",
                aspectRatio: `${draft.width} / ${draft.height}`,
                height: draft.height >= draft.width ? "132px" : "auto",
                width: draft.width > draft.height ? "180px" : "auto",
              }}
            >
              <MinimapPreviewCanvas
                mode="crop"
                gameTag={gameTag}
                sourceWidth={dispW}
                sourceHeight={dispH}
                captureRegion={draft}
                nativeImageUrl={nativePreviewUrl}
                label="Предпросмотр вырезанной области"
              />
            </div>
          </div>
        </div>

        {/* Confirm / Cancel */}
        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            className="mm-btn mm-btn-primary flex-1"
            onClick={() => onConfirmRegion(draft)}
          >
            <Check size={14} /> {isDirty ? "Подтвердить область" : "Готово"}
          </button>
          <button
            type="button"
            className="mm-btn"
            onClick={() => {
              setDraft(committedRegion);
              onCancelCalibration();
            }}
          >
            <X size={14} /> Отмена
          </button>
        </div>
      </aside>
    </div>
  );
}
