import { expect } from '@esm-bundle/chai';
import '../../src/elements/ChocablocQuestion';
import { normalizeQuestion } from '../../src/helpers/normalizer';
import { digit, draw, squareOf } from './support/pen';

function mount(html: string): HTMLElement {
  const wrapper = document.createElement('div');
  wrapper.innerHTML = html;
  document.body.appendChild(wrapper);
  return wrapper.firstElementChild as HTMLElement;
}

afterEach(() => {
  const pad = customElements.get('choca-stack-pad') as unknown as { mode: string } | undefined;
  if (pad) pad.mode = 'tap'; // the pad remembers Write for the life of the page
  document.body.innerHTML = '';
});

describe('<chocabloc-question> M1 subset', () => {
  it('registers', () => {
    expect(customElements.get('chocabloc-question')).to.not.be.undefined;
  });

  it('dispatches to <choca-coin-pile> for money format', async () => {
    const el = mount(`<chocabloc-question seed="42"></chocabloc-question>`);
    (el as HTMLElement & { question: unknown }).question = {
      id: 'X',
      skillIds: ['MONEY-COIN-VALUE-USD'],
      format: 'money',
      imageType: 'coins',
      content: { coins: { quarter: 1 }, currency: 'USD' },
      answer: 25,
      distractors: [],
    };
    await new Promise((r) => requestAnimationFrame(r));
    const inner = el.shadowRoot!.querySelector('choca-coin-pile');
    expect(inner).to.not.be.null;
  });

  it('renders text-only fallback for text format', async () => {
    const el = mount(`<chocabloc-question></chocabloc-question>`);
    (el as HTMLElement & { question: unknown }).question = {
      id: 'X',
      skillIds: ['MISC'],
      format: 'text',
      content: { stem: 'What is the capital of France?' },
      answer: 'Paris',
      distractors: [],
    };
    await new Promise((r) => requestAnimationFrame(r));
    const text = el.shadowRoot!.textContent ?? '';
    expect(text).to.contain('What is the capital');
  });

  it('forwards answered event from inner renderer', async () => {
    const el = mount(`<chocabloc-question seed="42"></chocabloc-question>`);
    (el as HTMLElement & { question: unknown }).question = {
      id: 'X',
      skillIds: ['MONEY-COIN-VALUE-USD'],
      format: 'money',
      imageType: 'coins',
      content: { coins: { quarter: 1 }, currency: 'USD' },
      answer: 25,
      distractors: [{ value: 20, errorType: 'off-by-nickel' }],
    };
    await new Promise((r) => requestAnimationFrame(r));
    let captured: unknown = null;
    el.addEventListener('answered', (e) => {
      captured = (e as CustomEvent).detail;
    });
    const inner = el.shadowRoot!.querySelector('choca-coin-pile') as HTMLElement;
    const pad = inner.shadowRoot!.querySelector('choca-choice-pad') as HTMLElement;
    const correctBtn = pad.shadowRoot!.querySelector('[part~="choice-correct"]') as HTMLButtonElement;
    correctBtn.click();
    await new Promise((r) => requestAnimationFrame(r));
    expect(captured).to.not.be.null;
  });
});

describe('<chocabloc-question> M2 hardening', () => {
  it('XSS hardening — malicious text-only stem does not inject HTML', async () => {
    const el = mount(`<chocabloc-question></chocabloc-question>`);
    (el as HTMLElement & { question: unknown }).question = {
      id: 'X',
      skillIds: ['MISC'],
      format: 'text',
      content: { stem: '<img src=x onerror="window.__pwned2=true">' },
      answer: 'whatever',
      distractors: [],
    };
    await new Promise((r) => requestAnimationFrame(r));
    expect(el.shadowRoot!.querySelector('img')).to.be.null;
    expect((window as unknown as { __pwned2?: boolean }).__pwned2).to.be.undefined;
  });

  it('forwards rendered event from inner', async () => {
    const el = mount(`<chocabloc-question seed="42"></chocabloc-question>`);
    let rendered = 0;
    el.addEventListener('rendered', () => rendered++);
    (el as HTMLElement & { question: unknown }).question = {
      id: 'X',
      skillIds: ['MONEY-COIN-VALUE-USD'],
      format: 'money',
      imageType: 'coins',
      content: { coins: { quarter: 1 }, currency: 'USD' },
      answer: 25,
      distractors: [],
    };
    await new Promise((r) => requestAnimationFrame(r));
    expect(rendered).to.be.greaterThan(0);
  });
});

