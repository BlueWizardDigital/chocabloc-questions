import { parseMathExpression } from './stacked-math';

export interface StackSum {
  op: '+' | '-' | '×' | '÷';
  /** The top or divided number, as typed, without commas. A decimal keeps its point. */
  a: string;
  /** The bottom number or the divisor, as typed, without commas. A decimal keeps its point. */
  b: string;
}

/** A whole number with no extra zeros in front, and up to 3 decimal places. */
const NUMBER = /^(0|[1-9]\d*)(\.\d{1,3})?$/;
/** Digits, the point not counted. */
const digits = (n: string): number => n.replace('.', '').length;
const MAX_ADD_DIGITS = 5;
/**
 * The widest whole part plus the most decimal places, so a decimal pad is no wider than the
 * widest whole one. It also keeps each decimal number inside the 5-digit and 3-place rules.
 */
const MAX_DECIMAL_COLUMNS = 4;
const MAX_MUL_LONG = 3;
const MAX_MUL_SHORT = 2;
const MAX_DIV_DIVIDEND = 3;
const MAX_DIV_DIVISOR = 2;

/**
 * Decides whether a question text is one plain sum the Stack it pad can lay
 * out, and reads it. The whole text must be the sum, apart from an optional
 * "What is" and "= ?". Story problems don't match, so the pad can't give away
 * which operation to use. Returns null for every other text.
 */
export function stackSum(text: string): StackSum | null {
  if (!text) return null;

  const cleaned = text
    .trim()
    .replace(/^what\s+is\s+/i, '')
    .replace(/\s*\?\s*$/, '')
    .replace(/\s*=\s*$/, '')
    .replace(/(\d),(?=\d{3}(?!\d))/g, '$1')
    .replace(/−/g, '-')
    .replace(/^(\d+(?:\.\d+)?)\s*([+\-x×*÷/])\s*(\d+(?:\.\d+)?)$/, '$1 $2 $3');

  const layout = parseMathExpression(cleaned);
  if (!layout) return null;

  if (layout.kind === 'long-division') {
    return sized({ op: '÷', a: layout.dividend, b: layout.divisor });
  }
  if (layout.operands.length !== 2) return null;
  return sized({ op: layout.operator, a: layout.operands[0]!, b: layout.operands[1]! });
}

function sized(sum: StackSum): StackSum | null {
  const { op, a, b } = sum;
  if (!NUMBER.test(a) || !NUMBER.test(b)) return null;
  if (Math.max(digits(a), digits(b)) < 2) return null; // one number needs two digits

  const [aWhole = '', aDecimals] = a.split('.');
  const [bWhole = '', bDecimals] = b.split('.');
  if (aDecimals !== undefined || bDecimals !== undefined) {
    // The pad lays decimals out for + only so far.
    if (op !== '+') return null;
    const wide = Math.max(aWhole.length, bWhole.length);
    const places = Math.max(aDecimals?.length ?? 0, bDecimals?.length ?? 0);
    return wide + places <= MAX_DECIMAL_COLUMNS ? sum : null;
  }
  if (op === '+') {
    return a.length <= MAX_ADD_DIGITS && b.length <= MAX_ADD_DIGITS ? sum : null;
  }
  if (op === '-') {
    if (a.length > MAX_ADD_DIGITS || b.length > MAX_ADD_DIGITS) return null;
    return Number(a) >= Number(b) ? sum : null;
  }
  if (op === '×') {
    // The number with more digits goes on top; a tie keeps the order typed.
    const [top, bottom] = b.length > a.length ? [b, a] : [a, b];
    if (top.length > MAX_MUL_LONG || bottom.length > MAX_MUL_SHORT) return null;
    return { op, a: top, b: bottom };
  }
  // ÷
  if (a.length > MAX_DIV_DIVIDEND || b.length > MAX_DIV_DIVISOR) return null;
  const divisor = Number(b);
  return divisor !== 0 && divisor <= Number(a) ? sum : null;
}
