import { MESES_ADULTO, RANGOS, type FilaDosisPediatrica } from '@gfh/shared-types';

import type { FarmacoPediatrico } from '@/api/tipos';

/** Peso y edad escritos como texto → lo que pide la cuenta, o `null` si falta. */
export function datosDelNino(pesoKg: string, anios: string, meses: string) {
  const num = (v: string) => (v.trim() === '' ? null : Number(v.replace(',', '.')));
  const peso = num(pesoKg);
  const a = num(anios);
  const m = num(meses);

  if (peso === null || !(peso > 0) || peso > RANGOS.pesoKg.max) return null;
  if (a === null && m === null) return null;
  if ([a, m].some((v) => v !== null && (!Number.isInteger(v) || v < 0))) return null;

  return { pesoKg: peso, edadMeses: (a ?? 0) * 12 + (m ?? 0) };
}

/** Edad en meses cumplidos a partir de la fecha de nacimiento (ISO). */
export function mesesCumplidos(fechaNacimiento: string, hoy = new Date()): number {
  const n = new Date(fechaNacimiento);
  const meses = (hoy.getUTCFullYear() - n.getUTCFullYear()) * 12 + hoy.getUTCMonth() - n.getUTCMonth();
  return hoy.getUTCDate() < n.getUTCDate() ? meses - 1 : meses;
}

export const esMenor = (edadMeses: number) => edadMeses < MESES_ADULTO;

/** Sin acentos ni mayúsculas, para buscar. */
const plano = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();

export function filtrarFarmacos(farmacos: readonly FarmacoPediatrico[], consulta: string) {
  const q = plano(consulta.trim());
  return q ? farmacos.filter((f) => plano(f.nombre).includes(q)) : [...farmacos];
}

const NOMBRE_VIA: Record<string, string> = { ORAL: 'vía oral', IV: 'intravenosa' };

export function etiquetaFila(f: FilaDosisPediatrica): string {
  const via = NOMBRE_VIA[f.via];
  // «Vía oral · vía oral» sobra cuando la indicación ya es la vía.
  return via && !/^v[ií]a /i.test(f.indicacion) ? `${f.indicacion} · ${via}` : f.indicacion;
}
