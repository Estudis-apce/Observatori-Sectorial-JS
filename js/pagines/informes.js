// Informe de Mercat i Sectorial: l'informe en PDF de cada municipi i els informes publicats.
import { base, json } from '../dades.js';
import { esc } from '../format.js';
import { afegeix, boto, caixa, desplegable, el, html, subtitol } from '../ui.js';

const WEB = 'https://apcebcn.cat/wp-content/uploads/';
const CONJUNTURA = () => [
  ['Informe estadístic de conjuntura', 'Informe-estadistic-conjuntura.jpg', base.informe_conjuntura],
  ['Nota de conjuntura mensual', 'Nota-conjuntura-mensual_2026-11.jpg', `${WEB}2026/12/Novembre_nota26_CAT.pdf`],
  ['Nota de conjuntura no residencial', 'Nota-no-residencial_2026-1S.jpg', `${WEB}2026/10/32-Conjuntura-no-residencial_1r_SEM_2026-CAT.pdf`],
  ['Nota de conjuntura de lloguer', 'Nota-lloguer_2026T2.jpg', `${WEB}2026/11/30-Nota-de-lloguer-26T2_CAT.pdf`]];
const SECTORIALS = [[2025, '2026/07/Informe-Sectorial-2025.pdf'], [2024, '2025/07/Informe-Sectorial-2024.pdf'], [2023, '2024/08/Informe-Sectorial-2023.pdf'], [2022, '2023/07/informe-sectorial-2022.pdf']]
  .map(([any, url]) => [`Informe Sectorial ${any}`, `Informe-sectorial-CATALUNYA_${any}_FINAL.jpg`, WEB + url]);

const $ = s => document.querySelector(`#pagina ${s}`);
let visible = null;     // municipi que hi ha en pantalla
const seguits = () => base.municipis.filter(m => m[5]).map(m => m[0]);
let llest = null;       // l'últim informe generat, mentre duri la visita
let fent = null;        // el que s'està generant: {mun}; només compta l'últim que s'ha demanat

