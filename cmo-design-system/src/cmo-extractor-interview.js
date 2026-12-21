/*!
 * CMO Clinical Extractor — entrevista farmacéutica y análisis de incertidumbre (v1.0.0).
 * Sin dependencias, red ni DOM. Reglas locales y plantillas aportadas por cada adaptador: NO se inventan preguntas
 * ni se sustituye un cuestionario validado (si una variable se mide con un instrumento, se indica el instrumento).
 * El cálculo de puntuación y nivel lo hace SIEMPRE el motor original de la herramienta (función `evaluate` del adaptador).
 */

export const INTERVIEW_CATEGORIES = Object.freeze({
  adherence: { rank: 1, label: 'Adherencia' },
  healthLiteracy: { rank: 2, label: 'Alfabetización en salud' },
  socialSupport: { rank: 3, label: 'Apoyo social' },
  function: { rank: 4, label: 'Capacidad funcional' },
  autonomy: { rank: 5, label: 'Autonomía' },
  preferencesBarriers: { rank: 6, label: 'Preferencias y barreras' },
  clinical: { rank: 7, label: 'Datos clínicos no registrados' },
  other: { rank: 8, label: 'Otras' }
});

/**
 * Preguntas para completar la estratificación. Orden documentado:
 *   1) variables que pueden modificar el nivel de prioridad (si se aporta `uncertainty`),
 *   2) categoría (adherencia → alfabetización → apoyo social → capacidad funcional → autonomía → preferencias y barreras → clínicas),
 *   3) no disponibles en la historia (gris) antes que las que solo requieren confirmación (ámbar),
 *   4) orden del modelo.
 * Se omiten las variables ya verdes (basta la confirmación profesional) y las rojas se tratan como «aclarar contradicción».
 */
export function buildInterview(result, adapter, { uncertainty = null, confirmedIds = [] } = {}) {
  const confirmed = new Set(confirmedIds); const decisive = new Set(uncertainty?.decisive || []); const items = [];
  adapter.variables.forEach((v, order) => {
    const r = result.variables[v.id]; if (!r || confirmed.has(v.id)) return;
    if (r.status === 'green' && v.resolution !== 'manual' && v.resolution !== 'not-evaluable') return;
    const spec = v.interview; if (!spec && v.resolution !== 'manual' && v.resolution !== 'not-evaluable') return;
    const cat = spec?.category && INTERVIEW_CATEGORIES[spec.category] ? spec.category : 'other';
    const kind = r.status === 'red' ? 'aclarar-contradiccion' : r.status === 'amber' ? 'confirmar' : 'preguntar';
    const item = { variableId: v.id, label: v.label, category: cat, categoryLabel: INTERVIEW_CATEGORIES[cat].label, kind, status: r.status,
      instrument: spec?.instrument || null, text: spec?.instrument && !spec?.question ? `Aplicar ${spec.instrument}.` : (spec?.question || null),
      confirmText: kind === 'confirmar' ? (spec?.confirm || `Confirme con el paciente: ${v.label}.`) : null,
      why: spec?.why || null, canChangePriority: decisive.has(v.id), order };
    if (kind === 'aclarar-contradiccion') item.text = `La historia es contradictoria en «${v.label}»: aclare con el paciente o con otra fuente.`;
    if (!item.text && !item.confirmText) item.text = `Valorar con el paciente: ${v.label}.`;
    items.push(item);
  });
  items.sort((a, b) => (b.canChangePriority - a.canChangePriority) || (INTERVIEW_CATEGORIES[a.category].rank - INTERVIEW_CATEGORIES[b.category].rank) || ((a.status === 'grey' ? 0 : 1) - (b.status === 'grey' ? 0 : 1)) || (a.order - b.order));
  return { items, note: uncertainty && !uncertainty.reliable ? 'No se pudo calcular qué variables pueden modificar el nivel; el orden no incluye ese criterio.' : null };
}

