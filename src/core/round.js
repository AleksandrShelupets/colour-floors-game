import { applyPlacement } from './board.js';
import { explainIllegal, isContactPlacement, legalMoves, normalisePlacement } from './moves.js';
import { handSize } from './variants.js';
import { getPlayerView } from './view.js';

export class IllegalMoveError extends Error {
  constructor(reason) {
    super(`illegal move: ${reason}`);
    this.name = 'IllegalMoveError';
    this.reason = reason;
  }
}

const byId = (state, id) => state.players.find((p) => p.id === id);
const partnerOf = (state, p) => state.players.find((q) => q.teamId === p.teamId && q.id !== p.id);

// ---- scoring rules, isolated on purpose (proposals 4 and 8) ----

export function penaltyFor(placements) {
  return placements.reduce((sum, p) => sum + (p.layer - 1), 0);
}

// Proposal 4a: the player leaving collects every tile still held by the others, partner included.
export function scoreOnExit(state, playerId) {
  return state.players.filter((p) => p.id !== playerId).reduce((sum, p) => sum + p.hand.length, 0);
}

// Proposal 8b: fewer tiles ranks higher; equal counts are ordered by turn order from the round's first seat.
export function scoreBlocked(state) {
  const n = state.players.length;
  const rank = (p) => (state.players.indexOf(p) - state.firstSeat + n) % n;
  const active = state.players
    .filter((p) => !p.isOut)
    .sort((a, b) => a.hand.length - b.hand.length || rank(a) - rank(b));
  return active.map((p, i) => ({
    id: p.id,
    points: active.slice(i + 1).reduce((s, q) => s + q.hand.length, 0),
  }));
}

export function scoreSolitaire(state) {
  const byLayer = state.solitaire.byLayer.slice();
  const unplaced = state.players[0].hand.length + state.reserve.length;
  const bonus = unplaced === 0 ? 5 : 0;
  const score = byLayer.reduce((s, n, i) => s + n * i, 0) - unplaced + bonus;
  return { score, breakdown: { byLayer, unplaced, bonus } };
}

// ---- turn machinery ----

function actorForSeat(state, seat) {
  const p = state.players[seat];
  if (!p.isOut) return p;
  if (state.mode === 'tandem') {
    const partner = partnerOf(state, p);
    if (partner && !partner.isOut) return partner;
  }
  return null;
}

function nextTurn(state, fromSeat) {
  const n = state.players.length;
  for (let k = 1; k <= n; k++) {
    const seat = (fromSeat + k) % n;
    const actor = actorForSeat(state, seat);
    if (actor) return { seat, actor };
  }
  return null;
}

function turnsPerCircle(state) {
  return state.players.reduce((n, _, seat) => n + (actorForSeat(state, seat) ? 1 : 0), 0);
}

function drawFromReserve(state, player, count) {
  const taken = state.reserve.splice(0, count);
  player.hand.push(...taken);
  return taken.length;
}

function playerOut(state, player, events) {
  const points = scoreOnExit(state, player.id);
  player.isOut = true;
  player.finishOrder = state.players.filter((p) => p.finishOrder !== null).length + 1;
  player.roundScore += points;
  events.push({ type: 'playerOut', playerId: player.id, points });
}

function finishRound(state, reason, events) {
  const n = state.players.length;
  const rest = state.players.filter((p) => p.finishOrder === null);
  let blocked = [];
  if (reason === 'blocked') blocked = scoreBlocked(state);
  const rank = (p) => (state.players.indexOf(p) - state.firstSeat + n) % n;
  const ordered = reason === 'blocked' ? blocked.map((b) => byId(state, b.id)) : rest.sort((a, b) => rank(a) - rank(b));
  for (const b of blocked) byId(state, b.id).roundScore += b.points;
  for (const p of ordered) p.finishOrder = state.players.filter((q) => q.finishOrder !== null).length + 1;

  const result = {
    reason,
    scores: Object.fromEntries(state.players.map((p) => [p.id, p.roundScore])),
    finishOrder: [...state.players].sort((a, b) => a.finishOrder - b.finishOrder).map((p) => p.id),
  };
  if (state.mode === 'tandem') {
    result.teamScores = { A: 0, B: 0 };
    for (const p of state.players) result.teamScores[p.teamId] += p.roundScore;
  }
  state.phase = 'roundOver';
  state.pendingPenalty = null;
  state.result = result;
  events.push({ type: 'roundOver', result });
}

