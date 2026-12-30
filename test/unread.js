// The number of unread things that sites put before their name is left out everywhere, but never a number that belongs to the name.
const http = require('http'), fs = require('fs'), path = require('path');
const { launch, fresh, ok, wait, until, done } = require('./kit'), { bare, inAddress, old } = require('../src/main/unread');
const PAGES = {
  '/pins': '<title>(14) Pinterest</title><h1>Ideas for you</h1>',
  '/film': '<title>(500) Days of Summer - Films</title><h1><span>(500) Days</span> of Summer</h1>',
  '/late': '<title>(20) Songs - Tube</title><p>loading</p><script>setTimeout(() => { document.body.innerHTML = "<h1>(20) Songs</h1>"; }, 700)</script>',
  '/both': '<title>(3) (500) Days of Summer - Tube</title><h1>(500) Days of Summer</h1>',
  '/chat': '<title>Chat</title><p>quiet</p>',
};
const server = http.createServer((q, r) => { r.setHeader('content-type', 'text/html'); r.end(`<!doctype html>${PAGES[q.url.split('?')[0]] || '<title>None</title>'}`); });
(async () => {
  ok('a number before the name goes', ['(14) Pinterest', '(2) Instagram', '(99+) Feed | LinkedIn', '(1,204) Inbox', '(1.2K) News', '(٣) أخبار'].map(bare).join() === 'Pinterest,Instagram,Feed | LinkedIn,Inbox,News,أخبار');
  ok('anything else stays', ['Pinterest', '(500)', '(What’s the Story) Morning Glory', 'Apollo (13) facts', '(2)', '1917 - Film'].every((t) => bare(t) === t));
  ok('the address can say that it belongs', inAddress('(500) Days of Summer - Wikipedia', 'https://en.wikipedia.org/wiki/(500)_Days_of_Summer') && inAddress('(500) Days of Summer', 'https://films.example/500-days-of-summer') && !inAddress('(14) Pinterest', 'https://www.pinterest.com/pin/14') && !inAddress('(1) Chat', 'http://site.example:8081/chat'));
  ok('without its page, only where the site’s own name follows', old('(2) Instagram', 'https://www.instagram.com/') === 'Instagram' && old('(164) Pinterest', 'https://www.pinterest.com/') === 'Pinterest' && old('(3) Home / X', 'https://x.com/home') === 'Home / X' && old('(5) A song - YouTube', 'https://www.youtube.com/watch?v=1') === 'A song - YouTube' && ['(500) Days of Summer - YouTube', '(10) Things'].every((t) => old(t, 'https://www.youtube.com/watch?v=1') === t));

  const port = await new Promise((r) => { server.listen(0, '127.0.0.1', () => r(server.address().port)); }), u = (p) => `http://site.localhost:${port}${p}`, data = fresh();
  fs.writeFileSync(path.join(data, 'browser.json'), JSON.stringify({ hinted: true, pins: [{ url: 'https://www.pinterest.com/', name: '(14) Pinterest', icon: '' }, { url: 'https://films.example/a', name: '(500) Days of Summer', icon: '' }] }));
  fs.writeFileSync(path.join(data, 'history.json'), JSON.stringify({ list: [{ url: 'https://www.instagram.com/', title: '(2) Instagram', n: 3, t: Date.now() }] }));
  const { app, main, errors } = await launch(data);
  ok('names kept from before lose it once', await main(({ B }) => [...B.S.pins.map((x) => x.name), B.past.list[0].title].join()) === 'Pinterest,(500) Days of Summer,Instagram', await main(({ B }) => B.S.pins));
  const open = async (p) => { await main(({ B }, x) => { B.open(x); }, u(p)); await until(() => main(({ B }, x) => B.page().url === x && !B.live.get(B.page().id).loading, u(p))); }, name = () => main(({ B }) => B.page().title), is = (t) => until(async () => await name() === t);
  await open('/pins'); ok('a page’s name has none', await is('Pinterest'), await name()); await wait(1800); ok('and stays so', await name() === 'Pinterest', await name());
  ok('nor has what was visited', await main(({ B }) => B.past.list[0].title) === 'Pinterest', await main(({ B }) => B.past.list[0]));
  ok('nor a note of it', await main(({ notes, B }) => notes.fromPage(B.page().id).then(() => notes.data.cards.at(-1).t)) === 'Pinterest', await main(({ notes }) => notes.data.cards.at(-1)));
  const js = (c) => main(({ B }, x) => B.live.get(B.page().id).wc.executeJavaScript(x), c);
  await open('/film'); ok('a film’s name keeps its number', await is('(500) Days of Summer - Films'), await name()); ok('also in what was visited', await until(async () => await main(({ B }) => B.past.list[0].title) === '(500) Days of Summer - Films'));
  await js("history.pushState(0, '', '/film?part=2'); 0"); await wait(400); ok('and when the page moves on in itself', await name() === '(500) Days of Summer - Films' && await main(({ B }) => B.past.list[0].title) === '(500) Days of Summer - Films', await main(({ B }) => B.past.list[0]));
  await open('/late'); ok('also when its heading comes later', await is('(20) Songs - Tube'), await name());
  await open('/both'); ok('only the first of two goes', await is('(500) Days of Summer - Tube'), await name()); await wait(1700); ok('and the other stays', await name() === '(500) Days of Summer - Tube', await name());
  await open('/chat'); await js("document.title = '(1) Chat'; 0"); await wait(300); const one = await name(); await js("document.title = 'Sam wrote'; 0"); const two = await is('Sam wrote'); await js("document.title = '(2) Chat'; 0"); ok('a new message changes only the words', one === 'Chat' && two && await is('Chat'), [one, two, await name()]);
  ok('no errors', !errors.length, errors); await app.close(); server.closeAllConnections(); server.close(); done();
})().catch((e) => { console.log('FAIL', e); process.exit(1); });
