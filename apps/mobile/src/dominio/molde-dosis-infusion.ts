import { calcularVelocidadPorDosis, RANGOS, type Borrador, type Molde, type Unidades } from '@gfh/shared-types';

import type { Cifra } from '@/ui/calculadora';
import { intentar, numero } from './molde-comun';

export function moldeDosisInfusion(): Molde {
  return {
    clave: 'dosis-infusion',
    titulo: 'Dosis en infusión',
    formula: 'mL/h = mcg/kg/min × peso × 60 / concentración (mcg/mL)',
    modo: 'corrido',
    campos: [
      { tipo: 'numero', clave: 'dosis', rotulo: 'Dosis indicada', unidad: 'mcg/kg/min', rango: RANGOS.dosisMcgKgMin },
      { tipo: 'numero', clave: 'pesoKg', rotulo: 'Peso', unidad: 'kg', rango: RANGOS.pesoKg },
      { tipo: 'numero', clave: 'drogaMg', rotulo: 'Fármaco en la solución', unidad: 'mg', rango: RANGOS.drogaMg },
      { tipo: 'numero', clave: 'volumenMl', rotulo: 'Volumen de la solución', unidad: 'mL', rango: RANGOS.volumenMl },
    ],
    resultado: {
      tipo: 'cifras',
      cifras: [
        { clave: 'mlPorHora', rotulo: 'Velocidad', unidad: 'mL/h' },
        { clave: 'concentracion', rotulo: 'Concentración', unidad: 'mcg/mL' },
      ],
    },
    limite:
      'No dice qué dosis corresponde ni si la dilución es compatible: convierte la dosis que ' +
      'indicaste en la velocidad de la bomba. Verificá el resultado antes de programarla.',
    acercaDe: 'Conversión de una dosis por peso y por minuto a la velocidad de una bomba de infusión.',
  };
}

export function calcularDosisInfusionParaMolde(b: Borrador, _u: Unidades): Record<string, Cifra> {
  const dosis = numero(b.dosis);
  const peso = numero(b.pesoKg);
  const droga = numero(b.drogaMg);
  const volumen = numero(b.volumenMl);
  const r =
    dosis === undefined || peso === undefined || droga === undefined || volumen === undefined
      ? null
      : intentar(() => calcularVelocidadPorDosis(dosis, peso, droga, volumen));
  return {
    mlPorHora: { valor: r?.mlPorHora ?? null },
    concentracion: { valor: r?.concentracionMcgMl ?? null },
  };
}