function finishSolitaire(state, events) {
  const { score, breakdown } = scoreSolitaire(state);
  const p = state.players[0];
  p.roundScore = score;
  p.finishOrder = 1;
  finishRound(state, 'solitaireEnd', events);
  state.result.solitaireBreakdown = breakdown;
}

// true when the round ended
function checkRoundEnd(state, events) {
  if (state.mode === 'tandem') {
    const teamDone = ['A', 'B'].some((t) => state.players.filter((p) => p.teamId === t).every((p) => p.isOut));
    if (!teamDone) return false;
  } else if (state.players.filter((p) => !p.isOut).length > 1) {
    return false;
  }
  finishRound(state, 'finished', events);
  return true;
}

// Starts the turn of state.currentPlayerId; actors that have nothing left leave immediately.
function beginTurn(state, events) {
  for (;;) {
    const actor = byId(state, state.currentPlayerId);
    if (state.colourRule === 'both' && state.reserve.length > 0) {
      drawFromReserve(state, actor, 1);
      state.passStreak = 0;
      events.push({ type: 'drew', playerId: actor.id, count: 1, reason: 'turnStart' });
    }
    if (state.mode === 'solitaire' || actor.hand.length > 0 || state.reserve.length > 0) break;
    playerOut(state, actor, events);
    if (checkRoundEnd(state, events)) return;
    const next = nextTurn(state, state.seat);
    state.seat = next.seat;
    state.currentPlayerId = next.actor.id;
  }
  events.push({ type: 'turnStarted', playerId: state.currentPlayerId });
}

function advanceTurn(state, events) {
  const next = nextTurn(state, state.seat);
  state.seat = next.seat;
  state.currentPlayerId = next.actor.id;
  beginTurn(state, events);
}

function finishTurn(state, events) {
  const mover = byId(state, state.currentPlayerId);
  if (mover.hand.length === 0 && state.reserve.length === 0) {
    if (state.mode === 'solitaire') {
      finishSolitaire(state, events);
      return;
    }
    playerOut(state, mover, events);
    if (checkRoundEnd(state, events)) return;
  }
  advanceTurn(state, events);
}

function payPenalty(state, mover, placements, events) {
  const due = penaltyFor(placements);
  if (due === 0) return;
  const recipient = nextTurn(state, state.seat).actor;
  const fromReserve = drawFromReserve(state, recipient, due);
  if (fromReserve > 0) events.push({ type: 'penalty', fromId: mover.id, toId: recipient.id, fromReserve, fromHand: 0 });
  const missing = Math.min(due - fromReserve, mover.hand.length);
  if (missing === 0) return;
  if (missing === mover.hand.length) {
    recipient.hand.push(...mover.hand.splice(0));
    events.push({ type: 'penalty', fromId: mover.id, toId: recipient.id, fromReserve: 0, fromHand: missing });
    return;
  }
  state.phase = 'givePenalty';
  state.pendingPenalty = { fromId: mover.id, toId: recipient.id, fromHand: missing };
}

function validatePlace(state, move) {
  if (!Array.isArray(move.placements) || move.placements.length < 1 || move.placements.length > 2) {
    throw new IllegalMoveError('badMove');
  }
  const view = getPlayerView(state, state.currentPlayerId);
  const placements = move.placements.map((p) => {
    if (!p || !Array.isArray(p.cells) || !Array.isArray(p.colours) || p.cells.length !== 2 || p.colours.length !== 2) {
      throw new IllegalMoveError('badMove');
    }
    if (!p.cells.every((c) => Array.isArray(c) && c.length === 2)) throw new IllegalMoveError('badMove');
    return normalisePlacement(p);
  });
  for (const p of placements) {
    const reason = explainIllegal(view, p);
    if (reason) throw new IllegalMoveError(reason);
  }
  if (placements.length === 2) {
    const [a, b] = placements;
    const sameCell = a.cells.some(([r, c]) => b.cells.some(([r2, c2]) => r === r2 && c === c2));
    const hand = view.me.hand;
    const bothDoubles = placements.every((p) => hand.find((t) => t.id === p.tileId).isDouble);
    if (a.tileId === b.tileId || sameCell || !bothDoubles || a.layer < 2 || b.layer < 2) {
      throw new IllegalMoveError('badDoublePair');
    }
  }
  return placements;
}

