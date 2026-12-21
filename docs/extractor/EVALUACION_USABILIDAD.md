# Evaluación de usabilidad del panel «Extracción asistida de información clínica» — diciembre de 2026

**Alcance y límites.** Esto es una evaluación **técnica automatizada** más una revisión heurística del equipo de desarrollo. **No es una prueba con usuarios** y no mide satisfacción, carga cognitiva, tiempo de tarea ni errores humanos. Datos sintéticos. Reproducible con `node tests/panel.usability.mjs [--json]` (Playwright + Chromium; adaptador sintético `tests/fixtures/panel-demo-adapter.js`).

## 1. Datos objetivos (componente común, 4 anchos: 1280, 768, 375 y 320 px)
| Medición | Antes de los ajustes | Después |
|---|---|---|
| Desbordamiento horizontal de página tras analizar | Sí, en los 4 anchos (el `textarea` sobrepasaba 13 px en 375 px; ver nota) | No |
| Controles con lado < 24 px (WCAG 2.2 AA, 2.5.8) | 1 (casilla de revisión: 13 px) | 0 (mín. 24 px) |
| Controles con altura < 44 px (referencia de buenas prácticas, no requisito AA) | 19 de 23 | 19 de 23 `[PENDIENTE: decidir si se amplía]` |
| Foco perdido al `<body>` tras aceptar una propuesta | 2 de 6 aceptaciones | 0 de 6 |
| Controles sin indicador de foco visible | 0 | 0 |
| Contraste mínimo de las insignias de estado (texto/fondo) | 5,92:1 | 5,92:1 |
| Peticiones a hosts externos / errores JS | 0 / 0 | 0 / 0 |
| Tarea solo con teclado (pegar texto → analizar → decidir 6 propuestas, una exige elegir respuesta) | alcanzable | alcanzable: 48 pulsaciones de tecla (incluye 3 por la selección manual) |
Nota: el desbordamiento se producía por la falta de `box-sizing: border-box` en `.cmo-xp__text` cuando el contenedor no lleva `.cmo-scope`; hoy el panel no depende de ello.

Ajustes realizados (solo interfaz; sin lógica clínica): `box-sizing` del cuadro de texto; casilla de «He revisado la evidencia…» a 24 px y sin encogerse; si la fila decidida queda en un bloque plegado, el foco pasa a la siguiente fila pendiente o al resumen.

## 2. Interpretación (revisión heurística del equipo; no son datos de usuarios)
- A favor: estado comunicado con icono y texto (no solo color); la evidencia se muestra literal y resaltada; ninguna propuesta se incorpora sin acción explícita; el texto pegado se borra tras analizar; rechazo, edición y deshacer disponibles.
- Fricción previsible: 48 pulsaciones por teclado para 6 variables escalan con el número de variables (los modelos tienen 13–32); la confirmación en bloque existe pero está restringida a propuestas explícitas y exige marcar «He revisado la evidencia», lo que es deliberado por seguridad clínica.
- Incertidumbre: no sé si el equilibrio entre seguridad (confirmación explícita) y carga de trabajo es aceptable en consulta real; solo una prueba con farmacéuticos puede responderlo.
- Alcance: se midió el componente con un adaptador sintético; cada herramienta lo integra en su propio flujo (pasos, cabecera, impresión) y esas integraciones **no** se han medido una a una. Los e2e por herramienta cubren el flujo, no la usabilidad.

## 3. Recomendaciones
1. (Hecho) Los tres ajustes se propagaron a las 10 herramientas que usan el panel común (re-sincronización del DS 0.4.0 con `tools/cmo-ds-sync.mjs`; pruebas unitarias y e2e en verde en cada una; `--check` íntegro). **Enfermedades Raras** usa su propio panel con puente local y no incorpora el componente común, por lo que no recibe estos ajustes: Se midió con `scripts/usability-panel.mjs` del repositorio de Raras y se aplicaron los mismos dos ajustes (foco y casilla de 24 px): el foco se perdía en 16 de 16 aceptaciones por teclado y la tarea completa pasó de 224 pulsaciones (con 2 filas sin decidir) a 68 pulsaciones con las 18 filas decididas (detalle en el `docs/EVALUACION_EXTRACTOR.md` de Raras). Es un panel duplicado del común: `[PENDIENTE: decidir si Raras migra al componente común]`.
2. Probar el panel con lector de pantalla real (NVDA/VoiceOver): `aria-live` presente, no verificado con tecnología asistiva.
3. Prueba con usuarios (protocolo propuesto, `[PENDIENTE: aprobación y reclutamiento]`): 5–8 farmacéuticos de consultas externas; texto sintético o seudonimizado autorizado; tareas: (a) analizar y decidir todas las propuestas, (b) corregir una propuesta errónea, (c) deshacer una decisión, (d) localizar la evidencia de una variable ámbar; medir éxito de tarea, tiempo, errores/propuestas aceptadas sin leer la evidencia (observación), y cuestionario SUS más comentarios abiertos. Fijar criterios de éxito **antes** de la prueba; no se proponen umbrales aquí por no existir línea base.
4. Valorar ampliar objetivos táctiles a 44 px en móvil si se usa en tableta/móvil durante la consulta.
