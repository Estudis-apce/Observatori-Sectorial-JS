// Càlcul dels indicadors: taules per període, xifra i variació de cada any, anys que es poden triar.
// Mateixos criteris que la web original (tidy_*, indicator_year, year_selector_options...).
import { base, DT } from './dades.js';
import { arrod, esNum, interval, MESOS, MESOS_CURTS, norma } from './format.js';
import { mitjana, suma, Taula, Vista } from './taula.js';

export const ANY_INICI_PANTALLA = 2022;      // primera columna de les taules trimestrals a pantalla
export const anyMax = () => base.any_max;            // últim any amb dades carregades
export const anyTancat = () => base.any_tancat;      // últim any complet
export const fiAny = () => `${base.any_max}-12-31`;

/* ---- Un 0, és una dada? ---------------------------------------------------------------------------------------------
   Als NIVELLS (preus, rendes, superfícies, tipus, índexs...) un 0 és impossible i vol dir «no publicat»; als RECOMPTES és un valor. */
const NIVELL = ['preu', 'renda', 'rende', 'superf', 'euríbor', 'euribor', "tipus d'interès", 'ipc', 'igc', 'irav', 'índex', 'index', 'taxa',
  'esforç', 'cost', 'mitjaneres', 'nau industrial', 'població ocupada', 'població activa', 'població desocupada', 'població inactiva',
  'ocupació del sector', 'afiliats', 'atur registrat', 'consum de ciment', "proporció d'hipoteques"];
export function zeroEsDada(etiqueta) {
  const nom = String(etiqueta).toLowerCase();
  return nom.startsWith('superfície transmesa') || !NIVELL.some(p => nom.includes(p));
}

/* ---- Taules a partir de les fonts ---------------------------------------------------------------------------------- */
// Cada mitjana i el recompte que li fa de pes: compravendes per als preus i les superfícies, contractes per a les rendes de lloguer.
const PES_DEL_PREU = { prvivt_: 'trvivt_', prvivs_: 'trvivs_', prvivn_: 'trvivn_', supert_: 'trvivt_', supers_: 'trvivs_', supern_: 'trvivn_', pmvivalq_: 'trvivalq_' };
export const cols = (prefixos, geo) => prefixos.map(p => p + geo);

function talla(font, crus, noms, ini, fi, nomIdx) {
  const pos = []; font.data.forEach((d, i) => { if (d >= ini && d <= fi) pos.push(i); });
  const dades = {}; crus.forEach((c, k) => { const s = font.col(c); dades[noms[k]] = pos.map(i => s[i]); });
  return new Taula(pos.map(i => font.idx[i]), nomIdx, [...noms], dades);
}
export function trimestral(font, crus, noms, ini, fi = fiAny()) {
  const t = talla(font, crus, noms, typeof ini === 'number' ? `${ini}-01-01` : ini, fi, 'Trimestre').senseCua();
  crus.forEach((c, k) => {
    for (const [preu, compra] of Object.entries(PES_DEL_PREU)) {
      const pes = compra + c.slice(preu.length);
      if (c.startsWith(preu) && font.te(pes)) {
        const s = font.col(pes); t.pesos[noms[k]] = Object.fromEntries(font.idx.map((p, i) => [p, esNum(s[i]) ? s[i] : 0]));
      }
    }
  });
  return t;
}
export const anual = (font, crus, noms, ini, fi) => talla(font, crus, noms, ini, fi, 'Any');
export const mensual = (font, crus, noms, ini, fi = fiAny()) => talla(font, crus, noms, `${ini}-01-01`, fi, 'Fecha').senseCua();
/** Taula mensual amb, de cada any, només els mesos fins a l'últim publicat. */
export function mensualComparable(font, crus, noms, ini, fi = fiAny()) {
  const t = talla(font, crus, noms, `${ini}-01-01`, fi, 'Fecha').ambDada();
  const mes = t.n ? t.idx[t.n - 1].slice(5, 7) : '12';
  return t.files(d => d.slice(5, 7) <= mes);
}

