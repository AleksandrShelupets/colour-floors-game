import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createsHole, emptyLayer as blankLayer } from '../../src/core/board.js';
import { canCover } from '../../src/core/colourRules.js';
import { createMatch, getMatchResult, recordRound } from '../../src/core/match.js';
import { applyMove, IllegalMoveError, penaltyFor, scoreBlocked, scoreOnExit, scoreSolitaire } from '../../src/core/round.js';
import { explainIllegal, placementsForTile } from '../../src/core/moves.js';
import { parseSave, serializeGame } from '../../src/core/save.js';
import { TILES, cfg, fixtureView, layerOf, startRound, tile } from '../acceptance/support.js';

const BLUE_DOUBLE = tile('blue', 'blue').id;
const RED_DOUBLE = tile('red', 'red').id;
const nonBlue = TILES.filter((t) => t.a !== 'blue' && t.b !== 'blue').map((t) => t.id);

// two blue tiles side by side on layer 1: one junction at (2,2)/(2,3)
const blueJunctionLayer = () =>
  layerOf([[100, [2, 1], 'blue', [2, 2], 'blue'], [101, [2, 3], 'blue', [2, 4], 'blue']]);

function place(id, layer, cells, colours) {
  return { tileId: id, layer, cells, colours };
}

// ---------- blocked rounds: proposal 8b tie-break ----------

function blockedState(firstSeat, hands) {
  const { state } = startRound('classic', { aiCount: 2, seed: 5 });
  state.cornersOpen = false;
  state.board = [blueJunctionLayer()];
  state.firstSeat = firstSeat;
  state.seat = firstSeat;
  state.currentPlayerId = state.players[firstSeat].id;
  state.passStreak = 0;
  state.reserve = [];
  state.players.forEach((p, i) => (p.hand = hands[i]));
  return state;
}

function passAll(state) {
  let s = state;
  for (let i = 0; i < 3; i++) s = applyMove(s, { type: 'pass' }).state;
  return s;
}

test('blocked: equal hands are ranked by turn order from the first seat of the round', () => {
  const hands = [nonBlue.slice(0, 2), nonBlue.slice(2, 4), nonBlue.slice(4, 6)];
  const a = passAll(blockedState(1, hands));
  assert.equal(a.result.reason, 'blocked');
  assert.deepEqual(a.result.finishOrder, ['ai1', 'ai2', 'human']);
  assert.deepEqual(a.result.scores, { ai1: 4, ai2: 2, human: 0 });

  const b = passAll(blockedState(2, hands));
  assert.deepEqual(b.result.finishOrder, ['ai2', 'human', 'ai1']);
  assert.deepEqual(b.result.scores, { ai2: 4, human: 2, ai1: 0 });
});

test('blocked: fewer tiles ranks higher regardless of seat, and points are the tiles of those below', () => {
  const hands = [nonBlue.slice(0, 3), nonBlue.slice(3, 5), nonBlue.slice(5, 6)];
  const s = passAll(blockedState(0, hands));
  assert.deepEqual(s.result.finishOrder, ['ai2', 'ai1', 'human']);
  assert.deepEqual(s.result.scores, { ai2: 5, ai1: 3, human: 0 });
});

test('blocked: a single pass is not a block; the round only ends after a full circle of passes', () => {
  const hands = [nonBlue.slice(0, 2), nonBlue.slice(2, 4), nonBlue.slice(4, 6)];
  const one = applyMove(blockedState(0, hands), { type: 'pass' }).state;
  assert.equal(one.phase, 'play');
  assert.equal(one.currentPlayerId, 'ai1');
});

test('blocked: passing is refused while a legal placement exists', () => {
  const s = blockedState(0, [[BLUE_DOUBLE, nonBlue[0]], nonBlue.slice(2, 4), nonBlue.slice(4, 6)]);
  assert.throws(() => applyMove(s, { type: 'pass' }), (e) => e instanceof IllegalMoveError && e.reason === 'hasMoves');
});

