import type {
  BillValue,
  CADCoinName,
  Choice,
  Currency,
  MoneyContent,
  MoneyQuestion,
  TextOnlyQuestion,
  USDCoinName,
} from '../types';
import { NormalizeError } from '../types';
import { syncChoicePad, handlePick } from './shared-pad';
import { formatCoinCountForScreenReader } from '../helpers/formatters';
import { CAD_BILL_VALUES, USD_BILL_VALUES, cleanBills, moneyCurrency } from '../helpers/money-bills';
import { billPictureCss, coinPictureCss } from './coin-picture-css';
import './ChocaChoicePad';

// The canvas carries `currency="cad|usd"`; without it only the old names apply.
const CANVAS_SCOPE = '[part="canvas"][currency="{cur}"]';
const COIN_PICTURE_CSS = coinPictureCss('coin', CANVAS_SCOPE);
const BILL_PICTURE_CSS = billPictureCss(CANVAS_SCOPE);

const TEMPLATE = `
  <style>
    :host {
      display: block;
      font-family: var(--cq-font, system-ui, sans-serif);
      color: var(--cq-text, #222);
      background: var(--cq-bg, transparent);
    }
    [part="container"] {
      display: flex;
      flex-direction: column;
      gap: var(--cq-section-gap, 16px);
      padding: var(--cq-container-padding, 16px);
      background: var(--cq-container-bg, transparent);
      border-radius: var(--cq-container-radius, 0);
      border: var(--cq-container-border, none);
      outline: 2px solid transparent;
    }
    [part="container"]:focus-visible {
      outline: 2px solid var(--cq-focus-ring, currentColor);
      outline-offset: 2px;
    }
    @media (prefers-reduced-motion: no-preference) {
      [part="container"] {
        transition: outline-color 120ms ease;
      }
    }
    .sr-only {
      position: absolute;
      width: 1px;
      height: 1px;
      padding: 0;
      margin: -1px;
      overflow: hidden;
      clip: rect(0, 0, 0, 0);
      white-space: nowrap;
      border: 0;
    }
    [part="prompt"] {
      font-size: var(--cq-prompt-size, 1rem);
      font-weight: var(--cq-prompt-weight, 600);
    }
    [part="canvas"] {
      display: flex;
      flex-direction: column;
      gap: var(--cq-coin-row-gap, 8px);
      align-items: var(--cq-canvas-align, flex-start);
      justify-content: var(--cq-canvas-justify, flex-start);
    }
    [part~="coin-row"] {
      display: flex;
      flex-direction: row;
      align-items: center;
    }
    [part~="coin"] {
      --cq-coin-px: var(--cq-coin-size, 56px);
      width: var(--cq-coin-px);
      height: var(--cq-coin-px);
      border-radius: 50%;
      background-size: contain;
      background-position: center;
      background-repeat: no-repeat;
      position: relative;
      flex: 0 0 auto;
    }
    [part~="coin"]:not(:first-child) {
      margin-left: calc(var(--cq-coin-px) * var(--cq-coin-overlap-frac, -0.25));
    }
    [part~="coin-toonie"]  { --cq-coin-px: var(--cq-coin-toonie-size, var(--cq-coin-size, 56px)); }
    [part~="coin-loonie"]  { --cq-coin-px: var(--cq-coin-loonie-size, var(--cq-coin-size, 56px)); }
    [part~="coin-quarter"] { --cq-coin-px: var(--cq-coin-quarter-size, var(--cq-coin-size, 56px)); }
    [part~="coin-dime"]    { --cq-coin-px: var(--cq-coin-dime-size, 40px); }
    [part~="coin-nickel"]  { --cq-coin-px: var(--cq-coin-nickel-size, 43px); }
    [part~="coin-penny"]   { --cq-coin-px: var(--cq-coin-penny-size, 43px); }
    ${COIN_PICTURE_CSS}
    /* Bills (Trello 476): one fanned pile per kind above the coins, piles side by side. */
    [part="bill-piles"] {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-start;
      gap: 10px 14px;
      max-width: 100%;
      margin-bottom: 4px;
    }
    [part~="bill-pile"] {
      display: grid;
      flex: 0 0 auto;
    }
    /* A pile's bills share one grid cell, so the pile grows to hold them all. Each bill
       sits --_cq-fan steps right and down from the top one; a step is 0.1 of the bill
       width across and 0.08 down (11.2px and 8.96px at 112px), so at least 8px of every
       lower bill shows, and the step scales with --cq-bill-width. */
    [part~="bill"] {
      --_cq-bw: var(--cq-bill-width, 112px);
      grid-area: 1 / 1;
      position: relative;
      box-sizing: border-box;
      width: var(--_cq-bw);
      height: calc(var(--_cq-bw) * 235 / 512);
      margin: calc(var(--_cq-bw) * 0.08 * var(--_cq-fan, 0)) 0 0
        calc(var(--_cq-bw) * 0.1 * var(--_cq-fan, 0));
      background-size: contain;
      background-position: center;
      background-repeat: no-repeat;
    }
    [part="canvas"][currency="usd"] [part~="bill"] { height: calc(var(--_cq-bw) * 218 / 512); }
    .bill-card {
      position: absolute;
      top: 0;
      right: 0;
      bottom: 0;
      left: 0;
      visibility: hidden;
    }
    [part="bill-label"] {
      position: absolute;
      top: 0;
      right: 0;
      bottom: 0;
      left: 0;
      box-sizing: border-box;
      display: flex;
      align-items: center;
      justify-content: center;
      visibility: visible;
      background: #eaf4e4;
      border: 1.5px solid #5f7f52;
      border-radius: 6px;
      color: #24401b;
      font-weight: 700;
      font-size: calc(var(--_cq-bw) * 0.2);
      line-height: 1;
    }
    ${BILL_PICTURE_CSS}
  </style>
  <div part="container" role="group" tabindex="-1">
    <div part="prompt"></div>
    <div part="canvas"></div>
    <div class="sr-only" aria-live="polite"></div>
    <choca-choice-pad part="choices"></choca-choice-pad>
  </div>
`;

