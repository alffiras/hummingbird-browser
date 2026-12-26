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
  };
  const PAGES = { house: ['House by the sea', 'H', '#1f5f93', '#bfe0f2', '#13324a'], lamp: ['Red lamp', 'L', '#e5484d', '#ffd24a', '#3a2600'], soup: ['Carrot soup', 'S', '#2f6b4f', '#f7efe3', '#3a2a14'], hill: ['Night walks', 'N', '#8fb0ea', '#20335e', '#ffffff'] };
  const tab = (n, on) => { const [name, l, c] = PAGES[n]; return `<span class="tb ${on ? 'on' : ''}" data-tb="${n}">${tag(l, c, n === 'hill' ? '#14213f' : '#fff')}${name}</span>`; };
  const win = (n, tabs, style) => `<div class="wn" data-w="${n}" style="--c:${PAGES[n][3]};--k:${PAGES[n][4]};${style}"><div class="st">${tabs.map((t) => tab(t, t === n)).join('')}</div><div class="bd">${tabs.map((t) => svg(ART[t], t === n ? 'on' : '').replace('<svg', `<svg data-pg="${t}"`)).join('')}</div></div>`;
  const room = (icon, c, k = '#fff') => `<span class="rm" style="--rc:${c};--rk:${k}">${ic(RI[icon][1])}</span>`;
  const puck = (w, style = '', c = '') => `<span class="pk ${c}" style="${style}"><img src="birds/${w.tint}.png" alt=""></span>`;
  const rail = (w, x, y) => `<div class="rail" style="left:${x}px;top:${y}px">${puck(w)}${room('home', '#e8edee', '#161616')}<hr><u style="background:#ec5fa0">M</u><u style="background:#f7c62f;color:#161616">G</u><hr>${ic(I.clip)}${ic(I.note)}</div>`;
  const caps = (chord) => chord.split(' ').map((k) => `<kbd>${k}</kbd>`).join('');
  const IN = 'cubic-bezier(.16,1,.3,1)', POP = 'cubic-bezier(.3,1.5,.5,1)', OUT = 'cubic-bezier(.7,0,.84,0)';

  return {
    pages: {
      tint: 'blue', time: 9800,
      html: (w) => `${rail(w, 44, 62)}${win('house', ['house', 'lamp', 'soup', 'hill'], 'left:146px;top:56px;width:1090px;height:410px')}<div class="peek" style="left:0;top:112px"><div></div><b></b></div>`,
      async play(w) {
        const wn = w.$('.wn'), peek = w.$('.peek'), at = (n) => { const e = w.$(`[data-tb=${n}]`); return 146 + e.offsetLeft + e.offsetWidth / 2; };
        const over = (n) => { for (const e of w.$$('.tb')) e.classList.toggle('at', e.dataset.tb === n); }, look = (n) => { peek.style.left = `${at(n) - 150}px`; peek.firstChild.innerHTML = svg(ART[n]); peek.lastChild.textContent = PAGES[n][0]; };
        const go = (n) => { const [, , , c, k] = PAGES[n]; wn.style.setProperty('--c', c); wn.style.setProperty('--k', k); for (const e of w.$$('.tb')) e.classList.toggle('on', e.dataset.tb === n); for (const e of w.$$('[data-pg]')) e.classList.toggle('on', e.dataset.pg === n); };
        w.mouse(760, 360); await w.wait(700);
        for (const n of ['soup', 'hill', 'lamp']) {
          await w.to(at(n), 84, n === 'soup' ? 800 : 620); over(n); look(n);
          await w.do(peek, [{ opacity: 0, transform: 'translateY(-8px) scale(.94)' }, { opacity: 1, transform: 'none' }], 240, IN);
          w.best(); await w.wait(n === 'soup' ? 900 : 560);
          await w.click(); go(n); w.do(peek, [{ opacity: 1 }, { opacity: 0 }], 120); await w.wait(950); over('');
        }
      },
    },

    notes: {
      tint: 'honey', time: 8800,
      html: () => {
        const small = (n) => svg(ART[n]), C = (id, x, y, h, inside, c = '') => `<div class="cd" data-c="${id}" data-x="${x}" data-y="${y}" style="width:200px;height:${h}px;${c}">${inside}</div>`;
        return `<div class="seekbar">${ic(I.go)}<span class="hintt">A word, a colour, a day</span><span class="typed"></span></div>
          ${C('ask', 56, 128, 108, '<div class="in">Ask about the stairs<small>from House by the sea</small></div>')}${C('cols', 56, 254, 196, '<div style="display:flex;height:132px"><i style="flex:1;background:#1f6fb5"></i><i style="flex:1;background:#bfe0f2"></i><i style="flex:1;background:#d96a4a"></i></div><div class="in"><b>Three colours</b></div>')}
          ${C('house', 273, 128, 212, `<div style="height:128px">${small('house')}</div><div class="in"><b>House by the sea</b><small>4 min read</small></div>`)}${C('list', 273, 358, 124, '<div class="in"><b>Market</b><label>Fennel</label><label>Lemons</label></div>')}
          ${C('less', 490, 128, 146, '<div class="in" style="padding:22px"><b style="font-size:27px;line-height:1.15">Less is more.</b><small style="color:inherit">Mies</small></div>', 'background:#e3d6fb')}${C('lamp', 490, 292, 180, `<div style="height:180px">${small('lamp')}</div>`)}
          ${C('mark', 707, 128, 150, '<div class="in"><mark>The long window looks at the trees we did not cut.</mark><small>marked on a page</small></div>')}${C('soup', 707, 296, 186, `<div style="height:122px">${small('soup')}</div><div class="in"><b>Carrot soup</b></div>`)}
          ${C('hill', 924, 128, 216, `<div style="height:152px">${small('hill')}</div><div class="in"><b>Night walks</b></div>`)}${C('todo', 924, 362, 108, '<div class="in"><b>Friday</b>Send the model photos</div>')}`;
      },
      async play(w) {
        const all = w.$$('.cd'), to = (e, x = +e.dataset.x, y = +e.dataset.y) => `translate(${x}px,${y}px)`, typed = w.$('.typed'), hint = w.$('.hintt'), blue = ['house', 'hill', 'cols'];
        await Promise.all(all.map((e, i) => w.do(e, [{ opacity: 0, transform: `translate(${+e.dataset.x + (590 - e.dataset.x) * 0.25}px,${+e.dataset.y + 190}px) rotate(${i % 2 ? 7 : -7}deg) scale(.8)` }, { opacity: 1, transform: to(e) }], 620, IN, i * 55)));
        await w.wait(1500);
        w.mouse(760, 330); await w.to(330, 78, 700); await w.click();
        hint.style.display = 'none'; await w.type(typed, 'blue', 130); await w.wait(250);
        for (const e of all) if (!blue.includes(e.dataset.c)) w.do(e, [{ opacity: 1, transform: to(e) }, { opacity: 0, transform: `${to(e)} scale(.86)` }], 200, OUT);
        await w.wait(130);
        await Promise.all(blue.map((n, i) => { const e = w.$(`[data-c=${n}]`); return w.do(e, [{ transform: to(e) }, { transform: `translate(${56 + i * 312}px,128px) scale(1.42)` }], 560, 'cubic-bezier(.5,0,.15,1)'); }));
        w.best(); await w.wait(2700);
      },
    },

    clips: {
      tint: 'red', time: 10400,
      html: (w) => {
        const words = '<h2>Your order is here</h2><p>Dear <span class="who">Sara Ahmed</span>, the lamp waits for you<br>at the shop until Friday. Bring the number.</p><p style="margin-top:10px;font-weight:650">Order 2048</p>';
        return `<div class="wn" style="left:70px;top:52px;width:640px;height:412px"><div class="st" style="background:#fff">${tag('S', '#2f6bff').replace('style="', 'style="width:24px;height:24px;border-radius:7px;display:grid;place-items:center;font:650 14px Onest;font-style:normal;')}<b style="margin-left:8px;font-size:17px">Lamp shop</b></div><div class="paper" style="height:362px">${words}<div style="margin-top:28px;height:112px;border-radius:14px;overflow:hidden">${svg(ART.lamp)}</div></div><div class="box"></div></div>
          <div class="wn chat" style="left:800px;top:52px;width:320px;height:412px"><div class="top"><i>O</i>Omar</div><p>Which number was it?</p><div class="say"></div></div>
          <div class="snip" style="left:92px;top:118px;width:540px;height:182px"><div class="paper" style="left:-22px;top:-16px;width:640px">${words}</div></div>
          <div class="set" style="left:132px;top:330px"><u>${ic(I.pen)}</u><u class="lit">${ic(I.colour)}</u><em>Copy</em></div>
          <div class="keys" style="left:260px;top:368px">${w.keys.clip ? caps(w.keys.clip) : ''}</div>`;
      },
      async play(w) {
        const box = w.$('.box'), snip = w.$('.snip'), set = w.$('.set'), keys = w.$('.keys'), who = w.$('.snip .who'), copy = w.$('.set em');
        await w.press(keys); w.mouse(300, 300); await w.to(92, 118, 480);
        box.style.cssText = 'left:22px;top:66px;width:0;height:0;opacity:1';
        w.do(box, [{ width: 0, height: 0 }, { width: '540px', height: '182px' }], 760, 'cubic-bezier(.45,0,.3,1)'); await w.to(632, 300, 760, 'cubic-bezier(.45,0,.3,1)'); await w.wait(160);
        box.style.borderColor = box.style.outlineColor = 'transparent'; w.do(snip, [{ opacity: 1, transform: 'none' }, { opacity: 1, transform: 'translate(-6px,-14px) scale(1.04)' }], 260, POP); w.do(set, [{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], 260, IN); await w.wait(500);
        await w.to(222, 180, 620); await w.click(); who.classList.add('gone'); w.best(); await w.wait(1100);
        await w.to(300, 364, 520); await w.click(); copy.textContent = 'Copied'; await w.wait(650);
        w.do(set, [{ opacity: 1 }, { opacity: 0 }], 140); w.do(box, [{ opacity: 1 }, { opacity: 0 }], 200); w.to(960, 420, 720);
        await w.do(snip, [{ transform: 'translate(-6px,-14px) scale(1.04)' }, { transform: 'translate(360px,-24px) scale(.72)', offset: 0.5 }, { transform: 'translate(605px,75px) scale(.5)' }], 760, 'cubic-bezier(.5,0,.2,1)');
        const pill = w.add('pill', 'Pasted, and gone from Clips', 'left:798px;top:396px;transform:translate(4px,0)'); w.to(740, 440, 500); w.do(pill, [{ opacity: 0, transform: 'translate(4px,14px)' }, { opacity: 1, transform: 'translate(4px,0)' }], 260, IN);
        await w.wait(2300);
      },
    },

    search: {
      tint: 'lavender', time: 8600,
      html: (w) => `<div class="wn doc" style="left:180px;top:48px;width:820px;height:418px;padding:52px 76px"><h2>The stair as a room</h2>${[96, 100, 92, 97, 60, 0, 98, 94, 100, 88].map((n) => `<s style="width:${n}%"></s>`).join('')}</div>
        ${puck(w, 'left:92px;top:104px;width:84px;height:84px', 'solo')}
        <div class="find" style="left:50px;top:62px"><div class="fh">${puck(w)}<div class="fi"><span class="typed"></span><span class="bar_"></span></div></div>
          <div class="row lit"><i style="background:#ffd24a;color:#3a2600">L</i><span>Red lamp<small>Open in Home</small></span></div><div class="row"><i style="background:rgb(255 255 255/.16)">${ic(I.go)}</i><span>red lamp<small>Search with Google</small></span></div><div class="row"><i style="background:rgb(255 255 255/.16)">${ic(I.go)}</i><span>red lamp for a desk<small>Search with Google</small></span></div></div>
        <div class="keys" style="left:500px;top:352px">${w.keys.seek ? caps(w.keys.seek) : ''}</div>${win('lamp', ['lamp'], 'left:180px;top:48px;width:1060px;height:418px;opacity:0;z-index:6')}`,
      async play(w) {
        const find = w.$('.find'), rows = w.$$('.row'), lamp = w.$('[data-w=lamp]');
        await w.wait(500); await w.press(w.$('.keys'), true);
        await w.do(find, [{ opacity: 0, transform: 'scale(.16)', borderRadius: '260px' }, { opacity: 1, transform: 'scale(.16)', borderRadius: '260px', offset: 0.1 }, { opacity: 1, transform: 'none', borderRadius: '38px' }], 420, IN);
        await w.wait(250); await w.type(w.$('.typed'), 'red lamp', 95);
        rows.forEach((r, i) => w.do(r, [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], 240, IN, i * 50));
        w.best(); await w.wait(1700);
        w.do(rows[0], [{ opacity: 1, transform: 'none' }, { opacity: 1, transform: 'scale(.97)' }, { opacity: 1, transform: 'none' }], 180); await w.wait(180);
        w.do(find, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.3)' }], 200, OUT);
        await w.do(lamp, [{ opacity: 0, transform: 'translateX(60px) scale(.96)' }, { opacity: 1, transform: 'none' }], 420, IN); await w.wait(1900);
      },
    },

    move: {
      tint: 'mint', time: 8100,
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
      tint: 'pink', time: 8100,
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
