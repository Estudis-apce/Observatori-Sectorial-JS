// Motor del PDF: pàgines, paràgrafs, taules i gràfics vectorials. Tot es mesura en punts des de dalt a l'esquerra.
import { ACCENT, colorsSeries, FONS, RAMPA, rampaOrdinal, TERRACOTA, BLAU, TEXT, VERD_MARCA } from './colors.js';
import { es, esNum, fix } from './format.js';

export const CM = 72 / 2.54;
const W = 33.87 * CM, H = 19.05 * CM;                                             // panoràmica 16:9
const X0 = 1.75 * CM + 6, AMPLE = W - 3.5 * CM - 12;                              // zona de contingut
const DALT = 2.5 * CM + 6, BAIX = H - 1.75 * CM - 6;
const GRIS = '#777777';
const MENYS = 0.549;   // amplada del signe menys de Symbol

export class Pdf {
  constructor(jsPDF, titol) {
    this.d = new jsPDF({ unit: 'pt', format: [W, H], orientation: 'landscape', compress: true });
    this.d.setProperties({ title: titol, author: 'APCE CATALUNYA' });
    this.d.setLineHeightFactor(1); this.y = DALT; this.abans = 0; this.inici = true; this.pagina = 1;
  }
  /* ---- Text ---- */
  lletra(estil, mida, color) { if (estil === 'zapf') this.d.setFont('zapfdingbats', 'normal'); else this.d.setFont('helvetica', estil); this.d.setFontSize(mida); if (color) this.d.setTextColor(color); return this; }
  /** Amplada sense interlletratge, que és com queda escrit. */
  ample(text, estil, mida) {
    const t = String(text);
    if (t[0] === '−') return MENYS * mida + this.ample(t.slice(1), estil, mida);
    this.lletra(estil, mida); return this.d.getStringUnitWidth(t, { kerning: {} }) * mida;
  }
  text(t, x, y, estil, mida, color, { al = 'e', angle = 0 } = {}) {
    const w = al === 'e' ? 0 : this.ample(t, estil, mida) * (al === 'c' ? 0.5 : 1);
    this.lletra(estil, mida, color); const r = angle * Math.PI / 180;
    let s = String(t), x0 = x - w * Math.cos(r);
    if (s[0] === '−' && !angle) {   // Helvetica no té el signe menys: surt de la lletra Symbol
      this.d.setFont('symbol', 'normal'); this.d.text('-', x0, y); this.lletra(estil, mida); x0 += MENYS * mida; s = s.slice(1);
    }
    this.d.text(s, x0, y + w * Math.sin(r), angle ? { angle } : undefined);
  }
  /** Talla un text en línies que hi càpiguen. */
  linies(text, estil, mida, ample) {
    const l = []; let ara = '';
    for (const p of String(text).split(/\s+/)) { const prova = ara ? `${ara} ${p}` : p; if (ara && this.ample(prova, estil, mida) > ample) { l.push(ara); ara = p; } else ara = prova; }
    return [...l, ara];
  }
  rect(x, y, w, h, color) { this.d.setFillColor(color); this.d.rect(x, y, w, h, 'F'); }
  linia(x1, y1, x2, y2, color, gruix) { this.d.setDrawColor(color); this.d.setLineWidth(gruix); this.d.line(x1, y1, x2, y2); }
  enllac(x, y, w, h, url) { this.d.link(x, y, w, h, { url }); }

