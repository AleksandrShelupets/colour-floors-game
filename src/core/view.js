import { tileById, createTileSet } from './tiles.js';

export function getPlayerView(state, playerId) {
  const me = state.players.find((p) => p.id === playerId);
  if (!me) throw new Error(`unknown player: ${playerId}`);

  const board = structuredClone(state.board);
  const onBoard = new Set();
  for (const layer of board) for (const row of layer) for (const cell of row) if (cell) onBoard.add(cell.tileId);
  const mine = new Set(me.hand);

  return {
    config: state.config,
    mode: state.mode,
    colourRule: state.colourRule,
    roundNumber: state.roundNumber,
    phase: state.phase,
    board,
    cornersOpen: state.cornersOpen,
    currentPlayerId: state.currentPlayerId,
    me: { id: me.id, hand: me.hand.map(tileById) },
    players: state.players.map((p) => {
      const pub = {
        id: p.id,
        name: p.name,
        kind: p.kind,
        handCount: p.hand.length,
        isOut: p.isOut,
        finishOrder: p.finishOrder,
        roundScore: p.roundScore,
        matchScore: p.matchScore,
      };
      if (p.difficulty) pub.difficulty = p.difficulty;
      if (p.teamId) pub.teamId = p.teamId;
      return pub;
    }),
    reserveCount: state.reserve.length,
    pendingPenalty: state.pendingPenalty ? { ...state.pendingPenalty } : null,
    lastMove: state.lastMove ? structuredClone(state.lastMove) : null,
    unseenTiles: createTileSet().filter((t) => !onBoard.has(t.id) && !mine.has(t.id)),
  };
}
