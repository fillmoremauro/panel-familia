/* Centro Familiar — panel de la heladera conectado a Home Assistant */
'use strict';

const VERSION = '0.2.0';
const CFG_KEY = 'centro_familiar_cfg';
const ha = new HAClient();
const $app = document.getElementById('app');
const $layer = document.getElementById('layer');

/* ================================================================ utilidades */
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LS = {
  get: (k) => { try { return localStorage.getItem('cf_' + k); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem('cf_' + k, v); } catch {} },
  del: (k) => { try { localStorage.removeItem('cf_' + k); } catch {} },
};
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const pad2 = (n) => String(n).padStart(2, '0');
const hhmm = (d) => `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
const ymd = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const fname = (id) => { const s = ha.states[id]; return (s && s.attributes.friendly_name) || id; };
function pinHash(p) { let h = 2166136261; for (const c of 'cf:' + p) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0).toString(16); }
function localISO(d) {
  const off = -d.getTimezoneOffset();
  const sign = off >= 0 ? '+' : '-';
  return `${ymd(d)}T${hhmm(d)}:00${sign}${pad2(Math.floor(Math.abs(off) / 60))}:${pad2(Math.abs(off) % 60)}`;
}
function parseHADate(s) {
  if (!s) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); }
  return new Date(s);
}
const COND = {
  'sunny': 'Soleado', 'clear-night': 'Despejado', 'partlycloudy': 'Algo nublado', 'cloudy': 'Nublado', 'rainy': 'Lluvia',
  'pouring': 'Lluvia fuerte', 'lightning': 'Tormenta', 'lightning-rainy': 'Tormenta', 'fog': 'Niebla', 'windy': 'Ventoso',
  'windy-variant': 'Ventoso', 'snowy': 'Nieve', 'snowy-rainy': 'Aguanieve', 'hail': 'Granizo', 'exceptional': 'Alerta',
};
const CAL_COLORS = ['#7C8CFF', '#FFA25C', '#C084FC', '#34D399', '#F472B6', '#38BDF8'];
const SVG = {
  home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg>',
  map: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4l-6 2v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14"/></svg>',
  list: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/></svg>',
  cal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
  tv: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><rect x="3" y="5" width="18" height="12" rx="2"/><path d="M8 21h8"/></svg>',
  gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  timer: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M9 2h6"/></svg>',
  check: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5 9-10"/></svg>',
  sun: '<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="#E8A317" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  cloud: '<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="#6B6576" stroke-width="2" stroke-linecap="round"><path d="M7 18a4.5 4.5 0 0 1-.6-9A6 6 0 0 1 18 9.5a4 4 0 0 1-.5 8.5z"/></svg>',
  rain: '<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="#1C6E9C" stroke-width="2" stroke-linecap="round"><path d="M7 15a4.5 4.5 0 0 1-.6-9A6 6 0 0 1 18 6.5a4 4 0 0 1-.5 8.5zM8 19l-1 2M12 19l-1 2M16 19l-1 2"/></svg>',
};
function weatherIcon(c, size = 30) {
  const sz = `width="${size}" height="${size}"`;
  const sun = '<circle cx="12" cy="12" r="4.6" fill="#FFC83D" stroke="#E8A317" stroke-width="1.6"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4L6 18M18 6l1.4-1.4" stroke="#E8A317" stroke-width="1.8" stroke-linecap="round"/>';
  const cloud = (x = 0, y = 0, f = '#E7EBF2', st = '#9AA5B8') => `<path transform="translate(${x},${y})" d="M7.5 19a4.5 4.5 0 0 1-.6-9 6 6 0 0 1 11.3 1.6A3.8 3.8 0 0 1 17.6 19z" fill="${f}" stroke="${st}" stroke-width="1.6" stroke-linejoin="round"/>`;
  const drops = '<path d="M9 20.5l-1 2M13 20.5l-1 2M17 20.5l-1 2" stroke="#3F8FD2" stroke-width="1.8" stroke-linecap="round"/>';
  const g = (inner) => `<svg ${sz} viewBox="0 0 24 24" fill="none" aria-hidden="true">${inner}</svg>`;
  switch (c) {
    case 'sunny': return g(sun);
    case 'clear-night': return g('<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" fill="#FFE59A" stroke="#C99A1E" stroke-width="1.6" stroke-linejoin="round"/>');
    case 'partlycloudy': return g('<g transform="translate(-3,-3) scale(.8)">' + sun + '</g>' + cloud(1, 1));
    case 'rainy': case 'pouring': return g(cloud(0, -2.5, '#DDE3EC', '#8592A8') + drops);
    case 'lightning': case 'lightning-rainy': return g(cloud(0, -2.5, '#D3D9E3', '#6F7B91') + '<path d="M13 17l-2.5 4h3L11 24" stroke="#E8A317" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>');
    case 'fog': return g(cloud(0, -3) + '<path d="M5 20h14M7 23h10" stroke="#9AA5B8" stroke-width="1.8" stroke-linecap="round"/>');
    case 'snowy': case 'snowy-rainy': case 'hail': return g(cloud(0, -2.5) + '<path d="M9 21h.01M13 21h.01M17 21h.01" stroke="#6FA8DC" stroke-width="3" stroke-linecap="round"/>');
    case 'windy': case 'windy-variant': return g('<path d="M3 9h11a3 3 0 1 0-3-3M3 14h15a3 3 0 1 1-3 3M3 19h8" stroke="#7E8AA0" stroke-width="1.9" stroke-linecap="round" fill="none"/>');
    default: return g(cloud());
  }
}
const dayShort = (d) => cap(d.toLocaleDateString('es-AR', { weekday: 'short' }).replace('.', ''));

/* ================================================================ estado */
const S = {
  view: 'loading', error: '', tab: 'inicio', listTab: 'shopping',
  cfg: null, form: null,
  events: [], eventsLoaded: false,
  lists: { shopping: [], pendientes: [] }, listsLoaded: false,
  forecast: [], hourly: [],
  modal: null, pinBuf: '', pinCb: null, unlockedUntil: 0,
  timer: null, alarm: false, saver: false, lastTouch: Date.now(),
  camTick: Date.now(),
};

/* ================================================================ arranque */
async function boot() {
  const token = LS.get('token');
  if (!token) { S.view = 'setup'; render(); return; }
  S.view = 'loading'; render();
  try {
    await ha.connect(token);
  } catch (e) {
    S.view = 'setup'; S.error = e.message; render(); return;
  }
  try {
    S.cfg = await ha.getUserData(CFG_KEY);
  } catch { S.cfg = null; }
  if (!S.cfg) {
    S.cfg = autoConfig();
    await saveCfg(false);
    S.view = 'main';
    S.modal = { type: 'newpin', step: 1 }; S.pinBuf = '';
  } else {
    // completar puntos del plano que falten (equipos nuevos)
    const auto = autoMapPlano(ha.states);
    for (const k of Object.keys(auto)) if (!(k in S.cfg.plano)) S.cfg.plano[k] = auto[k];
    S.view = 'main';
  }
  render();
  refreshAll();
}

function autoConfig() {
  const todos = ha.entities('todo');
  const nm = (s) => normalizeName(s.attributes.friendly_name || s.entity_id);
  const shopping = (todos.find((t) => /bring|compra|shopping|super/.test(nm(t))) || todos.find((t) => !/pendiente/.test(nm(t))) || {}).entity_id || '';
  const pend = (todos.find((t) => /pendiente/.test(nm(t))) || {}).entity_id || '';
  return {
    v: 1,
    family: 'Nuestra casa',
    pinHash: null,
    calendars: ha.entities('calendar').map((e) => e.entity_id),
    shopping, pendientes: pend,
    weather: (ha.entities('weather')[0] || {}).entity_id || '',
    plano: autoMapPlano(ha.states),
    tvs: ha.entities('media_player').map((e) => e.entity_id),
    countdowns: [{ title: 'Bombinhas', date: '2027-01-04' }, { title: 'Navidad', date: '2026-12-25' }],
    cenas: {},
    scenes: [
      { name: 'Buenas noches', style: 'dark', actions: [['parque', false], ['pileta_luz', false], ['contrafrente', false]] },
      { name: 'Noche de pileta', style: 'water', actions: [['pileta_luz', true], ['parque', true]] },
    ],
    saverMin: 3,
  };
}

async function saveCfg(toastOk = true) {
  try {
    await ha.setUserData(CFG_KEY, S.cfg);
    if (toastOk) toast('Guardado');
  } catch (e) { toast('No se pudo guardar: ' + e.message, true); }
}

/* ================================================================ datos */
async function refreshAll() { await Promise.allSettled([refreshEvents(), refreshLists(), refreshWeather()]); render(); }

async function refreshEvents() {
  const cals = (S.cfg.calendars || []).filter((c) => ha.states[c]);
  if (!cals.length) { S.events = []; S.eventsLoaded = true; return; }
  const start = startOfDay(new Date());
  const end = addDays(start, 15);
  try {
    const r = await ha.callService('calendar', 'get_events', { start_date_time: localISO(start), end_date_time: localISO(end) }, { entity_id: cals }, true);
    const resp = (r && r.response) || {};
    const out = [];
    cals.forEach((cal, i) => {
      for (const ev of ((resp[cal] || {}).events || [])) {
        const s = parseHADate(ev.start), e = parseHADate(ev.end);
        out.push({ cal, color: CAL_COLORS[i % CAL_COLORS.length], summary: ev.summary || '(sin título)', start: s, end: e, allDay: /^\d{4}-\d{2}-\d{2}$/.test(ev.start), location: ev.location || '' });
      }
    });
    out.sort((a, b) => a.start - b.start);
    S.events = out;
  } catch (e) { console.warn('calendario', e); }
  S.eventsLoaded = true;
}

async function refreshLists() {
  const ids = [S.cfg.shopping, S.cfg.pendientes].filter((x) => x && ha.states[x]);
  if (!ids.length) { S.listsLoaded = true; return; }
  try {
    const r = await ha.callService('todo', 'get_items', { status: ['needs_action', 'completed'] }, { entity_id: ids }, true);
    const resp = (r && r.response) || {};
    S.lists.shopping = (resp[S.cfg.shopping] || {}).items || [];
    S.lists.pendientes = (resp[S.cfg.pendientes] || {}).items || [];
  } catch (e) { console.warn('listas', e); }
  S.listsLoaded = true;
}

async function refreshWeather() {
  const w = S.cfg.weather;
  if (!w || !ha.states[w]) return;
  try {
    const r = await ha.callService('weather', 'get_forecasts', { type: 'daily' }, { entity_id: w }, true);
    S.forecast = (((r && r.response) || {})[w] || {}).forecast || [];
  } catch (e) { console.warn('clima', e); }
  try {
    const r2 = await ha.callService('weather', 'get_forecasts', { type: 'hourly' }, { entity_id: w }, true);
    S.hourly = (((r2 && r2.response) || {})[w] || {}).forecast || [];
  } catch (e) { S.hourly = []; }
}

setInterval(() => { if (ha.connected && S.view === 'main') refreshEvents().then(render); }, 5 * 60 * 1000);
setInterval(() => { if (ha.connected && S.view === 'main') refreshWeather().then(render); }, 30 * 60 * 1000);
setInterval(() => { if (ha.connected && S.view === 'main') refreshLists().then(render); }, 60 * 1000);

/* ================================================================ equipos */
function puntoEntity(id) { return S.cfg && S.cfg.plano ? S.cfg.plano[id] : null; }
function puntoMissing(id) { const ent = puntoEntity(id); return !ent || !ha.states[ent] ? 'sin asignar' : 'sin conexión'; }
function puntoState(id) {
  const ent = puntoEntity(id);
  const s = ent && ha.states[ent];
  if (!s || s.state === 'unavailable' || s.state === 'unknown') return 'na';
  if (s.entity_id.startsWith('vacuum.')) return s.state === 'cleaning' ? 'cleaning' : 'off';
  if (s.entity_id.startsWith('camera.')) return 'off';
  return s.state === 'on' ? 'on' : 'off';
}
async function setEntity(ent, on) {
  const dom = ent.split('.')[0];
  try { await ha.callService(dom, on === undefined ? 'toggle' : (on ? 'turn_on' : 'turn_off'), {}, { entity_id: ent }); }
  catch (e) { toast(e.message, true); }
}
function tapPunto(id) {
  const p = PLANO_PUNTOS.find((x) => x.id === id);
  const ent = puntoEntity(id);
  if (!ent || !ha.states[ent]) { toast(`"${p.label}" no está asignado. Revisalo en Ajustes → Plano.`, true); return; }
  if (p.kind === 'camera') { S.modal = { type: 'camera', ent }; renderLayer(); return; }
  if (p.kind === 'vacuum') { S.modal = { type: 'vacuum', ent }; renderLayer(); return; }
  const go = () => setEntity(ent);
  if (p.protected) requirePin(go, `${p.label}: ${puntoState(id) === 'on' ? 'apagar' : 'prender'}`); else go();
}
async function runScene(i) {
  const sc = S.cfg.scenes[i];
  for (const [pid, on] of sc.actions) { const ent = puntoEntity(pid); if (ent && ha.states[ent]) await setEntity(ent, on); }
  toast(`Escena "${sc.name}" lista`);
}

/* ================================================================ PIN */
function requirePin(cb, why = '') {
  if (Date.now() < S.unlockedUntil) { cb(); return; }
  S.pinBuf = ''; S.pinCb = cb; S.modal = { type: 'pin', why }; renderLayer();
}

/* ================================================================ temporizador */
let audioCtx = null, alarmInt = null;
function beep() {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.frequency.value = 880; o.connect(g); g.connect(audioCtx.destination);
    g.gain.setValueAtTime(0.25, audioCtx.currentTime); g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.5);
    o.start(); o.stop(audioCtx.currentTime + 0.5);
  } catch {}
}
function startTimer(min, label) {
  try { audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)(); } catch {}
  S.timer = { end: Date.now() + min * 60000, label: label || `${min} min` };
  S.modal = null; render();
}
function timerLeft() { return S.timer ? Math.max(0, S.timer.end - Date.now()) : 0; }
function fmtLeft(ms) { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${pad2(s % 60)}`; }