/** Preus anuals tal com els publica la font (mitjana ponderada per compravendes), només dels anys sencers. */
export function preusAnuals(fontY, fontQ, geo, noms, ini) {
  const t = anual(fontY, cols(['prvivt_', 'prvivs_', 'prvivn_'], geo), noms, ini, anyMax()).zerosBuits();
  const sencer = base.sencers[fontQ.taula];
  return (sencer ? t.files(a => a <= String(sencer)) : t).senseCua();
}

function mitjanaPonderada(parells, pesos) { // parells: [[període, valor]]
  const v = parells.filter(p => esNum(p[1]));
  if (!v.length) return NaN;
  const w = v.map(p => pesos[p[0]] || 0), W = suma(w);
  return W <= 0 ? mitjana(v.map(p => p[1])) : suma(v.map((p, i) => p[1] * w[i])) / W;
}

/* ---- Xifra i variació d'un any -------------------------------------------------------------------------------------- */
function subperiodes(t, col, any, zeros = false) { // [[període, valor]] de l'any
  if (!t.te(col)) return [];
  const s = t.col(col), r = [];
  t.idx.forEach((p, i) => { if (p.slice(0, 4) === String(any) && esNum(s[i]) && (zeros || s[i] !== 0)) r.push([p, s[i]]); });
  return r;
}
const esTrimestral = t => t.nomIdx === 'Trimestre';

/** L'any obert, se suma o se'n fa la mitjana? Es calibra amb els últims vuit anys tancats. */
function operacioAnyObert(ty, t, col) {
  const perNaturalesa = zeroEsDada(col) ? 'suma' : 'mitjana';
  if (!ty || !ty.te(col)) return perNaturalesa;
  const perAny = esTrimestral(t) ? 4 : 12, vots = { suma: 0, mitjana: 0 };
  const sy = ty.idx.map((a, i) => [a, ty.col(col)[i]]).filter(p => esNum(p[1])).slice(-8);
  for (const [any, ref] of sy) {
    const v = subperiodes(t, col, any);
    if (v.length < 2) continue;
    const m = mitjana(v.map(p => p[1])), escala = Math.max(Math.abs(ref), 1e-9);
    const eM = Math.abs(m - ref) / escala, eS = Math.abs(m * perAny - ref) / escala;
    if (Math.min(eS, eM) > 0.35 || Math.abs(eS - eM) < 0.10) continue;
    vots[eS < eM ? 'suma' : 'mitjana'] += 1;
  }
  return vots.suma === vots.mitjana ? perNaturalesa : (vots.suma > vots.mitjana ? 'suma' : 'mitjana');
}

function nivellEnViu(ty, t, col, any) {
  const v = subperiodes(t, col, any, zeroEsDada(col));
  if (!v.length) return NaN;
  if (t.pesos[col]) return mitjanaPonderada(v, t.pesos[col]);
  const vals = v.map(p => p[1]);
  return operacioAnyObert(ty, t, col) === 'suma' ? suma(vals) : mitjana(vals);
}

