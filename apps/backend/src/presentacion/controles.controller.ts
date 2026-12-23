import { Controller, Get, Inject, Param, ParseUUIDPipe, UseGuards } from '@nestjs/common';

import { ControlesService } from '../aplicacion/controles/controles.service';
import { AccesoService } from '../aplicacion/suscripcion/acceso.service';
import { JwtGuard, MedicoActual } from './comun/medico-actual';
import { SuscripcionGuard } from './comun/suscripcion.guard';

@Controller('pacientes/:pacienteId/controles')
@UseGuards(JwtGuard, SuscripcionGuard)
export class ControlesController {
  constructor(
    @Inject(ControlesService) private readonly controles: ControlesService,
    @Inject(AccesoService) private readonly acceso: AccesoService,
  ) {}

  @Get()
  async obtener(
    @MedicoActual() medicoId: string,
    @Param('pacienteId', new ParseUUIDPipe()) pacienteId: string,
  ) {
    await this.acceso.exigirSuscripcion(medicoId, 'Ver los controles de tus pacientes');
    return this.controles.deUnPaciente(medicoId, pacienteId);
  }
}
