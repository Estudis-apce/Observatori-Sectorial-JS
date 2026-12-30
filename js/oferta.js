// Estudi d'Oferta Obra Nova: dades dels habitatges, càlculs, textos, taules i gràfics comuns de les dues plantilles
// (la dels primers semestres, a oferta_1s.js, i la completa, a oferta_2s.js).
import { colorsSeries, TERRACOTA, TOTAL } from './colors.js';
import { base, json } from './dades.js';
import { FONTS } from './fonts.js';
import { arrod, es, esc, esNum, nomNatural, num, rodoPy } from './format.js';
import { grafic } from './grafics.js';
import { carregaLeaflet, mapaDegradat } from './mapa.js';
import { Vista, mitjana } from './taula.js';
import { botoDescarrega, htmlTaula } from './taules.js';
import { afegeix, anyStepper, columnes, el, font, html, llegeix, nota, triaIndicador } from './ui.js';

export const PLUR = 'Habitatges plurifamiliars', UNIF = 'Habitatges unifamiliars', TOTS = 'TOTAL HABITATGES';
export const DORMITORIS = ['0D', '1D', '2D', '3D', '4+D'];
const V_M2 = 'Preu de venda per m² útil (€)', V_PREU = "Preu mitjà de venda de l'habitatge (€)", V_SUP = 'Superfície mitjana (m² útils)', V_UNI = 'Unitats';
export const VARIABLES = { [V_M2]: 'm2', [V_PREU]: 'preu', [V_SUP]: 'sup', [V_UNI]: 'n' };
const TIPOLOGIES = { 'HABITATGES PLURIFAMILIARS': PLUR, 'HABITATGES UNIFAMILIARS': UNIF, [TOTS]: null };
// Nivell territorial -> camp de l'habitatge.
export const NIVELLS = { Catalunya: null, Províncies: 'prov', 'Àmbits territorials': 'amb', Municipis: 'mun', 'Districtes de Barcelona': 'dis' };
const TITOL_AMBIT = { Metropolità: 'Àmbit metropolità', 'Comarques Gironines': 'Àmbit de les Comarques Gironines', Penedès: 'Àmbit del Penedès', 'Camp de Tarragona': 'Àmbit del Camp de Tarragona',
  'Alt Pirineu i Aran': "Àmbit de l'Alt Pirineu i Aran", Ponent: 'Àmbit de Ponent', 'Comarques Centrals': 'Àmbit de les Comarques Centrals', "Terres de l'Ebre": "Àmbit de les Terres de l'Ebre" };
export const titolTerritori = (g, esProv) => (esProv ? `Província de ${g}` : TITOL_AMBIT[g] || `Àmbit de ${g}`);

/* ---- Dades --------------------------------------------------------------------------------------------------------------------- */
export const esPrimerSemestre = () => base.oferta.publicada.endsWith('_H1');
/** Noms de les edicions: l'any, a la plantilla dels primers semestres; «2S2026», a la completa. */
export const edicions = () => base.oferta.periodes.map(p => (esPrimerSemestre() ? p.slice(0, 4) : `2S${p.slice(0, 4)}`));
export const ultima = () => edicions().at(-1);
/** El mateix semestre fins a l'edició triada, en ordre. */
export const comparables = ed => edicions().filter(e => e <= ed);

