// Mapa de punts de l'Estudi d'Oferta: els habitatges d'un mateix edifici (o d'edificis contigus) són un sol punt.
import { esc, esNum } from './format.js';
import { mapaBase } from './mapa.js';
import { nd } from './oferta.js';

const DIST_MAX = 15, M_LAT = 111320, M_LON = M_LAT * Math.cos(41.7 * Math.PI / 180), rad = g => g * Math.PI / 180;
function distancia(a, b) {
  const f1 = rad(a.lat), f2 = rad(b.lat), h = Math.sin((f2 - f1) / 2) ** 2 + Math.cos(f1) * Math.cos(f2) * Math.sin(rad(b.lon - a.lon) / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(h));
}
/** De més a menys habitatges, cada ubicació s'afegeix al punt més proper a 15 m o menys, o n'obre un de nou. */
export function agrupa(files) {
  const llocs = new Map();
  for (const f of files) if (esNum(f.lat) && esNum(f.lon)) { const k = `${f.lat}|${f.lon}`; if (!llocs.has(k)) llocs.set(k, { lat: f.lat, lon: f.lon, hab: [] }); llocs.get(k).hab.push(f); }
  const ordre = [...llocs.values()].sort((a, b) => b.hab.length - a.hab.length || a.lat - b.lat || a.lon - b.lon), graella = new Map(), grups = [], C = 2 * DIST_MAX;
  for (const l of ordre) {
    const cx = Math.floor(l.lon * M_LON / C), cy = Math.floor(l.lat * M_LAT / C); let millor = null, dm = DIST_MAX;
    for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) for (const g of graella.get(`${cx + dx}|${cy + dy}`) || []) { const d = distancia(l, g); if (d <= dm) { millor = g; dm = d; } }
    if (!millor) { millor = { lat: l.lat, lon: l.lon, hab: [] }; grups.push(millor); const k = `${cx}|${cy}`; if (!graella.has(k)) graella.set(k, []); graella.get(k).push(millor); }
    millor.hab.push(...l.hab);
  }
  return grups;
}
export function pista(g) {
  const p = g.hab.map(h => h.m2).filter(esNum), n = g.hab.length;
  return n === 1 ? `${esc(g.hab[0].mun)} · ${nd(g.hab[0].m2, 0)} €/m²` : `${esc(g.hab[0].mun)} · ${n} habitatges · ${p.length ? `${nd(Math.min(...p), 0)}–${nd(Math.max(...p), 0)} €/m²` : ''}`;
}
export function fitxa(g) {
  const [u] = g.hab;
  if (g.hab.length === 1) return `<b>${esc(u.mun)}</b><br>Preu mitjà: ${nd(u.preu, 0)} €<br>Preu m² útil: ${nd(u.m2, 0)} €/m²<br>Superfície útil: ${nd(u.sup)} m²`;
  return `<b>${esc(u.mun)} — ${g.hab.length} habitatges en aquest punt</b><div class="fitxa-punts"><table><thead><tr><th>Hab.</th><th>Banys</th><th>Superf.</th><th>Preu</th><th>€/m²</th></tr></thead><tbody>`
    + g.hab.map(h => `<tr><td>${nd(h.dorm, 0)}</td><td>${nd(h.banys, 0)}</td><td>${nd(h.sup, 0)} m²</td><td>${nd(h.preu, 0)} €</td><td>${nd(h.m2, 0)} €/m²</td></tr>`).join('') + '</tbody></table></div>';
}
/** Pinta els punts, agrupats segons el zoom. clau de contingut: si no canvia, el mapa es queda com està. */
export function mapaPunts(files, contingut) {
  const L = window.L, m = mapaBase('of_punts', { centre: [41.7, 1.6], zoom: 8 });
  if (m.contingut === contingut) return m;
  if (m.capa) { m.control.removeLayer(m.capa); m.map.removeLayer(m.capa); }
  m.contingut = contingut; m.capa = L.markerClusterGroup({ disableClusteringAtZoom: 17, chunkedLoading: true });
  m.capa.addLayers(agrupa(files).map(g => L.marker([g.lat, g.lon]).bindPopup(() => fitxa(g), { maxWidth: 360 }).bindTooltip(() => pista(g))));
  m.capa.addTo(m.map); m.control.addOverlay(m.capa, 'Habitatges en oferta');
  return m;
}
