'use strict';
/* What a picture or a text is about, and which tags belong to it. eye.js turns either into 768 numbers, tags.js finds the tags that go with
   them. Nothing is asked of the internet, and nothing of this stays in memory: the eye goes some seconds after the last thing it had to look
   at, the words a minute after the last question. */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const { utilityProcess } = require('electron');
const { Tags, pack, open, alike } = require('./tags');

const DIR = path.join(__dirname, '../sight'), SIDE = 224;
const REST = 8000, FORGET = 60000, PATIENCE = 30000;

class Sight {
  constructor() { this.asked = new Map(); this.n = 0; }

  /* ---------- looking and reading ---------- */
  /** The numbers of a picture, as text to keep on its card. A very long one is looked at from both ends, any other as a whole. */
  async see(img) {
    const { width: w, height: h } = img.getSize(), long = Math.max(w, h) / Math.min(w, h) > 2.2, side = Math.min(w, h), far = Math.max(w, h) - side, sum = new Float32Array(768);
    for (const o of long ? [0, far] : [-1]) { const part = o < 0 ? img : img.crop(w > h ? { x: o, y: 0, width: side, height: side } : { x: 0, y: o, width: side, height: side }), y = await this.ask({ px: pixels(part.resize({ width: SIDE, height: SIDE, quality: 'good' }).toBitmap()) }); for (let i = 0; i < 768; i++) sum[i] += y[i]; }
    return pack(sum);
  }
  /** The numbers of a text. */
  async read(text) { return pack(await this.ask({ text })); }

  /** A picture is on its way: the eye opens already. */
  wake() { this.ask({ wake: true }).catch(() => {}); }

  ask(what) {
    clearTimeout(this.rest);
    if (!this.eye) {
      const eye = this.eye = utilityProcess.fork(path.join(__dirname, 'eye.js'), [], { serviceName: 'Hummingbird Eye', stdio: 'ignore', execArgv: ['--expose-gc'] });
      eye.on('message', ({ id, y, wrong }) => { const w = this.asked.get(id); this.asked.delete(id); if (!this.asked.size) this.rest = setTimeout(() => this.shut(), REST); if (y) w?.[0](y); else w?.[1](new Error(wrong)); });
      eye.on('exit', () => { if (this.eye === eye) this.shut(); });
    }
    return new Promise((yes, no) => { const id = ++this.n, late = setTimeout(() => { if (this.asked.has(id)) this.shut(); }, PATIENCE * (1 + this.asked.size)); this.asked.set(id, [(y) => { clearTimeout(late); yes(y); }, (e) => { clearTimeout(late); no(e); }]); this.eye.postMessage({ id, ...what }); });
  }
  shut() { clearTimeout(this.rest); const { eye } = this, l = [...this.asked.values()]; this.eye = null; this.asked.clear(); eye?.kill(); for (const [, no] of l) no(new Error('gone')); }

  /* ---------- words ---------- */
  get words() { clearTimeout(this.forget); this.forget = setTimeout(() => { this.book = null; }, FORGET); return this.book ||= new Tags(DIR); }

  /** What a typed word means: the tags that are such a thing, and which of these pictures ({ id, v }) it belongs to, the best first. */
  find(word, pictures) {
    const { words } = this, { row, isa, seen } = words, w = [word, ...ones(word)].find((x) => row.has(x) || isa[x]) ?? word, i = row.get(w);
    const l = i === undefined ? [] : pictures.map((p) => ({ id: p.id, ...words.like(open(p.v), i) })).sort((a, b) => b.z - a.z), least = Math.max(3.4, (l[0]?.z || 0) * 0.6);
    return { ids: l.filter((x) => x.z >= least && x.sure >= -6.6).map((x) => x.id), tags: [...new Set([...(w !== word ? [w] : []), ...(isa[w] || []).map((k) => seen[k][0])])] };
  }

  /** The pictures most like this one. */
  near(sight, pictures) { const a = open(sight); return pictures.map((p) => [p.id, alike(a, open(p.v))]).filter((x) => x[1] > 0.62).sort((x, y) => y[1] - x[1]).slice(0, 6).map((x) => x[0]); }

  /** The tags the person would give, from what they did before. `cards` are those they gave a tag themselves (`mark`) or took one off (`no`).
      One that is very much like a card with their own tag gets it too, as does one that is like two of them; and a tag they took off something like it is not given again. */
  taste(c, cards) {
    const like = (o) => Math.max(c.v && o.v ? (alike(open(c.v), open(o.v)) - 0.72) / 0.28 : -1, c.q && o.q ? (alike(open(c.q), open(o.q)) - 0.885) / 0.115 : -1), l = cards.filter((o) => o !== c && o.id !== c.id).map((o) => [o, like(o)]).filter((x) => x[1] > -0.16).sort((a, b) => b[1] - a[1]), give = new Map(), spare = new Map();
    for (const [o, s] of l) { for (const t of o.mark || []) give.set(t, [...(give.get(t) || []), s]); for (const t of o.no || []) spare.set(t, Math.max(spare.get(t) ?? -1, s)); }
    const sure = [...give].map(([t, [a, b = -1]]) => [t, a >= 0 || b > -0.16 ? a : -1]).filter(([t, s]) => s > -1 && s >= (spare.get(t) ?? -1)).sort((a, b) => b[1] - a[1]);
    return { give: sure.slice(0, 3).map((x) => x[0]), spare: new Set([...spare].filter(([t, s]) => s >= 0 && !(give.get(t)?.[0] > s)).map((x) => x[0])) };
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
  /** `imgs` are functions that open a picture: twelve large photos open at once would take 400 MB. */
  async letters(imgs) {
    if (process.platform !== 'win32' || !imgs.length) return imgs.map(() => '');
    const dir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'hummingbird-'));
    try {
      const files = imgs.map((get, i) => { const img = get(), f = path.join(dir, `${i}.jpg`), { width, height } = img.getSize(), k = Math.min(1, 2000 / Math.max(width, height)); fs.writeFileSync(f, (k < 1 ? img.resize({ width: Math.round(width * k), height: Math.round(height * k), quality: 'best' }) : img).toJPEG(92)); return f; });
      const said = await run(files), out = imgs.map(() => '');
      for (const line of said.split(/\r?\n/)) { const m = /^(\d+)=([\w+/=]*)$/.exec(line); if (m && +m[1] in out) out[m[1]] = Buffer.from(m[2], 'base64').toString('utf8').replace(/\s+/g, ' ').trim().slice(0, 5000); }
      return out;
    } catch { return imgs.map(() => ''); } finally { fs.rm(dir, { recursive: true, force: true }, () => {}); }
  }

  end() { this.shut(); clearTimeout(this.forget); this.book = null; }
}

/** A picture as the model wants it. What is see-through lies on white. */
function pixels(b) {
  const all = SIDE * SIDE, out = new Float32Array(3 * all);
  for (let n = 0; n < all; n++) { const o = n * 4, bare = 255 - b[o + 3]; for (let c = 0; c < 3; c++) out[c * all + n] = Math.min(255, b[o + 2 - c] + bare) / 127.5 - 1; }
  return out;
}
/** What a word may be when there is only one of it. */
const ones = (w) => [/ies$/.test(w) && w.replace(/ies$/, 'y'), /ves$/.test(w) && w.replace(/ves$/, 'f'), /es$/.test(w) && w.slice(0, -2), /s$/.test(w) && w.slice(0, -1), `${w}s`].filter((x) => x && x.length > 2);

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

module.exports = { Sight, pixels };
