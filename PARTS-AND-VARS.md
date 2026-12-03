# Theming Surface

Complete catalog of `::part()` names and CSS Custom Properties exposed by
each Tier 2 element. Additions land in minor versions. Removals require a
major bump. Default values shown in parentheses.

Defaults are designed to meet WCAG AA contrast (4.5:1 for text). Consumer
themes are expected to meet the same bar.

## All elements (universal vars)

| Var | Default | Purpose |
|-----|---------|---------|
| `--cq-font` | `system-ui, sans-serif` | Base font stack |
| `--cq-text` | `#222` | Body text color |
| `--cq-bg` | `transparent` | Host background |
| `--cq-section-gap` | `16px` | Vertical rhythm |
| `--cq-focus-ring` | `currentColor` | Focus-visible outline color |

## `<chocabloc-question>` + `<choca-coin-pile>` shared parts

| Part | What it targets |
|------|-----------------|
| `container` | Outer flex column wrapping prompt + canvas + choices |
| `prompt` | Question stem text |
| `canvas` | Visual area (coin pile, graph, etc.). Carries `hidden` on questions that have no picture: `geometry_attributes` (beta.18+), `base10_block_count` (beta.19+), and a `geometry_classify_triangle` whose sides or angles can't make a triangle (beta.19+). A `display` set on this part would show an empty box |

## `<choca-coin-pile>` specific

| Part | What it targets |
|------|-----------------|
| `coin` | Every coin sprite |
| `coin-penny` | Penny coins |
| `coin-nickel` | Nickel coins |
| `coin-dime` | Dime coins |
| `coin-quarter` | Quarter coins |
| `coin-loonie` | Loonie coins (CAD) |
| `coin-toonie` | Toonie coins (CAD) |
| `coin-row` | One row per non-empty denomination (high-to-low order) |
| `coin-row-<name>` | Specific denomination row (e.g. `coin-row-quarter`) |
| `bill-piles` | Wrapper above the coin rows, one pile per bill kind, biggest first. Only on questions that carry bills — v0.7.0-beta.8+ |
| `bill-pile` | Every bill pile (a fan of one kind of bill) — v0.7.0-beta.8+ |
| `bill-pile-<v>` | One kind's pile, `<v>` the face value: `1`, `5`, `10`, `20`, `50`, `100` (e.g. `bill-pile-20`) — v0.7.0-beta.8+ |
| `bill` | Every bill — v0.7.0-beta.8+ |
| `bill-<v>` | Bills of one value (e.g. `bill-20`) — v0.7.0-beta.8+ |
| `bill-label` | The `$<v>` text on the placeholder card drawn when no picture is set — v0.7.0-beta.8+ |

The `bill*` parts, like the `coin*` parts, can't be styled from outside `<chocabloc-question>`: the
coin pile sits in its shadow tree, so `chocabloc-question::part(bill)` doesn't reach it. Set the
`--cq-bill-*` and `--cq-coin-*` variables on the host instead; they inherit through.

