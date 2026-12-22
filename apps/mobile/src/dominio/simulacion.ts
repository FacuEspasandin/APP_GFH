/**
 * Lo que el médico está probando antes de tocar el tratamiento.
 *
 * Sólo se quitan y agregan fármacos: el motor cruza por principio activo y vía,
 * así que cambiar una dosis no cambia ningún hallazgo y simularlo no diría nada.
 */

export interface Agregado {
  /** Identifica la fila en pantalla; el mismo producto puede probarse dos veces. */
  clave: string;
  productoComercialId: string;
  nombre: string;
  principiosActivos: string[];
  via: string;
  dosis: string;
  frecuencia: string;
}

export interface Borrador {
  quitar: readonly string[];
  agregar: readonly Agregado[];
}

export const BORRADOR_VACIO: Borrador = { quitar: [], agregar: [] };

export function hayCambios(b: Borrador): boolean {
  return b.quitar.length > 0 || b.agregar.length > 0;
}

export function alternarQuitado(b: Borrador, prescripcionId: string): Borrador {
  const esta = b.quitar.includes(prescripcionId);
  return {
    ...b,
    quitar: esta ? b.quitar.filter((x) => x !== prescripcionId) : [...b.quitar, prescripcionId],
  };
}

export function editarAgregado(b: Borrador, clave: string, cambios: Partial<Agregado>): Borrador {
  return { ...b, agregar: b.agregar.map((a) => (a.clave === clave ? { ...a, ...cambios } : a)) };
}

export function sacarAgregado(b: Borrador, clave: string): Borrador {
  return { ...b, agregar: b.agregar.filter((a) => a.clave !== clave) };
}

/** Lo que cambia el resultado. La dosis y la frecuencia no van: escribirlas no
 *  tiene que volver a calcular. */
export function cuerpoDeSimulacion(b: Borrador) {
  return {
    quitar: [...b.quitar].sort(),
    agregar: b.agregar.map(({ productoComercialId, via }) => ({ productoComercialId, via })),
  };
}

/** Para aplicar, cada fármaco nuevo necesita su pauta: es lo que se guarda. */
export function faltaPauta(b: Borrador): boolean {
  return b.agregar.some((a) => a.dosis.trim() === '' || a.frecuencia.trim() === '');
}

export function cuerpoDeAplicacion(b: Borrador, base: readonly string[], confirmarAlergia: boolean) {
  return {
    base: [...base],
    quitar: [...b.quitar],
    agregar: b.agregar.map((a) => ({
      productoComercialId: a.productoComercialId,
      via: a.via,
      dosis: a.dosis.trim(),
      frecuencia: a.frecuencia.trim(),
    })),
    ...(confirmarAlergia ? { confirmarAlergiaCruzada: true } : {}),
  };
}

/** «Se suspende X» / «Se agrega Y · 5 mg · cada 12 h», para confirmar. */
export function resumenDeCambios(
  b: Borrador,
  nombres: ReadonlyMap<string, string>,
): string[] {
  return [
    ...b.quitar.map((id) => `Se suspende ${nombres.get(id) ?? 'un fármaco'}`),
    ...b.agregar.map((a) => `Se agrega ${a.nombre} · ${a.dosis.trim()} · ${a.frecuencia.trim()}`),
  ];
}
