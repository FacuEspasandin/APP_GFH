import { TIPOS_CONTROL, type TipoControl } from '@gfh/shared-types';

export interface PrescripcionDeControles {
  id: string;
  nombreMostrado: string;
  esFarmacoLibre: boolean;
  componentes: ReadonlyArray<{ principioActivoId: string; nombre: string }>;
}

export interface FilaDeControl {
  principioActivoId: string;
  control: TipoControl;
  frecuencia: string | null;
  frase: string;
  dePrueba: boolean;
}

/**
 * De «qué controla cada fármaco» a «qué hay que controlar en este paciente».
 *
 * Un control aparece una vez y adentro los fármacos que lo piden; dos recetas
 * del mismo principio activo no lo repiten. Lo que no tiene ninguna fila va a
 * `sinDato`: omitirlo se leería como que no necesita controles (regla 5).
 */
export function agruparControles(
  prescripciones: readonly PrescripcionDeControles[],
  filas: readonly FilaDeControl[],
) {
  const porPa = new Map<string, FilaDeControl[]>();
  for (const f of filas) {
    porPa.set(f.principioActivoId, [...(porPa.get(f.principioActivoId) ?? []), f]);
  }

  const vistos = new Set<string>();
  const porControl = new Map<TipoControl, Array<ReturnType<typeof farmaco>>>();
  const sinDato: Array<{ prescripcionId: string; nombre: string; motivo: 'LIBRE' | 'SIN_DATO' }> = [];

  for (const p of prescripciones) {
    if (p.esFarmacoLibre) {
      sinDato.push({ prescripcionId: p.id, nombre: p.nombreMostrado, motivo: 'LIBRE' });
      continue;
    }
    for (const c of p.componentes) {
      if (vistos.has(c.principioActivoId)) continue;
      vistos.add(c.principioActivoId);

      const suyas = porPa.get(c.principioActivoId);
      if (!suyas) {
        const nombre =
          p.componentes.length > 1 ? `${p.nombreMostrado} (${c.nombre})` : p.nombreMostrado;
        sinDato.push({ prescripcionId: p.id, nombre, motivo: 'SIN_DATO' });
        continue;
      }
      for (const f of suyas) {
        porControl.set(f.control, [...(porControl.get(f.control) ?? []), farmaco(p, c.nombre, f)]);
      }
    }
  }

  return {
    controles: TIPOS_CONTROL.flatMap((control) => {
      const farmacos = porControl.get(control);
      return farmacos ? [{ control, farmacos }] : [];
    }),
    sinDato,
  };
}

function farmaco(p: PrescripcionDeControles, principioActivo: string, f: FilaDeControl) {
  return {
    prescripcionId: p.id,
    nombre: p.nombreMostrado,
    principioActivo,
    frecuencia: f.frecuencia,
    frase: f.frase,
    dePrueba: f.dePrueba,
  };
}
