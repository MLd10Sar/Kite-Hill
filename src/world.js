import * as THREE from 'three';

// Direction from the scene towards the low western sun.
export const SUN = new THREE.Vector3(-0.62, 0.40, -0.68).normalize();
export const time = { value: 0 };
const night = { value: 0 }, lit = { value: 0 }, glowOf = { value: new THREE.Color('#ffdfae') }; // how dark it is, and how many windows are lit (0..1)
/** What light.js needs to know about the hour. */
export const look = { night, sun: { value: new THREE.Vector3(1, 0.9, 0.7) }, dark: { value: new THREE.Vector3() } };
/** The valley: where it is lit (a small map painted from above) and where the player's lantern hangs (xyz, strength). */
export const VALLEY = { x0: -400, x1: -60, z0: -410, z1: 120, n: 96 };
const glowData = new Uint8Array(VALLEY.n ** 2), glowMap = new THREE.DataTexture(glowData, VALLEY.n, VALLEY.n, THREE.RedFormat); glowMap.minFilter = glowMap.magFilter = THREE.LinearFilter; glowMap.needsUpdate = true;
export const lantern = { value: new THREE.Vector4(0, -999, 0, 0) };
/** Light the valley around each [x, z, radius]. */
export function lightValley(spots) {
  const { x0, x1, z0, z1, n } = VALLEY;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = x0 + ((i + 0.5) / n) * (x1 - x0), z = z0 + ((j + 0.5) / n) * (z1 - z0); let v = 0; for (const [a, b, r] of spots) if (r > 0) v = Math.max(v, 1 - Math.hypot(x - a, z - b) / r); glowData[j * n + i] = 255 * Math.min(1, v * 1.8); }
  glowMap.needsUpdate = true;
}
export const riverX = z => -168 + 30 * Math.sin(z / 62) + 11 * Math.sin(z / 23);

let seed = 7;
export const rnd = (a = 1, b) => {
  seed = (seed * 16807) % 2147483647;
  const r = (seed - 1) / 2147483646;
  return b === undefined ? r * a : a + r * (b - a);
};
const pick = a => a[Math.floor(rnd(a.length))], pick2 = (a, r) => a[Math.min(a.length - 1, Math.floor(r * a.length))];
const clamp = THREE.MathUtils.clamp, smooth = THREE.MathUtils.smoothstep;

/* ---------- walkable areas: the player can only stand inside these ---------- */
export const AREAS = [
  { x0: -2.15, x1: 2.0, z0: -18, z1: 9, y0: 0, y1: 0 },
  { x0: -2.15, x1: 2.0, z0: -30, z1: -18, y0: 5, y1: 0, axis: 'z' },
  { x0: -11.5, x1: 2.6, z0: -42, z1: -30, y0: 5, y1: 5 },
  { x0: 0.75, x1: 2.6, z0: -54, z1: -42, y0: 9.5, y1: 5, axis: 'z' },
  { x0: 0.75, x1: 2.9, z0: -57.7, z1: -54, y0: 9.5, y1: 9.5 },
  { x0: 0.75, x1: 2.6, z0: -61.2, z1: -57.6, y0: 9.5, y1: 9.5 },
  { x0: -9.6, x1: 4.8, z0: -73.2, z1: -61, y0: 9.5, y1: 9.5 },
  { x0: 2.8, x1: 5.9, z0: -57.4, z1: -56.0, y0: 9.5, y1: 12, axis: 'x' },
  { x0: 5.8, x1: 12.7, z0: -61.6, z1: -53.4, y0: 12, y1: 12 },
];
export const BLOCKS = []; // circles {x,z,r,y}
export const WALLS = []; // camera blockers: THREE.Box3

export function groundAt(x, z, nearY = null) {
  let best = null;
  for (const a of AREAS) {
    if (x < a.x0 || x > a.x1 || z < a.z0 || z > a.z1) continue;
    const t = a.axis === 'z' ? (z - a.z0) / (a.z1 - a.z0) : a.axis === 'x' ? (x - a.x0) / (a.x1 - a.x0) : 0;
    const y = a.y0 + (a.y1 - a.y0) * t;
    if (nearY !== null && Math.abs(y - nearY) > 0.9) continue;
    if (best === null || (nearY !== null && Math.abs(y - nearY) < Math.abs(best - nearY))) best = y;
  }
  return best;
}
/** The highest walkable floor at or just under a height, so a rolling thing can fall from one level to the next. */
export function floorAt(x, z, y) {
  let best = null; for (const a of AREAS) { if (x < a.x0 || x > a.x1 || z < a.z0 || z > a.z1) continue; const f = a.y0 + (a.y1 - a.y0) * (a.axis === 'z' ? (z - a.z0) / (a.z1 - a.z0) : a.axis === 'x' ? (x - a.x0) / (a.x1 - a.x0) : 0); if (f <= y + 0.35 && (best === null || f > best)) best = f; }
  return best;
}
/** Where the grass is being pushed aside: xyz and strength, for the player and the ball. */
export const feet = { value: [new THREE.Vector4(0, -99, 0, 0), new THREE.Vector4(0, -99, 0, 0)] };
export function canStand(x, z, y) {
  if (groundAt(x, z, y) === null) return false;
  return !BLOCKS.some(b => !b.off && Math.abs(b.y - y) < 1.5 && (b.x - x) ** 2 + (b.z - z) ** 2 < b.r * b.r);
}

/* ---------- materials ---------- */
const ramp = new Uint8Array(64).map((_, i) => {
  const d = (i / 63) * 2 - 1;
  return 255 * smooth(d, -0.02, 0.14) * (0.72 + 0.28 * Math.max(d, 0));
});
const gradientMap = new THREE.DataTexture(ramp, 64, 1, THREE.RedFormat);
gradientMap.minFilter = gradientMap.magFilter = THREE.LinearFilter;
gradientMap.needsUpdate = true;

const WIND = `
  float wp = uTime*1.7 + wpos.x*.55 + wpos.z*.4;
  float wk = (WEIGHT)*(.6+1.5*smoothstep(.35,1.,sin(wpos.x*.11+wpos.z*.07-uTime*.8)*.6+sin(wpos.z*.05+uTime*.31)*.4)); // gusts cross the hill
  transformed += vec3(sin(wp)+.4*sin(wp*2.7), .35*sin(wp*1.6+1.), cos(wp*.8)) * wk;`;

export function toon(opts = {}, { wind, flatNormals, paint = 0.13, windows = false, valley = windows, rim = 0, fields = false, parts = false, fill = 0 } = {}) {
  const m = new THREE.MeshToonMaterial({ gradientMap, ...opts });
  m.onBeforeCompile = s => {
    s.uniforms.uTime = time; s.uniforms.uNight = night; s.uniforms.uLit = lit; s.uniforms.uSun = glowOf; if (parts) s.uniforms.uFeet = feet; if (valley) { s.uniforms.uMap = { value: glowMap }; s.uniforms.uKite = lantern; }
    s.vertexShader = `uniform float uTime; varying vec3 vW; ${parts ? 'attribute float tip; uniform vec4 uFeet[2];' : ''} ${windows ? 'varying vec3 vL, vS, vO;' : ''}\n` + s.vertexShader.replace('#include <begin_vertex>',
      `#include <begin_vertex>
       vec4 wp4 = vec4(transformed,1.);
       #ifdef USE_INSTANCING
       wp4 = instanceMatrix*wp4;
       ${windows ? 'vL = position; vS = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)); vO = instanceMatrix[3].xyz;' : ''}
       #endif
       vec3 wpos = (modelMatrix*wp4).xyz; vW = wpos;
       ${wind ? WIND.replace('WEIGHT', wind) : ''}
       ${parts ? 'for (int i=0;i<2;i++) { vec2 fd = wpos.xz-uFeet[i].xz; float fk = (1.-smoothstep(.12,.62,length(fd)))*step(abs(wpos.y-uFeet[i].y),.9)*tip*uFeet[i].w; transformed += vec3(normalize(fd+1e-4)*.24,-.13).xzy*fk; }' : ''}`);
    s.fragmentShader = `varying vec3 vW; uniform float uNight, uLit, uTime; uniform vec3 uSun; ${valley ? 'uniform sampler2D uMap; uniform vec4 uKite;' : ''} ${windows ? 'varying vec3 vL, vS, vO;' : ''}
      float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
      float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
        return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
        mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
      ` + s.fragmentShader.replace('#include <color_fragment>',
      `#include <color_fragment>
       float pn = n3(vW*vec3(1.1,.7,1.1)) * .6 + smoothstep(.35,.65,n3(vW*vec3(3.1,6.5,3.1)+7.))*.4;
       ${fill ? `totalEmissiveRadiance += diffuseColor.rgb*${fill.toFixed(2)};` : ''}
       diffuseColor.rgb *= 1. + (pn-.5)*${(paint * 2).toFixed(3)};
       ${fields ? `float rv = abs(vW.x + 168. - 30.*sin(vW.z/62.) - 11.*sin(vW.z/23.)), fg = h3(vec3(floor(vW.xz/vec2(9.,15.)+n3(vW*.05)), 3.)); // small fields, greener towards the water
       diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.36,.42,.13), vec3(.55,.46,.17), fg)*(.8+.3*step(.5,fract(vW.z*.55+fg*7.))), (1.-smoothstep(16.,70.,rv))*(.35+.5*step(.35,fg)));` : ''}
       float cloud = smoothstep(.40,.56, n3(vec3(vW.xz*.016+uTime*vec2(.022,.013), 2.))*.72 + n3(vec3(vW.xz*.05+uTime*vec2(.03,.018), 9.))*.28); // shadows of passing clouds
       diffuseColor.rgb *= mix(vec3(1.), vec3(.45,.45,.70), cloud*mix(.7,.09,smoothstep(-80.,-36.,vW.x))*(1.-uNight*.7));
       ${valley ? `float lm = texture2D(uMap, vec2((vW.x-(${VALLEY.x0}.))/${VALLEY.x1 - VALLEY.x0}., (vW.z-(${VALLEY.z0}.))/${VALLEY.z1 - VALLEY.z0}.)).r;
       diffuseColor.rgb *= 1.-uNight*.56; // the valley sleeps darker than the hill, so its windows can shine
       float kd = distance(vW, uKite.xyz); totalEmissiveRadiance += vec3(1.,.5,.17)*(uKite.w*exp(-kd*kd/110.)*.4 + lm*(.05+uNight*.3)*(.55+.9*n3(vW*.13)));` : ''}
       ${windows ? `if (vL.y < .499) { // windows are laid out along each wall in the building's own measure, so they never crawl or get cut
         bool sd = abs(vL.x) > abs(vL.z); float len = sd ? vS.z : vS.x, along = (sd ? vL.z : vL.x) + .5; vec2 cells = vec2(max(1.,floor(len/2.5)), max(1.,floor(vS.y/2.7))), q = vec2(along, vL.y+.5)*cells, f = fract(q);
         float w = step(.3,f.x)*step(f.x,.7)*step(.34,f.y)*step(f.y,.78)*step(2.4,vS.y)*(1.-smoothstep(130.+uNight*120.,280.+uNight*170.,distance(vW,cameraPosition)));
         float on = step(h3(vec3(floor(q), sd ? 1. : 5.) + floor(vO*.7)*.37 + (sd ? sign(vL.x) : sign(vL.z))), max(uLit,lm*.95));
         diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.10,.15,.27), w*.8); totalEmissiveRadiance += w*on*max(uNight,lm*.8)*vec3(1.25,.68,.24);
         diffuseColor.rgb *= mix(.68,1.,smoothstep(0.,3.4,(vL.y+.5)*vS.y)); }
       else { vec2 e=(.5-abs(vL.xz))*vS.xz; float m=min(e.x,e.y); // a parapet round every roof, with its own small shade
         diffuseColor.rgb *= mix(1., m<.42 ? 1.16 : mix(.72,.97,smoothstep(.42,2.,m)), 1.-smoothstep(150.,270.,distance(vW,cameraPosition))); }` : ''}`);
    if (rim) s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', // low sun behind a shape draws a bright edge round it
      `{ vec3 vd = normalize(vViewPosition), sv = normalize((viewMatrix*vec4(${SUN.toArray().map(v => v.toFixed(4)).join()},0.)).xyz); float back = smoothstep(-.2,.9,dot(-vd,sv));
        outgoingLight += uSun*${rim < 0 ? `diffuseColor.rgb*back*${(-rim).toFixed(2)}` : `pow(1.-clamp(dot(normal,vd),0.,1.),2.6)*(.25+back)*smoothstep(-.35,.5,dot(normal,sv))*${rim.toFixed(2)}`}; }
      #include <opaque_fragment>`);
    if (flatNormals) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>',
      'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
  };
  m.customProgramCacheKey = () => [wind, flatNormals, paint, windows, valley, rim, fields, parts, fill].join();
  return m;
}

