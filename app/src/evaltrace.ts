import { squareKey } from './notation';
import type { Side } from './types';

/**
 * The engine's static evaluation of one position, broken into parts, as printed by its
 * `eval` command.
 *
 * Three different things are in there:
 * - `material`: the classical evaluation's material balance.
 * - `terms`: the hand-written ("classical") evaluation split into mobility, king safety,
 *   threats and space for each side. This is not what the engine plays by when NNUE is
 *   on, so it is a second opinion about the position rather than the engine's reasoning.
 * - `pieceValues`: what each piece is worth to the NNUE network in this position, i.e.
 *   how much the evaluation would drop without it. This one does come from the network.
 *
 * All numbers are in the engine's pawn-like units.
 */
export interface EvalTrace {
  /** Material balance from Cho's side, when the engine printed it. */
  material: number | null;
  terms: Partial<Record<EvalTerm, Record<Side, number>>>;
  /** Keyed like Game.pieces(). Positive = good for Cho, as the engine prints it. */
  pieceValues: Map<string, number>;
}

export type EvalTerm = 'mobility' | 'kingSafety' | 'threats' | 'space';

const TERM_NAMES: Record<string, EvalTerm> = {
  Mobility: 'mobility',
  'King safety': 'kingSafety',
  Threats: 'threats',
  Space: 'space',
};

/** Returns null when the engine printed no breakdown (it does not evaluate checks). */
export function parseEvalTrace(lines: string[]): EvalTrace | null {
  const terms: EvalTrace['terms'] = {};
  const pieceValues = new Map<string, number>();
  let material: number | null = null;
  let inPieces = false;
  let rank = 10;
  let letters: string[] | null = null;

  for (const line of lines) {
    if (line.includes('NNUE derived piece values')) {
      inPieces = true;
      continue;
    }
    if (line.includes('NNUE network contributions') || line.startsWith('Final evaluation')) {
      inPieces = false;
    }
    if (!line.trimStart().startsWith('|')) continue;
    const cells = line.split('|').slice(1, -1);

    if (inPieces) {
      // The board is printed top rank first, as a row of piece letters over a row of values.
      if (cells.length !== 9) continue;
      if (!letters) {
        letters = cells.map((c) => c.trim());
        continue;
      }
      cells.forEach((cell, file) => {
        const value = Number(cell.trim());
        if (letters![file] && cell.trim() !== '' && !Number.isNaN(value)) {
          pieceValues.set(squareKey({ file, rank }), value);
        }
      });
      letters = null;
      rank -= 1;
      continue;
    }

    // "|   Mobility |  0.35  1.18 | -0.14  0.52 |  0.49  0.66 |": middlegame and endgame
    // values for White (Cho), Black (Han) and the difference.
    const pair = (cell: string) => {
      const [mg, eg] = cell.trim().split(/\s+/).map(Number);
      return mg === undefined || eg === undefined || Number.isNaN(mg) || Number.isNaN(eg)
        ? null
        : (mg + eg) / 2;
    };
    const name = cells[0]?.trim() ?? '';
    // Material has no per-side figures, only the balance in the last column.
    if (name === 'Material' && cells.length >= 4) {
      material = pair(cells[3]!);
      continue;
    }
    const term = TERM_NAMES[name];
    if (!term || cells.length < 3) continue;
    const cho = pair(cells[1]!);
    const han = pair(cells[2]!);
    if (cho !== null && han !== null) terms[term] = { cho, han };
  }
  return Object.keys(terms).length === 0 && pieceValues.size === 0
    ? null
    : { material, terms, pieceValues };
}