/** Variació de l'any en curs amb una taula trimestral: només els trimestres que tenen dada als dos anys. */
function variacioTrimestral(t, col, any, mateixos = true) {
  const zeros = zeroEsDada(col), s = t.col(col), Y = String(any), X = String(any - 1);
  let p = t.idx.map((k, i) => [k, s[i]]).filter(q => esNum(q[1]) && (zeros || q[1] !== 0));
  if (mateixos) {
    const de = a => new Set(p.filter(q => q[0].startsWith(a)).map(q => q[0].slice(-1)));
    const a = de(Y), b = de(X);
    p = p.filter(q => (q[0].startsWith(Y) || q[0].startsWith(X)) && a.has(q[0].slice(-1)) && b.has(q[0].slice(-1)));
  }
  if (!p.length) return NaN;
  const ultim = p[p.length - 1][0].slice(-1);
  p = p.filter(q => q[0].slice(-1) <= ultim);
  const grups = new Map(); p.forEach(q => { const a = q[0].slice(0, 4); if (!grups.has(a)) grups.set(a, []); grups.get(a).push(q); });
  let act, ant;
  if (t.pesos[col]) { act = grups.has(Y) ? mitjanaPonderada(grups.get(Y), t.pesos[col]) : NaN; ant = grups.has(X) ? mitjanaPonderada(grups.get(X), t.pesos[col]) : NaN; }
  else {
    const anys = [...grups.keys()], i = anys.indexOf(Y);
    act = i >= 0 ? mitjana(grups.get(Y).map(q => q[1])) : NaN; ant = i > 0 ? mitjana(grups.get(anys[i - 1]).map(q => q[1])) : NaN;
  }
  const r = (act / ant - 1) * 100;
  return Number.isFinite(r) ? r : NaN;
}
function variacioMensual(t, col, any) {
  const s = t.col(col); let p = t.idx.map((k, i) => [k, s[i]]).filter(q => esNum(q[1]));
  if (!p.length) return NaN;
  const mes = p[p.length - 1][0].slice(5, 7); p = p.filter(q => q[0].slice(5, 7) <= mes);
  const grups = new Map(); p.forEach(q => { const a = q[0].slice(0, 4); grups.set(a, (grups.get(a) || 0) + q[1]); });
  const anys = [...grups.keys()], i = anys.indexOf(String(any));
  return i > 0 ? (grups.get(anys[i]) / grups.get(anys[i - 1]) - 1) * 100 : NaN;
}
/** Punts bàsics entre l'últim mes publicat de l'any i el mateix mes de l'any anterior. */
function puntAPunt(t, col, any) {
  if (esTrimestral(t) || !t.te(col)) return NaN;
  const s = t.col(col), p = t.idx.map((k, i) => [k, s[i]]).filter(q => esNum(q[1])), a = p.filter(q => q[0].startsWith(String(any)));
  if (!a.length) return NaN;
  const [k, v] = a[a.length - 1], b = p.find(q => q[0].startsWith(String(any - 1) + k.slice(4, 7)));
  return b ? (v - b[1]) * 100 : NaN;
}

/* Període que cobreix cada xifra («gen.–set.»): indicador() el deixa aquí i la targeta següent se l'emporta. */
let periodes = null;
export const recullPeriodes = si => { periodes = si ? {} : null; };
export function treuPeriodes() { const p = periodes || {}; if (periodes) periodes = {}; return p; }
export const recollint = () => periodes !== null;

function mesosAmbDada(t, col, any) {
  const r = new Set();
  for (const [p] of subperiodes(t, col, any, zeroEsDada(col))) {
    if (esTrimestral(t)) { const f = 3 * Number(p.slice(-1)); [f - 2, f - 1, f].forEach(m => r.add(m)); } else if (/^\d{4}-\d{2}/.test(p)) r.add(Number(p.slice(5, 7)));
  }
  return r;
}
function periodeDades(t, col, any, { unMes = false, comparable = false } = {}) {
  let m = [...mesosAmbDada(t, col, any)];
  if (comparable) { const b = mesosAmbDada(t, col, any - 1); m = m.filter(x => b.has(x)); }
  m.sort((a, b) => a - b);
  if (!m.length || m.length === 12) return null;
  if (unMes) return MESOS_CURTS[m[m.length - 1] - 1];
  const trams = [];
  for (const x of m) { const u = trams[trams.length - 1]; if (u && x === u[1] + 1) u[1] = x; else trams.push([x, x]); }
  return trams.map(([a, b]) => (a === b ? MESOS_CURTS[a - 1] : `${MESOS_CURTS[a - 1]}–${MESOS_CURTS[b - 1]}`)).join(' i ');
}

