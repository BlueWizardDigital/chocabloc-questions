import { describe, it, expect } from 'vitest';
import { stackSum } from '../../src/helpers/stack-sum';
import { buildLayout } from '../../src/stack-pad/layout';

const L = (t: string) => buildLayout(stackSum(t)!);

describe('buildLayout', () => {
  it('lays out addition', () => {
    expect(L('4785 + 2346').order).toEqual(['a4', 'a3', 'a2', 'a1', 'a0']);
    expect(Object.keys(L('4785 + 2346').groups).filter((g) => g[0] === 'c')).toEqual([
      'c0',
      'c1',
      'c2',
      'c3',
    ]);
    expect(L('4785 + 2346').columns).toBe(5);
  });

  it('lays out subtraction', () => {
    const l = L('5203 - 1876');
    expect(l.groups['b3']).toMatchObject({ max: 2, advanceAt: 2 });
    expect(l.order).toEqual(['a3', 'a2', 'a1', 'a0']);
    expect(l.rows[1]!.cells[2]).toEqual({ kind: 'given', id: 'g2', digit: '0', borrow: 'b2' });
  });

  it('lays out multiplication by one digit', () => {
    const l = L('998 × 8');
    expect(l.columns).toBe(4);
    expect(Object.keys(l.groups).filter((g) => g[0] === 'c')).toEqual(['c1', 'c2']);
    expect(l.order).toEqual(['a3', 'a2', 'a1', 'a0']);
  });

  it('lays out multiplication by two digits', () => {
    const l = L('47 × 36');
    expect(l.order).toEqual([
      'p1-3',
      'p1-2',
      'p1-1',
      'p1-0',
      'p2-3',
      'p2-2',
      'p2-1',
      'p2-0',
      't3',
      't2',
      't1',
      't0',
    ]);
    expect(l.rows.map((r) => r.chip).filter(Boolean)).toEqual(['× 6', '× 30']);
    expect(l.groups['p2-3']!.hint).toBe('0');
    expect(l.groups['p2-2']!.hint).toBeUndefined();
    expect(Object.keys(l.groups).filter((g) => g.startsWith('c1-'))).toEqual(['c1-2']);
    expect(Object.keys(l.groups).filter((g) => g.startsWith('c2-'))).toEqual(['c2-2']);
    expect(Object.keys(l.groups).filter((g) => g[0] === 's')).toEqual(['s0', 's1', 's2']);
  });

  it('lays out long division', () => {
    expect(L('847 ÷ 6').order).toEqual([
      'q0',
      't0',
      's0',
      'd1',
      'q1',
      't1',
      's1',
      'd2',
      'q2',
      't2',
      's2',
      'rem',
    ]);
    expect(L('147 ÷ 6').order[0]).toBe('q1'); // 14 is the first number 6 goes into
    expect(L('847 ÷ 6').groups['t1']).toMatchObject({ max: 2, advanceAt: 2 });
    expect(L('847 ÷ 6').groups['s1']).toMatchObject({ max: 2, advanceAt: 1 });
    expect(L('999 ÷ 12').groups['rem']!.max).toBe(2);
  });

  it('starts the first step one digit later when the divisor needs more', () => {
    const l = L('125 ÷ 12'); // 12 goes into 12: p = 2
    expect(l.order.slice(0, 4)).toEqual(['q1', 't1', 's1', 'd2']);
    expect(l.groups['t1']).toMatchObject({ max: 2, advanceAt: 2 });
    expect(l.groups['s1']).toMatchObject({ max: 2, advanceAt: 2 });
    const l2 = L('135 ÷ 24'); // 13 < 24, so 135: p = 3
    expect(l2.order).toEqual(['q2', 't2', 's2', 'rem']);
    expect(l2.groups['t2']).toMatchObject({ max: 3 });
  });

  it('puts a one-digit box in the ones place of a row', () => {
    const l = L('847 ÷ 6');
    const t1 = l.rows.flatMap((r) => r.cells).filter((c) => c?.kind === 'box' && c.group === 't1');
    expect(t1).toEqual([
      { kind: 'box', group: 't1', place: 1 },
      { kind: 'box', group: 't1', place: 0 },
    ]);
  });

  it('brings the next digit down beside the take-away row', () => {
    const l = L('847 ÷ 6');
    const drops = l.rows.flatMap((r) => r.cells).filter((c) => c?.kind === 'drop');
    expect(drops).toEqual([
      { kind: 'drop', group: 'd1', from: 'g1', digit: '4' },
      { kind: 'drop', group: 'd2', from: 'g2', digit: '7' },
    ]);
  });

  it.each(['99999 + 99999', '99999 - 10000', '999 × 99', '999 × 9', '999 ÷ 99', '100 ÷ 10'])(
    'is a full grid for the largest %s',
    (t) => {
      const l = L(t);
      for (const r of l.rows) expect(r.cells).toHaveLength(l.columns);
      const cells = l.rows.flatMap((r) => r.cells);
      for (const g of l.order) {
        expect(l.groups[g]).toBeDefined();
        expect(cells.some((c) => c && 'group' in c && c.group === g)).toBe(true);
      }
    },
  );

  it('never holds the answer', () => {
    const banned: [string, string][] = [
      ['4785 + 2346', '7131'],
      ['5203 - 1876', '3327'],
      ['47 × 36', '1692'],
      ['847 ÷ 6', '141'],
      ['0.76 + 31.8', '3256'],
      ['0.76 + 31.8', '32.56'],
      ['12.3 + 28', '403'],
      ['12.3 + 28', '40.3'],
      ['4.19 + 85.66', '8985'],
      ['4.19 + 85.66', '89.85'],
      ['1.234 + 5.6', '6834'],
      ['1.234 + 5.6', '6.834'],
    ];
    for (const [t, ans] of banned) expect(JSON.stringify(L(t)), t).not.toContain(ans);
  });

  it('lays out whole addition exactly as before decimals', () => {
    const box = (group: string) => ({ kind: 'box', group, place: 0 });
    const given = (id: string, digit: string) => ({ kind: 'given', id, digit });
    const g = (label: string) => ({ max: 1, advanceAt: 1, label });
    expect(L('47 + 368')).toStrictEqual({
      columns: 4,
      rows: [
        { cells: [box('c0'), box('c1'), box('c2'), null], small: true, tone: 'gold' },
        { cells: [null, null, given('g2', '4'), given('g3', '7')] },
        {
          cells: [null, given('h1', '3'), given('h2', '6'), given('h3', '8')],
          gutter: '+',
          line: [0, 3],
        },
        { cells: [box('a0'), box('a1'), box('a2'), box('a3')] },
      ],
      groups: {
        c0: g('Carry, thousands'),
        c1: g('Carry, hundreds'),
        c2: g('Carry, tens'),
        a0: g('Answer, thousands'),
        a1: g('Answer, hundreds'),
        a2: g('Answer, tens'),
        a3: g('Answer, ones'),
      },
      order: ['a3', 'a2', 'a1', 'a0'],
    });
  });
});

