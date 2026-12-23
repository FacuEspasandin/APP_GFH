import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';

import { AlternativasService } from './aplicacion/alternativas/alternativas.service';
import { AuthService } from './aplicacion/auth/auth.service';
import { AyudaService } from './aplicacion/ayuda/ayuda.service';
import { ChatIaService } from './aplicacion/chat-ia/chat-ia.service';
import { GoogleAuthService } from './aplicacion/auth/google-auth.service';
import { HashService } from './aplicacion/auth/hash.service';
import { CatalogoService } from './aplicacion/catalogo/catalogo.service';
import { CockpitService } from './aplicacion/cockpit/cockpit.service';
import { DosisPediatricaService } from './aplicacion/catalogo/dosis-pediatrica.service';
import { ControlesService } from './aplicacion/controles/controles.service';
import { FotoService } from './aplicacion/foto/foto.service';
import { HerramientasService } from './aplicacion/herramientas/herramientas.service';
import { PerfilService } from './aplicacion/perfil/perfil.service';
import { SuscripcionService } from './aplicacion/suscripcion/suscripcion.service';
import { DemoService } from './aplicacion/demo/demo.service';
import { AccesoService } from './aplicacion/suscripcion/acceso.service';
import { PlanGuard } from './presentacion/comun/requiere-suscripcion';
import { ConsentimientoGuard } from './presentacion/comun/requiere-consentimiento';
import { LimiteChatDiarioGuard } from './presentacion/comun/limite-chat-diario.guard';
import { EventosService } from './aplicacion/historial/eventos.service';
import { PushService } from './aplicacion/notificaciones/push.service';
import { PacientesService } from './aplicacion/pacientes/pacientes.service';
import { TratamientoService } from './aplicacion/tratamiento/tratamiento.service';
import { ClienteAnthropic } from './infraestructura/anthropic/cliente-anthropic';
import { CatalogoInteraccionesService } from './infraestructura/catalogo/catalogo-interacciones.service';
import { NotificacionesCronService } from './infraestructura/mantenimiento/notificaciones-cron.service';
import { PurgaSesionesService } from './infraestructura/mantenimiento/purga-sesiones.service';
import { PrismaModule } from './infraestructura/prisma/prisma.module';
import { RagService } from './infraestructura/rag/rag.service';
import { AlternativasController } from './presentacion/alternativas.controller';
import { AuthController } from './presentacion/auth.controller';
import { AyudaController } from './presentacion/ayuda.controller';
import { ChatIaController } from './presentacion/chat-ia.controller';
import { CockpitController } from './presentacion/cockpit.controller';
import { ControlesController } from './presentacion/controles.controller';
import { DosisPediatricaController } from './presentacion/dosis-pediatrica.controller';
import { PacientesController } from './presentacion/pacientes.controller';
import { PerfilController, RevenueCatController } from './presentacion/perfil.controller';
import { SaludController } from './presentacion/salud.controller';
import { SuscripcionGuard } from './presentacion/comun/suscripcion.guard';
import {
  CatalogoController,
  HerramientasController,
  TratamientoController,
} from './presentacion/tratamiento.controller';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    JwtModule.register({
      global: true,
      secret: exigirSecreto(),
      // El tipo de `expiresIn` es una plantilla literal ("15m", "1h"…), así que
      // una variable de entorno no encaja sin afirmarlo.
      signOptions: { expiresIn: exigirTtlDelAccessToken() },
    }),
    // Rate limiting global; login/registro/refresh lo ajustan hacia abajo con
    // @Throttle en su propio controlador.
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 120 }]),
  ],
  controllers: [
    SaludController,
    AuthController,
    PacientesController,
    CockpitController,
    ControlesController,
    DosisPediatricaController,
    TratamientoController,
    CatalogoController,
    HerramientasController,
    AlternativasController,
    PerfilController,
    RevenueCatController,
    AyudaController,
    ChatIaController,
  ],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    CatalogoInteraccionesService,
    HashService,
    GoogleAuthService,
    AuthService,
    CockpitService,
    ControlesService,
    DosisPediatricaService,
    AccesoService,
    PlanGuard,
    ConsentimientoGuard,
    LimiteChatDiarioGuard,
    DemoService,
    EventosService,
    PacientesService,
    TratamientoService,
    CatalogoService,
    HerramientasService,
    AlternativasService,
    FotoService,
    PerfilService,
    SuscripcionService,
    SuscripcionGuard,
    PurgaSesionesService,
    PushService,
    NotificacionesCronService,
    AyudaService,
    ClienteAnthropic,
    RagService,
    ChatIaService,
  ],
})
export class AppModule {}

/**
 * El access token vive como mucho 15 minutos. Antes cualquier valor de
 * `JWT_ACCESS_TTL` se aceptaba sin mirarlo: un `7d` de más dejaba un token robado
 * útil una semana. Con el `JwtGuard` que consulta la sesión el riesgo es menor,
 * pero un tope acá evita que una variable mal puesta lo vuelva a abrir.
 */
function exigirTtlDelAccessToken(): `${number}m` {
  const valor = process.env.JWT_ACCESS_TTL ?? '15m';
  const m = /^(\d{1,2})m$/.exec(valor);
  if (!m || Number(m[1]) < 1 || Number(m[1]) > 15) {
    throw new Error(`JWT_ACCESS_TTL tiene que ser de 1m a 15m (hoy: "${valor}").`);
  }
  return valor as `${number}m`;
}

/**
 * Sin secreto no se arranca. Un default en el código es un backend firmando
 * tokens con una clave pública de hecho — y nadie se entera hasta que alguien
 * se emite un token de otro médico.
 */
function exigirSecreto(): string {
  const secreto = process.env.JWT_ACCESS_SECRET;
  if (!secreto || secreto.length < 32) {
    throw new Error(
      'JWT_ACCESS_SECRET falta o es demasiado corto (mínimo 32 caracteres). ' +
        'Generá uno con: node -e "console.log(require(\'crypto\').randomBytes(48).toString(\'base64url\'))"',
    );
  }
  return secreto;
}
