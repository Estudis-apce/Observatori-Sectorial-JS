// Pàgines, regions i controls. L'estat de cada control és el seu «slug» (el mateix text que va a l'adreça de la pàgina).
import { esc, senseAccents } from './format.js';

export const slug = v => senseAccents(String(v).replace(/[·–—]/g, ' ')).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const estat = {};                 // clau -> slug triat
let registre = new Map();                // clau -> {valor, defecte, regio} dels controls que hi ha a la pantalla
const pila = [];                         // contenidors oberts
let regioActual = null;
export const netejadors = [];            // funcions que alliberen el que es treu de la pantalla (gràfics, mapes)

export const el = (nom, atr = {}, ...fills) => {
  const e = document.createElement(nom);
  for (const [k, v] of Object.entries(atr)) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'html') e.innerHTML = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'class') e.className = v; else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...fills.filter(f => f !== null && f !== undefined));
  return e;
};

/* ---- Contenidors ---------------------------------------------------------------------------------------------------- */
export const lloc = () => pila[pila.length - 1];
export function dins(cont, fn) { pila.push(cont); try { return fn(cont); } finally { pila.pop(); } }
export function afegeix(e) { lloc().append(e); return e; }
export const html = (text, classe = 'md') => afegeix(el('div', { class: classe, html: text }));
export const caixa = (classe, fn) => { const c = afegeix(el('div', { class: classe })); if (fn) dins(c, fn); return c; };
/** Columnes: columnes([1, 1], fn, fn...) */
export function columnes(pesos, ...fns) {
  const c = afegeix(el('div', { class: 'cols', style: `--cols:${pesos.map(p => `minmax(0,${p}fr)`).join(' ')}` }));
  pesos.forEach((_, i) => { const d = el('div', { class: 'col' }); c.append(d); if (fns[i]) dins(d, fns[i]); });
  return [...c.children];
}
/** part: és el títol d'una part de la pantalla, no el del territori. */
export const subtitol = (t, part = false) => afegeix(el('div', { class: `titol${part ? ' part' : ''}` }, el('h3', {}, t)));
export const anyLinia = t => html(esc(t), 'any-linia');
export const nota = t => html(t, 'nota');
export const font = t => { if (t) nota(`Font: ${esc(t)}`).classList.add('font'); };
export const info = (t, tipus = 'info') => html(esc(t), `avis avis-${tipus}`);
export const separador = () => afegeix(el('hr', { class: 'sep' }));

/** Tros de pantalla que es torna a pintar sol quan canvia un control de dins. */
export function regio(classe, fn) {
  const r = { el: afegeix(el('div', { class: `regio ${classe || ''}` })), fn, pare: regioActual };
  pintaRegio(r); return r;
}
function pintaRegio(r) {
  const abans = regioActual; regioActual = r;
  try { dins(r.el, () => r.fn()); } finally { regioActual = abans; }
}
const esDe = (r, mare) => { for (; r; r = r.pare) if (r === mare) return true; return false; };
export function repintaRegio(r) {
  r.el.style.minHeight = `${r.el.offsetHeight}px`;
  for (const [k, v] of registre) if (esDe(v.regio, r)) registre.delete(k);
  neteja(r.el); r.el.replaceChildren(); pintaRegio(r);
  requestAnimationFrame(() => { r.el.style.minHeight = ''; });
}
export const neteja = e => netejadors.forEach(f => f(e));