const COIN_ORDER: readonly (USDCoinName | CADCoinName)[] = [
  'toonie',
  'loonie',
  'quarter',
  'dime',
  'nickel',
  'penny',
];

const DEFAULT_PROMPT = 'How much money is shown?';

// v0.6.0-beta.11+: a text question with `content.coinScene` (money_coin_*
// identify questions) renders its scene here too; answers stay text.
type CoinPileQuestion = MoneyQuestion | TextOnlyQuestion;

function coinContent(q: CoinPileQuestion): MoneyContent | undefined {
  return q.format === 'money' ? q.content : q.content.coinScene;
}

// The currency to draw in, allow-listed. A host may set raw content straight on the
// element, so a money question applies the one currency rule (content.currency, else
// the -CAD/-USD skill id); a coin scene keeps its own currency only, as before.
function drawCurrency(q: CoinPileQuestion): Currency | null {
  if (q.format === 'text') {
    const c = coinContent(q)?.currency;
    return c === 'USD' || c === 'CAD' ? c : null;
  }
  const ids: unknown = q.skillIds;
  const skillIds = Array.isArray(ids) ? ids.filter((s): s is string => typeof s === 'string') : [];
  try {
    return moneyCurrency(q.content, skillIds);
  } catch (e) {
    if (e instanceof NormalizeError) return null;
    throw e;
  }
}

// Bills pass the element's own check (spec § 4.1) even when the normalizer was skipped.
function drawBills(q: CoinPileQuestion, cur: Currency | null): Partial<Record<BillValue, number>> | undefined {
  // A coin scene never draws bills.
  if (q.format !== 'money' || !cur) return undefined;
  const content: unknown = q.content;
  if (typeof content !== 'object' || content === null) return undefined;
  return cleanBills((content as Record<string, unknown>)['bills'], cur);
}

