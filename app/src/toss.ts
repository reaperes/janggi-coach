import type { Side } from './types';

/**
 * One frame of a piece being tossed like a coin: it sinks a little, springs up while
 * turning end over end, and lands on its other face with a squash, a ripple and a few
 * sparks. The 3D is faked the way 2D games do it: the turn is a vertical scale following
 * the cosine of the angle, with the faces swapped while the piece is edge-on.
 *
 * Borrowed from how games stage this kind of move:
 * - the piece lifts off before it turns and casts a shadow that shrinks as it rises,
 *   so it never appears to rotate through the board;
 * - a thin rim shows the piece's thickness whenever it is tilted;
 * - anticipation (squash) before the jump, stretch on take-off, and a damped
 *   squash-and-settle on landing, with a few degrees of tilt so it does not look mechanical.
 */

/** Phase lengths in milliseconds. */
const ANTICIPATE = 150;
const AIR = 760;
const SETTLE = 460;
export const TOSS_DURATION = ANTICIPATE + AIR + SETTLE;

/** Peak height in board units, and how much closer (larger) the piece looks up there. */
const PEAK = 58;
const PEAK_ZOOM = 0.26;
/** Half-turns in the air. Odd, so the piece lands on the other face. */
const HALF_TURNS = 5;
/** Visible thickness of the piece when seen edge-on, in board units. */
const THICKNESS = 5;
const SPARKS = 10;

export interface TossInput {
  side: Side;
  /** Resting position of the piece's centre. */
  x: number;
  y: number;
  radius: number;
  /** Milliseconds since this piece's toss began. Negative before it starts. */
  t: number;
  /** Markup of each face, drawn around the origin. */
  front: string;
  back: string;
  /** Outline of the piece around the origin, as polygon points. */
  outline: string;
  /** -1 or 1; mirrors the tilt so two pieces tossed together do not move in lockstep. */
  lean: number;
}