describe('<chocabloc-question> dispatcher routing', () => {
  it('dispatches to choca-canvas-question for geometry_attributes format', async () => {
    const el = mount(`<chocabloc-question seed="42"></chocabloc-question>`);
    (el as HTMLElement & { question: unknown }).question = {
      id: 'GEOM-2D-ATTRIBUTES-1',
      skillIds: ['GEOM-2D-ATTRIBUTES'],
      format: 'geometry_attributes',
      imageType: 'shape_2d',
      content: { attribute: 'no sides and no corners' },
      answer: 'circle',
      distractors: [{ value: 'triangle', errorType: 'wrong-classification' }],
    };
    await new Promise((r) => requestAnimationFrame(r));
    const inner = el.shadowRoot!.querySelector('choca-canvas-question');
    expect(inner).to.not.be.null;
  });

  it('dispatches to choca-table-question for money_budget_adjust format', async () => {
    const el = mount(`<chocabloc-question seed="42"></chocabloc-question>`);
    (el as HTMLElement & { question: unknown }).question = {
      id: 'MONEY-BUDGET-ADJUST-1',
      skillIds: ['MONEY-BUDGET-ADJUST'],
      format: 'money_budget_adjust',
      imageType: 'table',
      content: {
        currency: 'CAD',
        solve_for: 'entertainment',
        answer_cents: 100,
        change_event: { type: 'income_drop', new_income_cents: 1135 },
        original_rows: [
          { category: 'utilities', amount_cents: 185 },
          { category: 'entertainment', amount_cents: 300 },
          { category: 'rent', amount_cents: 850 },
        ],
        original_income_cents: 1335,
      },
      answer: 100,
      distractors: [{ value: 300, errorType: 'unchanged-original' }],
    };
    await new Promise((r) => requestAnimationFrame(r));
    const inner = el.shadowRoot!.querySelector('choca-table-question');
    expect(inner).to.not.be.null;
  });

  it('dispatches to choca-pattern-question for pattern format', async () => {
    const el = mount(`<chocabloc-question seed="42"></chocabloc-question>`);
    (el as HTMLElement & { question: unknown }).question = {
      id: 'PATTERN-1',
      skillIds: ['PATTERN-REPEATING-SIMPLE'],
      format: 'pattern',
      imageType: 'pattern_visual',
      content: { sequence: ['A', 'B', 'A', 'B'] },
      answer: 'A',
      distractors: [{ value: 'B', errorType: 'wrong-element' }],
    };
    await new Promise((r) => requestAnimationFrame(r));
    const inner = el.shadowRoot!.querySelector('choca-pattern-question');
    expect(inner).to.not.be.null;
  });

  it('dispatches to choca-number-line-question for multiplication + number_line', async () => {
    const el = mount(`<chocabloc-question seed="42"></chocabloc-question>`);
    (el as HTMLElement & { question: unknown }).question = {
      id: 'MULT-NL-1',
      skillIds: ['INT-MULT-NUMBER-LINE'],
      format: 'multiplication',
      imageType: 'number_line',
      content: { operands: [3, 4] },
      answer: 12,
      distractors: [{ value: 11, errorType: 'off-by-1' }],
    };
    await new Promise((r) => requestAnimationFrame(r));
    const inner = el.shadowRoot!.querySelector('choca-number-line-question');
    expect(inner).to.not.be.null;
  });

  const canvasQuestion = {
    id: 'GEOM-2D-ATTRIBUTES-1',
    skillIds: ['GEOM-2D-ATTRIBUTES'],
    format: 'geometry_attributes',
    imageType: 'shape_2d',
    content: { attribute: 'no sides and no corners' },
    answer: 'circle',
    distractors: [{ value: 'triangle', errorType: 'wrong-classification' }],
  };

  it('re-exports its renderer parts so a page ::part theme reaches them', async () => {
    const style = document.createElement('style');
    style.textContent = 'chocabloc-question::part(prompt) { color: rgb(1, 2, 3); }';
    document.head.appendChild(style);
    try {
      const el = mount(`<chocabloc-question seed="7"></chocabloc-question>`);
      (el as HTMLElement & { question: unknown }).question = canvasQuestion;
      await new Promise((r) => requestAnimationFrame(r));
      const inner = el.shadowRoot!.querySelector('choca-canvas-question') as HTMLElement;
      expect(inner.getAttribute('exportparts')).to.equal('container,prompt,canvas,choices');
      const prompt = inner.shadowRoot!.querySelector('[part="prompt"]') as HTMLElement;
      expect(getComputedStyle(prompt).color).to.equal('rgb(1, 2, 3)');
    } finally {
      style.remove();
    }
  });

  it('re-exports parts on the money renderer too', async () => {
    const el = mount(`<chocabloc-question seed="42"></chocabloc-question>`);
    (el as HTMLElement & { question: unknown }).question = {
      id: 'X',
      skillIds: ['MONEY-COIN-VALUE-USD'],
      format: 'money',
      imageType: 'coins',
      content: { coins: { quarter: 1 }, currency: 'USD' },
      answer: 25,
      distractors: [],
    };
    await new Promise((r) => requestAnimationFrame(r));
    const inner = el.shadowRoot!.querySelector('choca-coin-pile') as HTMLElement;
    expect(inner.getAttribute('exportparts')).to.equal('container,prompt,canvas,choices');
  });
});

