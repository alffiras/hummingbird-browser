'use strict';
/* What each process of the browser is for. Windows' Task Manager calls nearly all of them by the program's own name: they all
   run from one file, and the engine starts no other for its pages and helpers. The Memory page lists them by what they do. */
const { hostOf, isWeb } = require('./address');

const SERVICES = { 'network.mojom.NetworkService': 'net', 'audio.mojom.AudioService': 'sound', 'video_capture.mojom.VideoCaptureService': 'camera', 'node.mojom.NodeService': 'eye' };

/** One entry for each process: { pid, kind, pages, host }. `all` is app.getAppMetrics(). `pages` is a list of [page id, its
    webContents], `own` the webContents of the browser's own windows, `workers` the addresses of the background workers. */
function parts(all, pages, own, workers) {
  const shows = new Map(), inside = new Map(), mine = new Set(own.map((wc) => wc.getOSProcessId())), seen = new Set();
  const put = (map, pid, v) => map.set(pid, [...(map.get(pid) || []), v]);
  for (const [id, wc] of pages) {
    const main = wc.getOSProcessId();
    put(shows, main, id);
    for (const f of wc.mainFrame.framesInSubtree) {
      if (isWeb(f.url)) seen.add(hostOf(f.url));
      if (f.osProcessId !== main) put(inside, f.osProcessId, { id, host: hostOf(f.url) });
    }
  }
  const alone = [...new Set(workers.map(hostOf))].filter((h) => !seen.has(h));
  return all.map(({ pid, type, serviceName }) => {
    const is = (kind, more) => ({ pid, kind, pages: [], host: '', ...more });
    if (type === 'Browser') return is('core');
    if (type === 'GPU') return is('graphics');
    if (type !== 'Tab') return is(SERVICES[serviceName] || 'helper');
    if (shows.has(pid)) return is('page', { pages: [...new Set(shows.get(pid))] });
    if (mine.has(pid)) return is('bar');
    if (inside.has(pid)) { const l = inside.get(pid); return is('inside', { pages: [...new Set(l.map((x) => x.id))], host: l.find((x) => x.host)?.host || '' }); }
    return alone.length ? is('worker', { host: alone[0] }) : is('spare');
  });
}

module.exports = { parts };
