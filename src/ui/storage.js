import { parseSave, serializeGame } from '../core/save.js';

const SETTINGS_KEY = 'colour-floors:settings';
const SAVE_KEY = 'colour-floors:save';

export const DEFAULT_SETTINGS = { variant: 'classic', aiCount: 2, difficulty: 'medium', matchLength: 'rounds7' };

function store() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function loadSettings() {
  try {
    const raw = store()?.getItem(SETTINGS_KEY);
    return raw ? { ...DEFAULT_SETTINGS, ...JSON.parse(raw) } : { ...DEFAULT_SETTINGS };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings) {
  try {
    store()?.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    /* storage unavailable: the game works without it */
  }
}

export function clearGame() {
  try {
    store()?.removeItem(SAVE_KEY);
  } catch {
    /* storage unavailable */
  }
}

export function loadGame() {
  let raw = null;
  try {
    raw = store()?.getItem(SAVE_KEY) ?? null;
  } catch {
    raw = null;
  }
  if (raw === null) return { ok: false, reason: 'empty' };
  const res = parseSave(raw);
  if (!res.ok) clearGame();
  return res;
}

export function saveGame(match, state) {
  try {
    store()?.setItem(SAVE_KEY, serializeGame({ match, state }));
  } catch {
    /* storage unavailable or full */
  }
}
