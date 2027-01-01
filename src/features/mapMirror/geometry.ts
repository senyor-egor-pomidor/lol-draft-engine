import {
  CaptureRegion,
  DisplayId,
  DisplayInfo,
  DisplayOrientation,
  DisplayRect,
  MirrorError,
  OutputPlacement,
  OutputPresetId,
} from "./types";

export const MIN_CAPTURE_SIZE = 64;
export const MIN_OUTPUT_SIZE = 96;
export const NUDGE_STEP_PX = 1;
export const NUDGE_SHIFT_STEP_PX = 16;

export interface ProjectedDisplay {
  display: DisplayInfo;
  /** Rendered position and size in canvas SVG/CSS coordinates. */
  rect: DisplayRect;
  centerX: number;
  centerY: number;
}

export interface DesktopProjection {
  virtualBounds: DisplayRect;
  scale: number;
  offsetX: number;
  offsetY: number;
  originPoint: { x: number; y: number };
  items: ProjectedDisplay[];
}

export interface AssignmentValidation {
  valid: boolean;
  hasConflict: boolean;
  hasSingleMonitor: boolean;
  sourceDisplay: DisplayInfo | null;
  outputDisplay: DisplayInfo | null;
  error: MirrorError | null;
  warnings: string[];
}

export type ResizeCorner = "nw" | "ne" | "sw" | "se";

export function computeVirtualDesktopBounds(displays: DisplayInfo[]): DisplayRect {
  if (displays.length === 0) {
    return { x: 0, y: 0, width: 1920, height: 1080 };
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const d of displays) {
    minX = Math.min(minX, d.bounds.x);
    minY = Math.min(minY, d.bounds.y);
    maxX = Math.max(maxX, d.bounds.x + d.bounds.width);
    maxY = Math.max(maxY, d.bounds.y + d.bounds.height);
  }
  return {
    x: minX,
    y: minY,
    width: Math.max(1, maxX - minX),
    height: Math.max(1, maxY - minY),
  };
}

export function projectDisplaysToCanvas(
  displays: DisplayInfo[],
  viewportWidth: number,
  viewportHeight: number,
  padding = 24,
): DesktopProjection {
  const virtualBounds = computeVirtualDesktopBounds(displays);
  const availW = Math.max(40, viewportWidth - padding * 2);
  const availH = Math.max(40, viewportHeight - padding * 2);
  const scale = Math.min(availW / virtualBounds.width, availH / virtualBounds.height);

  const projectedW = virtualBounds.width * scale;
  const projectedH = virtualBounds.height * scale;
  const offsetX = (viewportWidth - projectedW) / 2 - virtualBounds.x * scale;
  const offsetY = (viewportHeight - projectedH) / 2 - virtualBounds.y * scale;

  const items: ProjectedDisplay[] = displays.map((display) => {
    const x = display.bounds.x * scale + offsetX;
    const y = display.bounds.y * scale + offsetY;
    const width = Math.max(16, display.bounds.width * scale);
    const height = Math.max(16, display.bounds.height * scale);
    return {
      display,
      rect: { x, y, width, height },
      centerX: x + width / 2,
      centerY: y + height / 2,
    };
  });

  return {
    virtualBounds,
    scale,
    offsetX,
    offsetY,
    originPoint: { x: offsetX, y: offsetY },
    items,
  };
}

/** Finds a connected display positioned directly above the given target display, if any. */
export function findDisplayDirectlyAbove(
  target: DisplayInfo | null,
  displays: DisplayInfo[],
): DisplayInfo | null {
  if (!target) return null;
  const tLeft = target.bounds.x;
  const tRight = target.bounds.x + target.bounds.width;
  const tTop = target.bounds.y;

  let best: DisplayInfo | null = null;
  let bestGap = Infinity;

  for (const d of displays) {
    if (d.id === target.id || d.status === "disconnected") continue;
    const dBottom = d.bounds.y + d.bounds.height;
    const dLeft = d.bounds.x;
    const dRight = d.bounds.x + d.bounds.width;
    const horizOverlap = Math.min(tRight, dRight) - Math.max(tLeft, dLeft);
    const verticalGap = tTop - dBottom;
    if (horizOverlap > 120 && verticalGap >= -120 && verticalGap < 600 && Math.abs(verticalGap) < bestGap) {
      best = d;
      bestGap = Math.abs(verticalGap);
    }
  }
  return best;
}

