/**
 * Checks that a page which bundles this library keeps every element.
 * A bundler drops a file that only registers elements, unless package.json's
 * `sideEffects` lists it. Vite picks the chunk names, so a new one is easy to miss.
 *
 * Run after `npm run build`: node tests/side-effects-test.mjs
 */
import { build, createFilter } from 'vite';
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const tmpDir = resolve(root, '.side-effects-tmp');

function fail(msg) {
  console.error(`FAIL: ${msg}`);
  process.exitCode = 1;
}

const registered = (code) =>
  [...code.matchAll(/customElements\.define\(\s*["'`]([\w-]+)/g)].map((m) => m[1]);

// Every built file that registers an element is listed. Vite reads `sideEffects` with this same filter.
const { sideEffects } = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'));
const isListed = createFilter(sideEffects, null, { resolve: root });
const files = readdirSync(resolve(root, 'dist'), { recursive: true })
  .filter((f) => /\.[cm]?js$/.test(f))
  .map((f) => ({ name: `dist/${f}`, code: readFileSync(resolve(root, 'dist', f), 'utf8') }))
  .filter((f) => f.code.includes('customElements.define'));
if (files.length === 0) fail('no built file registers an element: run `npm run build` first');
for (const f of files) {
  if (!isListed(resolve(root, f.name))) fail(`${f.name} registers an element, but package.json's sideEffects misses it`);
}

// And a bundle of the full entry really has them all. lesson-dist-test.mjs checks the lesson's and help's.
const wanted = new Set(files.flatMap((f) => registered(f.code)));
for (const own of ['chocabloc-lesson', 'chocabloc-help']) wanted.delete(own);
try {
  rmSync(tmpDir, { recursive: true, force: true });
  mkdirSync(tmpDir, { recursive: true });
  writeFileSync(resolve(tmpDir, 'entry.js'), `import '../dist/full.mjs';\n`);
  const result = await build({
    root: tmpDir,
    configFile: false,
    logLevel: 'silent',
    build: {
      write: false,
      lib: { entry: resolve(tmpDir, 'entry.js'), formats: ['es'] },
      minify: false,
    },
  });
  const kept = new Set(
    [result].flat().flatMap((r) => r.output).flatMap((o) => (o.type === 'chunk' ? registered(o.code) : [])),
  );
  for (const tag of wanted) {
    if (!kept.has(tag)) fail(`a bundle of dist/full.mjs does not register <${tag}>`);
  }
} finally {
  rmSync(tmpDir, { recursive: true, force: true });
}

if (process.exitCode !== 1) {
  console.log(`PASS: sideEffects lists all ${files.length} files that register elements, and a bundle of dist/full.mjs keeps all ${wanted.size}.`);
}
