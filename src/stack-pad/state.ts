import type { PadCell, PadLayout } from './layout';

export interface PadState {
  values: Record<string, string>;
  crossed: string[];
  active: string;
  fresh: boolean;
  returnTo: string | null;
}

export function startState(l: PadLayout): PadState {
  return { values: {}, crossed: [], active: l.order[0]!, fresh: true, returnTo: null };
}

/** Picks a group. A box that isn't in `order` (a carry or borrow) remembers where to come back to. */
export function select(l: PadLayout, s: PadState, group: string): PadState {
  if (!l.groups[group]) return s;
  if (l.order.includes(group)) return { ...s, active: group, fresh: true, returnTo: null };
  const returnTo = l.order.includes(s.active) ? s.active : s.returnTo;
  return { ...s, active: group, fresh: true, returnTo };
}

/** Moves the highlight on: back to `returnTo` if set, else the next group. Stays on the last one. */
function advance(l: PadLayout, s: PadState): PadState {
  if (s.returnTo) return { ...s, active: s.returnTo, fresh: true, returnTo: null };
  const i = l.order.indexOf(s.active);
  const to = l.order[i + 1];
  if (i < 0 || to === undefined) return s;
  return { ...s, active: to, fresh: true };
}

const isBorrow = (l: PadLayout, group: string): boolean =>
  l.rows.some((r) => r.cells.some((c) => c?.kind === 'given' && c.borrow === group));

function setValue(l: PadLayout, s: PadState, value: string): PadState {
  const done = { ...s, values: { ...s.values, [s.active]: value }, fresh: false };
  // A borrowed value is 0 to 18, so only a 1 can be waiting for a second digit.
  const full =
    value.length >= l.groups[s.active]!.advanceAt || (value !== '1' && isBorrow(l, s.active));
  return full ? advance(l, done) : done;
}

export function press(l: PadLayout, s: PadState, digit: string): PadState {
  const g = l.groups[s.active]!;
  const old = s.values[s.active] ?? '';
  return setValue(l, s, s.fresh || old.length >= g.max ? digit : old + digit);
}

/** Digits written in the box. More than it holds gives null; one digit is a key press. */
export function write(l: PadLayout, s: PadState, text: string): PadState | null {
  if (!/^\d+$/.test(text)) return null;
  if (text.length > l.groups[s.active]!.max) return null;
  if (text.length === 1) return press(l, s, text);
  return setValue(l, s, text);
}

export function erase(l: PadLayout, s: PadState): PadState {
  if (s.values[s.active]) {
    const values = { ...s.values };
    delete values[s.active];
    return { ...s, values, fresh: true };
  }
  const i = l.order.indexOf(s.active);
  if (i <= 0) return s;
  return { ...s, active: l.order[i - 1]!, fresh: true };
}

export function next(l: PadLayout, s: PadState): PadState {
  return advance(l, s);
}

interface Spot {
  group: string;
  row: number;
  col: number;
}

function spots(l: PadLayout): Spot[] {
  const out: Spot[] = [];
  l.rows.forEach((r, row) =>
    r.cells.forEach((c: PadCell, col) => {
      if (c && (c.kind === 'box' || c.kind === 'drop') && !(c.kind === 'box' && c.place !== 0)) {
        out.push({ group: c.group, row, col });
      }
    }),
  );
  return out;
}

/** Moves between boxes by position. A division row counts as one stop, at its ones box. */
export function move(l: PadLayout, s: PadState, dir: 'left' | 'right' | 'up' | 'down'): PadState {
  const all = spots(l);
  const here = all.find((p) => p.group === s.active);
  if (!here) return s;
  const others = all.filter((p) => p.group !== s.active);
  let pick: Spot | undefined;
  if (dir === 'left' || dir === 'right') {
    const sameRow = others.filter(
      (p) => p.row === here.row && (dir === 'left' ? p.col < here.col : p.col > here.col),
    );
    pick = sameRow.sort((x, y) => (dir === 'left' ? y.col - x.col : x.col - y.col))[0];
  } else {
    const step = dir === 'up' ? -1 : 1;
    for (let row = here.row + step; row >= 0 && row < l.rows.length && !pick; row += step) {
      pick = others
        .filter((p) => p.row === row)
        .sort(
          (x, y) => Math.abs(x.col - here.col) - Math.abs(y.col - here.col) || x.col - y.col,
        )[0];
    }
  }
  return pick ? select(l, s, pick.group) : s;
}

/** Crosses out a top-number digit and opens its borrow box. Tapping again un-crosses. */
export function tapGiven(l: PadLayout, s: PadState, givenId: string): PadState {
  const cell = l.rows.flatMap((r) => r.cells).find((c) => c?.kind === 'given' && c.id === givenId);
  if (!cell || cell.kind !== 'given' || !cell.borrow) return s;
  if (s.crossed.includes(givenId))
    return { ...s, crossed: s.crossed.filter((id) => id !== givenId) };
  return select(l, { ...s, crossed: [...s.crossed, givenId] }, cell.borrow);
}

/** Puts the arrow's own digit in its box, and moves on if the arrow was the highlighted one. */
export function bringDown(l: PadLayout, s: PadState, group: string): PadState {
  const cell = l.rows.flatMap((r) => r.cells).find((c) => c?.kind === 'drop' && c.group === group);
  if (!cell || cell.kind !== 'drop') return s;
  const filled = { ...s, values: { ...s.values, [group]: cell.digit } };
  return s.active === group ? advance(l, filled) : filled;
}
