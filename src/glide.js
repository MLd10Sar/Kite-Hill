import * as THREE from 'three';
import { VALLEY, lantern, lightValley, riverX, glowTex, kiteTex } from './world.js';
import { NAMES, LAST, TUNE } from './names.js';

const { damp, clamp, lerp } = THREE.MathUtils, v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
export const ROOFS = 30; // dark lanterns to light in one flight
const CANDLE = 60, REACH = 12, AREA = { x0: -320, x1: -84, z0: -290, z1: 50 }, FRIENDS = 6;

/** Lantern flight: you ride your own kite over the valley at dusk with a lantern on its tail. Every roof you pass close to lights up,
 *  the streets around it follow, other kites join you, and night falls as the candle burns. */
export function makeGlide({ scene, camera, G, P, C, T, input, hint, sound, $, progress, save, finish, world, sun, hemi, makeString, setMood, touch, ROOF, calm }) {
  /* ---------- the roofs below: a coarse height map, so the kite skims instead of crashing ---------- */
  const W = 70, H = 100, tops = new Float32Array(W * H).fill(-30), cell = (x, z) => [Math.floor(((x - VALLEY.x0) / (VALLEY.x1 - VALLEY.x0)) * W), Math.floor(((z - VALLEY.z0) / (VALLEY.z1 - VALLEY.z0)) * H)];
  for (const r of world.roofs) { const [a, b] = cell(r.x - r.r, r.z - r.r), [c, d] = cell(r.x + r.r, r.z + r.r); for (let j = Math.max(0, b); j <= Math.min(H - 1, d); j++) for (let i = Math.max(0, a); i <= Math.min(W - 1, c); i++) tops[j * W + i] = Math.max(tops[j * W + i], r.top); }
  const under = (x, z) => { const [i, j] = cell(x, z); return i < 0 || j < 0 || i >= W || j >= H ? -30 : tops[j * W + i]; };

  /* ---------- the dark lanterns, spread over the city with room between them ---------- */
  const spots = [], shrine = world.roofs.find(r => r.shrine); spots.push({ x: shrine.x, y: 1, z: shrine.z });
  for (const gap of [44, 36, 28]) for (const r of world.roofs) if (spots.length < ROOFS && r.x > AREA.x0 && r.x < AREA.x1 && r.z > AREA.z0 && r.z < AREA.z1 && r.top < -22 && spots.every(s => Math.hypot(s.x - r.x, s.z - r.z) > gap)) spots.push({ x: r.x, y: r.top + 3.6, z: r.z });
  const paper = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.8, 0.55, 1.7, 8), new THREE.MeshBasicMaterial({ fog: false }), ROOFS), o = new THREE.Object3D(), tint = new THREE.Color(); paper.frustumCulled = false; paper.visible = false; scene.add(paper);
  const sprite = (opts = {}) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, ...opts })); s.visible = false; scene.add(s); return s; };
  const lamps = spots.map((s, i) => ({ ...s, i, lit: 0, glow: sprite() }));

  /* ---------- your kite, its lantern and the kites that join you ---------- */
  const flier = () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6, 6, 6), new THREE.MeshBasicMaterial({ alphaTest: 0.5, side: THREE.DoubleSide, fog: false })), p = m.geometry.attributes.position; m.flat = Float32Array.from(p.array); m.visible = false; scene.add(m); return m; };
  const mine = flier(), friends = Array.from({ length: FRIENDS }, (_, i) => { const m = flier(), F = [...C.FEST][i % C.FEST.length], extra = i >= C.FEST.length; m.material.map = kiteTex(extra ? 4 : F.m, false, extra ? { color: '#2f86d6', mark: '#fff4dd' } : { color: F.color, mark: F.mark }); return { m, i, p: v3(), on: 0 }; }), heart = v3(), eye = v3();
  const known = new Set(progress.names), blue = { m: flier(), i: FRIENDS, p: v3(), on: 0 }; blue.m.material.map = kiteTex(4); friends.push(blue); // the kite maker's gift, yours once everybody is known
  const billow = (m, b, t) => { const p = m.geometry.attributes.position; for (let q = 0; q < p.count; q++) { const x = m.flat[q * 3], y = m.flat[q * 3 + 1]; p.setZ(q, -(0.15 + b * 0.35) * (1 - (x / 1.3) ** 2) * (1 - (y / 1.3) ** 2) + Math.sin(t * (9 + b * 9) + x * 2.4) * 0.06 * Math.max(0, -y / 1.3)); } p.needsUpdate = true; };
  /* ---------- warm air over the ovens: a column of sparks that throws you upwards ---------- */
  const warm = [[-130, -58], [-185, -95], [-232, -160], [-150, -200], [-270, -70], [-200, 12]], PER = 16, sparks = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(warm.length * PER * 3), 3)), new THREE.PointsMaterial({ map: glowTex(), size: 2.4, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending })); sparks.frustumCulled = sparks.visible = false; scene.add(sparks);
  const line = makeString('#fff3da', 0.7), tail = makeString('#ffe2a8', 0.8); line.visible = tail.visible = false;
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.14, 0.42, 8), new THREE.MeshBasicMaterial({ color: 0xffd992, fog: false })), halo = sprite(), swing = v3(); lamp.visible = false; scene.add(lamp);

  const K = { p: v3(), h: 0, w: 0, tilt: 0, v: 16, boost: 0 }, S = { lit: 0, fuel: CANDLE, chain: 0, chainT: 0, t: 0, over: 0, best: 0, order: [], fresh: 0, echo: 0, say: [], sayT: 0, warmT: 0 }, dir = v3(), look = v3(), want = v3(), tmp = v3(), side = v3();
  const show = () => $('goal').replaceChildren(...[['Lantern flight', 'head'], [`Roofs lit ${S.lit} of ${ROOFS}`], [S.lit || known.size ? `Neighbours met ${known.size} of ${ROOFS}` : touch ? 'Stick up to climb, down to dive' : 'W climb, S dive, A D turn']].map(([text, cls]) => { const s = document.createElement('span'); s.textContent = text; s.className = cls || ''; return s; }));
  const mixMood = k => setMood(world.mix('dusk', 'night', k));

  function start() {
    Object.assign(K, { h: 0, w: 0, tilt: -0.1, v: 18, boost: 0 }); K.p.set(-9, 17, -58); Object.assign(S, { lit: 0, fuel: CANDLE, chain: 0, chainT: 0, t: 0, over: 0, best: progress.glow, order: [], fresh: 0, echo: 0, say: [], sayT: 0, warmT: 0 });
    G.state = 'glide'; P.pos.copy(ROOF); P.pos.z -= 0.8; mine.material.map = C.look(); mine.material.needsUpdate = true;
    for (const l of lamps) { l.lit = 0; l.rise = 0; } for (const f of friends) f.on = 0; if (known.size === ROOFS) { blue.on = 0.01; blue.p.set(-20, 6, -60); }
    lightValley([]); mixMood(0); scene.fog.near = 90; scene.fog.far = 620; swing.copy(K.p); camera.position.set(2, 18.5, -57); $('goal').hidden = $('meter').hidden = false; $('zone').hidden = $('back').hidden = true; show();
    if (known.size === ROOFS - 1 && !known.has(LAST)) hint('One window left: the workshop at the foot of the hill. Look for the blue light.', 8);
    else hint(touch ? 'Hold on. Steer with the stick, and pass close to the dark lanterns.' : 'Hold on. Steer with W A S D, and pass close to the dark lanterns.', 7); sound.chime(); sound.pad(0.25);
  }
  function stop() { for (const m of [mine, lamp, halo, line, tail, paper, sparks]) m.visible = false; for (const f of friends) f.m.visible = false; for (const l of lamps) l.glow.visible = false; lantern.value.w = 0; rest(); scene.fog.near = 45; scene.fog.far = 430; sound.pad(0); $('arrow').hidden = true; }

  /** Away from the flight: at night, everybody you have met keeps a light on, so the valley below the hill fills up for good. */
  function rest() {
    const met = G.ch === 3 && !G.final || G.ch === 6 ? lamps.filter(l => known.has(l.i)) : []; lightValley(met.map(l => [l.x, l.z, 30]));
    for (const l of lamps) { l.glow.visible = met.includes(l); l.glow.position.set(l.x, l.y, l.z); l.glow.scale.setScalar(7); l.glow.material.color.set('#ffc27a'); l.glow.material.opacity = 0.8; }
  }

  /** The first time you light a roof you meet who lives there. The kite maker opens only when he is the last one. */
  function meet(l) {
    if (known.has(l.i)) return false;
    if (l.i === LAST && known.size < ROOFS - 1) { hint('A workshop at the foot of the hill. Somebody is busy in there. Not yet.', 4.5); return true; }
    known.add(l.i); progress.names = [...known]; save(); S.fresh++;
    if (l.i === LAST) { // the end of the thread: time stretches, and the first kite comes to find you
      S.fuel = CANDLE; G.slow = 1.6; sound.sparkle(); blue.on = 0.01; blue.p.set(l.x, l.y, l.z); T.burst(tmp.set(l.x, l.y, l.z), '#7fc4ff', 40, 9);
      S.say = ['The kite maker. You have flown past his window every night.', '“Every kite leaves here with a shadow. All but the first one I make for a child.”', '“A first kite has no shadow. Its shadow is whoever comes to fly it.”', 'He lets one go. It is blue, and it is coming to find you.']; S.sayT = 0;
    } else { hint(NAMES[l.i].join('. '), 5.5); if (known.size === ROOFS - 1) { S.say = ['That is everybody. Except the workshop at the foot of the hill.']; S.sayT = 5.5; } }
    return true;
  }

  const spread = l => 64 * (1 - Math.exp(-l.lit * 1.1)); // the light runs outwards from each lantern, street by street
  function light(l) {
    l.lit = 0.01; S.lit++; S.order.push(l); S.fuel = Math.min(CANDLE, S.fuel + 2.6); S.chain = S.chainT > 0 ? S.chain + 1 : 1; S.chainT = 6; sound.tone(TUNE[S.lit - 1]); if (S.lit % 5 === 0) sound.sparkle();
    T.burst(tmp.set(l.x, l.y, l.z), '#ffd98a', 30, 8); const met = meet(l); show(); sound.pad(0.25 + (S.lit / ROOFS) * 0.75);
    const f = friends[S.lit / 5 - 1]; if (f && S.lit % 5 === 0) { f.on = 0.01; f.p.copy(K.p).addScaledVector(dir, 30); f.p.y -= 14; if (!met && !S.say.length) hint(['Somebody saw you. A kite comes up to join.', 'And another.', 'They are coming up from every street.', 'The whole valley is flying.', 'Look behind you. Look at all that light.', ''][S.lit / 5 - 1], 4); }
    if (met && !S.say.length) S.sayT = 4;
  }

  /** Runs inside the game step, only while this mode is on. */
  function update(dt, t) {
    if (G.state !== 'glide') return;
    S.t += dt; S.chainT -= dt; K.boost = Math.max(0, K.boost - dt); const k = input.keys, free = !S.over;
    const x = free ? clamp(k.has('KeyD') + k.has('ArrowRight') - k.has('KeyA') - k.has('ArrowLeft') + input.stick.x, -1, 1) : 0.35, y = free ? clamp(k.has('KeyW') + k.has('ArrowUp') - k.has('KeyS') - k.has('ArrowDown') - input.stick.y, -1, 1) : 0.45;
    // at the edge of the valley the wind turns you round by itself
    const out = K.p.x > AREA.x1 + 6 && S.t > 5 || K.p.x < AREA.x0 - 14 || K.p.z < AREA.z0 - 14 || K.p.z > AREA.z1 + 14, home = Math.atan2(-(-120 - K.p.z), -(-200 - K.p.x)), turn = wrap(home - K.h);
    K.w = damp(K.w, out ? clamp(turn * 2, -1.5, 1.5) : x * 1.35, 3.2, dt); K.h = wrap(K.h + K.w * dt); K.tilt = damp(K.tilt, y * 0.62, 3, dt);
    dir.set(-Math.cos(K.h) * Math.cos(K.tilt), Math.sin(K.tilt), -Math.sin(K.h) * Math.cos(K.tilt));
    if (input.tap && free && !K.boost) { K.boost = 2.4; K.v += 13; sound.snap(); T.burst(K.p, '#fff1dc', 12, 3); }
    K.v = clamp(K.v + (-Math.sin(K.tilt) * 15 + (17 - K.v) * 0.55) * dt, 10, 36); K.p.addScaledVector(dir, K.v * dt); K.p.y += Math.sin(t * 1.3) * dt * 0.5;
    if ((S.sayT -= dt) <= 0) {
      if (S.say.length) { hint(S.say.shift(), 6); S.sayT = 5; } else if (S.lit === ROOFS && !S.over) { S.over = 0.01; $('goal').hidden = true; hint('Every roof. Every single one.', 6); sound.cheer(); }
    }
    if ((S.warmT -= dt) <= 0 && free && warm.some(([a, b]) => Math.hypot(a - K.p.x, b - K.p.z) < 7)) { S.warmT = 3; K.tilt = 0.55; K.v += 14; sound.jump(); if (!G.seen.warm) { G.seen.warm = 1; hint('Warm air from an oven. It throws you up, so dive out of it.', 4); } }
    const floor = under(K.p.x, K.p.z) + 2.6; if (K.p.y < floor) { K.p.y = damp(K.p.y, floor + 0.6, 9, dt); K.tilt = Math.max(K.tilt, 0.12); } if (K.p.y > 24) { K.p.y = damp(K.p.y, 24, 2, dt); K.tilt = Math.min(K.tilt, 0); }
    if (free) {
      for (const l of lamps) if (!l.lit && Math.hypot(l.x - K.p.x, l.z - K.p.z, (l.y - K.p.y) * 0.8) < REACH) light(l);
      if ((S.fuel -= dt) <= 0) { S.over = 0.01; $('goal').hidden = true; hint(S.lit ? 'The candle is out. But look.' : 'The candle is out.', 6); sound.chime(); }
    } else {
      if (S.over > 1.6 + S.echo * 0.19 && S.echo < S.lit) { S.order[S.echo].flare = 1; sound.tone(TUNE[S.echo++]); } // the valley plays your flight back, roof by roof
      if ((S.over += dt) > 8.5) end();
    }
    $('cue').textContent = S.fuel < 12 ? 'Candle burning low' : 'Candle'; $('bar').style.width = clamp(S.fuel / CANDLE, 0, 1) * 100 + '%'; $('bar').style.background = S.fuel < 12 ? '#e2553f' : '#f5b73a'; $('meter').hidden = !free;
  }
  function end() {
    const n = S.lit, all = known.size === ROOFS && known.has(LAST) && S.order.some(l => l.i === LAST) && S.fresh > 0, best = n > S.best; progress.glow = Math.max(progress.glow, n); save(); stop(); $('meter').hidden = true;
    finish(6, [n === ROOFS ? 'Every roof' : n === 1 ? 'One roof' : `${n} roofs`, 'is lit.'.replace('is', n === 1 || n === ROOFS ? 'is' : 'are'), all ? 'You know everybody now. At night, from the hill, you will see their lights.' : n === ROOFS && !S.fresh ? 'From the hill it looks as if the stars came down to sit for a while.' : S.fresh ? `You met ${S.fresh} new ${S.fresh === 1 ? 'neighbour' : 'neighbours'}. ${known.size === ROOFS ? 'Now every light has a name.' : `${ROOFS - known.size} to go. They are on the map in your journal.`}` : best ? 'More than ever before. Somebody down there is telling their children about it.' : `Your best is ${progress.glow}. There are still dark windows down there.`, 'Fly again']);
  }

  /** Draws the flight and places the camera. */
  function view(dt, t) {
    const on = G.state === 'glide'; if (!on) { if (mine.visible) stop(); return false; }
    mixMood(clamp(S.t / 55, S.over ? 0.95 : 0, 1));
    // camera: behind and above; at the end it lets go, climbs and looks back over what you lit
    const flat = tmp.set(-Math.cos(K.h), 0, -Math.sin(K.h)), rise = S.over ? Math.min(1, S.over / 5) : 0, e = rise * rise * (3 - 2 * rise);
    want.copy(K.p).addScaledVector(flat, -8.2); want.y += 2.1 - K.tilt * 3; look.copy(K.p).addScaledVector(dir, 11); look.y -= 2.2;
    if (S.over) { // the last look: from the hill side, over everything you lit, with the mountains behind
      heart.set(0, 0, 0); let n = 0; for (const l of lamps) if (l.lit) { heart.x += l.x; heart.z += l.z; n++; } if (n) heart.multiplyScalar(1 / n); else heart.set(-170, 0, -120);
      eye.set(Math.max(heart.x + 105, -75), 27, heart.z + 26); heart.y = -16; want.lerp(eye, e); look.lerp(heart, e); tmp.subVectors(heart, eye).normalize(); K.p.lerp(side.copy(eye).addScaledVector(tmp, 15).setY(eye.y - 1.2 + Math.sin(t) * 0.5), e * (1 - Math.exp(-2.4 * dt))); K.h = damp(K.h, 0, 1.5 * e, dt);
    }
    camera.position.lerp(want, S.t < 1.6 ? 1 - Math.exp(-1.6 * dt) : 1 - Math.exp(-5 * dt)); camera.position.y = Math.max(camera.position.y, under(camera.position.x, camera.position.z) + 1.5); camera.lookAt(look); if (!calm) camera.rotateZ(-K.w * 0.16);
    const fov = (camera.aspect < 1 ? 72 : 56) + clamp((K.v - 17) * 0.8, 0, 13); if (Math.abs(camera.fov - fov) > 0.05) { camera.fov = damp(camera.fov, fov, 4, dt); camera.updateProjectionMatrix(); } camera.updateMatrixWorld();

    mine.visible = lamp.visible = halo.visible = line.visible = tail.visible = paper.visible = sparks.visible = true;
    const sp = sparks.geometry.attributes.position; warm.forEach(([a, b], w) => { for (let q = 0; q < PER; q++) { const u = (q / PER + t * 0.14 + w * 0.3) % 1, r = 3.2 * (1 - u * 0.5); sp.setXYZ(w * PER + q, a + Math.cos(q * 2.4 + t) * r, -26 + u * 34, b + Math.sin(q * 2.4 + t) * r); } }); sp.needsUpdate = true;
    mine.position.copy(K.p); mine.scale.setScalar(0.78); mine.lookAt(camera.position); mine.rotateZ(-K.w * 0.62 + Math.sin(t * 2.1) * 0.05); mine.rotateX(-0.35 - K.tilt * 0.5); billow(mine, clamp((K.v - 12) / 20, 0, 1), t);
    side.copy(K.p).addScaledVector(dir, -1.5); side.y -= 1.75; swing.lerp(side, 1 - Math.exp(-6 * dt)); lamp.position.copy(swing); lamp.rotation.set(Math.sin(t * 3) * 0.2, 0, Math.cos(t * 2.3) * 0.2); halo.position.copy(swing); halo.scale.setScalar((2.7 + Math.sin(t * 13) * 0.12) * (S.over ? Math.max(0.15, 1 - S.over) : 0.55 + 0.45 * Math.min(1, S.fuel / 14)));
    tail.set(tmp.copy(K.p).setY(K.p.y - 0.75), swing, 0.12, 1); tmp.set(-1.6, -4.5, 0.5).applyQuaternion(camera.quaternion).add(camera.position); line.set(tmp, K.p, 0.7, 1.2);
    lantern.value.set(swing.x, swing.y, swing.z, S.over ? Math.max(0, 1 - S.over) : 1);
    let moving = false;
    const lastOne = known.size === ROOFS - 1 && !known.has(LAST);
    for (const l of lamps) {
      l.flare = Math.max(0, (l.flare || 0) - dt * 1.3); if (l.lit) { l.lit += dt; l.rise = Math.min(34, l.rise + dt * lerp(0.5, 3.4, e)); if (l.lit < 5) moving = true; }
      const yy = l.y + (l.rise || 0), far = Math.hypot(l.x - K.p.x, l.z - K.p.z); o.position.set(l.x, yy + Math.sin(t * 1.4 + l.i) * 0.2, l.z); o.rotation.y = t * 0.3 + l.i; o.scale.setScalar(l.lit ? 1.2 : 1.7 + Math.sin(t * 3 + l.i) * 0.12); o.scale.multiplyScalar(clamp((o.position.distanceTo(camera.position) - 3.5) / 6, 0.001, 1)); o.updateMatrix(); paper.setMatrixAt(l.i, o.matrix); paper.setColorAt(l.i, tint.set(l.lit ? '#ffdc9a' : lastOne && l.i === LAST ? '#3f9dff' : known.has(l.i) ? '#ffeccb' : '#d6ecff'));
      l.glow.visible = true; l.glow.position.copy(o.position); l.glow.material.color.set(l.lit ? '#ffc27a' : lastOne && l.i === LAST ? '#2f8cff' : known.has(l.i) ? '#ffe2b0' : '#a9d2ff'); l.glow.material.opacity = (l.lit ? 0.95 : 0.55 + 0.3 * Math.sin(t * 3 + l.i)) * clamp((o.position.distanceTo(camera.position) - 5) / 16, 0.08, 1); // no glare when you pass close by l.glow.scale.setScalar(l.lit ? 7 + 9 * Math.exp(-l.lit * 1.4) + l.flare * 13 : clamp(far * 0.08, 6, 14));
    }
    paper.instanceMatrix.needsUpdate = paper.instanceColor.needsUpdate = true;
    if (moving && (mapT += dt) > 0.05) { mapT = 0; lightValley(lamps.filter(l => l.lit).map(l => [l.x, l.z, spread(l)])); }
    // friends fly wing to wing just ahead, so you can see them
    side.set(Math.sin(K.h), 0, -Math.cos(K.h));
    for (const f of friends) { f.m.visible = f.on > 0; if (!f.on) continue; f.on += dt; const s = f.i % 2 ? 1 : -1, q = 3.4 + Math.floor(f.i / 2) * 2.5; want.copy(K.p).addScaledVector(dir, 3 + Math.floor(f.i / 2) * 3.4).addScaledVector(side, s * q + Math.sin(t * 0.9 + f.i) * 0.7); want.y += 0.9 + Math.sin(t * 1.2 + f.i * 2) * 0.6; f.p.lerp(want, 1 - Math.exp(-Math.min(5, f.on * 1.4) * dt)); f.m.position.copy(f.p); f.m.scale.setScalar(0.62); f.m.lookAt(camera.position); f.m.rotateZ(-K.w * 0.6 + Math.sin(t * 1.7 + f.i) * 0.18); f.m.rotateX(-0.3); billow(f.m, 0.5, t + f.i); }
    // an arrow to the nearest dark lantern when none is in view
    const a = $('arrow'); let near = null, nd = 1e9; if (!S.over) for (const l of lamps) if (!l.lit) { const d = Math.hypot(l.x - K.p.x, l.z - K.p.z) * (lastOne && l.i === LAST ? 0.01 : known.has(l.i) ? 1.6 : 1); if (d < nd) { nd = d; near = l; } }
    a.hidden = !near; if (near) { tmp.set(near.x, near.y, near.z).project(camera); const behind = tmp.z > 1, inside = !behind && Math.abs(tmp.x) < 0.8 && Math.abs(tmp.y) < 0.75; a.hidden = inside; if (!inside) { let sx = behind ? -tmp.x : tmp.x, sy = behind ? -1 : tmp.y; const m = Math.max(Math.abs(sx) / 0.84, Math.abs(sy) / 0.62, 1e-3); sx /= m; sy = Math.max(sy / m, -0.24); if (behind) sx = 0.84 * (sx < 0 ? -1 : 1); // clear of the candle and the buttons
      a.style.transform = `translate(${(sx * 0.5 + 0.5) * innerWidth}px,${(-sy * 0.5 + 0.5) * innerHeight}px)`; a.firstElementChild.style.transform = `rotate(${Math.atan2(-sy * innerHeight, sx * innerWidth)}rad)`; a.lastElementChild.textContent = `${Math.round(Math.hypot(near.x - K.p.x, near.z - K.p.z))} m`; } }
    return true;
  }
  let mapT = 0;

  /** The journal's map of the valley, seen the way you see it from the hill: far is up, and north is to the right. */
  function drawMap() {
    const X = z => (60 - z) / 360, Y = x => (x + 330) / 262, c = $('valleyMap'), g = c.getContext('2d'), w = c.width, h = c.height; g.fillStyle = '#1d2547'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#33508a'; g.lineWidth = 26; g.beginPath(); for (let z = 70; z > -310; z -= 6) g.lineTo(X(z) * w, Y(riverX(z)) * h); g.stroke();
    const met = lamps.filter(l => known.has(l.i));
    for (const r of world.roofs) { const a = X(r.z) * w, b = Y(r.x) * h, k = r.r * 2.1, lit = met.some(l => Math.hypot(l.x - r.x, l.z - r.z) < 22); g.fillStyle = lit ? '#e9a84e' : '#38406b'; g.fillRect(a - k, b - k, k * 2, k * 2); g.fillStyle = lit ? '#ffd58a' : '#454e7c'; g.fillRect(a - k, b - k, k * 2, k * 0.7); }
    const say = i => { $('who').textContent = known.has(i) ? NAMES[i][0] : 'A dark window'; $('whoSays').textContent = known.has(i) ? NAMES[i][1] : i === LAST ? 'The workshop at the foot of the hill. He opens his door last.' : 'Light this roof in a lantern flight to meet who lives here.'; for (const b of $('pins').children) b.setAttribute('aria-pressed', +b.dataset.i === i); };
    $('pins').replaceChildren(...lamps.map(l => { const b = document.createElement('button'); b.type = 'button'; b.dataset.i = l.i; b.className = known.has(l.i) ? 'met' : ''; b.style.left = X(l.z) * 100 + '%'; b.style.top = Y(l.x) * 100 + '%'; b.setAttribute('aria-label', known.has(l.i) ? NAMES[l.i][0] : 'A dark window'); b.onclick = () => say(l.i); return b; }));
    $('metCount').textContent = known.size === ROOFS ? 'Every light has a name.' : `${known.size} of ${ROOFS} neighbours met. Touch a light to see who lives there.`; say(met.length ? met.at(-1).i : LAST);
  }
  return { start, update, view, stop, rest, drawMap, known, warm, blue, K, S, lamps, friends, label: () => S.over ? null : 'Tug', get over() { return S.over; }, riverX };
}