let dades = null, punts = null;
const xifra = c => (c === '-' ? NaN : parseInt(c, 36));
function desplega(j) {
  const ed = edicions(), t = j.tires, files = new Array(j.n), comarca = new Map(base.municipis.map(m => [m[1], m[2]])), claus = Object.keys(t).filter(k => !['periode', 'dorm', 'banys', 'uni'].includes(k));
  const informat = Object.fromEntries(claus.map(k => [k, ed.map(() => false)]));       // un «sí o no» sense cap sí a tot el semestre és que no s'ha recollit
  for (let i = 0; i < j.n; i++) {
    const m = j.municipis[j.mun[i]], p = xifra(t.periode[i]), dorm = xifra(t.dorm[i]), banys = xifra(t.banys[i]), preu = num(j.preu[i]), sup = num(j.sup[i]);
    const f = files[i] = { p, ed: ed[p], mun: m[0], codi: m[1], prov: m[2], amb: m[3], corona: m[4], comarca: comarca.get(m[1]) ?? null, preu, sup, m2: preu / sup, dorm, banys, dormCat: esNum(dorm) ? (dorm >= 4 ? '4+D' : `${dorm}D`) : null, tip: t.uni[i] === '1' ? UNIF : PLUR };
    for (const k of claus) { f[k] = xifra(t[k][i]); if (f[k] > 0) informat[k][p] = true; }
    for (const k in j.textos) f[k] = j.textos[k][0][xifra(j.textos[k][1][i])] ?? null;
    f.dis = f.mun === 'Barcelona' ? f.bcn_district : null;
    if (j.placa) f.placa = num(j.placa[i]);
  }
  return { files, informat, perEdicio: Object.fromEntries(ed.map((e, p) => [e, files.filter(f => f.p === p)])), promocions: j.promocions };
}
/** Tot el que necessita qualsevol pantalla de l'apartat. ambPunts: també les coordenades. */
export async function carregaOferta({ mapa = false, ambPunts = false } = {}) {
  const [j, geo, prov, xy] = await Promise.all([dades || json('oferta/habitatges.json'), mapa ? json('geo/municipis.json') : null, mapa ? json('geo/provincies.json') : null,
    ambPunts && !punts ? json('oferta/punts.json') : null, mapa || ambPunts ? carregaLeaflet(ambPunts) : null]);
  if (!dades) dades = desplega(j);
  if (xy) { punts = true; dades.files.forEach((f, i) => { f.lat = num(xy[0][i]); f.lon = num(xy[1][i]); }); }
  return { ...dades, geo, prov };
}
export const filtra = (files, camp, g) => (camp ? files.filter(f => f[camp] === g) : files);
export const noms = (files, camp) => [...new Set(files.map(f => f[camp]).filter(x => x !== null && x !== undefined))].sort();
/** Quantes vegades surt cada valor, de més a menys (els empats, per ordre d'aparició). */
export function recompte(files, clau) {
  const m = new Map(), f = typeof clau === 'function' ? clau : x => x[clau];
  for (const x of files) { const v = f(x); if (v !== null && v !== undefined && !Number.isNaN(v)) m.set(v, (m.get(v) || 0) + 1); }
  return [...m].sort((a, b) => b[1] - a[1]);
}
export const mitjanaDe = (files, camp) => mitjana(files.map(f => f[camp]).filter(esNum));
export const resum = files => ({ n: files.length, preu: mitjanaDe(files, 'preu'), m2: mitjanaDe(files, 'm2'), sup: mitjanaDe(files, 'sup') });
export const nd = (x, d = 1) => (esNum(x) ? es(x, d) : 'n.d.');
export const compta = (n, singular, plural) => `${nd(n, 0)} ${n === 1 ? singular : plural}`;

/* ---- Textos -------------------------------------------------------------------------------------------------------------------- */
export function textCatalunya(files, ed) {
  const r = resum(files), top = recompte(files, 'mun');
  html(`<p>L'Estudi d'Oferta de Nova Construcció per a ${ed} inclou ${nd(r.n, 0)} habitatges únics en oferta, distribuïts en ${nd(top.length, 0)} municipis de Catalunya. El preu mitjà dels habitatges és de ${nd(r.preu, 0)} €, el preu mitjà per m² útil és de ${nd(r.m2, 0)} €/m² i la superfície útil mitjana se situa en ${nd(r.sup)} m². Els municipis amb més habitatges detectats en la mostra són: ${esc(top.slice(0, 5).map(x => x[0]).join(', ') || 'n.d.')}.</p>`);
}
export function textTerritori(files, camp, g, ed) {
  const z = filtra(files, camp, g), r = resum(z);
  html(`<p>Els resultats de l'Estudi d'Oferta de nova construcció de ${ed} per a ${esc(g)} mostren ${nd(r.n, 0)} habitatges en oferta, que representen el ${nd(z.length * 100 / files.length)}% de la mostra filtrada. El preu mitjà dels habitatges en venda és de ${nd(r.preu, 0)} €, amb una superfície útil mitjana de ${nd(r.sup)} m². Per tant, el preu per m² útil se situa en ${nd(r.m2, 0)} €/m² de mitjana.</p>`);
}
export function textZona(z, g, ed) {
  const r = resum(z), u = z.filter(f => f.tip === UNIF).length;
  html(`<p>${esPrimerSemestre() ? "L'any" : 'El'} ${ed}, ${esc(g)} registra ${compta(r.n, 'habitatge únic', 'habitatges únics')} en oferta. La superfície útil mitjana és de ${nd(r.sup)} m², el preu mitjà és de ${nd(r.preu, 0)} € i el preu per m² útil és de ${nd(r.m2, 0)} €/m². La mostra inclou ${compta(z.length - u, 'habitatge plurifamiliar', 'habitatges plurifamiliars')} i ${compta(u, 'habitatge unifamiliar', 'habitatges unifamiliars')}.</p>`);
}
export const fontOferta = () => font(FONTS.Oferta);