describe('<chocabloc-question> text question with a coin scene', () => {
  const sceneQ = () => ({
    id: 'COIN-SIZE-1',
    skillIds: ['MONEY-COIN-ID-CAD'],
    format: 'text',
    content: {
      stem: 'Which of these coins is the largest?',
      coinScene: { coins: { dime: 1, loonie: 1, quarter: 1 }, currency: 'CAD' },
    },
    answer: 'loonie',
    distractors: [
      { value: 'dime', errorType: 'other-coin-in-scene' },
      { value: 'quarter', errorType: 'other-coin-in-scene' },
    ],
  });

  async function mountScene(): Promise<{ el: HTMLElement; pile: HTMLElement }> {
    const el = mount(`<chocabloc-question seed="42"></chocabloc-question>`);
    (el as HTMLElement & { question: unknown }).question = sceneQ();
    await new Promise((r) => requestAnimationFrame(r));
    const pile = el.shadowRoot!.querySelector('choca-coin-pile') as HTMLElement;
    return { el, pile };
  }

  it('renders the coins through <choca-coin-pile>', async () => {
    const { pile } = await mountScene();
    expect(pile).to.not.be.null;
    const coins = pile.shadowRoot!.querySelectorAll('[part~="coin"]');
    expect(coins.length).to.equal(3);
    expect(pile.shadowRoot!.querySelector('[part~="coin-loonie"]')).to.not.be.null;
  });

  it('uses the stem as the prompt and plain coin names as choice labels', async () => {
    const { pile } = await mountScene();
    const prompt = pile.shadowRoot!.querySelector('[part="prompt"]') as HTMLElement;
    expect(prompt.textContent).to.equal('Which of these coins is the largest?');
    const pad = pile.shadowRoot!.querySelector('choca-choice-pad') as HTMLElement;
    const correct = pad.shadowRoot!.querySelector('[part~="choice-correct"]') as HTMLElement;
    expect(correct.textContent).to.equal('loonie');
  });

  it('does not name the coins to assistive tech (that would give the answer away)', async () => {
    const { pile } = await mountScene();
    const labels = Array.from(pile.shadowRoot!.querySelectorAll('[part~="coin"]'))
      .map((c) => c.getAttribute('aria-label'));
    expect(labels).to.deep.equal(['coin', 'coin', 'coin']);
    const live = pile.shadowRoot!.querySelector('[aria-live="polite"]') as HTMLElement;
    expect(live.textContent).to.not.contain('loonie');
  });

  it('validates as a text question (string answer)', async () => {
    const { el, pile } = await mountScene();
    let captured: { correct?: boolean; studentAnswer?: unknown } | null = null;
    el.addEventListener('answered', (e) => { captured = (e as CustomEvent).detail; });
    const pad = pile.shadowRoot!.querySelector('choca-choice-pad') as HTMLElement;
    (pad.shadowRoot!.querySelector('[part~="choice-correct"]') as HTMLButtonElement).click();
    await new Promise((r) => setTimeout(r, 50));
    expect(captured!.correct).to.equal(true);
    expect(captured!.studentAnswer).to.equal('loonie');
  });

  // Platform wire rows (serializeQuestionForGame output; token replaced).
  it('draws coin-set answers as coins (Trello 312: "Which of these coins are gold?")', async () => {
    const el = mount(`<chocabloc-question seed="7"></chocabloc-question>`);
    (el as HTMLElement & { question: unknown }).question = normalizeQuestion({
      id: 'MONEY-COIN-COLOUR-CAD-identify-gold-dime-loonie-quarter-toonie',
      skillIds: ['MONEY-COIN-COLOUR-CAD'],
      content: { coins: ['quarter', 'loonie', 'dime', 'toonie'], attribute: 'colour', operation: 'money_coin_colour' },
      format: 'money_coin_colour', imageType: 'coins', difficulty: 'medium',
      questionText: 'Which of these coins are gold?',
      choices: [{ value: 'loonie,quarter,toonie' }, { value: 'loonie,toonie' }, { value: 'loonie' }, { value: 'dime,quarter,toonie' }],
      answerToken: 'token',
    });
    await new Promise((r) => requestAnimationFrame(r));
    const pile = el.shadowRoot!.querySelector('choca-coin-pile') as HTMLElement;
    expect(pile.shadowRoot!.querySelectorAll('[part~="coin"]').length).to.equal(4);
    const pad = pile.shadowRoot!.querySelector('choca-choice-pad') as HTMLElement;
    const buttons = Array.from(pad.shadowRoot!.querySelectorAll('button'));
    expect(buttons.length).to.equal(4);
    for (const btn of buttons) {
      expect(btn.textContent).to.equal('');
      expect(btn.querySelectorAll('[part~="choice-coin"]').length).to.be.greaterThan(0);
    }
  });

  it('draws the coins of a choices-only money_count_mixed question', async () => {
    const el = mount(`<chocabloc-question seed="7"></chocabloc-question>`);
    (el as HTMLElement & { question: unknown }).question = normalizeQuestion({
      id: 'MONEY-COIN-VALUE-CAD-5n-5d-4q-2l-3t',
      skillIds: ['MONEY-COIN-VALUE-CAD'],
      content: { coins: { dime: 5, loonie: 2, nickel: 5, toonie: 3, quarter: 4 }, operation: 'money_count_mixed' },
      format: 'money_count_mixed', imageType: 'coins', difficulty: 'hard',
      questionText: '5 nickels + 5 dimes + 4 quarters + 2 loonies + 3 toonies = ?',
      choices: [{ value: '985' }, { value: '974' }, { value: '980' }, { value: '975' }],
      answerToken: 'token',
    });
    await new Promise((r) => requestAnimationFrame(r));
    const pile = el.shadowRoot!.querySelector('choca-coin-pile') as HTMLElement;
    expect(pile).to.not.be.null;
    expect(pile.shadowRoot!.querySelectorAll('[part~="coin"]').length).to.equal(19);
    const pad = pile.shadowRoot!.querySelector('choca-choice-pad') as HTMLElement;
    const labels = Array.from(pad.shadowRoot!.querySelectorAll('button')).map((b) => b.textContent);
    expect(labels).to.include('CA$9.75');
  });

  it('keeps single-name answers as text in a scene', async () => {
    const { pile } = await mountScene();
    const pad = pile.shadowRoot!.querySelector('choca-choice-pad') as HTMLElement;
    expect(pad.shadowRoot!.querySelectorAll('[part~="choice-coin"]').length).to.equal(0);
  });

  it('text question without a coin scene keeps the plain fallback', async () => {
    const el = mount(`<chocabloc-question></chocabloc-question>`);
    const q = sceneQ();
    (el as HTMLElement & { question: unknown }).question = { ...q, content: { stem: q.content.stem } };
    await new Promise((r) => requestAnimationFrame(r));
    expect(el.shadowRoot!.querySelector('choca-coin-pile')).to.be.null;
  });
});

