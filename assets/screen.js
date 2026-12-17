import { Store, ls, esc, okTopic, now, addDays, toMin, clock, fmtT, weekday, dayMonth, fullDate, hijri, dayLabel,
  durText, countText, endMin, byTime, typeOf, typeName, pairListen, DEPS, depName, isTask, isSched, taskVisible, taskText, eomPhoto, eomText, attPhoto, attText, quoteOf, themeNow,
  verify, attVideo, attPick, attPhotos, fileHashes, fileOf, fileIn, PICS, PIC_SECS, picStep, freshPos, videoDB, videoPeerId, VSLOTS, PAGES_MT, readPages, pagePic, docStep, SITE_ZOOM, sha256hex, reach, pushVideo, mediaToken, mediaGet } from './common.js?v=20261217-141113';
import { lineupPage } from './lineup.js?v=20261217-141113';
import { castView } from './cast.js?v=20261217-141113';

const $ = (id) => document.getElementById(id);
const stage = $('stage');
const ICON = {
  pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>',
  team: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.2"/><path d="M3 19.5c.6-3.3 3-5.2 6-5.2s5.4 1.9 6 5.2"/><path d="M16 5.2a3 3 0 0 1 0 5.6M18 14.6c1.6.7 2.6 2.4 3 4.9"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12.5l5 5L20 6.5"/></svg>',
  tasks: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6h11M9 12h11M9 18h11"/><path d="M3.5 6l1.2 1.2L7 5M3.5 12l1.2 1.2L7 11M3.5 18l1.2 1.2L7 17"/></svg>',
  cal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>',
  snd: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11"/></svg>',
  mute: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/></svg>',
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg>',
};
const FIT = 6; // tasks a department column should always have room for
const TASK_SIZES = [22, 20.5, 19, 17.5, 16];
const ROTATE = 30e3; // each page stays 30 seconds

/* ---------- fit the 1920×1080 board to any screen ---------- */
function fit() {
  const s = Math.min(innerWidth / 1920, innerHeight / 1080);
  stage.style.transform = `translate(${(innerWidth - 1920 * s) / 2}px, ${(innerHeight - 1080 * s) / 2}px) scale(${s})`;
}
addEventListener('resize', fit);
fit();

/* ---------- which board: #t=… in the link, else the one paired before ---------- */
function readTopic() {
  const t = new URLSearchParams(location.hash.slice(1)).get('t');
  if (okTopic(t)) { ls.set('scr:topic', t); return t; }
  const saved = ls.get('scr:topic');
  return okTopic(saved) ? saved : null;
}

/* ---------- clock ---------- */
let lastMin = -1;
function tick() {
  const n = now();
  const c = clock(`${String(n.h).padStart(2, '0')}:${String(n.m).padStart(2, '0')}`);
  $('hm').textContent = c.hm;
  $('ap').textContent = c.ap;
  $('dname').textContent = weekday(n.date);
  $('gdate').textContent = fullDate(n.date);
  $('hdate').textContent = hijri(n.date);
  if (n.min !== lastMin || n.sec % 20 === 0) { lastMin = n.min; draw(); }
  if (store) {
    if (page) { if (Date.now() >= pageUntil) closePage(); }
    else if (Date.now() >= nextSwitch) setView(view === 'tasks' ? 'sched' : 'tasks', true);
  }
  // fresh page once a night so updates to the screen itself arrive
  if (n.h === 4 && n.m === 0 && performance.now() > 120e3 && !cast.on) location.reload();
}

/* ---------- board ---------- */
let store = null;

function meta(it) {
  const out = [];
  if (it.pl) out.push(`<span>${ICON.pin}${esc(it.pl)}</span>`);
  if (it.w) out.push(`<span>${ICON.team}${esc(it.w)}</span>`);
  return out.length ? `<div class="hero-meta">${out.join('')}</div>` : '';
}
const tag = (it) => `<span class="tag" style="--c:${typeOf(it.k).c}">${esc(typeName(it))}</span>`;
const timeBig = (t) => { const c = clock(t); return `<bdi class="hm">${c.hm}</bdi><span class="ap">${c.ap}</span>`; };

/* ---------- two pages on one screen: the schedule and the tasks board ---------- */
let view = new URLSearchParams(location.hash.slice(1)).get('v') === 'tasks' ? 'tasks' : 'sched';
let nextSwitch = 0;
function setView(v, anim) {
  view = v;
  nextSwitch = Date.now() + ROTATE;
  const p = new URLSearchParams(location.hash.slice(1));
  if (v === 'tasks') p.set('v', 'tasks'); else p.delete('v');
  history.replaceState(null, '', location.pathname + location.search + (p.toString() ? '#' + p : '')); // survives a reload
  $('vSched').hidden = v !== 'sched';
  $('vTasks').hidden = v !== 'tasks';
  stage.classList.toggle('on-sched', v === 'sched'); // Riyadh is behind this page only
  $('what').textContent = v === 'tasks' ? 'آخر المهام' : 'جدول الفريق';
  // the pill fills up over the 30 seconds, then the other page comes in
  $('switch').innerHTML = `<i class="prog" style="--secs:${ROTATE / 1000}s"></i>` + (v === 'tasks' ? `${ICON.cal}<span>الجدول من هنا</span>` : `${ICON.tasks}<span>المهام من هنا</span>`);
  if (anim) { const el = $(v === 'tasks' ? 'vTasks' : 'vSched'); el.classList.remove('in'); void el.offsetWidth; el.classList.add('in'); }
  draw();
}
$('switch').addEventListener('click', () => setView(view === 'tasks' ? 'sched' : 'tasks', true));
function draw() {
  applyTheme();
  if (!store) return;
  showEom(); showAtt(); showQuote(); showEomPage(); showAttPage();
  (view === 'tasks' ? renderTasks : render)();
}

/* ---------- داكن / عادي, chosen in the panel ---------- */
let themeShown;
function applyTheme() {
  const th = themeNow(store);
  if (th === themeShown) return;
  themeShown = th;
  document.documentElement.dataset.theme = th;
  document.querySelector('meta[name=theme-color]').content = th === 'light' ? '#F2ECFA' : '#0B0320';
  lines.color(th);
}

/* ---------- the brand lines in the background, always slowly moving ---------- */
const lines = (() => {
  const cv = $('bg'), g = cv.getContext && cv.getContext('2d');
  const W = 1920, H = 1080;
  let k = 0, rgb = '198,160,255', amp = 1, last = -1e9;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // two ribbons of thin lines; each ribbon twists (lines fan out and close up) as it drifts
  const RIBBONS = [
    { n: 18, y: 720, a1: 110, a2: 50, spread: 200, alpha: 1 },
    { n: 10, y: 250, a1: 80, a2: 34, spread: 120, alpha: .55 },
  ];
  function size() {
    const s = Math.min(innerWidth / W, innerHeight / H) * (devicePixelRatio || 1);
    const nk = Math.max(.6, Math.min(1.5, s));
    if (Math.abs(nk - k) > .01) { k = nk; cv.width = Math.round(W * k); cv.height = Math.round(H * k); }
  }
  function paint(t) {
    g.setTransform(k, 0, 0, k, 0, 0);
    g.clearRect(0, 0, W, H);
    g.lineWidth = 1.6;
    g.lineJoin = 'round';
    RIBBONS.forEach((r, ri) => {
      const ph = ri * 2.1;
      for (let i = 0; i < r.n; i++) {
        const f = i / (r.n - 1);
        g.strokeStyle = `rgba(${rgb},${((0.05 + 0.15 * f) * r.alpha * amp).toFixed(3)})`;
        g.beginPath();
        for (let x = -60; x <= W + 60; x += 20) {
          const c = r.y + r.a1 * Math.sin(x * 0.0021 + t * 0.2 + ph) + r.a2 * Math.sin(x * 0.0057 - t * 0.27 + 1.3 + ph);
          const spread = r.spread * Math.sin(x * 0.0016 - t * 0.15 + 0.6 + ph) + 40;
          const y = c + (f - 0.5) * spread + 12 * Math.sin(x * 0.011 + t * 0.5 + f * 3);
          if (x === -60) g.moveTo(x, y); else g.lineTo(x, y);
        }
        g.stroke();
      }
    });
  }
  function frame(ts) {
    requestAnimationFrame(frame);
    if (document.hidden || page === 'fix' || page === 'cast' || ts - last < 33) return; // ~30 fps is plenty for slow lines; the pitch covers them
    last = ts;
    paint(ts / 1000);
  }
  if (g) { size(); addEventListener('resize', () => { size(); if (still) paint(0); }); if (still) paint(0); else requestAnimationFrame(frame); }
  return { color(th) { rgb = th === 'light' ? '76,1,146' : '198,160,255'; amp = th === 'light' ? .8 : 1; if (g && still) paint(0); } };
})();

