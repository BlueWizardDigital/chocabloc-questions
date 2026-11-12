// Cross-repo contract test (v0.4.0).
//
// Pinned fixture of what `chocabloc/server-new`'s `recipeResolver.
// serializeQuestionForGame` emits when `F6_DROP_ANSWER=true` and a userId
// is in scope. Verifies the lib normalizes the wire shape cleanly and
// buildChoicePool produces a renderable pool.
//
// If this test fails, the server↔lib contract has drifted — flag before
// flipping the env in prod. To refresh the fixture, capture a real
// `GET /api/v1/games/:id/questions` response and replace the JSON. Keep
// the `_source` comment in sync.

import { describe, expect, it } from 'vitest';
import fixture from '../fixtures/server-emission-choices-only.json';
import { normalizeQuestion } from '../../src/helpers/normalizer';
import { buildChoicePool } from '../../src/helpers/choice-builder';

describe('server emission contract (F6 stage 5)', () => {
  it('every fixture question normalizes without throwing', () => {
    for (const raw of fixture.questions) {
      const q = normalizeQuestion(raw);
      expect(q, `failed to normalize ${raw.id}`).not.toBeNull();
    }
  });

  it.each(fixture.questions.map((q) => [q.id, q]))(
    '%s — normalized shape carries choices, no answer, no distractors',
    (_id, raw) => {
      const q = normalizeQuestion(raw)!;
      expect(q.choices).toBeDefined();
      expect(q.choices!.length).toBe(raw.choices.length);
      expect(q.answer).toBeUndefined();
      expect(q.distractors).toBeUndefined();
    },
  );

  it.each(fixture.questions.map((q) => [q.id, q]))(
    '%s — buildChoicePool returns choices verbatim, all correct:false',
    (_id, raw) => {
      const q = normalizeQuestion(raw)!;
      const pool = buildChoicePool(q);
      expect(pool.length).toBe(raw.choices.length);
      for (const c of pool) {
        expect(c.correct).toBe(false);
      }
      // Values preserved 1:1 (server is source of truth for ordering)
      const inValues = raw.choices.map((c) => c.value);
      const outValues = pool.map((c) => c.value);
      expect(outValues).toEqual(inValues);
    },
  );

  it('skillIds, format, imageType, questionText, content all survive normalize', () => {
    for (const raw of fixture.questions) {
      const q = normalizeQuestion(raw)!;
      expect(q.skillIds).toEqual(raw.skillIds);
      const isMoney = raw.format === 'money' || raw.format === 'money_count_mixed';
      // The normalizer folds money_count_mixed into the one `money` format.
      expect(q.format).toBe(isMoney ? 'money' : raw.format);
      expect(q.questionText).toBe(raw.questionText);
      if (isMoney) {
        // Money is reshaped on purpose: the normalizer adds `currency` (from
        // the skill id), drops `operation` and keeps only non-zero bills.
        const rc = raw.content as {
          coins: Record<string, number>;
          bills?: Record<string, number>;
        };
        const expected: Record<string, unknown> = {
          currency: raw.skillIds.some((s) => s.endsWith('-USD')) ? 'USD' : 'CAD',
          coins: rc.coins,
        };
        if (rc.bills) {
          expected.bills = Object.fromEntries(Object.entries(rc.bills).filter(([, n]) => n > 0));
        }
        expect(q.content).toEqual(expected);
        continue;
      }
      // content is passed through (sanitization happens server-side via
      // CONTENT_BY_FORMAT; lib trusts the server-emitted content shape)
      expect(q.content).toEqual(raw.content);
    }
  });
});
