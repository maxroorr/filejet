// FILEJET — original procedural 3D models (logo mark, laptop, phone, transfer stream)
import * as THREE from './vendor/three.module.js';

// One brand colour (Jet Teal) + ink + white. Nothing else.
export const BRAND = { jet: 0x1f6fff, jetDeep: 0x1450d8, jetLight: 0x4fb8ff, jetTint: 0xeaf2ff, ink: 0x0b1530, mist: 0xf3f6fc, white: 0xffffff };

function makeEnv(renderer) {
  const pm = new THREE.PMREMGenerator(renderer);
  const scene = new THREE.Scene();
  const geo = new THREE.SphereGeometry(20, 32, 16);
  const cols = []; const pos = geo.attributes.position;
  const top = new THREE.Color(0xffffff), mid = new THREE.Color(0xeef3fb), bot = new THREE.Color(0xdde7f7);
  for (let i = 0; i < pos.count; i++) { const y = pos.getY(i) / 20; const c = y > 0 ? mid.clone().lerp(top, y) : mid.clone().lerp(bot, -y); cols.push(c.r, c.g, c.b); }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  scene.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const panel = (c, x, y, z, s) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s), new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); scene.add(m); };
  panel(new THREE.Color(2.2, 2.2, 2.2), 6, 10, 6, 6);
  panel(new THREE.Color(1.3, 1.4, 1.38), -10, 2, 4, 6);
  panel(new THREE.Color(1.0, 1.3, 1.25), 8, -2, -8, 6);
  const tex = pm.fromScene(scene, 0.03).texture; pm.dispose(); return tex;
}
function roundedRect(w, h, r) {
  const s = new THREE.Shape(); const x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}
