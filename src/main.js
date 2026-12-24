import * as THREE from 'three';
import { buildWorld, groundAt, canStand, WALLS, SUN, time, KITES, kiteTex } from './world.js';
import { makePerson, makeSpool } from './people.js';
import { makeChapters } from './chapters.js';
import { makePlay } from './play.js';
import { makeExtras } from './extras.js';
import { makeRunning } from './running.js';
import { makeRooftop } from './rooftop.js';
import { makeGlide } from './glide.js';
import * as sound from './sound.js';
import { makeLight } from './light.js';
import { makeStreet } from './street.js';
import { makeNature } from './nature.js';
import { makeFolk, GUESTS } from './folk.js';

const $ = id => document.getElementById(id), { damp, lerp, clamp } = THREE.MathUtils;
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const touch = matchMedia('(pointer:coarse)').matches;
const TEST = location.hash === '#test', calm = matchMedia('(prefers-reduced-motion:reduce)').matches;

/* ---------- renderer ---------- */
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: TEST }); }
catch (e) { $('mono').textContent = 'This game needs WebGL 2. Turn on hardware acceleration in your browser, then reload.'; throw e; }
let dpr = Math.min(devicePixelRatio, touch ? 1.25 : 1.5);
renderer.setPixelRatio(dpr);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xf0cfa6, 45, 430);
const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 1200);
const sun = new THREE.DirectionalLight(0xffdfae, 3.5); sun.castShadow = true;
sun.shadow.mapSize.setScalar(touch ? 1024 : 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05; sun.shadow.radius = 1.4;
Object.assign(sun.shadow.camera, { left: -27, right: 27, top: 27, bottom: -27, near: 1, far: 150 });
const hemi = new THREE.HemisphereLight(0x93acec, 0xd9a58c, 1.75);
scene.add(sun, sun.target, hemi);

const world = buildWorld(scene), Light = makeLight(renderer, camera);
const resize = () => { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.fov = camera.aspect < 1 ? 66 : 50; camera.updateProjectionMatrix(); };
addEventListener('resize', resize); resize();

/* ---------- people ---------- */
const hero = makePerson({ bag: true }); scene.add(hero.root, hero.tail);
const boy = makePerson({ ghost: true, scale: 0.8 }); scene.add(boy.root);
const spool = makeSpool(); scene.add(spool);
const ROOF = v3(7.9, 12, -57.4), ROOF_YAW = -Math.PI / 2; // the boy faces the valley
const DOOR = v3(1.5, 0, -6);
const HOME = [[7.9, -57.4], [6.0, -56.7], [2.6, -56.7], [1.6, -55.2], [1.6, -42.5], [0.6, -40], [0.2, -30.5], [0, -18], [0.3, -10], [1.45, -6]].map(p => v3(p[0], 0, p[1]));

/* ---------- kites ---------- */
// Anchors on the whitewashed wall (z, y) and in the sky. Each shadow copies its own kite's drift, reduced in size.
const SKY = v3(-19.5, 21, -59), ACROSS = v3(0.74, 0, -0.67), WALL_Y = 8.35, WALL_Z = -35.2;
const LAYOUT = [[-2, -0.35], [-1, 0.55], [0.05, -0.5], [1.05, 0.5], [2, -0.3]], ORDER = [2, 0, 4, 1, 3];
const strings = [];
const kites = KITES.map((k, i) => {
  const geo = new THREE.PlaneGeometry(2.6, 2.6, 6, 6), p = geo.attributes.position;
  for (let q = 0; q < p.count; q++) p.setZ(q, -0.1 * p.getX(q) ** 2);
  const tex = kiteTex(i), mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, alphaTest: 0.5, side: THREE.DoubleSide, fog: false }));
  const tails = [-1, 1].map(s => { const t = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.5, 6), new THREE.MeshBasicMaterial({ color: k.mark })); t.position.set(s * 1.2, -0.35, -0.2); mesh.add(t); return t; });
  const decal = (w, ry, rx) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w), new THREE.MeshBasicMaterial({ map: kiteTex(i, true), transparent: true, opacity: 0.78, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })); m.rotation.set(rx, ry, 0); m.renderOrder = 2; scene.add(m); return m; };
  const shadow = decal(1.75, -Math.PI / 2, 0); shadow.rotation.order = 'YXZ';
  scene.add(mesh);
  const slot = LAYOUT[ORDER.indexOf(i)];
  return { ...k, i, mesh, shadow, slot, pos: v3(), tails, pulse: 0 };
});
const blue = kites[4];
const roofShadow = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 2.1), blue.shadow.material.clone()); roofShadow.rotation.x = -Math.PI / 2; roofShadow.visible = false; roofShadow.renderOrder = 2; scene.add(roofShadow);
const ENDS = [v3(-30, -6, -30), v3(-34, -8, -52), v3(-24, -3, -20), v3(-38, -10, -66)];

/** Camera-facing string with sag, so it stays visible at any distance. */
function makeString(color, opacity) {
  const N = 30, g = new THREE.BufferGeometry(), pos = new Float32Array(N * 6), al = new Float32Array(N * 2), idx = [];
  for (let k = 0; k < N - 1; k++) idx.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2);
  for (let k = 0; k < N; k++) al[k * 2] = al[k * 2 + 1] = k / (N - 1);
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('s', new THREE.BufferAttribute(al, 1)); g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { c: { value: new THREE.Color(color) }, o: { value: opacity }, glint: { value: 0 }, t: time },
    vertexShader: 'attribute float s; varying float vs; void main(){ vs=s; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
    fragmentShader: 'varying float vs; uniform vec3 c; uniform float o,glint,t; void main(){ float p=glint*pow(max(0.,sin(vs*19.-t*5.)),12.); gl_FragColor=vec4(mix(c,vec3(1.,.97,.8),p),o+p); \n#include <colorspace_fragment>\n }',
  }));
  m.frustumCulled = false; m.renderOrder = 3; scene.add(m);
  const a = v3(), d = v3(), side = v3(), view = v3();
  m.set = (A, B, sag, px) => {
    d.subVectors(B, A).normalize();
    for (let k = 0; k < N; k++) {
      const t = k / (N - 1); a.lerpVectors(A, B, t); a.y -= sag * 4 * t * (1 - t);
      view.subVectors(camera.position, a); const w = Math.max(0.004, view.length() * 0.00055 * px); side.crossVectors(d, view).normalize().multiplyScalar(w);
      pos.set([a.x - side.x, a.y - side.y, a.z - side.z, a.x + side.x, a.y + side.y, a.z + side.z], k * 6);
    }
    g.attributes.position.needsUpdate = true;
  };
  return m;
}
KITES.forEach((k, i) => strings.push(makeString(i === 4 ? '#eaf4ff' : '#fff3da', i === 4 ? 0.75 : 0.35)));
const slack = makeString('#eaf4ff', 0.75); let grip = 0; // the bit of string between the spool and her hands
const ray = makeString('#fff6d8', 0.8); ray.visible = false; let rayT = 0, rayKite = null;

