// Estudi d'Oferta Obra Nova · plantilla completa (la dels segons semestres): descripció de l'habitatge amb gràfics, evolució i corones.
import { BLAU, CONTEXT, DAURAT, PALETA, RAMPA, ROSA, TERRACOTA, TOTAL, VERD, VIOLETA } from './colors.js';
import { arrod, esc, esNum, esSigne } from './format.js';
import { barresMunicipis, barresProvincies, comparables, compta, DORMITORIS, edicions, fig, filtra, graella, indicadors, mapaMunicipis, mapaProvincies, marcaApartat, mitjanaDe, mostra, nd, noDisponible, nomGrafic, pintaTaula, PLUR,
  preusZona, targetesEvolucio, taulaComparativa, textCatalunya, textTerritori, textZona, titolTerritori, TOTS, UNIF } from './oferta.js';
import { mitjana, Vista } from './taula.js';
import { metrica, targetes } from './targetes.js';
import { afegeix, caixa, columnes, el, html, info, nota, subtitol } from './ui.js';
import { baixa, fullDeVista, llibre } from './xlsx.js';

const INTRO = 'Introducció', PREUS = 'Preus i superfícies', COM_ES = "Perfil de l'habitatge", INCLOU = 'Equipaments i prestacions', COMPARATIVA = 'Comparativa 2025–2026', NC = 'No consta', HABS = ['habitatge', 'habitatges'];
const apartatsZona = ed => [PREUS, COM_ES, INCLOU, ...(comparables(ed).length === 2 ? [COMPARATIVA] : [])];
/** El semestre equivalent de l'any anterior, si hi és. */
const referencia = ed => { const c = comparables(ed); return c.length === 2 ? c[0] : null; };

