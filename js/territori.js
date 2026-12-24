// Indicadors d'un territori català: producció, compravendes, preus, superfície i lloguer. Els comparteixen Catalunya, les províncies
// i els àmbits, les comarques, els municipis i els districtes; NIVELLS diu què canvia de l'un a l'altre.
import { anual, ANY_INICI_PANTALLA as INICI, categoriesDe, cols, desglossament, DESGLOSSAMENTS, indicador, mensualComparable, preusAnuals, quotesAny, TIPOLOGIES, TIP_CURT, topAnual, trimestral, vistaAny, vistaTrim } from './calcul.js';
import { DAURAT, TERRACOTA, VERD } from './colors.js';
import { DT } from './dades.js';
import { arrod, es, esNum, nomNatural } from './format.js';
import { arees, barres, barres100, barresApilades, grafic, linies, pestanyes } from './grafics.js';
import { blocTaules } from './taules.js';
import { metrica, targetes } from './targetes.js';
import { anyLinia, columnes, nota, regio, segments, subtitol } from './ui.js';

const TERR = { q: DT.terr, y: DT.terr_y, m: DT.monthly }, MUN = { q: DT.mun, y: DT.mun_y }, DIS = { q: DT.dis, y: DT.dis_y };
/* f: fonts de dades; a: com es diu el lloc als títols; hpo: qualificacions d'HPO («tot»: per promotor i trimestre; «anual»: només el total de
   l'any); mensual: iniciats i acabats de l'any obert amb la sèrie mensual; tip: primer trimestre dels gràfics per tipologia. */
export const NIVELLS = {
  catalunya: { f: TERR, a: () => 'a Catalunya', hpo: 'tot', tip: '2013T1' },
  provincia: { f: TERR, a: g => `a ${g}`, hpo: 'anual', mensual: true, tip: '2013T1' },
  ambit: { f: TERR, a: g => `a l'àmbit: ${g}`, tip: '2013T1' },
  comarca: { f: TERR, a: g => `a la comarca: ${g}`, hpo: 'anual', mensual: true, tip: '2011T1' },
  municipi: { f: MUN, a: g => `a ${nomNatural(g)}`, hpo: 'anual', tip: '2011T1' },
  districte: { f: DIS, a: g => `a ${g}`, tip: '2011T1' },
};
export const VENDA = ['Producció', 'Compravendes', 'Preus', 'Superfície'], LLOGUER = 'Contractes nous i rendes';
/** Els quatre indicadors del mercat de l'habitatge, el lloguer i una tercera columna pròpia de cada nivell. */
export const nav = (titol, ...opcions) => [["Mercat de l'habitatge", VENDA.map(v => [v, v])], ['Mercat de lloguer', [[LLOGUER, LLOGUER]]], [titol, opcions.map(o => [o, o])]];

const taula2 = (f, prefixos, geo, noms, ini) => [trimestral(f.q, cols(prefixos, geo), noms, ini), anual(f.y, cols(prefixos, geo), noms, ini, topAnual(prefixos[0] + geo, f.y, f.q))];
const xifra = (titol, y, q, any, c, op = {}) => metrica(titol, indicador(y, q, any, c, 'level', { ...op, mensual: false }), indicador(y, q, any, c, 'var', op));
const bloc = (clau, q, y, fitxer, { iniY = 2014, excel = 2014, dec = 0 } = {}) => blocTaules(clau, [{ vista: vistaTrim(q, INICI, dec), excel: vistaTrim(q, excel, dec), fitxer: `${fitxer}.xlsx` },
  { vista: vistaAny(y, iniY, dec), excel: vistaAny(y, excel, dec), fitxer: `${fitxer}_anual.xlsx` }]);

