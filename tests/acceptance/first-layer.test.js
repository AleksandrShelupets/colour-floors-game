import test from 'node:test';
import assert from 'node:assert/strict';
import { legalMoves, placementsForTile, explainIllegal } from '../../src/core/moves.js';
import { tile, fixtureView, layerOf, emptyLayer, pool, cellsKey } from './support.js';

const CORNERS = new Set(['0,0', '0,5', '5,0', '5,5']);
const coversCorner = (p) => p.cells.some(([r, c]) => CORNERS.has(`${r},${c}`));

test('Story2: first move on an empty board offers exactly 16 positions (4 corners x 4)', () => {
  const t = tile('blue', 'yellow');
  const view = fixtureView({ hand: [t] });
  const ps = placementsForTile(view, t.id);
  assert.equal(ps.length, 16);
  assert.ok(ps.every((p) => p.layer === 1 && coversCorner(p)));
});

const purpleBlackInCorner = () => {
  const [filler] = pool([tile('blue', 'yellow').id, tile('blue', 'purple').id]);
  return [layerOf([[filler, [0, 0], 'black', [0, 1], 'purple']])];
};

test('Story2: second corner needs two colours absent from the board', () => {
  const fresh = tile('blue', 'yellow');
  const clash = tile('blue', 'purple');
  const layers = purpleBlackInCorner();
  const free = (p) => p.cells.some(([r, c]) => CORNERS.has(`${r},${c}`) && !(r === 0 && c === 0));

  const okView = fixtureView({ layers, hand: [fresh], cornersOpen: true });
  assert.ok(placementsForTile(okView, fresh.id).some(free), 'new-colour tile may open another corner');

  const badView = fixtureView({ layers, hand: [clash], cornersOpen: true });
  assert.equal(placementsForTile(badView, clash.id).some(free), false, 'purple already on board');
});

test('Story2: after corners are closed a tile with no matching colour has no place, only pass', () => {
  const t = tile('blue', 'yellow');
  const view = fixtureView({ layers: purpleBlackInCorner(), hand: [t], cornersOpen: false });
  assert.deepEqual(placementsForTile(view, t.id), []);
  const moves = legalMoves(view);
  assert.ok(moves.length >= 1 && moves.every((m) => m.type === 'pass'));
});

test('Story2: "in contact" placement must touch the same colour by a side', () => {
  const t = tile('purple', 'blue');
  const view = fixtureView({ layers: purpleBlackInCorner(), hand: [t], cornersOpen: false });
  const ps = placementsForTile(view, t.id);
  assert.ok(ps.length > 0);
  for (const p of ps) {
    const touches = p.cells.some(
      ([r, c], i) => p.colours[i] === 'purple' && Math.abs(r - 0) + Math.abs(c - 1) === 1,
    );
    assert.ok(touches, `placement ${cellsKey(p.cells)} does not touch purple by a side`);
  }
});

// Region of 4 free cells in a row (0,0)-(0,3); everything else filled. (1,1) is the only red.
function holeFixture(t) {
  const ids = pool([t.id]);
  const entries = [[ids.pop(), [0, 4], 'green', [0, 5], 'green']];
  for (let r = 1; r < 6; r++) {
    for (let c = 0; c < 6; c += 2) {
      entries.push([ids.pop(), [r, c], r === 1 && c === 0 ? 'green' : 'green', [r, c + 1], r === 1 && c === 0 ? 'red' : 'green']);
    }
  }
  return fixtureView({ layers: [layerOf(entries)], hand: [t], cornersOpen: false });
}

test('Story2: a move that leaves an isolated free cell is not offered and is explained as hole', () => {
  const t = tile('red', 'blue');
  const view = holeFixture(t);
  const ps = placementsForTile(view, t.id);
  const key = (p) => cellsKey(p.cells);
  assert.ok(ps.some((p) => key(p) === cellsKey([[0, 0], [0, 1]])), 'edge placement is fine');
  assert.equal(ps.some((p) => key(p) === cellsKey([[0, 1], [0, 2]])), false, 'middle placement strands two cells');
  const bad = { tileId: t.id, layer: 1, cells: [[0, 1], [0, 2]], colours: ['red', 'blue'] };
  assert.equal(explainIllegal(view, bad), 'hole');
});

test('Story2: a legal placement has no explanation', () => {
  const t = tile('red', 'blue');
  const view = holeFixture(t);
  const ok = { tileId: t.id, layer: 1, cells: [[0, 1], [0, 0]], colours: ['red', 'blue'] };
  assert.equal(explainIllegal(view, ok), null);
});
