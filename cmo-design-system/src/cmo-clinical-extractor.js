/*!
 * CMO Clinical Extractor v1.0.0 — extracción asistida de información clínica (navegador y Node).
 * Local, determinista, sin red, sin IA, sin almacenamiento, sin consola, sin DOM. Propone; NUNCA decide.
 *
 * Separación estricta: este módulo SOLO extrae (propuestas con evidencia). No interpreta variables, no puntúa,
 * no clasifica ni recomienda: eso lo hace el motor propio de cada herramienta, que este módulo no modifica.
 * Cada herramienta aporta un ADAPTADOR (reglas declarativas de sus variables reales). Contrato: ver validateAdapter().
 */
import {
  CORE_VERSION, LEXICON_VERSION, STATUS, CONFIDENCE_CRITERIA, prepare, contextOf, evidenceOf, confidenceOf, aggregate, evalWindow
} from './cmo-extractor-core.js';
import { extractMedications, drugVocabulary, DRUG_DICTIONARY_VERSION, DRUG_DICTIONARY_STATUS } from './cmo-extractor-drugs.js';
import { extractLabs, LAB_DICTIONARY_VERSION } from './cmo-extractor-labs.js';

export const EXTRACTOR_VERSION = '1.0.0';
export const VERSIONS = Object.freeze({ extractor: EXTRACTOR_VERSION, core: CORE_VERSION, lexicon: LEXICON_VERSION, drugs: DRUG_DICTIONARY_VERSION, labs: LAB_DICTIONARY_VERSION });
export { STATUS, CONFIDENCE_CRITERIA, DRUG_DICTIONARY_STATUS, extractMedications, extractLabs };
export const MAX_CHARS = 250000;
export const PRIVACY_NOTICE = 'Procesamiento íntegramente local en este navegador: el texto no se envía, no se guarda y no se incluye en URL, consola ni exportaciones. Pegue únicamente texto desidentificado (sin nombre, DNI, NHC, teléfono ni dirección).';

/** Comprobaciones del contrato de adaptador. Devuelve lista de errores (vacía = válido). */
export function validateAdapter(a) {
  const errs = []; const ids = new Set();
  if (!a || typeof a !== 'object') return ['Adaptador ausente'];
  for (const k of ['id', 'name', 'version']) if (!a[k]) errs.push(`Falta «${k}»`);
  if (!Array.isArray(a.variables) || !a.variables.length) errs.push('Sin variables');
  for (const v of a.variables || []) {
    if (!v.id || ids.has(v.id)) errs.push(`Variable sin id o duplicada: ${v.id}`); ids.add(v.id);
    if (!['extractable', 'derivable', 'manual', 'not-evaluable'].includes(v.resolution)) errs.push(`${v.id}: resolution inválida`);
    for (const r of v.rules || []) {
      if (!r.id) errs.push(`${v.id}: regla sin id`);
      if (!(r.re instanceof RegExp) && typeof r.find !== 'function') errs.push(`${v.id}/${r.id}: requiere re o find`);
      if (r.re && /\((?:[^()]*\|){0}[^()]*\*\)\*|\(\.\*\)\+|\(\.\+\)\+/.test(r.re.source)) errs.push(`${v.id}/${r.id}: patrón con riesgo de retroceso catastrófico`);
      if (r.value === undefined && !r.numeric && typeof r.find !== 'function' && !r.reviewOnly) errs.push(`${v.id}/${r.id}: sin value ni numeric`);
    }
  }
  return errs;
}

const OUTCOME = (spec, def) => spec === undefined ? def : spec;
const dateInfo = d => d ? { raw: d.raw, iso: d.iso || null, precision: d.precision, kind: d.kind } : null;

function makeProposal(base) {
  const { codes, ...rest } = base;
  return { review: false, reason: null, supporting: [], ...rest, confidence: confidenceOf({ codes }) };
}

