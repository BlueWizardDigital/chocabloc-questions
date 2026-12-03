/**
 * The digit model's first two layers and the picture of a stroke. No imports: scripts/number-reader/train.mjs
 * transpiles this file and runs it, so the weights are tuned on exactly the pictures and features the reader uses.
 */

/** Points of one pen-down to pen-up, in the square's units. y grows downwards. */
export type Stroke = [number, number][];

export type Box = [number, number, number, number]; // x0, y0, x1, y1

export function conv(x: Float32Array, ci: number, n: number, W: Float32Array, B: Float32Array, co: number): Float32Array {
  const y = new Float32Array(co * n * n);
  for (let c = 0; c < co; c++)
    for (let r = 0; r < n; r++)
      for (let q = 0; q < n; q++) {
        let s = B[c]!;
        for (let d = 0; d < ci; d++)
          for (let a = 0; a < 5; a++) {
            const rr = r + a - 2;
            if (rr < 0 || rr >= n) continue;
            for (let b = 0; b < 5; b++) {
              const qq = q + b - 2;
              if (qq < 0 || qq >= n) continue;
              s += W[((c * ci + d) * 5 + a) * 5 + b]! * x[(d * n + rr) * n + qq]!;
            }
          }
        y[(c * n + r) * n + q] = s > 0 ? s : 0;
      }
  return y;
}

export function pool(x: Float32Array, c: number, n: number, k: number): Float32Array {
  const m = Math.floor(n / k);
  const y = new Float32Array(c * m * m);
  for (let d = 0; d < c; d++)
    for (let r = 0; r < m; r++)
      for (let q = 0; q < m; q++) {
        let v = -1e9;
        for (let a = 0; a < k; a++) for (let b = 0; b < k; b++) v = Math.max(v, x[(d * n + r * k + a) * n + q * k + b]!);
        y[(d * m + r) * m + q] = v;
      }
  return y;
}

/** The 256 features of a 28 x 28 picture: conv, pool, conv, pool. `w` is conv1 W, B, conv2 W, B. */
export function features(img: Float32Array, w: Float32Array[]): Float32Array {
  return pool(conv(pool(conv(img, 1, 28, w[0]!, w[1]!, 8), 8, 28, 2), 8, 14, w[2]!, w[3]!, 16), 16, 14, 3);
}

export function boxOf(strokes: Stroke[]): Box {
  const b: Box = [Infinity, Infinity, -Infinity, -Infinity];
  for (const s of strokes)
    for (const p of s) {
      if (p[0] < b[0]) b[0] = p[0];
      if (p[1] < b[1]) b[1] = p[1];
      if (p[0] > b[2]) b[2] = p[0];
      if (p[1] > b[3]) b[3] = p[1];
    }
  return b;
}

/** Shrinks the ink to 20 px and centres it by weight, like the pictures the model learned from. */
export function raster(strokes: Stroke[], rad: number): Float32Array {
  const [x0, y0, x1, y1] = boxOf(strokes);
  const k = (20 - 2 * rad) / Math.max(x1 - x0, y1 - y0, 1e-6);
  const draw = (ox: number, oy: number): Float32Array => {
    const im = new Float32Array(784);
    for (const s of strokes)
      for (let i = 0; i < s.length; i++) {
        const a = s[Math.max(0, i - 1)]!;
        const b = s[i]!;
        const ax = a[0] * k + ox;
        const ay = a[1] * k + oy;
        const bx = b[0] * k + ox;
        const by = b[1] * k + oy;
        const dx = bx - ax;
        const dy = by - ay;
        const L = dx * dx + dy * dy;
        const r0 = Math.max(0, Math.floor(Math.min(ay, by) - rad - 1));
        const r1 = Math.min(27, Math.ceil(Math.max(ay, by) + rad + 1));
        const c0 = Math.max(0, Math.floor(Math.min(ax, bx) - rad - 1));
        const c1 = Math.min(27, Math.ceil(Math.max(ax, bx) + rad + 1));
        for (let r = r0; r <= r1; r++)
          for (let c = c0; c <= c1; c++) {
            let t = L ? ((c - ax) * dx + (r - ay) * dy) / L : 0;
            t = t < 0 ? 0 : t > 1 ? 1 : t;
            const d = Math.hypot(c - ax - t * dx, r - ay - t * dy);
            let v = rad + 0.5 - d;
            v = v < 0 ? 0 : v > 1 ? 1 : v;
            if (v > im[r * 28 + c]!) im[r * 28 + c] = v;
          }
      }
    return im;
  };
  const ox = 13.5 - (k * (x0 + x1)) / 2;
  const oy = 13.5 - (k * (y0 + y1)) / 2;
  const im = draw(ox, oy);
  let m = 0;
  let mx = 0;
  let my = 0;
  for (let i = 0; i < 784; i++) {
    m += im[i]!;
    mx += im[i]! * (i % 28);
    my += im[i]! * Math.floor(i / 28);
  }
  return draw(ox + 13.5 - mx / m, oy + 13.5 - my / m);
}
