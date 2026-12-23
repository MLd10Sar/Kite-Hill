import * as THREE from 'three';
import { groundAt, canStand, kiteTex } from './world.js';
import { makePerson } from './people.js';

const { clamp, lerp, damp } = THREE.MathUtils, v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), R = (a, b) => a + rng() * (b - a);
let rng = Math.random; // the daily challenge swaps in a seeded one so everybody gets the same kites
// The one route up the hill, from the bottom of the lane to the roof. Rival kids run along it, so they never get stuck.
const PATH = [[0.3, 7], [0.3, -10], [0, -18], [0.2, -30.5], [0.6, -40], [1.6, -42.5], [1.6, -55.2], [2.6, -56.7], [6, -56.7], [7.9, -57.4]].map(([x, z]) => v3(x, 0, z));
const LEN = PATH.slice(1).map((p, i) => Math.hypot(p.x - PATH[i].x, p.z - PATH[i].z)), TOTAL = LEN.reduce((a, b) => a + b);
function along(s, out) { s = clamp(s, 0, TOTAL); let i = 0; while (i < LEN.length - 1 && s > LEN[i]) s -= LEN[i++]; return out.lerpVectors(PATH[i], PATH[i + 1], clamp(s / LEN[i], 0, 1)); }
function project(p) { // how far along the route the nearest point is
  let best = 0, bd = Infinity, acc = 0;
  LEN.forEach((l, i) => { const a = PATH[i], b = PATH[i + 1], t = clamp(((p.x - a.x) * (b.x - a.x) + (p.z - a.z) * (b.z - a.z)) / (l * l), 0, 1), d = Math.hypot(a.x + (b.x - a.x) * t - p.x, a.z + (b.z - a.z) * t - p.z); if (d < bd) { bd = d; best = acc + t * l; } acc += l; });
  return best;
}
export const KIDS = [['Omid', { tunic: '#5fb0c9', trim: '#2b5c86', cap: '#d9c7a0' }], ['Nilab', { tunic: '#d9648c', trim: '#7b3a78', scarf: '#f3c84c' }], ['Zarif', { tunic: '#7fae4a', trim: '#3d6b2a', cap: '#5a4438' }], ['Pari', { tunic: '#f2a93b', trim: '#a0522d', scarf: '#2f86d6' }]];
const PAPER = ['#e2463a', '#2f86d6', '#3fa65f', '#8a5bd0', '#ee6f9b', '#f07a2b'], ROUND = 8;

