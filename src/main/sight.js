'use strict';
/* What is on a picture, and which words belong to it. eye.js turns a picture into 512 numbers. words.json and words.bin hold the same
   numbers for some 800 tags and 6,000 other words (made once by build/sight/make.py), so a picture and a word can be compared.
   Nothing is asked of the internet, and nothing of this stays in memory: the eye goes 15 seconds after the last picture, the words a minute
   after the last question. */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const { utilityProcess } = require('electron');

const DIR = path.join(__dirname, '../sight'), SIDE = 224;
const MEAN = [0.48145466, 0.4578275, 0.40821073], SPREAD = [0.26862954, 0.26130258, 0.27577711];
const REST = 15000, FORGET = 60000, PATIENCE = 20000;

class Sight {
  constructor() { this.asked = new Map(); this.n = 0; }

  /* ---------- looking ---------- */
  /** 512 numbers of one byte for a picture, as text to keep on its card. A long picture is looked at from both ends. */
  async see(img) {
    const { width: w, height: h } = img.getSize(), k = SIDE / Math.min(w, h), W = Math.max(SIDE, Math.round(w * k)), H = Math.max(SIDE, Math.round(h * k));
    const px = img.resize({ width: W, height: H, quality: 'best' }).toBitmap(), over = Math.max(W, H) - SIDE, at = over > SIDE / 4 ? [0, over] : [over >> 1], sum = new Float32Array(512);
    for (const o of at) { const y = await this.ask(pixels(px, W, W > H ? o : 0, W > H ? 0 : o)); for (let i = 0; i < 512; i++) sum[i] += y[i]; }
    const most = sum.reduce((a, v) => Math.max(a, Math.abs(v)), 1e-9);
    return Buffer.from(Int8Array.from(sum, (v) => Math.round(v / most * 127)).buffer).toString('base64');
  }

  ask(px) {
    clearTimeout(this.rest);
    if (!this.eye) {
      const eye = this.eye = utilityProcess.fork(path.join(__dirname, 'eye.js'), [], { serviceName: 'Hummingbird Eye', stdio: 'ignore' });
      eye.on('message', ({ id, y, wrong }) => { const w = this.asked.get(id); this.asked.delete(id); if (!this.asked.size) this.rest = setTimeout(() => this.shut(), REST); if (y) w?.[0](y); else w?.[1](new Error(wrong)); });
      eye.on('exit', () => { if (this.eye === eye) this.shut(); });
    }
    return new Promise((yes, no) => { const id = ++this.n, late = setTimeout(() => { if (this.asked.has(id)) this.shut(); }, PATIENCE); this.asked.set(id, [(y) => { clearTimeout(late); yes(y); }, (e) => { clearTimeout(late); no(e); }]); this.eye.postMessage({ id, px }); });
  }
  shut() { clearTimeout(this.rest); const { eye } = this, l = [...this.asked.values()]; this.eye = null; this.asked.clear(); eye?.kill(); for (const [, no] of l) no(new Error('gone')); }

  /* ---------- words ---------- */
  get words() {
    clearTimeout(this.forget); this.forget = setTimeout(() => { this.book = null; }, FORGET);
    if (!this.book) {
      const { groups, tags, words, isa } = JSON.parse(fs.readFileSync(path.join(DIR, 'words.json'), 'utf8')), b = fs.readFileSync(path.join(DIR, 'words.bin')), n = b.readUInt32LE(0), d = b.readUInt32LE(4), f = (at) => new Float32Array(b.buffer.slice(b.byteOffset + at, b.byteOffset + at + 4 * n));
      this.book = { groups, tags, isa, scale: b.readFloatLE(8), mean: f(12), spread: f(12 + 4 * n), all: new Int8Array(b.buffer, b.byteOffset + 12 + 8 * n, n * d), row: new Map([...tags.map((t) => t[0]), ...words].map((w, i) => [w, i])) };
    }
    return this.book;
  }
  /** How much picture `v` is like word number `i`, against how much any picture is: 0 is ordinary, 3 is a lot. */
  like(v, i) {
    const { all, scale, mean, spread } = this.words, at = i * 512;
    let s = 0;
    for (let k = 0; k < 512; k++) s += v.n[k] * all[at + k];
    const near = s / (v.long * scale);
    return { near, z: (near - mean[i]) / spread[i] };
  }

