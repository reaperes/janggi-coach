import type { Candidate, Engine } from './engine';
import type { EvalTerm, EvalTrace } from './evaltrace';
import type { Game } from './game';
import { koreanCoord, parseUci, squareKey } from './notation';
import { PIECE_NAME, type Side } from './types';

/**
 * Describes what a hinted move changes in the engine's own static evaluation.
 *
 * The engine gives moves and scores, never reasons. What it can do is break its
 * evaluation of a position into parts (the `eval` command), so the position with the
 * move is compared against the position without it and the parts that shift most are
 * reported:
 *
 * - material balance, mobility, king safety, threats and space, from the hand-written
 *   ("classical") evaluation;
 * - what the NNUE network thinks individual pieces are worth.
 *
 * "Without the move" means after a pass, not before the move. Both positions then have
 * the opponent to move, which matters: several parts of the evaluation (mobility, and the
 * network's piece values even more) depend on whose turn it is, and comparing across a
 * change of turn reports that difference instead of the move's.
 *
 * These are descriptions of what the move does, not a proven reason for choosing it. The
 * classical terms in particular are a second opinion: with NNUE on, the engine does not
 * play by them.
 */

export interface Insight {
  tag: string;
  text: string;
  tone: 'good' | 'bad' | 'neutral';
}

/** Smallest change worth pointing out: in an evaluation term, in material, in a piece's value. */
const TERM_MIN = 0.1;
const TERM_MIN_BAD = 0.25;
const MATERIAL_MIN = 0.5;
const VALUE_MIN = 0.6;

const other = (side: Side): Side => (side === 'cho' ? 'han' : 'cho');
const signed = (value: number) => `${value >= 0 ? '+' : '−'}${Math.abs(value).toFixed(2)}`;

/** Wording for each evaluation term getting better or worse, for the mover and the opponent. */
const TERM_TEXT: Record<EvalTerm, { tag: string; own: [string, string]; opp: [string, string] }> = {
  mobility: {
    tag: '기동성',
    own: ['내 기물이 움직일 자리가 늘어납니다', '내 기물이 움직일 자리는 줄어듭니다'],
    opp: ['상대 기물이 움직일 자리가 줄어듭니다', '상대 기물이 움직일 자리는 늘어납니다'],
  },
  kingSafety: {
    tag: '궁 안전',
    own: ['내 궁이 더 안전해집니다', '내 궁은 덜 안전해집니다'],
    opp: ['상대 궁이 더 위험해집니다', '상대 궁은 더 안전해집니다'],
  },
  threats: {
    tag: '압박',
    own: ['상대 기물을 겨누는 압박이 커집니다', '상대 기물을 겨누는 압박은 줄어듭니다'],
    opp: ['상대가 내 기물을 겨누는 압박이 줄어듭니다', '상대가 내 기물을 겨누는 압박은 커집니다'],
  },
  space: {
    tag: '공간',
    own: ['내 진영이 차지하는 공간이 넓어집니다', '내 진영이 차지하는 공간은 좁아집니다'],
    opp: ['상대가 차지하는 공간이 좁아집니다', '상대가 차지하는 공간은 넓어집니다'],
  },
};


/**
 * Explains one hint candidate. Returns null when the work was abandoned because `alive`
 * turned false (the position or the selection moved on).
 */
