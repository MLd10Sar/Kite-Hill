import * as THREE from 'three';
import { BLOCKS, toon, kiteTex, glowTex, canvasTex, groundAt, canStand } from './world.js';
import { makePerson, ink } from './people.js';
import { KIDS } from './running.js';

const { clamp, damp, lerp, smoothstep } = THREE.MathUtils, v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), R = (a, b) => a + Math.random() * (b - a);
const CLOTH = { x: -4.3, z: -38 }, north = k => [-6.4 + k * 1.05, -36.88, Math.PI], south = k => [-6.4 + k * 1.05, -39.12, 0], YOU = north(4);
// id, name, look, voice, where they are, what they are doing, seat at the cloth, what they say once they are sitting
const CAST = [
  ['omid', 'Omid', { ...KIDS[0][1], scale: 0.8 }, 1.75, [0.9, 0, -4.6, 0.2], 'wave', north(3), 'You came up the hill for a kite. Look at it now.'],
  ['rahim', 'Rahim', { tunic: '#f6efe0', trim: '#c8402f', cap: '#fbf6ea', beard: '#4a3330', apron: '#fffaf0' }, 0.8, [3.2, 0, 0.2, -Math.PI / 2], 'bake', south(4), 'Eat, eat. Bread does not wait for conversation.'],
  ['sabur', 'Kaka Sabur', { tunic: '#b7794a', trim: '#6d3b2c', cap: '#c9b79c', beard: '#8d7a6c' }, 0.7, [-0.55, 0, -8.6, 1.2], 'search', south(3), 'I counted them again. Still five. Still perfect.'],
  ['nabi', 'Ustad Nabi', { tunic: '#8573b8', trim: '#4a3a78', cap: '#5a4438', beard: '#5b4034' }, 0.9, [1.45, 0, -15.8, -Math.PI / 2], 'kite', south(2), 'Nobody has asked me to mend anything for an hour. It is wonderful.'],
  ['gulnar', 'Khala Gulnar', { tunic: '#4f8f78', trim: '#e6bb58', scarf: '#f0dfba' }, 1.2, [-4.5, 5, -32.1, 0.8], 'pump', north(1), 'She put raisins in it. She always puts in raisins.'],
  ['rabia', 'Khala Rabia', { tunic: '#c8573a', trim: '#6b2036', scarf: '#bfe0dc', tool: 'broom' }, 1.3, [1.3, 5, -33.2, -1.2], 'sweep', north(0), 'The carrots are cut too thick. Do not tell her. It is delicious.'],
  ['murad', 'Baba Murad', { tunic: '#ece4d2', trim: '#9a8468', cap: '#8a6a4a', beard: '#f6f2ea', shawl: '#7a5a48', tool: 'stick' }, 0.6, [-2.2, 9.5, -66.2, 0.6], 'sit', [-7.4, -38, Math.PI / 2], 'Sit straight, and let the wind do the talking.'],
  ['nilab', 'Nilab', { ...KIDS[1][1], scale: 0.76 }, 1.9, [0.2, 9.9, -69.2, 0], 'swing', north(2), 'I only counted to thirty. Do not tell the others.'],
  ['zarif', 'Zarif', { ...KIDS[2][1], scale: 0.74 }, 1.85, [11.6, 12, -55.7, -2.2], 'hide', south(1), 'I was not caught. I arrived.'],
  ['pari', 'Pari', { ...KIDS[3][1], scale: 0.7 }, 2.05, [-11.25, 5, -30.55, 2.6], 'hide', south(0), 'I was behind that tree the whole time. The whole time!'],
];
export const GUESTS = CAST.slice(1).map(c => c[0]); // Omid is your helper and sits down last
// Zarif's way out: down from the roof, through the alley, and straight to the food
const ESCAPE = [[7.9, -56.7], [6, -56.7], [2.6, -56.7], [1.6, -55.2], [1.6, -42.5], [0.4, -40.6], [-1, -40.3]];
const TALE = [ // told on the way down from the garden; this is why the shadows stayed
  'That was a hard winter. We all moved down to the valley, every house on this hill.',
  'The boy would not leave his kite. So his father carried him down asleep.',
  'But his shadow would not let go of the string. We looked up and saw it, holding on by itself.',
  'I could not leave a child up there alone. So I left him my shadow, to keep the tea warm.',
  'Gulnar left hers at the pump. Little Nilab left hers on the swing. And we waited for somebody to look up.',
];
const HELP = {
  rahim: 'Rahim is at the bakery, right by where you came in. Follow the smell.', sabur: 'Kaka Sabur has lost something by his barrow. He is walking in circles.', nabi: 'Ustad Nabi is outside the kite shop. I do not think anybody asked him.',
  rabia: 'Khala Rabia is sweeping at the top of the steps. She sweeps harder when she is cross.', gulnar: 'Khala Gulnar is at the pump, on the terrace.', nilab: 'Nilab is on the swing, in the garden behind the white gate.', murad: 'Baba Murad sits by the pool in the garden. He walks slowly, so stay close to him.',
  pari: 'Pari always picks trees. Try the one on the terrace.', zarif: 'Zarif always goes up. Look on the roof. And run when he runs.',
};
const clothTex = () => canvasTex(1024, 234, g => {
  g.fillStyle = '#a82f38'; g.fillRect(0, 0, 1024, 234); g.fillStyle = '#f4e2bb'; g.fillRect(20, 20, 984, 194); g.fillStyle = '#b63a3f'; g.fillRect(32, 32, 960, 170);
  for (let x = 52, k = 0; x < 1000; x += 46, k++) for (const y of [48, 186]) { g.fillStyle = k % 2 ? '#f2c12e' : '#2f8f9d'; g.beginPath(); g.moveTo(x, y - 10); g.lineTo(x + 14, y); g.lineTo(x, y + 10); g.lineTo(x - 14, y); g.fill(); }
  g.strokeStyle = '#f4e2bb'; g.lineWidth = 4; for (let x = 90; x < 980; x += 140) { g.beginPath(); g.moveTo(x, 72); g.lineTo(x + 52, 117); g.lineTo(x, 162); g.lineTo(x - 52, 117); g.closePath(); g.stroke(); g.fillStyle = '#2f8f9d'; g.beginPath(); g.arc(x, 117, 15, 0, 7); g.fill(); }
});

