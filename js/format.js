// Números i textos en format de l'app. Els arrodoniments segueixen els de la web original (Python i numpy: el 5 exacte va al parell).

export const esNum = v => typeof v === 'number' && !Number.isNaN(v);
export const num = v => (v === null || v === undefined || v === '' ? NaN : Number(v));

/** Text amb `d` decimals; si el valor és exactament a mig camí, va a la xifra parella (com fa Python). */
export function fix(x, d = 0) {
  if (!Number.isFinite(x)) return Number.isNaN(x) ? 'nan' : (x > 0 ? 'inf' : '-inf');
  const m = Math.abs(x) * 2 ** (d + 1);
  if (Math.abs(x) < 1e15 && Number.isInteger(m) && m % 2 === 1) {
    const p = 10 ** d, baix = Math.floor(Math.abs(x) * p);
    const v = (baix % 2 === 0 ? baix : baix + 1) / p;
    return (x < 0 ? '-' : '') + v.toFixed(d);
  }
  return x.toFixed(d);
}

/** 1234567.8 -> «1.234.567,8». */
export function es(x, d = 0) {
  if (!Number.isFinite(x)) return fix(x, d);
  const [ent, dec] = fix(x, d).split('.');
  const signe = ent.startsWith('-') ? '-' : '';
  const milers = ent.replace('-', '').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return signe + milers + (dec ? ',' + dec : '');
}
export const esSigne = (x, d = 0) => (x >= 0 && !Object.is(x, -0) ? '+' : '') + es(x, d);
/** Valor de taula: «—» si no hi ha dada. */
export const cel = (x, d = 0) => (esNum(x) ? es(x, d) : '—');

export function parell(v) { // rint: el ,5 exacte va al parell
  const b = Math.floor(v), r = v - b;
  if (r < 0.5) return b;
  if (r > 0.5) return b + 1;
  return b % 2 === 0 ? b : b + 1;
}
/** Arrodoniment de numpy (multiplica, arrodoneix i divideix). */
export const arrod = (x, d = 0) => (Number.isFinite(x) ? parell(x * 10 ** d) / 10 ** d : x);
/** round() de Python (no el de numpy): arrodoneix el valor binari exacte; l'empat exacte, al parell. */
export const rodoPy = (x, d = 1) => (!Number.isFinite(x) ? x : Number.isInteger(x * 4) && !Number.isInteger(x * 2) && d === 1 ? arrod(x, d) : Number(x.toFixed(d)));
/** Com escriu Python un decimal: 12 -> «12.0». */
export const pyText = x => (Number.isNaN(x) ? 'nan' : !Number.isFinite(x) ? (x > 0 ? 'inf' : '-inf') : Number.isInteger(x) ? x + '.0' : String(x));

/** Passa els números d'un text del format anglosaxó (1,234.5) al de l'app (1.234,5). */
export const aEs = s => String(s).replace(/-?\d[\d.,]*/g, m => m.replace(/[.,]/g, c => (c === ',' ? '.' : ',')));
/** Milers amb coma i punt decimal, com els textos que després passen per aEs(). */
export const en = (x, d = 0) => es(x, d).replace(/[.,]/g, c => (c === ',' ? '.' : ','));

export const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const senseAccents = t => String(t).replace(/[’‘´]/g, "'").normalize('NFKD').replace(/[^\x00-\x7f]/g, '').toLowerCase();
export const norma = t => senseAccents(t).replace(/[^a-z0-9]+/g, '');
export const interval = (a, b) => Array.from({ length: Math.max(0, b - a + 1) }, (_, i) => a + i);

/** «Hospitalet de Llobregat, l'» -> «l'Hospitalet de Llobregat». */
export function nomNatural(nom) {
  const m = String(nom).match(/^(.*), (l'|la|el|les|els|es)$/);
  return m ? `${m[2]}${m[2].endsWith("'") ? '' : ' '}${m[1]}` : nom;
}

export const MESOS_CURTS = ['gen.', 'febr.', 'març', 'abr.', 'maig', 'juny', 'jul.', 'ag.', 'set.', 'oct.', 'nov.', 'des.'];
export const MESOS = ['Gener', 'Febrer', 'Març', 'Abril', 'Maig', 'Juny', 'Juliol', 'Agost', 'Setembre', 'Octubre', 'Novembre', 'Desembre'];
