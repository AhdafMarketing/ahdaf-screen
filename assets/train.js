// «قطار أهداف»: the train crosses Riyadh at night, leaves, and comes round again. The head car has the logo,
// then one car for each person, and the last car has the logo again.
// The people's cars come from assets/train/people.bin. This site is public, so that file is locked (AES-GCM) with a key
// made from the board's own address: only a screen opened with the TV link can show them.
const FILE = 'assets/train/people.bin';

async function unlock(topic) {
  const r = await fetch(FILE);
  if (!r.ok) throw new Error('people ' + r.status);
  const buf = await r.arrayBuffer();
  const raw = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('ahdafscr-train:' + topic));
  const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
  const out = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: buf.slice(0, 12) }, key, buf.slice(12));
  // [length of the list][the list: [{ name, size }], in the order of the cars][the pictures, one after the other]
  const n = new DataView(out).getUint32(0);
  let at = 4 + n;
  return JSON.parse(new TextDecoder().decode(new Uint8Array(out, 4, n))).map(({ name, size }) => {
    const src = URL.createObjectURL(new Blob([out.slice(at, at += size)], { type: 'image/webp' }));
    return Object.assign(new Image(), { className: 'tr-car', alt: name, src });
  });
}

/* Every car is drawn where the head car stands, and is sent back along the track: each point stays on its line to the
   vanishing point (the transform-origin), and d is how much further away it is. STEP is the length of one car. */
const STEP = 1.923384e-04, FROM = 6.593e-04, PAST = -2.463e-04;
const pose = (d) => `matrix3d(1,0,0,${-d},0,1,0,0,0,0,1,0,0,0,0,1)`;
const CAR_MS = 2700, GAP = 1800; // the pass, and then a moment of the city on its own

export function trainPage(view) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let cars = [], runs = [], to = 0, run = 0, frames = 0, since = 0;
  const count = (t) => { if (!runs.length) return; since ||= t; frames++; me.fps = Math.round(frames * 1000 / Math.max(1, t - since)); requestAnimationFrame(count); };
  const me = {
    ready: false, lap: 0, fps: null, people: 0,
    // brings the people's cars in, and gets every picture ready to draw so the first pass runs smoothly
    async load(topic) {
      for (const i of view.querySelectorAll('img')) if (i.complete && !i.naturalWidth) i.src = i.getAttribute('src'); // didn't arrive last time
      const people = await unlock(topic);
      await Promise.all([...view.querySelectorAll('img'), ...people].map((i) => i.decode()));
      view.querySelector('.tr-head').after(...people);
      cars = [...view.querySelectorAll('.tr-car')]; // first to last
      cars.forEach((el, i) => { el.style.zIndex = cars.length - i; el.style.transform = pose(i * STEP); });
      to = PAST - (cars.length - 1) * STEP;
      run = Math.round(((FROM - to) / STEP) * CAR_MS);
      view.querySelector('.tr-run').classList.add('on');
      me.people = people.length; me.lap = run + GAP; me.ready = true;
    },
    start() {
      me.stop();
      if (still || !me.ready) return;
      runs = cars.map((el, i) => el.animate([
        { transform: pose(FROM + i * STEP), offset: 0 },
        { transform: pose(to + i * STEP), offset: run / me.lap },
        { transform: pose(to + i * STEP), offset: 1 },
      ], { duration: me.lap, iterations: Infinity }));
      frames = since = 0; requestAnimationFrame(count);
    },
    stop() { for (const r of runs) r.cancel(); runs = []; },
  };
  return me;
}
