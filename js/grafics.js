// Gràfics (Plotly). Es dibuixen quan són a punt d'entrar a la pantalla; la llibreria es baixa el primer cop que cal.
import { aFosc, colorsSeries, esSense, esTram, paletaTema, PALETA, rampaOrdinal, TERRACOTA, tema } from './colors.js';
import { esNum } from './format.js';
import { afegeix, columnes, dins, el, netejadors, regio, segments } from './ui.js';
import { anyTancat } from './calcul.js';

const carregant = {};
export const guio = src => (carregant[src] ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { delete carregant[src]; no(new Error(`No s'ha pogut carregar ${src}`)); }; document.head.append(s); }));
/** Llibreria de gràfics: «basic» (barres, línies, sectors) o «geo» (mapa del món i de les comunitats autònomes). */
const lib = {};
let cua = Promise.resolve();      // els dos paquets fan servir el mateix nom global: es carreguen d'un en un
export function plotly(quina = 'basic') {
  if (!lib[quina]) {
    lib[quina] = cua = cua.catch(() => {}).then(() => guio(`vendor/plotly/plotly-${quina}.min.js`)).then(() => { window.Plotly.setPlotConfig({ topojsonURL: 'vendor/plotly/topojson/' }); return window.Plotly; });
    lib[quina].catch(() => { delete lib[quina]; });
  }
  return lib[quina];
}

/* ---- Títols i eixos -------------------------------------------------------------------------------------------------------- */
/** Parteix els títols llargs en línies equilibrades. */
export function parteixTitol(text, perLinia = 70) {
  text = String(text || '').split(/\s+/).filter(Boolean).join(' ');
  if (text.length <= perLinia) return text;
  const n = Math.ceil(text.length / perLinia), objectiu = Math.ceil(text.length / n), linies = []; let actual = '';
  for (const p of text.split(' ')) {
    if (actual && actual.length + 1 + p.length > objectiu && linies.length < n - 1) { linies.push(actual); actual = p; } else actual = `${actual} ${p}`.trim();
  }
  if (actual) linies.push(actual);
  return linies.join('<br>');
}
export function marquesDe(valors, max = 10) {
  if (valors.length <= max) return null;
  const pas = Math.max(1, Math.ceil(valors.length / max)), m = valors.filter((_, i) => i % pas === 0), u = valors[valors.length - 1];
  if (m[m.length - 1] !== u && valors.length - 1 - (m.length - 1) * pas >= pas / 2) m.push(u);
  return m;
}
export function disposicio(titol, titolY, titolX = null, { tickformat = ',d', legend = null, ...extra } = {}) {
  const y = { title: { text: titolY }, automargin: true }; if (tickformat) y.tickformat = tickformat;
  const l = { title: { text: parteixTitol(titol), font: { size: 13 }, automargin: true, yanchor: 'top', y: 0.97 }, yaxis: y,
    legend: legend || { x: 0, y: 1.15, orientation: 'h' }, separators: ',.', ...extra };
  if (titolX !== null) l.xaxis = { title: { text: titolX }, automargin: true, ...(titolX === 'Trimestre' ? { tickangle: -45, nticks: 8 } : {}), ...(extra.xaxis || {}) };
  return l;
}
const marquesX = (f, valors) => { const m = marquesDe(valors); if (m) Object.assign(f.layout.xaxis, { tickmode: 'array', tickvals: m, ticktext: m.map(String), tickangle: -45 }); return f; };
const y = v => v.map(x => (esNum(x) ? x : null));
/** Un valor entre dos buits no forma cap segment i no es veuria: només aquests porten un punt. */
const ambPunts = (v, color) => { const sol = v.map((x, i) => esNum(x) && !esNum(v[i - 1]) && !esNum(v[i + 1])); return sol.some(Boolean) ? { mode: 'lines+markers', marker: { color, size: sol.map(s => (s ? 7 : 0)), opacity: 1, line: { width: 0 } } } : {}; };

