import type {
  AnswerValue,
  MoneyQuestion,
  NormalizedQuestion,
  TextOnlyQuestion,
  ToolName,
  ValidateAnswer,
} from '../types';
// Aliased so the public `validateAnswer` class field below doesn't shadow
// the import inside class methods. Without the alias a future refactor
// that drops the `this.` prefix from a method body would silently pick
// up the import instead of the host-provided override.
import { validateAnswer as defaultValidate } from '../helpers/validators';
import { stackSum } from '../helpers/stack-sum';
import { syncChoicePad, handlePick } from './shared-pad';
import type { ChocaToolbar } from './ChocaToolbar';
import './ChocaCoinPile';
import './ChocaCanvasQuestion';
import './ChocaTableQuestion';
import './ChocaPatternQuestion';
import './ChocaNumberLineQuestion';
import './ChocaChoicePad';
import './ChocaToolbar';
import './ChocaAnswerInput';

const TOOL_ATTRS: readonly ToolName[] = ['whiteboard', 'calculator', 'place-value-chart'];

/** With stack-pad, an open tool sits beside the question from this width. */
const BESIDE = 900;
// Rows: the toolbar, the question, a typed answer, and the rest of a taller tool's height.
const BESIDE_CSS = `
  .beside {
    display: grid; align-items: start; column-gap: 24px;
    grid-template: auto auto auto 1fr / minmax(0, 1fr) clamp(580px, 56%, 700px);
  }
  .beside > [part="tool-panels"] { grid-area: 1 / 2 / span 4; }
`;

function buildFallback(): { fragment: DocumentFragment; promptEl: HTMLElement } {
  const fragment = document.createDocumentFragment();
  const style = document.createElement('style');
  style.textContent = `
    :host { display: block; font-family: var(--cq-font, system-ui); color: var(--cq-text, #222); }
    [part="container"] { padding: var(--cq-container-padding, 16px); }
    [part="prompt"] { font-size: var(--cq-prompt-size, 1rem); }
  `;
  const container = document.createElement('div');
  container.setAttribute('part', 'container');
  container.setAttribute('role', 'group');
  const promptEl = document.createElement('div');
  promptEl.setAttribute('part', 'prompt');
  const canvas = document.createElement('div');
  canvas.setAttribute('part', 'canvas');
  container.append(promptEl, canvas);
  fragment.append(style, container);
  return { fragment, promptEl };
}

export class ChocablocQuestion extends HTMLElement {
  /** Loads the whiteboard, when its button is pressed. A page or test can replace it. */
  static loadWhiteboard: () => Promise<{ ChocaWhiteboard: CustomElementConstructor }> = () =>
    import('./ChocaWhiteboard');

  /** Loads the Stack it pad beside the whiteboard, so the first press opens on it. A page or test can replace it. */
  static loadStackPad: () => Promise<unknown> = () => import('./ChocaStackPad');

  private _shadow: ShadowRoot;
  private _question: NormalizedQuestion | null = null;
  private _questionKey = '';
  private _toolsUsed = new Set<ToolName>();
  private _toolPanels = new Map<ToolName, HTMLElement>();
  private _toolbar: ChocaToolbar | null = null;
  private _panelContainer = document.createElement('div');
  /** Holds everything drawn when stack-pad is on. Without it, that is the shadow root. */
  private _box: HTMLElement | null = null;
  private _wide = false;
  private _innerFormatEl: HTMLElement | null = null;
  private _validateAnswer: ValidateAnswer | undefined = undefined;

  /**
   * Optional host-provided validator (v0.3.0+). When set, replaces the
   * built-in client-side compare for every MC pick + every input submission.
   * Must return `Promise<ValidationResult>`; rejections are swallowed and
   * routed through the built-in helper as a fail-safe so the choice pad
   * doesn't lock up.
   *
   * Can be set before OR after `question` — the setter forwards the
   * current value to whichever inner format element is rendered.
   */
  public get validateAnswer(): ValidateAnswer | undefined {
    return this._validateAnswer;
  }
  public set validateAnswer(fn: ValidateAnswer | undefined) {
    this._validateAnswer = fn;
    if (this._innerFormatEl) {
      (this._innerFormatEl as HTMLElement & { validateAnswer: ValidateAnswer | undefined })
        .validateAnswer = fn;
    }
  }

