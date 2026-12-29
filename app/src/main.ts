import './style.css';
import { BoardRenderer, sideColorClass, type Arrow } from './board';
import { Engine, type Candidate } from './engine';
import { explainCandidate, type Insight } from './explain';
import { setupEditor } from './editor';
import { fenPieces, fenTurn, Game, loadRules, validatePosition } from './game';
import { isPass, parseUci, sameSquare } from './notation';
import { findForcedMate, findMateAgainstPassing } from './solve';
import { CHAPTERS, loadSolved, markSolved, onSolution, PUZZLES, type Puzzle } from './puzzles';
import { connectRelay, DEFAULT_RELAY_URL, normalizeRelayUrl, type RelayStatus } from './relay';
import { recognizeScreenshot } from './vision';
import {
  PIECE_HANJA,
  SETUP_LABEL,
  SIDE_NAME,
  type PieceKind,
  type Setup,
  type Side,
  type Square,
} from './types';

const STORAGE_KEY = 'janggi-coach:v1';
/** Whether hints are shown for every position without pressing the button. */
const AUTO_HINT_STORAGE_KEY = 'janggi-coach:auto-hint';
const MULTI_PV = 3;
/** How many moves of a hint's expected line are drawn on the board. */
const LINE_PLIES = 16;
/**
 * The engine sometimes ends a search with a line that is only a move or two long. Such a
 * line is continued by searching again from where it stops: this long per extra search,
 * and at most this many extra searches per candidate.
 */
const EXTEND_MOVETIME_MS = 400;
const EXTEND_ROUNDS = 4;
/** Thinking time of the search behind the hint button. */
const HINT_MOVETIME_MS = 10000;
/** Thinking time for the always-on evaluation shown in the status card. */
const EVAL_MOVETIME_MS = 800;
/** Centipawn scale of the evaluation bar: this much advantage fills about 73% of it. */
const EVAL_BAR_SCALE = 300;
/** Thinking time per computer move. The engine always plays at full strength. */
const COMPUTER_MOVETIME_MS = 1000;
/** Longest search for the defender's reply or a hint in a puzzle. */
const PUZZLE_JUDGE_MS = 1500;
/** Longest search for the answer line of a puzzle. */
const PUZZLE_ANSWER_MS = 4000;
/** Shortest pause before the defender's reply. */
const PUZZLE_REPLY_DELAY_MS = 650;

function $<T extends Element>(selector: string): T {
  const el = document.querySelector<T>(selector);
  if (!el) throw new Error(`요소를 찾지 못했습니다: ${selector}`);
  return el;
}

const els = {
  board: $<SVGSVGElement>('#board'),
  status: $<HTMLDivElement>('#status'),
  hintBtn: $<HTMLButtonElement>('#hint-btn'),
  hintList: $<HTMLOListElement>('#hint-list'),
  engineStatus: $<HTMLParagraphElement>('#engine-status'),
  computerBtn: $<HTMLButtonElement>('#computer-btn'),
  computerSwap: $<HTMLButtonElement>('#computer-swap'),
  passBtn: $<HTMLButtonElement>('#pass-btn'),
  trialBtn: $<HTMLButtonElement>('#trial-btn'),
  flipBtn: $<HTMLButtonElement>('#flip-btn'),
  moveList: $<HTMLOListElement>('#move-list'),
  navFirst: $<HTMLButtonElement>('#nav-first'),
  navBack: $<HTMLButtonElement>('#nav-back'),
  navForward: $<HTMLButtonElement>('#nav-forward'),
  navLast: $<HTMLButtonElement>('#nav-last'),
  setupPicker: $<HTMLDivElement>('#setup-picker'),
  newBtn: $<HTMLButtonElement>('#new-btn'),
  importBtn: $<HTMLButtonElement>('#import-btn'),
  importFile: $<HTMLInputElement>('#import-file'),
  importStatus: $<HTMLParagraphElement>('#import-status'),
  relayToggle: $<HTMLInputElement>('#relay-toggle'),
  trendReadout: $<HTMLSpanElement>('#trend-readout'),
  trendPlot: $<HTMLDivElement>('#trend-plot'),
  hintAuto: $<HTMLInputElement>('#hint-auto'),
  relayUrl: $<HTMLInputElement>('#relay-url'),
  relayStatus: $<HTMLParagraphElement>('#relay-status'),
  editBtn: $<HTMLButtonElement>('#edit-btn'),
  menuPlay: $<HTMLButtonElement>('#menu-play'),
  menuPuzzle: $<HTMLButtonElement>('#menu-puzzle'),
  puzzleTitle: $<HTMLHeadingElement>('#puzzle-title'),
  puzzleBody: $<HTMLDivElement>('#puzzle-body'),
};

interface Saved {
  cho: Setup;
  han: Setup;
  moves: string[];
  /** Number of moves currently on the board; the rest of `moves` are ahead of it. */
  ply: number;
  flipped: boolean;
  /** Start position when the game began from an imported or hand-made position. */
  fen?: string;
}

const isSetup = (v: unknown): v is Setup => typeof v === 'string' && v in SETUP_LABEL;

function loadSaved(): Saved | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as Partial<Saved>;
    if (!isSetup(data.cho) || !isSetup(data.han) || !Array.isArray(data.moves)) return null;
    const moves = data.moves.filter((m): m is string => typeof m === 'string');
    const ply = typeof data.ply === 'number' ? data.ply : moves.length;
    const fen = typeof data.fen === 'string' ? data.fen : undefined;
    return { cho: data.cho, han: data.han, moves, ply, flipped: data.flipped === true, fen };
  } catch {
    return null;
  }
}

const engine = new Engine();
let game!: Game;
/** Moves ahead of the current position after stepping back; future[0] is the next one. */
let future: string[] = [];
let selected: Square | null = null;
let flipped = false;
/** Setups picked for the next game, as they read on screen (see screenSetup). */
let picked: Record<Side, Setup> = { cho: 'mssm', han: 'mssm' };
let engineError: string | null = null;
let engineProgress = '엔진 준비 중…';

/** Hint state. Results from a search are dropped once the token changes. */
let hintToken = 0;
let thinking = false;
let hint: Candidate[] = [];
/** True when the hints on screen came from the cache instead of a fresh search. */
let hintCached = false;
/** True while short hint lines are being continued with extra searches. */
let extending = false;

/**
 * Explanations of hint candidates (see explain.ts), worked out for the selected candidate
 * only and kept for the page session like the hints themselves.
 */
const explanations = new Map<string, Insight[]>();
/** Key of the explanation being worked out, if any. */
let explainingKey: string | null = null;
let explainToken = 0;

interface CachedHint {
  movetimeMs: number;
  candidates: Candidate[];
}
/**
 * Finished hint searches, kept in memory for this page session only (a reload clears it).
 * Keyed by the exact game line, so asking again in the same position is instant.
 */
const hintCache = new Map<string, CachedHint>();
const HINT_CACHE_LIMIT = 300;

function hintCacheKey(): string {
  return `${game.initialFen}|${game.uciMoves.join(' ')}`;
}

/** An explanation belongs to one move in one position. */
function explanationKey(cand: Candidate): string {
  return `${hintCacheKey()}|${cand.move}`;
}

/** Starts working out why the selected candidate is recommended, unless already known. */
function explainSelected(): void {
  const cand = hint.find((c) => c.rank === selectedHint);
  if (!cand || thinking || !engine.ready) return;
  const key = explanationKey(cand);
  if (explainingKey === key) return;
  if (explanations.has(key)) {
    // Already worked out: just show it under the newly selected candidate.
    renderHints();
    return;
  }
  const token = ++explainToken;
  const forHint = hintToken;
  const alive = () => token === explainToken && forHint === hintToken;
  explainingKey = key;
  renderHints();
  explainCandidate(game, engine, cand, alive)
    .then((insights) => {
      if (!alive()) return;
      explainingKey = null;
      if (insights) {
        explanations.set(key, insights);
        if (explanations.size > HINT_CACHE_LIMIT * 3) {
          const oldest = explanations.keys().next().value;
          if (oldest !== undefined) explanations.delete(oldest);
        }
      }
      renderHints();
    })
    .catch(() => {
      if (!alive()) return;
      explainingKey = null;
      renderHints();
    });
}

function storeHint(key: string, entry: CachedHint): void {
  // Re-inserting moves the key to the end, so the oldest entry is always first.
  hintCache.delete(key);
  hintCache.set(key, entry);
  if (hintCache.size > HINT_CACHE_LIMIT) {
    const oldest = hintCache.keys().next().value;
    if (oldest !== undefined) hintCache.delete(oldest);
  }
}

/**
 * Rank of the selected hint (highlighted blue in the list); its expected line is drawn
 * on the board. It is only null while there are no hints.
 */
let selectedHint: number | null = null;

/** Engine evaluation of the current position, from Cho's point of view. */
interface Evaluation {
  type: 'cp' | 'mate';
  value: number;
  depth: number;
}
let evaluation: Evaluation | null = null;
/**
 * Where the best line found by the deep search leads, from Cho's point of view. That
 * search is the one behind the hint button; it starts by itself once the quick
 * evaluation is in, so the hint is usually ready before it is asked for.
 */
let expected: Evaluation | null = null;
/** True while the deep search is still refining `expected`. */
let expectedPending = false;
/** The deep search in progress, if any. */
let deep: { key: string; movetimeMs: number } | null = null;
let deepToken = 0;
let deepCandidates: Candidate[] = [];
/** True once the hint button was pressed for this position: the deep search is then shown. */
let hintWanted = false;
/** True from the moment the quick evaluation is scheduled until it has finished. */
let evalRunning = false;
/** True while `evaluation` still belongs to the previous position and a new one is on its way. */
let evalPending = false;
let evalToken = 0;
let evalTimer: number | undefined;

