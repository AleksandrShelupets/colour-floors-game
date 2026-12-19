import { S } from './strings.js';
import { tileSvg } from './palette.js';

export function playerName(p) {
  if (p.kind === 'human') return S.you;
  if (p.teamId === 'A') return S.partner;
  return S.aiName(Number(p.id.slice(2)));
}

const clear = (el) => el.replaceChildren();

export function renderPlayers(el, view) {
  clear(el);
  for (const p of view.players) {
    const li = document.createElement('li');
    li.className = 'player';
    if (p.id === view.currentPlayerId && view.phase !== 'roundOver') li.classList.add('active');
    if (p.isOut) li.classList.add('out');
    const name = document.createElement('span');
    name.className = 'player-name';
    name.textContent = playerName(p) + (p.teamId ? ` · ${S.team(p.teamId)}` : '');
    const info = document.createElement('span');
    info.className = 'player-info';
    info.textContent = p.isOut ? S.out : `${p.handCount} ${S.tilesWord(p.handCount)}`;
    li.append(name, info);
    el.append(li);
  }
  const reserve = document.createElement('li');
  reserve.className = 'player reserve';
  const label = document.createElement('span');
  label.className = 'player-name';
  label.textContent = S.reserve;
  const count = document.createElement('span');
  count.className = 'player-info';
  count.textContent = String(view.reserveCount);
  reserve.append(label, count);
  el.append(reserve);
}

export function tileLabel(tile) {
  return `${S.colours[tile.a]} — ${S.colours[tile.b]}`;
}

export function renderHand(el, tiles, { selectedId = null, enabled = true, onSelect, multi = false, picked = [] } = {}) {
  clear(el);
  for (const t of tiles) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'hand-tile';
    btn.setAttribute('aria-label', tileLabel(t));
    btn.setAttribute('aria-pressed', String(multi ? picked.includes(t.id) : t.id === selectedId));
    btn.disabled = !enabled;
    btn.append(tileSvg(t));
    btn.addEventListener('click', () => onSelect(t.id));
    el.append(btn);
  }
}

export function placementLabel(p) {
  const [[r0, c0], [r1, c1]] = p.cells;
  const vertical = c0 === c1;
  return vertical ? S.spot(p.layer, [r0, r1], c0, c0, true) : S.spot(p.layer, [r0], c0, c1, false);
}

export function renderPlaces(el, placements, previewKeys, onPick) {
  clear(el);
  for (const p of placements) {
    const li = document.createElement('li');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'place-btn';
    btn.textContent = `${placementLabel(p)} (${S.colours[p.colours[0]]} / ${S.colours[p.colours[1]]})`;
    btn.setAttribute('aria-pressed', String(previewKeys.includes(p)));
    btn.addEventListener('click', () => onPick(p));
    li.append(btn);
    el.append(li);
  }
}

export function describeBoard(view) {
  const ids = new Set();
  for (const layer of view.board) for (const row of layer) for (const c of row) if (c) ids.add(c.tileId);
  return S.boardDescription(ids.size, view.board.length);
}

export function appendLog(el, text) {
  const li = document.createElement('li');
  li.textContent = text;
  el.prepend(li);
  while (el.children.length > 30) el.lastChild.remove();
}

export function resultTable(el, rows) {
  clear(el);
  const head = el.createTHead().insertRow();
  for (const label of ['', S.roundPoints, S.total]) {
    const th = document.createElement('th');
    th.textContent = label;
    th.scope = 'col';
    head.append(th);
  }
  const body = el.createTBody();
  for (const row of rows) {
    const tr = body.insertRow();
    const name = document.createElement('th');
    name.scope = 'row';
    name.textContent = row.name;
    tr.append(name);
    for (const v of [row.round, row.total]) tr.insertCell().textContent = String(v);
    if (row.highlight) tr.className = 'win';
  }
}