export function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/* ---------- merged geometry builder ---------- */
const BOX = new THREE.BoxGeometry(1, 1, 1);
const EDGE = new THREE.EdgesGeometry(BOX).attributes.position;
const V = new THREE.Vector3(), N3 = new THREE.Matrix3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color();

class Builder {
  constructor() { this.p = []; this.n = []; this.c = []; this.i = []; this.l = []; this.base = new THREE.Matrix4(); }
  at(x = 0, y = 0, z = 0, ry = 0) { this.base.makeRotationY(ry).setPosition(x, y, z); return this; }
  geo(g, color, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0, low = 1) {
    M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.set(sx, sy, sz)).premultiply(this.base);
    N3.getNormalMatrix(M); C.set(color);
    const o = this.p.length / 3, a = g.attributes.position, n = g.attributes.normal;
    if (!g.boundingBox) g.computeBoundingBox();
    const mid = (g.boundingBox.min.y + g.boundingBox.max.y) / 2;
    for (let k = 0; k < a.count; k++) {
      const f = a.getY(k) < mid ? low : 1;
      V.fromBufferAttribute(a, k).applyMatrix4(M); this.p.push(V.x, V.y, V.z);
      V.fromBufferAttribute(n, k).applyMatrix3(N3).normalize(); this.n.push(V.x, V.y, V.z);
      this.c.push(C.r * f, C.g * f, C.b * (f + (1 - f) * 0.4));
    }
    if (g.index) for (const q of g.index.array) this.i.push(o + q); else for (let k = 0; k < a.count; k++) this.i.push(o + k);
    return this;
  }
  box(x, y, z, sx, sy, sz, color, { rx = 0, ry = 0, rz = 0, edge = true, low = 1 } = {}) {
    this.geo(BOX, color, x, y, z, sx, sy, sz, rx, ry, rz, low);
    if (edge) for (let k = 0; k < EDGE.count; k++) { V.fromBufferAttribute(EDGE, k).applyMatrix4(M); this.l.push(V.x, V.y, V.z); }
    return this;
  }
  mesh(material) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.i);
    const m = new THREE.Mesh(g, material);
    m.castShadow = m.receiveShadow = true;
    return m;
  }
  lines() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.l, 3));
    return new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x3b2638, transparent: true, opacity: 0.5 }));
  }
}

/* ---------- palette ---------- */
const MUD = ['#dcb683', '#d3a874', '#e3c193', '#cfa27a', '#e0b88d'];
const PAINT = ['#f3ead8', '#e9d6b4', '#b9d8d2', '#eec3ac', '#f1dfae'];
const BLUE = '#2c7fb3', TEAL = '#2f9a98', WOOD = '#8a5a3c', DARK = '#33283c', STONE = '#c9b79c', RED = '#c8402f';
const cyl = (r0, r1, h, s = 10) => new THREE.CylinderGeometry(r0, r1, h, s);
const CYL = cyl(1, 1, 1, 12), CONE = cyl(0.0, 1, 1, 12), BALL = new THREE.SphereGeometry(1, 12, 9), BUD = new THREE.IcosahedronGeometry(1, 0);

const PANES = []; // every window, so any of them can be lit at night
/* Facade helpers. Local frame: x runs along the wall, y up, +z points out of the wall. */
function windowAt(b, x, y, w, h, color = BLUE, { pot = false, lit = false } = {}) {
  const bars = Math.max(2, Math.round(w / 0.45));
  PANES.push(new THREE.Matrix4().makeScale(w, h, 1).setPosition(x, y, 0.099).premultiply(b.base));
  b.box(x, y, 0.02, w + 0.2, h + 0.2, 0.12, color);
  b.box(x, y, 0.075, w, h, 0.04, lit ? '#ffcf7a' : '#4f6f94', { edge: false });
  b.box(x - w * 0.22, y + h * 0.12, 0.1, w * 0.12, h * 0.5, 0.01, lit ? '#fff0c0' : '#a9cfe6', { rz: -0.35, edge: false });
  for (let k = 1; k < bars; k++) b.box(x - w / 2 + (w * k) / bars, y, 0.11, 0.05, h, 0.05, color, { edge: false });
  b.box(x, y + h * 0.2, 0.11, w, 0.05, 0.05, color, { edge: false });
  b.box(x, y - h / 2 - 0.13, 0.12, w + 0.4, 0.09, 0.3, STONE);
  if (pot) for (const o of [-w * 0.3, w * 0.25]) geranium(b, x + o, y - h / 2 - 0.085, 0.15);
}
function geranium(b, x, y, z, s = 1) {
  b.geo(CYL, pick(['#d9b23c', '#e8e2d2', '#3f8fb0', '#c8573a']), x, y + 0.11 * s, z, 0.1 * s, 0.22 * s, 0.1 * s);
  for (let k = 0; k < 7; k++) b.geo(BUD, pick(['#4f8f45', '#6fae4d', '#3d7a48']), x + rnd(-0.12, 0.12) * s, y + rnd(0.24, 0.4) * s, z + rnd(-0.1, 0.1) * s, 0.09 * s, 0.07 * s, 0.09 * s, rnd(3), rnd(3));
  for (let k = 0; k < 5; k++) b.geo(BUD, pick(['#e2463a', '#f07a6a', '#d93a50']), x + rnd(-0.13, 0.13) * s, y + rnd(0.38, 0.5) * s, z + rnd(-0.1, 0.1) * s, 0.05 * s, 0.05 * s, 0.05 * s, rnd(3));
}
function doorAt(b, x, w = 1.1, h = 2.1, color = BLUE) {
  b.box(x, h / 2 + 0.1, 0.02, w + 0.3, h + 0.25, 0.14, WOOD);
  for (const s of [-1, 1]) {
    b.box(x + (s * w) / 4, h / 2 + 0.05, 0.1, w / 2 - 0.03, h, 0.06, color);
    for (const y of [0.25, 0.62]) b.box(x + (s * w) / 4, h * y + 0.05, 0.14, w / 2 - 0.2, h * 0.28, 0.03, new THREE.Color(color).multiplyScalar(0.8));
  }
  b.geo(CYL, '#e2b65a', x + 0.08, h * 0.48, 0.17, 0.035, 0.03, 0.035, Math.PI / 2);
  b.box(x, 0.05, 0.25, w + 0.5, 0.14, 0.5, STONE);
}
function beams(b, x0, x1, y, n) {
  for (let k = 0; k <= n; k++) b.geo(CYL, WOOD, x0 + ((x1 - x0) * k) / n, y, 0.16, 0.07, 0.34, 0.07, Math.PI / 2);
}

/** Flat-roofed house from min/max world coordinates: body and roof rim. */
function house(b, x0, x1, z0, z1, yBase, yTop, color, { block = true } = {}) {
  const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  b.at().box(cx, (yBase + yTop) / 2, cz, w, yTop - yBase, d, color, { low: 0.8 });
  const rim = new THREE.Color(color).multiplyScalar(0.93);
  for (const s of [-1, 1]) {
    b.box(cx + (s * (w - 0.2)) / 2, yTop + 0.16, cz, 0.28, 0.36, d + 0.14, rim);
    b.box(cx, yTop + 0.16, cz + (s * (d - 0.2)) / 2, w + 0.14, 0.36, 0.28, rim);
  }
  if (block) WALLS.push(new THREE.Box3(new THREE.Vector3(x0, yBase, z0), new THREE.Vector3(x1, yTop + 0.3, z1)));
}
const faceW = (b, x, y, z) => b.at(x, y, z, -Math.PI / 2); // wall facing -x, local x = world z
const faceS = (b, x, y, z) => b.at(x, y, z, 0); // wall facing +z, local x = world x

function roofStuff(b, x, y, z) {
  const k = rnd();
  b.at(x, y, z, rnd(6.28));
  if (k < 0.35) { // water tank
    b.geo(CYL, pick(['#e8e6df', '#4b8fc0', '#e8c65a']), 0, 0.75, 0, 0.42, 0.95, 0.42);
    b.box(0, 0.15, 0, 0.9, 0.25, 0.9, WOOD);
  } else if (k < 0.6) { // dish
    b.geo(CYL, '#8c8f99', 0, 0.45, 0, 0.04, 0.9, 0.04);
    b.geo(CONE, '#e9e6e2', 0, 0.95, 0.1, 0.55, 0.22, 0.55, -2.1);
  } else if (k < 0.8) { // stair hut
    b.box(0, 0.9, 0, 1.7, 1.9, 1.7, pick(MUD), { low: 0.85 });
    b.box(0, 0.85, 0.86, 0.8, 1.6, 0.06, pick([BLUE, TEAL, WOOD]));
  }
}

/* ---------- terrain ---------- */
const rise = z => z > -18 ? 0 : z > -30 ? (-18 - z) / 12 * 5 : z > -42 ? 5 : z > -54 ? 5 + (-42 - z) / 12 * 4.5 : z > -62 ? 9.5 : 9.5 - (-62 - z) * 0.3;
function terrain(x, z) {
  const t = smooth(-z, 43, 46);
  const right = 3.2 + 12.5 * t;
  const left = -3 - 9.5 * (smooth(-z, 29, 30.5) - smooth(-z, 42, 43.5)) + 3 * t;
  let y = rise(z) - 0.55;
  if (x > right) y += (x - right) * 0.52;
  if (x < left) y -= 1.6 + (left - x) * 0.46;
  y += Math.sin(x * 0.31) * Math.cos(z * 0.27) * 0.35 * Math.min(1, Math.abs(x) / 12);
  return clamp(y, -30, 60);
}

