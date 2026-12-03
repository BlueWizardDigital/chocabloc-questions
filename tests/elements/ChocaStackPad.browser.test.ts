import { expect } from '@esm-bundle/chai';
import { emulateMedia, sendKeys, sendMouse } from '@web/test-runner-commands';
import type { ChocaStackPad } from '../../src/elements/ChocaStackPad';
import '../../src/elements/stack-pad';

const ADD = '4785 + 2346';
const SUB = '5203 - 1876';
const MUL = '47 × 36';
const DIV = '847 ÷ 6';

const cleanups: (() => void)[] = [];
afterEach(() => cleanups.splice(0).forEach((fn) => fn()));

async function mount(sum: string, width = 620): Promise<ChocaStackPad> {
  const holder = document.createElement('div');
  holder.style.width = `${width}px`;
  const pad = document.createElement('choca-stack-pad') as ChocaStackPad;
  pad.setAttribute('math-expression', sum);
  holder.appendChild(pad);
  document.body.appendChild(holder);
  cleanups.push(() => holder.remove());
  // Two frames: the ResizeObserver picks the layout after the first.
  await frame();
  await frame();
  return pad;
}

const frame = () => new Promise((r) => requestAnimationFrame(r));
const $ = (pad: ChocaStackPad, sel: string) => pad.shadowRoot!.querySelector<HTMLElement>(sel)!;
const $$ = (pad: ChocaStackPad, sel: string) => [
  ...pad.shadowRoot!.querySelectorAll<HTMLElement>(sel),
];
const tap = (pad: ChocaStackPad, sel: string) => $(pad, sel).click();
const keys = (pad: ChocaStackPad, digits: string) =>
  [...digits].forEach((d) => tap(pad, `[data-key="${d}"]`));
const box = (pad: ChocaStackPad, group: string) =>
  $$(pad, `[data-group="${group}"]`)
    .map((b) => b.textContent)
    .join('|');
const current = (pad: ChocaStackPad) => [
  ...new Set($$(pad, '[aria-current="true"]').map((b) => b.dataset.group)),
];
const focused = (pad: ChocaStackPad) =>
  (pad.shadowRoot!.activeElement as HTMLElement | null)?.dataset;

async function clickOn(el: HTMLElement): Promise<void> {
  const r = el.getBoundingClientRect();
  const position: [number, number] = [
    Math.round(r.left + r.width / 2),
    Math.round(r.top + r.height / 2),
  ];
  await sendMouse({ type: 'click', position });
}

/** Every key event of one type that gets past the pad, until the test ends. */
function heard(type: 'keydown' | 'keyup' | 'keypress'): string[] {
  const out: string[] = [];
  const on = (e: KeyboardEvent) => out.push(e.key);
  document.addEventListener(type, on);
  cleanups.push(() => document.removeEventListener(type, on));
  return out;
}

