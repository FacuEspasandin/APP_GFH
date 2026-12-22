import { corregirFenitoina, RANGOS, type Borrador, type Molde, type Unidades } from '@gfh/shared-types';

import type { Cifra } from '@/ui/calculadora';
import { intentar, numero } from './molde-comun';

export function moldeFenitoina(): Molde {
  return {
    clave: 'fenitoina',
    titulo: 'Fenitoína corregida',
    formula: 'Sheiner-Tozer: medida / (0,2 × albúmina + 0,1) · en falla renal terminal, 0,1',
    modo: 'corrido',
    campos: [
      { tipo: 'numero', clave: 'fenitoina', rotulo: 'Fenitoína total medida', unidad: 'mcg/mL', rango: RANGOS.fenitoinaMcgMl },
      { tipo: 'numero', clave: 'albumina', rotulo: 'Albúmina', unidad: 'g/dL', rango: RANGOS.albuminaGDl },
      {
        tipo: 'opcion',
        clave: 'renal',
        rotulo: 'Insuficiencia renal terminal (Clcr < 10 o diálisis)',
        opciones: [
          { valor: 'no', etiqueta: 'No' },
          { valor: 'si', etiqueta: 'Sí' },
        ],
      },
    ],
    resultado: {
      tipo: 'anillo',
      unidad: 'mcg/mL',
      maximo: 40,
      tramos: [
        { hasta: 9.9, rotulo: 'Bajo el rango', color: 'media' },
        { hasta: 20, rotulo: 'En rango (10–20)', color: 'ok' },
        { hasta: Infinity, rotulo: 'Sobre el rango', color: 'grave' },
      ],
    },
    limite:
      'Es una estimación. Si se puede, medí fenitoína libre: es más confiable, sobre todo en ' +
      'pacientes críticos, con valproato u otros fármacos que desplazan la unión a proteínas.',
    acercaDe:
      'Con albúmina baja hay más fenitoína libre que la que sugiere la concentración total. ' +
      'Se usa la ecuación clásica de Sheiner-Tozer; hay una versión revisada que da valores menores.',
  };
}

export function calcularFenitoinaParaMolde(b: Borrador, _u: Unidades): Record<string, Cifra> {
  const medida = numero(b.fenitoina);
  const albumina = numero(b.albumina);
  if (medida === undefined || albumina === undefined || b.renal === undefined) {
    return { valor: { valor: null } };
  }
  return { valor: { valor: intentar(() => corregirFenitoina(medida, albumina, b.renal === 'si')) } };
}
