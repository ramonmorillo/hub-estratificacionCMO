/*!
 * CMO Clinical Extractor — léxico español (v1.0.0). Sin dependencias, sin red, sin DOM.
 * Datos lingüísticos transversales (negación, incertidumbre, temporalidad, apartados, abreviaturas).
 * NO contiene criterios clínicos de ningún modelo CMO: esos viven en cada adaptador.
 * Todo el texto se compara ya normalizado: minúsculas, sin tildes, «ñ»→«n» (ver normalizeText).
 * Ampliable: añada entradas aquí y suba LEXICON_VERSION; el cambio se distribuye con la copia fijada.
 */
export const LEXICON_VERSION = '1.0.0';

/** Construye /\bh\.?t\.?a\b/ a partir de «hta» (admite puntos entre letras: «H.T.A.»). */
export const ab = (letters, flags = '') => new RegExp(`\\b${[...letters].map(c => c.replace(/[^a-z0-9]/g, '\\$&')).join('\\.?')}\\.?(?![a-z0-9])`, flags);
export const abSource = letters => ab(letters).source;

// ───────────────────────── Negación ─────────────────────────
// Disparadores antepuestos («no presenta X», «sin X», «niega X», «se descarta X»).
export const NEG_PRE = /(?:^|[^a-z])(no\s+(?:se\s+)?(?:ha\s+)?(?:presenta|presentan|tiene|tienen|padece|refiere|hay|existe|existen|evidencia|observa|objetiva|detecta|aprecia|asocia|constata|documenta|reconoce|precisa|requiere|toma|usa|fuma|consume|ha\s+precisado|ha\s+requerido|ha\s+tenido|ha\s+presentado)|niega(?:n)?|nego|nunca\s+(?:ha\s+)?\w+|sin(?!\s+embargo)(?:\s+(?:evidencia|signos?|datos?|antecedentes?|historia|constancia|hallazgos?)\s+de)?|ni|ausencia\s+de|carece\s+de|libre\s+de|negativ[oa]\s+para|se\s+descarta(?:n)?|descarta(?:n)?|no(?!\s+obstante))(?![a-z])/g;
// Disparadores pospuestos («diabetes: no», «HTA descartada», «neumonía negativa»).
export const NEG_POST = /^\s*(?::|-|\()?\s*(?:descartad[oa]s?|negativ[oa]s?|ausentes?|excluid[oa]s?|neg\b|no(?=\s*(?:[.,;:)\n]|$|y\b|ni\b|salvo\b|excepto\b)))/;
// Falta de información: NO equivale a «No» (ausencia de información ≠ ausencia de enfermedad).
export const NO_INFO = /\b(no\s+consta(?:n)?|no\s+se\s+dispone\s+de|sin\s+datos(?:\s+de)?|desconoce(?:mos)?|se\s+desconoce|no\s+(?:se\s+)?ha\s+(?:podido|sido)\s+(?:valorar|evaluar|determinar|registrar)|no\s+valorad[oa]|no\s+evaluad[oa]|no\s+disponible|pendiente\s+de\s+(?:valorar|valoracion|completar|determinar|recoger|registrar)|sin\s+informacion|no\s+aportad[oa])\b/;
// Terminadores del alcance de una negación (conjunciones adversativas, puntuación fuerte).
export const NEG_TERMINATOR = /\b(pero|aunque|sin embargo|no obstante|excepto|salvo|si bien|mientras que|mientras|ademas|asimismo|por el contrario|en cambio|sin que|aunque si)\b|[.;:\n]/;
// Reinicio afirmativo dentro de una enumeración («… ni dislipemia, aunque SÍ diabetes»; «sin HTA y toma metformina»; «sin inhibidores, en profilaxis»:
// una coma seguida de preposición de situación abre un segmento nuevo, no continúa la negación).
export const AFFIRM_RESTART = /(?:^|[^a-z])(si|presenta(?:n)?|refiere|tiene(?:n)?|padece(?:n)?|toma(?:n)?|fuma|consume|bebe|precisa|requiere|recibe|diagnosticad[oa]\s+de|antecedentes?\s+de|con\s+diagnostico|en\s+tratamiento|asocia|desarrolla|ingresa|ingreso)(?![a-z])|,\s*(?:en|con|bajo|durante|actualmente)\s/;

