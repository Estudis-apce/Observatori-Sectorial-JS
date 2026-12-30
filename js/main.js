// Arrencada, menús, adreces (#/secció/apartat?tries) i tema.
import { obreCerca } from './cerca.js';
import { carregaBase } from './dades.js';
import { plotly, titolsFora } from './grafics.js';
import { imprimeix } from './impressio.js';
import * as ui from './ui.js';

const ICONES = {
  mapa: 'M20.5 3l-.16.03L15 5.1 9 3 3.36 4.9c-.21.07-.36.25-.36.48V20.5c0 .28.22.5.5.5l.16-.03L9 18.9l6 2.1 5.64-1.9c.21-.07.36-.25.36-.48V3.5c0-.28-.22-.5-.5-.5M15 19l-6-2.11V5l6 2.11z',
  edifici: 'M17 11V3H7v4H3v14h8v-4h2v4h8V11zM7 19H5v-2h2zm0-4H5v-2h2zm0-4H5V9h2zm4 4H9v-2h2zm0-4H9V9h2zm0-4H9V5h2zm4 8h-2v-2h2zm0-4h-2V9h2zm0-4h-2V5h2zm4 12h-2v-2h2zm0-4h-2v-2h2zm0-4h-2V9h2z',
  document: 'M6 2c-1.1 0-2 .9-2 2v16c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V8l-6-6zm7 7V3.5L18.5 9z',
  calculadora: 'M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2m0 2v4h10V4H7m0 6v2h2v-2H7m4 0v2h2v-2h-2m4 0v2h2v-2h-2m-8 4v2h2v-2H7m4 0v2h2v-2h-2m4 0v4h2v-4h-2m-8 4v2h2v-2H7m4 0v2h2v-2h-2',
  catalunya: 'M2.0 19.9 L2.8 19.3 L2.5 18.8 L2.8 18.1 L2.3 16.8 L3.4 15.8 L3.1 13.8 L3.8 13.2 L3.1 12.1 L4.8 10.5 L4.5 9.9 L5.1 9.4 L5.8 6.6 L5.4 5.3 L5.8 4.2 L5.4 4.0 L5.0 3.0 L5.3 2.1 L7.8 2.7 L8.4 3.4 L9.6 3.3 L10.1 4.3 L10.2 5.7 L11.9 5.1 L13.2 5.5 L13.7 6.4 L15.3 5.7 L17.0 6.6 L17.9 6.5 L17.9 6.0 L19.6 5.3 L21.1 5.7 L21.2 6.5 L22.0 6.6 L21.6 7.4 L21.0 7.1 L20.7 7.5 L21.4 9.7 L21.1 10.5 L19.5 11.8 L15.3 14.0 L14.6 15.3 L7.2 17.5 L5.4 19.5 L6.5 20.2 L6.4 20.5 L5.1 21.6 L4.8 21.6 L4.7 21.4 L5.7 20.9 L4.8 21.0 L4.2 21.9 L2.8 21.0 L2.8 20.5 Z',
};
const icona = n => `<svg class="icona" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONES[n]}"/></svg>`;
// Cada apartat és un mòdul que es baixa quan s'obre.
const SECCIONS = [
  { nom: 'Indicadors Territorials', icona: 'catalunya', fora: true, pagines: [['Espanya', 'espanya'], ['Catalunya', 'catalunya'], ['Comarques', 'comarques'], ['Municipis', 'municipis'], ['Districtes de Barcelona', 'districtes'], ['Mapa interactiu', 'mapa']] },
  { nom: "Estudi d'Oferta Obra Nova", icona: 'edifici', pagines: 'oferta' },
  { nom: 'Informe de Mercat i Sectorial', icona: 'document', modul: 'informes' },
  // AMAGAT per decisió de l'usuari (24/12/2026), com a la web original: està fet i provat. Per mostrar-lo, treure les dues barres de la línia següent.
  // { nom: 'Viabilitat Financera', icona: 'calculadora', modul: 'viabilitat' },
];
SECCIONS.forEach(s => { s.slug = ui.slug(s.nom); });
const moduls = import.meta.url.replace(/main\.js.*$/, 'pagines/');
const $ = s => document.querySelector(s), arrel = $('#pagina');
let actual = null, torn = 0, carregant = false, novaEntrada = false;      // novaEntrada: hi ha una tria pendent d'anar a l'historial