function slab(w, h, depth, r, bevel = 0.04) {
  const g = new THREE.ExtrudeGeometry(roundedRect(w, h, r), { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 4, curveSegments: 18 });
  g.translate(0, 0, -depth / 2); return g;
}
// device screens show the FILEJET UI in brand colours
function screenTexture(w, h, kind) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const x = cv.getContext('2d');
  x.fillStyle = '#F5F8FE'; x.fillRect(0, 0, w, h);
  const ph = kind === 'phone';
  // header band
  x.fillStyle = '#1F6FFF'; x.fillRect(0, 0, w, h * (ph ? 0.34 : 0.3));
  // file glyph
  const fw = w * (ph ? 0.3 : 0.16), fh = fw * 1.26, fx = w / 2 - fw / 2, fy = h * (ph ? 0.06 : 0.04), ear = fw * 0.34;
  x.fillStyle = '#FFFFFF';
  x.beginPath(); x.moveTo(fx, fy); x.lineTo(fx + fw - ear, fy); x.lineTo(fx + fw, fy + ear); x.lineTo(fx + fw, fy + fh); x.lineTo(fx, fy + fh); x.closePath(); x.fill();
  x.fillStyle = '#1F6FFF';
  const ax = fx + fw * 0.2, ay = fy + fh * 0.6, aw = fw * 0.6;
  x.beginPath(); x.moveTo(ax, ay - fh * 0.05); x.lineTo(ax + aw * 0.55, ay - fh * 0.05); x.lineTo(ax + aw * 0.55, ay - fh * 0.14); x.lineTo(ax + aw, ay); x.lineTo(ax + aw * 0.55, ay + fh * 0.14); x.lineTo(ax + aw * 0.55, ay + fh * 0.05); x.lineTo(ax, ay + fh * 0.05); x.closePath(); x.fill();
  // rows
  const rows = ph ? 4 : 3;
  for (let i = 0; i < rows; i++) {
    const ry = h * ((ph ? 0.4 : 0.38) + i * (ph ? 0.14 : 0.18)), rh = h * (ph ? 0.1 : 0.13);
    x.fillStyle = '#FFFFFF'; x.beginPath(); x.roundRect(w * 0.07, ry, w * 0.86, rh, rh * 0.25); x.fill();
    x.fillStyle = '#EAF2FF'; x.beginPath(); x.roundRect(w * 0.1, ry + rh * 0.2, rh * 0.6, rh * 0.6, rh * 0.15); x.fill();
    x.fillStyle = 'rgba(11,21,48,.12)'; x.beginPath(); x.roundRect(w * 0.1 + rh * 0.8, ry + rh * 0.25, w * 0.4, rh * 0.16, rh * 0.08); x.fill();
    x.fillStyle = '#EAF2FF'; x.beginPath(); x.roundRect(w * 0.1 + rh * 0.8, ry + rh * 0.58, w * 0.6, rh * 0.14, rh * 0.07); x.fill();
    x.fillStyle = '#1F6FFF'; x.beginPath(); x.roundRect(w * 0.1 + rh * 0.8, ry + rh * 0.58, w * 0.6 * [0.9, 0.55, 0.3, 0.75][i], rh * 0.14, rh * 0.07); x.fill();
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

// ---------- the FILEJET mark in 3D: aerospace F + fighter-jet J (same geometry as the wordmark) ----------
const shp = pts => { const s = new THREE.Shape(); s.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]); s.closePath(); return s; };
function jetShapes(x) {
  const c = x + 44;
  const body = new THREE.Shape();
  body.moveTo(c, 114); body.lineTo(x + 55, 82); body.lineTo(x + 55, 36);
  body.absarc(x + 19, 36, 36, 0, -Math.PI / 2, true);
  body.lineTo(x, 0); body.lineTo(x, 22); body.lineTo(x + 19, 22);
  body.absarc(x + 19, 36, 14, -Math.PI / 2, 0, false);
  body.lineTo(x + 33, 82); body.closePath();
  const hole = new THREE.Path(); [[c, 100], [c - 4.5, 92], [c - 4, 80], [c + 4, 80], [c + 4.5, 92]].forEach((p, i) => i ? hole.lineTo(p[0], p[1]) : hole.moveTo(p[0], p[1])); hole.closePath();
  body.holes.push(hole);
  return [body,
    shp([[x + 33, 84], [x + 21, 70], [x + 33, 73]]), shp([[x + 55, 84], [x + 55, 73], [x + 67, 70]]),
    shp([[x + 33, 70], [x + 1, 40], [x + 1, 33], [x + 33, 43]]), shp([[x + 55, 70], [x + 55, 43], [x + 87, 33], [x + 87, 40]])];
}
function fShapes() {
  return [shp([[0, 0], [22, 0], [22, 100], [9, 100], [0, 91]]), shp([[0, 78], [58, 78], [72, 100], [0, 100]]), shp([[0, 39], [44, 39], [58, 61], [0, 61]])];
}
export function buildMark({ detail = 1, onBrand = false } = {}) {
  const k = 0.02;
  const ext = { depth: 24, bevelEnabled: true, bevelThickness: 3, bevelSize: 2.2, bevelSegments: 3 * detail, curveSegments: 32 };
  const fMat = new THREE.MeshPhysicalMaterial({ color: onBrand ? 0xffffff : BRAND.ink, roughness: 0.28, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08 });
  const jMat = new THREE.MeshPhysicalMaterial({ color: BRAND.jet, roughness: 0.2, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.1 });
  const g = new THREE.Group();
  const f = new THREE.Group(); fShapes().forEach(sh => { const m = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, ext), fMat); m.castShadow = true; f.add(m); });
  const j = new THREE.Group(); jetShapes(84).forEach(sh => { const m = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, ext), jMat); m.castShadow = true; j.add(m); });
  g.add(f, j);
  g.scale.setScalar(k); g.position.set(-86 * k, -57 * k, -12 * k);
  const wrap = new THREE.Group(); wrap.add(g);
  wrap.userData = { f, j };
  return wrap;
}

