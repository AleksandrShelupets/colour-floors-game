import test from 'node:test';
import assert from 'node:assert/strict';
import { chooseMove, choosePenaltyTiles } from '../../src/ai/ai.js';
import { legalMoves } from '../../src/core/moves.js';
import { getPlayerView } from '../../src/core/view.js';
import { createRng } from '../../src/core/rng.js';
import { startRound, runRound, fixtureView, layerOf, pool, tile, cfg } from './support.js';

const LEVELS = ['easy', 'medium', 'hard'];

test('Story4: every level returns only legal moves (or pass) across all variants', () => {
  for (const variant of ['classic', 'tandem', 'solitaire', 'whites', 'blacks', 'both']) {
    for (const d of LEVELS) {
      const { state } = startRound(variant, { seed: 3 });
      runRound(state, {
        difficulty: d,
        seed: 3,
        observe(view) {
          if (view.phase !== 'play') return;
          const move = chooseMove(view, d, createRng(17));
          const legal = legalMoves(view);
          const ok = move.type === 'pass' ? legal.every((m) => m.type === 'pass') : legal.some((m) => deepEq(m, move));
          assert.ok(ok, `${variant}/${d}`);
        },
      });
    }
  }
});

const deepEq = (a, b) => {
  try {
    assert.deepEqual(a, b);
    return true;
  } catch {
    return false;
  }
};

// blue/blue junction on layer 1 (layer-2 double available) + corners still open so red-green has layer-1 options.
function penaltyChoiceView() {
  const hand = [tile('blue', 'blue'), tile('red', 'green')];
  const [a, b] = pool(hand.map((t) => t.id));
  const layer = layerOf([
    [a, [2, 1], 'blue', [2, 2], 'blue'],
    [b, [2, 3], 'blue', [2, 4], 'blue'],
  ]);
  return fixtureView({ layers: [layer], hand });
}

test('Story4: "medium" prefers the move that gives the next player a penalty', () => {
  const view = penaltyChoiceView();
  assert.ok(legalMoves(view).some((m) => m.type === 'place' && m.placements[0].layer === 1), 'layer-1 alternative exists');
  for (let seed = 1; seed <= 6; seed++) {
    const m = chooseMove(view, 'medium', createRng(seed));
    assert.equal(m.type, 'place');
    assert.equal(m.placements[0].layer, 2);
  }
});

test('Story4: same seed gives the same move (deterministic AI)', () => {
  const view = penaltyChoiceView();
  for (const d of LEVELS) {
    assert.deepEqual(chooseMove(view, d, createRng(99)), chooseMove(view, d, createRng(99)), d);
  }
});

test('Story4: penalty tiles come from the AI own hand, exact count, no duplicates', () => {
  const { state } = startRound('classic', { seed: 6 });
  const view = getPlayerView(state, 'ai1');
  for (const d of LEVELS) {
    const ids = choosePenaltyTiles(view, 2, d, createRng(4));
    const hand = new Set(view.me.hand.map((t) => t.id));
    assert.equal(ids.length, 2);
    assert.equal(new Set(ids).size, 2);
    assert.ok(ids.every((id) => hand.has(id)));
  }
});

test('Story4: "hard" decides in under a second', () => {
  const view = penaltyChoiceView();
  const t0 = performance.now();
  chooseMove(view, 'hard', createRng(1));
  assert.ok(performance.now() - t0 < 1000);
});

test('Story4: "hard" beats "easy" in at least 60% of 30 head-to-head rounds', () => {
  let wins = 0;
  const N = 30;
  for (let i = 1; i <= N; i++) {
    const hardSeat = i % 2 ? 'human' : 'ai1';
    const { state } = startRound('classic', { aiCount: 1, seed: 100 + i });
    const { result } = runRound(state, {
      seed: i,
      difficulty: { human: hardSeat === 'human' ? 'hard' : 'easy', ai1: hardSeat === 'ai1' ? 'hard' : 'easy' },
    });
    const other = hardSeat === 'human' ? 'ai1' : 'human';
    if (result.scores[hardSeat] > result.scores[other]) wins++;
  }
  assert.ok(wins >= 18, `hard won only ${wins}/${N}`);
});
