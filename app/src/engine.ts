import { parseEvalTrace, type EvalTrace } from './evaltrace';
import { VARIANT } from './game';

// Must match NNUE_FILE in scripts/setup-engine.mjs.
// The file name has to start with "janggi-" for the engine to apply it to the
// Janggi family of variants (including janggimodern).
const NNUE_FILE = 'janggi-9991472750de.nnue';

interface StockfishModule {
  postMessage(cmd: string): void;
  addMessageListener(fn: (line: string) => void): void;
  removeMessageListener(fn: (line: string) => void): void;
  FS: { writeFile(path: string, data: Uint8Array): void };
}

declare global {
  interface Window {
    Stockfish?: (opts?: Record<string, unknown>) => Promise<StockfishModule>;
  }
}

export interface Candidate {
  /** 1 is the best move */
  rank: number;
  move: string;
  pv: string[];
  depth: number;
  /** Evaluation from the side to move */
  score: { type: 'cp' | 'mate'; value: number };
}

export interface AnalyzeOptions {
  movetimeMs: number;
  multiPv: number;
  /** Restrict the search to these first moves (UCI "searchmoves"). */
  searchMoves?: string[];
  onUpdate?: (candidates: Candidate[]) => void;
}

export interface Analysis {
  bestMove: string | null;
  candidates: Candidate[];
}

const base = import.meta.env.BASE_URL;

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const el = document.createElement('script');
    el.src = src;
    el.onload = () => resolve();
    el.onerror = () => reject(new Error(`스크립트를 불러오지 못했습니다: ${src}`));
    document.head.append(el);
  });
}

async function fetchWithProgress(url: string, onProgress: (ratio: number) => void): Promise<Uint8Array> {
  const res = await fetch(url);
  if (!res.ok || !res.body) throw new Error(`NNUE 파일을 불러오지 못했습니다 (HTTP ${res.status})`);
  if ((res.headers.get('content-type') ?? '').includes('text/html')) {
    throw new Error('NNUE 파일이 없습니다. `pnpm setup:engine` 을 실행해 주세요.');
  }
  const total = Number(res.headers.get('content-length')) || 0;
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let received = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    received += value.length;
    if (total) onProgress(Math.min(received / total, 1));
  }
  const out = new Uint8Array(received);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out;
}

export class Engine {
  private sf: StockfishModule | null = null;
  /** The search in flight. A new search starts only after the previous one reports bestmove. */
  private running: Promise<unknown> = Promise.resolve();
  private searching = false;
  /** Bumped per request so a search that was queued and then superseded never starts. */
  private generation = 0;
  nnueActive = false;

  get ready(): boolean {
    return this.sf !== null;
  }

