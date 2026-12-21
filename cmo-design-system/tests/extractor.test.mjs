// Pruebas unitarias del CMO Clinical Extractor (núcleo + léxico + fármacos + analítica + entrevista). Sin navegador.
// Todos los textos son SINTÉTICOS. No constituyen validación clínica.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { extract, validateAdapter, escapeHtml, VERSIONS } from '../src/cmo-clinical-extractor.js';
import { prepare, parseDates, evalWindow, editDistance, foldText } from '../src/cmo-extractor-core.js';
import { extractMedications, drugById } from '../src/cmo-extractor-drugs.js';
import { extractLabs } from '../src/cmo-extractor-labs.js';
import { buildInterview, analyzeUncertainty } from '../src/cmo-extractor-interview.js';

const yn = (id, label, re, extra = {}) => ({ id, label, dimension: 'clinical', resolution: 'extractable', rules: [{ id: `${id}-r`, re, value: 'yes', ...extra }] });
const ADAPTER = {
  id: 'toy', name: 'Adaptador de prueba', version: '0.0.1',
  vocabulary: ['hipertension', 'diabetes', 'dislipemia', 'insuficiencia', 'bronquiectasias'],
  variables: [
    yn('diabetes', 'Diabetes', /\b(?:diabetes(?:\s+mellitus)?(?:\s+tipo\s+[12])?|dm\s?[12]?)\b/),
    yn('hypertension', 'Hipertensión', /\b(?:hipertension(?:\s+arterial)?|hta)\b/),
    yn('dyslipidemia', 'Dislipemia', /\b(?:dislipemia|dislipidemia|dlp|hipercolesterolemia)\b/),
    yn('renal', 'Insuficiencia renal', /\b(?:insuficiencia\s+renal(?:\s+cronica)?|irc|erc)\b/),
    yn('copd', 'EPOC', /\bepoc\b/),
    yn('alcohol', 'Alcohol', /\b(?:consumo\s+(?:problematico\s+)?de\s+alcohol|alcoholismo|etilismo)\b/),
    { id: 'smoking', label: 'Tabaquismo activo', dimension: 'social', resolution: 'extractable', rules: [
      { id: 'ex', re: /\b(?:exfumador(?:a)?|ex-?fumador(?:a)?)\b/, value: 'no', ignoreContext: true, whenNegated: 'review' },
      { id: 'no-smoker', re: /\bno\s+fumador(?:a)?\b/, value: 'no', ignoreContext: true },
      { id: 'smoker', re: /\b(?:fumador(?:a)?(?:\s+activ[oa])?|fuma|tabaquismo(?:\s+activo)?)\b/, exclude: /\b(?:no\s+fumador|exfumador|ex-?fumador)/, value: 'yes' }] },
    { id: 'admissions', label: 'Ingresos último año', dimension: 'utilization', resolution: 'extractable', windowMonths: 12,
      rules: [{ id: 'adm', re: /\bingres(?:o|os|ado|ada)\b/, value: 'yes', window: { months: 12 } }] },
    { id: 'nonAdherence', label: 'Falta de adherencia', dimension: 'treatment', resolution: 'extractable', interview: { category: 'adherence', instrument: 'Test de Morisky-Green', why: 'Variable de adherencia.' },
      rules: [{ id: 'mala', re: /\b(?:mala\s+adherencia|falta\s+de\s+adherencia|problemas?\s+de\s+adherencia|incumplimiento)\b/, value: 'yes' }, { id: 'buena', re: /\bbuena\s+adherencia\b/, value: 'no', whenNegated: 'review' }] },
    { id: 'polypharmacy', label: 'Polimedicación (≥6 principios activos)', dimension: 'treatment', resolution: 'derivable', rules: [] },
    { id: 'renalFunction', label: 'Función renal analítica', dimension: 'clinical', resolution: 'derivable', rules: [] },
    { id: 'social', label: 'Apoyo social', dimension: 'social', resolution: 'manual', interview: { category: 'socialSupport', question: '¿Con quién convive y quién le ayuda con la medicación?' }, rules: [] }
  ],
  fromMeds(meds, api) {
    if (!meds.entries.length) return [];
    const n = meds.counts.activePrinciples; const first = meds.entries.find(e => e.status === 'active'); if (!first) return [];
    return [api.derived('polypharmacy', { rule: 'recuento-principios', evidence: first.evidence, value: n >= 6 ? 'yes' : 'no', review: false, reason: `${n} principios activos detectados (umbral del modelo de prueba: 6).` })];
  },
  fromLabs(labs, api) {
    const a = labs.analytes.egfr; if (!a || !a.selected) return [];
    return [api.derived('renalFunction', { rule: 'fge-umbral', evidence: a.selected.evidence, value: a.selected.canonicalValue < 60 ? 'yes' : 'no', derived: true, reason: 'FGe < 60 (umbral de prueba)' })];
  }
};
const run = (txt, o = {}) => extract(txt, ADAPTER, { referenceDate: '2026-12-21', ...o });
const val = (r, id) => r.variables[id];

