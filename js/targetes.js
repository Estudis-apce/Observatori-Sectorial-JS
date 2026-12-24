// Targetes d'indicadors: el total sobre terracota i, al costat, cada part amb la seva xifra i variació.
import { aEs, en, esc, esNum, pyText } from './format.js';
import { recullPeriodes, treuPeriodes } from './calcul.js';
import { html } from './ui.js';

const SOL_MIDES = [['m1', 'menys de 1.000 hab.', '< 1.000 hab.'], ['m2', '1.000 a 5.000 hab.', '1.000–5.000 hab.'], ['m3', '5.000 a 10.000 hab.', '5.000–10.000 hab.'],
  ['m4', '10.000 a 50.000 hab.', '10.000–50.000 hab.'], ['m5', 'més de 50.000 hab.', '> 50.000 hab.']];
const SOL_OPERACIONS = [['trsol', 'Transaccions de sòl', 'Transaccions'], ['vsol', 'Valor de les transaccions (milers €)', 'Valor'],
  ['supsol', 'Superfície transmesa (milers m²)', 'Superfície transmesa']];
const SOL_COMPRADORS = [['pf', 'Persona física'], ['pj', 'Persona jurídica']];
const SOL_PREU = 'Preu mitjà del sòl (€/m²)';
export const SOL = { MIDES: SOL_MIDES, OPERACIONS: SOL_OPERACIONS, COMPRADORS: SOL_COMPRADORS, PREU: SOL_PREU };

