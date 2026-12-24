import * as THREE from 'three';
import { BLOCKS, toon, kiteTex, glowTex } from './world.js';
import { makePerson } from './people.js';
import { REWARDS } from './play.js';

const { damp, lerp, clamp } = THREE.MathUtils, R = (a, b) => a + Math.random() * (b - a), v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const PAPERS = [['Orange', '#f07a2b', '#fff1dc'], ['Turquoise', '#27b3b0', '#fff1dc'], ['Violet', '#8a5bd0', '#ffe9a8'], ['Rose', '#ee6f9b', '#5a1f4a'], ['White', '#fbf4e4', '#c8402f'], ['Lime', '#a8cf3a', '#3a3560'], ['Gold', '#f2c12e', '#8d2420'], ['Midnight', '#2b2f6b', '#ffe08a'],
  ['Flame', '#e84a1c', '#ffd23f'], ['Indigo', '#3b3f9e', '#f6e7c1'], ['Jade', '#1f8a6a', '#f3c84c'], ['Saffron', '#f59d1b', '#7a1f3d'], ['Champion', '#b3202f', '#f2c12e']]; // the last five are festival prizes
const ORBS = 12;
// The kite festival: one named rival at a time. level: how fast you must sweep to cut. need: cuts to win. push: how hard they fly (the faster kite wins a crossing). sharp: how fast their glass string cuts yours.
// Measured with a careless sweeping pilot over 10 matches each: Omid 10, Nilab 10, Zarif 9, Pari 6, Karim 3 wins; a player who does not move loses every match.
export const FEST = [
  { name: 'Omid', fa: 'امید', style: 'Fast and fearless', line: 'Omid flies straight at you. Keep moving, and cross his string at speed.', color: '#e84a1c', mark: '#ffd23f', m: 1, need: 4, hp: 1, level: 0.3, wind: 'breeze', mood: 'day' },
  { name: 'Nilab', fa: 'نیلاب', style: 'Patient and precise', line: 'Nilab waits high and still, then dives. Her glass string is sharp, so never hang still.', color: '#3b3f9e', mark: '#f6e7c1', m: 0, need: 4, hp: 1, level: 0.6, sharp: 1.6, push: 1.25, wind: 'calm', mood: 'day' },
  { name: 'Zarif', fa: 'ظریف', style: 'Quick and slippery', line: 'Zarif never flies the same way twice, and darts off when you come close.', color: '#1f8a6a', mark: '#f3c84c', m: 2, need: 5, hp: 1.3, level: 0.8, push: 1.7, wind: 'gusts', mood: 'dusk' },
  { name: 'Pari', fa: 'پری', style: 'Calm and careful', line: 'Pari guards the air just below you. Her string is thick: hit it hard and often.', color: '#f59d1b', mark: '#7a1f3d', m: 3, need: 4, hp: 2.4, level: 0.85, sharp: 1.5, push: 1.75, wind: 'sunset', mood: 'dusk' },
  { name: 'Ustad Karim', fa: 'استاد کریم', style: 'The old champion', line: 'The champion of the hill flies every style in turn. Six cuts wins the festival.', color: '#b3202f', mark: '#f2c12e', m: 6, need: 6, hp: 1.3, level: 1.1, sharp: 1.3, push: 1.3, wind: 'gusts', mood: 'dusk' },
];
export const WINDS = { calm: ['Calm', 0.45], breeze: ['Gentle breeze', 1], gusts: ['Strong gusts', 1.7], sunset: ['Sunset breeze', 1.15] }; // name, gust strength
const PRIZE = { Flame: 1, Indigo: 2, Jade: 3, Saffron: 4, Champion: 5, Lattice: 2, Rosette: 5 }; // festival rivals beaten to unlock // lights to catch; two are in the sky at a time
const MARKS = ['Moon', 'Stripes', 'Peaks', 'Bars', 'Star', 'Tulip', 'Sun', 'Border', 'Lattice', 'Rosette'], PARTS = ['Bamboo', 'Paste', 'String', 'Paper'];

