/* Centro Familiar — panel de la heladera conectado a Home Assistant */
'use strict';

const VERSION = '0.14.1';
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
  music: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>',
  mic: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="2.5" width="6" height="11.5" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3.5M8.5 21.5h7"/></svg>',
  pen: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
  calc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="2" width="16" height="20" rx="2"/><path d="M8 6h8M8 10h0M12 10h0M16 10h0M8 14h0M12 14h0M16 14h0M8 18h0M12 18h0M16 18h0"/></svg>',
  note: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h16v12l-5 5H4z"/><path d="M14 21v-5h5"/></svg>',
  gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  star: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round"><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/></svg>',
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
  timer: null, alarm: false, alarmMsg: null, firedAl: new Set(), saver: false, lastTouch: Date.now(),
  camTick: Date.now(),
  t: null, kid: null, kidSlot: null, tf: null,
  rain: { day: {}, hour: {} }, geo: null, vacRel: {},
  confirm: null, runs: {}, calView: 'lista', calMonth: null, calDay: null, monthEvents: [], monthKey: '',
  music: { station: null, title: '', playing: false, lastRef: null }, musicEdit: false,
  board: [], photos: [], photosAt: 0, photoIdx: 0, photoAt: 0,
  ytResults: [], ytQuery: '', ytLoading: false, ytError: '',
  voice: { open: false, listening: false, busy: false, heard: '', answer: '', error: '', history: [], convId: null },
  calc: { expr: '', res: '' },
  pend: {},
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
  await tLoad();
  try { S.runs = (await ha.getUserData(RUNS_KEY)) || {}; } catch { S.runs = {}; }
  try { S.pend = (await ha.getUserData(PEND_KEY)) || {}; } catch { S.pend = {}; }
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
  if (S.cfg && !S.cfg.stations) { S.cfg.stations = defaultStations(); S.cfg.musicVol = 60; saveCfg(false); }
  await loadBoard();
  if (S.cfg && S.cfg.photos) loadPhotos();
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
    stations: defaultStations(), musicVol: 60, ytKey: '',
    photos: false, shopAlert: 10,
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

async function fetchEvents(start, end) {
  const cals = (S.cfg.calendars || []).filter((c) => ha.states[c]);
  if (!cals.length) return [];
  const r = await ha.callService('calendar', 'get_events', { start_date_time: localISO(start), end_date_time: localISO(end) }, { entity_id: cals }, true);
  const resp = (r && r.response) || {};
  const out = [];
  cals.forEach((cal, i) => {
    for (const ev of ((resp[cal] || {}).events || [])) {
      const s = parseHADate(ev.start), e = parseHADate(ev.end);
      out.push({ cal, color: CAL_COLORS[i % CAL_COLORS.length], summary: ev.summary || '(sin título)', start: s, end: e, allDay: /^\d{4}-\d{2}-\d{2}$/.test(ev.start), location: ev.location || '' });
    }
  });
  return out.sort((a, b) => a.start - b.start);
}
function monthGridStart(m) { const d = new Date(m.getFullYear(), m.getMonth(), 1); return addDays(d, -((d.getDay() + 6) % 7)); }
async function refreshMonth(force) {
  if (!S.calMonth) { const n = new Date(); S.calMonth = new Date(n.getFullYear(), n.getMonth(), 1); }
  const key = ymd(S.calMonth);
  if (!force && S.monthKey === key) return;
  const gs = monthGridStart(S.calMonth);
  try { S.monthEvents = await fetchEvents(gs, addDays(gs, 42)); S.monthKey = key; } catch (e) { console.warn('mes', e); }
}
async function refreshEvents() {
  const cals = (S.cfg.calendars || []).filter((c) => ha.states[c]);
  if (!cals.length) { S.events = []; S.eventsLoaded = true; return; }
  const start = startOfDay(new Date());
  const end = addDays(start, 15);
  if (S.calView === 'mes') refreshMonth(true).then(() => { if (S.tab === 'calendario') render(); });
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

async function refreshRain() {
  try {
    if (!S.geo) { const c = await ha.send({ type: 'get_config' }); if (c && c.latitude != null) S.geo = { lat: c.latitude, lon: c.longitude }; }
    if (!S.geo) return;
    const url = (window.OPEN_METEO_URL || 'https://api.open-meteo.com/v1/forecast') + `?latitude=${S.geo.lat}&longitude=${S.geo.lon}&hourly=precipitation_probability&daily=precipitation_probability_max&timezone=auto&forecast_days=8`;
    const j = await (await fetch(url)).json();
    const day = {}, hour = {};
    (j.daily && j.daily.time || []).forEach((t, i) => { const v = j.daily.precipitation_probability_max[i]; if (v != null) day[t] = v; });
    (j.hourly && j.hourly.time || []).forEach((t, i) => { const v = j.hourly.precipitation_probability[i]; if (v != null) hour[t.slice(0, 13)] = v; });
    S.rain = { day, hour };
  } catch (e) { console.warn('lluvia', e); }
}
function rainDay(f) {
  const d = new Date(f.datetime);
  const v = S.rain.day[ymd(d)];
  if (v != null) return { p: Math.round(v) };
  if (f.precipitation_probability != null) return { p: Math.round(f.precipitation_probability) };
  if (f.precipitation != null) return { mm: f.precipitation };
  return null;
}
function rainHour(f) {
  const d = new Date(f.datetime);
  const v = S.rain.hour[`${ymd(d)}T${pad2(d.getHours())}`];
  if (v != null) return { p: Math.round(v) };
  if (f.precipitation_probability != null) return { p: Math.round(f.precipitation_probability) };
  if (f.precipitation != null) return { mm: f.precipitation };
  return null;
}
const DROP = '<svg width="10" height="12" viewBox="0 0 10 12" aria-hidden="true"><path d="M5 0.6C5 0.6 1 5.2 1 7.7a4 4 0 0 0 8 0C9 5.2 5 0.6 5 0.6z" fill="currentColor"/></svg>';
function rainTxt(r) { if (!r) return ''; if (r.p != null) return `${DROP}${r.p}%`; return r.mm ? `${DROP}${Math.round(r.mm * 10) / 10} mm` : `${DROP}0`; }

async function refreshWeather() {
  refreshRain().then(() => { if (S.view === 'main') render(); });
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
  const back = S.modal && S.modal.type === 'plano' ? S.modal : null;
  if (p.kind === 'camera') { S.modal = { type: 'camera', ent, back }; renderLayer(); return; }
  if (p.kind === 'vacuum') { openVac(ent, back); return; }
  if (p.kind === 'pump') {
    if (puntoState(id) === 'on') { S.modal = { type: 'pump', id, back }; renderLayer(); return; }
    const ask = () => { S.modal = { type: 'pump-on', id, back, f: { min: pumpPresets(id)[2] } }; renderLayer(); };
    if (p.protected) requirePin(ask, `${p.label}: prender`); else ask();
    return;
  }
  const go = () => setEntity(ent);
  if (p.protected) requirePin(go, `${p.label}: ${puntoState(id) === 'on' ? 'apagar' : 'prender'}`); else go();
}
/* ---------------- bombas con temporizador obligatorio */
const RUNS_KEY = 'centro_familiar_runs';
const PEND_KEY = 'centro_familiar_pend';
const PEND_WHO = [['papa', 'Papá', '#7C8CFF'], ['mama', 'Mamá', '#FF9FC2'], ['ambos', 'Los dos', '#34D399']];
const PEND_TAGS = [['urgente', 'Urgente', 'bad'], ['sinapuro', 'Sin apuro', 'muted'], ['repetitiva', 'Repetitiva', 'cyan']];
const pendMeta = (uid) => (S.pend && S.pend[uid]) || {};
let pendBusy = Promise.resolve();
function pendMutate(fn) {
  pendBusy = pendBusy.then(async () => {
    try { const fresh = await ha.getUserData(PEND_KEY); if (fresh && typeof fresh === 'object') S.pend = fresh; } catch {}
    fn(S.pend); render();
    try { await ha.setUserData(PEND_KEY, S.pend); } catch (e) { toast('No se pudo guardar', true); }
  });
  return pendBusy;
}
const pumpPresets = (id) => id === 'filtro' ? [30, 60, 120, 180, 240, 360] : [5, 10, 15, 20, 30, 45, 60];
const saveRuns = () => ha.setUserData(RUNS_KEY, S.runs).catch(() => {});
const pumpLabel = (id) => (PLANO_PUNTOS.find((x) => x.id === id) || {}).label || id;
function guardMinF(f, id) { const g = f.pumpGuard || {}; return g[id] != null ? g[id] : (id === 'bomba' ? 30 : 0); }
function guardMin(id) { const g = (S.cfg.pumpGuard || {}); return g[id] != null ? g[id] : (id === 'bomba' ? 30 : 0); }
async function pumpStart(id, min) {
  const ent = puntoEntity(id); if (!ent) return;
  S.runs[id] = { ent, end: Date.now() + min * 60000, min, start: Date.now() };
  saveRuns();
  await setEntity(ent, true);
  toast(`${pumpLabel(id)}: se apaga sola en ${fmtDur(min)}`);
}
async function pumpStop(id, why) {
  const r = S.runs[id]; const ent = (r && r.ent) || puntoEntity(id);
  delete S.runs[id]; saveRuns();
  if (ent && ha.states[ent] && ha.states[ent].state === 'on') await setEntity(ent, false);
  if (why === 'fin') {
    S.alarmMsg = { title: `💧 Se apagó: ${pumpLabel(id)}`, label: `Pasaron ${fmtDur(r ? r.min : 0)}.${id === 'bomba' ? ' Revisá el tanque.' : ''}` };
    if (!S.alarm) { S.alarm = true; S.saver = false; alarmInt = setInterval(beep, 900); beep(); }
    try { navigator.vibrate && navigator.vibrate([400, 200, 400]); } catch {}
    renderLayer();
  }
  render();
}
function pumpTick() {
  if (!ha.connected || !S.cfg) return;
  for (const p of PLANO_PUNTOS.filter((x) => x.kind === 'pump')) {
    const ent = puntoEntity(p.id), st = ent && ha.states[ent];
    const r = S.runs[p.id];
    if (!st) continue;
    if (r && st.state === 'off' && Date.now() - (r.start || 0) > 15000) { delete S.runs[p.id]; saveRuns(); render(); continue; }
    if (r && Date.now() >= r.end) { pumpStop(p.id, 'fin'); continue; }
    if (!r && st.state === 'on' && guardMin(p.id) > 0) {
      S.runs[p.id] = { ent, end: Date.now() + guardMin(p.id) * 60000, min: guardMin(p.id), start: Date.now(), ext: true };
      saveRuns(); render();
      toast(`${p.label} se prendió desde otro lado: se apaga sola en ${fmtDur(guardMin(p.id))}`);
    }
  }
}
setInterval(pumpTick, 1000);
async function runScene(i) {
  const sc = S.cfg.scenes[i];
  for (const [pid, on] of sc.actions) { const ent = puntoEntity(pid); if (ent && ha.states[ent]) await setEntity(ent, on); }
  toast(`Escena "${sc.name}" lista`);
}

/* ================================================================ PIN */
function requirePin(cb, why = '') {
  if (Date.now() < S.unlockedUntil) { cb(); return; }
  const back = S.modal && S.modal.type === 'plano' ? S.modal : null;
  S.pinBuf = ''; S.pinCb = cb; S.modal = { type: 'pin', why, back }; renderLayer();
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
document.addEventListener('pointerdown', () => { try { audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)(); if (audioCtx.state === 'suspended') audioCtx.resume(); } catch {} }, { passive: true });
function startTimer(min, label) {
  try { audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)(); } catch {}
  S.timer = { end: Date.now() + min * 60000, label: label || `${min} min` };
  S.modal = null; render();
}
function timerLeft() { return S.timer ? Math.max(0, S.timer.end - Date.now()) : 0; }
function fmtLeft(ms) { const s = Math.ceil(ms / 1000); const h = Math.floor(s / 3600); return h ? `${h}:${pad2(Math.floor((s % 3600) / 60))}:${pad2(s % 60)}` : `${Math.floor(s / 60)}:${pad2(s % 60)}`; }
function fmtDur(min) { const t = Math.round(min * 60); const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), sec = t % 60; return [h && `${h} h`, m && `${m} min`, sec && `${sec} seg`].filter(Boolean).join(' ') || '0 min'; }

