// Informe de mercat d'un municipi en PDF: es fa sencer al navegador, amb les mateixes dades que la web.
import { anual, anyEnCurs, anyTancat, indicador, preusAnuals, topAnual, trimestral, zeroEsDada } from './calcul.js';
import { BLAU, DAURAT, TERRACOTA, TEXT, TOTAL, VERD, VERD_MARCA } from './colors.js';
import { base, carrega, DT, json, teMunicipi } from './dades.js';
import { es, esNum, esSigne, fix } from './format.js';
import { guio } from './grafics.js';
import { CM, gArees, gBarres, gDoble, gDonut, gLinies, PAGINA, Pdf } from './pdf_motor.js';

const INI_TRIM = 2023, INI_ANY = 2014, INI = 2008, PROV = { 8: 'Barcelona', 17: 'Girona', 25: 'Lleida', 43: 'Tarragona' };
const I = 'Habitatges iniciats', F = 'Habitatges acabats', COMPRA = ["Compravendes d'habitatge total", "Compravendes d'habitatge de segona mà", "Compravendes d'habitatge nou"];
const PREU = ["Preu d'habitatge total", "Preu d'habitatge de segona mà", "Preu d'habitatge nou"], SUP = ['Superfície mitjana total', "Superfície mitjana d'habitatge de segona mà", "Superfície mitjana d'habitatge nou"];
const LLOG = ['Nombre de contractes de lloguer', 'Rendes mitjanes de lloguer'];
const n = v => (v === null || v === undefined ? NaN : Number(v)), cens = (v, suf = '', d = 1) => (esNum(n(v)) ? es(n(v), d) + suf : 'No disponible');
const segur = fn => { try { return fn(); } catch { return null; } };
/** [taula trimestral, taula anual] d'uns quants indicadors d'un territori. */
const parell = (q, y, geo, prefixos, noms) => { const c = prefixos.map(p => p + geo); return [trimestral(q, c, noms, INI), anual(y, c, noms, INI, topAnual(c[0], y, q))]; };
const preusDe = (q, y, geo) => [trimestral(q, ['prvivt_', 'prvivs_', 'prvivn_'].map(p => p + geo), PREU, INI).zerosBuits(), preusAnuals(y, q, geo, PREU, INI)];
/** Les taules d'un altre territori per comparar-les. */
/** «de la Selva», «d'Osona», «de l'Anoia»...: no sempre «del». */
const deComarca = c => (c === 'Osona' ? "d'" : ['Alt Camp', 'Alt Empordà', 'Alt Penedès', 'Alt Urgell', 'Alta Ribagorça', 'Anoia', 'Urgell'].includes(c) ? "de l'"
  : ['Cerdanya', 'Conca de Barberà', 'Garrotxa', 'Noguera', "Ribera d'Ebre", 'Segarra', 'Selva', 'Terra Alta', "Val d'Aran"].includes(c) ? 'de la ' : c === 'Garrigues' ? 'de les ' : 'del ') + c;
const taules = (q, y, geo) => ({ prod: parell(q, y, geo, ['iniviv_', 'finviv_'], [I, F]), compra: parell(q, y, geo, ['trvivt_', 'trvivs_', 'trvivn_'], COMPRA), preu: preusDe(q, y, geo), llog: parell(q, y, geo, ['trvivalq_', 'pmvivalq_'], LLOG) });

const TRAMS = [['50', 'fins a 50m2'], ['5175', 'entre 51m2 i 75 m2'], ['76100', 'entre 76m2 i 100m2'], ['101125', 'entre 101m2 i 125m2'], ['126150', 'entre 126m2 i 150m2'], ['150', 'de més de 150m2']];
const IDESCAT = [['afi_agr', 'Afiliats a la Seguretat Social – Agricultura'], ['afi_con', 'Afiliats a la Seguretat Social – Construcció'], ['afi_ind', 'Afiliats a la Seguretat Social – Indústria'],
  ['afi_ser', 'Afiliats a la Seguretat Social – Serveis'], ['afi_tot', 'Afiliats a la Seguretat Social – Total'], ['atur', 'Atur registrat – Total'], ['activa', 'Població activa'], ['ocupada', 'Població ocupada'],
  ['desocupada', 'Població desocupada'], ['inactiva', 'Població inactiva'], ['irpf', 'Base imposable mitjana de l’IRPF (€)'], ['pensio', 'Nombre de pensionistes'], ['vehicles', 'Parc total de vehicles'],
  ['residus', 'Residus municipals per càpita (kg/hab/dia)'], ['matrimonis', 'Nombre de matrimonis'], ['naixements', 'Nombre de naixements']];
