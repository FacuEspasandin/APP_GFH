import { describe, expect, it } from 'vitest';

import { datosDelNino, esMenor, etiquetaFila, filtrarFarmacos, mesesCumplidos } from './dosis-pediatrica';

describe('datosDelNino', () => {
  it('junta años y meses, con coma decimal en el peso', () => {
    expect(datosDelNino('8,5', '1', '3')).toEqual({ pesoKg: 8.5, edadMeses: 15 });
    expect(datosDelNino('7', '', '6')).toEqual({ pesoKg: 7, edadMeses: 6 });
  });

  it('sin peso, sin edad o con basura, nada', () => {
    expect(datosDelNino('', '5', '')).toBeNull();
    expect(datosDelNino('0', '5', '')).toBeNull();
    expect(datosDelNino('20', '', '')).toBeNull();
    expect(datosDelNino('20', '-1', '')).toBeNull();
    expect(datosDelNino('20', '2,5', '')).toBeNull();
    expect(datosDelNino('veinte', '5', '')).toBeNull();
  });
});

describe('mesesCumplidos', () => {
  const hoy = new Date('2026-12-22T12:00:00Z');

  it('cuenta sólo los meses completos', () => {
    expect(mesesCumplidos('2020-12-22', hoy)).toBe(72);
    expect(mesesCumplidos('2020-12-23', hoy)).toBe(71);
    expect(esMenor(mesesCumplidos('2008-12-22', hoy))).toBe(false);
    expect(esMenor(mesesCumplidos('2008-12-23', hoy))).toBe(true);
  });
});

describe('lista de fármacos', () => {
  const farmacos = [{ principioActivoId: '1', nombre: 'Claritromicina', filas: [] }];

  it('busca sin acentos ni mayúsculas', () => {
    expect(filtrarFarmacos(farmacos, 'CLARI')).toHaveLength(1);
    expect(filtrarFarmacos(farmacos, 'zzz')).toHaveLength(0);
    expect(filtrarFarmacos(farmacos, '')).toHaveLength(1);
  });

  it('no repite la vía cuando la indicación ya la dice', () => {
    const fila = { indicacion: 'Vía oral', via: 'ORAL' } as never;
    expect(etiquetaFila(fila)).toBe('Vía oral');
    expect(etiquetaFila({ indicacion: 'General', via: 'ORAL' } as never)).toBe('General · vía oral');
  });
});
