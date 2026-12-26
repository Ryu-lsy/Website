// Building cutaway: each room opens a part of the site
import { stage } from './stage.js';
import { DirectionalLight, PointLight, Group, Mesh, InstancedMesh, Object3D, BoxGeometry, CylinderGeometry, SphereGeometry, TorusGeometry, CircleGeometry, MeshBasicMaterial, TextureLoader, SRGBColorSpace, Vector3, Box3 } from 'three';

const W = 4, H = 2.7, D = 3.2, T = .16; // room width, height, depth and slab thickness, in metres
const version = new URL(import.meta.url).search;

export async function start(open) {
  const st = stage(document.querySelector('#house'), open, version), { scene, spin, mat, glow, put, box, cyl, rod, pipe, picture, frame, table, books, shelf, plant, chair, lamp, fan, guitar, cnc } = st;
  const sun = new DirectionalLight(0xffc793, 2.1); sun.position.set(-7, 11, 13); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = .03; sun.shadow.bias = -.0005;
  Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 40 }); scene.add(sun, sun.target);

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
      jobs.push(cnc().then((m) => { mover = m.userData.move; m.scale.setScalar(1.32); m.rotation.y = Math.PI / 2 * 1; m.rotation.y = -Math.PI / 2; m.position.set(-.22, .55 + .055, .1); m.rotation.y = 0; const turn = new Group(); turn.position.set(-.15, .605, .12); turn.rotation.y = -Math.PI / 2; m.position.set(-.08 * 1.32, 0, .06 * 1.32); turn.add(m); g.add(turn); }).catch(() => {}));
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
      const gt = guitar(g); gt.position.set(-.55, .72, -.35); gt.rotation.set(-.16, .22, .05); gt.scale.setScalar(1.12);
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
    const near = g.position.clone(); near.y += H * .46;
    list.push({ id, name: def.name, hit, light, base: 6, hot: 15, dim: 2.5, anchor: new Vector3(g.position.x, g.position.y + .02, D / 2), at: near, eye: (aspect) => near.clone().add(new Vector3(.5, .25, Math.max(6.1, 6.1 * 1.25 / aspect))) });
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
  return st.run({
    list, bounds: new Box3(new Vector3(-BW / 2 - .2, 0, -1), new Vector3(BW / 2 + .6, BH + 1.4, D / 2)), dir: new Vector3(tall ? .14 : .2, .13, 1), head: tall ? 150 : 175, sway: 1.6,
    tick(t) { air(t); mover(t); }
  });
}