/* ================================================================ protector de pantalla */
setInterval(() => {
  const min = (S.cfg && S.cfg.saverMin) || 0;
  if (S.view === 'main' && min > 0 && !S.saver && !S.modal && !S.alarm && Date.now() - S.lastTouch > min * 60000) { S.saver = true; S.photoAt = Date.now(); if (S.cfg.photos && (!S.photos.length || Date.now() - (S.photosAt || 0) > 600000)) loadPhotos().then(() => { if (S.saver) renderLayer(); }); renderLayer(); }
  // reloj y temporizador
  const nn = new Date();
  if (S.cfg && S.cfg.alarms && !S.alarm) {
    const hm = hhmm(nn);
    for (const a of S.cfg.alarms) {
      if (!a.on || a.time !== hm || (a.days && !a.days.includes(isoDow(nn)))) continue;
      const key = ymd(nn) + hm + a.id;
      if (S.firedAl.has(key)) continue;
      S.firedAl.add(key);
      S.alarmMsg = { title: `⏰ ${a.time}`, label: a.label || 'Alarma' };
      if (!a.days) { a.on = false; saveCfg(false); }
      S.alarm = true; S.saver = false;
      alarmInt = setInterval(beep, 900); beep();
      try { navigator.vibrate && navigator.vibrate([400, 200, 400]); } catch {}
      renderLayer(); render();
      break;
    }
  }
  if (S.timer && timerLeft() === 0 && !S.alarm) {
    S.alarmMsg = { title: '¡Terminó el temporizador!', label: S.timer.label, timer: true };
    S.alarm = true; S.saver = false;
    alarmInt = setInterval(beep, 900); beep();
    try { navigator.vibrate && navigator.vibrate([400, 200, 400]); } catch {}
    renderLayer();
  }
  if (S.kid && !S.modal && Date.now() - S.lastTouch > 90000) { S.kid = null; render(); }
  if (S.saver && S.photos.length > 1 && Date.now() - (S.photoAt || 0) > 12000) {
    S.photoIdx = (S.photoIdx + 1) % S.photos.length; S.photoAt = Date.now();
    const img = document.getElementById('saverimg');
    if (img) { img.style.opacity = '0'; setTimeout(() => { img.src = S.photos[S.photoIdx]; img.style.opacity = '1'; }, 450); } else renderLayer();
  }
  tickClock();
}, 1000);
function tickClock() {
  const n = new Date();
  document.querySelectorAll('[data-run]').forEach((el) => { const r = S.runs[el.dataset.run]; if (r) el.textContent = fmtLeft(r.end - Date.now()); });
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
  placeMusic();
}
const isTyping = () => { const a = document.activeElement; return a && ['INPUT', 'TEXTAREA', 'SELECT'].includes(a.tagName) && a.type !== 'checkbox' && ($app.contains(a) || $layer.contains(a)); };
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
    ${shopThreshold() > 0 && shopCount() >= shopThreshold() ? `<button class="chip schip" data-act="tab" data-tab="listas"><span class="ce">🛒</span><span>Hora de comprar</span></button>` : ''}
    ${tchip}
    <button class="iconbtn penbtn" data-act="tab" data-tab="mensajes" aria-label="Mensajes y notas">${SVG.pen}${notesCount() ? `<em class="bdg soft">${notesCount()}</em>` : ''}</button>
    ${wchip}
    <button class="iconbtn" data-act="settings" aria-label="Ajustes">${SVG.gear}</button>
  </header>`;
}

function nav() {
  const left = [['inicio', 'Inicio', SVG.home], ['tareas', 'Chicos', SVG.star], ['casa', 'Casa', SVG.map]];
  const right = [['listas', 'Listas', SVG.list], ['calendario', 'Calendario', SVG.cal], ['musica', 'Música', SVG.music]];
  const btn = ([id, l, ic]) => `<button class="${S.tab === id ? 'on' : ''}" data-act="tab" data-tab="${id}">${ic}<span>${l}</span>${id === 'tareas' && pendApprovals() ? `<em class="bdg">${pendApprovals()}</em>` : ''}${id === 'listas' && shopThreshold() > 0 && shopCount() >= shopThreshold() ? '<em class="bdg">!</em>' : ''}</button>`;
  const mic = `<button class="navmic" data-act="voice-open" aria-label="Asistente de voz">${SVG.mic}<span>Asistente</span></button>`;
  return `<nav class="nav">${left.map(btn).join('')}${mic}${right.map(btn).join('')}</nav>`;
}

function viewTab() {
  switch (S.tab) {
    case 'casa': return viewCasa();
    case 'listas': return viewListas();
    case 'calendario': return viewCalendario();
    case 'musica': return viewMusica();
    case 'mensajes': return viewMensajes();
    case 'ajustes': return viewAjustes();
    case 'tareas': return viewTareas();
    case 'tareas-ajustes': return S.tf ? viewTareasAjustes() : viewTareas();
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
      <div class="wmm">${t0.temperature != null ? `<b>${Math.round(t0.temperature)}°</b>` : ''}${t0.templow != null ? `<span>${Math.round(t0.templow)}°</span>` : ''}${rainDay(t0 && t0.datetime ? t0 : { datetime: new Date().toISOString() }) ? `<em>${rainTxt(rainDay(t0 && t0.datetime ? t0 : { datetime: new Date().toISOString() }))} lluvia</em>` : ''}</div>
    </div>
    <div class="wdays">${days.map((d, i) => { const dt = new Date(d.datetime); return `<div class="wd"><span>${i === 0 ? 'Hoy' : dayShort(dt)}</span>${weatherIcon(d.condition, 30)}<b>${Math.round(d.temperature)}°</b><small>${d.templow != null ? Math.round(d.templow) + '°' : ''}</small><em class="rp${(rainDay(d) || {}).p >= 50 ? ' hi' : ''}">${rainTxt(rainDay(d))}</em></div>`; }).join('')}</div>
  </button>`;
}
function viewInicio() {
  const now = new Date();
  const today = startOfDay(now), end = addDays(today, 7);
  const evs = S.events.filter((e) => e.start < end && (e.end > now || (e.allDay && e.end > today)));
  const nextIdx = evs.findIndex((e) => !e.allDay && e.end > now);
  let evHtml = '', last = '';
  evs.slice(0, 16).forEach((e, i) => {
    const d = e.start < today ? today : startOfDay(e.start);
    const key = ymd(d);
    if (key !== last) {
      last = key;
      const lbl = +d === +today ? 'Hoy' : +d === +addDays(today, 1) ? 'Mañana' : cap(d.toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric' }));
      evHtml += `<div class="agday">${esc(lbl)}</div>`;
    }
    evHtml += eventRow(e, now, i === nextIdx);
  });
  if (!evs.length) evHtml = `<div class="empty">${S.eventsLoaded ? 'No hay nada en el calendario esta semana' : 'Cargando…'}</div>`;
  const cena = (S.cfg.cenas || {})[now.getDay()] || '';
  return `<div class="cols3 inicio">
    <section class="card agenda">
      <div class="card-h"><h2>Agenda</h2><button class="small" style="font-weight:800;color:var(--primary)" data-act="tab" data-tab="calendario">Calendario →</button></div>
      ${countdownsHtml()}
      <div class="items">${evHtml}</div>
      <div class="dinner"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M5 3v8a3 3 0 0 0 6 0V3M8 3v18M16 21V3c2.5 0 4 2 4 6s-1.5 5-4 5"/></svg><div><small>CENA DE HOY</small><b>${cena ? esc(cena) : '<span class="muted" style="font-weight:700">Sin cargar · Ajustes → Cenas</span>'}</b></div></div>
    </section>
    <div class="stack">${kidsMini()}${utilCard()}</div>
    <div class="stack">
      <section class="card shopcard">
        <div class="card-h"><h2>Compras</h2><button class="small" style="font-weight:800;color:var(--primary)" data-act="tab" data-tab="listas">Ver todo →</button></div>
        ${shopThreshold() > 0 && shopCount() >= shopThreshold() ? `<button class="shopbanner" data-act="tab" data-tab="listas">🛒 Ya hay ${shopCount()} productos — es hora de ir a comprar</button>` : ''}
        <div class="items">${shopTiles(12)}</div>
        <form class="add" data-form="add" data-list="shopping"><input name="t" placeholder="Necesito…" autocomplete="off"><button class="btn" type="submit">Agregar</button></form>
      </section>
      <section class="card pendcard">
        <div class="card-h"><h2>Pendientes de la casa</h2><span>${(S.lists.pendientes || []).filter((i) => i.status === 'needs_action').length}</span></div>
        <div class="items">${listItems('pendientes', 3)}</div>
        <form class="add" data-form="add" data-list="pendientes"><input name="t" placeholder="Nuevo pendiente…" autocomplete="off"><button class="btn" type="submit">Agregar</button></form>
      </section>
    </div>
  </div>`;
}
function casaMini() {
  const tl = (p) => { const st = puntoState(p.id); return `<button class="tile sm ${p.kind}${st === 'on' ? ' on' : ''}${st === 'na' ? ' na' : ''}" data-act="plano" data-id="${p.id}"><span class="lbl">${esc(p.label)}${p.protected ? ' 🔒' : ''}</span><span class="st"${p.kind === 'pump' && st === 'on' && S.runs[p.id] ? ` data-run="${p.id}"` : ''}>${p.kind === 'pump' && st === 'on' && S.runs[p.id] ? fmtLeft(S.runs[p.id].end - Date.now()) : st === 'on' ? 'ON' : st === 'na' ? '—' : 'OFF'}</span></button>`; };
  const vac = puntoEntity('martita') && ha.states[puntoEntity('martita')];
  const vt = vac ? `<button class="tile sm vacuum${vac.state === 'cleaning' ? ' on' : ''}" data-act="vac-open"><span class="lbl">Martita</span><span class="st">${vac.state === 'cleaning' ? 'LIMPIANDO' : esc(vacText(vac).split(' · ')[0].toUpperCase())}</span></button>` : '';
  return `<section class="card cmini">
    <div class="card-h"><h2>Casa</h2><button class="small" style="font-weight:800;color:var(--primary)" data-act="tab" data-tab="casa">Ver plano →</button></div>
    <div class="tiles three">${PLANO_PUNTOS.filter((p) => p.kind === 'pump').map(tl).join('')}${vt}</div>
  </section>`;
}
function daysTxt(d) {
  if (!d) return 'Una vez';
  if (d === '1234567') return 'Todos los días';
  if (d === '12345') return 'Lunes a viernes';
  if (d === '67') return 'Fin de semana';
  return DOW.filter(([k]) => d.includes(k)).map(([, l]) => l).join(' ');
}
function utilCard() {
  const al = (S.cfg.alarms || []).slice().sort((a, b) => a.time.localeCompare(b.time));
  const timer = S.timer
    ? `<div class="urow run"><span class="uic">${SVG.timer}</span><b class="ubig" data-timer>${fmtLeft(timerLeft())}</b><span class="grow small muted" style="font-weight:700">${esc(S.timer.label)}</span><button class="btn sm ghost" data-act="timer-add" data-m="1">+1 min</button><button class="btn sm bad" data-act="timer-stop" aria-label="Cancelar">✕</button></div>`
    : `<div class="urow"><span class="uic">${SVG.timer}</span><div class="qbtns">${[5, 10, 15, 30].map((n) => `<button data-act="timer-start" data-m="${n}">${n} min</button>`).join('')}<button data-act="timer-open">Otro</button></div></div>`;
  const alarms = al.length ? al.map((a) => `<div class="arow${a.on ? '' : ' off'}"><button class="grow" style="text-align:left;display:flex;align-items:baseline;gap:10px;min-width:0" data-act="al-edit" data-id="${a.id}"><b>${esc(a.time)}</b><span>${esc(a.label || 'Alarma')} · ${esc(daysTxt(a.days))}</span></button><button class="sw${a.on ? ' on' : ''}" data-act="al-toggle" data-id="${a.id}" aria-label="${a.on ? 'Apagar' : 'Prender'} alarma"><i></i></button></div>`).join('') : '<div class="small muted" style="font-weight:600;padding:4px 2px">No hay alarmas</div>';
  return `<section class="card util">
    <div class="card-h"><h2>Utilidades</h2><span>temporizador y alarmas</span></div>
    ${timer}
    <div class="ahead"><b>⏰ Alarmas</b><button class="small" style="font-weight:800;color:var(--primary)" data-act="al-edit" data-id="">+ Nueva</button></div>
    <div class="alist">${alarms}</div>
    <div class="urow"><span class="uic">${SVG.calc}</span><button class="btn sm ghost grow" data-act="calc-open" style="justify-content:flex-start">Abrir calculadora</button></div>
  </section>`;
}
function vacText(v) {
  const m = { docked: 'En la base', cleaning: 'Limpiando', returning: 'Volviendo a la base', idle: 'Esperando', paused: 'En pausa', error: 'Tiene un problema' };
  const b = v.attributes.battery_level;
  return (m[v.state] || v.state) + (b != null ? ` · ${b}%` : '');
}

/* ---------------- listas */
function pendClaim(uid) { return (S.t && S.t.done || []).find((d) => d.pendUid === uid && d.st !== 'no') || null; }
async function completePend(uid) {
  const ent = S.cfg && S.cfg.pendientes;
  const it = (S.lists.pendientes || []).find((i) => i.uid === uid);
  if (!ent || !it || it.status === 'completed') return;
  it.status = 'completed'; render();
  try { await ha.callService('todo', 'update_item', { item: uid, status: 'completed' }, { entity_id: ent }); } catch (e) {}
  try { await refreshLists(); render(); } catch {}
}
function offeredPendsFor(kidId) {
  return (S.lists.pendientes || []).filter((it) => {
    if (it.status !== 'needs_action') return false;
    const m = pendMeta(it.uid); if (!(m.stars > 0)) return false;
    const offered = !(m.kids && m.kids.length) || m.kids.includes(kidId);
    return offered && !pendClaim(it.uid);
  });
}
function pendChips(uid) {
  const m = pendMeta(uid); const out = [];
  const who = PEND_WHO.find((w) => w[0] === m.who);
  if (who) out.push(`<span class="pchip who" style="--pc:${who[2]}">${esc(who[1])}</span>`);
  const tag = PEND_TAGS.find((t) => t[0] === m.tag);
  if (tag) out.push(`<span class="pchip t-${tag[2]}">${esc(tag[1])}</span>`);
  if (m.stars > 0) {
    const c = pendClaim(uid); const k = c && kidById(c.kid);
    if (c && k) out.push(`<span class="pchip ${c.st === 'ok' ? 'star' : 'claim'}">${c.st === 'ok' ? '✓' : '✋'} ${esc(k.name)} ★${m.stars}</span>`);
    else out.push(`<span class="pchip star">★ ${m.stars}</span>`);
  }
  return out.length ? `<span class="pchips">${out.join('')}</span>` : '';
}
function listItems(key, limit) {
  const items = S.lists[key] || [];
  const open = items.filter((i) => i.status === 'needs_action');
  const done = items.filter((i) => i.status === 'completed').slice(0, 8);
  const pendRow = (it, isDone) => { const m = pendMeta(it.uid); return `<div class="item pitem${isDone ? ' done' : ''}"><button class="chk" data-act="item-toggle" data-list="pendientes" data-uid="${esc(it.uid)}" aria-label="Marcar">${isDone ? SVG.check : ''}</button><button class="s pbody" data-act="pend-open" data-uid="${esc(it.uid)}"><span class="ptitle">${esc(it.summary)}</span>${!isDone ? pendChips(it.uid) : ''}${m.note ? `<small>${esc(m.note)}</small>` : ''}${it.due ? `<small>${esc(fmtDue(it.due))}</small>` : ''}</button>${isDone ? `<button class="x" data-act="item-del" data-list="pendientes" data-uid="${esc(it.uid)}" aria-label="Borrar">×</button>` : ''}</div>`; };
  const basicRow = (it, isDone) => `<div class="item${isDone ? ' done' : ''}"><button class="chk" data-act="item-toggle" data-list="${key}" data-uid="${esc(it.uid)}" aria-label="Marcar">${isDone ? SVG.check : ''}</button><div class="s">${esc(it.summary)}${it.description ? `<small>${esc(it.description)}</small>` : ''}${it.due ? `<small>${esc(fmtDue(it.due))}</small>` : ''}</div>${isDone ? `<button class="x" data-act="item-del" data-list="${key}" data-uid="${esc(it.uid)}" aria-label="Borrar">×</button>` : ''}</div>`;
  const row = key === 'pendientes' ? pendRow : basicRow;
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
  const tile = (p) => {
    const st = puntoState(p.id);
    return `<button class="tile sm ${p.kind}${st === 'on' ? ' on' : ''}${st === 'na' ? ' na' : ''}" data-act="plano" data-id="${p.id}"><span class="lbl">${esc(p.label)}${p.protected ? ' 🔒' : ''}</span><span class="st"${p.kind === 'pump' && st === 'on' && S.runs[p.id] ? ` data-run="${p.id}"` : ''}>${p.kind === 'pump' && st === 'on' && S.runs[p.id] ? fmtLeft(S.runs[p.id].end - Date.now()) : st === 'on' ? 'ON' : st === 'na' ? puntoMissing(p.id) : 'OFF'}</span></button>`;
  };
  const lights = PLANO_PUNTOS.filter((p) => p.kind === 'light');
  const pumps = PLANO_PUNTOS.filter((p) => p.kind === 'pump');
  const nOn = lights.filter((p) => puntoState(p.id) === 'on').length;
  const cams = PLANO_PUNTOS.filter((p) => p.kind === 'camera' && puntoEntity(p.id) && ha.states[puntoEntity(p.id)]);
  const camHtml = cams.length ? `<section class="card"><div class="card-h"><h2>Cámaras</h2></div><div class="cams">${cams.map((p) => { const ent = puntoEntity(p.id); return `<button class="cam" data-act="plano" data-id="${p.id}"><img src="${camUrl(ent)}" alt=""><span>${esc(p.label)}</span></button>`; }).join('')}</div></section>` : '';
  const tvs = (S.cfg.tvs || []).filter((t) => ha.states[t]);
  const tvHtml = tvs.length ? `<section class="card"><div class="card-h"><h2>Teles</h2>${tvs.some((id) => !['off', 'unavailable', 'standby'].includes(ha.states[id].state)) ? '<button class="small" style="font-weight:800;color:var(--primary)" data-act="tv-all-off">Apagar todas</button>' : ''}</div><div class="tvlist">${tvs.map((id) => { const st = ha.states[id], a = st.attributes; const on = !['off', 'unavailable', 'standby'].includes(st.state); const what = a.app_name || a.media_title || a.source || ''; return `<div class="tvitem"><div class="tvrow"><div class="grow"><b>${esc(a.friendly_name || id)}</b><span class="small muted" style="font-weight:700">${on ? (what ? esc(what) : 'Prendida') : 'Apagada'}</span></div><button class="btn sm ${on ? 'bad' : 'ok'}" data-act="tv" data-id="${id}" data-cmd="${on ? 'turn_off' : 'turn_on'}">${on ? 'Apagar' : 'Prender'}</button></div>${on ? `<div class="tvctl2"><button data-act="tv" data-id="${id}" data-cmd="volume_down" aria-label="Bajar">−</button><button data-act="tv" data-id="${id}" data-cmd="volume_up" aria-label="Subir">+</button><button data-act="tv" data-id="${id}" data-cmd="volume_mute" aria-label="Silenciar">${a.is_volume_muted ? '🔈' : '🔇'}</button><button data-act="tv" data-id="${id}" data-cmd="media_play_pause" aria-label="Pausa">⏯</button></div>` : ''}</div>`; }).join('')}</div></section>` : '';
  const vac = puntoEntity('martita') && ha.states[puntoEntity('martita')];
  const robot = vac ? `<section class="card"><div class="robot"><div class="grow"><b>Martita</b><span class="small muted" style="font-weight:700">${esc(vacText(vac))}</span></div><button class="btn sm ghost" data-act="vac-open">Opciones</button><button class="btn sm ${vac.state === 'cleaning' ? 'ghost' : 'ok'}" data-act="vac" data-cmd="${vac.state === 'cleaning' ? 'return_to_base' : 'start'}">${vac.state === 'cleaning' ? 'A la base' : 'A limpiar'}</button></div></section>` : '';
  return `<div class="casa">
    <section class="card plano-card"><div class="plano-tap" data-act="plano-zoom">${renderPlanoSVG(puntoState)}</div><button class="pz-btn" data-act="plano-zoom" aria-label="Agrandar el plano"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/></svg></button>
      <div class="plano-hud">
        <div class="hud-n"><b>${nOn}</b><span>${nOn === 1 ? 'luz prendida' : 'luces prendidas'}</span></div>
        ${nOn ? '<button class="btn sm dark" data-act="lights-off">Apagar todas las luces</button>' : ''}
        <div class="hud-sc">${(S.cfg.scenes || []).map((sc, i) => `<button class="btn sm ${sc.style === 'dark' ? 'dark' : 'soft'}" data-act="scene" data-i="${i}">${esc(sc.name)}</button>`).join('')}</div>
        <div class="small muted" style="font-weight:600">Tocá un punto para prender o apagar · tocá el plano para agrandarlo</div>
      </div>
    </section>
    <div class="side">
      <section class="card"><div class="card-h"><h2>Luces</h2></div><div class="tiles two">${lights.map(tile).join('')}</div></section>
      <section class="card"><div class="card-h"><h2>Pileta y agua</h2><span>con PIN</span></div><div class="tiles two">${pumps.map(tile).join('')}</div></section>
      ${robot}
      ${tvHtml}
      ${camHtml}
    </div>
  </div>`;
}
function camUrl(ent) { const s = ha.states[ent]; if (!s) return ''; return `/api/camera_proxy/${ent}?token=${encodeURIComponent(s.attributes.access_token || '')}&t=${S.camTick}`; }

/* ---------------- calendario */
function viewCalendario() {
  const legend = (S.cfg.calendars || []).filter((c) => ha.states[c]).map((c, i) => `<span class="chip" style="padding:5px 12px;font-size:13px"><i class="dot" style="background:${CAL_COLORS[i % CAL_COLORS.length]}"></i>${esc(fname(c))}</span>`).join(' ');
  const seg = `<div class="seg" style="width:240px"><button class="${S.calView !== 'mes' ? 'on' : ''}" data-act="cal-view" data-v="lista">Lista</button><button class="${S.calView === 'mes' ? 'on' : ''}" data-act="cal-view" data-v="mes">Mes</button></div>`;
  if (S.calView === 'mes') return viewMes(seg, legend);
  const today = startOfDay(new Date());
  let h = '';
  for (let i = 0; i < 14; i++) {
    const d = addDays(today, i), n = addDays(d, 1);
    const evs = S.events.filter((e) => e.start < n && e.end > d);
    if (!evs.length && i > 1) continue;
    const label = i === 0 ? 'Hoy' : i === 1 ? 'Mañana' : cap(d.toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' }));
    h += `<div class="day"><h3>${esc(label)}</h3>${evs.length ? evs.map((e) => eventRow(e, new Date(), false)).join('') : '<div class="muted small" style="font-weight:700;padding:4px 10px">Nada</div>'}</div>`;
  }
  return `<section class="card scroll" style="height:100%">
    <div class="card-h"><h2>Próximas dos semanas</h2><div style="display:flex;gap:10px;align-items:center">${seg}<button class="btn sm" data-act="ev-new">+ Nuevo evento</button></div></div>
    <div style="display:flex;gap:8px;flex-wrap:wrap">${legend}</div>
    ${S.eventsLoaded ? h : '<div class="empty">Cargando…</div>'}
  </section>`;
}
function viewMes(seg, legend) {
  if (!S.calMonth) { const n = new Date(); S.calMonth = new Date(n.getFullYear(), n.getMonth(), 1); }
  if (S.monthKey !== ymd(S.calMonth)) refreshMonth().then(() => { if (S.tab === 'calendario') render(); });
  const gs = monthGridStart(S.calMonth), today = startOfDay(new Date());
  const sel = S.calDay ? startOfDay(S.calDay) : today;
  const ready = S.monthKey === ymd(S.calMonth);
  const cells = [];
  const weeks = Math.ceil(((S.calMonth.getDay() + 6) % 7 + new Date(S.calMonth.getFullYear(), S.calMonth.getMonth() + 1, 0).getDate()) / 7);
  for (let i = 0; i < weeks * 7; i++) {
    const d = addDays(gs, i), n = addDays(d, 1);
    const evs = ready ? S.monthEvents.filter((e) => e.start < n && e.end > d) : [];
    const other = d.getMonth() !== S.calMonth.getMonth();
    cells.push(`<button class="mcell${other ? ' other' : ''}${+d === +today ? ' today' : ''}${+d === +sel ? ' sel' : ''}" data-act="cal-day" data-d="${ymd(d)}">
      <span class="mn">${d.getDate()}</span>
      ${evs.slice(0, 3).map((e) => `<span class="mev" style="--c:${e.color}">${e.allDay ? '' : `<b>${hhmm(e.start)}</b> `}${esc(e.summary)}</span>`).join('')}
      ${evs.length > 3 ? `<span class="mmore">+${evs.length - 3} más</span>` : ''}
    </button>`);
  }
  const dn = addDays(sel, 1);
  const dayEvs = ready ? S.monthEvents.filter((e) => e.start < dn && e.end > sel) : [];
  const title = cap(S.calMonth.toLocaleDateString('es-AR', { month: 'long', year: 'numeric' }));
  return `<div class="mes">
    <section class="card mgrid-card">
      <div class="card-h"><div style="display:flex;align-items:center;gap:8px"><button class="iconbtn" data-act="cal-month" data-d="-1" aria-label="Mes anterior">‹</button><h2 style="min-width:190px;text-align:center">${esc(title)}</h2><button class="iconbtn" data-act="cal-month" data-d="1" aria-label="Mes siguiente">›</button><button class="btn sm ghost" data-act="cal-month" data-d="0">Hoy</button></div>${seg}</div>
      <div class="mhead">${['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map((x) => `<span>${x}</span>`).join('')}</div>
      <div class="mgrid" style="grid-template-rows:repeat(${weeks},minmax(0,1fr))">${cells.join('')}</div>
    </section>
    <section class="card scroll">
      <div class="card-h"><h2>${esc(cap(sel.toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' })))}</h2></div>
      ${!ready ? '<div class="empty">Cargando…</div>' : dayEvs.length ? dayEvs.map((e) => eventRow(e, new Date(), false)).join('') : '<div class="empty">Nada este día</div>'}
      <button class="btn" data-act="ev-new" data-date="${ymd(sel)}">+ Evento este día</button>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:auto">${legend}</div>
    </section>
  </div>`;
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
      <label class="checks"><label><input type="checkbox" data-fb="photos" ${f.photos ? 'checked' : ''}>Mostrar fotos de la familia en el protector</label></label>
      ${f.photos ? '<p class="small muted" style="font-weight:600;margin:0">Subí las fotos en Home Assistant → Multimedia (Media) → carpeta Local. Aparecen solas en el protector.</p>' : ''}
      <label class="field">Avisar "hora de comprar" cuando la lista tenga (productos, 0 = nunca)<input data-f="shopAlert" inputmode="numeric" value="${esc(f.shopAlert != null ? f.shopAlert : 10)}"></label>
      <div class="row2"><label class="field">Bomba de agua: si la prenden desde otro lado, apagar a los (min, 0 = no)<input data-fg="bomba" inputmode="numeric" value="${esc(guardMinF(f, 'bomba'))}"></label><label class="field">Filtro pileta: ídem (min, 0 = no)<input data-fg="filtro" inputmode="numeric" value="${esc(guardMinF(f, 'filtro'))}"></label></div>
      <label class="field">Lista de compras<select data-f="shopping">${opts('todo', f.shopping)}</select></label>
      <label class="field">Pendientes de la casa<select data-f="pendientes">${opts('todo', f.pendientes)}</select></label>
      <label class="field">Clima<select data-f="weather">${opts('weather', f.weather)}</select></label>
      <label class="field">Asistente de voz — cerebro (dejá "ninguno" para elegir solo)<select data-f="voiceAgent">${opts('conversation', f.voiceAgent)}</select></label>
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
  const a = document.activeElement;
  if (a && $layer.contains(a) && ['INPUT', 'TEXTAREA'].includes(a.tagName) && S.modal && S.modal._k === renderLayer._k) { renderQueued = true; return; }
  renderLayer._k = S.modal && (S.modal._k = S.modal._k || uid());
  let h = '';
  const m = S.modal;
  if (m) {
    let body = '';
    if (m.type === 'pin' || m.type === 'newpin') {
      const forKid = m.kidIdx !== undefined;
      const title = m.type === 'newpin' ? (m.step === 1 ? (forKid ? `PIN para ${S.tf.kids[m.kidIdx].name}` : 'Creá el PIN de adulto') : 'Repetí el PIN') : (m.kid ? 'Tu PIN' : 'PIN de adulto');
      const sub = m.type === 'newpin' ? (forKid ? 'Lo va a usar para entrar a sus tareas. 4 números.' : 'Protege los Ajustes, la bomba y el filtro. 4 números.') : (m.why || '');
      const locked = m.type === 'newpin' && !forKid && !m.change;
      body = `<h2 style="text-align:center">${title}</h2><p class="muted" style="text-align:center;margin:0;font-weight:700">${esc(sub)}</p>
        <div class="pindots" id="pindots">${[0, 1, 2, 3].map((i) => `<i class="${i < S.pinBuf.length ? 'on' : ''}"></i>`).join('')}</div>
        <div class="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button data-act="pin" data-n="${n}">${n}</button>`).join('')}<button data-act="${locked ? 'noop' : 'close'}" style="font-size:15px">${locked ? '' : 'Cancelar'}</button><button data-act="pin" data-n="0">0</button><button data-act="pin-del">⌫</button></div>`;
    } else if (m.type === 'weather') {
      const w = S.cfg.weather && ha.states[S.cfg.weather];
      const hours = S.hourly.filter((h) => new Date(h.datetime) > new Date(Date.now() - 3600000)).slice(0, 12);
      const days = S.forecast.slice(0, 7);
      const lo = Math.min(...days.map((d) => d.templow ?? d.temperature)), hi = Math.max(...days.map((d) => d.temperature));
      body = `<div class="wnow">${w ? weatherIcon(w.state, 64) : ''}<div class="grow"><div class="wt">${w ? Math.round(w.attributes.temperature) + '°' : ''}</div><div class="wc">${w ? esc(COND[w.state] || w.state) : ''}${w && w.attributes.humidity != null ? ` · Humedad ${Math.round(w.attributes.humidity)}%` : ''}${w && w.attributes.wind_speed != null ? ` · Viento ${Math.round(w.attributes.wind_speed)} km/h` : ''}</div></div></div>
        ${hours.length ? `<div class="hours">${hours.map((h) => { const d = new Date(h.datetime); return `<div class="hr"><span>${pad2(d.getHours())} h</span>${weatherIcon(h.condition, 28)}<b>${Math.round(h.temperature)}°</b><em class="rp${(rainHour(h) || {}).p >= 50 ? ' hi' : ''}">${rainTxt(rainHour(h)) || '&nbsp;'}</em></div>`; }).join('')}</div>` : ''}
        <div class="wlist">${days.map((d, i) => { const dt = new Date(d.datetime); const a = d.templow ?? d.temperature, b = d.temperature; const l = ((a - lo) / Math.max(1, hi - lo)) * 100, r = ((b - lo) / Math.max(1, hi - lo)) * 100; return `<div class="wrow"><span class="dn">${i === 0 ? 'Hoy' : dayShort(dt)}</span>${weatherIcon(d.condition, 30)}<em class="rp${(rainDay(d) || {}).p >= 50 ? ' hi' : ''}">${rainTxt(rainDay(d))}</em><small>${d.templow != null ? Math.round(d.templow) + '°' : ''}</small><div class="bar"><i style="left:${l}%;width:${Math.max(6, r - l)}%"></i></div><b>${Math.round(b)}°</b></div>`; }).join('')}</div>
        <button class="btn ghost" data-act="close">Cerrar</button>`;
    } else if (m.type === 'timer') {
      body = `<h2>Temporizador</h2>
        ${S.timer ? `<div class="chip" style="justify-content:center;font-size:44px;font-weight:300;background:var(--amber-soft);color:var(--amber)"><span data-timer>${fmtLeft(timerLeft())}</span></div><div class="row2"><button class="btn ghost" data-act="timer-add" data-m="1">+1 min</button><button class="btn bad" data-act="timer-stop">Cancelar</button></div>` : ''}
        <div class="field">Tiempo a medida<div class="tset2">
          <button class="iconbtn" data-act="tm-step" data-k="h" data-d="-1">−</button><div class="tval"><b>${m.f.h}</b><small>horas</small></div><button class="iconbtn" data-act="tm-step" data-k="h" data-d="1">+</button>
          <button class="iconbtn" data-act="tm-step" data-k="m" data-d="-1">−</button><div class="tval"><b>${pad2(m.f.m)}</b><small>min</small></div><button class="iconbtn" data-act="tm-step" data-k="m" data-d="1">+</button>
          <button class="iconbtn" data-act="tm-step" data-k="s" data-d="-15">−</button><div class="tval"><b>${pad2(m.f.s)}</b><small>seg</small></div><button class="iconbtn" data-act="tm-step" data-k="s" data-d="15">+</button>
        </div></div>
        <div class="row2"><label class="field">Nombre (opcional)<input data-mf="label" value="${esc(m.f.label)}" placeholder="Ej: Fideos, horno"></label></div>
        <button class="btn" data-act="tm-go" ${m.f.h + m.f.m + m.f.s ? '' : 'disabled'}>Empezar ${m.f.h ? m.f.h + ' h ' : ''}${m.f.m ? m.f.m + ' min ' : ''}${m.f.s ? m.f.s + ' seg' : ''}</button>
        <div class="field">Rápidos<div class="presets">${[1, 3, 5, 10, 15, 20, 30, 45, 60].map((n) => `<button data-act="timer-start" data-m="${n}">${n} min</button>`).join('')}</div></div>
        <button class="btn ghost" data-act="close">Cerrar</button>`;
    } else if (m.type === 'camera') {
      body = `<h2>${esc(fname(m.ent))}</h2><img src="${camUrl(m.ent)}" alt="" style="width:100%;border-radius:16px;background:#000;min-height:200px"><button class="btn ghost" data-act="close">Cerrar</button>`;
    } else if (m.type === 'vacuum') {
      body = vacuumModal(m);
    } else if (m.type === 'event') {
      const f = m.f;
      const writable = (S.cfg.calendars || []).filter((c) => ha.states[c]);
      body = `<h2>Nuevo evento</h2>
        <label class="field">Qué<input data-ef="summary" value="${esc(f.summary)}" placeholder="Ej: Dentista Mica"></label>
        <label class="field">Calendario<select data-ef="cal">${writable.map((c) => `<option value="${c}" ${c === f.cal ? 'selected' : ''}>${esc(fname(c))}</option>`).join('')}</select></label>
        <div class="row2"><label class="field">Día<input type="date" data-ef="date" value="${esc(f.date)}"></label><label class="field">Hora<input type="time" data-ef="time" value="${esc(f.time)}"></label><label class="field">Dura (min)<input data-ef="dur" inputmode="numeric" value="${esc(f.dur)}"></label></div>
        <label class="checks"><label><input type="checkbox" data-ef="allDay" ${f.allDay ? 'checked' : ''}>Todo el día</label></label>
        <div class="row2"><button class="btn ghost" data-act="close">Cancelar</button><button class="btn" data-act="ev-save">Guardar</button></div>`;
    } else if (m.type === 'note-edit') {
      body = noteModal(m);
    } else if (m.type === 'music-save') {
      body = musicModal(m);
    } else if (m.type === 'pump-on') {
      const f = m.f;
      body = `<h2>Prender ${esc(pumpLabel(m.id))}</h2>
        <p class="muted" style="margin:0;font-weight:700">¿Por cuánto tiempo? Se apaga sola y suena una alarma al terminar.</p>
        <div class="presets">${pumpPresets(m.id).map((n) => `<button class="${+f.min === n ? 'on' : ''}" data-act="pm-pick" data-m="${n}">${fmtDur(n)}</button>`).join('')}</div>
        <div class="tset2" style="justify-content:center"><button class="iconbtn" data-act="pm-step" data-d="-5">−</button><div class="tval"><b>${esc(fmtDur(+f.min))}</b><small>a medida</small></div><button class="iconbtn" data-act="pm-step" data-d="5">+</button></div>
        <div class="row2"><button class="btn ghost" data-act="close">Cancelar</button><button class="btn ok" data-act="pm-go">Prender ${esc(fmtDur(+f.min))}</button></div>`;
    } else if (m.type === 'pump') {
      const r = S.runs[m.id];
      body = `<h2>${esc(pumpLabel(m.id))}</h2>
        <div class="chip" style="justify-content:center;font-size:44px;font-weight:300;background:rgba(56,198,244,.14);color:#38C6F4;border-color:rgba(56,198,244,.35)">${r ? `<span data-run="${m.id}">${fmtLeft(r.end - Date.now())}</span>` : 'Prendida'}</div>
        <p class="muted" style="margin:0;font-weight:700;text-align:center">${r ? `Se apaga sola a las ${hhmm(new Date(r.end))}${r.ext ? ' (se prendió desde otro lado)' : ''}` : 'Sin temporizador'}</p>
        <div class="row2"><button class="btn ghost" data-act="pm-add" data-m="5">+5 min</button><button class="btn ghost" data-act="pm-add" data-m="15">+15 min</button><button class="btn ghost" data-act="pm-add" data-m="60">+1 h</button></div>
        <div class="row2"><button class="btn ghost" data-act="close">Cerrar</button><button class="btn bad" data-act="pm-off">Apagar ya</button></div>`;
    } else if (m.type === 'alarm-edit') {
      const f = m.f;
      body = `<h2>${m.isNew ? 'Nueva alarma' : 'Editar alarma'}</h2>
        <div class="row2"><label class="field" style="flex:0 0 170px">Hora<input type="time" data-mf="time" value="${esc(f.time)}" style="font-size:24px;font-weight:700"></label><label class="field">Nombre<input data-mf="label" value="${esc(f.label)}" placeholder="Ej: Levantarse, sacar la basura"></label></div>
        <div class="field">Qué días<div class="pills days">${DOW.map(([d, l]) => `<button class="${f.days.includes(d) ? 'on' : ''}" data-act="mf-day" data-d="${d}">${l}</button>`).join('')}<button class="${!f.days ? 'on' : ''}" style="width:auto;padding:0 16px" data-act="al-once">Una vez</button></div></div>
        <p class="small muted" style="margin:0;font-weight:600">Suena en esta pantalla, así que el panel tiene que estar abierto.</p>
        <div class="row2">${m.isNew ? '' : '<button class="btn bad" data-act="al-del">Borrar</button>'}<button class="btn ghost" data-act="close">Cancelar</button><button class="btn" data-act="al-save">Guardar</button></div>`;
    } else if (m.type === 'calc') {
      body = calcModal();
    } else if (m.type === 'pend-edit') {
      body = pendModal(m);
    } else {
      body = tareasModal(m);
    }
    h += m.type === 'plano' ? planoZoomHtml(m) : `<div class="overlay" data-act="overlay"><div class="modal">${body}</div></div>`;
  }
  if (S.confirm) h += `<div class="overlay confirm"><div class="modal cf"><h2>${esc(S.confirm.title)}</h2>${S.confirm.text ? `<p class="muted" style="margin:0;font-weight:700">${esc(S.confirm.text)}</p>` : ''}<div class="row2"><button class="btn ghost" data-act="cf-no">No</button><button class="btn ${S.confirm.danger ? 'bad' : ''}" data-act="cf-yes">${esc(S.confirm.yes || 'Sí')}</button></div></div></div>`;
  if (S.voice.open) h += voiceOverlay();
  if (S.saver) {
    const n = new Date();
    const w = S.cfg && S.cfg.weather && ha.states[S.cfg.weather];
    const next = S.events.find((e) => !e.allDay && e.start > n);
    const photo = S.photos.length ? S.photos[S.photoIdx % S.photos.length] : '';
    const pinned = (S.board || []).filter((m) => m.pinned).slice(0, 4);
    h += `<div class="saver${photo ? ' hasph' : ''}" data-act="wake">
      ${photo ? `<div class="saver-bg"><img id="saverimg" src="${photo}" alt=""></div><div class="saver-scrim"></div>` : ''}
      <div class="saver-main"><div class="big" data-clock>${hhmm(n)}</div><div class="d">${esc(cap(n.toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' })))}${w ? ` · ${Math.round(w.attributes.temperature)}° ${esc(COND[w.state] || '')}` : ''}</div>${next ? `<div class="n">${esc(next.summary)} · ${next.start.toDateString() === n.toDateString() ? hhmm(next.start) : next.start.toLocaleDateString('es-AR', { weekday: 'long' }) + ' ' + hhmm(next.start)}</div>` : ''}</div>
      ${pinned.length ? `<div class="saver-notes">${pinned.map((m) => { const c = boardColor(m.color); return `<div class="snote" style="--nb:${c[1]};--nf:${c[2]}">${esc(m.text)}${m.author ? `<b>${esc(m.author)}</b>` : ''}</div>`; }).join('')}</div>` : ''}
      <div class="saver-hint">Tocá para usar</div>
    </div>`;
  }
  if (S.alarm) h += `<div class="alarm" data-act="alarm-off"><div class="big">${esc((S.alarmMsg || {}).title || '¡Terminó el temporizador!')}</div><div style="font-size:26px;font-weight:800">${esc((S.alarmMsg || {}).label || '')}</div><button class="btn dark" style="min-height:70px;font-size:22px;padding:0 40px">Listo</button></div>`;
  const om = $layer.querySelector('.overlay:not(.confirm) .modal');
  const mKeep = om && S.modal && om.dataset.t === S.modal.type ? om.scrollTop : 0;
  h = h.replace('<div class="overlay" data-act="overlay"><div class="modal">', `<div class="overlay" data-act="overlay"><div class="modal" data-t="${S.modal ? S.modal.type : ''}">`);
  const sc = $layer.querySelector('.pz-scroll');
  const keep = sc && sc.scrollWidth ? [(sc.scrollLeft + sc.clientWidth / 2) / sc.scrollWidth, (sc.scrollTop + sc.clientHeight / 2) / sc.scrollHeight] : null;
  $layer.innerHTML = h;
  if (mKeep) { const om2 = $layer.querySelector('.overlay:not(.confirm) .modal'); if (om2) om2.scrollTop = mKeep; }
  const sc2 = $layer.querySelector('.pz-scroll');
  if (sc2) {
    const [cx, cy] = keep || [0.5, 0.5];
    sc2.scrollLeft = cx * sc2.scrollWidth - sc2.clientWidth / 2;
    sc2.scrollTop = cy * sc2.scrollHeight - sc2.clientHeight / 2;
  }
  const vt = $layer.querySelector('#vthread'); if (vt) vt.scrollTop = vt.scrollHeight;
  placeMusic();
}
function planoZoomHtml(m) {
  const z = m.zoom || 1;
  const baseW = Math.min(innerWidth - 40, (innerHeight - 100) * PLANO_W / PLANO_H);
  return `<div class="overlay pzo">
    <div class="pz-bar"><b>Plano de la casa</b><span class="grow"></span>
      <button class="iconbtn" data-act="pz" data-d="-1" ${z <= 1 ? 'disabled' : ''} aria-label="Achicar">−</button><span class="pz-z">${Math.round(z * 100)}%</span><button class="iconbtn" data-act="pz" data-d="1" ${z >= 3 ? 'disabled' : ''} aria-label="Agrandar">+</button>
      <button class="btn sm ghost" data-act="close">Cerrar</button></div>
    <div class="pz-scroll"><div class="pz-inner" style="width:${Math.round(baseW * z)}px">${renderPlanoSVG(puntoState)}</div></div>
  </div>`;
}

/* ---------------- Martita */
const VAC_WORDS = { smart: 'Inteligente', auto: 'Automático', wall_follow: 'Por los bordes', edge: 'Bordes', spiral: 'Espiral', single: 'Una pasada', zone: 'Por zona', part: 'Parcial', pose: 'Un punto', chargego: 'Volver a la base', random: 'Al azar', mop: 'Trapear', gentle: 'Suave', quiet: 'Silenciosa', low: 'Baja', normal: 'Normal', mid: 'Media', medium: 'Media', standard: 'Normal', strong: 'Fuerte', high: 'Alta', max: 'Máxima', turbo: 'Turbo', closed: 'Apagada', off: 'Apagada', on: 'Prendida', charge_done: 'Carga completa', charging: 'Cargando', standby: 'En espera', sleep: 'Durmiendo', cleaning: 'Limpiando', goto_charge: 'Volviendo a cargar', paused: 'En pausa', docked: 'En la base', idle: 'Esperando', returning: 'Volviendo', error: 'Error', fault: 'Falla' };
const vacWord = (x) => VAC_WORDS[String(x).toLowerCase()] || cap(String(x).replace(/_/g, ' '));
async function openVac(ent, back) {
  S.vacErr = ''; S.modal = { type: 'vacuum', ent, back }; renderLayer();
  if (S.vacRel[ent]) return;
  await loadVacRel(ent);
  if (S.modal && S.modal.type === 'vacuum') renderLayer();
}
async function loadVacRel(ent) {
  if (S.vacRel[ent]) return S.vacRel[ent];
  let rel = [];
  try {
    const list = await ha.send({ type: 'config/entity_registry/list' });
    const me = list.find((e) => e.entity_id === ent);
    if (me && me.device_id) rel = list.filter((e) => e.device_id === me.device_id && e.entity_id !== ent && !e.disabled_by && !e.hidden_by).map((e) => e.entity_id);
  } catch {}
  if (!rel.length) { const base = ent.split('.')[1] + '_'; rel = Object.keys(ha.states).filter((id) => id.split('.')[1].startsWith(base)); }
  S.vacRel[ent] = rel;
  return rel;
}
/* Muchos robots de Smart Life no arrancan con "start": si a los 6 s sigue en la base, se elige el modo Inteligente/Auto. */
function vacStartCheck(ent) {
  setTimeout(async () => {
    const v = ha.states[ent];
    if (!v || ['cleaning'].includes(v.state)) return;
    const rel = await loadVacRel(ent);
    const isGo = (o) => /^(smart|auto|automatic|standard|normal_cleaning)$/i.test(o);
    const sel = rel.map((id) => ha.states[id]).find((x) => x && x.entity_id.startsWith('select.') && (x.attributes.options || []).some(isGo));
    if (sel) {
      try {
        await ha.callService('select', 'select_option', { option: sel.attributes.options.find(isGo) }, { entity_id: sel.entity_id });
        toast('Martita: probé arrancarla en modo ' + vacWord(sel.attributes.options.find(isGo)));
      } catch (e) { toast('Martita: ' + e.message, true); }
    } else toast('Martita no arrancó. Tocá Opciones y probá con un modo de limpieza.', true);
  }, 6000);
}
async function vacCall(cmd, data = {}) {
  const ent = (S.modal && S.modal.type === 'vacuum' && S.modal.ent) || puntoEntity('martita'); if (!ent) return;
  S.vacErr = '';
  try {
    await ha.callService('vacuum', cmd, data, { entity_id: ent });
    if (cmd === 'start' || cmd === 'turn_on') vacStartCheck(ent);
    const msg = { start: 'Martita sale a limpiar', return_to_base: 'Martita vuelve a la base', pause: 'Martita en pausa', stop: 'Martita se detuvo', locate: 'Martita va a hacer ruido para que la encuentres', clean_spot: 'Martita limpia un punto', set_fan_speed: 'Potencia cambiada', turn_on: 'Martita encendida' }[cmd] || 'Listo';
    toast(msg);
  } catch (e) { S.vacErr = e.message; toast('Martita: ' + e.message, true); }
  if (S.modal && S.modal.type === 'vacuum') renderLayer();
}
function vacuumModal(m) {
  const v = ha.states[m.ent];
  if (!v) return '<h2>Martita</h2><div class="empty">Sin conexión</div><button class="btn ghost" data-act="close">Cerrar</button>';
  const f = v.attributes.supported_features || 0;
  const has = (b) => (f & b) !== 0;
  const b = (cmd, label, cls = 'ghost') => `<button class="btn ${cls}" data-act="vac" data-cmd="${cmd}">${label}</button>`;
  const acts = [
    has(8192) ? b('start', '▶ Empezar', 'ok') : has(1) ? b('turn_on', '▶ Encender', 'ok') : b('start', '▶ Empezar', 'ok'),
    has(4) && b('pause', '❚❚ Pausa'), has(8) && b('stop', '■ Parar'), (has(16) || !f) && b('return_to_base', '⌂ A la base'),
    has(1024) && b('clean_spot', '◎ Limpiar un punto'), has(512) && b('locate', '🔊 Buscar'),
  ].filter(Boolean).join('');
  const relSt = (S.vacRel[m.ent] || []).map((id) => ha.states[id]).filter(Boolean);
  const fanDup = relSt.some((s) => s.entity_id.startsWith('select.') && JSON.stringify(s.attributes.options || []) === JSON.stringify(v.attributes.fan_speed_list || []));
  const fans = has(32) && !fanDup && (v.attributes.fan_speed_list || []).length ? `<div class="field">Potencia<div class="pills">${v.attributes.fan_speed_list.map((x) => `<button class="${x === v.attributes.fan_speed ? 'on' : ''}" data-act="vac-fan" data-v="${esc(x)}">${esc(vacWord(x))}</button>`).join('')}</div></div>` : '';
  const rel = (S.vacRel[m.ent] || []).map((id) => ha.states[id]).filter(Boolean);
  const nm = (s) => { const n = s.attributes.friendly_name || s.entity_id; const base = (v.attributes.friendly_name || '').trim(); return base && n.toLowerCase().startsWith(base.toLowerCase()) ? cap(n.slice(base.length).trim() || n) : n; };
  const sel = rel.filter((s) => s.entity_id.startsWith('select.')).map((s) => `<div class="field">${esc(nm(s))}<div class="pills">${(s.attributes.options || []).map((o) => `<button class="${o === s.state ? 'on' : ''}" data-act="vac-sel" data-id="${s.entity_id}" data-v="${esc(o)}">${esc(vacWord(o))}</button>`).join('')}</div></div>`).join('');
  const sw = rel.filter((s) => /^(switch|light)\./.test(s.entity_id)).map((s) => `<button class="tile sm${s.state === 'on' ? ' on' : ''}" data-act="vac-sw" data-id="${s.entity_id}"><span class="lbl">${esc(nm(s))}</span><span class="st">${s.state === 'on' ? 'ON' : 'OFF'}</span></button>`).join('');
  const btns = rel.filter((s) => s.entity_id.startsWith('button.')).map((s) => `<button class="btn sm ghost" data-act="vac-btn" data-id="${s.entity_id}">${esc(nm(s))}</button>`).join('');
  const sens = rel.filter((s) => /^(sensor|binary_sensor)\./.test(s.entity_id) && !['unknown', 'unavailable'].includes(s.state)).map((s) => `<div class="vstat"><small>${esc(nm(s))}</small><b>${esc(vacWord(s.state))}${s.attributes.unit_of_measurement ? ' ' + esc(s.attributes.unit_of_measurement) : ''}</b></div>`).join('');
  return `<h2>Martita</h2>
    <p class="muted" style="margin:0;font-weight:700">${esc(vacText(v))}${v.attributes.status ? ' · ' + esc(vacWord(v.attributes.status)) : ''}</p>
    ${S.vacErr ? `<div class="verr"><b>Home Assistant respondió:</b> ${esc(S.vacErr)}</div>` : ''}
    <div class="vacts">${acts}</div>
    ${fans}${sel}
    ${sw ? `<div class="tiles two">${sw}</div>` : ''}
    ${btns ? `<div class="pills">${btns}</div>` : ''}
    ${sens ? `<div class="vstats">${sens}</div>` : ''}
    <button class="btn ghost" data-act="close">Cerrar</button>`;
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
  close() { S.modal = (S.modal && S.modal.back) || null; S.pinCb = null; renderLayer(); },
  'plano-zoom'() { S.modal = { type: 'plano', zoom: 1 }; renderLayer(); },
  pz(ds) {
    const Z = [1, 1.5, 2, 2.5, 3];
    const i = Math.max(0, Math.min(Z.length - 1, Z.indexOf(S.modal.zoom) + (+ds.d)));
    S.modal.zoom = Z[i]; renderLayer();
  },
  'vac-open'() { const ent = puntoEntity('martita'); if (ent && ha.states[ent]) openVac(ent, null); },
  async 'vac-fan'(ds) { await vacCall('set_fan_speed', { fan_speed: ds.v }); },
  async 'vac-sel'(ds) { try { await ha.callService('select', 'select_option', { option: ds.v }, { entity_id: ds.id }); toast('Listo'); } catch (e) { S.vacErr = e.message; toast('Martita: ' + e.message, true); renderLayer(); } },
  async 'vac-sw'(ds) { try { await ha.callService(ds.id.split('.')[0], 'toggle', {}, { entity_id: ds.id }); } catch (e) { S.vacErr = e.message; toast('Martita: ' + e.message, true); renderLayer(); } },
  async 'vac-btn'(ds) { try { await ha.callService('button', 'press', {}, { entity_id: ds.id }); toast('Listo'); } catch (e) { S.vacErr = e.message; toast('Martita: ' + e.message, true); renderLayer(); } },
  overlay(ds, el, e) { if (e.target === el && S.modal && !(S.modal.type === 'newpin' && S.modal.kidIdx === undefined && !S.modal.change)) A.close(); },
  wake() { S.saver = false; renderLayer(); },
  'voice-open'() { S.voice = { open: true, listening: false, busy: false, heard: '', answer: '', error: '', history: [], convId: null }; renderLayer(); },
  'voice-close'() { voiceStop(); try { speechSynthesis.cancel(); } catch {} S.voice.open = false; S.voice.listening = false; renderLayer(); },
  'voice-again'() { try { speechSynthesis.cancel(); } catch {} S.voice.heard = ''; S.voice.error = ''; renderLayer(); voiceStart(); },
  'voice-stop'() { voiceStop(); },
  'voice-send'() { const el = document.getElementById('vaskin'); const q = (el && el.value || '').trim(); if (!q) { if (el) el.focus(); return; } el.value = ''; el.blur(); voiceStop(); voiceAsk(q); },
  'voice-chip'(ds) { voiceStop(); voiceAsk(ds.q); },
  'voice-bg'(ds, el, e) { if (e.target === el) A['voice-close'](); },
  'calc-open'() { S.calc = { expr: '', res: '' }; S.modal = { type: 'calc', back: S.modal }; renderLayer(); },
  'calc-key'(ds) { const k = ds.k; const c = S.calc; if (c.res && /[0-9.]/.test(k)) { c.expr = ''; c.res = ''; } else if (c.res) { c.expr = c.res; c.res = ''; } if (/[+\-*/]/.test(k) && /[+\-*/]$/.test(c.expr)) c.expr = c.expr.slice(0, -1); c.expr += k; renderLayer(); },
  'calc-clear'() { S.calc = { expr: '', res: '' }; renderLayer(); },
  'calc-back'() { const c = S.calc; if (c.res) { c.res = ''; } else c.expr = c.expr.slice(0, -1); renderLayer(); },
  'calc-eq'() { const c = S.calc; c.res = calcEval(c.expr); renderLayer(); },
  'pend-open'(ds) { const it = (S.lists.pendientes || []).find((x) => x.uid === ds.uid); S.modal = { type: 'pend-edit', uid: ds.uid, summary: it ? it.summary : 'Pendiente', f: { ...pendMeta(ds.uid) }, back: S.modal }; renderLayer(); },
  'pend-who'(ds) { S.modal.f.who = S.modal.f.who === ds.w ? '' : ds.w; renderLayer(); },
  'pend-tag'(ds) { S.modal.f.tag = S.modal.f.tag === ds.t ? '' : ds.t; renderLayer(); },
  'pend-stars'(ds) { S.modal.f.stars = +ds.n; renderLayer(); },
  'pend-kid'(ds) { const f = S.modal.f; let ks = (f.kids && f.kids.length) ? f.kids.slice() : (S.t ? S.t.kids.map((k) => k.id) : []); ks = ks.includes(ds.id) ? ks.filter((x) => x !== ds.id) : ks.concat(ds.id); f.kids = ks; renderLayer(); },
  'pend-save'() { const m = S.modal; const f = m.f; const clean = {}; if (f.who) clean.who = f.who; if (f.tag) clean.tag = f.tag; if (+f.stars > 0) { clean.stars = +f.stars; const total = S.t ? S.t.kids.length : 0; if (f.kids && f.kids.length && f.kids.length < total) clean.kids = f.kids; } if ((f.note || '').trim()) clean.note = f.note.trim(); S.modal = m.back || null; pendMutate((p) => { if (Object.keys(clean).length) p[m.uid] = clean; else delete p[m.uid]; }); },
  'pend-claim'(ds) {
    const k = kidById(S.kid); if (!k) return;
    const it = (S.lists.pendientes || []).find((x) => x.uid === ds.uid); const m = pendMeta(ds.uid);
    if (!it || !(m.stars > 0) || pendClaim(ds.uid)) { toast('Esa changa ya no está disponible'); return; }
    const auto = !!S.t.autoApprove;
    tMutate((T) => { T.done.push({ id: uid(), task: 'pend', pendUid: ds.uid, kid: k.id, day: todayKey(), st: auto ? 'ok' : 'pend', pts: +m.stars, title: '🏠 ' + it.summary, at: Date.now() }); });
    if (auto) completePend(ds.uid);
    chime(); toast(auto ? `¡Ganaste ${m.stars} ★!` : '¡Listo! Falta que papá o mamá lo apruebe');
  },
  'alarm-off'() { S.alarm = false; if (!S.alarmMsg || S.alarmMsg.timer) S.timer = null; S.alarmMsg = null; clearInterval(alarmInt); render(); },
  'al-edit'(ds) {
    const a = ds.id ? (S.cfg.alarms || []).find((x) => x.id === ds.id) : null;
    S.modal = { type: 'alarm-edit', isNew: !a, id: a ? a.id : null, f: a ? { ...a } : { time: '07:00', label: '', days: '12345', on: true } };
    renderLayer();
  },
  'al-toggle'(ds) { const a = (S.cfg.alarms || []).find((x) => x.id === ds.id); if (!a) return; a.on = !a.on; saveCfg(false); render(); toast(a.on ? `Alarma ${a.time} prendida` : `Alarma ${a.time} apagada`); },
  'al-once'() { S.modal.f.days = ''; renderLayer(); },
  'al-save'() {
    const f = S.modal.f;
    if (!/^\d{2}:\d{2}$/.test(f.time || '')) { toast('Elegí la hora', true); return; }
    S.cfg.alarms = S.cfg.alarms || [];
    const a = { id: S.modal.id || uid(), time: f.time, label: (f.label || '').trim(), days: f.days || '', on: true };
    const i = S.cfg.alarms.findIndex((x) => x.id === a.id);
    if (i >= 0) S.cfg.alarms[i] = a; else S.cfg.alarms.push(a);
    S.modal = null; saveCfg(false); render(); toast(`Alarma ${a.time} · ${daysTxt(a.days)}`);
  },
  'al-del'() { S.cfg.alarms = (S.cfg.alarms || []).filter((x) => x.id !== S.modal.id); S.modal = null; saveCfg(false); render(); toast('Alarma borrada'); },
  'pm-pick'(ds) { S.modal.f.min = +ds.m; renderLayer(); },
  'pm-step'(ds) { S.modal.f.min = Math.max(1, Math.min(720, (+S.modal.f.min) + (+ds.d))); renderLayer(); },
  'pm-go'() { const m = S.modal; S.modal = m.back || null; renderLayer(); pumpStart(m.id, +m.f.min); },
  'pm-add'(ds) {
    const id = S.modal.id; const ent = puntoEntity(id);
    const r = S.runs[id] || { ent, end: Date.now(), min: 0, start: Date.now() };
    r.end = Math.max(r.end, Date.now()) + (+ds.m) * 60000; r.min = Math.round((r.end - r.start) / 60000); S.runs[id] = r; saveRuns(); renderLayer(); render();
    toast(`${pumpLabel(id)}: se apaga a las ${hhmm(new Date(r.end))}`);
  },
  'pm-off'() { const m = S.modal; S.modal = m.back || null; renderLayer(); pumpStop(m.id); toast(`${pumpLabel(m.id)} apagada`); },
  'cf-no'() { S.confirm = null; renderLayer(); },
  'cf-yes'() { const c = S.confirm; S.confirm = null; renderLayer(); if (c && A[c.act]) A[c.act](c.ds || {}); },
  'ap-reset'(ds) { const k = kidById(ds.kid); S.confirm = { title: `¿Poner las estrellas de ${k.name} en 0?`, text: `Ahora tiene ★ ${kidStars(ds.kid)}. No se puede deshacer.`, yes: 'Sí, poner en 0', danger: true, act: 'ap-reset-ok', ds: { kid: ds.kid } }; renderLayer(); },
  'ap-reset-ok'(ds) { const n = kidStars(ds.kid); tMutate((T) => { T.adj.push({ kid: ds.kid, d: -n, why: 'Reinicio a 0', day: todayKey(), at: Date.now() }); }).then(() => { toast('Estrellas en 0'); renderLayer(); }); },
  tab(ds) {
    if (S.tab === 'ajustes' && ds.tab !== 'ajustes') S.form = null;
    if (S.tab === 'tareas-ajustes' && ds.tab !== 'tareas-ajustes') S.tf = null;
    S.kid = null;
    S.tab = ds.tab; render();
  },
  listtab(ds) { S.listTab = ds.k; render(); },
  plano(ds) { tapPunto(ds.id); },
  scene(ds) { runScene(+ds.i); },
  async 'lights-off'() {
    const ents = PLANO_PUNTOS.filter((p) => p.kind === 'light' && puntoState(p.id) === 'on').map((p) => puntoEntity(p.id));
    for (const e of ents) await setEntity(e, false);
    toast('Luces apagadas');
  },
  async vac(ds) { await vacCall(ds.cmd); },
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
  'timer-open'() { S.modal = { type: 'timer', f: { h: 0, m: 10, s: 0, label: '' } }; renderLayer(); },
  'tm-step'(ds) {
    const f = S.modal.f, d = +ds.d;
    if (ds.k === 'h') f.h = Math.max(0, Math.min(23, f.h + d));
    if (ds.k === 'm') f.m = (f.m + d + 60) % 60;
    if (ds.k === 's') f.s = (f.s + d + 60) % 60;
    renderLayer();
  },
  'tm-go'() { const f = S.modal.f; const min = f.h * 60 + f.m + f.s / 60; if (min <= 0) return; startTimer(min, (f.label || '').trim() || fmtDur(min)); toast('Temporizador: ' + fmtDur(min)); },
  'weather-open'() { S.modal = { type: 'weather' }; renderLayer(); },
  'music-play'(ds) { const st = (S.cfg.stations || []).find((x) => x.id === ds.id); if (st) playStation(st); },
  'music-toggle'() { musicToggle(); },
  'music-stop'() { musicStop(); },
  'music-open'() { S.view = 'main'; S.tab = 'musica'; render(); },
  'music-edit'() { S.musicEdit = !S.musicEdit; render(); },
  'music-del'(ds) {
    S.cfg.stations = (S.cfg.stations || []).filter((x) => x.id !== ds.id);
    if (S.music.station === ds.id) musicStop(); else { saveCfg(false); render(); }
    saveCfg(false);
  },
  'music-save'() { S.modal = { type: 'music-save', f: { name: '', emoji: '🎵', ref: S.music.lastRef } }; renderLayer(); },
  'yt-play'(ds) { S.music.station = null; S.music.lastRef = { kind: 'video', ref: ds.id }; S.music.title = ds.title || 'YouTube'; S.music.playing = true; ytPlayRef('video', ds.id); render(); },
  'yt-save'(ds) { S.modal = { type: 'music-save', f: { name: ds.title || '', emoji: '🎵', ref: { kind: 'video', ref: ds.id } } }; renderLayer(); },
  'yt-key-edit'() { S.cfg.ytKey = ''; S.ytResults = []; S.ytQuery = ''; saveCfg(false); render(); },
  'ms-ok'() {
    const f = S.modal.f; if (!f.ref) { S.modal = null; renderLayer(); return; }
    if (!(f.name || '').trim()) { toast('Poné un nombre', true); return; }
    const st = { id: uid(), name: f.name.trim(), emoji: (f.emoji || '🎵').trim().slice(0, 4), kind: f.ref.kind, ref: f.ref.ref };
    S.cfg.stations = S.cfg.stations || []; S.cfg.stations.push(st);
    S.music.station = st.id; S.music.title = (st.emoji ? st.emoji + ' ' : '') + st.name;
    S.modal = null; saveCfg(false); render(); toast('Estación guardada');
  },
  'note-new'() { S.modal = { type: 'note-edit', isNew: true, id: uid(), f: { text: '', author: '', color: 'amarillo', pinned: false } }; renderLayer(); },
  'note-edit'(ds) { const m = (S.board || []).find((x) => x.id === ds.id); if (!m) return; S.modal = { type: 'note-edit', isNew: false, id: m.id, f: { text: m.text, author: m.author || '', color: m.color || 'amarillo', pinned: !!m.pinned } }; renderLayer(); },
  'note-who'(ds) { S.modal.f.author = ds.a; renderLayer(); },
  'note-color'(ds) { S.modal.f.color = ds.c; renderLayer(); },
  'note-ok'() {
    const m = S.modal, f = m.f;
    if (!(f.text || '').trim()) { toast('Escribí el mensaje', true); return; }
    S.modal = null; renderLayer();
    boardMutate((b) => { const i = b.findIndex((x) => x.id === m.id); const base = { id: m.id, text: f.text.trim(), author: (f.author || '').trim(), color: f.color || 'amarillo', pinned: !!f.pinned }; if (i >= 0) b[i] = { ...base, at: b[i].at }; else b.push({ ...base, at: Date.now() }); });
  },
  'note-del'(ds) { boardMutate((b) => { const i = b.findIndex((x) => x.id === ds.id); if (i >= 0) b.splice(i, 1); }); },
  'note-del-modal'(ds) { S.modal = null; renderLayer(); boardMutate((b) => { const i = b.findIndex((x) => x.id === ds.id); if (i >= 0) b.splice(i, 1); }); },
  'note-pin'(ds) { boardMutate((b) => { const m = b.find((x) => x.id === ds.id); if (m) m.pinned = !m.pinned; }); },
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
    f.pumpGuard = { bomba: Math.max(0, parseInt(guardMinF(f, 'bomba'), 10) || 0), filtro: Math.max(0, parseInt(guardMinF(f, 'filtro'), 10) || 0) };
    f.countdowns = f.countdowns.filter((c) => c.title && c.date);
    f.photos = !!f.photos;
    f.shopAlert = Math.max(0, parseInt(f.shopAlert, 10) || 0);
    S.cfg = f; S.form = null;
    await saveCfg();
    if (S.cfg.photos) loadPhotos(); else S.photos = [];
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
  'cal-view'(ds) { S.calView = ds.v; S.calDay = null; render(); },
  'cal-month'(ds) { const n = new Date(); S.calMonth = +ds.d === 0 ? new Date(n.getFullYear(), n.getMonth(), 1) : new Date(S.calMonth.getFullYear(), S.calMonth.getMonth() + (+ds.d), 1); S.calDay = +ds.d === 0 ? startOfDay(n) : null; render(); },
  'cal-day'(ds) { S.calDay = parseHADate(ds.d); render(); },
  'ev-new'(ds = {}) {
    const cals = (S.cfg.calendars || []).filter((c) => ha.states[c]);
    if (!cals.length) { toast('No hay calendarios elegidos en Ajustes', true); return; }
    const d = new Date(); d.setHours(d.getHours() + 1, 0, 0, 0);
    if (ds.date) { const x = parseHADate(ds.date); d.setFullYear(x.getFullYear(), x.getMonth(), x.getDate()); }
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
      toast('Evento agendado'); S.modal = null; await refreshEvents(); if (S.calView === 'mes') await refreshMonth(true); render();
    } catch (e) { toast('No se pudo agendar: ' + e.message, true); }
  },
};

function pinComplete() {
  const m = S.modal; if (!m) return;
  if (m.type === 'newpin') {
    if (m.step === 1) { m.first = S.pinBuf; m.step = 2; S.pinBuf = ''; renderLayer(); return; }
    if (S.pinBuf !== m.first) { S.pinBuf = ''; m.step = 1; renderLayer(); shake(); toast('No coinciden, probá de nuevo', true); return; }
    if (m.kidIdx !== undefined) { S.tf.kids[m.kidIdx].pin = pinHash(S.pinBuf); S.modal = null; render(); toast('PIN listo · tocá "Guardar todo"'); return; }
    S.cfg.pinHash = pinHash(S.pinBuf);
    if (S.form) S.form.pinHash = S.cfg.pinHash;
    saveCfg(false); S.modal = null; S.unlockedUntil = Date.now() + 120000; renderLayer(); toast('PIN guardado');
    return;
  }
  if (m.type === 'pin') {
    const kk = m.kid && kidById(m.kid);
    if (kk && kk.pin && pinHash(S.pinBuf) === kk.pin) { const cb = S.pinCb; S.modal = null; S.pinCb = null; renderLayer(); if (cb) cb(); return; }
    if (!S.cfg.pinHash || pinHash(S.pinBuf) === S.cfg.pinHash) {
      S.unlockedUntil = Date.now() + 120000;
      const cb = S.pinCb; S.modal = m.back || null; S.pinCb = null; renderLayer(); if (cb) cb();
    } else { S.pinBuf = ''; renderLayer(); shake(); }
  }
}
function shake() { const d = document.getElementById('pindots'); if (d) { d.classList.add('shake'); } try { navigator.vibrate && navigator.vibrate(150); } catch {} }

/* ================================================================ tareas y estrellas */
const T_KEY = 'centro_familiar_tareas';
const SLOTS = [['manana', 'Mañana'], ['tarde', 'Tarde'], ['noche', 'Noche']];
const KID_COLORS = ['#FF8A4C', '#C084FC', '#34D399', '#38BDF8', '#F472B6', '#FFD166'];
const RW_CATS = [['pantalla', 'Pantalla'], ['plata', 'Plata'], ['privilegio', 'Privilegio'], ['salida', 'Salida'], ['regalo', 'Regalo']];
const DOW = [['1', 'L'], ['2', 'M'], ['3', 'M'], ['4', 'J'], ['5', 'V'], ['6', 'S'], ['7', 'D']];
let uidN = 0;
const uid = () => Date.now().toString(36) + (uidN++).toString(36) + Math.random().toString(36).slice(2, 5);
const isoDow = (d) => String(d.getDay() || 7);
const todayKey = () => ymd(new Date());
function fmtMin(m) { m = Math.round(m); if (m < 60) return `${m} min`; const h = Math.floor(m / 60), r = m % 60; return r ? `${h} h ${r} min` : `${h} h`; }
function slotNow() { const h = new Date().getHours(); return h < 12 ? 'manana' : h < 19 ? 'tarde' : 'noche'; }

function tDefault() {
  const big = ['joa', 'mica'], small = ['simon'], all = ['joa', 'mica', 'simon'];
  const T = (title, icon, kind, pts, kids, slot = '', days = '1234567', max = 1) => ({ id: uid(), title, icon, kind, pts, kids, slot, days, max });
  const R = (title, icon, cat, cost, kids, min = 0) => ({ id: uid(), title, icon, cat, cost, min, kids });
  return {
    v: 1, start: todayKey(), autoApprove: false,
    kids: [
      { id: 'joa', name: 'Joaco', color: '#FF8A4C', emoji: '', pin: null, simple: false, baseMin: 120 },
      { id: 'mica', name: 'Mica', color: '#C084FC', emoji: '', pin: null, simple: false, baseMin: 90 },
      { id: 'simon', name: 'Simón', color: '#34D399', emoji: '', pin: null, simple: true, baseMin: 60 },
    ],
    tasks: [
      T('Cama y cuarto ordenado', '🛏️', 'obligatoria', 5, big, 'manana'),
      T('Tarea del colegio', '📚', 'obligatoria', 5, big, 'tarde', '12345'),
      T('Mochila para mañana', '🎒', 'obligatoria', 2, big, 'noche', '12347'),
      T('Ropa sucia al canasto', '🧺', 'obligatoria', 2, big, 'noche'),
      T('Poner o levantar la mesa', '🍽️', 'obligatoria', 3, big, 'noche'),
      T('Lavarme los dientes', '🪥', 'obligatoria', 2, small, 'manana'),
      T('Guardar los juguetes', '🧸', 'obligatoria', 3, small, 'tarde'),
      T('Lavarme los dientes', '🪥', 'obligatoria', 2, small, 'noche'),
      T('Ponerme el pijama solo', '👕', 'obligatoria', 2, small, 'noche'),
      T('Llevar mi plato a la cocina', '🍽️', 'obligatoria', 2, small, 'noche'),
      T('Lavar los platos', '🧽', 'extra', 20, big, '', '1234567', 2),
      T('Sacar la basura', '🗑️', 'extra', 10, big),
      T('Limpiar el baño', '🚿', 'extra', 30, big),
      T('Barrer o aspirar un ambiente', '🧹', 'extra', 15, big, '', '1234567', 2),
      T('Doblar y guardar ropa limpia', '👚', 'extra', 15, big),
      T('Leer 20 minutos', '📖', 'extra', 15, big),
      T('Hoja de práctica de matemática', '➗', 'extra', 20, ['mica']),
      T('Estudiar 30 minutos extra', '🧠', 'extra', 20, big),
      T('Ayudar a cocinar', '👩‍🍳', 'extra', 25, big),
      T('Lavar el auto', '🚗', 'extra', 40, ['joa'], '', '67'),
      T('Jugar con Simón 30 min sin pantallas', '🧒', 'extra', 20, big),
      T('Actividad física 30 minutos', '⚽', 'extra', 15, all),
      T('Ayudar a poner la mesa', '🥄', 'extra', 5, small, '', '1234567', 2),
      T('Ordenar las zapatillas', '👟', 'extra', 5, small),
      T('Regar las plantas', '🪴', 'extra', 5, all),
      T('Practicar letras o dibujar', '✏️', 'extra', 10, small),
      T('Ayudar a guardar las compras', '🛒', 'extra', 5, small),
    ],
    rewards: [
      R('15 min más de pantalla', '📱', 'pantalla', 15, big, 15),
      R('30 min más de pantalla', '📱', 'pantalla', 30, big, 30),
      R('1 hora más el fin de semana', '🎮', 'pantalla', 55, big, 60),
      R('15 min de dibujitos', '📺', 'pantalla', 10, small, 15),
      R('Elegir el postre', '🍦', 'privilegio', 15, small),
      R('Sorpresa chica', '⭐', 'regalo', 20, small),
      R('Plaza con papá o mamá', '🛝', 'salida', 30, small),
      R('Elegir la peli del viernes', '🍿', 'privilegio', 30, all),
      R('Elegir la cena', '🍕', 'privilegio', 40, all),
      R('Acostarme 30 min más tarde (finde)', '🌙', 'privilegio', 40, big),
      R('Plata para mis ahorros', '💵', 'plata', 50, big),
      R('Merienda afuera con papá o mamá', '🧁', 'salida', 120, big),
      R('Invitar a un amigo o pijamada', '🏕️', 'salida', 150, big),
      R('Regalo a elección', '🎁', 'regalo', 200, big),
      R('Salida al cine', '🎬', 'salida', 250, all),
      R('Gran premio (meta de ahorro)', '🏆', 'regalo', 600, big),
    ],
    done: [], redeem: [], adj: [], carry: {},
  };
}

async function tLoad() {
  let t = null;
  try { t = await ha.getUserData(T_KEY); } catch { t = null; }
  if (t && t.kids) { S.t = t; return; }
  S.t = tDefault();
  try { await ha.setUserData(T_KEY, S.t); } catch (e) { console.warn('tareas', e); }
}
function tTrim(t) {
  const lim = ymd(addDays(new Date(), -60));
  t.carry = t.carry || {};
  const add = (k, n) => { t.carry[k] = (t.carry[k] || 0) + n; };
  t.done = t.done.filter((d) => { if (d.day >= lim || d.st === 'pend') return true; if (d.st === 'ok') add(d.kid, d.pts); return false; });
  t.redeem = t.redeem.filter((r) => { if (r.day >= lim || r.st === 'pedido' || r.st === 'ok') return true; if (r.st !== 'no') add(r.kid, -r.cost); return false; });
  t.adj = t.adj.filter((a) => { if (a.day >= lim) return true; add(a.kid, a.d); return false; });
}
let tBusy = Promise.resolve();
function tMutate(fn) {
  tBusy = tBusy.then(async () => {
    try { const fresh = await ha.getUserData(T_KEY); if (fresh && fresh.kids) S.t = fresh; } catch {}
    const r = fn(S.t);
    tTrim(S.t);
    render();
    try { await ha.setUserData(T_KEY, S.t); } catch (e) { toast('No se pudo guardar: ' + e.message, true); }
    return r;
  });
  return tBusy;
}
setInterval(async () => {
  if (!ha.connected || S.view !== 'main' || S.tab !== 'tareas' && S.tab !== 'inicio' || S.tf) return;
  try { const fresh = await ha.getUserData(T_KEY); if (fresh && fresh.kids && JSON.stringify(fresh) !== JSON.stringify(S.t)) { S.t = fresh; render(); } } catch {}
}, 60000);

const kidById = (id) => (S.t && S.t.kids.find((k) => k.id === id)) || null;
function kidStars(id) {
  const t = S.t; let n = (t.carry || {})[id] || 0;
  for (const d of t.done) if (d.kid === id && d.st === 'ok') n += d.pts;
  for (const a of t.adj) if (a.kid === id) n += a.d;
  for (const r of t.redeem) if (r.kid === id && r.st !== 'no') n -= r.cost;
  return n;
}
const kidPendStars = (id) => S.t.done.filter((d) => d.kid === id && d.st === 'pend').reduce((s, d) => s + d.pts, 0);
const tasksFor = (id, day = new Date()) => S.t.tasks.filter((t) => t.kids.includes(id) && (t.days || '1234567').includes(isoDow(day)));
const compsFor = (id, taskId, dk = todayKey()) => S.t.done.filter((d) => d.kid === id && d.task === taskId && d.day === dk);
function taskState(id, task, dk = todayKey()) {
  const c = compsFor(id, task.id, dk);
  if (task.kind === 'obligatoria') { const last = c[c.length - 1]; return last ? last.st : 'todo'; }
  const used = c.filter((x) => x.st !== 'no').length;
  return { used, max: task.max || 1, pend: c.some((x) => x.st === 'pend') };
}
function obligProgress(id, day = new Date()) {
  const dk = ymd(day);
  const ob = tasksFor(id, day).filter((t) => t.kind === 'obligatoria');
  const ok = ob.filter((t) => ['ok', 'pend'].includes(taskState(id, t, dk))).length;
  return { total: ob.length, done: ok };
}
function kidStreak(id) {
  let n = 0;
  const start = S.t.start || todayKey();
  for (let i = 1; i <= 90; i++) {
    const d = addDays(new Date(), -i);
    if (ymd(d) < start) break;
    const p = obligProgress(id, d);
    if (!p.total) continue;
    if (p.done < p.total) break;
    n++;
  }
  const t = obligProgress(id);
  if (t.total && t.done === t.total) n++;
  return n;
}
function screenToday(id) {
  const k = kidById(id); const p = obligProgress(id);
  const extra = S.t.redeem.filter((r) => r.kid === id && r.day === todayKey() && r.st !== 'no').reduce((s, r) => { const rw = S.t.rewards.find((x) => x.id === r.reward); return s + ((rw && rw.min) || r.min || 0); }, 0);
  return { base: k.baseMin || 0, extra, unlocked: p.done >= p.total, left: p.total - p.done, p };
}
const pendApprovals = () => (S.t ? S.t.done.filter((d) => d.st === 'pend').length + S.t.redeem.filter((r) => r.st === 'pedido').length : 0);
const shopCount = () => ((S.lists.shopping || []).filter((i) => i.status === 'needs_action').length);
const shopThreshold = () => (S.cfg && S.cfg.shopAlert != null) ? S.cfg.shopAlert : 10;
const notesCount = () => (S.board || []).length;

function avatar(k, size = 96) {
  const fs = Math.round(size * (k.emoji ? 0.55 : 0.44));
  return `<div class="av" style="--kc:${k.color};width:${size}px;height:${size}px;font-size:${fs}px">${k.emoji ? esc(k.emoji) : esc(k.name.charAt(0).toUpperCase())}</div>`;
}
function speak(text) {
  try {
    const u = new SpeechSynthesisUtterance(text); u.lang = 'es-AR'; u.rate = 0.95;
    const v = speechSynthesis.getVoices().find((x) => /^es/i.test(x.lang)); if (v) u.voice = v;
    speechSynthesis.cancel(); speechSynthesis.speak(u);
  } catch {}
}
function chime() {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    [660, 880, 1320].forEach((f, i) => {
      const o = audioCtx.createOscillator(), g = audioCtx.createGain(), t0 = audioCtx.currentTime + i * 0.11;
      o.type = 'triangle'; o.frequency.value = f; o.connect(g); g.connect(audioCtx.destination);
      g.gain.setValueAtTime(0.18, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.35); o.start(t0); o.stop(t0 + 0.36);
    });
  } catch {}
}
function celebrate(text) {
  const el = document.createElement('div'); el.className = 'celebrate';
  el.innerHTML = `<div class="burst">${'⭐'.repeat(1)}</div><b>${esc(text)}</b>`;
  document.body.appendChild(el); setTimeout(() => el.remove(), 1600);
}

/* ---------------- pared (los 3 chicos) */
function viewTareas() {
  if (!S.t) return '<div class="empty">Cargando…</div>';
  if (S.kid && kidById(S.kid)) return viewKid(kidById(S.kid));
  const cards = S.t.kids.map((k) => {
    const st = kidStars(k.id), p = obligProgress(k.id), sk = kidStreak(k.id), pend = kidPendStars(k.id);
    const pct = p.total ? Math.round((p.done / p.total) * 100) : 100;
    return `<button class="card kcard" style="--kc:${k.color}" data-act="kid-open" data-id="${k.id}">
      ${avatar(k, 116)}
      <div class="kn">${esc(k.name)}</div>
      <div class="kchips"><span class="stars">★ ${st}</span>${sk ? `<span class="streak">🔥 ${sk} ${sk === 1 ? 'día' : 'días'}</span>` : ''}</div>
      <div class="kprog"><div class="small muted" style="font-weight:700">${p.total ? (p.done >= p.total ? '¡Obligatorias listas!' : `Obligatorias de hoy: ${p.done} de ${p.total}`) : 'Hoy no tiene obligatorias'}</div><div class="prog"><i style="width:${pct}%"></i></div></div>
      ${pend ? `<div class="small" style="color:var(--amber);font-weight:700">+${pend} esperando aprobación</div>` : '<div class="small">&nbsp;</div>'}
      <span class="btn sm soft" style="width:100%;margin-top:auto">${k.pin ? '🔒 ' : ''}Entrar</span>
    </button>`;
  }).join('');
  const n = pendApprovals();
  return `<div class="wallwrap">
    <div class="wall">${cards}</div>
    <section class="card parents">
      <div class="grow"><b style="font-size:17px">Papá y mamá</b><div class="small muted" style="font-weight:600">${n ? `Hay ${n} ${n === 1 ? 'cosa' : 'cosas'} para revisar` : 'No hay nada para aprobar'}</div></div>
      <button class="btn ${n ? '' : 'ghost'}" data-act="t-approve">Aprobar${n ? ` (${n})` : ''}</button>
      <button class="btn ghost" data-act="t-edit">Tareas y premios</button>
    </section>
  </div>`;
}

/* ---------------- pantalla de cada chico */
function viewKid(k) {
  const sl = S.kidSlot || slotNow();
  const stars = kidStars(k.id), sk = kidStreak(k.id), scr = screenToday(k.id);
  const all = tasksFor(k.id);
  const inSlot = (t) => !t.slot || sl === 'todo' || t.slot === sl;
  const ob = all.filter((t) => t.kind === 'obligatoria' && inSlot(t));
  const ex = all.filter((t) => t.kind === 'extra' && inSlot(t));
  const big = k.simple;
  const obTile = (t) => {
    const st = taskState(k.id, t);
    const txt = { todo: big ? '' : 'Tocá cuando termines', pend: big ? '⏳' : 'Esperando a papá o mamá', ok: big ? `✅ +${t.pts}` : `Aprobada · +${t.pts}`, no: big ? '↩️' : 'Hay que repetirla · tocá cuando termines' }[st];
    return `<button class="tk ${st}${big ? ' big' : ''}" style="--kc:${k.color}" data-act="task-tap" data-id="${t.id}"><span class="ic">${esc(t.icon || '⭐')}</span><span class="tt">${esc(t.title)}</span><span class="ts">${txt}</span></button>`;
  };
  const exTile = (t) => {
    const s = taskState(k.id, t);
    const full = s.used >= s.max;
    if (big) return `<button class="tk big ex${s.pend ? ' pend' : ''}${full ? ' ok' : ''}" style="--kc:${k.color}" data-act="task-tap" data-id="${t.id}"><span class="ic">${esc(t.icon || '⭐')}</span><span class="tt">${esc(t.title)}</span><span class="ts">${full ? '✅' : `+${t.pts} ★`}</span></button>`;
    return `<button class="xrow${s.pend ? ' pend' : ''}${full ? ' full' : ''}" data-act="task-tap" data-id="${t.id}"><span class="ic">${esc(t.icon || '⭐')}</span><span class="grow">${esc(t.title)}${s.max > 1 || s.used ? `<small>${full ? 'Listo por hoy' : `${s.used} de ${s.max} hoy`}${s.pend ? ' · esperando aprobación' : ''}</small>` : ''}</span><b>+${t.pts}</b></button>`;
  };
  const rws = S.t.rewards.filter((r) => r.kids.includes(k.id)).sort((a, b) => a.cost - b.cost);
  const rwHtml = rws.map((r) => {
    const can = stars >= r.cost;
    return `<div class="rw${can ? ' can' : ''}"><span class="ic">${esc(r.icon || '🎁')}</span><div class="grow"><b>${esc(r.title)}</b>${can ? '' : `<div class="prog sm"><i style="width:${Math.max(4, Math.round((Math.max(0, stars) / r.cost) * 100))}%"></i></div>`}</div><button class="btn sm ${can ? '' : 'ghost'}" ${can ? '' : 'disabled'} data-act="rw-ask" data-id="${r.id}">★ ${r.cost}</button></div>`;
  }).join('') || '<div class="empty">Todavía no hay premios</div>';
  const mine = S.t.redeem.filter((r) => r.kid === k.id && (r.st === 'pedido' || r.st === 'ok')).slice(-3).reverse();
  const mineHtml = mine.length ? `<div class="small muted" style="font-weight:800;margin-top:4px">MIS PEDIDOS</div>` + mine.map((r) => { const rw = S.t.rewards.find((x) => x.id === r.reward); return `<div class="small" style="font-weight:700;display:flex;justify-content:space-between;gap:8px"><span>${esc(rw ? rw.title : r.title || 'Premio')}</span><span style="color:${r.st === 'ok' ? 'var(--ok)' : 'var(--amber)'}">${r.st === 'ok' ? 'Aprobado' : 'Esperando'}</span></div>`; }).join('') : '';
  const scrTxt = !scr.p.total ? `Hoy tenés ${fmtMin(scr.base)}${scr.extra ? ` + ${fmtMin(scr.extra)}` : ''}`
    : scr.unlocked ? `¡Habilitaste ${fmtMin(scr.base)}${scr.extra ? ` + ${fmtMin(scr.extra)} extra` : ''}!`
    : `Te ${scr.left === 1 ? 'falta 1 obligatoria' : `faltan ${scr.left} obligatorias`} para habilitar ${fmtMin(scr.base)}`;
  const pct = scr.p.total ? Math.round((scr.p.done / scr.p.total) * 100) : 100;
  return `<div class="kid" style="--kc:${k.color}">
    <aside>
      <button class="btn ghost sm" style="align-self:flex-start" data-act="kid-close">← Volver</button>
      <section class="card kprof">${avatar(k, 92)}<div><div class="kn" style="font-size:28px">${esc(k.name)}</div><div class="kchips"><span class="stars">★ ${stars}</span>${sk ? `<span class="streak">🔥 ${sk}</span>` : ''}</div></div></section>
      <section class="card scr${scr.unlocked ? ' on' : ''}"><small>PANTALLA DE HOY</small><b>${esc(scrTxt)}</b><div class="prog"><i style="width:${pct}%"></i></div></section>
      <section class="card grow1 scroll"><div class="card-h"><h2>Premios</h2><span>tenés ★ ${stars}</span></div>${rwHtml}${mineHtml}</section>
    </aside>
    <main>
      <div class="seg" style="max-width:560px">${[...SLOTS, ['todo', 'Todo']].map(([id, l]) => `<button class="${sl === id ? 'on' : ''}" data-act="kid-slot" data-s="${id}">${l}</button>`).join('')}</div>
      <h3 class="ksec">${big ? '⭐ Mis tareas' : 'Obligatorias'}</h3>
      ${ob.length ? `<div class="tks${big ? ' big' : ''}">${ob.map(obTile).join('')}</div>` : '<div class="empty">No hay obligatorias en este momento del día</div>'}
      <h3 class="ksec">${big ? '🌟 Para ganar más estrellas' : 'Extras para ganar estrellas'}</h3>
      ${ex.length ? (big ? `<div class="tks big">${ex.map(exTile).join('')}</div>` : `<div class="xrows">${ex.map(exTile).join('')}</div>`) : '<div class="empty">No hay extras para este momento</div>'}
      ${changasHtml(k, big)}
    </main>
  </div>`;
}
function changasHtml(k, big) {
  const changas = offeredPendsFor(k.id);
  const mine = (S.lists.pendientes || []).filter((it) => { const c = pendClaim(it.uid); return c && c.kid === k.id && c.st === 'pend'; });
  if (!changas.length && !mine.length) return '';
  const row = (it, claimed) => { const m = pendMeta(it.uid); return claimed
    ? `<div class="xrow pend"><span class="ic">⏳</span><span class="grow">${esc(it.summary)}<small>esperando aprobación</small></span><b>+${m.stars}</b></div>`
    : `<button class="xrow" data-act="pend-claim" data-uid="${esc(it.uid)}"><span class="ic">🏠</span><span class="grow">${esc(it.summary)}${m.note ? `<small>${esc(m.note)}</small>` : ''}</span><b>+${m.stars}</b></button>`; };
  return `<h3 class="ksec">🏠 Changas de la casa</h3><div class="xrows">${changas.map((it) => row(it, false)).join('')}${mine.map((it) => row(it, true)).join('')}</div>`;
}

/* ---------------- tarjeta de chicos en Inicio */
function kidsMini() {
  if (!S.t || !S.t.kids.length) return '';
  const n = pendApprovals();
  return `<section class="card kmini">
    <div class="card-h"><h2>Chicos</h2>${n ? `<button class="small" style="font-weight:800;color:var(--amber)" data-act="t-approve">${n} para aprobar →</button>` : '<span>obligatorias de hoy</span>'}</div>
    <div class="kmrow">${S.t.kids.map((k) => {
      const p = obligProgress(k.id), sk = kidStreak(k.id);
      const pct = p.total ? Math.round((p.done / p.total) * 100) : 100;
      return `<button class="km" data-act="kid-open" data-id="${k.id}" style="--kc:${k.color}">${avatar(k, 42)}
        <div class="grow"><div class="kmh"><b>${esc(k.name)}</b><span class="stars sm">★ ${kidStars(k.id)}</span>${sk ? `<span class="streak sm">🔥 ${sk}</span>` : ''}<span class="kmn">${p.total ? (p.done >= p.total ? '¡Listo!' : `${p.done}/${p.total}`) : '—'}</span></div>
        <div class="prog"><i style="width:${pct}%"></i></div></div></button>`;
    }).join('')}</div>
  </section>`;
}

/* ---------------- editor (adultos) */
function viewTareasAjustes() {
  const f = S.tf;
  const kidsHtml = f.kids.map((k, i) => `<div class="kedit" style="--kc:${k.color}">
      ${avatar(k, 52)}
      <div class="grow" style="display:flex;flex-direction:column;gap:10px">
        <div class="kfields"><label class="field kname">Nombre<input data-tk="${i}" data-k="name" value="${esc(k.name)}"></label><label class="field kemo">Emoji<input data-tk="${i}" data-k="emoji" value="${esc(k.emoji || '')}" placeholder="—"></label><label class="field kmin">Pantalla (min)<input data-tk="${i}" data-k="baseMin" inputmode="numeric" value="${esc(k.baseMin)}"></label></div>
        <div class="swatches">${KID_COLORS.map((c) => `<button class="${c === k.color ? 'on' : ''}" style="background:${c}" data-act="tk-color" data-i="${i}" data-c="${c}" aria-label="Color"></button>`).join('')}</div>
        <div class="swatches"><label class="checks"><label><input type="checkbox" data-tkc="${i}" data-k="simple" ${k.simple ? 'checked' : ''}>Modo fácil (no sabe leer)</label></label>
          <span class="grow"></span><button class="btn sm ghost" data-act="tk-pin" data-i="${i}">${k.pin ? 'Cambiar PIN' : 'Poner PIN'}</button>${k.pin ? `<button class="btn sm ghost" data-act="tk-pin-del" data-i="${i}">Sacar PIN</button>` : ''}
        </div>
      </div>
    </div>`).join('');
  const kidDots = (ids) => ids.map((id) => { const k = f.kids.find((x) => x.id === id); return k ? `<i class="kdot" style="background:${k.color}" title="${esc(k.name)}"></i>` : ''; }).join('');
  const taskRow = (t) => `<button class="erow" data-act="te-open" data-id="${t.id}"><span class="ic">${esc(t.icon)}</span><span class="grow">${esc(t.title)}<small>${t.kind === 'obligatoria' ? 'Obligatoria' : 'Extra'}${t.slot ? ' · ' + SLOTS.find((s) => s[0] === t.slot)[1] : ''}${(t.days || '1234567') !== '1234567' ? ' · ' + DOW.filter(([d]) => t.days.includes(d)).map(([, l]) => l).join('') : ''}${t.kind === 'extra' && t.max > 1 ? ` · hasta ${t.max}/día` : ''}</small></span>${kidDots(t.kids)}<b>+${t.pts}</b></button>`;
  const rwRow = (r) => `<button class="erow" data-act="re-open" data-id="${r.id}"><span class="ic">${esc(r.icon)}</span><span class="grow">${esc(r.title)}<small>${(RW_CATS.find((c) => c[0] === r.cat) || ['', ''])[1]}${r.min ? ` · ${fmtMin(r.min)}` : ''}</small></span>${kidDots(r.kids)}<b>★ ${r.cost}</b></button>`;
  return `<div class="tset">
    <section class="card scroll">
      <div class="card-h"><h2>Chicos</h2><span>colores, PIN y pantalla base</span></div>
      ${kidsHtml}
      <label class="checks"><label><input type="checkbox" data-tfc="autoApprove" ${f.autoApprove ? 'checked' : ''}>Aprobar solas las tareas (sin revisión de papá o mamá)</label></label>
      <div class="row2" style="margin-top:auto"><button class="btn ghost" data-act="tf-cancel">Cancelar</button><button class="btn" data-act="tf-save">Guardar todo</button></div>
    </section>
    <section class="card scroll"><div class="card-h"><h2>Tareas</h2><button class="btn sm soft" data-act="te-open" data-id="">+ Nueva</button></div>
      <div class="small muted" style="font-weight:800">OBLIGATORIAS</div>${f.tasks.filter((t) => t.kind === 'obligatoria').map(taskRow).join('')}
      <div class="small muted" style="font-weight:800;margin-top:6px">EXTRAS</div>${f.tasks.filter((t) => t.kind === 'extra').map(taskRow).join('')}
    </section>
    <section class="card scroll"><div class="card-h"><h2>Premios</h2><button class="btn sm soft" data-act="re-open" data-id="">+ Nuevo</button></div>
      ${[...f.rewards].sort((a, b) => a.cost - b.cost).map(rwRow).join('')}
    </section>
  </div>`;
}

/* ---------------- modales de tareas */
function tareasModal(m) {
  if (m.type === 'rw-ask') {
    const r = S.t.rewards.find((x) => x.id === m.id), k = kidById(m.kid);
    return `<div style="text-align:center;font-size:64px">${esc(r.icon)}</div><h2 style="text-align:center">${esc(r.title)}</h2>
      <p class="muted" style="text-align:center;margin:0;font-weight:700">Vas a usar ★ ${r.cost} de tus ★ ${kidStars(k.id)}. Papá o mamá lo tienen que aprobar.</p>
      <div class="row2"><button class="btn ghost" data-act="close">Todavía no</button><button class="btn" data-act="rw-do">¡Lo quiero!</button></div>`;
  }
  if (m.type === 'approve') {
    const pend = S.t.done.filter((d) => d.st === 'pend');
    const reqs = S.t.redeem.filter((r) => r.st === 'pedido');
    const okR = S.t.redeem.filter((r) => r.st === 'ok');
    const who = (id) => { const k = kidById(id); return k ? `<i class="kdot" style="background:${k.color}"></i><b>${esc(k.name)}</b>` : ''; };
    const when = (at) => { const d = new Date(at); return d.toDateString() === new Date().toDateString() ? hhmm(d) : d.toLocaleDateString('es-AR', { weekday: 'short' }) + ' ' + hhmm(d); };
    const tname = (d) => { const t = S.t.tasks.find((x) => x.id === d.task); return t ? `${t.icon} ${t.title}` : d.title || 'Tarea'; };
    const rname = (r) => { const w = S.t.rewards.find((x) => x.id === r.reward); return w ? `${w.icon} ${w.title}` : r.title || 'Premio'; };
    return `<h2>Para aprobar</h2>
      ${pend.length ? pend.map((d) => `<div class="aprow">${who(d.kid)}<span class="grow">${esc(tname(d))}<small>${when(d.at)} · +${d.pts} ★</small></span><button class="btn sm bad" data-act="ap-task" data-id="${d.id}" data-ok="0" aria-label="Rechazar">✕</button><button class="btn sm ok" data-act="ap-task" data-id="${d.id}" data-ok="1" aria-label="Aprobar">✓</button></div>`).join('') + (pend.length > 1 ? `<button class="btn sm ok" data-act="ap-all">Aprobar todas las tareas (${pend.length})</button>` : '') : '<div class="empty">No hay tareas para revisar</div>'}
      <div class="card-h" style="margin-top:4px"><h2 style="font-size:18px">Premios pedidos</h2></div>
      ${reqs.length ? reqs.map((r) => `<div class="aprow">${who(r.kid)}<span class="grow">${esc(rname(r))}<small>${when(r.at)} · ★ ${r.cost}</small></span><button class="btn sm bad" data-act="ap-rw" data-id="${r.id}" data-st="no">No</button><button class="btn sm ok" data-act="ap-rw" data-id="${r.id}" data-st="ok">Sí</button></div>`).join('') : '<div class="empty">No hay premios pedidos</div>'}
      ${okR.length ? `<div class="small muted" style="font-weight:800">APROBADOS, FALTA DARLOS</div>` + okR.map((r) => `<div class="aprow">${who(r.kid)}<span class="grow">${esc(rname(r))}</span><button class="btn sm ghost" data-act="ap-rw" data-id="${r.id}" data-st="entregado">Ya lo di</button></div>`).join('') : ''}
      <div class="card-h" style="margin-top:4px"><h2 style="font-size:18px">Sumar o restar estrellas</h2></div>
      ${S.t.kids.map((k) => `<div class="aprow">${who(k.id)}<span class="grow small muted" style="font-weight:700">★ ${kidStars(k.id)}</span>${[-10, -5, 5, 10].map((n) => `<button class="btn sm ${n < 0 ? 'ghost' : 'soft'}" data-act="ap-adj" data-kid="${k.id}" data-n="${n}">${n > 0 ? '+' : ''}${n}</button>`).join('')}${m.resetKid === k.id ? `<button class="btn sm bad" data-act="ap-reset-ok" data-kid="${k.id}">¿Seguro? Poner en 0</button>` : `<button class="btn sm ghost" data-act="ap-reset" data-kid="${k.id}">A 0</button>`}</div>`).join('')}
      <button class="btn ghost" data-act="close">Listo</button>`;
  }
  if (m.type === 'task-edit') {
    const f = m.f;
    const kids = S.tf.kids;
    return `<h2>${m.isNew ? 'Nueva tarea' : 'Editar tarea'}</h2>
      <div class="row2"><label class="field" style="flex:0 0 90px">Ícono<input data-mf="icon" value="${esc(f.icon)}" style="font-size:24px;text-align:center"></label><label class="field">Nombre<input data-mf="title" value="${esc(f.title)}" placeholder="Ej: Ordenar el escritorio"></label></div>
      <div class="field">Tipo<div class="seg">${[['obligatoria', 'Obligatoria'], ['extra', 'Extra (suma estrellas)']].map(([v, l]) => `<button class="${f.kind === v ? 'on' : ''}" data-act="mf-set" data-k="kind" data-v="${v}">${l}</button>`).join('')}</div></div>
      <div class="row2"><label class="field">Estrellas<input data-mf="pts" inputmode="numeric" value="${esc(f.pts)}"></label>${f.kind === 'extra' ? `<label class="field">Veces por día<input data-mf="max" inputmode="numeric" value="${esc(f.max)}"></label>` : ''}</div>
      <div class="field">Momento del día<div class="seg">${[['', 'Cualquiera'], ...SLOTS].map(([v, l]) => `<button class="${f.slot === v ? 'on' : ''}" data-act="mf-set" data-k="slot" data-v="${v}">${l}</button>`).join('')}</div></div>
      <div class="field">Para quién<div class="pills">${kids.map((k) => `<button class="${f.kids.includes(k.id) ? 'on' : ''}" style="--kc:${k.color}" data-act="mf-kid" data-id="${k.id}">${esc(k.name)}</button>`).join('')}</div></div>
      <div class="field">Qué días<div class="pills days">${DOW.map(([d, l]) => `<button class="${f.days.includes(d) ? 'on' : ''}" data-act="mf-day" data-d="${d}">${l}</button>`).join('')}</div></div>
      <div class="row2">${m.isNew ? '' : '<button class="btn bad" data-act="te-del">Borrar</button>'}<button class="btn ghost" data-act="close">Cancelar</button><button class="btn" data-act="te-ok">Listo</button></div>`;
  }
  if (m.type === 'rw-edit') {
    const f = m.f;
    return `<h2>${m.isNew ? 'Nuevo premio' : 'Editar premio'}</h2>
      <div class="row2"><label class="field" style="flex:0 0 90px">Ícono<input data-mf="icon" value="${esc(f.icon)}" style="font-size:24px;text-align:center"></label><label class="field">Nombre<input data-mf="title" value="${esc(f.title)}" placeholder="Ej: Ir a la pileta del club"></label></div>
      <div class="field">Tipo<div class="pills">${RW_CATS.map(([v, l]) => `<button class="${f.cat === v ? 'on' : ''}" data-act="mf-set" data-k="cat" data-v="${v}">${l}</button>`).join('')}</div></div>
      <div class="row2"><label class="field">Cuesta (estrellas)<input data-mf="cost" inputmode="numeric" value="${esc(f.cost)}"></label>${f.cat === 'pantalla' ? `<label class="field">Minutos de pantalla<input data-mf="min" inputmode="numeric" value="${esc(f.min)}"></label>` : ''}</div>
      <div class="field">Para quién<div class="pills">${S.tf.kids.map((k) => `<button class="${f.kids.includes(k.id) ? 'on' : ''}" style="--kc:${k.color}" data-act="mf-kid" data-id="${k.id}">${esc(k.name)}</button>`).join('')}</div></div>
      <div class="row2">${m.isNew ? '' : '<button class="btn bad" data-act="re-del">Borrar</button>'}<button class="btn ghost" data-act="close">Cancelar</button><button class="btn" data-act="re-ok">Listo</button></div>`;
  }
  return '';
}

/* ---------------- acciones de tareas */
function openKid(id) {
  const k = kidById(id); if (!k) return;
  const go = () => { S.kid = id; S.kidSlot = slotNow(); S.tab = 'tareas'; S.modal = null; render(); if (k.simple) speak(`Hola ${k.name}`); };
  if (k.pin && Date.now() >= S.unlockedUntil) { S.pinBuf = ''; S.pinCb = go; S.modal = { type: 'pin', why: `Hola ${k.name}, poné tu PIN`, kid: id }; renderLayer(); }
  else go();
}
Object.assign(A, {
  'kid-open'(ds) { openKid(ds.id); },
  'kid-close'() { S.kid = null; render(); },
  'kid-slot'(ds) { S.kidSlot = ds.s; render(); },
  'task-tap'(ds) {
    const k = kidById(S.kid); const t = S.t.tasks.find((x) => x.id === ds.id); if (!k || !t) return;
    const dk = todayKey();
    if (t.kind === 'obligatoria') {
      const st = taskState(k.id, t, dk);
      if (st === 'ok') { toast('¡Esta ya está aprobada!'); return; }
      if (st === 'pend') { tMutate((T) => { T.done = T.done.filter((d) => !(d.kid === k.id && d.task === t.id && d.day === dk && d.st === 'pend')); }); toast('Desmarcada'); return; }
    } else {
      const s = taskState(k.id, t, dk);
      if (s.used >= s.max) { if (s.pend) { tMutate((T) => { const last = [...T.done].reverse().find((d) => d.kid === k.id && d.task === t.id && d.day === dk && d.st === 'pend'); T.done = T.done.filter((d) => d !== last); }); toast('Desmarcada'); } else toast('Ya la hiciste todas las veces de hoy'); return; }
    }
    const auto = !!S.t.autoApprove;
    const before = obligProgress(k.id);
    tMutate((T) => { T.done.push({ id: uid(), task: t.id, kid: k.id, day: dk, st: auto ? 'ok' : 'pend', pts: t.pts, title: t.title, at: Date.now() }); });
    chime();
    const after = obligProgress(k.id);
    if (t.kind === 'obligatoria' && before.done < before.total && after.done >= after.total) {
      celebrate(`¡${k.name}, terminaste todas las obligatorias!`);
      if (k.simple) speak(`¡Muy bien ${k.name}! Terminaste todo`);
    } else {
      celebrate(auto ? `+${t.pts} ★` : `¡Bien! +${t.pts} ★ cuando lo aprueben`);
      if (k.simple) speak(`¡Muy bien! ${t.title}`);
    }
  },
  'rw-ask'(ds) { S.modal = { type: 'rw-ask', id: ds.id, kid: S.kid }; renderLayer(); },
  'rw-do'() {
    const m = S.modal; const r = S.t.rewards.find((x) => x.id === m.id);
    if (!r || kidStars(m.kid) < r.cost) { toast('No te alcanzan las estrellas', true); return; }
    S.modal = null;
    tMutate((T) => { T.redeem.push({ id: uid(), reward: r.id, kid: m.kid, cost: r.cost, min: r.min || 0, title: r.title, st: T.autoApprove && r.cat === 'pantalla' ? 'ok' : 'pedido', day: todayKey(), at: Date.now() }); });
    chime(); celebrate('¡Pedido! 🎁');
  },
  't-approve'() { requirePin(() => { S.modal = { type: 'approve' }; renderLayer(); }, 'Para aprobar tareas y premios'); },
  'ap-task'(ds) { let pu = null; tMutate((T) => { const d = T.done.find((x) => x.id === ds.id); if (d) { d.st = ds.ok === '1' ? 'ok' : 'no'; if (ds.ok === '1' && d.pendUid) pu = d.pendUid; } }).then(() => { if (pu) completePend(pu); if (S.modal && S.modal.type === 'approve') renderLayer(); }); },
  'ap-all'() { const pus = []; tMutate((T) => { T.done.forEach((d) => { if (d.st === 'pend') { d.st = 'ok'; if (d.pendUid) pus.push(d.pendUid); } }); }).then(() => { pus.forEach(completePend); toast('Todo aprobado'); renderLayer(); }); },
  'ap-rw'(ds) { tMutate((T) => { const r = T.redeem.find((x) => x.id === ds.id); if (r) r.st = ds.st; }).then(() => renderLayer()); },
  'ap-adj'(ds) { tMutate((T) => { T.adj.push({ kid: ds.kid, d: +ds.n, why: 'Ajuste', day: todayKey(), at: Date.now() }); }).then(() => renderLayer()); },
  't-edit'() { requirePin(() => { S.tf = JSON.parse(JSON.stringify({ kids: S.t.kids, tasks: S.t.tasks, rewards: S.t.rewards, autoApprove: !!S.t.autoApprove })); S.tab = 'tareas-ajustes'; S.modal = null; render(); }, 'Para editar tareas y premios'); },
  'tf-cancel'() { S.tf = null; S.tab = 'tareas'; render(); },
  'tf-save'() {
    const f = S.tf;
    f.kids.forEach((k) => { k.name = (k.name || '').trim() || 'Sin nombre'; k.baseMin = Math.max(0, parseInt(k.baseMin, 10) || 0); k.emoji = (k.emoji || '').trim().slice(0, 4); });
    S.tf = null; S.tab = 'tareas';
    tMutate((T) => { T.kids = f.kids; T.tasks = f.tasks; T.rewards = f.rewards; T.autoApprove = f.autoApprove; }).then(() => toast('Guardado'));
  },
  'tk-color'(ds) { S.tf.kids[+ds.i].color = ds.c; render(); },
  'tk-pin'(ds) { S.modal = { type: 'newpin', step: 1, kidIdx: +ds.i }; S.pinBuf = ''; renderLayer(); },
  'tk-pin-del'(ds) { S.tf.kids[+ds.i].pin = null; render(); },
  'te-open'(ds) {
    const t = ds.id ? S.tf.tasks.find((x) => x.id === ds.id) : null;
    S.modal = { type: 'task-edit', isNew: !t, id: t ? t.id : null, f: t ? JSON.parse(JSON.stringify(t)) : { icon: '⭐', title: '', kind: 'extra', pts: 10, kids: S.tf.kids.map((k) => k.id), slot: '', days: '1234567', max: 1 } };
    renderLayer();
  },
  're-open'(ds) {
    const r = ds.id ? S.tf.rewards.find((x) => x.id === ds.id) : null;
    S.modal = { type: 'rw-edit', isNew: !r, id: r ? r.id : null, f: r ? JSON.parse(JSON.stringify(r)) : { icon: '🎁', title: '', cat: 'privilegio', cost: 30, min: 0, kids: S.tf.kids.map((k) => k.id) } };
    renderLayer();
  },
  'mf-set'(ds) { S.modal.f[ds.k] = ds.v; renderLayer(); },
  'mf-kid'(ds) { const a = S.modal.f.kids; const i = a.indexOf(ds.id); if (i >= 0) a.splice(i, 1); else a.push(ds.id); renderLayer(); },
  'mf-day'(ds) { const f = S.modal.f; f.days = f.days.includes(ds.d) ? f.days.replace(ds.d, '') : [...(f.days + ds.d)].sort().join(''); renderLayer(); },
  'te-ok'() {
    const m = S.modal, f = m.f;
    if (!f.title.trim()) { toast('Poné un nombre', true); return; }
    if (!f.kids.length) { toast('Elegí al menos un chico', true); return; }
    if (!f.days) { toast('Elegí al menos un día', true); return; }
    const t = { id: m.id || uid(), icon: (f.icon || '⭐').trim(), title: f.title.trim(), kind: f.kind, pts: Math.max(0, parseInt(f.pts, 10) || 0), kids: f.kids, slot: f.slot, days: f.days, max: f.kind === 'extra' ? Math.max(1, parseInt(f.max, 10) || 1) : 1 };
    const i = S.tf.tasks.findIndex((x) => x.id === t.id);
    if (i >= 0) S.tf.tasks[i] = t; else S.tf.tasks.push(t);
    S.modal = null; render();
  },
  'te-del'() { S.tf.tasks = S.tf.tasks.filter((x) => x.id !== S.modal.id); S.modal = null; render(); },
  're-ok'() {
    const m = S.modal, f = m.f;
    if (!f.title.trim()) { toast('Poné un nombre', true); return; }
    if (!f.kids.length) { toast('Elegí al menos un chico', true); return; }
    const r = { id: m.id || uid(), icon: (f.icon || '🎁').trim(), title: f.title.trim(), cat: f.cat, cost: Math.max(1, parseInt(f.cost, 10) || 1), min: f.cat === 'pantalla' ? Math.max(0, parseInt(f.min, 10) || 0) : 0, kids: f.kids };
    const i = S.tf.rewards.findIndex((x) => x.id === r.id);
    if (i >= 0) S.tf.rewards[i] = r; else S.tf.rewards.push(r);
    S.modal = null; render();
  },
  're-del'() { S.tf.rewards = S.tf.rewards.filter((x) => x.id !== S.modal.id); S.modal = null; render(); },
});

/* ================================================================ asistente de voz */
let voiceRec = null;
function voiceSupported() { return !!(window.SpeechRecognition || window.webkitSpeechRecognition); }
const VOICE_CHIPS = ['Agregá leche a la lista', 'Prendé la luz del quincho', '¿Qué temperatura hay afuera?', 'Poné un temporizador de 10 minutos', '¿Qué puedo cocinar con pollo y papas?'];
function voiceOverlay() {
  const v = S.voice;
  const orbCls = v.listening ? 'live' : v.busy ? 'think' : '';
  const orbInner = v.busy ? '<span class="vspin"></span>' : `${SVG.mic}${v.listening ? '<i></i><i></i>' : ''}`;
  const orbAct = v.listening ? 'voice-stop' : 'voice-again';
  const orb = `<button class="vorb2 ${orbCls}" data-act="${orbAct}" aria-label="Hablar">${orbInner}</button>`;
  const thread = v.history.map((h) => `<div class="vmsg ${h.role === 'user' ? 'me' : 'bot'}">${esc(h.text)}</div>`).join('')
    + (v.busy ? '<div class="vmsg bot typing"><span></span><span></span><span></span></div>' : '')
    + (v.error ? `<div class="vmsg bot err">${esc(v.error)}</div>` : '');
  const empty = `<div class="vempty">Tocá el micrófono y hablá, o escribí abajo. Puedo prender luces, sumar a las listas, agendar y responder preguntas.</div>`;
  const chips = `<div class="vchips">${VOICE_CHIPS.map((c) => `<button data-act="voice-chip" data-q="${esc(c)}">${esc(c)}</button>`).join('')}</div>`;
  return `<div class="voiceov" data-act="voice-bg"><div class="vmodal2">
    <div class="vhead2">${orb}<b>Asistente de la casa</b><button class="vclose" data-act="voice-close" aria-label="Cerrar">✕</button></div>
    <div class="vthread" id="vthread">${v.history.length || v.busy || v.error ? thread : empty}</div>
    ${v.listening ? `<div class="vlisten">🎙️ Te escucho… ${esc(v.heard || '')}</div>` : (v.history.length ? '' : chips)}
    <div class="vbar"><input id="vaskin" placeholder="Escribí o tocá el micrófono…" autocomplete="off"><button class="btn" data-act="voice-send">Enviar</button></div>
  </div></div>`;
}
function voiceStart() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { S.voice.listening = false; S.voice.error = ''; renderLayer(); return; }
  voiceStop();
  let r;
  try { r = new SR(); } catch (e) { S.voice.error = 'No pude abrir el micrófono.'; renderLayer(); return; }
  voiceRec = r;
  r.lang = 'es-AR'; r.interimResults = true; r.maxAlternatives = 1; r.continuous = false;
  S.voice.listening = true; S.voice.heard = ''; S.voice.answer = ''; S.voice.error = '';
  try { speechSynthesis.cancel(); } catch {}
  let got = false;
  r.onresult = (e) => { let t = ''; for (let i = 0; i < e.results.length; i++) t += e.results[i][0].transcript; S.voice.heard = t; if (t.trim()) got = true; renderLayer(); };
  r.onerror = (e) => {
    S.voice.listening = false;
    const er = e && e.error;
    if (er === 'no-speech') S.voice.error = 'No te escuché. Probá de nuevo.';
    else if (er === 'not-allowed' || er === 'service-not-allowed') S.voice.error = 'Falta permitir el micrófono en este navegador.';
    else if (er === 'network') S.voice.error = 'Sin internet para reconocer la voz.';
    else if (er !== 'aborted') S.voice.error = 'No pude escuchar (' + er + ').';
    voiceRec = null; renderLayer();
  };
  r.onend = () => { S.voice.listening = false; voiceRec = null; const q = (S.voice.heard || '').trim(); renderLayer(); if (got && q) voiceAsk(q); };
  try { r.start(); } catch (e) { S.voice.listening = false; S.voice.error = 'No pude iniciar el micrófono.'; voiceRec = null; }
  renderLayer();
}
function voiceStop() { const r = voiceRec; voiceRec = null; if (r) try { r.onend = null; r.onerror = null; r.stop(); } catch {} }
function voiceAgentId() {
  if (S.cfg && S.cfg.voiceAgent) return S.cfg.voiceAgent;
  const ids = Object.keys(ha.states).filter((id) => id.startsWith('conversation.'));
  return ids.find((id) => /gemini|google|openai|anthropic|claude|_ai_|\bai\b/i.test(id)) || ids.find((id) => id !== 'conversation.home_assistant') || '';
}

/* ================================================================ calculadora */
function calcDisp(expr) { return String(expr || '').replace(/\*/g, '×').replace(/\//g, '÷').replace(/-/g, '−'); }
function calcEval(expr) {
  if (!expr) return '';
  const safe = String(expr).replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-');
  if (!/^[-+*/.()\d\s]+$/.test(safe)) return 'Error';
  try {
    const v = Function('"use strict";return (' + safe + ')')();
    if (typeof v !== 'number' || !isFinite(v)) return 'Error';
    return String(Math.round(v * 1e10) / 1e10);
  } catch { return 'Error'; }
}
function pendModal(m) {
  const f = m.f;
  const whoBtns = PEND_WHO.map(([id, l, c]) => `<button class="${f.who === id ? 'on' : ''}" data-act="pend-who" data-w="${id}" style="${f.who === id ? `background:${c}22;border-color:${c};color:${c}` : ''}">${esc(l)}</button>`).join('');
  const tagBtns = PEND_TAGS.map(([id, l]) => `<button class="${f.tag === id ? 'on' : ''}" data-act="pend-tag" data-t="${id}">${esc(l)}</button>`).join('');
  const starBtns = [0, 10, 20, 30, 40].map((n) => `<button class="${(+f.stars || 0) === n ? 'on' : ''}" data-act="pend-stars" data-n="${n}">${n === 0 ? 'No' : '★ ' + n}</button>`).join('');
  const kidsSel = (f.kids && f.kids.length) ? f.kids : (S.t ? S.t.kids.map((k) => k.id) : []);
  const kidBtns = (S.t ? S.t.kids : []).map((k) => `<button class="${kidsSel.includes(k.id) ? 'on' : ''}" style="--kc:${k.color}" data-act="pend-kid" data-id="${k.id}">${esc(k.name)}</button>`).join('');
  return `<h2>${esc(m.summary || 'Pendiente')}</h2>
    <div class="field">¿Quién lo hace?<div class="pills">${whoBtns}</div></div>
    <div class="field">Etiqueta<div class="pills">${tagBtns}</div></div>
    <div class="field">Ofrecer a los chicos por estrellas<div class="pills">${starBtns}</div></div>
    ${+f.stars > 0 ? `<div class="field">¿A qué chico se lo ofrecés?<div class="pills">${kidBtns}</div></div>` : ''}
    <label class="field">Nota (opcional)<input data-mf="note" value="${esc(f.note || '')}" placeholder="Ej: conseguir escalera"></label>
    <div class="row2"><button class="btn ghost" data-act="close">Cancelar</button><button class="btn" data-act="pend-save">Guardar</button></div>`;
}
function calcModal() {
  const c = S.calc;
  const main = c.res !== '' ? c.res : (calcDisp(c.expr) || '0');
  const sub = c.res !== '' ? calcDisp(c.expr) : '';
  const K = (k, label, cls) => `<button class="ck${cls ? ' ' + cls : ''}" data-act="calc-key" data-k="${k}">${label || k}</button>`;
  return `<h2>Calculadora</h2>
    <div class="calc-disp"><div class="ce-sub">${esc(sub)}</div><div class="ce-main">${esc(main)}</div></div>
    <div class="calc-pad">
      <button class="ck fn" data-act="calc-clear">C</button><button class="ck fn" data-act="calc-back">⌫</button>${K('/', '÷', 'op')}${K('*', '×', 'op')}
      ${K('7')}${K('8')}${K('9')}${K('-', '−', 'op')}
      ${K('4')}${K('5')}${K('6')}${K('+', '+', 'op')}
      ${K('1')}${K('2')}${K('3')}${K('.')}
      ${K('0', '0', 'zero')}<button class="ck eq" data-act="calc-eq">=</button>
    </div>
    <button class="btn ghost" data-act="close">Cerrar</button>`;
}
async function voiceAsk(text) {
  if (!text) return;
  const v = S.voice;
  v.open = true; v.listening = false; v.heard = ''; v.busy = true; v.error = '';
  v.history.push({ role: 'user', text });
  renderLayer();
  try {
    const msg = { type: 'conversation/process', text, language: 'es' };
    const ag = voiceAgentId(); if (ag) msg.agent_id = ag;
    if (v.convId) msg.conversation_id = v.convId;
    const r = await ha.send(msg);
    if (r && r.conversation_id) v.convId = r.conversation_id;
    const sp = r && r.response && r.response.speech && r.response.speech.plain;
    const ans = (sp && sp.speech) || 'Listo.';
    v.busy = false; v.history.push({ role: 'bot', text: ans }); renderLayer();
    speak(ans);
    refreshAll();
  } catch (e) {
    v.busy = false;
    v.error = (e && e.message) || 'No pude procesar eso.';
    renderLayer();
  }
}

/* ================================================================ música (YouTube) */
const MVOL_KEY = 'musicVol';
function defaultStations() {
  return [
    { id: uid(), name: 'Lofi · estudio', emoji: '🎧', kind: 'video', ref: 'jfKfPfyJRdk' },
    { id: uid(), name: 'Synthwave · relax', emoji: '🌌', kind: 'video', ref: '4xDzrJKXOOY' },
  ];
}
function parseYouTube(url) {
  url = (url || '').trim();
  if (!url) return null;
  const list = url.match(/[?&]list=([A-Za-z0-9_-]+)/);
  if (list) return { kind: 'playlist', ref: list[1] };
  if (/^(PL|UU|LL|FL|OL|RD)[A-Za-z0-9_-]{10,}$/.test(url)) return { kind: 'playlist', ref: url };
  const vid = url.match(/(?:v=|youtu\.be\/|\/embed\/|\/shorts\/|\/live\/)([A-Za-z0-9_-]{11})/);
  if (vid) return { kind: 'video', ref: vid[1] };
  if (/^[A-Za-z0-9_-]{11}$/.test(url)) return { kind: 'video', ref: url };
  return null;
}
const musicVol = () => (S.cfg && S.cfg[MVOL_KEY] != null) ? S.cfg[MVOL_KEY] : 60;

let ytPlayer = null, ytReady = false, ytStarted = false, ytPending = null;
function ytLoad() {
  if (ytStarted) return;
  ytStarted = true;
  let host = document.getElementById('ythost');
  if (!host) {
    host = document.createElement('div');
    host.id = 'ythost';
    host.className = 'hidden';
    host.innerHTML = '<div id="ytbar"><b id="ytname"></b><span class="grow"></span><button class="ytb" data-act="music-open" aria-label="Abrir música">▢</button><button class="ytb" data-act="music-stop" aria-label="Cerrar música">✕</button></div><div id="ytslot"><div id="ytframe"></div></div>';
    document.body.appendChild(host);
  }
  window.onYouTubeIframeAPIReady = function () {
    ytPlayer = new YT.Player('ytframe', {
      width: '100%', height: '100%',
      playerVars: { autoplay: 1, playsinline: 1, rel: 0, modestbranding: 1 },
      events: {
        onReady: () => {
          ytReady = true;
          try { ytPlayer.setVolume(musicVol()); } catch {}
          if (ytPending) { const p = ytPending; ytPending = null; ytPlayRef(p.kind, p.ref); }
        },
        onStateChange: (e) => {
          const playing = e.data === YT.PlayerState.PLAYING || e.data === YT.PlayerState.BUFFERING;
          if (playing !== S.music.playing) { S.music.playing = playing; if (S.view === 'main') render(); }
          placeMusic();
        },
        onError: () => toast('YouTube no pudo reproducir eso (puede estar bloqueado para insertar)', true),
      },
    });
  };
  const s = document.createElement('script');
  s.src = 'https://www.youtube.com/iframe_api';
  document.head.appendChild(s);
}
function ytPlayRef(kind, ref) {
  ytLoad();
  if (!ytReady || !ytPlayer) { ytPending = { kind, ref }; return; }
  try {
    if (kind === 'playlist') ytPlayer.loadPlaylist({ list: ref, listType: 'playlist', index: 0 });
    else ytPlayer.loadVideoById(ref);
    ytPlayer.setVolume(musicVol());
  } catch (e) { toast('No se pudo reproducir', true); }
}
function playStation(st) {
  S.music.station = st.id;
  S.music.title = (st.emoji ? st.emoji + ' ' : '') + st.name;
  S.music.lastRef = { kind: st.kind, ref: st.ref };
  S.music.playing = true;
  ytPlayRef(st.kind, st.ref);
  render();
}
function musicStop() {
  try { ytPlayer && ytPlayer.stopVideo(); } catch {}
  ytPending = null;
  S.music = { station: null, title: '', playing: false, lastRef: null };
  render();
}
function musicToggle() {
  if (!ytPlayer) return;
  try {
    const st = ytPlayer.getPlayerState();
    if (st === YT.PlayerState.PLAYING || st === YT.PlayerState.BUFFERING) ytPlayer.pauseVideo();
    else ytPlayer.playVideo();
  } catch {}
}
function placeMusic() {
  const host = document.getElementById('ythost');
  if (!host) return;
  const onTab = S.view === 'main' && S.tab === 'musica';
  const live = !!(S.music.station || S.music.lastRef);
  const stage = onTab && live ? document.getElementById('music-stage') : null;
  if (stage) {
    const r = stage.getBoundingClientRect();
    host.className = 'full';
    host.style.cssText = `left:${Math.round(r.left)}px;top:${Math.round(r.top)}px;width:${Math.round(r.width)}px;height:${Math.round(r.height)}px;`;
    const nm = document.getElementById('ytname'); if (nm) nm.textContent = '';
  } else if (live && S.music.playing) {
    host.className = 'mini';
    host.style.cssText = '';
    const nm = document.getElementById('ytname'); if (nm) nm.textContent = S.music.title || 'Música';
  } else {
    host.className = 'hidden';
    host.style.cssText = '';
  }
}
window.addEventListener('resize', placeMusic);

function decodeEnt(t) { const d = document.createElement('textarea'); d.innerHTML = String(t || ''); return d.value; }
async function ytSearch(q) {
  const key = S.cfg.ytKey; if (!key) return;
  S.ytLoading = true; S.ytQuery = q; S.ytError = ''; render();
  try {
    const u = `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=16&safeSearch=moderate&videoEmbeddable=true&q=${encodeURIComponent(q)}&key=${encodeURIComponent(key)}`;
    const r = await fetch(u); const j = await r.json();
    if (j.error) { S.ytError = j.error.message || 'Error de YouTube'; S.ytResults = []; }
    else {
      S.ytResults = (j.items || []).filter((it) => it.id && it.id.videoId).map((it) => ({ id: it.id.videoId, title: decodeEnt(it.snippet.title), channel: decodeEnt(it.snippet.channelTitle), thumb: ((it.snippet.thumbnails || {}).medium || (it.snippet.thumbnails || {}).default || {}).url || '' }));
    }
  } catch (e) { S.ytError = 'No se pudo buscar (revisá internet o la clave)'; S.ytResults = []; }
  S.ytLoading = false; render();
}
function viewMusica() {
  ytLoad();
  const sts = S.cfg.stations || [];
  const cur = sts.find((s) => s.id === S.music.station);
  const live = !!(S.music.station || S.music.lastRef);
  const vol = musicVol();
  const hasKey = !!S.cfg.ytKey;
  let search;
  if (!hasKey) {
    search = `<div class="ytsetup">
      <p class="small muted" style="font-weight:600;margin:0">Para buscar y reproducir cualquier cosa de YouTube hace falta una clave gratuita de Google (te paso los pasos en el chat). Se guarda solo en tu casa.</p>
      <form class="add" data-form="yt-key"><input id="ytkeyin" placeholder="Pegá acá la clave de API de YouTube" autocomplete="off"><button class="btn" type="submit">Guardar</button></form>
    </div>`;
  } else {
    const res = S.ytLoading ? '<div class="empty">Buscando…</div>'
      : S.ytError ? `<div class="empty" style="color:#FCA5A5">${esc(S.ytError)}</div>`
      : S.ytResults.length ? S.ytResults.map((r) => `<div class="yres${S.music.lastRef && S.music.lastRef.ref === r.id ? ' on' : ''}" data-act="yt-play" data-id="${r.id}" data-title="${esc(r.title)}">${r.thumb ? `<img src="${esc(r.thumb)}" alt="" loading="lazy">` : '<div class="yr-noimg">🎵</div>'}<div class="yr-t"><b>${esc(r.title)}</b><span>${esc(r.channel)}</span></div><button class="yr-save" data-act="yt-save" data-id="${r.id}" data-title="${esc(r.title)}" aria-label="Guardar en favoritos">★</button></div>`).join('')
      : (S.ytQuery ? '<div class="empty">Sin resultados</div>' : '<div class="empty">Buscá una canción, un artista, una lista…</div>');
    search = `<form class="add" data-form="yt-search"><input name="t" value="${esc(S.ytQuery || '')}" placeholder="Buscar en YouTube…" autocomplete="off"><button class="btn" type="submit">Buscar</button></form><div class="yres-list">${res}</div>`;
  }
  const tiles = sts.length ? sts.map((s) => `<button class="mstation${s.id === S.music.station ? ' on' : ''}" data-act="music-play" data-id="${s.id}">
      <span class="me">${esc(s.emoji || '🎵')}</span><span class="mn">${esc(s.name)}</span>
      ${S.musicEdit ? `<span class="mx" data-act="music-del" data-id="${s.id}" aria-label="Borrar">✕</span>` : ''}
    </button>`).join('') : '<div class="empty" style="grid-column:1/-1">Guardá tus radios o canciones con la ★</div>';
  return `<div class="musica">
    <section class="card mplayer">
      <div class="card-h"><h2>Música</h2>${live ? `<span class="muted" style="font-weight:800">${esc(S.music.title || '')}</span>` : '<span>YouTube en la tablet</span>'}</div>
      <div id="music-stage" class="mstage">${live ? '' : '<div class="mstage-empty"><span class="big">🎵</span><span>Buscá algo en YouTube o elegí un favorito</span></div>'}</div>
      <div class="mctrl">
        <button class="btn ${live ? '' : 'ghost'}" ${live ? '' : 'disabled'} data-act="music-toggle">⏯ Pausa / seguir</button>
        <button class="btn ghost" ${live ? '' : 'disabled'} data-act="music-stop">■ Parar</button>
        <div class="mvol"><span>🔉</span><input type="range" min="0" max="100" value="${vol}" data-vol aria-label="Volumen"><span>🔊</span></div>
      </div>
    </section>
    <div class="stack mcol">
      <section class="card ytcard"><div class="card-h"><h2>Buscar</h2>${hasKey ? '<button class="small" style="font-weight:800;color:var(--muted)" data-act="yt-key-edit">Cambiar clave</button>' : ''}</div>${search}</section>
      <section class="card mstations"><div class="card-h"><h2>Favoritos</h2><button class="small" style="font-weight:800;color:var(--primary)" data-act="music-edit">${S.musicEdit ? 'Listo' : 'Editar'}</button></div>
        <div class="mgrid2">${tiles}</div>
        ${S.music.lastRef && !cur ? '<button class="btn ghost sm" data-act="music-save">★ Guardar lo que suena</button>' : ''}
      </section>
    </div>
  </div>`;
}
function musicModal(m) {
  const f = m.f;
  return `<h2>Guardar estación</h2>
    <div class="row2"><label class="field" style="flex:0 0 90px">Ícono<input data-mf="emoji" value="${esc(f.emoji)}" style="font-size:24px;text-align:center"></label><label class="field">Nombre<input data-mf="name" value="${esc(f.name)}" placeholder="Ej: Cumbia, Rock nacional, Para los chicos"></label></div>
    <div class="row2"><button class="btn ghost" data-act="close">Cancelar</button><button class="btn" data-act="ms-ok">Guardar</button></div>`;
}

/* ================================================================ tablero de mensajes */
const BOARD_KEY = 'centro_familiar_board';
const NOTE_COLORS = [
  ['amarillo', '#FFD86B', '#4A3600'],
  ['rosa', '#FF9FC2', '#5A0E2C'],
  ['celeste', '#8CC8FF', '#0A2E52'],
  ['verde', '#9BE8B0', '#07301A'],
  ['naranja', '#FFB37A', '#4A2300'],
  ['violeta', '#C7B3FF', '#241048'],
];
const boardColor = (id) => NOTE_COLORS.find((c) => c[0] === id) || NOTE_COLORS[0];
async function loadBoard() { try { S.board = (await ha.getUserData(BOARD_KEY)) || []; } catch { S.board = []; } }
let boardBusy = Promise.resolve();
function boardMutate(fn) {
  boardBusy = boardBusy.then(async () => {
    try { const fresh = await ha.getUserData(BOARD_KEY); if (Array.isArray(fresh)) S.board = fresh; } catch {}
    fn(S.board); render();
    try { await ha.setUserData(BOARD_KEY, S.board); } catch (e) { toast('No se pudo guardar', true); }
  });
  return boardBusy;
}
setInterval(async () => {
  if (!ha.connected || S.view !== 'main' || (S.tab !== 'mensajes' && !S.saver) || S.modal) return;
  try { const fresh = await ha.getUserData(BOARD_KEY); if (Array.isArray(fresh) && JSON.stringify(fresh) !== JSON.stringify(S.board)) { S.board = fresh; render(); } } catch {}
}, 60000);
function boardAuthors() { const a = ['Mamá', 'Papá']; ((S.t && S.t.kids) || []).forEach((k) => a.push(k.name)); return a; }
function noteWhen(at) {
  const d = new Date(at), n = new Date();
  if (d.toDateString() === n.toDateString()) return 'Hoy ' + hhmm(d);
  if (startOfDay(n) - startOfDay(d) === 86400000) return 'Ayer ' + hhmm(d);
  return cap(d.toLocaleDateString('es-AR', { weekday: 'short', day: 'numeric', month: 'short' }));
}
function viewMensajes() {
  const notes = (S.board || []).slice().sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || b.at - a.at);
  const tiles = notes.length ? notes.map((m) => {
    const c = boardColor(m.color);
    return `<div class="note${m.pinned ? ' pinned' : ''}" style="--nb:${c[1]};--nf:${c[2]}">
      <div class="note-top"><button class="note-pin${m.pinned ? ' on' : ''}" data-act="note-pin" data-id="${m.id}" aria-label="Fijar en el protector">${m.pinned ? '📌' : '📍'}</button><span class="grow"></span><button class="note-x" data-act="note-del" data-id="${m.id}" aria-label="Borrar">✕</button></div>
      <button class="note-txt" data-act="note-edit" data-id="${m.id}">${esc(m.text)}</button>
      <div class="note-ft">${m.author ? `<b>${esc(m.author)}</b>` : '<span></span>'}<span>${esc(noteWhen(m.at))}</span></div>
    </div>`;
  }).join('') : '<div class="empty">No hay mensajes.<br>Tocá "+ Nota" para dejar uno en la heladera.</div>';
  return `<section class="card scroll" style="height:100%">
    <div class="card-h"><h2>Mensajes</h2><button class="btn sm" data-act="note-new">+ Nota</button></div>
    <div class="board">${tiles}</div>
  </section>`;
}
function noteModal(m) {
  const f = m.f;
  return `<h2>${m.isNew ? 'Nueva nota' : 'Editar nota'}</h2>
    <label class="field">Mensaje<textarea data-mf="text" rows="3" placeholder="Ej: Compré pan. Mica, llevás la mochila azul.">${esc(f.text)}</textarea></label>
    <div class="field">De parte de<div class="pills">${['', ...boardAuthors()].map((a) => `<button class="${f.author === a ? 'on' : ''}" data-act="note-who" data-a="${esc(a)}">${a ? esc(a) : 'Nadie'}</button>`).join('')}</div></div>
    <div class="field">Color<div class="swatches big">${NOTE_COLORS.map((c) => `<button class="${f.color === c[0] ? 'on' : ''}" style="background:${c[1]}" data-act="note-color" data-c="${c[0]}" aria-label="${c[0]}"></button>`).join('')}</div></div>
    <label class="checks"><label><input type="checkbox" data-mfc="pinned" ${f.pinned ? 'checked' : ''}>Mostrar en el protector de pantalla</label></label>
    <div class="row2">${m.isNew ? '' : `<button class="btn bad" data-act="note-del-modal" data-id="${m.id}">Borrar</button>`}<button class="btn ghost" data-act="close">Cancelar</button><button class="btn" data-act="note-ok">Guardar</button></div>`;
}

/* ================================================================ fotos del protector */
const PHOTO_EXT = /\.(jpe?g|png|webp|gif|bmp|heic|heif)$/i;
async function loadPhotos() {
  if (!S.cfg || !S.cfg.photos) { S.photos = []; return; }
  try {
    const root = S.cfg.photoFolder || 'media-source://media_source/local/.';
    const ids = [];
    async function walk(id, depth) {
      if (depth > 3 || ids.length > 300) return;
      let r; try { r = await ha.send({ type: 'media_source/browse_media', media_content_id: id }); } catch { return; }
      for (const ch of (r.children || [])) {
        const isImg = ch.media_class === 'image' || PHOTO_EXT.test(ch.title || '') || PHOTO_EXT.test(ch.media_content_id || '');
        if (isImg) ids.push(ch.media_content_id);
        else if ((ch.can_expand || ch.media_class === 'directory') && ch.media_content_id !== id) await walk(ch.media_content_id, depth + 1);
      }
    }
    await walk(root, 0);
    for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
    const urls = [];
    for (const id of ids.slice(0, 80)) {
      try { const rr = await ha.send({ type: 'media_source/resolve_media', media_content_id: id }); if (rr && rr.url) urls.push(/^https?:/.test(rr.url) ? rr.url : location.origin + rr.url); } catch {}
    }
    S.photos = urls; S.photosAt = Date.now(); S.photoIdx = 0;
  } catch (e) { console.warn('fotos', e); S.photos = []; }
}

/* ================================================================ eventos */
document.addEventListener('pointerdown', () => { S.lastTouch = Date.now(); }, true);
document.addEventListener('click', (e) => {
  const t = e.target;
  // Dejar que los controles nativos (checkbox, texto, select) y sus labels funcionen solos.
  if (t.closest('input, textarea, select, option')) return;
  const lab = t.closest('label');
  if (lab && lab.querySelector('input, textarea, select')) return;
  const el = t.closest('[data-act]');
  if (!el) return;
  const fn = A[el.dataset.act];
  if (fn) { e.preventDefault(); fn(el.dataset, el, e); }
});
document.addEventListener('submit', async (e) => {
  const kf = e.target.closest('form[data-form="yt-key"]');
  if (kf) { e.preventDefault(); const el = document.getElementById('ytkeyin'); const k = (el && el.value || '').trim(); if (!k) { toast('Pegá la clave', true); return; } S.cfg.ytKey = k; saveCfg(false); toast('Clave guardada'); render(); return; }
  const sf = e.target.closest('form[data-form="yt-search"]');
  if (sf) { e.preventDefault(); const q = sf.querySelector('input').value.trim(); if (q) { sf.querySelector('input').blur(); ytSearch(q); } return; }
  const mf = e.target.closest('form[data-form="music-add"]');
  if (mf) {
    e.preventDefault();
    const inp = mf.querySelector('input'); const pr = parseYouTube(inp.value);
    if (!pr) { toast('No reconocí ese link de YouTube', true); return; }
    S.music.station = null; S.music.lastRef = pr; S.music.title = pr.kind === 'playlist' ? 'Lista de YouTube' : 'Video de YouTube'; S.music.playing = true;
    inp.value = ''; inp.blur(); ytPlayRef(pr.kind, pr.ref); render();
    return;
  }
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
  if (el.dataset.vol !== undefined) { S.cfg[MVOL_KEY] = +el.value; if (ytPlayer) try { ytPlayer.setVolume(+el.value); } catch {} }
  if (S.form) {
    if (el.dataset.f !== undefined) S.form[el.dataset.f] = el.value;
    if (el.dataset.fp !== undefined) S.form.plano[el.dataset.fp] = el.value;
    if (el.dataset.fd !== undefined) { S.form.cenas = S.form.cenas || {}; S.form.cenas[el.dataset.fd] = el.value; }
    if (el.dataset.fc !== undefined) S.form.countdowns[+el.dataset.fc][el.dataset.k] = el.value;
  }
  if (S.modal && S.modal.type === 'event' && el.dataset.ef !== undefined) S.modal.f[el.dataset.ef] = el.type === 'checkbox' ? el.checked : el.value;
  if (S.modal && S.modal.f && el.dataset.mf !== undefined) S.modal.f[el.dataset.mf] = el.value;
  if (S.form && el.dataset.fg !== undefined) { S.form.pumpGuard = { ...(S.form.pumpGuard || {}) }; S.form.pumpGuard[el.dataset.fg] = el.value; }
  if (S.tf && el.dataset.tk !== undefined) S.tf.kids[+el.dataset.tk][el.dataset.k] = el.value;
});
document.addEventListener('change', (e) => {
  if (e.target.dataset.vol !== undefined) saveCfg(false);
  if (S.modal && S.modal.f && e.target.dataset.mfc !== undefined) S.modal.f[e.target.dataset.mfc] = e.target.checked;
  if (S.form && e.target.dataset.fb !== undefined) S.form[e.target.dataset.fb] = e.target.checked;
  if (S.tf && e.target.dataset.tkc !== undefined) { S.tf.kids[+e.target.dataset.tkc][e.target.dataset.k] = e.target.checked; }
  if (S.tf && e.target.dataset.tfc !== undefined) { S.tf[e.target.dataset.tfc] = e.target.checked; }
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
  if (e.key === 'Enter' && S.voice.open && document.activeElement && document.activeElement.id === 'vaskin') { e.preventDefault(); A['voice-send'](); }
  if (S.modal && S.modal.type === 'calc') {
    const k = e.key;
    if (/^[0-9.]$/.test(k) || ['+', '-', '*', '/'].includes(k)) A['calc-key']({ k });
    else if (k === 'Enter' || k === '=') { e.preventDefault(); A['calc-eq'](); }
    else if (k === 'Backspace') A['calc-back']();
    else if (k === 'Escape') A.close();
    else if (k === 'c' || k === 'C') A['calc-clear']();
  }
});
setInterval(() => { S.camTick = Date.now(); if (S.tab === 'casa' && !S.modal) document.querySelectorAll('.cam img').forEach((img) => { const b = img.closest('[data-id]'); if (b) img.src = camUrl(puntoEntity(b.dataset.id)); }); if (S.modal && S.modal.type === 'camera') { const img = $layer.querySelector('img'); if (img) img.src = camUrl(S.modal.ent); } }, 10000);

boot();