function buildLaptop() {
  const g = new THREE.Group();
  const shell = new THREE.MeshPhysicalMaterial({ color: 0xf6f8fc, roughness: 0.35, metalness: 0.2, clearcoat: 0.6 });
  const base = new THREE.Mesh(slab(2.7, 1.8, 0.08, 0.14, 0.03), shell); base.rotation.x = -Math.PI / 2; base.castShadow = base.receiveShadow = true;
  const deck = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 0.85), new THREE.MeshStandardMaterial({ color: 0xe4eaf5, roughness: 0.7 })); deck.rotation.x = -Math.PI / 2; deck.position.set(0, 0.075, -0.25);
  const pad = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.45), new THREE.MeshStandardMaterial({ color: 0xeaf0f8, roughness: 0.5 })); pad.rotation.x = -Math.PI / 2; pad.position.set(0, 0.076, 0.5);
  const hinge = new THREE.Group(); hinge.position.set(0, 0.05, -0.88);
  const lid = new THREE.Mesh(slab(2.7, 1.75, 0.06, 0.14, 0.03), shell); lid.position.y = 0.88; lid.castShadow = true;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 1.55), new THREE.MeshBasicMaterial({ map: screenTexture(1024, 640, 'laptop'), toneMapped: false })); screen.position.set(0, 0.88, 0.065);
  hinge.add(lid, screen); hinge.rotation.x = -0.22;
  g.add(base, deck, pad, hinge); return g;
}
function buildPhone() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(slab(0.95, 1.9, 0.09, 0.17, 0.035), new THREE.MeshPhysicalMaterial({ color: 0x0b1530, roughness: 0.25, metalness: 0.3, clearcoat: 1 })); body.castShadow = true;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 1.76), new THREE.MeshBasicMaterial({ map: screenTexture(420, 880, 'phone'), toneMapped: false })); screen.position.z = 0.085;
  g.add(body, screen); return g;
}