test('el adaptador de prueba cumple el contrato', () => assert.deepEqual(validateAdapter(ADAPTER), []));
test('contrato: rechaza variables duplicadas, sin regla ejecutable o con retroceso peligroso', () => {
  assert.ok(validateAdapter({ id: 'x', name: 'x', version: '1', variables: [{ id: 'a', resolution: 'extractable', rules: [] }, { id: 'a', resolution: 'extractable', rules: [] }] }).length);
  assert.ok(validateAdapter({ id: 'x', name: 'x', version: '1', variables: [{ id: 'a', resolution: 'extractable', rules: [{ id: 'r', value: 'yes' }] }] }).length);
  assert.ok(validateAdapter({ id: 'x', name: 'x', version: '1', variables: [{ id: 'a', resolution: 'extractable', rules: [{ id: 'r', re: /(.+)+/, value: 'yes' }] }] }).length);
});

// ── Normalización ──
test('normalización: tildes, ñ, mayúsculas y espacios conservan la longitud (posiciones fiables)', () => {
  const raw = 'AÑO  Hipertensión\u00a0ARTERIAL\tµg';
  assert.equal(foldText(raw).length, raw.length);
  const r = run('Paciente con HIPERTENSIÓN ARTERIAL desde hace años.');
  const e = val(r, 'hypertension').proposals[0].evidence;
  assert.equal('Paciente con HIPERTENSIÓN ARTERIAL desde hace años.'.slice(e.start, e.end), 'HIPERTENSIÓN ARTERIAL');
});
test('posiciones correctas tras corregir tipográficos que cambian la longitud', () => {
  const txt = 'Paciente con hipertesion arterial y diabetes.';
  const r = run(txt); const p = val(r, 'hypertension').proposals[0];
  assert.ok(p.confidence.criteria.includes('F1'), 'reconstruido');
  assert.equal(val(r, 'hypertension').status, 'amber', 'tipográfico → ámbar, nunca verde');
  assert.ok(txt.slice(p.evidence.start, p.evidence.end).startsWith('hipertesion'));
  assert.equal(r.repairs[0].to, 'hipertension');
});
test('tipográficos: no corrige palabras ambiguas ni cortas', () => {
  assert.equal(val(run('Refiere dolor en el brazo.'), 'diabetes').status, 'grey');
  assert.ok(editDistance('hipertension', 'hipertesion', 1) <= 1);
});
test('texto vacío, nulo o enorme no rompe', () => {
  assert.equal(run('').summary.identified, 0); assert.equal(run(null).summary.identified, 0);
  const big = run('Diabetes. '.repeat(40000), { maxChars: 5000 }); assert.ok(big.warnings.some(w => /truncado/.test(w)));
});
test('decimales con coma o punto y fechas absolutas/relativas', () => {
  const d = parseDates('12/03/2026, marzo de 2026, en 2015, hace 2 anos, ultimos 6 meses, hace tres meses');
  assert.deepEqual(d.map(x => x.kind + ':' + (x.iso || x.months)), ['absolute:2026-03-12', 'absolute:2026-03-01', 'absolute:2015-01-01', 'relative:24', 'relative-window:6', 'relative:3']);
  assert.equal(evalWindow(d[0], 12, '2026-12-21'), 'in'); assert.equal(evalWindow(d[2], 12, '2026-12-21'), 'out');
  assert.equal(evalWindow(d[0], 12, null), 'unknown', 'sin fecha de referencia no se compara');
});

// ── Negación ──
const NEG_CASES = [
  ['No presenta diabetes.', 'diabetes', 'no'], ['Niega consumo de alcohol.', 'alcohol', 'no'], ['Se descarta insuficiencia renal.', 'renal', 'no'],
  ['Sin antecedentes de enfermedad renal cronica: sin insuficiencia renal.', 'renal', 'no'], ['Diabetes: no.', 'diabetes', 'no'], ['HTA descartada.', 'hypertension', 'no'],
  ['Sin problemas de adherencia conocidos.', 'nonAdherence', 'no'], ['No refiere hipertension arterial.', 'hypertension', 'no'], ['Ausencia de dislipemia.', 'dyslipidemia', 'no']
];
for (const [txt, id, expected] of NEG_CASES) test(`negación: «${txt}»`, () => { const v = val(run(txt), id); assert.equal(v.value, expected, JSON.stringify(v.proposals.map(p => [p.value, p.reason]))); assert.equal(v.proposals[0].negation.status, 'negated'); });

