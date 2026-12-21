/*!
 * CMO Clinical Extractor — núcleo lingüístico (v1.0.0). Navegador y Node; sin dependencias, red, DOM ni almacenamiento.
 * Determinista y local. NO decide: propone, con evidencia literal y posición. Sin lógica clínica de ningún modelo.
 *
 * Posiciones: todas las posiciones (`start`, `end`) se refieren al texto de entrada normalizado a NFC (`doc.raw`).
 * Privacidad: este módulo no escribe en consola, almacenamiento, URL ni red; no conserva el texto fuera del objeto devuelto.
 */
import {
  NEG_PRE, NEG_POST, NO_INFO, NEG_TERMINATOR, AFFIRM_RESTART, UNCERTAIN, HISTORICAL, RESOLVED, SUSPENDED, PLANNED,
  FAMILY_TERMS, SECTION_HEADINGS, NUM_WORDS, NUM_PATTERN, MONTHS, NON_TERMINAL_ABBR, LEXICON_VERSION
} from './cmo-extractor-lexicon.js';

export const CORE_VERSION = '1.0.0';
export { LEXICON_VERSION };

// ───────────────────────── Estados visuales (siempre con texto e icono) ─────────────────────────
export const STATUS = Object.freeze({
  green: { id: 'green', label: 'Verde', icon: '✔', meaning: 'Evidencia explícita y consistente' },
  amber: { id: 'amber', label: 'Ámbar', icon: '⚠', meaning: 'Información probable que requiere revisión' },
  red: { id: 'red', label: 'Rojo', icon: '✖', meaning: 'Información contradictoria o incompatible' },
  grey: { id: 'grey', label: 'Gris', icon: '○', meaning: 'Información no encontrada' }
});

/**
 * Criterios de confianza REPRODUCIBLES (sin porcentajes). Cada propuesta lleva los códigos que cumple.
 * Nivel «explicit»: E1|E2|E3 y ninguno de F1|D1|X1. Nivel «derived»: D1 sin F1. Nivel «hint»: resto.
 */
export const CONFIDENCE_CRITERIA = Object.freeze({
  E1: 'Término canónico literal en el texto',
  E2: 'Abreviatura o variante registrada en el léxico',
  E3: 'Valor numérico con unidad explícita',
  D1: 'Derivada mediante una regla documentada (recuento, umbral, combinación)',
  F1: 'Término reconstruido tras corregir un error tipográfico',
  T0: 'Temporalidad determinada por una marca explícita',
  T1: 'Temporalidad supuesta (sin marca): se asume situación actual',
  X1: 'Vigencia o fecha indeterminada en una variable con ventana temporal'
});

// ───────────────────────── Normalización con posiciones ─────────────────────────
const FOLD = { 'µ': 'u', 'μ': 'u', '–': '-', '—': '-', '−': '-', '’': "'", '‘': "'", '“': '"', '”': '"', '×': 'x', 'º': 'o', 'ª': 'a', '\u00a0': ' ', '\u200b': ' ', '\t': ' ', '\r': ' ' };

/** Minúsculas, sin tildes, «ñ»→«n», espacios y puntuación tipográfica unificados. Conserva la longitud exacta. */
export function foldText(raw) {
  let out = '';
  for (let i = 0; i < raw.length; i++) {
    const c = raw[i];
    if (FOLD[c] !== undefined) { out += FOLD[c]; continue; }
    const code = c.charCodeAt(0);
    if (code < 32 && c !== '\n') { out += ' '; continue; }
    if (code < 128) { out += c.toLowerCase(); continue; }
    if (code >= 0xd800 && code <= 0xdfff) { out += ' '; continue; }
    const d = c.normalize('NFD')[0];
    out += /[a-zA-Z]/.test(d) ? d.toLowerCase() : c.toLowerCase();
  }
  return out;
}