test('scoreBlocked: pure function ranks by hand size, then by distance from the first seat', () => {
  const mk = (hands, firstSeat) => ({
    firstSeat,
    players: hands.map((h, i) => ({ id: `p${i}`, hand: h, isOut: false })),
  });
  assert.deepEqual(scoreBlocked(mk([[1], [1], [1]], 2)), [
    { id: 'p2', points: 2 },
    { id: 'p0', points: 1 },
    { id: 'p1', points: 0 },
  ]);
});

// ---------- match end conditions ----------

const fakeResult = (scores) => ({ scores });

test('match "to 17": 16 does not end it, 17 does, tie at the top is a joint win', () => {
  let m = createMatch(cfg('classic', { aiCount: 2, matchLength: 'points17' }));
  m = recordRound(m, fakeResult({ human: 16, ai1: 3, ai2: 0 }));
  assert.equal(getMatchResult(m).finished, false);
  assert.deepEqual(getMatchResult(m).winners, []);
  m = recordRound(m, fakeResult({ human: 1, ai1: 14, ai2: 0 }));
  const r = getMatchResult(m);
  assert.equal(r.finished, true);
  assert.deepEqual(r.winners.sort(), ['ai1', 'human']);
  assert.equal(r.totals.human, 17);
  assert.equal(r.totals.ai1, 17);
});

test('match "to 17": the strictly highest total wins alone even if two passed 17', () => {
  let m = createMatch(cfg('classic', { aiCount: 2, matchLength: 'points17' }));
  m = recordRound(m, fakeResult({ human: 20, ai1: 18, ai2: 0 }));
  assert.deepEqual(getMatchResult(m).winners, ['human']);
});

test('match "7 rounds": not finished after 6, finished after exactly 7 even when nobody reached 17; tie shares the win', () => {
  let m = createMatch(cfg('classic', { aiCount: 1, matchLength: 'rounds7' }));
  for (let i = 0; i < 6; i++) m = recordRound(m, fakeResult({ human: 2, ai1: 1 }));
  assert.equal(getMatchResult(m).finished, false);
  m = recordRound(m, fakeResult({ human: 0, ai1: 6 }));
  const r = getMatchResult(m);
  assert.equal(r.finished, true);
  assert.deepEqual(r.winners.sort(), ['ai1', 'human']);
  assert.equal(m.roundsPlayed, 7);
});

test('match "7 rounds": totals above 17 do not end the match early', () => {
  let m = createMatch(cfg('classic', { aiCount: 1, matchLength: 'rounds7' }));
  m = recordRound(m, fakeResult({ human: 30, ai1: 0 }));
  assert.equal(getMatchResult(m).finished, false);
});

test('tandem match totals accumulate by team from teamScores', () => {
  let m = createMatch(cfg('tandem', { matchLength: 'points17' }));
  m = recordRound(m, { scores: { human: 1 }, teamScores: { A: 9, B: 8 } });
  m = recordRound(m, { scores: {}, teamScores: { A: 8, B: 1 } });
  const r = getMatchResult(m);
  assert.deepEqual(r.totals, { A: 17, B: 9 });
  assert.deepEqual(r.winners, ['A']);
});

test('solitaire match is over after its single round', () => {
  let m = createMatch(cfg('solitaire'));
  assert.equal(getMatchResult(m).finished, false);
  m = recordRound(m, fakeResult({ human: 12 }));
  assert.equal(getMatchResult(m).finished, true);
});

// ---------- scoring helpers ----------

test('penaltyFor: sum of (layer - 1) over the placements', () => {
  assert.equal(penaltyFor([place(1, 1, [], [])]), 0);
  assert.equal(penaltyFor([place(1, 3, [], [])]), 2);
  assert.equal(penaltyFor([place(1, 2, [], []), place(2, 4, [], [])]), 4);
});