test('negación: «Sin problemas de adherencia» es ausencia del criterio, no presencia', () => assert.notEqual(val(run('Sin problemas de adherencia conocidos.'), 'nonAdherence').value, 'yes'));
test('negación con enumeración y adversativa: «No presenta HTA ni dislipemia, aunque sí diabetes»', () => {
  const r = run('No presenta HTA ni dislipemia, aunque sí diabetes.');
  assert.equal(val(r, 'hypertension').value, 'no'); assert.equal(val(r, 'dyslipidemia').value, 'no'); assert.equal(val(r, 'diabetes').value, 'yes');
  assert.equal(val(r, 'diabetes').status, 'green');
});
test('negación con enumeración larga: «No presenta HTA, diabetes ni dislipemia»', () => {
  const r = run('No presenta HTA, diabetes ni dislipemia.');
  for (const id of ['hypertension', 'diabetes', 'dyslipidemia']) assert.equal(val(r, id).value, 'no', id);
});
test('negación: una coma + preposición de situación abre segmento nuevo («sin HTA, con diabetes»)', () => {
  const r = run('Sin HTA, con diabetes.');
  assert.equal(val(r, 'hypertension').value, 'no'); assert.equal(val(r, 'diabetes').value, 'yes');
  const r2 = run('Sin HTA, diabetes ni dislipemia.');
  for (const id of ['hypertension', 'diabetes', 'dyslipidemia']) assert.equal(val(r2, id).value, 'no', id);
});
test('el alcance de la negación no cruza frases ni «pero»', () => {
  assert.equal(val(run('No fuma. Tiene diabetes.'), 'diabetes').value, 'yes');
  assert.equal(val(run('No presenta HTA pero tiene diabetes tipo 2.'), 'diabetes').value, 'yes');
  assert.equal(val(run('Sin HTA y toma metformina por diabetes.'), 'diabetes').value, 'yes');
});
test('«no obstante» y «sin embargo» no son negaciones', () => {
  assert.equal(val(run('No obstante, presenta diabetes.'), 'diabetes').value, 'yes');
  assert.equal(val(run('Sin embargo, presenta diabetes.'), 'diabetes').value, 'yes');
});
test('«no se puede descartar» es incertidumbre, no negación', () => {
  const v = val(run('No se puede descartar EPOC.'), 'copd'); assert.equal(v.status, 'amber'); assert.equal(v.value, null);
});
test('«no consta» NO equivale a «No»: ausencia de información ≠ ausencia de enfermedad', () => {
  const v = val(run('No consta HTA en la historia. Sin datos de diabetes.'), 'hypertension'); assert.equal(v.status, 'grey'); assert.equal(v.value, null);
  assert.equal(val(run('Sin datos de diabetes.'), 'diabetes').status, 'grey');
});
test('sin mención: gris y sin valor (nunca «No» por omisión)', () => { const r = run('Paciente de 60 años que acude a revisión.'); assert.ok(Object.values(r.variables).every(v => v.status === 'grey' && v.value === null)); });

