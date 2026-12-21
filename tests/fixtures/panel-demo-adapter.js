// Adaptador SINTÉTICO mínimo para evaluar la interfaz del panel común (no es ninguna herramienta clínica real).
export const TEXT = 'Paciente con hipertensión arterial y diabetes tipo 2. Niega tabaquismo. Posible insuficiencia renal. Ingresó hace 3 meses por descompensación. Refiere mala adherencia a su tratamiento.';
const yn = (id, label, re, extra = {}) => ({ id, label, dimension: 'clinical', resolution: 'extractable', rules: [{ id: `${id}.1`, re, value: 'yes', ...extra }] });
export const adapter = {
  id: 'panel-demo', name: 'Adaptador de demostración de interfaz', version: '0.0.1',
  vocabulary: ['hipertension', 'diabetes', 'insuficiencia', 'adherencia'],
  variables: [
    yn('hta', 'Hipertensión arterial', /\bhipertension(?:\s+arterial)?\b/),
    yn('dm', 'Diabetes', /\bdiabetes(?:\s+tipo\s+[12])?\b/),
    yn('renal', 'Insuficiencia renal', /\binsuficiencia\s+renal\b/),
    yn('smoking', 'Tabaquismo activo', /\btabaquismo\b/, { whenNegated: 'no' }),
    yn('admission', 'Ingreso reciente', /\bingres[oó]\b/),
    yn('adherence', 'Falta de adherencia', /\bmala\s+adherencia\b/),
    { id: 'social', label: 'Apoyo social', dimension: 'social', resolution: 'manual', rules: [] },
  ],
};
export const YN = { type: 'choice', options: [{ value: 'yes', label: 'Sí' }, { value: 'no', label: 'No' }] };
