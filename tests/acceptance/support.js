// Shared helpers for acceptance tests. Uses ONLY the public API from
// "Contract for frontend" in 02-development-plan.md. Not a test file (no *.test.js suffix).
import { createMatch, startNextRound, recordRound, getMatchResult } from '../../src/core/match.js';
import { applyMove } from '../../src/core/round.js';
import { getPlayerView } from '../../src/core/view.js';
import { createTileSet } from '../../src/core/tiles.js';
import { createRng } from '../../src/core/rng.js';
import { chooseMove, choosePenaltyTiles } from '../../src/ai/ai.js';

export const TILES = createTileSet();

export function cfg(variant = 'classic', extra = {}) {
  return { variant, aiCount: 2, difficulty: 'easy', matchLength: 'rounds7', seed: 1, ...extra };
}

export function tile(a, b) {
  const t = TILES.find((x) => (x.a === a && x.b === b) || (x.a === b && x.b === a));
  if (!t) throw new Error(`no tile ${a}/${b}`);
  return t;
}

export function startRound(variant = 'classic', extra = {}) {
  const m = createMatch(cfg(variant, extra));
  return startNextRound(m); // { match, state, events }
}

// ---- hand-built positions (via PlayerView; legalMoves/placementsForTile/explainIllegal accept a view) ----

export function emptyLayer() {
  return Array.from({ length: 6 }, () => Array(6).fill(null));
}

// entries: [tileId, [r,c], colour, [r,c], colour]
export function layerOf(entries) {
  const l = emptyLayer();
  for (const [tileId, [r1, c1], col1, [r2, c2], col2] of entries) {
    l[r1][c1] = { tileId, colour: col1 };
    l[r2][c2] = { tileId, colour: col2 };
  }
  return l;
}

// ids of tiles not in `exclude`, for use as filler on the board
export function pool(exclude = []) {
  const ex = new Set(exclude);
  return TILES.map((t) => t.id).filter((id) => !ex.has(id));
}

export function fixtureView({ layers, hand = [], cornersOpen = true, colourRule = 'none', variant = 'classic' } = {}) {
  const { state } = startRound(variant);
  const view = structuredClone(getPlayerView(state, 'human'));
  if (layers) view.board = layers;
  view.me = { ...view.me, hand };
  view.cornersOpen = cornersOpen;
  view.colourRule = colourRule;
  view.phase = 'play';
  view.currentPlayerId = 'human';
  view.pendingPenalty = null;
  view.lastMove = null;
  view.reserveCount = 10;
  return view;
}

export const cellsKey = (cells) => cells.map(([r, c]) => `${r},${c}`).sort().join('|');

// ---- headless simulation through the public API ----

// pickers: { human: difficulty, ai1: difficulty, ... } or a single difficulty string
export function runRound(startState, { difficulty = 'easy', seed = 1, observe } = {}) {
  const rng = createRng(seed * 7919 + 13);
  let state = startState;
  const events = [];
  let steps = 0;
  while (state.phase !== 'roundOver') {
    if (++steps > 4000) throw new Error('round did not terminate');
    const actor = state.currentPlayerId;
    const view = getPlayerView(state, actor);
    if (observe) observe(view, state);
    const d = typeof difficulty === 'string' ? difficulty : difficulty[actor] ?? 'easy';
    const move =
      state.phase === 'givePenalty'
        ? { type: 'givePenalty', tileIds: choosePenaltyTiles(view, view.pendingPenalty.fromHand, d, rng) }
        : chooseMove(view, d, rng);
    const r = applyMove(state, move);
    state = r.state;
    events.push(...r.events);
  }
  const over = events.filter((e) => e.type === 'roundOver').at(-1);
  return { state, events, result: over.result };
}

export function playMatch(config, { difficulty = 'easy', maxRounds = 60 } = {}) {
  let match = createMatch(config);
  const rounds = [];
  for (let i = 1; i <= maxRounds; i++) {
    const s = startNextRound(match);
    const r = runRound(s.state, { difficulty, seed: config.seed + i });
    match = recordRound(s.match, r.result);
    const mr = getMatchResult(match);
    rounds.push({ result: r.result, mr });
    if (mr.finished) break;
  }
  return { match, rounds, mr: rounds.at(-1).mr };
}
