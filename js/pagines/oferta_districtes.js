// Estudi d'Oferta Obra Nova · Districtes de Barcelona.
import { carregaOferta, edicioTriada, filtra, fontOferta, noms, triaApartat, triaEdicio } from '../oferta.js';
import { plantilla } from '../oferta_plantilla.js';
import { barraSeleccio, desplegable, info, llegeix, subtitol } from '../ui.js';

export default {
  titol: 'Districtes de Barcelona',
  titolDe: () => 'Districtes de Barcelona · Oferta',
  async prepara() { const [P, D] = await Promise.all([plantilla(), carregaOferta()]); return { P, D }; },
  pinta({ P, D }) {
    const ed = edicioTriada(), amb = noms(D.perEdicio[ed], 'dis'), ja = llegeix('lloc', noms(D.files, 'dis'), amb[0]); let g, apartat;
    barraSeleccio(() => {
      if (amb.length) { g = desplegable('lloc', amb.includes(ja) ? amb : [...amb, ja].sort(), { defecte: amb[0], etiqueta: 'Districte', lupa: true }); apartat = triaApartat('apartat', P.apartatsZona(ed)); }
      triaEdicio();
    });
    const z = g ? filtra(D.perEdicio[ed], 'dis', g) : [];
    subtitol(g ? `Districte de ${g}` : 'Districtes de Barcelona');
    if (!g) info('No hi ha districtes de Barcelona disponibles a la base de dades.', 'avis');
    else if (z.length) P.zona(D, ed, apartat, 'Districtes de Barcelona', g, z); else info(`No hi ha oferta d'obra nova a ${g} a l'edició ${ed}.`);
    fontOferta();
  },
};
