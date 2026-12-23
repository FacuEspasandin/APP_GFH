/**
 * La cuenta de una dosis pediátrica a partir de la fila que se curó desde la
 * ficha. Determinista: no estima nada que la fila no diga.
 *
 * Reglas:
 *   - Fuera de la edad o del peso de la fila no hay resultado.
 *   - Los topes de la ficha recortan; si la ficha no da ninguno, se avisa.
 *   - Sin intervalo en la ficha no se parte la dosis del día en tomas.
 */

export type BaseDosis = 'MG_KG_DIA' | 'MG_KG_DOSIS' | 'MG_DIA' | 'MG_DOSIS';

/** Desde esta edad la ficha pediátrica no aplica. */
export const MESES_ADULTO = 18 * 12;

export interface FilaDosisPediatrica {
  id: string;
  via: string;
  indicacion: string;
  base: BaseDosis;
  dosisMin: number;
  dosisMax: number | null;
  cadaHorasMin: number | null;
  cadaHorasMax: number | null;
  maximoDiaMg: number | null;
  maximoDiaMgKg: number | null;
  maximoDosisMg: number | null;
  edadMinMeses: number | null;
  edadMaxMeses: number | null;
  pesoMinKg: number | null;
  pesoMaxKg: number | null;
  frase: string;
  /** Aprobada para probar, sin revisión farmacéutica. */
  dePrueba: boolean;
}

export interface Franja {
  min: number;
  max: number;
}

export type DosisPediatrica =
  | { estado: 'FUERA_DE_RANGO'; motivo: string }
  | {
      estado: 'OK';
      porToma: Franja | null;
      porDia: Franja | null;
      cadaHoras: string | null;
      /** Topes que aplican, ya en mg. */
      topeDiaMg: number | null;
      topeDosisMg: number | null;
      /** La cuenta llegó a un tope y se recortó. */
      recortada: boolean;
      sinMaximo: boolean;
      cuenta: string[];
    };

const numero = (n: number) => String(Math.round(n * 100) / 100).replace('.', ',');
const franja = (f: Franja) => (f.min === f.max ? numero(f.min) : `${numero(f.min)} a ${numero(f.max)}`);
const edad = (meses: number) =>
  meses % 12 === 0 ? `${meses / 12} años` : meses < 24 ? `${meses} meses` : `${Math.floor(meses / 12)} años`;

function motivoFuera(fila: FilaDosisPediatrica, pesoKg: number, edadMeses: number): string | null {
  if (edadMeses >= MESES_ADULTO) return 'Es para menores de 18 años.';
  if (fila.edadMinMeses !== null && edadMeses < fila.edadMinMeses) {
    return `La ficha la indica desde los ${edad(fila.edadMinMeses)}.`;
  }
  // El máximo en meses es el último mes incluido: 215 = hasta los 17 años.
  if (fila.edadMaxMeses !== null && edadMeses > fila.edadMaxMeses) {
    return `La ficha la indica hasta los ${Math.floor(fila.edadMaxMeses / 12)} años.`;
  }
  if (fila.pesoMinKg !== null && pesoKg < fila.pesoMinKg) {
    return `La ficha la indica desde ${numero(fila.pesoMinKg)} kg.`;
  }
  if (fila.pesoMaxKg !== null && pesoKg > fila.pesoMaxKg) {
    return `La ficha la indica hasta ${numero(fila.pesoMaxKg)} kg.`;
  }
  return null;
}

export function calcularDosisPediatrica(
  fila: FilaDosisPediatrica,
  { pesoKg, edadMeses }: { pesoKg: number; edadMeses: number },
): DosisPediatrica {
  const motivo = motivoFuera(fila, pesoKg, edadMeses);
  if (motivo) return { estado: 'FUERA_DE_RANGO', motivo };

  const porKg = fila.base === 'MG_KG_DIA' || fila.base === 'MG_KG_DOSIS';
  const porDosis = fila.base === 'MG_KG_DOSIS' || fila.base === 'MG_DOSIS';
  const factor = porKg ? pesoKg : 1;
  const calculada: Franja = {
    min: fila.dosisMin * factor,
    max: (fila.dosisMax ?? fila.dosisMin) * factor,
  };

  // Tomas por día: con un intervalo «cada 12-24 h» son de 1 a 2.
  const tomas: Franja | null =
    fila.cadaHorasMin === null
      ? null
      : {
          min: 24 / (fila.cadaHorasMax ?? fila.cadaHorasMin),
          max: 24 / fila.cadaHorasMin,
        };

  const topesDia = [
    fila.maximoDiaMg,
    fila.maximoDiaMgKg === null ? null : fila.maximoDiaMgKg * pesoKg,
  ].filter((t): t is number => t !== null);
  const topeDiaMg = topesDia.length ? Math.min(...topesDia) : null;
  const topeDosisMg = fila.maximoDosisMg;

  let recortada = false;
  const recortar = (f: Franja, tope: number | null): Franja => {
    if (tope === null || f.max <= tope) return f;
    recortada = true;
    return { min: Math.min(f.min, tope), max: tope };
  };

  let porToma: Franja | null;
  let porDia: Franja | null;

  if (porDosis) {
    porToma = recortar(recortar(calculada, topeDosisMg), topeDiaMg);
    porDia = tomas && { min: porToma.min * tomas.min, max: porToma.max * tomas.max };
    if (porDia && tomas && topeDiaMg !== null && porDia.max > topeDiaMg) {
      porDia = recortar(porDia, topeDiaMg);
      porToma = recortar(porToma, topeDiaMg / tomas.max);
    }
  } else {
    porDia = recortar(calculada, topeDiaMg);
    porToma = tomas && recortar({ min: porDia.min / tomas.max, max: porDia.max / tomas.min }, topeDosisMg);
  }

  const unidad = porDosis ? 'por toma' : 'por día';
  const origen = { min: fila.dosisMin, max: fila.dosisMax ?? fila.dosisMin };
  const cuenta = [
    porKg
      ? `${franja(origen)} mg/kg ${unidad} × ${numero(pesoKg)} kg = ${franja(calculada)} mg ${unidad}`
      : `${franja(origen)} mg ${unidad}, sin ajustar por peso`,
  ];
  if (recortada) cuenta.push('Recortada al máximo de la ficha.');

  return {
    estado: 'OK',
    porToma,
    porDia,
    cadaHoras:
      fila.cadaHorasMin === null
        ? null
        : fila.cadaHorasMax === null || fila.cadaHorasMax === fila.cadaHorasMin
          ? `cada ${fila.cadaHorasMin} h`
          : `cada ${fila.cadaHorasMin} a ${fila.cadaHorasMax} h`,
    topeDiaMg,
    topeDosisMg,
    recortada,
    sinMaximo: topeDiaMg === null && topeDosisMg === null,
    cuenta,
  };
}

export const mostrarFranja = (f: Franja) => `${franja(f)} mg`;
