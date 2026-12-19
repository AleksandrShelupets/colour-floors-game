# Brief

Browser game "Кольорові поверхи" (vanilla HTML + JS, no backend, no framework; static files)
implementing the tile-stacking domino rules in docs/rules.md (source: simino_manual.pdf).
Use our own name and original visual design — do NOT use the original title "Сіміно",
publisher name, logo or ornamental art.

Human vs computer only (AI opponents, 3 difficulty levels: easy/medium/hard).
At game start offer the variants as options: Classic (1 human vs 1–3 AI), Tandem
(human+AI partner vs 2 AI), Solitaire, With whites, With blacks, With whites and blacks;
plus match length (7 rounds / to 17 points).

Full rules engine: 6x6 board, layers, corner opening, colour adjacency, no-hole rule on
layer 1, joints on upper layers, double-doubles, penalties, scoring.

Mobile-first responsive UI (touch: tap tile, tap/rotate, tap target; portrait phone
layout), works on desktop too. UI language Ukrainian.

## Decisions from the user (asked before the run)

- Game name → «Кольорові поверхи» (own name and original visual style; rules from the PDF).
- AI difficulty → 3 levels: Easy (random legal move), Medium (greedy), Hard (position + penalty evaluation).
- Mode → only against the computer (no local/online multiplayer).
- Variants → must be offered as options at game start.
- Development → via the SDLC plugin pipeline.
