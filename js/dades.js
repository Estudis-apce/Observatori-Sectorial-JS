// Magatzem de dades: baixa els JSON de dades/ quan calen i en fa taules per freqüència (trimestral, anual i mensual).
import { num } from './format.js';

export let base = null;          // dades/base.json: períodes, mestre de municipis, famílies publicades...
const memoria = new Map();       // adreça -> promesa amb el JSON

export function json(cami) {
  if (!memoria.has(cami)) {
    memoria.set(cami, fetch(`dades/${cami}`, { cache: 'no-cache' }).then(r => {
      if (!r.ok) throw new Error(`No s'ha pogut llegir ${cami} (${r.status})`);
      return r.json();
    }).catch(e => { memoria.delete(cami); throw e; }));
  }
  return memoria.get(cami);
}

/** Font d'una freqüència: `idx` són els períodes i `data`, les dates; les sèries es van afegint per territoris. */
class Font {
  constructor(clau, taula, freq) { this.clau = clau; this.taula = taula; this.freq = freq; this.series = new Map(); }
  prepara(idx, data) { this.idx = idx; this.data = data; }
  te(c) { return this.series.has(c); }
  col(c) {
    const v = this.series.get(c);
    if (!v) throw new Error(`No hi ha la sèrie «${c}» (${this.clau})`);
    return v;
  }
  afegeix(c, v) { const l = this.idx.length, s = new Array(l).fill(NaN); v[1].forEach((x, i) => { s[v[0] + i] = num(x); }); this.series.set(c, s); }
}

export const DT = {
  terr: new Font('terr', 'terr', 't'), terr_y: new Font('terr_y', 'terr', 'y'), monthly: new Font('monthly', 'terr', 'm'),
  mun: new Font('mun', 'mun', 't'), mun_y: new Font('mun_y', 'mun', 'y'),
  dis: new Font('dis', 'dis', 't'), dis_y: new Font('dis_y', 'dis', 'y'),
};

export async function carregaBase() {
  if (base) return base;
  base = await json('base.json');
  for (const f of Object.values(DT)) {
    if (f.freq === 't') f.prepara(base.trimestres.map(t => t[0]), base.trimestres.map(t => t[1]));
    else if (f.freq === 'y') f.prepara(base.anys.map(String), base.anys);
    else f.prepara(base.mesos, base.mesos);
  }
  return base;
}

const carregats = new Map();
/** Un tros de dades (un territori): cada sèrie va com a [primera posició, valors]. */
function tros(cami) {
  if (!carregats.has(cami)) {
    carregats.set(cami, json(cami).then(j => {
      for (const [clau, series] of Object.entries(j)) for (const [c, v] of Object.entries(series)) DT[clau].afegeix(c, v);
    }).catch(e => { carregats.delete(cami); throw e; }));
  }
  return carregats.get(cami);
}
const fitxer = (carpeta, nom) => `${carpeta}/${base.fitxers[carpeta][nom]}.json`;

export const carrega = {
  espanya: () => tros('territoris/espanya.json'),
  registradors: () => tros('territoris/registradors.json'),
  territori: (...noms) => Promise.all(noms.map(n => tros(fitxer('territoris', n)))),
  municipi: (...noms) => Promise.all(noms.map(n => tros(fitxer('municipis', n)))),
  districte: (...noms) => Promise.all(noms.map(n => tros(fitxer('districtes', n)))),
};
export const teMunicipi = nom => nom in base.fitxers.municipis;
