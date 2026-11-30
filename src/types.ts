export type Side = 'cho' | 'han';

/** Piece kind (lowercase FEN letter) */
export type PieceKind = 'k' | 'r' | 'c' | 'n' | 'b' | 'a' | 'p';

export interface Piece {
  side: Side;
  kind: PieceKind;
}

/** file: 0 (a) to 8 (i), rank: 1 to 10. Cho starts at the bottom (ranks 1-4), Han at the top (ranks 7-10). */
export interface Square {
  file: number;
  rank: number;
}

export interface Move {
  uci: string;
  from: Square;
  to: Square;
}

/** Opening setup: horse (m) / elephant (s) order, left to right from each side's own view */
export type Setup = 'mssm' | 'smms' | 'msms' | 'smsm';

export const SETUP_LABEL: Record<Setup, string> = {
  mssm: '마상상마',
  smms: '상마마상',
  msms: '마상마상',
  smsm: '상마상마',
};

export const PIECE_NAME: Record<Side, Record<PieceKind, string>> = {
  cho: { k: '초', r: '차', c: '포', n: '마', b: '상', a: '사', p: '졸' },
  han: { k: '한', r: '차', c: '포', n: '마', b: '상', a: '사', p: '병' },
};

export const PIECE_HANJA: Record<Side, Record<PieceKind, string>> = {
  cho: { k: '楚', r: '車', c: '包', n: '馬', b: '象', a: '士', p: '卒' },
  han: { k: '漢', r: '車', c: '包', n: '馬', b: '象', a: '士', p: '兵' },
};

export const SIDE_NAME: Record<Side, string> = { cho: '초', han: '한' };

/** Piece points (Han gets a 1.5 bonus for moving second) */
export const PIECE_POINT: Record<PieceKind, number> = { k: 0, r: 13, c: 7, n: 5, b: 3, a: 3, p: 2 };
export const HAN_BONUS = 1.5;