// En l'ordre de dades/informe/municipis.json: nom, decimals, unitat i si porta signe.
const ADDICIONALS = [['Població 25–34 anys (% del total)', 1, '%'], ['Població 35–44 anys (% del total)', 1, '%'], ['Naixements (% de la població)', 1, '%'], ['Nupcialitat (% de la població)', 1, '%'],
  ['Immigració interior (% població)', 1, '%'], ['Immigració exterior (% població)', 1, '%'], ['Emigració interior (% població)', 1, '%'], ['Emigració exterior (% població)', 1, '%'],
  ['Atur registrat (% de la població)', 1, '%'], ['Renda neta per persona', 0, ' €'], ['Esforç de compra (preu de transacció)', 1, '%'], ['Esforç de compra (obra nova en oferta)', 1, '%'], ['Esforç de lloguer', 1, '%'],
  ['Esforç de compra – esforç de lloguer', 1, ' p.p.', true], ['Compravendes nou per 1.000 hab. (2025)', 2, ''], ['Compravendes segona mà per 1.000 hab. (2025)', 2, ''], ['Contractes de lloguer (% de la població) (2025)', 1, '%'],
  ['Habitatges acabats (últims 10 anys)', 0, ''], ["Saldo d'obra nova (% de la població)", 1, '%', true], ["Saldo d'obra nova (% dels acabats)", 1, '%', true], ['Habitatges nous en oferta', 0, ''],
  ['Habitatges nous en oferta per 1.000 hab.', 2, ''], ['Habitatges nous en oferta (var. anual)', 1, '%', true], ['Població amb educació superior (2021)', 1, '%']];

/* ---- Xifres del resum, per grups ------------------------------------------------------------------------------------------- */
const comenca = (...p) => b => p.some(x => b.startsWith(x));
const GRUPS = [
  ["Producció d'habitatge", b => comenca('habitatges iniciats', 'iniciats ', 'acabats ', 'qualificacions ')(b) || (b.startsWith('habitatges acabats') && !b.includes('10 anys'))],
  ['Compravendes', comenca('compravendes')], ['Preus i superfície', b => b.startsWith('preu €/m²') || (b.startsWith('superfície mitjana') && b.includes('construït'))],
  ['Lloguer', comenca('contractes de lloguer', 'renda mitjana lloguer', 'esforç de lloguer')], ['Esforç i accessibilitat', comenca('esforç de compra')],
  ["Oferta i saldo d'obra nova", b => comenca('habitatges nous en oferta', "saldo d'obra nova")(b) || b.includes('10 anys')],
  ["Parc d'habitatge (Cens 2021)", comenca('habitatges en propietat', 'habitatges principals', 'habitatges no principals', 'habitatges en lloguer', 'edat mitjana habitatges', 'superfície mitjana (m²)', 'població amb educació superior')],
  ['Mobilitat residencial', comenca('immigració', 'emigració')], ['Mercat laboral', comenca('afiliats a la seguretat social', 'atur registrat', 'població activa', 'població ocupada', 'població desocupada', 'població inactiva')],
  ['Economia i renda', comenca('renda neta', 'base imposable', 'nombre de pensionistes', 'parc total de vehicles', 'residus municipals')],
  ['Demografia', comenca('població', 'nombre de naixements', 'naixements', 'nombre de matrimonis', 'nupcialitat', 'grandària')], ['Altres indicadors', () => true],
];
const ORDRE = {
  "Oferta i saldo d'obra nova": ['habitatges nous en oferta', 'habitatges nous en oferta per', 'habitatges nous en oferta (var', 'habitatges acabats', "saldo d'obra nova (% de la", "saldo d'obra nova (% dels"],
  Lloguer: ['contractes de lloguer', 'contractes de lloguer (%', 'renda mitjana lloguer', 'esforç de lloguer'],
  'Mercat laboral': [...['total', 'agricultura', 'indústria', 'construcció', 'serveis'].map(x => `afiliats a la seguretat social – ${x}`), 'atur registrat –', 'atur registrat (', 'població activa', 'població ocupada', 'població desocupada', 'població inactiva'],
  'Economia i renda': ['renda neta per llar', 'renda neta per persona', 'base imposable', 'nombre de pensionistes', 'parc total de vehicles', 'residus municipals'],
  Demografia: ['població (últim any)', 'població nacional', 'població estrangera', 'població 25–34', 'població 35–44', 'nombre de naixements', 'naixements (', 'nombre de matrimonis', 'nupcialitat', 'grandària de la llar més', 'grandària mitjana'],
};
function agrupa(xifres) {
  const clau = k => k[0].trim().toLowerCase().replace(/\s*\((?:19|20)\d{2}\)\s*$/, ''), grups = new Map(GRUPS.map(g => [g[0], []]));
  xifres.forEach(k => grups.get(GRUPS.find(g => g[1](clau(k)))[0]).push(k));
  // Dins del grup mana el començament més llarg que coincideix; el que no hi és, al final.
  const lloc = (nom, k) => { const p = ORDRE[nom] || []; let r = p.length, llarg = 0; p.forEach((x, i) => { if (clau(k).startsWith(x) && x.length >= llarg) { r = i; llarg = x.length; } }); return r; };
  return [...grups].filter(g => g[1].length).map(([nom, l]) => [nom, l.map((k, i) => [lloc(nom, k), i, k]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x[2])]);
}

