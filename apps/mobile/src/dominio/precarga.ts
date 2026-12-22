/**
 * Calculadoras abiertas desde un paciente: con qué arrancan y qué cambió.
 *
 * Dos reglas:
 *   - Un dato que no está cargado queda sin contestar. Que una condición no
 *     figure no significa que el paciente no la tenga (regla 5), así que nunca
 *     se precarga un «no».
 *   - El resultado no se guarda. Sólo los DATOS que el médico corrigió se
 *     pueden sobrescribir en el paciente, y únicamente si lo pide.
 */
import { RANGOS, type Borrador, type Rango, type Unidades } from '@gfh/shared-types';

import type { CondicionesYAlergias, PacienteCockpit, PacienteHepatico } from '@/api/tipos';
import { borradorDesde, cuerpoDeGuardado, perderiaLaClase } from './hepatico';
import { aBorradorDelMolde, desdeBorradorDelMolde } from './molde-child-pugh';

export type CalculadoraDePaciente =
  | 'clcr'
  | 'imc'
  | 'superficie-corporal'
  | 'peso-ideal'
  | 'child-pugh'
  | 'cha2ds2-vasc'
  | 'ckd-epi'
  | 'dosis-infusion'
  | 'deficit-agua'
  | 'deficit-sodio'
  | 'holliday-segar'
  | 'quemados';

/** Lo que se ofrece desde el paciente, en el orden en que se muestra. */
export const CALCULADORAS_DE_PACIENTE: readonly {
  clave: CalculadoraDePaciente;
  titulo: string;
  detalle: string;
  ruta: string;
}[] = [
  { clave: 'clcr', titulo: 'Clearance de creatinina', detalle: 'Cockcroft-Gault', ruta: '/herramientas/clcr' },
  { clave: 'ckd-epi', titulo: 'Filtrado glomerular (CKD-EPI)', detalle: 'CKD-EPI 2021', ruta: '/herramientas/ckd-epi' },
  { clave: 'imc', titulo: 'Índice de masa corporal', detalle: 'Peso y talla', ruta: '/herramientas/imc' },
  { clave: 'superficie-corporal', titulo: 'Superficie corporal', detalle: 'Mosteller', ruta: '/herramientas/superficie-corporal' },
  { clave: 'peso-ideal', titulo: 'Peso ideal y ajustado', detalle: 'Devine', ruta: '/herramientas/peso-ideal' },
  { clave: 'child-pugh', titulo: 'Child-Pugh', detalle: 'Función hepática', ruta: '/herramientas/hepatico' },
  { clave: 'cha2ds2-vasc', titulo: 'CHA2DS2-VASc', detalle: 'Riesgo de ACV en fibrilación auricular', ruta: '/herramientas/cha2ds2-vasc' },
  { clave: 'dosis-infusion', titulo: 'Dosis en infusión', detalle: 'mcg/kg/min a mL/h', ruta: '/herramientas/dosis-infusion' },
  { clave: 'deficit-agua', titulo: 'Déficit de agua libre', detalle: 'Hipernatremia', ruta: '/herramientas/deficit-agua' },
  { clave: 'deficit-sodio', titulo: 'Déficit de sodio', detalle: 'Hiponatremia', ruta: '/herramientas/deficit-sodio' },
  { clave: 'holliday-segar', titulo: 'Mantenimiento (Holliday-Segar)', detalle: 'Líquidos por peso', ruta: '/herramientas/holliday-segar' },
  { clave: 'quemados', titulo: 'Reposición en quemados', detalle: 'Primeras 24 horas', ruta: '/herramientas/quemados' },
];

export interface DatosDelPaciente {
  paciente: PacienteCockpit;
  /** Las cargadas por el médico, con el id del catálogo. */
  condiciones: CondicionesYAlergias['condiciones'];
  /** Sólo hace falta para Child-Pugh. */
  hepatico?: PacienteHepatico;
}

export interface Precarga {
  borrador: Record<string, string>;
  /** Lo que la calculadora pide y el paciente no tiene. */
  faltan: string[];
  /** Avisos sobre los datos o sobre si la fórmula aplica. */
  avisos: string[];
}

export type AccionCambio =
  | { tipo: 'datos'; datos: Record<string, unknown> }
  | { tipo: 'hepatico'; datos: Record<string, unknown> }
  | { tipo: 'agregar-condicion'; codigo: string }
  | { tipo: 'quitar-condicion'; condicionId: string };

export interface Cambio {
  clave: string;
  rotulo: string;
  antes: string;
  despues: string;
  accion: AccionCambio;
}

export interface Cambios {
  cambios: Cambio[];
  /** Lo que se cambió pero no se puede sobrescribir desde acá, y por qué. */
  notas: string[];
}

type CampoNumerico = 'pesoKg' | 'alturaCm' | 'creatininaMgDl';

const NUMERICOS: Record<CampoNumerico, { rotulo: string; unidad: string; rango: Rango }> = {
  pesoKg: { rotulo: 'Peso', unidad: 'kg', rango: RANGOS.pesoKg },
  alturaCm: { rotulo: 'Talla', unidad: 'cm', rango: RANGOS.alturaCm },
  creatininaMgDl: { rotulo: 'Creatinina', unidad: 'mg/dL', rango: RANGOS.creatininaMgDl },
};