/* ---------- state ---------- */
// chapter 1: walk -> reel (can cancel and retry) -> gift -> home -> end
// chapter 2: hunt <-> task, make -> end. chapter 3: lamps -> fly -> bloom -> home (final) -> end
const MOVING = ['walk', 'home', 'hunt', 'lamps', 'run', 'supper'], ON_ROOF = ['reel', 'gift', 'fly', 'bloom', 'duel'];
const G = { mode: null, ch: 1, final: false, parts: [], state: 'title', t: 0, found: false, reel: 0, cycle: 0, pulling: false, boyS: 0, boySpeed: 0, doorOpen: 0, gift: 0, gave: false, target: null, seen: {}, hintT: 0 };
const P = { hop: 0, vh: 0, boost: 0, pos: v3(0, 0, 6.4), yaw: Math.PI, speed: 0, vx: 0, vz: 0, stride: 0 };
const cam = { yaw: 0, pitch: 0.05, idle: 9, pos: v3(0, 1.8, 11), look: v3(0, 1.4, 0), dist: 4.6, blend: 0 };
const keys = new Set(), stick = { x: 0, y: 0 }; let useHeld = false, useTap = false;

const hint = (text, secs = 6) => { $('hint').textContent = text; $('hint').style.opacity = 1; G.hintT = secs; };
const once = (id, text, secs) => { if (!G.seen[id]) { G.seen[id] = 1; hint(text, secs); } };
const action = label => { const b = $('act'); b.hidden = !label; if (label && b.dataset.l !== label) { b.dataset.l = label; b.innerHTML = '<i>E</i>'; b.append(label); } };

let moodNow;
function setMood(m) { moodNow = m; sun.color.set(m.sun[0]); sun.intensity = m.sun[1]; hemi.color.set(m.hemi[0]); hemi.groundColor.set(m.hemi[1]); hemi.intensity = m.hemi[2]; }
function mood(name) {
  setMood(world.mood(name));
  kites.forEach(k => { k.mesh.visible = name !== 'night'; k.mesh.material.color.set(moodNow.kite); strings[k.i].visible = name !== 'night'; });
}
export function reset(n = G.ch, final = false) {
  Street.leave(); Folk.leave();
  Object.assign(G, { ch: n, final, state: 'walk', linger: 0, earned: [], slow: 0, punch: 0, found: false, reel: 0, cycle: 0, boyS: 0, boySpeed: 0, doorOpen: 0, gift: 0, gave: false, target: null, seen: {} });
  P.pos.set(0, 0, 6.4); P.yaw = Math.PI; P.speed = P.vx = P.vz = 0; cam.yaw = 0; cam.pitch = 0.05; cam.blend = 0; cam.idle = 9;
  blue.near = grip = 0; boy.root.visible = true; boy.root.position.copy(ROOF); boy.root.rotation.y = ROOF_YAW; world.sandals.visible = true; roofShadow.visible = false; ray.visible = false;
  $('back').hidden = $('meter').hidden = $('end').hidden = true; $('end').style.opacity = 0; useHeld = useTap = false; keys.clear();
  mood(final ? 'day' : n === 4 && C.FEST[G.mode?.fest] ? C.FEST[G.mode.fest].mood : ['day', 'dusk', 'night', 'dusk', 'day', 'dusk', 'day', 'day'][n - 1]); P.hop = P.vh = P.boost = 0; C.reset(n, final);
  if (n === 5) Run.start();
  if (n === 7) Street.start();
  if (n === 8) Folk.start();
  if (n === 6) Fly.start(); else Fly?.rest();
  if (n === 4 || n === 6) kites.forEach(k => { k.mesh.visible = strings[k.i].visible = false; });
  if (final) { Object.assign(G, { state: 'home', gave: true, found: true }); G.linger = 4; P.pos.set(9.6, 12, -58.3); P.yaw = -Math.PI / 2; cam.yaw = Math.PI / 2; boy.root.visible = false; hint('The next afternoon. He is waiting for you.', 7); }
  else if (n === 1) { hint('Five kites over the hill. Walk up and take a closer look.', 7); goal('Find the kite with no shadow'); }
  if (!final && n < 4) { progress.ch = n; save(); }
}
const goal = text => { const s = document.createElement('span'); s.textContent = text; $('goal').replaceChildren(s); $('goal').hidden = !text; }; // chapter one's single line of direction
// Save version 2 adds fest, trophies and daily. A version 1 save has none of them and gets their defaults; nothing it had is dropped.
const progress = { v: 2, ch: 1, marbles: [], cat: false, best: 0, stickers: [], flutters: 0, art: '', useArt: false, fest: 0, trophies: [], daily: '', glow: 0, names: [], games: [0, 0, 0], guests: [], said: [false, false] };
try { const old = JSON.parse(localStorage.getItem('kite-hill') || '{}'); if (old && typeof old === 'object' && !Array.isArray(old)) Object.assign(progress, old); } catch { /* private mode or a damaged save: play without it */ }
const save = () => { try { localStorage.setItem('kite-hill', JSON.stringify({ ch: progress.ch, paper: C.design.paper, mark: C.design.mark, marbles: progress.marbles, cat: progress.cat, best: progress.best, runBest: progress.runBest, runCaught: progress.runCaught, stickers: progress.stickers, flutters: progress.flutters, art: progress.art, useArt: progress.useArt, v: 2, fest: progress.fest, trophies: progress.trophies, daily: progress.daily, glow: progress.glow, names: progress.names, games: progress.games, guests: progress.guests, said: progress.said })); } catch { /* as above */ } };
const fade = fn => { if (TEST) return fn(); $('fade').style.opacity = 1; setTimeout(() => { fn(); $('fade').style.opacity = 0; }, 800); };

