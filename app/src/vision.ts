import { GLYPH_SIZE, GLYPH_TEMPLATES } from './glyph-templates';
import { squareKey } from './notation';
import type { Piece, PieceKind, Side } from './types';

/**
 * Reads a Janggi position out of a screenshot, entirely in the browser.
 *
 * This is tuned to one app's board skin (wood board, blue Cho and red Han glyphs on
 * light octagons). The steps are: find the wood-coloured board, locate the grid lines,
 * look for blue/red ink at each of the 90 intersections, and match the ink shape
 * against the glyph templates.
 */

export interface Recognition {
  /** Pieces keyed like Game.pieces(): file 0-8 and rank 1-10, Cho's back rank being rank 1. */
  pieces: Map<string, Piece>;
  /** True when Cho sits at the top of the screenshot (the board is seen from Han's seat). */
  choOnTop: boolean;
  /** Side that owns the piece with the last-move glow, when one is found. */
  lastMover: Side | null;
  /** The board area cut out of the screenshot, for comparing against the result. */
  boardImage: HTMLCanvasElement;
  /** Squares whose glyph match was not clear-cut; worth a second look. */
  uncertain: string[];
}

const COLS = 9;
const ROWS = 10;
/**
 * Analysis width range. Large screenshots are scaled down for speed; small ones are
 * scaled up, because the small glyphs get too few pixels to tell apart otherwise.
 */
const MAX_WIDTH = 1200;
const MIN_WIDTH = 900;

// Grid position inside the wood area, as fractions of its width/height, measured on
// reference screenshots. Used as the starting guess before snapping to detected lines.
const GRID_X0 = 0.0535;
const GRID_DX = 0.1114;
const GRID_Y0 = 0.0452;
const GRID_DY = 0.10085;

interface Pixels {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

const isWood = (r: number, g: number, b: number) =>
  r > 180 && g > 140 && b > 60 && b < 170 && r - b > 50;
const isLine = (r: number, g: number, b: number) => r + g + b < 330;
const isBlueInk = (r: number, g: number, b: number) => b > r + 40 && b > g + 20;
const isRedInk = (r: number, g: number, b: number) => r > g + 60 && r > b + 60;
const isGlow = (r: number, g: number, b: number) => r > 232 && g > 218 && b > 120 && r - b > 22;

/** Longest run of `true`, allowing gaps of up to `maxGap` (pieces and lines interrupt the wood). */
function longestRun(flags: boolean[], maxGap: number): [number, number] | null {
  let best: [number, number] | null = null;
  let start = -1;
  let last = -1;
  const close = () => {
    if (start >= 0 && (!best || last - start > best[1] - best[0])) best = [start, last];
  };
  flags.forEach((on, i) => {
    if (!on) return;
    if (start < 0 || i - last > maxGap) {
      close();
      start = i;
    }
    last = i;
  });
  close();
  return best;
}

/** Centres of the peaks in a projection profile. */
function peaks(profile: number[], threshold: number): number[] {
  const out: number[] = [];
  let sum = 0;
  let count = 0;
  let prev = -10;
  profile.forEach((v, i) => {
    if (v <= threshold) return;
    if (count > 0 && i - prev > 2) {
      out.push(sum / count);
      sum = 0;
      count = 0;
    }
    sum += i;
    count += 1;
    prev = i;
  });
  if (count > 0) out.push(sum / count);
  return out;
}

/**
 * Fits `count` evenly spaced lines to detected peaks, starting from a guess.
 * Falls back to the guess when too few peaks line up with it.
 */
function fitLines(found: number[], guess0: number, guessStep: number, count: number): [number, number] {
  const xs: number[] = [];
  const ys: number[] = [];
  for (let i = 0; i < count; i += 1) {
    const expected = guess0 + i * guessStep;
    let nearest: number | null = null;
    for (const p of found) {
      if (nearest === null || Math.abs(p - expected) < Math.abs(nearest - expected)) nearest = p;
    }
    if (nearest !== null && Math.abs(nearest - expected) < guessStep * 0.25) {
      xs.push(i);
      ys.push(nearest);
    }
  }
  if (xs.length < 4) return [guess0, guessStep];
  const n = xs.length;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i += 1) {
    num += (xs[i]! - mx) * (ys[i]! - my);
    den += (xs[i]! - mx) ** 2;
  }
  const step = den > 0 ? num / den : guessStep;
  if (Math.abs(step - guessStep) > guessStep * 0.1) return [guess0, guessStep];
  return [my - step * mx, step];
}