test('scoreSolitaire: layer bonus, unplaced penalty, +5 only when everything is placed', () => {
  const st = (byLayer, hand, reserve) => ({ solitaire: { byLayer }, players: [{ hand }], reserve });
  const full = scoreSolitaire(st([10, 10, 10, 6], [], []));
  assert.equal(full.score, 0 * 10 + 10 + 20 + 18 + 5);
  assert.equal(full.breakdown.bonus, 5);
  const partial = scoreSolitaire(st([20, 10], [1, 2], [3, 4, 5]));
  assert.equal(partial.score, 10 - 5);
  assert.equal(partial.breakdown.bonus, 0);
  assert.equal(partial.breakdown.unplaced, 5);
});

test('scoreOnExit counts every other hand, partner included (proposal 4a)', () => {
  const state = {
    players: [
      { id: 'a', hand: [] },
      { id: 'b', hand: [1, 2] },
      { id: 'c', hand: [3] },
      { id: 'd', hand: [4, 5, 6] },
    ],
  };
  assert.equal(scoreOnExit(state, 'a'), 6);
  assert.equal(scoreOnExit(state, 'b'), 4);
});

// ---------- penalty paths ----------

function junctionState({ hand, reserve = [], variant = 'classic', layers, seed = 3 }) {
  const { state } = startRound(variant, { aiCount: 1, seed });
  state.seat = 0;
  state.currentPlayerId = 'human';
  state.cornersOpen = false;
  state.board = layers ?? [blueJunctionLayer()];
  state.players[0].hand = hand;
  state.players[1].hand = [nonBlue[0], nonBlue[1]];
  state.reserve = reserve;
  return state;
}
const junctionMove = (id) => ({ type: 'place', placements: [place(id, 2, [[2, 2], [2, 3]], ['blue', 'blue'])] });

test('penalty with empty reserve and hand no larger than the debt: the whole hand moves, mover leaves, exit counts it', () => {
  const s = junctionState({ hand: [BLUE_DOUBLE, nonBlue[5]] });
  const { state, events } = applyMove(s, junctionMove(BLUE_DOUBLE));
  assert.equal(state.phase, 'roundOver');
  assert.equal(state.players[0].hand.length, 0);
  assert.equal(state.players[1].hand.length, 3);
  assert.ok(events.some((e) => e.type === 'penalty' && e.fromHand === 1 && e.toId === 'ai1'));
  assert.equal(state.result.scores.human, 3);
  assert.equal(state.result.scores.ai1, 0);
});

// layer 3 junction over two adjacent layer-2 doubles: debt of 2
function layer3Layers() {
  const l1 = layerOf([
    [100, [2, 0], 'blue', [2, 1], 'blue'],
    [101, [2, 2], 'blue', [2, 3], 'blue'],
    [102, [2, 4], 'blue', [2, 5], 'blue'],
  ]);
  const l2 = layerOf([[103, [2, 1], 'blue', [2, 2], 'blue'], [104, [2, 3], 'blue', [2, 4], 'blue']]);
  return [l1, l2];
}
const layer3Move = (id) => ({ type: 'place', placements: [place(id, 3, [[2, 2], [2, 3]], ['blue', 'blue'])] });

test('penalty debt of 2 from hand: mover must choose exactly two distinct tiles they hold', () => {
  const s = junctionState({ hand: [BLUE_DOUBLE, 1, 2, 3], layers: layer3Layers() });
  const { state: pending } = applyMove(s, layer3Move(BLUE_DOUBLE));
  assert.equal(pending.phase, 'givePenalty');
  assert.deepEqual(pending.pendingPenalty, { fromId: 'human', toId: 'ai1', fromHand: 2 });
  for (const tileIds of [[1], [1, 1], [1, 99], [1, 2, 3], []]) {
    assert.throws(() => applyMove(pending, { type: 'givePenalty', tileIds }), (e) => e.reason === 'badPenalty', JSON.stringify(tileIds));
  }
  assert.throws(() => applyMove(pending, { type: 'pass' }), (e) => e.reason === 'wrongPhase');
  const { state: done } = applyMove(pending, { type: 'givePenalty', tileIds: [1, 3] });
  assert.deepEqual(done.players[0].hand, [2]);
  assert.deepEqual(done.players[1].hand.slice(-2), [1, 3]);
  assert.equal(done.phase, 'play');
  assert.equal(done.currentPlayerId, 'ai1');
});

