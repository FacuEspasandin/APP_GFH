/**
 * Frases de la monografía que mencionan un tema.
 *
 * No interpreta nada: elige oraciones por una lista fija de palabras y las
 * devuelve textuales. No hay severidad, y que no haya frases no dice que el
 * fármaco sea seguro (regla no negociable 5): la ficha puede no hablar del
 * tema, o hablar de otra forma.
 */
import {
  SECCIONES_MONOGRAFIA,
  enOraciones,
  type ClaveSeccion,
} from './monografia';

export const TEMAS_MENCION = ['alcohol', 'controles'] as const;
export type TemaMencion = (typeof TEMAS_MENCION)[number];

export const TITULO_TEMA: Record<TemaMencion, string> = {
  alcohol: 'Alcohol',
  controles: 'Controles',
};

export interface Mencion {
  seccion: ClaveSeccion;
  /** El título de la sección de donde salió la frase. */
  titulo: string;
  frase: string;
}

interface Regla {
  secciones: readonly ClaveSeccion[];
  buscar: RegExp;
  /** Se quita de la frase ANTES de buscar: usa la palabra para otra cosa. */
  ignorar: RegExp;
}

const REGLAS: Record<TemaMencion, Regla> = {
  alcohol: {
    // Sin «usos» ni «descripción»: ahí el alcohol aparece como indicación
    // («hígado graso no alcohólico») y no como cuidado.
    secciones: [
      'posologia',
      'interacciones',
      'contraindicaciones',
      'precauciones',
      'embarazo',
      'lactancia',
      'reaccionesAdversas',
    ],
    buscar: /\b(alcoh|alcoól|etanol|etílic)/i,
    // Los excipientes y «no alcohólico» no hablan de beber.
    ignorar:
      /\bno alcoh[oó]lic\w*|\balcohol (benc[ií]lico|cet[ií]lico|cetoestear[ií]lico|polivin[ií]lico)/gi,
  },
  controles: {
    // La descripción entra porque ahí están los rangos terapéuticos (digoxina,
    // amiodarona). Embarazo y lactancia tienen su propia verificación.
    secciones: [
      'posologia',
      'interacciones',
      'contraindicaciones',
      'precauciones',
      'reaccionesAdversas',
      'descripcion',
    ],
    buscar:
      /\bmonitor|\bcontrol(es|ar|ando)?\b|\bvigil(ar|e|ancia|ando)\b|\bINR\b|\b(evaluar|evaluando|valorar|medir|determinar|realizar) (la |el |los |las )?(funci[oó]n|niveles|hemograma|ECG)|\b(niveles|concentraci[oó]n plasm[aá]tica) terap[eé]utic|dosificaci[oó]n plasm[aá]tica/i,
    // «Hasta lograr el control de la arritmia» es el objetivo, no un control.
    ignorar: /\blograr el control\b/gi,
  },
};

type Monografia = Partial<Record<ClaveSeccion, string | null>> | null | undefined;

function delTema(monografia: NonNullable<Monografia>, tema: TemaMencion): Mencion[] {
  const { secciones, buscar, ignorar } = REGLAS[tema];

  return SECCIONES_MONOGRAFIA.filter((s) => secciones.includes(s.clave)).flatMap((s) =>
    enOraciones(monografia[s.clave] ?? '')
      .filter((frase) => buscar.test(frase.replace(ignorar, '')))
      .map((frase) => ({ seccion: s.clave, titulo: s.titulo, frase })),
  );
}

export function mencionesDe(monografia: Monografia): Record<TemaMencion, Mencion[]> {
  if (!monografia) return { alcohol: [], controles: [] };
  return {
    alcohol: delTema(monografia, 'alcohol'),
    controles: delTema(monografia, 'controles'),
  };
}

/** Qué temas menciona, en el orden fijo de `TEMAS_MENCION`. */
export function temasDe(monografias: readonly Monografia[]): TemaMencion[] {
  const todas = monografias.map(mencionesDe);
  return TEMAS_MENCION.filter((tema) => todas.some((m) => m[tema].length > 0));
}
