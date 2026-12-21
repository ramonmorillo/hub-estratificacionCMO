# Auditoría de alcance de negación y reglas `whenNegated` — diciembre de 2026

Prueba de estrés **sintética** con `cmo-design-system/tools/cmo-negation-audit.mjs`. No es validación clínica ni sustituye la revisión por farmacéuticos. No modifica ninguna regla, peso, punto de corte ni clasificación.

## 1. Datos objetivos
- Método: de cada banco sintético se recogen las propuestas firmes no negadas (regla, fragmento, valor). Cada fragmento se inserta en 12 plantillas de «afirmado pese a negación cercana» (otra frase, «sin …, con …», «no …, pero …», «descartada otra …», «sin …, actualmente …», etc.) y se compara con un control (fragmento solo). Valor firme distinto del control = **inversión**; rebaja de firme a revisión = **pérdida de sensibilidad**.
- Cobertura: 10 herramientas JS con el arnés directo; Coagulopatías (TypeScript) con el mismo arnés ejecutado bajo vitest (fichero de prueba temporal, no versionado).
- Reglas muestreadas / pérdidas de sensibilidad: Coagulopatías 46/4 · Respiratorio 31/4 · RCV 15/0 · EM 32/2 · VIH 21/2 · Migraña 28/0 · Inmunomediadas 39/7 · Pediatría 28/2 · Oncohematología 27/5 · VHB/VHD 28/1 · Raras 34/9.
- Inversiones firmes hacia **«No»** en menciones afirmadas: **0** en todas las herramientas.
- Inversiones hacia afirmativo: casi todas con la plantilla «Sin X previo, actualmente Y» (el cue «actualmente» da valor firme; el control era ámbar): Inmunomediadas (`embarazada.2`, `modificacion_regimen.1`), Oncohematología (`pregnancy.2`, `regimenModification.1`), VHB/VHD (`cirrosis_descompensada.1–.4`), Coagulopatías (`bleeds.1`, «Sin …, bajo …: 5 hemartrosis espontáneas al año» → «sí» firme; control ámbar). Pérdidas de Coagulopatías: `lifestyle_cv.2` (plantilla «no …, pero …») y `advanced_therapy.1` (plantilla «sin …, con …»), ambas a ámbar/gris.
- Negación verdadera («No presenta», «Niega», «Sin»): 162 firmes, 120 revisión, 33 grises en las 10 herramientas JS; Coagulopatías: 38 firmes, 17 revisión, 1 gris.
- Defecto real (1): VHB/VHD `patientType`: «No hay dudas diagnósticas: VHB-VHD.» devolvía VHB firme porque `exclude` y `vhdStatus()` evaluaban la negación sobre toda la frase.

## 2. Interpretación
- El riesgo clínicamente relevante (afirmación convertida en «No» firme) no aparece en el banco de estrés; las pérdidas son rebajas a revisión, es decir, el lado seguro.
- Las inversiones hacia afirmativo con «actualmente» son plausiblemente correctas semánticamente, pero conviene revisión profesional por afectar a variables como embarazo o cirrosis descompensada.
- La muestra procede de los propios bancos sintéticos: no demuestra ausencia de fallos con texto real.

## 3. Corrección aplicada
- VHB/VHD (`extractor/adapter.js`, commit 0e41e8a en `claude/clinical-extractor-pilot`): la negación de VHD se evalúa por cláusula. «No hay dudas: VHB-VHD» queda ahora sin valor firme (gris) en lugar de VHB firme; es extracción, `patientType` no puntúa. Prueba de regresión añadida; evaluación sin cambios (98,7 %, 151/153).

## 4. Recomendaciones / pendientes
1. (Hecho) Coagulopatías auditada: 0 inversiones a «No» firme; 1 inversión afirmativa y 4 pérdidas, sin defectos que exijan corrección.
2. Revisión por farmacéuticos de las reglas con inversión afirmativa y de las 9 pérdidas de Raras.
3. Ampliar plantillas («sin fiebre, con o sin tos», negación de incertidumbre) y probar con textos anonimizados reales bajo protocolo aprobado. `[PENDIENTE: validación clínica]`
