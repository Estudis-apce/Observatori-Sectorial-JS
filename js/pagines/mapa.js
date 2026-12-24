// Indicadors territorials · Mapa interactiu: municipis de Catalunya o províncies d'Espanya.
import { anysPerTriar, serieProvincies, zeroEsDada } from '../calcul.js';
import { base, carrega, json } from '../dades.js';
import { FONTS } from '../fonts.js';
import { esNum, nomNatural, num } from '../format.js';
import { carregaLeaflet, mapaTrams } from '../mapa.js';
import { INDICADORS as PROVINCIALS, PREU, PREU_SOL } from '../provincia.js';
import { anyLinia, anyStepper, barraSeleccio, desplegable, font, info, llegeix, nota, segments, subtitol } from '../ui.js';

const MUNICIPALS = { 'Habitatges iniciats': 'iniviv', 'Habitatges acabats': 'finviv', "Compravendes d'obra nova": 'trvivn', 'Compravendes de segona mà': 'trvivs', 'Compravendes totals': 'trvivt', 'Preu obra nova per m² construït': 'prvivn',
  'Preu segona mà per m² construït': 'prvivs', 'Preu total per m² construït': 'prvivt', 'Superfície mitjana total': 'supert', 'Renda mitjana de lloguer': 'pmvivalq' };
const FONTS_ESP = { [PREU]: 'MIVAU (valor tasat)', [PREU_SOL]: FONTS.Espanya.Sòl, 'Transaccions de sòl': FONTS.Espanya.Sòl }, fontEsp = l => FONTS_ESP[l] || (l.startsWith('Compravendes') ? FONTS.Espanya.Compravendes : FONTS.Espanya.Producció);
const AMBITS = ['Catalunya', 'Espanya'], esEspanya = () => llegeix('ambit', AMBITS) === 'Espanya';

export default {
  titol: 'Mapa interactiu',
  async prepara() {
    const esp = esEspanya(), ind = llegeix('ind', Object.keys(MUNICIPALS));
    const [geo, series] = await Promise.all([json(`geo/${esp ? 'provincies' : 'municipis'}.json`), esp ? null : json(`mapes/${MUNICIPALS[ind]}.json`), carregaLeaflet(), esp ? carrega.espanya() : null]);
    return { esp, geo, series };
  },
  pinta({ esp, geo, series }) {
    let ind, any;
    barraSeleccio(() => {
      segments('ambit', AMBITS, { etiqueta: 'Àmbit del mapa', nou: true });
      ind = desplegable(esp ? 'ind_esp' : 'ind', Object.keys(esp ? PROVINCIALS : MUNICIPALS), { etiqueta: 'Indicador' });
      any = anyStepper(esp ? 'any_esp' : 'any', ...anysPerTriar('', { inici: 2015, nomesTancats: true }));
    });
    subtitol(esp ? 'Mapa per província' : 'Mapa per municipi'); anyLinia(`${ind} a l'any ${any}`);
    const titol = `${ind} ${any}`;
    if (esp) {
      const valors = serieProvincies(PROVINCIALS[ind], ind).valors(any), [x0, y0, x1, y1] = geo.limits, [cx0, cy0, cx1, cy1] = geo.canaries;
      if (!Object.values(valors).some(esNum)) info(`«${ind}» encara no té dades provincials publicades per al ${any}.`);
      else mapaTrams('provincies', geo, { valors, noms: base.noms_provincies, etiqueta: 'Província', titol, centre: [39.9, -3.5], zoom: 6, limits: [[y0 - .1, x0 - .8], [y1, x1]], requadre: [[cy0 - .25, cx0 - .25], [cy1 + .25, cx1 + .25]] });
      nota('Dades per província (50). Excloent Ceuta i Melilla.'); font(fontEsp(ind)); return;
    }
    const pos = base.anys.indexOf(any), zeros = zeroEsDada(ind), valors = {};
    for (const [codi, [p, v]] of Object.entries(series)) { const x = num(v[pos - p]); if (esNum(x) && (zeros || x !== 0)) valors[codi] = x; }
    mapaTrams('municipis', geo, { valors, noms: Object.fromEntries(base.municipis.map(m => [m[1], nomNatural(m[0])])), etiqueta: 'Municipi', titol, centre: [41.75, 1.65], zoom: 8 });
    font(ind === 'Renda mitjana de lloguer' ? FONTS.Lloguer : FONTS.Venda);
  },
};