/** The side the computer plays, or null when one person plays both sides. */
let computerSide: Side | null = null;
let computerThinking = false;
let computerToken = 0;

type PuzzleTone = 'muted' | 'ok' | 'error';

/**
 * A mate puzzle in progress (see puzzles.ts). The user plays Han and the defence answers
 * by itself; the free-play tools are hidden until the puzzle is closed.
 */
interface PuzzleSession {
  puzzle: Puzzle;
  /** play: waiting for the user. busy: checking a move, replying or replaying. done: finished. */
  phase: 'play' | 'busy' | 'done';
  message: { text: string; tone: PuzzleTone };
  /** True once the answer has been played out; solving it afterwards does not count. */
  revealed: boolean;
  /** The winning line from the position on the board while the answer is shown. */
  answer: string[] | null;
}
let session: PuzzleSession | null = null;
/**
 * Set while the user is trying moves out: the game as it stood when trying began, which
 * leaving puts back untouched. Nothing played meanwhile is stored.
 */
let trial: { saved: Saved; computerSide: Side | null } | null = null;
/** The free-play game set aside while a puzzle is open. */
let stash: Saved | null = null;
/** Bumped whenever the puzzle position is replaced, so pending steps for the old one stop. */
let puzzleToken = 0;
let solvedPuzzles = new Set<string>();
/** The chapter whose puzzles the picker lists. */
let pickerChapter: number | null = null;

/** The side the user plays in a puzzle: whoever is to move in its start position. */
const puzzleSide = (puzzle: Puzzle): Side => fenTurn(puzzle.fen);
const PUZZLE_PROMPT = { text: '주어진 수 안에 외통을 만들어 보세요.', tone: 'muted' as PuzzleTone };

/**
 * The menu lives in the query string: `?menu=puzzle&puzzle=<id>` for a puzzle, nothing for
 * free play. A reload or a shared link therefore opens the same menu.
 */
function menuUrl(): string {
  const url = new URL(window.location.href);
  if (session) {
    url.searchParams.set('menu', 'puzzle');
    url.searchParams.set('puzzle', session.puzzle.id);
  } else {
    url.searchParams.delete('menu');
    url.searchParams.delete('puzzle');
  }
  return url.pathname + url.search + url.hash;
}

/** False until the address has been read at startup, so the first renders do not rewrite it. */
let menuReady = false;

/** Writes the menu on screen to the address bar. Changing menus adds a history entry. */
function syncMenuUrl(): void {
  if (!menuReady) return;
  const next = menuUrl();
  const current = window.location.pathname + window.location.search + window.location.hash;
  if (next === current) return;
  const wasPuzzle = new URLSearchParams(window.location.search).get('menu') === 'puzzle';
  if (wasPuzzle === (session !== null)) window.history.replaceState(null, '', next);
  else window.history.pushState(null, '', next);
}

/** The puzzle the address asks for, or null for free play. */
function urlPuzzle(): Puzzle | null {
  const params = new URLSearchParams(window.location.search);
  if (params.get('menu') !== 'puzzle') return null;
  const id = params.get('puzzle');
  return PUZZLES.find((p) => p.id === id) ?? PUZZLES.find((p) => !solvedPuzzles.has(p.id)) ?? PUZZLES[0] ?? null;
}

/** Shows the menu the address asks for (at startup and on back/forward). */
function applyMenuUrl(): void {
  const puzzle = urlPuzzle();
  if (!puzzle) closePuzzle();
  else if (session?.puzzle !== puzzle) openPuzzle(puzzle);
}

const renderer = new BoardRenderer(els.board, onSquareClick);

/** The engine scores from the side to move; store it from Cho's side so the sign is stable. */
function setEvaluation(cand: Candidate, turn: Side): void {
  const sign = turn === 'cho' ? 1 : -1;
  evaluation = { type: cand.score.type, value: cand.score.value * sign, depth: cand.depth };
  evalPending = false;
  noteEvaluation(hintCacheKey(), evaluation);
}

function setExpected(cand: Candidate, turn: Side): void {
  const sign = turn === 'cho' ? 1 : -1;
  expected = { type: cand.score.type, value: cand.score.value * sign, depth: cand.depth };
  noteEvaluation(hintCacheKey(), expected);
}

/**
 * The deepest evaluation seen for each position (keyed like the hint cache), from Cho's
 * point of view. The trend graph draws one point per move of the game from it.
 */
const evalTrail = new Map<string, Evaluation>();
/** Thinking time per position when the graph fills in moves that were never evaluated. */
const TRAIL_MOVETIME_MS = 300;
/** The move the pointer is over in the trend graph. */
let trendHover: number | null = null;

function noteEvaluation(key: string, value: Evaluation): void {
  const known = evalTrail.get(key);
  if (known && known.depth > value.depth) return;
  evalTrail.set(key, value);
  // Bound the memory of a long session; the oldest positions go first.
  if (evalTrail.size > 2000) evalTrail.delete(evalTrail.keys().next().value!);
}

/** Share of the bar (0-100) that belongs to Cho for an evaluation. */
function choShareOf({ type, value }: Evaluation): number {
  if (type === 'mate') return value > 0 ? 100 : 0;
  return 100 / (1 + Math.exp(-value / EVAL_BAR_SCALE));
}

/**
 * Evaluates the moves of the game that have no point in the trend graph yet, one short
 * search each. Runs once the engine has nothing else to do for the current position.
 */
async function fillTrail(stale: () => boolean): Promise<void> {
  if (session || !engine.ready) return;
  const fen = game.initialFen;
  const moves = [...game.uciMoves, ...future];
  const first = fenTurn(fen);
  for (let ply = 0; ply <= moves.length; ply += 1) {
    const prefix = moves.slice(0, ply);
    const key = `${fen}|${prefix.join(' ')}`;
    if (evalTrail.has(key)) continue;
    const result = await engine.analyze(fen, prefix, { movetimeMs: TRAIL_MOVETIME_MS, multiPv: 1 });
    if (stale()) return;
    const best = result.candidates[0];
    // A finished game has nothing to search; its last point stays empty.
    if (!best) continue;
    const mover: Side = ply % 2 === 0 ? first : first === 'cho' ? 'han' : 'cho';
    const sign = mover === 'cho' ? 1 : -1;
    noteEvaluation(key, { type: best.score.type, value: best.score.value * sign, depth: best.depth });
    renderTrend();
  }
}

function renderTrend(): void {
  const plot = els.trendPlot;
  if (session) {
    plot.replaceChildren();
    els.trendReadout.replaceChildren();
    return;
  }
  const fen = game.initialFen;
  const moves = [...game.uciMoves, ...future];
  const total = moves.length;
  const here = game.history.length;
  const points: (Evaluation | null)[] = [];
  for (let ply = 0; ply <= total; ply += 1) {
    points.push(evalTrail.get(`${fen}|${moves.slice(0, ply).join(' ')}`) ?? null);
  }

  // The plot stretches to the card, so everything is drawn in a fixed box of units.
  const W = 300;
  const H = 96;
  const PAD = 6;
  // The first move sits at the left edge and the tenth at the right one; a longer game
  // is squeezed so that its last move stays at the right edge.
  const x = (ply: number) => PAD + ((ply - 1) / trendSpan(total)) * (W - 2 * PAD);
  const y = (share: number) => PAD + ((100 - share) / 100) * (H - 2 * PAD);
  const mid = y(50);
  const f = (n: number) => n.toFixed(1);

  let line = '';
  let area = '';
  let dots = '';
  let run: number[] = [];
  const closeRun = () => {
    if (run.length === 1) {
      const ply = run[0]!;
      const py = y(choShareOf(points[ply]!));
      dots += `<line class="trend-dot" x1="${f(x(ply))}" y1="${f(py)}" x2="${f(x(ply))}" y2="${f(py)}"/>`;
    } else if (run.length > 1) {
      const path = run.map((ply) => `${f(x(ply))},${f(y(choShareOf(points[ply]!)))}`).join(' L');
      line += `M${path} `;
      area += `M${f(x(run[0]!))},${f(mid)} L${path} L${f(x(run[run.length - 1]!))},${f(mid)} Z `;
    }
    run = [];
  };
  // The graph starts at the first move; the start position has no point of its own.
  points.forEach((point, ply) => {
    if (point && ply > 0) run.push(ply);
    else closeRun();
  });
  closeRun();

  const marker = (ply: number, cls: string) =>
    `<line class="${cls}" x1="${f(x(ply))}" y1="0" x2="${f(x(ply))}" y2="${H}"/>`;
  const herePoint = here > 0 ? points[here] : null;
  const hereDot = herePoint
    ? `<line class="trend-here-dot" x1="${f(x(here))}" y1="${f(y(choShareOf(herePoint)))}" x2="${f(x(here))}" y2="${f(y(choShareOf(herePoint)))}"/>`
    : '';
  const hover = trendHover !== null && trendHover <= total && trendHover !== here ? marker(trendHover, 'trend-hover') : '';
  const known = points.filter((point, ply) => point && ply > 0).length;
  plot.innerHTML =
    `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="수마다의 형세 추이. ${total}수 가운데 ${known}개 국면이 계산되었습니다.">` +
    `<defs><clipPath id="trend-up"><rect x="0" y="0" width="${W}" height="${f(mid)}"/></clipPath>` +
    `<clipPath id="trend-down"><rect x="0" y="${f(mid)}" width="${W}" height="${f(H - mid)}"/></clipPath></defs>` +
    `<path class="trend-area-cho" clip-path="url(#trend-up)" d="${area}"/>` +
    `<path class="trend-area-han" clip-path="url(#trend-down)" d="${area}"/>` +
    `<line class="trend-mid" x1="0" y1="${f(mid)}" x2="${W}" y2="${f(mid)}"/>` +
    `${here > 0 ? marker(here, 'trend-here') : ''}${hover}` +
    `<path class="trend-line" d="${line}"/>${dots}${hereDot}</svg>` +
    '<span class="trend-side trend-side-top">초 유리</span><span class="trend-side trend-side-bottom">한 유리</span>';

  // The readout names the move under the pointer, or the one on the board.
  const shown = trendHover !== null && trendHover <= total ? trendHover : here;
  const value = points[shown];
  els.trendReadout.replaceChildren(
    el('span', 'muted', shown === 0 ? '시작 국면' : `${shown}수째`),
    el('strong', '', value ? evaluationText(value) : '계산 전'),
  );
}

