// Viabilitat Financera: dades d'entrada, compte de resultats, cash flows trimestrals i resum d'una promoció.
import { BLAU, TERRACOTA } from '../colors.js';
import { base, json } from '../dades.js';
import { arrod, es, esc, esNum } from '../format.js';
import { disposicio, grafic } from '../grafics.js';
import { Vista } from '../taula.js';
import { botoDescarrega, htmlTaula } from '../taules.js';
import { afegeix, anyLinia, caixa, canviaLliure, columnes, desplegable, el, html, info, nota, regio, segments, slug, subtitol, triat, valorLliure } from '../ui.js';
import { calcula, CORBES, HIPOTESIS, MIN_OFERTA, TRIMESTRES, trimestres } from '../viabilitat.js';
import { baixa, llibre } from '../xlsx.js';

const METODES = ["Fixar rendibilitat abans d'impostos i interessos", 'Fixar preu del sòl'], OBRA = "Sobre el cost d'edificació (BEC).";
const APARTATS = [['inputs', "Dades d'entrada"], ['estatic', 'Anàlisi estàtic'], ['dinamic', 'Anàlisi dinàmic'], ['resum', 'Resum de resultats']];
// En tres columnes, com es veuen: [clau, nom, ajuda].
const CAMPS = [
  [['propis', 'Recursos propis (%)', 'Sobre els ingressos per vendes. La resta (100% − aquest valor) es finança amb crèdit.'], ['honoraris', 'Honoraris tècnics (%)', OBRA], ['admin', 'Administració de la promoció (%)', OBRA], ['iva_sol', 'IVA solar (%)', 'Sobre el preu del sòl.']],
  [['altres_sol', 'Altres costos del sòl (%)', 'Sobre el preu del sòl. Notaria, registre, impostos de la transmissió...'], ['llicencies', 'Llicències (%)', OBRA], ['comercial', 'Comercialització (%)', 'Sobre els ingressos per vendes.'], ['iva_edif', 'IVA edificació (%)', OBRA]],
  [['legals', 'Despeses legals (%)', OBRA], ['altres_edif', 'Altres costos edificació (%)', OBRA], ['constitucio', 'Despeses de constitució del crèdit (%)', "Sobre l'import del crèdit concedit."]]];
const oberts = new Set();   // panells desplegats

const avui = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
/** Text en format de l'app («1.234,5») a número; si no ho és, null. */
function aNumero(text) {
  const t = String(text).replace(/[^\d,.-]/g, '').replace(/\./g, '').replace(',', '.');
  return t !== '' && Number.isFinite(Number(t)) ? Number(t) : null;
}
/** Valor desat d'un camp numèric; el per defecte si a l'adreça n'hi ha un que no val. */
const numero = (clau, defecte, maxim = 1e12) => { const v = Number(valorLliure(clau, defecte)); return Number.isFinite(v) && v >= 0 && v <= maxim ? v : Number(defecte); };
const tria = () => { const noms = base.municipis.filter(m => m[5]).map(m => m[0]); return [noms, triat('municipi', noms, 'Barcelona')]; };

/** Totes les dades d'entrada, tal com estan ara. */
function entrades(oferta) {
  const [, mun] = tria(), o = (oferta[mun] || {})[base.oferta.publicada.slice(0, 4)]?.[0], unitats = o ? o[0] : 0, orientatiu = o && esNum(o[3]) && unitats >= MIN_OFERTA ? arrod(o[3], 0) : null;
  const metode = triat('metode', METODES), perDefecte = CORBES.map(c => c[1].join('_')).join('~');
  let data = valorLliure('data', avui()); if (!/^[1-9]\d{3}-\d\d-\d\d$/.test(data) || new Date(`${data}T00:00Z`).toJSON()?.slice(0, 10) !== data) data = avui();
  let corbes = valorLliure('corbes', perDefecte).split('~').map(f => f.split('_').map(Number));
  if (corbes.length !== CORBES.length || corbes.some(f => f.length !== TRIMESTRES || !f.every(Number.isFinite))) corbes = CORBES.map(c => c[1]);
  const solTriat = metode === METODES[1];
  return { mun, unitats, orientatiu, metode, data, trimestres: trimestres(data), corbes: CORBES.map((c, i) => [c[0], corbes[i]]), superficie: numero('superficie', 3000), interes: numero('interes', base.viabilitat.interes), cost: numero('cost', base.viabilitat.cost),
    preu: numero(`preu-${slug(mun)}`, orientatiu ?? 0), rendibilitat: solTriat ? null : numero('rendibilitat', 10, 50), sol: solTriat ? numero(`sol-${slug(mun)}`, 0) : null,
    h: Object.fromEntries(Object.entries(HIPOTESIS).map(([k, v]) => [k, numero(k, v)])) };
}