/* ---- Taules i Excel --------------------------------------------------------------------------------------------------------------- */
/** Valor d'un indicador: [tipologia de la taula][variable] -> xifra per edició. ambPromocions: només Catalunya, províncies i àmbits. */
export function indicadors(D, nivell, g, periodes = edicions(), zeros = false) {      // zeros: amb oferta total, la tipologia que no hi surt té zero habitatges
  const camp = NIVELLS[nivell], r = {};
  for (const [t, tip] of Object.entries(TIPOLOGIES)) {
    r[t] = Object.fromEntries(Object.keys(VARIABLES).map(v => [v, []]));
    for (const p of periodes) {
      const tots = filtra(D.perEdicio[p], camp, g), z = tots.filter(f => !tip || f.tip === tip), x = resum(z);
      for (const [v, k] of Object.entries(VARIABLES)) r[t][v].push(z.length ? x[k] : zeros && k === 'n' && tots.length ? 0 : NaN);
    }
  }
  const pr = D.promocions && D.promocions[nivell] && D.promocions[nivell][nivell === 'Catalunya' ? 'Catalunya' : g];
  r.promocions = D.promocions && nivell in D.promocions ? periodes.map(p => num(pr && pr[edicions().indexOf(p)])) : null;
  return r;
}
/** Taula amb les edicions en files i [tipologia, indicador] en columnes. */
export function taulaComparativa(D, nivell, g, periodes, { senseBuides = false } = {}) {
  const r = indicadors(D, nivell, g, periodes, true), cols = [], v = [];
  for (const t of Object.keys(TIPOLOGIES)) if (r[t][V_UNI].some(x => x > 0)) for (const k of Object.keys(VARIABLES)) { cols.push([t, k]); v.push(r[t][k]); }
  let pos = periodes.map((_, i) => i); if (senseBuides) pos = pos.filter(i => v.some(c => esNum(c[i])));
  if (r.promocions) { cols.unshift(['PROMOCIONS', 'Nombre de promocions']); v.unshift(r.promocions); }
  const vista = new Vista(cols, pos.map(i => ({ nom: periodes[i], v: v.map(c => c[i]) })), { nivells: ['', esPrimerSemestre() ? 'Any' : 'Període'] });
  vista.formatsCol = cols.map(c => (c[1].startsWith('Superfície') ? '#,##0.0' : '#,##0'));
  return vista;
}
export function pintaTaula(vista, fitxer) {
  html(htmlTaula(vista, { classe: 'comparativa' }));
  if (fitxer) botoDescarrega(vista, fitxer);
}
/** Mitjana d'un indicador per nombre d'habitacions (files) i de lavabos (columnes). */
function matriu(files, camp) {
  const m = {}, fs = new Set(), cs = new Set();
  for (const f of files) if (f.dorm >= 0 && f.banys > 0) { const a = `${f.dorm} ${f.dorm === 1 ? 'habitació' : 'habitacions'}`, b = `${f.banys} ${f.banys === 1 ? 'lavabo' : 'lavabos'}`; fs.add(a); cs.add(b); (m[`${a}|${b}`] ||= []).push(f[camp]); }
  const c = [...cs].sort();
  return new Vista(c, [...fs].sort().map(a => ({ nom: a, v: c.map(b => { const x = m[`${a}|${b}`]; return x ? nd(mitjana(x.filter(esNum)), 0) : '—'; }) })), { nivells: [''] });
}