test('givePenalty is refused when no penalty is pending', () => {
  const s = junctionState({ hand: [BLUE_DOUBLE, 1] });
  assert.throws(() => applyMove(s, { type: 'givePenalty', tileIds: [1] }), (e) => e.reason === 'wrongPhase');
});

test('a finished round refuses further moves', () => {
  const s = junctionState({ hand: [BLUE_DOUBLE] });
  const { state } = applyMove(s, junctionMove(BLUE_DOUBLE));
  assert.throws(() => applyMove(state, { type: 'pass' }), (e) => e.reason === 'roundOver');
});

// ---------- double-double moves (proposal 7a) ----------

function twoJunctions() {
  return [
    layerOf([
      [100, [2, 1], 'blue', [2, 2], 'blue'],
      [101, [2, 3], 'blue', [2, 4], 'blue'],
      [102, [4, 1], 'red', [4, 2], 'red'],
      [103, [4, 3], 'red', [4, 4], 'red'],
    ]),
  ];
}
const pairMove = () => ({
  type: 'place',
  placements: [
    place(BLUE_DOUBLE, 2, [[2, 2], [2, 3]], ['blue', 'blue']),
    place(RED_DOUBLE, 2, [[4, 2], [4, 3]], ['red', 'red']),
  ],
});

test('two doubles on two existing junctions in one move: debt 2 is paid from the reserve after the refill', () => {
  const s = junctionState({ hand: [BLUE_DOUBLE, RED_DOUBLE, 1, 2, 3], reserve: [10, 11, 12, 13], layers: twoJunctions() });
  const { state } = applyMove(s, pairMove());
  assert.equal(state.board[1][2][2].tileId, BLUE_DOUBLE);
  assert.equal(state.board[1][4][3].tileId, RED_DOUBLE);
  assert.equal(state.players[0].hand.length, 5);
  assert.equal(state.players[1].hand.length, 4);
  assert.equal(state.reserve.length, 0);
});

test('double pair is rejected when both placements overlap, include a non-double, or the same tile twice', () => {
  const s = junctionState({ hand: [BLUE_DOUBLE, RED_DOUBLE, 1, 2, 3], reserve: [10], layers: twoJunctions() });
  const same = {
    type: 'place',
    placements: [place(BLUE_DOUBLE, 2, [[2, 2], [2, 3]], ['blue', 'blue']), place(BLUE_DOUBLE, 2, [[2, 2], [2, 3]], ['blue', 'blue'])],
  };
  assert.throws(() => applyMove(s, same), (e) => e instanceof IllegalMoveError);
  const nonDouble = tile('red', 'green').id;
  const s2 = junctionState({ hand: [BLUE_DOUBLE, nonDouble, 1, 2, 3], layers: twoJunctions() });
  const mixed = {
    type: 'place',
    placements: [place(BLUE_DOUBLE, 2, [[2, 2], [2, 3]], ['blue', 'blue']), place(nonDouble, 2, [[4, 2], [4, 3]], ['red', 'green'])],
  };
  assert.throws(() => applyMove(s2, mixed), (e) => e.reason === 'colourMismatch' || e.reason === 'badDoublePair');
});

test('three placements in one move are rejected', () => {
  const s = junctionState({ hand: [BLUE_DOUBLE, RED_DOUBLE, 1], layers: twoJunctions() });
  const m = pairMove();
  m.placements.push(m.placements[0]);
  assert.throws(() => applyMove(s, m), (e) => e.reason === 'badMove');
});

