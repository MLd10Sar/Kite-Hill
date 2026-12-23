import * as THREE from 'three';
import { BLOCKS, toon, canvasTex } from './world.js';
import { makePerson, ink } from './people.js';
import { KIDS } from './running.js';

const { clamp, damp, lerp } = THREE.MathUtils, v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), R = (a, b) => a + Math.random() * (b - a), bell = () => (Math.random() + Math.random() + Math.random() - 1.5) * 1.15;
const Y = 5; // the terrace
export const RING = { x: 0.2, z: -36.3, r: 1.2 }, SLAB = { x: -8.3, z: -32.6 }, FROM = { x: 0.6, z: -32.6 }, TABLE = { x: -9.2, z: -37.55 };
const NAMES = [['Tushla bazi', 'تشله بازی', 'glass marbles'], ['Sangirag', 'سنگیرگ', 'stone throwing'], ['Tokhm jangi', 'تخم جنگی', 'egg fighting']];
const HEARD = ['a dull thud', 'a soft tock', 'a plain tick', 'a clear tick', 'a bright ping'];

/** Three games from the streets of Kabul, played on the terrace against the neighbourhood kids. Rules vary from street to street; these are short versions. */
export function makeStreet({ scene, G, P, T, hero, input, hint, sound, $, progress, save, camera, makeString }) {
  const S = { game: -1, me: 0, them: 0, turn: 0, phase: '', wait: 0, aim: 0, hold: 0, held: false, power: 0, spin: 0 }, BALL = new THREE.SphereGeometry(1, 16, 12), aimLine = makeString('#fff6d8', 0.75); aimLine.visible = false;
  const shot = [[v3().toArray(), v3().toArray()], [v3().toArray(), v3().toArray()]], tmp = v3(), a = v3(), b = v3();
  const look = (px, py, pz, lx, ly, lz) => { shot[0] = [[px, py, pz], [lx, ly, lz]]; const k = 1.22; shot[1] = [[lx + (px - lx) * k, ly + (py - ly) * k, lz + (pz - lz) * k], [lx, ly, lz]]; };

  /* ---------- the kids and the props ---------- */
  const kids = [[0, 1.75, -37.4, -2.1], [1, 1.9, -31.3, -1.9], [2, -9.2, -39.95, 0]].map(([i, x, z, yaw]) => { const p = makePerson({ ...KIDS[i][1], scale: 0.78 }); p.name = KIDS[i][0]; p.x = x; p.z = z; p.yaw = yaw; p.cheer = 0; p.root.position.set(x, Y, z); p.root.rotation.y = yaw; p.root.visible = false; scene.add(p.root); p.block = { x, z, r: 0.42, y: Y, off: true }; BLOCKS.push(p.block); return p; });
  const flat = (x, z, w, h, draw) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, map: canvasTex(512, 512, draw) })); m.rotation.x = -Math.PI / 2; m.position.set(x, Y + 0.012, z); m.renderOrder = 1; scene.add(m); return m; };
  flat(RING.x, RING.z, RING.r * 2.2, RING.r * 2.2, (g, w) => { g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineCap = 'round'; for (let k = 0; k < 3; k++) { g.lineWidth = 7 - k * 2; g.beginPath(); for (let q = 0; q <= 90; q++) { const c = q * 0.0705 + k, r = w / 2.2 + Math.sin(q * 1.7 + k * 3) * 2.5; g.lineTo(w / 2 + Math.cos(c) * r, w / 2 + Math.sin(c) * r); } g.stroke(); } });
  flat(FROM.x - 0.45, FROM.z, 0.3, 1.5, (g, w, h) => { g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 60; g.beginPath(); g.moveTo(w / 2, 20); g.lineTo(w / 2 + 14, h - 20); g.stroke(); });
  const glassTex = c => canvasTex(64, 32, g => { g.fillStyle = c; g.fillRect(0, 0, 64, 32); g.lineWidth = 6; g.strokeStyle = 'rgba(255,255,255,.9)'; for (const x of [4, 36]) { g.beginPath(); g.moveTo(x, 32); g.bezierCurveTo(x + 24, 22, x - 12, 10, x + 14, 0); g.stroke(); } g.fillStyle = 'rgba(40,16,50,.25)'; g.fillRect(0, 0, 64, 8); });
  const MR = 0.075, glass = (c, r = MR) => { const m = new THREE.Mesh(BALL, toon({ map: glassTex(c), emissive: new THREE.Color(c).multiplyScalar(0.35) }, { paint: 0, rim: 1.2 })); m.scale.setScalar(r); m.castShadow = true; scene.add(m); return { m, r, p: v3(), v: v3(), out: false }; };
  const marbles = ['#ff6a4d', '#4ac4ff', '#ffd23f', '#7be06a', '#d98cff', '#ff8cc0', '#3fd0c0'].map(c => glass(c)), taw = [glass('#fff3da', 0.098), glass('#3b5bd6', 0.098)];
  const slab = new THREE.Group(), stoneMat = toon({ color: '#b9a48c' }, { paint: 0.2 }); slab.position.set(SLAB.x, Y, SLAB.z); { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 0.62, 7), stoneMat); m.scale.z = 1; m.scale.x = 0.38; m.position.y = 0.3; m.castShadow = true; m.add(new THREE.Mesh(m.geometry, ink)); slab.add(m); } scene.add(slab);
  const rock = c => { const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.1), toon({ color: c }, { paint: 0.15, rim: 0.8 })); m.castShadow = true; m.add(new THREE.Mesh(m.geometry, ink)); scene.add(m); return { m, p: v3(0, -50, 0), v: v3(), rest: true, hit: false }; }, stones = [rock('#e8806a'), rock('#7f9fd0')], fall = { a: 0, w: 0 };
  const EGG = new THREE.SphereGeometry(1, 18, 14), eggTex = (c, d, cracked) => canvasTex(256, 128, (g, w, h) => { g.fillStyle = c; g.fillRect(0, 0, w, h); g.fillStyle = d; for (let x = 0; x < w; x += 32) { g.beginPath(); g.arc(x + 16, h / 2, 9, 0, 7); g.fill(); } g.fillRect(0, h * 0.28, w, 6); g.fillRect(0, h * 0.68, w, 6); if (cracked) { g.strokeStyle = '#3a2030'; g.lineWidth = 3; for (let k = 0; k < 7; k++) { g.beginPath(); let x = k * 37, y = 0; g.moveTo(x, y); while (y < h * 0.6) { x += (Math.sin(k * 9 + y) * 14); y += 12; g.lineTo(x, y); } g.stroke(); } } });
  const PAINT = [['#e2463a', '#fff3da'], ['#2f86d6', '#ffd23f'], ['#3fa65f', '#fff3da'], ['#8a5bd0', '#ffb3d1'], ['#f0962e', '#7a1f3a'], ['#fff3da', '#c0392b']], egg = i => { const m = new THREE.Mesh(EGG, toon({ map: eggTex(...PAINT[i]) }, { paint: 0, rim: 0.8 })), c = eggTex(...PAINT[i], true); m.scale.set(0.075, 0.1, 0.075); m.castShadow = true; scene.add(m); return { m, whole: m.material.map, cracked: c, h: 0 }; };
  const eggs = [0, 1, 2, 3, 4].map(egg), theirs = egg(5), E = { pick: 2, taps: 3, known: new Set(), round: 0, wear: 0, t: 0, q: 0, clash: 0, his: 0, won: false };
  const rack = (e, i) => e.m.position.set(TABLE.x + (i - 2) * 0.27, Y + 0.44, TABLE.z); // painted eggs on the carpet of the tea bed
  const tidy = () => { marbles.forEach((m, i) => { const q = i * 1.047, r = i === 6 ? 0 : 0.5; m.p.set(RING.x + Math.cos(q) * r, Y + MR, RING.z + Math.sin(q) * r); m.v.set(0, 0, 0); m.out = false; m.m.visible = true; }); taw.forEach((t, i) => { t.p.set(RING.x + (i ? 0.5 : -0.4), Y + 0.098, RING.z + (i ? -1 : 1) * RING.r); t.v.set(0, 0, 0); }); eggs.forEach((e, i) => { e.m.visible = true; e.m.material.map = e.whole; e.m.rotation.set(0, i, 0.12); rack(e, i); }); theirs.m.visible = false; stones.forEach(s => { s.p.set(0, -50, 0); s.rest = true; }); fall.a = fall.w = 0; };

  /* ---------- shared ---------- */
  const panel = lines => { $('goal').replaceChildren(...lines.map((t, i) => { const s = document.createElement('span'); s.textContent = t; if (!i) s.className = 'head'; return s; })); $('goal').hidden = false; };
  const board = () => panel([NAMES[S.game][0], S.game === 2 ? `Eggs won ${S.me} of 3` : `You ${S.me} · ${kids[S.game].name} ${S.them}`, S.game === 0 ? 'First to 4 marbles' : S.game === 1 ? 'First to 6 · nearest 1, hit 2' : S.phase === 'pick' ? `Taps left: ${E.taps}` : 'Stop the bar on the gold']);
  const lobby = () => { G.found = true; panel([...NAMES.map((n, i) => `${n[0]}${progress.games[i] ? ` · won ${progress.games[i]}` : ''}`)]); };
  const meter = (cue, k, color = '#f0b63a') => { $('meter').hidden = false; $('cue').textContent = cue; $('bar').style.width = clamp(k, 0, 1) * 100 + '%'; $('bar').style.background = color; };
  const rim = i => taw[i].p.set(RING.x + (i ? 0.5 : 0), Y + 0.098, RING.z + (i ? -1 : 1) * RING.r);
  function begin(i) {
    Object.assign(S, { game: i, me: 0, them: 0, turn: 0, phase: 'aim', wait: 0, aim: 0, hold: 0, held: true, power: 0 }); tidy(); G.state = 'street'; $('back').hidden = false; $('back').textContent = document.body.classList.contains('touch') ? 'Leave' : 'Leave (Esc)'; $('zone').hidden = i !== 2; $('zone').style.left = '42%'; $('zone').style.width = '16%'; input.clear(); P.hop = P.vh = 0;
    if (i === 0) { rim(0); aimAt(0); hint('Tushla bazi. Roll your white marble and knock the others out of the ring. What you knock out, you keep.', 8); }
    if (i === 1) S.aim = R(-0.2, 0.2);
    if (i === 1) hint('Sangirag. The stone that lands nearest the target scores 1. Hit the target and it is 2.', 8);
    if (i === 2) { const h = [0.2, 0.4, 0.55, 0.75, 0.95].sort(() => Math.random() - 0.5); eggs.forEach((e, k) => { e.h = h[k]; }); Object.assign(E, { pick: 2, taps: 3, known: new Set(), round: 0, wear: 0, clash: 0 }); S.phase = 'pick'; hero.root.visible = false; tapEgg(); hint('Tokhm jangi. Tap an egg to hear its shell, and choose a hard one. The egg that cracks is lost.', 8); }
    board();
  }
  function leave() {
    if (G.state !== 'street') return; G.state = S.back || 'walk'; const at = [[RING.x - 1.7, RING.z + 0.8], [FROM.x, FROM.z], [TABLE.x + 1.4, TABLE.z + 1.4]][S.game]; P.pos.set(at[0], Y, at[1]); hero.root.visible = true; S.game = -1; aimLine.visible = false; $('meter').hidden = $('back').hidden = $('zone').hidden = true; $('back').textContent = document.body.classList.contains('touch') ? 'Let go' : 'Let go (Esc)'; $('goal').hidden = true; if (G.ch === 7) lobby(); tidy();
  }
  function over(won) {
    S.phase = 'done'; aimLine.visible = false; $('meter').hidden = true; const k = kids[S.game], n = S.game; if (won) { progress.games[n]++; save(); sound.cheer(); T.burst(tmp.set(P.pos.x, Y + 1.9, P.pos.z), '#ffd23f', 34, 4); } else { sound.chime(false); k.cheer = 4; }
    hint(won ? ['You win! Omid pays up, one marble at a time.', 'You win! Nilab wants to throw again. Of course she does.', 'Three cracked eggs, and yours is whole. Zarif gets the salt.'][n] : ['Omid wins, and his pockets click all the way home.', 'Nilab wins. She practises on tin cans.', 'Your shell gave way. Now you both eat egg.'][n], 7);
  }
  /** Hold to charge, let go to shoot. Power swings up and back, so timing matters. Returns the power once, at release. */
  function charge(dt) {
    const h = input.held; if (S.held) { S.held = h; return 0; } // the press that opened the game does not count
    if (h) { S.hold += dt * (S.game === 1 ? 0.62 : 0.85); const u = S.hold % 2; S.power = u < 1 ? u : 2 - u; return 0; }
    if (S.hold > 0) { const p = S.power; S.hold = 0; return Math.max(0.02, p); } S.power = 0; return 0;
  }
  const steer = (dt, k) => (input.keys.has('KeyD') || input.keys.has('ArrowRight') ? 1 : 0) - (input.keys.has('KeyA') || input.keys.has('ArrowLeft') ? 1 : 0) + input.stick.x ? ((input.keys.has('KeyD') || input.keys.has('ArrowRight')) - (input.keys.has('KeyA') || input.keys.has('ArrowLeft')) + input.stick.x) * k * dt : 0;

  /* ---------- 1. glass marbles: real rolling and real collisions ---------- */
  const all = () => [...marbles.filter(m => !m.out), taw[S.turn]];
  function aimAt(i) { const t = taw[i].p; let best = null, bd = 9; for (const m of marbles) if (!m.out) { const d = m.p.distanceTo(t); if (d < bd) { bd = d; best = m; } } if (best) S.aim = Math.atan2(best.p.x - t.x, best.p.z - t.z) + (i ? 0 : (Math.random() < 0.5 ? -1 : 1) * R(0.22, 0.45)); } // you have to line it up yourself
  function roll(list, dt) {
    const n = 6, h = dt / n; let moving = false;
    for (let s = 0; s < n; s++) {
      for (const m of list) { const v = Math.hypot(m.v.x, m.v.z); if (v < 0.02) { m.v.set(0, 0, 0); continue; } moving = true; const k = Math.max(0, v - 2.3 * h) / v; m.v.x *= k; m.v.z *= k; m.p.x += m.v.x * h; m.p.z += m.v.z * h; if (Math.hypot(m.p.x - RING.x, m.p.z - RING.z) > 2.2) m.v.multiplyScalar(0.9); m.m.rotateOnWorldAxis(a.set(m.v.z, 0, -m.v.x).normalize(), (v * h) / m.r); }
      for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
        const p = list[i], q = list[j], dx = q.p.x - p.p.x, dz = q.p.z - p.p.z, d = Math.hypot(dx, dz), r = p.r + q.r; if (d >= r || d === 0) continue;
        const nx = dx / d, nz = dz / d, mp = p.r ** 3, mq = q.r ** 3, rel = (p.v.x - q.v.x) * nx + (p.v.z - q.v.z) * nz, push = (r - d) / 2; p.p.x -= nx * push; p.p.z -= nz * push; q.p.x += nx * push; q.p.z += nz * push;
        if (rel > 0) { const J = (1.93 * rel) / (1 / mp + 1 / mq); p.v.x -= (J / mp) * nx; p.v.z -= (J / mp) * nz; q.v.x += (J / mq) * nx; q.v.z += (J / mq) * nz; if (rel > 0.12) sound.clink(rel); }
      }
    }
    return moving;
  }
  function flick(p) { const t = taw[S.turn], v = 1.1 + p * 4.6; t.v.set(Math.sin(S.aim) * v, 0, Math.cos(S.aim) * v); S.phase = 'roll'; S.wait = 0; S.got = 0; aimLine.visible = false; sound.clink(1.4); }
  function playMarbles(dt) {
    const t = taw[S.turn], me = S.turn === 0, dir = a.set(Math.sin(S.aim), 0, Math.cos(S.aim));
    if (S.phase === 'aim') {
      if (me) { S.aim -= steer(dt, 1.1); aimLine.visible = true; b.copy(t.p).addScaledVector(dir, 0.7 + S.power * 1.1); aimLine.set(tmp.copy(t.p), b, 0, 2.6); const p = charge(dt); meter(S.hold ? 'Let go to shoot' : 'Your turn. Hold to flick', S.power); if (p) flick(p); }
      else { aimLine.visible = false; meter(`${kids[0].name} is aiming`, 0); if ((S.wait += dt) > 1.5) { aimAt(1); S.aim += bell() * 0.075; flick(R(0.5, 0.95)); } }
    } else if (S.phase === 'roll') {
      const moving = roll(all(), dt); for (const m of marbles) if (!m.out && Math.hypot(m.p.x - RING.x, m.p.z - RING.z) > RING.r + m.r) { m.out = true; S.got++; me ? S.me++ : S.them++; sound.tone(me ? S.me * 2 : 0); T.burst(tmp.copy(m.p), '#ffe08a', 10, 1.4); board(); }
      for (const m of marbles) if (m.out && m.m.visible) { roll([m], dt); if (m.v.lengthSq() < 0.01) { m.m.scale.setScalar(Math.max(0.001, m.m.scale.x - dt * 0.2)); if (m.m.scale.x < 0.005) { m.m.visible = false; m.m.scale.setScalar(MR); } } }
      if (!moving && (S.wait += dt) > 0.5) {
        S.wait = 0; if (S.me >= 4 || S.them >= 4) return over(S.me >= 4);
        S.turn = 1 - S.turn; rim(S.turn); S.phase = 'aim'; S.hold = S.power = 0; aimAt(S.turn); if (me) hint(['Nothing out. Omid grins.', 'One out! It is yours.'][S.got] || `${S.got} out in one flick!`, 2.5);
      }
    }
    const d = b.set(Math.sin(S.aim), 0, Math.cos(S.aim)), w = S.turn ? 1 : 0; // the camera crouches behind whoever is shooting; she steps to one side
    if (S.phase === 'aim' && me) look(t.p.x - d.x * 1.75, Y + 1.35, t.p.z - d.z * 1.75, RING.x + d.x * 0.35, Y, RING.z + d.z * 0.35); else look(RING.x - 1.9, Y + 2.3, RING.z + 2.0, RING.x, Y, RING.z);
    P.pos.set(RING.x + 1.7, Y, RING.z + 0.95); P.yaw = Math.atan2(RING.x - P.pos.x, RING.z - P.pos.z);
  }

  /* ---------- 2. stones at a standing stone ---------- */
  const EL = 0.62, V = p => 4.8 + p * 5.6;
  function fling(i, v, yaw) { const s = stones[i], c = Math.cos(EL) * v; s.p.set(FROM.x - 0.25, Y + 1.25, FROM.z + (i ? 0.3 : 0)); s.v.set(-Math.cos(yaw) * c, Math.sin(EL) * v, -Math.sin(yaw) * c); s.rest = s.hit = false; s.n = 0; sound.whoosh(); S.phase = 'fly'; aimLine.visible = false; }
  function flyStone(s, dt) {
    for (let k = 0; k < 4 && !s.rest; k++) {
      const h = dt / 4, x = s.p.x; s.v.y -= 9.8 * h; s.p.addScaledVector(s.v, h); s.m.rotation.x += s.v.z * h * 4; s.m.rotation.z -= s.v.x * h * 4;
      if (fall.a < 0.5 && (x - SLAB.x) * (s.p.x - SLAB.x) <= 0 && Math.abs(s.p.z - SLAB.z) < 0.31 && s.p.y < Y + 0.66 && s.n < 2) { s.hit = true; fall.w = 2 + Math.hypot(s.v.x, s.v.y) * 0.45; s.v.x *= -0.25; s.v.z += R(-1, 1); sound.clack(1); T.burst(s.p, '#e6cfa8', 22, 2.6); G.slow = 0.25; G.punch = 0.6; }
      if (s.p.y < Y + 0.08) { s.p.y = Y + 0.08; if (s.v.y < -0.8) { sound.clack(Math.min(1, -s.v.y / 8)); if (!s.n++) T.burst(s.p, '#e6cfa8', 8, 1.2); s.v.y *= -0.32; } else s.v.y = 0; s.v.x *= 0.62; s.v.z *= 0.62; }
      if (s.p.x < -11.25) { s.p.x = -11.25; s.v.x *= -0.4; } if (Math.abs(s.p.z + 36.1) > 5.6) s.v.z *= -0.4;
      if (s.p.y <= Y + 0.081 && s.v.lengthSq() < 0.05) { s.rest = true; s.d = Math.hypot(s.p.x - SLAB.x, s.p.z - SLAB.z); }
    }
  }
  const reach = v => { const vy = Math.sin(EL) * v, T0 = (vy + Math.sqrt(vy * vy + 2 * 9.8 * 1.25)) / 9.8; return Math.cos(EL) * v * T0; }; // where a throw first lands
  function playStones(dt) {
    const me = S.turn === 0;
    if (S.phase === 'aim') {
      if (me) { S.aim = clamp(S.aim + steer(dt, 0.32), -0.35, 0.35); aimLine.visible = true; const yaw = -S.aim; aimLine.set(tmp.set(FROM.x - 0.5, Y + 0.03, FROM.z), b.set(FROM.x - Math.cos(yaw) * 5, Y + 0.03, FROM.z - Math.sin(yaw) * 5), 0, 2.4); const p = charge(dt); meter(S.hold ? 'Let go to throw' : 'Your throw. Hold for power', S.power); if (p) fling(0, V(p), yaw); }
      else { aimLine.visible = false; meter(`${kids[1].name} is throwing`, 0); if ((S.wait += dt) > 1.2) { let v = 5; while (reach(v) < FROM.x - 0.25 - SLAB.x) v += 0.05; fling(1, v + 0.15 + bell() * 0.42, bell() * 0.045 + 0.03); } }
    } else if (S.phase === 'fly') { const s = stones[S.turn]; flyStone(s, dt); if (s.rest) { S.wait = 0; S.phase = 'look'; } } else if (S.phase === 'look' && (S.wait += dt) > (me ? 0.7 : 1)) {
      S.wait = 0; if (me) { S.turn = 1; S.phase = 'aim'; if (stones[0].hit) { S.me += 2; board(); hint('A direct hit! Two points.', 2.5); sound.tone(8); fall.up = 1; } else hint(`${stones[0].d.toFixed(1)} metres away. Now ${kids[1].name}.`, 2.5); return; }
      const [m, t] = stones; if (t.hit) { S.them += 2; hint(`${kids[1].name} hits it! Two for her.`, 2.5); kids[1].cheer = 2; } else if (!m.hit) { if (m.d < t.d) { S.me++; hint('Yours is nearer. One point.', 2.5); sound.tone(4); } else { S.them++; hint('Hers is nearer. One for her.', 2.5); } }
      board(); if ((S.me >= 6 || S.them >= 6) && S.me !== S.them) return over(S.me > S.them); S.turn = 0; S.phase = 'aim'; S.hold = S.power = 0; S.aim = R(-0.2, 0.2); fall.up = 1; stones.forEach(s => { s.p.y = -50; s.hit = false; });
    }
    if (S.phase === 'fly' || S.phase === 'look') { const s = stones[S.turn]; look(lerp(s.p.x, SLAB.x, 0.4) + 3.6, Y + 1.7, SLAB.z - 1.9, lerp(s.p.x, SLAB.x, 0.55), Math.max(Y + 0.3, s.p.y * 0.6 + Y * 0.4), SLAB.z); } else look(2.15, Y + 2.25, FROM.z - 1.05, -6, Y + 0.35, FROM.z + 0.1);
    P.pos.set(FROM.x, Y, FROM.z); P.yaw = -Math.PI / 2;
  }

  /* ---------- 3. egg fighting ---------- */
  const words = h => HEARD[[0.2, 0.4, 0.55, 0.75, 0.95].indexOf(h)];
  function tapEgg() { const e = eggs[E.pick]; if (!E.known.has(E.pick) && E.taps > 0) { E.taps--; E.known.add(E.pick); } if (E.known.has(E.pick)) sound.tick(e.h); E.bob = 1; board(); }
  function playEggs(dt, t) {
    const e = eggs[E.pick]; E.bob = Math.max(0, (E.bob || 0) - dt * 3);
    if (S.phase === 'pick') {
      const x = (input.keys.has('KeyD') || input.keys.has('ArrowRight') ? 1 : 0) - (input.keys.has('KeyA') || input.keys.has('ArrowLeft') ? 1 : 0) + Math.round(input.stick.x); if (x && !S.moved) { E.pick = clamp(E.pick + Math.sign(x), 0, 4); tapEgg(); } S.moved = !!x;
      eggs.forEach((g, i) => { rack(g, i); if (i === E.pick) g.m.position.y += 0.07 + Math.sin(E.bob * 9) * 0.03 * E.bob; g.m.rotation.y += dt * (i === E.pick ? 1.2 : 0); });
      meter(E.known.has(E.pick) ? `You hear ${words(e.h)}` : 'No taps left. You have to guess', E.known.has(E.pick) ? e.h : 0, '#7fc4ff'); $('zone').hidden = true;
      if (input.tap && !S.held) { S.phase = 'strike'; E.t = 0; $('zone').hidden = false; next(); board(); }
    } else if (S.phase === 'strike') {
      E.t += dt; const m = 0.5 + 0.5 * Math.sin(E.t * (2.6 + E.round * 0.75) - 1.5); meter(`${kids[2].name}'s ${['first', 'second', 'last'][E.round]} egg. Press to strike`, m, Math.abs(m - 0.5) < 0.09 ? '#5fc46a' : '#f0b63a'); hands(e, 0.17 + Math.sin(t * 2) * 0.008);
      if (input.tap) { E.q = clamp(1 - Math.abs(m - 0.5) * 2.4, 0, 1); E.mine = e.h * 0.55 + E.q * 0.5 - E.wear; E.his = [0.42, 0.55, 0.68][E.round] + R(-0.08, 0.08); E.won = E.mine > E.his; E.clash = 0; S.phase = 'clash'; }
    } else if (S.phase === 'clash') {
      const was = E.clash; E.clash += dt; hands(e, E.clash < 0.16 ? lerp(0.17, 0.07, E.clash / 0.16) : 0.072 + Math.min(0.1, (E.clash - 0.16) * 0.12)); meter(E.clash < 0.2 ? 'Now!' : E.won ? 'Zarif\'s egg cracks' : 'Yours cracks', E.q, E.won ? '#5fc46a' : '#e2553f');
      if (was < 0.16 && E.clash >= 0.16) { sound.crack(); G.punch = 0.7; G.slow = 0.3; const bad = E.won ? theirs : e; bad.m.material.map = bad.cracked; T.burst(tmp.set(TABLE.x, Y + 0.62, TABLE.z), '#fff3da', 18, 1.6); }
      if (E.clash > 1.7) { if (!E.won) return over(false); S.me++; E.wear += 0.05; E.round++; board(); if (S.me >= 3) return over(true); hint(['One won. Your shell is a little weaker now.', 'Two won. One more, and this is his good egg.'][S.me - 1], 3); S.phase = 'strike'; E.t = 0; next(); }
    }
    look(TABLE.x + 0.15, Y + 1.3, TABLE.z + 1.5, TABLE.x, Y + 0.62, TABLE.z - 0.12); P.pos.set(TABLE.x, Y, TABLE.z + 1.15); P.yaw = Math.PI;
  }
  const next = () => { theirs.m.visible = true; theirs.m.material.map = theirs.whole; }, hands = (e, gap) => { eggs.forEach((g, i) => { if (g !== e) rack(g, i); }); e.m.position.set(TABLE.x, Y + 0.63 - gap * 0.55, TABLE.z + gap * 0.62 + 0.02); e.m.rotation.set(-0.75, 0, 0); theirs.m.position.set(TABLE.x, Y + 0.63 + gap * 0.55, TABLE.z - gap * 0.62); theirs.m.rotation.set(Math.PI - 0.75, 0, 0); };

  /* ---------- outside a game ---------- */
  const SPOTS = [[RING.x, RING.z, 2.1], [FROM.x, FROM.z, 1.3], [TABLE.x, TABLE.z, 2.5]], here = () => G.ch === 7 || G.final;
  function prompt() {
    if (!here() || G.state !== 'walk' && G.state !== 'home') return null; const i = SPOTS.findIndex(([x, z, r]) => Math.abs(P.pos.y - Y) < 0.6 && Math.hypot(P.pos.x - x, P.pos.z - z) < r); if (i < 0) return null;
    if (input.tap) { S.back = G.state; begin(i); return null; } return `Play ${NAMES[i][0]} with ${kids[i].name}`;
  }
  function play(dt, t) { // called once a frame while a game is on; returns the action label
    if (S.phase === 'done') { if (input.tap) begin(S.game); return 'Play again'; }
    [playMarbles, playStones, playEggs][S.game](dt, t); if (!input.held) S.held = false; return S.game === 2 ? (S.phase === 'pick' ? 'Take this egg' : 'Strike') : S.turn === 0 && S.phase === 'aim' ? ['Flick', 'Throw'][S.game] : null;
  }
  function update(dt, t) {
    const on = here(); for (const k of kids) { k.root.visible = on; k.block.off = !on; if (!on) continue; k.cheer = Math.max(0, k.cheer - dt); const near = Math.hypot(P.pos.x - k.x, P.pos.z - k.z) < 5, busy = S.game === kids.indexOf(k), to = busy ? (S.game === 1 ? -Math.PI / 2 : k.yaw) : near ? Math.atan2(P.pos.x - k.x, P.pos.z - k.z) : k.yaw, d = to - k.root.rotation.y; k.root.rotation.y += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, dt * 4); k.animate(dt, t + k.x, { wave: k.cheer > 0 || (near && G.state !== 'street' && P.speed < 0.4) ? 1 : 0, holding: busy && (S.game === 2 || S.turn === 1) && S.phase !== 'done', pull: S.phase === 'fly' ? 1 : 0 }); }
    fall.a = Math.min(1.5, fall.a + fall.w * dt); if (fall.a > 0) fall.w += Math.sin(fall.a) * 9 * dt; if (fall.a >= 1.5) fall.w = 0; if (fall.up) { fall.a = Math.max(0, fall.a - dt * 4); fall.w = 0; if (!fall.a) fall.up = 0; } slab.rotation.z = fall.a;
    for (const m of [...marbles, ...taw]) m.m.position.copy(m.p); for (const s of stones) s.m.position.copy(s.p);
  }
  tidy();
  return { prompt, play, update, leave, begin, lobby, shot, S, E, marbles, taw, eggs, stones, fall, kids, start() { P.pos.set(-1.4, Y, -31.4); P.yaw = Math.PI; lobby(); hint('A quiet afternoon on the terrace. Three games are going on. Walk up to one and join in.', 8); } };
}