function mapa(g, mun, comarca, codi) {
  const m = g.municipis[codi], traç = (d, atr) => (d ? `<path d="${d}" ${atr}/>` : '');
  html(`<svg viewBox="-14 -14 ${g.ample + 28} ${Math.round(g.alt + 28)}" role="img" aria-label="Situació de ${esc(mun)} a Catalunya">${traç(g.contorn, 'fill="#C1571E" fill-opacity=".10"')}`
    + traç(g.limits, 'fill="none" stroke="#C1571E" stroke-opacity=".28" stroke-width=".6"') + traç(g.contorn, 'fill="none" stroke="#C1571E" stroke-width="2" stroke-linejoin="round"')
    + traç(g.comarques[comarca], 'fill="#E3A94C" fill-opacity=".85"') + (m ? `${traç(m[0], 'fill="#C1571E"')}<circle cx="${m[1]}" cy="${m[2]}" r="19" fill="none" stroke="#C1571E" stroke-width="3.5"/>` : '')
    + `</svg><div class="if-lloc"><b>${esc(mun)}</b> · ${esc(comarca)}</div>`, 'if-mapa');
}
/** Ventall de pàgines: la portada, amb el nom del municipi triat; les de darrere són de mostra. */
function pagines(mun) {
  html(`<img class="p3" src="recursos/informes/Mostra-informe_grafic.jpg" alt=""><img class="p2" src="recursos/informes/Mostra-informe_resum.jpg" alt="">
    <svg class="p1" viewBox="0 0 960 540" role="img" aria-label="Portada de l'informe de ${esc(mun)}" font-family="Arial, Helvetica, sans-serif" text-anchor="middle">
    <rect width="960" height="540" fill="#FDF9F2"/><rect width="960" height="11" fill="#2F4A38"/><image href="recursos/logos/APCE_mod_transparent.png" x="330" y="62" width="300" height="150"/>
    <text x="480" y="288" font-size="42" font-weight="700" fill="#2F4A38">INFORME DE MERCAT RESIDENCIAL</text><text x="480" y="348" font-size="${mun.length <= 24 ? 40 : 32}" font-weight="700" fill="#C1571E">${esc(mun.toUpperCase())}</text>
    <rect x="170" y="386" width="620" height="2" fill="#34231A" fill-opacity=".18"/><text x="480" y="430" font-size="21" fill="#34231A">Elaborat per APCE Catalunya</text>
    <text x="480" y="470" font-size="19" fill="#C1571E">www.apcebcn.cat</text><rect y="529" width="960" height="11" fill="#C1571E"/></svg>`, 'if-pagines');
}
function targetaLlest(zona) {
  const mb = llest.pdf.size / 1048576, mida = mb >= 1 ? `${mb.toFixed(1).replace('.', ',')} MB` : `${Math.round(llest.pdf.size / 1024)} KB`;
  zona.replaceChildren(el('div', { class: 'informe-llest', html: `<span class="informe-llest-icona">✔</span><span><b>Informe llest</b> · ${esc(llest.mun)}<br><small>PDF · ${mida}</small></span>` }),
    el('div', { class: 'centre' }, el('a', { class: 'boto principal gran', href: llest.adreca, download: llest.nom }, '⬇ Descarregar el PDF')));
}
const espera = mun => { const b = $('.if-tria .boto'); if (b) b.disabled = true; $('.zona-informe').replaceChildren(el('div', { class: 'esperant', role: 'status' }, el('i'), `Generant l'informe de ${mun}…`)); };
async function genera(mun) {
  const meu = fent = { mun }; espera(mun);
  try {
    const r = await (await import('../informe_pdf.js')).informe(mun);
    if (fent !== meu) return;      // mentrestant se n'ha demanat un altre
    fent = null; const vell = llest; if (vell) URL.revokeObjectURL(vell.adreca);
    llest = { ...r, adreca: URL.createObjectURL(r.pdf) };
    if (visible === mun && $('.zona-informe')) targetaLlest($('.zona-informe'));
    else if (vell && visible === vell.mun && $('.zona-informe')) $('.zona-informe').replaceChildren();   // el seu enllaç ja no val
  } catch (e) {
    console.error(e); if (fent !== meu) return;
    fent = null; if (visible === mun && $('.zona-informe')) $('.zona-informe').replaceChildren(el('div', { class: 'avis avis-error' }, `No s'ha pogut generar el PDF per a ${mun}. Comprova la connexió i torna-ho a provar.`));
  } finally { const b = $('.if-tria .boto'); if (b && !(fent && fent.mun === visible)) b.disabled = false; }
}
const miniatures = llista => caixa('informes', () => llista.forEach(([titol, img, url]) => {
  const dins = [el('img', { src: `recursos/informes/${img}`, alt: '', loading: 'lazy' }), el('span', {}, titol)];
  afegeix(url ? el('a', { class: 'informe', href: url, target: '_blank', rel: 'noopener noreferrer' }, ...dins) : el('div', { class: 'informe' }, ...dins));
}));

export default {
  titol: 'Informe de Mercat i Sectorial',
  prepara: () => json('geo/informe.json'),
  pinta(g) {
    let mun;
    const zona = el('div', { class: 'zona-informe', 'aria-live': 'polite' });
    caixa('if-franja', () => {
      const m = caixa('if-col');
      caixa('if-col if-centre', () => {
        html('Informe de mercat residencial', 'if-titol');
        caixa('if-tria', () => { mun = desplegable('mun', seguits(), { defecte: 'Barcelona', etiqueta: 'Municipi', lupa: true }); boto('📄 Generar informe PDF', () => genera(mun), 'principal'); });
        html('Producció · Compravendes · Preus · Lloguer · Superfície · Demografia', 'if-continguts');
      });
      const [, codi, comarca] = base.municipis.find(x => x[0] === mun), v = caixa('if-col');
      m.append(...ompleA(() => mapa(g, mun, comarca, codi))); v.append(...ompleA(() => pagines(mun)));
    });
    afegeix(zona); visible = mun;
    if (fent && fent.mun === mun) requestAnimationFrame(() => fent && fent.mun === visible && espera(mun)); else if (llest && llest.mun === mun) targetaLlest(zona);
    subtitol('INFORMES DE CONJUNTURA DEL SECTOR'); miniatures(CONJUNTURA());
    subtitol('INFORMES SECTORIALS APCE'); miniatures(SECTORIALS);
  },
};
/** Pinta un tros a part i en torna els elements. */
function ompleA(fn) { const c = caixa('', fn); c.remove(); return [...c.childNodes]; }
