import test from 'node:test';
import assert from 'node:assert/strict';
import { VARIANTS, resolveVariant, handSize, usesAiCount } from '../../src/core/variants.js';
import { COLOURS } from '../../src/core/tiles.js';
import { getPlayerView } from '../../src/core/view.js';
import { TILES, startRound } from './support.js';

test('Story1: tile set is 36 unique tiles, 8 doubles, 8 colours, every colour pair once', () => {
  assert.equal(COLOURS.length, 8);
  assert.equal(TILES.length, 36);
  assert.equal(TILES.filter((t) => t.isDouble).length, 8);
  const keys = new Set(TILES.map((t) => [t.a, t.b].sort().join('+')));
  assert.equal(keys.size, 36);
});

test('Story1: six variants resolve to mode + colour rule, hand sizes per R12', () => {
  assert.deepEqual([...VARIANTS].sort(), ['blacks', 'both', 'classic', 'solitaire', 'tandem', 'whites']);
  assert.deepEqual(resolveVariant('classic'), { mode: 'classic', colourRule: 'none' });
  assert.deepEqual(resolveVariant('tandem'), { mode: 'tandem', colourRule: 'none' });
  assert.deepEqual(resolveVariant('solitaire'), { mode: 'solitaire', colourRule: 'none' });
  assert.deepEqual(resolveVariant('whites'), { mode: 'classic', colourRule: 'whites' });
  assert.deepEqual(resolveVariant('blacks'), { mode: 'classic', colourRule: 'blacks' });
  assert.deepEqual(resolveVariant('both'), { mode: 'classic', colourRule: 'both' });
  assert.deepEqual(
    ['classic', 'tandem', 'solitaire', 'whites', 'blacks', 'both'].map(handSize),
    [5, 5, 5, 4, 4, 0],
  );
  assert.equal(usesAiCount('classic'), true);
  assert.equal(usesAiCount('tandem'), false);
  assert.equal(usesAiCount('solitaire'), false);
});

test('Story1: classic with 2 AI -> 3 players, 5 tiles each, reserve 21', () => {
  const { state } = startRound('classic', { aiCount: 2, difficulty: 'hard' });
  const v = getPlayerView(state, 'human');
  assert.equal(v.players.length, 3);
  assert.ok(v.players.every((p) => p.handCount === 5));
  assert.equal(v.me.hand.length, 5);
  assert.equal(v.reserveCount, 21);
  assert.deepEqual(v.players.filter((p) => p.kind === 'ai').map((p) => p.difficulty), ['hard', 'hard']);
});

test('Story1: whites/blacks deal 4 tiles each', () => {
  for (const variant of ['whites', 'blacks']) {
    const v = getPlayerView(startRound(variant, { aiCount: 2 }).state, 'human');
    assert.ok(v.players.every((p) => p.handCount === 4), variant);
    assert.equal(v.reserveCount, 36 - 12, variant);
  }
});

test('Story1: "both" deals no starting hands (a tile is drawn at the start of a turn)', () => {
  const { state } = startRound('both', { aiCount: 2 });
  const v = getPlayerView(state, 'human');
  const inHands = v.players.reduce((s, p) => s + p.handCount, 0);
  assert.ok(inHands <= 1, `at most the first actor's drawn tile, got ${inHands}`);
  assert.equal(v.reserveCount + inHands, 36);
});

test('Story1: tandem is 2 teams of 2 with human and a partner on one team', () => {
  const { state } = startRound('tandem');
  const v = getPlayerView(state, 'human');
  assert.equal(v.players.length, 4);
  const teams = { A: 0, B: 0 };
  for (const p of v.players) teams[p.teamId]++;
  assert.deepEqual(teams, { A: 2, B: 2 });
  assert.equal(v.players.find((p) => p.id === 'human').teamId, 'A');
  assert.ok(v.players.every((p) => p.handCount === 5));
  assert.equal(v.reserveCount, 16);
});

test('Story1: solitaire is a single player with 5 tiles and reserve 31', () => {
  const v = getPlayerView(startRound('solitaire').state, 'human');
  assert.equal(v.players.length, 1);
  assert.equal(v.me.hand.length, 5);
  assert.equal(v.reserveCount, 31);
});
