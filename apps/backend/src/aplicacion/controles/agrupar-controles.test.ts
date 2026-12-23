import { describe, expect, it } from 'vitest';

import { agruparControles, type FilaDeControl } from './agrupar-controles';

const receta = (id: string, ...pas: string[]) => ({
  id,
  nombreMostrado: `marca ${id}`,
  esFarmacoLibre: false,
  componentes: pas.map((p) => ({ principioActivoId: p, nombre: p })),
});

const fila = (pa: string, control: FilaDeControl['control']): FilaDeControl => ({
  principioActivoId: pa,
  control,
  frecuencia: null,
  frase: `Control de ${control}.`,
  dePrueba: false,
});

describe('agruparControles', () => {
  it('junta por control, en el orden fijo, los fármacos que lo piden', () => {
    const r = agruparControles(
      [receta('1', 'amio'), receta('2', 'warfa')],
      [fila('amio', 'ECG'), fila('amio', 'INR'), fila('warfa', 'INR')],
    );

    expect(r.controles.map((g) => g.control)).toEqual(['INR', 'ECG']);
    expect(r.controles[0]!.farmacos.map((f) => f.principioActivo)).toEqual(['amio', 'warfa']);
    expect(r.sinDato).toEqual([]);
  });

  it('no repite el mismo principio activo recetado dos veces', () => {
    const r = agruparControles([receta('1', 'warfa'), receta('2', 'warfa')], [fila('warfa', 'INR')]);
    expect(r.controles[0]!.farmacos).toHaveLength(1);
  });

  it('lista aparte lo que no tiene dato, también dentro de una asociación', () => {
    const libre = { ...receta('3'), nombreMostrado: 'Yuyo', esFarmacoLibre: true };
    const r = agruparControles(
      [receta('1', 'warfa', 'otro'), receta('2', 'nada'), libre],
      [fila('warfa', 'INR')],
    );

    expect(r.sinDato).toEqual([
      { prescripcionId: '1', nombre: 'marca 1 (otro)', motivo: 'SIN_DATO' },
      { prescripcionId: '2', nombre: 'marca 2', motivo: 'SIN_DATO' },
      { prescripcionId: '3', nombre: 'Yuyo', motivo: 'LIBRE' },
    ]);
  });

  it('sin tratamiento, listas vacías', () => {
    expect(agruparControles([], [])).toEqual({ controles: [], sinDato: [] });
  });
});
