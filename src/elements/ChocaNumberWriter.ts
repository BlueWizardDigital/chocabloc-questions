import type { readNumber, Stroke } from '../number-reader';

/** Time after the pen lifts, so a 4 or a 13 can be finished. */
const PAUSE = 900;
/** How long a message stays over the square. */
const SHOWN = 1800;
/** Less sure than this and the child is asked again. */
const SURE = 0.7;

const POINTER = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'];
const MOUSE = ['mousedown', 'mousemove', 'mouseup'];
const TOUCH = ['touchstart', 'touchmove', 'touchend', 'touchcancel'];

const CSS = `
:host {
  display: block; width: 224px; color: var(--cq-stack-ink-soft, #4A5878);
  font: 600 15px/1.3 'Nunito', system-ui, sans-serif; -webkit-user-select: none; user-select: none;
}
:host([hidden]) { display: none; }
p { margin: 0 0 10px; text-align: center; }
.square {
  position: relative; box-sizing: border-box; height: 224px; overflow: hidden;
  border: 2px solid var(--cq-stack-key-border, #DCE3EE); border-radius: 18px;
  --line: var(--cq-stack-square-line, #EEE6D6);
  background: linear-gradient(transparent 77%, var(--line) 77%, var(--line) calc(77% + 2px), transparent calc(77% + 2px)) var(--cq-stack-square-bg, #FFFDF8);
}
canvas {
  display: block; width: 100%; height: 100%; color: var(--cq-stack-ink, #1C2B45);
  touch-action: none; cursor: crosshair;
}
.message {
  position: absolute; left: 50%; top: 10px; transform: translateX(-50%); padding: 6px 14px;
  font: 500 16px/1.3 'Fredoka', 'Nunito', system-ui, sans-serif; white-space: nowrap; pointer-events: none;
  color: #fff; background: var(--cq-stack-ink, #1C2B45); border-radius: 999px;
}
.message:empty { padding: 0; }
`;

/**
 * A square to write a number in, with a finger, a pen or the mouse. The ink and
 * the number stay in the page, and its events don't bubble.
 */
export class ChocaNumberWriter extends HTMLElement {
  /** Loads the number reader. A page or test can replace it. */
  static loadReader: () => Promise<{ readNumber: typeof readNumber }> = () =>
    import('../number-reader');

  private _canvas = document.createElement('canvas');
  private _ctx = this._canvas.getContext('2d')!;
  private _message = document.createElement('div');
  private _reader: Promise<void> | null = null;
  /** Set once the reader has loaded. */
  private _readNumber: typeof readNumber | null = null;
  /** Strokes as shares of the square, from 0 to 1. */
  private _ink: Stroke[] = [];
  private _pointer: number | null = null;
  /** Presses that began in the square: pointer ids, and 'mouse'. */
  private _held = new Set<number | string>();
  private _timer = 0;
  private _hush = 0;