/* ---- Estat i canvis ---------------------------------------------------------------------------------------------------- */
let enCanviar = () => {};
export const quanCanvii = f => { enCanviar = f; };
// Cada pàgina té les seves tries: les claus porten el nom de la pàgina al davant (a l'adreça, no).
let prefix = '';
export const posaPrefix = p => { prefix = p; };
const clauDe = c => `${prefix}.${c}`;
/** Valor recordat d'un control abans de pintar-lo. */
export const llegeix = (clau, valors, defecte = valors[0]) => valors.find(x => slug(x) === estat[clauDe(clau)]) ?? defecte;
/** Oblida la tria d'un control o, amb `valor`, la canvia sense tornar a pintar. */
export const oblida = (clau, valor = null) => { if (valor === null) delete estat[clauDe(clau)]; else estat[clauDe(clau)] = slug(valor); };
/** Desa la tria i torna a pintar la regió del control (o tota la pàgina). nou: crea una entrada a l'historial del navegador. */
export function canvia(clau, valor, { r = null, nou = true, focus = clau } = {}) {
  if (clau) estat[clauDe(clau)] = slug(valor);
  enCanviar({ regio: r, nou, focus });
}
/** Valor triat d'un control: el recordat si encara és a la llista; si no, el per defecte. */
export function triat(clau, valors, defecte = valors[0]) {
  const v = llegeix(clau, valors, defecte);
  // Si la tria recordada ja no és a la llista, es queda la que es veu (com la web en Streamlit).
  if (estat[clauDe(clau)] !== undefined && valors.length && !valors.some(x => slug(x) === estat[clauDe(clau)])) estat[clauDe(clau)] = slug(v);
  registre.set(clau, { valor: slug(v), defecte: slug(defecte), regio: regioActual });
  return v;
}
/** Valor lliure (un número o un text) d'un camp. */
export function valorLliure(clau, defecte) {
  const v = estat[clauDe(clau)] ?? String(defecte);
  registre.set(clau, { valor: v, defecte: String(defecte), regio: regioActual });
  return v;
}
export function canviaLliure(clau, valor, op = {}) { estat[clauDe(clau)] = String(valor); canvia(null, null, { focus: `${clau}_mes`, ...op }); }
export const comencaPintura = () => { registre = new Map(); };
/** Part de l'adreça amb el que no és per defecte. */
export function parametres() {
  const p = [];
  for (const [k, v] of registre) if (v.valor !== v.defecte) p.push(`${k}=${encodeURIComponent(v.valor)}`);
  return p.join('&');
}
export const regioOberta = () => regioActual;

/* ---- Controls ------------------------------------------------------------------------------------------------------------- */
/** Botons d'una sola tria. opcions: textos o [valor, text]. */
export function segments(clau, opcions, { defecte, etiqueta = 'Opcions', centrat = false, nou = false, classe = '' } = {}) {
  const op = opcions.map(o => (Array.isArray(o) ? o : [o, o])), v = triat(clau, op.map(o => o[0]), defecte ?? op[0][0]), r = regioActual;
  const grup = el('div', { class: `segments${centrat ? ' centrat' : ''} ${classe}`, role: 'radiogroup', 'aria-label': etiqueta });
  op.forEach(([valor, text], i) => {
    const actiu = valor === v;
    grup.append(el('button', { type: 'button', role: 'radio', 'aria-checked': String(actiu), tabindex: actiu ? 0 : -1, 'data-clau': actiu ? clau : null,
      onclick: () => { if (!actiu) canvia(clau, valor, { r, nou }); },
      onkeydown: e => {
        const pas = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
        if (pas) { e.preventDefault(); canvia(clau, op[(i + pas + op.length) % op.length][0], { r, nou }); }
      } }, String(text)));
  });
  afegeix(grup);
  return v;
}

/** ◀ 2026 ▶ */
export function anyStepper(clau, anys, defecte) {
  const v = triat(clau, anys, defecte), i = anys.indexOf(v), r = regioActual;
  const boto = (text, pas, nom) => el('button', { type: 'button', disabled: !(i + pas in anys), 'aria-label': nom, 'data-clau': `${clau}${pas}`,
    onclick: () => canvia(clau, anys[i + pas], { r, focus: `${clau}${pas}` }) }, text);
  afegeix(el('div', { class: 'any-stepper', role: 'group', 'aria-label': 'Any' }, boto('◀', -1, 'Any anterior'), el('span', { 'aria-live': 'polite' }, String(v)), boto('▶', 1, 'Any següent')));
  return v;
}

