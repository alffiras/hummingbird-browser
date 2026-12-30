'use strict';
/* Makes src/sight/called.txt and called.bin, the names a downloaded picture can be given by what is on it, from tags/called.txt. Only needed when that list
   changes; the results are in the repository. It reads the names with the same model the browser has, and needs nothing but a folder of about a thousand
   different photos (see make.py), which say how much every name is like anything at all. None of them is kept.
   Run:  xvfb-run node_modules/electron/dist/electron --no-sandbox build/sight/called.js <folder>     (about 25 minutes) */
const { app, nativeImage } = require('electron'), fs = require('fs'), os = require('os'), path = require('path'), { pathToFileURL } = require('url');
const { Pieces, LONG } = require('../../src/main/cutter'), { pixels } = require('../../src/main/sight');
const dir = path.join(__dirname, '../../src/sight'), D = 768, MANY = 24;

/** The names of the list: [name, the one without its "how"]. */
function names(text) {
  const out = new Map(), put = (n, bare) => { if (!out.has(n)) out.set(n, bare); };
  const l = text.split('\n').filter((s) => s.trim() && s[0] !== '#').map((s) => s.split('|').map((x) => x.split(',').map((y) => y.trim()).filter(Boolean)));
  for (const [, what] of l) for (const w of what) put(w, w);
  for (const [how, what] of l) for (const w of what) for (const h of how) put(h.endsWith('.') ? `${w} ${h.slice(0, -1)}` : `${h} ${w}`, w);
  return [...out];
}

async function make(photos) {
  globalThis.location ??= { origin: 'null', href: 'file:///' };
  const ort = require('../../src/sight/ort.wasm.min.js');
  Object.assign(ort.env.wasm, { numThreads: os.cpus().length, wasmPaths: { mjs: pathToFileURL(path.join(dir, 'ort-wasm-simd-threaded.mjs')).href }, wasmBinary: fs.readFileSync(path.join(dir, 'ort-wasm-simd-threaded.wasm')) });
  const half = (n) => ort.InferenceSession.create(fs.readFileSync(path.join(dir, `${n}.onnx`)), { executionProviders: ['wasm'] }), l = names(fs.readFileSync(path.join(__dirname, 'tags/called.txt'), 'utf8')), all = new Float32Array(l.length * D);
  const read = await half('read'), pieces = new Pieces(path.join(dir, 'pieces.txt'), path.join(dir, 'pieces.bin'));
  for (let i = 0; i < l.length; i += MANY) {
    const some = l.slice(i, i + MANY), x = new Float32Array(some.length * LONG * D);
    some.forEach(([n], k) => pieces.put(`a photo of ${n}`, x, k * LONG * D));
    all.set((await read.run({ x: new ort.Tensor('float32', x, [some.length, LONG, D]) })).y.data, i * D); console.log(i, 'of', l.length);
  }
  await read.release();
  const look = await half('look'), files = fs.readdirSync(photos).filter((f) => /\.jpe?g$/i.test(f)).sort(), like = l.map(() => []);
  for (const f of files) {
    const y = (await look.run({ x: new ort.Tensor('float32', pixels(nativeImage.createFromPath(path.join(photos, f)).resize({ width: 224, height: 224, quality: 'good' }).toBitmap()), [1, 3, 224, 224]) })).y.data;
    for (let i = 0; i < l.length; i++) { let s = 0; for (let k = 0; k < D; k++) s += y[k] * all[i * D + k]; like[i].push(s); }
  }
  const at = (v, p) => v[Math.floor(p * (v.length - 1))], middle = [], spread = [];
  for (const v of like) { v.sort((a, b) => a - b); middle.push(at(v, 0.5)); spread.push(at(v, 0.5) - at(v, 0.16)); }
  const usual = at([...spread].sort((a, b) => a - b), 0.5), scale = 127 / all.reduce((a, v) => Math.max(a, Math.abs(v)), 0), row = new Map(l.map(([n], i) => [n, i])), head = Buffer.alloc(8);
  head.writeUInt32LE(l.length, 0); head.writeFloatLE(scale, 4);
  fs.writeFileSync(path.join(dir, 'called.bin'), Buffer.concat([head, Buffer.from(Float32Array.from(middle).buffer), Buffer.from(Float32Array.from(spread, (v) => Math.max(v, usual * 0.7)).buffer), Buffer.from(Int8Array.from(all, (v) => Math.round(v * scale)).buffer)]));
  fs.writeFileSync(path.join(dir, 'called.txt'), l.map(([n, bare]) => (n === bare ? n : `${n}|${row.get(bare)}`)).join('\n'));
}
if (process.versions.electron) app.whenReady().then(() => make(process.argv.at(-1))).then(() => app.exit(0), (e) => { console.error(e); app.exit(1); });
module.exports = { names };