  /** The tags a picture gets by itself, the surest first. What it is as a whole comes from all tags of a group together: where the model
      hesitates between a goose and a duck, it is sure of an animal. */
  tags(sight, most = 8) {
    const v = open(sight), { tags, groups } = this.words, n = {}, out = [], part = groups.map(() => 0);
    const l = tags.map(([t, g], i) => { const { near, z } = this.like(v, i); return { t, g, near, z, sure: z + (near - 0.25) * 30 }; }).sort((a, b) => b.sure - a.sure), top = l[0].sure;
    for (const x of l) part[x.g] += Math.exp((x.sure - top) * 1.4);
    const all = part.reduce((a, x) => a + x, 0);
    for (const x of l) {
      if (out.length >= most || x.sure < Math.min(4.3, Math.max(3.2, top * 0.6))) break;
      const [name, few] = groups[x.g], first = l.find((o) => o.g === x.g);
      if (x.z < 2.4 || x.near < 0.2 || (n[name] || 0) >= few || x.sure < first.sure - 1.6 || (part[x.g] / all < 0.04 && x.sure < top * 0.8)) continue; // far behind the best of its own group
      n[name] = (n[name] || 0) + 1; out.push(x);
    }
    if (!out.length && l[0].z > 2 && l[0].near > 0.18) out.push(l[0]); // better one guess than nothing, as it can be taken off
    const mood = l.find((x) => MOOD.has(x.t)); // and how it looks: dark, minimal, colorful
    if (mood.z > 1.7 && mood.near > 0.2 && !out.includes(mood) && out.length < most) out.push(mood);
    const whole = groups.map(([name], g) => [WHOLE[name], part[g] / all]).filter(([t, p]) => t && p > 0.4 && top > 2.6 && !out.some((x) => x.t === t)).map(([t]) => t), names = out.map((x) => x.t);
    return [...names.slice(0, 1), ...whole, ...names.slice(1)].slice(0, most);
  }

  /** The tags that are named in a text. */
  named(text, sight) {
    const { tags } = this.words, v = sight && open(sight), s = ` ${plainly(text)} `;
    return tags.map(([t], i) => [t, i]).filter(([t, i]) => (s.includes(` ${t} `) || s.includes(` ${t}s `)) && !VAGUE.has(t) && (!v || this.like(v, i).z > 0.8)).map((x) => x[0]);
  }

  /** What a typed word means: the tags that are such a thing, and which of these pictures ({ id, v }) it belongs to, the best first. */
  find(word, pictures) {
    const { row, isa, tags } = this.words, w = [word, ...ones(word)].find((x) => row.has(x) || isa[x]) ?? word, i = row.get(w);
    const l = i === undefined ? [] : pictures.map((p) => ({ id: p.id, ...this.like(open(p.v), i) })).sort((a, b) => b.z - a.z), least = Math.max(2.5, (l[0]?.z || 0) * 0.6);
    return { ids: l.filter((x) => x.z >= least && x.near >= 0.2).map((x) => x.id), tags: [...new Set([...(w !== word ? [w] : []), ...(isa[w] || []).map((k) => tags[k][0])])] };
  }

  /** The pictures most like this one. */
  near(sight, pictures) {
    const a = open(sight);
    return pictures.map((p) => { const b = open(p.v); let s = 0; for (let k = 0; k < 512; k++) s += a.n[k] * b.n[k]; return [p.id, s / a.long / b.long]; }).filter((x) => x[1] > 0.6).sort((x, y) => y[1] - x[1]).slice(0, 6).map((x) => x[0]);
  }

