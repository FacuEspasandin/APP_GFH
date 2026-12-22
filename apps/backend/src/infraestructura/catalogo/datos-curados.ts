import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { PrismaClient } from '@prisma/client';

import { enOraciones, type ClaveSeccion } from '@gfh/shared-types';

/**
 * Carga de datos curados desde las monografías: controles, dosis pediátrica y
 * alertas por alcoholismo.
 *
 * Los archivos no copian el texto de la ficha: traen un «ancla», un tramo corto
 * que ubica la oración. La frase se toma de la monografía cargada, así que es
 * textual por construcción y una fila cuya frase ya no existe no entra.
 */

/** Aprobada para probar, sin revisión farmacéutica. */
export const REVISOR_PRUEBA = 'PRUEBA';

export const CODIGO_ALCOHOLISMO = 'ALCOHOLISMO';

export interface FilaControl {
  farmaco: string;
  control: string;
  seccion: ClaveSeccion;
  ancla: string;
  frecuencia?: string;
}

export interface FilaDosis {
  farmaco: string;
  via?: string;
  indicacion: string;
  base: 'MG_KG_DIA' | 'MG_KG_DOSIS' | 'MG_DIA' | 'MG_DOSIS';
  dosisMin: number;
  dosisMax?: number;
  cadaHorasMin?: number;
  cadaHorasMax?: number;
  maximoDiaMg?: number;
  maximoDiaMgKg?: number;
  maximoDosisMg?: number;
  edadMinMeses?: number;
  edadMaxMeses?: number;
  pesoMinKg?: number;
  pesoMaxKg?: number;
  seccion?: ClaveSeccion;
  ancla: string;
}

export interface FilaAlertaAlcohol {
  farmaco: string;
  severidad: 'PRECAUCION' | 'EVITAR' | 'CONTRAINDICADO';
  seccion: ClaveSeccion;
  ancla: string;
}

export interface DatosCurados {
  controles: FilaControl[];
  dosis: FilaDosis[];
  alertas: FilaAlertaAlcohol[];
}

export function leerDatosDePrueba(): DatosCurados {
  const leer = <T>(archivo: string) =>
    JSON.parse(readFileSync(join(__dirname, '../../../prisma/datos', archivo), 'utf8')) as T;
  return {
    controles: leer('controles-prueba.json'),
    dosis: leer('dosis-pediatrica-prueba.json'),
    alertas: leer('alertas-alcohol-prueba.json'),
  };
}

/** La única oración de la sección que contiene el ancla. Cero o dos es error. */
export function resolverFrase(texto: string | null | undefined, ancla: string): string {
  const candidatas = [...new Set(enOraciones(texto ?? '').filter((o) => o.includes(ancla)))];
  if (candidatas.length !== 1) {
    throw new Error(`«${ancla}» está en ${candidatas.length} oraciones, se esperaba una`);
  }
  return candidatas[0]!;
}

export function problemaDeDosis(f: FilaDosis): string | null {
  if (!(f.dosisMin > 0)) return 'la dosis mínima tiene que ser mayor que cero';
  if (f.dosisMax !== undefined && f.dosisMax < f.dosisMin) return 'la dosis máxima es menor que la mínima';
  if (
    f.edadMinMeses !== undefined &&
    f.edadMaxMeses !== undefined &&
    f.edadMaxMeses < f.edadMinMeses
  ) {
    return 'el rango de edad está invertido';
  }
  if (
    f.cadaHorasMin !== undefined &&
    f.cadaHorasMax !== undefined &&
    f.cadaHorasMax < f.cadaHorasMin
  ) {
    return 'el intervalo está invertido';
  }
  return null;
}

export interface ResultadoCarga {
  escritas: { controles: number; dosis: number; alertas: number };
  /** Ya revisadas por una persona: la carga de prueba no las pisa. */
  respetadas: number;
  rechazadas: string[];
}

