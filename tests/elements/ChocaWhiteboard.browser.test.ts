import { expect } from '@esm-bundle/chai';
import type { ChocaWhiteboard } from '../../src/elements/ChocaWhiteboard';
import '../../src/elements/ChocaWhiteboard';

function mount(html: string): HTMLElement {
  const wrapper = document.createElement('div');
  wrapper.innerHTML = html;
  document.body.appendChild(wrapper);
  return wrapper.firstElementChild as HTMLElement;
}

function asWb(el: HTMLElement): ChocaWhiteboard {
  return el as unknown as ChocaWhiteboard;
}

async function frame(): Promise<void> { await new Promise((r) => requestAnimationFrame(r)); }
afterEach(() => { document.body.innerHTML = ''; });

describe('<choca-whiteboard>', () => {
  it('registers', () => {
    expect(customElements.get('choca-whiteboard')).to.not.be.undefined;
  });

  it('renders canvas', async () => {
    const el = mount(`<choca-whiteboard></choca-whiteboard>`);
    await frame();
    expect(el.shadowRoot!.querySelector('[part="wb-canvas"]')!.tagName.toLowerCase()).to.equal('canvas');
  });

  it('renders tool buttons', async () => {
    const el = mount(`<choca-whiteboard></choca-whiteboard>`);
    await frame();
    expect(el.shadowRoot!.querySelectorAll('[part~="wb-tool-btn"]').length).to.be.at.least(4);
  });

  it('renders color + width buttons', async () => {
    const el = mount(`<choca-whiteboard></choca-whiteboard>`);
    await frame();
    expect(el.shadowRoot!.querySelectorAll('[part~="wb-color-btn"]').length).to.be.at.least(4);
    expect(el.shadowRoot!.querySelectorAll('[part~="wb-width-btn"]').length).to.be.at.least(2);
  });

  it('pen is default tool', async () => {
    const el = mount(`<choca-whiteboard></choca-whiteboard>`);
    await frame();
    expect(asWb(el).activeTool).to.equal('pen');
  });

  it('eraser click switches tool', async () => {
    const el = mount(`<choca-whiteboard></choca-whiteboard>`);
    await frame();
    const btns = el.shadowRoot!.querySelectorAll('[part~="wb-tool-btn"]');
    const eraser = Array.from(btns).find((b) => (b as HTMLElement).dataset.tool === 'eraser') as HTMLButtonElement;
    eraser.click();
    expect(asWb(el).activeTool).to.equal('eraser');
  });

  it('pointer events create strokes', async () => {
    const el = mount(`<choca-whiteboard></choca-whiteboard>`);
    await frame();
    const c = el.shadowRoot!.querySelector('[part="wb-canvas"]') as HTMLCanvasElement;
    c.dispatchEvent(new PointerEvent('pointerdown', { clientX: 10, clientY: 10, bubbles: true }));
    c.dispatchEvent(new PointerEvent('pointermove', { clientX: 50, clientY: 50, bubbles: true }));
    c.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
    expect(asWb(el).strokeCount).to.equal(1);
  });

  it('undo removes last stroke', async () => {
    const el = mount(`<choca-whiteboard></choca-whiteboard>`);
    await frame();
    const c = el.shadowRoot!.querySelector('[part="wb-canvas"]') as HTMLCanvasElement;
    c.dispatchEvent(new PointerEvent('pointerdown', { clientX: 10, clientY: 10, bubbles: true }));
    c.dispatchEvent(new PointerEvent('pointermove', { clientX: 50, clientY: 50, bubbles: true }));
    c.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
    c.dispatchEvent(new PointerEvent('pointerdown', { clientX: 60, clientY: 10, bubbles: true }));
    c.dispatchEvent(new PointerEvent('pointermove', { clientX: 100, clientY: 50, bubbles: true }));
    c.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
    expect(asWb(el).strokeCount).to.equal(2);
    const undo = Array.from(el.shadowRoot!.querySelectorAll('[part~="wb-tool-btn"]'))
      .find((b) => (b as HTMLElement).dataset.tool === 'undo') as HTMLButtonElement;
    undo.click();
    expect(asWb(el).strokeCount).to.equal(1);
  });

  it('clear() resets everything', async () => {
    const el = mount(`<choca-whiteboard></choca-whiteboard>`);
    await frame();
    const c = el.shadowRoot!.querySelector('[part="wb-canvas"]') as HTMLCanvasElement;
    c.dispatchEvent(new PointerEvent('pointerdown', { clientX: 10, clientY: 10, bubbles: true }));
    c.dispatchEvent(new PointerEvent('pointermove', { clientX: 50, clientY: 50, bubbles: true }));
    c.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
    asWb(el).clear();
    expect(asWb(el).strokeCount).to.equal(0);
  });
});

