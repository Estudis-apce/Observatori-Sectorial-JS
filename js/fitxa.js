// El que tenen en comú les pàgines d'un territori: el menú d'indicadors, l'any i el mode comparativa.
import { anysPerTriar } from './calcul.js';
import { comparativa } from './comparativa.js';
import { esNum } from './format.js';
import { INDICADORS, NIVELLS, VENDA } from './territori.js';
import { anyStepper, boto, commutador, info, llegeix, posaTriats, triaIndicador } from './ui.js';

export const MAXIM = 15;
export const TOTES = '(Totes)';
export const indicadorsDe = menu => menu.flatMap(g => g[1].map(o => o[0]));
/** Hi ha la comparativa oberta? Només existeix al mercat de l'habitatge. */
export const comparant = menu => VENDA.includes(llegeix('ind', indicadorsDe(menu))) && llegeix('comp', ['no', 'si']) === 'si';
/** Indicador i any de la barra. senseAny: apartats que no en porten; anys: anys propis d'un apartat, {apartat: [clau, anys, triat]}; primera: sèrie que marca el primer any, {apartat: prefix}. */
export function triaIndicadorAny(nivell, geo, menu, { senseAny = [], anys = {}, primera = {} } = {}) {
  const ind = triaIndicador('ind', menu), { q, y } = NIVELLS[nivell].f;
  if (senseAny.includes(ind)) return [ind, null];
  const propi = anys[ind] && anys[ind]();
  if (propi) return [ind, anyStepper(...propi)];
  let [llista, triat] = anysPerTriar(`iniviv_${geo}`, { q, y }); const serie = `${primera[ind]}${geo}`;
  if (ind in primera && y.te(serie)) { const i = y.col(serie).findIndex(esNum); if (i >= 0) llista = llista.filter(a => a >= y.data[i]); }
  return [ind, anyStepper('any', llista, triat)];
}
export const interruptor = ind => { if (ind === null || VENDA.includes(ind)) commutador('comp', '📊 Comparativa'); };
export const pinta = (nivell, geo, ind, any) => INDICADORS[ind](nivell, geo, any);

/** Triats i, si n'hi ha prou, la comparativa. */
export function compara(nivell, triats, { plural, singular, sufix, desglossa = false }) {
  if (triats.length < 2) info(`Selecciona com a mínim 2 ${plural} per veure la comparativa.`);
  else comparativa(nivell, triats, sufix, singular, { desglossa });
}
const iguals = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
/** Botó que tria tota una llista (fins a 15) i, si no hi cap sencera, l'avís. */
export function botoTots(clau, text, llista, ara, { actiu = true, avis = null, atr = {} } = {}) {
  boto(text, () => posaTriats(clau, llista.slice(0, MAXIM), { nou: true }), 'ample', { disabled: !actiu, ...atr });
  if (actiu && avis && llista.length > MAXIM && iguals(ara, llista.slice(0, MAXIM))) info(avis(llista.length), 'avis');
}