export interface TossLayers {
  /** Drawn beneath every tossed piece: shadow and landing ripple. */
  under: string;
  piece: string;
  /** Drawn above every tossed piece: sparks. */
  over: string;
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const easeOutCubic = (p: number) => 1 - (1 - p) ** 3;
const easeInOutSine = (p: number) => 0.5 - 0.5 * Math.cos(Math.PI * p);
const n = (v: number) => v.toFixed(2);

export function tossFrame(input: TossInput): TossLayers {
  const { side, x, y, radius: r, t, lean } = input;

  let height = 0;
  let scaleX = 1;
  let scaleY = 1;
  let sink = 0;
  let angle = 0;
  let tilt = 0;
  /** Progress of the landing, or -1 before touchdown. */
  let landing = -1;

  if (t <= 0) {
    // Waiting for its turn: resting, front face up.
  } else if (t < ANTICIPATE) {
    // Anticipation: press down into the board before jumping.
    const e = easeOutCubic(t / ANTICIPATE);
    scaleY = 1 - 0.15 * e;
    scaleX = 1 + 0.1 * e;
    sink = 3 * e;
  } else if (t < ANTICIPATE + AIR) {
    const u = (t - ANTICIPATE) / AIR;
    height = PEAK * 4 * u * (1 - u);
    // The squash releases into a stretch on take-off, then relaxes.
    const v = clamp01(u / 0.2);
    scaleY =
      v < 0.4
        ? 0.85 + 0.27 * easeOutCubic(v / 0.4)
        : 1.12 - 0.12 * easeInOutSine((v - 0.4) / 0.6);
    scaleX = 1 + (1 - scaleY) * 0.65;
    sink = 3 * (1 - clamp01(u / 0.08));
    // Spins fastest at take-off and slows toward the landing, so the new face can be read.
    angle = HALF_TURNS * Math.PI * (u * (1.3 - 0.3 * u));
    tilt = lean * 7 * Math.sin(Math.PI * u) * (1 - u);
  } else {
    landing = clamp01((t - ANTICIPATE - AIR) / SETTLE);
    angle = HALF_TURNS * Math.PI;
    // Damped squash and settle, eased in over the first frames so the impact is not a jump cut.
    const decay = Math.exp(-5 * landing) * clamp01(landing / 0.07);
    const wave = Math.cos(landing * Math.PI * 3.4);
    scaleY = 1 - 0.17 * decay * wave;
    scaleX = 1 + 0.11 * decay * wave;
    // One small rebound.
    height = landing < 0.38 ? 7 * Math.sin((Math.PI * landing) / 0.38) : 0;
    tilt = lean * 3.5 * Math.exp(-5 * landing) * Math.sin(landing * Math.PI * 4);
  }

  const lift = height / PEAK;
  const zoom = 1 + PEAK_ZOOM * lift;
  const facing = Math.abs(Math.cos(angle));
  const showBack = Math.floor(angle / Math.PI + 0.5) % 2 === 1;
  const cy = y - height + sink;
  const transform = (dy: number) =>
    `translate(${n(x)} ${n(cy + dy)}) rotate(${n(tilt)}) scale(${n(zoom * scaleX)} ${n(zoom * scaleY * Math.max(facing, 0.035))})`;

  // The rim: the same outline, offset by however much thickness the tilt exposes.
  const edge = THICKNESS * zoom * Math.abs(Math.sin(angle));
  const edgeDir = Math.sin(angle) >= 0 ? 1 : -1;
  const rim =
    edge > 0.3
      ? `<polygon class="fx-edge fx-${side}" points="${input.outline}" transform="${transform(edgeDir * edge)}"/>`
      : '';

  // Faces darken as they turn away from the light and catch a glint on the way round.
  const shade = 0.34 * (1 - facing);
  const glint = height > 0 ? 0.3 * Math.max(0, Math.sin(2 * angle + 0.5)) ** 3 : 0;
  const grounded = height < 1;
  const piece = `${rim}<g class="bd-piece bd-${side}"${grounded ? ' filter="url(#piece-shadow)"' : ''} transform="${transform(0)}">
      ${showBack ? input.back : input.front}
      <polygon points="${input.outline}" fill="#000" opacity="${n(shade)}"/>
      <polygon points="${input.outline}" fill="#fff" opacity="${n(glint)}"/>
    </g>`;

  // Shadow stays on the board, sliding away from the light and tightening as the piece rises.
  const shadowSize = r * (1 - 0.3 * lift);
  const shadow = grounded
    ? ''
    : `<ellipse class="fx-shadow" filter="url(#fx-soft)" cx="${n(x + 2 + height * 0.12)}" cy="${n(y + 4 + height * 0.2)}" rx="${n(shadowSize)}" ry="${n(shadowSize * 0.94)}" opacity="${n(0.42 * (1 - 0.5 * lift) * clamp01(height / 8))}"/>`;

  let ripple = '';
  let sparks = '';
  if (landing >= 0 && landing < 1) {
    ripple = `<circle class="fx-ring fx-${side}" cx="${n(x)}" cy="${n(y)}" r="${n(r + 4 + 50 * easeOutCubic(landing))}" stroke-width="${n(0.6 + 3.2 * (1 - landing))}" opacity="${n(0.55 * (1 - landing) ** 2)}"/>`;
    const p = clamp01(landing / 0.75);
    const fade = 1 - p;
    for (let i = 0; i < SPARKS; i += 1) {
      // Fixed pseudo-random spread per spark, so frames agree with each other.
      const a = (i / SPARKS) * Math.PI * 2 + lean * 0.4 + ((i * 37) % 10) * 0.035;
      const reach = r + 6 + (24 + ((i * 7) % 3) * 9) * easeOutCubic(p);
      const s = (3.2 + (i % 3) * 1.3) * (0.35 + 0.65 * fade);
      const k = s * 0.3;
      sparks += `<path class="fx-spark${i % 2 ? ' fx-spark-pale' : ''}" opacity="${n(fade)}" transform="translate(${n(x + Math.cos(a) * reach)} ${n(y + Math.sin(a) * reach * 0.92)}) rotate(${n(p * 90 + i * 20)})" d="M0,${n(-s)} L${n(k)},${n(-k)} L${n(s)},0 L${n(k)},${n(k)} L0,${n(s)} L${n(-k)},${n(k)} L${n(-s)},0 L${n(-k)},${n(-k)} Z"/>`;
    }
  }

  return { under: shadow + ripple, piece, over: sparks };
}
