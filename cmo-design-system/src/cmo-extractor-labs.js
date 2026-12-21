/*!
 * CMO Clinical Extractor — parámetros analíticos y funcionales (v1.0.0). Sin dependencias, red ni DOM.
 * Reconoce valor + unidad + fecha, normaliza SOLO con unidad explícita y conversiones estándar documentadas,
 * detecta unidades incompatibles, valores implausibles y resultados contradictorios, y NO elige un resultado
 * cuando no puede determinarse su vigencia (queda `selected: null` con todas las candidatas).
 * No contiene umbrales clínicos: los interpreta cada adaptador con los criterios de su modelo.
 */
import { contextOf, evidenceOf, parseDates, toNumber, evalWindow } from './cmo-extractor-core.js';

export const LAB_DICTIONARY_VERSION = '1.0.0';

// id: { names, units:{unidadNormalizada: factor→canónica | función}, canonical, plausible:[min,max] (en unidad canónica), defaultUnit? }
// Conversiones estándar: creatinina µmol/L÷88,4; glucosa mmol/L×18,016; colesterol mmol/L×38,67; triglicéridos mmol/L×88,57;
// bilirrubina µmol/L÷17,1; hemoglobina g/L÷10; HbA1c NGSP% = 0,0915×IFCC(mmol/mol)+2,15.
const ident = x => x;
export const LABS = Object.freeze({
  creatinine: { label: 'Creatinina', names: ['creatinina', 'creat', 'crea', 'cr'], canonical: 'mg/dL', units: { 'mg/dl': ident, 'umol/l': v => v / 88.4, 'micromol/l': v => v / 88.4 }, plausible: [0.1, 15] },
  egfr: { label: 'Filtrado glomerular estimado', names: ['filtrado glomerular(?: estimado)?', 'fge', 'fg', 'egfr', 'ckd-?epi', 'mdrd', 'aclaramiento de creatinina', 'clcr', 'cockcroft(?:-gault)?'], canonical: 'mL/min/1,73 m²', units: { 'ml/min/1.73m2': ident, 'ml/min/1,73m2': ident, 'ml/min': ident, 'ml/min/1.73 m2': ident }, plausible: [1, 200], defaultUnit: 'ml/min' },
  hemoglobin: { label: 'Hemoglobina', names: ['hemoglobina', 'hb', 'hgb'], canonical: 'g/dL', units: { 'g/dl': ident, 'g/l': v => v / 10 }, plausible: [3, 25] },
  hba1c: { label: 'HbA1c', names: ['hba1c', 'hb a1c', 'a1c', 'hemoglobina glicosilada', 'hemoglobina glicada', 'glicosilada'], canonical: '%', units: { '%': ident, 'mmol/mol': v => 0.0915 * v + 2.15 }, plausible: [3, 20], defaultUnit: '%' },
  glucose: { label: 'Glucosa', names: ['glucosa', 'glucemia', 'glu'], canonical: 'mg/dL', units: { 'mg/dl': ident, 'mmol/l': v => v * 18.016 }, plausible: [20, 1000] },
  ldl: { label: 'Colesterol LDL', names: ['ldl', 'c-?ldl', 'colesterol ldl', 'ldl-?c(?:olesterol)?'], canonical: 'mg/dL', units: { 'mg/dl': ident, 'mmol/l': v => v * 38.67 }, plausible: [10, 500] },
  hdl: { label: 'Colesterol HDL', names: ['hdl', 'c-?hdl', 'colesterol hdl', 'hdl-?c(?:olesterol)?'], canonical: 'mg/dL', units: { 'mg/dl': ident, 'mmol/l': v => v * 38.67 }, plausible: [5, 150] },
  totalChol: { label: 'Colesterol total', names: ['colesterol total', 'colesterol'], canonical: 'mg/dL', units: { 'mg/dl': ident, 'mmol/l': v => v * 38.67 }, plausible: [50, 700] },
  triglycerides: { label: 'Triglicéridos', names: ['triglic[a-z]*', 'tg'], canonical: 'mg/dL', units: { 'mg/dl': ident, 'mmol/l': v => v * 88.57 }, plausible: [20, 5000] },
  ast: { label: 'AST (GOT)', names: ['ast', 'got', 'asat', 'transaminasa got'], canonical: 'U/L', units: { 'u/l': ident, 'ui/l': ident }, plausible: [1, 10000] },
  alt: { label: 'ALT (GPT)', names: ['alt', 'gpt', 'alat', 'transaminasa gpt'], canonical: 'U/L', units: { 'u/l': ident, 'ui/l': ident }, plausible: [1, 10000] },
  ggt: { label: 'GGT', names: ['ggt', 'gamma-?gt', 'gamma glutamil transferasa'], canonical: 'U/L', units: { 'u/l': ident, 'ui/l': ident }, plausible: [1, 5000] },
  bilirubin: { label: 'Bilirrubina total', names: ['bilirrubina(?: total)?'], canonical: 'mg/dL', units: { 'mg/dl': ident, 'umol/l': v => v / 17.1 }, plausible: [0.05, 60] },
  platelets: { label: 'Plaquetas', names: ['plaquetas', 'plq'], canonical: '10³/µL', units: { '10e3/ul': ident, 'x10e3/ul': ident, 'x10^3/ul': ident, '10^3/ul': ident, '/mm3': v => v / 1000, 'x10e9/l': ident, '10e9/l': ident, 'x10^9/l': ident, 'mil/ul': ident }, plausible: [1, 2000] },
  inr: { label: 'INR', names: ['inr'], canonical: '', units: { '': ident }, plausible: [0.5, 15], defaultUnit: '' },
  tsh: { label: 'TSH', names: ['tsh'], canonical: 'mUI/L', units: { 'mui/l': ident, 'uui/ml': ident, 'miu/l': ident }, plausible: [0.001, 500] },
  crp: { label: 'PCR', names: ['pcr', 'proteina c reactiva'], canonical: 'mg/L', units: { 'mg/l': ident, 'mg/dl': v => v * 10 }, plausible: [0, 600] },
  ferritin: { label: 'Ferritina', names: ['ferritina'], canonical: 'ng/mL', units: { 'ng/ml': ident, 'ug/l': ident }, plausible: [1, 50000] },
  cd4: { label: 'CD4', names: ['cd4', 'linfocitos cd4', 'cd4\\+'], canonical: 'cél/µL', units: { 'cel/ul': ident, 'celulas/ul': ident, '/ul': ident, '/mm3': ident, 'cel/mm3': ident, 'celulas/mm3': ident }, plausible: [0, 3000] },
  cd4pct: { label: 'CD4 (%)', names: ['cd4 ?%', '% ?cd4'], canonical: '%', units: { '%': ident }, plausible: [0, 100], defaultUnit: '%' },
  viralLoad: { label: 'Carga viral', names: ['carga viral', 'cv', 'arn-?vih', 'arn vih', 'cv-?vih'], canonical: 'copias/mL', units: { 'copias/ml': ident, 'cop/ml': ident, 'c/ml': ident, 'ui/ml': ident, 'log': 'log' }, plausible: [0, 1e8] },
  fev1pct: { label: 'FEV1 (% teórico)', names: ['fev1', 'vef1'], canonical: '%', units: { '%': ident }, plausible: [3, 200], defaultUnit: '%' },
  fvcpct: { label: 'FVC (% teórico)', names: ['fvc', 'cvf'], canonical: '%', units: { '%': ident }, plausible: [3, 200], defaultUnit: '%' },
  dlcopct: { label: 'DLCO (% teórico)', names: ['dlco', 'tlco'], canonical: '%', units: { '%': ident }, plausible: [3, 200], defaultUnit: '%' },
  spo2: { label: 'Saturación de oxígeno', names: ['sat(?:uracion)?(?: de)?(?: o2| oxigeno)?', 'sato2', 'spo2', 'sao2'], canonical: '%', units: { '%': ident }, plausible: [40, 100], defaultUnit: '%' },
  bmi: { label: 'IMC', names: ['imc', 'indice de masa corporal'], canonical: 'kg/m²', units: { 'kg/m2': ident }, plausible: [10, 80], defaultUnit: 'kg/m2' },
  sbp: { label: 'TA sistólica', names: ['tas', 'ta sistolica'], canonical: 'mmHg', units: { 'mmhg': ident, 'mm hg': ident }, plausible: [50, 300], defaultUnit: 'mmhg' }
});

