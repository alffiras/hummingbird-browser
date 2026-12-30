'use strict';
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { clipboard, ClipboardItem, nativeImage } = require('electron');

const HELPER = process.env.HUMMINGBIRD_CLIP || (process.platform === 'win32' ? path.join(process.resourcesPath, 'hummingbird-clip.exe') : '');

/** Puts a clip on the clipboard, and tells when it has been pasted. Windows tells that only to the program that copied, by
    asking it for the picture, so a small program of our own holds the clip there (build/clip/clip.c) for as long as it waits.
    Without it the clip is copied the ordinary way, and nothing is known about pastes. */
class Paste {
  constructor(dir, pasted) {
    this.dir = dir;
    this.pasted = pasted;
    this.now = null; // the clip on the clipboard: { id, run }
    for (const f of fs.readdirSync(dir)) if (/^out-/.test(f)) fs.rmSync(path.join(dir, f), { force: true });
  }

  /** The PNG at `file` as clip `id`. */
  async put(id, file) {
    let img = nativeImage.createFromPath(file);
    if (img.isEmpty() && this.draw) img = nativeImage.createFromDataURL((await this.draw(file)) || 'data:,'); // WebP, GIF, AVIF
    if (img.isEmpty()) return false;
    const png = /\.png$/i.test(file) ? null : img.toPNG();
    if (!HELPER) return plain(file, png);
    const own = path.join(this.dir, `out-${Date.now()}`), files = [`${own}.dib`, `${own}.png`], tidy = () => { for (const f of files) fs.rm(f, { force: true }, () => {}); };
    try { await Promise.all([fs.promises.writeFile(files[0], dib(img)), png ? fs.promises.writeFile(files[1], png) : fs.promises.copyFile(file, files[1])]); } catch { tidy(); return plain(file, png); }
    const was = this.now;
    const ok = await new Promise((done) => {
      let run, text = '';
      try { run = spawn(HELPER, files, { stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true, detached: true }); } catch { return done(false); } // detached, so that it can hand the picture over when the browser quits
      const mine = { id, run }, over = (v) => { clearTimeout(wait); done(v); };
      const wait = setTimeout(() => { run.kill(); over(false); }, 3000);
      run.unref();
      run.stdin.on('error', () => {});
      run.on('error', () => { tidy(); over(false); });
      run.on('exit', () => { tidy(); if (this.now === mine) this.now = null; over(false); });
      run.stdout.on('data', (d) => {
        const lines = (text + d).split('\n');
        text = lines.pop();
        for (const l of lines.map((x) => x.trim())) {
          if (l === 'ready') { this.now = mine; was?.run.stdin.end(); over(true); }
          if (l === 'pasted' && mine.id) this.pasted(mine.id);
        }
      });
    });
    if (ok) return true;
    was?.run.stdin.end();
    return plain(file, png);
  }

  /** The clip is gone from Clips; its picture stays on the clipboard, but nobody needs to know about pastes any more. */
  leave(id) { if (this.now?.id !== id) return; this.now.id = ''; this.now.run.stdin.end(); }
  end() { this.now?.run.stdin.end(); }

  /** Whether the drag that begins now ends where it is taken. The one who drags isn't told, so the small program looks at the
      pointer as the button is let go. Not known counts as no. */
  taken() {
    if (!HELPER) return Promise.resolve(false);
    return new Promise((done) => {
      let text = '';
      try {
        const run = spawn(HELPER, ['drop'], { stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true });
        run.on('error', () => done(false));
        run.stdout.on('data', (d) => { text += d; });
        run.on('close', () => done(text.trim() === 'taken'));
      } catch { done(false); }
    });
  }
}

/** Copied the ordinary way. */
async function plain(file, png) { try { await clipboard.write([new ClipboardItem({ 'image/png': new Blob([png || await fs.promises.readFile(file)], { type: 'image/png' }) })]); return true; } catch { return false; } }

/** A picture the way every Windows program can paste it: 24 bits, from the bottom row up. */
function dib(img) {
  const { width: w, height: h } = img.getSize(), from = img.toBitmap(), row = Math.ceil(w * 3 / 4) * 4, out = Buffer.alloc(40 + row * h);
  out.writeUInt32LE(40, 0); out.writeInt32LE(w, 4); out.writeInt32LE(h, 8); out.writeUInt16LE(1, 12); out.writeUInt16LE(24, 14); out.writeUInt32LE(row * h, 20);
  for (let y = 0, i = 0; y < h; y++) for (let x = 0, o = 40 + (h - 1 - y) * row; x < w; x++, i += 4, o += 3) { out[o] = from[i]; out[o + 1] = from[i + 1]; out[o + 2] = from[i + 2]; }
  return out;
}

module.exports = { Paste, dib };
