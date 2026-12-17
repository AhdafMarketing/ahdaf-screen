// Shared by the TV screen and the phone control panel.
// Items live as signed messages on ntfy.sh (free, no account). Only the control panel holds the
// private key, so only it can publish; the screen only verifies and shows. ntfy keeps a message
// about 12 hours, so whoever is open re-publishes the same signed message before it runs out.

import { QUOTES, QUOTES_START } from './quotes.js?v=20261217-141113';

export const TZ = 'Asia/Riyadh';
export const NTFY = 'https://ntfy.sh';
export const PAIR = 'ahdafscr-pair-';
export const PUB = { kty: 'EC', crv: 'P-256', x: 'cIsJQ-MfaEn4BCQ2p1sKu-3V4Yapka-8zsObPbCHmOU', y: '1XjffS-YOfsxY0ytzJFR2HGShldHfmUMaIsxNZPNM0w' };

export const TYPES = [
  { k: 'meeting', n: 'اجتماع', c: '#B77BFF' },
  { k: 'project', n: 'مشروع', c: '#FFB547' },
  { k: 'client', n: 'زيارة عميل', c: '#3DD9C1' },
  { k: 'shoot', n: 'تصوير', c: '#FF7AA8' },
  { k: 'deadline', n: 'تسليم', c: '#FF8A4C' },
  { k: 'event', n: 'فعالية', c: '#62B6FF' },
  { k: 'notice', n: 'إعلان', c: '#FFFFFF' },
  { k: 'other', n: 'أخرى', c: '#C9B6EC' },
];
export const typeOf = (k) => TYPES.find((t) => t.k === k) || TYPES[TYPES.length - 1];
export const typeName = (it) => (it.k === 'other' && it.tn ? it.tn : typeOf(it.k).n);

// Task board columns, right to left. «أخرى» adds its own column by name.
export const DEPS = [
  { k: 'pm', n: 'إدارة المشاريع' },
  { k: 'bd', n: 'تطوير الأعمال' },
  { k: 'inf', n: 'المؤثرين' },
  { k: 'dig', n: 'الديجتال' },
  { k: 'prod', n: 'الإنتاج' },
  { k: 'pr', n: 'العلاقات العامة' },
];
export const depName = (t) => (t.dep === 'other' ? t.dn || 'أخرى' : (DEPS.find((d) => d.k === t.dep) || { n: t.dn || 'أخرى' }).n);
export const isTask = (it) => it.x === 'task';
export const isSched = (it) => !it.x;
const DAY = 86400e3;
export const DONE_DAYS = 7; // a finished task stays on the board this long, then drops off

