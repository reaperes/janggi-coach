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
 *
 * Problem 42 of chapter 2 is left out: as printed, Han starts in check from a soldier
 * beside its general and is mated after the only legal move.
 *
 * Chapter 3 is different in kind. Cho has no room to move there and the source's lines
 * show Han's moves only, so those puzzles have a `still` defence: Cho answers from the
 * stored line while the user follows it and otherwise passes whenever it is not in check.
 * `solution` is the source's line, read from its diagrams and compared with them move by
 * move, and `mateIn` its length.
 * Problem 31 is the exception: the printed last move would leave Han's general in
 * check, so it carries the shortest legal mate against a passing Cho instead.
 *
 * All puzzles are played with the bikjang rule the source assumes: a move that leaves the
 * two generals facing each other on a file is not allowed (see Game's `noBikjang`).
 */

/** Names of the chapters, as shown above the puzzle picker. */
export const CHAPTERS: Record<number, string> = {
  1: '초중급',
  2: '중고급',
  3: '부동수',
};

export interface Puzzle {
  id: string;
  chapter: number;
  number: number;
  fen: string;
  mateIn: number;
  solution: string[];
  /** How Cho defends: the engine's best move by default, or standing still (see above). */
  defence?: 'still';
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
  {
    id: '2-1',
    chapter: 2,
    number: 1,
    fen: '3ck1P2/5PN2/4aP3/4pc3/p8/n3C4/5b3/b3A4/2R1R2r1/3KBA2r b - - 0 1',
    mateIn: 5,
    solution: [
      'f7f1', 'd1d2', 'f4d7', 'e3d3', 'a5b3', 'c2c3', 'd7a5', 'd3e3',
      'a5d3',
    ],
  },
  {
    id: '2-2',
    chapter: 2,
    number: 2,
    fen: '3k5/6R2/3PPP1CB/4p3r/4cP3/2bb5/9/2Npnc1B1/1p2C4/R4K3 b - - 0 1',
    mateIn: 5,
    solution: [
      'd3e2', 'c3e2', 'f3d3', 'f1e1', 'i7i1', 'h8h1', 'i1h1', 'g9g1',
      'h1g1',
    ],
  },
  {
    id: '2-3',
    chapter: 2,
    number: 3,
    fen: '3k5/9/3PPP3/b8/9/9/1R1p3b1/1n2R4/3A5/3K1crc1 b - - 0 1',
    mateIn: 6,
    solution: [
      'f1a1', 'e3e1', 'b3c1', 'b4b1', 'g1g3', 'e1h1', 'g3f3', 'd1e1',
      'f3e2', 'd2e2', 'c1d3',
    ],
  },
  {
    id: '2-4',
    chapter: 2,
    number: 4,
    fen: '3k5/2P6/2PPP4/6B2/9/8b/5p3/C1nR1c2b/2BA1K2c/4A4 b - - 0 1',
    mateIn: 6,
    solution: [
      'i5g2', 'f2f1', 'f3f5', 'd3f3', 'g2i5', 'f1f2', 'c3e4', 'f2e2',
      'e4f2', 'e2f2', 'f4f3',
    ],
  },
  {
    id: '2-5',
    chapter: 2,
    number: 5,
    fen: '4k4/3P5/3PP3c/8b/9/2b3B2/3n5/3r2C2/1C1A5/3KRrB2 b - - 0 1',
    mateIn: 6,
    solution: [
      'd3d2', 'd1d2', 'd4b3', 'd2d1', 'f1f3', 'e1e2', 'i8i1', 'g1i4',
      'f3f1', 'e2e1', 'f1d3',
    ],
  },
  {
    id: '2-6',
    chapter: 2,
    number: 6,
    fen: '4k4/2r6/3PPP3/9/3b5/1p1n5/9/3A1A3/4R4/4KRr2 b - - 0 1',
    mateIn: 6,
    solution: [
      'd6g4', 'e2f2', 'c9c1', 'e1e2', 'g1f1', 'f2f1', 'c1c2', 'e2d1',
      'c2d2', 'd3d2', 'd5c3',
    ],
  },
  {
    id: '2-7',
    chapter: 2,
    number: 7,
    fen: '3k5/2P3R2/1B1PPb3/9/9/9/1b2C2p1/3r2N2/2cNB1p2/2pRK1p2 b - - 0 1',
    mateIn: 6,
    solution: [
      'c1d1', 'e1d1', 'c2c10', 'd1e1', 'g1f1', 'e1f1', 'g2f2', 'f1f2',
      'c10f10', 'g9f9', 'f8d5',
    ],
  },
  {
    id: '2-8',
    chapter: 2,
    number: 8,
    fen: '3k5/7c1/2RPP4/3N5/5P3/9/Rr4P1n/8r/4cK3/4Bbb2 b - - 0 1',
    mateIn: 6,
    solution: [
      'i3i2', 'f2f3', 'i4h2', 'f3e3', 'i2i3', 'e3e2', 'b4b2', 'c8c2',
      'b2c2', 'e2d1', 'i3d3',
    ],
  },
  {
    id: '2-9',
    chapter: 2,
    number: 9,
    fen: '3k5/5P3/4RP3/9/1r7/9/2pP5/9/1rNKCp3/1p2Cn3 b - - 0 1',
    mateIn: 7,
    solution: [
      'f2e2', 'd2e2', 'b2c2', 'e2d1', 'b1c1', 'e1c1', 'c2c1', 'd1e2',
      'b6b2', 'e2f3', 'c1d1', 'e8e2', 'd1e2',
    ],
  },
  {
    id: '2-10',
    chapter: 2,
    number: 10,
    fen: '4k4/5R1r1/4PP1R1/9/9/6n2/9/3AAC2B/3p1K3/3p1n2r b - - 0 1',
    mateIn: 6,
    solution: [
      'g5h3', 'h8h3', 'i1i2', 'f2f1', 'd1e1', 'f1e1', 'i2i1', 'h3h1',
      'h9h1', 'i3f1', 'h1f1',
    ],
  },
  {
    id: '2-11',
    chapter: 2,
    number: 11,
    fen: '4k4/8R/2cP1P3/2r4n1/9/8B/1b5B1/p3C1N2/5K3/r8 b - - 0 1',
    mateIn: 6,
    solution: [
      'a1a2', 'h4e2', 'c7f7', 'i5f7', 'a2e2', 'g3e2', 'c8f8', 'f7d4',
      'h7f6', 'd4f7', 'f6g4',
    ],
  },
  {
    id: '2-12',
    chapter: 2,
    number: 12,
    fen: '4P4/1P1k5/2P1P4/3P2B2/9/8b/5p3/C1nR1c2b/2BA1K2c/4A4 b - - 0 1',
    mateIn: 6,
    solution: [
      'i5g2', 'f2f1', 'f3f5', 'd3f3', 'g2i5', 'f1f2', 'c3e4', 'f2e2',
      'e4f2', 'e2f2', 'f4f3',
    ],
  },
  {
    id: '2-13',
    chapter: 2,
    number: 13,
    fen: '4k4/3P1c3/3PP3c/8b/9/2b3B2/3n5/3r2C2/1C1A2R2/3KArB2 b - - 0 1',
    mateIn: 5,
    solution: [
      'f1e1', 'd1e1', 'd3f1', 'e1f1', 'i8i1', 'f1f2', 'c5f3', 'e8f8',
      'f9f4',
    ],
  },
  {
    id: '2-14',
    chapter: 2,
    number: 14,
    fen: 'c3k4/9/3PPP3/p8/9/9/4N4/b2r3B1/1p2CKn2/1C7 b - - 0 1',
    mateIn: 6,
    solution: [
      'a3d5', 'f2f1', 'd3d1', 'b1e1', 'd1e1', 'h3e1', 'a10a1', 'e1b3',
      'b2b1', 'b3e1', 'a1d1',
    ],
  },
  {
    id: '2-15',
    chapter: 2,
    number: 15,
    fen: '5k3/1R4C2/3PPP3/3cC4/6b2/5p3/2pB2pP1/8n/c8/2n1BK1Np b - - 0 1',
    mateIn: 6,
    solution: [
      'g6d4', 'f1f2', 'c1d3', 'f2f3', 'g4f4', 'f3e3', 'f4e4', 'e3f3',
      'f5f4', 'f3e2', 'd3b2',
    ],
  },
  {
    id: '2-16',
    chapter: 2,
    number: 16,
    fen: '5k2c/3R5/4PP3/2B5P/2np1p3/7P1/8n/4CK1N1/5A1r1/7Bc b - - 0 1',
    mateIn: 5,
    solution: [
      'c6d4', 'c7e4', 'i1f1', 'f2f1', 'h2e2', 'f1e2', 'i4h2', 'f3f2',
      'i10i2',
    ],
  },
  {
    id: '2-17',
    chapter: 2,
    number: 17,
    fen: '3P1k3/3NCcP2/1B1P3Pc/3p2p1B/1R1b2b2/N4r3/8p/8R/3r3p1/2nnK2p1 b - - 0 1',
    mateIn: 5,
    solution: [
      'd2e2', 'e1e2', 'd1e3', 'e2d2', 'd6a4', 'b6b4', 'i8d8', 'b8d5',
      'f5d5',
    ],
  },
  {
    id: '2-18',
    chapter: 2,
    number: 18,
    fen: '3P1k3/3NC1R2/5P3/5b3/B2b5/2pB5/5r3/1c6N/3r4C/3nK4 b - - 0 1',
    mateIn: 5,
    solution: [
      'd2e2', 'e1e2', 'f7h4', 'g9g4', 'f4f1', 'e2d2', 'd6a4', 'g4a4',
      'f1e2',
    ],
  },
  {
    id: '2-19',
    chapter: 2,
    number: 19,
    fen: '4k4/2r6/3PPP3/9/9/1p1n5/6b2/3A1A3/5R3/4KRr2 b - - 0 1',
    mateIn: 5,
    solution: [
      'c9c1', 'e1e2', 'g1f1', 'f2f1', 'c1c2', 'e2d1', 'c2d2', 'd3d2',
      'd5c3',
    ],
  },
  {
    id: '2-20',
    chapter: 2,
    number: 20,
    fen: '3kC4/6R2/2P1PP3/3C2p2/3cb4/9/3N4P/1pp5n/1cr5r/1n1ABK1Np b - - 0 1',
    mateIn: 4,
    solution: ['c2f2', 'h1f2', 'b1d2', 'd1e2', 'd6d3', 'e2d2', 'i2f2'],
  },
  {
    id: '2-21',
    chapter: 2,
    number: 21,
    fen: '4k4/9/3PPP3/b8/3B3B1/5r3/5Pr2/3CA4/4NK1n1/4C4 b - - 0 1',
    mateIn: 6,
    solution: [
      'f5f4', 'e3f3', 'f4f3', 'd6f3', 'g4g2', 'f2f1', 'g2g1', 'f1f2',
      'g1f1', 'd3f1', 'h2g4',
    ],
  },
  {
    id: '2-22',
    chapter: 2,
    number: 22,
    fen: '5k3/3P2BC1/3PcP2B/9/6bP1/2N6/4p4/4Rp1r1/1C3r3/3AK1nNc b - - 0 1',
    mateIn: 6,
    solution: [
      'g1e2', 'h1f2', 'e8e3', 'e1f1', 'h3h1', 'h9h1', 'g6i3', 'f2h3',
      'e2g3', 'f1e1', 'f3e2',
    ],
  },
  {
    id: '2-23',
    chapter: 2,
    number: 23,
    fen: '5k3/3P2BN1/3PcP1C1/3b5/6bpc/9/2pRp1n2/1R2A3N/1C7/1B1A1Kn2 b - - 0 1',
    mateIn: 6,
    solution: [
      'g6i3', 'f1e1', 'g1f3', 'e1e2', 'e4e3', 'e2d2', 'i6d6', 'd4c4',
      'e3d3', 'd2d3', 'f3d4',
    ],
  },
  {
    id: '2-24',
    chapter: 2,
    number: 24,
    fen: '3ck4/5P3/3aP4/4Bc3/9/n3C4/5b3/b2A5/2R1R2r1/3KBA2r b - - 0 1',
    mateIn: 6,
    solution: [
      'f7f1', 'd1d2', 'd8e8', 'd3e3', 'f4d7', 'e3d3', 'a5b3', 'c2c3',
      'd7a5', 'd3e3', 'a5d3',
    ],
  },
  {
    id: '2-25',
    chapter: 2,
    number: 25,
    fen: '4k4/1R5R1/4c4/1B2r4/7pb/9/3N2PP1/3C5/1n1K3p1/6pNb b - - 0 1',
    mateIn: 6,
    solution: [
      'i1g4', 'h4g4', 'b2c4', 'd2d1', 'i6g3', 'd4f3', 'e7e1', 'd1e1',
      'c4e3', 'f3e5', 'e8e4',
    ],
  },
  {
    id: '2-26',
    chapter: 2,
    number: 26,
    fen: '5k3/6R2/4PP1C1/4p3r/4cP3/2bb5/9/2Npnc1B1/1p2C4/R4K3 b - - 0 1',
    mateIn: 5,
    solution: [
      'd3e2', 'c3e2', 'i7i1', 'h8h1', 'f3d3', 'f1f2', 'i1i2', 'g9g2',
      'i2g2',
    ],
  },
  {
    id: '2-27',
    chapter: 2,
    number: 27,
    fen: '3k5/9/3PPP3/3r5/4P4/9/1b2C1R2/5K1pb/1c1NB2p1/c1p2NR2 b - - 0 1',
    mateIn: 7,
    solution: [
      'h3g3', 'g1g3', 'a1d1', 'e2c5', 'b4e2', 'f3f2', 'd7f7', 'e6f6',
      'f7f6', 'g4f4', 'f6f4', 'g3f3', 'f4f3',
    ],
  },
  {
    id: '2-28',
    chapter: 2,
    number: 28,
    fen: '3k5/2P6/3PPP3/b8/9/6r2/1R1p3b1/1n2R4/3A5/3K3cc b - - 0 1',
    mateIn: 8,
    solution: [
      'g5g1', 'e3e1', 'h1f1', 'e1e5', 'f1a1', 'e5e1', 'g1g3', 'e1i1',
      'g3f3', 'd1e1', 'b3c1', 'b4b1', 'f3e2', 'd2e2', 'c1d3',
    ],
  },
  {
    id: '2-29',
    chapter: 2,
    number: 29,
    fen: '3k5/9/2PPP4/3r1Pbn1/9/9/1b2C4/r4C1pR/1c1NBK1p1/c1p2NR2 b - - 0 1',
    mateIn: 7,
    solution: [
      'h2g2', 'g1g2', 'a3f3', 'f2f3', 'h3g3', 'f1g3', 'a1d1', 'f3f2',
      'd7f7', 'g3f5', 'f7f5', 'i3f3', 'f5f3',
    ],
  },
  {
    id: '2-30',
    chapter: 2,
    number: 30,
    fen: '5k3/3P2BC1/4cP2B/6P2/6bPc/5p3/4p1n2/R1R1Ar2N/1C7/3AK1n2 b - - 0 1',
    mateIn: 6,
    solution: [
      'f3f1', 'e1f1', 'g6i3', 'f1e1', 'g1f3', 'e1e2', 'e4e3', 'e2d2',
      'e3d3', 'd2d3', 'g4e5',
    ],
  },
  {
    id: '2-31',
    chapter: 2,
    number: 31,
    fen: '3k1P3/1P2aP3/BRP1cR3/2P2b3/2p1bB3/2p4p1/6Nc1/r2pA4/6C2/1n1K1A3 b - - 0 1',
    mateIn: 4,
    solution: ['e6g3', 'f1e2', 'h4d4', 'g2d2', 'd3d2', 'd1e1', 'd2e2'],
  },
  {
    id: '2-32',
    chapter: 2,
    number: 32,
    fen: '4k4/5P3/3PP4/5c3/5p3/4nc3/3n5/4C4/4A1B2/4BK3 b - - 0 1',
    mateIn: 4,
    solution: ['f5d5', 'e2f2', 'f6g6', 'f2e2', 'd5d1', 'e2d1', 'g6f6'],
  },
  {
    id: '2-33',
    chapter: 2,
    number: 33,
    fen: '3c1k3/9/3PRP3/9/9/9/b8/3A5/4A4/cNnK5 b - - 0 1',
    mateIn: 4,
    solution: ['c1d3', 'b1d2', 'd3b2', 'd1e1', 'b2d1', 'e1d1', 'a4c1'],
  },
  {
    id: '2-34',
    chapter: 2,
    number: 34,
    fen: '4k4/3P1P3/9/9/9/9/4P4/c1r1AK3/1n3AR2/5p3 b - - 0 1',
    mateIn: 8,
    solution: [
      'c3c1', 'e3e2', 'b2d3', 'e2e3', 'd3c5', 'e3e2', 'c1c3', 'e2e3',
      'c3c2', 'e3e2', 'c5d3', 'e2e3', 'd3e1', 'e3e2', 'c2c3',
    ],
  },
  {
    id: '2-35',
    chapter: 2,
    number: 35,
    fen: '4k4/3P1P3/9/9/9/9/4P4/c4K3/1n2AAR2/2r6 b - - 0 1',
    mateIn: 5,
    solution: [
      'c1c3', 'e2e3', 'a3d3', 'f3e2', 'c3c2', 'e2e1', 'c2c1', 'e1e2',
      'c1d1',
    ],
  },
  {
    id: '2-36',
    chapter: 2,
    number: 36,
    fen: '4k4/2r6/4PR3/9/9/9/9/3A1p3/5c3/3K1R3 b - - 0 1',
    mateIn: 4,
    solution: ['c9c1', 'd1d2', 'c1c2', 'd2d1', 'f3e2', 'd3e2', 'c2c1'],
  },
  {
    id: '2-37',
    chapter: 2,
    number: 37,
    fen: '3kC4/9/3PPP3/9/4npp2/3P5/5N2R/2r1B1p2/4K3c/2b2N1bc b - - 0 1',
    mateIn: 4,
    solution: ['g3g2', 'i4i2', 'c3e3', 'f1e3', 'e6f4', 'e2d2', 'c1a4'],
  },
  {
    id: '2-38',
    chapter: 2,
    number: 38,
    fen: '5k3/3P2R2/4PP3/9/9/3b5/3n5/3A5/c4K1N1/1r7 b - - 0 1',
    mateIn: 4,
    solution: ['d4b3', 'f2e2', 'b3d2', 'e2e3', 'b1e1', 'd3e2', 'e1e2'],
  },
  {
    id: '2-39',
    chapter: 2,
    number: 39,
    fen: '5k3/3R5/3PPP3/9/9/9/7n1/3K2p2/3CNpRc1/3cB4 b - - 0 1',
    mateIn: 4,
    solution: ['d1f1', 'e2d4', 'f2e2', 'd3e3', 'g3f3', 'd4f3', 'h4f5'],
  },
  {
    id: '2-40',
    chapter: 2,
    number: 40,
    fen: '4k4/3P1P3/3RB4/3N5/9/2p6/bN3b3/cB7/4K4/2p2cn2 b - - 0 1',
    mateIn: 6,
    solution: [
      'f1f8', 'e2d2', 'f8d8', 'd7e5', 'f4d7', 'e5d3', 'd7a5', 'd3e5',
      'a5d3', 'e5d7', 'd8d4',
    ],
  },
  {
    id: '2-41',
    chapter: 2,
    number: 41,
    fen: '5k3/3P5/4PP1RB/9/4c4/5n3/8b/3pp4/1R6C/3c1K3 b - - 0 1',
    mateIn: 5,
    solution: [
      'f5g3', 'f1f2', 'e3f3', 'f2f3', 'd3e2', 'f3e3', 'g3e4', 'e3d3',
      'e2d2',
    ],
  },
  {
    id: '2-43',
    chapter: 2,
    number: 43,
    fen: '4k1C2/R7C/3PP3P/9/9/5nP2/7P1/7r1/5R2N/5K1Nr b - - 0 1',
    mateIn: 6,
    solution: [
      'h3h1', 'g10g1', 'h1g1', 'i2g1', 'f5g3', 'f2g2', 'i1g1', 'f1f2',
      'g1g2', 'f2f1', 'g2e2',
    ],
  },
  {
    id: '2-44',
    chapter: 2,
    number: 44,
    fen: '5k3/3R2P2/5P1R1/4c4/9/1r7/1Pp3n2/2bnp4/3pAC1r1/4K4 b - - 0 1',
    mateIn: 5,
    solution: [
      'e3f3', 'e2f3', 'b5e5', 'e1f1', 'd2e2', 'f3e2', 'h2f2', 'e2f2',
      'e5e1',
    ],
  },
  {
    id: '2-45',
    chapter: 2,
    number: 45,
    fen: '4k1P2/3Pca3/B4a3/3R5/3p5/5C3/cP7/3A1A3/3r1b3/3RKN1r1 b - - 0 1',
    mateIn: 5,
    solution: [
      'd2d1', 'e1d1', 'h1f1', 'd1d2', 'a4d4', 'd3e2', 'd4d7', 'e2d3',
      'f1d3',
    ],
  },
  {
    id: '2-46',
    chapter: 2,
    number: 46,
    fen: '2C2k3/3P5/4PP3/4C4/2p6/3pNR3/4n4/r3B4/4K4/1b1n2c1r b - - 0 1',
    mateIn: 4,
    solution: ['i1i2', 'f5f2', 'i2f2', 'e2d1', 'f2f1', 'd1d2', 'f1d3'],
  },
  {
    id: '2-47',
    chapter: 2,
    number: 47,
    fen: '4k4/3R1P3/4b4/9/5R3/3B5/r4cp1r/4A1pC1/4AK2c/9 b - - 0 1',
    mateIn: 6,
    solution: [
      'g3f3', 'f2f3', 'g4g3', 'f3f2', 'g3f3', 'f2f3', 'f4f7', 'f6f7',
      'a4f4', 'f7f4', 'i4f4',
    ],
  },
  {
    id: '2-48',
    chapter: 2,
    number: 48,
    fen: '4k4/3P5/4PP3/9/9/2r4n1/9/1rp1A4/1C2KNp2/9 b - - 0 1',
    mateIn: 6,
    solution: [
      'c3d3', 'e3d3', 'b3d3', 'e2d3', 'h5f4', 'f2e4', 'c5c3', 'd3d2',
      'c3c2', 'd2d3', 'c2e2',
    ],
  },
  {
    id: '2-49',
    chapter: 2,
    number: 49,
    fen: '4k4/5R3/3PPb3/9/9/3B5/7r1/9/4NK2C/5c2r b - - 0 1',
    mateIn: 5,
    solution: [
      'f8d5', 'f2f3', 'd5f2', 'f3f2', 'i1i2', 'f2f1', 'h4h1', 'e2g1',
      'h1g1',
    ],
  },
  {
    id: '2-50',
    chapter: 2,
    number: 50,
    fen: '4k4/5P3/3PP4/9/9/6pr1/9/6p2/4RK2C/4N1nr1 b - - 0 1',
    mateIn: 7,
    solution: [
      'h5h2', 'i2g2', 'g3g2', 'f2f1', 'g2f2', 'e2f2', 'h2f2', 'f1f2',
      'h1h2', 'e1g2', 'h2g2', 'f2f1', 'g2e2',
    ],
  },
  {
    id: '3-1',
    chapter: 3,
    number: 1,
    fen: '4kb3/9/9/9/9/9/9/4C4/3KNC3/3ANc3 b - - 0 1',
    mateIn: 5,
    solution: [
      'f10d7', 'd2d2', 'd7a9', 'd2d2', 'a9c6', 'd2d2', 'c6e3', 'd2d2',
      'e3b5',
    ],
    defence: 'still',
  },
  {
    id: '3-2',
    chapter: 3,
    number: 2,
    fen: '4ck3/9/9/9/9/2C3C2/9/6c2/1n1KB4/9 b - - 0 1',
    mateIn: 7,
    solution: [
      'e10g10', 'd2d2', 'f10e10', 'd2d2', 'g10d10', 'd2d2', 'd10f10', 'd2d2',
      'e10e9', 'd2d2', 'e9f9', 'd2d2', 'f10f2',
    ],
    defence: 'still',
  },
  {
    id: '3-3',
    chapter: 3,
    number: 3,
    fen: '9/3ck4/3ac4/9/9/9/9/7b1/2CRC4/3K5 b - - 0 1',
    mateIn: 5,
    solution: [
      'e8e10', 'd1d1', 'e9f10', 'd1d1', 'e10h10', 'd1d1', 'd9d2', 'd1d2',
      'h10d10',
    ],
    defence: 'still',
  },
  {
    id: '3-4',
    chapter: 3,
    number: 4,
    fen: '9/4c4/4k4/9/9/9/9/4C1C1b/3pB4/4K4 b - - 0 1',
    mateIn: 7,
    solution: [
      'e8f8', 'e1e1', 'f8f9', 'e1e1', 'e9g9', 'e1e1', 'g9d9', 'e1e1',
      'd9d1', 'e1e1', 'd1f3', 'e1e1', 'd2d1',
    ],
    defence: 'still',
  },
  {
    id: '3-5',
    chapter: 3,
    number: 5,
    fen: '9/4k4/9/9/9/9/9/2cp5/9/2CKC4 b - - 0 1',
    mateIn: 5,
    solution: [
      'c3e3', 'd1d1', 'e3e10', 'd1d1', 'e9f10', 'd1d1', 'e10g10', 'd1d1',
      'g10d10',
    ],
    defence: 'still',
  },
  {
    id: '3-6',
    chapter: 3,
    number: 6,
    fen: '5a3/3kc4/4c4/9/9/9/9/5C3/3p1A3/4KA3 b - - 0 1',
    mateIn: 7,
    solution: [
      'e9c9', 'e1e1', 'c9h9', 'e1e1', 'd9d8', 'e1e1', 'f10e9', 'e1e1',
      'h9d9', 'e1e1', 'd2e2', 'e1e2', 'e8e10',
    ],
    defence: 'still',
  },
  {
    id: '3-7',
    chapter: 3,
    number: 7,
    fen: '5k3/3a5/9/9/9/5b3/6b2/2C1C4/1cB6/1BNK5 b - - 0 1',
    mateIn: 5,
    solution: [
      'f5h8', 'd1d1', 'h8e6', 'd1d1', 'e6b4', 'd1d1', 'b4d7', 'd1d1',
      'd7f4',
    ],
    defence: 'still',
  },
  {
    id: '3-8',
    chapter: 3,
    number: 8,
    fen: '9/4ck3/9/9/9/9/4C4/3KANc2/4C4/1n7 b - - 0 1',
    mateIn: 8,
    solution: [
      'e9g9', 'd3d3', 'g9d9', 'd3d3', 'd9d1', 'd3d3', 'd1a1', 'd3d3',
      'a1f1', 'd3d3', 'f1f4', 'd3d3', 'f4f10', 'd3d3', 'f10f3',
    ],
    defence: 'still',
  },
  {
    id: '3-9',
    chapter: 3,
    number: 9,
    fen: '4bk3/9/9/9/9/9/5C3/2c6/1cB6/1BNKC4 b - - 0 1',
    mateIn: 9,
    solution: [
      'e10g7', 'd1d1', 'g7d5', 'd1d1', 'd5a3', 'd1d1', 'a3c6', 'd1d1',
      'c6a9', 'd1d1', 'a9d7', 'd1d1', 'd7g9', 'd1d1', 'g9i6', 'd1d1',
      'i6g3',
    ],
    defence: 'still',
  },
  {
    id: '3-10',
    chapter: 3,
    number: 10,
    fen: '4k4/4c4/9/9/9/9/4C4/2p1KA3/4CBc2/9 b - - 0 1',
    mateIn: 7,
    solution: [
      'e10f10', 'e3e3', 'f10f9', 'e3e3', 'e9g9', 'e3e3', 'g9d9', 'e3e3',
      'f9e9', 'e3e3', 'e9d8', 'e3e3', 'c3d3',
    ],
    defence: 'still',
  },
  {
    id: '3-11',
    chapter: 3,
    number: 11,
    fen: '4c4/4k4/9/9/9/9/4c4/4A4/3CRC3/3AK1p2 b - - 0 1',
    mateIn: 7,
    solution: [
      'e9f10', 'e1e1', 'e10g10', 'e1e1', 'g10d10', 'e1e1', 'f10e9', 'e1e1',
      'e9d9', 'e1e1', 'd10d3', 'e1e1', 'g1f1',
    ],
    defence: 'still',
  },
  {
    id: '3-12',
    chapter: 3,
    number: 12,
    fen: '4c2b1/4k4/9/9/9/9/3C5/3K5/3Cc4/9 b - - 0 1',
    mateIn: 7,
    solution: [
      'e9e8', 'd3d3', 'e2e9', 'd3d3', 'e10i10', 'd3d3', 'h10f7', 'd3d3',
      'f7i5', 'd3d3', 'i10i3', 'd3d3', 'i5f3',
    ],
    defence: 'still',
  },
  {
    id: '3-13',
    chapter: 3,
    number: 13,
    fen: '4k4/4c4/9/9/4b4/9/9/3C5/3K5/3C5 b - - 0 1',
    mateIn: 10,
    solution: [
      'e6h4', 'd2d2', 'e10f10', 'd2d2', 'f10f9', 'd2d2', 'f9f8', 'd2d2',
      'f8e8', 'd2d2', 'h4f7', 'd2d2', 'f7i9', 'd2d2', 'i9g6', 'd2d2',
      'g6i3', 'd2d2', 'i3f5',
    ],
    defence: 'still',
  },
  {
    id: '3-14',
    chapter: 3,
    number: 14,
    fen: '4c4/4k4/9/9/9/9/5p3/3C5/3K5/2cNC4 b - - 0 1',
    mateIn: 10,
    solution: [
      'f4g4', 'd2d2', 'g4h4', 'd2d2', 'h4i4', 'd2d2', 'i4i3', 'd2d2',
      'i3i2', 'd2d2', 'i2h2', 'd2d2', 'h2g2', 'd2d2', 'g2f2', 'd2d2',
      'e10e2', 'd2d2', 'e2g2',
    ],
    defence: 'still',
  },
  {
    id: '3-15',
    chapter: 3,
    number: 15,
    fen: '3ck4/4c4/9/9/9/9/1b7/2C2C3/5A3/1B2KA3 b - - 0 1',
    mateIn: 10,
    solution: [
      'd10f10', 'e1e1', 'f10b10', 'e1e1', 'e10d10', 'e1e1', 'b10b2', 'e1e1',
      'b2i2', 'e1e1', 'd10d9', 'e1e1', 'i2d2', 'e1e1', 'd2d10', 'e1e1',
      'd10d1', 'e1e1', 'd1a1',
    ],
    defence: 'still',
  },
  {
    id: '3-16',
    chapter: 3,
    number: 16,
    fen: '5k3/4c4/9/9/9/5b3/9/3C5/4C4/3KRAc2 b - - 0 1',
    mateIn: 13,
    solution: [
      'f5i3', 'd1d2', 'i3f5', 'd2d1', 'f5i7', 'd1d1', 'i7g4', 'd1d1',
      'f10f9', 'd1d1', 'f9f8', 'd1d1', 'f8e8', 'd1d1', 'e9e4', 'd1d1',
      'e8f8', 'd1d1', 'e4h4', 'd1d1', 'h4f4', 'd1d1', 'f4f10', 'd1d1',
      'f10f1',
    ],
    defence: 'still',
  },
  {
    id: '3-17',
    chapter: 3,
    number: 17,
    fen: '3c5/3k5/9/9/4c4/9/7b1/9/3C5/2CNK4 b - - 0 1',
    mateIn: 10,
    solution: [
      'd10d4', 'e1e1', 'd9e9', 'e1e1', 'd4i4', 'e1e1', 'i4e4', 'e1e1',
      'e6e10', 'e1e1', 'e9f9', 'e1e1', 'e4i4', 'e1e1', 'i4f4', 'e1e1',
      'f4f10', 'e1e1', 'h4e6',
    ],
    defence: 'still',
  },
  {
    id: '3-18',
    chapter: 3,
    number: 18,
    fen: '9/3k5/3c5/9/9/6b2/9/2b6/1CBC5/3NK4 b - - 0 1',
    mateIn: 7,
    solution: [
      'd8d10', 'e1e1', 'd10d5', 'e1e1', 'd5h5', 'e1e1', 'h5c5', 'e1e1',
      'c5c2', 'e1e1', 'c2c6', 'e1e1', 'c6c1',
    ],
    defence: 'still',
  },
  {
    id: '3-19',
    chapter: 3,
    number: 19,
    fen: '9/4k4/9/9/9/9/9/4c4/3CNC3/3Kc4 b - - 0 1',
    mateIn: 10,
    solution: [
      'e1c1', 'd1d1', 'c1f1', 'd1d1', 'f1d3', 'd1d1', 'e9d9', 'd1d1',
      'd3d10', 'd1d1', 'd10d8', 'd1d1', 'd9e9', 'd1d1', 'd8f10', 'd1d1',
      'e9f9', 'd1d1', 'f10f3',
    ],
    defence: 'still',
  },
  {
    id: '3-20',
    chapter: 3,
    number: 20,
    fen: '3c3b1/4k4/9/9/9/9/9/3Ac4/3RNC3/3K5 b - - 0 1',
    mateIn: 8,
    solution: [
      'h10e8', 'd1d1', 'e8b6', 'd1d1', 'b6e4', 'd1d1', 'e4g7', 'd1d1',
      'g7e10', 'd1d1', 'e10h8', 'd1d1', 'h8e6', 'd1d1', 'e6b4',
    ],
    defence: 'still',
  },
  {
    id: '3-21',
    chapter: 3,
    number: 21,
    fen: '5c3/5k3/9/9/9/b8/9/4K2c1/3CNC3/9 b - - 0 1',
    mateIn: 7,
    solution: [
      'h3d3', 'e3e3', 'd3f1', 'e3e3', 'a5c8', 'e3e3', 'c8e5', 'e3e3',
      'e5h7', 'e3e3', 'h7e9', 'e3e3', 'e9g6',
    ],
    defence: 'still',
  },
  {
    id: '3-22',
    chapter: 3,
    number: 22,
    fen: '4k4/4c4/4ac3/9/9/9/9/9/1C1C5/1N1K5 b - - 0 1',
    mateIn: 6,
    solution: [
      'e10f10', 'd1d1', 'f10f9', 'd1d1', 'f8f10', 'd1d1', 'f10f1', 'd1d1',
      'f1c1', 'd1d1', 'c1a1',
    ],
    defence: 'still',
  },
  {
    id: '3-23',
    chapter: 3,
    number: 23,
    fen: '3k5/9/3c5/9/9/9/7b1/b8/1C1C5/1N2K4 b - - 0 1',
    mateIn: 6,
    solution: [
      'a3c6', 'e1d1', 'c6f8', 'd1e1', 'd8h8', 'e1d1', 'h8h1', 'd1e1',
      'h1c1', 'e1d1', 'c1a1',
    ],
    defence: 'still',
  },
  {
    id: '3-24',
    chapter: 3,
    number: 24,
    fen: '4ca3/4kc3/9/9/9/9/3C5/9/3C5/1B1K5 b - - 0 1',
    mateIn: 7,
    solution: [
      'f9d9', 'd1d1', 'f10f9', 'd1d1', 'f9f8', 'd1d1', 'd9f9', 'd1d1',
      'f9f1', 'd1d1', 'f1c1', 'd1d1', 'c1a1',
    ],
    defence: 'still',
  },
  {
    id: '3-25',
    chapter: 3,
    number: 25,
    fen: '9/3kc4/3c5/9/9/9/5n3/9/3K5/2CBC4 b - - 0 1',
    mateIn: 7,
    solution: [
      'd9d10', 'd2d2', 'd10e10', 'd2d2', 'e10f10', 'd2d2', 'f10f9', 'd2d2',
      'f9f8', 'd2d2', 'f8e8', 'd2d2', 'f4d5',
    ],
    defence: 'still',
  },
  {
    id: '3-26',
    chapter: 3,
    number: 26,
    fen: '3ak4/4c4/9/9/9/9/9/9/3CC4/3KRAc2 b - - 0 1',
    mateIn: 11,
    solution: [
      'e10f10', 'd1d1', 'f10f9', 'd1d1', 'f9f8', 'd1d1', 'f8e8', 'd1d1',
      'e9e6', 'd1d1', 'e8e9', 'd1d1', 'e6e10', 'd1d1', 'e9f8', 'd1d1',
      'e10c10', 'd1d1', 'c10f10', 'd1d1', 'f10f1',
    ],
    defence: 'still',
  },
  {
    id: '3-27',
    chapter: 3,
    number: 27,
    fen: '9/4k4/3cc4/9/9/9/6b2/9/2C1C4/2BK5 b - - 0 1',
    mateIn: 8,
    solution: [
      'd8f10', 'd1d1', 'g4e7', 'd1d2', 'e7b5', 'd2d3', 'e9e10', 'd3d3',
      'f10d10', 'd3d3', 'e10e9', 'd3d3', 'e8e10', 'd3d3', 'b5d8',
    ],
    defence: 'still',
  },
  {
    id: '3-28',
    chapter: 3,
    number: 28,
    fen: '9/3ckc3/9/9/9/9/5n3/3A5/3R5/2CKC4 b - - 0 1',
    mateIn: 5,
    solution: [
      'e9f10', 'd1d1', 'f9f2', 'd1d1', 'f2b2', 'd1d1', 'f4g2', 'd1d1',
      'g2e3',
    ],
    defence: 'still',
  },
  {
    id: '3-29',
    chapter: 3,
    number: 29,
    fen: '5k3/5c3/9/9/9/9/2n6/3K5/2C1C4/2Bc5 b - - 0 1',
    mateIn: 8,
    solution: [
      'c4b6', 'd3e3', 'b6d5', 'e3d3', 'd1d4', 'd3e3', 'd4d6', 'e3f3',
      'd6d3', 'f3f3', 'd3i3', 'f3f3', 'd5f4', 'f3e3', 'f4h3',
    ],
    defence: 'still',
  },
  {
    id: '3-30',
    chapter: 3,
    number: 30,
    fen: '4k4/4c4/9/9/9/7b1/9/5K3/1C2C4/1b7 b - - 0 1',
    mateIn: 5,
    solution: [
      'e10d10', 'f3f3', 'd10d9', 'f3f3', 'e9c9', 'f3f3', 'h5f8', 'f3f2',
      'c9f9',
    ],
    defence: 'still',
  },
  {
    id: '3-31',
    chapter: 3,
    number: 31,
    fen: '9/5k3/5c3/9/9/9/9/3K1p3/3A5/2CACc3 b - - 0 1',
    mateIn: 5,
    solution: [
      'f8f2', 'd3d3', 'f2a2', 'd3d3', 'a2e2', 'd3d3', 'f9e9', 'd3d3',
      'f3e3',
    ],
    defence: 'still',
  },
  {
    id: '3-32',
    chapter: 3,
    number: 32,
    fen: '9/3c1k3/9/9/9/9/9/3K5/2CNC4/5n3 b - - 0 1',
    mateIn: 7,
    solution: [
      'd9h9', 'd3d3', 'h9e9', 'd3d3', 'f9f8', 'd3d3', 'f8e8', 'd3d3',
      'f1g3', 'd3d3', 'g3h5', 'd3d3', 'h5f4',
    ],
    defence: 'still',
  },
  {
    id: '3-33',
    chapter: 3,
    number: 33,
    fen: '4k4/9/9/9/9/9/9/3K1p3/2CBCc3/9 b - - 0 1',
    mateIn: 8,
    solution: [
      'f2f10', 'd3d3', 'f10d10', 'd3d3', 'd10h10', 'd3d3', 'e10f10', 'd3d3',
      'h10e10', 'd3d3', 'f10e9', 'd3d3', 'e10e3', 'd3d3', 'e3g3',
    ],
    defence: 'still',
  },
  {
    id: '3-34',
    chapter: 3,
    number: 34,
    fen: '9/9/3c1k3/9/9/1b7/9/9/2C1C4/3KBp3 b - - 0 1',
    mateIn: 5,
    solution: [
      'd8h8', 'd1d1', 'h8b8', 'd1d1', 'b8b1', 'd1d1', 'b1e1', 'd1d1',
      'e1i1',
    ],
    defence: 'still',
  },
  {
    id: '3-35',
    chapter: 3,
    number: 35,
    fen: '9/4ck3/9/9/9/9/4C4/3KANc2/4C4/1n7 b - - 0 1',
    mateIn: 13,
    solution: [
      'e9g9', 'd3d3', 'g9d9', 'd3d3', 'f9f10', 'd3d3', 'd9d2', 'd3d3',
      'd2d10', 'd3d3', 'f10e10', 'd3d3', 'd10f10', 'd3d3', 'f10f2', 'd3d3',
      'f2f4', 'd3d3', 'e10f10', 'd3d3', 'f10f9', 'd3d3', 'f4f10', 'd3d3',
      'f10f3',
    ],
    defence: 'still',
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
