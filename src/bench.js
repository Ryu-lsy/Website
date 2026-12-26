// Workbench: each object on it opens a part of the site
import { stage } from './stage.js';
import { DirectionalLight, PointLight, Group, Mesh, BoxGeometry, CylinderGeometry, TorusGeometry, SphereGeometry, CircleGeometry, MeshBasicMaterial, TextureLoader, SRGBColorSpace, Vector3, Box3 } from 'three';

const version = new URL(import.meta.url).search;

export async function start(open) {
  const st = stage(document.querySelector('#bench'), open, version), { scene, spin, mat, glow, put, box, cyl, rod, pipe, picture, frame, books, shelf, plant, fan, guitar, cnc } = st;
  const tall = innerWidth / innerHeight < .85, BW = tall ? 3 : 5.3, TOP = .95, back = -.75, jobs = [], list = [];
  let mover = () => {}, paper;
  const sun = new DirectionalLight(0xffd2a6, 1.7); sun.position.set(-4, 6, 6); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = .015; sun.shadow.bias = -.0004; Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 16 }); sun.target.position.set(0, 1, 0); scene.add(sun, sun.target);

  // Wall, floor and bench
  box(scene, 24, 9, .1, 0, 0, back - .1, 0x8d8068); box(scene, 24, .1, 8, 0, -.1, 3, 0x4a3426);
  box(scene, BW, .09, 1.4, 0, TOP - .09, 0, mat(0xb67c47, .6)); for (let i = 1; i < 6; i++) box(scene, BW, .002, .006, 0, TOP, -.7 + i * .235, 0x7e5029).castShadow = false;
  box(scene, BW - .2, .1, 1.2, 0, TOP - .2, 0, 0x7b4f2e); for (const x of [-1, 1]) for (const z of [-.55, .55]) box(scene, .13, TOP - .1, .13, x * (BW / 2 - .15), 0, z, 0x6a4226); box(scene, BW - .4, .06, 1, 0, .2, 0, 0x6a4226);
  box(scene, 1.1, .55, .8, -BW / 4, .26, 0, 0x9c3f25); for (let i = 0; i < 2; i++) { box(scene, 1.02, .24, .02, -BW / 4, .28 + i * .265, .405, 0xb84a2c); box(scene, .34, .025, .03, -BW / 4, .4 + i * .265, .42, mat(0xd8dcdd, .3, .8)); }
  for (let i = 0; i < 3; i++) box(scene, .34, .3, .42, BW / 4 - .4 + i * .4, .26, .1, [0xd9a441, 0x35524a, 0xc9b490][i]);

  // Pegboard with tools
  const steel = mat(0xc8cccd, .35, .8), py = tall ? 2.75 : 1.75, pw = tall ? 2.6 : 3.3, pz = back - .02, px = tall ? 0 : -.05;
  picture(scene, pw, tall ? .95 : 1, px, py + .45, pz, (c, w, h) => { c.fillStyle = '#c39a66'; c.fillRect(0, 0, w, h); c.fillStyle = '#80603b'; for (let x = 8; x < w; x += 14) for (let y = 8; y < h; y += 14) { c.beginPath(); c.arc(x, y, 1.7, 0, 7); c.fill(); } });
  const tools = new Group(); tools.position.set(px, py, pz + .03); scene.add(tools);
  for (let i = 0; i < 5; i++) { const x = -1.15 + i * .13; box(tools, .035, .16, .03, x, .5, 0, [0xb7472a, 0xd9a441, 0x35524a, 0xb7472a, 0xd9a441][i]); box(tools, .014, .24 - i * .02, .014, x, .28 + i * .02, 0, steel); }
  for (let i = 0; i < 4; i++) { const s = 1 - i * .14, x = -.3 + i * .17; box(tools, .035 * s, .36 * s, .015, x, .3, 0, steel); put(tools, new TorusGeometry(.04 * s, .014 * s, 8, 20, 4.7), steel, x, .3 + .4 * s, 0).rotation.z = 2.4; put(tools, new TorusGeometry(.03 * s, .012 * s, 8, 20), steel, x, .28, 0); }
  box(tools, .05, .42, .03, .55, .2, 0, 0x8a5a32); box(tools, .24, .09, .06, .55, .6, 0, 0x33383a); box(tools, .42, .02, .012, .95, .62, 0, steel); box(tools, .02, .34, .012, .75, .3, 0, steel); rod(tools, [.75, .3, 0], [1.15, .62, 0], .006, steel);

  // Objects. Each is built around its own middle, then placed.
  const things = {
    music: { name: 'Guitar', h: 1.25, w: .7, build(g) {
      const t = guitar(g); t.scale.setScalar(.78); t.position.set(0, .4, .02); t.rotation.set(-.13, .2, 0);
      rod(g, [0, .3, -.1], [-.22, 0, .16], .012, 0x1f1f1f); rod(g, [0, .3, -.1], [.22, 0, .16], .012, 0x1f1f1f); rod(g, [0, .5, -.09], [0, 0, -.3], .012, 0x1f1f1f);
    } },
    about: { name: 'About me', h: .72, w: .6, build(g) {
      const t = new Group(); t.rotation.set(-.14, .16, 0); g.add(t); const f = frame(t, .5, .58, 0, .35, 0, (c, w, h) => { c.fillStyle = '#b9a98f'; c.fillRect(0, 0, w, h); }, 0x5a3520); rod(g, [0, .5, -.08], [.05, 0, -.28], .012, 0x3a2416);
      jobs.push(new TextureLoader().loadAsync('ryu.jpg').then((x) => { x.colorSpace = SRGBColorSpace; f.material.map = x; f.material.needsUpdate = true; }).catch(() => {}));
    } },
    projects: { name: 'Projects', h: .5, w: 1.2, build(g) {
      box(g, 1.25, .012, .8, 0, 0, .02, 0x35524a);
      jobs.push(cnc().then((m) => { mover = m.userData.move; const s = .86, turn = new Group(); turn.position.set(0, .05, .02); turn.rotation.y = -Math.PI / 2 + (tall ? 0 : -.0); m.scale.setScalar(s); m.position.set(-.08 * s, 0, .06 * s); turn.add(m); g.add(turn); }).catch(() => {}));
    } },
    experience: { name: 'Experience', h: .5, w: .66, build(g) {
      box(g, .6, .24, .46, 0, 0, -.06, 0xe4e6e3); box(g, .54, .05, .4, 0, .24, -.06, 0x3a3f41); box(g, .44, .035, .02, 0, .1, .175, 0x24282a); box(g, .46, .02, .26, 0, .02, .28, 0x3a3f41); box(g, .05, .018, .01, .22, .19, .176, glow(0x7dff9a));
      const tray = box(g, .42, .34, .012, 0, .27, -.22, 0xfaf6ea); tray.rotation.x = -.3;
      paper = picture(g, .36, .46, 0, .06, .2, (c, w, h) => { c.fillStyle = '#fbf8f0'; c.fillRect(0, 0, w, h); c.fillStyle = '#1d2224'; c.font = '600 74px "Barlow Condensed", sans-serif'; c.fillText('Ryu Lee', 46, 100); c.fillStyle = '#b83a0a'; for (const y of [150, 330, 500]) c.fillRect(46, y, 150, 16); c.fillStyle = '#b9bfbb'; for (let i = 0; i < 12; i++) c.fillRect(46, [184, 212, 240, 268, 364, 392, 420, 448, 534, 562, 590, 618][i], 300 + (i * 67 % 120), 11); }); paper.rotation.x = -Math.PI / 2 + .1;
    } },
    air: { name: 'Air system', h: .62, w: .8, build(g) {
      const tin = mat(0xb9c0c0, .4, .55), hot = 0xd4512c, cold = 0x3f8f8a;
      box(g, .84, .03, .5, 0, 0, 0, 0x5a3520); box(g, .5, .32, .28, -.13, .03, -.06, tin); box(g, .16, .3, .16, -.27, .35, -.06, tin); put(g, new CylinderGeometry(.07, .07, .16, 20), tin, -.27, .6, .04).rotation.x = Math.PI / 2; box(g, .16, .1, .16, -.27, .55, -.06, tin);
      put(g, new CircleGeometry(.11, 32), 0x24282a, -.02, .19, .083).castShadow = false; put(g, new TorusGeometry(.115, .01, 8, 32), mat(0xff9159, .5), -.02, .19, .085); fan(g, .1, -.02, .19, .095); for (let i = 0; i < 6; i++) box(g, .12, .01, .012, -.28, .09 + i * .035, .083, 0x59605f);
      cyl(g, .09, .34, .28, .03, -.09, mat(0xc9553a, .55)); put(g, new SphereGeometry(.09, 24, 12, 0, 6.3, 0, 1.57), mat(0xc9553a, .55), .28, .37, -.09).scale.y = .4;
      pipe(g, [[.28, .39, -.09], [.28, .47, -.09], [.39, .47, -.09], [.39, .1, -.09], [.33, .1, .12]], .014, hot); pipe(g, [[.33, .1, .15], [.33, .1, .2], [.16, .1, .2], [.16, .1, .02], [.1, .1, .02]], .014, hot); rod(g, [.1, .24, -.09], [.2, .24, -.09], .014, cold);
      put(g, new CylinderGeometry(.05, .05, .05, 24), mat(0x2f6f6a, .5), .33, .1, .13).rotation.x = Math.PI / 2; put(g, new CylinderGeometry(.035, .035, .1, 20), mat(0xd9a441, .5), .245, .1, .13).rotation.z = Math.PI / 2; box(g, .18, .035, .09, .28, .03, .13, 0x3b3f40);
    } },
    education: { name: 'Education', h: .5, w: .56, build(g) {
      [[.46, .08, .34, 0x35524a, .1], [.42, .06, .32, 0xb7472a, -.12], [.44, .09, .33, 0xd9a441, .05], [.38, .05, .3, 0x6b3f2f, .2]].reduce((y, [w, h, d, c, a]) => { const b = box(g, w, h, d, 0, y, 0, c); b.rotation.y = a; const p = box(g, w - .03, h - .02, d, .002, y + .01, .008, 0xf3ecda); p.rotation.y = a; return y + h; }, 0);
      const cap = new Group(); cap.position.set(0, .28, 0); g.add(cap); cyl(cap, .11, .08, 0, 0, 0, 0x1e1e20); box(cap, .34, .018, .34, 0, .08, 0, 0x1e1e20).rotation.y = .55; rod(cap, [0, .102, 0], [.15, .1, .13], .006, 0xe5b23a); rod(cap, [.15, .1, .13], [.15, -.03, .14], .009, 0xe5b23a);
    } }
  };
  const S = TOP + 1.2;
  const spots = tall ? { music: [-1.08, TOP, .05], projects: [.02, TOP, .12], experience: [1.08, TOP, .1], about: [-.5, S, -.52], education: [.31, S, -.5], air: [1.06, S, -.45] }
    : { music: [-2.15, TOP, -.15], about: [-1.4, TOP, -.05], projects: [-.35, TOP, .08], experience: [.78, TOP, .02], air: [1.62, TOP, 0], education: [2.3, TOP, .05] };
  if (tall) { box(scene, 2.15, .05, .62, .32, S - .05, -.44, 0x7b4f2e); for (const x of [-.5, 1.15]) rod(scene, [x, S - .05, -.2], [x, S - .4, -.72], .015, 0x2b2b2b); }

  for (const [id, [x, y, z]] of Object.entries(spots)) {
    const d = things[id], g = new Group(); g.position.set(x, y, z); scene.add(g); d.build(g);
    const light = new PointLight(0xffd9a0, .5, 2.4, 1.6); light.position.set(x, y + d.h + .35, z + .55); scene.add(light);
    const hit = new Mesh(new BoxGeometry(d.w, d.h, .7), new MeshBasicMaterial({ visible: false })); hit.position.set(0, d.h / 2, 0); g.add(hit);
    const at = new Vector3(x, y + d.h * .48, z), r = Math.max(d.h * 1.25, d.w);
    list.push({ id, name: d.name, hit, light, base: .5, hot: 3.2, dim: .12, anchor: new Vector3(x, y - .17, tall && y > TOP + .1 ? -.12 : .72), at, eye: (aspect) => at.clone().add(new Vector3(r * .25, r * .55, Math.max(r * 2.5, r * 2.6 / aspect))) });
  }

  // Bits and pieces
  if (!tall) { cyl(scene, .12, .03, 1.18, TOP, -.5, 0x26282a); rod(scene, [1.18, TOP, -.5], [1.05, TOP + .62, -.5], .012, 0xd9a441); rod(scene, [1.05, TOP + .62, -.5], [.55, TOP + .95, -.35], .012, 0xd9a441); const hd = cyl(scene, .14, .15, .5, TOP + .83, -.32, 0xb7472a, .05); hd.rotation.z = -.35; put(scene, new SphereGeometry(.05, 16, 12), glow(0xffe2b0), .47, TOP + .85, -.32); }
  if (!tall) { const pl = new Group(); pl.position.set(2.42, TOP, -.5); scene.add(pl); plant(pl, 0, 0, .8); cyl(scene, .055, .1, -.98 - .02, TOP, .42, 0xf0e8da); box(scene, .3, .008, .02, .22, TOP, .56, 0xd9a441).rotation.y = .3; box(scene, .4, .012, .035, -1.45, TOP, .5, steel).rotation.y = -.12; }

  await Promise.all(jobs);
  return st.run({
    list, dir: new Vector3(tall ? .04 : .1, tall ? .16 : .3, 1), head: tall ? 130 : 150, sway: .45, live: true,
    bounds: new Box3(new Vector3(-BW / 2 + .02, tall ? .45 : .6, -.7), new Vector3(BW / 2 - .02, tall ? 3.55 : 2.75, .7)),
    tick(t) { mover(t); const k = Math.min(1, (t % 9) / 3), s = k * k * (3 - 2 * k); paper.position.z = .2 + .2 * (t ? s : 1); }
  });
}
