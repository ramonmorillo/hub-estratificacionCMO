/*!
 * CMO Design System — Panel «Extracción asistida de información clínica» (v1.0.0)
 * Componente de interfaz común, sin dependencias, que usa el CMO Clinical Extractor sobre el ADAPTADOR de cada herramienta.
 * No contiene lógica clínica: no puntúa, no fija prioridades y no escribe en el formulario salvo cuando el profesional
 * confirma una propuesta (confirmar / corregir / rechazar / deshacer). Ninguna propuesta se incorpora sin su validación.
 * Privacidad: local; el texto pegado se borra al analizar y no se guarda; sin red, consola ni almacenamiento.
 * Todo el contenido dinámico se escapa (protección frente a inyección de HTML).
 *
 * mountExtractorPanel(root, {
 *   adapter, uncertaintyAdapter?,          // adaptador del núcleo; uncertaintyAdapter = withCase(motor original) o función que lo devuelve (opcional)
 *   applies?(id) → boolean (opcional; false = la variable no aplica al caso actual y no se muestra ni cuenta),
 *   optionsOf(id) → {type:'number',min,max,step?} | {type:'choice',options:[{value,label}]} | {type:'fixed'} (compuesta: requiere describe(id, valor); se incorpora tal cual) | null (no editable aquí),
 *   get(id) → valor actual del formulario ('' si no hay; en variables 'fixed', su descripción), set(id, valor) → {ok, message?}, clear(id),
 *   snapshot?(id) / restore?(id, instantánea) (opcionales; para deshacer variables compuestas),
 *   confirmed() → {id: valor} validados por el profesional (para la incertidumbre),
 *   referenceDate() → 'AAAA-MM-DD', extractOptions?(texto) → opciones extra para extract() (p. ej. contexto del caso), onText?(texto) (comprobación previa; el texto se borra justo después), dimensionLabels?, onProvenance?(id, registro|null), ask?(title, message, label) → Promise<boolean>,
 *   labels?: {title, intro}
 * }) → {reset(), destroy()}
 */
import { extract, buildInterview, analyzeUncertainty, escapeHtml, EXTRACTOR_VERSION, PRIVACY_NOTICE } from './cmo-clinical-extractor.js';
import { confirmDialog } from './cmo-flow.js';

export const PANEL_VERSION = '1.0.0';
const STATUS_TEXT = { green: 'Propuesta explícita', amber: 'Requiere revisión', red: 'Contradictorio: revisar', grey: 'Sin información en el texto' };
const ICON = { green: '✔', amber: '⚠', red: '✖', grey: '○' };

