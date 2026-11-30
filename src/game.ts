import Module, { type Board, type FairyStockfish } from 'ffish-es6';
import ffishWasmUrl from 'ffish-es6/ffish.wasm?url';
import { describeMove, isPass, parseUci, squareKey } from './notation';
import {
  HAN_BONUS,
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

export interface PlayedMove {
  move: Move;
  side: Side;
  text: string;
}

export type Outcome =
  | { over: false }
  | { over: true; winner: Side | null; reason: string };

export class Game {
  private board: Board;
  readonly initialFen: string;
  readonly choSetup: Setup;
  readonly hanSetup: Setup;
  readonly history: PlayedMove[] = [];
  private pieceCache: Map<string, Piece> | null = null;
  private legalCache: Move[] | null = null;

  constructor(cho: Setup, han: Setup, moves: string[] = []) {
    if (!ffish) throw new Error('규칙 엔진(ffish)이 아직 로드되지 않았습니다.');
    this.choSetup = cho;
    this.hanSetup = han;
    this.initialFen = startFen(cho, han);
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
    const map = new Map<string, Piece>();
    const rows = this.fen.split(' ')[0]!.split('/');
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
    this.pieceCache = map;
    return map;
  }

  pieceAt = (sq: Square): Piece | undefined => this.pieces().get(squareKey(sq));

  legalMoves(): Move[] {
    if (this.legalCache) return this.legalCache;
    const raw = this.board.legalMoves().trim();
    const moves = raw ? raw.split(/\s+/).map(parseUci).filter((m): m is Move => m !== null) : [];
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
