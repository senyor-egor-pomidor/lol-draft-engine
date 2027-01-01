import { CaptureRegion, GameProfileTag } from "./types";

interface MinimapPreviewCanvasProps {
  mode: "full" | "crop";
  gameTag: GameProfileTag;
  sourceWidth: number;
  sourceHeight: number;
  captureRegion?: CaptureRegion;
  nativeImageUrl?: string | null;
  compact?: boolean;
  className?: string;
  label?: string;
}

/**
 * Schematic game viewport / minimap renderer for mock mode.
 * When the native Rust backend supplies a real preview frame URL (`nativeImageUrl`),
 * this component renders the native frame directly.
 */
export function MinimapPreviewCanvas({
  mode,
  gameTag,
  sourceWidth,
  sourceHeight,
  captureRegion,
  nativeImageUrl,
  compact = false,
  className = "",
  label,
}: MinimapPreviewCanvasProps) {
  const safeW = Math.max(1, sourceWidth);
  const safeH = Math.max(1, sourceHeight);

  if (typeof window !== "undefined" && ("__TAURI_INTERNALS__" in window ||
      new URLSearchParams(location.search).get("demo") !== "1")) {
    return (
      <div
        className={`mm-native-grid ${className}`}
        data-compact={compact}
        aria-label={label || "Схема области"}
      >
        <span>{mode === "full" ? "Схема экрана" : compact ? "Вывод" : "Вывод на мониторе"}</span>
      </div>
    );
  }
  if (nativeImageUrl) {
    return (
      <img
        src={nativeImageUrl}
        alt={label || "Предпросмотр захвата"}
        className={`w-full h-full object-contain block ${className}`}
        draggable={false}
      />
    );
  }

  // Minimap coordinate anchor inside the full source viewport
  const mapSize = Math.round(Math.min(safeW, safeH) * (gameTag === "dota2" ? 0.25 : 0.235));
  const mapX =
    gameTag === "dota2"
      ? Math.round(safeH * 0.01)
      : gameTag === "lol"
        ? safeW - mapSize - Math.round(safeH * 0.012)
        : Math.round((safeW - mapSize) / 2);
  const mapY =
    gameTag === "custom"
      ? Math.round((safeH - mapSize) / 2)
      : safeH - mapSize - Math.round(safeH * 0.012);

  const viewBox =
    mode === "crop" && captureRegion
      ? `${captureRegion.x} ${captureRegion.y} ${Math.max(1, captureRegion.width)} ${Math.max(1, captureRegion.height)}`
      : `0 0 ${safeW} ${safeH}`;

  const pad = mapSize * 0.09;

  return (
    <svg
      viewBox={viewBox}
      preserveAspectRatio={mode === "crop" ? "xMidYMid meet" : "none"}
      className={`w-full h-full block ${className}`}
      role="img"
      aria-label={label || "Схематичный предпросмотр экрана"}
    >
      {/* Simulated desktop/game viewport backdrop */}
      <rect x={0} y={0} width={safeW} height={safeH} fill="#0e141b" />

      {/* Subtle tactical grid on main viewport */}
      <g stroke="#1d2834" strokeWidth={Math.max(2, safeW * 0.0008)}>
        <line x1={safeW * 0.25} y1={0} x2={safeW * 0.25} y2={safeH} />
        <line x1={safeW * 0.5} y1={0} x2={safeW * 0.5} y2={safeH} />
        <line x1={safeW * 0.75} y1={0} x2={safeW * 0.75} y2={safeH} />
        <line x1={0} y1={safeH * 0.33} x2={safeW} y2={safeH * 0.33} />
        <line x1={0} y1={safeH * 0.66} x2={safeW} y2={safeH * 0.66} />
      </g>

      {/* Top HUD bar silhouette */}
      <rect
        x={safeW * 0.34}
        y={safeH * 0.015}
        width={safeW * 0.32}
        height={safeH * 0.045}
        rx={6}
        fill="#17212b"
        stroke="#2a3949"
        strokeWidth={2}
      />

      {/* Bottom ability HUD silhouette */}
      <rect
        x={safeW * 0.31}
        y={safeH * 0.87}
        width={safeW * 0.38}
        height={safeH * 0.11}
        rx={8}
        fill="#151f29"
        stroke="#2a3949"
        strokeWidth={2}
      />

      {/* Tactical Minimap block (LoL bottom-right, Dota 2 bottom-left, Custom center) */}
      <g transform={`translate(${mapX}, ${mapY})`}>
        <rect
          x={0}
          y={0}
          width={mapSize}
          height={mapSize}
          fill="#111d1b"
          stroke="#465b63"
          strokeWidth={Math.max(2, mapSize * 0.012)}
        />
        {/* Outer jungle terrain */}
        <rect
          x={pad}
          y={pad}
          width={mapSize - pad * 2}
          height={mapSize - pad * 2}
          fill="#152624"
        />
        {/* River diagonal */}
        <line
          x1={pad * 1.1}
          y1={pad * 1.1}
          x2={mapSize - pad * 1.1}
          y2={mapSize - pad * 1.1}
          stroke="#25546b"
          strokeWidth={mapSize * 0.085}
          strokeLinecap="round"
        />
        {/* Lanes: Top, Mid, Bot */}
        <polyline
          points={`${pad},${mapSize - pad} ${pad},${pad} ${mapSize - pad},${pad}`}
          fill="none"
          stroke="#354f4b"
          strokeWidth={mapSize * 0.055}
          strokeLinejoin="round"
        />
        <polyline
          points={`${pad},${mapSize - pad} ${mapSize - pad},${mapSize - pad} ${mapSize - pad},${pad}`}
          fill="none"
          stroke="#354f4b"
          strokeWidth={mapSize * 0.055}
          strokeLinejoin="round"
        />
        <line
          x1={pad}
          y1={mapSize - pad}
          x2={mapSize - pad}
          y2={pad}
          stroke="#3b5652"
          strokeWidth={mapSize * 0.05}
        />
        {/* Objective pits (Baron / Dragon / Roshan) */}
        <circle cx={mapSize * 0.34} cy={mapSize * 0.33} r={mapSize * 0.042} fill="#8b6cc1" opacity={0.85} />
        <circle cx={mapSize * 0.67} cy={mapSize * 0.68} r={mapSize * 0.042} fill="#d6a354" opacity={0.85} />
        {/* Ally base & towers (blue) */}
        <rect
          x={pad * 0.7}
          y={mapSize - pad * 2.1}
          width={pad * 1.4}
          height={pad * 1.4}
          rx={2}
          fill="#5ca4f5"
        />
        <circle cx={mapSize * 0.28} cy={mapSize * 0.72} r={mapSize * 0.028} fill="#79b8ff" />
        <circle cx={mapSize * 0.44} cy={mapSize * 0.56} r={mapSize * 0.032} fill="#79b8ff" stroke="#ffffff" strokeWidth={mapSize * 0.008} />
        <circle cx={mapSize * 0.52} cy={mapSize * 0.86} r={mapSize * 0.028} fill="#79b8ff" />
        {/* Enemy base & markers (red) */}
        <rect
          x={mapSize - pad * 2.1}
          y={pad * 0.7}
          width={pad * 1.4}
          height={pad * 1.4}
          rx={2}
          fill="#e66b75"
        />
        <circle cx={mapSize * 0.72} cy={mapSize * 0.28} r={mapSize * 0.028} fill="#ff8b91" />
        <circle cx={mapSize * 0.57} cy={mapSize * 0.43} r={mapSize * 0.028} fill="#ff8b91" />
        {/* Camera viewport box on minimap */}
        <rect
          x={mapSize * 0.36}
          y={mapSize * 0.47}
          width={mapSize * 0.19}
          height={mapSize * 0.12}
          fill="none"
          stroke="#f2f3f5"
          strokeWidth={Math.max(1.5, mapSize * 0.01)}
        />
      </g>
    </svg>
  );
}
