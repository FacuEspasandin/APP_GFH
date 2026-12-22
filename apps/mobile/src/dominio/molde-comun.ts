import { DatoClinicoInvalido } from '@gfh/shared-types';

/** Vacío o texto que no es número es «sin cargar», no cero. */
export function numero(v: string | undefined): number | undefined {
  if (v === undefined || v.trim() === '') return undefined;
  const n = Number(v.replace(',', '.'));
  return Number.isNaN(n) ? undefined : n;
}

/** Un valor a medio escribir o fuera de rango no es un error que mostrar: la
 *  cifra queda vacía. */
export function intentar<T>(calculo: () => T): T | null {
  try {
    return calculo();
  } catch (e) {
    if (e instanceof DatoClinicoInvalido) return null;
    throw e;
  }
}
