import { describe, it, expect } from 'vitest';
import { PEN_SQUARE, penDigits as samples, type PenDigit as Sample } from '../fixtures/pen-digits';
import { readNumber, type Stroke } from '../../src/number-reader';

function box(strokes: Stroke[]): [number, number, number, number] {
  const b: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const s of strokes)
    for (const [x, y] of s) {
      b[0] = Math.min(b[0], x);
      b[1] = Math.min(b[1], y);
      b[2] = Math.max(b[2], x);
      b[3] = Math.max(b[3], y);
    }
  return b;
}

/** Scale a digit to a height of 100 and put it at x = 0, y = 0. */
function normal(strokes: Stroke[]): Stroke[] {
  const [x0, y0, , y1] = box(strokes);
  const k = 100 / (y1 - y0);
  return strokes.map((s) => s.map(([x, y]) => [(x - x0) * k, (y - y0) * k] as [number, number]));
}

/** Two digits side by side at the same height, a gap of 12% of it between. */
function pair(a: Sample, b: Sample): Stroke[] {
  const A = normal(a.s);
  const B = normal(b.s);
  const dx = box(A)[2] + 12 - box(B)[0];
  return [...A, ...B.map((s) => s.map(([x, y]) => [x + dx, y] as [number, number]))];
}

describe('readNumber', () => {
  it('reads single digits', () => {
    const right = samples.filter((o) => readNumber(o.s, PEN_SQUARE)?.value === String(o.d)).length;
    expect(samples.length).toBe(200);
    expect(right / samples.length).toBeGreaterThanOrEqual(0.96);
  });

  it('reads two digits', () => {
    // Different people write each digit of a pair, so no pair is one person's habit.
    let right = 0;
    for (let i = 0; i < 200; i++) {
      const a = samples[(i * 7) % samples.length]!;
      const b = samples[(i * 13 + 5) % samples.length]!;
      if (readNumber(pair(a, b), PEN_SQUARE)?.value === `${a.d}${b.d}`) right++;
    }
    expect(right / 200).toBeGreaterThanOrEqual(0.94);
  });

  it('keeps a 4, 5 and 7 drawn in two strokes as one digit', () => {
    const four: Stroke[] = [
      [
        [40, 0],
        [5, 60],
        [60, 60],
      ],
      [
        [45, 20],
        [45, 100],
      ],
    ];
    // The bar of a 5 floats above its body, as it often does when written last.
    const five: Stroke[] = [
      [
        [60, 25],
        [10, 30],
        [5, 60],
        [40, 55],
        [55, 75],
        [40, 98],
        [5, 95],
      ],
      [
        [10, 0],
        [60, 0],
      ],
    ];
    const seven: Stroke[] = [
      [
        [0, 0],
        [60, 0],
      ],
      [
        [60, 0],
        [25, 100],
      ],
    ];
    for (const [strokes, digit] of [
      [four, '4'],
      [five, '5'],
      [seven, '7'],
    ] as const) {
      const r = readNumber(strokes, 200);
      expect(r?.value).toBe(digit);
    }
    // The bar of this 5 is short, and the 4 beside it would be read as a second digit without the short-piece rule.
    const bar5: Stroke[] = [
      [
        [12, 8],
        [10, 45],
        [30, 40],
        [50, 55],
        [52, 75],
        [35, 98],
        [5, 95],
      ],
      [
        [40, 0],
        [80, 0],
      ],
    ];
    expect(readNumber(bar5, 200)?.value).toBe('5');
    // And the real ones from the fixture that were drawn with more than one stroke.
    const multi = samples.filter((o) => [4, 5, 7].includes(o.d) && o.s.length > 1);
    expect(multi.length).toBeGreaterThan(5);
    const one = multi.filter((o) => readNumber(o.s, PEN_SQUARE)?.value.length === 1).length;
    expect(one / multi.length).toBeGreaterThanOrEqual(0.9);
  });

  it('says how sure it is, from 0 to 1', () => {
    const r = readNumber(samples[0]!.s, PEN_SQUARE)!;
    expect(r.sure).toBeGreaterThan(0);
    expect(r.sure).toBeLessThanOrEqual(1);
  });

  it('a stray tap is null', () => {
    expect(readNumber([[[100, 100]]], 300)).toBeNull();
    expect(
      readNumber(
        [
          [
            [100, 100],
            [110, 106],
          ],
        ],
        300,
      ),
    ).toBeNull();
  });

  it('an empty list is null', () => {
    expect(readNumber([], 300)).toBeNull();
    expect(readNumber([[]], 300)).toBeNull();
  });

  it('does not freeze on hundreds of short marks', () => {
    // A child who keeps tapping builds one big batch before the pad reads. Taps that sit apart never merge,
    // and the splitting used to start again after every merge.
    const marks: Stroke[] = [];
    let seed = 7;
    const rnd = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 300; i++) {
      const x = rnd() * 480;
      const y = rnd() * 480;
      marks.push(Array.from({ length: 15 }, () => [x + rnd() * 3, y + rnd() * 3] as [number, number]));
    }
    const t = Date.now();
    readNumber(marks, PEN_SQUARE);
    expect(Date.now() - t).toBeLessThan(300);
  });

  it('splits up to 16 strokes into digits, and reads more as one shape', () => {
    // A slow Chromebook stalled for about 2 s on a scribble of 40 strokes.
    const row = (n: number): Stroke[] => {
      const out: Stroke[] = [];
      let x = 0;
      for (let i = 0; i < n; i++) {
        const d = normal(samples.find((o) => o.d === 1 && o.s.length === 1)!.s);
        const left = box(d)[0];
        for (const st of d) out.push(st.map(([px, py]) => [px - left + x, py] as [number, number]));
        x = box(out)[2] + 40;
      }
      return out;
    };
    expect(readNumber(row(16), PEN_SQUARE)!.value.length).toBeGreaterThan(1);
    expect(readNumber(row(17), PEN_SQUARE)!.value.length).toBe(1);
  });

  it('does not change the strokes it is given', () => {
    const s = JSON.parse(JSON.stringify(samples[3]!.s)) as Stroke[];
    readNumber(s, PEN_SQUARE);
    expect(s).toEqual(samples[3]!.s);
  });
});
