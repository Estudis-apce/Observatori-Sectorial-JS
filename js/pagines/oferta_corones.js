// Estudi d'Oferta Obra Nova · Corones metropolitanes (només a la plantilla completa).
import { paginaZona } from '../oferta_zones.js';

export default paginaZona({ titol: 'Corones', camp: 'corona', etiqueta: 'Corona', defecte: 'Primera corona', nomTitol: g => `Corones metropolitanes · ${g}`,
  ordre: ['Barcelona', 'Primera corona', 'Segona corona', 'Tercera corona', 'Quarta corona', 'Cinquena corona'] });
