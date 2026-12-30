// Indicadors territorials · Espanya: sector residencial, indicadors econòmics i fitxa de cada província.
import { anual, anyMax, anysPerTriar, ANY_INICI_PANTALLA as INICI, cols, indicador, mensual, mensualComparable, topAnual, trimestral, vistaAny, vistaMes, vistaTrim } from '../calcul.js';
import { carrega, base, DT, json } from '../dades.js';
import { FONTS } from '../fonts.js';
import { arrod, esNum, MESOS_CURTS, norma } from '../format.js';
import { barres, barresApilades, barresMensuals100, grafic, linies, pestanyes } from '../grafics.js';
import { fitxaProvincia } from '../provincia.js';
import { estrangers, nacionalitats } from '../registradors.js';
import { Taula } from '../taula.js';
import { blocTaules } from '../taules.js';
import { metrica, PANELLS, SOL, targetes } from '../targetes.js';
import { anyLinia, anyStepper, barraSeleccio, columnes, desplegable, font, html, info, llegeix, regio, segments, subtitol, triaIndicador } from '../ui.js';

const opcions = (...l) => l.map(x => [x, x]);
const NAV = [['Sector residencial', opcions('Producció', 'Compravendes', 'Preus', 'Sòl')],
  ['Indicadors econòmics', opcions('Índex de Preus al Consum (IPC)', 'Consum de ciment', "Tipus d'interès", 'Mercat hipotecari')]];
const REF = { Producció: 'iniviv_Nacional', Compravendes: 'trvivnes', Preus: 'prvivlfom_Nacional', Sòl: 'trsolfom_Nacional', 'Índex de Preus al Consum (IPC)': 'IPC_Nacional_x', 'Consum de ciment': 'cons_ciment_Espanya',
  "Tipus d'interès": 'Euribor_3m', 'Mercat hipotecari': 'hipon_Nacional' };
const TERR = { q: DT.terr, m: DT.monthly, y: DT.terr_y };
const noms = () => Object.values(base.noms_provincies).sort((a, b) => (norma(a) < norma(b) ? -1 : 1));
const de = (crus, n, ini) => [trimestral(DT.terr, crus, n, ini), anual(DT.terr_y, crus, n, ini, topAnual(crus[0]))];
const pbs = { dec: 2, sufDelta: ' p.b.' };

export default {
  titol: 'Espanya',
  async prepara() {
    await carrega.espanya();
    if (llegeix('ind', Object.keys(REF)) === 'Compravendes' && llegeix('terr', ['Espanya', ...noms()]) === 'Espanya') await Promise.all([carrega.registradors(), json('geo/ccaa.json')]);
  },
  pinta() {
    let terr, ind, any;
    barraSeleccio(() => {
      terr = desplegable('terr', ['Espanya', ...noms()], { etiqueta: 'Territori', lupa: true });
      if (terr === 'Espanya') {
        ind = triaIndicador('ind', NAV);
        any = anyStepper('any', ...anysPerTriar(REF[ind], { ...TERR, inici: ind === 'Compravendes' ? 2008 : 2018 }));
      } else {
        html('Fitxa completa de la província', 'nav-fix');
        any = anyStepper('any_prov', ...anysPerTriar('iniviv_Nacional', { ...TERR, inici: 2009, nomesTancats: true }));
      }
    });
    if (terr !== 'Espanya') { fitxaProvincia(any, terr); font(FONTS.Espanya.Províncies); return; }
    VISTES[ind](any);
    if (ind !== 'Compravendes') font(FONTS.Espanya[ind]);
  },
};

