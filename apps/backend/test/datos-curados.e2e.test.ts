import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import {
  CODIGO_ALCOHOLISMO,
  REVISOR_PRUEBA,
  cargarDatosCurados,
  leerDatosDePrueba,
} from '../src/infraestructura/catalogo/datos-curados';
import { levantarApp, type Contexto } from './ayuda';

/** La carga se puede repetir y nunca pisa lo que ya revisó una persona. */
describe('carga de datos curados', () => {
  let ctx: Contexto;
  const datos = leerDatosDePrueba();

  beforeAll(async () => {
    ctx = await levantarApp();
  }, 60_000);

  afterAll(async () => {
    await ctx.cerrar();
  });

  const contar = async () => ({
    controles: await ctx.prisma.controlFarmaco.count(),
    dosis: await ctx.prisma.dosisPediatricaFarmaco.count(),
    alertas: await ctx.prisma.alertaCondicionFarmaco.count({
      where: { condicionClinica: { codigo: CODIGO_ALCOHOLISMO } },
    }),
  });

  it('cargar dos veces deja lo mismo y todo entra', async () => {
    const primera = await cargarDatosCurados(ctx.prisma, datos, { aplicar: true });
    const despues = await contar();
    const segunda = await cargarDatosCurados(ctx.prisma, datos, { aplicar: true });

    expect(primera.rechazadas).toEqual([]);
    expect(segunda.rechazadas).toEqual([]);
    expect(await contar()).toEqual(despues);
  }, 600_000);

  it('cada frase cargada está textual en la monografía', async () => {
    const filas = await ctx.prisma.controlFarmaco.findMany({
      include: { principioActivo: { include: { monografia: true } } },
    });

    for (const f of filas) {
      const texto = f.principioActivo.monografia![f.seccion as 'precauciones']!;
      expect(texto.replace(/\s+/g, ' ')).toContain(f.frase.replace(/\s+/g, ' '));
    }
  });

  it('respeta una fila revisada por una persona', async () => {
    const fila = await ctx.prisma.controlFarmaco.findFirstOrThrow({
      where: { control: 'INR', principioActivo: { nombre: 'Warfarina' } },
    });
    await ctx.prisma.controlFarmaco.update({
      where: { id: fila.id },
      data: { revisadoPor: 'Farmacéutica', frecuencia: 'revisada' },
    });

    const r = await cargarDatosCurados(ctx.prisma, datos, { aplicar: true });
    const despues = await ctx.prisma.controlFarmaco.findUniqueOrThrow({ where: { id: fila.id } });

    await ctx.prisma.controlFarmaco.update({
      where: { id: fila.id },
      data: { revisadoPor: REVISOR_PRUEBA, frecuencia: fila.frecuencia },
    });
    expect(r.respetadas).toBe(1);
    expect(despues.frecuencia).toBe('revisada');
  }, 600_000);
});
