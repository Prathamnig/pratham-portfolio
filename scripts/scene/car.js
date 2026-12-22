/* The show car, modelled in code: a lofted body, glass canopy, wheels and light bars. Front is +x. */
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';

const L = 2.34;
/** Smooth curve through [x, value] points. */
function curve(pts) {
  return (x) => {
    let i = 0; while (i < pts.length - 2 && x > pts[i + 1][0]) i++;
    const p = (k) => pts[Math.max(0, Math.min(pts.length - 1, k))];
    const [x1, y1] = p(i), [x2, y2] = p(i + 1), t = Math.max(0, Math.min(1, (x - x1) / (x2 - x1)));
    const m = (k) => { const a = p(k - 1), b = p(k + 1); return (b[1] - a[1]) / (b[0] - a[0]); };
    const h = x2 - x1, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * y1 + (t3 - 2 * t2 + t) * h * m(i) + (-2 * t3 + 3 * t2) * y2 + (t3 - t2) * h * m(i + 1);
  };
}
const top = curve([[-L, 0.8], [-2, 0.9], [-1.4, 0.91], [-0.6, 0.83], [0.3, 0.79], [0.95, 0.82], [1.38, 0.86], [1.75, 0.78], [2.08, 0.63], [L, 0.46]]);
const bottom = curve([[-L, 0.34], [-2, 0.22], [-1.2, 0.15], [1.2, 0.14], [2, 0.16], [L, 0.22]]);
const width = curve([[-L, 0.94], [-1.9, 0.99], [-1.35, 1.01], [-0.4, 0.93], [0.5, 0.92], [1.35, 1.01], [1.9, 0.98], [L, 0.86]]);
const roof = curve([[-1.62, 0.84], [-1.1, 1.0], [-0.5, 1.15], [-0.05, 1.18], [0.4, 1.09], [0.9, 0.9], [1.28, 0.72]]);
const WHEELS = [-1.36, 1.38], WR = 0.37, WY = 0.36, AR = 0.405;