/** Qué dato del paciente alimenta cada campo de cada calculadora. */
const CAMPOS_NUMERICOS: Partial<Record<CalculadoraDePaciente, Record<string, CampoNumerico>>> = {
  clcr: { pesoKg: 'pesoKg', creatininaMgDl: 'creatininaMgDl' },
  imc: { pesoKg: 'pesoKg', alturaCm: 'alturaCm' },
  'superficie-corporal': { pesoKg: 'pesoKg', tallaCm: 'alturaCm' },
  'peso-ideal': { tallaCm: 'alturaCm', pesoKg: 'pesoKg' },
  'ckd-epi': { creatininaMgDl: 'creatininaMgDl' },
  'dosis-infusion': { pesoKg: 'pesoKg' },
  'deficit-agua': { pesoKg: 'pesoKg' },
  'deficit-sodio': { pesoKg: 'pesoKg' },
  'holliday-segar': { pesoKg: 'pesoKg' },
  quemados: { pesoKg: 'pesoKg' },
};

/** Cuáles piden la edad y el sexo como campos propios. */
const CON_EDAD: readonly CalculadoraDePaciente[] = ['clcr', 'ckd-epi', 'deficit-agua', 'deficit-sodio'];
const CON_SEXO: readonly CalculadoraDePaciente[] = [...CON_EDAD, 'peso-ideal'];
/** Fórmulas que no valen en menores. */
const SOLO_ADULTOS: readonly CalculadoraDePaciente[] = ['clcr', 'imc', 'ckd-epi', 'deficit-agua', 'deficit-sodio'];

const NOMBRE_SEXO: Record<string, string> = { M: 'Hombre', F: 'Mujer', OTRO: 'Otro' };

const CONDICIONES_CHA2DS2 = [
  { campo: 'icc', codigos: ['ICC'], rotulo: 'Insuficiencia cardíaca', alta: 'ICC' },
  { campo: 'hipertension', codigos: ['HTA'], rotulo: 'Hipertensión arterial', alta: 'HTA' },
  // Sin `alta`: hay dos tipos de diabetes y «sí» no dice cuál.
  { campo: 'diabetes', codigos: ['DM1', 'DM2'], rotulo: 'Diabetes mellitus', alta: null },
] as const;

function bandaDeEdad(edad: number): string {
  if (edad >= 75) return 'mayor75';
  return edad >= 65 ? 'de65a74' : 'menor65';
}

function aNumero(v: string | number | null): number | null {
  return v === null ? null : Number(v);
}

function moldeHepaticoGuardado(h: PacienteHepatico) {
  return aBorradorDelMolde(
    borradorDesde({
      ...h,
      bilirrubinaMgDl: aNumero(h.bilirrubinaMgDl),
      albuminaGDl: aNumero(h.albuminaGDl),
      inr: aNumero(h.inr),
    }),
  );
}

export function precargar(clave: CalculadoraDePaciente, datos: DatosDelPaciente): Precarga {
  const p = datos.paciente;
  const borrador: Record<string, string> = {};
  const faltan: string[] = [];
  const avisos: string[] = [];

  for (const [campo, dato] of Object.entries(CAMPOS_NUMERICOS[clave] ?? {})) {
    const valor = p[dato];
    if (valor === null) faltan.push(NUMERICOS[dato].rotulo.toLowerCase());
    else borrador[campo] = String(valor);
  }

  if (CON_EDAD.includes(clave)) borrador.edadAnios = String(p.edadAnios);
  if (CON_SEXO.includes(clave)) borrador.sexo = p.sexo;
  if (SOLO_ADULTOS.includes(clave) && p.edadAnios < 18) {
    avisos.push('Esta fórmula no aplica a menores de 18 años.');
  }

  if (clave === 'cha2ds2-vasc') {
    borrador.edad = bandaDeEdad(p.edadAnios);
    if (p.sexo === 'M') borrador.sexoFemenino = 'no';
    else if (p.sexo === 'F') borrador.sexoFemenino = 'si';
    else faltan.push('sexo biológico');

    const cargadas = new Set(datos.condiciones.map((c) => c.codigo));
    for (const c of CONDICIONES_CHA2DS2) {
      if (c.codigos.some((codigo) => cargadas.has(codigo))) borrador[c.campo] = 'si';
      else faltan.push(c.rotulo.toLowerCase());
    }
    faltan.push('ACV, AIT o tromboembolismo previo', 'enfermedad vascular');
    avisos.push('Que una condición no esté cargada no significa que no la tenga: revisala.');
  }

  if (clave === 'child-pugh' && datos.hepatico) {
    Object.assign(borrador, moldeHepaticoGuardado(datos.hepatico).borrador);
    if (p.childPughClase) avisos.push(`Clase guardada en el paciente: ${p.childPughClase}.`);
    for (const [campo, rotulo] of [
      ['bilirrubina', 'bilirrubina'],
      ['albumina', 'albúmina'],
      ['inr', 'INR'],
      ['ascitis', 'ascitis'],
      ['encefalopatia', 'encefalopatía'],
    ] as const) {
      if (borrador[campo] === undefined) faltan.push(rotulo);
    }
  }

  return { borrador, faltan, avisos };
}