describe('<chocabloc-question> text-format stem contrast', () => {
  // Regression: a text-format (choices-only, no visual) stem rendered via
  // buildFallback did not pin a text color, so inside a host "Try Again" modal
  // that set a light `color` on its content the stem inherited it and became
  // invisible — while the choice pad (its own shadow root pins --cq-text) stayed
  // readable. Every sibling format element pins `color: var(--cq-text, #222)`;
  // the text path must too.
  it('pins prompt color so it does not inherit a light ancestor color', async () => {
    const wrapper = document.createElement('div');
    // Simulate a modal whose content color is near-white.
    wrapper.style.color = 'rgb(255, 255, 255)';
    const el = document.createElement('chocabloc-question') as HTMLElement & { question: unknown };
    wrapper.appendChild(el);
    document.body.appendChild(wrapper);
    el.question = {
      id: 'CMP-1',
      skillIds: ['COMPARE-NUMBERS-WITHIN-1000'],
      format: 'text',
      content: { stem: 'Compare: 108 □ 105 (use <, >, or =)' },
      answer: '>',
      distractors: [{ value: '<', errorType: 'reversed' }],
    };
    await new Promise((r) => requestAnimationFrame(r));
    const prompt = el.shadowRoot!.querySelector('[part="prompt"]') as HTMLElement;
    expect(prompt).to.not.be.null;
    expect(getComputedStyle(prompt).color).to.equal('rgb(34, 34, 34)');
  });

  it('lets a host override the pinned color via --cq-text', async () => {
    const el = mount(`<chocabloc-question style="--cq-text: rgb(10, 20, 30)"></chocabloc-question>`);
    (el as HTMLElement & { question: unknown }).question = {
      id: 'CMP-2',
      skillIds: ['COMPARE-NUMBERS-WITHIN-1000'],
      format: 'text',
      content: { stem: 'Compare: 4 □ 7' },
      answer: '<',
      distractors: [{ value: '>', errorType: 'reversed' }],
    };
    await new Promise((r) => requestAnimationFrame(r));
    const prompt = el.shadowRoot!.querySelector('[part="prompt"]') as HTMLElement;
    expect(getComputedStyle(prompt).color).to.equal('rgb(10, 20, 30)');
  });
});

