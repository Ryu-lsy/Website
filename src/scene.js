// Builds the room in 3D and photographs it. The site itself only uses the pictures (see src/tools/README.md).
// Scanned props and wood are CC0 from Poly Haven; see src/props/CREDITS.txt.
import { WebGLRenderer, WebGLRenderTarget, HalfFloatType, Scene, Color, PerspectiveCamera, HemisphereLight, DirectionalLight, SpotLight, PointLight, Group, Mesh, InstancedMesh, BoxGeometry, CylinderGeometry, SphereGeometry, TorusGeometry, CircleGeometry, RingGeometry, PlaneGeometry, LatheGeometry, TubeGeometry, ExtrudeGeometry, Shape, Path, SplineCurve, CurvePath, LineCurve3, QuadraticBezierCurve3, BufferGeometry, BufferAttribute, MeshStandardMaterial, MeshPhysicalMaterial, MeshBasicMaterial, CanvasTexture, TextureLoader, RepeatWrapping, EquirectangularReflectionMapping, SRGBColorSpace, NeutralToneMapping, PCFShadowMap, Matrix4, Vector2, Vector3, Box3, Raycaster, DoubleSide, FramebufferTexture, OrthographicCamera, ShaderMaterial, CustomBlending, OneFactor, OneMinusSrcAlphaFactor, SrcAlphaFactor } from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { N8AOPass } from 'n8ao';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { EXRLoader } from 'three/examples/jsm/loaders/EXRLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';




