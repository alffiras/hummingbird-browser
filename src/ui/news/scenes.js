'use strict';
/* The small scenes of the news screen, one for each id in src/main/news.js. A scene has a colour, how long it takes, what stands
   there (`html`) and what happens (`play`). They are drawn on a sheet of 1180 by 470. In the guide they are its pictures.
   `w` is the hand that plays them (news.js). w.best() marks the moment that says most: people who want no motion see that one. */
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
  const PAGES = { house: ['House by the sea', 'H', '#1f5f93', '#bfe0f2', '#13324a'], lamp: ['Red lamp', 'L', '#e5484d', '#ffd24a', '#3a2600'], soup: ['Carrot soup', 'S', '#2f6b4f', '#f7efe3', '#3a2a14'], hill: ['Night walks', 'N', '#8fb0ea', '#20335e', '#ffffff'] };
  const tab = (n, on) => { const [name, l, c] = PAGES[n]; return `<span class="tb ${on ? 'on' : ''}" data-tb="${n}">${tag(l, c, n === 'hill' ? '#14213f' : '#fff')}${name}<em>${ic(I.shut)}</em></span>`; };
  const BTN = `<span class="wb">${['<path d="M5 12h14"/>', '<rect x="6" y="6" width="12" height="12" rx="1"/>', '<path d="m6 6 12 12M18 6 6 18"/>'].map(ic).join('')}</span>`;
  const win = (n, tabs, style) => `<div class="wn" data-w="${n}" style="--c:${PAGES[n][3]};--k:${PAGES[n][4]};${style}"><div class="st">${tabs.map((t) => tab(t, t === n)).join('')}${BTN}</div><div class="bd">${tabs.map((t) => svg(ART[t], t === n ? 'on' : '').replace('<svg', `<svg data-pg="${t}"`)).join('')}</div></div>`;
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
  const IN = 'cubic-bezier(.16,1,.3,1)', POP = 'cubic-bezier(.3,1.5,.5,1)', OUT = 'cubic-bezier(.7,0,.84,0)';

  return {
    circle: {
      tint: 'mint', time: 11800,
      html: (w) => `<div class="cbar" style="left:430px;top:28px"><div class="nar">${room('home', '#0e0f10')}<hr><u style="background:#ec5fa0">M</u><u style="background:#f7c62f;color:#161616">G</u><hr>${ic(I.clip)}${ic(I.colour)}${ic(I.note)}</div>
          <div class="wide_"><b>Home<small>Nothing on screen</small></b><div class="fi">${ic(I.go)}Search or go to${w.keys.seek ? `<em>${w.keys.seek}</em>` : ''}</div><div class="rms">${[['Home', 'home', '#0e0f10'], ['University', 'cap', '#f7c62f', '#161616'], ['Travel', 'plane', '#ec5fa0'], ['New room', '', '']].map(([n, i, c, k]) => `<span>${i ? room(i, c, k) : `<span class="rm new_">${ic(I.plus)}</span>`}${n}</span>`).join('')}</div>
            <small>Pinned in every room</small><div class="pns"><u style="background:#ec5fa0">M</u><u style="background:#f7c62f;color:#161616">G</u></div><small>Pinned tools</small><div class="tls"><span>${ic(I.clip)}Clip</span><span>${ic(I.colour)}Colours</span><span>${ic(I.note)}Notes</span></div></div>${puck(w)}</div>
        ${[['One click', 1], ['Two quick clicks', 2]].map(([t, n]) => `<div class="pill tap" data-n="${n}">${'<i></i>'.repeat(n)}${t}</div>`).join('')}`,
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
            <div class="menu" style="left:800px;top:196px"><span>${ic(I.copy)}Copy picture</span><span data-m="note">${ic(I.note)}Add to Notes</span><span>${ic(I.clip)}Keep in Clips</span><span>${ic(I.down)}Download</span></div>
            <div class="kept" style="left:138px;top:196px"><div><i>${small('house')}</i><b>Picture saved in Home</b></div><p>${['house', 'ocean', 'summer', 'ship'].map((t) => `<span class="tg" data-tg="${t}">#${t}${ic(I.shut)}</span>`).join('')}<span class="tg new_">Add a tag</span></p></div>
            <div class="col_"><div class="fi">Search notes<em>See all</em></div><i>${small('house')}</i><i>${small('soup')}</i></div></div>
          <div class="nb"><div class="side_">${place(I.pages, 'Everything', 'lit')}<small>Rooms</small>${place(RI.home[1], 'Home')}${place(RI.cap[1], 'University')}<small>Collections</small>${place(I.plus, 'New')}</div>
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
          <div class="mid_" style="top:364px"><div class="kit_"><div class="opts" data-o="Blur"><em class="lit" data-b="Smooth">Smooth</em><em data-b="Pixels">Pixels</em><b>Strength</b><span class="sl"><i></i></span></div><div class="set">${Object.entries(T).map(([n, d]) => `<u data-k="${n}">${ic(d)}</u>`).join('')}<hr>${['#ff3b30', '#ffcc00', '#34c759', '#0a84ff', '#ffffff', '#161616'].map((c, i) => `<s class="${i ? '' : 'lit'}" style="background:${c}"></s>`).join('')}<hr><u>${ic(DRAW.undo)}</u><u>${ic(DRAW.redo)}</u><em class="soft">Add to Notes</em><em class="soft">Save</em><em data-k="Copy">Copy</em></div></div></div><div class="tip"></div>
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
        await w.to(...w.mid(k('Copy')), 600); await w.click(); k('Copy').textContent = 'Copied'; await w.wait(420);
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
