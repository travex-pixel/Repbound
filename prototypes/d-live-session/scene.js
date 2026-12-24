// Repbound concept render: one continuous 3D lakeside world for a live gym session.
// Every value is a pure function of time, so frames can be captured one by one.
import * as THREE from 'three';

const q = new URLSearchParams(location.search);
const PIX = +(q.get('pix') || 3);
const W = 720, H = 1280;
export const DURATION = 30.5;

const canvas = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(Math.round(W / PIX), Math.round(H / PIX), false);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const Y = V(0, 1, 0), Z = V(0, 0, 1);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ss = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
const lerp = (a, b, k) => a + (b - a) * k;
const wob = (t, s = 1) => Math.sin(t * 1.7 * s) * 0.5 + Math.sin(t * 2.9 * s + 1.3) * 0.3 + Math.sin(t * 5.3 * s + 0.4) * 0.2;
const rnd = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

// ---------- materials ----------
const gm = new THREE.DataTexture(new Uint8Array([88, 88, 88, 255, 160, 160, 160, 255, 228, 228, 228, 255, 255, 255, 255, 255]), 4, 1, THREE.RGBAFormat);
gm.minFilter = gm.magFilter = THREE.NearestFilter; gm.needsUpdate = true;
const toon = (color, o = {}) => new THREE.MeshToonMaterial({ color, gradientMap: gm, ...o });
const glowMat = (color, o = {}) => new THREE.MeshBasicMaterial({ color, toneMapped: false, ...o });
const flat = (g) => { const n = g.toNonIndexed(); n.computeVertexNormals(); return n; };
const INK = new THREE.MeshBasicMaterial({ color: 0x1b1226, side: THREE.BackSide });

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x8a567a, 26, 125);
const camera = new THREE.PerspectiveCamera(46, W / H, 0.1, 600);

function mesh(parent, geo, mat, { cast = true, recv = false, pos, rot, scale } = {}) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = cast; m.receiveShadow = recv;
  if (pos) m.position.set(...pos);
  if (rot) m.rotation.set(...rot);
  if (scale) m.scale.set(...(Array.isArray(scale) ? scale : [scale, scale, scale]));
  parent.add(m);
  return m;
}

// ---------- sky, sun, stars ----------
const SUN = V(-0.13, 0.15, -1).normalize(), SUNA = Math.atan2(SUN.z, SUN.x);
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(400, 32, 20),
  new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uSun: { value: SUN } },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 uSun; varying vec3 vDir;
      void main(){ vec3 d = normalize(vDir); float h = d.y;
        vec3 top = vec3(0.075, 0.07, 0.21), mid = vec3(0.37, 0.22, 0.47), low = vec3(0.96, 0.50, 0.30), hor = vec3(1.0, 0.76, 0.44);
        vec3 c = mix(hor, low, smoothstep(0.0, 0.07, h)); c = mix(c, mid, smoothstep(0.05, 0.26, h)); c = mix(c, top, smoothstep(0.24, 0.72, h));
        float s = max(dot(d, uSun), 0.0);
        c += vec3(1.0, 0.55, 0.25) * pow(s, 18.0) * 0.45;
        c = mix(c, vec3(1.0, 0.94, 0.74), smoothstep(0.9968, 0.9974, s));
        if (h < 0.0) c = hor * 0.92;
        gl_FragColor = vec4(c, 1.0); }`,
  })
);
scene.add(sky);
{
  const n = 260, p = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const a = rnd(i) * Math.PI * 2, e = 0.3 + rnd(i + 500) * 1.2;
    p[i * 3] = Math.cos(a) * Math.cos(e) * 380; p[i * 3 + 1] = Math.sin(e) * 380; p[i * 3 + 2] = Math.sin(a) * Math.cos(e) * 380;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const stars = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xfff1d6, size: 1.2, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.85 }));
  sky.add(stars);
}

// ---------- lights ----------
scene.add(new THREE.HemisphereLight(0x9a8ad8, 0x3a2832, 1.25));
const rim = new THREE.DirectionalLight(0xffa25a, 2.6); rim.position.copy(SUN).multiplyScalar(40); scene.add(rim);
const key = new THREE.DirectionalLight(0xd8dcff, 1.15); key.position.set(5, 9, 10); key.castShadow = true;
key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 40 }); key.shadow.bias = -0.002;
scene.add(key); scene.add(key.target);
const fireLight = new THREE.PointLight(0xff8a3c, 14, 11, 1.7); scene.add(fireLight);
const heroFill = new THREE.PointLight(0xffc08a, 0, 6, 1.6); scene.add(heroFill);

// ---------- water ----------
const water = new THREE.Mesh(
  new THREE.PlaneGeometry(900, 900),
  new THREE.ShaderMaterial({
    fog: false, uniforms: { t: { value: 0 }, uSun: { value: SUN } },
    vertexShader: 'varying vec3 wp; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); wp = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform float t; uniform vec3 uSun; varying vec3 wp;
      void main(){ float d = max(-wp.z, 0.0);
        vec3 c = mix(vec3(0.06, 0.20, 0.30), vec3(0.20, 0.33, 0.44), smoothstep(4.0, 60.0, d));
        c = mix(c, vec3(0.93, 0.56, 0.38), smoothstep(40.0, 330.0, length(wp.xz)));
        float sx = uSun.x / -uSun.z * d; float w = 1.2 + d * 0.085;
        float streak = exp(-pow((wp.x - sx) / w, 2.0));
        float r1 = step(0.5, sin(wp.z * 1.7 + sin(wp.x * 0.9 + t * 1.1) * 1.6 + t * 0.9) * 0.5 + 0.5);
        c += vec3(1.0, 0.62, 0.30) * streak * r1 * smoothstep(3.0, 14.0, d) * 0.95;
        float r2 = step(0.9, sin(wp.z * 2.6 + wp.x * 0.5 + sin(wp.x * 0.33 + t * 0.6) * 2.0 + t * 0.7) * 0.5 + 0.5);
        c += vec3(0.10, 0.17, 0.19) * r2 * (1.0 - smoothstep(30.0, 120.0, length(wp.xz)));
        gl_FragColor = vec4(c, 1.0); }`,
  })
);
water.rotation.x = -Math.PI / 2; water.position.y = -0.42; scene.add(water);

// ---------- far mountains ----------
for (let i = 0; i < 16; i++) {
  const a = lerp(-2.75, -0.35, i / 15) + (rnd(i) - 0.5) * 0.1, R = 78 + rnd(i + 20) * 34, h = (11 + rnd(i + 40) * 15) * (Math.abs(a - SUNA) < 0.2 ? 0.4 : 1);
  const x = Math.cos(a) * R, z = Math.sin(a) * R;
  const col = new THREE.Color().lerpColors(new THREE.Color(0x4b3b80), new THREE.Color(0x7a4f86), rnd(i + 60));
  mesh(scene, flat(new THREE.ConeGeometry(h * 0.95, h, 6, 1)), toon(col), { cast: false, pos: [x, h / 2 - 1, z], rot: [0, rnd(i + 80) * 3, 0] });
  mesh(scene, flat(new THREE.ConeGeometry(h * 0.31, h * 0.32, 6, 1)), toon(0xf2d3cf), { cast: false, pos: [x, h * 0.845 - 1, z], rot: [0, rnd(i + 80) * 3, 0] });
}
for (let i = 0; i < 12; i++) {
  const a = lerp(-2.9, -0.2, i / 11), R = 46 + rnd(i + 200) * 8, h = (3.5 + rnd(i + 210) * 4) * (Math.abs(a - SUNA) < 0.28 ? 0.3 : 1);
  mesh(scene, flat(new THREE.ConeGeometry(h * 2.6, h, 7, 1)), toon(0x263c58), { cast: false, pos: [Math.cos(a) * R, h / 2 - 0.6, Math.sin(a) * R] });
}