describe('<choca-stack-pad>', () => {
  it('fills the highlighted box and moves on', async () => {
    const pad = await mount(ADD);
    expect(current(pad)).to.deep.equal(['a4']);
    tap(pad, '[data-key="1"]');
    expect(box(pad, 'a4')).to.equal('1');
    expect($(pad, '[data-group="a3"]').getAttribute('aria-current')).to.equal('true');
    expect(current(pad)).to.deep.equal(['a3']);
  });

  it('erases, and Next moves on without filling', async () => {
    const pad = await mount(ADD);
    tap(pad, '[data-key="next"]');
    expect(current(pad)).to.deep.equal(['a3']);
    keys(pad, '5');
    tap(pad, '[data-group="a3"]');
    tap(pad, '[data-key="erase"]');
    expect(box(pad, 'a3')).to.equal('');
  });

  it('fills a division row from the right and highlights all of it', async () => {
    const pad = await mount(DIV);
    tap(pad, '[data-group="t1"]');
    expect($$(pad, '[data-group="t1"][aria-current="true"]').length).to.equal(2);
    keys(pad, '2');
    expect(box(pad, 't1')).to.equal('|2');
    keys(pad, '4');
    expect(box(pad, 't1')).to.equal('2|4');
    expect(current(pad)).to.deep.equal(['s1']);
  });

  it('keeps both borrowed or remainder digits in one box', async () => {
    const sub = await mount(SUB);
    tap(sub, '[data-given="g3"]');
    expect($(sub, '[data-given="g3"]').classList.contains('crossed')).to.equal(true);
    keys(sub, '137');
    expect([box(sub, 'b3'), box(sub, 'a3')]).to.deep.equal(['13', '7']);
    const div = await mount('999 ÷ 12');
    tap(div, '[data-group="rem"]');
    keys(div, '10');
    expect(box(div, 'rem')).to.equal('10');
  });

  it('brings a digit down', async () => {
    const pad = await mount(DIV);
    tap(pad, '[data-group="d1"]');
    expect(box(pad, 'd1')).to.equal('4');
    expect($(pad, '[data-given="g1"]').classList.contains('used')).to.equal(true);
    expect($(pad, '[data-group="d1"]').getAttribute('aria-label')).to.equal('Brought down 4');
    // Tapping it again only picks it, so it can be erased.
    tap(pad, '[data-group="d1"]');
    expect(current(pad)).to.deep.equal(['d1']);
    tap(pad, '[data-key="erase"]');
    expect($(pad, '[data-group="d1"]').getAttribute('aria-label')).to.equal('Bring down the 4');
    expect($(pad, '[data-given="g1"]').classList.contains('used')).to.equal(false);
  });

  it('never shows the answer', async () => {
    for (const [sum, answer] of [
      [ADD, '7131'],
      [SUB, '3327'],
      [MUL, '1692'],
      [DIV, '141'],
    ] as const) {
      const pad = await mount(sum);
      const panel = $(pad, '[part="sp-panel"]');
      expect(panel.textContent, sum).to.not.contain(answer);
      const attributes = [...panel.querySelectorAll('*')].flatMap((el) =>
        [...el.attributes].map((a) => a.value),
      );
      expect(attributes.join(' '), sum).to.not.contain(answer);
    }
  });

  it('names every box', async () => {
    for (const sum of [ADD, SUB, MUL, DIV]) {
      const pad = await mount(sum);
      for (const b of $$(pad, 'button'))
        expect((b.getAttribute('aria-label') ?? b.textContent)!.trim(), b.outerHTML).to.not.equal(
          '',
        );
    }
    const pad = await mount(ADD);
    const ones = $(pad, '[data-group="a4"]');
    expect(ones.getAttribute('aria-label')).to.equal('Answer, ones, empty');
    keys(pad, '1');
    expect(ones.getAttribute('aria-label')).to.equal('Answer, ones, 1');
  });

  it('keeps the work when the same sum is set again, and starts clean on a new one', async () => {
    const pad = await mount(ADD);
    keys(pad, '1');
    pad.setAttribute('math-expression', ADD);
    pad.setAttribute('math-expression', 'What is 4,785 + 2,346?');
    expect(box(pad, 'a4')).to.equal('1');
    pad.setAttribute('math-expression', '4785 + 2347');
    expect(box(pad, 'a4')).to.equal('');
    expect(current(pad)).to.deep.equal(['a4']);
  });

  it('Start over empties every box', async () => {
    const pad = await mount(SUB);
    tap(pad, '[data-given="g3"]');
    keys(pad, '137');
    const startOver = $$(pad, 'button').find((b) => b.textContent === 'Start over')!;
    startOver.click();
    expect(
      $$(pad, '[data-group]')
        .map((b) => b.textContent)
        .join(''),
    ).to.equal('');
    expect($$(pad, '.crossed').length).to.equal(0);
    expect(current(pad)).to.deep.equal(['a3']);
  });

  it('clear() empties it too, and does nothing without a sum', async () => {
    const pad = await mount(ADD);
    keys(pad, '1');
    pad.clear();
    expect(box(pad, 'a4')).to.equal('');
    pad.removeAttribute('math-expression');
    pad.clear();
    expect($(pad, '[part="sp-panel"]')).to.equal(null);
  });

  it("renders nothing for a sum it can't do", async () => {
    const pad = await mount('3 + 4');
    expect($(pad, '[part="sp-panel"]')).to.equal(null);
  });

  describe('keyboard', () => {
    it('types with the keyboard and keeps keys from the page', async () => {
      const pad = await mount(ADD);
      const down = heard('keydown');
      const up = heard('keyup');
      const pressed = heard('keypress');
      await clickOn($(pad, '[data-group="a4"]'));
      await sendKeys({ press: '4' });
      expect([box(pad, 'a4'), current(pad)]).to.deep.equal(['4', ['a3']]);
      await sendKeys({ press: 'Enter' });
      expect(current(pad), 'Enter is Next').to.deep.equal(['a2']);
      await sendKeys({ press: 'ArrowRight' });
      await sendKeys({ press: 'ArrowRight' });
      expect(current(pad)).to.deep.equal(['a4']);
      await sendKeys({ press: 'Backspace' });
      expect(box(pad, 'a4')).to.equal('');
      await sendKeys({ press: 'ArrowUp' });
      expect(current(pad)).to.deep.equal(['c3']);
      await sendKeys({ press: 'ArrowDown' });
      await sendKeys({ press: 'ArrowLeft' });
      await sendKeys({ press: 'Space' });
      expect([down, up, pressed]).to.deep.equal([[], [], []]);
      await sendKeys({ press: 'Escape' });
      await sendKeys({ press: 'Tab' });
      expect(down).to.deep.equal(['Escape', 'Tab']);
    });

    it('leaves shortcuts to the browser', async () => {
      const pad = await mount(ADD);
      const down = heard('keydown');
      $(pad, '[data-group="a4"]').dispatchEvent(
        new KeyboardEvent('keydown', { key: '4', ctrlKey: true, bubbles: true, composed: true }),
      );
      expect([down, box(pad, 'a4')]).to.deep.equal([['4'], '']);
    });

    it('lets the page hear a game key that was already down when the pad got focus', async () => {
      const pad = await mount(ADD);
      const up = heard('keyup');
      $(pad, '[data-group="a4"]').dispatchEvent(
        new KeyboardEvent('keyup', { key: 'ArrowLeft', bubbles: true, composed: true }),
      );
      expect(up).to.deep.equal(['ArrowLeft']);
    });

    it('a held key fills one box', async () => {
      const pad = await mount(ADD);
      const hold = (repeat: boolean) =>
        $(pad, '[data-group="a4"]').dispatchEvent(
          new KeyboardEvent('keydown', { key: '4', repeat, bubbles: true, composed: true }),
        );
      hold(false);
      hold(true);
      expect([box(pad, 'a4'), box(pad, 'a3')]).to.deep.equal(['4', '']);
    });

    it('takes typing after a tap on a number key, and Enter is still Next', async () => {
      const pad = await mount(ADD);
      await clickOn($(pad, '[data-key="1"]'));
      expect(focused(pad)?.group, 'focus follows the highlight').to.equal('a3');
      await sendKeys({ press: '3' });
      await sendKeys({ press: 'Enter' });
      expect([box(pad, 'a4'), box(pad, 'a3'), current(pad)]).to.deep.equal(['1', '3', ['a1']]);
    });

    it('shows the focus ring to a child on the keyboard, not to one who taps', async () => {
      const pad = await mount(ADD);
      const ring = () =>
        getComputedStyle(pad.shadowRoot!.activeElement as HTMLElement).outlineStyle !== 'none';
      await clickOn($(pad, '[data-key="1"]'));
      expect(ring(), 'tapped').to.equal(false);
      await sendKeys({ press: '3' });
      expect(ring(), 'typed').to.equal(true);
      await clickOn($(pad, '[data-key="1"]'));
      expect(ring(), 'tapped again').to.equal(false);
      await sendKeys({ press: 'Tab' });
      expect(ring(), 'tabbed').to.equal(true);
    });

    it('works by Tab and Enter alone, and a pressed key keeps its focus', async () => {
      const pad = await mount(ADD);
      const key = $(pad, '[data-key="7"]');
      key.focus();
      await sendKeys({ press: 'Enter' });
      await sendKeys({ press: 'Space' });
      expect([box(pad, 'a4'), box(pad, 'a3')]).to.deep.equal(['7', '7']);
      expect(focused(pad)?.key).to.equal('7');
    });

    it('Enter on the arrow brings the digit down', async () => {
      const pad = await mount(DIV);
      tap(pad, '[data-group="s0"]');
      await sendKeys({ press: '2' });
      expect(focused(pad)?.group).to.equal('d1');
      await sendKeys({ press: 'Enter' });
      expect([box(pad, 'd1'), current(pad)]).to.deep.equal(['4', ['q1']]);
    });

    it('is one Tab stop for the boxes', async () => {
      const pad = await mount(MUL);
      expect($$(pad, '[data-group]').filter((b) => b.tabIndex === 0).length).to.equal(1);
    });
  });

  describe('size', () => {
    it('fits a phone', async () => {
      for (const sum of ['12345 + 12345', '999 ÷ 12']) {
        const pad = await mount(sum, 288);
        const panel = $(pad, '[part="sp-panel"]');
        expect(pad.scrollWidth, sum).to.be.at.most(pad.clientWidth);
        expect(panel.scrollWidth, sum).to.be.at.most(panel.clientWidth);
        expect(panel.getBoundingClientRect().width, sum).to.be.at.most(288);
        for (const k of $$(pad, '[data-key]')) expect(k.offsetHeight).to.be.at.least(44);
        for (const b of $$(pad, '[part="sp-box"]:not(.small)'))
          expect(b.offsetHeight).to.be.at.least(44);
      }
      const slot = $(await mount('12345 + 12345', 288), '.slot').getBoundingClientRect().width;
      expect(slot).to.be.at.least(35);
    });

    it('puts the keys beside the boxes from 560 px, and below them under that', async () => {
      const beside = (pad: ChocaStackPad) =>
        $(pad, '[data-key="1"]').getBoundingClientRect().left >
        $(pad, '[data-group="a4"]').getBoundingClientRect().right;
      const pad = await mount(ADD, 560);
      expect(beside(pad)).to.equal(true);
      keys(pad, '1');
      pad.parentElement!.style.width = '559px';
      await frame();
      await frame();
      expect(beside(pad)).to.equal(false);
      expect(box(pad, 'a4'), 'the work stays').to.equal('1');
    });

    it('uses the full column width when there is room', async () => {
      const pad = await mount(ADD, 900);
      expect($(pad, '.slot').getBoundingClientRect().width).to.equal(54);
    });
  });

  it('moves nothing under reduced motion', async () => {
    await emulateMedia({ reducedMotion: 'reduce' });
    cleanups.push(() => void emulateMedia({ reducedMotion: 'no-preference' }));
    const pad = await mount(DIV);
    tap(pad, '[data-group="d1"]');
    tap(pad, '[data-group="d2"]');
    tap(pad, '[data-group="d2"]');
    for (const el of $$(pad, 'button, svg')) {
      const s = getComputedStyle(el);
      expect(
        [s.animationName, s.transform, parseFloat(s.transitionDuration)],
        el.outerHTML,
      ).to.deep.equal(['none', 'none', 0]);
    }
  });
});
