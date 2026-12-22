/**
 * Foto de cómo responde el cockpit hoy. No dice que la respuesta sea correcta
 * —eso lo dicen los tests del motor—: dice que no cambió sin que nadie lo
 * decidiera.
 *
 * Si falla y el cambio es a propósito: revisar la diferencia línea por línea y
 * recién entonces `pnpm --filter @gfh/backend test -u`.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import {
  armarRespuestaCockpit,
  construirCatalogo,
  evaluarCockpit,
  type ContextoCockpit,
} from '@gfh/motor-clinico';
import {
  cargarReglasInteraccion,
  RUTA_REGLAS_POR_DEFECTO,
} from '../../infraestructura/catalogo/cargar-reglas-interaccion';

const CARPETA = path.resolve(__dirname, '../../../test/caracterizacion');

/** Los Map y las fechas no sobreviven a JSON: se marcan al exportar y se rearman acá. */
function revivir(clave: string, valor: unknown): unknown {
  if (valor && typeof valor === 'object' && '__map' in valor) {
    return new Map((valor as { __map: [string, unknown][] }).__map);
  }
  if ((clave === 'fechaNacimiento' || clave === 'clcrMedidoAt') && typeof valor === 'string') {
    return new Date(valor);
  }
  return valor;
}

const texto = readFileSync(path.join(CARPETA, 'contextos.json'), 'utf8');
const { hoy, casos } = JSON.parse(texto, revivir) as {
  hoy: string;
  casos: { nombre: string; contexto: ContextoCockpit }[];
};
const catalogo = construirCatalogo(cargarReglasInteraccion(RUTA_REGLAS_POR_DEFECTO).reglas);

function copiar(i: number): ContextoCockpit {
  return structuredClone(casos[i]!.contexto);
}

/** Casos borde armados sobre los pacientes demo. */
function variantes(): { nombre: string; contexto: ContextoCockpit }[] {
  const sinFuncionRenal = copiar(1);
  Object.assign(sinFuncionRenal.paciente, {
    creatininaMgDl: null,
    clcrMlMin: null,
    clcrOrigen: null,
    clcrMedidoAt: null,
  });

  const renalSevero = copiar(2);
  Object.assign(renalSevero.paciente, { clcrMlMin: 12, clcrOrigen: 'MANUAL' });

  const hepaticoC = copiar(1);
  Object.assign(hepaticoC.paciente, { childPughClase: 'C', childPughOrigen: 'MANUAL' });

  const menor = copiar(0);
  menor.paciente.fechaNacimiento = new Date('2016-05-01T00:00:00Z');

  const sinTratamiento = copiar(0);
  sinTratamiento.prescripciones = [];

  return [
    { nombre: 'borde-sin-funcion-renal', contexto: sinFuncionRenal },
    { nombre: 'borde-clcr-12', contexto: renalSevero },
    { nombre: 'borde-child-pugh-c', contexto: hepaticoC },
    { nombre: 'borde-menor', contexto: menor },
    { nombre: 'borde-sin-tratamiento', contexto: sinTratamiento },
  ];
}

describe('caracterización del cockpit', () => {
  it('tiene los 7 pacientes demo', () => {
    expect(casos).toHaveLength(7);
  });

  it.each([...casos, ...variantes()])('$nombre', async ({ nombre, contexto }) => {
    const respuesta = armarRespuestaCockpit(
      contexto,
      evaluarCockpit(contexto, catalogo, new Date(hoy)),
    );
    await expect(`${JSON.stringify(respuesta, null, 2)}\n`).toMatchFileSnapshot(
      path.join(CARPETA, 'esperado', `${nombre}.json`),
    );
  });
});