// ---------- island, deck, hill ----------
const GRASS = toon(0x3c7058), ROCK = toon(0x55415e), WOOD = toon(0x9a6642), WOOD2 = toon(0x855538), WOODD = toon(0x5c3b2c);
mesh(scene, flat(new THREE.CylinderGeometry(7.6, 6.6, 1.1, 16, 1)), [ROCK, GRASS, ROCK], { cast: false, recv: true, pos: [0, -0.61, 0.4] });
mesh(scene, flat(new THREE.CylinderGeometry(6.6, 5.8, 1.1, 14, 1)), [ROCK, GRASS, ROCK], { cast: false, recv: true, pos: [6.8, -0.62, -6.6] });
for (let i = 0; i < 9; i++) mesh(scene, new THREE.BoxGeometry(7.4, 0.12, 0.44), i % 2 ? WOOD : WOOD2, { cast: false, recv: true, pos: [0, -0.06, -1.25 + i * 0.47] });
for (const [x, z] of [[-3.6, -1.4], [3.6, -1.4], [-3.6, 2.7], [3.6, 2.7]]) mesh(scene, new THREE.BoxGeometry(0.16, 0.5, 0.16), WOODD, { pos: [x, 0.1, z] });

const HILL = { x: 6.8, z: -7.2, r: 5.4, h: 5.4 };
{
  const g = new THREE.ConeGeometry(HILL.r, HILL.h, 11, 5), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i); if (y > HILL.h / 2 - 0.01) continue;
    const k = 1 + (rnd(i * 3.1) - 0.5) * 0.16; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); p.setY(i, y + (rnd(i * 7.7) - 0.5) * 0.25);
  }
  mesh(scene, flat(g), toon(0x4c7868), { cast: false, recv: true, pos: [HILL.x, HILL.h / 2 - 0.1, HILL.z] });
}
const hillPt = (phi, h, out = 0.05) => { const r = HILL.r * (1 - h / HILL.h) + out; return V(HILL.x + Math.cos(phi) * r, h - 0.05, HILL.z + Math.sin(phi) * r); };

function pine(x, z, s, y = -0.05) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(s); scene.add(g);
  mesh(g, new THREE.CylinderGeometry(0.09, 0.12, 0.6, 6), WOODD, { pos: [0, 0.3, 0] });
  for (let i = 0; i < 3; i++) mesh(g, flat(new THREE.ConeGeometry(0.75 - i * 0.18, 1.1, 7, 1)), toon(i % 2 ? 0x2c6258 : 0x234f4c), { pos: [0, 0.95 + i * 0.62, 0], rot: [0, i, 0] });
}
[[-5.9, -1.6, 1.5], [-5.0, -4.4, 1.9], [1.6, -5.6, 1.5], [-6.4, 0.9, 1.3], [5.6, -1.2, 1.2], [4.4, -3.4, 1.5], [-6.0, 3.0, 1.1], [6.2, 2.2, 1.0],
  [10.6, -4.4, 1.5], [11.4, -7.5, 1.7], [3.2, -9.6, 1.6], [9.6, -10.8, 1.4]].forEach(([x, z, s]) => pine(x, z, s));
for (let i = 0; i < 7; i++) { const p = hillPt(-0.9 + i * 0.75 + 3.4, 0.9 + rnd(i + 9) * 2.2, 0); if (Math.sin(-0.9 + i * 0.75 + 3.4) < 0.25) pine(p.x, p.z, 0.8 + rnd(i) * 0.4, p.y - 0.1); }

// ---------- tent, flags, crate ----------
{
  const g = new THREE.Group(); g.position.set(-3.5, -0.05, -2.3); g.rotation.y = 0.55; scene.add(g);
  mesh(g, flat(new THREE.CylinderGeometry(1.15, 1.15, 2.5, 3, 1)), toon(0xf08b3e), { pos: [0, 0.575, 0], rot: [-Math.PI / 2, 0, 0] });
  const s = new THREE.Shape(); s.moveTo(-0.5, 0); s.lineTo(0, 1.2); s.lineTo(0.5, 0); s.closePath();
  mesh(g, new THREE.ShapeGeometry(s), glowMat(0x3b1f33), { cast: false, pos: [0, 0, 1.262] });
  mesh(g, new THREE.BoxGeometry(0.06, 1.8, 0.02), toon(0xffc27a), { cast: false, pos: [0, 0.9, 1.27] });
}
const flags = [];
[[3.25, -1.0, 0xf79a4f, 1.9], [3.7, -0.55, 0xf4d35e, 1.6]].forEach(([x, z, c, h], i) => {
  mesh(scene, new THREE.CylinderGeometry(0.025, 0.025, h, 5), WOODD, { pos: [x, h / 2, z] });
  const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(0.62, -0.16); s.lineTo(0, -0.34); s.closePath();
  const f = mesh(scene, new THREE.ShapeGeometry(s), new THREE.MeshToonMaterial({ color: c, gradientMap: gm, side: THREE.DoubleSide }), { pos: [x, h, z] });
  flags.push([f, i]);
});
mesh(scene, new THREE.BoxGeometry(0.55, 0.42, 0.45), toon(0xb8693a), { pos: [2.75, 0.21, -0.95], rot: [0, 0.3, 0] });
mesh(scene, new THREE.BoxGeometry(0.58, 0.06, 0.48), WOODD, { pos: [2.75, 0.44, -0.95], rot: [0, 0.3, 0] });

// ---------- campfire, rest ring, log, bell ----------
const FIRE = V(1.75, 0, 1.05), SEAT = V(2.85, 0, 0.6);
const flames = [];
{
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; mesh(scene, flat(new THREE.DodecahedronGeometry(0.11, 0)), toon(0x6b5a72), { pos: [FIRE.x + Math.cos(a) * 0.36, 0.06, FIRE.z + Math.sin(a) * 0.36], rot: [i, i * 2, 0] }); }
  for (let i = 0; i < 3; i++) mesh(scene, new THREE.CylinderGeometry(0.05, 0.05, 0.6, 6), WOODD, { pos: [FIRE.x, 0.09, FIRE.z], rot: [Math.PI / 2 - 0.25, i * 2.1, 0] });
  [[0.28, 0.46, 0xff5a22], [0.2, 0.64, 0xffa03a], [0.11, 0.8, 0xffe58a]].forEach(([r, h, c], i) => flames.push([mesh(scene, flat(new THREE.ConeGeometry(r, h, 6, 1)), glowMat(c), { cast: false, pos: [FIRE.x, 0.1 + h / 2, FIRE.z] }), h, i]));
}
const embers = [];
for (let i = 0; i < 16; i++) embers.push(mesh(scene, new THREE.BoxGeometry(0.03, 0.03, 0.03), glowMat(0xffc46a, { transparent: true }), { cast: false }));
const ringBack = mesh(scene, new THREE.RingGeometry(1.0, 1.12, 56), glowMat(0x9fb4d8, { transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false }), { cast: false, pos: [FIRE.x, 0.015, FIRE.z], rot: [-Math.PI / 2, 0, 0] });
const ringMat = glowMat(0x5fd9c4, { transparent: true, side: THREE.DoubleSide, depthWrite: false });
const ring = mesh(scene, new THREE.RingGeometry(1.0, 1.12, 56), ringMat, { cast: false, pos: [FIRE.x, 0.03, FIRE.z], rot: [-Math.PI / 2, 0, 0] });
const pulse = mesh(scene, new THREE.RingGeometry(0.96, 1.0, 56), glowMat(0xffd08a, { transparent: true, side: THREE.DoubleSide, depthWrite: false }), { cast: false, pos: [FIRE.x, 0.04, FIRE.z], rot: [-Math.PI / 2, 0, 0] });
const seatF = FIRE.clone().sub(SEAT).setY(0).normalize();
mesh(scene, new THREE.CylinderGeometry(0.2, 0.2, 1.3, 9), WOOD2, { pos: [SEAT.x, 0.2, SEAT.z], rot: [Math.PI / 2, 0, Math.atan2(seatF.x, seatF.z) + Math.PI / 2], scale: 1 }).rotation.set(0, Math.atan2(seatF.x, seatF.z), Math.PI / 2, 'YXZ');