/** Area-averages a boolean mask region down to GLYPH_SIZE x GLYPH_SIZE (values 0..1). */
function resampleMask(
  mask: Uint8Array,
  stride: number,
  x0: number,
  y0: number,
  w: number,
  h: number,
): Float32Array {
  const n = GLYPH_SIZE;
  const out = new Float32Array(n * n);
  for (let i = 0; i < n; i += 1) {
    const ya = (i * h) / n;
    const yb = ((i + 1) * h) / n;
    for (let j = 0; j < n; j += 1) {
      const xa = (j * w) / n;
      const xb = ((j + 1) * w) / n;
      let sum = 0;
      let area = 0;
      for (let y = Math.floor(ya); y < Math.min(h, Math.ceil(yb)); y += 1) {
        const wy = Math.min(yb, y + 1) - Math.max(ya, y);
        for (let x = Math.floor(xa); x < Math.min(w, Math.ceil(xb)); x += 1) {
          const wx = Math.min(xb, x + 1) - Math.max(xa, x);
          sum += wy * wx * mask[(y0 + y) * stride + x0 + x]!;
          area += wy * wx;
        }
      }
      out[i * n + j] = area > 0 ? sum / area : 0;
    }
  }
  return out;
}

const templates = Object.entries(GLYPH_TEMPLATES).map(([key, digits]) => ({
  side: (key === key.toUpperCase() ? 'cho' : 'han') as Side,
  kind: key.toLowerCase() as PieceKind,
  values: Float32Array.from(digits, (d) => Number(d) / 9),
}));

/** Best template for a glyph, plus how far ahead of the runner-up it is (higher = surer). */
function classify(glyph: Float32Array, side: Side): { kind: PieceKind; margin: number } {
  let best = Infinity;
  let second = Infinity;
  let kind: PieceKind = 'p';
  for (const t of templates) {
    if (t.side !== side) continue;
    let d = 0;
    for (let i = 0; i < glyph.length; i += 1) d += (glyph[i]! - t.values[i]!) ** 2;
    if (d < best) {
      second = best;
      best = d;
      kind = t.kind;
    } else if (d < second) {
      second = d;
    }
  }
  return { kind, margin: second / Math.max(best, 1e-6) };
}

async function loadPixels(source: Blob): Promise<{ pixels: Pixels; canvas: HTMLCanvasElement }> {
  const bitmap = await createImageBitmap(source);
  const scale =
    bitmap.width > MAX_WIDTH
      ? MAX_WIDTH / bitmap.width
      : bitmap.width < MIN_WIDTH
        ? MIN_WIDTH / bitmap.width
        : 1;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('이미지를 읽을 수 없습니다.');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  return { pixels: { data: image.data, width: image.width, height: image.height }, canvas };
}

