// Fitxa completa d'una província d'Espanya: targetes, taula anual i, per indicador, evolució i rànquings entre les 50.
import { serieProvincies, vistaAny } from './calcul.js';
import { CONTEXT, TERRACOTA } from './colors.js';
import { base, DT } from './dades.js';
import { es, esNum, fix, norma } from './format.js';
import { barres, barresApilades, disposicio, grafic, linies } from './grafics.js';
import { Taula } from './taula.js';
import { blocTaules } from './taules.js';
import { metrica, PANELLS, targetes } from './targetes.js';
import { anyLinia, caixa, columnes, html, info, nota, regio, segments, subtitol } from './ui.js';

export const PREU = "Preu de l'habitatge lliure per m²", PREU_SOL = 'Preu mitjà del sòl per m²';
export const INDICADORS = { 'Habitatges iniciats': 'inivivmivau_', "Qualificacions provisionals d'HPO": 'calprov_', 'Compravendes totals': 'trvivtine_', "Compravendes d'obra nova": 'trvivnine_', 'Compravendes de segona mà': 'trvivsine_',
  [PREU]: 'prvivlfom_', 'Transaccions de sòl': 'trsolfom_', [PREU_SOL]: 'prsolfom_' };
const esPreu = l => l === PREU || l === PREU_SOL;
const etiqueta = (k, v, ple = false) => `<span class="prov-tag"><span>${k}</span><b${ple ? ' class="ple"' : ''}>${v}</b></span>`;
const fletxa = v => (esNum(v) ? `${v > 0 ? '▲' : v < 0 ? '▼' : '●'} ${fix(Math.abs(v), 1).replace('.', ',')} %` : '—');

/** Posició de cada valor (1 = el més alt; els empats comparteixen posició). */
export const posicions = valors => { const v = Object.values(valors).filter(esNum); return Object.fromEntries(Object.entries(valors).filter(x => esNum(x[1])).map(([k, x]) => [k, 1 + v.filter(y => y > x).length])); };
/** Rànquing horitzontal: les 10 primeres i la destacada, o totes. valors: {nom: valor}. */
export function ranquing(valors, destacat, titol, { dec = 0, totes = false } = {}) {
  const ordre = Object.keys(valors).filter(k => esNum(valors[k])).sort((a, b) => valors[b] - valors[a]); if (!ordre.length) return null;
  const pos = posicions(valors), v = totes ? ordre : ordre.slice(0, 10); if (ordre.includes(destacat) && !v.includes(destacat)) v.push(destacat);
  const fig = { data: [{ type: 'bar', orientation: 'h', x: v.map(k => valors[k]), y: v.map(k => (pos[k] <= (totes ? ordre.length : 10) ? k : `${k} (posició ${pos[k]})`)), marker: { color: v.map(k => (k === destacat ? TERRACOTA : CONTEXT)) },
    text: v.map(k => es(valors[k], dec)), textposition: 'outside', cliponaxis: false, hovertemplate: `%{y}: %{x:,.${dec}f}<extra></extra>` }],
  layout: disposicio(titol, '', null, { tickformat: null, height: totes ? 17 * v.length + 100 : 420, margin: { l: 0, r: 60, t: 40, b: 56 }, showlegend: false }) };
  Object.assign(fig.layout.yaxis, { autorange: 'reversed', dtick: 1, tickfont: { size: totes ? 10 : 11 } });
  fig.layout.xaxis = { tickformat: dec ? `,.${dec}f` : ',d' };
  return fig;
}