/* ---- Tipus de gràfic ----------------------------------------------------------------------------------------------------------- */
export function linies(t, cols, titol, titolY, titolX = 'Trimestre', { zerosFora = false, dec = null } = {}) {
  let p = t.sel(cols); if (zerosFora) p = p.zerosBuits(); p = p.senseCua();
  const colors = colorsSeries(p.cols), trams = p.cols.filter(c => !esSense(c)), alterna = trams.length >= 3 && trams.every(esTram);
  const f = { data: p.cols.map((c, i) => ({ type: 'scatter', mode: 'lines', name: c, x: p.idx, y: y(p.dades[c]), ...ambPunts(p.dades[c], colors[i]),
    line: { color: colors[i], dash: alterna ? (trams.includes(c) ? ['solid', 'dash'][trams.indexOf(c) % 2] : 'dot') : ['solid', 'dash', 'dot'][Math.floor(i / PALETA.length) % 3] } })),
  layout: disposicio(titol, titolY, titolX, dec === null ? {} : { tickformat: dec }) };
  return titolX === 'Trimestre' ? marquesX(f, p.idx) : f;
}
const talla = (t, cols, ini, fi) => t.sel(cols).files(a => Number(a) >= ini && Number(a) <= fi).senseCua();
/** Barres per anys. */
export function barres(t, cols, titol, titolY, ini, fi = anyTancat(), { apilat = false } = {}) {
  const p = talla(t, cols, ini, fi), colors = colorsSeries(p.cols);
  return { data: p.cols.map((c, i) => ({ type: 'bar', name: c, x: p.idx.map(Number), y: y(p.dades[c]), marker: { color: colors[i] } })),
    layout: disposicio(titol, titolY, 'Any', apilat ? { barmode: 'stack' } : {}) };
}
export const barresApilades = (t, cols, titol, titolY, ini, fi) => barres(t, cols, titol, titolY, ini, fi, { apilat: true });
/** Barres apilades mensuals que ja sumen 100. */
export function barresMensuals100(t, cols, titol, titolY, titolX = 'Data') {
  const p = t.sel(cols).senseCua(), colors = colorsSeries(p.cols);
  const l = disposicio(titol, titolY, titolX, { tickformat: '.0f', barmode: 'stack', bargap: 0 }); l.yaxis.range = [0, 100];
  return { data: p.cols.map((c, i) => ({ type: 'bar', name: c, x: p.idx, y: y(p.dades[c]), marker: { color: colors[i], line: { color: colors[i], width: 1.6 } } })), layout: l };
}
/** Barres apilades anuals de columnes «% X» que ja sumen 100. */
export function barres100(t, cols, titol, ini) {
  const p = t.files(a => Number(a) >= ini).sel(cols).senseCua(), noms = cols.map(c => c.replace(/^% /, '')), colors = colorsSeries(noms);
  const l = disposicio(titol, '% de compravendes', 'Any', { tickformat: '.0f', barmode: 'stack' }); Object.assign(l.yaxis, { range: [0, 100], ticksuffix: ' %' });
  return { data: cols.map((c, i) => ({ type: 'bar', name: noms[i], x: p.idx, y: y(p.dades[c]), marker: { color: colors[i] }, hovertemplate: `%{x}: %{y:.1f} %<extra>${noms[i]}</extra>` })), layout: l };
}
/** Àrees apilades per trimestres. */
export function arees(t, cols, titol, titolY, trim, colors = null) {
  const p = t.desde(trim).sel(cols).senseCua(), c0 = colorsSeries(p.cols);
  const f = { data: p.cols.map((c, i) => { const color = (colors && colors[i]) || c0[i];
    return { type: 'scatter', mode: 'lines', stackgroup: '1', name: c, x: p.idx, y: y(p.dades[c]), line: { color }, fillcolor: color, opacity: 0.9 }; }),
  layout: disposicio(titol, titolY, 'Trimestre', { legend: { x: 0, y: 1.18, orientation: 'h' } }) };
  return marquesX(f, p.idx);
}
export function barresDemografia(t, cols, titol, titolY, ini, fi = anyTancat()) {
  const f = barres(t, cols, titol, titolY, ini, fi); f.data.forEach(d => { d.text = d.y.map(v => (v === null ? '' : String(v))); }); return f;
}
export function rosca(etiquetes, valors, titol) {
  return { data: [{ type: 'pie', labels: etiquetes, values: valors, hole: 0.5, sort: false, direction: 'clockwise', marker: { colors: rampaOrdinal(etiquetes.length) } }], layout: disposicio(titol, '', null, { tickformat: null }) };
}
export function liniaPoblacio(anys, valors, titol, titolY, titolX = 'Any') {
  const l = disposicio(titol, titolY, titolX, { margin: { l: 0, r: 0, t: 40, b: 0 } }); l.showlegend = false;
  return { data: [{ type: 'scatter', mode: 'lines+markers', x: anys, y: y(valors), line: { color: TERRACOTA, dash: 'solid' }, marker: { symbol: 'circle' }, hovertemplate: `${titolX}=%{x}<br>${titolY}=%{y}<extra></extra>` }], layout: l };
}

