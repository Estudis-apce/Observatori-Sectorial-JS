// Excel (.xlsx) amb el format de l'app: capçalera terracota, files alternes, números amb format i capçalera fixada. Sense llibreries.
import { esNum } from './format.js';

const cod = new TextEncoder();
const CRC = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc32 = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
async function comprimeix(b) {
  if (typeof CompressionStream === 'undefined') return null;
  try { return new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer()); } catch { return null; }   // sense «deflate-raw», el fitxer va sense comprimir
}
/** ZIP a partir de [[nom, text o bytes]]. */
export async function zip(fitxers) {
  const parts = [], central = []; let pos = 0;
  const ara = new Date(), hora = (ara.getHours() << 11) | (ara.getMinutes() << 5) | (ara.getSeconds() >> 1);
  const dia = ((ara.getFullYear() - 1980) << 9) | ((ara.getMonth() + 1) << 5) | ara.getDate();
  for (const [nom, cont] of fitxers) {
    const b = typeof cont === 'string' ? cod.encode(cont) : cont, n = cod.encode(nom), comp = await comprimeix(b), dades = comp || b;
    const cap = new DataView(new ArrayBuffer(26));   // camps comuns de les dues capçaleres
    [[0, 20], [2, 0x0800], [4, comp ? 8 : 0], [6, hora], [8, dia], [22, n.length]].forEach(([p, v]) => cap.setUint16(p, v, true));
    [[10, crc32(b)], [14, dades.length], [18, b.length]].forEach(([p, v]) => cap.setUint32(p, v, true));
    const comuns = new Uint8Array(cap.buffer), cua = new DataView(new ArrayBuffer(14)); cua.setUint32(10, pos, true);
    parts.push(Uint8Array.of(0x50, 0x4B, 3, 4), comuns, n, dades);
    central.push(Uint8Array.of(0x50, 0x4B, 1, 2, 20, 0), comuns, new Uint8Array(cua.buffer), n);
    pos += 30 + n.length + dades.length;
  }
  const mida = central.reduce((a, b) => a + b.length, 0), fi = new DataView(new ArrayBuffer(22));
  fi.setUint32(0, 0x06054B50, true); fi.setUint16(8, fitxers.length, true); fi.setUint16(10, fitxers.length, true); fi.setUint32(12, mida, true); fi.setUint32(16, pos, true);
  return new Uint8Array(await new Blob([...parts, ...central, fi.buffer]).arrayBuffer());
}

const X = t => String(t).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const lletra = c => { let s = ''; for (; c > 0; c = Math.floor((c - 1) / 26)) s = String.fromCharCode(65 + (c - 1) % 26) + s; return s; };
const CAP = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', PAQ = 'http://schemas.openxmlformats.org/package/2006';
const TIPUS = 'application/vnd.openxmlformats-officedocument.spreadsheetml';

/** Registre d'estils del llibre: {fons, color, negreta, format, centrat} -> número d'estil. */
class Estils {
  constructor() {
    this.claus = ['']; this.formats = []; this.fons = ['<patternFill patternType="none"/>', '<patternFill patternType="gray125"/>'];
    this.lletres = ['<sz val="11"/><name val="Calibri"/><family val="2"/>']; this.xfs = ['<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'];
  }
  static pos(l, v) { const i = l.indexOf(v); return i >= 0 ? i : l.push(v) - 1; }
  num(s) {
    if (!s) return 0;
    const k = JSON.stringify([s.fons, s.color, s.negreta, s.format, s.centrat]), i = this.claus.indexOf(k);
    if (i >= 0) return i;
    const f = s.fons ? Estils.pos(this.fons, `<patternFill patternType="solid"><fgColor rgb="FF${s.fons}"/><bgColor rgb="FF${s.fons}"/></patternFill>`) : 0;
    const t = Estils.pos(this.lletres, `${s.negreta ? '<b/>' : ''}<sz val="11"/>${s.color ? `<color rgb="FF${s.color}"/>` : ''}<name val="Calibri"/><family val="2"/>`);
    const n = s.format ? { '#,##0': 3, '#,##0.00': 4 }[s.format] ?? 164 + Estils.pos(this.formats, s.format) : 0;
    this.xfs.push(`<xf numFmtId="${n}" fontId="${t}" fillId="${f}" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1"`
      + (s.centrat ? ' applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>' : '/>'));
    return this.claus.push(k) - 1;
  }
  xml() {
    const bloc = (nom, l, f) => `<${nom} count="${l.length}">${l.map(f).join('')}</${nom}>`;
    return `${CAP}<styleSheet xmlns="${NS}">${this.formats.length ? bloc('numFmts', this.formats, (f, i) => `<numFmt numFmtId="${164 + i}" formatCode="${X(f)}"/>`) : ''}`
      + bloc('fonts', this.lletres, f => `<font>${f}</font>`) + bloc('fills', this.fons, f => `<fill>${f}</fill>`)
      + '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
      + bloc('cellXfs', this.xfs, x => x) + '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
  }
}
function cella(c, ref, estils) {
  if (!c) return '';
  const cap = `<c r="${ref}" s="${estils.num(c.s)}"`;
  if (typeof c.v === 'number') return Number.isFinite(c.v) ? `${cap}><v>${c.v}</v></c>` : `${cap}/>`;
  return c.v === null || c.v === undefined || c.v === '' ? `${cap}/>` : `${cap} t="inlineStr"><is><t xml:space="preserve">${X(c.v)}</t></is></c>`;
}
function xmlFull(f, estils) {
  const nCols = Math.max(1, ...f.files.map(x => x.length));
  const files = f.files.map((fila, r) => `<row r="${r + 1}">${fila.map((c, k) => cella(c, lletra(k + 1) + (r + 1), estils)).join('')}</row>`).join('');
  let vista = '';
  if (f.fixa) {
    const [, c, r] = f.fixa.match(/([A-Z]+)(\d+)/), nc = c.charCodeAt(0) - 65, nf = r - 1;
    vista = `<pane${nc ? ` xSplit="${nc}"` : ''}${nf ? ` ySplit="${nf}"` : ''} topLeftCell="${f.fixa}" activePane="${nc && nf ? 'bottomRight' : nf ? 'bottomLeft' : 'topRight'}" state="frozen"/>`;
  }
  return `${CAP}<worksheet xmlns="${NS}"><dimension ref="A1:${lletra(nCols)}${Math.max(1, f.files.length)}"/><sheetViews><sheetView workbookViewId="0">${vista}</sheetView></sheetViews>`
    + `<sheetFormatPr defaultRowHeight="15"/>${f.amples ? `<cols>${f.amples.map((a, i) => `<col min="${i + 1}" max="${i + 1}" width="${a}" customWidth="1"/>`).join('')}</cols>` : ''}`
    + `<sheetData>${files}</sheetData>${f.unions && f.unions.length ? `<mergeCells count="${f.unions.length}">${f.unions.map(u => `<mergeCell ref="${u}"/>`).join('')}</mergeCells>` : ''}</worksheet>`;
}