/* ---- Blocs de la descripció. Categories: [valor de l'habitatge, {valor: nom}, camp que ha d'estar informat]; mencions: {camp: nom} ---- */
const CATEGORIES = {
  Tipologia: [f => f.tipologia_detalle, { Plurifamiliar: 'Plurifamiliar', 'Unifamiliar adosada o pareada': 'Unifamiliar adossat o aparellat', 'Unifamiliar aislada': 'Unifamiliar aïllat', 'Unifamiliar sin especificar': 'Unifamiliar sense especificar' }, 'tipologia_detalle'],
  'Espais exteriors': [f => `e${2 * (f.terrace === 1) + (f.balcon === 1)}`, { e2: 'Només terrassa', e1: 'Només balcó', e3: 'Terrassa i balcó', e0: NC }, null],
  Dormitoris: [f => f.dormCat, { '0D': 'Sense dormitoris', '1D': '1 dormitori', '2D': '2 dormitoris', '3D': '3 dormitoris', '4+D': '4 o més dormitoris' }, null],
  'Banys i lavabos': [f => (esNum(f.banys) ? `b${Math.min(f.banys, 4)}` : null), { b0: 'Sense banys', b1: '1 bany', b2: '2 banys', b3: '3 banys', b4: '4 o més banys' }, null],
  'Distribució de la cuina': [f => f.cocina_distribucion, { americana: 'Oberta o americana', estandar: 'Estàndard', not_stated: NC }, 'cocina_distribucion'],
  'Placa de cocció': [f => f.cocina_placa, { induccion: 'Inducció', vitroceramica: 'Vitroceràmica', gas: 'Gas', other: 'Altres', not_stated: NC }, 'cocina_placa'],
  "Tipus d'edifici": [f => f.tipo_edificio, { bloque_abierto: 'Bloc obert', bloque_cerrado: 'Bloc tancat', unifamiliar_adosado: 'Unifamiliar adossat', unifamiliar_aislado: 'Unifamiliar aïllat' }, 'tipo_edificio'],
  "Estat de l'obra": [f => f.estado_construccion, { en_construccion: 'En construcció', llave_en_mano: 'Claus en mà' }, 'estado_construccion'],
  'Obra nova o rehabilitació': [f => f.development_type, { greenfield: 'Nova construcció', refurbishment: 'Rehabilitació' }, 'development_type'],
  "Qui anuncia l'habitatge": [f => f.advertiser_type, { broker: 'Intermediari', developer: 'Promotor' }, 'advertiser_type'],
  Aparcament: [f => f.aparcamiento, { 'Incluida en el precio': 'Plaça inclosa en el preu', 'Aparte, con precio': 'Plaça amb preu a part', 'Con plaza, sin detalle': 'Plaça sense més detall', 'Sin plaza indicada': NC }, 'aparcamiento'],
  'Tipus de calefacció': [f => f.calefaccion, { 'Bomba de frío/calor': 'Bomba de fred i calor', Eléctrica: 'Elèctrica', Gas: 'Gas', 'Otro o sin especificar': 'Altres o sense especificar', 'No dispone': 'Sense calefacció', [NC]: NC }, 'calefaccion'],
  'Qualificació energètica': [f => f.energia || NC, { A: 'A', B: 'B', C: 'C', D: 'D', E: 'E', F: 'F', G: 'G', 'En tràmit': 'En tràmit', [NC]: NC }, null],
};
const MENCIONS = {
  'Interior i acabats': { fitted_wardrobes: 'Armaris encastats', parquet: 'Parquet', duplex: 'Dúplex', attic: 'Àtic', buhardilla: 'Golfes', lavadero: 'Safareig' },
  'Climatització i energia': { air_conditioning: 'Aire condicionat', bomba_calor: 'Bomba de calor', heating_individual: 'Calefacció individual', heating_central: 'Calefacció central', placas_solares: 'Plaques solars' },
  Equipaments: { lift: 'Ascensor', storage: 'Traster', swimming_pool: 'Piscina', garden: 'Jardí', sports: 'Zona esportiva', parque_infantil: 'Parc infantil', sala_juegos: 'Sala de jocs', sauna: 'Sauna', doorman: 'Consergeria', reduced_mobility_access: 'Accés adaptat' },
};
// Com es dibuixa cada bloc i amb quin títol.
const GRAFICS = {
  Tipologia: ['donut', "Tipologia d'habitatge"], 'Espais exteriors': ['barres', 'Terrassa i balcó'], Dormitoris: ['columnes', 'Habitatges segons el nombre de dormitoris'], 'Banys i lavabos': ['columnes', 'Habitatges segons el nombre de banys'],
  Aparcament: ['donut', "Plaça d'aparcament"], 'Tipus de calefacció': ['barres', 'Tipus de calefacció'], 'Qualificació energètica': ['columnes', 'Qualificació energètica'],
  'Climatització i energia': ['barres', "Climatització i energia (% d'anuncis que ho indiquen)"], Equipaments: ['barres', "Equipaments de l'edifici (% d'anuncis que ho indiquen)"], 'Interior i acabats': ['barres', "Interior i acabats (% d'anuncis que ho indiquen)"],
  "Tipus d'edifici": ['barres', "Tipus d'edifici"], "Estat de l'obra": ['donut', "Estat de l'obra"], 'Obra nova o rehabilitació': ['barres', 'Obra nova o rehabilitació'], "Qui anuncia l'habitatge": ['donut', "Qui anuncia l'habitatge"],
};
const ORDRE_NATURAL = ['Dormitoris', 'Banys i lavabos', 'Qualificació energètica'];
const COLORS_TIPOLOGIA = { Plurifamiliar: VERD, 'Unifamiliar adossat o aparellat': DAURAT, 'Unifamiliar aïllat': TERRACOTA, 'Unifamiliar sense especificar': VIOLETA };
const COLORS_ENERGIA = { ...Object.fromEntries([...RAMPA, '#4A1E0A'].map((c, i) => ['ABCDEFG'[i], c])), 'En tràmit': BLAU };

