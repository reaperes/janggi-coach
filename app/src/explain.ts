import type { Candidate, Engine } from './engine';
import type { EvalTerm, EvalTrace } from './evaltrace';
import type { Game } from './game';
import { describeMove, isPass, koreanCoord, parseUci, squareKey } from './notation';
import { PIECE_NAME, PIECE_POINT, type Piece, type Side } from './types';

/**
 * Works out why a hinted move is good, in terms a player can check: what it wins or
 * loses, what it threatens, and what it stops.
 *
 * The engine only gives moves and scores, never reasons, so the reasons are found by
 * asking it more questions about nearby positions:
 *
 * - The line: follow the engine's own expected line and add up the material that
 *   changes hands. This is what the move gets even against the best replies.
 * - The threat: play the move, let the opponent pass, and ask for the best move again
 *   (once more if nothing shows up). What that wins is what the move is aiming at.
 * - The defence: pass instead of playing the move and ask what the opponent would do.
 *   If that costs material and the move avoids it, the move is there to stop it.
 *
 * Everything reported is material (piece points) or mate. Positional reasons cannot be
 * verified this way, so a move with none of the above is simply described as such.
 */

export interface Insight {
  tag: string;
  text: string;
  tone: 'good' | 'bad' | 'neutral';
}

/** Thinking time for each extra question put to the engine. */
const PROBE_MS = 400;
/** How far along a line material is counted, before letting a running exchange finish. */
const SWING_PLIES = 6;
/** Smallest change worth mentioning: one soldier. */
const MIN_SWING = 2;
/** How many times in a row the opponent is allowed to pass when looking for a threat. */
const FREE_MOVES = 2;

const other = (side: Side): Side => (side === 'cho' ? 'han' : 'cho');

/** Picks the particle form that follows a word ending with or without a final consonant. */
function josa(word: string, afterConsonant: string, afterVowel: string): string {
  const code = word.charCodeAt(word.length - 1);
  const isHangul = code >= 0xac00 && code <= 0xd7a3;
  return isHangul && (code - 0xac00) % 28 === 0 ? afterVowel : afterConsonant;
}