/** The move of the game a pointer position in the trend graph stands for. */
function trendPlyAt(clientX: number): number {
  const rect = els.trendPlot.getBoundingClientRect();
  const total = game.history.length + future.length;
  if (total === 0) return 0;
  const pad = (6 / 300) * rect.width;
  const ratio = (clientX - rect.left - pad) / Math.max(1, rect.width - 2 * pad);
  return Math.max(1, Math.min(total, 1 + Math.round(ratio * trendSpan(total))));
}

/** Steps between the left and right edge of the trend graph: nine until the game passes ten moves. */
function trendSpan(total: number): number {
  return Math.max(9, total - 1);
}

function cancelBackgroundEval(): void {
  evalToken += 1;
  evalRunning = false;
  window.clearTimeout(evalTimer);
}

/** Evaluates the current position in the background, shortly after it settles. */
function scheduleEval(): void {
  cancelBackgroundEval();
  if (session || !engine.ready || game.outcome().over) return;
  // Keep showing the last value (dimmed) instead of snapping the bar back to the middle.
  evalPending = true;
  evalRunning = true;
  // A position searched before shows its expected evaluation at once.
  const known = hintCache.get(hintCacheKey())?.candidates.find((cand) => cand.rank === 1);
  if (known) setExpected(known, game.turn);
  const token = evalToken;
  // The short delay keeps stepping through the move list from starting a search per step.
  evalTimer = window.setTimeout(() => {
    if (token !== evalToken) return;
    const turn = game.turn;
    engine
      .analyze(game.initialFen, game.uciMoves, {
        movetimeMs: EVAL_MOVETIME_MS,
        multiPv: 1,
        onUpdate: (candidates) => {
          const best = candidates[0];
          if (token !== evalToken || !best) return;
          setEvaluation(best, turn);
          renderStatus();
        },
      })
      .then(() => {
        if (token !== evalToken) return;
        evalRunning = false;
        // Go straight on to the search behind the hint button.
        void startDeepSearch(HINT_MOVETIME_MS);
      })
      .catch(() => {
        if (token !== evalToken) return;
        evalRunning = false;
        if (hintWanted) void startDeepSearch(HINT_MOVETIME_MS);
      });
  }, 200);
}

function snapshot(): Saved {
  return {
    cho: game.choSetup,
    han: game.hanSetup,
    moves: [...game.uciMoves, ...future],
    ply: game.history.length,
    flipped,
    fen: game.customFen ?? undefined,
  };
}

function save(): void {
  // A puzzle is never stored; a reload comes back to the free-play game. Moves tried out
  // are not stored either, so a reload comes back to the game they started from.
  if (session || trial) return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot()));
  } catch {
    // Carry on without saving when storage is unavailable.
  }
}

function clearHint(): void {
  hintToken += 1;
  thinking = false;
  hint = [];
  hintCached = false;
  extending = false;
  selectedHint = null;
  hintWanted = false;
  deepToken += 1;
  deep = null;
  deepCandidates = [];
  expected = null;
  expectedPending = false;
  explainToken += 1;
  explainingKey = null;
  engine.stop();
}

/**
 * @param byPlay false when the position was reached by stepping through the move list;
 *   the computer then only moves if there is nothing ahead that it would overwrite.
 */
function afterPositionChange(byPlay = true): void {
  selected = null;
  clearHint();
  computerToken += 1;
  computerThinking = false;
  if (shouldComputerMove(byPlay)) startComputerMove();
  else scheduleEval();
  // With "always show" on, every new position gets its hint without a press.
  if (els.hintAuto.checked && !session) requestHint();
  save();
  render();
}

function shouldComputerMove(byPlay: boolean): boolean {
  return (
    computerSide === game.turn &&
    engine.ready &&
    !game.outcome().over &&
    (byPlay || future.length === 0)
  );
}

function startComputerMove(): void {
  // This search doubles as the evaluation of the position, so skip the background one.
  cancelBackgroundEval();
  evalPending = true;
  const token = ++computerToken;
  const turn = game.turn;
  computerThinking = true;
  engine
    .analyze(game.initialFen, game.uciMoves, {
      movetimeMs: COMPUTER_MOVETIME_MS,
      multiPv: 1,
      onUpdate: (candidates) => {
        const best = candidates[0];
        if (token !== computerToken || !best) return;
        setEvaluation(best, turn);
        renderStatus();
      },
    })
    .then((result) => {
      if (token !== computerToken) return;
      computerThinking = false;
      if (result.bestMove) playMove(result.bestMove);
      else render();
    })
    .catch(() => {
      if (token !== computerToken) return;
      computerThinking = false;
      render();
    });
}

/** Starts or stops playing against the computer from the position on the board. */
function toggleComputer(): void {
  if (computerSide) {
    computerSide = null;
    afterPositionChange(false);
    return;
  }
  // The user keeps the side that is about to move; the computer takes the other one.
  computerSide = game.turn === 'cho' ? 'han' : 'cho';
  // Continue from the position shown, dropping any moves ahead of it.
  future = [];
  afterPositionChange();
}

/**
 * Starts trying moves out from the position on the board, or leaves and puts the game
 * back exactly as it was when trying began (moves, position in them, board side and
 * the computer opponent).
 */
function toggleTrial(): void {
  if (session) return;
  if (!trial) {
    trial = { saved: snapshot(), computerSide };
    // Both sides are the user's while trying; the computer can be switched on again.
    computerSide = null;
    afterPositionChange(false);
    return;
  }
  const back = trial;
  trial = null;
  flipped = back.saved.flipped;
  computerSide = back.computerSide;
  startNewGame(back.saved.cho, back.saved.han, back.saved.moves, back.saved.ply, back.saved.fen ?? null);
  syncSetupPickers();
}

/**
 * The setup pickers describe the back rank as it reads on screen, left to right.
 * Internally a setup is stored from each side's own seat, so the side drawn at
 * the top of the board (which faces the viewer) reads mirrored.
 */
function screenSetup(side: Side, setup: Setup): Setup {
  const topSide: Side = flipped ? 'cho' : 'han';
  return side === topSide ? ([...setup].reverse().join('') as Setup) : setup;
}

function syncSetupPickers(): void {
  picked = {
    cho: screenSetup('cho', game.choSetup),
    han: screenSetup('han', game.hanSetup),
  };
  renderSetupPicker();
}

/** Draws each setup as the back rank it produces, so the choice looks like the board. */
function renderSetupPicker(): void {
  const top: Side = flipped ? 'cho' : 'han';
  const bottom: Side = flipped ? 'han' : 'cho';
  els.setupPicker.replaceChildren();
  for (const side of [top, bottom]) {
    const group = el('div', 'setup-group');
    group.setAttribute('role', 'radiogroup');
    group.setAttribute('aria-label', `${SIDE_NAME[side]} 상차림`);
    const title = el('div', 'setup-title');
    title.append(
      el('span', `turn-dot small ${sideColorClass(side)}`),
      el('strong', sideColorClass(side), SIDE_NAME[side]),
      el('span', 'muted', side === top ? '화면 위쪽' : '화면 아래쪽'),
    );
    const options = el('div', 'setup-options');
    for (const setup of Object.keys(SETUP_LABEL) as Setup[]) {
      const selected = picked[side] === setup;
      const option = el('button', `setup-option${selected ? ' selected' : ''}`);
      option.type = 'button';
      option.dataset.side = side;
      option.dataset.setup = setup;
      option.setAttribute('role', 'radio');
      option.setAttribute('aria-checked', String(selected));

      // Chariot + pair | pair + chariot, left to right as drawn on screen. The guards
      // never move, so they are left out to keep the pieces large enough to read.
      const kinds = [...setup].map((c): PieceKind => (c === 'm' ? 'n' : 'b'));
      const rank: [PieceKind, boolean][] = [
        ['r', false],
        [kinds[0]!, true],
        [kinds[1]!, true],
        [kinds[2]!, true],
        [kinds[3]!, true],
        ['r', false],
      ];
      const row = el('span', `setup-rank ${sideColorClass(side)}`);
      rank.forEach(([kind, varies], i) => {
        if (i === 3) row.append(el('span', 'setup-gap'));
        row.append(el('span', varies ? 'setup-chip varies' : 'setup-chip', PIECE_HANJA[side][kind]));
      });
      option.append(row, el('span', 'setup-name', SETUP_LABEL[setup]));
      option.addEventListener('click', () => {
        picked[side] = setup;
        renderSetupPicker();
      });
      options.append(option);
    }
    group.append(title, options);
    els.setupPicker.append(group);
  }
}

/** Plays a move from the current position. A move off the stored line discards what was ahead. */
function playMove(uci: string): void {
  if (!game.play(uci)) return;
  if (future[0] === uci) future.shift();
  else future = [];
  afterPositionChange();
}

/** Steps back or forward through the game without deleting any moves. */
function goTo(ply: number): void {
  if (session) {
    puzzleGoTo(ply);
    return;
  }
  if (!moveTo(ply)) return;
  afterPositionChange(false);
}

/** Moves the board to `ply`, keeping the moves ahead in `future`. False when already there. */
function moveTo(ply: number): boolean {
  const target = Math.max(0, Math.min(ply, game.history.length + future.length));
  if (target === game.history.length) return false;
  while (game.history.length > target) {
    future.unshift(game.history[game.history.length - 1]!.move.uci);
    game.undo();
  }
  while (game.history.length < target) {
    const next = future[0];
    if (next === undefined || !game.play(next)) break;
    future.shift();
  }
  return true;
}