/**
 * Xifra ("level"), variació en % ("var") o en punts bàsics ("diff") d'un indicador en un any.
 * ty: taula anual; t: taula subanual; alt: taula subanual de recanvi; mensual: el càlcul de l'any obert és mensual.
 * perCobertura: es fa servir la de recanvi si cobreix més mesos.
 */
export function indicador(ty, t, any, col, tipus, { mensual: mens = false, alt = null, decimals = null, perCobertura = false } = {}) {
  any = Number(any);
  // S'arrodoneix un sol cop: la variació de les targetes, aquí (surt amb un decimal); la xifra, on es mostra.
  const d = decimals ?? (tipus === 'level' ? 6 : tipus === 'var' && recollint() ? 1 : 2);
  const tancat = ty.idx.includes(String(any)), obert = !tancat && any >= anyTancat();
  if (alt && obert) {
    const canvia = perCobertura ? mesosAmbDada(alt, col, any).size > mesosAmbDada(t, col, any).size
      : !subperiodes(t, col, any).length && subperiodes(alt, col, any).length > 0;
    if (canvia) { t = alt; mens = !esTrimestral(t); }
  }
  if (periodes && obert) periodes[tipus === 'level' ? 'xifra' : 'variacio'] = periodeDades(t, col, any, { unMes: tipus === 'diff', comparable: tipus === 'var' && esTrimestral(t) && !mens });
  if (tipus === 'diff' && mens) return arrod(puntAPunt(t, col, any), d);
  if (obert && mens && tipus === 'var') return arrod(variacioMensual(t, col, any), d);
  if (obert && tipus === 'diff' && esTrimestral(t)) return NaN;      // els punts bàsics no es poden treure de la taula trimestral
  if (obert && tipus !== 'level' && esTrimestral(t)) return arrod(variacioTrimestral(t, col, any, tipus === 'var'), d);
  const s = ty.col(col), i = ty.idx.indexOf(String(any));
  if (tipus === 'level') return i >= 0 ? arrod(s[i], d) : obert ? arrod(nivellEnViu(ty, t, col, any), d) : NaN;
  if (i < 0) return NaN;
  if (tipus === 'var') return i ? arrod((s[i] / s[i - 1] - 1) * 100, d) : NaN;
  return i ? arrod((s[i] - s[i - 1]) * 100, d) : NaN;
}

/* ---- Anys ------------------------------------------------------------------------------------------------------------ */
const familia = col => (col.includes('_') ? col.slice(0, col.lastIndexOf('_') + 1) : col);
/** Quants períodes d'un any ha publicat la font per a tota la família de l'indicador (totes les geografies alhora). */
const publicats = (col, font, any) => (base.families[font.clau][familia(col)] || {})[any] || 0;

export function ultimAnyTancat(col, y = DT.terr_y, q = DT.terr, m = DT.monthly) {
  if (!y.te(col)) return null;
  const s = y.col(col), anys = y.data.filter((a, i) => esNum(s[i])).sort((a, b) => b - a);
  for (const a of anys) {
    if (q && q.te(col)) { if (publicats(col, q, a) >= 4) return a; continue; }
    if (m && m.te(col)) { if (publicats(col, m, a) >= 12) return a; continue; }
    return a;
  }
  return null;
}
/** Últim any que entra a les taules anuals. */
export const topAnual = (col, y = DT.terr_y, q = DT.terr, m = DT.monthly) => ultimAnyTancat(col, y, q, m) ?? anyMax();

/** L'any en curs, si la font ja n'ha publicat prou trimestres (es mira per a tota la família de l'indicador); null si no. */
export function anyEnCurs(col, q) {
  for (let a = anyMax(); a > anyTancat(); a--) if (q.te(col) && publicats(col, q, a) >= 2) return a;
  return null;
}