export function validateDisplayAssignment(
  sourceId: DisplayId | null,
  outputId: DisplayId | null,
  displays: DisplayInfo[],
): AssignmentValidation {
  const warnings: string[] = [];
  const activeDisplays = displays.filter((d) => d.status === "available");
  const hasSingleMonitor = activeDisplays.length <= 1;

  if (displays.length === 0) {
    return {
      valid: false,
      hasConflict: false,
      hasSingleMonitor: true,
      sourceDisplay: null,
      outputDisplay: null,
      error: {
        code: "DISPLAY_DISCONNECTED",
        message: "Мониторы не обнаружены. Подключите дисплей и обновите список.",
        recoverable: true,
      },
      warnings,
    };
  }

  const sourceDisplay = displays.find((d) => d.id === sourceId) ?? null;
  const outputDisplay = displays.find((d) => d.id === outputId) ?? null;

  if (hasSingleMonitor) {
    warnings.push("Доступен только один активный монитор. Для зеркалирования на отдельный экран подключите второй дисплей.");
  }

  if (!sourceDisplay) {
    return {
      valid: false,
      hasConflict: false,
      hasSingleMonitor,
      sourceDisplay: null,
      outputDisplay,
      error: {
        code: "SOURCE_UNAVAILABLE",
        message: "Выберите монитор-источник (Source) с игрой.",
        recoverable: true,
      },
      warnings,
    };
  }

  if (!outputDisplay) {
    return {
      valid: false,
      hasConflict: false,
      hasSingleMonitor,
      sourceDisplay,
      outputDisplay: null,
      error: {
        code: "OUTPUT_UNAVAILABLE",
        message: "Выберите монитор вывода (Output) для отображения мини-карты.",
        recoverable: true,
      },
      warnings,
    };
  }

  if (sourceDisplay.id === outputDisplay.id) {
    return {
      valid: false,
      hasConflict: true,
      hasSingleMonitor,
      sourceDisplay,
      outputDisplay,
      error: {
        code: "DISPLAY_CONFLICT",
        message: `Конфликт назначения: «${sourceDisplay.name}» выбран одновременно как источник и как монитор вывода.`,
        recoverable: true,
      },
      warnings,
    };
  }

  if (sourceDisplay.status === "disconnected") {
    return {
      valid: false,
      hasConflict: false,
      hasSingleMonitor,
      sourceDisplay,
      outputDisplay,
      error: {
        code: "DISPLAY_DISCONNECTED",
        message: `Монитор-источник «${sourceDisplay.name}» отключён.`,
        recoverable: true,
      },
      warnings,
    };
  }

  if (sourceDisplay.status === "unavailable") {
    return {
      valid: false,
      hasConflict: false,
      hasSingleMonitor,
      sourceDisplay,
      outputDisplay,
      error: {
        code: "SOURCE_UNAVAILABLE",
        message: `Источник «${sourceDisplay.name}» недоступен${sourceDisplay.statusReason ? `: ${sourceDisplay.statusReason}` : ""}.`,
        recoverable: true,
      },
      warnings,
    };
  }

  if (outputDisplay.status === "disconnected") {
    return {
      valid: false,
      hasConflict: false,
      hasSingleMonitor,
      sourceDisplay,
      outputDisplay,
      error: {
        code: "DISPLAY_DISCONNECTED",
        message: `Монитор вывода «${outputDisplay.name}» отключён.`,
        recoverable: true,
      },
      warnings,
    };
  }

  if (outputDisplay.status === "unavailable") {
    return {
      valid: false,
      hasConflict: false,
      hasSingleMonitor,
      sourceDisplay,
      outputDisplay,
      error: {
        code: "OUTPUT_UNAVAILABLE",
        message: `Монитор вывода «${outputDisplay.name}» недоступен${outputDisplay.statusReason ? `: ${outputDisplay.statusReason}` : ""}.`,
        recoverable: true,
      },
      warnings,
    };
  }

  return {
    valid: true,
    hasConflict: false,
    hasSingleMonitor,
    sourceDisplay,
    outputDisplay,
    error: null,
    warnings,
  };
}

