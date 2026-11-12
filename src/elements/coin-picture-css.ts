import { CAD_BILL_VALUES, USD_BILL_VALUES } from '../helpers/money-bills';

// Coin pictures (Trello 476/475), shared by the pile and the choice pad so the two
// lookups cannot drift. For coin <name> under currency <cur> the picture is
// var(--cq-coin-<cur>-<name>-img, var(--cq-coin-<name>-img, <gold>)). <gold> is a solid
// gradient of --cq-coin-fallback-bg, so a game's picture is never painted over a
// background-color, and a variable set to `none` draws neither picture nor gold.
// Names come from these allow-lists, never from content.
const COIN_NAMES = ['toonie', 'loonie', 'quarter', 'dime', 'nickel', 'penny'] as const;
const CURRENCIES = ['cad', 'usd'] as const;
const BILL_VALUES = { cad: CAD_BILL_VALUES, usd: USD_BILL_VALUES } as const;
const COIN_GOLD =
  'linear-gradient(var(--cq-coin-fallback-bg, #d4af37), var(--cq-coin-fallback-bg, #d4af37))';

/** Every `{cur}` in a scope becomes the currency. */
const scoped = (scope: string, cur: string): string => scope.split('{cur}').join(cur);

/**
 * CSS for one element's coin pictures.
 * @param partPrefix part name before the coin name, e.g. `coin` -> `[part~="coin-quarter"]`
 * @param scope currency-scoped selector prefix; `{cur}` becomes cad or usd,
 *   e.g. `[part="canvas"][currency="{cur}"]` or `:host([currency="{cur}"])`
 */
export function coinPictureCss(partPrefix: string, scope: string): string {
  return [
    ...COIN_NAMES.map(
      (n) => `[part~="${partPrefix}-${n}"] { background-image: var(--cq-coin-${n}-img, ${COIN_GOLD}); }`,
    ),
    ...CURRENCIES.flatMap((c) =>
      COIN_NAMES.map(
        (n) =>
          `${scoped(scope, c)} [part~="${partPrefix}-${n}"] { background-image: var(--cq-coin-${c}-${n}-img, var(--cq-coin-${n}-img, ${COIN_GOLD})); }`,
      ),
    ),
  ].join('\n    ');
}

/**
 * CSS for the bill pictures (Trello 476). For bill <value> under currency <cur> the
 * picture is var(--cq-bill-<cur>-<value>-img, none), with nothing painted under it.
 * The `$<value>` placeholder card ([part="bill-label"]) shows only while that variable
 * is unset: once it is set (a picture or `none`), `visibility: var(...)` is invalid, so
 * the label inherits `hidden` from its wrapper. Values come from the allow-lists.
 * @param scope currency-scoped selector prefix, as for coinPictureCss
 */
export function billPictureCss(scope: string): string {
  return CURRENCIES.flatMap((c) =>
    BILL_VALUES[c].flatMap((v) => {
      const bill = `${scoped(scope, c)} [part~="bill-${v}"]`;
      const img = `--cq-bill-${c}-${v}-img`;
      return [
        `${bill} { background-image: var(${img}, none); }`,
        `${bill} [part="bill-label"] { visibility: var(${img}, visible); }`,
      ];
    }),
  ).join('\n    ');
}
