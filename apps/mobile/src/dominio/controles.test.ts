import { describe, expect, it } from 'vitest';

import { hayDatosDePrueba, motivoSinDato } from './controles';

const fila = (dePrueba: boolean) => ({
  prescripcionId: 'p',
  nombre: 'Coumadin',
  principioActivo: 'Warfarina',
  frecuencia: null,
  frase: 'Control del INR.',
  dePrueba,
});

describe('controles', () => {
  it('avisa sólo si alguna fila es de prueba', () => {
    const con = (dePrueba: boolean) => ({
      disponible: true,
      controles: [{ control: 'INR' as const, farmacos: [fila(dePrueba)] }],
      sinDato: [],
    });
    expect(hayDatosDePrueba(con(true))).toBe(true);
    expect(hayDatosDePrueba(con(false))).toBe(false);
  });

  it('distingue el fármaco libre del que no tiene el dato', () => {
    expect(motivoSinDato('LIBRE')).toContain('libre');
    expect(motivoSinDato('SIN_DATO')).toContain('no informa');
  });
});
