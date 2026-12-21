# Inventario de herramientas y matriz de cobertura de extracción (diciembre de 2026)

Fuentes: catálogo del hub (`index.html`, 11 herramientas), código de cada repositorio (clonado en modo lectura) y `docs/ECOSISTEMA_CMO_AUDIT.md`. Los recuentos de variables proceden de la lectura de cada motor; **no se ha validado clínicamente** ninguna definición.

## 1. Inventario
| Herramienta (repo) | Variables | Extractor actual (ubicación) | Observaciones de auditoría | Adaptador v3 |
|---|---|---|---|---|
| CMO-VIH (`cmo-vih-app`) | 16 | `assets/modules/ai-module.js` (≈400 líneas) | Variables por `evaluateCase` (`cmo-engine.js`) | **Hecho** (rama `claude/clinical-extractor-pilot`; 34 casos sintéticos, 84/84 pruebas; ver `docs/EVALUACION_EXTRACTOR.md` del repositorio) |
| Respiratorio (`cmorespiratorio`) | 22 | `src/extractor.js` v2.0.0 (referente; hash fijado) | Negación por cláusula, familia, incertidumbre, contradicciones | **Hecho** (rama `claude/clinical-extractor-pilot`) |
| Riesgo Cardiovascular (`cmoriesgocardiovascular`) | 20 | `assets/modules/heuristic-extraction.js` (14 líneas) | Extracción mínima; la HTA siempre puntuaba como riesgo y el infarto antiguo como «primer año». Existe vía opcional `extractionEndpointUrl` (servidor) | **Hecho** (rama `claude/clinical-extractor-pilot`, 32 casos; ver `docs/EVALUACION_EXTRACTOR.md` del repo) |
| Esclerosis Múltiple (`estratificacionEM`) | 28 | `assets/js/extraction-rules.js` (subcadenas) | FP conocido: «no fumador»→tabaquismo; «15 años»→<16 | **Hecho** (rama `claude/clinical-extractor-pilot`; 34 casos sintéticos, 34/34 pruebas; ver `docs/EVALUACION_EXTRACTOR.md` del repositorio) |
| Migraña (`estratificacionmigrana/cmo-migrana-app`) | 22 | `src/local-extractor.mjs` | — | **Hecho** (rama `claude/clinical-extractor-pilot`; 34 casos sintéticos, 109/109 pruebas; ver `cmo-migrana-app/docs/EVALUACION_EXTRACTOR.md`) |
| Inmunomediadas (`cmoinmunomediadas`) | 30 del modelo (adaptador: 32 = 30 + `edad` y `tipoEI` como contexto; 5 variables «específicas» aplican solo según tipo de EI; conciliado el 21-12-2026) | `assets/modules/heuristic-extraction.js` | — | **Hecho** (rama `claude/clinical-extractor-pilot`; 36 casos sintéticos, 46/46 pruebas; ver `cmoinmunomediadas/docs/EVALUACION_EXTRACTOR.md`) |
| Pediatría (`cmopediatria`) | 20 | extractor con ventana de negación de 20 caracteres | Negación frágil | **Hecho** (rama `claude/clinical-extractor-pilot`; 36 casos sintéticos, 54/54 pruebas; ver `cmopediatria/docs/EVALUACION_EXTRACTOR.md`) |
| Oncohematología (`cmoncologia`) | 26 | `src/extractor.js` (141 líneas) | — | **Hecho** (rama `claude/clinical-extractor-pilot`; 36 casos sintéticos, 76/76 pruebas; ver `cmoncologia/docs/EVALUACION_EXTRACTOR.md`) |
| Coagulopatías (`cmocoagulopatias`) | 26 (adaptador) | `src/domain/hce.ts` (82 líneas) | Regla obligatoria: terapia avanzada → P1; extractor anterior propone «Sí» ante una mera candidatura | **Hecho** (rama `claude/clinical-extractor-pilot`; 36 casos sintéticos, 118/118 pruebas; ver `cmocoagulopatias/docs/EVALUACION_EXTRACTOR.md`) |
| VHB/VHD (`cmo-vhb-vhd`) | 13 (adaptador; ≈ secciones A–E) | `app.js` (≈1091 líneas) | Patrones laxos; reloj en `generatedAt`; «confianza» ficticia | **Hecho** (rama `claude/clinical-extractor-pilot`; 36 casos sintéticos, 49/49 pruebas; ver `cmo-vhb-vhd/docs/EVALUACION_EXTRACTOR.md`) |
| Enfermedades Raras (`cmoraras`) | 18 | `src/extractor.js` (279 líneas) | Herramienta nueva del hub 1.4.0; asignación directa a P1 por situación reproductiva: «Sí» firme solo con embarazo/lactancia o deseo inminente | **Hecho** (rama `claude/clinical-extractor-pilot`; 36 casos sintéticos, 63/63 pruebas; ver `cmoraras/docs/EVALUACION_EXTRACTOR.md`) |

Línea base de pruebas antes de modificar (21-12-2026): hub 24/24; Respiratorio 53/53; VIH 68/68; RCV 22/22; EM 21/21; Inmunomediadas 29/29; Pediatría 38/38; Oncohematología 58/58; VHB/VHD 30/30; Raras 46/46; Migraña 89/89. Coagulopatías 99/99 (tras `npm install`, vitest).

## 2. Matriz de cobertura — Respiratorio (completa, 22 variables)
Clases: **E**xtraíble directa · **D**erivable por regla documentada · **M**anual (juicio/entrevista) · **N**o evaluable por texto. Puntos = peso del modelo (sin cambios).

