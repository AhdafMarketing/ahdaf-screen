import { Store, TYPES, ls, esc, okTopic, makeSigner, now, addDays, toMin, fromMin, clock, fmtT, weekday, dayMonth,
  dayLabel, countText, endMin, byTime, typeOf, typeName, pairSend, DEPS, depName, taskVisible, taskText, isSched, eomPhoto, eomText, attPhoto, attText, writtenQuote, autoQuote, themeSetting, MAXP,
  attVideo, attVideos, attPick, attPhotos, attDocs, attLinks, fileHashes, fileOf, PICS, PMAX, picStep, freshPos, mediaGet, PAGES_MT, DOC_MAX, packPages, readPages, pagePic, docStep, SITE_ZOOM, readLink, videoDB, videoPeerId, sha256hex, reach, pushVideo, VSLOTS,
  MEDIA_API, MEDIA_MAX, MEDIA_PART, mediaParts, mediaPath, mediaToken, sealToken, ghHeaders, pullVideo } from './common.js?v=20261217-125233';
import { castPanel } from './cast.js?v=20261217-125233';

const $ = (id) => document.getElementById(id);
const TIMES = ['09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00'];
const DURS = [[30, 'نص ساعة'], [60, 'ساعة'], [90, 'ساعة ونص'], [120, 'ساعتين'], [180, '3 ساعات'], ['other', 'أخرى']];
const PLACES = ['قاعة الاجتماعات', 'أونلاين', 'عند العميل'];

/* ---------- key + board from the private link ---------- */
const h = new URLSearchParams(location.hash.slice(1));
if (h.get('k') && okTopic(h.get('t'))) { ls.set('ed:k', h.get('k')); ls.set('ed:t', h.get('t')); }
const topic = ls.get('ed:t');
const sign = okTopic(topic) && ls.get('ed:k') ? await makeSigner(ls.get('ed:k')) : null;

if (!sign) {
  $('locked').hidden = false;
  $('st').textContent = 'بدون صلاحية';
  $('st').classList.add('off');
  $('view').hidden = true;
} else {
  $('app').hidden = false;
  start();
}

function start() {
  const screenUrl = new URL('index.html#t=' + topic, location.href).href;
  const adminUrl = new URL(`edit.html#t=${topic}&k=${ls.get('ed:k')}`, location.href).href;
  $('view').href = screenUrl;

  let store;
  const f = blank();
  function blank(keepDay) {
    return { id: null, k: 'meeting', tn: '', ti: '', d: keepDay || now().date, dOther: false, t: '', tMode: '', dur: 60, e: '', pl: '', w: '' };
  }

  /* ---------- chips ---------- */
  function chips(box, list, isOn, onPick) {
    box.innerHTML = list.map(([v, label], i) => `<button type="button" class="chip${isOn(v) ? ' on' : ''}" data-i="${i}">${label}</button>`).join('');
    box.onclick = (e) => { const b = e.target.closest('.chip'); if (b) { onPick(list[+b.dataset.i][0]); paint(); } };
  }

  function paint() {
    const today = now().date;
    const notice = f.k === 'notice';
    chips($('types'), TYPES.map((t) => [t.k, `<i style="--c:${t.c === '#FFFFFF' ? '#1A033F' : t.c}"></i>${t.n}`]), (v) => v === f.k, (v) => { f.k = v; });
    $('tn').hidden = f.k !== 'other';
    $('tiLbl').textContent = notice ? 'نص الإعلان' : 'العنوان';
    $('ti').placeholder = notice ? 'مثلًا: الخميس الدوام لين الساعة 2' : 'مثلًا: اجتماع مع فريق العميل';

    const dayList = [0, 1, 2, 3, 4, 5, 6].map((n) => { const d = addDays(today, n); return [d, n < 2 ? dayLabel(d, today) : `${weekday(d)} <small>${dayMonth(d).split(' ')[0]}</small>`]; });
    dayList.push(['other', 'تاريخ ثاني']);
    chips($('days'), dayList, (v) => (v === 'other' ? f.dOther : !f.dOther && v === f.d), (v) => {
      if (v === 'other') { f.dOther = true; $('dIn').value = f.d; } else { f.dOther = false; f.d = v; }
    });
    $('dIn').hidden = !f.dOther;
    $('dIn').min = today;

    $('timeBox').hidden = $('moreBox').hidden = notice;
    const tl = TIMES.map((t) => [t, `${clock(t).hm.replace(':00', '')} ${clock(t).ap}`]);
    tl.push(['other', 'وقت ثاني'], ['allday', 'طول اليوم']);
    chips($('times'), tl, (v) => v === f.tMode, (v) => {
      f.tMode = v;
      if (v === 'other') { $('tIn').value = f.t || ''; setTimeout(() => $('tIn').focus(), 30); }
      else if (v !== 'allday') f.t = v;
    });
    $('tIn').hidden = f.tMode !== 'other';
    $('durF').hidden = f.tMode === 'allday';
    chips($('durs'), DURS, (v) => v === f.dur, (v) => { f.dur = v; if (v === 'other') { $('eIn').value = f.e || ''; } });
    $('eBox').hidden = f.dur !== 'other';

    const recent = ls.get('ed:places', []);
    const places = [...new Set([...recent, ...PLACES])].slice(0, 6);
    $('places').innerHTML = places.map((p) => `<button type="button" class="chip">${esc(p)}</button>`).join('');
    $('places').onclick = (e) => { const b = e.target.closest('.chip'); if (b) { $('pl').value = f.pl = b.textContent; } };

    const editing = !!f.id;
    $('ftitle').textContent = editing ? (notice ? 'تعديل الإعلان' : 'تعديل الموعد') : notice ? 'إعلان جديد' : 'موعد جديد';
    $('save').textContent = editing ? 'احفظ التعديل' : 'انشر على الشاشة';
    $('del').hidden = $('cancel').hidden = !editing;
  }

  // typed fields
  const bind = (id, key) => $(id).addEventListener('input', (e) => { f[key] = e.target.value; });
  bind('tn', 'tn'); bind('ti', 'ti'); bind('pl', 'pl'); bind('w', 'w');
  $('dIn').addEventListener('change', (e) => { if (e.target.value) f.d = e.target.value; });
  $('tIn').addEventListener('change', (e) => { f.t = e.target.value; });
  $('eIn').addEventListener('change', (e) => { f.e = e.target.value; });

  function fill(it) {
    Object.assign(f, blank(), { id: it.id, k: it.k, tn: it.tn || '', ti: it.ti, d: it.d, pl: it.pl || '', w: it.w || '' });
    f.dOther = it.d > addDays(now().date, 6) || it.d < now().date;
    f.t = it.t;
    f.tMode = !it.t ? (it.k === 'notice' ? '' : 'allday') : TIMES.includes(it.t) ? it.t : 'other';
    if (it.t && it.e) {
      const diff = toMin(it.e) - toMin(it.t);
      f.dur = DURS.some(([v]) => v === diff) ? diff : 'other';
      f.e = it.e;
    }
    for (const id of ['tn', 'ti', 'pl', 'w']) $(id).value = f[id];
    $('dIn').value = f.d; $('tIn').value = f.t; $('eIn').value = f.e;
    paint(); renderList();
    scrollTo({ top: 0, behavior: 'smooth' });
  }
  function reset() {
    Object.assign(f, blank(f.d));
    for (const id of ['tn', 'ti', 'pl', 'w']) $(id).value = '';
    $('err').hidden = true;
    paint(); renderList();
  }
  $('cancel').onclick = reset;

  function fail(msg) { $('err').textContent = msg; $('err').hidden = false; }

  $('save').onclick = async () => {
    $('err').hidden = true;
    const notice = f.k === 'notice';
    const ti = f.ti.trim();
    if (!ti) return fail(notice ? 'اكتب نص الإعلان' : 'اكتب عنوان الموعد'), $('ti').focus();
    if (f.k === 'other' && !f.tn.trim()) return fail('اكتب النوع'), $('tn').focus();
    if (!/^\d{4}-\d\d-\d\d$/.test(f.d)) return fail('اختر اليوم');
    let t = '', e = '';
    if (!notice) {
      if (!f.tMode) return fail('اختر الساعة، أو «طول اليوم»');
      if (f.tMode !== 'allday') {
        t = f.tMode === 'other' ? $('tIn').value : f.tMode;
        if (!/^\d\d:\d\d$/.test(t)) return fail('اكتب الساعة');
        if (f.dur === 'other') {
          e = $('eIn').value;
          if (e && toMin(e) <= toMin(t)) return fail('وقت النهاية لازم يكون بعد البداية');
        } else e = fromMin(Math.min(toMin(t) + f.dur, 23 * 60 + 59));
      }
    }
    const item = { id: f.id || Date.now().toString(36) + Math.random().toString(36).slice(2, 7), k: f.k, ti, d: f.d, t, e };
    if (f.k === 'other') item.tn = f.tn.trim();
    if (!notice && f.pl.trim()) item.pl = f.pl.trim();
    if (!notice && f.w.trim()) item.w = f.w.trim();
    if (item.pl) ls.set('ed:places', [item.pl, ...ls.get('ed:places', []).filter((p) => p !== item.pl)].slice(0, 6));

    $('save').disabled = true;
    const ok = await store.publish(item);
    $('save').disabled = false;
    toast(ok ? (f.id ? 'تعدّل على الشاشة ✓' : 'طلع على الشاشة ✓') : 'انحفظ، وبيطلع أول ما يرجع النت');
    reset();
  };

  $('del').onclick = async () => {
    const it = store.items().find((x) => x.id === f.id);
    if (!it || !confirm(`تحذف «${it.ti}» من الشاشة؟`)) return;
    const ok = await store.publish({ ...it, del: 1 });
    toast(ok ? 'انحذف من الشاشة' : 'انحذف، وبيتحدث أول ما يرجع النت');
    reset();
  };

  /* ---------- list of what's on the board ---------- */
  function renderList() {
    const n = now(), today = n.date;
    const items = store.items().filter((it) => isSched(it) && it.d >= today).sort(byTime);
    const upcoming = items.filter((it) => !(it.d === today && it.t && endMin(it) <= n.min));
    $('cnt').textContent = upcoming.length ? countText(upcoming.length) + ' جاية' : '';
    if (!items.length) { $('list').innerHTML = `<p class="empty">الشاشة فاضية. أول موعد تضيفه يطلع عليها على طول.</p>`; return; }
    const groups = [];
    for (const it of items) { let g = groups[groups.length - 1]; if (!g || g.d !== it.d) groups.push((g = { d: it.d, items: [] })); g.items.push(it); }
    $('list').innerHTML = groups.map((g) => `<div class="grp"><div class="grp-h">${dayLabel(g.d, today)}<span>${weekday(g.d)} ${esc(dayMonth(g.d))}</span></div>
      ${g.items.map((it) => {
        const c = clock(it.t);
        const past = it.d === today && it.t && endMin(it) <= n.min;
        const t = it.k === 'notice' ? 'إعلان' : c ? `<bdi>${c.hm}</bdi><small>${c.ap}</small>` : 'طول اليوم';
        const sub = [typeName(it), it.e ? 'لين ' + fmtT(it.e) : '', it.pl, it.w].filter(Boolean).map(esc).join(' · ');
        const col = typeOf(it.k).c === '#FFFFFF' ? '#1A033F' : typeOf(it.k).c;
        return `<button type="button" class="it${past ? ' past' : ''}${it.id === f.id ? ' sel' : ''}" data-id="${esc(it.id)}"><div class="t">${t}</div><div class="c" style="--c:${col}"></div><div class="tx"><div class="ti">${esc(it.ti)}</div><div class="sub">${sub}</div></div><span class="go">‹</span></button>`;
      }).join('')}</div>`).join('');
  }
  $('list').onclick = (e) => {
    const b = e.target.closest('.it');
    const it = b && store.items().find((x) => x.id === b.dataset.id);
    if (it) fill(it);
  };

  function setStatus(on) {
    const q = store ? store.queue.length : 0;
    $('st').classList.toggle('off', on === false || q > 0);
    $('st').textContent = q ? `بانتظار الإنترنت (${q})` : on === false ? 'بدون إنترنت' : 'متصل بالشاشة';
  }

  /* ---------- pairing + links ---------- */
  async function pair(code) {
    code = String(code).replace(/\D/g, '');
    if (code.length !== 6) return toast('الرقم 6 خانات');
    const ok = await pairSend(code, topic, sign).catch(() => false);
    toast(ok ? 'انربطت الشاشة ✓' : 'ما زبط، تأكد من النت وجرب مرة ثانية');
    if (ok) $('pc').value = '';
  }
  $('pbtn').onclick = () => pair($('pc').value);
  const copy = async (text, msg) => { try { await navigator.clipboard.writeText(text); toast(msg); } catch { prompt('انسخ الرابط:', text); } };
  $('cpScreen').onclick = () => copy(screenUrl, 'انسخ رابط الشاشة ✓');
  $('cpAdmin').onclick = () => copy(adminUrl, 'انسخ رابط اللوحة ✓');

  const tasks = taskPanel(() => store, toast);
  const eom = eomPanel(() => store, toast);
  const att = attPanel(() => store, toast);
  const vidp = attFilesPanel(() => store, toast, () => remote);
  const links = attLinksPanel(() => store, toast);
  const remote = remotePanel(() => store, toast, vidp.at);
  const quote = quotePanel(() => store, toast);
  const look = themePanel(() => store, toast);
  castPanel({ topic, sign, loadPeer: () => loadPeer(), newPeer: () => newPeer(), copyLink: () => copy(adminUrl, 'انسخ رابط اللوحة، أرسله لنفسك وافتحه من اللابتوب ✓'), toast });

  /* ---------- tabs ---------- */
  function setTab(t) {
    ls.set('ed:tab', t);
    for (const b of document.querySelectorAll('#tabs button')) b.classList.toggle('on', b.dataset.t === t);
    for (const sec of document.querySelectorAll('[data-tab]')) sec.hidden = sec.dataset.tab !== t;
  }
  $('tabs').onclick = (e) => { const b = e.target.closest('button'); if (b) setTab(b.dataset.t); };
  setTab(ls.get('ed:tab') === 'tasks' ? 'tasks' : 'sched');

  store = new Store(topic, { sign, onChange: () => { renderList(); tasks.list(); eom.show(); att.show(); vidp.show(); links.show(); remote.show(); quote.show(); look.show(); }, onStatus: setStatus });
  store.onSealed = remote.forward;
  paint();
  tasks.paint();
  store.start();
  setInterval(() => { renderList(); quote.show(); }, 60e3);
  if (/^\d{6}$/.test(h.get('pair') || '')) { pair(h.get('pair')); history.replaceState(null, '', location.pathname + `#t=${topic}&k=${ls.get('ed:k')}`); }
}