export function clampCaptureRegion(
  region: CaptureRegion,
  display: Pick<DisplayInfo, "bounds">,
): CaptureRegion {
  const maxW = Math.max(MIN_CAPTURE_SIZE, Math.round(display.bounds.width));
  const maxH = Math.max(MIN_CAPTURE_SIZE, Math.round(display.bounds.height));
  const width = Math.min(maxW, Math.max(MIN_CAPTURE_SIZE, Math.round(region.width)));
  const height = Math.min(maxH, Math.max(MIN_CAPTURE_SIZE, Math.round(region.height)));
  const x = Math.min(maxW - width, Math.max(0, Math.round(region.x)));
  const y = Math.min(maxH - height, Math.max(0, Math.round(region.y)));
  return { x, y, width, height };
}

export function nudgeCaptureRegion(
  region: CaptureRegion,
  dx: number,
  dy: number,
  display: Pick<DisplayInfo, "bounds">,
): CaptureRegion {
  return clampCaptureRegion(
    {
      ...region,
      x: region.x + dx,
      y: region.y + dy,
    },
    display,
  );
}

export function resizeCaptureRegionFromCorner(
  origin: CaptureRegion,
  corner: ResizeCorner,
  deltaX: number,
  deltaY: number,
  display: Pick<DisplayInfo, "bounds">,
  aspectLocked: boolean,
): CaptureRegion {
  const maxW = Math.max(MIN_CAPTURE_SIZE, Math.round(display.bounds.width));
  const maxH = Math.max(MIN_CAPTURE_SIZE, Math.round(display.bounds.height));
  const ratio = origin.height > 0 ? origin.width / origin.height : 1;

  const anchorRight = origin.x + origin.width;
  const anchorBottom = origin.y + origin.height;

  let nextX = origin.x;
  let nextY = origin.y;
  let nextW = origin.width;
  let nextH = origin.height;

  if (corner === "se") {
    nextW = origin.width + deltaX;
    nextH = aspectLocked ? nextW / ratio : origin.height + deltaY;
    const availW = maxW - origin.x;
    const availH = maxH - origin.y;
    if (aspectLocked) {
      const clampedW = Math.min(availW, Math.max(MIN_CAPTURE_SIZE, nextW));
      const clampedH = clampedW / ratio;
      if (clampedH > availH) {
        nextH = availH;
        nextW = nextH * ratio;
      } else if (clampedH < MIN_CAPTURE_SIZE) {
        nextH = MIN_CAPTURE_SIZE;
        nextW = nextH * ratio;
      } else {
        nextW = clampedW;
        nextH = clampedH;
      }
    } else {
      nextW = Math.min(availW, Math.max(MIN_CAPTURE_SIZE, nextW));
      nextH = Math.min(availH, Math.max(MIN_CAPTURE_SIZE, nextH));
    }
  } else if (corner === "sw") {
    nextW = origin.width - deltaX;
    nextH = aspectLocked ? nextW / ratio : origin.height + deltaY;
    const availW = anchorRight;
    const availH = maxH - origin.y;
    if (aspectLocked) {
      const clampedW = Math.min(availW, Math.max(MIN_CAPTURE_SIZE, nextW));
      const clampedH = clampedW / ratio;
      if (clampedH > availH) {
        nextH = availH;
        nextW = nextH * ratio;
      } else if (clampedH < MIN_CAPTURE_SIZE) {
        nextH = MIN_CAPTURE_SIZE;
        nextW = nextH * ratio;
      } else {
        nextW = clampedW;
        nextH = clampedH;
      }
    } else {
      nextW = Math.min(availW, Math.max(MIN_CAPTURE_SIZE, nextW));
      nextH = Math.min(availH, Math.max(MIN_CAPTURE_SIZE, nextH));
    }
    nextX = anchorRight - nextW;
  } else if (corner === "ne") {
    nextW = origin.width + deltaX;
    nextH = aspectLocked ? nextW / ratio : origin.height - deltaY;
    const availW = maxW - origin.x;
    const availH = anchorBottom;
    if (aspectLocked) {
      const clampedW = Math.min(availW, Math.max(MIN_CAPTURE_SIZE, nextW));
      const clampedH = clampedW / ratio;
      if (clampedH > availH) {
        nextH = availH;
        nextW = nextH * ratio;
      } else if (clampedH < MIN_CAPTURE_SIZE) {
        nextH = MIN_CAPTURE_SIZE;
        nextW = nextH * ratio;
      } else {
        nextW = clampedW;
        nextH = clampedH;
      }
    } else {
      nextW = Math.min(availW, Math.max(MIN_CAPTURE_SIZE, nextW));
      nextH = Math.min(availH, Math.max(MIN_CAPTURE_SIZE, nextH));
    }
    nextY = anchorBottom - nextH;
  } else {
    // nw
    nextW = origin.width - deltaX;
    nextH = aspectLocked ? nextW / ratio : origin.height - deltaY;
    const availW = anchorRight;
    const availH = anchorBottom;
    if (aspectLocked) {
      const clampedW = Math.min(availW, Math.max(MIN_CAPTURE_SIZE, nextW));
      const clampedH = clampedW / ratio;
      if (clampedH > availH) {
        nextH = availH;
        nextW = nextH * ratio;
      } else if (clampedH < MIN_CAPTURE_SIZE) {
        nextH = MIN_CAPTURE_SIZE;
        nextW = nextH * ratio;
      } else {
        nextW = clampedW;
        nextH = clampedH;
      }
    } else {
      nextW = Math.min(availW, Math.max(MIN_CAPTURE_SIZE, nextW));
      nextH = Math.min(availH, Math.max(MIN_CAPTURE_SIZE, nextH));
    }
    nextX = anchorRight - nextW;
    nextY = anchorBottom - nextH;
  }

  return clampCaptureRegion({ x: nextX, y: nextY, width: nextW, height: nextH }, display);
}

