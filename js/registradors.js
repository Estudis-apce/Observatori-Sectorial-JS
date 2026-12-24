// Compra estrangera a Espanya segons el Col·legi de Registradors: quota, mapes per comunitat i zona d'origen, i nacionalitats.
import { tema, TERRACOTA } from './colors.js';
import { DT, json } from './dades.js';
import { es, esNum, esSigne, fix, parell } from './format.js';
import { suma, Taula } from './taula.js';
import { afegeix, caixa, columnes, el, html, info, multiple, nota } from './ui.js';
import { disposicio, grafic, linies } from './grafics.js';
import { metrica, targetes } from './targetes.js';

const ZONES = { UnionEuropea: 'Unió Europea', RestoEuropa: 'Resta d’Europa', Africa: 'Àfrica', Asia: 'Àsia', AmericaDelSur: 'Amèrica del Sud', AmericaDelNorte: 'Amèrica del Nord',
  AmericaCentralYCaribe: 'Amèrica Central i Carib', Oceania: 'Oceania' };
const PAISOS = { Alemania: 'Alemanya', Argelia: 'Algèria', Argentina: 'Argentina', Belgica: 'Bèlgica', Bulgaria: 'Bulgària', China: 'Xina', Colombia: 'Colòmbia', Dinamarca: 'Dinamarca',
  EstadosUnidos: 'Estats Units', Finlandia: 'Finlàndia', Francia: 'França', Hungria: 'Hongria', Irlanda: 'Irlanda', Italia: 'Itàlia', Lituania: 'Lituània', Luxemburgo: 'Luxemburg',
  Marruecos: 'Marroc', Noruega: 'Noruega', PaisesBajos: 'Països Baixos', Pakistan: 'Pakistan', Polonia: 'Polònia', Portugal: 'Portugal', ReinoUnido: 'Regne Unit', RepublicaCheca: 'Txèquia',
  Rumania: 'Romania', Rusia: 'Rússia', Suecia: 'Suècia', Suiza: 'Suïssa', Ucrania: 'Ucraïna', Venezuela: 'Veneçuela' };
const bandera = Object.fromEntries(Object.entries(PAISOS).map(([codi, nom]) => [nom, `recursos/banderes/${codi}.png`]));
// Països de cada zona (agrupació geogràfica de l'ONU). Espanya no hi és: és on es compra.
const ISO = {
  'Unió Europea': 'AUT BEL BGR HRV CYP CZE DNK EST FIN FRA DEU GRC HUN IRL ITA LVA LTU LUX MLT NLD POL PRT ROU SVK SVN SWE',
  'Resta d’Europa': 'ALB AND BLR BIH CHE GBR ISL LIE MCO MDA MKD MNE NOR RUS SMR SRB UKR XKX',
  Àfrica: 'DZA AGO BEN BWA BFA BDI CMR CPV CAF TCD COM COG COD CIV DJI EGY GNQ ERI SWZ ETH GAB GMB GHA GIN GNB KEN LSO LBR LBY MDG MWI MLI MRT MUS MAR MOZ NAM NER NGA RWA STP SEN SYC SLE SOM ZAF SSD SDN TZA TGO TUN UGA ZMB ZWE ESH',
  Àsia: 'AFG ARM AZE BHR BGD BTN BRN KHM CHN GEO IND IDN IRN IRQ ISR JPN JOR KAZ KWT KGZ LAO LBN MYS MDV MNG MMR NPL PRK OMN PAK PSE PHL QAT SAU SGP KOR LKA SYR TWN TJK THA TLS TUR TKM ARE UZB VNM YEM',
  'Amèrica del Nord': 'USA CAN GRL',
  'Amèrica Central i Carib': 'MEX BLZ CRI SLV GTM HND NIC PAN CUB DOM HTI JAM TTO BHS BRB PRI ATG DMA GRD KNA LCA VCT',
  'Amèrica del Sud': 'ARG BOL BRA CHL COL ECU GUY PRY PER SUR URY VEN',
  Oceania: 'AUS NZL PNG FJI SLB VUT NCL WSM TON KIR FSM MHL PLW NRU TUV',
};
const CCAA = [['Andalusia', 'Andalucía'], ['Aragó', 'Aragón'], ['Astúries', 'Asturias (Principado de)'], ['Illes Balears', 'Balears (Illes)'], ['Canàries', 'Canarias'], ['Cantàbria', 'Cantabria'],
  ['Castella i Lleó', 'Castilla y León'], ['Castella-la Manxa', 'Castilla-La Mancha'], ['Catalunya', 'Cataluña'], ['Comunitat Valenciana', 'Comunitat Valenciana'], ['Extremadura', 'Extremadura'],
  ['Galícia', 'Galicia'], ['Comunitat de Madrid', 'Madrid (Comunidad de)'], ['Regió de Múrcia', 'Murcia (Región de)'], ['Navarra', 'Navarra (C. Foral de)'], ['País Basc', 'País Vasco'], ['La Rioja', 'Rioja (La)']];