/* ---- Pintar -------------------------------------------------------------------------------------------------------------------- */
const FAMILIA = '"Source Sans Pro", sans-serif';
let titolFora = false;           // Indicadors Territorials: el títol va a sobre del gràfic, com a encapçalament
export const titolsFora = si => { titolFora = si; };
const mescla = (a, b) => { const r = { ...a }; for (const [k, v] of Object.entries(b || {})) r[k] = v && typeof v === 'object' && !Array.isArray(v) && r[k] && typeof r[k] === 'object' ? mescla(r[k], v) : v; return r; };

function vesteix(fig) {
  const p = paletaTema(), fosc = tema() === 'dark';
  const eix = (o, x) => mescla({ color: p.text, tickfont: { size: 12, color: p.text }, title: { font: { size: 14, color: p.text }, standoff: x ? 20 : 24 }, gridcolor: p.border, zerolinecolor: p.border,
    showgrid: !x, zeroline: !x, automargin: true }, o);
  const l = mescla({ font: { family: FAMILIA, size: 12, color: p.text }, paper_bgcolor: 'rgba(0,0,0,0)', plot_bgcolor: 'rgba(0,0,0,0)', margin: { l: 0, r: 0, pad: 8 }, height: 450, hovermode: 'closest', bargap: 0.2,
    legend: { font: { size: 12, color: p.text }, borderwidth: 0, title: { text: '' } }, title: { font: { size: 16, color: p.text }, x: 0, xanchor: 'left', pad: { l: 4 } }, colorway: PALETA,
    hoverlabel: { bgcolor: fosc ? p.surfaceSolid : '#FDF9F2', bordercolor: fosc ? p.borderStrong : 'rgba(52, 35, 26, 0.2)', font: { family: FAMILIA, size: 12, color: fosc ? p.text : '#808495' } } }, fig.layout);
  for (const k of new Set([...Object.keys(l).filter(q => /^[xy]axis\d*$/.test(q)), ...(fig.data.some(d => d.type !== 'pie' && d.type !== 'choropleth') ? ['xaxis', 'yaxis'] : [])])) l[k] = eix(l[k] || {}, k[0] === 'x');
  const pinta = c => (fosc ? aFosc(c) : c);
  const data = fig.data.map(d => {
    d = { ...d };
    if (d.type === 'scatter') d.marker = mescla({ line: { width: 0 } }, d.marker);
    if (d.marker) { d.marker = { ...d.marker }; for (const k of ['color', 'colors']) if (d.marker[k]) d.marker[k] = pinta(d.marker[k]); if (d.marker.line && d.marker.line.color) d.marker.line = { ...d.marker.line, color: pinta(d.marker.line.color) }; }
    if (d.line && d.line.color) d.line = { ...d.line, color: pinta(d.line.color) };
    if (d.fillcolor) d.fillcolor = pinta(d.fillcolor);
    return d;
  });
  if (l.shapes) l.shapes = l.shapes.map(s => (s.line && s.line.color ? { ...s, line: { ...s.line, color: pinta(s.line.color) } } : s));
  return { data, layout: l };
}

