import { stackSum } from '../helpers/stack-sum';
import {
  buildLayout,
  placeName,
  type PadCell,
  type PadLayout,
  type PadRow,
} from '../stack-pad/layout';
import {
  bringDown,
  erase,
  move,
  next,
  press,
  select,
  startState,
  tapGiven,
  write,
  type PadState,
} from '../stack-pad/state';
import type { ChocaNumberWriter } from './ChocaNumberWriter';
import { STACK_PAD_CSS } from './stack-pad-css';

/** From this width the number keys sit beside the boxes. */
const WIDE = 560;
/** The keys the pad uses itself, so the page or game never hears them. */
const OWN_KEY = /^(\d| |Enter|Backspace|Delete|Arrow(Left|Right|Up|Down))$/;

const ARROW = ['M12 4v14', 'M6 12l6 6 6-6'];
const ERASE = ['M9 5h11v14H9l-6-7 6-7z', 'M12.5 9.5l5 5', 'M17.5 9.5l-5 5'];

const KEY_NAMES: Record<string, string> = {
  clear: 'Clear the square',
  erase: 'Erase',
  next: 'Go to the next box',
};

interface Drawn {
  cell: Exclude<PadCell, null | { kind: 'text' } | { kind: 'point' }>;
  el: HTMLElement;
  text: Text;
}

/**
 * Names a point or a placeholder 0. A screen reader can skip a bare point, and faint ink
 * says "placeholder" only to the eye.
 */
