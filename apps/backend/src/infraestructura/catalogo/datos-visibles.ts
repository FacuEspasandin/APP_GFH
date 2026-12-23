import { REVISOR_PRUEBA } from './datos-curados';

/**
 * Qué filas curadas puede ver un médico: sólo las aprobadas. Con
 * `GFH_SOLO_DATOS_REVISADOS=on` (producción) además quedan afuera las que se
 * aprobaron para probar, sin revisión farmacéutica.
 */
export const filtroVisible = () => ({
  estadoValidacion: 'APROBADO' as const,
  ...(process.env.GFH_SOLO_DATOS_REVISADOS === 'on' ? { revisadoPor: { not: REVISOR_PRUEBA } } : {}),
});