export async function explainCandidate(
  game: Game,
  engine: Engine,
  cand: Candidate,
  alive: () => boolean,
): Promise<Insight[] | null> {
  const side = game.turn;
  const foe = other(side);
  const note = (text: string): Insight[] => [{ tag: '형세', text, tone: 'neutral' }];

  const pass = game.passMove();
  if (!pass) {
    return note('장군을 받아야 하는 국면이라, 수를 두지 않은 경우와 평가 항목을 비교할 수 없습니다.');
  }
  if (pass.uci === cand.move) {
    return note('한수쉼은 판을 바꾸지 않아 비교할 평가 항목이 없습니다.');
  }

  const fen = game.initialFen;
  const played = game.uciMoves;
  let before: EvalTrace | null;
  let after: EvalTrace | null;
  try {
    before = await engine.evalTrace(fen, [...played, pass.uci]);
    after = await engine.evalTrace(fen, [...played, cand.move]);
  } catch {
    return note('엔진에서 평가 항목을 받지 못했습니다.');
  }
  if (!alive()) return null;
  if (!after) {
    // The engine prints no breakdown for a position where the side to move is in check.
    return note('장군을 부르는 수라 엔진이 평가 항목을 내놓지 않습니다.');
  }
  if (!before) return note('엔진에서 평가 항목을 받지 못했습니다.');

  const out: Insight[] = [];

  // Material balance, which the engine prints from Cho's side.
  if (before.material !== null && after.material !== null) {
    const gain = (after.material - before.material) * (side === 'cho' ? 1 : -1);
    if (Math.abs(gain) >= MATERIAL_MIN) {
      out.push({
        tag: '기물',
        text:
          gain > 0
            ? `기물 균형이 내 쪽으로 좋아집니다 (${signed(gain)}).`
            : `기물 균형은 나빠집니다 (${signed(gain)}).`,
        tone: gain > 0 ? 'good' : 'bad',
      });
    }
  }

  // Each term for each side, scored so that positive is good for the mover.
  const shifts: { term: EvalTerm; whose: 'own' | 'opp'; gain: number }[] = [];
  for (const term of Object.keys(TERM_TEXT) as EvalTerm[]) {
    const a = before.terms[term];
    const b = after.terms[term];
    if (!a || !b) continue;
    shifts.push({ term, whose: 'own', gain: b[side] - a[side] });
    shifts.push({ term, whose: 'opp', gain: -(b[foe] - a[foe]) });
  }
  const better = shifts.filter((s) => s.gain >= TERM_MIN).sort((x, y) => y.gain - x.gain);
  for (const s of better.slice(0, 2)) {
    out.push({
      tag: TERM_TEXT[s.term].tag,
      text: `${TERM_TEXT[s.term][s.whose][0]} (${signed(s.gain)}).`,
      tone: 'good',
    });
  }
  const worst = shifts.filter((s) => s.gain <= -TERM_MIN_BAD).sort((x, y) => x.gain - y.gain)[0];
  if (worst) {
    out.push({
      tag: TERM_TEXT[worst.term].tag,
      text: `대신 ${TERM_TEXT[worst.term][worst.whose][1]} (${signed(worst.gain)}).`,
      tone: 'bad',
    });
  }

  // Piece values from the network. The engine prints them from Cho's side, so flip the
  // sign for Han's pieces to get "how much this piece is worth to its owner".
  const worth = (trace: EvalTrace, key: string, owner: Side) => {
    const value = trace.pieceValues.get(key);
    return value === undefined ? null : owner === 'cho' ? value : -value;
  };
  const move = parseUci(cand.move);
  if (move) {
    const mover = game.pieceAt(move.from);
    const was = mover ? worth(before, squareKey(move.from), side) : null;
    const now = mover ? worth(after, squareKey(move.to), side) : null;
    if (mover && was !== null && now !== null && Math.abs(now - was) >= VALUE_MIN) {
      const name = PIECE_NAME[mover.side][mover.kind];
      out.push({
        tag: '기물 가치',
        text: `신경망이 보는 움직인 ${name}의 가치가 ${now > was ? '올라갑니다' : '내려갑니다'} (${was.toFixed(1)} → ${now.toFixed(1)}).`,
        tone: now > was ? 'good' : 'bad',
      });
    }
    // The other piece whose value shifts most in the mover's favour.
    let top: { text: string; gain: number } | null = null;
    for (const [key, piece] of game.pieces()) {
      if (piece.kind === 'k' || key === squareKey(move.from) || key === squareKey(move.to)) continue;
      const a = worth(before, key, piece.side);
      const b = worth(after, key, piece.side);
      if (a === null || b === null) continue;
      const gain = piece.side === side ? b - a : a - b;
      if (gain < VALUE_MIN || (top && gain <= top.gain)) continue;
      const [file, rank] = key.split(',').map(Number);
      const where = koreanCoord({ file: file!, rank: rank! });
      const name = PIECE_NAME[piece.side][piece.kind];
      top = {
        gain,
        text:
          piece.side === side
            ? `신경망이 보는 내 ${name}(${where})의 가치가 올라갑니다 (${a.toFixed(1)} → ${b.toFixed(1)}).`
            : `신경망이 보는 상대 ${name}(${where})의 가치가 내려갑니다 (${a.toFixed(1)} → ${b.toFixed(1)}).`,
      };
    }
    if (top) out.push({ tag: '기물 가치', text: top.text, tone: 'good' });
  }

  if (out.length === 0) {
    return note('이 수를 두지 않은 경우와 비교해 평가 항목에 뚜렷한 변화가 없습니다.');
  }
  return [
    {
      tag: '형세',
      text: '이 수를 두지 않은 경우와 비교하면, 엔진의 평가 항목이 이렇게 달라집니다.',
      tone: 'neutral',
    },
    ...out,
  ];
}