/** Llibre d'Excel. fulls: [{nom, files: [[{v, s}]], amples, fixa: 'B3', unions: ['B1:E1']}]. Retorna un Blob. */
export async function llibre(fulls) {
  const estils = new Estils(), xmls = fulls.map(f => xmlFull(f, estils)), n = fulls.length, num = fulls.map((_, i) => i + 1);
  const bytes = await zip([
    ['[Content_Types].xml', `${CAP}<Types xmlns="${PAQ}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>`
      + `<Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${TIPUS}.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${TIPUS}.styles+xml"/>`
      + `${num.map(i => `<Override PartName="/xl/worksheets/sheet${i}.xml" ContentType="${TIPUS}.worksheet+xml"/>`).join('')}</Types>`],
    ['_rels/.rels', `${CAP}<Relationships xmlns="${PAQ}/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `${CAP}<workbook xmlns="${NS}" xmlns:r="${REL}"><sheets>${fulls.map((f, i) => `<sheet name="${X(f.nom)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `${CAP}<Relationships xmlns="${PAQ}/relationships">${num.map(i => `<Relationship Id="rId${i}" Type="${REL}/worksheet" Target="worksheets/sheet${i}.xml"/>`).join('')}`
      + `<Relationship Id="rId${n + 1}" Type="${REL}/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', estils.xml()],
    ...xmls.map((x, i) => [`xl/worksheets/sheet${i + 1}.xml`, x]),
  ]);
  return new Blob([bytes], { type: `${TIPUS}.sheet` });
}

const MARCA = { fons: 'C1571E', color: 'FFFFFF', negreta: true, centrat: true };
/** Full d'una Vista (indicadors en files, períodes en columnes). */
export function fullDeVista(nom, v, format = '#,##0', filesUnDecimal = []) {
  const files = [], unions = [], c = (x, s) => ({ v: x, s });
  if (Array.isArray(v.cols[0])) {
    const dalt = [c(v.nivells[0], MARCA)], sota = [c(v.nivells[1], MARCA)];
    for (let i = 0, k; i < v.cols.length; i = k) {
      for (k = i; k < v.cols.length && v.cols[k][0] === v.cols[i][0]; k++) { dalt.push(c(k === i ? v.cols[i][0] : null, MARCA)); sota.push(c(v.cols[k][1], MARCA)); }
      if (k - i > 1) unions.push(`${lletra(i + 2)}1:${lletra(k + 1)}1`);
    }
    files.push(dalt, sota);
  } else files.push([c('', MARCA), ...v.cols.map(x => c(x, MARCA))]);
  const inici = files.length;
  v.files.forEach((f, i) => {
    let fmt = filesUnDecimal.includes(f.nom) ? '#,##0.0' : format;
    if (v.excelDecimals && fmt === '#,##0' && f.v.some(x => esNum(x) && !Number.isInteger(x))) fmt = '#,##0.00';
    const s = { fons: i % 2 ? 'E3A94C' : 'FFFFFF', centrat: true, format: fmt };
    files.push([c(f.nom, MARCA), ...f.v.map((x, k) => c(esNum(x) || typeof x === 'string' ? x : null, v.formatsCol ? { ...s, format: v.formatsCol[k] } : s))]);
  });
  const ampla = k => Math.min(Math.max(Math.max(...files.map(f => (f[k] && f[k].v !== null && f[k].v !== undefined ? String(f[k].v).length : 0))) + 2, 10), 40);
  return { nom, files, unions, amples: files[0].map((_, k) => ampla(k)), fixa: `B${inici + 1}` };
}
export function baixa(blob, nom) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nom; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
