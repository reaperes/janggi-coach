import { squareKey } from './notation';
import { TOSS_DURATION, tossFrame } from './toss';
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

/** Text shown on each side's general in place of its usual character. */
export type GeneralLabels = Partial<Record<Side, string>>;

/** The second general starts its toss this long after the first, in milliseconds. */
const TOSS_STAGGER = 140;

function escapeText(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export class BoardRenderer {
  private flipped = false;
  private lastView: BoardView | null = null;
  private generalLabels: GeneralLabels = {};
  /** The toss in progress: the generals are drawn by the animation instead of as pieces. */
  private toss: { start: number; from: GeneralLabels; to: GeneralLabels; done: () => void } | null =
    null;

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

  /**
   * Relabels the generals, tossing both like coins so they land showing the new text.
   * Pass an empty object to turn them back. Resolves when they have landed.
   */
  relabelGenerals(next: GeneralLabels): Promise<void> {
    if (this.toss) return Promise.resolve();
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (still || !this.lastView) {
      this.generalLabels = next;
      if (this.lastView) this.render(this.lastView);
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      this.toss = { start: performance.now(), from: this.generalLabels, to: next, done: resolve };
      // Redraw without the two generals; the animation frames draw them from here on.
      this.render(this.lastView!);
      const step = (now: number) => {
        if (!this.toss) return;
        if (now - this.toss.start >= TOSS_DURATION + TOSS_STAGGER) {
          const { to, done } = this.toss;
          this.toss = null;
          this.generalLabels = to;
          if (this.lastView) this.render(this.lastView);
          done();
          return;
        }
        this.drawToss(now);
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }

  get generalsRelabelled(): boolean {
    return Object.keys(this.toss ? this.toss.to : this.generalLabels).length > 0;
  }

  /** Face of a general drawn around the origin. */
  private generalFace(side: Side, label: string | undefined): string {
    const r = RADIUS.k;
    const text = label ?? PIECE_HANJA[side].k;
    // A name is wider than the single character it replaces, so it is set smaller.
    const fontSize = Math.round(r * (label && label.length > 1 ? 0.66 : 1.12));
    return `<polygon class="bd-piece-body" points="${octagon(0, 0, r)}"/>
      <polygon class="bd-piece-rim" points="${octagon(0, 0, r - 4)}"/>
      <text x="0" y="0" font-size="${fontSize}">${escapeText(text)}</text>`;
  }

  /** Draws the current frame of the toss into its own layer on top of the board. */
  private drawToss(now: number): void {
    const toss = this.toss;
    const view = this.lastView;
    if (!toss || !view) return;
    let layer = this.svg.querySelector<SVGGElement>('#bd-fx');
    if (!layer) {
      layer = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      layer.id = 'bd-fx';
      layer.setAttribute('class', 'bd-fx');
      this.svg.append(layer);
    }
    const under: string[] = [];
    const pieces: string[] = [];
    const over: string[] = [];
    (['cho', 'han'] as const).forEach((side, i) => {
      const entry = [...view.pieces].find(([, p]) => p.side === side && p.kind === 'k');
      if (!entry) return;
      const [file, rank] = entry[0].split(',').map(Number);
      const { x, y } = this.pos({ file: file!, rank: rank! });
      const frame = tossFrame({
        side,
        x,
        y,
        radius: RADIUS.k,
        t: now - toss.start - i * TOSS_STAGGER,
        front: this.generalFace(side, toss.from[side]),
        back: this.generalFace(side, toss.to[side]),
        outline: octagon(0, 0, RADIUS.k),
        lean: i === 0 ? 1 : -1,
      });
      under.push(frame.under);
      pieces.push(frame.piece);
      over.push(frame.over);
    });
    layer.innerHTML = under.join('') + pieces.join('') + over.join('');
  }

  render(view: BoardView): void {
    this.flipped = view.flipped;
    this.lastView = view;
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
        <filter id="fx-soft" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="3.5"/>
        </filter>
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
    out.push(this.badges(view.arrows, view.pieces));

    this.svg.innerHTML = out.join('');
    // Keep a running toss on screen across redraws.
    if (this.toss) this.drawToss(performance.now());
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
    if (piece.kind === 'k') {
      // While the generals are in the air the animation draws them.
      if (this.toss) return '';
      return `<g class="bd-piece bd-${piece.side}" filter="url(#piece-shadow)" transform="translate(${x} ${y})">
      ${this.generalFace(piece.side, this.generalLabels[piece.side])}
    </g>`;
    }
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
      return `<circle class="${cls} bd-arrow-pass" data-label="${arrow.label}" cx="${a.x}" cy="${a.y}" r="36"${fade}/>`;
    }
    const ux = dx / len;
    const uy = dy / len;
    const sx = a.x + ux * 16;
    const sy = a.y + uy * 16;
    const ex = b.x - ux * 14;
    const ey = b.y - uy * 14;
    return `<line class="${cls}" data-label="${arrow.label}" x1="${sx}" y1="${sy}" x2="${ex}" y2="${ey}" marker-end="url(#arrow-head-${tone})"${fade}/>`;
  }

  /**
   * Number labels for the arrows.
   *
   * Each label sits beside its own arrow, just behind the arrowhead, so it is clear which
   * arrow it numbers even when several end on the same square. If that spot is taken it
   * tries the other side of the shaft, then further back along the shaft. Spots that would
   * cover a piece or lie on another arrow are avoided when a free one exists.
   */
  private badges(arrows: Arrow[], pieces: Map<string, Piece>): string {
    const shafts = arrows.map((arrow) => ({ a: this.pos(arrow.from), b: this.pos(arrow.to) }));
    const occupied = [...pieces].map(([key, piece]) => {
      const [file, rank] = key.split(',').map(Number);
      return { ...this.pos({ file: file!, rank: rank! }), r: RADIUS[piece.kind] };
    });
    /** Distance from a point to an arrow's shaft. */
    const toShaft = (x: number, y: number, s: (typeof shafts)[number]) => {
      const dx = s.b.x - s.a.x;
      const dy = s.b.y - s.a.y;
      const len2 = dx * dx + dy * dy;
      const t = len2 === 0 ? 0 : Math.min(1, Math.max(0, ((x - s.a.x) * dx + (y - s.a.y) * dy) / len2));
      return Math.hypot(x - (s.a.x + dx * t), y - (s.a.y + dy * t));
    };

    const placed: { x: number; y: number; half: number }[] = [];
    const out: string[] = [];
    arrows.forEach((arrow, index) => {
      const { a, b } = shafts[index]!;
      const half = Math.max(11, arrow.label.length * 7 + 4);
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      const spots: { x: number; y: number; cost: number }[] = [];
      if (len === 0) {
        // A pass has no shaft: go round its ring, starting at the upper right.
        for (let k = 0; k < 8; k += 1) {
          const angle = -Math.PI / 4 + (k * Math.PI) / 4;
          spots.push({ x: b.x + 40 * Math.cos(angle), y: b.y + 40 * Math.sin(angle), cost: k * 2 });
        }
      } else {
        const ux = (b.x - a.x) / len;
        const uy = (b.y - a.y) / len;
        // Far enough from the shaft that the label's box clears the line, whatever its angle.
        const aside = 6 + Math.abs(uy) * half + Math.abs(ux) * 11;
        for (let back = 30, step = 0; back <= Math.max(30, len - 18); back += 20, step += 1) {
          for (const side of [1, -1]) {
            spots.push({
              x: b.x - ux * back - uy * aside * side,
              y: b.y - uy * back + ux * aside * side,
              cost: step * 6 + (side === 1 ? 0 : 1),
            });
          }
        }
        // Last resort: the corners of the destination square.
        [
          [22, -22],
          [-22, -22],
          [22, 22],
          [-22, 22],
        ].forEach(([dx, dy], k) => spots.push({ x: b.x + dx!, y: b.y + dy!, cost: 80 + k }));
      }

      let best: { x: number; y: number; cost: number } | null = null;
      for (const spot of spots) {
        const { x, y } = spot;
        const inside = x - half >= 2 && x + half <= WIDTH - 2 && y - 11 >= 2 && y + 11 <= HEIGHT - 2;
        const free = placed.every(
          (p) => Math.abs(p.x - x) >= p.half + half + 1 || Math.abs(p.y - y) >= 23,
        );
        if (!inside || !free) continue;
        let cost = spot.cost;
        if (occupied.some((p) => Math.hypot(p.x - x, p.y - y) < p.r + 8)) cost += 14;
        // Sitting on another arrow is worse than merely being near one; both lose to
        // moving a step back along the label's own shaft.
        const nearest = Math.min(
          Infinity,
          ...shafts.filter((_, j) => j !== index).map((s) => toShaft(x, y, s)),
        );
        if (nearest < 13) cost += 20;
        else if (nearest < 26) cost += 8;
        if (!best || cost < best.cost) best = { x, y, cost };
      }
      const { x, y } = best ?? spots[0]!;
      placed.push({ x, y, half });
      out.push(`<g class="bd-arrow-badge bd-arrow-badge-${arrow.tone}">
        <rect x="${(x - half).toFixed(1)}" y="${(y - 11).toFixed(1)}" width="${half * 2}" height="22" rx="11"/>
        <text x="${x.toFixed(1)}" y="${y.toFixed(1)}">${arrow.label}</text>
      </g>`);
    });
    return out.join('');
  }
}

export function sideColorClass(side: Side): string {
  return side === 'cho' ? 'side-cho' : 'side-han';
}
