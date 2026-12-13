// The panel (bottom left) and the inspect card (top right). No browser dialogs: everything is in the page.
const el = (tag, attrs = {}, kids = []) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k === 'on') for (const [ev, fn] of Object.entries(v)) e.addEventListener(ev, fn); else if (k === 'text') e.textContent = v; else e.setAttribute(k, v); } for (const c of [].concat(kids)) if (c) e.append(c); return e; };

export function makeUI(handlers) {
  const ui = document.getElementById('ui'), card = document.getElementById('card'), hud = document.getElementById('hud');
  const btn = (label, fn, title = '') => el('button', { title, on: { click: e => { fn(e.currentTarget); e.currentTarget.blur(); } }, text: label });
  const explode = el('input', { type: 'range', min: '0', max: '1', step: '0.001', value: '0' });
  explode.addEventListener('input', () => handlers.explode(+explode.value));
  const speed = el('input', { type: 'range', min: '0', max: '1', step: '0.001', value: '0' });
  speed.addEventListener('input', () => handlers.timelapse(+speed.value));
  const readout = el('div', { class: 'readout' });
  const modeBtn = btn('Walk', b => { const m = handlers.mode(); b.textContent = m === 'walk' ? 'Orbit' : 'Walk'; }, 'Walk about the workshop, or orbit what you look at');
  const tourBtn = btn('Tour', b => b.classList.toggle('on', handlers.tour()), 'A guided look round, about ninety seconds');
  const soundBtn = btn('Sound', b => b.classList.toggle('on', handlers.sound()), 'The tick, the tock and the strike');
  const windBtn = btn('Wind', () => handlers.wind(), 'Wind the clock: eight days');
  const hoodBtn = btn('Hood', b => b.classList.toggle('on', handlers.hood()), 'Slide the hood off the movement');
  ui.append(
    el('h1', { text: "The Clockmaker's Workshop" }),
    el('div', { class: 'buttons' }, [tourBtn, modeBtn, soundBtn, windBtn, hoodBtn]),
    el('div', { class: 'row' }, [el('label', { text: 'Exploded' }), explode]),
    el('div', { class: 'row' }, [el('label', { text: 'Time-lapse' }), speed]),
    readout,
    el('div', { class: 'help', text: 'Drag to turn, scroll to come close, W A S D and Q E to move. Click a part to lift it out; Shift-click a loose one to knock it.' }),
  );
  ui.hidden = false;
  hud.hidden = false;
  function showCard(info, actions = []) {
    card.replaceChildren();
    card.append(el('span', { class: 'close', text: '×', on: { click: () => handlers.closeCard() } }), el('h2', { text: info.label ?? info.name }));
    if (info.kind) card.append(el('div', { class: 'kind', text: info.kind }));
    const rows = (info.rows ?? []).filter(r => r[1] !== undefined && r[1] !== null && r[1] !== '');
    if (rows.length) card.append(el('table', {}, rows.map(([k, v]) => el('tr', {}, [el('td', { text: k }), el('td', { text: String(v) })]))));
    if (info.text) card.append(el('div', { class: 'text', text: info.text }));
    if (actions.length) card.append(el('div', { class: 'actions' }, actions.map(([label, fn]) => btn(label, fn))));
    card.hidden = false;
  }
  return {
    showCard, hideCard() { card.hidden = true; },
    readout(html) { readout.innerHTML = html; },
    hud(text) { hud.textContent = text; },
    setExplode(v) { explode.value = String(v); },
    setTour(on) { tourBtn.classList.toggle('on', on); },
    setHood(on) { hoodBtn.classList.toggle('on', on); },
  };
}
