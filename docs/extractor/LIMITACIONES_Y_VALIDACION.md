# Limitaciones pendientes y propuesta de validación clínica posterior

## Limitaciones
1. Solo Respiratorio tiene adaptador v3; el panel de la aplicación aún usa v2.0.0 (hay vista compatible `analyzeTextV3()`); falta el panel UX completo (contadores, confirmación individual/por lotes de alta confianza, localizar en texto, deshacer, entrevista, incertidumbre) y el aviso de uso de datos desidentificados en la interfaz.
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
