// Comparativa d'una mateixa mètrica entre territoris (províncies, àmbits, comarques, municipis o districtes).
import { anual, ANY_INICI_PANTALLA as INICI, anyTancat, categoriesDe, cols, desglossament, DESGLOSSAMENTS, quotesAny, TIP_CURT, topAnual, trimestral } from './calcul.js';
import { colorsSeries, CONTEXT, TERRACOTA } from './colors.js';
import { arrod, esNum } from './format.js';
import { disposicio, grafic, linies } from './grafics.js';
import { Taula, Vista } from './taula.js';
import { blocTaules } from './taules.js';
import { CODI_TIP, enPercentatge, NIVELLS, triaTipologia } from './territori.js';
import { anyLinia, columnes, html, info, nota, regio, segments, slug, subtitol } from './ui.js';

const SECCIONS = {
  Producció: { titol: 'Comparativa — Producció: iniciats i acabats', u: "Nombre d'habitatges", m: [['iniviv_', 'Habitatges iniciats'], ['finviv_', 'Habitatges acabats']], ini: 2008 },
  'Qualificacions HPO': { titol: 'Comparativa — Producció: qualificacions HPO', u: 'Nombre de qualificacions', m: [['calprovgene_', "Qualificacions provisionals d'HPO"], ['caldefgene_', "Qualificacions definitives d'HPO"]], ini: 2008, anual: true },
  Compravendes: { titol: 'Comparativa — Compravendes', u: 'Nombre de compravendes', m: [['trvivt_', "Compravendes d'habitatge total"], ['trvivs_', "Compravendes d'habitatge de segona mà"], ['trvivn_', "Compravendes d'habitatge nou"]], ini: 2014 },
  Preus: { titol: 'Comparativa — Preus per m² construït', u: '€/m²', m: [['prvivt_', "Preu d'habitatge total"], ['prvivs_', "Preu d'habitatge de segona mà"], ['prvivn_', "Preu d'habitatge nou"]], ini: 2014 },
  Superfície: { titol: 'Comparativa — Superfície mitjana', u: 'm²', m: [['supert_', 'Superfície mitjana total'], ['supers_', "Superfície mitjana d'habitatge de segona mà"], ['supern_', "Superfície mitjana d'habitatge nou"]], ini: 2014 },
};
const negreta = t => html(`<p><strong>${t}</strong></p>`);

/** Una taula per mètrica, amb una columna per territori. taules: {territori: taula}. */
function perTerritori(taules, metrica, nomIdx) {
  const idx = [...new Set(Object.values(taules).flatMap(t => t.idx))].sort();
  return Taula.de(idx, nomIdx, Object.fromEntries(Object.entries(taules).map(([lloc, t]) => { const p = new Map(t.idx.map((k, i) => [k, t.col(metrica)[i]])); return [lloc, idx.map(k => p.get(k) ?? NaN)]; })));
}
const buits = v => v.map(x => (esNum(x) ? x : null));
const apilades = (x, series, titol, eix) => ({ data: series.map(s => ({ type: 'bar', x, y: buits(s.v), name: s.nom, marker: { color: s.color }, ...(s.hover ? { hovertemplate: s.hover } : {}) })), layout: disposicio(titol, eix, null, { barmode: 'stack', tickformat: ',.0f' }) });