/* ---------- foliage ---------- */
function foliage(list) {
  const leafTex = canvasTex(256, 256, (g, w) => {
    for (let k = 0; k < 34; k++) {
      const a = rnd(6.28), r = Math.sqrt(rnd()) * w * 0.31, v = 222 + Math.floor(rnd(33));
      g.save(); g.translate(w / 2 + Math.cos(a) * r, w / 2 + Math.sin(a) * r); g.rotate(a + rnd(-0.8, 0.8));
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.beginPath(); g.moveTo(-34, 0); g.quadraticCurveTo(-2, -31, 40, 0); g.quadraticCurveTo(-2, 31, -34, 0); g.fill(); g.restore();
    }
  });
  const p = [], n = [], c = [], uv = [], ix = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), q = new THREE.Vector3(), nn = new THREE.Vector3();
  for (const m of list) {
    for (let k = 0; k < m.n; k++) {
      nn.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize();
      const r = 0.55 + 0.45 * Math.sqrt(rnd());
      q.set(m.x + nn.x * m.rx * r, m.y + nn.y * m.ry * r, m.z + nn.z * m.rx * r);
      const s = m.s * rnd(0.75, 1.25);
      a.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).cross(nn).normalize();
      b.copy(nn).lerp(a, 0.5).cross(a).normalize();
      const col = new THREE.Color(pick(m.colors)).multiplyScalar(0.82 + 0.25 * (nn.y * 0.5 + 0.5));
      const o = p.length / 3;
      for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        p.push(q.x + (a.x * u + b.x * v) * s, q.y + (a.y * u + b.y * v) * s, q.z + (a.z * u + b.z * v) * s);
        n.push(nn.x, nn.y, nn.z); c.push(col.r, col.g, col.b); uv.push(u / 2 + 0.5, v / 2 + 0.5);
      }
      ix.push(o, o + 1, o + 2, o, o + 2, o + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(ix);
  const mesh = new THREE.Mesh(g, toon({ map: leafTex, alphaTest: 0.35, vertexColors: true, side: THREE.DoubleSide, emissive: 0x2c3606 }, { wind: '.045', flatNormals: true, paint: 0.05, rim: -0.42 }));
  mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: leafTex, alphaTest: 0.5 });
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
function tree(b, masses, x, y, z, h, r, colors, lean = 0) {
  b.at().geo(cyl(0.6, 1, 1, 7), '#6d4a43', x + lean / 2, y + h / 2, z, 0.2, h, 0.2, 0, 0, -lean / h);
  for (let k = 0; k < 6; k++) {
    const a = k * 1.05 + rnd(0.5), q = k ? r * 0.62 : 0, ox = Math.cos(a) * q, oz = Math.sin(a) * q, oy = k ? rnd(-0.25, 0.55) * r : r * 0.75;
    masses.push({ x: x + lean + ox, y: y + h + oy, z: z + oz, rx: r * rnd(0.42, 0.6), ry: r * rnd(0.34, 0.46), n: 64, s: r * 0.19, colors });
    const L = Math.hypot(ox, oy + 0.6, oz), dir = new THREE.Vector3(ox, oy + 0.6, oz).normalize();
    const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir));
    b.geo(cyl(0.4, 1, 1, 5), '#6d4a43', x + lean + ox / 2, y + h - 0.6 + (oy + 0.6) / 2, z + oz / 2, 0.09, L, 0.09, e.x, e.y, e.z);
  }
}
const LEAF = ['#7fb04a', '#94bf4f', '#68a04c', '#b2cc58'], GOLD = ['#e8b93f', '#d9a53a', '#f0cb59', '#c2b44a'];

/* ---------- cloth, carpets, signs ---------- */
function carpetTex() {
  return canvasTex(256, 384, (g, w, h) => {
    g.fillStyle = '#9d2a2a'; g.fillRect(0, 0, w, h);
    const ring = (i, c, t) => { g.strokeStyle = c; g.lineWidth = t; g.strokeRect(i, i, w - 2 * i, h - 2 * i); };
    ring(6, '#2a2440', 12); ring(22, '#e6c9a0', 5); ring(36, '#2f3560', 14); ring(50, '#e6c9a0', 3);
    for (let y = 92; y < h - 60; y += 66) for (const x of [w / 2 - 42, w / 2 + 42]) {
      for (const [r, c] of [[30, '#2a2440'], [23, '#e6c9a0'], [17, '#c2452f'], [8, '#2a2440']]) {
        g.fillStyle = c; g.beginPath();
        for (let k = 0; k < 8; k++) g.lineTo(x + Math.cos((k + 0.5) * Math.PI / 4) * r, y + Math.sin((k + 0.5) * Math.PI / 4) * r);
        g.fill();
      }
    }
    for (let k = 22; k < w - 20; k += 14) { g.fillStyle = '#e6c9a0'; g.fillRect(k, 33, 6, 6); g.fillRect(k, h - 39, 6, 6); }
  });
}
function sign(text, sub, w, h, bg, fg) {
  return canvasTex(512, Math.round((512 * h) / w), (g, W, H) => {
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.strokeStyle = fg; g.lineWidth = 8; g.strokeRect(14, 14, W - 28, H - 28);
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
    g.font = `bold ${H * 0.5}px "Noto Naskh Arabic","Segoe UI","Geeza Pro",Tahoma,sans-serif`;
    g.fillText(text, W / 2, H * 0.43);
    g.direction = 'ltr'; g.font = `600 ${H * 0.15}px "Segoe UI",Arial,sans-serif`; g.fillText(sub, W / 2, H * 0.8);
  });
}
export const KITES = [
  { name: 'red', color: '#e2463a', mark: '#fff1dc' },
  { name: 'yellow', color: '#f5c332', mark: '#b3452e' },
  { name: 'green', color: '#3fa65f', mark: '#f7f0d0' },
  { name: 'pink', color: '#f08fb0', mark: '#7b3a78' },
  { name: 'blue', color: '#2f86d6', mark: '#eef6ff' },
];
/** Same artwork for the paper and its tinted shadow; each kite has its own mark, so colour is never the only clue. */
export function kiteTex(i, shadow, k = KITES[i]) {
  return canvasTex(256, 256, (g, w) => {
    if (shadow) g.filter = 'blur(3px)';
    g.translate(w / 2, w / 2);
    g.beginPath(); g.moveTo(0, -112); g.lineTo(116, -8); g.lineTo(0, 104); g.lineTo(-116, -8); g.closePath();
    const base = new THREE.Color(k.color), mark = new THREE.Color(k.mark);
    if (shadow) { base.lerp(new THREE.Color('#4a3560'), 0.42); mark.lerp(base, 0.45); }
    g.fillStyle = '#' + base.getHexString(); g.fill(); g.save(); g.clip();
    g.fillStyle = g.strokeStyle = '#' + mark.getHexString(); g.lineWidth = 20;
    const m = k.art ? -1 : i; // a painted kite replaces the mark
    if (k.art) { g.globalAlpha = shadow ? 0.5 : 1; g.drawImage(k.art, -w / 2, -w / 2, w, w); g.globalAlpha = 1; }
    if (m === 0) { g.beginPath(); g.arc(0, -8, 40, 0, 7); g.fill(); }
    if (m === 1) for (const y of [-52, -8, 36]) g.fillRect(-128, y - 9, 256, 18);
    if (m === 2) for (const y of [-20, 30]) { g.beginPath(); g.moveTo(-90, y + 46); g.lineTo(0, y - 20); g.lineTo(90, y + 46); g.stroke(); }
    if (m === 3) { g.fillRect(-10, -128, 20, 256); g.fillRect(-128, -18, 256, 20); }
    if (m === 4) { g.beginPath(); for (let q = 0; q < 10; q++) { const r = q % 2 ? 20 : 50, a = -Math.PI / 2 + q * Math.PI / 5; g.lineTo(Math.cos(a) * r, -8 + Math.sin(a) * r); } g.fill(); }
    if (m === 5) for (const [x, s] of [[-52, 0.75], [0, 1], [52, 0.75]]) { g.save(); g.translate(x, -14); g.scale(s, s); g.beginPath(); g.moveTo(-26, -26); g.lineTo(-11, -8); g.lineTo(0, -32); g.lineTo(11, -8); g.lineTo(26, -26); g.quadraticCurveTo(28, 22, 0, 24); g.quadraticCurveTo(-28, 22, -26, -26); g.fill(); g.fillRect(-3, 20, 6, 34); g.restore(); } // tulips
    if (m === 6) { g.beginPath(); g.arc(0, -8, 27, 0, 7); g.fill(); for (let q = 0; q < 12; q++) { g.save(); g.translate(0, -8); g.rotate(q * Math.PI / 6); g.beginPath(); g.moveTo(-7, -35); g.lineTo(0, -66); g.lineTo(7, -35); g.fill(); g.restore(); } }
    if (m === 7) { g.lineWidth = 16; g.beginPath(); g.moveTo(0, -84); g.lineTo(88, -8); g.lineTo(0, 78); g.lineTo(-88, -8); g.closePath(); g.stroke(); g.lineWidth = 6; g.beginPath(); g.moveTo(0, -60); g.lineTo(62, -8); g.lineTo(0, 54); g.lineTo(-62, -8); g.closePath(); g.stroke(); }
    if (m === 8) { g.lineWidth = 7; for (let q = -256; q <= 256; q += 34) { g.beginPath(); g.moveTo(q - 128, -128); g.lineTo(q + 128, 128); g.moveTo(q + 128, -128); g.lineTo(q - 128, 128); g.stroke(); } }
    if (m === 9) { for (let q = 0; q < 8; q++) { g.save(); g.translate(0, -8); g.rotate(q * Math.PI / 4); g.beginPath(); g.ellipse(0, -30, 12, 24, 0, 0, 7); g.fill(); g.restore(); } g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.arc(0, -8, 13, 0, 7); g.fill(); }
    g.restore();
    if (!shadow) { g.strokeStyle = 'rgba(80,45,40,.75)'; g.lineWidth = 5; g.beginPath(); g.moveTo(0, -112); g.lineTo(0, 104); g.moveTo(-116, -8); g.quadraticCurveTo(0, -90, 116, -8); g.stroke(); }
  });
}