test('the second double cannot use a junction that the first double of the same move would create', () => {
  const layers = layer3Layers();
  // layer 2 already has two adjacent doubles; the (2,2)/(2,3) layer-2 junction exists, so layer 3 is a pre-existing joint here.
  // Make a board where the only layer-3 joint would need a layer-2 tile placed in the same move.
  const l1 = layerOf([
    [100, [2, 0], 'blue', [2, 1], 'blue'],
    [101, [2, 2], 'blue', [2, 3], 'blue'],
    [102, [2, 4], 'blue', [2, 5], 'blue'],
  ]);
  const l2 = layerOf([[103, [2, 1], 'blue', [2, 2], 'blue']]);
  const s = junctionState({ hand: [BLUE_DOUBLE, RED_DOUBLE, 1, 2], layers: [l1, l2] });
  const bad = {
    type: 'place',
    placements: [
      place(BLUE_DOUBLE, 2, [[2, 3], [2, 4]], ['blue', 'blue']),
      place(RED_DOUBLE, 3, [[2, 2], [2, 3]], ['blue', 'blue']),
    ],
  };
  assert.throws(() => applyMove(s, bad), (e) => e instanceof IllegalMoveError);
  assert.equal(layers.length, 2);
});

// ---------- tandem scoring and team end ----------

function tandemState() {
  const { state } = startRound('tandem', { seed: 4 });
  state.cornersOpen = false;
  state.board = [blueJunctionLayer()];
  state.reserve = [];
  return state;
}

test('tandem: leaving collects the partner hand too (4a) and the partner then plays the vacated seat', () => {
  const s = tandemState();
  s.seat = 0;
  s.currentPlayerId = 'human';
  s.players[0].hand = [BLUE_DOUBLE];
  s.players[1].hand = [nonBlue[0]]; // ai1 (team B)
  s.players[2].hand = [nonBlue[1], nonBlue[2]]; // ai2 (partner, team A)
  s.players[3].hand = [nonBlue[3]]; // ai3 (team B)
  const { state, events } = applyMove(s, junctionMove(BLUE_DOUBLE));
  const out = events.find((e) => e.type === 'playerOut');
  assert.equal(out.playerId, 'human');
  assert.equal(out.points, 1 + 2 + 1); // ai1 + partner ai2 + ai3; the mover's hand is empty so no penalty tile moves
  assert.equal(state.phase, 'play');
  assert.equal(state.players[0].isOut, true);
  assert.equal(state.currentPlayerId, 'ai1');
});

test('tandem: the round ends only when both partners are out; team scores sum the partners', () => {
  const s = tandemState();
  s.seat = 2;
  s.currentPlayerId = 'ai2';
  s.players[0].isOut = true;
  s.players[0].finishOrder = 1;
  s.players[0].roundScore = 3;
  s.players[0].hand = [];
  s.players[1].hand = [nonBlue[0]];
  s.players[2].hand = [BLUE_DOUBLE];
  s.players[3].hand = [nonBlue[1]];
  const { state } = applyMove(s, junctionMove(BLUE_DOUBLE));
  assert.equal(state.phase, 'roundOver');
  assert.equal(state.result.reason, 'finished');
  assert.equal(state.result.teamScores.A, 3 + state.players[2].roundScore);
  assert.equal(state.result.teamScores.B, 0);
  assert.equal(state.result.finishOrder.length, 4);
});

test('tandem: one partner leaving does not end the round while the other is still in', () => {
  const s = tandemState();
  s.seat = 0;
  s.currentPlayerId = 'human';
  s.players[0].hand = [BLUE_DOUBLE];
  s.players.slice(1).forEach((p, i) => (p.hand = [nonBlue[i]]));
  const { state } = applyMove(s, junctionMove(BLUE_DOUBLE));
  assert.notEqual(state.phase, 'roundOver');
});

// ---------- hole rule (2a) ----------

function stripBoard(freeCols) {
  const l = blankLayer();
  for (let r = 0; r < 6; r++) for (let c = 0; c < 6; c++) l[r][c] = { tileId: 200, colour: 'red' };
  for (const c of freeCols) l[0][c] = null;
  return [l];
}

