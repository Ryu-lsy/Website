// Building control screen: six simulated rooms cooled by one air handler
export async function start(open) {
  const host = document.querySelector('#control'), SUPPLY = 13, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const gain = { music: 3.6, experience: 5.2, education: 4.4, about: 3.9, projects: 6, air: 5.4 }; // heat given off in each room
  const zones = [...host.querySelectorAll('.zone')].map((el, i) => {
    const z = { el, gain: gain[el.dataset.zone], set: 22, t: 22.6 - i * .2, sum: .5, open: .5, out: el.querySelector('output'), label: el.querySelector('.zone-set span') };
    el.querySelector('.zone-open').addEventListener('click', () => open(el.dataset.zone));
    const [less, more] = el.querySelectorAll('.zone-set button'), change = (d) => { z.set = Math.min(26, Math.max(18, z.set + d)); less.disabled = z.set === 18; more.disabled = z.set === 26; show(); };
    less.addEventListener('click', () => change(-1)); more.addEventListener('click', () => change(1)); return z;
  });
  // A warm room opens its damper for more cold air; the fan and cooling valve follow the dampers
  function step(dt) {
    for (const z of zones) {
      const e = z.t - z.set, want = z.sum + .35 * e; z.open = Math.min(1, Math.max(.1, want));
      if (want === z.open || (want > 1) !== (e > 0)) z.sum += .06 * e * dt;
      z.t += (z.gain - z.open * (z.t - SUPPLY)) * .12 * dt;
    }
  }
  const pct = (n) => Math.round(n * 100) + '%', valve = host.querySelector('#pt-valve'), fan = host.querySelector('#pt-fan');
  function show() {
    const flow = zones.reduce((a, z) => a + z.open, 0) / zones.length; let f = .25 + .75 * flow; valve.textContent = pct(.1 + .9 * flow); fan.textContent = pct(f); f = Math.round(f * 5) / 5; host.style.setProperty('--fan', f);
    for (const z of zones) {
      z.out.textContent = z.t.toFixed(1) + ' °C'; z.label.textContent = 'Set ' + z.set + '°';
      const d = Math.max(-1, Math.min(1, (z.t - 22) / 4)); z.el.style.setProperty('--tint', `rgb(${d > 0 ? '255 130 70' : '70 170 200'} / ${(.05 + Math.abs(d) * .4).toFixed(2)})`);
    }
  }
  const alarm = host.querySelector('.alarm'), text = host.querySelector('#alarm-text'), ack = host.querySelector('#alarm-ack');
  ack.addEventListener('click', () => { const ok = alarm.classList.toggle('ok'); alarm.querySelector('strong').textContent = ok ? 'Acknowledged' : 'Alarm'; text.textContent = ok ? 'Ryu Lee is still available for hire.' : 'Ryu Lee is available for hire.'; ack.textContent = ok ? 'Reset alarm' : 'Acknowledge'; });
  const ducts = [...host.querySelectorAll('.main-duct, .riser, .link, .vav')].map((d) => still ? null : d.animate([{ backgroundPosition: '0 0' }, { backgroundPosition: d.matches('.main-duct') && innerWidth > 736 || d.matches('.link') ? '-28px 0' : '0 28px' }], { duration: 900, iterations: Infinity }));
  let timer = 0; for (let i = 0; i < 400; i++) step(.1); show();
  const play = () => { clearInterval(timer); timer = setInterval(() => { for (let i = 0; i < 5; i++) step(.1); show(); }, 250); ducts.forEach((d) => d?.play()); };
  const pause = () => { clearInterval(timer); ducts.forEach((d) => d?.pause()); };
  return { fly: async (id) => { if (!id) play(); }, play, pause };
}
