import { describe, expect, it } from 'vitest';

import { calcularDosisPediatrica, type FilaDosisPediatrica } from './dosis-pediatrica';

const fila = (cambios: Partial<FilaDosisPediatrica>): FilaDosisPediatrica => ({
  id: 'f',
  via: 'ORAL',
  indicacion: 'General',
  base: 'MG_KG_DIA',
  dosisMin: 15,
  dosisMax: null,
  cadaHorasMin: 12,
  cadaHorasMax: null,
  maximoDiaMg: 1000,
  maximoDiaMgKg: null,
  maximoDosisMg: null,
  edadMinMeses: null,
  edadMaxMeses: null,
  pesoMinKg: null,
  pesoMaxKg: null,
  frase: 'Frase.',
  dePrueba: true,
  ...cambios,
});

const nino = { pesoKg: 20, edadMeses: 72 };
const ok = (f: FilaDosisPediatrica, p = nino) => {
  const r = calcularDosisPediatrica(f, p);
  if (r.estado !== 'OK') throw new Error(r.motivo);
  return r;
};

describe('dosis por día', () => {
  it('multiplica por el peso y parte en tomas', () => {
    const r = ok(fila({}));
    expect(r.porDia).toEqual({ min: 300, max: 300 });
    expect(r.porToma).toEqual({ min: 150, max: 150 });
    expect(r.cadaHoras).toBe('cada 12 h');
    expect(r.recortada).toBe(false);
    expect(r.cuenta[0]).toBe('15 mg/kg por día × 20 kg = 300 mg por día');
  });

  it('recorta al máximo diario y lo dice', () => {
    const r = ok(fila({}), { pesoKg: 80, edadMeses: 180 });
    expect(r.porDia).toEqual({ min: 1000, max: 1000 });
    expect(r.porToma).toEqual({ min: 500, max: 500 });
    expect(r.recortada).toBe(true);
  });

  it('con intervalo de 12 a 24 h la toma abre el rango', () => {
    const r = ok(fila({ dosisMin: 0.08, cadaHorasMax: 24, maximoDiaMg: null }));
    expect(r.porDia).toEqual({ min: 1.6, max: 1.6 });
    expect(r.porToma).toEqual({ min: 0.8, max: 1.6 });
    expect(r.cadaHoras).toBe('cada 12 a 24 h');
    expect(r.sinMaximo).toBe(true);
  });

  it('sin intervalo no inventa las tomas', () => {
    const r = ok(fila({ cadaHorasMin: null }));
    expect(r.porToma).toBeNull();
    expect(r.cadaHoras).toBeNull();
  });
});

describe('dosis por toma', () => {
  const naproxeno = fila({ base: 'MG_KG_DOSIS', dosisMin: 5, maximoDiaMg: null, maximoDiaMgKg: 15 });

  it('el día sale de las tomas', () => {
    const r = ok(naproxeno);
    expect(r.porToma).toEqual({ min: 100, max: 100 });
    expect(r.porDia).toEqual({ min: 200, max: 200 });
    expect(r.topeDiaMg).toBe(300);
  });

  it('si el día pasa el tope, baja también la toma', () => {
    const r = ok(fila({ base: 'MG_KG_DOSIS', dosisMin: 5, maximoDiaMg: 200 }), {
      pesoKg: 60,
      edadMeses: 180,
    });
    expect(r.porDia).toEqual({ min: 200, max: 200 });
    expect(r.porToma).toEqual({ min: 100, max: 100 });
    expect(r.recortada).toBe(true);
  });

  it('respeta el tope por toma', () => {
    const r = ok(
      fila({ base: 'MG_KG_DOSIS', dosisMin: 5, dosisMax: 12, cadaHorasMin: 24, maximoDosisMg: 500, maximoDiaMg: null }),
      { pesoKg: 50, edadMeses: 150 },
    );
    expect(r.porToma).toEqual({ min: 250, max: 500 });
  });
});

describe('dosis fija', () => {
  it('no se ajusta por peso', () => {
    const r = ok(fila({ base: 'MG_DIA', dosisMin: 10, maximoDiaMg: 20, cadaHorasMin: null }));
    expect(r.porDia).toEqual({ min: 10, max: 10 });
    expect(r.cuenta[0]).toContain('sin ajustar por peso');
  });
});

describe('fuera de la ficha no hay resultado', () => {
  const rango = fila({ edadMinMeses: 72, edadMaxMeses: 203, pesoMinKg: 10, pesoMaxKg: 40 });
  const motivo = (p: typeof nino) => {
    const r = calcularDosisPediatrica(rango, p);
    return r.estado === 'FUERA_DE_RANGO' ? r.motivo : null;
  };

  it.each([
    [{ pesoKg: 20, edadMeses: 71 }, 'desde los 6 años'],
    [{ pesoKg: 20, edadMeses: 204 }, 'hasta los 16 años'],
    [{ pesoKg: 9, edadMeses: 80 }, 'desde 10 kg'],
    [{ pesoKg: 41, edadMeses: 80 }, 'hasta 40 kg'],
    [{ pesoKg: 20, edadMeses: 216 }, 'menores de 18'],
  ])('%o', (p, texto) => {
    expect(motivo(p)).toContain(texto);
  });

  it('los bordes entran', () => {
    expect(motivo({ pesoKg: 10, edadMeses: 72 })).toBeNull();
    expect(motivo({ pesoKg: 40, edadMeses: 203 })).toBeNull();
  });
});