const rampa = () => (tema() === 'dark' ? [['#4A3326', '#6E4128', '#99552F', '#C9713F', '#FFB27A'], 'rgba(255,255,255,0.25)'] : [['#F6E1D4', '#ECBFA2', '#DB9369', '#C1571E', '#7A2F0A'], 'rgba(255,255,255,0.9)']);
const aTrams = colors => colors.flatMap((c, i) => [[i / colors.length, c], [(i + 1) / colors.length, c]]);
const quants = (v, talls) => talls.filter(t => v >= t).length;
const pct1 = v => `${fix(v, 1).replace('.', ',')} %`;
const llista = (noms, colors, n, p) => html(noms.map((nom, i) => `<div><i style="background:${colors[i]}"></i><span>${nom}</span><b>${n[i]}</b><em>${p[i]}</em></div>`).join(''), 'llista-mapa');
const FIX = { displayModeBar: false, scrollZoom: false };

const trimestres = () => DT.terr.idx;
const nacional = p => (DT.terr.te(`${p}_Nacional`) ? DT.terr.col(`${p}_Nacional`) : trimestres().map(() => NaN));
const enAny = (idx, any) => idx.filter(t => t.startsWith(`${any}T`));

export function estrangers(any) {
  const idx = trimestres(), quota = nacional('porcvivextregis'), total = nacional('trvivtregis');
  if (!quota.some(esNum)) { nota('No hi ha dades registrals.'); return; }
  // Els trimestres sense nombre d'estrangers publicat surten del % sobre les compravendes registrades.
  const nombre = nacional('trvivextregis').map((v, i) => (esNum(v) ? v : quota[i] * total[i]));
  const d = { nombre, quota: quota.map(v => v * 100), quota4t: nacional('porcvivextregis4t').map(v => v * 100), nombre4t: nombre.map((_, i) => (i >= 3 ? suma(nombre.slice(i - 3, i + 1)) : NaN)) };
  const trimestre = enAny(idx, any).filter(t => esNum(quota[idx.indexOf(t)])).pop();
  if (trimestre) {
    nota(`${trimestre} · Compravendes d’habitatge amb adquirent de nacionalitat estrangera i pes sobre el total, segons el Col·legi de Registradors.`);
    const i = idx.indexOf(trimestre), a = idx.indexOf(`${any - 1}${trimestre.slice(4)}`), panells = [];
    const blocs = [[trimestre, 'nombre', 'quota'], ['últims 4 trimestres', 'nombre4t', 'quota4t']].filter(b => esNum(d[b[1]][i]) && esNum(d[b[2]][i]));
    blocs.forEach(([p]) => panells.push([`Compravendes per estrangers · ${p}`, [[`Quota · ${p}`, '% sobre el total']], 'percentatge']));
    targetes(panells, () => blocs.forEach(([p, n, q]) => {
      const n0 = d[n][a], q0 = d[q][a];
      metrica(`Compravendes per estrangers · ${p}`, parell(d[n][i]), n0 > 0 ? `${esSigne((d[n][i] / n0 - 1) * 100, 1)}%` : null);
      metrica(`Quota · ${p}`, d[q][i], esNum(q0) ? `${esSigne(d[q][i] - q0, 2)} p.p.` : null, { dec: 2, suf: ' %', color: 'off' });
    }));
    mapaCcaa(trimestre);
  }
  const pos = quota.map((v, i) => (esNum(v) ? i : -1)).filter(i => i >= 0), tros = v => v.slice(pos[0], pos[pos.length - 1] + 1), ix = tros(idx);
  const evolucio = (col, nom, titol, eix, suf, fmt) => () => {
    const f = linies(new Taula(ix, 'Trimestre', [nom], { [nom]: tros(d[col]) }), [nom], titol, eix);
    f.layout.showlegend = false; f.data.forEach(t => { t.hovertemplate = `%{x} · %{y:${fmt}}${suf}`; }); f.layout.yaxis.ticksuffix = suf; grafic(f);
  };
  columnes([1, 1], evolucio('nombre', 'Compravendes per estrangers', 'Evolució trimestral de les compravendes per estrangers', 'Nombre de compravendes', '', ',.0f'),
    evolucio('quota', '% sobre el total', 'Evolució trimestral del pes sobre el total de compravendes', '% de compravendes', ' %', '.2f'));
}

