/**
 * Reads handwritten digits on the device. Nothing leaves the page.
 *
 * The model is the ONNX Model Zoo `mnist-12` digit reader, run in plain
 * JavaScript, with its last layer re-tuned on pen strokes (scripts/number-reader/train.mjs).
 * The picture-making and the first layers are in ./model, which that script runs too.
 *
 * Only this entry may import `./weights`: the weights are the size of the reader.
 */
import { SCALES, SIZES, WEIGHTS } from './weights';
import { boxOf, features, raster, type Box, type Stroke } from './model';

export type { Stroke };

export interface NumberReading {
  /** The digits, left to right. */
  value: string;
  /** From 0 to 1: how sure the least sure digit was. */
  sure: number;
}

const PEN = 1.1; // pen radius in the 28 px picture
const GAP = 0.05; // ink closer than this share of the writing's height is one digit
const SHORT = 0.25; // a piece shorter than this share of the height joins its nearest neighbour
const MAX_STROKES = 40; // more strokes than this are not split into digits
const STRAY = 0.08; // ink under this share of the square, both ways, is a tap

type Point = [number, number];

// ---- the model

interface Net {
  w1: Float32Array;
  b1: Float32Array;
  w2: Float32Array;
  b2: Float32Array;
  w3: Float32Array;
  b3: Float32Array;
}
let net: Net | undefined;

function load(): Net {
  if (net) return net;
  const bin = atob(WEIGHTS);
  const t: Float32Array[] = [];
  let off = 0;
  SIZES.forEach((n, k) => {
    const scale = SCALES[k]!;
    const a = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const v = bin.charCodeAt(off + i);
      a[i] = (v > 127 ? v - 256 : v) * scale;
    }
    off += n;
    t.push(a);
  });
  net = { w1: t[0]!, b1: t[1]!, w2: t[2]!, b2: t[3]!, w3: t[4]!, b3: t[5]! };
  return net;
}

/** The ten chances, adding to 1, for a 28 x 28 picture. */
function run(img: Float32Array): number[] {
  const n = load();
  const x = features(img, [n.w1, n.b1, n.w2, n.b2]);
  const z: number[] = [];
  let mx = -1e9;
  for (let j = 0; j < 10; j++) {
    let s = n.b3[j]!;
    for (let i = 0; i < 256; i++) s += x[i]! * n.w3[i * 10 + j]!;
    z.push(s);
    mx = Math.max(mx, s);
  }
  let t = 0;
  const e = z.map((v) => {
    const u = Math.exp(v - mx);
    t += u;
    return u;
  });
  return e.map((v) => v / t);
}

// ---- strokes to a picture

// ---- writing to digits

function pointToSegment(p: Point, a: Point, b: Point): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const L = dx * dx + dy * dy;
  let t = L ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
}

const turn = (p: Point, q: Point, r: Point): number => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);

function crosses(a: Point, b: Point, c: Point, d: Point): boolean {
  return turn(a, b, c) * turn(a, b, d) < 0 && turn(c, d, a) * turn(c, d, b) < 0;
}

/** Shortest distance between the ink of two groups; 0 when they cross. */
function gap(g: Stroke[], h: Stroke[]): number {
  let m = Infinity;
  for (const s of g)
    for (const t of h)
      for (let i = 0; i < s.length; i++)
        for (let j = 0; j < t.length; j++) {
          const a = s[Math.max(0, i - 1)]!;
          const b = s[i]!;
          const c = t[Math.max(0, j - 1)]!;
          const d = t[j]!;
          if (crosses(a, b, c, d)) return 0;
          m = Math.min(m, pointToSegment(b, c, d), pointToSegment(d, a, b));
        }
  return m;
}

/** Gap between two boxes: never more than the gap between the ink inside them. */
function boxGap(a: Box, b: Box): number {
  return Math.hypot(Math.max(0, a[0] - b[2], b[0] - a[2]), Math.max(0, a[1] - b[3], b[1] - a[3]));
}

/** One above the other, as the two strokes of a 4 or a 5 can be. */
function stacked(a: Box, b: Box): boolean {
  const over = Math.min(a[2], b[2]) - Math.max(a[0], b[0]);
  return over > 0.5 * Math.min(a[2] - a[0], b[2] - b[0]) && Math.min(a[2], b[2]) > Math.max(a[0], b[0]);
}

/**
 * Splits writing into digits, left to right. Ink that nearly touches, or sits
 * one over the other, is one digit; a short piece (the bar of a 5) joins its
 * nearest neighbour.
 */
function split(strokes: Stroke[]): Stroke[][] {
  const H = Math.max(boxOf(strokes)[3] - boxOf(strokes)[1], 1e-6);
  const near = GAP * H;
  const gs: Stroke[][] = strokes.map((s) => [s]);
  let merged = true;
  while (merged) {
    merged = false;
    for (let i = 0; i < gs.length && !merged; i++)
      for (let j = i + 1; j < gs.length && !merged; j++) {
        const a = gs[i]!;
        const b = gs[j]!;
        const ba = boxOf(a);
        const bb = boxOf(b);
        if (stacked(ba, bb) || (boxGap(ba, bb) < near && gap(a, b) < near)) {
          gs[i] = a.concat(b);
          gs.splice(j, 1);
          merged = true;
        }
      }
  }
  while (gs.length > 1) {
    const k = gs.findIndex((g) => {
      const b = boxOf(g);
      return b[3] - b[1] < SHORT * H;
    });
    if (k < 0) break;
    let w = -1;
    let m = Infinity;
    for (let j = 0; j < gs.length; j++) {
      if (j === k) continue;
      const d = gap(gs[k]!, gs[j]!);
      if (d < m) {
        m = d;
        w = j;
      }
    }
    gs[w] = gs[w]!.concat(gs[k]!);
    gs.splice(k, 1);
  }
  const centre = (g: Stroke[]): number => boxOf(g)[0] + boxOf(g)[2];
  return gs.sort((p, q) => centre(p) - centre(q));
}

/**
 * Reads the strokes as a whole number. `size` is the writing square's width, in
 * the units of the points. Returns null for no ink or a stray tap (ink under 8%
 * of `size` both ways). It cannot tell a scribble from a number.
 */
export function readNumber(strokes: Stroke[], size: number): NumberReading | null {
  const ink = strokes.filter((s) => s.length > 0);
  if (!ink.length) return null;
  const [x0, y0, x1, y1] = boxOf(ink);
  if (x1 - x0 < STRAY * size && y1 - y0 < STRAY * size) return null;
  let value = '';
  let sure = 1;
  // Hundreds of strokes is not a number: read them as one shape rather than stall the page splitting them.
  for (const g of ink.length > MAX_STROKES ? [ink] : split(ink)) {
    const p = run(raster(g, PEN));
    const best = Math.max(...p);
    value += String(p.indexOf(best));
    sure = Math.min(sure, best);
  }
  return { value, sure };
}
