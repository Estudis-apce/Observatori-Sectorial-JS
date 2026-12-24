// Buscador general: porta a la pantalla de qualsevol municipi, comarca, àmbit, província o districte.
import { base } from './dades.js';
import { nomNatural, senseAccents } from './format.js';
import { AMBITS, el, PROVINCIES, slug, TOT_CATALUNYA } from './ui.js';

const IND = '#/indicadors-territorials/', OF = "#/estudi-d-oferta-obra-nova/", INFORME = '#/informe-de-mercat-i-sectorial', MAX = 40;
let llocs = null;
const clau = t => senseAccents(t.replace(/['’‘`´-]/g, ' ')).replace(/\s+/g, ' ').trim();
/** [nom, què és, text normalitzat, [[text de l'enllaç, adreça]]] */
function prepara() {
  const q = (cami, camp, nom) => `${cami}?${camp}=${slug(nom)}`, amb = base.oferta.llocs?.municipis || {}, dis = new Set((base.oferta.llocs?.districtes || []).map(slug)), l = [];
  const posa = (nom, tipus, ...enllacos) => l.push([nomNatural(nom), tipus, clau(nomNatural(nom)), enllacos.filter(Boolean)]);
  const terr = (nom, tipus) => posa(nom, tipus, ['Indicadors', q(`${IND}catalunya`, 'terr', nom)], ["Oferta d'obra nova", q(`${OF}catalunya`, 'terr', nom)]);
  posa('Espanya', 'País', ['Indicadors', `${IND}espanya?terr=espanya`]);
  terr(TOT_CATALUNYA, 'Comunitat autònoma'); AMBITS.forEach(a => terr(a, 'Àmbit territorial'));
  base.comarques.map(c => c[0]).sort().forEach(c => posa(c, 'Comarca', ['Indicadors', q(`${IND}comarques`, 'lloc', c)]));
  base.municipis.filter(m => m[5] || m[0] in amb).forEach(m => posa(m[0], `Municipi · ${m[2]}`, m[5] && ['Indicadors', q(`${IND}municipis`, 'lloc', m[0])],
    m[0] in amb && ["Oferta d'obra nova", q(`${OF}municipis`, 'lloc', amb[m[0]])], m[5] && ['Informe PDF', q(INFORME, 'mun', m[0])]));
  base.districtes.forEach(d => posa(d, 'Districte de Barcelona', ['Indicadors', q(`${IND}districtes-de-barcelona`, 'lloc', d)], dis.has(slug(d)) && ["Oferta d'obra nova", q(`${OF}districtes-de-barcelona`, 'lloc', d)]));
  PROVINCIES.forEach(p => terr(p, 'Província'));      // després dels municipis: qui escriu «Girona» sol buscar la ciutat
  return l;
}
/** Primer els que comencen pel que s'escriu; després, els que tenen una paraula que hi comença, i al final la resta. */
function busca(text) {
  const b = clau(text); if (!b) return [];
  const pes = t => { const sense = t.replace(/^(l |la |el |les |els |es )/, ''); return t === b || sense === b ? 0 : t.startsWith(b) || sense.startsWith(b) ? 1 : t.includes(` ${b}`) ? 2 : t.includes(b) ? 3 : 9; };
  return llocs.map((x, i) => [x, pes(x[2]), i]).filter(x => x[1] < 9).sort((x, y) => x[1] - y[1] || x[2] - y[2]).map(x => x[0]);
}

let finestra = null;
export function obreCerca() {
  if (!base || finestra?.open) return;
  llocs ||= prepara();
  if (!finestra) {
    const camp = el('input', { type: 'text', placeholder: 'Municipi, comarca, àmbit, província o districte', autocomplete: 'off', spellcheck: 'false', 'aria-label': 'Cerca un territori', role: 'combobox', 'aria-autocomplete': 'list', 'aria-expanded': 'true', 'aria-controls': 'cerca-llista' });
    const llista = el('ul', { id: 'cerca-llista', role: 'listbox', 'aria-label': 'Territoris' }), estat = el('p', { class: 'cerca-estat', role: 'status' });
    finestra = el('dialog', { class: 'cerca', 'aria-label': 'Cerca un territori' }, el('div', { class: 'cerca-cap' }, camp, el('button', { type: 'button', 'aria-label': 'Tanca', onclick: () => finestra.close() }, '✕')), estat, llista);
    let pos = 0;
    const marca = i => { pos = i; [...llista.children].forEach((li, k) => { li.classList.toggle('actiu', k === i); li.setAttribute('aria-selected', String(k === i)); }); if (llista.children[i]) camp.setAttribute('aria-activedescendant', `cerca-${i}`); else camp.removeAttribute('aria-activedescendant'); llista.children[i]?.scrollIntoView({ block: 'nearest' }); };
    const pinta = () => {
      const r = busca(camp.value);
      llista.replaceChildren(...r.slice(0, MAX).map(([nom, tipus, , enllacos], i) => el('li', { id: `cerca-${i}`, role: 'option' }, el('div', {}, el('b', {}, nom), el('small', {}, tipus)), el('span', {}, ...enllacos.map(([t, a]) => el('a', { href: a }, t))))));
      estat.textContent = !camp.value.trim() ? '' : !r.length ? 'Cap resultat' : r.length > MAX ? `${r.length} resultats: escriu una mica més` : r.length === 1 ? '1 resultat' : `${r.length} resultats`;
      llista.scrollTop = 0; marca(0);
    };
    camp.addEventListener('input', pinta);
    camp.addEventListener('keydown', e => {
      const n = llista.children.length;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (n) marca(Math.min(Math.max(pos + (e.key === 'ArrowDown' ? 1 : -1), 0), n - 1)); }
      else if (e.key === 'Enter') { e.preventDefault(); llista.children[pos]?.querySelector('a')?.click(); }
    });
    finestra.addEventListener('click', e => { if (e.target === finestra || (e.target.closest('a') && !e.ctrlKey && !e.metaKey && !e.shiftKey)) finestra.close(); });
    finestra.obre = () => { camp.value = ''; pinta(); finestra.showModal(); camp.focus(); };
    document.body.append(finestra);
  }
  finestra.obre();
}
