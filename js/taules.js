// Bloc de taules: interruptor (Trimestral / Anual / Variació anual), botó d'Excel i la taula triada.
import { arrod, cel, es, esc, esNum, norma } from './format.js';
import { Vista } from './taula.js';
import { afegeix, caixa, el, html, regio, segments } from './ui.js';
import { baixa, fullDeVista, llibre } from './xlsx.js';

/** HTML d'una Vista. un: files amb un decimal. */
export function htmlTaula(v, { un = [], classe = '' } = {}) {
  const dec = f => (un.includes(f.nom) ? 1 : f.decimals ?? v.decimals);
  let cap;
  if (Array.isArray(v.cols[0])) {
    const grups = []; v.cols.forEach(c => { const u = grups[grups.length - 1]; if (u && u[0] === c[0]) u[1]++; else grups.push([c[0], 1]); });
    cap = `<tr><th class="nom">${esc(v.nivells[0])}</th>${grups.map(g => `<th colspan="${g[1]}">${esc(g[0])}</th>`).join('')}</tr>`
      + `<tr><th class="nom">${esc(v.nivells[1])}</th>${v.cols.map(c => `<th>${esc(c[1])}</th>`).join('')}</tr>`;
  } else cap = `<tr><th class="nom">${esc(v.nivells ? v.nivells[0] : '')}</th>${v.cols.map(c => `<th>${esc(c)}</th>`).join('')}</tr>`;
  const cos = v.files.map(f => `<tr><th scope="row">${esc(f.nom)}</th>${f.v.map(x => `<td>${typeof x === 'string' ? esc(x) : cel(x, dec(f))}</td>`).join('')}</tr>`).join('');
  return `<div class="taula ${classe}" tabindex="0"><table><thead>${cap}</thead><tbody>${cos}</tbody></table></div>`;
}

const NO_ABSOLUTA = /%|p\.p\.|tipus d'inter|euríbor|euribor|inflaci|competitivitat|(^|[^\p{L}])igc($|[^\p{L}])|irav|índex de referència|ràtio|esforç|taxa|proporci|quota|variaci/iu;
/** Variació respecte de l'any anterior: % en valors absoluts, punts percentuals en el que ja és un percentatge o un tipus. */
export function variacioAnual(v) {
  if (v.cols.length < 2 || !v.cols.every(c => /^\d{4}$/.test(c))) return null;
  const pos = v.cols.map((_, i) => i).sort((a, b) => v.cols[a] - v.cols[b]);
  const files = v.files.map(f => {
    const abs = !v.percentatge && !NO_ABSOLUTA.test(f.nom), x = pos.map(i => f.v[i]), unitat = abs ? '%' : 'p.p.';
    return { nom: `${f.nom} (var. ${unitat})`, net: f.nom, unitat, v: x.slice(1).map((b, i) => arrod(abs ? (x[i] > 0 ? (b / x[i] - 1) * 100 : NaN) : b - x[i], 1)) };
  });
  return files.some(f => f.v.some(esNum)) ? new Vista(pos.slice(1).map(i => v.cols[i]), files, { nivells: v.nivells }) : null;
}

/* ---- Nom dels fulls d'Excel -------------------------------------------------------------------------------------------- */
const ABREV = [["Qualificacions provisionals d'HPO", 'HPO provisionals'], ["Qualificacions definitives d'HPO", 'HPO definitives'], ['Índex de Preus al Consum (IPC)', 'IPC'],
  ["Superfície mitjana d'habitatge de ", 'Superfície '], ['Superfície mitjana ', 'Superfície '], ["d'habitatge de ", ''], ["d'habitatge ", ''], ['habitatge ', '']];
