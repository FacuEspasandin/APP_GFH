/**
 * Los controles que puede pedir una ficha, en el orden en que se listan.
 * El enum `TipoControl` del esquema tiene que coincidir.
 */
export const TIPOS_CONTROL = [
  'INR',
  'NIVELES_PLASMATICOS',
  'FUNCION_RENAL',
  'POTASEMIA',
  'NATREMIA',
  'CALCEMIA',
  'HEPATOGRAMA',
  'TSH',
  'HEMOGRAMA',
  'CPK',
  'ECG',
  'VITAMINA_B12',
  'RADIOGRAFIA_TORAX',
  'OFTALMOLOGICO',
  'CLINICO',
] as const;

export type TipoControl = (typeof TIPOS_CONTROL)[number];

export const TITULO_CONTROL: Record<TipoControl, string> = {
  INR: 'INR',
  NIVELES_PLASMATICOS: 'Niveles plasmáticos',
  FUNCION_RENAL: 'Función renal',
  POTASEMIA: 'Potasemia',
  NATREMIA: 'Natremia',
  CALCEMIA: 'Calcemia',
  HEPATOGRAMA: 'Hepatograma',
  TSH: 'Función tiroidea',
  HEMOGRAMA: 'Hemograma',
  CPK: 'CPK y síntomas musculares',
  ECG: 'ECG',
  VITAMINA_B12: 'Vitamina B12',
  RADIOGRAFIA_TORAX: 'Radiografía de tórax',
  OFTALMOLOGICO: 'Control oftalmológico',
  CLINICO: 'Control clínico',
};
