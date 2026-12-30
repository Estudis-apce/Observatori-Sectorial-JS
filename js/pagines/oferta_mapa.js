// Estudi d'Oferta Obra Nova · Mapa interactiu: indicadors per municipi o cada promoció amb els seus habitatges.
import { es, esc } from '../format.js';
import { mapaDegradat } from '../mapa.js';
import { carregaOferta, edicions, filtra, fontOferta, nomsMunicipis, PLUR, resum, ultima, UNIF } from '../oferta.js';
import { barraSeleccio, desplegable, info, llegeix, segments, subtitol } from '../ui.js';

const TIPUS = ['Mapa de municipis', "Mapa d'habitatges en oferta"], TOTAL = 'Total habitatges';
// Indicador: [camp, unitat que surt al costat del valor]
const INDICADORS = { 'Habitatges en oferta': ['n', 'Habitatges en oferta'], 'Superfície mitjana': ['sup', 'm² útils'], 'Preu mitjà': ['preu', '€'], 'Preu m² útil': ['m2', '€/m² útil'] };
const punts = () => llegeix('tipus', TIPUS) === TIPUS[1];

export default {
  titol: 'Mapa interactiu',
  titolDe: () => 'Mapa interactiu · Oferta',
  async prepara() {
    const p = punts(), [D, modul] = await Promise.all([carregaOferta({ mapa: !p, ambPunts: p }), p ? import('../oferta_punts.js') : null]);
    return { D, modul };
  },
  pinta({ D, modul }) {
    const p = punts(); let ind, tip, ed;
    barraSeleccio(() => {
      segments('tipus', TIPUS, { etiqueta: 'Tipus de mapa', nou: true });
      if (!p) ind = desplegable('ind', Object.keys(INDICADORS), { etiqueta: 'Indicador' });
      tip = desplegable(p ? 'tip_punts' : 'tip', p ? [PLUR, UNIF] : [PLUR, UNIF, TOTAL], { etiqueta: 'Tipologia' });
      ed = segments('periode', edicions(), { defecte: ultima(), etiqueta: 'Període' });
    });
    const z = tip === TOTAL ? D.perEdicio[ed] : filtra(D.perEdicio[ed], 'tip', tip);
    subtitol(p ? TIPUS[1] : TIPUS[0]);
    if (p) { if (z.some(f => f.lat === f.lat && f.lon === f.lon)) modul.mapaPunts(z, `${tip}|${ed}`); else info('No hi ha coordenades disponibles.'); fontOferta(); return; }
    const [camp, unitat] = INDICADORS[ind], per = new Map(), valors = {}, noms = nomsMunicipis();
    for (const f of z) { if (!per.has(f.codi)) per.set(f.codi, []); per.get(f.codi).push(f); }
    for (const [c, l] of per) valors[c] = resum(l)[camp];
    mapaDegradat('of_municipis', D.geo, { valors, centre: [41.7, 1.6], zoom: 8, titol: `${ind}${camp === 'n' ? '' : ` (${unitat})`}`,
      text: c => `<table><tr><th>Municipi:</th><td>${esc(noms[c] || '')}</td></tr><tr><th>Valor:</th><td>${c in valors ? es(valors[c]) : 'Sense oferta'}</td></tr>${c in valors ? `<tr><th>Mètrica:</th><td>${unitat}</td></tr>` : ''}</table>` });
    fontOferta();
  },
};