/* ---------- full pages over the board: employee of the month (photo click) and «المرفق» (corner button) ---------- */
// the employee page goes back to the board after 30 seconds; «المرفق» and «شاشة ثابتة» stay put until someone presses «رجوع»
// (they are kept in the link as p=att / p=fix, so they are still there after the nightly reload)
let page = null, pageUntil = 0, eomPageKey, attPageKey;
let wantAtt = new URLSearchParams(location.hash.slice(1)).get('p') === 'att';
const PAGES = { eom: { el: 'eomPage', back: 'eomBack', show: () => showEomPage() }, att: { el: 'attPage', back: 'attBack', show: () => showAttPage() },
  fix: { el: 'fixPage', back: 'fixBack', show: () => lineup.start() }, cast: { el: 'castPage', back: 'castBack', show: () => {} } };
let under = null; // what the laptop's screen came over: it comes back when the laptop is done
function pageInLink(p) {
  const q = new URLSearchParams(location.hash.slice(1));
  if (p) q.set('p', p); else q.delete('p');
  history.replaceState(null, '', location.pathname + location.search + (q.toString() ? '#' + q : ''));
}
function openPage(p) {
  if (!store || page || (p === 'att' && !hasAtt())) return;
  if (p === 'att' && leaving()) return; // a site that only opens by itself: the TV goes there instead
  page = p;
  const fixed = p !== 'eom';
  pageUntil = fixed ? Infinity : Date.now() + ROTATE;
  eomPageKey = attPageKey = null;
  stage.classList.add('page-on');
  $(PAGES[p].el).hidden = false;
  $(PAGES[p].back).innerHTML = (fixed ? '' : `<i class="prog" style="--secs:${ROTATE / 1000}s"></i>`) + `${ICON.back}<span>رجوع</span>`;
  if (fixed) pageInLink(p === 'cast' ? under : p); // the laptop's screen can't survive a reload; what was under it can
  PAGES[p].show();
  if (fixed) showCtl();
  tellRemotes();
}
function closePage() {
  if (!page) return;
  $(PAGES[page].el).hidden = true;
  if (page !== 'eom') { pageInLink(null); clearTimeout(ctlT); $(PAGES[page].el).classList.remove('ctl'); }
  if (page === 'att') { stopVid(); closeSite(); }
  if (page === 'fix') lineup.stop();
  const was = page;
  page = null;
  if (was === 'cast') cast.stop('tv');
  stage.classList.remove('page-on');
  setView(view, true);
  tellRemotes();
}
// the laptop's screen goes over whatever is open, and leaves it as it was
function openCast() {
  if (page === 'cast') return showCtl();
  const u = page === 'att' || page === 'fix' ? page : null;
  closePage();
  under = u;
  openPage('cast');
}
function leaveCast() {
  if (page !== 'cast') return;
  const u = under;
  under = null;
  closePage();
  if (u) openPage(u);
}
$('castBack').addEventListener('click', leaveCast);
$('castPage').addEventListener('pointerdown', showCtl);
$('eomBtn').addEventListener('click', () => openPage('eom'));
$('eomBtn').addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') openPage('eom'); });
$('attBtn').addEventListener('click', () => openPage('att'));
$('eomBack').addEventListener('click', closePage);
$('attBack').addEventListener('click', closePage);
$('fixBtn').addEventListener('click', () => openPage('fix'));
$('fixBack').addEventListener('click', closePage);
addEventListener('keydown', (e) => {
  if (e.key === 'Escape') return page === 'cast' ? leaveCast() : closePage();
  if (page !== 'att' && page !== 'fix' && page !== 'cast') return;
  showCtl();
  if (page !== 'att') return;
  // pages of a file from the TV's own remote or a keyboard (Arabic order: left is forward)
  if (!doc || !$('attPage').classList.contains('doc')) return;
  const dir = { ArrowLeft: 1, ArrowDown: 1, PageDown: 1, ArrowRight: -1, ArrowUp: -1, PageUp: -1 }[e.key];
  if (dir) { e.preventDefault(); stepDoc(dir); }
});
// over a video, «رجوع» and the sound button only come up for a few seconds after a tap (or a key on the remote)
let ctlT;
function showCtl() {
  if (!page) return;
  const pg = $(PAGES[page].el);
  pg.classList.add('ctl');
  clearTimeout(ctlT);
  ctlT = setTimeout(() => pg.classList.remove('ctl'), 4000);
}
$('attPage').addEventListener('pointerdown', showCtl);
$('fixPage').addEventListener('pointerdown', showCtl);

function showEomPage() {
  if (page !== 'eom') return;
  const src = eomPhoto(store), t = eomText(store) || {};
  const key = [src ? src.length + src.slice(-32) : '', t.nm, t.msg].join('|');
  if (key === eomPageKey) return;
  eomPageKey = key;
  $('eomBig').hidden = !src;
  $('eomBigMark').hidden = !!src;
  if (src) $('eomBig').src = src;
  const nm = $('eomName'), msg = $('eomMsg');
  nm.textContent = t.nm || 'الاسم وكلمة التحفيز تنضاف من لوحة التحكم';
  nm.classList.toggle('empty', !t.nm);
  msg.textContent = t.msg || '';
  msg.hidden = !t.msg;
  document.querySelector('.eomp-rule').hidden = !t.msg;
  // big name, smaller only if it has to be; then the message
  const box = document.querySelector('.eomp-in'), tx = $('eomTx');
  const over = () => tx.scrollHeight > box.clientHeight + 1 || nm.scrollHeight > nm.clientHeight + 2 || msg.scrollHeight > msg.clientHeight + 2;
  let a = t.nm ? 150 : 40, b = 46;
  const set = () => { nm.style.fontSize = a + 'px'; msg.style.fontSize = b + 'px'; };
  set();
  while (over() && t.nm && a > 96) { a -= 6; set(); }
  while (over() && b > 30) { b -= 2; set(); }
}

let quoteShown;
function showQuote() {
  const q = quoteOf(store);
  const key = q.q + '|' + (q.by || '');
  if (key === quoteShown) return;
  const first = quoteShown === undefined;
  quoteShown = key;
  const p = $('qt');
  p.textContent = '«' + q.q + '»';
  if (!first) { p.classList.remove('in'); void p.offsetWidth; p.classList.add('in'); }
  if (q.by) { const by = document.createElement('span'); by.className = 'by'; by.textContent = '  — ' + q.by; p.append(' ', by); }
  // longer sayings get a smaller size so they still fit in two lines
  let size = 29;
  p.style.fontSize = size + 'px';
  while (p.scrollHeight > p.clientHeight + 2 && size > 18) { size -= 2; p.style.fontSize = size + 'px'; }
}

/* employee of the month: round photo top right, «موظف الشهر» fixed under it */
let eomShown;
function showEom() {
  const src = eomPhoto(store);
  if (src === eomShown) return;
  eomShown = src;
  $('eomImg').hidden = !src;
  $('eomMark').hidden = !!src;
  if (src) $('eomImg').src = src;
}

/* «المرفق»: a button at the bottom right, only when something is attached */
// (while the page is open it stays open when the next file or video is still on its way here)
const hasAtt = () => !!store && (!!vid || !!attPick(store) || !!attPhoto(store) || !!attText(store) || (page === 'att' && !!attVideo(store)));
function showAtt() {
  const on = hasAtt();
  $('attBtn').hidden = !on;
  stage.classList.toggle('has-att', on);
  if (!on && page === 'att') closePage();
  // it was open before a reload: open it again as soon as its content is here
  if (on && wantAtt && !page) { wantAtt = false; openPage('att'); }
}