describe('math template', () => {
  it('math-expression attribute sets template', async () => {
    const el = mount(`<choca-whiteboard math-expression="343 + 46"></choca-whiteboard>`);
    await frame();
    expect(asWb(el).hasMathTemplate).to.equal(true);
  });

  it('setMathExpression dispatches success event for addition', async () => {
    const el = mount(`<choca-whiteboard></choca-whiteboard>`);
    await frame();
    let detail: Record<string, unknown> | null = null;
    el.addEventListener('choca-whiteboard-math-set', ((e: CustomEvent) => { detail = e.detail; }) as EventListener);
    asWb(el).setMathExpression('343 + 46');
    expect(detail).to.not.be.null;
    expect((detail as Record<string, unknown>).expression).to.equal('343 + 46');
    expect(((detail as Record<string, unknown>).layout as Record<string, unknown>).kind).to.equal('stacked');
  });

  it('setMathExpression dispatches success event for subtraction', async () => {
    const el = mount(`<choca-whiteboard></choca-whiteboard>`);
    await frame();
    let detail: Record<string, unknown> | null = null;
    el.addEventListener('choca-whiteboard-math-set', ((e: CustomEvent) => { detail = e.detail; }) as EventListener);
    asWb(el).setMathExpression('100 - 37');
    expect(detail).to.not.be.null;
    expect(((detail as Record<string, unknown>).layout as Record<string, unknown>).operator).to.equal('-');
  });

  it('unsupported layout (multiplication) dispatches error', async () => {
    const el = mount(`<choca-whiteboard></choca-whiteboard>`);
    await frame();
    let detail: Record<string, unknown> | null = null;
    el.addEventListener('choca-whiteboard-math-error', ((e: CustomEvent) => { detail = e.detail; }) as EventListener);
    asWb(el).setMathExpression('12 x 4');
    expect(detail).to.not.be.null;
    expect((detail as Record<string, unknown>).reason).to.equal('unsupported-layout');
    expect(asWb(el).hasMathTemplate).to.equal(false);
  });

  it('invalid expression dispatches error without throwing', async () => {
    const el = mount(`<choca-whiteboard></choca-whiteboard>`);
    await frame();
    let detail: Record<string, unknown> | null = null;
    el.addEventListener('choca-whiteboard-math-error', ((e: CustomEvent) => { detail = e.detail; }) as EventListener);
    asWb(el).setMathExpression('garbage');
    expect(detail).to.not.be.null;
    expect((detail as Record<string, unknown>).reason).to.equal('parse-failed');
  });

  it('empty expression dispatches error', async () => {
    const el = mount(`<choca-whiteboard></choca-whiteboard>`);
    await frame();
    let detail: Record<string, unknown> | null = null;
    el.addEventListener('choca-whiteboard-math-error', ((e: CustomEvent) => { detail = e.detail; }) as EventListener);
    asWb(el).setMathExpression('');
    expect(detail).to.not.be.null;
    expect((detail as Record<string, unknown>).reason).to.equal('empty-expression');
  });

  it("drops the last sum's columns when the next can't be laid out, and still reports why", async () => {
    for (const [next, reason] of [
      ['24 × 13', 'unsupported-layout'],
      ['garbage', 'parse-failed'],
      ['', 'empty-expression'],
    ]) {
      const el = mount(`<choca-whiteboard></choca-whiteboard>`);
      await frame();
      const reasons: string[] = [];
      let templateAtEvent: boolean | null = null;
      el.addEventListener('choca-whiteboard-math-error', ((e: CustomEvent) => {
        reasons.push(e.detail.reason);
        templateAtEvent = asWb(el).hasMathTemplate;
      }) as EventListener);
      asWb(el).setMathExpression('345 + 278');
      expect(asWb(el).hasMathTemplate, next).to.equal(true);
      asWb(el).setMathExpression(next);
      expect(reasons, next).to.deep.equal([reason]);
      expect(asWb(el).hasMathTemplate, next).to.equal(false);
      expect(templateAtEvent, `${next}: gone before the event`).to.equal(false);
      const math = el.shadowRoot!.querySelector<HTMLElement>('[data-tool="math"]')!;
      expect([math.style.display, math.getAttribute('aria-pressed')], next).to.deep.equal(['none', 'false']);
    }
  });

  it('an unexpected error drops the last sum too', async () => {
    const el = mount(`<choca-whiteboard></choca-whiteboard>`);
    await frame();
    const reasons: string[] = [];
    el.addEventListener('choca-whiteboard-math-error', ((e: CustomEvent) => { reasons.push(e.detail.reason); }) as EventListener);
    asWb(el).setMathExpression('345 + 278');
    // A throw inside setMathExpression, after the new sum has been read.
    el.hasAttribute = () => { throw new Error('boom'); };
    asWb(el).setMathExpression('12 + 34');
    expect(reasons).to.deep.equal(['unexpected-error']);
    expect(asWb(el).hasMathTemplate).to.equal(false);
  });

  it('clearMathTemplate removes template', async () => {
    const el = mount(`<choca-whiteboard></choca-whiteboard>`);
    await frame();
    asWb(el).setMathExpression('343 + 46');
    expect(asWb(el).hasMathTemplate).to.equal(true);
    asWb(el).clearMathTemplate();
    expect(asWb(el).hasMathTemplate).to.equal(false);
  });

  it('clear() removes strokes but preserves template', async () => {
    const el = mount(`<choca-whiteboard></choca-whiteboard>`);
    await frame();
    asWb(el).setMathExpression('343 + 46');
    const c = el.shadowRoot!.querySelector('[part="wb-canvas"]') as HTMLCanvasElement;
    c.dispatchEvent(new PointerEvent('pointerdown', { clientX: 10, clientY: 10, bubbles: true }));
    c.dispatchEvent(new PointerEvent('pointermove', { clientX: 50, clientY: 50, bubbles: true }));
    c.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
    expect(asWb(el).strokeCount).to.equal(1);
    asWb(el).clear();
    expect(asWb(el).strokeCount).to.equal(0);
    expect(asWb(el).hasMathTemplate).to.equal(true);
  });

  it('undo does not remove template', async () => {
    const el = mount(`<choca-whiteboard></choca-whiteboard>`);
    await frame();
    asWb(el).setMathExpression('343 + 46');
    const c = el.shadowRoot!.querySelector('[part="wb-canvas"]') as HTMLCanvasElement;
    c.dispatchEvent(new PointerEvent('pointerdown', { clientX: 10, clientY: 10, bubbles: true }));
    c.dispatchEvent(new PointerEvent('pointermove', { clientX: 50, clientY: 50, bubbles: true }));
    c.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
    const undo = Array.from(el.shadowRoot!.querySelectorAll('[part~="wb-tool-btn"]'))
      .find((b) => (b as HTMLElement).dataset.tool === 'undo') as HTMLButtonElement;
    undo.click();
    expect(asWb(el).strokeCount).to.equal(0);
    expect(asWb(el).hasMathTemplate).to.equal(true);
  });

  it('removing math-expression attribute clears template', async () => {
    const el = mount(`<choca-whiteboard math-expression="5 + 3"></choca-whiteboard>`);
    await frame();
    expect(asWb(el).hasMathTemplate).to.equal(true);
    el.removeAttribute('math-expression');
    expect(asWb(el).hasMathTemplate).to.equal(false);
  });
});

