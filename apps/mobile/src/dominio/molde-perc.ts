import type { Molde, OpcionCampo } from '@gfh/shared-types';

/** Criterios PERC: 0 puntos es PERC negativo. */
const SI_NO = (puntos: number): OpcionCampo[] => [
  { valor: 'si', etiqueta: 'Sí', puntos },
  { valor: 'no', etiqueta: 'No', puntos: 0 },
];

export function moldePerc(): Molde {
  return {
    clave: 'perc',
    titulo: 'PERC',
    formula: 'PERC · criterios para descartar TEP',
    modo: 'cascada',
    campos: [
      { tipo: 'opcion', clave: 'edad', rotulo: 'Edad 50 años o más', opciones: SI_NO(1) },
      { tipo: 'opcion', clave: 'frecuencia', rotulo: 'Frecuencia cardíaca 100 por minuto o más', opciones: SI_NO(1) },
      { tipo: 'opcion', clave: 'saturacion', rotulo: 'Saturación menor a 95 % al aire', opciones: SI_NO(1) },
      { tipo: 'opcion', clave: 'edema', rotulo: 'Edema unilateral de pierna', opciones: SI_NO(1) },
      { tipo: 'opcion', clave: 'hemoptisis', rotulo: 'Hemoptisis', opciones: SI_NO(1) },
      { tipo: 'opcion', clave: 'cirugia', rotulo: 'Cirugía o trauma con anestesia general en las últimas 4 semanas', opciones: SI_NO(1) },
      { tipo: 'opcion', clave: 'previo', rotulo: 'TEP o TVP previo', opciones: SI_NO(1) },
      { tipo: 'opcion', clave: 'hormonas', rotulo: 'Toma estrógenos u otras hormonas', opciones: SI_NO(1) },
    ],
    resultado: {
      tipo: 'puntaje',
      maximo: 8,
      tramos: [
        { hasta: 0, rotulo: 'PERC negativo: con sospecha baja, TEP descartado sin estudios', color: 'ok' },
        { hasta: 8, rotulo: 'PERC positivo: no alcanza para descartar', color: 'media' },
      ],
    },
    limite:
      'Solo vale si la sospecha clínica ya era baja (menos de 15 %). Con sospecha mayor no se usa.',
    acercaDe:
      'Regla PERC (Kline): si los ocho criterios son negativos en un paciente de baja sospecha, no hace falta dímero-D.',
  };
}