/** Tot el que cal per a l'informe, ja baixat. */
async function dades(mun) {
  const [, codi, comarca] = base.municipis.find(m => m[0] === mun), prov = PROV[Math.floor(codi / 1000)], capital = prov && prov !== mun ? prov : null, propers = (base.propers[mun] || [mun]).slice(0, 5);
  const [perfil, oferta, ind] = await Promise.all([json('perfil/municipis.json'), json('oferta/municipis.json'), json('informe/municipis.json'),
    carrega.municipi(...new Set([mun, ...(capital ? [capital] : []), ...propers.filter(teMunicipi)])), carrega.territori(...[prov, comarca].filter(Boolean))]);
  return { prov, capital, comarca, propers, perfil: perfil[mun], oferta, addicionals: ind.valors[mun] };
}

/** Contingut de l'informe: xifres del resum per grups i apartats amb les taules i els gràfics. */
export async function contingut(mun) {
  const d = await dades(mun), q = DT.mun, y = DT.mun_y, xifres = [], apartats = [], T = anyTancat(), cua = `al municipi de ${mun}`;
  const de = prefixos => prefixos.map(p => p + mun), viv = p => [`${p}_`, `${p}_uni_`, `${p}_pluri_`], tres = p => [p, `${p} unifamiliars`, `${p} plurifamiliars`];
  const HPO = ["Qualificacions provisionals d'HPO", "Qualificacions definitives d'HPO"];
  const prod = [trimestral(q, de([...viv('iniviv'), ...viv('finviv')]), [...tres(I), ...tres(F)], INI),
    anual(y, de([...viv('iniviv'), 'calprovgene_', ...viv('finviv'), 'caldefgene_']), [...tres(I), HPO[0], ...tres(F), HPO[1]], INI, topAnual(`iniviv_${mun}`, y, q))];
  const compra = parell(q, y, mun, ['trvivt_', 'trvivs_', 'trvivn_'], COMPRA), sup = parell(q, y, mun, ['supert_', 'supers_', 'supern_'], SUP), llog = parell(q, y, mun, ['trvivalq_', 'pmvivalq_'], LLOG), preu = preusDe(q, y, mun);

  /* Xifres */
  const anyDe = (ty, col, prefix) => {
    const a = anyEnCurs(prefix + mun, q); if (a) return a;
    const s = ty.col(col); for (let i = s.length - 1; i >= 0; i--) if (esNum(s[i])) return Number(ty.idx[i]);
    return null;
  };
  const xifra = ([tq, ty], col, nom, prefix) => {
    const any = anyDe(ty, col, prefix), v = any === null ? NaN : indicador(ty, tq, any, col, 'level');
    if (!esNum(v)) { xifres.push([nom, 'No disponible', null]); return; }
    const x = indicador(ty, tq, any, col, 'var', { decimals: 1 }); xifres.push([`${nom} (${any})`, es(v), Number.isFinite(x) ? x : null]);
  };
  [[I, I, 'iniviv_'], [F, F, 'finviv_'], [`${I} plurifamiliars`, 'Iniciats plurifamiliars', 'iniviv_pluri_'], [`${I} unifamiliars`, 'Iniciats unifamiliars', 'iniviv_uni_'],
    [`${F} plurifamiliars`, 'Acabats plurifamiliars', 'finviv_pluri_'], [`${F} unifamiliars`, 'Acabats unifamiliars', 'finviv_uni_']].forEach(x => xifra(prod, ...x));
  const anyal = (prefix, des) => { const c = prefix + mun; return y.te(c) ? y.data.map((a, i) => [a, y.col(c)[i]]).filter(x => x[0] >= des && esNum(x[1])) : []; };
  const prot = [['calprovgene_', HPO[0], 'Qualificacions provisionals HPO'], ['caldefgene_', HPO[1], 'Qualificacions definitives HPO']].filter(x => y.te(x[0] + mun)).map(([p, nom, serie]) => ({ nom, serie, v: anyal(p, 2000) }));
  prot.forEach(({ nom, v }) => { if (!v.length) return; const [a, x] = v.at(-1), b = v.find(z => z[0] === a - 1); xifres.push([`${nom} (${a})`, es(x), b && b[1] ? Number(fix((x / b[1] - 1) * 100, 1)) : null]); });
  [[COMPRA[0], 'Compravendes', 'trvivt_'], [COMPRA[1], 'Compravendes segona mà', 'trvivs_'], [COMPRA[2], 'Compravendes habitatge nou', 'trvivn_']].forEach(x => xifra(compra, ...x));
  [[PREU[0], 'Preu €/m²', 'prvivt_'], [PREU[1], 'Preu €/m² segona mà', 'prvivs_'], [PREU[2], 'Preu €/m² nou', 'prvivn_']].forEach(x => xifra(preu, ...x));
  [[SUP[0], 'Superfície mitjana (m² construït)', 'supert_'], [SUP[1], 'Superfície mitjana segona mà (m² construït)', 'supers_'], [SUP[2], 'Superfície mitjana nou (m² construït)', 'supern_']].forEach(x => xifra(sup, ...x));
  [[LLOG[0], 'Contractes de lloguer', 'trvivalq_'], [LLOG[1], 'Renda mitjana lloguer (€/mes)', 'pmvivalq_']].forEach(x => xifra(llog, ...x));
  const p = d.perfil;
  xifres.push(['Habitatges en propietat (2021)', cens(p.propietat, '%'), null], ['Habitatges principals (2021)', cens(100 - n(p.no_principals), '%'), null], ['Habitatges no principals (2021)', cens(p.no_principals, '%'), null],
    ['Habitatges en lloguer (2021)', cens(p.lloguer, '%'), null], ['Edat mitjana habitatges (2021)', cens(p.edat), null], ['Superfície mitjana (m²) (2021)', cens(p.superficie), null]);
  IDESCAT.forEach(([clau, nom]) => { const x = p.id[clau]; if (x) xifres.push([`${nom} (${x[0]})`, es(x[1], clau === 'residus' ? 2 : 0), null]); });

  /* Comparativa territorial: nom, taula, columna, prefix i si és un recompte (pes en %) o un nivell (diferència en €) */
  const COMP = [[I, 'prod', I, 'iniviv_', 1], [F, 'prod', F, 'finviv_', 1], ['Compravendes', 'compra', COMPRA[0], 'trvivt_', 1], ['Preu €/m² (total)', 'preu', PREU[0], 'prvivt_'], ['Preu €/m² (segona mà)', 'preu', PREU[1], 'prvivs_'],
    ['Preu €/m² (nou)', 'preu', PREU[2], 'prvivn_'], ['Renda mitjana de lloguer (€/mes)', 'llog', LLOG[1], 'pmvivalq_']];
  const propi = { prod, compra, preu, llog }, anys = COMP.map(([, t, col, prefix]) => anyDe(propi[t][1], col, prefix)), etiqueta = i => (anys[i] ? `${COMP[i][0]} (${anys[i]})` : COMP[i][0]);
  const valor = (t, i) => { const [, clau, col] = COMP[i], v = anys[i] === null ? NaN : segur(() => indicador(t[clau][1], t[clau][0], anys[i], col, 'level')); return Number.isFinite(v) ? v : NaN; };
  const escriu = (v, i) => (esNum(v) ? es(v) + (COMP[i][4] ? '' : ' €') : 'n/d'), curs = anys.some(a => a > T) ? " Les xifres de l'any en curs són acumulades dels trimestres publicats fins ara." : '';
  const compara = (nom, t) => ({ cols: [mun, nom, 'Comparativa'], files: COMP.map((c, i) => {
    const a = valor(propi, i), b = valor(t, i), dif = a - b;
    return [etiqueta(i), escriu(a, i), escriu(b, i), c[4] ? (esNum(a) && b ? `${fix(a / b * 100, 1).replace('.', ',')}%` : 'n/d') : esNum(dif) ? `${dif >= 0 ? '+' : '−'}${es(Math.abs(dif))} €` : 'n/d'];
  }) });
  const items = [], pes = x => `A «Comparativa»: pes del municipi ${x} (%) a producció/compravendes, o diferència en € a preus/lloguer.${curs}`;
  const afegeix = (t, nom, titol, sub, salt) => { if (t) items.push(...(salt ? ['salt'] : []), { titol, sub, taula: compara(nom, t) }); };
  if (d.prov) afegeix(segur(() => taules(DT.terr, DT.terr_y, d.prov)), `Província de ${d.prov} (conjunt)`, `Comparativa de ${mun} amb la província de ${d.prov}`,
    `Mitjana/suma del conjunt de tots els municipis de la província de ${d.prov}, incloent-hi la capital. ${pes('sobre el conjunt provincial')}`);
  if (d.capital) afegeix(segur(() => taules(q, y, d.capital)), `${d.capital} (capital)`, `Comparativa de ${mun} amb la capital de província (${d.capital})`,
    `Dades específiques del municipi capital (${d.capital}), no del conjunt de la província. ${pes('respecte a la capital')}`);
  if (d.comarca) afegeix(segur(() => taules(DT.terr, DT.terr_y, d.comarca)), `Comarca ${deComarca(d.comarca)}`, `Comparativa de ${mun} amb la comarca ${deComarca(d.comarca)}`,
    `Mitjana/suma del conjunt de tots els municipis de la comarca ${deComarca(d.comarca)}, incloent-hi ${mun}. ${pes('sobre el conjunt comarcal')}`, true);
  const veins = d.propers.map(m => [m, m === mun ? propi : segur(() => taules(q, y, m))]).filter(x => x[1]);
  items.push('salt', { titol: `Comparativa de ${mun} amb els municipis més propers`, taula: { cols: veins.map(x => x[0]), files: COMP.map((c, i) => [etiqueta(i), ...veins.map(([, t]) => escriu(valor(t, i), i))]) },
    sub: `Els municipis es trien per proximitat geogràfica real (distància entre centroides) entre els que tenen informe, no necessàriament de la mateixa comarca. Tots els municipis es comparen per a l'any que indica cada fila.${curs}` });
  apartats.push(['Comparativa territorial', items]);

  /* Taules i gràfics de les sèries */
  const cel = v => (esNum(v) ? es(v) : '');
  const taulaT = (t, titol) => {
    const r = t.desde(`${INI_TRIM}T0`), v = r.copia(r.idx, r.cols, Object.fromEntries(r.cols.map(c => [c, zeroEsDada(c) ? r.dades[c] : r.dades[c].map(x => (x === 0 ? NaN : x))]))).senseCua();
    return { titol: `${titol} ${cua}`, taula: { cols: v.idx.map(x => `${x.slice(0, 4)} ${x.slice(-1)}T`), files: v.cols.map(c => [c, ...v.dades[c].map(cel)]) } };
  };
  const taulaY = (t, titol) => { const r = t.desde(INI_ANY); return { titol: `${titol} ${cua}`, taula: { cols: r.idx, files: r.cols.map(c => [c, ...r.dades[c].map(cel)]) } }; };
  const series = (t, cols = t.cols) => { const r = t.desde(t.nomIdx === 'Trimestre' ? '2014T0' : '2014'); return [r.idx, cols.map(c => ({ nom: c, v: r.dades[c] }))]; };
  const fig = (titol, g) => ({ titol: `${titol} ${cua}`, fig: g }), lin = (t, cols, eix, op) => { const [x, s] = series(t, cols); return gLinies(x, s, eix, 'Període', op); };
  const bar = (t, cols, eix, op) => { const [x, s] = series(t, cols); return gBarres(x, s, eix, op); }, area = (t, cols, op) => { const [x, s] = series(t, cols); return gArees(x, s, cols[0].startsWith(F) ? F : I, 'Període', op); };
  const TRES = { colors: [TOTAL, BLAU, TERRACOTA] }, TIP = { colors: [DAURAT, VERD] };
  const trams = (tip, nom) => { const t = segur(() => trimestral(q, TRAMS.map(x => `iniviv_${tip}_${x[0]}m2_${mun}`), TRAMS.map(x => `${nom} ${x[1]}`), INI)); return t ? [fig(`Habitatges iniciats ${nom.toLowerCase()}s per superfície`, area(t, t.cols))] : []; };
  apartats.push(['Producció', [taulaT(prod[0], "Evolució trimestral de la producció d'habitatges"), taulaY(prod[1], "Evolució anual de la producció d'habitatges"),
    fig('Evolució trimestral dels habitatges iniciats i acabats', lin(prod[0], [I, F], 'Habitatges')), fig('Evolució anual dels habitatges iniciats i acabats', bar(prod[1], [I, F], 'Habitatges')),
    fig('Evolució dels habitatges iniciats per tipologia', area(prod[0], tres(I).slice(1), TIP)), fig('Evolució dels habitatges acabats per tipologia', area(prod[0], tres(F).slice(1), TIP)), ...trams('pluri', 'Plurifamiliar'), ...trams('uni', 'Unifamiliar')]]);
  const anysP = [...new Set(prot.flatMap(x => x.v.map(z => z[0])))].sort((a, b) => a - b), sp = prot.map(x => ({ nom: x.serie, v: anysP.map(a => (x.v.find(z => z[0] === a) || [0, NaN])[1]) }));
  if (anysP.length) {
    const k = anysP.filter(a => a <= 2012).length;
    apartats.push(['Habitatge protegit (HPO)', [{ titol: `Evolució de les qualificacions anuals d'habitatge protegit (HPO) ${cua}`, taula: { cols: anysP.slice(k).map(String), files: sp.map(s => [s.nom, ...s.v.slice(k).map(cel)]) } },
      fig("Evolució anual de les qualificacions d'habitatge protegit (HPO)", gLinies(anysP.map(String), sp, 'Habitatges', 'Any', { totes: true }))]]);
  }
  const bloc = (nom, [tq, ty], cols, eix, que, queY = que, queQ = queY) => apartats.push([nom, [taulaT(tq, `Evolució trimestral ${que}`), taulaY(ty, `Evolució anual ${queY}`),
    fig(`Evolució trimestral ${queQ}`, lin(tq, cols, eix, TRES)), fig(`Evolució anual ${queY}`, bar(ty, cols, eix, TRES))]]);
  bloc('Compravendes', compra, COMPRA, 'Operacions', 'de les compravendes'); bloc('Preus', preu, PREU, '€/m²', 'dels preus', 'dels preus €/m²'); bloc('Superfície', sup, SUP, 'm²', 'de la superfície en m² construïts');
  const doble = (t, op) => { const [x, s] = series(t, LLOG); s[0].nom = 'Contractes'; s[1].nom = 'Renda mitjana'; return fig('Evolució del mercat de lloguer', gDoble(x, s, 'Contractes', '€ / mes', op)); };
  apartats.push(['Lloguer', [taulaT(llog[0], 'Evolució trimestral del mercat de lloguer'), taulaY(llog[1], 'Evolució anual del mercat de lloguer'), doble(llog[0]), doble(llog[1], { barres: true })]]);

  /* Demografia i renda */
  const serie = l => [l.map(x => String(x[0])), l.map(x => x[1])], pob = anyal('poptottine_', 2000);
  if (pob.length) {
    const [a, v] = pob.at(-1), b = pob.find(x => x[0] === a - 5) || (pob.length >= 6 ? pob.at(-6) : null), [xt, vt] = serie(pob.filter(x => x[0] >= 2015)), [x, tot] = serie(pob);
    xifres.push(['Població (últim any)', es(Math.trunc(v)), b ? Number(fix((Math.trunc(v) / b[1] - 1) * 100, 1)) : null]);
    apartats.push(['Demografia — Població', [{ titol: `Evolució anual de la població ${cua}`, taula: { cols: xt, files: [['Població', ...vt.map(cel)]] } },
      fig('Evolució anual de la població', gLinies(x, [{ nom: 'Població', v: tot }], 'Persones', 'Any', { totes: true }))]]);
  }
  apartats.push(['Demografia — Llar', [{ titol: `Distribució per grandària de llar ${cua} (Cens 2021)`, fig: gDonut(['1', '2', '3', '4', '5 o més'], p.llars.map(n)) }]]);
  xifres.push(['Grandària de la llar més freqüent (2021)', cens(p.llar_frequent, '', 0), null], ['Grandària mitjana de la llar (2021)', cens(p.llar_mitjana, '', 2), null],
    ['Població nacional (2021)', cens(100 - n(p.estrangera), '%'), null], ['Població estrangera (2021)', cens(p.estrangera, '%'), null]);
  const renda = (p.renda || []).filter(x => x[1] !== null);
  if (renda.length) {
    const [a, v] = renda.at(-1), [xt, vt] = serie(renda), [x, vals] = serie(renda.filter(z => z[0] >= 2015)); xifres.push([`Renda neta per llar (${a})`, es(v), null]);
    apartats.push(['Economia — Renda', [{ titol: `Evolució anual de la renda mitjana neta per llar ${cua}`, taula: { cols: xt, files: [['Renda neta per llar', ...vt.map(cel)]] } },
      fig('Evolució anual de la renda mitjana neta per llar', gBarres(x, [{ nom: 'Renda neta per llar', v: vals }], '€ per llar'))]]);
  }

  /* Estudi d'Oferta: total, unifamiliars i plurifamiliars (aquests, només si no són el mateix que el total) */
  const FILES = [['Preu de venda per m² útil (€)', 3], ["Preu mitjà de venda de l'habitatge (€)", 2], ['Superfície mitjana (m² útils)', 1], ['Unitats', 0]], of = [];
  const graella = (cols, dada) => (cols.length ? { cols: cols.map(String), files: FILES.map(([nom, k]) => [nom, ...cols.map(c => cel(n(dada(c)[k])))]) } : null);
  const tipologies = (fes, titol, sub) => {
    let total = null;
    ['totals', 'unifamiliars', 'plurifamiliars'].forEach((nom, t) => {
      const g = fes(t), text = JSON.stringify(g); if (!t) total = text;
      if (g && !(t === 2 && text === total)) of.push(...(sub ? ['salt'] : []), { titol: titol(nom), sub, taula: g });
    });
  };
  const [abans, ara] = base.oferta.periodes.map(x => x.slice(0, 4)), meu = d.oferta[mun] || {}, estudi = nom => `Habitatges ${nom} a l'estudi d'oferta de nova construcció APCE`;
  if (Object.keys(meu).length) tipologies(t => graella([abans, ara].filter(a => meu[a] && meu[a][t]), a => meu[a][t]), nom => `${estudi(nom)} ${abans}-${ara} — ${mun}`);
  tipologies(t => graella(d.propers.filter(m => d.oferta[m] && d.oferta[m][ara] && d.oferta[m][ara][t]), m => d.oferta[m][ara][t]), nom => `${estudi(nom)} ${ara} — municipis propers a ${mun}`,
    'Els municipis es trien per proximitat geogràfica real entre els que tenen informe, no necessàriament de la mateixa comarca.');
  if (of.length) apartats.push(['Oferta de nova construcció', of]);
  const ja = new Set(xifres.map(x => x[0]));
  (d.addicionals || []).forEach((v, i) => { const [nom, dec, suf, signe] = ADDICIONALS[i]; if (v !== null && !ja.has(nom)) xifres.push([nom, (signe ? esSigne(v, dec) : es(v, dec)) + suf, null]); });
  return { xifres: agrupa(xifres), apartats };
}

