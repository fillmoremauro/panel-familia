/* Plano de la casa (dibujado a partir del croquis de Mauro) y puntos de control. */
'use strict';

// Cada punto se asocia a un equipo de Home Assistant. "match" busca por nombre.
const PLANO_PUNTOS = [
  { id: 'parque', label: 'Reflectores parque', kind: 'light', match: ['reflector', 'parque'], domains: ['light', 'switch'],
    points: [[318, 272], [385, 272], [452, 272]], labelAt: [385, 298] },
  { id: 'pileta_luz', label: 'Luz pileta', kind: 'light', match: ['luz pileta'], domains: ['light', 'switch'],
    points: [[338, 178], [440, 178]], labelAt: [389, 160] },
  { id: 'contrafrente', label: 'Contrafrente', kind: 'light', match: ['contrafrente'], domains: ['light', 'switch'],
    points: [[268, 318], [186, 340], [262, 352]], labelAt: [200, 316] },
  { id: 'frente', label: 'Luz frente', kind: 'light', match: ['luz frente', 'frente'], domains: ['light', 'switch'],
    points: [[150, 655], [214, 676], [214, 716]], labelAt: [150, 700] },
  { id: 'filtro', label: 'Filtro pileta', kind: 'pump', match: ['filtro'], domains: ['switch', 'light'], protected: true,
    points: [[492, 262]], labelAt: [522, 292] },
  { id: 'bomba', label: 'Bomba de agua', kind: 'pump', match: ['bomba sum', 'bomba'], domains: ['switch', 'light'], protected: true,
    points: [[226, 214]], labelAt: [226, 196] },
  { id: 'martita', label: 'Martita', kind: 'vacuum', match: ['martita'], domains: ['vacuum'],
    points: [[258, 607]], labelAt: [232, 640] },
  { id: 'cam_quincho', label: 'Cámara quincho', kind: 'camera', match: ['ljv', 'quincho'], domains: ['camera'],
    points: [[70, 210]], labelAt: [108, 236] },
  { id: 'cam_frente', label: 'Cámara frente', kind: 'camera', match: ['ofl', 'frente'], domains: ['camera'],
    points: [[66, 700]], labelAt: [96, 726] },
];

function normalizeName(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
}

/** Asocia automáticamente cada punto con una entidad por su nombre. */
function autoMapPlano(states) {
  const used = new Set();
  const map = {};
  const all = Object.values(states);
  // primero los más específicos
  const order = ['contrafrente', 'parque', 'pileta_luz', 'filtro', 'bomba', 'martita', 'cam_quincho', 'cam_frente', 'frente'];
  for (const id of order) {
    const p = PLANO_PUNTOS.find((x) => x.id === id);
    const cands = all.filter((s) => p.domains.includes(s.entity_id.split('.')[0]) && !used.has(s.entity_id));
    let hit = null;
    for (const m of p.match) {
      hit = cands.find((s) => normalizeName(s.attributes.friendly_name || s.entity_id).includes(m))
        || cands.find((s) => normalizeName(s.entity_id).includes(m.replace(/ /g, '_')));
      if (hit) break;
    }
    if (!hit && p.kind === 'vacuum') hit = cands[0] || null;
    if (hit) { map[id] = hit.entity_id; used.add(hit.entity_id); }
  }
  return map;
}

const ICONS = {
  light: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z"/>',
  pump: '<path d="M12 3s-6 6.5-6 11a6 6 0 0 0 12 0c0-4.5-6-11-6-11z"/>',
  vacuum: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2.5"/><path d="M12 4v3"/>',
  camera: '<rect x="3" y="7" width="13" height="10" rx="2"/><path d="M16 11l5-3v8l-5-3"/>',
};