/* ---------- input ---------- */
addEventListener('keydown', e => {
  if (e.code === 'Escape' && !$('fest').hidden) { openFest(false); return; }
  if (X.key(e)) return;
  if (G.state === 'title' || G.state === 'end' || G.state === 'make') return;
  if (e.target.tagName === 'BUTTON' && (e.code === 'Space' || e.code === 'Enter')) return;
  if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
  if (e.repeat) return;
  keys.add(e.code);
  if (e.code === 'Space' && MOVING.includes(G.state)) T.jump(); else if (e.code === 'KeyE' || e.code === 'Space') { useHeld = useTap = true; }
  if (e.code === 'Escape') { if (MOVING.includes(G.state) || G.state === 'glide') toMenu(); else letGo(); }
  if (e.code === 'KeyM') $('mute').click();
});
addEventListener('keyup', e => { keys.delete(e.code); if (e.code === 'KeyE' || e.code === 'Space') useHeld = false; });
const release = () => { keys.clear(); useHeld = false; stick.x = stick.y = 0; };
addEventListener('blur', release);
document.addEventListener('visibilitychange', () => { release(); sound.suspend(document.hidden); });
let drag = null;
$('c').addEventListener('pointerdown', e => { if (drag) return; drag = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY }; $('c').setPointerCapture(e.pointerId); $('c').focus({ preventScroll: true }); });
$('c').addEventListener('pointermove', e => { if (!drag || e.pointerId !== drag.id) return; const k = touch ? 0.006 : 0.0042; cam.yaw -= (e.clientX - drag.x) * k; cam.pitch = clamp(cam.pitch + (e.clientY - drag.y) * k, -0.75, 0.9); drag.x = e.clientX; drag.y = e.clientY; cam.idle = 0; });
const endDrag = e => { if (!drag || e.pointerId !== drag.id) return; if (e.type === 'pointerup' && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 8) tapKite(e.clientX, e.clientY); drag = null; };
$('c').addEventListener('pointerup', endDrag); $('c').addEventListener('pointercancel', endDrag);
$('act').addEventListener('pointerdown', e => { e.preventDefault(); $('act').setPointerCapture(e.pointerId); useHeld = useTap = true; });
for (const n of ['pointerup', 'pointercancel']) $('act').addEventListener(n, () => { useHeld = false; });
$('hop').addEventListener('pointerdown', e => { e.preventDefault(); T.jump(); });
$('act').addEventListener('click', e => { if (e.detail === 0) useTap = true; }); // keyboard activation
$('back').addEventListener('click', letGo);
let muted = false;
$('mute').addEventListener('click', () => { muted = !muted; sound.mute(muted); $('mute').setAttribute('aria-pressed', muted); });
if (touch) {
  document.body.classList.add('touch'); $('keys').textContent = 'Left stick to walk. Drag anywhere to look.';
  const s = $('stick'), knob = s.firstElementChild; s.hidden = $('hop').hidden = false; $('back').textContent = 'Let go';
  const move = e => { const r = s.getBoundingClientRect(); let x = (e.clientX - r.left - r.width / 2) / 44, y = (e.clientY - r.top - r.height / 2) / 44; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } stick.x = x; stick.y = y; knob.style.transform = `translate(${x * 36}px,${y * 36}px)`; };
  s.addEventListener('pointerdown', e => { s.setPointerCapture(e.pointerId); move(e); }); s.addEventListener('pointermove', e => { if (s.hasPointerCapture(e.pointerId)) move(e); });
  for (const n of ['pointerup', 'pointercancel']) s.addEventListener(n, () => { stick.x = stick.y = 0; knob.style.transform = ''; });
}
const begin = (n, mode = null) => { G.mode = mode; $('fest').hidden = true; sound.start(); $('title').style.opacity = 0; setTimeout(() => { $('title').hidden = true; }, 700); $('hud').hidden = false; $('c').focus(); reset(n); };
const nextUp = () => progress.stickers.includes('kite3') && !progress.stickers.includes('supper') ? 8 : progress.ch; // the story carries on into chapter four
$('go').addEventListener('click', () => begin(nextUp()));
$('onward').addEventListener('click', () => fade(() => { G.mode = null; reset(8); $('c').focus(); }));
document.querySelectorAll('[data-ch]').forEach(b => b.addEventListener('click', () => begin(+b.dataset.ch)));
$('again').addEventListener('click', () => fade(() => {
  const m = G.mode || {};
  if (m.fest != null && G.ch === 4) { if (C.duel.won) G.mode = { chase: m.fest }; reset(C.duel.won ? 5 : 4); } // won: chase the kite. lost: back to the bench
  else if (m.chase != null) { G.mode = { fest: Math.min(m.chase + 1, C.FEST.length - 1) }; reset(4); } // on to the next rival
  else reset(G.ch >= 4 ? G.ch : G.ch % 3 + 1);
  if (G.ch !== 4) $('c').focus();
}));