/* ---------- tasks tab ---------- */
function taskPanel(getStore, toast) {
  const PCTS = [0, 25, 50, 75, 100];
  const tf = blankTask();
  function blankTask(dep) { return { id: null, dep: dep || 'pm', dn: '', ti: '', p: 0, w: '' }; }

  function chips(box, list, isOn, onPick) {
    box.innerHTML = list.map(([v, label], i) => `<button type="button" class="chip${isOn(v) ? ' on' : ''}" data-i="${i}">${label}</button>`).join('');
    box.onclick = (e) => { const b = e.target.closest('.chip'); if (b) { onPick(list[+b.dataset.i][0]); paint(); } };
  }
  function paint() {
    chips($('deps'), [...DEPS.map((d) => [d.k, d.n]), ['other', 'أخرى']], (v) => v === tf.dep, (v) => { tf.dep = v; });
    $('dn').hidden = tf.dep !== 'other';
    $('pr').value = tf.p;
    $('pv').textContent = tf.p + '%';
    chips($('pchips'), PCTS.map((v) => [v, v + '%']), (v) => v === tf.p, (v) => { tf.p = v; });
    $('pchips').classList.add('pct');
    const people = ls.get('ed:people', []);
    $('people').innerHTML = people.map((n) => `<button type="button" class="chip">${esc(n)}</button>`).join('');
    $('people').onclick = (e) => { const b = e.target.closest('.chip'); if (b) $('tw').value = tf.w = b.textContent; };
    const editing = !!tf.id;
    $('tftitle').textContent = editing ? 'تعديل المهمة' : 'مهمة جديدة';
    $('tsave').textContent = editing ? 'احفظ التعديل' : 'انشر على الشاشة';
    $('tdel').hidden = $('tcancel').hidden = !editing;
  }
  $('pr').addEventListener('input', (e) => {
    tf.p = +e.target.value;
    $('pv').textContent = tf.p + '%';
    for (const c of $('pchips').children) c.classList.toggle('on', +c.textContent.replace('%', '') === tf.p);
  });
  for (const [id, key] of [['dn', 'dn'], ['tti', 'ti'], ['tw', 'w']]) $(id).addEventListener('input', (e) => { tf[key] = e.target.value; });

  function fill(t) {
    Object.assign(tf, blankTask(), { id: t.id, dep: t.dep, dn: t.dn || '', ti: t.ti, p: t.p, w: t.w || '' });
    $('dn').value = tf.dn; $('tti').value = tf.ti; $('tw').value = tf.w;
    paint(); list();
    $('tform').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function reset() {
    Object.assign(tf, blankTask(tf.dep));
    for (const id of ['dn', 'tti', 'tw']) $(id).value = '';
    $('terr').hidden = true;
    paint(); list();
  }
  $('tcancel').onclick = reset;
  const fail = (m) => { $('terr').textContent = m; $('terr').hidden = false; };

  $('tsave').onclick = async () => {
    $('terr').hidden = true;
    const ti = tf.ti.trim();
    if (tf.dep === 'other' && !tf.dn.trim()) return fail('اكتب اسم القسم'), $('dn').focus();
    if (!ti) return fail('اكتب المهمة'), $('tti').focus();
    const item = { id: tf.id || 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), x: 'task', dep: tf.dep, ti, p: Math.max(0, Math.min(100, Math.round(tf.p))) };
    if (tf.dep === 'other') item.dn = tf.dn.trim();
    if (tf.w.trim()) { item.w = tf.w.trim(); ls.set('ed:people', [item.w, ...ls.get('ed:people', []).filter((n) => n !== item.w)].slice(0, 8)); }
    $('tsave').disabled = true;
    const ok = await getStore().publish(item);
    $('tsave').disabled = false;
    toast(ok ? (tf.id ? 'تحدّثت المهمة على الشاشة ✓' : 'طلعت المهمة على الشاشة ✓') : 'انحفظت، وبتطلع أول ما يرجع النت');
    reset();
  };
  $('tdel').onclick = async () => {
    const t = getStore().items().find((x) => x.id === tf.id);
    if (!t || !confirm(`تحذف مهمة «${t.ti}»؟`)) return;
    const ok = await getStore().publish({ ...t, del: 1 });
    toast(ok ? 'انحذفت المهمة' : 'انحذفت، وبتتحدث أول ما يرجع النت');
    reset();
  };

  function list() {
    const store = getStore();
    if (!store) return;
    const all = store.items().filter(taskVisible);
    const open = all.filter((t) => t.p < 100).length;
    $('tcnt').textContent = all.length ? `${taskText(all.length)}${open < all.length ? ` · خلصت ${all.length - open}` : ''}` : '';
    if (!all.length) { $('tlist').innerHTML = '<p class="empty">ما فيه مهام. أول مهمة تضيفها تطلع في صفحة المهام على الشاشة.</p>'; return; }
    const groups = DEPS.map((d) => ({ key: d.k, n: d.n, items: [] }));
    for (const t of all) {
      const name = depName(t);
      let g = groups.find((g) => (t.dep === 'other' ? g.key === 'other' && g.n === name : g.key === t.dep));
      if (!g) groups.push((g = { key: 'other', n: name, items: [] }));
      g.items.push(t);
    }
    $('tlist').innerHTML = groups.filter((g) => g.items.length).map((g) => {
      g.items.sort((a, b) => (a.p >= 100) - (b.p >= 100) || b.v - a.v);
      const avg = Math.round(g.items.reduce((s, t) => s + t.p, 0) / g.items.length);
      return `<div class="grp"><div class="grp-h">${esc(g.n)}<span>${taskText(g.items.length)}</span><b class="avg"><bdi dir="ltr">${avg}%</bdi></b></div>
        ${g.items.map((t) => `<button type="button" class="it tk-it${t.p >= 100 ? ' fin' : ''}${t.id === tf.id ? ' sel' : ''}" data-id="${esc(t.id)}">
          <div class="tx"><div class="ti">${esc(t.ti)}</div>${t.w ? `<div class="sub">${esc(t.w)}</div>` : ''}<div class="mbar"><i style="width:${t.p}%"></i></div></div>
          <span class="pc"><bdi dir="ltr">${t.p}%</bdi></span><span class="go">‹</span></button>`).join('')}</div>`;
    }).join('');
  }
  $('tlist').onclick = (e) => {
    const b = e.target.closest('.it');
    const t = b && getStore().items().find((x) => x.id === b.dataset.id);
    if (t) fill(t);
  };
  return { paint, list };
}

/* ---------- quote of the day ---------- */
function quotePanel(getStore, toast) {
  let dirty = false, shown = null;
  $('qIn').addEventListener('input', () => { dirty = true; });
  $('qBy').addEventListener('input', () => { dirty = true; });
  function show() {
    const q = getStore() ? writtenQuote(getStore()) : null;
    const cur = q || autoQuote();
    $('qNowL').textContent = q ? 'على الشاشة اليوم · كتبتها من اللوحة' : 'على الشاشة اليوم · مقولة اليوم التلقائية';
    $('qNowT').textContent = '«' + cur.q + '»' + (cur.by ? '  — ' + cur.by : '');
    const key = q ? q.q + '|' + (q.by || '') : '';
    $('qDel').hidden = !q;
    $('qSave').textContent = q ? 'حدّثها' : 'انشرها لليوم';
    if (key === shown || dirty) return; // don't overwrite what's being typed
    shown = key;
    $('qIn').value = q ? q.q : '';
    $('qBy').value = q ? q.by || '' : '';
  }
  $('qSave').onclick = async () => {
    const text = $('qIn').value.trim().replace(/\s+/g, ' ');
    if (!text) { $('qIn').focus(); return toast('اكتب المقولة'); }
    const item = { id: 'quote', x: 'quote', q: text };
    const by = $('qBy').value.trim();
    if (by) item.by = by;
    $('qSave').disabled = true;
    const ok = await getStore().publish(item);
    $('qSave').disabled = false;
    dirty = false; shown = null; show();
    toast(ok ? 'طلعت المقولة على الشاشة لليوم ✓' : 'انحفظت، وبتطلع أول ما يرجع النت');
  };
  $('qDel').onclick = async () => {
    const q = writtenQuote(getStore());
    if (!q || !confirm('ترجع مقولة اليوم التلقائية على الشاشة؟')) return;
    await getStore().publish({ ...q, del: 1 });
    dirty = false; shown = null; show();
    toast('رجعت المقولة التلقائية ✓');
  };
  return { show };
}

