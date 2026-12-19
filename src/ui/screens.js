import { S } from './strings.js';
import { resultTable } from './render.js';

const NAMES = ['setup', 'game', 'result', 'rules'];

export function showScreen(name) {
  for (const n of NAMES) document.getElementById(`screen-${n}`).hidden = n !== name;
  window.scrollTo(0, 0);
}

export function fillRules() {
  document.getElementById('rules-title').textContent = S.rules;
  const body = document.getElementById('rules-body');
  body.replaceChildren();
  for (const [head, text] of S.rulesBody) {
    const h = document.createElement('h3');
    h.textContent = head;
    const p = document.createElement('p');
    p.textContent = text;
    body.append(h, p);
  }
  document.getElementById('rules-back').textContent = S.back;
}

// rows: [{ name, round, total, highlight }]
export function showResult({ title, note, rows, extra, buttonLabel, onNext }) {
  document.getElementById('result-title').textContent = title;
  document.getElementById('result-note').textContent = note;
  document.getElementById('result-extra').textContent = extra ?? '';
  resultTable(document.getElementById('result-table'), rows);
  const btn = document.getElementById('result-next');
  btn.textContent = buttonLabel;
  btn.onclick = onNext;
  showScreen('result');
  btn.focus();
}
