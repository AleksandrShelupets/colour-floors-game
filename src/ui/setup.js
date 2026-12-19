import { VARIANTS, usesAiCount } from '../core/variants.js';
import { S } from './strings.js';
import { loadSettings, saveSettings } from './storage.js';

function group(title, name, options, current, onChange) {
  const fs = document.createElement('fieldset');
  fs.className = 'choice-group';
  const legend = document.createElement('legend');
  legend.textContent = title;
  fs.append(legend);
  for (const [value, label, hint] of options) {
    const lab = document.createElement('label');
    lab.className = 'choice';
    const input = document.createElement('input');
    input.type = 'radio';
    input.name = name;
    input.value = String(value);
    input.checked = String(value) === String(current);
    input.addEventListener('change', () => onChange(value));
    const text = document.createElement('span');
    text.className = 'choice-text';
    const strong = document.createElement('span');
    strong.className = 'choice-label';
    strong.textContent = label;
    text.append(strong);
    if (hint) {
      const small = document.createElement('span');
      small.className = 'choice-hint';
      small.textContent = hint;
      text.append(small);
    }
    lab.append(input, text);
    fs.append(lab);
  }
  return fs;
}

export function createSetup(form, { onStart }) {
  let settings = loadSettings();
  if (!VARIANTS.includes(settings.variant)) settings = { ...settings, variant: 'classic' };

  function build() {
    form.replaceChildren();
    const set = (key) => (value) => {
      settings = { ...settings, [key]: key === 'aiCount' ? Number(value) : value };
      saveSettings(settings);
      if (key === 'variant') build();
    };
    form.append(
      group(S.variantTitle, 'variant', VARIANTS.map((v) => [v, S.variants[v][0], S.variants[v][1]]), settings.variant, set('variant')),
    );
    if (usesAiCount(settings.variant)) {
      form.append(group(S.aiTitle, 'aiCount', [1, 2, 3].map((n) => [n, S.ai[n]]), settings.aiCount, set('aiCount')));
    }
    form.append(group(S.difficultyTitle, 'difficulty', Object.entries(S.difficulties), settings.difficulty, set('difficulty')));
    if (settings.variant !== 'solitaire') {
      form.append(group(S.lengthTitle, 'matchLength', Object.entries(S.lengths), settings.matchLength, set('matchLength')));
    }
    const go = document.createElement('button');
    go.type = 'submit';
    go.className = 'btn primary big';
    go.textContent = S.start;
    form.append(go);
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    onStart({ ...settings, seed: (Math.random() * 2 ** 32) >>> 0 });
  });
  build();
}
