import { Controller, Get, Inject, UseGuards } from '@nestjs/common';

import { DosisPediatricaService } from '../aplicacion/catalogo/dosis-pediatrica.service';
import { AccesoService } from '../aplicacion/suscripcion/acceso.service';
import { JwtGuard, MedicoActual } from './comun/medico-actual';
import { SuscripcionGuard } from './comun/suscripcion.guard';

/** Datos de catálogo, de pago como las demás herramientas que lo cruzan. */
@Controller('catalogo/dosis-pediatrica')
@UseGuards(JwtGuard, SuscripcionGuard)
export class DosisPediatricaController {
  constructor(
    @Inject(DosisPediatricaService) private readonly dosis: DosisPediatricaService,
    @Inject(AccesoService) private readonly acceso: AccesoService,
  ) {}

  @Get()
  async listar(@MedicoActual() medicoId: string) {
    await this.acceso.exigirSuscripcion(medicoId, 'Calcular dosis pediátricas');
    return this.dosis.listar();
  }
}