// the page it opens: the photo in its own shape (a little bigger than the employee photo), the title and the words beside it
const ATT_W = 640, ATT_H = 680;
function showAttPage() {
  if (page !== 'att') return;
  const pick = attPick(store);
  if (pick && pick.k === 'link' && leaving()) return;
  const ph = attPhoto(store);
  let t = attText(store) || {};
  // a file or link picked in the panel comes first, then a video saved here, then the photo and words
  const mode = pick ? (pick.k === 'link' ? 'link' : doc && doc.hs === pick.r ? 'doc' : 'wait') : vid ? 'vid' : ph || t.ti || t.msg ? 'std' : 'wait';
  const key = [mode, pick ? pick.r + (pick.it.u || '') : '', vid ? vid.hs : '', ph ? ph.src.length + ph.src.slice(-32) : '', t.ti, t.msg].join('|');
  if (key === attPageKey) return;
  attPageKey = key;
  for (const m of ['vid', 'doc', 'link']) $('attPage').classList.toggle(m, m === mode);
  $('attPage').classList.toggle('pics', mode === 'doc' && pick.k === 'pics');
  $('attSnd').hidden = mode !== 'vid';
  $('docNav').hidden = mode !== 'doc';
  if (mode !== 'link') closeSite();
  if (mode !== 'doc') docAt = '';
  if (mode === 'vid') return playVid();
  stopVid();
  if (mode === 'link') return showSite(pick.it);
  if (mode === 'doc') return showDoc();
  if (mode === 'wait') t = { ti: pick ? pick.it.nm : 'المرفق', msg: 'في الطريق للشاشة، لحظات ويطلع' };
  const inn = $('attIn'), tx = $('attTx'), ti = $('attTi'), msg = $('attMsg'), img = $('attBig');
  const pic = mode === 'std' && ph;
  $('attPh').hidden = !pic;
  tx.hidden = !t.ti && !t.msg;
  inn.classList.toggle('solo', !pic || tx.hidden);
  if (pic) {
    img.src = ph.src;
    const s = Math.min(ATT_W / ph.w, ATT_H / ph.h);
    img.style.width = Math.round(ph.w * s) + 'px';
    img.style.height = Math.round(ph.h * s) + 'px';
  }
  ti.textContent = t.ti || ''; ti.hidden = !t.ti;
  msg.textContent = t.msg || ''; msg.hidden = !t.msg;
  $('attRule').hidden = !(t.ti && t.msg);
  // big title, smaller only if it has to be; then the words. Nothing is cut off.
  const over = () => tx.scrollHeight > inn.clientHeight + 1;
  let a = 120, b = 46;
  const set = () => { ti.style.fontSize = a + 'px'; msg.style.fontSize = b + 'px'; };
  set();
  while (over() && a > 72) { a -= 6; set(); }
  while (over() && b > 28) { b -= 2; set(); }
}

/* ---------- «المرفق» PDF files: page pictures made on the phone, kept here like the videos ---------- */
let doc = null, docLoading = null, docAt = '', docTok = 0; // doc = { hs, blob, pages, pt, from }
const posKey = () => 'scr:pos:' + (store ? store.topic : '');
let pos = null; // { r, pg, hf, z, rl }: where we are in the file (or how big the site is), kept over a reload
const refNow = () => attPick(store)?.r || '';
function posNow() {
  pos ||= ls.get(posKey(), null);
  const r = refNow();
  return pos && pos.r === r ? pos : freshPos(r);
}
function setPos(p, keep = true) { pos = p; if (keep) ls.set(posKey(), pos); if (page === 'att') { showDoc(); showSite(); } tellRemotes(); }
function stepDoc(dir) { if (doc) setPos(doc.pics ? picStep(posNow(), doc.pics.length, dir) : docStep(posNow(), doc.pt, dir)); }
async function syncDoc() {
  if (!store || !vdb) return;
  videoGC();
  const want = attPick(store);
  if (!attPhotos(store).length && pos && pos.r === PICS && (pos.pg !== 1 || pos.z !== 1)) setPos(freshPos(PICS)); // all taken away: the next ones start from the first
  if (want && want.k === 'pics') return syncPics();
  picTimer(true);
  if (!want || want.k !== 'doc') { if (doc) { doc = null; docAt = ''; pagePics.clear(); $('docBox').textContent = ''; draw(); } return; }
  if ((doc && doc.hs === want.r) || docLoading === want.r) return;
  docLoading = want.r;
  const saved = (await vdb.get(want.r)) || (await fromStore(want.it));
  docLoading = null;
  if (refNow() !== want.r) return syncDoc();
  if (!saved) { pullSoon(); retrySoon(); return; } // not here yet: the page says it is on its way
  if (saved.blob) await openDoc(want.it, saved.blob, saved.from || 'saved');
}
async function openDoc(it, blob, from) {
  const pages = await readPages(blob);
  if (!pages || refNow() !== it.hs) return;
  doc = { hs: it.hs, blob, pages, pt: it.pt, from };
  docAt = '';
  note('file ' + it.hs.slice(0, 8) + ', ' + pages.length + ' pages, from ' + from);
  draw(); tellRemotes();
  videoGC();
}
const pagePics = new Map(); // page → decoded picture; the pages around the one showing are made ready ahead
const pageKey = (i) => (doc.pics ? doc.pics[i - 1].hs : doc.hs + '/' + i);
function pagePicture(i) {
  const k = pageKey(i), d = doc;
  if (!pagePics.has(k)) pagePics.set(k, (async () => {
    const blob = d.pics ? await picBlob(d.pics[i - 1].hs) : pagePic(d.blob, d.pages[i - 1]);
    if (!blob) throw new Error('not here');
    const im = new Image(), u = URL.createObjectURL(blob);
    im.src = u;
    try { await im.decode(); } finally { URL.revokeObjectURL(u); }
    return im;
  })());
  return pagePics.get(k);
}
async function showDoc() {
  if (!doc || page !== 'att' || !$('attPage').classList.contains('doc')) return;
  const p = posNow(), n = doc.pics ? doc.pics.length : doc.pages.length;
  p.pg = Math.min(p.pg, n);
  const at = [doc.pics ? pageKey(p.pg) : doc.hs, p.pg, p.hf, p.z].join('/');
  $('docNav').classList.toggle('one', n === 1 && !!doc.pics);
  $('docNo').textContent = `${p.pg} من ${n}`;
  $('docPrev').disabled = !doc.pics && p.pg === 1 && !p.hf;
  $('docNext').disabled = !doc.pics && p.pg === n && docStep(p, doc.pt, 1).hf === p.hf;
  picTimer(at !== docAt);
  if (at === docAt) return;
  docAt = at;
  const tok = ++docTok, d = doc, key = pageKey(p.pg), box = $('docBox');
  let im;
  try { im = await pagePicture(p.pg); } catch (e) {
    pagePics.delete(key);
    const late = e.message === 'not here';
    if (!late) note('page ' + p.pg + ' would not open');
    if (tok !== docTok || doc !== d || !d.pics) return;
    box.innerHTML = `<p class="pic-wait">${late ? 'الصورة في الطريق للشاشة، لحظات وتطلع' : 'ما انفتحت هذي الصورة'}</p>`;
    if (late) { picOk.delete(key); syncPics(); }
    return;
  }
  if (tok !== docTok || doc !== d) return; // moved on meanwhile
  const w0 = d.pics ? im.naturalWidth : d.pages[p.pg - 1].w, h0 = d.pics ? im.naturalHeight : d.pages[p.pg - 1].h;
  // whole page, or (enlarged) an upright page at about twice the screen's height: its top half, then its bottom half
  const k = !d.pics && p.z === 1 && d.pt[p.pg - 1] === '1' ? Math.min(1920 / w0, 2100 / h0) : Math.min(1920 / w0, 1080 / h0);
  const w = Math.round(w0 * k), h = Math.round(h0 * k);
  im.style.cssText = `width:${w}px;height:${h}px;left:${Math.round((1920 - w) / 2)}px;top:${h <= 1080 ? Math.round((1080 - h) / 2) : p.hf ? 1080 - h : 0}px`;
  if (d.pics) showPic(im, w, h);
  else if (box.firstChild !== im) { box.textContent = ''; box.append(im); }
  const near = (d.pics ? [picStep(p, n, 1).pg, picStep(p, n, -1).pg] : [p.pg + 1, p.pg - 1]).filter((i) => i >= 1 && i <= n && (!d.pics || picOk.has(pageKey(i))));
  for (const i of near) pagePicture(i).catch(() => {});
  const stay = new Set([key, ...near.map(pageKey)]);
  for (const key of [...pagePics.keys()]) if (!stay.has(key)) pagePics.delete(key);
}