/* ================================================================ protector de pantalla */
setInterval(() => {
  const min = (S.cfg && S.cfg.saverMin) || 0;
  if (S.view === 'main' && min > 0 && !S.saver && !S.modal && !S.alarm && Date.now() - S.lastTouch > min * 60000) { S.saver = true; renderLayer(); }
  // reloj y temporizador
  if (S.timer && timerLeft() === 0 && !S.alarm) {
    S.alarm = true; S.saver = false;
    alarmInt = setInterval(beep, 900); beep();
    try { navigator.vibrate && navigator.vibrate([400, 200, 400]); } catch {}
    renderLayer();
  }
  tickClock();
}, 1000);
function tickClock() {
  const n = new Date();
  document.querySelectorAll('[data-clock]').forEach((el) => { el.textContent = hhmm(n); });
  document.querySelectorAll('[data-timer]').forEach((el) => { el.textContent = fmtLeft(timerLeft()); });
}

/* ================================================================ render */
let renderQueued = false;
function render() {
  if (isTyping()) { renderQueued = true; return; }
  renderQueued = false;
  let h = '';
  if (S.view === 'loading') h = `<div class="setup"><h1>Conectando con la casa…</h1><p class="muted">Un momento.</p></div>`;
  else if (S.view === 'setup') h = viewSetup();
  else h = header() + `<main class="view">${viewTab()}</main>` + nav();
  $app.innerHTML = h;
  renderLayer();
  tickClock();
}
const isTyping = () => { const a = document.activeElement; return a && ['INPUT', 'TEXTAREA', 'SELECT'].includes(a.tagName) && $app.contains(a); };
document.addEventListener('focusout', () => setTimeout(() => { if (renderQueued) render(); }, 50));
ha.onStates = () => { if (S.view !== 'main') return; if (!render._raf) render._raf = requestAnimationFrame(() => { render._raf = null; render(); }); };
ha.onStatus = (st) => { if (S.view === 'main') { const d = document.querySelector('[data-conn]'); if (d) d.className = 'dot' + (st === 'online' ? '' : ' off'); if (st === 'online') refreshAll(); } };

