// Mapes de Leaflet: base clara o fosca segons el tema, municipis o províncies pintats per trams i llegenda.
import { tema } from './colors.js';
import { arrod, es, esc, esNum } from './format.js';
import { guio } from './grafics.js';
import { afegeix, el } from './ui.js';

const TESSELES = c => `https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_${c}_Gray_Base/MapServer/tile/{z}/{y}/{x}`;
const SENSE = '#d9d9d9';
const YLORRD = { 3: ['#ffeda0', '#feb24c', '#f03b20'], 4: ['#ffffb2', '#fecc5c', '#fd8d3c', '#e31a1c'], 5: ['#ffffb2', '#fecc5c', '#fd8d3c', '#f03b20', '#bd0026'], 6: ['#ffffb2', '#fed976', '#feb24c', '#fd8d3c', '#f03b20', '#bd0026'] };

let leaflet = null, grups = null;
const full = cami => new Promise(fet => { const l = el('link', { rel: 'stylesheet', href: cami }); l.onload = l.onerror = fet; document.head.append(l); });
/** Baixa Leaflet el primer cop que cal un mapa (i l'agrupador de marcadors, si es demana). */
export async function carregaLeaflet(ambGrups = false) {
  leaflet ||= Promise.all([full('vendor/leaflet/leaflet.css'), guio('vendor/leaflet/leaflet.js')]).catch(e => { leaflet = null; throw e; });
  await leaflet;
  if (ambGrups) { grups ||= Promise.all([full('vendor/markercluster/MarkerCluster.css'), full('vendor/markercluster/MarkerCluster.Default.css'), guio('vendor/markercluster/leaflet.markercluster.js')]).catch(e => { grups = null; throw e; }); await grups; }
}

export const mapes = new Map();      // clau -> mapa viu: en canviar d'any o d'indicador només es repinta, i es conserven la posició i el zoom
/** Mapa amb les dues bases (clara i fosca), l'escala i el control de capes. */
export function mapaBase(clau, { centre, zoom, capes = {}, classe = '' }) {
  let m = mapes.get(clau);
  if (!m) {
    const L = window.L, div = el('div', { class: `mapa ${classe}` }), base = c => L.tileLayer(TESSELES(c), { attribution: 'Esri, HERE, Garmin, © OpenStreetMap contributors', maxNativeZoom: 16, maxZoom: 18, className: 'tessela' });
    const map = L.map(div, { center: centre, zoom, zoomSnap: 0.25, preferCanvas: true }), clar = base('Light'), fosc = base('Dark');
    L.control.scale().addTo(map);
    m = { div, map, clar, fosc, control: L.control.layers({ Clar: clar, Fosc: fosc }, capes).addTo(map), tema: null, nou: true };
    mapes.set(clau, m);
  }
  if (m.tema !== tema()) { m.tema = tema(); const f = m.tema === 'dark'; m.map.removeLayer(f ? m.clar : m.fosc); (f ? m.fosc : m.clar).addTo(m.map); }
  afegeix(m.div);
  requestAnimationFrame(() => { m.map.invalidateSize({ animate: false }); if (m.nou && m.enMostrar) m.enMostrar(); m.nou = false; });
  return m;
}

/** Llegenda en llista vertical, a baix a la dreta. files: [[color, text]] */
export function llegenda(m, titol, files) {
  if (!m.llegenda) { m.llegenda = window.L.control({ position: 'bottomright' }); m.llegenda.onAdd = () => el('div', { class: 'llegenda-mapa' }); m.llegenda.addTo(m.map); }
  m.llegenda.getContainer().innerHTML = `<b>${esc(titol)}</b>${files.map(([c, t]) => `<div><i style="background:${c}"></i>${esc(t)}</div>`).join('')}`;
}

/** Talls de color. Per quantils, perquè la distribució és molt asimètrica (Barcelona s'endú l'extrem); si no n'hi ha prou, sis trams iguals. */
function talls(valors) {
  const v = valors.filter(esNum).sort((a, b) => a - b);
  if (v.length >= 10) {
    const q = p => { const i = p * (v.length - 1), k = Math.floor(i); return v[k] + (i - k) * ((v[k + 1] ?? v[k]) - v[k]); };
    const t = [...new Set([0, .5, .75, .9, .96, .99, 1].map(p => Number(q(p).toFixed(2))))].sort((a, b) => a - b);
    if (t.length >= 3) { t[0] = Math.min(t[0], v[0]); t[t.length - 1] = Math.max(t.at(-1), v.at(-1)); return t; }
  }
  let [a, b] = v.length ? [v[0], v.at(-1)] : [0, 1]; if (a === b) { a -= .5; b += .5; }
  return Array.from({ length: 7 }, (_, i) => a + (b - a) * i / 6);
}
/** Trams d'un indicador: color de cada valor i files de la llegenda. */
export function trams(valors) {
  const t = talls(valors), n = t.length - 1, paleta = YLORRD[Math.max(3, n)], dades = valors.filter(esNum), files = [];
  const color = v => { if (!esNum(v)) return SENSE; let i = 0; while (i < n - 1 && v >= t[i + 1]) i++; return paleta[i]; };
  if (dades.length) {
    const enters = dades.every(Number.isInteger);
    for (let i = 0; i < n; i++) {
      let de = t[i], a = t[i + 1];
      if (enters) { de = Math.ceil(de); a = i === n - 1 ? Math.floor(a) : Math.ceil(a) - 1; if (de > a) continue; }
      files.push([paleta[i], es(de) === es(a) ? es(de) : `${es(de)} – ${es(a)}`]);
    }
  }
  if (dades.length < valors.length) files.push([SENSE, 'Sense dades']);
  return { color, files };
}