const BELL = V(3.55, 0, 0.0);
const bellSwing = new THREE.Group();
const bellMat = toon(0xf0c060, { emissive: 0xff9a2a, emissiveIntensity: 0 });
{
  mesh(scene, new THREE.BoxGeometry(0.11, 2.3, 0.11), WOODD, { pos: [BELL.x, 1.15, BELL.z] });
  mesh(scene, new THREE.BoxGeometry(0.75, 0.09, 0.09), WOODD, { pos: [BELL.x - 0.3, 2.2, BELL.z] });
  bellSwing.position.set(BELL.x - 0.55, 2.16, BELL.z); scene.add(bellSwing);
  mesh(bellSwing, new THREE.CylinderGeometry(0.012, 0.012, 0.14, 4), WOODD, { pos: [0, -0.07, 0] });
  mesh(bellSwing, new THREE.CylinderGeometry(0.07, 0.19, 0.26, 10), bellMat, { pos: [0, -0.27, 0] });
  mesh(bellSwing, new THREE.SphereGeometry(0.075, 10, 6), bellMat, { pos: [0, -0.15, 0] });
  mesh(bellSwing, new THREE.SphereGeometry(0.045, 8, 6), toon(0x8a5a2a), { pos: [0, -0.43, 0] });
}
const BELLC = V(BELL.x - 0.55, 1.88, BELL.z);
const waves = [0, 1, 2].map(() => mesh(scene, new THREE.TorusGeometry(1, 0.035, 6, 40), glowMat(0xffd08a, { transparent: true, depthWrite: false }), { cast: false }));

// ---------- lantern trail and summit beacon ----------
const SETS = 9, lanterns = [];
const trail = (k) => hillPt(Math.PI / 2 + 0.28 + Math.sin(k * Math.PI * 4.5) * 0.62, 0.35 + k * 4.35, 0.06);
for (let i = 0; i < SETS; i++) {
  const p = trail((i + 0.5) / SETS), g = new THREE.Group(); g.position.copy(p); scene.add(g);
  mesh(g, new THREE.CylinderGeometry(0.025, 0.03, 0.55, 5), WOODD, { pos: [0, 0.27, 0] });
  const mat = glowMat(0x38405e);
  mesh(g, new THREE.BoxGeometry(0.2, 0.24, 0.2), mat, { cast: false, pos: [0, 0.62, 0] });
  mesh(g, new THREE.ConeGeometry(0.19, 0.12, 4), WOODD, { pos: [0, 0.8, 0], rot: [0, Math.PI / 4, 0] });
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0xffb45a, transparent: true, opacity: 0, depthWrite: false, fog: false })); halo.position.set(0, 0.62, 0); g.add(halo);
  lanterns.push({ p, mat, halo });
}
for (let i = 0; i < 70; i++) { const p = trail(i / 69 * (SETS - 0.3) / SETS); mesh(scene, new THREE.BoxGeometry(0.16, 0.04, 0.16), toon(0xc8b79a), { cast: false, pos: [p.x, p.y + 0.02, p.z], rot: [0, i, 0] }); }
{ // path from the deck to the foot of the hill
  const a = V(3.4, 0, -1.6), b = trail(0);
  for (let i = 0; i < 9; i++) { const p = a.clone().lerp(b, i / 9); mesh(scene, new THREE.BoxGeometry(0.2, 0.04, 0.2), toon(0xc8b79a), { cast: false, pos: [p.x + Math.sin(i) * 0.15, -0.03 + p.y * 0, p.z], rot: [0, i, 0] }); }
}
const TOP = V(HILL.x, HILL.h - 0.15, HILL.z);
const beaconFlame = [];
{
  mesh(scene, new THREE.CylinderGeometry(0.42, 0.3, 0.3, 8), toon(0x6b5a72), { pos: [TOP.x, TOP.y + 0.1, TOP.z] });
  mesh(scene, new THREE.CylinderGeometry(0.5, 0.42, 0.1, 8), toon(0x8a7890), { pos: [TOP.x, TOP.y + 0.3, TOP.z] });
  [[0.44, 0.8, 0xff5a22], [0.3, 1.15, 0xffa03a], [0.16, 1.5, 0xffe58a]].forEach(([r, h, c], i) => beaconFlame.push([mesh(scene, flat(new THREE.ConeGeometry(r, h, 6, 1)), glowMat(c), { cast: false, pos: [TOP.x, TOP.y + 0.35 + h / 2, TOP.z] }), h, i]));
}
const beam = mesh(scene, new THREE.CylinderGeometry(0.5, 0.12, 60, 10, 1, true), glowMat(0xffc878, { transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }), { cast: false, pos: [TOP.x, TOP.y + 30, TOP.z] });
const beaconHalo = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0xffa550, transparent: true, opacity: 0, depthWrite: false, fog: false, blending: THREE.AdditiveBlending })); beaconHalo.position.copy(TOP).setY(TOP.y + 0.9); scene.add(beaconHalo);
const beaconLight = new THREE.PointLight(0xff9a4a, 0, 30, 1.4); beaconLight.position.copy(TOP).setY(TOP.y + 1.2); scene.add(beaconLight);
{ // soft round sprite texture shared by the halos
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c); for (const l of lanterns) l.halo.material.map = tex; beaconHalo.material.map = tex;
}

