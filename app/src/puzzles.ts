/**
 * Mate puzzles (bakbo janggi). Han moves first in every puzzle and has to checkmate Cho.
 *
 * Each entry holds the start position and the solution as the source prints it, in UCI
 * moves starting with Han. `mateIn` is the number of Han moves the engine needs against
 * the best defence; it can be larger than the printed line, which may stop once the
 * finish is obvious.
 */
export interface Puzzle {
  id: string;
  chapter: number;
  number: number;
  fen: string;
  mateIn: number;
  solution: string[];
}

export const PUZZLES: Puzzle[] = [
  {
    id: '1-1',
    chapter: 1,
    number: 1,
    fen: '4kc3/4a1RR1/6N2/9/9/9/9/r2A5/3KA4/9 b - - 0 1',
    mateIn: 3,
    solution: ['f10d10', 'd3e3', 'a3d3', 'd2d3', 'e9d9'],
  },
  {
    id: '1-2',
    chapter: 1,
    number: 2,
    fen: '4k4/5R3/4PP3/9/9/9/9/9/1cr2A3/c1n1AK3 b - - 0 1',
    mateIn: 3,
    solution: ['c2e2', 'f2e2', 'c1b3', 'e2d1', 'b3d2'],
  },
  {
    id: '1-3',
    chapter: 1,
    number: 3,
    fen: '3k5/R8/3PaP3/3N5/3bc1B2/4p4/4B4/4K1b1C/9/2n6 b - - 0 1',
    mateIn: 8,
    solution: [
      'e5e4', 'e3f3', 'e4e3', 'f3e3', 'e6e10', 'a9e9',
      'e8e9', 'f8e8', 'e9e8', 'g6e9', 'e8e9',
    ],
  },
];

/** True when `moves` follows the printed solution from its first move. */
export function onSolution(puzzle: Puzzle, moves: string[]): boolean {
  return moves.length <= puzzle.solution.length && moves.every((m, i) => m === puzzle.solution[i]);
}

const STORAGE_KEY = 'janggi-coach:puzzles';

export function loadSolved(): Set<string> {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]') as unknown;
    return new Set(Array.isArray(raw) ? raw.filter((v): v is string => typeof v === 'string') : []);
  } catch {
    return new Set();
  }
}

export function markSolved(id: string): void {
  try {
    const solved = loadSolved();
    solved.add(id);
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...solved]));
  } catch {
    // Carry on without saving when storage is unavailable.
  }
}