/* ---- Camps ---- */
let resultats = null, quadres = [];   // regió que es recalcula, i els textos del formulari que depenen d'altres camps
const desa = (clau, valor) => { canviaLliure(clau, valor, { r: resultats, nou: false }); quadres.forEach(f => f()); };
const ajuda = t => (t ? el('span', { class: 'ajuda', tabindex: 0, role: 'note', 'aria-label': t, 'data-text': t }, '?') : null);
const camp = (nom, control, t = null) => afegeix(el('label', { class: 'camp camp-viab' }, el('span', { class: 'camp-nom', html: nom }), ajuda(t), control));
function campNumeric(clau, nom, valor, { dec = 0, buit = null, ajuda: t = null } = {}) {
  let ara = valor;
  const c = el('input', { type: 'text', inputmode: 'decimal', autocomplete: 'off', placeholder: buit, 'data-clau': clau }), mostra = () => { c.value = buit && !ara ? '' : es(ara, dec); };
  mostra(); c.addEventListener('focus', () => c.select());
  c.addEventListener('change', () => { const v = aNumero(c.value); if (v !== null) ara = Math.max(0, v); mostra(); desa(clau, ara); });
  camp(nom, c, t);
}
function desplegat(id, titol, fn) {
  const d = afegeix(el('details', { class: 'viab-panell', open: oberts.has(id) }, el('summary', { class: 'no-compara' }, titol))), cos = el('div', { class: 'viab-cos' });
  d.addEventListener('toggle', () => { if (d.open) oberts.add(id); else oberts.delete(id); });
  d.append(cos); const c = caixa('', fn); cos.append(...c.childNodes); c.remove();
}
function taulaCorbes(e) {
  const caps = e.trimestres.map(t => el('th', { scope: 'col' }, t)), valors = e.corbes.map(c => [...c[1]]);
  quadres.push(d => { caps.forEach((c, i) => { c.textContent = d.trimestres[i]; }); });
  afegeix(el('div', { class: 'taula viab-corbes no-compara', tabindex: 0 }, el('table', {}, el('thead', {}, el('tr', {}, el('th', { class: 'nom' }), ...caps)),
    el('tbody', {}, ...e.corbes.map(([nom], f) => el('tr', {}, el('th', { scope: 'row' }, nom), ...valors[f].map((v, i) => {
      const c = el('input', { type: 'text', inputmode: 'decimal', autocomplete: 'off', 'aria-label': `${nom}, trimestre ${i + 1}` }); c.value = es(v, 1);
      c.addEventListener('focus', () => c.select());
      c.addEventListener('change', () => { const x = c.value.trim() === '' ? 0 : aNumero(c.value); if (x !== null) valors[f][i] = x; c.value = es(valors[f][i], 1); desa('corbes', valors.map(l => l.join('_')).join('~')); });
      return el('td', {}, c);
    })))))));
}
function formulari(oferta) {
  const e = entrades(oferta), [noms] = tria(), columna = (...f) => f;
  quadres = [];
  columnes([1, 1, 1], ...columna(
    () => desplegable('municipi', noms, { defecte: 'Barcelona', etiqueta: 'Municipi del solar:', mostraEtiqueta: true, lupa: true, classe: 'ample' }),
    () => campNumeric('superficie', 'Superfície construïda (m²):', e.superficie),
    () => { const c = el('input', { type: 'date', 'data-clau': 'data', min: '1990-01-01', max: '2099-12-31' }); c.value = e.data; c.addEventListener('change', () => { if (c.value && c.validity.valid) desa('data', c.value); }); camp("Data d'inici de l'operació:", c); }));
  columnes([1, 1, 1], ...columna(
    () => campNumeric('interes', "Tipus d'interès (%) <small>— Euríbor 1 any (mitjana 12m) + 1%</small>", e.interes, { dec: 2 }),
    () => campNumeric('cost', 'Cost mitjà del m² construït (BEC)', e.cost, { dec: 2 }),
    () => {
      campNumeric(`preu-${slug(e.mun)}`, `Preu de venda per m² a ${esc(e.mun)}`, e.preu, { buit: e.orientatiu === null ? 'Introdueix el preu manualment' : null });
      const [any, sem] = base.oferta.publicada.split('_H');
      nota(e.orientatiu !== null ? `${e.unitats} habitatges nous en oferta (font: Estudi d'Oferta d'obra nova APCE, informe ${sem}S${any}).`
        : `Avís: només ${e.unitats} habitatges nous en oferta al municipi (mínim ${MIN_OFERTA} per a un preu orientatiu fiable). Introdueix el preu manualment.`);
    }));
  html('Mètode de càlcul del sòl:', 'camp-nom viab-metode');
  segments('metode', METODES, { etiqueta: 'Mètode de càlcul del sòl' });
  columnes([1, 1, 1], e.sol !== null ? () => campNumeric(`sol-${slug(e.mun)}`, 'Cost del sòl (€)', e.sol, { buit: 'Introdueix el preu del sòl' }) : () => {
    const c = el('input', { type: 'range', min: 0, max: 50, step: 1, 'data-clau': 'rendibilitat' }), v = el('output', {}, `${e.rendibilitat} %`); c.value = e.rendibilitat; let espera;
    c.addEventListener('input', () => { v.textContent = `${c.value} %`; clearTimeout(espera); espera = setTimeout(() => { if (c.isConnected) desa('rendibilitat', c.value); }, 60); });
    camp('Rendibilitat objectiu (%)', el('span', { class: 'lliscador' }, c, v));
  });
  if (e.sol !== null) { const a = info("Introdueix el cost del sòl (€) per calcular l'anàlisi de viabilitat.", 'alerta'), f = d => { a.hidden = d.sol > 0; }; f(e); quadres.push(f); }
  const linia = anyLinia(`Trimestre d'inici: ${e.trimestres[0]}`); quadres.push(d => { linia.textContent = `Trimestre d'inici: ${d.trimestres[0]}`; });
  desplegat('corbes', "Corbes d'evolució trimestral (% per trimestre, editable)", () => {
    nota("Cada fila reparteix el 100% d'un concepte (construcció, vendes, sòl...) entre els trimestres de la promoció. Els percentatges de cada fila haurien de sumar 100; si no hi sumen, es reescalen automàticament de manera proporcional.");
    taulaCorbes(e);
  });
  desplegat('hipotesis', 'Hipòtesis i percentatges (editable)', () => {
    columnes([1, 1, 1], ...CAMPS.map(l => () => l.forEach(([k, nom, t]) => campNumeric(k, nom, e.h[k], { dec: 1, ajuda: t }))));
    const text = d => `Crèdit: ${es(100 - d.h.propis, 1)}% (derivat de 100% − recursos propis).`, n = nota(text(e)); quadres.push(d => { n.textContent = text(d); });
  });
  quadres = quadres.map(f => () => f(entrades(oferta)));
}