type QuestionEl = HTMLElement & { question: unknown };
type Board = HTMLElement & { strokeCount: number; setMathExpression(expr: string): void; hasMathTemplate: boolean };

const textQ = (id: string, stem: string) => ({
  id, skillIds: ['MISC'], format: 'text', content: { stem }, answer: '8', distractors: [{ value: '9', errorType: 'x' }],
});

/** A choices-only bank row, as the platform sends it. */
const bankRow = (questionText: string, id = 'q1') => normalizeQuestion({
  id, skillIds: ['INT-DIV'], format: 'division', difficulty: 'medium', questionText,
  content: { operands: [847, 6], operation: 'division' },
  choices: [{ value: '141 R1' }, { value: '140 R7' }, { value: '141' }, { value: '14 R1' }], answerToken: 'token',
});

const board = (el: HTMLElement) => el.shadowRoot!.querySelector<Board>('choca-whiteboard');
const toolButton = (el: HTMLElement) => el.shadowRoot!.querySelector('choca-toolbar')!
  .shadowRoot!.querySelector<HTMLButtonElement>('[part~="tool-btn-whiteboard"]')!;
const isShown = (e: Element | null | undefined) => !!e && e.getClientRects().length > 0;
const settle = () => new Promise((r) => setTimeout(r, 60));

async function until(ready: () => unknown): Promise<void> {
  for (let i = 0; i < 100 && !ready(); i++) await new Promise((r) => setTimeout(r, 10));
  expect(!!ready()).to.equal(true);
}

async function openBoard(el: HTMLElement): Promise<Board> {
  toolButton(el).click();
  await until(() => isShown(board(el)));
  return board(el)!;
}

function drawStroke(wb: Board): void {
  const canvas = wb.shadowRoot!.querySelector('canvas')!;
  for (const [type, at] of [['pointerdown', 10], ['pointermove', 50], ['pointerup', 50]] as const) {
    canvas.dispatchEvent(new PointerEvent(type, { clientX: at, clientY: at, bubbles: true }));
  }
}

