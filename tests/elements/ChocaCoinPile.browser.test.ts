import { expect } from '@esm-bundle/chai';
import '../../src/elements/ChocaCoinPile';
import '../../src/elements/ChocaChoicePad';

function mount(html: string): HTMLElement {
  const wrapper = document.createElement('div');
  wrapper.innerHTML = html;
  document.body.appendChild(wrapper);
  return wrapper.firstElementChild as HTMLElement;
}

function setQuestion(el: HTMLElement, q: unknown): Promise<void> {
  (el as HTMLElement & { question: unknown }).question = q;
  return new Promise((r) => requestAnimationFrame(r));
}

const moneyQ = (overrides: Record<string, unknown> = {}): Record<string, unknown> => ({
  id: 'X',
  skillIds: ['MONEY-COIN-VALUE-USD'],
  format: 'money',
  imageType: 'coins',
  content: { coins: { quarter: 1 }, currency: 'USD' },
  answer: 25,
  distractors: [{ value: 20, errorType: 'off-by-nickel' }],
  ...overrides,
});

afterEach(() => {
  document.body.innerHTML = '';
});

describe('<choca-coin-pile> M1 subset', () => {
  it('registers', () => {
    expect(customElements.get('choca-coin-pile')).to.not.be.undefined;
  });

  it('renders one coin element per coin count', async () => {
    const el = mount(`<choca-coin-pile answer-mode="mc" seed="42"></choca-coin-pile>`);
    await setQuestion(el, moneyQ({ content: { coins: { penny: 2, quarter: 1 }, currency: 'USD' }, answer: 27 }));
    const coins = el.shadowRoot!.querySelectorAll('[part~="coin"]');
    expect(coins.length).to.equal(3);
  });

  it('exposes container + canvas parts', async () => {
    const el = mount(`<choca-coin-pile answer-mode="mc" seed="42"></choca-coin-pile>`);
    await setQuestion(el, moneyQ());
    expect(el.shadowRoot!.querySelector('[part="container"]')).to.not.be.null;
    expect(el.shadowRoot!.querySelector('[part="canvas"]')).to.not.be.null;
  });

  it('default <choca-choice-pad> renders inside shadow DOM (R2.4), not light DOM', async () => {
    const el = mount(`<choca-coin-pile answer-mode="mc" seed="42"></choca-coin-pile>`);
    await setQuestion(el, moneyQ());
    // No light-DOM children — coin pile must NOT have appended the choice pad to itself
    expect(el.children.length).to.equal(0);
    // Choice pad lives in shadow DOM
    expect(el.shadowRoot!.querySelector('choca-choice-pad')).to.not.be.null;
  });

  it('emits answered with correct=true for right choice', async () => {
    const el = mount(`<choca-coin-pile answer-mode="mc" seed="42"></choca-coin-pile>`);
    await setQuestion(el, moneyQ());
    let captured: { correct?: boolean; studentAnswer?: number } | null = null;
    el.addEventListener('answered', (e) => {
      captured = (e as CustomEvent).detail;
    });
    const pad = el.shadowRoot!.querySelector('choca-choice-pad') as HTMLElement;
    const correctBtn = pad.shadowRoot!.querySelector('[part~="choice-correct"]') as HTMLButtonElement;
    correctBtn.click();
    await new Promise((r) => requestAnimationFrame(r));
    expect(captured).to.not.be.null;
    expect(captured!.correct).to.equal(true);
    expect(captured!.studentAnswer).to.equal(25);
  });

  it('emits answered with distractorMatched on wrong choice', async () => {
    const el = mount(`<choca-coin-pile answer-mode="mc" seed="42"></choca-coin-pile>`);
    await setQuestion(el, moneyQ());
    let captured: { correct?: boolean; distractorMatched?: unknown } | null = null;
    el.addEventListener('answered', (e) => {
      captured = (e as CustomEvent).detail;
    });
    const pad = el.shadowRoot!.querySelector('choca-choice-pad') as HTMLElement;
    const buttons = pad.shadowRoot!.querySelectorAll('button');
    const wrong = Array.from(buttons).find(
      (b) => !b.getAttribute('part')!.includes('choice-correct'),
    ) as HTMLButtonElement;
    wrong.click();
    await new Promise((r) => requestAnimationFrame(r));
    expect(captured!.correct).to.equal(false);
    expect(captured!.distractorMatched).to.deep.include({ value: 20, errorType: 'off-by-nickel' });
  });

  it('seed attribute plumbed to buildChoicePool (R2.5) — same seed → same order', async () => {
    const elA = mount(`<choca-coin-pile answer-mode="mc" seed="42"></choca-coin-pile>`);
    await setQuestion(elA, moneyQ({ distractors: [
      { value: 20, errorType: 'a' },
      { value: 30, errorType: 'b' },
      { value: 26, errorType: 'c' },
    ] }));
    const padA = elA.shadowRoot!.querySelector('choca-choice-pad') as HTMLElement;
    const orderA = Array.from(padA.shadowRoot!.querySelectorAll('button')).map((b) => b.textContent);

    const elB = mount(`<choca-coin-pile answer-mode="mc" seed="42"></choca-coin-pile>`);
    await setQuestion(elB, moneyQ({ distractors: [
      { value: 20, errorType: 'a' },
      { value: 30, errorType: 'b' },
      { value: 26, errorType: 'c' },
    ] }));
    const padB = elB.shadowRoot!.querySelector('choca-choice-pad') as HTMLElement;
    const orderB = Array.from(padB.shadowRoot!.querySelectorAll('button')).map((b) => b.textContent);

    expect(orderA).to.deep.equal(orderB);
  });

  it('container has role=group', async () => {
    const el = mount(`<choca-coin-pile answer-mode="mc" seed="42"></choca-coin-pile>`);
    await setQuestion(el, moneyQ());
    const container = el.shadowRoot!.querySelector('[part="container"]') as HTMLElement;
    expect(container.getAttribute('role')).to.equal('group');
  });

  it('after answer, choice pad gets disabled', async () => {
    const el = mount(`<choca-coin-pile answer-mode="mc" seed="42"></choca-coin-pile>`);
    await setQuestion(el, moneyQ());
    const pad = el.shadowRoot!.querySelector('choca-choice-pad') as HTMLElement;
    const correctBtn = pad.shadowRoot!.querySelector('[part~="choice-correct"]') as HTMLButtonElement;
    correctBtn.click();
    await new Promise((r) => requestAnimationFrame(r));
    expect(pad.hasAttribute('disabled')).to.equal(true);
  });
});

