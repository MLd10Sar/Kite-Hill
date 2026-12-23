import * as THREE from 'three';
import { SUN, time, feet, floorAt, canvasTex, toon } from './world.js';

const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), R = (a, b) => a + Math.random() * (b - a);
/** The same gust the grass and trees feel, for things moved by code. */
export const gust = (x, z, t) => THREE.MathUtils.smoothstep(Math.sin(x * 0.11 + z * 0.07 - t * 0.8) * 0.6 + Math.sin(z * 0.05 + t * 0.31) * 0.4, 0.35, 1);

/** Things on the hill that answer when you touch them: fallen leaves, the garden pool and the grass. */
export function makeNature({ scene, world, P, G, T }) {
  /* ---------- leaves that blow about and scatter as you run through ---------- */
  const N = 170, leaf = canvasTex(64, 64, g => { g.fillStyle = '#fff'; g.translate(32, 32); g.beginPath(); g.moveTo(0, -28); g.bezierCurveTo(24, -14, 20, 14, 0, 28); g.bezierCurveTo(-20, 14, -24, -14, 0, -28); g.fill(); g.strokeStyle = '#c9b48a'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, -24); g.lineTo(0, 30); g.stroke(); });
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.13, 0.17), toon({ map: leaf, alphaTest: 0.5, side: THREE.DoubleSide }, { flatNormals: true, paint: 0.05, rim: -0.3 }), N), o = new THREE.Object3D(), c = new THREE.Color(); mesh.frustumCulled = false; mesh.receiveShadow = true; scene.add(mesh);
  const HOMES = [[-11.2, 2.3, -41.6, -30.5], [-11.2, -6, -36, -30.5], [-2, 1.8, -17, 8.5], [-9.4, 4.6, -73, -61.5]], leaves = Array.from({ length: N }, (_, i) => { let x, z, y = null; while (y === null) { const h = HOMES[i % 4]; x = R(h[0], h[1]); z = R(h[2], h[3]); y = floorAt(x, z, 99); } mesh.setColorAt(i, c.set(['#e0a83a', '#d9812f', '#c9b23f', '#b8552e'][i % 4])); return { p: v3(x, y + 0.02, z), v: v3(), r: v3(0, R(0, 6), 0), w: v3(), up: 0 }; });
  function moveLeaves(dt, t) {
    for (const [i, l] of leaves.entries()) {
      const dx = l.p.x - P.pos.x, dz = l.p.z - P.pos.z, d = Math.hypot(dx, dz) || 1, near = d < 0.75 && Math.abs(l.p.y - P.pos.y) < 1 && P.speed > 1; let kick = 0;
      if (near && !l.up) kick = P.speed * 0.32; else if (!l.up && Math.random() < dt * 0.9 * gust(l.p.x, l.p.z, t)) { l.v.set(R(0.6, 1.4), R(0.6, 1.3), R(-0.3, 0.5)); l.up = 1; l.w.set(R(-6, 6), R(-4, 4), R(-6, 6)); }
      if (kick) { l.v.set((dx / d) * kick + P.vx * 0.35, R(0.7, 1.4) * Math.min(1.5, kick), (dz / d) * kick + P.vz * 0.35); l.w.set(R(-9, 9), R(-5, 5), R(-9, 9)); l.up = 1; }
      if (l.up) {
        l.up += dt; l.v.y -= 2.6 * dt; const k = Math.exp(-1.6 * dt); l.v.multiplyScalar(k); l.v.x += Math.sin(l.up * 7 + i) * 1.6 * dt; l.v.z += Math.cos(l.up * 6 + i) * 1.6 * dt; // flutter
        const nx = l.p.x + l.v.x * dt, nz = l.p.z + l.v.z * dt, f = floorAt(nx, nz, l.p.y + 0.4); if (f === null) { l.v.x *= -0.4; l.v.z *= -0.4; } else { l.p.x = nx; l.p.z = nz; }
        l.p.y += l.v.y * dt; l.r.addScaledVector(l.w, dt); const g = floorAt(l.p.x, l.p.z, l.p.y + 0.4) ?? l.p.y; if (l.p.y <= g + 0.02) { l.p.y = g + 0.02; l.up = 0; l.v.set(0, 0, 0); l.r.set(0, l.r.y, 0); }
      }
      o.position.copy(l.p); o.rotation.set(-Math.PI / 2 + l.r.x, l.r.z, l.r.y); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }

  /* ---------- the garden pool: rings spread from every touch and the sky lies on the water ---------- */
  const u = world.sky.uniforms, drops = Array.from({ length: 6 }, () => v3(0, 0, -99)); let at = 0, drip = 2;
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(2.66, 2.66), new THREE.ShaderMaterial({ uniforms: { t: time, sun: { value: SUN }, low: u.low, mid: u.mid, top: u.top, glow: u.glow, drops: { value: drops } },
    vertexShader: 'varying vec3 w; void main(){ w=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }',
    fragmentShader: `varying vec3 w; uniform float t; uniform vec3 sun,low,mid,top,glow,drops[6];
      void main(){ vec2 g=vec2(cos(w.x*5.+t*1.1)+cos(w.x*3.-w.z*7.+t*1.7), sin(w.z*6.-t*1.3)+cos(w.x*6.+w.z*4.-t))*.035;
        for(int i=0;i<6;i++){ vec2 d=w.xz-drops[i].xy; float a=t-drops[i].z, r=length(d)+1e-4, q=r-a*.85; if(a<4.) g+=d/r*sin(q*26.)*exp(-abs(q)*5.-a*1.1)*.55; }
        vec3 n=normalize(vec3(-g.x,1.,-g.y)), v=normalize(cameraPosition-w), rf=reflect(-v,n); float f=.12+.75*pow(1.-max(dot(n,v),0.),3.);
        vec2 p=(w.xz+g*1.6)*3.4; vec2 q=abs(fract(p)-.5); float tile=smoothstep(.42,.47,max(q.x,q.y)); vec3 bed=mix(vec3(.13,.52,.62),vec3(.42,.80,.82),tile)*(.22+mid*.62);
        bed+=.10*smoothstep(.02,.05,abs(g.x+g.y))*glow; // bright lines the ripples throw on the tiles
        vec3 sky=mix(low,mid,smoothstep(0.,.25,rf.y)); sky=mix(sky,top,smoothstep(.3,.9,rf.y)); float s=max(dot(rf,sun),0.);
        gl_FragColor=vec4(min(mix(bed,sky*.8,f*.8)+glow*(pow(s,120.)*.7+pow(s,14.)*.05),1.),1.); }` })); pool.rotation.x = -Math.PI / 2; pool.position.set(-5.2, 9.69, -68.6); scene.add(pool);
  const ripple = (x, z) => { drops[at = (at + 1) % 6].set(x, z, time.value); }; G.ripple = ripple;

  function update(dt, t) {
    if ((drip -= dt) < 0) { drip = R(1.6, 4); ripple(-5.2 + R(-1.1, 1.1), -68.6 + R(-1.1, 1.1)); } // a petal lands
    if (P.pos.distanceTo(pool.position) < 24 || P.pos.z > -46) moveLeaves(dt, t);
    feet.value[0].set(P.pos.x, P.pos.y, P.pos.z, P.hop > 0.3 ? 0 : 1); feet.value[1].set(T.ball.p.x, T.ball.p.y, T.ball.p.z, 0.8);
  }
  return { update, leaves, ripple, drops, pool };
}
