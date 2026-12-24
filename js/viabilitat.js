// Càlculs de Viabilitat Financera: compte de resultats, cash flows trimestrals, TIR i payback. Sense res de pantalla.
import { arrod } from './format.js';

export const TRIMESTRES = 10;           // T0..T9
export const MIN_OFERTA = 5;            // habitatges nous en oferta perquè el preu per m² sigui orientatiu
/** Hipòtesis per defecte, en %. El crèdit és el que falta dels recursos propis fins a 100. */
export const HIPOTESIS = { propis: 40, honoraris: 7, admin: 5, iva_sol: 16, altres_sol: 3, llicencies: 5, comercial: 5, iva_edif: 7, legals: 2, altres_edif: 3, constitucio: 1 };
const OBRA = [5, 10, 20, 25, 25, 15, 0, 0, 0, 0], VENDA = [15, 15, 10, 10, 10, 10, 10, 10, 5, 5], INICI = [100, 0, 0, 0, 0, 0, 0, 0, 0, 0];
/** Repartiment de cada concepte entre els trimestres, en %. */
export const CORBES = [['EVOLUCIÓ DE LA CONSTRUCCIÓ', OBRA], ['EVOLUCIÓ DE LES VENDES', VENDA], ['SÒL', INICI], ['ADMINISTRACIÓ DE LA PROMOCIÓ', OBRA], ['COMERCIALITZACIÓ DE LA PROMOCIÓ', VENDA],
  ['IVA SÒL', INICI], ['IVA VENDES', VENDA], ['DESPESES DE CONSTITUCIÓ', [0, 0, 100, 0, 0, 0, 0, 0, 0, 0]]];

const suma = l => l.reduce((a, b) => a + b, 0);
const acumula = l => { let s = 0; return l.map(x => (s += x)); };

/** Etiquetes dels trimestres a partir d'una data «AAAA-MM-DD». */
export function trimestres(data) {
  const [a, m] = data.split('-').map(Number), t = a * 4 + Math.floor((m - 1) / 3);
  return Array.from({ length: TRIMESTRES }, (_, i) => `${Math.floor((t + i) / 4)}T${(t + i) % 4 + 1}`);
}

/** Compte de resultats. rendibilitat (%) o, si es fixa el preu del sòl, sol (€). interessos: els del càlcul dinàmic. */
function estatic({ superficie, preu, cost, rendibilitat, sol, h }, interessos) {
  const p = k => h[k] / 100, credit = 1 - p('propis'), ingressos = preu * superficie, obra = cost * superficie;
  const edificacio = obra + p('honoraris') * obra + p('llicencies') * obra + p('legals') * obra + p('altres_edif') * obra, admin = p('admin') * obra, comercial = p('comercial') * ingressos;
  const sol1 = rendibilitat === null ? sol : (ingressos / (1 + rendibilitat / 100) - edificacio - admin - comercial) / (1 + p('altres_sol')), totalSol = sol1 + p('altres_sol') * sol1;
  const despeses = totalSol + edificacio + admin + comercial, baii = ingressos - despeses, constitucio = p('constitucio') * credit * ingressos;
  return { ingressos, obra, sol: sol1, totalSol, edificacio, admin, comercial, despeses, baii, interessos, constitucio, bai: baii - interessos - constitucio, propis: p('propis') * ingressos, credit };
}