// ── Familiar, incertidumbre, temporalidad ──
test('antecedentes familiares no se atribuyen al paciente', () => {
  for (const txt of ['Antecedentes familiares: madre con diabetes e HTA.', 'Madre con diabetes.', 'Diabetes en el padre.', 'AF: hermano con EPOC.']) {
    const r = run(txt); assert.ok(['diabetes', 'hypertension', 'copd'].every(id => val(r, id).value === null && val(r, id).status !== 'green'), txt);
  }
  const r = run('Antecedentes familiares: madre con diabetes.\nPaciente con EPOC.'); assert.equal(val(r, 'diabetes').status, 'grey'); assert.equal(val(r, 'copd').value, 'yes');
  assert.ok(val(run('Madre con diabetes.'), 'diabetes').excluded.length === 1, 'la evidencia descartada se conserva para transparencia');
});
test('«vive con su hijo y tiene diabetes» sigue siendo del paciente', () => assert.equal(val(run('Vive con su hijo y tiene diabetes tipo 2.'), 'diabetes').value, 'yes'));
test('sospecha / posible / a descartar → ámbar sin valor firme', () => {
  for (const txt of ['Sospecha de EPOC.', 'Posible diabetes.', 'EPOC a descartar.', 'Pendiente de confirmar EPOC.', 'Compatible con EPOC.']) { const v = val(run(txt), txt.includes('iabet') ? 'diabetes' : 'copd'); assert.equal(v.status, 'amber', txt); assert.equal(v.value, null, txt); }
});
test('antecedente / resuelto → revisión (no se afirma como activo)', () => {
  assert.equal(val(run('Antecedente de insuficiencia renal resuelta.'), 'renal').status, 'amber');
  assert.equal(val(run('Hepatitis… EPOC curado hace años.'), 'copd').status, 'amber');
});
test('ventana temporal: ingreso reciente, antiguo y sin fecha', () => {
  assert.equal(val(run('Ingreso en el último año por descompensación.'), 'admissions').value, 'yes');
  assert.equal(val(run('Ingreso hace 3 años.'), 'admissions').status, 'grey', 'fuera de ventana: no cuenta');
  const u = val(run('Ha tenido ingresos.'), 'admissions'); assert.equal(u.status, 'amber'); assert.equal(u.value, null);
  assert.equal(val(run('Ingreso el 12/11/2026.'), 'admissions').value, 'yes');
  assert.equal(val(run('Ingreso el 12/01/2023.'), 'admissions').status, 'grey');
  assert.equal(val(run('Ingreso el 12/11/2026.', { referenceDate: null }), 'admissions').status, 'amber', 'sin fecha de referencia no se decide');
});
test('«No ha precisado ingresos en el último año» → negado', () => assert.equal(val(run('No ha precisado ingresos en el último año.'), 'admissions').value, 'no'));
test('tabaquismo: no fumador / exfumador / fumador / contradicción', () => {
  assert.equal(val(run('No fumador.'), 'smoking').value, 'no'); assert.equal(val(run('Exfumador desde 2015.'), 'smoking').value, 'no');
  assert.equal(val(run('Fumador activo de 20 cigarrillos/día.'), 'smoking').value, 'yes');
  const c = val(run('No fumador. En la entrevista refiere que fuma diez cigarrillos diarios.'), 'smoking'); assert.equal(c.status, 'red'); assert.equal(c.value, null); assert.equal(c.contradictions.length, 1);
});
test('apartados: el apartado familiar no se arrastra al resto del informe', () => {
  const d = prepare('Antecedentes familiares: madre con HTA.\nEvolución: presenta diabetes.'); assert.deepEqual(d.sentences.map(s => s.section), ['family', 'evolution']);
});
test('segmentación: abreviaturas y decimales no cortan frases', () => {
  const d = prepare('IMC 32.4 kg/m2. Tto. con metformina 850 mg. Dr. Pérez. H.T.A. y D.M.'); assert.equal(d.sentences.length, 4);
});
test('tablas copiadas (tabulaciones) y saltos de línea irregulares', () => {
  const r = run('Fecha\tValor\n12/03/2026\tHTA\tsí\n\nDiabetes tipo 2\n\n'); assert.equal(val(r, 'diabetes').value, 'yes'); assert.equal(val(r, 'hypertension').value, 'yes');
});

// ── Estados, evidencias, determinismo ──
test('cada propuesta incluye evidencia literal, posición, regla, temporalidad, negación y criterios de confianza', () => {
  const txt = 'Paciente con diabetes tipo 2 desde 2015.'; const p = val(run(txt), 'diabetes').proposals[0];
  assert.equal(txt.slice(p.evidence.start, p.evidence.end), 'diabetes tipo 2'); assert.ok(p.evidence.text.includes('diabetes')); assert.equal(p.rule, 'diabetes-r');
  assert.ok(['active', 'historical'].includes(p.temporality)); assert.ok(p.negation && 'status' in p.negation); assert.ok(p.confidence.criteria.length && p.confidence.level);
  assert.equal(typeof p.confidence.level, 'string', 'niveles categóricos, nunca porcentajes');
});
test('toda propuesta exige confirmación y solo la verde explícita es confirmable en lote', () => {
  const r = run('Diabetes. Sospecha de EPOC.'); assert.ok(Object.values(r.variables).every(v => v.needsConfirmation === true));
  assert.equal(val(r, 'diabetes').batchConfirmable, true); assert.equal(val(r, 'copd').batchConfirmable, false);
});
test('determinismo: misma entrada, misma salida', () => {
  const a = run('No presenta HTA ni DLP, aunque sí DM2. Fuma. Metformina 850 mg.'); const b = run('No presenta HTA ni DLP, aunque sí DM2. Fuma. Metformina 850 mg.');
  a.stats.ms = b.stats.ms = 0; assert.deepEqual(a, b);
});
test('resumen: cobertura y recuentos coherentes', () => {
  const r = run('Diabetes. Sospecha de EPOC. Fumador. Mala adherencia.'); const s = r.summary;
  assert.equal(s.total, ADAPTER.variables.length); assert.equal(s.green + s.amber + s.red + s.grey, s.total); assert.equal(s.identified, 4); assert.ok(s.coverageDocumentary > 0 && s.coverageDocumentary < 1);
});
test('seguridad: HTML en el texto permanece como texto y escapeHtml lo neutraliza', () => {
  const r = run('Diabetes <img src=x onerror=alert(1)> y HTA.'); const e = JSON.stringify(r);
  assert.ok(e.includes('<img'), 'se conserva literal para mostrarlo con textContent');
  assert.equal(escapeHtml('<img src=x onerror=alert(1)>'), '&lt;img src=x onerror=alert(1)&gt;');
});
test('versionado visible', () => { assert.equal(VERSIONS.extractor, '1.0.0'); assert.ok(VERSIONS.core && VERSIONS.lexicon && VERSIONS.drugs && VERSIONS.labs); });

