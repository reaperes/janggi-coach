import type { Game } from './game';

/**
 * Exhaustive search for a forced mate: the side to move mates within `moves` of its own
 * moves whatever the defender does. The engine misses some of these, typically where the
 * defender is short of safe moves and waiting moves decide. Returns one full line with the
 * most stubborn defence, or null when there is no such mate or the search grew past
 * `maxNodes` positions.
 */
export function findForcedMate(game: Game, moves: number, maxNodes = 250000): string[] | null {
  let nodes = 0;
  let aborted = false;

  // Attacker to move: the first move that wins against every reply.
  const attack = (left: number): string[] | null => {
    for (const move of game.legalMoves()) {
      if (aborted) return null;
      nodes += 1;
      if (nodes > maxNodes) {
        aborted = true;
        return null;
      }
      game.play(move.uci);
      const rest = defend(left - 1);
      game.undo();
      if (rest) return [move.uci, ...rest];
    }
    return null;
  };

  // Defender to move: the line of the reply that holds out longest, or null if one escapes.
  const defend = (left: number): string[] | null => {
    const replies = game.legalMoves();
    if (replies.length === 0) return game.inCheck() ? [] : null;
    if (left === 0) return null;
    let longest: string[] = [];
    for (const reply of replies) {
      game.play(reply.uci);
      const rest = attack(left);
      game.undo();
      if (!rest) return null;
      if (rest.length + 1 > longest.length) longest = [reply.uci, ...rest];
    }
    return longest;
  };

  for (let n = 1; n <= moves; n += 1) {
    const line = attack(n);
    if (line) return line;
    if (aborted) return null;
  }
  return null;
}
