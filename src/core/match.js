import { createRng } from './rng.js';
import { startRound } from './round.js';
import { createTileSet } from './tiles.js';
import { VARIANTS, resolveVariant } from './variants.js';

export const DIFFICULTIES = ['easy', 'medium', 'hard'];
export const MATCH_LENGTHS = ['rounds7', 'points17'];

function buildPlayers(mode, aiCount, difficulty) {
  const human = { id: 'human', name: 'You', kind: 'human' };
  const ai = (n, teamId) => {
    const p = { id: `ai${n}`, name: `AI ${n}`, kind: 'ai', difficulty };
    if (teamId) p.teamId = teamId;
    return p;
  };
  if (mode === 'solitaire') return [human];
  if (mode === 'tandem') return [{ ...human, teamId: 'A' }, ai(1, 'B'), ai(2, 'A'), ai(3, 'B')];
  return [human, ...Array.from({ length: aiCount }, (_, i) => ai(i + 1))];
}

export function createMatch(config) {
  if (!VARIANTS.includes(config.variant)) throw new Error(`unknown variant: ${config.variant}`);
  if (!DIFFICULTIES.includes(config.difficulty)) throw new Error(`unknown difficulty: ${config.difficulty}`);
  if (!MATCH_LENGTHS.includes(config.matchLength)) throw new Error(`unknown match length: ${config.matchLength}`);
  const aiCount = Math.min(3, Math.max(1, Math.trunc(config.aiCount) || 1));
  const { mode, colourRule } = resolveVariant(config.variant);
  const players = buildPlayers(mode, aiCount, config.difficulty);
  const rng = createRng(config.seed);
  const nextFirstSeat = rng.int(players.length);
  const totals = mode === 'tandem' ? { A: 0, B: 0 } : Object.fromEntries(players.map((p) => [p.id, 0]));
  return {
    config: { ...config, aiCount },
    variant: config.variant,
    mode,
    colourRule,
    players,
    rngState: rng.getState(),
    nextFirstSeat,
    roundsPlayed: 0,
    totals,
  };
}

export function startNextRound(match) {
  const next = structuredClone(match);
  const rng = createRng(next.rngState);
  const reserve = rng.shuffle(createTileSet().map((t) => t.id));
  next.rngState = rng.getState();
  const firstSeat = next.nextFirstSeat;
  next.nextFirstSeat = (firstSeat + 1) % next.players.length;
  const { state, events } = startRound(next, reserve, firstSeat);
  return { match: next, state, events };
}

export function recordRound(match, result) {
  const next = structuredClone(match);
  const scores = next.mode === 'tandem' ? result.teamScores : result.scores;
  for (const [key, points] of Object.entries(scores)) next.totals[key] += points;
  next.roundsPlayed += 1;
  return next;
}

export function getMatchResult(match) {
  const totals = { ...match.totals };
  const top = Math.max(...Object.values(totals));
  const finished =
    match.mode === 'solitaire'
      ? match.roundsPlayed >= 1
      : match.config.matchLength === 'rounds7'
        ? match.roundsPlayed >= 7
        : top >= 17;
  const winners = finished ? Object.keys(totals).filter((k) => totals[k] === top) : [];
  return { finished, totals, winners };
}