// ---------- bench, rack, bar ----------
const BENCH = V(-1.45, 0, 0.75), BYAW = 0.62, INC = 50 * Math.PI / 180;
const bench = new THREE.Group(); bench.position.copy(BENCH); bench.rotation.y = BYAW; scene.add(bench);
{
  const PAD = toon(0x2a2f4c), STEEL = toon(0x8f98b8);
  mesh(bench, new THREE.BoxGeometry(0.34, 0.08, 0.4), PAD, { pos: [0, 0.4, 0.06] });
  mesh(bench, new THREE.BoxGeometry(0.32, 0.9, 0.08), PAD, { pos: [0, 0.4 + Math.sin(INC) * 0.44, -0.16 - Math.cos(INC) * 0.44], rot: [-(Math.PI / 2 - INC), 0, 0] });
  mesh(bench, new THREE.BoxGeometry(0.08, 0.06, 1.3), STEEL, { pos: [0, 0.05, -0.3] });
  mesh(bench, new THREE.BoxGeometry(0.5, 0.06, 0.08), STEEL, { pos: [0, 0.05, 0.3] });
  mesh(bench, new THREE.BoxGeometry(0.6, 0.06, 0.08), STEEL, { pos: [0, 0.05, -0.92] });
  mesh(bench, new THREE.BoxGeometry(0.06, 0.34, 0.06), STEEL, { pos: [0, 0.2, 0.06] });
  mesh(bench, new THREE.BoxGeometry(0.06, 0.95, 0.06), STEEL, { pos: [0, 0.5, -0.82], rot: [0.12, 0, 0] });
  for (const s of [-1, 1]) {
    mesh(bench, new THREE.BoxGeometry(0.07, 1.5, 0.07), STEEL, { pos: [s * 0.62, 0.75, -0.72] });
    mesh(bench, new THREE.BoxGeometry(0.07, 0.05, 0.9), STEEL, { pos: [s * 0.62, 0.03, -0.45] });
    mesh(bench, new THREE.BoxGeometry(0.09, 0.05, 0.16), STEEL, { pos: [s * 0.62, 1.3, -0.63] });
  }
}
const bar = new THREE.Group(); scene.add(bar);
{
  mesh(bar, new THREE.CylinderGeometry(0.016, 0.016, 2.0, 6), toon(0xc9d0e6), { rot: [0, 0, Math.PI / 2] });
  for (const s of [-1, 1]) {
    mesh(bar, new THREE.CylinderGeometry(0.21, 0.21, 0.05, 14), toon(0x323856), { pos: [s * 0.8, 0, 0], rot: [0, 0, Math.PI / 2] });
    mesh(bar, new THREE.CylinderGeometry(0.15, 0.15, 0.05, 14), toon(0xe2703a), { pos: [s * 0.86, 0, 0], rot: [0, 0, Math.PI / 2] });
    mesh(bar, new THREE.CylinderGeometry(0.03, 0.03, 0.12, 6), toon(0xc9d0e6), { pos: [s * 0.94, 0, 0], rot: [0, 0, Math.PI / 2] });
  }
}
const sparks = [];
for (let i = 0; i < 14; i++) sparks.push(mesh(scene, new THREE.BoxGeometry(0.045, 0.045, 0.045), glowMat(i % 2 ? 0xffd08a : 0x5fd9c4, { transparent: true }), { cast: false }));