/* ---------- employee of the month photo ---------- */
function eomPanel(getStore, toast) {
  let shown = null, textShown = null, dirty = false;
  $('eomNm').addEventListener('input', () => { dirty = true; });
  $('eomMsgIn').addEventListener('input', () => { dirty = true; });
  function show() {
    const t = getStore() ? eomText(getStore()) : null;
    const tk = t ? (t.nm || '') + '|' + (t.msg || '') : '';
    $('eomSave').textContent = t ? 'حدّث الاسم والكلمة' : 'انشر الاسم والكلمة';
    if (tk !== textShown && !dirty) { textShown = tk; $('eomNm').value = t ? t.nm || '' : ''; $('eomMsgIn').value = t ? t.msg || '' : ''; }
    const src = getStore() ? eomPhoto(getStore()) : null;
    if (src === shown) return;
    shown = src;
    $('eomImg').hidden = !src;
    $('eomNone').hidden = !!src;
    $('eomDel').hidden = !src;
    if (src) $('eomImg').src = src;
  }
  $('eomFile').addEventListener('change', async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    let photo;
    try { photo = await makePhoto(file, true); } catch { return toast('ما قدرت أقرأ الصورة، جرب صورة ثانية'); }
    toast('جاري رفع الصورة…');
    const ok = await sendPhoto(getStore(), 'eom', photo);
    show();
    toast(ok ? 'طلعت صورة موظف الشهر ✓' : 'انحفظت، وبتطلع أول ما يرجع النت');
  });
  $('eomDel').onclick = async () => {
    const e = getStore().map.get('eom');
    if (!e || !confirm('تشيل صورة موظف الشهر من الشاشة؟')) return;
    await getStore().publish({ ...e.it, del: 1 });
    show();
    toast('انشالت الصورة');
  };
  $('eomSave').onclick = async () => {
    const nm = $('eomNm').value.trim().replace(/\s+/g, ' '), msg = $('eomMsgIn').value.trim().replace(/\s+/g, ' ');
    const cur = getStore().map.get('eomt');
    if (!nm && !msg) {
      if (!cur || cur.it.del) { $('eomNm').focus(); return toast('اكتب اسم الموظف'); }
      if (!confirm('تشيل الاسم والكلمة من صفحة موظف الشهر؟')) return;
      await getStore().publish({ ...cur.it, del: 1 });
      dirty = false; textShown = null; show();
      return toast('انشال الاسم والكلمة');
    }
    const item = { id: 'eomt', x: 'eomt' };
    if (nm) item.nm = nm;
    if (msg) item.msg = msg;
    $('eomSave').disabled = true;
    const ok = await getStore().publish(item);
    $('eomSave').disabled = false;
    dirty = false; textShown = null; show();
    toast(ok ? 'طلع في صفحة موظف الشهر ✓' : 'انحفظ، وبيطلع أول ما يرجع النت');
  };
  return { show };
}

/* ---------- photos: small enough to travel as a few signed messages ---------- */
// square = cropped square a little above centre (faces); otherwise the photo keeps its own shape
async function makePhoto(file, square) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const w = img.naturalWidth, h = img.naturalHeight, side = Math.min(w, h);
    const budget = (square ? 12 : MAXP) * 2800; // «المرفق» shows bigger, so it may use a few more pieces
    for (const S of square ? [480, 400, 320, 256] : [720, 640, 560, 480, 400, 320]) {
      const c = document.createElement('canvas');
      const g = c.getContext('2d');
      if (square) {
        c.width = c.height = S;
        g.imageSmoothingQuality = 'high';
        g.drawImage(img, (w - side) / 2, (h - side) * 0.3, side, side, 0, 0, S, S);
      } else {
        const k = Math.min(1, S / Math.max(w, h));
        c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
        g.imageSmoothingQuality = 'high';
        g.drawImage(img, 0, 0, c.width, c.height);
      }
      for (const q of [0.8, 0.7, 0.6, 0.5]) {
        let d = c.toDataURL('image/webp', q);
        if (!d.startsWith('data:image/webp')) d = c.toDataURL('image/jpeg', q);
        const b64 = d.slice(d.indexOf(',') + 1);
        if (b64.length <= budget) return { mt: d.slice(5, d.indexOf(';')), b64, w: c.width, h: c.height };
      }
    }
    throw new Error('too big');
  } finally { URL.revokeObjectURL(url); }
}
// pieces first, then the head that points at them, so a screen never shows half a photo
async function sendPhoto(store, head, photo) {
  const key = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const parts = photo.b64.match(/.{1,2800}/g);
  for (let i = 0; i < parts.length; i++) await store.publish({ id: head + '-' + i, x: head + 'c', i, of: key, b: parts[i] });
  const item = { id: head, x: head, k: key, n: parts.length, mt: photo.mt };
  if (head !== 'eom') { item.w = photo.w; item.h = photo.h; }
  return store.publish(item);
}

/* ---------- «المرفق»: a button at the bottom right of the screen that opens this photo + title + words ---------- */
function attPanel(getStore, toast) {
  let shown = null, textShown = null, dirty = false;
  $('attTiIn').addEventListener('input', () => { dirty = true; });
  $('attMsgIn').addEventListener('input', () => { dirty = true; });
  function show() {
    const store = getStore();
    const t = store ? attText(store) : null;
    const tk = t ? (t.ti || '') + '|' + (t.msg || '') : '';
    $('attSave').textContent = t ? 'حدّث العنوان والكلام' : 'انشر العنوان والكلام';
    if (tk !== textShown && !dirty) { textShown = tk; $('attTiIn').value = t ? t.ti || '' : ''; $('attMsgIn').value = t ? t.msg || '' : ''; }
    const ph = store ? attPhoto(store) : null;
    const src = ph ? ph.src : null;
    if (src === shown) return;
    shown = src;
    $('attImg').hidden = !src;
    $('attNone').hidden = !!src;
    $('attDel').hidden = !src;
    $('attUp').textContent = src ? 'غيّر الصورة' : 'أضف صورة';
    if (src) $('attImg').src = src;
  }
  $('attFile').addEventListener('change', async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    let photo;
    try { photo = await makePhoto(file, false); } catch { return toast('ما قدرت أقرأ الصورة، جرب صورة ثانية'); }
    toast('جاري رفع الصورة…');
    const ok = await sendPhoto(getStore(), 'att', photo);
    show();
    toast(ok ? 'طلعت الصورة في «المرفق» ✓' : 'انحفظت، وبتطلع أول ما يرجع النت');
  });
  $('attDel').onclick = async () => {
    const e = getStore().map.get('att');
    if (!e || !confirm('تشيل صورة المرفق من الشاشة؟')) return;
    await getStore().publish({ ...e.it, del: 1 });
    show();
    toast('انشالت الصورة');
  };
  $('attSave').onclick = async () => {
    const ti = $('attTiIn').value.trim().replace(/\s+/g, ' '), msg = $('attMsgIn').value.trim().replace(/\s+/g, ' ');
    const cur = getStore().map.get('attt');
    if (!ti && !msg) {
      if (!cur || cur.it.del) { $('attTiIn').focus(); return toast('اكتب العنوان أو الكلام'); }
      if (!confirm('تشيل العنوان والكلام من المرفق؟')) return;
      await getStore().publish({ ...cur.it, del: 1 });
      dirty = false; textShown = null; show();
      return toast('انشال العنوان والكلام');
    }
    const item = { id: 'attt', x: 'attt' };
    if (ti) item.ti = ti;
    if (msg) item.msg = msg;
    $('attSave').disabled = true;
    const ok = await getStore().publish(item);
    $('attSave').disabled = false;
    dirty = false; textShown = null; show();
    toast(ok ? 'طلع العنوان والكلام في «المرفق» ✓' : 'انحفظ، وبيطلع أول ما يرجع النت');
  };
  return { show };
}

// «المرفق» shows one thing: the photos, a picked file or link, else the picked video, else the photo and words
async function pickAtt(st, k, r) {
  const w = st.map.get('attw'), v = st.map.get('attv');
  const on = w && !w.it.del;
  if (!k) { if (on) await st.publish({ ...w.it, del: 1 }); return; }
  if (!on || w.it.k !== k || w.it.r !== r) await st.publish({ id: 'attw', x: 'attw', k, r });
  if (v && !v.it.del) await st.publish({ ...v.it, del: 1 });
}

/* ---------- a PDF → page pictures, drawn here on the phone so any TV can show them ---------- */
let pdfLib;
const PDF_DIR = new URL('pdfjs/', import.meta.url).href;
const loadPdf = () => (pdfLib ||= import(PDF_DIR + 'pdf.min.mjs').then((m) => { m.GlobalWorkerOptions.workerSrc = PDF_DIR + 'pdf.worker.min.mjs'; return m; }, (e) => { pdfLib = null; throw e; }));
async function makePages(file, onProg) {
  const lib = await loadPdf();
  const task = lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()), standardFontDataUrl: PDF_DIR + 'standard_fonts/', isEvalSupported: false });
  try {
    const pdf = await task.promise, n = pdf.numPages;
    if (n > DOC_MAX) throw Object.assign(new Error('pages'), { pages: n });
    // sharp on a TV and still light to send; a long file gets slightly smaller pages
    const side = n > 60 ? 1920 : 2240, q = n > 60 ? 0.8 : 0.86;
    const c = document.createElement('canvas'), g = c.getContext('2d', { alpha: false });
    const pages = [];
    let total = 0;
    for (let i = 1; i <= n; i++) {
      onProg(i, n);
      const p = await pdf.getPage(i), v1 = p.getViewport({ scale: 1 });
      const v = p.getViewport({ scale: side / Math.max(v1.width, v1.height) });
      c.width = Math.max(1, Math.floor(v.width)); c.height = Math.max(1, Math.floor(v.height)); // floor: no white sliver at the edge
      await p.render({ canvasContext: g, viewport: v }).promise;
      const blob = await new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('canvas'))), 'image/jpeg', q));
      p.cleanup();
      pages.push({ w: c.width, h: c.height, blob });
      if ((total += blob.size) > MEDIA_MAX - 1e6) throw Object.assign(new Error('size'), { big: true });
    }
    c.width = c.height = 1;
    return { blob: packPages(pages), pt: pages.map((p) => (p.h > p.w * 1.05 ? '1' : '0')).join('') };
  } finally { task.destroy(); }
}