/** Mapa de municipis o de províncies. valors: {codi: valor}; noms: {codi: nom}. */
export function mapaTrams(clau, geo, { valors, noms, etiqueta, titol, centre, zoom, limits = null, requadre = null }) {
  const L = window.L, m = mapaBase(clau, { centre, zoom }), codis = geo.features.map(f => f.properties.codi), v = c => valors[c] ?? NaN;
  const { color, files } = trams(codis.map(v));
  const estil = f => { const x = v(f.properties.codi); return { fillColor: color(x), fillOpacity: esNum(x) ? .78 : .25, weight: .35, color: '#444444' }; };
  const text = f => { const x = v(f.properties.codi); return `<table><tr><th>${etiqueta}:</th><td>${esc(noms[f.properties.codi] || '')}</td></tr><tr><th>Valor:</th><td>${esNum(x) ? es(arrod(x)) : 'Sense dades'}</td></tr></table>`; };
  m.text = text; m.estil = estil;
  if (!m.capa) {
    m.capa = L.geoJSON(geo, { style: estil, onEachFeature: (f, capa) => {
      capa.bindTooltip(() => m.text(f), { className: 'pista-mapa' });
      capa.on({ mouseover: () => { capa.setStyle({ weight: 2, color: '#C1571E' }); capa.bringToFront(); }, mouseout: () => capa.setStyle(m.estil(f)) });
    } }).addTo(m.map);
    if (requadre) L.rectangle(requadre, { color: '#8A6A55', weight: 1.2, dashArray: '6 5', fill: false, interactive: false }).addTo(m.map);
    // En pantalles estretes, la vista inicial s'ajusta perquè es vegi tot el territori.
    m.enMostrar = () => { if (limits || m.div.clientWidth < 640) m.map.fitBounds(limits || m.capa.getBounds(), { animate: false }); };
  } else m.capa.setStyle(estil);
  const nom = titol.replace(/ \d{4}$/, ''); m.control.removeLayer(m.capa); m.control.addOverlay(m.capa, nom);
  llegenda(m, titol, files);
  return m;
}

/** Color d'un degradat entre dos extrems, amb 256 passos (com el de la web original). */
const CLAR = [227, 169, 76], TERRA = [193, 87, 30];
export function degradat(v, min, max) {
  const i = max === min ? 255 : Math.min(255, Math.trunc((v - min) / (max - min) * 256));
  return `#${CLAR.map((a, k) => Math.round(a + (TERRA[k] - a) * i / 255).toString(16).padStart(2, '0')).join('')}`;
}
/** Mapa amb un degradat del valor més baix al més alt. valors: {codi: valor}; text(codi): el que surt en passar el cursor. */
export function mapaDegradat(clau, geo, { valors, text, titol, centre, zoom, classe = '', nomesAmbDada = false, opacitat = 0.78, vora = '#6B6B6B', decimals = 0 }) {
  const L = window.L, m = mapaBase(clau, { centre, zoom, classe }), v = f => valors[f.properties.codi], x = Object.values(valors).filter(esNum), min = Math.min(...x), max = Math.max(...x);
  m.text = text; m.valor = v;
  m.estil = f => (esNum(v(f)) ? { fillColor: degradat(v(f), min, max), fillOpacity: opacitat, weight: 0.35, opacity: 1, color: vora } : { fillColor: '#fff7ed', fillOpacity: nomesAmbDada ? 0 : 0.35, weight: nomesAmbDada ? 0 : 0.35, opacity: nomesAmbDada ? 0 : 1, color: vora });
  if (!m.capa) {
    m.capa = L.geoJSON(geo, { style: m.estil, onEachFeature: (f, capa) => {
      capa.bindTooltip(() => m.text(f.properties.codi), { className: 'pista-mapa', sticky: true });
      capa.on({ mouseover: () => { if (nomesAmbDada && !esNum(m.valor(f))) { capa.closeTooltip(); return; } capa.setStyle({ weight: 1.4, color: '#C1571E', fillOpacity: 0.9 }); capa.bringToFront(); }, mouseout: () => capa.setStyle(m.estil(f)),
        tooltipopen: () => { if (nomesAmbDada && !esNum(m.valor(f))) capa.closeTooltip(); } });
    } }).addTo(m.map);
    m.enMostrar = () => m.map.fitBounds(m.capa.getBounds(), { animate: false, padding: [6, 6] });
  } else m.capa.setStyle(m.estil);
  if (!m.llegenda) { m.llegenda = L.control({ position: 'bottomright' }); m.llegenda.onAdd = () => el('div', { class: 'llegenda-mapa' }); m.llegenda.addTo(m.map); }
  const iguals = min === max;
  m.llegenda.getContainer().innerHTML = x.length ? `<b>${esc(titol)}</b><span class="degradat"${iguals ? ' style="background:#C1571E"' : ''}></span><span class="extrems"><span>${es(min, decimals)}</span>${iguals ? '' : `<span>${es(max, decimals)}</span>`}</span>` : `<b>${esc(titol)}</b>Sense dades`;
  return m;
}