function named(el: HTMLElement, name: string, placeholder?: boolean): HTMLElement {
  el.setAttribute('role', 'img');
  el.setAttribute('aria-label', name);
  if (placeholder) el.classList.add('placeholder');
  return el;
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

function keyButton(key: string, text: string): HTMLElement {
  const el = make('button', key.length === 1 ? 'key' : 'key alt', text);
  el.setAttribute('part', 'sp-key');
  el.setAttribute('aria-label', KEY_NAMES[key] ?? `Type ${key}`);
  el.dataset.key = key;
  if (key === 'erase') el.prepend(icon(ERASE, '2'));
  return el;
}

/**
 * A pad for working out one sum in columns. It knows the two numbers, never the
 * answer. What a child fills in stays here: no events, nothing saved.
 */
export class ChocaStackPad extends HTMLElement {
  static observedAttributes = ['math-expression', 'handwriting'];

  /**
   * How the last pad on this page was filled in. A page makes a new question box for each question,
   * so the next pad starts the same way. In memory only.
   * @internal Tests reset it.
   */
  static mode: 'tap' | 'write' = 'tap';

  /** Loads the writing square, when Write is picked. A page or test can replace it. */
  static loadWriter: () => Promise<unknown> = () => import('./ChocaNumberWriter');

  private _shadow = this.attachShadow({ mode: 'open' });
  private _ruler = make('div', 'ruler');
  private _panel: HTMLElement | null = null;
  // Everything beside the boxes. It moves to each new sum, so a child who writes keeps writing.
  private _input = make('div', 'input');
  private _modes = make('div', 'modes');
  private _sorry = make('p', 'sorry');
  private _keys = make('div', 'keys');
  private _write = make('div', 'write');
  // A plain element until its code has loaded.
  private _writer = document.createElement('choca-number-writer') as HTMLElement &
    Partial<Pick<ChocaNumberWriter, 'clear' | 'say' | 'hasInk' | 'take'>>;
  /** Numbers written before the reader had loaded: the newest for each box. */
  private _late: Record<string, Promise<string | null>> = {};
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
    this._buildInput();
  }

  connectedCallback(): void {
    this._resize.observe(this._ruler);
  }

  disconnectedCallback(): void {
    this._resize.disconnect();
    this._late = {};
  }

  attributeChangedCallback(name: string, _old: string | null, text: string | null): void {
    if (name === 'handwriting') {
      if (text === null) {
        this._modes.remove();
        this._setMode('tap');
      } else if (!this._modes.parentNode) {
        this._input.prepend(this._modes);
        this._setMode(ChocaStackPad.mode);
      }
      return;
    }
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
    this._writer.clear?.();
    this._late = {};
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
    body.append(grid, this._input);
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
    if (cell.kind === 'point') {
      const name = cell.placeholder ? 'Placeholder point' : 'Point';
      return named(make('span', 'in given point', '.'), name, cell.placeholder);
    }
    let el: HTMLElement;
    if (cell.kind === 'given') {
      el = cell.borrow ? make('button', 'in given crossable') : make('span', 'in given');
      el.dataset.given = cell.id;
      if (cell.placeholder) named(el, 'Placeholder 0', true);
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

  private _buildInput(): void {
    for (const key of ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'erase', '0', 'next'])
      this._keys.append(keyButton(key, { erase: '', next: 'Next' }[key] ?? key));
    const over = make('button', 'over', 'Start over');
    over.addEventListener('click', () => this.clear());
    const foot = make('div', 'foot');
    foot.append(make('p', 'note', 'Scratch space. Nobody checks it.'), over);
    this._input.append(this._keys, foot);

    const group = make('div', 'switch');
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', 'How to fill the boxes');
    for (const name of ['Tap', 'Write']) {
      const el = make('button', 'mode', name);
      el.dataset.mode = name.toLowerCase();
      group.append(el);
    }
    this._sorry.setAttribute('role', 'status');
    this._modes.append(group, this._sorry);

    const actions = make('div', 'actions');
    for (const name of ['Clear', 'Erase', 'Next'])
      actions.append(keyButton(name.toLowerCase(), name));
    this._writer.addEventListener('number-written', (e) =>
      this._place((e as CustomEvent<{ value: string }>).detail.value),
    );
    this._writer.addEventListener('number-unavailable', () => this._noWriting());
    this._write.append(this._writer, actions);
    this._setMode('tap');
  }

  /** Tap has the number keys, Write the square. */
  private _setMode(mode: string, sorry = ''): void {
    const isWrite = mode === 'write';
    for (const el of this._modes.querySelectorAll('button'))
      el.setAttribute('aria-pressed', String(el.dataset.mode === mode));
    if (isWrite) this._keys.replaceWith(this._write);
    else this._write.replaceWith(this._keys);
    this._sorry.textContent = sorry;
    if (isWrite) ChocaStackPad.loadWriter().catch(() => this._noWriting());
  }

  private _noWriting(): void {
    if (!this._write.parentNode) return; // already back on Tap
    console.warn('[choca-stack-pad] Writing could not load, so this is back on Tap.');
    ChocaStackPad.mode = 'tap';
    this._setMode('tap', "Writing isn't working right now. Tap the numbers instead.");
  }

  /** Puts a written number in the highlighted box. False when it doesn't fit. */
  private _place(value: string): boolean {
    const state = write(this._layout, this._state, value);
    if (state) {
      this._set(state);
      // Read late, it must not take the focus from the page.
      if (this._shadow.activeElement) this._follow(true);
    } else {
      const { max } = this._layout.groups[this._state.active]!;
      this._writer.say?.(max === 1 ? 'One digit in this box' : 'Not sure. Try again');
    }
    return !!state;
  }

  /**
   * Puts a number still in the square in its own box. Call it before anything moves
   * the highlight. False when there was a number and it couldn't go in.
   */
  private _settle(): boolean {
    if (!this._writer.hasInk) return true;
    const value = this._writer.take!();
    if (value instanceof Promise) this._placeLater(value);
    else if (value !== null) return value !== '' && this._place(value);
    return true;
  }

  /** The reader is still loading: the number keeps its box, and the highlight moves on. */
  // shortcut: a stray dot moves it on too, revisit if the kid test shows a slow first load.
  private _placeLater(number: Promise<string | null>): void {
    const { active: box, fresh } = this._state; // fresh: whether it replaces what is there
    const old = this._state.values[box];
    this._late[box] = number;
    void number.then((value) => {
      // Not over anything newer, and not after Start over or a new sum.
      if (this._late[box] !== number || this._state.values[box] !== old) return;
      const filled = write(this._layout, { ...this._state, active: box, fresh }, value ?? '');
      if (filled) this._set({ ...this._state, values: filled.values });
    });
    this._set(next(this._layout, this._state));
  }

  /** The box after the highlighted one, with any number in the square put in its box first. */
  private _next(): void {
    const from = this._state.active;
    if (this._settle() && this._state.active === from) this._set(next(this._layout, this._state));
  }

  /** Erases the number in the square if there is one, else the box. */
  private _erase(): void {
    if (this._writer.hasInk) this._writer.clear?.();
    else this._set(erase(this._layout, this._state));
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
      // One Tab stop for all the boxes. Arrow keys move between them.
      const isStop = isActive && !(cell.kind === 'box' && cell.place);
      el.tabIndex = isStop ? 0 : -1;
      if (isStop) el.setAttribute('aria-current', 'true');
      else el.removeAttribute('aria-current');
      if (cell.kind === 'drop') {
        el.classList.toggle('dropped', !!value);
        el.setAttribute(
          'aria-label',
          value ? `Brought down ${value}` : `Bring down the ${cell.digit}`,
        );
        text.data = value;
      } else {
        const isSplit = split.has(cell.group);
        const shown = isSplit ? value.charAt(value.length - 1 - cell.place) : value;
        const name = isSplit ? `${label}, ${placeName(cell.place)} digit` : label;
        el.classList.toggle('hint', !value && !!hint);
        el.setAttribute('aria-label', `${name}, ${shown || 'empty'}`);
        text.data = shown || hint;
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
    const { key, group, given, mode } = (button?.dataset ?? {}) as DOMStringMap;
    if (group || given || mode === 'tap') this._settle();
    const l = this._layout;
    const s = this._state;
    if (mode) {
      ChocaStackPad.mode = mode === 'write' ? 'write' : 'tap';
      this._setMode(mode);
    }
    else if (key === 'clear') this._writer.clear?.();
    else if (key === 'erase') this._erase();
    else if (key === 'next') this._next();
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
    if (e.key === 'Backspace' || e.key === 'Delete') this._erase();
    else if (e.key.startsWith('Arrow')) {
      // From the box on screen, before a number in the square fills it.
      const { active, returnTo } = this._state;
      this._settle();
      const dir = e.key.slice(5).toLowerCase() as 'left' | 'right' | 'up' | 'down';
      this._set(move(l, { ...this._state, active, returnTo }, dir));
    } else if (!e.repeat) {
      // A held key is one digit.
      if (e.key === 'Enter') this._next();
      else {
        this._settle();
        this._set(press(l, this._state, e.key));
      }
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
