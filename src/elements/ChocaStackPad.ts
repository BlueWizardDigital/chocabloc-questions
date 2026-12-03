import { stackSum } from '../helpers/stack-sum';
import { buildLayout, type PadCell, type PadLayout, type PadRow } from '../stack-pad/layout';
import {
  bringDown,
  erase,
  move,
  next,
  press,
  select,
  startState,
  tapGiven,
  type PadState,
} from '../stack-pad/state';
import { STACK_PAD_CSS } from './stack-pad-css';

/** From this width the number keys sit beside the boxes. */
const WIDE = 560;
/** The keys the pad uses itself, so the page or game never hears them. */
const OWN_KEY = /^(\d| |Enter|Backspace|Delete|Arrow(Left|Right|Up|Down))$/;

const ARROW = ['M12 4v14', 'M6 12l6 6 6-6'];
const ERASE = ['M9 5h11v14H9l-6-7 6-7z', 'M12.5 9.5l5 5', 'M17.5 9.5l-5 5'];

interface Drawn {
  cell: Exclude<PadCell, null | { kind: 'text' }>;
  el: HTMLElement;
  text: Text;
}

function make(tag: 'div' | 'span' | 'p' | 'button', cls: string, text = ''): HTMLElement {
  const el = document.createElement(tag);
  el.className = cls;
  el.textContent = text;
  if (tag === 'button') el.setAttribute('type', 'button');
  return el;
}

function icon(paths: string[], width: string): SVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  const look = {
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': width,
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    'aria-hidden': 'true',
  };
  Object.entries(look).forEach(([k, v]) => svg.setAttribute(k, v));
  for (const d of paths) svg.appendChild(document.createElementNS(ns, 'path')).setAttribute('d', d);
  return svg;
}

/**
 * A pad for working out one sum in columns. It knows the two numbers, never the
 * answer. What a child fills in stays here: no events, nothing saved.
 */
export class ChocaStackPad extends HTMLElement {
  static observedAttributes = ['math-expression'];

  private _shadow = this.attachShadow({ mode: 'open' });
  private _ruler = make('div', 'ruler');
  private _panel: HTMLElement | null = null;
  private _drawn: Drawn[] = [];
  private _sum = '';
  private _layout!: PadLayout;
  private _state!: PadState;
  private _narrow = false;
  private _held = new Set<string>();
  // Watches an empty line, not the pad: the pad's height changes with its layout,
  // and a size change inside the callback is reported as a page error.
  private _resize = new ResizeObserver(([entry]) => {
    const width = entry!.contentRect.width;
    if (!width) return; // hidden
    this._narrow = width < WIDE;
    this._panel?.classList.toggle('narrow', this._narrow);
  });

  constructor() {
    super();
    const style = document.createElement('style');
    style.textContent = STACK_PAD_CSS;
    this._shadow.append(style, this._ruler);
  }

  connectedCallback(): void {
    this._resize.observe(this._ruler);
  }

  disconnectedCallback(): void {
    this._resize.disconnect();
  }

  attributeChangedCallback(_name: string, _old: string | null, text: string | null): void {
    const sum = stackSum(text ?? '');
    const id = sum ? `${sum.a}${sum.op}${sum.b}` : '';
    if (id === this._sum) return; // the same sum again: keep the work
    this._sum = id;
    this._panel?.remove();
    this._panel = null;
    if (!sum) return;
    this._layout = buildLayout(sum);
    this._build();
    this.clear();
  }

  /** Empties every box and starts again. */
  clear(): void {
    if (this._panel) this._set(startState(this._layout));
  }