// ---------- the athlete: a joint-driven puppet with per-group muscle geometry ----------
const GROUPS = ['arms', 'forearms', 'shoulders', 'chest', 'back', 'core', 'glutes', 'thighs', 'calves'];
function makeHero() {
  const root = new THREE.Group(); scene.add(root);
  const M = { skin: 0xa9653f, top: 0x35c2b4, bottom: 0x272646, shoe: 0xf4ecdc, hair: 0x231827, band: 0xf6eedc, scarf: 0xd53b2f };
  const base = { arms: M.skin, forearms: M.skin, shoulders: M.skin, chest: M.top, back: M.top, core: M.top, glutes: M.bottom, thighs: M.bottom, calves: M.bottom };
  const G = {}; for (const k of GROUPS) G[k] = toon(base[k], { emissive: 0xff6a20, emissiveIntensity: 0 });
  const skin = toon(M.skin), hair = toon(M.hair), band = toon(M.band), scarf = toon(M.scarf), shoe = toon(M.shoe), dark = toon(0x1b1226), top = toon(M.top);
  const SPH = new THREE.SphereGeometry(1, 14, 10);
  const part = (parent, geo, mat, ol = 0.1, o = {}) => { const m = mesh(parent, geo, mat, o); if (ol) { const k = new THREE.Mesh(geo, INK); k.scale.set(1 + ol, geo.type === 'CylinderGeometry' ? 1 : 1 + ol, 1 + ol); m.add(k); } return m; };
  const cyl = (rTop, rBot, n = 9) => new THREE.CylinderGeometry(rTop, rBot, 1, n);

  const tg = new THREE.Group(); root.add(tg);
  const pelvis = part(tg, SPH, G.glutes, 0.09);
  const abdomen = part(tg, cyl(0.155, 0.135, 10), G.core, 0.08, { pos: [0, 0.165, 0] });
  const chest = part(tg, cyl(0.205, 0.155, 10), G.back, 0.07, { pos: [0, 0.365, 0] });
  const yoke = part(tg, SPH, skin, 0.07, { pos: [0, 0.465, 0] });
  const pecs = [-1, 1].map((s) => part(tg, SPH, G.chest, 0, { pos: [s * 0.088, 0.385, 0.1] }));
  const delts = [-1, 1].map(() => part(tg, SPH, G.shoulders, 0.14));
  part(tg, cyl(0.048, 0.056, 8), skin, 0.2, { pos: [0, 0.51, 0], scale: [1, 0.12, 1] });
  part(tg, new THREE.TorusGeometry(0.08, 0.04, 8, 16), scarf, 0, { pos: [0, 0.535, 0.005], rot: [Math.PI / 2 + 0.18, 0, 0], scale: [1.12, 1, 1] });

  const head = new THREE.Group(); head.position.set(0, 0.725, 0); head.scale.setScalar(1.2); tg.add(head);
  const straps = [-1, 1].map(() => part(tg, new THREE.BoxGeometry(0.05, 0.05, 0.2), top, 0));
  part(head, SPH, skin, 0.075, { scale: [0.15, 0.156, 0.147] });
  part(head, new THREE.SphereGeometry(0.16, 16, 10, 0, Math.PI * 2, 0, 1.72), hair, 0.07, { rot: [-0.52, 0, 0] });
  part(head, SPH, hair, 0.14, { pos: [0, 0.185, -0.06], scale: 0.078 });
  part(head, new THREE.CapsuleGeometry(0.042, 0.17, 4, 8), hair, 0.2, { pos: [0, 0.0, -0.2], rot: [0.35, 0, 0] });
  part(head, new THREE.TorusGeometry(0.154, 0.017, 6, 22), band, 0, { pos: [0, 0.06, 0], rot: [Math.PI / 2 - 0.1, 0, 0] });
  for (const s of [-1, 1]) {
    part(head, SPH, dark, 0, { pos: [s * 0.056, -0.008, 0.139], scale: [0.021, 0.031, 0.012] });
    part(head, SPH, band, 0, { pos: [s * 0.056 + 0.007, 0.004, 0.149], scale: 0.0075 });
    part(head, new THREE.BoxGeometry(0.052, 0.013, 0.012), dark, 0, { pos: [s * 0.056, 0.036, 0.142], rot: [0, 0, -s * 0.14] });
    part(head, SPH, skin, 0.3, { pos: [s * 0.148, -0.012, 0], scale: 0.03 });
  }
  part(head, new THREE.BoxGeometry(0.036, 0.009, 0.01), toon(0x5a2a22), 0, { pos: [0, -0.076, 0.136] });
  part(head, new THREE.BoxGeometry(0.046, 0.022, 0.008), band, 0, { pos: [0.092, -0.046, 0.115], rot: [0, 0.62, 0.1] });

  const limb = (s) => ({
    s,
    upper: part(root, cyl(0.047, 0.056), G.arms, 0.2), elbow: part(root, SPH, G.arms, 0.2), fore: part(root, cyl(0.036, 0.046), G.forearms, 0.24),
    wrist: part(root, cyl(0.04, 0.043), top, 0), hand: part(root, SPH, skin, 0.2), biceps: part(root, SPH, G.arms, 0),
    thigh: part(root, cyl(0.066, 0.09, 10), G.thighs, 0.13), knee: part(root, SPH, G.thighs, 0.15), shin: part(root, cyl(0.043, 0.062), G.calves, 0.2),
    calf: part(root, SPH, G.calves, 0), foot: part(root, new THREE.BoxGeometry(0.1, 0.08, 0.25), shoe, 0.1),
  });
  const L = [limb(1), limb(-1)];
  const tails = [0, 1, 2, 3, 4, 5].map(() => part(root, new THREE.BoxGeometry(0.075, 1, 0.016), scarf, 0));
  const bottle = part(root, new THREE.CylinderGeometry(0.032, 0.032, 0.17, 8), toon(0xdff4ee), 0.25);

  const place = (m, a, b, sx = 1, sz = sx) => { const d = b.clone().sub(a), len = Math.max(d.length(), 1e-4); m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(Y, d.multiplyScalar(1 / len)); m.scale.set(sx, len, sz); };
  const ik = (a, t, l1, l2, pole) => {
    const d0 = t.clone().sub(a), d = clamp(d0.length(), Math.abs(l1 - l2) + 0.01, l1 + l2 - 0.004), dir = d0.normalize();
    const a1 = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(l1 * l1 - a1 * a1, 0));
    const perp = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize();
    return { mid: a.clone().addScaledVector(dir, a1).addScaledVector(perp, h), end: a.clone().addScaledVector(dir, d) };
  };
  const mat4 = new THREE.Matrix4();

  function apply(p, m, glow, t) {
    const U = p.U.clone().normalize(), S = V().crossVectors(U, p.F).normalize(), F = V().crossVectors(S, U);
    tg.position.copy(p.P); tg.quaternion.setFromRotationMatrix(mat4.makeBasis(S, U, F));
    head.rotation.set(p.pitch || 0, p.yaw || 0, 0, 'YXZ');
    const cw = 1 + 0.2 * (m.chest + m.back) / 2;
    pelvis.scale.set(0.165, 0.125, 0.125 * (1 + 0.2 * m.glutes));
    abdomen.scale.set(1 + 0.05 * m.core, 0.25, 0.74);
    chest.scale.set(cw, 0.21, 0.7 + 0.12 * m.chest);
    yoke.scale.set(0.2 * cw, 0.055 + 0.02 * m.shoulders, 0.115);
    const pk = 1 + 0.3 * m.chest; pecs.forEach((x, i) => { x.scale.set(0.1 * pk, 0.08 * pk, 0.036 + 0.012 * m.chest); x.position.set((i ? 1 : -1) * 0.088 * cw, 0.39, 0.108 + 0.012 * m.chest); });
    straps.forEach((x, i) => x.position.set((i ? 1 : -1) * 0.11 * cw, 0.485 + 0.02 * m.shoulders, 0));
    const sw = 0.215 * cw + 0.012, dr = 0.076 * (1 + 0.42 * m.shoulders);
    delts.forEach((x, i) => { x.position.set((i ? 1 : -1) * sw, 0.432, 0); x.scale.setScalar(dr); });
    for (const k of GROUPS) { const g = clamp(glow[k] || 0); G[k].color.set(base[k]).lerp(EMBER, g * 0.8); G[k].emissiveIntensity = g * 0.3; }

    const at = (x, y, z) => p.P.clone().addScaledVector(S, x).addScaledVector(U, y).addScaledVector(F, z);
    const ak = 1.12 + 0.55 * m.arms, fk = 1.12 + 0.4 * m.forearms, tk = 1.1 + 0.3 * m.thighs, ck = 1.12 + 0.3 * m.calves;
    for (const l of L) {
      const s = l.s, sh = at(s * sw, 0.432, 0), hip = at(s * 0.095, -0.03, 0);
      const a = ik(sh, s > 0 ? p.hA : p.hB, 0.28, 0.26, s > 0 ? p.eA : p.eB);
      place(l.upper, sh, a.mid, ak); l.elbow.position.copy(a.mid); l.elbow.scale.setScalar(0.047 * ak);
      place(l.fore, a.mid, a.end, fk); l.hand.position.copy(a.end); l.hand.scale.setScalar(0.05);
      place(l.wrist, a.mid.clone().lerp(a.end, 0.74), a.mid.clone().lerp(a.end, 0.9), 1.12);
      const bend = sh.clone().sub(a.mid).normalize().add(a.end.clone().sub(a.mid).normalize()).normalize();
      place(l.biceps, sh.clone().lerp(a.mid, 0.2), sh.clone().lerp(a.mid, 0.82)); l.biceps.position.addScaledVector(bend, 0.012 + 0.012 * m.arms); l.biceps.scale.set(0.05 * ak, l.biceps.scale.y * 0.5, 0.05 * ak);
      const g = ik(hip, s > 0 ? p.fA : p.fB, 0.43, 0.42, s > 0 ? p.kA : p.kB);
      place(l.thigh, hip, g.mid, tk); l.knee.position.copy(g.mid); l.knee.scale.setScalar(0.066 * tk);
      place(l.shin, g.mid, g.end, ck);
      const back = hip.clone().sub(g.mid).normalize().add(g.end.clone().sub(g.mid).normalize()).normalize();
      place(l.calf, g.mid.clone().lerp(g.end, 0.08), g.mid.clone().lerp(g.end, 0.6)); l.calf.position.addScaledVector(back, 0.014); l.calf.scale.set(0.058 * ck, l.calf.scale.y * 0.5, 0.058 * ck);
      l.foot.position.copy(g.end).addScaledVector(p.foot, 0.055).setY(g.end.y - 0.03); l.foot.quaternion.setFromUnitVectors(Z, p.foot);
      if (s < 0) { bottle.visible = !!p.bottle; if (p.bottle) { bottle.position.copy(a.end).addScaledVector(U, 0.07); bottle.quaternion.setFromUnitVectors(Y, U.clone().addScaledVector(F, -(p.pitch || 0) * 2).normalize()); } }
    }
    // the red scarf trails in the lake breeze
    for (let j = 0; j < 2; j++) {
      let a = at(j ? 0.035 : -0.02, 0.53, -0.085);
      for (let i = 0; i < 3; i++) {
        const w = Math.sin(t * 4.2 - i * 0.9 + j * 1.7) * 0.25 + Math.sin(t * 2.3 + j) * 0.15;
        const d = V(-0.85 + j * 0.1, -0.42 - i * 0.12 + w * 0.5, 0.12 + w * 0.6).addScaledVector(F, -0.35).normalize();
        const b = a.clone().addScaledVector(d, 0.14); place(tails[j * 3 + i], a, b); a = b;
      }
    }
  }
  return { apply, root };
}
const EMBER = new THREE.Color(0xff7a2a);
const hero = makeHero();