| Var | Default | Purpose |
|-----|---------|---------|
| `--cq-container-padding` | `16px` | Padding inside container |
| `--cq-container-bg` | `transparent` | Container background |
| `--cq-container-radius` | `0` | Container border-radius |
| `--cq-container-border` | `none` | Container border |
| `--cq-prompt-size` | `1rem` | Prompt font size |
| `--cq-prompt-weight` | `600` | Prompt font weight |
| `--cq-canvas-justify` | `flex-start` | Coin pile horizontal justify |
| `--cq-canvas-align` | `flex-start` | Coin pile cross-axis alignment of rows |
| `--cq-coin-size` | `56px` | Base coin diameter (toonie/loonie/quarter inherit) |
| `--cq-coin-toonie-size` | `var(--cq-coin-size)` | Toonie diameter override |
| `--cq-coin-loonie-size` | `var(--cq-coin-size)` | Loonie diameter override |
| `--cq-coin-quarter-size` | `var(--cq-coin-size)` | Quarter diameter override |
| `--cq-coin-dime-size` | `40px` | Dime diameter (smaller per physical scale) |
| `--cq-coin-nickel-size` | `43px` | Nickel diameter |
| `--cq-coin-penny-size` | `43px` | Penny diameter |
| `--cq-coin-row-gap` | `8px` | Vertical gap between denomination rows |
| `--cq-coin-overlap-frac` | `-0.25` | Horizontal overlap between same-denom coins as unitless multiplier of the coin's own width (negative = overlap leftward into prior coin). Replaces alpha.4 `--cq-coin-overlap-pct` which resolved against the row, not the coin. |
| `--cq-coin-fallback-bg` | `#d4af37` | Gold disc shown when no sprite URL |
| `--cq-coin-penny-img` | `none` | Penny sprite URL |
| `--cq-coin-nickel-img` | `none` | Nickel sprite URL |
| `--cq-coin-dime-img` | `none` | Dime sprite URL |
| `--cq-coin-quarter-img` | `none` | Quarter sprite URL |
| `--cq-coin-loonie-img` | `none` | Loonie sprite URL |
| `--cq-coin-toonie-img` | `none` | Toonie sprite URL |
| `--cq-coin-<cur>-<name>-img` | `--cq-coin-<name>-img` | Per-currency coin sprite, `<cur>` is `cad` or `usd` (e.g. `--cq-coin-usd-penny-img`). Falls back to the plain variable above, so a CAD penny and a USD penny can look different — v0.7.0-beta.8+ |
| `--cq-bill-<cur>-<value>-img` | unset | Bill picture, e.g. `--cq-bill-cad-20-img`. CAD has 5, 10, 20, 50, 100; USD has 1, 5, 10, 20, 50, 100. Unset draws a light card labelled `$<value>`; `none` draws no picture and no card — v0.7.0-beta.8+ |
| `--cq-bill-width` | `112px` | Width of one bill. The height follows the real note (CAD 512:235, USD 512:218) and the fan step scales with it — v0.7.0-beta.8+ |

**The gold disc** (`--cq-coin-fallback-bg`) is painted only when a coin's picture variable is
unset. A coin with a picture has nothing painted under it, in the pile and in the choice pad
(before beta.8 a gold ring showed under pictured coins). A variable set to `none` draws neither
picture nor gold.

The `<choca-choice-pad>` has a `currency` attribute (`cad` or `usd`) that the library sets, so the
pad's coin pictures use the per-currency variables. Hosts don't set it.

## `<choca-canvas-question>` — base-10 blocks

Applies when `format === 'base10_blocks'`. These vars are read from the host
element via `getComputedStyle` and passed to the canvas draw function.

| Var | Default | Purpose |
|-----|---------|---------|
| `--cq-b10-ones` | `#90caf9` | Unit cube fill |
| `--cq-b10-tens` | `#a5d6a7` | Ten rod fill |
| `--cq-b10-hundreds` | `#ffcc80` | Hundred flat fill |
| `--cq-b10-thousands` | `#ef9a9a` | Thousand cube fill |
| `--cq-b10-stroke` | `#000` | Block stroke/outline color |

## `<choca-canvas-question>` — fraction pictures

Applies when `format` is `fraction_models` or `fraction_number_line`. Read from the host
element via `getComputedStyle`, like the base-10 vars.

| Var | Default | Purpose |
|-----|---------|---------|
| `--cq-frac-fill` | `#42a5f5` | Shaded part fill |
| `--cq-frac-empty` | `#ffffff` | Unshaded part fill |
| `--cq-frac-stroke` | `#1976d2` | Part and number-line outline |
| `--cq-frac-guide` | `#ef4444` | Dashed guide line on stacked strips |
| `--cq-frac-text` | `#1d1d1f` | Labels, captions and tick numbers |

## `<choca-choice-pad>` specific

| Part | What it targets |
|------|-----------------|
| `pad` | Choice button row container |
| `choice` | Every choice button |
| `choice-correct` | Correct choice (review mode marks visually; retry mode post-answer) |
| `choice-wrong` | Student's prior wrong pick (review mode only, requires `student-answer` attr) |
| `choice-other` | Non-correct, non-picked choices (review mode only, dimmed) |
| `choice-coins` | Row of coins inside a coin-list choice (`coin-choices` only) — v0.6.0-beta.14+ |
| `choice-coin`, `choice-coin-<denom>` | One coin in that row; image from `--cq-coin-<denom>-img` — v0.6.0-beta.14+ |

