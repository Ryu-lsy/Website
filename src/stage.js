// Shared by the building and the workbench: modelling kit, camera moves and picking
import { WebGLRenderer, Scene, PerspectiveCamera, HemisphereLight, DirectionalLight, PointLight, Group, Mesh, InstancedMesh, Object3D, BoxGeometry, CylinderGeometry, SphereGeometry, TorusGeometry, CircleGeometry, ConeGeometry, PlaneGeometry, ExtrudeGeometry, Shape, BufferGeometry, BufferAttribute, MeshStandardMaterial, MeshBasicMaterial, CanvasTexture, TextureLoader, SRGBColorSpace, ACESFilmicToneMapping, PCFShadowMap, Matrix4, Vector2, Vector3, Box3, Raycaster } from 'three';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

export function stage(host, open, version) {
  const tags = host.querySelector('.world-tags');
  const renderer = new WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.toneMapping = ACESFilmicToneMapping; renderer.toneMappingExposure = 1.1;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFShadowMap;
  const scene = new Scene(), cam = new PerspectiveCamera(28, 1, .1, 120);
  scene.add(new HemisphereLight(0xffe3cc, 0x4a3b3a, 1.15));

  // ---- small modelling kit ----
  const mats = new Map(), spin = [], up = new Vector3(0, 1, 0);
  const mat = (c, r = .8, m = 0) => { const k = c + '|' + r + '|' + m; if (!mats.has(k)) mats.set(k, new MeshStandardMaterial({ color: c, roughness: r, metalness: m })); return mats.get(k); };
  const glow = (c) => new MeshBasicMaterial({ color: c, toneMapped: false });
  const put = (g, geo, m, x, y, z) => { const o = new Mesh(geo, m.isMaterial ? m : mat(m)); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  // Boxes and cylinders are placed by the middle of their base
  const box = (g, w, h, d, x, y, z, m) => put(g, new BoxGeometry(w, h, d), m, x, y + h / 2, z);
  const cyl = (g, r, h, x, y, z, m, r2 = r, n = 24) => put(g, new CylinderGeometry(r2, r, h, n), m, x, y + h / 2, z);
  const rod = (g, a, b, r, m) => { const A = new Vector3(...a), B = new Vector3(...b), o = put(g, new CylinderGeometry(r, r, A.distanceTo(B), 12), m, 0, 0, 0); o.position.copy(A).add(B).multiplyScalar(.5); o.quaternion.setFromUnitVectors(up, B.sub(A).normalize()); return o; };
  const pipe = (g, pts, r, m) => pts.slice(1).forEach((b, i) => { rod(g, pts[i], b, r, m); put(g, new SphereGeometry(r * 1.25, 12, 10), m, ...b); });
  const picture = (g, w, h, x, y, z, paint, lit) => {
    const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * h / w); paint(c.getContext('2d'), c.width, c.height);
    const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 4;
    return put(g, new PlaneGeometry(w, h), lit ? new MeshBasicMaterial({ map: t }) : new MeshStandardMaterial({ map: t, roughness: .8 }), x, y, z);
  };
  const frame = (g, w, h, x, y, z, paint, m = 0x2a2422) => { box(g, w + .08, h + .08, .04, x, y - h / 2 - .04, z, m); return picture(g, w, h, x, y, z + .025, paint); };
  const table = (g, w, d, h, x, z, topM, legM) => { box(g, w, .06, d, x, h - .06, z, topM); for (const i of [-1, 1]) for (const j of [-1, 1]) box(g, .06, h - .06, .06, x + i * (w / 2 - .06), 0, z + j * (d / 2 - .06), legM); };
  const books = (g, x, y, z, n, w = .9) => { const cs = [0xb7472a, 0x35524a, 0xd9a441, 0x6b3f2f, 0xe8dcc6, 0x44494d]; let u = x; for (let i = 0; u < x + w && i < n; i++) { const t = .045 + (i * 7 % 5) * .012, h = .2 + (i * 11 % 6) * .02; box(g, t, h, .17, u + t / 2, y, z, cs[(i * 5 + n) % 6]); u += t + .004; } };
  const shelf = (g, w, x, y, z, m = 0x6d4a30) => box(g, w, .04, .24, x, y, z, m);
  const plant = (g, x, z, s = 1) => { cyl(g, .13 * s, .26 * s, x, 0, z, 0xb7583a, .17 * s); for (let i = 0; i < 9; i++) { const a = i * 2.4, l = (.45 + (i % 3) * .14) * s; const o = put(g, new ConeGeometry(.07 * s, l, 5), 0x4c6b43, x + Math.cos(a) * .12 * s, .26 * s + l * .45, z + Math.sin(a) * .12 * s); o.rotation.set(Math.sin(a) * .5, 0, -Math.cos(a) * .5); } };
  const chair = (g, x, z, turn, m) => { const c = new Group(); c.position.set(x, 0, z); c.rotation.y = turn; g.add(c); cyl(c, .22, .04, 0, 0, 0, 0x2b2b2b); cyl(c, .03, .42, 0, .02, 0, 0x777777); box(c, .46, .08, .44, 0, .44, 0, m); box(c, .44, .5, .06, 0, .56, .21, m); };
  const lamp = (g, x, y, z, H = 2.7) => { rod(g, [x, H, z], [x, y + .16, z], .01, 0x222222); cyl(g, .2, .16, x, y, z, 0x26282a, .06); put(g, new SphereGeometry(.07, 16, 12), glow(0xffe2b0), x, y + .02, z); };
  const fan = (g, r, x, y, z, m = 0xc9cfd0, speed = 5) => { const f = new Group(); f.position.set(x, y, z); g.add(f); for (let i = 0; i < 6; i++) { const b = put(f, new BoxGeometry(r * .34, r * .86, .015), m, 0, 0, 0); b.geometry.translate(0, r * .5, 0); b.rotation.set(0, .5, i * Math.PI / 3, 'ZYX'); } const h = put(f, new CylinderGeometry(r * .18, r * .18, .06, 16), 0x3a3f41, 0, 0, 0); h.rotation.x = Math.PI / 2; spin.push([f, speed]); return f; };

  const guitar = (g) => {
      const s = new Shape(); s.moveTo(0, -.42); s.bezierCurveTo(.34, -.42, .36, -.05, .2, .03); s.bezierCurveTo(.13, .08, .27, .36, 0, .36); s.bezierCurveTo(-.27, .36, -.13, .08, -.2, .03); s.bezierCurveTo(-.36, -.05, -.34, -.42, 0, -.42);
      const gt = new Group(); g.add(gt);
      const b = put(gt, new ExtrudeGeometry(s, { depth: .1, bevelEnabled: true, bevelSize: .014, bevelThickness: .012, bevelSegments: 3, curveSegments: 24 }), mat(0xd68a3c, .35), 0, 0, -.05); b.castShadow = true;
      put(gt, new CircleGeometry(.082, 32), 0x1c120c, 0, .06, .066); put(gt, new TorusGeometry(.092, .007, 8, 40), 0x3b2415, 0, .06, .066); box(gt, .2, .03, .02, 0, -.2, .062, 0x2b1a10);
      box(gt, .06, .78, .03, 0, .3, .055, 0x3a2416); box(gt, .1, .17, .025, 0, 1.08, .045, 0x4a2d1a); for (let i = 0; i < 9; i++) box(gt, .058, .005, .004, 0, .42 + i * .07, .086, 0xd8dcdd); for (let i = 0; i < 6; i++) box(gt, .0022, 1.24, .002, -.022 + i * .009, -.18, .09, 0xf2ead8); for (const i of [-1, 1]) for (let j = 0; j < 3; j++) box(gt, .035, .014, .014, i * .065, 1.11 + j * .045, .055, 0xe8e0cc);
      return gt;
  };

  // The CNC router, from a lighter copy of the CAD model
  async function cnc() {
    const r = await fetch('cnc-small.bin' + version); if (!r.ok) throw new Error('model ' + r.status);
    const buf = await r.arrayBuffer(), n = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), at = 4 + n;
    const ks = [[0xc3c8ca, .4, .6], [0x25282a, .5, .3], [0xdfe3e4, .3, .7], [0xe0b478, .7, 0], [0xe2571e, .5, 0], [0x12807f, .45, 0], [0x17191a, .8, 0], [0x4c5357, .5, .4]];
    const geo = head.parts.map((p) => { const q = new Uint16Array(buf, at + p.v[0], p.v[1]), a = new Float32Array(q.length); for (let i = 0; i < q.length; i++) a[i] = p.lo[i % 3] + q[i] * p.s; const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(a, 3)); g.setIndex(new BufferAttribute(new Uint16Array(buf, at + p.f[0], p.f[1]), 1)); return toCreasedNormals(g, .6); });
    const m = new Group(), key = [0, 1, 2, 3].map(() => { const o = new Group(); m.add(o); return o; }), sets = new Map();
    for (const [p, , k, , ...t] of head.inst) { const id = p + '|' + k; if (!sets.has(id)) sets.set(id, []); sets.get(id).push(new Matrix4().set(t[0], t[3], t[6], t[9], t[1], t[4], t[7], t[10], t[2], t[5], t[8], t[11], 0, 0, 0, 1)); }
    for (const [id, ms] of sets) { const [p, k] = id.split('|').map(Number), i = new InstancedMesh(geo[p], mat(...ks[head.parts[p].k]), ms.length); ms.forEach((x, j) => i.setMatrixAt(j, x)); i.castShadow = i.receiveShadow = true; key[k].add(i); }
    m.userData.move = (t) => { const y = -.3 + .22 * Math.cos(t * .5), x = .12 + .4 * Math.sin(t * .8); key[1].position.x = key[2].position.x = key[3].position.x = y; key[2].position.z = key[3].position.z = x; }; m.userData.move(0);
    return m;
  }

  function run({ list, bounds, dir, head: top, sway: amount, tick, live = false }) {
    for (const o of list) {
      const tag = o.tag = document.createElement('button'); tag.className = 'room-tag'; tag.dataset.to = o.id; tag.textContent = o.name; tags.append(tag);
      o.want = o.base; tag.addEventListener('click', () => open(o.id)); for (const [e, v] of [['pointerenter', 1], ['focus', 1], ['pointerleave', 0], ['blur', 0]]) tag.addEventListener(e, () => heat(v ? o : null));
    }
  // ---- camera ----
  const el = renderer.domElement; host.prepend(el);
  const at = new Vector3(), eye = new Vector3(), v = new Vector3(), home = { at: new Vector3(), eye: new Vector3() }, sway = new Vector2(), aim = new Vector2();
  dir.normalize();
  function measure() {
    const c = cam.clone(), k = Math.tan(cam.fov * Math.PI / 360), a = bounds.getCenter(new Vector3()), r = new Vector3(), u = new Vector3(); let d = 24;
    // Room left for the title at the top of the screen
    const head = Math.min(.34, top / host.clientHeight * 2), hy = (2 - head) / 2 * .95;
    for (let i = 0; i < 8; i++) {
      c.position.copy(a).addScaledVector(dir, d); c.lookAt(a); c.updateMatrixWorld(); const b = new Box3();
      for (let n = 0; n < 8; n++) b.expandByPoint(v.set(n & 1 ? bounds.max.x : bounds.min.x, n & 2 ? bounds.max.y : bounds.min.y, n & 4 ? bounds.max.z : bounds.min.z).project(c));
      r.setFromMatrixColumn(c.matrixWorld, 0); u.setFromMatrixColumn(c.matrixWorld, 1);
      a.addScaledVector(r, (b.min.x + b.max.x) / 2 * d * k * c.aspect).addScaledVector(u, ((b.min.y + b.max.y) / 2 + head / 2 - .02) * d * k); d *= Math.max((b.max.x - b.min.x) / 2 / .93, (b.max.y - b.min.y) / 2 / hy);
    }
    home.at.copy(a); home.eye.copy(a).addScaledVector(dir, d);
  }
  let where = '', running = false, raf = 0, clock = 0, then = 0, dirty = true, hot = null;
  function size() { if (!host.clientWidth) return; renderer.setSize(host.clientWidth, host.clientHeight); cam.aspect = host.clientWidth / host.clientHeight; cam.updateProjectionMatrix(); measure(); if (!where) { at.copy(home.at); eye.copy(home.eye); } dirty = true; }
  function draw() {
    cam.position.copy(eye); if (!where) { cam.position.x += sway.x * amount; cam.position.y -= sway.y * amount / 2; } cam.lookAt(at); cam.updateMatrixWorld();
    const w = host.clientWidth, h = host.clientHeight;
    list.forEach((o) => { v.copy(o.anchor).project(cam); o.tag.style.transform = `translate(${((v.x + 1) / 2 * w).toFixed(1)}px,${((1 - v.y) / 2 * h).toFixed(1)}px) translate(-50%,-112%)`; });
    renderer.render(scene, cam); renderer.shadowMap.autoUpdate = live;
  }
  function loop(now) {
    raf = requestAnimationFrame(loop); const dt = Math.min(.05, (now - then) / 1000); then = now;
    if (!still) { clock += dt; spin.forEach(([o, s]) => { o.rotation.z -= s * dt; }); tick(clock); sway.lerp(aim, Math.min(1, dt * 4)); dirty = true; }
    list.forEach((o) => { if (Math.abs(o.want - o.light.intensity) > .05) { o.light.intensity += (o.want - o.light.intensity) * Math.min(1, dt * 9); dirty = true; } });
    if (dirty) { dirty = false; draw(); }
  }
  function heat(o) { if (hot === o) return; hot = o; list.forEach((x) => { x.want = !o ? x.base : x === o ? x.hot : x.dim; x.tag.classList.toggle('hot', x === o); }); el.style.cursor = o ? 'pointer' : ''; }
  function fly(id) {
    where = id; host.classList.toggle('flying', !!id); play(); heat(id ? list.find((o) => o.id === id) : null);
    const o = list.find((x) => x.id === id), a0 = at.clone(), e0 = eye.clone(), a1 = home.at.clone(), e1 = home.eye.clone();
    if (o) { a1.copy(o.at); e1.copy(o.eye(cam.aspect)); }
    const t0 = performance.now(), len = still ? 0 : 950;
    return new Promise((done) => { (function step() { const k = len ? Math.min(1, (performance.now() - t0) / len) : 1, s = k * k * (3 - 2 * k); at.lerpVectors(a0, a1, s); eye.lerpVectors(e0, e1, s); dirty = true; if (where !== id) return done(); if (k < 1) requestAnimationFrame(step); else done(); })(); });
  }
  function play() { if (running) return; running = true; then = performance.now(); dirty = true; raf = requestAnimationFrame(loop); }
  function pause() { if (running && host.clientWidth) draw(); running = false; cancelAnimationFrame(raf); }

  const ray = new Raycaster(), p2 = new Vector2(), under = (e) => { p2.set(e.clientX / host.clientWidth * 2 - 1, 1 - e.clientY / host.clientHeight * 2); ray.setFromCamera(p2, cam); const h = ray.intersectObjects(list.map((o) => o.hit))[0]; return h && list.find((o) => o.hit === h.object); };
  el.addEventListener('pointermove', (e) => { if (where || e.pointerType === 'touch') return; aim.copy(p2.set(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1)); heat(under(e) || null); });
  el.addEventListener('pointerleave', (e) => { if (!where && !e.relatedTarget?.closest?.('.room-tag')) heat(null); });
  el.addEventListener('click', (e) => { const o = !where && under(e); if (o) open(o.id); });
  new ResizeObserver(size).observe(host); size(); tick(0); draw(); host.classList.add('ready');
  return { fly, play, pause };
  }
  return { host, scene, spin, mat, glow, put, box, cyl, rod, pipe, picture, frame, table, books, shelf, plant, chair, lamp, fan, guitar, cnc, run };
}