export async function recognizeScreenshot(source: Blob): Promise<Recognition> {
  const { pixels, canvas } = await loadPixels(source);
  const { data, width, height } = pixels;

  // 1. Board area: the tall band of wood-coloured rows, then its column extent.
  const rowIsWood: boolean[] = [];
  for (let y = 0; y < height; y += 1) {
    let n = 0;
    for (let x = 0; x < width; x += 1) {
      const i = (y * width + x) * 4;
      if (isWood(data[i]!, data[i + 1]!, data[i + 2]!)) n += 1;
    }
    // A row crowded with pieces is still at least a quarter wood; rows off the board have none.
    rowIsWood.push(n > width * 0.25);
  }
  const rowRun = longestRun(rowIsWood, Math.round(height * 0.01));
  if (!rowRun) throw new Error('장기판을 찾지 못했습니다. 이 앱의 대국 화면 스크린샷인지 확인해 주세요.');
  const [top, bottom] = rowRun;
  const boardH = bottom - top + 1;

  // Columns: take the outermost wood columns. A run-based search would break on a file
  // stacked with pieces (and on the grid lines), which hide most of the wood there.
  let left = -1;
  let right = -1;
  for (let x = 0; x < width; x += 1) {
    let n = 0;
    for (let y = top; y <= bottom; y += 1) {
      const i = (y * width + x) * 4;
      if (isWood(data[i]!, data[i + 1]!, data[i + 2]!)) n += 1;
    }
    if (n > boardH * 0.3) {
      if (left < 0) left = x;
      right = x;
    }
  }
  if (left < 0) throw new Error('장기판을 찾지 못했습니다.');
  const boardW = right - left + 1;
  // The board is close to square; anything else is not the screen this is tuned to.
  if (boardW < 200 || boardH / boardW < 0.8 || boardH / boardW > 1.25) {
    throw new Error('장기판 영역이 예상과 다릅니다. 판 전체가 보이는 스크린샷을 넣어 주세요.');
  }

  // 2. Grid: project the dark line pixels onto each axis and fit evenly spaced lines.
  const colDark = new Array<number>(boardW).fill(0);
  const rowDark = new Array<number>(boardH).fill(0);
  for (let y = top; y <= bottom; y += 1) {
    for (let x = left; x <= right; x += 1) {
      const i = (y * width + x) * 4;
      if (isLine(data[i]!, data[i + 1]!, data[i + 2]!)) {
        colDark[x - left]! += 1;
        rowDark[y - top]! += 1;
      }
    }
  }
  const [gx0, gdx] = fitLines(
    peaks(colDark.map((v) => v / boardH), 0.35),
    GRID_X0 * boardW,
    GRID_DX * boardW,
    COLS,
  );
  const [gy0, gdy] = fitLines(
    peaks(rowDark.map((v) => v / boardW), 0.35),
    GRID_Y0 * boardH,
    GRID_DY * boardH,
    ROWS,
  );

  // 3. Pieces: coloured ink in a window around each intersection.
  const half = Math.round(0.47 * gdy);
  const size = half * 2;
  const windowArea = size * size;
  interface Found {
    row: number;
    col: number;
    side: Side;
    kind: PieceKind;
    margin: number;
    glow: number;
  }
  const found: Found[] = [];
  const blue = new Uint8Array(windowArea);
  const red = new Uint8Array(windowArea);
  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLS; col += 1) {
      const cx = Math.round(left + gx0 + col * gdx);
      const cy = Math.round(top + gy0 + row * gdy);
      blue.fill(0);
      red.fill(0);
      let nBlue = 0;
      let nRed = 0;
      let glow = 0;
      for (let dy = 0; dy < size; dy += 1) {
        const y = cy - half + dy;
        if (y < 0 || y >= height) continue;
        for (let dx = 0; dx < size; dx += 1) {
          const x = cx - half + dx;
          if (x < 0 || x >= width) continue;
          const i = (y * width + x) * 4;
          const r = data[i]!;
          const g = data[i + 1]!;
          const b = data[i + 2]!;
          if (isBlueInk(r, g, b)) {
            blue[dy * size + dx] = 1;
            nBlue += 1;
          } else if (isRedInk(r, g, b)) {
            red[dy * size + dx] = 1;
            nRed += 1;
          } else if (isGlow(r, g, b)) {
            glow += 1;
          }
        }
      }
      if (Math.max(nBlue, nRed) < windowArea * 0.025) continue;
      const side: Side = nBlue > nRed ? 'cho' : 'han';
      const mask = side === 'cho' ? blue : red;
      let minX = size;
      let maxX = -1;
      let minY = size;
      let maxY = -1;
      for (let y = 0; y < size; y += 1) {
        for (let x = 0; x < size; x += 1) {
          if (!mask[y * size + x]) continue;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
      const glyph = resampleMask(mask, size, minX, minY, maxX - minX + 1, maxY - minY + 1);
      found.push({ row, col, side, ...classify(glyph, side), glow: glow / windowArea });
    }
  }
  if (found.length === 0) {
    throw new Error('기물을 찾지 못했습니다. 이 앱의 기본 판·기물 디자인인지 확인해 주세요.');
  }

  // 4. Orientation: whichever side's king is in the top half sits at the top.
  const choKing = found.find((p) => p.side === 'cho' && p.kind === 'k');
  const hanKing = found.find((p) => p.side === 'han' && p.kind === 'k');
  let choOnTop = false;
  if (choKing) choOnTop = choKing.row < ROWS / 2;
  else if (hanKing) choOnTop = hanKing.row >= ROWS / 2;

  const pieces = new Map<string, Piece>();
  const uncertain: string[] = [];
  for (const p of found) {
    // Rank 1 is Cho's back rank. Seen from Han's seat the whole board is rotated 180 degrees.
    const square = choOnTop
      ? { file: COLS - 1 - p.col, rank: p.row + 1 }
      : { file: p.col, rank: ROWS - p.row };
    pieces.set(squareKey(square), { side: p.side, kind: p.kind });
    if (p.margin < 1.5) uncertain.push(squareKey(square));
  }

  // 5. Last move: the app draws a bright glow around the piece that just moved.
  const glowing = [...found].sort((a, b) => b.glow - a.glow);
  const lastMover =
    glowing[0] && glowing[0].glow > 0.08 && glowing[0].glow > (glowing[1]?.glow ?? 0) * 4
      ? glowing[0].side
      : null;

  const boardImage = document.createElement('canvas');
  boardImage.width = boardW;
  boardImage.height = boardH;
  boardImage.getContext('2d')?.drawImage(canvas, left, top, boardW, boardH, 0, 0, boardW, boardH);

  return { pieces, choOnTop, lastMover, boardImage, uncertain };
}
