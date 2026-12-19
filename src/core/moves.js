import { SIZE, areAdjacent, cellAt, createsHole, heightAt, isCorner, neighbours } from './board.js';
import { canCover } from './colourRules.js';
import { tileById } from './tiles.js';

const cmpCells = (a, b) => a[0] - b[0] || a[1] - b[1];

export function normalisePlacement(p) {
  const swap = cmpCells(p.cells[0], p.cells[1]) > 0;
  const idx = swap ? [1, 0] : [0, 1];
  return {
    tileId: p.tileId,
    layer: p.layer,
    cells: idx.map((i) => [p.cells[i][0], p.cells[i][1]]),
    colours: idx.map((i) => p.colours[i]),
  };
}

export function placementKey(p) {
  const n = normalisePlacement(p);
  return `${n.tileId}|${n.layer}|${n.cells.map((c) => c.join(',')).join('-')}|${n.colours.join('-')}`;
}

const ALL_PAIRS = (() => {
  const pairs = [];
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      if (c + 1 < SIZE) pairs.push([[r, c], [r, c + 1]]);
      if (r + 1 < SIZE) pairs.push([[r, c], [r + 1, c]]);
    }
  }
  return pairs;
})();

function layer1Colours(board) {
  const set = new Set();
  for (const row of board[0] ?? []) for (const cell of row) if (cell) set.add(cell.colour);
  return set;
}

// A first-layer tile is "in contact" when one of its halves shares a side with a placed half of the same colour.
export function isContactPlacement(board, p) {
  return p.cells.some(([r, c], i) =>
    neighbours(r, c).some(([nr, nc]) => {
      if (p.cells.some(([pr, pc]) => pr === nr && pc === nc)) return false;
      return cellAt(board, 1, nr, nc)?.colour === p.colours[i];
    }),
  );
}

// Returns null when the placement is legal on the given view, otherwise the reason.
function checkRules(view, p, tile) {
  const { board } = view;
  const [[r0, c0], [r1, c1]] = p.cells;
  const sorted = [...p.colours].sort().join();
  if (sorted !== [tile.a, tile.b].sort().join()) return 'wrongTile';
  if (![r0, c0, r1, c1].every((n) => Number.isInteger(n) && n >= 0 && n < SIZE) || !areAdjacent(p.cells[0], p.cells[1])) {
    return 'badGeometry';
  }
  const h = heightAt(board, r0, c0);
  if (h !== heightAt(board, r1, c1) || p.layer !== h + 1) return 'notJunction';

  if (h === 0) {
    const covers = p.cells.some(([r, c]) => isCorner(r, c));
    const contact = isContactPlacement(board, p);
    if (!contact) {
      if (!view.cornersOpen) return covers ? 'cornersClosed' : 'notAdjacent';
      if (!covers) return 'notAdjacent';
      const present = layer1Colours(board);
      if (p.colours.some((col) => present.has(col))) return 'colourMismatch';
    }
    return createsHole(board, p) ? 'hole' : null;
  }

  const under0 = cellAt(board, h, r0, c0);
  const under1 = cellAt(board, h, r1, c1);
  if (under0.tileId === under1.tileId) return 'tileOnTile';
  return canCover(view.colourRule, p.colours, [under0.colour, under1.colour], tile.isDouble) ? null : 'colourMismatch';
}

export function explainIllegal(view, placement) {
  const tile = tileById(placement.tileId);
  if (!tile) return 'unknownTile';
  if (!view.me.hand.some((t) => t.id === tile.id)) return 'notInHand';
  return checkRules(view, normalisePlacement(placement), tile);
}

function orientations(tile) {
  return tile.isDouble ? [[tile.a, tile.a]] : [[tile.a, tile.b], [tile.b, tile.a]];
}

export function placementsForTile(view, tileId) {
  const tile = view.me.hand.find((t) => t.id === tileId) ?? tileById(tileId);
  if (!tile) return [];
  const out = [];
  for (const cells of ALL_PAIRS) {
    const h = heightAt(view.board, cells[0][0], cells[0][1]);
    if (h !== heightAt(view.board, cells[1][0], cells[1][1])) continue;
    for (const colours of orientations(tile)) {
      const p = { tileId: tile.id, layer: h + 1, cells, colours };
      if (checkRules(view, p, tile) === null) out.push(normalisePlacement(p));
    }
  }
  return out;
}

const overlap = (a, b) => a.cells.some(([r, c]) => b.cells.some(([r2, c2]) => r === r2 && c === c2));

function upperDoublePlacements(view) {
  return view.me.hand
    .filter((t) => t.isDouble)
    .map((t) => placementsForTile(view, t.id).filter((p) => p.layer >= 2));
}

// Proposal 7: both doubles stand on junctions that existed before the move.
export function doublePairs(view) {
  const lists = upperDoublePlacements(view);
  const pairs = [];
  for (let i = 0; i < lists.length; i++) {
    for (let j = i + 1; j < lists.length; j++) {
      for (const a of lists[i]) {
        for (const b of lists[j]) if (!overlap(a, b)) pairs.push([a, b]);
      }
    }
  }
  return pairs;
}

export function secondDoubleOptions(view, first) {
  return upperDoublePlacements(view)
    .flat()
    .filter((p) => p.tileId !== first.tileId && !overlap(p, first));
}

function combinations(items, k) {
  if (k === 0) return [[]];
  if (items.length < k) return [];
  const [head, ...rest] = items;
  return [...combinations(rest, k - 1).map((c) => [head, ...c]), ...combinations(rest, k)];
}

export function legalMoves(view) {
  if (view.phase === 'givePenalty') {
    const need = Math.min(view.pendingPenalty?.fromHand ?? 0, view.me.hand.length);
    return combinations(view.me.hand.map((t) => t.id), need).map((tileIds) => ({ type: 'givePenalty', tileIds }));
  }
  if (view.phase !== 'play') return [];
  const moves = [];
  for (const t of view.me.hand) {
    for (const p of placementsForTile(view, t.id)) moves.push({ type: 'place', placements: [p] });
  }
  for (const pair of doublePairs(view)) moves.push({ type: 'place', placements: pair });
  return moves.length ? moves : [{ type: 'pass' }];
}
