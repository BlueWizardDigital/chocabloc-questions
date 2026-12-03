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
    expect(L('847 ÷ 6').groups['t1']).toMatchObject({ places: 2, advanceAt: 2 });
    expect(L('847 ÷ 6').groups['s1']).toMatchObject({ places: 2, advanceAt: 1 });
    expect(L('999 ÷ 12').groups['rem']!.max).toBe(2);
  });

  it('starts the first step one digit later when the divisor needs more', () => {
    const l = L('125 ÷ 12'); // 12 goes into 12: p = 2
    expect(l.order.slice(0, 4)).toEqual(['q1', 't1', 's1', 'd2']);
    expect(l.groups['t1']).toMatchObject({ places: 2, advanceAt: 2 });
    expect(l.groups['s1']).toMatchObject({ places: 2, advanceAt: 2 });
    const l2 = L('135 ÷ 24'); // 13 < 24, so 135: p = 3
    expect(l2.order).toEqual(['q2', 't2', 's2', 'rem']);
    expect(l2.groups['t2']).toMatchObject({ places: 3 });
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
    ];
    for (const [t, ans] of banned) expect(JSON.stringify(L(t))).not.toContain(ans);
  });
});
