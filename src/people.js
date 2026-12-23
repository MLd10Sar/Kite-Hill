import * as THREE from 'three';
import { toon, canvasTex } from './world.js';

export const ink = new THREE.MeshBasicMaterial({ color: 0x3a2030, side: THREE.BackSide });
ink.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed += normalize(normal)*.009;'); };
// Draws nothing itself but still casts a real shadow.
const ghostMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });

const lathe = pts => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), 20);
const damp = THREE.MathUtils.damp;

/** A small articulated figure facing +z. With ghost, only the shadow is visible. */
export function makePerson({ tunic = '#f2b84b', trim = '#8d3350', trousers = '#f6ecda', scarf = '#dd4433', cap, beard, bag = false, ghost = false, scale = 1 } = {}) {
  const root = new THREE.Group(), body = new THREE.Group();
  root.add(body); root.scale.setScalar(scale);
  const part = (geo, color, parent, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, extra = {}) => {
    const m = new THREE.Mesh(geo, ghost ? ghostMat : toon({ color, emissive: new THREE.Color(color).multiplyScalar(0.13), ...extra }, { paint: 0.04, rim: 0.9 }));
    m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; m.receiveShadow = !ghost;
    if (!ghost) m.add(new THREE.Mesh(geo, ink));
    parent.add(m); return m;
  };
  const tube = (a, b, l) => new THREE.CylinderGeometry(a, b, l, 12).translate(0, -l / 2, 0);

  const legs = [-1, 1].map(s => {
    const hip = new THREE.Group(), knee = new THREE.Group(); hip.position.set(s * 0.085, 0.8, 0); knee.position.y = -0.36;
    part(tube(0.07, 0.085, 0.38), trousers, hip); part(tube(0.088, 0.07, 0.36), trousers, knee);
    part(new THREE.BoxGeometry(0.1, 0.07, 0.23), '#6d3b2c', knee, 0, -0.4, 0.045);
    hip.add(knee); body.add(hip); return { hip, knee };
  });
  const skirt = part(lathe([[0.0, 1.31], [0.065, 1.3], [0.135, 1.255], [0.152, 1.18], [0.128, 1.0], [0.138, 0.88], [0.19, 0.68], [0.245, 0.47], [0.0, 0.5]].reverse()), tunic, body, 0, 0, 0, 1, 1, 0.78);
  part(lathe([[0.236, 0.46], [0.251, 0.465], [0.243, 0.53], [0.228, 0.53]]), trim, skirt, 0, 0.005, 0);
  if (!ghost) part(new THREE.BoxGeometry(0.07, 0.3, 0.02), trim, body, 0, 1.1, 0.108);
  if (bag) { // school satchel
    part(new THREE.BoxGeometry(0.1, 0.2, 0.25), '#2f7f78', body, 0.22, 0.72, -0.02); part(new THREE.BoxGeometry(0.11, 0.1, 0.262), '#25635f', body, 0.22, 0.78, -0.02);
    const strap = part(new THREE.TorusGeometry(0.235, 0.016, 6, 30), '#25635f', body, 0.035, 1.03, 0, 0.74, 1.36, 0.6); strap.rotation.z = 0.5;
  }
  const arms = [-1, 1].map(s => {
    const sh = new THREE.Group(), el = new THREE.Group(); sh.position.set(s * 0.148, 1.222, 0); el.position.y = -0.23;
    part(new THREE.SphereGeometry(0.052, 12, 8), tunic, sh); part(tube(0.05, 0.045, 0.25), tunic, sh); part(tube(0.045, 0.056, 0.2), tunic, el); part(tube(0.058, 0.059, 0.035), trim, el, 0, -0.175, 0);
    part(new THREE.SphereGeometry(0.042, 10, 8), '#d89a70', el, 0, -0.245, 0);
    sh.add(el); body.add(sh); return { sh, el };
  });
  const head = new THREE.Group(); head.position.y = 1.43; body.add(head);
  const skin = part(new THREE.SphereGeometry(0.13, 24, 18), '#e3a67c', head, 0, 0, 0, 1, 1.1, 1);
  part(new THREE.SphereGeometry(0.139, 20, 14, 0, 6.2832, 0, 1.12), '#33202a', head, 0, 0.004, -0.006, 1, 1.1, 1);
  if (ghost) part(new THREE.SphereGeometry(0.142, 14, 10), scarf, head, 0, 0.03, -0.015); // short hair silhouette
  let tail = null;
  if (!ghost) {
    const face = canvasTex(256, 200, g => {
      for (const x of [78, 178]) {
        g.fillStyle = '#fffaf2'; g.beginPath(); g.ellipse(x, 92, 21, 26, 0, 0, 7); g.fill();
        g.fillStyle = '#4a2a22'; g.beginPath(); g.ellipse(x + (x < 128 ? 2 : -2), 95, 15, 22, 0, 0, 7); g.fill();
        g.fillStyle = '#fff'; g.beginPath(); g.arc(x - 5, 86, 5.5, 0, 7); g.fill();
        g.strokeStyle = '#2b1820'; g.lineWidth = 8; g.lineCap = 'round'; g.beginPath(); g.arc(x, 99, 29, 3.5, 5.95); g.stroke();
        g.lineWidth = 5; g.beginPath(); g.arc(x, 78, 34, 4.1, 5.3); g.stroke();
        g.fillStyle = 'rgba(226,90,70,.28)'; g.beginPath(); g.ellipse(x + (x < 128 ? -12 : 12), 132, 17, 9, 0, 0, 7); g.fill();
      }
      g.strokeStyle = '#8a3b34'; g.lineWidth = 4; g.beginPath(); g.arc(128, 142, 13, 0.5, 2.64); g.stroke();
    });
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.1325, 20, 14, Math.PI / 2 - 0.85, 1.7, 1.02, 1.2), toon({ map: face, transparent: true, depthWrite: false }, { paint: 0 }));
    f.scale.set(1, 1.1, 1); head.add(f);
    if (cap) { // pakol: a flat crown over a rolled brim
      part(new THREE.CylinderGeometry(0.15, 0.14, 0.06, 18), cap, head, 0, 0.12, -0.01);
      part(new THREE.TorusGeometry(0.13, 0.034, 8, 18), cap, head, 0, 0.08, -0.01).rotation.x = Math.PI / 2;
    }
    if (beard) part(new THREE.SphereGeometry(0.098, 14, 10), beard, head, 0, -0.105, 0.05, 1, 1.1, 0.75);
    if (!cap) { // headscarf: an open shell, a wrap at the neck and a loose tail
    const shell = part(new THREE.SphereGeometry(0.162, 26, 16, Math.PI / 2 + 0.95, 6.2832 - 1.9, 0, 2.35), scarf, head, 0, 0.0, -0.018, 1.02, 1.1, 1.08, { side: THREE.DoubleSide });
    shell.children.length = 0;
    const cap = part(new THREE.SphereGeometry(0.163, 24, 8, 0, 6.2832, 0, 0.62), scarf, head, 0, 0.0, -0.018, 1.02, 1.1, 1.08, { side: THREE.DoubleSide }); cap.rotation.x = -0.28; cap.children.length = 0;
    part(new THREE.TorusGeometry(0.105, 0.048, 8, 18), scarf, body, 0, 1.285, 0.0, 1.15, 0.95, 1).rotation.x = Math.PI / 2;
    if (bag) tail = makeTail(scarf);
    }
  }
  root.traverse(o => { o.frustumCulled = false; });

  let phase = 0, swing = 0, hold = 0;
  /** speed in m/s; pull -1..1 leans back when hauling the string; wave raises one arm */
  const animate = (dt, t, { speed = 0, holding = false, pull = 0, wave = 0, sit = 0 } = {}) => {
    phase += dt * (2.1 + speed * 1.75) * (speed > 0.1 ? 1 : 0);
    swing = damp(swing, Math.min(speed / 3, 1.25), 10, dt); hold = damp(hold, holding ? 1 : 0, 7, dt);
    const s = Math.sin(phase), c = Math.cos(phase);
    legs.forEach((l, i) => { const k = i ? s : -s, kc = i ? c : -c; l.hip.rotation.x = k * 0.55 * swing + hold * (i ? -0.22 : 0.2); l.knee.rotation.x = Math.max(0, kc) * 0.85 * swing + 0.05; });
    arms.forEach((a, i) => {
      const k = i ? -s : s;
      a.sh.rotation.x = k * 0.5 * swing * (1 - hold) + hold * (-1.25 + Math.sin(t * 5 + i * 2) * 0.14 * Math.max(pull, 0)) - (i ? wave * 2.7 : 0);
      a.sh.rotation.z = (i ? 1 : -1) * (0.15 - hold * 0.28 + (i ? wave * (0.25 + Math.sin(t * 8) * 0.2) : 0));
      a.el.rotation.x = -0.18 - swing * 0.35 - hold * 0.5;
    });
    body.position.y = Math.abs(c) * 0.035 * swing + Math.sin(t * 1.8) * 0.004;
    body.rotation.x = swing * 0.07 - hold * (0.05 + 0.2 * pull);
    head.rotation.x = -hold * 0.35; head.rotation.z = Math.sin(t * 0.7) * 0.02;
    skirt.rotation.y = s * 0.08 * swing; skirt.scale.z = 0.78 + Math.abs(s) * 0.1 * swing;
    if (sit) { body.position.y = -0.42; legs.forEach((l, i) => { l.hip.rotation.x = -1.45; l.hip.rotation.z = (i ? 1 : -1) * 0.15; l.knee.rotation.x = 1.5; }); }
    if (tail) tail.update(dt, t, body);
  };
  return { root, body, arms, animate, tail: tail && tail.mesh, skin };
}

