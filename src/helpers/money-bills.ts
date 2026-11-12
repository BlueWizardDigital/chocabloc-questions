import { NormalizeError } from '../types';
import type { CADBillValue, USDBillValue, BillValue, Currency } from '../types';

/** Bill denominations, ascending. Strings, because they are JSON keys. */
export const CAD_BILL_VALUES: readonly CADBillValue[] = ['5', '10', '20', '50', '100'];
export const USD_BILL_VALUES: readonly USDBillValue[] = ['1', '5', '10', '20', '50', '100'];

/** The same denominations, biggest first. */
export const CAD_BILLS_DESC: readonly CADBillValue[] = [...CAD_BILL_VALUES].reverse();
export const USD_BILLS_DESC: readonly USDBillValue[] = [...USD_BILL_VALUES].reverse();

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
  // No prototype: a polluted Object.prototype must not add counts the readers would see.
  const out: Partial<Record<BillValue, number>> = Object.create(null);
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

/**
 * The currency to draw a question's money in, as the lower-case CSS name, or null.
 * A money question applies the one currency rule (moneyCurrency: content.currency,
 * else the -CAD/-USD skill id); a text question with a coin scene uses the scene's
 * own currency only. Allow-listed, so safe for an attribute value.
 */
export function questionCurrency(q: unknown): 'cad' | 'usd' | null {
  if (typeof q !== 'object' || q === null) return null;
  const r = q as Record<string, unknown>;
  const content = r['content'];
  if (r['format'] === 'money') {
    const ids: unknown = r['skillIds'];
    const skillIds = Array.isArray(ids) ? ids.filter((s): s is string => typeof s === 'string') : [];
    try {
      return moneyCurrency(content, skillIds) === 'USD' ? 'usd' : 'cad';
    } catch (e) {
      if (e instanceof NormalizeError) return null;
      throw e;
    }
  }
  if (typeof content !== 'object' || content === null) return null;
  const scene = (content as Record<string, unknown>)['coinScene'];
  const c =
    typeof scene === 'object' && scene !== null
      ? (scene as Record<string, unknown>)['currency']
      : undefined;
  return c === 'USD' ? 'usd' : c === 'CAD' ? 'cad' : null;
}