function mapaCcaa(trimestre) {
  const i = trimestres().indexOf(trimestre), v = c => (DT.terr.te(c) ? DT.terr.col(c)[i] : NaN);
  const d = CCAA.map(([nom, s]) => [nom, v(`porcvivextregis_${s}`), v(`trvivtregis_${s}`)]).filter(x => esNum(x[1]) && esNum(x[2])).map(([nom, q, t]) => [nom, q * 100, parell(q * t)]).sort((a, b) => b[1] - a[1]);
  if (!d.length) return;   // les comunitats es publiquen des del 2022
  const [colors, vora] = rampa(), z = d.map(x => quants(x[1], [5, 10, 20, 30])), n = d.map(x => es(x[2])), p = d.map(x => pct1(x[1])), noms = d.map(x => x[0]);
  const fig = { data: [{ type: 'choropleth', geojson: 'dades/geo/ccaa.json', locations: noms, z, zmin: -0.5, zmax: colors.length - 0.5, colorscale: aTrams(colors), showscale: false, marker: { line: { color: vora, width: 0.8 } },
    hovertext: noms.map((nom, k) => `${nom}<br>${p[k]} de les compravendes<br>${n[k]} per estrangers`), hovertemplate: '%{hovertext}<extra></extra>' }],
  layout: disposicio(`Compra estrangera per comunitat autònoma · ${trimestre}`, '', null, { tickformat: null, height: 420, margin: { l: 0, r: 0, t: 40, b: 0 }, dragmode: false,
    geo: { visible: false, projection: { type: 'mercator' }, lonaxis: { range: [-11.9, 4.5] }, lataxis: { range: [33.6, 44] }, bgcolor: 'rgba(0,0,0,0)' } }) };
  columnes([3, 2], () => grafic(fig, { lib: 'geo', config: FIX }), () => llista(noms, z.map(k => colors[k]), n, p));
}

function mapaZones(zones, trimestre) { // zones: [[nom, %, nombre]]
  zones = [...zones].sort((a, b) => b[1] - a[1]);
  const [rmp, vora] = rampa(), colors = zones.map(x => rmp[quants(x[1], [1, 5, 10, 25])]), n = zones.map(x => es(x[2])), p = zones.map(x => pct1(x[1])), punts = zones.flatMap(([nom], i) => ISO[nom].split(' ').map(iso => [iso, i, `${nom}<br>${n[i]} compravendes · ${p[i]}`]));
  grafic({ data: [{ type: 'choropleth', locationmode: 'ISO-3', locations: punts.map(x => x[0]), z: punts.map(x => x[1]), zmin: -0.5, zmax: zones.length - 0.5, colorscale: aTrams(colors), showscale: false,
    marker: { line: { color: vora, width: 0.4 } }, hovertext: punts.map(x => x[2]), hovertemplate: '%{hovertext}<extra></extra>' }],
  layout: disposicio(`Compres per zona d’origen · ${trimestre}`, '', null, { tickformat: null, height: 285, margin: { l: 0, r: 0, t: 40, b: 0 }, dragmode: false,
    geo: { projection: { type: 'natural earth' }, showframe: false, showcoastlines: false, showland: true, landcolor: 'rgba(150,140,132,0.35)', showcountries: true, countrycolor: vora, bgcolor: 'rgba(0,0,0,0)', lataxis: { range: [-57, 80] } } }) },
  { lib: 'geo', config: FIX });
  llista(zones.map(x => x[0]), colors, n, p);
}

