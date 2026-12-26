// 3D exploded view. Built into cnc.js with: npx esbuild cnc-source.js --bundle --minify --outfile=cnc.js
import { WebGLRenderer, Scene, PerspectiveCamera, HemisphereLight, DirectionalLight, BufferGeometry, BufferAttribute, InstancedMesh, MeshStandardMaterial, LineBasicMaterial, LineDashedMaterial, LineSegments, Line, Group, Matrix4, Vector3, Box3, Color } from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const $ = (s) => document.querySelector(s);
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
// Balloon numbers follow the bill of materials on the assembly drawing. `move` is in metres.
const groups = [
  { item: 1, move: [.45, -.06, .12] }, { item: 2, move: [0, -.12, 0] }, { item: 3, move: [0, 0, -.32] },
  { item: 3, move: [0, 0, .32] }, { item: 4, move: [-.1, .34, 0] }, { item: 5, move: [.45, .4, .12] }
];

async function start() {
  const box = $('#cnc-view'), slider = $('#cnc-explode');
  const res = await fetch('cnc.bin');
  if (!res.ok) throw new Error('model ' + res.status);
  const buf = await res.arrayBuffer();
  const n = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), base = 4 + n;
  const arr = ([o, c]) => new Uint16Array(buf, base + o, c);

  const renderer = new WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new Scene(), cam = new PerspectiveCamera(26, 1, .1, 30);
  scene.add(new HemisphereLight(0xdcefff, 0x14304a, 2.2));
  const sun = new DirectionalLight(0xffffff, 2.4); sun.position.set(2, 3, .8); scene.add(sun);

  const geo = head.parts.map((p) => {
    const q = arr(p.v), pos = new Float32Array(q.length);
    for (let i = 0; i < q.length; i++) pos[i] = p.lo[i % 3] + q[i] * p.s;
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(pos, 3)); g.setIndex(new BufferAttribute(arr(p.f), 1));
    return { mesh: toCreasedNormals(g, .55), pos, e: arr(p.e) };
  });

  groups.forEach((g, gi) => {
    g.node = new Group(); scene.add(g.node); g.move = new Vector3(...g.move);
    g.fill = new MeshStandardMaterial({ color: 0x3f7fb0, roughness: .75, metalness: .1, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
    g.line = new LineBasicMaterial({ color: 0xd5ecfb, transparent: true, opacity: .55 });
    const byPart = new Map(), pts = [], v = new Vector3();
    for (const [pi, gg, ...t] of head.inst) if (gg === gi) {
      // Row-vector transform from SolidWorks, written out as a column-vector matrix.
      const m = new Matrix4().set(t[0], t[3], t[6], t[9], t[1], t[4], t[7], t[10], t[2], t[5], t[8], t[11], 0, 0, 0, 1);
      byPart.has(pi) ? byPart.get(pi).push(m) : byPart.set(pi, [m]);
      const { pos, e } = geo[pi];
      for (const i of e) { v.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]).applyMatrix4(m); pts.push(v.x, v.y, v.z); }
    }
    for (const [pi, ms] of byPart) {
      const im = new InstancedMesh(geo[pi].mesh, g.fill, ms.length);
      ms.forEach((m, i) => im.setMatrixAt(i, m)); im.frustumCulled = false; g.node.add(im);
    }
    const lg = new BufferGeometry(); lg.setAttribute('position', new BufferAttribute(new Float32Array(pts), 3));
    g.node.add(new LineSegments(lg, g.line));
    lg.computeBoundingBox(); g.box = lg.boundingBox; g.mid = g.box.getCenter(new Vector3());
    // Dashed travel line, as on the drawing
    const tg = new BufferGeometry().setFromPoints([g.mid, g.mid.clone().add(g.move)]);
    g.trail = new Line(tg, new LineDashedMaterial({ color: 0xff9a66, dashSize: .02, gapSize: .014 })); g.trail.computeLineDistances(); scene.add(g.trail);
    g.tag = document.createElement('span'); g.tag.className = 'balloon'; g.tag.textContent = g.item; box.append(g.tag);
  });

  const all = new Box3(); groups.forEach((g) => { all.union(g.box); all.union(g.box.clone().translate(g.move)); });
  const mid = all.getCenter(new Vector3()), home = new Vector3(1, .72, .82).normalize();
  const ctl = new OrbitControls(cam, renderer.domElement);
  ctl.enableZoom = false; ctl.enablePan = false; ctl.maxPolarAngle = 1.75;
  const el = renderer.domElement;
  el.style.touchAction = 'pan-y'; el.tabIndex = 0; el.setAttribute('role', 'img');
  el.setAttribute('aria-label', '3D model of the CNC router. Use the arrow keys to rotate it.');

  let amount = 0, chosen = 0, zoom = 1, queued = false;
  const draw = () => { if (!queued) { queued = true; requestAnimationFrame(render); } };
  const p = new Vector3();
  function render() {
    queued = false;
    const w = box.clientWidth, h = box.clientHeight;
    groups.forEach((g) => {
      g.node.position.copy(g.move).multiplyScalar(amount); g.trail.visible = amount > .05; g.trail.scale.setScalar(1);
      g.trail.geometry.attributes.position.setXYZ(1, g.mid.x + g.move.x * amount, g.mid.y + g.move.y * amount, g.mid.z + g.move.z * amount);
      g.trail.geometry.attributes.position.needsUpdate = true;
    });
    renderer.render(scene, cam);
    groups.forEach((g) => {
      p.set(g.mid.x, g.box.max.y, g.mid.z).addScaledVector(g.move, amount); if (g.item === 2) p.x = g.box.min.x + .15, p.z = .2;
      if (g.item === 3) p.x = -.36, p.y = .19 + g.move.y * amount; // above the motor
      p.project(cam);
      g.tag.style.transform = `translate(${((p.x + 1) / 2 * w).toFixed(1)}px,${((1 - p.y) / 2 * h).toFixed(1)}px) translate(-50%,-130%)`;
      g.tag.classList.toggle('on', chosen === g.item);
    });
  }
  // Finds the distance and centre that fit the exploded machine, seen from the home angle.
  const corners = groups.flatMap((g) => [0, 1, 2, 3, 4, 5, 6, 7].map((c) => new Vector3(c & 1 ? g.box.max.x : g.box.min.x, c & 2 ? g.box.max.y : g.box.min.y, c & 4 ? g.box.max.z : g.box.min.z).add(g.move)));
  let fit = 4;
  function measure() {
    const right = new Vector3(), up = new Vector3(), k = Math.tan(cam.fov * Math.PI / 360);
    fit = 4;
    for (let n = 0; n < 8; n++) {
      cam.position.copy(mid).addScaledVector(home, fit); cam.lookAt(mid); cam.updateMatrixWorld();
      const b = new Box3(); corners.forEach((c) => b.expandByPoint(p.copy(c).project(cam)));
      right.setFromMatrixColumn(cam.matrixWorld, 0); up.setFromMatrixColumn(cam.matrixWorld, 1);
      mid.addScaledVector(right, (b.min.x + b.max.x) / 2 * fit * k * cam.aspect).addScaledVector(up, (b.min.y + b.max.y) / 2 * fit * k);
      fit *= Math.max((b.max.x - b.min.x) / 2 / .9, (b.max.y - b.min.y) / 2 / .84);
    }
  }
  function frame(reset) {
    const dir = reset ? home.clone() : cam.position.clone().sub(ctl.target).normalize();
    if (reset) measure();
    ctl.target.copy(mid); cam.position.copy(mid).addScaledVector(dir, fit * zoom); ctl.update(); draw();
  }
  function size() { renderer.setSize(box.clientWidth, box.clientHeight); cam.aspect = box.clientWidth / box.clientHeight; cam.updateProjectionMatrix(); frame(true); }
  function set(v) { amount = v; slider.value = Math.round(v * 100); draw(); }
  let anim = 0;
  function glide(to) {
    cancelAnimationFrame(anim); if (still) return set(to);
    const from = amount, t0 = performance.now();
    (function step(t) { const k = Math.min(1, Math.max(0, (t - t0) / 1400)); set(from + (to - from) * (k * k * (3 - 2 * k))); if (k < 1) anim = requestAnimationFrame(step); })(t0);
  }
  function choose(k) {
    chosen = k;
    groups.forEach((g) => {
      const on = !k || g.item === k;
      g.fill.color = new Color(k && on ? 0xd9763f : on ? 0x3f7fb0 : 0x1a3d5c); g.line.opacity = on ? .55 : .14; g.line.color = new Color(k && on ? 0xffe3d2 : 0xd5ecfb);
    });
    draw();
  }

  box.prepend(el); size(); choose(+(document.querySelector('#cnc-parts [aria-pressed=true]')?.dataset.item || 0));
  $('#cnc-poster').hidden = true; $('#cnc').classList.add('live');
  ctl.addEventListener('change', draw);
  new ResizeObserver(size).observe(box);
  slider.addEventListener('input', () => { cancelAnimationFrame(anim); amount = slider.value / 100; draw(); });
  $('#cnc-toggle').addEventListener('click', () => glide(amount > .5 ? 0 : 1));
  $('#cnc-in').addEventListener('click', () => { zoom = Math.max(.4, zoom / 1.25); frame(); });
  $('#cnc-out').addEventListener('click', () => { zoom = Math.min(1.5, zoom * 1.25); frame(); });
  $('#cnc-reset').addEventListener('click', () => { zoom = 1; frame(true); });
  el.addEventListener('keydown', (e) => {
    const d = { ArrowLeft: [-.15, 0], ArrowRight: [.15, 0], ArrowUp: [0, -.1], ArrowDown: [0, .1] }[e.key]; if (!d) return;
    e.preventDefault();
    const o = cam.position.clone().sub(ctl.target), r = o.length(), th = Math.atan2(o.x, o.z) + d[0], ph = Math.min(1.75, Math.max(.05, Math.acos(o.y / r) + d[1]));
    cam.position.set(r * Math.sin(ph) * Math.sin(th), r * Math.cos(ph), r * Math.sin(ph) * Math.cos(th)).add(ctl.target); ctl.update(); draw();
  });
  addEventListener('cnc-choose', (e) => choose(e.detail));
  new IntersectionObserver(([e], ob) => { if (e.isIntersecting) { ob.disconnect(); glide(1); } }, { threshold: .5 }).observe(box);
}
start().catch((e) => { console.warn('3D view unavailable:', e.message); });