const COL_MES = /_(19|20)\d{2}$/;
const periodeDe = b => (b.endsWith('_variacio_anual') ? 'Variació anual' : b.endsWith('_anual') || b.startsWith('Demografia_') ? 'Anual' : COL_MES.test(b) ? 'Mensual' : 'Trimestral');
const CUA = { 'Variació anual': /_variacio_anual$/, Anual: /_anual$/, Mensual: COL_MES, Trimestral: /$^/ }, CURT = { 'Variació anual': 'Var. anual', Trimestral: 'Trim.' };
function nomFull(fitxer, usats, vista) {
  let b = fitxer.replace(/\.[^.]*$/, ''); const periode = periodeDe(b), curt = CURT[periode] || periode;
  b = b.replace(CUA[periode], '').replace(/^Comparativa_/, '').replace(/_(municipis|comarques|districtes|provincies|ambits)$/, '');
  let t = b.split('_'); if (t.length > 1 && ['espanya', 'catalunya', ''].includes(norma(t[t.length - 1]))) t = t.slice(0, -1);
  const tema = t.join(' '); let c = tema; ABREV.forEach(([l, a]) => { c = c.split(l).join(a); });
  const net = x => x.replace(/[\\/*?:[\]]/g, ''), junts = x => x.split(/\s+/).filter(Boolean).join(' ');
  let nom = net(`${curt} · ${junts(c)}`).slice(0, 31);
  if (usats.has(nom) && vista.files.length) nom = net(`${curt} · ${junts(vista.files[0].nom)}`).slice(0, 31);
  let final = nom; for (let n = 2; usats.has(final); n++) { const s = ` (${n})`; final = nom.slice(0, 31 - s.length) + s; }
  usats.add(final);
  return [final, `${periode} · ${tema}`];
}
export async function excelDe(taules, nomFitxer) {
  const usats = new Set(), fulls = taules.map(t => { const v = t.excel || t.vista, [nom, complet] = nomFull(t.fitxer, usats, v); return { nom, complet, v, t }; });
  const surt = fulls.map(({ nom, v, t }) => fullDeVista(nom, v, t.format || '#,##0', t.un || []));
  if (fulls.length > 4) {
    const m = { fons: 'C1571E', color: 'FFFFFF', negreta: true };
    surt.unshift({ nom: 'Índex', amples: [34, 44, 80], files: [['Full', 'Taula', 'Indicadors'].map(v => ({ v, s: m })),
      ...fulls.map(({ nom, complet, v }) => [nom, complet, v.files.slice(0, 3).map(x => x.nom).join(', ') + (v.files.length > 3 ? '…' : '')].map(x => ({ v: x })))] });
  }
  baixa(await llibre(surt), nomFitxer);
}
export function botoExcel(taules, nomFitxer) {
  const n = taules.length, b = el('button', { type: 'button', class: 'boto-excel', title: `Descarrega l'Excel d'aquest bloc (${n} ${n === 1 ? 'taula' : 'taules'}, una per full)` }, '⬇ Excel');
  b.addEventListener('click', async () => { b.disabled = true; try { await excelDe(taules, nomFitxer); } finally { b.disabled = false; } });
  return b;
}
/** Botó «Descarregar» amb una sola taula, sota la taula. */
export function botoDescarrega(vista, fitxer) {
  const nom = fitxer.replace(/\.[^.]*$/, '').replace(/[\\/*?:[\]]/g, '_').slice(0, 31), b = el('button', { type: 'button', class: 'boto principal boto-descarrega' }, 'Descarregar');
  b.addEventListener('click', async () => { b.disabled = true; try { baixa(await llibre([fullDeVista(nom, vista)]), fitxer); } finally { b.disabled = false; } });
  afegeix(el('div', { class: 'centre' }, b));
}

/**
 * taules: [{vista, excel, fitxer, format, un}] — vista: el que es veu; excel: el que va al full (si és diferent); un: files amb un decimal.
 * variacio: false als blocs que ja són variacions.
 */
export function blocTaules(clau, taules, { variacio = true } = {}) {
  taules = taules.map(t => ({ ...t }));
  const anual = variacio && taules.find(t => t.fitxer.endsWith('_anual.xlsx') && !t.fitxer.endsWith('_variacio_anual.xlsx'));
  const v = anual && variacioAnual(anual.excel || anual.vista);
  if (v) {
    const inici = Math.min(...anual.vista.cols.map(Number)), vista = v.colsOn(c => Number(c) >= inici);
    vista.files.forEach((f, i) => { const { net, unitat } = v.files[i]; f.nom = net; f.v = f.v.map(x => (esNum(x) ? `${es(x, 1)} ${unitat}` : '—')); });
    taules.push({ vista, excel: v, fitxer: anual.fitxer.replace(/_anual\.xlsx$/, '_variacio_anual.xlsx'), format: '0.0', esVariacio: true });
  }
  const etiquetes = taules.map(t => periodeDe(t.fitxer.replace(/\.[^.]*$/, ''))), nomFitxer = taules[0].fitxer.replace(/_anual(?=\.xlsx$)/, '');
  regio('bloc-taules', () => {
    let triada = 0;
    caixa('barra-taula', () => {
      if (taules.length > 1) triada = etiquetes.indexOf(segments(`t_${clau}`, etiquetes, { etiqueta: 'Període de la taula' }));
      afegeix(botoExcel(taules, nomFitxer));
    });
    const t = taules[triada];
    html(htmlTaula(t.vista, { un: t.un || [] }));
    if (t.esVariacio) html("<p>Variació respecte de l'any anterior: en % per als indicadors en valors absoluts i en punts percentuals (p.p.) per als que ja són percentatges o tipus.</p>", 'nota-taula');
  });
}