  static get observedAttributes(): string[] {
    return [
      'answer-mode', 'disabled', 'locale', 'seed', 'student-answer', ...TOOL_ATTRS,
      'stack-pad', 'handwriting', 'tool-labels',
    ];
  }

  constructor() {
    super();
    this._shadow = this.attachShadow({ mode: 'open' });
    this._panelContainer.setAttribute('part', 'tool-panels');
  }

  set question(q: NormalizedQuestion) {
    this._question = q;
    // The text too: 3 + 5 and 5 + 3 share an id.
    const key = JSON.stringify([q?.id, q?.questionText, q?.format === 'text' && q.content.stem]);
    if (key !== this._questionKey) this._resetTools();
    this._questionKey = key;
    this._render();
  }

  get question(): NormalizedQuestion | null {
    return this._question;
  }

  attributeChangedCallback(): void {
    this._render();
  }

  private _enabledTools(): ToolName[] {
    return TOOL_ATTRS.filter((t) => this.hasAttribute(t));
  }

  private _passAttrs(el: HTMLElement): void {
    el.setAttribute('answer-mode', this.getAttribute('answer-mode') ?? 'mc');
    for (const a of ['seed', 'locale', 'student-answer'] as const) {
      const v = this.getAttribute(a);
      if (v !== null) el.setAttribute(a, v);
    }
    if (this.hasAttribute('disabled')) el.setAttribute('disabled', '');
  }

  private _tapAnswered(inner: HTMLElement): void {
    inner.addEventListener('answered', (e) => {
      if (this._toolsUsed.size === 0) return;
      const d = (e as CustomEvent).detail;
      if (d && typeof d === 'object') {
        (d as Record<string, unknown>).toolsUsed = [...this._toolsUsed];
      }
    });
  }

  private _render(): void {
    if (!this._question) return;
    // Reset the inner-element handle — a stale reference would let the
    // validateAnswer setter forward to a detached element.
    this._innerFormatEl = null;
    const root = this._clearQuestion();

    const isInput = this.getAttribute('answer-mode') === 'input';

    if (this._question.format === 'text' && !this._question.content.coinScene) {
      const { fragment, promptEl } = buildFallback();
      promptEl.textContent = this._question.content.stem;

      if (!isInput) {
        const pad = document.createElement('choca-choice-pad');
        pad.setAttribute('part', 'choices');
        const container = fragment.querySelector('[part="container"]')!;
        container.appendChild(pad);
        syncChoicePad(this._question, pad, this);

        const renderedAt = performance.now();
        const toolsUsed = this._toolsUsed;
        pad.addEventListener('picked', (e) => {
          const choice = (e as CustomEvent).detail as import('../types').Choice;
          handlePick(this, this._question!, choice, renderedAt, pad,
            toolsUsed.size > 0 ? { toolsUsed: [...toolsUsed] } : undefined);
        });
      }

      root.appendChild(fragment);
      if (isInput) this._appendInputAnswer(root);
      return;
    }

    let inner: HTMLElement;

    if (this._question.format === 'money' || this._question.format === 'text') {
      // text reaches here only with a coinScene (money_coin_* identify questions).
      inner = document.createElement('choca-coin-pile');
      this._passAttrs(inner);
      (inner as HTMLElement & { question: MoneyQuestion | TextOnlyQuestion }).question = this._question;
    } else {
      let tag: string;
      if (this._question.format === 'money_budget_adjust') {
        tag = 'choca-table-question';
      } else if (this._question.format === 'pattern') {
        tag = 'choca-pattern-question';
      } else if (this._question.format === 'multiplication' && this._question.imageType === 'number_line') {
        tag = 'choca-number-line-question';
      } else {
        tag = 'choca-canvas-question';
      }
      inner = document.createElement(tag);
      this._passAttrs(inner);
      (inner as HTMLElement & { question: NormalizedQuestion }).question = this._question;
    }

    // Expose the format renderer's parts through this element's shadow root, so a
    // page's `chocabloc-question::part(prompt)` theme reaches them (upstreamed from
    // Greater Gator's local patch, 2026-09-30).
    inner.setAttribute('exportparts', 'container,prompt,canvas,choices');

    // v0.3.0+: track the inner element so the validateAnswer setter can
    // propagate later assignments, and forward the current value if any.
    this._innerFormatEl = inner;
    if (this._validateAnswer) {
      (inner as HTMLElement & { validateAnswer?: ValidateAnswer }).validateAnswer = this._validateAnswer;
    }

    root.appendChild(inner);
    if (!isInput) this._tapAnswered(inner);

    if (isInput) this._appendInputAnswer(root);
  }

