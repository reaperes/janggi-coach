import { squareKey } from './notation';
import { PIECE_HANJA, type Piece, type PieceKind, type Side, type Square } from './types';

const CELL = 64;
const MARGIN = 46;
const WIDTH = CELL * 8 + MARGIN * 2;
const HEIGHT = CELL * 9 + MARGIN * 2;

const RADIUS: Record<PieceKind, number> = { k: 30, r: 26, c: 26, n: 26, b: 26, a: 20, p: 20 };

export interface Arrow {
  from: Square;
  to: Square;
  label: string;
  /** primary/secondary rank hint candidates; a side name colours a move in an expected line. */
  tone: 'primary' | 'secondary' | Side;
  /** Position in an expected line (0 = first move). Later moves are drawn fainter. */
  step?: number;
}

export interface BoardView {
  pieces: Map<string, Piece>;
  flipped: boolean;
  selected: Square | null;
  targets: Square[];
  lastMove: { from: Square; to: Square } | null;
  checkedKing: Square | null;
  arrows: Arrow[];
}

function octagon(cx: number, cy: number, r: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 8; i += 1) {
    const a = (Math.PI / 4) * i + Math.PI / 8;
    pts.push(`${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`);
  }
  return pts.join(' ');
}

export class BoardRenderer {
  private flipped = false;

  constructor(
    private readonly svg: SVGSVGElement,
    onSquareClick: (sq: Square) => void,
  ) {
    svg.setAttribute('viewBox', `0 0 ${WIDTH} ${HEIGHT}`);
    svg.addEventListener('click', (ev) => {
      const sq = this.squareFromEvent(ev);
      if (sq) onSquareClick(sq);
    });
  }

  private pos(sq: Square): { x: number; y: number } {
    const col = this.flipped ? 8 - sq.file : sq.file;
    const row = this.flipped ? sq.rank - 1 : 10 - sq.rank;
    return { x: MARGIN + col * CELL, y: MARGIN + row * CELL };
  }

  private squareFromEvent(ev: MouseEvent): Square | null {
    const rect = this.svg.getBoundingClientRect();
    const x = ((ev.clientX - rect.left) / rect.width) * WIDTH;
    const y = ((ev.clientY - rect.top) / rect.height) * HEIGHT;
    const col = Math.round((x - MARGIN) / CELL);
    const row = Math.round((y - MARGIN) / CELL);
    if (col < 0 || col > 8 || row < 0 || row > 9) return null;
    return this.flipped ? { file: 8 - col, rank: row + 1 } : { file: col, rank: 10 - row };
  }

  render(view: BoardView): void {
    this.flipped = view.flipped;
    const out: string[] = [];
    out.push(
      `<defs>
        <marker id="arrow-head-primary" class="bd-arrow-head-primary" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="3" markerHeight="3" orient="auto">
          <path d="M0,0 L10,5 L0,10 z"/>
        </marker>
        <marker id="arrow-head-secondary" class="bd-arrow-head-secondary" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="3" markerHeight="3" orient="auto">
          <path d="M0,0 L10,5 L0,10 z"/>
        </marker>
        <marker id="arrow-head-cho" class="bd-arrow-head-cho" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="3" markerHeight="3" orient="auto">
          <path d="M0,0 L10,5 L0,10 z"/>
        </marker>
        <marker id="arrow-head-han" class="bd-arrow-head-han" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="3" markerHeight="3" orient="auto">
          <path d="M0,0 L10,5 L0,10 z"/>
        </marker>
        <filter id="piece-shadow" x="-30%" y="-30%" width="160%" height="160%">
          <feDropShadow dx="0" dy="2" stdDeviation="1.6" flood-color="#3b2408" flood-opacity="0.45"/>
        </filter>
      </defs>`,
    );
    out.push(`<rect class="bd-wood" x="0" y="0" width="${WIDTH}" height="${HEIGHT}" rx="14"/>`);
    out.push(this.grid());
    out.push(this.labels());

    if (view.lastMove) {
      for (const sq of [view.lastMove.from, view.lastMove.to]) {
        const { x, y } = this.pos(sq);
        out.push(`<circle class="bd-last" cx="${x}" cy="${y}" r="31"/>`);
      }
    }
    if (view.checkedKing) {
      const { x, y } = this.pos(view.checkedKing);
      out.push(`<circle class="bd-check" cx="${x}" cy="${y}" r="36"/>`);
    }
    if (view.selected) {
      const { x, y } = this.pos(view.selected);
      out.push(`<circle class="bd-selected" cx="${x}" cy="${y}" r="34"/>`);
    }

    for (const [key, piece] of view.pieces) {
      const [file, rank] = key.split(',').map(Number);
      out.push(this.piece({ file: file!, rank: rank! }, piece));
    }

    for (const sq of view.targets) {
      const { x, y } = this.pos(sq);
      const occupied = view.pieces.has(squareKey(sq));
      out.push(
        occupied
          ? `<circle class="bd-target-capture" cx="${x}" cy="${y}" r="31"/>`
          : `<circle class="bd-target" cx="${x}" cy="${y}" r="9"/>`,
      );
    }

    // Draw weaker candidates first so the best move ends up on top.
    for (const arrow of [...view.arrows].reverse()) out.push(this.arrow(arrow));
    // Labels go on top of every arrow, each in a spot no earlier label has taken.
    out.push(this.badges(view.arrows));

    this.svg.innerHTML = out.join('');
  }

