// Evaluación de usabilidad AUTOMATIZADA del panel común (mediciones objetivas; NO sustituye una prueba con usuarios).
//   node tests/panel.usability.mjs [--json]      Requiere Playwright con Chromium. Datos sintéticos.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import {fileURLToPath} from 'node:url'; import {createRequire} from 'node:module';
const require = createRequire(import.meta.url); const {chromium} = require('playwright');
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const T = {'.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml'};
const HOST = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Demo panel</title>
<link rel="stylesheet" href="/cmo-design-system/src/cmo-tokens.css"><link rel="stylesheet" href="/cmo-design-system/src/cmo-components.css"><link rel="stylesheet" href="/cmo-design-system/src/cmo-flow.css"><link rel="stylesheet" href="/cmo-design-system/src/cmo-extractor-panel.css"></head>
<body><main><div id="p"></div></main><script type="module">
import {mountExtractorPanel} from '/cmo-design-system/src/cmo-extractor-panel.js'; import {adapter, YN} from '/tests/fixtures/panel-demo-adapter.js';
const form = new Map(); window.__form = form;
mountExtractorPanel(document.getElementById('p'), {adapter, referenceDate: () => '2026-12-21', optionsOf: id => id === 'social' ? null : YN,
 get: id => form.get(id) ?? '', set: (id, v) => { form.set(id, v); return {ok: true}; }, clear: id => form.delete(id), confirmed: () => Object.fromEntries(form)});
</script></body></html>`;
const server = http.createServer((q, s) => { const u = decodeURIComponent(q.url.split('?')[0]); if (u === '/host.html') { s.writeHead(200, {'content-type': 'text/html'}); return s.end(HOST); }
  const f = path.join(root, u); if (!f.startsWith(root)) { s.writeHead(403); return s.end(); } fs.readFile(f, (e, d) => { if (e) { s.writeHead(404); return s.end(); } s.writeHead(200, {'content-type': T[path.extname(f)] || 'application/octet-stream'}); s.end(d); }); });
await new Promise(r => server.listen(0, r)); const origin = `http://localhost:${server.address().port}`;
const {TEXT} = await import(new URL('./fixtures/panel-demo-adapter.js', import.meta.url));
const browser = await chromium.launch(); const results = [];
for (const [name, w, h] of [['escritorio', 1280, 900], ['tableta', 768, 1024], ['móvil', 375, 700], ['reflujo 320 px (≈400 % zoom)', 320, 640]]) {
  const page = await (await browser.newContext({viewport: {width: w, height: h}})).newPage(); const errors = [], net = [];
  page.on('pageerror', e => errors.push(String(e))); page.on('request', r => { if (!r.url().startsWith(origin)) net.push(r.url()); });
  await page.goto(`${origin}/host.html`); await page.waitForSelector('.cmo-xp');
  await page.fill('.cmo-xp__text', TEXT); await page.click('[data-xp="analyze"]'); await page.waitForSelector('[data-xp-accept]');
  const m = await page.evaluate(() => {
    const vis = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
    const ctl = [...document.querySelectorAll('.cmo-xp button, .cmo-xp select, .cmo-xp input, .cmo-xp textarea')].filter(vis);
    const sizes = ctl.map(e => { const r = e.getBoundingClientRect(); return {h: Math.round(r.height), w: Math.round(r.width)}; });
    const lum = c => { const [r, g, b] = c.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
    const bg = e => { for (let n = e; n; n = n.parentElement) { const c = getComputedStyle(n).backgroundColor; if (!/rgba\(0, 0, 0, 0\)|transparent/.test(c)) return c; } return 'rgb(255,255,255)'; };
    const ratio = e => { const a = lum(getComputedStyle(e).color), b = lum(bg(e)); return (Math.max(a, b) + .05) / (Math.min(a, b) + .05); };
    const badges = [...document.querySelectorAll('.cmo-xp__badge')].map(b => +ratio(b).toFixed(2));
    return {overflowX: document.documentElement.scrollWidth > document.documentElement.clientWidth, controls: ctl.length,
      below24: sizes.filter(s => s.h < 24 || s.w < 24).length, below44: sizes.filter(s => s.h < 44).length, minH: Math.min(...sizes.map(s => s.h)),
      minBadgeContrast: Math.min(...badges), badgeCount: badges.length, tableWidth: document.querySelector('.cmo-xp__out table')?.scrollWidth ?? null, outWidth: document.querySelector('.cmo-xp__out')?.clientWidth ?? null};
  });
  // Tarea solo con teclado: desde el textarea, Tab hasta el botón «Analizar», y confirmar todas las propuestas con Enter.
  await page.reload(); await page.waitForSelector('.cmo-xp'); await page.focus('.cmo-xp__text'); await page.keyboard.insertText(TEXT);
  let tabs = 0, reached = false; for (; tabs < 10; ) { await page.keyboard.press('Tab'); tabs++; if (await page.evaluate(() => document.activeElement?.dataset?.xp === 'analyze')) { reached = true; break; } }
  await page.keyboard.press('Enter'); await page.waitForSelector('[data-xp-accept]');
  const nAccept = await page.locator('[data-xp-accept]').count(); let keys = 2 /* Tab hasta «Analizar» y Enter */, lost = 0, noFocusStyle = 0, decided = 0, selects = 0;
  for (let i = 0; i < 150 && await page.locator('[data-xp-accept]').count() > 0; i++) {
    await page.keyboard.press('Tab'); keys++;
    const info = await page.evaluate(() => { const e = document.activeElement; if (!e?.dataset?.xpAccept) return null; const sel = e.closest('tr').querySelector('select'); const s = getComputedStyle(e); return {id: e.dataset.xpAccept, empty: sel && sel.value === '', focus: (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0) || s.boxShadow !== 'none'}; });
    if (!info) continue; if (!info.focus) noFocusStyle++;
    if (info.empty) { await page.keyboard.press('Shift+Tab'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Tab'); keys += 3; selects++; }
    await page.keyboard.press('Enter'); keys++; decided++;
    if (await page.evaluate(() => document.activeElement === document.body)) lost++;
  }
  const form = await page.evaluate(() => Object.fromEntries(window.__form));
  results.push({vista: name, ancho: w, ...m, teclado: {tabsHastaAnalizar: tabs, alcanzaAnalizar: reached, propuestasAceptables: nAccept, aceptadas: decided, conSeleccionManual: selects, pulsacionesTotalesTarea: keys, focoPerdidoTrasAceptar: lost, sinIndicadorDeFoco: noFocusStyle, valoresEnFormulario: Object.keys(form).length}, erroresJS: errors.length, peticionesExternas: net.length});
  await page.context().close();
}
await browser.close(); server.close();
if (process.argv.includes('--json')) console.log(JSON.stringify(results, null, 1)); else for (const r of results) console.log(JSON.stringify(r));