export async function cargarDatosCurados(
  prisma: PrismaClient,
  datos: DatosCurados,
  { aplicar }: { aplicar: boolean },
): Promise<ResultadoCarga> {
  const principios = await prisma.principioActivo.findMany({
    where: {
      nombre: {
        in: [...datos.controles, ...datos.dosis, ...datos.alertas].map((f) => f.farmaco),
      },
    },
    select: { id: true, nombre: true, monografia: true },
  });
  const porNombre = new Map(principios.map((p) => [p.nombre, p]));

  const r: ResultadoCarga = {
    escritas: { controles: 0, dosis: 0, alertas: 0 },
    respetadas: 0,
    rechazadas: [],
  };

  const ubicar = (farmaco: string, seccion: ClaveSeccion, ancla: string) => {
    const pa = porNombre.get(farmaco);
    if (!pa) throw new Error('no está en el catálogo');
    return { pa, frase: resolverFrase(pa.monografia?.[seccion], ancla) };
  };
  const firma = () => ({
    estadoValidacion: 'APROBADO' as const,
    revisadoPor: REVISOR_PRUEBA,
    revisadoEn: new Date(),
  });
  const conRechazo = async (etiqueta: string, tarea: () => Promise<void>) => {
    try {
      await tarea();
    } catch (e) {
      r.rechazadas.push(`${etiqueta}: ${e instanceof Error ? e.message : String(e)}`);
    }
  };

  for (const f of datos.controles) {
    await conRechazo(`${f.farmaco} · ${f.control}`, async () => {
      const { pa, frase } = ubicar(f.farmaco, f.seccion, f.ancla);
      const clave = {
        principioActivoId_control: { principioActivoId: pa.id, control: f.control as never },
      };
      const previa = await prisma.controlFarmaco.findUnique({ where: clave });
      if (previa && previa.revisadoPor !== REVISOR_PRUEBA) return void r.respetadas++;

      const campos = { frecuencia: f.frecuencia ?? null, seccion: f.seccion, frase, ...firma() };
      if (aplicar) {
        await prisma.controlFarmaco.upsert({
          where: clave,
          create: { principioActivoId: pa.id, control: f.control as never, ...campos },
          update: campos,
        });
      }
      r.escritas.controles++;
    });
  }

  for (const f of datos.dosis) {
    await conRechazo(`${f.farmaco} · ${f.indicacion}`, async () => {
      const problema = problemaDeDosis(f);
      if (problema) throw new Error(problema);
      const seccion = f.seccion ?? 'posologia';
      const { pa, frase } = ubicar(f.farmaco, seccion, f.ancla);
      const via = (f.via ?? 'NO_ESPECIFICADA') as never;
      const clave = {
        principioActivoId_via_indicacion: { principioActivoId: pa.id, via, indicacion: f.indicacion },
      };
      const previa = await prisma.dosisPediatricaFarmaco.findUnique({ where: clave });
      if (previa && previa.revisadoPor !== REVISOR_PRUEBA) return void r.respetadas++;

      const campos = {
        base: f.base,
        dosisMin: f.dosisMin,
        dosisMax: f.dosisMax ?? null,
        cadaHorasMin: f.cadaHorasMin ?? null,
        cadaHorasMax: f.cadaHorasMax ?? null,
        maximoDiaMg: f.maximoDiaMg ?? null,
        maximoDiaMgKg: f.maximoDiaMgKg ?? null,
        maximoDosisMg: f.maximoDosisMg ?? null,
        edadMinMeses: f.edadMinMeses ?? null,
        edadMaxMeses: f.edadMaxMeses ?? null,
        pesoMinKg: f.pesoMinKg ?? null,
        pesoMaxKg: f.pesoMaxKg ?? null,
        seccion,
        frase,
        ...firma(),
      };
      if (aplicar) {
        await prisma.dosisPediatricaFarmaco.upsert({
          where: clave,
          create: { principioActivoId: pa.id, via, indicacion: f.indicacion, ...campos },
          update: campos,
        });
      }
      r.escritas.dosis++;
    });
  }

  if (datos.alertas.length > 0) {
    const condicion = aplicar
      ? await prisma.condicionClinica.upsert({
          where: { codigo: CODIGO_ALCOHOLISMO },
          create: { codigo: CODIGO_ALCOHOLISMO, nombre: 'Alcoholismo' },
          update: {},
        })
      : await prisma.condicionClinica.findUnique({ where: { codigo: CODIGO_ALCOHOLISMO } });

    for (const f of datos.alertas) {
      await conRechazo(`${f.farmaco} · alcoholismo`, async () => {
        const { pa, frase } = ubicar(f.farmaco, f.seccion, f.ancla);
        const previa = condicion
          ? await prisma.alertaCondicionFarmaco.findFirst({
              where: { principioActivoId: pa.id, condicionClinicaId: condicion.id },
            })
          : null;
        if (previa && previa.fuente !== REVISOR_PRUEBA) return void r.respetadas++;

        const campos = {
          severidad: f.severidad,
          texto: frase,
          fuente: REVISOR_PRUEBA,
          estadoValidacion: 'APROBADO' as const,
        };
        if (aplicar && condicion) {
          if (previa) {
            await prisma.alertaCondicionFarmaco.update({ where: { id: previa.id }, data: campos });
          } else {
            await prisma.alertaCondicionFarmaco.create({
              data: { principioActivoId: pa.id, condicionClinicaId: condicion.id, ...campos },
            });
          }
        }
        r.escritas.alertas++;
      });
    }
  }

  return r;
}

/** Antes de producción: borra todo lo que se aprobó sin revisión. */
export async function purgarDatosDePrueba(prisma: PrismaClient) {
  const [controles, dosis, alertas] = await prisma.$transaction([
    prisma.controlFarmaco.deleteMany({ where: { revisadoPor: REVISOR_PRUEBA } }),
    prisma.dosisPediatricaFarmaco.deleteMany({ where: { revisadoPor: REVISOR_PRUEBA } }),
    prisma.alertaCondicionFarmaco.deleteMany({ where: { fuente: REVISOR_PRUEBA } }),
  ]);
  return { controles: controles.count, dosis: dosis.count, alertas: alertas.count };
}