/* ---------- build ---------- */
export function buildWorld(scene) {
  const b = new Builder(), masses = [], out = {};

  /* lane, steps, terrace, alley */
  for (let z = 10; z > -18; z -= 1) for (let x = -2.6; x < 2.4; x += 1)
    b.box(x + 0.5, -0.3, z - 0.5, 1, 0.6, 1, new THREE.Color('#dcbd92').multiplyScalar(rnd(0.94, 1.04)), { edge: false });
  b.box(-2.12, 0.004, -4, 0.3, 0.02, 28, '#7d6f74', { edge: false }); // water channel
  for (let k = 0; k < 90; k++) b.geo(BUD, pick(['#b99a78', '#e2cba6', '#a58a78']), rnd(-2.3, 2.2), 0.01, rnd(-17, 9), rnd(0.02, 0.07), 0.025, rnd(0.02, 0.07), 0, rnd(3));
  const stair = (n, fn) => { for (let k = 0; k < n; k++) fn(k, (k + 0.5) / n); };
  stair(25, (k, t) => b.box(-0.1, 5 * t - 1.0, -18 - 12 * t, 5.0, 2.1, 12 / 25 + 0.02, k % 5 ? '#d6c09c' : '#cdb08c'));
  for (let x = -12; x < 3; x += 1.5) for (let z = -42; z < -30; z += 1.5)
    b.box(x + 0.75, 4.75, z + 0.75, 1.5, 0.5, 1.5, new THREE.Color('#dcc39c').multiplyScalar(rnd(0.93, 1.04)), { edge: rnd() < 0.5 });
  b.box(-4.5, 2.2, -36, 15, 4.8, 12, '#c69b72', { low: 0.8 }); // terrace retaining wall
  stair(22, (k, t) => b.box(1.65, 5 + 4.5 * t - 1.0, -42 - 12 * t, 2.6, 2.1, 12 / 22 + 0.02, k % 4 ? '#cdb493' : '#bf9d7c'));
  b.box(1.9, 8.5, -56, 3.2, 2, 4.2, '#d6bb92');
  stair(12, (k, t) => b.box(2.9 + 3 * t, 9.5 + 2.5 * t - 1.0, -56.7, 0.27, 2.1, 1.7, '#b98a5e'));

  /* parapets on the open valley side */
  const parapet = (x0, x1, z0, z1, y, h = 0.85, c = '#d9b183') => {
    b.box((x0 + x1) / 2, y + h / 2 - 0.4, (z0 + z1) / 2, x1 - x0, h + 0.8, z1 - z0, c, { low: 0.85 });
    b.box((x0 + x1) / 2, y + h + 0.04, (z0 + z1) / 2, x1 - x0 + 0.1, 0.1, z1 - z0 + 0.1, '#c7996c');
  };
  parapet(-2.75, -2.4, -18, 3.4, 0);
  for (let k = 0; k < 6; k++) parapet(-2.75, -2.4, -20 - 2 * k, -18 - 2 * k, (k + 0.5) / 6 * 5 + 0.15);
  parapet(-12.1, -11.75, -42, -30, 5); parapet(-12.1, -2.4, -30.3, -29.95, 5); parapet(-12.1, 0.4, -42.35, -42, 5);
  for (let k = 0; k < 6; k++) parapet(0.1, 0.45, -44 - 2 * k, -42 - 2 * k, 5 + (k + 0.5) / 6 * 4.5 + 0.1, 1.0);
  parapet(0.1, 0.45, -61, -54, 9.5); parapet(2.95, 5.8, -58.3, -57.95, 9.5, 0.9);
  garden(b, masses, parapet, out);

  /* right side of the lane */
  house(b, 2.4, 8.6, 4, 11, -1, 4.6, '#f0e4cc');
  faceW(b, 2.4, 0, 7.6); doorAt(b, -1.4, 1.1, 2.1, TEAL); windowAt(b, 1.2, 1.6, 1.1, 1.1, TEAL, { pot: true }); windowAt(b, -1, 3.5, 1.5, 1, TEAL); beams(b, -3.2, 3, 4.35, 9);
  house(b, 3.6, 8.6, -3, 4, -1, 3.9, '#dcae7c', { block: false }); // bakery
  b.at().box(3.0, 3.25, 0.5, 1.3, 1.3, 7, '#e2b98a');
  for (const z of [3.75, -2.75]) b.box(3.0, 1.3, z, 1.3, 2.6, 0.5, '#d9a878', { low: 0.8 });
  WALLS.push(new THREE.Box3(new THREE.Vector3(2.4, -1, -3), new THREE.Vector3(8.6, 4, 4)));
  b.box(2.75, 0.45, 0.2, 0.75, 0.95, 5, '#c98d5f', { low: 0.75 }); b.box(2.7, 0.95, 0.2, 0.95, 0.07, 5.2, WOOD);
  const naan = (x, y, z, rx, ry, rz) => { b.geo(CYL, '#e7b262', x, y, z, 0.17, 0.03, 0.4, rx, ry, rz); };
  for (let k = 0; k < 11; k++) naan(2.55 + (k % 2) * 0.2, 1.02 + (k % 3) * 0.035, -1.9 + k * 0.4, 0, 1.3 + rnd(-0.2, 0.2), 0);
  b.box(2.55, 2.42, 0.3, 0.04, 0.04, 4.6, '#5a4a52');
  for (let k = 0; k < 8; k++) naan(2.55, 2.0, -1.6 + k * 0.52, Math.PI / 2, 0, Math.PI / 2);
  b.geo(CYL, '#b8744a', 3.3, 0.6, -1.6, 0.25, 1.2, 0.4); b.geo(CYL, '#ffb04a', 3.3, 1.21, -1.6, 0.2, 0.02, 0.3); // tandoor
  for (let k = 0; k < 7; k++) b.box(1.95, 2.62, -2.5 + k, 1.25, 0.05, 1, k % 2 ? '#f2e6cf' : RED, { rz: 0.28, edge: false });

  house(b, 2.4, 8.6, -9.2, -3, -1, 3.7, '#d9ad7b'); // the house with the blue door
  faceW(b, 2.4, 0, -6); windowAt(b, 1.9, 1.7, 1.0, 1.1, BLUE, { pot: true }); windowAt(b, -2.0, 1.7, 0.8, 1.1, BLUE); beams(b, -2.8, 2.8, 3.45, 8);
  b.box(0, 1.15, 0.02, 1.5, 2.5, 0.14, WOOD); b.box(0, 0.05, 0.3, 1.8, 0.14, 0.6, STONE);
  geranium(b, 1.15, 0, 0.35, 1.7); geranium(b, -1.2, 0, 0.3, 1.5);
  house(b, 4.2, 9, -9, -4, 3.5, 6.4, '#e6c79b'); faceW(b, 4.2, 3.5, -6.4); windowAt(b, 0, 1.6, 1.6, 1.1, TEAL, { pot: true });

  house(b, 2.4, 8.6, -18, -9.2, -1, 5.2, '#cfe0d6'); // kite shop
  faceW(b, 2.4, 0, -13.6); b.box(-0.4, 1.35, 0.02, 4.4, 2.3, 0.1, '#3a7f86'); b.box(-0.4, 1.35, 0.06, 4.1, 2.0, 0.06, '#43506e', { edge: false });
  b.box(-0.4, 0.35, 0.35, 4.4, 0.7, 0.6, '#b9784d', { low: 0.8 }); doorAt(b, 3.0, 1.0, 2.1, '#3a7f86');
  windowAt(b, -2, 4.1, 1.2, 1.1, '#3a7f86', { pot: true }); windowAt(b, 1.5, 4.1, 1.2, 1.1, '#3a7f86'); beams(b, -4, 4, 4.95, 11);
  for (let k = 0; k < 6; k++) { // spools of string on the counter
    b.geo(CYL, KITES[k % 5].color, -2 + k * 0.62, 0.82, 0.42, 0.11, 0.22, 0.11, 0, 0, Math.PI / 2);
    for (const s of [-1, 1]) b.geo(CYL, WOOD, -2 + k * 0.62 + s * 0.12, 0.82, 0.42, 0.16, 0.03, 0.16, 0, 0, Math.PI / 2);
  }

  /* beside the steps */
  house(b, 2.5, 8.6, -24, -18, 0, 6.6, '#e3bd90'); faceW(b, 2.5, 0, -21); windowAt(b, 0.6, 4.3, 1.2, 1.1, BLUE, { pot: true }); beams(b, -2.6, 2.6, 6.3, 7);
  house(b, 2.5, 8.6, -30, -24, 1, 9.2, '#eed9b4'); faceW(b, 2.5, 0, -27); windowAt(b, -0.5, 6.6, 1.6, 1.2, TEAL, { pot: true }); beams(b, -2.7, 2.7, 8.9, 7);

  /* the whitewashed wall that catches the shadows */
  house(b, 3, 9.5, -42, -30, 4, 10.6, '#fbf3e2');
  b.at().box(2.97, 5.35, -36, 0.08, 0.7, 12, '#7fb9c4', { edge: false });
  faceW(b, 3, 5, -36); beams(b, -5.7, 5.7, 5.3, 14);

  /* alley */
  house(b, 3, 9.5, -52.8, -42, 4, 10.2, '#cf9f70'); faceW(b, 3, 0, -47); windowAt(b, 1, 8.8, 0.9, 1, BLUE); beams(b, -5, 5, 9.9, 9);
  house(b, -7.5, 0.1, -50, -42.6, 0, 7.9, '#e0b98c'); faceS(b, -3.8, 5, -42.6); windowAt(b, -1.8, 1.6, 1.1, 1.1, BLUE); windowAt(b, 1.4, 1.6, 1.1, 1.1, BLUE); roofStuff(b, -5, 7.9, -47);

  /* the roof */
  house(b, 5.8, 13.2, -62, -53, 3, 11.7, '#e6c193', { block: false });
  b.at().box(9.5, 11.85, -57.5, 7.4, 0.34, 9, '#e7cda4');
  for (const [x, z, sx, sz] of [[13.05, -57.5, 0.3, 9], [9.5, -61.9, 7.4, 0.3], [9.5, -53.15, 7.4, 0.3], [5.95, -60, 0.3, 4], [5.95, -54.5, 0.3, 2.6]]) b.box(x, 12.2, z, sx, 0.75, sz, '#d8ae80', { low: 0.85 });
  b.at(10.9, 12.02, -60.4).box(0, 0.06, 0, 1.5, 0.08, 1.1, WOOD); // apricots drying
  for (let k = 0; k < 46; k++) b.geo(BUD, pick(['#f0962e', '#e57a25', '#f7b34c']), rnd(-0.65, 0.65), 0.13, rnd(-0.45, 0.45), 0.065, 0.05, 0.065, rnd(3));
  b.at(11.8, 12.02, -54.4).box(0, 0.1, 0, 1.6, 0.2, 0.8, '#b93b3b').box(0.5, 0.3, 0, 0.45, 0.25, 0.7, '#2f5f95', { rz: 0.2 });
  BLOCKS.push({ x: 10.9, z: -60.4, r: 1.0, y: 12 }, { x: 11.8, z: -54.4, r: 0.9, y: 12 });

  /* terrace: tea left out, pump, pots */
  b.at(-9.2, 5, -38.2).box(0, 0.24, 0, 2.6, 0.12, 1.7, WOOD);
  for (const s of [-1, 1]) for (const q of [-1, 1]) b.box(s * 1.2, 0.1, q * 0.75, 0.1, 0.3, 0.1, WOOD);
  b.geo(BALL, '#3f8fb0', 0.3, 0.46, 0.1, 0.17, 0.14, 0.17).geo(CONE, '#3f8fb0', 0.3, 0.6, 0.1, 0.06, 0.1, 0.06).geo(CYL, '#3f8fb0', 0.5, 0.48, 0.1, 0.025, 0.2, 0.025, 0, 0, -0.9);
  for (const x of [-0.2, -0.5]) b.geo(CYL, '#c8702c', x, 0.39, 0.2, 0.045, 0.13, 0.045);
  BLOCKS.push({ x: -9.2, z: -38.2, r: 1.6, y: 5 });
  b.at(-3.4, 5, -31.1).geo(CYL, '#4b7f96', 0, 0.5, 0, 0.09, 1, 0.09).box(0.25, 0.95, 0, 0.8, 0.06, 0.06, '#4b7f96', { rz: 0.35 }).box(0, 0.05, 0.3, 0.9, 0.1, 1, STONE);
  BLOCKS.push({ x: -3.4, z: -31.1, r: 0.7, y: 5 });
  for (const z of [-30.6, -41.4]) geranium(b.at(2.6, 5, z), 0, 0, 0, 1.8);

  /* pomegranate barrow and bicycle */
  b.at(-1.75, 0, -8.2, 0.08).box(0, 0.75, 0, 0.95, 0.1, 2, WOOD).box(-0.45, 0.88, 0, 0.06, 0.2, 2, '#3b8fa5').box(0.45, 0.88, 0, 0.06, 0.2, 2, '#3b8fa5');
  for (const z of [-0.75, 0.75]) for (const s of [-1, 1]) b.geo(new THREE.TorusGeometry(0.3, 0.045, 6, 16), DARK, s * 0.5, 0.33, z, 1, 1, 1, 0, Math.PI / 2);
  for (let k = 0; k < 70; k++) { const l = k < 40 ? 0 : k < 60 ? 1 : 2; b.geo(BALL, pick(['#c93a35', '#d9503a', '#b22e3a', '#e2704a']), rnd(-0.33, 0.33) * (1 - l * 0.25), 0.88 + l * 0.13, rnd(-0.85, 0.85) * (1 - l * 0.2), 0.095, 0.095, 0.095); }
  for (const z of [-8.9, -8.2, -7.5]) BLOCKS.push({ x: -1.75, z, r: 0.85, y: 0 });
  b.at(-0.95, 0, -2.4, Math.PI / 2 + 0.06);
  for (const x of [-0.52, 0.52]) b.geo(new THREE.TorusGeometry(0.33, 0.025, 6, 20), DARK, x, 0.35, 0);
  for (const [x, y, l, r] of [[0, 0.75, 0.75, 1.5], [-0.2, 0.55, 0.6, 0.45], [0.25, 0.55, 0.62, -0.5], [-0.3, 0.35, 0.45, 1.57]]) b.geo(CYL, '#2f7f6a', x, y, 0, 0.02, l, 0.02, 0, 0, r);
  b.box(-0.25, 0.9, 0, 0.26, 0.06, 0.14, DARK).box(0.48, 1.0, 0, 0.04, 0.04, 0.55, '#8c8f99');
  BLOCKS.push({ x: -0.95, z: -2.4, r: 0.6, y: 0 });

  /* left house that frames the first shot */
  house(b, -9, -2.6, 3.4, 10.5, -6, 4.3, '#c99468'); b.at(-2.6, 0, 6.8, Math.PI / 2); windowAt(b, -0.6, 1.7, 1.1, 1.1, TEAL, { pot: true }); beams(b, -3.2, 3.2, 4.05, 9);

  /* trees */
  tree(b, masses, -5.6, -4, -15.5, 5.3, 2.2, LEAF, 0.4);
  tree(b, masses, -11, 4.4, -31.4, 4.3, 2.5, LEAF, -0.5);
  tree(b, masses, -8, -5, 0, 6.4, 2.6, GOLD);
  tree(b, masses, -10, -5, -22, 6, 2.6, LEAF);
  tree(b, masses, 11.2, 5, -16, 4.6, 2.6, LEAF);
  for (let k = 0; k < 15; k++) { // poplars
    const x = k < 9 ? -14 - k * 4.3 + rnd(-1, 1) : 18 + (k - 9) * 5, z = k < 9 ? -20 - rnd(40) : -45 - rnd(25), y = terrain(x, z);
    b.at().geo(cyl(0.5, 1, 1, 6), '#8a6a58', x, y + 1.5, z, 0.16, 4, 0.16);
    for (let q = 0; q < 4; q++) masses.push({ x, y: y + 3 + q * 1.7, z, rx: 0.95 - q * 0.17, ry: 1.3, n: 34, s: 0.45, colors: k % 3 ? GOLD : LEAF });
  }
  BLOCKS.push({ x: -11, z: -31.4, r: 0.7, y: 5 });

  /* hillside houses */
  const spots = [[-5.8, 7, 7, 8], [-3.7, -46.3, 8, 8], [-5.4, -15.5, 1, 1], [-8, 0, 1, 1], [-10, -22, 1, 1], [11.2, -16, 1, 1], [23, -74, 14, 14], [-2.4, -67, 17, 15]];
  const free = (x, z, w, d) => !spots.some(s => Math.abs(s[0] - x) < (s[2] + w) / 2 + 0.4 && Math.abs(s[1] - z) < (s[3] + d) / 2 + 0.4);
  const tryHouse = (x, z) => {
    const w = rnd(4.5, 7.5), d = rnd(4.5, 7);
    const nearRoute = x + w / 2 > -13.5 && x - w / 2 < 10.5 && z - d / 2 < 13 && z + d / 2 > -66;
    if (nearRoute && !(x + w / 2 < -4 && (z - d / 2 > -28 || z + d / 2 < -45))) return;
    if (x - w / 2 < 17 && x > 0 && z < -42 && z > -70) return;
    if (!free(x, z, w, d)) return;
    const y = terrain(x, z), h = rnd(2.6, 4.2);
    if (x < 14 && z < -30 && x > -45 && y + h > 11.2 - Math.max(0, x - 2)) return; // keep the sun on the roof and terrace
    spots.push([x, z, w, d]);
    const tone = pick([BLUE, BLUE, TEAL, WOOD, '#e9e2d2']);
    house(b, x - w / 2, x + w / 2, z - d / 2, z + d / 2, y - 5, y + h, rnd() < 0.7 ? pick(MUD) : pick(PAINT), { block: false });
    const n = Math.floor(d / 2), m = Math.floor(w / 2);
    for (let k = 0; k < n; k++) if (rnd() < 0.85) { faceW(b, x - w / 2, y, z); windowAt(b, -d / 2 + (d * (k + 0.5)) / n, h * 0.58, 0.9, 1, tone, { lit: rnd() < 0.12 }); }
    for (let k = 0; k < m; k++) if (rnd() < 0.8) { faceS(b, x, y, z + d / 2); windowAt(b, -w / 2 + (w * (k + 0.5)) / m, h * 0.58, 0.9, 1, tone, { lit: rnd() < 0.2 }); }
    if (rnd() < 0.8) roofStuff(b, x + rnd(-1, 1), y + h, z + rnd(-1, 1));
  };
  for (let k = 0; k < 520; k++) tryHouse(rnd(10, 62), rnd(-105, 14));
  for (let k = 0; k < 320; k++) tryHouse(rnd(-60, -5), rnd(-110, 12));
  for (let k = 0; k < 120; k++) tryHouse(rnd(-20, 30), rnd(-125, -64));

  /* turquoise dome: the landmark seen from the lane and the terrace */
  const dy = terrain(23, -74) + 2;
  b.at(23, dy, -74).box(0, 1.5, 0, 9, 9, 9, '#f3e6cb', { low: 0.8 }).geo(CYL, '#3f9fae', 0, 7, 0, 3.5, 2.2, 3.5);
  b.geo(new THREE.SphereGeometry(1, 24, 12, 0, 6.29, 0, 1.75), '#36b3bd', 0, 8.6, 0, 3.9, 4.3, 3.9).geo(CONE, '#e6bb58', 0, 13.5, 0, 0.16, 1.6, 0.16);
  for (const r of [0, -Math.PI / 2]) {
    b.at(23, dy, -74, r).box(0, 5.3, 4.5, 9.1, 0.8, 0.1, '#3f9fae').box(0, 4.4, 4.5, 9.1, 0.2, 0.1, '#e6bb58');
    for (const x of [-3, 0, 3]) b.box(x, 1.6, 4.5, 1.7, 3.6, 0.1, '#3f9fae').box(x, 1.4, 4.56, 1.2, 3, 0.1, '#5b5f86').geo(CYL, '#5b5f86', x, 2.9, 4.56, 0.6, 0.1, 0.6, Math.PI / 2);
  }
  b.at(23, dy, -74);
  for (const x of [-5.5, 5.5]) b.geo(CYL, '#f3e6cb', x, 5, 5.5, 0.75, 16, 0.75).geo(CYL, '#36b3bd', x, 11.5, 5.5, 1.05, 0.5, 1.05).geo(new THREE.SphereGeometry(1, 12, 8), '#36b3bd', x, 13.6, 5.5, 0.8, 1.2, 0.8);

  const mat = toon({ vertexColors: true });
  scene.add(b.mesh(mat), b.lines(), foliage(masses));

  out.swing.add(out.swingParts.mesh(mat)); scene.add(out.swing);

  /* terrain */
  const tg = new THREE.PlaneGeometry(150, 170, 100, 112); tg.rotateX(-Math.PI / 2); tg.translate(0, 0, -58);
  const tp = tg.attributes.position, tc = [];
  for (let k = 0; k < tp.count; k++) { tp.setY(k, terrain(tp.getX(k), tp.getZ(k))); C.set(pick(['#c9a577', '#c39d6e', '#b8a06a'])).toArray(tc, k * 3); }
  tg.setAttribute('color', new THREE.Float32BufferAttribute(tc, 3)); tg.computeVertexNormals();
  const tm = new THREE.Mesh(tg, mat); tm.receiveShadow = true; scene.add(tm);

  /* valley city */
  let vs = 91; const vr = (lo, hi) => { vs = (vs * 16807) % 2147483647; return lo + (vs / 2147483647) * (hi - lo); }; // its own dice, so the hill itself never changes
  const city = new THREE.InstancedMesh(BOX, toon({}, { paint: 0.03, windows: true }), 3300), im = new THREE.Matrix4(), roofs = out.roofs = [];
  const SHRINE = [-118, -84]; let boxes = 0; const cube = (x, y, z, sx, sy, sz, ry, color) => { im.compose(P.set(x, y, z), Q.setFromEuler(E.set(0, ry, 0)), S.set(sx, sy, sz)); city.setMatrixAt(boxes, im); city.setColorAt(boxes++, C.set(color)); };
  for (let k = 0; k < 2600; k++) {
    const x = -62 - Math.pow(rnd(), 0.7) * 330, z = rnd(-400, 110), h = rnd(2, 6) + (rnd() < 0.04 ? rnd(6, 14) : 0), ry = pick([0, 0.2, -0.15]), sx = rnd(5, 12), sz = rnd(5, 12), color = rnd() < 0.8 ? pick(MUD) : pick(PAINT);
    if (Math.abs(x - riverX(z)) < 15 || Math.hypot(x - SHRINE[0], z - SHRINE[1]) < 25) continue; // room for the river and the shrine
    cube(x, -30 + h / 2, z, sx, h, sz, ry, color); // every box also keeps its place in the list below
    roofs.push({ x, z, top: -30 + h, r: Math.max(sx, sz) / 2 });
  }
  for (const r of roofs) if (boxes < 3300 && vr(0, 1) < 0.34) cube(r.x + vr(-0.4, 0.4) * r.r, r.top + 0.95, r.z + vr(-0.4, 0.4) * r.r, 2.1, 1.9, 1.8, 0, pick2(MUD, vr(0, 1))); // stair heads
  city.count = boxes; city.frustumCulled = false; scene.add(city);
  const plain = toon({}, { paint: 0.05 }), many = (geo, n, fn) => { const m = new THREE.InstancedMesh(geo, plain, n); let k = 0; for (let t = 0; t < n * 4 && k < n; t++) { const it = fn(); if (!it) continue; im.compose(P.set(it[0], it[1], it[2]), Q.setFromEuler(E.set(0, it[0], 0)), S.set(it[3], it[4], it[5])); m.setMatrixAt(k, im); m.setColorAt(k++, C.set(it[6])); } m.count = k; m.frustumCulled = false; scene.add(m); };
  const inValley = () => [vr(-330, -64), vr(-340, 90)], clear = (x, z, pad) => !roofs.some(r => Math.abs(r.x - x) < r.r + pad && Math.abs(r.z - z) < r.r + pad);
  many(new THREE.SphereGeometry(1, 9, 7), 420, () => { const [x, z] = inValley(), bank = vr(0, 1) < 0.45, X = bank ? riverX(z) + (vr(0, 1) < 0.5 ? -1 : 1) * vr(11, 14.5) : x; if (!clear(X, z, 0.6) || (X > -112 && z < -40 && z > -84)) return null; const tall = vr(0, 1) < 0.6, h = tall ? vr(3.4, 5.4) : vr(1.7, 2.6); return [X, -30 + h * 0.95, z, tall ? h * 0.27 : h * 0.8, h, tall ? h * 0.27 : h * 0.8, pick2(['#8fae55', '#6f9a50', '#b3b957', '#dcae4e'], vr(0, 1))]; }); // poplars and orchard trees
  many(CYL, 240, () => { const r = roofs[Math.floor(vr(0, roofs.length))]; return [r.x + vr(-0.5, 0.5) * r.r, r.top + 0.6, r.z + vr(-0.5, 0.5) * r.r, 0.6, 1.2, 0.6, pick2(['#5fa6bd', '#e9e2d2', '#c86b4a'], vr(0, 1))]; }); // water tanks
  many(new THREE.SphereGeometry(1, 14, 7, 0, 6.29, 0, 1.6), 15, () => { const r = roofs[Math.floor(vr(0, roofs.length))]; return r.r < 4.6 ? null : [r.x, r.top - 0.1, r.z, 2.9, 3.1, 2.9, pick2(['#36b3bd', '#f3e6cb', '#4d9fc4'], vr(0, 1))]; }); // small domes
  const sh = new Builder().at(SHRINE[0], -30, SHRINE[1], 0.2);
  sh.box(0, 0.5, 0, 34, 1, 34, '#e6d3ad').box(0, 5, 0, 17, 9, 17, '#f3e6cb', { low: 0.8 }).box(0, 9.7, 0, 17.6, 0.7, 17.6, '#3f9fae').geo(CYL, '#3f9fae', 0, 11.6, 0, 6.2, 3.4, 6.2).geo(new THREE.SphereGeometry(1, 28, 14, 0, 6.29, 0, 1.75), '#36b3bd', 0, 14.6, 0, 7, 7.8, 7).geo(CONE, '#e6bb58', 0, 23.6, 0, 0.3, 3, 0.3);
  for (let k = 0; k < 4; k++) { const a = (k * Math.PI) / 2; sh.at(SHRINE[0], -30, SHRINE[1], 0.2 + a).box(0, 5, 8.6, 6, 8, 0.4, '#3f9fae').box(0, 4.4, 8.85, 4, 6.4, 0.2, '#5b5f86').geo(CYL, '#5b5f86', 0, 7.6, 8.85, 2, 0.2, 2, Math.PI / 2); for (const q of [-1]) sh.geo(CYL, '#f3e6cb', q * 14.5, 9, 14.5, 1.1, 18, 1.1).geo(CYL, '#36b3bd', q * 14.5, 17, 14.5, 1.6, 0.7, 1.6).geo(new THREE.SphereGeometry(1, 12, 8), '#36b3bd', q * 14.5, 19.6, 14.5, 1.2, 2, 1.2); }
  scene.add(sh.mesh(toon({ vertexColors: true })), sh.lines()); roofs.push({ x: SHRINE[0], z: SHRINE[1], top: -7, r: 8, shrine: true });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), toon({ color: '#bfa678' }, { paint: 0.05, valley: true, fields: true }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -30.2; scene.add(floor);

  out.sky = sky(scene); out.ridges = mountains(scene); river(scene, out.sky.uniforms);

  /* carpets on the parapet, rugs, laundry */
  const cTex = carpetTex();
  const hang = (w, h, x, y, z, ry, opts, wind = '0.') => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h, 6, 8), toon({ side: THREE.DoubleSide, ...opts }, { wind, paint: 0.06 }));
    m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; scene.add(m); return m;
  };
  hang(1.25, 1.0, -2.33, 0.42, -3.2, Math.PI / 2, { map: cTex }); hang(1.1, 0.95, -2.33, 0.44, -13, Math.PI / 2, { map: cTex });
  hang(2.3, 1.5, -9.2, 5.32, -38.2, 0, { map: cTex }).rotation.x = -Math.PI / 2;
  hang(2.4, 1.6, 10.8, 12.04, -57, 0, { map: cTex }).rotation.set(-Math.PI / 2, 0, 0.12);
  const lineMat = new THREE.LineBasicMaterial({ color: 0x4a3a48 }), v3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const wire = (a, c, sag) => {
    const pts = [];
    for (let k = 0; k <= 16; k++) { const t = k / 16; pts.push(v3().lerpVectors(a, c, t).add(v3(0, -sag * 4 * t * (1 - t), 0))); }
    scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), lineMat));
  };
  wire(v3(-2.6, 4.2, 4), v3(2.4, 4.6, -10), 0.5); wire(v3(2.5, 6.2, -19), v3(2.4, 4.4, 6), 0.8); wire(v3(6.1, 14, -53.3), v3(12.9, 14, -53.3), 0.2);
  ['#f4efe4', '#3f8fb0', '#f4efe4', '#e6a23c', '#c8573a'].forEach((c, k) => { const h = rnd(0.9, 1.3); hang(0.95, h, 7.1 + k * 1.15, 13.85 - h / 2, -53.3, 0, { color: c }, '.12*(1.-uv.y)'); });
  const poles = new Builder();
  for (const x of [6.1, 12.9]) poles.geo(CYL, WOOD, x, 13, -53.3, 0.04, 2.1, 0.04);
  scene.add(poles.mesh(mat));

  /* signs */
  const wood = toon({ color: WOOD });
  const board = (tex, w, h, x, y, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.08), [0, 1, 2, 3, 4, 5].map(k => k === 4 ? toon({ map: tex }, { paint: 0.05 }) : wood));
    m.position.set(x, y, z); m.rotation.y = -Math.PI / 2; m.castShadow = true; scene.add(m);
  };
  board(sign('نانوایی', 'BAKERY', 3, 0.85, '#1f6f86', '#fff3d6'), 3, 0.85, 2.3, 3.3, 0.5);
  board(sign('گدی‌پران', 'KITES', 2.6, 0.8, '#c8402f', '#fff3d6'), 2.6, 0.8, 2.3, 3.0, -14);

  /* kites for sale outside the shop */
  [[0, -11.3], [1, -12.3], [2, -13.4], [3, -14.5], [0, -15.4]].forEach(([i, z], k) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.95), toon({ map: kiteTex(i), alphaTest: 0.5, side: THREE.DoubleSide }));
    m.position.set(2.2, 1.75 + (k % 2) * 0.15, z); m.rotation.y = -Math.PI / 2; m.castShadow = true; scene.add(m);
  });

  /* the blue door, the light behind it and the sandals: these change on the way back */
  out.door = [];
  for (const s of [-1, 1]) {
    const d = new Builder().box(-s * 0.31, 1.1, 0, 0.6, 2.1, 0.07, BLUE);
    for (const y of [0.6, 1.5]) d.box(-s * 0.31, y, 0.05, 0.4, 0.62, 0.03, '#23668f');
    d.geo(CYL, '#e2b65a', -s * 0.55, 1.05, 0.07, 0.04, 0.03, 0.04, Math.PI / 2);
    const g = new THREE.Group(); g.add(d.mesh(mat), d.lines()); g.position.set(2.28, 0, -6 + s * 0.62); g.rotation.y = -Math.PI / 2; scene.add(g); out.door.push(g);
  }
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(1.24, 2.1), new THREE.MeshBasicMaterial({ color: 0xffd27a }));
  glow.position.set(2.3, 1.12, -6); glow.rotation.y = -Math.PI / 2; scene.add(glow);
  const sb = new Builder();
  for (const s of [-1, 1]) sb.box(0, 0.02, s * 0.085, 0.24, 0.04, 0.1, '#7a4a30', { ry: s * 0.12 }).box(-0.03, 0.065, s * 0.085, 0.06, 0.03, 0.11, '#e0452f', { ry: s * 0.12 });
  out.sandals = new THREE.Group(); out.sandals.add(sb.mesh(mat), sb.lines()); out.sandals.position.set(1.95, 0.13, -6.0); out.sandals.scale.setScalar(1.35); scene.add(out.sandals);
  BLOCKS.push({ x: 2.3, z: -6, r: 0.75, y: 0 });

  /* lamps and lit windows */
  out.lamps = LAMPS.map(([x, y, z]) => {
    const p = new Builder().at(x, y, z).geo(CYL, '#4a4a66', 0, 1.15, 0, 0.045, 2.3, 0.045).box(0, 0.06, 0, 0.3, 0.12, 0.3, STONE).box(0, 2.3, 0, 0.3, 0.05, 0.3, '#4a4a66').geo(CONE, '#4a4a66', 0, 2.82, 0, 0.24, 0.2, 0.24);
    scene.add(p.mesh(mat), p.lines());
    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.38, 0.22), new THREE.MeshBasicMaterial({ color: 0x6a7390 })); glass.position.set(x, y + 2.53, z);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); halo.scale.setScalar(2.6); halo.position.copy(glass.position); halo.visible = false;
    const light = new THREE.PointLight(0xffa850, 0, 13, 1.3); light.position.set(x, y + 2.4, z); light.visible = false;
    scene.add(glass, halo, light); BLOCKS.push({ x, z, r: 0.36, y });
    return { pos: new THREE.Vector3(x, y, z), glass, halo, light, on: false };
  });
  for (let k = PANES.length - 1; k > 0; k--) { const j = Math.floor(rnd(k + 1)); [PANES[k], PANES[j]] = [PANES[j], PANES[k]]; }
  const panes = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0xffc469 }), PANES.length);
  PANES.forEach((m, k) => panes.setMatrixAt(k, m)); panes.computeBoundingSphere(); panes.count = 0; scene.add(panes);
  out.light = f => { lit.value = f; panes.count = Math.round(PANES.length * f); };
  const moodOf = m => {
    const u = out.sky.uniforms;
    for (const k of ['low', 'mid', 'top', 'glow', 'disc']) u[k].value.set(...m[k]);
    u.stars.value = night.value = m.night; glowOf.value.set(m.sun[0]).multiplyScalar(m.sun[1] / 3.5); look.sun.value.set(...m.glow); look.dark.value.set(...m.dark);
    out.sky.clouds.forEach(c => c.color.set(m.cloud)); out.ridges.forEach(r => r.color.set(m.ridge)); scene.fog.color.set(m.fog); out.light(m.lit);
    return m;
  };
  out.mood = name => moodOf(MOODS[name]);
  const ca = new THREE.Color(), cb = new THREE.Color(), blend = (a, b, k) => typeof a === 'number' ? a + (b - a) * k : typeof a === 'string' ? '#' + ca.set(a).lerp(cb.set(b), k).getHexString() : a.map((v, i) => blend(v, b[i], k));
  /** Any moment between two moods, for an evening that really gets dark. */
  out.mix = (a, b, k) => moodOf(Object.fromEntries(Object.keys(MOODS[a]).map(q => [q, blend(MOODS[a][q], MOODS[b][q], k)])));

  out.birds = birds(scene); verge(scene);
  return out;
}

