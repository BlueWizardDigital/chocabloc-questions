/**
 * The pad's look, from the mockup David approved (Trello 512). Every row is a
 * gutter and equal columns with no gaps, so lines run unbroken. Columns share
 * the width: up to --slot, and narrower when there is less room.
 */
export const STACK_PAD_CSS = `
:host { display: block; }
:host([hidden]) { display: none; }
.ruler { height: 0; }
.panel {
  --ink: var(--cq-stack-ink, #1C2B45);
  --ink-soft: var(--cq-stack-ink-soft, #4A5878);
  --ink-faint: var(--cq-stack-ink-faint, #6B7890);
  --accent: var(--cq-stack-accent, #E8873A);
  --accent-dark: var(--cq-stack-accent-dark, #B35A14);
  --edge: var(--cq-stack-box-border, #C5CFDF);
  --edge-dark: var(--cq-stack-box-border-hover, #8F9DB6);
  --box: var(--cq-stack-box-bg, #fff);
  --slot: 54px;
  --in: 46px;
  box-sizing: border-box; width: fit-content; max-width: 100%; padding: 14px 18px;
  font-family: 'Fredoka', 'Nunito', system-ui, sans-serif; color: var(--ink);
  background: var(--cq-stack-bg, #fff);
  border: 2px solid var(--cq-stack-border, #F0E2CC); border-radius: 22px;
  box-shadow: 0 6px 0 var(--cq-stack-shadow, #F3E6D2);
  touch-action: manipulation; -webkit-user-select: none; user-select: none;
}
.panel * { box-sizing: border-box; }
.narrow { --slot: 52px; --in: 44px; width: auto; padding: 14px; }
.gold { --tone: var(--cq-stack-gold, #E2AE45); --tint: var(--cq-stack-gold-bg, #FFF4D6); }
.teal { --tone: var(--cq-stack-teal, #55C7AE); --tint: var(--cq-stack-teal-bg, #E3F7F2); --tone-ink: var(--cq-stack-teal-dark, #0B6E5B); }
.grape { --tone: var(--cq-stack-grape, #B486CC); --tint: var(--cq-stack-grape-bg, #F3E8F8); --tone-ink: var(--cq-stack-grape-dark, #6E2F8C); }
.orange { --tone: var(--cq-stack-orange, #EBA36E); --tint: var(--cq-stack-orange-bg, #FDEBDD); }

.body { display: flex; gap: 24px; align-items: flex-start; }
.narrow .body { flex-direction: column; align-items: stretch; gap: 14px; }
.grid {
  display: flex; flex-direction: column; gap: 2px; padding: 6px 4px;
  width: calc(var(--slot) * var(--cols) + 8px); max-width: 100%; min-width: 0;
}
.narrow .grid { align-self: center; }
.row { display: flex; align-items: center; height: calc(var(--in) + 2px); }
.row-small { height: 30px; }
.line {
  height: 8px; border-top: 3px solid var(--ink);
  margin-left: calc(100% * var(--from) / var(--cols)); width: calc(100% * var(--span) / var(--cols));
}
.gutter, .slot { flex: none; width: calc(100% / var(--cols)); height: 100%; display: flex; align-items: center; justify-content: center; }
.gutter { font-size: 30px; font-weight: 600; color: var(--accent-dark); }
.chip {
  width: calc(100% - 6px); height: 26px; margin-right: 6px; border-radius: 999px;
  font-size: 14px; line-height: 26px; text-align: center; white-space: nowrap;
  background: var(--tint); color: var(--tone-ink);
}
.divisor { color: var(--ink); border-right: 3px solid var(--ink); border-radius: 0 18px 18px 0 / 0 50% 50% 0; }
.bar { border-top: 3px solid var(--ink); }

.in {
  position: relative; display: flex; align-items: center; justify-content: center;
  width: min(100% - 4px, var(--in)); height: var(--in); margin: 0; padding: 0;
  font: 600 28px/1 'Fredoka', 'Nunito', system-ui, sans-serif; font-variant-numeric: tabular-nums; color: var(--ink);
}
.given { font-size: 32px; background: none; border: 0; }
.crossable { cursor: pointer; border-radius: 10px; border: 2px dashed transparent; }
.crossable:hover { border-color: var(--cq-stack-cross-hover, #E2CFAF); }
.crossed { color: var(--ink-faint); }
.crossed::after {
  content: ''; position: absolute; left: 50%; top: 50%; width: 24px; height: 3px; margin: -1px 0 0 -12px;
  background: var(--accent-dark); transform: rotate(-35deg); border-radius: 2px;
}
.used::before {
  content: ''; position: absolute; bottom: 1px; left: 50%; width: 7px; height: 7px; margin-left: -3px;
  border-radius: 50%; background: var(--cq-stack-teal-dark, #0B6E5B);
}
.label { font-size: 22px; color: var(--ink-soft); }
.box {
  background: var(--box); border: 2px solid var(--tone, var(--edge)); border-radius: 12px; cursor: pointer;
  transition: transform .12s, box-shadow .12s, border-color .12s;
}
.box:hover { border-color: var(--tone, var(--edge-dark)); }
.small { width: min(100% - 8px, var(--in) - 10px); height: 28px; font-size: 18px; border-radius: 8px; background: var(--tint); }
.hint, .placeholder { color: var(--ink-faint); font-weight: 400; }
.drop {
  border: 2px dashed var(--edge-dark); border-radius: 12px; cursor: pointer;
  background: var(--cq-stack-arrow-bg, #F7F9FC); color: var(--cq-stack-teal-dark, #0B6E5B);
}
.drop svg, .key svg { width: 24px; height: 24px; }
.dropped {
  border-style: solid; border-color: var(--cq-stack-teal, #55C7AE); background: var(--box); color: var(--ink);
  animation: fall .45s cubic-bezier(.2, .9, .3, 1.15);
}
.dropped svg { display: none; }
.active {
  z-index: 1; border-color: var(--accent) !important; transform: scale(1.06);
  box-shadow: 0 0 0 4px var(--cq-stack-accent-glow, rgba(232, 135, 58, .28));
}
.drop.active svg { animation: bob 1.1s ease-in-out infinite; }
@keyframes fall { from { transform: translateY(-80px); opacity: .25; } to { transform: none; opacity: 1; } }
@keyframes bob { 0%, 100% { transform: translateY(-3px); } 50% { transform: translateY(3px); } }

.input { width: 228px; flex: none; display: flex; flex-direction: column; gap: 12px; }
.narrow .input { width: auto; }
.keys { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
.narrow .keys { gap: 8px; }
.key {
  display: flex; align-items: center; justify-content: center; min-height: 54px; margin: 0; padding: 0 6px;
  font: inherit; font-size: 26px; font-weight: 600; color: var(--ink); background: var(--cq-stack-key-bg, #fff);
  border: 2px solid var(--cq-stack-key-border, #DCE3EE); border-bottom-width: 4px; border-radius: 14px; cursor: pointer;
}
.narrow .key { min-height: 50px; }
.key:active { transform: translateY(2px); border-bottom-width: 2px; }
.alt { font-size: 17px; color: var(--ink-soft); background: var(--cq-stack-key-alt-bg, #F7F4EE); }
.modes { margin-top: var(--_cq-lift, 0); }
.narrow .modes { margin-top: 0; }
.switch { display: flex; gap: 4px; width: fit-content; margin-left: auto; padding: 4px; background: #F4F1EA; border-radius: 999px; }
.mode {
  min-width: 72px; min-height: 40px; margin: 0; padding: 0 14px; font: inherit; font-size: 16px; font-weight: 600;
  color: var(--ink-soft); background: transparent; border: 0; border-radius: 999px; cursor: pointer;
}
.mode[aria-pressed="true"] { color: #fff; background: var(--ink); }
.sorry { margin: 10px 0 0; font: 600 15px/1.3 'Nunito', system-ui, sans-serif; color: var(--ink-soft); }
.sorry:empty { margin: 0; }
.write { display: flex; flex-direction: column; align-items: center; gap: 10px; }
choca-number-writer { display: block; min-height: 254px; } /* its own height, kept free while it loads */
.actions { display: flex; gap: 8px; width: 224px; }
.actions .key { flex: 1 1 auto; gap: 4px; min-height: 44px; font-size: 16px; }
.actions svg { width: 20px; height: 20px; }
.foot { display: flex; align-items: center; justify-content: space-between; gap: 8px; font: 14px/1.3 'Nunito', system-ui, sans-serif; }
.note { margin: 0; color: var(--cq-stack-note, #55627A); }
.over {
  flex: none; min-height: 44px; margin: 0; padding: 0 4px; font: inherit; font-weight: 700; color: var(--accent-dark);
  background: none; border: 0; text-decoration: underline; cursor: pointer;
}
button:focus-visible { outline: 2px solid var(--accent-dark); outline-offset: 2px; }
.tapped button { outline: none; }

@media (prefers-reduced-motion: reduce) {
  .box, .active, .dropped, .drop.active svg, .key:active { animation: none; transition: none; transform: none; }
  .key:active { border-bottom-width: 4px; }
}
`;
