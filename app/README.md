# janggi-coach

A Janggi (Korean chess) practice and coaching app that runs entirely in the browser. There is no backend; inference runs locally through WebAssembly.

- **Solo play**: one person plays both Cho and Han in turn. Click a piece to see where it can go.
- **Hints**: Fairy-Stockfish (WASM, NNUE) reads the current position and lists three candidate moves. The selected candidate's expected line is drawn on the board up to 16 moves ahead. Each search thinks for 10 seconds. Finished hint searches are cached in memory, so asking again in the same position is instant (a reload clears the cache).
- **What a hinted move changes**: the selected hint comes with a short note built from the engine's own evaluation breakdown (its `eval` command). The position with the move is compared against the position after a pass, so the side to move is the same in both, and the parts that shift most are listed: material balance, mobility, king safety, threats and space from the classical evaluation, and the value the NNUE network puts on individual pieces. These say what the move changes, not why the engine chose it.
- **Evaluation bar**: every position is evaluated in the background and shown as a Cho/Han bar with the engine's score.
- **Import from a screenshot**: pick, paste, or drop a screenshot of a game and the position is read in the browser (board and grid detection, colour segmentation, glyph template matching - no server or AI API). The result opens in an editor next to the screenshot so it can be corrected before play starts. Recognition is tuned to one specific app's board and piece design. The same editor can set up any position by hand.
- **Telegram integration (optional)**: with the relay in `../integrations/telegram-relay` running, a screenshot posted to a Telegram chat opens the import dialog automatically. Tick "텔레그램 연동" in the import card to connect.
- **Try moves out**: a button freezes the game as it stands and lets moves be tried from the position on the board; the same button then puts everything back as it was.
- **Play the computer**: continue from the position on the board against the engine at full strength, with a button to swap sides.
- **Rules**: the `janggimodern` variant of Fairy-Stockfish. Legal moves are judged by `ffish-es6` (WASM), which shares the same code base.
- **Evaluation trend**: a graph of the evaluation move by move, from the first move on; clicking it jumps to that move. Moves that were never evaluated are filled in with short searches while the engine is idle.
- Step back and forward through the game (buttons, arrow keys, or clicking a move), pass, board flip, four opening setups per side, score display (1.5 bonus for Han), and resume after reload.

## Getting started

```bash
pnpm install    # places the engine (WASM) and the Janggi NNUE under public/
pnpm dev        # http://localhost:5173
```

```bash
pnpm build && pnpm preview   # check the static build
```

## Structure

| File | Role |
| --- | --- |
| `src/game.ts` | Rules through ffish-es6 (legal moves, check, game end, setup FEN) |
| `src/engine.ts` | Fairy-Stockfish WASM loading, NNUE, UCI search (MultiPV) |
| `src/explain.ts` | Notes on what a hinted move changes in the evaluation |
| `src/evaltrace.ts` | Parser for the engine's `eval` breakdown |
| `src/board.ts` | SVG board rendering and click handling |
| `src/vision.ts` | Screenshot recognition: board, grid, pieces, orientation, last-move glow |
| `src/glyph-templates.ts` | Piece glyph templates generated from reference screenshots |
| `src/editor.ts` | Position editor dialog for checking and fixing a position |
| `src/relay.ts` | Client for the Telegram relay (Server-Sent Events + image download) |
| `src/main.ts` | UI state and event wiring (hints and their cache, evaluation, computer play) |
| `scripts/setup-engine.mjs` | Copies engine files and downloads the NNUE (`pnpm setup:engine`) |

## Deployment

The engine uses multi-threaded WASM (SharedArrayBuffer), so the page must be served with the headers below.
`vite dev` and `vite preview` already send them.

```
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Embedder-Policy: require-corp
```

- Netlify / Cloudflare Pages: `public/_headers` is applied as is.
- Hosts where headers cannot be changed (GitHub Pages, etc.) need a workaround such as `coi-serviceworker`.
- `public/engine/` and the NNUE file are not committed. `pnpm install` restores them before a build.

## License

Fairy-Stockfish and ffish-es6 are GPL-3.0, so this app must also be distributed under GPL-3.0 terms.