/** Chapter four: everybody is home, and one supper needs all of them. */
export function makeFolk({ scene, world, G, P, T, hero, input, hint, sound, $, progress, save, finish, setMood, camera, touch, calm }) {
  const set = new THREE.Group(), S = { trail: [], base: 0 }; set.visible = false; scene.add(set);
  let folk = null, by = {}, props = null;
  const tmp = v3(), a = v3(), shot = [[[0, 0, 0], [0, 0, 0]], [[0, 0, 0], [0, 0, 0]]];
  const frame = (p, l, wide = 1.25) => { shot[0] = [p, l]; shot[1] = [p.map((v, i) => l[i] + (v - l[i]) * wide), l]; };

  /* ---------- made the first time the chapter opens, so the other chapters load no slower ---------- */
  function build() {
    folk = CAST.map(([id, name, look, pitch, at, job, seat, line]) => { const p = Object.assign(makePerson(look), { id, name, pitch, at, job, seat, line, scale: look.scale || 1, t: R(0, 9), block: { x: at[0], z: at[2], y: at[1], r: 0.4, off: true } }); BLOCKS.push(p.block); return p; });
    by = Object.fromEntries(folk.map(p => [p.id, p]));
    const solid = (geo, color, x, y, z, parent = set) => { const m = new THREE.Mesh(geo, toon({ color }, { paint: 0.06, rim: 0.4 })); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
    const disc = new THREE.CylinderGeometry(1, 1, 1, 18), ball = new THREE.SphereGeometry(1, 14, 10), { x: X, z: Z } = CLOTH;
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(5.7, 1.3), toon({ map: clothTex() }, { paint: 0.05 })); cloth.rotation.x = -Math.PI / 2; cloth.position.set(X, 5.025, Z); cloth.receiveShadow = true; set.add(cloth);
    const plate = new THREE.CylinderGeometry(0.15, 0.1, 0.03, 16); for (const [x, z, r] of [...CAST.map(c => c[6]), YOU]) { const m = solid(plate, '#4fa9b8', x + Math.sin(r) * 0.64, 5.045, z + Math.cos(r) * 0.64); solid(disc, '#fbf3e0', 0, 0.012, 0, m).scale.set(0.105, 0.014, 0.105); }
    // what each guest brings appears when they sit down
    const rice = solid(ball, '#f0c06a', X - 0.75, 5.27, Z), teapot = solid(ball, '#3f8fb0', X - 1.75, 5.2, Z); rice.scale.set(0.27, 0.12, 0.27); teapot.scale.set(0.17, 0.15, 0.17);
    const gift = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.8), toon({ map: kiteTex(2, false, { color: '#8a5bd0', mark: '#ffe9a8' }), alphaTest: 0.5, side: THREE.DoubleSide })); gift.position.set(-4.3, 6.2, -41.9); gift.castShadow = true; set.add(gift);
    const food = {
      rahim: [0, 1, 2, 3].map(k => { const n = solid(disc, k % 2 ? '#d99a44' : '#ecb868', X + 1.2 + k * 0.27, 5.05 + (k % 2) * 0.02, Z + (k % 2 ? 0.07 : -0.05)); n.scale.set(0.12, 0.028, 0.29); n.rotation.y = 0.25; n.add(new THREE.Mesh(disc, ink)); return n; }),
      sabur: [0, 1, 2, 3, 4].map(k => { const n = solid(ball, k % 2 ? '#c93a35' : '#d9503a', X + 0.45 + Math.cos(k * 1.57) * 0.12 * (k < 4), k < 4 ? 5.13 : 5.27, Z + Math.sin(k * 1.57) * 0.12 * (k < 4)); n.scale.setScalar(0.095); return n; }),
      gulnar: [solid(new THREE.CylinderGeometry(0.3, 0.24, 0.24, 20), '#c9803f', X - 0.75, 5.15, Z), rice], murad: [teapot, solid(new THREE.ConeGeometry(0.07, 0.12, 12), '#3f8fb0', X - 1.75, 5.38, Z)], nabi: [gift],
    };
    // ten paper lanterns on two strings over the cloth: one lights for every person who comes
    const bulbs = [], lineMat = new THREE.LineBasicMaterial({ color: 0x4a3a48 }), wire = (p, q, sag) => { const at = t => v3().lerpVectors(p, q, t).add(tmp.set(0, -sag * 4 * t * (1 - t), 0)); set.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 17 }, (_, k) => at(k / 16))), lineMat)); return at; };
    for (const [x, z] of [[-7.9, -36.1], [-7.9, -40.6], [-0.5, -40.9], [-0.5, -35.9]]) solid(new THREE.CylinderGeometry(0.035, 0.05, 2.9, 7), '#8f5b3e', x, 6.45, z);
    const across = [wire(v3(-7.9, 7.85, -36.1), v3(-0.5, 7.85, -40.9), 0.3), wire(v3(-7.9, 7.85, -40.6), v3(-0.5, 7.85, -35.9), 0.3)];
    CAST.forEach((_, k) => {
      const c = ['#f0962e', '#d9503a', '#f2c12e', '#36a5b5', '#d9648c'][k % 5], m = new THREE.Mesh(ball, new THREE.MeshBasicMaterial()), g = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
      m.scale.set(0.13, 0.17, 0.13); m.position.copy(across[k % 2]([0.12, 0.3, 0.62, 0.76, 0.9][k >> 1])); m.position.y -= 0.2; g.position.copy(m.position); set.add(m, g); bulbs.push({ m, g, on: 0, lit: 0, base: new THREE.Color(c) });
    });
    // paper flags from wall to wall
    const flags = [], cols = ['#e2463a', '#f2b632', '#36a5b5', '#8a5bd0', '#7fae4a', '#fff1d6'];
    for (const [p, q] of [[[-2.6, 3.9, 3.2], [2.4, 4.3, 1.4]], [[-2.6, 4, -5.2], [2.4, 3.6, -3.4]], [[-2.6, 4.1, -11.2], [2.4, 4.7, -12.6]], [[-2.7, 6.4, -20], [2.4, 7, -18.6]], [[0.7, 11.4, -46], [3, 11.8, -45]]]) { const w = wire(v3(...p), v3(...q), 0.22); for (let k = 1; k < 13; k++) flags.push([w(k / 13), Math.atan2(-(q[2] - p[2]), q[0] - p[0])]); }
    const fm = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.24, 0.3, 1, 2).translate(0, -0.15, 0), toon({ side: THREE.DoubleSide }, { wind: '.1*(1.-uv.y)', paint: 0 }), flags.length), o = new THREE.Object3D(); fm.castShadow = true; fm.frustumCulled = false; set.add(fm);
    flags.forEach(([p, r], k) => { o.position.copy(p); o.rotation.y = r; o.updateMatrix(); fm.setMatrixAt(k, o.matrix); fm.setColorAt(k, new THREE.Color(cols[k % cols.length])); });
    // the famous pot, a loaf for the oven, and the kite in the kite maker's hands
    const pot = new THREE.Group(); scene.add(pot); for (const m of [solid(new THREE.CylinderGeometry(0.19, 0.15, 0.2, 18), '#c9803f', 0, 0, 0, pot), solid(new THREE.CylinderGeometry(0.08, 0.2, 0.05, 18), '#d9974f', 0, 0.12, 0, pot)]) m.add(new THREE.Mesh(m.geometry, ink));
    const loaf = solid(disc, '#f6e3bd', 3.3, 1.3, -1.6); loaf.scale.set(0.17, 0.03, 0.3);
    const inHand = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62), toon({ map: kiteTex(3), alphaTest: 0.5, side: THREE.DoubleSide })); inHand.position.set(0, 1.12, 0.36); inHand.rotation.x = -0.5; by.nabi.body.add(inHand);
    const blocks = [-6.3, -5, -3.7, -2.4].map(x => ({ x, z: Z, y: 5, r: 0.8, off: true })); BLOCKS.push(...blocks);
    // shortcut: the supper light is a lamp borrowed from chapter three, so the number of lights stays small
    const light = world.lamps[2].light; props = { food, bulbs, pot, loaf, inHand, blocks, light, home: light.position.clone() };
  }

  /* ---------- talking: one card at a time, spoken in the speaker's own pitch ---------- */
  let script = null, line = null, typed = 0, read = 0, after = null, picked = null;
  $('say').addEventListener('pointerdown', e => { if (e.target.tagName !== 'BUTTON') input.poke(); });
  /** script: [who, text, choices] or a function to run in between. choices: [label, more script]. */
  function talk(list, then, state = 'talk') { G.state = state; script = [...list]; after = then; input.clear(); next(); }
  function next() {
    line = script.shift(); picked = null; read = typed = 0;
    if (typeof line === 'function') { line(); return next(); }
    if (!line) { const f = after; $('say').hidden = true; script = after = null; if (G.state === 'talk') G.state = 'supper'; f?.(); return; }
    const [id, text, choices = []] = line, who = S.speaker = by[id]; $('say').hidden = false; $('sayName').textContent = who.name; $('sayRead').textContent = `${who.name}: ${text}`;
    $('sayPick').replaceChildren(...choices.map(([label, more]) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'go'; b.textContent = label; b.hidden = true; b.onclick = () => { picked = more; }; return b; }));
    if (G.state === 'talk') closeUp(who); show(); sound.voice(who.pitch);
  }
  const show = () => { const t = line[1], n = Math.floor(typed); $('sayText').textContent = t.slice(0, n); $('sayRest').textContent = t.slice(n); }; // the rest is there but clear, so the card never changes size
  /** Look over the player's shoulder at whoever is speaking, from a side with ground under it. */
  function closeUp(who) {
    const p = who.root.getWorldPosition(a), d = tmp.set(P.pos.x - p.x, 0, P.pos.z - p.z), l = d.length() || 1, h = who.job === 'swing' ? 0.95 : 1.45 * who.scale - (who.sitting ? 0.6 : 0); d.divideScalar(l);
    const at = s => [P.pos.x + d.x * 1.15 - d.z * 1.05 * s, P.pos.y + 1.6, P.pos.z + d.z * 1.15 + d.x * 1.05 * s], cam = [1, -1].map(at).find(q => groundAt(q[0], q[2], P.pos.y) !== null) || at(0);
    frame(cam, [p.x + d.x * 0.15, p.y + h - 0.42, p.z + d.z * 0.15], 1.12);
  }
  function speak(dt, auto) {
    const t = line[1], was = Math.floor(typed), pick = [...$('sayPick').children]; typed = Math.min(t.length, typed + dt * 42);
    if (Math.floor(typed) !== was && Math.floor(typed / 6) !== Math.floor(was / 6) && typed < t.length) sound.voice(S.speaker.pitch);
    if (input.tap && typed < t.length) typed = t.length; else if ((input.tap && !pick.length) || (auto && read > 1.6 + t.length * 0.035)) { next(); return 'Go on'; }
    show(); const done = typed >= t.length; if (done) read += dt;
    if (pick.length && done) { if (pick[0].hidden) { for (const b of pick) b.hidden = false; pick[0].focus(); } if (picked) { script.unshift(...picked); $('c').focus(); next(); } return null; }
    return 'Go on';
  }

  /* ---------- the guest list ---------- */
  const count = m => folk.filter(p => p.mode === m).length, seated = () => count('sat'), left = () => folk.filter(p => p.id !== 'omid' && !['sat', 'going', 'train'].includes(p.mode));
  function list() {
    const rows = !S.met ? ['A place for everyone', 'Talk to the boy at the blue door'] : [`At the cloth: ${seated()} of ${GUESTS.length + 1}`, count('train') > 1 && 'Lead them to the terrace', S.poms && `Pomegranates ${5 - S.poms} of 5`, S.quarrel === 4 && 'Carry the pot to Khala Rabia', left().length && `Still to come: ${left().length}`].filter(Boolean);
    $('goal').hidden = false; $('goal').replaceChildren(...rows.map(t => { const s = document.createElement('span'); s.textContent = t; return s; }));
  }
  const follow = p => { p.mode = 'train'; p.sitting = false; p.block.off = true; p.s = -1; };
  function join(...ids) {
    for (const p of ids.map(id => by[id])) { if (p.root.parent !== scene) scene.attach(p.root); p.root.rotation.set(0, p.root.rotation.y, 0); follow(p); T.burst(tmp.copy(p.root.position).setY(p.root.position.y + 1.4), '#ffd98a', 14, 1.6); }
    sound.tone(count('train') + seated()); S.idle = 0; list();
  }
  function sit(p, quiet) {
    p.mode = 'sat'; p.sitting = true; p.block.off = true; if (p.root.parent !== scene) scene.add(p.root); p.root.position.set(p.seat[0], 5, p.seat[1]); p.root.rotation.set(0, p.seat[2], 0); for (const m of props.food[p.id] || []) m.visible = true;
    const n = seated(); props.bulbs[n - 1].on = 1; if (quiet) return;
    sound.tone(n + 1); T.burst(tmp.set(p.seat[0], 6.3, p.seat[1]), '#ffd98a', 12, 1.4); list();
    if (p.id === 'omid') return hint('One place is still empty.', 8);
    progress.guests = folk.filter(q => q.mode === 'sat').map(q => q.id); progress.said = [S.lied, S.caught]; save(); // the supper remembers both
    if (n === GUESTS.length) go(by.omid); else if (n === 1) hint(`${p.name} is the first. A lantern lights for everyone who sits down.`, 6);
  }

  /* ---------- what each person needs before they will come ---------- */
  const POT = [['gulnar', 'Here. Take it to her. Use both hands.'], () => { props.pot.visible = true; sound.sparkle(); }];
  const potTaken = () => { S.quarrel = 4; hint('It is heavier than it should be. Carry it to Khala Rabia.', 6); list(); };
  const MEET = {
    omid: () => talk(S.met ? [['omid', S.slow ? 'Baba Murad is waiting for us. We went too fast.' : left().length ? HELP[left()[0].id] : 'That is everybody. Come on, before Zarif eats it all.']] : [
      ['omid', 'It is you! You are the one who held the string.'],
      ['omid', 'You never asked my name. It is Omid. It means hope.'],
      ['omid', 'I put a cloth out on the terrace. I want the whole hill at one supper. We have not done that since the winter.'],
      ['omid', 'But everybody has a reason not to come. Will you help me fetch them?'],
    ], () => { if (S.met) return; S.met = true; follow(by.omid); list(); hint('Omid walks with you. Stand still and ask him when you are stuck.', 7); }),
    rahim: () => talk(S.baked ? [['rahim', 'Ready? Watch the colour. Gold, never brown.']] : [['rahim', 'Supper? But I have four loaves in the oven, and nobody else to watch them.'], ['rahim', 'You have quick eyes. Pull each one out when it turns gold.']], startBake),
    sabur: () => S.gotPoms ? talk([['sabur', 'One, two, three, four, five. Not a bruise on them. You have gentle feet.'], ['sabur', 'Lead the way. I will carry these inside my shirt.']], () => { S.gotPoms = false; join('sabur'); })
      : S.poms ? talk([['sabur', `${S.poms} still missing. Walk up to them gently. If you run, they run.`]])
      : talk([['sabur', 'I picked my five best for tonight. I looked up at a kite for one second, and they all rolled off!'], ['sabur', 'Can you catch them? Walk, do not run. A pomegranate knows when it is being chased.']], () => {
        S.poms = 5; S.rollT = 1.5; T.poms.forEach((q, k) => { const s = k % 2 ? -1 : 1; q.on = q.mesh.visible = true; q.life = 1e9; q.mesh.scale.setScalar(1); q.p.set(0.4 + k * 0.1, 0.4, -8.4 + s); q.v.set(R(-0.5, 0.5), 1, s * (2.2 + k * 1.05)); q.spin = R(-0.4, 0.4); }); sound.kick(); list();
      }),
    nabi: () => talk([['nabi', 'I closed the shop at noon. Then I swept it. Then I swept it three more times.'], ['nabi', 'I heard there was a supper. I thought, if they want me, somebody will ask.', [
      ['Please come. We want you there.', [['nabi', 'Well. Well! I had better bring a kite, then.']]], ['Omid saved you a place.', [['nabi', 'He did? With a plate and everything? Then I am already late.']]]]]], () => join('nabi')),
    rabia: () => {
      if (S.quarrel === 4) return talk([['rabia', 'My pot! And polished. I can see my face in it.'], () => { props.pot.visible = false; sound.chime(); }, ['rabia', 'It is heavy. Wait… there is rice in it. Seven years, and she gives it back full.'], ['rabia', 'Gulnar! What are you standing there for? It will get cold!']], () => { S.quarrel = 5; join('rabia', 'gulnar'); });
      if (S.quarrel === 2) return talk([['rabia', 'What did she say? Did she say sorry?', [['She carried water to your door all winter.', [['rabia', 'That was her? I thought it was my nephew. I even thanked him for it. He said nothing, the donkey.'], ['rabia', 'Tell her… tell her I did not know.']]]]]], () => { S.quarrel = 3; hint('Take that back to Khala Gulnar.', 6); });
      return talk(S.quarrel ? [['rabia', 'Well? Have you told her yet? She is right there, at the pump.']] : [['rabia', 'A supper? With Gulnar? She has had my big pot for seven years.'], ['rabia', 'I am not angry. I only sweep like this. You go and tell her I want it back.']], () => { S.quarrel ||= 1; });
    },
    gulnar: () => {
      if (!S.quarrel) return talk([['gulnar', 'Is Rabia going? Then I have water to pump. A lot of water.'], ['gulnar', 'Ask her why. She is the one sweeping, by the steps.']]);
      if (S.quarrel === 1) return talk([['gulnar', 'You have come from Rabia. I know that face. What does she want?', [
        ['“She wants her pot back.”', [['gulnar', 'Her pot! I carried water to her door every day that winter. And she counts pots.'], ['gulnar', 'You can tell her that.'], () => { S.quarrel = 2; }]],
        ['“She misses you.”', [() => { S.lied = true; }, ['gulnar', 'Rabia said that? With her own mouth?'], ['gulnar', '…I have kept her pot polished. I did not know how to give it back.'], ...POT, potTaken]]]]]);
      if (S.quarrel === 2) return talk([['gulnar', 'Did you tell her about the water? Then go and tell her.']]);
      if (S.quarrel === 3) return talk([['gulnar', 'She did not know? All that time, and she did not know?'], ['gulnar', 'I kept waiting for her to say something. She must have been waiting too.'], ...POT, potTaken]);
      return talk([['gulnar', 'Go on, go on. Before I change my mind.']]);
    },
    murad: () => talk([['murad', 'Salaam, child. You are the one who looked up.'], ['murad', 'I would like to come. But the steps have grown steeper since I was young, and I do not like to walk them alone.'], ['murad', 'Stay beside me. I will pay you with a story.']], () => { join('murad'); S.tale = 0; S.taleT = 1; hint('Walk with Baba Murad. He stops if you get too far ahead.', 6); }),
    nilab: () => talk([['nilab', 'Shh! I am counting. Twenty-eight, twenty-nine… Oh, I give up. They have been hiding since breakfast.'], ['nilab', 'Pari giggles when somebody comes close. And Zarif runs. You will have to be quick.'], ['nilab', 'Is there really bread? I am coming too.']], () => join('nilab')),
    pari: () => talk([['pari', 'How did you find me? I was being a tree!'], ...by.zarif.mode === 'idle' ? [['pari', 'Zarif is on the roof. I did not tell you that.']] : []], () => join('pari')),
    zarif: () => talk([['zarif', 'You found me. But you have not caught me!']], () => { const p = by.zarif; p.mode = 'flee'; p.leg = 0; p.block.off = true; S.runT = 0; sound.giggle(1); hint(touch ? 'Catch him! Push the stick all the way.' : 'Catch him! Hold Shift to run.', 5); }),
  };

  /* ---------- bread: pull each loaf out while it is gold ---------- */
  const PACE = [0.36, 0.52, 0.44, 0.66], PALE = new THREE.Color('#f6e3bd'), GOLD = new THREE.Color('#dd9a3c'), BURNT = new THREE.Color('#4a2c22'), bread = { n: 0, f: 0, wait: 0, word: '' };
  function startBake() { S.baked = true; G.state = 'bake'; Object.assign(bread, { n: 0, f: 0, wait: 0.9, word: 'Loaf 1 of 4' }); input.clear(); $('meter').hidden = $('back').hidden = $('zone').hidden = false; $('back').textContent = touch ? 'Step back' : 'Step back (Esc)'; frame([0.7, 2.15, -2.5], [3.1, 1.25, -1.35], 1.15); hint('Pull the bread out while the string is in the gold part.', 7); }
  function endBake() { $('meter').hidden = $('back').hidden = $('zone').hidden = true; props.loaf.visible = false; G.state = 'supper'; }
  function bake(dt) {
    const b = bread, m = props.loaf;
    if (b.wait > 0) {
      $('cue').textContent = b.word; m.visible = false; $('bar').style.width = '0%';
      if ((b.wait -= dt) <= 0 && b.n === 4) { endBake(); talk([['rahim', 'Four, and every one of them gold! Take off my apron? Never. Move, I am coming over.'], ['rahim', 'Thirty years, and I still jump the counter.']], () => { join('rahim'); sound.jump(); }); }
      return null;
    }
    b.f += dt * PACE[b.n]; m.visible = true; m.material.color.copy(PALE).lerp(GOLD, smoothstep(b.f, 0.3, 0.75)).lerp(BURNT, smoothstep(b.f, 0.86, 1)); $('bar').style.width = clamp(b.f, 0, 1) * 100 + '%'; $('bar').style.background = b.f > 0.86 ? '#6b3a2a' : '#e07b24'; $('cue').textContent = `Loaf ${b.n + 1} of 4`;
    if (input.tap || b.f >= 1) { // a little kinder than the painted band
      const good = b.f > 0.66 && b.f < 0.88; b.word = good ? ['Gold!', 'Perfect.', 'Beautiful.', 'That is the last one!'][b.n] : b.f <= 0.66 ? 'Still dough. Back in it goes.' : 'Burnt. That one is for the hens.';
      if (good) sound.tone(++b.n + 3); else sound.chime(false); T.burst(m.position, good ? '#ffd98a' : '#6b5a52', 14, 1.6); b.f = 0; b.wait = 0.95;
    }
    return 'Pull it out';
  }

  /* ---------- people move along the way the player walked, so they can never leave the path ---------- */
  const STEP = 0.15, turn = (p, to, k) => { const d = to - p.root.rotation.y; p.root.rotation.y += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, k); }, facing = (p, q) => Math.atan2(q.x - p.root.position.x, q.z - p.root.position.z);
  function walkTo(p, x, z, v, dt) { const q = p.root.position, dx = x - q.x, dz = z - q.z, d = Math.hypot(dx, dz); p.v = damp(p.v, v, 8, dt); const m = d ? Math.min(1, (p.v * dt) / d) : 1; q.x += dx * m; q.z += dz * m; if (d > 0.05) turn(p, Math.atan2(dx, dz), dt * 9); return d < 0.08 || m === 1; }
  function train(p, i, dt) {
    const end = S.base + S.trail.length - 1, want = Math.max(S.base, end - Math.round((1.25 + i * 1.05) / STEP)); if (p.s < S.base) p.s = want;
    if (want - p.s > 20 && Math.random() < dt * 3) { const q = p.root.position; for (let k = want; k > p.s + 10; k--) { const c = S.trail[k - S.base]; if (Math.hypot(c.x - q.x, c.z - q.z) < 4 && Math.abs(c.y - q.y) < 0.8 && [0.25, 0.5, 0.75].every(f => canStand(lerp(q.x, c.x, f), lerp(q.z, c.z, f), q.y))) { p.s = k; break; } } } // you came back this way, so skip the detour
    const c = S.trail[Math.floor(p.s) - S.base], q = p.root.position, off = Math.hypot(c.x - q.x, c.z - q.z), far = q.distanceTo(P.pos), old = p.id === 'murad', wait = old && far > 7, v = wait ? 0 : old ? 1.45 : clamp(1.5 + far * 0.55, 2, 6.2);
    if (old) { if (wait && !S.slow) hint('Baba Murad: “Not so fast. Wait for an old man.”', 4); S.slow = wait; }
    if (off < 0.5 && p.s < want) p.s = Math.min(want, p.s + (v * dt) / STEP);
    p.v = damp(p.v, off > 0.12 || p.s < want - 1 ? v : 0, 8, dt); if (off > 0.01 && !wait) { const m = Math.min(1, (Math.max(p.v, 0.5) * 1.15 * dt) / off); q.x += (c.x - q.x) * m; q.z += (c.z - q.z) * m; }
    q.y = damp(q.y, c.y, 12, dt); if (p.id === 'rahim' && q.x > 2.05) q.y = 0.95 * Math.sin(clamp((q.x - 2) / 1.2, 0, 1) * Math.PI); // over the counter
    if (p.v > 0.4 && off > 0.02) turn(p, facing(p, c), dt * 8); else turn(p, facing(p, P.pos), dt * 4);
  }
  function go(p) { const lane = p.seat[1] < CLOTH.z ? -40.35 : -35.65; p.mode = 'going'; p.way = [[-0.95, clamp(p.root.position.z, -40.35, -35.65)], [-0.95, lane], [p.seat[0], lane], [p.seat[0], p.seat[1]]]; } // round the outside of the cloth, then in to the seat
  function goSit(p, dt) { p.root.position.y = damp(p.root.position.y, 5, 10, dt); if (walkTo(p, ...p.way[0], p.id === 'murad' ? 1.7 : 3.1, dt)) { p.way.shift(); if (!p.way.length) sit(p); } }
  function flee(p, dt) {
    S.runT += dt; const q = p.root.position, g = groundAt(q.x, q.z, q.y); if (g !== null) q.y = damp(q.y, g, 16, dt);
    if (S.runT > 1.2 && G.state === 'supper' && q.distanceTo(P.pos) < 1.15) { S.caught = true; p.mode = 'idle'; return talk([['zarif', 'Fine! Fine. You are faster than Omid.'], ['zarif', 'I was going that way anyway. I can smell bread.']], () => join('zarif')); }
    if (walkTo(p, ...ESCAPE[p.leg], 4, dt) && ++p.leg === ESCAPE.length) { go(p); hint('He ran straight to the food. That is one way to bring him.', 6); }
  }

  /* ---------- every frame ---------- */
  function chores(p, dt) { // what somebody does before they are asked
    const q = p.root.getWorldPosition(a), d = q.distanceTo(P.pos), close = d < 4.5, pose = {}, s = Math.sin((p.t += dt) * 2.4); let yaw = Math.atan2(P.pos.x - q.x, P.pos.z - q.z) - p.root.rotation.y; yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw)); if (close && Math.abs(yaw) < 1.7) pose.look = yaw;
    if (p.job === 'wave') { pose.wave = d < 14 ? 1 : 0; pose.smile = true; } else if (p.job === 'bake') pose.reach = 1.1; else if (p.job === 'kite') pose.reach = 1; else if (p.job === 'sit') pose.sit = 2; else if (p.job === 'swing') { pose.sit = 1; pose.smile = true; }
    else if (p.job === 'search') { pose.lean = 0.5; pose.look ??= Math.sin(p.t * 1.3); }
    else if (p.job === 'pump') { pose.holding = true; pose.pull = s; if (s > 0.98 && close) T.burst(tmp.set(-3.25, 5.65, -31.4), '#9fe6f5', 2, 0.9); }
    else if (p.job === 'sweep') { pose.reach = 0.6; p.root.rotation.y = p.at[3] + Math.sin(p.t * 1.3) * 0.35; }
    else if (p.job === 'hide') { pose.lean = 0.35; pose.smile = close; if ((p.next = (p.next ?? 2) - dt) < 0 && d < 15) { p.next = R(2.6, 4.2); sound.giggle(clamp(1.3 - d / 13, 0.12, 1)); if (d < 9) { T.burst(tmp.copy(q).setY(q.y + 1.25), '#ffffff', 3, 0.8); if (S.met && !S.giggle) { S.giggle = true; hint('Somebody is giggling, very close by.', 4); } } } }
    return pose;
  }
  function update(dt, t) {
    if (G.ch !== 8 || !folk) return;
    const last = S.trail.at(-1); if (!last || last.distanceTo(P.pos) > STEP) { S.trail.push(P.pos.clone()); if (S.trail.length > 900) { S.trail.shift(); S.base++; } }
    const together = Math.hypot(P.pos.x - CLOTH.x, P.pos.z - CLOTH.z) < 5.6 && Math.abs(P.pos.y - 5) < 0.6; let i = 0;
    for (const p of folk) {
      let pose; const heard = script && S.speaker;
      if (p.mode === 'train') { train(p, i++, dt); if (together && p.id !== 'omid' && G.state === 'supper' && p.root.position.distanceTo(P.pos) < 9 && Math.abs(p.root.position.y - 5) < 0.7) go(p); pose = { speed: p.v, smile: p.v < 0.4 }; }
      else if (p.mode === 'going') { goSit(p, dt); pose = { speed: p.v, smile: true }; }
      else if (p.mode === 'flee') { flee(p, dt); pose = { speed: p.v, smile: true }; }
      else if (p.mode === 'sat') { const d = facing(p, heard && heard !== p ? heard.root.position : P.pos) - p.root.rotation.y; pose = { sit: 2, look: Math.atan2(Math.sin(d), Math.cos(d)), smile: Math.sin(t * 0.5 + p.pitch * 9) > 0.2, wave: S.over > 0 && p.pitch > 1.6 ? 1 : 0 }; }
      else { pose = chores(p, dt); if (G.state === 'talk' && heard === p && !['sit', 'swing'].includes(p.job)) { pose = {}; turn(p, facing(p, P.pos), dt * 7); } }
      if (heard === p && typed < line[1].length) pose.talk = true;
      const q = p.root.getWorldPosition(a), d = q.distanceTo(camera.position); p.root.visible = d < 34 && !(d > 16 && Math.abs(q.y - P.pos.y) > 6); if (p.root.visible) p.animate(dt, t + p.pitch * 7, pose); // nobody is drawn who could not be seen
    }
    props.inHand.visible = by.nabi.mode === 'idle';
    if (props.pot.visible) { hero.arms[0].el.localToWorld(tmp.set(0, -0.26, 0.06)); hero.arms[1].el.localToWorld(a.set(0, -0.26, 0.06)); props.pot.position.lerpVectors(tmp, a, 0.5); props.pot.rotation.y = P.yaw; }
    props.bulbs.forEach((b, k) => { b.lit = damp(b.lit, b.on, 3, dt); b.m.material.color.copy(b.base).multiplyScalar(0.42 + b.lit * 1.25); b.g.material.opacity = b.lit * (0.55 + S.glow * 0.4); b.g.scale.setScalar(0.5 + b.lit * (0.7 + S.glow * 1.1)); b.m.rotation.z = Math.sin(t * 1.3 + k) * 0.08; });
    if (S.poms && (S.rollT -= dt) < 0) for (const q of T.poms) if (q.on && P.speed < 3.6 && Math.hypot(q.p.x - P.pos.x, q.p.z - P.pos.z) < 0.8 && Math.abs(q.p.y - P.pos.y) < 1 && q.v.length() < 2.4) {
      q.on = q.mesh.visible = false; S.poms--; S.idle = 0; sound.tone(6 - S.poms); T.burst(q.mesh.position, '#e2704a', 14, 1.8); if (!S.poms) { S.gotPoms = true; hint('All five. Take them to Kaka Sabur.', 6); } list();
    }
    if (S.tale < TALE.length && by.murad.mode !== 'idle' && G.state === 'supper' && !S.slow && (S.taleT -= dt * (by.murad.v > 0.4 || by.murad.sitting ? 1 : 0.35)) < 0) { hint(`Baba Murad: “${TALE[S.tale++]}”`, 6.5); sound.voice(0.6); S.taleT = 5.4; }
  }
  /** Controls and prompts. Returns the label for the action button. */
  function play(dt) {
    if (G.state === 'bake') return bake(dt);
    if (G.state === 'talk') { const f = S.speaker.root.getWorldPosition(a), d = Math.atan2(f.x - P.pos.x, f.z - P.pos.z) - P.yaw; P.yaw += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, dt * 6); return speak(dt); }
    if (G.state === 'feast') return feast(dt);
    if (G.state !== 'supper') return null;
    S.still = P.speed < 0.3 ? S.still + dt : 0; const at = (p, r) => { const q = p.root.getWorldPosition(a), d = Math.hypot(q.x - P.pos.x, q.z - P.pos.z); return d < r && Math.abs(q.y - P.pos.y) < 1.4 ? d : 99; };
    if (S.met && (S.idle += dt) > 45) { S.idle = 0; const n = left()[0]; if (!S.poms && S.quarrel !== 4 && count('train')) hint(`Omid: “${S.slow ? 'Baba Murad is waiting for us. We went too fast.' : n ? HELP[n.id] : 'Bring them all to the cloth on the terrace.'}”`, 7); }
    if (seated() === CAST.length) { if (Math.hypot(P.pos.x - YOU[0], P.pos.z - YOU[1]) > 2.6 || Math.abs(P.pos.y - 5) > 1) return null; if (input.tap) startFeast(); return 'Sit down with them'; }
    let best = null, bd = 99; for (const p of folk) if (p.mode === 'idle') { const d = at(p, p.id === 'nilab' ? 3.2 : p.id === 'rahim' ? 2.6 : 2.1); if (d < bd) { best = p; bd = d; } }
    if (best && !S.met && best.id !== 'omid') { if (!G.seen.first) { G.seen.first = 1; hint('The boy at the blue door is waving at you.', 5); } best = null; }
    if (best) { if (input.tap) { S.idle = 0; MEET[best.id](); } return best.job === 'hide' ? 'Found you!' : best.id === 'rabia' && S.quarrel === 4 ? 'Give her the pot' : best.id === 'sabur' && S.gotPoms ? 'Give them back' : `Talk to ${best.name}`; }
    const pal = folk.find(p => p.mode === 'sat' && at(p, 1.7) < 99); if (pal) { if (input.tap) { hint(`${pal.name}: “${pal.line}”`, 5); sound.voice(pal.pitch); } return `Talk to ${pal.name}`; }
    if (S.met && S.still > 0.8 && at(by.omid, 2.4) < 99) { if (input.tap) MEET.omid(); return 'Ask Omid'; }
    return null;
  }

  /* ---------- the supper ---------- */
  function startFeast() {
    S.feast = 0; P.pos.set(YOU[0], 5, YOU[1]); P.yaw = YOU[2]; $('goal').hidden = true; sound.chime(); progress.guests = []; save();
    talk([['omid', 'Eleven places. I counted ten of us, and I thought I had made a mistake.'], ['omid', 'I had not. That one was always yours.'], ['zarif', S.caught ? 'She caught me. Nobody catches me.' : 'She did not catch me, you know. I want everybody to know that.'],
      ...S.lied ? [['gulnar', 'Rabia. You never said you missed me, did you?'], ['rabia', 'No. But the child was right.']] : [['rabia', 'You should have told me about the water.'], ['gulnar', 'You should have asked about the pot.']],
      ['omid', 'I dreamed about you, before you came. Somebody at the other end of the string.'], ['murad', 'A kite does not stay up because of the wind. It stays up because somebody is holding on.'], ['murad', 'Now eat. The bread is getting cold.']], () => { S.over = 2.8; sound.cheer(); }, 'feast');
  }
  function feast(dt) {
    S.feast += dt; const k = smoothstep(S.feast, 2, 20), drift = calm ? 0.5 : (1 - Math.cos(S.feast * 0.07)) / 2; S.glow = k; setMood(world.mix('day', 'dusk', k)); props.light.intensity = k * 9;
    frame([lerp(1.7, 0.7, drift), lerp(6.9, 6.5, drift), lerp(-39.6, -36.9, drift)], [-4.6, 5.35, -38], 1.12);
    if (S.over > 0) { if ((S.over -= dt) <= 0) finish(8, ['Eleven places,', 'eleven people.', 'Omid set the last one at noon, before he had asked anybody. He says he just had a feeling.', 'Do it again']); return null; }
    return speak(dt, true);
  }

  function start() {
    if (!folk) build(); set.visible = true; G.state = 'supper'; P.pos.set(0, 0, 3.6); script = null;
    Object.assign(S, { trail: [], base: 0, idle: 0, still: 0, quarrel: 0, lied: false, poms: 0, gotPoms: false, baked: false, giggle: false, tale: 9, taleT: 0, runT: 0, met: false, feast: 0, over: 0, glow: 0, caught: false, slow: false, speaker: null });
    props.blocks.forEach(b => { b.off = false; }); props.bulbs.forEach(b => { b.on = b.lit = 0; }); Object.values(props.food).flat().forEach(m => { m.visible = false; }); props.pot.visible = props.loaf.visible = false; T.poms.forEach(q => { q.on = q.mesh.visible = false; }); T.ball.p.set(0, 5, -33.6); T.ball.v.set(0, 0, 0);
    for (const p of folk) { const [x, y, z, r] = p.at, on = p.job === 'swing'; Object.assign(p, { mode: 'idle', sitting: p.job === 'sit', v: 0, s: -1 }); p.block.off = on || p.job === 'bake'; (on ? world.swing : scene).add(p.root); p.root.scale.setScalar(p.scale); p.root.rotation.set(0, r, 0); if (on) p.root.position.set(0, -2.6, -0.04); else p.root.position.set(x, y, z); }
    props.light.position.set(CLOTH.x + 0.5, 7.4, CLOTH.z); props.light.intensity = 0; props.light.visible = true;
    const back = progress.guests; for (const id of back) sit(by[id], true); if (back.length) { [S.lied, S.caught] = progress.said; S.met = true; follow(by.omid); by.omid.root.position.set(0.9, 0, 2.6); if (back.length === GUESTS.length) { by.omid.root.position.set(-0.95, 5, -36); go(by.omid); } }
    list(); hint(back.length ? 'The ones you brought are still sitting on the terrace.' : 'Smoke from the bakery. Hens in the lane. Everybody is home.', 7);
  }
  /** Step away from the oven. */
  function letGo() { if (G.state === 'bake') { endBake(); hint('Rahim keeps an eye on the oven for you.', 3); } }
  /** Pack the whole chapter away. */
  function leave() {
    if (!set.visible) return; set.visible = props.pot.visible = false; script = null; $('say').hidden = $('zone').hidden = true; props.blocks.forEach(b => { b.off = true; }); T.poms.forEach(q => { q.on = q.mesh.visible = false; q.life = 0; });
    for (const p of folk) { p.root.visible = false; p.block.off = true; } props.light.position.copy(props.home); props.light.intensity = 0;
  }
  return { start, update, play, leave, letGo, S, shot, seated, get by() { return by; }, get carry() { return !!props?.pot.visible; } };
}
