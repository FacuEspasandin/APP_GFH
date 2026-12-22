/**
 * Saca de la base el contexto de los pacientes demo y lo deja en `contextos.json`.
 *
 *   npx tsx test/caracterizacion/exportar.ts
 *
 * Se corre una sola vez para fijar la línea base. Volver a correrlo cambia la
 * foto contra la que se compara: sólo si cambiaron a propósito los datos demo.
 */
import 'dotenv/config';
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { PrismaClient } from '@prisma/client';

import { RepositorioCockpitPrisma } from '../../src/infraestructura/repositorios/repositorio-cockpit-prisma';

const HOY = new Date('2026-12-22T12:00:00Z');

async function main(): Promise<void> {
  const prisma = new PrismaClient();
  const medico = await prisma.medico.findFirstOrThrow({ where: { email: 'farmanuario@demo.com' } });
  const pacientes = await prisma.paciente.findMany({
    where: { medicoId: medico.id, documento: { startsWith: 'DEMO-PRES-' } },
    orderBy: { documento: 'asc' },
    select: { id: true, documento: true },
  });
  const repo = new RepositorioCockpitPrisma(prisma as never, () => HOY);

  const casos = [];
  for (const p of pacientes) {
    const ctx = await repo.cargarContexto(medico.id, p.id);
    if (!ctx) throw new Error(`Sin contexto: ${p.documento}`);
    ctx.paciente.medicoId = 'medico-demo';
    casos.push({ nombre: p.documento, contexto: ctx });
  }
  writeFileSync(
    path.resolve(__dirname, 'contextos.json'),
    `${JSON.stringify({ hoy: HOY, casos }, (_c, v) => (v instanceof Map ? { __map: [...v] } : v), 1)}\n`,
  );
  console.log(`${casos.length} pacientes exportados`);
  await prisma.$disconnect();
}

void main();
