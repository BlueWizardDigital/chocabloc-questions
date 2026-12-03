import type { Stroke } from '../../src/number-reader';
import fixture from './pen-digits.json';

/** The pen data was written in 500 x 500 boxes: pass this as `size` when reading a fixture digit. */
export const PEN_SQUARE = 500;

export interface PenDigit {
  d: number;
  who: number;
  s: Stroke[];
}

/** 20 of each digit, from the 14 writers the reader was never trained on. y grows downwards. */
export const penDigits = fixture as PenDigit[];