/** Chapters two and three, plus the neighbours who come back at the end. */
export function makeChapters(c) {
  const { scene, camera, world, G, P, hint, once, input, boy, spool, hero, kites, sound, $, makeString, fx, finish, startFinal, ROOF, ROOF_YAW } = c;

  /* ---------- people: some neighbours exist twice, as a bare shadow and as a person ---------- */
  const LOOKS = {
    elder: { tunic: '#ece4d2', trim: '#9a8468', cap: '#8a6a4a', beard: '#f6f2ea', shawl: '#7a5a48' }, auntie: { tunic: '#4f8f78', trim: '#e6bb58', scarf: '#f0dfba' }, girl: { tunic: '#d9648c', trim: '#7b3a78', scarf: '#f3c84c', scale: 0.72 },
    kid: { tunic: '#5fb0c9', trim: '#2b5c86', cap: '#d9c7a0', scale: 0.8 }, baker: { tunic: '#f6efe0', trim: '#c8402f', cap: '#fbf6ea', beard: '#4a3330', apron: '#fffaf0' }, seller: { tunic: '#8573b8', trim: '#4a3a78', cap: '#5a4438', beard: '#5b4034' },
    farmer: { tunic: '#b7794a', trim: '#6d3b2c', cap: '#c9b79c' }, woman: { tunic: '#c8573a', trim: '#6b2036', scarf: '#bfe0dc' },
  };
  const AT = { // x, y, z, facing
    elder: [-7.6, 5, -37.6, -0.5], auntie: [-4.5, 5, -32.1, 0.8], baker: [3.2, 0, 0.6, -Math.PI / 2], seller: [1.5, 0, -15.8, -Math.PI / 2], farmer: [-0.8, 0, -7, Math.PI / 2], woman: [1.3, 5, -33.2, 1.2], kid: [7.9, 12, -57.4, ROOF_YAW],
  };
  const LINES = { seller: '“So that one is yours. Good knots.”', elder: '“Salaam. The tea is still hot. Sit, when you are done flying.”', auntie: '“You have strong arms. I remember.”', baker: '“Take one while it is warm.”', farmer: '“Pomegranates! Sweet as sugar.”', woman: '“Six kites, six shadows. I counted twice.”' };
  const person = (id, ghost) => {
    const p = makePerson({ ...LOOKS[id], ghost });
    if (id === 'girl') { world.swing.add(p.root); p.root.position.set(0, -2.6, -0.04); } else { const [x, y, z, r] = AT[id]; p.root.position.set(x, y, z); p.root.rotation.y = r; scene.add(p.root); }
    p.root.visible = false; p.id = id; p.sit = id === 'girl' ? 1 : 0; return p;
  };
  const ghosts = Object.fromEntries(['elder', 'auntie', 'girl'].map(id => [id, person(id, true)]));
  const folk = Object.fromEntries(Object.keys(LOOKS).map(id => [id, person(id, false)]));
  const folkBlocks = ['elder', 'auntie', 'seller', 'farmer', 'woman'].map(id => ({ x: AT[id][0], z: AT[id][2], y: AT[id][1], r: 0.42, off: true })); BLOCKS.push(...folkBlocks);

  const bucket = new THREE.Group(), water = new THREE.Mesh(new THREE.CircleGeometry(0.17, 18), toon({ color: '#8fe0f0' })); water.rotation.x = -Math.PI / 2;
  bucket.add(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.15, 0.32, 14, 1, true), toon({ color: '#b9c2cc', side: THREE.DoubleSide })), water); bucket.position.set(-3.4, 5.27, -31.45); bucket.children[0].castShadow = true; scene.add(bucket);

  /* ---------- the player's own kite ---------- */
  const twin = () => { const m = kites[0].mesh.clone(); m.material = new THREE.MeshBasicMaterial({ alphaTest: 0.5, side: THREE.DoubleSide, fog: false }); m.visible = false; scene.add(m); return m; };
  const mine = twin(), foe = twin(); mine.geometry = mine.geometry.clone(); const cloth = Float32Array.from(mine.geometry.attributes.position.array); foe.material.map = kiteTex(1, false, { color: '#231f3a', mark: '#4a4370' });
  const mineShadow = kites[0].shadow.clone(); mineShadow.material = kites[0].shadow.material.clone(); mineShadow.visible = false; scene.add(mineShadow);
  const mineString = makeString('#fff3da', 0.8), foeString = makeString('#1d1a30', 0.8); mineString.visible = foeString.visible = false;
  const design = { paper: 0, mark: 4, art: null };
  const paint = () => {
    const [, color, mark] = PAPERS[design.paper];
    for (const [m, shadow] of [[mine, false], [mineShadow, true]]) { if (m.painted) m.material.map.dispose(); m.painted = true; m.material.map = kiteTex(design.mark, shadow, { color, mark, art: design.art }); m.material.needsUpdate = true; }
  };

  /* ---------- sky lights ---------- */
  const glow = extra => new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), transparent: true, depthWrite: false, fog: false, ...extra }));
  const orbs = Array.from({ length: ORBS }, (_, i) => { const s = glow({ blending: THREE.AdditiveBlending }), core = glow({ color: 0xfff2c8 }); core.scale.setScalar(0.4); s.add(core); s.visible = false; scene.add(s); return { s, i, got: 0 }; });
  const N = 220, sky = new Float32Array(N * 3), base = Array.from({ length: N }, (_, i) => [-30 - ((i * 73) % 260), -28, -175 + ((i * 131) % 250), 4 + ((i * 37) % 40) / 10]);
  const skyGeo = new THREE.BufferGeometry(); skyGeo.setAttribute('position', new THREE.BufferAttribute(sky, 3));
  const lanterns = new THREE.Points(skyGeo, new THREE.PointsMaterial({ map: glowTex(), size: 6, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); lanterns.visible = false; lanterns.frustumCulled = false; scene.add(lanterns);

  /* ---------- shared bits ---------- */
  const near = (x, y, z, r) => Math.hypot(P.pos.x - x, P.pos.z - z) < r && Math.abs(P.pos.y - y) < 1.2;
  const meter = (on, text) => { $('meter').hidden = $('back').hidden = !on; if (text) $('back').textContent = text; $('zone').hidden = true; };
  const bar = (f, color = '#4aa5ee') => { $('bar').style.width = clamp(f, 0, 1) * 100 + '%'; $('bar').style.background = color; };
  const goal = list => { $('goal').hidden = !list; if (list) $('goal').replaceChildren(...list.map(([text, done]) => { const s = document.createElement('span'); s.textContent = (done ? '✓ ' : '') + text; s.className = done ? 'done' : ''; return s; })); };
  let wait = 0; const nudge = (dt, text) => { wait += dt; if (wait > 40) { wait = 0; hint(text, 7); } }; // a player who is lost gets a direction

  /* ---------- chapter two: four shadows with nobody to make them ---------- */
  const swing = { ph: 0, A: 0.3 };
  const TASKS = [
    { id: 'bike', at: [-0.6, 0, -2.4, 1.7], label: 'Ring the bell', help: 'Something is sitting on the bicycle in the middle of the lane.', got: 'He rides off laughing. Two thin bamboo sticks were in his basket.' },
    { id: 'pump', at: [-3.2, 5, -32.4, 1.9], label: 'Help at the pump', how: 'Pull each time her shadow bends down.', help: 'The water pump on the terrace is not alone.', got: 'Water, and a pinch of flour. That makes good paste.' },
    { id: 'tea', at: [-9.2, 5, -36.4, 2], label: 'Pour the tea', how: 'Hold to pour. Stop inside the pale band.', help: 'Somebody is waiting for tea on the terrace.', got: 'He nods, and leaves a ball of string beside the glass.' },
    { id: 'swing', at: [0.2, 9.5, -66.9, 2], label: 'Push the swing', how: 'Push when the seat comes all the way to you.', help: 'Past the alley steps, a white gate opens on a garden.', got: 'She jumps. A sheet of bright paper drifts down from the tree.' },
  ];
  const has = id => G.parts.includes(id), showParts = () => goal(PARTS.map((p, i) => [p, has(TASKS[i].id)]));
  let task = null, beat = 0, count = 0, fill = 0, ride = -1, flash = 0, judged = false;
  function win() { G.parts.push(task.id); sound.chime(); hint(task.got, 6); showParts(); G.state = 'hunt'; meter(false); task = null; wait = 34; }
  function leave() { if (G.state !== 'task') return; G.state = 'hunt'; task = null; meter(false); hint('You can come back to this.', 3); }

  function hunt(dt) {
    for (const k of TASKS) if (!has(k.id) && near(...k.at)) {
      if (input.tap) {
        task = k; count = fill = beat = flash = 0; judged = false; input.clear();
        if (k.id === 'bike') { sound.tone(9); sound.tone(11); ride = 0; win(); return null; }
        G.state = 'task'; meter(true, c.touch ? 'Step back' : 'Step back (Esc)'); hint(k.how, 8);
      }
      return k.label;
    }
    if (G.parts.length < 4) { nudge(dt, TASKS.find(k => !has(k.id)).help); if (near(1.4, 0, -13.6, 2)) once('shop', 'An empty counter. It needs bamboo, paste, string and paper.', 5); return null; }
    nudge(dt, 'You have everything. The kite shop is at the foot of the steps.');
    if (!near(1.4, 0, -13.6, 2.3)) return null;
    if (input.tap) { G.state = 'make'; goal(null); $('make').hidden = false; $('papers').firstElementChild.focus(); }
    return 'Make a kite';
  }
  function tapInTime(open, steps, good, bad, ready) { // shared by the pump and the swing
    $('cue').textContent = flash ? (judged === 'hit' ? good : bad) : open ? 'Now' : ready;
    if (input.tap && !judged) { judged = open ? 'hit' : 'miss'; flash = 0.35; count = open ? count + 1 : Math.max(0, count - 1); if (open) sound.tone(count); sound.step(); }
    bar(count / steps); if (count >= steps) win();
  }
  function play(dt) {
    flash = Math.max(0, flash - dt);
    if (input.keys.has('KeyS') || input.stick.y > 0.8) { leave(); return null; }
    if (task.id === 'pump') { const T = 1.7, was = beat; beat = (beat + dt) % T; if (beat < was) judged = false; tapInTime(beat > T * 0.42 && beat < T * 0.76, 6, 'Good', 'Wait for her', 'Ready'); return task && 'Pull'; }
    if (task.id === 'swing') { const s = Math.sin(swing.ph); if (s < 0) judged = false; tapInTime(s > 0.72, 5, 'Higher', 'Too soon', 'Wait'); return task && 'Push'; }
    $('zone').hidden = false; if (input.held) { fill += dt * 0.36; judged = true; }
    $('cue').textContent = fill > 0.86 ? 'Too full' : input.held ? 'Pouring' : 'Hold to pour'; bar(fill, '#c8702c');
    if (fill > 0.97) { fill = 0; judged = false; input.clear(); hint('It ran over. Start a fresh glass.', 4); }
    else if (!input.held && judged) { judged = false; if (fill >= 0.86) { fill = 0; hint('A little too full. Start a fresh glass.', 4); } else if (fill > 0.68) { win(); return null; } }
    return 'Pour';
  }

  /* ---------- making the kite ---------- */
  const need = name => { const r = REWARDS.find(r => r[1].startsWith(name + ' ')); return r && fx.got.size < r[0] ? r[0] : 0; }; // locked until enough marbles
  const thumb = (b, m, look) => { const to = b.firstChild.getContext('2d'); to.clearRect(0, 0, 100, 100); to.drawImage(kiteTex(m, false, look).image, 0, 0, 100, 100); };
  let shownPaper = -1;
  const sync = () => {
    if (shownPaper !== design.paper) { shownPaper = design.paper; const [, color, mark] = PAPERS[design.paper]; [...$('marks').children].forEach((b, i) => thumb(b, i, { color, mark })); } // patterns are shown on the paper you picked
    $('paperName').textContent = PAPERS[design.paper][0]; $('markName').textContent = design.art ? 'your own painting' : MARKS[design.mark];
    for (const b of $('make').querySelectorAll('#papers button, #marks button')) { const n = need(b.name), f = (PRIZE[b.name] || 0) > (c.progress.fest || 0), who = f && FEST[PRIZE[b.name] - 1].name.split(' ').pop(); b.disabled = !!n || f; b.lastChild.textContent = n || who || ''; b.title = n ? `${b.name}: find ${n} marbles` : f ? `${b.name}: beat ${who}` : b.name; b.setAttribute('aria-label', b.title); } $('paintOpen').setAttribute('aria-pressed', !!design.art); $('locked').hidden = fx.got.size >= 24 && c.progress.fest >= 5; for (const key of ['paper', 'mark']) [...$(key + 's').children].forEach((b, i) => b.setAttribute('aria-pressed', i === design[key] && !(key === 'mark' && design.art))); };
  for (const [key, list] of [['paper', PAPERS.map(p => p[0])], ['mark', MARKS]]) $(key + 's').replaceChildren(...list.map((name, i) => {
    const b = document.createElement('button'), pic = document.createElement('canvas'); b.type = 'button'; pic.width = pic.height = 100; b.append(pic, document.createElement('small')); if (key === 'paper') thumb(b, -1, { color: PAPERS[i][1], mark: PAPERS[i][2] });
    b.name = name; b.onclick = () => { design[key] = i; if (key === 'mark') { design.art = null; c.progress.useArt = false; } sync(); paint(); sound.tone(i); }; return b;
  }));
  $('tie').onclick = () => { $('make').hidden = true; c.save(); if (G.ch === 2) finish(2); else if (G.ch === 3) { G.state = 'lamps'; showLamps(); } else startDuel(); };

  /* ---------- chapter three: lamps, then the flight ---------- */
  const LAMP_HELP = ['The first lamp is at the foot of the steps.', 'There is a lamp at the top of the steps.', 'A lamp stands at the far corner of the terrace, past the tea.', 'A lamp waits at the top of the alley.', 'The last lamp is in the garden, beyond the white gate.'];
  const LAMP_SAY = ['', 'A window lights up, and then another.', 'The whole lane is waking.', 'He waves from somewhere higher.', 'One more.', 'All five. Now up to the roof, where the wind is.'];
  const lampsOn = () => world.lamps.filter(l => l.on).length, showLamps = () => goal([[`Lamps ${lampsOn()} of 5`, lampsOn() === 5]]);
  function setLamp(l, on) { l.on = on; l.halo.visible = on; l.glass.material.color.set(on ? 0xffdf9a : 0x6a7390); l.light.intensity = on ? 22 : 0; }
  function lampWalk(dt) {
    for (const l of world.lamps) if (!l.on && near(l.pos.x, l.pos.y, l.pos.z, 1.9)) {
      if (input.tap) { setLamp(l, true); wait = 0; const n = lampsOn(); world.light(0.03 + n * 0.05); sound.tone(n); sound.tone(n + 2); showLamps(); hint(LAMP_SAY[n], 6); }
      return 'Light the lamp';
    }
    if (lampsOn() < 5) { nudge(dt, LAMP_HELP[world.lamps.findIndex(l => !l.on)]); return null; }
    nudge(dt, 'The wooden stair by the alley lamp leads to the roof.');
    if (near(1.4, 0, -13.6, 1.8)) { if (input.tap) { G.state = 'make'; goal(null); $('make').hidden = false; $('papers').firstElementChild.focus(); } return 'Change your kite'; }
    if (P.pos.distanceTo(ROOF) > 2.3) return null;
    if (input.tap) launch();
    return 'Let the kite up';
  }
  const f = { y: 15, z: -58, vy: 0, vz: 0, n: 0, cut: 0, t: 0 }, FX = -7, MID = -58.4;
  const span = () => Math.min(11, Math.tan((camera.fov * Math.PI) / 360) * 21 * camera.aspect * 0.8); // how far sideways fits on this screen
  const orbAt = (o, t) => [18.8 + Math.sin(o.i * 2.4 + 0.6) * 4.6 + Math.sin(t * 0.9 + o.i) * 1.1, MID + span() * (((o.i * 7) % ORBS) / (ORBS / 2 - 0.5) - 1) * 0.92 + Math.cos(t * 0.8 + o.i * 2) * 1.3];
  const showLights = () => goal([[`Lights ${f.n} of ${ORBS}`, f.n === ORBS]]);
  function launch() { G.state = 'fly'; Object.assign(f, { y: 15, z: -58, vy: 5, vz: 0, n: 0, cut: 0, t: 0 }); orbs.forEach(o => { o.got = 0; o.s.visible = o.i < 2; }); input.clear(); showLights(); hint(c.touch ? 'Steer with the stick. Catch the lights.' : 'Steer with W A S D. Catch the lights.', 7); sound.chime(); }
  /** Shared kite steering. Returns false while the string is cut and the kite is falling. */
  function steer(dt, t) {
    f.snap = Math.max(0, (f.snap || 0) - dt);
    if (f.cut > 0) {
      f.cut -= dt; f.vy -= 9 * dt; f.y += f.vy * dt; f.z += Math.sin(t * 9) * dt * 4;
      if (f.cut <= 0) { Object.assign(f, { y: 14.5, z: -58, vy: 5, vz: 0 }); f.safe = t + 2.5; if (G.state === 'fly') hint('Tied again. Keep clear of the dark kite.', 4); }
      return false;
    }
    const k = input.keys, x = k.has('KeyD') + k.has('ArrowRight') - k.has('KeyA') - k.has('ArrowLeft') + input.stick.x, y = k.has('KeyW') + k.has('ArrowUp') - k.has('KeyS') - k.has('ArrowDown') - input.stick.y;
    const gust = (Math.sin(t * 0.7) * 2.2 + Math.sin(t * 1.9) * 1.1) * windK + (windK > 1.5 ? Math.sin(t * 0.23) * 3 : 0), w = span(), drag = Math.exp(-1.9 * dt); // screen right is -z from this camera
    f.vz = (f.vz + (-clamp(x, -1, 1) * 15 + gust) * dt) * drag; f.vy = (f.vy + (clamp(y, -1, 1) * 13 - 1.2) * dt) * drag; f.z += f.vz * dt; f.y += f.vy * dt;
    if (Math.abs(f.z - MID) > w) f.vz *= -0.3; if (f.y < 13.8 || f.y > 25.5) f.vy *= -0.3;
    f.z = clamp(f.z, MID - w, MID + w); f.y = clamp(f.y, 13.8, 25.5);
    if (input.tap && !f.snap) { // a quick tug throws the kite forward
      let dz = -clamp(x, -1, 1), dy = clamp(y, -1, 1); if (!dz && !dy) { dz = f.vz; dy = f.vy; } const l = Math.hypot(dz, dy) || 1; f.vz += (dz / l) * 10; f.vy += (dy / l) * 8.5; f.snap = 0.9; sound.snap(); fx.burst(mine.position, PAPERS[design.paper][1], 8, 1.6);
    }
    return true;
  }
  function fly(dt, t) {
    if (!steer(dt, t)) return null;
    for (const o of orbs) if (!o.got && o.s.visible) {
      const [oy, oz] = orbAt(o, t); if (Math.hypot(oy - f.y, oz - f.z) > 1.35) continue;
      o.got = 0.01; f.n++; if (orbs[f.n + 1]) orbs[f.n + 1].s.visible = true; sound.tone(f.n); fx.burst(o.s.position, '#ffd98a', 20, 3); world.light(lerp(0.28, 1, f.n / ORBS)); showLights();
      if (f.n === 3) { f.safe = t + 3; hint('A dark kite, with glass on its string. Do not let it touch you.', 5); }
    }
    if (foe.visible && t > (f.safe || 0) && Math.hypot(foe.position.y - f.y, foe.position.z - f.z) < 1.6) { f.cut = 1.5; f.vy = 1; sound.chime(false); hint('Cut! The lights you caught are safe.', 3); }
    if (f.n === ORBS) { G.state = 'bloom'; f.t = f.cut = 0; lanterns.visible = true; goal(null); hint('Every roof on the hill answers.', 6); sound.chime(); }
    return 'Tug';
  }

  /* ---------- kite battle: cross a rival string while moving fast and it cuts; hang still and yours does ---------- */
  const RIVAL = ['#d6412f', '#7a5bd6', '#1f9a78', '#e08a1e'], duel = { lives: 3, cuts: 0, score: 0, mine: 1, combo: 0, comboT: 0, best: c.progress.best || 0, over: 0, rival: null, won: false, danger: false };
  let windK = 1; // 1 is the wind every mode had before the festival
  const rivals = RIVAL.map((color, i) => { const m = twin(); m.material.map = kiteTex([1, 3, 2, 0][i], false, { color, mark: '#241a36' }); const s = makeString(color, 0.9); s.visible = false; return { m, s, color, i, on: false, hp: 1, y: 19, z: MID, vy: 0, vz: 0, ty: 19, tz: MID, think: 0, fall: 0, back: 0, base: v3() }; });
  const strings = () => duel.lives === 1 ? 'Last string' : `${Math.max(0, duel.lives)} strings left`, steerHelp = () => c.progress.fest || c.progress.best ? [] : [[c.touch ? 'Stick steers, Tug speeds up' : 'W A S D steers, E tugs']]; // only until the first result
  const fest = () => duel.rival !== null, showDuel = () => fest() ? goal([[`You and ${FEST[duel.rival].name}`], [`Cuts ${duel.cuts} of ${FEST[duel.rival].need}`], [strings()], [WINDS[FEST[duel.rival].wind][0]], ...steerHelp()]) : goal([[`Score ${duel.score}`], [`Cut ${duel.cuts}`], [strings()], [`Best ${duel.best}`], ...steerHelp()]);
  function startDuel() {
    G.state = 'duel'; P.pos.copy(ROOF); P.pos.z -= 0.8; c.snapCamera(); const mode = G.mode || {}, F = FEST[mode.fest]; duel.rival = F ? mode.fest : null; duel.won = false; windK = F ? WINDS[F.wind][1] : mode.wind ? WINDS[mode.wind][1] : 1;
    if (F) { const r = rivals[0]; if (r.m.material.map) r.m.material.map.dispose(); r.m.material.map = kiteTex(F.m, false, { color: F.color, mark: F.mark }); r.m.material.needsUpdate = true; r.s.material.uniforms.c.value.set(F.color); }
    else { const r = rivals[0]; r.m.material.map.dispose(); r.m.material.map = kiteTex(1, false, { color: RIVAL[0], mark: '#241a36' }); r.s.material.uniforms.c.value.set(RIVAL[0]); }
    Object.assign(duel, { lives: 3, cuts: 0, score: 0, mine: 1, combo: 0, comboT: 0, over: 0, from: G.t }); Object.assign(f, { y: 15, z: -58, vy: 6, vz: 0, cut: 0, snap: 0 }); f.safe = G.t + 3;
    rivals.forEach((r, i) => { r.on = false; r.back = 1.5 + i * 2; r.fall = 0; }); orbs[0].got = 1; duel.heal = 9; input.clear(); meter(true); $('back').hidden = true; showDuel(); hint(F ? `${F.line} The faster kite wins a crossing: tug to speed up.` : mode.daily ? `Today's challenge: score ${mode.target}. ${WINDS[mode.wind][0]}.` : 'Sweep fast across a rival string to cut it. Hang still and yours gets cut.', 9); sound.chime();
  }
  const A2 = v3(), B2 = v3(), C2 = v3(), D2 = v3();
  function crossing(a, b, p, q) { // do the two strings cross on screen? returns how far along the first, or -1
    A2.copy(a).project(camera); B2.copy(b).project(camera); C2.copy(p).project(camera); D2.copy(q).project(camera);
    const rx = B2.x - A2.x, ry = B2.y - A2.y, sx = D2.x - C2.x, sy = D2.y - C2.y, d = rx * sy - ry * sx; if (Math.abs(d) < 1e-6) return -1;
    const u = ((C2.x - A2.x) * sy - (C2.y - A2.y) * sx) / d, v = ((C2.x - A2.x) * ry - (C2.y - A2.y) * rx) / d; return u > 0.05 && u < 1 && v > 0.05 && v < 1 ? u : -1;
  }
  function style(id, r, w) { // how each festival rival chooses where to fly next
    if (id === 0) { r.think = R(0.6, 1.1); r.tz = f.z + R(-2, 2); r.ty = f.y + R(1, 3); r.a = 9; } // Omid hunts you all the time
    else if (id === 1) { r.dive = !r.dive; r.think = r.dive ? 1.5 : R(2.4, 3.4); r.tz = r.dive ? f.z : MID + Math.sign(r.z - MID || 1) * w * 0.85; r.ty = r.dive ? f.y - 2 : 24.5; r.a = r.dive ? 11 : 5; } // Nilab waits, then dives
    else if (id === 2) { const close = Math.hypot(r.z - f.z, r.y - f.y) < 4.5; r.think = R(0.35, 0.7); r.tz = close ? r.z + Math.sign(r.z - f.z || 1) * 6 : MID + R(-w, w); r.ty = close ? r.y + R(-3, 3) : R(15.5, 25); r.a = 9; } // Zarif jinks away
    else { r.think = R(0.8, 1.2); r.tz = f.z + R(-1, 1); r.ty = f.y - 3.2; r.a = 6; } // Pari stays under you
    r.tz = clamp(r.tz, MID - w, MID + w); r.ty = clamp(r.ty, 14.5, 25.5);
  }
  function festEnd() {
    const F = FEST[duel.rival], last = duel.rival === FEST.length - 1; rivals.forEach(r => { r.on = false; }); meter(false);
    if (duel.won) { if ((c.progress.fest || 0) <= duel.rival) { const [name, color, mark] = PAPERS[8 + duel.rival]; G.earned.push({ src: kiteTex(-1, false, { color, mark }).image.toDataURL(), name: `${name} paper`, how: 'for your next kite' }); } c.progress.fest = Math.max(c.progress.fest || 0, duel.rival + 1); c.save(); sync(); }
    finish(4, duel.won ? [last ? 'Champion' : `${F.name} is beaten.`, last ? 'of Kite Hill.' : `${duel.lives === 3 ? 'Not a string lost.' : duel.lives === 1 ? 'On your last string.' : 'Two strings left.'}`, `${F.name}'s kite is drifting down over the hill. Catch it before ${F.name === 'Ustad Karim' ? 'the kids' : F.name} can, and it is yours to keep.`, 'Chase the kite']
      : [`${F.name} wins`, 'this time.', `${F.name} cut all three of your strings. Remember: ${F.line}`, 'Try again']);
  }
  function fight(dt, t) {
    if (duel.over > 0) { if ((duel.over -= dt) <= 0) { if (fest()) { festEnd(); return null; } c.progress.best = duel.best = Math.max(duel.best, duel.score); const daily = c.onDuelEnd?.(duel.score); c.save(); rivals.forEach(r => { r.on = false; }); meter(false); finish(4, daily || [duel.cuts === 1 ? 'One kite cut.' : `${duel.cuts} kites cut.`, `${duel.score} points.`, duel.score >= duel.best && duel.score ? 'A new best on this roof. The whole hill saw it.' : `Your best is ${duel.best}. The wind is still good.`, 'Fly again']); } if (f.cut > 0) steer(dt, t); return null; }
    const F = FEST[duel.rival], flying = steer(dt, t), speed = Math.hypot(f.vy, f.vz), level = F ? F.level : Math.min(duel.cuts / 18, 1.5), need = 3.4 + level * 3.2, want = F ? 1 : Math.min(4, 1 + Math.floor(duel.cuts / 3)), w = span(); let danger = false;
    if (duel.comboT > 0 && (duel.comboT -= dt) <= 0) duel.combo = 0;
    for (const r of rivals) {
      if (r.fall > 0) { r.fall -= dt; r.vy -= 5 * dt; r.y += r.vy * dt; r.z += (r.vz + Math.sin(t * 5) * 3) * dt; if (r.fall <= 0) { r.on = false; r.back = R(0.6, 2); } continue; }
      if (!r.on) { if ((!F || r.i === 0) && (r.back -= dt) < 0 && rivals.filter(q => q.on).length < want) { const side = Math.random() < 0.5 ? -1 : 1; Object.assign(r, { on: true, hp: F ? F.hp : 1, y: R(16, 24), z: MID + side * (w + 3), vy: 0, vz: 0, think: 0 }); r.base.set(-21 - r.i, -3, MID + [-0.75, 0.75, -0.3, 0.35][r.i] * w * 1.5); } continue; }
      if (!F) r.a = 5 + level * 6; if ((r.think -= dt) < 0 && F) { style(F === FEST[4] ? Math.floor(t / 5) % 4 : duel.rival, r, w); r.a *= F.push || 1; } else if (r.think < 0) { r.think = R(1.2, 2.6) - level * 0.6; const hunt = Math.random() < 0.4 + level * 0.3; r.tz = clamp(hunt ? f.z + R(-3, 3) : MID + R(-w, w), MID - w, MID + w); r.ty = clamp(hunt ? f.y + R(0, 4) : R(15.5, 25), 14.5, 25.5); }
      const a = r.a, k = Math.exp(-1.5 * dt); r.vz = (r.vz + clamp(r.tz - r.z, -1, 1) * a * dt) * k; r.vy = (r.vy + clamp(r.ty - r.y, -1, 1) * a * dt) * k; r.z += r.vz * dt; r.y += r.vy * dt;
      const u = flying ? crossing(c.hand(), mine.position, r.base, r.m.position) : -1; r.hit = u >= 0;
      if (u >= 0) {
        tmp.lerpVectors(c.hand(), mine.position, u); if (Math.random() < dt * 26) fx.burst(tmp, speed > need ? '#ffe08a' : '#ff6a4d', 2, 1.6);
        const rs = F ? Math.hypot(r.vy, r.vz) : 0; // festival rivals cut back: the faster kite wins the crossing
        if (speed > need && speed > rs) { r.hp -= dt * (speed - 1.5) * 0.42; duel.mine -= dt * 0.16 * (1 + level); } // even a winning string wears
        else if (t > (f.safe || 0)) { duel.mine -= dt * (0.28 + level * 0.3) * (F?.sharp || 1) * (rs > speed ? 1.6 : 1); danger = true; }
        if (r.hp <= 0) {
          r.fall = 2.2; r.vy = 2; G.slow = 0.55; G.punch = 1; duel.cuts++; duel.combo++; duel.comboT = 5; const pts = 100 * Math.min(duel.combo, 5); duel.score += pts; duel.mine = Math.min(1, duel.mine + 0.06); sound.cut(); sound.tone(Math.min(duel.combo * 2, 12)); fx.burst(r.m.position, r.color, 34, 5); showDuel();
          hint(F ? (duel.cuts >= F.need ? `${F.name}'s kite is cut free!` : `Cut! ${F.need - duel.cuts} more.`) : duel.combo > 1 ? `${duel.combo} in a row! +${pts}` : `Cut! +${pts}`, 2);
          if (F && duel.cuts >= F.need && !duel.over) { duel.won = true; duel.over = 2.4; c.cheer?.(); }
        }
      }
    }
    const o = orbs[0]; if (!o.s.visible && (duel.heal -= dt) < 0) { duel.heal = 13 + level * 5; o.got = 0; o.i = Math.floor(R(0, 99)); o.s.visible = true; }
    if (o.s.visible && !o.got && Math.hypot(o.s.position.y - f.y, o.s.position.z - f.z) < 1.5) { o.got = 0.01; duel.mine = 1; duel.score += 50; sound.chime(); fx.burst(o.s.position, '#ffd98a', 20, 3); showDuel(); hint('String mended. +50', 2); }
    if (duel.mine <= 0) { duel.lives--; duel.combo = 0; duel.mine = 1; f.cut = 1.5; f.vy = 1; sound.cut(); fx.burst(mine.position, '#ffffff', 20, 3); showDuel(); if (duel.lives <= 0) duel.over = 2; else hint(duel.lives === 1 ? 'Last string.' : 'They cut you. Two strings left.', 3); }
    duel.danger = danger; $('cue').textContent = danger ? 'Move! They are cutting you' : 'Your string'; bar(duel.mine, danger || duel.mine < 0.35 ? '#e2553f' : '#4aa5ee');
    return 'Tug';
  }


  /* ---------- per frame ---------- */
  const tmp = v3(), hands = v3(), turn = (o, to, dt) => { const a = to - o.rotation.y; o.rotation.y += Math.atan2(Math.sin(a), Math.cos(a)) * Math.min(1, dt * 4); };
  const grab = who => { who.root.updateWorldMatrix(true, true); who.arms[0].el.localToWorld(hands.set(0, -0.28, 0.06)); who.arms[1].el.localToWorld(tmp.set(0, -0.28, 0.06)); return hands.lerp(tmp, 0.5); };
  function people(dt, t) {
    swing.ph = (swing.ph + dt * 1.85) % (Math.PI * 2); swing.A = damp(swing.A, task?.id === 'swing' ? 0.34 + count * 0.1 : 0.34, 1.5, dt); world.swing.rotation.x = -Math.sin(swing.ph) * swing.A;
    bucket.visible = G.ch === 2; water.position.y = -0.13 + (has('pump') ? 1 : task?.id === 'pump' ? count / 6 : 0) * 0.25;
    const away = p => p.id === 'girl' ? Math.hypot(P.pos.x - 0.2, P.pos.z + 69) : p.root.position.distanceTo(P.pos);
    if (G.ch > 1 && G.ch < 4 && !G.final) for (const g of Object.values(ghosts)) { // shadows leave once they have been helped
      g.root.visible = away(g) < 36 && !(G.ch === 2 && has({ elder: 'tea', auntie: 'pump', girl: 'swing' }[g.id]));
      if (g.root.visible) g.animate(dt, t, g.id === 'auntie' ? { holding: true, pull: task?.id === 'pump' ? Math.sin((beat / 1.7) * Math.PI * 2 - 1.9 - Math.PI / 2 + 0.3) : Math.sin(t * 2.4) } : { sit: g.sit, wave: G.ch === 3 && g.id === 'elder' ? 1 : 0 });
    }
    if (G.final) for (const g of Object.values(folk)) if (g.id !== 'kid') {
      const d = away(g), [x, , z, r] = AT[g.id] || []; g.root.visible = d < 32; if (!g.root.visible) continue;
      g.animate(dt, t + (x || 0), { sit: g.sit, wave: d < 7 ? 1 : 0 });
      if (!g.sit && g.id !== 'baker') turn(g.root, d < 7 ? Math.atan2(P.pos.x - x, P.pos.z - z) : r, dt);
      if (d < 4.2 && LINES[g.id]) once(g.id, LINES[g.id], 5);
    }
    if (G.ch === 1 || G.final) return;
    if (G.ch === 8) { boy.root.visible = spool.visible = false; return; } // Omid has his body back
    const b = boy.root, flying = ['fly', 'bloom', 'duel'].includes(G.state);
    if (G.ch === 2) {
      if (ride >= 0) ride += dt; const z = -2.15 - Math.max(ride, 0) * 6; b.visible = z > -17; b.position.set(Math.min(0, -0.95 + Math.max(ride, 0)), 0.62, z); b.rotation.y = Math.PI; boy.animate(dt, t, { holding: true, sit: 1 });
      spool.visible = true; spool.position.set(1.72, 0.27, -5.35); spool.rotation.set(0, 0.5, 0); return;
    }
    const next = G.ch === 3 && world.lamps.find(l => !l.on); b.visible = true;
    if (next) { b.position.set(next.pos.x + (next.pos.x > 2 ? -0.75 : 0.75), next.pos.y, next.pos.z + (next.pos.z === -62 ? -0.8 : 0.5)); b.rotation.y = Math.atan2(P.pos.x - b.position.x, P.pos.z - b.position.z); } else { b.position.copy(ROOF); b.rotation.y = ROOF_YAW; }
    boy.animate(dt, t, next ? { wave: 1 } : { holding: true, pull: Math.sin(t) * 0.4 }); spool.visible = !next;
    if (!next) { spool.position.copy(grab(boy)); spool.rotation.set(spool.rotation.x + dt * (flying ? 5 : 1.5), ROOF_YAW, 0, 'YXZ'); }
  }
  function kite(dt, t) { // runs after the camera has moved
    const flying = ['fly', 'bloom', 'duel'].includes(G.state), carry = G.ch === 3 && !G.final && G.state === 'lamps';
    mine.visible = flying || carry || G.final || G.state === 'make'; mineShadow.visible = G.final; mineString.visible = (flying && f.cut <= 0) || G.final;
    foe.visible = foeString.visible = G.state === 'fly' && f.n >= 3;
    hero.tail.visible = !carry && hero.root.visible; // the scarf end would poke through the paper
    if (G.state === 'make') { mine.scale.setScalar(0.5); mine.position.set(0.9, 1.85 + Math.sin(t * 1.5) * 0.03, camera.aspect < 1 ? -13.4 : -13.75); mine.rotation.set(0, -Math.PI / 2 + Math.sin(t * 0.9) * 0.25, Math.sin(t * 0.7) * 0.06); }
    else if (carry) { mine.scale.setScalar(0.36); hero.body.localToWorld(mine.position.set(0, 1.02, -0.3)); hero.body.getWorldQuaternion(mine.quaternion); mine.rotateY(Math.PI); mine.rotateZ(0.25); }
    else if (flying) {
      mine.scale.setScalar(0.85); mine.position.set(FX, f.y, f.z); mine.lookAt(camera.position); mine.rotateZ(clamp(f.vz * 0.09, -0.9, 0.9) + (f.cut > 0 ? t * 7 : 0) + Math.sin(t * 2) * 0.05 + (G.state === 'duel' && duel.mine < 0.35 ? Math.sin(t * 40) * 0.06 : 0)); mine.rotateX(clamp(f.vy * 0.03, -0.3, 0.3));
      billow(Math.min(1, Math.hypot(f.vy, f.vz) / 9), t); mineString.material.uniforms.c.value.set(G.state === 'duel' && duel.danger ? '#ff8a6a' : '#fff3da');
      if (mineString.visible) mineString.set(grab(hero), mine.position, 0.7, 1.6);
      if (foe.visible) { foe.scale.setScalar(0.85); foe.position.set(FX, 19.2 + Math.sin(t * 0.8) * 5, MID + Math.sin(t * 0.55 + 1) * span() * 0.95); foe.lookAt(camera.position); foe.rotateZ(Math.sin(t) * 0.4); foeString.set(tmp.set(-24, -4, MID - span()), foe.position, 2, 1.2); }
    } else if (G.final) {
      const du = 3 + Math.sin(t * 0.4 + 9) * 0.28, dv = 0.5 + Math.sin(t * 0.52 + 5) * 0.26, roll = Math.sin(t * 0.85 + 4) * 0.28;
      mine.scale.setScalar(1); c.place(mine, du, dv, roll); mineShadow.position.set(2.955, 8.35 + dv * 1.2, c.wallZ(du)); mineShadow.rotation.z = roll; mineString.set(tmp.set(-26, -5, -40), mine.position, 2.5, 0.8);
    }
    for (const r of rivals) {
      r.m.visible = r.on && G.state === 'duel'; r.s.visible = r.m.visible && !r.fall; if (!r.m.visible) continue;
      r.m.scale.setScalar(0.8); r.m.position.set(FX - 0.4, r.y, r.z); r.m.lookAt(camera.position); r.m.rotateZ(clamp(r.vz * 0.12, -0.8, 0.8) + (r.fall > 0 ? t * 8 : 0)); if (r.s.visible) r.s.set(r.base, r.m.position, 1.2, 1.5 + (r.hit ? 1.2 : 0));
    }
    moveTail(dt, t);
    for (const o of orbs) if (o.s.visible) {
      const [y, z] = orbAt(o, t), core = o.s.children[0]; core.visible = !o.got;
      if (o.got) { o.got += dt; o.s.scale.setScalar(2.6 + o.got * 9); o.s.material.opacity = Math.max(0, 1 - o.got * 2); if (o.got > 0.5) o.s.visible = false; }
      else { o.s.position.set(FX, y, z); o.s.scale.setScalar(2.5 + Math.sin(t * 4 + o.i) * 0.2); o.s.material.opacity = 1; }
    }
    if (G.state === 'bloom') {
      f.t += dt; f.y = damp(f.y, 20.5, 1.2, dt); f.z = damp(f.z, MID, 1.2, dt); f.vz = f.vy = 0;
      base.forEach(([x, y, z, v], i) => { const a = Math.max(0, f.t - (i % 20) * 0.12); sky.set([x + Math.sin(t * 0.5 + i) * 1.5, a ? y + a * v * 1.25 + 4 : -200, z], i * 3); }); skyGeo.attributes.position.needsUpdate = true;
      if (f.t > 9 && !G.seen.dawn) { G.seen.dawn = 1; startFinal(); }
    }
  }

  /** The paper bellies out with speed and its lower edge flutters. */
  const cp = mine.geometry.attributes.position;
  function billow(b, t) {
    for (let q = 0; q < cp.count; q++) { const x = cloth[q * 3], y = cloth[q * 3 + 1]; cp.setZ(q, cloth[q * 3 + 2] - (0.12 + b * 0.3) * (1 - (x / 1.3) ** 2) * (1 - (y / 1.3) ** 2) + Math.sin(t * (9 + b * 8) + x * 2.4) * 0.05 * Math.max(0, -y / 1.3) * (0.4 + b)); }
    cp.needsUpdate = true;
  }
  /* bows on a trailing line: each point follows the one before it */
  const TN = 9, knots = Array.from({ length: TN }, () => v3()), bows = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.16), new THREE.MeshBasicMaterial({ fog: false }), TN), tailLine = makeString('#fff3da', 0.8), o3 = new THREE.Object3D(), tint = new THREE.Color(); bows.frustumCulled = false; scene.add(bows);
  function moveTail(dt, t) {
    const on = mine.visible && ['fly', 'bloom', 'duel'].includes(G.state); bows.visible = tailLine.visible = on; if (!on) return;
    knots[0].set(0, -1.05, 0).applyMatrix4(mine.matrixWorld); if (knots[1].distanceTo(knots[0]) > 6) knots.forEach((k, i) => k.copy(knots[0]).setY(knots[0].y - i * 0.3));
    for (let i = 1; i < TN; i++) { knots[i].y -= dt * 2.2; knots[i].z += Math.sin(t * 4 - i * 0.7) * dt * 1.1; tmp.subVectors(knots[i], knots[i - 1]).setLength(0.33); knots[i].copy(knots[i - 1]).add(tmp); o3.position.copy(knots[i]); o3.rotation.set(0, Math.PI / 2, Math.sin(t * 5 + i)); o3.scale.set(1.2, 0.55, 0.3).multiplyScalar(1 - i * 0.05); o3.updateMatrix(); bows.setMatrixAt(i, o3.matrix); bows.setColorAt(i, tint.set(PAPERS[design.paper][i % 2 + 1])); }
    o3.scale.setScalar(0); o3.updateMatrix(); bows.setMatrixAt(0, o3.matrix); bows.instanceMatrix.needsUpdate = bows.instanceColor.needsUpdate = true; tailLine.set(knots[0], knots[TN - 1], 0, 0.5);
  }

  const update = (dt, t) => G.state === 'duel' ? fight(dt, t) : G.state === 'hunt' ? hunt(dt) : G.state === 'task' ? play(dt) : G.state === 'lamps' ? lampWalk(dt) : G.state === 'fly' ? fly(dt, t) : null;
  function reset(n, final) {
    task = null; ride = -1; wait = count = 0; G.parts = []; $('make').hidden = true; meter(false, c.touch ? 'Let go' : 'Let go (Esc)'); goal(null);
    for (const g of [...Object.values(ghosts), ...Object.values(folk)]) g.root.visible = false; folk.kid.root.visible = !!final; folkBlocks.forEach(b => { b.off = !final; });
    lanterns.visible = false; orbs.forEach((o, k) => { o.i = k; o.s.visible = false; }); rivals.forEach(r => { r.on = false; r.fall = 0; }); spool.visible = true; windK = 1; duel.rival = null;
    world.lamps.forEach(l => { setLamp(l, false); l.light.visible = n === 3 && !final; });
    sync(); paint();
    if (final) return;
    if (n === 2) { G.state = 'hunt'; P.pos.set(0, 0, 3); showParts(); hint('Evening. Four shadows on this hill have nobody to make them. Find them.', 9); }
    if (n === 3) { G.state = 'lamps'; P.pos.set(0.1, 0, -11.5); showLamps(); hint('The lamps went out, and your kite is ready. Light the way up.', 8); }
    if (n === 4) { G.state = 'make'; P.pos.set(0.6, 0, -15.4); $('make').hidden = false; $('papers').firstElementChild.focus(); }
    const m = G.mode || {}; $('tie').textContent = n !== 4 ? 'Tie the last knot' : FEST[m.fest] ? `Fly against ${FEST[m.fest].name}` : m.daily ? "Start today's challenge" : 'Let it fly';
  }
  return { look: () => mine.material.map, FEST, WINDS, PAPERS, MARKS, startDuel, repaint: () => { sync(); paint(); }, duel, rivals, update, people, kite, reset, leave, folk, design, f, orbs, orbAt, TASKS, swing, foe, get beat() { return beat; }, get fill() { return fill; } };
}