// ── Ajustes del adaptador: indicadores y ganchos ──
test('indicadores de regla: ignoreNegation, ignoreFamily e ignoreTemporal; un fragmento cuenta una vez por variable', () => {
  const mk = rules => ({ ...ADAPTER, variables: [{ id: 'v', label: 'v', dimension: 'x', resolution: 'extractable', rules }] });
  const go = (rules, txt) => extract(txt, mk(rules), { referenceDate: '2026-12-21' }).variables.v;
  assert.equal(go([{ id: 'a', re: /\bmala adherencia\b/, value: 'yes', ignoreNegation: true }], 'No hay mala adherencia.').value, 'yes');
  assert.equal(go([{ id: 'a', re: /\bedad\s+(\d+)/, numeric: { group: 1 }, ignoreFamily: true }], 'AF: madre con edad 80.').value, 80);
  assert.equal(go([{ id: 'a', re: /\bexfumador\b/, value: 'no', ignoreTemporal: true }], 'Exfumador desde hace años; antecedente de tabaquismo.').value, 'no');
  const two = go([{ id: 'first', re: /\bno fumador\b/, value: 'no', ignoreContext: true }, { id: 'second', re: /\bfumador\b/, value: 'yes' }], 'No fumador.');
  assert.equal(two.value, 'no'); assert.equal(two.proposals.length, 1, 'el segundo patrón no reutiliza el mismo fragmento');
});
test('ganchos context y derive del adaptador', () => {
  const a = { ...ADAPTER, context: (doc, o, h) => ({ marker: typeof h.contextOf }), derive: ({ opts }, api) => [api.derived('social', { rule: 'regla-modelo', evidence: { text: 't', matched: 't', start: 0, end: 1 }, value: opts.marker === 'function' ? 'yes' : 'no', derived: false })] };
  const r = extract('Paciente.', a, {}); assert.equal(r.variables.social.value, 'yes'); assert.equal(r.variables.social.status, 'amber', 'variable manual: orientativa, nunca confirmable en lote');
});