export class ChocaCoinPile extends HTMLElement {
  private _shadow: ShadowRoot;
  private _question: CoinPileQuestion | null = null;
  private _prompt: string = DEFAULT_PROMPT;
  private _renderedAt = 0;
  private _defaultPad!: HTMLElement;
  private _canvas!: HTMLElement;
  private _promptEl!: HTMLElement;
  private _liveRegion!: HTMLElement;
  private _container!: HTMLElement;

  static get observedAttributes(): string[] {
    return ['answer-mode', 'disabled', 'locale', 'seed', 'student-answer'];
  }

  constructor() {
    super();
    this._shadow = this.attachShadow({ mode: 'open' });
    this._shadow.innerHTML = TEMPLATE;
    this._canvas = this._shadow.querySelector('[part="canvas"]') as HTMLElement;
    this._promptEl = this._shadow.querySelector('[part="prompt"]') as HTMLElement;
    this._defaultPad = this._shadow.querySelector('choca-choice-pad') as HTMLElement;
    this._liveRegion = this._shadow.querySelector('[aria-live="polite"]') as HTMLElement;
    this._container = this._shadow.querySelector('[part="container"]') as HTMLElement;
    // Listen on shadow root so picks bubble through composed paths
    this._shadow.addEventListener('picked', (e) =>
      this._onPicked((e as CustomEvent).detail as Choice),
    );
  }

  connectedCallback(): void {
    this._render();
  }

  attributeChangedCallback(): void {
    this._render();
  }

  set question(q: CoinPileQuestion) {
    // Defensive: if a non-money question slipped through TypeScript at runtime,
    // log and skip rather than crash. The dispatcher (ChocablocQuestion) routes
    // by format, so this guard catches direct misuse only.
    const format = (q as { format: string }).format;
    if (format !== 'money' && !(format === 'text' && (q as TextOnlyQuestion).content?.coinScene)) {
      console.error(
        `[chocabloc-questions] ChocaCoinPile only renders money questions or text with a coinScene, got: ${format}`,
      );
      return;
    }
    this._question = q;
    // Auto-bind prompt from the question if present. Caller can still
    // override via the `prompt` setter AFTER assigning question.
    if (typeof q.questionText === 'string' && q.questionText.length > 0) {
      this._prompt = q.questionText;
    } else if (q.format === 'text') {
      this._prompt = q.content.stem;
    }
    this._render();
  }

  get question(): CoinPileQuestion | null {
    return this._question;
  }

  set prompt(text: string) {
    this._prompt = typeof text === 'string' ? text : DEFAULT_PROMPT;
    this._renderPrompt();
  }

  get prompt(): string {
    return this._prompt;
  }

  private _render(): void {
    if (!this._question) return;
    this._renderPrompt();
    // Clear the canvas once, then bills, then coins: each step only appends.
    this._canvas.replaceChildren();
    const cur = drawCurrency(this._question);
    if (cur) this._canvas.setAttribute('currency', cur === 'USD' ? 'usd' : 'cad');
    else this._canvas.removeAttribute('currency');
    const bills = drawBills(this._question, cur);
    if (cur && bills) this._renderBills(cur, bills);
    this._renderCoins();
    this._renderChoices();
    this._renderLiveRegion(cur, bills);
    this._renderAria();
    this._renderedAt = performance.now();
    this.dispatchEvent(
      new CustomEvent('rendered', {
        detail: { renderedAt: this._renderedAt },
        bubbles: true,
        composed: true,
      }),
    );
  }

  private _renderPrompt(): void {
    // R2.8: textContent only
    this._promptEl.textContent = this._prompt;
  }