/* ---------- photos for the whole screen: made to fit it, sharp, and light to send ---------- */
const jpeg = (c, q) => new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('canvas'))), 'image/jpeg', q));
async function makePic(file) { // → { blob, th }: the photo for the screen, and a small one for the panel
  const url = URL.createObjectURL(file);
  const c = document.createElement('canvas'), g = c.getContext('2d', { alpha: false });
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const w = img.naturalWidth, h = img.naturalHeight;
    const put = (k, x = 0, y = 0) => { g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high'; g.drawImage(img, x, y, w * k, h * k); };
    const fit = Math.min(1, 1920 / w, 1080 / h), k = Math.max(240 / w, 240 / h);
    c.width = Math.max(1, Math.round(w * fit)); c.height = Math.max(1, Math.round(h * fit));
    put(fit);
    let blob = await jpeg(c, 0.88);
    if (blob.size > 1.2e6) blob = await jpeg(c, 0.76);
    c.width = c.height = 240;
    put(k, (240 - w * k) / 2, (240 - h * k) / 2);
    return { blob, th: await jpeg(c, 0.8) };
  } finally { URL.revokeObjectURL(url); c.width = c.height = 1; }
}
const picCount = (n) => (n === 1 ? 'صورة وحدة' : n === 2 ? 'صورتين' : n <= 10 ? `${n} صور` : `${n} صورة`);

/* ---------- «المرفق» files. Videos: up to 3 saved, one tap picks the one «المرفق» shows. PDF files: the same, as attd-1…3 ----------
   attv-1…3 = the saved videos (fingerprints only), attv = the one shown. Each file goes to the video store
   (a private GitHub repo) so any screen that opens the link gets it, and straight to the screens open right now. */
