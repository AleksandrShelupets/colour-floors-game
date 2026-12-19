import test from 'node:test';
import assert from 'node:assert/strict';
import { handSize } from '../../src/core/variants.js';
import { getPlayerView } from '../../src/core/view.js';
import { applyMove } from '../../src/core/round.js';
import { startRound, runRound } from './support.js';

const VARIANTS = ['classic', 'tandem', 'solitaire', 'whites', 'blacks', 'both'];
const boardTileIds = (board) => {
  const ids = new Set();
  for (const layer of board) for (const row of layer) for (const c of row) if (c) ids.add(c.tileId);
  return ids;
};

test('Stories2-5: full rounds terminate for every variant and conserve all 36 tiles at every decision', () => {
  for (const variant of VARIANTS) {
    for (const seed of [1, 2, 3]) {
      const { state } = startRound(variant, { seed });
      runRound(state, {
        seed,
        observe(view) {
          const inHands = view.players.reduce((s, p) => s + p.handCount, 0);
          const onBoard = boardTileIds(view.board).size;
          assert.equal(onBoard + inHands + view.reserveCount, 36, `${variant}/${seed}`);
        },
      });
    }
  }
});

test('Story3: after a move the mover is refilled to hand size while the reserve lasts', () => {
  for (const variant of ['classic', 'whites', 'blacks', 'tandem']) {
    const hs = handSize(variant);
    const { state } = startRound(variant, { seed: 4 });
    runRound(state, {
      seed: 4,
      observe(view) {
        if (view.phase === 'play' && view.reserveCount > 0) {
          assert.ok(view.me.hand.length >= hs, `${variant}: ${view.me.hand.length} < ${hs}`);
        }
      },
    });
  }
});

test('Story2: "both" - the acting player always holds a freshly drawn tile', () => {
  const { state } = startRound('both', { seed: 5 });
  runRound(state, {
    seed: 5,
    observe(view) {
      if (view.phase === 'play') assert.ok(view.me.hand.length >= 1);
    },
  });
});

test('Story3: penalty equals sum of (layer-1) per placed tile and never exceeds what was due', () => {
  let sawPenalty = false;
  for (const variant of ['classic', 'tandem', 'whites']) {
    for (let seed = 1; seed <= 12; seed++) {
      const { state } = startRound(variant, { seed });
      const { events } = runRound(state, { seed });
      events.forEach((e, i) => {
        if (e.type !== 'placed') return;
        const due = e.placements.reduce((s, p) => s + (p.layer - 1), 0);
        assert.equal(e.penaltyDue, due);
        const pens = [];
        for (let j = i + 1; j < events.length && events[j].type === 'penalty'; j++) pens.push(events[j]);
        const paid = pens.reduce((s, p) => s + p.fromReserve + p.fromHand, 0);
        assert.ok(paid <= due);
        if (due > 0) sawPenalty = true;
        for (const p of pens) assert.notEqual(p.toId, e.playerId);
      });
    }
  }
  assert.ok(sawPenalty, 'seeded simulations should include at least one upper-layer move');
});

test('Story3: solitaire never produces penalties', () => {
  for (let seed = 1; seed <= 10; seed++) {
    const { state } = startRound('solitaire', { seed });
    const { events } = runRound(state, { seed });
    assert.equal(events.some((e) => e.type === 'penalty'), false);
  }
});

test('Story4: PlayerView hides other hands and the reserve order', () => {
  const { state } = startRound('classic', { seed: 8 });
  const v = getPlayerView(state, 'human');
  assert.equal('reserve' in v, false);
  assert.ok(v.players.every((p) => !('hand' in p)));
  const mine = new Set(v.me.hand.map((t) => t.id));
  assert.equal(v.unseenTiles.length, 36 - boardTileIds(v.board).size - v.me.hand.length);
  assert.ok(v.unseenTiles.every((t) => !mine.has(t.id)));
  const other = getPlayerView(state, 'ai1');
  assert.notDeepEqual(other.me.hand.map((t) => t.id), v.me.hand.map((t) => t.id));
});

test('Story2: an illegal move is rejected with a reason and does not mutate the state', () => {
  const { state } = startRound('classic', { seed: 9 });
  const snapshot = structuredClone(state);
  const actor = state.currentPlayerId;
  const bogus = { type: 'place', placements: [{ tileId: 9999, layer: 1, cells: [[0, 0], [0, 1]], colours: ['red', 'red'] }] };
  assert.throws(() => applyMove(state, bogus), (e) => e.name === 'IllegalMoveError' && typeof e.reason === 'string');
  assert.deepEqual(state, snapshot);
  assert.equal(getPlayerView(state, actor).phase, 'play');
});