/** nivell: clau de NIVELLS; llocs: territoris triats; sufix i singular: per als fitxers i els títols. desglossa: compravendes segons l'adquirent. */
export function comparativa(nivell, llocs, sufix, singular, { desglossa = false } = {}) {
  const dis = nivell === 'districte', f = NIVELLS[nivell].f, T = anyTancat();
  regio('', () => {
    const nom = segments('seccio', Object.keys(SECCIONS).filter(s => !dis || s !== 'Qualificacions HPO'), { etiqueta: 'Secció de la comparativa', centrat: true });
    const s = SECCIONS[nom], noms = s.m.map(m => m[1]), ini = dis && nom === 'Producció' ? 2011 : s.ini, crus = g => cols(s.m.map(m => m[0]), g);
    subtitol(s.titol);
    if (dis && nom === 'Producció') nota("Els districtes de Barcelona no tenen desglossament de qualificacions d'HPO.");
    if (s.anual) nota("Les qualificacions d'HPO només es publiquen amb periodicitat anual.");
    const per = fn => Object.fromEntries(llocs.map(g => [g, fn(g)])), y = per(g => anual(f.y, crus(g), noms, ini, topAnual(crus(g)[0], f.y, f.q))), q = s.anual ? null : per(g => trimestral(f.q, crus(g), noms, ini));
    for (const m of noms) {
      const ty = perTerritori(y, m, 'Any'), tq = q && perTerritori(q, m, 'Trimestre'), fitxer = `Comparativa_${m}_${sufix}`;
      if (![ty, tq].some(t => t && t.cols.some(g => t.col(g).some(esNum)))) continue;      // cap territori triat no té dades
      negreta(m);
      blocTaules(slug(m), [...(tq ? [{ vista: Vista.deTaula(tq.desde(`${INICI}T1`)), excel: Vista.deTaula(tq), fitxer: `${fitxer}.xlsx` }] : []), { vista: Vista.deTaula(ty), fitxer: `${fitxer}_anual.xlsx` }]);
      const anys = [T - 1, T].map(String).filter(a => ty.idx.includes(a));
      const barres = () => grafic({ data: anys.map((a, i) => ({ type: 'bar', name: a, x: llocs, y: buits(llocs.map(g => ty.val(g, a))), marker: { color: [CONTEXT, TERRACOTA][i] } })), layout: disposicio(`Comparativa anual — ${m}`, s.u, null, { barmode: 'group' }) });
      if (tq) columnes([1, 1], () => grafic(linies(tq, tq.cols, `Evolució trimestral — ${m}`, s.u)), barres); else barres();
    }
    if (nom !== 'Compravendes') return;
    const [tot, sm, nou] = noms.map(m => perTerritori(y, m, 'Any')), any = tot.idx.includes(String(T)) ? String(T) : tot.idx[tot.n - 1], pes = t => llocs.map(g => arrod(t.val(g, any) / tot.val(g, any) * 100, 1)), parts = ['Segona mà', 'Obra nova'], c = colorsSeries(parts);
    negreta('Proporció segona mà vs obra nova');
    grafic(apilades(llocs, [sm, nou].map((t, i) => ({ nom: parts[i], v: pes(t), color: c[i] })), `Proporció de compravendes per ${singular} (${any})`, '%'));
    if (desglossa) perAdquirent(llocs, Number(any), singular, sufix);
  });
}

function perAdquirent(llocs, any, singular, sufix) {
  negreta("Compravendes segons l'adquirent i la superfície");
  regio('', () => {
    const tip = triaTipologia('tipologia');
    for (const d of DESGLOSSAMENTS) {
      const cats = categoriesDe(d), dades = llocs.map(g => [g, ...desglossament(g, tip, d)]), quotes = dades.map(([g, q]) => [g, quotesAny(q, any, cats)]).filter(x => x[1]);
      anyLinia(d.titol); negreta(`${d.compTitol} per ${singular}`);
      const ev = perTerritori(Object.fromEntries(dades.map(([g, , y]) => [g, y])), `% ${d.compCat}`, 'Any');
      blocTaules(`comp_${d.clau}`, [{ vista: Vista.deTaula(ev, { decimals: 1, percentatge: true }), fitxer: `Comparativa_compravendes_${d.clau}_${CODI_TIP[tip]}_${sufix}_anual.xlsx`, un: ev.cols }]);
      columnes([1, 1], () => {
        if (!quotes.length) { info(`No hi ha dades de ${any}.`); return; }
        const colors = colorsSeries(cats), g = apilades(quotes.map(x => x[0]), cats.map((c, i) => ({ nom: c, v: quotes.map(x => x[1].cats[c].pct), color: colors[i], hover: `%{x}: %{y:.1f} %<extra>${c}</extra>` })),
          `Distribució segons la ${d.tema} per ${singular} · ${TIP_CURT(tip)} (${any})`, '% de compravendes');
        Object.assign(g.layout.yaxis, { tickformat: '.0f', range: [0, 100], ticksuffix: ' %' }); grafic(g);
      }, () => grafic(enPercentatge(linies(ev, ev.cols, `${d.compTitol} · ${TIP_CURT(tip)}`, '% de compravendes', 'Any'))));
      const t = quotes.length ? quotes[quotes.length - 1][1].trimestres : 4;
      if (t < 4) nota(`Repartiment de ${any}: dades dels ${t} primers trimestres. L'evolució anual només inclou anys complets.`);
    }
  });
}