// ---------- poses ----------
const dirOf = (yaw) => V(Math.sin(yaw), 0, Math.cos(yaw));
function stand(pos, yaw, t, o = {}) {
  const F = dirOf(yaw), S = V().crossVectors(Y, F), br = Math.sin(t * 1.9) * 0.006;
  const P = pos.clone().setY(0.925 + br);
  const hand = (s) => P.clone().addScaledVector(S, s * 0.31).add(V(0, 0.432 - 0.525 + br, 0)).addScaledVector(F, 0.05);
  return { P, U: V(Math.sin(t * 0.9) * 0.012, 1, 0), F, yaw: o.look || 0, pitch: o.pitch || 0, hA: hand(1), hB: hand(-1), eA: F.clone().multiplyScalar(-1).addScaledVector(S, 0.5), eB: F.clone().multiplyScalar(-1).addScaledVector(S, -0.5),
    fA: pos.clone().addScaledVector(S, 0.145).setY(0.07), fB: pos.clone().addScaledVector(S, -0.145).setY(0.07), kA: F.clone().addScaledVector(S, 0.2), kB: F.clone().addScaledVector(S, -0.2), foot: F };
}
const barTop = () => bench.localToWorld(V(0, 1.44, -0.32)), barLow = () => bench.localToWorld(V(0, 0.93, -0.07)), barRack = () => bench.localToWorld(V(0, 1.36, -0.63));
function press(k, t) { // k: 0 bar on the chest, 1 locked out
  const Fh = dirOf(BYAW), S = V().crossVectors(Y, Fh);
  const U = Y.clone().multiplyScalar(Math.sin(INC)).addScaledVector(Fh, -Math.cos(INC)), F = Fh.clone().multiplyScalar(Math.sin(INC)).addScaledVector(Y, Math.cos(INC));
  const P = bench.localToWorld(V(0, 0.555, 0.0)), b = barLow().lerp(barTop(), k);
  b.addScaledVector(Fh, Math.sin(k * Math.PI) * 0.03);
  const foot = (s) => bench.localToWorld(V(s * 0.24, 0.07, 0.46));
  return { P, U, F, yaw: 0, pitch: -0.12, bar: b, hA: b.clone().addScaledVector(S, 0.31), hB: b.clone().addScaledVector(S, -0.31),
    eA: S.clone().multiplyScalar(0.9).addScaledVector(Y, -0.6).addScaledVector(Fh, 0.15), eB: S.clone().multiplyScalar(-0.9).addScaledVector(Y, -0.6).addScaledVector(Fh, 0.15),
    fA: foot(1), fB: foot(-1), kA: Y.clone().addScaledVector(Fh, 0.6).addScaledVector(S, 0.25), kB: Y.clone().addScaledVector(Fh, 0.6).addScaledVector(S, -0.25), foot: Fh };
}
function sit(t, drink) {
  const Fh = seatF, S = V().crossVectors(Y, Fh), lean = 0.2 - drink * 0.16, br = Math.sin(t * 1.6) * 0.006;
  const U = Y.clone().multiplyScalar(Math.cos(lean)).addScaledVector(Fh, Math.sin(lean)), F = Fh.clone().multiplyScalar(Math.cos(lean)).addScaledVector(Y, -Math.sin(lean));
  const P = SEAT.clone().setY(0.52 + br).addScaledVector(Fh, 0.04);
  const headC = P.clone().addScaledVector(U, 0.71);
  const knee = (s) => P.clone().addScaledVector(Fh, 0.36).addScaledVector(S, s * 0.17).setY(0.55);
  const hB = knee(-1).lerp(headC.clone().addScaledVector(F, 0.2).addScaledVector(Y, -0.09).addScaledVector(S, -0.03), drink);
  return { P, U, F, yaw: 0.25 * (1 - drink), pitch: -0.3 * drink + 0.12, bottle: 1, hA: knee(1), hB, eA: S.clone().addScaledVector(Fh, -0.5), eB: S.clone().multiplyScalar(-1).addScaledVector(Fh, -0.5).addScaledVector(Y, -0.3 * drink),
    fA: P.clone().addScaledVector(Fh, 0.44).addScaledVector(S, 0.15).setY(0.07), fB: P.clone().addScaledVector(Fh, 0.5).addScaledVector(S, -0.15).setY(0.07), kA: Y.clone().addScaledVector(Fh, 0.5), kB: Y.clone().addScaledVector(Fh, 0.5), foot: Fh };
}
function mix(a, b, k) {
  if (k <= 0) return a; if (k >= 1) return b;
  const o = { yaw: lerp(a.yaw, b.yaw, k), pitch: lerp(a.pitch, b.pitch, k), bottle: k < 0.3 ? a.bottle : b.bottle };
  for (const n of ['P', 'U', 'F', 'hA', 'hB', 'eA', 'eB', 'fA', 'fB', 'kA', 'kB', 'foot']) o[n] = a[n].clone().lerp(b[n], k);
  o.foot.normalize(); return o;
}

// ---------- timeline ----------
const CUTS = [4.0, 11.2, 24.6];
const REP0 = 4.95, REP = 0.86, REPS = 6, TAP = 10.4, BELL_T = 16.0, STAND0 = 16.35;
const LIGHT = [-9, -9, -9, -9, -9, 20.3, 21.35, 22.1, 22.8], BEACON = 23.3;
const cams = [
  [0.0, [-6.6, 3.9, 12.0], [0.2, 2.3, 0], 46], [4.0, [1.5, 2.0, 8.4], [-0.5, 1.7, 0.3], 46],
  [4.0, [-0.7, 1.05, 6.3], [-1.45, 0.72, 0.6], 40], [10.4, [-0.9, 1.0, 5.6], [-1.45, 0.76, 0.6], 40], [11.2, [-0.9, 1.0, 5.6], [-1.45, 0.76, 0.6], 40],
  [11.2, [0.3, 2.0, 7.4], [2.35, 1.3, 0.6], 42], [16.0, [0.8, 1.7, 6.3], [2.45, 1.3, 0.6], 42], [18.3, [0.8, 1.7, 6.3], [2.45, 1.3, 0.6], 42],
  [20.4, [-2.2, 4.3, 14.5], [4.3, 3.0, -4.6], 42], [24.6, [-1.2, 4.9, 15.4], [4.5, 3.25, -4.6], 42],
  [24.6, [0.5, 1.0, 7.0], [0.5, 0.8, 1.2], 40], [30.5, [0.5, 1.0, 6.7], [0.5, 0.8, 1.2], 40],
];
function cam(t) {
  let i = 0; while (i < cams.length - 2 && t >= cams[i + 1][0]) i++;
  const a = cams[i], b = cams[i + 1], k = ss(a[0], b[0] === a[0] ? a[0] + 1 : b[0], t);
  camera.position.set(...a[1]).lerp(V(...b[1]), k); camera.fov = lerp(a[3], b[3], k);
  camera.lookAt(V(...a[2]).lerp(V(...b[2]), k)); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
}
function repK(t) { // bar height 0..1 through the set
  const u = (t - REP0) / REP; if (u < 0 || u >= REPS) return 1;
  const f = u - Math.floor(u); return f < 0.45 ? 1 - ss(0, 0.45, f) : f < 0.52 ? 0 : ss(0.52, 0.97, f);
}
const restShown = (t) => t < 11.7 ? 60 : t < 14.2 ? lerp(60, 10, (t - 11.7) / 2.5) : t < 15.1 ? lerp(10, 3, (t - 14.2) / 0.9) : Math.max(0, 3 * (1 - (t - 15.1) / 0.9));
const litCount = (t) => LIGHT.filter((x) => t >= x).length;

const BASE = { arms: 0.4, forearms: 0.35, shoulders: 0.4, chest: 0.4, back: 0.4, core: 0.3, glutes: 0.35, thighs: 0.45, calves: 0.35 };
const WEEK1 = { arms: 0.02, forearms: 0.05, shoulders: 0.02, chest: 0.0, back: 0.08, core: 0.1, glutes: 0.2, thighs: 0.25, calves: 0.2 };
const WEEK12 = { arms: 0.95, forearms: 0.6, shoulders: 1.0, chest: 1.0, back: 0.7, core: 0.4, glutes: 0.3, thighs: 0.4, calves: 0.3 };

const $ = (id) => document.getElementById(id);
const show = (id, o, y = 0) => { const e = $(id); e.style.opacity = clamp(o); if (y !== null) e.style.translate = `0 ${y}px`; return e; };
const win = (t, a, b, f = 0.3) => ss(a, a + f, t) * (1 - ss(b - f, b, t));
const proj = (v) => { const p = v.clone().project(camera); return [(p.x * 0.5 + 0.5) * W, (-p.y * 0.5 + 0.5) * H]; };
const fmt = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
const CHIPS = [[0, '01', 'One living world'], [4.0, '02', 'The set is the scene'], [11.2, '03', 'Rest is a place'], [18.3, '04', 'The session is a climb'], [24.6, '05', 'Your body is the save file']];