/** `null` si no está escrito o no es un valor que se pueda guardar. */
function leerNumero(texto: string | undefined, rango: Rango): number | null {
  if (texto === undefined || texto.trim() === '') return null;
  const n = Number(texto.replace(',', '.'));
  if (!Number.isFinite(n) || n > rango.max) return null;
  return rango.minExclusivo ? (n > rango.min ? n : null) : n >= rango.min ? n : null;
}

export function cambiosRespectoDelPaciente(
  clave: CalculadoraDePaciente,
  datos: DatosDelPaciente,
  borrador: Borrador,
  unidades: Unidades,
): Cambios {
  const p = datos.paciente;
  const cambios: Cambio[] = [];
  const notas: string[] = [];

  for (const [campo, dato] of Object.entries(CAMPOS_NUMERICOS[clave] ?? {})) {
    const { rotulo, unidad, rango } = NUMERICOS[dato];
    const nuevo = leerNumero(borrador[campo], rango);
    const actual = p[dato];
    if (nuevo === null || nuevo === actual) continue;
    cambios.push({
      clave: dato,
      rotulo,
      antes: actual === null ? 'sin dato' : `${actual} ${unidad}`,
      despues: `${nuevo} ${unidad}`,
      accion: { tipo: 'datos', datos: { [dato]: nuevo } },
    });
  }

  if (CON_SEXO.includes(clave) && borrador.sexo && borrador.sexo !== p.sexo) {
    cambios.push({
      clave: 'sexo',
      rotulo: 'Sexo biológico',
      antes: NOMBRE_SEXO[p.sexo] ?? p.sexo,
      despues: NOMBRE_SEXO[borrador.sexo] ?? borrador.sexo,
      accion: { tipo: 'datos', datos: { sexo: borrador.sexo } },
    });
  }

  if (CON_EDAD.includes(clave)) {
    const edad = leerNumero(borrador.edadAnios, RANGOS.edadAnios);
    if (edad !== null && edad !== p.edadAnios) {
      notas.push('La edad sale de la fecha de nacimiento: se corrige desde «Editar paciente».');
    }
  }

  if (clave === 'cha2ds2-vasc') {
    for (const c of CONDICIONES_CHA2DS2) {
      const respuesta = borrador[c.campo];
      const cargadas = datos.condiciones.filter((x) => (c.codigos as readonly string[]).includes(x.codigo));
      if (respuesta === 'si' && cargadas.length === 0) {
        if (c.alta === null) {
          notas.push('Diabetes: cargala en «Condiciones y alergias» indicando el tipo.');
          continue;
        }
        cambios.push({
          clave: c.campo,
          rotulo: c.rotulo,
          antes: 'sin cargar',
          despues: 'cargada',
          accion: { tipo: 'agregar-condicion', codigo: c.alta },
        });
      }
      if (respuesta === 'no') {
        for (const x of cargadas) {
          cambios.push({
            clave: `quitar-${x.codigo}`,
            rotulo: x.nombre,
            antes: 'cargada',
            despues: 'quitada',
            accion: { tipo: 'quitar-condicion', condicionId: x.id },
          });
        }
      }
    }
  }

  if (clave === 'child-pugh' && datos.hepatico) {
    const guardado = moldeHepaticoGuardado(datos.hepatico);
    const antes = cuerpoDeGuardado(desdeBorradorDelMolde(guardado.borrador, guardado.unidades));
    const despues = cuerpoDeGuardado(desdeBorradorDelMolde(borrador, unidades));
    const distintos = Object.keys(despues).filter((k) => despues[k] !== antes[k]);
    const clase = datos.paciente.childPughClase;
    const pierdeLaClase = perderiaLaClase(clase, desdeBorradorDelMolde(borrador, unidades));
    if (distintos.length > 0 && pierdeLaClase) {
      notas.push(
        `Para actualizar el paciente completá los cinco criterios: con menos se perdería la clase ${clase} guardada.`,
      );
    } else if (distintos.length > 0) {
      cambios.push({
        clave: 'hepatico',
        rotulo: 'Datos hepáticos',
        antes: datos.paciente.childPughClase ? `clase ${datos.paciente.childPughClase}` : 'sin clase',
        despues: 'los de esta calculadora',
        accion: { tipo: 'hepatico', datos: despues },
      });
    }
  }

  return { cambios, notas };
}

/** Un Clcr escrito a mano se reemplaza por el calculado si cambian sus datos. */
export function avisoDeClcrManual(paciente: PacienteCockpit, cambios: readonly Cambio[]): string | null {
  if (paciente.clcrOrigen !== 'INGRESADO_MANUAL') return null;
  const tocaElClcr = cambios.some((c) => ['pesoKg', 'creatininaMgDl', 'sexo'].includes(c.clave));
  return tocaElClcr
    ? 'El Clcr de este paciente fue ingresado a mano. Al actualizar, se reemplaza por el calculado.'
    : null;
}