  /** The word somebody probably meant, from the ones there are. */
  meant(word, own) {
    const { row, isa } = this.words;
    if (word.length < 4 || row.has(word) || isa[word] || ones(word).some((x) => row.has(x) || isa[x])) return '';
    const far = word.length > 7 ? 2 : 1;
    let best = '', least = far + 1;
    for (const l of [own, row.keys()]) for (const w of l) if (Math.abs(w.length - word.length) < least) { const d = apart(word, w, least); if (d < least) { least = d; best = w; } }
    return best;
  }

  /* ---------- the words written in a picture, read by Windows itself ---------- */
  async read(imgs) {
    if (process.platform !== 'win32' || !imgs.length) return imgs.map(() => '');
    const dir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'hummingbird-'));
    try {
      const files = imgs.map((img, i) => { const f = path.join(dir, `${i}.jpg`), { width, height } = img.getSize(), k = Math.min(1, 2000 / Math.max(width, height)); fs.writeFileSync(f, (k < 1 ? img.resize({ width: Math.round(width * k), height: Math.round(height * k), quality: 'best' }) : img).toJPEG(92)); return f; });
      const said = await run(files), out = imgs.map(() => '');
      for (const line of said.split(/\r?\n/)) { const m = /^(\d+)=([\w+/=]*)$/.exec(line); if (m && +m[1] in out) out[m[1]] = Buffer.from(m[2], 'base64').toString('utf8').replace(/\s+/g, ' ').trim().slice(0, 5000); }
      return out;
    } catch { return imgs.map(() => ''); } finally { fs.rm(dir, { recursive: true, force: true }, () => {}); }
  }

  end() { this.shut(); clearTimeout(this.forget); this.book = null; }
}

/** One square of a picture as the model wants it. What is see-through lies on white. */
function pixels(b, W, x, y) {
  const out = new Float32Array(3 * SIDE * SIDE);
  for (let j = 0, n = 0; j < SIDE; j++) for (let i = 0; i < SIDE; i++, n++) {
    const o = ((y + j) * W + x + i) * 4, bare = 255 - b[o + 3];
    for (let c = 0; c < 3; c++) out[c * SIDE * SIDE + n] = (Math.min(255, b[o + 2 - c] + bare) / 255 - MEAN[c]) / SPREAD[c];
  }
  return out;
}
const opened = new Map();
/** The numbers of a card again, with their length. */
function open(s) {
  let v = opened.get(s);
  if (!v) { const b = Buffer.from(s, 'base64'), n = new Int8Array(b.buffer, b.byteOffset, 512); v = { n, long: Math.sqrt(n.reduce((a, x) => a + x * x, 0)) || 1 }; if (opened.size > 3000) opened.clear(); opened.set(s, v); }
  return v;
}
const plainly = (s) => String(s || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
/** What a word may be when there is only one of it. */
const ones = (w) => [/ies$/.test(w) && w.replace(/ies$/, 'y'), /ves$/.test(w) && w.replace(/ves$/, 'f'), /es$/.test(w) && w.slice(0, -2), /s$/.test(w) && w.slice(0, -1), `${w}s`].filter((x) => x && x.length > 2);
const MOOD = new Set(['black and white', 'colorful', 'dark', 'bright', 'minimal', 'neon', 'pastel', 'vintage', 'cozy', 'industrial', 'futuristic', 'rustic', 'elegant', 'cute']);
/** What a group of tags is called. */
const WHOLE = { animal: 'animal', people: 'people', nature: 'nature', building: 'architecture', room: 'interior', food: 'food', wear: 'fashion', vehicle: 'vehicle', music: 'music' };
/** Tags that say little when they are only a word in a text. */
const VAGUE = new Set('photo text model face hands eyes view modern bright dark golden cute sad funny hill wall floor window door plate bowl cup jar bar shop market park square sign letter paper key lock ring glass metal plastic machine tools cards ball working reading writing running walking sitting flying jumping driving eating drinking singing shopping traveling studying fighting stage studio office school garden field rock stone water ice fire smoke space earth moon sun sky stars summer spring winter autumn rain snow night fire king queen giant angel worker artist crowd family couple man woman boy girl child bat seal mouse crow duck goose turtle shell coral cable monitor speaker lens tablet battery compass globe tank engine wheel drums table bench chair bed shelf mirror clock tie suit cap coat belt watch bag hat dome arch column gate fence roof building house home interior icon logo sticker stamp pattern texture game map chart diagram website screenshot magazine movie'.split(' '));

function apart(a, b, most) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    let least = i;
    for (let j = 1; j <= b.length; j++) { next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] !== b[j - 1])); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) next[j] = Math.min(next[j], (apart.two?.[j - 2] ?? 99) + 1); least = Math.min(least, next[j]); }
    if (least >= most) return most;
    apart.two = row; row = next;
  }
  apart.two = null;
  return row[b.length];
}