const LAMPS = [[-1.9, 0, -16.6], [-1.85, 5, -30.65], [-11, 5, -41], [2.62, 9.5, -54.3], [-7.8, 9.5, -62]];
const MOODS = {
  day: { dark: [.16, .1, .42], low: [1, .85, .70], mid: [.56, .79, .95], top: [.15, .41, .77], glow: [1, .90, .72], disc: [1, .86, .6], night: 0, lit: 0, cloud: '#ffffff', ridge: '#ffffff', fog: '#f0cfa6', kite: '#ffffff', sun: ['#ffdfae', 3.5], hemi: ['#93acec', '#d9a58c', 1.75] },
  dusk: { dark: [.3, .06, .5], low: [1, .62, .36], mid: [.92, .52, .56], top: [.27, .25, .58], glow: [1, .76, .44], disc: [1, .6, .35], night: 0.25, lit: 0.12, cloud: '#ffbfa6', ridge: '#e9b2b8', fog: '#e9a488', kite: '#ffd9c4', sun: ['#ffae78', 3.4], hemi: ['#8f8ae0', '#c98398', 1.5] },
  night: { dark: [.02, .1, .4], low: [.26, .38, .64], mid: [.12, .19, .40], top: [.04, .07, .20], glow: [.36, .47, .72], disc: [.95, .97, 1], night: 1, lit: 0.03, cloud: '#46558a', ridge: '#43558c', fog: '#2b3b69', kite: '#8390c4', sun: ['#b9d0ff', 2.5], hemi: ['#5c80e6', '#3a4684', 1.3] },
};
let glowT;
export const glowTex = () => glowT ||= canvasTex(128, 128, g => { const r = g.createRadialGradient(64, 64, 2, 64, 64, 64); r.addColorStop(0, 'rgba(255,214,140,.95)'); r.addColorStop(0.25, 'rgba(255,170,80,.4)'); r.addColorStop(1, 'rgba(255,140,60,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });

/** Walled garden behind the alley: an arghawan (Judas tree) in blossom, a small pool and a swing. */
function garden(b, masses, parapet, out) {
  b.at().box(-2.4, 5, -67, 15.2, 8.9, 13.2, '#c69b72', { low: 0.8 }).box(1.7, 8.9, -59.8, 2.9, 1.2, 4, '#d6bb92');
  for (let x = -10; x < 5; x += 1.5) for (let z = -73.5; z < -61; z += 1.5) b.box(x + 0.75, 9.3, z + 0.72, 1.5, 0.4, 1.5, new THREE.Color((x + z) % 3 ? '#a9b56a' : '#b7bd74').multiplyScalar(rnd(0.94, 1.05)), { edge: false });
  for (const [x, z, w, d] of [[1.7, -63, 1.7, 4.6], [-2.6, -64.9, 10, 1.2], [0.2, -67.4, 1.6, 4.4]]) b.box(x, 9.46, z, w, 0.12, d, '#dcc39c');
  parapet(-10.1, -9.75, -73.7, -60.6, 9.5); parapet(-10.1, 5.3, -73.75, -73.4, 9.5); parapet(-10.1, 0.45, -60.95, -60.6, 9.5);
  parapet(2.75, 5.3, -60.95, -60.6, 9.5, 1.3); parapet(4.95, 5.3, -73.7, -60.6, 9.5, 1.3); parapet(2.75, 3.05, -60.7, -58, 9.5, 1);
  for (const x of [0.4, 2.9]) { b.box(x, 10.7, -60.8, 0.42, 2.5, 0.42, '#f3e6cb').box(x, 12, -60.8, 0.56, 0.14, 0.56, '#36a5b5'); BLOCKS.push({ x, z: -60.8, r: 0.4, y: 9.5 }); WALLS.push(new THREE.Box3(new THREE.Vector3(x - 0.35, 9, -61.15), new THREE.Vector3(x + 0.35, 12.3, -60.45))); }
  b.box(1.65, 12.2, -60.8, 3.1, 0.28, 0.42, '#f3e6cb');
  b.at(-5.2, 9.5, -68.6); // pool with blue tiles
  for (const [x, z, w, d] of [[0, 1.5, 3.4, 0.4], [0, -1.5, 3.4, 0.4], [1.5, 0, 0.4, 2.6], [-1.5, 0, 0.4, 2.6]]) b.box(x, 0.15, z, w, 0.4, d, '#4fb0c4');
  b.box(0, 0.12, 0, 2.7, 0.1, 2.7, '#7fd0dd', { edge: false }); BLOCKS.push({ x: -5.2, z: -68.6, r: 2.3, y: 9.5 });
  tree(b, masses, -3.6, 9.4, -71.4, 3.3, 2.5, ['#d868b0', '#e98cc4', '#c45aa6', '#f0a6d2'], -0.4); BLOCKS.push({ x: -3.6, z: -71.4, r: 0.6, y: 9.5 });
  for (let k = 0; k < 80; k++) b.geo(BUD, pick(['#e98cc4', '#f0a6d2']), rnd(-7.5, 0.5), 9.53, rnd(-73, -65), 0.05, 0.012, 0.05, 0, rnd(3));
  for (const [x, z] of [[-9.2, -64], [-9.2, -66.5], [-9.2, -69], [4.4, -62.4], [4.4, -66], [4.4, -70], [-2, -61.4], [-4.5, -61.4]]) geranium(b.at(x, 9.5, z), 0, 0, 0, 2);
  b.at(); const BLADE = cyl(0, 1, 1, 3); // grass and small flowers
  for (let k = 0; k < 520; k++) { const x = rnd(-9.6, 4.7), z = rnd(-73.2, -61.2); if (Math.hypot(x + 5.2, z + 68.6) < 2.5 || (x > 0.7 && x < 2.7 && z > -65.5) || (z > -65.6 && z < -64.2 && x < 2.6) || (Math.abs(x - 0.2) < 0.9 && z > -69.7)) continue; const h = rnd(0.12, 0.34); b.geo(BLADE, pick(['#8fae4a', '#a9c25a', '#75993f']), x, 9.5 + h / 2, z, 0.03, h, 0.03, rnd(-0.3, 0.3), rnd(3), rnd(-0.3, 0.3)); if (k % 6 === 0) b.geo(BUD, pick(['#fff3d6', '#f7c84c', '#e2463a', '#c79be8']), x, 9.52 + h, z, 0.045, 0.04, 0.045, rnd(3)); }
  b.at(0.2, 9.5, -69.2).geo(CYL, WOOD, 0, 3, 0, 0.07, 3.2, 0.07, 0, 0, Math.PI / 2);
  for (const x of [-1.45, 1.45]) { for (const s of [-1, 1]) b.geo(CYL, WOOD, x, 1.5, s * 0.5, 0.06, 3.15, 0.06, -s * 0.32); BLOCKS.push({ x: 0.2 + x, z: -69.2, r: 0.75, y: 9.5 }); }
  BLOCKS.push({ x: 0.2, z: -69.2, r: 1.6, y: 9.5 });
  const s = new Builder().box(0, -2.35, 0, 0.75, 0.06, 0.3, RED);
  for (const x of [-0.33, 0.33]) s.geo(CYL, '#e6d6b0', x, -1.18, 0, 0.015, 2.36, 0.015);
  out.swing = new THREE.Group(); out.swingParts = s; out.swing.position.set(0.2, 12.5, -69.2);
}

/** Grass and wild flowers where the paving meets the walls. */
function verge(scene) {
  let q = 41; const r = (a, b) => { q = (q * 16807) % 2147483647; return a + (q / 2147483647) * (b - a); }, p = [], c = [], tip = [], idx = [], col = new THREE.Color(); // own dice, so the hill stays as it was
  let floorY = 0; const blade = (x, y, z, h, lean, turn, color) => { const k = p.length / 3, cx = Math.cos(turn), cz = Math.sin(turn), w = 0.013 + h * 0.035; for (const [s, t] of [[-1, 0], [1, 0], [0, 1]]) { p.push(x + cx * s * w * (1 - t) + cz * lean * t, y + h * t, z + cz * s * w * (1 - t) - cx * lean * t); col.set(color).multiplyScalar(0.62 + t * 0.55); c.push(col.r, col.g, col.b); tip.push(y + h * t - floorY > 0.05 ? 1 : 0); } idx.push(k, k + 1, k + 2); };
  const tuft = (x, y, z) => { floorY = y; const n = 7 + Math.floor(r(0, 7)), tone = ['#7f9f3f', '#9ab24c', '#6b8f45', '#b7ae52'][Math.floor(r(0, 4))]; for (let k = 0; k < n; k++) blade(x + r(-0.09, 0.09), y, z + r(-0.09, 0.09), r(0.1, 0.32), r(-0.12, 0.12), r(0, 6.28), tone);
    if (r(0, 1) < 0.38) { const petal = ['#fff3d6', '#f7c84c', '#ef5a44', '#c79be8', '#ff9fc0'][Math.floor(r(0, 5))]; for (let f = 0; f < 3; f++) { const fx = x + r(-0.1, 0.1), fz = z + r(-0.1, 0.1), h = r(0.2, 0.34); blade(fx, y, fz, h, 0, r(0, 6), '#6b8f45'); for (let k = 0; k < 5; k++) blade(fx, y + h, fz, 0.035, 0.055, k * 1.2566, petal); } } };
  const row = (n, x0, z0, x1, z1, y0, y1 = y0) => { for (let k = 0; k < n; k++) { if (n3js(k * 0.31 + x0 + z0) < 0.42) continue; const t = r(0, 1), z = z0 + (z1 - z0) * t; if (x0 === 1.98 && (z > -1 || z > -7.2 && z < -4.4)) continue; tuft(x0 + (x1 - x0) * t + r(-0.05, 0.05), y0 + (y1 - y0) * t, z0 + (z1 - z0) * t + r(-0.05, 0.05)); } };
  const n3js = v => 0.5 + 0.5 * Math.sin(v * 2.1) * Math.cos(v * 0.7);
  row(150, -2.2, -17.5, -2.2, 8.5, 0); row(46, 1.98, -17.6, 1.98, 8.5, 0); row(70, -11.35, -41.8, -11.35, -30.3, 5); row(80, -11.2, -30.2, -2.6, -30.2, 5); row(60, -11.2, -41.85, 0.5, -41.85, 5); row(30, 5.95, -53.55, 12.4, -53.55, 12);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, k) => k % 3 === 1 ? 1 : 0), 3)); g.setAttribute('tip', new THREE.Float32BufferAttribute(tip, 1)); g.setIndex(idx);
  const m = new THREE.Mesh(g, toon({ vertexColors: true, side: THREE.DoubleSide }, { wind: 'tip*.03', parts: true, flatNormals: true, paint: 0.05, rim: -0.3 })); m.receiveShadow = true; scene.add(m);
}

