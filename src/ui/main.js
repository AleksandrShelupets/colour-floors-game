import { createBoardCanvas } from './boardCanvas.js';
import { createGame } from './game.js';
import { fillRules, showScreen } from './screens.js';
import { createSetup } from './setup.js';
import { S } from './strings.js';
import { clearGame, loadGame } from './storage.js';

function init() {
  const $ = (id) => document.getElementById(id);
  document.title = S.title;
  $('boot').hidden = true;
  $('app').hidden = false;
  $('tagline').textContent = S.tagline;
  $('open-rules').textContent = S.rules;
  fillRules();

  const board = createBoardCanvas($('board'));
  let returnTo = 'setup';

  const game = createGame({
    board,
    onExit: () => {
      clearGame();
      toSetup();
    },
  });

  function toSetup() {
    game.stop();
    const saved = loadGame();
    $('resume-box').hidden = !saved.ok;
    if (saved.ok) {
      $('resume-text').textContent = S.resumeHint;
      $('resume-btn').textContent = S.resume;
      $('resume-btn').onclick = () => {
        showScreen('game');
        board.resize();
        game.resume(saved);
      };
    }
    showScreen('setup');
  }

  createSetup($('setup-form'), {
    onStart: (config) => {
      clearGame();
      showScreen('game');
      board.resize();
      game.start(config);
    },
  });

  $('open-rules').addEventListener('click', () => {
    returnTo = 'setup';
    showScreen('rules');
  });
  $('rules-back').addEventListener('click', () => showScreen(returnTo));
  $('menu-btn').addEventListener('click', toSetup);

  toSetup();
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