  /** A new question: every tool closed and empty. */
  private _resetTools(): void {
    this._toolsUsed.clear();
    for (const el of this._toolPanels.values()) (el as HTMLElement & { clear?: () => void }).clear?.();
    this._panelContainer.replaceChildren();
    if (this._toolbar) this._toolbar.activeTools = new Set();
  }

  /**
   * Takes the old question away and returns where to draw. The toolbar and the open
   * tools stay in the page throughout: taken out and put back, a tool would flash
   * and lose the focus.
   */
  private _clearQuestion(): Node {
    const root = this._syncBox();
    const tools = this._enabledTools();
    const toolbar = tools.length > 0 ? (this._toolbar ??= this._buildToolbar()) : null;
    for (const node of [...root.childNodes]) {
      if (!toolbar || (node !== toolbar && node !== this._panelContainer)) node.remove();
    }
    if (toolbar) {
      if (toolbar.tools.join() !== tools.join()) toolbar.tools = tools;
      toolbar.labels = this.hasAttribute('tool-labels');
      if (toolbar.parentNode !== root) root.append(toolbar, this._panelContainer);
    }
    this._showOpenPanels();
    return root;
  }

  private _syncBox(): ShadowRoot | HTMLElement {
    const on = this.hasAttribute('stack-pad');
    if (on && !this._box) {
      const style = document.createElement('style');
      style.textContent = BESIDE_CSS;
      // An empty line shows the width. The element's own height changes with the
      // layout, and a size change inside the callback is reported as a page error.
      const ruler = document.createElement('div');
      this._box = document.createElement('div');
      this._shadow.replaceChildren(style, ruler, this._box);
      new ResizeObserver(([entry]) => {
        this._wide = entry!.contentRect.width >= BESIDE;
        this._showOpenPanels();
      }).observe(ruler);
    } else if (!on && this._box) {
      this._box = null;
      this._shadow.replaceChildren();
      const whiteboard = this._toolPanels.get('whiteboard');
      for (const name of ['stack-pad', 'handwriting', 'math-expression']) whiteboard?.removeAttribute(name);
    }
    return this._box ?? this._shadow;
  }

  private _buildToolbar(): ChocaToolbar {
    const toolbar = document.createElement('choca-toolbar') as ChocaToolbar;
    toolbar.addEventListener('tool-toggled', ((e: CustomEvent) => {
      const { tool, active } = e.detail as { tool: ToolName; active: boolean };
      if (active) {
        this._toolsUsed.add(tool);
        void this._openPanel(tool);
      } else {
        this._showOpenPanels();
      }
      this.dispatchEvent(new CustomEvent('tool-used', {
        detail: { tool, action: active ? 'opened' : 'closed' },
        bubbles: true, composed: true,
      }));
    }) as EventListener);
    return toolbar;
  }

  private async _openPanel(tool: ToolName): Promise<void> {
    if (tool === 'whiteboard' && !this._toolPanels.has(tool)) {
      // Both files load at once. A pad that fails to load leaves the whiteboard on Draw.
      const q = this._question;
      const wantPad = this._box && this.hasAttribute('stack-pad') && q?.format === 'text' && !!stackSum(q.content.stem);
      const pad = wantPad ? ChocablocQuestion.loadStackPad().catch(() => null) : null;
      const loaded = await ChocablocQuestion.loadWhiteboard().catch(() => null);
      await pad;
      if (loaded) {
        if (!customElements.get('choca-whiteboard')) {
          customElements.define('choca-whiteboard', loaded.ChocaWhiteboard);
        }
        if (!this._toolPanels.has(tool)) this._toolPanels.set(tool, document.createElement('choca-whiteboard'));
      } else {
        // shortcut: Chrome remembers a failed download until the page reloads, so there the
        // next press fails too; revisit if kids hit it.
        console.warn('[chocabloc-question] The whiteboard could not load. Pressing its button tries again.');
        this._toolsUsed.delete(tool);
        const open = this._toolbar!.activeTools;
        open.delete(tool);
        this._toolbar!.activeTools = open;
      }
    }
    this._showOpenPanels();
  }

