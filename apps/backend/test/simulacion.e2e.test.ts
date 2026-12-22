import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import {
  borrarMedicos,
  buscarPrincipioActivo,
  buscarProducto,
  cliente,
  crearMedico,
  crearPaciente,
  darSuscripcion,
  levantarApp,
  type Contexto,
} from './ayuda';

/**
 * Simular no escribe nada, y aplicar deja exactamente lo que la simulación
 * mostró.
 */
describe('simulación de tratamiento', () => {
  let ctx: Contexto;
  let api: ReturnType<typeof cliente>;
  const medicos: string[] = [];
  let medico: { id: string; token: string };
  let ajeno: { id: string; token: string };
  const productos: Record<string, string> = {};

  beforeAll(async () => {
    ctx = await levantarApp();
    api = cliente(ctx.app);
    medico = await crearMedico(api);
    ajeno = await crearMedico(api);
    medicos.push(medico.id, ajeno.id);
    await darSuscripcion(ctx.prisma, medico.id);
    await darSuscripcion(ctx.prisma, ajeno.id);
    for (const nombre of ['Warfarina', 'Ibuprofeno', 'Amiodarona']) {
      productos[nombre] = (await buscarProducto(api, medico.token, nombre)).id;
    }
  }, 120_000);

  afterAll(async () => {
    await borrarMedicos(ctx.prisma, medicos);
    await ctx.cerrar();
  });

  async function pacienteConWarfarina() {
    const id = await crearPaciente(api, medico.token);
    await api.post(
      `/pacientes/${id}/prescripciones`,
      { productoComercialId: productos.Warfarina, dosis: '5 mg', frecuencia: 'cada 24 h', via: 'ORAL' },
      medico.token,
    );
    const r = await api.get(`/pacientes/${id}/cockpit`, medico.token);
    return { id, prescripcionId: r.cuerpo!.data.prescripciones[0].id as string };
  }

  const contar = async (pacienteId: string) => ({
    prescripciones: await ctx.prisma.prescripcion.count({ where: { pacienteId } }),
    activas: await ctx.prisma.prescripcion.count({ where: { pacienteId, estado: 'ACTIVO' } }),
    interacciones: await ctx.prisma.interaccionDetectada.count({ where: { pacienteId } }),
    eventos: await ctx.prisma.eventoPaciente.count({ where: { pacienteId } }),
  });

  const agregar = (nombre: string) => ({ productoComercialId: productos[nombre]!, via: 'ORAL' });
  const conPauta = (nombre: string) => ({ ...agregar(nombre), dosis: '1 comp', frecuencia: 'cada 8 h' });

  it('muestra lo que aparece al agregar, sin escribir nada', async () => {
    const p = await pacienteConWarfarina();
    const antes = await contar(p.id);

    const r = await api.post(
      `/pacientes/${p.id}/cockpit/simular`,
      { quitar: [], agregar: [agregar('Ibuprofeno')] },
      medico.token,
    );

    expect(r.status).toBe(200);
    expect(r.cuerpo!.data.base).toEqual([p.prescripcionId]);
    expect(
      r.cuerpo!.data.aparecen.some((h: { categoria: string }) => h.categoria === 'INTERACCION'),
    ).toBe(true);
    expect(await contar(p.id)).toEqual(antes);
  });

  it('quitar un fármaco hace desaparecer sus hallazgos', async () => {
    const p = await pacienteConWarfarina();
    const hoy = (await api.get(`/pacientes/${p.id}/cockpit`, medico.token)).cuerpo!.data.hallazgos;

    const r = await api.post(
      `/pacientes/${p.id}/cockpit/simular`,
      { quitar: [p.prescripcionId], agregar: [] },
      medico.token,
    );

    expect(r.cuerpo!.data.desaparecen).toHaveLength(hoy.length);
    expect(r.cuerpo!.data.siguen).toEqual([]);
  });

  it('aplicar deja el tratamiento y los hallazgos que se simularon', async () => {
    const p = await pacienteConWarfarina();
    const sim = await api.post(
      `/pacientes/${p.id}/cockpit/simular`,
      { quitar: [], agregar: [agregar('Amiodarona')] },
      medico.token,
    );

    const r = await api.post(
      `/pacientes/${p.id}/aplicar-simulacion`,
      { base: sim.cuerpo!.data.base, quitar: [], agregar: [conPauta('Amiodarona')] },
      medico.token,
    );

    expect(r.status).toBe(200);
    expect(r.cuerpo!.data).toEqual({ agregados: 1, suspendidos: 0 });
    const despues = (await api.get(`/pacientes/${p.id}/cockpit`, medico.token)).cuerpo!.data.hallazgos;
    // El orden de «A + B» sale del id de cada prescripción, y el simulado todavía
    // no tiene el definitivo: se compara el par sin importar el orden.
    const titulos = (l: { titulo: string }[]) =>
      l.map((h) => h.titulo.split(' + ').sort().join(' + ')).sort();
    expect(titulos(despues)).toEqual(titulos([...sim.cuerpo!.data.aparecen, ...sim.cuerpo!.data.siguen]));
  });

  it('suspende lo quitado y lo deja en el historial', async () => {
    const p = await pacienteConWarfarina();
    await api.post(
      `/pacientes/${p.id}/aplicar-simulacion`,
      { base: [p.prescripcionId], quitar: [p.prescripcionId], agregar: [conPauta('Ibuprofeno')] },
      medico.token,
    );

    const fila = await ctx.prisma.prescripcion.findUniqueOrThrow({ where: { id: p.prescripcionId } });
    expect(fila.estado).toBe('SUSPENDIDO');
    const tipos = (await ctx.prisma.eventoPaciente.findMany({ where: { pacienteId: p.id } })).map((e) => e.tipo);
    expect(tipos).toContain('FARMACO_SUSPENDIDO');
    expect((await contar(p.id)).activas).toBe(1);
  });

  it('no aplica nada si el tratamiento cambió mientras tanto', async () => {
    const p = await pacienteConWarfarina();
    await api.post(
      `/pacientes/${p.id}/prescripciones`,
      { productoComercialId: productos.Amiodarona, dosis: '1', frecuencia: 'cada 24 h', via: 'ORAL' },
      medico.token,
    );
    const antes = await contar(p.id);

    const r = await api.post(
      `/pacientes/${p.id}/aplicar-simulacion`,
      { base: [p.prescripcionId], quitar: [p.prescripcionId], agregar: [conPauta('Ibuprofeno')] },
      medico.token,
    );

    expect(r.status).toBe(409);
    expect(r.cuerpo!.error!.code).toBe('TRATAMIENTO_CAMBIO');
    expect(await contar(p.id)).toEqual(antes);
  });

  it('una alergia grave bloquea al aplicar y no se suspende nada', async () => {
    const p = await pacienteConWarfarina();
    const ibuprofeno = await buscarPrincipioActivo(api, medico.token, 'Ibuprofeno');
    await api.post(
      `/pacientes/${p.id}/alergias`,
      { tipo: 'FARMACOLOGICA', severidad: 'GRAVE', principioActivoId: ibuprofeno.id },
      medico.token,
    );
    const antes = await contar(p.id);

    const r = await api.post(
      `/pacientes/${p.id}/aplicar-simulacion`,
      {
        base: [p.prescripcionId],
        quitar: [p.prescripcionId],
        agregar: [conPauta('Ibuprofeno')],
        confirmarAlergiaCruzada: true,
      },
      medico.token,
    );

    expect(r.status).toBe(409);
    expect(r.cuerpo!.error!.code).toBe('ALERGIA_BLOQUEA');
    expect(await contar(p.id)).toEqual(antes);
  });

  it('otro médico no puede simular ni aplicar sobre el paciente', async () => {
    const p = await pacienteConWarfarina();
    const sim = await api.post(
      `/pacientes/${p.id}/cockpit/simular`,
      { quitar: [], agregar: [] },
      ajeno.token,
    );
    const apl = await api.post(
      `/pacientes/${p.id}/aplicar-simulacion`,
      { base: [p.prescripcionId], quitar: [p.prescripcionId], agregar: [] },
      ajeno.token,
    );
    expect(sim.status).toBe(404);
    expect(apl.status).toBe(404);
    expect((await contar(p.id)).activas).toBe(1);
  });

  it('rechaza un cuerpo mal armado', async () => {
    const p = await pacienteConWarfarina();
    const r = await api.post(
      `/pacientes/${p.id}/cockpit/simular`,
      { quitar: [], agregar: [{ productoComercialId: 'no-es-un-id', via: 'ORAL' }] },
      medico.token,
    );
    expect(r.status).toBe(400);
  });
});