/* ---- Producció ------------------------------------------------------------------------------------------------------------- */
const TRAMS = [['50', 'fins a 50m2'], ['5175', 'entre 51m2 i 75 m2'], ['76100', 'entre 76m2 i 100m2'], ['101125', 'entre 101m2 i 125m2'], ['126150', 'entre 126m2 i 150m2'], ['150', 'de més de 150m2']];
/** Taula trimestral, o null si el territori no té aquestes sèries. */
const siHiSon = (f, crus, noms, ini) => (crus.every(c => f.q.te(c)) ? trimestral(f.q, crus, noms, ini) : null);
function area(t, titol, eix, trim, colors) {
  t = t && t.ambDada();      // un trimestre sense dades es pintaria com un 0
  const p = t && t.desde(trim);
  if (p && p.cols.some(c => p.col(c).some(v => v > 0))) grafic(arees(t, t.cols, titol, eix, trim, colors));
}
function perTipologia(n, geo, q, prefix) {
  const eix = prefix === 'iniviv' ? 'Habitatges iniciats' : 'Habitatges acabats', noms = ['Plurifamiliars (en bloc)', 'Unifamiliars adossats', 'Unifamiliars aïllats'];
  area(q.sel([`${eix} unifamiliars`, `${eix} plurifamiliars`]), `${eix} per tipologia`, eix, n.tip);
  // El bloc ja és el plurifamiliar: no se sumen les dues sèries.
  const detall = siHiSon(n.f, ['block', 'detach', 'iso'].map(c => `${prefix}_${c}_${geo}`), noms, Number(n.tip.slice(0, 4)));
  area(detall && detall.ambDada(), `${eix} en bloc, adossats i aïllats`, eix, n.tip, [VERD, DAURAT, TERRACOTA]);
}
function perSuperficie(n, geo, q, tipus) {
  const grup = tipus === 'pluri' ? 'plurifamiliars' : 'unifamiliars', noms = TRAMS.map(t => `${tipus === 'pluri' ? 'Plurifamiliar' : 'Unifamiliar'} ${t[1]}`);
  const taula = (prefix, ini) => siHiSon(n.f, TRAMS.map(t => `${prefix}_${tipus}_${t[0]}m2_${geo}`), noms, ini), titol = x => `Habitatges ${x} ${grup} per superfície construïda`;
  area(taula('iniviv', 2008), titol('iniciats'), 'Habitatges iniciats', '2014T1');
  let ac = taula('finviv', 2014);
  if (!ac) return;
  ac = ac.ambDada();
  // El 4T 2025 dels plurifamiliars porta les columnes desplaçades a la font i els trams no sumen el total: no es dibuixa.
  if (tipus === 'pluri') ac = ac.files((p, i) => p !== '2025T4' || noms.reduce((s, c) => s + ac.col(c)[i], 0) === q.val(`Habitatges acabats ${grup}`, p));
  area(ac, titol('acabats'), 'Habitatges acabats', '2014T1');
}
export function produccio(nivell, geo, any) {
  const n = NIVELLS[nivell], dis = nivell === 'districte', ini = dis ? 2011 : 2008, U = "Nombre d'habitatges";
  const I = 'Habitatges iniciats', F = 'Habitatges acabats', bloc3 = p => [p, `${p} unifamiliars`, `${p} plurifamiliars`], HPO = ["Qualificacions provisionals d'HPO", "Qualificacions definitives d'HPO"];
  const pub = h => `${h} (Promotor públic)`, priv = h => `${h} (Promotor privat)`, viv = p => [`${p}_`, `${p}_uni_`, `${p}_pluri_`], fi = topAnual(`iniviv_${geo}`, n.f.y, n.f.q);
  let crus = cols([...viv('iniviv'), ...viv('finviv')], geo), noms = [...bloc3(I), ...bloc3(F)], crusY, nomsY;
  if (n.hpo === 'tot') { crus = [...crus, ...cols(['calprov_', 'calprovpub_', 'calprovpriv_', 'caldef_', 'caldefpub_', 'caldefpriv_'], 'Cataluña')]; noms = [...noms, ...HPO.flatMap(h => [h, pub(h), priv(h)])]; }
  [crusY, nomsY] = n.hpo === 'anual' ? [cols([...viv('iniviv'), 'calprovgene_', ...viv('finviv'), 'caldefgene_'], geo), [...bloc3(I), HPO[0], ...bloc3(F), HPO[1]]] : [crus, noms];
  const q = trimestral(n.f.q, crus, noms, ini), y = anual(n.f.y, crusY, nomsY, ini, fi), m = n.mensual ? mensualComparable(n.f.m, cols(['iniviv_', 'finviv_'], geo), [I, F], ini) : null;
  subtitol(`Producció d'habitatges ${n.a(geo)}`); anyLinia(`ANY ${any}`);
  targetes(null, () => {
    for (const c of [I, F]) {
      if (m) xifra(c, y, m, any, c, { mensual: true, alt: q, perCobertura: true }); else xifra(c, y, q, any, c);
      xifra(`${c} plurifamiliars`, y, q, any, `${c} plurifamiliars`); xifra(`${c} unifamiliars`, y, q, any, `${c} unifamiliars`);
    }
    if (n.hpo === 'tot') HPO.flatMap(h => [h, pub(h), priv(h)]).forEach(c => xifra(c, y, q, any, c));
  });
  bloc('prod', q, y, `Producció_${geo}`, { excel: dis ? 2014 : 2008 });
  pestanyes('prod', [
    ['Evolució', () => grafic(linies(q, [I, F], "Evolució trimestral de la producció d'habitatges", U)), () => grafic(barres(y, [I, F], "Evolució anual de la producció d'habitatges", U, 2005))],
    ...(n.hpo === 'tot' ? [['Qualificacions HPO', ...HPO.map((h, i) => () => grafic(barresApilades(y, [pub(h), priv(h)], `Qualificacions ${['provisionals', 'definitives'][i]} de protecció oficial segons tipus de promotor`, U, 2014)))]] : []),
    ['Per tipologia', ...[[I, 'iniviv'], [F, 'finviv']].map(([c, p]) => () => (dis ? grafic(arees(q, [`${c} unifamiliars`, `${c} plurifamiliars`], `${c} per tipologia`, c, n.tip)) : perTipologia(n, geo, q, p)))],
    ...(dis ? [] : [['Per superfície', () => perSuperficie(n, geo, q, 'pluri'), () => perSuperficie(n, geo, q, 'uni')]]),
  ]);
}

