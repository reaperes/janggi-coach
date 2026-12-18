import Module, { type Board, type FairyStockfish } from 'ffish-es6';
import ffishWasmUrl from 'ffish-es6/ffish.wasm?url';
import { describeMove, isPass, parseUci, squareKey } from './notation';
import {
  HAN_BONUS,
  PIECE_NAME,
  PIECE_POINT,
  type Move,
  type Piece,
  type PieceKind,
  type Setup,
  type Side,
  type Square,
} from './types';

/** Fairy-Stockfish's modern Janggi rule variant */
export const VARIANT = 'janggimodern';

let ffish: FairyStockfish | null = null;

export async function loadRules(): Promise<void> {
  if (ffish) return;
  ffish = await Module({ locateFile: () => ffishWasmUrl });
  // ffish registers its variants lazily; FEN validation only knows Janggi pieces after a
  // board of that variant has been created once.
  new ffish.Board(VARIANT).delete();
}

function backRank(setup: Setup): string {
  // Chariot [left horse/elephant pair] Guard (empty) Guard [right horse/elephant pair] Chariot
  const p = [...setup].map((c) => (c === 'm' ? 'N' : 'B'));
  return `R${p[0]}${p[1]}A1A${p[2]}${p[3]}R`;
}

export function startFen(cho: Setup, han: Setup): string {
  // FEN runs left (a) to right (i) from Cho's view, so Han, sitting opposite, is mirrored.
  const hanRow = [...backRank(han)].reverse().join('').toLowerCase();
  return `${hanRow}/4k4/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C5C1/4K4/${backRank(cho)} w - - 0 1`;
}

/** Reads the piece placement out of a FEN. */
export function fenPieces(fen: string): Map<string, Piece> {
  const map = new Map<string, Piece>();
  const rows = (fen.split(' ')[0] ?? '').split('/');
  rows.forEach((row, i) => {
    const rank = 10 - i;
    let file = 0;
    for (const ch of row) {
      if (ch >= '0' && ch <= '9') {
        file += Number(ch);
        continue;
      }
      const lower = ch.toLowerCase();
      if ('krcnbap'.includes(lower)) {
        map.set(squareKey({ file, rank }), {
          side: ch === lower ? 'han' : 'cho',
          kind: lower as PieceKind,
        });
      }
      file += 1;
    }
  });
  return map;
}

export function fenTurn(fen: string): Side {
  return fen.split(' ')[1] === 'b' ? 'han' : 'cho';
}

/** The most of each piece kind one side can have (there is no promotion in Janggi). */
const MAX_COUNT: Record<PieceKind, number> = { k: 1, r: 2, c: 2, n: 2, b: 2, a: 2, p: 5 };

/** Builds a FEN from a piece map (keys as in Game.pieces()) and the side to move. */
export function positionFen(pieces: Map<string, Piece>, turn: Side): string {
  const rows: string[] = [];
  for (let rank = 10; rank >= 1; rank -= 1) {
    let row = '';
    let empty = 0;
    for (let file = 0; file < 9; file += 1) {
      const piece = pieces.get(squareKey({ file, rank }));
      if (!piece) {
        empty += 1;
        continue;
      }
      if (empty > 0) row += String(empty);
      empty = 0;
      row += piece.side === 'cho' ? piece.kind.toUpperCase() : piece.kind;
    }
    if (empty > 0) row += String(empty);
    rows.push(row);
  }
  return `${rows.join('/')} ${turn === 'cho' ? 'w' : 'b'} - - 0 1`;
}

/**
 * Checks that a position can be played from. Returns a message for the user when it
 * cannot, or null when it is fine.
 */
