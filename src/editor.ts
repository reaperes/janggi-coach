import { BoardRenderer } from './board';
import { positionFen, validatePosition } from './game';
import { squareKey } from './notation';
import {
  PIECE_HANJA,
  PIECE_NAME,
  SIDE_NAME,
  type Piece,
  type PieceKind,
  type Side,
  type Square,
} from './types';

/**
 * The position editor: a dialog showing a board whose pieces can be replaced or removed,
 * used to check and correct a position read from a screenshot (or to set one up by hand)
 * before starting a game from it.
 */

export interface EditorInit {
  pieces: Map<string, Piece>;
  /** Draw the board with Cho at the top, to match the screenshot it came from. */
  flipped: boolean;
  turn: Side;
  note: string;
  /** The screenshot's board area, shown next to the editable board for comparison. */
  boardImage?: HTMLCanvasElement;
  /** Squares to flag as worth double-checking. */
  uncertain?: string[];
}

export interface EditorResult {
  fen: string;
  flipped: boolean;
}

type Tool = Piece | 'erase' | null;

const KINDS: PieceKind[] = ['k', 'r', 'c', 'n', 'b', 'a', 'p'];

/** "초 차", "한 궁" - the king is called 궁 here since its piece name is just the side's name. */
function pieceLabel(piece: Piece): string {
  return `${SIDE_NAME[piece.side]} ${piece.kind === 'k' ? '궁' : PIECE_NAME[piece.side][piece.kind]}`;
}

function need<T extends Element>(root: ParentNode, selector: string): T {
  const el = root.querySelector<T>(selector);
  if (!el) throw new Error(`요소를 찾지 못했습니다: ${selector}`);
  return el;
}

export function setupEditor(onConfirm: (result: EditorResult) => void): {
  open: (init: EditorInit) => void;
} {
  const dialog = need<HTMLDialogElement>(document, '#editor');
  const note = need<HTMLParagraphElement>(dialog, '#editor-note');
  const shot = need<HTMLElement>(dialog, '#editor-shot');
  const shotFigure = need<HTMLElement>(dialog, '#editor-shot-figure');
  const palette = need<HTMLDivElement>(dialog, '#editor-palette');
  const toolHint = need<HTMLParagraphElement>(dialog, '#editor-tool-hint');
  const error = need<HTMLParagraphElement>(dialog, '#editor-error');
  const startBtn = need<HTMLButtonElement>(dialog, '#editor-start');
  const cancelBtn = need<HTMLButtonElement>(dialog, '#editor-cancel');
  const turnInputs = [...dialog.querySelectorAll<HTMLInputElement>('input[name="editor-turn"]')];

  let pieces = new Map<string, Piece>();
  let flipped = false;
  let turn: Side = 'cho';
  let tool: Tool = null;
  let uncertain = new Set<string>();

  const renderer = new BoardRenderer(need<SVGSVGElement>(dialog, '#editor-board'), onSquareClick);

  function onSquareClick(sq: Square): void {
    const key = squareKey(sq);
    if (tool === null) return;
    if (tool === 'erase') pieces.delete(key);
    else pieces.set(key, { ...tool });
    // Once a square has been touched by hand it no longer needs flagging.
    uncertain.delete(key);
    render();
  }

  function sameTool(a: Tool, b: Tool): boolean {
    if (a === null || b === null || a === 'erase' || b === 'erase') return a === b;
    return a.side === b.side && a.kind === b.kind;
  }

  function toolButton(value: Exclude<Tool, null>, label: string, title: string, cls: string): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `editor-tool ${cls}${sameTool(tool, value) ? ' selected' : ''}`;
    btn.textContent = label;
    btn.title = title;
    btn.setAttribute('aria-pressed', String(sameTool(tool, value)));
    btn.addEventListener('click', () => {
      tool = sameTool(tool, value) ? null : value;
      render();
    });
    return btn;
  }

  function renderPalette(): void {
    palette.replaceChildren();
    for (const side of ['cho', 'han'] as const) {
      const row = document.createElement('div');
      row.className = 'editor-tool-row';
      const name = document.createElement('span');
      name.className = `editor-tool-side side-${side}`;
      name.textContent = SIDE_NAME[side];
      row.append(name);
      for (const kind of KINDS) {
        row.append(
          toolButton(
            { side, kind },
            PIECE_HANJA[side][kind],
            pieceLabel({ side, kind }),
            `editor-piece side-${side}`,
          ),
        );
      }
      palette.append(row);
    }
    const row = document.createElement('div');
    row.className = 'editor-tool-row';
    row.append(toolButton('erase', '지우개', '누른 자리의 기물을 지웁니다', 'editor-erase'));
    palette.append(row);

    if (tool === null) toolHint.textContent = '고칠 기물(또는 지우개)을 고른 뒤 판에서 자리를 누르세요.';
    else if (tool === 'erase') toolHint.textContent = '지울 기물을 판에서 누르세요.';
    else toolHint.textContent = `고른 기물: ${pieceLabel(tool)}. 놓을 자리를 판에서 누르세요.`;
  }

  function render(): void {
    renderer.render({
      pieces,
      flipped,
      selected: null,
      // Reuses the move-target markers to ring the squares that need a second look.
      targets: [...uncertain].map((key) => {
        const [file, rank] = key.split(',').map(Number);
        return { file: file!, rank: rank! };
      }),
      lastMove: null,
      checkedKing: null,
      arrows: [],
    });
    renderPalette();
    for (const input of turnInputs) input.checked = input.value === turn;
    const problem = validatePosition(pieces, turn);
    error.textContent = problem ?? '';
    startBtn.disabled = problem !== null;
  }

  for (const input of turnInputs) {
    input.addEventListener('change', () => {
      if (!input.checked) return;
      turn = input.value === 'han' ? 'han' : 'cho';
      render();
    });
  }
  cancelBtn.addEventListener('click', () => dialog.close());
  startBtn.addEventListener('click', () => {
    if (validatePosition(pieces, turn) !== null) return;
    dialog.close();
    onConfirm({ fen: positionFen(pieces, turn), flipped });
  });

  return {
    open(init) {
      pieces = new Map(init.pieces);
      flipped = init.flipped;
      turn = init.turn;
      tool = null;
      uncertain = new Set(init.uncertain ?? []);
      note.textContent = init.note;
      shot.replaceChildren();
      shotFigure.hidden = !init.boardImage;
      if (init.boardImage) shot.append(init.boardImage);
      render();
      if (!dialog.open) dialog.showModal();
    },
  };
}