/** Devuelve el SVG del plano. stateOf(id) → 'on' | 'off' | 'cleaning' | 'na' */
function renderPlanoSVG(stateOf, opts = {}) {
  const room = (x, y, w, h, label, fill = '#1A1D25') =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="${fill}" stroke="#2F3340" stroke-width="1.5"/>` +
    (label ? `<text x="${x + w / 2}" y="${y + h / 2 + 5}" class="pl-room">${label}</text>` : '');

  let pts = '';
  for (const p of PLANO_PUNTOS) {
    const st = stateOf(p.id);
    const on = st === 'on' || st === 'cleaning';
    const na = st === 'na';
    let fill = '#1C1F27', stroke = '#3A3F4C', ic = '#8B93A3';
    if (on && p.kind === 'light') { fill = '#FFB547'; stroke = '#FFD38A'; ic = '#3A2300'; }
    if (on && p.kind === 'pump') { fill = '#38C6F4'; stroke = '#A5E8FF'; ic = '#04202C'; }
    if (on && p.kind === 'vacuum') { fill = '#34D399'; stroke = '#A7F3D0'; ic = '#04241A'; }
    if (p.kind === 'camera') { fill = '#2A2E3A'; stroke = '#4A505F'; ic = '#C9CEDA'; }
    const op = na ? 0.35 : 1;
    pts += `<g class="pl-hot${on ? ' on' : ''}" data-act="plano" data-id="${p.id}" style="opacity:${op}" role="button" aria-label="${p.label}">`;
    if (on && p.kind === 'light') {
      for (const [x, y] of p.points) pts += `<circle cx="${x}" cy="${y}" r="30" fill="url(#glow)"/>`;
    }
    for (const [x, y] of p.points) {
      pts += `<circle cx="${x}" cy="${y}" r="17" fill="${fill}" stroke="${stroke}" stroke-width="2"/>` +
        `<g transform="translate(${x - 10},${y - 10}) scale(0.833)" fill="none" stroke="${ic}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${ICONS[p.kind]}</g>`;
    }
    if (opts.labels !== false) {
      const [lx, ly] = p.labelAt;
      pts += `<text x="${lx}" y="${ly}" class="pl-label${on ? ' on' : ''}">${p.label}${p.protected ? ' 🔒' : ''}</text>`;
    }
    pts += '</g>';
  }

  return `<svg viewBox="0 0 600 790" class="plano" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Plano de la casa">
  <defs>
    <radialGradient id="glow"><stop offset="0%" stop-color="#FFB547" stop-opacity=".75"/><stop offset="100%" stop-color="#FFB547" stop-opacity="0"/></radialGradient>
    <linearGradient id="water" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0B6E99"/><stop offset="100%" stop-color="#2BB3E6"/></linearGradient>
    <pattern id="grass" width="16" height="16" patternUnits="userSpaceOnUse"><rect width="16" height="16" fill="#111C17"/><path d="M3 11l2-4M10 14l2-5" stroke="#183026" stroke-width="1.3"/></pattern>
  </defs>
  <path d="M30 30 H570 V300 H286 V748 H30 Z" fill="url(#grass)" stroke="#2D5A42" stroke-width="2"/>
  <rect x="30" y="752" width="256" height="30" rx="6" fill="#1A1D25"/>
  <text x="158" y="772" class="pl-room small">Calle</text>
  ${room(44, 44, 128, 196, 'Quincho', '#1E2029')}
  <rect x="290" y="124" width="200" height="140" rx="12" fill="#1C1F28" stroke="#2F3340" stroke-width="1.5"/>
  <rect x="306" y="142" width="168" height="98" rx="18" fill="url(#water)" stroke="#5AD4FF" stroke-width="1.5"/>
  <path d="M322 196 q18 -10 36 0 t36 0 t36 0" fill="none" stroke="rgba(255,255,255,.35)" stroke-width="2"/>
  <text x="390" y="230" class="pl-room water">Pileta</text>
  <text x="200" y="268" class="pl-room soft">Fondo</text>
  <text x="430" y="72" class="pl-room soft">Parque</text>
  <rect x="44" y="330" width="236" height="300" rx="10" fill="#15181F" stroke="#3A3F4C" stroke-width="2"/>
  ${room(50, 336, 72, 138, 'Hab.')}
  ${room(176, 356, 98, 88, 'Hab.')}
  ${room(50, 478, 84, 64, 'Baño')}
  ${room(138, 462, 38, 96, '')}
  <text x="157" y="514" class="pl-room tiny">Baño</text>
  ${room(180, 448, 94, 118, 'Living')}
  ${room(50, 570, 80, 56, 'Cocina')}
  ${room(134, 570, 102, 56, 'Comedor')}
  ${room(238, 584, 38, 42, '', '#1E2129')}
  <path d="M30 636 H286" stroke="#2D5A42" stroke-width="1.5" stroke-dasharray="5 6"/>
  <text x="120" y="742" class="pl-room soft">Patio / Frente</text>
  ${pts}
</svg>`;
}
