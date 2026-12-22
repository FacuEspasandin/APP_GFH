import { calcularMantenimiento, RANGOS, type Borrador, type Molde, type Unidades } from '@gfh/shared-types';

import type { Cifra } from '@/ui/calculadora';
import { intentar, numero } from './molde-comun';

export function moldeHollidaySegar(): Molde {
  return {
    clave: 'holliday-segar',
    titulo: 'Mantenimiento (Holliday-Segar)',
    formula: '100 mL/kg/día hasta 10 kg, 50 de 10 a 20 y 20 el resto · por hora, regla 4-2-1',
    modo: 'corrido',
    campos: [{ tipo: 'numero', clave: 'pesoKg', rotulo: 'Peso', unidad: 'kg', rango: RANGOS.pesoKg }],
    resultado: {
      tipo: 'cifras',
      cifras: [
        { clave: 'mlPorDia', rotulo: 'Por día', unidad: 'mL' },
        { clave: 'mlPorHora', rotulo: 'Por hora (4-2-1)', unidad: 'mL/h' },
      ],
    },
    limite:
      'Pensada para pediatría; no vale en recién nacidos. No incluye pérdidas ni déficits, no ' +
      'elige la solución, y en el adulto o el niño grande puede quedar por encima de lo necesario.',
    acercaDe:
      'Método de Holliday y Segar (1957) para estimar los líquidos de mantenimiento según el peso.',
  };
}

export function calcularHollidaySegarParaMolde(b: Borrador, _u: Unidades): Record<string, Cifra> {
  const peso = numero(b.pesoKg);
  const r = peso === undefined ? null : intentar(() => calcularMantenimiento(peso));
  return { mlPorDia: { valor: r?.mlPorDia ?? null }, mlPorHora: { valor: r?.mlPorHora421 ?? null } };
}
