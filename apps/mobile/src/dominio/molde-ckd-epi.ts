import { calcularCkdEpi2021, OPCIONES_SEXO, RANGOS, type Borrador, type Molde, type Unidades } from '@gfh/shared-types';

import type { Cifra } from '@/ui/calculadora';
import { intentar, numero } from './molde-comun';

export function moldeCkdEpi(): Molde {
  return {
    clave: 'ckd-epi',
    titulo: 'Filtrado glomerular (CKD-EPI)',
    formula: 'CKD-EPI creatinina 2021, sin coeficiente de raza',
    modo: 'corrido',
    campos: [
      { tipo: 'numero', clave: 'edadAnios', rotulo: 'Edad', unidad: 'años', rango: RANGOS.edadAnios },
      { tipo: 'numero', clave: 'creatininaMgDl', rotulo: 'Creatinina', unidad: 'mg/dL', rango: RANGOS.creatininaMgDl },
      {
        tipo: 'opcion',
        clave: 'sexo',
        rotulo: 'Sexo biológico',
        opciones: OPCIONES_SEXO.map((o) => ({ valor: o.valor, etiqueta: o.sigla })),
      },
    ],
    resultado: {
      tipo: 'anillo',
      unidad: 'mL/min/1,73 m²',
      maximo: 120,
      tramos: [
        { hasta: 14.9, rotulo: 'G5 · falla renal', color: 'grave' },
        { hasta: 29.9, rotulo: 'G4 · severo', color: 'grave' },
        { hasta: 44.9, rotulo: 'G3b · moderado-severo', color: 'media' },
        { hasta: 59.9, rotulo: 'G3a · leve-moderado', color: 'media' },
        { hasta: 89.9, rotulo: 'G2 · leve', color: 'ok' },
        { hasta: Infinity, rotulo: 'G1 · normal', color: 'ok' },
      ],
    },
    limite:
      'No es el valor con el que se ajustan las dosis: para eso se usa el clearance de ' +
      'Cockcroft-Gault, que es el que usa GFH en el paciente. Sólo adultos, con función renal estable.',
    acercaDe:
      'Ecuación de la National Kidney Foundation (2021). El manual de enfermedad renal crónica ' +
      'del MSP la usa para estimar el filtrado.',
  };
}

export function calcularCkdEpiParaMolde(b: Borrador, _u: Unidades): Record<string, Cifra> {
  const edad = numero(b.edadAnios);
  const creatinina = numero(b.creatininaMgDl);
  const sexo = b.sexo;
  if (edad === undefined || creatinina === undefined || sexo === undefined) {
    return { valor: { valor: null } };
  }
  if (sexo !== 'M' && sexo !== 'F') {
    return { valor: { valor: null, porQueNo: 'la ecuación sólo está definida para sexo femenino o masculino' } };
  }
  if (edad < 18) return { valor: { valor: null, porQueNo: 'no aplica a menores de 18 años' } };
  return { valor: { valor: intentar(() => calcularCkdEpi2021(creatinina, edad, sexo)) } };
}
