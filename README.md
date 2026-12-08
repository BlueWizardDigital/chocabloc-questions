# chocabloc-questions

A question library for ChocaBLOC's iframe-based learning games. Think of it
as a shared toolkit so every game (built in React, Phaser, or plain HTML)
handles questions the same way — without each game having to reinvent the
wheel.

## The problem it solves

ChocaBLOC games run inside sandboxed iframes, which means they can't share
React components with the host page. So this library gives every game one
common foundation for:

- Reading messy raw question data from the bank and turning it into a clean,
  predictable shape
- Doing the math (coin totals, answer checking, building multiple-choice
  options)
- Optionally rendering the question UI for you

## Two tiers, pick what you need

**Tier 1 — Pure logic (`src/helpers/`)**
Just functions. No DOM, no framework. Drop it into a Phaser canvas, a React
component, anything. Gives you helpers like `normalizeQuestion`,
`validateAnswer`, `buildChoicePool`, currency formatters, and screen-reader
text.

**Tier 2 — Web Components (`src/elements/`)**
If you don't want to build your own UI, use the custom elements. The root
dispatcher `<chocabloc-question>` routes to format-specific renderers:

- `<choca-coin-pile>` — money questions (DOM, CSS vars for coin images)
- `<choca-canvas-question>` — geometry, data graphs, fractions, clock, arrays, coordinates (canvas)
- `<choca-table-question>` — budget tables (real HTML `<table>` for a11y)
- `<choca-pattern-question>` — patterns with emoji animals, colored dots, shapes (DOM flexbox)
- `<choca-number-line-question>` — number line multiplication (SVG-in-DOM)
- `<choca-choice-pad>` — shared multiple-choice answer pad (all components use this)

All components support theming via CSS custom properties and `::part()`
selectors, and work in any framework because they're native browser elements.

Tier 1 is enough on its own. A Phaser game rendering inside its canvas can
use the helpers directly. Tier 2 is just there if you want defaults, a11y,
and a themable surface for free.

## Install

This package is distributed as a **GitHub tarball pinned by tag** — it is *not*
on the npm registry. Pin an exact tag in `package.json`:

```jsonc
"chocabloc-questions": "github:BlueWizardDigital/chocabloc-questions#v0.6.0-beta.4"
```

(For local lib development, consumers use `npm link` instead — see
`CONTRIBUTING.md`.)

Because it's a git dependency, the install/update workflow has sharp edges. The
rest of this section is the field guide — every gotcha below traces back to
"tag-pinned git dep, not a registry package."

### Fresh clone / CI

```bash
npm ci
```

`npm ci` reads the lockfile's resolved commit — fully deterministic, no gotcha.
(This is why CI is never at risk from a tag bump: it pins the resolved SHA, not
the moving tag.)

### Updating to a new tag ⚠️ (the big one)

**Bumping the tag in `package.json` and running `npm install` does _not_ work.**
npm reuses its cached git resolution and the lockfile silently keeps the old
commit — and it still prints `added 1 package`, so it looks like it worked.

- **Symptom:** the new API is missing after the bump — e.g.
  `bridge.requestQuestions` is `undefined`, or TS reports *"Property
  'requestQuestions' does not exist"*. (This bit us mid-migration: the lockfile's
  resolved commit stayed on `beta.3` while `package.json` already said `beta.4`.)
- **Fix — force re-resolution:**

  ```bash
  npm install "github:BlueWizardDigital/chocabloc-questions#v0.6.0-beta.4" --force
  ```

  (Or `rm -rf node_modules/chocabloc-questions` first, then `npm install`.) This
  rewrites the lockfile's resolved commit. **Commit both `package.json` and
  `package-lock.json`.**

### Verifying an install

- **Don't** use `node -p "require('chocabloc-questions/package.json').version"` —
  the package's `exports` map blocks the `./package.json` subpath
  (`ERR_PACKAGE_PATH_NOT_EXPORTED`). Read the file directly:

  ```bash
  node -e "console.log(JSON.parse(require('fs').readFileSync('node_modules/chocabloc-questions/package.json','utf8')).version)"
  ```

