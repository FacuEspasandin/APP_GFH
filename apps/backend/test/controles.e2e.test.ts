import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import {
  borrarMedicos,
  buscarProducto,
  cliente,
  crearMedico,
  crearPaciente,
  darSuscripcion,
  levantarApp,
  type Contexto,
} from './ayuda';

/** La lista de controles del paciente. Sólo lee y sólo muestra lo aprobado. */
describe('controles del paciente', () => {
  let ctx: Contexto;
  let api: ReturnType<typeof cliente>;
  const medicos: string[] = [];
  let medico: { id: string; token: string };
  let ajeno: { id: string; token: string };
  let pacienteId: string;

  beforeAll(async () => {
    ctx = await levantarApp();
    api = cliente(ctx.app);
    medico = await crearMedico(api);
    ajeno = await crearMedico(api);
    medicos.push(medico.id, ajeno.id);
    await darSuscripcion(ctx.prisma, medico.id);
    await darSuscripcion(ctx.prisma, ajeno.id);
    pacienteId = await crearPaciente(api, medico.token);
    for (const nombre of ['Warfarina', 'Amiodarona']) {
      const { id } = await buscarProducto(api, medico.token, nombre);
      await api.post(
        `/pacientes/${pacienteId}/prescripciones`,
        { productoComercialId: id, dosis: '1 comp', frecuencia: 'cada 24 h', via: 'ORAL' },
        medico.token,
      );
    }
  }, 120_000);

  afterAll(async () => {
    delete process.env.GFH_CONTROLES;
    delete process.env.GFH_SOLO_DATOS_REVISADOS;
    await borrarMedicos(ctx.prisma, medicos);
    await ctx.cerrar();
  });

  const pedir = (token = medico.token) => api.get(`/pacientes/${pacienteId}/controles`, token);
  const grupo = (data: { controles: Array<{ control: string; farmacos: unknown[] }> }, c: string) =>
    data.controles.find((g) => g.control === c);

  it('agrupa los controles de lo que toma', async () => {
    const r = await pedir();

    expect(r.status).toBe(200);
    expect(grupo(r.cuerpo!.data, 'INR')!.farmacos).toHaveLength(1);
    expect(grupo(r.cuerpo!.data, 'ECG')).toBeDefined();
    expect(r.cuerpo!.data.sinDato).toEqual([]);
  });

  it('otro médico no ve al paciente', async () => {
    expect((await pedir(ajeno.token)).status).toBe(404);
  });

  it('una fila sin aprobar no sale', async () => {
    const fila = await ctx.prisma.controlFarmaco.findFirstOrThrow({
      where: { control: 'INR', principioActivo: { nombre: 'Warfarina' } },
    });
    await ctx.prisma.controlFarmaco.update({
      where: { id: fila.id },
      data: { estadoValidacion: 'PENDIENTE' },
    });
    const r = await pedir();
    await ctx.prisma.controlFarmaco.update({
      where: { id: fila.id },
      data: { estadoValidacion: 'APROBADO' },
    });

    expect(grupo(r.cuerpo!.data, 'INR')).toBeUndefined();
  });

  it('en modo «sólo revisados» lo de prueba queda afuera', async () => {
    process.env.GFH_SOLO_DATOS_REVISADOS = 'on';
    const r = await pedir();
    delete process.env.GFH_SOLO_DATOS_REVISADOS;

    expect(r.cuerpo!.data.controles).toEqual([]);
    expect(r.cuerpo!.data.sinDato).toHaveLength(2);
  });

  it('apagada, no lista nada', async () => {
    process.env.GFH_CONTROLES = 'off';
    const r = await pedir();
    delete process.env.GFH_CONTROLES;

    expect(r.cuerpo!.data).toEqual({ disponible: false, controles: [], sinDato: [] });
  });

  it('pedir la lista no cambia el cockpit', async () => {
    const antes = (await api.get(`/pacientes/${pacienteId}/cockpit`, medico.token)).cuerpo!.data;
    await pedir();
    const despues = (await api.get(`/pacientes/${pacienteId}/cockpit`, medico.token)).cuerpo!.data;

    expect(despues.hallazgos).toEqual(antes.hallazgos);
    expect(despues.dashboard).toEqual(antes.dashboard);
  });
});
