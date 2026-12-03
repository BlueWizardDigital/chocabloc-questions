import { expect } from '@esm-bundle/chai';
import { sendMouse } from '@web/test-runner-commands';
import type { readNumber } from '../../src/number-reader';
import { ChocaNumberWriter } from '../../src/elements/number-writer';
import { digit, draw, pen, squareOf } from './support/pen';

const cleanups: (() => void)[] = [];
const realLoad = ChocaNumberWriter.loadReader;
afterEach(() => {
  cleanups.splice(0).forEach((fn) => fn());
  ChocaNumberWriter.loadReader = realLoad;
});

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

interface Writer {
  el: ChocaNumberWriter;
  square: HTMLCanvasElement;
  /** Every event, as `written 4`, `unsure` or `unavailable`. */
  said: string[];
}

function mount(): Writer {
  const el = document.createElement('choca-number-writer') as ChocaNumberWriter;
  const said: string[] = [];
  el.addEventListener('number-written', (e) =>
    said.push(`written ${(e as CustomEvent<{ value: string }>).detail.value}`),
  );
  el.addEventListener('number-unsure', () => said.push('unsure'));
  el.addEventListener('number-unavailable', () => said.push('unavailable'));
  document.body.appendChild(el);
  cleanups.push(() => el.remove());
  return { el, square: squareOf(el), said };
}

/** A reader that gives one answer, and the ink it was given each time. */
function stubReader(value: string, sure = 1): Parameters<typeof readNumber>[] {
  const asked: Parameters<typeof readNumber>[] = [];
  ChocaNumberWriter.loadReader = () =>
    Promise.resolve({
      readNumber: (...ink: Parameters<typeof readNumber>) => {
        asked.push(ink);
        return { value, sure };
      },
    });
  return asked;
}

const message = (el: Element) => el.shadowRoot!.querySelector('[role="status"]')!.textContent;

/** The box round everything drawn, in page pixels. */
function inkBox(square: HTMLCanvasElement): number[] {
  const { width, height } = square;
  const { data } = square.getContext('2d')!.getImageData(0, 0, width, height);
  const xs: number[] = [];
  const ys: number[] = [];
  for (let i = 3; i < data.length; i += 4) {
    if (data[i]! < 128) continue;
    xs.push(((i - 3) / 4) % width);
    ys.push(Math.floor((i - 3) / 4 / width));
  }
  if (!xs.length) return [];
  const r = square.getBoundingClientRect();
  const k = r.width / width;
  return [
    r.left + Math.min(...xs) * k,
    r.top + Math.min(...ys) * k,
    r.left + (Math.max(...xs) + 1) * k,
    r.top + (Math.max(...ys) + 1) * k,
  ];
}

