'use strict';
/* Looks at pictures, in a process of its own that is only there while there is something to look at (sight.js starts and ends it).
   A picture of 224 by 224 goes in, 512 numbers come out that say what is on it. Nothing leaves the PC. */
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

const dir = path.join(__dirname, '../sight'), ort = require('../sight/ort.wasm.min.js');
const ready = (async () => {
  ort.env.wasm.numThreads = 1;
  ort.env.wasm.wasmPaths = { mjs: pathToFileURL(path.join(dir, 'ort-wasm-simd-threaded.mjs')).href };
  ort.env.wasm.wasmBinary = fs.readFileSync(path.join(dir, 'ort-wasm-simd-threaded.wasm'));
  return ort.InferenceSession.create(fs.readFileSync(path.join(dir, 'model.onnx')), { executionProviders: ['wasm'] });
})();

process.parentPort.on('message', async ({ data: { id, px } }) => {
  try { const { y } = await (await ready).run({ x: new ort.Tensor('float32', px, [1, 3, 224, 224]) }); process.parentPort.postMessage({ id, y: Float32Array.from(y.data) }); } catch (e) { process.parentPort.postMessage({ id, wrong: e.message }); }
});
