import * as THREE from 'three';
import { groundAt, canvasTex, kiteTex } from './world.js';
import { REWARDS } from './play.js';

const { clamp } = THREE.MathUtils, v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// id, name, how to find it, badge colour, icon
const STICKERS = [
  ['kite1', 'Five shadows', 'Finish chapter 1', '#e2463a', 'kite'], ['kite2', 'Four gifts', 'Finish chapter 2', '#e08a1e', 'gift'], ['kite3', 'The sixth kite', 'Finish chapter 3', '#2b2f6b', 'moon'],
  ['cat', 'A friend', 'Make friends with the cat', '#e9954a', 'cat'], ['goal', 'Goal!', 'Score on the terrace', '#3fa65f', 'ball'], ['hattrick', 'Hat-trick', 'Score three goals in one visit', '#d9a21c', 'crown'],
  ['marble12', 'Pocketful', 'Find 12 marbles', '#2f9fd8', 'marble'], ['marble24', 'Every marble', 'Find all 24 marbles', '#9a5bd6', 'marbles'], ['pigeons', 'Flutter', 'Scatter the pigeons', '#7d84a3', 'birds'],
  ['naan', 'Still warm', 'Take a naan from the bakery', '#b9784d', 'naan'], ['knock', 'Anybody home?', 'Knock on doors three times', '#2c7fb3', 'door'], ['fly1', 'Light hands', 'Catch a butterfly', '#ee6f9b', 'butterfly'],
  ['fly5', 'Butterfly garden', 'Catch five butterflies', '#6f9e2a', 'flower'], ['photo', 'Snapshot', 'Take a photo', '#3b2230', 'camera'], ['painter', 'Kite painter', 'Paint your own kite', '#1f9a98', 'brush'],
  ['battle', 'Sky champion', 'Cut 10 kites in one battle', '#c8402f', 'cross'], ['runner', 'Kite runner', 'Catch 5 falling kites', '#e07b24', 'dash'], ['runking', 'Fastest on the hill', 'Catch all 8 kites in one run', '#b8327a', 'crown'],
  // festival stickers: shown in their own group after the first 18
  ['fest1', 'First win', 'Beat a festival rival', '#e84a1c', 'kite'], ['champion', 'Champion of the hill', 'Beat Ustad Karim', '#b3202f', 'crown'], ['trophy', 'Kite keeper', 'Catch a festival kite', '#1f8a6a', 'dash'], ['daily', 'Daily flyer', 'Finish a daily challenge', '#f59d1b', 'sun'],
  ['lantern', 'Lamplighter', 'Light 12 roofs in one lantern flight', '#e07b24', 'lantern'], ['valley', 'The whole valley', 'Light all 30 roofs in one flight', '#2b2f6b', 'lantern'],
  ['names', 'Every light has a name', 'Meet all 30 neighbours on lantern flights', '#2f6fb5', 'door'],
  ['tushla', 'Full pockets', 'Win a game of tushla bazi', '#1f9a98', 'marbles'], ['sang', 'Good arm', 'Win a game of sangirag', '#8d6a4a', 'ball'], ['tokhm', 'Hard shell', 'Win three eggs in tokhm jangi', '#c8402f', 'egg'],
  ['supper', 'Eleven places', 'Finish chapter 4', '#b3202f', 'naan'], ['quick', 'Quicker than Zarif', 'Catch Zarif before he reaches the food', '#3d6b2a', 'dash'],
];
const FIRST = 18; // the original journal page
const L = (g, a, b, c, d) => { g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke(); }, O = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
const poly = (g, pts) => { g.beginPath(); pts.forEach(([x, y]) => g.lineTo(x, y)); g.closePath(); g.fill(); };
const star5 = (k, r) => [64 + Math.cos(k * 1.2566 - 1.57) * r, 64 + Math.sin(k * 1.2566 - 1.57) * r];
const ICON = { // drawn in white on a 128 badge; bg is the badge colour, for cut-outs
  kite: (g, bg) => { poly(g, [[64, 24], [96, 58], [64, 100], [32, 58]]); g.strokeStyle = bg; g.lineWidth = 4; L(g, 64, 24, 64, 100); L(g, 32, 58, 96, 58); },
  gift: (g, bg) => { g.fillRect(36, 54, 56, 42); O(g, 54, 46, 10); O(g, 74, 46, 10); g.strokeStyle = bg; g.lineWidth = 6; L(g, 64, 54, 64, 96); L(g, 36, 70, 92, 70); },
  moon: (g, bg) => { O(g, 62, 66, 32); g.fillStyle = bg; O(g, 78, 54, 28); g.fillStyle = '#fff'; O(g, 92, 84, 4); O(g, 84, 98, 3); },
  cat: (g, bg) => { O(g, 64, 70, 30); poly(g, [[38, 58], [42, 30], [60, 46]]); poly(g, [[90, 58], [86, 30], [68, 46]]); g.fillStyle = bg; O(g, 53, 68, 5); O(g, 75, 68, 5); poly(g, [[60, 78], [68, 78], [64, 83]]); },
  ball: (g, bg) => { O(g, 64, 64, 34); g.fillStyle = bg; poly(g, [0, 1, 2, 3, 4].map(k => star5(k, 13))); g.strokeStyle = bg; g.lineWidth = 3; for (let k = 0; k < 5; k++) L(g, ...star5(k, 13), ...star5(k, 30)); },
  crown: (g, bg) => { poly(g, [[30, 90], [30, 46], [48, 66], [64, 36], [80, 66], [98, 46], [98, 90]]); g.fillStyle = bg; O(g, 64, 76, 6); },
  marble: (g, bg) => { O(g, 64, 64, 32); g.strokeStyle = bg; g.lineWidth = 6; g.beginPath(); g.arc(64, 64, 18, 0.4, 3.6); g.stroke(); g.fillStyle = bg; O(g, 52, 50, 5); },
  marbles: (g, bg) => { O(g, 46, 74, 20); O(g, 82, 74, 20); O(g, 64, 44, 20); g.fillStyle = bg; for (const [x, y] of [[40, 68], [76, 68], [58, 38]]) O(g, x, y, 4); },
  birds: g => { g.strokeStyle = '#fff'; g.lineWidth = 7; g.lineCap = 'round'; for (const [x, y, s] of [[50, 58, 1], [82, 80, 0.75]]) { L(g, x - 18 * s, y - 8 * s, x, y); L(g, x, y, x + 18 * s, y - 8 * s); } },
  naan: (g, bg) => { g.beginPath(); g.ellipse(64, 64, 36, 24, -0.3, 0, 7); g.fill(); g.strokeStyle = bg; g.lineWidth = 4; for (const d of [-12, 0, 12]) L(g, 46 + d, 54 + d * 0.4, 82 + d, 66 + d * 0.4); },
  door: (g, bg) => { g.beginPath(); g.moveTo(40, 100); g.lineTo(40, 50); g.arc(64, 50, 24, Math.PI, 0); g.lineTo(88, 100); g.fill(); g.fillStyle = bg; O(g, 78, 74, 5); },
  butterfly: (g, bg) => { for (const s of [-1, 1]) { g.beginPath(); g.ellipse(64 + s * 18, 52, 18, 22, s * -0.4, 0, 7); g.fill(); g.beginPath(); g.ellipse(64 + s * 14, 82, 12, 15, s * 0.3, 0, 7); g.fill(); } g.fillStyle = bg; g.fillRect(61, 40, 6, 52); },
  flower: (g, bg) => { for (let k = 0; k < 5; k++) O(g, 64 + Math.cos(k * 1.2566) * 20, 58 + Math.sin(k * 1.2566) * 20, 15); g.fillStyle = bg; O(g, 64, 58, 10); g.fillStyle = '#fff'; g.fillRect(61, 80, 6, 24); },
  camera: (g, bg) => { g.fillRect(30, 46, 68, 46); g.fillRect(48, 38, 22, 10); g.fillStyle = bg; O(g, 64, 69, 17); g.fillStyle = '#fff'; O(g, 64, 69, 9); },
  brush: g => { g.save(); g.translate(64, 60); g.rotate(-0.75); g.fillRect(-6, -40, 12, 44); poly(g, [[-9, 6], [9, 6], [0, 30]]); g.restore(); g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); g.moveTo(30, 100); g.quadraticCurveTo(50, 86, 70, 100); g.stroke(); },
  dash: g => { poly(g, [[74, 26], [102, 56], [74, 92], [46, 56]]); g.strokeStyle = '#fff'; g.lineWidth = 6; g.lineCap = 'round'; for (const [y, l] of [[46, 22], [60, 30], [74, 18]]) L(g, 38 - l, y, 34, y); L(g, 74, 92, 64, 108); },
  sun: (g, bg) => { g.strokeStyle = '#fff'; g.lineWidth = 7; g.lineCap = 'round'; for (let k = 0; k < 8; k++) L(g, 64 + Math.cos(k * 0.785) * 30, 64 + Math.sin(k * 0.785) * 30, 64 + Math.cos(k * 0.785) * 44, 64 + Math.sin(k * 0.785) * 44); O(g, 64, 64, 22); g.fillStyle = bg; O(g, 64, 64, 9); },
  lantern: (g, bg) => { g.strokeStyle = '#fff'; g.lineWidth = 5; L(g, 64, 20, 64, 34); poly(g, [[46, 34], [82, 34], [92, 52], [84, 92], [44, 92], [36, 52]]); g.fillStyle = bg; g.beginPath(); g.moveTo(64, 46); g.quadraticCurveTo(82, 68, 64, 82); g.quadraticCurveTo(46, 68, 64, 46); g.fill(); g.fillStyle = '#fff'; L(g, 64, 92, 64, 108); },
  egg: (g, bg) => { g.beginPath(); g.ellipse(64, 66, 27, 36, 0, 0, 7); g.fill(); g.strokeStyle = bg; g.lineWidth = 5; g.beginPath(); [[37, 62], [48, 54], [56, 66], [68, 52], [78, 66], [91, 58]].forEach(([x, y]) => g.lineTo(x, y)); g.stroke(); },
  cross: g => { g.strokeStyle = '#fff'; g.lineWidth = 5; L(g, 30, 100, 98, 30); L(g, 30, 30, 98, 100); for (const x of [34, 94]) poly(g, [[x, 18], [x + 11, 29], [x, 42], [x - 11, 29]]); },
};
function badge(icon, color, locked) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  if (locked) { // an empty place in the album, with a pale print of what belongs there
    g.setLineDash([9, 8]); g.lineWidth = 3; g.strokeStyle = '#a58f7c'; g.beginPath(); g.arc(64, 64, 57, 0, 7); g.stroke(); g.setLineDash([]);
    const b = document.createElement('canvas'); b.width = b.height = 128; const q = b.getContext('2d'); q.fillStyle = '#fff'; ICON[icon](q, '#fff'); q.globalCompositeOperation = 'source-in'; q.fillStyle = '#d9c5a4'; q.fillRect(0, 0, 128, 128); g.drawImage(b, 0, 0); return c.toDataURL();
  }
  g.fillStyle = '#fff'; O(g, 64, 64, 62); g.fillStyle = color; O(g, 64, 64, 55); g.fillStyle = '#fff'; ICON[icon](g, color);
  return c.toDataURL();
}