| Var | Default | Purpose |
|-----|---------|---------|
| `--cq-choice-gap` | `8px` | Gap between choice buttons |
| `--cq-choices-padding` | `0` | Padding around choice row |
| `--cq-choice-padding` | `12px 20px` | Padding inside each button |
| `--cq-choice-bg` | `#f0f0f0` | Choice button background |
| `--cq-choice-text` | `inherit` | Choice button text color |
| `--cq-choice-border` | `1px solid #ccc` | Choice button border |
| `--cq-choice-radius` | `8px` | Choice button border-radius |
| `--cq-choice-correct-border` | `#10b981` | Border on correct choice in review mode |
| `--cq-choice-wrong-border` | `#ef4444` | Border on student's wrong pick in review mode |
| `--cq-choice-disabled-opacity` | `0.5` | Opacity for non-marked choices in review mode |
| `--cq-choice-coin-size` | `32px` | Coin size inside a coin-list choice — v0.6.0-beta.14+ |
| `--cq-choice-coin-gap` | `4px` | Gap between those coins — v0.6.0-beta.14+ |
| `--cq-choices-justify` | `normal` | `justify-content` of the choice row; `center` centres a wrapping row — v0.7.0-beta.2+ |
| `--cq-choice-min-height` | `auto` | Minimum height of each choice button — v0.7.0-beta.2+ |
| `--cq-choice-selected-bg` | `--cq-choice-bg` | Background of the picked choice (`aria-checked="true"`) — v0.7.0-beta.2+ |
| `--cq-choice-selected-text` | `--cq-choice-text` | Text color of the picked choice — v0.7.0-beta.2+ |
| `--cq-choice-selected-border` | `--cq-choice-border` | Border of the picked choice — v0.7.0-beta.2+ |
| `--cq-choice-selected-shadow` | `none` | Box shadow on the picked choice — v0.7.0-beta.2+ |
| `--cq-choice-selected-opacity` | `0.6` | Opacity of the picked choice once the pad locks after an answer; the other locked choices stay at `0.6`. `1` keeps it at full strength — v0.7.0-beta.2+ |

With none of the `--cq-choice-selected-*` vars set, the picked choice looks like the others.

### Coin-list choices (`coin-choices`) — v0.6.0-beta.14+

`<choca-coin-pile>` sets `coin-choices` on its pad when the question's
`content.coinChoices` is true. The normalizer sets that for `money_coin_colour`
only, whose answers are sets of coins (v0.6.0-beta.16+; beta.14 set it for every
coin scene). A choice value that is a set of coin names then draws as coins, in
pile order with repeats kept: a comma-joined string as the platform sends it
(`"nickel,quarter"`; a single name is a set of one) or a list. The button's
`aria-label` names the coins; an empty set (`""` or `[]`) reads "None". A value
holding anything but coin names stays text. Display only: the value a pick
reports is the original, unchanged. The other `money_coin_*` formats keep text
labels, since naming the coin is the question. Coin images come from the same
`--cq-coin-<denom>-img` vars as the pile, so a game that themes the pile needs
nothing new.

### Review mode (`answer-mode="review"`) — v0.2.0+

The parent `<chocabloc-question>` element accepts:

| Attribute | Type | Purpose |
|-----------|------|---------|
| `answer-mode="review"` | string | Read-only display: all choices disabled, correct + wrong highlights applied |
| `student-answer` | string | Optional. Marks the matching distractor with `choice-wrong`. String-coerced — `"5"` matches numeric `5` per PC-3. |

`<chocabloc-question>` forwards both attributes through `_passAttrs` to the active visual wrapper (`<choca-canvas-question>`, `<choca-coin-pile>`, `<choca-pattern-question>`, `<choca-table-question>`, `<choca-number-line-question>`), which re-emits them onto the nested `<choca-choice-pad>` via internal `mode` attribute. Public API is `answer-mode` on the parent; consumers should not read child `mode` directly.

