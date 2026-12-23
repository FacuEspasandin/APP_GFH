import { Inject, Injectable } from '@nestjs/common';

import type { FilaDosisPediatrica } from '@gfh/shared-types';

import { REVISOR_PRUEBA } from '../../infraestructura/catalogo/datos-curados';
import { filtroVisible } from '../../infraestructura/catalogo/datos-visibles';
import { PrismaService } from '../../infraestructura/prisma/prisma.service';

/**
 * Las filas de dosis pediátrica aprobadas, por principio activo. La cuenta la
 * hace la app con `calcularDosisPediatrica`: acá sólo se entregan los datos.
 */
@Injectable()
export class DosisPediatricaService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async listar() {
    // Apagada sin publicar otra versión de la app.
    if (process.env.GFH_DOSIS_PEDIATRICA === 'off') return { disponible: false, farmacos: [] };

    const filas = await this.prisma.dosisPediatricaFarmaco.findMany({
      where: filtroVisible(),
      include: { principioActivo: { select: { nombre: true } } },
      orderBy: [{ principioActivo: { nombre: 'asc' } }, { indicacion: 'asc' }],
    });

    const porPa = new Map<
      string,
      { principioActivoId: string; nombre: string; filas: FilaDosisPediatrica[] }
    >();
    for (const f of filas) {
      const farmaco = porPa.get(f.principioActivoId) ?? {
        principioActivoId: f.principioActivoId,
        nombre: f.principioActivo.nombre,
        filas: [],
      };
      farmaco.filas.push({
        id: f.id,
        via: f.via,
        indicacion: f.indicacion,
        base: f.base,
        dosisMin: f.dosisMin,
        dosisMax: f.dosisMax,
        cadaHorasMin: f.cadaHorasMin,
        cadaHorasMax: f.cadaHorasMax,
        maximoDiaMg: f.maximoDiaMg,
        maximoDiaMgKg: f.maximoDiaMgKg,
        maximoDosisMg: f.maximoDosisMg,
        edadMinMeses: f.edadMinMeses,
        edadMaxMeses: f.edadMaxMeses,
        pesoMinKg: f.pesoMinKg,
        pesoMaxKg: f.pesoMaxKg,
        frase: f.frase,
        dePrueba: f.revisadoPor === REVISOR_PRUEBA,
      });
      porPa.set(f.principioActivoId, farmaco);
    }

    return { disponible: true, farmacos: [...porPa.values()] };
  }
}