export function anysPerTriar(col, { q = null, m = null, y = null, inici = 2018, nomesTancats = false } = {}) {
  const T = anyTancat();
  if (nomesTancats) return [interval(inici, T), T];
  let ultim = -Infinity;
  for (const f of [q, m, y]) {
    if (!f || !f.te(col)) continue;
    const s = f.col(col);
    for (let i = s.length - 1; i >= 0; i--) if (esNum(s[i])) { ultim = Math.max(ultim, Number(String(f.data[i]).slice(0, 4))); break; }
  }
  const dalt = Math.max(ultim, T), anys = interval(inici, dalt);
  let triat = anys.includes(T) ? T : anys[anys.length - 1];
  for (let a = dalt; a > T; a--) {
    if ((q && q.te(col) && publicats(col, q, a) >= 2) || (m && m.te(col) && publicats(col, m, a) >= 6)) { triat = a; break; }
  }
  return [anys, triat];
}

/* ---- Vistes per a pantalla i Excel ------------------------------------------------------------------------------------ */
export function vistaTrim(t, ini, decimals = 0, { zeros = false } = {}) {
  const r = t.desde(`${ini}T0`), files = r.cols.map(c => {
    const v = r.dades[c]; return { nom: c, v: zeros || zeroEsDada(c) ? [...v] : v.map(x => (x === 0 ? NaN : x)) };
  });
  let n = r.n; while (n && files.every(f => !esNum(f.v[n - 1]))) n--;
  return new Vista(r.idx.slice(0, n).map(p => [p.slice(0, 4), `${p.slice(-1)}T`]), files.map(f => ({ nom: f.nom, v: f.v.slice(0, n) })),
    { nivells: ['Any', 'Trimestre'], decimals, excelDecimals: decimals > 0 });
}
export const vistaAny = (t, ini, decimals = 0) => Vista.deTaula(t.desde(ini), { decimals, excelDecimals: decimals > 0 });
export function vistaMes(t, any, decimals = 1) {
  const r = t.desde(`${any}-01-01`);
  return new Vista(r.idx.map(d => MESOS[Number(d.slice(5, 7)) - 1]), r.cols.map(c => ({ nom: c, v: r.dades[c] })), { nivells: ['Mes'], decimals, excelDecimals: true });
}

/* ---- Compravendes segons l'adquirent i la superfície ------------------------------------------------------------------- */
export const SENSE_DADES = 'Sense dades', TOTAL_COMPRA = 'Total compravendes';
export const TIPOLOGIES = [['Total', null], ['Habitatge nou', 'n'], ['Segona mà', 's']];
export const TIP_CURT = t => (t === null ? 'total' : t === 'n' ? 'nou' : 'segona mà');
export const DESGLOSSAMENTS = [
  { clau: 'titularitat', titol: "TITULARITAT DE L'ADQUIRENT", tema: "titularitat de l'adquirent", inici: 2014,
    categories: [['fisica', 'Persona física'], ['juridica', 'Persona jurídica']],
    linia: ['Persona jurídica'], titolLinia: '% de compravendes per persones jurídiques',
    compCat: 'Persona jurídica', compTitol: '% de compravendes per persones jurídiques' },
  { clau: 'nacionalitat', titol: "NACIONALITAT DE L'ADQUIRENT", tema: "nacionalitat de l'adquirent", inici: 2014,
    categories: [['nacionals', 'Nacionals'], ['estrangers', 'Estrangers']],
    linia: ['Estrangers'], titolLinia: '% de compravendes per estrangers', compCat: 'Estrangers', compTitol: '% de compravendes per estrangers' },
  { clau: 'superficie', titol: "SUPERFÍCIE DE L'HABITATGE", tema: "superfície de l'habitatge", inici: 2015,
    categories: [['menys40m2', 'Menys de 40 m²'], ['40-70m2', 'De 40 a 70 m²'], ['70-90m2', 'De 70 a 90 m²'], ['mes90m2', 'Més de 90 m²']],
    linia: ['Menys de 40 m²', 'De 40 a 70 m²', 'De 70 a 90 m²', 'Més de 90 m²'], titolLinia: "% de compravendes per superfície de l'habitatge",
    compCat: 'Més de 90 m²', compTitol: '% de compravendes de més de 90 m²' },
];
export const categoriesDe = d => [...d.categories.map(c => c[1]), ...(d.clau === 'superficie' ? [SENSE_DADES] : [])];