/**
 * Análisis de incertidumbre con el algoritmo ORIGINAL de la herramienta.
 * adapter.uncertainty = {
 *   domain: { variableId: [valores posibles según el formulario de la herramienta] },   // finito, tomado del modelo
 *   evaluate(values) → { score:number, level:string|number, automatic?:boolean }          // envuelve el motor original
 *   constraints?(values) → boolean            // incompatibilidades entre respuestas (false = combinación imposible)
 *   levelOrder?: [...]                        // orden de niveles (para informar)
 *   maxCombinations?: number                  // 200000 por defecto
 * }
 * confirmed: { variableId: valor } confirmados por el profesional. Lo no confirmado es «pendiente».
 * Resultado: puntuación mínima/máxima compatibles, niveles posibles, variables pendientes decisivas.
 * Si el espacio es demasiado grande o falta información, devuelve reliable:false (no se presenta como definitivo).
 */
export function analyzeUncertainty(adapter, confirmed) {
  const spec = adapter.uncertainty; const out = { reliable: false, definitive: false, pending: [], min: null, max: null, levels: [], decisive: [], combinations: 0, reason: null };
  if (!spec || typeof spec.evaluate !== 'function' || !spec.domain) { out.reason = 'El adaptador no declara dominio y motor de evaluación: no puede calcularse de forma fiable.'; return out; }
  const ids = adapter.variables.map(v => v.id).filter(id => id in spec.domain);
  const missingDomain = adapter.variables.filter(v => !(v.id in spec.domain) && !(v.id in confirmed));
  if (missingDomain.length) { out.reason = `Sin dominio declarado para: ${missingDomain.map(v => v.id).join(', ')}. No puede calcularse de forma fiable.`; return out; }
  const pending = ids.filter(id => !(id in confirmed)); out.pending = pending;
  const cap = spec.maxCombinations || 200000;
  const size = pending.reduce((n, id) => n * Math.max(1, spec.domain[id].length), 1);
  if (size > cap) { out.reason = `Espacio de combinaciones demasiado grande (${size} > ${cap}) para enumerarlo con garantías.`; return out; }
  const base = { ...confirmed }; const levels = new Map(); let min = Infinity; let max = -Infinity; let n = 0;
  const memo = new Map(); const evalKey = []; // para decisividad
  const rec = (i, cur) => {
    if (i === pending.length) {
      if (spec.constraints && !spec.constraints(cur)) return;
      const r = spec.evaluate(cur); n++;
      const lv = String(r.level); levels.set(lv, (levels.get(lv) || 0) + 1);
      if (r.score < min) min = r.score; if (r.score > max) max = r.score;
      memo.set(JSON.stringify(pending.map(id => cur[id])), lv); return;
    }
    for (const val of spec.domain[pending[i]]) { cur[pending[i]] = val; rec(i + 1, cur); }
    delete cur[pending[i]];
  };
  rec(0, { ...base });
  void evalKey;
  if (!n) { out.reason = 'Ninguna combinación de pendientes es compatible con los datos confirmados (revise incompatibilidades).'; return out; }
  out.reliable = true; out.definitive = pending.length === 0; out.min = min; out.max = max; out.combinations = n;
  out.levels = [...levels.keys()].sort((a, b) => (spec.levelOrder ? spec.levelOrder.indexOf(a) - spec.levelOrder.indexOf(b) : a < b ? -1 : 1));
  out.levelCounts = Object.fromEntries(levels);
  // Variable decisiva: dos combinaciones que solo difieren en ella dan niveles distintos.
  if (pending.length && out.levels.length > 1) {
    const idx = new Map(pending.map((id, i) => [id, i]));
    for (const id of pending) {
      const i = idx.get(id); const groups = new Map();
      for (const [k, lv] of memo) { const arr = JSON.parse(k); arr.splice(i, 1); const gk = JSON.stringify(arr); (groups.get(gk) || groups.set(gk, new Set()).get(gk)).add(lv); }
      if ([...groups.values()].some(s => s.size > 1)) out.decisive.push(id);
    }
  }
  out.note = out.definitive ? 'Sin variables pendientes: el resultado puede tratarse como definitivo tras validación profesional.' : `Estratificación INCOMPLETA: ${pending.length} variable(s) pendiente(s). No presentar como definitiva.`;
  return out;
}