/** Stickers, butterflies, photo mode and the kite painter. */
export function makeExtras({ Folk, Fly, Run, scene, camera, renderer, draw, G, P, cam, once, hint, sound, $, progress, save, T, C, MOVING, touch }) {
  /* ---------- stickers ---------- */
  const owned = new Set(progress.stickers.filter(id => STICKERS.some(s => s[0] === id))), art = {}, queue = [];
  for (const [id, , , color, icon] of STICKERS) art[id] = [badge(icon, color), badge(icon, color, true)];
  let toastT = 0, photos = 0, journal = false, kiteArt = null;
  const TESTS = {
    kite1: () => G.state === 'end' && G.ch === 1, kite2: () => G.state === 'end' && G.ch === 2, kite3: () => G.state === 'end' && G.ch === 3,
    cat: () => T.cat.friend, goal: () => T.ball.goals >= 1, hattrick: () => T.ball.goals >= 3, marble12: () => T.got.size >= 12, marble24: () => T.got.size >= 24,
    pigeons: () => T.stats.pigeons, naan: () => P.boost > 0, knock: () => T.stats.knocks >= 3, fly1: () => progress.flutters >= 1, fly5: () => progress.flutters >= 5,
    fest1: () => progress.fest >= 1, champion: () => progress.fest >= 5, trophy: () => progress.trophies.length > 0, daily: () => !!progress.daily, lantern: () => progress.glow >= 12 || (G.state === 'glide' && Fly().S.lit >= 12), valley: () => progress.glow >= 30, names: () => progress.names.length >= 30, tushla: () => progress.games[0] > 0, sang: () => progress.games[1] > 0, tokhm: () => progress.games[2] > 0,
    supper: () => G.state === 'end' && G.ch === 8, quick: () => G.ch === 8 && Folk().S.caught,
    photo: () => photos > 0, runner: () => progress.runCaught >= 5, runking: () => Run.state.perfect, painter: () => progress.useArt, battle: () => G.state === 'duel' && C.duel.cuts >= 10,
  };
  function stickers(dt) {
    if (G.state !== 'title') for (const [id] of STICKERS) if (!owned.has(id) && TESTS[id]()) { owned.add(id); progress.stickers = [...owned]; save(); const s = STICKERS.find(s => s[0] === id), won = { src: art[id][0], name: s[1], how: 'new sticker' }; G.earned.push(won); if (G.state !== 'end') queue.push(id); }
    if (G.state === 'end' && $('won').children.length < Math.min(4, G.earned.length)) { const w = G.earned.at(-1 - $('won').children.length), d = document.createElement('div'), img = new Image(), text = document.createElement('span'), how = document.createElement('small'); img.src = w.src; img.alt = ''; text.textContent = w.name; how.textContent = w.how; text.append(how); d.append(img, text); d.style.animationDelay = `${0.5 + $('won').children.length * 0.18}s`; $('won').append(d); } // what this walk earned you
    if (toastT > 0) { if ((toastT -= dt) <= 0) $('toast').classList.remove('show'); }
    else if ((toastT -= dt) < -0.4 && queue.length) { // one at a time
      const id = queue.shift(), s = STICKERS.find(s => s[0] === id); $('toast').querySelector('img').src = art[id][0]; $('tname').textContent = `${s[1]} · ${owned.size} of ${STICKERS.length}`;
      $('toast').classList.add('show'); toastT = 3.2; sound.sparkle(); T.burst(v3(P.pos.x, P.pos.y + 2, P.pos.z), s[3], 16, 1.5);
    }
  }
  function openJournal(on) {
    journal = on; $('journal').hidden = !on; if (!on) { $('c').focus(); return; } Fly().drawMap();
    $('jcount').textContent = owned.size === STICKERS.length ? 'Every sticker. The whole hill knows your name.' : `${owned.size} of ${STICKERS.length} stickers. Each empty place says how to fill it.`;
    const fig = (src, name, how, has, cls) => { const f = document.createElement('figure'), img = new Image(), cap = document.createElement('figcaption'); img.src = src; img.alt = ''; cap.textContent = has ? name : how; f.className = (has ? '' : 'locked ') + (cls || ''); f.append(img, cap); return f; };
    const sticker = ([id, name, how]) => fig(art[id][owned.has(id) ? 0 : 1], name, how, owned.has(id));
    $('stickers').replaceChildren(...STICKERS.slice(0, FIRST).map(sticker)); $('stickers2').replaceChildren(...STICKERS.slice(FIRST).map(sticker));
    // every kite design there is, and how to get the ones you have not got yet
    const kites = [...C.PAPERS.map(([name, color, mark], i) => { const r = REWARDS.find(r => r[1].startsWith(name + ' ')), F = C.FEST[i - 8]; return [`${name} paper`, F ? `Beat ${F.name}` : `Find ${r?.[0]} marbles`, F ? progress.fest > i - 8 : !r || T.got.size >= r[0], { color, mark }, 4]; }),
      ...C.FEST.map((F, i) => [`${F.name}'s kite`, `Catch it after beating ${F.name}`, progress.trophies.includes(i), { color: F.color, mark: F.mark }, F.m])];
    kiteArt ||= kites.map(([, , , look, m]) => kiteTex(m, false, look).image.toDataURL());
    $('kiteGallery').replaceChildren(...kites.map(([name, how, has], i) => fig(kiteArt[i], name, how, has, 'kite')));
    $('kcount').textContent = `${kites.filter(k => k[2]).length} of ${kites.length} kites.`;
    const keys = touch ? [['Left stick', 'Walk. Push it all the way to run'], ['Drag', 'Look around'], ['Jump', 'Jump. Some marbles need it'], ['The paper button', 'Whatever you can do here'], ['On the roof', 'The stick steers your kite, Tug speeds it up']] : [['W A S D', 'Walk, or steer your kite'], ['Shift', 'Run'], ['Drag, arrow keys', 'Look around'], ['Space', 'Jump'], ['E', 'Use, pull or tug'], ['P, J, M', 'Photo, journal, sound'], ['Esc', 'Let go, or open the menu']];
    $('controls').replaceChildren(...keys.flatMap(([a, b]) => { const t = document.createElement('dt'), d = document.createElement('dd'); t.textContent = a; d.textContent = b; return [t, d]; }));
    $('jclose').focus({ preventScroll: true }); $('journal').firstElementChild.scrollTop = 0;
  }
  $('jBtn').onclick = () => openJournal(true); $('jclose').onclick = () => openJournal(false);
  $('journal').onclick = e => { if (e.target.id === 'journal') openJournal(false); };

  /* ---------- butterflies: they come to you when you stand still, and a jump catches them ---------- */
  const wing = canvasTex(128, 128, g => { // forewing and hindwing with a dark edge, veins and pale spots
    const shape = (k, fill) => { g.save(); g.translate(4, 66); g.scale(k, k); g.fillStyle = fill; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(18, -46, 70, -66, 118, -58); g.bezierCurveTo(122, -34, 96, -6, 0, 2); g.fill(); g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(50, -4, 92, 4, 88, 30); g.bezierCurveTo(84, 62, 46, 64, 34, 44); g.quadraticCurveTo(12, 26, 0, 0); g.fill(); g.restore(); };
    shape(1, '#4a2a3a'); shape(0.86, '#ffffff'); g.strokeStyle = 'rgba(74,42,58,.45)'; g.lineWidth = 2; for (const [x, y] of [[96, 18], [84, 34], [66, 48], [74, 92], [52, 106]]) L(g, 6, 66, x, y); g.fillStyle = '#fff4d8'; for (const [x, y] of [[112, 14], [106, 28], [92, 40], [84, 96], [70, 110]]) O(g, x, y, 3.4);
  });
  const COLORS = ['#ffb13d', '#ff6fa8', '#7fd3ff', '#fff1a8', '#c79be8', '#ff7a4d'], HOMES = [[0.4, -1.5], [-5.5, -35.5], [-2.2, -66.5], [1.6, -49], [9.4, -57.8], [-0.3, 6]];
  const flies = HOMES.map(([x, z], i) => {
    const g = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ map: wing, color: COLORS[i], side: THREE.DoubleSide, alphaTest: 0.5 });
    const wings = [-1, 1].map(s => { const w = new THREE.Group(), m = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.2), mat); m.position.x = s * 0.1; m.scale.x = s; m.rotation.x = -Math.PI / 2; w.add(m); g.add(w); return w; });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.01, 0.15, 5), new THREE.MeshBasicMaterial({ color: 0x3b2230 })); body.rotation.x = Math.PI / 2; g.add(body); scene.add(g);
    const home = v3(x, groundAt(x, z), z); g.position.copy(home).setY(home.y + 2); return { g, wings, home, ph: i * 1.7, mode: 'roam', t: 0, c: COLORS[i], a: 0, cool: 0 };
  });
  const want = v3(), last = v3(); let still = 0;
  function butterflies(dt, t) {
    const day = G.ch !== 4 && G.ch !== 6 && (G.ch !== 3 || G.final), walking = MOVING.includes(G.state);
    still = walking && P.speed < 0.3 && !P.hop ? still + dt : 0;
    for (const f of flies) {
      f.g.visible = day && f.mode !== 'hide'; f.t += dt; f.cool -= dt; if (!day) continue;
      if (f.mode === 'hide') { if (f.t > 22) { f.mode = 'roam'; f.g.position.copy(f.home).setY(f.home.y + 6); } continue; }
      if (f.mode === 'away') { f.g.position.y += dt * 2.6; f.g.position.x -= dt * 1.6; if (f.t > 3) { f.mode = 'hide'; f.t = 0; } }
      else {
        const near = Math.hypot(f.home.x - P.pos.x, f.home.z - P.pos.z) < 8 && Math.abs(f.home.y - P.pos.y) < 2.5;
        if (f.mode === 'roam' && still > 1.2 && (G.ch !== 1 || G.found || G.t > 60) && near && f.cool < 0 && !flies.some(o => o.mode === 'come')) { f.mode = 'come'; f.t = 0; f.a = Math.atan2(f.g.position.z - P.pos.z, f.g.position.x - P.pos.x); once('fly', 'A butterfly came to you. Jump to catch it.', 5); }
        if (f.mode === 'come') { f.a += dt * 0.75; want.set(P.pos.x + Math.cos(f.a) * 0.85, P.pos.y + 1.95 + Math.sin(t * 2.3 + f.ph) * 0.25, P.pos.z + Math.sin(f.a) * 0.85); if (f.t > 9 || !walking) { f.mode = 'roam'; f.cool = 6; } }
        else want.set(f.home.x + Math.sin(t * 0.45 + f.ph) * 2.4, f.home.y + 1.95 + Math.sin(t * 1.4 + f.ph) * 0.4, f.home.z + Math.cos(t * 0.33 + f.ph * 2) * 2.4);
        last.copy(f.g.position); f.g.position.lerp(want, 1 - Math.exp(-3 * dt)); f.g.position.y += Math.sin(t * 9 + f.ph) * 0.004;
        const dx = f.g.position.x - last.x, dz = f.g.position.z - last.z; if (Math.hypot(dx, dz) > 1e-4) f.g.rotation.y = Math.atan2(dx, dz);
        if (walking && P.hop > 0.2 && Math.hypot(f.g.position.x - P.pos.x, f.g.position.z - P.pos.z) < 1 && Math.abs(f.g.position.y - (P.pos.y + P.hop + 1.5)) < 0.6) {
          f.mode = 'away'; f.t = 0; progress.flutters++; save(); sound.sparkle(); T.burst(f.g.position, f.c, 24, 1.8);
          hint(progress.flutters === 1 ? 'Caught one! You let it go again.' : `Butterflies caught: ${progress.flutters}`, 3);
        }
      }
      f.g.scale.setScalar(1.05 * clamp((f.g.position.distanceTo(camera.position) - 0.9) / 2.2, 0, 1)); // never a wing across the lens
      const flap = (0.5 + 0.5 * Math.sin(t * (f.mode === 'come' ? 14 : 18) + f.ph)) * 1.15; f.wings.forEach((w, s) => { w.rotation.z = (s ? 1 : -1) * flap; });
    }
  }

  /* ---------- photo mode ---------- */
  const FILTERS = [['Natural', 'none'], ['Golden', 'sepia(.28) saturate(1.3) contrast(1.05) brightness(1.04)'], ['Dusk', 'hue-rotate(-14deg) saturate(1.4) contrast(1.08)'], ['Ink', 'grayscale(1) sepia(.25) contrast(1.25)'], ['Dream', 'saturate(1.55) brightness(1.08) contrast(.9)']];
  const photo = { on: false, dist: 4.5, filter: 0 }, look = v3(), dir = v3();
  const syncFilters = () => [...$('filters').children].forEach((b, i) => b.setAttribute('aria-pressed', i === photo.filter));
  $('filters').replaceChildren(...FILTERS.map(([name], i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = name; b.onclick = () => { photo.filter = i; renderer.domElement.style.filter = FILTERS[i][1]; syncFilters(); }; return b; })); syncFilters();
  function setPhoto(on) {
    if (on === photo.on) return; photo.on = on; document.body.classList.toggle('photo', on); $('photo').hidden = !on; renderer.domElement.style.filter = on ? FILTERS[photo.filter][1] : '';
    if (on) { photo.dist = clamp(cam.dist, 1.4, 14); $('zoom').value = photo.dist; once('photo', touch ? 'Drag to move the camera. Pick a filter, then take the photo.' : 'Drag or use W A S D to move the camera. Space takes the photo.', 6); } else $('c').focus();
  }
  $('zoom').oninput = e => { photo.dist = +e.target.value; };
  function frame() {
    if (!photo.on) return;
    const cp = Math.cos(cam.pitch); look.set(P.pos.x, P.pos.y + P.hop + 1.15, P.pos.z); dir.set(Math.sin(cam.yaw) * cp, Math.sin(cam.pitch), Math.cos(cam.yaw) * cp);
    camera.position.copy(look).addScaledVector(dir, photo.dist); camera.lookAt(look); camera.updateMatrixWorld();
  }
  const place = () => P.pos.y > 11 ? 'the rooftop' : P.pos.z < -60 && P.pos.y > 9 ? 'the garden' : P.pos.z < -42 ? 'the alley' : P.pos.y > 4.5 ? 'the terrace' : P.pos.z < -18 ? 'the steps' : 'the lane';
  const when = () => G.final ? 'the next afternoon' : ['afternoon', 'evening', 'night', 'evening', 'afternoon', 'dusk', 'afternoon', 'the day of the supper'][G.ch - 1];
  function shoot() {
    frame(); draw(); // the WebGL picture can only be read in the same task as the render
    const src = renderer.domElement, W = 760, ih = Math.round((W * src.height) / src.width), pad = 30, cv = document.createElement('canvas'); cv.width = W + pad * 2; cv.height = ih + pad + 112;
    const g = cv.getContext('2d'); g.fillStyle = '#fbf6ea'; g.fillRect(0, 0, cv.width, cv.height);
    if ('filter' in g) g.filter = FILTERS[photo.filter][1]; g.drawImage(src, pad, pad, W, ih); g.filter = 'none';
    const v = g.createRadialGradient(pad + W / 2, pad + ih / 2, ih * 0.45, pad + W / 2, pad + ih / 2, W * 0.7); v.addColorStop(0, 'rgba(60,20,50,0)'); v.addColorStop(1, 'rgba(60,20,50,.32)'); g.fillStyle = v; g.fillRect(pad, pad, W, ih);
    g.fillStyle = '#3b2230'; g.font = 'italic 500 30px Lora,serif'; g.fillText(`Kite Hill · ${place()}, ${when()}`, pad + 4, ih + pad + 62);
    g.font = '600 17px Lora,serif'; g.fillStyle = 'rgba(59,34,48,.55)'; g.textAlign = 'right'; g.fillText('BhmN', pad + W - 4, ih + pad + 62);
    const img = new Image(); img.src = cv.toDataURL('image/jpeg', 0.9); img.alt = 'A photo you took'; img.tabIndex = 0; img.onclick = () => view(img.src); img.onkeydown = e => { if (e.key === 'Enter') view(img.src); };
    $('gallery').prepend(img); while ($('gallery').children.length > 8) $('gallery').lastChild.remove(); // shortcut: photos last for this visit only; too large for local storage
    photos++; sound.shutter(); $('flash').classList.remove('go'); void $('flash').offsetWidth; $('flash').classList.add('go');
  }
  const view = src => { $('viewer').hidden = false; $('viewer').querySelector('img').src = src; $('vclose').focus(); };
  $('shoot').onclick = shoot; $('pclose').onclick = () => setPhoto(false); $('snapBtn').onclick = () => setPhoto(true); $('vclose').onclick = () => { $('viewer').hidden = true; };

  /* ---------- the kite painter ---------- */
  const pad = $('pad'), pg = pad.getContext('2d'), bg = $('padbg').getContext('2d'), INKS = ['#fff8ea', '#2a1a2e', '#e2463a', '#f5c332', '#3fa65f', '#2f86d6', '#ee6f9b', '#8a5bd0', 'erase'];
  const brush = { ink: 1, size: 12 }; let strokes = 0, prev = null;
  const button = (text, fn) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.onclick = fn; return b; };
  $('inks').replaceChildren(...INKS.map((c, i) => { const b = button(c === 'erase' ? 'Erase' : '', () => { brush.ink = i; syncTools(); }); b.className = 'ink'; if (c !== 'erase') { b.style.background = c; b.setAttribute('aria-label', `Colour ${i + 1}`); } return b; }));
  $('sizes').replaceChildren(...[[5, 'Fine'], [12, 'Medium'], [24, 'Thick']].map(([s, name]) => { const b = button(name, () => { brush.size = s; syncTools(); }); b.dataset.s = s; return b; }));
  const syncTools = () => { [...$('inks').children].forEach((b, i) => b.setAttribute('aria-pressed', i === brush.ink)); [...$('sizes').children].forEach(b => b.setAttribute('aria-pressed', +b.dataset.s === brush.size)); }; syncTools();
  function guide() { // the empty kite in its paper colour, the same shape as the kite texture
    bg.clearRect(0, 0, 256, 256); bg.fillStyle = C.PAPERS[C.design.paper][1];
    poly(bg, [[128, 16], [244, 120], [128, 232], [12, 120]]); bg.strokeStyle = 'rgba(80,45,40,.4)'; bg.lineWidth = 3; L(bg, 128, 16, 128, 232); L(bg, 12, 120, 244, 120);
  }
  const at = e => { const r = pad.getBoundingClientRect(); return [((e.clientX - r.left) * 256) / r.width, ((e.clientY - r.top) * 256) / r.height]; };
  function paintTo(p) {
    const erase = INKS[brush.ink] === 'erase'; pg.globalCompositeOperation = erase ? 'destination-out' : 'source-over'; pg.strokeStyle = erase ? '#000' : INKS[brush.ink];
    pg.lineWidth = brush.size; pg.lineCap = pg.lineJoin = 'round'; pg.beginPath(); pg.moveTo(prev[0] + 0.01, prev[1]); pg.lineTo(p[0], p[1]); pg.stroke(); prev = p; strokes++;
  }
  pad.onpointerdown = e => { pad.setPointerCapture(e.pointerId); prev = at(e); paintTo(prev); };
  pad.onpointermove = e => { if (prev) paintTo(at(e)); };
  pad.onpointerup = pad.onpointercancel = () => { if (!prev) return; prev = null; C.design.art = pad; C.repaint(); }; // the kite in the shop updates as you paint
  $('paintOpen').onclick = () => { $('make').classList.add('painting'); guide(); };
  $('pclear').onclick = () => { pg.clearRect(0, 0, 256, 256); strokes = 0; C.repaint(); };
  $('pdone').onclick = () => {
    $('make').classList.remove('painting'); C.design.art = strokes ? pad : null; progress.useArt = !!strokes; progress.art = strokes ? pad.toDataURL('image/png') : ''; save(); C.repaint(); $('tie').focus();
  };
  if (progress.art) { const img = new Image(); img.onload = () => { pg.drawImage(img, 0, 0); strokes = 1; if (progress.useArt) { C.design.art = pad; C.repaint(); } }; img.src = progress.art; }

  /* ---------- glue ---------- */
  function key(e) { // returns true when the key was used here
    if (G.state === 'title' || G.state === 'end') return false;
    if (!$('viewer').hidden) { if (e.code === 'Escape') $('viewer').hidden = true; return true; }
    if (journal) { if (e.code === 'Escape' || e.code === 'KeyJ') openJournal(false); return true; }
    if (photo.on) {
      const k = e.code, yaw = { KeyA: 1, ArrowLeft: 1, KeyD: -1, ArrowRight: -1 }[k], pitch = { KeyW: 1, ArrowUp: 1, KeyS: -1, ArrowDown: -1 }[k];
      if (k === 'Escape' || k === 'KeyP') setPhoto(false);
      else if (k === 'Space') { e.preventDefault(); if (!e.repeat) shoot(); }
      else if (yaw) cam.yaw += yaw * 0.07; else if (pitch) cam.pitch = clamp(cam.pitch - pitch * 0.05, -0.75, 0.9);
      else if (k === 'KeyQ' || k === 'Minus') photo.dist = Math.min(14, photo.dist + 0.4); else if (k === 'KeyE' || k === 'Equal') photo.dist = Math.max(1.4, photo.dist - 0.4);
      $('zoom').value = photo.dist; return true;
    }
    if (G.state === 'make' || e.repeat) return false;
    if (e.code === 'KeyJ') { openJournal(true); return true; } if (e.code === 'KeyP') { setPhoto(true); return true; }
    return false;
  }
  const update = (dt, t) => { butterflies(dt, t); stickers(dt); };
  return { update, frame, key, shoot, setPhoto, openJournal, paused: () => photo.on || journal, photo, owned, flies, STICKERS };
}