export function fitxaProvincia(any, nom) {
  const noms = base.noms_provincies, codi = Object.keys(noms).find(c => noms[c] === nom), labels = Object.keys(INDICADORS);
  const S = Object.fromEntries(Object.entries({ ...INDICADORS, Població: 'poptott_ecp_', Llars: 'hogares_' }).map(([l, p]) => [l, serieProvincies(p, l)]));
  const perNom = v => Object.fromEntries(Object.entries(v).map(([c, x]) => [noms[c], x])), abs = l => perNom(S[l].valors(any)), vari = l => perNom(S[l].variacio(any));
  subtitol(`Indicadors de la província: ${nom}`); anyLinia(`ANY ${any}`);
  targetes(PANELLS.provincia_es, () => labels.forEach(l => {
    const v = S[l].valors(any)[codi], d = S[l].variacio(any)[codi]; metrica(l, v ?? NaN, esNum(d) ? `${es(d, 1)}%` : null, { suf: esPreu(l) ? ' €/m²' : '' });
  }));
  const anys = DT.terr_y.idx.filter(a => Number(a) <= any), fx = new Taula(anys, 'Any');
  [...labels, 'Població', 'Llars'].forEach(l => fx.posa(l, anys.map((_, i) => (S[l].dades[codi] ? S[l].dades[codi][i] : NaN))));
  const tfx = fx.noms(fx.cols.map(l => (esPreu(l) ? `${l} (€/m²)` : l)));
  tfx.nomIdx = '';
  blocTaules('provincia', [{ vista: vistaAny(tfx, Math.min(2014, any - 5)), excel: vistaAny(tfx, 2008), fitxer: `Provincia_${norma(nom)}_Espanya_anual.xlsx` }]);
  subtitol('Evolució i comparativa per indicador');

  regio('', () => {
    const p = segments('g_indicador', ['Habitatges iniciats', 'Qualificacions HPO', 'Compravendes', 'Preus', 'Sòl', 'Població', 'Llars'], { etiqueta: 'Gràfics', centrat: true });
    let totes; caixa('fila-controls', () => { html('Rànquings:', 'camp-nom no-compara'); totes = segments('ranquings', ['Top 10', 'Totes les províncies'], { etiqueta: 'Rànquings' }) !== 'Top 10'; });
    const quants = `${totes ? '50 províncies' : 'Top 10'} (${any})`, pob = S.Població.valors(any), ini = Number(anys[0]);
    const perMil = l => { const v = S[l].valors(any); return Object.fromEntries(Object.keys(v).map(c => [noms[c], pob[c] > 0 ? v[c] / pob[c] * 1000 : NaN])); };
    const etPob = esNum(pob[codi]) ? etiqueta('Població', es(pob[codi])) : '';
    const rank = (v, titol, dec = 0, extra = '') => {
      const f = ranquing(v, nom, titol, { dec, totes }); if (!f) { info(`Encara no hi ha dades publicades per al ${any}.`); return; }
      grafic(f); const pos = posicions(v); if (pos[nom]) html(etiqueta('Posició', `${pos[nom]} de ${Object.keys(pos).length}`, true) + extra, 'prov-etiquetes');
    };
    const evolucio = (f, l, pre) => {
      const multi = f.data.length > 1, x = f.layout; x.height = totes ? 340 : 420; x.margin = { l: 0, r: 10, t: 40, b: 56 }; x.showlegend = multi; x.legend = { orientation: 'h', x: 0, y: -0.13 };
      x.xaxis.title = { text: '' }; x.yaxis.title = { text: '' }; grafic(f);
      const v = S[l].valors(any)[codi], d = S[l].variacio(any)[codi];
      if (esNum(v)) html(etiqueta(`${pre}${any}`, es(v) + (esPreu(l) ? ' €/m²' : ''), true) + (esNum(d) ? etiqueta(`vs ${any - 1}`, fletxa(d)) : ''), 'prov-etiquetes');
    };
    const maxim = v => Math.max(...Object.values(v).filter(esNum));
    /** Evolució, rànquing en valor absolut i rànquing per 1.000 habitants (o el tercer que es passi). */
    const fila = (l, f, vAbs, tercer = null, pre = '') => {
      const c1 = () => evolucio(f, l, pre), c2 = () => rank(vAbs, `Valor absolut · ${quants}`);
      const c3 = () => (tercer.titol ? rank(tercer.v, `${tercer.titol} · ${quants}`, tercer.dec) : rank(tercer.v, `Per 1.000 habitants · ${quants}`, maxim(tercer.v) < 10 ? 2 : 1, etPob));
      if (totes) { c1(); columnes([1, 1], c2, c3); } else columnes([1, 1, 1], c1, c2, c3);
    };
    const cap = t => html(t, 'fila-titol'), evol = `Evolució · ${nom}`, mil = l => ({ v: perMil(l) }), varia = (l, dec = 1, titol = 'Variació anual (%)') => ({ titol, v: vari(l), dec });
    const recompte = l => { cap(l); fila(l, barres(fx, [l], evol, '', ini, any), abs(l), mil(l)); };
    const preu = (l, col, titol) => { cap(l); const e = DT.terr_y.col(col).map(v => (v === 0 ? NaN : v)), t = Taula.de(anys, 'Any', { [nom]: fx.col(l), Espanya: anys.map((_, i) => e[i]) }); fila(l, linies(t, [nom, 'Espanya'], titol, '', 'Any', { zerosFora: true }), abs(l), varia(l)); };
    if (p === 'Habitatges iniciats') recompte(p);
    if (p === 'Qualificacions HPO') recompte("Qualificacions provisionals d'HPO");
    if (p === 'Compravendes') {
      cap("Compravendes d'habitatge");
      let t; caixa('fila-controls', () => { html('Rànquing de:', 'camp-nom no-compara'); t = segments('ranquing_de', ['Totals', 'Obra nova', 'Segona mà'], { etiqueta: 'Rànquing de' }); });
      const l = { Totals: 'Compravendes totals', 'Obra nova': "Compravendes d'obra nova", 'Segona mà': 'Compravendes de segona mà' }[t];
      const cv = Taula.de(anys, 'Any', { 'Obra nova': fx.col("Compravendes d'obra nova"), 'Segona mà': fx.col('Compravendes de segona mà') });
      fila('Compravendes totals', barresApilades(cv, cv.cols, evol, '', ini, any), abs(l), mil(l), 'Total ');
    }
    if (p === 'Preus') preu(PREU, 'prvivlfom_Nacional', `Evolució (€/m²) · ${nom}`);
    if (p === 'Sòl') { recompte('Transaccions de sòl'); preu(PREU_SOL, 'prsolfom_Nacional', `Evolució del preu del sòl (€/m²) · ${nom}`); }
    if (p === 'Població') { cap(p); fila(p, barres(fx, [p], evol, '', ini, any), abs(p), varia(p, 2, 'Creixement anual (%)')); }
    if (p === 'Llars') {
      cap('Llars i habitatges iniciats');
      const primer = fx.col('Llars').findIndex(esNum); if (primer < 0) { info('Les llars només estan disponibles a partir del 2014.'); return; }
      // Les llars tenen molt soroll d'un any a l'altre: habitatges iniciats dels 3 anys / increment de llars, i només si han crescut un 1 % o més.
      const a = S.Llars.valors(any), b = S.Llars.valors(any - 3), i3 = [0, 1, 2].map(k => S['Habitatges iniciats'].valors(any - k));
      const r = Object.fromEntries(Object.keys(a).map(c => { const den = a[c] - b[c], h = i3.map(x => x[c]); return [noms[c], h.every(esNum) && den >= 0.01 * b[c] ? h.reduce((x, z) => x + z, 0) / den : NaN]; }));
      fila('Llars', barres(fx, ['Llars'], `Llars · ${nom}`, '', Number(anys[primer]), any), abs('Llars'), { titol: 'Habitatges iniciats per nova llar (3 anys)', v: r, dec: 2 });
      nota("Habitatges iniciats per nova llar: habitatges iniciats en els 3 últims anys dividits per l'increment de llars en el mateix període (només si el nombre de llars ha crescut almenys un 1 %).");
    }
  });
}