function decide(rule, hit, ctx, doc, opts) {
  const ev = evidenceOf(doc, hit.start, hit.end, ctx);
  const common = { rule: rule.id, ruleDescription: rule.description || null, evidence: ev, date: dateInfo(ctx.date), cues: ctx.cues,
    negation: { status: ctx.negated ? 'negated' : 'none', trigger: ctx.negationTrigger } };
  const typo = doc.repairs.some(r => r.rawStart <= hit.rawStart && r.rawEnd > hit.rawStart);
  const codes = [rule.codes?.[0] || (rule.abbr ? 'E2' : 'E1'), ...(rule.derived ? ['D1'] : []), ...(typo ? ['F1'] : [])];
  const temporality = ctx.suspended ? 'suspended' : ctx.planned ? 'planned' : ctx.resolved ? 'resolved' : ctx.historical ? 'historical' : ctx.uncertain ? 'suspected' : 'active';
  codes.push(ctx.cues.some(c => !c.startsWith('negación')) || ctx.negated ? 'T0' : 'T1');
  const P = extra => makeProposal({ ...common, temporality, ...extra, codes: [...codes, ...(extra.codes || [])] });

  if (ctx.family) return P({ value: null, excluded: 'familiar', temporality: 'family', reason: 'Antecedente familiar: no se atribuye al paciente.' });
  if (ctx.noInfo) return P({ value: null, excluded: 'sin información', reason: 'Falta de información (no equivale a «No»).' });
  if (hit.section === 'allergy' && !rule.allowInAllergy) return P({ value: null, excluded: 'alergia/intolerancia', reason: 'Mención en alergias/intolerancias.' });

  const resolveSpec = (spec, fallback, why) => {
    const s = OUTCOME(spec, fallback);
    if (s === 'skip') return null;
    if (s === 'review') return P({ value: hit.value ?? null, review: true, reason: why });
    return P({ value: s, reason: why });
  };
  // Valor base (admite función y numeric)
  const base = hit.value;
  if (ctx.uncertain) return resolveSpec(rule.whenSuspected, 'review', `Diagnóstico o dato sospechado/no confirmado («${ctx.uncertainTrigger}»).`);
  if (ctx.negated) {
    const neg = rule.whenNegated ?? (typeof base === 'string' && ['yes', 'no'].includes(base) ? (base === 'yes' ? 'no' : 'review') : 'review');
    return resolveSpec(neg, 'review', `Negado explícitamente («${ctx.negationTrigger}»).`);
  }
  if (ctx.resolved) return resolveSpec(rule.whenResolved, 'review', 'Proceso resuelto o curado: no se considera activo.');
  if (ctx.suspended) return resolveSpec(rule.whenSuspended, 'review', 'Tratamiento o situación suspendida.');
  if (ctx.planned) return resolveSpec(rule.whenPlanned, 'review', 'Previsto o propuesto, aún no instaurado.');
  if (ctx.historical) return resolveSpec(rule.whenHistorical, 'review', 'Antecedente / situación no actual.');
  if (rule.window) {
    const w = evalWindow(ctx.date, rule.window.months, opts.referenceDate);
    if (w === 'out') return resolveSpec(rule.window.whenOut ?? 'skip', 'skip', `Fuera de la ventana temporal del modelo (${rule.window.months} meses).`);
    if (w === 'unknown') return P({ value: base ?? null, review: true, reason: `Fecha no determinable para la ventana del modelo (${rule.window.months} meses).`, codes: ['X1'] });
    return P({ value: base, reason: `Dentro de la ventana del modelo (${rule.window.months} meses).` });
  }
  if (base === null || base === undefined) return P({ value: null, review: true, reason: 'Mención sin valor interpretable.' });
  if (typeof base === 'object' && base !== null && base.review) return P({ value: base.value ?? null, review: true, reason: base.reason || 'Requiere revisión.', codes: base.codes });
  if (typeof base === 'object' && base !== null && 'value' in base && base.hasOwnProperty('reason')) return P({ value: base.value, reason: base.reason, codes: base.codes });
  return P({ value: base, reason: rule.description || null });
}