function attFilesPanel(getStore, toast, getRemote) {
  const TOKEN_URL = 'https://github.com/settings/personal-access-tokens/new?' + new URLSearchParams({
    name: 'شاشة المكتب - الفيديوهات', description: 'يرفع فيديوهات «المرفق» لمخزن ahdaf-screen-media', target_name: 'AhdafMarketing', expires_in: 'none', contents: 'write',
  });
  const db = videoDB(topic);
  const locals = new Map(), urls = new Map(); // fingerprint → saved copy on this phone / its preview
  let shownKey, statusDoc = false, act = 0, syncAct = 0, pickSlot = 0, docSlot = 0, picNow = 0, fetched = false, making = false, running = null, again = false, why = null, migrated = false, checked = false;
  let cloud = new Set(), hasTok = null; // fingerprints in the store / is the store linked
  const mb = (n) => `${Math.max(1, Math.round(n / 1048576))} ميقا`;
  const name = (n) => (n ? `فيديو ${n}` : 'الفيديو');
  // the progress box sits under the photos ('p'), the PDF files (true) or the videos, whichever it is about
  const status = (text, frac, retry, doc) => { act++; put(text, frac, retry, doc); };
  // a transfer that started before the person's latest action must not write over what that action says
  const syncStatus = (...m) => { if (syncAct === act) put(...m); };
  const put = (text, frac, retry = false, doc = statusDoc) => {
    statusDoc = doc;
    const under = $(doc === 'p' ? 'pTiles' : doc ? 'dTiles' : 'vTiles'), box = $('attVidProg');
    if (under.nextElementSibling !== box) under.after(box);
    box.hidden = !text;
    $('attVidSt').textContent = text || '';
    $('attVidBar').parentElement.hidden = frac == null;
    if (frac != null) $('attVidBar').style.width = Math.round(frac * 100) + '%';
    $('attVidRetry').hidden = !retry;
  };
  const lib = () => attVideos(getStore());
  const slotOf = (hs) => lib().findIndex((e) => e && e.it.hs === hs) + 1; // 0 = none
  const itemOf = (it) => ({ x: 'attv', hs: it.hs, sz: it.sz, mt: it.mt });
  const docs = () => attDocs(getStore());
  const docOf = (hs) => docs().find((e) => e && e.it.hs === hs)?.it || null;
  const label = (hs, n) => { const d = docOf(hs); return d ? `«${d.nm}»` : name(slotOf(hs) || n); };
  $('vTokLink').href = TOKEN_URL;

  async function show() {
    const st = getStore(), sel = attVideo(st), L = lib(), P = docs(), pick = attPick(st), pics = attPhotos(st);
    // a board from the one-video version: its video becomes «فيديو 1»
    if (sel && sel.n === undefined && !L.some(Boolean) && !migrated) {
      migrated = true;
      await st.publish({ ...itemOf(sel), id: 'attv-1' });
      await st.publish({ ...itemOf(sel), id: 'attv', n: 1 });
      return;
    }
    for (const hs of [...L, ...P].map((e) => e && e.it.hs).concat(pics.map((p) => p.hs))) if (hs && !locals.has(hs)) { const v = await db.get(hs); if (v && v.blob) locals.set(v.hs, v); }
    const list = fileHashes(st);
    if (list && !making) {
      db.keep(list);
      for (const [hs, u] of urls) if (!list.includes(hs)) { URL.revokeObjectURL(u); urls.delete(hs); }
      for (const hs of [...locals.keys()]) if (!list.includes(hs)) locals.delete(hs);
    }
    const tok = await mediaToken(st);
    if (!!tok !== hasTok) { hasTok = !!tok; $('vStoreOn').hidden = !tok; $('vStoreOff').hidden = !!tok; }
    const key = JSON.stringify([L.map((e) => e && e.it.hs), P.map((e) => e && e.it.hs), sel && sel.hs, pick && pick.r, [...locals.keys()], [...cloud], pics.map((p) => p.hs)]);
    if (key === shownKey) return;
    shownKey = key;
    $('vTiles').innerHTML = L.map((e, i) => {
      const n = i + 1;
      if (!e) return `<div class="vt"><button class="vt-add" type="button" data-add="${n}"><b>+</b><span>أضف فيديو</span></button><div class="vt-foot"><span>${name(n)}</span></div></div>`;
      const on = !!sel && sel.hs === e.it.hs, loc = locals.get(e.it.hs);
      if (loc && !urls.has(e.it.hs)) urls.set(e.it.hs, URL.createObjectURL(loc.blob));
      const pv = loc ? `<video muted playsinline preload="metadata" src="${urls.get(e.it.hs)}#t=0.1"></video>` : `<i class="vt-film">${name(n)}</i>`;
      const saved = cloud.has(e.it.hs) ? '<span class="vt-saved">محفوظ</span>' : '';
      return `<div class="vt${on ? ' on' : ''}"><button class="vt-pick" type="button" data-pick="${n}" aria-pressed="${on}">${pv}${saved}`
        + `<span class="vt-tag">${on ? '✓ في المرفق' : 'اختره'}</span></button>`
        + `<div class="vt-foot"><span>${name(n)}</span><button class="vt-del" type="button" data-del="${n}">شيل</button></div></div>`;
    }).join('');
    for (const e of P) { // the first page as the picture of the file
      const loc = e && locals.get(e.it.hs);
      if (!loc || urls.has(e.it.hs)) continue;
      const pg = await readPages(loc.blob);
      if (pg && !urls.has(e.it.hs)) urls.set(e.it.hs, URL.createObjectURL(pagePic(loc.blob, pg[0])));
    }
    const count = (n) => (n === 1 ? 'صفحة وحدة' : n === 2 ? 'صفحتين' : n <= 10 ? `${n} صفحات` : `${n} صفحة`);
    $('dTiles').innerHTML = P.map((e, i) => {
      const n = i + 1;
      if (!e) return `<div class="vt"><button class="vt-add" type="button" data-add="${n}"><b>+</b><span>أضف ملف</span></button></div>`;
      const on = !!pick && pick.r === e.it.hs, u = urls.get(e.it.hs);
      return `<div class="vt${on ? ' on' : ''}"><button class="vt-pick" type="button" data-pick="${n}" aria-pressed="${on}" aria-label="${esc(e.it.nm)}">${u ? `<img src="${u}" alt="">` : '<i class="vt-film">PDF</i>'}${cloud.has(e.it.hs) ? '<span class="vt-saved">محفوظ</span>' : ''}`
        + `<span class="vt-tag">${on ? '✓ في المرفق' : 'اختره'}</span></button><div class="vt-nm">${esc(e.it.nm)}</div>`
        + `<div class="vt-foot"><span class="vt-cnt">${count(e.it.pt.length)}</span><button class="vt-del" type="button" data-del="${n}">شيل</button></div></div>`;
    }).join('');
    $('pTiles').innerHTML = (pics.length < PMAX ? '<div class="pt"><button class="vt-add" type="button" data-add="1"><b>+</b><span>أضف صور</span></button></div>' : '')
      + pics.map((p, i) => {
        const loc = locals.get(p.hs);
        if (loc && !urls.has(p.hs)) urls.set(p.hs, URL.createObjectURL(loc.th || loc.blob));
        const u = urls.get(p.hs);
        return `<div class="pt"><button class="pt-pick" type="button" data-pic="${i + 1}" aria-label="اعرض الصورة ${i + 1}">${u ? `<img src="${u}" alt="">` : `<i>${i + 1}</i>`}</button>`
          + `<button class="pt-x" type="button" data-del="${p.hs}" aria-label="شيل الصورة ${i + 1}"></button></div>`;
      }).join('');
    $('pCnt').textContent = pics.length ? `${picCount(pics.length)} من ${PMAX}` : `لين ${PMAX} صورة`;
    $('picShow').hidden = !pics.length;
    $('picClear').hidden = pics.length < 2;
    ring();
    if (!fetched && pics.some((p) => !locals.has(p.hs))) { fetched = true; setTimeout(getPics, 2500); }
    // once per visit: the store and every open screen get whatever they are missing (say the TV was off when it was added)
    if (!checked && (locals.size || tok) && (L.some(Boolean) || P.some(Boolean) || pics.length)) { checked = true; setTimeout(() => sync({ kind: 'auto' }), 1500); }
  }

  $('vTiles').addEventListener('click', async (ev) => {
    const b = ev.target.closest('button');
    if (!b) return;
    const st = getStore();
    if (b.dataset.add) { pickSlot = +b.dataset.add; $('attVidFile').click(); return; }
    const n = +(b.dataset.pick || b.dataset.del), e = lib()[n - 1];
    if (!e) return;
    if (b.dataset.pick) {
      if (attVideo(st)?.hs !== e.it.hs) {
        await st.publish({ ...itemOf(e.it), id: 'attv', n });
        await pickAtt(st, null);
        toast(`${name(n)} هو اللي يطلع في «المرفق»`);
      }
      status('', null, false, false);
      return sync({ kind: 'pick', n });
    }
    if (!confirm(`تشيل ${name(n)}؟`)) return;
    const wasOn = attVideo(st)?.hs === e.it.hs;
    if (wasOn) await st.publish({ ...st.map.get('attv').it, del: 1 });
    await st.publish({ ...e.it, del: 1 });
    status('', null, false, false);
    toast(wasOn && lib().some(Boolean) ? `انشال ${name(n)}، اضغط على فيديو ثاني يطلع بداله` : `انشال ${name(n)}`);
    sync({ kind: 'auto' }); // takes it out of the store too
  });
  $('vOff').onclick = async () => {
    const st = getStore(), e = st.map.get('attv');
    if (e && !e.it.del) await st.publish({ ...e.it, del: 1 });
    await pickAtt(st, null);
    status('');
    toast(attPhoto(st) || attText(st) ? 'رجع «المرفق» للصورة والكلام' : 'صار «المرفق» فاضي، واختفى زره من الشاشة');
  };

  /* PDF files */
  $('dTiles').addEventListener('click', async (ev) => {
    const b = ev.target.closest('button');
    if (!b) return;
    const st = getStore();
    if (b.dataset.add) { if (making) return toast('لحظة، فيه ملف ينجهز'); docSlot = +b.dataset.add; $('docFile').click(); return; }
    const e = docs()[+(b.dataset.pick || b.dataset.del) - 1];
    if (!e) return;
    if (b.dataset.pick) {
      status('', null, false, true);
      if (attPick(st)?.r !== e.it.hs) { await pickAtt(st, 'doc', e.it.hs); toast('صار هو اللي يطلع في «المرفق»'); }
      return sync({ kind: 'pick' });
    }
    if (!confirm(`تشيل «${e.it.nm}»؟`)) return;
    if (attPick(st)?.r === e.it.hs) await pickAtt(st, null);
    await st.publish({ ...e.it, del: 1 });
    status('', null, false, true);
    toast('انشال الملف');
    sync({ kind: 'auto' });
  });
  $('docFile').addEventListener('change', async (ev) => {
    const file = ev.target.files && ev.target.files[0];
    ev.target.value = '';
    if (!file || making) return;
    const say = (text, frac) => status(text, frac, false, true);
    if (!/pdf$/i.test(file.type) && !/\.pdf$/i.test(file.name)) return say('اختر ملف PDF. إذا ملفك بوربوينت أو وورد، صدّره PDF أول');
    const st = getStore();
    let n = docSlot && !docs()[docSlot - 1] ? docSlot : docs().findIndex((e) => !e) + 1;
    docSlot = 0;
    if (!n) return toast('عندك 3 ملفات، شيل واحد عشان تضيف');
    making = true;
    try {
      say('يجهّز الملف…', 0);
      const made = await makePages(file, (i, of) => say(`يجهّز الصفحات: ${i} من ${of}`, i / of));
      const hs = await sha256hex(await made.blob.arrayBuffer());
      if (docOf(hs)) { say(''); return toast('هذا الملف موجود عندك'); }
      if (docs()[n - 1]) n = docs().findIndex((e) => !e) + 1; // filled from another phone meanwhile
      if (!n) { say(''); return toast('عندك 3 ملفات، شيل واحد عشان تضيف'); }
      const nm = file.name.replace(/\.pdf$/i, '').replace(/\s+/g, ' ').trim().slice(0, 80) || 'ملف';
      const loc = { hs, mt: PAGES_MT, blob: made.blob };
      locals.set(hs, loc);
      try { await db.put(loc); } catch {} // no room on the phone: still fine for this visit
      await st.publish({ id: `attd-${n}`, x: 'attd', hs, sz: made.blob.size, mt: PAGES_MT, nm, pt: made.pt });
      await pickAtt(st, 'doc', hs);
      making = false;
      await show();
      sync({ kind: 'add', hs });
    } catch (e) {
      say(e.name === 'PasswordException' ? 'الملف مقفول بكلمة سر. احفظ نسخة بدون كلمة سر وأضفها'
        : e.pages ? `الملف ${e.pages} صفحة، والحد ${DOC_MAX}. قسّمه وأضف الجزء اللي تحتاجه`
          : e.big ? 'الملف كبير على الشاشة. صدّره بجودة أقل أو قسّمه'
            : 'ما قدرت أقرأ الملف. تأكد إنه PDF سليم وجرب مرة ثانية');
    } finally { making = false; }
  });

  /* photos */
  // which one is on the screen now (0: none)
  const ring = () => { [...$('pTiles').querySelectorAll('.pt-pick')].forEach((b) => b.parentElement.classList.toggle('on', +b.dataset.pic === picNow)); };
  const at = (n) => { if (n !== picNow) { picNow = n; ring(); } };
  // photos added from another phone: their pictures come from the store or from an open screen
  async function getPics() {
    const st = getStore(), need = attPhotos(st).filter((p) => !locals.has(p.hs)).map((p) => ({ ...p, topic }));
    const tok = await mediaToken(st);
    if (tok) for (const j of need) { try { const b = await mediaGet(tok, j.hs, j.mt, j.sz); if (b && (await sha256hex(await b.arrayBuffer())) === j.hs) j.blob = b; } catch {} }
    const left = need.filter((j) => !j.blob);
    if (left.length) { try { await fetchFromScreens(left, () => {}); } catch {} }
    for (const j of need) {
      if (!j.blob) continue;
      try { const loc = { hs: j.hs, mt: j.mt, blob: j.blob, th: (await makePic(j.blob)).th }; locals.set(j.hs, loc); await db.put(loc); } catch {}
    }
    show();
  }
  async function showPics(pg, z) {
    const st = getStore();
    if (attPick(st)?.k !== 'pics') await pickAtt(st, 'pics', PICS);
    getRemote().go({ op: 1, pg, hf: 0, z });
  }
  const publishPics = (list) => getStore().publish(list.length ? { id: 'attp', x: 'attp', ph: list.map((p) => p.hs).join(''), sz: list.map((p) => p.sz) } : { id: 'attp', x: 'attp', del: 1 });
  $('picShow').onclick = () => showPics(1, 1);
  $('pTiles').addEventListener('click', async (ev) => {
    const b = ev.target.closest('button');
    if (!b) return;
    if (b.dataset.add) return making ? toast('لحظة، فيه ملف ينجهز') : $('picFile').click();
    if (b.dataset.pic) return showPics(+b.dataset.pic, 0); // the one he tapped stays until he moves on
    if (!confirm('تشيل هذي الصورة؟')) return;
    const left = attPhotos(getStore()).filter((p) => p.hs !== b.dataset.del);
    status('', null, false, 'p');
    if (!left.length && attPick(getStore())?.k === 'pics') await pickAtt(getStore(), null);
    await publishPics(left);
    toast('انشالت الصورة');
    sync({ kind: 'auto' });
  });
  $('picClear').onclick = async () => {
    if (!confirm(`تشيل كل الصور (${picCount(attPhotos(getStore()).length)})؟`)) return;
    status('', null, false, 'p');
    if (attPick(getStore())?.k === 'pics') await pickAtt(getStore(), null);
    await publishPics([]);
    toast('انشالت الصور');
    sync({ kind: 'auto' });
  };
  $('picFile').addEventListener('change', async (ev) => {
    const files = [...(ev.target.files || [])];
    ev.target.value = '';
    if (!files.length || making) return;
    const say = (text, frac) => status(text, frac, false, 'p');
    const room = PMAX - attPhotos(getStore()).length, over = Math.max(0, files.length - room);
    if (room < 1) return toast(`عندك ${PMAX} صورة، شيل اللي ما تحتاجه وأضف`);
    const take = files.slice(0, room), add = [];
    let bad = 0, twice = 0;
    making = true;
    try {
      for (let i = 0; i < take.length; i++) {
        say(take.length > 1 ? `يجهّز الصور: ${i + 1} من ${take.length}` : 'يجهّز الصورة…', i / take.length);
        try {
          const { blob, th } = await makePic(take[i]), hs = await sha256hex(await blob.arrayBuffer());
          if (add.some((p) => p.hs === hs) || attPhotos(getStore()).some((p) => p.hs === hs)) { twice++; continue; }
          const loc = { hs, mt: 'image/jpeg', blob, th };
          locals.set(hs, loc);
          try { await db.put(loc); } catch {} // no room on the phone: still fine for this visit
          add.push({ hs, sz: blob.size });
        } catch { bad++; }
      }
      if (!add.length) {
        making = false;
        return say(bad ? 'ما قدرت أقرأ الصورة. جرب صورة ثانية' : 'هذي الصورة موجودة عندك');
      }
      if (!attPhotos(getStore()).length) getRemote().fresh();
      await publishPics([...attPhotos(getStore()), ...add].slice(0, PMAX));
      if (attPick(getStore())?.k !== 'pics') await pickAtt(getStore(), 'pics', PICS);
      const left = [over && `${picCount(over)} زيادة عن ${PMAX} ما انضافت`, bad && `${picCount(bad)} ما قدرت أقرأها`, twice && `${picCount(twice)} موجودة من قبل`].filter(Boolean);
      if (left.length) toast(left.join('، '));
      making = false;
      await show();
      sync({ kind: 'add', hs: add[0].hs });
    } catch { say('ما قدرت أضيف الصور، جرب مرة ثانية'); } finally { making = false; }
  });
  $('attVidRetry').onclick = () => sync({ kind: 'retry' });

  // the store's key: checked, then put on the board locked (only this board's screens and panels can open it)
  $('vTokSave').onclick = async () => {
    const tok = $('vTok').value.trim();
    if (!/^(github_pat_|ghp_)[A-Za-z0-9_]{20,}$/.test(tok)) return toast('الصق المفتاح كامل، يبدأ بـ github_pat_');
    $('vTokSave').disabled = true;
    try {
      const r = await fetch(MEDIA_API, { headers: ghHeaders(tok) });
      if (r.status === 401) return toast('المفتاح غلط أو انتهى، أنشئ واحد جديد');
      if (!r.ok) return toast('المفتاح ما يوصل للمخزن. في Repository access اختر ahdaf-screen-media');
      const j = await r.json();
      if (!j.permissions || !j.permissions.push) return toast('المفتاح يقرأ بس. خلّ Contents على Read and write');
      await getStore().publish({ id: 'gh', x: 'gh', ...(await sealToken(topic, tok)) });
      $('vTok').value = '';
      toast('انربط مخزن الفيديوهات ✓');
      await show();
      sync({ kind: 'store' });
    } catch { toast('ما قدرت أتأكد من المفتاح، تأكد من النت وجرب مرة ثانية'); }
    finally { $('vTokSave').disabled = false; }
  };
  $('vTokChange').onclick = () => { $('vStoreOff').hidden = false; $('vStoreOn').hidden = true; hasTok = null; $('vTok').focus(); };

  $('attVidFile').addEventListener('change', async (ev) => {
    const file = ev.target.files && ev.target.files[0];
    ev.target.value = '';
    if (!file) return;
    const st = getStore(), L = lib();
    const n = pickSlot && !L[pickSlot - 1] ? pickSlot : L.findIndex((e) => !e) + 1;
    pickSlot = 0;
    if (!n) return toast('عندك 3 فيديوهات، شيل واحد عشان تضيف');
    const mt = (file.type || 'video/mp4').toLowerCase();
    if (!/^video\//.test(mt)) return toast('اختر مقطع فيديو');
    if (file.size > MEDIA_MAX) return status(`المقطع ${mb(file.size)}، والحد ${mb(MEDIA_MAX)}. قصّه أو صدّره بدقة أقل وجرب مرة ثانية`, null, false, false);
    try {
      status(`جاري تجهيز ${name(n)}…`, 0, false, false);
      const hs = await sha256hex(await file.arrayBuffer());
      const dup = slotOf(hs);
      if (dup) { status(''); return toast(`هذا الفيديو موجود في ${name(dup)}`); }
      if (lib()[n - 1]) { status(''); return toast(`${name(n)} انضاف من جوال ثاني، جرب مرة ثانية`); }
      const loc = { hs, mt, blob: file };
      locals.set(hs, loc);
      try { await db.put(loc); } catch {} // no room on the phone: still fine for this visit
      const item = { x: 'attv', hs, sz: file.size, mt };
      await st.publish({ ...item, id: `attv-${n}` });
      if (!attVideo(st) && !attPick(st)) await st.publish({ ...item, id: 'attv', n }); // the first one goes on the screen by itself
      await show();
      sync({ kind: 'add', n });
    } catch { status('ما قدرت أقرأ الفيديو، جرب مقطع ثاني'); }
  });

  function sync(reason) {
    why = reason;
    again = true;
    return (running ||= (async () => {
      try { while (again) { again = false; await syncOnce(why); } } finally { running = null; }
    })());
  }
  // the store (every screen gets it, open now or later); before the store is linked, straight to the screens open now
  async function syncOnce(reason) {
    syncAct = act;
    const st = getStore(), sel = st.map.get('attv'), pick = attPick(st), jobs = [];
    const quiet = reason && reason.kind === 'auto';
    if (sel && !sel.it.del) jobs.push({ n: slotOf(sel.it.hs) || sel.it.n, hs: sel.it.hs, raw: sel.raw });
    lib().forEach((e, i) => { if (e && !jobs.some((j) => j.hs === e.it.hs)) jobs.push({ n: i + 1, hs: e.it.hs, raw: e.raw }); });
    for (const e of docs()) if (e) jobs[pick && pick.r === e.it.hs ? 'unshift' : 'push']({ hs: e.it.hs, raw: e.raw });
    const pics = attPhotos(st).map((p, i, all) => ({ hs: p.hs, raw: st.map.get('attp').raw, pic: i + 1, of: all.length, nm: 'الصور' }));
    jobs[pick && pick.k === 'pics' ? 'unshift' : 'push'](...pics);
    for (const j of jobs) j.nm ||= label(j.hs, j.n);
    for (const j of jobs) { const l = locals.get(j.hs) || (await db.get(j.hs)); j.blob = l && l.blob ? l.blob : null; }
    const tok = await mediaToken(st);
    let r = { tvs: 0, res: [] };
    // with the store linked every screen downloads from it; without it, straight to the screens open now
    if (jobs.length && !tok) {
      if (!quiet) syncStatus('يدوّر على الشاشة…', 0);
      try { r = await sendVideos(topic, jobs, (j, f) => (j.pic ? syncStatus(`جاري إرسال الصور للشاشة: ${j.pic} من ${j.of}`, (j.pic - 1 + f) / j.of) : syncStatus(f < 1 ? `جاري إرسال ${j.nm} للشاشة ${Math.floor(f * 100)}%` : `الشاشة تتأكد من ${j.nm}…`, f))); } catch {}
    }
    let c = null;
    if (tok) {
      try { c = await cloudSync(tok, jobs); } catch (e) { c = { err: e.status || 0 }; }
      await show();
    }
    if (!jobs.length) return syncStatus('');
    const find = (ok) => jobs.findIndex((_, j) => (r.res[j] || []).some(ok));
    if (c && c.err) return syncStatus(c.err === 401 || c.err === 403 || c.err === 404
      ? 'مفتاح المخزن ما عاد يشتغل. اضغط «غيّر المفتاح» تحت وحط مفتاح جديد'
      : 'ما قدرت أحفظه في المخزن. تأكد من النت واضغط «أرسلها مرة ثانية»', null, true);
    const bad = find((m) => m.t === 'lost' || m.t === 'bad');
    if (bad >= 0 && !c) return syncStatus(`انقطع إرسال ${jobs[bad].nm}. تأكد من الواي فاي واضغط «أرسلها مرة ثانية»`, null, true);
    if (!c && r.tvs && jobs.some((j, i) => j.pic && (r.res[i] || []).some((m) => m.t === 'no'))) return syncStatus('الشاشة لسا على النسخة القديمة. حدّث صفحتها واضغط «أرسلها مرة ثانية»', null, true);
    const full = find((m) => m.t === 'full');
    if (full >= 0 && !c) return syncStatus(`الشاشة ما فيها مساحة لـ ${jobs[full].nm}، جرب مقطع أصغر أو شيل واحد من الفيديوهات`);
    const noPlay = find((m) => (m.t === 'ok' || m.t === 'have') && !m.play);
    if (noPlay >= 0 && jobs[noPlay].pic) return syncStatus(`الصورة ${jobs[noPlay].pic} ما قدرت الشاشة تفتحها. شيلها وأضفها من جديد`);
    if (noPlay >= 0 && docOf(jobs[noPlay].hs)) return syncStatus(`${jobs[noPlay].nm} وصل للشاشة، بس ما قدرت تفتحه. شيله وأضفه من جديد`);
    if (noPlay >= 0) return syncStatus(`${jobs[noPlay].nm} وصل للشاشة، بس الشاشة ما تقدر تشغّل نوعه. جرب مقطع MP4 (إعداد الكاميرا «الأكثر توافقًا» في الآيفون)`);
    if (c && c.missing.length && !quiet) return syncStatus(`فيه ملفات مو على هذا الجهاز عشان أحفظها في المخزن: ${c.missing[0]}. أضفها من جديد من هنا`);
    const sent = find((m) => m.t === 'ok') >= 0 || (c && c.uploaded.length);
    if (quiet && !sent) return syncStatus('');
    const tip = !$('rc').hidden ? '' : pick && pick.k === 'pics' ? ' اضغط «اعرض الصور على الشاشة»' : ' اضغط «افتحه على الشاشة» فوق'; // already open: nothing to press
    const nowHs = attPick(st) ? attPick(st).r : attVideo(st)?.hs, onScreen = jobs.find((j) => (nowHs === PICS ? j.pic : j.hs === nowHs)) || null;
    const addHs = reason && reason.kind === 'add' ? reason.hs || lib()[reason.n - 1]?.it.hs : null, added = jobs.find((j) => j.hs === addHs) || null;
    const say = (j, he, she) => `${j.nm} ${j.pic ? she : he}`, other = added && onScreen && onScreen.nm !== added.nm;
    if (c) {
      if (other) return syncStatus(`${say(added, 'انحفظ', 'انحفظت')} ✓ اضغط عليه فوق عشان يصير هو اللي يطلع`);
      return syncStatus(onScreen ? `✓ ${say(onScreen, 'جاهز', 'جاهزة')} على أي شاشة تفتح الرابط.${tip}` : 'انحفظت الملفات في المخزن ✓');
    }
    // no store linked yet: only the screens that were open got it
    if (!r.tvs) return quiet ? syncStatus('') : syncStatus('ما لقيت شاشة مفتوحة. شغّل الشاشة واضغط «أرسلها مرة ثانية»، أو اربط المخزن تحت عشان يوصل حتى لو كانت مقفلة', null, true);
    const miss = find((m) => m.t === 'missing');
    if (miss >= 0 && !quiet) return syncStatus(say(jobs[miss], 'مو على هذا الجهاز، أرسله من الجهاز اللي أضافه', 'مو كلها على هذا الجهاز، أرسلها من الجهاز اللي أضافها'));
    if (other) return syncStatus(`${added.nm} وصل للشاشات المفتوحة ✓ اضغط عليه فوق عشان يصير هو اللي يطلع`);
    syncStatus(onScreen ? `✓ ${say(onScreen, 'وصل', 'وصلت')} للشاشات المفتوحة.${tip}` : 'وصلت الملفات للشاشة ✓');
  }

  // The store keeps exactly the videos in use: missing ones go up from this device, removed ones are dropped.
  // Each change is one fresh commit (no history), so the repo never fills up with old videos.
  async function cloudSync(tok, jobs) {
    const api = async (path, opt = {}) => {
      const res = await fetch(MEDIA_API + path, { ...opt, headers: { ...ghHeaders(tok), ...(opt.body ? { 'Content-Type': 'application/json' } : {}) } });
      if (!res.ok) throw Object.assign(new Error('store ' + res.status), { status: res.status });
      return res.json();
    };
    const ref = await api('/git/ref/heads/main');
    const head = await api('/git/commits/' + ref.object.sha);
    const tree = (await api(`/git/trees/${head.tree.sha}?recursive=1`)).tree.filter((e) => e.type === 'blob');
    const inUse = fileHashes(getStore()) || [];
    const hsOf = (p) => (p.startsWith('v/') ? p.slice(2, 66) : null);
    let keep = tree.filter((e) => !hsOf(e.path) || inUse.includes(hsOf(e.path)));
    const itemFor = (hs) => fileOf(getStore(), hs);
    const whole = (hs) => { const it = itemFor(hs); return !!it && Array.from({ length: mediaParts(it.sz) }, (_, i) => mediaPath(hs, it.mt, i)).every((p) => keep.some((e) => e.path === p)); };
    const have = new Set(inUse.filter(whole));
    const out = { uploaded: [], missing: [] };
    let changed = keep.length !== tree.length;
    const commit = async () => {
      const t = await api('/git/trees', { method: 'POST', body: JSON.stringify({ tree: keep.map((e) => ({ path: e.path, mode: '100644', type: 'blob', sha: e.sha })) }) });
      const cm = await api('/git/commits', { method: 'POST', body: JSON.stringify({ message: 'videos', tree: t.sha, parents: [] }) });
      await api('/git/refs/heads/main', { method: 'PATCH', body: JSON.stringify({ sha: cm.sha, force: true }) });
      changed = false;
    };
    // not on this device: fetch it from a screen that has it (the laptop's, say), so nobody has to add it again
    const gone = jobs.filter((j) => !have.has(j.hs) && !j.blob && itemFor(j.hs));
    gone.forEach((j) => Object.assign(j, { topic, sz: itemFor(j.hs).sz, mt: itemFor(j.hs).mt }));
    if (gone.length) {
      syncStatus(`يجيب ${gone[0].nm} من الشاشة…`, 0);
      try { await fetchFromScreens(gone, (j, f) => syncStatus(`يجيب ${j.nm} من الشاشة ${Math.floor(f * 100)}%`, f)); } catch {}
    }
    for (const j of jobs) {
      if (have.has(j.hs)) continue;
      const it = itemFor(j.hs);
      if (!it) continue;
      if (!j.blob) { out.missing.push(j.nm); continue; }
      const n = mediaParts(it.sz);
      for (let i = 0; i < n; i++) {
        const path = mediaPath(j.hs, it.mt, i);
        if (keep.some((e) => e.path === path)) continue; // went up last time
        syncStatus(`يحفظ ${j.nm} في المخزن…`, i / n);
        const { sha } = await upBlob(tok, j.blob.slice(i * MEDIA_PART, (i + 1) * MEDIA_PART), (f) => syncStatus(`يحفظ ${j.nm} في المخزن ${Math.floor(((i + f) / n) * 100)}%`, ((i + f) / n) * 0.98));
        keep.push({ path, sha });
        changed = true;
      }
      if (!j.pic || j.pic === j.of) await commit(); // each video is kept as soon as it is up, so a later failure doesn't lose it (photos: all together)
      have.add(j.hs);
      out.uploaded.push(j.hs);
    }
    if (changed) await commit();
    cloud = have;
    // the one on the screen just went up: tell the screens now instead of at their next check
    const sel = getStore().map.get('attv'), pick = attPick(getStore());
    if (sel && !sel.it.del && out.uploaded.includes(sel.it.hs)) await getStore().publish({ ...itemOf(sel.it), id: 'attv', n: sel.it.n });
    if (pick && (pick.k === 'pics' ? jobs.some((j) => j.pic && out.uploaded.includes(j.hs)) : out.uploaded.includes(pick.r))) await getStore().publish({ id: 'attw', x: 'attw', k: pick.k, r: pick.r });
    return out;
  }
  return { show, at };
}
// one file into the store (as a git blob), with upload progress
function upBlob(tok, blob, onProg) {
  return new Promise((res, rej) => {
    const rd = new FileReader();
    rd.onerror = () => rej(new Error('read'));
    rd.onload = () => {
      const b64 = String(rd.result).split(',')[1] || '';
      const x = new XMLHttpRequest();
      x.open('POST', MEDIA_API + '/git/blobs');
      for (const [k, v] of Object.entries(ghHeaders(tok))) x.setRequestHeader(k, v);
      x.setRequestHeader('Content-Type', 'application/json');
      x.upload.onprogress = (e) => { if (e.lengthComputable) onProg(e.loaded / e.total); };
      x.onload = () => (x.status < 300 ? res(JSON.parse(x.responseText)) : rej(Object.assign(new Error('store ' + x.status), { status: x.status })));
      x.onerror = () => rej(Object.assign(new Error('net'), { status: 0 }));
      x.send(new Blob(['{"encoding":"base64","content":"', b64, '"}'], { type: 'application/json' }));
    };
    rd.readAsDataURL(blob);
  });
}

/* ---------- «المرفق» links: a site or a game, up to 6 saved ---------- */
function attLinksPanel(getStore, toast) {
  let key, openPv = '';
  const hostOf = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
  const list = () => attLinks(getStore());
  // no name written: the site's address, or on github.io (where every project shares one address) the project's name
  const autoName = (r) => (/\.github\.io$/.test(r.host) && new URL(r.u).pathname.split('/')[1]) || r.host;
  function show() {
    const L = list(), pick = attPick(getStore());
    const k = JSON.stringify([L.map((e) => e && [e.it.lid, e.it.nm, e.it.md]), pick && pick.r, openPv]);
    if (k === key) return;
    key = k;
    $('lkList').innerHTML = L.filter(Boolean).map(({ it }) => {
      const on = !!pick && pick.r === it.lid, inside = it.md === 'in', pv = inside && openPv === it.lid;
      const chip = (a, text, sel) => `<button class="chip${sel ? ' on' : ''}" type="button" data-a="${a}">${text}</button>`;
      return `<div class="lk${on ? ' on' : ''}" data-l="${it.lid}"><button class="lk-pick" type="button" data-a="pick" aria-pressed="${on}"><b>${esc(it.nm)}</b>${it.nm === hostOf(it.u) ? '' : `<bdi dir="ltr">${esc(hostOf(it.u))}</bdi>`}</button>`
        + `<span class="lk-tag">${on ? '✓ في المرفق' : 'اختره'}</span><button class="vt-del" type="button" data-a="del">شيل</button>`
        + (on ? `<div class="lk-x"><div class="chips">${chip('in', 'داخل الشاشة', inside)}${chip('out', 'يفتح لحاله', !inside)}${inside ? chip('pv', pv ? 'اقفل المعاينة' : 'عاين الموقع', false) : ''}</div>`
          + (pv ? `<div class="lk-pv"><iframe src="${esc(it.u)}" sandbox="allow-scripts allow-same-origin allow-forms" title="معاينة الموقع"></iframe></div>` : '')
          + `<p class="help hl">${inside ? 'ينفتح داخل الشاشة وتقفله من جوالك. بعض المواقع تمنع هذا وتطلع فاضية في المعاينة؛ إذا صار كذا اختر «يفتح لحاله».'
            : 'الموقع ما ينعرض داخل الشاشة، فالتلفزيون يروح له. ترجع للشاشة بزر الرجوع في ريموت التلفزيون، وما ينقفل من الجوال.'}</p></div>` : '')
        + '</div>';
    }).join('');
  }
  $('lkList').addEventListener('click', async (ev) => {
    const b = ev.target.closest('button');
    const e = b && list().find((x) => x && x.it.lid === b.closest('.lk').dataset.l);
    if (!e) return;
    const st = getStore(), a = b.dataset.a;
    if (a === 'pick') {
      if (attPick(st)?.r === e.it.lid) return;
      openPv = '';
      await pickAtt(st, 'link', e.it.lid);
      toast('صار هو اللي يطلع في «المرفق»');
    } else if (a === 'pv') { openPv = openPv === e.it.lid ? '' : e.it.lid; show(); }
    else if (a === 'in' || a === 'out') { if (e.it.md !== a) { openPv = ''; await st.publish({ ...e.it, md: a }); } }
    else if (a === 'del') {
      if (!confirm(`تشيل «${e.it.nm}»؟`)) return;
      if (attPick(st)?.r === e.it.lid) await pickAtt(st, null);
      await st.publish({ ...e.it, del: 1 });
      toast('انشال الرابط');
    }
  });
  const err = (m) => { $('lkErr').textContent = m || ''; $('lkErr').hidden = !m; };
  async function add() {
    err('');
    const r = readLink($('lkU').value);
    if (r.err) { $('lkU').focus(); return err(r.err); }
    // the panel's own link carries the editing key: it must never go on the board
    if (/edit\.html/.test(r.u) && /[#&?]k=/.test(r.u)) return err('هذا رابط لوحة التحكم وفيه مفتاح التعديل، ما ينحط على الشاشة');
    if (r.u.startsWith(new URL('./', location.href).href)) return err('هذا رابط الشاشة نفسها');
    const st = getStore(), n = list().findIndex((e) => !e) + 1;
    if (!n) return err('عندك 6 روابط، شيل واحد عشان تضيف');
    const nm = ($('lkN').value.trim().replace(/\s+/g, ' ') || autoName(r)).slice(0, 60);
    const lid = Array.from(crypto.getRandomValues(new Uint8Array(10)), (x) => (x % 36).toString(36)).join('');
    $('lkAdd').disabled = true;
    try {
      await st.publish({ id: `attl-${n}`, x: 'attl', lid, u: r.u, nm, md: r.md });
      await pickAtt(st, 'link', lid);
      for (const id of ['lkU', 'lkN']) { $(id).value = ''; $(id).blur(); }
      toast('انضاف الرابط وصار في «المرفق» ✓');
    } finally { $('lkAdd').disabled = false; }
  }
  $('lkAdd').onclick = add;
  for (const id of ['lkU', 'lkN']) $(id).addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } });
  return { show };
}