/* ---------- festival ladder and the daily challenge ---------- */
const seeded = a => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; // mulberry32
/** Same date, same challenge on every device. Pure: depends only on the date. */
export function dailyFor(d) {
  const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, seed = +day.replaceAll('-', ''), r = seeded(seed);
  r(); const wind = ['calm', 'breeze', 'gusts', 'sunset'][Math.floor(r() * 4)];
  if (r() < 0.5) { const target = 4 + Math.floor(r() * 3); return { daily: true, day, seed, ch: 5, target, gold: 0.15 + Math.floor(r() * 4) * 0.08, text: `Catch ${target} of 8 falling kites` }; }
  const target = 600 + 100 * Math.floor(r() * 8); return { daily: true, day, seed, ch: 4, target, wind, text: `Score ${target} in a kite battle · ${C.WINDS[wind][0]}` };
}
function dailyBattleEnd(score) {
  const m = G.mode; if (!m?.daily) return null; const done = score >= m.target; if (done) progress.daily = m.day; save();
  return [`${score} points.`, done ? "Today's challenge done." : `Today needed ${m.target}.`, done ? 'A new challenge comes with tomorrow.' : 'You can try again as often as you like today.', 'Try again'];
}
const today = () => dailyFor(new Date());
/** The title grows with the story: a new player sees only Start walking; chapters and modes appear as they are reached. */
function showTitle() {
  const has = id => progress.stickers.includes(id), reached = has('kite3') ? 4 : Math.max(progress.ch, has('kite2') ? 3 : has('kite1') ? 2 : 1);
  const modes = has('kite2') || has('kite3') || progress.best > 0 || progress.runBest > 0 || progress.fest > 0, names = [...document.querySelectorAll('#chapters button')].map(b => b.textContent);
  document.querySelectorAll('#chapters button').forEach((b, i) => { b.hidden = i >= reached; });
  $('chapters').hidden = reached === 1 && !modes; $('modes').hidden = $('daily').hidden = !modes;
  const nu = document.querySelector('[data-ch="6"]'); nu.textContent = 'Lantern flight'; if (progress.names.length < 30) { const em = document.createElement('em'); em.textContent = progress.names.length ? `${progress.names.length} of 30 met` : 'new'; nu.append(em); }
  const up = nextUp(); $('go').textContent = up === 8 ? `Continue: ${names[3]}` : up > 1 ? `Continue: ${names[up - 1]}` : 'Start walking'; showDaily();
}
/** Back to the title from anywhere in the game. */
function toMenu() {
  fade(() => {
    G.mode = null; const ch = progress.ch; reset(1); progress.ch = ch; save(); G.state = 'title'; // reset(1) would move the saved chapter back to 1
    $('hint').style.opacity = 0; $('end').hidden = true; $('hud').hidden = true; $('goal').hidden = true; action(null);
    showTitle(); $('title').hidden = false; requestAnimationFrame(() => { $('title').style.opacity = 1; $('go').focus(); });
  });
}
$('menuBtn').addEventListener('click', toMenu); $('endMenu').addEventListener('click', toMenu);
function showDaily() { const d = today(); $('daily').textContent = `${progress.daily === d.day ? 'Done today: ' : 'Today: '}${d.text}`; }
$('daily').addEventListener('click', () => { const d = today(); begin(d.ch, d); });
function openFest(on) {
  $('fest').hidden = !on; if (!on) { $('festBtn').focus(); return; }
  const done = progress.fest; $('festNote').textContent = done >= C.FEST.length ? 'You are the champion of Kite Hill. Fly any rival again.' : `Beat each rival to unlock the next, and a new kite paper. ${progress.trophies.length} of ${C.FEST.length} kites caught.`;
  $('ladder').replaceChildren(...C.FEST.map((F, i) => {
    const li = document.createElement('li'), fa = document.createElement('i'), img = new Image(), text = document.createElement('div'), b = document.createElement('button'), open = i <= done;
    img.src = kiteTex(F.m, false, { color: F.color, mark: F.mark }).image.toDataURL(); img.alt = ''; if (!open) li.className = 'locked';
    text.innerHTML = `<b></b><span></span>`; text.firstChild.textContent = F.name; fa.textContent = F.fa; fa.lang = 'fa'; text.firstChild.after(fa); text.lastChild.textContent = !open ? `Beat ${C.FEST[i - 1].name} first` : progress.trophies.includes(i) ? 'Beaten, and the kite is on your roof' : i < done ? 'Beaten, but the kite got away' : `${F.style}. ${C.WINDS[F.wind][0]}.`;
    b.type = 'button'; b.className = 'go'; b.textContent = i < done ? 'Fly again' : 'Fly'; b.disabled = !open; b.onclick = () => begin(4, { fest: i });
    li.append(img, text, b); return li;
  }));
  $('ladder').querySelector('button:not(:disabled)')?.focus();
}
$('festBtn').addEventListener('click', () => openFest(true)); $('festClose').addEventListener('click', () => openFest(false));

/* ---------- the mystery ---------- */
const onTerrace = () => P.pos.z < -29 && P.pos.z > -43 && Math.abs(P.pos.y - 5) < 0.8;
const screen = p => { const q = p.clone().project(camera); return { x: (q.x * 0.5 + 0.5) * innerWidth, y: (-q.y * 0.5 + 0.5) * innerHeight, ok: q.z < 1 && Math.abs(q.x) < 1 && Math.abs(q.y) < 1 }; };
function tapKite(x, y) {
  if (G.state !== 'walk' || G.found || !onTerrace()) return;
  let best = null, bd = 60; for (const k of kites) { const s = screen(k.pos), d = Math.hypot(s.x - x, s.y - y); if (s.ok && d < bd) { bd = d; best = k; } }
  if (best) choose(best);
}
function choose(k) {
  rayKite = k; rayT = 3; k.pulse = 1;
  if (k !== blue) { ray.visible = true; sound.chime(false); hint(`The ${k.name} kite's shadow is right there on the wall.`, 4); return; }
  G.found = true; ray.visible = false; goal('Follow its string'); sound.chime(); hint('The blue kite has no shadow. Follow its string.', 7);
}
function letGo() {
  C.leave(); Street.leave(); Folk.letGo();
  if (G.state !== 'reel') return;
  G.state = 'walk'; $('meter').hidden = $('back').hidden = true; useHeld = false; hint('You let go. The string is still there.', 4);
}
const spoolWorld = v3();

function mystery(dt) {
  const near = P.pos.distanceTo(ROOF) < 2.1;
  G.target = null; let label = null;
  if (G.state === 'street') { action(Street.play(dt, G.t)); useTap = false; return; }
  if (G.ch === 8) { action(Folk.play(dt) || T.prompt(input)); useTap = false; return; }
  if (G.ch === 7) { const l = Street.prompt(); action(G.state === 'street' ? null : l || T.prompt(input)); useTap = false; return; }
  if (G.ch > 1 && !G.final) { action(G.ch === 6 ? Fly.label() : C.update(dt, G.t) || T.prompt(input)); Fly.update(dt, G.t); useTap = false; return; }
  if (G.state === 'walk') {
    if (P.pos.z < 0.5) once('sandals', 'Small sandals outside the blue door. Somebody went up without them.', 5);
    if (onTerrace() && !G.found) {
      once('wall', 'Count the kites. Then count the shadows on the white wall.', 9);
      let bd = 0.16; const f = v3(); camera.getWorldDirection(f);
      for (const k of kites) { const a = f.angleTo(v3().subVectors(k.pos, camera.position)); if (a < bd) { bd = a; G.target = k; } }
      if (G.target) { label = `Choose the ${G.target.name} kite`; if (useTap) choose(G.target); }
    }
    if (P.pos.y > 11.5) once('roof', 'A spool, turning by itself. And a shadow with nobody in it.', 6);
    if (near) { label = 'Take the string'; if (useTap) { G.found = true; $('goal').hidden = true; G.state = 'reel'; G.reel = 0; G.cycle = 0; useHeld = false; $('meter').hidden = $('back').hidden = false; hint('Watch his shadow. Pull when he leans back, rest when he rests.', 8); } }
  } else if (G.state === 'reel') {
    G.cycle = (G.cycle + dt) % 4.2; G.pulling = G.cycle > 1.3 && G.cycle < 3.8;
    if (useHeld) G.reel += dt * (G.pulling ? 0.17 : -0.2); else if (!G.pulling) G.reel -= dt * 0.004;
    G.reel = clamp(G.reel, 0, 1); label = 'Hold to pull';
    $('cue').textContent = G.pulling ? 'Pull' : useHeld ? 'Too hard. Give it line' : 'Rest'; $('bar').style.width = G.reel * 100 + '%';
    $('bar').style.background = !G.pulling && useHeld ? '#e2553f' : '#4aa5ee';
    if ((keys.has('KeyS') || stick.y > 0.8) && !useHeld) letGo();
    if (G.reel >= 1) { G.state = 'gift'; G.gift = 0; $('meter').hidden = $('back').hidden = true; sound.chime(); }
  } else if (G.state === 'gift') {
    G.gift += dt;
    if (G.gift > 1.4) once('gift', 'There it is. The blue kite has its shadow back.', 5);
    if (G.gift > 5.2) { G.state = 'home'; G.gave = true; G.boyS = 0; goal('Follow him home'); hint('He is running home. Walk back down.', 6); }
  } else if (G.state === 'home') {
    if (onTerrace() && !G.final) once('five', 'Look at the wall. Five.', 6);
    if (G.boyS >= pathLen && P.pos.distanceTo(DOOR) < 2.6) { label = G.final ? 'Go in together' : 'Look inside'; if (useTap) finish(G.ch); }
  }
  if (G.final && !label) { label = Street.prompt(); if (G.state === 'street') return; }
  action(label || T.prompt(input)); useTap = false;
}
const ENDINGS = [
  ['Five kites.', 'Five shadows.', 'The sandals are gone from the step, and somebody has lit the lamp.', 'Next: Shadows that stayed'],
  ['One kite,', 'four gifts.', 'Bamboo, paste, string and paper. All it needs now is wind.', 'Next: The sixth kite'],
  ['Everybody', 'is home.', 'They were never really gone. Somebody just had to look.', 'Walk it again'],
];
function finish(n, custom) {
  const [a, b, text, next] = custom || ENDINGS[n - 1]; $('end1').textContent = a; $('end2').textContent = b; $('endText').textContent = text; $('again').textContent = next; $('credit').hidden = n < 3; $('onward').hidden = !(n === 3 && G.final); if (n < 4) progress.ch = n % 3 + 1; save();
  G.state = 'end'; $('won').replaceChildren(); $('goal').hidden = true; sound.chime(); $('end').hidden = false; requestAnimationFrame(() => { $('end').style.opacity = 1; $($('onward').hidden ? 'again' : 'onward').focus(); }); $('hint').style.opacity = 0; }