export function validatePosition(pieces: Map<string, Piece>, turn: Side): string | null {
  if (!ffish) return '규칙 엔진이 아직 준비되지 않았습니다.';
  for (const side of ['cho', 'han'] as const) {
    const name = side === 'cho' ? '초' : '한';
    const kings = [...pieces].filter(([, p]) => p.side === side && p.kind === 'k');
    if (kings.length !== 1) return `${name} 궁이 ${kings.length}개입니다. 정확히 1개여야 합니다.`;
    const [file, rank] = kings[0]![0].split(',').map(Number);
    const inPalace =
      file! >= 3 && file! <= 5 && (side === 'cho' ? rank! <= 3 : rank! >= 8);
    if (!inPalace) return `${name} 궁이 궁성 밖에 있습니다.`;
    for (const kind of Object.keys(MAX_COUNT) as PieceKind[]) {
      const n = [...pieces.values()].filter((p) => p.side === side && p.kind === kind).length;
      if (n > MAX_COUNT[kind]) {
        return `${name} ${PIECE_NAME[side][kind]} 기물이 ${n}개입니다. 최대 ${MAX_COUNT[kind]}개까지 있을 수 있습니다.`;
      }
    }
  }
  const fen = positionFen(pieces, turn);
  if (ffish.validateFen(fen, VARIANT) !== 1) return '올바르지 않은 배치입니다.';
  // With the turn swapped, "in check" means the side that just moved left its own king
  // attacked, which no legal game can reach.
  const other: Side = turn === 'cho' ? 'han' : 'cho';
  const swapped = new ffish.Board(VARIANT, positionFen(pieces, other));
  const exposed = swapped.isCheck();
  swapped.delete();
  if (exposed) {
    return `${turn === 'cho' ? '초' : '한'} 차례인데 ${other === 'cho' ? '초' : '한'} 궁이 이미 잡히는 자리에 있습니다. 차례나 배치를 확인하세요.`;
  }
  return null;
}

export interface PlayedMove {
  move: Move;
  side: Side;
  text: string;
}

export type Outcome =
  | { over: false }
  | { over: true; winner: Side | null; reason: string };

/** The board of a FEN as rows from rank 10 down to rank 1, one letter or null per square. */
function fenGrid(fen: string): (string | null)[][] {
  return fen
    .split(' ')[0]!
    .split('/')
    .map((row) => {
      const cells: (string | null)[] = [];
      for (const ch of row) {
        if (/\d/.test(ch)) for (let i = 0; i < Number(ch); i += 1) cells.push(null);
        else cells.push(ch);
      }
      return cells;
    });
}

/**
 * True when `move` leaves the generals on one file with nothing between them (bikjang),
 * whether a general steps into the other's line or the last piece between them leaves.
 */
function facesGenerals(grid: (string | null)[][], move: Move): boolean {
  const at = (sq: Square) => [10 - sq.rank, sq.file] as const;
  const [fy, fx] = at(move.from);
  const [ty, tx] = at(move.to);
  const piece = (y: number, x: number): string | null => {
    if (y === ty && x === tx) return grid[fy]![fx] ?? null;
    if (y === fy && x === fx) return null;
    return grid[y]![x] ?? null;
  };
  let han: readonly [number, number] | null = null;
  let cho: readonly [number, number] | null = null;
  for (let y = 0; y < 10; y += 1) {
    for (let x = 0; x < 9; x += 1) {
      const p = piece(y, x);
      if (p === 'k') han = [y, x];
      else if (p === 'K') cho = [y, x];
    }
  }
  if (!han || !cho || han[1] !== cho[1]) return false;
  for (let y = Math.min(han[0], cho[0]) + 1; y < Math.max(han[0], cho[0]); y += 1) {
    if (piece(y, han[1])) return false;
  }
  return true;
}

export class Game {
  private board: Board;
  readonly initialFen: string;
  /** Set when the game started from a hand-made or imported position, not a setup. */
  readonly customFen: string | null;
  readonly choSetup: Setup;
  readonly hanSetup: Setup;
  readonly history: PlayedMove[] = [];
  private pieceCache: Map<string, Piece> | null = null;
  private legalCache: Move[] | null = null;

  /** When set, a move that leaves the two generals facing each other is not legal. */
  private readonly noBikjang: boolean;

  constructor(
    cho: Setup,
    han: Setup,
    moves: string[] = [],
    customFen: string | null = null,
    options: { noBikjang?: boolean } = {},
  ) {
    this.noBikjang = options.noBikjang === true;
    if (!ffish) throw new Error('규칙 엔진(ffish)이 아직 로드되지 않았습니다.');
    this.choSetup = cho;
    this.hanSetup = han;
    this.customFen = customFen;
    this.initialFen = customFen ?? startFen(cho, han);
    this.board = new ffish.Board(VARIANT, this.initialFen);
    for (const uci of moves) {
      if (!this.play(uci)) break;
    }
  }

  dispose(): void {
    this.board.delete();
  }

  private invalidate(): void {
    this.pieceCache = null;
    this.legalCache = null;
  }

