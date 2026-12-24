// Pàgina d'una comarca o d'una corona de l'Estudi d'Oferta: tria de zona, apartat i edició, i la descripció de l'habitatge.
import { carregaOferta, edicioTriada, fontOferta, marcaApartat, noms, triaApartat, triaEdicio } from './oferta.js';
import { plantilla } from './oferta_plantilla.js';
import { barraSeleccio, desplegable, info, llegeix, subtitol } from './ui.js';

export const paginaZona = ({ titol, camp, etiqueta, defecte, nomTitol, ordre = null }) => ({
  titol,
  titolDe: () => `${titol} · Oferta`,
  async prepara() { const [P, D] = await Promise.all([plantilla(), carregaOferta()]); return { P, D }; },
  pinta({ P, D }) {
    const ed = edicioTriada(), totes = noms(D.files, camp), ja = llegeix('lloc', totes, defecte), ara = noms(D.perEdicio[ed], camp);
    let g, apartat;
    if (ara.length && !ara.includes(ja) && totes.includes(ja)) ara.push(ja);
    const op = ordre ? ordre.filter(x => ara.includes(x)) : ara.sort();
    barraSeleccio(() => {
      if (op.length) { g = desplegable('lloc', op, { defecte: op.includes(defecte) ? defecte : op[0], etiqueta, lupa: true }); apartat = triaApartat('apartat', P.apartatsTerritori); }
      triaEdicio();
    });
    marcaApartat();
    if (g) { subtitol(nomTitol(g)); P.descripcio(D, camp, g, ed, apartat); } else info(`No hi ha dades per a ${ed}.`);
    fontOferta();
  },
});