/** Aplica las reglas de una variable sobre el documento. Devuelve propuestas (firmes, de revisión y excluidas). */
function runRules(doc, variable, allSpans, opts) {
  const out = []; const taken = []; // un fragmento solo cuenta una vez por variable (la primera regla en orden tiene prioridad)
  for (const rule of variable.rules || []) {
    const hits = [];
    if (typeof rule.find === 'function') { for (const h of rule.find(doc, { ...opts, drugs: opts._meds, labs: opts._labs }) || []) hits.push(h); }
    else {
      const re = new RegExp(rule.re.source, rule.re.flags.includes('g') ? rule.re.flags : rule.re.flags + 'g');
      for (const m of doc.t.matchAll(re)) {
        if (m[0] === '') continue;
        let value = rule.value;
        if (rule.reviewOnly && value === undefined) value = { review: true, value: null, reason: rule.description || 'Requiere revisión profesional.' };
        if (typeof value === 'function') { value = value(m, doc, opts); if (value === undefined) continue; }
        else if (rule.numeric) { const n = m[rule.numeric.group ?? 1]; const num = Number(String(n).replace(',', '.')); if (!Number.isFinite(num)) continue; const pl = rule.numeric.plausible; value = pl && (num < pl[0] || num > pl[1]) ? { review: true, value: null, reason: `Valor fuera del rango plausible (${pl[0]}–${pl[1]}): ${num}`, codes: ['X1'] } : (rule.numeric.toValue ? rule.numeric.toValue(num, m, doc) : num); }
        hits.push({ start: m.index, end: m.index + m[0].length, value, match: m[0] });
      }
    }
    for (const h of hits) {
      if (taken.some(([a, b]) => h.start < b && h.end > a)) continue;
      const sent = doc.sentenceAt(h.start); const sentText = doc.t.slice(sent.start, sent.end);
      if (rule.exclude && rule.exclude.test(sentText)) continue;
      if (rule.requires && !rule.requires.test(sentText)) continue;
      if (rule.sections?.deny?.includes(sent.section)) continue;
      if (rule.sections?.allow && !rule.sections.allow.includes(sent.section)) continue;
      const blockers = allSpans.filter(s => !(s.start === h.start && s.end === h.end));
      const ctx = contextOf(doc, h.start, h.end, { blockers, referenceDate: opts.referenceDate });
      if (rule.ignoreContext) { ctx.negated = false; ctx.uncertain = false; }
      if (rule.ignoreNegation) ctx.negated = false;
      if (rule.ignoreFamily) ctx.family = false;
      if (rule.ignoreTemporal) { ctx.historical = ctx.resolved = ctx.suspended = ctx.planned = false; }
      taken.push([h.start, h.end]);
      const [rs] = doc.toRaw(h.start, h.end);
      const p = decide(rule, { ...h, section: ctx.section, rawStart: rs }, ctx, doc, opts);
      if (p) out.push(p);
    }
  }
  return out;
}

/**
 * Ejecuta la extracción.
 * @param {string} text  texto clínico desidentificado
 * @param {object} adapter  adaptador de la herramienta
 * @param {{referenceDate?:string, maxChars?:number}} opts  referenceDate 'AAAA-MM-DD' (fecha de la consulta; nunca se toma del reloj)
 */
