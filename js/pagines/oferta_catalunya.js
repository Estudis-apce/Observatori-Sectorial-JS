// Estudi d'Oferta Obra Nova · Catalunya, amb les seves províncies i àmbits.
import { carregaOferta, edicioTriada, fontOferta, noms, triaApartat, triaEdicio } from '../oferta.js';
import { barraSeleccio, llegeix, oblida, TOT_CATALUNYA, triaTerritori } from '../ui.js';
import { plantilla } from '../oferta_plantilla.js';

function territoris(D) {
  const ed = edicioTriada(), prov = noms(D.perEdicio[ed], 'prov'), amb = noms(D.perEdicio[ed], 'amb'), terr = llegeix('terr', [TOT_CATALUNYA, ...prov, ...amb]);
  return { ed, prov, amb, terr, tot: terr === TOT_CATALUNYA };
}

export default {
  titol: 'Catalunya',
  titolDe: () => 'Catalunya · Oferta',
  async prepara() {
    const [P, D] = await Promise.all([plantilla(), carregaOferta()]), { ed, tot } = territoris(D), apartats = P.apartatsCatalunya(ed);
    return { P, D: tot && llegeix('apartat', apartats) === apartats[0] ? await carregaOferta({ mapa: true }) : D };   // els mapes només són a la introducció
  },
  pinta({ P, D }) {
    const { ed, prov, amb, terr, tot } = territoris(D);
    let apartat;
    barraSeleccio(() => {
      triaTerritori('terr', prov, amb, (abans, ara) => { if ((abans === TOT_CATALUNYA) !== (ara === TOT_CATALUNYA)) P.canviTerritori(ara !== TOT_CATALUNYA, oblida, llegeix); });
      apartat = tot ? triaApartat('apartat', P.apartatsCatalunya(ed)) : triaApartat('apartat_terr', P.apartatsTerritori);
      triaEdicio();
    });
    if (tot) P.catalunya(D, ed, apartat); else P.territori(D, ed, apartat, terr, prov.includes(terr));
    fontOferta();
  },
};