/** Cash flows trimestrals. El crèdit es disposa del tercer al sisè trimestre i es torna del setè al novè. */
function dinamic(e, corbes, interes, h) {
  const tipus = interes / 100 / 4, pes = Object.fromEntries(corbes.map(([nom, v]) => { const t = suma(v); return [nom, v.map(x => (t ? x / t : x / 100))]; }));
  const per = (nom, total) => pes[nom].map(x => x * total), zeros = () => Array(TRIMESTRES).fill(0);
  const vendes = per('EVOLUCIÓ DE LES VENDES', e.ingressos), ivaVendes = per('IVA VENDES', h.iva_edif / 100 * e.obra), sol = per('SÒL', e.totalSol), edificacio = per('EVOLUCIÓ DE LA CONSTRUCCIÓ', e.edificacio);
  const admin = per('ADMINISTRACIÓ DE LA PROMOCIÓ', e.admin), comercial = per('COMERCIALITZACIÓ DE LA PROMOCIÓ', e.comercial), ivaSol = per('IVA SÒL', h.iva_sol / 100 * e.sol), constitucio = per('DESPESES DE CONSTITUCIÓ', e.constitucio);
  const abans = vendes.map((v, i) => v + ivaVendes[i] - sol[i] - edificacio[i] - admin[i] - comercial[i] - ivaSol[i]), abansAcum = acumula(abans);
  const credit = zeros(), interessos = zeros(), saldo = zeros(), devolucions = zeros();
  credit[2] = (-abansAcum[2] + constitucio[2] - e.propis) / (1 - tipus); interessos[2] = tipus * credit[2]; saldo[2] = credit[2];
  for (const i of [3, 4, 5]) { credit[i] = (-abans[i] + interessos[i - 1]) / (1 - tipus); saldo[i] = saldo[i - 1] + credit[i]; interessos[i] = tipus * credit[i]; }
  devolucions[6] = e.credit * suma(vendes.slice(0, 7));
  for (const i of [7, 8]) devolucions[i] = e.credit * vendes[i];
  for (const i of [6, 7, 8]) credit[i] = devolucions[i] - saldo[i - 1];
  const despres = abans.map((v, i) => v + credit[i] - constitucio[i] - interessos[i] - devolucions[i]), despresAcum = acumula(despres);
  return { files: [['EVOLUCIÓ DE LES VENDES', vendes], ['IVA VENDES', ivaVendes], ['SÒL', sol], ['EDIFICACIÓ', edificacio], ['ADMINISTRACIÓ DE LA PROMOCIÓ', admin], ['COMERCIALITZACIÓ DE LA PROMOCIÓ', comercial], ['IVA SÒL', ivaSol],
    ['DESPESES DE CONSTITUCIÓ', constitucio], ['CASH FLOW ABANS DE FINANÇAMENT', abans], ['CASH FLOW ABANS DE FINANÇAMENT ACUM', abansAcum], ['CRÈDIT UTILITZAT', credit], ['INTERESSOS SOBRE EL SALDO VIU', interessos],
    ['SALDO VIU DEL CRÈDIT', saldo], ['DEVOLUCIONS DEL PRINCIPAL', devolucions], ['CASH FLOW DESPRÉS DE FINANÇAMENT', despres], ['CASH FLOW DESPRÉS DE FINANÇAMENT ACUM', despresAcum]], abans, abansAcum, despres, despresAcum, interessos: suma(interessos) };
}

/** Arrels reals entre 0 i `fi` del polinomi c[0] + c[1]·x + …: entre dos extrems consecutius n'hi ha com a molt una. */
function arrels(c, fi) {
  if (c.length < 2) return [];
  const f = x => { const y = c.reduceRight((s, v) => s * x + v, 0); return Math.abs(y) <= 1e-13 * c.reduceRight((s, v) => s * x + Math.abs(v), 0) ? 0 : y; }, punts = [0, ...arrels(c.slice(1).map((v, i) => v * (i + 1)), fi), fi], r = [];
  for (let i = 1; i < punts.length; i++) {
    let a = punts[i - 1], b = punts[i]; const fa = f(a), fb = f(b);
    if (fb === 0) { r.push(b); continue; }
    if (fa === 0 || fa > 0 === fb > 0) continue;
    for (let m = (a + b) / 2; m !== a && m !== b; m = (a + b) / 2) if (f(m) > 0 === fa > 0) a = m; else b = m;
    r.push(b);
  }
  return r;
}
/** TIR anualitzada (la trimestral × 4), en %. Si n'hi ha més d'una, la més propera a zero; si no n'hi ha cap, NaN. */
export function tir(fluxos) {
  const c = [...fluxos];
  while (c.length && c[c.length - 1] === 0) c.pop();
  while (c.length && c[0] === 0) c.shift();
  if (c.length < 2 || !c.every(Number.isFinite)) return NaN;
  const taxes = arrels(c, 1 + Math.max(...c.map(v => Math.abs(v / c[c.length - 1])))).filter(x => x > 0).map(x => 1 / x - 1);
  return taxes.length ? arrod(taxes.reduce((a, b) => (Math.abs(b) < Math.abs(a) ? b : a)) * 400, 2) : NaN;
}

/** Tot el càlcul. d: {superficie, preu, cost, interes, rendibilitat, sol, h: hipòtesis en %, corbes: [[nom, %…]], trimestres}. */
export function calcula(d) {
  const D = dinamic(estatic(d, 0), d.corbes, d.interes, d.h), e = estatic(d, D.interessos);
  const k = D.despresAcum.findIndex((v, i) => v > 0 && D.despresAcum.slice(i).every(x => x >= 0));
  return { ...e, dinamic: D, tir: tir(D.despres), payback: k < 0 ? null : d.trimestres[k], roe: e.propis ? e.bai / e.propis * 100 : NaN, roi: e.despeses ? e.baii / e.despeses * 100 : NaN };
}
