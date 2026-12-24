// Estudi d'Oferta Obra Nova · plantilla dels primers semestres (provisional i simplificada).
import { BLAU, colorsSeries, CONTEXT, RAMPA, TERRACOTA } from './colors.js';
import { esNum } from './format.js';
import { barres, barresMunicipis, barresProvincies, comparables, DORMITORIS, edicions, eixTitol, fig, filtra, graella, mapaMunicipis, mapaProvincies, marcaApartat, mitjanaDe, mostra, nd, noDisponible, nomGrafic,
  pintaTaula, preusZona, recompte, resum, sectors, targetesEvolucio, taulaComparativa, textCatalunya, textTerritori, textZona, titolTerritori, ultima, UNIF, PLUR } from './oferta.js';
import { TEXTOS_INFORME } from './oferta_textos.js';
import { afegeix, el, html, subtitol } from './ui.js';
import { grafic } from './grafics.js';

const COMPARATIVA = () => `Comparativa ${edicions()[0]}–${ultima()}`, PREUS = 'Preus i superfícies', CARACT = 'Característiques', QUALITATS = 'Qualitats i equipaments', INTRO = 'Introducció';
const TERR = ['Tipologia i qualitats', 'Habitacions i lavabos'];
const apartatsZona = ed => [PREUS, CARACT, QUALITATS, ...(ed === edicions()[0] ? [] : [COMPARATIVA()])];
const MAX_NO_CONSTA = 0.5;       // un gràfic amb més de la meitat dels habitatges sense la dada no s'ensenya
const textInforme = (clau, ed) => { const t = (TEXTOS_INFORME[ed] || {})[clau]; if (t) afegeix(el('div', { class: 'oferta-text' }, t)); };
const taula = (D, nivell, g, periodes) => taulaComparativa(D, nivell, g, periodes, { senseBuides: true });

