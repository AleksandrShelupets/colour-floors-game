import test from 'node:test';
import assert from 'node:assert/strict';
import { legalMoves, placementsForTile, explainIllegal } from '../../src/core/moves.js';
import { tile, fixtureView, layerOf, pool, cellsKey } from './support.js';

// Row 2 of layer 1: tile A on (2,1)-(2,2), tile B on (2,3)-(2,4). Junction = (2,2)|(2,3).
// (2,1)-(2,2) and (2,3)-(2,4) are "tile on tile" spots.
function rowFixture(left, right, hand, colourRule = 'none') {
  const [a, b] = pool(hand.map((t) => t.id));
  const layer = layerOf([
    [a, [2, 1], left, [2, 2], left],
    [b, [2, 3], right, [2, 4], right],
  ]);
  return fixtureView({ layers: [layer], hand, colourRule });
}
const layer2 = (view, t) => placementsForTile(view, t.id).filter((p) => p.layer === 2);
const J = cellsKey([[2, 2], [2, 3]]);

test('Story3: a matching double goes on a junction of two different tiles (layer 2)', () => {
  const d = tile('blue', 'blue');
  const view = rowFixture('blue', 'blue', [d]);
  const ps = layer2(view, d);
  assert.deepEqual(ps.map((p) => cellsKey(p.cells)), [J]);
});

test('Story3: tile-on-tile is forbidden and explained', () => {
  const d = tile('blue', 'blue');
  const view = rowFixture('blue', 'blue', [d]);
  const bad = { tileId: d.id, layer: 2, cells: [[2, 1], [2, 2]], colours: ['blue', 'blue'] };
  assert.equal(explainIllegal(view, bad), 'tileOnTile');
  assert.equal(layer2(view, d).some((p) => cellsKey(p.cells) === cellsKey(bad.cells)), false);
});

test('Story3: colours must match the junction in the classic rule', () => {
  const t = tile('blue', 'red');
  const view = rowFixture('blue', 'green', [t]);
  assert.deepEqual(layer2(view, t), []);
});

test('Story3: "whites" - only a double fits white|white; a mixed tile does not', () => {
  const mixed = tile('red', 'blue');
  const dbl = tile('red', 'red');
  assert.deepEqual(layer2(rowFixture('white', 'white', [mixed], 'whites'), mixed), []);
  assert.deepEqual(layer2(rowFixture('white', 'white', [dbl], 'whites'), dbl).map((p) => cellsKey(p.cells)), [J]);
});

test('Story3: "whites" - any colour may cover a white half', () => {
  const t = tile('red', 'blue');
  const view = rowFixture('blue', 'white', [t], 'whites'); // blue on blue, red on white
  assert.ok(layer2(view, t).length > 0);
});

test('Story3: "both" - blue-black cannot go on blue|white in any orientation; black-white can', () => {
  const bb = tile('blue', 'black');
  const bw = tile('black', 'white');
  assert.deepEqual(layer2(rowFixture('blue', 'white', [bb], 'both'), bb), []);
  assert.ok(layer2(rowFixture('blue', 'white', [bw], 'both'), bw).length > 0);
});

test('Story3: "blacks" - a black double only fits two equal colours', () => {
  const bd = tile('black', 'black');
  assert.deepEqual(layer2(rowFixture('blue', 'red', [bd], 'blacks'), bd), []);
  assert.ok(layer2(rowFixture('blue', 'blue', [bd], 'blacks'), bd).length > 0);
});

// Two separate blue/red junctions: rows 1 and 4.
function twoJunctions(hand) {
  const ids = pool(hand.map((t) => t.id));
  const layer = layerOf([
    [ids[0], [1, 1], 'blue', [1, 2], 'blue'],
    [ids[1], [1, 3], 'blue', [1, 4], 'blue'],
    [ids[2], [4, 1], 'red', [4, 2], 'red'],
    [ids[3], [4, 3], 'red', [4, 4], 'red'],
  ]);
  return fixtureView({ layers: [layer], hand });
}
const pairs = (view) => legalMoves(view).filter((m) => m.type === 'place' && m.placements.length === 2);

test('Story3: two doubles may be played in one move on layer >= 2 junctions that exist before the move', () => {
  const view = twoJunctions([tile('blue', 'blue'), tile('red', 'red')]);
  const ps = pairs(view);
  assert.equal(ps.length, 1);
  assert.ok(ps[0].placements.every((p) => p.layer === 2));
  assert.notEqual(ps[0].placements[0].tileId, ps[0].placements[1].tileId);
});

test('Story3: a double and a mixed tile cannot be combined; neither can two layer-1 doubles', () => {
  assert.deepEqual(pairs(twoJunctions([tile('blue', 'blue'), tile('red', 'green')])), []);
  const empty = fixtureView({ hand: [tile('red', 'red'), tile('green', 'green')] });
  assert.deepEqual(pairs(empty), []);
});
