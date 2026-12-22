import type { Molde, OpcionCampo } from '@gfh/shared-types';

/** Wells para trombosis venosa profunda, en dos niveles: 2 o más es «probable». */
const SI_NO = (puntos: number): OpcionCampo[] => [
  { valor: 'si', etiqueta: 'Sí', puntos },
  { valor: 'no', etiqueta: 'No', puntos: 0 },
];

export function moldeWellsTvp(): Molde {
  return {
    clave: 'wells-tvp',
    titulo: 'Wells (TVP)',
    formula: 'Wells · probabilidad clínica de TVP',
    modo: 'cascada',
    campos: [
      { tipo: 'opcion', clave: 'cancer', rotulo: 'Cáncer activo', ayuda: 'En tratamiento, en los últimos 6 meses o paliativo.', opciones: SI_NO(1) },
      { tipo: 'opcion', clave: 'paralisis', rotulo: 'Parálisis, paresia o yeso reciente en la pierna', opciones: SI_NO(1) },
      { tipo: 'opcion', clave: 'encamado', rotulo: 'Encamado 3 días o más, o cirugía mayor en las últimas 12 semanas', opciones: SI_NO(1) },
      { tipo: 'opcion', clave: 'dolor', rotulo: 'Dolor localizado en el trayecto venoso profundo', opciones: SI_NO(1) },
      { tipo: 'opcion', clave: 'piernaEntera', rotulo: 'Edema de toda la pierna', opciones: SI_NO(1) },
      { tipo: 'opcion', clave: 'pantorrilla', rotulo: 'Pantorrilla 3 cm mayor que la otra', ayuda: 'Medida 10 cm bajo la tuberosidad tibial.', opciones: SI_NO(1) },
      { tipo: 'opcion', clave: 'fovea', rotulo: 'Edema con fóvea solo en la pierna sintomática', opciones: SI_NO(1) },
      { tipo: 'opcion', clave: 'colaterales', rotulo: 'Venas superficiales colaterales (no várices)', opciones: SI_NO(1) },
      { tipo: 'opcion', clave: 'tvpPrevia', rotulo: 'TVP previa documentada', opciones: SI_NO(1) },
      { tipo: 'opcion', clave: 'alternativo', rotulo: 'Otro diagnóstico es al menos tan probable como TVP', opciones: SI_NO(-2) },
    ],
    resultado: {
      tipo: 'puntaje',
      maximo: 9,
      tramos: [
        { hasta: 1, rotulo: 'TVP poco probable', color: 'ok' },
        { hasta: 9, rotulo: 'TVP probable', color: 'grave' },
      ],
    },
    limite:
      'No diagnostica ni descarta por sí sola: el paso siguiente es dímero-D o ecografía según el resultado.',
    acercaDe:
      'Escala de Wells para trombosis venosa profunda, con la lectura en dos niveles.',
  };
}
