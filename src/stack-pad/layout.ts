import type { StackSum } from '../helpers/stack-sum';

export type Tone = 'gold' | 'teal' | 'grape' | 'orange';
export type PadCell =
  | { kind: 'given'; id: string; digit: string; borrow?: string } // borrow: the group above it
  | { kind: 'box'; group: string; place: number } // place 0 is the group's rightmost box
  | { kind: 'drop'; group: string; from: string; digit: string } // from: the given cell it copies
  | { kind: 'text'; text: string }
  | null;

/**
 * `line` is drawn along the bottom edge of its row, `bar` along the top edge
 * of the row it is on (the long division bar over the number being divided).
 * Both are first and last column.
 */
export interface PadRow {
  cells: PadCell[];
  gutter?: string;
  chip?: string;
  divisor?: string;
  tone?: Tone;
  small?: boolean;
  line?: [number, number];
  bar?: [number, number];
}

/** One thing the child fills: a box, or a whole division row. */
export interface PadGroup {
  label: string;
  places: number;
  max: number;
  advanceAt: number;
  hint?: string;
}

export interface PadLayout {
  columns: number;
  rows: PadRow[];
  groups: Record<string, PadGroup>;
  order: string[];
}

const PLACES = ['ones', 'tens', 'hundreds', 'thousands', 'ten thousands'];
export const placeName = (fromRight: number): string => PLACES[fromRight] ?? `place ${fromRight}`;
const MINUS = '−';

/** Builds the rows and groups from the two numbers only. It never works out the answer. */
export function buildLayout(sum: StackSum): PadLayout {
  switch (sum.op) {
    case '+':
      return addition(sum);
    case '-':
      return subtraction(sum);
    case '×':
      return sum.b.length === 1 ? timesOne(sum) : timesTwo(sum);
    default:
      return division(sum);
  }
}

class Builder {
  rows: PadRow[] = [];
  groups: Record<string, PadGroup> = {};
  constructor(public columns: number) {}

  blank(): PadCell[] {
    return new Array<PadCell>(this.columns).fill(null);
  }

  group(id: string, g: Partial<PadGroup> & { label: string }): void {
    this.groups[id] = { places: 1, max: 1, advanceAt: 1, ...g };
  }

  /** A row of one-digit boxes, one group per column. */
  boxRow(
    prefix: string,
    from: number,
    to: number,
    label: (col: number) => string,
    extra: Partial<PadRow> = {},
  ): void {
    const cells = this.blank();
    for (let col = from; col <= to; col++) {
      this.group(`${prefix}${col}`, { label: label(col) });
      cells[col] = { kind: 'box', group: `${prefix}${col}`, place: 0 };
    }
    this.rows.push({ cells, ...extra });
  }

  /** A row of given digits, right-aligned unless `leftAligned`. */
  givenRow(
    digits: string,
    idPrefix: string,
    extra: Partial<PadRow> = {},
    borrowPrefix?: string,
    leftAligned = false,
  ): void {
    const cells = this.blank();
    const start = leftAligned ? 0 : this.columns - digits.length;
    for (let i = 0; i < digits.length; i++) {
      const col = start + i;
      const cell: PadCell = { kind: 'given', id: `${idPrefix}${col}`, digit: digits[i]! };
      if (borrowPrefix) cell.borrow = `${borrowPrefix}${col}`;
      cells[col] = cell;
    }
    this.rows.push({ cells, ...extra });
  }

  done(order: string[]): PadLayout {
    return { columns: this.columns, rows: this.rows, groups: this.groups, order };
  }
}

const answerOrder = (prefix: string, n: number): string[] =>
  Array.from({ length: n }, (_, i) => `${prefix}${n - 1 - i}`);

function addition({ a, b }: StackSum): PadLayout {
  const n = Math.max(a.length, b.length) + 1;
  const bd = new Builder(n);
  bd.boxRow('c', 0, n - 2, (c) => `Carry, ${placeName(n - 1 - c)}`, { small: true, tone: 'gold' });
  bd.givenRow(a, 'g');
  bd.givenRow(b, 'h', { gutter: '+', line: [0, n - 1] });
  bd.boxRow('a', 0, n - 1, (c) => `Answer, ${placeName(n - 1 - c)}`);
  return bd.done(answerOrder('a', n));
}

function subtraction({ a, b }: StackSum): PadLayout {
  const n = a.length;
  const bd = new Builder(n);
  const cells = bd.blank();
  for (let col = 0; col < n; col++) {
    bd.group(`b${col}`, {
      label: `Borrow, ${placeName(n - 1 - col)}`,
      places: 2,
      max: 2,
      advanceAt: 2,
    });
    cells[col] = { kind: 'box', group: `b${col}`, place: 0 };
  }
  bd.rows.push({ cells, small: true, tone: 'gold' });
  bd.givenRow(a, 'g', {}, 'b');
  bd.givenRow(b, 'h', { gutter: MINUS, line: [0, n - 1] });
  bd.boxRow('a', 0, n - 1, (c) => `Answer, ${placeName(n - 1 - c)}`);
  return bd.done(answerOrder('a', n));
}

