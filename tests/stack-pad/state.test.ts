import { describe, it, expect } from 'vitest';
import { stackSum } from '../../src/helpers/stack-sum';
import { buildLayout } from '../../src/stack-pad/layout';
import {
  startState,
  select,
  press,
  write,
  erase,
  next,
  move,
  tapGiven,
  bringDown,
} from '../../src/stack-pad/state';

const L = (t: string) => buildLayout(stackSum(t)!);
const add = L('4785 + 2346');
const sub = L('5203 - 1876');
const div = L('847 ÷ 6');

describe('fill rules', () => {
  it('starts on the first group in order', () => {
    expect(startState(add)).toEqual({
      values: {},
      crossed: [],
      active: 'a4',
      fresh: true,
      returnTo: null,
    });
  });

  it('lands a one-digit "times" number in the ones and waits for Next', () => {
    let s = select(div, startState(div), 't1');
    s = press(div, s, '6');
    expect([s.values['t1'], s.active]).toEqual(['6', 't1']);
    expect(next(div, s).active).toBe('s1');
  });

  it('moves on by itself when a row is full', () => {
    const s = press(div, press(div, select(div, startState(div), 't1'), '2'), '4');
    expect([s.values['t1'], s.active]).toEqual(['24', 's1']);
  });

  it('gives the highlight back after a carry box', () => {
    const s = press(add, select(add, startState(add), 'c3'), '1');
    expect([s.values['c3'], s.active]).toEqual(['1', 'a4']);
    expect(s.returnTo).toBeNull();
  });

  it('keeps the first remembered box when going carry to carry', () => {
    let s = select(add, startState(add), 'c3');
    s = select(add, s, 'c2');
    expect(s.returnTo).toBe('a4');
  });

  it('forgets the remembered box when a normal box is picked', () => {
    let s = select(add, startState(add), 'c3');
    s = select(add, s, 'a2');
    expect(s).toMatchObject({ active: 'a2', returnTo: null, fresh: true });
  });

  it('ignores a group that does not exist', () => {
    const s = startState(add);
    expect(select(add, s, 'zzz')).toBe(s);
  });

  it('replaces a retyped box', () => {
    const s0 = { ...startState(div), values: { s0: '2' } };
    expect(press(div, select(div, s0, 's0'), '5').values['s0']).toBe('5');
  });

  it('adds a digit on the right when not fresh and not full', () => {
    let s = select(div, startState(div), 't1');
    s = { ...press(div, s, '6'), fresh: false };
    s = press(div, s, '3'); // not fresh and not full: adds on the right
    expect(s.values['t1']).toBe('63');
  });

  it('stays on the last group', () => {
    let s = select(add, startState(add), 'a0');
    s = press(add, s, '7');
    expect([s.values['a0'], s.active]).toEqual(['7', 'a0']);
  });

  it('puts the digit pressed on an arrow and moves on', () => {
    const s = press(div, select(div, startState(div), 'd1'), '9');
    expect([s.values['d1'], s.active]).toEqual(['9', 'q1']);
  });
});

describe('write', () => {
  it('refuses two digits in a one-digit box', () => {
    expect(write(add, startState(add), '13')).toBeNull();
  });
  it('puts two digits in a borrow box', () => {
    expect(write(sub, select(sub, startState(sub), 'b3'), '13')!.values['b3']).toBe('13');
  });
  it('treats one digit as a press', () => {
    expect(write(add, startState(add), '7')!.values['a4']).toBe('7');
  });
  it('replaces a division row', () => {
    const s = select(div, { ...startState(div), values: { t1: '99' } }, 't1');
    expect(write(div, s, '24')!.values['t1']).toBe('24');
  });
  it('refuses text that is not digits, and more than a remainder holds', () => {
    expect(write(sub, select(sub, startState(sub), 'b3'), '1x')).toBeNull();
    expect(write(sub, select(sub, startState(sub), 'b3'), '123')).toBeNull();
    expect(write(sub, select(sub, startState(sub), 'b3'), '')).toBeNull();
  });
  it('holds as many digits in the remainder as the divisor has', () => {
    const d = L('999 ÷ 12');
    expect(write(d, select(d, startState(d), 'rem'), '33')!.values['rem']).toBe('33');
    expect(write(d, select(d, startState(d), 'rem'), '333')).toBeNull();
  });
});