export function extract(text, adapter, opts = {}) {
  const t0 = typeof performance !== 'undefined' ? performance.now() : 0;
  const errors = validateAdapter(adapter); if (errors.length) throw new Error(`Adaptador inválido: ${errors.join('; ')}`);
  const maxChars = opts.maxChars || MAX_CHARS; const warnings = [];
  let input = String(text ?? ''); if (input.length > maxChars) { input = input.slice(0, maxChars); warnings.push(`Texto truncado a ${maxChars} caracteres: el resto no se ha analizado.`); }
  const vocabulary = [...new Set([...(adapter.vocabulary || []), ...(opts.fuzzy === false ? [] : drugVocabulary())])];
  const doc = prepare(input, { vocabulary: opts.fuzzy === false ? [] : vocabulary });
  const o = { ...opts }; if (o.referenceDate && !/^\d{4}-\d{2}-\d{2}$/.test(o.referenceDate)) { warnings.push('Fecha de referencia inválida: se ignora; las ventanas con fechas absolutas quedan indeterminadas.'); o.referenceDate = null; }
  if (!o.referenceDate) warnings.push('Sin fecha de referencia: las fechas absolutas no pueden compararse con las ventanas temporales del modelo (quedan para revisión).');

  const meds = extractMedications(doc, { referenceDate: o.referenceDate });
  const labs = extractLabs(doc, { referenceDate: o.referenceDate, maxAgeMonths: adapter.labMaxAgeMonths || {} });
  o._meds = meds; o._labs = labs;
  if (adapter.context) Object.assign(o, adapter.context(doc, o, { contextOf, meds, labs }) || {});

  // Posiciones de todas las menciones conocidas (limitan el alcance de cues locales).
  const allSpans = [...meds.entries.map(e => ({ start: e.start, end: e.end }))];
  const proposalsByVar = new Map(adapter.variables.map(v => [v.id, []]));
  // Primera pasada: reglas de texto para conocer todas las menciones
  for (const v of adapter.variables) for (const r of v.rules || []) if (r.re) { const re = new RegExp(r.re.source, r.re.flags.includes('g') ? r.re.flags : r.re.flags + 'g'); for (const m of doc.t.matchAll(re)) if (m[0]) allSpans.push({ start: m.index, end: m.index + m[0].length }); }
  for (const v of adapter.variables) proposalsByVar.get(v.id).push(...runRules(doc, v, allSpans, o));

  const api = { makeProposal, evalWindow, doc, referenceDate: o.referenceDate,
    derived: (variableId, p) => ({ variableId, proposal: makeProposal({ rule: p.rule, ruleDescription: p.ruleDescription || null, evidence: p.evidence, supporting: p.supporting || [], date: p.date || null, negation: { status: 'none', trigger: null }, temporality: p.temporality || 'active', value: p.value, review: !!p.review, reason: p.reason || null, excluded: p.excluded, cues: [], codes: [...(p.codes || ['E1']), ...(p.derived === false ? [] : ['D1'])] }) }) };
  for (const fn of [adapter.fromMeds && (() => adapter.fromMeds(meds, api, o)), adapter.fromLabs && (() => adapter.fromLabs(labs, api, o)), adapter.derive && (() => adapter.derive({ doc, meds, labs, opts: o }, api))]) {
    if (!fn) continue; for (const d of fn() || []) { if (!proposalsByVar.has(d.variableId)) throw new Error(`Adaptador: variable desconocida «${d.variableId}»`); proposalsByVar.get(d.variableId).push(d.proposal); }
  }

  const variables = {};
  for (const v of adapter.variables) variables[v.id] = { ...aggregate(v, proposalsByVar.get(v.id)), kind: v.kind || 'boolean', interview: v.interview || null, window: v.windowMonths || null };
  if (adapter.postProcess) adapter.postProcess(variables, { meds, labs, doc });

  const list = Object.values(variables);
  const identified = list.filter(r => (r.status === 'green' || r.status === 'amber') && (r.value !== null || r.candidates.length));
  const total = adapter.variables.length;
  const extractableN = adapter.variables.filter(v => v.resolution === 'extractable' || v.resolution === 'derivable').length;
  const summary = {
    total, identified: identified.length, green: list.filter(r => r.status === 'green').length, amber: list.filter(r => r.status === 'amber').length,
    red: list.filter(r => r.status === 'red').length, grey: list.filter(r => r.status === 'grey').length,
    pending: total - identified.length - list.filter(r => r.status === 'red').length,
    interviewNeeded: list.filter(r => r.status !== 'green' && (r.interview || r.resolution === 'manual' || r.resolution === 'not-evaluable')).length,
    extractableVariables: extractableN, coverageDocumentary: total ? identified.length / total : 0,
    coverageNote: 'Cobertura documental = variables con propuesta (verde o ámbar) / variables del modelo. No es una medida de exactitud.'
  };
  const ms = typeof performance !== 'undefined' ? Math.round((performance.now() - t0) * 10) / 10 : null;
  return { versions: VERSIONS, adapter: { id: adapter.id, name: adapter.name, version: adapter.version }, referenceDate: o.referenceDate || null,
    variables, summary, medications: meds, labs, warnings, repairs: doc.repairs.map(r => ({ from: r.from, to: r.to })), stats: { chars: doc.raw.length, sentences: doc.sentences.length, ms },
    notice: 'Todas las propuestas son pendientes de validación profesional antes de incorporarse al cálculo.' };
}

/** Escapa texto para HTML (la interfaz debe usar textContent; esta utilidad es para quien construya HTML). */
export const escapeHtml = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export { buildInterview, analyzeUncertainty } from './cmo-extractor-interview.js';