/* ---------- the phone as a remote: open and close «المرفق» on the screen, turn pages, enlarge ----------
   Each press is a signed item («attr»). It goes straight to the open screens (PeerJS, a fraction of a second). Opening
   and closing go over ntfy too; turning pages does only when a screen can't be reached directly, which keeps the
   board far below ntfy's daily message limit. */
function remotePanel(getStore, toast, onPic) {
  let rc = null, key, chain = Promise.resolve(), seq = 0, done = 0, states = [], lastRaw = null;
  // what the screens say wins over what this phone last sent (someone may have used the TV's own remote)
  let fixWant = null; // what this phone just asked of «شاشة ثابتة», until the screens answer
  const take = () => {
    const s = states.find((x) => x.op) || states[0];
    if (s && done === seq) rc = { ...s };
    show();
  };
  const line = screenLine((list) => { states = list; take(); });
  const now = () => {
    const st = getStore();
    if (!st) return null;
    const p = attPick(st), v = attVideo(st);
    if (p) return { k: p.k, r: p.r, nm: p.it.nm, it: p.it };
    if (v) { const n = attVideos(st).findIndex((e) => e && e.it.hs === v.hs) + 1 || v.n; return { k: 'vid', r: '', nm: n ? `فيديو ${n}` : 'الفيديو' }; }
    if (attPhoto(st) || attText(st)) return { k: 'std', r: '', nm: attText(st)?.ti || 'الصورة والكلام' };
    return null;
  };
  // where things stand: what a screen said, else the last command sent (from any phone)
  function state() {
    const n = now(), fresh = { op: 0, ...freshPos(n ? n.r : ''), here: true };
    if (!n) return fresh;
    let s = rc;
    if (!s) { const e = getStore().map.get('attr'); const f = getStore().map.get('fix')?.it; s = e ? { ...e.it, op: Date.now() - e.it.v < 12 * 3600e3 && !(f && f.op && f.v > e.it.v) ? e.it.op : 0, here: true } : fresh; }
    return s.r === n.r ? s : { ...fresh, op: s.op };
  }
  function send(patch, msg) {
    const n = now();
    if (!n) return;
    rc = { ...state(), ...patch, r: n.r };
    const my = ++seq;
    show();
    chain = chain.then(async () => {
      if (my !== seq && !msg) return; // quick presses: only the last place matters
      const st = getStore(), { op, r, pg, hf, z, rl } = rc;
      const raw = await st.sealed({ id: 'attr', x: 'attr', op, r, pg, hf, z, rl });
      const direct = await line.say(raw);
      let ok = direct;
      if (!direct || msg) {
        if (lastRaw) st.queue = st.queue.filter((q, i) => i === 0 || q !== lastRaw); // an older press still waiting for the internet
        lastRaw = raw;
        ok = (await st.post(raw)) || direct;
      }
      if (msg) toast(ok ? msg : 'ما فيه نت، وبيوصل للشاشة أول ما يرجع');
    }).catch(() => {}).then(() => { done = my; take(); });
  }
  // «شاشة ثابتة» is open: what a screen says, else the last command sent (opening «المرفق» after it closes it)
  function fixOpen() {
    if (fixWant !== null) return !!fixWant;
    if (states.length) return states.some((s) => s.fx);
    const f = getStore()?.map.get('fix')?.it, a = getStore()?.map.get('attr')?.it;
    return !!f && !!f.op && Date.now() - f.v < 12 * 3600e3 && !(a && a.op && a.v > f.v);
  }
  $('fixGo').onclick = async () => {
    const st = getStore();
    if (!st || fixWant !== null) return;
    if (states.length && states.every((s) => s.fx === undefined)) return toast('الشاشة لسا على النسخة القديمة. حدّث صفحتها من التلفزيون');
    fixWant = fixOpen() ? 0 : 1;
    show();
    const op = fixWant;
    await (chain = chain.then(async () => { // one thing at a time on the line
      const raw = await st.sealed({ id: 'fix', x: 'fix', op });
      const direct = await line.say(raw), ok = (await st.post(raw)) || direct;
      if (op && !states.length) rc = null; // it took the place of «المرفق»
      toast(!ok ? 'ما فيه نت، وبيوصل للشاشة أول ما يرجع' : op ? 'انفتحت على الشاشة ✓' : 'انقفلت من الشاشة ✓');
    }).catch(() => {}));
    fixWant = null;
    take();
  };
  const step = (dir) => { const n = now(), s = state(); if (n && n.k === 'pics') return send({ pg: picStep(s, n.it.pt.length, dir).pg, hf: 0 }); if (n && n.k === 'doc') { const to = docStep(s, n.it.pt, dir); if (to.pg !== s.pg || to.hf !== s.hf) send({ pg: to.pg, hf: to.hf }); } };
  const zoom = (d) => { const s = state(), z = Math.min(SITE_ZOOM.length - 1, Math.max(0, s.z + d)); if (z !== s.z) send({ z }); };
  const leaves = (n) => n.k === 'link' && n.it.md === 'out';

  $('attOpen').onclick = () => {
    const n = now();
    if (!n) return;
    if (leaves(n)) return send({ op: 1 }, 'التلفزيون رايح للموقع ✓');
    send({ op: 1 }, 'انفتح على الشاشة ✓');
  };
  $('rcClose').onclick = () => send({ op: 0 }, 'انقفل من الشاشة ✓');
  $('rcNext').onclick = () => step(1);
  $('rcPrev').onclick = () => step(-1);
  $('rcBig').onclick = () => send({ z: state().z ? 0 : 1, hf: 0 });
  $('rcIn').onclick = () => zoom(1);
  $('rcOut').onclick = () => zoom(-1);
  $('rcRl').onclick = () => { send({ rl: state().rl + 1 }); toast('يحدّث الموقع على الشاشة…'); };

  function show() {
    const n = now();
    if (getStore()) line.want(); // get in touch with the screens
    const fx = fixOpen();
    $('fixGo').textContent = fx ? 'اقفلها من الشاشة' : 'افتحها على الشاشة';
    $('fixGo').disabled = fixWant !== null;
    const s = state(), open = !!n && !!s.op && !leaves(n);
    const st = getStore(), words = !!st && !!(attPhoto(st) || attText(st));
    onPic(open && n.k === 'pics' ? Math.min(s.pg, n.it.pt.length) : 0);
    const k = JSON.stringify([n && [n.k, n.r, n.nm, n.it && n.it.md, n.it && n.it.pt], s, words]);
    if (k === key) return;
    key = k;
    $('attNow').hidden = !n;
    $('rc').hidden = !open;
    document.body.classList.toggle('rc-on', open);
    if (!n) return;
    $('attNowNm').textContent = n.nm;
    $('attOpen').textContent = leaves(n) ? 'افتح الموقع على التلفزيون' : 'افتحه على الشاشة';
    $('attOpen').hidden = open; // the bar at the bottom closes it
    $('attNowK').textContent = open ? 'على الشاشة الآن' : 'في «المرفق» الآن';
    $('vOff').hidden = n.k === 'std';
    $('vOff').textContent = words ? 'رجّع «المرفق» للصورة والكلام' : 'شيله من «المرفق»';
    if (!open) return;
    $('rcNm').textContent = n.nm;
    $('rcSt').textContent = s.here === false ? (n.k === 'pics' ? 'الصور في الطريق للشاشة…' : 'الملف في الطريق للشاشة…') : 'على الشاشة الآن';
    const many = n.k === 'pics' && n.it.pt.length > 1;
    $('rcDoc').hidden = n.k !== 'doc' && !many;
    $('rcBig').hidden = !many && (n.k !== 'doc' || !n.it.pt.includes('1'));
    $('rcSite').hidden = n.k !== 'link';
    if (n.k === 'doc') {
      const pt = n.it.pt, stuck = (d) => { const t = docStep(s, pt, d); return t.pg === s.pg && t.hf === s.hf; };
      $('rcNo').textContent = `${s.pg} من ${pt.length}`;
      $('rcPrev').disabled = stuck(-1);
      $('rcNext').disabled = stuck(1);
      $('rcBig').textContent = s.z ? 'الصفحة كاملة' : 'كبّر الصفحة';
    }
    if (many) {
      $('rcNo').textContent = `${Math.min(s.pg, n.it.pt.length)} من ${n.it.pt.length}`;
      $('rcPrev').disabled = $('rcNext').disabled = false;
      $('rcBig').textContent = s.z ? 'وقّف التبديل' : 'خلّها تتبدل لحالها';
    }
    if (n.k === 'link') { $('rcZ').textContent = Math.round(SITE_ZOOM[s.z] * 100) + '%'; $('rcOut').disabled = !s.z; $('rcIn').disabled = s.z === SITE_ZOOM.length - 1; }
  }
  // one press on a photo: straight to the screen; it costs an ntfy message only when the page wasn't open yet
  const go = (patch) => { const was = !$('rc').hidden; send(patch, was ? undefined : 'انفتحت على الشاشة ✓'); };
  const restart = () => { rc = { op: state().op, ...freshPos(PICS), here: true }; }; // a new set of photos starts from the first
  return { show, go, fresh: restart, forward: (it, raw) => { if (['attw', 'attp', 'attd', 'attl'].includes(it.x)) line.tell(raw); } };
}
// an open line to every screen of the board that is on now; onStates gets what each of them shows
function screenLine(onStates) {
  const conns = new Map(); // connection → { st, slot }
  let peer = null, busy = false, blocked = false, asked = false, tries = 0, acks = null;
  const open = () => [...conns.keys()].filter((c) => c.open);
  const told = () => onStates(open().map((c) => conns.get(c).st).filter(Boolean));
  function attach(c, slot) {
    conns.set(c, { st: null, slot });
    c.on('data', (d) => {
      let m;
      try { m = JSON.parse(d); } catch { return; }
      if (m.t === 'st' && conns.has(c)) {
        const int = (v, lo, hi) => Math.min(hi, Math.max(lo, v | 0));
        conns.get(c).st = { fx: m.fx === undefined ? undefined : int(m.fx, 0, 1), op: int(m.op, 0, 1), r: String(m.r || ''), pg: int(m.pg, 1, DOC_MAX), hf: int(m.hf, 0, 1), z: int(m.z, 0, 3), rl: int(m.rl, 0, 1e9), here: m.here !== false };
        told();
      } else if (m.t === 'ack' && acks) acks(c, m.v);
    });
    c.on('close', () => drop(c));
    c.send('{"t":"watch"}');
  }
  function drop(c) { if (!conns.delete(c)) return; try { c.close(); } catch {} told(); }
  async function connect() {
    if (busy) return;
    busy = true;
    try {
      await loadPeer();
      if (!peer || peer.destroyed || !peer.open) { if (peer) peer.destroy(); peer = null; peer = await newPeer(); }
      const taken = new Set([...conns].filter(([c]) => c.open).map(([, v]) => v.slot));
      let shut = false;
      await Promise.all(Array.from({ length: VSLOTS }, (_, i) => i + 1).filter((n) => !taken.has(n)).map(async (n) => {
        const why = {}, c = await reach(peer, await videoPeerId(topic, n), why);
        if (c) attach(c, n); else if (why.blocked) shut = true;
      }));
      // one slow answer isn't enough to call a screen out of reach: ask again before paying with ntfy messages
      tries = shut ? tries + 1 : 0;
      blocked = tries > 1;
      if (shut && tries < 4) setTimeout(connect, 3000);
    } catch {} finally { busy = false; }
  }
  // looks again every 30 s while no screen answers and the panel is in view (the TV may have just been switched on)
  setInterval(() => { if (asked && !document.hidden && !open().length) connect(); }, 30e3);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden || !asked) return;
    for (const c of [...conns.keys()]) drop(c); // a phone that was asleep has dead lines that still look open
    connect();
  });
  return {
    want() { if (!asked) { asked = true; setTimeout(connect); } }, // not right away: the first call comes while this file is still loading
    tell(raw) { for (const c of open()) { try { c.send(JSON.stringify({ t: 'item', raw })); } catch {} } },
    // true when every open screen confirmed it (and no other screen seems to be there but out of reach)
    async say(raw) {
      const cs = open(), v = JSON.parse(JSON.parse(raw).p).v;
      if (!cs.length) return false;
      const left = new Set(cs);
      await new Promise((res) => {
        const end = () => { clearTimeout(t); acks = null; res(); };
        const t = setTimeout(end, 1500);
        acks = (c, n) => { if (n >= v) left.delete(c); if (!left.size) end(); };
        for (const c of cs) { try { c.send(JSON.stringify({ t: 'item', raw })); } catch {} }
      });
      for (const c of left) drop(c); // no answer: a dead line
      if (left.size) connect();
      return !left.size && !blocked;
    },
  };
}

