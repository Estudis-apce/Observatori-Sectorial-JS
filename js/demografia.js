// Demografia d'una província, un àmbit o una comarca: població, creixement i població estrangera per zona d'origen.
import { colorsSeries } from './colors.js';
import { anysPerTriar } from './calcul.js';
import { DT } from './dades.js';
import { aEs, arrod, en, esNum, norma } from './format.js';
import { barres, disposicio, grafic, linies } from './grafics.js';
import { suma, Taula, Vista } from './taula.js';
import { blocTaules } from './taules.js';
import { metrica, PANELLS, targetes } from './targetes.js';
import { anyLinia, columnes, info, subtitol } from './ui.js';

const ORIGEN = [['rue', 'Resta de la UE'], ['reur', "Resta d'Europa"], ['afr', 'Àfrica'], ['amnord', 'Amèrica del Nord i Central'], ['amsud', 'Amèrica del Sud'], ['asia', 'Àsia i Oceania']], ZONES = ORIGEN.map(o => o[1]);
const INICI = 2015;     // primer any amb població per zona d'origen (el Lluçanès comença el 2024)
/** El Val d'Aran és «Aran» a les sèries de població. */
export const nomPob = nom => (nom === "Val d'Aran" ? 'Aran' : nom);

function poblacio(nom) {
  const f = DT.terr_y, g = nomPob(nom), s = c => (f.te(`${c}_${g}`) ? f.col(`${c}_${g}`) : f.idx.map(() => NaN)), pob = s('poptott'), esp = s('pobnac_esp');
  const t = Taula.de([...f.idx], 'Any', { pob, esp, ...Object.fromEntries(ORIGEN.map(([c, z]) => [z, s(`pobnac_${c}`)])) });
  t.posa('estr', pob.map((v, i) => v - esp[i]));
  return t.posa('pct', pob.map((v, i) => (v > 0 ? t.col('estr')[i] / v * 100 : NaN)));
}
/** Anys d'una comarca: només els que tenen població. */
export function anysDemografia(g) {
  const pob = poblacio(g), [anys, triat] = anysPerTriar(`poptott_${nomPob(g)}`, { y: DT.terr_y, inici: 2016, nomesTancats: true });
  const ambDada = anys.filter(a => esNum(pob.val('pob', a)));
  return [ambDada, ambDada.includes(triat) ? triat : ambDada.at(-1)];
}
const dif = v => v.map((x, i) => (i ? x - v[i - 1] : NaN)), signe = (v, d = 0) => (v >= 0 ? '+' : '') + en(v, d);

