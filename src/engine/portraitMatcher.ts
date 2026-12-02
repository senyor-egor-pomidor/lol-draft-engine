import { DdragonChampInfo, champImg } from "../data/champions";

// Compact 8x8 circular-masked normalized HSV signature (4 channels: cosH*S, sinH*S, S, normV -> 256 values)
type Sig = Float32Array;
const sigCache = new Map<string, Sig>();
let loadingPromise: Promise<void> | null = null;

function rgbToHsv(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;

  let h = 0;
  if (d > 1e-5) {
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= Math.PI / 3; // radians [0..2PI]
  }
  const s = max > 1e-5 ? d / max : 0;
  return [h, s, max];
}

function extractCircleSig(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  sw: number,
  sh: number
): Sig {
  const off = document.createElement("canvas");
  off.width = 8;
  off.height = 8;
  const octx = off.getContext("2d")!;
  octx.drawImage(ctx.canvas, sx, sy, sw, sh, 0, 0, 8, 8);
  const data = octx.getImageData(0, 0, 8, 8).data;
  const sig = new Float32Array(8 * 8 * 4);

  const vals: number[] = [];
  let vSum = 0;
  let count = 0;

  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      const dx = x - 3.5;
      const dy = y - 3.5;
      if (dx * dx + dy * dy > 14.5) {
        vals.push(0);
        continue;
      }
      const idx = (y * 8 + x) * 4;
      const [, , v] = rgbToHsv(data[idx], data[idx + 1], data[idx + 2]);
      vals.push(v);
      vSum += v;
      count++;
    }
  }

  const vMean = count > 0 ? vSum / count : 0.5;
  let vVar = 0;
  for (let i = 0; i < 64; i++) {
    const x = i % 8;
    const y = Math.floor(i / 8);
    if ((x - 3.5) * (x - 3.5) + (y - 3.5) * (y - 3.5) <= 14.5) {
      vVar += (vals[i] - vMean) * (vals[i] - vMean);
    }
  }
  const vStd = Math.max(0.08, Math.sqrt(vVar / Math.max(1, count)));

  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      const dx = x - 3.5;
      const dy = y - 3.5;
      const o = (y * 8 + x) * 4;
      if (dx * dx + dy * dy > 14.5) {
        sig[o] = 0;
        sig[o + 1] = 0;
        sig[o + 2] = 0;
        sig[o + 3] = 0;
      } else {
        const idx = (y * 8 + x) * 4;
        const [h, s, v] = rgbToHsv(data[idx], data[idx + 1], data[idx + 2]);
        // Weight hue by saturation; z-score normalize value for Night Light / gamma invariance
        sig[o] = Math.cos(h) * s * 1.4;
        sig[o + 1] = Math.sin(h) * s * 1.4;
        sig[o + 2] = s;
        sig[o + 3] = (v - vMean) / vStd;
      }
    }
  }
  return sig;
}

export async function ensureChampionSignatures(
  champs: DdragonChampInfo[],
  ver: string
): Promise<void> {
  if (sigCache.size >= Math.min(champs.length, 150)) return;
  if (loadingPromise) return loadingPromise;

  loadingPromise = (async () => {
    const off = document.createElement("canvas");
    off.width = 32;
    off.height = 32;
    const ctx = off.getContext("2d");
    if (!ctx) return;

    const batchSize = 18;
    for (let i = 0; i < champs.length; i += batchSize) {
      const batch = champs.slice(i, i + batchSize);
      await Promise.all(
        batch.map(
          (c) =>
            new Promise<void>((resolve) => {
              if (sigCache.has(c.id)) return resolve();
              const img = new Image();
              img.crossOrigin = "anonymous";
              img.onload = () => {
                try {
                  ctx.clearRect(0, 0, 32, 32);
                  ctx.drawImage(img, 0, 0, 32, 32);
                  const sig = extractCircleSig(ctx, 2, 2, 28, 28);
                  sigCache.set(c.id, sig);
                } catch { /* CORS fallback */ }
                resolve();
              };
              img.onerror = () => resolve();
              img.src = champImg(c.id, ver);
            })
        )
      );
    }
  })();

  await loadingPromise;
  loadingPromise = null;
}

export function matchPatchFromCanvas(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  sw: number,
  sh: number
): string[] {
  if (sigCache.size === 0) return [];
  const target = extractCircleSig(ctx, sx, sy, sw, sh);
  const scored: { id: string; dist: number }[] = [];

  for (const [id, sig] of sigCache.entries()) {
    let d = 0;
    for (let i = 0; i < sig.length; i++) {
      const diff = target[i] - sig[i];
      d += diff * diff;
    }
    scored.push({ id, dist: d });
  }

  scored.sort((a, b) => a.dist - b.dist);
  return scored.slice(0, 3).map((s) => s.id);
}
