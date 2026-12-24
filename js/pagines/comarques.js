// Indicadors territorials · Comarques.
import { base, carrega } from '../dades.js';
import { anysDemografia, demografia, nomPob } from '../demografia.js';
import { botoTots, compara, comparant, indicadorsDe, interruptor, MAXIM, pinta, TOTES, triaIndicadorAny } from '../fitxa.js';
import { FONTS } from '../fonts.js';
import { LLOGUER, nav } from '../territori.js';
import { barraSeleccio, columnes, desplegable, font, llegeix, multiple, triat, triats } from '../ui.js';

const DEMO = 'Demografia', NAV = nav('Població i demanda', DEMO), ordena = l => [...new Set(l)].sort();     // sort() ordena pel codi dels caràcters, com la web original
// El Lluçanès té compravendes, preus, superfícies i lloguer des del 2023: no s'ofereixen els anys anteriors a la sèrie.
const PRIMERA = { Compravendes: 'trvivt_', Preus: 'prvivt_', Superfície: 'supert_', [LLOGUER]: 'trvivalq_' };
const comarques = (prov = TOTES) => ordena(base.comarques.filter(c => prov === TOTES || c[1].includes(prov)).map(c => c[0]));
const lloc = () => llegeix('lloc', comarques(), 'Barcelonès');

export default {
  titol: 'Comarques',
  titolDe: lloc,
  prepara() {
    const g = lloc();
    if (comparant(NAV)) return carrega.territori(...triats('sel', comarques(), [g]));
    return carrega.territori(g, ...(llegeix('ind', indicadorsDe(NAV)) === DEMO ? ['Catalunya', nomPob(g)] : []));
  },
  pinta() {
    let g = lloc(), ind, any;
    if (comparant(NAV)) {
      const ara = triats('sel', comarques(), [g]); let prov, opcions;
      triat('lloc', comarques(), 'Barcelonès'); barraSeleccio(null, () => interruptor(null));
      columnes([2, 1], () => {
        prov = desplegable('filtre_prov', [TOTES, ...ordena(base.municipis.map(m => m[4]))], { etiqueta: 'Filtra per província (opcional, per acotar la llista de comarques):', mostraEtiqueta: true, lupa: true, nou: false }); opcions = comarques(prov);
      }, () => botoTots('sel', 'Afegir totes les comarques de la província', opcions, ara, { actiu: prov !== TOTES, avis: n => `La província té ${n} comarques: només se n'han afegit les ${MAXIM} primeres.` }));
      multiple('sel', comarques(), [g], { etiqueta: 'Selecciona comarques a comparar:', maxim: MAXIM, ofereix: opcions });
      compara('comarca', ara, { plural: 'comarques', singular: 'comarca', sufix: 'comarques' });
      font(FONTS.Venda); return;
    }
    barraSeleccio(() => {
      g = desplegable('lloc', comarques(), { defecte: 'Barcelonès', etiqueta: 'Comarca', lupa: true });
      [ind, any] = triaIndicadorAny('comarca', g, NAV, { anys: { [DEMO]: () => ['any_dem', ...anysDemografia(g)] }, primera: PRIMERA });
    }, () => interruptor(ind));
    if (ind === DEMO) demografia(g, any); else pinta('comarca', g, ind, any);
    font(ind === DEMO ? FONTS.Demografia : ind === LLOGUER ? FONTS.Lloguer : FONTS.Venda);
  },
};