export const ls = {
  get(k, d = null) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// ntfy is happiest with plain ASCII bodies; \uXXXX is valid JSON and parses back to the same text.
export const ascii = (s) => s.replace(/[\u0080-\uffff]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
export const okTopic = (t) => typeof t === 'string' && /^[A-Za-z0-9_-]{8,64}$/.test(t);

/* ---------- signing ---------- */
const enc = new TextEncoder();
const ALG = { name: 'ECDSA', hash: 'SHA-256' };
const CURVE = { name: 'ECDSA', namedCurve: 'P-256' };
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = (s) => { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return Uint8Array.from(atob(s), (c) => c.charCodeAt(0)); };
const hasCrypto = () => !!(globalThis.crypto && crypto.subtle);
let pubKeyP;
const pubKey = () => (pubKeyP ||= crypto.subtle.importKey('jwk', { ...PUB, ext: true }, CURVE, false, ['verify']));
const verified = new Set();

export async function verify(p, s) {
  if (verified.has(s + '|' + p)) return true;
  if (!hasCrypto()) return true; // very old TV browsers: show rather than go blank
  try {
    const ok = await crypto.subtle.verify(ALG, await pubKey(), unb64u(s), enc.encode(p));
    if (ok) verified.add(s + '|' + p);
    return ok;
  } catch { return false; }
}

// Returns a sign(str) function for the private part `d`, or null if it does not match PUB.
export async function makeSigner(d) {
  try {
    const key = await crypto.subtle.importKey('jwk', { ...PUB, d, ext: true }, CURVE, false, ['sign']);
    const sign = async (str) => b64u(await crypto.subtle.sign(ALG, key, enc.encode(str)));
    const probe = 'probe' + Math.random();
    return (await verify(probe, await sign(probe))) ? sign : null;
  } catch { return null; }
}

/* ---------- time (always Riyadh time, whatever the device says) ---------- */
const partsFmt = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
export function now(at) {
  const p = {};
  for (const x of partsFmt.formatToParts(at == null ? new Date() : new Date(at))) p[x.type] = x.value;
  const h = +p.hour % 24, m = +p.minute;
  return { date: `${p.year}-${p.month}-${p.day}`, min: h * 60 + m, sec: +p.second, h, m };
}
export const D = (ds) => new Date(ds + 'T12:00:00Z');
export function addDays(ds, n) { const d = D(ds); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
export const toMin = (t) => (t ? +t.slice(0, 2) * 60 + +t.slice(3, 5) : null);
export const fromMin = (m) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
export function clock(t) { if (!t) return null; let h = +t.slice(0, 2); const ap = h < 12 ? 'ص' : 'م'; h = h % 12 || 12; return { hm: `${h}:${t.slice(3, 5)}`, ap }; }
export const fmtT = (t) => { const c = clock(t); return c ? `${c.hm} ${c.ap}` : ''; };
const AR = 'ar-SA-u-ca-gregory-nu-latn';
const wkF = new Intl.DateTimeFormat(AR, { weekday: 'long', timeZone: 'UTC' });
const dmF = new Intl.DateTimeFormat(AR, { day: 'numeric', month: 'long', timeZone: 'UTC' });
const dmyF = new Intl.DateTimeFormat(AR, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
let hijF; try { hijF = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }); } catch {}
export const weekday = (ds) => wkF.format(D(ds));
export const dayMonth = (ds) => dmF.format(D(ds));
export const fullDate = (ds) => dmyF.format(D(ds));
export const hijri = (ds) => (hijF ? hijF.format(D(ds)) : '');
const partsOf = (f, ds) => Object.fromEntries(f.formatToParts(D(ds)).map((x) => [x.type, x.value]));
export const gregParts = (ds) => partsOf(dmyF, ds);
export const hijriParts = (ds) => (hijF ? partsOf(hijF, ds) : null);
export function dayLabel(ds, today) {
  if (ds === today) return 'اليوم';
  if (ds === addDays(today, 1)) return 'بكرة';
  if (ds === addDays(today, 2)) return 'بعد بكرة';
  return weekday(ds);
}
const plural = (n, one, two, few, many) => (n === 1 ? one : n === 2 ? two : n <= 10 ? `${n} ${few}` : `${n} ${many}`);
export function durText(mins) {
  mins = Math.max(0, Math.round(mins));
  const h = Math.floor(mins / 60), m = mins % 60;
  return [h ? plural(h, 'ساعة', 'ساعتين', 'ساعات', 'ساعة') : '', m ? plural(m, 'دقيقة', 'دقيقتين', 'دقائق', 'دقيقة') : ''].filter(Boolean).join(' و') || 'أقل من دقيقة';
}
export const countText = (n) => plural(n, 'موعد واحد', 'موعدين', 'مواعيد', 'موعد');
export const taskText = (n) => plural(n, 'مهمة واحدة', 'مهمتين', 'مهام', 'مهمة');
export const endMin = (it) => (it.e ? toMin(it.e) : toMin(it.t) + 60);
export const byTime = (a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : (toMin(a.t) ?? -1) - (toMin(b.t) ?? -1));

/* ---------- items ---------- */
const S = (v, n) => v === undefined || (typeof v === 'string' && v.length <= n);
export const MAXP = 16; // photo pieces (the employee photo still uses at most 12)
export const THEMES = ['dark', 'light', 'auto'];
// Photos travel as a head item (eom / att) plus pieces (eom-0… / att-0…).
const PIECE = { eomc: /^eom-\d\d?$/, attc: /^att-\d\d?$/ };
const HEAD_OF = { eomc: 'eom', attc: 'att' };
const dim = (v) => v === undefined || (Number.isInteger(v) && v >= 1 && v <= 4000);
// One-of-a-kind items that stay until changed (not tied to a day).
const FIXED = new Set(['eom', 'eomc', 'eomt', 'cfg', 'att', 'attc', 'attt', 'attv', 'attd', 'attp', 'attl', 'attw', 'attr', 'fix', 'gh']);
export const VMAX = 200 * 1024 * 1024; // biggest video the panel sends
export const VLIB = 3; // videos kept in «المرفق»; one of them is on the screen
export const DLIB = 3; // PDF files kept in «المرفق»
export const LLIB = 6; // links kept in «المرفق»
// A PDF travels as ready page pictures (the phone draws them), so any TV can show it: see packPages.
export const PAGES_MT = 'application/x-ahdaf-pages';
export const DOC_MAX = 300; // pages
export const PMAX = 30; // photos kept in «المرفق» (shown one after the other)
export const PICS = 'photos'; // how «attw» and «attr» name them
const PIC_SZ = 5 * 1024 * 1024; // one photo (the panel makes them far smaller)
const okUrl = (u) => typeof u === 'string' && u.length <= 600 && /^https:\/\/[^\s"'<>\\]+$/.test(u);
function valid(it) {
  if (!it || typeof it.id !== 'string' || it.id.length > 40 || typeof it.v !== 'number') return false;
  if (it.x === 'eom' || it.x === 'att') return it.id === it.x && (!!it.del || (typeof it.k === 'string' && it.k.length <= 24 && Number.isInteger(it.n) && it.n >= 1 && it.n <= MAXP && /^image\/(webp|jpeg|png)$/.test(it.mt) && dim(it.w) && dim(it.h)));
  if (PIECE[it.x]) return PIECE[it.x].test(it.id) && Number.isInteger(it.i) && it.i >= 0 && it.i < MAXP && typeof it.of === 'string' && it.of.length <= 24
    && typeof it.b === 'string' && it.b.length <= 3000 && /^[A-Za-z0-9+/=]*$/.test(it.b);
  if (it.x === 'quote') return it.id === 'quote' && (!!it.del || (typeof it.q === 'string' && it.q.length >= 1 && it.q.length <= 200 && S(it.by, 60)));
  if (it.x === 'eomt') return it.id === 'eomt' && (!!it.del || (S(it.nm, 40) && S(it.msg, 300) && !!(it.nm || it.msg)));
  if (it.x === 'attt') return it.id === 'attt' && (!!it.del || (S(it.ti, 60) && S(it.msg, 300) && !!(it.ti || it.msg)));
  // «المرفق» videos: attv-1…3 are the saved ones, attv is the one on the screen. Only fingerprints travel here;
  // the files themselves go phone → TV directly.
  if (it.x === 'attv') return (it.id === 'attv' || /^attv-[1-3]$/.test(it.id)) && (!!it.del || (typeof it.hs === 'string' && /^[0-9a-f]{64}$/.test(it.hs)
    && Number.isInteger(it.sz) && it.sz > 0 && it.sz <= VMAX && typeof it.mt === 'string' && /^video\/[a-z0-9.+-]{1,40}$/.test(it.mt)
    && (it.n === undefined || (Number.isInteger(it.n) && it.n >= 1 && it.n <= VLIB))));
  // «المرفق» PDF files: pt says for each page whether it is upright (1) or wide (0), so its length is the page count
  if (it.x === 'attd') return /^attd-[1-3]$/.test(it.id) && (!!it.del || (typeof it.hs === 'string' && /^[0-9a-f]{64}$/.test(it.hs)
    && Number.isInteger(it.sz) && it.sz > 0 && it.sz <= VMAX && it.mt === PAGES_MT && typeof it.nm === 'string' && !!it.nm && it.nm.length <= 80
    && typeof it.pt === 'string' && it.pt.length <= DOC_MAX && /^[01]+$/.test(it.pt)));
  // «المرفق» links: md in = inside the screen, out = the TV leaves the screen for the site (sites that refuse to be framed)
  if (it.x === 'attl') return /^attl-[1-6]$/.test(it.id) && (!!it.del || (/^[a-z0-9]{6,16}$/.test(it.lid) && okUrl(it.u)
    && typeof it.nm === 'string' && !!it.nm && it.nm.length <= 60 && (it.md === 'in' || it.md === 'out')));
  // «المرفق» photos, all in one item: ph = their fingerprints one after the other, sz = their sizes. Each photo travels as its own file.
  if (it.x === 'attp') return it.id === 'attp' && (!!it.del || (Array.isArray(it.sz) && it.sz.length >= 1 && it.sz.length <= PMAX
    && it.sz.every((n) => Number.isInteger(n) && n > 0 && n <= PIC_SZ) && typeof it.ph === 'string' && it.ph.length === it.sz.length * 64 && /^[0-9a-f]+$/.test(it.ph)));
  // which file or link «المرفق» shows (none: the video, or the photo and words)
  if (it.x === 'attw') return it.id === 'attw' && (!!it.del || ((it.k === 'doc' || it.k === 'link' || it.k === 'pics') && typeof it.r === 'string' && /^[a-z0-9]{6,64}$/.test(it.r)));
  // the phone as a remote: page open or not, and where in the file / how big the site
  if (it.x === 'attr') return it.id === 'attr' && (it.op === 0 || it.op === 1) && typeof it.r === 'string' && /^[a-z0-9]{0,64}$/.test(it.r)
    && Number.isInteger(it.pg) && it.pg >= 1 && it.pg <= DOC_MAX && (it.hf === 0 || it.hf === 1) && Number.isInteger(it.z) && it.z >= 0 && it.z <= 3
    && Number.isInteger(it.rl) && it.rl >= 0;
  // «شاشة ثابتة» open or closed, from the phone
  if (it.x === 'fix') return it.id === 'fix' && (it.op === 0 || it.op === 1);
  // the video store's key, locked (see sealToken)
  if (it.x === 'gh') return it.id === 'gh' && (!!it.del || (typeof it.iv === 'string' && /^[A-Za-z0-9+/]{16}$/.test(it.iv)
    && typeof it.e === 'string' && it.e.length <= 600 && /^[A-Za-z0-9+/=]+$/.test(it.e)));
  if (it.x === 'cfg') return it.id === 'cfg' && THEMES.includes(it.th);
  if (it.x && !isTask(it)) return false;
  if (isTask(it)) return typeof it.dep === 'string' && it.dep.length <= 20 && S(it.dn, 40) && typeof it.ti === 'string' && S(it.ti, 200)
    && typeof it.p === 'number' && it.p >= 0 && it.p <= 100 && S(it.w, 160);
  return /^\d{4}-\d\d-\d\d$/.test(it.d) && (it.t === '' || /^\d\d:\d\d$/.test(it.t)) && (!it.e || /^\d\d:\d\d$/.test(it.e))
    && typeof it.k === 'string' && S(it.ti, 200) && S(it.tn, 40) && S(it.pl, 120) && S(it.w, 160);
}
// Still worth holding on to locally?
function keep(it, today) {
  if (FIXED.has(it.x)) return true;
  if (it.x === 'quote') return now(it.v).date >= addDays(today, -1); // a written quote is for its own day
  if (isTask(it)) {
    const age = Date.now() - it.v;
    if (it.del) return age < 30 * DAY; // remember deletions so an old phone can't bring a task back
    return it.p < 100 || age < DONE_DAYS * DAY;
  }
  return it.d >= addDays(today, -1);
}
// Still worth keeping alive on ntfy?
function refresh(it, today) {
  if (it.x === 'quote') return now(it.v).date >= today;
  if (FIXED.has(it.x)) return true; // pieces of an older photo are skipped in keepalive
  if (isTask(it)) return it.del ? Date.now() - it.v < 14 * DAY : keep(it, today);
  return it.d >= today;
}
export const taskVisible = (it) => isTask(it) && !it.del && keep(it, now().date);

export class Store {
  constructor(topic, { onChange = () => {}, onStatus = () => {}, sign = null } = {}) {
    Object.assign(this, { topic, onChange, onStatus, sign });
    this.key = 'scr:' + topic;
    this.map = new Map();
    for (const e of ls.get(this.key, [])) if (e && e.it && e.raw && valid(e.it)) this.map.set(e.it.id, e);
    this.queue = ls.get(this.key + ':q', []);
    this.online = null;
    this.beat = Date.now();
  }
  items() { return [...this.map.values()].map((e) => e.it).filter((it) => !it.del); }
  start() {
    this.prune();
    this.onChange();
    this.connect();
    setInterval(() => { if (Date.now() - this.beat > 150e3) this.connect(); }, 30e3); // stream went quiet
    setTimeout(() => this.keepalive(), 90e3);
    setInterval(() => this.keepalive(), 10 * 60e3);
    setInterval(() => { this.prune(); this.flush(); }, 30e3);
    this.flush();
  }
  status(on) { if (on !== this.online) { this.online = on; this.onStatus(on); } }
  connect() {
    this.beat = Date.now();
    if (this.es) this.es.close();
    if (!('EventSource' in window)) { this.poll(); clearInterval(this._pi); this._pi = setInterval(() => this.poll(), 45e3); return; }
    const es = (this.es = new EventSource(`${NTFY}/${this.topic}/sse?since=all`));
    const alive = () => { this.beat = Date.now(); this.status(true); };
    es.addEventListener('open', alive);
    es.addEventListener('keepalive', alive);
    es.onmessage = (ev) => { alive(); try { const m = JSON.parse(ev.data); if (m.event === 'message') this.ingest(m); } catch {} };
    es.onerror = () => { this.status(false); if (es.readyState === 2) setTimeout(() => { if (this.es === es) this.connect(); }, 20e3); };
  }
  async poll() {
    try {
      const r = await fetch(`${NTFY}/${this.topic}/json?poll=1&since=all`);
      if (!r.ok) throw 0;
      for (const line of (await r.text()).split('\n')) if (line.trim()) { const m = JSON.parse(line); if (m.event === 'message') await this.ingest(m); }
      this.beat = Date.now(); this.status(true);
    } catch { this.status(false); }
  }
  async ingest(m) {
    let env;
    try { env = JSON.parse(m.message); } catch { return; }
    // keep-alive bundles carry several signed items in one message
    if (env && Array.isArray(env.b)) { for (const sub of env.b.slice(0, 60)) await this.take(sub, m.expires); return; }
    await this.take(env, m.expires);
  }
  async take(env, expires = 0) {
    let it;
    if (!env || typeof env.p !== 'string' || typeof env.s !== 'string') return;
    if (!(await verify(env.p, env.s))) return;
    try { it = JSON.parse(env.p); } catch { return; }
    if (!valid(it)) return;
    const raw = ascii(JSON.stringify({ p: env.p, s: env.s }));
    const cur = this.map.get(it.id);
    if (cur && it.v === cur.it.v) { cur.exp = Math.max(cur.exp || 0, expires); this.save(); return; }
    if (cur && it.v < cur.it.v) return;
    if (!keep(it, now().date)) return;
    this.map.set(it.id, { it, raw, exp: expires });
    this.save(); this.changed();
  }
  changed() { clearTimeout(this._ct); this._ct = setTimeout(() => this.onChange(), 50); }
  save() { clearTimeout(this._st); this._st = setTimeout(() => ls.set(this.key, [...this.map.values()]), 300); }
  prune() {
    const today = now().date;
    let gone = false;
    for (const [id, e] of this.map) if (!keep(e.it, today)) { this.map.delete(id); gone = true; }
    if (gone) { this.save(); this.changed(); }
  }
  async publish(it) { return this.post(await this.sealed(it)); }
  post(raw) { this.queue.push(raw); ls.set(this.key + ':q', this.queue); return this.flush(); }
  // signed and kept here, not posted (the remote sends it straight to the screen first)
  async sealed(it) {
    const cur = this.map.get(it.id);
    it = { ...it, v: Math.max(Date.now(), (cur ? cur.it.v : 0) + 1) };
    const p = JSON.stringify(it);
    const raw = ascii(JSON.stringify({ p, s: await this.sign(p) }));
    this.map.set(it.id, { it, raw, exp: 0 });
    this.save(); this.changed();
    if (this.onSealed) this.onSealed(it, raw);
    return raw;
  }
  async flush() {
    if (this._fl || !this.queue.length) return !this.queue.length;
    this._fl = true;
    try {
      while (this.queue.length) {
        const r = await fetch(`${NTFY}/${this.topic}`, { method: 'POST', body: this.queue[0] });
        if (!r.ok) throw 0;
        const m = await r.json();
        this.queue.shift(); ls.set(this.key + ':q', this.queue);
        await this.ingest(m);
      }
      this.status(true);
      return true;
    } catch { this.status(false); return false; }
    finally { this._fl = false; this.onStatus(this.online); }
  }
  // Re-post (same signed text) anything still relevant whose copy on ntfy runs out within 4 hours.
  // Items go out packed several to a message, to stay far below ntfy's daily message limit.
  async keepalive() {
    if (this._ka) return;
    this._ka = true;
    try {
      await new Promise((r) => setTimeout(r, 3000 + Math.random() * 25000)); // let another open screen go first
      const today = now().date, cutoff = Date.now() / 1000 + 4 * 3600;
      const current = (e) => { const hd = HEAD_OF[e.it.x] && this.map.get(HEAD_OF[e.it.x]); return !HEAD_OF[e.it.x] || (hd && !hd.it.del && e.it.of === hd.it.k); };
      const due = [...this.map.values()].filter((e) => refresh(e.it, today) && current(e) && (!e.exp || e.exp < cutoff) && !this.queue.some((q) => q.includes(e.raw)));
      let pack = [], size = 0;
      const out = () => { if (pack.length) this.queue.push(pack.length === 1 ? pack[0] : `{"b":[${pack.join(',')}]}`); pack = []; size = 0; };
      for (const e of due) { if (size + e.raw.length > 3700) out(); pack.push(e.raw); size += e.raw.length + 1; }
      out();
      if (due.length) { ls.set(this.key + ':q', this.queue); this.flush(); }
    } finally { this._ka = false; }
  }
}

// Today's quote: the one written in the panel today, otherwise the next one from the list.
export function writtenQuote(store) {
  const e = store.map.get('quote');
  return e && !e.it.del && now(e.it.v).date === now().date ? e.it : null;
}
export function autoQuote(date = now().date) {
  const n = Math.round((D(date) - D(QUOTES_START)) / DAY);
  return { ...QUOTES[((n % QUOTES.length) + QUOTES.length) % QUOTES.length], auto: true };
}
export const quoteOf = (store) => writtenQuote(store) || autoQuote();

export function eomText(store) {
  const e = store.map.get('eomt');
  return e && !e.it.del ? e.it : null;
}

// Screen look: داكن / عادي / تلقائي (عادي from 6 in the morning to 6 in the evening)
export function themeSetting(store) {
  const e = store && store.map.get('cfg');
  return e ? e.it.th : 'dark';
}
export function themeNow(store) {
  const th = themeSetting(store);
  if (th !== 'auto') return th;
  const h = now().h;
  return h >= 6 && h < 18 ? 'light' : 'dark';
}

// A photo travels as a few signed pieces; null until all of them are here.
function photoOf(store, head) {
  const e = store.map.get(head);
  if (!e || e.it.del) return null;
  const parts = [];
  for (let i = 0; i < e.it.n; i++) {
    const c = store.map.get(head + '-' + i);
    if (!c || c.it.of !== e.it.k) return null;
    parts.push(c.it.b);
  }
  return `data:${e.it.mt};base64,${parts.join('')}`;
}
export const eomPhoto = (store) => photoOf(store, 'eom');

// «المرفق»: a photo with a title and words, opened from the button at the bottom right of the screen.
export function attPhoto(store) {
  const src = photoOf(store, 'att');
  if (!src) return null;
  const it = store.map.get('att').it;
  return { src, w: it.w || 1, h: it.h || 1 };
}
export function attText(store) {
  const e = store.map.get('attt');
  return e && !e.it.del ? e.it : null;
}

// the saved photos, in order: [{ hs, sz, mt }]
const photosIn = (it) => it.sz.map((sz, i) => ({ hs: it.ph.slice(i * 64, i * 64 + 64), sz, mt: 'image/jpeg' }));
export function attPhotos(store) {
  const e = store && store.map.get('attp');
  return e && !e.it.del ? photosIn(e.it) : [];
}
// the photos, file or link «المرفق» shows now: { k: 'pics' | 'doc' | 'link', r, it }, or null
export function attPick(store) {
  const w = store && store.map.get('attw');
  if (!w || w.it.del) return null;
  const { k, r } = w.it;
  if (k === 'pics') { const n = attPhotos(store).length; return n && r === PICS ? { k, r, it: { nm: 'الصور', pt: '0'.repeat(n) } } : null; }
  const e = (k === 'doc' ? DOCS : LINKS).map((id) => store.map.get(id)).find((x) => x && !x.it.del && (k === 'doc' ? x.it.hs : x.it.lid) === r);
  return e ? { k, r, it: e.it } : null;
}
// the video «المرفق» shows now (one of the saved ones), or null
export function attVideo(store) {
  const e = store && store.map.get('attv');
  return e && !e.it.del && !attPick(store) ? e.it : null;
}
const slots = (store, ids) => ids.map((id) => { const e = store && store.map.get(id); return e && !e.it.del ? e : null; });
export const attDocs = (store) => slots(store, DOCS);
export const attLinks = (store) => slots(store, LINKS);
// the saved videos, slot 1…3: the store entry, or null for an empty slot
export function attVideos(store) {
  return Array.from({ length: VLIB }, (_, i) => { const e = store && store.map.get(`attv-${i + 1}`); return e && !e.it.del ? e : null; });
}
// fingerprints still in use (null = nothing heard about videos yet, so keep everything)
export const VIDS = ['attv', ...Array.from({ length: VLIB }, (_, i) => `attv-${i + 1}`)];
export const DOCS = Array.from({ length: DLIB }, (_, i) => `attd-${i + 1}`);
export const LINKS = Array.from({ length: LLIB }, (_, i) => `attl-${i + 1}`);
export const FILES = [...VIDS, ...DOCS]; // everything that travels as a file
export function fileHashes(store) {
  if (!store || ![...FILES, 'attp'].some((id) => store.map.has(id))) return null;
  return [...new Set([...FILES.map((id) => store.map.get(id)).filter((e) => e && !e.it.del).map((e) => e.it.hs), ...attPhotos(store).map((p) => p.hs)])];
}
// the file with this fingerprint: { hs, sz, mt, raw (the signed item that vouches for it) }, or null
export function fileOf(store, hs) {
  const e = FILES.map((id) => store.map.get(id)).find((e) => e && !e.it.del && e.it.hs === hs);
  if (e) return { hs, sz: e.it.sz, mt: e.it.mt, raw: e.raw };
  const p = attPhotos(store).find((p) => p.hs === hs);
  return p ? { ...p, raw: store.map.get('attp').raw } : null;
}
// what a signed item lets through: a photo is named next to the item, the others are the item's own file
export const fileIn = (it, hs) => (it.del ? null : it.x === 'attp' ? photosIn(it).find((p) => p.hs === hs) || null : it.x === 'attv' || it.x === 'attd' ? { hs: it.hs, sz: it.sz, mt: it.mt } : null);

/* ---------- a PDF as page pictures: 'AHDP' + header length + header [{w,h,n}] + the JPEGs one after the other ---------- */
export function packPages(pages) { // [{ w, h, blob }]
  const hd = enc.encode(JSON.stringify(pages.map((p) => ({ w: p.w, h: p.h, n: p.blob.size }))));
  const len = new Uint8Array(4);
  new DataView(len.buffer).setUint32(0, hd.length, true);
  return new Blob([enc.encode('AHDP'), len, hd, ...pages.map((p) => p.blob)], { type: PAGES_MT });
}
// page list with each picture's place in the file; null if it isn't one of ours
export async function readPages(blob) {
  try {
    const top = await blob.slice(0, 8).arrayBuffer();
    if (new TextDecoder().decode(top.slice(0, 4)) !== 'AHDP') return null;
    const n = new DataView(top).getUint32(4, true);
    if (!n || n > 1 << 16) return null;
    let at = 8 + n;
    const out = JSON.parse(new TextDecoder().decode(await blob.slice(8, at).arrayBuffer())).map((p) => { const q = { w: p.w, h: p.h, a: at, b: at + p.n }; at += p.n; return q; });
    return out.length && at === blob.size ? out : null;
  } catch { return null; }
}
export const pagePic = (blob, p) => blob.slice(p.a, p.b, 'image/jpeg');
// one step forward or back in a file. Enlarged (z = 1), an upright page is read in two halves: top, then bottom.
export function docStep(pos, pt, dir) {
  const halves = (pg) => pos.z === 1 && pt[pg - 1] === '1';
  let { pg, hf } = pos;
  if (dir > 0) { if (halves(pg) && !hf) hf = 1; else if (pg < pt.length) { pg++; hf = 0; } }
  else if (halves(pg) && hf) hf = 0;
  else if (pg > 1) { pg--; hf = halves(pg) ? 1 : 0; }
  return { ...pos, pg, hf };
}
// Photos go round: after the last one comes the first. For them z = 1 means they change by themselves.
export const picStep = (pos, n, dir) => ({ ...pos, pg: ((Math.min(pos.pg, n) - 1 + dir + n) % n) + 1, hf: 0 });
export const PIC_SECS = 8;
// where a file, site or set of photos starts
export const freshPos = (r) => ({ r, pg: 1, hf: 0, z: r === PICS ? 1 : 0, rl: 0 });

/* ---------- links ---------- */
export const SITE_ZOOM = [1, 1.25, 1.5, 2];
const hostIs = (h, list) => list.some((d) => h === d || h.endsWith('.' + d));
// Sites known to refuse being shown inside another page (checked 2026-12-14): the TV has to leave the screen for them.
const OUTSIDE = ['google.com', 'google.com.sa', 'instagram.com', 'x.com', 'twitter.com', 'tiktok.com', 'snapchat.com', 'linkedin.com', 'facebook.com', 'whatsapp.com',
  'claude.ai', 'chatgpt.com', 'canvasksa.com', 'kooora.com', 'chess.com', 'poki.com', 'crazygames.com', 'behance.net', 'play2048.co', 'geoguessr.com', 'etimad.sa',
  'aawsat.com', 'argaam.com', 'sabq.org', 'netflix.com', 'youtube.com', 'canva.com'];
// what the person pasted → { u, md, host }, or { err }
export function readLink(text) {
  let t = String(text || '').trim();
  if (!t) return { err: 'الصق الرابط أول' };
  if (!/^[a-z][a-z0-9+.-]*:/i.test(t) || /^[a-z0-9.-]+\.[a-z]{2,}:\d/i.test(t)) t = 'https://' + t;
  let u;
  try { u = new URL(t); } catch { return { err: 'الرابط مو صحيح، انسخه مرة ثانية' }; }
  if (u.protocol === 'http:') u.protocol = 'https:';
  if (u.protocol !== 'https:' || !/\.[a-z\u0600-\u06ff-]{2,}$/i.test(u.hostname) || u.username || u.password) return { err: 'الرابط مو صحيح، انسخه مرة ثانية' };
  const host = u.hostname.replace(/^www\./, '');
  const inside = framed(u, host);
  const out = { u: inside || u.href, md: inside || !hostIs(host, OUTSIDE) ? 'in' : 'out', host };
  return okUrl(out.u) ? out : { err: 'الرابط طويل أو فيه رموز ما تنفع' };
}
// some sites refuse their normal page but offer one made to be shown inside others
function framed(u, host) {
  const p = u.pathname, id = (re) => (p.match(re) || [])[1];
  if (hostIs(host, ['youtube.com']) || host === 'youtu.be') {
    const v = host === 'youtu.be' ? id(/^\/([\w-]{6,20})/) : u.searchParams.get('v') || id(/^\/(?:shorts|live|embed)\/([\w-]{6,20})/);
    const list = u.searchParams.get('list'), at = parseInt(u.searchParams.get('t') || u.searchParams.get('start') || '', 10);
    if (v && /^[\w-]{6,20}$/.test(v)) return `https://www.youtube.com/embed/${v}?autoplay=1&rel=0${list && /^[\w-]+$/.test(list) ? '&list=' + list : ''}${at > 0 ? '&start=' + at : ''}`;
    if (list && /^[\w-]+$/.test(list)) return `https://www.youtube.com/embed/videoseries?list=${list}&autoplay=1&rel=0`;
  }
  if (host === 'docs.google.com') {
    const m = p.match(/^\/(presentation|document|spreadsheets)\/d\/([\w-]{20,})/);
    if (m && m[2] !== 'e') return `https://docs.google.com/${m[1]}/d/${m[2]}/${m[1] === 'presentation' ? 'embed' : 'preview'}`;
    if (/^\/forms\//.test(p) || /\/pub(html|embed)?$/.test(p)) return u.href;
  }
  if (host === 'drive.google.com') { const f = id(/^\/file\/d\/([\w-]{20,})/) || u.searchParams.get('id'); if (f && /^[\w-]{20,}$/.test(f)) return `https://drive.google.com/file/d/${f}/preview`; }
  if (host === 'canva.com') { const m = p.match(/^\/design\/([\w-]+)\/([\w-]+)\/(view|watch)/); if (m) return `https://www.canva.com/design/${m[1]}/${m[2]}/${m[3]}?embed`; }
  if (host === 'instagram.com') { const m = p.match(/^\/(?:[\w.]+\/)?(p|reel)\/([\w-]+)/); if (m) return `https://www.instagram.com/${m[1]}/${m[2]}/embed/`; }
  if (host === 'tiktok.com') { const v = id(/^\/@[\w.-]+\/video\/(\d+)/); if (v) return `https://www.tiktok.com/player/v1/${v}?autoplay=1`; }
  if (host === 'vimeo.com') { const v = id(/^\/(\d+)/); if (v) return `https://player.vimeo.com/video/${v}?autoplay=1`; }
  if (host === 'google.com' && /^\/maps\/(embed|d\/embed)/.test(p)) return u.href;
  return null;
}

/* ---------- «المرفق» video: sent from the phone straight to the TV (PeerJS), kept on each side in IndexedDB ---------- */
export async function sha256hex(buf) {
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', buf))].map((b) => b.toString(16).padStart(2, '0')).join('');
}
// Up to 4 open screens per board, each on its own slot (the TV and, say, a laptop showing the same board)
export const VSLOTS = 4;
export async function videoPeerId(topic, slot) {
  const hx = await sha256hex(new TextEncoder().encode('ahdafscr-video:' + topic));
  return `ahdafscr-v-${hx.slice(0, 24)}-${slot}`;
}
export const VCHUNK = 16 * 1024;
// open a connection to one screen slot (null if nobody is there; why.blocked: no clear answer, a screen may be there)
export function reach(peer, id, why = {}) {
  return new Promise((res) => {
    const c = peer.connect(id, { reliable: true, serialization: 'raw' });
    const done = (v) => { clearTimeout(t); peer.off('error', onErr); if (!v) { try { c.close(); } catch {} } res(v); };
    const onErr = (e) => { if (e.type === 'peer-unavailable' && String(e.message).includes(id)) done(null); };
    const t = setTimeout(() => { why.blocked = true; done(null); }, 12000);
    peer.on('error', onErr);
    c.on('open', () => done(c));
    c.on('error', () => done(null));
  });
}
// one video over an open connection (panel → screen, or screen → screen); resolves with the screen's last word (ok / have / full / bad / lost …)
export function pushVideo(c, raw, blob, onProg, hs) { // hs: which photo, when raw is the photos' item
  return new Promise((res) => {
    let timer, started = false, over = false;
    const finish = (m) => { if (over) return; over = true; clearTimeout(timer); c.off('data', onData); c.off('close', onClose); res(m); };
    const wait = (ms = 60000) => { clearTimeout(timer); timer = setTimeout(() => finish({ t: 'lost' }), ms); };
    const nap = () => new Promise((r) => setTimeout(r, 15));
    const onClose = () => finish({ t: 'lost' });
    const onData = async (d) => {
      let m;
      try { m = JSON.parse(d); } catch { return; }
      wait();
      if (m.t === 'got') onProg(Math.min(0.99, m.n / blob.size));
      else if (m.t === 'send' && !blob) finish({ t: 'missing' }); // the screen needs it, but it isn't on this phone
      else if (m.t === 'send' && !started) {
        started = true;
        const dc = c.dataChannel, STEP = 1 << 20;
        try {
          for (let a = 0; a < blob.size && !over; a += STEP) {
            const buf = await blob.slice(a, a + STEP).arrayBuffer();
            for (let b = 0; b < buf.byteLength && !over; b += VCHUNK) {
              while (!over && ((dc && dc.bufferedAmount > 4 * VCHUNK * 64) || c.bufferSize > 0)) await nap();
              c.send(buf.slice(b, b + VCHUNK));
            }
            wait();
          }
          if (!over) { c.send(JSON.stringify({ t: 'end' })); onProg(1); }
        } catch { finish({ t: 'lost' }); }
      } else if (m.t !== 'send') finish(m);
    };
    wait(20000); // a screen that is on answers the first word at once
    c.on('close', onClose);
    c.on('data', onData);
    try { c.send(JSON.stringify({ t: 'hi', raw, hs })); } catch { finish({ t: 'lost' }); }
  });
}
// saved videos of a board, by fingerprint: { hs, mt, blob } (blob null: this screen can't play it)
export function videoDB(topic) {
  if (!window.indexedDB) return { get: async () => null, put: async () => { throw new Error('no storage'); }, keep: async () => {} };
  let dbp;
  const open = () => (dbp ||= new Promise((res, rej) => {
    const r = indexedDB.open('scr-video', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('v');
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  }));
  const run = async (mode, fn) => {
    const db = await open();
    return new Promise((res, rej) => {
      const t = db.transaction('v', mode), req = fn(t.objectStore('v'));
      t.oncomplete = () => res(req && req.result);
      t.onerror = t.onabort = () => rej(t.error);
    });
  };
  const K = (hs) => topic + '#' + hs;
  return {
    async get(hs) {
      try {
        const v = await run('readonly', (st) => st.get(K(hs)));
        if (v) return v;
        const old = await run('readonly', (st) => st.get(topic)); // kept by the one-video version, under the board's name
        return old && old.hs === hs ? old : null;
      } catch { return null; }
    },
    put: (v) => run('readwrite', (st) => st.put(v, K(v.hs))),
    // throw away this board's videos that are no longer in use
    async keep(list) {
      try {
        // the one-video version's copy stays where it is while in use (no second copy: a TV has little room)
        const keys = await run('readonly', (st) => st.getAllKeys());
        const old = keys.includes(topic) ? await run('readonly', (st) => st.get(topic)) : null;
        const gone = keys.filter((k) => (k === topic && !(old && list.includes(old.hs)))
          || (typeof k === 'string' && k.startsWith(topic + '#') && !list.includes(k.slice(topic.length + 1))));
        if (gone.length) await run('readwrite', (st) => { gone.forEach((k) => st.delete(k)); });
      } catch {}
    },
  };
}

/* ---------- the video store: a private GitHub repo, so a screen gets a video even if it was off when it was added ----------
   The panel uploads there; every screen downloads from there (and checks the fingerprint before showing anything).
   Its key travels on the board («gh»), locked with a key made from the board name: every screen of the board can use it. */
export const MEDIA_REPO = 'AhdafMarketing/ahdaf-screen-media';
export const MEDIA_API = `https://api.github.com/repos/${MEDIA_REPO}`;
export const MEDIA_MAX = 95 * 1024 * 1024;
// GitHub refuses one upload much over 32 MB, so a video goes up (and comes down) in pieces of 16 MB.
export const MEDIA_PART = 16 * 1024 * 1024;
export const mediaParts = (sz) => Math.max(1, Math.ceil(sz / MEDIA_PART));
export const mediaPath = (hs, mt, i) => `v/${hs}.${i}.${mt === PAGES_MT ? 'pages' : /^image\//.test(mt || '') ? 'jpg' : /webm/.test(mt || '') ? 'webm' : 'mp4'}`;
const toB64 = (buf) => { let s = ''; const a = new Uint8Array(buf); for (let i = 0; i < a.length; i++) s += String.fromCharCode(a[i]); return btoa(s); };
const fromB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
async function boardKey(topic) {
  const raw = await crypto.subtle.digest('SHA-256', enc.encode('ahdafscr-media:' + topic));
  return crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
}
export async function sealToken(topic, tok) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  return { iv: toB64(iv), e: toB64(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await boardKey(topic), enc.encode(tok))) };
}
export async function mediaToken(store) {
  const e = store && store.map.get('gh');
  if (!e || e.it.del) return null;
  try { return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(e.it.iv) }, await boardKey(store.topic), fromB64(e.it.e))); }
  catch { return null; }
}
export const ghHeaders = (tok, accept = 'application/vnd.github+json') => ({ Authorization: 'Bearer ' + tok, Accept: accept });
// the file itself, or null if the store hasn't got it
export async function mediaGet(tok, hs, mt, sz) {
  const parts = [];
  for (let i = 0; i < mediaParts(sz); i++) {
    const r = await fetch(`${MEDIA_API}/contents/${mediaPath(hs, mt, i)}`, { headers: ghHeaders(tok, 'application/vnd.github.raw+json'), cache: 'no-store' });
    if (r.status === 404) return null;
    if (!r.ok) throw Object.assign(new Error('store ' + r.status), { status: r.status });
    parts.push(await r.arrayBuffer());
  }
  return new Blob(parts, { type: mt });
}
// Ask a screen for a video it holds. It sends it the usual way ('hi', pieces, 'end'); the fingerprint is checked here.
export function pullVideo(c, hs, sz, onProg) {
  return new Promise((res) => {
    let parts = [], got = 0, mark = 0, t, over = false, sending = false;
    const end = (b) => { if (over) return; over = true; clearTimeout(t); c.off('data', onData); c.off('close', onClose); res(b); };
    const wait = (ms) => { clearTimeout(t); t = setTimeout(() => end(null), ms); };
    const say = (m) => { try { c.send(JSON.stringify(m)); } catch { end(null); } };
    const onClose = () => end(null);
    const onData = async (d) => {
      wait(60e3);
      if (typeof d !== 'string') {
        if (!sending) return;
        got += d.byteLength ?? d.size ?? 0;
        if (got > sz) { say({ t: 'bad' }); return end(null); }
        parts.push(d);
        if (got - mark >= 1 << 20) { mark = got; say({ t: 'got', n: got }); onProg(Math.min(0.99, got / sz)); }
        return;
      }
      let m;
      try { m = JSON.parse(d); } catch { return; }
      if (m.t === 'none') return end(null);
      if (m.t === 'hi' && !sending) { sending = true; return say({ t: 'send' }); }
      if (m.t === 'end' && sending) {
        const buf = await new Blob(parts).arrayBuffer();
        parts = [];
        if (buf.byteLength !== sz || (await sha256hex(buf)) !== hs) { say({ t: 'bad' }); return end(null); }
        say({ t: 'ok', play: true });
        onProg(1);
        end(new Blob([buf]));
      }
    };
    c.on('data', onData);
    c.on('close', onClose);
    wait(10e3); // a screen with older code doesn't answer at all
    say({ t: 'pull', hs });
  });
}

/* ---------- pairing a TV with a short code ---------- */

export async function pairSend(code, topic, sign) {
  const p = JSON.stringify({ t: topic, c: code, v: Date.now() });
  const r = await fetch(`${NTFY}/${PAIR}${code}`, { method: 'POST', body: ascii(JSON.stringify({ p, s: await sign(p) })) });
  return r.ok;
}
export function pairListen(code, onTopic) {
  const es = new EventSource(`${NTFY}/${PAIR}${code}/sse`);
  es.onmessage = async (ev) => {
    try {
      const m = JSON.parse(ev.data);
      if (m.event !== 'message') return;
      const env = JSON.parse(m.message);
      if (!(await verify(env.p, env.s))) return;
      const x = JSON.parse(env.p);
      if (x.c === code && Math.abs(Date.now() - x.v) < 30 * 60e3 && okTopic(x.t)) { es.close(); onTopic(x.t); }
    } catch {}
  };
  return () => es.close();
}
