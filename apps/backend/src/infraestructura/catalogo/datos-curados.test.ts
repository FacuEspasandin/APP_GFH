import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { leerDatosDePrueba, problemaDeDosis, resolverFrase } from './datos-curados';

const { farmacos } = JSON.parse(
  readFileSync(join(__dirname, '../../../prisma/datos/monografias-texto.json'), 'utf8'),
) as { farmacos: Array<{ nombre: string } & Record<string, string>> };

const datos = leerDatosDePrueba();

describe('resolverFrase', () => {
  const texto = 'Control ECG (QT). Evitar alcohol. Control ECG en mayores.';

  it('devuelve la oración entera que contiene el ancla', () => {
    expect(resolverFrase(texto, 'alcohol')).toBe('Evitar alcohol.');
  });

  it('rechaza un ancla que no está o que está en dos oraciones', () => {
    expect(() => resolverFrase(texto, 'potasemia')).toThrow('0 oraciones');
    expect(() => resolverFrase(texto, 'Control ECG')).toThrow('2 oraciones');
    expect(() => resolverFrase(null, 'x')).toThrow();
  });
});

describe('archivos de prueba', () => {
  const filas = [
    ...datos.controles,
    ...datos.dosis.map((d) => ({ ...d, seccion: d.seccion ?? ('posologia' as const) })),
    ...datos.alertas,
  ];

  it('cada ancla ubica una sola oración de la monografía', () => {
    const fallas = filas.flatMap((f) => {
      // Las fichas que no están en el archivo de prueba se validan al cargar.
      const texto = farmacos.find((x) => x.nombre === f.farmaco)?.[f.seccion];
      if (texto === undefined) return [];
      try {
        resolverFrase(texto, f.ancla);
        return [];
      } catch (e) {
        return [`${f.farmaco}: ${(e as Error).message}`];
      }
    });
    expect(fallas).toEqual([]);
  });

  it('las dosis son coherentes y no se repiten', () => {
    expect(datos.dosis.map(problemaDeDosis).filter(Boolean)).toEqual([]);
    const claves = datos.dosis.map((d) => `${d.farmaco}|${d.via}|${d.indicacion}`);
    expect(new Set(claves).size).toBe(claves.length);
  });

  it('los controles no se repiten por fármaco', () => {
    const claves = datos.controles.map((c) => `${c.farmaco}|${c.control}`);
    expect(new Set(claves).size).toBe(claves.length);
  });
});

describe('problemaDeDosis', () => {
  const base = { farmaco: 'X', indicacion: 'i', base: 'MG_KG_DIA' as const, ancla: 'a' };

  it('rechaza rangos invertidos y dosis en cero', () => {
    expect(problemaDeDosis({ ...base, dosisMin: 0 })).toMatch('mayor que cero');
    expect(problemaDeDosis({ ...base, dosisMin: 5, dosisMax: 2 })).toMatch('menor');
    expect(problemaDeDosis({ ...base, dosisMin: 5, edadMinMeses: 24, edadMaxMeses: 12 })).toMatch('edad');
  });
});