| Variable | Pts | Definición operativa (modelo) | Clase | Método v2.0.0 → v3 | Limitaciones | Mejora propuesta/entrevista |
|---|---|---|---|---|---|---|
| pregnancyPuerperium | auto | Embarazo/puerperio (P1 automática) | E | Regex → idem + negación/familia/sospecha del núcleo | «Embarazos previos» ≠ actual → revisión | Preguntar estado actual |
| age | 2 | Edad (<18 deriva) | E | Regex → idem | Edad en tablas/rangos no cubierta | Confirmar edad |
| bmi | 3 | IMC | E | Regex → idem | IMC no calculado a partir de peso/talla (no se deriva) | Peso y talla |
| respComorbidity | 2 | ≥2 patologías respiratorias con tratamiento | D | Conteo patologías → idem + «ambas en tratamiento» | Exige tratamiento de cada una → ámbar | Confirmar |
| nonRespComorbidity | 3 | Comorbilidad no respiratoria con fármaco | E | Lista + cue de tratamiento → negación de un ítem ⇒ revisión (no «No») | Listas largas incompletas | Entrevista |
| mentalDisorder | 3 | Trastorno mental con tratamiento específico | E | idem | Transitorio/resuelto → revisión | Entrevista |
| cognitiveSensory | 4 | Deterioro cognitivo-sensorial | E | idem | Patología ocular ≠ déficit funcional | Valoración funcional |
| severityOxygen | 2 | Oxigenoterapia / criterios de gravedad por patología | E | Umbrales (TAI, FVC, DLCO, FEV1 CF, SNOT-22, VAS, BSI, FACED, CAT; caídas FVC ≥10 %, DLCO ≥15 %) → idem; **corrige EQ-VAS≠VAS nasal** | Valor sin % o sin patología → revisión | Pruebas funcionales |
| nonAdherence | 4 | Falta de adherencia (TAI <45, MPR <0,8, Morisky…) | E | idem | «Olvidos» + MPR alto → contradicción/revisión | **Aplicar instrumento** (TAI/Morisky/MPR); no se sustituye |
| worseningMeds | 4 | Fármacos del anexo SEFH que empeoran la patología | E | Catálogo por patología → idem; suspendido/alergia no cuentan (+pretérito) | Catálogo parcial `[PENDIENTE: verificación]` | Revisar automedicación |
| ismpHighRisk | 4 | Alto riesgo (MARC/ISMP) | E | Subconjunto local → idem | `[PENDIENTE: verificación frente a lista vigente]` | Revisar medicación |
| pharmGoals | 2 | Objetivos farmacoterapéuticos (Sí = alcanzados) | M | Regex → **ámbar siempre** | Juicio profesional | Entrevista |
| polypharmacy | 3 | ≥6 principios activos | D | Recuento declarado → + recuento desde lista (derivado, ámbar); nunca «No» desde una lista | Listas incompletas; formas ≠ principios | Confirmar recuento |
| complexHospitalMeds | 2 | Medicación hospitalaria compleja | E | Regex vías/dispositivos/fármacos → idem | Inhaladores solos → revisión | Preguntar |
| naiveHospitalTherapy | 1 | Naïve a terapia hospitalaria (EPOC: Sí siempre) | D | idem → ámbar (regla del modelo derivada) | Sin «desde» no se infiere | Preguntar |
| medicationChanges6m | 1 | Cambios en 6 meses | E | idem + ventana de fechas | Sin fecha → revisión | Preguntar |
| activeSmoking | 4 | Tabaquismo activo | E | idem + contradicción exfumador/fumador | Vapeo/pasivo → revisión | Preguntar |
| alcoholDrugs | 3 | Consumo problemático | M | → ámbar siempre | Juicio | Entrevista |
| occupationalExposure | 3 | Exposición laboral reiterada | E | idem | Pasada/doméstica → revisión | Preguntar |
| socioeconomic | 3 | Condición socioeconómica desfavorable | M | → ámbar siempre | Determinante social | Trabajo social/entrevista |
| qualityOfLife | 3 | EQ-5D-5L moderado+ y/o <50 | E | idem | Solo con instrumento aplicado | **Aplicar EQ-5D-5L** |
| hospitalUrgency | 3 | ≥2 ingresos y/o ≥2 urgencias respiratorias último año | D | Recuento por periodo y causa → + ventana por fecha absoluta (si hay fecha de referencia) | Periodo/causa no especificados → revisión | Preguntar |

## 3. Matrices de las otras 10 herramientas
Las matrices variable a variable de las otras 10 herramientas figuran en el `docs/EVALUACION_EXTRACTOR.md` y en el adaptador (`rules`, `resolution`: extraíble / derivable / manual) de cada repositorio; no se duplican aquí. Consolidadas (nivel variable: dimensión, tipo, resolución, reglas, `whenNegated`) en `MATRIZ_COBERTURA_CONSOLIDADA.md`, generada desde los adaptadores. `[PENDIENTE: revisión clínica de las clases por farmacéuticos de cada área]`.

## 4. Inconsistencias metodológicas observadas (documentadas, no corregidas)
- Respiratorio: la regla «EPOC ⇒ naïve a terapia hospitalaria = Sí» es del modelo; v3 la propone como derivada (ámbar).
- Caso H del banco A–J: «nonRespComorbidity: no detectado» persiste en v2.0.0 y v3 (comorbilidad redactada sin cue de tratamiento).
- Resto de incoherencias por herramienta: `docs/ECOSISTEMA_CMO_AUDIT.md` §4–5.
