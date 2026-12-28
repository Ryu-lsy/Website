// Duct sizer: rectangular and round duct, checked against friction and velocity limits.
// To change the starting criteria for everyone, edit START. Limits are in Pa/m and m/s.
const START = {
  rules: [{ name: 'Riser', pd: 1, v: 10 }, { name: 'Main', pd: .8, v: 7.5 }, { name: 'Branch', pd: .8, v: 5 }, { name: 'Run-out', pd: .8, v: 3 }],
  apply: 'both', aspect: 4, rough: .15, rho: 1.2
};
const KEY = 'duct-sizer', $ = (s) => document.querySelector('#duct ' + s), copy = (o) => JSON.parse(JSON.stringify(o)), num = (t) => { const n = parseFloat(String(t).replace(/,/g, '')); return Number.isFinite(n) && n > 0 ? n : 0; };
let S = { mode: 'find', shape: 'rect', ip: false, rule: 2, q: 500, w: 400, h: 250, d: 350, ...copy(START) };
try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && Array.isArray(s.rules) && s.rules.length) S = { ...S, ...s }; } catch { /* starts fresh */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* private window */ } };

// Units: everything is kept in L/s, mm, Pa/m and m/s
const U = { one: [1, '', '', 1, 1], q: [2.11888, 'L/s', 'cfm', 0, 0], len: [1 / 25.4, 'mm', 'in', 0, 1], pd: [1 / 8.1723, 'Pa/m', 'in.wg/100 ft', 2, 3], v: [196.85, 'm/s', 'fpm', 1, 0], rough: [1 / 304.8, 'mm', 'ft', 3, 5], rho: [1 / 16.0185, 'kg/m³', 'lb/ft³', 3, 4] };
const show = (k, x, extra = 0) => (S.ip ? x * U[k][0] : x).toLocaleString('en-CA', { maximumFractionDigits: U[k][S.ip ? 4 : 3] + (S.ip ? 0 : extra), useGrouping: false }), unit = (k) => U[k][S.ip ? 2 : 1], back = (k, t) => num(t) / (S.ip ? U[k][0] : 1);

// Darcy-Weisbach, with Haaland's friction factor
function flow(w, h, q = S.q) {
  const round = h == null, a = w / 1000, b = (h ?? w) / 1000, A = round ? Math.PI * a * a / 4 : a * b, D = round ? a : 2 * a * b / (a + b), v = q / 1000 / A, Re = v * D * S.rho / 1.81e-5;
  const f = Re < 2300 ? 64 / Re : (-1.8 * Math.log10((S.rough / 1000 / D / 3.7) ** 1.11 + 6.9 / Re)) ** -2;
  return { v, pd: f / D * S.rho * v * v / 2 };
}
const passes = (r, L) => (S.apply === 'v' || r.pd <= L.pd * 1.0001) && (S.apply === 'pd' || r.v <= L.v * 1.0001);
// The smallest standard size that meets the limits
function smallest(L) { const step = (S.shape === 'rect' ? 2 : 1) * (S.ip ? 25.4 : 25), h = S.shape === 'rect' ? S.h : null; if (!S.q || h === 0) return 0; for (let x = step * (S.shape === 'rect' ? 2 : 4); x <= 4000; x += step) if (passes(flow(x, h), L)) return x; return 0; }

