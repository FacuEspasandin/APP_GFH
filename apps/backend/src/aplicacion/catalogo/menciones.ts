import { mencionesDe, type Mencion } from '@gfh/shared-types';

/**
 * Apagado sin publicar otra versión de la app: con `GFH_MENCIONES=off` el
 * backend no manda frases ni marcas, y la app no dibuja nada.
 */
export const mencionesActivas = () => process.env.GFH_MENCIONES !== 'off';

export interface MencionesDeComponente {
  principioActivo: string;
  alcohol: Mencion[];
  controles: Mencion[];
}

/** Una entrada por principio activo con algo que mostrar, sin fusionarlos. */
export function mencionesPorComponente<
  T extends { nombre: string; monografia?: Parameters<typeof mencionesDe>[0] },
>(pas: readonly T[]): MencionesDeComponente[] {
  return pas.flatMap((pa) => {
    const m = mencionesDe(pa.monografia);
    return m.alcohol.length + m.controles.length === 0
      ? []
      : [{ principioActivo: pa.nombre, ...m }];
  });
}
