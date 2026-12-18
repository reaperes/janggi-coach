/**
 * Mate puzzles (bakbo janggi). Han moves first in every puzzle and has to checkmate Cho.
 *
 * Each entry holds the start position of a puzzle from the source, numbered as printed
 * there. `mateIn` is the number of Han moves the engine needs against the best defence,
 * and `solution` is one such line in UCI moves starting with Han. The source's own line
 * can be shorter: it tends to stop once the finish is obvious.
 *
 * Problem 34 of chapter 1 is the exception: the engine does not see its mate, so its
 * entry carries the printed line, confirmed by a search of every move.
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
      'e5e4', 'e3f3', 'e4e3', 'f3e3', 'e6e10', 'a9e9', 'e8e9', 'd8e8',
      'e9e8', 'd7e9', 'e8e9', 'f8e8', 'e9e8', 'g6e9', 'e8e9',
    ],
  },
  {
    id: '1-4',
    chapter: 1,
    number: 4,
    fen: '4k4/3P5/4PP3/9/9/9/1b2R4/3p5/5K3/3r5 b - - 0 1',
    mateIn: 5,
    solution: [
      'd3e2', 'f2f3', 'e2e1', 'f3f2', 'd1d2', 'f2f3', 'd2d3', 'e4e3',
      'd3f1',
    ],
  },
  {
    id: '1-5',
    chapter: 1,
    number: 5,
    fen: '4k4/5R3/4PP3/9/9/9/3N3n1/3K2p2/3C1pRc1/5c3 b - - 0 1',
    mateIn: 3,
    solution: ['f2e2', 'd3e3', 'g3f3', 'd4f3', 'h4f5'],
  },
  {
    id: '1-6',
    chapter: 1,
    number: 6,
    fen: '5k3/3R5/4PP3/9/9/9/6n2/5A3/4A3n/4CK3 b - - 0 1',
    mateIn: 3,
    solution: ['i2g3', 'f1f2', 'g3h1', 'f2f1', 'g4h2'],
  },
  {
    id: '1-7',
    chapter: 1,
    number: 7,
    fen: '4k4/9/3PPP3/9/9/2n6/4P1P2/c4K3/2r1AAR2/9 b - - 0 1',
    mateIn: 3,
    solution: ['c5d3', 'e2e3', 'd3e1', 'e3e2', 'c2c3'],
  },
  {
    id: '1-8',
    chapter: 1,
    number: 8,
    fen: '5k3/9/3PPP3/2r2B3/9/9/5Nb2/1n1KCC3/4A4/2r1A4 b - - 0 1',
    mateIn: 5,
    solution: [
      'c1c3', 'e3c3', 'b3c1', 'd3d2', 'c7d7', 'f7d4', 'd7d4', 'e2d3',
      'd4d3',
    ],
  },
  {
    id: '1-9',
    chapter: 1,
    number: 9,
    fen: '3k5/5P3/4PP3/9/9/9/4C4/5K1p1/1c1r2R1n/2bc1N3 b - - 0 1',
    mateIn: 3,
    solution: ['d1i1', 'g2e2', 'd2d3', 'f1e3', 'i2g1'],
  },
  {
    id: '1-10',
    chapter: 1,
    number: 10,
    fen: '4k4/4a4/2N1PPR2/9/2b2c3/9/R8/4p4/5B3/1n1K5 b - - 0 1',
    mateIn: 3,
    solution: ['b1c3', 'd1d2', 'e3e2', 'd2d3', 'f6f1'],
  },
  {
    id: '1-11',
    chapter: 1,
    number: 11,
    fen: '3ck4/5R3/4PP3/9/9/9/3b2N1b/6r2/3NBK2n/3CC4 b - - 0 1',
    mateIn: 3,
    solution: ['g3e3', 'f2f1', 'i2g3', 'f1f2', 'd10d2'],
  },
  {
    id: '1-12',
    chapter: 1,
    number: 12,
    fen: '4k4/9/3PPP3/4r4/9/8B/9/2n2K3/1R2p3R/c4c3 b - - 0 1',
    mateIn: 3,
    solution: ['e2f2', 'f3f2', 'c3d1', 'f2f3', 'e7e3'],
  },
  {
    id: '1-13',
    chapter: 1,
    number: 13,
    fen: '5k3/9/4PP3/c2P5/2b6/5Nb2/3p5/4K3C/5p3/9 b - - 0 1',
    mateIn: 3,
    solution: ['d4e4', 'e3d3', 'e4e3', 'd3d2', 'f2e2'],
  },
  {
    id: '1-14',
    chapter: 1,
    number: 14,
    fen: '4k4/3R1P3/3PP4/9/2n6/8R/1Pn1p1b2/C2K1c2r/4B3C/9 b - - 0 1',
    mateIn: 3,
    solution: ['f3d1', 'i5i3', 'c4d2', 'i2d2', 'c6b4'],
  },
  {
    id: '1-15',
    chapter: 1,
    number: 15,
    fen: '4k4/9/3PPP3/9/8b/9/4P4/6N2/1cN2p3/1crAK4 b - - 0 1',
    mateIn: 3,
    solution: ['c1d1', 'e1d1', 'i6g3', 'd1e1', 'f2e2'],
  },
  {
    id: '1-16',
    chapter: 1,
    number: 16,
    fen: '4k4/5P3/3PP4/4P4/9/B5R2/2r6/n5N2/1c2A1p2/c4K3 b - - 0 1',
    mateIn: 4,
    solution: ['a3b1', 'e2d1', 'b1d2', 'd1d2', 'c4c1', 'd2d1', 'c1d1'],
  },
  {
    id: '1-17',
    chapter: 1,
    number: 17,
    fen: '5k3/3P1a3/3PRP3/5b3/9/6B2/1N2PP3/n1r6/1c2A1p2/c4K3 b - - 0 1',
    mateIn: 3,
    solution: ['a3b1', 'e2d1', 'c3f3', 'f1e1', 'f3d1'],
  },
  {
    id: '1-18',
    chapter: 1,
    number: 18,
    fen: '5k3/2RR5/5P3/9/9/2B1PP3/1p1n4b/3c1Nr2/9/c2KC4 b - - 0 1',
    mateIn: 3,
    solution: ['d3d5', 'd9d5', 'g3f3', 'd1d2', 'd4b3'],
  },
  {
    id: '1-19',
    chapter: 1,
    number: 19,
    fen: '4k4/4aRR2/2NPP4/7pc/8b/9/9/3rr2n1/3A4N/3KCA1nc b - - 0 1',
    mateIn: 4,
    solution: ['h3f2', 'f9f2', 'h1f2', 'f1f2', 'i6f4', 'f2f3', 'e3f3'],
  },
  {
    id: '1-20',
    chapter: 1,
    number: 20,
    fen: '4k4/5R3/3PPP3/9/3c5/3p5/R1p6/3A5/3K5/4r4 b - - 0 1',
    mateIn: 5,
    solution: [
      'd5e5', 'd3e2', 'c4d4', 'e2d3', 'd4d3', 'd2d3', 'e5d5', 'a4d4',
      'd5d4',
    ],
  },
  {
    id: '1-21',
    chapter: 1,
    number: 21,
    fen: '3k5/R8/3PPP3/3r5/9/9/9/1rn2C3/3NBK3/5N3 b - - 0 1',
    mateIn: 3,
    solution: ['c3d1', 'f3d1', 'd7f7', 'd1f3', 'b3f3'],
  },
  {
    id: '1-22',
    chapter: 1,
    number: 22,
    fen: '4k4/3R1C3/3PP4/9/4P4/6bpp/3Nn4/3p1K1c1/9/3cBN3 b - - 0 1',
    mateIn: 3,
    solution: ['e4g3', 'f3f2', 'd3e2', 'd4e2', 'g3e4'],
  },
  {
    id: '1-23',
    chapter: 1,
    number: 23,
    fen: '4kN3/4N4/3CcR3/3PPR3/9/5r3/9/1cp6/4B4/3CK4 b - - 0 1',
    mateIn: 3,
    solution: ['f5f2', 'f7f2', 'e8e3', 'e1f1', 'b3d3'],
  },
  {
    id: '1-24',
    chapter: 1,
    number: 24,
    fen: '4k4/3P1P3/4PP3/5c3/5p3/3cn4/3n5/4C4/5A3/4BK3 b - - 0 1',
    mateIn: 3,
    solution: ['f6g6', 'f2e2', 'd5d1', 'f1f2', 'd4f3'],
  },
  {
    id: '1-25',
    chapter: 1,
    number: 25,
    fen: '3k5/5P3/3PPP3/9/9/6B2/3b1p3/1n7/1r3C3/c2K2C2 b - - 0 1',
    mateIn: 4,
    solution: ['b2b1', 'g1c1', 'b1c1', 'd1e2', 'c1f1', 'e2e3', 'd4b1'],
  },
  {
    id: '1-26',
    chapter: 1,
    number: 26,
    fen: '5k3/9/4RP3/4C4/3PP4/9/9/3r5/3B5/2p1K4 b - - 0 1',
    mateIn: 3,
    solution: ['c1d1', 'e1d1', 'd3f1', 'e7e1', 'f1f3'],
  },
  {
    id: '1-27',
    chapter: 1,
    number: 27,
    fen: '3k5/5P3/3PP4/3r4B/9/9/4C4/5KR2/2cNB4/1cp2N3 b - - 0 1',
    mateIn: 4,
    solution: ['d7f7', 'i7f5', 'f7f5', 'f3e3', 'b1e1', 'e3d3', 'f5d5'],
  },
  {
    id: '1-28',
    chapter: 1,
    number: 28,
    fen: '4k4/3R5/3PPP3/9/9/9/9/8n/2r2A3/ccn1NK3 b - - 0 1',
    mateIn: 3,
    solution: ['b1d1', 'e1d3', 'd1i1', 'd3e1', 'i3h1'],
  },
  {
    id: '1-29',
    chapter: 1,
    number: 29,
    fen: '4k4/9/3PPP3/9/2b6/9/3B5/1n2KCp2/2r5R/9 b - - 0 1',
    mateIn: 3,
    solution: ['g3f3', 'e3f3', 'b3d4', 'f3e3', 'c2c3'],
  },
  {
    id: '1-30',
    chapter: 1,
    number: 30,
    fen: '5k3/9/3PPP3/9/7N1/9/3B1p3/5c3/c2nRK3/4C4 b - - 0 1',
    mateIn: 3,
    solution: ['f3f6', 'h6f5', 'f4f3', 'f2f1', 'f3e2'],
  },
  {
    id: '1-31',
    chapter: 1,
    number: 31,
    fen: '3kc4/4a3c/R8/9/9/1b7/8P/4A4/3B1C3/3NK2p1 b - - 0 1',
    mateIn: 3,
    solution: ['e9d8', 'e3d3', 'b5e3', 'd3e2', 'i9i1'],
  },
  {
    id: '1-32',
    chapter: 1,
    number: 32,
    fen: '3k5/5PR2/3PbP3/2C6/1RnP1r3/7b1/9/9/n2BN4/3KNr3 b - - 0 1',
    mateIn: 3,
    solution: ['f1e2', 'd1e2', 'f6f3', 'e2f3', 'c6d4'],
  },
  {
    id: '1-33',
    chapter: 1,
    number: 33,
    fen: '9/3c1k3/5a3/4R4/9/9/9/3p5/5p3/4K4 b - - 0 1',
    mateIn: 6,
    solution: [
      'd9h9', 'e1d1', 'h9e9', 'e7e1', 'f8e8', 'e1e8', 'e9e3', 'e8e3',
      'd3e3', 'd1d2', 'f2e2',
    ],
  },
  {
    id: '1-34',
    chapter: 1,
    number: 34,
    fen: '4kc3/9/9/9/9/9/9/9/3CC4/3A1Kb2 b - - 0 1',
    mateIn: 5,
    solution: [
      'g1i4', 'f1e1', 'i4f6', 'e1e1', 'f6c4', 'e1e1', 'f10c10', 'e1e1',
      'c10c1',
    ],
  },
  {
    id: '1-35',
    chapter: 1,
    number: 35,
    fen: '3k5/R4R3/3Bc4/4r3b/9/9/9/3n1K3/9/9 b - - 0 1',
    mateIn: 4,
    solution: ['e7e3', 'f3f2', 'e3e1', 'f2f3', 'd3e5', 'f3f2', 'e1e2'],
  },
  {
    id: '1-36',
    chapter: 1,
    number: 36,
    fen: '3k5/4c4/3PRR3/9/9/9/9/1nr1CC3/2r1A4/3KA4 b - - 0 1',
    mateIn: 3,
    solution: ['c2c1', 'd1d2', 'c3c2', 'd2d3', 'b3c5'],
  },
  {
    id: '1-37',
    chapter: 1,
    number: 37,
    fen: '5k3/7R1/4PP3/9/5bbN1/9/9/9/4B4/1p1K1n3 b - - 0 1',
    mateIn: 3,
    solution: ['b1c1', 'd1e1', 'f6c4', 'e1f1', 'g6i3'],
  },
  {
    id: '1-38',
    chapter: 1,
    number: 38,
    fen: '5k2c/2P1n4/2PbRP3/9/9/9/5N3/N1r1C4/3K5/c1n6 b - - 0 1',
    mateIn: 3,
    solution: ['i10d10', 'c9d9', 'c3c2', 'd2d3', 'c2e2'],
  },
  {
    id: '1-39',
    chapter: 1,
    number: 39,
    fen: '9/5k3/3R5/9/9/4P4/3PP4/1nr1CC3/3KA4/3A5 b - - 0 1',
    mateIn: 4,
    solution: ['c3c8', 'd2d3', 'b3c1', 'd3d2', 'c8c2', 'd2d3', 'c2a2'],
  },
  {
    id: '1-40',
    chapter: 1,
    number: 40,
    fen: '4k4/9/3PPP3/9/4c4/9/4n2b1/2n6/3BN4/4K4 b - - 0 1',
    mateIn: 3,
    solution: ['e6e3', 'e2g1', 'c3e2', 'e1d1', 'e4c3'],
  },
];

/** True when `moves` follows the stored solution from its first move. */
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