`container`, `prompt`, `canvas`, `choices` are re-exported from the inner format renderer (`exportparts`), so `chocabloc-question::part(…)` styles them (beta.17+).

## Slots

| Element | Slot name (M1 subset) | Default content |
|---------|----------------------|-----------------|
| `<choca-coin-pile>` | (slots planned for M2.1 — none in v0.1.0-alpha.0) | — |

Note: v0.1.0-alpha.0 ships with embedded default content in the shadow DOM
(no slot composition). Slot-based override (`prompt`, `canvas`, `choices`)
will land in a later minor version.

## Events

| Event | Detail shape | Fires |
|-------|--------------|-------|
| `rendered` | `{ renderedAt: number }` | After first paint of each question |
| `answered` | `{ questionId, studentAnswer, correct, distractorMatched, skillTags, expected, timeToAnswerMs }` | After consumer picks a choice |
| `skipped` | `{ reason: string }` | Reserved (not emitted by v0 elements) |

All events use `bubbles: true, composed: true` so they cross shadow DOM
boundaries cleanly.

## `<chocabloc-lesson>`

Entry `chocabloc-questions/lesson`. `:host([hidden])` is `display: none`, so the `hidden` attribute hides the player.
Headings use `--cl-font-display`; body text uses `--cl-font-body`, then `--cq-font`, then `system-ui`.
The practice question inside Intro and Check is a `<chocabloc-question>`, so its own `--cq-*` vars and
`::part()` names (above) reach it through the player's shadow root.