/* ---- Compravendes, preus i superfície ----------------------------------------------------------------------------------------- */
const S = "d'habitatge de segona mà", N = "d'habitatge nou";
/** Als districtes els gràfics comencen el 2017. */
const talla = (nivell, q) => (nivell === 'districte' ? q.files((_, i) => i >= 12) : q);
export function compravendes(nivell, geo, any) {
  const n = NIVELLS[nivell], noms = ["Compravendes d'habitatge total", `Compravendes ${S}`, `Compravendes ${N}`], [q, y] = taula2(n.f, ['trvivt_', 'trvivs_', 'trvivn_'], geo, noms, 2014), U = 'Nombre de compravendes';
  const cat = nivell === 'catalunya', dis = nivell === 'districte';
  subtitol(`Compravendes d'${cat ? 'habitatges' : 'habitatge'} ${n.a(geo)}`); anyLinia(`ANY ${any}`);
  targetes(null, () => noms.forEach(c => xifra(c, y, q, any, c)));
  bloc('compra', q, y, `Compravendes_${geo}`, dis ? { iniY: 2017, excel: 2017 } : {});
  const tipologia = () => columnes([1, 1], () => grafic(linies(talla(nivell, q), noms, "Evolució trimestral de les compravendes d'habitatge per tipologia", U)), () => {
    const t = "Evolució anual de les compravendes d'habitatge per tipologia"; grafic(cat ? barresApilades(y, noms.slice(1), t, U, 2014) : barres(y, noms, t, U, dis ? 2017 : 2005));
  });
  if (cat || nivell === 'provincia') {
    regio('pestanyes-grafics', () => { if (segments('apartat', ['Tipologia', 'Característiques'], { etiqueta: 'Apartat', centrat: true }) === 'Tipologia') tipologia(); else perAdquirent(geo, geo, any, geo); });
  } else tipologia();
  if (nivell === 'municipi' && geo === 'Barcelona') perAdquirent('Barcelona ciutat', 'Barcelona', any, 'Barcelona_ciutat');
}

