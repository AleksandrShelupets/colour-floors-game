# Rules — "Кольорові поверхи"

Rules transcribed from the source manual (`simino_manual.pdf`, Ukrainian). The game is
an original digital implementation of these mechanics under its own name and its own
visual design. Do NOT use the original title, publisher name, logo or ornamental art.

## Components

- Board: square field, 6 x 6 cells per layer (a tile covers 2 adjacent cells).
- 36 rectangular tiles (dominoes). Each half carries one of 8 colours:
  white, yellow, orange, red, purple, blue, green, black.
- Domino principle: every unordered pair of colours occurs exactly once
  (28 mixed tiles) plus 8 doubles (one per colour) = 36 tiles.
- Layers ("поверхи"): tiles are stacked in a 1st, 2nd, 3rd ... layer.

## Goal

Get rid of your tiles before your opponents. Solo: place all tiles.

## Setup (classic)

- All tiles face down, shuffled = the reserve ("резерв").
- Each player draws 5 tiles; a player sees only their own tiles.
- Normal turn: place one tile, then draw one tile back up to 5 (if the reserve has tiles).
- First player is chosen by agreement / lot.

## First layer

1. **Opening corners.** The first player places any tile in any corner of the board,
   flush against the board edges (4 possible orientations per corner: horizontal or
   vertical along either edge).
2. Next player may place a tile in **another free corner only if both colours of the
   tile differ from all colours of tiles already placed** (so up to 4 corners).
3. Instead of a free corner, a player may place a tile **adjacent by colour**
   ("в стик"): one half of the new tile touches (shares a cell edge with) a placed
   half of the **same colour**. Tile may be horizontal or vertical (see manual Fig.5:
   black-blue tile can attach black-to-black or blue-to-blue in several positions).
4. **Once any tile has been placed adjacent ("в стик"), corners are closed for the
   rest of the round** — all further tiles only attach by colour.
5. On the first layer a player must not create a **"hole"**: a free space on the
   layer that no tile could ever fill (e.g. an isolated single cell). An illegal
   move that creates a hole must be taken back / changed. (Implementation: reject
   any 1st-layer placement that leaves an empty region of odd size or a single
   isolated cell that can't be covered by a domino.)
6. If a player cannot place any tile, they skip the turn.

## Upper layers (2nd, 3rd, ...)

- On layers 2+ tiles are placed **only on top of a "joint"** ("стик") of the layer
  below: the new tile covers exactly 2 adjacent cells of the layer below, those two
  cells belong to **two different tiles**, and the colours match:
  the new tile's halves have the same colours as the cells they cover
  (a double covers a joint of two same-colour cells from two tiles).
- A tile may not be placed directly on top of one single tile ("тайл на тайл").
- Each cell of the lower layer must be occupied for a cell above it to be used.
- Mixed-colour tiles are placed one per turn. On layer 2+ a player may optionally
  place **two doubles at once** in a single turn.
- Upper layers may be started at any moment once a valid joint exists.
- Holes are allowed on layers 2+.
- If two candidate placements claim the same half-place, only one can be played.

## Penalties ("штрафи")

- If a player places a tile on the **2nd layer**, the **next player** draws 1 penalty
  tile from the reserve (two doubles at once -> 2 tiles).
- **3rd layer**: next player draws 2 penalty tiles (two doubles -> 4).
- Two doubles at once, one on 2nd and one on 3rd layer -> next player draws 3.
- Generalisation (layer L, L>=2): penalty per tile = L-1.
- A player who received penalties does not draw normally until they hold fewer than
  5 tiles again.
- If the reserve is empty, the player who made the move **gives the penalty from
  their own hand** (chooses which tiles to give).
- If a player has made a move, given penalties, and has no tiles left (and the
  reserve is empty), they leave the game = win the round.

## Scoring and end

- Tiles left in hands count as points: 1 tile = 1 point.
- The first player to empty their hand leaves and scores the sum of tiles remaining
  in all opponents' hands at that moment. The second to leave scores tiles of those
  still playing, etc. The last remaining player scores 0.
- If nobody can move: the player with the fewest tiles gets the most points
  (points are exchanged in that order), then the round ends.
- Match length (option): 7 rounds (highest total wins) or first to 17 points.

## Strategy notes (useful for AI)

- Place as many different colours as possible early in free corners -> more options.
- Keep doubles for upper layers (they penalise the next player).
- Upper-layer combos are best played near the end, when the reserve is empty and
  opponents' hands can be deduced.

## Variants (offer at game start)

1. **Classic** — everyone for themselves (rules above).
2. **Tandem** — 4 players in 2 teams; points add up for both partners. Round ends only
   when both partners are out of tiles. If one partner leaves, the other plays on both
   turns (theirs and the partner's). *(vs AI: human + AI partner vs 2 AI.)*
3. **Solitaire** — 1 player, no penalties. Score: layer-1 tiles 0, each layer-2 tile
   +1, each layer-3 tile +2, etc.; each unplaced tile -1; all tiles placed +5.
4. **With whites** — white is "weak": any colour may be placed onto white (as well as
   white). Hands are 4 tiles. On a white-white joint only doubles may be placed
   (white-white, green-green, ...). Forbidden: tile on tile; mixed tile onto a
   white-white joint.
5. **With blacks** — black is "strong": black may be placed onto itself and onto any
   other colour. Hands are 4 tiles. The black double is placed only on a joint of two
   equal colours (and on black-black). Forbidden: tile on tile; black-black covering a
   joint of different colours; black-white tile onto a white-white joint.
6. **With whites and blacks** — both: white is covered by every colour except black;
   black goes onto every colour except white. Players take **no starting tiles**: on
   each turn the player first draws one tile from the reserve (even when receiving
   penalties: one more on top of the penalty tiles). Black and white properties cannot
   be used at the same time (e.g. blue-black can't go onto a blue-white joint at all).
   Example: a blue-white joint is covered only by blue-white, black-white, or blue+any
   other colour (except black).

Variants 4–6 can be played solo or head-to-head. Optional house combos: classic but
draw only 1 tile per turn instead of starting with 5; or play "whites and blacks"
with open hands.

> Note for BA: the manual's fig. 10–15 colour-substitution rules (white/black) apply
> where a tile half covers a lower cell — confirm the exact matching semantics on
> layer 1 (adjacency) vs layers 2+ (covering) and record decisions in the spec.
