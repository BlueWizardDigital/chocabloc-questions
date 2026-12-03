// Makes src/number-reader/weights.ts and tests/fixtures/pen-digits.json.
//
//   node scripts/number-reader/train.mjs <folder with the downloads>
//
// The folder holds mnist-12.onnx, pendigits-orig.tra.Z and pendigits-orig.tes.Z
// (see README.md for where they come from). Plain Node, no packages. The .Z
// files are Unix compress; `gzip -dc` opens them.
//
// It keeps the first layers of mnist-12 and re-trains only the last one, on the
// pen strokes of the 30 training writers. The 14 test writers are never trained
// on: they are for measuring, and the fixture is drawn from them.
//
// The picture-making and the first layers come from src/number-reader/model.ts, the file
// the reader runs, so training and reading use the same pictures.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import tsc from 'typescript';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const dir = process.argv[2];
if (!dir) {
  console.error('usage: node scripts/number-reader/train.mjs <folder with the downloads>');
  process.exit(1);
}

const PASSES = 5; // picked by the spike (held-out training writers); no pull-back to the original layer
const PEN_WIDTHS = [0.9, 1.3]; // training pen widths
const TEST_PEN = 1.1; // the width the reader uses
const PER_DIGIT = 20; // fixture samples per digit

// ---- 1. The model: pull the weights out of the .onnx file (protobuf, no dependencies)
function fields(buf) {
  const out = [];
  let p = 0;
  const vi = () => {
    let r = 0n;
    let s = 0n;
    let x;
    do {
      x = buf[p++];
      r |= BigInt(x & 127) << s;
      s += 7n;
    } while (x & 128);
    return Number(r);
  };
  while (p < buf.length) {
    const k = vi();
    const f = k >> 3;
    const w = k & 7;
    if (w === 0) out.push([f, vi()]);
    else if (w === 2) {
      const n = vi();
      out.push([f, buf.subarray(p, p + n)]);
      p += n;
    } else if (w === 5) {
      out.push([f, buf.subarray(p, p + 4)]);
      p += 4;
    } else if (w === 1) {
      out.push([f, buf.subarray(p, p + 8)]);
      p += 8;
    } else throw new Error('wire type ' + w);
  }
  return out;
}
const onnx = fs.readFileSync(path.join(dir, 'mnist-12.onnx'));
const graph = fields(onnx).find((x) => x[0] === 7)[1];
const tensors = {};
for (const [f, v] of fields(graph)) {
  if (f !== 5) continue;
  const t = fields(v);
  if (t.find((x) => x[0] === 2)[1] !== 1) continue; // float tensors only
  const name = t.find((x) => x[0] === 8)[1].toString();
  const raw = t.find((x) => x[0] === 9);
  const bytes = raw ? raw[1] : Buffer.concat(t.filter((x) => x[0] === 4).map((x) => x[1]));
  tensors[name] = new Float32Array(new Uint8Array(bytes).buffer.slice(0));
}
// conv1 W/B, conv2 W/B, dense W/B, in the order the reader takes them
const NAMES = ['Parameter5', 'Parameter6', 'Parameter87', 'Parameter88', 'Parameter193', 'Parameter194'];
const SIZES = [200, 8, 3200, 16, 2560, 10];
const orig = NAMES.map((n, i) => {
  if (!tensors[n] || tensors[n].length !== SIZES[i]) throw new Error('unexpected tensor ' + n);
  return tensors[n];
});
const [W1, B1, W2, B2, W3, B3] = orig;

// ---- 2. The model's first layers and the picture of a stroke: src/number-reader/model.ts itself,
// transpiled here with the repo's `typescript` package, so training and reading can't drift apart.
const modelSource = fs.readFileSync(path.join(root, 'src/number-reader/model.ts'), 'utf8');
const modelJs = tsc.transpileModule(modelSource, { compilerOptions: { target: tsc.ScriptTarget.ES2019, module: tsc.ModuleKind.ESNext } }).outputText;
const { raster, features } = await import('data:text/javascript;base64,' + Buffer.from(modelJs).toString('base64'));
const feat = (img, A) => features(img, A);

// ---- 3. The pen digits (UCI pendigits-orig). Their y axis points up; screens point down, so flip.
function load(file) {
  const text = execFileSync('gzip', ['-dc', file], { maxBuffer: 1 << 28 }).toString('latin1');
  const out = [];
  let cur = null;
  let st = null;
  for (const l of text.split('\n')) {
    const m = l.match(/^\.SEGMENT DIGIT.*"(\d)"/);
    if (m) {
      cur = { d: +m[1], s: [] };
      out.push(cur);
      continue;
    }
    if (l.startsWith('.COMMENT') && cur) {
      cur.who = l.trim().split(/\s+/)[2];
      continue;
    }
    if (l.startsWith('.PEN_DOWN')) {
      st = [];
      if (cur) cur.s.push(st);
      continue;
    }
    if (l.startsWith('.PEN_UP')) {
      st = null;
      continue;
    }
    if (st) {
      const p = l.trim().split(/\s+/).map(Number);
      if (p.length === 2 && !p.some(isNaN)) st.push([p[0], -p[1]]);
    }
  }
  return out.map((x) => ({ ...x, s: x.s.filter((s) => s.length) })).filter((x) => x.s.length);
}
const train = load(path.join(dir, 'pendigits-orig.tra.Z'));
const test = load(path.join(dir, 'pendigits-orig.tes.Z'));
const writers = (S) => new Set(S.map((o) => o.who)).size;
console.log('writers: train', writers(train), 'test', writers(test));
// The two files number their writers separately (1-30 and 1-14); they are different people.