// --- stacked-math rendering -------------------------------------------------
// Canvas output is asserted by spying on the 2D context's drawing calls, not by
// reading pixels. The whiteboard grabs its context in the constructor, so the
// spy has to be installed on the prototype before the element is mounted.

type CtxCall = { fn: 'fillText' | 'moveTo' | 'lineTo'; args: unknown[]; align: string };

type CanvasProto = { getContext: (...a: unknown[]) => unknown };

function spyCanvas(): { calls: CtxCall[]; restore: () => void } {
  const calls: CtxCall[] = [];
  const proto = HTMLCanvasElement.prototype as unknown as CanvasProto;
  const orig = proto.getContext;
  proto.getContext = function (this: HTMLCanvasElement, ...args: unknown[]): unknown {
    const ctx = orig.apply(this, args) as CanvasRenderingContext2D | null;
    if (args[0] !== '2d' || !ctx) return ctx;
    return new Proxy(ctx, {
      get(target, prop) {
        const value = Reflect.get(target, prop, target) as unknown;
        if (typeof value !== 'function') return value;
        const fn = value as (...a: unknown[]) => unknown;
        return (...a: unknown[]): unknown => {
          if (prop === 'fillText' || prop === 'moveTo' || prop === 'lineTo') {
            calls.push({ fn: prop as CtxCall['fn'], args: a, align: target.textAlign });
          }
          return fn.apply(target, a);
        };
      },
      set(target, prop, value) {
        Reflect.set(target, prop, value, target);
        return true;
      },
    });
  };
  return { calls, restore: () => { proto.getContext = orig; } };
}

