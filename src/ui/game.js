import { choosePenaltyTiles, chooseMove } from '../ai/ai.js';
import { createMatch, getMatchResult, recordRound, startNextRound } from '../core/match.js';
import { legalMoves, placementsForTile, secondDoubleOptions } from '../core/moves.js';
import { createRng } from '../core/rng.js';
import { applyMove } from '../core/round.js';
import { getPlayerView } from '../core/view.js';
import { appendLog, describeBoard, playerName, renderHand, renderPlaces, renderPlayers } from './render.js';
import { showResult, showScreen } from './screens.js';
import { S } from './strings.js';
import { clearGame, saveGame } from './storage.js';

const $ = (id) => document.getElementById(id);
const orientKey = (p) => `${p.cells[0][1] === p.cells[1][1] ? 'v' : 'h'}${p.colours.join('')}`;
const sameCell = (a, b) => a[0] === b[0] && a[1] === b[1];

export function createGame({ board, onExit }) {
  const els = {
    players: $('players'),
    hand: $('hand'),
    status: $('status'),
    places: $('places'),
    log: $('log'),
    rotate: $('rotate-btn'),
    place: $('place-btn'),
    second: $('second-btn'),
    cancel: $('cancel-btn'),
    pass: $('pass-btn'),
    desc: $('board-desc'),
    round: $('round-label'),
    penalty: $('penalty'),
    penaltyHand: $('penalty-hand'),
    penaltyConfirm: $('penalty-confirm'),
  };
  const aiRng = createRng((Math.random() * 2 ** 32) >>> 0);
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let match = null;
  let state = null;
  let timer = null;
  let ui = freshUi();

  function freshUi() {
    return { sel: null, orient: 0, preview: null, first: null, second: null, penaltyPick: [] };
  }

  els.rotate.textContent = S.rotate;
  els.place.textContent = S.place;
  els.second.textContent = S.secondDouble;
  els.cancel.textContent = S.cancel;
  els.pass.textContent = S.pass;
  els.penaltyConfirm.textContent = S.penaltyConfirm;
  $('places-title').textContent = S.places;
  $('penalty-title').textContent = S.penaltyTitle;

  const humanView = () => getPlayerView(state, 'human');
  const nameOf = (id) => playerName(state.players.find((p) => p.id === id));

  function delay() {
    const humanOut = state.players.find((p) => p.id === 'human').isOut;
    if (humanOut) return 120;
    return reducedMotion ? 250 : 700;
  }

  // ---- derived input state ----

  function options(view) {
    if (ui.second) return ui.second;
    if (ui.sel === null) return [];
    return placementsForTile(view, ui.sel);
  }

  function orientKeys(placements) {
    return [...new Set(placements.map(orientKey))].sort();
  }

  function highlights(view) {
    const opts = options(view);
    if (ui.second) return opts;
    const keys = orientKeys(opts);
    if (keys.length === 0) return [];
    return opts.filter((p) => orientKey(p) === keys[ui.orient % keys.length]);
  }

  // ---- rendering ----

  function refresh() {
    const view = humanView();
    const myTurn = state.currentPlayerId === 'human' && state.phase !== 'roundOver';
    const inPlay = myTurn && state.phase === 'play';
    const moves = inPlay ? legalMoves(view) : [];
    const mustPass = inPlay && moves.every((m) => m.type === 'pass');

    els.round.textContent = S.round(state.roundNumber);
    renderPlayers(els.players, view);
    els.desc.textContent = describeBoard(view);

    const hl = inPlay && !mustPass ? highlights(view) : [];
    board.render(view, { highlights: hl, preview: ui.preview });

    renderHand(els.hand, view.me.hand, {
      selectedId: ui.sel,
      enabled: inPlay && !mustPass && !ui.second,
      onSelect: selectTile,
    });

    const keys = ui.sel !== null && !ui.second ? orientKeys(options(view)) : [];
    els.rotate.disabled = keys.length < 2;
    els.place.disabled = !ui.preview || (ui.second && ui.preview.length < 2);
    els.place.textContent = ui.preview?.length === 2 ? S.placeBoth : S.place;
    els.cancel.hidden = !(ui.sel !== null || ui.second);
    els.pass.hidden = !mustPass;
    els.place.hidden = !inPlay || mustPass;
    els.rotate.hidden = !inPlay || mustPass;
    const canSecond =
      !ui.second &&
      ui.preview?.length === 1 &&
      ui.preview[0].layer >= 2 &&
      view.me.hand.find((t) => t.id === ui.preview[0].tileId)?.isDouble &&
      secondDoubleOptions(view, ui.preview[0]).length > 0;
    els.second.hidden = !canSecond;

    renderPlaces(els.places, hl, ui.preview ?? [], pickPlacement);

    if (state.phase === 'roundOver') els.status.textContent = '';
    else if (mustPass) els.status.textContent = S.noMoves;
    else if (state.phase === 'givePenalty' && myTurn) els.status.textContent = '';
    else if (!myTurn) els.status.textContent = S.waiting(nameOf(state.currentPlayerId));
    else if (ui.second && !ui.preview?.[1]) els.status.textContent = S.chooseSecond;
    else if (ui.preview) els.status.textContent = S.confirmSpot;
    else if (ui.sel !== null) els.status.textContent = hl.length ? S.chooseSpot : S.placesEmpty;
    else els.status.textContent = `${S.yourTurn} ${S.chooseTile}`;
  }

  // ---- human input ----

  function selectTile(id) {
    ui = { ...freshUi(), sel: ui.sel === id ? null : id };
    refresh();
  }

  function pickPlacement(p) {
    if (ui.second) ui.preview = [ui.first, p];
    else ui.preview = [p];
    refresh();
  }

  function onBoardTap(clientX, clientY) {
    if (state.currentPlayerId !== 'human' || state.phase !== 'play') return;
    const cell = board.cellAt(clientX, clientY);
    if (!cell) return;
    const hl = highlights(humanView()).filter((p) => p.cells.some((c) => sameCell(c, cell)));
    if (hl.length === 0) {
      els.status.textContent = ui.sel === null ? S.chooseTile : S.chooseSpot;
      return;
    }
    pickPlacement(hl.find((p) => sameCell(p.cells[0], cell)) ?? hl[0]);
  }

  els.rotate.addEventListener('click', () => {
    ui.orient += 1;
    ui.preview = null;
    refresh();
  });
  els.cancel.addEventListener('click', () => {
    if (ui.second) {
      ui = { ...freshUi(), sel: ui.first.tileId, preview: [ui.first] };
    } else {
      ui = freshUi();
    }
    refresh();
  });
  els.second.addEventListener('click', () => {
    const first = ui.preview[0];
    ui = { ...freshUi(), sel: first.tileId, first, second: secondDoubleOptions(humanView(), first), preview: [first] };
    refresh();
  });
  els.place.addEventListener('click', () => {
    if (!ui.preview) return;
    const placements = ui.preview;
    ui = freshUi();
    commit({ type: 'place', placements });
  });
  els.pass.addEventListener('click', () => commit({ type: 'pass' }));

  const canvas = $('board');
  canvas.addEventListener('pointerup', (e) => onBoardTap(e.clientX, e.clientY));

  // ---- penalty dialog (human gives tiles from hand) ----

  function openPenalty() {
    const view = humanView();
    const need = view.pendingPenalty.fromHand;
    $('penalty-text').textContent = S.penaltyText(need);
    const draw = () => {
      renderHand(els.penaltyHand, view.me.hand, {
        multi: true,
        picked: ui.penaltyPick,
        onSelect: (id) => {
          const i = ui.penaltyPick.indexOf(id);
          if (i >= 0) ui.penaltyPick.splice(i, 1);
          else if (ui.penaltyPick.length < need) ui.penaltyPick.push(id);
          draw();
        },
      });
      els.penaltyConfirm.disabled = ui.penaltyPick.length !== need;
    };
    ui.penaltyPick = [];
    draw();
    els.penalty.hidden = false;
    els.penaltyHand.querySelector('button')?.focus();
  }

  els.penaltyConfirm.addEventListener('click', () => {
    const tileIds = ui.penaltyPick.slice();
    ui = freshUi();
    els.penalty.hidden = true;
    commit({ type: 'givePenalty', tileIds });
  });

  // ---- turn loop ----

  function logEvents(events) {
    for (const e of events) {
      if (e.type === 'placed') appendLog(els.log, S.log.placed(nameOf(e.playerId), Math.max(...e.placements.map((p) => p.layer))));
      else if (e.type === 'passed') appendLog(els.log, S.log.passed(nameOf(e.playerId)));
      else if (e.type === 'penalty') appendLog(els.log, S.log.penalty(nameOf(e.toId), e.fromReserve + e.fromHand));
      else if (e.type === 'playerOut') appendLog(els.log, S.log.out(nameOf(e.playerId), e.points));
    }
  }

  function commit(move) {
    const res = applyMove(state, move);
    state = res.state;
    logEvents(res.events);
    if (state.phase !== 'roundOver') saveGame(match, state);
    step();
  }

  function step() {
    clearTimeout(timer);
    if (state.phase === 'roundOver') {
      refresh();
      timer = setTimeout(endRound, reducedMotion ? 300 : 900);
      return;
    }
    refresh();
    const actor = state.players.find((p) => p.id === state.currentPlayerId);
    if (actor.kind === 'human') {
      if (state.phase === 'givePenalty') openPenalty();
      return;
    }
    timer = setTimeout(() => {
      const view = getPlayerView(state, actor.id);
      const move =
        state.phase === 'givePenalty'
          ? { type: 'givePenalty', tileIds: choosePenaltyTiles(view, view.pendingPenalty.fromHand, actor.difficulty, aiRng) }
          : chooseMove(view, actor.difficulty, aiRng);
      commit(move);
    }, delay());
  }

  function endRound() {
    const result = state.result;
    match = recordRound(match, result);
    const mr = getMatchResult(match);
    const tandem = match.mode === 'tandem';
    const keys = tandem ? ['A', 'B'] : state.players.map((p) => p.id);
    const nameFor = (k) => (tandem ? S.team(k) : playerName(state.players.find((p) => p.id === k)));
    const roundScores = tandem ? result.teamScores : result.scores;
    const rows = keys.map((k) => ({
      name: nameFor(k),
      round: roundScores[k],
      total: mr.totals[k],
      highlight: mr.finished && mr.winners.includes(k),
    }));
    const note = { blocked: S.blocked, finished: S.finished, solitaireEnd: S.solitaireEnd }[result.reason];
    const extra = result.solitaireBreakdown ? S.solitaireBreakdown(result.solitaireBreakdown) : '';
    if (mr.finished) clearGame();
    showResult({
      title: mr.finished ? S.matchOver : S.roundOver(state.roundNumber),
      note: mr.finished ? `${S.winner(mr.winners.map(nameFor).join(', '))}. ${note}` : note,
      rows,
      extra,
      buttonLabel: mr.finished ? S.playAgain : S.nextRound,
      onNext: mr.finished ? onExit : beginRound,
    });
  }

  function beginRound() {
    const next = startNextRound(match);
    match = next.match;
    state = next.state;
    ui = freshUi();
    els.log.replaceChildren();
    showScreen('game');
    saveGame(match, state);
    step();
  }

  return {
    start(config) {
      match = createMatch(config);
      beginRound();
    },
    resume(saved) {
      match = saved.match;
      state = saved.state;
      ui = freshUi();
      els.log.replaceChildren();
      showScreen('game');
      step();
    },
    stop() {
      clearTimeout(timer);
    },
  };
}