| Part | What it targets |
|------|-----------------|
| `panel` | The whole player: border, background, padding |
| `chips` | The row of step chips (Idea, Watch, Quick check, ...) |
| `chip` | One step chip. The current one also has class `on`, finished ones `done` |
| `close` | The Close button (also a `button`) |
| `heading` | The screen heading (an `h2`; it takes focus on each screen) |
| `text` | A line of explanation under the heading |
| `tip` | A hint line (an idea's tip, or the tip after a wrong answer) |
| `result` | The big worked result, such as `43 < 52` |
| `card` | One idea card (a sign, its words and an example) |
| `why` | The card shown after a wrong answer, holding the tip and picture |
| `picture` | The box around a canvas picture |
| `caption` | The words under one base-ten picture, such as "4 tens and 3 ones" |
| `feedback` | The polite live region under the step (right, thanks, could not check) |
| `actions` | The row of buttons at the bottom |
| `button` | Every button. The pale ones also have class `secondary` |
| `read-to-me` | The Read to me button (also a `button`). Absent where the browser has no speech |
| `tap-to-hear` | The big Tap to hear button (also a `button`), shown to a young kid until the page has been tapped, because browsers refuse speech before that. Its tap starts the voice. Absent where the browser has no speech |
| `row` | One row of dots in a counted array (`counted`) or a share picture. In a counted array it has class `on` once counted (a pill-shaped ring), `now` on the newest counted row (a light fill), and `faded` after the counted rows. A share picture's rows have no box of their own (`display: contents`) |
| `row-label` | The words left of a counted array's row, such as "2 rows". Empty until the row is counted |
| `row-total` | The running total right of a counted array's row, such as "6". Empty until the row is counted |
| `long-division` | The written long division beside a share picture's dots. It wraps below them on a narrow screen |

The young look's counting pictures (ten frames of animals or coloured blocks, and animal arrays) are plain
elements inside `picture`. They add no parts: lines and the crossed-out mark use `--cl-ink`, and the block
colours and the faint outline round each of a frame's ten places (a fixed `rgba`) are fixed.

The share pictures and the counted arrays of dots come from a lazy chunk. A counted array's dots keep the
canvas array's fixed blues, and the newest row's light fill is a fixed `rgba` of the default `--cl-left`.
The long division's text and lines use `--cl-ink`, and each part's digits and lines take that part's colour.

| Var | Default | Purpose |
|-----|---------|---------|
| `--cl-share-1` | `#1C2B45` | A share picture's first part: its dots, label and long-division lines |
| `--cl-share-2` | `#1f8a7a` | A share picture's second part |
| `--cl-left` | `#E8873A` | The leftovers, their label, R and the remainder, the rings round counted rows, and their running totals |
| `--cl-spot` | `#c9bda9` | The dashed spots of a share's dots not given yet |

| Var | Default | Purpose |
|-----|---------|---------|
| `--cl-font-display` | `var(--cl-font-body, var(--cq-font, system-ui))` | Headings, buttons, big numbers |
| `--cl-font-body` | `var(--cq-font, system-ui)` | Body text |
| `--cl-bg` | `#fff8ec` | Panel background |
| `--cl-ink` | `#2b2118` | Text and drawing colour |
| `--cl-accent` | `#ffcf33` | Main buttons, the current chip, highlights |
| `--cl-border` | `#2b2118` | Border and button-edge colour |
| `--cl-radius` | `16px` | Corner radius of the panel, cards and buttons |

| Event | Detail shape | Fires |
|-------|--------------|-------|
| `lesson-done` | Help: `{ mode: 'help' }`. Intro: `{ mode: 'intro', skillId, outcome: 'passed' \| 'passedEasier' \| 'notYet' \| 'incomplete', startSkillId, quickCheck, yourTurn, tryAgain?, incompleteStep? }`. Check: `{ mode: 'check', right, of, unsure, bySkill }`. Each score is `{ right, of, unsure }` | Once, when the kid finishes (Back to the game, or Play). The run then reports nothing more |
| `lesson-close` | `{ step }` (the id of the screen Close was pressed on) | When the kid closes before the end. The run then reports nothing more. On the Intro and Check done screen, Close sends `lesson-done` instead |
| `lesson-answer` | `{ step, skillId, question, studentAnswer, outcome }` (`step`: `quickCheck`, `yourTurn`, `tryAgain` or `check`; `outcome`: `right`, `wrong` or `unsure`; `question` is the host's own object) | After each checked answer, or "I'm not sure yet". The only place to record answers |
| `lesson-error` | `{ reason }` | `unsupported-version` or `invalid` (the lesson file), `no-questions` (nothing arrived, or the practice code did not load), `no-validator` (no `validateAnswer`), `validation-unavailable` (a check failed; the kid can try again) |
| `lesson-help` | `{ eventId, family, strategy, thumb, fact, beforeAnswer: false, triesBefore: null }` (a `help-record`, below, plus the last two) | Try again in the multiplication and division fact lessons: once each time the kid leaves a strategy in the help panel. That includes moving on, or the lesson's Close, with the panel still open (`thumb: null`, sent before `lesson-close`). A run the host replaced or removed sends nothing more, so a panel open at that moment goes unrecorded. The panel's own `help-*` events stop inside the player |

All events use `bubbles: true, composed: true`.

## `<chocabloc-help>`

Entry `chocabloc-questions/help`. `:host([hidden])` is `display: none`, and a closed panel takes no space.
It takes its look from the same `--cl-*` vars as `<chocabloc-lesson>` (`--cl-font-display`, `--cl-font-body`,
`--cl-bg`, `--cl-ink`, `--cl-accent`, `--cl-border`, `--cl-radius`, and `--cl-left` for the rings and running
totals), so a game themes both at once. It adds no vars. The blocks keep the counted dots' fixed blues.

| Part | What it targets |
|------|-----------------|
| `panel` | The whole panel: border, background, padding. It has class `young` for grades K to 3 (bigger words and objects) |
| `way` | The line above the nudge, such as "Way 1 of 4: Equal groups", with "Let's look at this one again." in front once 👎 has wrapped |
| `text` | The nudge. It takes focus on `open()`, and is a polite live region |
| `picture` | The box around the step's picture. Hidden when the step has none, and always with `draw: 'strip'`. `aria-hidden`: the words say what a kid needs to hear |
| `row` | One row of a rows or deal picture. In a rows picture it has class `on` once counted, `now` on the newest counted row, and `faded` after the counted rows |
| `row-total` | The running total right of a row. Empty until the row is counted, and always empty on the last row |
| `button` | Every button |
| `back` | Back (also a `button`). Disabled on a way's first step |
| `more` | Show me more (also a `button`). Disabled on a way's last step |
| `thumb-up` | 👍 (also a `button`) |
| `thumb-down` | 👎 (also a `button`) |
| `close` | Close help (also a `button`) |
| `tap-to-hear` | The big Tap to hear button (also a `button`), shown to a young kid until the page has been tapped. Absent where the browser has no speech, and while `muted` |

| Attribute | Type | Purpose |
|-----------|------|---------|
| `muted` | boolean | The game's Mute, mirrored by the `muted` property. While it is set, a young kid's panel says nothing by itself and shows no Tap to hear, and setting it stops any speech at once. Removing it doesn't say the step on screen again; the next step speaks as usual. Words and pictures don't change. The panel has no Read to me of its own |

**`data-help-role`.** Every number the panel prints in the words or on a picture sits in an element with
`data-help-role`: `given` (the question shows it), `anchor` (a fact help starts from) or `partial` (a running
total or a count so far). It is there so tests can check numbers by role. A number with two roles takes the
non-given one. The "Way 1 of 4" line is the one place with no role: it is a position count, not a math number
(Ruling 25, approved by David).

| Event | Detail shape | Fires |
|-------|--------------|-------|
| `help-step` | `{ strategy, index, points }` (`index` counts from 0; `points` are `{ a, b }` facts for a game's own grid) | Each time a step shows |
| `help-record` | `{ eventId, family, strategy, thumb, fact }` (`eventId` is a UUID v4; `thumb` is `up`, `down` or `null`; `fact` is `7x8` or `24÷4`) | Once each time a strategy is left: 👍, 👎, Close help, `close()`, a new `fact`, or removing the element. Not for the fallback line, which shows no strategy |
| `help-close` | `{}` | When the panel closes. Clear any highlight here |

All events use `bubbles: true, composed: true`. None carries anything about the answer.

A `help-record` and `help-close` sent because the element was removed don't reach `document`, and a parent
hears them only if it was removed too. Listen on the element.

## `<choca-stack-pad>`

Entry `chocabloc-questions/elements/stack-pad`. `:host([hidden])` is `display: none`. It doesn't read `--cq-font` or
`--cq-focus-ring`.

| Attribute | Purpose |
|-----------|---------|
| `math-expression` | The sum, such as `847 ÷ 6` or `What is 4,785 + 2,346?`. A text `stackSum` refuses draws nothing |
| `handwriting` | Boolean. Shows the Tap/Write switch, which starts on Tap. Write shows `<choca-number-writer>` |

`clear()` empties every box. It fires no events.

| Part | What it targets |
|------|-----------------|
| `sp-panel` | The whole pad: border, background, padding |
| `sp-box` | Every box a kid fills, the small carry and borrow boxes and the bring-down arrow included |
| `sp-key` | The number keys, Erase and Next, and Write's Clear |

| Var | Default | Purpose |
|-----|---------|---------|
| `--cq-stack-bg` | `#fff` | Pad background |
| `--cq-stack-border` | `#F0E2CC` | Pad border |
| `--cq-stack-shadow` | `#F3E6D2` | The edge under the pad |
| `--cq-stack-ink` | `#1C2B45` | Digits, lines and the division bar |
| `--cq-stack-ink-soft` | `#4A5878` | The R before the remainder, Erase and Next |
| `--cq-stack-ink-faint` | `#6B7890` | Crossed-out digits and the faint 0 |
| `--cq-stack-note` | `#55627A` | The line under the keys |
| `--cq-stack-accent` | `#E8873A` | The highlighted box |
| `--cq-stack-accent-glow` | `rgba(232, 135, 58, .28)` | The glow round it |
| `--cq-stack-accent-dark` | `#B35A14` | The + − × signs, the crossing-out line, Start over and the focus ring |
| `--cq-stack-box-bg` | `#fff` | Box background |
| `--cq-stack-box-border` | `#C5CFDF` | Box border |
| `--cq-stack-box-border-hover` | `#8F9DB6` | Box border under the mouse, and the arrow box's dashes |
| `--cq-stack-arrow-bg` | `#F7F9FC` | The bring-down arrow's background |
| `--cq-stack-cross-hover` | `#E2CFAF` | The dashes round a digit that can be crossed out, under the mouse |
| `--cq-stack-gold`, `--cq-stack-gold-bg` | `#E2AE45`, `#FFF4D6` | Carry and borrow boxes: border and background |
| `--cq-stack-teal`, `--cq-stack-teal-bg` | `#55C7AE`, `#E3F7F2` | Multiplying by the ones: boxes, carries and label. The first is also a brought-down digit's border |
| `--cq-stack-teal-dark` | `#0B6E5B` | That label's text, the arrow, and the dot under a digit already brought down |
| `--cq-stack-grape`, `--cq-stack-grape-bg` | `#B486CC`, `#F3E8F8` | Multiplying by the tens: boxes, carries and label |
| `--cq-stack-grape-dark` | `#6E2F8C` | That label's text |
| `--cq-stack-orange`, `--cq-stack-orange-bg` | `#EBA36E`, `#FDEBDD` | Long division's answer boxes, and the carries of a multiplication's total |
| `--cq-stack-key-bg` | `#fff` | Number key background |
| `--cq-stack-key-alt-bg` | `#F7F4EE` | Erase and Next background |
| `--cq-stack-key-border` | `#DCE3EE` | Key border, and the writing square's |
| `--cq-stack-square-bg` | `#FFFDF8` | The writing square's background |
| `--cq-stack-square-line` | `#EEE6D6` | The line to write on |

## `<choca-number-writer>`

Entry `chocabloc-questions/elements/number-writer`. A square 224 px wide. It has no attributes and no parts. Its colours are
the `--cq-stack-*` variables above: `square-bg`, `square-line`, `key-border`, `ink` (the writing and the message) and
`ink-soft`.

| Event | Detail shape | Fires |
|-------|--------------|-------|
| `number-written` | `{ value }` (the digits, such as `"13"`) | 0.9 seconds after the pen lifts, when the number was read |
| `number-unsure` | none | Instead, when the reader was under 70% sure. The square says "Not sure. Try again" |
| `number-unavailable` | none | When the reader can't load. It tries again the next time the element is added to the page |

The events don't bubble, so listen on the element. The page doesn't hear the pen's own pointer, mouse and touch events either.

`clear()` wipes the square and `say(text)` shows a short message over it. `hasInk` is true until the number in it has been
read. `take()` reads it without waiting and fires no event: it gives the digits, `''` when not sure, or `null` for no number,
and a promise of one of those while the reader is still loading.

## `<choca-whiteboard>` Stack it tab

| Attribute | Purpose |
|-----------|---------|
| `stack-pad` | Boolean. Shows the Stack it and Draw tabs when `math-expression` is a sum `stackSum` accepts. Off: the whiteboard is unchanged |
| `handwriting` | Boolean. Passed on to the pad, which then offers Write |

| Part | What it targets |
|------|-----------------|
| `wb-tabs` | The row holding the two tabs |
| `wb-tab` | A tab button. `data-tab` is `stack` or `draw`; the selected one has `aria-pressed="true"`. The tab colours follow `--cq-stack-ink` and `--cq-stack-ink-soft` |

The pad on the Stack it tab draws no card of its own, so there is one card: the whiteboard's.

## `<chocabloc-question>` tools

| Attribute | Purpose |
|-----------|---------|
| `stack-pad` | Boolean. Gives the whiteboard the sum on screen, for its Stack it tab. From 900 px wide, an open whiteboard sits beside the question |
| `handwriting` | Boolean. Passed on to the whiteboard, with `stack-pad` |
| `tool-labels` | Boolean. Shows each tool's name beside its icon, in a button 44 px tall. Its colours are `--cq-stack-ink`, `--cq-stack-ink-soft`, `--cq-stack-key-bg` and `--cq-stack-key-border`, not the `--cq-tool-*` ones |
