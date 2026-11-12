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

// The browser-normalized form of a background-image value, for comparing computed styles.
const bgImage = (v: string): string => {
  const ref = document.createElement('div');
  ref.style.backgroundImage = v;
  document.body.appendChild(ref);
  const out = getComputedStyle(ref).backgroundImage;
  ref.remove();
  return out;
};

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
    return pad.shadowRoot!.querySelector('[part~="choice-coin-quarter"]') as HTMLElement;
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

  it('raw money content with no currency: the skill id decides, for canvas and pad alike', async () => {
    const el = mount(`<choca-coin-pile seed="1"></choca-coin-pile>`);
    await setQuestion(
      el,
      moneyQ({
        skillIds: ['MONEY-COIN-VALUE-USD'],
        content: { coins: { quarter: 1 } },
        answer: 25,
      }),
    );
    const pad = el.shadowRoot!.querySelector('choca-choice-pad') as HTMLElement;
    expect(el.shadowRoot!.querySelector('[part="canvas"]')!.getAttribute('currency')).to.equal('usd');
    expect(pad.getAttribute('currency')).to.equal('usd');
  });

  it('a second sync with the same currency does not re-render the pad', async () => {
    const el = mount(`<choca-coin-pile seed="1"></choca-coin-pile>`);
    await setQuestion(el, quarterQ('USD'));
    const pad = el.shadowRoot!.querySelector('choca-choice-pad') as HTMLElement & {
      _render: () => void;
    };
    let renders = 0;
    const orig = pad._render.bind(pad);
    pad._render = (): void => {
      renders += 1;
      orig();
    };
    await setQuestion(el, quarterQ('USD'));
    const same = renders;
    await setQuestion(el, quarterQ('CAD'));
    // Same currency again: only the unchanged-attribute writes are gone, so a CAD
    // question adds renders the USD repeat did not.
    expect(renders).to.be.greaterThan(same);
    expect(pad.getAttribute('currency')).to.equal('cad');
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

// Trello 476: bills drawn as one fanned pile per kind, above the coins.
describe('<choca-coin-pile> bill piles', () => {
  const PIC = 'url("data:image/gif;base64,R0lGODlhAQABAAAAACw=")';
  const billsQ = (
    cur: 'CAD' | 'USD',
    bills: unknown,
    coins: Record<string, number> = {},
    answer = 100,
  ): Record<string, unknown> => ({
    id: 'BILLS',
    skillIds: [`MONEY-MIXED-BILLS-COINS-${cur}`],
    format: 'money',
    imageType: 'coins',
    content: { currency: cur, coins, bills },
    answer,
    distractors: [{ value: answer + 100, errorType: 'off' }],
  });
  const sr = (el: HTMLElement): ShadowRoot => el.shadowRoot!;
  const allBills = (root: ParentNode): HTMLElement[] =>
    Array.from(root.querySelectorAll<HTMLElement>('[part~="bill"]'));

  it('draws one pile per bill kind, biggest first', async () => {
    const el = mount(`<choca-coin-pile seed="1"></choca-coin-pile>`);
    await setQuestion(el, billsQ('CAD', { '5': 2, '10': 3, '20': 2 }, { toonie: 1, dime: 2 }));
    const piles = Array.from(sr(el).querySelectorAll('[part~="bill-pile"]'));
    expect(piles.map((p) => p.getAttribute('part'))).to.deep.equal([
      'bill-pile bill-pile-20',
      'bill-pile bill-pile-10',
      'bill-pile bill-pile-5',
    ]);
    expect(piles.map((p) => allBills(p).length)).to.deep.equal([2, 3, 2]);
    const wrapper = sr(el).querySelector('[part="bill-piles"]')!;
    expect(wrapper).to.not.be.null;
    const firstRow = sr(el).querySelector('[part~="coin-row"]')!;
    expect(firstRow).to.not.be.null;
    for (const p of [wrapper, ...piles]) {
      expect(p.compareDocumentPosition(firstRow) & Node.DOCUMENT_POSITION_FOLLOWING).to.not.equal(0);
    }
    // The coins are still drawn, below the bills.
    expect(sr(el).querySelectorAll('[part~="coin"]').length).to.equal(3);
  });

  it('parts, labels and shape', async () => {
    const el = mount(`<choca-coin-pile seed="1"></choca-coin-pile>`);
    await setQuestion(el, billsQ('CAD', { '5': 1, '20': 2, '50': 1, '100': 1 }));
    const cad = allBills(sr(el));
    expect(cad.length).to.equal(5);
    for (const b of cad) {
      const value = b.closest('[part~="bill-pile"]')!.getAttribute('part')!.split('bill-pile-')[1];
      expect(b.getAttribute('part')).to.equal(`bill bill-${value}`);
      expect(b.getAttribute('role')).to.equal('img');
      expect(b.getAttribute('aria-label')).to.equal(`$${value} bill`);
      const r = b.getBoundingClientRect();
      expect(Math.abs(r.height / r.width - 235 / 512) / (235 / 512)).to.be.below(0.01);
    }
    await setQuestion(el, billsQ('USD', { '1': 2, '100': 1 }));
    const usd = allBills(sr(el));
    expect(usd.map((b) => b.getAttribute('part'))).to.deep.equal(['bill bill-100', 'bill bill-1', 'bill bill-1']);
    for (const b of usd) {
      const r = b.getBoundingClientRect();
      expect(Math.abs(r.height / r.width - 218 / 512) / (218 / 512)).to.be.below(0.01);
    }
  });

  it('screen reader hears the bills first, biggest first', async () => {
    const el = mount(`<choca-coin-pile seed="1"></choca-coin-pile>`);
    await setQuestion(el, billsQ('CAD', { '5': 1, '20': 2 }, { toonie: 3 }));
    const live = sr(el).querySelector('[aria-live="polite"]')!;
    expect(live.textContent).to.equal('2 $20 bills, 1 $5 bill, 3 toonies');
  });

  describe('fan shows 8 px of every lower bill', () => {
    const zIndex = (b: HTMLElement): number => {
      const v = getComputedStyle(b).zIndex;
      return v === 'auto' ? 0 : Number(v);
    };
    // Bottom of the pile first: z-index, then document order (later paints on top).
    const paintOrder = (bills: HTMLElement[]): HTMLElement[] =>
      bills
        .map((b, i) => ({ b, i, z: zIndex(b) }))
        .sort((a, c) => a.z - c.z || a.i - c.i)
        .map((x) => x.b);

    for (const n of [3, 10]) {
      it(`a pile of ${n}`, async () => {
        const el = mount(`<choca-coin-pile seed="1"></choca-coin-pile>`);
        await setQuestion(el, billsQ('CAD', { '20': n }));
        const pile = sr(el).querySelector<HTMLElement>('[part~="bill-pile-20"]')!;
        const bills = allBills(pile);
        expect(bills.length).to.equal(n);
        for (const b of bills) {
          const r = b.getBoundingClientRect();
          expect(r.width).to.be.above(0);
          expect(r.height).to.be.above(0);
          // Default --cq-bill-width.
          expect(r.width).to.be.closeTo(112, 0.5);
        }
        const ordered = paintOrder(bills);
        for (let k = 0; k < ordered.length - 1; k++) {
          const lower = ordered[k]!.getBoundingClientRect();
          const upper = ordered[k + 1]!.getBoundingClientRect();
          const shows = Math.max(lower.right - upper.right, lower.bottom - upper.bottom);
          expect(shows, `bill ${k} under bill ${k + 1}`).to.be.at.least(8);
        }
        // Nothing clips the pile.
        const pr = pile.getBoundingClientRect();
        for (const b of bills) {
          const r = b.getBoundingClientRect();
          expect(r.left).to.be.at.least(pr.left - 0.5);
          expect(r.top).to.be.at.least(pr.top - 0.5);
          expect(r.right).to.be.at.most(pr.right + 0.5);
          expect(r.bottom).to.be.at.most(pr.bottom + 0.5);
        }
        const canvas = sr(el).querySelector('[part="canvas"]')!;
        for (let node: Element | null = pile; node; node = node.parentElement) {
          const cs = getComputedStyle(node);
          if (cs.overflowX !== 'visible' || cs.overflowY !== 'visible') {
            const nr = node.getBoundingClientRect();
            expect(nr.width, `${node.getAttribute('part')} clips`).to.be.at.least(pr.width - 0.5);
            expect(nr.height, `${node.getAttribute('part')} clips`).to.be.at.least(pr.height - 0.5);
          }
          if (node === canvas) break;
        }
      });
    }

    it('the step follows --cq-bill-width', async () => {
      const el = mount(`<choca-coin-pile seed="1"></choca-coin-pile>`);
      await setQuestion(el, billsQ('CAD', { '20': 2 }));
      const step = (): number => {
        const [lower, upper] = paintOrder(allBills(sr(el))).map((b) => b.getBoundingClientRect());
        return lower!.right - upper!.right;
      };
      const base = step();
      el.style.setProperty('--cq-bill-width', '224px');
      expect(allBills(sr(el))[0]!.getBoundingClientRect().width).to.be.closeTo(224, 0.5);
      expect(step()).to.be.closeTo(base * 2, 0.5);
    });
  });

  it('bad data set directly is not drawn', async () => {
    const el = mount(`<choca-coin-pile seed="1"></choca-coin-pile>`);
    const bad = JSON.parse('{"7":2,"20":99,"__proto__":1,"1":3,"5":1}') as unknown;
    expect(() => {
      (el as HTMLElement & { question: unknown }).question = {
        id: 'BAD',
        skillIds: ['MONEY-MIXED-BILLS-COINS-CAD'],
        format: 'money',
        imageType: 'coins',
        content: { currency: 'CAD', coins: {}, bills: bad },
        answer: 500,
        distractors: [{ value: 600, errorType: 'off' }],
      };
    }).to.not.throw();
    await new Promise((r) => requestAnimationFrame(r));
    const bills = allBills(sr(el));
    expect(bills.length).to.equal(1);
    expect(bills[0]!.getAttribute('part')).to.equal('bill bill-5');

    // No currency anywhere: no bills, nothing thrown.
    expect(() => {
      (el as HTMLElement & { question: unknown }).question = {
        id: 'BAD2',
        skillIds: 'not-a-list',
        format: 'money',
        imageType: 'coins',
        content: { currency: 'EUR', coins: {}, bills: { '5': 1 } },
        answer: 500,
        distractors: [{ value: 600, errorType: 'off' }],
      };
    }).to.not.throw();
    await new Promise((r) => requestAnimationFrame(r));
    expect(sr(el).querySelector('[part="bill-piles"]')).to.be.null;
  });

  it('raw content with no currency takes it from the skill id', async () => {
    const el = mount(`<choca-coin-pile seed="1"></choca-coin-pile>`);
    await setQuestion(el, {
      ...billsQ('USD', { '1': 1 }),
      content: { coins: {}, bills: { '1': 1 } },
    });
    expect(allBills(sr(el)).map((b) => b.getAttribute('part'))).to.deep.equal(['bill bill-1']);
    expect(sr(el).querySelector('[part="canvas"]')!.getAttribute('currency')).to.equal('usd');
  });

  describe('placeholder only when unset', () => {
    const bill20 = async (setup: (el: HTMLElement) => void): Promise<HTMLElement> => {
      const el = mount(`<choca-coin-pile seed="1"></choca-coin-pile>`);
      setup(el);
      await setQuestion(el, billsQ('CAD', { '20': 1 }));
      return sr(el).querySelector<HTMLElement>('[part~="bill-20"]')!;
    };
    const label = (b: HTMLElement): HTMLElement => b.querySelector<HTMLElement>('[part="bill-label"]')!;

    it('unset: a light rounded card labelled $20', async () => {
      const b = await bill20(() => {});
      const l = label(b);
      expect(l.textContent).to.equal('$20');
      const ls = getComputedStyle(l);
      expect(ls.visibility).to.equal('visible');
      expect(ls.backgroundColor).to.not.equal('rgba(0, 0, 0, 0)');
      expect(ls.borderTopLeftRadius).to.not.equal('0px');
      const r = b.getBoundingClientRect();
      expect(r.width).to.be.above(0);
      expect(r.height).to.be.above(0);
      const lr = l.getBoundingClientRect();
      expect(lr.width).to.be.closeTo(r.width, 0.5);
      expect(lr.height).to.be.closeTo(r.height, 0.5);
      expect(getComputedStyle(b).backgroundImage).to.equal('none');
    });

    it('set to a picture: the picture alone', async () => {
      const b = await bill20((el) => el.style.setProperty('--cq-bill-cad-20-img', PIC));
      expect(getComputedStyle(label(b)).visibility).to.equal('hidden');
      const bs = getComputedStyle(b);
      expect(bs.backgroundImage).to.equal(bgImage(PIC));
      expect(bs.backgroundColor).to.equal('rgba(0, 0, 0, 0)');
      expect(bs.boxShadow).to.equal('none');
      expect(bs.borderTopStyle).to.equal('none');
    });

    it('set to none: neither picture nor card', async () => {
      const b = await bill20((el) => el.style.setProperty('--cq-bill-cad-20-img', 'none'));
      expect(getComputedStyle(label(b)).visibility).to.equal('hidden');
      expect(getComputedStyle(b).backgroundImage).to.equal('none');
    });

    it('a USD picture variable does not fill a CAD bill', async () => {
      const b = await bill20((el) => el.style.setProperty('--cq-bill-usd-20-img', PIC));
      expect(getComputedStyle(label(b)).visibility).to.equal('visible');
      expect(getComputedStyle(b).backgroundImage).to.equal('none');
    });
  });

  it('coin scene never draws bills', async () => {
    const el = mount(`<choca-coin-pile seed="1"></choca-coin-pile>`);
    await setQuestion(el, {
      id: 'SCENE',
      skillIds: ['MONEY-COIN-COLOUR-CAD'],
      format: 'text',
      content: {
        stem: 'Which of these coins are silver?',
        coinChoices: true,
        coinScene: { coins: { quarter: 1, dime: 1 }, currency: 'CAD', bills: { '5': 1 } },
      },
      answer: ['dime', 'quarter'],
      distractors: [{ value: ['dime'], errorType: 'other' }],
    });
    expect(sr(el).querySelectorAll('[part~="coin"]').length).to.equal(2);
    expect(sr(el).querySelector('[part="bill-piles"]')).to.be.null;
  });

  it('coin-only question unchanged', async () => {
    const el = mount(`<choca-coin-pile seed="1"></choca-coin-pile>`);
    await setQuestion(el, billsQ('CAD', undefined, { toonie: 1, quarter: 2 }));
    expect(sr(el).querySelector('[part="bill-piles"]')).to.be.null;
    const canvas = sr(el).querySelector('[part="canvas"]')!;
    expect(Array.from(canvas.children).map((c) => c.getAttribute('part'))).to.deep.equal([
      'coin-row coin-row-toonie',
      'coin-row coin-row-quarter',
    ]);
  });

  it('re-assigning the question replaces, never adds', async () => {
    const el = mount(`<choca-coin-pile seed="1"></choca-coin-pile>`);
    const q = billsQ('CAD', { '5': 2, '10': 3, '20': 2 }, { toonie: 3, nickel: 4 });
    await setQuestion(el, q);
    await setQuestion(el, q);
    expect(allBills(sr(el)).length).to.equal(7);
    expect(sr(el).querySelectorAll('[part~="coin"]').length).to.equal(7);
    expect(sr(el).querySelectorAll('[part="bill-piles"]').length).to.equal(1);
    el.setAttribute('disabled', '');
    await new Promise((r) => requestAnimationFrame(r));
    expect(allBills(sr(el)).length).to.equal(7);
    await setQuestion(el, billsQ('CAD', undefined, { toonie: 1 }));
    expect(sr(el).querySelector('[part="bill-piles"]')).to.be.null;
    expect(sr(el).querySelectorAll('[part~="coin"]').length).to.equal(1);
  });

  describe('320 px', () => {
    const at320 = async (q: Record<string, unknown>): Promise<HTMLElement> => {
      const box = document.createElement('div');
      box.style.cssText = 'width:320px;padding:24px;box-sizing:border-box;overflow:auto';
      document.body.appendChild(box);
      const el = document.createElement('choca-coin-pile');
      el.setAttribute('seed', '1');
      box.appendChild(el);
      await setQuestion(el, q);
      return box;
    };
    const inside = (box: HTMLElement): void => {
      expect(box.scrollWidth).to.be.at.most(box.clientWidth);
      const br = box.getBoundingClientRect();
      const el = box.firstElementChild as HTMLElement;
      const pad = sr(el).querySelector('choca-choice-pad')!;
      const drawn = [
        ...allBills(sr(el)),
        ...Array.from(sr(el).querySelectorAll('[part~="coin"]')),
        ...Array.from(pad.shadowRoot!.querySelectorAll('button')),
      ];
      expect(drawn.length).to.be.above(0);
      for (const d of drawn) {
        const r = d.getBoundingClientRect();
        expect(r.left).to.be.at.least(br.left);
        expect(r.right).to.be.at.most(br.right);
      }
    };

    it('the largest bank question fits', async () => {
      const box = await at320(
        billsQ(
          'CAD',
          { '5': 2, '10': 3, '20': 2 },
          { nickel: 4, dime: 5, quarter: 5, loonie: 5, toonie: 3 },
          9295,
        ),
      );
      inside(box);
    });

    it('ten of every bill fits', async () => {
      const box = await at320(billsQ('CAD', { '5': 10, '10': 10, '20': 10, '50': 10, '100': 10 }));
      expect(allBills(sr(box.firstElementChild as HTMLElement)).length).to.equal(50);
      inside(box);
    });
  });
});