/* ---- Gràfics ---- */
const part = (z, cond) => z.filter(cond).length * 100 / z.length;
const te = k => f => f[k] === 1, tipusCalor = r => f => r.test(f.heating_type || '');
const Q = [['Aire condicionat', te('air_conditioning')], ['Bomba de calor', tipusCalor(/bomba/i)], ['Calefacció', f => f.heating_individual === 1 || f.heating_central === 1], ['Armaris encastats', te('fitted_wardrobes')]];
const E = [['Zona enjardinada', te('garden')], ['Piscina comunitària', te('swimming_pool')], ['Traster', te('storage')], ['Ascensor', te('lift')], ['Equipament Esportiu', te('sports')]];
const CALEFACCIO = { 'De gasoil': /gasoil|gasóleo|gasoleo/i, 'De gas natural': /natural|^gas$/i, 'De propà': /propan|propà|butan/i, "D'electricitat": /el[eé]ctr|bomba/i };
function qualitats(z) {
  const files = [['Qualitats', Q], ['Equipaments', E]].flatMap(([grup, l]) => l.map(([nom, cond]) => ({ grup, nom, v: part(z, cond) }))).filter(f => f.v > 0).sort((a, b) => a.v - b.v);
  if (!files.length) return noDisponible(QUALITATS, 'No hi ha variables disponibles amb valor.');
  return fig([...new Set(files.map(f => f.grup))].map(grup => { const l = files.filter(f => f.grup === grup);
    return { type: 'bar', name: grup, orientation: 'h', x: l.map(f => f.v), y: l.map(f => f.nom), marker: { color: grup === 'Qualitats' ? TERRACOTA : BLAU }, hovertemplate: `Grup=${grup}<br>Habitatges amb aquesta característica (%)=%{x:.1f}<br>%{y}<extra></extra>` }; }),
  { barmode: 'relative', xaxis: eixTitol('Habitatges amb aquesta característica (%)'), yaxis: eixTitol(''), legend: { title: { text: 'Grup', side: 'top' }, orientation: 'h', x: 1, xanchor: 'right', y: 1.02, yanchor: 'bottom' } });
}
/** Mitjana per nombre de dormitoris i tipologia. */
function mitjanes(z, camp, etiqueta) {
  const series = [PLUR, UNIF, 'Total habitatges'].map(t => [t, t === 'Total habitatges' ? z : z.filter(f => f.tip === t)]).filter(s => s[1].length), colors = colorsSeries(series.map(s => s[0]));
  return fig(series.map(([nom, l], i) => { const cats = DORMITORIS.filter(d => l.some(f => f.dormCat === d));
    return { type: 'bar', name: nom, orientation: 'h', x: cats.map(d => mitjanaDe(l.filter(f => f.dormCat === d), camp)), y: cats, marker: { color: colors[i] }, hovertemplate: `Tipologia=${nom}<br>${etiqueta}=%{x:,.${camp === 'sup' ? 1 : 0}f}<br>Tipologia d'habitatge=%{y}<extra></extra>` }; }),
  { barmode: 'group', xaxis: eixTitol(etiqueta), yaxis: eixTitol("Tipologia d'habitatge"), legend: { title: { text: 'Tipologia', side: 'top' }, orientation: 'h', x: 0.75, xanchor: 'right', y: 1, yanchor: 'bottom' } });
}
const cat = v => (esNum(v) ? (v <= 1 ? `${v} Bany` : '2 i més Banys') : null), perNom = l => l.sort((a, b) => (a[0] < b[0] ? -1 : 1));
const dormitoris = z => barres(perNom(recompte(z, 'dormCat')), 'Dormitoris', 'Habitatges');
const lavabos = z => barres(perNom(recompte(z, f => cat(f.banys))), 'Banys i lavabos', 'Habitatges');
const caracteristiques = z => barres([['Total dormitoris', 'dorm'], ['Banys i lavabos', 'banys'], ['Terrasses, balcons i patis', 'exterior']].map(([n, k]) => [n, mitjanaDe(z, k)]).filter(f => f[1] > 0).sort((a, b) => a[1] - b[1]), 'Característica', 'Total', { h: true });
const COLORS_ENERGIA = { ...Object.fromEntries([...RAMPA, '#4A1E0A'].map((c, i) => ['ABCDEFG'[i], c])), 'En tràmit': BLAU, 'Sense informació': CONTEXT };
const energia = z => { const l = recompte(z, f => f.energia || 'Sense informació'); return sectors(l, 'Grup', 'Habitatges', { colors: l.map(x => COLORS_ENERGIA[x[0]]), marges: { l: 80, r: 80 } }); };
const senseTipus = f => !Object.values(CALEFACCIO).some(r => r.test(f.heating_type || ''));
function calefaccio(z) {
  const l = [...Object.entries(CALEFACCIO).map(([n, r]) => [n, z.filter(tipusCalor(r)).length]), ["No s'indica tipus", z.filter(senseTipus).length]].filter(x => x[1] > 0), c = colorsSeries(l.map(x => x[0]));
  return sectors(l, 'Tipus', 'Total', { colors: l.map((x, i) => (x[0] === "No s'indica tipus" ? CONTEXT : c[i])), marges: { l: 80, r: 80 }, ordena: false });
}
function principals(z) {
  const l = recompte([...z].sort((a, b) => a.dorm - b.dorm || a.banys - b.banys), f => `${f.dorm} dormitoris i ${f.banys} ${f.banys === 1 ? 'bany' : 'banys'}`).slice(0, 4).map(([n, v]) => [n, v / z.length * 100]);
  return barres(l, 'Tipologia', 'Proporcions', { h: true, titol: 'Principals tipologies dels habitatges en oferta (%)' });
}

