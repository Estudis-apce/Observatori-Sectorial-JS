// Indicadors territorials · Municipis.
import { base, carrega, json } from '../dades.js';
import { botoTots, compara, comparant, indicadorsDe, interruptor, MAXIM, pinta, TOTES, triaIndicadorAny } from '../fitxa.js';
import { FONTS } from '../fonts.js';
import { arrod, es, nomNatural } from '../format.js';
import { fitxaDemanda, perfilMunicipi } from '../perfil.js';
import { Vista } from '../taula.js';
import { htmlTaula } from '../taules.js';
import { LLOGUER, nav } from '../territori.js';
import { barraSeleccio, caixa, columnes, desplegable, font, html, info, llegeix, multiple, subtitol, triat, triats } from '../ui.js';

const PERFIL = 'Perfil socioeconòmic', FITXA = 'Fitxa de demanda potencial', NAV = nav('Població i demanda', PERFIL, FITXA), ordena = l => [...new Set(l)].sort();
// Capitals de comarca (codi INE); el Vallès Occidental en té dues.
const CAPITALS = new Set([43161, 17066, 8305, 25203, 25173, 8102, 8113, 43123, 43155, 17022, 8211, 43163, 8019, 8022, 17141, 43086, 8307, 25058, 17114, 17079, 8121, 8138, 43014, 25040, 8298, 25234, 25209, 25137, 17015, 43055, 43093, 17147, 25072, 25120, 17180, 25207,
  43148, 43064, 25217, 25243, 8187, 8279, 8096]);
const seguits = () => base.municipis.filter(m => m[5]), noms = () => seguits().map(m => m[0]);
const lloc = () => llegeix('lloc', noms(), 'Barcelona'), indicador = () => llegeix('ind', indicadorsDe(NAV));

export default {
  titol: 'Municipis',
  titolDe: () => nomNatural(lloc()),
  async prepara() {
    const g = lloc(), ind = indicador();
    if (comparant(NAV)) { await carrega.municipi(...triats('sel', noms(), [g])); return null; }
    if (ind === FITXA) return g in base.fitxes_demanda ? json(`fitxes_demanda/${base.fitxes_demanda[g]}.json`) : null;
    const extra = ind === PERFIL ? json('perfil/municipis.json') : ind === 'Preus' ? json('oferta/municipis.json') : null;
    await Promise.all([carrega.municipi(g), g === 'Barcelona' && ind === 'Compravendes' ? carrega.territori('Barcelona ciutat') : null]);
    return extra;
  },
  pinta(dades) {
    let g = lloc(), ind, any;
    if (comparant(NAV)) { pantallaComparativa(g); return; }
    barraSeleccio(() => {
      g = desplegable('lloc', noms().map(n => [n, nomNatural(n)]), { defecte: 'Barcelona', etiqueta: 'Municipi', lupa: true });
      [ind, any] = triaIndicadorAny('municipi', g, NAV, { senseAny: [PERFIL, FITXA] });
    }, () => interruptor(ind));
    if (ind === FITXA) {
      if (dades) fitxaDemanda(dades); else info(`No hi ha fitxa de demanda potencial per a ${nomNatural(g)}: l'estudi analitza 212 municipis de més de 5.000 habitants.`);
    } else if (ind === PERFIL) { perfilMunicipi(g, dades[g]); font(FONTS.Perfil); } else {
      pinta('municipi', g, ind, any); font(ind === LLOGUER ? FONTS.Lloguer : FONTS.Venda);
      if (ind === 'Preus') oferta(g, dades[g]);
    }
  },
};

const VARIABLES = [[3, 'Preu de venda per m² útil (€)'], [2, "Preu mitjà de venda de l'habitatge (€)"], [1, 'Superfície mitjana (m² útils)'], [0, 'Unitats']], TIPOLOGIES = [[2, 'HABITATGES PLURIFAMILIARS'], [1, 'HABITATGES UNIFAMILIARS'], [0, 'TOTAL HABITATGES']];
/** Preus de l'obra nova en venda del municipi, a sota dels preus de les compravendes. */
function oferta(mun, d) {
  // Els anys són els de l'edició publicada de l'oferta, no els dels indicadors.
  const edicio = base.oferta.periodes.map(p => p.slice(0, 4)), anys = Object.keys(d || {}).filter(a => edicio.includes(a));
  if (!anys.length) return;
  const cols = TIPOLOGIES.filter(([t]) => anys.some(a => d[a][t])).flatMap(([t, nt]) => VARIABLES.map(([v, nv]) => ({ t, v, c: [nt, nv] })));
  subtitol(`Estudi d'Oferta de Nova Construcció (APCE). Municipi de ${mun.split(',')[0].trim()}`);
  html(htmlTaula(new Vista(cols.map(c => c.c), anys.map(a => ({ nom: a, v: cols.map(({ t, v }) => { const x = d[a][t] && d[a][t][v]; return x === null || x === undefined ? '' : es(arrod(x)); }) })), { nivells: ['Tipologia', 'Variable'] })));
  font(FONTS.Oferta);
  html('<a class="boto-enllac" href="https://estudi-oferta.apcebcn.cat/" target="_blank" rel="noopener noreferrer">Accedir a l\'Estudi d\'Oferta</a>', 'centre');
}

function pantallaComparativa(g) {
  const tots = seguits(), ara = triats('sel', noms(), [g]), nomsDe = (prov, com) => ordena(tots.filter(m => (prov === TOTES || m[3] === prov) && (com === TOTES || m[2] === com)).map(m => m[0]));
  let prov, com, opcions;
  triat('lloc', noms(), 'Barcelona'); barraSeleccio(null, () => interruptor(null));
  columnes([1, 1], () => { prov = desplegable('filtre_prov', [TOTES, ...ordena(tots.map(m => m[3]))], { etiqueta: 'Filtra per província (opcional, per acotar la llista de municipis):', mostraEtiqueta: true, lupa: true, nou: false }); },
    () => { com = desplegable('filtre_com', [TOTES, ...ordena(tots.filter(m => prov === TOTES || m[3] === prov).map(m => m[2]))], { etiqueta: 'Filtra per comarca (opcional, per acotar la llista de municipis):', mostraEtiqueta: true, lupa: true, nou: false }); });
  opcions = nomsDe(prov, com);
  caixa('fila-botons', () => {
    botoTots('sel', 'Afegir tots els municipis de la comarca', opcions, ara, { actiu: com !== TOTES, avis: n => `La comarca té ${n} municipis: només se n'han afegit els ${MAXIM} primers.` });
    botoTots('sel', 'Afegir les capitals de comarca', ordena(tots.filter(m => m[3] === prov && CAPITALS.has(m[1])).map(m => m[0])), ara, { actiu: prov !== TOTES, atr: { title: 'Selecciona les capitals de comarca de la província triada (les que tenen dades).' } });
  });
  multiple('sel', noms(), [g], { etiqueta: 'Selecciona municipis a comparar:', maxim: MAXIM, ofereix: opcions, text: nomNatural });
  compara('municipi', ara, { plural: 'municipis', singular: 'municipi', sufix: 'municipis' });
  font(FONTS.Venda);
}