// ───────────────────────── Incertidumbre ─────────────────────────
export const UNCERTAIN = /\b(sospecha(?:s|mos)?(?:\s+de)?|se\s+sospecha|posible(?:mente)?|probable(?:mente)?|compatible\s+con|sugerente\s+de|dudos[oa]|a\s+descartar|por\s+descartar|descartar|no\s+(?:se\s+)?(?:puede|pudo)\s+descartar(?:se)?|sin\s+descartar|en\s+estudio|en\s+(?:proceso\s+de\s+)?(?:diagnostico|filiacion)|pendiente\s+de\s+(?:confirmar|confirmacion|estudio|diagnostico|biopsia|resultados?)|diagnostico\s+diferencial|valorar\s+si|ante\s+la\s+duda|presunt[oa]|aparente(?:mente)?|podria\s+(?:ser|tratarse)|parece\s+(?:ser|tratarse))\b/;

// ───────────────────────── Temporalidad ─────────────────────────
export const HISTORICAL = /\b(antecedentes?\s+(?:personales?\s+)?de|historia\s+(?:previa\s+)?de|hx\s+de|previ[oa]s?|previamente|anterior(?:es|mente)?|antiguo|antigua|en\s+el\s+pasado|hace\s+(?:muchos|varios)\s+anos|exfumador(?:a)?|ex-?\s?fumador(?:a)?|ex-?\s?bebedor(?:a)?|exbebedor(?:a)?|ex-?\s?adicto|dejo\s+de\s+(?:fumar|beber|consumir)|abstinente\s+desde|ya\s+no\s+(?:fuma|bebe|consume|presenta|tiene))\b/;
export const RESOLVED = /\b(resuelt[oa]s?|curad[oa]s?|curacion|remision\s+(?:completa|clinica|mantenida)|erradicad[oa]s?|erradicacion|respuesta\s+viral\s+sostenida|rvs|superad[oa]s?|libre\s+de\s+enfermedad|sin\s+recidiva|aclaramiento|negativizad[oa]s?|negativizacion|asintomatic[oa]\s+desde)\b/;
export const SUSPENDED = /\b(suspend(?:e|ido|ida|idos|idas|er|en|ion|io|ieron|imos)|retirad[oa]s?|se\s+retira|se\s+retiro|se\s+retiraron|discontinu(?:ad[oa]|a|ar|acion)|interrump(?:e|id[oa]|ido|ir)|abandon(?:o|ado|ada)|dejo\s+de\s+(?:tomar|usar)|ya\s+no\s+(?:toma|usa|recibe)|sustituid[oa]\s+por|cambiad[oa]\s+por|se\s+cambia\s+por|se\s+sustituye\s+por|baja\s+de\s+tratamiento|stop|sin\s+tratamiento\s+desde|retirada|finalizad[oa]|completad[oa]\s+(?:el\s+)?(?:ciclo|tratamiento))\b/;
export const PLANNED = /\b(se\s+(?:inicia|iniciara|pauta|pautara|prescribe|propone|plantea|recomienda|solicita|solicitara|valorara|programa|cita|comenzara|introduce|introducira|añade|anade)|iniciar(?:a|an|emos)?|comenzar(?:a|an)?|a\s+partir\s+de|pendiente\s+de\s+iniciar|previsto|prevista|prevision\s+de|candidat[oa]\s+a|propuesta\s+de|valorar\s+(?:inicio|iniciar|cambio|cambiar)|plan(?:ificad[oa])?\s+de|proxima(?:mente)?|futur[oa])\b/;
export const FAMILY_TERMS = /\b(antecedentes?\s+familiares?|a\.?f\.?|historia\s+familiar|madre|padre|herman[oa]s?|hij[oa]s?|abuel[oa]s?|ti[oa]s?|prim[oa]s?|sobrin[oa]s?|familiar(?:es)?|progenitor(?:es)?|suegr[oa]|nieto|nieta)\b/;
export const PATIENT_RESTART = /\b(el\s+paciente|la\s+paciente|paciente|refiere|presenta|padece|diagnosticad[oa]|en\s+tratamiento|actualmente|ella|el\s+mismo)\b/;

