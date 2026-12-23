import type { Controles } from '@/api/tipos';

/** Si hay algo aprobado sin revisión farmacéutica, la pantalla lo dice. */
export function hayDatosDePrueba(c: Controles): boolean {
  return c.controles.some((g) => g.farmacos.some((f) => f.dePrueba));
}

/** El detalle de la línea «sin dato»: el fármaco libre no tiene ficha que mirar. */
export function motivoSinDato(motivo: Controles['sinDato'][number]['motivo']): string {
  return motivo === 'LIBRE' ? 'Fármaco libre: no se verifica' : 'La ficha cargada no informa controles';
}
