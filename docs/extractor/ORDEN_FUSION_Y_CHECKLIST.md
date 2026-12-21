# Orden de fusión y lista de comprobación de los 12 PR (diciembre de 2026)

Estado: los 12 PR están en **borrador**, con la CI en verde. Este documento es una propuesta de trabajo; la decisión de fusionar y publicar es del autor. Nada de lo que sigue se ha ejecutado.

## 1. Datos objetivos (comprobados en GitHub y en los repositorios)

- Ningún PR se ha fusionado. Todos son borradores con CI en verde.
- **Despliegue automático al fusionar:** Coagulopatías (`deploy.yml`) y Oncohematología (`pages.yml`) despliegan a GitHub Pages en cada `push` a `main`. Fusionar esos dos PR **publica**.
- En los otros repositorios solo hay `ci.yml`. **No he podido leer la configuración de Pages** (la API la deniega en esta sesión); por tanto no sé si publican desde `main` sin workflow. `[PENDIENTE: comprobar en Settings → Pages de cada repositorio]`
- Inmunomediadas y Pediatría **no tienen rama `main`**: su rama por defecto es `claude/dazzling-wozniak-p1sx1g` y `claude/awesome-cray-vilcvr`. Los PR anteriores también apuntaban ahí. La base del PR es, por tanto, la única posible.
- Ninguna herramienta modifica el motor clínico (`docs/CMO-CLINICAL-SAFETY.md`). En Inmunomediadas, `config.js`, `cmo-engine.js`, `needs-mapper.js`, `interventions-catalog.js` y `heuristic-extraction.js` están protegidos por huella SHA-256 en los tests.
- Cada herramienta usa una copia **fijada** del sistema de diseño; no hay dependencia entre repositorios.

## 2. Orden propuesto (interpretación)

| Orden | PR | Motivo |
|---|---|---|
| 1 | hub #33 | Fuente canónica del DS 0.4.0 y de la documentación. Sin despliegue automático conocido. |
| 2 | Raras #2 | Migración al panel común; probar primero el tipo de cambio de mayor alcance en una herramienta aislada. |
| 3 | VHB/VHD #21, VIH #19, RCV #10, EM #11 | Cambios homogéneos (adaptador + panel + DS). RCV además retira el módulo remoto. |
| 4 | Respiratorio #13, Migraña #17, Pediatría #11 | Incluyen `dist`/páginas regeneradas: revisar que el diff generado no arrastre nada ajeno. |
| 5 | Inmunomediadas #11 | El mayor (14 commits): paso 3 retirado, informe corregido, políticas reescritas con `[PENDIENTE]`. Fusionar tras tu revisión de los textos. |
| 6 | Oncohematología #11, Coagulopatías #13 | **Publican al fusionar.** Dejarlos para el final y fusionar solo cuando se quiera publicar. |

Alternativa razonable: fusionar los PR 1–5 y retener 6 hasta decidir la publicación. No hay dependencia técnica que obligue a un orden estricto.

## 3. Lista de comprobación común (por PR)

1. **CI en verde** (pruebas, build, E2E; en Onco, Pediatría, Respiratorio y Migraña, `dist`/páginas sincronizados).
2. **Diff acotado:** adaptador/panel/DS y documentación. Ningún cambio en pesos, puntos de corte, reglas de clasificación ni prioridades.
3. **Ficheros clínicos protegidos:** si el repositorio tiene huella SHA-256 de ficheros clínicos, la prueba pasa sin haber actualizado esas huellas (RCV actualizó solo `config.js` y retiró la entrada del servicio remoto).
4. **Privacidad:** sin peticiones de red nuevas, sin almacenamiento del texto clínico (prueba de privacidad en verde).
5. **Marcadores `[PENDIENTE: …]`:** revisarlos y decidir cuáles se cierran antes de fusionar.
6. **Versión/fecha:** `releaseDate` y `CHANGELOG` figuran como «Sin publicar»; fusionar no declara una versión.
7. **Autoría y referencias MAPEX-SEFH:** sin cambios.
8. **Prueba manual breve** (5 min): pegar un texto sintético, comprobar que el panel propone con evidencia, que nada se confirma sin acción, y que «Nueva estratificación» limpia todo.

## 4. Comprobaciones específicas

| PR | Revisar además |
|---|---|
| hub #33 | `node --test cmo-design-system/tests/*.mjs` (92) y `cmo-release-check` («Apto.»). Documentos en `docs/extractor/`. |
| VHB/VHD #21 | Corrección de negación por cláusula en `patientType`; la evaluación sintética se mantiene en 98,7 % (151/153). |
| VIH #19, EM #11, Onco #11, Pediatría #11, Migraña #17, Respiratorio #13 | Adaptador y panel; en los que llevan `dist`, que el diff generado coincida con las fuentes. |
| Coagulopatías #13 | Filtro por patología (`appliesTo`): el panel solo muestra variables aplicables. **Publica al fusionar.** |
| RCV #10 | Módulo remoto y `extractionEndpointUrl` retirados; huellas actualizadas solo en `config.js` y entrada del servicio. |
| Raras #2 | Migración al panel común; retirados `extractor-bridge.js` y el panel propio. Revisar el estado ○ de «mención no atribuible» y la acción «revertir». |
| Inmunomediadas #11 | Flujo de 6 pasos; informe de extracción; `AI_POLICY.md` y `PRIVACY.md` reescritos (`[PENDIENTE: revisión del autor]`: texto legal y cabecera de versión). Base: rama por defecto. |

## 5. Tras fusionar

- Ejecutar de nuevo la CI en la rama base y, en los repositorios con despliegue, abrir la URL publicada y repetir la prueba manual del punto 8.
- Borrar las ramas de trabajo (`claude/clinical-extractor-pilot`, `claude/modest-lamport-8bdei1`) solo cuando ya no se necesiten.

## 6. Incertidumbres

- Configuración real de GitHub Pages por repositorio (ver sección 1).
- Las cifras de pruebas son las de la última ejecución en esta sesión, no una ejecución nueva.
- La evaluación es sintética: **no es validación clínica**. La validación con textos reales anonimizados requiere un protocolo aprobado.
