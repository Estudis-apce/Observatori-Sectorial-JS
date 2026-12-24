// Colors: l'únic lloc on es defineixen els dels gràfics, els mapes i el PDF. El color segueix el concepte (total, nou, segona mà...).
export const TERRACOTA = '#C1571E', BLAU = '#3373C4', VERD = '#0E9A80', DAURAT = '#D09400', VIOLETA = '#7656B8', ROSA = '#C2487A';
export const TOTAL = '#4A3B32';     // totals i territori de referència (Catalunya, Espanya)
export const CONTEXT = '#BFAF9F';   // any anterior, resta d'un rànquing, «Sense dades»
export const ACCENT = '#E3A94C', TEXT = '#34231A', FONS = '#FDF9F2', VERD_MARCA = '#2F4A38';
export const RAMPA = ['#E49C6C', '#D77C41', '#C1571F', '#A24619', '#823613', '#62280D'];
export const PALETA = [TERRACOTA, BLAU, VERD, DAURAT, VIOLETA, ROSA];

const FOSC = Object.fromEntries([
  [TERRACOTA, '#D96C2C'], [BLAU, '#4A8BD8'], [VERD, '#1FA68B'], [DAURAT, '#BF8A00'], [VIOLETA, '#8367CC'], [ROSA, '#D86A96'], [TOTAL, '#E8D9C8'],
  [CONTEXT, '#6E6258'], ...['#8A421B', '#AD5022', '#CC6229', '#E08149', '#EFA374', '#F9C9A8'].map((c, i) => [RAMPA[i], c]), ['#4A1E0A', '#FFE0CC']]);

export const TEMES = {
  light: { bg: '#FDF9F2', surfaceSolid: '#ffffff', primary: '#C1571E', accent: '#E3A94C', text: '#34231A', textInverse: '#ffffff', border: 'rgba(193, 87, 30, 0.18)', borderStrong: 'rgba(193, 87, 30, 0.28)' },
  dark: { bg: '#17130f', surfaceSolid: '#251d16', primary: '#e0975a', accent: '#5a3518', text: '#f2e6d8', textInverse: '#1a120b', border: 'rgba(224, 151, 90, 0.32)', borderStrong: 'rgba(224, 151, 90, 0.46)' },
};
export const tema = () => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');
export const paletaTema = () => TEMES[tema()];
/** Equivalent d'un color (o d'una llista) en mode fosc. */
export const aFosc = c => (Array.isArray(c) ? c.map(aFosc) : typeof c === 'string' ? FOSC[c.toUpperCase()] || c : c);

/** n colors de la rampa terracota, de clar a fosc. */
export function rampaOrdinal(n) {
  if (n <= 1) return [RAMPA[2]].slice(0, n);
  const k = RAMPA.length;
  return Array.from({ length: n }, (_, i) => (n <= k ? RAMPA[Math.floor(i * (k - 1) / (n - 1) + 0.5)] : RAMPA[i % k]));
}

function concepte(nom) {
  const n = String(nom).trim().toLowerCase();
  if (n.includes('plurifam')) return VERD;
  if (n.includes('unifam')) return DAURAT;
  if (/segona mà|acabats|definitiv/.test(n)) return BLAU;
  if (/obra nova|habitatge nou|iniciats|provisional|^nou$/.test(n)) return TERRACOTA;   // «nou» sol: hi ha municipis que en porten la paraula
  if (/(^|[^\p{L}\p{N}_])total($|[^\p{L}\p{N}_])/u.test(n) || n === 'catalunya' || n === 'espanya') return TOTAL;
  return null;
}
export const esTram = nom => /\d\s*m\s?[²2]/.test(nom);
export const esSense = nom => String(nom).trim().toLowerCase().startsWith('sense ');

/** Un color per a cada sèrie d'un gràfic, a partir dels noms. */
export function colorsSeries(noms) {
  noms = noms.map(String);
  const surt = noms.map(n => (esSense(n) ? CONTEXT : null)), pendents = noms.map((_, i) => i).filter(i => surt[i] === null);
  if (pendents.length >= 2 && pendents.length <= RAMPA.length && pendents.every(i => esTram(noms[i]))) {
    rampaOrdinal(pendents.length).forEach((c, k) => { surt[pendents[k]] = c; });
    return surt;
  }
  const conc = Object.fromEntries(pendents.map(i => [i, concepte(noms[i])])), trobats = Object.values(conc).filter(Boolean);
  if (trobats.length !== new Set(trobats).size) pendents.forEach(i => { conc[i] = null; });
  if (pendents.length === 1 && conc[pendents[0]] === TOTAL) conc[pendents[0]] = null;
  const lliures = PALETA.filter(c => !Object.values(conc).includes(c));
  let k = 0;
  pendents.forEach(i => { surt[i] = conc[i] || lliures[k++ % lliures.length]; });
  return surt;
}
