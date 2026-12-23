import * as THREE from 'three';
import { SUN, look } from './world.js';

/** The finishing light: a soft glow round bright things, sun (or moon) beams, and one colour grade over the whole picture.
 *  The frame is drawn to the screen first and copied, so if this is switched off the plain picture is already there. */
export function makeLight(renderer, camera) {
  const target = () => new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false }), a = target(), b = target(), c = target(), d = target(), beam = target();
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), size = new THREE.Vector2(), at = new THREE.Vector3(), fwd = new THREE.Vector3(); quad.frustumCulled = false;
  let shot = null;
  const pass = (uniforms, body) => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms,
    vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: `varying vec2 u; ${body}` });
  const px = { value: new THREE.Vector2() }, dir = { value: new THREE.Vector2() }, tex = { value: null }, sun = { value: new THREE.Vector3() }, aspect = { value: 1 }, frame = { value: null }, wob = { value: 0 };
  // keeps what is bright; alpha keeps the open sky round the sun, which the beams come from
  const bright = pass({ tex: frame, px, sun, aspect, night: look.night }, `uniform sampler2D tex; uniform vec2 px; uniform vec3 sun; uniform float aspect, night;
    void main(){ vec3 c=(texture2D(tex,u+px*vec2(-1.,-1.)).rgb+texture2D(tex,u+px*vec2(1.,-1.)).rgb+texture2D(tex,u+px*vec2(-1.,1.)).rgb+texture2D(tex,u+px).rgb)*.25;
      float m=max(c.r,max(c.g,c.b)), l=dot(c,vec3(.3,.59,.11)), near=1.-smoothstep(.05,mix(.62,.3,night),length((u-sun.xy)*vec2(aspect,1.)));
      gl_FragColor=vec4(c*smoothstep(mix(.8,.5,night),1.,m), smoothstep(mix(.66,.2,night),mix(.92,.6,night),l)*near*sun.z); }`);
  const blur = pass({ tex, dir }, `uniform sampler2D tex; uniform vec2 dir;
    void main(){ vec4 c=texture2D(tex,u)*.227; c+=(texture2D(tex,u+dir*1.385)+texture2D(tex,u-dir*1.385))*.316; c+=(texture2D(tex,u+dir*3.231)+texture2D(tex,u-dir*3.231))*.0703; gl_FragColor=c; }`);
  const rays = pass({ tex, sun }, `uniform sampler2D tex; uniform vec3 sun;
    void main(){ vec2 s=(sun.xy-u)*.72/20., p=u+s*fract(sin(dot(gl_FragCoord.xy,vec2(12.98,78.23)))*43758.5); float v=0., k=1., w=0.; for(int i=0;i<20;i++){ v+=texture2D(tex,p).a*k; w+=k; k*=.94; p+=s; } gl_FragColor=vec4(vec3(v/w),1.); }`);
  const final = pass({ tex: frame, near: { value: a.texture }, far: { value: c.texture }, beam: { value: beam.texture }, sunCol: look.sun, dark: look.dark, night: look.night, aspect, wob }, `uniform sampler2D tex,near,far,beam; uniform vec3 sunCol,dark; uniform float night,aspect,wob;
    void main(){ vec3 c=texture2D(tex,u).rgb, g=texture2D(near,u).rgb*.3+texture2D(far,u).rgb*.42; g*=mix(vec3(1.,.8,.52),vec3(1.),night); float r=texture2D(beam,u).r;
      float warm=smoothstep(.04,.3,c.r-c.b)*smoothstep(.34,.72,c.r), l=dot(c,vec3(.3,.59,.11));
      c=mix(c, l*vec3(.62,.88,1.5)+vec3(.0,.012,.045), night*.62*(1.-warm)); // moonlight takes the colour out of everything but the lamps
      c=1.-(1.-c)*(1.-min(g*(1.+night*.5),1.)); c=1.-(1.-c)*(1.-min(sunCol*r*mix(.42,.3,night),1.));
      l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,1.1-night*.02); c=mix(c,c*c*(3.-2.*c),.2);
      c+=dark*pow(1.-l,3.)*.1; c*=mix(vec3(1.),vec3(1.08,.99,.88),l*(1.-night));
      vec2 v=(u-.5)*vec2(mix(1.,aspect,.35),1.); c*=1.-dot(v,v)*.26;
      c+=(fract(sin(dot(gl_FragCoord.xy+wob,vec2(12.98,78.23)))*43758.5)-.5)*.012; gl_FragColor=vec4(c,1.); }`);
  const run = (mat, to) => { quad.material = mat; renderer.setRenderTarget(to); renderer.render(quad, cam); };
  const soften = (from, spare, wide) => { for (const k of wide) { tex.value = from.texture; dir.value.set(k / from.width, 0); run(blur, spare); tex.value = spare.texture; dir.value.set(0, k / from.height); run(blur, from); } };
  const api = { on: true, draw() {
    if (!api.on) return;
    renderer.getDrawingBufferSize(size); const w = size.x, h = size.y; if (w < 8 || h < 8) return;
    if (!shot || shot.image.width !== w || shot.image.height !== h) { shot?.dispose(); shot = new THREE.FramebufferTexture(w, h); shot.minFilter = shot.magFilter = THREE.LinearFilter; for (const t of [a, b]) t.setSize(w >> 2, h >> 2); for (const t of [c, d, beam]) t.setSize(w >> 3, h >> 3); }
    renderer.copyFramebufferToTexture(shot); frame.value = shot; px.value.set(1 / w, 1 / h); aspect.value = w / h; wob.value = (wob.value + 7.3) % 91;
    const facing = camera.getWorldDirection(fwd).dot(SUN); at.copy(camera.position).addScaledVector(SUN, 500).project(camera); sun.value.set(at.x * 0.5 + 0.5, at.y * 0.5 + 0.5, THREE.MathUtils.smoothstep(facing, 0.25, 0.7));
    const shadows = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false;
    run(bright, a); tex.value = a.texture; if (sun.value.z > 0) run(rays, beam); else { renderer.setRenderTarget(beam); renderer.clear(); }
    soften(a, b, [1]); tex.value = a.texture; dir.value.set(0, 0); run(blur, c); soften(c, d, [1, 2.2, 3.6]); if (sun.value.z > 0) soften(beam, d, [1]);
    run(final, null); renderer.shadowMap.autoUpdate = shadows;
  } };
  return api;
}