  async init(onProgress: (message: string) => void): Promise<void> {
    if (!window.crossOriginIsolated || typeof SharedArrayBuffer === 'undefined') {
      throw new Error(
        '이 페이지는 cross-origin isolated 상태가 아니어서 WASM 스레드를 쓸 수 없습니다. ' +
          'COOP/COEP 헤더가 설정된 서버(pnpm dev / pnpm preview)로 열어 주세요.',
      );
    }
    onProgress('엔진 불러오는 중…');
    const engineDir = `${base}engine/`;
    await loadScript(`${engineDir}stockfish.js`);
    if (!window.Stockfish) throw new Error('Fairy-Stockfish 를 초기화하지 못했습니다.');
    const sf = await window.Stockfish({
      locateFile: (file: string) => engineDir + file,
      mainScriptUrlOrBlob: `${engineDir}stockfish.js`,
    });

    const nnue = await fetchWithProgress(`${base}nnue/${NNUE_FILE}`, (r) =>
      onProgress(`NNUE 신경망 받는 중… ${Math.round(r * 100)}%`),
    );
    sf.FS.writeFile(`/${NNUE_FILE}`, nnue);

    onProgress('엔진 설정 중…');
    // Run one shallow search and read the engine log to confirm NNUE is actually in use.
    const nnueLoaded = new Promise<boolean>((resolve) => {
      let loaded = false;
      const listener = (line: string) => {
        if (line.startsWith('info string NNUE evaluation using')) loaded = true;
        if (line.startsWith('bestmove')) {
          sf.removeMessageListener(listener);
          resolve(loaded);
        }
      };
      sf.addMessageListener(listener);
    });
    const threads = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1));
    sf.postMessage('uci');
    sf.postMessage(`setoption name UCI_Variant value ${VARIANT}`);
    sf.postMessage(`setoption name EvalFile value /${NNUE_FILE}`);
    sf.postMessage('setoption name Use NNUE value true');
    sf.postMessage(`setoption name Threads value ${threads}`);
    sf.postMessage('setoption name Hash value 64');
    sf.postMessage('ucinewgame');
    sf.postMessage('position startpos');
    sf.postMessage('go depth 1');
    this.nnueActive = await nnueLoaded;
    this.sf = sf;
  }

  /** Stops the search in flight. */
  stop(): void {
    if (this.sf && this.searching) this.sf.postMessage('stop');
  }

  /**
   * Asks the engine for its static evaluation breakdown of a position (the `eval`
   * command). Waits its turn behind any search in progress rather than interrupting it.
   */
  evalTrace(fen: string, moves: string[]): Promise<EvalTrace | null> {
    const sf = this.sf;
    if (!sf) return Promise.reject(new Error('엔진이 아직 준비되지 않았습니다.'));
    const run = this.running.then(
      () =>
        new Promise<EvalTrace | null>((resolve) => {
          const lines: string[] = [];
          const finish = (trace: EvalTrace | null) => {
            window.clearTimeout(timer);
            sf.removeMessageListener(listener);
            resolve(trace);
          };
          const listener = (chunk: string) => {
            for (const line of chunk.split('\n')) {
              lines.push(line);
              // Printed last, with or without a breakdown before it.
              if (line.startsWith('Final evaluation')) finish(parseEvalTrace(lines));
            }
          };
          // Never leave the queue stuck if the output changes shape.
          const timer = window.setTimeout(() => finish(null), 3000);
          sf.addMessageListener(listener);
          const moveList = moves.length ? ` moves ${moves.join(' ')}` : '';
          sf.postMessage(`position fen ${fen}${moveList}`);
          sf.postMessage('eval');
        }),
    );
    this.running = run.catch(() => undefined);
    return run;
  }

  analyze(fen: string, moves: string[], opts: AnalyzeOptions): Promise<Analysis> {
    const sf = this.sf;
    if (!sf) return Promise.reject(new Error('엔진이 아직 준비되지 않았습니다.'));
    this.stop();
    const generation = ++this.generation;
    const run = this.running.then(
      () =>
        new Promise<Analysis>((resolve) => {
          if (generation !== this.generation) {
            resolve({ bestMove: null, candidates: [] });
            return;
          }
          const byRank = new Map<number, Candidate>();
          const snapshot = () => [...byRank.values()].sort((a, b) => a.rank - b.rank);
          const listener = (line: string) => {
            if (line.startsWith('info ') && line.includes(' pv ')) {
              const cand = parseInfo(line);
              if (cand) {
                byRank.set(cand.rank, cand);
                opts.onUpdate?.(snapshot());
              }
            } else if (line.startsWith('bestmove')) {
              sf.removeMessageListener(listener);
              this.searching = false;
              const best = line.split(/\s+/)[1];
              resolve({
                bestMove: best && best !== '(none)' ? best : null,
                candidates: snapshot(),
              });
            }
          };
          sf.addMessageListener(listener);
          this.searching = true;
          sf.postMessage(`setoption name MultiPV value ${opts.multiPv}`);
          const moveList = moves.length ? ` moves ${moves.join(' ')}` : '';
          sf.postMessage(`position fen ${fen}${moveList}`);
          const only = opts.searchMoves?.length ? ` searchmoves ${opts.searchMoves.join(' ')}` : '';
          sf.postMessage(`go movetime ${opts.movetimeMs}${only}`);
        }),
    );
    this.running = run.catch(() => undefined);
    return run;
  }
}

function parseInfo(line: string): Candidate | null {
  // Skip lowerbound/upperbound lines; their scores jump around momentarily.
  if (line.includes('lowerbound') || line.includes('upperbound')) return null;
  const tokens = line.split(/\s+/);
  const value = (key: string) => {
    const i = tokens.indexOf(key);
    return i >= 0 ? tokens[i + 1] : undefined;
  };
  const scoreIdx = tokens.indexOf('score');
  const pvIdx = tokens.indexOf('pv');
  if (scoreIdx < 0 || pvIdx < 0) return null;
  const type = tokens[scoreIdx + 1];
  const scoreValue = Number(tokens[scoreIdx + 2]);
  if ((type !== 'cp' && type !== 'mate') || Number.isNaN(scoreValue)) return null;
  const pv = tokens.slice(pvIdx + 1);
  const move = pv[0];
  if (!move) return null;
  return {
    rank: Number(value('multipv') ?? 1),
    depth: Number(value('depth') ?? 0),
    move,
    pv,
    score: { type, value: scoreValue },
  };
}