/** Clicks landing on the same piece count as one gesture while they come this close together. */
const GESTURE_GAP_MS = 450;
let gesture = { piece: '', count: 0, at: 0 };

/**
 * Describes repeated clicks on a piece as a short phrase and offers it to the sealed note
 * (see seal.ts). The right gesture opens the note, which holds new labels for the two
 * generals; the same gesture again turns them back.
 */
function noteGesture(sq: Square): void {
  const clicked = game.pieceAt(sq);
  const now = performance.now();
  const piece = clicked ? `${clicked.side}:${clicked.kind}` : '';
  const continues = piece !== '' && piece === gesture.piece && now - gesture.at < GESTURE_GAP_MS;
  gesture = { piece, count: continues ? gesture.count + 1 : 1, at: now };
  if (piece === '' || gesture.count < 2) return;
  const phrase = `${piece}:${gesture.count}`;
  void (async () => {
    const { unseal } = await import('./seal');
    const note = await unseal(phrase);
    if (note === null) return;
    try {
      const labels = JSON.parse(note) as { cho?: unknown; han?: unknown };
      if (typeof labels.cho !== 'string' || typeof labels.han !== 'string') return;
      await renderer.relabelGenerals(
        renderer.generalsRelabelled ? {} : { cho: labels.cho, han: labels.han },
      );
    } catch {
      // A note that cannot be read is simply ignored.
    }
  })();
}

function onSquareClick(sq: Square): void {
  noteGesture(sq);
  if (game.outcome().over || computerThinking) return;
  if (session && session.phase !== 'play') return;
  if (selected) {
    const from = selected;
    if (sameSquare(from, sq)) {
      selected = null;
      render();
      return;
    }
    const move = game
      .legalMoves()
      .find((m) => !isPass(m) && sameSquare(m.from, from) && sameSquare(m.to, sq));
    if (move) {
      if (session) void puzzleMove(move.uci);
      else playMove(move.uci);
      return;
    }
  }
  const piece = game.pieceAt(sq);
  selected = piece && piece.side === game.turn ? sq : null;
  render();
}

function startNewGame(
  cho: Setup,
  han: Setup,
  moves: string[] = [],
  ply = moves.length,
  customFen: string | null = null,
): void {
  // Any new game replaces an open puzzle, including one started by an import.
  session = null;
  stash = null;
  trial = null;
  puzzleToken += 1;
  game?.dispose();
  game = new Game(cho, han, moves, customFen);
  future = [];
  afterPositionChange();
  goTo(ply);
}

const sleep = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));

function resetPuzzleBoard(puzzle: Puzzle): void {
  puzzleToken += 1;
  game.dispose();
  // Puzzles follow the bikjang rule their source assumes: generals may not be left facing.
  game = new Game('mssm', 'mssm', [], puzzle.fen, { noBikjang: true });
  future = [];
  selected = null;
}

function openPuzzle(puzzle: Puzzle): void {
  pickerChapter = puzzle.chapter;
  // A puzzle opened while trying moves out ends that; the game set aside is the real one.
  if (!session) stash = trial?.saved ?? snapshot();
  trial = null;
  computerSide = null;
  computerToken += 1;
  computerThinking = false;
  clearHint();
  cancelBackgroundEval();
  session = {
    puzzle,
    phase: 'play',
    message: PUZZLE_PROMPT,
    revealed: false,
    answer: null,
  };
  // The side the user plays sits at the bottom.
  flipped = puzzleSide(puzzle) === 'han';
  resetPuzzleBoard(puzzle);
  render();
}

function retryPuzzle(): void {
  if (!session) return;
  engine.stop();
  session.phase = 'play';
  session.message = PUZZLE_PROMPT;
  session.answer = null;
  resetPuzzleBoard(session.puzzle);
  render();
}

/** Closes the puzzle and puts the free-play game back. */
function closePuzzle(): void {
  if (!session) return;
  const back = stash;
  engine.stop();
  if (back) {
    flipped = back.flipped;
    startNewGame(back.cho, back.han, back.moves, back.ply, back.fen ?? null);
  } else {
    startNewGame('mssm', 'mssm');
  }
  syncSetupPickers();
}

/**
 * Searches the puzzle position and stops as soon as the result is good enough (by default
 * any forced mate); otherwise the search runs for the whole time allowed.
 */
async function puzzleSearch(
  movetimeMs: number,
  enough: (cand: Candidate) => boolean = (cand) => cand.score.type === 'mate',
): Promise<Candidate | null> {
  let latest: Candidate | null = null;
  const result = await engine.analyze(game.initialFen, game.uciMoves, {
    movetimeMs,
    multiPv: 1,
    // The engine does not know the puzzle's bikjang rule; keep its first move legal here.
    searchMoves: game.legalMoves().map((move) => move.uci),
    onUpdate: (candidates) => {
      latest = candidates[0] ?? latest;
      if (latest && enough(latest)) engine.stop();
    },
  });
  return result.candidates[0] ?? latest;
}

const isCheckmate = () => game.inCheck() && game.legalMoves().length === 0;

/** Moves the user has made in the puzzle position on the board. */
const puzzleMovesUsed = () => Math.ceil(game.history.length / 2);

const PUZZLE_MATED = '거꾸로 외통을 당했습니다.';
const PUZZLE_FAILED = '주어진 수 안에 외통을 만들지 못했습니다.';

/**
 * Plays the user's move in a puzzle and lets the engine answer it. Nothing is said about
 * whether the move was right: the user simply has `mateIn` moves to deliver the mate.
 */
async function puzzleMove(uci: string): Promise<void> {
  const s = session;
  if (!s || s.phase !== 'play' || !game.play(uci)) return;
  const token = puzzleToken;
  // A new move replaces whatever was ahead of this position.
  future = [];
  s.phase = 'busy';
  s.answer = null;
  selected = null;

  if (isCheckmate()) {
    s.phase = 'done';
    if (!s.revealed) {
      markSolved(s.puzzle.id);
      solvedPuzzles = loadSolved();
    }
    s.message = { text: '외통입니다! 문제를 풀었습니다.', tone: 'ok' };
    render();
    return;
  }
  if (game.outcome().over || puzzleMovesUsed() >= s.puzzle.mateIn) {
    s.phase = 'done';
    s.message = { text: PUZZLE_FAILED, tone: 'error' };
    render();
    return;
  }

  const defender = puzzleSide(s.puzzle) === 'han' ? '초' : '한';
  s.message = { text: `${defender} 차례입니다…`, tone: 'muted' };
  render();
  let reply: string | null = null;
  if (s.puzzle.defence === 'still') {
    // Cho stands still: the stored reply on the stored line, otherwise a pass. Only a
    // check off that line makes it look for a move.
    await sleep(PUZZLE_REPLY_DELAY_MS);
    if (token !== puzzleToken) return;
    const played = game.uciMoves;
    reply = onSolution(s.puzzle, played) ? (s.puzzle.solution[played.length] ?? null) : null;
    if (!reply && !game.inCheck()) reply = game.passMove()?.uci ?? null;
    if (!reply && engine.ready) {
      const cand = await puzzleSearch(PUZZLE_JUDGE_MS);
      if (token !== puzzleToken) return;
      reply = cand?.move ?? null;
    }
    reply ??= game.legalMoves()[0]?.uci ?? null;
  } else if (engine.ready) {
    const [cand] = await Promise.all([puzzleSearch(PUZZLE_JUDGE_MS), sleep(PUZZLE_REPLY_DELAY_MS)]);
    if (token !== puzzleToken) return;
    reply = cand?.move ?? null;
  } else {
    // Without the engine only the printed line can be followed, with its printed replies.
    const moves = game.uciMoves;
    reply = onSolution(s.puzzle, moves) ? (s.puzzle.solution[moves.length] ?? null) : null;
    await sleep(PUZZLE_REPLY_DELAY_MS);
    if (token !== puzzleToken) return;
    if (!reply) {
      game.undo();
      s.phase = 'play';
      s.message = { text: '엔진이 준비되면 이 수를 둘 수 있습니다. 잠시 뒤에 다시 두어 주세요.', tone: 'error' };
      render();
      return;
    }
  }
  if (reply) game.play(reply);
  if (game.outcome().over) {
    s.phase = 'done';
    s.message = { text: isCheckmate() ? PUZZLE_MATED : PUZZLE_FAILED, tone: 'error' };
  } else {
    s.phase = 'play';
    s.message = { text: '이어서 두세요.', tone: 'muted' };
  }
  render();
}

/**
 * Steps through the moves of a puzzle like the move list of a game, but only stops where
 * the user is to move (or at the very end), since the defence is not the user's to play.
 */
function puzzleGoTo(ply: number): void {
  const s = session;
  if (!s || s.phase === 'busy') return;
  const here = game.history.length;
  const total = here + future.length;
  let target = Math.max(0, Math.min(ply, total));
  // The user moves on even plies; round away from the current position.
  if (target % 2 === 1 && target !== total) target += target > here ? 1 : -1;
  if (!moveTo(target)) return;
  s.answer = null;
  selected = null;
  if (isCheckmate() && game.turn !== puzzleSide(s.puzzle)) {
    s.phase = 'done';
    s.message = { text: '외통으로 끝난 국면입니다.', tone: 'ok' };
  } else if (game.outcome().over || game.turn !== puzzleSide(s.puzzle)) {
    s.phase = 'done';
    s.message = { text: isCheckmate() ? PUZZLE_MATED : PUZZLE_FAILED, tone: 'error' };
  } else {
    s.phase = 'play';
    s.message = game.history.length === 0 ? PUZZLE_PROMPT : { text: '이어서 두세요.', tone: 'muted' };
  }
  render();
}