  /* ---- Pàgines i flux: les mateixes regles que feia servir l'informe d'abans (blocs que no es parteixen, espais que se solapen) ---- */
  novaPagina(peu = true) {
    this.d.addPage([W, H], 'landscape'); this.pagina++; this.y = DALT; this.abans = 0; this.inici = true;
    this.rect(0, 0, W, H, FONS); if (peu) this.peu();
  }
  peu() {
    const m = 1.2 * CM, y = H - 0.8 * CM, url = 'www.apcebcn.cat';
    this.rect(0, H - 0.25 * CM, W, 0.25 * CM, TERRACOTA); this.linia(m, H - 0.6 * CM, W - m, H - 0.6 * CM, ACCENT, 0.6);
    this.text("Font de les dades: APCE, Agència de l'Habitatge de Catalunya, INCASÒL, INE, IDESCAT.", m, y, 'italic', 9, TEXT);
    const w = this.ample(url, 'bold', 9); this.text(url, W / 2 - w / 2, y, 'bold', 9, TERRACOTA); this.enllac(W / 2 - w / 2, y - 10, w, 11, 'https://apcebcn.cat/');
    const n = String(this.pagina), a = this.ample(n, 'bold', 13) + 16; this.d.setFillColor(ACCENT); this.d.roundedRect(W - m - a, y - 16, a, 21, 6, 6, 'F');
    this.text(n, W - m - a / 2, y + 2, 'bold', 13, TEXT, { al: 'c' });
  }
  /** bloc: { h, sb, sa, pinta(y) }. Torna false si no hi cap. */
  prova(b) {
    const s = this.inici ? 0 : b.espai ? 0 : Math.max((b.sb || 0) - this.abans, 0);
    if (this.y + s + b.h > BAIX + 1e-3) return false;
    if (b.pinta) b.pinta(this.y + s);
    this.y += s + b.h; this.abans = b.sa || 0; this.y += this.abans; this.inici = false; return true;
  }
  posa(...blocs) { for (const b of blocs) if (!this.prova(b)) { this.novaPagina(); this.prova(b); } }
  /** Blocs que han d'anar junts: si no hi caben, tots a la pàgina següent. */
  junts(...blocs) {
    let h = 0, ant = 0;
    blocs.forEach((b, i) => { h += b.h + (i && !b.espai ? Math.max((b.sb || 0) - ant, 0) : 0); ant = b.espai ? 0 : b.sa || 0; h += i < blocs.length - 1 ? ant : 0; });
    const s = this.inici ? 0 : Math.max((blocs[0].sb || 0) - this.abans, 0);
    if (!this.inici && this.y + s + h > BAIX + 1e-3) this.novaPagina();
    this.posa(...blocs);
  }
  siQueden(h) { if (BAIX - this.y < h) this.novaPagina(); }
  static espai(h) { return { h, espai: true }; }

  /* ---- Blocs ---- */
  titol(text) { return { h: 22, sa: 6, pinta: y => this.text(text, X0 + AMPLE / 2, y + 18, 'bold', 18, VERD_MARCA, { al: 'c' }) }; }
  apartat(text, sub = null) {
    const l = [...this.linies(text, 'bold', 14, AMPLE).map(t => [t, 14, VERD_MARCA]), ...(sub ? this.linies(sub, 'bold', 9, AMPLE).map(t => [t, 9, GRIS]) : [])];
    return { h: 18 * l.length, sb: 12, sa: 6, pinta: y => l.forEach(([t, m, c], i) => this.text(t, X0, y + 14 + 18 * i, 'bold', m, c)) };
  }
  banda(text) { return { h: 16, sb: 8, sa: 6, pinta: y => { this.rect(X0, y, AMPLE, 16, TERRACOTA); this.text(text, X0, y + 14, 'bold', 14, '#ffffff'); } }; }
  bandaXifres(text) { return { h: 13, sb: 7, sa: 4, pinta: y => { this.rect(X0 - 6, y - 2, AMPLE + 12, 17, TERRACOTA); this.text(text, X0, y + 11, 'bold', 11, '#ffffff'); } }; }

