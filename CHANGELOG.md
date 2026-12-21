# Changelog — Hub de Estratificación CMO

Formato SemVer. Las versiones anteriores a 1.0.0 no estaban numeradas y se identifican por su commit.

## Sin publicar — diciembre de 2026
- Design System 0.4.0 (sin publicar): panel común «Extracción asistida de información clínica» (`cmo-extractor-panel.js/.css`, `@layer cmo.components`, clases `.cmo-xp*`) y corrección del alcance de la negación en el núcleo del extractor. Sin cambios de lógica clínica en ninguna herramienta. No modifica `cmo-app-meta` ni el catálogo del hub.

## 1.4.0 — 2026-12-18
- Nueva herramienta en el catálogo: **CMO-Enfermedades Raras** (categoría «Enfermedades raras», `https://ramonmorillo.es/cmoraras/`; submarca `#6a3fa0`, la declarada por la propia herramienta). Añadida también a la tabla de la guía y a su PDF. Las 10 herramientas anteriores no cambian (verificado en `tests/hub.e2e.mjs`). `cmo-app-meta` 1.3.1 → 1.4.0, `releaseDate: "2026-12-18"` (hub, guía y aviso legal).

## 1.3.1 — 2026-11-11
- Guía y PDF: la tabla de herramientas muestra una columna «Dirección» con `https://ramonmorillo.es/<herramienta>/` (enlace clicable), en lugar de las direcciones de github.io. `cmo-app-meta` 1.3.0 → 1.3.1.

## 1.3.0 — 2026-11-11
- Guía de uso descargable en PDF (`guia-de-uso-cmo.pdf`), generada desde `guia.html` con `node scripts/build-guia-pdf.mjs` (estilos de impresión en `@layer cmo.print`). Se retira de la guía el marcador de validación pendiente. `cmo-app-meta` 1.2.0 → 1.3.0.

## 1.2.0 — 2026-11-11
- Nueva página `guia.html` («Guía de uso de las herramientas»): recorrido común en 7 etapas, conceptos clave (pendiente ≠ «No», resultado provisional, modificación profesional, estado de las actuaciones), informe y exportación, datos y navegador, problemas frecuentes y límites. Enlazada desde la navegación del hub. `cmo-app-meta` 1.1.0 → 1.2.0.

## 1.1.0 — 2026-11-11
- Publicación: `cmo-app-meta` 1.0.0 → 1.1.0 y `releaseDate: "2026-11-11"`.
- Núcleo común CMO (Design System 0.3.0): informe único, PDF local y flujo asistencial, y documentación del ecosistema en `docs/ECOSISTEMA_CMO_*.md`.

## 1.0.0 — 2026-10-30
- Publicación: `cmo-app-meta` con `status: "released"` y `releaseDate: "2026-10-30"`.
- Privacidad: se retira Cloudflare Web Analytics; el hub no carga recursos de terceros.
- Aviso legal completo, sin marcadores `[PENDIENTE]`: titular y responsable del tratamiento, contacto, titularidad SEFH de las adaptaciones CMO, «todos los derechos reservados», legislación española y condiciones de GitHub Pages.
- Nueva identidad «CMO Design System» 0.1.0 (sustituye a la paleta de referencia SEFH del commit `1b329fa`).
- Firma de autoría y versión basada en metadatos controlados. Se retiran las fechas «Febrero 2026» y «Septiembre-2026», que no coincidían con el historial.
- Nueva página `legal.html` (aviso legal, privacidad, cookies, condiciones, transparencia y accesibilidad), con pendientes marcados.
- Accesibilidad: enlace de salto, chips con `aria-pressed` y ✓, enlaces externos anunciados, búsqueda `type=search`, 0 infracciones axe.
- `cmo-parity.mjs`: pasos `PICK@`, `TYPE@`, `EACH@` (con `EACHDENS`, `EACHSKIP`) y `DLG` para asistentes con campos obligatorios y confirmación fila a fila (fase 6).
- Sin cambios en el catálogo: mismas 10 herramientas, URLs, categorías y lógica de búsqueda (verificado en `tests/hub.e2e.mjs`).

## Anteriores (sin versión)
- `9369b30` (2026-10-26) Rediseño con la paleta de referencia SEFH. · `786301d` (2026-10-16) Cloudflare Web Analytics. · Primer commit: 2026-03-24.
