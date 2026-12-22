/**
 * Qué cambia entre el tratamiento de hoy y uno simulado.
 *
 * Se compara por `clave`, que sale de las prescripciones involucradas: un
 * fármaco que no se toca conserva su id y sus hallazgos quedan en «siguen».
 * Quitar un fármaco y agregar otro igual muestra uno que desaparece y otro que
 * aparece, que es lo que de verdad pasa con la prescripción.
 */
import type { Hallazgo } from './hallazgos';

export interface ComparacionHallazgos {
  aparecen: Hallazgo[];
  desaparecen: Hallazgo[];
  siguen: Hallazgo[];
}

export function compararHallazgos(
  antes: readonly Hallazgo[],
  despues: readonly Hallazgo[],
): ComparacionHallazgos {
  const habia = new Set(antes.map((h) => h.clave));
  const hay = new Set(despues.map((h) => h.clave));
  // Lo más grave primero: rango 0 es lo peor.
  const porGravedad = (lista: Hallazgo[]) => lista.sort((a, b) => a.rango - b.rango);

  return {
    aparecen: porGravedad(despues.filter((h) => !habia.has(h.clave))),
    desaparecen: porGravedad(antes.filter((h) => !hay.has(h.clave))),
    siguen: porGravedad(despues.filter((h) => habia.has(h.clave))),
  };
}