/** Kite running: kites are cut in the sky, and you race the neighbourhood kids to catch them. */
export function makeRunning({ scene, camera, G, P, hint, sound, $, T, progress, save, finish, FEST, seeded }) {
  const kids = KIDS.map(([name, look]) => { const p = makePerson({ ...look, scale: 0.78 }); p.name = name; p.root.visible = false; scene.add(p.root); return p; });
  const kite = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.3), new THREE.MeshBasicMaterial({ alphaTest: 0.5, side: THREE.DoubleSide })); kite.visible = false; scene.add(kite);
  const tailPts = Array.from({ length: 12 }, () => v3()), tail = new THREE.Line(new THREE.BufferGeometry().setFromPoints(tailPts), new THREE.LineBasicMaterial({ color: 0xfff3da })); tail.frustumCulled = false; tail.visible = false; scene.add(tail);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.78, 32), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.visible = false; scene.add(ring);
  const S = { n: 0, caught: 0, lost: 0, score: 0, streak: 0, wait: 0, cur: null, perfect: false, round: ROUND, mode: {} };
  const tmp = v3(), hands = v3();

  function show() {
    $('goal').hidden = false;
    const m = S.mode; $('goal').replaceChildren(...(m.chase != null ? [`${FEST[m.chase].name}'s kite`, 'Catch it first'] : [`Kite ${Math.min(S.n + 1, S.round)} of ${S.round}`, `Caught ${S.caught} · Lost ${S.lost}`, `Score ${S.score}`, m.daily ? `Today: catch ${m.target}` : S.streak > 1 ? `Streak ×${S.streak}` : `Best ${progress.runBest}`]).map((t, i) => { const s = document.createElement('span'); s.textContent = t; if (i === 3 && S.streak > 1) s.className = 'done'; return s; }));
  }
  function spawn() {
    const chase = FEST[S.mode.chase], level = chase ? 0.55 : S.n / (ROUND - 1), gold = !chase && S.n >= 2 && rng() < (S.mode.gold ?? 0.25), land = v3();
    let s = 0, ground = null;
    for (let k = 0; k < 60 && ground === null; k++) { // a spot on the route, nudged sideways where the ground is wide (the terrace), away from the player
      s = R(4, TOTAL - 1); along(s, land); const x = land.x + (land.z < -30.5 && land.z > -40 ? R(-7, 0.5) : R(-1.4, 1.4)), y = groundAt(x, land.z);
      if (y !== null && canStand(x, land.z, y) && Math.hypot(x - P.pos.x, land.z - P.pos.z) > 9) { land.x = x; ground = y; }
    }
    if (ground === null) { along(s, land); ground = groundAt(land.x, land.z) ?? 0; } // shortcut: route points are always walkable, so this fallback is safe
    const color = gold ? '#f2c12e' : PAPER[S.n % PAPER.length]; if (kite.material.map) kite.material.map.dispose(); kite.material.map = chase ? kiteTex(chase.m, false, { color: chase.color, mark: chase.mark }) : kiteTex(Math.floor(R(0, 5)), false, { color, mark: gold ? '#fff4c0' : '#fff1dc' }); kite.material.needsUpdate = true;
    const kid = chase ? kids[Math.min(S.mode.chase, 3)] : kids[S.n % kids.length], ps = project(P.pos), gap = chase ? 18 : lerp(24, 13, level);
    let ks = ps < s ? s + gap : s - gap; if (ks > TOTAL || ks < 0) ks = ps < s ? s - gap : s + gap; ks = clamp(ks, 0, TOTAL); // the kid comes from the far side when there is room
    along(ks, kid.root.position); kid.root.position.y = groundAt(kid.root.position.x, kid.root.position.z) ?? ground; kid.root.visible = true;
    S.cur = { land, ground, s, gold, kid, ks, speed: lerp(3.3, 4.6, level), y: ground + 15, phase: 'fall', t: 0 };
    sound.cut(); hint(chase ? `There it goes! ${kid.name} is running for it.` : `${gold ? 'A golden kite' : 'A kite'} is cut! ${kid.name} is running for it.`, 4);
  }
  function resolve(won) {
    const c = S.cur; c.phase = won ? 'won' : 'lost'; c.t = 0; ring.visible = false;
    if (won) { const pts = (c.gold ? 300 : 100) + S.streak * 50; S.caught++; S.streak++; S.score += pts; if (S.mode.chase == null) progress.runCaught++; save(); sound.chime(); sound.tone(Math.min(S.streak * 2, 12)); T.burst(kite.position, c.gold ? '#ffd23f' : '#ffffff', 30, 3); hint(`Caught! +${pts}`, 2); }
    else { S.lost++; S.streak = 0; sound.chime(false); hint(`${c.kid.name} got it first.`, 2.5); }
    show();
  }
  function end() {
    const m = S.mode; $('goal').hidden = true;
    if (m.chase != null) { // the festival kite: yours to keep, or back to its owner
      const F = FEST[m.chase], next = FEST[m.chase + 1]; if (S.caught && !progress.trophies.includes(m.chase)) { progress.trophies.push(m.chase); progress.trophies.sort(); } save();
      return finish(5, S.caught ? [`${F.name}'s kite`, 'is yours.', 'It will hang on your roof with the others.', next ? `Next: ${next.name}` : 'Fly the final again'] : [`${F.name}`, 'got there first.', 'The win still counts. Beat them again for another chance at the kite.', next ? `Next: ${next.name}` : 'Fly the final again']);
    }
    if (m.daily) { const done = S.caught >= m.target; if (done) progress.daily = m.day; save(); return finish(5, [`${S.caught} of ${S.round} kites.`, done ? "Today's challenge done." : `Today needed ${m.target}.`, done ? 'A new challenge comes with tomorrow.' : 'Same kites, same wind. Try again.', 'Try again']); }
    S.perfect = S.caught === ROUND; const best = S.score > progress.runBest; progress.runBest = Math.max(progress.runBest, S.score); save(); $('goal').hidden = true;
    finish(5, [S.perfect ? 'Every kite.' : `${S.caught} of ${ROUND} kites.`, `${S.score} points.`, S.perfect ? 'The kids are calling you the fastest on the hill.' : best ? 'A new best. Tomorrow the kids will run faster.' : `Your best is ${progress.runBest}. There is always another kite.`, 'Run again']);
  }

  function update(dt, t) {
    if (G.state !== 'run') { if (S.cur || kite.visible) stop(); return; }
    if (!S.cur) { if ((S.wait -= dt) < 0) { if (S.n >= S.round) { end(); return; } spawn(); show(); } return arrow(null); }
    const c = S.cur, k = c.kid, kp = k.root.position; c.t += dt;
    if (c.phase === 'fall' || c.phase === 'landed') {
      if (c.phase === 'fall') { c.y -= (c.gold ? 2.6 : 2) * dt; if (c.y <= c.ground + 0.12) { c.y = c.ground + 0.12; c.phase = 'landed'; } }
      const sway = Math.min(3, (c.y - c.ground) * 0.25); kite.position.set(c.land.x + Math.sin(t * 1.3) * sway, c.y, c.land.z + Math.cos(t * 0.9) * sway * 0.6);
      if (c.phase === 'landed') kite.rotation.set(-Math.PI / 2, 0, 0.4); else { kite.lookAt(camera.position); kite.rotateZ(Math.sin(t * 3) * 0.6); }
      // the kid runs the route to the landing spot, then the last few steps straight
      const bx = kp.x, bz = kp.z; let speed = 0;
      if (Math.abs(c.ks - c.s) > 0.05) { c.ks += Math.sign(c.s - c.ks) * Math.min(Math.abs(c.s - c.ks), c.speed * dt); along(c.ks, tmp); kp.x = tmp.x; kp.z = tmp.z; speed = c.speed; }
      else { const dx = c.land.x - kp.x, dz = c.land.z - kp.z, d = Math.hypot(dx, dz); if (d > 0.3) { const m = Math.min(d, c.speed * dt) / d; kp.x += dx * m; kp.z += dz * m; speed = c.speed; } }
      const gy = groundAt(kp.x, kp.z, kp.y); if (gy !== null) kp.y = damp(kp.y, gy, 14, dt);
      k.root.rotation.y = speed && Math.hypot(kp.x - bx, kp.z - bz) > 1e-4 ? Math.atan2(kp.x - bx, kp.z - bz) : Math.atan2(kite.position.x - kp.x, kite.position.z - kp.z);
      k.animate(dt, t, { speed, wave: speed ? 0 : 1 });
      // whoever can reach it first takes it: you reach higher than the kids, and a jump higher still
      const mine = Math.hypot(kite.position.x - P.pos.x, kite.position.z - P.pos.z) < 1.4 && kite.position.y <= P.pos.y + P.hop + 2.3 && kite.position.y > P.pos.y - 0.6;
      const theirs = Math.hypot(kite.position.x - kp.x, kite.position.z - kp.z) < 0.8 && kite.position.y - c.ground < 1.9;
      if (mine) resolve(true); else if (theirs) resolve(false);
      ring.visible = c.phase === 'fall' || c.phase === 'landed'; ring.position.set(c.land.x, c.ground + 0.04, c.land.z); ring.scale.setScalar(1 + Math.sin(t * 6) * 0.12); ring.material.opacity = 0.55 + Math.sin(t * 6) * 0.25;
    } else { // carried off, by you or by the kid
      if (c.phase === 'lost') {
        k.root.updateWorldMatrix(true, true); k.arms[1].el.localToWorld(hands.set(0, -0.3, 0)); kite.position.copy(hands).setY(hands.y + 0.55);
        c.ks = clamp(c.ks + (c.ks >= c.s ? 1 : -1) * 3.6 * dt, 0, TOTAL); along(c.ks, tmp); kp.x = tmp.x; kp.z = tmp.z; kp.y = groundAt(kp.x, kp.z, kp.y) ?? kp.y; k.animate(dt, t, { speed: 3.6, wave: 1 });
      } else kite.position.set(P.pos.x, P.pos.y + P.hop + 2.4 + c.t * 0.3, P.pos.z);
      kite.lookAt(camera.position); kite.rotateZ(Math.sin(t * 5) * 0.3); if (c.phase === 'won') k.animate(dt, t, {});
      if (c.t > 2.4) { k.root.visible = false; S.cur = null; S.n++; S.wait = 1.8; kite.visible = tail.visible = false; show(); return arrow(null); }
    }
    kite.visible = tail.visible = true;
    tailPts.forEach((p, i) => p.set(kite.position.x + i * 0.35 + Math.sin(t * 2 + i * 0.6) * 0.15 * i, kite.position.y + i * 0.55, kite.position.z - i * 0.2)); // the cut string trails up into the sky
    tail.geometry.setFromPoints(tailPts);
    arrow(c.phase === 'fall' || c.phase === 'landed' ? kite.position : null);
  }
  function arrow(target) { // points at the falling kite from the screen edge, or sits above it when it is in view
    const el = $('arrow'); el.hidden = !target; if (!target) return;
    const q = tmp.copy(target).project(camera), behind = q.z > 1; let x = behind ? -q.x : q.x, y = behind ? -q.y : q.y, ang = 90;
    if (!behind && Math.abs(x) < 0.9 && Math.abs(y) < 0.8) y += 0.24; else { const m = Math.max(Math.abs(x) / 0.86, Math.abs(y) / 0.72); x /= m; y /= m; ang = (Math.atan2(-y, x) * 180) / Math.PI; }
    el.style.transform = `translate(${(x * 0.5 + 0.5) * innerWidth}px,${(-y * 0.5 + 0.5) * innerHeight}px)`; el.firstElementChild.style.transform = `rotate(${ang}deg)`;
    el.lastElementChild.textContent = `${Math.round(target.distanceTo(P.pos))} m`;
  }
  function start() {
    const m = G.mode || {}; rng = m.daily ? seeded(m.seed) : Math.random;
    Object.assign(S, { n: 0, caught: 0, lost: 0, score: 0, streak: 0, wait: m.chase != null ? 1 : 3, cur: null, perfect: false, mode: m, round: m.chase != null ? 1 : ROUND }); G.state = 'run'; show();
    hint(m.chase != null ? `${FEST[m.chase].name}'s kite is falling somewhere over the hill. Find it before ${FEST[m.chase].name === 'Ustad Karim' ? 'the kids do' : 'they do'}.` : m.daily ? `Today's challenge: catch ${m.target} of 8.` : 'Kites get cut up there all afternoon. Catch each falling one before the other kids do.', 7);
  }
  function stop() { S.cur = null; kite.visible = tail.visible = ring.visible = false; kids.forEach(k => { k.root.visible = false; }); arrow(null); }
  return { update, start, stop, state: S, kids, kite, along, project, TOTAL };
}