/** Distancia de Damerau-Levenshtein restringida con corte anticipado (devuelve max+1 si la supera). */
export function editDistance(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev2 = null; let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]; let min = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (prev2 && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1);
      cur.push(v); if (v < min) min = v;
    }
    if (min > max) return max + 1;
    prev2 = prev; prev = cur;
  }
  return prev[b.length];
}

/**
 * Reconstruye términos del vocabulario con errores tipográficos (una transposición/inserción/omisión/sustitución;
 * dos en palabras ≥ 11 letras). Solo corrige si el candidato es ÚNICO, comparte la primera letra y la palabra
 * no es ya del vocabulario. Cada corrección queda registrada (las propuestas posteriores se marcan F1 → ámbar).
 */
// Una diferencia solo en la terminación flexiva o derivativa (plural, género, participio…) NO es una errata: no se «repara».
const INFLECTION = new Set(['', 's', 'es', 'a', 'as', 'o', 'os', 'e', 'ado', 'ada', 'ados', 'adas', 'ido', 'ida', 'idos', 'idas', 'ar', 'er', 'ir', 'an', 'en', 'ando', 'iendo', 'cion', 'ciones', 'sion', 'siones', 'ico', 'ica', 'icos', 'icas', 'al', 'ales', 'ante', 'antes', 'ente', 'entes', 'dad', 'dades', 'ista', 'istas', 'oso', 'osa', 'ivo', 'iva', 'mente']);
function isInflection(w, v) { let p = 0; while (p < w.length && p < v.length && w[p] === v[p]) p++; return INFLECTION.has(w.slice(p)) && INFLECTION.has(v.slice(p)); }
function repairTypos(f, vocabulary) {
  const vocab = [...vocabulary].filter(w => w.length >= 7);
  if (!vocab.length) return { t: f, map: null, repairs: [] };
  const known = new Set(vocabulary);
  let t = ''; const map = []; const repairs = []; let last = 0;
  for (const m of f.matchAll(/[a-z]{6,}/g)) {
    const w = m[0]; if (known.has(w)) continue;
    const max = w.length >= 11 ? 2 : 1;
    let best = null; let tie = false;
    for (const v of vocab) {
      if (v[0] !== w[0] || isInflection(w, v)) continue;
      const d = editDistance(w, v, max);
      if (d <= max) { if (best && best.d === d && best.v !== v) tie = true; if (!best || d < best.d) { best = { v, d }; tie = false; } }
    }
    if (!best || tie) continue;
    for (let k = last; k < m.index; k++) { t += f[k]; map.push(k); }
    for (let j = 0; j < best.v.length; j++) { t += best.v[j]; map.push(m.index + Math.min(j, w.length - 1)); }
    repairs.push({ from: w, to: best.v, rawStart: m.index, rawEnd: m.index + w.length });
    last = m.index + w.length;
  }
  if (!repairs.length) return { t: f, map: null, repairs };
  for (let k = last; k < f.length; k++) { t += f[k]; map.push(k); }
  return { t, map, repairs };
}

// ───────────────────────── Documento: normalización + segmentación + apartados ─────────────────────────
/**
 * prepare(raw, {vocabulary}) → doc
 * doc = { raw, t, sentences[], repairs[], toRaw(s,e), sentenceAt(i), rawChar(i), length }
 */
export function prepare(rawInput, { vocabulary = [] } = {}) {
  const raw = String(rawInput ?? '').normalize('NFC');
  const f = foldText(raw);
  const { t, map, repairs } = repairTypos(f, new Set(vocabulary));
  const rawIdx = i => (map ? map[Math.min(i, map.length - 1)] : i);
  const doc = {
    raw, t, repairs, length: raw.length,
    toRaw(s, e) { const a = map ? map[Math.min(s, map.length - 1)] : s; const b = map ? (map[Math.max(e - 1, 0)] ?? raw.length - 1) + 1 : e; return [a, Math.max(b, a)]; },
    rawChar: i => raw[rawIdx(i)] ?? ''
  };
  doc.sentences = segment(doc);
  doc.sentenceAt = i => { const S = doc.sentences; let lo = 0; let hi = S.length - 1; let best = S[0];
    while (lo <= hi) { const mid = (lo + hi) >> 1; if (S[mid].start <= i) { best = S[mid]; lo = mid + 1; } else hi = mid - 1; }
    return best; };
  return doc;
}

