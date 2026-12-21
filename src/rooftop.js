import * as THREE from 'three';
import { toon, kiteTex, glowTex } from './world.js';

const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TOP = 12.58; // top of the roof's low wall

/** Your roof shows what you have done: festival kites on a line, a lantern for each rival beaten, the marble jar, a pot for every few stickers.
 *  Everything is drawn from saved progress, so it is always in step with the save. Also: laundry moving on a neighbour's roof. */
export function makeRooftop({ scene, progress, FEST }) {
  const root = new THREE.Group(); scene.add(root);
  const wood = toon({ color: '#8a5a3a' }), cyl = new THREE.CylinderGeometry(1, 1, 1, 10);
  const pole = (x, y, z, h) => { const m = new THREE.Mesh(cyl, wood); m.scale.set(0.05, h, 0.05); m.position.set(x, y + h / 2, z); m.castShadow = true; root.add(m); };

  /* the trophy line along the back wall */
  const A = v3(6.7, 14.15, -61.75), B = v3(12.7, 14.15, -61.75); pole(A.x, TOP, A.z, A.y - TOP); pole(B.x, TOP, B.z, B.y - TOP);
  const sag = new THREE.QuadraticBezierCurve3(A, v3((A.x + B.x) / 2, A.y - 0.5, A.z), B);
  root.add(new THREE.Mesh(new THREE.TubeGeometry(sag, 20, 0.012, 4), toon({ color: '#fff3da' })));
  const kites = FEST.map((F, i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.95), new THREE.MeshBasicMaterial({ map: kiteTex(F.m, false, { color: F.color, mark: F.mark }), alphaTest: 0.5, side: THREE.DoubleSide }));
    const at = sag.getPoint((i + 0.75) / (FEST.length + 0.5)); m.position.set(at.x, at.y - 0.5, at.z + 0.08); m.visible = false; root.add(m); return m;
  });
  const lanterns = FEST.map((_, i) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0xffc46a, transparent: true, depthWrite: false, opacity: 0.9 }));
    const at = sag.getPoint((i + 0.25) / (FEST.length + 0.5)); s.position.set(at.x, at.y - 0.28, at.z + 0.05); s.scale.setScalar(0.55); s.visible = false;
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), toon({ color: '#e2463a', emissive: 0x5a1a10 })); body.scale.set(1 / 0.55, 1.3 / 0.55, 1 / 0.55); s.add(body);
    root.add(s); return s;
  });

  /* the marble jar on the wall */
  const jar = new THREE.Group(); jar.position.set(12.95, TOP, -55.8); root.add(jar);
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.12, 0.32, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xd6eef5, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide })); glass.position.y = 0.16; jar.add(glass);
  const COLORS = ['#e2463a', '#2f86d6', '#3fa65f', '#f5c332', '#8a5bd0', '#ee6f9b'], beads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.032, 8, 6), toon({ color: '#ffffff' }), 24), o = new THREE.Object3D(), c = new THREE.Color();
  for (let i = 0; i < 24; i++) { const ring = i % 6, row = Math.floor(i / 6); o.position.set(Math.cos(ring * 1.05 + row) * 0.07, 0.035 + row * 0.055, Math.sin(ring * 1.05 + row) * 0.07); o.updateMatrix(); beads.setMatrixAt(i, o.matrix); beads.setColorAt(i, c.set(COLORS[i % 6])); }
  beads.count = 0; jar.add(beads);

  /* a pot of flowers for every three stickers, along the front wall */
  const pots = Array.from({ length: 6 }, (_, k) => {
    const g = new THREE.Group(), pot = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.09, 0.2, 10), toon({ color: '#c06a3e' })); pot.position.y = 0.1; g.add(pot);
    for (let q = 0; q < 4; q++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), toon({ color: q ? '#4f8f45' : ['#e2463a', '#f5c332', '#ee6f9b'][k % 3] }, { wind: '.02' })); b.position.set(Math.cos(q * 2.1) * 0.06 * (q ? 1 : 0), 0.24 + (q ? 0 : 0.06), Math.sin(q * 2.1) * 0.06 * (q ? 1 : 0)); g.add(b); }
    g.position.set(6.9 + k * 1.05, TOP, -53.15); g.visible = false; root.add(g); return g;
  });

  /* laundry on the neighbour's roof, moving in the wind (weight grows towards the free hem) */
  const L1 = v3(-6.7, 7.9, -49.3), L2 = v3(-0.9, 7.9, -49.3); for (const p of [L1, L2]) pole(p.x, p.y, p.z, 1.35);
  root.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(v3(L1.x, 9.2, L1.z), v3(L2.x, 9.2, L2.z)), 4, 0.01, 4), toon({ color: '#f3e6cb' })));
  ['#b93b3b', '#f3e6cb', '#2f5f95', '#e8c65a', '#3fa65f'].forEach((color, i) => {
    const g = new THREE.PlaneGeometry(0.62, 0.78, 3, 4); g.translate(0, -0.39, 0);
    const m = new THREE.Mesh(g, toon({ color, side: THREE.DoubleSide }, { wind: '-position.y*.16', paint: 0.08 })); m.position.set(L1.x + 0.7 + i * 1.05, 9.19, L1.z); m.rotation.y = 0.04 * i; m.castShadow = true; root.add(m);
  });

  let shown = '';
  function update(t) {
    const key = [progress.trophies.join(), progress.fest, progress.marbles.length, progress.stickers.length].join('|');
    if (key !== shown) { // only rebuild when the save changes
      shown = key; kites.forEach((m, i) => { m.visible = progress.trophies.includes(i); }); lanterns.forEach((s, i) => { s.visible = i < progress.fest; });
      beads.count = progress.marbles.length; pots.forEach((g, k) => { g.visible = k < Math.floor(progress.stickers.length / 3); });
    }
    kites.forEach((m, i) => { if (m.visible) m.rotation.set(Math.sin(t * 1.3 + i) * 0.12, Math.sin(t * 0.7 + i * 2) * 0.25, Math.sin(t * 1.1 + i) * 0.18); });
  }
  return { update, kites, lanterns, beads, pots };
}