// ---------- Hero scene: PC  ⇢ file jets ⇢  phone ----------
export function createHero(canvas, { compact = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(); scene.environment = makeEnv(renderer);
  const cam = new THREE.PerspectiveCamera(compact ? 34 : 30, 2, 0.1, 100);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xdfe7f5, 0.9));
  const sun = new THREE.DirectionalLight(0xffffff, 1.5); sun.position.set(3, 7, 5); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024); sun.shadow.radius = 8; Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 5, bottom: -5 }); scene.add(sun);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.ShadowMaterial({ opacity: 0.1, color: 0x0b1a4a })); floor.rotation.x = -Math.PI / 2; floor.position.y = -1.05; floor.receiveShadow = true; scene.add(floor);

  const root = new THREE.Group(); scene.add(root);
  const laptop = buildLaptop(); laptop.position.set(-2.5, -1.0, 0.1); laptop.rotation.y = 0.4; laptop.scale.setScalar(0.9);
  const phone = buildPhone(); phone.position.set(2.6, -0.05, 0.5); phone.rotation.set(-0.08, -0.45, 0.06);
  const mark = buildMark(); mark.position.set(0, 0.75, 0.2); mark.scale.setScalar(0.62);
  root.add(laptop, phone, mark);

  // flying mini-files along the jet path
  const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(-2.1, 0.3, 0.4), new THREE.Vector3(-1.0, 1.3, 0.5), new THREE.Vector3(0.4, 1.5, 0.6), new THREE.Vector3(1.6, 1.0, 0.6), new THREE.Vector3(2.45, 0.5, 0.75)]);
  const NF = 7;
  const miniGeo = new THREE.ExtrudeGeometry((() => { const s = new THREE.Shape(); const w = 0.22, h = 0.28, e = 0.08; s.moveTo(-w / 2, -h / 2); s.lineTo(w / 2, -h / 2); s.lineTo(w / 2, h / 2 - e); s.lineTo(w / 2 - e, h / 2); s.lineTo(-w / 2, h / 2); s.closePath(); return s; })(), { depth: 0.03, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2 });
  const miniMats = [new THREE.MeshPhysicalMaterial({ color: BRAND.jet, roughness: 0.3, clearcoat: 1 }), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.3, clearcoat: 1 })];
  const minis = Array.from({ length: NF }, (_, i) => { const m = new THREE.Mesh(miniGeo, miniMats[i % 2]); m.castShadow = true; root.add(m); return m; });
  const N = 46;
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.03, 10, 8), new THREE.MeshBasicMaterial({ color: BRAND.jet, transparent: true, opacity: 0.55 }), N); root.add(dots);

  let active = 0, target = 0, pulse = 0, mx = 0, my = 0, raf = 0, visible = true, flow = 0; const t0 = performance.now();
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), Pv = new THREE.Vector3(), Tg = new THREE.Vector3();
  const onMove = e => { const r = canvas.getBoundingClientRect(); mx = (e.clientX - r.left) / r.width - 0.5; my = (e.clientY - r.top) / r.height - 0.5; };
  window.addEventListener('pointermove', onMove);
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    const pr = renderer.getPixelRatio();
    if (canvas.width !== Math.floor(w * pr) || canvas.height !== Math.floor(h * pr)) {
      renderer.setSize(w, h, false); cam.aspect = w / h;
      // fit the scene width (7.4 units) inside the view, push it to the right on wide desktop cards
      const fitW = compact ? 7.6 : 9.4, dist = (fitW / 2) / Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) / cam.aspect;
      const z = Math.max(compact ? 8.4 : 9.5, dist + 1.5);
      cam.position.set(0, 1.4, z); cam.lookAt(0, 0.25, 0);
      if (!compact && cam.aspect > 1.4) cam.setViewOffset(w, h, -w * 0.235, -h * 0.04, w, h); else cam.clearViewOffset();
      cam.updateProjectionMatrix();
    }
  }
  function frame(now) {
    raf = requestAnimationFrame(frame); if (!visible) return; resize();
    const t = (now - t0) / 1000;
    active += (target - active) * 0.05; pulse *= 0.93; flow += 0.0018 + active * 0.01;
    mark.rotation.y = -0.12 + Math.sin(t * 0.7) * 0.16 + mx * 0.3; mark.rotation.x = Math.sin(t * 0.5) * 0.08 + my * 0.2;
    mark.position.y = 0.7 + Math.sin(t * 1.2) * 0.07; mark.scale.setScalar(0.62 * (1 + pulse * 0.14));
    mark.userData.j.position.y = Math.sin(t * 2.2) * 3 + active * 6; mark.userData.j.rotation.z = Math.sin(t * 1.6) * 0.012;
    laptop.position.y = -1.0 + Math.sin(t * 0.9 + 1) * 0.03;
    phone.position.y = -0.05 + Math.sin(t * 1.1) * 0.08; phone.rotation.z = 0.06 + Math.sin(t * 0.8) * 0.04;
    root.rotation.y = mx * 0.16; root.rotation.x = my * 0.05;
    minis.forEach((m, i) => {
      const u = (i / NF + flow * 1.2) % 1; curve.getPointAt(u, Pv); m.position.copy(Pv);
      curve.getTangentAt(u, Tg); m.rotation.set(0, -0.3, Math.atan2(Tg.y, Tg.x) - Math.PI / 2 + Math.PI / 2);
      const s = Math.sin(u * Math.PI) * (0.55 + active * 0.6); m.scale.setScalar(Math.max(0.001, s));
    });
    for (let i = 0; i < N; i++) { const u = (i / N + flow) % 1; curve.getPointAt(u, Pv); S.setScalar(Math.sin(u * Math.PI) * (0.6 + active)); M.compose(Pv, Q, S); dots.setMatrixAt(i, M); }
    dots.instanceMatrix.needsUpdate = true;
    renderer.render(scene, cam);
  }
  raf = requestAnimationFrame(frame);
  const io = new IntersectionObserver(es => { visible = es[0].isIntersecting && !document.hidden; }); io.observe(canvas);
  document.addEventListener('visibilitychange', () => { visible = !document.hidden; });
  return { setActive(v) { target = v ? 1 : 0; }, pulse() { pulse = 1; }, dispose() { cancelAnimationFrame(raf); io.disconnect(); window.removeEventListener('pointermove', onMove); renderer.dispose(); } };
}

// ---------- Small mark (titlebar / app bar / icon renderer) ----------
export function createMark(canvas, { still = false, angle = -0.32, onBrand = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: still });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.NeutralToneMapping;
  const scene = new THREE.Scene(); scene.environment = makeEnv(renderer);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xe4ebf6, 0.8));
  const d = new THREE.DirectionalLight(0xffffff, 1.4); d.position.set(2, 4, 5); scene.add(d);
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50); cam.position.set(0, 0, 7.2);
  const mark = buildMark({ detail: still ? 2 : 1, onBrand }); mark.position.x = -0.18; scene.add(mark); mark.rotation.set(0.1, angle, 0);
  let raf = 0; const t0 = performance.now();
  const w = canvas.clientWidth || canvas.width, h = canvas.clientHeight || canvas.height; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
  function frame(now) {
    const t = (now - t0) / 1000;
    if (!still) { raf = requestAnimationFrame(frame); mark.rotation.y = angle + Math.sin(t * 0.9) * 0.35; mark.userData.j.position.y = Math.sin(t * 2.2) * 3; }
    renderer.render(scene, cam);
  }
  frame(performance.now());
  return { dispose() { cancelAnimationFrame(raf); renderer.dispose(); }, renderer };
}