/* the boy's run home */
const legs = HOME.slice(1).map((p, i) => p.distanceTo(HOME[i])), pathLen = legs.reduce((a, b) => a + b);
function pathAt(s, out) { let i = 0; while (i < legs.length - 1 && s > legs[i]) s -= legs[i++]; return out.lerpVectors(HOME[i], HOME[i + 1], clamp(s / legs[i], 0, 1)); }
const tmp = v3(), tmp2 = v3(), hand = v3();

function updateBoy(dt, t) {
  const who = G.final ? C.folk.kid : boy, b = who.root; let pose = { holding: true, pull: G.state === 'reel' ? (G.pulling ? 1 : -0.35) : 0.15 + Math.sin(t) * 0.15 };
  if (G.state === 'home' || G.state === 'end') {
    pathAt(G.boyS, tmp); const gap = Math.hypot(tmp.x - P.pos.x, tmp.z - P.pos.z) + (tmp.y ? 0 : Math.abs(b.position.y - P.pos.y));
    if (G.linger > 0) G.linger -= dt;
    const want = G.linger > 0 ? 0 : gap < 5.5 ? 4.6 : gap < 8 ? 2.6 : 0; G.boySpeed = damp(G.boySpeed, want, 5, dt); G.boyS = Math.min(pathLen, G.boyS + G.boySpeed * dt);
    pathAt(G.boyS, tmp); pathAt(Math.min(pathLen, G.boyS + 0.5), tmp2);
    const y = groundAt(tmp.x, tmp.z, b.position.y); b.position.set(tmp.x, y === null ? b.position.y : damp(b.position.y, y, 14, dt), tmp.z);
    const waiting = G.boySpeed < 0.3; const dx = waiting ? P.pos.x - tmp.x : tmp2.x - tmp.x, dz = waiting ? P.pos.z - tmp.z : tmp2.z - tmp.z;
    if (Math.hypot(dx, dz) > 0.01) { let d = Math.atan2(dx, dz) - b.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); b.rotation.y += d * Math.min(1, dt * 9); }
    pose = { speed: G.boySpeed, wave: waiting && G.boyS < pathLen ? 1 : 0 };
    if (G.final) { if (G.boyS >= pathLen) { G.doorOpen = 1; pose.wave = 1; } }
    else if (G.boyS >= pathLen) { if (b.visible) { sound.chime(); hint('The lamp is lit behind the blue door.', 6); } b.visible = false; world.sandals.visible = false; G.doorOpen = 1; }
  }
  who.animate(dt, t, pose);
  if (b.visible) {
    b.updateWorldMatrix(true, true);
    if (pose.holding) { who.arms[0].el.localToWorld(hand.set(0, -0.28, 0.06)); who.arms[1].el.localToWorld(tmp.set(0, -0.28, 0.06)); spoolWorld.lerpVectors(hand, tmp, 0.5); }
    else who.arms[0].el.localToWorld(spoolWorld.set(0, -0.3, 0.05));
    spool.rotation.set(spool.rotation.x + dt * (G.state === 'reel' && useHeld && G.pulling ? 9 : 1.6 + G.boySpeed), b.rotation.y, 0, 'YXZ');
  } else { spoolWorld.set(1.72, 0.27, -5.35); spool.rotation.set(0, 0.5, 0); } // left leaning by the step
  spool.position.copy(spoolWorld);
}

const place = (mesh, u, v, roll) => { mesh.position.copy(SKY).addScaledVector(ACROSS, u * 4.7); mesh.position.y += v * 5.2; face(mesh, roll); };
const face = (mesh, roll) => { mesh.lookAt(camera.position.x * 0.35 + 2, 9, camera.position.z * 0.35 - 28); mesh.rotateZ(roll); mesh.rotateX(-0.12); };
const wallZ = u => G.final ? WALL_Z - (u - 0.5) * 1.62 : WALL_Z - u * 1.95; // six shadows sit closer together than five