- Confirm the lockfile resolved the intended commit — compare the remote tag's
  dereferenced (`^{}`) SHA to the lockfile's `resolved`:

  ```bash
  git ls-remote --tags https://github.com/BlueWizardDigital/chocabloc-questions.git | grep v0.6.0-beta.4
  grep -A3 '"node_modules/chocabloc-questions"' package-lock.json   # resolved #<sha> must match
  ```

- Confirm the API surface you depend on actually shipped in that tag:

  ```bash
  grep -n "requestQuestions" node_modules/chocabloc-questions/dist/bridge.d.ts
  ```

### For maintainers (publishing) — precondition

Consumers can only pin a tag that has been **pushed and tagged on the remote** —
committing on `develop` is not enough, because the github dependency resolves by
tag, not by branch. **Push + tag first, then bump consumers.** (Skipping this is
what blocked the `beta.4` migration until the tag existed.)

## Quick start (React)

```jsx
import 'chocabloc-questions/full';  // registers all elements
import { normalizeQuestion } from 'chocabloc-questions/helpers';

// v0.2.0+: lib accepts canonical chocabloc question shape directly:
//   { id, skillIds, content, answer, distractors, format, imageType, difficulty, questionText }
// No prompt, no correctIndex, no choices — lib builds choices from answer + distractors.
const q = normalizeQuestion(canonicalBankRow);

<chocabloc-question
  ref={(el) => el && (el.question = q)}
  answer-mode="mc"
  seed="42"
/>
```

### Review mode (v0.2.0+)

```jsx
<chocabloc-question
  ref={(el) => el && (el.question = canonicalQuestion)}
  answer-mode="review"
  student-answer="3"  // optional — marks the prior wrong pick (string-coerced)
/>
```

`answer-mode="review"` disables all choices, highlights the correct answer (`part="choice-correct"`), and if `student-answer` matches a distractor, marks it (`part="choice-wrong"`). Other choices get `part="choice-other"` (dimmed). Theme via `--cq-choice-correct-border`, `--cq-choice-wrong-border`, `--cq-choice-disabled-opacity`.

The `sideEffects` field in `package.json` tells bundlers which entry points
are safe to tree-shake. Importing from `chocabloc-questions` or
`chocabloc-questions/helpers` lets your bundler drop anything you don't use.

For finer control over which Web Components ship, import individual entries:

```jsx
import 'chocabloc-questions/elements/coin-pile';       // money only
import 'chocabloc-questions/elements/canvas-question';  // visual formats
```

## Quick start (vanilla HTML)

```html
<script type="module">
  import '../node_modules/chocabloc-questions/dist/full.mjs';
  import { normalizeQuestion } from '../node_modules/chocabloc-questions/dist/helpers-only.mjs';

  const el = document.querySelector('chocabloc-question');
  el.question = normalizeQuestion({ /* raw bank row */ });
  el.addEventListener('answered', (e) => console.log(e.detail));
</script>
```

See `examples/vanilla-html/` for a working demo that renders all formats
from DB snapshot data with per-card cycling.

## Use inside ChocaBLOC iframe games

The lib works inside iframe-sandboxed games the same as anywhere else —
install, register the element, render with a canonical question. The only
extra piece is **how the game receives questions from the host**: via
`postMessage` using the `chocabloc:questions:deliver` protocol.

That protocol (request payload, deliver payload, attempt reporting) is
documented in one place: the ChocaBLOC iframe integration guide →
https://github.com/jasonbluewizard/Chocabloc/blob/develop/docs/games/IFRAME-GAME-INTEGRATION-GUIDE.md#phase-2--curated-question-delivery-chocabloc-questions-lib

Don't reinvent the bridge or the canonical shape per game. Both live in
chocabloc's docs; this README is the element + helpers reference only.

### The bridge subpath (`chocabloc-questions/bridge`)

Question acquisition lives in the lib's bridge (v0.6.0-beta.4+), so games don't
hand-roll a `postMessage` channel. Inside a host it routes through
`chocabloc:questions:request` — **the host pins the gameId from the iframe's
manifest, so the game never sends one** (and can't request another game's bank).
Host-less but same-origin, it falls back to a relative fetch using a
caller-supplied, validated `gameId`:

- `bridge.onSound(cb)` — follow the host page's Mute (Trello 383); returns an unsubscribe. `ctx.controls` says which buttons the host shows.
- `bridge.requestQuestions({ count })` → `Promise<unknown[]>` — bulk batch (e.g. a
  board). Returns `[]` on standalone / timeout / error reply / empty; never throws.
