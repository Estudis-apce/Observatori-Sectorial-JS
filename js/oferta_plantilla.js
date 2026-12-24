// Plantilla de l'Estudi d'Oferta que toca segons l'edició publicada: la dels primers semestres o la completa.
import { esPrimerSemestre } from './oferta.js';
export const plantilla = async () => (await import(esPrimerSemestre() ? './oferta_1s.js' : './oferta_2s.js')).PLANTILLA;
