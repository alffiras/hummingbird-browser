'use strict';
/* Puts the pieces of a film together as one file, in a process of its own that ends with it: this takes up to 200 MB for a moment. Picture and
   sound are copied as they are, so nothing gets worse and an hour takes seconds. `from` are the files (a list of pieces counts as one),
   `out` is the file without its ending, which goes by what is in it. */
const fs = require('fs');
const M = require('../join/mediabunny.cjs');

const AUDIO = { aac: ['m4a', () => new M.Mp4OutputFormat({ fastStart: false })], mp3: ['mp3', () => new M.Mp3OutputFormat()], opus: ['ogg', () => new M.OggOutputFormat()], vorbis: ['ogg', () => new M.OggOutputFormat()], flac: ['flac', () => new M.FlacOutputFormat()] };

async function join({ from, out, sound }) {
  const inputs = from.map((f) => new M.Input({ formats: f.endsWith('.m3u8') ? M.ALL_FORMATS : M.ALL_FORMATS.filter((x) => x !== M.HLS) /* a site's file is never read as a list, which could name other files on this PC */, source: new M.FilePathSource(f) }));
  let v = null, a = null;
  for (const i of inputs) { v ||= sound ? null : await i.getPrimaryVideoTrack(); a ||= await i.getPrimaryAudioTrack(); }
  if (sound ? !a : !v) throw new Error(sound ? 'silent' : 'no picture');
  const [vc, ac] = [v && await v.getCodec(), a && await a.getCodec()];
  if ((v && !vc) || (a && !ac)) throw new Error('unknown kind');
  const [ext, format] = sound ? AUDIO[ac] || AUDIO.aac : vc === 'vp8' || ac === 'vorbis' ? ['webm', () => new M.WebMOutputFormat()] : ['mp4', () => new M.Mp4OutputFormat({ fastStart: false })];
  const file = `${out}.${ext}`, output = new M.Output({ format: format(), target: new M.FilePathTarget(file) });
  const parts = [], start = Math.max(0, Math.min(...await Promise.all([v, a].filter(Boolean).map((t) => t.getFirstTimestamp())))); // one beginning for both, or they would drift apart
  for (const input of inputs) {
    const own = (t) => t && t.input === input;
    if (!own(v) && !own(a)) continue;
    parts.push(await M.Conversion.init({ input, output, composable: true, showWarnings: false, tracks: 'primary', trim: { start }, copy: { mode: 'forced', shiftTolerance: v && a && v.input !== a.input ? 0.05 : Infinity }, video: own(v) ? {} : { discard: true }, audio: own(a) ? {} : { discard: true } }));
  }
  const l = parts.flatMap((c) => c.utilizedTracks), lost = parts.flatMap((c) => c.discardedTracks).filter((d) => d.reason !== 'discarded_by_user');
  if ((v && !l.some((t) => t.type === 'video')) || (a && !l.some((t) => t.type === 'audio'))) throw new Error(lost[0]?.reason || 'nothing left');
  const done = parts.map(() => 0);
  parts.forEach((c, i) => { c.onProgress = (p) => { done[i] = p; tell(Math.min(...done)); }; });
  await output.start();
  await Promise.all(parts.map((c) => c.execute()));
  await output.finalize();
  for (const i of inputs) i.dispose();
  return { file, size: fs.statSync(file).size };
}

let last = 0;
const port = process.parentPort, tell = (part) => { if (Date.now() - last > 200) { last = Date.now(); port?.postMessage({ part }); } };
port?.once('message', ({ data }) => join(data).then((done) => port.postMessage({ done }), (e) => port.postMessage({ wrong: String(e?.message || e) })));
module.exports = { join };
