import { DIFFICULTIES, MATCH_LENGTHS } from './match.js';
import { VARIANTS } from './variants.js';

export const SAVE_VERSION = 1;

const PHASES = ['play', 'givePenalty', 'roundOver'];
const SIZE = 6;

export function serializeGame({ match, state }) {
  return JSON.stringify({ v: SAVE_VERSION, match, state });
}

const fail = (reason) => ({ ok: false, reason });
const isInt = (n) => Number.isInteger(n);
const isObj = (o) => o !== null && typeof o === 'object' && !Array.isArray(o);

function validateBoard(board) {
  if (!Array.isArray(board)) return 'board';
  const counts = new Map();
  for (let l = 0; l < board.length; l++) {
    const layer = board[l];
    if (!Array.isArray(layer) || layer.length !== SIZE) return 'board';
    for (let r = 0; r < SIZE; r++) {
      if (!Array.isArray(layer[r]) || layer[r].length !== SIZE) return 'board';
      for (let c = 0; c < SIZE; c++) {
        const cell = layer[r][c];
        if (cell === null) continue;
        if (!isObj(cell) || !isInt(cell.tileId) || typeof cell.colour !== 'string') return 'board';
        if (l > 0 && !board[l - 1][r]?.[c]) return 'floating';
        counts.set(cell.tileId, (counts.get(cell.tileId) ?? 0) + 1);
      }
    }
  }
  return [...counts.values()].every((n) => n === 2) ? counts : 'board';
}

function validate(data) {
  if (!isObj(data) || data.v !== SAVE_VERSION) return 'version';
  const { match, state } = data;
  if (!isObj(match) || !isObj(state) || !isObj(match.config)) return 'shape';
  if (!VARIANTS.includes(match.variant) || match.variant !== match.config.variant) return 'variant';
  if (!DIFFICULTIES.includes(match.config.difficulty)) return 'difficulty';
  if (!MATCH_LENGTHS.includes(match.config.matchLength)) return 'matchLength';
  if (!isInt(match.rngState) || match.rngState < 0 || match.rngState > 0xffffffff) return 'rngState';
  if (!Array.isArray(match.players) || match.players.length < 1 || !isObj(match.totals)) return 'match';
  if (!isInt(match.roundsPlayed) || !isInt(match.nextFirstSeat)) return 'match';

  if (!PHASES.includes(state.phase)) return 'phase';
  if (!Array.isArray(state.players) || state.players.length !== match.players.length) return 'players';
  if (!Array.isArray(state.reserve) || !state.reserve.every(isInt)) return 'reserve';
  if (!isInt(state.seat) || state.seat < 0 || state.seat >= state.players.length) return 'seat';
  if (!isInt(state.passStreak) || typeof state.cornersOpen !== 'boolean') return 'state';
  if (!isObj(state.solitaire) || !Array.isArray(state.solitaire.byLayer)) return 'state';

  const ids = new Set();
  const seen = [];
  for (const [i, p] of state.players.entries()) {
    if (!isObj(p) || p.id !== match.players[i].id || ids.has(p.id)) return 'players';
    ids.add(p.id);
    if (!Array.isArray(p.hand) || !p.hand.every(isInt) || typeof p.isOut !== 'boolean') return 'players';
    seen.push(...p.hand);
  }
  const current = state.players.find((p) => p.id === state.currentPlayerId);
  if (!current) return 'currentPlayerId';
  if (state.phase !== 'roundOver' && current.isOut) return 'currentPlayerId';
  if (state.phase === 'givePenalty') {
    const pp = state.pendingPenalty;
    if (!isObj(pp) || pp.fromId !== state.currentPlayerId || !ids.has(pp.toId) || !isInt(pp.fromHand)) return 'pendingPenalty';
    if (pp.fromHand < 1 || pp.fromHand > current.hand.length) return 'pendingPenalty';
  }

  const boardTiles = validateBoard(state.board);
  if (typeof boardTiles === 'string') return boardTiles;
  seen.push(...state.reserve, ...boardTiles.keys());
  if (seen.length !== 36 || new Set(seen).size !== 36 || !seen.every((id) => id >= 0 && id < 36)) return 'tiles';
  return null;
}

export function parseSave(json) {
  try {
    const data = JSON.parse(json);
    const problem = validate(data);
    return problem ? fail(problem) : { ok: true, match: data.match, state: data.state };
  } catch {
    return fail('unreadable');
  }
}