const VISTES = {
  Producció(any) {
    const HPO = ["Qualificacions provisionals d'HPO", "Qualificacions definitives d'HPO"], pub = h => `${h} (Promotor públic)`, priv = h => `${h} (Promotor privat)`;
    const n = ['Habitatges iniciats', 'Habitatges acabats', ...HPO.flatMap(h => [h, pub(h), priv(h)])], c2 = cols(['iniviv_', 'finviv_'], 'Nacional');
    const m = mensualComparable(DT.monthly, c2, n.slice(0, 2), 2008), [q, y] = de([...c2, ...cols(['calprov_', 'calprovpub_', 'calprovpriv_', 'caldef_', 'caldefpub_', 'caldefpriv_'], 'Espanya')], n, 2008);
    subtitol("Producció d'habitatges a Espanya"); anyLinia(`ANY ${any}`);
    targetes(null, () => {
      n.slice(0, 2).forEach(c => metrica(c, indicador(y, m, any, c, 'level', { alt: q }), indicador(y, m, any, c, 'var', { mensual: true, alt: q })));
      [...HPO, ...HPO.flatMap(h => [pub(h), priv(h)])].forEach(c => metrica(c, indicador(y, q, any, c, 'level'), indicador(y, q, any, c, 'var')));
    });
    blocTaules('prod', [{ vista: vistaTrim(q, INICI), excel: vistaTrim(q, 2008), fitxer: 'Producció_Espanya.xlsx' }, { vista: vistaAny(y, 2014), excel: vistaAny(y, 2008), fitxer: 'Producció_Espanya_anual.xlsx' }]);
    const U = "Nombre d'habitatges";
    pestanyes('prod', [
      ['Evolució', () => grafic(linies(q, n.slice(0, 2), "Evolució trimestral de la producció d'habitatges", U)), () => grafic(barres(y, n.slice(0, 2), "Evolució anual de la producció d'habitatges", U, 2005))],
      ['Qualificacions HPO', ...HPO.map((h, i) => () => grafic(barresApilades(y, [pub(h), priv(h)], `Qualificacions ${['provisionals', 'definitives'][i]} de protecció oficial segons tipus de promotor`, U, 2014)))],
    ]);
  },

  Compravendes(any) {
    const S = "Compravendes d'habitatge de segona mà", N = "Compravendes d'habitatge nou", T = "Compravendes d'habitatge total", crus = ['trvivses', 'trvivnes'];
    const ambTotal = t => t.posa(T, t.col(S).map((v, i) => v + t.col(N)[i])).sel([T, S, N]);
    const m = ambTotal(mensualComparable(DT.monthly, crus, [S, N], 2008)), q = ambTotal(trimestral(DT.terr, crus, [S, N], 2008)), y = ambTotal(anual(DT.terr_y, crus, [S, N], 2008, topAnual('trvivnes')));
    subtitol("Compravendes d'habitatges a Espanya"); anyLinia(`ANY ${any}`);
    targetes(null, () => [T, S, N].forEach(c => metrica(c, indicador(y, m, any, c, 'level'), indicador(y, m, any, c, 'var', { mensual: true }))));
    blocTaules('compra', [{ vista: vistaTrim(q, INICI), excel: vistaTrim(q, 2008), fitxer: 'Compravendes_Espanya.xlsx' }, { vista: vistaAny(y, 2014), excel: vistaAny(y, 2008), fitxer: 'Compravendes_Espanya_anual.xlsx' }]);
    regio('pestanyes-grafics', () => {
      const a = segments('apartat', ['Tipologia', 'Estrangers', 'Nacionalitats', 'Històric'], { etiqueta: 'Apartat', centrat: true });
      if (a === 'Tipologia') {
        columnes([1, 1], () => grafic(linies(q, q.cols, "Evolució trimestral de les compravendes d'habitatge per tipologia d'habitatge", 'Nombre de compravendes')),
          () => grafic(barresApilades(y, [S, N], "Evolució anual de les compravendes d'habitatge per tipologia d'habitatge", 'Nombre de compravendes', 2008)));
      } else if (a === 'Estrangers') estrangers(any); else nacionalitats(any, a === 'Històric');
      // Amb una pestanya de registradors oberta, la font dels gràfics no és la de les targetes i taules de dalt.
      font(FONTS.Espanya.Compravendes + (a === 'Tipologia' ? '' : ' (compravendes); Col·legi de Registradors (compra estrangera)'));
    });
  },

  Preus(any) {
    const L = "Preu de l'habitatge lliure", LN = "Preu de l'habitatge lliure nou";
    let [q, y] = de(['prvivlfom_Nacional', 'prvivlnfom_Nacional'], [L, LN], 2008);
    subtitol("Valor tasat mitjà d'habitatge lliure €/m² (MIVAU)"); anyLinia(`ANY ${any}`);
    targetes(null, () => { metrica(`${L} (€/m²)`, indicador(y, q, any, L, 'level')); metrica(`${LN} (€/m²)`, indicador(y, q, any, LN, 'level')); });
    const taules = (f, zeros = false) => [{ vista: vistaTrim(q, INICI, 1, { zeros }), excel: vistaTrim(q, 2008, 1, { zeros }), fitxer: `${f}.xlsx` }, { vista: vistaAny(y, 2014, 1), excel: vistaAny(y, 2008, 1), fitxer: `${f}_anual.xlsx` }];
    const parella = (t1, t2, u, ini) => columnes([1, 1], () => grafic(linies(q, q.cols, t1, u)), () => grafic(barres(y, q.cols, t2, u, ini)));
    blocTaules('preus', taules('Preus_Espanya'));
    parella("Preus per m² de taxació per tipologia d'habitatge", "Preus per m² de taxació per tipologia d'habitatge", '€/m²', 2010);
    const P = ["Preu d'habitatge total", "Preu d'habitatge de segona mà", "Preu d'habitatge nou"];
    [q, y] = de(['ipves', 'ipvses', 'ipvnes'], P, 2008);
    subtitol("Variacions anuals de l'índex del preu de l'habitatge (INE)"); anyLinia(`ANY ${any}`);
    targetes(null, () => P.forEach((c, i) => { metrica(`${c} (var. anual)`, arrod(indicador(y, q, any, c, 'level'), i === 2 ? 1 : 2), null, { dec: null, suf: ' %' }); }));
    blocTaules('index', taules('Index_preus_INE_Espanya', true), { variacio: false });
    parella("Índex trimestral de preus per tipologia d'habitatge (variació anual %)", "Índex anual de preus per tipologia d'habitatge (variació anual %)", '%', 2007);
  },

  Sòl(any) {
    const N = 'fom_Nacional', moviment = SOL.OPERACIONS.flatMap(([pre, nom, curt]) => [[pre + N, nom], ...SOL.COMPRADORS.map(([c, t]) => [pre + c + N, `${curt}: ${t.toLowerCase()}`])]);
    const perMida = SOL.MIDES.map(m => `Transaccions: ${m[1]}`), preuMida = SOL.MIDES.map(m => `Preu: ${m[1]}`);
    const taula = s => de(s.map(x => x[0]), s.map(x => x[1]), 2008);
    const [q, y] = taula([...moviment, ...SOL.MIDES.map((m, i) => [`trsol${m[0]}${N}`, perMida[i]])]), [qp, yp] = taula([[`prsol${N}`, SOL.PREU], ...SOL.MIDES.map((m, i) => [`prsol${m[0]}${N}`, preuMida[i]])]);
    subtitol('Sòl a Espanya'); anyLinia(`ANY ${any}`);
    targetes(PANELLS.sol, () => [[y, q, moviment.map(x => x[1])], [yp, qp, qp.cols]].forEach(([a, t, cs]) => cs.forEach(c => metrica(c, indicador(a, t, any, c, 'level'), indicador(a, t, any, c, 'var')))));
    const taules = (a, t, f) => [{ vista: vistaTrim(t, INICI), excel: vistaTrim(t, 2008), fitxer: `${f}_Espanya.xlsx` }, { vista: vistaAny(a, 2014), excel: vistaAny(a, 2008), fitxer: `${f}_Espanya_anual.xlsx` }];
    blocTaules('sol', taules(y, q, 'Sòl'));
    subtitol('Preu mitjà del sòl (€/m²)'); anyLinia(`ANY ${any}`);
    blocTaules('preu_sol', taules(yp, qp, 'Preu sòl'));
    const compradors = SOL.COMPRADORS.map(c => c[1]), trams = SOL.MIDES.map(m => m[2]), [tr, valor, sup] = SOL.OPERACIONS;
    const curt = (t, cs, n) => t.sel(cs).noms(n), per = (t, [, nom, c], total = false) => curt(t, [...(total ? [nom] : []), ...compradors.map(x => `${c}: ${x.toLowerCase()}`)], [...(total ? ['Total'] : []), ...compradors]);
    const g = (f, t, ...a) => () => grafic(f(t, t.cols, ...a));
    pestanyes('sol', [
      ['Transaccions', g(linies, per(q, tr, true), 'Evolució trimestral de les transaccions de sòl', 'Nombre de transaccions'),
        g(barresApilades, per(y, tr), 'Evolució anual de les transaccions de sòl per tipus de comprador', 'Nombre de transaccions', 2008)],
      ['Preu', g(linies, curt(qp, [SOL.PREU], ['Preu mitjà del sòl']), 'Evolució trimestral del preu mitjà del sòl', '€/m²'),
        g(barres, curt(yp, [SOL.PREU], ['Preu mitjà del sòl']), 'Evolució anual del preu mitjà del sòl', '€/m²', 2008)],
      ['Valor i superfície', g(barresApilades, per(y, valor), 'Evolució anual del valor de les transaccions de sòl per tipus de comprador', 'Milers €', 2008),
        g(barresApilades, per(y, sup), 'Evolució anual de la superfície de sòl transmesa per tipus de comprador', 'Milers m²', 2008)],
      ['Mida del municipi', g(barresApilades, curt(y, perMida, trams), 'Evolució anual de les transaccions de sòl per mida del municipi', 'Nombre de transaccions', 2008),
        g(linies, curt(yp, preuMida, trams), 'Evolució anual del preu mitjà del sòl per mida del municipi', '€/m²', 'Any')],
    ]);
  },

  'Índex de Preus al Consum (IPC)'(any) {
    const I = 'Inflació', S = 'Inflació subjacent', G = 'Índex de Garantia de Competitivitat (IGC)', R = "Índex de Referència d'Actualització de Rendes (IRAV)", B = 'IPC (Base 2025)';
    const m0 = mensual(DT.monthly, ['IPC_Nacional_x', 'IPC_subyacente', 'IGC_Nacional', 'IRAV_Nacional'], [B, 's', 'g', 'r'], 2002);
    const m = Taula.de(m0.idx, 'Fecha', { [B]: m0.col(B), [I]: m0.col(B).map((v, i, l) => (i >= 12 ? (v / l[i - 12] - 1) * 100 : NaN)), [S]: m0.col('s'), [G]: m0.col('g'), [R]: m0.col('r') });
    const y0 = anual(DT.terr_y, ['IPC_Nacional_x', 'IPC_subyacente', 'IGC_Nacional'], [B, 's', 'g'], 2002, topAnual('IPC_Nacional_x'));
    const y = Taula.de(y0.idx, 'Any', { [B]: y0.col(B), [I]: y0.sel([B]).variacio().col(B), [S]: y0.col('s'), [G]: y0.col('g') });
    subtitol('Índex de Preus al Consum (IPC)'); anyLinia(`ANY ${any}`);
    targetes(PANELLS.ipc, () => {
      if (any === anyMax() || !y.idx.includes(String(any))) { // últim valor publicat de cada sèrie
        // També l'any triat que encara no té dada anual (p. ex. el 2026 amb l'any límit ja al 2027): només els seus mesos.
        const u = m.files(d => d.startsWith(`${any}-`));
        [[I, 'Inflació (var. anual)', 1], [S, 'Inflació subjacent (var. anual)', 1], [G, 'Índex de Garantia de Competitivitat (var. anual)', 1], [R, "Índex de Referència d'Actualització de Rendes", 2]].forEach(([c, t, d]) => {
          const i = u.col(c).findLastIndex(esNum); metrica(t, i < 0 ? NaN : arrod(u.col(c)[i], d), null, { dec: null, suf: '%', periode: i < 0 ? null : MESOS_CURTS[Number(u.idx[i].slice(5, 7)) - 1] });
        });
      } else [[I, 'Inflació'], [S, 'Inflació subjacent'], [G, 'Índex de Garantia de Competitivitat']].forEach(([c, t]) => metrica(`${t} (var. anual mitjana)`, arrod(y.val(c, any), 1), null, { dec: null, suf: '%' }));
    });
    let mesos = m.files(d => d.startsWith(`${any}-`)); if (!mesos.col(R).some(esNum)) mesos = mesos.treu([R]);
    blocTaules('ipc', [{ vista: vistaMes(mesos, any), fitxer: `Índex de Preus al Consum (IPC)_Espanya_${any}.xlsx` }, { vista: vistaAny(y, 2008, 1), fitxer: 'Índex de Preus al Consum (IPC)_Espanya_anual.xlsx' }]);
    grafic(linies(m.desde('2015-01-01'), [I, S, G, R], "Evolució mensual de la inflació, l'IGC i l'IRAV", '%', 'Any'));
  },

  'Consum de ciment'(any) {
    const C = 'Consum de ciment', c = ['cons_ciment_Espanya'], milers = t => t.mapa(v => v / 1000);
    const m = mensualComparable(DT.monthly, c, [C], 2008), q = milers(trimestral(DT.terr, c, [C], 2008).completes()), y = milers(anual(DT.terr_y, c, [C], 2008, topAnual(c[0])).completes());
    subtitol('Consum de ciment'); anyLinia(`ANY ${any}`);
    targetes(null, () => metrica(`${C} (Milers de tones)`, indicador(y, milers(m), any, C, 'level', { alt: q }), indicador(y, m, any, C, 'var', { mensual: true, alt: q })));
    blocTaules('ciment', [{ vista: vistaTrim(q, INICI, 1), excel: vistaTrim(q, 2012), fitxer: 'Consum de ciment_Espanya.xlsx' }, { vista: vistaAny(y, 2008, 1), fitxer: 'Consum de ciment_Espanya_anual.xlsx' }]);
    columnes([1, 1], () => grafic(linies(q, [C], 'Consum de ciment (Milers T.)', 'Milers de T.')), () => grafic(barres(y.variacio().completes(), [C], 'Variació anual del consum de ciment (%)', '%', 2012)));
  },

  "Tipus d'interès"(any) {
    const E = ['Euríbor a 1 mes', 'Euríbor a 3 mesos', 'Euríbor a 6 mesos', 'Euríbor a 1 any', "Tipus d'interès d'hipoteques"], c = ['Euribor_1m', 'Euribor_3m', 'Euribor_6m', 'Euribor_1y', 'tipo_hipo'];
    const m = mensual(DT.monthly, c, E, 2008), q = trimestral(DT.terr, c, E, 2008), y = anual(DT.terr_y, c, E, 2008, topAnual('Euribor_3m'));
    subtitol("Tipus d'interès i política monetària"); anyLinia(`ANY ${any}`);
    targetes(PANELLS.euribor, () => E.slice(1).forEach(k => metrica(`${k} (%)`, indicador(y, m, any, k, 'level', { alt: q }), indicador(y, m, any, k, 'diff', { mensual: true, alt: q }), pbs)));
    blocTaules('euribor', [{ vista: vistaMes(m.files(d => d.startsWith(`${any}-`)), any), fitxer: `Tipus d'interès_Espanya_${any}.xlsx` }, { vista: vistaAny(y, 2014, 1), fitxer: "Tipus d'interès_Espanya_anual.xlsx" }]);
    columnes([1, 1], () => grafic(linies(m, E.slice(1), "Evolució mensual dels tipus d'interès (%)", "Tipus d'interès (%)", 'Data')),
      () => grafic(barres(y, E.slice(3), "Evolució anual dels tipus d'interès (%)", "Tipus d'interès (%)", 2005)));
  },

  'Mercat hipotecari'(any) {
    regio('', () => {
      const a = segments('hipo', ["Nombre i import d'hipoteques", "Tipus d'interès", 'Tipus de constitució'], { etiqueta: 'Apartat', centrat: true });
      if (a === "Nombre i import d'hipoteques") hipoteques(any); else hipotequesIne(any, a === "Tipus d'interès");
    });
  },
};

