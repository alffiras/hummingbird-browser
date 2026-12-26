'use strict';
/* The small scenes of the news screen, one for each id in src/main/news.js. A scene has a colour, how long it takes, what stands
   there (`html`) and what happens (`play`). They are drawn on a sheet of 1180 by 740, of which the upper 470 are theirs.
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
  const tab = (n, on) => { const [name, l, c] = PAGES[n]; return `<span class="tb ${on ? 'on' : ''}" data-tb="${n}">${tag(l, c, n === 'hill' ? '#14213f' : '#fff')}${name}</span>`; };
  const win = (n, tabs, style) => `<div class="wn" data-w="${n}" style="--c:${PAGES[n][3]};--k:${PAGES[n][4]};${style}"><div class="st">${tabs.map((t) => tab(t, t === n)).join('')}</div><div class="bd">${tabs.map((t) => svg(ART[t], t === n ? 'on' : '').replace('<svg', `<svg data-pg="${t}"`)).join('')}</div></div>`;
  const room = (icon, c, k = '#fff') => `<span class="rm" style="--rc:${c};--rk:${k}">${ic(RI[icon][1])}</span>`;
  const puck = (w, style = '', c = '') => `<span class="pk ${c}" style="${style}"><img src="birds/${w.tint}.png" alt=""></span>`;
  const rail = (w, x, y) => `<div class="rail" style="left:${x}px;top:${y}px">${puck(w)}${room('home', '#e8edee', '#161616')}<hr><u style="background:#ec5fa0">M</u><u style="background:#f7c62f;color:#161616">G</u><hr>${ic(I.clip)}${ic(I.note)}</div>`;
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
    pages: {
      tint: 'blue', time: 10600,
      html: (w) => `${rail(w, 44, 62)}${win('house', ['house', 'lamp', 'soup', 'hill'], 'left:146px;top:56px;width:1090px;height:410px')}<div class="peek" style="left:0;top:112px"><div></div><b></b></div>${win('lamp', ['lamp'], 'left:0;top:0;width:470px;height:286px;opacity:0;z-index:6').replace('data-w="lamp"', 'data-w="out"').replace(/data-(tb|pg)=/g, 'data-o=')}<div class="ghost">Red lamp in its own window</div>`,
      async play(w) {
        const wn = w.$('.wn'), peek = w.$('.peek'), at = (n) => { const e = w.$(`[data-tb=${n}]`); return 146 + e.offsetLeft + e.offsetWidth / 2; };
        const over = (n) => { for (const e of w.$$('.tb')) e.classList.toggle('at', e.dataset.tb === n); }, look = (n) => { peek.style.left = `${at(n) - 150}px`; peek.firstChild.innerHTML = svg(ART[n]); peek.lastChild.textContent = PAGES[n][0]; };
        const go = (n) => { const [, , , c, k] = PAGES[n]; wn.style.setProperty('--c', c); wn.style.setProperty('--k', k); for (const e of w.$$('.tb')) e.classList.toggle('on', e.dataset.tb === n); for (const e of w.$$('[data-pg]')) e.classList.toggle('on', e.dataset.pg === n); };
        w.mouse(760, 360); await w.wait(700);
        for (const n of ['soup', 'hill']) {
          await w.to(at(n), 84, n === 'soup' ? 700 : 560); over(n); look(n);
          await w.do(peek, [{ opacity: 0, transform: 'translateY(-8px) scale(.94)' }, { opacity: 1, transform: 'none' }], 240, IN);
          w.best(); await w.wait(n === 'soup' ? 800 : 480);
          await w.click(); go(n); w.do(peek, [{ opacity: 1 }, { opacity: 0 }], 120); await w.wait(750); over('');
        }
        /* pulled out of the strip, a page is a window of its own */
        const out = w.$('[data-w=out]'), lamp = w.$('[data-tb=lamp]'), x = at('lamp');
        await w.to(x, 84, 560); over('lamp'); await w.press1(); over(''); lamp.style.opacity = 0;
        const ghost = w.$('.ghost'), T = (l, t, z) => `translate(${l}px,${t}px) scale(${z})`; ghost.style.transformOrigin = '70px 25px';
        w.do(lamp, [{ width: `${lamp.offsetWidth}px`, padding: '0 16px 0 11px' }, { width: 0, padding: 0 }], 260, 'ease-out', 260);
        w.do(ghost, [{ opacity: 0, transform: T(x - 70, 59, 0.42) }, { opacity: 1, transform: T(x - 40, 75, 0.6), offset: 0.3 }, { opacity: 1, transform: T(610, 146, 1) }], 860, 'cubic-bezier(.45,0,.2,1)'); await w.to(680, 171, 860, 'cubic-bezier(.45,0,.2,1)'); await w.wait(240);
        w.up(); w.do(ghost, [{ opacity: 1 }, { opacity: 0 }], 140); await w.do(out, [{ opacity: 0, transform: 'translate(610px,146px) scale(.94)' }, { opacity: 1, transform: 'translate(610px,146px)' }], 260, IN); await w.to(820, 330, 500); await w.wait(1700);
      },
    },

    notes: {
      tint: 'honey', time: 13600,
      html: (w) => {
        const small = (n) => svg(ART[n]), C = (id, x, y, h, tags, inside) => `<div class="cd" data-c="${id}" data-x="${x}" data-y="${y}" data-t="${tags}" style="height:${h}px">${inside}</div>`, pic = (n, h, t) => `<div style="height:${h}px">${small(n)}</div>${t ? `<div class="in"><b>${t}</b></div>` : ''}`;
        const facet = (n) => `<span class="fc" data-f="${n}">${n}${ic('<path d="m6 9.500 6 6 6-6"/>')}</span>`, place = (icon, n, c = '') => `<span class="${c}"><i>${ic(icon)}</i>${n}</span>`;
        return `<div class="scr">${rail(w, 44, 62)}${win('house', ['house'], 'left:480px;top:36px;width:610px;height:420px')}
            <div class="menu" style="left:800px;top:196px"><span>${ic(I.copy)}Copy picture</span><span data-m="note">${ic(I.note)}Add picture to Notes</span><span>${ic(I.save)}Save picture</span></div>
            <div class="kept" style="left:138px;top:196px"><div><i>${small('house')}</i><b>Picture saved in Home</b></div><p>${['house', 'sea', 'summer', 'ship'].map((t) => `<span class="tg" data-tg="${t}">${t}${ic(I.shut)}</span>`).join('')}<span class="tg new_">Add a tag</span></p></div></div>
          <div class="nb"><div class="side_">${place(I.pages, 'Everything', 'lit')}<small>Rooms</small>${place(RI.home[1], 'Home')}${place(RI.cap[1], 'University')}<small>Collections</small>${place(I.plus, 'New')}</div>
            <div class="seekbar"><span class="fs"></span><span class="hintt">Search a word, a colour, a day</span>${ic(I.shut)}</div>
            <div class="fcs">${['Kind', 'Site', 'Tag', 'Colour', 'Day'].map(facet).join('')}</div>
            <div class="tags_">${[['sea', 3], ['food', 2], ['sky', 2], ['drawing', 2], ['house', 1], ['night', 1]].map(([t, n]) => `<span data-v="${t}">${t}<em>${n}</em></span>`).join('')}</div>
            <div class="cds">${C('house', 0, 0, 176, 'sea blue', pic('house', 126, 'House by the sea'))}${C('list', 0, 192, 130, 'food', '<div class="in"><b>Market</b><label>Fennel</label><label>Lemons</label></div>')}
              ${C('soup', 241, 0, 166, 'food', pic('soup', 116, 'Carrot soup'))}${C('mark', 241, 182, 126, 'sea', '<div class="in"><mark>The long window looks out over the water.</mark></div>')}
              ${C('boat', 482, 0, 176, 'sea blue', pic('boat', 126, 'White sail'))}${C('hill', 482, 192, 150, 'night', pic('hill', 150))}</div>
            <div class="drop hues_" data-d="Colour">${['#d96a4a', '#f7c62f', '#2f9e6b', '#2f7fc0', '#8e6bf2'].map((c) => `<u data-h="${c}" style="background:${c}"></u>`).join('')}</div></div>`;
      },
      async play(w) {
        const scr = w.$('.scr'), nb = w.$('.nb'), menu = w.$('.menu'), kept = w.$('.kept'), all = w.$$('.cd'), fs = w.$('.fs'), pos = (e) => `translate(${e.dataset.x}px,${e.dataset.y}px)`;
        const goto = (e, ms) => w.to(...w.mid(e), ms), pop = [{ opacity: 0, transform: 'translateY(-6px) scale(.94)' }, { opacity: 1, transform: 'none' }];
        /* right-click on a picture keeps it, and its tags come by themselves */
        w.mouse(980, 390); await w.wait(250); await w.to(800, 196, 560); await w.click(); await w.do(menu, pop, 180, IN); await w.wait(250);
        await goto(w.$('[data-m=note]'), 420); w.$('[data-m=note]').classList.add('lit'); await w.wait(200); await w.click(); w.do(menu, [{ opacity: 1 }, { opacity: 0 }], 110);
        w.do(kept, [{ opacity: 0, transform: 'scale(.4)' }, { opacity: 1, transform: 'none' }], 380, IN); await w.wait(240);
        w.$$('.tg').forEach((e, i) => w.do(e, [{ opacity: 0, transform: 'scale(.4)' }, { opacity: 1, transform: 'none' }], 300, POP, i * 130)); await w.wait(1250);
        const wrong = w.$('[data-tg=ship]'); await goto(wrong.lastElementChild, 640); await w.click(); await w.do(wrong, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.4)' }], 160, OUT); wrong.style.display = 'none'; await w.wait(600);
        /* and in Notes a tag, then a colour, leaves only what was meant */
        w.do(scr, [{ opacity: 1 }, { opacity: 0 }], 220); w.do(nb, [{ opacity: 0, transform: 'translateX(-60px) scale(.94)' }, { opacity: 1, transform: 'none' }], 420, IN, 80);
        all.forEach((e, i) => w.do(e, [{ opacity: 0, transform: `${pos(e)} translateY(70px)` }, { opacity: 1, transform: pos(e) }], 480, IN, 160 + i * 40)); await w.wait(1050);
        const only = (t, z) => { const L = all.filter((e) => e.dataset.t.split(' ').includes(t)); for (const e of all) if (!L.includes(e) && !e.out) { e.out = true; w.do(e, [{ opacity: 1, transform: pos(e) }, { opacity: 0, transform: `${pos(e)} scale(.86)` }], 180, OUT); } L.forEach((e, i) => { const was = pos(e), [c, d] = [e.z || 1, z]; Object.assign(e.dataset, { x: i * 241 * z, y: 0 }); e.z = z; w.do(e, [{ transform: `${was} scale(${c})` }, { transform: `${pos(e)} scale(${d})` }], 480, 'cubic-bezier(.5,0,.15,1)', 100); }); };
        const chip = (html) => { w.$('.hintt').style.display = 'none'; fs.insertAdjacentHTML('beforeend', `<span class="chp">${html}${ic(I.shut)}</span>`); w.do(fs.lastElementChild, [{ opacity: 0, transform: 'scale(.6)' }, { opacity: 1, transform: 'none' }], 260, POP); };
        const sea = w.$('[data-v=sea]'), col = w.$('[data-f=Colour]'), drop = w.$('.drop'), blue = w.$('[data-h="#2f7fc0"]');
        await goto(sea, 700); await w.wait(160); await w.click(); sea.classList.add('lit'); chip('sea'); only('sea', 1); await w.wait(1500);
        await goto(col, 620); await w.click(); col.classList.add('lit'); drop.style.left = `${col.offsetLeft + 244}px`; await w.do(drop, pop, 180, IN); await goto(blue, 460); blue.classList.add('lit'); await w.wait(180); await w.click(); w.do(drop, [{ opacity: 1 }, { opacity: 0 }], 110);
        chip('<u style="background:#2f7fc0"></u>Blue'); only('blue', 1.45); w.to(1010, 420, 600); await w.wait(700); w.best(); await w.wait(1600);
      },
    },

    clips: {
      tint: 'red', time: 16100,
      html: (w) => {
        const words = `<h2>Your order is here</h2><p>Dear <span class="who">Sara Ahmed</span>, the lamp waits for you<br>at the shop until Friday. Bring the number.</p><p style="margin-top:10px;font-weight:650">Order <span class="num">2048<svg viewBox="0 0 80 46" preserveAspectRatio="none"><ellipse pathLength="1" cx="40" cy="23" rx="37" ry="20"/></svg><i class="grip">${'<b></b>'.repeat(4)}<u>${ic(I.shut)}</u></i></span></p>`;
        const T = { Draw: DRAW.pen, Arrow: DRAW.arrow, Shapes: DRAW.box, Text: DRAW.text, Blur: DRAW.blur };
        return `<div class="wn" style="left:70px;top:52px;width:640px;height:412px"><div class="st" style="background:#fff">${tag('S', '#2f6bff').replace('style="', 'style="width:24px;height:24px;border-radius:7px;display:grid;place-items:center;font:650 14px Onest;font-style:normal;')}<b style="margin-left:8px;font-size:17px">Lamp shop</b></div><div class="paper" style="height:362px">${words}<div style="margin-top:28px;height:112px;border-radius:14px;overflow:hidden">${svg(ART.lamp)}</div></div><div class="box"></div></div>
          <div class="wn chat" style="left:735px;top:52px;width:320px;height:412px"><div class="top"><i>O</i>Omar</div><p>Which number was it?</p><div class="say"></div></div><div class="shade"></div>
          <div class="snip" style="left:92px;top:118px;width:540px;height:182px"><div class="paper" style="left:-22px;top:-16px;width:640px">${words}</div></div>
          <button class="quit" tabindex="-1">${ic(I.shut)}</button>
          <div class="mid_" style="top:364px"><div class="kit_"><div class="opts" data-o="Shapes">${DRAW.shapes.map((d, n) => `<u ${n === 2 ? 'data-b="Circle"' : ''} class="${n ? '' : 'lit'}">${ic(d)}</u>`).join('')}<hr><em class="lit">Line</em><em>Filled</em></div><div class="opts" data-o="Blur"><em class="lit" data-b="Smooth">Smooth</em><em data-b="Pixels">Pixels</em><b>Strength</b><span class="sl"><i></i></span></div><div class="set">${Object.entries(T).map(([n, d]) => `<u data-k="${n}">${ic(d)}</u>`).join('')}<hr>${['#ff3b30', '#ffcc00', '#34c759', '#0a84ff', '#ffffff', '#161616'].map((c, i) => `<s class="${i ? '' : 'lit'}" style="background:${c}"></s>`).join('')}<hr><u>${ic(DRAW.undo)}</u><u>${ic(DRAW.redo)}</u><em class="soft">Save to Notes</em><em class="soft">Save</em><em data-k="Copy">Copy</em></div></div></div><div class="tip"></div>
          <div class="keys" style="left:260px;top:368px">${w.keys.clip ? caps(w.keys.clip) : ''}</div>`;
      },
      async play(w) {
        const box = w.$('.box'), snip = w.$('.snip'), set = w.$('.set'), who = w.$('.snip .who'), tip = w.$('.tip'), opts = (n) => w.$(`[data-o=${n}]`), quit = w.$('.quit'), shade = w.$('.shade'), ring = w.$('.snip ellipse'), knob = w.$('.sl i'), k = (n) => w.$(`[data-k=${n}]`), big = 'translate(147px,-36px) scale(1.3)', rise = [{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], fade = [{ opacity: 1 }, { opacity: 0 }];
        await w.press(w.$('.keys')); w.mouse(300, 300); await w.to(92, 118, 420);
        box.style.cssText = 'left:22px;top:66px;width:0;height:0;opacity:1';
        w.do(box, [{ width: 0, height: 0 }, { width: '540px', height: '182px' }], 700, 'cubic-bezier(.45,0,.3,1)'); await w.to(632, 300, 700, 'cubic-bezier(.45,0,.3,1)'); await w.wait(120);
        /* it comes to the middle, with everything one can do to it underneath */
        box.style.opacity = 0; w.do(shade, [{ opacity: 0 }, { opacity: 1 }], 260); w.do(snip, [{ opacity: 1, transform: 'none' }, { opacity: 1, transform: big }], 420, IN); w.do(quit, [{ opacity: 0 }, { opacity: 1 }], 200, 'ease-out', 260); w.do(set, rise, 320, IN, 140); await w.wait(480);
        const over = async (n, ms) => { const [x, y] = w.mid(k(n)); await w.to(x, y, ms); tip.textContent = n; tip.style.left = `${x}px`; tip.style.opacity = 1; for (const e of w.$$('.set u')) e.classList.toggle('at', e === k(n)); }, take = (n) => { for (const e of w.$$('.set u')) e.classList.toggle('lit', e === k(n)); tip.style.opacity = 0; };
        const pick = async (n, ms) => { const e = w.$(`[data-b=${n}]`); await w.to(...w.mid(e), ms); await w.click(); for (const x of e.parentNode.children) if (x.tagName === e.tagName) x.classList.toggle('lit', x === e); }, come = [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }];
        await over('Draw', 480); await w.wait(130); await over('Arrow', 170); await w.wait(130); await over('Shapes', 170); await w.click(); take('Shapes'); w.do(opts('Shapes'), come, 240, IN); await w.wait(260);
        await pick('Circle', 480); k('Shapes').innerHTML = ic(DRAW.shapes[2]); await w.wait(120);
        const [x, y] = w.mid(w.$('.num')); await w.to(x - 48, y - 28, 480); w.do(ring, [{ strokeDashoffset: 1, opacity: 1 }, { strokeDashoffset: 0, opacity: 1 }], 480, 'cubic-bezier(.45,0,.3,1)'); await w.to(x + 50, y + 28, 480, 'cubic-bezier(.45,0,.3,1)'); const grip = w.$('.snip .grip'); grip.style.opacity = 1; await w.wait(420);
        await over('Text', 400); await w.wait(130); await over('Blur', 170); await w.wait(130); await w.click(); take('Blur'); grip.style.opacity = 0; w.do(opts('Shapes'), fade, 120); w.do(opts('Blur'), come, 240, IN); await w.wait(160);
        /* one click hides a name. How much, and how, stands above */
        await w.to(...w.mid(who), 520); await w.click(); who.classList.add('gone'); await w.wait(420);
        await w.to(...w.mid(knob), 480); await w.press1(); const [a, b] = w.mid(knob); w.do(knob, [{ left: '35%' }, { left: '80%' }], 420, 'ease-in-out'); w.do(knob.parentNode, [{ backgroundSize: '35% 100%,100% 100%' }, { backgroundSize: '80% 100%,100% 100%' }], 420, 'ease-in-out'); who.classList.add('more'); await w.to(a + 0.45 * 170, b, 420, 'cubic-bezier(.42,0,.58,1)'); w.up(); await w.wait(320);
        await pick('Pixels', 480); who.classList.add('px'); w.best(); await w.wait(850);
        await w.to(...w.mid(k('Copy')), 600); await w.click(); k('Copy').textContent = 'Copied'; await w.wait(450);
        for (const e of [set, opts('Blur'), quit, shade]) w.do(e, fade, 180);
        w.to(900, 420, 720);
        await w.do(snip, [{ opacity: 1, transform: big }, { opacity: 1, transform: 'translate(480px,20px) scale(.8)', offset: 0.5 }, { opacity: 1, transform: 'translate(540px,75px) scale(.5)' }], 760, 'cubic-bezier(.5,0,.2,1)');
        w.to(680, 440, 500); w.do(w.add('pill', 'Pasted, and gone from Clips', 'left:733px;top:396px'), [{ opacity: 0, transform: 'translate(4px,14px)' }, { opacity: 1, transform: 'translate(4px,0)' }], 260, IN);
        await w.wait(1900);
      },
    },

    search: {
      tint: 'lavender', time: 10700,
      html: (w) => `<div class="wn doc" style="left:120px;top:36px;width:940px;height:428px;padding:52px 76px"><h2>The stair as a room</h2>${[96, 100, 92, 97, 60, 0, 98, 94, 100, 88].map((n) => `<s style="width:${n}%"></s>`).join('')}</div>
        ${['hill', 'lamp'].map((n) => win(n, [n], 'left:120px;top:36px;width:940px;height:428px;opacity:0;z-index:3')).join('')}
        <div class="find" style="left:140px;top:58px"><div class="fi"><span class="hintt">Search, or type an address</span><span class="typed"></span></div>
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
        await w.wait(300); await press(); come(); await w.wait(850);
        for (const n of last ? ['soup', 'hill'] : []) { await up(last); await w.wait(120); await down(last); for (const e of cards.children) e.classList.toggle('lit', e.dataset.p === n); await w.wait(520); }
        if (last) { release(); await w.wait(120); leave(); await open('hill'); await w.wait(1000); await press(); release(); for (const e of cards.children) e.classList.remove('lit'); come(); await w.wait(450); }
        /* or a few letters do */
        hint.style.display = 'none'; w.do(cards, [{ opacity: 1 }, { opacity: 0 }], 120); w.$('.hits').style.opacity = 1; await w.type(typed, 'red lamp', 85);
        rows.forEach((r, i) => w.do(r, [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], 220, IN, i * 50)); w.best(); await w.wait(1100);
        w.do(rows[0], [{ opacity: 1, transform: 'none' }, { opacity: 1, transform: 'scale(.98)' }, { opacity: 1, transform: 'none' }], 160); await w.wait(160); leave(); await open('lamp'); await w.wait(1200);
      },
    },

    move: {
      tint: 'mint', time: 7900,
      html: (w) => `<div class="halo" style="left:230px;top:240px"></div>${puck(w, 'left:230px;top:240px;width:124px;height:124px;z-index:3', 'solo')}<div class="orb old"><i style="background:#fff;color:#2f6bff">${ic(RI.globe[1])}</i><span>Old browser</span></div>
        ${[['University', 'cap', '#f7c62f', '#161616'], ['Travel', 'plane', '#ec5fa0'], ['Recipes', 'food', '#2f6bff'], ['Music', 'music', '#8e6bf2'], ['Films', 'film', '#e5484d'], ['Shopping', 'cart', '#ff8a3d', '#161616']].map(([n, i, c, k = '#fff']) => `<div class="orb new" style="opacity:0"><i style="background:${c};color:${k}">${ic((RI[i] || RI.star)[1])}</i><span>${n}</span></div>`).join('')}
        <div class="pill" style="left:690px;top:404px">42 saved sites and your history came along</div>`,
      async play(w) {
        const old = w.$('.old'), pk = w.$('.pk'), halo = w.$('.halo'), at = [[470, 90], [470, 250], [470, 410], [680, 130], [680, 300], [890, 215]], from = [830, 230], hub = [230, 240], T = ([x, y], s = 1, r = 0) => `translate(${x}px,${y}px) scale(${s}) rotate(${r}deg)`;
        await w.do(old, [{ opacity: 0, transform: T(from, 0.6) }, { opacity: 1, transform: T(from) }], 360, POP); w.mouse(960, 400); await w.wait(350);
        await w.to(838, 240, 560); await w.press1();
        w.do(old, [{ transform: T(from) }, { transform: T([590, 200], 1.08, -12), offset: 0.5 }, { transform: T(hub, 1.05) }], 1000, 'cubic-bezier(.45,0,.3,1)'); w.do(halo, [{ opacity: 0, transform: 'scale(.7)' }, { opacity: 1, transform: 'none' }], 300, POP, 520); await w.to(238, 250, 1000, 'cubic-bezier(.45,0,.3,1)');
        w.do(old, [{ opacity: 1, transform: T(hub, 1.05) }, { opacity: 0, transform: T(hub, 0.1) }], 170, OUT); w.do(halo, [{ opacity: 1 }, { opacity: 0 }], 260);
        await w.do(pk, [{ transform: 'none' }, { transform: 'scale(1.3,.74)' }, { transform: 'scale(.84,1.22)' }, { transform: 'scale(1.12,.93)' }, { transform: 'none' }], 520, 'ease-out'); w.to(330, 420, 500);
        await Promise.all(w.$$('.new').map((e, i) => w.do(e, [{ opacity: 0, transform: T(hub, 0.15) }, { opacity: 1, transform: T([(hub[0] + at[i][0]) / 2, (hub[1] + at[i][1]) / 2 - 34], 1.15, -12), offset: 0.5 }, { opacity: 1, transform: T(at[i]) }], 640, 'cubic-bezier(.35,.1,.3,1.12)', i * 80)));
        w.do(w.$('.pill'), [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], 260, IN);
        w.best(); await w.wait(3000);
      },
    },

    close: {
      tint: 'pink', time: 7900,
      html: (w) => `${[['house', 60, 50], ['soup', 60, 268], ['lamp', 780, 50], ['hill', 780, 268]].map(([n, x, y]) => win(n, [n], `left:${x}px;top:${y}px;width:340px;height:200px`)).join('')}<div class="hub" style="position:absolute;left:590px;top:250px;z-index:6">${puck(w, 'left:0;top:0;width:150px;height:150px', 'solo')}<div class="dots">${[-1.5, -0.5, 0.5, 1.5].map((n) => `<b style="rotate:${90 + n * 14}deg"></b>`).join('')}</div></div><div class="pill" style="left:414px;top:392px">All 4 pages are closed<em>Undo</em></div>`,
      async play(w) {
        const hub = w.$('.hub'), wins = w.$$('.wn'), dots = w.$$('.dots b');
        wins.forEach((e, i) => { w.do(e, [{ opacity: 0, transform: 'scale(.9)' }, { opacity: 1, transform: 'none' }], 320, IN, 200 + i * 420); w.do(dots[i], [{ opacity: 0, scale: 0.8 }, { opacity: 1, scale: 1 }], 260, POP, 380 + i * 420); });
        w.mouse(700, 420); w.best(); await w.wait(2500);
        await w.to(600, 262, 560); await w.press1();
        const shake = [0, -46, 44, -46, 42, -30, 0].map((x) => ({ transform: `translateX(${x}px) rotate(${x / 6}deg)` })); w.do(hub, shake, 900, 'ease-in-out'); w.shake(900); await w.wait(560);
        wins.forEach((e, i) => { const l = i < 2 ? -1 : 1, u = i % 2 ? 1 : -1; w.do(e, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translate(${l * 420}px,${u * 210}px) rotate(${l * u * 24}deg) scale(.7)` }], 520, 'cubic-bezier(.4,0,.8,.4)', i * 50); });
        dots.forEach((e, i) => w.do(e, [{ opacity: 1, scale: 1 }, { opacity: 0, scale: 1.8 }], 280, OUT, i * 40)); await w.wait(560); w.up(); w.to(760, 330, 600);
        w.do(w.$('.pill'), [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], 260, IN); await w.wait(2700);
      },
    },
  };
})();
