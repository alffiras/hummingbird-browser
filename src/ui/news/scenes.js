'use strict';
/* The small scenes of the news screen, one for each id in src/main/news.js. A scene has a colour, how long it takes, what stands
   there (`html`) and what happens (`play`). They are drawn on a sheet of 1180 by 470. In the guide they are its pictures.
   `w` is the hand that plays them (news.js). w.best() marks the moment that says most: the guide shows that one until it is pointed at. */
window.NewsScenes = (() => {
  const ic = (d) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`, tag = (l, c, k = '#fff') => `<i style="background:${c};color:${k}">${l}</i>`;
  const svg = (inside, c = 'art') => `<svg class="${c}" viewBox="0 0 400 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${inside}</svg>`;
  /* pictures of the pages one might have open */
  const ART = {
    house: '<path fill="#bfe0f2" d="M0 0h400v200H0z"/><circle cx="322" cy="62" r="16" fill="#fff6d8"/><path fill="#4d8fc4" d="M0 138h400v62H0z"/><path fill="#77aed8" d="M0 150h140v3H0zM250 162h110v3H250zM60 176h120v3H60z"/><path fill="#d8b48c" d="M96 200l30-62 38-18h120l44 26 30 54z"/><path fill="#b98f68" d="M96 200l30-62 26 62zM284 120l44 26 30 54h-56z"/><path fill="#fff" d="M150 78h118v44H150z"/><path fill="#e3e7ea" d="M268 78l22 10v36l-22-2z"/><path fill="#d96a4a" d="M150 78l-46 44h46z"/><path stroke="#b94f33" stroke-width="2" d="M142 86v36M134 94v28M126 101v21M118 109v13"/><path fill="#2c4a63" d="M166 92h26v16h-26zM204 92h46v16h-46z"/>',
    lamp: '<path fill="#ffd24a" d="M0 0h400v200H0z"/><path fill="#f2bd2b" d="M0 160h400v40H0z"/><path fill="#fff3c2" d="M150 88h100l52 112H98z"/><path fill="#e5484d" d="M172 34h56l30 56H142z"/><path fill="#c5343f" d="M206 34h22l30 56h-34z"/><path stroke="#161616" stroke-width="4" d="M200 0v34"/><circle cx="200" cy="93" r="13" fill="#fff"/>',
    soup: '<path fill="#f7efe3" d="M0 0h400v200H0z"/><path fill="#e9dcc7" d="M0 0h400v22H0zM0 60h400v3H0z"/><ellipse cx="200" cy="112" rx="116" ry="72" fill="#2f6b4f"/><ellipse cx="200" cy="106" rx="104" ry="62" fill="#fff"/><ellipse cx="200" cy="106" rx="90" ry="52" fill="#ef7a3a"/><path fill="none" stroke="#ffd9a8" stroke-width="7" stroke-linecap="round" d="M150 104c16-22 46-24 58-8s-12 28-26 18M226 122c18 6 34-4 32-18"/><circle cx="236" cy="88" r="7" fill="#5fae6b"/><circle cx="168" cy="132" r="5" fill="#5fae6b"/><circle cx="196" cy="80" r="4" fill="#5fae6b"/>',
    hill: '<path fill="#20335e" d="M0 0h400v200H0z"/><circle cx="150" cy="64" r="16" fill="#ffe9b5"/><path fill="#33518f" d="M0 130l70-56 66 46 74-70 90 80 100-52v122H0z"/><path fill="#5a7fc6" d="M0 168l96-46 88 36 98-48 118 48v42H0z"/><path fill="#8fb0ea" d="M0 192l130-30 120 20 150-26v44H0z"/><g fill="#fff"><circle cx="206" cy="50" r="1.500"/><circle cx="286" cy="46" r="1.500"/><circle cx="350" cy="60" r="1.500"/><circle cx="34" cy="52" r="1.500"/></g>',
    boat: '<path fill="#cfe6f5" d="M0 0h400v200H0z"/><circle cx="96" cy="58" r="20" fill="#fff"/><path fill="#2f7fc0" d="M0 132h400v68H0z"/><path fill="#5ba3d9" d="M0 146h160v4H0zM230 168h170v4H230zM40 184h120v4H40z"/><path fill="#fff" d="M206 28v98h-74z"/><path fill="#e9eef2" d="M216 44v82h52z"/><path fill="#d96a4a" d="M124 134h156l-22 28H148z"/>',
  };
  const PAGES = { house: ['House by the sea', 'H', '#1f5f93', '#bfe0f2', '#13324a'], lamp: ['Red lamp', 'L', '#e5484d', '#ffd24a', '#3a2600'], soup: ['Carrot soup', 'S', '#2f6b4f', '#f7efe3', '#3a2a14'], hill: ['Night walks', 'N', '#8fb0ea', '#20335e', '#ffffff'], boat: ['Sailing home', 'S', '#d5453e', '#0e0f10', '#ffffff'] };
  const tab = (n, on) => { const [name, l, c] = PAGES[n]; return `<span class="tb ${on ? 'on' : ''}" data-tb="${n}">${tag(l, c, n === 'hill' ? '#14213f' : '#fff')}${name}<em>${ic(I.shut)}</em></span>`; };
  const BTN = `<span class="wb">${['<path d="M5 12h14"/>', '<rect x="6" y="6" width="12" height="12" rx="1"/>', '<path d="m6 6 12 12M18 6 6 18"/>'].map(ic).join('')}</span>`;
  const win = (n, tabs, style) => `<div class="wn" data-w="${n}" style="--c:${PAGES[n][3]};--k:${PAGES[n][4]};${style}"><div class="st">${tabs.map((t) => tab(t, t === n)).join('')}<span class="pl">${ic(I.plus)}</span>${BTN}</div><div class="bd">${tabs.map((t) => svg(ART[t], t === n ? 'on' : '').replace('<svg', `<svg data-pg="${t}"`)).join('')}</div></div>`;
  const room = (icon, c, k = '#fff') => `<span class="rm" style="--rc:${c};--rk:${k}">${ic(RI[icon][1])}</span>`;
  const puck = (w, style = '', c = '') => `<span class="pk ${c}" style="${style}"><img src="birds/${w.tint}.png" alt=""></span>`;
  const rail = (w, x, y) => `<div class="rail" style="left:${x}px;top:${y}px">${puck(w)}${room('home', '#0e0f10')}<hr><u style="background:#ec5fa0">M</u><u style="background:#f7c62f;color:#161616">G</u><hr>${ic(I.clip)}${ic(I.colour)}${ic(I.note)}</div>`;
  /* the tools of the clip editor (src/ui/draw.js, which is not there yet when this plays) */
  const DRAW = {
    pen: '<path d="M4 17c2.500-7 5-11 7-10.500 2.500.7-2.500 9 .2 9.700 2.200.5 3.300-4.700 5.300-4.200 1.600.4.500 3.500 3.500 3.500"/>', arrow: '<path d="M5 19 19 5M9.500 5H19v9.500"/>', box: '<rect x="4" y="6" width="16" height="12" rx="2.500"/>', text: '<path d="M5.500 7.500V5h13v2.500M12 5v14M9.500 19h5"/>',
    blur: '<path d="M12 3.500c3.500 4 6 6.800 6 10a6 6 0 0 1-12 0c0-3.200 2.500-6 6-10Z"/><path d="M9 12h.01M12 12h.01M15 12h.01M9.500 15h.01M12 15h.01M14.500 15h.01M12 9h.01" stroke-width="2.300"/>',
    undo: '<path d="M8.500 5 4.500 9l4 4M5 9h9a5 5 0 0 1 0 10h-3"/>', redo: '<path d="m15.500 5 4 4-4 4M19 9h-9a5 5 0 0 0 0 10h3"/>',
    shapes: ['<rect x="5" y="5" width="14" height="14" rx=".8"/>', '<rect x="5" y="5" width="14" height="14" rx="4.500"/>', '<circle cx="12" cy="12" r="7.500"/>', '<path d="m12 4.500 8 14.500H4z"/>', '<path d="m12 3.500 8.500 8.500-8.500 8.500L3.500 12z"/>', RI.star[1], RI.chat[1]],
  };
  const caps = (chord) => chord.split(' ').map((k) => `<kbd>${k}</kbd>`).join('');
  /* ---------- for the films of 1.12 ---------- */
  const ROW = ['house', 'lamp', 'soup'], BREAD = 'خبز البيت: كوبان من الطحين وملعقة خميرة وماء دافئ';
  /* the menu of a page: its four buttons, the rooms, and lines */
  const pageMenu = (n, x, y) => `<div class="menu pm" style="left:${x}px;top:${y}px"><b>${tag(PAGES[n][1], PAGES[n][2])}${PAGES[n][0]}</b><div>${[['link', 'Copy link'], ['note', 'Notes'], ['pin', 'Pin'], ['phone', 'Phone']].map(([i, t]) => `<span data-m="${i}">${ic(I[i])}${t}</span>`).join('')}</div><p>Save to${room('home', '#0e0f10')}${room('cap', '#f7c62f', '#161616')}${room('plane', '#ec5fa0')}</p>${[['reload', 'Reload'], ['neww', 'Open in a new window'], ['pages', 'Duplicate']].map(([i, t]) => `<em>${ic(I[i])}${t}</em>`).join('')}</div>`;
  /* a video: the boat goes by as long as it plays */
  const FILM = '<svg viewBox="0 0 900 320" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path fill="#f3a071" d="M0 0h900v320H0z"/><path fill="#ef7f6d" d="M0 90h900v230H0z"/><circle cx="620" cy="150" r="46" fill="#ffe3a8"/><path fill="#33406f" d="M0 176h900v144H0z"/><path fill="#ffe3a8" opacity=".7" d="M590 188h60v5h-60zM600 206h44v5h-44zM580 226h84v5h-84z"/><g class="sail"><path fill="#fff" d="M150 70v118H76z"/><path fill="#f0dfe0" d="M162 90v98h54z"/><path fill="#1d2747" d="M58 198h180l-26 32H86z"/></g><path fill="#28335c" d="M0 262q75-16 150 0t150 0 150 0 150 0 150 0 150 0v58H0z"/></svg>';
  /* three people, and where their faces are */
  const FACES = [[130, 84], [310, 76], [490, 88]], BODY = 'M310 26c32 0 44 22 44 48v44h-6c36 12 54 44 58 122H214c4-78 22-110 58-122h-6V74c0-26 12-48 44-48z';
  const person = (x, y, skin, hair, coat, long) => `<g transform="translate(${x - 310},${y - 76})"><path fill="${coat}" d="M216 240c4-80 26-110 70-120h48c44 10 66 40 70 120z"/><path fill="${skin}" d="M292 100h36v26q-18 16-36 0z"/>${long ? `<path fill="${hair}" d="M268 74c0-30 14-48 42-48s42 18 42 48v44h-84z"/>` : ''}<ellipse cx="310" cy="78" rx="27" ry="33" fill="${skin}"/><path fill="${hair}" d="M280 72c0-30 12-44 30-44s30 14 30 44c-8-14-18-20-30-20s-22 6-30 20z"/><path stroke="#2a1a16" stroke-width="3" stroke-linecap="round" fill="none" d="M299 78v2M321 78v2M302 94q8 6 16 0"/></g>`;
  const CROWD = `<path fill="#cfe3ea" d="M0 0h620v236H0z"/><path fill="#b5d2dc" d="M0 150h620v86H0z"/><path fill="#fff" opacity=".55" d="M40 26h120v84H40zM460 26h120v84H460z"/>${person(130, 84, '#e8b48f', '#3a2a22', '#2f6b4f')}${person(490, 88, '#c98d63', '#1c1614', '#5a48a8')}${person(310, 76, '#f0c3a0', '#7a3f22', '#e5a02d', true)}`;
  const IN = 'cubic-bezier(.16,1,.3,1)', POP = 'cubic-bezier(.3,1.5,.5,1)', OUT = 'cubic-bezier(.7,0,.84,0)';

  /* ---------- for the film of the folders ---------- */
  const SITES = [['Flights', 'F', '#2f7fc0'], ['Hotels', 'H', '#e5484d'], ['Recipes', 'R', '#2f9e6b'], ['Mail', 'M', '#ec5fa0'], ['Maps', 'G', '#f7c62f', '#161616'], ['Music', 'P', '#8e6bf2'], ['News', 'N', '#14213f']];
  const letter = ([, l, c, k = '#fff']) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="34" height="34"><rect width="34" height="34" rx="10" fill="${c}"/><text x="17" y="23.500" text-anchor="middle" font-family="sans-serif" font-weight="700" font-size="18" fill="${k}">${l}</text></svg>`)}`;
  const site = (s, more = '') => `<span data-s="${s[0]}" ${more}><i style="background:${s[2]};color:${s[3] || '#fff'}">${s[1]}</i>${s[0]}</span>`;
  const TRIP = { name: 'Trip to Japan', c: 'yellow', e: '🏯' }, PAPERS = [{ c: '#d9ecfb', img: letter(SITES[0]) }, { c: '#ffe1dd', img: letter(SITES[1]) }];

  /* ---------- for the other films of the newest things ---------- */
  const COOK = { name: 'Recipes', c: 'orange', e: '🍋' }, UNI = { name: 'Uni', c: 'blue', e: '🎓' }, THREE = [TRIP, COOK, UNI], PLUS = `<i class="add_">${ic(I.plus)}</i>`;
  const folds = () => THREE.map((f, i) => `<i data-fo="${i}">${window.Fold.small(f, i ? [] : ['#d9ecfb', '#ffe1dd'])}</i>`).join('') + PLUS;
  const COME = [{ opacity: 0, transform: 'scale(.94)' }, { opacity: 1, transform: 'none' }], AWAY = [{ opacity: 1 }, { opacity: 0 }], RISE = [{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], BUMP = [{ scale: 1 }, { scale: 1.28 }, { scale: 1 }];
  const told = (style) => `<div class="pill told_" style="${style}">${window.Fold.small(TRIP, ['#d9ecfb', '#ffe1dd'])}It is in Trip to Japan<em>Undo</em></div>`;
  /* the eight of the first 1.12, each with its sign */
  const SIGN = { flick: '<rect x="6" y="3" width="12" height="18" rx="6"/><path d="M12 3v7M12 10h6"/>', scroll: '<circle cx="9.500" cy="12" r="6"/><path d="M19.500 6v12M17 8.500l2.500-2.500L22 8.500M17 15.500l2.500 2.500 2.500-2.500"/>', phone: I.phone, video: I.play, plus: I.plus, files: I.down, hide: DRAW.blur, tags: I.note };

  return {
    /* ---------- the newest of 1.12 ---------- */
    folders: {
      tint: 'lavender', time: 12600,
      html: () => `<div class="rw" style="left:330px;top:34px"><b>${room('home', '#0e0f10')}Home</b><div>${SITES.map((s) => site(s)).join('')}<span><i class="add_">${ic(I.plus)}</i>Add</span></div></div>
        <div class="mw" style="left:170px;top:34px"><div class="pv_">${window.Fold.big({ name: ' ', c: 'yellow', e: ' ' }, PAPERS, '2 items')}</div><div><p><span></span><u></u></p><div class="em_">${['✈️', '🏯', '🧳', '🗾'].map((e) => `<i data-e="${e}">${e}</i>`).join('')}<i class="add_">${ic(I.plus)}</i></div><div class="co_">${Object.entries(window.Fold.COL).map(([n, [c]]) => `<i class="${n === 'yellow' ? 'on' : ''}" style="background:${c}"></i>`).join('')}</div><em>Create folder</em></div></div>
        <div class="fw" style="left:290px;top:22px"><header>${window.Fold.small(TRIP, ['#d9ecfb', '#ffe1dd'])}<span>Trip to Japan<small>2 sites, 3 notes, 1 file</small></span></header><div class="fs_">${SITES.slice(0, 2).map((s) => site(s)).join('')}</div>
          <div class="fc_ pic_" data-c="a" style="left:18px;top:206px;height:146px">${svg(ART.hill)}<b>Night walks</b></div><div class="fc_" data-c="b" style="left:212px;top:206px;height:146px"><b>To pack</b><label>Passport</label><label>Umbrella</label></div><div class="fc_ file" data-c="c" style="left:406px;top:206px;height:68px"><i>PDF</i><b>Tickets</b></div><div class="fc_" data-c="d" style="left:406px;top:284px;height:68px"><b>Ask about the train</b></div></div>`,
      async play(w) {
        const rw = w.$('.rw'), mw = w.$('.mw'), fw = w.$('.fw'), S = (n) => rw.querySelector(`[data-s=${n}]`), icon = S('Hotels').firstChild, onto = S('Flights'), out = [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.96)' }], come = [{ opacity: 0, transform: 'scale(.94)' }, { opacity: 1, transform: 'none' }], drag = 'cubic-bezier(.45,0,.2,1)';
        const paint = (f) => { mw.firstChild.innerHTML = window.Fold.big({ name: ' ', c: 'yellow', e: ' ', ...f }, PAPERS, '2 items'); }, name = mw.querySelector('p span'), car = mw.querySelector('p u'), emo = [...mw.querySelectorAll('.em_ [data-e]')], castle = emo[1], make = mw.querySelector('em');
        /* one saved site on another */
        w.mouse(760, 370); w.do(rw, come, 260, IN); w.say('Drop one saved site on another', 'left'); await w.wait(450); const from = w.mid(icon), to = w.mid(onto.firstChild); await w.to(...from, 640); await w.wait(200); await w.press1();
        icon.style.zIndex = 3; w.do(icon, [{ transform: 'none' }, { transform: `translate(${to[0] - from[0]}px,${to[1] - from[1] + 8}px) scale(.62)` }], 760, drag); await w.to(to[0], to[1] + 8, 760, drag); onto.classList.add('onto_'); await w.wait(750); w.up(); await w.wait(120);
        /* its name, and a sticker */
        w.do(rw, out, 180); w.do(mw, come, 300, IN); w.say('Type a name, and emojis that fit show up'); w.to(520, 380, 500); await w.wait(500); await w.type(name, TRIP.name, 60); paint({ name: TRIP.name }); emo.forEach((e, i) => w.do(e, [{ opacity: 0, transform: 'scale(.4)' }, { opacity: 1, transform: 'none' }], 300, POP, i * 80)); await w.wait(600);
        w.say('Choose one: it becomes a sticker', 'left'); await w.to(...w.mid(castle), 620); castle.classList.add('lit'); await w.wait(180); await w.click(); paint(TRIP); const st = mw.querySelector('.foldbig image:last-of-type'); st.style.transformBox = 'fill-box'; st.style.transformOrigin = '50% 50%'; w.do(st, [{ opacity: 0, scale: 1.7 }, { opacity: 1, scale: 1 }], 300, POP); await w.wait(800);
        car.style.opacity = 0; await w.to(...w.mid(make), 520); await w.wait(150); await w.click();
        /* what it holds */
        w.do(mw, out, 180); w.do(fw, come, 320, IN); [...fw.querySelectorAll('.fs_ span,.fc_')].forEach((e, i) => w.do(e, [{ opacity: 0, translate: '0 16px' }, { opacity: 1, translate: '0 0' }], 320, IN, 120 + i * 60)); w.say('Sites, notes and files, all in one place'); w.to(1010, 330, 700); w.best(); await w.wait(1700);
        w.say('Drag them into the order you like', 'left'); const a = fw.querySelector('[data-c=a]'), b = fw.querySelector('[data-c=b]'); await w.to(...w.mid(b), 700); await w.press1(); b.style.zIndex = 3; w.do(b, [{ transform: 'none' }, { transform: 'translate(-90px,-14px) rotate(-2deg)', offset: 0.5 }, { transform: 'translate(-194px,0)' }], 800, drag); w.do(a, [{ transform: 'none' }, { transform: 'translate(194px,0)' }], 320, IN, 420); const [x, y] = w.mid(a); await w.to(x, y, 800, drag); w.up(); await w.wait(900);
      },
    },

    answers: {
      tint: 'mint', time: 12200,
      html: (w) => `${win('house', ['house', 'lamp'], 'left:90px;top:8px;width:1000px;height:392px')}
        <div class="find ans_" style="left:250px;top:26px"><div class="fi"><span><span class="typed"></span><u></u></span>${w.keys.seek ? `<em>${w.keys.seek.replace(/ /g, ' + ')}</em>` : ''}</div>
          ${[['1 + 1 =', '2', '', []], ['35 USD, today’s rate', '131.25', 'SAR', [['32.76', 'Euro'], ['27.38', 'British pound'], ['128.54', 'UAE dirham']]], ['43 centimetres', '430', 'mm', [['0.43', 'Metres'], ['16.93', 'Inches'], ['1.41', 'Feet']]]].map(([a, v, n, l]) => `<div class="sum_"><p>${a}<b>${v}<small>${n}</small></b><em class="copy_">Copy${ic(I.ret)}</em></p>${l.length ? `<div>${l.map(([x, y]) => `<span>${x}<small>${y}</small></span>`).join('')}</div>` : ''}</div>`).join('')}
          <div class="sum_ look_"><div class="row lit"><i>${ic(I.go)}</i><span>Search the web for “chair”<small>Google</small></span><em>Enter</em></div><h6>In your browser</h6>
            <div class="fc_" style="left:0;top:112px;height:104px"><b><mark>Chair</mark>s for the review</b>Oak, not steel</div><div class="fc_ file" style="left:211px;top:112px;height:72px"><i>PDF</i><b><mark>Chair</mark> plan</b></div><div class="fc_ pic_" style="left:422px;top:112px;height:150px">${svg(ART.lamp)}<b>Lamp and <mark>chair</mark></b></div></div></div>`,
      async play(w) {
        const find = w.$('.find'), typed = w.$('.typed'), [one, money, size, look] = w.$$('.sum_'), out = [{ opacity: 1 }, { opacity: 0 }], come = [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], tall = (n, m) => w.do(find, [{ height: `${n}px` }, { height: `${m}px` }], 240, IN);
        let on = null, h = 86;
        const show = (e, m) => { w.do(e, come, 220, IN); tall(h, m); h = m; on = e; }, clear = async () => { w.do(on, out, 140); tall(h, 86); h = 86; typed.textContent = ''; await w.wait(260); };
        w.say('Type a sum in the search'); await w.wait(300); await w.do(find, [{ opacity: 0, transform: 'translateY(-14px) scale(.94)' }, { opacity: 1, transform: 'none' }], 260, IN); await w.wait(300); await w.type(typed, '1+1', 130); show(one, 212); await w.wait(1150);
        await clear(); w.say('Type an amount: it shows your own money, at today’s rate'); await w.type(typed, '35$', 130); show(money, 294); w.best(); await w.wait(1900);
        await clear(); w.say('Sizes and weights too'); await w.type(typed, '43cm to mm', 70); show(size, 294); await w.wait(1200);
        w.say('Click Copy, or press Enter'); const k = w.add('keys', '<kbd>Enter</kbd>', 'left:488px;top:300px'); await w.press(k); await w.wait(500);
        await clear(); w.say('For a word, Enter searches the web. Your own things stand below'); await w.type(typed, 'chair', 90); show(look, 358); await w.wait(2100);
      },
    },

    text: {
      tint: 'pink', time: 9500,
      html: () => `<div class="wn" style="left:130px;top:14px;width:920px;height:376px"><div class="st" style="background:#eef1f8">${tab('hill', true).replace('Night walks', 'Kyoto').replace('>N<', '>K<')}${BTN}</div><div class="paper read_"><h2>Three days in Kyoto</h2><p>The hills are best before the city wakes up.<br><span class="hl_">The first train leaves at 6:10 in the morning.</span><br>Bring a warm coat, and coins for the bus.</p></div></div>
        <div class="menu four wm_" style="left:300px;top:44px"><div><span>${ic(I.copy)}Copy</span><span>${ic(I.go)}Search</span><span>${ic(I.note)}Notes</span><span data-m="lang">${ic(I.lang)}Translate</span></div><p>Save to${folds()}</p></div>${told('left:640px;top:104px')}`,
      async play(w) {
        const hl = w.$('.hl_'), menu = w.$('.wm_'), f = w.$('[data-fo="0"]'), msg = w.$('.told_'), l = hl.getBoundingClientRect(), z = l.width ? w.lay.getBoundingClientRect().width / 1180 : 1, [mx, my] = w.mid(hl), half = l.width / z / 2;
        w.mouse(760, 350); w.say('Select some text', 'left'); await w.wait(500); await w.to(mx - half, my, 620); await w.wait(150); await w.press1(); w.do(hl, [{ backgroundSize: '0 100%' }, { backgroundSize: '100% 100%' }], 760, 'cubic-bezier(.45,0,.2,1)'); await w.to(mx + half, my, 760); w.up(); await w.wait(120);
        w.do(menu, COME, 220, IN); w.say('This menu opens by itself'); await w.wait(1300);
        w.say('Click a folder, and the text is kept in it', 'left'); await w.to(...w.mid(f), 700); f.classList.add('lit'); w.best(); await w.wait(450); await w.click(); w.do(f, BUMP, 320, POP); await w.wait(350); w.do(menu, AWAY, 140); w.do(msg, RISE, 260, IN); await w.wait(1200);
        w.say('It can also copy, search and translate'); w.do(msg, AWAY, 160); f.classList.remove('lit'); w.do(menu, COME, 220, IN); const L = w.$$('.wm_ div span'); for (const n of [0, 1, 3]) { w.to(...w.mid(L[n]), 330); await w.wait(330); L.forEach((e) => e.classList.toggle('lit', e === L[n])); await w.wait(200); } await w.wait(700);
      },
    },

    keep: {
      tint: 'honey', time: 9400,
      html: (w) => `${win('hill', ['hill', 'house'], 'left:200px;top:14px;width:900px;height:376px')}${puck(w, 'left:92px;top:160px;width:104px;height:104px;z-index:5', 'solo')}
        <div class="cut_">${svg(ART.hill)}</div><div class="rd_">${ic(I.note)}</div><div class="fp_">${folds()}</div><div class="tip tn_">Keep it in Trip to Japan</div>
        <div class="fw" style="left:390px;top:30px;width:560px;height:350px"><header>${window.Fold.small(TRIP, ['#d9ecfb', '#ffe1dd'])}<span>Trip to Japan<small>2 sites, 4 notes, 1 file</small></span></header>
          <div class="fc_ pic_" data-c="new" style="left:18px;top:104px;width:254px;height:226px">${svg(ART.hill, 'high_')}<b>Night walks</b></div><div class="fc_" style="left:288px;top:104px;width:254px;height:128px"><b>To pack</b><label>Passport</label><label>Umbrella</label></div><div class="fc_ file" style="left:288px;top:248px;width:254px;height:82px"><i>PDF</i><b>Tickets</b></div></div>`,
      async play(w) {
        const wn = w.$('.wn'), box = Object.assign(document.createElement('div'), { className: 'box' }), cut = w.$('.cut_'), rd = w.$('.rd_'), fp = w.$('.fp_'), tn = w.$('.tn_'), f = w.$('[data-fo="0"]'), fw = w.$('.fw'), small = 'translate(-196px,-14px) scale(.5)', drag = 'cubic-bezier(.45,0,.3,1)', pop = [{ opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1 }];
        wn.append(box); w.mouse(300, 330); w.say('Press Clip, and draw a box', 'left'); await w.wait(500); await w.to(380, 118, 560); await w.press1(); Object.assign(box.style, { left: '180px', top: '104px', opacity: 1 });
        w.do(box, [{ width: '0', height: '0' }, { width: '440px', height: '220px' }], 700, drag); await w.to(820, 338, 700, drag); w.up(); await w.wait(150);
        box.style.opacity = 0; await w.do(cut, [{ opacity: 1, transform: 'none' }, { opacity: 1, transform: small }], 520, 'cubic-bezier(.5,0,.2,1)'); w.do(rd, pop, 300, POP); w.do(fp, pop, 300, POP, 70); w.say('Your folders are beside the clip'); await w.wait(1300);
        w.say('One click, and it is a note in that folder', 'left'); await w.to(...w.mid(f), 700); f.classList.add('lit'); w.do(tn, AWAY.toReversed(), 120); await w.wait(700); await w.click(); w.do(tn, AWAY, 100); const [x, y] = w.mid(f);
        w.do(cut, [{ opacity: 1, transform: small }, { opacity: 0, transform: `translate(${x - 600}px,${y - 228}px) scale(.06)` }], 380, 'cubic-bezier(.5,0,.7,.4)'); await w.wait(330); await w.do(f, BUMP, 320, POP); await w.wait(250);
        for (const e of [rd, fp]) w.do(e, AWAY, 160); w.do(wn, [{ opacity: 1 }, { opacity: 0.35 }], 260); w.do(fw, COME, 300, IN); w.do(w.$('[data-c=new]'), [{ opacity: 0, transform: 'scale(.7)' }, { opacity: 1, transform: 'none' }], 380, POP, 160); w.to(1010, 350, 600); w.best(); await w.wait(2100);
      },
    },

    paste: {
      tint: 'blue', time: 9900,
      html: () => {
        const at = (icon, n, c = '') => `<span class="${c}" data-at="${n}"><i>${icon}</i>${n}</span>`, F = (f) => `<span data-at="${f.name}"><i class="fi_">${window.Fold.small(f)}</i>${f.name}</span>`;
        return `<div class="wn" style="left:210px;top:30px;width:760px;height:330px"><div class="st" style="background:#eef1f8">${tab('boat', true)}${BTN}</div><div class="paper read_"><h2>Sailing home</h2><p>Leave with the tide, an hour before noon.<br><span class="hl_">The lighthouse is open on Fridays.</span></p></div></div><div class="keys" data-k1 style="left:680px;top:112px;opacity:0">${caps('Ctrl C')}</div>
          <div class="nb nb_" style="left:90px;top:14px;width:1000px;height:378px"><div class="side_">${at(ic(I.pages), 'Everything', 'lit')}<small>Rooms</small>${at(ic(RI.home[1]), 'Home')}<small>Folders</small>${THREE.map(F).join('')}</div>
            <div class="seekbar"><span class="hintt" style="margin-left:14px">Search a word, a colour, a day</span>${ic(I.shut)}</div>
            <div class="cds" style="top:98px">${[['a', 0, '<div class="in"><b>To pack</b><label>Passport</label><label>Umbrella</label></div>', 128], ['b', 242, `<div style="height:112px">${svg(ART.hill)}</div><div class="in"><b>Night walks</b></div>`, 162], ['t', 0, '<div class="in">The lighthouse is open on Fridays.</div>', 82], ['p', 242, `<div style="height:112px">${svg(ART.boat)}</div>`, 112], ['f', 484, '<div class="in pdf_"><i>PDF</i><b>Tickets</b></div>', 74]].map(([c, x, inside, h]) => `<div class="cd" data-c="${c}" style="left:${x}px;height:${h}px;opacity:0">${inside}</div>`).join('')}</div></div><div class="keys" data-k2 style="left:640px;top:276px;opacity:0">${caps('Ctrl V')}</div>`;
      },
      async play(w) {
        const hl = w.$('.hl_'), wn = w.$('.wn'), nb = w.$('.nb_'), trip = w.$('[data-at="Trip to Japan"]'), all = w.$('[data-at=Everything]'), c = (n) => w.$(`[data-c=${n}]`), move = (e, x, y, x2, y2) => w.do(e, [{ opacity: 1, transform: `translate(${x}px,${y}px)` }, { opacity: 1, transform: `translate(${x2}px,${y2}px)` }], 340, IN), pop = (e) => w.do(e, [{ opacity: 0, transform: 'scale(.6)' }, { opacity: 1, transform: 'none' }], 360, POP);
        w.do(hl, [{ backgroundSize: '0 100%' }, { backgroundSize: '100% 100%' }], 420, 'ease-out', 250); w.say('Copy something, anywhere on your PC'); await w.wait(700); await w.press(w.$('[data-k1]')); await w.wait(350);
        w.do(wn, AWAY, 200); w.do(nb, COME, 320, IN); w.mouse(700, 330); w.say('In Notes, click a room or a folder', 'left'); await w.wait(550); await w.to(...w.mid(trip), 640); await w.wait(150); await w.click(); all.classList.remove('lit'); trip.classList.add('lit'); w.do(c('a'), RISE, 260, IN); w.do(c('b'), RISE, 260, IN, 60); await w.wait(700);
        w.say('Press Ctrl + V, and it is saved there'); w.to(960, 360, 500); await w.press(w.$('[data-k2]')); move(c('a'), 0, 0, 242, 0); move(c('b'), 0, 0, 242, 0); await pop(c('t')); await w.wait(1100);
        w.say('It works with pictures, links and files too'); w.do(c('t'), [{ opacity: 1, transform: 'none' }, { opacity: 1, transform: 'translate(0,90px)' }], 320, IN); w.do(c('a'), [{ opacity: 1, transform: 'translate(242px,0)' }, { opacity: 1, transform: 'translate(242px,128px)' }], 320, IN); await w.wait(120); pop(c('p')); await w.wait(350); c('f').style.left = '0px'; pop(c('f')); w.best(); await w.wait(2100);
      },
    },

    rest: {
      tint: 'lavender', time: 12700,
      html: (w) => `<div class="hub" style="position:absolute;left:150px;top:196px;z-index:6">${puck(w, 'left:0;top:0;width:150px;height:150px', 'solo')}<svg class="wait_" viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="93" pathLength="1"/></svg><div class="dots right_">${[1, 0, -1].map((n) => `<b style="rotate:${90 + n * 14}deg"></b>`).join('')}</div><i class="z_">z</i><i class="z_">z</i><i class="z_">z</i></div>
        ${win('soup', ROW, 'left:330px;top:14px;width:740px;height:274px')}<div class="peek" style="left:290px;top:84px;transform-origin:-20% 50%"><div>${svg(ART.soup)}</div><b>${PAGES.soup[0]}</b></div>
        <div class="ram_"><b>Memory the browser uses</b><span><i></i></span></div>`,
      async play(w) {
        const wn = w.$('.wn'), min = w.$('.wb .ic'), ring = w.$('.wait_'), arc = ring.firstChild, dots = w.$$('.dots b'), z = w.$$('.z_'), ram = w.$('.ram_ i'), peek = w.$('.peek'), use = (a, b, ms, d = 0) => w.do(ram, [{ width: `${a}%` }, { width: `${b}%` }], ms, 'cubic-bezier(.45,0,.2,1)', d);
        const T = (n) => w.$(`[data-tb=${n}]`), doze = (e, i, d = 0) => w.do(e, [{ opacity: 0, transform: 'translate(0,0) scale(.5)' }, { opacity: 1, offset: 0.3 }, { opacity: 0, transform: 'translate(-40px,34px) scale(1.15)' }], 1400, 'ease-out', d + i * 280);
        w.mouse(760, 250); w.say('Pages you are done with go to sleep'); await w.wait(900); const [lx, ly] = w.mid(T('lamp')); w.do(T('lamp'), [{ opacity: 1 }, { opacity: 0.35 }], 400); for (const i of [0, 1]) doze(w.add('zz_', 'z', `left:${lx - 44}px;top:${ly + 8}px`), i); use(84, 58, 700); await w.wait(1500);
        w.say('The ones you use often stay awake longer'); T('house').classList.add('wake_'); w.do(T('house'), [{ scale: 1 }, { scale: 1.09 }, { scale: 1 }], 420, POP); await w.wait(1700); T('house').classList.remove('wake_');
        w.say('Minimise everything, and all of them sleep', 'left'); await w.to(...w.mid(min), 700); min.parentNode.classList.add('at_'); await w.wait(250); await w.click();
        w.do(wn, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translate(-550px,30px) scale(.12)' }], 420, OUT); await w.wait(380); w.say('It takes 20 seconds'); w.to(620, 200, 700); w.do(ring, [{ opacity: 0 }, { opacity: 1 }], 160); await w.do(arc, [{ strokeDashoffset: 0 }, { strokeDashoffset: 1 }], 1300, 'linear');
        w.do(ring, AWAY, 160); dots.forEach((d) => { d.style.opacity = 0.45; }); z.forEach((e, i) => w.do(e, [{ opacity: 0, transform: 'translate(0,0) scale(.5)' }, { opacity: 1, offset: 0.3 }, { opacity: 0, transform: 'translate(46px,-74px) scale(1.25)' }], 1700, 'ease-out', i * 420)); use(58, 13, 900); await w.wait(600);
        w.say('Your desktop is clean, and the memory is free'); await w.wait(600); w.best(); await w.wait(1200);
        w.say('Scroll on the circle, and your page is back', 'up'); await w.to(172, 214, 620); await w.wait(250); w.spin(); dots.forEach((d, i) => { d.style.opacity = i ? 0.45 : 1; }); w.do(peek, [{ opacity: 0, transform: 'scale(.7)' }, { opacity: 1, transform: 'none' }], 200, IN); await w.wait(650); w.do(peek, AWAY, 160); w.do(wn, [{ opacity: 0, transform: 'translate(-300px,10px) scale(.5)' }, { opacity: 1, transform: 'none' }], 420, IN); use(13, 34, 500); await w.wait(1100);
      },
    },

    /* between the newest things and the eight of the first 1.12: a click on one goes to its film */
    half: {
      tint: 'red', time: 5200, stays: true,
      html: (w) => `<div class="tl_">${(w.early || []).map((x) => `<button data-i="${x.i}" tabindex="-1" style="--t:${TINTS[window.NewsScenes[x.id].tint].o};--u:${inkOf(window.NewsScenes[x.id].tint)}"><i>${ic(SIGN[x.id] || I.plus)}</i><b>${x.name}</b></button>`).join('')}</div>`,
      async play(w) { w.$$('.tl_ button').forEach((e, i) => w.do(e, [{ opacity: 0, transform: 'translateY(26px) scale(.9)' }, { opacity: 1, transform: 'none' }], 420, POP, i * 55)); await w.wait(1200); w.best(); await w.wait(2900); },
    },

    /* ---------- the first 1.12 ---------- */
    scroll: {
      tint: 'lavender', time: 10700,
      html: (w) => `<div class="hub" style="position:absolute;left:176px;top:204px;z-index:6">${puck(w, 'left:0;top:0;width:150px;height:150px', 'solo')}<i class="face"></i><div class="dots right_">${[1, 0, -1].map((n) => `<b style="rotate:${90 + n * 14}deg"></b>`).join('')}</div></div>
        ${ROW.map((n) => win(n, ROW, 'left:330px;top:26px;width:740px;height:360px;opacity:0')).join('')}<div class="peek" style="left:310px;top:94px;transform-origin:-20% 50%"><div></div><b></b></div>`,
      async play(w) {
        const peek = w.$('.peek'), face = w.$('.face'), dots = w.$$('.dots b'), W = (n) => w.$(`[data-w=${n}]`), pop = [{ opacity: 0, transform: 'scale(.7)' }, { opacity: 1, transform: 'none' }], out = [{ opacity: 1 }, { opacity: 0 }];
        let on = '', shows = false;
        const turn = (n) => { const [name, l, c] = PAGES[n]; w.spin(); peek.firstChild.innerHTML = svg(ART[n]); peek.lastChild.textContent = name; face.textContent = l; face.style.cssText = `background:${c};color:${n === 'hill' ? '#14213f' : '#fff'};opacity:1`; dots.forEach((d, i) => d.classList.toggle('big_', ROW[i] === n)); if (!shows) { shows = true; w.do(peek, pop, 220, IN); } w.do(face, [{ transform: 'scale(.7)' }, { transform: 'none' }], 200, POP); };
        const rest = async (n) => { if (on && on !== n) w.do(W(on), out, 160); shows = false; w.do(peek, out, 160); on = n; await w.do(W(n), [{ opacity: 0, transform: 'translate(-300px,10px) scale(.5)' }, { opacity: 1, transform: 'none' }], 420, IN); };
        dots.forEach((d, i) => w.do(d, [{ opacity: 0 }, { opacity: 1 }], 200, 'ease-out', i * 80)); w.mouse(560, 340); w.say('Rest the mouse on the closed circle'); await w.wait(500); await w.to(196, 224, 640); await w.wait(400);
        w.say('Scroll up: your open pages come one by one', 'up'); await w.wait(500); for (const n of ['house', 'lamp', 'soup']) { turn(n); await w.wait(n === 'soup' ? 450 : 700); }
        w.best(); w.say('Stop, and the page opens'); await w.wait(400); await rest('soup'); await w.wait(1000);
        w.say('Scroll down: the page before it', 'down'); await w.wait(300); turn('lamp'); await w.wait(600); await rest('lamp'); await w.wait(700);
        w.say('Keep scrolling down: every page is minimised', 'down'); await w.wait(400); turn('house'); await w.wait(550); w.spin(); w.do(peek, out, 160); dots.forEach((d) => d.classList.remove('big_')); face.style.opacity = 0; await w.do(W('lamp'), [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translate(-520px,0) scale(.12)' }], 380, OUT); await w.wait(1000);
      },
    },

    flick: {
      tint: 'mint', time: 9700,
      html: (w) => `${win('house', ['house', 'lamp'], 'left:90px;top:22px;width:1000px;height:370px')}<div class="ring_" style="left:420px;top:222px">${[['up', 'link', 'Copy link'], ['right', 'note', 'Notes'], ['down', 'pin', 'Pin'], ['left', 'phone', 'Phone']].map(([at, i, n]) => `<span data-r="${at}"><i>${ic(I[i])}</i><b>${n}</b></span>`).join('')}</div>
        <div class="pill msg" style="left:330px;top:312px">Link copied</div>${pageMenu('house', 720, 60)}`,
      async play(w) {
        const ring = w.$('.ring_'), up = w.$('[data-r=up]'), menu = w.$('.menu'), msg = w.$('.msg'), out = [{ opacity: 1 }, { opacity: 0 }];
        w.mouse(620, 350); w.say('Hold the right button, on a page or a link', 'right'); await w.wait(500); await w.to(420, 222, 620); await w.wait(300); await w.press1();
        w.do(ring, [{ opacity: 1 }, { opacity: 1 }], 1); w.$$('.ring_ span').forEach((e, i) => { const [x, y] = [[0, 40], [-40, 0], [0, -40], [40, 0]][i]; w.do(e, [{ opacity: 0, translate: `${x}px ${y}px`, scale: 0.6 }, { opacity: 1, translate: '0 0', scale: 1 }], 240, IN, i * 25); }); await w.wait(1100); w.best();
        w.say('Move a little towards one, still holding', 'right', true); await w.wait(500); await w.to(422, 146, 420); ring.classList.add('one_'); up.classList.add('lit'); await w.wait(800);
        w.say('Let go: the link is copied', 'right'); w.up(); await w.wait(120); w.do(ring, out, 160); w.do(msg, [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], 260, IN); await w.wait(1200); w.do(msg, out, 200); await w.wait(200);
        w.say('A quick right-click opens the whole menu', 'right'); await w.to(716, 64, 700); await w.wait(300); await w.click(); await w.do(menu, [{ opacity: 0, transform: 'scale(.94)' }, { opacity: 1, transform: 'none' }], 200, IN); await w.wait(400); await w.to(860, 200, 560); await w.wait(900);
      },
    },

    phone: {
      tint: 'pink', time: 11700,
      html: () => `${win('lamp', ['house', 'lamp'], 'left:330px;top:22px;width:740px;height:370px')}${pageMenu('lamp', 600, 46)}
        <div class="ph" style="left:90px;top:44px"><s></s><div><header><i>L</i>Red lamp</header><p>${['#e5484d', '#ffd24a', '#2f6b4f', '#8fb0ea', '#ec5fa0'].map((c) => `<u style="background:${c}"></u>`).join('')}</p>${svg(ART.lamp)}<em></em><em style="width:58%"></em>${svg(ART.house)}</div></div><div class="edge_">${ic(I.fwd)}</div>`,
      async play(w) {
        const menu = w.$('.menu'), item = w.$('[data-m=phone]'), ph = w.$('.ph'), line = w.$('.ph s'), tab_ = w.$('.edge_'), out = [{ opacity: 1 }, { opacity: 0 }], drag = 'cubic-bezier(.45,0,.2,1)';
        w.mouse(820, 330); w.say('Right-click a page or its name', 'right'); await w.wait(500); await w.to(596, 50, 700); await w.click(); await w.do(menu, [{ opacity: 0, transform: 'scale(.94)' }, { opacity: 1, transform: 'none' }], 200, IN); await w.wait(500); w.say('Choose Phone', 'left'); await w.wait(250); await w.to(...w.mid(item), 620); item.classList.add('lit'); await w.wait(500); await w.click('left'); w.do(menu, out, 120); const wn = w.$('.wn'), [, , , c, k] = PAGES.house; wn.style.setProperty('--c', c); wn.style.setProperty('--k', k); w.$('[data-tb=lamp]').style.display = 'none'; w.$('[data-tb=house]').classList.add('on'); w.$('[data-pg=lamp]').classList.remove('on'); w.$('[data-pg=house]').classList.add('on');
        await w.do(ph, [{ opacity: 0, transform: 'translate(560px,-40px) scale(.4)' }, { opacity: 1, transform: 'translate(500px,0)' }], 460, IN); w.say('It stays on top, while you use other pages'); w.best(); await w.wait(1400);
        w.say('Pull the line above it to the edge, and it hides', 'left'); w.do(line, [{ opacity: 0 }, { opacity: 1 }], 200); await w.to(688, 32, 620); await w.press1(); line.classList.add('held_'); await w.wait(350);
        w.do(ph, [{ transform: 'translate(500px,0)' }, { transform: 'translate(-160px,0)' }], 900, drag); await w.to(28, 32, 900, drag); w.up(); line.classList.remove('held_'); w.do(ph, [{ transform: 'translate(-160px,0)' }, { transform: 'translate(-320px,0)' }], 220, OUT); await w.do(tab_, [{ opacity: 0, transform: 'translateX(-30px)' }, { opacity: 1, transform: 'none' }], 240, IN, 160); await w.wait(500);
        w.say('Click the small arrow, and it is back', 'left'); await w.wait(450); await w.to(...w.mid(tab_), 520); await w.wait(250); await w.click(); w.do(tab_, out, 120); await w.do(ph, [{ transform: 'translate(-320px,0)' }, { transform: 'translate(500px,0)' }], 380, IN); w.to(900, 330, 600); await w.wait(1000);
      },
    },

    video: {
      tint: 'red', time: 10500,
      html: () => `<div class="wn doc" style="left:110px;top:22px;width:900px;height:370px;padding:66px 76px;opacity:0"><div class="prog"><b>My letter</b>${['File', 'Edit', 'View'].map((t) => `<span>${t}</span>`).join('')}${BTN}</div><h2>The stair as a room</h2>${[96, 100, 92, 97, 60, 0, 98].map((n) => `<s style="width:${n}%"></s>`).join('')}</div>
        ${win('boat', ['boat', 'lamp', 'soup'], 'left:110px;top:22px;width:900px;height:370px')}
        <div class="vid" style="left:110px;top:72px;width:900px;height:320px">${FILM}<span class="ctl"><i class="far"><u></u></i><b>${ic(I.sound)}</b><i class="loud"><u></u></i></span><span class="shut_">${['<path d="M6 12h12"/>', I.big, I.shut].map(ic).join('')}</span></div>
        <div class="fan" style="left:150px;top:78px">${[['mute', 'Mute'], ['link', 'Copy link'], ['small', 'Picture in picture'], ['note', 'Notes']].map(([i, n]) => `<span data-n="${n}"><i>${ic(I[i])}</i></span>`).join('')}<b>Picture in picture</b></div>`,
      async play(w) {
        const vid = w.$('.vid'), fan = w.$$('.fan span'), label = w.$('.fan b'), pip = w.$('[data-n="Picture in picture"]'), wn = w.$('[data-w=boat]'), doc = w.$('.doc'), out = [{ opacity: 1 }, { opacity: 0 }], to = (x, y, a, b) => ({ left: `${x}px`, top: `${y}px`, width: `${a}px`, height: `${b}px` }), drag = 'cubic-bezier(.45,0,.2,1)';
        w.mouse(560, 330); w.say('Hold the left button on a page’s name', 'left'); await w.wait(500); await w.to(...w.mid(w.$('[data-tb=boat]')), 680); await w.press1(); await w.wait(300);
        fan.forEach((e, i) => w.do(e, [{ opacity: 0, transform: 'translate(20px,-40px) scale(.4)' }, { opacity: 1, transform: 'none' }], 260, IN, i * 35)); await w.wait(650);
        w.say('Slide to “Picture in picture”, and let go', 'left', true); await w.to(...w.mid(pip), 620); pip.classList.add('lit'); w.do(label, [{ opacity: 0 }, { opacity: 1 }], 140); await w.wait(650); w.up(); for (const e of [...fan, label]) w.do(e, out, 120);
        vid.classList.add('off_'); wn.insertAdjacentHTML('beforeend', '<div class="gap_">Playing in picture in picture</div>'); await w.do(vid, [{ ...to(110, 72, 900, 320), borderRadius: '0 0 20px 20px' }, { ...to(810, 200, 330, 186), borderRadius: '20px' }], 620, 'cubic-bezier(.5,0,.15,1)'); await w.wait(400);
        w.say('It plays on top of everything, in other apps too'); w.do(doc, [{ opacity: 0, transform: 'scale(.96)' }, { opacity: 1, transform: 'none' }], 320, IN); w.do(wn, out, 200, 'ease-out', 120); w.best(); await w.wait(1400);
        w.say('Point at it, and its buttons show'); await w.to(960, 300, 520); vid.classList.add('at'); await w.wait(1000); w.say('Drag it anywhere', 'left'); await w.wait(300); await w.press1(); await w.wait(120); w.do(vid, [to(810, 200, 330, 186), to(40, 200, 330, 186)], 900, drag); await w.to(190, 300, 900, drag); w.up(); await w.wait(900);
      },
    },

    plus: {
      tint: 'blue', time: 10200,
      html: (w) => `${win('house', ['house', 'lamp', 'soup'], 'left:90px;top:22px;width:1000px;height:370px')}
        <div class="find low_" style="left:270px;top:84px"><div class="fi"><span class="hintt">Search, or type an address</span>${w.keys.seek ? `<em>${w.keys.seek.replace(/ /g, ' + ')}</em>` : ''}</div><div class="sites_">${[['Red lamp', 'L', '#e5484d'], ['Carrot soup', 'S', '#2f6b4f'], ['Mail', 'M', '#ec5fa0'], ['Maps', 'G', '#f7c62f', '#161616'], ['Music', 'P', '#8e6bf2']].map(([n, l, c, k = '#fff']) => `<span data-s="${l}"><i style="background:${c};color:${k}">${l}</i>${n}</span>`).join('')}</div></div>`,
      async play(w) {
        const wn = w.$('.wn'), find = w.$('.find'), T = (n) => w.$(`[data-tb=${n}]`), soup = T('soup'), add = w.$('.pl');
        const go = (n) => { const [, , , c, k] = PAGES[n]; wn.style.setProperty('--c', c); wn.style.setProperty('--k', k); for (const e of w.$$('.tb')) e.classList.toggle('on', e.dataset.tb === n); for (const e of w.$$('[data-pg]')) e.classList.toggle('on', e.dataset.pg === n); };
        soup.style.display = 'none'; w.mouse(640, 330); w.say('Press the + after your open pages', 'left'); await w.wait(500); await w.to(...w.mid(add), 680); add.classList.add('at'); await w.wait(250); await w.click();
        await w.do(find, [{ opacity: 0, transform: 'translateY(-14px) scale(.94)' }, { opacity: 1, transform: 'none' }], 260, IN); w.say('Type, or click a site you saved in this room', 'left'); w.best(); await w.wait(1000);
        const s = w.$('[data-s=S]'); await w.to(...w.mid(s), 620); s.classList.add('lit'); await w.wait(350); await w.click(); add.classList.remove('at'); w.do(find, [{ opacity: 1 }, { opacity: 0 }], 130); soup.style.display = ''; go('soup'); w.do(soup, [{ opacity: 0 }, { opacity: 1 }], 200); await w.wait(800);
        w.say('Double-click a name to change its address', 'left'); const [x, y] = w.mid(soup); await w.to(x, y, 700); await w.wait(250); await w.click(); await w.wait(70); await w.click();
        soup.classList.add('adr'); soup.innerHTML = '<mark>carrot-soup.example</mark>'; await w.wait(750); soup.innerHTML = '<span></span><u></u>'; w.to(x + 80, y + 150, 500); await w.type(soup.firstChild, 'night-walks.example', 42); await w.wait(250);
        w.say('Press Enter, and it goes there'); const keys = w.add('keys', '<kbd>Enter</kbd>', 'left:488px;top:250px'); await w.press(keys); soup.classList.remove('adr'); soup.innerHTML = tab('hill').replace(/^<span[^>]*>|<\/span>$/g, ''); soup.dataset.tb = 'hill'; w.$('[data-pg=lamp]').outerHTML = svg(ART.hill).replace('<svg', '<svg data-pg="hill"'); go('hill'); await w.wait(1000);
      },
    },

    files: {
      tint: 'honey', time: 10300,
      html: (w) => `${rail(w, 44, 22)}
        <div class="menu tools_" style="left:138px;top:26px"><b>Tools</b>${[['clip', 'Clip'], ['colour', 'Colours'], ['note', 'Notes'], ['dim', 'Night mode'], ['down', 'Downloads']].map(([i, n]) => `<span data-m="${i}">${ic(I[i])}${n}<em>${ic(I.pin)}</em></span>`).join('')}</div>
        <div class="dls_"><h3>Downloads<small>3 files</small></h3><small>Today</small>${[['PDF', 'Lamp invoice.pdf', '240 KB'], ['', 'House by the sea.jpg', '1.8 MB'], ['ZIP', 'Drawings.zip', '32 MB']].map(([k, n, s], i) => `<div data-f="${i}"><i>${k || svg(ART.house)}</i><span>${n}<small>${s}</small></span>${ic(I.folder)}${ic(I.shut)}</div>`).join('')}</div>
        <div class="wn chat" style="left:760px;top:26px;width:340px;height:366px"><div class="top"><i>O</i>Omar</div><p>Can you send me the picture?</p><div class="got_">${svg(ART.house)}</div><div class="say"></div></div><div class="pulled file_">${svg(ART.house)}</div>`,
      async play(w) {
        const menu = w.$('.tools_'), item = w.$('[data-m=down]'), list = w.$('.dls_'), f = w.$('[data-f="1"]'), held = w.$('.file_'), out = [{ opacity: 1 }, { opacity: 0 }], drag = 'cubic-bezier(.45,0,.2,1)';
        w.mouse(420, 340); w.say('Right-click the circle for your tools', 'right'); await w.wait(500); await w.to(90, 72, 680); await w.wait(200); await w.click(); await w.do(menu, [{ opacity: 0, transform: 'scale(.94)' }, { opacity: 1, transform: 'none' }], 200, IN); await w.wait(500);
        w.say('Choose Downloads', 'left'); await w.to(...w.mid(item), 620); item.classList.add('lit'); await w.wait(400); await w.click(); w.do(menu, out, 120); await w.do(list, [{ opacity: 0, transform: 'translateX(-20px) scale(.95)' }, { opacity: 1, transform: 'none' }], 280, IN);
        w.say('Everything from the last 30 days is here'); w.best(); await w.wait(1200);
        const one = w.$('[data-f="0"]'); w.say('Click a file to open it', 'left'); await w.to(...w.mid(one), 500); one.classList.add('lit'); await w.wait(350); await w.click(); await w.wait(650); one.classList.remove('lit');
        w.say('Or drag it into any app', 'left'); await w.to(...w.mid(f), 560); f.classList.add('lit'); await w.press1(); await w.wait(150); w.do(held, w.way(910, 280).map(([l, t]) => ({ opacity: 1, transform: `translate(${l - 30}px,${t + 10}px)` })), 1000, drag); await w.to(910, 280, 1000, drag); await w.wait(150); w.up(); w.do(held, out, 120); f.classList.remove('lit');
        await w.do(w.$('.got_'), [{ opacity: 0, transform: 'scale(.8)' }, { opacity: 1, transform: 'none' }], 260, IN); w.to(700, 350, 600); await w.wait(1000);
      },
    },

    hide: {
      tint: 'red', time: 12500,
      html: (w) => `${puck(w, 'left:92px;top:200px;width:110px;height:110px;z-index:3', 'solo')}<div class="photo"><svg viewBox="0 0 620 236" aria-hidden="true">${CROWD}</svg>${FACES.map(([x, y], i) => `<i class="face_" data-f="${i}" style="left:${x - 27}px;top:${y - 33}px"></i>`).join('')}<i class="whole"></i><svg class="seen_" viewBox="0 0 620 236" aria-hidden="true"><ellipse cx="${FACES[1][0]}" cy="${FACES[1][1]}" rx="27" ry="33"/><path d="${BODY}"/></svg></div>
        <div class="mid_" style="top:326px"><div class="kit_"><div class="opts"><em class="lit">Smooth</em><em>Pixels</em><b>Strength</b><span class="sl"><i></i></span><em class="all_">Blur all 3 faces</em></div><div class="set">${[DRAW.pen, DRAW.arrow, DRAW.box, DRAW.text, DRAW.blur].map((d, i) => `<u${i === 4 ? ' class="drop_"' : ''}>${ic(d)}</u>`).join('')}<hr><u>${ic(DRAW.undo)}</u><u>${ic(DRAW.redo)}</u><em class="soft">Add to Notes</em><u class="soft">${ic(I.down)}</u><u class="lit">${ic(I.copy)}</u></div></div></div>`,
      async play(w) {
        const [face, body] = w.$('.seen_').children, F = w.$$('.face_'), whole = w.$('.whole'), all = w.$('.all_'), out = [{ opacity: 1 }, { opacity: 0 }], come = [{ opacity: 0 }, { opacity: 1 }], [fx, fy] = [280 + FACES[1][0], 14 + FACES[1][1]];
        const photo = w.$('.photo'), set = w.$('.set'), opts = w.$('.opts'), drop = w.$('.drop_'), mini = 'translate(-330px,76px) scale(.3)', rise = [{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }];
        w.do(photo, [{ transform: mini }, { transform: mini }], 1); w.mouse(640, 330); w.say('Take a clip, then click its small picture', 'left'); await w.wait(700); await w.to(268, 216, 700); await w.wait(250); await w.click();
        w.do(w.$('.pk'), [{ opacity: 1 }, { opacity: 0 }], 200); w.do(photo, [{ transform: mini }, { transform: 'none' }], 460, IN); await w.do(set, rise, 320, IN, 140); await w.wait(300);
        w.say('Press the drop: that is Blur', 'left'); await w.to(...w.mid(drop), 640); await w.wait(300); await w.click(); drop.classList.add('lit'); w.do(opts, rise, 240, IN); await w.wait(450);
        w.say('Point at a face: it lights up. Click, and it is hidden', 'left'); await w.to(fx, fy, 760); w.do(face, come, 120); await w.wait(700); w.best(); await w.click(); w.do(face, out, 160); await w.do(F[1], come, 220); await w.wait(850);
        w.say('Scroll up to select the whole person', 'up'); w.do(face, come, 100); await w.wait(500); w.spin(); w.do(face, out, 120); w.do(body, come, 160); await w.wait(550); w.say('Scroll up to select the whole person', 'left'); await w.click(); w.do(body, out, 160); await w.do(whole, come, 220); await w.wait(800);
        w.say('Or hide every face with one button', 'left'); const [ax, ay] = w.mid(all); await w.to(ax + 62, ay + 12, 720); await w.wait(300); await w.click(); all.classList.add('lit'); for (const e of [F[0], F[2]]) w.do(e, come, 260); await w.wait(500);
        w.say('It also finds names, text and things'); await w.wait(1300);
      },
    },

    tags: {
      tint: 'mint', time: 11500,
      html: (w) => {
        const bubble = (id, x, what, th, tags) => `<div class="kept" data-k="${id}" style="left:${x}px;top:60px;width:440px"><div><i>${th}</i><b>${what} saved in Home</b></div><p>${tags.map((t) => `<span class="tg">#${t}</span>`).join('')}</p></div>`;
        return `<div class="scr">${rail(w, 44, 26)}${win('boat', ['boat'], 'left:200px;top:22px;width:800px;height:370px').replace('Sailing home', 'White sail')}<div class="menu four" style="left:560px;top:150px"><span>${ic(I.copy)}Copy</span><span data-m="note">${ic(I.note)}Notes</span><span>${ic(I.clip)}Clips</span><span>${ic(I.down)}Download</span></div>${bubble('a', 160, 'Picture', svg(ART.boat), ['sailboat', 'sea', 'travel'])}${bubble('b', 640, 'Words', `<q dir="rtl">${BREAD}</q>`, ['baking', 'recipe', 'food'])}<div class="ncol"><div class="nfind">${ic('<circle cx="11" cy="11" r="6.500"/><path d="M16 16l4.500 4.500"/>')}<span class="q_"></span><em>Search notes</em><b>See all 24</b></div><div class="nsheet">Write something</div><div class="nstrip first"><i>${svg(ART.soup)}</i><p><b>Carrot soup</b><small>Picture, 3 days ago</small></p></div><div class="nstrip"><i dir="rtl"><q>${BREAD}</q></i><p><b dir="rtl">${BREAD.split(':')[0]}</b></p></div></div></div>`;
      },
      async play(w) {
        const rise = [{ opacity: 0, transform: 'scale(.4)' }, { opacity: 1, transform: 'none' }];
        const keep = async (k) => { const e = w.$(`[data-k=${k}]`); w.do(e, rise, 380, IN); await w.wait(350); [...e.querySelectorAll('.tg')].forEach((t, i) => w.do(t, rise, 300, POP, i * 130)); await w.wait(1000); };
        const wn = w.$('.wn'), menu = w.$('.menu'), item = w.$('[data-m=note]'), out = [{ opacity: 1 }, { opacity: 0 }];
        w.mouse(820, 340); w.say('Right-click a picture, and choose Notes', 'right'); await w.wait(500); await w.to(556, 152, 640); await w.wait(200); await w.click(); await w.do(menu, [{ opacity: 0, transform: 'scale(.94)' }, { opacity: 1, transform: 'none' }], 200, IN); await w.wait(400); await w.to(...w.mid(item), 480); item.classList.add('lit'); await w.wait(300); await w.click('left');
        w.do(menu, out, 120); w.do(wn, out, 260); w.say('It gets tags that say what it is'); await keep('a');
        w.say('A text works too, in English and in Arabic'); await keep('b'); w.best(); await w.wait(500);
        w.say('To find it again, open Notes', 'left'); await w.to(...w.mid(w.$('.rail>.ic:last-child')), 760); await w.wait(350); await w.click(); await w.wait(150); const col = w.$('.ncol'), [f, sheet, ...found] = col.children, all = f.querySelector('b'), drop = [{ opacity: 0, transform: 'translateY(-14px)' }, { opacity: 1, transform: 'none' }];
        for (const e of w.$$('.kept')) w.do(e, out, 160); col.style.visibility = 'visible'; w.do(f, drop, 300, IN); w.do(sheet, drop, 300, IN, 40); w.to(620, 330, 500); await w.wait(350);
        w.say('Type one word, and everything about it shows'); await w.wait(700); f.querySelector('em').style.display = 'none'; await w.type(f.querySelector('.q_'), 'food', 130);
        w.do(sheet, out, 140); all.textContent = 'See all 2'; found.forEach((e, i) => w.do(e, drop, 320, IN, 80 + i * 70)); await w.wait(1700);
      },
    },

    /* ---------- 1.11 ---------- */
    circle: {
      tint: 'mint', time: 11800,
      html: (w) => `<div class="cbar" style="left:430px;top:28px"><div class="nar">${room('home', '#0e0f10')}<hr><u style="background:#ec5fa0">M</u><u style="background:#f7c62f;color:#161616">G</u><hr>${ic(I.clip)}${ic(I.colour)}${ic(I.note)}</div>
          <div class="wide_"><b>Home<small>Nothing on screen</small></b><div class="fi">${ic(I.go)}Search or go to${w.keys.seek ? `<em>${w.keys.seek}</em>` : ''}</div><div class="rms">${[['Home', 'home', '#0e0f10'], ['University', 'cap', '#f7c62f', '#161616'], ['Travel', 'plane', '#ec5fa0'], ['New room', '', '']].map(([n, i, c, k]) => `<span>${i ? room(i, c, k) : `<span class="rm new_">${ic(I.plus)}</span>`}${n}</span>`).join('')}</div>
            <small>Pinned in every room</small><div class="pns"><u style="background:#ec5fa0">M</u><u style="background:#f7c62f;color:#161616">G</u></div><small>Pinned tools</small><div class="tls"><span>${ic(I.clip)}Clip</span><span>${ic(I.colour)}Colours</span><span>${ic(I.note)}Notes</span></div></div>${puck(w)}</div>
        ${[['One click', 1], ['Double click', 2]].map(([t, n]) => `<div class="pill tap" data-n="${n}">${'<i></i>'.repeat(n)}${t}</div>`).join('')}`,
      async play(w) {
        const bar = w.$('.cbar'), nar = w.$('.nar'), wide = w.$('.wide_'), SIZE = { mini: [74, 74], rail: [74, nar.offsetHeight + 74], wide: [400, wide.offsetHeight] }, fade = (e, on, ms = 160) => w.do(e, [{ opacity: on ? 1 : 0 }], ms, 'ease-out', on ? 90 : 0);
        const to = (st) => { const [x, y] = SIZE[st]; fade(nar, st === 'rail'); fade(wide, st === 'wide'); bar.classList.toggle('full', st === 'wide'); return w.do(bar, [{ width: `${x}px`, height: `${y}px` }], st === 'mini' ? 240 : 380, IN); };
        const tap = (n) => { for (const e of w.$$('.tap')) fade(e, +e.dataset.n === n); }, twice = async (a, b) => { await w.click(); to(a); await w.wait(70); await w.click(); return to(b); };
        w.mouse(760, 330); tap(1); await w.wait(500); await w.to(474, 78, 760); await w.wait(300);
        /* one opens it, and the next one closes it */
        await w.click(); await to('rail'); await w.wait(1200); await w.click(); await to('mini'); await w.wait(700);
        /* two quick ones open it wide, and two more make it narrow again */
        tap(2); await w.wait(900); await twice('rail', 'wide'); w.best(); await w.wait(2500); await w.click(); await w.wait(70); await w.click(); await to('rail'); await w.wait(1300);
      },
    },

    pages: {
      tint: 'blue', time: 10300,
      html: (w) => `<div class="rail" style="left:44px;top:34px">${puck(w)}${room('home', '#0e0f10')}<hr><u style="background:#ec5fa0">M</u><span class="mv">${['house', 'lamp', 'soup', 'hill'].map((n) => `<u data-mv="${n}" style="background:${PAGES[n][2]};${n === 'hill' ? 'color:#14213f' : ''}">${PAGES[n][1]}</u>`).join('')}</span><hr>${ic(I.clip)}<span class="mt">${ic(I.colour)}${ic(I.note)}</span></div>${win('house', ['house', 'lamp', 'soup', 'hill'], 'left:146px;top:56px;width:930px;height:410px')}<div class="peek" style="left:0;top:112px"><div></div><b></b></div>`,
      async play(w) {
        const wn = w.$('.wn'), peek = w.$('.peek'), T = (n) => w.$(`[data-tb=${n}]`), at = (n) => 146 + T(n).offsetLeft + T(n).offsetWidth / 2;
        const over = (n) => { for (const e of w.$$('.tb')) e.classList.toggle('at', e.dataset.tb === n); }, look = (n) => { peek.style.left = `${at(n) - 150}px`; peek.firstChild.innerHTML = svg(ART[n]); peek.lastChild.textContent = PAGES[n][0]; };
        const go = (n) => { const [, , , c, k] = PAGES[n]; wn.style.setProperty('--c', c); wn.style.setProperty('--k', k); for (const e of w.$$('.tb')) e.classList.toggle('on', e.dataset.tb === n); for (const e of w.$$('[data-pg]')) e.classList.toggle('on', e.dataset.pg === n); };
        const mv = w.$('.mv'), icons = w.$$('[data-mv]'), tabs = icons.map((e) => T(e.dataset.mv));
        /* the icons of the open pages leave the bar for the top of the window */
        tabs.forEach((t) => w.do(t, [{ opacity: 0 }, { opacity: 0 }], 1)); await w.wait(1900);
        icons.forEach((e, i) => {
          const [x, y] = w.mid(e), [a, b] = w.mid(tabs[i].firstChild), f = w.add('fly', e.outerHTML, `left:${x}px;top:${y}px`); e.style.opacity = 0;
          w.do(f, [{ transform: 'none' }, { transform: `translate(${(a - x) * 0.35}px,${(b - y) * 0.85}px) scale(1.15)`, offset: 0.5 }, { transform: `translate(${a - x}px,${b - y}px) scale(.6)` }], 760, 'cubic-bezier(.5,0,.2,1)', i * 130);
          w.do(f, [{ opacity: 1 }, { opacity: 0 }], 120, 'ease-out', 740 + i * 130); w.do(tabs[i], [{ opacity: 0 }, { opacity: 1 }], 220, 'ease-out', 700 + i * 130);
        });
        w.do(mv, [{ height: `${mv.offsetHeight}px` }, { height: 0, marginTop: '-12px' }], 460, 'cubic-bezier(.5,0,.15,1)', 700); w.do(w.$('.mt'), [{ height: 0, marginTop: '-12px' }, { height: '56px', marginTop: 0 }], 460, 'cubic-bezier(.5,0,.15,1)', 700); w.mouse(760, 360); await w.wait(1900);
        await w.to(at('soup'), 84, 700); over('soup'); look('soup');
        await w.do(peek, [{ opacity: 0, transform: 'translateY(-8px) scale(.94)' }, { opacity: 1, transform: 'none' }], 240, IN);
        w.best(); await w.wait(1100);
        await w.click(); go('soup'); w.do(peek, [{ opacity: 1 }, { opacity: 0 }], 120); await w.wait(1000); over('');
        await w.to(...w.mid(T('soup').lastChild), 520); await w.wait(260); await w.click(); go('house');
        const t = T('soup'); w.do(t, [{ width: `${t.offsetWidth}px`, padding: '0 16px 0 11px', opacity: 1 }, { width: 0, padding: 0, opacity: 0 }], 240); await w.to(700, 300, 620); await w.wait(900);
      },
    },

    windows: {
      tint: 'blue', time: 9300,
      html: (w) => `${win('house', ['house', 'lamp', 'soup'], 'left:70px;top:40px;width:760px;height:400px')}<div class="half"><div class="st"></div>${svg(ART.soup)}</div><div class="aim"><span>Carrot soup on the right</span></div>${win('lamp', ['lamp'], 'left:0;top:0;width:430px;height:270px;opacity:0;z-index:6').replace('data-w="lamp"', 'data-w="out"').replace(/data-(tb|pg)=/g, 'data-o=')}${['soup', 'lamp'].map((n) => `<div class="pulled" data-h="${n}">${svg(ART[n])}</div>`).join('')}`,
      async play(w) {
        const T = (n) => w.$(`[data-tb=${n}]`), aim = w.$('.aim'), half = w.$('.half'), out = w.$('[data-w=out]'), ease = 'cubic-bezier(.45,0,.2,1)';
        const pull = (n, x, y, ms) => { w.do(w.$(`[data-h=${n}]`), w.way(x, y).map(([l, t]) => ({ opacity: 1, transform: `translate(${l - 30}px,${t + 26}px)` })), ms, ease); return w.to(x, y, ms, ease); }, drop = (n) => { w.up(); w.do(w.$(`[data-h=${n}]`), [{ opacity: 1 }, { opacity: 0 }], 120); };
        w.mouse(520, 340); await w.wait(500);
        /* over the side of its window: two at once */
        await w.to(...w.mid(T('soup')), 640); await w.press1(); await w.wait(120);
        w.do(aim, [{ opacity: 0, transform: 'scale(.94)' }, { opacity: 1, transform: 'none' }], 220, IN, 460); await pull('soup', 640, 230, 900); await w.wait(500);
        drop('soup'); w.do(aim, [{ opacity: 1 }, { opacity: 0 }], 140); await w.do(half, [{ opacity: 0, transform: 'translateX(40px)' }, { opacity: 1, transform: 'none' }], 320, IN); await w.wait(1300);
        /* outside of it: a window of its own */
        const lamp = T('lamp'); await w.to(...w.mid(lamp), 620); await w.press1(); await w.wait(120); lamp.style.opacity = 0;
        w.do(lamp, [{ width: `${lamp.offsetWidth}px`, padding: '0 16px 0 11px' }, { width: 0, padding: 0 }], 260, 'ease-out', 260); await pull('lamp', 890, 170, 900); await w.wait(260);
        drop('lamp'); await w.do(out, [{ opacity: 0, transform: 'translate(690px,150px) scale(.94)' }, { opacity: 1, transform: 'translate(690px,150px)' }], 260, IN); w.to(960, 440, 600); w.best(); await w.wait(1900);
      },
    },

    notes: {
      tint: 'honey', time: 16400,
      html: (w) => {
        const small = (n) => svg(ART[n]), C = (id, x, y, h, tags, inside) => `<div class="cd" data-c="${id}" data-x="${x}" data-y="${y}" data-t="${tags}" style="height:${h}px">${inside}</div>`, pic = (n, h, t) => `<div style="height:${h}px">${small(n)}</div>${t ? `<div class="in"><b>${t}</b></div>` : ''}`;
        const facet = (n) => `<span class="fc" data-f="${n}">${n}${ic('<path d="m6 9.500 6 6 6-6"/>')}</span>`, place = (icon, n, c = '') => `<span class="${c}"><i>${ic(icon)}</i>${n}</span>`;
        return `<div class="scr">${rail(w, 44, 62)}${win('house', ['house'], 'left:480px;top:36px;width:610px;height:420px')}
            <div class="menu four" style="left:800px;top:196px"><span>${ic(I.copy)}Copy</span><span data-m="note">${ic(I.note)}Notes</span><span>${ic(I.clip)}Clips</span><span>${ic(I.down)}Download</span></div>
            <div class="kept" style="left:138px;top:196px"><div><i>${small('house')}</i><b>Picture saved in Home</b></div><p>${['house', 'ocean', 'summer', 'ship'].map((t) => `<span class="tg" data-tg="${t}">#${t}${ic(I.shut)}</span>`).join('')}<span class="tg new_">Add a tag</span></p></div>
            <div class="col_"><div class="fi">Search notes<em>See all</em></div><i>${small('house')}</i><i>${small('soup')}</i></div></div>
          <div class="nb"><div class="side_">${place(I.pages, 'Everything', 'lit')}<small>Rooms</small>${place(RI.home[1], 'Home')}${place(RI.cap[1], 'University')}<small>Folders</small>${place(I.plus, 'New')}</div>
            <div class="seekbar"><span class="fs"></span><span class="hintt">Search a word, a colour, a day</span>${ic(I.shut)}</div>
            <div class="fcs">${['Kind', 'Site', 'Tag', 'Colour', 'Day'].map(facet).join('')}</div>
            <div class="tags_">${[['ocean', 3], ['food', 2], ['sky', 2], ['drawing', 2], ['house', 1], ['night', 1], ['summer', 1], ['market', 1], ['sail', 1], ['window', 1], ['hills', 1]].map(([t, n]) => `<span data-v="${t}">#${t}<em>${n}</em></span>`).join('')}<span class="every">All 57 tags</span></div>
            <div class="cds">${C('house', 0, 0, 176, 'sea blue', pic('house', 126, 'House by the sea'))}${C('list', 0, 192, 130, 'food', '<div class="in"><b>Market</b><label>Fennel</label><label>Lemons</label></div>')}
              ${C('soup', 241, 0, 166, 'food', pic('soup', 116, 'Carrot soup'))}${C('mark', 241, 182, 126, 'sea', '<div class="in"><mark>The long window looks out over the water.</mark></div>')}
              ${C('boat', 482, 0, 176, 'sea blue', pic('boat', 126, 'White sail'))}${C('hill', 482, 192, 150, 'night', pic('hill', 150))}</div>
            <div class="drop hues_" data-d="Colour">${['#d96a4a', '#f7c62f', '#2f9e6b', '#2f7fc0', '#8e6bf2'].map((c) => `<u data-h="${c}" style="background:${c}"></u>`).join('')}</div></div>`;
      },
      async play(w) {
        const scr = w.$('.scr'), nb = w.$('.nb'), menu = w.$('.menu'), kept = w.$('.kept'), all = w.$$('.cd'), fs = w.$('.fs'), pos = (e) => `translate(${e.dataset.x}px,${e.dataset.y}px)`;
        const goto = (e, ms) => w.to(...w.mid(e), ms), pop = [{ opacity: 0, transform: 'translateY(-6px) scale(.94)' }, { opacity: 1, transform: 'none' }];
        /* right-click on a picture keeps it, and its tags come by themselves */
        w.mouse(980, 390); await w.wait(250); await w.to(800, 196, 560); await w.click(); await w.do(menu, pop, 180, IN); await w.wait(700);
        await goto(w.$('[data-m=note]'), 420); w.$('[data-m=note]').classList.add('lit'); await w.wait(200); await w.click(); w.do(menu, [{ opacity: 1 }, { opacity: 0 }], 110);
        w.do(kept, [{ opacity: 0, transform: 'scale(.4)' }, { opacity: 1, transform: 'none' }], 380, IN); await w.wait(240);
        w.$$('.tg').forEach((e, i) => w.do(e, [{ opacity: 0, transform: 'scale(.4)' }, { opacity: 1, transform: 'none' }], 300, POP, i * 130)); await w.wait(1250);
        const wrong = w.$('[data-tg=ship]'); await goto(wrong.lastElementChild, 640); await w.click(); await w.do(wrong, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.4)' }], 160, OUT); wrong.style.display = 'none'; await w.wait(500);
        w.do(kept, [{ opacity: 1 }, { opacity: 0 }], 160); await goto(w.$('.rail>.ic:last-child'), 620); await w.wait(220); await w.click(); // the Notes icon, then all of them
        const some = w.$('.col_'); await w.do(some, [{ opacity: 0, transform: 'translateX(-20px) scale(.95)' }, { opacity: 1, transform: 'none' }], 260, IN); await w.wait(260); await goto(some.querySelector('em'), 620); await w.wait(260); await w.click();
        /* and in Notes a tag, then a colour, leaves only what was meant */
        w.do(scr, [{ opacity: 1 }, { opacity: 0 }], 220); w.do(nb, [{ opacity: 0, transform: 'translateX(-60px) scale(.94)' }, { opacity: 1, transform: 'none' }], 420, IN, 80);
        all.forEach((e, i) => w.do(e, [{ opacity: 0, transform: `${pos(e)} translateY(70px)` }, { opacity: 1, transform: pos(e) }], 480, IN, 160 + i * 40)); await w.wait(1050);
        const only = (t, z) => { const L = all.filter((e) => e.dataset.t.split(' ').includes(t)); for (const e of all) if (!L.includes(e) && !e.out) { e.out = true; w.do(e, [{ opacity: 1, transform: pos(e) }, { opacity: 0, transform: `${pos(e)} scale(.86)` }], 180, OUT); } L.forEach((e, i) => { const was = pos(e), [c, d] = [e.z || 1, z]; Object.assign(e.dataset, { x: i * 241 * z, y: 0 }); e.z = z; w.do(e, [{ transform: `${was} scale(${c})` }, { transform: `${pos(e)} scale(${d})` }], 480, 'cubic-bezier(.5,0,.15,1)', 100); }); };
        const chip = (html) => { w.$('.hintt').style.display = 'none'; fs.insertAdjacentHTML('beforeend', `<span class="chp">${html}${ic(I.shut)}</span>`); w.do(fs.lastElementChild, [{ opacity: 0, transform: 'scale(.6)' }, { opacity: 1, transform: 'none' }], 260, POP); };
        const sea = w.$('[data-v=ocean]'), col = w.$('[data-f=Colour]'), drop = w.$('.drop'), blue = w.$('[data-h="#2f7fc0"]');
        await goto(sea, 700); await w.wait(160); await w.click(); sea.classList.add('lit'); chip('#ocean'); only('sea', 1); await w.wait(1500);
        await goto(col, 620); await w.click(); col.classList.add('lit'); drop.style.left = `${col.offsetLeft + 244}px`; await w.do(drop, pop, 180, IN); await goto(blue, 460); blue.classList.add('lit'); await w.wait(180); await w.click(); w.do(drop, [{ opacity: 1 }, { opacity: 0 }], 110);
        chip('<u style="background:#2f7fc0"></u>Blue'); only('blue', 1.15); w.to(1010, 420, 600); await w.wait(700); w.best(); await w.wait(1600);
      },
    },

    clips: {
      tint: 'red', time: 14300,
      html: (w) => {
        const words = `<h2>Your order is here</h2><p>Dear <span class="who">Sara Ahmed</span>, the lamp waits for you<br>at the shop until Friday. Bring the number.</p><p style="margin-top:10px;font-weight:650">Order <span class="num">2048<svg viewBox="0 0 80 46" preserveAspectRatio="none"><ellipse pathLength="1" cx="40" cy="23" rx="37" ry="20"/></svg><i class="grip">${'<b></b>'.repeat(4)}<u>${ic(I.shut)}</u></i></span></p>`;
        const T = { Draw: DRAW.pen, Arrow: DRAW.arrow, Shapes: DRAW.box, Text: DRAW.text, Blur: DRAW.blur };
        return `<div class="wn" style="left:130px;top:52px;width:640px;height:412px"><div class="st" style="background:#fff">${tag('S', '#2f6bff').replace('style="', 'style="width:24px;height:24px;border-radius:7px;display:grid;place-items:center;font:650 14px Onest;font-style:normal;')}<b style="margin-left:8px;font-size:17px">Lamp shop</b></div><div class="paper" style="height:362px">${words}<div style="margin-top:28px;height:112px;border-radius:14px;overflow:hidden">${svg(ART.lamp)}</div></div><div class="box"></div></div>
          <div class="wn chat" style="left:800px;top:52px;width:320px;height:412px"><div class="top"><i>O</i>Omar</div><p>Which number was it?</p><div class="say"></div></div><div class="shade"></div>${puck(w, "left:64px;top:214px;width:84px;height:84px;z-index:5", "solo")}<div class="ready">Ready to paste</div>
          <div class="snip" style="left:152px;top:118px;width:540px;height:182px"><div class="paper" style="left:-22px;top:-16px;width:640px">${words}</div></div>
          <span class="quit">${ic(I.shut)}</span>
          <div class="mid_" style="top:364px"><div class="kit_"><div class="opts" data-o="Blur"><em class="lit" data-b="Smooth">Smooth</em><em data-b="Pixels">Pixels</em><b>Strength</b><span class="sl"><i></i></span></div><div class="set">${Object.entries(T).map(([n, d]) => `<u data-k="${n}">${ic(d)}</u>`).join('')}<hr>${['#ff3b30', '#ffcc00', '#34c759', '#0a84ff', '#ffffff', '#161616'].map((c, i) => `<s class="${i ? '' : 'lit'}" style="background:${c}"></s>`).join('')}<hr><u>${ic(DRAW.undo)}</u><u>${ic(DRAW.redo)}</u><em class="soft">Add to Notes</em><u class="soft">${ic(I.down)}</u><u class="lit" data-k="Copy">${ic(I.copy)}</u></div></div></div><div class="tip"></div>
          <div class="keys" style="left:300px;top:368px">${w.keys.clip ? caps(w.keys.clip) : ''}</div>`;
      },
      async play(w) {
        const box = w.$('.box'), snip = w.$('.snip'), set = w.$('.set'), who = w.$('.snip .who'), tip = w.$('.tip'), opts = w.$('.opts'), quit = w.$('.quit'), shade = w.$('.shade'), ready = w.$('.ready'), k = (n) => w.$(`[data-k=${n}]`), big = 'translate(87px,-36px) scale(1.3)', small = 'translate(-218px,3px) scale(.34)', rise = [{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], fade = [{ opacity: 1 }, { opacity: 0 }];
        await w.press(w.$('.keys')); w.mouse(340, 330); await w.to(152, 118, 420);
        box.style.cssText = 'left:22px;top:66px;width:0;height:0;opacity:1';
        w.do(box, [{ width: 0, height: 0 }, { width: '540px', height: '182px' }], 700, 'cubic-bezier(.45,0,.3,1)'); await w.to(692, 300, 700, 'cubic-bezier(.45,0,.3,1)'); await w.wait(120);
        /* it is copied, and its small picture waits beside the circle */
        box.style.opacity = 0; snip.classList.add('mini'); await w.do(snip, [{ opacity: 1, transform: 'none' }, { opacity: 1, transform: small }], 520, 'cubic-bezier(.5,0,.2,1)'); w.do(ready, rise, 240, IN); await w.wait(1200);
        /* a click on it, and everything one can do to it stands underneath */
        await w.to(210, 226, 640); await w.click(); snip.classList.remove('mini'); w.do(ready, fade, 100);
        w.do(shade, [{ opacity: 0 }, { opacity: 1 }], 260); w.do(snip, [{ opacity: 1, transform: small }, { opacity: 1, transform: big }], 420, IN); w.do(quit, [{ opacity: 0 }, { opacity: 1 }], 200, 'ease-out', 260); w.do(set, rise, 320, IN, 140); await w.wait(560);
        const [x, y] = w.mid(k('Blur')); await w.to(x, y, 560); tip.textContent = 'Blur'; tip.style.left = `${x}px`; tip.style.opacity = 1; await w.wait(420); await w.click(); tip.style.opacity = 0; k('Blur').classList.add('lit'); w.do(opts, rise, 240, IN); await w.wait(420);
        await w.to(...w.mid(who), 560); await w.click(); who.classList.add('gone'); w.best(); await w.wait(900);
        const [cx, cy] = w.mid(k('Copy')); await w.to(cx, cy, 600); tip.textContent = 'Copy'; tip.style.left = `${cx}px`; tip.style.opacity = 1; await w.wait(420); await w.click(); tip.textContent = 'Copied'; await w.wait(420); tip.style.opacity = 0;
        for (const e of [set, opts, quit, shade]) w.do(e, fade, 180);
        w.do(snip, [{ opacity: 1, transform: big }, { opacity: 0, transform: small }], 300, OUT); await w.to(930, 434, 640); await w.click();
        const keys = w.add('keys', caps('Ctrl V'), 'left:868px;top:308px'); await w.press(keys);
        await w.do(snip, [{ opacity: 0, transform: 'translate(545px,125px) scale(.46)' }, { opacity: 1, transform: 'translate(545px,75px) scale(.5)' }], 300, IN);
        w.to(740, 440, 500); w.do(w.add('pill', 'Pasted, and no longer in Clips', 'left:786px;top:340px'), [{ opacity: 0, transform: 'translate(4px,14px)' }, { opacity: 1, transform: 'translate(4px,0)' }], 260, IN);
        await w.wait(1900);
      },
    },

    search: {
      tint: 'lavender', time: 11700,
      html: (w) => `<div class="wn doc" style="left:120px;top:18px;width:940px;height:446px;padding:74px 76px"><div class="prog"><b>My letter</b>${['File', 'Edit', 'View'].map((t) => `<span>${t}</span>`).join('')}${BTN}</div><h2>The stair as a room</h2>${[96, 100, 92, 97, 60, 0, 98, 94, 100, 88].map((n) => `<s style="width:${n}%"></s>`).join('')}</div>
        ${['soup', 'lamp'].map((n) => win(n, [n], 'left:120px;top:18px;width:940px;height:446px;opacity:0;z-index:3')).join('')}
        <div class="find" style="left:140px;top:76px"><div class="fi"><span class="hintt">Search, or type an address</span><span class="typed"></span></div>
          <div class="open_">${['house', 'soup', 'hill', 'lamp'].map((n) => `<span data-p="${n}"><i>${svg(ART[n])}</i><b>${PAGES[n][0]}</b></span>`).join('')}</div>
          <div class="hits"><div class="row lit"><i style="background:#ffd24a;color:#3a2600">L</i><span>Red lamp<small>Open in Home</small></span></div><div class="row"><i style="background:rgb(255 255 255/.16)">${ic(I.go)}</i><span>red lamp<small>Search with Google</small></span></div></div></div>
        <div class="mid_" style="top:364px"><div class="keys" style="position:static">${w.keys.seek ? caps(w.keys.seek) : ''}</div></div>`,
      async play(w) {
        const find = w.$('.find'), rows = w.$$('.row'), keys = w.$('.keys'), all = [...keys.children], last = all.at(-1), typed = w.$('.typed'), hint = w.$('.hintt'), cards = w.$('.open_'), rest = '0 9px 0 #d5cfda,0 22px 34px -8px rgb(30 5 20/.45)', low = '0 1px 0 #d5cfda,0 8px 14px -6px rgb(30 5 20/.45)';
        const down = (k) => w.do(k, [{ transform: 'none', boxShadow: rest }, { transform: 'translateY(8px)', boxShadow: low }], 80), up = (k) => w.do(k, [{ transform: 'translateY(8px)', boxShadow: low }, { transform: 'none', boxShadow: rest }], 90);
        const come = () => w.do(find, [{ opacity: 0, transform: 'translateY(-14px) scale(.94)' }, { opacity: 1, transform: 'none' }], 260, IN), leave = () => w.do(find, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.96)' }], 140, OUT);
        const open = (n) => w.do(w.$(`[data-w=${n}]`), [{ opacity: 0, transform: 'scale(.95)' }, { opacity: 1, transform: 'none' }], 320, IN);
        const press = async () => { if (!last) return; await w.do(keys, [{ opacity: 0, transform: 'translateY(18px)' }, { opacity: 1, transform: 'none' }], 240, IN); await w.wait(260); for (const k of all) { down(k); await w.wait(130); } }, release = () => { for (const k of all) up(k); w.do(keys, [{ opacity: 1 }, { opacity: 0 }], 200, 'ease-out', 120); };
        /* held down, the letter goes through the open pages; letting go opens one */
        await w.wait(700); await press(); come(); await w.wait(850);
        for (const n of last ? ['house', 'soup'] : []) { await up(last); await w.wait(120); await down(last); for (const e of cards.children) e.classList.toggle('lit', e.dataset.p === n); await w.wait(n === 'soup' ? 260 : 560); }
        if (last) { const go = w.add('pill', 'Let go to open it', 'left:760px;top:376px'); await w.do(go, [{ opacity: 0 }, { opacity: 1 }], 160); await w.wait(800); w.do(go, [{ opacity: 1 }, { opacity: 0 }], 140, 'ease-out', 300); release(); await w.wait(120); leave(); await open('soup'); await w.wait(1000); await press(); release(); for (const e of cards.children) e.classList.remove('lit'); come(); await w.wait(450); }
        /* or a few letters do */
        hint.style.display = 'none'; w.do(cards, [{ opacity: 1 }, { opacity: 0 }], 120); w.$('.hits').style.opacity = 1; await w.type(typed, 'red lamp', 85);
        rows.forEach((r, i) => w.do(r, [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], 220, IN, i * 50)); w.best(); await w.wait(1100);
        w.do(rows[0], [{ opacity: 1, transform: 'none' }, { opacity: 1, transform: 'scale(.98)' }, { opacity: 1, transform: 'none' }], 160); await w.wait(160); leave(); await open('lamp'); await w.wait(1200);
      },
    },

    move: {
      tint: 'mint', time: 8700,
      html: (w) => `<div class="halo" style="left:230px;top:240px"></div>${puck(w, 'left:230px;top:240px;width:124px;height:124px;z-index:3', 'solo')}<div class="orb old" style="opacity:0"><i style="background:#fff;color:#2f6bff">${ic(RI.globe[1])}</i><span>Chrome</span></div><div class="pill start" style="left:640px;top:200px"><em>Bring my things</em></div>
        ${[['University', 'cap', '#f7c62f', '#161616'], ['Travel', 'plane', '#ec5fa0'], ['Recipes', 'food', '#2f6bff'], ['Music', 'music', '#8e6bf2'], ['Films', 'film', '#e5484d'], ['Shopping', 'cart', '#ff8a3d', '#161616']].map(([n, i, c, k = '#fff']) => `<div class="orb new" style="opacity:0"><i style="background:${c};color:${k}">${ic((RI[i] || RI.star)[1])}</i><span>${n}</span></div>`).join('')}
        <div class="pill msg" style="left:690px;top:404px">42 saved sites and your history came along</div>`,
      async play(w) {
        const old = w.$('.old'), pk = w.$('.pk'), halo = w.$('.halo'), at = [[470, 80], [470, 232], [470, 384], [680, 130], [680, 300], [890, 215]], from = [830, 230], hub = [230, 240], T = ([x, y], s = 1, r = 0) => `translate(${x}px,${y}px) scale(${s}) rotate(${r}deg)`;
        const start = w.$('.start'); w.do(start, [{ opacity: 0 }, { opacity: 1 }], 200); w.mouse(960, 400); await w.wait(500); await w.to(790, 238, 560); await w.wait(250); await w.click(); w.do(start, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.94)' }], 160);
        w.to(900, 330, 420); await w.do(old, [{ opacity: 0, transform: T(hub, 0.2) }, { opacity: 1, transform: T(from) }], 460, POP); await w.wait(350);
        await w.to(838, 240, 560); await w.press1();
        w.do(old, [{ transform: T(from) }, { transform: T([590, 200], 1.08, -12), offset: 0.5 }, { transform: T(hub, 1.05) }], 1000, 'cubic-bezier(.45,0,.3,1)'); w.do(halo, [{ opacity: 0, transform: 'scale(.7)' }, { opacity: 1, transform: 'none' }], 300, POP, 520); await w.to(238, 250, 1000, 'cubic-bezier(.45,0,.3,1)');
        w.do(old, [{ opacity: 1, transform: T(hub, 1.05) }, { opacity: 0, transform: T(hub, 0.1) }], 170, OUT); w.do(halo, [{ opacity: 1 }, { opacity: 0 }], 260);
        await w.do(pk, [{ transform: 'none' }, { transform: 'scale(1.3,.74)' }, { transform: 'scale(.84,1.22)' }, { transform: 'scale(1.12,.93)' }, { transform: 'none' }], 520, 'ease-out'); w.to(330, 420, 500);
        await Promise.all(w.$$('.new').map((e, i) => w.do(e, [{ opacity: 0, transform: T(hub, 0.15) }, { opacity: 1, transform: T([(hub[0] + at[i][0]) / 2, (hub[1] + at[i][1]) / 2 - 34], 1.15, -12), offset: 0.5 }, { opacity: 1, transform: T(at[i]) }], 640, 'cubic-bezier(.35,.1,.3,1.12)', i * 80)));
        w.do(w.$('.pill.msg'), [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], 260, IN);
        w.best(); await w.wait(2200);
      },
    },

    close: {
      tint: 'pink', time: 11700,
      html: (w) => `${win('house', ['house', 'lamp'], 'left:50px;top:70px;width:500px;height:330px')}${[['soup', 50], ['hill', 262]].map(([n, y]) => win(n, [n], `left:745px;top:${y}px;width:330px;height:192px`)).join('')}<div class="hub" style="position:absolute;left:648px;top:236px;z-index:6">${puck(w, 'left:0;top:0;width:150px;height:150px', 'solo')}<div class="dots">${[-1.5, -0.5, 0.5, 1.5].map((n) => `<b style="rotate:${180 + n * 14}deg"></b>`).join('')}</div></div><div class="pill msg" style="left:480px;top:396px">Both pages are closed<em>Undo</em></div>`,
      async play(w) {
        const hub = w.$('.hub'), [one, ...wins] = w.$$('.wn'), dots = w.$$('.dots b'), off = (L) => L.forEach((e, i) => w.do(e, [{ opacity: 1, scale: 1 }, { opacity: 0, scale: 1.8 }], 280, OUT, i * 40));
        dots.forEach((e, i) => w.do(e, [{ opacity: 0, scale: 0.8 }, { opacity: 1, scale: 1 }], 260, POP, 200 + i * 160)); w.mouse(700, 420); await w.wait(1300); w.best();
        /* minimised, a window keeps its page: the dot stays */
        const low = wins[0], m = w.mid(low.querySelector('.wb').firstChild); await w.to(...m, 620); low.classList.add('grey_'); await w.wait(320); await w.click();
        w.do(low, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translate(-120px,330px) scale(.3)' }], 320, OUT); low.gone = true; await w.wait(1100);
        /* the x takes the window and its two pages */
        const x = w.mid(one.querySelector('.wb').lastChild); await w.to(...x, 760); one.classList.add('red_'); await w.wait(420); await w.click();
        w.do(one, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.92)' }], 180, OUT); await w.wait(120); off(dots.slice(0, 2)); await w.wait(1500);
        /* a shake takes the rest */
        await w.to(658, 250, 620); await w.press1();
        const shake = [0, -46, 44, -46, 42, -30, 0].map((d) => ({ transform: `translateX(${d}px) rotate(${d / 6}deg)` })); w.do(hub, shake, 1200, 'ease-in-out'); w.shake(1200); await w.wait(820);
        wins.forEach((e, i) => e.gone || w.do(e, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translate(420px,${i ? 210 : -210}px) rotate(${i ? 24 : -24}deg) scale(.7)` }], 520, 'cubic-bezier(.4,0,.8,.4)', i * 50)); off(dots.slice(2)); await w.wait(600); w.up(); w.to(860, 330, 600);
        w.do(w.$('.pill'), [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], 260, IN); await w.wait(2300);
      },
    },
  };
})();
