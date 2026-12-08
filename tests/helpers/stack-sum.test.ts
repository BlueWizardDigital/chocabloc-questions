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
  // Decimal addition: the numbers keep their point.
  ['0.76 + 31.8 = ?', { op: '+', a: '0.76', b: '31.8' }],
  ['4.19 + 85.66 = ?', { op: '+', a: '4.19', b: '85.66' }],
  ['12.3 + 28 = ?', { op: '+', a: '12.3', b: '28' }],
  ['28 + 12.3', { op: '+', a: '28', b: '12.3' }],
  ['4.5 + 12', { op: '+', a: '4.5', b: '12' }],
  ['0.5 + 0.3', { op: '+', a: '0.5', b: '0.3' }], // two digits, the point not counted
  ['What is 4.19 + 85.66?', { op: '+', a: '4.19', b: '85.66' }],
  ['0.76+31.8=?', { op: '+', a: '0.76', b: '31.8' }],
  ['2.50 + 1.2', { op: '+', a: '2.50', b: '1.2' }],
  // At most 4 columns of digits: the widest whole part and the most decimal places.
  ['1.234 + 5.6', { op: '+', a: '1.234', b: '5.6' }], // 1 + 3
  ['85.66 + 99.99', { op: '+', a: '85.66', b: '99.99' }], // 2 + 2
  ['999.9 + 0.1', { op: '+', a: '999.9', b: '0.1' }], // 3 + 1
];

const no = [
  '',
  '3 + 4 = ?',
  '5 - 9 = ?',
  '12 - 90',
  '84 ÷ 0',
  '6 ÷ 84',
  '-12 + 40',
  // Decimals: no extra zeros in front, 3 places, 5 digits, and only for +.
  // And no wider than the widest whole sum: whole part + decimal places at most 4.
  '123.45 + 9.9',
  '12.345 + 6.78',
  '12345 + 0.123',
  '1234.5 + 6',
  'What is 1,234.5 + 6.78?',
  '05.3 + 1.2',
  '00.5 + 1.2',
  '1.2345 + 1.2',
  '1234.56 + 1.2',
  '.5 + 1.2',
  '4. + 1.2',
  '1.2.3 + 4',
  '4.5 - 1.2',
  '12.5 - 3',
  '1.5 × 12',
  '12 × 1.5',
  '12.6 ÷ 3',
  '126 ÷ 0.5',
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