/**
 * Shows or hides the answer: the winning line from the position on the board, drawn as
 * numbered arrows like the expected line of a hint in free play.
 */
async function togglePuzzleAnswer(): Promise<void> {
  const s = session;
  if (!s || s.phase !== 'play') return;
  if (s.answer) {
    s.answer = null;
    s.message = { text: '이어서 두세요.', tone: 'muted' };
    render();
    return;
  }
  const token = puzzleToken;
  const left = s.puzzle.mateIn - puzzleMovesUsed();
  const moves = game.uciMoves;
  let line: string[] | null = null;
  if (s.puzzle.defence === 'still') {
    // The engine's idea of a pass does not fit a defender that stands still.
    line = onSolution(s.puzzle, moves) ? s.puzzle.solution.slice(moves.length) : findMateAgainstPassing(game, left);
  } else if (engine.ready) {
    s.phase = 'busy';
    s.message = { text: '정답을 찾는 중…', tone: 'muted' };
    render();
    // Keep looking until the mate fits in the moves that are left.
    const fits = (cand: Candidate) => cand.score.type === 'mate' && cand.score.value > 0 && cand.score.value <= left;
    const cand = await puzzleSearch(PUZZLE_ANSWER_MS, fits);
    if (token !== puzzleToken) return;
    // The engine overlooks some mates; a plain search of every move settles those.
    if (!cand || !fits(cand)) line = findForcedMate(game, left);
    // Failing that, a mate the engine did find is still worth showing, even a longer one.
    if (!line && cand && cand.score.type === 'mate' && cand.score.value > 0) {
      line = cand.pv;
      // The engine often cuts a mating line short; read on from its end up to the mate.
      for (let round = 0; round < 2 * cand.score.value; round += 1) {
        const status = game.lineStatus(line);
        if (status.over || status.played < line.length) break;
        const more = await engine.analyze(game.initialFen, [...moves, ...line], {
          movetimeMs: EXTEND_MOVETIME_MS,
          multiPv: 1,
        });
        if (token !== puzzleToken) return;
        const tail = more.candidates[0]?.pv ?? (more.bestMove ? [more.bestMove] : []);
        if (tail.length === 0) break;
        line = [...line, ...tail];
      }
      // Drop whatever the puzzle's own rules do not allow from the engine's line.
      line = line.slice(0, game.lineStatus(line).played);
    }
    s.phase = 'play';
  } else if (onSolution(s.puzzle, moves)) {
    // Without the engine only the printed line is known.
    line = s.puzzle.solution.slice(moves.length);
  }
  if (line && line.length > 0) {
    s.answer = line;
    s.revealed = true;
    selected = null;
    s.message = { text: '화살표의 번호 순서가 정답 수순입니다.', tone: 'muted' };
  } else {
    s.message = {
      text: engine.ready || s.puzzle.defence === 'still'
        ? '이 국면에서는 남은 수 안에 외통이 없습니다.'
        : '엔진이 준비되면 정답을 볼 수 있습니다.',
      tone: 'error',
    };
  }
  render();
}

/**
 * The moves a puzzle allows, drawn as one stone per move in the colour of the side the
 * user plays; the ones already spent are filled in.
 */
function movePips(puzzle: Puzzle, used: number, className: string): HTMLElement {
  const row = el('span', `${className} ${sideColorClass(puzzleSide(puzzle))}`);
  row.setAttribute('role', 'img');
  row.setAttribute('aria-label', `${puzzle.mateIn}수 가운데 ${used}수 사용`);
  row.title = `${puzzle.mateIn}수 안에 외통`;
  for (let i = 0; i < puzzle.mateIn; i += 1) row.append(el('span', i < used ? 'pip pip-used' : 'pip'));
  return row;
}

function renderPuzzle(): void {
  document.body.classList.toggle('puzzle-mode', session !== null);
  syncMenuUrl();
  for (const [item, on] of [[els.menuPlay, session === null], [els.menuPuzzle, session !== null]] as const) {
    item.classList.toggle('menu-on', on);
    item.setAttribute('aria-current', on ? 'page' : 'false');
  }
  const body = els.puzzleBody;
  body.replaceChildren();
  const s = session;
  els.puzzleTitle.textContent = s ? `묘수풀이 ${s.puzzle.chapter}장 문제 ${s.puzzle.number}` : '박보 묘수풀이';

  // One tab per chapter; the grid below lists the puzzles of the chapter picked.
  const chapter = pickerChapter ?? s?.puzzle.chapter ?? PUZZLES[0]!.chapter;
  const inChapter = PUZZLES.filter((puzzle) => puzzle.chapter === chapter);
  const solvedCount = inChapter.filter((puzzle) => solvedPuzzles.has(puzzle.id)).length;
  const pickerHead = el('div', 'puzzle-picker-head');
  const tabs = el('div', 'puzzle-tabs');
  tabs.setAttribute('role', 'tablist');
  for (const no of [...new Set(PUZZLES.map((puzzle) => puzzle.chapter))]) {
    const tab = el('button', `puzzle-tab${no === chapter ? ' puzzle-tab-on' : ''}`, `${no}장 ${CHAPTERS[no] ?? ''}`.trim());
    tab.type = 'button';
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-selected', String(no === chapter));
    tab.addEventListener('click', () => {
      pickerChapter = no;
      renderPuzzle();
    });
    tabs.append(tab);
  }
  pickerHead.append(tabs, el('span', 'muted', `${inChapter.length}문제 가운데 ${solvedCount}문제 풀었음`));
  const picker = el('div', 'puzzle-picker');
  for (const puzzle of inChapter) {
    const solved = solvedPuzzles.has(puzzle.id);
    const current = s?.puzzle.id === puzzle.id;
    const chip = el('button', `btn puzzle-chip${current ? ' btn-on' : ''}${solved ? ' puzzle-chip-solved' : ''}`);
    chip.type = 'button';
    chip.textContent = String(puzzle.number);
    chip.title = `${puzzle.chapter}장 문제 ${puzzle.number} · ${puzzle.mateIn}수 외통${solved ? ' · 풀었음' : ''}`;
    chip.setAttribute('aria-label', chip.title);
    if (current) chip.setAttribute('aria-current', 'true');
    chip.addEventListener('click', () => openPuzzle(puzzle));
    picker.append(chip);
  }

  if (!s) {
    body.append(el('p', 'muted', '먼저 두는 쪽이 상대를 외통으로 잡는 문제입니다. 문제를 고르세요.'), pickerHead, picker);
    return;
  }

  const mine = puzzleSide(s.puzzle);
  const goal = el('div', 'puzzle-goal');
  goal.append(
    el('strong', sideColorClass(mine), `${SIDE_NAME[mine]} 차례`),
    movePips(s.puzzle, puzzleMovesUsed(), 'pips'),
  );
  const message = el('p', `puzzle-message puzzle-${s.message.tone}`, s.message.text);
  message.setAttribute('role', 'status');

  const actions = el('div', 'row wrap');
  const action = (label: string, run: () => void, disabled = false, cls = 'btn') => {
    const button = el('button', cls, label);
    button.type = 'button';
    button.disabled = disabled;
    button.addEventListener('click', run);
    actions.append(button);
  };
  const playing = s.phase === 'play';
  action(s.answer ? '정답 숨기기' : '정답 보기', () => void togglePuzzleAnswer(), !playing, s.answer ? 'btn btn-on' : 'btn');
  // A pass is a legal move, and now and then the waiting move a puzzle calls for.
  action('한수쉼', () => {
    const pass = game.passMove();
    if (pass) void puzzleMove(pass.uci);
  }, !playing || game.passMove() === null);
  action('다시 풀기', retryPuzzle, game.history.length === 0 && playing);

  body.append(goal, message);
  if (s.answer) {
    // The same numbered list a hint shows for its expected line.
    const steps = el('ol', 'hint-steps');
    game.describeLine(s.answer, s.answer.length).forEach((text, i) => {
      const step = el('li', `hint-step ${sideColorClass(i % 2 === 0 ? mine : mine === 'cho' ? 'han' : 'cho')}`);
      step.append(el('span', 'hint-step-no', String(i + 1)), el('span', '', text));
      steps.append(step);
    });
    body.append(steps);
  }
  body.append(actions, pickerHead, picker);
}

/** Shows the deep search of this position: from the cache, in progress, or started now. */
function requestHint(): void {
  if (!engine.ready || thinking || computerThinking || game.outcome().over) return;
  const movetimeMs = HINT_MOVETIME_MS;
  const cacheKey = hintCacheKey();
  hintWanted = true;
  // The best move starts out selected, so its line shows up without any interaction.
  selectedHint = 1;

  // Reuse an earlier search of this position unless a longer one is being asked for now.
  const cached = hintCache.get(cacheKey);
  if (cached && cached.movetimeMs >= movetimeMs) {
    showCachedHint(cacheKey, cached);
    return;
  }

  thinking = true;
  hintCached = false;
  const running = deep !== null && deep.key === cacheKey && deep.movetimeMs >= movetimeMs;
  hint = running ? deepCandidates : [];
  render();
  // Already on its way, or about to start right after the quick evaluation.
  if (running || evalRunning) return;
  void startDeepSearch(movetimeMs);
}

function showCachedHint(cacheKey: string, cached: CachedHint): void {
  storeHint(cacheKey, cached);
  hint = cached.candidates;
  hintCached = true;
  thinking = false;
  extending = false;
  render();
  explainSelected();
}

/**
 * Searches the current position the way a hint does and keeps the result in the hint
 * cache. It feeds the expected evaluation as it goes, and the hint list too once the
 * hint button has been pressed.
 */