function isTerminalDot(doc, i) {
  const t = doc.t; const prev = t[i - 1] ?? ''; const next = t[i + 1] ?? '';
  if (/\d/.test(prev) && /\d/.test(next)) return false;                    // 1.5  12.03.2026
  if (next && /[a-z0-9]/.test(next)) return false;                         // h.t.a  tto.con
  let j = i - 1; while (j >= 0 && /[a-z]/.test(t[j])) j--;
  const word = t.slice(j + 1, i);
  if (word.length === 1 && t[j] === '.') return false;                     // p.a.  h.t.a.
  if (NON_TERMINAL_ABBR.has(word)) return false;
  let k = i + 1; while (k < t.length && t[k] === ' ') k++;
  if (k >= t.length) return true;
  const nx = doc.rawChar(k);
  if (/[a-z]/.test(nx) && nx === nx.toLowerCase() && !/[A-ZÁÉÍÓÚÑ]/.test(nx)) return false; // continúa en minúscula: «tto. con …»
  if (/^\d+$/.test(word) && (i - word.length === 0 || t[i - word.length - 1] === '\n')) return false;      // «1. Metformina»
  return true;
}

function matchHeading(candidate) {
  const c = candidate.trim().replace(/\.+$/, '').replace(/\s+/g, ' ');
  if (c.length < 2 || c.length > 44) return null;
  for (const [id, re] of SECTION_HEADINGS) if (re.test(c)) return id;
  return null;
}

// Apartados cuyo contenido, escrito en línea («AF: madre con HTA»), termina con la línea: evita atribuir el resto del informe.
const NARROW_SECTIONS = new Set(['family', 'allergy']);

function segment(doc) {
  const t = doc.t; const out = []; let section = null; let narrow = false; let start = 0;
  const flush = (s, e) => {
    let a = s; while (a < e && t[a] === ' ') a++;
    let b = e; while (b > a && t[b - 1] === ' ') b--;
    if (a >= b) return;
    const head = /^([a-z][a-z .\/-]{1,44}?)\s*:/.exec(t.slice(a, b));
    if (head) { const id = matchHeading(head[1]); if (id) { section = id; a += head[0].length; while (a < b && t[a] === ' ') a++; narrow = NARROW_SECTIONS.has(id) && a < b; } }
    else { const id = matchHeading(t.slice(a, b)); if (id) { section = id; narrow = false; return; } }
    if (a >= b) return;
    out.push({ id: out.length, start: a, end: b, section });
  };
  const blankAhead = i => { let k = i + 1; while (k < t.length && t[k] === ' ') k++; return t[k] === '\n' || k >= t.length; };
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (c === '\n') { flush(start, i); start = i + 1; if (narrow || blankAhead(i)) { section = null; narrow = false; } }
    else if (c === ';') { flush(start, i); start = i + 1; }
    else if (c === '.' && isTerminalDot(doc, i)) { flush(start, i + 1); start = i + 1; }
    else if (c === '?' || c === '!') { flush(start, i + 1); start = i + 1; }
  }
  flush(start, t.length);
  return out;
}

// ───────────────────────── Números y fechas ─────────────────────────
export function toNumber(s) {
  if (s === undefined || s === null) return null; const k = String(s).trim().toLowerCase();
  if (k in NUM_WORDS) return NUM_WORDS[k];
  const n = Number(k.replace(',', '.')); return Number.isFinite(n) ? n : null;
}

// Meses exactos por unidad (evita 2 años = 23,998 meses).
const MONTHS_PER = { dia: 1 / 30.44, dias: 1 / 30.44, semana: 7 / 30.44, semanas: 7 / 30.44, mes: 1, meses: 1, ano: 12, anos: 12 };