describe('tapGiven and bringDown', () => {
  it('crosses out and opens the box above', () => {
    expect(tapGiven(sub, startState(sub), 'g2')).toMatchObject({ crossed: ['g2'], active: 'b2' });
  });
  it('tapping again un-crosses', () => {
    const s = tapGiven(sub, startState(sub), 'g2');
    expect(tapGiven(sub, s, 'g2').crossed).toEqual([]);
  });
  it('returns to the remembered box after the borrow', () => {
    let s = press(sub, tapGiven(sub, startState(sub), 'g2'), '1');
    expect(s.active).toBe('b2'); // a borrow box holds two digits
    s = press(sub, s, '3');
    expect([s.values['b2'], s.active]).toEqual(['13', 'a3']);
  });
  it('moves on after one borrowed digit, unless it is a 1', () => {
    const four = press(sub, tapGiven(sub, startState(sub), 'g0'), '4');
    expect([four.values['b0'], four.active]).toEqual(['4', 'a3']);
    const one = press(sub, tapGiven(sub, startState(sub), 'g3'), '1');
    expect([one.values['b3'], one.active]).toEqual(['1', 'b3']);
    const thirteen = press(sub, one, '3');
    expect([thirteen.values['b3'], thirteen.active]).toEqual(['13', 'a3']);
  });
  it('still waits for a second remainder digit', () => {
    const d = L('999 ÷ 12');
    const s = press(d, select(d, startState(d), 'rem'), '3');
    expect(press(d, s, '4').values['rem']).toBe('34');
  });
  it('ignores a given that has no borrow box', () => {
    const s = startState(sub);
    expect(tapGiven(sub, s, 'h1')).toBe(s);
    expect(tapGiven(add, startState(add), 'g1')).toEqual(startState(add));
  });
  it('brings a digit down', () => {
    expect(bringDown(div, startState(div), 'd1').values['d1']).toBe('4');
  });
  it('moves on only when the arrow was the highlighted one', () => {
    expect(bringDown(div, select(div, startState(div), 'd1'), 'd1').active).toBe('q1');
    expect(bringDown(div, startState(div), 'd1').active).toBe('q0');
  });
  it('ignores a group that is not an arrow', () => {
    const s = startState(div);
    expect(bringDown(div, s, 'q0')).toBe(s);
  });
});

describe('erase and next', () => {
  it('empties a full box', () => {
    const s = erase(add, { ...startState(add), values: { a4: '5' } });
    expect(s.values['a4']).toBeUndefined();
    expect(s.active).toBe('a4');
  });
  it('goes back one when already empty', () => {
    const s = select(add, startState(add), 'a2');
    expect(erase(add, s).active).toBe('a3');
  });
  it('stays at the start when empty on the first group', () => {
    expect(erase(add, startState(add)).active).toBe('a4');
  });
  it('stays put when empty on a carry box', () => {
    const s = select(add, startState(add), 'c3');
    expect(erase(add, s).active).toBe('c3');
  });
  it('next goes to the following group, and stays on the last', () => {
    expect(next(add, startState(add)).active).toBe('a3');
    expect(next(add, select(add, startState(add), 'a0')).active).toBe('a0');
  });
  it('next on a carry box gives the highlight back', () => {
    expect(next(add, select(add, startState(add), 'c3')).active).toBe('a4');
  });
});

describe('decimal addition', () => {
  const dec = L('0.76 + 31.8');

  it('starts on the rightmost answer box', () => {
    expect(startState(dec).active).toBe('a5');
  });
  it('fills right to left and steps over the point', () => {
    let s = startState(dec);
    const went: string[] = [s.active];
    for (const d of '6532') {
      s = press(dec, s, d);
      went.push(s.active);
    }
    expect(went).toEqual(['a5', 'a4', 'a2', 'a1', 'a0']);
    expect(s.values).toEqual({ a5: '6', a4: '5', a2: '3', a1: '2' });
  });
  it('next steps over the point', () => {
    expect(next(dec, select(dec, startState(dec), 'a4')).active).toBe('a2');
  });
  it('erase on an empty box goes back over the point', () => {
    expect(erase(dec, select(dec, startState(dec), 'a2')).active).toBe('a4');
  });
  it('a carry into the ones gives the highlight back', () => {
    const s = press(dec, select(dec, select(dec, startState(dec), 'a4'), 'c2'), '1');
    expect([s.values['c2'], s.active]).toEqual(['1', 'a4']);
  });
  it('writes one digit per box, as in whole addition', () => {
    expect(write(dec, startState(dec), '13')).toBeNull();
    expect(write(dec, startState(dec), '6')!.active).toBe('a4');
  });
  it('a whole number beside a decimal: 12.3 + 28', () => {
    const mix = L('12.3 + 28');
    expect(next(mix, startState(mix)).active).toBe('a2');
  });
});

describe('move', () => {
  it('goes up to the nearest carry box', () => {
    expect(move(add, startState(add), 'up').active).toBe('c3');
  });
  it('goes left and right along a row', () => {
    const s = select(add, startState(add), 'a2');
    expect(move(add, s, 'left').active).toBe('a1');
    expect(move(add, s, 'right').active).toBe('a3');
  });
  it('stays put at an edge', () => {
    const s = startState(add);
    expect(move(add, s, 'right')).toBe(s);
    expect(move(add, s, 'down')).toBe(s);
  });
  it('goes down from a carry box', () => {
    expect(move(add, select(add, startState(add), 'c3'), 'down').active).toBe('a3');
  });
  it('skips the point, left and right', () => {
    const dec = L('0.76 + 31.8'); // the point is column 3
    expect(move(dec, select(dec, startState(dec), 'a4'), 'left').active).toBe('a2');
    expect(move(dec, select(dec, startState(dec), 'a2'), 'right').active).toBe('a4');
  });
  it('goes up to the carry over the same column, either side of the point', () => {
    const dec = L('0.76 + 31.8');
    expect(move(dec, select(dec, startState(dec), 'a2'), 'up').active).toBe('c2');
    expect(move(dec, select(dec, startState(dec), 'a4'), 'up').active).toBe('c4');
    expect(move(dec, startState(dec), 'up').active, 'from the rightmost box').toBe('c4');
  });
  it('treats a division row as one stop', () => {
    const s = select(div, startState(div), 't1');
    expect(move(div, s, 'left').active).toBe('t1');
    expect(move(div, s, 'up').active).toBe('d1'); // the arrow beside the row above
    expect(move(div, s, 'down').active).toBe('s1');
  });
});
