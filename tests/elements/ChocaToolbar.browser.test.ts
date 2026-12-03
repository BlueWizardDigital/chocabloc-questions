import { expect } from '@esm-bundle/chai';
import type { ChocaToolbar } from '../../src/elements/ChocaToolbar';
import '../../src/elements/ChocaToolbar';

function mount(html: string): HTMLElement {
  const wrapper = document.createElement('div');
  wrapper.innerHTML = html;
  document.body.appendChild(wrapper);
  return wrapper.firstElementChild as HTMLElement;
}

function asToolbar(el: HTMLElement): ChocaToolbar {
  return el as unknown as ChocaToolbar;
}

async function frame(): Promise<void> { await new Promise((r) => requestAnimationFrame(r)); }
afterEach(() => { document.body.innerHTML = ''; });

describe('<choca-toolbar>', () => {
  it('registers', () => {
    expect(customElements.get('choca-toolbar')).to.not.be.undefined;
  });

  it('no buttons when no tools', async () => {
    const el = mount(`<choca-toolbar></choca-toolbar>`);
    await frame();
    expect(el.shadowRoot!.querySelectorAll('[part~="tool-btn"]').length).to.equal(0);
  });

  it('renders whiteboard button', async () => {
    const el = mount(`<choca-toolbar></choca-toolbar>`);
    asToolbar(el).tools = ['whiteboard'];
    await frame();
    expect(el.shadowRoot!.querySelector('[part~="tool-btn-whiteboard"]')).to.not.be.null;
  });

  it('keeps the same button, and its focus, when it is pressed by keyboard or by a page', async () => {
    const el = mount(`<choca-toolbar></choca-toolbar>`);
    asToolbar(el).tools = ['whiteboard'];
    await frame();
    const btn = el.shadowRoot!.querySelector<HTMLButtonElement>('[part~="tool-btn-whiteboard"]')!;
    btn.focus();
    btn.click();
    expect(el.shadowRoot!.querySelector('[part~="tool-btn-whiteboard"]')).to.equal(btn);
    expect(el.shadowRoot!.activeElement).to.equal(btn);
    expect(btn.getAttribute('aria-pressed')).to.equal('true');
    asToolbar(el).activeTools = new Set();
    expect(el.shadowRoot!.querySelector('[part~="tool-btn-whiteboard"]')).to.equal(btn);
    expect(el.shadowRoot!.activeElement).to.equal(btn);
    expect(btn.getAttribute('aria-pressed')).to.equal('false');
  });

  it('fires tool-toggled on click', async () => {
    const el = mount(`<choca-toolbar></choca-toolbar>`);
    asToolbar(el).tools = ['whiteboard'];
    await frame();
    let captured: CustomEvent | null = null;
    el.addEventListener('tool-toggled', (e) => { captured = e as CustomEvent; });
    (el.shadowRoot!.querySelector('[part~="tool-btn-whiteboard"]') as HTMLButtonElement).click();
    expect((captured as unknown as CustomEvent).detail).to.deep.equal({ tool: 'whiteboard', active: true });
  });

  it('toggles off on second click', async () => {
    const el = mount(`<choca-toolbar></choca-toolbar>`);
    asToolbar(el).tools = ['whiteboard'];
    await frame();
    const events: CustomEvent[] = [];
    el.addEventListener('tool-toggled', (e) => { events.push(e as CustomEvent); });
    (el.shadowRoot!.querySelector('[part~="tool-btn-whiteboard"]') as HTMLButtonElement).click();
    await frame();
    (el.shadowRoot!.querySelector('[part~="tool-btn-whiteboard"]') as HTMLButtonElement).click();
    expect(events[1]!.detail).to.deep.equal({ tool: 'whiteboard', active: false });
  });

  it('sets aria-pressed', async () => {
    const el = mount(`<choca-toolbar></choca-toolbar>`);
    asToolbar(el).tools = ['whiteboard'];
    await frame();
    const btn = el.shadowRoot!.querySelector('[part~="tool-btn-whiteboard"]') as HTMLButtonElement;
    expect(btn.getAttribute('aria-pressed')).to.equal('false');
    btn.click();
    await frame();
    expect(el.shadowRoot!.querySelector('[part~="tool-btn-whiteboard"]')!.getAttribute('aria-pressed')).to.equal('true');
  });

  it('activeTools presses and releases buttons, with no event', async () => {
    const el = mount(`<choca-toolbar></choca-toolbar>`);
    const toolbar = asToolbar(el);
    let events = 0;
    el.addEventListener('tool-toggled', () => { events++; });
    toolbar.tools = ['whiteboard', 'calculator'];
    toolbar.activeTools = new Set(['whiteboard'] as const);
    const pressed = () => Array.from(el.shadowRoot!.querySelectorAll('button')).map((b) => b.getAttribute('aria-pressed'));
    expect(pressed()).to.deep.equal(['true', 'false']);
    toolbar.activeTools = new Set();
    expect(pressed()).to.deep.equal(['false', 'false']);
    expect(events).to.equal(0);
  });

  it('labels shows the word beside the icon, in a button at least 44 px tall', () => {
    const el = mount(`<choca-toolbar></choca-toolbar>`);
    const toolbar = asToolbar(el);
    toolbar.tools = ['whiteboard'];
    const btn = () => el.shadowRoot!.querySelector('button')!;
    expect(btn().textContent).to.equal('');
    expect(btn().getBoundingClientRect().height).to.equal(32);
    toolbar.labels = true;
    expect(btn().textContent).to.equal('Whiteboard');
    expect(btn().getBoundingClientRect().height).to.be.at.least(44);
    expect(getComputedStyle(btn()).webkitMaskImage).to.equal('none'); // the icon's mask would cut the word out
  });
});