/* ---- Resultats ---- */
const euros = v => `${es(v, 0)} €`, pct = v => (esNum(v) ? `${es(v, 1)}%` : 'No disponible');
const xifra = (nom, valor) => html(`<div>${nom}</div><b>${esc(valor)}</b>`, 'viab-xifra');
const inici = id => afegeix(el('div', { id: `viab-${id}`, class: 'viab-inici' }));
const CONCEPTES = { despeses: [['Sòl (+ altres costos del sòl)', 'totalSol'], ['Edificació (+ honoraris, llicències, despeses legals, altres)', 'edificacio'], ['Administració de la promoció', 'admin'], ['Comercialització', 'comercial'], ['<strong>TOTAL DESPESES</strong>', 'despeses']],
  resultat: [['Ingressos per vendes', 'ingressos'], ["<strong>BAII</strong> (abans d'impostos i interessos)", 'baii'], ['Interessos hipoteca', 'interessos'], ['Despeses de constitució', 'constitucio'], ["<strong>BAI</strong> (abans d'impostos)", 'bai']] };
const senseMarques = t => t.replace(/<[^>]+>/g, '');

function graficCaixa(titol, nom, e, flux, acumulat) {
  const layout = disposicio(titol, '€', 'Trimestre'); layout.title.font.weight = 600;
  grafic({ data: [{ type: 'bar', x: e.trimestres, y: flux, name: nom, marker: { color: TERRACOTA } }, { type: 'scatter', x: e.trimestres, y: acumulat, name: 'Acumulat', mode: 'lines+markers', line: { color: BLAU } }], layout });
}
function pintaResultats(oferta) {
  const e = entrades(oferta);
  if (e.sol !== null && !e.sol) return;
  const r = calcula(e), D = r.dinamic;
  if (r.sol < 0) info('El cost del sòl surt negatiu amb la rendibilitat objectiu triada. Redueix el percentatge de rendibilitat.', 'error');
  inici('estatic'); subtitol('Anàlisi estàtic — compte de resultats');
  columnes([1, 1], ...[['DESPESES', 'despeses'], ['INGRESSOS I RESULTAT', 'resultat']].map(([t, k]) => () => { html(`<strong>${t}</strong>`); CONCEPTES[k].forEach(([nom, c]) => xifra(nom, euros(r[c]))); }));
  inici('dinamic'); subtitol('Anàlisi dinàmic — cash flows trimestrals');
  const vista = new Vista([...e.trimestres, 'TOTAL'], D.files.map(([nom, v]) => ({ nom, v: [...v, v.reduce((a, b) => a + b, 0)] })));
  html(htmlTaula(vista, { classe: 'viab-fluxos' })); botoDescarrega(vista, 'Viabilitat_cashflows.xlsx');
  columnes([1, 1], () => graficCaixa('Cash flow abans de finançament', 'Abans de finançament', e, D.abans, D.abansAcum), () => graficCaixa('Cash flow després de finançament', 'Després de finançament', e, D.despres, D.despresAcum));
  inici('resum'); subtitol('Resum de resultats');
  const payback = r.payback || "No s'assoleix en el període";
  columnes([1, 1, 1], () => { xifra('<strong>BAI</strong>', euros(r.bai)); xifra('<strong>ROE</strong> (retorn recursos propis)', pct(r.roe)); },
    () => { xifra('<strong>ROI</strong> (retorn de la inversió)', pct(r.roi)); xifra('<strong>TIR</strong> anualitzada', pct(r.tir)); }, () => xifra('<strong>Payback</strong>', payback));
  const b = el('button', { type: 'button', class: 'boto principal boto-descarrega' }, 'Descarregar Resultats');
  b.addEventListener('click', async () => { b.disabled = true; try { baixa(await excelResum(e, r, vista, payback), 'Viabilitat_resum_complet.xlsx'); } finally { b.disabled = false; } });
  afegeix(el('div', { class: 'centre' }, b));
}