// ── Fármacos ──
const meds = txt => extractMedications(prepare(txt));
test('fármacos: principios activos, marcas, asociaciones a dosis fija y recuentos separados', () => {
  const m = meds('Tratamiento actual: Symbicort 160/4,5 mcg 2 inhalaciones cada 12 h; Biktarvy 1 comp/24h; metformina 850 mg cada 12 horas vo; Adiro 100 mg.');
  assert.equal(m.counts.activeMedicines, 4); assert.equal(m.counts.activePrinciples, 7); assert.ok(m.principles.includes('formoterol') && m.principles.includes('bictegravir'));
  assert.ok(m.entries.find(e => e.product === 'adiro').principles.includes('aas'));
  const met = m.entries.find(e => e.product === 'metformina'); assert.equal(met.dose, '850'); assert.equal(met.doseUnit, 'mg'); assert.equal(met.route, 'vo'); assert.match(met.frequency, /12/);
});
test('fármacos: suspendido, previsto, no tomado y alergia no cuentan como activos', () => {
  const m = meds('Toma enalapril 10 mg. Bisoprolol suspendido por bradicardia. Se inicia dapagliflozina 10 mg. No toma ibuprofeno. Alergias: penicilina, AAS.');
  const st = Object.fromEntries(m.entries.map(e => [e.product, e.status]));
  assert.deepEqual(st, { enalapril: 'active', bisoprolol: 'suspended', dapagliflozina: 'planned', ibuprofeno: 'negated', aas: 'allergy' }); assert.equal(m.counts.activePrinciples, 1);
});
test('fármacos: alergia a un fármaco no es tratamiento ni diagnóstico', () => assert.equal(meds('Alergia a AAS. Intolerancia a metformina.').counts.activePrinciples, 0));
test('fármacos: la mera presencia de un medicamento no genera ninguna variable diagnóstica', () => {
  const r = run('Toma metformina 850 mg y enalapril 10 mg.'); assert.equal(val(r, 'diabetes').status, 'grey'); assert.equal(val(r, 'hypertension').status, 'grey');
});
test('fármacos: antecedentes familiares de tratamiento no se cuentan', () => assert.equal(meds('Antecedentes familiares: madre en tratamiento con metformina.').counts.activePrinciples, 0));
test('fármacos: duplicidad de registro y pautas conflictivas', () => {
  const m = meds('Metformina 850 mg cada 12 horas. Metformina 1000 mg diaria.'); assert.equal(m.duplicates.length, 1); assert.equal(m.duplicates[0].conflicting, true); assert.ok(m.warnings.length);
  const same = meds('Metformina 850 mg cada 12 horas. Metformina 850 mg cada 12 horas.'); assert.equal(same.duplicates[0].conflicting, false); assert.equal(same.counts.activePrinciples, 1);
});
test('fármacos: crónico vs puntual y cambios', () => {
  const m = meds('Omeprazol 20 mg crónico. Ibuprofeno 600 mg si dolor. Cambia metformina por sitagliptina. Aumenta dosis de enalapril.');
  assert.equal(m.entries.find(e => e.product === 'omeprazol').regimen, 'chronic'); assert.equal(m.entries.find(e => e.product === 'ibuprofeno').regimen, 'prn');
  assert.ok(m.changes.some(c => c.type === 'switch') && m.changes.some(c => c.type === 'dose'));
});
test('fármacos: recuento declarado vs detectado', () => {
  const m = meds('Toma 8 medicamentos. Metformina 850 mg, enalapril 10 mg.'); assert.equal(m.stated[0].n, 8); assert.ok(m.warnings.some(w => /declarado/.test(w)));
});
test('polimedicación derivada: principios activos (no número de líneas) con evidencia y criterio D1 → ámbar', () => {
  const r = run('Tratamiento: Symbicort, Seretide, Biktarvy.'); const v = val(r, 'polypharmacy'); assert.equal(v.value, 'yes'); assert.equal(v.status, 'amber'); assert.ok(v.proposals[0].confidence.criteria.includes('D1'));
});
test('diccionario: ids únicos y componentes definidos', async () => { const { DRUGS } = await import('../src/cmo-extractor-drugs.js'); assert.equal(new Set(DRUGS.map(d => d.id)).size, DRUGS.length); assert.ok(drugById('symbicort').components.length === 2); });

// ── Analítica ──
const labs = (txt, o = {}) => extractLabs(prepare(txt), { referenceDate: '2026-12-21', ...o });
test('analítica: valor, unidad, fecha y conversión segura', () => {
  const l = labs('Analítica 12/03/2026: creatinina 106 µmol/L, Hb 118 g/L, LDL 2,1 mmol/L, HbA1c 53 mmol/mol.');
  assert.equal(l.analytes.creatinine.selected.canonicalValue, 1.2); assert.equal(l.analytes.hemoglobin.selected.canonicalValue, 11.8);
  assert.equal(l.analytes.ldl.selected.canonicalValue, 81.21); assert.equal(l.analytes.hba1c.selected.canonicalValue, 7); assert.equal(l.analytes.creatinine.selected.date.iso, '2026-03-12');
});
test('analítica: serie fechada propone el más reciente; con valores sin fecha no selecciona ninguno', () => {
  const s = labs('15/09/2025: creatinina 1,5 mg/dL. 12/03/2026: creatinina 1,1 mg/dL.'); assert.equal(s.analytes.creatinine.selected.canonicalValue, 1.1);
  const u = labs('Creatinina 1,5 mg/dL. 12/03/2026: creatinina 1,1 mg/dL.'); assert.equal(u.analytes.creatinine.selected, null); assert.equal(u.analytes.creatinine.status, 'amber');
});
test('analítica: unidad incompatible, valor implausible y contradicción el mismo día → rojo', () => {
  assert.equal(labs('HbA1c 7,0 mg/dL.').analytes.hba1c.status, 'red');
  assert.equal(labs('Hb 118 g/dL.').analytes.hemoglobin.status, 'red');
  const c = labs('12/03/2026: creatinina 1,1 mg/dL. 12/03/2026: creatinina 2,4 mg/dL.'); assert.equal(c.analytes.creatinine.status, 'red'); assert.equal(c.analytes.creatinine.selected, null);
});
test('analítica: unidad no indicada → ámbar (no se asume salvo analitos con unidad única)', () => {
  assert.equal(labs('12/03/2026: creatinina 1,2.').analytes.creatinine.status, 'amber'); assert.ok(labs('FEV1 38%.').analytes.fev1pct.selected);
});
test('analítica: familiares y negados no se extraen; vigencia respecto a fecha de referencia', () => {
  assert.equal(Object.keys(labs('Madre con creatinina 3 mg/dL.').analytes).length, 0);
  const old = labs('12/03/2021: creatinina 1,2 mg/dL.', { maxAgeMonths: { creatinine: 12 } }); assert.equal(old.analytes.creatinine.status, 'amber');
});
test('analítica integrada: FGe derivado con evidencia', () => {
  const r = run('Analítica 12/03/2026: FG CKD-EPI 48 ml/min/1,73 m2.'); const v = val(r, 'renalFunction'); assert.equal(v.value, 'yes'); assert.equal(v.status, 'amber');
});

