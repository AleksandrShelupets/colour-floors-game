import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('../../', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const read = (p) => readFileSync(join(root, p), 'utf8');

function walk(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

test('Shell: index.html is Ukrainian, mobile-ready, titled with the own name, with build markers and no inline style/script', () => {
  const html = read('index.html');
  assert.match(html, /<html[^>]*lang="uk"/);
  assert.match(html, /<meta[^>]+name="viewport"/);
  assert.match(html, /Кольорові поверхи/);
  assert.match(html, /<!-- build:css -->[\s\S]*<!-- \/build:css -->/);
  assert.match(html, /<!-- build:js -->[\s\S]*<!-- \/build:js -->/);
  assert.doesNotMatch(html, /\sstyle="/);
  assert.doesNotMatch(html, /<script(?![^>]*\bsrc=)[^>]*>/);
});

test('Shell: no original brand names anywhere in shipped sources', () => {
  const files = ['index.html', 'README.md', ...walk(join(root, 'src')).map((p) => p.slice(root.length)), ...walk(join(root, 'styles')).map((p) => p.slice(root.length))];
  assert.ok(files.length > 3, 'sources must exist');
  for (const f of files) {
    if (!existsSync(join(root, f))) continue;
    assert.doesNotMatch(read(f), /simino|сіміно|така\s*мака|takamaka/i, f);
  }
});

test('Shell: dist/ is git-ignored (build output is not committed)', () => {
  assert.match(read('.gitignore'), /^dist\/?$/m);
});