/* ---------- «المرفق» photos: each one its own file, shown whole, one fading into the next ---------- */
const picOk = new Set(), picMem = new Map(); // the ones here / those kept in memory only (no room to save them)
const picBlob = async (hs) => picMem.get(hs) || (await vdb.get(hs))?.blob || null;
let picRun = false, picAgain = false, picT = 0;
async function syncPics() {
  if (picRun) { picAgain = true; return; }
  picRun = true;
  try {
    do { picAgain = false; await findPics(); } while (picAgain);
  } finally { picRun = false; }
}
async function findPics() {
  const list = attPhotos(store), used = new Set(list.map((p) => p.hs));
  for (const hs of [...picMem.keys()]) if (!used.has(hs)) picMem.delete(hs);
  for (const hs of [...picOk]) if (!used.has(hs)) picOk.delete(hs);
  for (const p of list) if (!picOk.has(p.hs) && (await picBlob(p.hs))) picOk.add(p.hs);
  putPics(list);
  const miss = list.filter((p) => !picOk.has(p.hs));
  if (!miss.length) return;
  if (await mediaToken(store)) {
    for (const p of miss) {
      if (attPick(store)?.k !== 'pics') return;
      const got = await fromStore(p);
      if (got && got.blob) { await keepPic(p.hs, got.blob); putPics(attPhotos(store)); }
    }
  }
  if (list.some((p) => !picOk.has(p.hs))) { pullSoon(); retrySoon(); }
}
async function keepPic(hs, blob) {
  try { await vdb.put({ hs, mt: blob.type, blob }); } catch { note('no room to keep photo ' + hs.slice(0, 8)); picMem.set(hs, blob); }
  picOk.add(hs);
}
// the photos as a «file» whose pages are the photos (nothing to show till the first one is here)
function putPics(list) {
  if (refNow() !== PICS || (!list.some((p) => picOk.has(p.hs)) && !(doc && doc.pics))) return;
  const was = doc && doc.pics ? doc.pics[Math.min(posNow().pg, doc.pics.length) - 1]?.hs : null;
  const same = doc && doc.pics && doc.pics.map((p) => p.hs).join() === list.map((p) => p.hs).join();
  if (!same) {
    doc = { hs: PICS, pics: list, pt: '0'.repeat(list.length), from: 'saved' };
    const i = list.findIndex((p) => p.hs === was); // photos were added or taken away: stay on the one showing
    if (i >= 0 && i + 1 !== posNow().pg) setPos({ ...posNow(), pg: i + 1 });
    note(list.length + ' photos');
  }
  const cur = list[Math.min(posNow().pg, list.length) - 1];
  if ($('docBox').querySelector('.pic-wait') && picOk.has(cur.hs)) docAt = ''; // the one it was waiting for
  if (!same) draw();
  showDoc(); tellRemotes();
}
// behind an upright or narrow photo: the photo itself, spread over the screen and dimmed
function showPic(im, w, h) {
  const box = $('docBox');
  let el = im.parentElement;
  if (!el || !el.classList.contains('pic')) {
    el = document.createElement('div');
    el.className = 'pic';
    if (w < 1900 || h < 1060) {
      const c = document.createElement('canvas'), g = c.getContext('2d'), s = Math.max(76 / w, 48 / h);
      c.width = 64; c.height = 36; // tiny, so blurring it costs the TV nothing
      g.filter = 'blur(2.5px)';
      g.drawImage(im, (64 - w * s) / 2, (36 - h * s) / 2, w * s, h * s);
      el.append(c);
    }
    el.append(im);
  }
  if (box.lastChild === el) return;
  const old = [...box.children].filter((x) => x !== el);
  box.append(el);
  setTimeout(() => { if (box.lastChild === el) old.forEach((x) => x.remove()); }, 900);
}
function picTimer(again) {
  if (again) { clearTimeout(picT); picT = 0; }
  if (picT || !doc || !doc.pics || doc.pics.length < 2 || posNow().z !== 1) return;
  picT = setTimeout(() => {
    picT = 0;
    if (page !== 'att' || !doc || !doc.pics || posNow().z !== 1) return;
    let to = posNow();
    for (let i = 0; i < doc.pics.length; i++) { to = picStep(to, doc.pics.length, 1); if (picOk.has(doc.pics[to.pg - 1].hs)) break; } // skip any still on its way
    setPos(to, false);
    picTimer(false);
  }, PIC_SECS * 1000);
}
$('docPrev').addEventListener('click', () => stepDoc(-1));
$('docNext').addEventListener('click', () => stepDoc(1));

/* ---------- «المرفق» links: a site or a game inside the screen ---------- */
let site = null; // { u, rl, el }
function showSite(it) {
  it ||= site && attPick(store)?.k === 'link' ? attPick(store).it : null;
  if (!it || page !== 'att' || !$('attPage').classList.contains('link')) return;
  const p = posNow();
  if (!site || site.u !== it.u || site.rl !== p.rl) {
    closeSite();
    const el = document.createElement('iframe');
    // no allow-top-navigation: a site can't take the TV away from the screen
    el.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-modals allow-pointer-lock allow-presentation allow-orientation-lock allow-downloads');
    el.allow = 'autoplay; fullscreen; encrypted-media; gamepad; picture-in-picture; clipboard-write; screen-wake-lock; accelerometer; gyroscope';
    el.setAttribute('allowfullscreen', '');
    el.referrerPolicy = 'strict-origin-when-cross-origin';
    const box = $('attSite');
    box.classList.remove('up');
    el.onload = () => { box.classList.add('up'); note('site up'); };
    el.src = it.u;
    $('siteNm').textContent = it.nm;
    box.append(el);
    site = { u: it.u, rl: p.rl, el };
    note('site ' + it.u.slice(0, 60));
  }
  const z = SITE_ZOOM[p.z] || 1;
  site.el.style.cssText = `width:${1920 / z}px;height:${1080 / z}px;transform:scale(${z})`;
}
function closeSite() { if (!site) return; site.el.remove(); site = null; $('attSite').classList.remove('up'); }
// Sites that refuse to be shown inside another page: the TV itself goes there. The back button on its remote brings the screen back.
let gone = false;
function leaving() {
  const pick = attPick(store);
  if (!pick || pick.k !== 'link' || pick.it.md !== 'out') return false;
  if (gone) return true;
  gone = true;
  wantAtt = false;
  if (page) closePage();
  pageInLink(null); // so coming back lands on the board, not on the site again
  note('leaving for ' + pick.it.u.slice(0, 60));
  setTimeout(() => { gone = false; location.assign(pick.it.u); }, 700); // what the phone just sent gets saved first
  return true;
}

/* ---------- «شاشة ثابتة»: «تشكيلة أهداف» over the whole screen (lineup.js). Its button shows once the pictures are here ---------- */
const lineup = lineupPage($('fixPage'));
let lineupTries = 0;
async function loadLineup() {
  try { await lineup.load(store.topic); $('fixBtn').hidden = false; stage.classList.add('has-fix'); if (page === 'fix') lineup.start(); }
  catch (e) { note('lineup: ' + (e.message || e.name)); setTimeout(loadLineup, lineupTries++ < 10 ? 20e3 : 5 * 60e3); }
}

/* ---------- «شاشة اللابتوب»: live from a laptop that has the panel open (cast.js) ---------- */
const castConns = new Set();
const cast = castView({ video: $('castVid'), audio: $('castAud'), box: $('castPage'), snd: $('castSnd'), open: openCast, close: leaveCast, note: (s) => note(s),
  label: (muted) => (muted ? `${ICON.mute}<span>شغّل الصوت</span>` : `${ICON.snd}<span>اكتم الصوت</span>`) });