- `bridge.requestNextQuestion({ skillId?, recipeSlug? })` → `Promise<unknown | null>`
  — adaptive single question. Returns `null` on failure; never throws.

Usually you pass neither `recipe`/`recipeSlug` nor `skillId` — the host resolves
the game's `default_recipe_slug`. Both methods return canonical questions
**verbatim**; apply your own `normalizeQuestion`.

**Import safety (v0.6.0-beta.5+).** The bridge is safe to `import` without a
`window`: its message listener and boot handshake run only in a browser (guarded
by `typeof window`), so node tests, SSR, and the `/host` kit can import it without
crashing. Before beta.5 it touched `window` at load — consumers imported it from a
single module and reached it lazily (`await import('./bridge')`); that's no longer
required, though injecting a fake fetcher in tests is still the tidiest way to
avoid real network calls. (The game template still routes bridge use through one
module via an ESLint `no-restricted-imports` fence — now a convention, not a
crash guard.)

### The concept saver (`chocabloc-questions/concept-run`)

Use this instead of calling `reportConceptSession` yourself. It counts **active play only**:
- a gap between taps or keys counts at most 2 minutes;
- a hidden tab or a paused game counts nothing.

```js
import { bridge } from 'chocabloc-questions/bridge';
import { createConceptRun } from 'chocabloc-questions/concept-run';

const saver = createConceptRun({
  report: bridge.reportConceptSession,
  concept: new Promise((r) => bridge.onReady(r)).then(() => bridge.requestConcept()), // nothing is sent until this settles to a concept
});
// run starts: saver.start()           Restart/Home/quit mid-run: saver.abandon()
// pause menu: saver.pause(true|false) run ends: saver.finish({ levels, xp })
// right answer: saver.correct()       levels/XP mid-run: saver.add({ levels, xp })
```

Create one saver per page. If you tear it down mid-run, call `saver.abandon()` then `saver.dispose()`.
`correct(n)` takes an optional count.

A game that files practice per sub-topic creates it with `perConcept: true` and calls
`saver.setConcept(id | null)` per item. A stretch with no concept is dropped, never sent
without one.

Full rules: `docs/host-protocol.md` § Concept saver.

### The level picker (`chocabloc-questions/level-picker`)

Pure, no `window`, about 1 KB. A game that gets questions with a `kidLevel` (from `adaptive` batches) uses it to move a kid up a level after 2 right first tries in a row and down after 2 wrong, with no server call.

```js
import { createLevelPicker } from 'chocabloc-questions/level-picker';

const picker = createLevelPicker({ start: adaptive.start }); // up, down default to 2
const q = picker.next(unaskedQuestions); // random at the current level, else the nearest (easier on a tie)
picker.record(wasRightFirstTry);         // 2 in a row moves one level and resets the count
```

A step is one level the picker has **seen** in the candidates (3, 4, 5, 9, 10, 11: one step up from 5 is 9), never plus or minus 1. A used-up level does not move the kid: `next` serves a neighbour and `level` stays. Questions without a `kidLevel` are served in order after the levelled ones. For a game that keeps state as plain data (a reducer), use the pure `initLevelPicker`, `pickNext(state, candidates, rng?)` and `recordAnswer(state, correct)`; `LevelPickerState` is JSON-safe.

### The host kit (`chocabloc-questions/host`)

A framework-free convenience layer over the bridge — the glue most iframe games
need, so they don't re-implement it per game. Import-safe (it wraps the
import-safe bridge):