const imatges = {};
const imatge = cami => (imatges[cami] ||= fetch(cami).then(r => { if (!r.ok) throw new Error(cami); return r.arrayBuffer(); }).then(b => new Uint8Array(b)).catch(e => { delete imatges[cami]; throw e; }));

/** Informe del municipi: {pdf (Blob), nom del fitxer, pagines, mun}. */
export async function informe(mun) {
  const [{ xifres, apartats }, logo, final] = await Promise.all([contingut(mun), imatge('recursos/logos/APCE_mod_transparent.png'), imatge('recursos/logos/APCE_serveis1_transparent.png'), guio('vendor/jspdf/jspdf.umd.min.js')]);
  const p = new Pdf(window.jspdf.jsPDF, `Informe de mercat residencial (APCE) — ${mun}`), { W, H, X0, AMPLE, DALT } = PAGINA, ara = new Date(), dd = x => String(x).padStart(2, '0');
  /* Portada */
  const c = W / 2, web = 'www.apcebcn.cat', al = { al: 'c' };
  p.rect(0, 0, W, H, '#FDF9F2'); p.rect(0, H - 0.35 * CM, W, 0.35 * CM, TERRACOTA); p.rect(0, 0, W, 0.35 * CM, VERD_MARCA);
  p.imatge(logo, c - 5 * CM, DALT + 2 * CM, 10 * CM, 5 * CM, 'logo'); p.text('INFORME DE MERCAT RESIDENCIAL', c, 331.6, 'bold', 28, VERD_MARCA, al);
  p.text(mun.toUpperCase(), c, 367.6, 'bold', 20, TERRACOTA, al); p.rect(c - 8 * CM, 388.1, 16 * CM, 1.42, '#e0e0e0');
  const w1 = p.ample('Elaborat per ', 'normal', 12), x1 = c - (w1 + p.ample('APCE Catalunya', 'bold', 12)) / 2; p.text('Elaborat per ', x1, 430.2, 'normal', 12, TEXT); p.text('APCE Catalunya', x1 + w1, 430.2, 'bold', 12, TEXT);
  p.text(`Data de generació de l'informe: ${dd(ara.getDate())}/${dd(ara.getMonth() + 1)}/${ara.getFullYear()}`, c, 447.2, 'normal', 11, '#777777', al);
  p.text(web, c, 480.4, 'normal', 12, TERRACOTA, al); const w2 = p.ample(web, 'normal', 12); p.enllac(c - w2 / 2, 470, w2, 13, 'https://apcebcn.cat/es/');
  /* Resum */
  p.novaPagina();
  p.posa(p.titol(`Informe de mercat residencial (APCE): Municipi de ${mun}`), Pdf.espai(0.4 * CM), p.apartat(`Darreres dades dels indicadors socioeconòmics i del mercat residencial a ${mun}`));
  xifres.forEach(([nom, l]) => p.junts(p.bandaXifres(nom), p.xifres(l)));
  p.novaPagina();
  /* Apartats */
  apartats.forEach(([nom, items], i) => {
    p.junts(p.banda(nom), Pdf.espai(0.6 * CM));
    for (const x of items) {
      if (x === 'salt') { p.novaPagina(); continue; }
      p.junts(p.apartat(x.titol, x.sub), x.taula ? p.taula(x.taula.cols, x.taula.files) : p.figura(x.fig)); p.posa(Pdf.espai(CM));
    }
    if (i < apartats.length - 1) { p.posa(Pdf.espai(0.5 * CM)); p.siQueden(8 * CM); }
  });
  /* Tancament */
  p.novaPagina(false); p.imatge(final, c - 11 * CM, DALT, 22 * CM, 12.375 * CM, 'final'); p.text(base.oferta.publicada.split('_').reverse().join('_'), X0 + AMPLE, 450.2, 'normal', 8, '#777777', { al: 'd' });
  return { pdf: p.d.output('blob'), nom: `Informe_${mun}_${ara.getFullYear()}${dd(ara.getMonth() + 1)}${dd(ara.getDate())}.pdf`, pagines: p.pagina, mun };
}