/** Mount a whiteboard with the canvas spy installed, set `expr`, return the draw calls. */
function renderMath(expr: string): { calls: CtxCall[]; canvas: HTMLCanvasElement } {
  const spy = spyCanvas();
  try {
    const el = mount(`<choca-whiteboard></choca-whiteboard>`);
    const canvas = el.shadowRoot!.querySelector('[part="wb-canvas"]') as HTMLCanvasElement;
    spy.calls.length = 0;
    asWb(el).setMathExpression(expr);
    return { calls: spy.calls, canvas };
  } finally {
    spy.restore();
  }
}

function texts(calls: CtxCall[]): CtxCall[] {
  return calls.filter((c) => c.fn === 'fillText');
}

// fillText is (text, x, y); moveTo / lineTo are (x, y).
function textOf(c: CtxCall): string { return c.args[0] as string; }
function xOf(c: CtxCall): number { return c.args[1] as number; }
function yOf(c: CtxCall): number { return c.args[2] as number; }
function ptX(c: CtxCall): number { return c.args[0] as number; }
function ptY(c: CtxCall): number { return c.args[1] as number; }

/**
 * x of the left edge of an operand's decimal point, measured from the glyphs
 * themselves rather than re-deriving the renderer's own arithmetic. The operand
 * is drawn right-aligned, so its left edge is `x - width(text)`; the point's
 * left edge is `x - width(text from the point onwards)`.
 */
function decimalPointX(ctx: CanvasRenderingContext2D, call: CtxCall): number {
  const text = textOf(call);
  const dot = text.indexOf('.');
  if (dot === -1) throw new Error(`no decimal point in "${text}"`);
  return xOf(call) - ctx.measureText(text.slice(dot)).width;
}

function metricsCtx(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = canvas.getContext('2d')!;
  ctx.font = '24px monospace';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';
  return ctx;
}