function updateKites(dt, t) {
  const own = G.ch === 1 || G.final, day = moodNow.night < 0.9; // own: the blue string belongs to the boy
  for (const k of kites) {
    const [u, v] = k.slot, i = k.i, du = Math.sin(t * 0.42 + i * 1.9) * 0.3 + Math.sin(t * 1.1 + i) * 0.07, dv = Math.sin(t * 0.55 + i * 2.6) * 0.28 + Math.sin(t * 1.4 + i * 3) * 0.05, roll = Math.sin(t * 0.9 + i * 1.7) * 0.28;
    k.pos.copy(SKY).addScaledVector(ACROSS, (u + du) * 4.7); k.pos.y += (v + dv) * 5.2;
    if (k === blue) {
      let p = G.reel; if (G.state === 'walk') { G.reel = Math.max(0, G.reel - dt * 0.35); p = G.reel; }
      if (G.state === 'gift') { const g = clamp(G.gift / 5.2, 0, 1); p = 1 - Math.max(0, g - 0.6) / 0.4; } else if (G.gave) { p = 0; G.reel = 0; }
      p = p * p * (3 - 2 * p);
      // on the roof the kite flies close to the hand, about 12 m out and 5 m when hauled in
      k.near = damp(k.near || 0, own && P.pos.y > 11.2 && G.state !== 'home' && G.state !== 'end' ? 1 : 0, 1.6, dt);
      tmp.set(lerp(-3.4, 3, p) + Math.sin(t * 1.1) * 0.45, lerp(17.4, 15.1, p) + Math.sin(t * 1.7) * 0.3, -59 + Math.cos(t * 0.8) * 0.4);
      k.pos.lerp(tmp, k.near);
      grip = damp(grip, G.state === 'reel' ? 1 : 0, 6, dt);
      hero.arms[0].el.localToWorld(hand.set(0, -0.25, 0.03)); hero.arms[1].el.localToWorld(tmp2.set(0, -0.25, 0.03)); hand.lerp(tmp2, 0.5).lerp(spoolWorld, 1 - grip);
      if (!own) hand.set(-28, -6, -44);
      slack.visible = grip > 0.05; if (slack.visible) slack.set(spoolWorld, hand, 0.04, 1.9);
    }
    k.mesh.position.copy(k.pos); face(k.mesh, roll);
    k.tails.forEach((q, n) => { q.rotation.z = Math.sin(t * 6 + n * 2 + i) * 0.5; });
    k.pulse = Math.max(0, k.pulse - dt * 0.4);
    k.shadow.visible = day && (k !== blue || G.gave || !own); k.shadow.position.set(2.955, WALL_Y + (v + dv) * 1.2, wallZ(u + du));
    k.shadow.rotation.z = roll; k.shadow.scale.setScalar((G.final ? 0.88 : 1) + Math.sin(k.pulse * 16) * 0.18 * k.pulse); k.shadow.material.opacity = 0.78 + k.pulse * 0.22;
    strings[i].set(k === blue ? hand : ENDS[i], k.pos, k === blue ? lerp(lerp(2.2, 0.9, k.near), 0.08, G.state === 'reel' && useHeld ? 1 : 0.3) : 2.5, k === blue ? (G.found ? 1.9 : 1.2) : 0.8);
  }
  strings[4].material.uniforms.glint.value = damp(strings[4].material.uniforms.glint.value, G.found ? 1 : 0, 2, dt);
  if (rayT > 0 && ray.visible) { rayT -= dt; ray.set(rayKite.pos, rayKite.shadow.position, 0, 1.6); ray.material.uniforms.o.value = Math.min(0.8, rayT); if (rayT <= 0) ray.visible = false; }
  // during the gift the shadow arrives first on the roof itself
  roofShadow.visible = G.state === 'gift' && G.gift > 1;
  if (roofShadow.visible) { const g = (G.gift - 1) / 4.2; roofShadow.position.set(lerp(6.6, 11.6, g), 12.05, -56.6 + Math.sin(g * 5) * 1.1); roofShadow.rotation.z = Math.sin(t * 2) * 0.3; roofShadow.material.opacity = 0.8 * Math.min(1, g * 5, (1 - g) * 4); }
}

/* ---------- player and camera ---------- */
function movePlayer(dt) {
  let x = keys.has('KeyD') - keys.has('KeyA') + stick.x;
  let y = keys.has('KeyW') - keys.has('KeyS') - stick.y;
  if (!MOVING.includes(G.state)) x = y = 0;
  const l = Math.hypot(x, y), m = Math.min(l, 1), run = keys.has('ShiftLeft') || keys.has('ShiftRight') || (touch && l > 0.95), max = (run ? 5 : 3) * (P.boost ? 1.35 : 1);
  const s = Math.sin(cam.yaw), c = Math.cos(cam.yaw), wx = l ? ((x * c - y * s) / l) * m * max : 0, wz = l ? ((-x * s - y * c) / l) * m * max : 0;
  P.vx = damp(P.vx, wx, 12, dt); P.vz = damp(P.vz, wz, 12, dt);
  const nx = P.pos.x + P.vx * dt, nz = P.pos.z + P.vz * dt, ox = P.pos.x, oz = P.pos.z;
  if (canStand(nx, nz, P.pos.y)) { P.pos.x = nx; P.pos.z = nz; } else if (canStand(nx, P.pos.z, P.pos.y)) { P.pos.x = nx; P.vz = 0; } else if (canStand(P.pos.x, nz, P.pos.y)) { P.pos.z = nz; P.vx = 0; } else P.vx = P.vz = 0;
  P.pos.y = damp(P.pos.y, groundAt(P.pos.x, P.pos.z, P.pos.y), 18, dt);
  P.speed = Math.hypot(P.pos.x - ox, P.pos.z - oz) / dt;
  if (l > 0.1) { let d = Math.atan2(wx, wz) - P.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); P.yaw += d * Math.min(1, dt * 11); }
  P.stride += P.speed * dt; if (P.stride > 0.95) { P.stride = 0; if (!P.hop) { sound.step(); if (run && P.speed > 4) T.burst(tmp.copy(P.pos).setY(P.pos.y + 0.05), '#e6cfa8', 3, 0.7); } }
  const ax = keys.has('ArrowRight') - keys.has('ArrowLeft'), ay = keys.has('ArrowUp') - keys.has('ArrowDown');
  if (ax || ay) { cam.yaw -= ax * dt * 1.9; cam.pitch = clamp(cam.pitch - ay * dt * 1.2, -0.75, 0.9); cam.idle = 0; }
  // ease the camera in behind the walker unless the player is steering it
  cam.idle += dt;
  if (cam.idle > 1.6 && P.speed > 1 && y > 0.2) { let d = P.yaw + Math.PI - cam.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); cam.yaw += d * Math.min(1, dt * 1.5); cam.pitch = damp(cam.pitch, 0.05, 0.8, dt); }
}
const REEL = [[[14.6, 16.4, -53.3], [1.6, 12.7, -58.4]], [[15.6, 17.2, -53.3], [1.6, 12.7, -58.4]]], SKYSHOT = [[[13.8, 14.3, -56.6], [-7, 18.6, -58.4]], [[13.8, 14.8, -57.6], [-7, 17.6, -58.4]]], SHOP = [[[-2.1, 1.75, -12.6], [2.4, 1.6, -13.8]], [[-2.1, 1.75, -13.4], [2.4, 1.1, -13.7]]];
const SHOTS = { reel: REEL, gift: REEL, fly: SKYSHOT, bloom: SKYSHOT, duel: SKYSHOT, make: SHOP, get street() { return Street.shot; }, get talk() { return Folk.shot; }, get bake() { return Folk.shot; }, get feast() { return Folk.shot; }, get end() { return G.ch === 8 ? Folk.shot : null; } };
const rayc = new THREE.Ray(), want = v3(), look = v3(), dir = v3(), hit = v3();
function moveCamera(dt) {
  const portrait = camera.aspect < 1, shot = SHOTS[G.state]; if (shot) cam.shot = shot[portrait ? 1 : 0]; const cinema = !!shot; cam.blend = damp(cam.blend, cinema ? 1 : 0, 2.6, dt);
  const cp = Math.cos(cam.pitch), side = lerp(0.38, 0.62, clamp(-cam.pitch * 2, 0, 1)); look.set(P.pos.x + Math.cos(cam.yaw) * side, P.pos.y + 1.42, P.pos.z - Math.sin(cam.yaw) * side);
  dir.set(Math.sin(cam.yaw) * cp, Math.sin(cam.pitch), Math.cos(cam.yaw) * cp);
  let dist = 4.5; rayc.set(look, dir);
  for (const b of WALLS) if (!b.containsPoint(look) && rayc.intersectBox(b, hit)) dist = Math.min(dist, Math.max(0.7, look.distanceTo(hit) - 0.25));
  if (dir.y < 0) dist = Math.min(dist, Math.max(1.3, 1.07 / -dir.y)); // looking up: come closer instead of sinking into the ground
  cam.dist = dist < cam.dist ? dist : damp(cam.dist, dist, 4, dt);
  want.copy(look).addScaledVector(dir, cam.dist);
  for (let k = 0; k < 2; k++) { const g = groundAt(want.x, want.z); if (g !== null && Math.abs(g - P.pos.y) < 5) want.y = Math.max(want.y, g + (g > P.pos.y + 0.3 ? 1.75 : 0.35)); }
  if (P.pos.z > -30 && P.pos.y < 5.2) want.x = Math.min(want.x, 1.9); // doors and shelves stick out of the lane walls
  look.addScaledVector(dir, want.y > look.y + dir.y * cam.dist + 0.1 ? -1.5 : -6);
  if (cam.blend > 0.001) { want.lerp(tmp.set(...cam.shot[0]), cam.blend); look.lerp(tmp.set(...cam.shot[1]), cam.blend); }
  const base = portrait ? 66 : 50, fov = base + (MOVING.includes(G.state) ? clamp((P.speed - 3.2) * 2.6, 0, 8) : 0) - G.punch * 9; // running widens the view a little
  if (Math.abs(camera.fov - fov) > 0.02) { camera.fov = damp(camera.fov, fov, 5, dt); camera.updateProjectionMatrix(); }
  camera.position.copy(want); camera.lookAt(look);
}
function titleCamera(t) { camera.position.set(0.75 + Math.sin(t * 0.2) * 0.12, 1.5, 11 - Math.sin(t * 0.13) * 0.2); camera.lookAt(-1.3, 3.1, -10); }

