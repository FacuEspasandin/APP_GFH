import { calcularReposicionQuemado, RANGOS, type Borrador, type Molde, type Unidades } from '@gfh/shared-types';

import type { Cifra } from '@/ui/calculadora';
import { intentar, numero } from './molde-comun';

export function moldeQuemados(): Molde {
  return {
    clave: 'quemados',
    titulo: 'Reposición en quemados',
    formula: 'Factor × peso × % de superficie quemada · la mitad en las primeras 8 h',
    modo: 'corrido',
    campos: [
      { tipo: 'numero', clave: 'pesoKg', rotulo: 'Peso', unidad: 'kg', rango: RANGOS.pesoKg },
      {
        tipo: 'numero',
        clave: 'superficie',
        rotulo: 'Superficie quemada',
        unidad: '%',
        rango: RANGOS.superficieQuemadaPct,
      },
      {
        tipo: 'opcion',
        clave: 'factor',
        rotulo: 'Factor',
        ayuda: '2 mL: American Burn Association. 4 mL: Parkland.',
        opciones: [
          { valor: '2', etiqueta: '2 mL · ABA' },
          { valor: '4', etiqueta: '4 mL · Parkland' },
        ],
      },
    ],
    resultado: {
      tipo: 'cifras',
      cifras: [
        { clave: 'total', rotulo: 'Total en 24 h', unidad: 'mL' },
        { clave: 'primeras', rotulo: 'Primeras 8 h', unidad: 'mL/h' },
        { clave: 'siguientes', rotulo: 'Siguientes 16 h', unidad: 'mL/h' },
      ],
    },
    limite:
      'Es el punto de partida: se ajusta por diuresis y clínica. Las 8 horas se cuentan desde la ' +
      'quemadura, no desde la llegada. Sólo quemaduras de espesor parcial o total, en adultos; en ' +
      'niños cambian el factor y se suma el mantenimiento.',
    acercaDe:
      'Cristaloides (Ringer lactato) de las primeras 24 horas. La guía de la American Burn ' +
      'Association propone empezar con 2 mL; la fórmula de Parkland usa 4.',
  };
}

export function calcularQuemadosParaMolde(b: Borrador, _u: Unidades): Record<string, Cifra> {
  const peso = numero(b.pesoKg);
  const superficie = numero(b.superficie);
  if (b.factor !== '2' && b.factor !== '4') {
    const porQueNo = 'elegí el factor';
    return {
      total: { valor: null, porQueNo },
      primeras: { valor: null, porQueNo },
      siguientes: { valor: null, porQueNo },
    };
  }
  const factor = b.factor === '2' ? 2 : 4;
  const r =
    peso === undefined || superficie === undefined
      ? null
      : intentar(() => calcularReposicionQuemado(peso, superficie, factor));
  return {
    total: { valor: r?.totalMl ?? null },
    primeras: { valor: r?.mlPorHoraPrimerasOcho ?? null },
    siguientes: { valor: r?.mlPorHoraSiguientes ?? null },
  };
}