describe('stacked math rendering', () => {
  it('draws the canonical 2-operand sequence (back-compat golden)', async () => {
    const { calls, canvas } = renderMath('343 + 46');
    await frame();

    // Golden coordinates were captured from the pre-change renderer on a
    // 400px-wide canvas, and every x depends on the digit width `w`. They are
    // written in units of `w` because the monospace font differs by machine
    // (14.40234375 on macOS, 14.44921875 on Linux CI). The range only rejects a
    // broken metric: with w = 0 every x collapses to the centre and the golden
    // would pass for any layout.
    const w = metricsCtx(canvas).measureText('0').width;
    expect(w).to.be.within(8, 24);
    expect(canvas.width).to.equal(400);
    const mid = canvas.width / 2;

    const golden: CtxCall[] = [
      { fn: 'fillText', args: ['343', mid + 2.5 * w, 40], align: 'right' },
      { fn: 'fillText', args: ['46', mid + 2.5 * w, 72], align: 'right' },
      { fn: 'fillText', args: ['+', mid - 2.5 * w, 72], align: 'left' },
      { fn: 'moveTo', args: [mid - 3.5 * w, 104], align: 'left' },
      { fn: 'lineTo', args: [mid + 3 * w, 104], align: 'left' },
    ];

    // Everything but x must match exactly; x is compared with a tolerance
    // because the renderer adds its terms in a different order.
    const xIndex = (c: CtxCall): number => (c.fn === 'fillText' ? 1 : 0);
    const withoutX = (c: CtxCall): CtxCall => ({ ...c, args: c.args.filter((_, j) => j !== xIndex(c)) });
    expect(calls.map(withoutX)).to.deep.equal(golden.map(withoutX));
    calls.forEach((c, i) => {
      const want = golden[i]!;
      expect(c.args[xIndex(c)] as number, `x of call ${i} (${c.fn})`).to.be.closeTo(
        want.args[xIndex(want)] as number,
        1e-6
      );
    });
  });

  it('puts the operator beside the LAST operand in a 3-operand stack', async () => {
    const { calls } = renderMath('4 + 5 + 5');
    await frame();

    const drawn = texts(calls);
    expect(drawn.map(textOf)).to.deep.equal(['4', '5', '5', '+']);

    const rows = drawn.filter((c) => c.align === 'right').map(yOf);
    const op = drawn.find((c) => c.align === 'left')!;
    expect(rows).to.deep.equal([40, 72, 104]);
    expect(yOf(op)).to.equal(rows[rows.length - 1]);
    expect(yOf(op)).to.not.equal(rows[1]); // the defect: it used to sit on the middle row
  });

  it('keeps the operator beside operand 1 in a 2-operand stack', async () => {
    const { calls } = renderMath('343 + 46');
    await frame();
    const drawn = texts(calls);
    const rows = drawn.filter((c) => c.align === 'right').map(yOf);
    const op = drawn.find((c) => c.align === 'left')!;
    expect(yOf(op)).to.equal(rows[1]);
  });

  it('draws decimal operands at all', async () => {
    const { calls } = renderMath('4.39 + 26.86');
    await frame();
    expect(texts(calls).map(textOf)).to.deep.equal(['4.39', '26.86', '+']);
  });

  it('aligns decimal points across operands of different scale', async () => {
    const { calls, canvas } = renderMath('4.5 + 26.86');
    await frame();
    const ctx = metricsCtx(canvas);

    const drawn = texts(calls).filter((c) => c.align === 'right');
    expect(drawn.map(textOf)).to.deep.equal(['4.5', '26.86']);

    const [short, long] = drawn as [CtxCall, CtxCall];
    expect(decimalPointX(ctx, short)).to.be.closeTo(decimalPointX(ctx, long), 1e-6);

    // Ragged right edge, not right-alignment: the short operand stops earlier.
    expect(xOf(short)).to.be.lessThan(xOf(long));
  });

  it('does not zero-pad the shorter decimal', async () => {
    const { calls } = renderMath('4.5 + 26.86');
    await frame();
    expect(texts(calls).map(textOf)).to.deep.equal(['4.5', '26.86', '+']);
  });

  it('aligns an integer operand on the ones column, not the point column', async () => {
    const { calls, canvas } = renderMath('4 + 26.86');
    await frame();
    const ctx = metricsCtx(canvas);
    const drawn = texts(calls).filter((c) => c.align === 'right');
    expect(drawn.map(textOf)).to.deep.equal(['4', '26.86']);

    // The integer's right edge must land on the decimal point's left edge, so
    // its units digit sits under the long operand's units digit.
    expect(xOf(drawn[0]!)).to.be.closeTo(decimalPointX(ctx, drawn[1]!), 1e-6);
  });

  it('rule line spans the full width of the widest rendered row', async () => {
    const { calls, canvas } = renderMath('4.5 + 26.86');
    await frame();
    const ctx = metricsCtx(canvas);

    const move = calls.find((c) => c.fn === 'moveTo')!;
    const line = calls.find((c) => c.fn === 'lineTo')!;
    const drawn = texts(calls);

    const rightMost = Math.max(...drawn.filter((c) => c.align === 'right').map(xOf));
    const leftMost = Math.min(
      ...drawn.map((c) => (c.align === 'right' ? xOf(c) - ctx.measureText(textOf(c)).width : xOf(c)))
    );

    expect(ptY(move)).to.equal(ptY(line));
    expect(ptX(line)).to.be.at.least(rightMost);
    expect(ptX(move)).to.be.at.most(leftMost);
  });

  it('rule line still spans the widest row for integers', async () => {
    const { calls, canvas } = renderMath('343 + 46');
    await frame();
    const ctx = metricsCtx(canvas);
    const move = calls.find((c) => c.fn === 'moveTo')!;
    const line = calls.find((c) => c.fn === 'lineTo')!;
    const drawn = texts(calls);
    const rightMost = Math.max(...drawn.filter((c) => c.align === 'right').map(xOf));
    const leftMost = Math.min(
      ...drawn.map((c) => (c.align === 'right' ? xOf(c) - ctx.measureText(textOf(c)).width : xOf(c)))
    );
    expect(ptX(line)).to.be.at.least(rightMost);
    expect(ptX(move)).to.be.at.most(leftMost);
  });

  it('point-aligns AND puts the operator last in a 3-operand decimal stack', async () => {
    const { calls, canvas } = renderMath('1.5 + 2.25 + 3');
    await frame();
    const ctx = metricsCtx(canvas);

    const drawn = texts(calls);
    expect(drawn.map(textOf)).to.deep.equal(['1.5', '2.25', '3', '+']);

    const rows = drawn.filter((c) => c.align === 'right');
    const op = drawn.find((c) => c.align === 'left')!;

    // Operator beside the last operand, not the middle one.
    expect(yOf(op)).to.equal(yOf(rows[2]!));

    // Both decimal operands share a decimal-point x ...
    expect(decimalPointX(ctx, rows[0]!)).to.be.closeTo(decimalPointX(ctx, rows[1]!), 1e-6);
    // ... and the bare integer's right edge lands on that same column.
    expect(xOf(rows[2]!)).to.be.closeTo(decimalPointX(ctx, rows[1]!), 1e-6);

    // Rule still spans the widest row.
    const line = calls.find((c) => c.fn === 'lineTo')!;
    expect(ptX(line)).to.be.at.least(Math.max(...rows.map(xOf)));
  });

  it('rejects a malformed decimal without setting a template', async () => {
    const el = mount(`<choca-whiteboard></choca-whiteboard>`);
    await frame();
    let detail: Record<string, unknown> | null = null;
    el.addEventListener('choca-whiteboard-math-error', ((e: CustomEvent) => { detail = e.detail; }) as EventListener);
    asWb(el).setMathExpression('4. + 1');
    expect(detail).to.not.be.null;
    expect((detail as Record<string, unknown>).reason).to.equal('parse-failed');
    expect(asWb(el).hasMathTemplate).to.equal(false);
  });
});