describe('<chocabloc-question> open tools', () => {
  async function mountOpen(question: unknown): Promise<{ el: QuestionEl; wb: Board }> {
    const el = mount('<chocabloc-question whiteboard seed="1"></chocabloc-question>') as QuestionEl;
    el.question = question;
    const wb = await openBoard(el);
    drawStroke(wb);
    expect(wb.strokeCount).to.equal(1);
    return { el, wb };
  }

  it('an open whiteboard stays open when the question redraws', async () => {
    const { el, wb } = await mountOpen(textQ('A', '3 + 5'));
    // Taking it out of the page, even to put it back at once, drops focus and restarts what is in it.
    const taken: Node[] = [];
    const watcher = new MutationObserver((all) => all.forEach((m) => taken.push(...m.removedNodes)));
    watcher.observe(el.shadowRoot!, { childList: true, subtree: true });
    el.setAttribute('answer-mode', 'review');
    el.setAttribute('student-answer', '9');
    await settle();
    watcher.disconnect();
    expect(taken.length).to.be.greaterThan(0);
    expect(taken.some((n) => n.contains(wb))).to.equal(false);
    expect(board(el)).to.equal(wb);
    expect(isShown(wb)).to.equal(true);
    expect(toolButton(el).getAttribute('aria-pressed')).to.equal('true');
    expect(wb.strokeCount).to.equal(1);
    expect(el.shadowRoot!.querySelectorAll('choca-choice-pad')).to.have.length(1);
  });

  it('setting the same question again keeps the work', async () => {
    const { el, wb } = await mountOpen(textQ('A', '3 + 5'));
    el.question = textQ('A', '3 + 5');
    await settle();
    expect(isShown(wb)).to.equal(true);
    expect(toolButton(el).getAttribute('aria-pressed')).to.equal('true');
    expect(wb.strokeCount).to.equal(1);
    let detail: { toolsUsed?: string[] } = {};
    el.addEventListener('answered', (e) => { detail = (e as CustomEvent).detail; });
    el.shadowRoot!.querySelector('choca-choice-pad')!.shadowRoot!.querySelector('button')!.click();
    await settle();
    expect(detail.toolsUsed).to.deep.equal(['whiteboard']);
  });

  it('a new question starts clean', async () => {
    for (const next of [textQ('B', '3 + 5'), textQ('A', '5 + 3')]) {
      const { el, wb } = await mountOpen(textQ('A', '3 + 5'));
      el.question = next;
      await settle();
      expect(isShown(board(el))).to.equal(false);
      expect(toolButton(el).getAttribute('aria-pressed')).to.equal('false');
      expect(wb.strokeCount).to.equal(0);
      await openBoard(el);
      expect(board(el)!.strokeCount).to.equal(0);
    }
  });

  it('a whiteboard still loading when the next question comes does not open on it', async () => {
    const el = mount('<chocabloc-question whiteboard></chocabloc-question>') as QuestionEl;
    el.question = textQ('A', '3 + 5');
    toolButton(el).click();
    el.question = textQ('B', '4 + 4');
    await settle();
    expect(isShown(board(el))).to.equal(false);
  });

  it('a whiteboard that can\'t load lets its button go, and pressing again tries again', async () => {
    const Ctor = customElements.get('chocabloc-question') as unknown as { loadWhiteboard: () => Promise<unknown> };
    const realLoad = Ctor.loadWhiteboard;
    const realWarn = console.warn;
    const warns: unknown[] = [];
    console.warn = (w: unknown) => warns.push(w);
    Ctor.loadWhiteboard = () => Promise.reject(new Error('offline'));
    try {
      const el = mount('<chocabloc-question whiteboard></chocabloc-question>') as QuestionEl;
      el.question = textQ('A', '3 + 5');
      toolButton(el).click();
      await settle();
      expect(toolButton(el).getAttribute('aria-pressed')).to.equal('false');
      expect(el.shadowRoot!.querySelector('[part="tool-panels"]')!.childElementCount).to.equal(0);
      expect(warns).to.have.length(1);
      let detail: { questionId?: string; toolsUsed?: string[] } = {};
      el.addEventListener('answered', (e) => { detail = (e as CustomEvent).detail; });
      el.shadowRoot!.querySelector('choca-choice-pad')!.shadowRoot!.querySelector('button')!.click();
      await settle();
      expect([detail.questionId, detail.toolsUsed], 'it was never used').to.deep.equal(['A', undefined]);
      Ctor.loadWhiteboard = realLoad;
      await openBoard(el);
      expect(toolButton(el).getAttribute('aria-pressed')).to.equal('true');
      expect(warns).to.have.length(1);
    } finally {
      Ctor.loadWhiteboard = realLoad;
      console.warn = realWarn;
    }
  });

  it('turning the whiteboard off hides it, and the question stays', async () => {
    const { el, wb } = await mountOpen(textQ('A', '3 + 5'));
    el.removeAttribute('whiteboard');
    expect(isShown(wb)).to.equal(false);
    expect(el.shadowRoot!.querySelector('choca-toolbar')).to.equal(null);
    expect(el.shadowRoot!.querySelectorAll('choca-choice-pad')).to.have.length(1);
  });
});