/* ---- Gràfics ---------------------------------------------------------------------------------------------------------------------- */
export const MARGES = { l: 20, r: 20, t: 50, b: 30 };
export const eixTitol = text => ({ title: { text } });
export const fig = (data, layout = {}) => ({ data, layout: { separators: ',.', ...layout, margin: { ...MARGES, ...(layout.margin || {}) } } });
export const nomGrafic = t => html(`<b>${esc(t)}</b>`, 'nom-grafic');
export const mostra = (titol, f, op) => { nomGrafic(titol); if (typeof f === 'function') f(); else { const c = grafic(f, op); c.querySelector('.grafic').setAttribute('aria-label', titol); } };
/** [títol, figura] de dos en dos; l'últim, si queda sol, a tota l'amplada. */
export function graella(llista, op) {
  for (let i = 0; i < llista.length; i += 2) { const fila = llista.slice(i, i + 2); columnes(fila.map(() => 1), ...fila.map(([t, f, o]) => () => mostra(t, f, o || op))); }
}
export function noDisponible(titol, motiu) {
  return fig([], { height: 350, annotations: [{ text: `<b>${esc(titol)}</b><br>${esc(motiu)}`, x: 0.5, y: 0.5, xref: 'paper', yref: 'paper', showarrow: false, font: { size: 14 }, align: 'center' }], xaxis: { visible: false }, yaxis: { visible: false } });
}
/** Barres d'un sol color. files: [[categoria, valor]]; h: horitzontals. */
export function barres(files, nomCat, nomValor, { h = false, titol = null } = {}) {
  const c = files.map(f => f[0]), v = files.map(f => f[1]);
  return fig([{ type: 'bar', x: h ? v : c, y: h ? c : v, orientation: h ? 'h' : 'v', marker: { color: TERRACOTA }, hovertemplate: h ? `${nomValor}=%{x}<br>${nomCat}=%{y}<extra></extra>` : `${nomCat}=%{x}<br>${nomValor}=%{y}<extra></extra>` }],
    { xaxis: eixTitol(h ? nomValor : nomCat), yaxis: eixTitol(h ? nomCat : nomValor), ...(titol ? { title: { text: titol } } : {}) });
}
const puja = l => [...l].reverse().sort((a, b) => a[1] - b[1]);
export const barresProvincies = files => barres(puja(recompte(files, 'prov')), 'Província', 'Habitatges en oferta', { h: true });
export const barresMunicipis = files => barres(puja(recompte(files, 'mun').slice(0, 20)), 'Municipi', 'Habitatges en oferta', { h: true });
/** Sectors amb els percentatges a fora. files: [[nom, valor]] */
export const sectors = (files, nomCat, nomValor, { forat = 0.4, colors = colorsSeries(files.map(f => f[0])), marges = {}, ordena = true } = {}) =>
  fig([{ type: 'pie', labels: files.map(f => f[0]), values: files.map(f => f[1]), hole: forat, textposition: 'outside', textinfo: 'percent+label', marker: { colors }, hovertemplate: `${nomCat}=%{label}<br>${nomValor}=%{value}<extra></extra>`, ...(ordena ? {} : { sort: false }) }], { margin: marges });
function distribucio(files, camp, nom) {
  const x = files.map(f => f[camp]).filter(esNum), mit = mitjana(x);
  return fig([{ type: 'histogram', x, nbinsx: 25, marker: { color: TERRACOTA }, hovertemplate: `${nom}=%{x}<br>Habitatges=%{y}<extra></extra>` }], { xaxis: eixTitol(nom), yaxis: eixTitol("Nombre d'habitatges"), barmode: 'relative',
    shapes: [{ type: 'line', x0: mit, x1: mit, xref: 'x', y0: 0, y1: 1, yref: 'y domain', line: { color: TOTAL, dash: 'dash', width: 2 } }],
    annotations: [{ text: `Mitjana: ${nd(mit, 0)}`, showarrow: false, x: mit, xanchor: 'center', xref: 'x', y: 1, yanchor: 'bottom', yref: 'y domain' }] });
}
/** Apartat «Preus i superfícies» d'un municipi o d'un districte (sense la taula resum). */
export function preusZona(z) {
  const lib = { lib: 'cartesian' };
  graella([['Distribució de Preus per m² útil', distribucio(z, 'm2', 'Preu m² útil')], ['Distribució de Superfície útil', distribucio(z, 'sup', 'Superfície útil')]], lib);
  columnes([1, 1], ...[['Preus per m² útil segons nombre d\'habitacions i lavabos', 'm2'], ['Superfície en m² útils segons nombre d\'habitacions i lavabos', 'sup']].map(([t, k]) => () => {
    const m = matriu(z, k); nomGrafic(t); if (m.files.length) html(htmlTaula(m)); else html('—');
  }));
}