  private grid(): string {
    const x0 = MARGIN;
    const x1 = MARGIN + CELL * 8;
    const y0 = MARGIN;
    const y1 = MARGIN + CELL * 9;
    const lines: string[] = [];
    for (let r = 0; r < 10; r += 1) {
      const y = y0 + r * CELL;
      lines.push(`M${x0},${y} H${x1}`);
    }
    for (let c = 0; c < 9; c += 1) {
      const x = x0 + c * CELL;
      lines.push(`M${x},${y0} V${y1}`);
    }
    // Palace diagonals (symmetric top/bottom, so flipping the board changes nothing)
    const px0 = x0 + CELL * 3;
    const px1 = x0 + CELL * 5;
    for (const top of [y0, y0 + CELL * 7]) {
      lines.push(`M${px0},${top} L${px1},${top + CELL * 2}`);
      lines.push(`M${px1},${top} L${px0},${top + CELL * 2}`);
    }
    return `<path class="bd-grid" d="${lines.join(' ')}"/>`;
  }

  private labels(): string {
    const out: string[] = [];
    // Korean coordinates: rows 1-9 then 0 from the top, columns 1-9 from the left (Cho's view)
    for (let rank = 1; rank <= 10; rank += 1) {
      const { y } = this.pos({ file: 0, rank });
      out.push(`<text class="bd-label" x="14" y="${y}">${(11 - rank) % 10}</text>`);
    }
    for (let file = 0; file < 9; file += 1) {
      const { x } = this.pos({ file, rank: 1 });
      out.push(`<text class="bd-label" x="${x}" y="${HEIGHT - 12}">${file + 1}</text>`);
    }
    return out.join('');
  }

  private piece(sq: Square, piece: Piece): string {
    const { x, y } = this.pos(sq);
    const r = RADIUS[piece.kind];
    const fontSize = Math.round(r * 1.12);
    return `<g class="bd-piece bd-${piece.side}" filter="url(#piece-shadow)">
      <polygon class="bd-piece-body" points="${octagon(x, y, r)}"/>
      <polygon class="bd-piece-rim" points="${octagon(x, y, r - 4)}"/>
      <text x="${x}" y="${y}" font-size="${fontSize}">${PIECE_HANJA[piece.side][piece.kind]}</text>
    </g>`;
  }

  private arrow(arrow: Arrow): string {
    const a = this.pos(arrow.from);
    const b = this.pos(arrow.to);
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    const tone = arrow.tone;
    const cls = `bd-arrow bd-arrow-${tone}${arrow.step === 0 ? ' bd-arrow-first' : ''}`;
    const fade = arrow.step === undefined ? '' : ` style="opacity:${Math.max(0.4, 0.95 - arrow.step * 0.042).toFixed(2)}"`;
    if (len === 0) {
      // Pass move
      return `<circle class="${cls} bd-arrow-pass" cx="${a.x}" cy="${a.y}" r="36"${fade}/>`;
    }
    const ux = dx / len;
    const uy = dy / len;
    const sx = a.x + ux * 16;
    const sy = a.y + uy * 16;
    const ex = b.x - ux * 14;
    const ey = b.y - uy * 14;
    return `<line class="${cls}" x1="${sx}" y1="${sy}" x2="${ex}" y2="${ey}" marker-end="url(#arrow-head-${tone})"${fade}/>`;
  }

  /**
   * Number labels for the arrows. A label normally sits at the upper right of the square
   * its arrow ends on; when several arrows end on the same square (or on neighbours) the
   * later ones move to another corner instead of hiding underneath.
   */
  private badges(arrows: Arrow[]): string {
    // Places to try around the destination, nearest to the usual spot first.
    const offsets: [number, number][] = [
      [22, -22],
      [-22, -22],
      [22, 22],
      [-22, 22],
      [0, -36],
      [0, 36],
      [40, 0],
      [-40, 0],
      [44, -22],
      [-44, -22],
      [44, 22],
      [-44, 22],
    ];
    const placed: { x: number; y: number; half: number }[] = [];
    const out: string[] = [];
    for (const arrow of arrows) {
      const to = this.pos(arrow.to);
      const half = Math.max(11, arrow.label.length * 7 + 4);
      const fits = (x: number, y: number) =>
        x - half >= 2 &&
        x + half <= WIDTH - 2 &&
        y - 11 >= 2 &&
        y + 11 <= HEIGHT - 2 &&
        placed.every((p) => Math.abs(p.x - x) >= p.half + half || Math.abs(p.y - y) >= 22);
      const [ox, oy] = offsets.find(([dx, dy]) => fits(to.x + dx, to.y + dy)) ?? offsets[0]!;
      const x = to.x + ox;
      const y = to.y + oy;
      placed.push({ x, y, half });
      out.push(`<g class="bd-arrow-badge bd-arrow-badge-${arrow.tone}">
        <rect x="${x - half}" y="${y - 11}" width="${half * 2}" height="22" rx="11"/>
        <text x="${x}" y="${y}">${arrow.label}</text>
      </g>`);
    }
    return out.join('');
  }
}

export function sideColorClass(side: Side): string {
  return side === 'cho' ? 'side-cho' : 'side-han';
}
