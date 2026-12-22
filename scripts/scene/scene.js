/* The showroom: car on a turntable, halo-lit name, polished floor, and a hall of light
   that the camera travels through as the page scrolls. */
import * as THREE from 'three';
import { FontLoader } from '../vendor/FontLoader.js';
import { TextGeometry } from '../vendor/TextGeometry.js';
import { makeCar } from './car.js';
import { $, clamp, damp, easeOut, lerp, onFrame, prefs } from '../utils.js';
import { scroll } from '../scroll.js';

/** Paint finishes. `light` tints the lamps. Wall and text colours live in tokens.css. */
export const FINISHES = {
  cream:  { paint: 0xe6d5b4, light: 0xffecca, metal: 0.18 },
  pearl:  { paint: 0xf6f4ef, light: 0xfdfaf4, metal: 0.1 },
  oxblood:{ paint: 0x5a0f17, light: 0xffdfc2, metal: 0.45 },
  green:  { paint: 0x12382b, light: 0xf6efcf, metal: 0.45 }
};
const SIGN_Z = -5.2, FOV = 30, GATES = 11, GATE_GAP = 8.5, INTRO = 2.6;

export async function initScene(name) {
  const canvas = $('#scene');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  // Start within a pixel budget; the frame loop lowers it further if needed.
  let dpr = Math.min(devicePixelRatio, 1.75, Math.max(0.9, Math.sqrt(1.4e6 / (innerWidth * innerHeight))));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x17120e);
  scene.fog = new THREE.Fog(0x17120e, 14, 58);
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 160);

  /* ---------- reflections: a dark room with long softboxes overhead ---------- */

  {
    const room = new THREE.Scene(); room.background = new THREE.Color(0x0c0a08);
    const box = (w, h, x, y, z, power) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
      m.material.color.setRGB(power, power * 0.94, power * 0.82); m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m);
    };
    box(16, 1.5, 0, 7, 0.5, 9); box(16, 0.5, 0, 6, 4.5, 6); box(16, 0.5, 0, 6, -4, 6);
    box(1.2, 5, -11, 3, 5, 3.2); box(1.2, 5, 11, 3, 4, 3.2); box(9, 0.7, 0, 1.6, 12, 1.5);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshBasicMaterial({ color: 0x1c1712, side: THREE.DoubleSide })); floor.rotation.x = -Math.PI / 2; floor.position.y = -1.5; room.add(floor);
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(room, 0.015).texture; pm.dispose();
  }
  const key = new THREE.DirectionalLight(0xffffff, 1.5); key.position.set(2, 8, 5); scene.add(key);
  scene.add(new THREE.AmbientLight(0xffffff, 0.12));

  /* ---------- soft textures ---------- */
  const blob = (stops) => {
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), r = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    stops.forEach(([at, col]) => r.addColorStop(at, col)); g.fillStyle = r; g.fillRect(0, 0, 256, 256);
    return new THREE.CanvasTexture(c);
  };
  const glowTex = blob([[0, 'rgba(255,255,255,1)'], [0.18, 'rgba(255,255,255,.45)'], [0.5, 'rgba(255,255,255,.1)'], [1, 'rgba(255,255,255,0)']]);
  const glow = (op, w, h) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); return m; };

  /* ---------- everything above the floor is drawn twice: once upside down as its reflection ---------- */
  const stage = new THREE.Group(), mirror = new THREE.Group(); mirror.scale.y = -1;
  scene.add(stage, mirror);

  const plateFont = "'Mona Sans', sans-serif";
  await document.fonts.load(`700 70px ${plateFont}`).catch(() => {});
  const real = makeCar(name, plateFont);
  const twin = real.twin;
  const bay = new THREE.Group(), bayM = new THREE.Group(); bay.add(real.car); bayM.add(twin); stage.add(bay); mirror.add(bayM);

  // Headlight and tail light bloom
  const beams = [glow(0, 1.5, 0.5), glow(0, 3.6, 0.9)], tails = [glow(0.5, 2.6, 0.7)];
  beams[0].position.set(2.36, 0.5, 0); beams[1].position.set(2.5, 0.48, 0); tails[0].position.set(-2.42, 0.7, 0);
  for (const b of beams) { b.rotation.y = Math.PI / 2; b.material.color.set(0xffe9c4); b.material.side = THREE.DoubleSide; real.car.add(b); }
  tails[0].rotation.y = -Math.PI / 2; tails[0].material.color.set(0xff3a20); real.car.add(tails[0]);

  // Ring of light set into the floor
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xffecca, toneMapped: false });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(3.05, 0.012, 6, 160).rotateX(Math.PI / 2), ringMat); ring.position.y = 0.012;
  const ringGlow = new THREE.Mesh(new THREE.RingGeometry(2.6, 3.5, 128, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color() }, o: { value: 0.3 } },
    vertexShader: 'varying float r; void main(){ r=length(position.xz); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform vec3 c; uniform float o; varying float r; void main(){ float d=1.-clamp(abs(r-3.05)/.45,0.,1.); gl_FragColor=vec4(c,d*d*d*o); }' }));
  ringGlow.position.y = 0.006;
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 3.5).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: blob([[0, 'rgba(0,0,0,.95)'], [0.45, 'rgba(0,0,0,.8)'], [0.75, 'rgba(0,0,0,.25)'], [1, 'rgba(0,0,0,0)']]), transparent: true, depthWrite: false, opacity: 0.72 }));
  shadow.position.y = 0.004; real.car.add(shadow);
  bay.add(ring, ringGlow);

  // Polished stone: see-through enough to show the mirrored room underneath
  const floorMat = new THREE.MeshBasicMaterial({ color: 0x17120e, transparent: true, opacity: 0.8 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(120, 160).rotateX(-Math.PI / 2), floorMat); floor.position.z = -50; floor.renderOrder = -1; scene.add(floor);
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(17, 11).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false })); pool.position.y = 0.002; bay.add(pool);

  /* ---------- halo-lit name ---------- */
  const font = new FontLoader().parse(await (await fetch('assets/fonts/mona-expanded.typeface.json')).json());
  const sign = new THREE.Group(), signM = new THREE.Group(); stage.add(sign); mirror.add(signM);
  const signFace = new THREE.MeshBasicMaterial({ color: 0xfff3dc }), signSide = new THREE.MeshStandardMaterial({ color: 0x8c7a5c, metalness: 0.9, roughness: 0.3 });
  const signDim = new THREE.MeshBasicMaterial({ color: 0 });   // quieter in the reflection, so text on top stays readable
  const letters = []; let halo, haloTex;
  function buildSign(aspect) {
    letters.splice(0).forEach((l) => { sign.remove(l.a); signM.remove(l.b); l.a.geometry.dispose(); });
    if (halo) { sign.remove(halo); halo.material.dispose(); haloTex.dispose(); }
    let x = 0; const cap = 1;
    for (const ch of name) {
      if (ch === ' ') { x += 0.4; continue; }
      const g = new TextGeometry(ch, { font, size: cap, depth: 0.12, curveSegments: 14, bevelEnabled: false });
      g.computeBoundingBox(); const b = g.boundingBox, w = b.max.x - b.min.x; g.translate(-(b.min.x + b.max.x) / 2, 0, 0);
      const a = new THREE.Mesh(g, [signFace, signSide]), m = new THREE.Mesh(g, signDim);
      letters.push({ a, b: m, x: x + w / 2 }); sign.add(a); signM.add(m); x += w + 0.075;
    }
    letters.forEach((l) => { l.x -= (x - 0.075) / 2; });
    const visW = 2 * Math.tan((FOV * Math.PI) / 360) * (view.z - SIGN_Z) * aspect, s = Math.min((visW * (aspect < 0.8 ? 0.9 : 0.8)) / x, 2.6);
    for (const g of [sign, signM]) { g.scale.setScalar(s); g.position.set(0, aspect < 0.8 ? 2.1 : 1.2, SIGN_Z); }
    // Halo: the same word, blurred, glowing behind the letters
    const c = document.createElement('canvas'); c.width = 1024; c.height = 320; const g = c.getContext('2d');
    g.filter = 'blur(26px)'; g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    const k = 1024 / (x + 2); g.setTransform(k, 0, 0, k, 512, 210);
    for (const l of letters) { const bb = l.a.geometry.boundingBox; g.fillRect(l.x - (bb.max.x - bb.min.x) / 2, -bb.max.y, bb.max.x - bb.min.x, bb.max.y - bb.min.y); }
    haloTex = new THREE.CanvasTexture(c);
    halo = new THREE.Mesh(new THREE.PlaneGeometry(x + 2, ((x + 2) * 320) / 1024), new THREE.MeshBasicMaterial({ map: haloTex, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false }));
    halo.position.set(0, (210 - 160) / k, -0.35); sign.add(halo);
  }

  /* ---------- hall of light ---------- */
  const gateMat = new THREE.MeshBasicMaterial({ color: 0xffecca }), W = 5.4, H = 5.2, R = 1.1, path = new THREE.CurvePath();
  const v = (x, y) => new THREE.Vector3(x, y, 0);
  path.add(new THREE.LineCurve3(v(-W, 0), v(-W, H - R))); path.add(new THREE.QuadraticBezierCurve3(v(-W, H - R), v(-W, H), v(-W + R, H)));
  path.add(new THREE.LineCurve3(v(-W + R, H), v(W - R, H))); path.add(new THREE.QuadraticBezierCurve3(v(W - R, H), v(W, H), v(W, H - R)));
  path.add(new THREE.LineCurve3(v(W, H - R), v(W, 0)));
  const gateGeo = new THREE.TubeGeometry(path, 160, 0.035, 6), gates = [], hall = [];
  for (let i = 0; i < GATES; i++) {
    const a = new THREE.Mesh(gateGeo, gateMat.clone()), b = new THREE.Mesh(gateGeo, a.material); a.position.z = b.position.z = -11 - i * GATE_GAP; stage.add(a); mirror.add(b); gates.push(a); hall.push(a, b);
  }
  // Ceiling softbox over the car
  const soft = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 0.42).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffecca, toneMapped: false })), softs = [], softTwins = [];
  for (const z of [-2.6, 0.2, 3]) { const m = soft.clone(); m.position.set(0, 4.6, z); bay.add(m); const r = m.clone(); bayM.add(r); softs.push(m); softTwins.push(r); hall.push(m, r); }

  /* ---------- camera keyframes along the page ---------- */
  const view = { z: 11.2, y: 1.45 }, END_Z = -96;
  let keys = [], narrow = false;
  function layoutKeys() {
    const vh = innerHeight, top = (id) => $(id).offsetTop, end = document.documentElement.scrollHeight - vh;
    keys = [
      { at: 0, p: [0, view.y, view.z], look: narrow ? 0.35 : 0.98, yaw: 0 },
      { at: vh * 0.6, p: [0, 1.9, 4.4], look: 0.95, yaw: 0.6 },
      { at: vh * 1.05, p: [0, 2.15, -3.4], look: 1.9, yaw: 1.3 },
      { at: top('#about'), p: [0, 1.9, -13], look: 1.9, yaw: 2 },
      { at: top('#games'), p: [0, 1.9, -30], look: 1.9, yaw: 2 },
      { at: top('#journey'), p: [0, 1.9, -58], look: 1.9, yaw: 2 },
      { at: Math.max(top('#contact'), end - 2), p: [narrow ? 0 : 1.7, 1.35, END_Z + (narrow ? 13 : 9.6)], look: narrow ? 0.2 : 1.55, yaw: 2 }
    ];
  }
  function sample(y) {
    let i = 0; while (i < keys.length - 2 && y > keys[i + 1].at) i++;
    const a = keys[i], b = keys[i + 1], t = clamp((y - a.at) / (b.at - a.at)), e = i === 0 ? t * t * (3 - 2 * t) : t;
    return { p: a.p.map((n, k) => lerp(n, b.p[k], e)), look: lerp(a.look, b.look, e), yaw: lerp(a.yaw, b.yaw, e) };
  }

  let lastW = 0, lastH = 0;
  function resize() {
    const w = innerWidth, h = canvas.clientHeight || innerHeight, aspect = w / h;
    if (w === lastW && Math.abs(h - lastH) < 120) { layoutKeys(); return; }   // phone address bar moved, ignore
    lastW = w; lastH = h; narrow = aspect < 0.8;
    view.z = narrow ? 20.5 : aspect < 1.25 ? 13 : 11.2; view.y = narrow ? 1.9 : 1.45;
    renderer.setPixelRatio(dpr); renderer.setSize(w, h, false);
    camera.aspect = aspect; camera.updateProjectionMatrix();
    // Tall screens get a narrower hall, so the arches still read as arches.
    for (const m of softTwins) m.visible = !narrow;
    for (const m of hall) m.scale.x = narrow ? 0.46 : 1;
    buildSign(aspect); layoutKeys();
    if (prefs.reduced) still();
  }

  /* ---------- finish (dynamic theme) ---------- */
  const now = { paint: new THREE.Color(FINISHES.cream.paint), light: new THREE.Color(FINISHES.cream.light) };
  const goal = { paint: now.paint.clone(), light: now.light.clone(), metal: 0.18 };
  let sweep = 0;
  function setFinish(id, instant) {
    const f = FINISHES[id]; goal.paint.set(f.paint); goal.light.set(f.light); goal.metal = f.metal;
    sweep = 1;
    if (instant) { now.paint.copy(goal.paint); now.light.copy(goal.light); real.paint.metalness = f.metal; sweep = 0; }
    if (prefs.reduced) still();
  }

  /* ---------- drag to turn the car, with momentum ---------- */
  let spin = -0.62, spinV = 0, held = false, lastX = 0, lastT = 0, touched = 0;
  const pad = $('#turntable');
  pad.addEventListener('pointerdown', (e) => { held = true; lastX = e.clientX; lastT = e.timeStamp; spinV = 0; pad.setPointerCapture(e.pointerId); pad.classList.add('is-held'); });
  pad.addEventListener('pointermove', (e) => {
    if (!held) return;
    const d = (e.clientX - lastX) * 0.0075, dt = Math.max(1, e.timeStamp - lastT) / 1000;
    spin += d; spinV = lerp(spinV, d / dt, 0.4); lastX = e.clientX; lastT = e.timeStamp; if (prefs.reduced) still();
  });
  const drop = (e) => { if (!held) return; held = false; touched = performance.now(); if (e.timeStamp - lastT > 80) spinV = 0; pad.classList.remove('is-held'); };
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(ev, drop);
  pad.addEventListener('keydown', (e) => { const s = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (s) { e.preventDefault(); spinV = 0; spin += s * 0.26; touched = performance.now(); if (prefs.reduced) still(); } });

  /* ---------- per frame ---------- */
  const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
  addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { mouse.x = (e.clientX / innerWidth) * 2 - 1; mouse.y = (e.clientY / innerHeight) * 2 - 1; } }, { passive: true });
  let intro = 0, charge = 0, chargeS = 0, started = 0, day = 0, slow = 0, frames = 0;
  let recolourUntil = 0, settled = false, lastDay = -1;
  document.documentElement.addEventListener('transitionend', (e) => { if (e.propertyName === '--bg') { settled = false; if (prefs.reduced) still(); } });
  const bg = new THREE.Color(), tmp = new THREE.Color(), look = new THREE.Vector3();

  function draw(dt, time) {
    const k = sample(prefs.reduced ? sectionTop() : scroll.cam), z = k.p[2];
    mouse.sx += (mouse.x - mouse.sx) * damp(3, dt); mouse.sy += (mouse.y - mouse.sy) * damp(3, dt);
    chargeS += (charge - chargeS) * damp(charge ? 20 : 7, dt); started = Math.max(0, started - dt * 0.35);
    const engine = Math.max(chargeS, started);

    for (const c of ['paint', 'light']) now[c].lerp(goal[c], damp(5, dt));
    real.paint.metalness += (goal.metal - real.paint.metalness) * damp(5, dt); real.paint.color.copy(now.paint);

    const wantDay = document.documentElement.classList.contains('is-day') ? 1 : 0; day += (wantDay - day) * damp(5, dt);
    // Follow the page colour (tokens.css) exactly while it is fading, so canvas and page never drift apart.
    if (wantDay !== lastDay || sweep === 1) { recolourUntil = performance.now() + 1500; lastDay = wantDay; }
    if (performance.now() < recolourUntil || !settled) { settled = performance.now() >= recolourUntil; bg.setStyle(getComputedStyle(document.documentElement).getPropertyValue('--bg').trim()); }
    scene.background.copy(bg); scene.fog.color.copy(bg); floorMat.color.copy(bg); floorMat.opacity = lerp(0.8, 0.7, day);
    scene.fog.near = lerp(narrow ? 23 : 14, 5, day); scene.fog.far = lerp(58, 25, day);

    sweep = Math.max(0, sweep - dt * 1.5);

    // Lights come up one after another when the page opens
    const on = (at) => { const t = clamp((intro - at) / 0.5); return t <= 0 ? 0 : t < 0.35 ? 0.55 : t < 0.5 ? 0.15 : easeOut((t - 0.5) / 0.5) * 0.85 + 0.15; };
    const L = [on(0.15), on(0.45), on(0.75)], room = easeOut(clamp((intro - 0.2) / 1.4));
    softMats.forEach((m, i) => m.color.copy(now.light).multiplyScalar(L[i] * (1 + sweep * 0.5)));
    scene.environmentIntensity = room * (1 + Math.sin(sweep * Math.PI) * 0.7); key.intensity = 1.5 * room; key.color.copy(now.light);
    ringMat.color.copy(now.light).multiplyScalar(on(0.95)); ringGlow.material.uniforms.c.value.copy(now.light); ringGlow.material.uniforms.o.value = 0.4 * on(0.95);
    pool.material.color.copy(now.light); pool.material.opacity = 0.16 * room;

    const signOn = on(1.15), part = clamp((view.z - 6 - z) / 9);
    sign.visible = signM.visible = z > SIGN_Z + 0.4;
    signFace.color.copy(now.light).multiplyScalar(0.06 + signOn * 0.98); signDim.color.copy(signFace.color).multiplyScalar(0.4); halo.material.color.copy(now.light); halo.material.opacity = 0.42 * signOn * (1 - part);
    for (const l of letters) { const x = l.x * (1 + part * part * 1.6); l.a.position.x = l.b.position.x = x; }

    const quiet = 1 - 0.88 * clamp((-6 - z) / 6) * (narrow ? 1 : clamp((z - END_Z - 14) / 10));   // dim behind text
    gates.forEach((g, i) => { g.material.color.copy(now.light).lerp(tmp.set(0xffffff), day).multiplyScalar(lerp(0.5 * quiet * on(1.2 + i * 0.07), 1.25, day)); g.visible = g.position.z < z + 1; });

    // The same car waits at the far end, facing away
    const far = z < END_Z + 40; bay.position.z = bayM.position.z = far ? END_Z : 0; bay.visible = bayM.visible = z > -2.6 || (far && day < 0.6);
    if (!held) { spinV *= Math.exp(-dt * 2.6); spin += spinV * dt; if (performance.now() - touched > 2500 && !prefs.reduced) spin += dt * 0.09 * clamp((performance.now() - touched - 2500) / 1500); }
    const yaw = far ? (narrow ? 1.57 : 1.18) + mouse.sx * 0.08 : spin + k.yaw * 0.25;
    real.car.rotation.y = twin.rotation.y = yaw;
    const shake = engine * 0.0035; real.car.position.y = twin.position.y = Math.sin(time * 71) * shake + Math.sin(time * 47) * shake * 0.6;
    const lampOn = far ? 0.25 : clamp(0.2 + engine * 1.3 + (intro > 1.6 && intro < 2.1 ? 0.6 : 0));
    real.head.color.setRGB(1, 0.93, 0.8).multiplyScalar(0.3 + lampOn * 1.1); beams[0].material.opacity = lampOn * 0.75; beams[1].material.opacity = clamp(engine) * 0.55;
    real.tail.color.setRGB(1, 0.16, 0.09).multiplyScalar(far ? 1.1 : 0.55 + engine * 0.6); tails[0].material.opacity = far ? 0.5 * clamp((END_Z + 30 - z) / 14) * (1 - day) : 0.22 + engine * 0.3;

    const rise = prefs.reduced ? 1 : easeOut(clamp(intro / 2.4)), hero = clamp(z / view.z);
    camera.position.set(k.p[0] + mouse.sx * 0.35 * (0.3 + hero), k.p[1] - mouse.sy * 0.16 + (1 - rise) * 0.9, z + (1 - rise) * 2.4 + chargeS * 0.35);
    look.set(k.p[0] * (far ? 0.25 : 1) + mouse.sx * 0.1, k.look, z - 11); camera.lookAt(look);
    const fov = FOV + clamp(Math.abs(scroll.vel) / 5000) * 8; if (Math.abs(fov - camera.fov) > 0.02) { camera.fov += (fov - camera.fov) * damp(5, dt); camera.updateProjectionMatrix(); }
    renderer.render(scene, camera);
  }
  const softMats = softs.map((m) => { m.material = m.material.clone(); return m.material; });
  bayM.children.filter((o) => o.isMesh).forEach((o, i) => { o.material = softMats[i]; });

  function sectionTop() {
    let y = 0; for (const id of ['#about', '#games', '#journey', '#contact']) { const t = $(id).offsetTop; if (t <= scrollY + innerHeight * 0.5) y = t; }
    return y;
  }
  let stillAt = '';
  const stamp = () => `${sectionTop()}|${document.documentElement.classList.contains('is-day')}`;
  function still() { if (!keys.length) return; intro = 9; stillAt = stamp(); mouse.sx = mouse.sy = mouse.x = mouse.y = 0; touched = performance.now(); draw(5, 0); }

  resize();
  addEventListener('resize', resize);
  new ResizeObserver(layoutKeys).observe($('#main'));
  addEventListener('motionchange', () => { if (prefs.reduced) still(); });
  if (scrollY > innerHeight * 0.5) intro = 9;
  if (prefs.reduced) still();

  onFrame((dt, time) => {
    if (prefs.reduced) { if (stamp() !== stillAt) still(); return; }
    intro += dt; draw(dt, time);
    frames++; slow += dt > 0.0195 ? 1 : 0;       // lower the resolution if the device cannot keep up
    if (frames === 90) { if (slow > 40 && dpr > 0.75 && intro > INTRO + 1) { dpr = Math.max(0.75, dpr * 0.85); renderer.setPixelRatio(dpr); renderer.setSize(lastW, lastH, false); } frames = slow = 0; }
  });

  return { setCharge(c) { charge = c; }, ignite() { started = 1; }, setFinish };
}