/* ---------- the phone as a remote (signed item «attr», straight from the phone or over ntfy) ---------- */
const remotes = new Set();
const seenKey = () => 'scr:attr:' + (store ? store.topic : '');
let remoteSeen = null, lastTold = '';
function applyRemote() {
  const e = store && store.map.get('attr');
  if (remoteSeen === null) remoteSeen = ls.get(seenKey(), 0);
  if (!e || e.it.v <= remoteSeen) return;
  const it = e.it, fresh = Math.abs(Date.now() - it.v) < 10 * 60e3; // an old command found when the TV is switched on does nothing
  remoteSeen = it.v;
  ls.set(seenKey(), remoteSeen);
  pos = { r: it.r, pg: it.pg, hf: it.hf, z: it.z, rl: it.rl };
  ls.set(posKey(), pos);
  if (fresh && it.op) {
    if (page && page !== 'att') closePage();
    if (!page) { if (hasAtt()) openPage('att'); else wantAtt = true; }
  } else if (fresh) { wantAtt = false; if (page === 'att') closePage(); }
  if (page === 'att') { showDoc(); showSite(); }
  tellRemotes();
}
// «شاشة ثابتة» opened or closed from the phone (signed item «fix»)
let fixSeen = null;
function applyFix() {
  const e = store && store.map.get('fix'), k = 'scr:fix:' + (store ? store.topic : '');
  if (fixSeen === null) fixSeen = ls.get(k, 0);
  if (!e || e.it.v <= fixSeen) return;
  fixSeen = e.it.v;
  ls.set(k, fixSeen);
  if (Math.abs(Date.now() - e.it.v) >= 10 * 60e3) return; // an old command found when the TV is switched on does nothing
  if (e.it.op && page !== 'fix') { wantAtt = false; closePage(); openPage('fix'); }
  else if (!e.it.op && page === 'fix') closePage();
  tellRemotes();
}
function tellRemotes() {
  if (!remotes.size || !store) return;
  const p = posNow();
  const m = JSON.stringify({ t: 'st', fx: page === 'fix' ? 1 : 0, op: page === 'att' ? 1 : 0, r: p.r, pg: p.pg, hf: p.hf, z: p.z, rl: p.rl, here: ['doc', 'pics'].includes(attPick(store)?.k) ? !!doc && doc.hs === p.r : true });
  if (m === lastTold) return;
  lastTold = m;
  for (const c of remotes) { try { c.send(m); } catch { remotes.delete(c); } }
}

/* ---------- «المرفق» video ----------
   The panel sends the files straight to this screen (PeerJS): up to 3 saved videos (attv-1…3), one of them
   picked to show (attv). They are kept here in IndexedDB, and only taken if their SHA-256 matches a signed
   item, so nobody else can put a video on the screen. Switching between them needs no new transfer. */