// ───────────────────────── Apartados del informe ─────────────────────────
// Se reconocen al inicio de línea/frase, seguidos de «:» o de salto de línea.
export const SECTION_HEADINGS = [
  ['family', /^(?:antecedentes?\s+familiares?|a\.?f\.?|historia\s+familiar)$/],
  ['personal', /^(?:antecedentes?(?:\s+personales?|\s+medicos?|\s+medico-?quirurgicos?)?|a\.?p\.?|a\.?m\.?c\.?|comorbilidades?|patologias?\s+previas?|enfermedades?\s+(?:cronicas|previas))$/],
  ['allergy', /^(?:alergias?(?:\s+(?:y|e)\s+intolerancias?)?(?:\s+medicamentosas?)?|intolerancias?|reacciones?\s+adversas?(?:\s+medicamentosas?)?|rams?)$/],
  ['medication', /^(?:tratamiento\s+(?:actual|habitual|domiciliario|cronico|farmacologico|previo|en\s+domicilio|de\s+base|concomitante)|medicacion(?:\s+(?:actual|habitual|cronica|concomitante|domiciliaria))?|farmacos|tto\.?(?:\s+(?:actual|habitual))?|tratamiento|conciliacion(?:\s+de\s+la\s+medicacion)?|historia\s+farmacoterapeutica)$/],
  ['discharge', /^(?:tratamiento\s+al\s+alta|medicacion\s+al\s+alta|al\s+alta|recomendaciones\s+al\s+alta)$/],
  ['plan', /^(?:plan(?:\s+terapeutico)?|recomendaciones|propuesta|actitud|seguimiento|proximos\s+pasos|pendiente)$/],
  ['labs', /^(?:analitica|analiticas|laboratorio|pruebas\s+complementarias|resultados?(?:\s+de\s+laboratorio)?|bioquimica|hemograma|pruebas\s+funcionales|espirometria|resultados\s+analiticos?)$/],
  ['habits', /^(?:habitos?(?:\s+toxicos?|\s+de\s+vida|\s+saludables)?|toxicos?|estilo\s+de\s+vida)$/],
  ['social', /^(?:situacion\s+(?:social|sociofamiliar|funcional|basal|laboral|familiar)|entorno(?:\s+social)?|valoracion\s+(?:social|funcional|geriatrica|cognitiva)|vive|social|convivencia|apoyo\s+social)$/],
  ['evolution', /^(?:evolucion|curso\s+clinico|enfermedad\s+actual|motivo\s+de\s+(?:consulta|ingreso)|historia\s+(?:clinica|actual)|resumen|epicrisis|anamnesis|situacion\s+actual)$/],
  ['diagnosis', /^(?:diagnosticos?(?:\s+principal|\s+secundarios?)?|juicio\s+clinico|impresion\s+diagnostica|diagnostico\s+al\s+alta)$/],
  ['exam', /^(?:exploracion(?:\s+fisica)?|constantes|examen\s+fisico)$/]
];