export function nacionalitats(any, historic) {
  const idx = trimestres(), codis = { ...PAISOS, ...ZONES }, dades = {}, nombres = {}, total = nacional('trvivextregis');
  for (const [codi, nom] of Object.entries(codis)) { dades[nom] = nacional(`porcextregis${codi}`).map(v => v * 100); nombres[nom] = dades[nom].map((v, i) => parell(v * (total[i] / 100))); }
  const ambDada = noms => idx.filter((_, i) => noms.some(n => esNum(dades[n][i]))), publicats = ambDada(Object.values(codis));
  if (!publicats.length) { info('No hi ha dades per nacionalitat.'); return; }
  nota('Origen dels compradors estrangers a Espanya: compravendes d’habitatge i percentatge sobre el total de compres per estrangers, segons el Col·legi de Registradors.');
  const periodes = enAny(publicats, any);
  if (historic) { mostraHistoric(dades, nombres, periodes, ambDada(Object.values(PAISOS))); return; }
  if (!periodes.length) { info(`No hi ha detall per nacionalitat per a l’any ${any}.`); return; }
  const trimestre = periodes[periodes.length - 1], i = idx.indexOf(trimestre);
  const paisos = Object.values(PAISOS).filter(n => esNum(dades[n][i])).sort((a, b) => dades[b][i] - dades[a][i]);
  const zones = Object.values(ZONES).map(n => [n, dades[n][i], nombres[n][i]]), completes = zones.every(z => esNum(z[1])) && Math.abs(suma(zones.map(z => z[1])) - 100) <= 0.05;
  const barres = () => {
    const x = paisos.map(n => dades[n][i]), escala = Math.max(...x) || 1;
    const fig = { data: [{ type: 'bar', orientation: 'h', x, y: paisos, marker: { color: TERRACOTA }, customdata: paisos.map(n => nombres[n][i]), texttemplate: '%{customdata:,.0f} · %{x:.2f} %', textposition: 'outside', cliponaxis: false,
      hovertemplate: '%{y} · %{customdata:,.0f} compravendes · %{x:.2f} %<extra></extra>' }],
    layout: disposicio(`Compres per nacionalitat · ${trimestre}`, '', null, { tickformat: null, height: 160 + 24 * paisos.length, margin: { l: 0, r: 10, t: 40, b: 35 },
      images: paisos.map((n, k) => ({ source: bandera[n], xref: 'x', yref: 'y', x: -0.018 * escala, y: k, xanchor: 'right', yanchor: 'middle', sizex: 0.11 * escala, sizey: 0.62, sizing: 'contain' })) }) };
    Object.assign(fig.layout.yaxis, { autorange: 'reversed', dtick: 1, categoryorder: 'array', categoryarray: paisos });
    fig.layout.xaxis = { range: [-0.15 * escala, 1.6 * escala], ticksuffix: ' %' };
    grafic(fig);
    nota(`Els ${paisos.length} països amb dada publicada representen el ${fix(suma(x), 2).replace('.', ',')} % de les ${es(parell(total[i]))} compres estrangeres.`);
  };
  const mapa = () => mapaZones(zones, trimestre);
  if (completes && paisos.length) columnes([1, 1], barres, mapa); else { if (paisos.length) barres(); if (completes) mapa(); }
  if (!paisos.length) nota(`No hi ha detall per nacionalitat per al ${trimestre}.`);
}

function mostraHistoric(dades, nombres, periodes, publicats) {
  const idx = trimestres(), paisos = Object.values(PAISOS).filter(n => dades[n].some(esNum)); if (!paisos.length) return;
  const d = periodes.filter(p => publicats.includes(p)), ref = idx.indexOf(d.length ? d[d.length - 1] : publicats[publicats.length - 1]);
  const principals = paisos.filter(n => esNum(dades[n][ref])).sort((a, b) => dades[b][ref] - dades[a][ref]);
  const triats = multiple('paisos', [...paisos].sort((a, b) => a.localeCompare(b, 'ca')), principals.slice(0, 3), { etiqueta: 'Nacionalitats a comparar' });
  if (!triats.length) return;
  const a = idx.indexOf(publicats[0]), b = idx.indexOf(publicats[publicats.length - 1]) + 1, ix = idx.slice(a, b); let fig;
  const dibuixa = (font, titol, eix, suf, fmt) => () => {
    fig = linies(new Taula(ix, 'Trimestre', [...triats], Object.fromEntries(triats.map(n => [n, font[n].slice(a, b)]))), triats, titol, eix);
    fig.data.forEach(t => Object.assign(t, { mode: 'lines+markers', marker: { ...t.marker, size: 4 }, connectgaps: false, hovertemplate: `%{x} · %{y:${fmt}}${suf}` })); fig.layout.yaxis.ticksuffix = suf; fig.layout.showlegend = false; grafic(fig);
  };
  columnes([1, 1], dibuixa(nombres, 'Compravendes per nacionalitat · Espanya', 'Nombre de compravendes', '', ',.0f'), dibuixa(dades, 'Pes sobre les compres estrangeres · Espanya', '% de les compres estrangeres', ' %', '.2f'));
  caixa('llegenda-paisos', () => fig.data.forEach(t => afegeix(el('span', { html: `<i style="border-top-style:${{ dash: 'dashed', dot: 'dotted' }[t.line.dash] || 'solid'};border-color:${t.line.color}"></i><img src="${bandera[t.name]}" alt="" height="14"> ${t.name}` }))));
}
export const precarrega = () => json('geo/ccaa.json');