/** Desplegable amb cerca. opcions: textos o [valor, text, text secundari]. enTriar substitueix el canvi d'estat. */
export function desplegable(clau, opcions, { defecte, etiqueta = '', lupa = false, nou = true, mostraEtiqueta = false, classe = '', enTriar = null } = {}) {
  const op = opcions.map(o => (Array.isArray(o) ? o : [o, String(o)])), v = triat(clau, op.map(o => o[0]), defecte ?? op[0][0]), r = regioActual;
  const text = op.find(o => o[0] === v)[1], id = `l-${clau}`;
  const camp = el('input', { type: 'text', role: 'combobox', autocomplete: 'off', spellcheck: 'false', 'aria-expanded': 'false', 'aria-controls': id, 'aria-label': etiqueta, 'data-clau': clau });
  camp.value = text;
  const llista = el('ul', { id, role: 'listbox', hidden: true }), fletxa = el('span', { class: 'fletxa', 'aria-hidden': 'true' });
  const c = el('div', { class: `desplegable${lupa ? ' amb-lupa' : ''} ${classe}` }, camp, fletxa, llista);
  let visibles = [], pos = -1;
  const marca = i => {
    pos = i; [...llista.children].forEach((li, k) => li.classList.toggle('actiu', k === i));
    const li = llista.children[i]; if (li) { li.scrollIntoView({ block: 'nearest' }); camp.setAttribute('aria-activedescendant', li.id); }
  };
  const tanca = () => { llista.hidden = true; c.classList.remove('obert'); camp.setAttribute('aria-expanded', 'false'); camp.removeAttribute('aria-activedescendant'); camp.value = text; };
  const tria = o => { tanca(); if (enTriar) enTriar(o[0]); else if (o[0] !== v) canvia(clau, o[0], { r, nou }); };
  const omple = q => {
    const b = senseAccents(q).trim();
    visibles = b ? op.map(o => [o, senseAccents(o[1]).indexOf(b)]).filter(x => x[1] >= 0).sort((x, y) => (x[1] > 0) - (y[1] > 0)).map(x => x[0]) : op;
    llista.replaceChildren(...visibles.map((o, i) => el('li', { id: `${id}-${i}`, role: 'option', 'aria-selected': String(o[0] === v), onmousedown: e => { e.preventDefault(); tria(o); } }, o[1],
      o[2] ? el('small', {}, o[2]) : null)));
    if (!visibles.length) llista.append(el('li', { class: 'cap' }, 'Cap resultat'));
    camp.removeAttribute('aria-activedescendant'); marca(!visibles.length ? -1 : b ? 0 : visibles.findIndex(o => o[0] === v));
  };
  const mostra = q => { llista.hidden = false; c.classList.add('obert'); camp.setAttribute('aria-expanded', 'true'); omple(q); };
  const obre = () => { if (llista.hidden) { mostra(''); camp.select(); } };
  camp.addEventListener('mousedown', () => { if (!llista.hidden && camp.value === text) setTimeout(tanca); else setTimeout(obre); });
  camp.addEventListener('input', () => mostra(camp.value));
  camp.addEventListener('blur', tanca);
  camp.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (llista.hidden) obre(); else marca(Math.min(Math.max(pos + (e.key === 'ArrowDown' ? 1 : -1), 0), visibles.length - 1)); }
    else if (e.key === 'Enter') { e.preventDefault(); if (llista.hidden) obre(); else if (visibles[pos]) tria(visibles[pos]); }
    else if (e.key === 'Escape') tanca();
  });
  fletxa.addEventListener('mousedown', e => { e.preventDefault(); if (llista.hidden) { camp.focus(); obre(); } else tanca(); });
  afegeix(mostraEtiqueta && etiqueta ? el('div', { class: 'camp' }, el('span', { class: 'camp-nom' }, etiqueta), c) : c);
  return v;
}

