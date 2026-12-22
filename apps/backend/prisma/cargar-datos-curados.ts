/**
 * Carga los datos curados de PRUEBA (controles, dosis pediátrica y alertas por
 * alcoholismo), aprobados sin revisión farmacéutica.
 *
 *   tsx prisma/cargar-datos-curados.ts            → simulacro
 *   tsx prisma/cargar-datos-curados.ts --aplicar  → escribe
 *   tsx prisma/cargar-datos-curados.ts --purgar   → borra lo de prueba
 *
 * Se puede correr las veces que haga falta: no duplica y no pisa filas que ya
 * revisó una persona.
 */
import { PrismaClient } from '@prisma/client';

import {
  cargarDatosCurados,
  leerDatosDePrueba,
  purgarDatosDePrueba,
} from '../src/infraestructura/catalogo/datos-curados';

const prisma = new PrismaClient();

async function main() {
  if (process.argv.includes('--purgar')) {
    console.log('borradas:', await purgarDatosDePrueba(prisma));
    return;
  }
  const aplicar = process.argv.includes('--aplicar');
  const r = await cargarDatosCurados(prisma, leerDatosDePrueba(), { aplicar });
  console.log(aplicar ? 'APLICADO' : 'SIMULACRO', r.escritas, 'respetadas:', r.respetadas);
  if (r.rechazadas.length) {
    console.log('rechazadas:\n  ' + r.rechazadas.join('\n  '));
    process.exitCode = 1;
  }
  if (!aplicar) console.log('Nada se escribió. Volvé a correr con --aplicar.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
