import { NormalizeError } from '../types';
import type { CADBillValue, USDBillValue, BillValue, Currency } from '../types';

/** Bill denominations, ascending. Strings, because they are JSON keys. */
export const CAD_BILL_VALUES: readonly CADBillValue[] = ['5', '10', '20', '50', '100'];
export const USD_BILL_VALUES: readonly USDBillValue[] = ['1', '5', '10', '20', '50', '100'];

const MAX_BILL_COUNT = 10;

/**
 * Keep only allow-listed denominations whose count is a whole number 1..10.
 * Reads own properties only. Returns undefined when nothing survives.
 */
export function cleanBills(
  raw: unknown,
  currency: Currency,
): Partial<Record<BillValue, number>> | undefined {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return undefined;
  const src = raw as Record<string, unknown>;
  const allowed: readonly BillValue[] = currency === 'USD' ? USD_BILL_VALUES : CAD_BILL_VALUES;
  const out: Partial<Record<BillValue, number>> = {};
  let any = false;
  for (const key of allowed) {
    if (!Object.prototype.hasOwnProperty.call(src, key)) continue;
    const v = src[key];
    if (typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= MAX_BILL_COUNT) {
      out[key] = v;
      any = true;
    }
  }
  return any ? out : undefined;
}

function currencyFromSkillIds(skillIds: string[]): Currency {
  let usdFound = false;
  let cadFound = false;
  for (const id of skillIds) {
    if (id.endsWith('-USD')) usdFound = true;
    if (id.endsWith('-CAD')) cadFound = true;
  }
  if (usdFound && cadFound) {
    throw new NormalizeError(
      'Ambiguous currency in skill ids: both -USD and -CAD suffixes present',
      skillIds,
    );
  }
  if (usdFound) return 'USD';
  if (cadFound) return 'CAD';
  throw new NormalizeError('Cannot infer currency from skill ids', skillIds);
}

/**
 * The one currency rule: `content.currency` when it is 'CAD' or 'USD',
 * otherwise the -CAD/-USD skill id. Accepts raw wire content (any value) or
 * normalized content. Throws NormalizeError when neither names a currency.
 */
export function moneyCurrency(content: unknown, skillIds: string[]): Currency {
  if (typeof content === 'object' && content !== null) {
    const c = (content as Record<string, unknown>)['currency'];
    if (c === 'USD' || c === 'CAD') return c;
  }
  return currencyFromSkillIds(skillIds);
}