export function computeOutputPreset(
  preset: OutputPresetId,
  outputDisplay: Pick<DisplayInfo, "bounds">,
  captureRegion: CaptureRegion,
  current: OutputPlacement,
): OutputPlacement {
  const dispW = Math.max(MIN_OUTPUT_SIZE, Math.round(outputDisplay.bounds.width));
  const dispH = Math.max(MIN_OUTPUT_SIZE, Math.round(outputDisplay.bounds.height));
  const margin = Math.max(0, Math.min(200, Math.round(current.topMarginPx)));

  if (preset === "fullscreen") {
    return {
      ...current,
      preset: "fullscreen",
      fullscreen: true,
      x: 0,
      y: 0,
      width: dispW,
      height: dispH,
    };
  }

  const ratio = captureRegion.height > 0 ? captureRegion.width / captureRegion.height : 1;
  let width = Math.round(captureRegion.width * current.scale);
  let height = current.preserveAspectRatio
    ? Math.round(width / ratio)
    : Math.round(captureRegion.height * current.scale);

  width = Math.min(dispW, Math.max(MIN_OUTPUT_SIZE, width));
  height = Math.min(dispH, Math.max(MIN_OUTPUT_SIZE, height));
  if (current.preserveAspectRatio) {
    if (width / ratio <= dispH) {
      height = Math.max(MIN_OUTPUT_SIZE, Math.round(width / ratio));
    } else {
      height = dispH;
      width = Math.max(MIN_OUTPUT_SIZE, Math.round(height * ratio));
    }
  }

  let x = current.x;
  let y = current.y;

  switch (preset) {
    case "top-center":
      x = Math.round((dispW - width) / 2);
      y = margin;
      break;
    case "top-left":
      x = margin;
      y = margin;
      break;
    case "top-right":
      x = dispW - width - margin;
      y = margin;
      break;
    case "center":
      x = Math.round((dispW - width) / 2);
      y = Math.round((dispH - height) / 2);
      break;
    case "bottom-left":
      x = margin;
      y = dispH - height - margin;
      break;
    case "bottom-right":
      x = dispW - width - margin;
      y = dispH - height - margin;
      break;
    case "custom":
      break;
  }

  return clampOutputPlacement(
    {
      ...current,
      preset,
      fullscreen: false,
      x,
      y,
      width,
      height,
    },
    outputDisplay,
    captureRegion,
  );
}