async function startDeepSearch(movetimeMs: number): Promise<void> {
  if (session || !engine.ready || computerThinking || game.outcome().over) return;
  const cacheKey = hintCacheKey();
  const turn = game.turn;
  const cached = hintCache.get(cacheKey);
  if (cached && cached.movetimeMs >= movetimeMs) {
    const best = cached.candidates.find((cand) => cand.rank === 1);
    if (best) setExpected(best, turn);
    expectedPending = false;
    if (hintWanted) showCachedHint(cacheKey, cached);
    else renderStatus();
    renderTrend();
    const position = hintToken;
    void fillTrail(() => position !== hintToken);
    return;
  }

  const token = ++deepToken;
  const position = hintToken;
  const stale = () => token !== deepToken || position !== hintToken;
  const show = (candidates: Candidate[]) => {
    deepCandidates = candidates;
    const best = candidates.find((cand) => cand.rank === 1);
    if (best) setExpected(best, turn);
    if (hintWanted) {
      hint = candidates;
      render();
    } else {
      renderStatus();
    }
  };
  deep = { key: cacheKey, movetimeMs };
  deepCandidates = [];
  expectedPending = true;
  renderStatus();
  try {
    const result = await engine.analyze(game.initialFen, game.uciMoves, {
      movetimeMs,
      multiPv: MULTI_PV,
      onUpdate: (candidates) => {
        if (!stale()) show(candidates);
      },
    });
    if (stale()) return;
    show(result.candidates);
    await extendShortLines(stale, show);
    if (stale()) return;
    // Only searches that ran to the end get here; interrupted ones are never cached.
    if (deepCandidates.length > 0) storeHint(cacheKey, { movetimeMs, candidates: deepCandidates });
  } catch (err) {
    if (stale()) return;
    if (hintWanted) engineError = err instanceof Error ? err.message : String(err);
  }
  deep = null;
  expectedPending = false;
  if (hintWanted) {
    thinking = false;
    extending = false;
    render();
    explainSelected();
  } else {
    renderStatus();
    renderTrend();
  }
  // The engine is free now: fill in the moves the graph has no point for.
  void fillTrail(stale);
}

/**
 * Continues every line of the deep search that stopped short of LINE_PLIES by searching
 * again from the position where it ends, and appending what the engine expects from there.
 */
async function extendShortLines(stale: () => boolean, show: (candidates: Candidate[]) => void): Promise<void> {
  const fen = game.initialFen;
  const played = game.uciMoves;
  for (const rank of deepCandidates.map((cand) => cand.rank)) {
    for (let round = 0; round < EXTEND_ROUNDS; round += 1) {
      const cand = deepCandidates.find((c) => c.rank === rank);
      if (!cand || cand.pv.length >= LINE_PLIES) break;
      // Nothing to add when the line already runs to the end of the game.
      const status = game.lineStatus(cand.pv);
      if (status.over || status.played < cand.pv.length) break;
      if (hintWanted && !extending) {
        extending = true;
        render();
      }
      const more = await engine.analyze(fen, [...played, ...cand.pv], {
        movetimeMs: EXTEND_MOVETIME_MS,
        multiPv: 1,
      });
      if (stale()) return;
      const tail = more.candidates[0]?.pv ?? (more.bestMove ? [more.bestMove] : []);
      if (tail.length === 0) break;
      show(deepCandidates.map((c) => (c.rank === rank ? { ...c, pv: [...c.pv, ...tail] } : c)));
    }
  }
}

