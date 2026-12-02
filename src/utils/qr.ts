// Minimal, zero-dependency QR Code generator (Byte mode, Error Correction L, Versions 1..6)

const EXP = new Uint8Array(512);
const LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    EXP[i] = x;
    LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
})();

function gfMul(a: number, b: number) {
  return a === 0 || b === 0 ? 0 : EXP[LOG[a] + LOG[b]];
}

function rsGenerator(ecLen: number): Uint8Array {
  let poly = new Uint8Array([1]);
  for (let i = 0; i < ecLen; i++) {
    const next = new Uint8Array(poly.length + 1);
    const factor = EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function rsEncode(data: Uint8Array, ecLen: number): Uint8Array {
  const gen = rsGenerator(ecLen);
  const res = new Uint8Array(data.length + ecLen);
  res.set(data);
  for (let i = 0; i < data.length; i++) {
    const coef = res[i];
    if (coef !== 0) {
      for (let j = 0; j < gen.length; j++) {
        res[i + j] ^= gfMul(gen[j], coef);
      }
    }
  }
  return res.slice(data.length);
}

// Version 1..6 (ECC-L): [totalCodewords, ecCodewordsPerBlock, numBlocks, alignPos[]]
const VERSIONS: [number, number, number, number[]][] = [
  [0, 0, 0, []],
  [26, 7, 1, []],
  [44, 10, 1, [18]],
  [70, 15, 1, [22]],
  [100, 20, 1, [26]],
  [134, 26, 1, [30]],
  [172, 18, 2, [34]],
];

export function generateQrMatrix(text: string): boolean[][] {
  const bytes = new TextEncoder().encode(text);
  let ver = 1;
  while (ver <= 6) {
    const [total, ec, blocks] = VERSIONS[ver];
    const dataCap = total - ec * blocks;
    if (bytes.length + 2 <= dataCap) break;
    ver++;
  }
  if (ver > 6) ver = 6;

  const [totalCW, ecPerBlock, blocks, align] = VERSIONS[ver];
  const dataCap = totalCW - ecPerBlock * blocks;
  const size = 17 + ver * 4;

  // Bit stream: 0100 (Byte), 8-bit length, data, terminator, padding
  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
  };
  pushBits(0b0100, 4);
  pushBits(bytes.length, 8);
  for (const b of bytes) pushBits(b, 8);
  pushBits(0, Math.min(4, dataCap * 8 - bits.length));
  while (bits.length % 8 !== 0) bits.push(0);
  const padBytes = [0xec, 0x11];
  let pi = 0;
  while (bits.length < dataCap * 8) {
    pushBits(padBytes[pi++ % 2], 8);
  }

  const dataCW = new Uint8Array(dataCap);
  for (let i = 0; i < dataCap; i++) {
    let v = 0;
    for (let b = 0; b < 8; b++) v = (v << 1) | bits[i * 8 + b];
    dataCW[i] = v;
  }

  // Split into blocks & compute RS ECC
  const blockSize = Math.floor(dataCap / blocks);
  const dataBlocks: Uint8Array[] = [];
  const ecBlocks: Uint8Array[] = [];
  let offset = 0;
  for (let b = 0; b < blocks; b++) {
    const len = blockSize + (b >= blocks - (dataCap % blocks) ? 1 : 0);
    const slice = dataCW.slice(offset, offset + len);
    offset += len;
    dataBlocks.push(slice);
    ecBlocks.push(rsEncode(slice, ecPerBlock));
  }

  const finalCW: number[] = [];
  const maxD = Math.max(...dataBlocks.map((b) => b.length));
  for (let i = 0; i < maxD; i++) {
    for (const db of dataBlocks) if (i < db.length) finalCW.push(db[i]);
  }
  for (let i = 0; i < ecPerBlock; i++) {
    for (const eb of ecBlocks) finalCW.push(eb[i]);
  }

  // Matrix setup
  const mat: (boolean | null)[][] = Array.from({ length: size }, () => Array(size).fill(null));
  const isFunc: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));

  const setFunc = (r: number, c: number, val: boolean) => {
    if (r >= 0 && r < size && c >= 0 && c < size) {
      mat[r][c] = val;
      isFunc[r][c] = true;
    }
  };

  const drawFinder = (r0: number, c0: number) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const inBox = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const onBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6;
        const inCenter = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
        setFunc(r0 + dr, c0 + dc, inBox && (onBorder || inCenter));
      }
    }
  };
  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  for (let i = 8; i < size - 8; i++) {
    setFunc(6, i, i % 2 === 0);
    setFunc(i, 6, i % 2 === 0);
  }
  setFunc(size - 8, 8, true);

  for (const r of align) {
    for (let dr = -2; dr <= 2; dr++) {
      for (let dc = -2; dc <= 2; dc++) {
        setFunc(r + dr, r + dc, Math.abs(dr) === 2 || Math.abs(dc) === 2 || (dr === 0 && dc === 0));
      }
    }
  }

  // Reserve format info
  for (let i = 0; i < 9; i++) {
    if (!isFunc[8][i]) isFunc[8][i] = true;
    if (!isFunc[i][8]) isFunc[i][8] = true;
  }
  for (let i = size - 8; i < size; i++) {
    isFunc[8][i] = true;
    isFunc[i][8] = true;
  }

  // Place data bits (mask 0: (r + c) % 2 === 0)
  let bitIdx = 0;
  const totalBits = finalCW.length * 8;
  let up = true;
  for (let col = size - 1; col >= 1; col -= 2) {
    if (col === 6) col--;
    for (let step = 0; step < size; step++) {
      const r = up ? size - 1 - step : step;
      for (let dc = 0; dc < 2; dc++) {
        const c = col - dc;
        if (!isFunc[r][c]) {
          let bit = false;
          if (bitIdx < totalBits) {
            bit = ((finalCW[bitIdx >> 3] >> (7 - (bitIdx & 7))) & 1) === 1;
          }
          bitIdx++;
          mat[r][c] = (r + c) % 2 === 0 ? !bit : bit;
        }
      }
    }
    up = !up;
  }

  // Format info for ECC-L (01) + Mask 0 (000) -> 15-bit BCH(15,5) masked = 0x77C4 (111011111000100)
  const fmt = 0x77c4;
  for (let i = 0; i < 15; i++) {
    const b = ((fmt >> i) & 1) === 1;
    if (i < 6) mat[i][8] = b;
    else if (i < 8) mat[i + 1][8] = b;
    else mat[size - 15 + i][8] = b;

    if (i < 8) mat[8][size - 1 - i] = b;
    else if (i < 9) mat[8][15 - i] = b;
    else mat[8][14 - i] = b;
  }

  return mat.map((row) => row.map((v) => Boolean(v)));
}