describe('<choca-coin-pile> M2 a11y', () => {
  it('aria-live region announces coin count via formatCoinCountForScreenReader', async () => {
    const el = mount(`<choca-coin-pile answer-mode="mc" seed="42"></choca-coin-pile>`);
    await setQuestion(el, moneyQ({ content: { coins: { quarter: 2, dime: 1 }, currency: 'USD' }, answer: 60 }));
    const live = el.shadowRoot!.querySelector('[aria-live="polite"]') as HTMLElement;
    expect(live).to.not.be.null;
    expect(live.textContent ?? '').to.contain('2 quarters');
    expect(live.textContent ?? '').to.contain('1 dime');
  });

  it('container has aria-label with prompt', async () => {
    const el = mount(`<choca-coin-pile answer-mode="mc" seed="42"></choca-coin-pile>`);
    await setQuestion(el, moneyQ());
    const container = el.shadowRoot!.querySelector('[part="container"]') as HTMLElement;
    const label = container.getAttribute('aria-label') ?? '';
    expect(label).to.contain('Question');
  });

  it('XSS hardening — malicious prompt does not inject HTML elements', async () => {
    const el = mount(`<choca-coin-pile answer-mode="mc" seed="42"></choca-coin-pile>`);
    (el as HTMLElement & { prompt: string }).prompt = '<img src=x onerror="window.__pwned=true">';
    await setQuestion(el, moneyQ());
    expect(el.shadowRoot!.querySelector('img')).to.be.null;
    expect((window as unknown as { __pwned?: boolean }).__pwned).to.be.undefined;
  });

  it('seed determinism — same seed across 3 mounts produces same order', async () => {
    const orders: string[][] = [];
    for (let i = 0; i < 3; i++) {
      const el = mount(`<choca-coin-pile answer-mode="mc" seed="42"></choca-coin-pile>`);
      await setQuestion(el, moneyQ({
        distractors: [
          { value: 20, errorType: 'a' },
          { value: 30, errorType: 'b' },
          { value: 26, errorType: 'c' },
          { value: 28, errorType: 'd' },
        ],
      }));
      const pad = el.shadowRoot!.querySelector('choca-choice-pad') as HTMLElement;
      const order = Array.from(pad.shadowRoot!.querySelectorAll('button')).map((b) => b.textContent ?? '');
      orders.push(order);
    }
    expect(orders[0]).to.deep.equal(orders[1]);
    expect(orders[1]).to.deep.equal(orders[2]);
  });
});