function hipoteques(any) {
  const H = ["Nombre d'hipoteques", "Import d'hipoteques"], c = ['hipon_Nacional', 'hipoimp_Nacional'], m = mensual(DT.monthly, c, H, 2008), [q, y] = de(c, H, 2008);
  subtitol("Import i nombre d'hipoteques inscrites en els registres de propietat"); anyLinia(`ANY ${any}`);
  targetes(null, () => H.forEach((h, i) => metrica(h + (i ? " (Milers d'euros)" : ''), indicador(y, m, any, h, 'level', { alt: q }), indicador(y, m, any, h, 'var', { mensual: true, alt: q }))));
  blocTaules('hipoteques', [{ vista: vistaTrim(q, INICI), excel: vistaTrim(q, 2008), fitxer: 'Mercat hipotecari_Espanya.xlsx' }, { vista: vistaAny(y, 2009), excel: vistaAny(y, 2008), fitxer: 'Mercat hipotecari_Espanya_anual.xlsx' }]);
  const T = ["del nombre d'hipoteques", "de l'import d'hipoteques (Milers €)"];
  columnes([1, 1], () => H.forEach((h, i) => grafic(linies(m, [h], `Evolució mensual ${T[i]}`, h, 'Data'))), () => H.forEach((h, i) => grafic(barres(y, [h], `Evolució anual ${T[i]}`, h, 2005))));
}

