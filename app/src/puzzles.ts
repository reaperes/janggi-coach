import { PUZZLE_LINES } from './puzzle-lines';

/**
 * Mate puzzles (bakbo janggi). Han moves first in every puzzle and has to checkmate Cho.
 * The user plays both sides, and the finished line is judged as a whole.
 *
 * Each entry holds the start position of a puzzle from the source, numbered as printed
 * there. `mateIn` is the fewest Han moves that force mate against any defence. That is
 * shorter than the source's own line in a number of puzzles.
 *
 * The right lines are in puzzle-lines.ts: in them Han always keeps the forced mate within
 * the moves left, and Cho always holds out as long as it can. They come from an exhaustive
 * search (scripts/mate-lines.c), so every right line is there, not only the source's.
 * Only for problems 28 and 29 of chapter 2 did the search not get through the other first
 * moves: their lines all start with the one first move known to work.
 *
 * Problem 42 of chapter 2 is left out: as printed, Han starts in check from a soldier
 * beside its general and is mated after the only legal move.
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
}

export const PUZZLES: Puzzle[] = [
  {
    id: '1-1',
    chapter: 1,
    number: 1,
    fen: '4kc3/4a1RR1/6N2/9/9/9/9/r2A5/3KA4/9 b - - 0 1',
    mateIn: 3,
  },
  {
    id: '1-2',
    chapter: 1,
    number: 2,
    fen: '4k4/5R3/4PP3/9/9/9/9/9/1cr2A3/c1n1AK3 b - - 0 1',
    mateIn: 3,
  },
  {
    id: '1-3',
    chapter: 1,
    number: 3,
    fen: '3k5/R8/3PaP3/3N5/3bc1B2/4p4/4B4/4K1b1C/9/2n6 b - - 0 1',
    mateIn: 8,
  },
  {
    id: '1-4',
    chapter: 1,
    number: 4,
    fen: '4k4/3P5/4PP3/9/9/9/1b2R4/3p5/5K3/3r5 b - - 0 1',
    mateIn: 5,
  },
  {
    id: '1-5',
    chapter: 1,
    number: 5,
    fen: '4k4/5R3/4PP3/9/9/9/3N3n1/3K2p2/3C1pRc1/5c3 b - - 0 1',
    mateIn: 3,
  },
  {
    id: '1-6',
    chapter: 1,
    number: 6,
    fen: '5k3/3R5/4PP3/9/9/9/6n2/5A3/4A3n/4CK3 b - - 0 1',
    mateIn: 3,
  },
  {
    id: '1-7',
    chapter: 1,
    number: 7,
    fen: '4k4/9/3PPP3/9/9/2n6/4P1P2/c4K3/2r1AAR2/9 b - - 0 1',
    mateIn: 3,
  },
  {
    id: '1-8',
    chapter: 1,
    number: 8,
    fen: '5k3/9/3PPP3/2r2B3/9/9/5Nb2/1n1KCC3/4A4/2r1A4 b - - 0 1',
    mateIn: 5,
  },
  {
    id: '1-9',
    chapter: 1,
    number: 9,
    fen: '3k5/5P3/4PP3/9/9/9/4C4/5K1p1/1c1r2R1n/2bc1N3 b - - 0 1',
    mateIn: 3,
  },
  {
    id: '1-10',
    chapter: 1,
    number: 10,
    fen: '4k4/4a4/2N1PPR2/9/2b2c3/9/R8/4p4/5B3/1n1K5 b - - 0 1',
    mateIn: 3,
  },
  {
    id: '1-11',
    chapter: 1,
    number: 11,
    fen: '3ck4/5R3/4PP3/9/9/9/3b2N1b/6r2/3NBK2n/3CC4 b - - 0 1',
    mateIn: 3,
  },
  {
    id: '1-12',
    chapter: 1,
    number: 12,
    fen: '4k4/9/3PPP3/4r4/9/8B/9/2n2K3/1R2p3R/c4c3 b - - 0 1',
    mateIn: 3,
  },
  {
    id: '1-13',
    chapter: 1,
    number: 13,
    fen: '5k3/9/4PP3/c2P5/2b6/5Nb2/3p5/4K3C/5p3/9 b - - 0 1',
    mateIn: 3,
  },
  {
    id: '1-14',
    chapter: 1,
    number: 14,
    fen: '4k4/3R1P3/3PP4/9/2n6/8R/1Pn1p1b2/C2K1c2r/4B3C/9 b - - 0 1',
    mateIn: 3,
  },
  {
    id: '1-15',
    chapter: 1,
    number: 15,
    fen: '4k4/9/3PPP3/9/8b/9/4P4/6N2/1cN2p3/1crAK4 b - - 0 1',
    mateIn: 3,
  },
  {
    id: '1-16',
    chapter: 1,
    number: 16,
    fen: '4k4/5P3/3PP4/4P4/9/B5R2/2r6/n5N2/1c2A1p2/c4K3 b - - 0 1',
    mateIn: 4,
  },
  {
    id: '1-17',
    chapter: 1,
    number: 17,
    fen: '5k3/3P1a3/3PRP3/5b3/9/6B2/1N2PP3/n1r6/1c2A1p2/c4K3 b - - 0 1',
    mateIn: 3,
  },
  {
    id: '1-18',
    chapter: 1,
    number: 18,
    fen: '5k3/2RR5/5P3/9/9/2B1PP3/1p1n4b/3c1Nr2/9/c2KC4 b - - 0 1',
    mateIn: 3,
  },
  {
    id: '1-19',
    chapter: 1,
    number: 19,
    fen: '4k4/4aRR2/2NPP4/7pc/8b/9/9/3rr2n1/3A4N/3KCA1nc b - - 0 1',
    mateIn: 4,
  },
  {
    id: '1-20',
    chapter: 1,
    number: 20,
    fen: '4k4/5R3/3PPP3/9/3c5/3p5/R1p6/3A5/3K5/4r4 b - - 0 1',
    mateIn: 5,
  },
  {
    id: '1-21',
    chapter: 1,
    number: 21,
    fen: '3k5/R8/3PPP3/3r5/9/9/9/1rn2C3/3NBK3/5N3 b - - 0 1',
    mateIn: 3,
  },
  {
    id: '1-22',
    chapter: 1,
    number: 22,
    fen: '4k4/3R1C3/3PP4/9/4P4/6bpp/3Nn4/3p1K1c1/9/3cBN3 b - - 0 1',
    mateIn: 3,
  },
  {
    id: '1-23',
    chapter: 1,
    number: 23,
    fen: '4kN3/4N4/3CcR3/3PPR3/9/5r3/9/1cp6/4B4/3CK4 b - - 0 1',
    mateIn: 3,
  },
  {
    id: '1-24',
    chapter: 1,
    number: 24,
    fen: '4k4/3P1P3/4PP3/5c3/5p3/3cn4/3n5/4C4/5A3/4BK3 b - - 0 1',
    mateIn: 3,
  },
  {
    id: '1-25',
    chapter: 1,
    number: 25,
    fen: '3k5/5P3/3PPP3/9/9/6B2/3b1p3/1n7/1r3C3/c2K2C2 b - - 0 1',
    mateIn: 4,
  },
  {
    id: '1-26',
    chapter: 1,
    number: 26,
    fen: '5k3/9/4RP3/4C4/3PP4/9/9/3r5/3B5/2p1K4 b - - 0 1',
    mateIn: 3,
  },
  {
    id: '1-27',
    chapter: 1,
    number: 27,
    fen: '3k5/5P3/3PP4/3r4B/9/9/4C4/5KR2/2cNB4/1cp2N3 b - - 0 1',
    mateIn: 4,
  },
  {
    id: '1-28',
    chapter: 1,
    number: 28,
    fen: '4k4/3R5/3PPP3/9/9/9/9/8n/2r2A3/ccn1NK3 b - - 0 1',
    mateIn: 3,
  },
  {
    id: '1-29',
    chapter: 1,
    number: 29,
    fen: '4k4/9/3PPP3/9/2b6/9/3B5/1n2KCp2/2r5R/9 b - - 0 1',
    mateIn: 3,
  },
  {
    id: '1-30',
    chapter: 1,
    number: 30,
    fen: '5k3/9/3PPP3/9/7N1/9/3B1p3/5c3/c2nRK3/4C4 b - - 0 1',
    mateIn: 3,
  },
  {
    id: '1-31',
    chapter: 1,
    number: 31,
    fen: '3kc4/4a3c/R8/9/9/1b7/8P/4A4/3B1C3/3NK2p1 b - - 0 1',
    mateIn: 3,
  },
  {
    id: '1-32',
    chapter: 1,
    number: 32,
    fen: '3k5/5PR2/3PbP3/2C6/1RnP1r3/7b1/9/9/n2BN4/3KNr3 b - - 0 1',
    mateIn: 3,
  },
  {
    id: '1-33',
    chapter: 1,
    number: 33,
    fen: '9/3c1k3/5a3/4R4/9/9/9/3p5/5p3/4K4 b - - 0 1',
    mateIn: 6,
  },
  {
    id: '1-34',
    chapter: 1,
    number: 34,
    fen: '4kc3/9/9/9/9/9/9/9/3CC4/3A1Kb2 b - - 0 1',
    mateIn: 5,
  },
  {
    id: '1-35',
    chapter: 1,
    number: 35,
    fen: '3k5/R4R3/3Bc4/4r3b/9/9/9/3n1K3/9/9 b - - 0 1',
    mateIn: 4,
  },
  {
    id: '1-36',
    chapter: 1,
    number: 36,
    fen: '3k5/4c4/3PRR3/9/9/9/9/1nr1CC3/2r1A4/3KA4 b - - 0 1',
    mateIn: 3,
  },
  {
    id: '1-37',
    chapter: 1,
    number: 37,
    fen: '5k3/7R1/4PP3/9/5bbN1/9/9/9/4B4/1p1K1n3 b - - 0 1',
    mateIn: 3,
  },
  {
    id: '1-38',
    chapter: 1,
    number: 38,
    fen: '5k2c/2P1n4/2PbRP3/9/9/9/5N3/N1r1C4/3K5/c1n6 b - - 0 1',
    mateIn: 3,
  },
  {
    id: '1-39',
    chapter: 1,
    number: 39,
    fen: '9/5k3/3R5/9/9/4P4/3PP4/1nr1CC3/3KA4/3A5 b - - 0 1',
    mateIn: 4,
  },
  {
    id: '1-40',
    chapter: 1,
    number: 40,
    fen: '4k4/9/3PPP3/9/4c4/9/4n2b1/2n6/3BN4/4K4 b - - 0 1',
    mateIn: 3,
  },
  {
    id: '2-1',
    chapter: 2,
    number: 1,
    fen: '3ck1P2/5PN2/4aP3/4pc3/p8/n3C4/5b3/b3A4/2R1R2r1/3KBA2r b - - 0 1',
    mateIn: 5,
  },
  {
    id: '2-2',
    chapter: 2,
    number: 2,
    fen: '3k5/6R2/3PPP1CB/4p3r/4cP3/2bb5/9/2Npnc1B1/1p2C4/R4K3 b - - 0 1',
    mateIn: 5,
  },
  {
    id: '2-3',
    chapter: 2,
    number: 3,
    fen: '3k5/9/3PPP3/b8/9/9/1R1p3b1/1n2R4/3A5/3K1crc1 b - - 0 1',
    mateIn: 6,
  },
  {
    id: '2-4',
    chapter: 2,
    number: 4,
    fen: '3k5/2P6/2PPP4/6B2/9/8b/5p3/C1nR1c2b/2BA1K2c/4A4 b - - 0 1',
    mateIn: 6,
  },
  {
    id: '2-5',
    chapter: 2,
    number: 5,
    fen: '4k4/3P5/3PP3c/8b/9/2b3B2/3n5/3r2C2/1C1A5/3KRrB2 b - - 0 1',
    mateIn: 6,
  },
  {
    id: '2-6',
    chapter: 2,
    number: 6,
    fen: '4k4/2r6/3PPP3/9/3b5/1p1n5/9/3A1A3/4R4/4KRr2 b - - 0 1',
    mateIn: 6,
  },
  {
    id: '2-7',
    chapter: 2,
    number: 7,
    fen: '3k5/2P3R2/1B1PPb3/9/9/9/1b2C2p1/3r2N2/2cNB1p2/2pRK1p2 b - - 0 1',
    mateIn: 6,
  },
  {
    id: '2-8',
    chapter: 2,
    number: 8,
    fen: '3k5/7c1/2RPP4/3N5/5P3/9/Rr4P1n/8r/4cK3/4Bbb2 b - - 0 1',
    mateIn: 6,
  },
  {
    id: '2-9',
    chapter: 2,
    number: 9,
    fen: '3k5/5P3/4RP3/9/1r7/9/2pP5/9/1rNKCp3/1p2Cn3 b - - 0 1',
    mateIn: 7,
  },
  {
    id: '2-10',
    chapter: 2,
    number: 10,
    fen: '4k4/5R1r1/4PP1R1/9/9/6n2/9/3AAC2B/3p1K3/3p1n2r b - - 0 1',
    mateIn: 6,
  },
  {
    id: '2-11',
    chapter: 2,
    number: 11,
    fen: '4k4/8R/2cP1P3/2r4n1/9/8B/1b5B1/p3C1N2/5K3/r8 b - - 0 1',
    mateIn: 6,
  },
  {
    id: '2-12',
    chapter: 2,
    number: 12,
    fen: '4P4/1P1k5/2P1P4/3P2B2/9/8b/5p3/C1nR1c2b/2BA1K2c/4A4 b - - 0 1',
    mateIn: 6,
  },
  {
    id: '2-13',
    chapter: 2,
    number: 13,
    fen: '4k4/3P1c3/3PP3c/8b/9/2b3B2/3n5/3r2C2/1C1A2R2/3KArB2 b - - 0 1',
    mateIn: 5,
  },
  {
    id: '2-14',
    chapter: 2,
    number: 14,
    fen: 'c3k4/9/3PPP3/p8/9/9/4N4/b2r3B1/1p2CKn2/1C7 b - - 0 1',
    mateIn: 6,
  },
  {
    id: '2-15',
    chapter: 2,
    number: 15,
    fen: '5k3/1R4C2/3PPP3/3cC4/6b2/5p3/2pB2pP1/8n/c8/2n1BK1Np b - - 0 1',
    mateIn: 6,
  },
  {
    id: '2-16',
    chapter: 2,
    number: 16,
    fen: '5k2c/3R5/4PP3/2B5P/2np1p3/7P1/8n/4CK1N1/5A1r1/7Bc b - - 0 1',
    mateIn: 5,
  },
  {
    id: '2-17',
    chapter: 2,
    number: 17,
    fen: '3P1k3/3NCcP2/1B1P3Pc/3p2p1B/1R1b2b2/N4r3/8p/8R/3r3p1/2nnK2p1 b - - 0 1',
    mateIn: 5,
  },
  {
    id: '2-18',
    chapter: 2,
    number: 18,
    fen: '3P1k3/3NC1R2/5P3/5b3/B2b5/2pB5/5r3/1c6N/3r4C/3nK4 b - - 0 1',
    mateIn: 5,
  },
  {
    id: '2-19',
    chapter: 2,
    number: 19,
    fen: '4k4/2r6/3PPP3/9/9/1p1n5/6b2/3A1A3/5R3/4KRr2 b - - 0 1',
    mateIn: 5,
  },
  {
    id: '2-20',
    chapter: 2,
    number: 20,
    fen: '3kC4/6R2/2P1PP3/3C2p2/3cb4/9/3N4P/1pp5n/1cr5r/1n1ABK1Np b - - 0 1',
    mateIn: 4,
  },
  {
    id: '2-21',
    chapter: 2,
    number: 21,
    fen: '4k4/9/3PPP3/b8/3B3B1/5r3/5Pr2/3CA4/4NK1n1/4C4 b - - 0 1',
    mateIn: 6,
  },
  {
    id: '2-22',
    chapter: 2,
    number: 22,
    fen: '5k3/3P2BC1/3PcP2B/9/6bP1/2N6/4p4/4Rp1r1/1C3r3/3AK1nNc b - - 0 1',
    mateIn: 6,
  },
  {
    id: '2-23',
    chapter: 2,
    number: 23,
    fen: '5k3/3P2BN1/3PcP1C1/3b5/6bpc/9/2pRp1n2/1R2A3N/1C7/1B1A1Kn2 b - - 0 1',
    mateIn: 6,
  },
  {
    id: '2-24',
    chapter: 2,
    number: 24,
    fen: '3ck4/5P3/3aP4/4Bc3/9/n3C4/5b3/b2A5/2R1R2r1/3KBA2r b - - 0 1',
    mateIn: 6,
  },
  {
    id: '2-25',
    chapter: 2,
    number: 25,
    fen: '4k4/1R5R1/4c4/1B2r4/7pb/9/3N2PP1/3C5/1n1K3p1/6pNb b - - 0 1',
    mateIn: 6,
  },
  {
    id: '2-26',
    chapter: 2,
    number: 26,
    fen: '5k3/6R2/4PP1C1/4p3r/4cP3/2bb5/9/2Npnc1B1/1p2C4/R4K3 b - - 0 1',
    mateIn: 5,
  },
  {
    id: '2-27',
    chapter: 2,
    number: 27,
    fen: '3k5/9/3PPP3/3r5/4P4/9/1b2C1R2/5K1pb/1c1NB2p1/c1p2NR2 b - - 0 1',
    mateIn: 7,
  },
  {
    id: '2-28',
    chapter: 2,
    number: 28,
    fen: '3k5/2P6/3PPP3/b8/9/6r2/1R1p3b1/1n2R4/3A5/3K3cc b - - 0 1',
    mateIn: 8,
  },
  {
    id: '2-29',
    chapter: 2,
    number: 29,
    fen: '3k5/9/2PPP4/3r1Pbn1/9/9/1b2C4/r4C1pR/1c1NBK1p1/c1p2NR2 b - - 0 1',
    mateIn: 7,
  },
  {
    id: '2-30',
    chapter: 2,
    number: 30,
    fen: '5k3/3P2BC1/4cP2B/6P2/6bPc/5p3/4p1n2/R1R1Ar2N/1C7/3AK1n2 b - - 0 1',
    mateIn: 6,
  },
  {
    id: '2-31',
    chapter: 2,
    number: 31,
    fen: '3k1P3/1P2aP3/BRP1cR3/2P2b3/2p1bB3/2p4p1/6Nc1/r2pA4/6C2/1n1K1A3 b - - 0 1',
    mateIn: 4,
  },
  {
    id: '2-32',
    chapter: 2,
    number: 32,
    fen: '4k4/5P3/3PP4/5c3/5p3/4nc3/3n5/4C4/4A1B2/4BK3 b - - 0 1',
    mateIn: 4,
  },
  {
    id: '2-33',
    chapter: 2,
    number: 33,
    fen: '3c1k3/9/3PRP3/9/9/9/b8/3A5/4A4/cNnK5 b - - 0 1',
    mateIn: 4,
  },
  {
    id: '2-34',
    chapter: 2,
    number: 34,
    fen: '4k4/3P1P3/9/9/9/9/4P4/c1r1AK3/1n3AR2/5p3 b - - 0 1',
    mateIn: 5,
  },
  {
    id: '2-35',
    chapter: 2,
    number: 35,
    fen: '4k4/3P1P3/9/9/9/9/4P4/c4K3/1n2AAR2/2r6 b - - 0 1',
    mateIn: 5,
  },
  {
    id: '2-36',
    chapter: 2,
    number: 36,
    fen: '4k4/2r6/4PR3/9/9/9/9/3A1p3/5c3/3K1R3 b - - 0 1',
    mateIn: 4,
  },
  {
    id: '2-37',
    chapter: 2,
    number: 37,
    fen: '3kC4/9/3PPP3/9/4npp2/3P5/5N2R/2r1B1p2/4K3c/2b2N1bc b - - 0 1',
    mateIn: 4,
  },
  {
    id: '2-38',
    chapter: 2,
    number: 38,
    fen: '5k3/3P2R2/4PP3/9/9/3b5/3n5/3A5/c4K1N1/1r7 b - - 0 1',
    mateIn: 4,
  },
  {
    id: '2-39',
    chapter: 2,
    number: 39,
    fen: '5k3/3R5/3PPP3/9/9/9/7n1/3K2p2/3CNpRc1/3cB4 b - - 0 1',
    mateIn: 4,
  },
  {
    id: '2-40',
    chapter: 2,
    number: 40,
    fen: '4k4/3P1P3/3RB4/3N5/9/2p6/bN3b3/cB7/4K4/2p2cn2 b - - 0 1',
    mateIn: 6,
  },
  {
    id: '2-41',
    chapter: 2,
    number: 41,
    fen: '5k3/3P5/4PP1RB/9/4c4/5n3/8b/3pp4/1R6C/3c1K3 b - - 0 1',
    mateIn: 5,
  },
  {
    id: '2-43',
    chapter: 2,
    number: 43,
    fen: '4k1C2/R7C/3PP3P/9/9/5nP2/7P1/7r1/5R2N/5K1Nr b - - 0 1',
    mateIn: 6,
  },
  {
    id: '2-44',
    chapter: 2,
    number: 44,
    fen: '5k3/3R2P2/5P1R1/4c4/9/1r7/1Pp3n2/2bnp4/3pAC1r1/4K4 b - - 0 1',
    mateIn: 5,
  },
  {
    id: '2-45',
    chapter: 2,
    number: 45,
    fen: '4k1P2/3Pca3/B4a3/3R5/3p5/5C3/cP7/3A1A3/3r1b3/3RKN1r1 b - - 0 1',
    mateIn: 5,
  },
  {
    id: '2-46',
    chapter: 2,
    number: 46,
    fen: '2C2k3/3P5/4PP3/4C4/2p6/3pNR3/4n4/r3B4/4K4/1b1n2c1r b - - 0 1',
    mateIn: 4,
  },
  {
    id: '2-47',
    chapter: 2,
    number: 47,
    fen: '4k4/3R1P3/4b4/9/5R3/3B5/r4cp1r/4A1pC1/4AK2c/9 b - - 0 1',
    mateIn: 6,
  },
  {
    id: '2-48',
    chapter: 2,
    number: 48,
    fen: '4k4/3P5/4PP3/9/9/2r4n1/9/1rp1A4/1C2KNp2/9 b - - 0 1',
    mateIn: 6,
  },
  {
    id: '2-49',
    chapter: 2,
    number: 49,
    fen: '4k4/5R3/3PPb3/9/9/3B5/7r1/9/4NK2C/5c2r b - - 0 1',
    mateIn: 5,
  },
  {
    id: '2-50',
    chapter: 2,
    number: 50,
    fen: '4k4/5P3/3PP4/9/9/6pr1/9/6p2/4RK2C/4N1nr1 b - - 0 1',
    mateIn: 7,
  },
  {
    id: '3-1',
    chapter: 3,
    number: 1,
    fen: '4kb3/9/9/9/9/9/9/4C4/3KNC3/3ANc3 b - - 0 1',
    mateIn: 5,
  },
  {
    id: '3-2',
    chapter: 3,
    number: 2,
    fen: '4ck3/9/9/9/9/2C3C2/9/6c2/1n1KB4/9 b - - 0 1',
    mateIn: 4,
  },
  {
    id: '3-3',
    chapter: 3,
    number: 3,
    fen: '9/3ck4/3ac4/9/9/9/9/7b1/2CRC4/3K5 b - - 0 1',
    mateIn: 5,
  },
  {
    id: '3-4',
    chapter: 3,
    number: 4,
    fen: '9/4c4/4k4/9/9/9/9/4C1C1b/3pB4/4K4 b - - 0 1',
    mateIn: 2,
  },
  {
    id: '3-5',
    chapter: 3,
    number: 5,
    fen: '9/4k4/9/9/9/9/9/2cp5/9/2CKC4 b - - 0 1',
    mateIn: 2,
  },
  {
    id: '3-6',
    chapter: 3,
    number: 6,
    fen: '5a3/3kc4/4c4/9/9/9/9/5C3/3p1A3/4KA3 b - - 0 1',
    mateIn: 4,
  },
  {
    id: '3-7',
    chapter: 3,
    number: 7,
    fen: '5k3/3a5/9/9/9/5b3/6b2/2C1C4/1cB6/1BNK5 b - - 0 1',
    mateIn: 5,
  },
  {
    id: '3-8',
    chapter: 3,
    number: 8,
    fen: '9/4ck3/9/9/9/9/4C4/3KANc2/4C4/1n7 b - - 0 1',
    mateIn: 8,
  },
  {
    id: '3-9',
    chapter: 3,
    number: 9,
    fen: '4bk3/9/9/9/9/9/5C3/2c6/1cB6/1BNKC4 b - - 0 1',
    mateIn: 9,
  },
  {
    id: '3-10',
    chapter: 3,
    number: 10,
    fen: '4k4/4c4/9/9/9/9/4C4/2p1KA3/4CBc2/9 b - - 0 1',
    mateIn: 2,
  },
  {
    id: '3-11',
    chapter: 3,
    number: 11,
    fen: '4c4/4k4/9/9/9/9/4c4/4A4/3CRC3/3AK1p2 b - - 0 1',
    mateIn: 7,
  },
  {
    id: '3-12',
    chapter: 3,
    number: 12,
    fen: '4c2b1/4k4/9/9/9/9/3C5/3K5/3Cc4/9 b - - 0 1',
    mateIn: 5,
  },
  {
    id: '3-13',
    chapter: 3,
    number: 13,
    fen: '4k4/4c4/9/9/4b4/9/9/3C5/3K5/3C5 b - - 0 1',
    mateIn: 7,
  },
  {
    id: '3-14',
    chapter: 3,
    number: 14,
    fen: '4c4/4k4/9/9/9/9/5p3/3C5/3K5/2cNC4 b - - 0 1',
    mateIn: 8,
  },
  {
    id: '3-15',
    chapter: 3,
    number: 15,
    fen: '3ck4/4c4/9/9/9/9/1b7/2C2C3/5A3/1B2KA3 b - - 0 1',
    mateIn: 8,
  },
  {
    id: '3-16',
    chapter: 3,
    number: 16,
    fen: '5k3/4c4/9/9/9/5b3/9/3C5/4C4/3KRAc2 b - - 0 1',
    mateIn: 6,
  },
  {
    id: '3-17',
    chapter: 3,
    number: 17,
    fen: '3c5/3k5/9/9/4c4/9/7b1/9/3C5/2CNK4 b - - 0 1',
    mateIn: 8,
  },
  {
    id: '3-18',
    chapter: 3,
    number: 18,
    fen: '9/3k5/3c5/9/9/6b2/9/2b6/1CBC5/3NK4 b - - 0 1',
    mateIn: 8,
  },
  {
    id: '3-19',
    chapter: 3,
    number: 19,
    fen: '9/4k4/9/9/9/9/9/4c4/3CNC3/3Kc4 b - - 0 1',
    mateIn: 9,
  },
  {
    id: '3-20',
    chapter: 3,
    number: 20,
    fen: '3c3b1/4k4/9/9/9/9/9/3Ac4/3RNC3/3K5 b - - 0 1',
    mateIn: 8,
  },
  {
    id: '3-21',
    chapter: 3,
    number: 21,
    fen: '5c3/5k3/9/9/9/b8/9/4K2c1/3CNC3/9 b - - 0 1',
    mateIn: 5,
  },
  {
    id: '3-22',
    chapter: 3,
    number: 22,
    fen: '4k4/4c4/4ac3/9/9/9/9/9/1C1C5/1N1K5 b - - 0 1',
    mateIn: 6,
  },
  {
    id: '3-23',
    chapter: 3,
    number: 23,
    fen: '3k5/9/3c5/9/9/9/7b1/b8/1C1C5/1N2K4 b - - 0 1',
    mateIn: 6,
  },
  {
    id: '3-24',
    chapter: 3,
    number: 24,
    fen: '4ca3/4kc3/9/9/9/9/3C5/9/3C5/1B1K5 b - - 0 1',
    mateIn: 3,
  },
  {
    id: '3-25',
    chapter: 3,
    number: 25,
    fen: '9/3kc4/3c5/9/9/9/5n3/9/3K5/2CBC4 b - - 0 1',
    mateIn: 3,
  },
  {
    id: '3-26',
    chapter: 3,
    number: 26,
    fen: '3ak4/4c4/9/9/9/9/9/9/3CC4/3KRAc2 b - - 0 1',
    mateIn: 11,
  },
  {
    id: '3-27',
    chapter: 3,
    number: 27,
    fen: '9/4k4/3cc4/9/9/9/6b2/9/2C1C4/2BK5 b - - 0 1',
    mateIn: 6,
  },
  {
    id: '3-28',
    chapter: 3,
    number: 28,
    fen: '9/3ckc3/9/9/9/9/5n3/3A5/3R5/2CKC4 b - - 0 1',
    mateIn: 3,
  },
  {
    id: '3-29',
    chapter: 3,
    number: 29,
    fen: '5k3/5c3/9/9/9/9/2n6/3K5/2C1C4/2Bc5 b - - 0 1',
    mateIn: 5,
  },
  {
    id: '3-30',
    chapter: 3,
    number: 30,
    fen: '4k4/4c4/9/9/9/7b1/9/5K3/1C2C4/1b7 b - - 0 1',
    mateIn: 5,
  },
  {
    id: '3-31',
    chapter: 3,
    number: 31,
    fen: '9/5k3/5c3/9/9/9/9/3K1p3/3A5/2CACc3 b - - 0 1',
    mateIn: 5,
  },
  {
    id: '3-32',
    chapter: 3,
    number: 32,
    fen: '9/3c1k3/9/9/9/9/9/3K5/2CNC4/5n3 b - - 0 1',
    mateIn: 5,
  },
  {
    id: '3-33',
    chapter: 3,
    number: 33,
    fen: '4k4/9/9/9/9/9/9/3K1p3/2CBCc3/9 b - - 0 1',
    mateIn: 8,
  },
  {
    id: '3-34',
    chapter: 3,
    number: 34,
    fen: '9/9/3c1k3/9/9/1b7/9/9/2C1C4/3KBp3 b - - 0 1',
    mateIn: 5,
  },
  {
    id: '3-35',
    chapter: 3,
    number: 35,
    fen: '9/4ck3/9/9/9/9/4C4/3KANc2/4C4/1n7 b - - 0 1',
    mateIn: 8,
  },
];

/**
 * Follows `moves` from the start of a puzzle along its right lines. `strayed` is the index
 * of the first move that leaves them, or null; `rest` is then one right way to the mate.
 */