const el = (tag, cls, parent, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; parent?.append(e); return e; };
function inputs() {
  document.querySelectorAll('#duct [data-in]').forEach((i) => { if (i !== document.activeElement) i.value = S[i.dataset.in] ? show(i.dataset.u, S[i.dataset.in]) : ''; }); document.querySelectorAll('#duct [data-unit]').forEach((e) => { e.textContent = unit(e.dataset.unit); });
  document.querySelectorAll('#duct [data-set]').forEach((b) => { const [k, v] = b.dataset.set.split(':'); b.setAttribute('aria-pressed', String(S[k]) === v); });
  const find = S.mode === 'find', rect = S.shape === 'rect'; $('#duct-w').hidden = find || !rect; $('#duct-h').hidden = !rect; $('#duct-d').hidden = find || rect;
}
function rules() {
  const spots = $('#duct-spots'), table = $('#duct-rules'); spots.replaceChildren(); table.replaceChildren();
  S.rules.forEach((r, i) => {
    const b = el('button', '', spots, r.name || 'Unnamed'); b.type = 'button'; b.setAttribute('aria-pressed', i === S.rule); b.addEventListener('click', () => { S.rule = i; draw(); });
    const tr = el('tr', '', table), cell = (k, label) => { const x = el('input', '', el('td', '', tr)); x.type = 'text'; x.setAttribute('aria-label', `${label}, row ${i + 1}`); x.value = k === 'name' ? r.name : show(k, r[k], k === 'v' ? 1 : 0); if (k === 'name') x.maxLength = 24; else x.inputMode = 'decimal'; x.addEventListener('input', () => { if (k === 'name') { r.name = x.value; b.textContent = x.value || 'Unnamed'; } else { const n = back(k, x.value); x.toggleAttribute('aria-invalid', !n); if (n) r[k] = n; } draw(true); }); x.addEventListener('blur', () => { x.removeAttribute('aria-invalid'); if (k !== 'name') x.value = show(k, r[k], k === 'v' ? 1 : 0); }); };
    cell('name', 'Name'); cell('pd', 'Friction limit'); cell('v', 'Velocity limit');
    const x = el('button', 'cut', el('td', '', tr), '×'); x.type = 'button'; x.setAttribute('aria-label', `Remove ${r.name || 'row ' + (i + 1)}`); x.disabled = S.rules.length < 2; x.addEventListener('click', () => { S.rules.splice(i, 1); S.rule = Math.max(0, S.rule - (S.rule >= i ? 1 : 0)); draw(); $('#duct-add').focus(); });
  });
}
function result() {
  const L = S.rules[S.rule], rect = S.shape === 'rect', find = S.mode === 'find', min = smallest(L), len = (x) => show('len', x), name = (w) => (rect ? `${len(w)} × ${len(S.h)}` : `Ø ${len(w)}`) + ' ' + unit('len');
  const w = find ? min : rect ? S.w : S.d, h = rect ? S.h : null, ok = S.q && w && h !== 0, r = ok ? flow(w, h) : null, ar = ok && rect ? Math.max(w, h) / Math.min(w, h) : 1, good = r && passes(r, L);
  $('#duct-size').textContent = ok ? name(w) : '–'; let msg, state = 'none';
  if (!S.q) msg = 'Enter an airflow.'; else if (rect && !S.h) msg = 'Enter a height.'; else if (!find && !w) msg = `Enter a ${rect ? 'width' : 'diameter'}.`; else if (!ok) msg = 'No standard size is big enough. Try a taller duct or a higher limit.';
  else if (!good) { state = 'bad'; const over = []; if (S.apply !== 'v' && r.pd > L.pd * 1.0001) over.push('friction'); if (S.apply !== 'pd' && r.v > L.v * 1.0001) over.push('velocity'); msg = `Too small: ${over.join(' and ')} over the limit.` + (min ? ` Use at least ${name(min)}.` : ''); }
  else if (ar > S.aspect) { state = 'warn'; msg = `Meets the limits, but it’s very flat at ${ar.toFixed(1)}:1. Try ${w > h ? 'a taller' : 'a shorter'} duct.`; } else { state = 'good'; msg = find ? 'Smallest standard size that meets the limits.' : min && min < w ? `Meets the limits. The smallest that does is ${name(min)}.` : 'Meets the limits.'; }
  const m = $('#duct-msg'); m.textContent = msg; m.dataset.state = state;
  for (const k of ['v', 'pd']) { const used = S.apply === 'both' || S.apply === k, over = r && used && r[k] > L[k] * 1.0001; $(`#duct-${k}`).textContent = r ? `${show(k, r[k], k === 'v' ? 1 : 0)} ${unit(k)}` : '–'; $(`#duct-${k}-max`).textContent = used ? `limit ${show(k, L[k], k === 'v' ? 1 : 0)}` : 'no limit used'; const bar = $(`#duct-${k}-bar`); bar.style.width = r ? Math.min(100, r[k] / L[k] * 100) + '%' : 0; bar.dataset.over = !!over; }
  $('#duct-eq').textContent = ok && rect ? `Same friction as a round duct of ${len(1.3 * (w * h) ** .625 / (w + h) ** .25)} ${unit('len')}. Aspect ratio ${ar.toFixed(1)}:1.` : '';
  // The section, drawn to scale
  const svg = $('#duct-svg'); if (!ok) { svg.innerHTML = ''; return; } const k = Math.min(210 / w, 104 / (h ?? w)), W = w * k, H = (h ?? w) * k, x = 150 - W / 2, y = 98 - H / 2, line = 'stroke="var(--muted)" stroke-width="1.5" fill="none"';
  svg.innerHTML = (rect ? `<rect x="${x}" y="${y}" width="${W}" height="${H}" rx="2"` : `<circle cx="150" cy="98" r="${W / 2}"`) + ' fill="var(--bg)" stroke="var(--accent)" stroke-width="4"/>' + `<path ${line} d="M${x} ${y - 10}V${y - 20}M${x + W} ${y - 10}V${y - 20}M${x} ${y - 15}H${x + W}"/><text x="150" y="${y - 22}" text-anchor="middle">${len(w)}</text>` + (rect ? `<path ${line} d="M${x - 10} ${y}H${x - 20}M${x - 10} ${y + H}H${x - 20}M${x - 15} ${y}V${y + H}"/><text x="${x - 24}" y="${y + H / 2 + 5}" text-anchor="end">${len(h)}</text>` : '');
}
function draw(typing) { if (!typing) rules(); else document.querySelectorAll('#duct-spots button').forEach((b, i) => b.setAttribute('aria-pressed', i === S.rule)); inputs(); result(); save(); }