/** Fechas absolutas y relativas de una cadena. Devuelve [{raw,start,end,kind,precision,iso?,daysAgo?,months?}] */
export function parseDates(s) {
  const out = []; const taken = [];
  const add = d => { if (!taken.some(([a, b]) => d.start < b && d.end > a)) { taken.push([d.start, d.end]); out.push(d); } };
  for (const m of s.matchAll(/\b(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4}|\d{2})\b/g)) {
    let [d, mo, y] = [Number(m[1]), Number(m[2]), Number(m[3])]; if (y < 100) y += y > 50 ? 1900 : 2000;
    if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) add({ raw: m[0], start: m.index, end: m.index + m[0].length, kind: 'absolute', precision: 'day', iso: iso(y, mo, d) });
  }
  const monthNames = Object.keys(MONTHS).sort((a, b) => b.length - a.length).join('|');
  for (const m of s.matchAll(new RegExp(`\\b(?:(\\d{1,2})\\s+de\\s+)?(${monthNames})\\.?\\s*(?:de\\s+|del\\s+|[-\\/]\\s*)?(\\d{4})\\b`, 'g'))) {
    add({ raw: m[0], start: m.index, end: m.index + m[0].length, kind: 'absolute', precision: m[1] ? 'day' : 'month', iso: iso(Number(m[3]), MONTHS[m[2]], m[1] ? Number(m[1]) : 1) });
  }
  for (const m of s.matchAll(/\b(\d{1,2})\/(\d{4})\b/g)) { const mo = Number(m[1]); if (mo >= 1 && mo <= 12) add({ raw: m[0], start: m.index, end: m.index + m[0].length, kind: 'absolute', precision: 'month', iso: iso(Number(m[2]), mo, 1) }); }
  for (const m of s.matchAll(new RegExp(`\\bhace\\s+${NUM_PATTERN}\\s+(dias?|semanas?|meses|mes|anos?)\\b`, 'g'))) {
    const n = toNumber(m[1]); if (n === null) continue;
    add({ raw: m[0], start: m.index, end: m.index + m[0].length, kind: 'relative', precision: 'relative', months: n * MONTHS_PER[m[2]], daysAgo: n * MONTHS_PER[m[2]] * 30.44 });
  }
  for (const m of s.matchAll(/\b(?:en\s+el\s+|durante\s+el\s+|este\s+)?ultim[oa]s?\s+(ano|semestre|trimestre|mes)\b|\bultimos\s+(\d+|seis|doce|tres)\s+(meses|anos)\b|\bdurante\s+el\s+ano\b|\beste\s+ano\b|\bel\s+ano\s+pasado\b/g)) {
    let months = 12; if (m[2]) { const n = toNumber(m[2]); months = m[3] === 'anos' ? n * 12 : n; } else if (/semestre/.test(m[0])) months = 6; else if (/trimestre/.test(m[0])) months = 3; else if (/ultimo mes|ultimo\s+mes/.test(m[0])) months = 1;
    add({ raw: m[0], start: m.index, end: m.index + m[0].length, kind: 'relative-window', precision: 'relative', months, daysAgo: months * 30.44 });
  }
  for (const m of s.matchAll(/\b(?:en\s+|desde\s+|del\s+|de\s+)?((?:19|20)\d{2})\b(?![\/.,]\d)/g)) add({ raw: m[0], start: m.index, end: m.index + m[0].length, kind: 'absolute', precision: 'year', iso: iso(Number(m[1]), 1, 1) });
  return out.sort((a, b) => a.start - b.start);
}
function iso(y, m, d) { return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`; }
const isoToDays = s => { const [y, m, d] = s.split('-').map(Number); return Math.floor(Date.UTC(y, m - 1, d) / 86400000); };

/** Evalúa una fecha frente a una ventana en meses: 'in' | 'out' | 'unknown'. referenceDate: 'AAAA-MM-DD' aportada por el llamador. */
export function evalWindow(date, months, referenceDate) {
  if (!date) return 'unknown';
  if (date.kind === 'relative') return date.months <= months ? 'in' : 'out';
  if (date.kind === 'relative-window') return date.months <= months ? 'in' : 'unknown';
  if (date.iso && referenceDate && /^\d{4}-\d{2}-\d{2}$/.test(referenceDate)) {
    const ago = isoToDays(referenceDate) - isoToDays(date.iso);
    if (ago < 0) return 'unknown';
    const tol = date.precision === 'year' ? 365 : date.precision === 'month' ? 31 : 0;
    if (ago - tol > months * 30.44) return 'out';
    if (ago + tol <= months * 30.44) return 'in';
    return 'unknown';
  }
  return 'unknown';
}

// ───────────────────────── Contexto de una mención ─────────────────────────
function lastMatch(re, s) { let last = null; const g = new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g'); for (const m of s.matchAll(g)) last = m; return last; }

/** Trigger antepuesto cuyo alcance llega hasta la mención (enumeraciones incluidas), o null. */
function scopedBefore(re, pre) {
  const m = lastMatch(re, pre); if (!m) return null;
  const between = pre.slice(m.index + m[0].length);
  if (NEG_TERMINATOR.test(between) || AFFIRM_RESTART.test(between) || between.length > 140) return null;
  return m[0].trim();
}

/** Cue (suspendido, previsto…) justo a continuación de la mención y antes de otra mención o de un terminador. */
function cueAfter(re, post, limit = 70) {
  const seg = post.slice(0, limit); const m = re.exec(seg); if (!m) return null;
  const before = seg.slice(0, m.index);
  if (/[.;\n]/.test(before) || /\b(?:pero|aunque)\b/.test(before)) return null;
  return m[0].trim();
}

/**
 * Analiza el contexto de una mención [start,end) en doc.t.
 * blockers: [{start,end}] otras menciones de la misma frase (limitan el alcance de cues locales).
 */
export function contextOf(doc, start, end, { blockers = [], referenceDate = null } = {}) {
  const sent = doc.sentenceAt(start); const t = doc.t;
  const pre = t.slice(sent.start, start); const post = t.slice(end, sent.end);
  const nearestBlockerRight = Math.min(...blockers.filter(b => b.start >= end && b.end <= sent.end).map(b => b.start), sent.end);
  const postLocal = t.slice(end, nearestBlockerRight);

  const ctx = { section: sent.section, sentence: sent, negated: false, negationTrigger: null, uncertain: false, uncertainTrigger: null, family: false, noInfo: false,
    historical: false, resolved: false, suspended: false, planned: false, cues: [], date: null, dates: [] };

  // Antecedente familiar: apartado AF o término de parentesco ligado a la mención (antes o inmediatamente después).
  if (sent.section === 'family') { ctx.family = true; ctx.cues.push('apartado: antecedentes familiares'); }
  else {
    const fam = lastMatch(FAMILY_TERMS, pre);
    if (fam) { const between = pre.slice(fam.index + fam[0].length); if (!AFFIRM_RESTART.test(between) && !/\b(?:paciente|ella)\b/.test(between) && !/[.;]/.test(between) && between.length < 90) { ctx.family = true; ctx.cues.push(`familiar: «${fam[0].trim()}»`); } }
    if (!ctx.family && /^\s*(?:en|de|del|por\s+parte\s+(?:de|del))\s+(?:su\s+|la\s+|el\s+|mi\s+)?(?:madre|padre|herman|hij|abuel|ti[oa]|prim|familiar|progenitor)/.test(post)) { ctx.family = true; ctx.cues.push('familiar: parentesco a continuación'); }
  }

  // Falta de información (no equivale a «No»).
  const ni = lastMatch(NO_INFO, pre); const nip = NO_INFO.exec(post.slice(0, 40));
  if ((ni && !NEG_TERMINATOR.test(pre.slice(ni.index + ni[0].length)) && pre.length - (ni.index + ni[0].length) < 60) || (nip && nip.index < 25)) { ctx.noInfo = true; ctx.cues.push('falta de información'); }

  // Incertidumbre (precede a la negación: «no se puede descartar» no es una negación).
  const unc = scopedBefore(UNCERTAIN, pre.slice(Math.max(0, pre.length - 110))) || (() => { const m = UNCERTAIN.exec(post.slice(0, 45)); return m && !/[.;]/.test(post.slice(0, m.index)) ? m[0].trim() : null; })();
  const qMark = t[sent.end - 1] === '?';
  if (unc || qMark) { ctx.uncertain = true; ctx.uncertainTrigger = unc || '?'; ctx.cues.push(`incertidumbre: «${ctx.uncertainTrigger}»`); }

  // Negación con alcance (enumeraciones, adversativas, reinicio afirmativo).
  if (!ctx.uncertain) {
    const pm = NEG_POST.exec(post);
    if (pm && !NO_INFO.test(post.slice(0, 20))) { ctx.negated = true; ctx.negationTrigger = pm[0].trim() || 'no'; }
    else { const trig = scopedBefore(NEG_PRE, pre); if (trig) { ctx.negated = true; ctx.negationTrigger = trig; } }
    if (ctx.negated) ctx.cues.push(`negación: «${ctx.negationTrigger}»`);
  }

  // Temporalidad: cues antepuestos con alcance y cues locales posteriores.
  const cue = re => scopedBefore(re, pre) || cueAfter(re, postLocal);
  const rs = cue(RESOLVED); if (rs) { ctx.resolved = true; ctx.cues.push(`resuelto: «${rs}»`); }
  const sp = cue(SUSPENDED); if (sp) { ctx.suspended = true; ctx.cues.push(`suspendido: «${sp}»`); }
  const pl = cue(PLANNED); if (pl) { ctx.planned = true; ctx.cues.push(`previsto: «${pl}»`); }
  const hs = scopedBefore(HISTORICAL, pre) || cueAfter(HISTORICAL, postLocal, 40); if (hs) { ctx.historical = true; ctx.cues.push(`antecedente: «${hs}»`); }

  // Fechas de la frase: la más cercana a la mención.
  const dates = parseDates(t.slice(sent.start, sent.end)).map(d => ({ ...d, start: d.start + sent.start, end: d.end + sent.start }));
  ctx.dates = dates;
  if (dates.length) {
    ctx.date = dates.reduce((best, d) => { const dist = Math.min(Math.abs(d.start - end), Math.abs(start - d.end)); return !best || dist < best.dist ? { ...d, dist } : best; }, null);
    const { dist, ...rest } = ctx.date; ctx.date = rest;
    // Un antecedente con fecha lejana: «en 2015» no es un evento reciente; la ventana la decide cada regla.
  }
  ctx.referenceDate = referenceDate;
  return ctx;
}

// ───────────────────────── Evidencia ─────────────────────────
/** Fragmento literal (texto original) alrededor de la mención, acotado a la frase y a ~260 caracteres. */
export function evidenceOf(doc, start, end, ctx) {
  const sent = ctx?.sentence || doc.sentenceAt(start);
  let [rs, re] = doc.toRaw(sent.start, sent.end);
  const [ms, me] = doc.toRaw(start, end);
  if (re - rs > 260) { rs = Math.max(rs, ms - 110); re = Math.min(re, me + 110); }
  return { text: doc.raw.slice(rs, re).trim(), matched: doc.raw.slice(ms, me), start: ms, end: me, section: sent.section || null };
}

export function confidenceOf({ codes }) {
  const has = c => codes.includes(c);
  const level = (has('E1') || has('E2') || has('E3')) && !has('F1') && !has('D1') && !has('X1') ? 'explicit' : has('D1') && !has('F1') ? 'derived' : 'hint';
  return { level, criteria: [...new Set(codes)] };
}

/** Normaliza valores para comparar (números con tolerancia 1e-9, objetos por JSON estable). */
export function valueKey(v) { return typeof v === 'number' ? `n:${Math.round(v * 1e6) / 1e6}` : (v !== null && typeof v === 'object') ? `o:${JSON.stringify(v, Object.keys(v).sort())}` : `s:${v}`; }

/**
 * Agrega las propuestas de UNA variable en un resultado auditable.
 * proposals: [{value|null, review:bool, reason, evidence, rule, date, negation, temporality, confidence, excluded?:kind}]
 *  - value !== null y review === false → propuesta firme.
 *  - review === true → solo señala evidencia (value puede ser el valor implícito).
 *  - excluded → evidencia que NO se atribuye al paciente o no es información (familiar, sin datos, alergia).
 */
export function aggregate(variable, proposals) {
  const excluded = proposals.filter(p => p.excluded);
  const live = proposals.filter(p => !p.excluded);
  const firm = live.filter(p => !p.review && p.value !== null && p.value !== undefined);
  const review = live.filter(p => p.review);
  const notes = [];
  const res = { id: variable.id, label: variable.label, dimension: variable.dimension, resolution: variable.resolution || 'extractable', value: null, status: 'grey', proposals: live,
    excluded, contradictions: [], notes, needsConfirmation: true, batchConfirmable: false, candidates: [] };

  const groups = new Map(); for (const p of firm) { const k = valueKey(p.value); if (!groups.has(k)) groups.set(k, { value: p.value, items: [] }); groups.get(k).items.push(p); }
  res.candidates = [...groups.values()].map(g => ({ value: g.value, count: g.items.length }));

  if (groups.size > 1 && !variable.pickOne) {
    res.status = 'red'; res.contradictions.push({ values: res.candidates.map(c => c.value), evidences: firm.map(p => p.evidence) });
    notes.push('Evidencias incompatibles entre sí: no se propone ningún valor; decide el profesional.');
  } else if (groups.size >= 1) {
    const g = groups.size > 1 ? pickOne(variable, [...groups.values()]) : [...groups.values()][0];
    res.value = g.value;
    const agreeing = g.items;
    const explicit = agreeing.every(p => p.confidence.level === 'explicit');
    if (review.length) { res.status = 'amber'; notes.push('Existen otras menciones que requieren revisión (sospecha, antecedente, suspendido, previsto o fecha indeterminada).'); }
    else if (!explicit) { res.status = 'amber'; notes.push('Valor derivado por regla o reconstruido tras corrección tipográfica: requiere revisión.'); }
    else { res.status = 'green'; res.batchConfirmable = true; }
  } else if (review.length) {
    res.status = 'amber'; notes.push('Solo hay indicios: la información requiere revisión y no se propone valor definitivo.');
    const implied = review.filter(p => p.value !== null && p.value !== undefined);
    if (implied.length) res.candidates = [...new Map(implied.map(p => [valueKey(p.value), { value: p.value, count: 1 }])).values()];
  } else {
    res.status = 'grey';
    if (excluded.length) notes.push(`Menciones no atribuibles al paciente o sin información (${[...new Set(excluded.map(e => e.excluded))].join(', ')}): ver evidencias descartadas.`);
    else notes.push('Sin información en el texto: queda pendiente de entrevista o de otra fuente.');
  }
  if (variable.resolution === 'manual' || variable.resolution === 'not-evaluable') { res.batchConfirmable = false; if (res.status === 'green') res.status = 'amber'; notes.push('Variable de decisión profesional/entrevista: la evidencia es orientativa.'); }
  res.statusInfo = STATUS[res.status];
  return res;
}
function pickOne(variable, groups) { return typeof variable.pickOne === 'function' ? (variable.pickOne(groups) || groups[0]) : groups[0]; }