  /** Graella de xifres, de quatre en quatre: [[etiqueta, valor, variació o null]]. */
  xifres(items) {
    const n = 4, w = (AMPLE + 12) / n, x0 = X0 - 6, files = [];
    for (let i = 0; i < items.length; i += n) {
      const fila = items.slice(i, i + n).map(([e, v, d]) => ({ e: this.linies(e.toUpperCase(), 'bold', 8, w - 16), v, d }));
      files.push({ fila, h: Math.max(CM, Math.max(...fila.map(c => 14 * (c.e.length + 1))) + 8) });
    }
    return { h: files.reduce((s, f) => s + f.h, 0), pinta: y0 => {
      let y = y0;
      for (const { fila, h } of files) {
        fila.forEach((c, j) => {
          this.rect(x0 + j * w, y, w, h, ACCENT);
          const mig = x0 + (j + 0.5) * w, dalt = y + (h - 14 * (c.e.length + 1)) / 2;
          c.e.forEach((t, k) => this.text(t, mig, dalt + 8 + 14 * k, 'bold', 8, VERD_MARCA, { al: 'c' }));
          const yv = dalt + 8 + 14 * c.e.length, wv = this.ample(c.v, 'bold', 13), igual = Math.abs(c.d) < 0.05, puja = c.d > 0, color = igual ? '#777777' : puja ? '#1b7f3a' : '#b00020';      // un canvi que arrodonit és 0,0 % ni puja ni baixa
          const pct = esNum(c.d) ? ` ${fix(Math.abs(c.d), 1).replace('.', ',')}%` : '', sig = igual ? this.ample('=', 'normal', 11) : 9.81, wp = pct ? 3.06 + sig + this.ample(pct, 'normal', 11) : 0; let x = mig - (wv + wp) / 2;
          this.text(c.v, x, yv, 'bold', 13, TEXT); x += wv + 3.06;
          if (pct) { this.text(igual ? '=' : puja ? 's' : 't', x, yv, igual ? 'normal' : 'zapf', 11, color); this.text(pct, x + sig, yv, 'normal', 11, color); }
        });
        y += h;
      }
      // Separacions del color del fons.
      let yl = y0; files.slice(0, -1).forEach(f => { yl += f.h; this.linia(x0, yl, x0 + w * n, yl, FONS, 2); });
      for (let j = 1; j < n; j++) this.linia(x0 + j * w, y0, x0 + j * w, y, FONS, 2);
    } };
  }

  /** Taula: cols (textos) i files [[nom, ...textos]]. */
  taula(cols, files) {
    const dades = [['', ...cols], ...files], n = dades[0].length, [mc, mf, coixi] = n <= 12 ? [10, 9, 7] : n <= 16 ? [8.5, 7.5, 4] : [7.5, 6.5, 3], fh = 22;
    const w = dades[0].map((_, j) => Math.max(...dades.map((f, i) => this.ample(f[j], i ? 'normal' : 'bold', i ? mf : mc))) + 2 * coixi), tot = w.reduce((a, b) => a + b, 0), x0 = X0 + (AMPLE - tot) / 2;
    return { h: fh * dades.length, pinta: y => {
      dades.forEach((f, i) => {
        this.rect(x0, y + i * fh, tot, fh, !i ? TERRACOTA : i % 2 ? FONS : ACCENT); let x = x0;
        f.forEach((t, j) => { this.text(t, x + w[j] / 2, y + i * fh + 5 + (i ? mf : mc), i ? 'normal' : 'bold', i ? mf : mc, i ? TEXT : '#ffffff', { al: 'c' }); x += w[j]; });
      });
      let x = x0; [0, ...w].forEach(a => { x += a; this.linia(x, y, x, y + fh * dades.length, FONS, 0.4); });
      for (let i = 0; i <= dades.length; i++) this.linia(x0, y + i * fh, x0 + tot, y + i * fh, FONS, 0.4);
      this.linia(x0, y + fh, x0 + tot, y + fh, VERD_MARCA, 1);
    } };
  }
  /** Bloc de gràfic de 23 × 11 cm, centrat. */
  figura(g) { const w = 23 * CM, h = 11 * CM; return { h, pinta: y => g(this, X0 + (AMPLE - w) / 2, y, w, h) }; }
  imatge(dades, x, y, w, h, nom) { this.d.addImage(dades, 'PNG', x, y, w, h, nom, 'FAST'); }
}
export const PAGINA = { W, H, X0, AMPLE, DALT };