  private _showOpenPanels(): void {
    const open = this._toolbar?.activeTools;
    let anyOpen = false;
    for (const [tool, el] of this._toolPanels) {
      const isOpen = !!open?.has(tool) && this.hasAttribute(tool);
      el.style.display = isOpen ? '' : 'none';
      if (!isOpen) continue;
      anyOpen = true;
      if (!el.parentNode) this._panelContainer.appendChild(el);
      // Without stack-pad the whiteboard is left alone: a page may give it a sum itself.
      if (this._box && tool === 'whiteboard') this._passSum(el);
    }
    this._box?.classList.toggle('beside', anyOpen && this._wide);
  }

  /** Tells the whiteboard which sum is on screen: the one the child reads, never the hidden numbers. */
  private _passSum(whiteboard: HTMLElement): void {
    const q = this._question;
    const sum = q?.format === 'text' ? stackSum(q.content.stem) : null;
    const text = sum && `${sum.a} ${sum.op} ${sum.b}`;
    // stack-pad goes first. A × or ÷ sum set without it is reported as unsupported.
    whiteboard.toggleAttribute('stack-pad', true);
    whiteboard.toggleAttribute('handwriting', this.hasAttribute('handwriting'));
    if (whiteboard.getAttribute('math-expression') === text) return;
    if (text) whiteboard.setAttribute('math-expression', text);
    else whiteboard.removeAttribute('math-expression');
  }

  private _appendInputAnswer(root: Node): void {
    const q = this._question!;
    const inputEl = document.createElement('choca-answer-input') as HTMLElement & {
      format: string;
      showFeedback: (correct: boolean, expected?: AnswerValue) => void;
    };
    inputEl.format = q.format;
    if (this.hasAttribute('disabled')) inputEl.setAttribute('disabled', '');

    const t0 = performance.now();
    inputEl.addEventListener('submitted', ((e: CustomEvent) => {
      const { parsedValue, rawInput } = e.detail as { parsedValue: AnswerValue; rawInput: string };
      // Read at submit time so a host that assigns `validateAnswer` after
      // `question` still takes effect for the input-mode path. If a host
      // validator rejects, fall back to the built-in helper so the input
      // doesn't appear hung.
      const hostValidate = this.validateAnswer;
      // v0.4.0+: same misconfigured signal as shared-pad.handlePick — a
      // choices-only question with no host validator cannot be graded.
      if (!hostValidate && q.answer === undefined) {
        this.dispatchEvent(new CustomEvent('chocabloc-misconfigured', {
          detail: {
            reason: 'choices-only-without-host-validator',
            questionId: q.id,
          },
          bubbles: true, composed: true,
        }));
      }
      // v0.5.0-beta.2: don't fall through to defaultValidate when the question
      // is choices-only AND the host validator rejects. See shared-pad.ts for
      // the full rationale — fall-through silently marks correct answers wrong
      // during a validate-endpoint outage.
      const choicesOnly = q.answer === undefined;
      const verdictPromise: Promise<Awaited<ReturnType<typeof defaultValidate>> | null> = hostValidate
        ? hostValidate(q, parsedValue).catch((err) => {
            if (choicesOnly) {
              console.warn(
                '[chocabloc-question] host validateAnswer rejected and no local answer to fall back on:',
                err,
              );
              this.dispatchEvent(new CustomEvent('chocabloc-validation-unavailable', {
                detail: {
                  reason: 'host-validator-rejected',
                  questionId: q.id,
                  error: err,
                },
                bubbles: true, composed: true,
              }));
              return null;
            }
            console.warn('[chocabloc-question] host validateAnswer rejected — falling back:', err);
            return defaultValidate(q, parsedValue);
          })
        : defaultValidate(q, parsedValue);
      void verdictPromise.then((v) => {
        if (v === null) return; // validation unavailable: no feedback, no `answered` event
        inputEl.showFeedback(v.correct, v.expected);
        this.dispatchEvent(new CustomEvent('answered', {
          detail: {
            questionId: q.id, studentAnswer: parsedValue, correct: v.correct,
            distractorMatched: v.distractorMatched ?? null, skillTags: v.skillTags ?? [],
            expected: v.expected, timeToAnswerMs: performance.now() - t0, rawInput,
            ...(this._toolsUsed.size > 0 ? { toolsUsed: [...this._toolsUsed] } : {}),
          },
          bubbles: true, composed: true,
        }));
      });
    }) as EventListener);

    root.appendChild(inputEl);
  }
}

if (!customElements.get('chocabloc-question')) {
  customElements.define('chocabloc-question', ChocablocQuestion);
}
