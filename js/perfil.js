// Perfil socioeconòmic dels municipis i dels districtes (Cens 2021, Idescat i renda) i fitxa de demanda potencial.
import { tema } from './colors.js';
import { DT } from './dades.js';
import { aEs, arrod, esc, esNum, nomNatural } from './format.js';
import { barresDemografia, grafic, liniaPoblacio, rosca } from './grafics.js';
import { Taula } from './taula.js';
import { metrica, PANELLS, targetes } from './targetes.js';
import { anyLinia, caixa, columnes, html } from './ui.js';

const LLARS = ['1', '2', '3', '4', '5 o més'], RENDA = 'Renda neta per llar';
const n = v => (v === null || v === undefined ? NaN : v);
/** Xifra ja arrodonida a `d` decimals, sense zeros afegits. */
const rodo = (v, d) => arrod(n(v), d);
const text = v => (esNum(v) ? aEs(Number.isInteger(v) ? String(v) : String(v)) : esc(v ?? 'No disponible'));
const pct = (titol, v, d = 1) => metrica(titol, rodo(v, d), null, { dec: null, suf: '%' });

function parc(p) {
  anyLinia("CARACTERÍSTIQUES DEL PARC D'HABITATGE (2021)");
  targetes(PANELLS.parc, () => {
    pct("Proporció d'habitatges en propietat", p.propietat); pct("Proporció d'habitatges principals", 100 - n(p.no_principals));
    metrica('Edat mitjana dels habitatges', rodo(p.edat, 1), null, { dec: null });
    pct("Proporció d'habitatges en lloguer", p.lloguer); pct("Proporció d'habitatges no principals", p.no_principals);
    metrica('Superfície mitjana dels habitatges', rodo(p.superficie, 1), null, { dec: null });
  });
}
function rendaILlars(p) {
  columnes([1, 1], () => {
    if (p.renda) grafic(barresDemografia(Taula.de(p.renda.map(r => String(r[0])), 'Any', { [RENDA]: p.renda.map(r => n(r[1])) }), [RENDA], 'Evolució anual de la renda mitjana neta', '€', 2015));
  }, () => grafic(rosca(LLARS, p.llars, 'Distribució del nombre de membres per llar')));
}
const ultima = l => (l || []).filter(x => x[1] !== null).at(-1);

export function perfilMunicipi(mun, p) {
  const f = DT.mun_y, col = `poptottine_${mun}`, pob = f.te(col) ? f.idx.map((a, i) => [a, f.col(col)[i]]).filter(x => esNum(x[1])) : [], enAny = a => n((pob.find(x => x[0] === String(a)) || [])[1]);
  /** Una dada d'Idescat amb el seu any. */
  const id = (clau, titol, dec = 0) => { const d = p.id[clau]; metrica(d ? `${titol} (${d[0]})` : titol, d ? d[1] : NaN, null, { dec }); };
  const sobrePoblacio = (clau, titol) => { const d = p.id[clau], v = d && enAny(d[0]) > 0 ? d[1] / enAny(d[0]) * 100 : NaN; metrica(d ? `${titol} (${d[0]})` : titol, esNum(v) ? v : '—', null, { dec: 2, suf: ' %' }); };
  anyLinia('DEMOGRAFIA');
  targetes(PANELLS.demografia_municipi, () => {
    metrica('Grandària de la llar més freqüent (2021)', text(p.llar_frequent));
    metrica('Proporció de població nacional (2021)', 100 - n(p.estrangera), null, { dec: 1, suf: '%' });
    const u = pob.at(-1); metrica(u ? `Població total (${u[0]})` : 'Població total', u ? u[1] : '—');
    sobrePoblacio('pob2535', 'Població 25–34 anys (% sobre total)');
    id('naixements', 'Nombre de naixements'); id('matrimonis', 'Nombre de matrimonis');
    metrica('Grandària mitjana de la llar (2021)', rodo(p.llar_mitjana, 2), null, { dec: null });
    pct('Proporció de població estrangera (2021)', p.estrangera); pct('Proporció de població amb educació superior (2021)', p.superior);
    sobrePoblacio('pob3544', 'Població 35–44 anys (% sobre total)'); sobrePoblacio('naixements', 'Naixements sobre població'); sobrePoblacio('matrimonis', 'Matrimonis sobre població');
  });
  if (pob.length) grafic(liniaPoblacio(f.data, f.col(col), `Evolució anual de la població a ${nomNatural(mun)}`, 'Habitants'));
  anyLinia('ECONOMIA, RENDA I ALTRES');
  targetes(PANELLS.economia, () => {
    const r = ultima(p.renda);
    metrica(r ? `${RENDA} (${r[0]})` : RENDA, r ? r[1] : NaN);
    id('irpf', 'Base imposable mitjana de l’IRPF (€)'); id('pensio', 'Nombre de pensionistes'); id('vehicles', 'Parc total de vehicles');
    const ibi = "Quota íntegra de l'Impost sobre Béns Immobles (IBI)"; metrica(p.ibi ? `${ibi} (${p.ibi[0]})` : ibi, p.ibi ? p.ibi[1] : NaN);
    id('residus', 'Residus municipals per càpita (kg/hab/dia)', 2);
  });
  rendaILlars(p); parc(p);
  anyLinia('MERCAT LABORAL');
  const SS = 'Afiliats a la Seguretat Social – ';
  targetes(PANELLS.treball_municipi, () => [['afi_agr', `${SS}Agricultura`], ['afi_con', `${SS}Construcció`], ['activa', 'Població activa'], ['inactiva', 'Població inactiva'], ['afi_ind', `${SS}Indústria`], ['afi_ser', `${SS}Serveis`],
    ['afi_tot', `${SS}Total`], ['atur', 'Atur registrat – Total'], ['ocupada', 'Població ocupada'], ['desocupada', 'Població desocupada']].forEach(x => id(...x)));
}

