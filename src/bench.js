// Workbench: each object on it opens a part of the site.
// Scanned props and wood are CC0 from Poly Haven; see bench/CREDITS.txt.
import { WebGLRenderer, WebGLRenderTarget, HalfFloatType, Scene, Color, PerspectiveCamera, HemisphereLight, DirectionalLight, SpotLight, PointLight, Group, Mesh, InstancedMesh, BoxGeometry, CylinderGeometry, SphereGeometry, TorusGeometry, CircleGeometry, RingGeometry, PlaneGeometry, LatheGeometry, TubeGeometry, ExtrudeGeometry, Shape, Path, SplineCurve, CurvePath, LineCurve3, QuadraticBezierCurve3, BufferGeometry, BufferAttribute, MeshStandardMaterial, MeshPhysicalMaterial, MeshBasicMaterial, CanvasTexture, TextureLoader, RepeatWrapping, EquirectangularReflectionMapping, SRGBColorSpace, NeutralToneMapping, PCFShadowMap, Matrix4, Vector2, Vector3, Box3, Raycaster, DoubleSide, FramebufferTexture, OrthographicCamera, ShaderMaterial, CustomBlending, OneFactor, OneMinusSrcAlphaFactor, SrcAlphaFactor } from 'three';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { EXRLoader } from 'three/examples/jsm/loaders/EXRLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

const version = new URL(import.meta.url).search;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

