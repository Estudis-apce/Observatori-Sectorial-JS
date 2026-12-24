// Indicadors territorials · Districtes de Barcelona.
import { base, carrega, json } from '../dades.js';
import { botoTots, compara, comparant, indicadorsDe, interruptor, MAXIM, pinta, triaIndicadorAny } from '../fitxa.js';
import { FONTS } from '../fonts.js';
import { perfilDistricte } from '../perfil.js';
import { LLOGUER, nav } from '../territori.js';
import { barraSeleccio, columnes, desplegable, font, llegeix, multiple, triat, triats } from '../ui.js';

const PERFIL = "Demografia i parc d'habitatge", NAV = nav('Població i demanda', PERFIL), lloc = () => llegeix('lloc', base.districtes);

export default {
  titol: 'Districtes de Barcelona',
  titolDe: lloc,
  async prepara() {
    const g = lloc();
    if (!comparant(NAV) && llegeix('ind', indicadorsDe(NAV)) === PERFIL) return json('perfil/districtes.json');
    await carrega.districte(...(comparant(NAV) ? triats('sel', base.districtes, [g]) : [g])); return null;
  },
  pinta(dades) {
    let g = lloc(), ind, any;
    if (comparant(NAV)) {
      const tots = [...base.districtes].sort(), ara = triats('sel', tots, [g]);
      triat('lloc', base.districtes); barraSeleccio(null, () => interruptor(null));
      columnes([2, 1], () => multiple('sel', tots, [g], { etiqueta: 'Selecciona districtes a comparar:', maxim: MAXIM }), () => botoTots('sel', 'Afegir tots els districtes', tots, ara));
      compara('districte', ara, { plural: 'districtes', singular: 'districte', sufix: 'districtes' });
      font(FONTS.Venda); return;
    }
    barraSeleccio(() => {
      g = desplegable('lloc', base.districtes, { etiqueta: 'Districte', lupa: true });
      [ind, any] = triaIndicadorAny('districte', g, NAV, { senseAny: [PERFIL] });
    }, () => interruptor(ind));
    if (ind === PERFIL) { perfilDistricte(dades[g]); font(FONTS.Districtes); } else { pinta('districte', g, ind, any); font(ind === LLOGUER ? FONTS.Lloguer : FONTS.Venda); }
  },
};