let vdb = null, vid = null, vidLoading = null, vidMuted = false;
const playable = (blob) => (blob.type === 'video/quicktime' ? new Blob([blob], { type: 'video/mp4' }) : blob);
async function syncVideo() {
  if (!store || !vdb) return;
  const want = attVideo(store);
  const drop = () => { if (vid) { URL.revokeObjectURL(vid.url); vid = null; draw(); } };
  videoGC();
  if (!want) return drop();
  if ((vid && vid.hs === want.hs) || vidLoading === want.hs) return;
  vidLoading = want.hs;
  const saved = (await vdb.get(want.hs)) || (await fromStore(want));
  vidLoading = null;
  if (attVideo(store)?.hs !== want.hs) return;
  if (!saved) { pullSoon(); retrySoon(); return; } // not here yet: keep showing the one before till it arrives
  if (!saved.blob) return drop(); // here, but this screen can't play it
  if (vid) URL.revokeObjectURL(vid.url);
  vid = { hs: want.hs, url: URL.createObjectURL(playable(saved.blob)), blob: saved.blob, from: saved.from || 'saved' };
  note('playing ' + want.hs.slice(0, 8) + ' from ' + vid.from);
  draw();
  videoGC();
}
// Not on this screen (it was off when the video was added, or it can't keep big files): download it from the
// video store. Only a file matching the signed fingerprint is shown; it is kept here too if there is room.
async function fromStore(it) {
  const tok = await mediaToken(store);
  if (!tok) return null;
  try {
    const t0 = performance.now();
    const got = await mediaGet(tok, it.hs, it.mt, it.sz);
    if (!got) { note('not in the store yet ' + it.hs.slice(0, 8)); return null; }
    const buf = await got.arrayBuffer();
    if (buf.byteLength !== it.sz || (await sha256hex(buf)) !== it.hs) { note('store copy does not match ' + it.hs.slice(0, 8)); return null; }
    const blob = new Blob([buf], { type: it.mt });
    note('downloaded ' + it.hs.slice(0, 8) + ' from the store in ' + Math.round((performance.now() - t0) / 1000) + ' s');
    // played from memory, not kept: a TV has little room, and the store has it whenever it is needed again
    return { hs: it.hs, mt: it.mt, blob: (await usable(blob)) ? blob : null, from: 'store' };
  } catch (e) { note('store download failed ' + (e.status || e.message)); return null; }
}
let retryT;
const retrySoon = () => { clearTimeout(retryT); retryT = setTimeout(() => { syncVideo(); syncDoc(); }, 2 * 60e3); };
// the file «المرفق» needs now: the picked PDF, else the picked video
const wantedHs = () => { const p = attPick(store); return p ? (p.k === 'doc' ? p.r : null) : attVideo(store)?.hs || null; };
const canSee = (blob) => createImageBitmap(blob).then((b) => { b.close(); return true; }, () => false);
const usable = (blob) => (blob.type === PAGES_MT ? readPages(blob).then(Boolean) : /^image\//.test(blob.type) ? canSee(blob) : canPlay(blob));

// drop saved videos nobody uses any more (never the one playing)
let gcKey;
function videoGC() {
  const list = fileHashes(store);
  if (!list) return;
  if (vid) list.push(vid.hs);
  if (doc) list.push(doc.hs);
  const key = [...list].sort().join();
  if (key === gcKey) return;
  gcKey = key;
  vdb.keep(list);
  pullSoon();
}
function sndLabel() {
  const v = $('attVid');
  $('attSnd').innerHTML = v.muted ? `${ICON.mute}<span>شغّل الصوت</span>` : `${ICON.snd}<span>اكتم الصوت</span>`;
}
function playVid() {
  const v = $('attVid');
  if (v.dataset.hs !== vid.hs) { v.src = vid.url; v.dataset.hs = vid.hs; }
  v.muted = vidMuted;
  sndLabel();
  // with sound when someone pressed «المرفق»; a browser that won't allow that (e.g. after a reload) plays it muted
  v.play().catch(() => { v.muted = true; sndLabel(); v.play().catch(() => {}); });
}
// A video left playing for a long time can stop on a black picture (the TV's player gives up, or the browser lets go
// of its copy of the file). Watch it, and when it stops moving, load it again by itself and carry on from there.
let wdLast = -1, wdStill = 0, wdBusy = false, wdCount = 0;
$('attVid').addEventListener('error', () => { const v = $('attVid'); note('video error ' + (v.error && v.error.code) + ' at ' + v.currentTime.toFixed(1)); if (vid) wdStill = 3; });
['stalled', 'waiting', 'emptied'].forEach((ev) => $('attVid').addEventListener(ev, () => { if (page === 'att') note('video ' + ev + ' at ' + $('attVid').currentTime.toFixed(1)); }));
setInterval(() => {
  const v = $('attVid');
  if (page !== 'att' || !vid || document.hidden || wdBusy || !$('attPage').classList.contains('vid')) { wdStill = 0; wdLast = -1; return; }
  if (v.paused && !v.error && v.readyState > 0) { // something paused it (the TV, say): carry on
    v.play().catch(() => { v.muted = true; sndLabel(); v.play().catch(() => {}); });
    return;
  }
  const stuck = !!v.error || v.ended || v.currentTime === wdLast;
  wdLast = v.currentTime;
  wdStill = stuck ? wdStill + 1 : 0;
  if (wdStill < 3) return; // about 6 seconds without moving
  wdStill = 0; wdBusy = true; wdCount++;
  note('stuck at ' + wdLast.toFixed(1) + (v.error ? ' (error ' + v.error.code + ')' : '') + ', loading it again');
  revive(wdLast).finally(() => { wdBusy = false; });
}, 2000);
async function revive(at) {
  const hs = vid.hs, it = attVideo(store);
  if (!it || it.hs !== hs) return;
  // a fresh copy of the file: the one kept here, else the one in memory, else the video store
  let blob = (await vdb.get(hs))?.blob || vid.blob;
  try { if (blob) await blob.slice(0, 16).arrayBuffer(); } catch { blob = null; } // the copy in hand can't be read any more
  if (!blob) blob = (await fromStore(it))?.blob;
  if (!vid || vid.hs !== hs) return;
  URL.revokeObjectURL(vid.url);
  if (!blob) { note('copy gone, fetching it again'); vid = null; draw(); return syncVideo(); } // nothing left here: fetch it again (store or another screen)
  vid = { hs, url: URL.createObjectURL(playable(blob)), blob, from: vid.from };
  const v = $('attVid');
  v.src = vid.url; v.dataset.hs = hs;
  v.addEventListener('loadedmetadata', () => { try { if (at > 0 && at < v.duration - 1) v.currentTime = at; } catch {} }, { once: true });
  v.muted = vidMuted;
  v.play().catch(() => { v.muted = true; sndLabel(); v.play().catch(() => {}); });
}
function stopVid() {
  const v = $('attVid');
  if (!v.paused) v.pause();
  if (v.dataset.hs) { try { v.currentTime = 0; } catch {} }
  if (!vid && v.dataset.hs) { v.removeAttribute('src'); delete v.dataset.hs; v.load(); }
}
$('attSnd').addEventListener('click', (e) => {
  e.stopPropagation();
  const v = $('attVid');
  v.muted = vidMuted = !v.muted;
  if (v.paused) v.play().catch(() => {});
  sndLabel();
});

// can this screen show it? (an iPhone HEVC clip, for one, won't play on every TV)
function canPlay(blob) {
  return new Promise((res) => {
    const v = document.createElement('video');
    const u = URL.createObjectURL(playable(blob));
    const done = (ok) => { clearTimeout(t); v.removeAttribute('src'); v.load(); URL.revokeObjectURL(u); res(ok); };
    const t = setTimeout(() => done(false), 10000);
    v.muted = true; v.preload = 'auto';
    v.onloadeddata = () => done(v.videoWidth > 0);
    v.onerror = () => done(false);
    v.src = u;
  });
}

// What this screen is doing, so a TV can be checked from afar (asked over the same connection as the videos).
const diagLog = [];
function note(s) { diagLog.push(new Date().toTimeString().slice(0, 8) + ' ' + s); if (diagLog.length > 40) diagLog.shift(); }
addEventListener('error', (e) => note('page error ' + (e.message || '')));
addEventListener('unhandledrejection', (e) => note('page reject ' + String(e.reason).slice(0, 100)));
window.scrDiag = () => diag(); // the same check from the browser's own tools

// A new version of the screen arrives by itself, so nobody has to refresh the TV after an update. The browser may hold the
// old files for up to 10 minutes, so it waits a little longer than that before reloading (the page stays on «المرفق»).
let verSeen = null, verReload = null;
async function checkVersion() {
  try {
    const r = await fetch('version.txt?t=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) return; // a missing file (a move in progress, say) is no reason to reload
    const v = (await r.text()).trim().slice(0, 40);
    if (!v) return;
    if (!verSeen) verSeen = v;
    else if (v !== verSeen && !verReload) { note('new version ' + v + ', reloading in 11 min'); verReload = setTimeout(freshPage, 11 * 60e3); }
  } catch {}
}
const freshPage = () => { if (cast.on) setTimeout(freshPage, 60e3); else location.reload(); }; // not in the middle of someone's laptop screen
checkVersion();
setInterval(checkVersion, 10 * 60e3);
async function diag() {
  const v = $('attVid'), want = attVideo(store);
  let est = null, saved = null;
  try { est = await navigator.storage.estimate(); } catch {}
  try { saved = want ? !!(await vdb.get(want.hs)) : null; } catch {}
  return { t: 'diag', ver: 13, cast: cast.info(), doc: doc && { hs: doc.hs.slice(0, 8), n: doc.pt.length, from: doc.from }, pics: [attPhotos(store).length, picOk.size, picMem.size], pick: attPick(store)?.r.slice(0, 8), pos, site: site && site.u, lineup: { ready: lineup.ready, people: lineup.people, fps: lineup.fps }, remotes: remotes.size, ua: navigator.userAgent, up: Math.round(performance.now() / 1000), page, saved,
    vid: vid && { hs: vid.hs.slice(0, 8), from: vid.from }, want: want && want.hs.slice(0, 8),
    el: { t: +v.currentTime.toFixed(1), dur: +(v.duration || 0).toFixed(1), paused: v.paused, err: v.error && v.error.code, rs: v.readyState, ns: v.networkState, size: v.videoWidth + 'x' + v.videoHeight, muted: v.muted },
    est: est && { usedMB: Math.round(est.usage / 1e6), quotaMB: Math.round(est.quota / 1e6) },
    heapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e6) : null, revives: wdCount, log: diagLog.slice(-20) };
}

// listen for the panel: one of VSLOTS peer ids per board, the first one free
let vpeer = null, vslot = 0;
function videoReceiver(topic) {
  if (!window.Peer || !vdb) return;
  let slot = 1, tries = 0, peer = null;
  const start = async () => {
    const p = (peer = new Peer(await videoPeerId(topic, slot)));
    p.on('connection', (c) => takeVideo(c));
    p.on('call', (c) => cast.call(c, castConns));
    p.on('open', () => { vpeer = p; vslot = slot; pullSoon(); });
    p.on('error', (e) => {
      if (e.type === 'unavailable-id') {
        p.destroy();
        slot = (slot % VSLOTS) + 1;
        setTimeout(start, ++tries % VSLOTS ? 1500 : 60e3); // all taken: try again in a minute
      }
    });
  };
  start();
  // signalling dropped (Wi-Fi blip, server restart): come back by itself
  setInterval(() => { if (!peer) return; if (peer.destroyed) { tries = 0; start(); } else if (peer.disconnected) peer.reconnect(); }, 30e3);
  setInterval(pullMissing, 5 * 60e3);
}

// A screen that is missing a video (it was off when the video was added, say) asks the other open screens for it.
let pulling = false, pullT;
const pullSoon = () => { clearTimeout(pullT); pullT = setTimeout(pullMissing, 3000); };
const noRoom = new Set(); // videos this screen tried and couldn't keep
async function pullMissing() {
  if (pulling || !vpeer || !vpeer.open || !store) return;
  const list = fileHashes(store);
  if (!list) return;
  const missing = [];
  const tok = await mediaToken(store), sel = wantedHs();
  for (const hs of list) {
    if ((vid && vid.hs === hs) || vidLoading === hs || (doc && doc.hs === hs) || docLoading === hs || picMem.has(hs)) continue; // playing it, or downloading it from the store now
    if (hs !== sel && (tok || noRoom.has(hs))) continue; // the others come from the store when picked / can't be kept here anyway
    if (!(await vdb.get(hs))) missing.push(hs);
  }
  if (!missing.length) return;
  pulling = true;
  try {
    for (let n = 1; n <= VSLOTS && missing.length; n++) {
      if (n === vslot) continue;
      const c = await reach(vpeer, await videoPeerId(store.topic, n));
      if (!c) continue;
      const ctl = {};
      takeVideo(c, (m) => ctl.said && ctl.said(m));
      for (const hs of [...missing]) if (await pullOne(c, ctl, hs)) missing.splice(missing.indexOf(hs), 1);
      try { c.close(); } catch {}
    }
  } finally { pulling = false; }
}
function pullOne(c, ctl, hs) {
  return new Promise((res) => {
    let t;
    const end = (ok) => { clearTimeout(t); ctl.said = null; c.off('data', onData); c.off('close', onClose); res(ok); };
    const wait = (ms) => { clearTimeout(t); t = setTimeout(() => end(false), ms); };
    const onData = (d) => { wait(60e3); if (typeof d === 'string') { try { if (JSON.parse(d).t === 'none') end(false); } catch {} } };
    const onClose = () => end(false);
    ctl.said = (m) => { if (m.t === 'ok' || m.t === 'have') end(true); else if (m.t !== 'send' && m.t !== 'got') end(false); };
    c.on('data', onData);
    c.on('close', onClose);
    wait(10e3); // a screen with older code doesn't answer at all
    try { c.send(JSON.stringify({ t: 'pull', hs })); } catch { end(false); }
  });
}

function takeVideo(conn, said) {
  let want = null, parts = [], got = 0, mark = 0;
  const say = (m) => { try { conn.send(JSON.stringify(m)); } catch {} if (said) said(m); };
  conn.on('close', () => { remotes.delete(conn); if (castConns.delete(conn)) cast.gone(conn); });
  conn.on('data', async (d) => {
    if (typeof d !== 'string') {
      if (!want) return;
      got += d.byteLength ?? d.size ?? 0;
      if (got > want.sz) { want = null; parts = []; return say({ t: 'bad' }); }
      parts.push(d);
      if (got - mark >= 1 << 20) { mark = got; say({ t: 'got', n: got }); }
      return;
    }
    let m;
    try { m = JSON.parse(d); } catch { return; }
    if (m.t === 'hi' && typeof m.raw === 'string') {
      let env, it;
      try { env = JSON.parse(m.raw); it = JSON.parse(env.p); } catch { return say({ t: 'no' }); }
      if (!(await verify(env.p, env.s))) return say({ t: 'no' });
      const f = fileIn(it, m.hs);
      if (!f) return say({ t: 'no' });
      await store.take(env); // the signed item may get here before ntfy brings it
      const cur = store.map.get(it.id);
      if (!cur || !fileIn(cur.it, f.hs)) return say({ t: 'old' });
      const saved = await vdb.get(f.hs);
      if (saved) { syncVideo(); syncDoc(); return say({ t: 'have', play: !!saved.blob }); }
      if ((vid && vid.hs === f.hs) || (doc && doc.hs === f.hs) || picMem.has(f.hs)) return say({ t: 'have', play: true }); // showing it from memory
      want = { ...f, x: it.x, it }; parts = []; got = mark = 0;
      return say({ t: 'send' });
    }
    if (m.t === 'diag') return say(await diag());
    if (m.t === 'cast') { castConns.add(conn); return cast.hear(conn, m); }
    // the panel's remote: it hears what this screen shows, and its signed items arrive here without the round trip over ntfy
    if (m.t === 'watch') { remotes.add(conn); lastTold = ''; return tellRemotes(); }
    if (m.t === 'item' && typeof m.raw === 'string') {
      let env, it;
      try { env = JSON.parse(m.raw); it = JSON.parse(env.p); } catch { return; }
      await store.take(env);
      const cur = store.map.get(it.id);
      if (cur && cur.it.v >= it.v) { onItems(); try { conn.send(JSON.stringify({ t: 'ack', v: it.v })); } catch {} }
      return;
    }
    // another screen of this board is missing a video this one has: hand it over (it checks the fingerprint itself)
    if (m.t === 'pull' && typeof m.hs === 'string') {
      const e = fileOf(store, m.hs);
      const saved = e && (await vdb.get(m.hs));
      const blob = (saved && saved.blob) || (e && vid && vid.hs === m.hs && vid.blob) || (e && doc && doc.hs === m.hs && doc.blob) || (e && picMem.get(m.hs)) || null; // kept here, or playing from memory
      if (!blob) return say({ t: 'none' });
      return pushVideo(conn, e.raw, blob, () => {}, m.hs);
    }
    if (m.t === 'end' && want) {
      const it = want;
      want = null;
      const buf = await new Blob(parts).arrayBuffer();
      parts = [];
      if (buf.byteLength !== it.sz || (await sha256hex(buf)) !== it.hs) return say({ t: 'bad' });
      const blob = new Blob([buf], { type: it.mt }); // one solid copy, not thousands of small received pieces
      // one this screen can't play is remembered as such (so it isn't sent again) but not shown
      const play = await usable(blob);
      if (it.x === 'attp' && play) { await keepPic(it.hs, blob); syncDoc(); return say({ t: 'ok', play }); }
      try { await vdb.put({ hs: it.hs, mt: it.mt, blob: play ? blob : null }); }
      catch {
        // no room to keep it: still show it now if it is the one on the screen
        note('no room to keep ' + it.hs.slice(0, 8) + ' (' + Math.round(it.sz / 1e6) + ' MB)');
        noRoom.add(it.hs);
        if (!play || wantedHs() !== it.hs) return say({ t: 'full' });
        if (it.x === 'attd') { if (!(doc && doc.hs === it.hs)) await openDoc(it.it, blob, 'memory'); return say({ t: 'ok', play }); }
        // already playing it: leave the player's copy alone (swapping it under the player made it go black later)
        if (!(vid && vid.hs === it.hs)) {
          if (vid) URL.revokeObjectURL(vid.url);
          vid = { hs: it.hs, url: URL.createObjectURL(playable(blob)), blob, from: 'memory' };
          draw();
        }
      }
      await syncVideo();
      await syncDoc();
      say({ t: 'ok', play });
    }
  });
}

function renderTasks() {
  const cols = DEPS.map((d) => ({ key: d.k, n: d.n, items: [] }));
  for (const t of store.items().filter(taskVisible)) {
    const name = depName(t);
    let c = cols.find((c) => (t.dep === 'other' ? c.key === 'other' && c.n === name : c.key === t.dep));
    if (!c) cols.push((c = { key: 'other', n: name, items: [] }));
    c.items.push(t);
  }
  const card = (t) => `<div class="tk${t.p >= 100 ? ' fin' : ''}"><span class="pc"><bdi dir="ltr">${t.p >= 100 ? '✓ ' : ''}${t.p}%</bdi></span>
    <div class="tt">${esc(t.ti)}${t.w ? `<span class="who">· ${esc(t.w)}</span>` : ''}</div>
    <div class="tb"><i style="width:${t.p}%"></i></div></div>`;
  const board = $('board');
  board.innerHTML = cols.map((c, i) => {
    c.items.sort((a, b) => (a.p >= 100) - (b.p >= 100) || b.v - a.v); // newest first, finished at the bottom
    const avg = c.items.length ? Math.round(c.items.reduce((s, t) => s + t.p, 0) / c.items.length) : null;
    const fin = c.items.filter((t) => t.p >= 100).length;
    return `<section class="dep${i === 0 ? ' main' : ''}">
      <div class="dep-h"><b>${esc(c.n)}</b><span>${c.items.length ? taskText(c.items.length) : ''}${fin ? ` · خلصت ${fin}` : ''}</span></div>
      <div class="dep-p"><span class="num"><bdi dir="ltr">${avg == null ? '—' : `${avg}<small>%</small>`}</bdi></span><span class="lbl">نسبة الإنجاز</span></div>
      <div class="pbar"><i style="width:${avg || 0}%"></i></div>
      <div class="tl">${c.items.length ? c.items.map(card).join('') : '<div class="none">ما فيه مهام</div>'}</div>
    </section>`;
  }).join('');
  // One text size for the whole board: the largest at which every column shows its first FIT tasks.
  const lists = [...board.querySelectorAll('.tl')];
  const fits = () => lists.every((tl) => {
    const cards = tl.querySelectorAll('.tk');
    const last = cards[Math.min(cards.length, FIT) - 1];
    return !last || last.offsetTop + last.offsetHeight <= tl.clientHeight;
  });
  for (const f of TASK_SIZES) { board.style.setProperty('--tf', f + 'px'); if (fits()) break; }
  for (const tl of lists) {
    const cards = [...tl.querySelectorAll('.tk')];
    const more = document.createElement('div');
    more.className = 'more';
    let hidden = 0;
    while (tl.scrollHeight > tl.clientHeight + 1 && cards.length > 1) {
      cards.pop().remove(); hidden++;
      more.textContent = `+ ${taskText(hidden)}`;
      if (!more.isConnected) tl.appendChild(more);
    }
  }
}

function render() {
  const n = now(), today = n.date;
  const all = store.items().filter(isSched);
  const timed = all.filter((it) => it.k !== 'notice');
  const todays = timed.filter((it) => it.d === today).sort(byTime);
  const state = (it) => (!it.t ? 'day' : endMin(it) <= n.min ? 'past' : toMin(it.t) <= n.min ? 'now' : 'next');

  /* hero: happening now › next today › all-day today › next coming day */
  const ongoing = todays.filter((it) => state(it) === 'now');
  const nextToday = todays.filter((it) => state(it) === 'next');
  const future = timed.filter((it) => it.d > today && it.d <= addDays(today, 30)).sort(byTime);
  const hero = $('hero');
  let h = ongoing[0] || nextToday[0] || todays.find((it) => !it.t) || future[0];
  if (!h) {
    hero.className = 'hero empty';
    hero.innerHTML = `<p class="big">ما فيه مواعيد جاية</p>
      <p class="small">أول ما ينضاف موعد يطلع هنا على طول</p>
      <div class="tagline">نربط الإبداع بالهدف</div>`;
  } else {
    const st = h.d === today ? state(h) : 'later';
    let pill = 'التالي', cls = '', foot = '';
    if (st === 'now') {
      const s = toMin(h.t), e = endMin(h);
      pill = 'الحين'; cls = 'now';
      foot = `<div class="cd">باقي <b>${durText(e - n.min)}</b></div><div class="bar"><i style="width:${Math.min(100, ((n.min - s) / (e - s)) * 100)}%"></i></div>`;
    } else if (st === 'next') {
      const left = toMin(h.t) - n.min;
      if (left <= 15) { pill = 'قرّب'; cls = 'soon'; }
      foot = `<div class="cd">يبدأ بعد <b>${durText(left)}</b></div>`;
    } else if (st === 'day') {
      pill = 'اليوم';
      foot = `<div class="cd">طول اليوم</div>`;
    } else {
      foot = `<div class="cd">${dayLabel(h.d, today)} · <b>${esc(dayMonth(h.d))}</b>${h.t ? ` الساعة <b><bdi>${fmtT(h.t)}</bdi></b>` : ''}</div>`;
    }
    const time = h.t
      ? `<div class="hero-time">${timeBig(h.t)}${h.e ? `<span class="to">إلى <bdi>${fmtT(h.e)}</bdi></span>` : ''}</div>`
      : `<div class="hero-time"><span class="allday">طول اليوم</span></div>`;
    const after = st === 'now' ? nextToday[0] || (ongoing[1] && ongoing[1] !== h ? ongoing[1] : null) : st === 'next' ? nextToday[1] : null;
    hero.className = 'hero';
    hero.innerHTML = `<div class="hero-top"><span class="pill ${cls}">${pill}</span>${tag(h)}<span class="hero-day">${dayLabel(h.d, today)}</span></div>
      ${time}
      <h1 class="hero-title" id="htitle">${esc(h.ti)}</h1>
      ${meta(h)}
      <div class="hero-foot">${foot}</div>
      ${after ? `<div class="hero-after">بعده <b><bdi>${fmtT(after.t)}</bdi></b><span class="ti">${esc(after.ti)}</span></div>` : ''}`;
    fitTitle();
  }

  /* today's list: finished ones fold into one line */
  const list = $('list');
  const past = todays.filter((it) => state(it) === 'past');
  const rest = todays.filter((it) => state(it) !== 'past');
  $('tcount').textContent = todays.length ? countText(todays.length) : '';
  if (!todays.length) {
    list.innerHTML = `<div class="quiet">ما فيه شي مسجل اليوم</div>`;
  } else {
    let html = '';
    if (past.length) html += `<div class="done">${ICON.check}خلص ${countText(past.length)}${rest.length ? '' : ' · خلصت مواعيد اليوم'}</div>`;
    const shown = rest.length ? rest : past.slice(-4);
    html += shown.map((it) => row(it, rest.length ? state(it) : 'past')).join('');
    list.innerHTML = html;
    // drop rows from the end until the column fits, then say how many are left
    const rows = [...list.querySelectorAll('.row')];
    let hidden = 0;
    const more = document.createElement('div');
    more.className = 'more';
    while (list.scrollHeight > list.clientHeight + 1 && rows.length > 1) {
      rows.pop().remove(); hidden++;
      more.textContent = `+ ${countText(hidden)} بعد`;
      if (!more.isConnected && rest.length) list.appendChild(more);
    }
  }

  /* coming days */
  const groups = [];
  for (const it of future) {
    let g = groups[groups.length - 1];
    if (!g || g.d !== it.d) { if (groups.length === 4) break; groups.push((g = { d: it.d, items: [] })); }
    g.items.push(it);
  }
  $('days').innerHTML = `<div class="lbl"><b>الأيام<br>الجاية</b></div>` + (groups.length
    ? groups.map((g) => `<div class="day"><div class="dh"><b>${dayLabel(g.d, today)}</b><span>${esc(dayMonth(g.d))}</span></div>
        ${g.items.slice(0, 2).map((it) => `<div class="it"><i><bdi>${it.t ? fmtT(it.t) : 'طول اليوم'}</bdi></i><em>${esc(it.ti)}</em></div>`).join('')}
        ${g.items.length > 2 ? `<div class="plus">+ ${countText(g.items.length - 2)}</div>` : ''}</div>`).join('')
    : `<div class="day none">ما فيه مواعيد مسجلة للأيام الجاية</div>`);

  /* announcements for today */
  const notes = all.filter((it) => it.k === 'notice' && it.d === today).sort(byTime).map((it) => it.ti);
  setTicker(notes.join('     ◆     '));
}

function row(it, st) {
  const c = clock(it.t);
  const t = c ? `<div class="t"><bdi>${c.hm}</bdi><small>${c.ap}</small></div>` : `<div class="t day">طول اليوم</div>`;
  const sub = [typeName(it), it.pl, it.w].filter(Boolean).map(esc).join(' · ');
  return `<div class="row ${st}">${t}<div class="c" style="--c:${typeOf(it.k).c}"></div><div><div class="ti">${esc(it.ti)}</div><div class="sub">${sub}</div></div></div>`;
}

function fitTitle() {
  const el = $('htitle'), hero = $('hero');
  if (!el) return;
  const pad = parseFloat(getComputedStyle(hero).paddingBottom) * (hero.getBoundingClientRect().height / hero.offsetHeight);
  const over = () => {
    const kids = [...hero.children];
    const bottom = Math.max(...kids.map((c) => c.getBoundingClientRect().bottom));
    const foot = hero.querySelector('.hero-foot');
    const footBelowTitle = foot.getBoundingClientRect().top >= el.getBoundingClientRect().bottom - 1;
    return bottom > hero.getBoundingClientRect().bottom - pad + 1 || !footBelowTitle || el.scrollHeight > el.clientHeight + 6;
  };
  const shrink = (min) => { let size = 76; el.style.fontSize = size + 'px'; while (over() && size > min) { size -= 2; el.style.fontSize = size + 'px'; } };
  // keep the title big: give up the "بعده" line before going small
  const after = hero.querySelector('.hero-after');
  shrink(after ? 58 : 44);
  if (over() && after) { after.remove(); shrink(44); }
}

let tickText = null;
function setTicker(text) {
  const box = $('ticker');
  if (text === tickText) return;
  tickText = text;
  box.hidden = !text;
  if (!text) return;
  const span = $('tick');
  span.textContent = text;
  requestAnimationFrame(() => {
    const W = span.parentElement.clientWidth, S = span.scrollWidth;
    // Arabic crawl: enters from the left, the first word leads toward the right
    span.style.setProperty('--from', `${-S}px`);
    span.style.setProperty('--to', `${W}px`);
    span.style.setProperty('--dur', `${(W + S) / 110}s`);
  });
}

function setStatus(on) {
  const el = $('status');
  // nothing in the corner while connected; only say so when the internet drops
  el.classList.toggle('off', on === false);
  el.hidden = on !== false;
  el.textContent = on === false ? 'بدون اتصال · يعرض آخر نسخة وصلت' : '';
}

/* ---------- pairing a new TV with a short code ---------- */
function startPairing() {
  $('pair').hidden = false;
  stage.classList.add('pairing');
  let stop = null;
  const fresh = () => {
    if (stop) stop();
    const code = String(Math.floor(100000 + Math.random() * 900000));
    $('pcode').textContent = code.slice(0, 3) + ' ' + code.slice(3);
    const box = $('qr');
    box.innerHTML = '';
    const url = new URL('edit.html#pair=' + code, location.href).href;
    try { new QRCode(box, { text: url, width: 420, height: 420, colorDark: '#1A033F', colorLight: '#ffffff', correctLevel: QRCode.CorrectLevel.M }); } catch {}
    stop = pairListen(code, (t) => { ls.set('scr:topic', t); location.hash = 't=' + t; });
  };
  fresh();
  setInterval(fresh, 10 * 60e3);
}

/* ---------- keep the TV awake, full screen, no cursor ---------- */
async function wake() { try { await navigator.wakeLock?.request('screen'); } catch {} }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') wake(); });
document.addEventListener('click', () => { document.documentElement.requestFullscreen?.().catch(() => {}); $('hint').style.opacity = 0; wake(); });
let idleT;
document.addEventListener('mousemove', () => { document.body.classList.remove('idle'); clearTimeout(idleT); idleT = setTimeout(() => document.body.classList.add('idle'), 3000); });
setTimeout(() => { $('hint').style.opacity = 0; }, 12000);
addEventListener('hashchange', () => location.reload());

/* ---------- go ---------- */
function onItems() { applyRemote(); applyFix(); draw(); syncVideo(); syncDoc(); }
const topic = readTopic();
const redraw = () => { docAt = ''; quoteShown = eomPageKey = attPageKey = undefined; draw(); };
document.fonts?.ready.then(redraw);
document.fonts?.addEventListener?.('loadingdone', redraw);
if (!topic) {
  startPairing();
} else {
  vdb = videoDB(topic);
  store = new Store(topic, { onChange: () => onItems(), onStatus: setStatus });
  setView(view);
  if (new URLSearchParams(location.hash.slice(1)).get('p') === 'fix') openPage('fix'); // it was open before a reload
  loadLineup();
  store.start();
  videoReceiver(topic);
}
tick();
setInterval(tick, 1000);
wake();
