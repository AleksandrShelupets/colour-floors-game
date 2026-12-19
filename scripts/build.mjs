import { build } from 'esbuild';
import { copyFile, mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const STATIC_FILES = ['favicon.svg'];
const FORBIDDEN = [/\.md$/, /\.pdf$/, /\.test\.js$/];
const withSourcemap = process.argv.includes('--sourcemap');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');

async function walk(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await walk(p)));
    else out.push(p);
  }
  return out;
}

function replaceBlock(html, name, replacement) {
  const re = new RegExp(`<!-- build:${name} -->[\\s\\S]*?<!-- /build:${name} -->`);
  if (!re.test(html)) throw new Error(`missing build marker: ${name}`);
  return html.replace(re, replacement);
}

async function main() {
  await rm(dist, { recursive: true, force: true });

  const result = await build({
    absWorkingDir: root,
    entryPoints: { app: 'src/ui/main.js', styles: 'styles/main.css' },
    bundle: true,
    format: 'iife',
    minify: true,
    target: ['chrome98', 'firefox94', 'safari15.4', 'edge98'],
    outdir: 'dist/assets',
    entryNames: '[name]-[hash]',
    metafile: true,
    sourcemap: withSourcemap,
    legalComments: 'none',
    charset: 'utf8',
    logLevel: 'info',
  });

  const outputs = Object.keys(result.metafile.outputs).map((p) => path.basename(p));
  const js = outputs.find((n) => /^app-.*\.js$/.test(n));
  const css = outputs.find((n) => /^styles-.*\.css$/.test(n));
  if (!js || !css) throw new Error('bundle outputs not found');

  let html = await readFile(path.join(root, 'index.html'), 'utf8');
  html = replaceBlock(html, 'js', `<script defer src="assets/${js}"></script>`);
  html = replaceBlock(html, 'css', `<link rel="stylesheet" href="assets/${css}">`);
  await writeFile(path.join(dist, 'index.html'), html);

  for (const file of STATIC_FILES) {
    await mkdir(path.dirname(path.join(dist, file)), { recursive: true });
    await copyFile(path.join(root, file), path.join(dist, file));
  }

  await verify(html);
}

async function verify(html) {
  const problems = [];
  const refs = [...html.matchAll(/\b(?:src|href)="([^"]+)"/g)].map((m) => m[1]).filter((u) => !/^(?:[a-z]+:|\/\/|#)/i.test(u));
  for (const ref of refs) {
    try {
      await stat(path.join(dist, ref));
    } catch {
      problems.push(`dist/index.html references a missing file: ${ref}`);
    }
  }
  const files = await walk(dist);
  for (const file of files) {
    const rel = path.relative(dist, file);
    if (FORBIDDEN.some((re) => re.test(rel)) || (!withSourcemap && rel.endsWith('.map'))) {
      problems.push(`forbidden file in dist: ${rel}`);
    }
  }
  for (const file of files) {
    const { size } = await stat(file);
    console.log(`${String(size).padStart(8)}  ${path.relative(dist, file)}`);
  }
  if (problems.length) {
    for (const p of problems) console.error(p);
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
