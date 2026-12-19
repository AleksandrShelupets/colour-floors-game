import test from 'node:test';
import assert from 'node:assert/strict';
import { startRound, runRound, playMatch, cfg } from './support.js';

test('Story5: finished/blocked rounds rank players: last gets 0, scores never increase down the ranking', () => {
  for (const variant of ['classic', 'whites']) {
    for (const aiCount of [1, 2, 3]) {
      for (let seed = 1; seed <= 6; seed++) {
        const { state } = startRound(variant, { aiCount, seed });
        const { result } = runRound(state, { seed });
        assert.ok(['finished', 'blocked'].includes(result.reason));
        const order = result.finishOrder;
        assert.equal(order.length, aiCount + 1);
        const s = order.map((id) => result.scores[id]);
        assert.equal(s.at(-1), 0);
        assert.ok(s.every((x, i) => i === 0 || s[i - 1] >= x), JSON.stringify(s));
        assert.ok(s.every((x) => Number.isInteger(x) && x >= 0));
      }
    }
  }
});

test('Story5: solitaire score = sum of per-layer bonuses - unplaced + 5 only when all 36 are placed', () => {
  for (let seed = 1; seed <= 8; seed++) {
    const { state } = startRound('solitaire', { seed });
    const { result } = runRound(state, { seed });
    assert.equal(result.reason, 'solitaireEnd');
    const b = result.solitaireBreakdown; // byLayer[i] = tiles placed on layer i+1
    const placed = b.byLayer.reduce((s, n) => s + n, 0);
    assert.equal(placed + b.unplaced, 36);
    assert.equal(b.bonus, b.unplaced === 0 ? 5 : 0);
    const expected = b.byLayer.reduce((s, n, i) => s + n * i, 0) - b.unplaced + b.bonus;
    assert.equal(result.scores.human, expected);
  }
});

test('Story5: tandem scores are kept per team as the sum of the partners', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const { state } = startRound('tandem', { seed });
    const { result } = runRound(state, { seed });
    const s = result.scores;
    assert.equal(result.teamScores.A, s.human + s.ai2);
    assert.equal(result.teamScores.B, s.ai1 + s.ai3);
  }
});

test('Story5: "7 rounds" match ends exactly after round 7 and winners hold the top total', () => {
  const { rounds, mr } = playMatch(cfg('classic', { aiCount: 2, matchLength: 'rounds7', seed: 11 }));
  assert.equal(rounds.length, 7);
  rounds.forEach((r, i) => assert.equal(r.mr.finished, i === 6));
  const top = Math.max(...Object.values(mr.totals));
  assert.ok(mr.winners.length >= 1);
  assert.ok(mr.winners.every((id) => mr.totals[id] === top));
});

test('Story5: "to 17" match ends as soon as someone reaches 17; equal tops share the win', () => {
  const { rounds, mr } = playMatch(cfg('classic', { aiCount: 2, matchLength: 'points17', seed: 21 }));
  rounds.forEach((r) => assert.equal(r.mr.finished, Object.values(r.mr.totals).some((t) => t >= 17)));
  assert.equal(mr.finished, true);
  const top = Math.max(...Object.values(mr.totals));
  assert.ok(top >= 17);
  assert.ok(mr.winners.every((id) => mr.totals[id] === top));
});

test('Story5: tandem match totals are keyed by team', () => {
  const { mr } = playMatch(cfg('tandem', { matchLength: 'rounds7', seed: 31 }));
  assert.deepEqual(Object.keys(mr.totals).sort(), ['A', 'B']);
  assert.ok(mr.winners.every((w) => w === 'A' || w === 'B'));
});