/** Scarf tail: a short chain of points that trails behind and lifts in the wind. */
function makeTail(color) {
  const N = 7, L = 0.085, pts = Array.from({ length: N }, () => new THREE.Vector3());
  const g = new THREE.BufferGeometry(), pos = new Float32Array(N * 2 * 3), idx = [];
  for (let k = 0; k < N - 1; k++) idx.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2);
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx);
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N * 6).fill(0.577), 3));
  const mesh = new THREE.Mesh(g, toon({ color, side: THREE.DoubleSide }, { paint: 0.04, flatNormals: true }));
  mesh.frustumCulled = false; mesh.castShadow = true;
  const a = new THREE.Vector3(), d = new THREE.Vector3(), side = new THREE.Vector3(), want = new THREE.Vector3(); let first = true;
  const update = (dt, t, body) => {
    body.updateWorldMatrix(true, false);
    a.set(0.05, 1.3, -0.12).applyMatrix4(body.matrixWorld); side.set(1, 0, 0).transformDirection(body.matrixWorld);
    if (first || pts[0].distanceTo(a) > 2) { pts.forEach((p, k) => p.copy(a).add(d.set(0, -k * L, 0))); first = false; }
    pts[0].copy(a);
    for (let k = 1; k < N; k++) {
      want.set(0.55 + Math.sin(t * 3.1 - k * 0.8) * 0.45, -0.75 + Math.sin(t * 4.3 - k) * 0.25, 0.5 + Math.cos(t * 2.3 - k * 0.6) * 0.4).multiplyScalar(dt * 1.6);
      pts[k].add(want); d.subVectors(pts[k], pts[k - 1]).setLength(L); pts[k].copy(pts[k - 1]).add(d);
      d.set(0, 0.95, 0).applyMatrix4(body.matrixWorld); // keep the cloth outside the back
      const bx = pts[k].x - d.x, bz = pts[k].z - d.z, r = Math.hypot(bx, bz); if (r < 0.2) { pts[k].x = d.x + (bx / (r || 1)) * 0.2; pts[k].z = d.z + (bz / (r || 1)) * 0.2; }
    }
    for (let k = 0; k < N; k++) {
      const w = 0.055 + k * 0.008, i = k * 6, p = pts[k];
      pos[i] = p.x - side.x * w; pos[i + 1] = p.y; pos[i + 2] = p.z - side.z * w; pos[i + 3] = p.x + side.x * w; pos[i + 4] = p.y; pos[i + 5] = p.z + side.z * w;
    }
    g.attributes.position.needsUpdate = true;
  };
  return { mesh, update };
}

/** The wooden spool, shown turning in the air where the boy's hands would be. */
export function makeSpool() {
  const s = new THREE.Group(), add = (r, h, color, x) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 14), toon({ color }, { paint: 0.05 })); m.rotation.z = Math.PI / 2; m.position.x = x; m.castShadow = true; m.add(new THREE.Mesh(m.geometry, ink)); s.add(m); };
  add(0.085, 0.2, '#2f86d6', 0); add(0.13, 0.025, '#b9784d', -0.11); add(0.13, 0.025, '#b9784d', 0.11); add(0.022, 0.5, '#7a4a30', 0);
  const peg = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.06), toon({ color: '#7a4a30' })); peg.position.set(0.14, 0.09, 0); s.add(peg);
  return s;
}
