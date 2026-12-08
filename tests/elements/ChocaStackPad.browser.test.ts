import { expect } from '@esm-bundle/chai';
import { emulateMedia, sendKeys, sendMouse } from '@web/test-runner-commands';
import type { ChocaNumberWriter } from '../../src/elements/ChocaNumberWriter';
import { ChocaStackPad } from '../../src/elements/stack-pad';
import { digit, draw, squareOf } from './support/pen';

const ADD = '4785 + 2346';
const SUB = '5203 - 1876';
const MUL = '47 × 36';
const DIV = '847 ÷ 6';

const cleanups: (() => void)[] = [];
afterEach(() => {
  cleanups.splice(0).forEach((fn) => fn());
  ChocaStackPad.mode = 'tap'; // the choice lives as long as the page
});

async function mount(sum: string, width = 620, handwriting = false): Promise<ChocaStackPad> {
  const holder = document.createElement('div');
  holder.style.width = `${width}px`;
  const pad = document.createElement('choca-stack-pad') as ChocaStackPad;
  pad.toggleAttribute('handwriting', handwriting);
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
    expect($$(pad, '[data-group="t1"].active').length).to.equal(2);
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

  it('names each box of a division row by its place, and marks one as the current one', async () => {
    const pad = await mount(DIV);
    tap(pad, '[data-group="t1"]');
    keys(pad, '2');
    const row = $$(pad, '[data-group="t1"]');
    expect(row.map((b) => b.getAttribute('aria-label'))).to.deep.equal([
      'Step 2, times, tens digit, empty',
      'Step 2, times, ones digit, 2',
    ]);
    expect(row.map((b) => b.getAttribute('aria-current'))).to.deep.equal([null, 'true']);
    expect(row.map((b) => b.tabIndex)).to.deep.equal([-1, 0]);
    const single = $(pad, '[data-group="t0"]').getAttribute('aria-label');
    expect(single, 'a row of one box').to.equal('Step 1, times, empty');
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

  describe('decimal addition', () => {
    /** Each row's columns, as seen: a digit, '.', '·0' for a placeholder 0, '·.' for a placeholder point, '□' for a box. */
    const seen = (pad: ChocaStackPad) =>
      $$(pad, '.row').map((row) =>
        [...row.querySelectorAll<HTMLElement>('.slot')]
          .map((slot) => {
            const el = slot.firstElementChild as HTMLElement | null;
            if (!el) return ' ';
            if (el.dataset.group) return '□';
            return (el.classList.contains('placeholder') ? '·' : '') + el.textContent;
          })
          .join(''),
      );
    const color = (el: Element) => getComputedStyle(el).color;

    it('lines up the points, with placeholder zeros: 0.76 + 31.8', async () => {
      const pad = await mount('0.76 + 31.8 = ?');
      expect(seen(pad)).to.deep.equal([
        '□□□ □ ', // carries: none over the point or the hundredths
        '  0.76',
        ' 31.8·0',
        '□□□.□□', // the answer's point is given, not a box
      ]);
    });

    it('gives a whole number a placeholder point and 0: 12.3 + 28', async () => {
      const pad = await mount('12.3 + 28 = ?');
      expect(seen(pad)).to.deep.equal(['□□□  ', ' 12.3', ' 28·.·0', '□□□.□']);
    });

    it('draws placeholders in the faint ink and says what they are', async () => {
      const pad = await mount('12.3 + 28');
      pad.style.setProperty('--cq-stack-ink-faint', 'rgb(1, 2, 3)');
      const placeholders = $$(pad, '.placeholder');
      expect(placeholders.map((el) => el.getAttribute('aria-label'))).to.deep.equal([
        'Placeholder point',
        'Placeholder 0',
      ]);
      for (const el of placeholders) {
        expect(color(el)).to.equal('rgb(1, 2, 3)');
        expect(el.getAttribute('role')).to.equal('img');
        expect(el.matches('button, [data-group], [tabindex]')).to.equal(false);
      }
      const points = $$(pad, '.point:not(.placeholder)');
      expect(points.map((el) => el.getAttribute('aria-label'))).to.deep.equal(['Point', 'Point']);
      for (const el of points) expect(color(el)).to.not.equal('rgb(1, 2, 3)');
    });

    it('names each box by its place from the point', async () => {
      const pad = await mount('1.234 + 5.6');
      const names = (prefix: string) =>
        $$(pad, `[data-group^="${prefix}"]`).map((b) => b.getAttribute('aria-label'));
      expect(names('a')).to.deep.equal([
        'Answer, tens, empty',
        'Answer, ones, empty',
        'Answer, tenths, empty',
        'Answer, hundredths, empty',
        'Answer, thousandths, empty',
      ]);
      expect(names('c')).to.deep.equal([
        'Carry, tens, empty',
        'Carry, ones, empty',
        'Carry, tenths, empty',
        'Carry, hundredths, empty',
      ]);
    });

    it('fills right to left and steps over the point, from the number keys and the keyboard', async () => {
      const pad = await mount('0.76 + 31.8');
      expect(current(pad)).to.deep.equal(['a5']);
      keys(pad, '65');
      expect(current(pad)).to.deep.equal(['a2']);
      await sendKeys({ press: '3' });
      expect(current(pad)).to.deep.equal(['a1']);
      await sendKeys({ press: 'ArrowRight' });
      expect(current(pad)).to.deep.equal(['a2']);
      await sendKeys({ press: 'ArrowRight' });
      expect(current(pad)).to.deep.equal(['a4']);
      await sendKeys({ press: 'ArrowLeft' });
      await sendKeys({ press: 'ArrowUp' });
      expect(current(pad), 'the carry from the tenths sits over the ones').to.deep.equal(['c2']);
      await sendKeys({ press: '1' });
      expect([box(pad, 'c2'), current(pad)]).to.deep.equal(['1', ['a2']]);
      expect(['a5', 'a4', 'a2'].map((g) => box(pad, g))).to.deep.equal(['6', '5', '3']);
    });

    it('a tap on a point or a placeholder leaves the highlight and the boxes alone', async () => {
      const pad = await mount('12.3 + 28');
      keys(pad, '3');
      const state = () => [current(pad), box(pad, 'a4'), $$(pad, '[data-group]').filter((b) => b.textContent).length];
      expect(state()).to.deep.equal([['a2'], '3', 1]);
      const targets = $$(pad, '.point, .placeholder');
      // Three points, one of them a placeholder, and a placeholder 0.
      expect(targets.map((el) => el.getAttribute('aria-label'))).to.deep.equal([
        'Point',
        'Placeholder point',
        'Placeholder 0',
        'Point',
      ]);
      for (const el of targets) {
        await clickOn(el);
        expect(state(), el.getAttribute('aria-label')!).to.deep.equal([['a2'], '3', 1]);
      }
    });

    it('never shows the answer', async () => {
      for (const [sum, answers] of [
        ['0.76 + 31.8', ['32.56', '3256']],
        ['12.3 + 28', ['40.3', '403']],
        ['4.19 + 85.66', ['89.85', '8985']],
      ] as const) {
        const pad = await mount(sum);
        const panel = $(pad, '[part="sp-panel"]');
        const attributes = [...panel.querySelectorAll('*')]
          .flatMap((el) => [...el.attributes].map((a) => a.value))
          .join(' ');
        for (const answer of answers) {
          expect(panel.textContent, sum).to.not.contain(answer);
          expect(attributes, sum).to.not.contain(answer);
        }
      }
    });

    // The widest decimal sums it takes are no wider than the widest whole sum.
    const widest = ['1.234 + 9.999', '99.99 + 99.99', '999.9 + 99.9'];

    it('fits a phone, with columns as wide as the widest whole sum', async () => {
      for (const sum of widest) {
        const pad = await mount(sum, 288);
        const panel = $(pad, '[part="sp-panel"]');
        expect(pad.scrollWidth, sum).to.be.at.most(pad.clientWidth);
        expect(panel.scrollWidth, sum).to.be.at.most(panel.clientWidth);
        expect(panel.getBoundingClientRect().width, sum).to.be.at.most(288);
        for (const b of $$(pad, '[part="sp-box"]:not(.small)'))
          expect(b.offsetHeight).to.be.at.least(44);
        for (const slot of $$(pad, '.slot'))
          expect(slot.getBoundingClientRect().width, sum).to.be.at.least(35);
      }
    });

    it('keeps the columns at least 35 px wide beside the keys', async () => {
      for (const sum of widest) {
        const pad = await mount(sum, 560);
        expect($(pad, '[part="sp-panel"]').classList.contains('narrow'), sum).to.equal(false);
        for (const slot of $$(pad, '.slot'))
          expect(slot.getBoundingClientRect().width, sum).to.be.at.least(35);
      }
    });

    it('draws nothing for a decimal sum wider than that', async () => {
      for (const sum of ['12345 + 0.123', '123.45 + 9.9', '12.345 + 6.78']) {
        const pad = await mount(sum);
        // A boolean: on failure chai would try to print the whole panel element.
        expect(!!$(pad, '[part="sp-panel"]'), sum).to.equal(false);
      }
    });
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

    it('keeps the columns at least 35 px wide beside the keys', async () => {
      const pad = await mount('12345 + 98765', 560);
      const panel = $(pad, '[part="sp-panel"]');
      expect(panel.classList.contains('narrow')).to.equal(false);
      expect(panel.scrollWidth).to.be.at.most(panel.clientWidth);
      for (const slot of $$(pad, '.slot'))
        expect(slot.getBoundingClientRect().width).to.be.at.least(35);
    });

    it('uses the full column width when there is room', async () => {
      const pad = await mount(ADD, 900);
      expect($(pad, '.slot').getBoundingClientRect().width).to.equal(54);
    });
  });

  describe('Write mode', () => {
    const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
    const realLoad = ChocaStackPad.loadWriter;
    afterEach(() => {
      ChocaStackPad.loadWriter = realLoad;
    });

    const mode = (pad: ChocaStackPad) => $(pad, '[data-mode][aria-pressed="true"]')?.dataset.mode;
    const writer = (pad: ChocaStackPad) => $(pad, 'choca-number-writer');
    const message = (pad: ChocaStackPad) =>
      writer(pad).shadowRoot!.querySelector('[role="status"]')!.textContent;
    const button = (pad: ChocaStackPad, name: string) =>
      $$(pad, 'button').find((b) => b.textContent === name)!;

    /** A pad in Write mode, with the square ready and the reader loaded. */
    async function writing(sum: string, width?: number): Promise<ChocaStackPad> {
      const pad = await mount(sum, width, true);
      tap(pad, '[data-mode="write"]');
      await (await Writer()).loadReader();
      await wait(0);
      return pad;
    }
    async function Writer(): Promise<typeof ChocaNumberWriter> {
      await ChocaStackPad.loadWriter();
      return customElements.get('choca-number-writer') as typeof ChocaNumberWriter;
    }
    /** Changes how the reader loads, until the test ends. */
    async function setReader(load: typeof ChocaNumberWriter.loadReader): Promise<void> {
      const W = await Writer();
      const real = W.loadReader;
      cleanups.push(() => (W.loadReader = real));
      W.loadReader = load;
    }
    /** A pad in Write mode whose reader is still loading, and what lets it arrive. */
    async function writingEarly(sum: string): Promise<[ChocaStackPad, () => Promise<void>]> {
      const real = (await Writer()).loadReader;
      let arrive!: () => void;
      const held = new Promise<void>((r) => (arrive = r));
      await setReader(() => held.then(real));
      const pad = await mount(sum, 620, true);
      tap(pad, '[data-mode="write"]');
      return [
        pad,
        async () => {
          arrive();
          await wait(100);
        },
      ];
    }
    const scrawl = (pad: ChocaStackPad, d: number) => draw(squareOf(writer(pad)), digit(d));
    const type = (pad: ChocaStackPad, key: string) =>
      $(pad, '[data-group]').dispatchEvent(
        new KeyboardEvent('keydown', { key, bubbles: true, composed: true }),
      );
    /** As if the child wrote this number, without the wait. */
    const wrote = (pad: ChocaStackPad, value: string) =>
      writer(pad).dispatchEvent(new CustomEvent('number-written', { detail: { value } }));

    it('no Tap/Write switch without handwriting, and nothing for writing loads', async () => {
      const loaded = () =>
        performance
          .getEntriesByType('resource')
          .map((r) => r.name)
          .filter((n) => n.includes('ChocaNumberWriter') || n.includes('src/number-reader'));
      const pad = await mount(ADD);
      expect($(pad, '[data-mode]')).to.equal(null);
      expect(loaded()).to.deep.equal([]);
      pad.setAttribute('handwriting', '');
      expect($$(pad, '[data-mode]').map((b) => b.textContent)).to.deep.equal(['Tap', 'Write']);
      expect([mode(pad), writer(pad)], 'starts on Tap').to.deep.equal(['tap', null]);
      expect(loaded(), 'Write was never picked').to.deep.equal([]);
      pad.removeAttribute('handwriting');
      expect($(pad, '[data-mode]')).to.equal(null);
    });

    it('remembers Write for the next pad, in memory only, and only with handwriting', async () => {
      const first = await mount(ADD, 620, true);
      tap(first, '[data-mode="write"]');
      first.remove();
      const next = await mount(SUB, 620, true);
      expect(mode(next), 'a new pad on a new question').to.equal('write');
      expect(writer(next)).to.not.equal(null);
      const plain = await mount(ADD);
      expect($(plain, '[data-mode]'), 'no handwriting, no switch').to.equal(null);
      expect($(plain, '[data-key="1"]'), 'and always Tap').to.not.equal(null);
      tap(next, '[data-mode="tap"]');
      expect(mode(await mount(SUB, 620, true)), 'picking Tap is remembered too').to.equal('tap');
      expect(Object.keys(localStorage).concat(Object.keys(sessionStorage))).to.not.include('stack-pad');
    });

    it('an unavailable reader makes the remembered choice Tap', async () => {
      const first = await mount(ADD, 620, true);
      tap(first, '[data-mode="write"]');
      writer(first).dispatchEvent(new CustomEvent('number-unavailable'));
      expect(mode(first)).to.equal('tap');
      expect(mode(await mount(SUB, 620, true))).to.equal('tap');
    });

    it('a written number goes in the highlighted box', async () => {
      const pad = await writing(ADD);
      expect([mode(pad), $(pad, '[data-key="1"]')]).to.deep.equal(['write', null]);
      tap(pad, '[data-group="a3"]');
      draw(squareOf(writer(pad)), digit(4));
      await wait(1200);
      expect([box(pad, 'a3'), current(pad)]).to.deep.equal(['4', ['a2']]);
      expect(message(pad)).to.equal('Read it as 4');
      expect(focused(pad)?.group, 'typing carries on from there').to.equal('a2');
      tap(pad, '[data-mode="tap"]');
      expect([mode(pad), writer(pad)]).to.deep.equal(['tap', null]);
      keys(pad, '7');
      expect(box(pad, 'a2')).to.equal('7');
    });

    it('13 in an addition answer box says "One digit in this box" and fills nothing', async () => {
      const pad = await writing(ADD);
      draw(squareOf(writer(pad)), [...digit(1, 0.1), ...digit(3, 0.5)]);
      await wait(1200);
      expect(message(pad)).to.equal('One digit in this box');
      expect([box(pad, 'a4'), current(pad)]).to.deep.equal(['', ['a4']]);
    });

    it('two digits fit a borrow box and a division row', async () => {
      const sub = await writing(SUB);
      tap(sub, '[data-given="g3"]');
      wrote(sub, '13');
      expect([box(sub, 'b3'), current(sub)]).to.deep.equal(['13', ['a3']]);
      const div = await writing(DIV);
      tap(div, '[data-group="t1"]');
      wrote(div, '24');
      expect(box(div, 't1')).to.equal('2|4');
      tap(div, '[data-group="t1"]');
      wrote(div, '124');
      expect([box(div, 't1'), message(div)]).to.deep.equal(['2|4', 'Not sure. Try again']);
    });

    it('Write has Clear, Erase and Next', async () => {
      const pad = await writing(ADD);
      draw(squareOf(writer(pad)), digit(4));
      button(pad, 'Clear').click();
      await wait(1000);
      expect(box(pad, 'a4')).to.equal('');
      button(pad, 'Next').click();
      expect(current(pad)).to.deep.equal(['a3']);
      wrote(pad, '5');
      tap(pad, '[data-group="a3"]');
      button(pad, 'Erase').click();
      expect(box(pad, 'a3')).to.equal('');
    });

    describe('a written number stays in the box it was written for', () => {
      it('when a carry box is tapped', async () => {
        const pad = await writing(ADD);
        scrawl(pad, 3);
        tap(pad, '[data-group="c3"]');
        expect([box(pad, 'a4'), current(pad)]).to.deep.equal(['3', ['c3']]);
        scrawl(pad, 1);
        await wait(1000);
        expect([box(pad, 'a4'), box(pad, 'c3'), current(pad)]).to.deep.equal(['3', '1', ['a3']]);
      });

      it('when a digit is crossed out to borrow', async () => {
        const pad = await writing(SUB);
        scrawl(pad, 7);
        tap(pad, '[data-given="g2"]');
        expect([box(pad, 'a3'), box(pad, 'b2'), current(pad)]).to.deep.equal(['7', '', ['b2']]);
      });

      it('when the arrow is tapped', async () => {
        const pad = await writing(DIV);
        tap(pad, '[data-group="s0"]');
        scrawl(pad, 2);
        tap(pad, '[data-group="d1"]');
        expect([box(pad, 's0'), box(pad, 'd1')]).to.deep.equal(['2', '4']);
        expect([box(pad, 'q1'), current(pad)]).to.deep.equal(['', ['q1']]);
      });

      it('when a digit is typed', async () => {
        const pad = await writing(ADD);
        scrawl(pad, 3);
        type(pad, '5');
        expect([box(pad, 'a4'), box(pad, 'a3'), current(pad)]).to.deep.equal(['3', '5', ['a2']]);
      });

      it('when an arrow key moves on from the box on screen', async () => {
        const pad = await writing(ADD);
        scrawl(pad, 3);
        type(pad, 'ArrowLeft');
        expect([box(pad, 'a4'), current(pad)]).to.deep.equal(['3', ['a3']]);
      });

      it('and an arrow key from a carry box keeps the way back', async () => {
        const pad = await writing(ADD);
        tap(pad, '[data-group="c3"]');
        scrawl(pad, 1);
        type(pad, 'ArrowLeft');
        expect([box(pad, 'c3'), current(pad)]).to.deep.equal(['1', ['c2']]);
        button(pad, 'Next').click();
        expect(current(pad)).to.deep.equal(['a4']);
      });

      it('when Next is pressed and the next number is written at once', async () => {
        const pad = await writing(DIV);
        tap(pad, '[data-group="t1"]');
        scrawl(pad, 6);
        button(pad, 'Next').click();
        expect([box(pad, 't1'), current(pad)]).to.deep.equal(['|6', ['s1']]);
        scrawl(pad, 2);
        await wait(1000);
        expect([box(pad, 't1'), box(pad, 's1')]).to.deep.equal(['|6', '|2']);
      });

      it('and Next never skips a box', async () => {
        const pad = await writing(ADD);
        scrawl(pad, 4);
        button(pad, 'Next').click();
        expect([box(pad, 'a4'), current(pad)]).to.deep.equal(['4', ['a3']]);
        scrawl(pad, 8);
        type(pad, 'Enter');
        expect([box(pad, 'a3'), current(pad)], 'Enter is Next').to.deep.equal(['8', ['a2']]);
      });

      it('when the child goes back to Tap', async () => {
        const pad = await writing(ADD);
        scrawl(pad, 3);
        tap(pad, '[data-mode="tap"]');
        expect([mode(pad), box(pad, 'a4'), current(pad)]).to.deep.equal(['tap', '3', ['a3']]);
      });
    });

    describe('while the reader is still loading', () => {
      it('write, Next, write keeps two numbers in two boxes', async () => {
        const [pad, arrive] = await writingEarly(DIV);
        tap(pad, '[data-group="t1"]');
        scrawl(pad, 6);
        button(pad, 'Next').click();
        expect(current(pad)).to.deep.equal(['s1']);
        scrawl(pad, 2);
        button(pad, 'Next').click();
        tap(pad, '[data-group="q0"]');
        await arrive();
        expect([box(pad, 't1'), box(pad, 's1')]).to.deep.equal(['|6', '|2']);
        expect(current(pad), 'the highlight stays where the child put it').to.deep.equal(['q0']);
      });

      it('a digit written after a typed one joins it', async () => {
        const [pad, arrive] = await writingEarly(DIV);
        tap(pad, '[data-mode="tap"]');
        tap(pad, '[data-group="t1"]');
        keys(pad, '1');
        tap(pad, '[data-mode="write"]');
        scrawl(pad, 3);
        button(pad, 'Next').click();
        await arrive();
        expect([box(pad, 't1'), current(pad)]).to.deep.equal(['1|3', ['s1']]);
      });

      it('a tap, a typed digit or going back to Tap leaves the number its box', async () => {
        const [pad, arrive] = await writingEarly(ADD);
        scrawl(pad, 3);
        tap(pad, '[data-group="c3"]');
        type(pad, '1');
        scrawl(pad, 8);
        type(pad, '5');
        scrawl(pad, 7);
        tap(pad, '[data-mode="tap"]');
        await arrive();
        expect(['a4', 'c3', 'a3', 'a2', 'a1'].map((g) => box(pad, g)).join()).to.equal('3,1,8,5,7');
        expect(current(pad)).to.deep.equal(['a0']);
      });

      it('the newest number in a box wins', async () => {
        const [pad, arrive] = await writingEarly(ADD);
        for (const d of [3, 7]) {
          tap(pad, '[data-group="a4"]');
          scrawl(pad, d);
          button(pad, 'Next').click();
        }
        scrawl(pad, 2);
        button(pad, 'Next').click();
        tap(pad, '[data-group="a3"]');
        type(pad, '9');
        await arrive();
        expect([box(pad, 'a4'), box(pad, 'a3')]).to.deep.equal(['7', '9']);
      });

      it('Start over, a new sum or a new page drops it', async () => {
        for (const go of [
          (pad: ChocaStackPad) => button(pad, 'Start over').click(),
          (pad: ChocaStackPad) => pad.setAttribute('math-expression', '4785 + 2347'),
          (pad: ChocaStackPad) => {
            const holder = pad.parentElement!;
            holder.replaceChildren();
            holder.append(pad);
          },
        ]) {
          const [pad, arrive] = await writingEarly(ADD);
          scrawl(pad, 3);
          button(pad, 'Next').click();
          go(pad);
          await arrive();
          expect(box(pad, 'a4'), String(go)).to.equal('');
        }
      });
    });

    it('after a stray dot Next moves on, and after an unsure reading it stays', async () => {
      const pad = await writing(ADD);
      draw(squareOf(writer(pad)), [[[0.5, 0.5]]]);
      button(pad, 'Next').click();
      expect(current(pad)).to.deep.equal(['a3']);

      await setReader(() => Promise.resolve({ readNumber: () => ({ value: '3', sure: 0.5 }) }));
      const unsure = await writing(ADD);
      scrawl(unsure, 3);
      button(unsure, 'Next').click();
      expect([box(unsure, 'a4'), current(unsure)]).to.deep.equal(['', ['a4']]);
      expect(message(unsure)).to.equal('Not sure. Try again');
    });

    it('Erase wipes the ink first, and the box after that', async () => {
      const pad = await writing(ADD);
      wrote(pad, '4');
      scrawl(pad, 8);
      button(pad, 'Erase').click();
      await wait(1000);
      expect([box(pad, 'a4'), box(pad, 'a3'), current(pad)]).to.deep.equal(['4', '', ['a3']]);
      button(pad, 'Erase').click();
      expect(current(pad)).to.deep.equal(['a4']);
    });

    it('old ink never lands in a new sum, or after Start over', async () => {
      const pad = await writing(ADD);
      const holder = pad.parentElement!;
      const leave: Record<string, () => void> = {
        'a new sum': () => pad.setAttribute('math-expression', '4785 + 2347'),
        'clear()': () => pad.clear(),
        'Start over': () => button(pad, 'Start over').click(),
        'out of the page and back': () => {
          holder.replaceChildren();
          holder.append(pad);
        },
      };
      for (const [name, go] of Object.entries(leave)) {
        draw(squareOf(writer(pad)), digit(4));
        go();
        await wait(1000);
        expect(box(pad, 'a4'), name).to.equal('');
        expect(mode(pad), 'the child still writes').to.equal('write');
      }
    });

    it("a number read late doesn't take the focus from the page", async () => {
      const pad = await writing(ADD);
      const answer = document.createElement('input');
      pad.parentElement!.appendChild(answer);
      answer.focus();
      wrote(pad, '4');
      expect(box(pad, 'a4')).to.equal('4');
      expect(document.activeElement).to.equal(answer);
    });

    it("goes back to Tap when the reader is unavailable, or the square can't load", async () => {
      const warns: unknown[] = [];
      const realWarn = console.warn;
      console.warn = (w: unknown) => warns.push(w);
      cleanups.push(() => (console.warn = realWarn));
      const sorry = "Writing isn't working right now. Tap the numbers instead.";
      const said = (pad: ChocaStackPad) => $(pad, '.input [role="status"]').textContent;

      const pad = await writing(ADD);
      writer(pad).dispatchEvent(new CustomEvent('number-unavailable'));
      expect([mode(pad), said(pad)]).to.deep.equal(['tap', sorry]);
      keys(pad, '4');
      expect(box(pad, 'a4')).to.equal('4');
      tap(pad, '[data-mode="write"]');
      expect([mode(pad), said(pad)], 'the child can try again').to.deep.equal(['write', '']);

      ChocaStackPad.mode = 'tap'; // the retry above remembered Write
      ChocaStackPad.loadWriter = () => Promise.reject(new Error('offline'));
      const offline = await mount(ADD, 620, true);
      tap(offline, '[data-mode="write"]');
      await wait(0);
      expect([mode(offline), said(offline)]).to.deep.equal(['tap', sorry]);
      tap(offline, '[data-mode="write"]');
      tap(offline, '[data-mode="tap"]');
      await wait(0);
      expect(said(offline), 'already back on Tap').to.equal('');
      expect(warns).to.have.length(2);
    });

    it('turning handwriting off goes back to Tap', async () => {
      const pad = await writing(ADD);
      pad.removeAttribute('handwriting');
      expect([writer(pad), $(pad, '[data-mode]')]).to.deep.equal([null, null]);
      expect($(pad, '[data-key="1"]').offsetHeight).to.be.at.least(44);
    });

    it('fits a phone', async () => {
      const pad = await writing(ADD, 288);
      const panel = $(pad, '[part="sp-panel"]');
      expect(panel.scrollWidth).to.be.at.most(panel.clientWidth);
      expect(squareOf(writer(pad)).getBoundingClientRect().width).to.be.at.least(200);
      for (const name of ['Clear', 'Erase', 'Next'])
        expect(button(pad, name).offsetHeight, name).to.be.at.least(44);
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
