import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { mencionesPorComponente } from './menciones';

/**
 * Qué frases salen de cada monografía de prueba (se guarda sólo el comienzo de
 * cada una, para no copiar el texto). El listado se revisó a mano:
 * si cambia una palabra de la lista, acá se ve qué fármaco gana o pierde una
 * frase antes de que llegue a la ficha.
 */
const { farmacos } = JSON.parse(
  readFileSync(join(__dirname, '../../../prisma/datos/monografias-texto.json'), 'utf8'),
) as { farmacos: Array<{ nombre: string } & Record<string, string>> };

describe('menciones sobre las monografías de prueba', () => {
  const salida = mencionesPorComponente(
    farmacos.map(({ nombre, ...monografia }) => ({ nombre, monografia })),
  );

  it('salen las frases revisadas y ninguna más', () => {
    const lineas = salida.flatMap((f) =>
      (['alcohol', 'controles'] as const).flatMap((tema) =>
        f[tema].map((m) => `${f.principioActivo} | ${tema} | ${m.seccion} | ${m.frase.slice(0, 40)}`),
      ),
    );
    expect(lineas).toMatchSnapshot();
  });

  it('cada frase está textual en su sección', () => {
    for (const f of salida) {
      const origen = farmacos.find((x) => x.nombre === f.principioActivo)!;
      for (const m of [...f.alcohol, ...f.controles]) {
        expect(origen[m.seccion]!.replace(/\s+/g, ' ')).toContain(m.frase.replace(/\s+/g, ' '));
      }
    }
  });
});