function viewSetup() {
  return `<div class="setup">
    <h1>Centro familiar</h1>
    <p class="muted">Para conectar este equipo con Home Assistant, pegá la <b>llave (token)</b> que creaste en tu perfil de Home Assistant → Seguridad → Tokens de acceso de larga duración.</p>
    <input id="tokenIn" type="password" placeholder="Pegá acá el token" autocomplete="off">
    ${S.error ? `<p style="color:var(--bad);font-weight:800">${esc(S.error)}</p>` : ''}
    <button class="btn" data-act="token-save">Conectar</button>
    <p class="muted small">La llave queda guardada solo en este equipo.</p>
  </div>`;
}

function header() {
  const n = new Date();
  const w = S.cfg.weather && ha.states[S.cfg.weather];
  const today = S.forecast[0];
  const wchip = w ? `<button class="chip" data-act="weather-open">${weatherIcon(w.state, 34)}<div><div style="font-size:22px;font-weight:900;line-height:1">${Math.round(w.attributes.temperature)}°</div><div class="small muted" style="font-weight:700">${esc(COND[w.state] || w.state)}${today && today.temperature != null ? ` · máx ${Math.round(today.temperature)}°` : ''}</div></div></button>` : '';
  const tchip = S.timer ? `<button class="chip" data-act="timer-open" style="background:var(--amber-soft);color:var(--amber);border-color:rgba(255,181,71,.35)">${SVG.timer.replace('<svg', '<svg width="22" height="22"')}<span data-timer>${fmtLeft(timerLeft())}</span></button>` : '';
  return `<header class="top">
    <div class="clock" data-clock>${hhmm(n)}</div>
    <div class="date"><b>${esc(cap(n.toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' })))}</b><span class="muted small" style="font-weight:700"><i data-conn class="dot${ha.connected ? '' : ' off'}" style="display:inline-block;margin-right:6px"></i>${esc(S.cfg.family)}</span></div>
    <div class="grow"></div>
    ${tchip}
    <button class="iconbtn" data-act="timer-open" aria-label="Temporizador">${SVG.timer}</button>
    ${wchip}
    <button class="iconbtn" data-act="settings" aria-label="Ajustes">${SVG.gear}</button>
  </header>`;
}

function nav() {
  const it = [['inicio', 'Inicio', SVG.home], ['casa', 'Casa', SVG.map], ['listas', 'Listas', SVG.list], ['calendario', 'Calendario', SVG.cal], ['teles', 'Teles', SVG.tv]];
  return `<nav class="nav">${it.map(([id, l, ic]) => `<button class="${S.tab === id ? 'on' : ''}" data-act="tab" data-tab="${id}">${ic}<span>${l}</span></button>`).join('')}</nav>`;
}

function viewTab() {
  switch (S.tab) {
    case 'casa': return viewCasa();
    case 'listas': return viewListas();
    case 'calendario': return viewCalendario();
    case 'teles': return viewTeles();
    case 'ajustes': return viewAjustes();
    default: return viewInicio();
  }
}

/* ---------------- inicio */
function eventRow(ev, now, highlight) {
  const t = ev.allDay ? 'Todo el día' : hhmm(ev.start);
  let tag = '';
  if (highlight && !ev.allDay) {
    const mins = Math.round((ev.start - now) / 60000);
    tag = ev.start <= now && ev.end > now ? 'AHORA' : mins < 60 ? `EN ${mins} MIN` : '';
  }
  return `<div class="ev${highlight ? ' next' : ''}"><div class="t" style="${ev.allDay ? 'font-size:12px' : ''}">${t}</div><div class="c" style="background:${ev.color}"></div><div class="s">${esc(ev.summary)}</div>${tag ? `<span class="tag">${tag}</span>` : ''}</div>`;
}
function countdownsHtml() {
  const today = startOfDay(new Date());
  const list = (S.cfg.countdowns || []).map((c) => ({ ...c, days: Math.round((parseHADate(c.date) - today) / 86400000) })).filter((c) => c.days >= 0).sort((a, b) => a.days - b.days).slice(0, 2);
  if (!list.length) return '';
  return `<div class="cds">${list.map((c, i) => `<span class="cd${i ? ' g' : ''}"><b>${c.days === 0 ? '¡Hoy!' : c.days}</b> ${c.days === 0 ? '' : c.days === 1 ? 'día' : 'días'} · ${esc(c.title)}</span>`).join('')}</div>`;
}
function weatherCard() {
  const w = S.cfg.weather && ha.states[S.cfg.weather];
  if (!w) return '';
  const days = S.forecast.slice(0, 6);
  const t0 = days[0] || {};
  return `<button class="card wcard" data-act="weather-open">
    <div class="wnow">${weatherIcon(w.state, 58)}
      <div class="grow"><div class="wt">${Math.round(w.attributes.temperature)}°</div><div class="wc">${esc(COND[w.state] || w.state)}</div></div>
      <div class="wmm">${t0.temperature != null ? `<b>${Math.round(t0.temperature)}°</b>` : ''}${t0.templow != null ? `<span>${Math.round(t0.templow)}°</span>` : ''}${t0.precipitation_probability != null ? `<em>${Math.round(t0.precipitation_probability)}% lluvia</em>` : ''}</div>
    </div>
    <div class="wdays">${days.map((d, i) => { const dt = new Date(d.datetime); return `<div class="wd"><span>${i === 0 ? 'Hoy' : dayShort(dt)}</span>${weatherIcon(d.condition, 30)}<b>${Math.round(d.temperature)}°</b><small>${d.templow != null ? Math.round(d.templow) + '°' : ''}</small></div>`; }).join('')}</div>
  </button>`;
}
function viewInicio() {
  const now = new Date();
  const today = startOfDay(now), tomorrow = addDays(today, 1);
  const todays = S.events.filter((e) => e.start < tomorrow && (e.end > now || e.allDay && e.end > today));
  const nextIdx = todays.findIndex((e) => !e.allDay && e.end > now);
  const tmr = S.events.filter((e) => e.start >= tomorrow && e.start < addDays(tomorrow, 1)).slice(0, 2);
  let evHtml = todays.length ? todays.slice(0, 4).map((e, i) => eventRow(e, now, i === nextIdx)).join('') : `<div class="empty">${S.eventsLoaded ? 'Hoy no hay nada en el calendario' : 'Cargando…'}</div>`;
  if (tmr.length && todays.length < 4) evHtml += `<div class="small muted" style="font-weight:900;margin-top:4px">MAÑANA</div>` + tmr.slice(0, 4 - todays.length).map((e) => eventRow(e, now, false)).join('');
  const cena = (S.cfg.cenas || {})[now.getDay()] || '';

  const lights = PLANO_PUNTOS.filter((p) => p.kind === 'light');
  const tiles = lights.map((p) => { const st = puntoState(p.id); return `<button class="tile${st === 'on' ? ' on' : ''}${st === 'na' ? ' na' : ''}" data-act="plano" data-id="${p.id}">${esc(p.label)}<span class="st">${st === 'on' ? 'ON' : st === 'na' ? '—' : 'OFF'}</span></button>`; }).join('');
  const vac = puntoEntity('martita') && ha.states[puntoEntity('martita')];
  const robot = vac ? `<div class="robot"><div class="grow"><b>Martita</b><span class="small muted" style="font-weight:700">${esc(vacText(vac))}</span></div><button class="btn sm dark" data-act="vac" data-cmd="${vac.state === 'cleaning' ? 'return_to_base' : 'start'}">${vac.state === 'cleaning' ? 'A la base' : 'A limpiar'}</button></div>` : '';

  return `<div class="cols3">
    <div class="stack">
      ${weatherCard()}
      <section class="card grow1">
        <div class="card-h"><h2>Hoy</h2>${countdownsHtml()}</div>
        <div style="display:flex;flex-direction:column;gap:2px">${evHtml}</div>
        <div class="dinner"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M5 3v8a3 3 0 0 0 6 0V3M8 3v18M16 21V3c2.5 0 4 2 4 6s-1.5 5-4 5"/></svg><div><small>CENA DE HOY</small><b>${cena ? esc(cena) : '<span class="muted" style="font-weight:700">Sin cargar · Ajustes → Cenas</span>'}</b></div></div>
      </section>
    </div>
    <section class="card">
      <div class="card-h"><h2>Casa</h2><button class="small" style="font-weight:900;color:var(--primary)" data-act="tab" data-tab="casa">Ver plano →</button></div>
      <div class="row2">${(S.cfg.scenes || []).map((s, i) => `<button class="btn sm ${s.style === 'dark' ? 'dark' : 'soft'}" style="min-height:46px" data-act="scene" data-i="${i}">${esc(s.name)}</button>`).join('')}</div>
      <div class="tiles">${tiles}</div>
      ${robot}
    </section>
    ${listCard(true)}
  </div>`;
}
function vacText(v) {
  const m = { docked: 'En la base', cleaning: 'Limpiando', returning: 'Volviendo a la base', idle: 'Esperando', paused: 'En pausa', error: 'Tiene un problema' };
  const b = v.attributes.battery_level;
  return (m[v.state] || v.state) + (b != null ? ` · ${b}%` : '');
}