/** Les categories reparteixen la mostra; les mencions es compten cadascuna pel seu compte. */
function recomptes(z, bloc) {
  if (MENCIONS[bloc]) return Object.fromEntries(Object.entries(MENCIONS[bloc]).map(([k, nom]) => [nom, z.filter(f => f[k] === 1).length]));
  const [valor, noms] = CATEGORIES[bloc], r = Object.fromEntries(Object.values(noms).map(n => [n, 0]));
  let fora = 0;
  for (const f of z) { const n = noms[valor(f)]; if (n === undefined) fora++; else r[n]++; }
  if (fora) r[NC] = (r[NC] || 0) + fora;
  return r;
}
/** Si la base d'aquest semestre porta la dada del bloc (es mira amb tot Catalunya). */
function informat(D, bloc, ed) {
  if (MENCIONS[bloc]) return Object.keys(MENCIONS[bloc]).some(k => D.informat[k][edicions().indexOf(ed)]);
  const camp = CATEGORIES[bloc][2];
  return !camp || D.perEdicio[ed].some(f => f[camp] !== null);
}
/** Files d'un bloc: nombre, % i canvi en punts percentuals respecte del semestre equivalent. Les que no en tenen cap no es dibuixen. */
function filesBloc(D, bloc, z, abans, ref) {
  const ara = recomptes(z, bloc), ant = abans.length ? recomptes(abans, bloc) : {}, i = edicions().indexOf(ref);
  const senseBase = new Set(Object.entries(MENCIONS[bloc] || {}).filter(([k]) => i < 0 || !D.informat[k][i] || abans.every(f => !esNum(f[k]))).map(x => x[1]));
  let noms = [...new Set([...Object.keys(ara), ...Object.keys(ant)])];
  if (!ORDRE_NATURAL.includes(bloc)) noms = noms.sort((a, b) => (a === NC) - (b === NC) || (ara[b] || 0) - (ara[a] || 0));
  return noms.filter(n => ara[n]).map(nom => {
    const pct = 100 * ara[nom] / z.length;
    return { nom, n: ara[nom], pct, canvi: abans.length && !senseBase.has(nom) ? arrod(pct - 100 * (ant[nom] || 0) / abans.length, 1) || 0 : null };
  });
}
function colorsBloc(bloc, files) {
  let k = 0;
  return files.map(({ nom }) => {
    if (nom === NC) return CONTEXT;
    if (bloc === 'Tipologia') return COLORS_TIPOLOGIA[nom] || BLAU;
    if (bloc === 'Qualificació energètica') return COLORS_ENERGIA[nom] || CONTEXT;
    return GRAFICS[bloc][0] === 'donut' ? PALETA[k++ % PALETA.length] : TERRACOTA;
  });
}
const amagat = { title: { text: null }, visible: false };
function graficBloc(D, bloc, z, abans, ref) {
  const files = filesBloc(D, bloc, z, abans, ref);
  if (!files.length) return null;
  const unitat = MENCIONS[bloc] ? ['anunci', 'anuncis'] : HABS, colors = colorsBloc(bloc, files), noms = files.map(f => f.nom), pcts = files.map(f => f.pct), text = pcts.map(p => `${nd(p)} %`);
  const hovertext = files.map(f => `<b>${esc(f.nom)}</b><br>${compta(f.n, ...unitat)} · ${nd(f.pct)} %${f.canvi !== null && ref ? `<br>Respecte del ${ref}: ${f.canvi > 0 ? '+' : ''}${nd(f.canvi)} p.p.` : ''}`);
  const h = { hovertext, hoverinfo: 'text' };
  if (GRAFICS[bloc][0] === 'donut') {
    return fig([{ type: 'pie', labels: noms, values: files.map(f => f.n), hole: 0.58, sort: false, marker: { colors }, textinfo: 'percent', textposition: 'inside', insidetextorientation: 'horizontal', ...h, domain: { x: [0, 0.58], y: [0, 1] } }],
      { height: 320, showlegend: true, margin: { t: 10, b: 10, l: 10, r: 10 }, legend: { orientation: 'v', x: 0.62, y: 0.5, yanchor: 'middle', font: { size: 12 } }, uniformtext: { minsize: 10, mode: 'hide' },
        annotations: [{ text: `<b>${nd(z.length, 0)}</b><br>${HABS[z.length === 1 ? 0 : 1]}`, x: 0.29, xanchor: 'center', y: 0.5, xref: 'paper', yref: 'paper', showarrow: false, font: { size: 13 } }] });
  }
  if (GRAFICS[bloc][0] === 'columnes') {
    return fig([{ type: 'bar', x: noms, y: pcts, marker: { color: colors }, text, textposition: 'outside', cliponaxis: false, ...h }],
      { height: 320, showlegend: false, bargap: 0.3, margin: { t: 26, b: 10, l: 10, r: 10 }, xaxis: { type: 'category', categoryorder: 'array', categoryarray: noms }, yaxis: { ...amagat, rangemode: 'tozero' } });
  }
  return fig([{ type: 'bar', x: pcts, y: noms, orientation: 'h', marker: { color: colors }, text, textposition: 'outside', cliponaxis: false, ...h }],
    { height: Math.max(220, 52 * files.length + 40), showlegend: false, bargap: 0.35, margin: { t: 10, b: 10, l: 10, r: 70 }, yaxis: { autorange: 'reversed', automargin: true }, xaxis: { ...amagat, rangemode: 'tozero' } });
}
/** Distribució de la cuina i placa de cocció: dues barres al 100 %, amb la part que no consta en gris. */
function graficCuina(z) {
  const data = [], vistos = new Set();
  const BARRES = [['Distribució', 'Distribució de la cuina', { 'Oberta o americana': TERRACOTA, Estàndard: BLAU }], ['Placa de cocció', 'Placa de cocció', { Inducció: VERD, Vitroceràmica: DAURAT, Gas: VIOLETA, Altres: ROSA }]];
  for (const [etiqueta, bloc, colors] of BARRES) {
    const r = recomptes(z, bloc);
    for (const [nom, color] of Object.entries({ ...colors, [NC]: CONTEXT })) {
      if (!r[nom]) continue;
      const pct = 100 * r[nom] / z.length;
      data.push({ type: 'bar', y: [etiqueta], x: [pct], orientation: 'h', name: nom, marker: { color }, legendgroup: nom, showlegend: !vistos.has(nom), text: pct >= 7 ? `${nd(pct)} %` : '', textposition: 'inside', insidetextanchor: 'middle',
        hovertext: `<b>${nom}</b><br>${nd(r[nom], 0)} habitatges · ${nd(pct)} %`, hoverinfo: 'text' });
      vistos.add(nom);
    }
  }
  return fig(data, { height: 250, barmode: 'stack', bargap: 0.45, margin: { t: 10, b: 10, l: 10, r: 10 }, legend: { orientation: 'h', x: 0, y: -0.08, yanchor: 'top', font: { size: 12 } }, yaxis: { autorange: 'reversed', automargin: true }, xaxis: { ...amagat, range: [0, 100] } });
}
/** Dormitoris i banys combinats: mapa de calor amb les files i columnes que tenen algun habitatge. */
function graficMatriu(z) {
  const D = ['Sense dormitoris', '1 dorm.', '2 dorm.', '3 dorm.', '4 o més dorm.'], B = ['Sense banys', '1 bany', '2 banys', '3 banys', '4 o més'], n = D.map(() => B.map(() => 0));
  for (const f of z) if (f.dormCat && esNum(f.banys)) n[DORMITORIS.indexOf(f.dormCat)][Math.min(f.banys, 4)]++;
  const fs = D.map((_, i) => i).filter(i => n[i].some(v => v)), cs = B.map((_, i) => i).filter(k => n.some(f => f[k])), v = fs.map(i => cs.map(k => n[i][k] || null));
  return fig([{ type: 'heatmap', z: v, x: cs.map(k => B[k]), y: fs.map(i => D[i]), colorscale: [[0, '#F6E3D3'], [1, TERRACOTA]], showscale: false, xgap: 3, ygap: 3, text: v.map(f => f.map(x => (x === null ? '' : nd(x, 0)))), texttemplate: '%{text}', hovertemplate: '%{y} · %{x}<br>%{text} habitatges<extra></extra>', hoverongaps: false }],
    { height: 320, margin: { t: 10, b: 10, l: 10, r: 10 }, yaxis: { autorange: 'reversed', automargin: true }, xaxis: { side: 'top' } });
}