// Quines etiquetes són una part d'un total: [expressió, etiqueta del total, grup amb el nom de la part, porta barra de pes].
const PARTS = [
  [/^(Habitatges (?:iniciats|acabats)) (plurifamiliars|unifamiliars)$/, '$1', 2, true],
  [/^(Qualificacions \p{L}+ d'HPO) \((Promotor (?:públic|privat))\)$/u, '$1', 2, true],
  [/^Compravendes d'habitatge (de segona mà|nou)$/, "Compravendes d'habitatge total", 1, true],
  [/^Preus? d'habitatge (de segona mà|nou)( \(.*\))?$/, "Preu d'habitatge total$2", 1, false],
  [/^Preu de l'habitatge lliure (nou)( \(.*\))$/, "Preu de l'habitatge lliure$2", 1, false],
  [/^Superfície d'habitatges (de segona mà|nous)( \(.*\))$/, 'Superfície mitjana$2', 1, false],
];
const NOMS_PART = { plurifamiliars: 'Plurifamiliars', unifamiliars: 'Unifamiliars', 'de segona mà': 'Segona mà', nou: 'Habitatge nou', nous: 'Habitatge nou' };
const PARTS_AMB_UNITAT = { 'Edifici renda normal': '€/m²' };

// Com s'agrupen quan l'etiqueta no ho diu sola: [inici del total, [[inici de la part, nom que es mostra]], barra].
export const PANELLS = {
  sol: [...SOL_OPERACIONS.map(([, nom, curt]) => [nom, SOL_COMPRADORS.map(([, c]) => [`${curt}: ${c.toLowerCase()}`, c]), true]),
    [SOL_PREU, SOL_MIDES.map(([, llarg, curt]) => [`Preu: ${llarg}`, curt]), 'graella']],
  ipc: [['Inflació (', [['Inflació subjacent', 'Inflació subjacent'], ['Índex de Garantia', 'Índex de Garantia de Competitivitat'],
    ['Índex de Referència', "Índex de Referència d'Actualització de Rendes"]], false]],
  euribor: [['Euríbor a 1 any', [['Euríbor a 3 mesos', 'Euríbor a 3 mesos'], ['Euríbor a 6 mesos', 'Euríbor a 6 mesos'],
    ["Tipus d'interès d'hipoteques", "Tipus d'interès d'hipoteques"]], false]],
  hipo_tipus: [["Tipus d'interès total", [["Tipus d'interès fix", 'Tipus fix'], ["Tipus d'interès variable", 'Tipus variable']], false]],
  treball: [['Total població ocupada', [['Ocupació del sector', 'Ocupació a la construcció (milers)'], ['Atur registrat', 'Atur registrat a la construcció'],
    ['Afiliats', 'Afiliats a la construcció']], false]],
  costos: [['Edifici renda normal', [['Unifamiliar', 'Unifamiliar de dues plantes entre mitjaneres'], ['Nau industrial', 'Nau industrial'],
    ['Edifici d’oficines', 'Edifici d’oficines entre mitjaneres']], false]],
  demografia: [['Població', [['Creixement anual', 'Creixement anual (persones)'], ['Creixement acumulat', null]], false],
    ['Població estrangera (% del total)', [['Població estrangera', 'Persones'], ['Principal zona', "Principal zona d'origen"]], false]],
  provincia_es: [['Compravendes totals', [["Compravendes d'obra nova", 'Obra nova'], ['Compravendes de segona mà', 'Segona mà']], true]],
  demografia_municipi: [['Població total', [['Població 25–34', '25–34 anys (% sobre el total)'], ['Població 35–44', '35–44 anys (% sobre el total)']], false],
    ['Grandària mitjana de la llar', [['Grandària de la llar més freqüent', 'Grandària més freqüent']], false],
    ['Proporció de població estrangera', [['Proporció de població nacional', 'Població nacional']], false],
    ['Nombre de naixements', [['Naixements sobre població', 'Sobre la població']], false],
    ['Nombre de matrimonis', [['Matrimonis sobre població', 'Sobre la població']], false]],
  economia: [['Renda neta per llar', [['Base imposable', 'Base imposable mitjana de l’IRPF (€)']], false]],
  llars_districte: [['Grandària mitjana de la llar', [['Grandària de la llar més freqüent', 'Grandària més freqüent']], false],
    ['Proporció de població estrangera', [['Proporció de població nacional', 'Població nacional']], false]],
  parc: [["Proporció d'habitatges principals", [["Proporció d'habitatges no principals", 'No principals']], false],
    ["Proporció d'habitatges en propietat", [["Proporció d'habitatges en lloguer", 'En lloguer']], false]],
  treball_municipi: [['Afiliats a la Seguretat Social – Total', ['Agricultura', 'Construcció', 'Indústria', 'Serveis'].map(s => [`Afiliats a la Seguretat Social – ${s}`, s]), true],
    ['Població activa', [['Població ocupada', 'Ocupada'], ['Població desocupada', 'Desocupada']], true]],
};

/** El número d'un text en format de l'app («1.048», «-3,6%»); null si no n'hi ha cap. */
export function numeroEs(text) {
  const m = String(text).replace(/−/g, '-').match(/-?\d[\d.]*(?:,\d+)?/);
  return m ? Number(m[0].replace(/\./g, '').replace(',', '.')) : null;
}
const periode = p => (p ? `<small class="ind-periode">${p}</small>` : '');
export function pastilla(delta, color = 'normal', per = null) {
  if (delta === null || delta === undefined) return '';
  const text = String(delta).trim(), m = text.match(/^[+\-−]?\s*(\d[\d.]*(?:,\d+)?)\s*(%|p\.p\.|p\.b\.)?$/);
  if (!m) return `<span class="ot-var ot-igual">${esc(text)}${periode(per)}</span>`;
  const v = numeroEs(text); let [classe, fletxa] = v > 0 ? ['ot-puja', '▲'] : v < 0 ? ['ot-baixa', '▼'] : ['ot-igual', '='];
  if (color === 'off') classe = 'ot-igual';
  return `<span class="ot-var ${classe}">${fletxa} ${m[1]}${m[2] ? ` ${m[2]}` : ''}${periode(per)}</span>`;
}

function perEtiqueta(items) {
  const grups = [];
  items.forEach((item, k) => {
    for (const [ex, total, g, barra] of PARTS) {
      const m = item.titol.match(ex);
      if (!m) continue;
      const nom = total.replace(/\$(\d)/g, (_, i) => m[i] || ''), pare = grups.find(x => x.total.titol === nom);
      if (pare) { pare.parts.push([NOMS_PART[m[g]] || m[g], item, barra]); return; }
    }
    grups.push({ k, total: item, parts: [] });
  });
  return grups;
}
/** Nom curt d'una part (null: la seva pròpia etiqueta) amb el seu any, quan no és el del total de la targeta. */
function nomAmbAny(nom, part, total) {
  if (nom === null) return part.titol;
  const [a, b] = [part, total].map(x => (x.titol.match(/\((\d{4})\)$/) || [])[1]);
  return a && b && a !== b ? `${nom} (${a})` : nom;
}
function perPanells(items, panells) {
  const lliures = items.map((item, k) => ({ k, item })), grups = [];
  const treu = inici => { const i = lliures.findIndex(x => x.item.titol.startsWith(inici)); return i < 0 ? null : lliures.splice(i, 1)[0]; };
  for (const p of panells) {
    if (!Array.isArray(p)) { // el total no és cap indicador: {total: [títol, xifra], parts, barres}
      const parts = p.parts.map(([inici, nom]) => [nom, treu(inici)]).filter(x => x[1]);
      if (parts.length) {
        grups.push({ k: Math.min(...parts.map(x => x[1].k)), total: { titol: p.total[0], xifra: p.total[1], delta: null, color: 'normal' },
          parts: parts.map(([nom, t]) => [p.barres === 'percentatge' ? t.item.titol : nom, t.item, p.barres]) });
      }
      continue;
    }
    const total = treu(p[0]);
    if (total) grups.push({ k: total.k, total: total.item, parts: p[1].map(([inici, nom]) => [nom, treu(inici)]).filter(x => x[1]).map(([nom, t]) => [nomAmbAny(nom, t.item, total.item), t.item, p[2]]) });
  }
  return [...grups, ...lliures.map(x => ({ k: x.k, total: x.item, parts: [] }))].sort((a, b) => a.k - b.k);
}

export function htmlTargetes(items, panells = null) {
  items = items.map(i => ({ ...i, titol: String(i.titol).replace(/\*/g, '').split(/\s+/).filter(Boolean).join(' ') }));
  const grups = panells ? perPanells(items, panells) : perEtiqueta(items);
  const nom = (text, ajuda) => `<span class="ind-nom"${ajuda ? ` title="${esc(ajuda)}"` : ''}>${text}</span>`;
  const periodes = (item, total = null) => {
    const p = item.periodes || {}, t = (total && total.periodes) || {}, igual = (a, b) => (a || null) === (b || null);
    const x = p.xifra || null, v = igual(p.variacio, p.xifra) ? null : p.variacio, ref = igual(t.variacio, t.xifra) ? null : t.variacio;
    return total && igual(x, t.xifra) && igual(v, ref) ? [null, null] : [x, v];
  };
  const targeta = ({ total, parts }) => {
    const vTotal = numeroEs(total.xifra), graella = parts.some(p => p[2] === 'graella');
    const unitat = (Object.entries(PARTS_AMB_UNITAT).find(([i]) => total.titol.startsWith(i)) || [])[1];
    const files = parts.map(([n, part, barra]) => {
      let pes = '';
      if (barra && barra !== 'graella') {
        const v = numeroEs(part.xifra), q = barra === 'percentatge' ? v || 0 : v !== null && vTotal ? v / vTotal * 100 : 0;
        pes = `<div class="ind-barra"><i style="width:${Math.min(Math.max(q, q > 0 ? 1.5 : 0), 100).toFixed(1)}%"></i></div>`;
      }
      const [px, pv] = periodes(part, unitat ? null : total), u = unitat && numeroEs(part.xifra) !== null ? ` <small class="ind-unitat">${unitat}</small>` : '';
      return `<div class="ind-part">${nom(n, part.ajuda)}<b>${part.xifra}${u}${periode(px)}</b>${pastilla(part.delta, part.color, pv)}${pes}</div>`;
    }).join('');
    const [px, pv] = periodes(total);
    return `<div class="ind-targeta${files ? '' : ' ind-sola'}"><div class="ind-total">${nom(total.titol, total.ajuda)}`
      + (total.xifra !== '' ? `<span class="ind-xifra">${total.xifra}${periode(px)}</span>` : '') + `${pastilla(total.delta, total.color, pv)}</div>`
      + (files ? `<div class="ind-parts${graella ? ' ind-graella' : ''}">${files}</div>` : '') + '</div>';
  };
  // Les soltes en files de fins a quatre i les que tenen parts, de dues en dues; cada tipus junt, començant pel de la primera.
  const blocs = [true, false].map(solta => [solta, grups.filter(g => !g.parts.length === solta).map(targeta)]);
  if (grups.length && grups[0].parts.length) blocs.reverse();
  return blocs.filter(b => b[1].length).map(([solta, t]) => `<div class="ind-grup${solta ? ' ind-soles' : ''}${t.length === 1 ? ' ind-una' : ''}">${t.join('')}</div>`).join('');
}

let recull = null;
/** Pinta juntes, com a targetes agrupades, totes les crides a metrica() que fa `fn`. */
export function targetes(panells, fn) {
  recull = []; recullPeriodes(true);
  try { fn(); } finally { recullPeriodes(false); }
  const items = recull; recull = null;
  if (items.length) html(htmlTargetes(items, panells));
}
/**
 * Un indicador. `valor` i `delta`: número o text ja en format de l'app. dec: decimals del valor; suf / sufDelta: el que s'hi afegeix.
 * Sense dada, «No disponible»; si la variació no existeix (0/0 o l'any anterior era 0), no surt.
 */
export function metrica(titol, valor, delta = null, { dec = 0, suf = '', sufDelta = '%', color = 'normal', ajuda = null, periode: per = null, periodeVar = null } = {}) {
  const periodes = treuPeriodes(); if (per) periodes.xifra = per; if (periodeVar) periodes.variacio = periodeVar;
  let x = valor;
  if (typeof valor === 'number') x = Number.isFinite(valor) ? aEs((dec === null ? pyText(valor) : en(valor, dec)) + suf) : null;
  let d = delta;
  if (typeof delta === 'number') d = Number.isFinite(delta) ? aEs(pyText(delta) + sufDelta) : null;
  const falta = x === null || x === undefined;
  recull.push({ titol, xifra: falta ? 'No disponible' : x, delta: d, color, ajuda, periodes: falta ? {} : periodes });
}
export { esNum };