const lx = v3(), ly = v3(), focus = v3();
lx.crossVectors(v3(0, 1, 0), SUN).normalize(); ly.crossVectors(SUN, lx);
function moveSun() { // snap to whole shadow texels so edges do not crawl while walking
  focus.copy(P.pos); focus.x += -Math.sin(cam.yaw) * 9; focus.z += -Math.cos(cam.yaw) * 9; const q = 54 / sun.shadow.mapSize.x, a = focus.dot(lx), b = focus.dot(ly);
  focus.addScaledVector(lx, Math.round(a / q) * q - a).addScaledVector(ly, Math.round(b / q) * q - b);
  sun.target.position.copy(focus); sun.position.copy(focus).addScaledVector(SUN, 75);
}

/* ---------- frame ---------- */
let turned = Math.PI, lean = 0, squash = 0, wasUp = false;
export function step(dt) {
  G.t += dt; const t = (time.value = G.t);
  if (G.state !== 'title') { mystery(dt); movePlayer(dt); }
  T.update(dt, t); Street.update(dt, t); Folk.update(dt, t); Nature.update(dt, t); X.update(dt, t); Run.update(dt, t); hero.root.position.copy(P.pos); hero.root.position.y += P.hop;
  const stand = ON_ROOF.includes(G.state);
  if (stand) { // stand beside him, hands on the same string
    P.pos.x = damp(P.pos.x, 7.75, 5, dt); P.pos.z = damp(P.pos.z, -58.2, 5, dt); P.yaw = damp(P.yaw, Math.round((P.yaw - ROOF_YAW) / (2 * Math.PI)) * 2 * Math.PI + ROOF_YAW, 6, dt);
  }
  hero.root.rotation.y = P.yaw; { const d = Math.atan2(Math.sin(P.yaw - turned), Math.cos(P.yaw - turned)) / dt; turned = P.yaw; lean = damp(lean, clamp(-d * P.speed * 0.016, -0.16, 0.16), 8, dt); hero.root.rotation.z = lean; const air = P.hop > 0; if (wasUp && !air) squash = 1; wasUp = air; squash = Math.max(0, squash - dt * 5); hero.root.scale.set(1 + squash * 0.07, 1 - squash * 0.12 + (air ? clamp(P.vh, 0, 4) * 0.012 : 0), 1 + squash * 0.07); } // she leans into turns, stretches on the way up and gives on landing
  hero.animate(dt, t, { speed: G.state === 'title' ? 0 : P.speed * (stand ? 0 : 1), sit: G.ch === 8 && (G.state === 'feast' || G.state === 'end') ? 2 : 0, smile: G.ch === 8 && G.state === 'end', holding: Folk.carry || G.state === 'glide' || G.state === 'reel' || G.state === 'fly' || G.state === 'bloom' || G.state === 'duel' || (G.state === 'task' && useHeld), pull: useHeld ? 1 : 0 });
  if (G.ch === 1 || G.final) updateBoy(dt, t);
  C.people(dt, t);
  G.punch = Math.max(0, G.punch - dt * 1.6);
  if (!Fly.view(dt, t)) { if (G.state === 'title') titleCamera(t); else moveCamera(dt); }
  camera.updateMatrixWorld(); updateKites(dt, t); C.kite(dt, t); world.birds(t); moveSun(); Roof.update(t);
  if (P.pos.y > 11.5 && MOVING.includes(G.state) && (progress.trophies.length || progress.fest)) once('myroof', `Your roof. ${progress.trophies.length ? `${progress.trophies.length} festival ${progress.trophies.length === 1 ? 'kite hangs' : 'kites hang'} on the line.` : 'A lantern for every rival you beat.'}`, 5);
  const open = G.doorOpen; world.door.forEach((d, i) => { const s = i ? 1 : -1; d.rotation.y = damp(d.rotation.y, -Math.PI / 2 + s * -1.15 * open, 2.5, dt); });
  if (G.hintT > 0 && (G.hintT -= dt) <= 0) $('hint').style.opacity = 0;
  if (touch) $('hop').hidden = !MOVING.includes(G.state);
  document.body.classList.toggle('film', ['gift', 'bloom'].includes(G.state) || (G.state === 'glide' && Fly.over > 0));
  const r = $('ring'); r.hidden = !G.target; if (G.target) { const s = screen(G.target.pos); r.style.transform = `translate(${s.x}px,${s.y}px)`; }
  sound.update(0.35 + Math.sin(t * 0.5) * 0.25 + (P.pos.y > 4 ? 0.2 : 0), G.state === 'reel' && useHeld ? (G.pulling ? 0.7 : 1) : 0, G.gave || G.ch === 3 || G.ch === 6);
}
export const draw = () => { renderer.render(scene, camera); Light.draw(); };