/** Descripció de l'oferta d'un territori: un gràfic per bloc, de dos en dos, només els que tenen dades a la base del semestre. */
function descripcio(D, camp, g, ed, apartat) {
  if (apartat !== COM_ES && apartat !== INCLOU) return;
  const z = filtra(D.perEdicio[ed], camp, g), ref = referencia(ed), abans = ref ? filtra(D.perEdicio[ref], camp, g) : [];
  if (!z.length) { info(`No hi ha oferta a ${g} a l'edició ${ed}.`); return; }
  nota(`${ed} · ${z.length === 1 ? '1 habitatge' : `${nd(z.length, 0)} habitatges`}${ref ? ` · variació respecte del ${ref} en passar el cursor` : ''}`);
  const bloc = b => () => { const titol = GRAFICS[b][1]; mostra(titol, graficBloc(D, b, z, abans, ref) || noDisponible(titol, 'Cap anunci ho indica.')); };
  const matriu = () => mostra("Dormitoris i banys combinats (nombre d'habitatges)", graficMatriu(z), { lib: 'cartesian' });
  const propis = {
    'Distribució de la cuina': () => mostra('Distribució de la cuina i placa de cocció', graficCuina(z)),
    Aparcament: () => {
      bloc('Aparcament')();
      const p = z.filter(f => f.aparcamiento === 'Aparte, con precio' && f.placa > 0).map(f => f.placa);
      if (p.length) nota(`Preu mitjà de la plaça que es ven a part: ${nd(mitjana(p), 0)} € · ${compta(p.length, ...HABS)}`);
    },
  };
  const blocs = apartat === COM_ES ? ['Tipologia', 'Espais exteriors', 'Dormitoris', 'Banys i lavabos', null, 'Distribució de la cuina', "Tipus d'edifici", "Estat de l'obra", 'Obra nova o rehabilitació', "Qui anuncia l'habitatge"]
    : ['Aparcament', 'Tipus de calefacció', 'Climatització i energia', 'Qualificació energètica', 'Equipaments', 'Interior i acabats'];
  const pintors = blocs.filter(b => b === null || informat(D, b, ed)).map(b => (b === null ? matriu : propis[b] || bloc(b)));
  for (let i = 0; i < pintors.length; i += 2) { const fila = pintors.slice(i, i + 2); columnes(fila.map(() => 1), ...fila); }
}