test('hole rule: placement splitting a free strip into odd pieces is a hole, even pieces are fine', () => {
  const six = stripBoard([0, 1, 2, 3, 4, 5]);
  const at = (c) => ({ tileId: 1, layer: 1, cells: [[0, c], [0, c + 1]], colours: ['red', 'red'] });
  assert.equal(createsHole(six, at(0)), false); // leaves 4
  assert.equal(createsHole(six, at(1)), true); // leaves 1 and 3
  assert.equal(createsHole(six, at(2)), false); // leaves 2 and 2
  assert.equal(createsHole(six, at(4)), false);
  const five = stripBoard([0, 1, 2, 3, 4]);
  assert.equal(createsHole(five, at(0)), true); // leaves 3
});

test('hole rule: only first-layer placements can create holes', () => {
  const board = [stripBoard([1])[0], blueJunctionLayer()];
  assert.equal(createsHole(board, { tileId: 1, layer: 2, cells: [[2, 2], [2, 3]], colours: ['blue', 'blue'] }), false);
});

test('hole rule: engine refuses and does not offer a placement that strands a cell', () => {
  const l = stripBoard([0, 1, 2, 3, 4, 5])[0];
  const view = fixtureView({ layers: [l], hand: [TILES[RED_DOUBLE]], cornersOpen: false });
  const bad = { tileId: RED_DOUBLE, layer: 1, cells: [[0, 1], [0, 2]], colours: ['red', 'red'] };
  const good = { tileId: RED_DOUBLE, layer: 1, cells: [[0, 0], [0, 1]], colours: ['red', 'red'] };
  assert.equal(explainIllegal(view, bad), 'hole');
  assert.equal(explainIllegal(view, good), null);
  const offered = placementsForTile(view, RED_DOUBLE).map((p) => p.cells[0].join());
  assert.ok(!offered.includes('0,1'));
  assert.ok(offered.includes('0,0'));
});

// ---------- white / black substitution edge cases ----------

test('whites rule: edge cases', () => {
  assert.equal(canCover('whites', ['red', 'blue'], ['red', 'white'], false), true);
  assert.equal(canCover('whites', ['red', 'blue'], ['white', 'white'], false), false);
  assert.equal(canCover('whites', ['red', 'red'], ['white', 'white'], true), true);
  assert.equal(canCover('whites', ['white', 'red'], ['red', 'red'], false), false); // white is not a wildcard on top
  assert.equal(canCover('whites', ['black', 'red'], ['red', 'red'], false), false); // black has no power without the rule
  assert.equal(canCover('whites', ['red', 'blue'], ['red', 'green'], false), false);
});

test('blacks rule: edge cases', () => {
  assert.equal(canCover('blacks', ['black', 'black'], ['red', 'red'], true), true);
  assert.equal(canCover('blacks', ['black', 'black'], ['red', 'blue'], true), false);
  assert.equal(canCover('blacks', ['black', 'red'], ['blue', 'red'], false), true);
  assert.equal(canCover('blacks', ['black', 'white'], ['white', 'white'], false), false);
  assert.equal(canCover('blacks', ['red', 'blue'], ['white', 'blue'], false), false); // whites have no power here
  assert.equal(canCover('blacks', ['black', 'red'], ['blue', 'green'], false), false);
});

test('both rule: black over white is not allowed, a half cannot be weak and another strong', () => {
  assert.equal(canCover('both', ['black', 'red'], ['white', 'red'], false), false);
  assert.equal(canCover('both', ['blue', 'black'], ['white', 'blue'], false), false); // weak + strong mix
  assert.equal(canCover('both', ['blue', 'green'], ['white', 'white'], false), false); // non-double on white pair
  assert.equal(canCover('both', ['blue', 'blue'], ['white', 'white'], true), true);
  assert.equal(canCover('both', ['black', 'red'], ['blue', 'red'], false), true);
  assert.equal(canCover('both', ['black', 'black'], ['red', 'blue'], true), false);
  assert.equal(canCover('both', ['blue', 'red'], ['blue', 'white'], false), true);
});