function birds(scene) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.3, 0, 0, -0.3, 0.8, 0, -0.1, 0, 0, 0.3, 0, 0, -0.3, -0.8, 0, -0.1], 3));
  const m = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: 0xfff6ea, side: THREE.DoubleSide }), 22);
  m.frustumCulled = false; scene.add(m);
  const o = new THREE.Object3D();
  return t => {
    for (let k = 0; k < 22; k++) {
      const a = t * 0.28 + k * 0.07 + Math.sin(k * 7) * 0.12, r = 17 + Math.sin(k * 3.1) * 3;
      o.position.set(-34 + Math.cos(a) * r, 14 + Math.sin(a * 2 + k) * 1.2 + (k % 5) * 0.5, -22 + Math.sin(a) * r);
      o.rotation.set(0, -a, Math.sin(t * 11 + k * 2) * 0.5); o.scale.setScalar(0.62); o.updateMatrix(); m.setMatrixAt(k, o.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  };
}

function sky(scene) {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { sun: { value: SUN }, t: time, stars: { value: 0 }, ...Object.fromEntries(['low', 'mid', 'top', 'glow', 'disc'].map(k => [k, { value: new THREE.Vector3(...MOODS.day[k]) }])) },
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 d; uniform vec3 sun,low,mid,top,glow,disc; uniform float stars,t;
      float hs(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
      float ns(vec2 x){ vec2 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(hs(vec3(i,1.)),hs(vec3(i+vec2(1,0),1.)),f.x),mix(hs(vec3(i+vec2(0,1),1.)),hs(vec3(i+vec2(1,1),1.)),f.x),f.y); }
      void main(){ vec3 v=normalize(d); float h=max(v.y,0.), s=max(dot(v,sun),0.);
        vec3 c=mix(low,mid,smoothstep(0.,.2,h)); c=mix(c,top,smoothstep(.14,.75,h));
        if(stars>.5){ vec3 q=v*150., i=floor(q), f=fract(q)-.5; c+=step(.985,hs(i))*smoothstep(.32,.05,length(f))*smoothstep(.02,.2,h)*vec3(.9,.95,1.); }
        vec2 w=v.xz/(h+.22); w=vec2(w.x*.8+w.y*.6,w.y*.8-w.x*.6)*vec2(.7,3.4)+t*.006; float ci=ns(w*1.3)*.5+ns(w*2.9+4.)*.32+ns(w*6.5)*.18; // high, thin streaks of cloud
        c=mix(c,mix(low,vec3(1.),.45),smoothstep(.5,.82,ci)*smoothstep(.06,.3,h)*(stars>.5?.10:.5));
        c=mix(c,glow,pow(s,8.)*.72); c+=disc*(pow(s,60.)*.35+smoothstep(.9986,.9991,s));
        gl_FragColor=vec4(min(c,1.),1.); }`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 20), m); dome.renderOrder = -10; scene.add(dome);
  const clouds = [];
  const puffs = [0, 1, 2].map(() => canvasTex(1024, 512, (g, w, h) => {
    const blobs = [], n = 5 + Math.floor(rnd(3));
    for (let k = 0; k < n; k++) {
      const x = w * (0.2 + (0.6 * k) / (n - 1)), top = h * (0.82 - 0.5 * Math.sin((Math.PI * (k + 0.6)) / n) * rnd(0.7, 1));
      for (let q = 0; q < 13; q++) { const t = rnd(); blobs.push([x + rnd(-75, 75) * (1.3 - t), h * 0.8 + (top - h * 0.8) * t, rnd(34, 74) * (1.15 - t * 0.45)]); }
    }
    const pass = (dx, dy, s, c) => { g.fillStyle = c; for (const [x, y, r] of blobs) { g.beginPath(); g.arc(x + dx * r, y + dy * r, r * s, 0, 7); g.fill(); } };
    pass(0, 0, 1, '#b9b3d0'); g.globalCompositeOperation = 'source-atop';
    pass(-0.12, -0.2, 0.9, '#e3cfd3'); pass(-0.24, -0.36, 0.74, '#ffe9cf'); pass(-0.36, -0.5, 0.46, '#fffaf0');
    const f = g.createLinearGradient(0, h * 0.6, 0, h * 0.9); f.addColorStop(0, 'rgba(0,0,0,0)'); f.addColorStop(1, 'rgba(0,0,0,1)');
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = f; g.fillRect(0, 0, w, h);
  }));
  // azimuth (degrees right of the lane), elevation, size, texture
  for (const [az, el, size, t] of [[-8, 0.16, 300, 0], [38, 0.2, 340, 1], [-62, 0.12, 360, 2], [75, 0.15, 320, 0], [-100, 0.2, 300, 1], [150, 0.14, 360, 2], [-150, 0.17, 320, 0], [14, 0.36, 170, 2], [-40, 0.42, 150, 1]]) {
    const a = (az * Math.PI) / 180, c = new THREE.Mesh(new THREE.PlaneGeometry(size, size / 2), new THREE.MeshBasicMaterial({ map: puffs[t], transparent: true, depthWrite: false, fog: false }));
    c.position.set(Math.sin(a) * 700, el * 700, -Math.cos(a) * 700); c.lookAt(0, 0, 0); c.renderOrder = -9; scene.add(c); clouds.push(c.material);
  }
  return { uniforms: m.uniforms, clouds };
}

function mountains(scene) {
  const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5; return s - Math.floor(s); };
  const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };
  const HAZE = new THREE.Color('#e3c4b6'), ridge = (r, height, lit, shade, snow, snowLine, sd) => { // the foot of each ridge fades into valley haze
    const n = 220, rows = 9, p = [], c = [], A = new THREE.Vector3(), B = new THREE.Vector3(), nn = new THREE.Vector3(), col = new THREE.Color();
    const pt = (i, k) => {
      const a = ((i % n) / n) * 6.2832, t = k / rows, q = noise(a * 7 + sd, sd) * 0.6 + (1 - Math.abs(noise(a * 17 + sd, 3) * 2 - 1)) * 0.34 + noise(a * 60, t * 5) * 0.12;
      const rr = r - t * 150 + (noise(a * 40 + t * 3, t * 6 + sd) - 0.5) * 34;
      return new THREE.Vector3(Math.sin(a) * rr, -32 + height * q * Math.pow(1 - t, 1.15), -Math.cos(a) * rr);
    };
    const tri = (x, y, z) => {
      nn.crossVectors(A.subVectors(y, x), B.subVectors(z, x)).normalize(); if (nn.y < 0) nn.negate();
      const s = nn.dot(SUN) > 0.36, top = (x.y + y.y + z.y) / 3 + 32 > height * snowLine;
      col.set(top ? (s ? snow[0] : snow[1]) : s ? lit : shade).lerp(HAZE, (1 - smooth((x.y + y.y + z.y) / 3 + 32, 0, height * 0.5)) * 0.62);
      for (const v of [x, y, z]) { p.push(v.x, v.y, v.z); c.push(col.r, col.g, col.b); }
    };
    for (let i = 0; i < n; i++) for (let k = 0; k < rows; k++) { const q = [pt(i, k), pt(i + 1, k), pt(i, k + 1), pt(i + 1, k + 1)]; tri(q[0], q[2], q[1]); tri(q[1], q[2], q[3]); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide })); m.renderOrder = -8; scene.add(m); return m.material;
  };
  return [ridge(640, 190, '#c5b9cf', '#9aa3c8', ['#fff2e2', '#c9cfe8'], 0.42, 4.2), ridge(470, 92, '#bfa1a0', '#a892a8', ['#bfa1a0', '#a892a8'], 2, 9.7)];
}

/** The river takes its colour from the sky and carries slow glints. */
function river(scene, u) {
  const n = 120, p = [], idx = []; for (let k = 0; k <= n; k++) { const z = -420 + (k / n) * 560, x = riverX(z), w = 9 + 1.5 * Math.sin(z / 17); p.push(x - w, -29.95, z, x + w, -29.95, z); if (k < n) idx.push(k * 2, k * 2 + 2, k * 2 + 1, k * 2 + 1, k * 2 + 2, k * 2 + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('e', new THREE.Float32BufferAttribute(Array.from({ length: (n + 1) * 2 }, (_, k) => k % 2 ? 1 : -1), 1)); g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { t: time, low: u.low, mid: u.mid, top: u.top, uKite: lantern, uMap: { value: glowMap } },
    vertexShader: 'attribute float e; varying float ve; varying vec3 w; void main(){ ve=e; w=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
    fragmentShader: `varying float ve; varying vec3 w; uniform float t; uniform vec3 low,mid,top; uniform vec4 uKite; uniform sampler2D uMap;
      float h(vec2 p){ return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5); }
      float n(vec2 x){ vec2 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      void main(){ float s=n(vec2(w.x*.9,w.z*.16-t*.35)), d=distance(w,uKite.xyz);
        float lm=texture2D(uMap, vec2((w.x-(${VALLEY.x0}.))/${VALLEY.x1 - VALLEY.x0}., (w.z-(${VALLEY.z0}.))/${VALLEY.z1 - VALLEY.z0}.)).r;
        vec3 c=mix(top,mid,.45+.3*s); c=mix(c,low,smoothstep(.72,.84,s)*.7); c+=vec3(1.,.55,.2)*(uKite.w*exp(-d*d/160.)*.8+lm*smoothstep(.5,.8,s)*.45);
        c=mix(c,c*.72,smoothstep(.82,1.,abs(ve))); c=mix(c,low*.9,smoothstep(90.,460.,distance(w,cameraPosition))*.6); gl_FragColor=vec4(min(c,1.),1.); }` })); scene.add(m);
  const b = new Builder(); for (const z of [-250, -120, -20]) { const x = riverX(z); b.at(x, -30, z).box(0, 2.6, 0, 27, 0.8, 5, '#d8c19a').box(0, 3.4, 2.4, 27, 0.9, 0.4, '#e6d3ad').box(0, 3.4, -2.4, 27, 0.9, 0.4, '#e6d3ad'); for (const q of [-8, 0, 8]) b.box(q, 1, 0, 2, 2.6, 5.4, '#c9b08a'); }
  scene.add(b.mesh(toon({ vertexColors: true })), b.lines());
}