function applyPlace(state, move, events) {
  const placements = validatePlace(state, move);
  const mover = byId(state, state.currentPlayerId);

  if (placements[0].layer === 1 && isContactPlacement(state.board, placements[0])) state.cornersOpen = false;
  for (const p of placements) {
    state.board = applyPlacement(state.board, p);
    mover.hand.splice(mover.hand.indexOf(p.tileId), 1);
    if (state.mode === 'solitaire') {
      const by = state.solitaire.byLayer;
      while (by.length < p.layer) by.push(0);
      by[p.layer - 1]++;
    }
  }
  state.lastMove = { playerId: mover.id, placements };
  state.passStreak = 0;
  const due = state.mode === 'solitaire' ? 0 : penaltyFor(placements);
  events.push({ type: 'placed', playerId: mover.id, placements, penaltyDue: due });

  if (state.colourRule !== 'both') {
    const drawn = drawFromReserve(state, mover, Math.max(0, handSize(state.variant) - mover.hand.length));
    if (drawn > 0) events.push({ type: 'drew', playerId: mover.id, count: drawn, reason: 'refill' });
  }
  if (due > 0) payPenalty(state, mover, placements, events);
  if (state.phase === 'givePenalty') return;
  finishTurn(state, events);
}

function applyPass(state, events) {
  const view = getPlayerView(state, state.currentPlayerId);
  const hasMove = legalMoves(view).some((m) => m.type === 'place');
  if (hasMove) throw new IllegalMoveError('hasMoves');
  events.push({ type: 'passed', playerId: state.currentPlayerId });
  state.passStreak++;
  if (state.mode === 'solitaire') {
    finishSolitaire(state, events);
  } else if (state.passStreak >= turnsPerCircle(state)) {
    finishRound(state, 'blocked', events);
  } else {
    advanceTurn(state, events);
  }
}

function applyGivePenalty(state, move, events) {
  const pending = state.pendingPenalty;
  const mover = byId(state, pending.fromId);
  const ids = move.tileIds;
  const valid =
    Array.isArray(ids) &&
    ids.length === pending.fromHand &&
    new Set(ids).size === ids.length &&
    ids.every((id) => mover.hand.includes(id));
  if (!valid) throw new IllegalMoveError('badPenalty');
  const recipient = byId(state, pending.toId);
  for (const id of ids) {
    mover.hand.splice(mover.hand.indexOf(id), 1);
    recipient.hand.push(id);
  }
  events.push({ type: 'penalty', fromId: mover.id, toId: recipient.id, fromReserve: 0, fromHand: ids.length });
  state.pendingPenalty = null;
  state.phase = 'play';
  finishTurn(state, events);
}

export function applyMove(prev, move) {
  if (prev.phase === 'roundOver') throw new IllegalMoveError('roundOver');
  if (!move || typeof move.type !== 'string') throw new IllegalMoveError('badMove');
  const state = structuredClone(prev);
  const events = [];
  const expected = state.phase === 'givePenalty' ? 'givePenalty' : null;
  if (expected && move.type !== expected) throw new IllegalMoveError('wrongPhase');
  if (!expected && move.type === 'givePenalty') throw new IllegalMoveError('wrongPhase');

  if (move.type === 'place') applyPlace(state, move, events);
  else if (move.type === 'pass') applyPass(state, events);
  else if (move.type === 'givePenalty') applyGivePenalty(state, move, events);
  else throw new IllegalMoveError('badMove');
  return { state, events };
}

// reserve: shuffled array of tile ids; firstSeat: index of the player who opens the round
export function startRound(match, reserve, firstSeat) {
  const size = handSize(match.variant);
  const deck = reserve.slice();
  const state = {
    config: match.config,
    variant: match.variant,
    mode: match.mode,
    colourRule: match.colourRule,
    roundNumber: match.roundsPlayed + 1,
    phase: 'play',
    board: [],
    cornersOpen: true,
    players: match.players.map((p) => ({
      ...p,
      hand: deck.splice(0, size),
      isOut: false,
      finishOrder: null,
      roundScore: 0,
      matchScore: match.totals[p.teamId ?? p.id],
    })),
    reserve: deck,
    seat: firstSeat,
    firstSeat,
    currentPlayerId: match.players[firstSeat].id,
    pendingPenalty: null,
    lastMove: null,
    passStreak: 0,
    solitaire: { byLayer: [] },
    result: null,
  };
  const events = [];
  beginTurn(state, events);
  return { state, events };
}
