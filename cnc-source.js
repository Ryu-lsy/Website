// Interactive 3D CNC router. Built into cnc.js with: npx esbuild cnc-source.js --bundle --minify --outfile=cnc.js
import { WebGLRenderer, Scene, PerspectiveCamera, DirectionalLight, BufferGeometry, BufferAttribute, InstancedMesh, Mesh, MeshStandardMaterial, MeshBasicMaterial, TorusGeometry, CircleGeometry, BoxGeometry, Points, PointsMaterial, LineBasicMaterial, LineDashedMaterial, LineSegments, Line, Group, Matrix4, Vector2, Vector3, Box3, Color, PlaneGeometry, CylinderGeometry, CanvasTexture, SRGBColorSpace, ACESFilmicToneMapping, PMREMGenerator, PCFShadowMap, Raycaster, Plane } from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// The page adds ?v= to this script, and the model uses the same version, so the two always match.
const version = new URL(document.currentScript.src).search;
const $ = (s) => document.querySelector(s);
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
// Balloon numbers follow the bill of materials on the assembly drawing. `move` is in metres.
const groups = [
  { item: 1, move: [.45, -.06, .12] }, { item: 2, move: [0, -.12, 0] }, { item: 3, move: [0, 0, -.32] },
  { item: 3, move: [0, 0, .32] }, { item: 4, move: [-.1, .34, 0] }, { item: 5, move: [.45, .4, .12] }
];
// Colour, metalness and roughness for each kind of part
const kinds = [
  [0xc3c8ca, .85, .38], [0x25282a, .5, .45], [0xe4e7e8, 1, .2], [0xc79a62, 0, .7],
  [0xe2571e, .1, .45], [0x12807f, .15, .4], [0x17191a, 0, .75], [0x4c5357, .7, .42],
  [0x101112, 0, .8]
];
const TOP = .0861, TIP = { x: .567, z: -.191 };        // table surface, and cutter position at the home corner
const LIM = { x: [-.38, .62], y: [0, .58], z: [-.006, .11] };