describe('<chocabloc-question> Stack it', () => {
  const tabs = (wb: Board) => Array.from(wb.shadowRoot!.querySelectorAll('[part="wb-tab"]')).map((t) => t.textContent);
  const pad = (wb: Board) => wb.shadowRoot!.querySelector('choca-stack-pad');
  const panels = (el: HTMLElement) => el.shadowRoot!.querySelector('[part="tool-panels"]')!.getBoundingClientRect();
  const questionBox = (el: HTMLElement) => el.shadowRoot!.querySelector('[part="container"]')!.getBoundingClientRect();

  function mountAt(width: number, attrs: string, question: unknown): QuestionEl {
    const el = mount(`<div style="width:${width}px"><chocabloc-question ${attrs}></chocabloc-question></div>`)
      .firstElementChild as QuestionEl;
    el.question = question;
    return el;
  }

  it('passes the sum on', async () => {
    const el = mountAt(1200, 'whiteboard stack-pad handwriting', bankRow('847 ÷ 6 = ?'));
    const errors: Event[] = [];
    el.addEventListener('choca-whiteboard-math-error', (e) => errors.push(e));
    const wb = await openBoard(el);
    await until(() => isShown(pad(wb)));
    expect(tabs(wb)).to.deep.equal(['Stack it', 'Draw']);
    expect(pad(wb)!.getAttribute('math-expression')).to.equal('847 ÷ 6');
    expect(pad(wb)!.hasAttribute('handwriting')).to.equal(true);
    expect(errors).to.have.length(0);
  });

  it('the next question brings its own sum, or none', async () => {
    const el = mountAt(1200, 'whiteboard stack-pad', bankRow('847 ÷ 6 = ?'));
    const wb = await openBoard(el);
    await until(() => isShown(pad(wb)));
    el.question = bankRow('What is 4,785 + 2,346?', 'q2');
    await openBoard(el);
    await until(() => isShown(pad(wb)));
    expect(pad(wb)!.getAttribute('math-expression')).to.equal('4785 + 2346');
    el.question = bankRow('3 + 4 = ?', 'q3');
    await openBoard(el);
    await settle();
    expect(tabs(wb)).to.deep.equal([]);
    expect(wb.hasMathTemplate).to.equal(false);
  });

  it('the last question\'s sum is gone from the Draw tab', async () => {
    const el = mountAt(1200, 'whiteboard stack-pad', bankRow('47 + 36 = ?'));
    const wb = await openBoard(el);
    await until(() => isShown(pad(wb)));
    expect(wb.hasMathTemplate).to.equal(true);
    el.question = bankRow('847 ÷ 6 = ?', 'q2');
    await openBoard(el);
    await until(() => isShown(pad(wb)));
    expect(wb.hasMathTemplate).to.equal(false);
    wb.shadowRoot!.querySelector<HTMLElement>('[data-tab="draw"]')!.click();
    expect(isShown(wb.shadowRoot!.querySelector('[data-tool="math"]'))).to.equal(false);
  });

  it('the same sum in a new question opens on Stack it again', async () => {
    const el = mountAt(1200, 'whiteboard stack-pad', bankRow('47 + 36 = ?'));
    const wb = await openBoard(el);
    await until(() => isShown(pad(wb)));
    const pressed = () => wb.shadowRoot!.querySelector('[part="wb-tab"][aria-pressed="true"]')!.textContent;
    wb.shadowRoot!.querySelector<HTMLElement>('[data-tab="draw"]')!.click();
    toolButton(el).click();
    await openBoard(el);
    expect(pressed(), 'same question: where the child left it').to.equal('Draw');
    el.question = bankRow('47 + 36 = ?', 'q2');
    await openBoard(el);
    expect([pressed(), isShown(pad(wb))]).to.deep.equal(['Stack it', true]);
  });

  it('loads the pad together with the whiteboard, only for a sum it can do, and still opens on Draw if the pad fails', async () => {
    const Ctor = customElements.get('chocabloc-question') as unknown as {
      loadWhiteboard: () => Promise<unknown>;
      loadStackPad: () => Promise<unknown>;
    };
    const [realBoard, realPad] = [Ctor.loadWhiteboard, Ctor.loadStackPad];
    const calls: string[] = [];
    Ctor.loadWhiteboard = () => { calls.push('whiteboard'); return realBoard(); };
    Ctor.loadStackPad = () => { calls.push('pad'); return realPad(); };
    try {
      const el = mountAt(1200, 'whiteboard stack-pad', bankRow('47 + 36 = ?'));
      toolButton(el).click();
      expect(calls, 'both requested before either arrives').to.deep.equal(['pad', 'whiteboard']);
      await until(() => isShown(board(el)));
      calls.length = 0;
      await openBoard(mountAt(1200, 'whiteboard stack-pad', bankRow('Six friends share 847 stickers. How many each?')));
      expect(calls, 'no sum, no pad').to.deep.equal(['whiteboard']);
      calls.length = 0;
      await openBoard(mountAt(1200, 'whiteboard', bankRow('47 + 36 = ?')));
      expect(calls, 'no stack-pad, no pad').to.deep.equal(['whiteboard']);
      Ctor.loadStackPad = () => Promise.reject(new Error('offline'));
      const wb = await openBoard(mountAt(1200, 'whiteboard stack-pad', bankRow('47 + 36 = ?')));
      expect(wb.isConnected, 'a failed prefetch does not stop the board').to.equal(true);
    } finally {
      Ctor.loadWhiteboard = realBoard;
      Ctor.loadStackPad = realPad;
    }
  });

  it('a new question box opens in Write when the last one did', async () => {
    const first = mountAt(1200, 'whiteboard stack-pad handwriting', bankRow('47 + 36 = ?'));
    const wb = await openBoard(first);
    await until(() => isShown(pad(wb)));
    pad(wb)!.shadowRoot!.querySelector<HTMLElement>('[data-mode="write"]')!.click();
    const second = mountAt(1200, 'whiteboard stack-pad handwriting', bankRow('47 + 38 = ?'));
    const wb2 = await openBoard(second);
    await until(() => isShown(pad(wb2)));
    expect(pad(wb2)!.shadowRoot!.querySelector('[data-mode][aria-pressed="true"]')!.getAttribute('data-mode')).to.equal('write');
  });

  it('a number written in the last question never lands in this one', async () => {
    const el = mountAt(1200, 'whiteboard stack-pad handwriting', bankRow('47 + 36 = ?'));
    const wb = await openBoard(el);
    await until(() => isShown(pad(wb)));
    const inPad = (sel: string) => Array.from(pad(wb)!.shadowRoot!.querySelectorAll<HTMLElement>(sel));
    inPad('[data-mode="write"]')[0]!.click();
    await customElements.whenDefined('choca-number-writer');
    for (const [i, sum] of ['47 + 36 = ?', '47 + 38 = ?'].entries()) {
      draw(squareOf(inPad('choca-number-writer')[0]!), digit(4));
      el.question = bankRow(sum, `next-${i}`);
      await openBoard(el);
      await until(() => isShown(pad(wb)));
      await new Promise((r) => setTimeout(r, 1100));
      expect(inPad('[data-group]').map((b) => b.textContent).join(''), sum).to.equal('');
    }
  });

  it('a story problem gets no pad', async () => {
    const el = mountAt(1200, 'whiteboard stack-pad', bankRow('Six friends share 847 stickers. How many each?'));
    const wb = await openBoard(el);
    await settle();
    expect(tabs(wb)).to.deep.equal([]);
  });

  it('turning stack-pad on or off reaches an open whiteboard, and keeps the drawing', async () => {
    const el = mountAt(1200, 'whiteboard', bankRow('847 ÷ 6 = ?'));
    const wb = await openBoard(el);
    drawStroke(wb);
    el.setAttribute('stack-pad', '');
    await until(() => isShown(pad(wb)));
    el.removeAttribute('stack-pad');
    await settle();
    expect(tabs(wb)).to.deep.equal([]);
    expect(isShown(wb)).to.equal(true);
    expect(wb.strokeCount).to.equal(1);
  });

  it('sits beside the question when there is room', async () => {
    const el = mountAt(1200, 'whiteboard stack-pad', bankRow('847 ÷ 6 = ?'));
    await openBoard(el);
    await until(() => panels(el).left >= questionBox(el).right);
    expect(panels(el).top).to.be.lessThan(questionBox(el).bottom);

    const parent = el.parentElement!;
    parent.style.width = '600px';
    await until(() => panels(el).bottom <= questionBox(el).top);
    parent.style.width = '899px';
    await settle();
    expect(panels(el).bottom <= questionBox(el).top).to.equal(true);
    parent.style.width = '900px';
    await until(() => panels(el).left >= questionBox(el).right);

    toolButton(el).click();
    await settle();
    expect(questionBox(el).width).to.equal(900); // closed: the question has the room back
  });

  it('turning the whiteboard off gives the question the room back', async () => {
    const el = mountAt(1200, 'whiteboard stack-pad', bankRow('847 ÷ 6 = ?'));
    await openBoard(el);
    await until(() => questionBox(el).width < 700);
    el.removeAttribute('whiteboard'); // a page does this when the next question needs no whiteboard
    expect(questionBox(el).width).to.equal(1200);
  });

  it('a drawn question and a typed answer stay together beside the whiteboard', async () => {
    const el = mountAt(1200, 'whiteboard stack-pad answer-mode="input"', {
      id: 'G', skillIds: ['G'], format: 'geometry_attributes', imageType: 'shape_2d',
      content: { attribute: 'no sides and no corners' }, answer: 'circle', distractors: [],
    });
    await openBoard(el);
    const drawn = el.shadowRoot!.querySelector('choca-canvas-question')!;
    const input = el.shadowRoot!.querySelector('choca-answer-input')!;
    await until(() => panels(el).left >= drawn.getBoundingClientRect().right);
    expect(input.getBoundingClientRect().top - drawn.getBoundingClientRect().bottom).to.be.within(0, 1);
  });

  it('tool-labels shows the word', async () => {
    const el = mountAt(600, 'whiteboard tool-labels', bankRow('847 ÷ 6 = ?'));
    expect(toolButton(el).textContent).to.equal('Whiteboard');
    expect(toolButton(el).getBoundingClientRect().height).to.be.at.least(44);
    el.removeAttribute('tool-labels');
    expect(toolButton(el).textContent).to.equal('');
    expect(toolButton(el).getBoundingClientRect().height).to.equal(32);
  });

  it('without the new attributes the box is as it was', async () => {
    const el = mountAt(1200, 'whiteboard', bankRow('847 ÷ 6 = ?'));
    const errors: Event[] = [];
    el.addEventListener('choca-whiteboard-math-error', (e) => errors.push(e));
    const wb = await openBoard(el);
    await settle();
    expect(Array.from(el.shadowRoot!.children).map((c) => c.getAttribute('part') ?? c.localName))
      .to.deep.equal(['choca-toolbar', 'tool-panels', 'style', 'container']);
    expect(wb.getAttributeNames().filter((n) => n !== 'style')).to.deep.equal([]);
    expect(panels(el).bottom <= questionBox(el).top).to.equal(true);
    expect(errors).to.have.length(0);
    // A page may give the whiteboard a sum itself. It stays through a redraw.
    wb.setMathExpression('23 + 45');
    el.setAttribute('answer-mode', 'review');
    expect(wb.hasMathTemplate).to.equal(true);
  });
});
