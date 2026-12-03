import { describe, it, expect } from 'vitest';
import { stackSum, type StackSum } from '../../src/helpers/stack-sum';

const ok: [string, StackSum][] = [
  ['9970 + 13711 = ?', { op: '+', a: '9970', b: '13711' }],
  ['What is 4,785 + 2,346?', { op: '+', a: '4785', b: '2346' }],
  ['9970−137=?', { op: '-', a: '9970', b: '137' }],
  ['  What is  9970   +   13711  =  ? ', { op: '+', a: '9970', b: '13711' }],
  ['47 x 36', { op: '×', a: '47', b: '36' }],
  ['8 × 998 = ?', { op: '×', a: '998', b: '8' }], // more digits on top
  ['847 ÷ 6 = ?', { op: '÷', a: '847', b: '6' }],
  ['999 / 12', { op: '÷', a: '999', b: '12' }],
];

const no = [
  '',
  '3 + 4 = ?',
  '5 - 9 = ?',
  '12 - 90',
  '84 ÷ 0',
  '6 ÷ 84',
  '4.5 + 12',
  '-12 + 40',
  '12 + 13 + 14',
  '007 + 5',
  '123456 + 12',
  '1234 × 5',
  '123 × 456',
  '1234 ÷ 5',
  '999 ÷ 123',
  '12 + ___ = 40',
  'Maya has 47 boxes of 36 pens. How many pens?',
  'Maya has 47 + 36 pens. How many?',
];

describe('stackSum', () => {
  it.each(ok)('gives the pad to %j', (text, sum) => {
    expect(stackSum(text)).toEqual(sum);
  });

  it.each(no)('keeps the pad away from %j', (text) => {
    expect(stackSum(text)).toBeNull();
  });
});