/** "차", "졸 2개", "차와 포" */
function pieceList(pieces: Piece[]): string {
  const counts = new Map<string, number>();
  for (const piece of pieces) {
    const name = PIECE_NAME[piece.side][piece.kind];
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  const names = [...counts].map(([name, count]) => (count > 1 ? `${name} ${count}개` : name));
  return names.reduce((all, name) => (all ? `${all}${josa(all, '과', '와')} ${name}` : name), '');
}

const points = (value: number) => `${value > 0 ? '+' : '−'}${Math.abs(value)}점`;

/** Material that changes hands along a line, seen from one side. */
interface Swing {
  diff: number;
  won: Piece[];
  lost: Piece[];
  /** Moves of the line that were counted. */
  plies: number;
  /** Side that delivers mate at the end of the counted moves, if the line ends that way. */
  mate: Side | null;
}

function swingAlong(game: Game, prefix: string[], line: string[], side: Side): Swing {
  const events: { by: Side; capture: Piece | undefined }[] = [];
  for (let i = 0; i < line.length; i += 1) {
    const event = game.peek([...prefix, ...line.slice(0, i)], (g) => {
      const move = g.legalMoves().find((m) => m.uci === line[i]);
      if (!move) return null;
      return { by: g.turn, capture: isPass(move) ? undefined : g.pieceAt(move.to) };
    });
    if (!event) break;
    events.push(event);
  }
  // Count a fixed number of moves, but never stop in the middle of an exchange: keep
  // going while the next move is another capture.
  let plies = Math.min(SWING_PLIES, events.length);
  while (plies < events.length && events[plies]!.capture) plies += 1;

  const swing: Swing = { diff: 0, won: [], lost: [], plies, mate: null };
  for (const event of events.slice(0, plies)) {
    if (!event.capture) continue;
    const value = PIECE_POINT[event.capture.kind];
    if (event.by === side) {
      swing.won.push(event.capture);
      swing.diff += value;
    } else {
      swing.lost.push(event.capture);
      swing.diff -= value;
    }
  }
  if (plies === events.length) {
    swing.mate =
      game.peek([...prefix, ...line.slice(0, plies)], (g) =>
        g.isOver && g.inCheck() && g.legalMoves().length === 0 ? other(g.turn) : null,
      ) ?? null;
  }
  return swing;
}

/** "차를 얻습니다 (+13점)", "차를 얻고 포를 내줘 +6점입니다" */
function swingText(swing: Swing): string {
  const won = pieceList(swing.won);
  const lost = pieceList(swing.lost);
  if (won && lost) {
    return `${won}${josa(won, '을', '를')} 얻고 ${lost}${josa(lost, '을', '를')} 내줘 ${points(swing.diff)}입니다`;
  }
  if (won) return `${won}${josa(won, '을', '를')} 얻습니다 (${points(swing.diff)})`;
  return `${lost}${josa(lost, '을', '를')} 잃습니다 (${points(swing.diff)})`;
}

function moveText(game: Game, prefix: string[], uci: string): string {
  return (
    game.peek(prefix, (g) => {
      const move = g.legalMoves().find((m) => m.uci === uci);
      return move ? describeMove(move, g.pieceAt) : null;
    }) ?? uci
  );
}

interface Probe {
  game: Game;
  engine: Engine;
  /** Start position and moves of the real game, which every probe line is appended to. */
  fen: string;
  played: string[];
  /** False once the position or selection has moved on and the work should be dropped. */
  alive: () => boolean;
}

/**
 * The engine's best move after `line`, never a pass.
 *
 * Probe lines contain a hypothetical pass, and in this rule set a second pass straight
 * after it ends the game on points. Left free, the engine would just answer "pass" and
 * report that as a win or loss, which says nothing about the position.
 */
async function bestReply(probe: Probe, line: string[]): Promise<Candidate | null> {
  const moves = probe.game.peek(line, (g) =>
    g
      .legalMoves()
      .filter((m) => !isPass(m))
      .map((m) => m.uci),
  );
  if (!moves || moves.length === 0) return null;
  const result = await probe.engine.analyze(probe.fen, [...probe.played, ...line], {
    movetimeMs: PROBE_MS,
    multiPv: 1,
    searchMoves: moves,
  });
  return result.candidates[0] ?? null;
}

/**
 * What the move threatens: the opponent passes (or answers a check, since a check cannot
 * be passed on) and the engine moves again for the same side.
 */
async function findThreat(
  probe: Probe,
  move: string,
  side: Side,
  already: number,
): Promise<Insight | null> {
  const { game } = probe;
  const line = [move];
  const followUps: string[] = [];
  let answeredCheck = false;
  for (let round = 1; round <= FREE_MOVES; round += 1) {
    const state = game.peek(line, (g) => ({
      over: g.isOver,
      check: g.inCheck(),
      pass: g.passMove()?.uci ?? null,
    }));
    if (!state || state.over) return null;
    if (state.check || !state.pass) {
      const reply = await bestReply(probe, line);
      if (!probe.alive() || !reply) return null;
      line.push(reply.move);
      answeredCheck = true;
    } else {
      line.push(state.pass);
    }
    // Two passes in a row end the game, which would make the next question meaningless.
    if (game.peek(line, (g) => g.isOver) !== false) return null;

    const next = await bestReply(probe, line);
    if (!probe.alive() || !next) return null;
    const swing = swingAlong(game, line, next.pv, side);
    const mating = swing.mate === side || (next.score.type === 'mate' && next.score.value > 0);
    followUps.push(moveText(game, line, next.move));

    // Worth reporting only if it beats what the move already gets against best play.
    if (mating || (swing.diff >= MIN_SWING && swing.diff > already)) {
      // A threat that was there before the move was played is not this move's doing.
      const existedBefore =
        round === 1 &&
        game.peek([], (g) => {
          const same = g.legalMoves().find((m) => m.uci === next.move);
          if (!same) return false;
          const before = g.pieceAt(same.to);
          const after = game.peek(line, (h) => h.pieceAt(same.to));
          return !!before && !!after && before.kind === after.kind && before.side === after.side;
        }) === true;
      if (existedBefore && !mating) return null;

      const lead = answeredCheck
        ? '상대가 장군만 받고 손을 빼면'
        : round === 1
          ? '상대가 받지 않으면'
          : '상대가 두 번 연속 손을 빼면';
      const moves = followUps.map((text) => `「${text}」`).join(', ');
      const outcome = mating
        ? next.score.type === 'mate' && next.score.value > 1
          ? `${next.score.value}수 외통으로 이어집니다`
          : '외통입니다'
        : swingText(swing);
      return { tag: '노림수', text: `${lead} 다음 수 ${moves} — ${outcome}.`, tone: 'good' };
    }
    line.push(next.move);
  }
  return null;
}

/** What the move stops: the side to move passes instead, and the opponent gets a free move. */
async function findDefence(
  probe: Probe,
  cand: Candidate,
  side: Side,
  lineSwing: Swing,
): Promise<Insight | null> {
  const { game } = probe;
  const pass = game.passMove();
  if (!pass || pass.uci === cand.move) return null;
  // Passing may end the game outright (two passes in a row); nothing to learn then.
  if (game.peek([pass.uci], (g) => g.isOver) !== false) return null;

  const reply = await bestReply(probe, [pass.uci]);
  if (!probe.alive() || !reply) return null;
  const theirs = swingAlong(game, [pass.uci], reply.pv, other(side));
  const mated = theirs.mate === other(side) || (reply.score.type === 'mate' && reply.score.value > 0);
  if (!mated && theirs.diff < MIN_SWING) return null;
  // The move only "stops" it if its own line does not lose about as much anyway.
  const stillLosing = cand.score.type === 'mate' && cand.score.value < 0;
  if (stillLosing || (!mated && lineSwing.diff + theirs.diff < MIN_SWING)) return null;

  const first = moveText(game, [pass.uci], reply.move);
  let outcome: string;
  if (mated) {
    outcome =
      reply.score.type === 'mate' && reply.score.value > 1
        ? `${reply.score.value}수 외통을 당합니다`
        : '외통을 당합니다';
  } else {
    // Described from the mover's side: what the opponent wins is what is lost here.
    outcome = swingText({ ...theirs, diff: -theirs.diff, won: theirs.lost, lost: theirs.won });
  }
  return {
    tag: '막는 수',
    text: `이 수를 두지 않으면 상대가 「${first}」 — ${outcome}. 이 수가 그것을 막습니다.`,
    tone: 'neutral',
  };
}

/**
 * Explains one hint candidate. `best` is the top candidate, for comparison.
 * Returns null when the work was abandoned because `alive` turned false.
 */
export async function explainCandidate(
  game: Game,
  engine: Engine,
  cand: Candidate,
  best: Candidate,
  alive: () => boolean,
): Promise<Insight[] | null> {
  const side = game.turn;
  const probe: Probe = { game, engine, fen: game.initialFen, played: game.uciMoves, alive };
  const insights: Insight[] = [];
  const isPassMove = game.passMove()?.uci === cand.move;

  // 1. Mate, as the engine reports it.
  if (cand.score.type === 'mate') {
    const n = Math.abs(cand.score.value);
    insights.push(
      cand.score.value > 0
        ? { tag: '외통', text: `${n}수 안에 외통으로 이깁니다.`, tone: 'good' }
        : {
            tag: '외통',
            text: `외통을 피할 수 없습니다. ${n}수로 가장 오래 버티는 수입니다.`,
            tone: 'bad',
          },
    );
  }

  // 2. Immediate facts about the move itself.
  if (game.inCheck()) {
    insights.push({ tag: '장군', text: '장군을 받는 수입니다.', tone: 'neutral' });
  }
  if (game.peek([cand.move], (g) => g.inCheck() && !g.isOver) === true) {
    insights.push({ tag: '장군', text: '상대 궁에 장군을 부릅니다.', tone: 'good' });
  }

  // 3. What the expected line wins or loses against best replies.
  const lineSwing = swingAlong(game, [], cand.pv, side);
  if (Math.abs(lineSwing.diff) >= MIN_SWING) {
    insights.push(
      lineSwing.diff > 0
        ? {
            tag: '수순',
            text: `상대가 최선으로 받아도 ${lineSwing.plies}수 안에 ${swingText(lineSwing)}.`,
            tone: 'good',
          }
        : {
            tag: '수순',
            // Only the engine's first choice can be called the least bad option.
            text: `예상 수순에서는 ${lineSwing.plies}수 안에 ${swingText(lineSwing)}.${
              cand.rank === best.rank ? ' 그래도 다른 수보다 손해가 적다는 평가입니다.' : ''
            }`,
            tone: 'bad',
          },
    );
  }

  // 4 and 5. The threat behind the move, and what it prevents.
  let tactical = insights.some((i) => i.tag === '수순' || i.tag === '외통');
  if (!isPassMove) {
    const threat = await findThreat(probe, cand.move, side, lineSwing.diff);
    if (!alive()) return null;
    if (threat) {
      insights.push(threat);
      tactical = true;
    }
    if (!game.inCheck()) {
      const defence = await findDefence(probe, cand, side, lineSwing);
      if (!alive()) return null;
      if (defence) {
        insights.push(defence);
        tactical = true;
      }
    }
  }

  // 6. How it compares with the engine's first choice.
  if (cand.rank !== best.rank && cand.score.type === 'cp' && best.score.type === 'cp') {
    const gap = (best.score.value - cand.score.value) / 100;
    if (gap >= 0.05) {
      insights.push({
        tag: '비교',
        text: `1번 후보보다 형세 평가가 ${gap.toFixed(2)} 낮습니다.`,
        tone: 'neutral',
      });
    }
  }

  if (!tactical) {
    // No material reason: say what the move changes in the engine's own evaluation.
    const changes = isPassMove ? [] : await positionalChanges(probe, cand.move, side);
    if (!alive()) return null;
    const lead = isPassMove ? '한수쉼입니다. ' : '';
    insights.push({
      tag: '형세',
      text:
        changes.length > 0
          ? `${lead}당장 기물을 따거나 잃는 수순은 없습니다. 엔진의 평가 항목으로 보면 이 수로 달라지는 점은 다음과 같습니다.`
          : `${lead}당장 기물을 따거나 잃는 수순은 없고, 평가 항목에도 뚜렷한 변화는 없습니다.${
              cand.rank === best.rank ? ' 여러 요소를 조금씩 낫게 하는 수로 평가됩니다.' : ''
            }`,
      tone: 'neutral',
    });
    insights.push(...changes);
  }
  return insights;
}

/** Smallest change in an evaluation term, or in a piece's value, worth pointing out. */
const TERM_MIN = 0.1;
const TERM_MIN_BAD = 0.25;
const VALUE_MIN = 0.6;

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

const signed = (value: number) => `${value >= 0 ? '+' : '−'}${Math.abs(value).toFixed(2)}`;

/**
 * Compares the engine's evaluation breakdown with and without the move and reports the
 * parts that moved the most: the classical terms (mobility, king safety, threats, space)
 * and what the NNUE network thinks individual pieces are worth.
 *
 * These describe what the move changes, not a proven reason for choosing it.
 */
async function positionalChanges(probe: Probe, move: string, side: Side): Promise<Insight[]> {
  const { game, engine } = probe;
  // The baseline is the position after a pass, not the position before the move. Both
  // then have the opponent to move, which matters: several parts of the evaluation
  // (mobility, and the network's piece values even more) depend on whose turn it is, and
  // comparing across a change of turn reports that difference instead of the move's.
  const pass = game.passMove();
  if (!pass) return [];
  let before: EvalTrace | null;
  let after: EvalTrace | null;
  try {
    before = await engine.evalTrace(probe.fen, [...probe.played, pass.uci]);
    after = await engine.evalTrace(probe.fen, [...probe.played, move]);
  } catch {
    return [];
  }
  if (!before || !after) return [];
  const foe = other(side);

  // Each term for each side, scored so that positive is good for the mover.
  const shifts: { term: EvalTerm; whose: 'own' | 'opp'; gain: number }[] = [];
  for (const term of Object.keys(TERM_TEXT) as EvalTerm[]) {
    const a = before.terms[term];
    const b = after.terms[term];
    if (!a || !b) continue;
    shifts.push({ term, whose: 'own', gain: b[side] - a[side] });
    shifts.push({ term, whose: 'opp', gain: -(b[foe] - a[foe]) });
  }
  const out: Insight[] = [];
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
  const parsed = parseUci(move);
  const pieces = game.pieces();
  const worth = (trace: EvalTrace, key: string, owner: Side) => {
    const value = trace.pieceValues.get(key);
    return value === undefined ? null : owner === 'cho' ? value : -value;
  };
  if (parsed) {
    const mover = game.pieceAt(parsed.from);
    const was = mover ? worth(before, squareKey(parsed.from), side) : null;
    const now = mover ? worth(after, squareKey(parsed.to), side) : null;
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
    for (const [key, piece] of pieces) {
      if (piece.kind === 'k' || key === squareKey(parsed.from) || key === squareKey(parsed.to)) continue;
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
  return out;
}