// Trello 476/475: per-currency coin pictures, and no gold under a picture.
describe('<choca-coin-pile> per-currency coin pictures', () => {
  const A = 'url("data:image/gif;base64,R0lGODlhAQABAAAAACw=")';
  const B = 'url("data:image/gif;base64,R0lGODlhAgACAAAAACw=")';
  const bgImage = (v: string): string => {
    const ref = document.createElement('div');
    ref.style.backgroundImage = v;
    document.body.appendChild(ref);
    const out = getComputedStyle(ref).backgroundImage;
    ref.remove();
    return out;
  };
  const GOLD = 'linear-gradient(#d4af37, #d4af37)';
  const TRANSPARENT = 'linear-gradient(transparent, transparent)';
  const coin = (el: HTMLElement, name: string): HTMLElement =>
    el.shadowRoot!.querySelector(`[part~="coin-${name}"]`) as HTMLElement;
  const quarterQ = (cur: 'USD' | 'CAD'): Record<string, unknown> =>
    moneyQ({
      skillIds: [`MONEY-COIN-VALUE-${cur}`],
      content: { coins: { quarter: 1 }, currency: cur },
    });
  const sceneQ = (cur: 'USD' | 'CAD'): Record<string, unknown> => ({
    id: 'SCENE',
    skillIds: [`MONEY-COIN-ID-${cur}`],
    format: 'text',
    content: {
      stem: 'Which coins are silver?',
      coinChoices: true,
      coinScene: { coins: { quarter: 1 }, currency: cur },
    },
    answer: ['quarter'],
    distractors: [{ value: ['dime'], errorType: 'other' }],
  });
  const padCoin = (el: HTMLElement): HTMLElement => {
    const pad = el.shadowRoot!.querySelector('choca-choice-pad') as HTMLElement;
    return pad.shadowRoot!.querySelector('[part~="choice-coin"]') as HTMLElement;
  };

  it('per-currency coin picture wins over the old name', async () => {
    const el = mount(`<choca-coin-pile seed="1"></choca-coin-pile>`);
    el.style.setProperty('--cq-coin-quarter-img', A);
    el.style.setProperty('--cq-coin-usd-quarter-img', B);
    await setQuestion(el, quarterQ('USD'));
    expect(getComputedStyle(coin(el, 'quarter')).backgroundImage).to.equal(bgImage(B));
    await setQuestion(el, quarterQ('CAD'));
    expect(getComputedStyle(coin(el, 'quarter')).backgroundImage).to.equal(bgImage(A));
  });

  it('old name alone still works', async () => {
    const el = mount(`<choca-coin-pile seed="1"></choca-coin-pile>`);
    el.style.setProperty('--cq-coin-loonie-img', A);
    await setQuestion(
      el,
      moneyQ({
        skillIds: ['MONEY-COIN-VALUE-CAD'],
        content: { coins: { loonie: 1 }, currency: 'CAD' },
        answer: 1,
      }),
    );
    expect(getComputedStyle(coin(el, 'loonie')).backgroundImage).to.equal(bgImage(A));
  });

  it('USD then CAD on the same element switches the quarter, in the canvas and the pad', async () => {
    const el = mount(`<choca-coin-pile seed="1"></choca-coin-pile>`);
    el.style.setProperty('--cq-coin-usd-quarter-img', B);
    el.style.setProperty('--cq-coin-cad-quarter-img', A);
    await setQuestion(el, quarterQ('USD'));
    expect(getComputedStyle(coin(el, 'quarter')).backgroundImage).to.equal(bgImage(B));
    await setQuestion(el, quarterQ('CAD'));
    expect(getComputedStyle(coin(el, 'quarter')).backgroundImage).to.equal(bgImage(A));

    await setQuestion(el, sceneQ('USD'));
    expect(getComputedStyle(padCoin(el)).backgroundImage).to.equal(bgImage(B));
    await setQuestion(el, sceneQ('CAD'));
    expect(getComputedStyle(padCoin(el)).backgroundImage).to.equal(bgImage(A));
  });

  describe('gold only when unset', () => {
    const cases: [string, (el: HTMLElement) => void, string][] = [
      ['no variable', () => {}, GOLD],
      ['none', (el) => el.style.setProperty('--cq-coin-quarter-img', 'none'), 'none'],
      [
        'transparent fallback',
        (el) => el.style.setProperty('--cq-coin-fallback-bg', 'transparent'),
        TRANSPARENT,
      ],
    ];
    for (const [name, setup, expected] of cases) {
      it(`${name}: canvas coin and pad coin`, async () => {
        const el = mount(`<choca-coin-pile seed="1"></choca-coin-pile>`);
        setup(el);
        await setQuestion(el, quarterQ('USD'));
        expect(getComputedStyle(coin(el, 'quarter')).backgroundImage).to.equal(bgImage(expected));
        await setQuestion(el, sceneQ('CAD'));
        expect(getComputedStyle(padCoin(el)).backgroundImage).to.equal(bgImage(expected));
      });
    }

    it('picture set: exactly the picture, nothing painted under it', async () => {
      const el = mount(`<choca-coin-pile seed="1"></choca-coin-pile>`);
      el.style.setProperty('--cq-coin-usd-quarter-img', A);
      await setQuestion(el, quarterQ('USD'));
      const cs = getComputedStyle(coin(el, 'quarter'));
      expect(cs.backgroundImage).to.equal(bgImage(A));
      expect(cs.backgroundColor).to.equal('rgba(0, 0, 0, 0)');
      await setQuestion(el, sceneQ('USD'));
      const ps = getComputedStyle(padCoin(el));
      expect(ps.backgroundImage).to.equal(bgImage(A));
      expect(ps.backgroundColor).to.equal('rgba(0, 0, 0, 0)');
    });
  });

  it('marks the canvas and the pad with the currency', async () => {
    const el = mount(`<choca-coin-pile seed="1"></choca-coin-pile>`);
    await setQuestion(el, quarterQ('USD'));
    const canvas = el.shadowRoot!.querySelector('[part="canvas"]')!;
    expect(canvas.getAttribute('currency')).to.equal('usd');
    await setQuestion(el, sceneQ('CAD'));
    expect(canvas.getAttribute('currency')).to.equal('cad');
    const pad = el.shadowRoot!.querySelector('choca-choice-pad')!;
    expect(pad.getAttribute('currency')).to.equal('cad');
  });

  it('drops a stale currency when the next question has none', async () => {
    const el = mount(`<choca-coin-pile seed="1"></choca-coin-pile>`);
    await setQuestion(el, quarterQ('USD'));
    const canvas = el.shadowRoot!.querySelector('[part="canvas"]')!;
    const pad = el.shadowRoot!.querySelector('choca-choice-pad')!;
    expect(canvas.getAttribute('currency')).to.equal('usd');
    expect(pad.getAttribute('currency')).to.equal('usd');
    await setQuestion(el, {
      id: 'NOCUR',
      skillIds: ['MONEY-COIN-ID-CAD'],
      format: 'text',
      content: { stem: 'Which coin?', coinScene: { coins: { quarter: 1 } } },
      answer: 'quarter',
      distractors: [{ value: 'dime', errorType: 'other' }],
    });
    expect(canvas.getAttribute('currency')).to.equal(null);
    expect(pad.getAttribute('currency')).to.equal(null);
  });
});
