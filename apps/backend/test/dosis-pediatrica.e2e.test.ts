import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { calcularDosisPediatrica, type FilaDosisPediatrica } from '@gfh/shared-types';

import {
  borrarMedicos,
  cliente,
  crearMedico,
  darSuscripcion,
  levantarApp,
  type Contexto,
} from './ayuda';

/** Sólo salen las filas aprobadas, y con la frase de la ficha. */
describe('dosis pediátrica', () => {
  let ctx: Contexto;
  let api: ReturnType<typeof cliente>;
  const medicos: string[] = [];
  let medico: { id: string; token: string };

  beforeAll(async () => {
    ctx = await levantarApp();
    api = cliente(ctx.app);
    medico = await crearMedico(api);
    medicos.push(medico.id);
    await darSuscripcion(ctx.prisma, medico.id);
  }, 120_000);

  afterAll(async () => {
    delete process.env.GFH_DOSIS_PEDIATRICA;
    delete process.env.GFH_SOLO_DATOS_REVISADOS;
    await borrarMedicos(ctx.prisma, medicos);
    await ctx.cerrar();
  });

  const pedir = () => api.get('/catalogo/dosis-pediatrica', medico.token);
  type Farmaco = { nombre: string; filas: FilaDosisPediatrica[] };
  const buscar = (farmacos: Farmaco[], nombre: string) => farmacos.find((f) => f.nombre === nombre);

  it('entrega las filas por principio activo y todas se pueden calcular', async () => {
    const r = await pedir();

    expect(r.status).toBe(200);
    const farmacos: Farmaco[] = r.cuerpo!.data.farmacos;
    expect(buscar(farmacos, 'Naproxeno')!.filas[0]!.frase).toContain('5 mg/kg');
    for (const fila of farmacos.flatMap((f) => f.filas)) {
      const edadMeses = fila.edadMinMeses ?? 144;
      expect(calcularDosisPediatrica(fila, { pesoKg: 30, edadMeses }).estado).toBe('OK');
    }
  });

  it('pide sesión', async () => {
    expect((await api.get('/catalogo/dosis-pediatrica')).status).toBe(401);
  });

  it('una fila rechazada no sale', async () => {
    const fila = await ctx.prisma.dosisPediatricaFarmaco.findFirstOrThrow({
      where: { principioActivo: { nombre: 'Naproxeno' } },
    });
    await ctx.prisma.dosisPediatricaFarmaco.update({
      where: { id: fila.id },
      data: { estadoValidacion: 'RECHAZADO' },
    });
    const r = await pedir();
    await ctx.prisma.dosisPediatricaFarmaco.update({
      where: { id: fila.id },
      data: { estadoValidacion: 'APROBADO' },
    });

    expect(buscar(r.cuerpo!.data.farmacos, 'Naproxeno')).toBeUndefined();
  });

  it('en modo «sólo revisados» lo de prueba queda afuera', async () => {
    process.env.GFH_SOLO_DATOS_REVISADOS = 'on';
    const r = await pedir();
    delete process.env.GFH_SOLO_DATOS_REVISADOS;

    expect(r.cuerpo!.data.farmacos).toEqual([]);
  });

  it('apagada, no entrega nada', async () => {
    process.env.GFH_DOSIS_PEDIATRICA = 'off';
    const r = await pedir();
    delete process.env.GFH_DOSIS_PEDIATRICA;

    expect(r.cuerpo!.data).toEqual({ disponible: false, farmacos: [] });
  });
});
