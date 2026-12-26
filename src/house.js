// Building cutaway: each room opens a part of the site
import { WebGLRenderer, Scene, PerspectiveCamera, HemisphereLight, DirectionalLight, PointLight, Group, Mesh, InstancedMesh, Object3D, BoxGeometry, CylinderGeometry, SphereGeometry, TorusGeometry, CircleGeometry, ConeGeometry, PlaneGeometry, ExtrudeGeometry, Shape, BufferGeometry, BufferAttribute, MeshStandardMaterial, MeshBasicMaterial, CanvasTexture, TextureLoader, SRGBColorSpace, ACESFilmicToneMapping, PCFShadowMap, Matrix4, Vector2, Vector3, Box3, Raycaster } from 'three';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const W = 4, H = 2.7, D = 3.2, T = .16; // room width, height, depth and slab thickness, in metres
const version = new URL(import.meta.url).search;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

export async function start(open) {
  const host = document.querySelector('#house'), tags = document.querySelector('#house-rooms');
  const renderer = new WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.toneMapping = ACESFilmicToneMapping; renderer.toneMappingExposure = 1.1;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFShadowMap;
  const scene = new Scene(), cam = new PerspectiveCamera(28, 1, .1, 120);
  scene.add(new HemisphereLight(0xffe3cc, 0x4a3b3a, 1.15));
  const sun = new DirectionalLight(0xffc793, 2.1); sun.position.set(-7, 11, 13); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = .03; sun.shadow.bias = -.0005;
  Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 40 }); scene.add(sun, sun.target);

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
  const lamp = (g, x, y, z) => { rod(g, [x, H, z], [x, y + .16, z], .01, 0x222222); cyl(g, .2, .16, x, y, z, 0x26282a, .06); put(g, new SphereGeometry(.07, 16, 12), glow(0xffe2b0), x, y + .02, z); };
  const fan = (g, r, x, y, z, m = 0xc9cfd0, speed = 5) => { const f = new Group(); f.position.set(x, y, z); g.add(f); for (let i = 0; i < 6; i++) { const b = put(f, new BoxGeometry(r * .34, r * .86, .015), m, 0, 0, 0); b.geometry.translate(0, r * .5, 0); b.rotation.set(0, .5, i * Math.PI / 3, 'ZYX'); } const h = put(f, new CylinderGeometry(r * .18, r * .18, .06, 16), 0x3a3f41, 0, 0, 0); h.rotation.x = Math.PI / 2; spin.push([f, speed]); return f; };

  // ---- rooms ----
  const back = -D / 2 + .03, jobs = [];
  const rooms = {
    about: { name: 'About me', wall: 0xe6ddcc, floor: 0xa87446, build(g) {
      const f = frame(g, .95, 1.1, -.95, 1.35, back + .02, (c, w, h) => { c.fillStyle = '#b9a98f'; c.fillRect(0, 0, w, h); });
      jobs.push(new TextureLoader().loadAsync('ryu.jpg').then((t) => { t.colorSpace = SRGBColorSpace; f.material.map = t; f.material.needsUpdate = true; }).catch(() => {}));
      box(g, 1.7, .3, .7, .75, .12, -.95, 0x9c4f33); box(g, 1.7, .5, .18, .75, .42, -1.24, 0x9c4f33); for (const i of [-1, 1]) box(g, .16, .5, .72, .75 + i * .85, .1, -.95, 0x87432b);
      box(g, .42, .3, .12, .3, .44, -1.05, 0xe5c17a).rotation.x = -.2; box(g, .42, .3, .12, 1.2, .44, -1.05, 0x35524a).rotation.x = -.2;
      const r = cyl(g, 1.05, .015, .55, 0, .2, 0xd9c7a6, 1.05, 48); cyl(g, .8, .017, .55, 0, .2, 0xb7583a, .8, 48); r.castShadow = false;
      cyl(g, .4, .05, .55, .36, .2, 0x5d3c26, .4, 32); cyl(g, .04, .36, .55, 0, .2, 0x2b2b2b); box(g, .3, .03, .2, .5, .41, .2, 0xe8dcc6);
      plant(g, -1.65, -1.1, 1.3); plant(g, -.2, -1.25, .8);
      box(g, .9, .8, .4, -1.2, 0, .55, 0x4a3325); box(g, 1, .05, .5, -1.2, .8, .55, 0xe8e2d6); cyl(g, .07, .09, -1.05, .85, .55, 0xffffff); lamp(g, 1.2, 1.75, .3);
    } },
    experience: { name: 'Experience', wall: 0xb9c0a8, floor: 0x7d5a3c, build(g) {
      table(g, 2.1, .8, .76, -.35, -.95, 0xc49762, 0x2d2f30);
      const plan = (c, w, h) => { c.fillStyle = '#1d2224'; c.fillRect(0, 0, w, h); c.strokeStyle = '#e8ece8'; c.lineWidth = 5; c.strokeRect(50, 40, w - 100, h - 80); c.beginPath(); c.moveTo(w * .42, 40); c.lineTo(w * .42, h * .6); c.moveTo(w * .42, h * .6); c.lineTo(w - 50, h * .6); c.stroke(); c.strokeStyle = '#ff9159'; c.lineWidth = 11; c.beginPath(); c.moveTo(80, h * .75); c.lineTo(w - 90, h * .75); c.moveTo(w * .25, h * .75); c.lineTo(w * .25, h * .25); c.moveTo(w * .7, h * .75); c.lineTo(w * .7, h * .25); c.stroke(); c.fillStyle = '#7fd0c0'; for (const [x, y] of [[.25, .25], [.7, .25]]) c.fillRect(w * x - 20, h * y - 20, 40, 40); };
      const sheet = (c, w, h) => { c.fillStyle = '#f7f4ec'; c.fillRect(0, 0, w, h); c.fillStyle = '#c9cfcb'; for (let i = 0; i < 9; i++) c.fillRect(40, 60 + i * 28, (w - 80) * (.5 + (i * 7 % 5) / 10), 10); c.fillStyle = '#b83a0a'; c.fillRect(40, 22, 170, 18); };
      for (const [x, p, a] of [[-.75, plan, .14], [.1, sheet, -.14]]) { const m = new Group(); m.position.set(x, .76, -1.12); m.rotation.y = a; g.add(m); box(m, .74, .46, .035, 0, .16, 0, 0x1c1e1f); picture(m, .7, .42, 0, .39, .02, p, true); cyl(m, .025, .18, 0, 0, -.02, 0x333333); box(m, .26, .015, .18, 0, 0, 0, 0x333333); }
      box(g, .5, .02, .16, -.35, .76, -.72, 0x2b2d2e); chair(g, -.35, -.2, .35, 0x30383a);
      const hat = put(g, new SphereGeometry(.15, 24, 12, 0, 6.3, 0, 1.57), mat(0xff8a2a, .45), .5, .78, -.7); hat.scale.z = 1.2; cyl(g, .19, .015, .5, .765, -.7, 0xff8a2a);
      box(g, .7, .55, .55, 1.35, 0, -1.1, 0x5b6462); box(g, .56, .24, .42, 1.35, .55, -1.1, 0xe4e6e3); box(g, .4, .012, .3, 1.35, .68, -.82, 0xffffff).rotation.x = .22; box(g, .06, .02, .02, 1.52, .72, -.885, glow(0x7dff9a));
      frame(g, .95, .62, 1.2, 1.7, back + .02, sheet); shelf(g, 1.4, -.9, 1.86, -1.44); books(g, -1.55, 1.9, -1.45, 14, 1.2); lamp(g, -.35, 1.72, -.5); plant(g, 1.65, .5);
    } },
    projects: { name: 'Projects', wall: 0xa9aca6, floor: 0x8b8d89, build(g) {
      box(g, 1.75, .5, .95, -.15, 0, .1, 0x4b3a2c); box(g, 1.85, .05, 1.05, -.15, .5, .1, 0x8d6a47);
      picture(g, 1.7, .85, -.8, 1.6, back, (c, w, h) => { c.fillStyle = '#c39a66'; c.fillRect(0, 0, w, h); c.fillStyle = '#8f6d45'; for (let x = 14; x < w; x += 22) for (let y = 14; y < h; y += 22) { c.beginPath(); c.arc(x, y, 3, 0, 7); c.fill(); } });
      const tz = back + .05; for (let i = 0; i < 4; i++) { box(g, .035, .3, .025, -1.5 + i * .17, 1.45, tz, [0xb7472a, 0xd9a441, 0x35524a, 0xb7472a][i]); box(g, .02, .2, .02, -1.5 + i * .17, 1.72, tz, mat(0xd0d4d5, .35, .8)); }
      const saw = box(g, .5, .13, .02, -.45, 1.72, tz, mat(0xd0d4d5, .35, .8)); saw.rotation.z = .1; box(g, .14, .18, .04, -.74, 1.66, tz, 0x7d4a2a); const wr = put(g, new TorusGeometry(.07, .02, 8, 20, 5), mat(0xc8cccd, .35, .8), -.4, 1.42, tz); box(g, .3, .035, .02, -.18, 1.4, tz, mat(0xc8cccd, .35, .8)); wr.rotation.z = .6;
      box(g, .8, .95, .5, 1.45, 0, -1.15, 0xb7391f); for (let i = 0; i < 4; i++) { box(g, .72, .19, .02, 1.45, .06 + i * .22, -.895, 0xcb4a2c); box(g, .3, .02, .03, 1.45, .17 + i * .22, -.875, mat(0xd8dcdd, .3, .8)); }
      box(g, .3, .2, .2, 1.3, .95, -1.15, 0x33383a); cyl(g, .05, .3, 1.65, .95, -1.1, 0xd9a441); shelf(g, .9, 1.35, 1.75, -1.44, 0x55595a); for (let i = 0; i < 3; i++) box(g, .22, .18, .18, 1.05 + i * .29, 1.79, -1.44, [0xd9a441, 0x35524a, 0xb7583a][i]);
      const pl = new Group(); pl.position.set(1.4, 0, .5); pl.rotation.z = -.12; g.add(pl); for (let i = 0; i < 3; i++) box(pl, .05, 1.2 - i * .25, .5, i * .06, 0, 0, [0xd2a56b, 0xb98851, 0xe0bd8a][i]); lamp(g, -.15, 1.95, .1);
      jobs.push(cnc().then((m) => { m.scale.setScalar(1.32); m.rotation.y = Math.PI / 2 * 1; m.rotation.y = -Math.PI / 2; m.position.set(-.22, .55 + .055, .1); m.rotation.y = 0; const turn = new Group(); turn.position.set(-.15, .605, .12); turn.rotation.y = -Math.PI / 2; m.position.set(-.08 * 1.32, 0, .06 * 1.32); turn.add(m); g.add(turn); }).catch(() => {}));
    } },
    air: { name: 'Air system and pumps', wall: 0x6f7a6d, floor: 0x9a9b95, build(g) {
      const steel = mat(0xb9c0c0, .4, .55), hot = 0xd4512c, cold = 0x3f8f8a;
      box(g, 1.9, .1, .85, -.85, 0, -.9, 0x3b3f40); box(g, 1.85, .95, .8, -.85, .1, -.9, steel); for (const x of [-1.35, -.85]) box(g, .015, .9, .02, x, .12, -.49, 0x6a7273);
      put(g, new CircleGeometry(.33, 40), 0x24282a, -.35, .58, -.495).castShadow = false; const ring = put(g, new TorusGeometry(.34, .025, 10, 40), mat(0xff9159, .5), -.35, .58, -.49); ring.castShadow = false; fan(g, .31, -.35, .58, -.46);
      for (let i = 0; i < 7; i++) box(g, .3, .02, .03, -1.57, .25 + i * .1, -.485, 0x59605f); for (let i = 0; i < 9; i++) box(g, .3, .7, .008, -1.1 + (i % 2) * .008, .2, -.488, 0x8d9695);
      box(g, .5, 1.6, .45, -1.3, 1.05, -.95, steel); box(g, .4, .3, 1, -1.3, H - .41, -.45, steel);
      cyl(g, .34, 1.35, .75, .12, -1, mat(0xc9553a, .55)); put(g, new SphereGeometry(.34, 28, 14, 0, 6.3, 0, 1.57), mat(0xc9553a, .55), .75, 1.47, -1).scale.y = .4; cyl(g, .36, .12, .75, 0, -1, 0x333738); for (const y of [.45, 1.1]) cyl(g, .347, .03, .75, y, -1, mat(0xe2e4e1, .4, .6));
      pipe(g, [[.75, 1.55, -1], [.75, 2.1, -1], [1.75, 2.1, -1.2], [1.75, .35, -1.2], [1.45, .35, -.6]], .045, hot); pipe(g, [[1.45, .35, -.35], [1.45, .35, .2], [.4, .35, .2], [.4, .35, -.75], [.1, .35, -.75]], .045, hot); rod(g, [.08, .8, -1], [.45, .8, -1], .045, cold);
      box(g, .55, .08, .42, 1.45, 0, -.48, 0x3b3f40); const pm = put(g, new CylinderGeometry(.17, .17, .16, 28), mat(0x2f6f6a, .5), 1.45, .3, -.48); pm.rotation.x = Math.PI / 2; const mo = put(g, new CylinderGeometry(.12, .12, .36, 20), mat(0xd9a441, .5), 1.13, .3, -.48); mo.rotation.z = Math.PI / 2;
      for (const [x, y] of [[1.55, 1.55], [1.92, 1.25]]) { const c = put(g, new CylinderGeometry(.09, .09, .04, 24), 0xf5f1e6, x - .02, y, -1.12); c.rotation.x = Math.PI / 2; box(g, .012, .07, .01, x - .02, y, -1.09, 0xb83a0a).rotation.z = .7; }
      box(g, .5, .7, .14, 0.05, 1.35, -1.5, 0x4d5453); for (let i = 0; i < 3; i++) box(g, .05, .05, .02, -.08 + i * .12, 1.85, -1.42, glow([0x7dff9a, 0xffc14d, 0xff6b4a][i])); lamp(g, .5, 1.95, .1);
    } },
    music: { name: 'Guitar', wall: 0x8e4434, floor: 0x5a3b28, build(g) {
      const s = new Shape(); s.moveTo(0, -.42); s.bezierCurveTo(.34, -.42, .36, -.05, .2, .03); s.bezierCurveTo(.13, .08, .27, .36, 0, .36); s.bezierCurveTo(-.27, .36, -.13, .08, -.2, .03); s.bezierCurveTo(-.36, -.05, -.34, -.42, 0, -.42);
      const gt = new Group(); gt.position.set(-.55, .72, -.35); gt.rotation.set(-.16, .22, .05); gt.scale.setScalar(1.12); g.add(gt);
      const b = put(gt, new ExtrudeGeometry(s, { depth: .1, bevelEnabled: true, bevelSize: .014, bevelThickness: .012, bevelSegments: 3, curveSegments: 24 }), mat(0xd68a3c, .35), 0, 0, -.05); b.castShadow = true;
      put(gt, new CircleGeometry(.082, 32), 0x1c120c, 0, .06, .066); put(gt, new TorusGeometry(.092, .007, 8, 40), 0x3b2415, 0, .06, .066); box(gt, .2, .03, .02, 0, -.2, .062, 0x2b1a10);
      box(gt, .06, .78, .03, 0, .3, .055, 0x3a2416); box(gt, .1, .17, .025, 0, 1.08, .045, 0x4a2d1a); for (let i = 0; i < 9; i++) box(gt, .058, .005, .004, 0, .42 + i * .07, .086, 0xd8dcdd); for (let i = 0; i < 6; i++) box(gt, .0022, 1.24, .002, -.022 + i * .009, -.18, .09, 0xf2ead8); for (const i of [-1, 1]) for (let j = 0; j < 3; j++) box(gt, .035, .014, .014, i * .065, 1.11 + j * .045, .055, 0xe8e0cc);
      rod(g, [-.55, .5, -.5], [-.85, 0, -.2], .014, 0x1f1f1f); rod(g, [-.55, .5, -.5], [-.25, 0, -.2], .014, 0x1f1f1f); rod(g, [-.55, .9, -.55], [-.55, 0, -.9], .014, 0x1f1f1f);
      box(g, .8, .72, .42, .75, 0, -1.1, 0x231f1e); picture(g, .7, .5, .75, .33, -.885, (c, w, h) => { c.fillStyle = '#b59b72'; c.fillRect(0, 0, w, h); c.strokeStyle = '#8f7650'; for (let i = -h; i < w; i += 9) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i + h, h); c.stroke(); c.beginPath(); c.moveTo(i + h, 0); c.lineTo(i, h); c.stroke(); } }); for (let i = 0; i < 5; i++) cyl(g, .025, .03, .5 + i * .11, .72, -1, 0xe5c17a); box(g, .04, .03, .01, 1.08, .635, -.885, glow(0xff5a3a));
      cyl(g, .22, .06, .35, .6, .15, 0x7a4a2b, .22, 28); for (let i = 0; i < 4; i++) { const a = i * 1.57 + .7; rod(g, [.35 + Math.cos(a) * .13, .6, .15 + Math.sin(a) * .13], [.35 + Math.cos(a) * .24, 0, .15 + Math.sin(a) * .24], .016, 0x2b1c12); }
      const r = cyl(g, 1.2, .014, 0, 0, .05, 0xd8b27a, 1.2, 48); r.castShadow = false; cyl(g, .95, .016, 0, 0, .05, 0x35524a, .95, 48); cyl(g, .6, .018, 0, 0, .05, 0xd8b27a, .6, 48);
      for (let i = 0; i < 4; i++) { const x = -1.35 + i * .62, d = put(g, new CylinderGeometry(.22, .22, .02, 40), mat(0x17161a, .3), x, 1.85, back + .02); d.rotation.x = Math.PI / 2; const l = put(g, new CylinderGeometry(.08, .08, .024, 28), [0xe5c17a, 0xff9159, 0x7fb8a4, 0xe8dcc6][i], x, 1.85, back + .022); l.rotation.x = Math.PI / 2; }
      cyl(g, .16, .03, 1.45, 0, -.1, 0x1f1f1f); rod(g, [1.45, 0, -.1], [1.45, 1.3, -.1], .013, 0x2b2b2b); rod(g, [1.45, 1.3, -.1], [1.12, 1.42, .05], .011, 0x2b2b2b); put(g, new SphereGeometry(.055, 16, 12), mat(0xb9c0c0, .3, .7), 1.1, 1.43, .06); lamp(g, .35, 1.9, .15); plant(g, -1.65, -1.1, 1.1);
    } },
    education: { name: 'Education and skills', wall: 0xd3a64f, floor: 0x93663f, build(g) {
      frame(g, 1.75, .95, -.75, 1.55, back + .02, (c, w, h) => { c.fillStyle = '#2f4a3f'; c.fillRect(0, 0, w, h); c.fillStyle = c.strokeStyle = '#eef0e4'; c.lineWidth = 3; c.font = '600 34px "Barlow Condensed", sans-serif'; c.fillText('Q = ṁ·cp·ΔT', 34, 62); c.fillText('ΣF = m·a', 34, 118); c.fillText('W = ρgQH', 34, 174); c.strokeRect(300, 150, 150, 70); c.beginPath(); c.moveTo(375, 150); c.lineTo(375, 80); c.lineTo(365, 98); c.moveTo(375, 80); c.lineTo(385, 98); c.moveTo(450, 185); c.lineTo(495, 185); c.lineTo(480, 176); c.moveTo(495, 185); c.lineTo(480, 194); c.moveTo(280, 220); c.lineTo(480, 220); c.stroke(); }, 0x7d5230);
      box(g, 1, 2, .3, 1.3, 0, -1.4, 0x5e3d26); for (let i = 0; i < 4; i++) { box(g, .92, .42, .02, 1.3, .08 + i * .48, -1.255, 0x3f281a); books(g, .87, .09 + i * .48, -1.2, 9 + i * 2, .78); }
      table(g, 1.5, .7, .74, -.55, -.35, 0xd2a56b, 0x3a2a1f); books(g, -1.2, .74, -.45, 3, .2); const o = box(g, .42, .015, .3, -.5, .745, -.3, 0xfaf6ea); o.rotation.y = .15; box(g, .4, .02, .26, -.1, .745, -.4, 0x2b2d2e); const sc = box(g, .4, .26, .015, -.1, .76, -.55, 0x2b2d2e); sc.rotation.x = -.2; picture(g, .37, .23, -.1, .885, -.528, (c, w, h) => { c.fillStyle = '#1b1d1f'; c.fillRect(0, 0, w, h); ['#ff9159', '#7fd0c0', '#eef0e4', '#e5c17a', '#7fd0c0'].forEach((k, i) => { c.fillStyle = k; c.fillRect(36 + (i % 3) * 34, 40 + i * 50, 180 + (i * 83 % 190), 18); }); }, true).rotation.x = -.2;
      chair(g, -.55, .35, .2, 0x9c4f33);
      const cap = new Group(); cap.position.set(1.3, 2.02, -1.35); g.add(cap); cyl(cap, .13, .1, 0, 0, 0, 0x1e1e20, .13); const q = box(cap, .38, .02, .38, 0, .1, 0, 0x1e1e20); q.rotation.y = .6; rod(cap, [0, .13, 0], [.2, .1, .1], .008, 0xe5b23a); rod(cap, [.2, .1, .1], [.2, -.06, .1], .012, 0xe5b23a);
      cyl(g, .13, .03, -1.72, 0, .35, 0x3a2a1f); put(g, new SphereGeometry(.24, 28, 20), mat(0x5f9088, .5), -1.62, .5, .35); put(g, new TorusGeometry(.28, .014, 8, 40), mat(0xd9a441, .4, .5), -1.62, .5, .35); rod(g, [-1.67, .02, .35], [-1.67, .23, .35], .02, 0xb98a3a); lamp(g, -.55, 1.85, -.2);
    } }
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
    mover = (t) => { const y = -.3 + .22 * Math.cos(t * .5), x = .12 + .4 * Math.sin(t * .8); key[1].position.x = key[2].position.x = key[3].position.x = y; key[2].position.z = key[3].position.z = x; }; mover(0);
    return m;
  }
  let mover = () => {};

  // ---- building ----
  const tall = innerWidth / innerHeight < .85, cols = tall ? 2 : 3, order = tall ? ['music', 'education', 'experience', 'projects', 'about', 'air'] : ['music', 'experience', 'education', 'about', 'projects', 'air'];
  const rows = order.length / cols, BW = cols * W + (cols + 1) * T, BH = rows * (H + T) + T, shell = new Group(); scene.add(shell);
  const list = [], drops = [], edge = 0x3a2f2c, brick = 0x8a4a38;
  order.forEach((id, n) => {
    const c = n % cols, r = rows - 1 - Math.floor(n / cols), def = rooms[id], g = new Group();
    g.position.set(-BW / 2 + T + W / 2 + c * (W + T), T + r * (H + T), 0); scene.add(g);
    box(g, W, .02, D, 0, -.012, 0, def.floor); box(g, W, H, .06, 0, 0, -D / 2 - .03, def.wall); box(g, W, .1, .03, 0, 0, back, 0xf1e8d8);
    if (def.floor !== 0x8b8d89 && def.floor !== 0x9a9b95) for (let i = 1; i < 10; i++) box(g, W, .003, .008, 0, .008, -D / 2 + i * D / 10, 0x4a3020).castShadow = false;
    for (const i of [-1, 1]) box(g, .02, H, D, i * (W / 2 - .01), 0, 0, def.wall);
    def.build(g);
    // Supply duct along the ceiling, with a diffuser
    const tin = mat(0xc5cbcb, .38, .55); const far = c === cols - 1 ? .3 : 0, du = put(g, new CylinderGeometry(.17, .17, W + T + far, 24), tin, far / 2, H - .26, 0); du.rotation.z = Math.PI / 2; for (let i = -1.5; i < 2; i += 1) { const b = put(g, new TorusGeometry(.175, .014, 8, 28), tin, i, H - .26, 0); b.rotation.y = Math.PI / 2; }
    const dx = id === 'air' ? 1 : -1.15; cyl(g, .16, .14, dx, H - .55, 0, tin, .1); for (let i = 0; i < 10; i++) drops.push([g.position.x + dx, g.position.y + H - .56, 0, i / 10, i * 2.4]);
    const light = new PointLight(0xffd9a0, 6, 5.2, 1.6); light.position.set(0, H - .75, .5); g.add(light);
    const hit = new Mesh(new BoxGeometry(W, H, D), new MeshBasicMaterial({ visible: false })); hit.position.y = H / 2; hit.userData.id = id; g.add(hit);
    const tag = document.createElement('button'); tag.className = 'room-tag'; tag.dataset.to = id; tag.textContent = def.name; tags.append(tag);
    const o = { id, g, light, hit, tag, base: 6, want: 6 }; list.push(o);
    tag.addEventListener('click', () => open(id)); for (const [e, v] of [['pointerenter', 1], ['focus', 1], ['pointerleave', 0], ['blur', 0]]) tag.addEventListener(e, () => heat(v ? o : null));
  });
  for (let c = 0; c <= cols; c++) box(shell, T, BH, D + .1, -BW / 2 + T / 2 + c * (W + T), 0, -.02, c % cols ? edge : brick);
  for (let r = 0; r <= rows; r++) box(shell, BW + (r === rows ? .5 : .06), T, D + (r === rows ? .5 : .14), 0, r * (H + T), 0, edge);
  // Riser up the side to the rooftop unit
  const tin = mat(0xc5cbcb, .38, .55), rx = BW / 2 + .3, top = BH; box(shell, .42, top + .1, .42, rx, .9, 0, tin); for (let y = 1.6; y < top + 1; y += .85) box(shell, .46, .05, .46, rx, y, 0, tin);
  const rx0 = BW / 2 - 1.5; box(shell, 2.3, 1, 1.3, rx0, top + .12, .3, mat(0xd4d7d3, .5, .3)); box(shell, 2.4, .08, 1.4, rx0, top + 1.12, .3, 0x6a7273); box(shell, 1.2, .4, .42, rx - .5, top + .6, 0, tin); for (let i = 0; i < 8; i++) box(shell, .7, .03, .03, rx0 - .65, top + .3 + i * .09, .96, 0x59605f);
  put(shell, new CircleGeometry(.36, 40), 0x24282a, rx0 + .4, top + .62, .955); fan(shell, .34, rx0 + .4, top + .62, .985, 0xff9159, 4);
  const tx = -BW / 2 + 1.4; cyl(shell, .7, 1.05, tx, top + .1, -.1, mat(0xb9c0c0, .5, .4), .82, 32); cyl(shell, .55, .16, tx, top + 1.15, -.1, 0x4a5152, .55, 32); const tf = new Group(); tf.position.set(tx, top + 1.33, -.1); tf.rotation.x = -Math.PI / 2; shell.add(tf); fan(tf, .5, 0, 0, 0, 0xe8ece8, 3);
  if (!tall) { for (let i = 0; i < 3; i++) { const p = box(shell, 1.2, .04, .75, -1.7 + i * 1.32, top + .38, -.2, mat(0x2a3440, .25, .4)); p.rotation.x = .42; box(shell, .05, .3, .05, -1.7 + i * 1.32, top + .1, -.35, 0x777777); } }
  // Ground
  const ground = put(scene, new CylinderGeometry(BW * .82, BW * .82, .3, 80), 0x5f6b4c, 0, -.15, .6); ground.castShadow = false; box(scene, BW + 1.6, .03, 2.4, 0, 0, 2.9, 0xa49b8d).castShadow = false;
  const tree = (x, z, s) => { cyl(scene, .09 * s, 1.1 * s, x, 0, z, 0x5b4030); for (const [a, b, c, q] of [[0, 1.7, 0, .75], [.4, 1.35, .15, .5], [-.4, 1.4, -.1, .55]]) put(scene, new SphereGeometry(q * s, 14, 10), mat(0x66793f, .95), x + a * s, b * s, z + c * s); };
  tree(-BW / 2 - 1.5, .4, 1.25); tree(BW / 2 + 1.9, -.6, 1.4); tree(-BW / 2 - .9, 2.4, .7); if (!tall) tree(BW / 2 + 1.5, 2.6, .8);

  // Air leaving the diffusers
  const puff = new InstancedMesh(new SphereGeometry(.022, 8, 6), new MeshBasicMaterial({ color: 0xfff3df, transparent: true, opacity: .75 }), drops.length), dummy = new Object3D(); puff.frustumCulled = false; scene.add(puff);
  const air = (t) => { drops.forEach(([x, y, z, p, a], i) => { const k = (p + t * .28) % 1, s = .06 + k * .75; dummy.position.set(x + Math.cos(a) * s * .8, y - k * 1.5, z + Math.sin(a) * s * .6 - k * .3); dummy.scale.setScalar(Math.sin(k * Math.PI)); dummy.updateMatrix(); puff.setMatrixAt(i, dummy.matrix); }); puff.instanceMatrix.needsUpdate = true; };

  await Promise.all(jobs);

  // ---- camera ----
  const el = renderer.domElement; host.prepend(el);
  const at = new Vector3(), eye = new Vector3(), v = new Vector3(), home = { at: new Vector3(), eye: new Vector3() }, bounds = new Box3(new Vector3(-BW / 2 - .2, 0, -1), new Vector3(BW / 2 + .6, BH + 1.4, D / 2)), sway = new Vector2(), aim = new Vector2();
  const dir = new Vector3(tall ? .14 : .2, .13, 1).normalize();
  function measure() {
    const c = cam.clone(), k = Math.tan(cam.fov * Math.PI / 360), a = bounds.getCenter(new Vector3()), r = new Vector3(), u = new Vector3(); let d = 24;
    // Room left for the title at the top of the screen
    const head = Math.min(.34, (tall ? 150 : 175) / host.clientHeight * 2), hy = (2 - head) / 2 * .95;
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
    cam.position.copy(eye); if (!where) { cam.position.x += sway.x * 1.6; cam.position.y -= sway.y * .8; } cam.lookAt(at); cam.updateMatrixWorld();
    const w = host.clientWidth, h = host.clientHeight;
    list.forEach((o) => { v.set(o.g.position.x, o.g.position.y + .02, D / 2).project(cam); o.tag.style.transform = `translate(${((v.x + 1) / 2 * w).toFixed(1)}px,${((1 - v.y) / 2 * h).toFixed(1)}px) translate(-50%,-112%)`; });
    renderer.render(scene, cam); renderer.shadowMap.autoUpdate = false;
  }
  function loop(now) {
    raf = requestAnimationFrame(loop); const dt = Math.min(.05, (now - then) / 1000); then = now;
    if (!still) { clock += dt; spin.forEach(([o, s]) => { o.rotation.z -= s * dt; }); air(clock); mover(clock); sway.lerp(aim, Math.min(1, dt * 4)); dirty = true; }
    list.forEach((o) => { if (Math.abs(o.want - o.light.intensity) > .05) { o.light.intensity += (o.want - o.light.intensity) * Math.min(1, dt * 9); dirty = true; } });
    if (dirty) { dirty = false; draw(); }
  }
  function heat(o) { if (hot === o) return; hot = o; list.forEach((x) => { x.want = !o ? x.base : x === o ? 15 : 2.5; x.tag.classList.toggle('hot', x === o); }); el.style.cursor = o ? 'pointer' : ''; }
  function fly(id) {
    where = id; host.classList.toggle('flying', !!id); play(); heat(id ? list.find((o) => o.id === id) : null);
    const o = list.find((x) => x.id === id), a0 = at.clone(), e0 = eye.clone(), a1 = home.at.clone(), e1 = home.eye.clone();
    if (o) { a1.copy(o.g.position); a1.y += H * .46; e1.copy(a1); e1.z += Math.max(6.1, 6.1 * 1.25 / cam.aspect); e1.x += .5; e1.y += .25; }
    const t0 = performance.now(), len = still ? 0 : 950;
    return new Promise((done) => { (function step() { const k = len ? Math.min(1, (performance.now() - t0) / len) : 1, s = k * k * (3 - 2 * k); at.lerpVectors(a0, a1, s); eye.lerpVectors(e0, e1, s); dirty = true; if (where !== id) return done(); if (k < 1) requestAnimationFrame(step); else done(); })(); });
  }
  function play() { if (running) return; running = true; then = performance.now(); dirty = true; raf = requestAnimationFrame(loop); }
  function pause() { if (running && host.clientWidth) draw(); running = false; cancelAnimationFrame(raf); }

  const ray = new Raycaster(), p2 = new Vector2(), under = (e) => { p2.set(e.clientX / host.clientWidth * 2 - 1, 1 - e.clientY / host.clientHeight * 2); ray.setFromCamera(p2, cam); const h = ray.intersectObjects(list.map((o) => o.hit))[0]; return h && list.find((o) => o.hit === h.object); };
  el.addEventListener('pointermove', (e) => { if (where || e.pointerType === 'touch') return; aim.copy(p2.set(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1)); heat(under(e) || null); });
  el.addEventListener('pointerleave', (e) => { if (!where && !e.relatedTarget?.closest?.('.room-tag')) heat(null); });
  el.addEventListener('click', (e) => { const o = !where && under(e); if (o) open(o.id); });
  new ResizeObserver(size).observe(host); size(); air(0); draw(); host.classList.add('ready');
  return { fly, play, pause };
}