export function followLine(puzzle: Puzzle, moves: string[]): { strayed: number | null; rest: string[] } {
  // Each step lists the right Han moves, each with the right Cho replies and the step they
  // lead to: "han cho>step cho>step|han ...". The last step of a line has no replies.
  const steps = PUZZLE_LINES[puzzle.id]!.split(';').map((step) =>
    step.split('|').map((option) => {
      const [han, ...replies] = option.split(' ');
      return { han: han!, replies: replies.map((reply) => reply.split('>') as [string, string]) };
    }),
  );
  let options = steps[0]!;
  let replies: [string, string][] | null = null;
  for (const [i, move] of moves.entries()) {
    if (replies === null) {
      const option = options.find(({ han }) => han === move);
      if (!option) return { strayed: i, rest: [] };
      replies = option.replies;
    } else {
      const reply = replies.find(([cho]) => cho === move);
      if (!reply) return { strayed: i, rest: [] };
      options = steps[Number(reply[1])]!;
      replies = null;
    }
  }
  const rest: string[] = [];
  for (;;) {
    if (replies === null) {
      rest.push(options[0]!.han);
      replies = options[0]!.replies;
    }
    if (replies.length === 0) return { strayed: null, rest };
    const [cho, next]: [string, string] = replies[0]!;
    rest.push(cho);
    options = steps[Number(next)]!;
    replies = null;
  }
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
