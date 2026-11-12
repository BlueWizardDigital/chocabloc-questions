// Coin pictures (Trello 476/475), shared by the pile and the choice pad so the two
// lookups cannot drift. For coin <name> under currency <cur> the picture is
// var(--cq-coin-<cur>-<name>-img, var(--cq-coin-<name>-img, <gold>)). <gold> is a solid
// gradient of --cq-coin-fallback-bg, so a game's picture is never painted over a
// background-color, and a variable set to `none` draws neither picture nor gold.
// Names come from these allow-lists, never from content.
const COIN_NAMES = ['toonie', 'loonie', 'quarter', 'dime', 'nickel', 'penny'] as const;
const CURRENCIES = ['cad', 'usd'] as const;
const COIN_GOLD =
  'linear-gradient(var(--cq-coin-fallback-bg, #d4af37), var(--cq-coin-fallback-bg, #d4af37))';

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
          `${scope.replace('{cur}', c)} [part~="${partPrefix}-${n}"] { background-image: var(--cq-coin-${c}-${n}-img, var(--cq-coin-${n}-img, ${COIN_GOLD})); }`,
      ),
    ),
  ].join('\n    ');
}