function formatScore(cand: Candidate, turn: Side): string {
  const other: Side = turn === 'cho' ? 'han' : 'cho';
  const { type, value } = cand.score;
  if (type === 'mate') {
    const winner = value > 0 ? turn : other;
    return `${SIDE_NAME[winner]} ${Math.abs(value)}수 외통`;
  }
  if (value === 0) return '균형';
  const ahead = value > 0 ? turn : other;
  return `${SIDE_NAME[ahead]} +${(Math.abs(value) / 100).toFixed(2)}`;
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = '',
  text = '',
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function renderStatus(): void {
  renderStatusCard();
  renderTrend();
}

function renderStatusCard(): void {
  const outcome = game.outcome();
  const score = game.score();
  const box = els.status;
  box.replaceChildren();

  const headline = el('div', 'status-headline');
  if (outcome.over) {
    headline.append(
      el(
        'strong',
        outcome.winner ? sideColorClass(outcome.winner) : '',
        outcome.winner ? `${SIDE_NAME[outcome.winner]} 승` : '무승부',
      ),
      el('span', 'muted', ` · ${outcome.reason}`),
    );
  } else {
    headline.append(
      el('span', `turn-dot ${sideColorClass(game.turn)}`),
      el('strong', sideColorClass(game.turn), `${SIDE_NAME[game.turn]} 차례`),
    );
    if (game.inCheck()) headline.append(el('span', 'badge-check', '장군!'));
    if (computerThinking) headline.append(el('span', 'muted', '컴퓨터 생각 중…'));
  }
  if (trial) headline.append(el('span', 'badge-trial', '놓아보기 중'));
  // Scores and the evaluation would give a mate puzzle away.
  if (session) {
    box.append(headline);
    return;
  }

  const scores = el('div', 'status-scores');
  scores.append(
    el('span', 'side-cho', `초 ${score.cho}점`),
    el('span', 'muted', ' : '),
    el('span', 'side-han', `한 ${score.han}점`),
    el(
      'span',
      'muted',
      future.length > 0
        ? ` · ${game.history.length}/${game.history.length + future.length}수 (되돌아보는 중)`
        : ` · ${game.history.length}수째`,
    ),
  );
  box.append(headline, scores, evaluationRow(outcome));
}

/** A bar split between Cho (left) and Han (right), plus the engine's number. */
function evaluationRow(outcome: ReturnType<Game['outcome']>): HTMLElement {
  let choShare = 50;
  let text: string;
  let detail = '';
  if (outcome.over) {
    choShare = outcome.winner === 'cho' ? 100 : outcome.winner === 'han' ? 0 : 50;
    text = outcome.winner ? `${SIDE_NAME[outcome.winner]} 승` : '무승부';
  } else if (!evaluation) {
    text = engineError ? '계산할 수 없습니다' : '계산 중…';
  } else {
    const { type, value, depth } = evaluation;
    choShare = type === 'mate' ? (value > 0 ? 100 : 0) : 100 / (1 + Math.exp(-value / EVAL_BAR_SCALE));
    text = evaluationText(evaluation);
    detail = evalPending ? '계산 중…' : `깊이 ${depth}`;
  }

  const row = el('div', !outcome.over && evaluation && evalPending ? 'eval eval-pending' : 'eval');
  const bar = el('div', 'eval-bar');
  bar.setAttribute('role', 'img');
  bar.setAttribute('aria-label', `형세: ${text}`);
  const fill = el('div', 'eval-fill');
  fill.style.width = `${choShare.toFixed(1)}%`;
  bar.append(fill, el('div', 'eval-mid'));
  const label = el('div', 'eval-label');
  const leader: Side | null =
    outcome.over ? (outcome.winner ?? null) : evaluation && evaluation.value !== 0
      ? evaluation.value > 0 ? 'cho' : 'han'
      : null;
  label.append(el('span', 'muted', '형세'), el('strong', leader ? sideColorClass(leader) : '', text));
  // Where the best line leads, as far as the deep search has got.
  if (!outcome.over && evaluation && expected) {
    const ahead = expected.value !== 0 ? (expected.value > 0 ? 'cho' : 'han') : null;
    const forecast = el('span', expectedPending ? 'eval-expected eval-expected-pending' : 'eval-expected');
    forecast.title = '가장 좋은 수순대로 두었을 때 예상되는 형세';
    forecast.append(
      el('span', 'muted', '→ 예상'),
      el('strong', ahead ? sideColorClass(ahead) : '', evaluationText(expected)),
    );
    label.append(forecast);
    if (!evalPending) detail = expectedPending ? '예상 계산 중…' : `깊이 ${expected.depth}`;
  } else if (!outcome.over && evaluation && expectedPending && !evalPending) {
    detail = '예상 계산 중…';
  }
  label.append(el('span', 'muted eval-detail', detail));
  row.append(bar, label);
  return row;
}

function evaluationText({ type, value }: Evaluation): string {
  const ahead: Side = value >= 0 ? 'cho' : 'han';
  if (type === 'mate') return `${SIDE_NAME[ahead]} ${Math.abs(value)}수 외통`;
  return value === 0 ? '균형' : `${SIDE_NAME[ahead]} +${(Math.abs(value) / 100).toFixed(2)}`;
}

function renderHints(): void {
  // The list is rebuilt on every engine update, so carry keyboard focus over to the new item.
  const active = document.activeElement;
  const refocus =
    active instanceof HTMLElement && els.hintList.contains(active) ? active.dataset.rank : undefined;

  els.hintList.replaceChildren();
  const turn = game.turn;
  for (const cand of hint) {
    const line = game.describeLine(cand.pv, LINE_PLIES);
    if (line.length === 0) continue;
    const rank = cand.rank;
    const item = el('li', 'hint-item');
    item.dataset.rank = String(rank);
    item.tabIndex = 0;
    item.setAttribute('role', 'button');

    // Click (or Enter/Space) selects a hint. One hint always stays selected.
    const select = () => {
      if (selectedHint === rank) return;
      selectedHint = rank;
      renderHintFocus();
      explainSelected();
    };
    item.addEventListener('click', select);
    item.addEventListener('keydown', (ev) => {
      if (ev.key !== 'Enter' && ev.key !== ' ') return;
      ev.preventDefault();
      select();
    });

    const head = el('div', 'hint-head');
    head.append(
      el('span', 'hint-rank', String(rank)),
      el('strong', '', line[0]),
      el('span', 'hint-score', formatScore(cand, turn)),
    );
    // The expected line itself is only drawn on the board, as numbered arrows.
    item.append(head);
    // Why this move: shown for the selected candidate, once it has been worked out.
    if (rank === selectedHint) {
      const key = explanationKey(cand);
      const insights = explanations.get(key);
      if (insights) {
        const why = el('ul', 'hint-why');
        for (const insight of insights) {
          const row = el('li', `why-${insight.tone}`);
          row.append(el('span', 'why-tag', insight.tag), el('span', 'why-text', insight.text));
          why.append(row);
        }
        item.append(why);
      } else if (explainingKey === key) {
        item.append(el('p', 'hint-why-pending muted', '해설을 준비하는 중…'));
      }
    }
    els.hintList.append(item);
    if (refocus === item.dataset.rank) item.focus();
  }
  markSelectedHint();
  renderEngineStatus();
}

function markSelectedHint(): void {
  for (const item of els.hintList.querySelectorAll<HTMLElement>('.hint-item')) {
    const isSelected = Number(item.dataset.rank) === selectedHint;
    item.classList.toggle('hint-selected', isSelected);
    item.setAttribute('aria-pressed', String(isSelected));
  }
}

function renderEngineStatus(): void {
  const selectedCand = hint.find((cand) => cand.rank === selectedHint);
  if (engineError) {
    els.engineStatus.textContent = engineError;
    els.engineStatus.classList.add('error');
  } else if (!engine.ready) {
    els.engineStatus.textContent = engineProgress;
  } else if (extending) {
    els.engineStatus.textContent = '짧게 끝난 수순의 뒤를 더 읽는 중…';
  } else if (thinking) {
    const depth = hint[0]?.depth;
    els.engineStatus.textContent = depth ? `생각 중… (깊이 ${depth})` : '생각 중…';
  } else if (selectedCand) {
    // The engine sometimes reports a shorter line for weaker candidates.
    const shown = Math.min(LINE_PLIES, selectedCand.pv.length);
    els.engineStatus.textContent = `${selectedCand.rank}번 후보의 예상 수순 ${shown}수를 판에 그렸습니다 (깊이 ${selectedCand.depth}${hintCached ? ', 저장된 결과' : ''}). 다른 후보를 누르면 바뀝니다.`;
  } else if (hint.length > 0) {
    els.engineStatus.textContent = `후보 ${hint.length}개의 첫 수입니다. 후보를 누르면 ${LINE_PLIES}수 앞까지 판에 그려집니다.`;
  } else {
    els.engineStatus.textContent = engine.nnueActive
      ? '엔진 준비 완료 (NNUE). 힌트를 눌러 보세요.'
      : '엔진 준비 완료 (NNUE 미적용 — 기본 평가 사용).';
  }
}

/** Redraws only what depends on which hint is being looked at, leaving the hint list intact. */
function renderHintFocus(): void {
  renderBoard();
  markSelectedHint();
  renderEngineStatus();
}

function renderMoves(): void {
  els.moveList.replaceChildren();
  const current = game.history.length;
  // Text for the moves ahead has to be computed from the positions they are played in.
  const ahead = game.describeLine(future, future.length);
  const firstSide = game.history[0]?.side ?? game.turn;
  const otherSide: Side = firstSide === 'cho' ? 'han' : 'cho';
  const entries = [
    ...game.history.map((played) => played.text),
    ...ahead,
  ];
  let currentItem: HTMLLIElement | null = null;
  entries.forEach((text, i) => {
    const ply = i + 1;
    const state = ply === current ? ' move-current' : ply > current ? ' move-future' : '';
    const item = el('li', `move-item${state}`);
    item.title = `${ply}수 국면으로 이동`;
    item.append(
      el('span', 'move-no muted', `${ply}.`),
      el('span', `turn-dot small ${sideColorClass(i % 2 === 0 ? firstSide : otherSide)}`),
      el('span', '', text),
    );
    item.addEventListener('click', () => goTo(ply));
    if (ply === current) currentItem = item;
    els.moveList.append(item);
  });
  if (entries.length === 0) {
    els.moveList.append(
      el(
        'li',
        'muted',
        `${game.customFen ? '불러온 국면입니다. ' : '아직 둔 수가 없습니다. '}${SIDE_NAME[game.turn]}부터 시작하세요.`,
      ),
    );
  }
  const list = els.moveList;
  const focus = currentItem as HTMLLIElement | null;
  list.scrollTop = focus ? Math.max(0, focus.offsetTop - list.offsetTop - list.clientHeight / 2) : 0;
}

function hintArrows(): Arrow[] {
  const arrows: Arrow[] = [];
  if (session) {
    const mine = puzzleSide(session.puzzle);
    (session.answer ?? []).forEach((uci, i) => {
      const move = parseUci(uci);
      if (!move) return;
      arrows.push({
        from: move.from,
        to: move.to,
        label: String(i + 1),
        tone: i % 2 === 0 ? mine : mine === 'cho' ? 'han' : 'cho',
        step: i,
      });
    });
    return arrows;
  }
  const focused = hint.find((cand) => cand.rank === selectedHint);
  if (focused) {
    // A hint is selected: draw its expected line, alternating sides, numbered in playing order.
    const opponent: Side = game.turn === 'cho' ? 'han' : 'cho';
    focused.pv.slice(0, LINE_PLIES).forEach((uci, i) => {
      const move = parseUci(uci);
      if (!move) return;
      arrows.push({
        from: move.from,
        to: move.to,
        label: String(i + 1),
        tone: i % 2 === 0 ? game.turn : opponent,
        step: i,
      });
    });
    return arrows;
  }
  for (const cand of hint) {
    const move = parseUci(cand.move);
    if (!move) continue;
    arrows.push({
      from: move.from,
      to: move.to,
      label: String(cand.rank),
      tone: cand.rank === 1 ? 'primary' : 'secondary',
    });
  }
  return arrows;
}

function renderBoard(): void {
  const targets = selected
    ? game
        .legalMoves()
        .filter((m) => !isPass(m) && sameSquare(m.from, selected!))
        .map((m) => m.to)
    : [];
  const last = game.history[game.history.length - 1]?.move ?? null;
  renderer.render({
    pieces: game.pieces(),
    flipped,
    selected,
    targets,
    lastMove: last && !isPass(last) ? { from: last.from, to: last.to } : null,
    checkedKing: !game.outcome().over && game.inCheck() ? game.kingSquare(game.turn) : null,
    arrows: hintArrows(),
  });
}

function render(): void {
  const outcome = game.outcome();
  renderBoard();
  renderStatus();
  renderHints();
  renderMoves();
  renderPuzzle();

  els.hintBtn.disabled = !engine.ready || thinking || computerThinking || outcome.over;
  els.hintBtn.textContent = thinking ? '생각 중…' : '힌트';
  els.passBtn.disabled = outcome.over || computerThinking || game.passMove() === null;

  const playing = computerSide !== null;
  els.computerBtn.textContent = playing ? '혼자 두기로 돌아가기' : '컴퓨터와 두기';
  els.computerBtn.classList.toggle('btn-on', playing);
  els.computerBtn.disabled = !playing && (!engine.ready || outcome.over);
  els.computerSwap.hidden = !playing;
  els.computerSwap.disabled = outcome.over;
  els.trialBtn.textContent = trial ? '돌아가기' : '놓아보기';
  els.trialBtn.classList.toggle('btn-on', trial !== null);
  const navBusy = session?.phase === 'busy';
  els.navFirst.disabled = els.navBack.disabled = navBusy || game.history.length === 0;
  els.navForward.disabled = els.navLast.disabled = navBusy || future.length === 0;
}

const IMPORT_HELP =
  '대국 화면 스크린샷을 고르거나, 이 페이지에 붙여넣기(Ctrl+V)·끌어다 놓기 하세요.';

/** The dialog where an imported or hand-made position is checked before play starts. */
const editor = setupEditor(({ fen, flipped: editorFlipped }) => {
  flipped = editorFlipped;
  // Playing against the computer is tied to the old game; start the new one solo.
  computerSide = null;
  startNewGame(game.choSetup, game.hanSetup, [], 0, fen);
  syncSetupPickers();
  els.importStatus.classList.remove('error');
  els.importStatus.textContent = IMPORT_HELP;
});

/** Reads a position out of a screenshot and opens it in the editor for confirmation. */
async function importScreenshot(image: Blob): Promise<void> {
  els.importStatus.classList.remove('error');
  els.importStatus.textContent = '스크린샷을 읽는 중…';
  try {
    const found = await recognizeScreenshot(image);
    // Default to the side at the bottom of the screenshot: that is the player's own side.
    const turn: Side = found.choOnTop ? 'han' : 'cho';
    // The glow marks the piece that just moved; if it is the bottom side's, say so.
    const turnNote =
      `아래쪽 진영인 ${SIDE_NAME[turn]} 차례로 두었습니다.` +
      (found.lastMover === turn
        ? ` 다만 마지막에 둔 쪽이 ${turn === 'cho' ? '초로' : '한으로'} 보이니 차례를 확인해 주세요.`
        : '');
    const checkNote =
      found.uncertain.length > 0
        ? ` 점선으로 표시한 ${found.uncertain.length}곳은 인식이 불확실합니다.`
        : '';
    editor.open({
      pieces: found.pieces,
      flipped: found.choOnTop,
      turn,
      boardImage: found.boardImage,
      uncertain: found.uncertain,
      note: `기물 ${found.pieces.size}개를 읽었습니다. 스크린샷과 비교해 틀린 곳이 있으면 고친 뒤 시작하세요. ${turnNote}${checkNote}`,
    });
    els.importStatus.textContent = IMPORT_HELP;
  } catch (err) {
    els.importStatus.textContent = `${err instanceof Error ? err.message : String(err)} "직접 배치"로 놓을 수도 있습니다.`;
    els.importStatus.classList.add('error');
  }
}

function firstImage(files: FileList | null | undefined): File | null {
  return [...(files ?? [])].find((file) => file.type.startsWith('image/')) ?? null;
}

const RELAY_STORAGE_KEY = 'janggi-coach:relay';
/** The default address stored by versions that reached the relay directly (no `v` field). */
const OLD_DEFAULT_RELAY_URL = 'http://127.0.0.1:8787';
/** Stops the current relay connection, when there is one. */
let disconnectRelay: (() => void) | null = null;

function showRelayStatus(text: string, tone: 'muted' | 'ok' | 'error' = 'muted'): void {
  els.relayStatus.textContent = text;
  els.relayStatus.classList.toggle('error', tone === 'error');
  els.relayStatus.classList.toggle('relay-status-ok', tone === 'ok');
}

function describeRelayStatus(status: RelayStatus): void {
  if (status.kind === 'connecting') {
    showRelayStatus('중계 프로그램에 연결하는 중…');
  } else if (status.kind === 'unreachable') {
    showRelayStatus(
      status.retrying
        ? '중계 프로그램에 연결할 수 없습니다. 다시 시도하는 중…'
        : '중계 프로그램에 연결하지 못했습니다. 실행한 뒤 텔레그램 연동을 껐다가 다시 켜세요.',
      'error',
    );
  } else if (status.relaying) {
    showRelayStatus('연결됨. 채널에 스크린샷을 올리면 자동으로 불러옵니다.', 'ok');
  } else {
    showRelayStatus(
      '연결됐지만 중계 프로그램에 채널(TELEGRAM_CHAT_ID)이 설정되지 않았습니다.',
      'error',
    );
  }
}

/** Connects to or disconnects from the Telegram relay to match the settings on screen. */
function applyRelaySettings(): void {
  disconnectRelay?.();
  disconnectRelay = null;
  const enabled = els.relayToggle.checked;
  const typed = els.relayUrl.value.trim() || DEFAULT_RELAY_URL;
  try {
    // The default is stored as empty, so it follows the address the app is opened under.
    const url = typed === DEFAULT_RELAY_URL ? '' : typed;
    localStorage.setItem(RELAY_STORAGE_KEY, JSON.stringify({ v: 2, enabled, url }));
  } catch {
    // The setting just will not be remembered.
  }
  if (!enabled) {
    showRelayStatus('꺼져 있습니다. 중계 프로그램(integrations/telegram-relay)을 실행한 뒤 켜세요.');
    return;
  }
  const url = normalizeRelayUrl(typed);
  if (!url) {
    showRelayStatus(`중계 주소가 올바르지 않습니다. ${DEFAULT_RELAY_URL} 같은 형식이어야 합니다.`, 'error');
    return;
  }
  disconnectRelay = connectRelay(url, {
    onStatus: describeRelayStatus,
    onScreenshot: (image) => {
      const time = new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' });
      showRelayStatus(`연결됨. ${time}에 받은 스크린샷을 불러왔습니다.`, 'ok');
      void importScreenshot(image);
    },
    onError: (message) => showRelayStatus(message, 'error'),
  });
}

function bindRelayEvents(): void {
  let saved: { v?: unknown; enabled?: unknown; url?: unknown } = {};
  try {
    saved = JSON.parse(localStorage.getItem(RELAY_STORAGE_KEY) ?? '{}') as typeof saved;
  } catch {
    // Start from the defaults.
  }
  els.relayToggle.checked = saved.enabled === true;
  const savedUrl = typeof saved.url === 'string' ? saved.url : '';
  const isOldDefault = saved.v === undefined && savedUrl === OLD_DEFAULT_RELAY_URL;
  els.relayUrl.placeholder = DEFAULT_RELAY_URL;
  els.relayUrl.value = isOldDefault || !savedUrl ? DEFAULT_RELAY_URL : savedUrl;
  els.relayToggle.addEventListener('change', applyRelaySettings);
  els.relayUrl.addEventListener('change', applyRelaySettings);
  applyRelaySettings();
}

function bindImportEvents(): void {
  bindRelayEvents();
  els.importBtn.addEventListener('click', () => els.importFile.click());
  els.importFile.addEventListener('change', () => {
    const image = firstImage(els.importFile.files);
    // Clear the input so picking the same file again still fires a change event.
    els.importFile.value = '';
    if (image) void importScreenshot(image);
  });
  els.editBtn.addEventListener('click', () => {
    editor.open({
      pieces: game.pieces(),
      flipped,
      turn: game.turn,
      note: '지금 판의 배치에서 출발합니다. 기물을 고쳐 놓은 뒤 시작하면 새 대국이 됩니다.',
    });
  });
  document.addEventListener('paste', (ev) => {
    const image = firstImage(ev.clipboardData?.files);
    if (!image) return;
    ev.preventDefault();
    void importScreenshot(image);
  });
  // Drag and drop anywhere on the page.
  let dragDepth = 0;
  const hasFiles = (ev: DragEvent) => ev.dataTransfer?.types.includes('Files') ?? false;
  document.addEventListener('dragenter', (ev) => {
    if (!hasFiles(ev)) return;
    dragDepth += 1;
    document.body.classList.add('dropping');
  });
  document.addEventListener('dragleave', (ev) => {
    if (!hasFiles(ev)) return;
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) document.body.classList.remove('dropping');
  });
  document.addEventListener('dragover', (ev) => {
    if (hasFiles(ev)) ev.preventDefault();
  });
  document.addEventListener('drop', (ev) => {
    if (!hasFiles(ev)) return;
    ev.preventDefault();
    dragDepth = 0;
    document.body.classList.remove('dropping');
    const image = firstImage(ev.dataTransfer?.files);
    if (image) void importScreenshot(image);
  });
}

