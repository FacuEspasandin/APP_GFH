import { calcularDeficitAgua, OPCIONES_SEXO, RANGOS, type Borrador, type Molde, type Unidades } from '@gfh/shared-types';

import type { Cifra } from '@/ui/calculadora';
import { intentar, numero } from './molde-comun';

export function moldeDeficitAgua(): Molde {
  return {
    clave: 'deficit-agua',
    titulo: 'Déficit de agua libre',
    formula: 'Agua corporal × (Na / 140 − 1) · agua: 0,6 hombre, 0,5 mujer; desde 65 años, 0,5 y 0,45',
    modo: 'corrido',
    campos: [
      { tipo: 'numero', clave: 'sodio', rotulo: 'Sodio actual', unidad: 'mEq/L', rango: RANGOS.sodioMeqL },
      { tipo: 'numero', clave: 'pesoKg', rotulo: 'Peso', unidad: 'kg', rango: RANGOS.pesoKg },
      { tipo: 'numero', clave: 'edadAnios', rotulo: 'Edad', unidad: 'años', rango: RANGOS.edadAnios },
      {
        tipo: 'opcion',
        clave: 'sexo',
        rotulo: 'Sexo biológico',
        opciones: OPCIONES_SEXO.map((o) => ({ valor: o.valor, etiqueta: o.sigla })),
      },
    ],
    resultado: { tipo: 'cifras', cifras: [{ clave: 'litros', rotulo: 'Déficit de agua', unidad: 'L' }] },
    limite:
      'No dice en cuánto tiempo reponer ni suma las pérdidas que siguen. Bajar el sodio demasiado ' +
      'rápido es peligroso: controlalo de forma seriada.',
    acercaDe: 'Estimación del agua que falta en la hipernatremia, para planificar la reposición.',
  };
}

export function calcularDeficitAguaParaMolde(b: Borrador, _u: Unidades): Record<string, Cifra> {
  const sodio = numero(b.sodio);
  const peso = numero(b.pesoKg);
  const edad = numero(b.edadAnios);
  const sexo = b.sexo;
  if (sodio === undefined || peso === undefined || edad === undefined || sexo === undefined) {
    return { litros: { valor: null } };
  }
  if (sexo !== 'M' && sexo !== 'F') {
    return { litros: { valor: null, porQueNo: 'el agua corporal se estima por sexo femenino o masculino' } };
  }
  if (edad < 18) return { litros: { valor: null, porQueNo: 'no aplica a menores de 18 años' } };
  if (sodio <= 140) return { litros: { valor: null, porQueNo: 'con sodio de 140 o menos no hay déficit' } };
  return { litros: { valor: intentar(() => calcularDeficitAgua(sodio, peso, edad, sexo)) } };
}
