import { Inject, Injectable, NotFoundException } from '@nestjs/common';

import {
  armarRespuestaCockpit,
  compararHallazgos,
  evaluarCockpit,
  type CambiosSimulados,
  type ContextoCockpit,
  type RespuestaCockpit,
} from '@gfh/motor-clinico';
import { temasDe, type TemaMencion } from '@gfh/shared-types';
import { CatalogoInteraccionesService } from '../../infraestructura/catalogo/catalogo-interacciones.service';
import { PrismaService } from '../../infraestructura/prisma/prisma.service';
import {
  ProductoInexistente,
  RepositorioCockpitPrisma,
} from '../../infraestructura/repositorios/repositorio-cockpit-prisma';
import { mencionesActivas } from '../catalogo/menciones';
import { tratamientoCambio } from '../tratamiento/tratamiento-cambio';
import { persistirInteracciones } from './persistir-interacciones';

export type { PacienteResumen, PrescripcionResumen, RespuestaCockpit } from '@gfh/motor-clinico';

/**
 * Caso de uso: evaluar el cockpit de un paciente.
 *
 * Cargar el contexto y evaluar están separados a propósito — el motor es
 * determinista y no toca la base, así que se puede testear sin Postgres.
 */
@Injectable()
export class CockpitService {
  private readonly repositorio: RepositorioCockpitPrisma;

  // `@Inject()` explícito en vez de inferir el tipo del constructor: el runner
  // de desarrollo (tsx/esbuild) no emite `emitDecoratorMetadata`, así que Nest
  // no puede resolver la dependencia sola. Es explícito y no depende del
  // compilador — si algún día se pasa a SWC o al CLI de Nest, esto sigue
  // andando igual.
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(CatalogoInteraccionesService) private readonly catalogo: CatalogoInteraccionesService,
  ) {
    this.repositorio = new RepositorioCockpitPrisma(prisma);
  }

  async evaluar(medicoId: string, pacienteId: string) {
    const contexto = await this.repositorio.cargarContexto(medicoId, pacienteId);
    if (!contexto) {
      // Mismo resultado si el paciente no existe o es de otro médico:
      // distinguirlos filtraría información sobre pacientes ajenos.
      throw new NotFoundException('Paciente no encontrado.');
    }

    const resultado = evaluarCockpit(contexto, this.catalogo.obtener(), new Date());

    // Persistir es lo que le da memoria al flag `vista`: sin esto, cada
    // apertura del cockpit vuelve a anunciar como nuevas interacciones que el
    // médico ya revisó. Es idempotente y nunca toca `vista`.
    const [, marcas] = await Promise.all([
      persistirInteracciones(this.prisma, medicoId, pacienteId, resultado.interaccionesDetectadas),
      this.marcasDeMencion(contexto),
    ]);

    const respuesta: RespuestaCockpit = armarRespuestaCockpit(contexto, resultado);
    return {
      ...respuesta,
      prescripciones: respuesta.prescripciones.map((p) => ({ ...p, ...marcas.get(p.id) })),
    };
  }

  /**
   * Qué fármacos tienen frases sobre alcohol o controles en su ficha. No es un
   * hallazgo: no tiene severidad y no pasa por el motor.
   */
  private async marcasDeMencion(contexto: ContextoCockpit) {
    const marcas = new Map<string, { temas: TemaMencion[]; productoComercialId: string }>();
    if (!mencionesActivas()) return marcas;

    const ids = contexto.prescripciones.flatMap((p) => p.componentes.map((c) => c.principioActivoId));
    const monografias = await this.prisma.monografiaFarmaco.findMany({
      where: { principioActivoId: { in: ids } },
    });
    const porPa = new Map(monografias.map((m) => [m.principioActivoId, m]));

    for (const p of contexto.prescripciones) {
      const temas = temasDe(p.componentes.map((c) => porPa.get(c.principioActivoId)));
      if (temas.length > 0 && p.productoComercialId) {
        marcas.set(p.id, { temas, productoComercialId: p.productoComercialId });
      }
    }
    return marcas;
  }

  /**
   * Cómo quedarían los hallazgos con otro tratamiento. **No escribe nada**: ni
   * prescripciones, ni interacciones detectadas, ni historial.
   */
  async simular(medicoId: string, pacienteId: string, cambios: CambiosSimulados) {
    const antes = await this.repositorio.cargarContexto(medicoId, pacienteId);
    if (!antes) throw new NotFoundException('Paciente no encontrado.');

    const base = antes.prescripciones.map((p) => p.id);
    if (cambios.quitar.some((id) => !base.includes(id))) throw tratamientoCambio();

    const despues = await this.repositorio
      .cargarContexto(medicoId, pacienteId, cambios)
      .catch((e: unknown) => {
        if (e instanceof ProductoInexistente) throw new NotFoundException('Producto no encontrado.');
        throw e;
      });
    if (!despues) throw new NotFoundException('Paciente no encontrado.');

    const hoy = new Date();
    const catalogo = this.catalogo.obtener();
    const actual = evaluarCockpit(antes, catalogo, hoy);
    const simulado = evaluarCockpit(despues, catalogo, hoy);

    return {
      base,
      ...compararHallazgos(actual.hallazgos, simulado.hallazgos),
      avisos: simulado.avisos,
    };
  }
}
