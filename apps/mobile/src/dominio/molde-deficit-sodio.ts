import {
  calcularDeficitSodio,
  OPCIONES_SEXO,
  RANGOS,
  SUBIDA_MAXIMA_SODIO_24H,
  type Borrador,
  type Molde,
  type Unidades,
} from '@gfh/shared-types';

import type { Cifra } from '@/ui/calculadora';
import { intentar, numero } from './molde-comun';

export function moldeDeficitSodio(): Molde {
  return {
    clave: 'deficit-sodio',
    titulo: 'Déficit de sodio',
    formula: 'Agua corporal × (Na objetivo − Na actual) · agua: 0,6 hombre, 0,5 mujer; desde 65 años, 0,5 y 0,45',
    modo: 'corrido',
    campos: [
      { tipo: 'numero', clave: 'sodio', rotulo: 'Sodio actual', unidad: 'mEq/L', rango: RANGOS.sodioMeqL },
      { tipo: 'numero', clave: 'objetivo', rotulo: 'Sodio objetivo', unidad: 'mEq/L', rango: RANGOS.sodioMeqL },
      { tipo: 'numero', clave: 'pesoKg', rotulo: 'Peso', unidad: 'kg', rango: RANGOS.pesoKg },
      { tipo: 'numero', clave: 'edadAnios', rotulo: 'Edad', unidad: 'años', rango: RANGOS.edadAnios },
      {
        tipo: 'opcion',
        clave: 'sexo',
        rotulo: 'Sexo biológico',
        opciones: OPCIONES_SEXO.map((o) => ({ valor: o.valor, etiqueta: o.sigla })),
      },
    ],
    resultado: { tipo: 'cifras', cifras: [{ clave: 'meq', rotulo: 'Sodio a reponer', unidad: 'mEq' }] },
    limite:
      `No subir el sodio más de ${SUBIDA_MAXIMA_SODIO_24H} mEq/L en 24 horas, y menos si hay ` +
      'riesgo de desmielinización (alcoholismo, desnutrición, hipopotasemia, hepatopatía). ' +
      'No elige la solución ni la velocidad.',
    acercaDe: 'Estimación del sodio que falta en la hiponatremia, para planificar la reposición.',
  };
}

export function calcularDeficitSodioParaMolde(b: Borrador, _u: Unidades): Record<string, Cifra> {
  const sodio = numero(b.sodio);
  const objetivo = numero(b.objetivo);
  const peso = numero(b.pesoKg);
  const edad = numero(b.edadAnios);
  const sexo = b.sexo;
  if (sodio === undefined || objetivo === undefined || peso === undefined || edad === undefined || sexo === undefined) {
    return { meq: { valor: null } };
  }
  if (sexo !== 'M' && sexo !== 'F') {
    return { meq: { valor: null, porQueNo: 'el agua corporal se estima por sexo femenino o masculino' } };
  }
  if (edad < 18) return { meq: { valor: null, porQueNo: 'no aplica a menores de 18 años' } };
  if (objetivo <= sodio) return { meq: { valor: null, porQueNo: 'el objetivo tiene que ser mayor que el sodio actual' } };

  const valor = intentar(() => calcularDeficitSodio(sodio, objetivo, peso, edad, sexo));
  return {
    meq: {
      valor,
      aviso:
        objetivo - sodio > SUBIDA_MAXIMA_SODIO_24H
          ? `Subir ${objetivo - sodio} mEq/L no puede hacerse en un día: el máximo es ${SUBIDA_MAXIMA_SODIO_24H} en 24 horas.`
          : undefined,
    },
  };
}