/* ---- Targetes de l'evolució interanual ----------------------------------------------------------------------------------------------- */
const TARGETES = [[V_UNI, 'Habitatges en oferta', 0, ''], [V_SUP, 'Superfície útil mitjana', 1, ' m²'], [V_M2, 'Preu de venda per m² útil', 0, ' €'], [V_PREU, 'Preu de venda mitjà', 0, ' €']];
export function targetesEvolucio(D, nivell, g, periodes) {
  const r = indicadors(D, nivell, g, periodes, true), val = (t, v) => r[t][v].map(x => (x > 0 || (x === 0 && v === V_UNI) ? x : null)), txt = (v, d, u) => (v === null ? '—' : nd(v, d) + u);
  const pastilla = ([abans, ara]) => {
    if (!abans || ara === null) return '';
    const v = rodoPy((ara / abans - 1) * 100), [c, f] = v > 0 ? ['ot-puja', '▲'] : v < 0 ? ['ot-baixa', '▼'] : ['ot-igual', '='];
    return `<span class="ot-var ${c}">${f} ${nd(Math.abs(v))} %</span>`;
  };
  const presents = [['HABITATGES PLURIFAMILIARS', 'Plurifamiliars'], ['HABITATGES UNIFAMILIARS', 'Unifamiliars']].filter(([t]) => val(t, V_UNI).some(v => v > 0)), sub = presents.length === 1 ? `<small>${presents[0][1]}</small>` : '';
  html(TARGETES.map(([v, titol, d, u]) => {
    const tot = val(TOTS, v), max = Math.max(0, ...tot.map(x => x || 0));
    return `<div class="oferta-targeta"><div class="ot-titol">${titol}${sub}</div><div class="ot-principal"><span class="ot-valor">${txt(tot[1], d, u)}</span>${pastilla(tot)}</div>`
      + periodes.map((p, i) => `<div class="ot-fila${i ? ' ot-actual' : ''}"><span>${p}</span><div><i style="width:${(tot[i] ? tot[i] / max * 100 : 0).toFixed(1)}%"></i></div><b>${txt(tot[i], d, u)}</b></div>`).join('')
      + (presents.length > 1 ? `<div class="ot-detall">${presents.map(([t, nom]) => { const x = val(t, v); return `<div class="ot-tipus"><span>${nom}</span><b>${txt(x[1], d, u)}</b><span>${pastilla(x)}</span></div>`; }).join('')}</div>` : '') + '</div>';
  }).join(''), 'oferta-targetes');
}

/* ---- Mapes de la introducció ---------------------------------------------------------------------------------------------------------- */
const CODI_PROV = { Barcelona: 8, Girona: 17, Lleida: 25, Tarragona: 43 };
function mapaOferta(clau, geo, valors, nomsMapa, zoom) {
  mapaDegradat(clau, geo, { valors, zoom, centre: [41.65, 1.55], classe: 'petit', titol: 'Habitatges en oferta', nomesAmbDada: true, opacitat: 0.82, vora: '#444444', text: c => `<b>${esc(nomsMapa[c])}</b><br>Habitatges en oferta: ${es(valors[c])}` });
}
export const mapaProvincies = (D, files) => () => mapaOferta('of_prov', { ...D.prov, features: D.prov.features.filter(f => Object.values(CODI_PROV).includes(f.properties.codi)) },
  Object.fromEntries(recompte(files, 'prov').map(([p, n]) => [CODI_PROV[p], n])), Object.fromEntries(Object.entries(CODI_PROV).map(([n, c]) => [c, n])), 7);
export const mapaMunicipis = (D, files) => () => mapaOferta('of_mun', D.geo, Object.fromEntries(recompte(files, 'codi')), nomsMunicipis(), 7);
export const nomsMunicipis = () => Object.fromEntries(base.municipis.map(m => [m[1], nomNatural(m[0])]));

/* ---- Barra ------------------------------------------------------------------------------------------------------------------------------ */
export const triaApartat = (clau, apartats) => triaIndicador(clau, [['Apartats', apartats.map(a => [a, a])]], { baixa: true });
export const triaEdicio = () => anyStepper('any', edicions(), ultima());
export const edicioTriada = () => llegeix('any', edicions(), ultima());
export const marcaApartat = () => afegeix(el('div', { class: 'apartat-inici' }));
/** Municipis per triar: els que tenen oferta a l'edició i el que ja hi havia triat, si en té en alguna altra. */
export function municipisPerTriar(D, ed) {
  const l = noms(D.perEdicio[ed], 'mun'), ja = llegeix('lloc', noms(D.files, 'mun'), 'Barcelona');
  return l.includes(ja) ? l : [...l, ja].sort();
}