export async function start(open) {
  // The chalkboard, dial and card are drawn with the site's fonts, so have them first
  await Promise.race([Promise.all(['600 20px "Barlow Condensed"', '400 20px Barlow'].map((f) => document.fonts.load(f))), new Promise((r) => setTimeout(r, 3000))]).catch(() => {});
  const host = document.querySelector('#bench'), tags = host.querySelector('.world-tags'), tall = innerWidth / innerHeight < .85;
  const renderer = new WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); renderer.toneMapping = NeutralToneMapping; renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFShadowMap;
  const scene = new Scene(), cam = new PerspectiveCamera(28, 1, .1, 40), spin = [], list = [], extras = [], moving = new Set();

  // ---- materials ----
  const images = new TextureLoader(), sharp = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const tex = (name, sx, sy = sx, turn = 0, colour = true) => { const t = images.load('bench/' + name + '.webp'); t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(sx, sy); t.rotation = turn; t.anisotropy = sharp; if (colour) t.colorSpace = SRGBColorSpace; return t; };
  const std = (o) => new MeshStandardMaterial(o), gloss = (o) => new MeshPhysicalMaterial({ clearcoat: 1, clearcoatRoughness: .12, ...o });
  const M = {
    top: std({ map: tex('bench-dif', 1), normalMap: tex('bench-nor', 1, 1, 0, false), color: 0xd2b48a, roughness: .62, envMapIntensity: .55 }),
    frame: std({ map: tex('oak-dif', 1.1, 1.1, Math.PI / 2), color: 0x7c6248, roughness: .68, envMapIntensity: .6 }),
    wall: std({ normalMap: tex('wall-nor', 1, 1, 0, false), color: 0x7fa391, roughness: .95, envMapIntensity: .9 }), planks: std({ map: tex('bench-dif', 1), normalMap: tex('bench-nor', 1, 1, 0, false), color: 0x8f7a68, roughness: .7, envMapIntensity: .5 }), trim: std({ color: 0xe9e1d0, roughness: .6 }),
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
  const tube = (g, pts, r, m, bend = r * 3) => {
    const v = pts.map((p) => new Vector3(...p)), path = new CurvePath(); let a = v[0];
    for (let i = 1; i < v.length; i++) { const last = i === v.length - 1, end = last ? v[i] : v[i].clone().lerp(v[i - 1], Math.min(.5, bend / v[i].distanceTo(v[i - 1]))); path.add(new LineCurve3(a, end)); if (!last) { a = v[i].clone().lerp(v[i + 1], Math.min(.5, bend / v[i].distanceTo(v[i + 1]))); path.add(new QuadraticBezierCurve3(end, v[i], a)); } }
    return put(g, new TubeGeometry(path, pts.length * 14, r, 14), m);
  };
  const canvas = (w, h, paint) => { const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d'), w, h); const t = new CanvasTexture(c); t.anisotropy = sharp; return t; };
  const coloured = (t) => { t.colorSpace = SRGBColorSpace; return t; };

  // ---- scanned props ----
  const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), jobs = [];
  // Loads a prop, turns it, then rests it on the point given
  const prop = (g, name, [x, y, z], { s = 1, turn = [0, 0, 0], middle = false, then } = {}) => {
    const job = gltf.loadAsync('bench/' + name + '.glb').then(({ scene: m }) => {
      const o = new Group(); o.add(m); m.rotation.set(...turn); m.scale.setScalar(s); m.traverse((k) => { if (k.isMesh) { k.castShadow = !k.material.transparent; k.receiveShadow = true; for (const t of [k.material.map, k.material.normalMap]) if (t) t.anisotropy = sharp; } });
      o.updateMatrixWorld(true); const b = new Box3().setFromObject(o, true), c = b.getCenter(new Vector3()); m.position.set(-c.x, middle ? -c.y : -b.min.y, -c.z); o.position.set(x, y, z); g.add(o); then?.(o, m);
    }).catch((e) => console.warn('Missing prop', name, e.message));
    jobs.push(job); return job;
  };

  let day, dirty = true;
  // ---- room and bench ----
  const TOP = .9, BW = tall ? 1.6 : 2.75, BD = .86, WALL = -.47;
  scene.background = new Color(0x2a2622);
  const wall = new PlaneGeometry(9, 5); { const u = wall.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 6, u.getY(i) * 3.4); } put(scene, wall, M.wall, 0, 2.5, WALL).castShadow = false;
  const ground = new PlaneGeometry(9, 5); { const u = ground.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 9, u.getY(i) * 5); } const floor = put(scene, ground, M.planks, 0, 0, 2); floor.rotation.x = -Math.PI / 2; box(scene, 9, .13, .018, 0, 0, WALL + .009, M.trim);
  box(scene, BW, .055, BD, 0, TOP - .055, 0, M.top, .007); box(scene, BW - .16, .11, .035, 0, TOP - .165, BD / 2 - .07, M.frame); box(scene, BW - .16, .11, .035, 0, TOP - .165, -BD / 2 + .07, M.frame);
  for (const x of [-1, 1]) { for (const z of [-1, 1]) box(scene, .085, TOP - .055, .085, x * (BW / 2 - .1), 0, z * (BD / 2 - .1), M.frame, .006); box(scene, .035, .08, BD - .28, x * (BW / 2 - .1), .2, 0, M.frame); }
  box(scene, BW - .12, .028, BD - .16, 0, .28, 0, M.frame);
  prop(scene, 'metal_tool_chest', [tall ? -.36 : -.72, .308, .02], { s: .8, turn: [0, .06, 0] });
  prop(scene, 'wooden_crate_01', [tall ? .37 : .38, .308, 0], { s: .78, turn: [0, -.1, 0] });
  if (!tall) prop(scene, 'wooden_crate_01', [.98, .308, -.02], { s: .55, turn: [0, .25, 0] });

  // Pegboard, with real tools on hooks
  const PW = tall ? 1.6 : 2.15, PH = .72, PY = tall ? 2.36 : 1.92, PX = tall ? 0 : -.02, holes = (bg, dot) => (c, w, h) => { c.fillStyle = bg; c.fillRect(0, 0, w, h); c.fillStyle = dot; const n = Math.round(PW / .036), s = w / n; for (let i = 0; i < n; i++) for (let j = 0; j < h / s; j++) { c.beginPath(); c.arc((i + .5) * s, (j + .5) * s, s * .13, 0, 7); c.fill(); } };
  const PC = [2048, Math.round(2048 * PH / PW)]; const pegs = put(scene, new PlaneGeometry(PW, PH), std({ map: coloured(canvas(...PC, holes('#b48a5c', '#1f150d'))), bumpMap: canvas(...PC, holes('#fff', '#000')), bumpScale: 1.5, roughness: .72 }), PX, PY, WALL + .031); pegs.castShadow = false;
  for (const [w, h, x, y] of [[PW + .06, .035, 0, PH / 2], [PW + .06, .035, 0, -PH / 2 - .035], [.035, PH, -PW / 2 - .0175, -PH / 2], [.035, PH, PW / 2 + .0175, -PH / 2]]) box(scene, w, h, .045, PX + x, PY + y, WALL + .0225, M.frame);
  const TZ = WALL + .062, H = Math.PI / 2;
  const extra = (id, name, parent, [x, y, z], [w, h, d], act) => { const hit = new Mesh(new BoxGeometry(w, h, d), new MeshBasicMaterial({ visible: false })); hit.position.set(x, y, z); parent.add(hit); const o = { id, name, hit, act: () => act(o) }; extras.push(o); return o; };
  const swing = (g, size = .32) => { if (still) return; let t = 0; const f = (dt) => { t += dt; g.rotation.z = size * Math.exp(-t * 1.6) * Math.sin(t * 7.5); if (t > 3.4) { g.rotation.z = 0; moving.delete(f); } }; moving.add(f); };
  const hang = (name, x, hook, size, o, title, text) => {
    const g = new Group(); g.position.set(PX + x, PY + .2, TZ); scene.add(g); prop(g, name, [0, -hook, 0], { middle: true, ...o });
    tube(scene, [[PX + x, PY + .2, WALL + .03], [PX + x, PY + .2, TZ + .02], [PX + x, PY + .22, TZ + .024]], .0028, M.chrome);
    extra('tool-' + title.toLowerCase().replace(/\W+/g, '-'), title, g, [0, -hook, .02], size, (e) => { swing(g); note(e, title, text); });
  };
  const w = tall ? .9 : 1;
  hang('cross_pein_hammer', tall ? -.68 : -.94, .19, [.15, .46, .08], { s: 1.4 * w }, 'Machining', 'Took the George Brown College machining course in 2024.');
  hang('combination_wrench', tall ? -.51 : -.75, .2, [.11, .5, .08], { s: 1.4 * w, turn: [-H, 0, 0] }, 'SolidWorks', 'Certified SOLIDWORKS CAD Design Associate (CSWA). The CNC router on this bench was designed in it.');
  hang('adjustable_wrench', tall ? -.33 : -.55, .15, [.12, .38, .08], { s: 1.4 * w }, 'AutoCAD', 'Prepared and amended mechanical and electrical drawings for client submissions.');
  hang('pliers', tall ? -.16 : -.37, .12, [.12, .3, .08], { s: 1.5 * w, turn: [0, 0, Math.PI] }, 'Arduino', 'Built a working robot from scratch at MakeUofT, using Arduino and a range of sensors.');
  hang('flathead_screwdriver', tall ? 0 : -.2, .16, [.1, .4, .08], { s: 1.35 * w, turn: [Math.PI, 0, 0] }, 'Programming', 'Python and MATLAB. Also ran a weekly CS50 group for people from outside computer science.');
  hang('handsaw_wood', tall ? .22 : .17, tall ? .24 : .09, tall ? [.18, .58, .08] : [.62, .2, .08], tall ? { s: .8, turn: [-H, 0, -H] } : { s: .95, turn: [0, -H, 0] }, 'Teamwork', 'Leadership, project management and fundraising, with student design teams and clubs.');

  // Thermostat: changes the light in the room and the speed of the fan
  let degrees = 22, fanFor = 0; const TX = PX + (tall ? .45 : .66), dialFace = document.createElement('canvas'); dialFace.width = dialFace.height = 256;
  const faceTex = coloured(new CanvasTexture(dialFace)), paintDial = () => { const c = dialFace.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#f6f1e4'; c.fillRect(0, 0, 256, 256); c.fillStyle = '#1b1d1f'; c.textAlign = 'center'; c.font = '600 92px "Barlow Condensed", sans-serif'; c.fillText(degrees + '°', 134, 158); c.translate(128, 128); for (let i = 0; i <= 16; i++) { c.save(); c.rotate(-2.1 + i * .2625); c.fillStyle = 18 + i / 2 <= degrees ? '#d9571c' : '#b9b4a6'; c.fillRect(-3, -112, 6, i % 4 ? 18 : 28); c.restore(); } faceTex.needsUpdate = true; };
  paintDial(); disc(scene, .085, .022, TX, PY + .1, WALL + .043, M.brass); put(scene, new TorusGeometry(.078, .009, 14, 64), M.brass, TX, PY + .1, WALL + .055); put(scene, new CircleGeometry(.075, 48), std({ map: faceTex, roughness: .35 }), TX, PY + .1, WALL + .0555).castShadow = false; box(scene, .12, .035, .012, TX, PY - .05, WALL + .032, M.cream);
  const setTo = (d) => { degrees = Math.min(26, Math.max(18, degrees + d)); paintDial(); const k = (degrees - 22) / 4; day.color.setRGB(1 + Math.max(0, k) * .08, .94 - Math.abs(k) * .05, .86 - k * .2); fanFor = 5; dirty = true; };
  extra('thermostat', 'Thermostat', scene, [TX, PY + .08, WALL + .06], [.19, .24, .08], (e) => note(e, 'Thermostat', 'Turn it down and the fan on the bench works harder.', (box) => {
    const row = document.createElement('div'); row.className = 'row'; const out = document.createElement('output'), say = () => { out.textContent = degrees + ' °C'; };
    for (const [t, d, l] of [['−', -1, 'Cooler'], ['+', 1, 'Warmer']]) { const b = document.createElement('button'); b.textContent = t; b.setAttribute('aria-label', l); b.addEventListener('click', () => { setTo(d); say(); }); row.append(b); if (d < 0) row.append(out); } say(); box.append(row); fanFor = 5;
  }));

  // Contact card on a pin
  { const g = new Group(), cx = PX + (tall ? .66 : .9); g.position.set(cx, PY + .22, WALL + .045); scene.add(g); const face = put(g, new PlaneGeometry(tall ? .2 : .24, tall ? .27 : .32), std({ side: DoubleSide, roughness: .8, map: coloured(canvas(480, 640, (c, w, h) => { c.fillStyle = '#fbf6e8'; c.fillRect(0, 0, w, h); c.fillStyle = '#b83a0a'; c.fillRect(0, h - 90, w, 90); c.fillStyle = '#1b1d1f'; c.textAlign = 'center'; c.font = '600 128px "Barlow Condensed", sans-serif'; c.fillText('Say', w / 2, 230); c.fillText('hello', w / 2, 350); c.fillStyle = '#fff'; c.font = '600 54px "Barlow Condensed", sans-serif'; c.fillText('Ryu Lee', w / 2, h - 27); })) }), 0, tall ? -.12 : -.145, 0); face.rotation.x = -.03; put(g, new SphereGeometry(.013, 20, 14), M.enamel, 0, 0, .012);
    extra('contact-card', 'Contact', g, [0, -.14, .01], [.24, .34, .05], (e) => { swing(g, .16); note(e, 'Get in touch', 'LinkedIn is the best way to reach me about a role or a project.', (box) => { const a = document.createElement('a'); a.className = 'btn main'; a.href = 'https://www.linkedin.com/in/ryulee/'; a.textContent = 'Message me on LinkedIn'; box.append(a); }); }); }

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
    const f = new Group(); f.position.set(fx, fy, fz + .008); g.add(f); const bl = new Shape(); bl.moveTo(.008, -.008); bl.bezierCurveTo(.03, -.028, .06, -.03, .072, -.012); bl.quadraticCurveTo(.075, .008, .066, .02); bl.bezierCurveTo(.045, .012, .025, .012, .008, .01); const bg = new ExtrudeGeometry(bl, { depth: .0018, bevelEnabled: false, curveSegments: 12 }); for (let i = 0; i < 5; i++) { const h = new Group(); h.rotation.z = i * Math.PI * .4; f.add(h); put(h, bg, M.tin).rotation.x = .5; } disc(f, .014, .014, 0, 0, .003, M.black); spin.push([f, 7]);
    for (const r of [.024, .042, .06]) put(g, new TorusGeometry(r, .0011, 8, 48), M.chrome, fx, fy, fz + .022); for (let i = 0; i < 4; i++) { const w = put(g, new CylinderGeometry(.0012, .0012, .16, 8), M.chrome, fx, fy, fz + .0215); w.rotation.z = i * Math.PI / 4; }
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

  // Six plucked strings, made on the spot: a G chord
  let audio;
  function strum() {
    try {
      audio ??= new AudioContext(); audio.resume(); const out = audio.createGain(); out.gain.value = .22; out.connect(audio.destination);
      [98, 123.47, 146.83, 196, 246.94, 392].forEach((f, n) => {
        const rate = audio.sampleRate, len = Math.floor(rate * 2.6), b = audio.createBuffer(1, len, rate), d = b.getChannelData(0), N = Math.round(rate / f); let last = 0;
        for (let i = 0; i < N; i++) { last = .5 * last + .5 * (Math.random() * 2 - 1); d[i] = last; } for (let i = N; i < len; i++) d[i] = .4985 * (d[i - N] + d[i - N + 1]);
        const s = audio.createBufferSource(); s.buffer = b; s.connect(out); s.start(audio.currentTime + .02 + n * .045);
      });
    } catch { /* no sound available */ }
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
      gltf.loadAsync('bench/clipboard.glb').then(({ scene: m }) => { m.scale.setScalar(s); m.position.set(0, 0, -.159 * s); m.traverse((k) => { if (k.isMesh) k.castShadow = k.receiveShadow = true; }); b.add(m); });
    } },
    air: { name: 'Air system', h: .43, w: .64, build(g) { const t = new Group(); t.rotation.y = -.08; g.add(t); airModel(t); } },
    education: { name: 'Education', h: .3, w: .46, build(g) { prop(g, 'book_encyclopedia_set_01', [0, 0, 0], { s: .78, turn: [0, -.08, 0], then: (o) => cap(g, .185) }); } }
  };

  // The CNC router: the full CAD model
  let mover = () => {};
  async function cnc() {
    const r = await fetch('cnc-small.bin' + version); if (!r.ok) throw new Error('model ' + r.status);
    const buf = await r.arrayBuffer(), n = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), at = 4 + n;
    const wood = std({ map: tex('oak-dif', 1.1, 1.1, Math.PI / 2), color: 0xf2cc9c, roughness: .6, envMapIntensity: .7 }), plastic = (c) => std({ color: c, roughness: .42 });
    const ks = [std({ color: 0xcfd3d6, roughness: .36, metalness: .95 }), std({ color: 0x24272a, roughness: .42, metalness: .6 }), M.chrome, wood, plastic(0xd9521a), plastic(0x0f7d7b), M.rubber, std({ color: 0x4c5357, roughness: .4, metalness: .7 })];
    const geo = head.parts.map((p) => { const q = new Uint16Array(buf, at + p.v[0], p.v[1]), a = new Float32Array(q.length); for (let i = 0; i < q.length; i++) a[i] = p.lo[i % 3] + q[i] * p.s; let g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(a, 3)); g.setIndex(new BufferAttribute(new Uint16Array(buf, at + p.f[0], p.f[1]), 1)); g = toCreasedNormals(g, .6); if (p.k === 3) { const v = new Box3().setFromBufferAttribute(g.attributes.position).getSize(new Vector3()); g = grain(g, v.x, v.y, v.z); } return g; });
    const m = new Group(), key = [0, 1, 2, 3].map(() => { const o = new Group(); m.add(o); return o; }), sets = new Map();
    for (const [p, , k, , ...t] of head.inst) { const id = p + '|' + k; if (!sets.has(id)) sets.set(id, []); sets.get(id).push(new Matrix4().set(t[0], t[3], t[6], t[9], t[1], t[4], t[7], t[10], t[2], t[5], t[8], t[11], 0, 0, 0, 1)); }
    for (const [id, ms] of sets) { const [p, k] = id.split('|').map(Number), i = new InstancedMesh(geo[p], ks[head.parts[p].k], ms.length); ms.forEach((x, j) => i.setMatrixAt(j, x)); i.castShadow = i.receiveShadow = true; key[k].add(i); }
    mover = (t) => { const y = -.3 + .22 * Math.cos(t * .5), x = .12 + .4 * Math.sin(t * .8); key[1].position.x = key[2].position.x = key[3].position.x = y; key[2].position.z = key[3].position.z = x; }; mover(0);
    return m;
  }

  // ---- placing ----
  const SMALL = .84, S = TOP + .72, spots = tall ? { music: [-1.06, 0, .12], projects: [-.27, TOP, .06], experience: [.5, TOP, .0], about: [-.6, S, -.31], education: [.02, S, -.32], air: [.62, S, -.3] }
    : { music: [-1.7, 0, .02], about: [-1.12, TOP, -.02], projects: [-.46, TOP, .02], experience: [.2, TOP, .02], air: [.68, TOP, .04], education: [1.13, TOP, .0] };
  if (tall) { box(scene, 1.5, .03, .3, .0, S - .03, WALL + .16, M.top, .005); for (const x of [-.55, .55]) { box(scene, .025, .2, .02, x, S - .23, WALL + .012, M.black); tube(scene, [[x, S - .2, WALL + .015], [x, S - .035, WALL + .24]], .007, M.black); } }
  for (const [id, [x, y, z]] of Object.entries(spots)) {
    const d = things[id], g = new Group(), k = (id === 'music' ? 1.02 : SMALL) * (tall ? { air: .78, education: .85 }[id] || 1 : 1), W = d.w * k, Hh = d.h * k; g.position.set(x, y, z); g.scale.setScalar(k); scene.add(g); d.build(g);
    const spot = new Vector3(x + .05, y + Hh + .22, z + .42);
    const hit = new Mesh(new BoxGeometry(d.w, d.h, .4), new MeshBasicMaterial({ visible: false })); hit.position.y = d.h / 2; g.add(hit);
    const at = new Vector3(x, y + Hh * .47, z), r = Math.max(Hh * 1.2, W); list.push({ id, name: d.name, hit, spot, anchor: id === 'music' ? new Vector3(x, .02, z + .3) : new Vector3(x, y - .085, tall && y > TOP + .1 ? WALL + .32 : BD / 2), at, eye: (aspect) => at.clone().add(new Vector3(r * .3, r * .5, Math.max(r * 2.5, r * 2.6 / aspect))) });
  }
  // Loose items
  const lampAt = tall ? null : [-.04, TOP - .02, -.33];
  if (!tall) {
    prop(scene, 'desk_lamp_arm_01', lampAt, { s: .9, turn: [0, Math.PI - .55, 0] }); prop(scene, 'potted_plant_02', [1.1, TOP, -.29], { s: .54, turn: [0, 2.4, 0] });
    prop(scene, 'hand_plane_no4', [-1.0, TOP, .3], { s: .66, turn: [0, .3, 0] }); prop(scene, 'measuring_tape_01', [.03, TOP, .3], { s: .84, turn: [0, 1.1, 0] }); prop(scene, 'retro_multimeter', [.43, TOP, -.26], { s: .8, turn: [0, .15, 0] });
  }

  // ---- light: a workshop capture for reflections, daylight from the left, and the lamp ----
  jobs.push(new EXRLoader().loadAsync('bench/workshop.exr').then((t) => { t.mapping = EquirectangularReflectionMapping; scene.environment = t; scene.environmentIntensity = .5; scene.environmentRotation.y = 2.2; }).catch(() => scene.add(new HemisphereLight(0xffeeda, 0x5a4a3c, 1.6))));
  day = new DirectionalLight(0xfff0dc, 2.6); day.position.set(-2.6, 4.2, 3.4); day.target.position.set(0, 1, 0); day.castShadow = true; day.shadow.mapSize.setScalar(2048); day.shadow.radius = 5; day.shadow.normalBias = .008; day.shadow.bias = -.0002; Object.assign(day.shadow.camera, { left: -2.7, right: 2.7, top: 2.2, bottom: -1.8, near: .5, far: 9 }); scene.add(day, day.target);
  const lamp = new SpotLight(0xffc27d, tall ? 6 : 12, 4, .85, .7, 1.8); lamp.position.set(tall ? .1 : -.3, tall ? 2.9 : 1.66, tall ? .7 : -.02); lamp.target.position.set(tall ? 0 : -.42, TOP, .08); lamp.castShadow = true; lamp.shadow.mapSize.setScalar(1024); lamp.shadow.radius = 6; lamp.shadow.normalBias = .01; lamp.shadow.camera.near = .12; scene.add(lamp, lamp.target);

  // Lamp switch, and a chalkboard at the other end of the bench
  if (!tall) {
    let lit = true; extra('lamp', 'Lamp', scene, [-.1, TOP + .68, -.1], [.2, .24, .24], () => { lit = !lit; lamp.intensity = lit ? 12 : 0; scene.environmentIntensity = lit ? .5 : .42; shade(); dirty = true; });
    const lines = [['Heat in air', 'Q = ṁ cp ΔT', 'How much air a room needs'], ['Pump power', 'P = ρ g Q H / η', 'What the motor has to deliver'], ['Fan laws', 'P ∝ N³', 'Half the speed, an eighth of the power'], ['Pipe friction', 'h = f (L/D) V²/2g', 'Why pipe size matters']]; let at = 0;
    const c = document.createElement('canvas'); c.width = 768; c.height = 1080; const t = coloured(new CanvasTexture(c)); t.anisotropy = sharp;
    const write = () => { const x = c.getContext('2d'), [a, b, d] = lines[at]; x.clearRect(0, 0, 768, 1080); x.textAlign = 'center'; x.fillStyle = '#f3efe2'; x.font = '600 92px "Barlow Condensed", sans-serif'; x.fillText(a, 384, 210); x.fillRect(214, 246, 340, 5); let k = 128; do { x.font = `600 ${k -= 4}px "Barlow Condensed", sans-serif`; } while (x.measureText(b).width > 660); x.fillStyle = '#ffc27a'; x.fillText(b, 384, 520); x.fillStyle = '#d9d6ca'; x.font = '400 50px Barlow, sans-serif'; const words = d.split(' '); let row = '', y = 700; for (const q of words) { if (x.measureText(row + q).width > 620) { x.fillText(row, 384, y); row = ''; y += 66; } row += q + ' '; } x.fillText(row.trim(), 384, y); x.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 2600; i++) { x.globalAlpha = Math.random() * .5; x.fillRect(Math.random() * 768, Math.random() * 1080, 3, 3); } x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; t.needsUpdate = true; dirty = true; };
    const g = new Group(); g.position.set(1.86, 0, .06); g.rotation.y = -.2; g.scale.setScalar(.8); scene.add(g); prop(g, 'standing_chalkboard_01', [0, 0, 0]); const f = put(g, new PlaneGeometry(.72, 1.02), std({ map: t, transparent: true, roughness: .95 }), 0.0136, 0.8807, 0.1902); f.rotation.x = -0.2094; f.castShadow = false; write();
    extra('chalkboard', 'Chalkboard', g, [0, .75, .1], [.9, 1.5, .4], () => { at = (at + 1) % lines.length; write(); });
  }

  await Promise.all(jobs);

  // ---- finish ----
  const glow = new PointLight(0xffd9a8, 0, 1.5, 1.8); glow.position.set(0, -9, 0); scene.add(glow);
  day.shadow.autoUpdate = lamp.shadow.autoUpdate = false;
  const shade = (both = true) => { day.shadow.needsUpdate = true; if (both) lamp.shadow.needsUpdate = true; };

  // Soft dark patches where things touch, painted once in place of a shading pass every frame
  const patch = canvas(128, 128, (c) => { const g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(0,0,0,.8)'); g.addColorStop(.5, 'rgba(0,0,0,.5)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); });
  const patchMat = new MeshBasicMaterial({ map: patch, color: 0x140a04, transparent: true, opacity: .75, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const touch = (x, y, z, w, d) => { const m = new Mesh(new PlaneGeometry(w, d), patchMat); m.rotation.x = -Math.PI / 2; m.position.set(x, y + .003, z); scene.add(m); };
  scene.updateMatrixWorld(true); for (const o of list) { const b = new Box3().setFromObject(o.hit), c = b.getCenter(new Vector3()), z = b.getSize(new Vector3()); touch(c.x, b.min.y, c.z, z.x * 1.3, Math.max(.16, z.z * 1.35)); }
  if (!tall) touch(1.86, 0, .06, 1.05, .95);

  // Moving: one plain draw. At rest: many draws, each shifted by part of a pixel, averaged into one clean picture
  const REST = 16, quadCam = new OrthographicCamera(-1, 1, 1, -1, 0, 1), px = new Vector2(); let copy = null, sum = null, count = REST, slow = 0, frame = 0;
  const flat = (o) => { const m = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { t: { value: null }, k: { value: 1 } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'varying vec2 u; uniform sampler2D t; uniform float k; void main(){ gl_FragColor = vec4(texture2D(t, u).rgb, k); }', ...o })), s = new Scene(); m.frustumCulled = false; s.add(m); return [s, m.material.uniforms]; };
  const [addScene, addU] = flat({ transparent: true, blending: CustomBlending, blendSrc: SrcAlphaFactor, blendDst: OneMinusSrcAlphaFactor, blendSrcAlpha: OneFactor, blendDstAlpha: OneMinusSrcAlphaFactor }), [showScene, showU] = flat({});
  const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
  function settle() {
    renderer.getDrawingBufferSize(px);
    if (!sum || sum.width !== px.x || sum.height !== px.y) { sum?.dispose(); copy?.dispose(); sum = new WebGLRenderTarget(px.x, px.y, { type: HalfFloatType, depthBuffer: false }); copy = new FramebufferTexture(px.x, px.y); }
    const n = count++; cam.setViewOffset(px.x, px.y, halton(n + 1, 2) - .5, halton(n + 1, 3) - .5, px.x, px.y); renderer.render(scene, cam); cam.clearViewOffset(); renderer.copyFramebufferToTexture(copy);
    const auto = renderer.autoClear; renderer.autoClear = false; addU.t.value = copy; addU.k.value = 1 / (n + 1); renderer.setRenderTarget(sum); renderer.render(addScene, quadCam); renderer.setRenderTarget(null); showU.t.value = sum.texture; renderer.render(showScene, quadCam); renderer.autoClear = auto;
  }
  // Fewer pixels while a slow computer catches up
  const pace = (gap, busy) => { slow = busy && gap > 24 && gap < 1000 ? slow + 1 : Math.max(0, slow - 1); if (slow < 20) return; slow = 0; const now = renderer.getPixelRatio(); if (now > .8) { renderer.setPixelRatio(Math.max(.8, now - .25)); size(); } };

  for (const o of list) {
    const tag = o.tag = document.createElement('button'); tag.className = 'room-tag'; tag.dataset.to = o.id; tag.textContent = o.name; tags.append(tag);
    tag.addEventListener('click', () => { if (o.id === 'music') strum(); open(o.id); }); for (const [e, v] of [['pointerenter', 1], ['focus', 1], ['pointerleave', 0], ['blur', 0]]) tag.addEventListener(e, () => heat(v ? o : null));
  }
  for (const o of extras) {
    const tag = o.tag = document.createElement('button'), label = document.createElement('span'); tag.className = 'room-tag dot'; tag.dataset.extra = o.id; label.textContent = o.name; tag.append(label); tags.append(tag);
    o.hit.updateWorldMatrix(true, false); o.anchor = o.hit.getWorldPosition(new Vector3()); if (o.id === 'chalkboard') o.anchor.y = .22; if (o.id === 'chalkboard') o.anchor.z += .3; if (o.id.startsWith('tool-')) o.anchor.y = PY - (tall ? .3 : .29); if (o.id === 'thermostat') o.anchor.y = PY - .16; if (o.id === 'contact-card') o.anchor.y = PY - .29; if (o.id === 'lamp') o.anchor.y -= .13;
    tag.addEventListener('click', () => o.act()); for (const [e, v] of [['pointerenter', 1], ['focus', 1], ['pointerleave', 0], ['blur', 0]]) tag.addEventListener(e, () => heat(v ? o : null));
  }
  const card = document.createElement('div'); card.className = 'bench-note'; card.setAttribute('role', 'status'); card.hidden = true; host.append(card);
  function note(o, title, text, more) {
    card.replaceChildren(); const h = document.createElement('strong'), p = document.createElement('p'), x = document.createElement('button'); h.textContent = title; p.textContent = text; x.className = 'close'; x.textContent = '×'; x.setAttribute('aria-label', 'Close'); x.addEventListener('click', () => { hush(); o.tag.focus({ preventScroll: true }); }); card.append(h, x, p); more?.(card); card.hidden = false;
    const q = o.anchor.clone().project(cam), W = host.clientWidth, L = Math.min(W - card.offsetWidth - 12, Math.max(12, (q.x + 1) / 2 * W - card.offsetWidth * (q.x > 0 ? .92 : .5))); card.style.left = L + 'px'; card.style.top = Math.min(host.clientHeight - card.offsetHeight - 12, (1 - q.y) / 2 * host.clientHeight + 14) + 'px';
  }
  function hush() { card.hidden = true; }
  addEventListener('keydown', (e) => { if (e.key === 'Escape') hush(); });
  const bounds = tall ? new Box3(new Vector3(-1.3, .05, -.45), new Vector3(.86, 2.75, BD / 2)) : new Box3(new Vector3(-1.98, .1, -.4), new Vector3(2.22, 2.3, .4)), dir = new Vector3(tall ? .05 : .1, tall ? .17 : .3, 1), HEAD = tall ? 125 : 140, SWAY = .3, tick = (t) => mover(t);
  // ---- camera ----
  const el = renderer.domElement; host.prepend(el);
  const at = new Vector3(), eye = new Vector3(), v = new Vector3(), home = { at: new Vector3(), eye: new Vector3() }, sway = new Vector2(), aim = new Vector2();
  dir.normalize();
  function measure() {
    const c = cam.clone(), k = Math.tan(cam.fov * Math.PI / 360), a = bounds.getCenter(new Vector3()), r = new Vector3(), u = new Vector3(); let d = 24;
    // Room left for the title at the top of the screen
    const head = Math.min(.34, HEAD / host.clientHeight * 2), hy = (2 - head) / 2 * .95;
    for (let i = 0; i < 8; i++) {
      c.position.copy(a).addScaledVector(dir, d); c.lookAt(a); c.updateMatrixWorld(); const b = new Box3();
      for (let n = 0; n < 8; n++) b.expandByPoint(v.set(n & 1 ? bounds.max.x : bounds.min.x, n & 2 ? bounds.max.y : bounds.min.y, n & 4 ? bounds.max.z : bounds.min.z).project(c));
      r.setFromMatrixColumn(c.matrixWorld, 0); u.setFromMatrixColumn(c.matrixWorld, 1);
      a.addScaledVector(r, (b.min.x + b.max.x) / 2 * d * k * c.aspect).addScaledVector(u, ((b.min.y + b.max.y) / 2 + head / 2 - .02) * d * k); d *= Math.max((b.max.x - b.min.x) / 2 / .93, (b.max.y - b.min.y) / 2 / hy);
    }
    home.at.copy(a); home.eye.copy(a).addScaledVector(dir, d);
  }
  let where = '', running = false, raf = 0, clock = 0, then = 0, hot = null, busy = false;
  function size() { if (!host.clientWidth) return; renderer.setSize(host.clientWidth, host.clientHeight); cam.aspect = host.clientWidth / host.clientHeight; cam.updateProjectionMatrix(); measure(); if (!where) { at.copy(home.at); eye.copy(home.eye); } dirty = true; }
  function draw() {
    cam.position.copy(eye); if (!where) { cam.position.x += sway.x * SWAY; cam.position.y -= sway.y * SWAY / 2; } cam.lookAt(at); cam.updateMatrixWorld();
    const w = host.clientWidth, h = host.clientHeight;
    [...list, ...extras].forEach((o) => { v.copy(o.anchor).project(cam); o.tag.style.transform = `translate(${((v.x + 1) / 2 * w).toFixed(1)}px,${((1 - v.y) / 2 * h).toFixed(1)}px) translate(-50%,-112%)`; });
    renderer.render(scene, cam);
  }
  function loop(now) {
    raf = requestAnimationFrame(loop); const gap = now - then, dt = Math.min(.05, gap / 1000); then = now; pace(gap, busy);
    // The CNC and fan run only while pointed at, so an idle bench costs nothing
    const live = !still && (hot?.id === 'projects' || hot?.id === 'air'); if (live) { clock += dt; if (hot.id === 'air') spin.forEach(([o, s]) => { o.rotation.z -= s * dt; }); else tick(clock); if (hot.id === 'projects' && frame++ % 2 === 0) shade(); dirty = true; }
    if (moving.size) { moving.forEach((f) => f(dt)); shade(false); dirty = true; }
    if (!still && fanFor > 0 && !live) { fanFor -= dt; spin.forEach(([o, s]) => { o.rotation.z -= s * dt * (1 + (26 - degrees) * .45) * Math.min(1, fanFor); }); dirty = true; }
    if (!still && sway.distanceTo(aim) > .002) { sway.lerp(aim, 1 - Math.exp(-dt * 6)); dirty = true; }
    { const to = hot?.spot, here = to && glow.position.distanceToSquared(to) < 1e-6, want = here ? .8 : 0; if (to && !here && glow.intensity < .04) glow.position.copy(to); else if (Math.abs(want - glow.intensity) > .01) { glow.intensity += (want - glow.intensity) * (1 - Math.exp(-dt * (want ? 9 : 16))); dirty = true; } }
    busy = dirty; if (dirty) { dirty = false; count = 0; draw(); } else if (count < REST) settle();
  }
  function heat(o) { if (hot === o) return; hot = o; list.forEach((x) => x.tag.classList.toggle('hot', x === o)); extras.forEach((x) => x.tag.classList.toggle('hot', x === o)); el.style.cursor = o ? 'pointer' : ''; }
  function fly(id) {
    hush(); where = id; host.classList.toggle('flying', !!id); play(); heat(id ? list.find((o) => o.id === id) : null);
    const o = list.find((x) => x.id === id), a0 = at.clone(), e0 = eye.clone(), a1 = home.at.clone(), e1 = home.eye.clone();
    if (o) { a1.copy(o.at); e1.copy(o.eye(cam.aspect)); }
    const t0 = performance.now(), len = still ? 0 : 950;
    return new Promise((done) => { (function step() { const k = len ? Math.min(1, (performance.now() - t0) / len) : 1, s = k * k * k * (k * (k * 6 - 15) + 10); at.lerpVectors(a0, a1, s); eye.lerpVectors(e0, e1, s); dirty = true; if (where !== id) return done(); if (k < 1) requestAnimationFrame(step); else done(); })(); });
  }
  function play() { if (running) return; running = true; then = performance.now(); dirty = true; raf = requestAnimationFrame(loop); }
  function pause() { if (running && host.clientWidth) { draw(); count = 0; } running = false; cancelAnimationFrame(raf); }

  const ray = new Raycaster(), p2 = new Vector2(), under = (e) => { p2.set(e.clientX / host.clientWidth * 2 - 1, 1 - e.clientY / host.clientHeight * 2); ray.setFromCamera(p2, cam); const all = [...list, ...extras], h = ray.intersectObjects(all.map((o) => o.hit))[0]; return h && all.find((o) => o.hit === h.object); };
  el.addEventListener('pointermove', (e) => { if (where || e.pointerType === 'touch') return; aim.copy(p2.set(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1)); heat(under(e) || null); });
  el.addEventListener('pointerleave', (e) => { if (!where && !e.relatedTarget?.closest?.('.room-tag')) heat(null); });
  el.addEventListener('click', (e) => { const o = !where && under(e); if (!o || !o.act) hush(); if (o?.act) o.act(); else if (o) { if (o.id === 'music') strum(); open(o.id); } });
  new ResizeObserver(size).observe(host); size(); tick(1.4);  draw(); shade(); draw(); window.benchCost = () => { renderer.info.autoReset = false; renderer.info.reset(); draw(); const i = renderer.info.render; return [i.calls, Math.round(i.triangles)]; }; host.classList.add('ready');
  return { fly, play, pause };
}