const normUnit = u => String(u || '').toLowerCase().replace(/\s+/g, '').replace(/µ|μ/g, 'u').replace(/²/g, '2').replace(/³/g, '3').replace(/^x?10\^?3\//, '10e3/').replace(/\.$/, '');
const UNIT_RE = '(mg\\/dl|mg\\/l|g\\/dl|g\\/l|ug\\/l|ng\\/ml|u\\/l|ui\\/l|mui\\/l|miu\\/l|uui\\/ml|mmol\\/l|umol\\/l|micromol\\/l|mmol\\/mol|ml\\/min(?:\\/1[.,]73\\s?m2)?|copias?\\/ml|cop\\/ml|c\\/ml|ui\\/ml|cel(?:ulas)?\\/(?:ul|mm3)|\\/ul|\\/mm3|x?10\\^?[e]?[369]\\/(?:u?l)|mil\\/ul|kg\\/m2|mm\\s?hg|log(?:10)?|%)';

function compileLabs() {
  const out = [];
  for (const [id, def] of Object.entries(LABS)) {
    const names = def.names.join('|');
    // alias [separadores] [<|>|≥|≤] número [unidad]; separadores: espacios, ':', '=', 'de', 'fue', 'es', 'actual'
    const re = new RegExp(`(?<![a-z0-9])(?:${names})(?![a-z])\\s*(?:[:=]|de|fue|es|actual|del dia|\\(\\s*)?\\s*(?:de\\s+)?([<>≥≤]=?)?\\s*(\\d+(?:[.,]\\d+)?)\\s*(?:(?:x\\s*)?${UNIT_RE})?`, 'g');
    out.push({ id, def, re });
  }
  return out;
}
let COMPILED = null;

/**
 * Extrae analítica. Devuelve por analito: serie ordenada, entrada seleccionada (solo si es determinable) y avisos.
 * @returns {{analytes: Object<string,{series, selected, status, notes, flags}>, all: Array, version}}
 */
export function extractLabs(doc, { referenceDate = null, maxAgeMonths = {} } = {}) {
  COMPILED = COMPILED || compileLabs();
  const raw = [];
  for (const { id, def, re } of COMPILED) {
    re.lastIndex = 0;
    for (const m of doc.t.matchAll(re)) {
      const full = m[0]; const num = toNumber(m[2]); if (num === null) continue;
      const start = m.index; const end = start + full.length;
      let unit = m[3] ? normUnit(m[3]) : '';
      const ctx = contextOf(doc, start, end, { referenceDate });
      // Fecha del resultado: la más cercana en la frase (la fecha puede ir antes: «12/03/2026: creatinina 1,2»).
      raw.push({ id, def, num, unit, ctx, start, end, cmp: m[1] || null });
    }
  }
  // Evita duplicidades por alias solapados (p. ej. «hb» dentro de «hba1c»): se conserva el alias más largo en cada posición.
  raw.sort((a, b) => a.start - b.start || (b.end - b.start) - (a.end - a.start));
  const kept = []; for (const r of raw) { if (!kept.some(k => r.start < k.end && r.end > k.start)) kept.push(r); }

  const analytes = {}; const all = [];
  for (const r of kept) {
    const { def, id } = r; const flags = [];
    if (r.ctx.family || r.ctx.negated) { continue; }
    let unit = r.unit; let canonicalValue = null; let assumed = false;
    if (unit && def.units[unit] === undefined) { flags.push(`unidad incompatible: «${unit}» no es válida para ${def.label}`); }
    else {
      if (!unit && def.defaultUnit !== undefined) { unit = def.defaultUnit; assumed = true; flags.push('unidad supuesta (no indicada en el texto)'); }
      if (!unit && def.defaultUnit === undefined) flags.push('unidad no indicada');
      else if (def.units[unit] === 'log') canonicalValue = null;
      else if (def.units[unit]) { const f = def.units[unit]; canonicalValue = typeof f === 'function' ? f(r.num) : r.num; }
      if (id === 'viralLoad' && unit === 'log') { canonicalValue = Math.pow(10, r.num); flags.push('carga viral expresada en log10: convertida a copias/mL'); }
    }
    if (canonicalValue !== null) { canonicalValue = Math.round(canonicalValue * 100) / 100; if (canonicalValue < def.plausible[0] || canonicalValue > def.plausible[1]) flags.push(`valor potencialmente erróneo (${canonicalValue} ${def.canonical}; rango admitido ${def.plausible[0]}–${def.plausible[1]})`); }
    // Fecha: la cercana al valor; si la frase tiene varias, la más próxima.
    const date = r.ctx.date || null;
    const entry = { analyte: id, label: def.label, value: r.num, op: r.cmp, unit: unit || null, canonicalValue, canonicalUnit: def.canonical, date, assumedUnit: assumed, flags,
      evidence: evidenceOf(doc, r.start, r.end, r.ctx), ctxCues: r.ctx.cues, start: r.start, end: r.end,
      incompatible: flags.some(f => f.startsWith('unidad incompatible')), implausible: flags.some(f => f.startsWith('valor potencialmente erróneo')) };
    all.push(entry); (analytes[id] ||= { id, label: def.label, series: [] }).series.push(entry);
  }

  for (const a of Object.values(analytes)) {
    a.series.sort((x, y) => (x.date?.iso || '9999') < (y.date?.iso || '9999') ? -1 : 1);
    const notes = []; const s = a.series;
    const dated = s.filter(e => e.date?.iso); const undated = s.filter(e => !e.date?.iso);
    let status = 'green'; let selected = null;
    const bad = s.filter(e => e.incompatible || e.implausible);
    const usable = s.filter(e => !e.incompatible && e.canonicalValue !== null);
    if (bad.length) { status = 'red'; notes.push('Unidad incompatible o valor potencialmente erróneo: no se selecciona automáticamente.'); }
    else if (s.length === 1) {
      selected = s[0];
      if (!s[0].date?.iso && !(s[0].date && s[0].date.kind !== 'absolute')) { status = 'amber'; notes.push('Resultado sin fecha: vigencia no determinable.'); }
      if (s[0].assumedUnit || s[0].flags.includes('unidad no indicada')) status = 'amber';
    } else {
      // Mismo día y valores distintos ⇒ contradictorio.
      const byDate = new Map(); for (const e of dated) (byDate.get(e.date.iso) || byDate.set(e.date.iso, []).get(e.date.iso)).push(e);
      const conflict = [...byDate.values()].find(g => new Set(g.map(e => e.canonicalValue)).size > 1);
      if (conflict) { status = 'red'; notes.push(`Valores distintos con la misma fecha (${conflict[0].date.raw}).`); }
      else if (undated.length) {
        const vals = new Set(usable.map(e => e.canonicalValue));
        if (vals.size > 1) { status = 'amber'; notes.push('Varios valores y alguno sin fecha: no puede determinarse el vigente; no se selecciona ninguno.'); }
        else { selected = usable[0] || null; status = 'amber'; notes.push('Valor repetido sin fecha en alguna mención.'); }
      } else { selected = dated[dated.length - 1]; status = 'green'; notes.push(`Serie de ${s.length} resultados fechados: se propone el más reciente (${selected.date.raw}); decide el profesional.`); }
    }
    if (selected && referenceDate && maxAgeMonths[a.id] && selected.date) { const w = evalWindow(selected.date, maxAgeMonths[a.id], referenceDate); if (w === 'out') { status = 'amber'; notes.push(`Resultado anterior a ${maxAgeMonths[a.id]} meses respecto a la fecha de referencia: posiblemente no vigente.`); } if (w === 'unknown' && status === 'green') { status = 'amber'; notes.push('Vigencia respecto a la fecha de referencia indeterminada.'); } }
    a.selected = selected; a.status = status; a.notes = notes; a.flags = [...new Set(s.flatMap(e => e.flags))];
  }
  return { analytes, all, version: LAB_DICTIONARY_VERSION };
}
