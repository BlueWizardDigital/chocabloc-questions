import type {
  AnswerValue,
  BillValue,
  CADCoinName,
  Currency,
  QuestionFormat,
  USDCoinName,
} from '../types';
import { CAD_BILL_VALUES, USD_BILL_VALUES } from './money-bills';

export type CurrencyFormatOptions = {
  currency?: Currency;
  locale?: string;
};

export function formatCurrency(cents: number, opts: CurrencyFormatOptions = {}): string {
  const currency = opts.currency ?? 'USD';
  const locale = opts.locale ?? 'en-US';
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
  }).format(cents / 100);
}

// Pedagogical money formatting convention (CCSS 2.MD.C.8 + 4.NF.C.6 aligned):
//   Sub-dollar amounts use cent symbol form (`45¢`) — matches real coin/price-
//     tag notation early-grade learners encounter, requires no decimal place
//     value understanding.
//   Dollar-plus amounts use decimal form (`$1.25`) — cent form past 100¢ is
//     incorrect notation (`125¢` is not how money is written) and by that
//     stage decimal place value is being taught anyway.
export function formatAnswerForDisplay(
  answer: AnswerValue,
  format: QuestionFormat,
  opts: CurrencyFormatOptions = {},
): string {
  // The platform's choices-only wire sends cents as strings ("200").
  const cents =
    typeof answer === 'number' ? answer
      : typeof answer === 'string' && /^\d+$/.test(answer) ? Number(answer)
        : undefined;
  if (format === 'money' && cents !== undefined) {
    if (cents >= 0 && cents < 100) return `${cents}¢`;
    return formatCurrency(cents, opts);
  }
  if (format === 'money_budget_adjust' && typeof answer === 'string') {
    const cents = Number(answer);
    if (Number.isFinite(cents)) {
      if (cents >= 0 && cents < 100) return `${cents}¢`;
      return formatCurrency(cents, opts);
    }
  }
  if (Array.isArray(answer)) {
    // Only a pair of numbers is a coordinate point. Any other list (e.g. the
    // coin names in money_coin_colour answers) reads as a list.
    if (answer.length === 2 && answer.every((v) => typeof v === 'number')) {
      return `(${answer[0]}, ${answer[1]})`;
    }
    return answer.length === 0 ? 'None' : answer.join(', ');
  }
  return String(answer);
}

const USD_ORDER: readonly USDCoinName[] = ['quarter', 'dime', 'nickel', 'penny'];
const CAD_ORDER: readonly CADCoinName[] = ['toonie', 'loonie', 'quarter', 'dime', 'nickel'];

const COIN_LABELS: Readonly<Record<USDCoinName | CADCoinName, { one: string; many: string }>> = {
  penny: { one: 'penny', many: 'pennies' },
  nickel: { one: 'nickel', many: 'nickels' },
  dime: { one: 'dime', many: 'dimes' },
  quarter: { one: 'quarter', many: 'quarters' },
  loonie: { one: 'loonie', many: 'loonies' },
  toonie: { one: 'toonie', many: 'toonies' },
};

// Bills read before the coins, biggest first (Trello 476).
const CAD_BILLS_DESC: readonly BillValue[] = [...CAD_BILL_VALUES].reverse();
const USD_BILLS_DESC: readonly BillValue[] = [...USD_BILL_VALUES].reverse();

export function formatCoinCountForScreenReader(
  coins: Partial<Record<USDCoinName | CADCoinName, number>>,
  currency: Currency,
  bills?: Partial<Record<BillValue, number>>,
): string {
  const order = currency === 'USD' ? USD_ORDER : CAD_ORDER;
  const parts: string[] = [];
  if (bills) {
    for (const value of currency === 'USD' ? USD_BILLS_DESC : CAD_BILLS_DESC) {
      const count = bills[value];
      if (typeof count !== 'number' || count <= 0) continue;
      parts.push(`${count} $${value} ${count === 1 ? 'bill' : 'bills'}`);
    }
  }
  for (const key of order) {
    const count = coins[key];
    if (typeof count !== 'number' || count <= 0) continue;
    const labels = COIN_LABELS[key];
    parts.push(`${count} ${count === 1 ? labels.one : labels.many}`);
  }
  return parts.join(', ');
}