function bindEvents(): void {
  bindImportEvents();
  els.hintBtn.addEventListener('click', requestHint);
  els.trendPlot.addEventListener('pointermove', (event) => {
    const ply = trendPlyAt(event.clientX);
    if (ply === trendHover) return;
    trendHover = ply;
    renderTrend();
  });
  els.trendPlot.addEventListener('pointerleave', () => {
    trendHover = null;
    renderTrend();
  });
  els.trendPlot.addEventListener('click', (event) => goTo(trendPlyAt(event.clientX)));
  try {
    els.hintAuto.checked = localStorage.getItem(AUTO_HINT_STORAGE_KEY) === '1';
  } catch {
    // Starts switched off when storage is unavailable.
  }
  els.hintAuto.addEventListener('change', () => {
    try {
      localStorage.setItem(AUTO_HINT_STORAGE_KEY, els.hintAuto.checked ? '1' : '0');
    } catch {
      // Carry on without saving when storage is unavailable.
    }
    if (els.hintAuto.checked && !session) requestHint();
  });
  els.menuPlay.addEventListener('click', closePuzzle);
  els.menuPuzzle.addEventListener('click', () => {
    if (session) return;
    // Start at the first puzzle not solved yet.
    openPuzzle(PUZZLES.find((p) => !solvedPuzzles.has(p.id)) ?? PUZZLES[0]!);
  });
  els.passBtn.addEventListener('click', () => {
    const pass = game.passMove();
    if (pass) playMove(pass.uci);
  });
  els.computerBtn.addEventListener('click', toggleComputer);
  els.trialBtn.addEventListener('click', toggleTrial);
  els.computerSwap.addEventListener('click', () => {
    if (!computerSide) return;
    computerSide = computerSide === 'cho' ? 'han' : 'cho';
    future = [];
    afterPositionChange();
  });
  els.navFirst.addEventListener('click', () => goTo(0));
  els.navBack.addEventListener('click', () => goTo(game.history.length - 1));
  els.navForward.addEventListener('click', () => goTo(game.history.length + 1));
  els.navLast.addEventListener('click', () => goTo(game.history.length + future.length));
  document.addEventListener('keydown', (ev) => {
    if (ev.target instanceof HTMLSelectElement || ev.target instanceof HTMLInputElement) return;
    if (ev.altKey || ev.ctrlKey || ev.metaKey) return;
    // The arrow keys must not step the game while the position editor is open on top of it.
    if (document.querySelector('dialog[open]')) return;
    if (ev.key === 'ArrowLeft') goTo(game.history.length - 1);
    else if (ev.key === 'ArrowRight') goTo(game.history.length + 1);
    else if (ev.key === 'Home') goTo(0);
    else if (ev.key === 'End') goTo(game.history.length + future.length);
    else return;
    ev.preventDefault();
  });
  els.flipBtn.addEventListener('click', () => {
    flipped = !flipped;
    syncSetupPickers();
    save();
    render();
  });
  els.newBtn.addEventListener('click', () => {
    if (game.history.length + future.length > 0 && !confirm('지금 대국을 지우고 새로 시작할까요?')) return;
    // Mirroring is its own inverse, so the same helper converts the picked value back.
    startNewGame(screenSetup('cho', picked.cho), screenSetup('han', picked.han));
    syncSetupPickers();
  });
}

async function main(): Promise<void> {
  await loadRules();
  const saved = loadSaved();
  flipped = saved?.flipped ?? false;
  solvedPuzzles = loadSolved();
  bindEvents();
  // A stored start position is only trusted if it still passes validation.
  const savedFen =
    saved?.fen && validatePosition(fenPieces(saved.fen), fenTurn(saved.fen)) === null
      ? saved.fen
      : null;
  startNewGame(
    saved?.cho ?? 'mssm',
    saved?.han ?? 'mssm',
    savedFen || !saved?.fen ? (saved?.moves ?? []) : [],
    savedFen || !saved?.fen ? saved?.ply : 0,
    savedFen,
  );
  syncSetupPickers();
  applyMenuUrl();
  menuReady = true;
  syncMenuUrl();
  window.addEventListener('popstate', applyMenuUrl);

  try {
    await engine.init((message) => {
      engineProgress = message;
      render();
    });
  } catch (err) {
    engineError = err instanceof Error ? err.message : String(err);
  }
  afterPositionChange(false);
}

main().catch((err: unknown) => {
  els.status.textContent = `시작하지 못했습니다: ${err instanceof Error ? err.message : String(err)}`;
});