- **Boot / context** — `hostContext()`, `whenHostReady(timeoutMs?)`,
  `notifyStarted()`. `whenHostReady` resolves once the host replies, or falls back
  to a synthesized standalone context after the timeout (and stays resolved, so
  repeat calls don't re-wait).
- **Progress (fail-safe)** — `reportAttempt(payload)`, `reportScore(payload)`,
  `notifySave()`. Each swallows transport errors — telemetry never crashes the
  game. Forward the question's `answerToken` on attempts so the host grades
  server-side.
- **Answer check** — `checkAnswer(q, studentAnswer, validator?)`: local compare
  when the question carries `answer`; server validation via the bridge when it
  carries `answerToken`. A missing validator or a transport failure returns
  `false` — never counts as correct.
- **Question loading** — `requestBankQuestions(count)` (bulk) and
  `requestNextBankQuestion({ skillId? | recipeSlug? })` (adaptive single) return
  normalized, `answerToken`-preserving questions. `loadQuestions(count, opts, deps)`
  is the bank → fixture → generate loader: the bank defaults to the bridge, while a
  game injects its own fixture/generator, and any tier without a dep (or that
  errors) is skipped — so a round never comes up empty while a later tier can fill
  it.

A game whose questions use the lib's own formats can consume `loadQuestions`
directly; a game with its own question shape can use the boot / reporting /
checkAnswer helpers and keep its own loader.

## Word problems (optional)

`chocabloc-questions/word-problems` turns a bare math question into a themed word
problem, deterministically, **without changing the math**. It ships no data — inject
your own templates + context (or import the bundled sample set).

Build the engine once, then word each **raw** bank row **before** normalizing it —
`applyWordProblem` rewrites only the row's `questionText`; the rest of your pipeline
is unchanged:

```ts
import { bridge } from 'chocabloc-questions/bridge';
import { normalizeBatch } from 'chocabloc-questions';
import { createWordProblemEngine, loadWordProblemData } from 'chocabloc-questions/word-problems';

// once, at startup — from your own data…
const engine = createWordProblemEngine(await loadWordProblemData()); // or { templatesUrl, contextUrl }
// …or from the bundled sample set:
//   import { sampleTemplates, sampleContext } from 'chocabloc-questions/word-problems/sample-data';
//   const engine = createWordProblemEngine({ templates: sampleTemplates, context: sampleContext });

// per round — raw rows → word → normalize
const rawRows   = await bridge.requestQuestions({ count: 10 }); // raw rows (numbers intact)
const worded    = rawRows.map((r) => engine.applyWordProblem(r, { difficulty: 'intermediate' }));
const questions = normalizeBatch(worded);                       // render as usual
```

`worded.questionText` is a word problem; `answer` / `content` / `distractors` / `skill_ids`
are unchanged. A template that would drop an operand or expose the answer is rejected.
No usable template → the row is returned **unchanged** (or pass `{ strict: true }` to throw).

**Order matters:** word the raw row *before* `normalizeQuestion` / `normalizeBatch`, because
normalizing an arithmetic question keeps only the finished stem and drops the operands the
word problem needs. Your renderer reads the row's `questionText`, so the reworded text flows
through automatically. (If you currently use the host kit's `requestBankQuestions()`, which
fetches **and** normalizes in one call, switch to `bridge.requestQuestions()` + word +
`normalizeBatch()`.)

Recommended data paths: `/word-problems/word_templates.json` and `/word-problems/context.json`
(override per project). Statically check any dataset with `analyzeDataset(data)` or
`npm run wp:validate`.

Not every skill gets a word problem — arithmetic/fraction/numeric-scalar skills do; money,
geometry, time, patterns, and base-10 fall back to their normal stem by design. See
[`docs/word-problems-coverage.md`](docs/word-problems-coverage.md) for the full breakdown and why.

## Lessons

`chocabloc-questions/lesson` is a player for skill lessons: a short idea, a worked example,
and (optionally) practice. `<chocabloc-lesson>` has three modes.

| Mode | What it does | Needs |
|------|--------------|-------|
| `help` | The idea, then each worked step with Next and Back, then Back to the game | `lesson` |
| `intro` | The idea, a quick check, the worked steps, then Your turn; a failed Your turn gets more examples and Try again on the easier skill | `lesson`, `getQuestions`, `validateAnswer` |
| `check` | A placement check over questions the host already fetched | `questions`, `validateAnswer` |

```ts
import 'chocabloc-questions/lesson';
import { loadLesson } from 'chocabloc-questions/lesson';

const el = document.createElement('chocabloc-lesson');
el.getQuestions = (skillId, count, excludeIds) => host.fetchQuestions(skillId, count, excludeIds);
el.validateAnswer = host.validateAnswer;
el.mode = 'intro';
const got = await loadLesson('/data/lessons/en/COMPARE-NUMBERS-WITHIN-100.json'); // { ok, lesson } or { ok: false, reason }
if (got.ok) el.lesson = got.lesson;
el.addEventListener('lesson-answer', (e) => record(e.detail));
el.addEventListener('lesson-done', (e) => finish(e.detail));
document.body.append(el);
```

Rules for the host (session 4 builds on these):

- **Browser-only.** Importing the entry defines a custom element, so don't import it in node or on the server.
- **Set `questions` and `validateAnswer` together with `mode`.** Check reads both as soon as its code loads, so set them in the same synchronous code as `mode`. Intro reads `getQuestions` and `validateAnswer` only when it needs them, so they may come later.
- **Record answers from `lesson-answer` only.** The question element's own events (`answered` and the rest) are stopped inside the player.
- **To show the player again** after Close or done, set `lesson` or `mode` again. Either starts from the first screen. (Removing the element and adding it back does too.)
- **Pass questions as the server sends them.** The player normalizes them itself; don't normalize first. It never holds an answer: every check goes through `validateAnswer`.
- **Set `grade` and `pictureBase`.** `grade` is the signed-in kid's `gradeLevel` (`'K'` or `'1'` to `'12'`), or `null` for a guest; K to 3 get the young look (animals, the lesson's `young` words), 4 and up ones blocks, never animals. Anything else counts as `null` with one console warning, and then the lesson's own `skillGrade` decides. `pictureBase` is where the animal drawings are served (`/images/animals/` in the app; a missing trailing slash is added). Without it, or if any animal fails to load, pictures draw blocks, and counted rows draw counted dots (a failed image also turns the rest of that run to blocks).
- **Set `strategyPicks` for the fact lessons.** Try again's wrong-answer card in the multiplication and division fact lessons (the retry skill starts `MULT-FACTS-`, or is `DIV-BASIC-DIVISION-FACTS`) shows the [help panel](#strategy-help) in place of the lesson's tip and picture, opened on the kid's saved strategy. Give it `bridge.requestStrategyPicks()`'s result; it's read when the panel opens, so it may arrive late. It starts unset, which means no picks. Help's code loads on its own, only for those lessons. "The answer is X" waits until the panel closes (👍 or Close help); Got it stays available throughout, and moving on with it skips the answer. If help fails to load, or the question's numbers don't suit it, the lesson's own card shows, with the answer at once. The panel takes `grade` (or the lesson's `skillGrade`), `translator` and `pictureBase` from the player. Listen for `lesson-help`, not `help-record`.
- Words are English by default. Give `translator(key, vars)` to answer first for any of them; return `undefined` to fall back. The `animals.*` words (the eight animal names, singular and plural) join `lessonMessagesEn` only after the young chunk has loaded, so read them from there after that, or just answer them in your translator. The same goes for the pictures chunk: the `rows`, `share.*` and `longDivision.*` words join `lessonMessagesEn` only after it has loaded, and `rows` also joins with the young chunk.

