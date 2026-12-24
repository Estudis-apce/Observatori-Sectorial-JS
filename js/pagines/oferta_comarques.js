// Estudi d'Oferta Obra Nova · Comarques (només a la plantilla completa).
import { paginaZona } from '../oferta_zones.js';

export default paginaZona({ titol: 'Comarques', camp: 'comarca', etiqueta: 'Comarca', defecte: 'Barcelonès', nomTitol: g => `Comarca · ${g}` });
