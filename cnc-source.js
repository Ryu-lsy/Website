// Interactive 3D CNC router. Built into cnc.js with: npx esbuild cnc-source.js --bundle --minify --outfile=cnc.js
import { WebGLRenderer, Scene, PerspectiveCamera, DirectionalLight, BufferGeometry, BufferAttribute, InstancedMesh, Mesh, MeshStandardMaterial, ShadowMaterial, LineBasicMaterial, LineDashedMaterial, LineSegments, Line, Group, Matrix4, Vector2, Vector3, Box3, Color, PlaneGeometry, CylinderGeometry, CanvasTexture, SRGBColorSpace, ACESFilmicToneMapping, PMREMGenerator, PCFShadowMap, Raycaster, Plane } from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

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
  [0xe2571e, .1, .45], [0x12807f, .15, .4], [0x17191a, 0, .75], [0x4c5357, .7, .42]
];
const TOP = .0861, TIP = { x: .567, z: -.191 };        // table surface, and cutter position at the home corner
const LIM = { x: [-.38, .62], y: [0, .58], z: [-.006, .11] };

async function start() {
  const box = $('#cnc-view'), slider = $('#cnc-explode');
  const res = await fetch('cnc.bin');
  if (!res.ok) throw new Error('model ' + res.status);
  const buf = await res.arrayBuffer();
  const n = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), base = 4 + n;
  const arr = ([o, c]) => new Uint16Array(buf, base + o, c);

  const renderer = new WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFShadowMap;
  const scene = new Scene(), cam = new PerspectiveCamera(26, 1, .1, 30);
  const env = new PMREMGenerator(renderer).fromScene(new RoomEnvironment(), .04).texture;
  const sun = new DirectionalLight(0xfff1e0, 2.6); sun.position.set(1.4, 2.6, 1.3); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .003; sun.shadow.radius = 3;
  Object.assign(sun.shadow.camera, { left: -1.4, right: 1.4, top: 1.4, bottom: -1.4, near: .5, far: 6 }); scene.add(sun);
  const floor = new Mesh(new PlaneGeometry(8, 8), new ShadowMaterial({ opacity: .38 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

  const geo = head.parts.map((p) => {
    const q = arr(p.v), pos = new Float32Array(q.length);
    for (let i = 0; i < q.length; i++) pos[i] = p.lo[i % 3] + q[i] * p.s;
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(pos, 3)); g.setIndex(new BufferAttribute(arr(p.f), 1));
    return { mesh: toCreasedNormals(g, .6), pos, e: arr(p.e), k: p.k };
  });

  const movers = [[], [], [], []]; // fixed; moves in Y; in Y and X; in Y, X and Z
  groups.forEach((g, gi) => {
    g.node = new Group(); scene.add(g.node); g.move = new Vector3(...g.move);
    g.mats = kinds.map(([c, m, r]) => new MeshStandardMaterial({ envMap: env, color: c, metalness: m, roughness: r, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }));
    g.line = new LineBasicMaterial({ color: 0x0b0c0d, transparent: true, opacity: .3 }); g.box = new Box3();
    g.sub = [0, 1, 2, 3].map((k) => { const o = new Group(); g.node.add(o); movers[k].push(o); return o; });
    g.sub.forEach((sub, key) => {
      const byPart = new Map(), pts = [], v = new Vector3();
      for (const [pi, gg, kk, ...t] of head.inst) if (gg === gi && kk === key) {
        // Row-vector transform from SolidWorks, written out as a column-vector matrix.
        const m = new Matrix4().set(t[0], t[3], t[6], t[9], t[1], t[4], t[7], t[10], t[2], t[5], t[8], t[11], 0, 0, 0, 1);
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
  floor.position.y = groups[1].box.min.y - .001;

  // Cutter, added to the router's collet
  const bit = new Group(), steel = new MeshStandardMaterial({ envMap: env, color: 0xf0d9a0, metalness: 1, roughness: .25 });
  const shank = new Mesh(new CylinderGeometry(.004, .004, .024, 20), steel); shank.position.y = .012 + .012;
  const flute = new Mesh(new CylinderGeometry(.004, .0025, .012, 4), steel); flute.position.y = .006;
  bit.add(shank, flute); bit.position.set(TIP.x, TOP, TIP.z); shank.castShadow = flute.castShadow = true; groups[5].sub[3].add(bit);

  // Wooden top: grain and cut grooves are painted on a canvas
  const tb = new Box3(), tv = new Vector3();
  head.inst.forEach(([pi, , , ...t]) => { if (geo[pi].k === 3) { const m = new Matrix4().set(t[0], t[3], t[6], t[9], t[1], t[4], t[7], t[10], t[2], t[5], t[8], t[11], 0, 0, 0, 1), { pos } = geo[pi]; for (let i = 0; i < pos.length; i += 3) tb.expandByPoint(tv.set(pos[i], pos[i + 1], pos[i + 2]).applyMatrix4(m)); } });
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
  const pos = { x: 0, y: 0, z: .04 }, clamp = (v, [a, b]) => Math.min(b, Math.max(a, v));
  const tipAt = (q) => [TIP.x - q.y, TIP.z + q.x];
  const over = (x, z) => x > tb.min.x && x < tb.max.x && z > tb.min.z && z < tb.max.z;
  function moveTo(q) {
    const a = tipAt(pos), was = pos.z;
    for (const k of 'xyz') if (k in q) pos[k] = clamp(q[k], LIM[k]);
    const b = tipAt(pos);
    if (amount < .02 && Math.min(was, pos.z) < 0 && pos.z < 0 && over(...a) && over(...b)) groove(...a, ...b);
    show(); draw();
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
  let fits;
  function frame(reset) {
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
  const runBtn = $('#cnc-run');
  function stop() { job++; runBtn.textContent = 'Cut my name'; }
  function follow(points, end) {
    const id = ++job; let i = 0, last = performance.now();
    if (still) { points.forEach(moveTo); return end && end(); }
    (function step(now) {
      if (id !== job) return;
      let t = Math.min(.05, (now - last) / 1000); last = now; spin += t * 40;
      while (t > 0 && i < points.length) {
        const q = { ...pos, ...points[i] }, d = Math.hypot(q.x - pos.x, q.y - pos.y, q.z - pos.z), v = pos.z < 0 ? .32 : .6, go = v * t;
        if (go >= d) { moveTo(q); t -= d / v; i++; }
        else { const f = go / d; moveTo({ x: pos.x + (q.x - pos.x) * f, y: pos.y + (q.y - pos.y) * f, z: pos.z + (q.z - pos.z) * f }); t = 0; }
      }
      if (i < points.length) requestAnimationFrame(step); else if (end) end();
    })(last);
  }
  function program() {
    // Shapes in metres on the wood, u to the right and v away from the viewer
    const arc = (cx, cy, rx, ry, a, b, n = 14) => Array.from({ length: n + 1 }, (_, i) => { const t = (a + (b - a) * i / n) * Math.PI / 180; return [cx + rx * Math.cos(t), cy + ry * Math.sin(t)]; });
    const gear = []; for (let i = 0; i < 12; i++) for (const [r, o] of [[.074, -.3], [.098, -.16], [.098, .16], [.074, .3]]) { const t = (i + o) * Math.PI / 6; gear.push([r * Math.cos(t), r * Math.sin(t)]); } gear.push(gear[0]);
    const R = [[[0, 0], [0, 1], ...arc(.33, .74, .27, .26, 90, -90), [0, .48]], [[.3, .48], [.6, 0]]], Y = [[[0, 1], [.32, .48], [.64, 1]], [[.32, .48], [.32, 0]]], U = [[[0, 1], ...arc(.3, .3, .3, .3, 180, 360), [.6, 1]]];
    const out = [], add = (shapes, u, s, v0) => shapes.forEach((sh) => out.push(sh.map(([a, b]) => [u + a * s, v0 + b * s])));
    add([gear, arc(0, 0, .03, .03, 0, 360, 24)], -.24, 1, 0); add(R, -.09, .17, -.085); add(Y, .055, .17, -.085); add(U, .205, .17, -.085);
    const pts = [{ z: .03 }], at = ([u, v]) => ({ x: (-.08 - u) - TIP.z, y: TIP.x - (.17 - v) });
    out.forEach((sh) => { pts.push(at(sh[0]), { z: -.004 }, ...sh.slice(1).map(at), { z: .015 }); });
    return [...pts, { z: .05 }, { x: 0, y: 0 }];
  }

  // ---- highlight ----
  function choose(k) {
    chosen = k;
    groups.forEach((g) => {
      const on = !k || g.item === k;
      g.mats.forEach((m, i) => { m.color.set(kinds[i][0]); if (!on) m.color.lerp(new Color(0x33383a), .85); else if (k) m.color.lerp(new Color(0xff7a33), .72); m.envMapIntensity = on ? .8 : .3; });
      if (g.item === 2) board.material.color.set(k && on ? 0xffb486 : on ? 0xffffff : 0x4a4a4a);
    });
    draw();
  }

  box.prepend(el); show(); slider.value = amount * 100; size(); choose(+(document.querySelector('#cnc-parts [aria-pressed=true]')?.dataset.item || 0));
  $('#cnc-poster').hidden = true; $('#cnc').classList.add('live');
  ctl.addEventListener('change', draw);
  new ResizeObserver(size).observe(box);
  slider.addEventListener('input', () => { cancelAnimationFrame(anim); stop(); set(slider.value / 100); });
  $('#cnc-toggle').addEventListener('click', () => { stop(); glide(amount > .5 ? 0 : 1); });
  for (const k of 'xyz') $('#jog-' + k).addEventListener('input', (e) => { stop(); moveTo({ [k]: e.target.value / 1000 }); });
  runBtn.addEventListener('click', () => {
    if (runBtn.textContent === 'Stop') return stop();
    const wait = ++job; runBtn.textContent = 'Stop'; newBoard();
    glide(0, () => { if (wait === job) follow(program(), stop); });
  });
  $('#cnc-clear').addEventListener('click', () => { stop(); newBoard(); draw(); });
  $('#cnc-in').addEventListener('click', () => { zoom = Math.max(.35, zoom / 1.25); frame(); });
  $('#cnc-out').addEventListener('click', () => { zoom = Math.min(1.5, zoom * 1.25); frame(); });
  $('#cnc-reset').addEventListener('click', () => { zoom = 1; frame(true); });

  // Click the wood to send the cutter there
  let down = null; const ray = new Raycaster();
  el.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
  el.addEventListener('pointerup', (e) => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5 || amount > .02) return;
    const b = el.getBoundingClientRect(), hit = new Vector3();
    ray.setFromCamera(new Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), cam);
    if (!ray.ray.intersectPlane(new Plane(new Vector3(0, 1, 0), -tb.max.y), hit) || !over(hit.x, hit.z)) return;
    stop(); follow([{ x: clamp(hit.z - TIP.z, LIM.x), y: clamp(TIP.x - hit.x, LIM.y) }]);
  });
  el.addEventListener('keydown', (e) => {
    const d = { ArrowLeft: [-.15, 0], ArrowRight: [.15, 0], ArrowUp: [0, -.1], ArrowDown: [0, .1] }[e.key]; if (!d) return;
    e.preventDefault();
    const o = cam.position.clone().sub(ctl.target), r = o.length(), th = Math.atan2(o.x, o.z) + d[0], ph = Math.min(1.55, Math.max(.05, Math.acos(o.y / r) + d[1]));
    cam.position.set(r * Math.sin(ph) * Math.sin(th), r * Math.cos(ph), r * Math.sin(ph) * Math.cos(th)).add(ctl.target); ctl.update(); draw();
  });
  addEventListener('cnc-choose', (e) => choose(e.detail));
  new IntersectionObserver(([e], ob) => { if (e.isIntersecting) { ob.disconnect(); if (amount === 1) glide(0); } }, { threshold: .5 }).observe(box);
}
start().catch((e) => { console.warn('3D view unavailable:', e.message); });