  private _build(): void {
    const panel = make('div', this._narrow ? 'panel narrow' : 'panel');
    panel.setAttribute('part', 'sp-panel');
    panel.setAttribute('role', 'group');
    panel.setAttribute('aria-label', 'Stack it');
    panel.style.setProperty('--cols', String(this._layout.columns + 1));
    panel.addEventListener('keydown', (e) => this._onKey(e));
    panel.addEventListener('keypress', (e) => this._afterKey(e));
    panel.addEventListener('keyup', (e) => this._afterKey(e));
    // A press never moves focus by itself: _follow decides where it goes.
    panel.addEventListener('mousedown', (e) => e.preventDefault());
    panel.addEventListener('click', (e) => this._onClick(e));

    this._drawn = [];
    const grid = make('div', 'grid');
    for (const row of this._layout.rows) {
      grid.appendChild(this._row(row));
      if (row.line) {
        const line = make('div', 'line');
        line.style.setProperty('--from', String(row.line[0] + 1));
        line.style.setProperty('--span', String(row.line[1] - row.line[0] + 1));
        grid.appendChild(line);
      }
    }
    const body = make('div', 'body');
    body.append(grid, this._keys());
    panel.appendChild(body);
    this._shadow.appendChild(panel);
    this._panel = panel;
  }

  private _row(row: PadRow): HTMLElement {
    const el = make('div', `row ${row.small ? 'row-small' : ''} ${row.tone ?? ''}`);
    const gutter = make('span', 'gutter', row.divisor ?? row.gutter);
    if (row.divisor) gutter.classList.add('divisor');
    if (row.chip) gutter.appendChild(make('span', 'chip', row.chip));
    el.appendChild(gutter);
    row.cells.forEach((cell, col) => {
      const inBar = row.bar && col >= row.bar[0] && col <= row.bar[1];
      const slot = make('span', inBar ? 'slot bar' : 'slot');
      if (cell) slot.appendChild(this._cell(cell, !!row.small));
      el.appendChild(slot);
    });
    return el;
  }

  private _cell(cell: Exclude<PadCell, null>, small: boolean): HTMLElement {
    if (cell.kind === 'text') return make('span', 'in label', cell.text);
    let el: HTMLElement;
    if (cell.kind === 'given') {
      el = cell.borrow ? make('button', 'in given crossable') : make('span', 'in given');
      el.dataset.given = cell.id;
    } else {
      el = make('button', `in ${cell.kind}${small ? ' small' : ''}`);
      el.setAttribute('part', 'sp-box');
      el.dataset.group = cell.group;
      if (cell.kind === 'drop') el.appendChild(icon(ARROW, '2.6'));
    }
    const text = document.createTextNode(cell.kind === 'given' ? cell.digit : '');
    el.appendChild(text);
    this._drawn.push({ cell, el, text });
    return el;
  }

