import { PIECE_NAME, type Move, type Piece, type Square } from './types';

const MOVE_RE = /^([a-i])(\d{1,2})([a-i])(\d{1,2})$/;

export function parseSquare(file: string, rank: string): Square {
  return { file: file.charCodeAt(0) - 97, rank: Number(rank) };
}

export function parseUci(uci: string): Move | null {
  const m = MOVE_RE.exec(uci);
  if (!m) return null;
  return { uci, from: parseSquare(m[1]!, m[2]!), to: parseSquare(m[3]!, m[4]!) };
}

export function squareKey(sq: Square): string {
  return `${sq.file},${sq.rank}`;
}

export function sameSquare(a: Square, b: Square): boolean {
  return a.file === b.file && a.rank === b.rank;
}

export function isPass(move: Move): boolean {
  return sameSquare(move.from, move.to);
}

/**
 * Korean coordinates: row (1-9 from the top, 0 for the bottom row) + column (1-9 from the left).
 * e.g. b1, the starting square of Cho's left horse -> "02"
 */
export function koreanCoord(sq: Square): string {
  return `${(11 - sq.rank) % 10}${sq.file + 1}`;
}

/** Formats a move like "마 02→83"; captures get a "×포" suffix. */
export function describeMove(move: Move, pieceAt: (sq: Square) => Piece | undefined): string {
  if (isPass(move)) return '한수쉼';
  const mover = pieceAt(move.from);
  const target = pieceAt(move.to);
  const name = mover ? PIECE_NAME[mover.side][mover.kind] : '?';
  const capture = target ? ` ×${PIECE_NAME[target.side][target.kind]}` : '';
  return `${name} ${koreanCoord(move.from)}→${koreanCoord(move.to)}${capture}`;
}