/* ---- Preus de Catalunya: targetes, evolució per semestres i mitjanes per dormitoris ---- */
const TIPUS = [['HABITATGES PLURIFAMILIARS', 'Plurifamiliars', VERD, PLUR], ['HABITATGES UNIFAMILIARS', 'Unifamiliars', DAURAT, UNIF]];
const INDICADORS = [['Habitatges en oferta', 'Unitats', 0, '', 'Habitatges en oferta'], ['Preu mitjà per m² útil', 'Preu de venda per m² útil (€)', 0, ' €/m²', 'Preu mitjà per m² útil (€/m²)'],
  ["Preu mitjà de l'habitatge", "Preu mitjà de venda de l'habitatge (€)", 0, ' €', "Preu mitjà de l'habitatge (€)"], ['Superfície útil mitjana', 'Superfície mitjana (m² útils)', 1, ' m²', 'Superfície útil mitjana (m²)']];
const PANELLS = INDICADORS.map(([titol]) => [titol, TIPUS.map(([, nom]) => [`${titol} · ${nom}`, nom]), titol === 'Habitatges en oferta']);
const positiu = v => (v > 0 ? v : null);
function targetesCatalunya(H, ed) {
  const E = edicions(), i = E.indexOf(ed), ref = referencia(ed), k = E.indexOf(ref);
  const t = (titol, serie, dec, suf) => {
    const ara = positiu(serie[i]), abans = ref ? positiu(serie[k]) : null;
    if (ara !== null) metrica(titol, ara, abans === null ? null : `${esSigne((ara / abans - 1) * 100, 1)}%`, { dec, suf, periodeVar: abans === null ? null : `vs ${ref}` });
  };
  targetes(PANELLS, () => {
    for (const [titol, v, d, u] of INDICADORS) { t(titol, H[TOTS][v], d, u); for (const [tip, nom] of TIPUS) t(`${titol} · ${nom}`, H[tip][v], d, u); }
    if (H.promocions) t('Promocions en oferta', H.promocions, 0, '');
  });
}
const llegenda = peces => html(peces.map(([color, nom, tipus]) => `<span><i class="${tipus}" style="background:${color}"></i>${nom}</span>`).join(''), 'oferta-llegenda');
const eixEdicions = () => ({ type: 'category', categoryorder: 'array', categoryarray: edicions() });
/** Evolució per semestres: línies o, apilat, columnes amb el total a sobre. El semestre triat es veu més fort. */
function graficHistoric(H, [, v, dec, unitat], ed, apilat = false) {
  const E = edicions(), sel = E.indexOf(ed), serie = t => H[t][v].map(positiu), txt = l => l.map(x => (x === null ? '' : nd(x, dec)));
  const hover = (nom, l) => l.map((x, i) => (x === null ? '' : `${E[i]} · ${nom}<br>${nd(x, dec)}${unitat}`)), total = serie(TOTS), data = [];
  if (apilat) {
    for (const [t, nom, color] of TIPUS) data.push({ type: 'bar', x: E, y: serie(t), name: nom, marker: { color, opacity: E.map((_, i) => (i === sel ? 1 : 0.55)) }, hovertext: hover(nom, serie(t)), hoverinfo: 'text' });
    data.push({ type: 'scatter', x: E, y: total.map(x => x || 0), mode: 'text', text: txt(total), textposition: 'top center', showlegend: false, hoverinfo: 'skip', cliponaxis: false });
  } else {
    for (const [t, nom, color] of TIPUS) data.push({ type: 'scatter', x: E, y: serie(t), name: nom, mode: 'lines+markers', line: { color, width: 2 }, marker: { color, size: E.map((_, i) => (i === sel ? 10 : 6)) }, hovertext: hover(nom, serie(t)), hoverinfo: 'text' });
    // L'etiqueta del total va cap al costat on la línia més propera queda més lluny.
    const posicio = i => {
      const d = TIPUS.map(([t]) => serie(t)[i]).filter(x => x !== null && total[i] !== null).map(x => x - total[i]);
      return Math.min(Infinity, ...d.filter(x => x >= 0)) >= Math.min(Infinity, ...d.filter(x => x < 0).map(x => -x)) ? 'top center' : 'bottom center';
    };
    data.push({ type: 'scatter', x: E, y: total, name: 'Total', mode: 'lines+markers+text', text: txt(total), textposition: E.map((_, i) => posicio(i)), line: { color: TOTAL, width: 3 }, marker: { color: TOTAL, size: E.map((_, i) => (i === sel ? 12 : 7)) }, hovertext: hover('Total', total), hoverinfo: 'text', cliponaxis: false });
  }
  return fig(data, { height: 300, showlegend: false, margin: { t: 26, b: 10, l: 10, r: 10 }, xaxis: eixEdicions(), yaxis: { rangemode: apilat ? 'tozero' : 'normal', tickformat: ',.0f' }, ...(apilat ? { barmode: 'stack', bargap: 0.35 } : {}) });
}
function graficPromocions(H, ed) {
  const E = edicions(), v = H.promocions.map(positiu);
  return fig([{ type: 'bar', x: E, y: v, marker: { color: TERRACOTA, opacity: E.map(e => (e === ed ? 1 : 0.55)) }, text: v.map(x => (x === null ? '' : nd(x, 0))), textposition: 'outside', cliponaxis: false, hovertext: v.map((x, i) => (x === null ? '' : `${E[i]}<br>${compta(x, 'promoció', 'promocions')}`)), hoverinfo: 'text' }],
    { height: 300, showlegend: false, bargap: 0.35, margin: { t: 26, b: 10, l: 10, r: 10 }, xaxis: eixEdicions(), yaxis: { rangemode: 'tozero', tickformat: ',.0f' } });
}
/** Mitjana per nombre de dormitoris: columnes per tipologia i, a sobre, la línia del total. */
function graficDormitoris(z, camp, unitat, dec) {
  const E = ['Sense', '1', '2', '3', '4 o més'];
  const dades = l => { const g = DORMITORIS.map(d => l.filter(f => f.dormCat === d)); return [g.map(x => { const m = mitjanaDe(x, camp); return esNum(m) ? m : null; }), g.map(x => x.filter(f => esNum(f[camp])).length)]; };
  const hover = (nom, [m, n]) => m.map((x, i) => (x === null ? '' : `${nom} · ${E[i]} dormitoris<br>${nd(x, dec)}${unitat}<br>${compta(n[i], ...HABS)}`));
  const data = TIPUS.map(([, nom, color, tip]) => { const d = dades(z.filter(f => f.tip === tip)); return { type: 'bar', x: E, y: d[0], name: nom, marker: { color }, hovertext: hover(nom, d), hoverinfo: 'text' }; }), t = dades(z);
  data.push({ type: 'scatter', x: E, y: t[0], name: 'Total', mode: 'lines+markers', line: { color: TOTAL, width: 2.5 }, marker: { color: TOTAL, size: 8 }, hovertext: hover('Total', t), hoverinfo: 'text' });
  return fig(data, { height: 320, showlegend: false, barmode: 'group', bargap: 0.25, margin: { t: 14, b: 10, l: 10, r: 10 }, xaxis: { title: { text: 'Nombre de dormitoris', font: { size: 12 } }, type: 'category', categoryorder: 'array', categoryarray: E }, yaxis: { rangemode: 'tozero', tickformat: ',.0f' } });
}
function botoHistoric(H) {
  const E = edicions(), SUP = 'Superfície útil mitjana (m²)', files = [['Habitatges', 'Unitats'], [SUP, 'Superfície mitjana (m² útils)'], ['Preu mitjà (€/m² útil)', 'Preu de venda per m² útil (€)'], ['Preu mitjà (€)', "Preu mitjà de venda de l'habitatge (€)"]];
  const b = el('button', { type: 'button', class: 'boto-excel', title: "Descarrega l'Excel amb tots els semestres (un full per tipologia)" }, '⬇ Excel');
  b.addEventListener('click', async () => {
    b.disabled = true;
    try {
      const fulls = [[TOTS, 'Total'], ...TIPUS].filter(([t]) => H[t].Unitats.some(esNum)).map(([t, nom]) => {
        const l = files.map(([n, v]) => ({ nom: n, v: H[t][v] }));
        if (t === TOTS && H.promocions) l.unshift({ nom: 'Promocions', v: H.promocions });
        const f = fullDeVista(nom, new Vista(E, l), '#,##0', [SUP]);
        f.files[0][0].v = 'Indicador';
        return f;
      });
      baixa(await llibre(fulls), `Estudi_oferta_Catalunya_APCE_${E[0]}_${E.at(-1)}.xlsx`);
    } finally { b.disabled = false; }
  });
  caixa('barra-taula', () => afegeix(b));
}
function preusCatalunya(D, ed) {
  const H = indicadors(D, 'Catalunya', null), [uni, m2, preu, sup] = INDICADORS, g = (x, apilat) => () => mostra(x[4], graficHistoric(H, x, ed, apilat));
  targetesCatalunya(H, ed);
  subtitol('Evolució semestral', true); botoHistoric(H);
  llegenda([['var(--text)', 'Total', 'linia'], [VERD, 'Plurifamiliars', 'linia'], [DAURAT, 'Unifamiliars', 'linia']]);
  columnes([1, 1], g(m2), g(preu));
  columnes([1, 1, 1], g(sup), g(uni, true), ...(H.promocions ? [() => mostra('Promocions en oferta', graficPromocions(H, ed))] : [() => {}]));
  subtitol(`Segons el nombre de dormitoris · ${ed}`, true);
  llegenda([[VERD, 'Plurifamiliars', ''], [DAURAT, 'Unifamiliars', ''], ['var(--text)', 'Total', 'linia']]);
  const z = D.perEdicio[ed];
  columnes([1, 1, 1], ...[['Preu mitjà per m² útil (€/m²)', 'm2', ' €/m²', 0], ["Preu mitjà de l'habitatge (€)", 'preu', ' €', 0], ['Superfície útil mitjana (m²)', 'sup', ' m²', 1]].map(([t, c, u, d]) => () => mostra(t, graficDormitoris(z, c, u, d))));
}