/** Botó que obre un panell. */
let obert = null;
export const tancaPanell = () => { if (obert) { obert.pan.remove(); obert.boto.setAttribute('aria-expanded', 'false'); obert = null; } };
document.addEventListener('mousedown', e => { if (obert && !obert.pan.contains(e.target) && !obert.boto.contains(e.target)) tancaPanell(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && obert) { const b = obert.boto; tancaPanell(); b.focus(); } });
export function panell(text, classeBoto, classePanell, omple, clau) {
  const boto = el('button', { type: 'button', class: `boto-panell ${classeBoto}`, 'aria-haspopup': 'dialog', 'aria-expanded': 'false', 'data-clau': clau },
    el('span', {}, text), el('span', { class: 'fletxa', 'aria-hidden': 'true' }));
  boto.addEventListener('click', () => {
    const era = obert && obert.boto === boto; tancaPanell(); if (era) return;
    const pan = el('div', { class: `nav-panell ${classePanell}`, role: 'dialog', 'aria-label': text }); omple(pan); document.body.append(pan);
    const b = boto.getBoundingClientRect(), w = pan.offsetWidth, W = document.documentElement.clientWidth;
    pan.style.left = `${Math.max(8, Math.min(b.left + b.width / 2 - w / 2, W - w - 8))}px`;
    if (boto.closest('.barra-nav')) { const h = Math.min(Math.max(220, innerHeight - b.bottom - 16), innerHeight - 16); pan.style.position = 'fixed'; pan.style.top = `${Math.min(b.bottom + 6, innerHeight - h - 8)}px`; pan.style.maxHeight = `${h}px`; }
    else pan.style.top = `${b.bottom + scrollY + 6}px`;
    obert = { pan, boto }; boto.setAttribute('aria-expanded', 'true');
    const actiu = pan.querySelector('[aria-current]') || pan.querySelector('button'); if (actiu) actiu.focus({ preventScroll: true });
  });
  return afegeix(boto);
}
const botoPanell = (text, actiu, fn) => el('button', { type: 'button', 'aria-current': actiu ? 'true' : null, onclick: fn }, text);