/* ---- Excel amb tot: resum, dades d'entrada, hipòtesis, corbes, compte de resultats i cash flows ---- */
const CAP = { fons: 'C1571E', color: 'FFFFFF', negreta: true, centrat: true }, PCT = '0.0"%"', EUR = '#,##0 €';
const formatDe = nom => (nom.includes('(%)') ? PCT : nom.includes('(€)') ? EUR : nom.includes('(m²)') ? '#,##0" m²"' : null);
/** Un full: capçalera i files de valors. format: el de les columnes de dades o, si és null, el que diu la unitat del nom. */
function full(nom, cap, files, { format = null, fixa = 'A2', nomsNegreta = false, total = false } = {}) {
  const cos = files.map(f => f.map((v, k) => ({ v: typeof v === 'number' && !Number.isFinite(v) ? null : v, s: !k ? (nomsNegreta ? { negreta: true, centrat: true } : null)
    : { format: esNum(v) ? format || formatDe(f[0]) : null, ...(total && k === f.length - 1 ? { fons: 'E3A94C', negreta: true } : {}) } })));
  const totes = [cap.map(v => ({ v, s: CAP })), ...cos], ampla = k => Math.min(Math.max(Math.max(...totes.map(f => (f[k].v === null ? 0 : String(f[k].v).length))) + 2, 10), 40);
  return { nom, files: totes, amples: cap.map((_, k) => ampla(k)), fixa };
}
function excelResum(e, r, vista, payback) {
  const noms = Object.fromEntries(CAMPS.flat().map(([k, nom]) => [k, nom]));
  return llibre([
    full('Resum de resultats', ['Indicador', 'Valor'], [['BAI (€)', r.bai], ['ROE - retorn recursos propis (%)', r.roe], ['ROI - retorn de la inversió (%)', r.roi], ['TIR anualitzada (%)', r.tir], ['Payback', payback]]),
    full("Dades d'entrada", ['Camp', 'Valor'], [['Municipi del solar', e.mun], ['Superfície construïda (m²)', e.superficie], ["Data d'inici de l'operació", e.data], ["Tipus d'interès (%)", e.interes], ['Cost mitjà del m² construït - BEC (€)', e.cost],
      [`Preu de venda per m² (${e.mun}) (€)`, e.preu], ['Mètode de càlcul del sòl', e.metode], ['Rendibilitat objectiu (%)', e.rendibilitat], ['Cost del sòl fixat manualment (€)', e.sol]]),
    full('Hipòtesis (%)', ['Hipòtesi', 'Valor (%)'], [[noms.propis, e.h.propis], ['Crèdit (%)', 100 - e.h.propis], ...['honoraris', 'admin', 'iva_sol', 'altres_sol', 'llicencies', 'comercial', 'iva_edif', 'legals', 'altres_edif', 'constitucio'].map(k => [noms[k], e.h[k]])], { format: PCT }),
    full('Corbes trimestrals (%)', ['', ...e.trimestres], e.corbes.map(([nom, v]) => [nom, ...v]), { format: PCT, fixa: 'B2', nomsNegreta: true }),
    full('Anàlisi estàtic', ['Concepte', 'Import (€)'], [...CONCEPTES.despeses, ...CONCEPTES.resultat].map(([nom, k]) => [senseMarques(nom), r[k]]), { format: EUR }),
    full('Anàlisi dinàmic', ['', ...vista.cols], vista.files.map(f => [f.nom, ...f.v]), { format: EUR, fixa: 'B2', nomsNegreta: true, total: true }),
  ]);
}

export default {
  titol: 'Viabilitat Financera',
  prepara: () => json('oferta/municipis.json'),
  pinta(oferta) {
    subtitol('Viabilitat financera');
    caixa('viab-index', () => APARTATS.forEach(([id, nom]) => afegeix(el('button', { type: 'button', onclick: () => document.getElementById(`viab-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }, nom))));
    inici('inputs'); caixa('viab-dades', () => formulari(oferta));
    resultats = regio('viab-resultats', () => pintaResultats(oferta));
  },
};