function frame(t) {
  cam(t); sky.position.copy(camera.position); water.material.uniforms.t.value = t;
  const sc = t < 4 ? 1 : t < 11.2 ? 2 : t < 18.3 ? 3 : t < 24.6 ? 4 : 5;

  // athlete
  let pose, morph = BASE, glow = {};
  const k = repK(t), effort = t > REP0 && t < REP0 + REPS * REP ? 0.55 + 0.45 * (1 - k) : Math.max(0, 1 - (t - REP0 - REPS * REP) / 1.2) * (t > REP0 ? 0.6 : 0);
  if (sc === 1) pose = stand(V(-0.35, 0, 1.25), 0.25, t, { look: -0.5 + ss(1.5, 3.2, t) * 0.25 });
  else if (sc === 2) { const rk = t < 4.6 ? lerp(0, 1, ss(4.1, 4.6, t)) : 1; pose = press(k, t); if (rk < 1) pose.bar.lerp(barRack(), 1 - rk); glow = { chest: effort, shoulders: effort * 0.7, arms: effort * 0.5 }; }
  else if (sc === 3 || sc === 4) {
    const drink = win(t, 12.3, 13.9, 0.45), up = ss(STAND0, STAND0 + 0.9, t);
    const st = stand(SEAT.clone().addScaledVector(seatF, 0.42), Math.atan2(seatF.x, seatF.z) + ss(STAND0, STAND0 + 1.4, t) * 0.9, t, { look: 0.3 });
    pose = mix(sit(t, drink), st, up);
    if (up > 0) { const pump = win(t, STAND0 + 0.6, STAND0 + 1.9, 0.3); pose.hA.lerp(pose.P.clone().add(V(0, 0.78, 0)).addScaledVector(st.F, 0.12).addScaledVector(V().crossVectors(Y, st.F), 0.3), pump); pose.bottle = 0; }
    glow = { chest: 0.35 * (1 - ss(11.6, 15.6, t)), shoulders: 0.25 * (1 - ss(11.6, 15.6, t)) };
  } else {
    const g = ss(25.6, 28.6, t); morph = {}; for (const n of GROUPS) morph[n] = lerp(WEEK1[n], WEEK12[n], g);
    const flex = ss(27.9, 28.6, t);
    pose = stand(V(0.5, 0, 1.2), -0.75 + (t - 24.6) * 0.3 - ss(28, 30, t) * 0.55, t, { look: 0 });
    if (flex > 0) { const Sd = V().crossVectors(Y, pose.F);
      for (const [h, e, sg] of [['hA', 'eA', 1], ['hB', 'eB', -1]]) { pose[h].lerp(pose.P.clone().add(V(0, 0.06, 0)).addScaledVector(Sd, sg * 0.2).addScaledVector(pose.F, 0.03), flex); pose[e] = Sd.clone().multiplyScalar(sg).addScaledVector(pose.F, -0.35); } }
    const pul = 0.35 + 0.25 * Math.sin(t * 5); glow = { chest: g * pul, shoulders: g * pul, arms: g * pul * 0.9 };
  }
  hero.apply(pose, morph, glow, t);

  // bar and set sparks
  const bp = sc === 2 ? pose.bar : barRack(); bar.position.copy(bp); bar.rotation.y = BYAW;
  sparks.forEach((s, i) => { const u = (t - TAP) / 0.9; s.visible = sc === 2 && u > 0 && u < 1; if (!s.visible) return; const a = i / 14 * Math.PI * 2; s.position.copy(barTop()).add(V(Math.cos(a) * u * 1.1, Math.sin(a) * u * 1.1 + u * 0.6 - u * u * 0.9, Math.sin(a * 3) * 0.3 * u)); s.material.opacity = 1 - u; s.rotation.set(u * 5, u * 3, 0); });

  // fire, embers, flags
  const fl = 1 + wob(t, 3.1) * 0.16;
  flames.forEach(([m, h, i]) => { const s = 1 + wob(t + i * 1.7, 3.5) * 0.22; m.scale.set(1 + wob(t + i, 2.2) * 0.12, s, 1); m.position.y = 0.1 + h * s / 2; m.rotation.y = t * (1 + i); });
  fireLight.position.set(FIRE.x, 0.7, FIRE.z); fireLight.intensity = 15 * fl;
  embers.forEach((e, i) => { const u = (t * 0.45 + rnd(i)) % 1; e.position.set(FIRE.x + Math.sin(i * 2.4 + u * 4) * 0.22 * (0.4 + u), 0.4 + u * 2.1, FIRE.z + Math.cos(i * 1.7 + u * 3) * 0.22 * (0.4 + u)); e.material.opacity = (1 - u) * 0.9; });
  flags.forEach(([f, i]) => { f.rotation.y = 2.9 + Math.sin(t * 2.2 + i) * 0.22; f.scale.y = 1 + Math.sin(t * 5 + i * 2) * 0.06; });
  heroFill.position.copy(pose.P).add(V(0.6, 0.9, 1.6)); heroFill.intensity = sc === 5 ? 5 : sc === 2 ? 3.5 : sc === 1 ? 2.5 : 0;

  // rest ring, bell, shock waves
  const rs = restShown(t), inRest = sc === 3 && t < BELL_T + 2.2;
  ringBack.visible = ring.visible = sc === 3 && t < BELL_T + 0.1;
  if (ring.visible) { ring.geometry.dispose(); ring.geometry = new THREE.RingGeometry(1.0, 1.12, 56, 1, Math.PI / 2, Math.max(0.001, Math.PI * 2 * rs / 60)); ringMat.color.set(rs < 10 ? (Math.sin(t * 22) > 0 ? 0xffb45a : 0xff7a3a) : 0x5fd9c4); ringMat.opacity = ss(11.3, 11.7, t); }
  const bt = t - BELL_T; pulse.visible = bt > 0 && bt < 1.2; if (pulse.visible) { pulse.scale.setScalar(1 + bt * 3.2); pulse.material.opacity = 1 - bt / 1.2; }
  bellSwing.rotation.z = bt > -0.25 ? 0.62 * Math.exp(-Math.max(bt, 0) * 1.1) * Math.sin((bt + 0.25) * 9.5) : Math.sin(t * 1.3) * 0.03;
  bellMat.emissiveIntensity = bt > 0 ? Math.exp(-bt * 1.4) * 1.6 : 0;
  waves.forEach((w, i) => { const u = (bt - i * 0.32) / 1.5; w.visible = u > 0 && u < 1 && sc === 3; if (!w.visible) return; w.position.copy(BELLC); w.lookAt(camera.position); w.scale.setScalar(0.25 + u * 1.9); w.material.opacity = (1 - u) * 0.9; });

  // lantern trail and beacon
  const lit = litCount(t);
  lanterns.forEach((l, i) => { const a = clamp((t - LIGHT[i]) / 0.35), pop = i >= 5 ? Math.max(0, 1 - Math.abs((t - LIGHT[i]) - 0.25) / 0.45) : 0; l.mat.color.set(0x38405e).lerp(new THREE.Color(0xffc266), a); l.halo.material.opacity = a * (0.75 + 0.1 * Math.sin(t * 6 + i)); l.halo.scale.setScalar(1.3 + pop * 2.2); });
  const bk = ss(BEACON, BEACON + 0.5, t);
  beaconFlame.forEach(([m, h, i]) => { const s = bk * (1 + wob(t + i * 1.3, 3.3) * 0.2); m.visible = bk > 0; m.scale.set(bk, Math.max(s, 0.001), bk); m.position.y = TOP.y + 0.35 + h * s / 2; m.rotation.y = t * (1 + i); });
  beam.material.opacity = bk * (0.38 + 0.08 * Math.sin(t * 7)); beaconHalo.material.opacity = bk * 0.9; beaconHalo.scale.setScalar(5 + Math.sin(t * 6) * 0.4 + Math.max(0, 1 - (t - BEACON) / 0.8) * 5 * bk); beaconLight.intensity = bk * 40;

  renderer.render(scene, camera);

  // ---------- HUD ----------
  const chip = CHIPS.findLast((c) => t >= c[0]); $('chipn').textContent = chip[1]; $('chipt').textContent = chip[2];
  show('chip', Math.min(...CHIPS.map((c) => Math.abs(t - c[0]) < 0.4 && c[0] > 0 ? Math.abs(t - c[0]) / 0.4 : 1)) * ss(0.2, 0.7, t));
  show('mark', 1);
  show('title', win(t, 0.5, 3.8, 0.5), (1 - ss(0.5, 1.1, t)) * 24);
  // session bar
  const pct = sc <= 2 ? lerp(44, 56, ss(TAP, TAP + 0.5, t)) : Math.round(Math.max(lit, 5) / 9 * 100);
  $('sessb').style.width = pct + '%'; $('sessp').textContent = Math.round(pct) + '%';
  $('sesst').textContent = fmt(700 + (sc === 2 ? (t - 4) * 4 : sc === 3 ? 45 + (60 - rs) : sc === 4 ? 110 + (t - 18.3) * 150 : 0));
  show('sess', win(t, 4.3, 18.6, 0.4));
  // set card
  const reps = clamp(Math.floor((t - REP0) / REP + 0.5), 0, REPS);
  document.querySelectorAll('#pips i').forEach((e, i) => e.classList.toggle('on', i < reps));
  $('pipl').textContent = reps === 0 ? 'Your athlete lifts with you' : reps < REPS ? 'Rep ' + reps : 'Six clean reps';
  show('card', win(t, 4.3, 11.1, 0.35), (1 - ss(4.3, 4.8, t)) * 60);
  const press1 = win(t, TAP - 0.05, TAP + 0.25, 0.08);
  $('done').style.transform = `translateY(${press1 * 6}px) scale(${1 - press1 * 0.03})`; $('done').style.boxShadow = `0 ${6 - press1 * 6}px 0 #b9622a`;
  $('done').style.background = t > TAP + 0.1 ? '#5fd9c4' : '#f79a4f'; $('done').textContent = t > TAP + 0.1 ? '✓ 420 kg banked' : '✓ Set done';
  const tp = $('tap'), tu = (t - (TAP - 0.25)) / 0.7; tp.style.left = '470px'; tp.style.top = '1160px'; tp.style.opacity = tu > 0 && tu < 1 ? Math.min(1, tu * 6) * (1 - tu) : 0; tp.style.transform = `scale(${0.55 + clamp(tu) * 0.7})`;
  const fu = (t - TAP - 0.1) / 0.75, bpS = proj(barTop()); const fe = $('float'); fe.style.left = bpS[0] + 'px'; fe.style.top = bpS[1] - 40 - clamp(fu) * 90 + 'px'; fe.style.opacity = sc === 2 && fu > 0 && fu < 1 ? Math.min(1, fu * 5) * (1 - fu * fu) : 0;
  // rest timer anchored over the fire in the world
  const fp = proj(FIRE.clone().setY(2.0)), re = $('rest'); re.style.left = fp[0] + 'px'; re.style.top = fp[1] + 'px';
  re.style.opacity = sc === 3 ? ss(11.5, 11.9, t) * (1 - ss(BELL_T + 0.45, BELL_T + 0.8, t)) : 0;
  $('restt').textContent = t >= BELL_T ? 'GO' : fmt(Math.ceil(rs)); $('restt').style.color = t >= BELL_T ? '#ffd08a' : rs < 10 ? '#ffb45a' : '#f3ecdd';
  $('restt').style.transform = `scale(${1 + Math.max(0, 1 - Math.abs(bt - 0.12) / 0.25) * 0.22})`;
  $('restl').textContent = t >= BELL_T ? 'Rest’s up' : 'Rest · recovering'; $('rests').style.opacity = t > 11.9 && t < 15.1 ? 1 : 0;
  show('notif', ss(BELL_T + 0.15, BELL_T + 0.5, t) * (1 - ss(18.0, 18.35, t)), (1 - ss(BELL_T + 0.15, BELL_T + 0.55, t)) * -150);
  const bz = $('buzz'); bz.style.opacity = bt > 0.15 && bt < 1.5 ? 1 - (bt - 0.15) / 1.35 : 0; bz.style.transform = `translateX(${Math.sin(t * 90) * 5}px)`;
  // captions
  const cap = $('cap'); let co = 0, ct = '';
  if (sc === 3) { co = win(t, BELL_T + 0.7, 18.3, 0.35); ct = 'It rings in your pocket.<small>Screen locked, music playing, phone face down.</small>'; }
  if (sc === 4) { co = win(t, 18.9, 24.5, 0.4); ct = t < BEACON ? 'Every set lights the trail.' : 'Finish the workout, light the summit.'; if (Math.abs(t - BEACON) < 0.25) co *= Math.abs(t - BEACON) / 0.25; }
  cap.innerHTML = ct; cap.style.opacity = co; cap.style.bottom = sc === 4 ? '86px' : '96px';
  // climb
  show('climb', win(t, 19.4, 24.5, 0.4)); const shown = Math.max(lit, 5);
  $('climbn').textContent = Math.round(shown / 9 * 100); $('climbl').textContent = shown === 9 ? 'All 9 sets · workout complete' : shown + ' of 9 sets';
  document.querySelectorAll('#steps i').forEach((e, i) => e.classList.toggle('on', i < shown));
  $('climb').style.transform = `scale(${1 + Math.max(0, ...LIGHT.slice(5).map((x) => 1 - Math.abs(t - x - 0.12) / 0.2)) * 0.05})`; $('climb').style.transformOrigin = '0 0';
  // body
  const g5 = ss(25.6, 28.6, t);
  show('week', win(t, 24.9, 30.6, 0.4)); $('weekn').textContent = 'Week ' + Math.round(lerp(1, 12, g5));
  show('tiles', win(t, 25.3, 28.5, 0.4), (1 - ss(25.3, 25.8, t)) * 40);
  [[24, 100], [19, 82], [17, 74]].forEach(([p, w], i) => { $('tv' + i).textContent = '+' + Math.round(p * g5) + '%'; $('tg' + i).style.width = w * g5 + '%'; });
  show('end', ss(28.7, 29.3, t), (1 - ss(28.7, 29.3, t)) * 20);
  $('dip').style.opacity = Math.max(0, ...CUTS.map((c) => 1 - Math.abs(t - c) / 0.24), 1 - t / 0.35, 1 - (DURATION - t) / 0.4);
}

await document.fonts.ready;
await Promise.all(['700 20px Cinzel', '500 20px "Alegreya Sans"', '800 20px "Alegreya Sans"', '600 20px "Pixelify Sans"'].map((f) => document.fonts.load(f)));
window.frame = frame; window.DURATION = DURATION;
frame(+(q.get('t') || 0));
if (q.has('play')) { const t0 = performance.now(); const loop = () => { frame(((performance.now() - t0) / 1000) % DURATION); requestAnimationFrame(loop); }; loop(); }
window.ready = true;