const vistos = 'IntersectionObserver' in window ? new IntersectionObserver(entrades => entrades.forEach(e => { if (e.isIntersecting) { vistos.unobserve(e.target); if (e.target._pinta) e.target._pinta(); } }), { rootMargin: '700px 0px' }) : null;
const mides = 'ResizeObserver' in window ? new ResizeObserver(entrades => entrades.forEach(({ target: t, contentRect: r }) => {
  if (!imprimint && t._P && r.width && Math.abs(r.width - t._ample) > 1) { t._ample = r.width; clearTimeout(t._espera); t._espera = setTimeout(() => t.isConnected && t._P.relayout(t, { width: r.width }), 60); }
})) : null;
netejadors.push(e => e.querySelectorAll('.grafic').forEach(g => { if (vistos) vistos.unobserve(g); if (mides) mides.unobserve(g); g._pinta = null; if (g._P) { g._P.purge(g); g._P = null; } }));
/** Dibuixa ja tots els gràfics pendents (per imprimir). */
export const pintaTots = () => Promise.all([...document.querySelectorAll('.grafic')].map(g => (g._pinta ? g._pinta() : g._fent)));
let imprimint = false;
/** Torna a dibuixar els gràfics amb l'amplada i el tema del moment. si: es prepara la impressió (fins que no acaba, no s'adapten sols). */
export function redibuixa(si) {
  imprimint = si;
  document.querySelectorAll('.grafic').forEach(g => {
    if (g._pinta) { g._pinta(); return; } if (!g._P) return;
    const v = vesteix(g._fig); g._ample = g.clientWidth;
    g._P.react(g, v.data, { ...v.layout, width: g._ample, height: g._alt });
  });
}

/** Baixa el gràfic tal com es veu, amb el títol i la font. */
async function baixaImatge(g, boto) {
  boto.disabled = true;
  try {
    await (g._pinta ? g._pinta() : g._fent); if (!g._P) return;
    const l = JSON.parse(JSON.stringify(g.layout)), teTitol = !!(l.title && l.title.text), titol = g.getAttribute('aria-label'), lletra = 'Arial, sans-serif', { text: color, surfaceSolid: fons } = paletaTema(), pantalla = document.title.split(' · ')[0], w = Math.max(g.clientWidth, 640);
    const h3 = [...document.querySelectorAll('.titol:not(.part) h3')].filter(h => h.compareDocumentPosition(g) & Node.DOCUMENT_POSITION_FOLLOWING).at(-1), lloc = h3 ? (h3.textContent !== titol ? h3.textContent : '') : document.querySelector('.titol.part') ? pantalla : '';      // de quin territori és
    const linies = teTitol || titol === 'Gràfic' ? [] : parteixTitol(titol, Math.floor(w / 9.5)).split('<br>'), sota = 22 * linies.length + (lloc ? 18 : 0), dalt = sota ? 18 + sota : 8, f = [...document.querySelectorAll('.font')].find(n => g.compareDocumentPosition(n) & Node.DOCUMENT_POSITION_FOLLOWING);
    const peu = f ? parteixTitol(f.textContent, Math.floor(w / 5.6)).split('<br>') : [], baix = peu.length ? 14 + 15 * peu.length : 8, costat = 14, H = g._alt + dalt + baix, W = w + 2 * costat;
    // El gràfic queda com a la pantalla; el títol i la font es dibuixen a fora, sobre el mateix llenç.
    const url = await g._P.toImage({ data: g.data, layout: { ...l, font: { ...l.font, family: lletra }, width: w, height: g._alt } }, { format: 'png', width: w, height: g._alt, scale: 2 });
    const img = new Image(); img.src = url; await img.decode();
    const c = el('canvas'), x = c.getContext('2d'); c.width = W * 2; c.height = H * 2; x.scale(2, 2);
    x.fillStyle = fons; x.fillRect(0, 0, W, H); x.drawImage(img, costat, dalt, w, g._alt);
    x.fillStyle = color; x.font = `bold 17px ${lletra}`; linies.forEach((t, i) => x.fillText(t, costat, 28 + 22 * i));
    x.font = `13px ${lletra}`; if (lloc) x.fillText(lloc, costat, 26 + 22 * linies.length);
    x.font = `11px ${lletra}`; x.globalAlpha = .8; peu.forEach((t, i) => x.fillText(t, costat, H - baix + 16 + 15 * i));
    const blob = await new Promise(fet => { c.toBlob(fet, 'image/png'); }), a = el('a', { href: URL.createObjectURL(blob), download: `${`${titol} - ${lloc || pantalla}`.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').slice(0, 140)}.png` });
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  } catch (e) { console.error(e); boto.title = "No s'ha pogut crear la imatge"; } finally { boto.disabled = false; }
}

