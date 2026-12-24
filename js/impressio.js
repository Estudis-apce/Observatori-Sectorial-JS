// Impressió: la pantalla sencera en A4, amb tots els gràfics dibuixats, en clar i a l'amplada del paper.
import { pintaTots, redibuixa } from './grafics.js';
import { mapes } from './mapa.js';

let abans = null;            // tema que hi havia, mentre dura la impressió
const mapa = () => mapes.forEach(m => { if (m.div.isConnected) m.map.invalidateSize({ animate: false }); });
function prepara() {
  if (abans) return;
  const d = document.documentElement; abans = d.dataset.theme || 'light'; d.dataset.theme = 'light'; d.classList.add('imprimint'); d.classList.toggle('estret', innerWidth <= 640); mapa(); redibuixa(true);
}
function acaba() {
  if (!abans) return;
  const d = document.documentElement; d.dataset.theme = abans; abans = null; d.classList.remove('imprimint', 'estret'); mapa(); redibuixa(false);
}
addEventListener('beforeprint', prepara); addEventListener('afterprint', acaba);
/** Amb Ctrl+P s'espera que els gràfics estiguin a punt. Des del menú del navegador es fa el que es pot. */
export async function imprimeix() {
  prepara();
  try { await Promise.race([pintaTots(), new Promise(fet => { setTimeout(fet, 6000); })]); print(); } finally { acaba(); }
}
