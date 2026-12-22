import type { Molde, OpcionCampo } from '@gfh/shared-types';

/** Padua, en pacientes médicos internados. */
const SI_NO = (puntos: number): OpcionCampo[] => [
  { valor: 'si', etiqueta: 'Sí', puntos },
  { valor: 'no', etiqueta: 'No', puntos: 0 },
];

export function moldePadua(): Molde {
  return {
    clave: 'padua',
    titulo: 'Padua',
    formula: 'Padua · riesgo de trombosis en internados',
    modo: 'cascada',
    campos: [
      { tipo: 'opcion', clave: 'cancer', rotulo: 'Cáncer activo', ayuda: 'Metástasis, o quimio o radioterapia en los últimos 6 meses.', opciones: SI_NO(3) },
      { tipo: 'opcion', clave: 'tevPrevia', rotulo: 'Tromboembolismo venoso previo', ayuda: 'Sin contar trombosis superficial.', opciones: SI_NO(3) },
      { tipo: 'opcion', clave: 'movilidad', rotulo: 'Movilidad reducida', ayuda: 'Reposo en cama 3 días o más.', opciones: SI_NO(3) },
      { tipo: 'opcion', clave: 'trombofilia', rotulo: 'Trombofilia conocida', opciones: SI_NO(3) },
      { tipo: 'opcion', clave: 'cirugia', rotulo: 'Trauma o cirugía en el último mes', opciones: SI_NO(2) },
      { tipo: 'opcion', clave: 'edad', rotulo: 'Edad 70 años o más', opciones: SI_NO(1) },
      { tipo: 'opcion', clave: 'falla', rotulo: 'Insuficiencia cardíaca o respiratoria', opciones: SI_NO(1) },
      { tipo: 'opcion', clave: 'infarto', rotulo: 'Infarto agudo de miocardio o ACV isquémico', opciones: SI_NO(1) },
      { tipo: 'opcion', clave: 'infeccion', rotulo: 'Infección aguda o enfermedad reumatológica', opciones: SI_NO(1) },
      { tipo: 'opcion', clave: 'obesidad', rotulo: 'Obesidad (IMC 30 o más)', opciones: SI_NO(1) },
      { tipo: 'opcion', clave: 'hormonas', rotulo: 'Tratamiento hormonal en curso', opciones: SI_NO(1) },
    ],
    resultado: {
      tipo: 'puntaje',
      maximo: 20,
      tramos: [
        { hasta: 3, rotulo: 'Riesgo bajo de tromboembolismo', color: 'ok' },
        { hasta: 20, rotulo: 'Riesgo alto: valorar tromboprofilaxis', color: 'grave' },
      ],
    },
    limite:
      'No evalúa el riesgo de sangrado, que hay que mirar antes de indicar profilaxis. Es para pacientes médicos internados, no quirúrgicos.',
    acercaDe:
      'Escala de predicción de Padua (Barbar, 2010): 4 puntos o más es alto riesgo.',
  };
}