Look: it takes headings from `--cl-font-display` and body text from `--cl-font-body`, then `--cq-font`, then `system-ui`. Parts, vars and events: [`PARTS-AND-VARS.md`](./PARTS-AND-VARS.md).

## Strategy help

`chocabloc-questions/help` gives a stuck kid one short nudge, in a way a teacher would use, on the question
they are on. `<chocabloc-help>` covers multiplication and division facts. It never draws or says the final
number, and it never opens by itself: your Help button calls `open()`.

```js
import { helpFactFromQuestion } from 'chocabloc-questions/help';

const help = document.createElement('chocabloc-help');
slot.append(help);
help.fact = helpFactFromQuestion(rawQuestion); // the raw bank row, before normalizing
help.grade = context.grade;                    // 'K' or '1' to '12', or null
help.pick = picks['mult-facts'] ?? null;       // bridge.requestStrategyPicks()
help.pictureBase = '/images/animals/';

helpButton.addEventListener('click', () => help.open());
help.addEventListener('help-step', (e) => lightUp(e.detail.points));
help.addEventListener('help-record', (e) => saveForReport(e.detail));
help.addEventListener('help-close', () => { clearLights(); helpButton.focus(); });
```

- **It takes only what the question shows.** `helpFactFromQuestion` reads `content.operation` and `content.operands`, never the answer, choices, token or id. A game with its own numbers can set `fact` to `{ op, a, b, c }` with one of `a`, `b`, `c` null: the unknown.
- **`open()` reads the properties once.** Set a different `fact` while it is open and it closes first, because its numbers are out of date. Removing the element closes it too. `open()` on an element that isn't on the page warns and does nothing.
- **`grade`:** K to 3 get the first two strategies, bigger words, the voice and animals. Anything else, or `null`, gets every strategy that fits; a value that isn't a grade also warns once.
- **`pick`** goes first when it fits this kid and this fact.
- **`draw`:** `'card'` (the default) draws the panel's own picture. `'strip'` draws none, for a game that lights up its own grid from `help-step`.
- **`solved`:** facts already solved on screen, `[{ a, b }]`. Without one next door, the nearby-fact strategy is skipped.
- **`muted`** (or the `muted` attribute) follows the game's Mute, such as `bridge.onSound((m) => { help.muted = m; })`. While it is on, a young kid hears nothing and sees no Tap to hear, and turning it on stops the voice at once. Turning it off waits for the next step. Words and pictures don't change.
- **Numbers help can't use** (a zero, out of range, or no fact at all) show "Let's ask your teacher about this one." with no thumbs, and no `help-record`.
- **`help-record`** fires once each time a strategy is left. Report these with `bridge.reportHelpEvents`; the game adds `beforeAnswer` and `triesBefore`.
- **Words** are English by default. Give `translator(key, vars)` to answer first for any of them, as in the lesson.