/* ---- Gràfics --------------------------------------------------------------------------------------------------------------- */
const E = 0.715, F9 = 9 * E, F10 = 10 * E, F8 = 8 * E, F7 = 7 * E, MARGE = 5, PUNTA = 2.5, ALT = 1.17;       // les mides d'abans, a l'escala de la pàgina
const barreja = (color, a) => { const c = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16)), f = [1, 3, 5].map(i => parseInt(FONS.slice(i, i + 2), 16)); return `#${c.map((v, i) => Math.round(v * a + f[i] * (1 - a)).toString(16).padStart(2, '0')).join('')}`; };

/** Marques d'un eix numèric (rodones, com a màxim `n` intervals). */
export function marques(a, b, n = 6, passos = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) {
  const escala = 10 ** Math.floor(Math.log10((b - a) / n)), tots = [...passos.slice(0, -1).map(p => p * 0.1), ...passos, 10 * passos[1]].map(p => p * escala), cru = (b - a) / n;
  let i = tots.findIndex(p => p >= cru - 1e-12 * escala); if (i < 0) i = tots.length - 1;
  for (; i >= 0; i--) {
    const p = tots[i], base = Math.floor(a / p + 1e-10), l = [];
    for (let k = base; k * p <= b + p * 1e-10; k++) if (k * p >= a - p * 1e-10) l.push(k * p);
    if (l.length >= 2 || !i) return l;
  }
  return [];
}
function limits(valors, zeroSota = false) {
  const v = valors.filter(esNum); if (!v.length) return [0, 1];
  let a = Math.min(...v), b = Math.max(...v); if (zeroSota) { a = Math.min(a, 0); b = Math.max(b, 0); }
  if (b === a) { const d = a === 0 ? 0.05 : Math.abs(a) * 0.05; a -= d; b += d; }
  const m = (b - a) * 0.05; return [zeroSota && a === 0 ? 0 : a - m, zeroSota && b === 0 ? 0 : b + m];
}
/** Eixos i marc. x: textos de l'eix; xs(i): posició d'una categoria entre 0 i 1; y: [mín, màx]; dreta: segon eix. */
function eixos(p, X, Y, w, h, { x, xs, y, ey, ex = '', llegenda = [], totes = false, dreta = null, sobre = 0, dins = false }) {
  const t = marques(y[0], y[1]), txt = t.map(v => es(v).replace(/^-0$/, '0')), aw = Math.max(0, ...txt.map(s => p.ample(s, 'normal', F9)));
  const eD = X + MARGE + F10 * ALT + 2.9 + aw + 2 * PUNTA, tD = dreta ? marques(dreta.y[0], dreta.y[1], 9, [1, 2, 2.5, 5, 10]) : [];
  const dec = Math.max(0, ...tD.map(v => (String(Number(v.toFixed(6))).split('.')[1] || '').length)), xD = tD.map(v => v.toFixed(dec));
  const eE = X + w - MARGE - (dreta ? F10 * ALT + 2.9 + Math.max(0, ...xD.map(s => p.ample(s, 'normal', F10))) + 2 * PUNTA : 0);
  const files = Math.ceil(llegenda.length / 3), sota = 2 * PUNTA + F9 * ALT + (ex ? 2.9 + F10 * ALT : 0), hl = files * F9 * ALT + (files - 1) * 3.2 + 5.2;
  let dalt = Y + MARGE, alt = 0;
  for (let k = 0; k < 4; k++) { const H1 = Y + h - MARGE - dalt; alt = files && !dins ? Math.min(H1 - sota, (H1 - hl - 3.2) / 1.08) : H1 - sota; dalt = Y + MARGE + Math.max(0, typeof sobre === 'function' ? sobre(alt) : 0); }
  const baix = dalt + alt, px = f => eD + f * (eE - eD), py = v => baix - (v - y[0]) / (y[1] - y[0]) * alt, pd = v => baix - (v - dreta.y[0]) / (dreta.y[1] - dreta.y[0]) * alt;
  return { px: i => px(xs(i)), py, pd, dalt, baix, esq: eD, dre: eE, marc() {
    const negre = dreta ? '#000000' : '#dddddd', g = 0.8 * E;
    [[eD, dalt, eE, dalt], [eD, baix, eE, baix], [eD, dalt, eD, baix], [eE, dalt, eE, baix]].forEach(l => p.linia(...l, negre, g));
    t.forEach((v, i) => { p.linia(eD - PUNTA, py(v), eD, py(v), TEXT, g); p.text(txt[i], eD - 2 * PUNTA, py(v) + F9 * 0.36, 'normal', F9, TEXT, { al: 'd' }); });
    tD.forEach((v, i) => { p.linia(eE, pd(v), eE + PUNTA, pd(v), '#000000', g); p.text(xD[i], eE + 2 * PUNTA, pd(v) + F10 * 0.36, 'normal', F10, '#000000'); });
    const pas = totes || x.length <= 6 ? 1 : Math.max(1, Math.floor(x.length / 6));
    x.forEach((s, i) => { if (i % pas) return; p.linia(px(xs(i)), baix, px(xs(i)), baix + PUNTA, TEXT, g); p.text(s, px(xs(i)), baix + 2 * PUNTA + F9 * 0.9, 'normal', F9, TEXT, { al: 'c' }); });
    p.text(ey, X + MARGE + F10 * 0.93, (dalt + baix) / 2, 'normal', F10, TEXT, { al: 'c', angle: 90 });
    if (dreta) p.text(dreta.ey, X + w - MARGE - F10 * 0.25, (dalt + baix) / 2, 'normal', F10, TEXT, { al: 'c', angle: 90 });
    if (ex) p.text(ex, (eD + eE) / 2, baix + 2 * PUNTA + F9 * ALT + 2.9 + F10 * 0.93, 'normal', F10, TEXT, { al: 'c' });
    if (files) pintaLlegenda(p, llegenda, dins ? eD + 5 : null, dins ? dalt + 5 : baix + 0.08 * alt + 3.2 + 2.6, (eD + eE) / 2, dins ? 2 : 3);
  } };
}
/** llegenda: [{nom, color, tipus: 'linia' | 'barra', discontinua}]. */
function pintaLlegenda(p, items, x, y, centre, n) {
  const mostra = 2 * F9, sep = 0.8 * F9, entre = 2 * F9, cols = [], per = Math.floor(items.length / n), resta = items.length % n;
  let k = 0; for (let c = 0; c < n && k < items.length; c++) { const m = per + (c < resta ? 1 : 0); cols.push(items.slice(k, k + m)); k += m; }
  const ws = cols.map(c => mostra + sep + Math.max(...c.map(i => p.ample(i.nom, 'normal', F9)))), tot = ws.reduce((a, b) => a + b, 0) + entre * (cols.length - 1);
  let cx = x ?? centre - tot / 2;
  cols.forEach((c, j) => {
    c.forEach((i, f) => {
      const yb = y + f * (F9 * ALT + 3.2) + F9 * 0.93;
      if (i.tipus === 'barra') p.rect(cx, yb - 0.7 * F9, mostra, 0.7 * F9, i.color);
      else { if (i.discontinua) p.d.setLineDashPattern([4.8, 2.1], 0); p.linia(cx, yb - 0.35 * F9, cx + mostra, yb - 0.35 * F9, i.color, 1.8 * E); p.d.setLineDashPattern([], 0); }
      p.text(i.nom, cx + mostra + sep, yb, 'normal', F9, TEXT);
    });
    cx += ws[j] + entre;
  });
}
/** Línia que es talla on no hi ha dada. */
function traç(p, punts, color, discontinua = false) {
  const d = p.d; d.setDrawColor(color); d.setLineWidth(1.8 * E); d.setLineJoin('round'); d.setLineCap(discontinua ? 'butt' : 'square');
  if (discontinua) d.setLineDashPattern([4.8, 2.1], 0);
  let obert = false; for (const q of punts) { if (!q) { obert = false; continue; } if (obert) d.lineTo(...q); else { d.moveTo(...q); obert = true; } }
  d.stroke(); d.setLineDashPattern([], 0); d.setLineCap('butt');
}
const xLinia = n => i => (n < 2 ? 0.5 : 0.05 / 1.1 + i / (n - 1) / 1.1);
const ultima = (p, e, i, v) => { if (esNum(v)) p.text(es(v), e.px(i) + 3.5, e.py(v), 'normal', F8, TEXT); };

