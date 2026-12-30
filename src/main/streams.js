'use strict';
/* Reads the lists by which sites send a film in pieces (HLS and DASH), and the first bytes of a film's file. Nothing is fetched here.
   A track is { pieces: [{ url, from, to, dur, map, cut }], ext, long }: from and to are the bytes of a piece that is part of a file, map is the piece
   that has to stand before it, cut says that a new count of time begins with it. Whatever is encrypted comes back as locked: it stays with its site. */

const on = (url, base) => { try { return new URL(url, base).href; } catch { return ''; } };
const extOf = (url) => (/\.(\w{2,4})$/.exec(new URL(url).pathname)?.[1] || '').toLowerCase();

/* ---------- HLS ---------- */
const attrs = (s) => Object.fromEntries([...s.matchAll(/([A-Z0-9-]+)=("[^"]*"|[^,]*)/g)].map(([, k, v]) => [k, v.replace(/^"|"$/g, '')]));

/** A list of the qualities ({ ways, sounds }) or of the pieces of one ({ track, live }). null when it is neither. */
function hls(text, base) {
  if (!/^\uFEFF?#EXTM3U/.test(text)) return null;
  const lines = text.split(/\r?\n/).map((l) => l.trim()), ways = [], sounds = [], pieces = [];
  let next = null, dur = 0, range = '', end = 0, map = null, cut = false, locked = false, over = false;
  const bytes = (r, last) => { const [n, o] = r.split('@').map(Number), from = Number.isFinite(o) ? o : last; return { from, to: from + n - 1 }; };
  for (const l of lines) {
    const [, tag, rest = ''] = /^#(EXT[A-Z0-9-]*):?(.*)$/.exec(l) || [];
    if (tag === 'EXT-X-STREAM-INF') { const a = attrs(rest), [w, h] = (a.RESOLUTION || '').split('x').map(Number); next = { w: w || 0, h: h || 0, rate: +(a['AVERAGE-BANDWIDTH'] || a.BANDWIDTH) || 0, codecs: a.CODECS || '', sound: a.AUDIO || '' }; }
    else if (tag === 'EXT-X-MEDIA') { const a = attrs(rest); if (a.TYPE === 'AUDIO' && a.URI) sounds.push({ url: on(a.URI, base), group: a['GROUP-ID'], first: a.DEFAULT === 'YES' }); }
    else if (tag === 'EXT-X-KEY' || tag === 'EXT-X-SESSION-KEY') { if (attrs(rest).METHOD !== 'NONE') locked = true; }
    else if (tag === 'EXT-X-MAP') { const a = attrs(rest); map = { url: on(a.URI, base), ...(a.BYTERANGE && bytes(a.BYTERANGE, 0)) }; }
    else if (tag === 'EXTINF') dur = parseFloat(rest) || 0;
    else if (tag === 'EXT-X-BYTERANGE') range = rest;
    else if (tag === 'EXT-X-DISCONTINUITY') cut = true;
    else if (tag === 'EXT-X-ENDLIST') over = true;
    else if (l && l[0] !== '#') {
      const url = on(l, base);
      if (next) { ways.push({ ...next, url }); next = null; continue; }
      const p = { url, dur, map, cut };
      if (range) { Object.assign(p, bytes(range, pieces.at(-1)?.url === url ? end : 0)); end = p.to + 1; range = ''; }
      pieces.push(p); cut = false;
    }
  }
  if (locked) return { locked };
  if (ways.length) return { ways, sounds };
  return pieces.length ? { track: { pieces, ext: 'hls', long: pieces.reduce((s, p) => s + p.dur, 0) }, live: !over } : null;
}

/** The list for the pieces once they lie on this PC: `name(piece)` is the file each one became. */
const hlsOf = (pieces, name) => {
  let map = null;
  return `#EXTM3U\n#EXT-X-VERSION:7\n#EXT-X-TARGETDURATION:${Math.ceil(Math.max(1, ...pieces.map((p) => p.dur)))}\n#EXT-X-PLAYLIST-TYPE:VOD\n${pieces.map((p) => {
    const m = p.map !== map && p.map ? `#EXT-X-MAP:URI="${name(p.map)}"\n` : '';
    map = p.map;
    return `${p.cut ? '#EXT-X-DISCONTINUITY\n' : ''}${m}#EXTINF:${p.dur},\n${name(p)}\n`;
  }).join('')}#EXT-X-ENDLIST\n`;
};

/* ---------- DASH ---------- */
/** Just enough of XML: every element as { n: its name, a: what it says, l: those in it, t: its words }. */
function xml(text) {
  const plain = (s) => s.replace(/&(lt|gt|quot|apos|amp|#\d+|#x[\da-f]+);/gi, (_, k) => ({ lt: '<', gt: '>', quot: '"', apos: "'", amp: '&' }[k.toLowerCase()] ?? String.fromCodePoint(/^#x/i.test(k) ? parseInt(k.slice(2), 16) : +k.slice(1))));
  const root = { n: '', a: {}, l: [], t: '' }, stack = [root];
  for (const [, shut, name, says, alone, words] of text.replace(/<!--[\s\S]*?-->|<\?[\s\S]*?\?>/g, '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').matchAll(/<(\/?)([\w:.-]+)((?:\s+[\w:.-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|([^<]+)/g)) {
    const top = stack.at(-1);
    if (words !== undefined) { top.t += plain(words.trim()); continue; }
    if (shut) { if (stack.length > 1) stack.pop(); continue; }
    const e = { n: name.replace(/^.*:/, ''), a: Object.fromEntries([...says.matchAll(/([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)].map(([, k, x, y]) => [k, plain(x ?? y)])), l: [], t: '' };
    top.l.push(e); if (!alone) stack.push(e);
  }
  return root;
}
const secs = (s) => { const m = /^P(?:([\d.]+)D)?(?:T(?:([\d.]+)H)?(?:([\d.]+)M)?(?:([\d.]+)S)?)?$/.exec(s || ''); return m ? (+m[1] || 0) * 86400 + (+m[2] || 0) * 3600 + (+m[3] || 0) * 60 + (+m[4] || 0) : 0; };

/** The qualities of a DASH list: { tracks: [{ kind, w, h, rate, codecs, ...track }], long, live }. */
function dash(text, base) {
  const mpd = xml(text).l.find((e) => e.n === 'MPD');
  if (!mpd) return null;
  const kid = (e, n) => e.l.find((x) => x.n === n), all = (e, n) => e.l.filter((x) => x.n === n), at = (e, b) => { const u = kid(e, 'BaseURL')?.t; return u ? on(u, b) : b; };
  if (mpd.a.type === 'dynamic') return { live: true, tracks: [] };
  const long = secs(mpd.a.mediaPresentationDuration), tracks = new Map(), root = at(mpd, base), periods = all(mpd, 'Period');
  let begun = 0, locked = false;
  for (const [i, P] of periods.entries()) {
    const starts = P.a.start ? secs(P.a.start) : begun, lasts = secs(P.a.duration) || (periods[i + 1]?.a.start ? secs(periods[i + 1].a.start) : long) - starts, pb = at(P, root);
    begun = starts + lasts;
    for (const A of all(P, 'AdaptationSet')) for (const R of all(A, 'Representation')) {
      if ([A, R].some((e) => kid(e, 'ContentProtection'))) { locked = true; continue; }
      const a = { ...A.a, ...R.a }, type = `${a.contentType || ''} ${a.mimeType || ''} ${a.codecs || ''}`, kind = /video/.test(type) ? 'video' : /audio/.test(type) ? 'audio' : '';
      if (!kind) continue;
      const url = at(R, at(A, pb)), chain = [P, A, R], part = (n) => chain.map((e) => kid(e, n)).filter(Boolean), T = part('SegmentTemplate'), L = part('SegmentList');
      const said = (l) => Object.assign({}, ...l.map((e) => e.a)), below = (l, n) => l.map((e) => kid(e, n)).filter(Boolean).at(-1);
      let pieces = [];
      const times = (o, line, most) => {
        const scale = +o.timescale || 1, n0 = +(o.startNumber ?? 1), out = [];
        if (line) {
          let t = 0;
          for (const [j, S] of line.l.entries()) {
            const d = +S.a.d; if (S.a.t) t = +S.a.t;
            const until = +line.l[j + 1]?.a.t || (lasts * scale + (+o.presentationTimeOffset || 0)), again = +S.a.r < 0 ? Math.ceil((until - t) / d) - 1 : +S.a.r || 0;
            for (let k = 0; k <= again && out.length < 1e5; k++, t += d) out.push({ n: n0 + out.length, t, dur: d / scale });
          }
        } else if (+o.duration) { const d = +o.duration / scale, count = most ?? Math.min(1e5, Math.ceil(lasts / d - 1e-3)); for (let k = 0; k < count; k++) out.push({ n: n0 + k, t: k * +o.duration, dur: Math.min(d, Math.max(0.01, lasts - k * d)) }); }
        return out;
      };
      if (T.length) {
        const o = said(T), fill = (s, x = {}) => s.replace(/\$(\w*)(?:%0(\d+)d)?\$/g, (_, k, w) => (k === '' ? '$' : String({ RepresentationID: a.id, Bandwidth: a.bandwidth, Number: x.n, Time: x.t }[k] ?? '').padStart(+w || 0, '0')));
        const map = o.initialization ? { url: on(fill(o.initialization), url) } : null;
        pieces = o.media ? times(o, below(T, 'SegmentTimeline')).map((x) => ({ url: on(fill(o.media, x), url), dur: x.dur, map })) : [];
      } else if (L.length) {
        const o = said(L), I = below(L, 'Initialization'), l = L.flatMap((e) => all(e, 'SegmentURL')), t = times(o, below(L, 'SegmentTimeline'), l.length), bytes = (r) => { const [from, to] = (r || '').split('-').map(Number); return r ? { from, to } : {}; };
        const map = I ? { url: on(I.a.sourceURL || '', url), ...bytes(I.a.range) } : null;
        pieces = l.map((s, k) => ({ url: on(s.a.media || '', url), ...bytes(s.a.mediaRange), dur: t[k]?.dur || lasts / l.length, map }));
      } else pieces = [{ url, dur: lasts, map: null }]; // one whole file
      if (!pieces.length || pieces.some((p) => !p.url)) continue;
      const key = `${kind} ${a.id}`, had = tracks.get(key);
      if (i && had) { pieces[0].cut = true; had.pieces.push(...pieces); had.long += lasts; continue; }
      if (i) continue; // a quality that isn't there from the start would have a hole
      tracks.set(key, { kind, w: +a.width || 0, h: +a.height || 0, rate: +a.bandwidth || 0, codecs: a.codecs || '', first: all(A, 'Role').some((r) => r.a.value === 'main'), pieces, ext: /webm/.test(a.mimeType) ? 'webm' : 'mp4', whole: !T.length && !L.length, long: lasts });
    }
  }
  const l = [...tracks.values()].filter((t) => Math.abs(t.long - begun) < 2 || periods.length < 2);
  return l.length ? { tracks: l, long: long || begun } : locked ? { locked } : null;
}

/* ---------- a file ---------- */
/** What the first bytes of an MP4 say: { video, audio, w, h, long, locked }. null when they don't say it. */
function peek(b) {
  const out = { video: false, audio: false, w: 0, h: 0, long: 0, locked: false };
  let seen = false, sidx = 0;
  const walk = (at, end, track) => {
    while (at + 8 <= end) {
      let n = b.readUInt32BE(at), head = 8;
      const k = b.toString('latin1', at + 4, at + 8);
      if (n === 1) { if (at + 16 > end) return; n = Number(b.readBigUInt64BE(at + 8)); head = 16; } else if (n === 0) n = end - at;
      if (n < head) return;
      const s = at + head, e = Math.min(end, at + n), v = b[s], whole = at + n <= b.length;
      if (k === 'moov' && !whole) return;
      if (/^(moov|trak|mdia|minf|stbl|mvex)$/.test(k)) { if (k === 'moov') seen = true; walk(s, e, k === 'trak' ? {} : track); }
      else if (k === 'mvhd' && s + 28 <= e) { const scale = b.readUInt32BE(s + (v ? 20 : 12)); out.long ||= (v ? Number(b.readBigUInt64BE(s + 24)) : b.readUInt32BE(s + 16)) / scale || 0; out.scale = scale; }
      else if (k === 'mehd' && s + 8 <= e) out.long ||= (v ? Number(b.readBigUInt64BE(s + 4)) : b.readUInt32BE(s + 4)) / (out.scale || 1);
      else if (k === 'tkhd' && track) { track.w = b.readUInt32BE(e - 8) / 65536; track.h = b.readUInt32BE(e - 4) / 65536; }
      else if (k === 'hdlr' && track) { const t = b.toString('latin1', s + 8, s + 12); if (t === 'vide') { out.video = true; out.w = Math.round(track.w); out.h = Math.round(track.h); } else if (t === 'soun') out.audio = true; }
      else if (k === 'stsd') { if (/^enc[av]$/.test(b.toString('latin1', s + 12, s + 16))) out.locked = true; out.codec = `${out.codec || ''} ${b.toString('latin1', s + 12, s + 16)}`; }
      else if (k === 'pssh') out.locked = true;
      else if (k === 'sidx' && whole) { const scale = b.readUInt32BE(s + 8), o = s + (v ? 28 : 20), c = b.readUInt16BE(o + 2); let t = 0; for (let i = 0; i < c && o + 4 + i * 12 + 8 <= e; i++) t += b.readUInt32BE(o + 4 + i * 12 + 4); sidx = Math.max(sidx, t / scale); }
      at += n;
    }
  };
  if (b.length < 12 || !/^(ftyp|styp|moov|sidx|free|skip|wide)$/.test(b.toString('latin1', 4, 8))) return null;
  try { walk(0, b.length, null); } catch { return null; }
  out.long ||= sidx;
  return seen ? out : null;
}

/** Where the part that describes an MP4 lies, from its first bytes: { from, size }, with size 0 when only the place is known. null when this is no MP4. */
function index(b) {
  if (b.length < 12 || !/^(ftyp|styp|moov|free|skip|mdat|wide)$/.test(b.toString('latin1', 4, 8))) return null;
  for (let at = 0; ;) {
    if (at + 16 > b.length) return { from: at, size: 0 };
    const n = b.readUInt32BE(at), size = n === 1 ? Number(b.readBigUInt64BE(at + 8)) : n;
    if (size < 8) return null;
    if (b.toString('latin1', at + 4, at + 8) === 'moov') return { from: at, size };
    at += size;
  }
}

/* ---------- how a quality is called ---------- */
const COMMON = [144, 240, 270, 360, 432, 480, 540, 576, 720, 1080, 1440, 2160, 4320];
/** 1920 by 800 is 1080p, and so is 1080 by 1920: the lines a whole screen of that width would have. */
function linesOf(w, h) {
  if (!w || !h) return h || 0;
  const n = Math.round(w >= h ? Math.max(h, w * 9 / 16) : Math.max(w, h * 9 / 16));
  return COMMON.find((c) => Math.abs(c - n) <= c * 0.03) || n;
}

module.exports = { hls, hlsOf, dash, peek, index, linesOf, extOf };