// ───────────────────────── Abreviaturas y variantes (documentación + cobertura de pruebas) ─────────────────────────
// Clave normalizada → expansión. El extractor las incorpora en sus patrones con ab(); aquí queda el registro ampliable.
export const ABBREVIATIONS = Object.freeze({
  hta: 'hipertensión arterial', dm: 'diabetes mellitus', dm1: 'diabetes mellitus tipo 1', dm2: 'diabetes mellitus tipo 2', dlp: 'dislipemia',
  erc: 'enfermedad renal crónica', irc: 'insuficiencia renal crónica', fg: 'filtrado glomerular', fge: 'filtrado glomerular estimado',
  ic: 'insuficiencia cardiaca', icc: 'insuficiencia cardiaca congestiva', fa: 'fibrilación auricular', iam: 'infarto agudo de miocardio',
  sca: 'síndrome coronario agudo', cardiopatia: 'cardiopatía', acv: 'accidente cerebrovascular', ait: 'accidente isquémico transitorio',
  epoc: 'enfermedad pulmonar obstructiva crónica', saos: 'síndrome de apnea-hipopnea del sueño', ocd: 'oxigenoterapia crónica domiciliaria',
  vmni: 'ventilación mecánica no invasiva', em: 'esclerosis múltiple', ar: 'artritis reumatoide', eii: 'enfermedad inflamatoria intestinal',
  ec: 'enfermedad de Crohn', cu: 'colitis ulcerosa', vih: 'virus de la inmunodeficiencia humana', vhc: 'virus de la hepatitis C',
  vhb: 'virus de la hepatitis B', vhd: 'virus de la hepatitis D', tar: 'tratamiento antirretroviral', targa: 'tratamiento antirretroviral de gran actividad',
  cv: 'carga viral', imc: 'índice de masa corporal', eva: 'escala visual analógica', tas: 'tensión arterial sistólica', tad: 'tensión arterial diastólica',
  fc: 'frecuencia cardiaca', sato2: 'saturación de oxígeno', hb: 'hemoglobina', hba1c: 'hemoglobina glicosilada', ldl: 'colesterol LDL',
  hdl: 'colesterol HDL', tg: 'triglicéridos', ast: 'aspartato aminotransferasa (GOT)', alt: 'alanina aminotransferasa (GPT)', ggt: 'gamma-glutamil transferasa',
  inr: 'razón normalizada internacional', pcr: 'proteína C reactiva', tto: 'tratamiento', ttos: 'tratamientos', pa: 'principio activo', pas: 'principios activos',
  vo: 'vía oral', sc: 'vía subcutánea', iv: 'vía intravenosa', im: 'vía intramuscular', inh: 'inhalado', aas: 'ácido acetilsalicílico',
  aine: 'antiinflamatorio no esteroideo', aines: 'antiinflamatorios no esteroideos', ieca: 'inhibidor de la enzima convertidora de angiotensina',
  ara2: 'antagonista de los receptores de angiotensina II', iSGLT2: 'inhibidor SGLT2', gnrh: 'hormona liberadora de gonadotropina',
  ingr: 'ingreso', urg: 'urgencias', hdd: 'hospital de día', hosp: 'hospitalización', cex: 'consultas externas', ap: 'antecedentes personales',
  af: 'antecedentes familiares', ecog: 'ECOG (estado funcional)', ps: 'performance status', mmse: 'Mini-Mental State Examination', moca: 'Montreal Cognitive Assessment'
});

// ───────────────────────── Números, meses y cuantificadores ─────────────────────────
export const NUM_WORDS = Object.freeze({ un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, veinte: 20, ningun: 0, ninguno: 0, ninguna: 0, medio: 0.5 });
export const NUM_PATTERN = '(\\d+(?:[.,]\\d+)?|un|uno|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|trece|catorce|quince|veinte)';
export const MONTHS = Object.freeze({ enero: 1, ene: 1, febrero: 2, feb: 2, marzo: 3, mar: 3, abril: 4, abr: 4, mayo: 5, may: 5, junio: 6, jun: 6, julio: 7, jul: 7, agosto: 8, ago: 8, septiembre: 9, setiembre: 9, sep: 9, sept: 9, octubre: 10, oct: 10, noviembre: 11, nov: 11, diciembre: 12, dic: 12 });

// Abreviaturas con punto que NO terminan frase (segmentación).
export const NON_TERMINAL_ABBR = new Set(['tto', 'ttos', 'dr', 'dra', 'sr', 'sra', 'ej', 'aprox', 'vs', 'pac', 'fig', 'tab', 'caps', 'comp', 'uds', 'ud', 'dto', 'dpto', 'ant', 'obs', 'pdte', 'ptes', 'pte']);