Parts and events: [`PARTS-AND-VARS.md`](./PARTS-AND-VARS.md).

## Stack it pad

`chocabloc-questions/elements/stack-pad` is scratch paper for bigger sums. `<choca-stack-pad>` lays one sum out
in columns, with boxes for the working: carrying, borrowing, and bringing digits down.

```js
import { stackSum } from 'chocabloc-questions';
import 'chocabloc-questions/elements/stack-pad';

if (stackSum(question.questionText)) {
  const pad = document.createElement('choca-stack-pad');
  pad.setAttribute('math-expression', question.questionText); // 'What is 847 ÷ 6?'
  slot.append(pad);
}
```

- **It only helps.** It never works out or shows the answer, marks nothing, and fires no events. What a kid fills in stays on the page.
- **`stackSum(text)`** returns the sum the pad can lay out, or `null`: two whole numbers, at least one with two digits. + and − go up to 5 digits each, × up to 3 digits by 2, ÷ up to 3 digits by 2. For any other text the pad draws nothing.
- **Decimals** work for + only, such as `0.76 + 31.8 = ?` or `12.3 + 28 = ?`. Each number has no extra zeros in front (`0.5` yes, `05.3` no), and the widest whole part's digits plus the most decimal places come to at most 4, so the pad is no wider than for the widest whole sum: `1.234 + 5.6` and `85.66 + 99.99` are in, `123.45 + 9.9`, `12.345 + 6.78` and `12345 + 0.123` are not. The two-digit rule counts digits without the point, so `0.5 + 0.3` is in. `a` and `b` keep the point. The pad lines the points up in a column of their own and draws the answer's point. An empty decimal place shows a faint placeholder 0, and a whole number beside a decimal gets a faint placeholder point, so `28` shows as `28.0`.
- **Give it the question's own text.** Never build the sum from a story problem's numbers: that tells the kid which operation to use.
- **`clear()`** empties every box. Setting the same sum again keeps the work; a new sum starts clean.
- **`handwriting`** (boolean attribute, off by default) adds a Tap/Write switch. See "Writing numbers" below.
- **Borrowing:** after a 1 in a borrow box, press Next or tap the next box.
- **Keyboard:** digits fill, Enter is Next, Backspace erases, arrow keys move. While the pad has focus, the page doesn't hear those keys.
- **Width:** it fits from 288 px. From 560 px the number keys sit beside the boxes.
- **Font:** it asks for Fredoka and Nunito, which your page loads. Without them it uses the system font.

Parts and variables: [`PARTS-AND-VARS.md`](./PARTS-AND-VARS.md).

### Writing numbers

With `handwriting`, a kid can pick **Write** and write a number in a square with a finger, a pen or the mouse. It fills the
highlighted box. The writing and the number never leave the page, and the code for it loads only when Write is picked. If it
can't load, the pad goes back to Tap and says so.