const pw = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e);
/** Point on the body shell at station x and angle a around the section. */
function shell(x, a, out) {
  const end = Math.pow(Math.abs(x / L), 9), endH = Math.pow(Math.abs(x / L), 18);
  const w = width(x) * Math.sqrt(Math.max(0, 1 - end)), yt = top(x), yb = bottom(x), yc = (yt + yb) / 2;
  const hh = ((yt - yb) / 2) * Math.sqrt(Math.max(0, 1 - endH));
  const s = pw(Math.sin(a), 0.5), y = yc + hh * s;
  let z = w * pw(Math.cos(a), 0.42);
  z *= 1 - 0.1 * Math.max(0, s) ** 2 - 0.05 * Math.max(0, -s) ** 2;
  z *= 1 - 0.035 * Math.exp(-(((y - 0.44) / 0.09) ** 2)) * (1 - end);   // scooped flank line
  return out.set(x, y, z);
}
function loft(nx, na, x0, x1, fn, ease) {
  const pos = [], idx = [], v = new THREE.Vector3();
  for (let i = 0; i <= nx; i++) {
    const u = (i / nx) * 2 - 1, x = (x0 + x1) / 2 + ((x1 - x0) / 2) * (ease ? Math.sin((u * Math.PI) / 2) : u);
    for (let j = 0; j < na; j++) { fn(x, (j / na) * Math.PI * 2, v); pos.push(v.x, v.y, v.z); }
  }
  for (let i = 0; i < nx; i++) for (let j = 0; j < na; j++) {
    const a = i * na + j, b = i * na + ((j + 1) % na), c = a + na, d = b + na;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  return g;
}
/** Line hugging the body at height y, wrapping round one end of the car. */
function wrap(y, from, dir) {
  const v = new THREE.Vector3(), half = [];
  for (let i = 0; i <= 60; i++) {
    const x = dir * (from + (L - from) * Math.sin((i / 60) * Math.PI / 2));
    let lo = -Math.PI / 2, hi = Math.PI / 2;
    for (let k = 0; k < 24; k++) { const m = (lo + hi) / 2; shell(x, m, v); if (v.y < y) lo = m; else hi = m; }
    half.push(new THREE.Vector3(x + dir * 0.004, y, Math.max(0, v.z) + 0.004));
  }
  const other = half.slice(0, -1).reverse().map((p) => new THREE.Vector3(p.x, p.y, -p.z));
  return new THREE.CatmullRomCurve3([...half, ...other]);
}

/** Half-width of the body at (x, y). */
const probe = new THREE.Vector3();
function flank(x, y) {
  let lo = -Math.PI / 2, hi = Math.PI / 2;
  for (let k = 0; k < 24; k++) { const m = (lo + hi) / 2; shell(x, m, probe); if (probe.y < y) lo = m; else hi = m; }
  return probe.z;
}
/** Trim line that follows the bodywork around a wheel. */
function archLine(wx) {
  const pts = [];
  for (let i = 0; i <= 48; i++) { const a = -0.22 + (i / 48) * (Math.PI + 0.44), x = wx + Math.cos(a) * AR, y = WY + Math.sin(a) * AR; pts.push(new THREE.Vector3(x, y, flank(x, y))); }
  return new THREE.CatmullRomCurve3(pts);
}

export function makeCar(plateText, fontFamily) {
  const car = new THREE.Group();
  const paint = new THREE.MeshPhysicalMaterial({ color: 0xe9dcc3, metalness: 0.25, roughness: 0.34, clearcoat: 1, clearcoatRoughness: 0.04, side: THREE.DoubleSide });
  // Cut the wheel openings per pixel, so their edges stay perfectly round.
  paint.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCar;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCar = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCar;')
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\nif (abs(vCar.z) > .45 && min(distance(vCar.xy, vec2(${WHEELS[0]}, ${WY})), distance(vCar.xy, vec2(${WHEELS[1]}, ${WY}))) < .402) discard;`)
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\nif (!gl_FrontFacing) gl_FragColor.rgb = vec3(.006);');   // inside of the shell
  };
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x0b0a09, metalness: 0.1, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.02, side: THREE.DoubleSide });
  const dark = new THREE.MeshStandardMaterial({ color: 0x0d0c0b, roughness: 0.7, side: THREE.DoubleSide });
  const metal = new THREE.MeshStandardMaterial({ color: 0xcdbf9f, metalness: 1, roughness: 0.24 });
  const head = new THREE.MeshBasicMaterial({ color: 0xfff4dc, toneMapped: false });
  const tail = new THREE.MeshBasicMaterial({ color: 0xff3b22, toneMapped: false });
  const add = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); car.add(o); return o; };

  const body = loft(220, 96, -L, L, shell, true);
  body.computeVertexNormals();
  add(body, paint);

  const canopy = loft(80, 72, -1.62, 1.28, (x, a, v) => {
    const u = (x + 0.17) / 1.45, w = 0.76 * Math.pow(Math.max(0, 1 - Math.abs(u) ** 3.2), 0.5), base = top(x) - 0.1, h = Math.max(0, roof(x) - base);
    const s = Math.max(0, Math.sin(a)); v.set(x, base + h * Math.pow(s, 0.62), w * pw(Math.cos(a), 0.72) * (1 - 0.16 * s));
  }, true);
  canopy.computeVertexNormals(); add(canopy, glass);

  // Arches, sills, splitter, diffuser
  const well = new THREE.CylinderGeometry(0.415, 0.415, 0.34, 40, 1, true, Math.PI / 2, Math.PI).rotateX(Math.PI / 2), wellBack = new THREE.CircleGeometry(0.415, 40, 0, Math.PI);
  const inner = new THREE.MeshBasicMaterial({ color: 0x050403, side: THREE.DoubleSide });
  const tyre = new THREE.LatheGeometry([[0.24, -0.13], [0.33, -0.135], [0.362, -0.11], [WR, -0.06], [WR, 0.06], [0.362, 0.11], [0.33, 0.135], [0.24, 0.13]].map(([r, y]) => new THREE.Vector2(r, y)), 56).rotateX(Math.PI / 2);
  const lip = new THREE.TorusGeometry(0.262, 0.013, 10, 56);
  for (const wx of WHEELS) for (const s of [-1, 1]) {
    const trim = add(new THREE.TubeGeometry(archLine(wx), 90, 0.012, 8), dark); trim.scale.z = s;
    add(well, inner, wx, WY, s * 0.63); add(wellBack, inner, wx, WY, s * 0.47);
    const w = new THREE.Group(); w.position.set(wx, WY, s * 0.8);
    w.add(new THREE.Mesh(tyre, dark), new THREE.Mesh(lip, metal));
    w.children[1].position.z = s * 0.125;
    const back = new THREE.Mesh(new THREE.CircleGeometry(0.255, 40), dark); back.position.z = s * 0.03; w.add(back);
    for (let k = 0; k < 10; k++) {
      const sp = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.215, 0.022), metal), g = new THREE.Group();
      sp.position.y = 0.145; sp.rotation.x = s * -0.12; g.rotation.z = (k / 10) * Math.PI * 2; g.position.z = s * 0.105; g.add(sp); w.add(g);
    }
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.03, 24).rotateX(Math.PI / 2), metal); hub.position.z = s * 0.115; w.add(hub);
    car.add(w);
  }
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(1.86, 0.045, 0.06), dark, 0.01, 0.165, s * 0.8);
  add(new THREE.BoxGeometry(0.4, 0.025, 1.1), dark, 1.88, 0.15, 0);
  add(new THREE.BoxGeometry(0.3, 0.08, 1.05), dark, -2.0, 0.22, 0);

  add(new THREE.TubeGeometry(wrap(0.5, 1.72, 1), 160, 0.011, 8), head);
  add(new THREE.TubeGeometry(wrap(0.7, 1.86, -1), 160, 0.013, 8), tail);

  // Number plate
  const c = document.createElement('canvas'); c.width = 512; c.height = 112;
  const g = c.getContext('2d'); g.fillStyle = '#f7f1e4'; g.fillRect(0, 0, 512, 112); g.fillStyle = '#1b1612'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `700 70px ${fontFamily}`; g.fillText(plateText.toUpperCase(), 256, 60, 470);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const plate = add(new THREE.PlaneGeometry(0.6, 0.131), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5 }), -L - 0.012, 0.5, 0); plate.rotation.y = -Math.PI / 2;

  // Join every part that shares a material, so the car costs a handful of draw calls.
  car.updateMatrixWorld(true);
  const groups = new Map(), old = [];
  car.traverse((o) => {
    if (!o.isMesh || o === plate) return;
    const geo = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrixWorld);
    geo.deleteAttribute('uv');
    if (!groups.has(o.material)) groups.set(o.material, []);
    groups.get(o.material).push(geo); old.push(o.geometry);
  });
  car.clear(); old.forEach((o) => o.dispose()); car.add(plate);
  for (const [m, list] of groups) car.add(new THREE.Mesh(mergeGeometries(list), m));

  // The floor reflection is dim, so it gets a simpler paint without the clearcoat.
  const paintLow = new THREE.MeshStandardMaterial({ metalness: 0.3, roughness: 0.2, side: THREE.DoubleSide });
  paintLow.color = paint.color; paintLow.onBeforeCompile = paint.onBeforeCompile;
  const twin = car.clone(); twin.traverse((o) => { if (o.material === paint) o.material = paintLow; });

  return { car, twin, paint, head, tail };
}