/* ---------------- listas */
function listItems(key, limit) {
  const items = S.lists[key] || [];
  const open = items.filter((i) => i.status === 'needs_action');
  const done = items.filter((i) => i.status === 'completed').slice(0, 8);
  const row = (it, isDone) => `<div class="item${isDone ? ' done' : ''}"><button class="chk" data-act="item-toggle" data-list="${key}" data-uid="${esc(it.uid)}" aria-label="Marcar">${isDone ? SVG.check : ''}</button><div class="s">${esc(it.summary)}${it.description ? `<small>${esc(it.description)}</small>` : ''}${it.due ? `<small>${esc(fmtDue(it.due))}</small>` : ''}</div>${isDone ? `<button class="x" data-act="item-del" data-list="${key}" data-uid="${esc(it.uid)}" aria-label="Borrar">×</button>` : ''}</div>`;
  if (!S.listsLoaded) return '<div class="empty">Cargando…</div>';
  const ent = key === 'shopping' ? S.cfg.shopping : S.cfg.pendientes;
  if (!ent || !ha.states[ent]) return `<div class="empty">${key === 'shopping' ? 'Elegí la lista de compras en Ajustes' : 'Creá la lista "Pendientes de la casa" en Home Assistant y elegila en Ajustes'}</div>`;
  let h = open.length ? (limit ? open.slice(0, limit) : open).map((i) => row(i, false)).join('') : '<div class="empty">¡Nada pendiente!</div>';
  if (limit && open.length > limit) h += `<button class="small muted" style="font-weight:900;text-align:left;padding:4px 8px" data-act="tab" data-tab="listas">+${open.length - limit} más →</button>`;
  if (!limit && done.length) h += `<div class="small muted" style="font-weight:900;margin-top:8px">HECHOS</div>` + done.map((i) => row(i, true)).join('');
  return h;
}
function fmtDue(d) { const x = parseHADate(d); return x ? 'Para el ' + x.toLocaleDateString('es-AR', { weekday: 'short', day: 'numeric', month: 'short' }) : ''; }
const ITEM_ICONS = [
  ['leche', '🥛'], ['yogur', '🥛'], ['carne', '🥩'], ['asado', '🥩'], ['milanesa', '🥩'], ['pollo', '🍗'], ['pescado', '🐟'], ['jamon', '🍖'], ['salame', '🍖'],
  ['aceite', '🫒'], ['azucar', '🍬'], ['harina', '🌾'], ['jugo', '🧃'], ['jabon ropa', '🧺'], ['jabon', '🧼'], ['detergente', '🧴'], ['lavandina', '🧴'], ['shampoo', '🧴'],
  ['pan', '🍞'], ['huevo', '🥚'], ['yerba', '🧉'], ['cafe', '☕'], ['te ', '🍵'], ['queso', '🧀'], ['manteca', '🧈'], ['galletit', '🍪'], ['sal', '🧂'],
  ['banana', '🍌'], ['manzana', '🍎'], ['naranja', '🍊'], ['limon', '🍋'], ['frutilla', '🍓'], ['uva', '🍇'], ['fruta', '🍎'], ['tomate', '🍅'], ['papa', '🥔'],
  ['cebolla', '🧅'], ['ajo', '🧄'], ['lechuga', '🥬'], ['zanahoria', '🥕'], ['verdura', '🥦'], ['palta', '🥑'], ['choclo', '🌽'], ['arroz', '🍚'], ['fideo', '🍝'], ['pasta', '🍝'],
  ['agua', '💧'], ['gaseosa', '🥤'], ['coca', '🥤'], ['cerveza', '🍺'], ['vino', '🍷'], ['papel', '🧻'], ['servillet', '🧻'], ['pañal', '👶'], ['helado', '🍦'], ['chocolate', '🍫'],
  ['pizza', '🍕'], ['hamburgues', '🍔'], ['salchicha', '🌭'], ['miel', '🍯'], ['mermelada', '🍯'], ['dulce de leche', '🍯'], ['cereal', '🥣'], ['avena', '🥣'], ['galleta', '🍪'], ['pila', '🔋'], ['comida perro', '🐶'], ['perro', '🐶'], ['gato', '🐱'],
];
function itemIcon(name) {
  const n = ' ' + normalizeName(name) + ' ';
  for (const [k, e] of ITEM_ICONS) if (n.includes(' ' + k) || n.includes(k + ' ')) return `<span class="ic">${e}</span>`;
  return `<span class="letter">${esc((name || '?').trim().charAt(0).toUpperCase())}</span>`;
}
function shopTiles(limit) {
  if (!S.listsLoaded) return '<div class="empty">Cargando…</div>';
  if (!S.cfg.shopping || !ha.states[S.cfg.shopping]) return '<div class="empty">Elegí la lista de compras en Ajustes</div>';
  const items = S.lists.shopping || [];
  const open = items.filter((i) => i.status === 'needs_action');
  const recent = items.filter((i) => i.status === 'completed').slice(0, limit ? 0 : 12);
  const tile = (it, rec) => `<button class="gtile${rec ? ' recent' : ''}" data-act="item-toggle" data-list="shopping" data-uid="${esc(it.uid)}">${itemIcon(it.summary)}<span class="nm">${esc(it.summary)}</span>${it.description ? `<small>${esc(it.description)}</small>` : ''}</button>`;
  let h = open.length ? `<div class="gtiles">${(limit ? open.slice(0, limit) : open).map((i) => tile(i, false)).join('')}</div>` : '<div class="empty">¡No falta nada! 🎉</div>';
  if (limit && open.length > limit) h += `<button class="small" style="font-weight:900;color:var(--primary);text-align:left" data-act="tab" data-tab="listas">Ver las ${open.length} cosas →</button>`;
  if (recent.length) h += `<div class="small muted" style="font-weight:900;margin-top:10px">RECIENTES · tocá para volver a agregar</div><div class="gtiles">${recent.map((i) => tile(i, true)).join('')}</div>`;
  return h;
}
function listCard(compact) {
  const k = S.listTab;
  const nOpen = (key) => (S.lists[key] || []).filter((i) => i.status === 'needs_action').length;
  return `<section class="card">
    <div class="seg"><button class="${k === 'shopping' ? 'on' : ''}" data-act="listtab" data-k="shopping">Compras · ${nOpen('shopping')}</button><button class="${k === 'pendientes' ? 'on' : ''}" data-act="listtab" data-k="pendientes">Pendientes · ${nOpen('pendientes')}</button></div>
    <div class="items">${k === 'shopping' ? shopTiles(compact ? 9 : 0) : listItems(k, compact ? 6 : 0)}</div>
    <form class="add" data-form="add" data-list="${k}"><input name="t" placeholder="${k === 'shopping' ? 'Necesito…' : 'Nuevo pendiente…'}" autocomplete="off"><button class="btn" type="submit">Agregar</button></form>
  </section>`;
}
function viewListas() {
  const col = (key, title) => {
    const n = (S.lists[key] || []).filter((i) => i.status === 'needs_action').length;
    return `<section class="card"><div class="card-h"><h2>${title}</h2><span>${n} pendientes</span></div>
      <form class="add" data-form="add" data-list="${key}"><input name="t" placeholder="${key === 'shopping' ? 'Ej: leche' : 'Ej: pintar la reja'}" autocomplete="off"><button class="btn" type="submit">Agregar</button></form>
      <div class="items">${key === 'shopping' ? shopTiles(0) : listItems(key, 0)}</div></section>`;
  };
  return `<div class="cols3" style="grid-template-columns:minmax(0,1.6fr) minmax(0,1fr)">${col('shopping', 'Compras')}${col('pendientes', 'Pendientes de la casa')}</div>`;
}