/** series: [{nom, v}]. */
export const gLinies = (x, series, ey, ex, { totes = false, colors = colorsSeries(series.map(s => s.nom)) } = {}) => (p, X, Y, w, h) => {
  const e = eixos(p, X, Y, w, h, { x, xs: xLinia(x.length), y: limits(series.flatMap(s => s.v)), ey, ex, totes, llegenda: series.map((s, i) => ({ nom: s.nom, color: colors[i], tipus: 'linia' })) });
  e.marc(); series.forEach((s, k) => { traç(p, s.v.map((v, i) => (esNum(v) ? [e.px(i), e.py(v)] : null)), colors[k]); ultima(p, e, x.length - 1, s.v[x.length - 1]); });
};
export const gBarres = (x, series, ey, { colors = colorsSeries(series.map(s => s.nom)) } = {}) => (p, X, Y, w, h) => {
  const n = series.length, a = 0.8 / n, mida = n >= 3 ? F7 : F8, y = limits(series.flatMap(s => s.v), true), ini = -a / 2, fi = x.length - 1 + (n - 1) * a + a / 2, m = (fi - ini) * 0.05;
  const xs = v => (v - ini + m) / (fi - ini + 2 * m), alt = v => (n >= 3 ? p.ample(es(v), 'normal', mida) + 2 : mida * 0.95);
  // Els números de sobre les barres poden passar de l'eix: se'ls deixa lloc a dalt.
  const e = eixos(p, X, Y, w, h, { x, xs: i => xs(i + (n - 1) * a / 2), y, ey, totes: true, llegenda: n > 1 ? series.map((s, i) => ({ nom: s.nom, color: colors[i], tipus: 'barra' })) : [],
    sobre: H1 => Math.max(0, ...series.flatMap(s => s.v.filter(esNum).map(v => alt(v) - (y[1] - v) / (y[1] - y[0]) * H1))) });
  const px = v => e.esq + xs(v) * (e.dre - e.esq);
  e.marc();
  series.forEach((s, k) => s.v.forEach((v, i) => {
    if (!esNum(v)) return;
    const x1 = px(i + k * a - a / 2), x2 = px(i + k * a + a / 2), yv = e.py(v), y0 = e.py(0);
    p.d.setFillColor(colors[k]); p.d.setDrawColor('#ffffff'); p.d.setLineWidth(0.3 * E); if (v) p.d.rect(x1, Math.min(yv, y0), x2 - x1, Math.abs(y0 - yv), 'FD');
    if (n >= 3) p.text(es(v), (x1 + x2) / 2 + mida * 0.36, yv - 1.5, 'normal', mida, TEXT, { angle: 90 }); else p.text(es(v), (x1 + x2) / 2, yv - mida * 0.22, 'normal', mida, TEXT, { al: 'c' });
  }));
};
export const gArees = (x, series, ey, ex, { colors = colorsSeries(series.map(s => s.nom)) } = {}) => (p, X, Y, w, h) => {
  const ac = []; series.forEach((s, k) => ac.push(s.v.map((v, i) => v + (k ? ac[k - 1][i] : 0)))); const tons = colors.map(c => barreja(c, 0.95));
  const e = eixos(p, X, Y, w, h, { x, xs: xLinia(x.length), y: limits(ac.flat(), true), ey, ex, llegenda: series.map((s, i) => ({ nom: s.nom, color: tons[i], tipus: 'barra' })) }), d = p.d;
  series.forEach((s, k) => {
    d.setFillColor(tons[k]); let i = 0;
    while (i < x.length) {
      if (!esNum(ac[k][i])) { i++; continue; }
      let j = i; while (j + 1 < x.length && esNum(ac[k][j + 1])) j++;
      if (j > i && ac[k].slice(i, j + 1).some((v, q) => v !== (k ? ac[k - 1][i + q] : 0))) {
        d.moveTo(e.px(i), e.py(ac[k][i])); for (let q = i + 1; q <= j; q++) d.lineTo(e.px(q), e.py(ac[k][q]));
        for (let q = j; q >= i; q--) d.lineTo(e.px(q), e.py(k ? ac[k - 1][q] : 0)); d.close(); d.fill();
      }
      i = j + 1;
    }
  });
  e.marc();
};
/** Dues sèries amb dos eixos: la de l'esquerra en línia o en barres i la de la dreta en línia discontínua. */
export const gDoble = (x, [a, b], ea, eb, { barres = false } = {}) => (p, X, Y, w, h) => {
  const n = x.length, xs = barres ? i => (i + 0.3 + (n - 0.4) * 0.05) / ((n - 0.4) * 1.1) : xLinia(n), cA = barres ? barreja(TERRACOTA, 0.9) : TERRACOTA;
  const e = eixos(p, X, Y, w, h, { x, xs, y: limits(a.v, barres), ey: ea, ex: barres ? '' : 'Període', totes: barres, dreta: { y: limits(b.v), ey: eb }, dins: true,
    llegenda: [{ nom: a.nom, color: cA, tipus: barres ? 'barra' : 'linia' }, { nom: b.nom, color: BLAU, tipus: 'linia', discontinua: true }] });
  if (barres) a.v.forEach((v, i) => { if (!esNum(v) || !v) return; const mig = 0.3 / ((n - 0.4) * 1.1) * (e.dre - e.esq); p.d.setFillColor(cA); p.d.setDrawColor('#ffffff'); p.d.setLineWidth(0.3 * E); p.d.rect(e.px(i) - mig, e.py(v), 2 * mig, e.baix - e.py(v), 'FD'); });
  else { traç(p, a.v.map((v, i) => (esNum(v) ? [e.px(i), e.py(v)] : null)), TERRACOTA); ultima(p, e, n - 1, a.v[n - 1]); }
  traç(p, b.v.map((v, i) => (esNum(v) ? [e.px(i), e.pd(v)] : null)), BLAU, true); e.marc();
};
export const gDonut = (noms, valors) => (p, X, Y, w, h) => {
  const tot = valors.filter(esNum).reduce((s, v) => s + v, 0), cx = X + w / 2, cy = Y + h / 2 + 2, R = h * 0.43, r = R * 0.55, colors = rampaOrdinal(noms.length), d = p.d;
  let a = 90; const pt = (ang, q) => [cx + q * Math.cos(ang * Math.PI / 180), cy - q * Math.sin(ang * Math.PI / 180)];
  valors.forEach((v, i) => {
    if (!(v > 0)) return;
    const b = a + v / tot * 360, k = Math.max(2, Math.ceil((b - a) / 2)), mig = (a + b) / 2;
    d.setFillColor(colors[i]); d.setDrawColor(FONS); d.setLineWidth(1 * E); d.moveTo(...pt(a, R));
    for (let q = 1; q <= k; q++) d.lineTo(...pt(a + (b - a) * q / k, R)); for (let q = k; q >= 0; q--) d.lineTo(...pt(a + (b - a) * q / k, r)); d.close(); d.fillStroke();
    const [x1, y1] = pt(mig, R * 1.1), [x2, y2] = pt(mig, R * 0.75), c = Math.cos(mig * Math.PI / 180);
    p.text(noms[i], x1, y1 + F9 * 0.36, 'normal', F9, TEXT, { al: c >= 0 ? 'e' : 'd' });
    p.text(`${es(v / tot * 100, 1)}%`, x2, y2 + F9 * 0.36, 'bold', F9, RAMPA.slice(0, 2).includes(colors[i]) ? TEXT : '#ffffff', { al: 'c' }); a = b;
  });
};
