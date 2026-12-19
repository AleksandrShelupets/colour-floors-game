import test from 'node:test';
import assert from 'node:assert/strict';
import { SAVE_VERSION, serializeGame, parseSave } from '../../src/core/save.js';
import { applyMove } from '../../src/core/round.js';
import { getPlayerView } from '../../src/core/view.js';
import { chooseMove, choosePenaltyTiles } from '../../src/ai/ai.js';
import { createRng } from '../../src/core/rng.js';
import { startRound } from './support.js';

function advance(state, n, seed = 1) {
  const rng = createRng(seed);
  for (let i = 0; i < n && state.phase !== 'roundOver'; i++) {
    const view = getPlayerView(state, state.currentPlayerId);
    const move =
      state.phase === 'givePenalty'
        ? { type: 'givePenalty', tileIds: choosePenaltyTiles(view, view.pendingPenalty.fromHand, 'easy', rng) }
        : chooseMove(view, 'easy', rng);
    state = applyMove(state, move).state;
  }
  return state;
}

test('Save: round-trip restores an identical mid-round state and continues identically', () => {
  const start = startRound('classic', { seed: 5 });
  const state = advance(start.state, 7);
  const res = parseSave(serializeGame({ match: start.match, state }));
  assert.equal(res.ok, true);
  assert.deepEqual(res.state, state);
  assert.deepEqual(res.match, start.match);
  const a = advance(state, 10, 2);
  const b = advance(res.state, 10, 2);
  assert.deepEqual(a, b);
});

test('Save: the serialized record carries the version', () => {
  const start = startRound('classic');
  assert.equal(JSON.parse(serializeGame({ match: start.match, state: start.state })).v, SAVE_VERSION);
  assert.equal(SAVE_VERSION, 1);
});

test('Save: broken, foreign or outdated records are rejected without throwing', () => {
  const start = startRound('classic');
  const good = JSON.parse(serializeGame({ match: start.match, state: start.state }));
  const cases = ['', 'not json{', 'null', '[]', '{}', JSON.stringify({ ...good, v: SAVE_VERSION + 1 })];
  for (const raw of cases) {
    const r = parseSave(raw);
    assert.equal(r.ok, false, raw.slice(0, 30));
    assert.equal(typeof r.reason, 'string');
  }
});