export async function build(tall) {
  await Promise.all(['600 20px "Barlow Condensed"', '400 20px Barlow'].map((f) => document.fonts.load(f)));
  const renderer = new WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1); renderer.toneMapping = NeutralToneMapping; renderer.toneMappingExposure = 1.12; renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFShadowMap;
  // movers: pieces exported on their own. hits: what can be clicked. surfaces: flat faces the page draws on
  const scene = new Scene(), cam = new PerspectiveCamera(28, 1, .1, 40), list = [], movers = {}, hits = [], surfaces = {}, version = '';
  const extra = (id, name, parent, [x, y, z], [w, h, d]) => { const hit = new Mesh(new BoxGeometry(w, h, d), new MeshBasicMaterial({ visible: false })); hit.position.set(x, y, z); parent.add(hit); hits.push({ id, name, hit }); };
  const surface = (id, parent, w, h, at, turn = 0) => { const o = new Group(); o.position.set(...at); o.rotation.x = turn; parent.add(o); surfaces[id] = { o, w, h }; };

  // ---- materials ----
  const images = new TextureLoader(), sharp = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const tex = (name, sx, sy = sx, turn = 0, colour = true) => { const t = images.load('src/props/' + name + '.webp'); t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(sx, sy); t.rotation = turn; t.anisotropy = sharp; if (colour) t.colorSpace = SRGBColorSpace; return t; };
  const std = (o) => new MeshStandardMaterial(o), gloss = (o) => new MeshPhysicalMaterial({ clearcoat: 1, clearcoatRoughness: .12, ...o });
  const M = {
    top: std({ map: tex('bench-dif', 1), normalMap: tex('bench-nor', 1, 1, 0, false), color: 0xd2b48a, roughness: .62, envMapIntensity: .55 }),
    frame: std({ map: tex('oak-dif', 1.1, 1.1, Math.PI / 2), color: 0x7c6248, roughness: .68, envMapIntensity: .6 }),
    wall: std({ map: tex('brick-dif', 1), normalMap: tex('brick-nor', 1, 1, 0, false), color: 0xaca6a6, roughness: .8, normalScale: new Vector2(1.5, 1.5), envMapIntensity: .8 }), floor: std({ map: tex('floor-dif', 1), normalMap: tex('floor-nor', 1, 1, 0, false), color: 0xffffff, roughness: .5, envMapIntensity: 1.3 }), planks: std({ map: tex('bench-dif', 1), normalMap: tex('bench-nor', 1, 1, 0, false), color: 0x8f7a68, roughness: .7, envMapIntensity: .5 }), trim: std({ color: 0xe9e1d0, roughness: .6 }),
    spruce: gloss({ map: tex('spruce-dif', 3.2, 3.2, Math.PI / 2), color: 0xffc27a, roughness: .45 }),
    rose: gloss({ clearcoat: .35, clearcoatRoughness: .35, envMapIntensity: .6, map: tex('rosewood-dif', 2.5, 2.5, Math.PI / 2), color: 0xb08a78, roughness: .45 }),
    ebony: std({ map: tex('rosewood-dif', 4, 4, Math.PI / 2), color: 0x4a3a34, roughness: .5 }),
    mahogany: gloss({ map: tex('oak-dif', 3), color: 0x9a5f3c, roughness: .5 }),
    cream: std({ color: 0xf0e4c8, roughness: .4 }), black: std({ color: 0x17181a, roughness: .55 }), rubber: std({ color: 0x1d1d1f, roughness: .9 }),
    chrome: std({ color: 0xe6e8ea, roughness: .14, metalness: 1 }), steel: std({ color: 0xb4b9bc, roughness: .34, metalness: 1 }), tin: std({ color: 0xc3c9cb, roughness: .42, metalness: .9 }),
    copper: std({ color: 0xd98a5e, roughness: .24, metalness: 1 }), brass: std({ color: 0xd9b25c, roughness: .26, metalness: 1 }),
    enamel: gloss({ color: 0xa3260f, roughness: .4 }), green: gloss({ color: 0x1f4a3c, roughness: .45 }), orange: gloss({ color: 0xd9571c, roughness: .4 })
  };
  const put = (g, geo, m, x = 0, y = 0, z = 0) => { const o = new Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  // Wraps a texture around a box at real size, with the grain along the longest side
  const grain = (geo, w, h, d) => {
    const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2), long = w >= h && w >= d ? 'x' : h >= d ? 'y' : 'z', off = Math.random();
    for (let i = 0; i < p.count; i += 3) {
      const ax = Math.abs(n.getX(i) + n.getX(i + 1) + n.getX(i + 2)), ay = Math.abs(n.getY(i) + n.getY(i + 1) + n.getY(i + 2)), az = Math.abs(n.getZ(i) + n.getZ(i + 1) + n.getZ(i + 2));
      let [a, b] = ax > ay && ax > az ? ['z', 'y'] : ay > az ? ['x', 'z'] : ['x', 'y']; if (b === long) [a, b] = [b, a];
      for (let k = i; k < i + 3; k++) { const c = { x: p.getX(k), y: p.getY(k), z: p.getZ(k) }; uv[k * 2] = c[a] + off; uv[k * 2 + 1] = c[b] + off; }
    }
    g.setAttribute('uv', new BufferAttribute(uv, 2)); return g;
  };
  // Boxes and cylinders are placed by the middle of their base
  const box = (g, w, h, d, x, y, z, m, r = .004) => put(g, grain(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), w, h, d), m, x, y + h / 2, z);
  const cyl = (g, r, h, x, y, z, m, r2 = r, n = 40) => put(g, new CylinderGeometry(r2, r, h, n), m, x, y + h / 2, z);
  const disc = (g, r, h, x, y, z, m) => { const o = put(g, new CylinderGeometry(r, r, h, 40), m, x, y, z); o.rotation.x = Math.PI / 2; return o; };
  const lathe = (g, pts, m, x, y, z) => put(g, new LatheGeometry(pts.map(([a, b]) => new Vector2(a, b)), 48), m, x, y, z);
  // Tube through points, with rounded bends
  const tube = (g, pts, r, m, bend = r * 3, fine = pts.length * 14) => {
    const v = pts.map((p) => new Vector3(...p)), path = new CurvePath(); let a = v[0];
    for (let i = 1; i < v.length; i++) { const last = i === v.length - 1, end = last ? v[i] : v[i].clone().lerp(v[i - 1], Math.min(.5, bend / v[i].distanceTo(v[i - 1]))); path.add(new LineCurve3(a, end)); if (!last) { a = v[i].clone().lerp(v[i + 1], Math.min(.5, bend / v[i].distanceTo(v[i + 1]))); path.add(new QuadraticBezierCurve3(end, v[i], a)); } }
    return put(g, new TubeGeometry(path, fine, r, 14), m);
  };
  const canvas = (w, h, paint) => { const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d'), w, h); const t = new CanvasTexture(c); t.anisotropy = sharp; return t; };
  const coloured = (t) => { t.colorSpace = SRGBColorSpace; return t; };

  // ---- scanned props ----
  const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), jobs = [];
  // Loads a prop, turns it, then rests it on the point given
  const prop = (g, name, [x, y, z], { s = 1, turn = [0, 0, 0], middle = false, then } = {}) => {
    const job = gltf.loadAsync('src/props/' + name + '.glb').then(({ scene: m }) => {
      const o = new Group(); o.add(m); m.rotation.set(...turn); m.scale.setScalar(s); m.traverse((k) => { if (k.isMesh) { k.castShadow = !k.material.transparent; k.receiveShadow = true; for (const t of [k.material.map, k.material.normalMap]) if (t) t.anisotropy = sharp; } });
      o.updateMatrixWorld(true); const b = new Box3().setFromObject(o, true), c = b.getCenter(new Vector3()); m.position.set(-c.x, middle ? -c.y : -b.min.y, -c.z); o.position.set(x, y, z); g.add(o); then?.(o, m);
    }).catch((e) => console.warn('Missing prop', name, e.message));
    jobs.push(job); return job;
  };

  let day, dirty = true;
  // ---- room and bench ----
  const TOP = .9, BW = tall ? 1.6 : 2.75, BD = .86, WALL = -.47;
  scene.background = new Color(0x2a2622);
  const wall = new PlaneGeometry(14, 8); { const u = wall.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 5.83, u.getY(i) * 3.33); } put(scene, wall, M.wall, 0, 4, WALL).castShadow = false;
  const ground = new PlaneGeometry(14, 6); { const u = ground.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 7, u.getY(i) * 3); } const floor = put(scene, ground, M.floor, 0, 0, 2.5); floor.rotation.x = -Math.PI / 2; box(scene, 14, .1, .018, 0, 0, WALL + .009, std({ color: 0x3a3029, roughness: .6 }));
  box(scene, BW, .055, BD, 0, TOP - .055, 0, M.top, .007); box(scene, BW - .16, .11, .035, 0, TOP - .165, BD / 2 - .07, M.frame); box(scene, BW - .16, .11, .035, 0, TOP - .165, -BD / 2 + .07, M.frame);
  for (const x of [-1, 1]) { for (const z of [-1, 1]) box(scene, .085, TOP - .055, .085, x * (BW / 2 - .1), 0, z * (BD / 2 - .1), M.frame, .006); box(scene, .035, .08, BD - .28, x * (BW / 2 - .1), .2, 0, M.frame); }
  box(scene, BW - .12, .028, BD - .16, 0, .28, 0, M.frame);
  prop(scene, 'metal_tool_chest', [tall ? -.36 : -.78, .308, .02], { s: .8, turn: [0, .06, 0] });
  prop(scene, 'wooden_crate_01', [tall ? .37 : .44, .308, 0], { s: .78, turn: [0, -.1, 0] });
  const C2 = tall ? [-.1, .002, .95] : [.95, .308, -.02]; const fit = (w) => ({ then: (o) => { const v = new Box3().setFromObject(o).getSize(new Vector3()); o.scale.setScalar(w / Math.max(v.x, v.z)); } });
  // Games, for the volunteering at Dayspring
  prop(scene, 'chess_set', [C2[0] - .05, C2[1], C2[2] + .1], { turn: [0, .3, 0], ...fit(tall ? .44 : .4) });
  { const f = (1 + Math.sqrt(5)) / 2, A = [], B = [], u = (x, y, z) => new Vector3(x, y, z).normalize(); for (const a of [-1, 1]) for (const b of [-1, 1]) { A.push(u(0, a, b * f), u(a, b * f, 0), u(b * f, 0, a)); B.push(u(0, a / f, b * f), u(a / f, b * f, 0), u(b * f, 0, a / f)); for (const c of [-1, 1]) B.push(u(a, b, c)); }
    const skin = coloured(canvas(1024, 512, (c, w, h) => { const d = c.createImageData(w, h), v = new Vector3(); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const t = y / h * Math.PI, q = x / w * Math.PI * 2; v.set(-Math.cos(q) * Math.sin(t), Math.cos(t), Math.sin(q) * Math.sin(t)); let m = -1, n = -1, black = false; const see = (k, dark) => { if (k > m) { n = m; m = k; black = dark; } else if (k > n) n = k; }; for (const o of A) see(v.dot(o) - .018, true); for (const o of B) see(v.dot(o), false); const seam = m - n < .009, i = (y * w + x) * 4, g = black ? 28 : seam ? 120 : 240; d.data.set([g, g, black ? 30 : g - 6, 255], i); } c.putImageData(d, 0, 0); }));
    const r = tall ? .125 : .105, ball = put(scene, new SphereGeometry(r, 64, 48), gloss({ map: skin, clearcoat: .3, clearcoatRoughness: .4, roughness: .5 }), C2[0] + (tall ? .27 : .165), C2[1] + r, C2[2] - (tall ? .1 : .16)); ball.rotation.set(.5, .9, .2); }
  const RD = tall ? [.6, .002, .85] : [-.17, .308, .08]; prop(scene, 'boombox', RD, { s: 1, turn: [0, .12, 0], then: (o, m) => { const v = new Box3().setFromObject(o).getSize(new Vector3()), k = (tall ? .42 : .4) / Math.max(v.x, v.z); o.scale.setScalar(k); } });
  extra('skills', 'Toolbox', scene, [tall ? -.36 : -.78, .45, .1], [.46, .3, .3]); extra('clubs', 'Clubs and competitions', scene, [tall ? .37 : .44, .42, .1], [.5, .26, .3]); extra('volunteering', 'Volunteering', scene, [C2[0] + .03, C2[1] + .09, C2[2] + .06], [.48, .2, .34]); extra('radio', 'Radio', scene, [RD[0], RD[1] + .13, RD[2]], [.42, .26, .12]);

  // Pegboard, with real tools on hooks
  const PW = tall ? 1.6 : 2.15, PH = .72, PY = tall ? 2.36 : 1.92, PX = tall ? 0 : -.02, holes = (bg, dot) => (c, w, h) => { c.fillStyle = bg; c.fillRect(0, 0, w, h); c.fillStyle = dot; const n = Math.round(PW / .036), s = w / n; for (let i = 0; i < n; i++) for (let j = 0; j < h / s; j++) { c.beginPath(); c.arc((i + .5) * s, (j + .5) * s, s * .13, 0, 7); c.fill(); } };
  const PC = [2048, Math.round(2048 * PH / PW)]; const pegs = put(scene, new PlaneGeometry(PW, PH), std({ map: coloured(canvas(...PC, holes('#b48a5c', '#1f150d'))), bumpMap: canvas(...PC, holes('#fff', '#000')), bumpScale: 1.5, roughness: .72 }), PX, PY, WALL + .031); pegs.castShadow = false;
  for (const [w, h, x, y] of [[PW + .06, .035, 0, PH / 2], [PW + .06, .035, 0, -PH / 2 - .035], [.035, PH, -PW / 2 - .0175, -PH / 2], [.035, PH, PW / 2 + .0175, -PH / 2]]) box(scene, w, h, .045, PX + x, PY + y, WALL + .0225, M.frame);
  const TZ = WALL + .062, H = Math.PI / 2;
  const hang = (name, x, hook, size, o, title) => {
    const g = new Group(); g.position.set(PX + x, PY + .2, TZ); scene.add(g); prop(g, name, [0, -hook, 0], { middle: true, ...o });
    tube(scene, [[PX + x, PY + .2, WALL + .03], [PX + x, PY + .2, TZ + .02], [PX + x, PY + .22, TZ + .024]], .0028, M.chrome);
    const id = 'tool-' + title.toLowerCase(); movers[id] = { o: [g], pin: new Vector3(PX + x, PY + .2, TZ) }; extra(id, title, g, [0, -hook, .02], size);
  };
  const w = tall ? .9 : 1;
  hang('cross_pein_hammer', tall ? -.68 : -.94, .19, [.15, .46, .08], { s: 1.4 * w }, 'Machining');
  hang('combination_wrench', tall ? -.51 : -.75, .2, [.11, .5, .08], { s: 1.4 * w, turn: [-H, 0, 0] }, 'SolidWorks');
  hang('adjustable_wrench', tall ? -.33 : -.55, .15, [.12, .38, .08], { s: 1.4 * w }, 'AutoCAD');
  hang('pliers', tall ? -.16 : -.37, .12, [.12, .3, .08], { s: 1.5 * w, turn: [0, 0, Math.PI] }, 'Arduino');
  hang('flathead_screwdriver', tall ? 0 : -.2, .16, [.1, .4, .08], { s: 1.35 * w, turn: [Math.PI, 0, 0] }, 'Programming');
  hang('handsaw_wood', tall ? .22 : .17, tall ? .24 : .09, tall ? [.18, .58, .08] : [.62, .2, .08], tall ? { s: .8, turn: [-H, 0, -H] } : { s: .95, turn: [0, -H, 0] }, 'Teamwork');

  const TX = PX + (tall ? .45 : .66); disc(scene, .085, .022, TX, PY + .1, WALL + .043, M.brass); put(scene, new TorusGeometry(.078, .009, 14, 64), M.brass, TX, PY + .1, WALL + .055); put(scene, new CircleGeometry(.075, 48), M.cream, TX, PY + .1, WALL + .0555).castShadow = false; box(scene, .12, .035, .012, TX, PY - .05, WALL + .032, M.cream);
  extra('thermostat', 'Thermostat', scene, [TX, PY + .08, WALL + .06], [.19, .24, .08]); surface('thermostat', scene, .15, .15, [TX, PY + .1, WALL + .056]);

  // Contact card on a pin
  { const g = new Group(), cx = PX + (tall ? .66 : .9); g.position.set(cx, PY + .22, WALL + .045); scene.add(g); const face = put(g, new PlaneGeometry(tall ? .2 : .24, tall ? .27 : .32), std({ side: DoubleSide, roughness: .8, map: coloured(canvas(480, 640, (c, w, h) => { c.fillStyle = '#fbf6e8'; c.fillRect(0, 0, w, h); c.fillStyle = '#b83a0a'; c.fillRect(0, h - 90, w, 90); c.fillStyle = '#1b1d1f'; c.textAlign = 'center'; c.font = '600 128px "Barlow Condensed", sans-serif'; c.fillText('Say', w / 2, 230); c.fillText('hello', w / 2, 350); c.fillStyle = '#fff'; c.font = '600 54px "Barlow Condensed", sans-serif'; c.fillText('Ryu Lee', w / 2, h - 27); })) }), 0, tall ? -.12 : -.145, 0); face.rotation.x = -.03; put(g, new SphereGeometry(.013, 20, 14), M.enamel, 0, 0, .012);
    movers['contact-card'] = { o: [g], pin: new Vector3(cx, PY + .22, WALL + .045) }; extra('contact-card', 'Say hello', g, [0, -.14, .01], [.24, .34, .05]); }

  // ---- objects ----
  function guitar(g) {
    const side = [[.0, .0], [.09, .008], [.158, .045], [.192, .115], [.182, .19], [.142, .262], [.118, .315], [.126, .37], [.138, .42], [.118, .47], [.06, .492], [0, .494]];
    const line = (k) => new SplineCurve([...side.map(([x, y]) => new Vector2(x * k, .247 + (y - .247) * k)), ...side.slice(1, -1).reverse().map(([x, y]) => new Vector2(-x * k, .247 + (y - .247) * k)), new Vector2(0, .247 - .247 * k)]).getPoints(160);
    const plate = (k, d, m, z, hole) => { const s = new Shape(line(k)); if (hole) s.holes.push(new Path().absarc(0, .335, hole, 0, 7, true)); return put(g, new ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 40 }), m, 0, 0, z); };
    plate(1, .094, M.rose, -.05, .049); plate(1.006, .005, M.cream, .04, .06); plate(1.006, .005, M.cream, -.051, .06); plate(.99, .0025, M.spruce, .0445, .049);
    put(g, new CircleGeometry(.06, 40), std({ color: 0x3a2617, roughness: .9 }), 0, .335, -.03); const F = .047;
    for (const [a, b, m] of [[.049, .0505, M.ebony], [.054, .0555, M.black], [.0555, .061, M.rose], [.061, .0625, M.cream], [.0625, .0635, M.black]]) put(g, new RingGeometry(a, b, 72), m, 0, .335, F + .0004).castShadow = false;
    const pg = new Shape(); pg.moveTo(.062, .345); pg.bezierCurveTo(.075, .375, .112, .345, .112, .3); pg.bezierCurveTo(.114, .25, .085, .222, .062, .24); pg.bezierCurveTo(.045, .255, .03, .262, .022, .272); pg.absarc(0, .335, .0665, -1.24, .15, false); put(g, new ExtrudeGeometry(pg, { depth: .0014, bevelEnabled: false, curveSegments: 24 }), gloss({ color: 0x2a0f08, roughness: .3 }), 0, 0, F);
    const S = .19, NUT = S + .648, half = (y) => .0285 - (y - .39) / (NUT - .39) * .0065;
    box(g, .165, .03, .009, 0, S - .02, F + .0045, M.ebony, .004); box(g, .074, .003, .008, 0, S - .0015, F + .0115, M.cream, .001);
    const fb = new Shape(); fb.moveTo(-half(.388), .388); fb.lineTo(half(.388), .388); fb.lineTo(half(NUT), NUT); fb.lineTo(-half(NUT), NUT); put(g, new ExtrudeGeometry(fb, { depth: .0065, bevelEnabled: false }), M.ebony, 0, 0, F);
    const nk = put(g, new CylinderGeometry(half(NUT), half(.47), NUT - .47 + .01, 28, 1, false, H, Math.PI), M.mahogany, 0, (NUT + .47) / 2, F); nk.scale.z = .85; nk.material.side = DoubleSide; box(g, .05, .075, .05, 0, .425, -.012, M.mahogany, .01); box(g, .047, .05, .07, 0, .47, 0, M.mahogany, .012);
    for (let i = 1; i <= 19; i++) { const y = NUT - .648 * (1 - 2 ** (-i / 12)); if (y > .395) box(g, half(y) * 2 - .001, .0018, .0018, 0, y, F + .0068, M.chrome, .0008); }
    for (const i of [3, 5, 7, 9, 12, 15]) { const y = NUT - .648 * (1 - (2 ** (-i / 12) + 2 ** (-(i - 1) / 12)) / 2); for (const x of i === 12 ? [-.011, .011] : [0]) disc(g, .0032, .0006, x, y, F + .0066, M.cream).castShadow = false; }
    box(g, half(NUT) * 2, .005, .01, 0, NUT, F + .004, M.cream, .001);
    const hd = new Group(); hd.position.set(0, NUT + .004, F + .002); hd.rotation.x = -.24; g.add(hd); const hs = new Shape(); hs.moveTo(-.022, 0); hs.bezierCurveTo(-.03, .02, -.037, .025, -.037, .04); hs.lineTo(-.033, .165); hs.quadraticCurveTo(-.015, .172, 0, .182); hs.quadraticCurveTo(.015, .172, .033, .165); hs.lineTo(.037, .04); hs.bezierCurveTo(.037, .025, .03, .02, .022, 0); put(hd, new ExtrudeGeometry(hs, { depth: .013, bevelEnabled: true, bevelSize: .001, bevelThickness: .001, bevelSegments: 2 }), M.mahogany, 0, 0, -.015); put(hd, new ExtrudeGeometry(hs, { depth: .0015, bevelEnabled: false }), M.rose, 0, 0, -.001);
    const posts = [];
    for (const i of [-1, 1]) for (let j = 0; j < 3; j++) { const y = .045 + j * .046; disc(hd, .0032, .014, i * .021, y, .006, M.chrome); disc(hd, .0062, .002, i * .021, y, .0015, M.chrome); const st = put(hd, new CylinderGeometry(.002, .002, .024, 12), M.chrome, i * .042, y, -.012); st.rotation.z = H; const kn = put(hd, new SphereGeometry(.0095, 20, 14), M.chrome, i * .057, y, -.012); kn.scale.set(.75, 1, .45); posts.push([i * .021, NUT + .004 + y * Math.cos(.24), F - y * Math.sin(.24) + .011, i, j]); }
    // Strings: low E on the left, wound strings in bronze
    for (let i = 0; i < 6; i++) { const u = i - 2.5, a = [u * .0108, S, F + .0128], b = [u * .0072, NUT + .003, F + .0095], p = posts.find((q) => q[3] === (i < 3 ? -1 : 1) && q[4] === (i < 3 ? i : 5 - i)), r = [.0014, .0013, .0012, .0011, .001, .001][i]; tube(g, [a, b, [p[0], p[1], p[2]]], r, i < 4 ? M.brass : M.chrome, .001); put(g, new SphereGeometry(.0036, 12, 8), M.cream, u * .0108, S - .012, F + .0095); }
  }
  function stand(g) { for (const i of [-1, 1]) { tube(g, [[0, .33, -.105], [i * .11, .02, -.02], [i * .14, .012, .09]], .007, M.black, .03); tube(g, [[i * .075, .1, -.075], [i * .075, .075, .075], [i * .075, .105, .085]], .0065, M.rubber, .012); cyl(g, .011, .012, i * .14, 0, .09, M.rubber); } tube(g, [[-.085, .1, -.075], [.085, .1, -.075]], .0065, M.black); tube(g, [[0, .33, -.105], [0, .012, -.24]], .007, M.black); }

  function airModel(g) {
    box(g, .62, .022, .3, 0, 0, 0, M.frame, .006); for (const x of [-.29, .29]) for (const z of [-.13, .13]) disc(g, .005, .003, x, .023, z, M.brass).rotation.x = 0;
    // Air handler: panels, screws, louvres and fan
    const Y = .022; box(g, .36, .018, .2, -.1, Y, -.02, M.black); for (const [x, w] of [[-.2215, .115], [-.0405, .239]]) box(g, w, .21, .2, x, Y + .018, -.02, M.tin, .005);
    for (const x of [-.272, -.17, -.152, .07]) for (const y of [.055, .235]) disc(g, .0032, .003, x, y, .081, M.chrome);
    box(g, .088, .125, .004, -.2215, Y + .06, .08, M.black, .002); for (let i = 0; i < 8; i++) { const l = box(g, .086, .013, .0022, -.2215, Y + .063 + i * .0148, .086, M.steel, .001); l.rotation.x = -.55; }
    const fx = -.04, fy = .148, fz = .0805; disc(g, .078, .004, fx, fy, fz, M.black); put(g, new TorusGeometry(.08, .006, 14, 64), M.orange, fx, fy, fz + .002);
    const f = new Group(); f.position.set(fx, fy, fz + .008); g.add(f); const bl = new Shape(); bl.moveTo(.008, -.008); bl.bezierCurveTo(.03, -.028, .06, -.03, .072, -.012); bl.quadraticCurveTo(.075, .008, .066, .02); bl.bezierCurveTo(.045, .012, .025, .012, .008, .01); const bg = new ExtrudeGeometry(bl, { depth: .0018, bevelEnabled: false, curveSegments: 12 }); for (let i = 0; i < 5; i++) { const h = new Group(); h.rotation.z = i * Math.PI * .4; f.add(h); put(h, bg, M.tin).rotation.x = .5; } disc(f, .014, .014, 0, 0, .003, M.black); const guard = new Group(); g.add(guard); movers.fan = { o: [f] }; movers.guard = { o: [guard] }; { const q = new Group(); q.position.set(fx, fy, fz + .008); g.add(q); surfaces.fan = { o: q, w: .16, h: .16 }; }
    for (const r of [.024, .042, .06]) put(guard, new TorusGeometry(r, .0011, 8, 48), M.chrome, fx, fy, fz + .022); for (let i = 0; i < 4; i++) { const w = put(guard, new CylinderGeometry(.0012, .0012, .16, 8), M.chrome, fx, fy, fz + .0215); w.rotation.z = i * Math.PI / 4; }
    // Round duct with an elbow, ending in a grille
    const dx = -.2; cyl(g, .05, .012, dx, .25, -.02, M.tin); cyl(g, .042, .09, dx, .25, -.02, M.tin); const el = put(g, new TorusGeometry(.06, .042, 24, 24, H), M.tin, dx, .34, .04); el.rotation.y = H; for (const y of [.275, .335]) put(g, new TorusGeometry(.043, .0028, 10, 48), M.steel, dx, y, -.02).rotation.x = H;
    disc(g, .042, .05, dx, .4, .062, M.tin); put(g, new TorusGeometry(.044, .004, 10, 48), M.steel, dx, .4, .087); disc(g, .039, .002, dx, .4, .0885, M.black); for (let i = -2; i < 3; i++) box(g, Math.sqrt(.04 ** 2 - (i * .014) ** 2) * 2, .003, .006, dx, .3985 + i * .014, .092, M.steel, .001);
    // Hot water tank, pump and copper pipe: tank top to pump, pump to coil, coil back to tank
    const tx = .175, tz = -.045; lathe(g, [[0, 0], [.05, 0], [.056, .008], [.058, .02], [.058, .19], [.054, .212], [.038, .23], [.015, .237], [0, .238]], M.enamel, tx, .03, tz); cyl(g, .061, .01, tx, .022, tz, M.black); for (const y of [.07, .2]) cyl(g, .0592, .008, tx, y, tz, M.brass);
    const P = .0072, px = .255, py = .075, pz = .075; tube(g, [[tx, .262, tz], [tx, .315, tz], [.272, .315, tz], [.272, py, tz], [.272, py, pz - .02]], P, M.copper); tube(g, [[px, py + .012, pz + .018], [px, py + .012, .118], [.1, py + .012, .118], [.1, py + .012, .02], [.078, py + .012, .02]], P, M.copper); tube(g, [[.078, .165, -.05], [tx - .05, .165, -.05]], P, M.copper);
    for (const [x, y, z, r] of [[tx, .272, tz, 0], [.272, .2, tz, 0], [.272, .11, tz, 0]]) cyl(g, .0105, .012, x, y, z, M.brass, .0105, 6);
    disc(g, .034, .03, px + .012, py, pz, M.green); disc(g, .038, .006, px + .012, py, pz + .013, M.green); disc(g, .012, .012, px + .012, py, pz + .02, M.brass); const mo = put(g, new CylinderGeometry(.026, .026, .075, 36), M.orange, .2, py, pz); mo.rotation.z = H; for (let i = 0; i < 7; i++) { const r = put(g, new TorusGeometry(.027, .0014, 8, 36), M.orange, .176 + i * .008, py, pz); r.rotation.y = H; } box(g, .13, .03, .055, .225, Y, pz, M.black);
    tube(g, [[.272, .235, tz + .004], [.272, .235, tz + .026]], .004, M.brass); disc(g, .021, .012, .272, .235, tz + .032, M.brass); const dial = put(g, new CircleGeometry(.0185, 40), std({ map: coloured(canvas(256, 256, (c) => { c.fillStyle = '#f7f3e8'; c.fillRect(0, 0, 256, 256); c.translate(128, 128); c.strokeStyle = '#1b1d1f'; for (let i = 0; i <= 20; i++) { c.save(); c.rotate(-2.2 + i * .22); c.lineWidth = i % 5 ? 4 : 9; c.beginPath(); c.moveTo(0, -110); c.lineTo(0, i % 5 ? -92 : -82); c.stroke(); c.restore(); } c.rotate(.6); c.strokeStyle = '#b83a0a'; c.lineWidth = 10; c.beginPath(); c.moveTo(0, 24); c.lineTo(0, -86); c.stroke(); })), roughness: .3 }), .272, .235, tz + .0385); dial.castShadow = false;
  }

  function cap(g, y) { const c = new Group(); c.position.set(-.02, y, 0); c.rotation.set(0, .5, .03); g.add(c); const cloth = std({ color: 0x141416, roughness: .95 }); lathe(c, [[.082, 0], [.084, .02], [.078, .055], [0, .062]], cloth, 0, 0, 0).material.side = DoubleSide; box(c, .25, .006, .25, 0, .06, 0, cloth, .002); put(c, new SphereGeometry(.007, 16, 12), cloth, 0, .068, 0); const gold = std({ color: 0xc9982e, roughness: .6 }); tube(c, [[0, .069, 0], [.07, .069, .06], [.128, .067, .1], [.131, .0, .102]], .0018, gold, .01); lathe(c, [[0, .05], [.005, .048], [.006, .038], [.0045, .034], [.008, 0], [0, 0]], gold, .131, -.05, .102); }

  const things = {
    music: { name: 'Guitar', h: 1.03, w: .42, build(g) { const t = new Group(); t.position.set(0, .085, .0); t.rotation.set(-.13, 0, 0); const r = new Group(); r.rotation.y = .22; g.add(r); r.add(t); guitar(t); stand(r); } },
    about: { name: 'About me', h: .42, w: .34, build(g) {
      const photo = images.loadAsync('ryu.jpg').catch(() => null);
      prop(g, 'standing_picture_frame_01', [0, 0, 0], { s: 1.65, turn: [0, -H + .16, 0], then: (o, m) => m.traverse((k) => {
        if (k.isMesh && /glass/.test(k.material.name)) k.visible = false;
        if (!k.isMesh || !/artwork/.test(k.material.name)) return;
        const p = k.geometry.attributes.position, b = new Box3().setFromBufferAttribute(p), uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { uv[i * 2] = 1 - (p.getZ(i) - b.min.z) / (b.max.z - b.min.z); uv[i * 2 + 1] = (p.getY(i) - b.min.y) / (b.max.y - b.min.y); } k.geometry.setAttribute('uv', new BufferAttribute(uv, 2));
        photo.then((t) => { const r = (b.max.z - b.min.z) / (b.max.y - b.min.y); k.material = std({ roughness: .5, map: coloured(canvas(768, Math.round(768 / r), (c, w, h) => { c.fillStyle = '#f4f0e6'; c.fillRect(0, 0, w, h); if (!t) return; const i = t.image, e = w * .015, W = w - 2 * e, Q = h - 2 * e, s = Math.max(W / i.width, Q / i.height); c.beginPath(); c.rect(e, e, W, Q); c.clip(); c.drawImage(i, e + (W - i.width * s) / 2, e + (Q - i.height * s) * .3, i.width * s, i.height * s); })) }); });
      }) }); jobs.push(photo);
    } },
    projects: { name: 'Projects', h: .42, w: tall ? .8 : .98, build(g) { const s = tall ? .56 : .7; box(g, s * 1.42, .006, .62, 0, 0, .0, std({ color: 0x27463b, roughness: .8 }), .003); jobs.push(cnc().then((m) => { const t = new Group(); t.position.set(0, .042 * s / .7 + .006, .0); t.rotation.y = -H; m.scale.setScalar(s); m.position.set(-.08 * s, 0, .06 * s); t.add(m); t.updateMatrixWorld(true); const b = new Box3().setFromObject(t); t.position.y += .006 - b.min.y; g.add(t); }).catch((e) => console.warn(e.message))); } },
    experience: { name: 'Experience', h: .47, w: .34, build(g) {
      const t = new Group(); t.position.set(0, .012, .09); t.rotation.set(0, -.12, 0); g.add(t); box(t, .3, .02, .16, 0, -.012, -.03, M.frame); box(t, .3, .022, .016, 0, .006, .035, M.frame); const bk = box(t, .06, .36, .014, 0, 0, -.115, M.frame); bk.rotation.x = -.12;
      const b = new Group(); b.position.set(0, .01, .018); b.rotation.x = 1.3; t.add(b); const s = 1.38;
      const page = tex('resume', 1); { const p = put(b, new PlaneGeometry(.28, .362), std({ map: page, roughness: .85 }), 0, .0125, -.206); p.rotation.x = -H; p.castShadow = false; }
      gltf.loadAsync('src/props/clipboard.glb').then(({ scene: m }) => { m.scale.setScalar(s); m.position.set(0, 0, -.159 * s); m.traverse((k) => { if (k.isMesh) k.castShadow = k.receiveShadow = true; }); b.add(m); });
    } },
    air: { name: 'Air system', h: .43, w: .64, build(g) { const t = new Group(); t.rotation.y = -.08; g.add(t); airModel(t); } },
    education: { name: 'Education', h: .3, w: .46, build(g) { prop(g, 'book_encyclopedia_set_01', [0, 0, 0], { s: .78, turn: [0, -.08, 0], then: (o) => cap(g, .185) }); } }
  };

  // The CNC router: the full CAD model
  async function cnc() {
    const r = await fetch('cnc.bin' + version); if (!r.ok) throw new Error('model ' + r.status);
    const buf = await r.arrayBuffer(), n = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), at = 4 + n;
    const wood = std({ map: tex('oak-dif', 1.1, 1.1, Math.PI / 2), color: 0xf2cc9c, roughness: .6, envMapIntensity: .7 }), plastic = (c) => std({ color: c, roughness: .42 });
    const ks = [std({ color: 0xcfd3d6, roughness: .36, metalness: .95 }), std({ color: 0x24272a, roughness: .42, metalness: .6 }), M.chrome, wood, plastic(0xd9521a), plastic(0x0f7d7b), M.rubber, std({ color: 0x4c5357, roughness: .4, metalness: .7 })];
    const geo = head.parts.map((p) => { const q = new Uint16Array(buf, at + p.v[0], p.v[1]), a = new Float32Array(q.length); for (let i = 0; i < q.length; i++) a[i] = p.lo[i % 3] + q[i] * p.s; let g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(a, 3)); g.setIndex(new BufferAttribute(new Uint16Array(buf, at + p.f[0], p.f[1]), 1)); g = toCreasedNormals(g, .6); if (p.k === 3) { const v = new Box3().setFromBufferAttribute(g.attributes.position).getSize(new Vector3()); g = grain(g, v.x, v.y, v.z); } return g; });
    const m = new Group(), key = [0, 1, 2, 3].map(() => { const o = new Group(); m.add(o); return o; }), sets = new Map();
    for (const [p, , k, , ...t] of head.inst) { const id = p + '|' + k; if (!sets.has(id)) sets.set(id, []); sets.get(id).push(new Matrix4().set(t[0], t[3], t[6], t[9], t[1], t[4], t[7], t[10], t[2], t[5], t[8], t[11], 0, 0, 0, 1)); }
    for (const [id, ms] of sets) { const [p, k] = id.split('|').map(Number), i = new InstancedMesh(geo[p], ks[head.parts[p].k], ms.length); ms.forEach((x, j) => i.setMatrixAt(j, x)); i.castShadow = i.receiveShadow = true; key[k].add(i); }
    key[1].position.x = key[2].position.x = key[3].position.x = -.26; key[2].position.z = key[3].position.z = .12; movers.carriage = { o: [key[2], key[3]], along: key[1] };
    return m;
  }

  // ---- placing ----
  const SMALL = .84, S = TOP + .72, spots = tall ? { music: [-1.06, 0, .12], projects: [-.27, TOP, .06], experience: [.5, TOP, .0], about: [-.6, S, -.31], education: [.02, S, -.32], air: [.62, S, -.3] }
    : { music: [-1.7, 0, .02], about: [-1.16, TOP, -.02], projects: [-.52, TOP, .02], experience: [.3, TOP, .02], air: [.75, TOP, .04], education: [1.16, TOP, .0] };
  if (tall) { box(scene, 1.5, .03, .3, .0, S - .03, WALL + .16, M.top, .005); for (const x of [-.55, .55]) { box(scene, .025, .2, .02, x, S - .23, WALL + .012, M.black); tube(scene, [[x, S - .2, WALL + .015], [x, S - .035, WALL + .24]], .007, M.black); } }
  for (const [id, [x, y, z]] of Object.entries(spots)) {
    const d = things[id], g = new Group(), k = (id === 'music' ? 1.02 : SMALL) * (tall ? { air: .78, education: .85 }[id] || 1 : 1), W = d.w * k, Hh = d.h * k; g.position.set(x, y, z); g.scale.setScalar(k); scene.add(g); d.build(g);
    const hit = new Mesh(new BoxGeometry(d.w, d.h, .4), new MeshBasicMaterial({ visible: false })); hit.position.y = d.h / 2; g.add(hit);
    list.push({ id, name: d.name, hit, anchor: id === 'music' ? new Vector3(x, .02, z + .3) : new Vector3(x, y - .085, tall && y > TOP + .1 ? WALL + .32 : BD / 2) });
  }
  // Loose items
  if (!tall) {
    prop(scene, 'potted_plant_02', [1.12, TOP, -.29], { s: .54, turn: [0, 2.4, 0] });
    prop(scene, 'hand_plane_no4', [-1.0, TOP, .3], { s: .66, turn: [0, .3, 0] }); prop(scene, 'measuring_tape_01', [.0, TOP, .3], { s: .84, turn: [0, 1.1, 0] }); prop(scene, 'retro_multimeter', [.5, TOP, -.28], { s: .8, turn: [0, .15, 0] });
  }

  // ---- light: a workshop capture for reflections, daylight from the left, and the lamp ----
  jobs.push(new EXRLoader().loadAsync('src/props/workshop.exr').then((t) => { t.mapping = EquirectangularReflectionMapping; scene.environment = t; scene.environmentIntensity = .5; scene.environmentRotation.y = 2.2; }).catch(() => scene.add(new HemisphereLight(0xffeeda, 0x5a4a3c, 1.6))));
  day = new DirectionalLight(0xfff0dc, 2.6); day.position.set(-2.6, 4.2, 3.4); day.target.position.set(0, 1, 0); day.castShadow = true; day.shadow.mapSize.setScalar(2048); day.shadow.radius = 5; day.shadow.normalBias = .008; day.shadow.bias = -.0002; Object.assign(day.shadow.camera, { left: -4.6, right: 4.4, top: 3.6, bottom: -2.8, near: .1, far: 13 }); scene.add(day, day.target);

  // Desk lamp: a weighted base, two arms and a shade, standing between the CNC and the clipboard
  const L = tall ? { b: [.13, TOP, -.2], e: [.2, TOP + .26, -.27], h: [-.02, TOP + .42, -.16], to: [-.27, TOP, .1], k: .8 } : { b: [.04, TOP, -.13], e: [.13, TOP + .36, -.24], h: [-.2, TOP + .56, -.12], to: [-.52, TOP, .08], k: 1 };
  const bulb = new MeshBasicMaterial({ color: 0xffe2b0 }), headAt = new Vector3(...L.h), aimAt = new Vector3(...L.to);
  lathe(scene, [[0, 0], [.082, 0], [.084, .006], [.08, .016], [.03, .024], [.012, .034], [0, .034]].map(([a, b]) => [a * L.k, b * L.k]), M.orange, ...L.b);
  tube(scene, [[L.b[0], L.b[1] + .02, L.b[2]], L.e], .0075 * L.k, M.orange); tube(scene, [L.e, L.h], .0065 * L.k, M.orange); for (const [p, q] of [[L.e, .016], [L.h, .014]]) disc(scene, q * L.k, .026 * L.k, ...p, M.brass);
  { const g = new Group(); g.position.copy(headAt); g.quaternion.setFromUnitVectors(new Vector3(0, -1, 0), aimAt.clone().sub(headAt).normalize()); g.scale.setScalar(L.k); scene.add(g); const sh = lathe(g, [[0, .035], [.024, .034], [.03, .02], [.034, -.02], [.06, -.06], [.088, -.115], [.086, -.115], [.057, -.058], [.03, -.02], [.024, .018], [0, .02]], M.orange.clone(), 0, 0, 0); sh.material.side = DoubleSide; put(g, new SphereGeometry(.026, 24, 18), bulb, 0, -.062, 0).castShadow = false; }
  extra('lamp', 'Lamp', scene, [L.h[0] - .03, L.h[1] - .03, L.h[2]], [.22, .22, .2]);
  const lamp = new SpotLight(0xffc27d, 1, 4, .95, .75, 1.8); lamp.position.copy(headAt).lerp(aimAt, .13); lamp.target.position.copy(aimAt); lamp.castShadow = true; lamp.shadow.mapSize.setScalar(2048); lamp.shadow.radius = 6; lamp.shadow.normalBias = .008; lamp.shadow.camera.near = .03; scene.add(lamp, lamp.target);
  const bounce = new PointLight(0xffb878, 0, 3.4, 1.6); bounce.position.set(L.to[0], TOP + .22, .1); scene.add(bounce);

  // Window onto the Toronto skyline
  const WX = tall ? -.42 : 1.74, WY = tall ? 3.06 : 1.84, WW = tall ? .78 : .84, WH = tall ? .46 : .66; let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const noise = (w, h, cell) => { const g = [], n = Math.ceil(w / cell) + 2; for (let i = 0; i < n * (Math.ceil(h / cell) + 2); i++) g.push(rnd()); return (x, y) => { x /= cell; y /= cell; const a = Math.floor(x), b = Math.floor(y), f = (t) => t * t * (3 - 2 * t), u = f(x - a), q = f(y - b), p = (i, k) => g[(b + k) * n + a + i]; return (p(0, 0) * (1 - u) + p(1, 0) * u) * (1 - q) + (p(0, 1) * (1 - u) + p(1, 1) * u) * q; }; };
  const view = (night) => coloured(canvas(1400, Math.round(1400 * WH / WW), (c, w, h) => {
    seed = 7; const base = Math.round(h * .85), k = h / 900, mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), css = (a, o = 1) => `rgba(${a.map(Math.round)},${o})`;
    // Late afternoon, or an overcast city night
    const top = night ? [20, 27, 38] : [128, 150, 163], low = night ? [112, 92, 72] : [240, 218, 186], haze = night ? [92, 78, 64] : [226, 208, 184];
    { const layers = [420, 200, 95, 46, 22].map((q) => noise(w, h * 2.4, q)), d = c.createImageData(w, h); for (let y = 0; y < h; y++) { const g = Math.min(1, y / base), sky = mix(top, low, g ** 1.5), squash = 1.5 + g * .8; for (let x = 0; x < w; x++) { let n = 0, a = .5; for (const f of layers) { n += f(x, y * squash) * a; a *= .52; } const m = Math.min(1, Math.max(0, (n - .43) / .24)) * (1 - g * .5), lit = night ? [62, 62, 64] : mix([250, 240, 224], [176, 176, 176], Math.max(0, n - .6) * 3.2), o = mix(sky, lit, m * .8), i = (y * w + x) * 4; d.data[i] = o[0]; d.data[i + 1] = o[1]; d.data[i + 2] = o[2]; d.data[i + 3] = 255; } } c.putImageData(d, 0, 0); }
    const tower = (x, bw, bh, col, far) => { // sun from the left: lit face, shaded side
      const y0 = base - bh, side = bw * (.2 + rnd() * .16), face = bw - side, lit = night ? mix(col, haze, far * .5) : mix(col, haze, far), dark = mix(night ? [8, 9, 14] : mix(col, [44, 52, 62], .55), haze, far);
      let g = c.createLinearGradient(0, y0, 0, base); g.addColorStop(0, css(mix(lit, [255, 244, 226], night ? 0 : .16))); g.addColorStop(1, css(mix(lit, haze, .35))); c.fillStyle = g; c.fillRect(x, y0, face, bh); g = c.createLinearGradient(0, y0, 0, base); g.addColorStop(0, css(dark)); g.addColorStop(1, css(mix(dark, haze, .35))); c.fillStyle = g; c.fillRect(x + face, y0, side, bh);
      if (bh > h * .2 && rnd() < .7) { c.fillStyle = css(dark); c.fillRect(x + face * .25, y0 - 9 * k, face * .5, 9 * k); } if (rnd() < .2) c.fillRect(x + face * .5, y0 - 34 * k, 2, 30 * k);
      const sx = 5 + rnd() * 3, sy = 7 + rnd() * 3, warm = rnd() * .12; for (let y = y0 + 6; y < base - 4; y += sy) for (let q = x + 3; q < x + bw - 4; q += sx) { const shade = q > x + face; if (night) { if (rnd() < (shade ? .16 : .3) + warm) { c.fillStyle = css(rnd() < .75 ? [255, 206, 138] : [236, 232, 216], (.5 + rnd() * .5) * (1 - far * .45)); c.fillRect(q, y, sx * .7, sy * .55); } } else { c.fillStyle = rnd() < .1 && !shade ? css([255, 236, 200], .45 * (1 - far)) : css([38, 46, 54], (.12 + rnd() * .22) * (1 - far)); c.fillRect(q, y, sx * .62, sy * .58); } }
    };
    const veil = (o) => { const g = c.createLinearGradient(0, base - h * .5, 0, base); g.addColorStop(0, css(haze, 0)); g.addColorStop(1, css(haze, o)); c.fillStyle = g; c.fillRect(0, 0, w, base); };
    const tones = night ? [[34, 38, 44], [42, 41, 42], [28, 33, 38]] : [[142, 146, 146], [168, 154, 138], [118, 130, 138], [186, 178, 164], [132, 112, 98]], tone = () => tones[Math.floor(rnd() * tones.length)];
    for (let x = -20; x < w; x += 26 + rnd() * 26) tower(x, 30 + rnd() * 34, h * (.07 + rnd() * .16), tone(), .74); veil(.4);
    for (let x = -30; x < w; x += 40 + rnd() * 34) tower(x, 40 + rnd() * 34, h * (.1 + rnd() * .2), tone(), .48); veil(.3);
    { const X = 1010, H = 640 * k, g = (r, a, b) => { const q = c.createLinearGradient(X - r, 0, X + r, 0); q.addColorStop(0, css(a)); q.addColorStop(1, css(b)); return q; }, A = night ? [120, 112, 104] : [206, 196, 180], B = night ? [50, 50, 54] : [116, 118, 120], at = (v) => base - H * v; // CN Tower, to its real proportions: pod at 62%, upper pod at 81%
      c.fillStyle = g(20, A, B); c.beginPath(); c.moveTo(X - 21, base); c.quadraticCurveTo(X - 8, at(.3), X - 6.5, at(.63)); c.lineTo(X + 6.5, at(.63)); c.quadraticCurveTo(X + 8, at(.3), X + 21, base); c.fill(); c.fillStyle = g(5, A, B); c.fillRect(X - 4, at(.81), 8, H * .2); c.beginPath(); c.moveTo(X - 2.6, at(.82)); c.lineTo(X - .9, at(1)); c.lineTo(X + .9, at(1)); c.lineTo(X + 2.6, at(.82)); c.fill();
      c.fillStyle = g(25, mix(A, [255, 250, 240], .3), mix(B, [40, 44, 50], .3)); c.beginPath(); c.moveTo(X - 9, at(.6)); c.quadraticCurveTo(X - 25, at(.612), X - 25, at(.626)); c.lineTo(X - 20, at(.645)); c.lineTo(X - 11, at(.665)); c.lineTo(X + 11, at(.665)); c.lineTo(X + 20, at(.645)); c.lineTo(X + 25, at(.626)); c.quadraticCurveTo(X + 25, at(.612), X + 9, at(.6)); c.fill(); c.fillStyle = night ? 'rgba(255,190,120,.9)' : 'rgba(40,46,54,.6)'; c.fillRect(X - 21, at(.643), 42, 3); c.fillStyle = g(8, A, B); c.beginPath(); c.ellipse(X, at(.815), 8, 6 * k, 0, 0, 7); c.fill();
      if (night) { c.fillStyle = '#ff5040'; for (const v of [.665, .82, 1]) { c.beginPath(); c.arc(X, at(v), 3, 0, 7); c.fill(); } } }
    for (const [x, bw, bh] of [[-20, 84, .24], [92, 66, .33], [176, 90, .27], [300, 62, .41], [384, 78, .3], [492, 70, .37], [590, 92, .22], [716, 60, .31], [800, 74, .39], [1110, 70, .3], [1196, 84, .38], [1306, 88, .26]]) tower(x, bw, h * bh, tone(), .2); veil(.22);
    { const g = c.createLinearGradient(0, base - 50 * k, 0, base); g.addColorStop(0, night ? '#4a4650' : '#efe9dd'); g.addColorStop(1, night ? '#1c1c24' : '#a9a79f'); c.fillStyle = g; c.beginPath(); c.ellipse(912, base, 60, 44 * k, 0, Math.PI, 0); c.fill(); } for (let x = -10; x < w; x += 9) { c.fillStyle = css(night ? [12, 14, 14] : mix([62, 70, 50], haze, .2 + rnd() * .15)); c.beginPath(); c.arc(x, base, 5 + rnd() * 9, Math.PI, 0); c.fill(); }
    // The lake holds a soft, broken reflection
    { const s = document.createElement('canvas'); s.width = w; s.height = base; s.getContext('2d').drawImage(c.canvas, 0, 0); for (let y = base; y < h; y += 2) { const d = y - base; c.globalAlpha = 1; c.drawImage(s, 0, Math.max(0, base - 4 - d * 3.4), w, 3, Math.sin(d * 1.7) * (1 + d * .04) + (rnd() - .5) * 5, y, w, 2); } const g = c.createLinearGradient(0, base, 0, h); g.addColorStop(0, night ? 'rgba(16,17,24,.35)' : 'rgba(150,152,146,.35)'); g.addColorStop(1, night ? 'rgba(8,9,14,.75)' : 'rgba(92,106,110,.72)'); c.fillStyle = g; c.fillRect(0, base, w, h - base); }
    // Slightly out of focus, as a camera in the room would see it, with a faint reflection on the pane
    { const s = document.createElement('canvas'); s.width = w; s.height = h; s.getContext('2d').drawImage(c.canvas, 0, 0); c.filter = 'blur(1.6px)'; c.drawImage(s, 0, 0); c.filter = 'none'; const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(.1, 'rgba(255,250,240,0)'); g.addColorStop(.24, `rgba(255,250,240,${night ? .035 : .12})`); g.addColorStop(.34, 'rgba(255,250,240,0)'); g.addColorStop(.42, `rgba(255,250,240,${night ? .02 : .07})`); g.addColorStop(.5, 'rgba(255,250,240,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); }
  })), views = [view(false), view(true)], glass = new MeshBasicMaterial({ map: views[0], toneMapped: false }); put(scene, new PlaneGeometry(WW, WH), glass, WX, WY, WALL + .004).castShadow = false;
  for (const [a, b, x, y, d] of [[WW + .14, .07, 0, WH / 2, .035], [.07, WH, -WW / 2 - .035, -WH / 2, .035], [.07, WH, WW / 2 + .035, -WH / 2, .035], [.026, WH, 0, -WH / 2, .024], [WW, .026, 0, -.013, .024]]) box(scene, a, b, d, WX + x, WY + y, WALL + d / 2, M.trim, .003); box(scene, WW + .22, .03, .11, WX, WY - WH / 2 - .03, WALL + .055, M.trim, .005); box(scene, WW + .12, .06, .025, WX, WY - WH / 2 - .09, WALL + .0125, M.trim, .003);
  extra('window', 'Window', scene, [WX, WY, WALL + .03], [WW + .12, WH + .12, .04]);

  // Instant camera on the windowsill
  { const g = new Group(), k = tall ? 2.1 : 1.6, X = WX - WW / 2 + (tall ? .14 : .13); g.position.set(X, WY - WH / 2, WALL + .062); g.rotation.y = .22; g.scale.setScalar(k); scene.add(g);
    const shell = gloss({ color: 0xf3eee2, roughness: .4, clearcoat: .4 }), black = gloss({ color: 0x17181a, roughness: .45, clearcoat: .3 });
    box(g, .108, .03, .062, 0, 0, 0, black, .004); box(g, .096, .004, .002, 0, .013, .0315, std({ color: 0x050505 })); box(g, .108, .046, .05, 0, .03, -.006, shell, .008); box(g, .1, .022, .034, 0, .072, -.012, shell, .007);
    disc(g, .0205, .012, -.004, .052, .024, black); disc(g, .015, .004, -.004, .052, .031, std({ color: 0x3a3d40, roughness: .3, metalness: .7 })); disc(g, .0105, .003, -.004, .052, .033, gloss({ color: 0x0b1420, roughness: .05 }));
    box(g, .03, .015, .003, -.03, .0755, .006, gloss({ color: 0xdfe8ea, roughness: .15 }), .002); box(g, .018, .013, .003, .03, .0765, .006, gloss({ color: 0x101316, roughness: .08 }), .002); disc(g, .0055, .005, .038, .045, .021, std({ color: 0xc8341c, roughness: .4 }));
    [0xd8352a, 0xee7d22, 0xf2c230, 0x3f9a53, 0x2f77b5].forEach((c, i) => box(g, .0034, .04, .0016, -.0465 + i * .0034, .033, .0192, std({ color: c, roughness: .5 })));
    extra('camera', 'Photos of me', scene, [X, WY - WH / 2 + .047 * k, WALL + .07], [.115 * k, .1 * k, .06 * k]); }

  // Wall clock. The page draws the hands
  const KX = tall ? .47 : -1.7, KY = tall ? 3.06 : 1.8, KR = tall ? .19 : .18; disc(scene, KR, .035, KX, KY, WALL + .018, M.frame); put(scene, new TorusGeometry(KR, .013, 18, 90), M.brass, KX, KY, WALL + .034);
  put(scene, new CircleGeometry(KR - .006, 72), std({ roughness: .5, map: coloured(canvas(640, 640, (c) => { c.fillStyle = '#f8f3e4'; c.fillRect(0, 0, 640, 640); c.translate(320, 320); c.fillStyle = '#1b1d1f'; for (let i = 0; i < 60; i++) { c.save(); c.rotate(i * Math.PI / 30); c.fillRect(i % 5 ? -2 : -5, -298, i % 5 ? 4 : 10, i % 5 ? 16 : 34); c.restore(); } c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '600 84px "Barlow Condensed", sans-serif'; for (let i = 1; i < 13; i++) c.fillText(i, Math.sin(i * Math.PI / 6) * 214, -Math.cos(i * Math.PI / 6) * 214 + 4); c.font = '600 34px "Barlow Condensed", sans-serif'; c.fillStyle = '#b83a0a'; c.fillText('TORONTO', 0, 92); })) }), KX, KY, WALL + .037).castShadow = false; surface('clock', scene, KR * 2, KR * 2, [KX, KY, WALL + .038]); extra('clock', 'Clock', scene, [KX, KY, WALL + .03], [KR * 2, KR * 2, .04]);

  if (!tall) { const g = new Group(); g.position.set(1.86, 0, .06); g.rotation.y = -.2; g.scale.setScalar(.8); scene.add(g); prop(g, 'standing_chalkboard_01', [0, 0, 0]); surface('chalkboard', g, .72, 1.02, [.0136, .8807, .1902], -.2094); extra('chalkboard', 'Chalkboard', g, [0, .75, .1], [.9, 1.5, .4]); }

  // Water pipes with a gauge and a valve. The page draws the needle; the wheel is a piece of its own
  { const Z = WALL + .075, r = .02, X = tall ? -1.2 : -1.72, Y = tall ? 1.72 : 1.42, GX = tall ? X : -2.1, GY = tall ? 2.36 : 1.6, run = tall ? 2.14 : Y, far = -5;
    if (tall) { tube(scene, [[X, 0, Z], [X, run + .1, Z]], r, M.copper); tube(scene, [[far, run, Z], [X, run, Z]], r, M.copper); tube(scene, [[X - .15, 0, Z], [X - .15, run - .16, Z], [far, run - .16, Z]], r, M.copper, .09, 700); }
    else { tube(scene, [[far, Y, Z], [-1.5, Y, Z], [-1.5, 0, Z]], r, M.copper, .09, 700); tube(scene, [[far, Y - .13, Z], [-1.61, Y - .13, Z], [-1.61, 0, Z]], r, M.copper, .09, 700); }
    const ring = (x, y, up, l = .05, k = 1.32, m = M.copper) => { const o = put(scene, new CylinderGeometry(r * k, r * k, l, 28), m, x, y, Z); if (!up) o.rotation.z = Math.PI / 2; return o; };
    // fittings, and clips that hold the pipes off the wall
    if (tall) { ring(X, run, true, .1); ring(X - .05, run, false); for (const y of [.5, 1.35, 1.95]) for (const x of [X, X - .15]) if (y < 1.9 || x === X) { ring(x, y, true, .016, 1.45, M.steel); box(scene, .014, .014, Z - WALL, x, y - .007, (Z + WALL) / 2, M.steel, .002); } }
    else { ring(GX, Y, false, .11); ring(GX, Y + .045, true); for (const x of [-1.93, -2.45, -3.1, -3.8]) for (const y of [Y, Y - .13]) { ring(x, y, false, .016, 1.45, M.steel); box(scene, .014, .014, Z - WALL, x, y - .007, (Z + WALL) / 2, M.steel, .002); } }
    // valve body, bonnet and stem
    ring(X, Y, tall, .12, 1.55, M.brass); for (const d of [-.06, .06]) { const o = put(scene, new CylinderGeometry(r * 1.95, r * 1.95, .024, 6), M.brass, X + (tall ? 0 : d), Y + (tall ? d : 0), Z); if (!tall) o.rotation.z = Math.PI / 2; }
    disc(scene, .027, .05, X, Y, Z + .035, M.brass); disc(scene, .008, .05, X, Y, Z + .075, M.steel);
    { const g = new Group(), R = .078; g.position.set(X, Y, Z + .096); scene.add(g); put(g, new TorusGeometry(R, .0095, 16, 60), M.enamel); disc(g, .02, .018, 0, 0, 0, M.enamel); for (let i = 0; i < 5; i++) { const a = i * Math.PI * .4 + .3, o = put(g, new CylinderGeometry(.0055, .0075, R - .012, 12), M.enamel, Math.sin(a) * R / 2, Math.cos(a) * R / 2, 0); o.rotation.z = -a; } disc(g, .009, .012, 0, 0, .012, M.steel); movers.valve = { o: [g] }; const shade = put(scene, new TorusGeometry(R - .003, .006, 8, 48), new MeshBasicMaterial({ colorWrite: false, depthWrite: false }), X, Y, Z + .088); shade.receiveShadow = false; surface('valve', scene, R * 2, R * 2, [X, Y, Z + .096]); }
    // gauge
    const K = tall ? .115 : .1; put(scene, new CylinderGeometry(.012, .012, GY - K - run, 20), M.brass, GX, (GY - K + run) / 2 + .01, Z); put(scene, new CylinderGeometry(.021, .021, .03, 6), M.brass, GX, GY - K - .012, Z);
    disc(scene, K, .045, GX, GY, Z, M.black); put(scene, new TorusGeometry(K - .002, .009, 16, 80), M.brass, GX, GY, Z + .024); put(scene, new CircleGeometry(K - .006, 64), std({ roughness: .5, map: coloured(canvas(512, 512, (c) => { c.fillStyle = '#faf6ea'; c.fillRect(0, 0, 512, 512); c.translate(256, 256); const at = (v) => (-135 + v * 2.7) * Math.PI / 180; c.lineWidth = 22; for (const [a, b, col] of [[40, 70, '#4b8a4d'], [85, 100, '#c0321a']]) { c.strokeStyle = col; c.beginPath(); c.arc(0, 0, 214, at(a) - Math.PI / 2, at(b) - Math.PI / 2); c.stroke(); } c.fillStyle = '#1b1d1f'; for (let v = 0; v <= 100; v += 5) { c.save(); c.rotate(at(v)); c.fillRect(v % 20 ? -3 : -5, -226, v % 20 ? 6 : 10, v % 20 ? 26 : 44); c.restore(); } c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '600 62px "Barlow Condensed", sans-serif'; for (let v = 0; v <= 100; v += 20) c.fillText(v, Math.sin(at(v)) * 146, -Math.cos(at(v)) * 146); c.font = '600 46px "Barlow Condensed", sans-serif'; c.fillText('psi', 0, 92); })) }), GX, GY, Z + .0235).castShadow = false; surface('gauge', scene, K * 2, K * 2, [GX, GY, Z + .025]);
    if (tall) extra('valve', 'Open the valve', scene, [X, (Y + GY) / 2, Z + .04], [.27, GY - Y + .3, .1]); else extra('valve', 'Open the valve', scene, [(X + GX) / 2, 1.51, Z + .04], [X - GX + .24, .42, .1]); }

  // Three gears that mesh: 24, 12 and 18 teeth, one size of tooth
  { const k = tall ? .7 : 1, m = .0088 * k, Z = WALL + .06, set = [['gear-a', 24, M.brass], ['gear-b', 12, M.steel], ['gear-c', 18, M.copper]]; let x = PX + (tall ? .405 : .33), y = PY + (tall ? -.22 : -.235), turn = 0, last = null;
    for (const [id, n, mat] of set) {
      const rad = n * m / 2, step = Math.PI * 2 / n; if (last) { const f = last.n === 24 ? .32 : -.3, d = last.rad + rad + .0006; x += Math.cos(f) * d; y += Math.sin(f) * d; const past = ((f - turn) / (Math.PI * 2 / last.n)) % 1; turn = f + Math.PI - (.5 - past) * step; } last = { n, rad };
      const s = new Shape(), a = m * .92, b = m * 1.12; for (let i = 0; i < n; i++) for (const [t, q] of [[-.36, -b], [-.27, -b], [-.235, 0], [-.115, a], [.115, a], [.235, 0], [.27, -b], [.36, -b]]) { const w = (i + t) * step, h = rad + q; s[i || t > -.36 ? 'lineTo' : 'moveTo'](Math.cos(w) * h, Math.sin(w) * h); }
      if (n > 12) for (let i = 0, c = n === 24 ? 6 : 5; i < c; i++) { const w = i / c * Math.PI * 2 + .2, h = new Path(); h.absarc(Math.cos(w) * rad * .58, Math.sin(w) * rad * .58, rad * .19, 0, 7, true); s.holes.push(h); }
      const g = new Group(); g.position.set(x, y, Z); g.rotation.z = turn; scene.add(g); put(g, new ExtrudeGeometry(s, { depth: .013 * k, bevelEnabled: true, bevelSize: .0011 * k, bevelThickness: .0015 * k, bevelSegments: 2, curveSegments: 24 }), mat, 0, 0, -.0065 * k); disc(g, rad * .27, .02 * k, 0, 0, .004, mat); const nut = put(g, new CylinderGeometry(.0095 * k, .0095 * k, .01, 6), M.chrome, 0, 0, .016 * k); nut.rotation.x = Math.PI / 2;
      if (n === 24) { const pin = disc(g, .006 * k, .034 * k, rad * .82, 0, .02 * k, M.black); pin.castShadow = true; }
      disc(scene, rad * .87, .006, x, y, WALL + .038, M.black); disc(scene, .006 * k, .03, x, y, WALL + .045, M.steel); movers[id] = { o: [g] }; surface(id, scene, rad * 2, rad * 2, [x, y, Z + .005]);
    }
    extra('gears', 'Gears', scene, [PX + (tall ? .51 : .48), PY + (tall ? -.21 : -.225), Z], [.5 * k, .25 * k, .04]); }

  // Newton's cradle on the windowsill. Every ball is a piece of its own
  { const k = tall ? 1.18 : 1, X = WX + (tall ? .2 : .2), B = WY - WH / 2, Z = WALL + .078, q = .021 * k, L = .19 * k, w = .3 * k, d = .066, top = B + .018 + .238 * k; box(scene, w + .04, .018, d + .012, X, B, Z, M.rose, .005);
    for (const e of [-1, 1]) { const z = Z + e * (d / 2 - .006); tube(scene, [[X - w / 2, B + .01, z], [X - w / 2, top, z], [X + w / 2, top, z], [X + w / 2, B + .01, z]], .0048 * k, M.chrome, .03 * k); }
    for (let i = 0; i < 5; i++) { const g = new Group(), x = X + (i - 2) * q * 2.02; g.position.set(x, top, Z); scene.add(g); put(g, new SphereGeometry(q, 40, 28), M.chrome, 0, -L, 0); put(g, new CylinderGeometry(.003 * k, .004 * k, .008 * k, 12), M.steel, 0, -L + q + .002, 0); for (const e of [-1, 1]) tube(g, [[0, 0, e * (d / 2 - .006)], [0, -L + q + .004, 0]], .0011 * k, M.steel); movers['ball-' + i] = { o: [g], pin: new Vector3(x, top, Z) }; }
    extra('cradle', 'Newton’s cradle', scene, [X, (B + top) / 2 + .01, Z], [w + .06, top - B + .03, d]); }

  // LED sign. The page lights the dots
  { const w = tall ? .86 : .58, h = w / 4, X = tall ? -.02 : -.8, Y = tall ? 3.535 : 1.375; box(scene, w + .05, h + .05, .045, X, Y - h / 2 - .025, WALL + .0225, M.black, .008); const f = put(scene, new PlaneGeometry(w, h), std({ color: 0x0c0a09, roughness: .5 }), X, Y, WALL + .046); f.castShadow = false; for (const e of [-1, 1]) box(scene, .012, .02, .046, X + e * (w / 2 + .012), Y - .01, WALL + .025, M.steel, .002); surface('sign', scene, w, h, [X, Y, WALL + .047]); extra('sign', 'Write on the sign', scene, [X, Y, WALL + .03], [w + .05, h + .05, .03]); }

  // Spiral duct feeding a VAV box: up the right wall, or along the top of the wall on a phone.
  // The duct is a piece of its own, pictured at 400 mm, so the page can make it narrower. Part of it is clear, to see the air
  { const R = tall ? .11 : .2, Z = WALL + R + .05, X = 2.62, FOOT = .47, Y = 3.82, x0 = -4.5, x1 = .46, LONG = tall ? x1 - x0 : 4.6, g = new Group(), m = std({ color: 0xc3c8ca, roughness: .36, metalness: .85 }), pitch = tall ? .105 : .15, [c0, c1] = tall ? [x1 - .92, x1 - .16] : [.3, 1.02]; scene.add(g); if (tall) { g.position.set(x0, Y, Z); g.rotation.z = -Math.PI / 2; } else g.position.set(X, FOOT, Z);
    const [a0, a1] = tall ? [c0 - x0, c1 - x0] : [c0, c1];
    for (const [lo, hi] of [[0, a0], [a1, LONG]]) { put(g, new CylinderGeometry(R, R, hi - lo, 72), m, 0, (lo + hi) / 2, 0); const n = Math.round((hi - lo) / pitch * 40), pts = Array.from({ length: n + 1 }, (_, i) => new Vector3(Math.cos(i / 40 * Math.PI * 2) * R, lo + i / 40 * pitch, Math.sin(i / 40 * Math.PI * 2) * R)).filter((p) => p.y <= hi), path = new CurvePath(); for (let i = 0; i < pts.length - 1; i++) path.add(new LineCurve3(pts[i], pts[i + 1])); if (pts.length > 2) put(g, new TubeGeometry(path, pts.length * 2, tall ? .003 : .0042, 5, false), m); }
    put(g, new CylinderGeometry(R * .97, R * .97, a1 - a0, 72), gloss({ color: 0x465054, roughness: .3, clearcoat: 1, clearcoatRoughness: .08 }), 0, (a0 + a1) / 2, 0);
    for (const y of [a0, a1, ...(tall ? [2.6, 1.2] : [2.4]), tall ? LONG - .016 : .016]) put(g, new CylinderGeometry(R + .008, R + .008, tall ? .028 : .036, 72), M.steel, 0, y, 0); movers.duct = { o: [g] };
    if (tall) surface('air', scene, c1 - c0 - .03, R * 2, [(c0 + c1) / 2, Y, Z]); else surface('air', scene, R * 2, c1 - c0 - .04, [X, FOOT + (c0 + c1) / 2, Z]);
    // the box: insulated casing, controller with a screen, grille
    const w = tall ? .4 : .5, h = tall ? .3 : .42, d = tall ? .28 : .5, bx = tall ? x1 + w / 2 : X, by = tall ? Y - h / 2 : FOOT - h, bz = WALL + .02 + d / 2, front = bz + d / 2, k = tall ? .8 : 1; box(scene, w, h, d, bx, by, bz, m, .006);
    for (const e of [-1, 1]) { box(scene, .014, h + .008, .014, bx + e * (w / 2 - .005), by - .004, front - .005, M.steel, .003); box(scene, w, .014, .014, bx, by + (e > 0 ? h - .011 : -.003), front - .005, M.steel, .003); if (tall) box(scene, .02, .02, .04, bx + e * w * .35, by + h, WALL + .02, M.steel, .003); else for (const q of [-1, 1]) box(scene, .05, by, .05, bx + e * (w / 2 - .05), 0, bz + q * (d / 2 - .05), M.black, .004); }
    const sw = .25 * k, sh = .125 * k, sx = bx - w / 2 + sw / 2 + .035 * k, sy = by + h - sh / 2 - .045 * k; box(scene, sw + .024, sh + .024, .03, sx, sy - sh / 2 - .012, front + .015, M.black, .006); surface('vav', scene, sw, sh, [sx, sy, front + .031]);
    { const kx = bx + w / 2 - .075 * k; disc(scene, .038 * k, .03, kx, sy, front + .012, M.orange); disc(scene, .012 * k, .012, kx, sy, front + .032, M.steel); }
    const gw = w - .07 * k, gh = h - sh - .13 * k, gy = by + .03 * k + gh / 2; box(scene, gw + .02, gh + .02, .012, bx, gy - gh / 2 - .01, front + .002, M.steel, .003); box(scene, gw, gh, .004, bx, gy - gh / 2, front + .008, M.black, .001); for (let i = 0, n = 8; i < n; i++) { const o = box(scene, gw, .004, .02 * k, bx, gy - gh / 2 + (i + .5) * gh / n, front + .014, m, .001); o.rotation.x = .5; } surface('grille', scene, gw, gh, [bx, gy, front + .03]);
    const hit = new Mesh(new BoxGeometry(...(tall ? [2.15, h, .2] : [w, 3.1, .3])), new MeshBasicMaterial({ visible: false })); hit.position.set(...(tall ? [-.21, Y, Z] : [X, 1.55, Z])); scene.add(hit); list.push({ id: 'duct', name: 'Duct sizer', hit, anchor: tall ? new Vector3(-.9, Y, Z + R) : new Vector3(X, .0, front + .04) }); }

  await Promise.all(jobs); await new Promise((d) => setTimeout(d, 500));

  // ---- camera: the frame the page is designed around ----
  const W0 = tall ? 390 : 1440, H0 = tall ? 844 : 900, HEAD = tall ? 118 : 140, at = new Vector3(), v = new Vector3();
  const bounds = tall ? new Box3(new Vector3(-1.3, .05, -.45), new Vector3(.86, 3.36, BD / 2)) : new Box3(new Vector3(-1.98, .1, -.4), new Vector3(2.5, 2.3, .4)), dir = new Vector3(tall ? .05 : .1, tall ? .17 : .3, 1).normalize(); cam.aspect = W0 / H0; cam.updateProjectionMatrix();
  { const c = cam.clone(), k = Math.tan(cam.fov * Math.PI / 360), a = bounds.getCenter(new Vector3()), r = new Vector3(), u = new Vector3(), head = HEAD / H0 * 2, hy = (2 - head) / 2 * .95; let d = 24;
    for (let i = 0; i < 10; i++) { c.position.copy(a).addScaledVector(dir, d); c.lookAt(a); c.updateMatrixWorld(); const b = new Box3(); for (let n = 0; n < 8; n++) b.expandByPoint(v.set(n & 1 ? bounds.max.x : bounds.min.x, n & 2 ? bounds.max.y : bounds.min.y, n & 4 ? bounds.max.z : bounds.min.z).project(c)); r.setFromMatrixColumn(c.matrixWorld, 0); u.setFromMatrixColumn(c.matrixWorld, 1); a.addScaledVector(r, (b.min.x + b.max.x) / 2 * d * k * c.aspect).addScaledVector(u, ((b.min.y + b.max.y) / 2 + head / 2 - .02) * d * k); d *= Math.max((b.max.x - b.min.x) / 2 / .93, (b.max.y - b.min.y) / 2 / hy); }
    at.copy(a); cam.position.copy(a).addScaledVector(dir, d); cam.lookAt(at); cam.updateMatrixWorld(); }
  scene.updateMatrixWorld(true);

  // ---- what the page needs to know, in design pixels ----
  const px = (p) => { v.copy(p).project(cam); return [(v.x + 1) / 2 * W0, (1 - v.y) / 2 * H0]; }, two = (n) => Math.round(n * 100) / 100;
  const rect = (objs) => { const b = [1e9, 1e9, -1e9, -1e9]; for (const o of objs) o.traverse((m) => { if (!m.isMesh) return; const g = m.geometry; g.computeBoundingBox(); const each = m.isInstancedMesh ? Array.from({ length: m.count }, (_, i) => { const q = new Matrix4(); m.getMatrixAt(i, q); return q.premultiply(m.matrixWorld); }) : [m.matrixWorld]; for (const q of each) for (let n = 0; n < 8; n++) { const [x, y] = px(new Vector3(n & 1 ? g.boundingBox.max.x : g.boundingBox.min.x, n & 2 ? g.boundingBox.max.y : g.boundingBox.min.y, n & 4 ? g.boundingBox.max.z : g.boundingBox.min.z).applyMatrix4(q)); b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y); } }); return b.map(two); };
  const info = { w: W0, h: H0, head: HEAD, items: list.map((o) => ({ id: o.id, name: o.name, box: rect([o.hit]), tag: px(o.anchor).map(two) })), extras: hits.map((o) => ({ id: o.id, name: o.name, box: rect([o.hit]) })), quads: {}, movers: {} };
  for (const [id, { o, w, h }] of Object.entries(surfaces)) info.quads[id] = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([a, b]) => px(new Vector3(a * w / 2, b * h / 2, 0).applyMatrix4(o.matrixWorld)).map(two));
  for (const [id, m] of Object.entries(movers)) info.movers[id] = { box: rect(m.o), pin: m.pin && px(m.pin).map(two) };
  { const o = movers.carriage.o[0], a = px(new Vector3().applyMatrix4(o.matrixWorld)), b = px(new Vector3(0, 0, .3).applyMatrix4(o.matrixWorld)); info.movers.carriage.step = [b[0] - a[0], b[1] - a[1]].map(two); }

  // ---- light ----
  function light(night, on) {
    glass.map = views[night ? 1 : 0]; glass.color.setScalar(night ? .95 : 1); scene.environmentIntensity = night ? (on ? .17 : .21) : on ? .5 : .46; day.intensity = night ? .16 : 2.6; day.color.set(night ? 0x8ea6ff : 0xfff0dc); lamp.intensity = on ? (night ? 11 : 9) * L.k : 0; bounce.intensity = on ? (night ? .6 : .25) : 0; bulb.color.set(on ? 0xffe9c4 : 0x8a8478);
    day.shadow.mapSize.setScalar(6144);
  }
  // ---- pictures ----
  const all = Object.values(movers).flatMap((m) => m.o), white = new MeshBasicMaterial({ color: 0xffffff, side: DoubleSide, toneMapped: false }), dark = new MeshBasicMaterial({ color: 0, side: DoubleSide, toneMapped: false });
  const quadCam = new OrthographicCamera(-1, 1, 1, -1, 0, 1), flat = (o) => { const m = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { t: { value: null }, k: { value: 1 } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'varying vec2 u; uniform sampler2D t; uniform float k; void main(){ gl_FragColor = vec4(texture2D(t, u).rgb, k); }', ...o })), s = new Scene(); m.frustumCulled = false; s.add(m); return [s, m.material.uniforms]; };
  const [addScene, addU] = flat({ transparent: true, blending: CustomBlending, blendSrc: SrcAlphaFactor, blendDst: OneMinusSrcAlphaFactor, blendSrcAlpha: OneFactor, blendDstAlpha: OneMinusSrcAlphaFactor }), [showScene, showU] = flat({}), halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
  // x, y, w, h in design pixels; only: the movers to show; mask: white where that mover is seen
  function shot({ x, y, w, h, scale, samples, only = [], mask = false }) {
    all.forEach((o) => { o.visible = false; }); only.forEach((id) => movers[id].o.forEach((o) => { o.visible = true; })); const W = Math.round(w * scale), H = Math.round(h * scale), kept = [], sky = scene.background;
    renderer.setSize(W, H, false); renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = !mask;
    if (mask) { scene.background = new Color(0); const mine = new Set(); only.forEach((id) => movers[id].o.forEach((o) => o.traverse((m) => mine.add(m)))); scene.traverse((m) => { if (!m.isMesh || m.material.visible === false) return; kept.push([m, m.material]); m.material = mine.has(m) ? white : dark; }); }
    let post = null; if (!mask) { post = new EffectComposer(renderer, new WebGLRenderTarget(W, H, { type: HalfFloatType, samples: 4 })); post.setPixelRatio(1); const ao = new N8AOPass(scene, cam, W, H); Object.assign(ao.configuration, { aoRadius: .16, distanceFalloff: .6, intensity: 3, gammaCorrection: false }); ao.setQualityMode('High'); post.addPass(ao); post.addPass(new OutputPass()); post.setSize(W, H); }
    const sum = new WebGLRenderTarget(W, H, { type: HalfFloatType, depthBuffer: false }), copy = new FramebufferTexture(W, H);
    for (let n = 0; n < samples; n++) { cam.setViewOffset(W0 * scale, H0 * scale, x * scale + halton(n + 1, 2) - .5, y * scale + halton(n + 1, 3) - .5, W, H); if (post) post.render(); else { renderer.setRenderTarget(null); renderer.render(scene, cam); } renderer.setRenderTarget(null); renderer.copyFramebufferToTexture(copy); renderer.autoClear = false; addU.t.value = copy; addU.k.value = 1 / (n + 1); renderer.setRenderTarget(sum); renderer.render(addScene, quadCam); renderer.setRenderTarget(null); renderer.autoClear = true; }
    showU.t.value = sum.texture; renderer.render(showScene, quadCam); const url = renderer.domElement.toDataURL('image/png'); cam.clearViewOffset(); sum.dispose(); copy.dispose(); post?.dispose(); kept.forEach(([m, k]) => { m.material = k; }); scene.background = sky; return url;
  }
  return { info, light, shot };
}
