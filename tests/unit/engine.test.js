import test from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../../src/core/rng.js';
import { createTileSet } from '../../src/core/tiles.js';
import { isRegionFillable, createsHole, emptyLayer } from '../../src/core/board.js';
import { canCover } from '../../src/core/colourRules.js';
import { applyMove, IllegalMoveError } from '../../src/core/round.js';
import { parseSave, serializeGame } from '../../src/core/save.js';
import { startRound, layerOf, tile } from '../acceptance/support.js';

test('rng: same state continues the same sequence', () => {
  const a = createRng(42);
  a.next();
  const b = createRng(a.getState());
  assert.deepEqual([a.next(), a.int(10), a.next()], [b.next(), b.int(10), b.next()]);
  assert.deepEqual(createRng(7).shuffle([1, 2, 3, 4, 5]), createRng(7).shuffle([1, 2, 3, 4, 5]));
});

test('tiles: every colour pair appears exactly once', () => {
  const keys = createTileSet().map((t) => [t.a, t.b].sort().join());
  assert.equal(new Set(keys).size, 36);
});

test('board: simplified hole rule documents its limits (proposal 2a)', () => {
  const cells = (n) => Array.from({ length: n }, (_, i) => [0, i]);
  assert.equal(isRegionFillable(cells(1)), false);
  assert.equal(isRegionFillable(cells(3)), false);
  assert.equal(isRegionFillable(cells(4)), true);
  const tTetromino = [[0, 0], [0, 1], [0, 2], [1, 1]];
  assert.equal(isRegionFillable(tTetromino), true, 'T shape is even but not tileable; accepted by the simplified rule');
});

test('board: a first-layer placement that strands one cell creates a hole', () => {
  const l = emptyLayer();
  for (let c = 1; c < 6; c++) l[0][c] = { tileId: 99, colour: 'red' };
  const board = [l];
  const p = { tileId: 1, layer: 1, cells: [[1, 0], [1, 1]], colours: ['red', 'red'] };
  assert.equal(createsHole(board, p), true);
});

test('colour rules: key cases from the manual', () => {
  assert.equal(canCover('none', ['blue', 'red'], ['blue', 'red'], false), true);
  assert.equal(canCover('none', ['blue', 'red'], ['blue', 'white'], false), false);
  assert.equal(canCover('whites', ['green', 'green'], ['white', 'white'], true), true);
  assert.equal(canCover('whites', ['green', 'red'], ['white', 'white'], false), false);
  assert.equal(canCover('blacks', ['black', 'red'], ['blue', 'red'], false), true);
  assert.equal(canCover('blacks', ['black', 'white'], ['white', 'white'], false), false);
  assert.equal(canCover('both', ['blue', 'black'], ['blue', 'white'], false), false);
  assert.equal(canCover('both', ['black', 'white'], ['blue', 'white'], false), true);
  assert.equal(canCover('both', ['blue', 'green'], ['blue', 'white'], false), true);
});

function junctionState(handIds, reserve = []) {
  const { state } = startRound('classic', { aiCount: 1, seed: 3 });
  state.seat = 0;
  state.currentPlayerId = 'human';
  state.cornersOpen = false;
  state.board = [layerOf([[30, [2, 1], 'blue', [2, 2], 'blue'], [31, [2, 3], 'blue', [2, 4], 'blue']])];
  state.players[0].hand = handIds;
  state.players[1].hand = [34, 35];
  state.reserve = reserve;
  return state;
}
const junctionMove = (id) => ({
  type: 'place',
  placements: [{ tileId: id, layer: 2, cells: [[2, 2], [2, 3]], colours: ['blue', 'blue'] }],
});

test('turn flow: empty reserve makes the mover choose the penalty tiles from their hand', () => {
  const d = tile('blue', 'blue').id;
  const state = junctionState([d, 1, 2]);
  const { state: next } = applyMove(state, junctionMove(d));
  assert.equal(next.phase, 'givePenalty');
  assert.deepEqual(next.pendingPenalty, { fromId: 'human', toId: 'ai1', fromHand: 1 });
  const { state: after } = applyMove(next, { type: 'givePenalty', tileIds: [2] });
  assert.equal(after.players[1].hand.length, 3);
  assert.equal(after.players[0].hand.length, 1);
  assert.equal(after.currentPlayerId, 'ai1');
  assert.throws(() => applyMove(next, { type: 'givePenalty', tileIds: [5] }), IllegalMoveError);
});

test('turn flow: refill happens before the penalty is taken from the reserve', () => {
  const d = tile('blue', 'blue').id;
  const state = junctionState([d, 1, 2, 3, 4], [10, 11]);
  const { state: next } = applyMove(state, junctionMove(d));
  assert.equal(next.players[0].hand.length, 5);
  assert.equal(next.players[1].hand.length, 3);
  assert.equal(next.reserve.length, 0);
});

test('turn flow: last tile with an empty reserve leaves the game and scores the other hands', () => {
  const d = tile('blue', 'blue').id;
  const state = junctionState([d]);
  const { state: next, events } = applyMove(state, junctionMove(d));
  assert.equal(next.phase, 'roundOver');
  assert.equal(next.result.scores.human, 2);
  assert.equal(next.result.scores.ai1, 0);
  assert.ok(events.some((e) => e.type === 'playerOut' && e.points === 2));
});

test('save: structural corruption is rejected', () => {
  const start = startRound('classic');
  const good = JSON.parse(serializeGame({ match: start.match, state: start.state }));
  const mutate = (fn) => {
    const copy = structuredClone(good);
    fn(copy);
    return JSON.stringify(copy);
  };
  const bad = [
    mutate((g) => (g.state.phase = 'dancing')),
    mutate((g) => (g.state.currentPlayerId = 'nobody')),
    mutate((g) => g.state.players[0].hand.push(g.state.players[1].hand[0])),
    mutate((g) => g.state.reserve.pop()),
    mutate((g) => (g.match.rngState = 2 ** 40)),
    mutate((g) => (g.match.config.difficulty = 'godlike')),
    mutate((g) => {
      const l1 = Array.from({ length: 6 }, () => Array(6).fill(null));
      const l2 = Array.from({ length: 6 }, () => Array(6).fill(null));
      l2[0][0] = { tileId: 0, colour: 'red' };
      l2[0][1] = { tileId: 0, colour: 'red' };
      g.state.board = [l1, l2];
      g.state.reserve = g.state.reserve.filter((id) => id !== 0);
      for (const p of g.state.players) p.hand = p.hand.filter((id) => id !== 0);
    }),
  ];
  for (const raw of bad) assert.equal(parseSave(raw).ok, false);
  assert.equal(parseSave(JSON.stringify(good)).ok, true);
});
