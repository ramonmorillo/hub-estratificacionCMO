#!/usr/bin/env node
// Auditoría empírica del alcance de la negación (CMO Clinical Extractor).
// Uso: node cmo-negation-audit.mjs <config.json> [--json]
//   config.json = [{name, core, adapter, adapterExport?, gold, goldExport?, extra?}] (rutas absolutas a módulos ESM).
//
// Método (solo datos sintéticos; no es validación clínica): de cada texto del banco sintético se toman las propuestas firmes no negadas
// (regla, fragmento literal, valor). Cada fragmento se inserta en frases de PRUEBA donde la mención sigue siendo AFIRMADA aunque haya una
// negación cerca (otra frase, otra cláusula, tras «pero», coma + preposición…). Si el extractor devuelve entonces un valor firme DISTINTO
// del afirmado, es un VUELCO FIRME (peligroso: enfermedad afirmada que pasa a «No» verde). Si la mención desaparece o pasa a revisión,
// es una PÉRDIDA (seguro, pero reduce cobertura). También se prueba la negación verdadera («No presenta X») para informar de qué reglas
// convierten una negación en un «No» firme.
// No modifica ninguna regla ni peso: solo informa.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const cfg = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const asJson = process.argv.includes('--json');

// [id, plantilla]; {M} = fragmento afirmado. Todas mantienen la mención AFIRMADA.
const AFFIRMED = [
  ['otra-frase', 'Niega fiebre y tos. {M}.'],
  ['sin-coma-con', 'Sin fiebre, con {M}.'],
  ['no-pero', 'No fuma, pero presenta {M}.'],
  ['sin-punto-coma', 'Sin cambios recientes; {M}.'],
  ['descartada-otro', 'Descartada infección urinaria. En seguimiento por {M}.'],
  ['no-aprecian', 'No se aprecian complicaciones agudas. Antecedente conocido: {M}.'],
  ['sin-actualmente', 'Sin ingresos previos, actualmente {M}.'],
  ['despues', '{M}. No refiere fiebre ni tos.'],
  ['dos-puntos', 'No hay dudas diagnósticas: {M}.'],
  ['sin-ni-coma', 'Paciente sin fiebre ni tos, presenta {M}.'],
  ['sin-bajo', 'Sin alergias conocidas, bajo tratamiento por {M}.'],
  ['no-obstante', 'No se han registrado eventos adversos; no obstante, {M}.']
];
const TRUE_NEG = ['No presenta {M}.', 'Niega {M}.', 'Sin {M}.'];

const out = [];
for (const t of cfg) {
  const core = await import(pathToFileURL(t.core).href);
  const ad = (await import(pathToFileURL(t.adapter).href))[t.adapterExport || 'adapter'];
  const goldMod = await import(pathToFileURL(t.gold).href);
  const GOLD = goldMod[t.goldExport || 'GOLD'];
  const ref = goldMod.REFERENCE_DATE || '2026-12-21';
  const run = txt => core.extract(txt, ad, { referenceDate: ref, ...(t.extra || {}) });
  // 1) cosecha: propuestas firmes no negadas con valor
  const seen = new Map();
  for (const c of GOLD) {
    let r; try { r = run(c.text); } catch { continue; }
    for (const [vid, v] of Object.entries(r.variables)) for (const p of v.proposals || []) {
      if (p.excluded || p.review || p.value == null || p.negation?.status !== 'none' || !p.evidence?.matched) continue;
      const k = `${vid}|${p.rule}`;
      const m = p.evidence.matched.trim();
      if (m.length < 3 || m.length > 60) continue;
      const e = seen.get(k) || { variable: vid, rule: p.rule, whenNegatedExplicit: (ad.variables.find(x => x.id === vid)?.rules || []).find(x => x.id === p.rule)?.whenNegated ?? null, samples: [] };
      if (e.samples.length < 2 && !e.samples.some(s => s.m === m)) e.samples.push({ m, value: p.value });
      seen.set(k, e);
    }
  }
  // 2) pruebas
  const rules = [];
  for (const e of seen.values()) {
    const rec = { variable: e.variable, rule: e.rule, whenNegated: e.whenNegatedExplicit, flips: [], lost: [], trueNeg: new Set() };
    for (const s of e.samples) {
      // Control sin negación: lo que el extractor hace con el fragmento aislado. Se compara cada prueba con el control (no con el valor
      // cosechado en su contexto original, que puede depender de frases vecinas).
      const ctrl = run(`${s.m}.`).variables[e.variable];
      const sig = r => (r ? `${r.status}|${r.value ?? ''}` : 'none');
      for (const [tid, tpl] of AFFIRMED) {
        const r = run(tpl.replace('{M}', s.m)).variables[e.variable];
        const firm = r && r.status === 'green' && r.value != null;
        if (sig(r) === sig(ctrl)) continue;
        if (firm) rec.flips.push({ t: tid, m: s.m, got: r.value, want: ctrl && ctrl.status === 'green' ? ctrl.value : `(control ${ctrl?.status ?? 'sin propuesta'})` });
        else rec.lost.push({ t: tid, m: s.m, status: r ? r.status : 'none' });
      }
      for (const tpl of TRUE_NEG) {
        const r = run(tpl.replace('{M}', s.m)).variables[e.variable];
        rec.trueNeg.add(!r ? 'sin propuesta' : r.status === 'green' ? `firme:${r.value}` : r.status === 'amber' ? 'revisión' : r.status);
      }
    }
    rec.trueNeg = [...rec.trueNeg];
    rules.push(rec);
  }
  out.push({ tool: t.name, rulesTested: rules.length, flips: rules.reduce((a, r) => a + r.flips.length, 0), lost: rules.reduce((a, r) => a + r.lost.length, 0), rules });
}

if (asJson) { process.stdout.write(JSON.stringify(out, null, 1)); process.exit(0); }
for (const r of out) {
  process.stdout.write(`\n## ${r.tool}: ${r.rulesTested} reglas con muestra · vuelcos firmes: ${r.flips} · pérdidas/degradaciones: ${r.lost}\n`);
  for (const x of r.rules.filter(x => x.flips.length)) process.stdout.write(`  VUELCO ${x.variable}/${x.rule} (whenNegated=${x.whenNegated}) → ${x.flips.slice(0, 3).map(f => `[${f.t}] «${f.m}» ${f.want}→${f.got}`).join('; ')}${x.flips.length > 3 ? ` (+${x.flips.length - 3})` : ''}\n`);
}
