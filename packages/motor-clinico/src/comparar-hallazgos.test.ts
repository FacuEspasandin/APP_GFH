import { describe, expect, it } from 'vitest';

import { compararHallazgos } from './comparar-hallazgos';
import type { Hallazgo } from './hallazgos';

const h = (clave: string, rango: Hallazgo['rango'] = 3): Hallazgo => ({
  clave,
  categoria: 'INTERACCION',
  rango,
  titulo: clave,
  detalle: '',
  prescripcionIds: [],
  estadoValidacion: 'APROBADO',
  mostradoPeseARechazo: false,
});

describe('compararHallazgos', () => {
  it('separa lo que aparece, lo que desaparece y lo que sigue', () => {
    const r = compararHallazgos([h('a'), h('b')], [h('b'), h('c')]);
    expect(r.aparecen.map((x) => x.clave)).toEqual(['c']);
    expect(r.desaparecen.map((x) => x.clave)).toEqual(['a']);
    expect(r.siguen.map((x) => x.clave)).toEqual(['b']);
  });

  it('sin cambios, todo sigue', () => {
    const r = compararHallazgos([h('a')], [h('a')]);
    expect(r).toMatchObject({ aparecen: [], desaparecen: [] });
    expect(r.siguen).toHaveLength(1);
  });

  it('ordena cada grupo de lo más grave a lo menos', () => {
    const r = compararHallazgos([], [h('leve', 4), h('grave', 0), h('media', 2)]);
    expect(r.aparecen.map((x) => x.clave)).toEqual(['grave', 'media', 'leve']);
  });

  it('no altera las listas que recibe', () => {
    const despues = [h('leve', 4), h('grave', 0)];
    compararHallazgos([], despues);
    expect(despues.map((x) => x.clave)).toEqual(['leve', 'grave']);
  });
});
