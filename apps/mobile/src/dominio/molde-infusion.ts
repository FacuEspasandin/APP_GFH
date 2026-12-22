import { calcularInfusion, RANGOS, type Borrador, type Molde, type Unidades } from '@gfh/shared-types';

import type { Cifra } from '@/ui/calculadora';
import { intentar, numero } from './molde-comun';

export function moldeInfusion(): Molde {
  return {
    clave: 'infusion',
    titulo: 'Infusión y goteo',
    formula: 'mL/h = volumen / horas · gotas/min = mL/h × gotas por mL / 60',
    modo: 'corrido',
    campos: [
      { tipo: 'numero', clave: 'volumenMl', rotulo: 'Volumen a pasar', unidad: 'mL', rango: RANGOS.volumenMl },
      { tipo: 'numero', clave: 'horas', rotulo: 'En cuánto tiempo', unidad: 'horas', rango: RANGOS.horasInfusion },
      {
        tipo: 'opcion',
        clave: 'gotero',
        rotulo: 'Gotero',
        opciones: [
          { valor: '20', etiqueta: 'Macro · 20 gotas/mL' },
          { valor: '60', etiqueta: 'Micro · 60 gotas/mL' },
        ],
      },
    ],
    resultado: {
      tipo: 'cifras',
      cifras: [
        { clave: 'mlPorHora', rotulo: 'Velocidad', unidad: 'mL/h' },
        { clave: 'gotasPorMin', rotulo: 'Goteo', unidad: 'gotas/min' },
      ],
    },
    limite:
      'No dice si ese volumen o esa velocidad son adecuados para el paciente. El factor de ' +
      'goteo cambia según el equipo: confirmalo en el envase.',
    acercaDe:
      'Cuentas de enfermería para programar una bomba o ajustar un goteo por gravedad.',
  };
}

export function calcularInfusionParaMolde(b: Borrador, _u: Unidades): Record<string, Cifra> {
  const volumen = numero(b.volumenMl);
  const horas = numero(b.horas);
  const gotero = numero(b.gotero);
  const r =
    volumen === undefined || horas === undefined
      ? null
      : intentar(() => calcularInfusion(volumen, horas, gotero ?? 20));
  return {
    mlPorHora: { valor: r?.mlPorHora ?? null },
    gotasPorMin:
      gotero === undefined
        ? { valor: null, porQueNo: 'elegí el gotero' }
        : { valor: r?.gotasPorMin ?? null },
  };
}
