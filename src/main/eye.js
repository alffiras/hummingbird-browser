'use strict';
/* Looks at pictures and reads texts, in a process of its own that is only there while there is something to do (sight.js starts and ends it).
   A picture of 224 by 224 or a text goes in, 768 numbers come out that say what it is about, the same ones for a picture of a dog, the word
   dog and the Arabic word for it. Nothing leaves the PC. The model is in two halves, one for pictures and one for texts; only one of them is
   in memory at a time. */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { pathToFileURL } = require('url');
const { Pieces, LONG } = require('./cutter');

const dir = path.join(__dirname, '../sight');
globalThis.location ??= { origin: 'null', href: 'file:///' }; // the runtime asks where it is before it starts its helpers
const ort = require('../sight/ort.wasm.min.js');
Object.assign(ort.env.wasm, { numThreads: Math.max(1, Math.min(3, os.cpus().length >> 1)), wasmPaths: { mjs: pathToFileURL(path.join(dir, 'ort-wasm-simd-threaded.mjs')).href }, wasmBinary: fs.readFileSync(path.join(dir, 'ort-wasm-simd-threaded.wasm')) });

let now = '', half = null, pieces = null;
async function open(name) {
  if (now === name) return half;
  await half?.release(); half = null; now = '';
  half = await ort.InferenceSession.create(fs.readFileSync(path.join(dir, `${name}.onnx`)), { executionProviders: ['wasm'] }); now = name;
  globalThis.gc?.(); // the runtime has a copy of its own of the file, 50 to 60 MB; ours would lie about until the end
  return half;
}
async function look(px) { const { y } = await (await open('look')).run({ x: new ort.Tensor('float32', px, [1, 3, 224, 224]) }); return Float32Array.from(y.data); }
async function read(text) {
  pieces ??= new Pieces(path.join(dir, 'pieces.txt'), path.join(dir, 'pieces.bin'));
  const x = new Float32Array(LONG * pieces.d); pieces.put(text, x, 0);
  const { y } = await (await open('read')).run({ x: new ort.Tensor('float32', x, [1, LONG, pieces.d]) });
  return Float32Array.from(y.data);
}

let line = Promise.resolve();
const work = (id, f) => { line = line.then(f).then((y) => process.parentPort.postMessage({ id, y }), (e) => process.parentPort.postMessage({ id, wrong: e.message })); };
process.parentPort.on('message', ({ data: { id, px, text, wake } }) => work(id, () => (wake ? open('look').then(() => true) : px ? look(px) : read(text))));