/* Windows can read text in pictures, in every language it was set up for. Each answer is one line: its number and the text. */
const READ = [
  "$ErrorActionPreference = 'Stop'", 'Add-Type -AssemblyName System.Runtime.WindowsRuntime',
  '$null = [Windows.Storage.StorageFile, Windows.Storage, ContentType = WindowsRuntime]', '$null = [Windows.Storage.Streams.IRandomAccessStream, Windows.Storage.Streams, ContentType = WindowsRuntime]',
  '$null = [Windows.Graphics.Imaging.BitmapDecoder, Windows.Graphics, ContentType = WindowsRuntime]', '$null = [Windows.Graphics.Imaging.SoftwareBitmap, Windows.Graphics, ContentType = WindowsRuntime]',
  '$null = [Windows.Media.Ocr.OcrEngine, Windows.Foundation, ContentType = WindowsRuntime]', '$null = [Windows.Media.Ocr.OcrResult, Windows.Foundation, ContentType = WindowsRuntime]',
  "$task = @([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' })[0]",
  'function Get-It($what, $type) { $t = $task.MakeGenericMethod($type).Invoke($null, @($what)); if (-not $t.Wait(20000)) { throw "late" }; $t.Result }',
  '$engines = @([Windows.Media.Ocr.OcrEngine]::AvailableRecognizerLanguages | Select-Object -First 3 | ForEach-Object { [Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage($_) } | Where-Object { $_ })',
  '$n = 0',
  "foreach ($f in ($env:HUMMINGBIRD_READ -split '\\|')) { try { $file = Get-It ([Windows.Storage.StorageFile]::GetFileFromPathAsync($f)) ([Windows.Storage.StorageFile]); $s = Get-It ($file.OpenAsync([Windows.Storage.FileAccessMode]::Read)) ([Windows.Storage.Streams.IRandomAccessStream]); $d = Get-It ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($s)) ([Windows.Graphics.Imaging.BitmapDecoder]); $b = Get-It ($d.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap]); $t = ($engines | ForEach-Object { (Get-It ($_.RecognizeAsync($b)) ([Windows.Media.Ocr.OcrResult])).Text }) -join ' '; [Console]::Out.WriteLine([string]$n + '=' + [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($t))); $s.Dispose() } catch {}; $n++ }",
].join('; ');
function run(files) {
  const file = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32\\WindowsPowerShell\\v1.0\\powershell.exe');
  return new Promise((done) => {
    let text = '';
    const child = spawn(file, ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', READ], { windowsHide: true, cwd: path.dirname(file), env: { ...process.env, HUMMINGBIRD_READ: files.join('|') }, stdio: ['ignore', 'pipe', 'ignore'] }), late = setTimeout(() => child.kill(), 15000 + files.length * 4000);
    child.stdout.on('data', (d) => { text += d; });
    child.on('error', () => { clearTimeout(late); done(''); }); child.on('close', () => { clearTimeout(late); done(text); });
  });
}

module.exports = { Sight };