/* ---- Pantalles ---- */
const HAB = "Habitatges a la venda segons nombre d'habitacions", LAV = 'Habitatges a la venda segons nombre de lavabos', QUAL = 'Qualitats i equipaments dels habitatges en oferta';
export const PLANTILLA = {
  apartatsCatalunya: ed => [INTRO, ...apartatsZona(ed)], apartatsTerritori: TERR, apartatsZona,
  /** En passar de tot Catalunya a un territori, o a l'inrevés, s'obre el primer apartat. */
  canviTerritori: (aTerritori, oblida) => oblida(aTerritori ? 'apartat_terr' : 'apartat'),
  catalunya(D, ed, apartat) {
    const z = D.perEdicio[ed]; marcaApartat(); subtitol('Catalunya');
    if (apartat === INTRO) {
      textCatalunya(z, ed); textInforme('introduccio', ed);
      graella([["Mapa provincial de l'oferta d'habitatges", mapaProvincies(D, z)], ["Mapa municipal de l'oferta d'habitatges", mapaMunicipis(D, z)],
        ["Nombre d'habitatges en oferta per província a Catalunya", barresProvincies(z)], ["Nombre d'habitatges en oferta per municipis a Catalunya", barresMunicipis(z)]]);
    } else if (apartat === CARACT) {
      html('<p>Principals tipologies dels habitatges en oferta segons el nombre de dormitoris i banys.</p>'); textInforme('tipologies', ed); grafic(principals(z));
    } else if (apartat === QUALITATS) mostra(QUAL, qualitats(z));
    else if (apartat === PREUS) {
      const r = resum(z);
      html(`<p>La mitjana de la superfície útil dels habitatges en venda és de ${nd(r.sup)} m², amb un preu mitjà de ${nd(r.preu, 0)} € i un preu mitjà de ${nd(r.m2, 0)} €/m² útil. Els gràfics mostren aquests indicadors per tipologia i nombre de dormitoris.</p>`);
      graella([["Preu mitjà per tipologia d'habitatge (€)", mitjanes(z, 'preu', 'Preu mitjà')], ["Preu per m² útil per tipologia d'habitatge (€/m² útil)", mitjanes(z, 'm2', 'Preu per m² útil')], ["Superfície útil per tipologia d'habitatge (m² útil)", mitjanes(z, 'sup', 'Superfície útil')]]);
      if (ed === edicions()[0]) pintaTaula(taula(D, 'Catalunya', null, [ed]));      // amb l'altra edició, la taula és a la comparativa
    } else {
      const e = edicions();
      html(`<p>La comparativa es calcula a partir de les dades deduplicades dels dos semestres analitzats (${e.join(' i ')}). La lectura s'ha de fer com una comparació entre semestres equivalents.</p>`);
      textInforme('territori', ed); nomGrafic("Variació anual dels principals indicadors per tipologia d'habitatge");
      targetesEvolucio(D, 'Catalunya', null, e); pintaTaula(taula(D, 'Catalunya', null, e), `Estudi_oferta_Catalunya_APCE_${e.join('_')}.xlsx`);
    }
  },
  territori(D, ed, apartat, g, esProv) {
    const tots = D.perEdicio[ed], camp = esProv ? 'prov' : 'amb', nivell = esProv ? 'Províncies' : 'Àmbits territorials', z = filtra(tots, camp, g);
    subtitol(titolTerritori(g, esProv)); textInforme(esProv ? 'provincies' : 'ambits', ed); textTerritori(tots, camp, g, ed);
    pintaTaula(taula(D, nivell, g, comparables(ed)), `Estudi_oferta_APCE_${g}.xlsx`);
    marcaApartat();
    if (apartat === TERR[0]) graella([["Proporció d'habitatges segons tipologia", sectors(recompte(z, 'tip'), 'Tipologia', 'Habitatges', { forat: 0.5 })], [QUAL, qualitats(z)]]);
    else graella([[HAB, dormitoris(z)], [LAV, lavabos(z)]]);
  },
  /** nivell: «Municipis» o «Districtes de Barcelona». */
  zona(D, ed, apartat, nivell, g, z) {
    if (nivell !== 'Municipis') textInforme('districtes_barcelona', ed);
    textZona(z, g, ed); marcaApartat();
    const evolucio = () => pintaTaula(taula(D, nivell, g, comparables(ed)), `Estudi_oferta_APCE_${g}.xlsx`);
    if (apartat === PREUS) { preusZona(z); if (ed === edicions()[0]) evolucio(); }
    else if (apartat === CARACT) {
      graella([[HAB, dormitoris(z)], [LAV, lavabos(z)], ['Característiques principals dels habitatges en oferta', caracteristiques(z)],
        ["Proporció d'habitatges en oferta a les promocions segons tipologia (%)", sectors(recompte(z, 'tip').map(([n, v]) => [n, v / z.length * 100]), 'Tipologia', 'Proporció')]]);
    } else if (apartat === QUALITATS) {
      const l = [[QUAL, qualitats(z)]], consta = cond => z.filter(cond).length / z.length <= MAX_NO_CONSTA;
      if (consta(f => !f.energia)) l.push(["Qualificació energètica dels habitatges en oferta (% d'habitatges)", energia(z)]);
      if (consta(senseTipus)) l.push(["Proporció d'habitatges segons el tipus d'instal·lació de calefacció (%)", calefaccio(z)]);
      graella(l);
    } else { subtitol(`Evolució ${edicions()[0]}–${ultima()} · ${g}`); evolucio(); targetesEvolucio(D, nivell, g, edicions()); }
  },
};