let baixaPendent = false;
/** Indicador triat: botó amb totes les opcions agrupades. grups: [[títol, [[valor, text]]]]; el valor és un text («Venda · Producció»). */
export function triaIndicador(clau, grups, { baixa = false, defecte } = {}) {
  const op = grups.flatMap(g => g[1]), v = triat(clau, op.map(o => o[0]), defecte ?? op[0][0]), r = regioActual;
  panell(op.find(o => o[0] === v)[1], 'principal', grups.length === 1 ? 'sol' : '', pan => {
    pan.style.setProperty('--n', grups.length);
    grups.forEach(([titol, opcions]) => pan.append(el('div', { class: 'nav-col' }, el('div', { class: 'nav-grup' }, titol),
      ...opcions.map(([valor, text]) => botoPanell(text, valor === v, () => { tancaPanell(); baixaPendent = baixa; canvia(clau, valor, { r }); })))));
  }, clau);
  return v;
}
/** Després de triar un apartat, deixa a la vista on comença (.apartat-inici). */
export function baixaAApartat() {
  if (!baixaPendent) return;
  baixaPendent = false;
  requestAnimationFrame(() => {
    const a = document.querySelector('.apartat-inici'); if (!a) return;
    const y = a.getBoundingClientRect().top;
    if (y < parseFloat(getComputedStyle(a).scrollMarginTop) - 10 || y > innerHeight * 0.6) a.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
}

export const TOT_CATALUNYA = 'Catalunya', PROVINCIES = ['Barcelona', 'Girona', 'Tarragona', 'Lleida'];
export const AMBITS = ['Alt Pirineu i Aran', 'Camp de Tarragona', 'Comarques centrals', 'Comarques gironines', 'Metropolità', 'Penedès', 'Ponent', "Terres de l'Ebre"];
/** Territori de Catalunya: tot Catalunya, una província o un àmbit. enTriar(abans, ara) s'executa abans de repintar. */
export function triaTerritori(clau, provincies, ambits, enTriar = () => {}) {
  const v = triat(clau, [TOT_CATALUNYA, ...provincies, ...ambits], TOT_CATALUNYA), r = regioActual;
  panell(v === TOT_CATALUNYA ? v : `${provincies.includes(v) ? 'Província' : 'Àmbit'} · ${v}`, 'territori', 'terr', pan => {
    pan.style.setProperty('--n', 2);
    const boto = n => botoPanell(n, n === v, () => { tancaPanell(); if (n !== v) { enTriar(v, n); canvia(clau, n, { r }); } });
    pan.append(el('div', { class: 'nav-tot' }, boto(TOT_CATALUNYA)));
    [['Províncies', provincies], ['Àmbits territorials', ambits]].forEach(([t, noms]) => pan.append(el('div', { class: 'nav-col' }, el('div', { class: 'nav-grup' }, t), ...noms.map(boto))));
  }, clau);
  return v;
}

/** Barra de selecció fixa: els filtres al panell i, a la seva dreta, el que canvia de mode. */
export const barraSeleccio = (filtres, fila = null) => caixa('barra-nav', () => { if (filtres) caixa('filtres', filtres); if (fila) fila(); });

/** Interruptor en forma de botó. */
export function commutador(clau, text, { defecte = false, nou = true } = {}) {
  const v = triat(clau, ['no', 'si'], defecte ? 'si' : 'no') === 'si', r = regioActual;
  afegeix(el('button', { type: 'button', class: 'commutador', role: 'switch', 'aria-checked': String(v), 'data-clau': clau, onclick: () => canvia(clau, v ? 'no' : 'si', { r, nou }) }, text));
  return v;
}
export const boto = (text, fn, classe = '', atr = {}) => afegeix(el('button', { type: 'button', class: `boto ${classe}`, onclick: fn, ...atr }, text));

/** Els triats d'una tria múltiple, abans de pintar-la o després (sense repetits i fins al màxim, encara que l'adreça en porti més). */
export const triats = (clau, opcions, defecte, maxim = 15) => [...new Set((estat[clauDe(clau)] ?? defecte.map(slug).join('_')).split('_').map(s => opcions.find(o => slug(o) === s)).filter(o => o !== undefined))].slice(0, maxim);
export const posaTriats = (clau, llista, op) => canviaLliure(clau, llista.map(slug).join('_') || '-', op);
/** Tria múltiple: etiquetes amb els triats i un desplegable per afegir-ne. defecte: els que surten mentre no es toca; ofereix: els que es poden afegir ara. */
export function multiple(clau, opcions, defecte, { etiqueta = '', maxim = 99, text = x => x, nou = false, ofereix = opcions } = {}) {
  valorLliure(clau, defecte.map(slug).join('_'));
  const r = regioActual, llegeixTriats = () => triats(clau, opcions, defecte, maxim), ara = llegeixTriats();
  // Es canvia sobre el que hi ha triat en fer clic: si es toca dos cops seguits, la pantalla encara pot ser l'anterior.
  const desa = canvi => posaTriats(clau, canvi(llegeixTriats()), { r, nou });
  caixa('multiple', () => {
    if (etiqueta) afegeix(el('span', { class: 'camp-nom' }, etiqueta));
    caixa('multiple-files', () => {
      ara.forEach(t => afegeix(el('span', { class: 'etiqueta' }, text(t), el('button', { type: 'button', 'aria-label': `Treu ${text(t)}`, onclick: () => desa(l => l.filter(x => x !== t)) }, '×'))));
      const resta = ofereix.filter(o => !ara.includes(o));
      if (resta.length && ara.length < maxim) desplegable(`${clau}_mes`, [['', ara.length ? 'Afegeix…' : 'Tria…'], ...resta.map(o => [o, text(o)])], { etiqueta: etiqueta || 'Afegeix', lupa: true, enTriar: o => { if (o !== '') desa(l => [...l.filter(x => x !== o), o]); } });
    });
  });
  return ara;
}
