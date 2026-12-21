#!/usr/bin/env node
// Genera la matriz consolidada de cobertura de extracción a partir de los adaptadores (no inventa datos).
// Uso: node cmo-coverage-matrix.mjs <config.json> [--json]   (config: [{name, adapter, adapterExport?}])
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const cfg = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const out = [];
for (const t of cfg) {
  const ad = (await import(pathToFileURL(t.adapter).href))[t.adapterExport || 'adapter'];
  const vars = Array.isArray(ad.variables) ? ad.variables : Object.values(ad.variables);
  out.push({tool: t.name, adapter: ad.id || '', version: ad.version || '', variables: vars.map((v) => ({
    id: v.id, label: v.label || '', dimension: v.dimension || '', kind: v.kind || '', resolution: v.resolution || '',
    rules: (v.rules || []).length,
    negated: (v.rules || []).filter((r) => r.whenNegated).map((r) => `${r.id}→${r.whenNegated}`),
  }))});
}
if (process.argv.includes('--json')) { process.stdout.write(JSON.stringify(out)); process.exit(0); }
const cell = (s) => String(s).replace(/\|/g, '/');
for (const o of out) {
  const c = {}; for (const v of o.variables) c[v.resolution || 'n/d'] = (c[v.resolution || 'n/d'] || 0) + 1;
  process.stdout.write(`\n### ${o.tool} — ${o.variables.length} variables (${Object.entries(c).map(([k, n]) => `${k}: ${n}`).join(', ')})\n\n| Variable | Etiqueta | Dimensión | Tipo | Resolución | Reglas | whenNegated explícito |\n|---|---|---|---|---|---|---|\n`);
  for (const v of o.variables) process.stdout.write(`| \`${v.id}\` | ${cell(v.label)} | ${cell(v.dimension)} | ${cell(v.kind)} | ${cell(v.resolution)} | ${v.rules} | ${cell(v.negated.join(', ') || '—')} |\n`);
}