/* ---------------- casa */
function viewCasa() {
  const group = (kinds, title, note = '') => {
    const ps = PLANO_PUNTOS.filter((p) => kinds.includes(p.kind));
    return `<section class="card"><div class="card-h"><h2>${title}</h2><span>${note}</span></div><div class="tiles">${ps.map((p) => {
      const st = puntoState(p.id);
      return `<button class="tile ${p.kind}${st === 'on' ? ' on' : ''}${st === 'na' ? ' na' : ''}" data-act="plano" data-id="${p.id}">${esc(p.label)}${p.protected ? ' 🔒' : ''}<span class="st">${st === 'on' ? 'ON' : st === 'na' ? puntoMissing(p.id) : 'OFF'}</span></button>`;
    }).join('')}</div></section>`;
  };
  const cams = PLANO_PUNTOS.filter((p) => p.kind === 'camera' && puntoEntity(p.id) && ha.states[puntoEntity(p.id)]);
  const camHtml = cams.length ? `<section class="card"><div class="card-h"><h2>Cámaras</h2></div><div class="cams">${cams.map((p) => { const ent = puntoEntity(p.id); return `<button class="cam" data-act="plano" data-id="${p.id}"><img src="${camUrl(ent)}" alt=""><span>${esc(p.label)}</span></button>`; }).join('')}</div></section>` : '';
  const vac = puntoEntity('martita') && ha.states[puntoEntity('martita')];
  const robot = vac ? `<section class="card"><div class="card-h"><h2>Martita</h2><span>${esc(vacText(vac))}</span></div><div class="row2"><button class="btn ok" data-act="vac" data-cmd="start">A limpiar</button><button class="btn ghost" data-act="vac" data-cmd="return_to_base">A la base</button></div></section>` : '';
  return `<div class="casa">
    <section class="card plano-card">${renderPlanoSVG(puntoState)}</section>
    <div class="side">
      <section class="card"><div class="card-h"><h2>Escenas</h2></div><div class="row2">${(S.cfg.scenes || []).map((s, i) => `<button class="btn ${s.style === 'dark' ? 'dark' : 'soft'}" data-act="scene" data-i="${i}">${esc(s.name)}</button>`).join('')}</div></section>
      ${group(['light'], 'Luces', 'tocá en el plano o acá')}
      ${group(['pump'], 'Pileta y agua', 'con PIN de adulto')}
      ${robot}
      ${camHtml}
    </div>
  </div>`;
}
function camUrl(ent) { const s = ha.states[ent]; if (!s) return ''; return `/api/camera_proxy/${ent}?token=${encodeURIComponent(s.attributes.access_token || '')}&t=${S.camTick}`; }