export function preus(nivell, geo, any) {
  const n = NIVELLS[nivell], noms = ["Preu d'habitatge total", `Preu ${S}`, `Preu ${N}`], mun = nivell === 'municipi';
  let [q, y] = taula2(n.f, ['prvivt_', 'prvivs_', 'prvivn_'], geo, noms, 2014);
  if (mun) { q = q.zerosBuits(); y = preusAnuals(n.f.y, n.f.q, geo, noms, 2014); }
  subtitol(nivell === 'catalunya' ? 'Preus per m² construït' : `Preus per m² ${nivell === 'districte' ? 'construïts' : 'construït'} d'habitatge ${n.a(geo)}`); anyLinia(`ANY ${any}`);
  targetes(null, () => noms.forEach(c => xifra(`${c} (€/m²${mun ? ' construït' : ''})`, y, q, any, c)));
  mitjanes(nivell, geo, q, y, 'Preus', "dels preus per m² construït per tipologia d'habitatge", '€/m² construït');
}
export function superficie(nivell, geo, any) {
  const n = NIVELLS[nivell], noms = ['Superfície mitjana total', `Superfície mitjana ${S}`, `Superfície mitjana ${N}`], [q, y] = taula2(n.f, ['supert_', 'supers_', 'supern_'], geo, noms, 2014), cat = nivell === 'catalunya';
  subtitol(cat ? 'Superfície en m² construïts' : `Superfície en m² construïts d'habitatge ${n.a(geo)}`); anyLinia(`ANY ${any}`);
  targetes(null, () => ['Superfície mitjana', "Superfície d'habitatges de segona mà", "Superfície d'habitatges nous"].forEach((t, i) => xifra(`${t} (m²)`, y, q, any, noms[i])));
  mitjanes(nivell, geo, q, y, 'Superfície', `de la superfície mitjana ${nivell === 'ambit' ? 'en m² construïts ' : ''}per tipologia d'habitatge`, cat ? 'm² construïts' : 'm² construït');
}
function mitjanes(nivell, geo, q, y, ind, que, unitat) {
  const dis = nivell === 'districte', zerosFora = dis || nivell === 'municipi';
  bloc(ind === 'Preus' ? 'preus' : 'superficie', q, y, `${ind}_${geo}`, { dec: 1, ...(dis ? { iniY: 2017, excel: 2017 } : {}) });
  columnes([1, 1], () => grafic(linies(talla(nivell, q), q.cols, `Evolució trimestral ${que}`, unitat, 'Trimestre', { zerosFora })),
    () => grafic(barres(y, y.cols, `Evolució anual ${que}`, unitat, dis ? 2017 : nivell === 'catalunya' ? 2014 : 2005)));
}

