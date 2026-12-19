import { legalMoves } from '../core/moves.js';
import { moveFeatures, scoreFeatures } from './features.js';

function pickBest(items, scoreOf, rng) {
  const scores = items.map(scoreOf);
  const best = Math.max(...scores);
  const ties = items.filter((_, i) => scores[i] === best);
  return ties[rng.int(ties.length)];
}

const greedyScore = (move) => {
  const ps = move.placements;
  const penalty = ps.reduce((s, p) => s + (p.layer - 1), 0);
  return penalty * 1000 + ps.length * 100 + Math.max(...ps.map((p) => p.layer)) * 10;
};

export function chooseMove(view, difficulty, rng) {
  const moves = legalMoves(view);
  const places = moves.filter((m) => m.type === 'place');
  if (places.length === 0) return { type: 'pass' };
  if (difficulty === 'easy') return places[rng.int(places.length)];
  if (difficulty === 'medium') return pickBest(places, greedyScore, rng);
  return pickBest(places, (m) => scoreFeatures(moveFeatures(view, m)), rng);
}

export function choosePenaltyTiles(view, count, difficulty, rng) {
  const hand = rng.shuffle(view.me.hand);
  const n = Math.min(count, hand.length);
  if (difficulty === 'easy') return hand.slice(0, n).map((t) => t.id);
  const keepValue = (t) => (t.isDouble ? 3 : 0) + (difficulty === 'hard' ? colourVariety(view, t) : 0);
  return hand
    .map((t) => ({ t, v: keepValue(t) }))
    .sort((x, y) => x.v - y.v)
    .slice(0, n)
    .map((x) => x.t.id);
}

// Tiles whose colours are already plentiful on the board are easier to place later and worth keeping.
function colourVariety(view, tile) {
  const seen = new Set();
  for (const layer of view.board) for (const row of layer) for (const cell of row) if (cell) seen.add(cell.colour);
  return (seen.has(tile.a) ? 1 : 0) + (seen.has(tile.b) ? 1 : 0);
}