export function clampOutputPlacement(
  placement: OutputPlacement,
  outputDisplay: Pick<DisplayInfo, "bounds">,
  captureRegion: CaptureRegion,
): OutputPlacement {
  const dispW = Math.max(MIN_OUTPUT_SIZE, Math.round(outputDisplay.bounds.width));
  const dispH = Math.max(MIN_OUTPUT_SIZE, Math.round(outputDisplay.bounds.height));
  const scale = Math.min(4, Math.max(0.5, Number(placement.scale.toFixed(2))));

  if (placement.fullscreen) {
    return {
      ...placement,
      scale,
      x: 0,
      y: 0,
      width: dispW,
      height: dispH,
      preset: "fullscreen",
    };
  }

  const ratio = captureRegion.height > 0 ? captureRegion.width / captureRegion.height : 1;
  let width = Math.min(dispW, Math.max(MIN_OUTPUT_SIZE, Math.round(placement.width)));
  let height = Math.min(dispH, Math.max(MIN_OUTPUT_SIZE, Math.round(placement.height)));

  if (placement.preserveAspectRatio) {
    height = Math.round(width / ratio);
    if (height > dispH) {
      height = dispH;
      width = Math.round(height * ratio);
    }
    width = Math.min(dispW, Math.max(MIN_OUTPUT_SIZE, width));
    height = Math.min(dispH, Math.max(MIN_OUTPUT_SIZE, height));
  }

  let x = Math.min(dispW - width, Math.max(0, Math.round(placement.x)));
  let y = Math.min(dispH - height, Math.max(0, Math.round(placement.y)));

  if (placement.snapToEdges) {
    const snapPx = 18;
    const centerX = Math.round((dispW - width) / 2);
    if (Math.abs(x - centerX) <= snapPx) x = centerX;
    if (x <= snapPx) x = 0;
    if (dispW - (x + width) <= snapPx) x = dispW - width;
    if (y <= snapPx) y = 0;
    if (dispH - (y + height) <= snapPx) y = dispH - height;
  }

  return {
    ...placement,
    scale,
    x,
    y,
    width,
    height,
  };
}

export function formatOrientationRu(orientation: DisplayOrientation): string {
  switch (orientation) {
    case "landscape":
      return "Альбомная";
    case "portrait":
      return "Портретная";
    case "landscape_flipped":
      return "Альбомная (180°)";
    case "portrait_flipped":
      return "Портретная (270°)";
  }
}

export function formatAspectRatio(width: number, height: number): string {
  if (width <= 0 || height <= 0) return "—";
  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
  const w = Math.round(width);
  const h = Math.round(height);
  const d = gcd(w, h);
  const rw = w / d;
  const rh = h / d;
  if (rw <= 32 && rh <= 32) return `${rw}:${rh}`;
  return `${(w / h).toFixed(2)}:1`;
}

export function formatDpiPercent(scaleFactor: number): string {
  return `${Math.round(scaleFactor * 100)}%`;
}

export function defaultGameCaptureRegion(
  gameTag: "lol" | "dota2" | "custom",
  display: Pick<DisplayInfo, "bounds">,
): CaptureRegion {
  const w = display.bounds.width;
  const h = display.bounds.height;
  if (gameTag === "lol") {
    const size = Math.round(Math.min(w, h) * 0.235);
    return clampCaptureRegion(
      {
        x: w - size - Math.round(h * 0.012),
        y: h - size - Math.round(h * 0.012),
        width: size,
        height: size,
      },
      display,
    );
  }
  if (gameTag === "dota2") {
    const size = Math.round(Math.min(w, h) * 0.25);
    return clampCaptureRegion(
      {
        x: Math.round(h * 0.01),
        y: h - size - Math.round(h * 0.01),
        width: size,
        height: size,
      },
      display,
    );
  }
  const cw = Math.round(Math.min(w, h) * 0.3);
  const ch = Math.round(Math.min(w, h) * 0.24);
  return clampCaptureRegion(
    {
      x: Math.round((w - cw) / 2),
      y: Math.round((h - ch) / 2),
      width: cw,
      height: ch,
    },
    display,
  );
}
