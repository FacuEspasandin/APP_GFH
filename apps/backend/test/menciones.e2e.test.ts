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

/**
 * Las frases sobre alcohol y controles: llegan a la ficha y marcan el cockpit
 * sin cambiar ningún hallazgo, y se apagan desde el backend.
 */
describe('menciones de alcohol y controles', () => {
  let ctx: Contexto;
  let api: ReturnType<typeof cliente>;
  const medicos: string[] = [];
  let medico: { id: string; token: string };
  let productoId: string;
  let pacienteId: string;

  beforeAll(async () => {
    ctx = await levantarApp();
    api = cliente(ctx.app);
    medico = await crearMedico(api);
    medicos.push(medico.id);
    await darSuscripcion(ctx.prisma, medico.id);
    productoId = (await buscarProducto(api, medico.token, 'Warfarina')).id;
    pacienteId = await crearPaciente(api, medico.token);
    await api.post(
      `/pacientes/${pacienteId}/prescripciones`,
      { productoComercialId: productoId, dosis: '5 mg', frecuencia: 'cada 24 h', via: 'ORAL' },
      medico.token,
    );
  }, 120_000);

  afterAll(async () => {
    delete process.env.GFH_MENCIONES;
    await borrarMedicos(ctx.prisma, medicos);
    await ctx.cerrar();
  });

  const ficha = async () =>
    (await api.get(`/catalogo/productos/${productoId}`, medico.token)).cuerpo!.data;
  const cockpit = async () =>
    (await api.get(`/pacientes/${pacienteId}/cockpit`, medico.token)).cuerpo!.data;

  it('la ficha trae las frases textuales por principio activo', async () => {
    const [m] = (await ficha()).menciones;

    expect(m.principioActivo).toBe('Warfarina');
    expect(m.alcohol.length).toBeGreaterThan(0);
    expect(m.controles.length).toBeGreaterThan(0);
    expect(m.alcohol[0]).toEqual({
      seccion: expect.any(String),
      titulo: expect.any(String),
      frase: expect.stringMatching(/alcohol/i),
    });
  });

  it('el cockpit marca el fármaco y los hallazgos no cambian', async () => {
    const con = await cockpit();
    process.env.GFH_MENCIONES = 'off';
    const sin = await cockpit();
    delete process.env.GFH_MENCIONES;

    expect(con.prescripciones[0].temas).toEqual(['alcohol', 'controles']);
    expect(con.prescripciones[0].productoComercialId).toBe(productoId);
    expect(sin.prescripciones[0].temas).toBeUndefined();
    expect(con.hallazgos).toEqual(sin.hallazgos);
    expect(con.dashboard).toEqual(sin.dashboard);
    expect(con.prescripciones[0].espina).toBe(sin.prescripciones[0].espina);
  });

  it('apagada, la ficha no manda frases', async () => {
    process.env.GFH_MENCIONES = 'off';
    const data = await ficha();
    delete process.env.GFH_MENCIONES;

    expect(data.menciones).toEqual([]);
  });
});
