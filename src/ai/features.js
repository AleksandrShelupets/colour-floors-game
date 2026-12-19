import { SIZE, applyPlacement, cellAt, heightAt, neighbours } from '../core/board.js';
import { canCover } from '../core/colourRules.js';

export const WEIGHTS = {
  penaltyEarly: -6,
  penaltyLate: 6,
  tilesShed: 3,
  layer: 0,
  doublesKept: 6,
  handColourFit: 0.5,
  junctionsOpenedForNext: -1.5,
};

const orientations = (t) => (t.isDouble ? [[t.a, t.a]] : [[t.a, t.b], [t.b, t.a]]);

function junctions(board) {
  const found = new Map();
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      for (const [nr, nc] of [[r, c + 1], [r + 1, c]]) {
        if (nr >= SIZE || nc >= SIZE) continue;
        const h = heightAt(board, r, c);
        if (h === 0 || h !== heightAt(board, nr, nc)) continue;
        const a = cellAt(board, h, r, c);
        const b = cellAt(board, h, nr, nc);
        if (a.tileId !== b.tileId) found.set(`${r},${c}-${nr},${nc}@${h}`, [a.colour, b.colour]);
      }
    }
  }
  return found;
}

// Colours that a first-layer tile could still touch: halves with a free neighbouring cell.
function openColours(board) {
  const set = new Set();
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      const cell = cellAt(board, 1, r, c);
      if (cell && neighbours(r, c).some(([nr, nc]) => !cellAt(board, 1, nr, nc))) set.add(cell.colour);
    }
  }
  return set;
}

// Position features of a candidate move; no simulation of opponent replies (proposal 6b).
export function moveFeatures(view, move) {
  const placements = move.placements;
  const placedIds = new Set(placements.map((p) => p.tileId));
  const remaining = view.me.hand.filter((t) => !placedIds.has(t.id));
  const after = placements.reduce((b, p) => applyPlacement(b, p), view.board);

  const open = openColours(after);
  const handColourFit = remaining.reduce((n, t) => n + (open.has(t.a) ? 1 : 0) + (open.has(t.b) ? 1 : 0), 0);

  const before = junctions(view.board);
  let junctionsOpenedForNext = 0;
  for (const [key, under] of junctions(after)) {
    if (before.has(key)) continue;
    const coverable = view.unseenTiles.some((t) =>
      orientations(t).some((o) => canCover(view.colourRule, o, under, t.isDouble)),
    );
    if (coverable) junctionsOpenedForNext++;
  }

  return {
    penaltyDealt: placements.reduce((s, p) => s + (p.layer - 1), 0),
    layer: Math.max(...placements.map((p) => p.layer)),
    tilesShed: placements.length,
    doublesKept: remaining.filter((t) => t.isDouble).length,
    handColourFit,
    junctionsOpenedForNext,
    reserveEmpty: view.reserveCount === 0,
  };
}

export function scoreFeatures(f) {
  const penaltyWeight = f.reserveEmpty ? WEIGHTS.penaltyLate : WEIGHTS.penaltyEarly;
  return (
    penaltyWeight * f.penaltyDealt +
    WEIGHTS.tilesShed * f.tilesShed +
    WEIGHTS.layer * f.layer +
    WEIGHTS.doublesKept * f.doublesKept +
    WEIGHTS.handColourFit * f.handColourFit +
    WEIGHTS.junctionsOpenedForNext * f.junctionsOpenedForNext
  );
}