  private _keys(): HTMLElement {
    const keys = make('div', 'keys');
    for (const key of ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'erase', '0', 'next']) {
      const isDigit = key.length === 1;
      const el = make('button', isDigit ? 'key' : 'key alt', isDigit ? key : '');
      el.setAttribute('part', 'sp-key');
      el.dataset.key = key;
      if (key === 'erase') el.appendChild(icon(ERASE, '2'));
      if (key === 'next') el.textContent = 'Next';
      const name = { erase: 'Erase', next: 'Go to the next box' }[key] ?? `Type ${key}`;
      el.setAttribute('aria-label', name);
      keys.appendChild(el);
    }
    const over = make('button', 'over', 'Start over');
    over.addEventListener('click', () => this.clear());
    const foot = make('div', 'foot');
    foot.append(make('p', 'note', 'Scratch space. Nobody checks it.'), over);
    const input = make('div', 'input');
    input.append(keys, foot);
    return input;
  }

  private _set(state: PadState): void {
    this._state = state;
    const { values, crossed, active } = state;
    const { groups } = this._layout;
    const split = new Set<string>(); // groups drawn as one box per digit
    const used = new Set<string>(); // given digits already brought down
    for (const { cell } of this._drawn) {
      if (cell.kind === 'box' && cell.place > 0) split.add(cell.group);
      if (cell.kind === 'drop' && values[cell.group]) used.add(cell.from);
    }
    for (const { cell, el, text } of this._drawn) {
      if (cell.kind === 'given') {
        const isCrossed = crossed.includes(cell.id);
        el.classList.toggle('crossed', isCrossed);
        el.classList.toggle('used', used.has(cell.id));
        if (cell.borrow) {
          const name = isCrossed
            ? `Un-cross the ${cell.digit}`
            : `Cross out the ${cell.digit} to borrow`;
          el.setAttribute('aria-label', name);
        }
        continue;
      }
      const value = values[cell.group] ?? '';
      const { label, hint = '' } = groups[cell.group]!;
      const isActive = cell.group === active;
      el.classList.toggle('active', isActive);
      if (isActive) el.setAttribute('aria-current', 'true');
      else el.removeAttribute('aria-current');
      // One Tab stop for all the boxes. Arrow keys move between them.
      el.tabIndex = isActive && !(cell.kind === 'box' && cell.place) ? 0 : -1;
      if (cell.kind === 'drop') {
        el.classList.toggle('dropped', !!value);
        el.setAttribute(
          'aria-label',
          value ? `Brought down ${value}` : `Bring down the ${cell.digit}`,
        );
        text.data = value;
      } else {
        el.classList.toggle('hint', !value && !!hint);
        el.setAttribute('aria-label', `${label}, ${value || 'empty'}`);
        text.data = split.has(cell.group)
          ? value.charAt(value.length - 1 - cell.place)
          : value || hint;
      }
    }
  }

  /**
   * Focus goes with the highlight, unless it is on a number key reached by Tab.
   * A tap shows no focus ring and never scrolls the page.
   */
  private _follow(tapped: boolean): void {
    const panel = this._panel!;
    panel.classList.toggle('tapped', tapped);
    if (this._shadow.activeElement?.closest('.input')) return;
    panel
      .querySelector<HTMLElement>('[data-group][tabindex="0"]')!
      .focus({ preventScroll: tapped });
  }

  private _onClick(e: MouseEvent): void {
    const button = (e.target as Element).closest('button');
    const l = this._layout;
    const s = this._state;
    const { key, group, given } = (button?.dataset ?? {}) as DOMStringMap;
    if (key === 'erase') this._set(erase(l, s));
    else if (key === 'next') this._set(next(l, s));
    else if (key) this._set(press(l, s, key));
    else if (given) this._set(tapGiven(l, s, given));
    else if (group) {
      const picked = select(l, s, group);
      const isArrow = button!.classList.contains('drop') && !s.values[group];
      this._set(isArrow ? bringDown(l, picked, group) : picked);
    }
    this._follow(e.detail > 0); // 0 when the keyboard pressed it
  }

  private _onKey(e: KeyboardEvent): void {
    if (e.ctrlKey || e.metaKey || e.altKey || !OWN_KEY.test(e.key)) return;
    e.stopPropagation();
    this._held.add(e.key);
    const inBox = (e.target as Element).matches('.box, .dropped');
    // Everywhere else, Enter and Space press the focused button as usual.
    if (e.key === ' ' || (e.key === 'Enter' && !inBox)) return;
    e.preventDefault();
    const l = this._layout;
    const s = this._state;
    if (e.key === 'Backspace' || e.key === 'Delete') this._set(erase(l, s));
    else if (e.key.startsWith('Arrow')) {
      this._set(move(l, s, e.key.slice(5).toLowerCase() as 'left' | 'right' | 'up' | 'down'));
    } else if (!e.repeat) {
      // A held key is one digit.
      this._set(e.key === 'Enter' ? next(l, s) : press(l, s, e.key));
    }
    this._follow(false);
  }

  /** Keeps the rest of a key press the pad used from the page too. */
  private _afterKey(e: KeyboardEvent): void {
    if (this._held.has(e.key)) e.stopPropagation();
    if (e.type !== 'keyup') return;
    this._held.delete(e.key);
    this._panel!.classList.remove('tapped');
  }
}

if (!customElements.get('choca-stack-pad')) customElements.define('choca-stack-pad', ChocaStackPad);
