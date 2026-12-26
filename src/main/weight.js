'use strict';
/* What each process of the browser takes, as the Task Manager counts it: only what is its own. The engine can't say that on
   Windows. It counts what is shared with other apps, or what was merely reserved, and that comes to far more. So Windows is
   asked, by a small helper that runs while somebody is looking at the Memory page and ends a few seconds later. */
const path = require('path');
const { spawn } = require('child_process');

const LOOKED = 6000; // the page asks every 2 seconds; this long without a question and nobody is looking any more
const PATIENCE = 5000; // for the first answer. After that the engine's own numbers have to do

/** One line every 2 seconds, "pid=bytes pid=bytes". It ends by itself once the browser is gone. */
const script = (name, parent) => [
  "$ErrorActionPreference = 'Stop'",
  `$q = 'SELECT IDProcess, WorkingSetPrivate FROM Win32_PerfRawData_PerfProc_Process WHERE Name LIKE ''${name.replace(/['\\%_[\]]/g, '_')}%'''`,
  `while (Get-Process -Id ${parent} -ErrorAction SilentlyContinue) { [Console]::Out.WriteLine(((Get-CimInstance -Query $q | ForEach-Object { [string]$_.IDProcess + '=' + [string]$_.WorkingSetPrivate }) -join ' ')); Start-Sleep -Milliseconds 2000 }`,
].join('; ');

class Weight {
  constructor({ file, on = process.platform === 'win32' } = {}) {
    this.on = on;
    this.file = file || path.join(process.env.SystemRoot || 'C:\\Windows', 'System32\\WindowsPowerShell\\v1.0\\powershell.exe');
    this.last = null; // process id -> MB
  }

  /** What Windows said last, null when it can't say, or undefined while the first answer is on its way. */
  read() {
    if (!this.on) return null;
    clearTimeout(this.rest);
    this.rest = setTimeout(() => this.stop(), LOOKED);
    if (!this.child) this.start();
    return this.last || (Date.now() - this.since < PATIENCE ? undefined : null);
  }

  start() {
    this.since = Date.now();
    let text = '';
    const child = this.child = spawn(this.file, ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', script(path.basename(process.execPath, '.exe'), process.pid)], { windowsHide: true, cwd: path.dirname(this.file) /* not the folder an update replaces */, stdio: ['ignore', 'pipe', 'ignore'] });
    child.stdout.on('data', (d) => {
      const lines = (text += d).split(/\r?\n/);
      text = lines.pop();
      const said = [...(lines.pop() || '').matchAll(/(\d+)=(\d+)/g)].map(([, pid, bytes]) => [+pid, bytes / 1048576]);
      if (said.length && this.child === child) this.last = new Map(said);
    });
    const over = () => { if (this.child === child) { this.on = false; this.last = null; } }; // it can't be asked on this PC
    child.on('error', over);
    child.on('exit', over);
  }

  stop() {
    const { child } = this;
    clearTimeout(this.rest);
    this.child = this.last = null;
    child?.kill();
  }
}

module.exports = { Weight, script };
