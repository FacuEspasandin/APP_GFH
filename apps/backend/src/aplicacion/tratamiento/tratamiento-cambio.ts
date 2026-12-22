import { ConflictException } from '@nestjs/common';

/** Alguien cambió el tratamiento después de que se armó la simulación. */
export function tratamientoCambio(): ConflictException {
  return new ConflictException({
    codigo: 'TRATAMIENTO_CAMBIO',
    mensaje: 'El tratamiento cambió desde que empezaste. Volvé a abrir la simulación.',
  });
}