  constructor() {
    super();
    const style = document.createElement('style');
    style.textContent = CSS;
    const hint = document.createElement('p');
    hint.textContent = 'Write in the square.';
    this._canvas.setAttribute('role', 'img');
    this._canvas.setAttribute('aria-label', 'Writing square');
    this._message.className = 'message';
    this._message.setAttribute('role', 'status');
    const square = document.createElement('div');
    square.className = 'square';
    square.append(this._canvas, this._message);
    this.attachShadow({ mode: 'open' }).append(style, hint, square);

    this._canvas.addEventListener('pointerdown', (e) => this._down(e));
    this._canvas.addEventListener('pointermove', (e) => this._draw(e));
    for (const end of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
      this._canvas.addEventListener(end, (e) => this._lift(e));
    for (const type of [...POINTER, ...MOUSE])
      this._canvas.addEventListener(type, (e) => this._keep(e));
    // A touch is always sent to where it began.
    for (const type of TOUCH)
      this._canvas.addEventListener(type, (e) => e.stopPropagation(), { passive: true });
  }

  connectedCallback(): void {
    this._reader ??= ChocaNumberWriter.loadReader().then(
      (reader) => {
        this._readNumber = reader.readNumber;
      },
      () => {
        this._reader = null; // so it tries again next time
        this.dispatchEvent(new CustomEvent('number-unavailable'));
      },
    );
  }

  disconnectedCallback(): void {
    this.clear();
    this._held.clear();
  }

  /** True until the number in the square has been read. */
  get hasInk(): boolean {
    return this._ink.length > 0;
  }

  /** Wipes the square. Nothing in it is read. */
  clear(): void {
    this._wait();
    if (this._pointer !== null && this._canvas.hasPointerCapture(this._pointer))
      this._canvas.releasePointerCapture(this._pointer);
    this._pointer = null;
    this._ink = [];
    this._ctx.clearRect(0, 0, this._canvas.width, this._canvas.height);
    this.say('');
  }

  /**
   * Takes the number out of the square and reads it without waiting for the pause.
   * Gives its digits, '' when not sure, or null when there was no number. While the
   * reader is loading it gives a promise instead. Fires no events.
   */
  take(): string | null | Promise<string | null> {
    const ink = this._ink;
    this.clear();
    if (!this._readNumber) return Promise.resolve(this._reader).then(() => this._read(ink));
    const value = this._read(ink);
    if (value !== null) this.say(value ? `Read it as ${value}` : 'Not sure. Try again');
    return value;
  }

  /** Shows a short message over the square. */
  say(text: string): void {
    window.clearTimeout(this._hush);
    this._message.textContent = text;
    if (text) this._hush = window.setTimeout(() => this.say(''), SHOWN);
  }

  /** Stops the reading that was coming. */
  private _wait(): void {
    window.clearTimeout(this._timer);
    this._timer = 0;
  }

  /**
   * A press that begins in the square stays in it, so a game that reacts to dragging
   * doesn't react to writing. One that began elsewhere goes on to the page.
   */
  private _keep(e: Event): void {
    const id = 'pointerId' in e ? (e as PointerEvent).pointerId : 'mouse';
    if (e.type.endsWith('down')) this._held.add(id);
    if (this._held.has(id)) e.stopPropagation();
    if (/up|cancel/.test(e.type)) this._held.delete(id);
    if (e.type === 'mousedown') e.preventDefault(); // writing doesn't move the focus
  }

  private _down(e: PointerEvent): void {
    // Only the first finger draws: a second one is often the palm.
    if (this._pointer !== null || e.button) return;
    this._pointer = e.pointerId;
    try {
      this._canvas.setPointerCapture(e.pointerId);
    } catch {
      /* a scripted event has no pointer to capture */
    }
    this._wait();
    this.say('');
    if (!this.hasInk) this._fit();
    this._ink.push([]);
    this._draw(e);
  }

  /** One canvas pixel for each screen pixel, at the page's zoom now. */
  private _fit(): void {
    const { width } = this._canvas.getBoundingClientRect();
    const px = Math.round(width * window.devicePixelRatio);
    this._canvas.width = this._canvas.height = px;
    this._ctx.strokeStyle = getComputedStyle(this._canvas).color;
    this._ctx.lineCap = this._ctx.lineJoin = 'round';
    this._ctx.lineWidth = px / 20;
  }

  private _draw(e: PointerEvent): void {
    if (e.pointerId !== this._pointer) return;
    const r = this._canvas.getBoundingClientRect();
    const to: Stroke[number] = [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
    const stroke = this._ink[this._ink.length - 1]!;
    const from = stroke[stroke.length - 1] ?? to;
    stroke.push(to);
    const px = this._canvas.width;
    this._ctx.beginPath();
    this._ctx.moveTo(from[0] * px, from[1] * px);
    this._ctx.lineTo(to[0] * px, to[1] * px);
    this._ctx.stroke();
  }

  private _lift(e: PointerEvent): void {
    if (e.pointerId !== this._pointer) return;
    this._pointer = null;
    this._timer = window.setTimeout(() => void this._finish(), PAUSE);
  }

  private async _finish(): Promise<void> {
    const timer = this._timer;
    await this._reader;
    // The child wrote more or wiped it while the reader was loading.
    if (!this._readNumber || timer !== this._timer) return;
    const value = this.take();
    if (value === null) return;
    this.dispatchEvent(
      value
        ? new CustomEvent('number-written', { detail: { value } })
        : new CustomEvent('number-unsure'),
    );
  }

  private _read(ink: Stroke[]): string | null {
    const reading = this._readNumber?.(ink, 1);
    if (!reading) return null;
    return reading.sure >= SURE ? reading.value : '';
  }
}

if (!customElements.get('choca-number-writer'))
  customElements.define('choca-number-writer', ChocaNumberWriter);
