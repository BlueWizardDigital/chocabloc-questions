// With .ts, or the browser runner finds pen-digits.json.
import { PEN_SQUARE, penDigits } from '../../fixtures/pen-digits.ts';
import type { Stroke } from '../../../src/number-reader';

/** The writing square's canvas, in `<choca-number-writer>`. */
export const squareOf = (writer: Element): HTMLCanvasElement =>
  writer.shadowRoot!.querySelector('canvas')!;

/** One pointer event on the square. `at` is across and down, from 0 to 1. */
export function pen(
  square: Element,
  type: 'down' | 'move' | 'up' | 'cancel',
  at: [number, number],
  id = 1,
): void {
  const r = square.getBoundingClientRect();
  square.dispatchEvent(
    new PointerEvent(`pointer${type}`, {
      pointerId: id,
      pointerType: 'touch',
      isPrimary: id === 1,
      clientX: r.left + at[0] * r.width,
      clientY: r.top + at[1] * r.height,
      bubbles: true,
      composed: true,
      cancelable: true,
    }),
  );
}

/** Draws the strokes and lifts the pen after each one. */
export function draw(square: Element, strokes: Stroke[]): void {
  for (const s of strokes) {
    pen(square, 'down', s[0]!);
    for (const p of s.slice(1)) pen(square, 'move', p);
    pen(square, 'up', s[s.length - 1]!);
  }
}

/** A digit from the pen data, a little bigger than it was written, starting `left` across the square. */
export function digit(d: number, left = 0.3): Stroke[] {
  const k = 1.4 / PEN_SQUARE;
  return penDigits
    .find((o) => o.d === d)!
    .s.map((stroke) => stroke.map(([x, y]) => [left + x * k, 0.2 + y * k]));
}