  get turn(): Side {
    return this.board.turn() ? 'cho' : 'han';
  }

  get fen(): string {
    return this.board.fen();
  }

  get uciMoves(): string[] {
    return this.history.map((h) => h.move.uci);
  }

  pieces(): Map<string, Piece> {
    if (this.pieceCache) return this.pieceCache;
    this.pieceCache = fenPieces(this.fen);
    return this.pieceCache;
  }

  pieceAt = (sq: Square): Piece | undefined => this.pieces().get(squareKey(sq));

  legalMoves(): Move[] {
    if (this.legalCache) return this.legalCache;
    const raw = this.board.legalMoves().trim();
    let moves = raw ? raw.split(/\s+/).map(parseUci).filter((m): m is Move => m !== null) : [];
    if (this.noBikjang) {
      const grid = fenGrid(this.board.fen());
      moves = moves.filter((move) => !facesGenerals(grid, move));
    }
    this.legalCache = moves;
    return moves;
  }

  /** The pass move, or null when passing is not allowed. */
  passMove(): Move | null {
    return this.legalMoves().find(isPass) ?? null;
  }

  play(uci: string): boolean {
    const move = this.legalMoves().find((m) => m.uci === uci);
    if (!move) return false;
    const side = this.turn;
    const text = describeMove(move, this.pieceAt);
    this.board.push(uci);
    this.history.push({ move, side, text });
    this.invalidate();
    return true;
  }

  undo(): boolean {
    if (this.history.length === 0) return false;
    this.board.pop();
    this.history.pop();
    this.invalidate();
    return true;
  }

  /** Converts a line from the current position (engine PV) into readable notation. */
  describeLine(ucis: string[], limit = 6): string[] {
    const out: string[] = [];
    let pushed = 0;
    try {
      for (const uci of ucis.slice(0, limit)) {
        this.invalidate();
        const move = this.legalMoves().find((m) => m.uci === uci);
        if (!move) break;
        out.push(describeMove(move, this.pieceAt));
        this.board.push(uci);
        pushed += 1;
      }
    } finally {
      for (; pushed > 0; pushed -= 1) this.board.pop();
      this.invalidate();
    }
    return out;
  }

  /**
   * Follows a line from the current position and reports how many of its moves are
   * legal and whether the game is over where it ends (so there is nothing left to read).
   */
  lineStatus(ucis: string[]): { played: number; over: boolean } {
    let played = 0;
    try {
      for (const uci of ucis) {
        this.invalidate();
        if (!this.legalMoves().some((m) => m.uci === uci)) break;
        this.board.push(uci);
        played += 1;
      }
      this.invalidate();
      const over = this.legalMoves().length === 0 || this.board.isGameOver();
      return { played, over };
    } finally {
      for (let i = played; i > 0; i -= 1) this.board.pop();
      this.invalidate();
    }
  }

  inCheck(): boolean {
    return this.board.isCheck();
  }

  kingSquare(side: Side): Square | null {
    for (const [key, piece] of this.pieces()) {
      if (piece.kind === 'k' && piece.side === side) {
        const [file, rank] = key.split(',').map(Number);
        return { file: file!, rank: rank! };
      }
    }
    return null;
  }

  score(): Record<Side, number> {
    const s = { cho: 0, han: HAN_BONUS };
    for (const piece of this.pieces().values()) s[piece.side] += PIECE_POINT[piece.kind];
    return s;
  }

  outcome(): Outcome {
    const noMoves = this.legalMoves().length === 0;
    if (!noMoves && !this.board.isGameOver()) return { over: false };
    const result = this.board.result();
    const winner: Side | null = result === '1-0' ? 'cho' : result === '0-1' ? 'han' : null;
    let reason: string;
    if (noMoves && this.inCheck()) reason = '외통수';
    else if (this.board.isBikjang()) reason = '빅장';
    else if (noMoves) reason = '둘 수 있는 수 없음';
    else if (this.lastTwoArePasses()) reason = '양쪽 한수쉼 · 점수 판정';
    else reason = '규칙에 의한 종료 (반복 수 · 점수 판정)';
    return { over: true, winner, reason };
  }

  private lastTwoArePasses(): boolean {
    const n = this.history.length;
    return n >= 2 && isPass(this.history[n - 1]!.move) && isPass(this.history[n - 2]!.move);
  }
}
