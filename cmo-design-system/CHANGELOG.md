# Changelog — CMO Design System

## 0.4.0 — sin publicar
- **Panel de extracción:** opción `applies(id)` (opcional): las variables que no aplican al caso actual no se muestran ni cuentan (usada por Coagulopatías según la patología). Sin ella, aplican todas.
- **Panel de extracción (interfaz):** el foco no cae al `<body>` tras decidir una fila plegada; casilla de revisión de 24 px; `box-sizing` del cuadro de texto.
- **Negación en enumeraciones:** una coma seguida de preposición de situación («, en|con|bajo|durante|actualmente») reinicia el alcance de la negación («sin inhibidores, en profilaxis» ya no niega «profilaxis»). Cambio solo en el léxico (`AFFIRM_RESTART`); sin cambios de API. Copias fijadas de las 11 herramientas re-sincronizadas (incluye las filas de gepantes del diccionario); todas sus pruebas siguen en verde.
- **CMO Clinical Extractor 1.0.0** (opt-in; aditivo y compatible con 0.3.0): motor común de extracción asistida de información clínica, local y sin dependencias.
  - `src/cmo-extractor-lexicon.js` (léxico español: negación, incertidumbre, temporalidad, apartados, abreviaturas) · `src/cmo-extractor-core.js` (normalización con posiciones, segmentación, contexto, fechas, estados V/Á/R/G) · `src/cmo-extractor-drugs.js` (principios activos, marcas, asociaciones a dosis fija, pauta; recuentos separados) · `src/cmo-extractor-labs.js` (valor+unidad+fecha, conversión segura, vigencia) · `src/cmo-extractor-interview.js` (entrevista y análisis de incertidumbre con el motor original) · `src/cmo-clinical-extractor.js` (API y contrato de adaptador).
  - No contiene lógica clínica de ningún modelo: cada herramienta aporta un adaptador y conserva su motor intacto.
  - `tools/cmo-ds-sync.mjs` copia también estos ficheros. Pruebas: `tests/extractor.test.mjs`.
  - Corrección de léxico: «se suspendió / se retiró» (pretérito) se reconoce como tratamiento suspendido (defecto detectado en la evaluación de Respiratorio).
  - Correcciones de léxico y núcleo detectadas en la evaluación de Riesgo Cardiovascular y Esclerosis Múltiple: «no» solo niega si cierra la cláusula («HTA no controlada» no es una negación); las flexiones válidas (tratamientos, diagnosticado) no se «reparan» como erratas; fármacos de EM (alemtuzumab, ublituximab, ponesimod, mitoxantrona) y de migraña (atogepant, rimegepant) añadidos al diccionario [PENDIENTE: revisión por farmacéutico de hospital].

## 0.3.0 — 2026-11-11
- **Núcleo transversal del flujo asistencial** (opt-in; aditivo y compatible con 0.2.0):
  - `src/cmo-report.js`: modelo único de informe `cmo-report/1` (texto para HCE, HTML de impresión), sobre de exportación `cmo-export/1`, importación validada y CSV con protección frente a fórmulas.
  - `src/cmo-pdf.js`: PDF 1.4 local y sin dependencias a partir de `cmo-report/1` (motor derivado de CMO Respiratorio 1.3.0).
  - `src/cmo-flow.js` + `src/cmo-flow.css`: navegación por 7 etapas, avisos, confirmación de operaciones destructivas, aviso al salir, copia, descarga e impresión aislada; componentes `.cmo-stepper`, `.cmo-stage`, `.cmo-status`, `.cmo-tristate`, `.cmo-review`, `.cmo-toast`, `.cmo-report`.
- `tools/cmo-ds-sync.mjs` copia también estos ficheros. Las herramientas con la copia 0.2.0 no cambian hasta que se sincronicen.
- Pruebas: `tests/core.test.mjs`.

## 0.2.0 — sin publicar
- `<cmo-author-signature>` multilingüe (es/en/pt): etiquetas propias, `lang` del elemento o de `<html>` (pt-BR → pt) y repintado al cambiar `<html lang>`. Textos del esquema localizables con `{ es, en, pt }`; si falta el idioma, se usa el español.
- En inglés las fechas se muestran en ISO (AAAA-MM-DD) para evitar la ambigüedad DD/MM.
- Compatible con 0.1.0: los metadatos existentes se muestran igual en español.

## 0.1.0 — sin publicar
- Primera versión: tokens «Estratos», componentes base, `<cmo-author-signature>`, sello y favicon, herramientas de sincronización y control de publicación.
- Token `--cmo-brand-soft` (#eef1fb), añadido durante el piloto Respiratorio.
- `tools/cmo-parity.mjs`: arnés de paridad usado en la fase 2.
