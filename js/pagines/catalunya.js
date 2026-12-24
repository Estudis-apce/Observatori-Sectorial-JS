// Indicadors territorials · Catalunya: tot Catalunya o la fitxa d'una província o d'un àmbit territorial.
import { anual, anysPerTriar, ANY_INICI_PANTALLA as INICI, indicador, mensual, mensualComparable, topAnual, trimestral, vistaAny, vistaTrim } from '../calcul.js';
import { carrega, DT } from '../dades.js';
import { demografia } from '../demografia.js';
import { botoTots, compara, comparant, indicadorsDe, interruptor, MAXIM, pinta, triaIndicadorAny } from '../fitxa.js';
import { FONTS } from '../fonts.js';
import { barres, grafic, linies } from '../grafics.js';
import { blocTaules } from '../taules.js';
import { metrica, PANELLS, targetes } from '../targetes.js';
import { LLOGUER, nav } from '../territori.js';
import { AMBITS, anyLinia, anyStepper, barraSeleccio, columnes, font, llegeix, multiple, PROVINCIES, segments, subtitol, TOT_CATALUNYA, triaIndicador, triaTerritori, triat, triats } from '../ui.js';

const DEMO = 'Demografia', NAV = nav('Indicadors econòmics', 'Costos de construcció', 'Mercat laboral', 'Consum de Ciment', 'Mercat hipotecari'), NAV_TERR = nav('Població i demanda', DEMO);
const REF = { Compravendes: 'trvivt_Catalunya', Preus: 'prvivt_Catalunya', Superfície: 'supert_Catalunya', 'Costos de construcció': 'Costos_edificimitjaneres', 'Mercat laboral': 'emptot_Catalunya', 'Consum de Ciment': 'cons_ciment_Catalunya', 'Mercat hipotecari': 'hipon_Catalunya' };
const TIPUS = [['Províncies', PROVINCIES, 'provincies', 'província', 'províncies', 'Selecciona totes les'], ['Àmbits territorials', AMBITS, 'ambits', 'àmbit territorial', 'àmbits territorials', 'Selecciona tots els']];
const terr = () => llegeix('terr', [TOT_CATALUNYA, ...PROVINCIES, ...AMBITS]);
/** Tipus d'àrea de la comparativa i territori amb què comença. */
function area() {
  const g = terr(), t = TIPUS.find(x => x[0] === llegeix('area', TIPUS.map(y => y[0]), PROVINCIES.includes(g) ? 'Províncies' : 'Àmbits territorials'));
  return { t, inici: [t[1].includes(g) ? g : t[2] === 'provincies' ? 'Barcelona' : 'Metropolità'], clau: `sel_${t[2]}` };
}

export default {
  titol: 'Catalunya',
  titolDe: terr,
  prepara() {
    const g = terr();
    if (g === TOT_CATALUNYA) return carrega.territori(g);
    if (comparant(NAV_TERR)) { const { t, inici, clau } = area(); return carrega.territori(...triats(clau, t[1], inici)); }
    return carrega.territori(g, ...(llegeix('ind', indicadorsDe(NAV_TERR)) === DEMO ? [TOT_CATALUNYA] : []));
  },
  pinta() {
    let g = terr(), ind, any;
    if (g === TOT_CATALUNYA) {
      barraSeleccio(() => {
        triaTerritori('terr', PROVINCIES, AMBITS); ind = triaIndicador('ind', NAV);
        any = anyStepper('any', ...anysPerTriar(REF[ind] || 'iniviv_Catalunya', { q: DT.terr, m: DT.monthly, y: DT.terr_y }));
      });
      if (ECONOMICS[ind]) ECONOMICS[ind](any); else pinta('catalunya', g, ind, any);
      font(FONTS.Catalunya[ind] || (ind === LLOGUER ? FONTS.Lloguer : FONTS.Venda)); return;
    }
    const nivell = PROVINCIES.includes(g) ? 'provincia' : 'ambit';
    if (comparant(NAV_TERR)) {
      const { t, inici, clau } = area(), [, noms, sufix, singular, plural, tots] = t, ara = triats(clau, noms, inici);
      triat('terr', [TOT_CATALUNYA, ...PROVINCIES, ...AMBITS]);
      barraSeleccio(() => segments('area', TIPUS.map(x => x[0]), { defecte: PROVINCIES.includes(g) ? 'Províncies' : 'Àmbits territorials', etiqueta: "Tipus d'àrea geogràfica" }), () => interruptor(null));
      columnes([2, 1], () => multiple(clau, noms, inici, { etiqueta: `Selecciona ${plural} a comparar:`, maxim: MAXIM }), () => botoTots(clau, `${tots} ${plural}`, noms, ara));
      compara(sufix === 'provincies' ? 'provincia' : 'ambit', ara, { plural, singular, sufix, desglossa: sufix === 'provincies' });
      font(FONTS.Venda); return;
    }
    barraSeleccio(() => {
      triaTerritori('terr', PROVINCIES, AMBITS);
      [ind, any] = triaIndicadorAny(nivell, g, NAV_TERR, { anys: { [DEMO]: () => ['any_dem', ...anysPerTriar(`poptott_${g}`, { y: DT.terr_y, inici: 2016, nomesTancats: true })] } });
    }, () => interruptor(ind));
    if (ind === DEMO) demografia(g, any); else pinta(nivell, g, ind, any);
    font(ind === DEMO ? FONTS.Demografia : ind === LLOGUER ? FONTS.Lloguer : FONTS.Venda);
  },
};