let peerLib;
const newPeer = () => new Promise((res, rej) => {
  const p = new Peer();
  const t = setTimeout(() => { p.destroy(); rej(new Error('no signalling')); }, 15000);
  p.on('open', () => { clearTimeout(t); res(p); });
  p.on('error', (e) => { if (!p.open) { clearTimeout(t); p.destroy(); rej(e); } });
});
const loadPeer = () => (peerLib ||= new Promise((res, rej) => {
  if (window.Peer) return res();
  const s = document.createElement('script');
  s.src = 'assets/peerjs.min.js'; s.onload = res; s.onerror = rej;
  document.head.append(s);
}));
// Find every open screen of this board; for each video send the signed item, then the file if the screen hasn't got it.
async function fetchFromScreens(jobs, onProg) {
  await loadPeer();
  const peer = await newPeer();
  try {
    const topic = jobs[0].topic;
    const ids = await Promise.all(Array.from({ length: VSLOTS }, (_, i) => videoPeerId(topic, i + 1)));
    const conns = await reachAll(peer, ids);
    for (const j of jobs) {
      for (const c of conns) {
        if (j.blob || !c.open) continue;
        const b = await pullVideo(c, j.hs, j.sz, (f) => onProg(j, f));
        if (b) j.blob = new Blob([b], { type: j.mt });
      }
    }
    conns.forEach((c) => { try { c.close(); } catch {} });
  } finally { setTimeout(() => peer.destroy(), 1500); }
}
async function sendVideos(topic, jobs, onProg) {
  await loadPeer();
  const peer = await newPeer();
  try {
    const ids = await Promise.all(Array.from({ length: VSLOTS }, (_, i) => videoPeerId(topic, i + 1)));
    const conns = await reachAll(peer, ids);
    const res = jobs.map(() => []);
    for (const c of conns) {
      let gone = false; // switched off half way: don't wait for it again with every file
      for (let j = 0; j < jobs.length; j++) {
        const m = c.open && !gone ? await pushVideo(c, jobs[j].raw, jobs[j].blob, (f) => onProg(jobs[j], f), jobs[j].hs) : { t: 'lost' };
        gone ||= m.t === 'lost';
        res[j].push(m);
      }
      try { c.close(); } catch {}
    }
    return { tvs: conns.length, res };
  } finally { setTimeout(() => peer.destroy(), 1500); }
}
// every open screen; once one answers, the others get 3 more seconds (an empty slot doesn't always say so quickly)
function reachAll(peer, ids) {
  return new Promise((res) => {
    const got = [];
    let left = ids.length, grace = null, over = false;
    const end = () => { if (over) return; over = true; clearTimeout(grace); res(got.slice()); };
    for (const id of ids) reach(peer, id).then((c) => {
      if (c && over) { try { c.close(); } catch {} return; }
      if (c) { got.push(c); grace ||= setTimeout(end, 3000); }
      if (--left === 0) end();
    });
  });
}
/* ---------- screen look: داكن / عادي / تلقائي ---------- */
function themePanel(getStore, toast) {
  const LIST = [['dark', 'داكن'], ['light', 'عادي'], ['auto', 'تلقائي']];
  let busy = false;
  function show() {
    const cur = themeSetting(getStore());
    $('themes').innerHTML = LIST.map(([v, n]) => `<button type="button" class="chip${v === cur ? ' on' : ''}" data-v="${v}">${n}</button>`).join('');
  }
  $('themes').onclick = async (e) => {
    const b = e.target.closest('.chip');
    if (!b || busy || b.classList.contains('on')) return;
    busy = true;
    const ok = await getStore().publish({ id: 'cfg', x: 'cfg', th: b.dataset.v });
    busy = false;
    show();
    toast(ok ? `تغيّر شكل الشاشة: ${b.textContent} ✓` : 'انحفظ، وبيتغير أول ما يرجع النت');
  };
  show();
  return { show };
}

let toastT;
function toast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.add('on');
  clearTimeout(toastT);
  toastT = setTimeout(() => el.classList.remove('on'), 2600);
}
