// «شاشة اللابتوب»: the laptop's screen, live on the TV. The panel (opened on a laptop) captures it and sends it straight to the
// open screens (PeerJS/WebRTC, nothing is recorded or kept). A screen only takes it after a word signed with the panel's key
// that names the sender, so nobody else can put a picture on the TV.
import { ls, verify, reach, videoPeerId, VSLOTS } from './common.js?v=20261217-125233';

const MARK = 'scr:casting'; // the sender's id, so a board open in the same browser knows the laptop is this one

/* ---------- the laptop (panel) ---------- */
// Put one video codec first in the offer. H.264 is what TVs decode in hardware; VP8 is the second try.
export function codecFirst(sdp, name) {
  return sdp.split(/(?=^m=)/m).map((part) => {
    if (!part.startsWith('m=video')) return part;
    const pts = [...part.matchAll(/^a=rtpmap:(\d+) ([\w-]+)\//gm)].filter((m) => m[2].toUpperCase() === name).map((m) => m[1]);
    if (!pts.length) return part;
    const rtx = [...part.matchAll(/^a=fmtp:(\d+) apt=(\d+)/gm)].filter((m) => pts.includes(m[2])).map((m) => m[1]);
    return part.replace(/^(m=video \S+ \S+ )([\d ]+)/, (_, head, all) => {
      const list = all.trim().split(' '), first = [...pts, ...rtx];
      return head + [...first.filter((p) => list.includes(p)), ...list.filter((p) => !first.includes(p))].join(' ');
    });
  }).join('');
}

export function castPanel({ topic, sign, loadPeer, newPeer, copyLink, toast }) {
  const $ = (id) => document.getElementById(id);
  const can = !!navigator.mediaDevices?.getDisplayMedia && !/Android|iPhone|iPad|iPod/i.test(navigator.userAgent) && !(navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent));
  let st = 'off', stream = null, peer = null, busy = false, again = null, quiet = false;
  const lines = new Map(); // connection to a screen → { call, on, codec }

  function show() {
    const on = !!stream, muted = [...lines.values()].some((l) => l.on && l.mute);
    $('castGo').hidden = !can || on;
    $('castGo').disabled = st === 'ask';
    $('castGo').textContent = st === 'ask' ? 'اختر الشاشة من النافذة…' : 'اعرض شاشة اللابتوب';
    $('castStop').hidden = !on;
    $('castPhone').hidden = can;
    $('castLive').hidden = st !== 'on';
    $('castSt').hidden = !on;
    $('castSt').textContent = { look: 'أوصّلها للتلفزيون…', back: 'انقطع الاتصال بالتلفزيون، أرجّعه الحين…',
      none: 'ما لقيت شاشة مفتوحة. افتح رابط الشاشة على التلفزيون، ويطلع العرض لحاله أول ما تفتح.',
      on: 'شاشتك على التلفزيون الآن. خلّ هذي الصفحة مفتوحة، وكمّل من أي برنامج ثاني.' + (muted ? ' الصوت مكتوم هناك: اضغط «شغّل الصوت» بريموت التلفزيون.' : '') }[st] || '';
  }
  const set = (s) => { st = s; show(); };
  const err = (m) => { $('castErr').textContent = m || ''; $('castErr').hidden = !m; };

  async function begin() {
    if (stream || st === 'ask') return;
    err('');
    set('ask');
    let s;
    try {
      s = await navigator.mediaDevices.getDisplayMedia({
        video: { displaySurface: 'monitor', cursor: 'always', width: { max: 1920 }, height: { max: 1080 }, frameRate: { ideal: 30, max: 30 } },
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
        systemAudio: 'include', surfaceSwitching: 'include', selfBrowserSurface: 'exclude', monitorTypeSurfaces: 'include',
      });
    } catch (e) {
      set('off');
      if (e.name !== 'NotAllowedError' && e.name !== 'AbortError') err('المتصفح ما قدر ياخذ الشاشة. جرّب من Chrome أو Edge.'); // closing the window without choosing is not an error
      return;
    }
    stream = s;
    const v = s.getVideoTracks()[0];
    v.contentHint = 'detail'; // text stays sharp; a busy laptop drops frames, not letters
    v.addEventListener('ended', () => stop('وقف العرض')); // the browser's own «stop sharing»
    // the panel's link carries the editing key, and this page may be on the shared screen: keep it out of the address bar
    if (/[#&]k=/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search);
    quiet = false;
    set('look');
    link();
  }

  // find the open screens and give each of them the picture; keeps looking while nobody has it
  async function link() {
    clearTimeout(again);
    if (!stream || busy || lines.size) return;
    busy = true;
    const mine = stream;
    let old = false, no = false;
    try {
      await loadPeer();
      if (peer) peer.destroy();
      peer = await newPeer();
      if (stream !== mine) return;
      ls.set(MARK, peer.id);
      const p = JSON.stringify({ x: 'cast', pid: peer.id, v: Date.now() }), raw = JSON.stringify({ p, s: await sign(p) }), here = [];
      await Promise.all(Array.from({ length: VSLOTS }, async (_, i) => {
        const c = await reach(peer, await videoPeerId(topic, i + 1));
        if (!c) return;
        const a = await ask(c, raw);
        if (stream !== mine || !a || a.no) { if (stream === mine) { if (a) no = true; else old = true; } try { c.close(); } catch {} return; }
        if (a.same) here.push(c); else give(c);
      }));
      if (stream !== mine) return;
      for (const c of here) { if (lines.size) { try { c.send('{"t":"cast","off":1}'); c.close(); } catch {} } else give(c); } // the board in this laptop's own browser: only when it is the only one
    } catch {} finally {
      busy = false;
      if (stream && stream !== mine) link();
      else if (stream && !lines.size) {
        if (old) stop('', 'التلفزيون لسا على النسخة القديمة. حدّث صفحته مرة وحدة وارجع جرّب.');
        else if (no) stop('', 'الشاشة ما قبلت العرض. افتح لوحة التحكم من رابطها الخاص وجرّب مرة ثانية.');
        else { if (st !== 'back') set('none'); again = setTimeout(link, 5000); }
      }
    }
  }
  function ask(c, raw) {
    return new Promise((res) => {
      const t = setTimeout(() => end(null), 7000);
      const end = (a) => { clearTimeout(t); c.off('data', on); res(a); };
      const on = (d) => { try { const m = JSON.parse(d); if (m.t === 'cast') end(m); } catch {} };
      c.on('data', on);
      try { c.send(JSON.stringify({ t: 'cast', raw })); } catch { end(null); }
    });
  }
  function give(c) {
    const l = { call: null, on: false, mute: false, codec: 'H264', t: null };
    lines.set(c, l);
    c.on('close', () => lost(c));
    c.on('data', (d) => {
      let m;
      try { m = JSON.parse(d); } catch { return; }
      if (m.t !== 'cast' || !lines.has(c)) return;
      if (m.on) { const first = !l.on; l.on = true; l.mute = !!m.mute; clearTimeout(l.t); tune(l.call); if (st !== 'on' && first && !quiet) { quiet = true; toast('شاشتك على التلفزيون ✓'); } set('on'); }
      else if (m.off) { drop(c); if (!lines.size) stop(m.off === 'other' ? 'لابتوب ثاني صار يعرض شاشته' : 'انقفل العرض من التلفزيون'); }
    });
    ring(c, l);
  }
  function ring(c, l) {
    const call = (l.call = peer.call(c.peer, stream, { sdpTransform: (sdp) => codecFirst(sdp, l.codec) }));
    if (!call) return lost(c);
    const pc = call.peerConnection;
    let gone;
    pc?.addEventListener('iceconnectionstatechange', () => { clearTimeout(gone); if (pc.iceConnectionState === 'disconnected') gone = setTimeout(() => { if (l.call === call) lost(c); }, 8000); });
    call.on('error', () => {});
    call.on('close', () => { clearTimeout(gone); if (l.on) setTimeout(() => { if (l.call === call) lost(c); }, 1200); }); // the screen's own word (off) may still be on its way
    // no picture there after a while: once more with the other codec
    l.t = setTimeout(() => {
      if (!lines.has(c) || l.on) return;
      const was = l.call;
      l.call = null;
      try { was.close(); } catch {}
      if (l.codec === 'H264') { l.codec = 'VP8'; return ring(c, l); }
      drop(c);
      if (!lines.size) stop('', 'وصل للتلفزيون بس الصورة ما طلعت. تأكد إن اللابتوب والتلفزيون على نفس الواي فاي وجرّب مرة ثانية.');
    }, 12000);
  }
  async function tune(call) {
    for (const s of call?.peerConnection?.getSenders() || []) {
      if (s.track?.kind !== 'video') continue;
      try {
        const p = s.getParameters();
        if (!p.encodings?.length) continue;
        p.encodings[0].maxBitrate = 8e6; p.encodings[0].maxFramerate = 30;
        p.degradationPreference = 'maintain-resolution';
        await s.setParameters(p);
      } catch {}
    }
  }
  function drop(c) {
    const l = lines.get(c);
    if (!l) return;
    lines.delete(c);
    clearTimeout(l.t);
    try { l.call?.close(); } catch {}
    try { c.close(); } catch {}
  }
  // the Wi-Fi dropped, or the TV restarted: look for it again
  function lost(c) { if (!lines.has(c)) return; drop(c); if (stream && !lines.size) { set('back'); again = setTimeout(link, 1500); } }

  function stop(msg, problem) {
    if (!stream) return;
    const s = stream, p = peer;
    stream = peer = null;
    clearTimeout(again);
    for (const c of lines.keys()) { try { c.send('{"t":"cast","off":1}'); } catch {} }
    s.getTracks().forEach((t) => t.stop());
    setTimeout(() => p?.destroy(), 700);
    for (const l of lines.values()) clearTimeout(l.t);
    lines.clear();
    ls.set(MARK, null);
    set('off');
    err(problem);
    if (msg) toast(msg);
  }
  addEventListener('pagehide', () => stop());
  $('castGo').onclick = begin;
  $('castStop').onclick = () => stop('وقف العرض');
  $('castCopy').onclick = copyLink;
  show();
}

/* ---------- the TV (screen) ---------- */
// open(): show the page; close(): the laptop is done, go back to what was there
export function castView({ video: v, box, snd, label, open, close, note }) {
  let cur = null, muted = false, t = null;
  const say = (c, m) => { try { c.send(JSON.stringify({ t: 'cast', ...m })); } catch {} };
  const sound = () => !!v.srcObject?.getAudioTracks().length;
  const wait = (ms) => { clearTimeout(t); t = setTimeout(() => stop('lost'), ms); };
  const told = () => { if (cur?.up) say(cur.conn, { on: 1, mute: sound() && v.muted ? 1 : 0 }); snd.hidden = !sound(); snd.innerHTML = label(v.muted); };

  // why: 'tv' someone pressed «رجوع» (or opened something else), 'other' another laptop took over, 'lost' no connection, 'done' the laptop stopped
  function stop(why) {
    if (!cur) return;
    const c = cur;
    cur = null;
    clearTimeout(t);
    if (why !== 'done') say(c.conn, { off: why });
    setTimeout(() => { try { c.call?.close(); } catch {} }, 600); // after the word above has left
    v.pause(); v.srcObject = null;
    box.classList.remove('live');
    note('laptop screen off: ' + why);
    if (why !== 'tv' && why !== 'other') close();
  }
  function play() {
    v.muted = muted;
    // with sound if the browser allows it; a page nobody has pressed yet (after a reload) plays it muted, and the button turns it on
    v.play().catch((e) => { if (e.name === 'AbortError') return; v.muted = true; return v.play().catch(() => {}); }).then(told);
  }
  v.addEventListener('playing', () => { if (!cur || !v.videoWidth) return; clearTimeout(t); if (!cur.up) { cur.up = true; note(`laptop screen on ${v.videoWidth}x${v.videoHeight}`); } box.classList.add('live'); told(); });
  snd.addEventListener('click', (e) => { e.stopPropagation(); v.muted = muted = !v.muted; if (v.paused) v.play().catch(() => {}); told(); });

  return {
    async hear(conn, m) {
      if (m.off) { if (cur && cur.conn === conn) stop('done'); return; }
      let it = null, env;
      try { env = JSON.parse(m.raw); it = JSON.parse(env.p); } catch {}
      if (!it || it.x !== 'cast' || it.pid !== conn.peer || !(await verify(env.p, env.s))) return say(conn, { no: 1 });
      conn.castOk = true;
      say(conn, { ok: 1, same: ls.get(MARK) === it.pid ? 1 : 0 });
    },
    call(call, conns) {
      const conn = [...conns].find((c) => c.castOk && c.open && c.peer === call.peer);
      if (!conn) return call.close();
      if (cur && cur.conn !== conn) stop('other');
      const last = cur?.call;
      cur = { conn, call, up: false };
      try { last?.close(); } catch {}
      const is = () => cur && cur.call === call;
      wait(30e3);
      call.on('stream', (s) => { if (!is()) return; if (v.srcObject !== s) v.srcObject = s; open(); play(); });
      call.on('error', () => {});
      call.on('close', () => { if (is()) wait(4000); }); // maybe it comes again with the other codec
      call.answer();
      const pc = call.peerConnection;
      pc?.addEventListener('iceconnectionstatechange', () => {
        if (!is()) return;
        if (pc.iceConnectionState === 'disconnected') wait(8000);
        else if (cur.up && /connected|completed/.test(pc.iceConnectionState)) clearTimeout(t);
      });
    },
    gone(conn) { if (cur && cur.conn === conn) wait(1500); },
    stop,
    get on() { return !!cur; },
    info: () => (cur ? { up: cur.up, size: v.videoWidth + 'x' + v.videoHeight, frames: v.getVideoPlaybackQuality?.().totalVideoFrames, sound: sound(), muted: v.muted } : null),
  };
}
