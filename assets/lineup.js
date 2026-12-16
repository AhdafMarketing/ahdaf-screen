// «تشكيلة أهداف»: the team in its 4-3-2-1 on a purple pitch, with the time as the match clock and the date as the score.
// The people (pictures, names, titles) come from assets/lineup/people.bin. This site is public, so that file is locked
// (AES-GCM) with a key made from the board's own address: only a screen opened with the TV link can show them.
import { now, D, weekday, hijriParts, gregParts, clock } from './common.js';
const FILE = 'assets/lineup/people.bin';

// the order of people.bin: goalkeeper, the four, the three, the two, the striker, then the names under the bench
const SPOTS = [[158, 380], [600, 106], [392, 262], [392, 502], [600, 630], [850, 114], [850, 366], [850, 618], [1130, 232], [1130, 540], [1490, 390],
  [1570, 1011], [1400, 1011], [1230, 1011]];
const NET = [[0, 2], [0, 3], [1, 2], [2, 3], [3, 4], [1, 5], [2, 5], [2, 6], [3, 6], [3, 7], [4, 7], [5, 6], [6, 7], [5, 8], [6, 8], [6, 9], [7, 9], [8, 9], [8, 10], [9, 10]];
const OX = 66, GX = 1820, CY = 393, GOAL = [1838, 393];
const PASS = 620, REST = 4200; // one pass, and the calm between two attacks

async function unlock(topic) {
  const r = await fetch(FILE);
  if (!r.ok) throw new Error('people ' + r.status);
  const buf = await r.arrayBuffer();
  const raw = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('ahdafscr-lineup:' + topic));
  const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
  const out = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: buf.slice(0, 12) }, key, buf.slice(12));
  // [length of the list][the list: [{ n: name, t: title, r: radius, size }]][the pictures, one after the other]
  const n = new DataView(out).getUint32(0);
  let at = 4 + n;
  return JSON.parse(new TextDecoder().decode(new Uint8Array(out, 4, n))).map((p) => ({ ...p, src: URL.createObjectURL(new Blob([out.slice(at, at += p.size)], { type: 'image/webp' })) }));
}

function goal(x, s) { // the posts and the net, seen from above
  const w = 90, d = 60 * s; let net = '';
  for (let i = 0; i <= 18; i++) { const y = CY - w + i * 10; net += `M${x} ${y}L${x + d} ${y + (i * 10 < w ? 1 : -1) * 7 * Math.abs(w - i * 10) / w}`; }
  for (let j = 1; j < 7; j++) net += `M${x + j * 9 * s} ${CY - w + j}V${CY + w - j}`;
  const frame = `M${x} ${CY - w}L${x + d} ${CY - w + 6.5}V${CY + w - 6.5}L${x} ${CY + w}`;
  return `<path d="${frame}Z" fill="#fff" opacity=".1"/><path d="${net}" stroke-width="1.3" opacity=".85"/><path d="${frame}" stroke-width="4" stroke-linejoin="round"/><path d="M${x} ${CY - w - 4}V${CY + w + 4}" stroke-width="10" stroke-linecap="round"/>`;
}