describe('<choca-number-writer>', () => {
  it('announces the number 900 ms after the pen lifts', async () => {
    const { el, square, said } = mount();
    const [first, second] = digit(4);
    draw(square, [first!]);
    await wait(600);
    draw(square, [second!]);
    await wait(600);
    expect(said, 'a second stroke restarts the wait').to.deep.equal([]);
    await wait(500);
    expect(said).to.deep.equal(['written 4']);
    expect(message(el)).to.equal('Read it as 4');
    expect(inkBox(square), 'the square is clear for the next number').to.deep.equal([]);
  });

  it('keeps the ink while the reader loads', async () => {
    let arrive!: () => void;
    const held = new Promise<void>((r) => (arrive = r));
    ChocaNumberWriter.loadReader = () => held.then(realLoad);
    const { square, said } = mount();
    draw(square, digit(7));
    await wait(1100);
    expect(said).to.deep.equal([]);
    expect(inkBox(square)).to.have.length(4);
    arrive();
    await wait(300);
    expect(said).to.deep.equal(['written 7']);
  });

  it('a child still writing when the reader arrives is not cut off', async () => {
    let arrive!: () => void;
    const held = new Promise<void>((r) => (arrive = r));
    ChocaNumberWriter.loadReader = () => held.then(realLoad);
    const { square, said } = mount();
    const [first, second] = digit(4);
    draw(square, [first!]);
    await wait(1000);
    pen(square, 'down', second![0]!);
    arrive();
    await wait(100);
    for (const p of second!.slice(1)) pen(square, 'move', p);
    pen(square, 'up', second![0]!);
    expect(said).to.deep.equal([]);
    await wait(1100);
    expect(said).to.deep.equal(['written 4']);
  });

  it('ignores a second pointer', async () => {
    const asked = stubReader('1');
    const { square } = mount();
    pen(square, 'down', [0.5, 0.2]);
    pen(square, 'down', [0.1, 0.9], 2);
    pen(square, 'move', [0.2, 0.9], 2);
    pen(square, 'up', [0.2, 0.9], 2);
    pen(square, 'move', [0.5, 0.8]);
    await wait(1000);
    expect(asked, 'the first pen is still down').to.deep.equal([]);
    pen(square, 'up', [0.5, 0.8]);
    await wait(1000);
    const [strokes, size] = asked[0]!;
    expect(strokes.map((s) => s.map(([x, y]) => [x / size, y / size]))).to.deep.equal([
      [
        [0.5, 0.2],
        [0.5, 0.8],
      ],
    ]);
  });

  it('says "Not sure. Try again" under 0.7 and announces nothing', async () => {
    stubReader('3', 0.69);
    const { el, square, said } = mount();
    draw(square, digit(3));
    await wait(1000);
    expect(said).to.deep.equal(['unsure']);
    expect(message(el)).to.equal('Not sure. Try again');
    stubReader('3', 0.7);
    const sure = mount();
    draw(sure.square, digit(3));
    await wait(1000);
    expect(sure.said).to.deep.equal(['written 3']);
  });

  it('does nothing for a stray tap', async () => {
    const { el, square, said } = mount();
    draw(square, [[[0.5, 0.5]]]);
    await wait(1000);
    expect([said, message(el), inkBox(square)]).to.deep.equal([[], '', []]);
  });

  it("fires number-unavailable when the reader can't load, and tries again next time", async () => {
    ChocaNumberWriter.loadReader = () => Promise.reject(new Error('offline'));
    const { el, square, said } = mount();
    await wait(50);
    expect(said).to.deep.equal(['unavailable']);
    el.remove();
    ChocaNumberWriter.loadReader = realLoad;
    document.body.appendChild(el);
    draw(square, digit(6));
    await wait(1100);
    expect(said).to.deep.equal(['unavailable', 'written 6']);
  });

  it("works with the mouse, and touch doesn't scroll the page", async () => {
    const { square, said } = mount();
    const r = square.getBoundingClientRect();
    const at = (y: number): [number, number] => [
      Math.round(r.left + r.width / 2),
      Math.round(r.top + r.height * y),
    ];
    await sendMouse({ type: 'move', position: at(0.2) });
    await sendMouse({ type: 'down' });
    await sendMouse({ type: 'move', position: at(0.5) });
    await sendMouse({ type: 'move', position: at(0.8) });
    await sendMouse({ type: 'up' });
    await wait(1100);
    expect(said).to.deep.equal(['written 1']);
    expect(getComputedStyle(square).touchAction).to.equal('none');
  });

  it('a right click writes nothing', () => {
    const { square } = mount();
    square.dispatchEvent(new PointerEvent('pointerdown', { button: 2, clientX: 9, clientY: 9 }));
    expect(inkBox(square)).to.deep.equal([]);
  });

  it('is sharp, and the ink is under the pen, on a zoomed and scrolled page', () => {
    const real = Object.getOwnPropertyDescriptor(window, 'devicePixelRatio')!;
    Object.defineProperty(window, 'devicePixelRatio', { value: 2, configurable: true });
    cleanups.push(() => Object.defineProperty(window, 'devicePixelRatio', real));
    const holder = document.createElement('div');
    holder.style.cssText =
      'height: 3000px; padding-top: 700px; transform: scale(1.5); transform-origin: 0 0';
    document.body.appendChild(holder);
    cleanups.push(() => holder.remove());
    const { el, square } = mount();
    holder.appendChild(el);
    el.scrollIntoView();
    const r = square.getBoundingClientRect();
    draw(square, [
      [
        [0.25, 0.5],
        [0.75, 0.5],
      ],
    ]);
    expect(Math.abs(square.width - r.width * 2)).to.be.at.most(1);
    const [left, top, right, bottom] = inkBox(square) as [number, number, number, number];
    const half = (bottom - top) / 2; // the line's round ends stick out by half its width
    expect(left + half).to.be.closeTo(r.left + r.width * 0.25, 1);
    expect(right - half).to.be.closeTo(r.left + r.width * 0.75, 1);
    expect((top + bottom) / 2).to.be.closeTo(r.top + r.height * 0.5, 1);
  });

  it('clear() and leaving the page drop the ink, finished or not', async () => {
    const { el, square, said } = mount();
    const gone = [
      () => el.clear(),
      () => {
        el.remove();
        document.body.appendChild(el);
      },
    ];
    for (const go of gone) {
      draw(square, digit(4)); // waiting to be read
      go();
      expect(inkBox(square)).to.deep.equal([]);
      pen(square, 'down', [0.2, 0.2]); // the pen still down
      go();
      pen(square, 'move', [0.8, 0.8]);
      pen(square, 'up', [0.8, 0.8]);
      expect(inkBox(square)).to.deep.equal([]);
    }
    await wait(1100);
    expect(said).to.deep.equal([]);
    draw(square, digit(8));
    await wait(1100);
    expect(said, 'and it still writes').to.deep.equal(['written 8']);
  });

  it('say() shows a short message, gone when the next number starts', async () => {
    const { el, square } = mount();
    el.say('One digit in this box');
    expect(message(el)).to.equal('One digit in this box');
    pen(square, 'down', [0.5, 0.5]);
    expect(message(el)).to.equal('');
    el.clear();
    el.say('Read it as 13');
    await wait(1900);
    expect(message(el)).to.equal('');
  });

  it('keeps the pen from a page or game that reacts to dragging', async () => {
    const { square } = mount();
    const outside = document.createElement('div');
    outside.style.cssText = 'width: 100px; height: 40px';
    document.body.prepend(outside);
    cleanups.push(() => outside.remove());
    const heard: string[] = [];
    const types = ['pointer', 'mouse'].flatMap((k) => [`${k}down`, `${k}move`, `${k}up`]);
    const touches = ['touchstart', 'touchmove', 'touchend'];
    const on = (e: Event) => heard.push(e.type);
    for (const t of [...types, ...touches]) {
      window.addEventListener(t, on);
      cleanups.push(() => window.removeEventListener(t, on));
    }
    const r = square.getBoundingClientRect();
    const inside: [number, number] = [Math.round(r.left + 50), Math.round(r.top + 50)];
    await sendMouse({ type: 'move', position: inside });
    heard.length = 0;
    await sendMouse({ type: 'down' });
    await sendMouse({ type: 'move', position: [inside[0] + 60, inside[1] + 60] });
    await sendMouse({ type: 'up' });
    for (const t of touches) square.dispatchEvent(new Event(t, { bubbles: true, composed: true }));
    pen(square, 'down', [0.5, 0.5], 7);
    pen(square, 'down', [0.9, 0.9], 8);
    pen(square, 'move', [0.9, 0.8], 8); // a palm
    pen(square, 'up', [0.9, 0.8], 8);
    pen(square, 'up', [0.5, 0.5], 7);
    expect(heard).to.deep.equal([]);

    // A drag that began in the game and ends over the square is still the game's.
    await sendMouse({ type: 'move', position: [20, 20] });
    await sendMouse({ type: 'down' });
    heard.length = 0;
    await sendMouse({ type: 'move', position: inside });
    await sendMouse({ type: 'up' });
    expect(heard).to.include.members(['pointermove', 'mousemove', 'pointerup', 'mouseup']);
  });

  it("the square's own events don't bubble", async () => {
    stubReader('5');
    const { el, square, said } = mount();
    const heard: string[] = [];
    const on = (e: Event) => heard.push(e.type);
    document.body.addEventListener('number-written', on);
    cleanups.push(() => document.body.removeEventListener('number-written', on));
    expect(el.parentNode).to.equal(document.body);
    draw(square, digit(5));
    await wait(1000);
    expect([said, heard]).to.deep.equal([['written 5'], []]);
  });
});
