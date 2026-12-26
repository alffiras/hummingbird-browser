// Small local websites, so the tests never depend on the internet.
const http = require('http');
const icon = (c) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="6" fill="${c}"/></svg>`)}`;
const words = 'The tide leans toward the moon and the water follows it along the coast, twice a day, a little later each time. '.repeat(12);
const pages = {
  uni: ['University', '#f7c62f'], lms: ['LMS', '#5a3fd6'], video: ['Video', '#d8262f'], article: ['Why the sea keeps time', '#2436d9'],
};
const servers = {}, asked = [];
function serve(req, res) {
  const [host] = req.headers.host.split(':'), name = host.split('.')[0], [title, c] = pages[name] || ['Other', '#2f9e6b'], url = req.url;
  const html = (b, h = '') => { res.setHeader('content-type', 'text/html; charset=utf-8'); res.end(`<!doctype html><title>${url === '/' ? title : `${title} ${url}`}</title><link rel="icon" href="${icon(c)}">${h}<body style="margin:0;font:18px sans-serif">${b}`); };
  if (url.startsWith('/complete')) { const w = new URL(url, 'http://x').searchParams.get('q'); asked.push([w, req.headers.cookie || '']); return res.end(JSON.stringify([w, ['https://www.booking.com', `${w} club`, `${w} shop near me`, 'https://www.bookbub.com', '=2+2'], ['Booking.com | Official site', '', '', 'BookBub: Great deals', ''], [], { 'google:suggesttype': ['NAVIGATION', 'QUERY', 'QUERY', 'NAVIGATION', 'CALCULATOR'] }])); }
  if (url.startsWith('/icon')) { res.setHeader('content-type', 'image/svg+xml'); return res.end('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" fill="#0a4bb8"/><circle cx="16" cy="16" r="8" fill="#fff"/></svg>'); }
  if (url === '/file.zip') { res.setHeader('content-disposition', 'attachment; filename="notes.zip"'); return res.end('PK hello'); }
  if (url === '/cookie') { const before = req.headers.cookie || ''; res.setHeader('set-cookie', 'login=firm; Max-Age=99999; Path=/'); return html(`<p id=c>${before}</p>`); }
  if (url === '/pop') return html(`<button id=b onclick="window.w=open('/signin','x','width=400,height=300')">Sign in</button><p id=r></p><script>onmessage=e=>r.textContent=e.data</script>`);
  if (url === '/signin') return html('<script>opener.postMessage("signed in","*");</script>signin');
  if (url === '/cam') return html('<button id=b onclick="navigator.mediaDevices.getUserMedia({video:true}).then(()=>r.textContent=\'yes\',e=>r.textContent=e.name)">Camera</button><p id=r></p>');
  if (url === '/dead') return req.socket.destroy();
  if (name === 'wide') { // pages that need a certain width
    const [t, css] = { '/player': ['Player', 'min-width:474px'], '/fixed': ['Fixed', 'width:900px'], '/huge': ['Huge', 'width:4000px'], '/grows': ['Grows', 'width:130vw'] }[url];
    res.setHeader('content-type', 'text/html; charset=utf-8'); return res.end(`<!doctype html><title>${t}</title><link rel="icon" href="${icon(c)}"><body style="margin:0;font:16px sans-serif"><header style="position:fixed;top:0;left:0;width:100%;height:48px;background:#ddd">${t}</header><main style="${css};margin-top:48px"><div style="height:240px;background:linear-gradient(90deg,#d8262f,#2436d9)"></div><p style="display:flex;justify-content:space-between"><b>Left edge</b><b>Right edge</b></p><p>${words}</p></main>`);
  }
  if (name === 'article') return html(`<nav>menu</nav><article><h1>${title}</h1><p>${words}</p><p>${words}</p><img src="${icon('#2f9e6b')}" width=200><p>${words}</p></article>`);
  html(`<div style="background:${c};height:180px"></div><h1 id=h>${title}</h1><p id=p>Hello from ${title}</p><a id=a href="/two">Second page</a> <a id=n target=_blank href="/three">New one</a> <a id=d href="/file.zip">Get file</a><p><input id=f value="some text"></p><img id=i src="${icon('#e5484d')}" width=200 height=200><div style="height:2500px"></div>`);
}
module.exports = { asked, start: () => new Promise((r) => { const s = http.createServer(serve).listen(0, '127.0.0.1', () => { servers.s = s; process.env.HUMMINGBIRD_SUGGEST = `http://127.0.0.1:${s.address().port}`; r(s.address().port); }); }), stop: () => { servers.s.closeAllConnections(); servers.s.close(); } };