  // One pile per bill kind, biggest first. `bills` is already allow-listed (drawBills).
  private _renderBills(cur: Currency, bills: Partial<Record<BillValue, number>>): void {
    const values: readonly BillValue[] = cur === 'USD' ? USD_BILL_VALUES : CAD_BILL_VALUES;
    const piles = document.createElement('div');
    piles.setAttribute('part', 'bill-piles');
    for (let k = values.length - 1; k >= 0; k--) {
      const value = values[k] as BillValue;
      const count = bills[value] ?? 0;
      if (count <= 0) continue;
      const pile = document.createElement('div');
      pile.setAttribute('part', `bill-pile bill-pile-${value}`);
      for (let i = 0; i < count; i++) {
        const bill = document.createElement('span');
        bill.setAttribute('part', `bill bill-${value}`);
        bill.setAttribute('role', 'img');
        bill.setAttribute('aria-label', `$${value} bill`);
        // Later bills paint on top, so the first sits furthest right and down.
        bill.style.setProperty('--_cq-fan', String(count - 1 - i));
        const card = document.createElement('span');
        card.className = 'bill-card';
        const label = document.createElement('span');
        label.setAttribute('part', 'bill-label');
        label.textContent = `$${value}`;
        card.appendChild(label);
        bill.appendChild(card);
        pile.appendChild(bill);
      }
      piles.appendChild(pile);
    }
    this._canvas.appendChild(piles);
  }

  private _renderCoins(): void {
    if (!this._question) return;
    const content = coinContent(this._question);
    if (!content) return;
    const coins = content.coins as Partial<Record<USDCoinName | CADCoinName, number>>;
    // In a scene (text question) the coin names are often the answer, so
    // label coins generically for assistive tech.
    const isScene = this._question.format === 'text';
    for (const name of COIN_ORDER) {
      const count = coins[name] ?? 0;
      if (count <= 0) continue;
      const row = document.createElement('div');
      row.setAttribute('part', `coin-row coin-row-${name}`);
      for (let i = 0; i < count; i++) {
        const span = document.createElement('span');
        span.setAttribute('part', `coin coin-${name}`);
        span.setAttribute('role', 'img');
        span.setAttribute('aria-label', isScene ? 'coin' : name);
        span.style.zIndex = String(i + 1);
        row.appendChild(span);
      }
      this._canvas.appendChild(row);
    }
  }

  private _renderChoices(): void {
    if (!this._question) return;
    // Coin-set answers ("Which of these coins are silver?") draw as coins. Set
    // it before syncChoicePad so the new choices render in coin mode.
    const q = this._question;
    this._defaultPad.toggleAttribute('coin-choices', q.format === 'text' && q.content.coinChoices === true);
    syncChoicePad(this._question, this._defaultPad, this);
  }

  private _renderLiveRegion(
    cur: Currency | null,
    bills: Partial<Record<BillValue, number>> | undefined,
  ): void {
    if (!this._question) return;
    const content = coinContent(this._question);
    if (!content) return;
    const coins = content.coins as Partial<Record<USDCoinName | CADCoinName, number>>;
    let text: string;
    if (this._question.format === 'text') {
      const n = Object.values(coins).reduce((sum, c) => sum + (c ?? 0), 0);
      text = `${n} ${n === 1 ? 'coin' : 'coins'} shown`;
    } else {
      // Bills first, biggest first; the same bills that were drawn.
      text = formatCoinCountForScreenReader(coins, cur ?? content.currency, bills);
    }
    // R2.8: textContent only
    this._liveRegion.textContent = text;
  }

  private _renderAria(): void {
    // R2.8: prompt is already textContent-safe; use as attribute value only
    this._container.setAttribute('aria-label', `Question: ${this._prompt}`);
  }

  private _onPicked(choice: Choice): void {
    if (!this._question) return;
    handlePick(this, this._question, choice, this._renderedAt, this._defaultPad);
  }
}

if (!customElements.get('choca-coin-pile')) {
  customElements.define('choca-coin-pile', ChocaCoinPile);
}
