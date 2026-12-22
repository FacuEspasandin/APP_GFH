import { describe, expect, it } from 'vitest';

import {
  calcularCkdEpi2021,
  calcularDeficitAgua,
  calcularDeficitSodio,
  calcularInfusion,
  calcularMantenimiento,
  calcularReposicionQuemado,
  calcularVelocidadPorDosis,
  corregirFenitoina,
  fraccionAguaCorporal,
} from './calculos-medio-interno';

/* Los casos son los que se aprobaron antes de programar, calculados aparte. */
describe('casos aprobados', () => {
  it('500 mL en 8 h con macrogotero', () => {
    expect(calcularInfusion(500, 8, 20)).toEqual({ mlPorHora: 62.5, gotasPorMin: 20.8 });
  });

  it('con microgotero, gotas/min es igual a mL/h', () => {
    expect(calcularInfusion(500, 8, 60).gotasPorMin).toBe(62.5);
  });

  it('5 mcg/kg/min, 70 kg, 400 mg en 250 mL (1600 mcg/mL)', () => {
    expect(calcularVelocidadPorDosis(5, 70, 400, 250)).toEqual({
      mlPorHora: 13.1,
      concentracionMcgMl: 1600,
    });
  });

  it('CKD-EPI: mujer de 78 con creatinina 1,6', () => {
    expect(calcularCkdEpi2021(1.6, 78, 'F')).toBe(32.8);
  });

  it('CKD-EPI: hombre de 40 con 0,9 y mujer de 30 con 0,6', () => {
    expect(calcularCkdEpi2021(0.9, 40, 'M')).toBe(110.7);
    expect(calcularCkdEpi2021(0.6, 30, 'F')).toBe(123.8);
  });

  it('fenitoína 8 con albúmina 2,5', () => {
    expect(corregirFenitoina(8, 2.5, false)).toBe(13.3);
    expect(corregirFenitoina(8, 2.5, true)).toBe(22.9);
  });

  it('agua libre: mujer de 78, 58 kg, Na 155', () => {
    expect(calcularDeficitAgua(155, 58, 78, 'F')).toBe(2.8);
  });

  it('sodio: la misma paciente, de 120 a 130', () => {
    expect(calcularDeficitSodio(120, 130, 58, 78, 'F')).toBe(261);
  });
});

describe('bordes', () => {
  it.each([
    ['M', 64, 0.6],
    ['M', 65, 0.5],
    ['F', 64, 0.5],
    ['F', 65, 0.45],
  ] as const)('agua corporal %s %i años = %f', (sexo, edad, fraccion) => {
    expect(fraccionAguaCorporal(sexo, edad)).toBe(fraccion);
  });

  it('rechaza cero, negativos y no números', () => {
    for (const malo of [0, -1, Number.NaN]) {
      expect(() => calcularInfusion(malo, 8, 20)).toThrow();
      expect(() => calcularInfusion(500, malo, 20)).toThrow();
      expect(() => calcularVelocidadPorDosis(5, 70, malo, 250)).toThrow();
      expect(() => corregirFenitoina(8, malo, false)).toThrow();
    }
  });

  it('no calcula CKD-EPI ni déficits en menores', () => {
    expect(() => calcularCkdEpi2021(0.6, 10, 'F')).toThrow();
    expect(() => calcularDeficitAgua(155, 30, 10, 'M')).toThrow();
  });
});

describe('lote B', () => {
  it.each([
    [8, 800, 32],
    [10, 1000, 40],
    [15, 1250, 50],
    [20, 1500, 60],
    [25, 1600, 65],
    [70, 2500, 110],
  ])('mantenimiento con %i kg: %i mL/día y %i mL/h', (peso, dia, hora) => {
    expect(calcularMantenimiento(peso)).toEqual({ mlPorDia: dia, mlPorHora421: hora });
  });

  it('quemado de 70 kg y 30 %: con 2 y con 4 mL', () => {
    expect(calcularReposicionQuemado(70, 30, 2)).toEqual({
      totalMl: 4200,
      primerasOchoMl: 2100,
      mlPorHoraPrimerasOcho: 263,
      mlPorHoraSiguientes: 131,
    });
    expect(calcularReposicionQuemado(70, 30, 4)).toMatchObject({ totalMl: 8400, mlPorHoraPrimerasOcho: 525 });
  });

  it('rechaza superficie fuera de 0 – 100', () => {
    for (const malo of [0, -5, 101]) expect(() => calcularReposicionQuemado(70, malo, 2)).toThrow();
  });
});
