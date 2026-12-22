/**
 * Infusiones, filtrado glomerular, fenitoína y déficits de agua y sodio.
 *
 * Fórmulas aprobadas el 22/12/2026. Ninguna guarda nada ni cruza el catálogo, y
 * ninguna alimenta al motor clínico: el ajuste de dosis por fármaco sigue
 * usando Clcr (Cockcroft-Gault), no CKD-EPI.
 */
import { DatoClinicoInvalido } from './clcr';
import { RANGOS, type CampoConRango, type Rango } from './rangos';

function exigir(campo: CampoConRango, valor: number): void {
  const { min, max, minExclusivo } = RANGOS[campo] as Rango;
  const fuera = !Number.isFinite(valor) || valor > max || (minExclusivo ? valor <= min : valor < min);
  if (fuera) throw new DatoClinicoInvalido(campo, valor, `fuera de ${min} – ${max}`);
}

const a1 = (n: number): number => Math.round(n * 10) / 10;

/** mL/h = volumen / horas; gotas/min = mL/h × factor / 60. */
export function calcularInfusion(
  volumenMl: number,
  horas: number,
  gotasPorMl: number,
): { mlPorHora: number; gotasPorMin: number } {
  exigir('volumenMl', volumenMl);
  exigir('horasInfusion', horas);
  const mlPorHora = volumenMl / horas;
  return { mlPorHora: a1(mlPorHora), gotasPorMin: a1((mlPorHora * gotasPorMl) / 60) };
}

/** De una dosis en mcg/kg/min a la velocidad de la bomba. */
export function calcularVelocidadPorDosis(
  dosisMcgKgMin: number,
  pesoKg: number,
  drogaMg: number,
  volumenMl: number,
): { mlPorHora: number; concentracionMcgMl: number } {
  exigir('dosisMcgKgMin', dosisMcgKgMin);
  exigir('pesoKg', pesoKg);
  exigir('drogaMg', drogaMg);
  exigir('volumenMl', volumenMl);
  const concentracion = (drogaMg * 1000) / volumenMl;
  return {
    mlPorHora: a1((dosisMcgKgMin * pesoKg * 60) / concentracion),
    concentracionMcgMl: a1(concentracion),
  };
}

/** CKD-EPI creatinina 2021, sin raza (NKF). mL/min/1,73 m². Sólo adultos. */
export function calcularCkdEpi2021(creatininaMgDl: number, edadAnios: number, sexo: 'M' | 'F'): number {
  exigir('creatininaMgDl', creatininaMgDl);
  exigir('edadAnios', edadAnios);
  if (edadAnios < 18) throw new DatoClinicoInvalido('edadAnios', edadAnios, 'no aplica a menores');
  const kappa = sexo === 'F' ? 0.7 : 0.9;
  const alfa = sexo === 'F' ? -0.241 : -0.302;
  const cociente = creatininaMgDl / kappa;
  return a1(
    142 *
      Math.min(cociente, 1) ** alfa *
      Math.max(cociente, 1) ** -1.2 *
      0.9938 ** edadAnios *
      (sexo === 'F' ? 1.012 : 1),
  );
}

/**
 * Sheiner-Tozer clásica: medida / (k × albúmina + 0,1), con k = 0,2, o 0,1 en
 * insuficiencia renal terminal. Existe una versión revisada (0,275) que da
 * menos; se eligió la clásica.
 */
export function corregirFenitoina(
  medidaMcgMl: number,
  albuminaGDl: number,
  renalTerminal: boolean,
): number {
  exigir('fenitoinaMcgMl', medidaMcgMl);
  exigir('albuminaGDl', albuminaGDl);
  return a1(medidaMcgMl / ((renalTerminal ? 0.1 : 0.2) * albuminaGDl + 0.1));
}

/** Fracción de agua corporal: cambia con el sexo y a partir de los 65 años. */
export function fraccionAguaCorporal(sexo: 'M' | 'F', edadAnios: number): number {
  const mayor = edadAnios >= 65;
  if (sexo === 'M') return mayor ? 0.5 : 0.6;
  return mayor ? 0.45 : 0.5;
}

function aguaCorporalL(pesoKg: number, edadAnios: number, sexo: 'M' | 'F'): number {
  exigir('pesoKg', pesoKg);
  exigir('edadAnios', edadAnios);
  if (edadAnios < 18) throw new DatoClinicoInvalido('edadAnios', edadAnios, 'no aplica a menores');
  return fraccionAguaCorporal(sexo, edadAnios) * pesoKg;
}

/** Litros: agua corporal × (Na/140 − 1). Cero o negativo = no hay déficit. */
export function calcularDeficitAgua(
  sodio: number,
  pesoKg: number,
  edadAnios: number,
  sexo: 'M' | 'F',
): number {
  exigir('sodioMeqL', sodio);
  return a1(aguaCorporalL(pesoKg, edadAnios, sexo) * (sodio / 140 - 1));
}

/** mEq: agua corporal × (Na objetivo − Na actual). */
export function calcularDeficitSodio(
  sodio: number,
  objetivo: number,
  pesoKg: number,
  edadAnios: number,
  sexo: 'M' | 'F',
): number {
  exigir('sodioMeqL', sodio);
  exigir('sodioMeqL', objetivo);
  return Math.round(aguaCorporalL(pesoKg, edadAnios, sexo) * (objetivo - sodio));
}

/** Cuánto se puede subir el sodio en 24 h antes de avisar, en mEq/L. */
export const SUBIDA_MAXIMA_SODIO_24H = 8;

/**
 * Holliday-Segar: 100 mL/kg/día los primeros 10 kg, 50 los siguientes 10 y 20
 * el resto. La regla 4-2-1 es su versión por hora y no da exactamente lo mismo
 * que dividir por 24: se devuelven las dos.
 */
export function calcularMantenimiento(pesoKg: number): { mlPorDia: number; mlPorHora421: number } {
  exigir('pesoKg', pesoKg);
  const primeros = Math.min(pesoKg, 10);
  const segundos = Math.min(Math.max(pesoKg - 10, 0), 10);
  const resto = Math.max(pesoKg - 20, 0);
  return {
    mlPorDia: Math.round(primeros * 100 + segundos * 50 + resto * 20),
    mlPorHora421: a1(primeros * 4 + segundos * 2 + resto),
  };
}

/**
 * Reposición en las primeras 24 h de un quemado: factor × peso × % de superficie,
 * la mitad en las primeras 8 h desde la quemadura. El factor lo elige el médico:
 * 2 mL (American Burn Association) o 4 mL (Parkland).
 */
export function calcularReposicionQuemado(
  pesoKg: number,
  superficiePct: number,
  factorMl: 2 | 4,
): { totalMl: number; primerasOchoMl: number; mlPorHoraPrimerasOcho: number; mlPorHoraSiguientes: number } {
  exigir('pesoKg', pesoKg);
  exigir('superficieQuemadaPct', superficiePct);
  const total = factorMl * pesoKg * superficiePct;
  return {
    totalMl: Math.round(total),
    primerasOchoMl: Math.round(total / 2),
    mlPorHoraPrimerasOcho: Math.round(total / 2 / 8),
    mlPorHoraSiguientes: Math.round(total / 2 / 16),
  };
}