export function perfilDistricte(p) {
  anyLinia('DEMOGRAFIA I RENDA (2021)');
  targetes(PANELLS.llars_districte, () => {
    metrica('Grandària de la llar més freqüent', LLARS[p.llars.indexOf(Math.max(...p.llars))]);
    metrica('Proporció de població nacional', 100 - n(p.estrangera) * 100, null, { dec: 1, suf: '%' });
    metrica(RENDA, n((p.renda || []).at(-1)?.[1]));
    metrica('Grandària mitjana de la llar', n(p.llar_mitjana), null, { dec: null });
    metrica('Proporció de població estrangera', n(p.estrangera) * 100, null, { dec: 1, suf: '%' });
    pct('Proporció de població amb educació superior', n(p.superior) * 100);
  });
  parc(p); rendaILlars(p);
}

/* ---- Fitxa de demanda potencial -------------------------------------------------------------------------------------------------- */
const INTRO = `<h4>Què mesura l'índex de demanda potencial d'habitatge</h4>
<p>L'índex resumeix en una sola xifra la informació de 16 indicadors de cada municipi i respon a una pregunta concreta: <strong>on es donen avui més condicions perquè la demanda d'habitatge es materialitzi i, per tant, perquè la demanda absorbeixi l'habitatge nou que s'hi promogui?</strong> Per això mesura posicions relatives: un valor positiu situa el municipi per sobre de la mitjana dels 212 analitzats i un de negatiu, per sota. Els municipis es classifiquen en tres nivells d'intensitat de demanda potencial: alta o moderada, quan queden a 0,25 punts de l'índex o més per sobre o per sota de la mitjana, i mitjana, en la resta.</p>
<p>Aquests nivells expressen una posició relativa de com és de propícia la promoció en aquell municipi i no una mesura quantificable de la necessitat d'habitatge, que és present en tots els municipis analitzats després de diversos anys amb una producció per sota de les necessitats. Una intensitat moderada, per tant, no vol dir que hi sobri habitatge, sinó que, comparativament, hi concorren menys factors que en facilitin l'absorció. Finalment, en ser una mesura relativa, serveix per comparar municipis en un moment concret, però no per seguir-ne l'evolució.</p>
<p>L'anàlisi inclou els <strong>212 municipis de més de 5.000 habitants</strong> d'un total de 947 municipis de Catalunya: representen el 22% dels municipis, però hi viu el 90% de la població.</p>`;
// Colors de la fitxa en origen (turquesa) -> els de la web, per mode. Intensitat alta: el color de marca; mitjana: l'accent; moderada: el tint clar.
const COLORS = {
  light: { alta: '#C1571E', mitjana: '#E3A94C', moderada: '#F3DEC4', fosc: '#34231A', targeta: '#FFFFFF', text: '#34231A', suau: '#6B5547', linia: 'rgba(193,87,30,.22)', fina: 'rgba(193,87,30,.12)', ombra: 'rgba(0,0,0,.08)', anell: 'rgba(193,87,30,.45)', sobreAlta: '#FFFFFF', sobreMitjana: '#34231A' },
  dark: { alta: '#E0975A', mitjana: '#A8672F', moderada: '#4A3322', fosc: '#F2E6D8', targeta: '#251D16', text: '#F2E6D8', suau: '#C9B7A4', linia: 'rgba(224,151,90,.34)', fina: 'rgba(224,151,90,.16)', ombra: 'rgba(0,0,0,.45)', anell: 'rgba(224,151,90,.55)', sobreAlta: '#1A120B', sobreMitjana: '#FFFFFF' },
};
const estilFitxa = c => `:host{display:block;color:${c.text};font-family:"Source Sans Pro","Segoe UI",Arial,sans-serif;line-height:normal;text-align:left}
.contenidor{max-width:900px;margin:0 auto;background:${c.targeta};border-radius:8px;padding:32px;box-shadow:0 1px 4px ${c.ombra};border:1px solid ${c.linia}}
h1{margin:0 0 4px;font-size:28px}h2{font-size:17px;border-bottom:2px solid ${c.linia};padding-bottom:6px;margin-top:32px}
.subtitol{color:${c.suau};margin-bottom:24px;font-size:14px}.resum{display:flex;gap:12px;flex-wrap:wrap;margin-bottom:32px}
.caixa-index{flex:1;min-width:140px;border-radius:6px;padding:16px;text-align:center;print-color-adjust:exact}.caixa-index .nom{font-size:12px;text-transform:uppercase;letter-spacing:.05em;margin-bottom:6px}
.caixa-index .valor{font-size:22px;font-weight:600}.caixa-index.agregat .valor{font-size:28px}.caixa-index .nivell{font-size:11px;margin-top:4px;letter-spacing:.02em}
table{width:100%;border-collapse:collapse;margin-top:8px}td{padding:7px 4px;border-bottom:1px solid ${c.fina};font-size:14px}td.valor{text-align:right;font-weight:600;white-space:nowrap;width:22%}
td.sense-dada{color:${c.suau};font-weight:400;font-style:italic}tr.subapartat td{padding:18px 4px 5px 0;font-size:12px;font-weight:700;color:${c.suau};text-transform:uppercase;letter-spacing:.04em;border-bottom:1px solid ${c.linia};line-height:1.5}
tr.subapartat:first-child td{padding-top:6px}tr.capcalera-comparativa td.valor{font-size:11px;text-transform:uppercase;letter-spacing:.03em;color:${c.suau};font-weight:700;border-bottom:2px solid ${c.linia}}
.cercle-semafor{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:6px;vertical-align:middle;box-shadow:inset 0 0 0 1px ${c.anell};print-color-adjust:exact}td[data-neg]::after{content:" (−)";color:${c.alta};font-weight:700}
@media(max-width:640px){.contenidor{padding:16px 12px}td{font-size:12.5px;padding:6px 3px}td.valor{white-space:normal}tr.capcalera-comparativa td.valor{font-size:9.5px}.caixa-index{min-width:120px;padding:12px}}`;

export function fitxaDemanda(cos) {
  caixa('intro-fitxa', c => { c.innerHTML = INTRO; });
  const c = COLORS[tema()], canvis = [['background:#226A70; color:#FFFFFF;', `background:${c.alta}; color:${c.sobreAlta};`], ['background:#65C8D0; color:#0B3A3E;', `background:${c.mitjana}; color:${c.sobreMitjana};`],
    ['background:#A8DDE2; color:#0B3A3E;', `background:${c.moderada}; color:${c.fosc};`], ['#226A70', c.alta], ['#65C8D0', c.mitjana], ['#A8DDE2', c.moderada], ['#435254', c.suau], ['#5C6E71', c.suau], ['#616161', c.suau]];
  // En un arbre a part: els estils de la fitxa i els de la web no es barregen.
  html('', 'fitxa-demanda').attachShadow({ mode: 'open' }).innerHTML = `<style>${estilFitxa(c)}</style>${canvis.reduce((t, [a, b]) => t.split(a).join(b), cos)}`;
}
