// Estudi d'Oferta Obra Nova · Municipis.
import { carregaOferta, edicioTriada, filtra, fontOferta, municipisPerTriar, triaApartat, triaEdicio } from '../oferta.js';
import { plantilla } from '../oferta_plantilla.js';
import { barraSeleccio, desplegable, info, subtitol } from '../ui.js';

export default {
  titol: 'Municipis',
  titolDe: () => 'Municipis · Oferta',
  async prepara() { const [P, D] = await Promise.all([plantilla(), carregaOferta()]); return { P, D }; },
  pinta({ P, D }) {
    const ed = edicioTriada(); let g, apartat;
    barraSeleccio(() => {
      g = desplegable('lloc', municipisPerTriar(D, ed), { defecte: 'Barcelona', etiqueta: 'Municipi', lupa: true });
      apartat = triaApartat('apartat', P.apartatsZona(ed)); triaEdicio();
    });
    const z = filtra(D.perEdicio[ed], 'mun', g);
    subtitol(`Municipi de ${g}`);
    if (z.length) P.zona(D, ed, apartat, 'Municipis', g, z); else info(`No hi ha oferta d'obra nova a ${g} a l'edició ${ed}.`);
    fontOferta();
  },
};