function timesOne({ a, b }: StackSum): PadLayout {
  const n = a.length + 1;
  const bd = new Builder(n);
  bd.boxRow('c', 1, n - 2, (c) => `Carry, ${placeName(n - 1 - c)}`, { small: true, tone: 'teal' });
  bd.givenRow(a, 'g');
  bd.givenRow(b, 'h', { gutter: '×', line: [0, n - 1] });
  bd.boxRow('a', 0, n - 1, (c) => `Answer, ${placeName(n - 1 - c)}`);
  return bd.done(answerOrder('a', n));
}

function timesTwo({ a, b }: StackSum): PadLayout {
  const n = a.length + 2;
  const bd = new Builder(n);
  const carryLabel = (row: number) => (c: number) =>
    `Carry for the times ${row === 1 ? b[1] : `${b[0]}0`} row, ${placeName(n - 1 - c)}`;
  bd.boxRow('c2-', 2, n - 2, carryLabel(2), { small: true, tone: 'grape' });
  bd.boxRow('c1-', 2, n - 2, carryLabel(1), { small: true, tone: 'teal' });
  bd.givenRow(a, 'g');
  bd.givenRow(b, 'h', { gutter: '×', line: [0, n - 1] });
  const rowLabel = (name: string) => (c: number) => `${name} row, ${placeName(n - 1 - c)}`;
  bd.boxRow('p1-', 0, n - 1, rowLabel(`Times ${b[1]}`), { chip: `× ${b[1]}`, tone: 'teal' });
  bd.boxRow('p2-', 0, n - 1, rowLabel(`Times ${b[0]}0`), { chip: `× ${b[0]}0`, tone: 'grape' });
  bd.groups[`p2-${n - 1}`]!.hint = '0';
  bd.boxRow('s', 0, n - 2, (c) => `Carry, ${placeName(n - 1 - c)}`, {
    small: true,
    tone: 'orange',
    line: [0, n - 1],
  });
  bd.boxRow('t', 0, n - 1, (c) => `Total, ${placeName(n - 1 - c)}`);
  return bd.done([...answerOrder('p1-', n), ...answerOrder('p2-', n), ...answerOrder('t', n)]);
}

function division({ a, b }: StackSum): PadLayout {
  const digits = a.length;
  const m = b.length;
  const n = digits + 2;
  const divisor = Number(b);
  // The fewest leading digits that make a number at least as big as the divisor.
  let p = 1;
  while (p < digits && Number(a.slice(0, p)) < divisor) p++;
  const ends: number[] = [];
  for (let k = p - 1; k < digits; k++) ends.push(k);

  const bd = new Builder(n);
  const qRow = bd.blank();
  for (const k of ends) {
    bd.group(`q${k}`, { label: `Answer, ${placeName(digits - 1 - k)}` });
    qRow[k] = { kind: 'box', group: `q${k}`, place: 0 };
  }
  qRow[n - 2] = { kind: 'text', text: 'R' };
  bd.group('rem', { label: 'Remainder', places: m, max: m, advanceAt: m });
  qRow[n - 1] = { kind: 'box', group: 'rem', place: 0 };
  bd.rows.push({ cells: qRow, tone: 'orange' });

  bd.givenRow(a, 'g', { divisor: b, bar: [0, digits - 1] }, undefined, true);

  const order: string[] = [];
  ends.forEach((k, i) => {
    const w = i === 0 ? p : m + 1;
    const first = k - w + 1;
    const step = i + 1;
    const group = (id: string, label: string, advanceAt: number) =>
      bd.group(id, { label: `Step ${step}, ${label}`, places: w, max: w, advanceAt });
    group(`t${k}`, 'times', w);
    group(`s${k}`, 'take away', m);
    const tCells = bd.blank();
    const sCells = bd.blank();
    for (let col = first; col <= k; col++) {
      tCells[col] = { kind: 'box', group: `t${k}`, place: k - col };
      sCells[col] = { kind: 'box', group: `s${k}`, place: k - col };
    }
    bd.rows.push({ cells: tCells, gutter: MINUS, line: [first, k] });
    order.push(`q${k}`, `t${k}`, `s${k}`);
    if (k + 1 < digits) {
      bd.group(`d${k + 1}`, { label: 'Bring down' });
      sCells[k + 1] = { kind: 'drop', group: `d${k + 1}`, from: `g${k + 1}`, digit: a[k + 1]! };
      order.push(`d${k + 1}`);
    }
    bd.rows.push({ cells: sCells });
  });
  order.push('rem');
  return bd.done(order);
}
