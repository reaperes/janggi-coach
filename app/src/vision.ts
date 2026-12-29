import { FACE_TEMPLATES, GLYPH_SIZE, GLYPH_TEMPLATES } from './glyph-templates';
import { squareKey } from './notation';
import type { Piece, PieceKind, Side } from './types';

/**
 * Reads a Janggi position out of a screenshot, entirely in the browser.
 *
 * This is tuned to one app's board skin (wood board, blue Cho and red Han glyphs on
 * light octagons). The steps are: find the wood-coloured board, locate the grid lines,
 * look for the light body of a piece at each of the 90 intersections, and match the ink
 * shape on it against the glyph templates.
 *
 * The app draws its own marks on the board while a piece is selected: a red or blue halo
 * around the piece, and orange corners or red cross buttons where it can go. They share the
 * colours of the ink, so ink only counts inside a piece's body, and whatever a mark covers
 * is left out of the comparison.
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
/** The white or grey (side not to move) body of a piece. */
const isBody = (r: number, g: number, b: number) => Math.min(r, g, b) > 150 && Math.max(r, g, b) - Math.min(r, g, b) < 40;
/** The app's orange corners and red cross buttons. */
const isMark = (r: number, g: number, b: number) => r > 160 && r > g + 75 && r > b + 90;

// Sizes below are fractions of the distance between two ranks.
/** Pieces up to this radius are advisors or soldiers. */
const SMALL_RADIUS = 0.32;
/** Pieces from this radius on are generals. */
const KING_RADIUS = 0.42;
/** Radius of the cross button, with a little to spare. */
const BUTTON_RADIUS = 0.26;
/** Half the width of the area the face templates cover, centred on the intersection. */
const FACE_HALF = 0.36;
const SMALL: PieceKind[] = ['a', 'p'];
const MEDIUM: PieceKind[] = ['r', 'c', 'n', 'b'];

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

const parseTemplates = (source: Record<string, string>) => Object.entries(source).map(([key, digits]) => ({
  side: (key === key.toUpperCase() ? 'cho' : 'han') as Side,
  kind: key.toLowerCase() as PieceKind,
  values: Float32Array.from(digits, (d) => Number(d) / 9),
}));
const templates = parseTemplates(GLYPH_TEMPLATES);
const faceTemplates = parseTemplates(FACE_TEMPLATES);