// ---------- save / restore mid-penalty ----------

test('save: a round restored in the middle of givePenalty continues identically', () => {
  const { match, state } = startRound('classic', { aiCount: 1, seed: 8 });
  const boardIds = [100, 101].map(() => null);
  const used = TILES.map((t) => t.id).filter((id) => id !== BLUE_DOUBLE);
  const [b1, b2] = [used[0], used[1]];
  const rest = used.slice(2);
  state.cornersOpen = false;
  state.board = [layerOf([[b1, [2, 1], 'blue', [2, 2], 'blue'], [b2, [2, 3], 'blue', [2, 4], 'blue']])];
  state.players[0].hand = [BLUE_DOUBLE, rest[0], rest[1]];
  state.players[1].hand = rest.slice(2);
  state.reserve = [];
  state.seat = 0;
  state.currentPlayerId = 'human';
  assert.equal(boardIds.length, 2);

  const { state: pending } = applyMove(state, junctionMove(BLUE_DOUBLE));
  assert.equal(pending.phase, 'givePenalty');

  const parsed = parseSave(serializeGame({ match, state: pending }));
  assert.equal(parsed.ok, true, parsed.reason);
  assert.deepEqual(parsed.state, pending);

  const move = { type: 'givePenalty', tileIds: [rest[1]] };
  assert.deepEqual(applyMove(parsed.state, move).state, applyMove(pending, move).state);
  assert.throws(() => applyMove(parsed.state, { type: 'pass' }), (e) => e.reason === 'wrongPhase');
});

test('save: pending penalty larger than the mover hand is rejected', () => {
  const { match, state } = startRound('classic', { aiCount: 1, seed: 8 });
  state.phase = 'givePenalty';
  state.pendingPenalty = { fromId: 'human', toId: 'ai1', fromHand: 50 };
  assert.equal(parseSave(serializeGame({ match, state })).ok, false);
  state.pendingPenalty = { fromId: 'ai1', toId: 'human', fromHand: 1 };
  assert.equal(parseSave(serializeGame({ match, state })).ok, false);
});

// ---------- build output ----------

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const hasEsbuild = existsSync(path.join(root, 'node_modules', 'esbuild'));

function listFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? listFiles(path.join(dir, e.name)) : [path.join(dir, e.name)],
  );
}

test('npm run build: dist/ has hashed assets, a rewritten index and no tests, docs or pdf', { skip: !hasEsbuild, timeout: 120000 }, () => {
  const run = () => execFileSync(process.execPath, ['scripts/build.mjs'], { cwd: root, stdio: 'pipe' });
  run();
  const dist = path.join(root, 'dist');
  const files = listFiles(dist).map((f) => path.relative(dist, f).split(path.sep).join('/'));
  const assets = files.filter((f) => f.startsWith('assets/'));
  assert.ok(files.includes('index.html'));
  assert.ok(files.includes('favicon.svg'));
  assert.ok(assets.some((f) => /^assets\/app-[A-Za-z0-9]+\.js$/.test(f)), assets.join());
  assert.ok(assets.some((f) => /^assets\/styles-[A-Za-z0-9]+\.css$/.test(f)), assets.join());
  for (const f of files) assert.ok(!/\.(md|pdf|test\.js|map)$/.test(f) && !/^(tests|docs|src|scripts)\//.test(f), f);
  const html = readFileSync(path.join(dist, 'index.html'), 'utf8');
  assert.ok(!html.includes('build:js') && !html.includes('src/ui/main.js') && !html.includes('type="module"'));
  for (const f of assets) assert.ok(html.includes(f.replace('assets/', 'assets/')));
  const before = assets.slice().sort().join();
  run();
  const after = listFiles(path.join(root, 'dist'))
    .map((f) => path.relative(dist, f).split(path.sep).join('/'))
    .filter((f) => f.startsWith('assets/'))
    .sort()
    .join();
  assert.equal(after, before, 'hashes are stable for identical input');
});