// ── Incertidumbre y entrevista ──
const UNC = { domain: { a: [0, 1], b: [0, 1], c: [0, 1] }, evaluate: v => { const s = (v.a ? 3 : 0) + (v.b ? 2 : 0) + (v.c ? 1 : 0); return { score: s, level: s >= 5 ? 'P1' : s >= 3 ? 'P2' : 'P3' }; } };
const UADAPTER = { variables: [{ id: 'a' }, { id: 'b' }, { id: 'c' }], uncertainty: UNC };
test('incertidumbre: mínimo, máximo, niveles posibles y variables decisivas con el motor original', () => {
  const u = analyzeUncertainty(UADAPTER, { a: 1 }); assert.equal(u.reliable, true); assert.equal(u.min, 3); assert.equal(u.max, 6); assert.deepEqual(u.levels, ['P1', 'P2']); assert.deepEqual(u.decisive, ['b'], 'c no cambia el nivel con b fijado: no es decisiva'); assert.equal(u.definitive, false);
  const done = analyzeUncertainty(UADAPTER, { a: 1, b: 1, c: 1 }); assert.equal(done.definitive, true); assert.deepEqual(done.levels, ['P1']);
});
test('incertidumbre: incompatibilidades y espacio demasiado grande o sin dominio', () => {
  const u = analyzeUncertainty({ ...UADAPTER, uncertainty: { ...UNC, constraints: v => !(v.a === 1 && v.b === 1) } }, {}); assert.equal(u.max, 4, 'a=1,b=1 imposible: el máximo compatible es a+c = 4');
  assert.equal(analyzeUncertainty({ variables: [{ id: 'x' }], uncertainty: { ...UNC, domain: {} } }, {}).reliable, false);
  assert.equal(analyzeUncertainty(UADAPTER, {}, ).reliable, true);
  assert.equal(analyzeUncertainty({ variables: UADAPTER.variables, uncertainty: { ...UNC, maxCombinations: 4 } }, {}).reliable, false);
  assert.equal(analyzeUncertainty({ variables: UADAPTER.variables }, {}).reliable, false);
});
test('entrevista: prioriza decisivas y adherencia; usa el instrumento validado en lugar de inventar preguntas', () => {
  const r = run('Diabetes. HTA.'); const unc = { decisive: ['social'], reliable: true };
  const q = buildInterview(r, ADAPTER, { uncertainty: unc });
  assert.equal(q.items[0].variableId, 'social'); assert.equal(q.items[0].canChangePriority, true);
  const adh = q.items.find(i => i.variableId === 'nonAdherence'); assert.equal(adh.instrument, 'Test de Morisky-Green'); assert.match(adh.text, /^Aplicar Test de Morisky-Green/); assert.ok(!/\?/.test(adh.text));
  assert.ok(!q.items.some(i => i.variableId === 'diabetes'), 'las verdes no se preguntan');
});
test('entrevista: contradicción → aclarar; ámbar → confirmar', () => {
  const q = buildInterview(run('No fumador. Fuma 10 cigarrillos al día. Sospecha de EPOC.'), { ...ADAPTER, variables: ADAPTER.variables.map(v => v.id === 'smoking' || v.id === 'copd' ? { ...v, interview: { category: 'clinical' } } : v) });
  assert.equal(q.items.find(i => i.variableId === 'smoking').kind, 'aclarar-contradiccion'); assert.equal(q.items.find(i => i.variableId === 'copd').kind, 'confirmar');
});