/* ---- Lloguer ------------------------------------------------------------------------------------------------------------------ */
export function lloguer(nivell, geo, any) {
  const n = NIVELLS[nivell], C = 'Nombre de contractes de lloguer', R = 'Rendes mitjanes de lloguer', [q, y] = taula2(n.f, ['trvivalq_', 'pmvivalq_'], geo, [C, R], 2014), cat = nivell === 'catalunya';
  subtitol(cat ? 'Mercat de lloguer' : `Mercat de lloguer ${n.a(geo)}`); anyLinia(`ANY ${any}`);
  targetes(null, () => { xifra(C, y, q, any, C); xifra(`${R} (€/mes)`, y, q, any, R); });
  bloc('lloguer', q, y, `Lloguer_${geo}`);
  const on = cat ? ' a Catalunya' : '', rendes = `de les rendes mitjanes de lloguer${on}`, U = cat ? C : 'Nombre de contractes', zerosFora = nivell === 'municipi' || nivell === 'districte';
  const contractes = `${['catalunya', 'provincia', 'ambit'].includes(nivell) ? "dels contractes registrats d'habitatges en lloguer" : 'del nombre de contractes de lloguer'}${on}`;
  columnes([1, 1], () => { grafic(linies(q, [R], `Evolució trimestral ${rendes}`, '€/mes', 'Trimestre', { zerosFora })); grafic(linies(q, [C], `Evolució trimestral ${contractes}`, U)); },
    () => { grafic(barres(y, [R], `Evolució anual ${rendes}`, '€/mes', 2005)); grafic(barres(y, [C], `Evolució anual ${contractes}`, U, 2005)); });
}

/* ---- Compravendes segons l'adquirent i la superfície ----------------------------------------------------------------------------- */
export const CODI_TIP = { null: 'total', n: 'nou', s: 'segona_ma' };
/** Eix i text emergent en percentatge. */
export const enPercentatge = f => { Object.assign(f.layout.yaxis, { tickformat: '.0f', ticksuffix: ' %' }); f.data.forEach(d => { d.hovertemplate = '%{x}: %{y:.1f} %'; }); return f; };
export const triaTipologia = clau => { const nom = segments(clau, TIPOLOGIES.map(t => t[0]), { etiqueta: 'Tipologia', centrat: true }); return TIPOLOGIES.find(t => t[0] === nom)[1]; };
/** geo: nom del territori a les sèries; nom: el que es mostra. */
function perAdquirent(geo, nom, any, sufix) {
  subtitol(`Compravendes segons l'adquirent i la superfície a ${nom}`);
  regio('', () => {
    const tip = triaTipologia('tipologia');
    for (const d of DESGLOSSAMENTS) {
      const [q, y] = desglossament(geo, tip, d), cats = categoriesDe(d), pct = cats.map(c => `% ${c}`), r = quotesAny(q, any, cats);
      targetes([{ total: [d.titol[0] + d.titol.slice(1).toLowerCase(), ''], parts: cats.map(c => [c, c]), barres: 'percentatge' }], () => cats.forEach(c => {
        const x = r && r.cats[c]; if (!x) { metrica(c, NaN); return; }
        metrica(`${c} (${es(Math.trunc(x.nombre))})`, x.pct, esNum(x.dpp) ? arrod(x.dpp, 1) + 0 : null, { dec: 1, suf: ' %', sufDelta: ' p.p.', color: 'off' });
      }));
      nota(r && r.trimestres < 4 ? `${any}: dades dels ${r.trimestres} primers trimestres, comparades amb el mateix període de ${any - 1}. Entre parèntesis, el nombre de compravendes.`
        : "Entre parèntesis, el nombre de compravendes. La variació és en punts percentuals respecte de l'any anterior.");
      const f = `Compravendes_${d.clau}_${CODI_TIP[tip]}_${sufix}`, v = (g, t, ini) => Object.assign(g(t, ini), { excelDecimals: true });
      blocTaules(d.clau, [{ vista: v(vistaTrim, q, INICI), excel: v(vistaTrim, q, 2014), fitxer: `${f}.xlsx`, un: pct }, { vista: v(vistaAny, y, 2014), fitxer: `${f}_anual.xlsx`, un: pct }]);
      columnes([1, 1], () => grafic(barres100(y, pct, `Distribució anual segons la ${d.tema} · ${TIP_CURT(tip)}`, 2014)),
        () => grafic(enPercentatge(linies(q, d.linia.map(c => `% ${c}`), `${d.titolLinia} · ${TIP_CURT(tip)}`, '% de compravendes'))));
    }
  });
}

export const INDICADORS = { Producció: produccio, Compravendes: compravendes, Preus: preus, Superfície: superficie, [LLOGUER]: lloguer };