/* ---- Pantalles ---- */
export const PLANTILLA = {
  apartatsCatalunya: ed => [INTRO, ...apartatsZona(ed)], apartatsTerritori: [COM_ES, INCLOU], apartatsZona,
  /** En passar de tot Catalunya a un territori, o a l'inrevés, es manté l'apartat si també hi és. */
  canviTerritori(aTerritori, oblida, llegeix) {
    const [de, a] = aTerritori ? ['apartat', 'apartat_terr'] : ['apartat_terr', 'apartat'];
    oblida(a, llegeix(de, [COM_ES, INCLOU], aTerritori ? null : COM_ES));
  },
  catalunya(D, ed, apartat) {
    const z = D.perEdicio[ed];
    marcaApartat(); subtitol('Catalunya');
    if (apartat === INTRO) {
      textCatalunya(z, ed);
      graella([["Mapa provincial de l'oferta d'habitatges", mapaProvincies(D, z)], ["Mapa municipal de l'oferta d'habitatges", mapaMunicipis(D, z)]]);
      mostra("Nombre d'habitatges en oferta per província a Catalunya", barresProvincies(z));
      mostra("Nombre d'habitatges en oferta per municipis a Catalunya", barresMunicipis(z));
    } else if (apartat === PREUS) preusCatalunya(D, ed);
    else if (apartat === COMPARATIVA) {
      const p = comparables(ed);
      nomGrafic(`Variació interanual · ${p[0]} i ${p[1]}`); targetesEvolucio(D, 'Catalunya', null, p);
      pintaTaula(taulaComparativa(D, 'Catalunya', null, p), `Estudi_oferta_Catalunya_APCE_${p[0]}_${p[1]}.xlsx`);
    } else descripcio(D, null, 'Catalunya', ed, apartat);
  },
  territori(D, ed, apartat, g, esProv) {
    const camp = esProv ? 'prov' : 'amb';
    subtitol(titolTerritori(g, esProv)); textTerritori(D.perEdicio[ed], camp, g, ed);
    pintaTaula(taulaComparativa(D, esProv ? 'Províncies' : 'Àmbits territorials', g, comparables(ed)), `Estudi_oferta_APCE_${g}.xlsx`);
    marcaApartat(); descripcio(D, camp, g, ed, apartat);
  },
  zona(D, ed, apartat, nivell, g, z) {
    const p = comparables(ed), evolucio = () => pintaTaula(taulaComparativa(D, nivell, g, p), `Estudi_oferta_APCE_${g}.xlsx`);
    textZona(z, g, ed); marcaApartat();
    if (apartat === PREUS) { preusZona(z); if (p.length === 1) evolucio(); }
    else if (apartat === COMPARATIVA) { subtitol(`${g} · ${p[0]} i ${p[1]}`); evolucio(); targetesEvolucio(D, nivell, g, p); }
    else descripcio(D, nivell === 'Municipis' ? 'mun' : 'dis', g, ed, apartat);
  },
  /** Comarques i corones: només la descripció. */
  descripcio,
};