const de = (crus, n, ini) => [trimestral(DT.terr, crus, n, ini), anual(DT.terr_y, crus, n, ini, topAnual(crus[0]))];
const taules = (ind, q, y, op = {}) => [{ vista: vistaTrim(q, INICI), excel: vistaTrim(q, op.excelQ ?? 2014), fitxer: `${ind}_Catalunya.xlsx` }, { vista: vistaAny(y, op.iniY ?? 2014), excel: vistaAny(y, op.excelY ?? 2014), fitxer: `${ind}_Catalunya_anual.xlsx` }];

const ECONOMICS = {
  'Mercat laboral'(any) {
    const T = 'Total població ocupada', O = 'Ocupació del sector de la construcció', A = 'Atur registrat del sector de la construcció', F = 'Afiliats del sector de la construcció';
    const m = mensualComparable(DT.monthly, ['ssunempcons_Catalunya', 'aficons_Catalunya'], [A, F], 2008), [q, y] = de(['emptot_Catalunya', 'empcons_Catalunya', 'ssunempcons_Catalunya', 'aficons_Catalunya'], [T, O, A, F], 2008).map(t => t.completes());
    subtitol('Mercat laboral del sector de la construcció'); anyLinia(`ANY ${any}`);
    targetes(PANELLS.treball, () => [[T, ' (Milers)'], [A, ''], [O, ' (Milers)'], [F, '']].forEach(([c, u]) => {
      if (u) metrica(c + u, indicador(y, q, any, c, 'level'), indicador(y, q, any, c, 'var'));
      else metrica(c, indicador(y, m, any, c, 'level', { alt: q }), indicador(y, m, any, c, 'var', { mensual: true, alt: q }));
    }));
    blocTaules('laboral', taules('Mercat laboral', q, y, { excelQ: 2012, excelY: 2008 }));
    columnes([1, 1], () => grafic(barres(y, [T, O], 'Ocupats totals i del sector de la construcció (milers)', 'Milers de persones', 2014)), () => grafic(barres(y, [F, A], 'Afiliats i aturats del sector de la construcció', 'Persones', 2014)));
  },
  'Costos de construcció'(any) {
    const C = ['Edifici renda normal entre mitjaneres', 'Unifamiliar de dues plantes entre mitjaneres', 'Nau industrial', 'Edifici d’oficines entre mitjaneres'];
    const [q, y] = de(['Costos_edificimitjaneres', 'Costos_Unifamiliar2plantes', 'Costos_nauind', 'Costos_edificioficines'], C, 2013).map(t => t.completes());
    subtitol('Costos de construcció per tipologia edificatòria'); anyLinia(`ANY ${any}`);
    targetes(PANELLS.costos, () => [0, 2, 1, 3].forEach(i => metrica(`${C[i]} (€/m²)`, indicador(y, q, any, C[i], 'level'), indicador(y, q, any, C[i], 'var'))));
    blocTaules('costos', taules('Costos de construcció', q, y, { excelQ: 2013, iniY: 2013, excelY: 2013 }));
    const v = q.mapa(x => x); C.forEach(c => { v.dades[c] = q.col(c).map((x, i, s) => (i >= 4 ? (x / s[i - 4] - 1) * 100 : NaN)); });
    columnes([1, 1], () => grafic(linies(q, C, 'Costos de construcció per tipologia (€/m²)', '€/m² construït')), () => grafic(linies(v.files((_, i) => i >= 4), C, 'Costos de construcció per tipologia (% var. anual)', '%')));
  },
  'Consum de Ciment'(any) {
    const C = 'Consum de ciment', c = ['cons_ciment_Catalunya'], milers = t => t.mapa(v => v / 1000), m = mensualComparable(DT.monthly, c, [C], 2012), [q, y] = de(c, [C], 2012).map(t => milers(t.completes()));
    subtitol(C); anyLinia(`ANY ${any}`);
    targetes(null, () => metrica(`${C} (Milers de tones)`, indicador(y, milers(m), any, C, 'level', { alt: q }), indicador(y, m, any, C, 'var', { mensual: true, alt: q })));
    blocTaules('ciment', taules('Consum de ciment', q, y));
    columnes([1, 1], () => grafic(linies(q, [C], 'Consum de ciment (Milers T.)', 'Milers de T.')), () => grafic(barres(y.variacio().completes(), [C], 'Variació anual del consum de ciment (%)', '%', 2012)));
  },
  'Mercat hipotecari'(any) {
    const H = ["Nombre d'hipoteques", "Import d'hipoteques"], c = ['hipon_Catalunya', 'hipoimp_Catalunya'], m = mensual(DT.monthly, c, H, 2008), [q, y] = de(c, H, 2008);
    subtitol("Import i nombre d'hipoteques inscrites en els registres de propietat"); anyLinia(`ANY ${any}`);
    targetes(null, () => H.forEach((h, i) => metrica(h + (i ? ' (Milers €)' : ''), indicador(y, m, any, h, 'level', { alt: q }), indicador(y, m, any, h, 'var', { mensual: true, alt: q }))));
    blocTaules('hipoteques', taules('Mercat hipotecari', q, y));
    const T = ["del nombre d'hipoteques", "de l'import d'hipoteques (Milers €)"];
    columnes([1, 1], () => H.forEach((h, i) => grafic(linies(m, [h], `Evolució mensual ${T[i]}`, h, 'Data'))), () => H.forEach((h, i) => grafic(barres(y, [h], `Evolució anual ${T[i]}`, h, 2005))));
  },
};