/* ---------------- calendario */
function viewCalendario() {
  const today = startOfDay(new Date());
  let h = '';
  for (let i = 0; i < 14; i++) {
    const d = addDays(today, i), n = addDays(d, 1);
    const evs = S.events.filter((e) => e.start < n && e.end > d);
    if (!evs.length && i > 1) continue;
    const label = i === 0 ? 'Hoy' : i === 1 ? 'Mañana' : cap(d.toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' }));
    h += `<div class="day"><h3>${esc(label)}</h3>${evs.length ? evs.map((e) => eventRow(e, new Date(), false)).join('') : '<div class="muted small" style="font-weight:700;padding:4px 10px">Nada</div>'}</div>`;
  }
  const legend = (S.cfg.calendars || []).filter((c) => ha.states[c]).map((c, i) => `<span class="chip" style="padding:5px 12px;font-size:13px"><i class="dot" style="background:${CAL_COLORS[i % CAL_COLORS.length]}"></i>${esc(fname(c))}</span>`).join(' ');
  return `<section class="card scroll" style="height:100%">
    <div class="card-h"><h2>Próximas dos semanas</h2><button class="btn sm" data-act="ev-new">+ Nuevo evento</button></div>
    <div style="display:flex;gap:8px;flex-wrap:wrap">${legend}</div>
    ${S.eventsLoaded ? h : '<div class="empty">Cargando…</div>'}
  </section>`;
}

/* ---------------- teles */
function viewTeles() {
  const tvs = (S.cfg.tvs || []).filter((t) => ha.states[t]);
  if (!tvs.length) return `<section class="card"><div class="card-h"><h2>Teles</h2></div><div class="empty">Todavía no hay teles conectadas.<br>En Home Assistant: Configuración → Dispositivos y servicios → "Descubiertos" → Agregar (Android TV / Google Cast).<br>Después elegilas en Ajustes → Teles.</div></section>`;
  const cards = tvs.map((id) => {
    const s = ha.states[id], a = s.attributes;
    const on = !['off', 'unavailable', 'standby'].includes(s.state);
    const what = a.app_name || a.media_title || a.source || '';
    const stTxt = { off: 'Apagada', on: 'Prendida', playing: 'Reproduciendo', paused: 'En pausa', idle: 'Prendida', standby: 'En espera', unavailable: 'Sin conexión' }[s.state] || s.state;
    return `<section class="card tv${on ? ' on' : ''}">
      <div class="card-h"><h2>${esc(a.friendly_name || id)}</h2><span class="state">${esc(stTxt)}</span></div>
      ${what ? `<div class="muted" style="font-weight:800">${esc(what)}</div>` : ''}
      <button class="btn ${on ? 'bad' : 'ok'}" data-act="tv" data-id="${id}" data-cmd="${on ? 'turn_off' : 'turn_on'}">${on ? 'Apagar' : 'Prender'}</button>
      <div class="tvctl">
        <button data-act="tv" data-id="${id}" data-cmd="volume_down" aria-label="Bajar volumen">−</button>
        <button data-act="tv" data-id="${id}" data-cmd="volume_up" aria-label="Subir volumen">+</button>
        <button data-act="tv" data-id="${id}" data-cmd="volume_mute" aria-label="Silenciar">${a.is_volume_muted ? '🔈' : '🔇'}</button>
        <button data-act="tv" data-id="${id}" data-cmd="media_play_pause" aria-label="Pausa">⏯</button>
      </div>
    </section>`;
  }).join('');
  return `<div style="display:flex;flex-direction:column;gap:16px">
    <div class="row2" style="max-width:520px"><button class="btn bad" data-act="tv-all-off">Apagar todas las teles</button></div>
    <div class="tvs">${cards}</div></div>`;
}

/* ---------------- ajustes */
function viewAjustes() {
  const f = S.form;
  const opts = (dom, sel, allowNone = true) => (allowNone ? `<option value="">— ninguno —</option>` : '') + ha.entities(dom).map((e) => `<option value="${e.entity_id}" ${e.entity_id === sel ? 'selected' : ''}>${esc(e.attributes.friendly_name || e.entity_id)}</option>`).join('');
  const optsMulti = (doms, sel) => `<option value="">— ninguno —</option>` + doms.flatMap((d) => ha.entities(d)).map((e) => `<option value="${e.entity_id}" ${e.entity_id === sel ? 'selected' : ''}>${esc(e.attributes.friendly_name || e.entity_id)}</option>`).join('');
  const DAYS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
  return `<div class="settings">
    <section class="card">
      <div class="card-h"><h2>General</h2><span>v${VERSION}</span></div>
      <label class="field">Nombre de la casa<input data-f="family" value="${esc(f.family)}"></label>
      <label class="field">Protector de pantalla (minutos sin tocar, 0 = nunca)<input data-f="saverMin" inputmode="numeric" value="${esc(f.saverMin)}"></label>
      <label class="field">Lista de compras<select data-f="shopping">${opts('todo', f.shopping)}</select></label>
      <label class="field">Pendientes de la casa<select data-f="pendientes">${opts('todo', f.pendientes)}</select></label>
      <label class="field">Clima<select data-f="weather">${opts('weather', f.weather)}</select></label>
      <div class="field">Calendarios que se muestran<div class="checks">${ha.entities('calendar').map((e) => `<label><input type="checkbox" data-fl="calendars" value="${e.entity_id}" ${f.calendars.includes(e.entity_id) ? 'checked' : ''}>${esc(e.attributes.friendly_name || e.entity_id)}</label>`).join('') || '<span class="muted">No hay calendarios</span>'}</div></div>
      <div class="field">Teles<div class="checks">${ha.entities('media_player').map((e) => `<label><input type="checkbox" data-fl="tvs" value="${e.entity_id}" ${f.tvs.includes(e.entity_id) ? 'checked' : ''}>${esc(e.attributes.friendly_name || e.entity_id)}</label>`).join('') || '<span class="muted">No hay teles conectadas todavía</span>'}</div></div>
    </section>
    <section class="card">
      <div class="card-h"><h2>Plano de la casa</h2><span>qué equipo es cada punto</span></div>
      ${PLANO_PUNTOS.map((p) => `<div class="maprow"><span>${esc(p.label)}</span><select data-fp="${p.id}">${optsMulti(p.domains, f.plano[p.id])}</select></div>`).join('')}
      <div class="card-h" style="margin-top:8px"><h2>Cuentas regresivas</h2></div>
      ${f.countdowns.map((c, i) => `<div class="row2"><input class="field" style="min-height:44px;border-radius:12px;border:2px solid var(--line);padding:0 10px" data-fc="${i}" data-k="title" value="${esc(c.title)}"><input type="date" style="min-height:44px;border-radius:12px;border:2px solid var(--line);padding:0 10px" data-fc="${i}" data-k="date" value="${esc(c.date)}"><button class="btn sm ghost" style="flex:0" data-act="cd-del" data-i="${i}">×</button></div>`).join('')}
      <button class="btn sm soft" data-act="cd-add">+ Agregar fecha</button>
    </section>
    <section class="card">
      <div class="card-h"><h2>Cenas de la semana</h2></div>
      ${[1, 2, 3, 4, 5, 6, 0].map((d) => `<div class="maprow"><span>${DAYS[d]}</span><input style="min-height:42px;border-radius:12px;border:2px solid var(--line);padding:0 10px" data-fd="${d}" value="${esc((f.cenas || {})[d] || '')}" placeholder="Ej: milanesas con puré"></div>`).join('')}
    </section>
    <section class="card">
      <div class="card-h"><h2>Seguridad</h2></div>
      <button class="btn ghost" data-act="pin-change">Cambiar PIN de adulto</button>
      <button class="btn ghost" data-act="token-reset">Cambiar la llave (token) de este equipo</button>
      <div class="row2" style="margin-top:auto"><button class="btn ghost" data-act="settings-cancel">Cancelar</button><button class="btn" data-act="settings-save">Guardar</button></div>
    </section>
  </div>`;
}

/* ================================================================ capa (modales) */
function renderLayer() {
  let h = '';
  const m = S.modal;
  if (m) {
    let body = '';
    if (m.type === 'pin' || m.type === 'newpin') {
      const title = m.type === 'newpin' ? (m.step === 1 ? 'Creá el PIN de adulto' : 'Repetí el PIN') : 'PIN de adulto';
      const sub = m.type === 'newpin' ? 'Protege los Ajustes, la bomba y el filtro. 4 números.' : (m.why || '');
      body = `<h2 style="text-align:center">${title}</h2><p class="muted" style="text-align:center;margin:0;font-weight:700">${esc(sub)}</p>
        <div class="pindots" id="pindots">${[0, 1, 2, 3].map((i) => `<i class="${i < S.pinBuf.length ? 'on' : ''}"></i>`).join('')}</div>
        <div class="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button data-act="pin" data-n="${n}">${n}</button>`).join('')}<button data-act="${m.type === 'newpin' ? 'noop' : 'close'}" style="font-size:15px">${m.type === 'newpin' ? '' : 'Cancelar'}</button><button data-act="pin" data-n="0">0</button><button data-act="pin-del">⌫</button></div>`;
    } else if (m.type === 'weather') {
      const w = S.cfg.weather && ha.states[S.cfg.weather];
      const hours = S.hourly.filter((h) => new Date(h.datetime) > new Date(Date.now() - 3600000)).slice(0, 12);
      const days = S.forecast.slice(0, 7);
      const lo = Math.min(...days.map((d) => d.templow ?? d.temperature)), hi = Math.max(...days.map((d) => d.temperature));
      body = `<div class="wnow">${w ? weatherIcon(w.state, 64) : ''}<div class="grow"><div class="wt">${w ? Math.round(w.attributes.temperature) + '°' : ''}</div><div class="wc">${w ? esc(COND[w.state] || w.state) : ''}${w && w.attributes.humidity != null ? ` · Humedad ${Math.round(w.attributes.humidity)}%` : ''}${w && w.attributes.wind_speed != null ? ` · Viento ${Math.round(w.attributes.wind_speed)} km/h` : ''}</div></div></div>
        ${hours.length ? `<div class="hours">${hours.map((h) => { const d = new Date(h.datetime); return `<div class="hr"><span>${pad2(d.getHours())} h</span>${weatherIcon(h.condition, 28)}<b>${Math.round(h.temperature)}°</b>${h.precipitation_probability ? `<em>${Math.round(h.precipitation_probability)}%</em>` : '<em>&nbsp;</em>'}</div>`; }).join('')}</div>` : ''}
        <div class="wlist">${days.map((d, i) => { const dt = new Date(d.datetime); const a = d.templow ?? d.temperature, b = d.temperature; const l = ((a - lo) / Math.max(1, hi - lo)) * 100, r = ((b - lo) / Math.max(1, hi - lo)) * 100; return `<div class="wrow"><span class="dn">${i === 0 ? 'Hoy' : dayShort(dt)}</span>${weatherIcon(d.condition, 30)}<em>${d.precipitation_probability ? Math.round(d.precipitation_probability) + '%' : ''}</em><small>${d.templow != null ? Math.round(d.templow) + '°' : ''}</small><div class="bar"><i style="left:${l}%;width:${Math.max(6, r - l)}%"></i></div><b>${Math.round(b)}°</b></div>`; }).join('')}</div>
        <button class="btn ghost" data-act="close">Cerrar</button>`;
    } else if (m.type === 'timer') {
      body = `<h2>Temporizador</h2>
        ${S.timer ? `<div class="chip" style="justify-content:center;font-size:44px;font-weight:300;background:var(--amber-soft);color:var(--amber)"><span data-timer>${fmtLeft(timerLeft())}</span></div><div class="row2"><button class="btn ghost" data-act="timer-add" data-m="1">+1 min</button><button class="btn bad" data-act="timer-stop">Cancelar</button></div>` : ''}
        <div class="presets">${[1, 3, 5, 10, 12, 15, 20, 30, 45].map((n) => `<button data-act="timer-start" data-m="${n}">${n} min</button>`).join('')}</div>
        <button class="btn ghost" data-act="close">Cerrar</button>`;
    } else if (m.type === 'camera') {
      body = `<h2>${esc(fname(m.ent))}</h2><img src="${camUrl(m.ent)}" alt="" style="width:100%;border-radius:16px;background:#000;min-height:200px"><button class="btn ghost" data-act="close">Cerrar</button>`;
    } else if (m.type === 'vacuum') {
      const v = ha.states[m.ent];
      body = `<h2>Martita</h2><p class="muted" style="margin:0;font-weight:800">${esc(v ? vacText(v) : '')}</p><div class="row2"><button class="btn ok" data-act="vac" data-cmd="start">A limpiar</button><button class="btn ghost" data-act="vac" data-cmd="return_to_base">A la base</button></div><button class="btn ghost" data-act="close">Cerrar</button>`;
    } else if (m.type === 'event') {
      const f = m.f;
      const writable = (S.cfg.calendars || []).filter((c) => ha.states[c]);
      body = `<h2>Nuevo evento</h2>
        <label class="field">Qué<input data-ef="summary" value="${esc(f.summary)}" placeholder="Ej: Dentista Mica"></label>
        <label class="field">Calendario<select data-ef="cal">${writable.map((c) => `<option value="${c}" ${c === f.cal ? 'selected' : ''}>${esc(fname(c))}</option>`).join('')}</select></label>
        <div class="row2"><label class="field">Día<input type="date" data-ef="date" value="${esc(f.date)}"></label><label class="field">Hora<input type="time" data-ef="time" value="${esc(f.time)}"></label><label class="field">Dura (min)<input data-ef="dur" inputmode="numeric" value="${esc(f.dur)}"></label></div>
        <label class="checks"><label><input type="checkbox" data-ef="allDay" ${f.allDay ? 'checked' : ''}>Todo el día</label></label>
        <div class="row2"><button class="btn ghost" data-act="close">Cancelar</button><button class="btn" data-act="ev-save">Guardar</button></div>`;
    }
    h += `<div class="overlay" data-act="overlay"><div class="modal">${body}</div></div>`;
  }
  if (S.saver) {
    const n = new Date();
    const w = S.cfg && S.cfg.weather && ha.states[S.cfg.weather];
    const next = S.events.find((e) => !e.allDay && e.start > n);
    h += `<div class="saver" data-act="wake"><div class="big" data-clock>${hhmm(n)}</div><div class="d">${esc(cap(n.toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' })))}${w ? ` · ${Math.round(w.attributes.temperature)}° ${esc(COND[w.state] || '')}` : ''}</div>${next ? `<div class="n">${esc(next.summary)} · ${next.start.toDateString() === n.toDateString() ? hhmm(next.start) : next.start.toLocaleDateString('es-AR', { weekday: 'long' }) + ' ' + hhmm(next.start)}</div>` : ''}<div style="margin-top:30px;color:#646B7A;font-weight:600">Tocá para usar</div></div>`;
  }
  if (S.alarm) h += `<div class="alarm" data-act="alarm-off"><div class="big">¡Terminó el temporizador!</div><div style="font-size:24px;font-weight:800">${esc(S.timer ? S.timer.label : '')}</div><button class="btn dark" style="min-height:70px;font-size:22px;padding:0 40px">Listo</button></div>`;
  $layer.innerHTML = h;
}

/* ================================================================ toast */
let toastT;
function toast(msg, bad = false) {
  document.querySelectorAll('.toast').forEach((x) => x.remove());
  const el = document.createElement('div'); el.className = 'toast' + (bad ? ' bad' : ''); el.textContent = msg;
  document.body.appendChild(el); clearTimeout(toastT); toastT = setTimeout(() => el.remove(), bad ? 4500 : 2200);
}

/* ================================================================ acciones */
const A = {
  noop() {},
  close() { S.modal = null; S.pinCb = null; renderLayer(); },
  overlay(ds, el, e) { if (e.target === el && S.modal && S.modal.type !== 'newpin') A.close(); },
  wake() { S.saver = false; renderLayer(); },
  'alarm-off'() { S.alarm = false; S.timer = null; clearInterval(alarmInt); render(); },
  tab(ds) {
    if (S.tab === 'ajustes' && ds.tab !== 'ajustes') S.form = null;
    S.tab = ds.tab; render();
  },
  listtab(ds) { S.listTab = ds.k; render(); },
  plano(ds) { tapPunto(ds.id); },
  scene(ds) { runScene(+ds.i); },
  async vac(ds) {
    const ent = puntoEntity('martita'); if (!ent) return;
    try { await ha.callService('vacuum', ds.cmd, {}, { entity_id: ent }); toast(ds.cmd === 'start' ? 'Martita sale a limpiar' : 'Martita vuelve a la base'); } catch (e) { toast(e.message, true); }
    if (S.modal && S.modal.type === 'vacuum') { S.modal = null; renderLayer(); }
  },
  async tv(ds) {
    const s = ha.states[ds.id];
    const data = ds.cmd === 'volume_mute' ? { is_volume_muted: !(s && s.attributes.is_volume_muted) } : {};
    try { await ha.callService('media_player', ds.cmd, data, { entity_id: ds.id }); } catch (e) { toast(e.message, true); }
  },
  async 'tv-all-off'() {
    const tvs = (S.cfg.tvs || []).filter((t) => ha.states[t]);
    try { await ha.callService('media_player', 'turn_off', {}, { entity_id: tvs }); toast('Teles apagadas'); } catch (e) { toast(e.message, true); }
  },
  async 'item-toggle'(ds) {
    const ent = ds.list === 'shopping' ? S.cfg.shopping : S.cfg.pendientes;
    const it = (S.lists[ds.list] || []).find((i) => i.uid === ds.uid); if (!it) return;
    const status = it.status === 'completed' ? 'needs_action' : 'completed';
    it.status = status; render();
    try { await ha.callService('todo', 'update_item', { item: it.uid, status }, { entity_id: ent }); } catch (e) { toast(e.message, true); }
    await refreshLists(); render();
  },
  async 'item-del'(ds) {
    const ent = ds.list === 'shopping' ? S.cfg.shopping : S.cfg.pendientes;
    S.lists[ds.list] = (S.lists[ds.list] || []).filter((i) => i.uid !== ds.uid); render();
    try { await ha.callService('todo', 'remove_item', { item: [ds.uid] }, { entity_id: ent }); } catch (e) { toast(e.message, true); }
    await refreshLists(); render();
  },
  'timer-open'() { S.modal = { type: 'timer' }; renderLayer(); },
  'weather-open'() { S.modal = { type: 'weather' }; renderLayer(); },
  'timer-start'(ds) { startTimer(+ds.m); toast(`Temporizador: ${ds.m} min`); },
  'timer-add'(ds) { if (S.timer) S.timer.end += (+ds.m) * 60000; tickClock(); },
  'timer-stop'() { S.timer = null; S.modal = null; render(); },
  settings() {
    requirePin(() => { S.form = JSON.parse(JSON.stringify(S.cfg)); S.tab = 'ajustes'; S.modal = null; render(); }, 'Para entrar a Ajustes');
  },
  'settings-cancel'() { S.form = null; S.tab = 'inicio'; render(); },
  async 'settings-save'() {
    const f = S.form;
    f.saverMin = Math.max(0, parseInt(f.saverMin, 10) || 0);
    f.countdowns = f.countdowns.filter((c) => c.title && c.date);
    S.cfg = f; S.form = null;
    await saveCfg();
    S.tab = 'inicio'; render(); refreshAll();
  },
  'cd-add'() { S.form.countdowns.push({ title: '', date: '' }); render(); },
  'cd-del'(ds) { S.form.countdowns.splice(+ds.i, 1); render(); },
  'pin-change'() { S.modal = { type: 'newpin', step: 1, change: true }; S.pinBuf = ''; renderLayer(); },
  'token-reset'() {
    if (!confirm('¿Desconectar este equipo? Vas a tener que pegar la llave de nuevo.')) return;
    LS.del('token'); ha.disconnect(); S.view = 'setup'; S.error = ''; S.modal = null; render();
  },
  async 'token-save'() {
    const v = (document.getElementById('tokenIn').value || '').trim();
    if (!v) return;
    LS.set('token', v); S.error = ''; boot();
  },
  pin(ds) {
    if (S.pinBuf.length >= 4) return;
    S.pinBuf += ds.n; renderLayer();
    if (S.pinBuf.length === 4) setTimeout(pinComplete, 120);
  },
  'pin-del'() { S.pinBuf = S.pinBuf.slice(0, -1); renderLayer(); },
  'ev-new'() {
    const cals = (S.cfg.calendars || []).filter((c) => ha.states[c]);
    if (!cals.length) { toast('No hay calendarios elegidos en Ajustes', true); return; }
    const d = new Date(); d.setHours(d.getHours() + 1, 0, 0, 0);
    S.modal = { type: 'event', f: { summary: '', cal: cals[0], date: ymd(d), time: hhmm(d), dur: 60, allDay: false } }; renderLayer();
  },
  async 'ev-save'() {
    const f = S.modal.f;
    if (!f.summary.trim()) { toast('Escribí qué es', true); return; }
    let data;
    if (f.allDay) {
      const [y, m, d] = f.date.split('-').map(Number);
      data = { summary: f.summary.trim(), start_date: f.date, end_date: ymd(new Date(y, m - 1, d + 1)) };
    } else {
      const s = new Date(`${f.date}T${f.time || '09:00'}:00`);
      const e = new Date(s.getTime() + (parseInt(f.dur, 10) || 60) * 60000);
      data = { summary: f.summary.trim(), start_date_time: localISO(s), end_date_time: localISO(e) };
    }
    try {
      await ha.callService('calendar', 'create_event', data, { entity_id: f.cal });
      toast('Evento agendado'); S.modal = null; await refreshEvents(); render();
    } catch (e) { toast('No se pudo agendar: ' + e.message, true); }
  },
};

function pinComplete() {
  const m = S.modal; if (!m) return;
  if (m.type === 'newpin') {
    if (m.step === 1) { m.first = S.pinBuf; m.step = 2; S.pinBuf = ''; renderLayer(); return; }
    if (S.pinBuf !== m.first) { S.pinBuf = ''; m.step = 1; renderLayer(); shake(); toast('No coinciden, probá de nuevo', true); return; }
    S.cfg.pinHash = pinHash(S.pinBuf);
    if (S.form) S.form.pinHash = S.cfg.pinHash;
    saveCfg(false); S.modal = null; S.unlockedUntil = Date.now() + 120000; renderLayer(); toast('PIN guardado');
    return;
  }
  if (m.type === 'pin') {
    if (!S.cfg.pinHash || pinHash(S.pinBuf) === S.cfg.pinHash) {
      S.unlockedUntil = Date.now() + 120000;
      const cb = S.pinCb; S.modal = null; S.pinCb = null; renderLayer(); if (cb) cb();
    } else { S.pinBuf = ''; renderLayer(); shake(); }
  }
}
function shake() { const d = document.getElementById('pindots'); if (d) { d.classList.add('shake'); } try { navigator.vibrate && navigator.vibrate(150); } catch {} }

/* ================================================================ eventos */
document.addEventListener('pointerdown', () => { S.lastTouch = Date.now(); }, true);
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const fn = A[el.dataset.act];
  if (fn) { e.preventDefault(); fn(el.dataset, el, e); }
});
document.addEventListener('submit', async (e) => {
  const f = e.target.closest('form[data-form="add"]');
  if (!f) return;
  e.preventDefault();
  const input = f.querySelector('input');
  const text = input.value.trim();
  if (!text) return;
  const key = f.dataset.list;
  const ent = key === 'shopping' ? S.cfg.shopping : S.cfg.pendientes;
  if (!ent) { toast('Elegí la lista en Ajustes', true); return; }
  input.value = '';
  try { await ha.callService('todo', 'add_item', { item: text }, { entity_id: ent }); toast('Agregado'); } catch (err) { toast(err.message, true); }
  input.blur();
  await refreshLists(); render();
});
document.addEventListener('input', (e) => {
  const el = e.target;
  if (S.form) {
    if (el.dataset.f !== undefined) S.form[el.dataset.f] = el.value;
    if (el.dataset.fp !== undefined) S.form.plano[el.dataset.fp] = el.value;
    if (el.dataset.fd !== undefined) { S.form.cenas = S.form.cenas || {}; S.form.cenas[el.dataset.fd] = el.value; }
    if (el.dataset.fc !== undefined) S.form.countdowns[+el.dataset.fc][el.dataset.k] = el.value;
  }
  if (S.modal && S.modal.type === 'event' && el.dataset.ef !== undefined) S.modal.f[el.dataset.ef] = el.type === 'checkbox' ? el.checked : el.value;
});
document.addEventListener('change', (e) => {
  const el = e.target;
  if (S.form && el.dataset.fl !== undefined) {
    const arr = S.form[el.dataset.fl];
    const i = arr.indexOf(el.value);
    if (el.checked && i < 0) arr.push(el.value);
    if (!el.checked && i >= 0) arr.splice(i, 1);
  }
  if (S.form && (el.dataset.f !== undefined || el.dataset.fp !== undefined)) {
    if (el.dataset.f !== undefined) S.form[el.dataset.f] = el.value;
    if (el.dataset.fp !== undefined) S.form.plano[el.dataset.fp] = el.value;
  }
  if (S.modal && S.modal.type === 'event' && el.dataset.ef !== undefined) S.modal.f[el.dataset.ef] = el.type === 'checkbox' ? el.checked : el.value;
});
document.addEventListener('keydown', (e) => {
  if (S.modal && (S.modal.type === 'pin' || S.modal.type === 'newpin')) {
    if (/^\d$/.test(e.key)) A.pin({ n: e.key });
    else if (e.key === 'Backspace') A['pin-del']();
  }
  if (e.key === 'Enter' && S.view === 'setup') A['token-save']();
});
setInterval(() => { S.camTick = Date.now(); if (S.tab === 'casa' && !S.modal) document.querySelectorAll('.cam img').forEach((img) => { const b = img.closest('[data-id]'); if (b) img.src = camUrl(puntoEntity(b.dataset.id)); }); if (S.modal && S.modal.type === 'camera') { const img = $layer.querySelector('img'); if (img) img.src = camUrl(S.modal.ent); } }, 10000);

boot();