document.querySelectorAll('#duct [data-in]').forEach((i) => { i.addEventListener('input', () => { const n = back(i.dataset.u, i.value); if (n || i.dataset.need == null) S[i.dataset.in] = n; result(); save(); }); i.addEventListener('blur', inputs); });
document.querySelectorAll('#duct [data-set]').forEach((b) => b.addEventListener('click', () => {
  const [k, v] = b.dataset.set.split(':'); if (k === 'ip') { const to = v === 'true'; if (to !== S.ip) { S.ip = to; const g = to ? 25.4 : 25; for (const n of ['w', 'h', 'd']) S[n] = Math.round(S[n] / g) * g; } } else { if (k === 'mode' && v === 'check' && S.mode === 'find') { const m = smallest(S.rules[S.rule]); if (m) S[S.shape === 'rect' ? 'w' : 'd'] = m; } S[k] = v; } draw();
}));
$('#duct-add').addEventListener('click', () => { S.rules.push({ name: 'New location', pd: .8, v: 5 }); S.rule = S.rules.length - 1; draw(); const x = $('#duct-rules tr:last-child input'); x.focus(); x.select(); });
$('#duct-reset').addEventListener('click', () => { Object.assign(S, copy(START), { rule: 2 }); draw(); });
S.rule = Math.min(S.rule, S.rules.length - 1); draw();
// For the duct in the workbench: the same maths, limits and units
window.ductSizer = {
  size: (n) => n * (S.ip ? 25.4 : 25), text: (k, x) => `${show(k, x, k === 'v' ? 1 : 0)} ${unit(k)}`, limits: () => ({ ...S.rules[S.rule], use: S.apply }),
  test: (q, d) => { const L = S.rules[S.rule], r = flow(d, null, q); return { ...r, ok: passes(r, L), fast: S.apply !== 'pd' && r.v > L.v * 1.0001 }; },
  open: (q, d) => { Object.assign(S, { mode: 'check', shape: 'round', q, d }); draw(); }
}; document.querySelector('#duct').classList.add('live');