describe('buildLayout, decimal addition', () => {
  const labels = (t: string, prefix: string) =>
    Object.fromEntries(
      Object.entries(L(t).groups)
        .filter(([id]) => id[0] === prefix)
        .map(([id, g]) => [id, g.label]),
    );
  const given = (id: string, digit: string) => ({ kind: 'given', id, digit });
  const zero = (id: string) => ({ kind: 'given', id, digit: '0', placeholder: true });
  const point = { kind: 'point' };
  const faintPoint = { kind: 'point', placeholder: true };

  it('lines the points up in a column of their own: 0.76 + 31.8', () => {
    const l = L('0.76 + 31.8');
    expect(l.columns).toBe(6); // a carry column, tens, ones, the point, tenths, hundredths
    expect(l.rows[1]!.cells).toStrictEqual([
      null,
      null,
      given('g2', '0'),
      point,
      given('g4', '7'),
      given('g5', '6'),
    ]);
    // 31.8 has no hundredths: a placeholder 0 holds the place.
    expect(l.rows[2]!.cells).toStrictEqual([
      null,
      given('h1', '3'),
      given('h2', '1'),
      point,
      given('h4', '8'),
      zero('h5'),
    ]);
    expect(l.rows[2]).toMatchObject({ gutter: '+', line: [0, 5] });
  });

  it('gives the answer row a point, not a box', () => {
    const l = L('0.76 + 31.8');
    const answer = l.rows[3]!.cells;
    expect(answer[3]).toStrictEqual(point);
    expect(
      answer.filter((c) => c?.kind === 'box').map((c) => c && 'group' in c && c.group),
    ).toEqual(['a0', 'a1', 'a2', 'a4', 'a5']);
    expect(l.groups['a3']).toBeUndefined();
  });

  it('names the places from the point: 0.76 + 31.8', () => {
    expect(labels('0.76 + 31.8', 'a')).toEqual({
      a0: 'Answer, hundreds',
      a1: 'Answer, tens',
      a2: 'Answer, ones',
      a4: 'Answer, tenths',
      a5: 'Answer, hundredths',
    });
    // No carry over the point or the rightmost column. Tenths carry into the ones.
    expect(labels('0.76 + 31.8', 'c')).toEqual({
      c0: 'Carry, hundreds',
      c1: 'Carry, tens',
      c2: 'Carry, ones',
      c4: 'Carry, tenths',
    });
    expect(L('0.76 + 31.8').rows[0]!.cells.map((c) => c && 'group' in c && c.group)).toEqual([
      'c0',
      'c1',
      'c2',
      null,
      'c4',
      null,
    ]);
  });

  it('fills right to left, past the point: 0.76 + 31.8', () => {
    expect(L('0.76 + 31.8').order).toEqual(['a5', 'a4', 'a2', 'a1', 'a0']);
  });

  it('gives a whole number a placeholder point and 0: 12.3 + 28', () => {
    const l = L('12.3 + 28');
    expect(l.columns).toBe(5);
    expect(l.rows[1]!.cells).toStrictEqual([
      null,
      given('g1', '1'),
      given('g2', '2'),
      point,
      given('g4', '3'),
    ]);
    expect(l.rows[2]!.cells).toStrictEqual([
      null,
      given('h1', '2'),
      given('h2', '8'),
      faintPoint,
      zero('h4'),
    ]);
    expect(l.rows[3]!.cells[3]).toStrictEqual(point);
    expect(l.order).toEqual(['a4', 'a2', 'a1', 'a0']);
    expect(labels('12.3 + 28', 'a')).toEqual({
      a0: 'Answer, hundreds',
      a1: 'Answer, tens',
      a2: 'Answer, ones',
      a4: 'Answer, tenths',
    });
    expect(labels('12.3 + 28', 'c')).toEqual({
      c0: 'Carry, hundreds',
      c1: 'Carry, tens',
      c2: 'Carry, ones',
    });
  });

  it('reaches the thousandths: 1.234 + 5.6', () => {
    const l = L('1.234 + 5.6');
    expect(l.columns).toBe(6);
    expect(l.rows[2]!.cells).toStrictEqual([
      null,
      given('h1', '5'),
      point,
      given('h3', '6'),
      zero('h4'),
      zero('h5'),
    ]);
    expect(l.order).toEqual(['a5', 'a4', 'a3', 'a1', 'a0']);
    expect(labels('1.234 + 5.6', 'a')).toEqual({
      a0: 'Answer, tens',
      a1: 'Answer, ones',
      a3: 'Answer, tenths',
      a4: 'Answer, hundredths',
      a5: 'Answer, thousandths',
    });
    expect(labels('1.234 + 5.6', 'c')).toEqual({
      c0: 'Carry, tens',
      c1: 'Carry, ones',
      c3: 'Carry, tenths',
      c4: 'Carry, hundredths',
    });
  });

  it('lines up a whole number written second, and a decimal written first', () => {
    const l = L('28 + 12.3');
    expect(l.rows[1]!.cells).toStrictEqual([
      null,
      given('g1', '2'),
      given('g2', '8'),
      faintPoint,
      zero('g4'),
    ]);
    expect(l.rows[2]!.cells).toStrictEqual([
      null,
      given('h1', '1'),
      given('h2', '2'),
      point,
      given('h4', '3'),
    ]);
  });

  const widest = ['1.234 + 9.999', '99.99 + 99.99', '999.9 + 99.9', '0.5 + 0.3'];

  it.each(widest)('is a full grid for %s', (t) => {
    const l = L(t);
    for (const r of l.rows) expect(r.cells).toHaveLength(l.columns);
    const cells = l.rows.flatMap((r) => r.cells);
    for (const g of l.order) {
      expect(l.groups[g]).toBeDefined();
      expect(cells.some((c) => c && 'group' in c && c.group === g)).toBe(true);
    }
    // Every answer box is in the order, and every carry box is a group.
    const answerBoxes = l.rows[3]!.cells.filter((c) => c?.kind === 'box');
    expect(answerBoxes).toHaveLength(l.order.length);
    for (const c of l.rows[0]!.cells)
      if (c) expect(l.groups[(c as { group: string }).group]).toBeDefined();
  });

  it.each(widest)('is no wider than the widest whole sum: %s', (t) => {
    expect(L(t).columns).toBeLessThanOrEqual(L('99999 + 99999').columns);
  });
});