async function start() {
  const box = $('#cnc-view'), slider = $('#cnc-explode');
  const res = await fetch('cnc.bin' + version);
  if (!res.ok) throw new Error('model ' + res.status);
  const buf = await res.arrayBuffer();
  const n = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), base = 4 + n;
  const arr = ([o, c]) => new Uint16Array(buf, base + o, c);

  const renderer = new WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFShadowMap;
  const scene = new Scene(), cam = new PerspectiveCamera(26, 1, .05, 30);
  const env = new PMREMGenerator(renderer).fromScene(new RoomEnvironment(), .04).texture;
  const sun = new DirectionalLight(0xfff1e0, 2.6); sun.position.set(1.4, 2.6, 1.3); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .003; sun.shadow.radius = 3;
  Object.assign(sun.shadow.camera, { left: -1.4, right: 1.4, top: 1.4, bottom: -1.4, near: .5, far: 6 }); scene.add(sun);
  const rim = new DirectionalLight(0xffc49a, .7); rim.position.set(-2.2, 1.1, -1.6); scene.add(rim);

  // Display plinth, marked out in 100 mm squares
  const plinth = new Group(), pc = document.createElement('canvas'), pg = pc.getContext('2d'); pc.width = pc.height = 2048; scene.add(plinth);
  pg.fillStyle = '#2b2f31'; pg.fillRect(0, 0, 2048, 2048);
  for (let i = -11; i <= 11; i++) { const q = 1024 + i * 1024 / 1.05 * .1; pg.strokeStyle = i % 5 ? 'rgba(255,255,255,.07)' : 'rgba(255,255,255,.17)'; pg.lineWidth = i % 5 ? 2 : 3; pg.beginPath(); pg.moveTo(q, 0); pg.lineTo(q, 2048); pg.moveTo(0, q); pg.lineTo(2048, q); pg.stroke(); }
  const ptx = new CanvasTexture(pc); ptx.colorSpace = SRGBColorSpace; ptx.anisotropy = 8;
  const disc = new Mesh(new CircleGeometry(1.05, 96), new MeshStandardMaterial({ map: ptx, roughness: .8, metalness: 0, envMap: env, envMapIntensity: .5 })); disc.rotation.x = -Math.PI / 2; disc.receiveShadow = true;
  const side = new Mesh(new CylinderGeometry(1.05, 1.07, .05, 96, 1, true), new MeshStandardMaterial({ color: 0x1a1c1e, roughness: .4, metalness: .6, envMap: env })); side.position.y = -.025;
  const glow = new Mesh(new TorusGeometry(1.052, .0035, 8, 160), new MeshBasicMaterial({ color: 0xff8a45, toneMapped: false })); glow.rotation.x = Math.PI / 2; glow.position.y = -.012;
  plinth.add(disc, side, glow); plinth.position.set(.06, 0, -.06);

  const geo = head.parts.map((p) => {
    const q = arr(p.v), pos = new Float32Array(q.length);
    for (let i = 0; i < q.length; i++) pos[i] = p.lo[i % 3] + q[i] * p.s;
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(pos, 3)); g.setIndex(new BufferAttribute(arr(p.f), 1));
    return { mesh: toCreasedNormals(g, .6), pos, e: arr(p.e), k: p.k };
  });

  // Turning parts: 1 drive pulley, 2 idlers, 3 Y ball screws and couplers, 4 Z screw and coupler
  const rotors = [];
  function rotor(sub, g, pi, sp, m) {
    const mesh = new Mesh(geo[pi].mesh, g.mats[geo[pi].k]), pivot = new Group(), b = new Box3(), v = new Vector3(), { pos, e } = geo[pi], pts = [];
    for (let i = 0; i < pos.length; i += 3) b.expandByPoint(v.set(pos[i], pos[i + 1], pos[i + 2]).applyMatrix4(m));
    g.box.union(b); const c = b.getCenter(new Vector3()), local = new Matrix4().makeTranslation(-c.x, -c.y, -c.z).multiply(m);
    for (const i of e) { v.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]).applyMatrix4(local); pts.push(v.x, v.y, v.z); }
    const lg = new BufferGeometry(); lg.setAttribute('position', new BufferAttribute(new Float32Array(pts), 3));
    mesh.matrixAutoUpdate = false; mesh.matrix.copy(local); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
    pivot.position.copy(c); pivot.add(mesh, new LineSegments(lg, g.line)); sub.add(pivot); rotors.push([pivot, sp]);
  }

  const movers = [[], [], [], []]; // fixed; moves in Y; in Y and X; in Y, X and Z
  groups.forEach((g, gi) => {
    g.node = new Group(); scene.add(g.node); g.move = new Vector3(...g.move);
    g.mats = kinds.map(([c, m, r]) => new MeshStandardMaterial({ envMap: env, color: c, metalness: m, roughness: r, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }));
    g.line = new LineBasicMaterial({ color: 0x0b0c0d, transparent: true, opacity: .3 }); g.box = new Box3();
    g.sub = [0, 1, 2, 3].map((k) => { const o = new Group(); g.node.add(o); movers[k].push(o); return o; });
    g.sub.forEach((sub, key) => {
      const byPart = new Map(), pts = [], v = new Vector3();
      for (const [pi, gg, kk, sp, ...t] of head.inst) if (gg === gi && kk === key) {
        // Row-vector transform from SolidWorks, written out as a column-vector matrix.
        const m = new Matrix4().set(t[0], t[3], t[6], t[9], t[1], t[4], t[7], t[10], t[2], t[5], t[8], t[11], 0, 0, 0, 1);
        if (sp) { rotor(sub, g, pi, sp, m); continue; }
        byPart.has(pi) ? byPart.get(pi).push(m) : byPart.set(pi, [m]);
        const { pos, e } = geo[pi];
        for (const i of e) { v.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]).applyMatrix4(m); pts.push(v.x, v.y, v.z); }
      }
      for (const [pi, ms] of byPart) {
        const im = new InstancedMesh(geo[pi].mesh, g.mats[geo[pi].k], ms.length);
        ms.forEach((m, i) => im.setMatrixAt(i, m)); im.frustumCulled = false; im.castShadow = im.receiveShadow = true; sub.add(im);
      }
      if (!pts.length) return;
      const lg = new BufferGeometry(); lg.setAttribute('position', new BufferAttribute(new Float32Array(pts), 3)); lg.computeBoundingBox();
      const ls = new LineSegments(lg, g.line); ls.frustumCulled = false; sub.add(ls); g.box.union(lg.boundingBox);
    });
    g.mid = g.box.getCenter(new Vector3());
    // Dashed travel line, as on the drawing
    const tg = new BufferGeometry().setFromPoints([g.mid, g.mid.clone().add(g.move)]);
    g.trail = new Line(tg, new LineDashedMaterial({ color: 0xff9159, dashSize: .02, gapSize: .014 })); g.trail.computeLineDistances(); g.trail.frustumCulled = false; scene.add(g.trail);
    g.tag = document.createElement('span'); g.tag.className = 'balloon'; g.tag.textContent = g.item; box.append(g.tag);
  });
  const ground = groups[1].box.min.y - .001;

  // Cutter, added to the router's collet
  const bit = new Group(), steel = new MeshStandardMaterial({ envMap: env, color: 0xf0d9a0, metalness: 1, roughness: .25 });
  const shank = new Mesh(new CylinderGeometry(.004, .004, .024, 20), steel); shank.position.y = .012 + .012;
  const flute = new Mesh(new CylinderGeometry(.004, .0025, .012, 4), steel); flute.position.y = .006;
  bit.add(shank, flute); bit.position.set(TIP.x, TOP, TIP.z); shank.castShadow = flute.castShadow = true; groups[5].sub[3].add(bit);

  // X axis belt. It is clamped at both ends of the gantry and stays still. It runs under one idler,
  // over the motor's pulley and under the other idler, so the motor pulls the carriage along it.
  const BELT = { x: .3923, w: .0076, y: .4505, z0: -.69, z1: .565, idle: .0047, drive: .0107, gap: .01885, iy: .4552, py: .4936, pz: -.1905, pitch: .003 };
  const th = Math.atan2(BELT.py - BELT.iy, BELT.gap) + Math.asin((BELT.idle + BELT.drive) / Math.hypot(BELT.py - BELT.iy, BELT.gap));
  const straight = Math.sqrt((BELT.py - BELT.iy) ** 2 + BELT.gap ** 2 - (BELT.idle + BELT.drive) ** 2);
  const sections = [th * BELT.idle, straight, 2 * th * BELT.drive, straight, th * BELT.idle], loop = sections.reduce((a, b) => a + b);
  // Point on the belt's centre line at distance s from the left clamp: [z, y, direction]
  function along(s, c) {
    const zl = c - BELT.gap, zr = c + BELT.gap, lead = zl - BELT.z0; let t = s - lead, a;
    if (t <= 0) return [BELT.z0 + s, BELT.y, 0];
    if (t >= loop) return [zr + t - loop, BELT.y, 0];
    if (t < sections[0]) { a = t / BELT.idle; return [zl + BELT.idle * Math.sin(a), BELT.iy - BELT.idle * Math.cos(a), a]; }
    t -= sections[0];
    if (t < straight) return [zl + BELT.idle * Math.sin(th) + t * Math.cos(th), BELT.iy - BELT.idle * Math.cos(th) + t * Math.sin(th), th];
    t -= straight;
    if (t < sections[2]) { a = th - t / BELT.drive; return [c - BELT.drive * Math.sin(a), BELT.py + BELT.drive * Math.cos(a), a]; }
    t -= sections[2];
    if (t < straight) return [c + BELT.drive * Math.sin(th) + t * Math.cos(th), BELT.py + BELT.drive * Math.cos(th) - t * Math.sin(th), -th];
    t -= straight; a = th - t / BELT.idle; return [zr - BELT.idle * Math.sin(a), BELT.iy - BELT.idle * Math.cos(a), -a];
  }
  const NB = 60, beltGeo = new BufferGeometry(), bp = new Float32Array(NB * 8 * 3), bn = new Float32Array(NB * 8 * 3), bi = [];
  for (let i = 0; i < NB - 1; i++) for (let f = 0; f < 4; f++) { const a = i * 8 + f * 2, b = a + 8; bi.push(a, a + 1, b, b, a + 1, b + 1); }
  beltGeo.setAttribute('position', new BufferAttribute(bp, 3)); beltGeo.setAttribute('normal', new BufferAttribute(bn, 3)); beltGeo.setIndex(bi);
  const rubber = groups[4].mats[8]; rubber.side = 2; rubber.polygonOffset = false;
  const belt = new Mesh(beltGeo, rubber), length = BELT.z1 - BELT.z0 - 2 * BELT.gap + loop, NT = Math.floor(length / BELT.pitch);
  const teeth = new InstancedMesh(new BoxGeometry(BELT.w, .0008, .0016), rubber, NT);
  for (const o of [belt, teeth]) { o.frustumCulled = false; o.castShadow = o.receiveShadow = true; groups[4].sub[1].add(o); }
  let beltAt = NaN; const tm = new Matrix4();
  function layBelt() {
    if (beltAt === pos.x) return; beltAt = pos.x;
    const c = BELT.pz + pos.x, lead = c - BELT.gap - BELT.z0, h = .0006, hw = BELT.w / 2;
    for (let i = 0; i < NB; i++) {
      const [z, y, a] = along(i === 0 ? 0 : i === NB - 1 ? length : lead + loop * (i - 1) / (NB - 3), c), nz = -Math.sin(a), ny = Math.cos(a);
      // Outer face, inner face, then the two edges
      const cs = [[-hw, h], [hw, h], [hw, -h], [-hw, -h], [hw, h], [hw, -h], [-hw, -h], [-hw, h]], ns = [[0, 1], [0, 1], [0, -1], [0, -1], [1, 0], [1, 0], [-1, 0], [-1, 0]];
      cs.forEach(([x, u], k) => { const o = (i * 8 + k) * 3; bp[o] = BELT.x + x; bp[o + 1] = y + ny * u; bp[o + 2] = z + nz * u; bn[o] = ns[k][0]; bn[o + 1] = ny * ns[k][1]; bn[o + 2] = nz * ns[k][1]; });
    }
    beltGeo.attributes.position.needsUpdate = beltGeo.attributes.normal.needsUpdate = true;
    for (let i = 0; i < NT; i++) { const [z, y, a] = along((i + .5) * BELT.pitch, c); tm.makeRotationX(-a).setPosition(BELT.x, y - Math.cos(a) * .0009, z + Math.sin(a) * .0009); teeth.setMatrixAt(i, tm); }
    teeth.instanceMatrix.needsUpdate = true;
  }

  // Sawdust
  const ND = 500, dust = Array.from({ length: ND }, () => ({ life: 0, p: new Vector3(0, -9, 0), v: new Vector3() })), dp = new Float32Array(ND * 3).fill(-9), dg = new BufferGeometry(); let nd = 0;
  dg.setAttribute('position', new BufferAttribute(dp, 3));
  const cloud = new Points(dg, new PointsMaterial({ color: 0xe9c48c, size: .0045 })); cloud.frustumCulled = false; scene.add(cloud);
  function puff(n) { const [x, z] = tipAt(pos); for (let i = 0; i < n; i++) { const d = dust[nd = (nd + 1) % ND], a = Math.random() * 6.3, s = .05 + Math.random() * .22; d.life = 1.6 + Math.random(); d.p.set(x, TOP + .003, z); d.v.set(Math.cos(a) * s, .15 + Math.random() * .35, Math.sin(a) * s); } }
  function blow(dt) {
    let live = false;
    dust.forEach((d, i) => { if (d.life > 0) { live = true; d.life -= dt; if (d.p.y > TOP + .001 || d.v.y > 0) { d.v.y -= 2.4 * dt; d.p.addScaledVector(d.v, dt); if (d.p.y < TOP + .001 && over(d.p.x, d.p.z)) d.p.y = TOP + .001; } if (d.life <= 0) d.p.y = -9; } d.p.toArray(dp, i * 3); });
    dg.attributes.position.needsUpdate = true; return live;
  }

  // Wooden top: grain and cut grooves are painted on a canvas
  const tb = new Box3(), tv = new Vector3();
  head.inst.forEach(([pi, , , , ...t]) => { if (geo[pi].k === 3) { const m = new Matrix4().set(t[0], t[3], t[6], t[9], t[1], t[4], t[7], t[10], t[2], t[5], t[8], t[11], 0, 0, 0, 1), { pos } = geo[pi]; for (let i = 0; i < pos.length; i += 3) tb.expandByPoint(tv.set(pos[i], pos[i + 1], pos[i + 2]).applyMatrix4(m)); } });
  const PX = 1500, W = tb.max.x - tb.min.x, L = tb.max.z - tb.min.z, cv = document.createElement('canvas'), c2 = cv.getContext('2d');
  cv.width = Math.round(L * PX); cv.height = Math.round(W * PX);
  const wood = new CanvasTexture(cv); wood.colorSpace = SRGBColorSpace; wood.anisotropy = 8;
  const top = new BufferGeometry(), y = tb.max.y + .0004;
  top.setAttribute('position', new BufferAttribute(new Float32Array([tb.min.x, y, tb.min.z, tb.min.x, y, tb.max.z, tb.max.x, y, tb.max.z, tb.max.x, y, tb.min.z]), 3));
  top.setAttribute('uv', new BufferAttribute(new Float32Array([0, 1, 1, 1, 1, 0, 0, 0]), 2));
  top.setAttribute('normal', new BufferAttribute(new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]), 3)); top.setIndex([0, 1, 2, 0, 2, 3]);
  const board = new Mesh(top, new MeshStandardMaterial({ envMap: env, envMapIntensity: .75, map: wood, roughness: .62 })); board.receiveShadow = true; groups[1].sub[0].add(board);
  function newBoard() {
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    c2.fillStyle = '#c99d66'; c2.fillRect(0, 0, cv.width, cv.height);
    for (let i = 0; i < 520; i++) {
      const y0 = rnd() * cv.height, a = 3 + rnd() * 10, f = .001 + rnd() * .002, ph = rnd() * 6;
      c2.strokeStyle = rnd() > .45 ? `rgba(110,66,28,${.05 + rnd() * .13})` : `rgba(255,226,176,${.05 + rnd() * .12})`; c2.lineWidth = .8 + rnd() * 3.5;
      c2.beginPath(); for (let x = 0; x <= cv.width; x += 40) c2.lineTo(x, y0 + a * Math.sin(x * f + ph)); c2.stroke();
    }
    wood.needsUpdate = true;
  }
  newBoard();
  const toPx = (x, z) => [(z - tb.min.z) * PX, (x - tb.min.x) * PX];
  function groove(x0, z0, x1, z1) {
    const a = toPx(x0, z0), b = toPx(x1, z1); c2.lineCap = c2.lineJoin = 'round';
    c2.strokeStyle = '#59340f'; c2.lineWidth = 10; c2.beginPath(); c2.moveTo(...a); c2.lineTo(...b); c2.stroke();
    wood.needsUpdate = true;
  }

  // ---- machine position, in metres: x along the gantry, y along the table, z above the wood ----
  const PARK = { x: .12, y: .58 }, pos = { ...PARK, z: .04 }, clamp = (v, [a, b]) => Math.min(b, Math.max(a, v));
  const tipAt = (q) => [TIP.x - q.y, TIP.z + q.x];
  const over = (x, z) => x > tb.min.x && x < tb.max.x && z > tb.min.z && z < tb.max.z;
  function moveTo(q) {
    const a = tipAt(pos), was = pos.z;
    for (const k of 'xyz') if (k in q) pos[k] = clamp(q[k], LIM[k]);
    const b = tipAt(pos);
    if (amount < .02 && Math.min(was, pos.z) < 0 && pos.z < 0 && over(...a) && over(...b)) groove(...a, ...b);
    if (still) {} else if (pos.z < 0 && over(...b)) puff(2);
    show(); if (view === 'all') draw(); else frame();
  }
  function show() {
    for (const k of 'xyz') { $('#jog-' + k).value = pos[k] * 1000; $('#out-' + k).textContent = Math.round(pos[k] * 1000 + (k === 'x' ? 380 : 0)) + ' mm'; }
  }

  // ---- camera ----
  const all = new Box3(); groups.forEach((g) => { all.union(g.box); all.union(g.box.clone().translate(g.move)); });
  const mid = new Vector3(), home = new Vector3(1, .78, .82).normalize();
  const ctl = new OrbitControls(cam, renderer.domElement);
  ctl.enableZoom = false; ctl.enablePan = false; ctl.maxPolarAngle = 1.55;
  const el = renderer.domElement;
  el.style.touchAction = 'pan-y'; el.tabIndex = 0; el.setAttribute('role', 'img');
  el.setAttribute('aria-label', '3D model of the CNC router. Use the arrow keys to rotate it.');

  let amount = still ? 0 : 1, chosen = 0, zoom = 1, queued = false, spin = 0;
  const draw = () => { if (!queued) { queued = true; requestAnimationFrame(render); } };
  const p = new Vector3();
  // Finds the centre and distance that fit the machine from the home angle, assembled or exploded.
  const fitFor = (k) => {
    const cs = groups.flatMap((g) => [0, 1, 2, 3, 4, 5, 6, 7].map((c) => new Vector3(c & 1 ? g.box.max.x : g.box.min.x, c & 2 ? g.box.max.y : g.box.min.y, c & 4 ? g.box.max.z : g.box.min.z).addScaledVector(g.move, k)));
    const right = new Vector3(), up = new Vector3(), t = Math.tan(cam.fov * Math.PI / 360), at = all.getCenter(new Vector3()), c3 = cam.clone(); let d = 4;
    for (let i = 0; i < 8; i++) {
      c3.position.copy(at).addScaledVector(home, d); c3.lookAt(at); c3.updateMatrixWorld();
      const b = new Box3(); cs.forEach((c) => b.expandByPoint(p.copy(c).project(c3)));
      right.setFromMatrixColumn(c3.matrixWorld, 0); up.setFromMatrixColumn(c3.matrixWorld, 1);
      at.addScaledVector(right, (b.min.x + b.max.x) / 2 * d * t * c3.aspect).addScaledVector(up, (b.min.y + b.max.y) / 2 * d * t);
      d *= Math.max((b.max.x - b.min.x) / 2 / .92, (b.max.y - b.min.y) / 2 / .86);
    }
    return { at, d };
  };
  let fits, view = 'all';
  const near = { belt: [new Vector3(1, .38, .3).normalize(), .36], cut: [new Vector3(1, .62, .7).normalize(), .75] };
  function focus() {
    if (view === 'belt') return p.set(BELT.x - pos.y, .47, BELT.pz + pos.x).addScaledVector(groups[4].move, amount);
    return p.set(TIP.x - pos.y, TOP + pos.z + .03, TIP.z + pos.x).addScaledVector(groups[5].move, amount);
  }
  function frame(reset) {
    if (view !== 'all') {
      const dir = reset ? near[view][0].clone() : cam.position.clone().sub(ctl.target).normalize();
      ctl.target.copy(focus()); cam.position.copy(ctl.target).addScaledVector(dir, near[view][1] * zoom * Math.max(1, 1.2 / cam.aspect)); ctl.update(); return draw();
    }
    const dir = reset ? home.clone() : cam.position.clone().sub(ctl.target).normalize();
    mid.lerpVectors(fits[0].at, fits[1].at, amount);
    ctl.target.copy(mid); cam.position.copy(mid).addScaledVector(dir, (fits[0].d + (fits[1].d - fits[0].d) * amount) * zoom); ctl.update(); draw();
  }
  function size() {
    renderer.setSize(box.clientWidth, box.clientHeight); cam.aspect = box.clientWidth / box.clientHeight; cam.updateProjectionMatrix();
    fits = [fitFor(0), fitFor(1)]; frame(true);
  }
  function render() {
    queued = false;
    const w = box.clientWidth, h = box.clientHeight;
    movers.forEach((list, k) => list.forEach((o) => o.position.set(k > 0 ? -pos.y : 0, k > 2 ? pos.z : 0, k > 1 ? pos.x : 0)));
    layBelt(); plinth.position.y = ground - .12 * amount;
    rotors.forEach(([o, k]) => { if (k === 4) o.rotation.y = pos.z / .008 * 6.283; else o.rotation.x = k === 1 ? -pos.x / BELT.drive : k === 2 ? pos.x / BELT.idle : pos.y / .008 * 6.283; });
    bit.rotation.y = spin;
    groups.forEach((g) => {
      g.node.position.copy(g.move).multiplyScalar(amount); g.trail.visible = amount > .05;
      const a = g.trail.geometry.attributes.position;
      const off = g.item === 4 || g.item === 1 || g.item === 5 ? -pos.y : 0, oz = g.item === 1 || g.item === 5 ? pos.x : 0;
      a.setXYZ(0, g.mid.x + off, g.mid.y, g.mid.z + oz); a.setXYZ(1, g.mid.x + off + g.move.x * amount, g.mid.y + g.move.y * amount, g.mid.z + oz + g.move.z * amount); a.needsUpdate = true;
      p.set(g.mid.x + off, g.box.max.y, g.mid.z + oz); if (g.item === 2) p.x = g.box.min.x + .15, p.z = .2;
      if (g.item === 3) p.x = -.36, p.y = .19; // above the motor
      p.addScaledVector(g.move, amount).project(cam);
      g.tag.style.transform = `translate(${((p.x + 1) / 2 * w).toFixed(1)}px,${((1 - p.y) / 2 * h).toFixed(1)}px) translate(-50%,-130%)`;
      g.tag.style.opacity = amount > .4 || chosen === g.item ? 1 : 0; g.tag.classList.toggle('on', chosen === g.item);
    });
    renderer.render(scene, cam);
  }

  // ---- explode ----
  let anim = 0;
  function set(v) { amount = v; slider.value = Math.round(v * 100); frame(); }
  function glide(to, done) {
    cancelAnimationFrame(anim); if (still || amount === to) { set(to); return done && done(); }
    const from = amount, t0 = performance.now();
    (function step(t) { const k = Math.min(1, Math.max(0, (t - t0) / 1500)); set(from + (to - from) * (k * k * (3 - 2 * k))); if (k < 1) anim = requestAnimationFrame(step); else if (done) done(); })(t0);
  }

  // ---- toolpaths ----
  let job = 0;
  const runBtn = $('#cnc-run'), field = $('#cnc-name'), status = $('#cnc-status');
  let cutting = false;
  function busy(on, text) { cutting = on; runBtn.textContent = on ? 'Stop' : 'Carve it'; field.disabled = on; if (text) status.textContent = text; }
  function stop(text) { const was = cutting; job++; busy(false, was ? text || 'Stopped.' : ''); if (was) settle(); }
  function settle() { const id = job; let last = performance.now(); (function fall(now) { if (id !== job && cutting) return; const live = blow(Math.min(.05, Math.max(0, now - last) / 1000)); last = now; draw(); if (live) requestAnimationFrame(fall); })(last); }
  function follow(points, end, tell) {
    const id = ++job; let i = 0, told = -1, last = performance.now();
    if (still) { points.forEach(moveTo); return end && end(); }
    (function step(now) {
      if (id !== job) return;
      let t = Math.min(.05, (now - last) / 1000); last = now; spin += t * 40; const dt0 = t;
      while (t > 0 && i < points.length) {
        const q = { ...pos, ...points[i] }, d = Math.hypot(q.x - pos.x, q.y - pos.y, q.z - pos.z), v = pos.z < 0 ? .32 : .6, go = v * t;
        if (go >= d) { moveTo(q); t -= d / v; i++; }
        else { const f = go / d; moveTo({ x: pos.x + (q.x - pos.x) * f, y: pos.y + (q.y - pos.y) * f, z: pos.z + (q.z - pos.z) * f }); t = 0; }
      }
      blow(Math.min(.05, dt0)); if (tell) { const pc = Math.floor(i / points.length * 10) * 10; if (pc !== told) tell(told = pc); }
      if (i < points.length) requestAnimationFrame(step); else { settle(); if (end) end(); }
    })(last);
  }
  function program(name) {
    // Shapes in metres on the wood, u to the right and v away from the viewer
    const arc = (cx, cy, rx, ry, a, b, n = 14) => Array.from({ length: n + 1 }, (_, i) => { const t = (a + (b - a) * i / n) * Math.PI / 180; return [cx + rx * Math.cos(t), cy + ry * Math.sin(t)]; });
    const gear = []; for (let i = 0; i < 12; i++) for (const [r, o] of [[.074, -.3], [.098, -.16], [.098, .16], [.074, .3]]) { const t = (i + o) * Math.PI / 6; gear.push([r * Math.cos(t), r * Math.sin(t)]); } gear.push(gear[0]);
    const out = [], add = (shapes, u, s, v0) => shapes.forEach((sh) => out.push(sh.map(([a, b]) => [u + a * s, v0 + b * s])));
    const O = arc(.37, .5, .37, .5, 90, 450, 30);
    // Single-line letters, one unit tall: width, then strokes
    const font = {
      A: [.64, [[0, 0], [.32, 1], [.64, 0]], [[.11, .35], [.53, .35]]], B: [.6, [[0, 0], [0, 1], ...arc(.3, .76, .25, .24, 90, -90), [0, .52]], [[.3, .52], ...arc(.32, .26, .28, .26, 90, -90), [0, 0]]],
      C: [.62, arc(.36, .5, .36, .5, 45, 315, 24)], D: [.62, [[0, 0], [0, 1], ...arc(.2, .5, .42, .5, 90, -90, 20), [0, 0]]],
      E: [.5, [[.5, 1], [0, 1], [0, 0], [.5, 0]], [[0, .52], [.42, .52]]], F: [.5, [[.5, 1], [0, 1], [0, 0]], [[0, .52], [.42, .52]]],
      G: [.7, [...arc(.36, .5, .36, .5, 45, 340, 26), [.7, .46], [.42, .46]]], H: [.6, [[0, 0], [0, 1]], [[.6, 0], [.6, 1]], [[0, .5], [.6, .5]]], I: [0, [[0, 0], [0, 1]]],
      J: [.4, [[.4, 1], ...arc(.2, .22, .2, .22, 0, -170)]], K: [.58, [[0, 0], [0, 1]], [[.55, 1], [0, .4]], [[.2, .62], [.58, 0]]], L: [.48, [[0, 1], [0, 0], [.48, 0]]],
      M: [.76, [[0, 0], [0, 1], [.38, .35], [.76, 1], [.76, 0]]], N: [.62, [[0, 0], [0, 1], [.62, 0], [.62, 1]]], O: [.74, O], P: [.57, [[0, 0], [0, 1], ...arc(.3, .74, .27, .26, 90, -90), [0, .48]]],
      Q: [.76, O, [[.46, .26], [.76, -.04]]], R: [.6, [[0, 0], [0, 1], ...arc(.33, .74, .27, .26, 90, -90), [0, .48]], [[.3, .48], [.6, 0]]],
      S: [.56, [...arc(.28, .75, .26, .25, 35, 270, 16), ...arc(.28, .25, .28, .25, 90, -145, 16)]], T: [.62, [[0, 1], [.62, 1]], [[.31, 1], [.31, 0]]], U: [.6, [[0, 1], ...arc(.3, .3, .3, .3, 180, 360), [.6, 1]]],
      V: [.64, [[0, 1], [.32, 0], [.64, 1]]], W: [.9, [[0, 1], [.22, 0], [.45, .7], [.68, 0], [.9, 1]]], X: [.6, [[0, 0], [.6, 1]], [[0, 1], [.6, 0]]], Y: [.64, [[0, 1], [.32, .48], [.64, 1]], [[.32, .48], [.32, 0]]],
      Z: [.58, [[0, 1], [.58, 1], [0, 0], [.58, 0]]], '-': [.34, [[0, .5], [.34, .5]]], ' ': [.2]
    };
    // The gear and the name share the width the machine can reach
    const width = [...name].reduce((a, c) => a + font[c][0] + .24, -.24), size = Math.min(.17, .66 / width);
    let u = -(.245 + width * size) / 2;
    add([gear, arc(0, 0, .03, .03, 0, 360, 24)], u + .098, 1, 0); u += .245;
    for (const c of name) { add(font[c].slice(1), u, size, -size / 2); u += (font[c][0] + .24) * size; }
    const pts = [{ z: .03 }], at = ([u, v]) => ({ x: (-.07 - u) - TIP.z, y: TIP.x - (.17 - v) });
    out.forEach((sh) => { pts.push(at(sh[0]), { z: -.004 }, ...sh.slice(1).map(at), { z: .015 }); });
    return [...pts, { z: .04 }, PARK];
  }

  // ---- highlight ----
  function choose(k) {
    chosen = k; const ghost = view === 'belt';
    groups.forEach((g) => {
      const on = !k || g.item === k;
      g.mats.forEach((m, i) => { m.color.set(kinds[i][0]); if (!on) m.color.lerp(new Color(0x33383a), .85); else if (k) m.color.lerp(new Color(0xff7a33), .72); m.envMapIntensity = on ? .8 : .3;
        // The belt view looks through the plates in front of the pulley
        const see = ghost && (g.item === 1 || g.item === 5 || g.item === 4 && i === 7); if (m.transparent !== see) m.needsUpdate = true; m.transparent = see; m.opacity = see ? .1 : 1; m.depthWrite = !see; });
      g.line.opacity = ghost && (g.item === 1 || g.item === 5) ? .08 : .3;
      if (g.item === 2) board.material.color.set(k && on ? 0xffb486 : on ? 0xffffff : 0x4a4a4a);
    });
    draw();
  }

  box.prepend(el); show(); slider.value = amount * 100; size(); choose(+(document.querySelector('#cnc-parts [aria-pressed=true]')?.dataset.item || 0));
  $('#cnc-poster').hidden = true; $('#cnc').classList.add('live');
  ctl.addEventListener('change', draw);
  new ResizeObserver(size).observe(box);
  slider.addEventListener('input', () => { cancelAnimationFrame(anim); set(slider.value / 100); });
  for (const k of 'xyz') $('#jog-' + k).addEventListener('input', (e) => { stop(); moveTo({ [k]: e.target.value / 1000 }); });
  $('#mode-cut').addEventListener('submit', () => {
    if (cutting) return stop();
    const name = field.value.normalize('NFD').toUpperCase().replace(/[^A-Z -]/g, '').trim();
    if (!name) { status.textContent = 'Type a name using the letters A to Z.'; return field.focus(); }
    const wait = ++job; busy(true, 'Carving ' + name + '.'); newBoard();
    glide(0, () => { if (wait === job) follow(program(name), () => stop('Done. Try another name.'), (pc) => { status.textContent = `Carving ${name}: ${pc}%`; }); });
  });
  addEventListener('cnc-mode', (e) => {
    stop(); const apart = e.detail === 'apart';
    if (apart && view !== 'all') document.querySelector('[data-view=all]').click();
    glide(apart ? 1 : 0);
  });
  $('#cnc-clear').addEventListener('click', () => { stop(); newBoard(); draw(); });
  $('#cnc-in').addEventListener('click', () => { zoom = Math.max(.35, zoom / 1.25); frame(); });
  $('#cnc-out').addEventListener('click', () => { zoom = Math.min(1.5, zoom * 1.25); frame(); });
  $('#cnc-reset').addEventListener('click', () => { zoom = 1; frame(true); });
  $('#cnc-views').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    view = b.dataset.view; zoom = 1; $('#cnc-hint').hidden = true; document.querySelectorAll('#cnc-views button').forEach((x) => x.setAttribute('aria-pressed', x === b)); choose(chosen); frame(true);
  });
  el.addEventListener('pointerdown', () => { $('#cnc-hint').hidden = true; }, { once: true });

  // Click the wood to send the cutter there
  let down = null; const ray = new Raycaster();
  el.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
  el.addEventListener('pointerup', (e) => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5 || amount > .02) return;
    const b = el.getBoundingClientRect(), hit = new Vector3();
    ray.setFromCamera(new Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), cam);
    if (!ray.ray.intersectPlane(new Plane(new Vector3(0, 1, 0), -tb.max.y), hit) || !over(hit.x, hit.z)) return;
    if (cutting) return; stop(); follow([{ x: clamp(hit.z - TIP.z, LIM.x), y: clamp(TIP.x - hit.x, LIM.y) }]);
  });
  el.addEventListener('keydown', (e) => {
    const d = { ArrowLeft: [-.15, 0], ArrowRight: [.15, 0], ArrowUp: [0, -.1], ArrowDown: [0, .1] }[e.key]; if (!d) return;
    e.preventDefault();
    const o = cam.position.clone().sub(ctl.target), r = o.length(), th = Math.atan2(o.x, o.z) + d[0], ph = Math.min(1.55, Math.max(.05, Math.acos(o.y / r) + d[1]));
    cam.position.set(r * Math.sin(ph) * Math.sin(th), r * Math.cos(ph), r * Math.sin(ph) * Math.cos(th)).add(ctl.target); ctl.update(); draw();
  });
  addEventListener('cnc-choose', (e) => choose(e.detail));
  new IntersectionObserver(([e], ob) => { if (e.isIntersecting) { ob.disconnect(); if (amount === 1 && document.querySelector('[data-mode=apart]').getAttribute('aria-pressed') !== 'true') glide(0); } }, { threshold: .5 }).observe(box);
}
start().catch((e) => { console.warn('3D view unavailable:', e.message); });