/** Tipus d'interès i tipus de constitució de les hipoteques (INE). Només Espanya. */
function hipotequesIne(any, tipus) {
  const INI = 2009, noms = tipus ? ["Tipus d'interès total", "Tipus d'interès fix", "Tipus d'interès variable"] : ["Proporció d'hipoteques a tipus fix", "Proporció d'hipoteques a tipus variable"];
  const c = tipus ? ['tipototal_ine', 'tipofijo_ine', 'tipovariable_ine'] : ['tipofijoprop_ine', 'tipovariableprop_ine'], m = mensual(DT.monthly, c, noms, INI), [q, y] = de(c, noms, INI), dec = tipus ? 2 : 1;
  subtitol(tipus ? "Tipus d'interès de les hipoteques sobre habitatges (INE)" : "Tipus de constitució de les hipoteques: proporció del nombre d'hipoteques (INE)");
  targetes(tipus ? PANELLS.hipo_tipus : null, () => noms.forEach(n => {
    const v = indicador(y, m, any, n, 'level', { alt: q }), d = indicador(y, m, any, n, 'diff', { mensual: true, alt: q });
    metrica(n + (tipus ? ' (%)' : ''), v, tipus ? d : arrod(d / 100, 1), { dec, suf: tipus ? '' : '%', sufDelta: tipus ? ' p.b.' : ' p.p.' });
  }));
  const mesos = m.files(d => d.startsWith(`${any}-`)), fitxer = tipus ? 'Tipus_interes_hipoteques_INE_Espanya' : 'Proporcio_hipoteques_tipus_constitucio_INE_Espanya', format = tipus ? '0.00' : '0.0', taules = [];
  if (!mesos.buida) taules.push({ vista: vistaMes(mesos, any, dec), fitxer: `${fitxer}_${any}.xlsx`, format });
  else info(tipus ? `L'INE no publica el tipus d'interès de les hipoteques de l'any ${any}.` : `L'INE no publica la proporció d'hipoteques per tipus de constitució de l'any ${any}.`);
  taules.push({ vista: vistaAny(y, INI, dec), fitxer: `${fitxer}_anual.xlsx`, format });
  blocTaules(tipus ? 'hipo_tipus' : 'hipo_prop', taules);
  if (tipus) {
    const eix = f => { f.layout.yaxis.tickformat = '.1f'; return f; };
    columnes([1, 1], () => grafic(eix(linies(m, noms, "Evolució mensual dels tipus d'interès de les hipoteques (%)", "Tipus d'interès (%)", 'Data'))),
      () => grafic(eix(barres(y, noms, "Evolució anual dels tipus d'interès de les hipoteques (%)", "Tipus d'interès (%)", INI))));
  } else {
    columnes([1, 1], () => grafic(barresMensuals100(m, noms, "Proporció mensual del nombre d'hipoteques per tipus de constitució (%)", '%')), () => {
      const f = barresApilades(y, noms, "Proporció anual del nombre d'hipoteques per tipus de constitució (%)", '%', INI); Object.assign(f.layout.yaxis, { range: [0, 100], tickformat: '.0f' }); grafic(f);
    });
  }
}