const F = (S, rad) => S.map((o) => ({ x: feat(raster(o.s, rad), orig), d: o.d, who: o.who }));
const ft = PEN_WIDTHS.flatMap((r) => F(train, r));
const fe = F(test, TEST_PEN);

// ---- 4. Re-train the last layer only: softmax regression, plain SGD, fixed seed, from the original layer
const logits = (x, W, B) => {
  const z = Array.from(B);
  for (let i = 0; i < 256; i++) {
    const v = x[i];
    if (v) for (let j = 0; j < 10; j++) z[j] += v * W[i * 10 + j];
  }
  return z;
};
const acc = (S, W, B) =>
  (100 * S.filter((o) => { const z = logits(o.x, W, B); return z.indexOf(Math.max(...z)) === o.d; }).length) / S.length;
let ms = 0;
for (const o of ft.slice(0, 500)) ms += o.x.reduce((a, b) => a + b * b, 0) / 500;
function fit(data, passes) {
  const W = Float64Array.from(W3);
  const B = Float64Array.from(B3);
  const lr0 = 0.3 / ms;
  let k = 0;
  let seed = 1;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const idx = data.map((_, i) => i);
  for (let e = 0; e < passes; e++) {
    for (let i = idx.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [idx[i], idx[j]] = [idx[j], idx[i]];
    }
    for (const n of idx) {
      const o = data[n];
      const z = logits(o.x, W, B);
      const mx = Math.max(...z);
      let t = 0;
      const p = z.map((v) => { v = Math.exp(v - mx); t += v; return v; });
      const lr = lr0 / (1 + (3 * k++) / (passes * idx.length));
      for (let j = 0; j < 10; j++) {
        const g = p[j] / t - (j === o.d ? 1 : 0);
        B[j] -= lr * g;
        if (Math.abs(g) > 1e-5) for (let i = 0; i < 256; i++) if (o.x[i]) W[i * 10 + j] -= lr * g * o.x[i];
      }
    }
  }
  return [W, B];
}
const [Wt, Bt] = fit(ft, PASSES);
console.log('ready-made  last layer, test writers: ' + acc(fe, W3, B3).toFixed(1) + '%');
console.log('tuned       last layer, test writers: ' + acc(fe, Wt, Bt).toFixed(1) + '%  (float)');

// ---- 5. Store as whole numbers (int8, one scale per tensor) and measure what the reader will really use
const tuned = [W1, B1, W2, B2, Float32Array.from(Wt), Float32Array.from(Bt)];
const scales = [];
const bytes = new Int8Array(SIZES.reduce((a, b) => a + b, 0));
let off = 0;
const deq = tuned.map((t) => {
  const scale = Math.max(...t.map(Math.abs)) / 127;
  scales.push(Math.fround(scale));
  const q = Int8Array.from(t, (v) => Math.round(v / Math.fround(scale)));
  bytes.set(q, off);
  off += t.length;
  return Float32Array.from(q, (v) => v * Math.fround(scale));
});
const fq = test.map((o) => ({ d: o.d, x: feat(raster(o.s, TEST_PEN), deq) }));
const accQ = acc(fq, deq[4], deq[5]);
console.log('tuned       last layer, test writers: ' + accQ.toFixed(1) + '%  (int8, what ships)');
for (let d = 0; d < 10; d++) {
  const sub = fq.filter((o) => o.d === d);
  process.stdout.write(d + ':' + acc(sub, deq[4], deq[5]).toFixed(1) + '  ');
}
console.log();
if (accQ < 97) {
  console.error('FAIL: under 97% on the test writers; nothing written');
  process.exit(2);
}

const b64 = Buffer.from(bytes.buffer).toString('base64');
const ts = `// Generated by scripts/number-reader/train.mjs. Do not edit.
// The mnist-12 digit reader (ONNX Model Zoo, MIT and Apache-2.0) with its last layer
// re-tuned on UCI pen digits (CC BY 4.0). See THIRD-PARTY.md.
// Six tensors, whole numbers (int8), one scale each: conv1 W, B; conv2 W, B; dense W, B.

// Typed as a plain string so the .d.ts does not carry the whole string a second time.
export const SIZES = ${JSON.stringify(SIZES)};
export const SCALES = ${JSON.stringify(scales)};
export const WEIGHTS = '${b64}' as string;
`;
fs.writeFileSync(path.join(root, 'src/number-reader/weights.ts'), ts);

// ---- 6. The fixture: the same number of samples of each digit from the test writers, in screen
// direction (y grows down), moved to the top left, whole numbers. Evenly spaced, not picked by score.
const fixture = [];
for (let d = 0; d < 10; d++) {
  const all = test.filter((o) => o.d === d).sort((a, b) => Number(a.who) - Number(b.who));
  const step = all.length / PER_DIGIT;
  for (let i = 0; i < PER_DIGIT; i++) {
    const o = all[Math.floor(i * step)];
    const pts = o.s.flat();
    const mx = Math.min(...pts.map((p) => p[0]));
    const my = Math.min(...pts.map((p) => p[1]));
    const s = o.s.map((st) => {
      const r = st.map((p) => [Math.round(p[0] - mx), Math.round(p[1] - my)]);
      return r.filter((p, j) => j === 0 || p[0] !== r[j - 1][0] || p[1] !== r[j - 1][1]);
    });
    fixture.push({ d, who: Number(o.who), s });
  }
}
const fx = JSON.stringify(fixture);
fs.writeFileSync(path.join(root, 'tests/fixtures/pen-digits.json'), fx + '\n');
console.log('wrote weights.ts (' + b64.length + ' chars) and pen-digits.json (' + fx.length + ' bytes, ' + fixture.length + ' samples)');
