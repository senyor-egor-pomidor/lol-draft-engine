import { useMemo, useRef, useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowRight,
  Monitor,
  MonitorOff,
  RefreshCw,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import {
  AssignmentValidation,
  formatDpiPercent,
  formatOrientationRu,
  projectDisplaysToCanvas,
} from "./geometry";
import { DisplayId, DisplayInfo, MirrorSessionState } from "./types";

interface DisplaysScreenProps {
  displays: DisplayInfo[];
  loading: boolean;
  loadError: string | null;
  selectedDisplayId: DisplayId | null;
  sourceDisplayId: DisplayId | null;
  outputDisplayId: DisplayId | null;
  validation: AssignmentValidation;
  session: MirrorSessionState;
  onSelectDisplay: (id: DisplayId) => void;
  onAssignSource: (id: DisplayId) => void;
  onAssignOutput: (id: DisplayId) => void;
  onSwapDisplays: () => void;
  onResolveConflict: () => void;
  onRefreshDisplays: () => void;
  onNextToCalibration: () => void;
}

export function DisplaysScreen({
  displays,
  loading,
  loadError,
  selectedDisplayId,
  sourceDisplayId,
  outputDisplayId,
  validation,
  session,
  onSelectDisplay,
  onAssignSource,
  onAssignOutput,
  onSwapDisplays,
  onResolveConflict,
  onRefreshDisplays,
  onNextToCalibration,
}: DisplaysScreenProps) {
  const canvasRef = useRef<HTMLDivElement>(null);
  const [canvasSize, setCanvasSize] = useState({ width: 520, height: 310 });

  useEffect(() => {
    const el = canvasRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 40 && rect.height > 40) {
        setCanvasSize({ width: rect.width, height: rect.height });
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const projection = useMemo(
    () => projectDisplaysToCanvas(displays, canvasSize.width, canvasSize.height, 26),
    [displays, canvasSize.width, canvasSize.height],
  );

  const selectedDisplay = useMemo(
    () => displays.find((d) => d.id === selectedDisplayId) ?? displays[0] ?? null,
    [displays, selectedDisplayId],
  );

  const sourceProjected = projection.items.find((i) => i.display.id === sourceDisplayId) ?? null;
  const outputProjected = projection.items.find((i) => i.display.id === outputDisplayId) ?? null;
  const hasNegativeCoords = displays.some((d) => d.bounds.x < 0 || d.bounds.y < 0);
  const streamActive = session.status === "running" || session.status === "paused";

  const canAssignRole = (d: DisplayInfo) => d.status === "available";

  return (
    <div className="mm-split mm-screen-stage">
      {/* Left: Interactive Monitor Topology */}
      <section className="mm-panel" aria-label="Топология мониторов">
        <div className="mm-panel-head">
          <h2>
            <Monitor size={16} /> Подключённые мониторы
            <span className="mm-badge mm-mono">{displays.length}</span>
          </h2>
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              className="mm-btn mm-btn-sm"
              disabled={!sourceDisplayId || !outputDisplayId || sourceDisplayId === outputDisplayId}
              onClick={onSwapDisplays}
              title="Поменять источник и вывод местами"
            >
              <ArrowLeftRight size={13} /> Поменять
            </button>
            <button
              type="button"
              className="mm-btn mm-btn-sm"
              onClick={onRefreshDisplays}
              disabled={loading}
              title="Обновить список мониторов"
            >
              <RefreshCw size={13} className={loading ? "animate-spin" : ""} /> Обновить
            </button>
          </div>
        </div>

        {/* Error state */}
        {loadError && (
          <div className="mm-banner" data-tone="error" role="alert">
            <div className="flex items-start gap-2">
              <ShieldAlert size={16} className="shrink-0 mt-0.5" style={{ color: "var(--d-error)" }} />
              <div>
                <strong>Ошибка чтения мониторов</strong>
                <div className="mm-panel-sub mt-0.5">{loadError}</div>
              </div>
            </div>
            <button type="button" className="mm-btn mm-btn-sm" onClick={onRefreshDisplays}>
              Повторить
            </button>
          </div>
        )}

        {/* Validation / conflict banners */}
        {!loadError && validation.error && (
          <div className="mm-banner" data-tone={validation.hasConflict ? "error" : "warning"} role="status">
            <div className="flex items-start gap-2">
              <AlertTriangle
                size={16}
                className="shrink-0 mt-0.5"
                style={{ color: validation.hasConflict ? "var(--d-error)" : "var(--d-warning)" }}
              />
              <div>
                <strong>{validation.hasConflict ? "Конфликт источника и вывода" : "Требуется настройка"}</strong>
                <div className="mm-panel-sub mt-0.5">{validation.error.message}</div>
              </div>
            </div>
            {validation.hasConflict && displays.filter((d) => d.status === "available").length > 1 && (
              <button type="button" className="mm-btn mm-btn-sm mm-btn-primary" onClick={onResolveConflict}>
                Развести
              </button>
            )}
          </div>
        )}

        {!loadError && !validation.error && validation.warnings.length > 0 && (
          <div className="mm-banner" data-tone="warning" role="status">
            <div className="flex items-start gap-2">
              <AlertTriangle size={15} className="shrink-0 mt-0.5" style={{ color: "var(--d-warning)" }} />
              <span>{validation.warnings[0]}</span>
            </div>
          </div>
        )}

        {/* Interactive virtual desktop map */}
        <div
          ref={canvasRef}
          className="mm-topology-box"
          role="region"
          aria-label="Схема расположения мониторов"
        >
          {displays.length === 0 ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center gap-2">
              <MonitorOff size={28} style={{ color: "var(--d-muted)" }} />
              <strong className="text-[13.5px]">Мониторы не обнаружены</strong>
              <p className="mm-panel-sub max-w-xs m-0">
                {loadError
                  ? "Проверьте доступ к подсистеме захвата Windows и повторите запрос."
                  : "Подключите хотя бы два монитора для дублирования области карты."}
              </p>
              <button type="button" className="mm-btn mm-btn-sm mt-1" onClick={onRefreshDisplays}>
                <RefreshCw size={13} /> Проверить снова
              </button>
            </div>
          ) : (
            <>
              {/* Origin (0, 0) indicator when virtual desktop has negative coordinates */}
              {hasNegativeCoords && (
                <div
                  className="absolute pointer-events-none mm-mono text-[9.5px]"
                  style={{
                    left: `${projection.originPoint.x}px`,
                    top: `${projection.originPoint.y}px`,
                    color: "var(--d-muted)",
                    transform: "translate(3px, -13px)",
                    zIndex: 1,
                  }}
                >
                  (0,0)
                </div>
              )}

              {/* Monitor tiles */}
              {projection.items.map(({ display, rect }) => {
                const isSource = display.id === sourceDisplayId;
                const isOutput = display.id === outputDisplayId;
                const isConflict = isSource && isOutput;
                const isSelected = display.id === selectedDisplay?.id;
                const roleAttr = isConflict
                  ? "conflict"
                  : isSource
                    ? "source"
                    : isOutput
                      ? "output"
                      : "none";
                const isActiveStream =
                  streamActive &&
                  (session.sourceDisplayId === display.id || session.outputDisplayId === display.id);
                const compactTile = rect.width < 92 || rect.height < 64;

                return (
                  <button
                    key={display.id}
                    type="button"
                    className="mm-display-tile"
                    data-selected={isSelected}
                    data-role={roleAttr}
                    data-status={display.status}
                    data-active-stream={isActiveStream}
                    onClick={() => onSelectDisplay(display.id)}
                    style={{
                      left: `${rect.x}px`,
                      top: `${rect.y}px`,
                      width: `${rect.width}px`,
                      height: `${rect.height}px`,
                    }}
                    aria-pressed={isSelected}
                    aria-label={`${display.name}, ${display.bounds.width} на ${display.bounds.height}, DPI ${formatDpiPercent(display.scaleFactor)}`}
                  >
                    <div className="w-full flex items-center justify-between gap-1 min-w-0">
                      <span
                        className="font-bold truncate"
                        style={{ fontSize: compactTile ? "10px" : "11.5px", lineHeight: 1.15 }}
                      >
                        {display.name}
                      </span>
                      {!compactTile && display.isPrimary && !display.name.toLowerCase().includes("основной") && (
                        <span
                          className="mm-mono shrink-0"
                          style={{ fontSize: "9px", color: "var(--d-muted)" }}
                          title="Основной монитор"
                        >
                          MAIN
                        </span>
                      )}
                    </div>

                    <div className="w-full flex flex-col gap-0.5 min-w-0">
                      <span
                        className="mm-mono truncate"
                        style={{ fontSize: compactTile ? "9.5px" : "10.5px", color: "var(--d-muted)" }}
                      >
                        {display.bounds.width}×{display.bounds.height}
                      </span>
                      {!compactTile && (
                        <span
                          className="mm-mono truncate"
                          style={{ fontSize: "9.5px", color: "var(--d-muted)" }}
                        >
                          {formatDpiPercent(display.scaleFactor)} · {display.refreshRateHz ?? "—"} Гц
                        </span>
                      )}
                    </div>

                    <div className="w-full flex items-center gap-1 flex-wrap">
                      {isConflict && (
                        <span className="mm-badge" data-tone="conflict" style={{ fontSize: "9px", padding: "1px 4px" }}>
                          КОНФЛИКТ
                        </span>
                      )}
                      {!isConflict && isSource && (
                        <span className="mm-badge" data-tone="source" style={{ fontSize: "9px", padding: "1px 4px" }}>
                          SRC
                        </span>
                      )}
                      {!isConflict && isOutput && (
                        <span className="mm-badge" data-tone="output" style={{ fontSize: "9px", padding: "1px 4px" }}>
                          OUT
                        </span>
                      )}
                      {display.status === "unavailable" && (
                        <span className="mm-badge" data-tone="warning" style={{ fontSize: "9px", padding: "1px 4px" }}>
                          НЕТ ДОСТУПА
                        </span>
                      )}
                      {display.status === "disconnected" && (
                        <span className="mm-badge" style={{ fontSize: "9px", padding: "1px 4px" }}>
                          ОТКЛ
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}

              {/* Visual transmission direction SVG overlay */}
              {sourceProjected && outputProjected && sourceProjected.display.id !== outputProjected.display.id && (
                <svg
                  className="absolute inset-0 w-full h-full pointer-events-none"
                  style={{ zIndex: 5 }}
                  aria-hidden="true"
                >
                  <defs>
                    <marker
                      id="mm-arrow-head"
                      markerWidth="8"
                      markerHeight="8"
                      refX="6"
                      refY="4"
                      orient="auto"
                    >
                      <path
                        d="M 0 1 L 7 4 L 0 7 z"
                        fill={validation.valid ? "var(--d-success)" : "var(--d-warning)"}
                      />
                    </marker>
                  </defs>
                  {(() => {
                    const x1 = sourceProjected.centerX;
                    const lateral = Math.abs(sourceProjected.centerY - outputProjected.centerY) < 30;
                    const y1 = lateral
                      ? sourceProjected.rect.y + sourceProjected.rect.height - 6
                      : sourceProjected.centerY;
                    const x2 = outputProjected.centerX;
                    const y2 = lateral
                      ? outputProjected.rect.y + outputProjected.rect.height - 6
                      : outputProjected.centerY;
                    const midX = (x1 + x2) / 2;
                    const midY = (y1 + y2) / 2;
                    const dx = x2 - x1;
                    const dy = y2 - y1;
                    // Gentle perpendicular bend so the arrow stays legible over monitors
                    const bend = Math.min(28, Math.hypot(dx, dy) * 0.14);
                    const cx = midX + (Math.abs(dy) > Math.abs(dx) ? bend : 0);
                    const cy = lateral
                      ? Math.min(canvasSize.height - 16, midY + 48)
                      : midY + (Math.abs(dx) >= Math.abs(dy) ? -bend : 0);
                    const strokeColor = validation.valid ? "var(--d-success)" : "var(--d-warning)";
                    return (
                      <>
                        <path
                          d={`M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}`}
                          fill="none"
                          stroke="var(--d-bg)"
                          strokeWidth={5}
                          opacity={0.7}
                        />
                        <path
                          d={`M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}`}
                          fill="none"
                          stroke={strokeColor}
                          strokeWidth={2.2}
                          markerEnd="url(#mm-arrow-head)"
                          className={streamActive ? "mm-flow-line" : ""}
                        />
                        <circle cx={x1} cy={y1} r={4} fill="var(--d-blue)" stroke="var(--d-bg)" strokeWidth={1.5} />
                        <g transform={`translate(${(x1 + 2 * cx + x2) / 4}, ${(y1 + 2 * cy + y2) / 4})`}>
                          <rect
                            x={-26}
                            y={-9}
                            width={52}
                            height={18}
                            rx={4}
                            fill="var(--d-surface)"
                            stroke={strokeColor}
                            strokeWidth={1.2}
                          />
                          <text
                            x={0}
                            y={3.5}
                            textAnchor="middle"
                            fontSize="9.5"
                            fontWeight="700"
                            fill="var(--d-text)"
                            fontFamily="ui-monospace, monospace"
                          >
                            SRC→OUT
                          </text>
                        </g>
                      </>
                    );
                  })()}
                </svg>
              )}
            </>
          )}
        </div>

        {/* Legend bar */}
        <div className="flex items-center justify-between gap-2 flex-wrap text-[11px]" style={{ color: "var(--d-muted)" }}>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="mm-badge" data-tone="source">Источник (SRC)</span>
            <span className="mm-badge" data-tone="output">Вывод (OUT)</span>
            {validation.hasConflict && <span className="mm-badge" data-tone="conflict">Конфликт</span>}
            {hasNegativeCoords && (
              <span className="mm-mono">
                Виртуальное поле: {projection.virtualBounds.width}×{projection.virtualBounds.height}
              </span>
            )}
          </div>
          <span>Клик по монитору — выбрать и назначить</span>
        </div>
      </section>

      {/* Right: Selected Monitor Inspector & Quick List */}
      <aside className="mm-panel" aria-label="Свойства выбранного монитора">
        <div className="mm-panel-head">
          <h2>Инспектор монитора</h2>
          {selectedDisplay && (
            <span
              className="mm-badge"
              data-tone={
                selectedDisplay.status === "available"
                  ? "output"
                  : selectedDisplay.status === "unavailable"
                    ? "warning"
                    : "error"
              }
            >
              {selectedDisplay.status === "available"
                ? "Доступен"
                : selectedDisplay.status === "unavailable"
                  ? "Недоступен"
                  : "Отключён"}
            </span>
          )}
        </div>

        {selectedDisplay ? (
          <>
            <div className="flex items-baseline justify-between gap-2">
              <strong className="text-[15px]">{selectedDisplay.name}</strong>
              {selectedDisplay.diagonalInches && (
                <span className="mm-mono text-[12px]" style={{ color: "var(--d-muted)" }}>
                  {selectedDisplay.diagonalInches}&quot; · {selectedDisplay.model || "Дисплей"}
                </span>
              )}
            </div>

            {selectedDisplay.statusReason && (
              <div className="mm-banner" data-tone="warning">
                <span>{selectedDisplay.statusReason}</span>
              </div>
            )}

            <div className="mm-kv-grid">
              <div className="mm-kv">
                <small>Разрешение</small>
                <strong className="mm-mono">
                  {selectedDisplay.bounds.width}×{selectedDisplay.bounds.height} px
                </strong>
              </div>
              <div className="mm-kv">
                <small>Координаты (X, Y)</small>
                <strong className="mm-mono">
                  {selectedDisplay.bounds.x}, {selectedDisplay.bounds.y}
                </strong>
              </div>
              <div className="mm-kv">
                <small>Масштаб DPI</small>
                <strong className="mm-mono">
                  {formatDpiPercent(selectedDisplay.scaleFactor)} ({selectedDisplay.scaleFactor}×)
                </strong>
              </div>
              <div className="mm-kv">
                <small>Ориентация и частота</small>
                <strong>
                  {formatOrientationRu(selectedDisplay.orientation)} · {selectedDisplay.refreshRateHz ?? "—"} Гц
                </strong>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                className="mm-btn mm-btn-source"
                aria-pressed={sourceDisplayId === selectedDisplay.id}
                disabled={!canAssignRole(selectedDisplay)}
                onClick={() => onAssignSource(selectedDisplay.id)}
              >
                Источник (Source)
              </button>
              <button
                type="button"
                className="mm-btn mm-btn-output"
                aria-pressed={outputDisplayId === selectedDisplay.id}
                disabled={!canAssignRole(selectedDisplay)}
                onClick={() => onAssignOutput(selectedDisplay.id)}
              >
                Вывод (Output)
              </button>
            </div>

            {/* Compact display list for quick keyboard selection */}
            <div className="flex flex-col gap-1.5 pt-1 border-t" style={{ borderColor: "var(--d-line)" }}>
              <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: "var(--d-muted)" }}>
                Все мониторы ({displays.length})
              </span>
              {displays.map((d) => {
                const isSrc = d.id === sourceDisplayId;
                const isOut = d.id === outputDisplayId;
                const isSel = d.id === selectedDisplay.id;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => onSelectDisplay(d.id)}
                    className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-[6px] border text-left cursor-pointer transition"
                    style={{
                      background: isSel
                        ? "color-mix(in srgb, var(--d-accent) 10%, var(--d-field))"
                        : "var(--d-field)",
                      borderColor: isSel ? "var(--d-accent)" : "var(--d-line)",
                      opacity: d.status === "disconnected" ? 0.55 : 1,
                    }}
                  >
                    <div className="min-w-0">
                      <div className="text-[12.5px] font-bold truncate">{d.name}</div>
                      <div className="mm-mono text-[10.5px]" style={{ color: "var(--d-muted)" }}>
                        {d.bounds.width}×{d.bounds.height} · ({d.bounds.x}, {d.bounds.y}) · {formatDpiPercent(d.scaleFactor)}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {isSrc && isOut && <span className="mm-badge" data-tone="conflict">Конфликт</span>}
                      {isSrc && !isOut && <span className="mm-badge" data-tone="source">SRC</span>}
                      {isOut && !isSrc && <span className="mm-badge" data-tone="output">OUT</span>}
                      {d.status === "unavailable" && <span className="mm-badge" data-tone="warning">Нет доступа</span>}
                      {d.status === "disconnected" && <span className="mm-badge">Откл.</span>}
                    </div>
                  </button>
                );
              })}
            </div>

            {validation.valid && (
              <button
                type="button"
                className="mm-btn mm-btn-primary w-full mt-1"
                onClick={onNextToCalibration}
              >
                <Sparkles size={14} /> Перейти к калибровке захвата <ArrowRight size={14} />
              </button>
            )}
          </>
        ) : (
          <p className="mm-panel-sub m-0">
            Выберите монитор на схеме слева, чтобы посмотреть параметры DPI, координаты и назначить роль.
          </p>
        )}
      </aside>
    </div>
  );
}
