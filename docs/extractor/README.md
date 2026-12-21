# CMO Clinical Extractor 1.0.0 — arquitectura, mantenimiento y privacidad (diciembre de 2026)

Núcleo común del hub (`cmo-design-system/src/cmo-clinical-extractor.js` y módulos `cmo-extractor-*.js`, Design System 0.4.0). **Propone; nunca decide ni puntúa.** Cada herramienta aporta un *adaptador* declarativo y conserva intacto su motor de estratificación (`docs/CMO-CLINICAL-SAFETY.md`). Autoría del modelo clínico y del núcleo: Dr. Ramón Morillo Verdugo; referencias metodológicas MAPEX-SEFH conservadas.

## Capas
| Módulo | Función |
|---|---|
| `cmo-extractor-lexicon.js` | Disparadores de negación, incertidumbre, familia, temporalidad, secciones, abreviaturas |
| `cmo-extractor-core.js` | Normalización con posiciones, corrección tipográfica, segmentación, contexto por mención, fechas/ventanas, evidencia, criterios de confianza, agregación |
| `cmo-extractor-drugs.js` | Diccionario de fármacos (principios activos, marcas, combinaciones), estado, dosis, duplicidades, recuentos (principios activos ≠ medicamentos ≠ formas) |
| `cmo-extractor-labs.js` | Analítica: valor/unidad/fecha, conversiones seguras, rangos de plausibilidad, contradicciones |
| `cmo-extractor-interview.js` | Entrevista farmacéutica local por reglas; análisis de incertidumbre con el motor original |
| `cmo-clinical-extractor.js` | `extract(texto, adaptador, opts)`, `validateAdapter`, `escapeHtml` |

## Estados y explicabilidad
Verde ✔ (explícito y consistente) · Ámbar ⚠ (probable/derivado/con revisión) · Rojo ✖ (contradictorio o incompatible) · Gris ○ (no encontrado). Cada propuesta lleva: variable, valor, fragmento literal y posición, regla, fecha, estado de negación, temporalidad, criterios de confianza (códigos E1, E2, E3, D1, F1, T0, T1, X1; **sin porcentajes**) y necesidad de confirmación. Variables `manual`/`not-evaluable` nunca son verdes ni confirmables en bloque. La ausencia de información **no** equivale a «No».

## Distribución y propagación de mejoras
1. Se mejora el núcleo **solo** aquí (`cmo-design-system/`), con pruebas (`node --test cmo-design-system/tests/*.mjs`) y entrada en `CHANGELOG.md`.
2. Cada herramienta actualiza su copia fijada: `node cmo-design-system/tools/cmo-ds-sync.mjs <ruta-repo> --dest src/cmo-ds` (manifiesto SHA-256; `--check` verifica integridad). Nunca enlace en caliente al hub; sin dependencias entre repositorios en ejecución; compatible con GitHub Pages.
3. Tras sincronizar: ejecutar las pruebas de la herramienta, la regresión de clasificación y la evaluación comparativa, y actualizar `cmo-app-meta.designSystem`.
4. Un defecto lingüístico (negación, temporalidad, fármacos) se corrige una vez en el léxico/núcleo y se propaga por sincronización controlada. Ejemplo real: «se suspendió/se retiró» (pretérito) no se reconocía como suspendido; corregido en `cmo-extractor-lexicon.js` con prueba de regresión.

## Contrato del adaptador (resumen)
`{id, name, version, vocabulary[], variables:[{id, label, dimension, resolution:'extractable'|'derivable'|'manual'|'not-evaluable', interview:{category, question|instrument, why}, windowMonths, rules:[{id, re, value|numeric|reviewOnly, whenNegated|whenSuspected|whenHistorical|whenResolved|whenSuspended|whenPlanned, window, ignoreNegation|ignoreFamily|ignoreTemporal, …}]}], context, fromMeds, fromLabs, derive, uncertainty:{domain, evaluate, levelOrder}}`. Ejemplo completo: repositorio `cmorespiratorio`, `src/extractor-v3/adapter.js`.

## Privacidad y seguridad (verificadas por prueba estática)
Procesamiento 100 % local; sin red, sin IA, sin telemetría de contenido, sin almacenamiento persistente del texto, sin `console.*` ni `eval`, sin `new Date()`/`Date.now` (la fecha de referencia la aporta el llamador), sin datos clínicos en URL, sin dependencias remotas; tope de 250 000 caracteres; la interfaz debe construir el DOM con `textContent` (o `escapeHtml`). El texto se descarta al reiniciar la sesión. **Usar únicamente información desidentificada**; no se han usado historias reales en el desarrollo.

## Estado por herramienta (a 21-12-2026)
Ver `INVENTARIO_Y_COBERTURA.md`. **Las 11 herramientas disponen de adaptador** (rama `claude/clinical-extractor-pilot` de cada repositorio, sin fusionar ni publicar). **10 herramientas usan el panel común** `cmo-extractor-panel.js` (Respiratorio, RCV, EM, VIH, Migraña, Inmunomediadas, Pediatría, Oncohematología, VHB/VHD y Coagulopatías); Enfermedades Raras conserva su puente local (`src/extractor-bridge.js`), piloto del panel, con la misma conducta. Detalle y resultados en `docs/EVALUACION_EXTRACTOR.md` de cada repositorio (sección «Interfaz»).
- `MATRIZ_COBERTURA_CONSOLIDADA.md`: matriz de las 11 herramientas generada desde los adaptadores (`tools/cmo-coverage-matrix.mjs`).
- `EVALUACION_USABILIDAD.md`: evaluación técnica/heurística del panel (`tests/panel.usability.mjs`) y protocolo de prueba con usuarios.
