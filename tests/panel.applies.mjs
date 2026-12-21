// Comprueba la opción `applies(id)` del panel común: las variables que no aplican no se muestran ni cuentan, y reaparecen si pasan a aplicar.
//   node tests/panel.applies.mjs     (Playwright + Chromium; datos sintéticos)
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import assert from 'node:assert/strict'; import {fileURLToPath} from 'node:url'; import {createRequire} from 'node:module';
const require = createRequire(import.meta.url); const {chromium} = require('playwright');
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const HOST = `<!doctype html><html lang="es"><head><meta charset="utf-8"><link rel="stylesheet" href="/cmo-design-system/src/cmo-tokens.css"><link rel="stylesheet" href="/cmo-design-system/src/cmo-components.css"><link rel="stylesheet" href="/cmo-design-system/src/cmo-flow.css"><link rel="stylesheet" href="/cmo-design-system/src/cmo-extractor-panel.css"></head><body><div id="p"></div><script type="module">
import {mountExtractorPanel} from '/cmo-design-system/src/cmo-extractor-panel.js'; import {adapter, YN} from '/tests/fixtures/panel-demo-adapter.js';
const form = new Map(); window.__hidden = new Set(['dm', 'admission']); window.__form = form;
window.__panel = mountExtractorPanel(document.getElementById('p'), {adapter, applies: id => !window.__hidden.has(id), referenceDate: () => '2026-12-21', optionsOf: id => id === 'social' ? null : YN,
 get: id => form.get(id) ?? '', set: (id, v) => { form.set(id, v); return {ok: true}; }, clear: id => form.delete(id), confirmed: () => Object.fromEntries(form)});
</script></body></html>`;
const T = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css'};
const server = http.createServer((q, s) => { const u = decodeURIComponent(q.url.split('?')[0]); if (u === '/host.html') { s.writeHead(200, {'content-type': 'text/html'}); return s.end(HOST); }
  const f = path.join(root, u); if (!f.startsWith(root)) { s.writeHead(403); return s.end(); } fs.readFile(f, (e, d) => { if (e) { s.writeHead(404); return s.end(); } s.writeHead(200, {'content-type': T[path.extname(f)] || 'application/octet-stream'}); s.end(d); }); });
await new Promise(r => server.listen(0, r)); const origin = `http://localhost:${server.address().port}`;
const {TEXT} = await import(new URL('./fixtures/panel-demo-adapter.js', import.meta.url));
const browser = await chromium.launch(); const page = await browser.newPage();
await page.goto(`${origin}/host.html`); await page.fill('.cmo-xp__text', TEXT); await page.click('[data-xp="analyze"]'); await page.waitForSelector('[data-xp-row]');
const rows = () => page.locator('[data-xp-row]').evaluateAll(n => n.map(e => e.dataset.xpRow));
let r = await rows(); assert.ok(!r.includes('dm') && !r.includes('admission'), 'las variables que no aplican no se muestran'); assert.equal(r.length, 5);
assert.match(await page.textContent('.cmo-xp__summary'), /de 5 variables/, 'el total solo cuenta las que aplican');
assert.ok(!/Diabetes|Ingreso reciente/.test(await page.textContent('.cmo-xp__out')), 'ni sus etiquetas ni su entrevista');
await page.click('[data-xp-accept="hta"]'); // el render posterior mantiene el filtro
assert.ok(!(await rows()).includes('dm'));
await page.evaluate(() => { window.__hidden.delete('dm'); }); await page.click('[data-xp-accept="adherence"]'); // al pasar a aplicar, reaparece en el siguiente render
r = await rows(); assert.ok(r.includes('dm') && !r.includes('admission')); assert.equal(r.length, 6);
await browser.close(); server.close(); console.log('applies(): OK');