export function mountExtractorPanel(root, cfg) {
  const ask = cfg.ask || ((title, message, label) => confirmDialog({ title, message, confirmLabel: label, danger: true }));
  const L = Object.assign({ title: 'Extracción asistida de información clínica', intro: '' }, cfg.labels || {});
  let st = null; // { result, decisions: {id: 'confirmed'|'edited'|'rejected'}, prev: {id: valor previo} }
  const id0 = `cmo-xp-${Math.random().toString(36).slice(2, 8)}`;
  root.classList.add('cmo-xp');
  root.innerHTML = `<h3 class="cmo-xp__title">${escapeHtml(L.title)}</h3>
    <p class="cmo-xp__notice" role="note">${escapeHtml(PRIVACY_NOTICE)} Pegue únicamente texto <strong>seudonimizado</strong> (sin nombres, NHC, DNI, fechas completas, direcciones ni teléfonos). La herramienta ayuda a cumplimentar: <strong>no decide ni valida datos clínicos</strong>. Toda propuesta queda pendiente de su validación; la ausencia de información nunca se interpreta como «No». ${escapeHtml(L.intro)}</p>
    <label for="${id0}-t" class="cmo-xp__label">Texto clínico seudonimizado</label>
    <textarea id="${id0}-t" class="cmo-xp__text" rows="6" autocomplete="off" spellcheck="false"></textarea>
    <div class="cmo-xp__bar"><button type="button" class="cmo-btn" data-xp="analyze">Analizar localmente</button></div>
    <div class="cmo-xp__out" aria-live="polite"></div>`;
  const $ = s => root.querySelector(s); const out = $('.cmo-xp__out'); const text = $('.cmo-xp__text');
  const defs = new Map(cfg.adapter.variables.map(v => [v.id, v]));
  // Variables que no aplican al caso actual (p. ej. según la patología) no se muestran ni cuentan; se consulta en cada render. Sin cfg.applies, aplican todas.
  const applies = id => !cfg.applies || cfg.applies(id) !== false;
  const optionsOf = id => cfg.optionsOf(id) || null;
  const labelOf = (id, value) => { const o = optionsOf(id); if (!o) return String(value ?? ''); if (o.type === 'fixed') return value === '' || value == null ? '' : cfg.describe(id, value); if (o.type === 'number') return value === '' ? '' : `${value}`; return o.options.find(x => String(x.value) === String(value))?.label || ''; };
  const isFixed = id => optionsOf(id)?.type === 'fixed';
  // Para variables compuestas (tipo 'fixed') la propuesta se muestra descrita y se incorpora tal cual (se corrige después en el formulario).
  const proposed = v => (v.status === 'green' && v.value !== null && v.value !== undefined ? (isFixed(v.id) ? cfg.describe(v.id, v.value) : String(v.value)) : '');

  function evidenceHtml(p) {
    if (!p?.evidence) return '<span class="cmo-xp__muted">—</span>';
    const f = p.evidence.text || '', m = p.evidence.matched || '', i = m ? f.indexOf(m) : -1;
    return i < 0 ? escapeHtml(f) : `${escapeHtml(f.slice(0, i))}<mark>${escapeHtml(m)}</mark>${escapeHtml(f.slice(i + m.length))}`;
  }
  function controlHtml(v, pre, disabled) {
    const o = optionsOf(v.id); if (!o) return '<span class="cmo-xp__muted">Se completa en la entrevista</span>';
    const dis = disabled ? ' disabled' : '';
    if (o.type === 'fixed') return `<span class="cmo-xp__fixed" data-xp-value="${escapeHtml(v.id)}">${escapeHtml(pre) || '<span class="cmo-xp__muted">Sin propuesta firme: complete en el formulario</span>'}</span>`;
    if (o.type === 'number') return `<input type="number" class="cmo-xp__ctl" data-xp-value="${escapeHtml(v.id)}" min="${o.min ?? ''}" max="${o.max ?? ''}" step="${o.step ?? 1}" value="${escapeHtml(pre)}" aria-label="Valor propuesto para ${escapeHtml(v.label)}"${dis}>`;
    return `<select class="cmo-xp__ctl" data-xp-value="${escapeHtml(v.id)}" aria-label="Respuesta para ${escapeHtml(v.label)}"${dis}><option value="">— Sin valor —</option>${o.options.map(x => `<option value="${escapeHtml(x.value)}"${String(x.value) === pre ? ' selected' : ''}>${escapeHtml(x.label)}</option>`).join('')}</select>`;
  }
  function rowHtml(v, interviewItem) {
    const dec = st.decisions[v.id], pre = dec ? '' : proposed(v), cur = cfg.get(v.id) ?? '';
    const p = v.proposals[0] || null, ex = v.excluded?.[0];
    const status = v.status, manual = v.resolution === 'manual' || v.resolution === 'not-evaluable';
    const ev = p ? evidenceHtml(p) : (ex ? `${evidenceHtml({ evidence: ex.evidence })}<small class="cmo-xp__muted"> (descartada: ${escapeHtml(ex.reason || 'no atribuible')})</small>` : '<span class="cmo-xp__muted">—</span>');
    const reason = p?.reason || ex?.reason || v.notes?.[0] || '';
    const q = interviewItem && status !== 'green' ? `<details class="cmo-xp__q"><summary>Pregunta sugerida</summary><p>${escapeHtml(interviewItem.kind === 'confirmar' && interviewItem.confirmText ? interviewItem.confirmText : interviewItem.text || '')}</p>${interviewItem.why ? `<small>${escapeHtml(interviewItem.why)}</small>` : ''}</details>` : '';
    const actions = dec
      ? `<span class="cmo-xp__decision cmo-xp__decision--${dec}">${dec === 'rejected' ? 'Descartada' : dec === 'edited' ? 'Confirmada (corregida)' : 'Confirmada'}</span> <button type="button" class="cmo-btn cmo-btn--secondary" data-xp-${dec === 'rejected' ? 'again' : 'revert'}="${escapeHtml(v.id)}">${dec === 'rejected' ? 'Revisar de nuevo' : 'Deshacer'}</button>`
      : (optionsOf(v.id) ? `<button type="button" class="cmo-btn" data-xp-accept="${escapeHtml(v.id)}" aria-label="Aceptar ${escapeHtml(v.label)}">Aceptar</button><button type="button" class="cmo-btn cmo-btn--secondary" data-xp-reject="${escapeHtml(v.id)}" aria-label="Rechazar ${escapeHtml(v.label)}">Rechazar</button>` : '');
    return `<tr class="cmo-xp__row cmo-xp__row--${status}${dec ? ' is-decided' : ''}" data-xp-row="${escapeHtml(v.id)}">
      <th scope="row" data-label="Variable">${escapeHtml(v.label)}${cur !== '' ? `<small class="cmo-xp__muted">En formulario: ${escapeHtml(isFixed(v.id) ? cur : (labelOf(v.id, cur) || cur))}</small>` : ''}${manual ? '<small class="cmo-xp__muted">Variable de valoración profesional / entrevista</small>' : ''}</th>
      <td data-label="Respuesta sugerida">${controlHtml(v, pre, !!dec)}</td>
      <td data-label="Evidencia textual" class="cmo-xp__ev">${ev}</td>
      <td data-label="Estado"><span class="cmo-xp__badge cmo-xp__badge--${status}"><span aria-hidden="true">${ICON[status]}</span> ${status === 'grey' && ex ? 'Mención no atribuible al paciente (familiar u otro contexto)' : STATUS_TEXT[status]}</span><small class="cmo-xp__muted">${escapeHtml(reason)}</small>${q}</td>
      <td data-label="Acción" class="cmo-xp__act">${actions}<span class="cmo-xp__msg" role="status"></span></td></tr>`;
  }
  function counts() {
    const vs = Object.values(st.result.variables).filter(v => applies(v.id)), d = st.decisions;
    return {
      confirmed: vs.filter(v => ['confirmed', 'edited'].includes(d[v.id])).length, rejected: vs.filter(v => d[v.id] === 'rejected').length,
      pending: vs.filter(v => !d[v.id] && v.status !== 'grey').length, none: vs.filter(v => !d[v.id] && v.status === 'grey').length,
      firm: vs.filter(v => v.status === 'green').length, review: vs.filter(v => v.status === 'amber' || v.status === 'red').length, total: vs.length, identified: vs.filter(v => v.status !== 'grey').length
    };
  }
  function uncertaintyHtml() {
    const ua = typeof cfg.uncertaintyAdapter === 'function' ? cfg.uncertaintyAdapter() : cfg.uncertaintyAdapter;
    if (!ua) return '';
    let u; try { u = analyzeUncertainty(ua, cfg.confirmed()); } catch { return ''; }
    if (!u.reliable) return `<p class="cmo-xp__help"><strong>Efecto de lo pendiente sobre el nivel:</strong> no calculable de forma fiable todavía (demasiadas variables pendientes o información incompleta). Confirme más variables para obtenerlo.</p>`;
    const name = id => defs.get(id)?.label || id;
    return `<p class="cmo-xp__help"><strong>Efecto de lo pendiente sobre el nivel (algoritmo original):</strong> ${u.pending.length ? `${u.pending.length} variable(s) pendiente(s); niveles posibles: ${escapeHtml(u.levels.join(', '))}${u.decisive?.length ? `. Pueden modificar el nivel: ${escapeHtml(u.decisive.map(name).join(', '))}` : ''}` : 'sin variables pendientes'}. <small>No es una estratificación definitiva.</small></p>`;
  }
  function interviewItems() {
    const done = Object.keys(st.decisions).filter(id => st.decisions[id] !== 'rejected');
    return buildInterview(st.result, cfg.adapter, { confirmedIds: done }).items.filter(i => applies(i.variableId));
  }
  function render(focusId) {
    const c = counts(), items = interviewItems(), byVar = Object.fromEntries(items.map(i => [i.variableId, i]));
    const dims = [...new Set(cfg.adapter.variables.filter(v => applies(v.id)).map(v => v.dimension || 'other'))];
    const dimLabel = d => cfg.dimensionLabels?.[d] || d.charAt(0).toUpperCase() + d.slice(1);
    const tables = dims.map(d => `<div class="cmo-xp__wrap"><table class="cmo-xp__table"><caption>${escapeHtml(dimLabel(d))}</caption><thead><tr><th scope="col">Variable</th><th scope="col">Respuesta sugerida</th><th scope="col">Evidencia textual</th><th scope="col">Estado y advertencias</th><th scope="col">Acción</th></tr></thead><tbody>${cfg.adapter.variables.filter(v => applies(v.id) && (v.dimension || 'other') === d).map(v => rowHtml(st.result.variables[v.id], byVar[v.id])).join('')}</tbody></table></div>`).join('');
    const iv = items.slice(0, 12);
    out.innerHTML = `<div class="cmo-xp__summary"><div><strong>Información identificada en ${c.identified} de ${c.total} variables</strong>: ${c.firm} propuestas explícitas y ${c.review} que requieren revisión; ${c.total - c.identified} sin información (permanecen pendientes).<br><small>Estas cifras describen lo encontrado en el texto, no la exactitud clínica. El texto pegado se ha borrado. Motor: CMO Clinical Extractor ${escapeHtml(EXTRACTOR_VERSION)}.</small></div>
      <div class="cmo-xp__counters"><span>Confirmadas <b>${c.confirmed}</b></span><span>Pendientes de revisión <b>${c.pending}</b></span><span>Descartadas <b>${c.rejected}</b></span><span>Sin información <b>${c.none}</b></span></div>
      ${uncertaintyHtml()}
      ${iv.length ? `<details class="cmo-xp__iv"><summary>Entrevista farmacéutica sugerida (${iv.length}${items.length > 12 ? '+' : ''})</summary><ol>${iv.map(i => `<li><strong>${escapeHtml(i.label)}</strong> <small>(${escapeHtml(i.categoryLabel)})</small>: ${escapeHtml(i.kind === 'confirmar' && i.confirmText ? i.confirmText : i.text || '')}</li>`).join('')}</ol><p class="cmo-xp__help">Preguntas generadas por reglas locales a partir de lo que falta o es dudoso; no sustituyen la valoración del profesional.</p></details>` : ''}
      <p><button type="button" class="cmo-btn cmo-btn--secondary" data-xp="clear">Limpiar análisis (no modifica el formulario)</button></p></div>
      ${tables}
      <div class="cmo-xp__bulk"><label class="cmo-xp__check"><input type="checkbox" data-xp="bulkbox"> He revisado la evidencia de las propuestas explícitas</label> <button type="button" class="cmo-btn" data-xp="bulk" disabled>Confirmar propuestas explícitas revisadas</button><p class="cmo-xp__help">Solo incorpora propuestas explícitas sin modificar y sin conflicto con datos ya registrados. Las dudosas, contradictorias, no atribuibles, manuales o sin información nunca se incorporan automáticamente.</p></div>`;
    refreshBulk();
    if (focusId) out.querySelector(`[data-xp-row="${CSS.escape(focusId)}"] select, [data-xp-row="${CSS.escape(focusId)}"] input, [data-xp-row="${CSS.escape(focusId)}"] button`)?.focus();
    // Si la fila decidida quedó en un bloque plegado (no enfocable), el foco no debe caer al <body>: pasa a la siguiente fila pendiente o al resumen.
    if (focusId && !root.contains(document.activeElement)) {
      const next = out.querySelector('.cmo-xp__row:not([hidden]) [data-xp-accept]') || out.querySelector('.cmo-xp__summary');
      if (next) { if (!next.matches('button, select, input')) next.setAttribute('tabindex', '-1'); next.focus(); }
    }
  }
  const rowControl = id => out.querySelector(`[data-xp-value="${CSS.escape(id)}"]`);
  const bulkEligible = () => Object.values(st.result.variables).filter(v => applies(v.id)).filter(v => {
    const sel = rowControl(v.id), cur = cfg.get(v.id) ?? '';
    const val = isFixed(v.id) ? (sel?.textContent ?? '') : sel?.value;
    return v.status === 'green' && v.batchConfirmable && !st.decisions[v.id] && sel && String(val) === proposed(v) && (cur === '' || String(cur) === proposed(v));
  });
  function refreshBulk() {
    const box = out.querySelector('[data-xp="bulkbox"]'), btn = out.querySelector('[data-xp="bulk"]'); if (!box || !btn) return;
    const n = bulkEligible().length; btn.disabled = !box.checked || !n; btn.textContent = `Confirmar ${n} propuesta${n === 1 ? '' : 's'} explícita${n === 1 ? '' : 's'} revisada${n === 1 ? '' : 's'}`;
  }
  const rowMsg = (id, m) => { const el = out.querySelector(`[data-xp-row="${CSS.escape(id)}"] .cmo-xp__msg`); if (el) el.textContent = m; };

  /** Incorpora la decisión del profesional; nunca sobrescribe un dato existente sin confirmación explícita. */
  async function accept(id, bulk) {
    const v = st.result.variables[id], sel = rowControl(id), fixed = isFixed(id), value = fixed ? (v.status === 'green' && v.value != null ? v.value : '') : (sel?.value ?? '');
    if (value === '') { rowMsg(id, 'Seleccione o escriba una respuesta, o rechace la fila.'); sel?.focus(); return false; }
    const cur = cfg.get(id) ?? '';
    if (cur !== '' && String(cur) !== String(fixed ? cfg.describe(id, value) : value)) {
      if (bulk) return false;
      if (!await ask('Sustituir dato', `${v.label}: el formulario ya tiene «${fixed ? cur : (labelOf(id, cur) || cur)}». ¿Sustituirlo por «${labelOf(id, value) || value}»?`, 'Sustituir')) return false;
    }
    st.prev[id] = cfg.snapshot ? cfg.snapshot(id) : cur;
    const r = cfg.set(id, value); if (!r || !r.ok) { rowMsg(id, r?.message || 'No se ha podido incorporar el valor.'); return false; }
    const decision = v.status === 'green' && (fixed || String(value) === proposed(v)) ? 'confirmed' : 'edited';
    st.decisions[id] = decision;
    cfg.onProvenance?.(id, { source: 'extractor', engine: `CMO Clinical Extractor ${EXTRACTOR_VERSION}`, decision, rule: v.proposals[0]?.rule || '' });
    if (!bulk) render(id);
    return true;
  }
  function revert(id) {
    const prev = st.prev[id] ?? ''; if (cfg.restore) cfg.restore(id, prev); else if (prev === '') cfg.clear(id); else cfg.set(id, prev);
    delete st.decisions[id]; cfg.onProvenance?.(id, null); render(id);
  }

  root.addEventListener('click', async e => {
    const b = e.target.closest('button[data-xp], button[data-xp-accept], button[data-xp-reject], button[data-xp-revert], button[data-xp-again]'); if (!b || !root.contains(b)) return;
    const d = b.dataset;
    if (d.xp === 'analyze') {
      const t = text.value; if (!t.trim()) { text.focus(); return; }
      cfg.onText?.(t); // comprobaciones propias de la herramienta (p. ej. identificadores) ANTES de borrar el texto
      const result = extract(t, cfg.adapter, { referenceDate: cfg.referenceDate(), ...(cfg.extractOptions ? cfg.extractOptions(t) : {}) });
      text.value = ''; st = { result, decisions: {}, prev: {} }; render();
    } else if (d.xp === 'clear') {
      if (!await ask('Limpiar análisis', 'Se descartarán las propuestas y decisiones de esta revisión. Los datos ya incorporados al formulario NO se modifican.', 'Limpiar')) return;
      reset();
    } else if (d.xp === 'bulk') {
      const list = bulkEligible(); const box = out.querySelector('[data-xp="bulkbox"]'); if (!box.checked || !list.length) return;
      for (const v of list) await accept(v.id, true); render();
    } else if (d.xpAccept) accept(d.xpAccept, false);
    else if (d.xpReject) { st.decisions[d.xpReject] = 'rejected'; render(d.xpReject); }
    else if (d.xpAgain) { delete st.decisions[d.xpAgain]; render(d.xpAgain); }
    else if (d.xpRevert) revert(d.xpRevert);
  });
  root.addEventListener('change', e => { if (e.target.matches('[data-xp="bulkbox"], [data-xp-value]')) refreshBulk(); });
  root.addEventListener('input', e => { if (e.target.matches('[data-xp-value]')) refreshBulk(); });

  function reset() { st = null; out.innerHTML = ''; text.value = ''; }
  return { reset, destroy() { root.innerHTML = ''; root.classList.remove('cmo-xp'); } };
}