`<choca-number-writer>` is that square on its own:

```js
import 'chocabloc-questions/elements/number-writer';

const writer = document.createElement('choca-number-writer');
writer.addEventListener('number-written', (e) => fill(e.detail.value)); // '13'
writer.addEventListener('number-unavailable', () => writer.remove()); // the reader couldn't load: offer number keys
slot.append(writer);
```

- It reads 0.9 seconds after the pen lifts, so a 4 or a 13 can be finished. It can misread, and it can't tell a scribble from a number.
- `clear()` wipes the square. `say('One digit in this box')` shows a short message over it.

### The whiteboard's Stack it tab

`<choca-whiteboard stack-pad>` shows two tabs, **Stack it** and **Draw**, when the whiteboard's `math-expression`
is a sum `stackSum` accepts. It opens on Stack it, and switching tabs keeps the work in both. `clear()` empties both
and goes back to Stack it.

- **`stack-pad`** (boolean) turns the tab on. Without it the whiteboard is exactly what it was, `choca-whiteboard-math-error` events included. It is off by default so a game that updates the library doesn't change.
- **Story problems:** the pad is only safe when the text it gets is the sum the child already sees, such as `9970 + 13711 = ?`. Never build the sum from a story problem's hidden numbers (`operands`): that tells the child which operation to use. If your game gives the whiteboard a sum itself, set `math-expression` from the question's own text, and only when `stackSum(text)` accepts it. The library's story-problem example, `examples/vanilla-html/word-problems.html`, builds the sum from `operands`, so don't copy that into a page that sets `stack-pad`.
- **`handwriting`** (boolean) is passed on to the pad.
- With `stack-pad` and a sum the pad can't do (such as `5 + 7`), there are no tabs. If the pad can't load, the whiteboard stays on Draw and logs one `console.warn`.
- On the Draw tab the Math template button works as before, for + and −.

### In the question box

`<chocabloc-question whiteboard stack-pad>` gives the whiteboard the sum on screen, so a question like `847 ÷ 6 = ?`
gets the Stack it tab. It reads the question's own text, so a story problem gets no pad.

- **`stack-pad`** (boolean) also puts an open whiteboard beside the question when the element is at least 900 px wide. Narrower, it sits above the question.
- **`handwriting`** (boolean) is passed on to the whiteboard.
- **`tool-labels`** (boolean) shows the word "Whiteboard" beside the icon, in a button 44 px tall.
- An open tool, and the work in it, stays until the question's id or text changes.
- If the whiteboard can't load, its button goes back to not pressed and there is one `console.warn`.

## Supported formats

> **Before you write a guard against these:** `normalizeQuestion` rewrites `format`, overrides
> `imageType` and rebuilds `content`. Branch on the normalised question, not the bank row —
> see [`docs/normalizer-contract.md`](docs/normalizer-contract.md) for the full in → out tables.


20-member discriminated union on `format`:

| Format | Image type | Renderer |
|--------|-----------|----------|
| `money` | `coins` | `ChocaCoinPile` (DOM) |
| `text` | — | inline fallback |
| `money_budget_adjust` | `table` | `ChocaTableQuestion` (DOM) |
| `pattern` | `pattern_visual` | `ChocaPatternQuestion` (DOM) |
| `multiplication` | `number_line` | `ChocaNumberLineQuestion` (SVG) |
| `multiplication` | `array` | `ChocaCanvasQuestion` (canvas) |
| `geometry_attributes` | `shape_2d` | `ChocaCanvasQuestion` |
| `geometry_classify` | `shape_2d` / `shape_3d` | `ChocaCanvasQuestion` |
| `geometry_properties` | `shape_2d` / `shape_3d` | `ChocaCanvasQuestion` |
| `geometry_identify` | `shape_2d` / `shape_3d` | `ChocaCanvasQuestion` (the named shape; a 2D one is drawn from optional `points` when they are valid) |
| `geometry_symmetry` | `shape_2d` | `ChocaCanvasQuestion` (the shape, from its name or from optional `points`; never its lines of symmetry) |
| `geometry_classify_triangle` | `shape_2d` | `ChocaCanvasQuestion` (a triangle with its side lengths or angles marked) |
| `geometry_face_identify` | `shape_3d` | `ChocaCanvasQuestion` (a solid with one face highlighted; includes the six pyramids and prisms below) |
| `geometry_volume` | `shape_3d` | `ChocaCanvasQuestion` (a solid with its measurements labelled) |
| `geometry_surface_area` | `shape_3d` | `ChocaCanvasQuestion` (a solid with its measurements labelled) |
| `geometry_circle_convert` | `shape_2d` | `ChocaCanvasQuestion` (a circle with the given radius or diameter) |
| `geometry_figure` | `shape_2d` | `ChocaCanvasQuestion` (one panel, or 3 to 4 lettered panels, of polygons, with optional dashed lines; the answer is the panel or line letter) |
| `pythagorean` | `right_triangle` | `ChocaCanvasQuestion` |
| `geometry_area` | `compound_shape` | `ChocaCanvasQuestion` |
| `geometry_angles` | — | `ChocaCanvasQuestion` |
| `geometry_perimeter` | — | `ChocaCanvasQuestion` |
| `geometry_circumference` | — | `ChocaCanvasQuestion` |
| `geometry_angle_classify` | `angle` | `ChocaCanvasQuestion` |
| `geometry_circle_parts` | `circle_parts` | `ChocaCanvasQuestion` |
| `data_graph` | `bar_graph` / `pictograph` | `ChocaCanvasQuestion` |
| `fraction_concept` | `fraction_visual` | `ChocaCanvasQuestion` |
| `fraction_models` | `fraction_models` | `ChocaCanvasQuestion` (bars, circles, wholes, stacked strips) |
| `fraction_number_line` | `fraction_number_line` | `ChocaCanvasQuestion` (one or two lines, labelled points) |
| `fraction_text` | — | stem only (no picture; the stem is `questionText`) |
| `time` | `analog_clock` | `ChocaCanvasQuestion` |
| `coordinate_distance` | `coordinate_plane` | `ChocaCanvasQuestion` |
| `base10_blocks` | `base10_blocks` | `ChocaCanvasQuestion` |

```ts
type NormalizedQuestion =
  | MoneyQuestion | TextOnlyQuestion | MoneyBudgetAdjustQuestion
  | PatternQuestion | MultiplicationVisualQuestion | GeometryAttributesQuestion
  | GeometryClassifyQuestion | GeometryPropertiesQuestion | PythagoreanQuestion
  | GeometryAreaQuestion | GeometryAnglesQuestion | GeometryPerimeterQuestion
  | GeometryCircumferenceQuestion | GeometryAngleClassifyQuestion
  | GeometryCirclePartsQuestion | DataGraphQuestion | FractionConceptQuestion
  | TimeQuestion | CoordinateDistanceQuestion | Base10BlocksQuestion;
```

## Theming

CSS Custom Properties pierce shadow DOM:

```css
chocabloc-question {
  --cq-coin-size: 64px;
  --cq-coin-penny-img: url('/sprites/penny.png');
  --cq-choice-bg: #D4881F;
  --cq-focus-ring: #1C2B45;
  --cq-frac-fill: #42a5f5; /* fraction pictures: shaded parts */
}
chocabloc-question::part(container) {
  background: #FFF8E5;
  border-radius: 14px;
}
```

Full theming surface: see [`PARTS-AND-VARS.md`](./PARTS-AND-VARS.md).

## Accessibility

Out of the box:
- Roving tabindex on choice buttons (radiogroup convention)
- Arrow Left/Right/Up/Down, Home/End keys
- Space / Enter activation
- `aria-checked` reflects pick state
- `aria-disabled` reflects locked state
- `aria-live="polite"` region announces coin pile composition for screen readers
- Container `aria-label="Question: <stem>"`
- `:focus-visible` outline (default; override via `--cq-focus-ring`)
- Hover transforms wrapped in `@media (prefers-reduced-motion: no-preference)`

## Security

- No `innerHTML` for user content. All stems, choice labels, prompts go through
  `textContent`. Lint rule enforces this in `src/`.
- XSS regression tests cover both coin pile prompts and text-format stems.

## Versioning

- Adding a helper, attribute, event field, part, or CSS var = **minor** bump
- Renaming or removing any of the above = **major** bump
- Lib follows strict semver: `^1.0.0` in `package.json` is safe

## License

MIT