/** Best template for a glyph, plus how far ahead of the runner-up it is (higher = surer). */
function classify(glyph: Float32Array, side: Side, small: boolean): { kind: PieceKind; margin: number } {
  let best = Infinity;
  let second = Infinity;
  let kind: PieceKind = 'p';
  for (const t of templates) {
    if (t.side !== side || SMALL.includes(t.kind) !== small) continue;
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

/**
 * Like classify, for a piece that is partly covered by a mark. The glyph's outline is not
 * known then, so the whole face is compared in place, using only the cells in full view.
 */
function classifyCovered(
  face: Float32Array,
  inView: Float32Array,
  side: Side,
  kinds: PieceKind[],
): { kind: PieceKind; margin: number } {
  const scored = faceTemplates
    .filter((t) => t.side === side && kinds.includes(t.kind))
    .map((t) => {
      let d = 0;
      for (let i = 0; i < face.length; i += 1) if (inView[i]! > 0.99) d += (face[i]! - t.values[i]!) ** 2;
      return { kind: t.kind, d };
    })
    .sort((a, b) => a.d - b.d);
  const [best, second] = scored;
  return { kind: best!.kind, margin: second ? second.d / Math.max(best!.d, 1e-6) : Infinity };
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

/** The kinds a piece can be, going by the radius of its body. */
const kindsOfSize = (radius: number): PieceKind[] =>
  radius < SMALL_RADIUS ? SMALL : radius < KING_RADIUS ? MEDIUM : ['k'];

/** True on the orange corners the app draws around a point, `spare` wider on every side. */
function inCorner(x: number, y: number, spare: number): boolean {
  const near = Math.min(Math.abs(x), Math.abs(y));
  const far = Math.max(Math.abs(x), Math.abs(y));
  return far > 0.26 - spare && far < 0.32 + spare && near > 0.13 - spare;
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

  // 3. Pieces: a light body around the intersection, with coloured ink on it.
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
    /** Brightness of the rim: the app greys out the pieces of the side not to move. */
    shade: number;
    small: boolean;
  }
  /** A piece under a cross button, whose side and kind need the rest of the board. */
  interface Hidden extends Omit<Found, 'side' | 'kind' | 'margin'> {
    radius: number;
    faces: Record<Side, Float32Array>;
    inView: Float32Array;
  }
  const found: Found[] = [];
  const hidden: Hidden[] = [];
  const blue = new Uint8Array(windowArea);
  const red = new Uint8Array(windowArea);
  const view = new Uint8Array(windowArea);
  const pixelAt = (x: number, y: number): [number, number, number] | null => {
    if (x < 0 || x >= width || y < 0 || y >= height) return null;
    const i = (y * width + x) * 4;
    return [data[i]!, data[i + 1]!, data[i + 2]!];
  };
  const faceHalf = Math.round(FACE_HALF * gdy);
  const faceOf = (mask: Uint8Array) =>
    resampleMask(mask, size, half - faceHalf, half - faceHalf, 2 * faceHalf, 2 * faceHalf);
  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLS; col += 1) {
      const cx = Math.round(left + gx0 + col * gdx);
      const cy = Math.round(top + gy0 + row * gdy);

      // The outermost body pixel in each of 16 directions. A mark on an empty point has at
      // most a little white in the middle; a covered piece still shows most of its rim.
      const reach: number[] = [];
      for (let k = 0; k < 16; k += 1) {
        const angle = (k * Math.PI) / 8;
        let last = 0;
        for (let d = Math.round(0.18 * gdy); d <= half; d += 1) {
          const p = pixelAt(Math.round(cx + d * Math.cos(angle)), Math.round(cy + d * Math.sin(angle)));
          if (p && isBody(...p)) last = d;
        }
        if (last > 0) reach.push(last);
      }
      if (reach.length < 7) continue;
      reach.sort((a, b) => a - b);
      const radius = reach[reach.length >> 1]!;

      blue.fill(0);
      red.fill(0);
      view.fill(1);
      let nBlue = 0;
      let nRed = 0;
      let glow = 0;
      let nButton = 0;
      let buttonArea = 0;
      let nRim = 0;
      let rimSum = 0;
      const corners = [0, 0, 0, 0];
      let cornerArea = 0;
      for (let dy = 0; dy < size; dy += 1) {
        for (let dx = 0; dx < size; dx += 1) {
          const ox = dx - half;
          const oy = dy - half;
          const p = pixelAt(cx + ox, cy + oy);
          if (!p) continue;
          const at = dy * size + dx;
          const distance = Math.hypot(ox, oy);
          const mark = isMark(...p);
          // The ring of the cross button outside its white cross.
          if (distance > 0.12 * gdy && distance < 0.2 * gdy) {
            buttonArea += 1;
            if (mark) nButton += 1;
          }
          if (inCorner(ox / gdy, oy / gdy, 0)) {
            cornerArea += 1;
            if (mark) corners[(ox > 0 ? 1 : 0) + (oy > 0 ? 2 : 0)]! += 1;
          }
          // Outside the reach of a cross button, so covered pieces compare with the others.
          if (distance > 0.245 * gdy && distance < radius && isBody(...p)) {
            nRim += 1;
            rimSum += p[0] + p[1] + p[2];
          }
          if (distance < radius * 0.9) {
            if (isBlueInk(...p)) {
              blue[at] = 1;
              nBlue += 1;
            } else if (isRedInk(...p)) {
              red[at] = 1;
              nRed += 1;
            }
          } else if (isGlow(...p)) {
            glow += 1;
          }
        }
      }
      const seen = { row, col, glow: glow / windowArea, shade: nRim > 0 ? rimSum / nRim / 3 : 0, small: radius / gdy < SMALL_RADIUS };

      const button = nButton > buttonArea * 0.7;
      const cornered = corners.filter((n) => n > (cornerArea / 4) * 0.5).length >= 3;
      if (button || cornered) {
        for (let at = 0; at < windowArea; at += 1) {
          const ox = (at % size) - half;
          const oy = Math.floor(at / size) - half;
          const covered = button ? Math.hypot(ox, oy) < BUTTON_RADIUS * gdy : inCorner(ox / gdy, oy / gdy, 0.03);
          if (!covered) continue;
          nBlue -= blue[at]!;
          nRed -= red[at]!;
          blue[at] = red[at] = view[at] = 0;
        }
      }
      if (button) {
        hidden.push({ ...seen, radius: radius / gdy, faces: { cho: faceOf(blue), han: faceOf(red) }, inView: faceOf(view) });
        continue;
      }
      if (Math.max(nBlue, nRed) < windowArea * 0.02) continue;
      const side: Side = nBlue > nRed ? 'cho' : 'han';
      const mask = side === 'cho' ? blue : red;
      if (cornered) {
        found.push({ ...seen, side, ...classifyCovered(faceOf(mask), faceOf(view), side, kindsOfSize(radius / gdy)) });
        continue;
      }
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
      found.push({ ...seen, side, ...classify(glyph, side, radius / gdy < SMALL_RADIUS) });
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

  // A cross button hides nearly the whole glyph. It only sits on pieces that can be taken,
  // so the side is the one whose pieces have the same shade, and the size tells the rest:
  // a small piece is an advisor in its own palace and a soldier anywhere else.
  const shadeOf = (side: Side, small: boolean) => {
    const own = found.filter((p) => p.side === side);
    const sameSize = own.filter((p) => p.small === small);
    const shades = (sameSize.length > 0 ? sameSize : own).map((p) => p.shade).sort((a, b) => a - b);
    return shades[shades.length >> 1] ?? 0;
  };
  for (const p of hidden) {
    const choShade = shadeOf('cho', p.small);
    const hanShade = shadeOf('han', p.small);
    const side: Side = Math.abs(p.shade - choShade) < Math.abs(p.shade - hanShade) ? 'cho' : 'han';
    const sideIsClear = Math.abs(choShade - hanShade) > 12;
    const atHome = (side === 'cho') === choOnTop ? p.row <= 2 : p.row >= ROWS - 3;
    const at = { row: p.row, col: p.col, glow: p.glow, shade: p.shade, small: p.small, side };
    if (p.small) {
      found.push({ ...at, kind: atHome && p.col >= 3 && p.col <= 5 ? 'a' : 'p', margin: sideIsClear ? Infinity : 0 });
      continue;
    }
    // Only the edges of the glyph show, so leave out kinds that are all on the board and
    // always ask for a second look.
    const count = (kind: PieceKind) => found.filter((q) => q.side === side && q.kind === kind).length;
    const open = kindsOfSize(p.radius).filter((kind) => count(kind) < (kind === 'k' ? 1 : 2));
    const kinds = open.length > 0 ? open : MEDIUM;
    const { kind } = classifyCovered(p.faces[side], p.inView, side, kinds);
    found.push({ ...at, kind, margin: kinds.length === 1 && sideIsClear ? Infinity : 0 });
  }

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