export function lineupPage(view) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const q = (s) => view.querySelector(s);
  let spots = [], live = [], timer = 0, clockT = 0, on = false, day = '', frames = 0, since = 0;
  const run = (el, kf, opt) => { const a = el.animate(kf, opt); live.push(a); a.onfinish = () => { live = live.filter((x) => x !== a); }; return a; };

  /* the match clock: every digit has its own place, so nothing moves but the digit that changed */
  function digits(box, text) {
    if (box.children.length !== text.length) box.innerHTML = [...text].map((c) => `<span class="${c === ':' ? 'co' : 'dg'}"><b></b></span>`).join('');
    [...text].forEach((c, i) => {
      const b = box.children[i].firstChild;
      if (b.textContent === c) return;
      const first = !b.textContent;
      b.textContent = c;
      if (!first && !still && on) run(b, [{ transform: 'translateY(-30%)', opacity: .3 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' });
    });
  }
  function tick() {
    const n = now(), c = clock(`${String(n.h).padStart(2, '0')}:${String(n.m).padStart(2, '0')}`);
    digits(q('.sb-hm'), c.hm);
    digits(q('.sb-ss'), String(n.sec).padStart(2, '0'));
    q('.sb-ap').textContent = c.ap;
    q('.sb-bar i').style.transform = `scaleX(${(n.sec + 1) / 60})`;
    if (n.date !== day) { // the date as a score: one month against the other
      day = n.date;
      const g = gregParts(day), h = hijriParts(day);
      q('.sb-day').textContent = weekday(day);
      for (const [s, p] of [['.sb-g', g], ['.sb-h', h]]) {
        q(s).hidden = !p;
        if (!p) continue;
        q(s + ' b').textContent = p.day; q(s + ' .mo').textContent = p.month; q(s + ' .yr').textContent = p.year;
        const mo = q(s + ' .mo'); let f = 28; mo.style.fontSize = f + 'px';
        while (mo.scrollWidth > mo.clientWidth && f > 17) mo.style.fontSize = --f + 'px';
      }
    }
    clearTimeout(clockT);
    if (on) clockT = setTimeout(tick, 1005 - (Date.now() % 1000));
  }

  /* an attack: a light goes from the goalkeeper through the team to the striker, and into the net */
  function attack() {
    if (!on) return;
    const pick = (a) => a[Math.floor(Math.random() * a.length)];
    const path = [0]; let at = 0;
    while (at !== 10) { at = pick(NET.filter(([a, b]) => a === at && SPOTS[b][0] > SPOTS[a][0]).map((e) => e[1])); path.push(at); }
    const pts = [...path.map((i) => SPOTS[i]), GOAL], light = q('.lu-light');
    pts.slice(1).forEach((to, i) => {
      const [x, y] = pts[i], dx = to[0] - x, dy = to[1] - y, a = Math.atan2(dy, dx);
      const put = (k) => `translate(${x + dx * k}px,${y + dy * k}px) rotate(${a}rad)`;
      run(light, [{ transform: put(0), opacity: 0 }, { transform: put(.2), opacity: 1, offset: .2 }, { transform: put(.8), opacity: 1, offset: .8 }, { transform: put(1), opacity: 0 }],
        { duration: PASS, delay: i * PASS, easing: 'linear' });
      const halo = i < path.length - 1 ? spots[path[i + 1]].querySelector('.halo') : q('.lu-net');
      run(halo, [{ transform: 'scale(1)', opacity: .95 }, { transform: 'scale(1.42)', opacity: 0 }], { duration: 900, delay: (i + 1) * PASS - 60, easing: 'ease-out' });
    });
    timer = setTimeout(attack, pts.length * PASS + REST);
  }
  const count = (t) => { if (!on) return; since ||= t; frames++; me.fps = Math.round(frames * 1000 / Math.max(1, t - since)); requestAnimationFrame(count); };

  const me = {
    ready: false, fps: null, people: 0,
    async load(topic) {
      const art = [...view.querySelectorAll('.lu-pitch, .lu-bench')];
      for (const i of art) if (i.complete && !i.naturalWidth) i.src = i.getAttribute('src'); // didn't arrive last time
      const people = await unlock(topic);
      const imgs = people.map((p) => p.r && Object.assign(new Image(), { alt: '', src: p.src }));
      await Promise.all([...art, ...imgs].map((i) => i && i.decode()));
      q('.lu-lines').innerHTML = `<g stroke-width="3.5" stroke-dasharray="1.5 10" stroke-linecap="round" opacity=".9"><path d="${NET.map(([a, b]) => `M${SPOTS[a]}L${SPOTS[b]}`).join('')}"/></g>${goal(OX, -1)}${goal(GX, 1)}`;
      const box = q('.lu-team');
      box.textContent = '';
      spots = people.map((p, i) => {
        const el = document.createElement('div'), [x, y] = SPOTS[i], w = p.r * 2.6;
        el.className = 'pl ' + (p.r > 110 ? 'l1' : p.r > 90 ? 'l2' : p.r > 80 ? 'l3' : p.r ? 'l4' : 'l5') + (i ? '' : ' gk');
        el.style.cssText = `left:${x}px;top:${y}px`;
        el.innerHTML = (p.r ? `<i class="halo" style="inset:${-p.r - 6}px"></i><i class="sh" style="inset:${-p.r * 1.3}px"></i>` : '') + `<div class="pt" style="top:${p.r && p.r - 17}px"><b></b><span></span></div>`;
        el.querySelector('b').textContent = p.n; el.querySelector('span').textContent = p.t;
        if (p.r) { imgs[i].style.cssText = `left:${-w / 2}px;top:${-w / 2}px;width:${w}px;height:${w}px`; el.querySelector('.sh').after(imgs[i]); }
        box.append(el);
        return el;
      });
      me.people = people.length; me.ready = true;
    },
    start() {
      me.stop();
      on = true; tick();
      if (still || !me.ready) return;
      const late = [0, 1, 1, 1, 1, 2, 2, 2, 3, 3, 4, 5, 5, 5];
      spots.forEach((el, i) => run(el, [{ transform: 'translateY(-46px) scale(.7)', opacity: 0 }, { transform: 'translateY(5px) scale(1.04)', opacity: 1, offset: .7 }, { transform: 'none', opacity: 1 }],
        { duration: 620, delay: 250 + late[i] * 190 + (i % 4) * 45, easing: 'ease-out', fill: 'backwards' }));
      run(q('.sb'), [{ transform: 'translateX(120px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 700, delay: 100, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' });
      run(q('.lu-bench'), [{ transform: 'translateY(40px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 700, delay: 850, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' });
      timer = setTimeout(attack, 2600);
      frames = since = 0; requestAnimationFrame(count);
    },
    stop() { on = false; clearTimeout(timer); clearTimeout(clockT); for (const a of live) a.cancel(); live = []; },
  };
  return me;
}