describe('Stack it tab', () => {
  const Ctor = customElements.get('choca-whiteboard') as unknown as { loadStackPad: () => Promise<unknown> };
  const realLoad = Ctor.loadStackPad;
  afterEach(() => { Ctor.loadStackPad = realLoad; });

  const settle = async () => { for (let i = 0; i < 6; i++) await frame(); await new Promise((r) => setTimeout(r, 30)); };
  const tabs = (el: HTMLElement) => Array.from(el.shadowRoot!.querySelectorAll<HTMLElement>('[part="wb-tab"]'));
  const canvas = (el: HTMLElement) => el.shadowRoot!.querySelector<HTMLElement>('[part="wb-canvas"]')!;
  const pad = (el: HTMLElement) => el.shadowRoot!.querySelector<HTMLElement>('choca-stack-pad');
  const shown = (e: Element | null) => !!e && getComputedStyle(e).display !== 'none';
  const errors = (el: HTMLElement) => {
    const seen: string[] = [];
    el.addEventListener('choca-whiteboard-math-error', ((e: CustomEvent) => seen.push(e.detail.reason)) as EventListener);
    return seen;
  };
  const tab = (el: HTMLElement, name: string) => tabs(el).find((t) => t.dataset.tab === name)!;

  it('without stack-pad, nothing changes', async () => {
    const el = mount(`<choca-whiteboard></choca-whiteboard>`);
    await frame();
    const seen = errors(el);
    asWb(el).setMathExpression('5 + 7');
    asWb(el).setMathExpression('47 + 36');
    asWb(el).setMathExpression('847 ÷ 6');
    await settle();
    expect(tabs(el)).to.have.length(0);
    expect(pad(el)).to.equal(null);
    expect(shown(canvas(el))).to.equal(true);
    expect(seen).to.deep.equal(['unsupported-layout']);
  });

  it('with stack-pad and a sum it can do, opens on Stack it', async () => {
    for (const html of [
      `<choca-whiteboard stack-pad math-expression="47 × 36"></choca-whiteboard>`,
      `<choca-whiteboard math-expression="47 × 36" stack-pad></choca-whiteboard>`,
    ]) {
      const el = mount(html);
      const seen = errors(el);
      await settle();
      expect(tabs(el).map((t) => t.dataset.tab)).to.deep.equal(['stack', 'draw']);
      expect(tabs(el).map((t) => t.textContent)).to.deep.equal(['Stack it', 'Draw']);
      expect(shown(pad(el))).to.equal(true);
      expect(shown(canvas(el))).to.equal(false);
      expect(tab(el, 'stack').getAttribute('aria-pressed')).to.equal('true');
      expect(seen).to.deep.equal([]);
    }
  });

  it('works when stack-pad is set after the sum, with the setter too', async () => {
    const el = mount(`<choca-whiteboard></choca-whiteboard>`);
    await frame();
    el.setAttribute('stack-pad', '');
    asWb(el).setMathExpression('847 ÷ 6');
    await settle();
    expect(shown(pad(el))).to.equal(true);
    el.removeAttribute('stack-pad');
    await settle();
    expect(tabs(el)).to.have.length(0);
    expect(shown(canvas(el))).to.equal(true);
  });

  it('setAttribute in either order opens the pad', async () => {
    for (const order of [['stack-pad', 'math-expression'], ['math-expression', 'stack-pad']]) {
      const el = mount(`<choca-whiteboard></choca-whiteboard>`);
      for (const name of order) el.setAttribute(name, name === 'stack-pad' ? '' : '847 ÷ 6');
      await settle();
      expect(shown(pad(el))).to.equal(true);
      expect(tab(el, 'stack').getAttribute('aria-pressed')).to.equal('true');
    }
  });

  it('with stack-pad and 5 + 7, no tabs', async () => {
    const el = mount(`<choca-whiteboard stack-pad math-expression="5 + 7"></choca-whiteboard>`);
    await settle();
    expect(tabs(el)).to.have.length(0);
    expect(shown(canvas(el))).to.equal(true);
    expect(asWb(el).hasMathTemplate).to.equal(true);
  });

  it('a decimal + sum opens on Stack it, and keeps the Math template on the Draw tab', async () => {
    const el = mount(`<choca-whiteboard stack-pad math-expression="0.76 + 31.8"></choca-whiteboard>`);
    const seen = errors(el);
    await settle();
    expect(shown(pad(el))).to.equal(true);
    expect(pad(el)!.shadowRoot!.querySelectorAll('.point').length).to.equal(3);
    expect(asWb(el).hasMathTemplate).to.equal(true);
    expect(seen).to.deep.equal([]);
  });

  describe("a sum the Draw tab can't lay out, between two it can", () => {
    let spy: ReturnType<typeof spyCanvas>;
    beforeEach(() => { spy = spyCanvas(); });
    afterEach(() => spy.restore());
    const math = (el: HTMLElement) => el.shadowRoot!.querySelector<HTMLElement>('[data-tool="math"]')!;
    /** The texts the Draw tab's canvas shows now: Undo with no strokes only redraws it. */
    const onCanvas = (el: HTMLElement) => {
      spy.calls.length = 0;
      el.shadowRoot!.querySelector<HTMLElement>('[data-tool="undo"]')!.click();
      return texts(spy.calls).map(textOf);
    };

    for (const withPad of [true, false]) {
      it(withPad ? 'with stack-pad: +, ×, +' : 'without stack-pad: +, ×, +', async () => {
        const el = mount(`<choca-whiteboard${withPad ? ' stack-pad' : ''}></choca-whiteboard>`);
        const seen = errors(el);
        await frame();
        asWb(el).setMathExpression('0.76 + 31.8');
        await settle();
        expect(asWb(el).hasMathTemplate).to.equal(true);
        expect(onCanvas(el)).to.deep.equal(['0.76', '31.8', '+']);
        expect(shown(pad(el)), 'the pad takes a decimal sum').to.equal(withPad);

        asWb(el).setMathExpression('24 × 13');
        await settle();
        expect(asWb(el).hasMathTemplate, 'after ×').to.equal(false);
        expect(onCanvas(el), 'the + columns are gone').to.deep.equal([]);
        expect(math(el).style.display === 'none', 'Math button hidden').to.equal(true);
        expect(seen).to.deep.equal(withPad ? [] : ['unsupported-layout']);

        asWb(el).setMathExpression('1.5 + 2.5');
        await settle();
        expect(asWb(el).hasMathTemplate, 'after the last +').to.equal(true);
        if (withPad) tab(el, 'draw').click();
        expect(shown(canvas(el))).to.equal(true);
        expect([shown(math(el)), math(el).getAttribute('aria-pressed')]).to.deep.equal([true, 'true']);
        expect(onCanvas(el), 'the Draw tab shows the new sum').to.deep.equal(['1.5', '2.5', '+']);
      });
    }

    it('stack-pad added after a × sum that followed a + sum', async () => {
      const el = mount(`<choca-whiteboard math-expression="345 + 278"></choca-whiteboard>`);
      const seen = errors(el);
      await frame();
      expect(asWb(el).hasMathTemplate).to.equal(true);
      el.setAttribute('math-expression', '24 × 13');
      el.setAttribute('stack-pad', '');
      await settle();
      expect(shown(pad(el))).to.equal(true);
      expect(tab(el, 'stack').getAttribute('aria-pressed')).to.equal('true');
      expect(asWb(el).hasMathTemplate).to.equal(false);
      tab(el, 'draw').click();
      expect(onCanvas(el), 'no + columns on Draw').to.deep.equal([]);
      expect(seen, 'reported once, before the pad').to.deep.equal(['unsupported-layout']);
    });
  });

  it('a + sum keeps the Math template on the Draw tab', async () => {
    const el = mount(`<choca-whiteboard stack-pad math-expression="47 + 36"></choca-whiteboard>`);
    await settle();
    expect(shown(pad(el))).to.equal(true);
    expect(asWb(el).hasMathTemplate).to.equal(true);
    tab(el, 'draw').click();
    const math = el.shadowRoot!.querySelector<HTMLElement>('[data-tool="math"]')!;
    expect(shown(math)).to.equal(true);
  });

  it('passes the sum and handwriting on to the pad', async () => {
    const el = mount(`<choca-whiteboard stack-pad handwriting math-expression="47 × 36"></choca-whiteboard>`);
    await settle();
    expect(pad(el)!.getAttribute('math-expression')).to.equal('47 × 36');
    expect(pad(el)!.hasAttribute('handwriting')).to.equal(true);
    el.removeAttribute('handwriting');
    expect(pad(el)!.hasAttribute('handwriting')).to.equal(false);
  });

  it('puts the Tap/Write switch on the same line as the tabs', async () => {
    const el = mount(`<choca-whiteboard stack-pad handwriting math-expression="47 × 36" style="width: 620px"></choca-whiteboard>`);
    await settle();
    const write = pad(el)!.shadowRoot!.querySelector('[data-mode="write"]')!.getBoundingClientRect();
    const draw = tab(el, 'draw').getBoundingClientRect();
    expect([write.top, write.height]).to.deep.equal([draw.top, draw.height]);
    expect(write.left).to.be.greaterThan(draw.right);
  });

  it('switching tabs keeps both kinds of work', async () => {
    const el = mount(`<choca-whiteboard stack-pad math-expression="47 × 36"></choca-whiteboard>`);
    await settle();
    tab(el, 'draw').click();
    expect(shown(canvas(el))).to.equal(true);
    expect(shown(pad(el))).to.equal(false);
    const c = canvas(el);
    c.dispatchEvent(new PointerEvent('pointerdown', { clientX: 10, clientY: 10, bubbles: true }));
    c.dispatchEvent(new PointerEvent('pointermove', { clientX: 50, clientY: 50, bubbles: true }));
    c.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
    tab(el, 'stack').click();
    pad(el)!.shadowRoot!.querySelector<HTMLElement>('[data-key="4"]')!.click();
    const filled = () => Array.from(pad(el)!.shadowRoot!.querySelectorAll('[data-group]')).map((b) => b.textContent).join('');
    const before = filled();
    expect(before).to.contain('4');
    tab(el, 'draw').click();
    tab(el, 'stack').click();
    expect(filled()).to.equal(before);
    expect(asWb(el).strokeCount).to.equal(1);
  });

  it('clear() empties the drawing and the pad', async () => {
    const el = mount(`<choca-whiteboard stack-pad math-expression="47 × 36"></choca-whiteboard>`);
    await settle();
    const c = canvas(el);
    c.dispatchEvent(new PointerEvent('pointerdown', { clientX: 10, clientY: 10, bubbles: true }));
    c.dispatchEvent(new PointerEvent('pointermove', { clientX: 50, clientY: 50, bubbles: true }));
    c.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
    pad(el)!.shadowRoot!.querySelector<HTMLElement>('[data-key="4"]')!.click();
    asWb(el).clear();
    expect(asWb(el).strokeCount).to.equal(0);
    const filled = Array.from(pad(el)!.shadowRoot!.querySelectorAll('[data-group]')).map((b) => b.textContent).join('');
    expect(filled).to.not.contain('4');
  });

  it('removing the sum removes the tabs', async () => {
    const el = mount(`<choca-whiteboard stack-pad math-expression="47 × 36"></choca-whiteboard>`);
    await settle();
    el.removeAttribute('math-expression');
    expect(tabs(el)).to.have.length(0);
    expect(shown(canvas(el))).to.equal(true);
  });

  it('stays on Draw when the pad can\'t load', async () => {
    Ctor.loadStackPad = () => Promise.reject(new Error('offline'));
    const warns: unknown[][] = [];
    const realWarn = console.warn;
    console.warn = (...a: unknown[]) => { warns.push(a); };
    try {
      const el = mount(`<choca-whiteboard stack-pad math-expression="47 × 36"></choca-whiteboard>`);
      await settle();
      expect(tabs(el)).to.have.length(0);
      expect(shown(canvas(el))).to.equal(true);
      expect(warns).to.have.length(1);
    } finally { console.warn = realWarn; }
  });
});