let last = 0, slow = 0, frames = 0;
function loop(now) {
  requestAnimationFrame(loop);
  const raw = (now - last) / 1000; last = now; if (raw <= 0) return;
  if (X.paused()) X.frame(); else { const slow = G.slow > 0 && !calm; G.slow -= raw; step(Math.min(raw, 0.05) * (slow ? 0.28 : 1)); } draw();
  // drop resolution if the machine cannot hold about 40 fps
  if (raw < 0.2) { slow += raw; if (++frames === 90) { if (slow / 90 > 0.025 && dpr <= 1 && Light.on) Light.on = false; else if (slow / 90 > 0.025 && dpr > 0.75) { dpr = Math.max(0.75, dpr - 0.25); renderer.setPixelRatio(dpr); resize(); } slow = frames = 0; } }
}
const input = { keys, stick, get tap() { return useTap; }, poke() { useTap = true; }, get held() { return useHeld; }, clear() { useTap = useHeld = false; } };
for (const k of ['runBest', 'runCaught']) if (!(Number.isInteger(progress[k]) && progress[k] >= 0)) progress[k] = 0;
if (!Array.isArray(progress.stickers)) progress.stickers = []; if (!(Number.isInteger(progress.flutters) && progress.flutters >= 0)) progress.flutters = 0;
if (typeof progress.art !== 'string' || !progress.art.startsWith('data:image/png;base64,')) progress.art = ''; progress.useArt = progress.useArt === true && !!progress.art;
if (!Array.isArray(progress.marbles)) progress.marbles = []; progress.marbles = progress.marbles.filter(i => Number.isInteger(i) && i >= 0 && i < 24);
progress.cat = progress.cat === true; if (!(Number.isInteger(progress.best) && progress.best >= 0)) progress.best = 0;
if (!(Number.isInteger(progress.fest) && progress.fest >= 0 && progress.fest <= 5)) progress.fest = 0;
progress.trophies = Array.isArray(progress.trophies) ? [...new Set(progress.trophies.filter(i => Number.isInteger(i) && i >= 0 && i < 5))].sort() : [];
if (typeof progress.daily !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(progress.daily)) progress.daily = ''; progress.v = 2;
if (!(Number.isInteger(progress.glow) && progress.glow >= 0 && progress.glow <= 30)) progress.glow = 0;
progress.games = [0, 1, 2].map(i => Number.isInteger(progress.games?.[i]) && progress.games[i] >= 0 ? progress.games[i] : 0);
progress.said = [0, 1].map(i => progress.said?.[i] === true);
progress.guests = Array.isArray(progress.guests) ? [...new Set(progress.guests.filter(id => GUESTS.includes(id)))] : [];
progress.names = Array.isArray(progress.names) ? [...new Set(progress.names.filter(i => Number.isInteger(i) && i >= 0 && i < 30))] : [];
const T = makePlay({ scene, G, P, hint, once, sound, $, progress, save: () => save(), moving: () => MOVING.includes(G.state) });
const grip2 = v3(), C = makeChapters({
  fx: T, progress, snapCamera: () => { cam.blend = 1; }, hand: () => hero.arms[0].el.localToWorld(grip2.set(0, -0.25, 0.03)),
  scene, camera, world, G, P, hint, once, boy, spool, hero, kites, sound, $, makeString, finish, touch, ROOF, ROOF_YAW, place, wallZ, save: () => save(),
  startFinal: () => fade(() => reset(3, true)), input, cheer: () => sound.cheer(), onDuelEnd: dailyBattleEnd,
});
for (const [k, max] of [['paper', C.PAPERS.length], ['mark', C.MARKS.length]]) if (Number.isInteger(progress[k]) && progress[k] >= 0 && progress[k] < max) C.design[k] = progress[k];
if (![1, 2, 3].includes(progress.ch)) progress.ch = 1;
showTitle();
const Run = makeRunning({ scene, camera, G, P, hint, sound, $, T, progress, save: () => save(), finish, FEST: C.FEST, seeded });
const Roof = makeRooftop({ scene, progress, FEST: C.FEST });
const Fly = makeGlide({ scene, camera, G, P, C, T, input, hint, sound, $, progress, save: () => save(), finish, world, makeString, setMood, touch, ROOF, calm });
const Street = makeStreet({ scene, G, P, T, hero, input, hint, sound, $, progress, save: () => save(), camera, makeString }), Nature = makeNature({ scene, world, P, G, T, sound });
const Folk = makeFolk({ scene, world, G, P, T, hero, input, hint, sound, $, progress, save: () => save(), finish, setMood, camera, touch, calm });
const X = makeExtras({ Folk: () => Folk, Fly: () => Fly, Run, scene, camera, renderer, draw, G, P, cam, once, hint, sound, $, progress, save: () => save(), T, C, MOVING, touch });
mood('day'); C.reset(1); boy.root.position.copy(ROOF); boy.root.rotation.y = ROOF_YAW; step(0.016); draw();
$('mono').hidden = true; $('title').hidden = false;
if (TEST) window.kite = { Folk, hero, Street, Nature, Light, Fly, toMenu, Roof, dailyFor, openFest, save, Run, X, C, T, progress, $, finish, G, P, cam, kites, keys, step, draw, reset, groundAt, canStand, renderer, camera, world, boy, use: v => { useHeld = v; if (v) useTap = true; }, pathLen };
else requestAnimationFrame(n => { last = n; loop(n + 16); });
