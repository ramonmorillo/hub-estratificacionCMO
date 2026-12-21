# Limitaciones pendientes y propuesta de validación clínica posterior

## Limitaciones
1. **Usabilidad no evaluada**: el panel común (confirmar / corregir / rechazar / localizar / deshacer / limpiar, entrevista sugerida, incertidumbre) cumple las pruebas automáticas y de accesibilidad, pero no se ha probado con farmacéuticos. `[PENDIENTE: evaluación de usabilidad]`.
1b. **Negación**: la lógica de alcance (NegEx en español) es heurística. Una coma seguida de preposición de situación («en», «con», «bajo», «durante», «actualmente») abre un segmento nuevo; riesgo residual en construcciones como «sin fiebre, con o sin tos». Auditoría sintética de `whenNegated` realizada (0 inversiones a «No» firme; ver `AUDITORIA_NEGACION.md`); `[PENDIENTE: textos reales]`.
1c. **Servicios remotos opcionales**: RCV (`extractionEndpointUrl`) e Inmunomediadas (`clinical-extraction-service.js`) conservan su código de extracción remota opcional, ya no invocado desde la interfaz; no se ha tocado. `[PENDIENTE: decisión del autor sobre su retirada]`. En Inmunomediadas, además, el paso 3 («Revisión» por estados de IA) queda sin función con el nuevo flujo. `[PENDIENTE: decisión del autor]`.
1d. **Cobertura de la interfaz por variable**: Coagulopatías muestra todas las variables del extractor aunque alguna no aplique a la patología elegida (el motor las ignora); el análisis de incertidumbre de Oncohematología solo cuenta lo confirmado por el extractor. `[PENDIENTE: filtrado por patología]`.
1e. **Servicios remotos de extracción (auditoría de diciembre de 2026)**: solo RCV (`extractionEndpointUrl`) e Inmunomediadas (`clinical-extraction-service.js`) conservan una ruta opcional que enviaría texto clínico a un endpoint configurable. En ambas, el módulo ya no es importado por la aplicación (código heredado inalcanzable) y el endpoint está vacío por defecto; en las otras 9 herramientas no hay red salvo recursos estáticos locales (VIH carga `data/i18n/*.json`). Pruebas de regresión añadidas en ambos repositorios (`tests/privacidad-red.test.js`). Es incompatible con el principio de procesamiento 100 % local si se reactivase. `[PENDIENTE: decisión del responsable — retirar el módulo y revisar PRIVACY.md/AI_POLICY.md (RCV: además actualizar la huella en tests/fixtures/clinical.sha256.json), o mantenerlo con evaluación de protección de datos]`.
2. Diccionario de fármacos y catálogos ISMP/MARC y del anexo SEFH: `[PENDIENTE: revisión por farmacéutico de hospital]`; cobertura no exhaustiva.
3. Banco sintético redactado por el equipo de desarrollo: sin validez externa; el subconjunto «eval» tuvo una corrección posterior (ver informe de Respiratorio).
4. No se evalúan textos largos de Diraya reales, tablas pegadas con formatos heterogéneos, ni OCR.
5. Corrección tipográfica por vocabulario cerrado: palabras fuera del vocabulario no se corrigen; toda corrección baja la propuesta a ámbar.
6. Análisis de incertidumbre exhaustivo con tope de 200 000 combinaciones: con muchas variables pendientes devuelve «no calculable de forma fiable» (la cota máxima del motor original sigue disponible).
7. Textos con idiomas distintos al español no se contemplan; traducciones PT de interfaz: `[PENDIENTE]`.

## Propuesta de validación clínica (no ejecutada)
- **Diseño:** estudio de concordancia retrospectivo, textos reales **desidentificados** con aprobación del comité de ética/protección de datos `[PENDIENTE: aprobación]`.
- **Referencia:** doble anotación independiente por ≥2 farmacéuticos de hospital con adjudicación de discrepancias; conjuntos de desarrollo y evaluación separados antes de ver resultados.
- **Medidas:** por variable sensibilidad, VPP, F1, FP clínicamente relevantes, concordancia del nivel de prioridad, tiempo de confirmación por caso, tasa de correcciones del profesional; IC 95 % `[PENDIENTE: cálculo de tamaño muestral]`.
- **Criterios de seguridad:** ninguna propuesta firme errónea que eleve o reduzca la prioridad sin que el profesional lo detecte en la revisión.