// ── Privacidad (análisis estático del código distribuido) ──
test('panel de interfaz: sin red, almacenamiento, consola ni reloj; el HTML dinámico se escapa', () => {
  const code = readFileSync(new URL('../src/cmo-extractor-panel.js', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  for (const bad of [/\bfetch\s*\(/, /XMLHttpRequest/, /sendBeacon/, /WebSocket/, /localStorage/, /sessionStorage/, /indexedDB/, /document\.cookie/, /console\./, /\beval\s*\(/, /new Function/, /document\.write/, /\bnew Date\s*\(/, /Date\.now/, /https?:\/\//, /<script/i, /!important/])
    assert.ok(!bad.test(code), `panel contiene ${bad}`);
  assert.match(code, /import \{[^}]*escapeHtml[^}]*\} from '\.\/cmo-clinical-extractor\.js'/);
  // Toda interpolación de texto procedente del documento o del adaptador pasa por escapeHtml
  for (const m of code.split('\n').filter(l => !/await ask\(/.test(l)).join('\n').matchAll(/\$\{([^}]*)\}/g)) { const e = m[1]; if (/(\.text|\.matched|\.label|\.reason|\.question|\.why|\.categoryLabel|labelOf|\.value)\b/.test(e) && !/escapeHtml|\?\s*['`"]|\.length|String\(|\bsel\b/.test(e)) assert.fail(`interpolación sin escapar: ${e}`); }
});
test('privacidad: el extractor no usa red, almacenamiento, consola, DOM peligroso, fechas del reloj ni dependencias remotas', () => {
  const dir = new URL('../src/', import.meta.url);
  for (const f of readdirSync(dir).filter(n => /^cmo-(clinical-)?extractor.*\.js$/.test(n) && n !== 'cmo-extractor-panel.js')) {
    const code = readFileSync(new URL(f, dir), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    for (const bad of [/\bfetch\s*\(/, /XMLHttpRequest/, /sendBeacon/, /WebSocket/, /localStorage/, /sessionStorage/, /indexedDB/, /document\.cookie/, /console\./, /\beval\s*\(/, /new Function/, /innerHTML/, /outerHTML/, /document\.write/, /\bnew Date\s*\(\s*\)/, /Date\.now/, /location\./, /history\./, /import\s*\(\s*['"]https?:/, /from\s+['"]https?:/, /<script/i, /navigator\./])
      assert.ok(!bad.test(code), `${f} contiene ${bad}`);
  }
});

test('fármacos: formas de pretérito «se suspendió / se retiró» cuentan como suspendido', () => {
  const m = meds('Se suspendió el tratamiento con enalapril por tos. Se retiró la sertralina. Toma bisoprolol 5 mg.');
  const st = Object.fromEntries(m.entries.map(e => [e.product, e.status]));
  assert.equal(st.enalapril, 'suspended'); assert.equal(st.sertralina, 'suspended'); assert.equal(st.bisoprolol, 'active');
});

test('«HTA no controlada» es un calificativo, no una negación de HTA; «disnea: no» sí niega', async () => {
  const {prepare, contextOf} = await import('../src/cmo-extractor-core.js');
  const neg = t => { const doc = prepare(t, {vocabulary: []}); const i = doc.t.search(/hta|disnea/); return contextOf(doc, i, i + (doc.t.startsWith('hta', i) ? 3 : 6), {}).negated; };
  assert.equal(neg('HTA no controlada con cifras elevadas.'), false);
  assert.equal(neg('Disnea: no. Tos: si.'), true);
  assert.equal(neg('HTA no, dislipemia si.'), true);
});

test('corrección tipográfica: las flexiones válidas no se «reparan» (tratamientos, diagnosticado) y las erratas sí', async () => {
  const {prepare} = await import('../src/cmo-extractor-core.js'); const vocabulary = ['tratamiento', 'diagnostico', 'embarazada', 'fumador'];
  for (const w of ['tratamientos', 'diagnosticado', 'embarazadas']) { const d = prepare(w, {vocabulary}); assert.equal(d.repairs.length, 0, w); assert.equal(d.t, w); }
  for (const [w, to] of [['tratamieto', 'tratamiento'], ['fumadro', 'fumador']]) { const d = prepare(w, {vocabulary}); assert.equal(d.t, to); assert.equal(d.repairs.length, 1); }
});