export function demografia(geo, any) {
  const d = poblacio(geo), cat = poblacio('Catalunya');
  if (!d.col('pob').some(esNum)) { info(`No hi ha dades de població de «${geo}».`); return; }
  const INI = Math.max(INICI, Number(d.idx[d.col('pob').findIndex(esNum)]));
  subtitol(`Demografia: ${geo}`); anyLinia(`ANY ${any}`);
  const v = (c, a = any) => d.val(c, a), variacio = c => (v(c, any - 1) > 0 ? (v(c) / v(c, any - 1) - 1) * 100 : NaN), text = (x, f) => (esNum(x) ? aEs(f(x)) : NaN);
  const pc = x => text(x, y => `${en(y, 1)}%`), acum = v('pob', INI) > 0 ? (v('pob') / v('pob', INI) - 1) * 100 : NaN, ajuda = 'Població empadronada de nacionalitat no espanyola.';
  const zones = ZONES.filter(z => esNum(v(z))), totalZones = suma(zones.map(z => v(z))), top = totalZones > 0 ? zones.reduce((a, b) => (v(b) > v(a) ? b : a)) : null;
  targetes(PANELLS.demografia, () => {
    metrica('Població', v('pob'), pc(variacio('pob')));
    metrica('Creixement anual (persones)', text(v('pob') - v('pob', any - 1), x => signe(x)), pc(variacio('pob')));
    metrica(`Creixement acumulat des del ${INI}`, text(acum, x => `${signe(x, 1)}%`));
    metrica('Població estrangera (% del total)', pc(v('pct')), text(v('pct') - v('pct', any - 1), x => `${signe(x, 1)} p.p.`), { ajuda });
    metrica('Població estrangera', v('estr'), pc(variacio('estr')), { ajuda });
    metrica("Principal zona d'origen estrangera", top === ZONES[3] ? 'Amèrica N. i Central' : top, top && `${aEs(en(100 * v(top) / totalZones, 1))}% de l'estrangera`);
  });
  const files = { 'Població total': d.col('pob'), 'Creixement anual (persones)': dif(d.col('pob')), 'Creixement anual (%)': d.sel(['pob']).variacio().col('pob').map(x => arrod(x, 1) + 0), 'Població de nacionalitat espanyola': d.col('esp'),
    'Població estrangera': d.col('estr'), 'Població estrangera (% del total)': d.col('pct'), ...Object.fromEntries(ZONES.map(z => [`Estrangera: ${z}`, d.col(z)])) };
  const taula = Vista.deTaula(Taula.de([...d.idx], '', files).finsA(any));
  blocTaules('demografia', [{ vista: taula.colsOn(c => Number(c) >= INI), excel: taula, fitxer: `Demografia_${norma(geo)}.xlsx`, un: ['Creixement anual (%)', 'Població estrangera (% del total)'] }]);

  const T = obj => Taula.de([...d.idx], 'Any', obj).files(a => Number(a) >= INI && Number(a) <= any), base100 = t => t.col('pob').map(x => x / t.val('pob', INI) * 100);
  const pct = T({ [geo]: d.col('pct'), Catalunya: cat.col('pct') }).ambDada();
  columnes([1, 1], () => {
    grafic(barres(T({ Població: d.col('pob') }), ['Població'], `Evolució de la població · ${geo}`, 'Habitants', INI, any));
    grafic(barres(T({ 'Creixement anual': dif(d.col('pob')) }), ['Creixement anual'], `Creixement anual de la població · ${geo}`, 'Persones', INI, any));
  }, () => {
    grafic(linies(T({ [geo]: base100(d), Catalunya: base100(cat) }), [geo, 'Catalunya'], `Evolució de la població (base 100 = ${INI})`, 'Índex', 'Any'));
    if (!pct.buida) grafic(linies(pct, [geo, 'Catalunya'], 'Població estrangera (% del total)', '%', 'Any', { dec: '.1f' }));
  });

  const z = T(Object.fromEntries(ZONES.map(k => [k, d.col(k)]))).ambDada();
  if (z.buida) return;
  const colors = colorsSeries(ZONES), peu = { legend: { orientation: 'h', x: 0.5, xanchor: 'center', yref: 'container', y: 0, yanchor: 'bottom', traceorder: 'normal' }, margin: { l: 0, r: 10, t: 40, b: 130 }, height: 470 };
  columnes([1, 1], () => {
    const tot = z.idx.map((_, i) => suma(ZONES.map(k => z.col(k)[i]).filter(esNum))), l = disposicio(`Població estrangera per zona d'origen (%) · ${geo}`, '% de la població estrangera', 'Any', { tickformat: '.0f', barmode: 'stack', ...peu });
    Object.assign(l.yaxis, { range: [0, 100], ticksuffix: ' %' });
    grafic({ data: ZONES.map((k, j) => ({ type: 'bar', name: k, x: z.idx.map(Number), y: z.col(k).map((x, i) => (tot[i] > 0 && esNum(x) ? x / tot[i] * 100 : null)), marker: { color: colors[j] }, hovertemplate: `%{x}: %{y:.1f} %<extra>${k}</extra>` })), layout: l });
  }, () => {
    if (top) grafic({ data: [{ type: 'pie', labels: zones, values: zones.map(k => v(k)), hole: 0.5, sort: false, marker: { colors: zones.map(k => colors[ZONES.indexOf(k)]) } }],
      layout: disposicio(`Població estrangera per zona d'origen · ${any}`, '', null, { tickformat: null, ...peu }) });
  });
}