export function desglossament(geo, tip, d) {
  const f = DT.terr, ini = f.idx.findIndex(p => p >= `${d.inici}T1`), idx = f.idx.slice(ini), tips = tip === null ? ['n', 's'] : [tip];
  const serie = cat => {
    const c = tips.map(t => `trviv${t}${cat}_${geo}`);
    return c.every(x => f.te(x)) ? idx.map((_, i) => suma(c.map(x => f.col(x)[ini + i]))) : idx.map(() => NaN);
  };
  const nac = serie('nacionals'), est = serie('estrangers'), total = nac.map((v, i) => v + est[i]);
  let t = new Taula(idx, 'Trimestre');
  d.categories.forEach(([c, nom]) => t.posa(nom, serie(c)));
  if (d.clau === 'superficie') t.posa(SENSE_DADES, total.map((v, i) => v - suma(d.categories.map(c => t.dades[c[1]][i]))));
  t.posa(TOTAL_COMPRA, total);
  t = t.senseCua();
  const anys = [...new Set(t.idx.map(p => p.slice(0, 4)))].filter(a => t.idx.filter((p, i) => p.startsWith(a) && esNum(total[i])).length === 4);
  const y = new Taula(anys, 'Any');
  t.cols.forEach(c => y.posa(c, anys.map(a => { const v = t.dades[c].filter((x, i) => t.idx[i].startsWith(a) && esNum(x)); return v.length ? suma(v) : NaN; })));
  for (const u of [t, y]) for (const c of u.cols.filter(x => x !== TOTAL_COMPRA)) u.posa(`% ${c}`, u.dades[c].map((v, i) => v / u.dades[TOTAL_COMPRA][i] * 100));
  return [t, y];
}

/** Pes i nombre de cada categoria en un any i variació en punts (mateixos trimestres de l'any anterior). null si no hi ha dades. */
export function quotesAny(t, any, cats) {
  const tot = t.col(TOTAL_COMPRA), files = t.idx.map((p, i) => i).filter(i => t.idx[i].startsWith(String(any)) && esNum(tot[i]));
  if (!files.length) return null;
  const ant = files.map(i => t.idx.indexOf(`${any - 1}${t.idx[i].slice(4)}`)), S = (c, l) => suma(l.map(i => t.col(c)[i]).filter(esNum));
  const T = S(TOTAL_COMPRA, files), comp = ant.every(i => i >= 0 && esNum(tot[i])), r = {};
  for (const c of cats) { const n = S(c, files), pct = n / T * 100; r[c] = { pct, nombre: n, dpp: comp ? pct - S(c, ant) / S(TOTAL_COMPRA, ant) * 100 : NaN }; }
  return { cats: r, trimestres: files.length };
}

/* ---- Províncies d'Espanya ----------------------------------------------------------------------------------------------- */
/** Sèrie anual de les 50 províncies: {anys, dades: {codi: valors}}. */
export function serieProvincies(prefix, nom = prefix) {
  const col = base.provincies_es.series[prefix], zeros = zeroEsDada(nom), dades = {};
  for (const [codi, c] of Object.entries(col)) dades[codi] = DT.terr_y.col(c).map(v => (!zeros && v === 0 ? NaN : v));
  return { anys: DT.terr_y.data, dades, valors(any) { const i = this.anys.indexOf(any); return Object.fromEntries(Object.entries(this.dades).map(([k, v]) => [k, i < 0 ? NaN : v[i]])); },
    variacio(any) { const a = this.valors(any), b = this.valors(any - 1); return Object.fromEntries(Object.keys(a).map(k => [k, b[k] > 0 ? (a[k] / b[k] - 1) * 100 : NaN])); } };
}
export { norma };
