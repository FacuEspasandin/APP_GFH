import { Inject, Injectable, NotFoundException } from '@nestjs/common';

import { REVISOR_PRUEBA } from '../../infraestructura/catalogo/datos-curados';
import { filtroVisible } from '../../infraestructura/catalogo/datos-visibles';
import { PrismaService } from '../../infraestructura/prisma/prisma.service';
import { RepositorioCockpitPrisma } from '../../infraestructura/repositorios/repositorio-cockpit-prisma';
import { agruparControles } from './agrupar-controles';

/** Qué controlar en un paciente, según las fichas de lo que toma. Sólo lee. */
@Injectable()
export class ControlesService {
  private readonly repositorio: RepositorioCockpitPrisma;

  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {
    this.repositorio = new RepositorioCockpitPrisma(prisma);
  }

  async deUnPaciente(medicoId: string, pacienteId: string) {
    // Apagado sin publicar otra versión de la app.
    if (process.env.GFH_CONTROLES === 'off') {
      return { disponible: false, controles: [], sinDato: [] };
    }

    const contexto = await this.repositorio.cargarContexto(medicoId, pacienteId);
    if (!contexto) throw new NotFoundException('Paciente no encontrado.');

    const ids = contexto.prescripciones.flatMap((p) => p.componentes.map((c) => c.principioActivoId));
    const filas = await this.prisma.controlFarmaco.findMany({
      where: { principioActivoId: { in: ids }, ...filtroVisible() },
    });

    return {
      disponible: true,
      ...agruparControles(
        contexto.prescripciones,
        filas.map((f) => ({ ...f, dePrueba: f.revisadoPor === REVISOR_PRUEBA })),
      ),
    };
  }
}
