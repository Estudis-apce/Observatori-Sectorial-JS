// Taula: sèries (columnes) amb un índex de períodes ("2026T1", "2026" o "2026-01-01"). Sense dada = NaN.
import { esNum } from './format.js';

export class Taula {
  constructor(idx, nomIdx, cols = [], dades = {}) {
    this.idx = idx; this.nomIdx = nomIdx; this.cols = cols; this.dades = dades;
    this.pesos = {};           // {columna de preu: {trimestre: compravendes}}
  }
  static de(idx, nomIdx, obj) { return new Taula(idx, nomIdx, Object.keys(obj), { ...obj }); }
  get n() { return this.idx.length; }
  te(c) { return c in this.dades; }
  col(c) {
    if (!(c in this.dades)) throw new Error(`No hi ha la columna «${c}»`);
    return this.dades[c];
  }
  /** Valor d'un període (NaN si no hi és). */
  val(c, periode) { const i = this.idx.indexOf(String(periode)); return i < 0 ? NaN : this.col(c)[i]; }
  copia(idx, cols, dades) { const t = new Taula(idx, this.nomIdx, cols, dades); t.pesos = this.pesos; return t; }
  sel(cols) { return this.copia(this.idx, [...cols], Object.fromEntries(cols.map(c => [c, this.col(c)]))); }
  files(cond) {
    const pos = []; this.idx.forEach((v, i) => { if (cond(v, i)) pos.push(i); });
    return this.copia(pos.map(i => this.idx[i]), [...this.cols], Object.fromEntries(this.cols.map(c => [c, pos.map(i => this.dades[c][i])])));
  }
  desde(v) { return this.files(x => x >= String(v)); }
  finsA(v) { return this.files(x => x <= String(v)); }
  posa(c, valors) { if (!(c in this.dades)) this.cols.push(c); this.dades[c] = valors; return this; }
  mapa(f, cols = this.cols) {
    return this.copia(this.idx, [...this.cols], Object.fromEntries(this.cols.map(c => [c, cols.includes(c) ? this.dades[c].map(f) : this.dades[c]])));
  }
  noms(nous) { // canvia els noms de columna, en ordre
    return this.copia(this.idx, [...nous], Object.fromEntries(nous.map((n, i) => [n, this.dades[this.cols[i]]])));
  }
  treu(cols) { return this.sel(this.cols.filter(c => !cols.includes(c))); }
  /** Files amb alguna dada. */
  ambDada(cols = this.cols) { return this.files((_, i) => cols.some(c => esNum(this.dades[c][i]))); }
  /** Files amb totes les dades. */
  completes(cols = this.cols) { return this.files((_, i) => cols.every(c => esNum(this.dades[c][i]))); }
  zerosBuits() { return this.mapa(v => (v === 0 ? NaN : v)); }
  get buida() { return !this.n; }
  algunaDada() { return this.cols.some(c => this.dades[c].some(esNum)); }
  /** Treu les files del final sense cap dada (períodes encara no publicats). */
  senseCua() {
    let u = -1;
    for (let i = this.n - 1; i >= 0; i--) if (this.cols.some(c => esNum(this.dades[c][i]))) { u = i; break; }
    return u < 0 || u === this.n - 1 ? this : this.files((_, i) => i <= u);
  }
  /** Variació % respecte de la fila anterior. */
  variacio() {
    return this.copia(this.idx, [...this.cols], Object.fromEntries(this.cols.map(c => [c, this.dades[c].map((v, i) => (i ? (v / this.dades[c][i - 1] - 1) * 100 : NaN))])));
  }
}

export const suma = l => l.reduce((a, b) => a + b, 0);
export const mitjana = l => (l.length ? suma(l) / l.length : NaN);
/** Quantil amb interpolació lineal (com numpy i pandas). */
export function quantil(valors, q) {
  const v = valors.filter(esNum).sort((a, b) => a - b);
  if (!v.length) return NaN;
  const p = (v.length - 1) * q, b = Math.floor(p), t = p - b;
  return b + 1 < v.length ? (t >= 0.5 ? v[b + 1] - (v[b + 1] - v[b]) * (1 - t) : v[b] + (v[b + 1] - v[b]) * t) : v[b];
}

/**
 * Taula de presentació: indicadors en files i períodes en columnes (el que es veu a pantalla i va a l'Excel).
 * cols: ["2022", ...] o [["2022", "1T"], ...]; files: [{nom, v: [...]}].
 */
export class Vista {
  constructor(cols, files, { nivells = null, decimals = 0, excelDecimals = false, titolFiles = '', percentatge = false } = {}) {
    this.cols = cols; this.files = files; this.nivells = nivells; this.decimals = decimals;
    this.excelDecimals = excelDecimals; this.titolFiles = titolFiles; this.percentatge = percentatge;
  }
  colsOn(cond) {
    const pos = this.cols.map((c, i) => i).filter(i => cond(this.cols[i]));
    return new Vista(pos.map(i => this.cols[i]), this.files.map(f => ({ nom: f.nom, v: pos.map(i => f.v[i]) })), this);
  }
  /** Taula amb els períodes en files -> vista amb els períodes en columnes. */
  static deTaula(t, op = {}) {
    return new Vista([...t.idx], t.cols.map(c => ({ nom: c, v: t.dades[c] })), { nivells: [t.nomIdx], ...op });
  }
}