function falla(g) {
  const pinta = g._torna;
  g.replaceChildren(el('div', { class: 'grafic-error' }, "No s'ha pogut carregar el gràfic.", el('button', { type: 'button', class: 'boto', onclick: () => { g.replaceChildren(); pinta(); } }, 'Torna-ho a provar')));
}
/** Posa un gràfic a la pàgina. op.lib: «geo» per als mapes; op.enPintar(gd, Plotly): què fer un cop dibuixat. */
export function grafic(fig, op = {}) {
  const l = fig.layout, text = l.title && l.title.text, alt = l.height || 450;
  const caixa = afegeix(el('div', { class: 'grafic-caixa' })), net = String(text || '').replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).join(' ');
  // Amb pocs anys (el Lluçanès comença el 2024), l'eix posaria marques a mig any: «2.024,5».
  const anys = fig.data.filter(d => d.orientation !== 'h').flatMap(d => d.x || []).map(Number);
  if (l.xaxis && anys.length && anys.every(a => Number.isInteger(a) && a > 1900 && a < 2100) && Math.max(...anys) - Math.min(...anys) <= 5) l.xaxis.dtick ??= 1;
  const fora = titolFora && net;
  if (fora) {
    dins(caixa, () => afegeix(el('div', { class: 'grafic-titol' }, net)));
    l.title = { text: '' }; const t = l.margin && l.margin.t; l.margin = { ...(l.margin || {}), t: t === undefined ? 48 : Math.max(Math.trunc(t) - 30, 18) };
  }
  const g = el('div', { class: 'grafic', style: `height:${alt}px`, role: 'img', 'aria-label': net || 'Gràfic' });
  g._titol = net; g._op = op; g._fig = fig; g._alt = alt; caixa.append(g);
  if (fig.data.length) caixa.append(el('button', { type: 'button', class: 'boto-imatge', 'aria-label': 'Descarrega el gràfic com a imatge', title: 'Descarrega el gràfic com a imatge', onclick: e => baixaImatge(g, e.currentTarget), html: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12M7 11l5 5 5-5M4 20h16"/></svg>' }));
  const dibuixa = async () => {
    let P; try { P = await plotly(op.lib); } catch (e) { console.error(e); if (g.isConnected) falla(g); return; }
    if (!g.isConnected) return;
    const v = vesteix(fig), t0 = tema(); g._ample = g.clientWidth;
    await P.newPlot(g, v.data, { ...v.layout, width: g._ample, height: alt }, { displaylogo: false, displayModeBar: 'hover', modeBarButtonsToRemove: ['lasso2d', 'select2d', 'sendDataToCloud', 'toImage'], responsive: false, ...(op.config || {}) });
    if (!g.isConnected) { P.purge(g); return; }   // s'ha canviat de pantalla mentre es dibuixava
    g._P = P;
    if (tema() !== t0) { const n = vesteix(fig); await P.react(g, n.data, { ...n.layout, width: g._ample, height: alt }); if (!g._P) return; }   // el tema ha canviat mentre es dibuixava (en acabar d'imprimir)
    if (mides) mides.observe(g);
    if (op.enPintar) op.enPintar(g, P);
  };
  g._pinta = () => { g._pinta = null; g._fent = dibuixa(); return g._fent; };      // _fent: qui imprimeix o baixa la imatge l'espera
  g._torna = g._pinta;
  if (vistos) vistos.observe(g); else g._pinta();
  return caixa;
}

/** Gràfics de dos en dos, en pestanyes: [[nom, esquerra, dreta]]. Només es dibuixa la pestanya triada. */
export function pestanyes(clau, llista) {
  if (llista.length === 1) { columnes([1, 1], llista[0][1], llista[0][2]); return; }
  regio('pestanyes-grafics', () => {
    const v = segments(`g_${clau}`, llista.map(p => p[0]), { etiqueta: 'Gràfics', centrat: true }), p = llista.find(x => x[0] === v);
    columnes([1, 1], p[1], p[2]);
  });
}