function llegeixAdreca() {
  const [cami, consulta = ''] = location.hash.replace(/^#\/?/, '').split('?'), [s, p] = cami.split('/');
  const seccio = SECCIONS.find(x => x.slug === s) || SECCIONS[0], pagines = Array.isArray(seccio.pagines) ? seccio.pagines : null;
  const pagina = pagines ? pagines.find(x => ui.slug(x[0]) === p) || pagines[0] : null;
  return { seccio, pagina, consulta };
}
const adreca = (s, p) => `#/${s.slug}${p ? `/${ui.slug(p[0])}` : ''}`;

function pintaMenus({ seccio, pagina }) {
  $('.menu').innerHTML = SECCIONS.map(s => `<a href="${adreca(s, Array.isArray(s.pagines) ? s.pagines[0] : null)}"${s === seccio ? ' aria-current="page"' : ''}>${icona(s.icona)}<span>${s.nom}</span></a>`).join('');
  const sub = $('.submenu'); sub.hidden = !pagina;
  sub.classList.toggle('dues', !!pagina && seccio.pagines.length < 5);
  sub.innerHTML = pagina ? seccio.pagines.map(p => `<a href="${adreca(seccio, p)}"${p === pagina ? ' aria-current="page"' : ''}${p[0] === 'Mapa interactiu' ? ` class="a-part">${icona('mapa')}` : '>'}<span>${p[0]}</span></a>`).join('') : '';
}

/** Posa a l'adreça les tries de la pàgina que no són les per defecte. */
function escriuAdreca(nou) {
  const p = ui.parametres(), url = `${adreca(actual.seccio, actual.pagina)}${p ? `?${p}` : ''}`, estat = { tries: { ...ui.estat }, y: scrollY };
  if (nou && url !== location.hash) history.pushState(estat, '', url); else history.replaceState(estat, '', url);
}
/** Torna el focus al control que s'ha tocat; si ha quedat desactivat (primer o últim any), a l'altra fletxa. */
function enfoca(clau) {
  if (!clau) return;
  const troba = c => document.querySelector(`[data-clau="${CSS.escape(c)}"]:not(:disabled)`);
  (troba(clau) || troba(clau.endsWith('-1') ? clau.replace(/-1$/, '1') : clau.replace(/1$/, '-1')))?.focus({ preventScroll: true });
}
function error(e) {
  console.error(e); ui.neteja(arrel); arrel.replaceChildren();
  ui.dins(arrel, () => { ui.info("No s'ha pogut carregar aquesta pantalla. Comprova la connexió i torna-ho a provar.", 'error'); ui.boto('Torna-ho a provar', () => (actual ? mostra() : location.reload())); });
}

/** Pinta la pàgina actual. y: posició on ha de quedar (null: on és). */
async function mostra({ nou = false, y = null, focus = null } = {}) {
  const t = ++torn, { seccio, pagina } = actual;
  novaEntrada ||= nou;
  document.body.classList.add('treballant'); carregant = true;
  try {
    const modul = (await import(moduls + (pagina ? pagina[1] : seccio.modul) + '.js')).default;
    if (t !== torn) return;
    ui.posaPrefix(pagina ? pagina[1] : seccio.modul);
    const dades = await modul.prepara?.(); if (t !== torn) return;
    ui.tancaPanell(); titolsFora(!!seccio.fora); ui.comencaPintura();
    const full = ui.el('div', { class: 'full' }); ui.dins(full, () => modul.pinta(dades));
    arrel.style.minHeight = y === null ? `${arrel.offsetHeight}px` : ''; ui.neteja(arrel); arrel.replaceChildren(full);
    document.title = `${pagina ? `${modul.titolDe ? modul.titolDe() : pagina[0]} · ` : `${seccio.nom} · `}Observatori del Sector APCE`;
    escriuAdreca(novaEntrada); novaEntrada = false;
    if (y !== null) scrollTo({ top: y, behavior: 'instant' });
    enfoca(focus);
    ui.baixaAApartat(); requestAnimationFrame(() => { arrel.style.minHeight = ''; });
    document.body.dataset.pintat = String(t);
  } catch (e) { if (t === torn) error(e); } finally { if (t === torn) { carregant = false; arrel.inert = false; document.body.classList.remove('treballant'); } }
}

ui.quanCanvii(({ regio, nou, focus }) => {
  if (!regio || carregant) { history.replaceState({ ...history.state, y: scrollY }, ''); mostra({ nou, focus }); return; }
  try {
    ui.repintaRegio(regio); escriuAdreca(nou); enfoca(focus);
    document.body.dataset.pintat = String(++torn);
  } catch (e) { error(e); }
});

/** Obre l'adreça que hi ha a la barra del navegador. */
function obre(tries, y = 0) {
  const a = llegeixAdreca(); actual = a; novaEntrada = false;
  if (tries) { for (const k of Object.keys(ui.estat)) delete ui.estat[k]; Object.assign(ui.estat, tries); }
  const p = a.pagina ? a.pagina[1] : a.seccio.modul;
  if (a.consulta && !tries) for (const k of Object.keys(ui.estat)) if (k.startsWith(`${p}.`)) delete ui.estat[k];   // un enllaç mana sobre les tries anteriors
  if (a.consulta && !tries) for (const [k, v] of new URLSearchParams(a.consulta)) ui.estat[`${p}.${k}`] = v;
  ui.tancaPanell(); arrel.inert = true;      // els controls de la pàgina que se'n va ja no responen
  pintaMenus(a); return mostra({ y });
}
// «Ves al contingut»: porta el focus al contingut sense tocar l'adreça (#pagina es llegiria com una secció).
$('.salta').addEventListener('click', e => { e.preventDefault(); arrel.tabIndex = -1; arrel.focus({ preventScroll: true }); arrel.scrollIntoView(); });
addEventListener('popstate', e => obre(e.state && e.state.tries, e.state ? e.state.y : 0));
let espera; addEventListener('scroll', () => {
  $('.boto-amunt').classList.toggle('amagat', scrollY <= 300);
  clearTimeout(espera); espera = setTimeout(() => { if (history.state) history.replaceState({ ...history.state, y: scrollY }, ''); }, 200);
}, { passive: true });
$('.boto-amunt').addEventListener('click', () => scrollTo({ top: 0, behavior: 'smooth' }));

$('#cerca').addEventListener('click', obreCerca);
addEventListener('keydown', e => {
  if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey) return;
  const fes = { k: obreCerca, p: imprimeix }[e.key.toLowerCase()]; if (fes) { e.preventDefault(); fes(); }
});

const botoTema = $('#tema'), posaTema = () => botoTema.setAttribute('aria-checked', String(document.documentElement.dataset.theme === 'dark'));
botoTema.addEventListener('click', () => {
  const fosc = document.documentElement.dataset.theme !== 'dark'; document.documentElement.dataset.theme = fosc ? 'dark' : 'light';
  try { localStorage.setItem('tema', fosc ? 'dark' : 'light'); } catch { /* sense memòria */ }
  posaTema(); mostra();
});
posaTema();

carregaBase().then(b => {
  const o = SECCIONS[1]; o.pagines = (b.oferta?.pagines || ['Catalunya', 'Municipis', 'Districtes de Barcelona', 'Mapa interactiu']).map(n => [n, `oferta_${ui.slug(n).split('-')[0]}`]);
  return obre(history.state && history.state.tries, history.state ? history.state.y : 0);
}).then(() => { (window.requestIdleCallback || setTimeout)(() => plotly()); }).catch(error);
