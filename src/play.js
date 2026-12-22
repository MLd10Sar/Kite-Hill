import * as THREE from 'three';
import { canStand, groundAt, canvasTex, glowTex, toon } from './world.js';
import { ink } from './people.js';

const { damp, clamp } = THREE.MathUtils, v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), R = (a, b) => a + Math.random() * (b - a);
// x, z, and 1 when you have to jump for it
export const MARBLES = [[1.5, 5.2], [-1.7, 1.6], [0, -5, 1], [-1.8, -12.6], [1.6, -10.2], [-1.8, -21.5], [1.7, -25], [0, -28, 1], [-11.1, -33.8], [-10.8, -39.4], [2.2, -36, 1], [-1, -35.5, 1], [-7.4, -30.8], [1.7, -46.5], [1.5, -51, 1], [1, -57.2], [-9.1, -61.6], [-9, -72.7], [4.3, -72.6], [4.1, -64.2, 1], [-2, -67, 1], [6.2, -61.2], [9, -53.8], [9.4, -59.6, 1]];
export const REWARDS = [[6, 'Gold paper'], [12, 'Midnight paper'], [18, 'Tulip mark'], [24, 'Sun mark']];

/** Everything on the hill that is there to be played with, plus drifting petals, smoke and sparks. */
export function makePlay({ scene, G, P, hint, once, sound, $, progress, save, moving }) {
  const shape = (geo, color, parent, x, y, z, sx = 1, sy = 1, sz = 1, outline = true) => {
    const m = new THREE.Mesh(geo, toon({ color }, { paint: 0.05 })); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; if (outline) m.add(new THREE.Mesh(geo, ink)); parent.add(m); return m;
  };
  const BALL = new THREE.SphereGeometry(1, 14, 10);

  /* ---------- sparks: one shared pool ---------- */
  const N = 160, sp = { p: new Float32Array(N * 3).fill(-999), c: new Float32Array(N * 3), v: Array.from({ length: N }, () => v3()), life: new Float32Array(N), at: 0 };
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp.p, 3)); sg.setAttribute('color', new THREE.BufferAttribute(sp.c, 3));
  const star = canvasTex(64, 64, g => { g.fillStyle = '#fff'; g.translate(32, 32); g.beginPath(); for (let k = 0; k < 8; k++) { const r = k % 2 ? 9 : 28; g.lineTo(Math.cos(k * Math.PI / 4) * r, Math.sin(k * Math.PI / 4) * r); } g.fill(); });
  const sparks = new THREE.Points(sg, new THREE.PointsMaterial({ map: star, size: 0.3, vertexColors: true, transparent: true, alphaTest: 0.3, depthWrite: false, fog: false })); sparks.frustumCulled = false; scene.add(sparks);
  const col = new THREE.Color();
  function burst(pos, color, n = 14, speed = 2.5) {
    col.set(color);
    for (let k = 0; k < n; k++) { const i = sp.at = (sp.at + 1) % N; sp.p.set([pos.x, pos.y, pos.z], i * 3); const b = R(0.8, 1.25); sp.c.set([col.r * b, col.g * b, col.b * b], i * 3); sp.v[i].set(R(-1, 1), R(-0.3, 1.3), R(-1, 1)).multiplyScalar(speed); sp.life[i] = R(0.45, 0.9); }
    sg.attributes.color.needsUpdate = true;
  }

  /* ---------- drifting petals by day, fireflies by night ---------- */
  const M = 130, BOX = 22, air = new Float32Array(M * 3), ag = new THREE.BufferGeometry(); ag.setAttribute('position', new THREE.BufferAttribute(air, 3));
  const petal = canvasTex(64, 64, g => { g.fillStyle = '#fff'; g.translate(32, 32); g.rotate(0.6); g.beginPath(); g.ellipse(0, 0, 25, 12, 0, 0, 7); g.fill(); });
  const airMat = new THREE.PointsMaterial({ map: petal, size: 0.13, transparent: true, depthWrite: false, fog: false, opacity: 0.85 }), drift = new THREE.Points(ag, airMat); drift.frustumCulled = false; scene.add(drift);
  const AIR = { 1: ['#fff3cf', 0.11], 2: ['#f3a3cf', 0.14], 3: ['#ffd56a', 0.34], 4: ['#f3a3cf', 0.14], 5: ['#fff3cf', 0.11], 6: ['#f3a3cf', 0.14] }; // colour and size by chapter

  /* ---------- smoke from the bakery and two chimneys ---------- */
  const smokeTex = canvasTex(128, 128, g => { g.fillStyle = 'rgba(255,255,255,.9)'; for (const [x, y, r] of [[64, 70, 38], [42, 62, 26], [86, 58, 28], [62, 44, 27]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } });
  const smokes = [[4.4, 4.6, 1.5], [6, 7, -13], [-5, 8.4, -48]].flatMap(([x, y, z]) => Array.from({ length: 5 }, (_, k) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, transparent: true, depthWrite: false, color: 0xfff1de })); scene.add(s); return { s, x, y, z, k: k / 5 }; }));

  /* ---------- marbles ---------- */
  const MC = ['#ff6a4d', '#4ac4ff', '#ffd23f', '#7be06a', '#d98cff', '#ff8cc0'];
  const swirls = {}, glass = c => swirls[c] ||= canvasTex(64, 32, g => { g.fillStyle = c; g.fillRect(0, 0, 64, 32); g.lineWidth = 5; g.strokeStyle = 'rgba(255,255,255,.85)'; for (const x of [6, 38]) { g.beginPath(); g.moveTo(x, 32); g.bezierCurveTo(x + 22, 22, x - 10, 10, x + 14, 0); g.stroke(); } g.fillStyle = 'rgba(40,16,50,.28)'; g.fillRect(0, 0, 64, 9); });
  const marbles = MARBLES.map(([x, z, high], i) => {
    const g = new THREE.Group(), m = new THREE.Mesh(BALL, new THREE.MeshBasicMaterial({ map: glass(MC[i % 6]) })), dot = new THREE.Mesh(BALL, new THREE.MeshBasicMaterial({ color: 0xffffff }));
    const shine = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: MC[i % 6], transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    m.scale.setScalar(0.12); dot.scale.setScalar(0.035); dot.position.set(0.05, 0.07, 0.07); shine.scale.setScalar(0.42); shine.material.opacity = 0.6; g.add(m, dot, shine);
    g.position.set(x, groundAt(x, z) + (high ? 2.35 : 0.4), z); scene.add(g); return { g, i, y: g.position.y };
  });
  const got = new Set(progress.marbles), counter = () => { $('bag').innerHTML = '<i></i>'; $('bag').append(`${got.size} of ${MARBLES.length}`); $('bag').setAttribute('aria-label', `Marbles ${got.size} of ${MARBLES.length}`); };
  marbles.forEach(m => { m.g.visible = !got.has(m.i); }); counter();
  function collect(m) {
    got.add(m.i); m.g.visible = false; progress.marbles = [...got]; save(); counter(); burst(m.g.position, MC[m.i % 6], 18); sound.tone(got.size % 8 + 2);
    $('bag').classList.remove('pop'); void $('bag').offsetWidth; $('bag').classList.add('pop'); // restart the animation
    const r = REWARDS.find(r => r[0] === got.size); if (r) { sound.chime(); hint(`${r[0]} marbles! You unlocked the ${r[1].toLowerCase()} for your kite.`, 6); }
    else if (got.size === 1) hint('A glass marble. There are 24 on the hill, and some need a jump.', 5);
  }

  /* ---------- the cat ---------- */
  const cat = new THREE.Group(), body = new THREE.Group(), head = new THREE.Group(), FUR = '#e9954a', CREAM = '#fff0da'; scene.add(cat); cat.add(body); body.add(head); head.position.set(0, 0.36, 0.19);
  shape(BALL, FUR, body, 0, 0.24, -0.02, 0.1, 0.105, 0.2); shape(BALL, CREAM, body, 0, 0.22, 0.12, 0.075, 0.085, 0.075, false);
  shape(BALL, FUR, head, 0, 0, 0, 0.105, 0.09, 0.09); shape(BALL, CREAM, head, 0, -0.03, 0.06, 0.05, 0.036, 0.042, false);
  for (const s of [-1, 1]) { shape(new THREE.ConeGeometry(0.042, 0.09, 4), FUR, head, s * 0.062, 0.095, 0); const e = new THREE.Mesh(BALL, new THREE.MeshBasicMaterial({ color: 0x2a1a20 })); e.position.set(s * 0.042, 0.015, 0.078); e.scale.set(0.014, 0.022, 0.012); head.add(e); }
  const paws = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([x, z]) => { const g = new THREE.Group(); g.position.set(x * 0.055, 0.2, z * 0.12); shape(new THREE.CylinderGeometry(0.026, 0.028, 0.2, 7), z > 0 ? CREAM : FUR, g, 0, -0.1, 0); body.add(g); return g; });
  const tail = []; for (let k = 0, on = body; k < 5; k++) { const g = new THREE.Group(); g.position.set(0, k ? 0.085 : 0.28, k ? 0 : -0.19); shape(new THREE.CylinderGeometry(0.021, 0.025, 0.1, 7), k > 3 ? CREAM : FUR, g, 0, 0.045, 0, 1, 1, 1, false); on.add(g); on = g; tail.push(g); }
  const C = { pos: v3(-1.3, 0, -10.6), yaw: 0, speed: 0, friend: !!progress.cat, sit: 1, ph: 0, next: 9, rest: 0 }, trail = [];
  const turn = (to, k) => { const a = to - C.yaw; C.yaw += Math.atan2(Math.sin(a), Math.cos(a)) * Math.min(1, k); };
  function moveCat(dt, t) {
    cat.visible = G.ch !== 4; if (!cat.visible) return; let go = 0;
    if (C.friend) { // walks in the player's own footsteps, so it can never leave the path
      const last = trail[trail.length - 1]; if (!last || last.distanceTo(P.pos) > 0.22) trail.push(P.pos.clone());
      if (trail.length > 400 || C.pos.distanceTo(P.pos) > 24) { trail.splice(0, Math.max(0, trail.length - 8)); C.pos.copy(trail[0]); }
      const gap = C.pos.distanceTo(P.pos); go = trail.length > 6 && gap > 1.25 ? clamp(gap * 1.7, 2, 6.5) : 0; let left = go * dt;
      while (left > 0 && trail.length > 5) {
        const d = C.pos.distanceTo(trail[0]), dx = trail[0].x - C.pos.x, dz = trail[0].z - C.pos.z; if (Math.hypot(dx, dz) > 0.01) turn(Math.atan2(dx, dz), dt * 9);
        if (d < left) { C.pos.copy(trail.shift()); left -= d; } else { C.pos.lerp(trail[0], left / d); left = 0; }
      }
    }
    C.speed = damp(C.speed, go, 8, dt); if (C.speed < 0.2) turn(Math.atan2(P.pos.x - C.pos.x, P.pos.z - C.pos.z), dt * 2.5);
    C.sit = damp(C.sit, C.speed < 0.2 ? 1 : 0, 5, dt); C.ph += dt * C.speed * 5.2; cat.position.copy(C.pos); cat.position.y += 0.02; cat.rotation.y = C.yaw; cat.scale.setScalar(1.25);
    body.rotation.x = -0.5 * C.sit; body.position.y = -0.05 * C.sit + Math.abs(Math.sin(C.ph)) * 0.03 * (1 - C.sit); head.rotation.x = 0.5 * C.sit; head.rotation.z = Math.sin(t * 0.9) * 0.12;
    paws.forEach((p, i) => { p.rotation.x = Math.sin(C.ph + (i % 3 ? Math.PI : 0)) * 0.7 * (1 - C.sit) + (i > 1 ? -0.9 : 0.5) * C.sit; });
    tail.forEach((s, i) => { s.rotation.z = Math.sin(t * 2.2 - i * 0.7) * 0.22; s.rotation.x = i ? 0.12 : -0.9 + C.sit * 0.3; });
    C.rest += dt; if ((C.next -= dt) < 0) { C.next = R(12, 30); if (C.pos.distanceTo(P.pos) < 6) sound.meow(); }
  }

  /* ---------- football and a chalk goal on the terrace wall ---------- */
  const GOALX = -4.2, chalk = new THREE.Mesh(new THREE.PlaneGeometry(3, 0.84), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: canvasTex(512, 144, (g, w, h) => {
    const line = (a, b, c, d) => { g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke(); }; g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 9; g.strokeRect(14, 12, w - 28, h + 20); g.lineWidth = 2.5;
    for (let x = 40; x < w - 20; x += 32) line(x, 14, x + 4, h); for (let y = 40; y < h; y += 28) line(16, y, w - 16, y + 3);
  }) })); chalk.position.set(GOALX, 5.44, -41.975); scene.add(chalk);
  const ball = new THREE.Group(); scene.add(ball); shape(BALL, '#fbf6ea', ball, 0, 0, 0, 0.17, 0.17, 0.17);
  for (const d of [[0, 1, 0], [0, -1, 0], [1, 0.3, 0.4], [-1, 0.3, 0.4], [0.2, 0.3, -1], [0.5, -0.4, 0.9], [-0.6, -0.5, -0.7]]) { const n = v3(...d).normalize().multiplyScalar(0.125); shape(BALL, '#3b2230', ball, n.x, n.y, n.z, 0.06, 0.06, 0.06, false); }
  const B = { p: v3(-4.2, 5, -36.5), v: v3(), goals: 0, wait: 0 };
  const inYard = (x, z) => x > -11.4 && x < 2.5 && z > -41.8 && z < -30.4 && canStand(x, z, 5);
  function moveBall(dt) {
    if (B.wait > 0 && (B.wait -= dt) <= 0) { B.wait = 0; B.p.set(-4.2, 5, -36.5); B.v.set(0, 0, 0); }
    const dx = B.p.x - P.pos.x, dz = B.p.z - P.pos.z, d = Math.hypot(dx, dz) || 1;
    if (!B.wait && d < 0.5 && Math.abs(P.pos.y - 5) < 0.6 && P.speed > 0.4 && B.p.y < 5.9) {
      const s = 1.6 + P.speed * 1.75; B.v.set((dx / d) * s * 0.5 + (P.vx / P.speed) * s * 0.6, P.speed * 0.62, (dz / d) * s * 0.5 + (P.vz / P.speed) * s * 0.6); sound.kick(); once('ball', 'Somebody chalked a goal on the far wall.', 4);
    }
    const nx = B.p.x + B.v.x * dt, nz = B.p.z + B.v.z * dt;
    if (!B.wait && nz <= -41.8 && Math.abs(nx - GOALX) < 1.45 && B.p.y < 5.9) { B.goals++; B.wait = 2.2; B.v.set(0, 0, 0); sound.chime(); burst(v3(nx, 5.6, -41.6), '#ffd23f', 30, 4); hint(['Goal!', 'Goal! Two of them.', 'Goal! A hat-trick.'][B.goals - 1] || `Goal! That makes ${B.goals}.`, 3); }
    if (inYard(nx, B.p.z)) B.p.x = nx; else B.v.x *= -0.65; if (inYard(B.p.x, nz)) B.p.z = nz; else B.v.z *= -0.65;
    B.v.y -= 13 * dt; B.p.y += B.v.y * dt; if (B.p.y < 5) { B.p.y = 5; B.v.y = B.v.y < -1 ? B.v.y * -0.55 : 0; }
    const k = Math.exp(-(B.p.y > 5.02 ? 0.2 : 1.1) * dt); B.v.x *= k; B.v.z *= k; ball.position.set(B.p.x, B.p.y + 0.18, B.p.z); ball.rotation.x += B.v.z * dt * 5; ball.rotation.z -= B.v.x * dt * 5;
  }

  /* ---------- pigeons ---------- */
  const pigeons = Array.from({ length: 10 }, (_, i) => {
    const g = new THREE.Group(), c = ['#8d93ad', '#f4efe6', '#6e7490', '#b98f7c'][i % 4]; shape(BALL, c, g, 0, 0.12, 0, 0.065, 0.065, 0.11); shape(BALL, i % 4 === 1 ? c : '#5a8f8a', g, 0, 0.2, 0.09, 0.04, 0.045, 0.045);
    const wings = [-1, 1].map(s => { const w = new THREE.Group(); w.position.set(s * 0.05, 0.14, 0); const m = shape(new THREE.PlaneGeometry(0.2, 0.13), c, w, s * 0.1, 0, 0, 1, 1, 1, false); m.rotation.x = -Math.PI / 2; m.material.side = THREE.DoubleSide; g.add(w); return w; });
    g.scale.setScalar(1.12); scene.add(g); return { g, wings, i, home: v3(-7.5 + Math.cos(i * 2.4) * (0.5 + i * 0.14), 5, -34.6 + Math.sin(i * 2.4) * (0.4 + i * 0.11)) };
  });
  let flown = 0;
  function movePigeons(dt, t) {
    const d = Math.hypot(P.pos.x + 7.5, P.pos.z + 34.6), show = G.ch !== 3 || G.final; // asleep at night
    if (show && !flown && d < 3 && Math.abs(P.pos.y - 5) < 1) { flown = 0.01; stats.pigeons = 1; sound.flutter(); } if (flown) { flown += dt; if (flown > 24 && d > 5) flown = 0; }
    for (const p of pigeons) {
      p.g.visible = show; if (!show) continue; const f = Math.max(0, flown - p.i * 0.05);
      if (f) {
        const q = Math.min(f, 24), back = clamp((flown - 20) / 4, 0, 1), a = p.i * 0.6 + q * 0.9, r = Math.min(q * 2.2, 9) * (1 - back);
        p.g.position.set(p.home.x - r * 0.4 + Math.cos(a) * r, 5 + Math.min(q * 2.6, 7) * (1 - back), p.home.z + Math.sin(a) * r); p.g.rotation.set(0, -a, 0); p.wings.forEach((w, s) => { w.rotation.z = Math.sin(t * 24 + p.i) * 0.9 * (s ? 1 : -1); });
      } else { p.g.position.copy(p.home); p.g.position.x += Math.sin(t * 0.3 + p.i * 2) * 0.25; p.g.rotation.set(Math.max(0, Math.sin(t * 3 + p.i * 1.7)) ** 6 * 0.6, p.i * 1.3 + Math.sin(t * 0.4 + p.i) * 0.8, 0); p.wings.forEach((w, s) => { w.rotation.z = (s ? -1 : 1) * 1.1; }); }
    }
  }

  /* ---------- small things to touch ---------- */
  const pom = shape(BALL, '#c93a35', scene, 0, -50, 0, 0.1, 0.1, 0.1), Q = { v: v3(), on: 0 }; let knocks = 0; const stats = { knocks: 0, pigeons: 0 };
  const at = (x, y, z, r) => Math.hypot(P.pos.x - x, P.pos.z - z) < r && Math.abs(P.pos.y - y) < 1.2, up = (h, p = P.pos) => v3(p.x, p.y + h, p.z);
  const TOYS = [
    { at: () => cat.visible && !C.friend && C.pos.distanceTo(P.pos) < 1.7, label: 'Pet the cat', go() { C.friend = progress.cat = true; C.rest = 0; save(); sound.purr(); trail.length = 0; burst(up(0.7, C.pos), '#ff8cc0', 14, 1.3); hint('She has decided you are hers. She will come along.', 5); } },
    { at: () => at(1.7, 0, 0.4, 1.5) && !P.boost, label: 'Take a warm naan', go() { P.boost = 20; sound.tone(6); burst(up(1.2), '#e7b262', 14, 1.6); hint('Still hot from the tandoor. You feel quicker.', 4); } },
    { at: () => at(-1.5, 0, -8.2, 1.7) && Q.on <= 0, label: 'Roll a pomegranate', go() { Q.on = 7; pom.position.set(-0.9, 0.95, -7.2); Q.v.set(R(0.4, 0.9), 1.2, 3.2); sound.kick(); } },
    { at: () => at(1.2, 0, 6.2, 1.5) || at(1.4, 0, -16.6, 1.2), label: 'Knock on the door', go() { sound.knock(); knocks++; stats.knocks++; hint(G.final ? '“Coming, coming! Oh, it is you. Salaam!”' : ['Nobody answers. But somebody giggled.', 'Small footsteps, running away.', 'You hear a kettle. Then nothing.'][knocks % 3], 4); } },
    { at: () => G.ch !== 2 && at(-3.4, 5, -32.1, 1.4), label: 'Splash some water', go() { sound.splash(); burst(v3(-3.4, 5.7, -31.5), '#9fe6f5', 22, 2.2); } },
    { at: () => at(-5.2, 9.5, -68.6, 3), label: 'Splash the pool', go() { sound.splash(); burst(v3(-5.2 + R(-0.6, 0.6), 9.9, -68.6 + R(-0.6, 0.6)), '#9fe6f5', 26, 2.8); } },
    { at: () => cat.visible && C.friend && C.speed < 0.3 && P.speed < 0.3 && C.pos.distanceTo(P.pos) < 1.6 && C.rest > 8, label: 'Pet the cat', go() { C.rest = 0; sound.purr(); burst(up(0.7, C.pos), '#ff8cc0', 10, 1.2); } },
  ];
  const prompt = input => { const k = moving() && TOYS.find(k => k.at()); if (!k) return null; if (input.tap) { input.clear(); k.go(); } return k.label; };
  const jump = () => { if (moving() && !P.hop) { P.vh = 4.75; P.hop = 0.001; sound.jump(); } };

  const mod = (a, n) => ((a % n) + n) % n;
  function update(dt, t) {
    if (P.hop > 0) { P.vh -= 12.5 * dt; P.hop += P.vh * dt; if (P.hop <= 0) { P.hop = P.vh = 0; sound.step(); burst(up(0.06), '#e6cfa8', 8, 1.1); } }
    P.boost = Math.max(0, P.boost - dt); if (P.boost && P.speed > 4 && Math.random() < dt * 12) burst(up(0.3), '#ffd98a', 1, 0.7);
    $('bag').hidden = G.ch === 4 || G.ch === 6; for (const m of marbles) { m.g.visible = G.ch !== 4 && !got.has(m.i); if (!m.g.visible) continue;
      m.g.position.y = m.y + Math.sin(t * 2.2 + m.i) * 0.06; m.g.rotation.y = t * 1.5 + m.i;
      if (moving() && Math.hypot(m.g.position.x - P.pos.x, m.g.position.z - P.pos.z) < 0.85 && Math.abs(m.g.position.y - (P.pos.y + P.hop + 0.9)) < 0.9) collect(m);
    }
    moveCat(dt, t); moveBall(dt); movePigeons(dt, t);
    if (Q.on > 0) { Q.on -= dt; Q.v.y -= 10 * dt; pom.position.addScaledVector(Q.v, dt); if (pom.position.y < 0.1) { pom.position.y = 0.1; Q.v.y *= -0.5; } if (Math.abs(pom.position.x) > 1.9) { Q.v.x *= -0.8; pom.position.x = clamp(pom.position.x, -1.9, 1.9); } pom.rotation.x += dt * 12; if (Q.on <= 0) pom.position.y = -50; }
    for (let i = 0; i < N; i++) if (sp.life[i] > 0) { const k = i * 3; sp.life[i] -= dt; sp.v[i].y -= 4 * dt; if (sp.life[i] <= 0) sp.p[k + 1] = -999; else { sp.p[k] += sp.v[i].x * dt; sp.p[k + 1] += sp.v[i].y * dt; sp.p[k + 2] += sp.v[i].z * dt; } }
    sg.attributes.position.needsUpdate = true;
    const flies = G.ch === 3 && !G.final, [c, size] = AIR[G.final ? 1 : G.ch], h = flies ? 3.4 : 9; airMat.color.set(c); airMat.size = size; airMat.map = flies ? glowTex() : petal; airMat.blending = flies ? THREE.AdditiveBlending : THREE.NormalBlending;
    drift.position.set(P.pos.x - BOX / 2, P.pos.y - (flies ? 0 : 1.5), P.pos.z - BOX / 2);
    for (let i = 0; i < M; i++) air.set([ // fixed in the world, wrapped around the player
      mod(i * 7.31 + t * (0.5 + (i % 5) * 0.09) * (flies ? 0.4 : 1) - P.pos.x, BOX), mod(i * 3.17 - (flies ? -Math.sin(t * 0.8 + i) * 0.4 : t * (0.32 + (i % 4) * 0.07)) - P.pos.y, h), mod(i * 5.77 + t * (flies ? 0.1 : 0.35) + Math.sin(t * 0.9 + i) * 0.4 - P.pos.z, BOX)], i * 3);
    ag.attributes.position.needsUpdate = true;
    for (const s of smokes) { const a = (s.k + t * 0.09) % 1; s.s.position.set(s.x + a * 1.5 + Math.sin(t * 0.7 + s.k * 9) * 0.2, s.y + a * 4.2, s.z + a * 0.9); s.s.scale.setScalar(0.5 + a * 2); s.s.material.opacity = Math.sin(a * Math.PI) * (flies ? 0.12 : 0.38); }
  }
  return { update, prompt, jump, burst, marbles, got, stats, cat: C, ball: B };
}
