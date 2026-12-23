import { normalizar, type Especialidad } from '@gfh/shared-types';

import type { NombreIcono } from '@/ui/iconos';

/**
 * El catálogo de herramientas sueltas, como dato.
 *
 * Antes era una lista de cinco filas escritas a mano en la pantalla. Está acá
 * porque van a ser veinte: agregar la número seis tiene que ser una entrada en
 * esta lista y nada más, y porque filtrar y buscar se rompen en silencio —una
 * herramienta que no aparece en su categoría no tira ningún error— así que se
 * prueban aparte del `.tsx`.
 */

// --- categorías --------------------------------------------------------------

/**
 * Por **aparato**, no por especialidad.
 *
 * Se evaluó agrupar por especialidad y no cierra: las cinco que cruzan el
 * catálogo —ajuste renal, hepático, embarazo, condición, interacciones— las usa
 * un cardiólogo igual que un nefrólogo, así que caerían todas en un cajón
 * «transversal» que nadie abre. Además la especialidad es una propiedad del
 * médico y no de la herramienta: el anion gap no *es* de emergencia, lo *usa
 * mucho* emergencia. Si algún día se quiere usar, va como orden —«para
 * nefrología» arriba de todo— y no como filtro.
 */
export const CATEGORIAS = [
  'renal',
  'hepatico',
  'embarazo',
  'interacciones',
  'condiciones',
  'dosis',
  'laboratorio',
  'cardiovascular',
  'neurologico',
  'criticos',
] as const;

export type CategoriaHerramienta = (typeof CATEGORIAS)[number];

export const NOMBRE_CATEGORIA: Record<CategoriaHerramienta, string> = {
  renal: 'Riñón',
  hepatico: 'Hígado',
  embarazo: 'Embarazo',
  interacciones: 'Interacciones',
  condiciones: 'Condiciones',
  dosis: 'Dosis',
  laboratorio: 'Laboratorio',
  cardiovascular: 'Cardiovascular',
  neurologico: 'Neurológico',
  criticos: 'Cuidados críticos',
};

// --- el catálogo -------------------------------------------------------------

export interface Herramienta {
  clave: string;
  titulo: string;
  detalle: string;
  ruta: string;
  /** `false` = calcula sin cruzar nada, y por eso es libre. */
  cruza: boolean;
  categorias: readonly CategoriaHerramienta[];
  icono: NombreIcono;
  /**
   * Palabras por las que también se encuentra, además del título y el detalle.
   *
   * Sirve para lo que el médico escribe y la pantalla no dice: «cockcroft» está
   * en el detalle, pero «filtrado» o «kdigo» no, y son formas legítimas de
   * buscar el clearance.
   */
  busca?: readonly string[];
}

/**
 * Las dos libres son fórmulas publicadas —Cockcroft-Gault y Child-Pugh— y no
 * consultan el catálogo. Cobrarlas nos pondría a competir con cualquier
 * calculadora web y no defenderían nada.
 */
export const HERRAMIENTAS: readonly Herramienta[] = [
  {
    clave: 'cha2ds2-vasc',
    titulo: 'CHA2DS2-VASc',
    detalle: 'Riesgo de ACV en fibrilación auricular · 7 criterios',
    ruta: '/herramientas/cha2ds2-vasc',
    cruza: false,
    categorias: ['cardiovascular'],
    icono: 'pulso',
    busca: ['acv', 'ictus', 'fibrilacion auricular', 'anticoagulacion', 'vasc'],
  },
  {
    clave: 'wells',
    titulo: 'Wells (TEP)',
    detalle: 'Probabilidad clínica de tromboembolismo pulmonar',
    ruta: '/herramientas/wells',
    cruza: false,
    categorias: ['cardiovascular'],
    icono: 'pulso',
    busca: ['tep', 'tromboembolismo', 'embolia pulmonar', 'tvp', 'dimero d'],
  },
  {
    clave: 'curb-65',
    titulo: 'CURB-65',
    detalle: 'Severidad de neumonía adquirida en la comunidad',
    ruta: '/herramientas/curb-65',
    cruza: false,
    categorias: ['criticos'],
    icono: 'alerta',
    busca: ['neumonia', 'nac', 'internacion', 'ambulatorio'],
  },
  {
    clave: 'meld',
    titulo: 'MELD-Na',
    detalle: 'Prioridad de trasplante hepático, con sodio',
    ruta: '/herramientas/meld',
    cruza: false,
    categorias: ['hepatico'],
    icono: 'calculadora',
    busca: ['trasplante', 'meld na', 'cirrosis', 'hepatopatia terminal'],
  },
  {
    clave: 'nihss',
    titulo: 'NIHSS',
    detalle: 'Severidad de ACV — 15 ítems',
    ruta: '/herramientas/nihss',
    cruza: false,
    categorias: ['neurologico'],
    icono: 'glasgow',
    busca: ['acv', 'ictus', 'ncv', 'nih stroke scale', 'evc'],
  },
  {
    clave: 'fena',
    titulo: 'FENa',
    detalle: 'Fracción excretada de sodio — AKI prerenal vs renal',
    ruta: '/herramientas/fena',
    cruza: false,
    categorias: ['renal'],
    icono: 'calculadora',
    busca: ['fraccion excretada de sodio', 'aki', 'insuficiencia renal aguda', 'necrosis tubular'],
  },
  {
    clave: 'fecha-probable-parto',
    titulo: 'Fecha probable de parto',
    detalle: 'Regla de Naegele, sobre la FUM',
    ruta: '/herramientas/fecha-probable-parto',
    cruza: false,
    categorias: ['embarazo'],
    icono: 'calculadora',
    busca: ['naegele', 'fum', 'fpp', 'embarazo', 'gestacion'],
  },
  {
    clave: 'anion-gap',
    titulo: 'Anion Gap',
    detalle: 'Brecha aniónica — sospecha de acidosis de brecha alta',
    ruta: '/herramientas/anion-gap',
    cruza: false,
    categorias: ['criticos'],
    icono: 'alerta',
    busca: ['brecha anionica', 'acidosis', 'anion gap'],
  },
  {
    clave: 'gap-osmolar',
    titulo: 'Gap osmolar',
    detalle: 'Sospecha de tóxico no medido — etilenglicol, metanol',
    ruta: '/herramientas/gap-osmolar',
    cruza: false,
    categorias: ['criticos'],
    icono: 'alerta',
    busca: ['osmolaridad', 'toxico', 'intoxicacion', 'metanol', 'etilenglicol'],
  },
  {
    clave: 'calcio-corregido',
    titulo: 'Calcio corregido',
    detalle: 'Por albúmina — evita una hipocalcemia que no es tal',
    ruta: '/herramientas/calcio-corregido',
    cruza: false,
    categorias: ['laboratorio'],
    icono: 'calculadora',
    busca: ['calcio', 'albumina', 'hipocalcemia', 'hipercalcemia'],
  },
  {
    clave: 'sodio-corregido',
    titulo: 'Sodio corregido',
    detalle: 'Por hiperglucemia — evita una hiponatremia dilucional falsa',
    ruta: '/herramientas/sodio-corregido',
    cruza: false,
    categorias: ['laboratorio'],
    icono: 'calculadora',
    busca: ['sodio', 'hiperglucemia', 'hiponatremia', 'katz'],
  },
  {
    clave: 'homa-ir',
    titulo: 'HOMA-IR',
    detalle: 'Resistencia a la insulina',
    ruta: '/herramientas/homa-ir',
    cruza: false,
    categorias: ['laboratorio'],
    icono: 'calculadora',
    busca: ['resistencia a la insulina', 'insulinorresistencia', 'diabetes'],
  },
  {
    clave: 'peso-ideal',
    titulo: 'Peso ideal',
    detalle: 'Fórmula de Devine · peso ideal y ajustado',
    ruta: '/herramientas/peso-ideal',
    cruza: false,
    categorias: ['dosis'],
    icono: 'calculadora',
    busca: ['devine', 'peso ajustado', 'obesidad', 'dosis por peso'],
  },
  {
    clave: 'clcr',
    titulo: 'Clearance de creatinina',
    detalle: 'Cockcroft-Gault · función renal',
    ruta: '/herramientas/clcr',
    cruza: false,
    categorias: ['renal'],
    icono: 'calculadora',
    busca: ['clcr', 'filtrado glomerular', 'kdigo', 'aclaramiento'],
  },
  {
    clave: 'child-pugh',
    titulo: 'Child-Pugh',
    detalle: 'Clase A, B o C · función hepática',
    ruta: '/herramientas/hepatico',
    cruza: false,
    categorias: ['hepatico'],
    icono: 'calculadora',
    busca: ['cirrosis', 'bilirrubina', 'albumina', 'inr', 'ascitis'],
  },
  {
    clave: 'ldl',
    titulo: 'Colesterol LDL y no-HDL',
    detalle: 'Friedewald, con las alternativas para triglicéridos altos',
    ruta: '/herramientas/ldl',
    cruza: false,
    categorias: ['laboratorio'],
    icono: 'calculadora',
    busca: ['colesterol', 'friedewald', 'lipidos', 'trigliceridos', 'hdl', 'dislipemia'],
  },
  {
    clave: 'riesgo-cv',
    titulo: 'Riesgo cardiovascular',
    detalle: 'WHO/ISH a 10 años, sobre sexo, edad, PAS y colesterol',
    ruta: '/herramientas/riesgo-cardiovascular',
    cruza: false,
    categorias: ['laboratorio'],
    icono: 'pulso',
    busca: ['cardiovascular', 'who', 'ish', 'framingham', 'amr b', 'infarto', 'acv'],
  },
  {
    clave: 'imc',
    titulo: 'IMC',
    detalle: 'Índice de masa corporal · seis bandas OMS',
    ruta: '/herramientas/imc',
    cruza: false,
    categorias: ['laboratorio'],
    icono: 'calculadora',
    busca: ['indice de masa corporal', 'peso', 'talla', 'obesidad', 'sobrepeso'],
  },
  {
    clave: 'hba1c',
    titulo: 'HbA1c',
    detalle: 'Glucemia promedio estimada (eAG) · fórmula ADAG',
    ruta: '/herramientas/hba1c',
    cruza: false,
    categorias: ['laboratorio'],
    icono: 'calculadora',
    busca: ['hemoglobina glicosilada', 'glucemia promedio', 'eag', 'diabetes', 'adag'],
  },
  {
    clave: 'has-bled',
    titulo: 'HAS-BLED',
    detalle: 'Riesgo de sangrado mayor a 1 año, en anticoagulados',
    ruta: '/herramientas/has-bled',
    cruza: false,
    categorias: ['cardiovascular'],
    icono: 'sangrado',
    busca: ['sangrado', 'anticoagulacion', 'warfarina', 'acenocumarol', 'acod', 'fibrilacion auricular'],
  },
  {
    clave: 'qtc',
    titulo: 'QTc corregido',
    detalle: 'Bazett y Fridericia, según sexo y frecuencia cardíaca',
    ruta: '/herramientas/qtc',
    cruza: false,
    categorias: ['cardiovascular'],
    icono: 'pulso',
    busca: ['qt', 'bazett', 'fridericia', 'arritmia', 'torsion de puntas', 'ecg'],
  },
  {
    clave: 'superficie-corporal',
    titulo: 'Superficie corporal',
    detalle: 'Fórmula de Mosteller · insumo para dosis por m²',
    ruta: '/herramientas/superficie-corporal',
    cruza: false,
    categorias: ['dosis'],
    icono: 'superficie-corporal',
    busca: ['mosteller', 'bsa', 'area de superficie corporal', 'dosis por m2'],
  },
  {
    clave: 'ckd-epi',
    titulo: 'Filtrado glomerular (CKD-EPI)',
    detalle: 'CKD-EPI 2021 · estadio G1 a G5',
    ruta: '/herramientas/ckd-epi',
    cruza: false,
    categorias: ['renal'],
    icono: 'gota',
    busca: ['ckd', 'tfg', 'fge', 'kdigo', 'filtrado', 'erc'],
  },
  {
    clave: 'infusion',
    titulo: 'Infusión y goteo',
    detalle: 'mL/h y gotas por minuto',
    ruta: '/herramientas/infusion',
    cruza: false,
    categorias: ['dosis'],
    icono: 'calculadora',
    busca: ['goteo', 'gotas', 'bomba', 'velocidad', 'suero'],
  },
  {
    clave: 'dosis-infusion',
    titulo: 'Dosis en infusión',
    detalle: 'mcg/kg/min a mL/h',
    ruta: '/herramientas/dosis-infusion',
    cruza: false,
    categorias: ['dosis'],
    icono: 'calculadora',
    busca: ['bomba', 'noradrenalina', 'dopamina', 'mcg/kg/min', 'goteo'],
  },
  {
    clave: 'fenitoina',
    titulo: 'Fenitoína corregida',
    detalle: 'Sheiner-Tozer según albúmina',
    ruta: '/herramientas/fenitoina',
    cruza: false,
    categorias: ['laboratorio'],
    icono: 'calculadora',
    busca: ['fenitoina', 'albumina', 'sheiner', 'anticonvulsivante', 'niveles'],
  },
  {
    clave: 'deficit-agua',
    titulo: 'Déficit de agua libre',
    detalle: 'Hipernatremia',
    ruta: '/herramientas/deficit-agua',
    cruza: false,
    categorias: ['laboratorio'],
    icono: 'gota',
    busca: ['hipernatremia', 'sodio', 'agua'],
  },
  {
    clave: 'deficit-sodio',
    titulo: 'Déficit de sodio',
    detalle: 'Hiponatremia',
    ruta: '/herramientas/deficit-sodio',
    cruza: false,
    categorias: ['laboratorio'],
    icono: 'gota',
    busca: ['hiponatremia', 'sodio', 'reposicion'],
  },
  {
    clave: 'holliday-segar',
    titulo: 'Mantenimiento (Holliday-Segar)',
    detalle: 'Líquidos por peso · regla 4-2-1',
    ruta: '/herramientas/holliday-segar',
    cruza: false,
    categorias: ['dosis'],
    icono: 'calculadora',
    busca: ['holliday', 'segar', 'hidratacion', 'liquidos', '4-2-1', 'pediatria'],
  },
  {
    clave: 'quemados',
    titulo: 'Reposición en quemados',
    detalle: 'Primeras 24 h · factor 2 o 4 mL',
    ruta: '/herramientas/quemados',
    cruza: false,
    categorias: ['criticos'],
    icono: 'alerta',
    busca: ['parkland', 'quemaduras', 'quemado', 'aba', 'ringer'],
  },
  {
    clave: 'wells-tvp',
    titulo: 'Wells (TVP)',
    detalle: 'Probabilidad clínica de trombosis venosa profunda',
    ruta: '/herramientas/wells-tvp',
    cruza: false,
    categorias: ['cardiovascular'],
    icono: 'pulso',
    busca: ['tvp', 'trombosis', 'dimero d', 'pierna'],
  },
  {
    clave: 'perc',
    titulo: 'PERC',
    detalle: 'Descartar TEP sin estudios con sospecha baja',
    ruta: '/herramientas/perc',
    cruza: false,
    categorias: ['cardiovascular'],
    icono: 'pulso',
    busca: ['tep', 'embolia', 'pulmonar', 'dimero d', 'kline'],
  },
  {
    clave: 'padua',
    titulo: 'Padua',
    detalle: 'Riesgo de trombosis en pacientes internados',
    ruta: '/herramientas/padua',
    cruza: false,
    categorias: ['cardiovascular'],
    icono: 'pulso',
    busca: ['tromboprofilaxis', 'trombosis', 'tev', 'heparina', 'internado'],
  },
  {
    clave: 'glasgow',
    titulo: 'Escala de Glasgow',
    detalle: 'Apertura ocular, respuesta verbal y motora · nivel de conciencia',
    ruta: '/herramientas/glasgow',
    cruza: false,
    categorias: ['neurologico'],
    icono: 'glasgow',
    busca: ['gcs', 'conciencia', 'trauma', 'coma'],
  },
  {
    clave: 'qsofa',
    titulo: 'qSOFA',
    detalle: 'Screening de sepsis, a la cabecera',
    ruta: '/herramientas/qsofa',
    cruza: false,
    categorias: ['criticos'],
    icono: 'alerta',
    busca: ['sepsis', 'screening', 'infeccion'],
  },
  {
    clave: 'sofa',
    titulo: 'SOFA completo',
    detalle: 'Disfunción orgánica en 6 sistemas, seguimiento evolutivo',
    ruta: '/herramientas/sofa',
    cruza: false,
    categorias: ['criticos'],
    icono: 'alerta',
    busca: ['sofa', 'uci', 'uti', 'disfuncion organica', 'sepsis'],
  },
  {
    clave: 'abcd2',
    titulo: 'ABCD2',
    detalle: 'Riesgo de ACV a 2 días tras un AIT',
    ruta: '/herramientas/abcd2',
    cruza: false,
    categorias: ['neurologico'],
    icono: 'glasgow',
    busca: ['ait', 'accidente isquemico transitorio', 'acv'],
  },
  {
    clave: 'centor',
    titulo: 'Centor (McIsaac)',
    detalle: 'Probabilidad de faringitis estreptocócica',
    ruta: '/herramientas/centor',
    cruza: false,
    categorias: ['criticos'],
    icono: 'alerta',
    busca: ['faringitis', 'anginas', 'estreptococo', 'mcisaac'],
  },
  {
    clave: 'heart',
    titulo: 'HEART score',
    detalle: 'Riesgo de evento cardíaco mayor en dolor torácico',
    ruta: '/herramientas/heart',
    cruza: false,
    categorias: ['cardiovascular'],
    icono: 'pulso',
    busca: ['dolor toracico', 'troponina', 'sca'],
  },
  {
    clave: 'rcri',
    titulo: 'Índice de Riesgo Cardíaco',
    detalle: 'Riesgo cardíaco prequirúrgico (Lee)',
    ruta: '/herramientas/rcri',
    cruza: false,
    categorias: ['cardiovascular'],
    icono: 'pulso',
    busca: ['lee', 'preoperatorio', 'prequirurgico', 'riesgo quirurgico'],
  },
  {
    clave: 'glasgow-blatchford',
    titulo: 'Glasgow-Blatchford',
    detalle: 'Riesgo en hemorragia digestiva alta',
    ruta: '/herramientas/glasgow-blatchford',
    cruza: false,
    categorias: ['criticos'],
    icono: 'alerta',
    busca: ['hemorragia digestiva', 'melena', 'hda'],
  },
  {
    clave: 'charlson',
    titulo: 'Índice de Comorbilidad de Charlson',
    detalle: 'Comorbilidad y sobrevida a 10 años',
    ruta: '/herramientas/charlson',
    cruza: false,
    categorias: ['criticos'],
    icono: 'alerta',
    busca: ['comorbilidad', 'pronostico', 'sobrevida'],
  },
  {
    clave: 'fib4',
    titulo: 'FIB-4',
    detalle: 'Fibrosis hepática, sin biopsia',
    ruta: '/herramientas/fib4',
    cruza: false,
    categorias: ['hepatico'],
    icono: 'higado',
    busca: ['fibrosis', 'ast', 'alt', 'plaquetas'],
  },
  {
    clave: 'apri',
    titulo: 'APRI',
    detalle: 'Fibrosis hepática, sin biopsia',
    ruta: '/herramientas/apri',
    cruza: false,
    categorias: ['hepatico'],
    icono: 'higado',
    busca: ['fibrosis', 'ast', 'plaquetas'],
  },
  {
    clave: 'maddrey',
    titulo: 'Maddrey',
    detalle: 'Severidad de hepatitis alcohólica',
    ruta: '/herramientas/maddrey',
    cruza: false,
    categorias: ['hepatico'],
    icono: 'higado',
    busca: ['hepatitis alcoholica', 'discriminante', 'corticoides'],
  },
  {
    clave: 'renal',
    titulo: 'Ajuste renal por fármaco',
    detalle: 'Cuánto ajustar cada fármaco para un Clcr dado',
    ruta: '/herramientas/renal',
    cruza: true,
    categorias: ['renal', 'dosis'],
    icono: 'gota',
    busca: ['clcr', 'dosis', 'insuficiencia renal'],
  },
  {
    clave: 'ajuste-hepatico',
    titulo: 'Ajuste hepático por fármaco',
    detalle: 'Cuánto ajustar cada fármaco para una clase de Child-Pugh',
    ruta: '/herramientas/ajuste-hepatico',
    cruza: true,
    categorias: ['hepatico', 'dosis'],
    icono: 'higado',
    busca: ['child-pugh', 'dosis', 'insuficiencia hepatica', 'cirrosis'],
  },
  {
    clave: 'dosis-pediatrica',
    titulo: 'Dosis pediátrica',
    detalle: 'Por peso y edad, según la ficha del fármaco',
    ruta: '/herramientas/dosis-pediatrica',
    cruza: true,
    categorias: ['dosis'],
    icono: 'capsula',
    busca: ['pediatria', 'ninos', 'mg/kg', 'peso'],
  },
  {
    clave: 'condicion-alergia',
    titulo: 'Condición y alergia',
    detalle: 'Un fármaco candidato contra condiciones y alergias',
    ruta: '/herramientas/condicion-alergia',
    cruza: true,
    categorias: ['condiciones'],
    icono: 'alerta',
    busca: ['contraindicacion', 'alergia', 'comorbilidad'],
  },
  {
    clave: 'interacciones',
    titulo: 'Interacción fármaco-fármaco',
    detalle: 'Todos los pares de una lista de fármacos',
    ruta: '/herramientas/interacciones',
    cruza: true,
    categorias: ['interacciones'],
    icono: 'interacciones',
    busca: ['interaccion', 'pares', 'polifarmacia'],
  },
] as const;

// --- filtrar y buscar --------------------------------------------------------

/**
 * Las categorías que hoy tienen algo adentro, en el orden de `CATEGORIAS`.
 *
 * Un chip que filtra a cero es una promesa incumplida: hoy sobran tres
 * —embarazo, dosis suelta, laboratorio— y aparecen solas cuando exista la
 * primera herramienta que caiga ahí.
 */
export function categoriasConContenido(
  herramientas: readonly Herramienta[] = HERRAMIENTAS,
): CategoriaHerramienta[] {
  return CATEGORIAS.filter((c) => herramientas.some((h) => h.categorias.includes(c)));
}

export function filtrarPorCategoria(
  herramientas: readonly Herramienta[],
  categoria: CategoriaHerramienta | null,
): Herramienta[] {
  if (categoria === null) return [...herramientas];
  return herramientas.filter((h) => h.categorias.includes(categoria));
}

/**
 * Busca en el título, en el detalle y en las palabras extra.
 *
 * Sin acentos y sin mayúsculas —`normalizar` es la misma función que usa el
 * backend para comparar nombres de fármacos—, así que «riñon» encuentra
 * «Riñón» y «HEPATICO» encuentra «hepática».
 *
 * El orden pone primero lo que coincide en el TÍTULO: buscando «renal», «Ajuste
 * renal por fármaco» tiene que estar antes que el clearance, que coincide sólo
 * porque su detalle dice «función renal».
 */
export function buscar(herramientas: readonly Herramienta[], consulta: string): Herramienta[] {
  const q = normalizar(consulta.trim());
  if (q === '') return [...herramientas];

  const conPeso = herramientas
    .map((h) => ({ h, peso: peso(h, q) }))
    .filter((x) => x.peso > 0);

  // `sort` de JS no es estable entre pesos iguales en todos los motores viejos,
  // así que el desempate es explícito y alfabético.
  conPeso.sort((a, b) => b.peso - a.peso || a.h.titulo.localeCompare(b.h.titulo, 'es'));
  return conPeso.map((x) => x.h);
}

function peso(h: Herramienta, q: string): number {
  if (normalizar(h.titulo).includes(q)) return 3;
  if (normalizar(h.detalle).includes(q)) return 2;
  if ((h.busca ?? []).some((p) => normalizar(p).includes(q))) return 1;
  return 0;
}

// --- agrupar y ordenar -------------------------------------------------------

export interface GrupoHerramientas {
  titulo: string;
  herramientas: Herramienta[];
}

/**
 * Qué aparatos le interesan a cada especialidad — no qué herramientas: una
 * herramienta nueva que se etiquete `renal` entra sola a lo que ve un
 * nefrólogo, sin tocar este mapa.
 *
 * «Clínica médica» va vacía a propósito: un generalista no tiene un aparato
 * más propio que otro, así que no hay nada que adelantar. Las cinco
 * herramientas que cruzan el catálogo NO están en ningún lado de este mapa
 * — es a propósito, ver el comentario de `CATEGORIAS` arriba: agruparlas por
 * especialidad las metería en un cajón transversal que nadie abre. Lo único
 * que hace este mapa es decidir el ORDEN, nunca qué se muestra.
 */
const CATEGORIAS_POR_ESPECIALIDAD: Record<Especialidad, readonly CategoriaHerramienta[]> = {
  'Clínica médica': [],
  Cardiología: ['laboratorio', 'cardiovascular'],
  Nefrología: ['renal'],
  Hepatología: ['hepatico'],
  // El clearance también es de geriatría y oncología, no sólo de nefrología:
  // las tres lo usan seguido, por edad o por quimioterapia nefrotóxica.
  Geriatría: ['renal', 'dosis'],
  Oncología: ['renal', 'condiciones', 'interacciones'],
};

/**
 * Las claves de herramienta relevantes para una especialidad, derivadas de
 * sus categorías — no una lista aparte que pueda desincronizarse de
 * `HERRAMIENTAS`.
 */
export function relevantesDe(especialidad: Especialidad | null | undefined): ReadonlySet<string> {
  if (!especialidad) return new Set();
  const categorias = CATEGORIAS_POR_ESPECIALIDAD[especialidad];
  if (!categorias || categorias.length === 0) return new Set();
  return new Set(
    HERRAMIENTAS.filter((h) => h.categorias.some((c) => categorias.includes(c))).map((h) => h.clave),
  );
}

/**
 * Las calculadoras, en mini-secciones por aparato — y "Contra el catálogo"
 * aparte, al final.
 *
 * Con veinte calculadoras un solo bloque alfabético ya no se recorre con la
 * vista: hay que separarlas para que nada quede perdido más abajo. El corte
 * "cruza el catálogo" sigue siendo su propia sección y no se reparte por
 * aparato — es lo que decide el precio, y mezclarlo dejaría el candado
 * repartido al azar por la lista.
 *
 * Alfabético por título adentro de cada sección. La especialidad del médico
 * adelanta SECCIONES enteras (no ítems sueltos, que quedaba invisible sin un
 * título que marcara dónde terminaba "lo tuyo" y empezaba el resto) — dentro
 * de "Contra el catálogo", que ya es chica (4 ítems) y no amerita
 * sub-secciones, sigue adelantando por ítem como antes. Es orden, no filtro
 * (ver `CATEGORIAS` arriba): con `relevantes` vacío el resultado es
 * exactamente el orden declarado de `CATEGORIAS`.
 */
export function agrupar(
  herramientas: readonly Herramienta[],
  relevantes: ReadonlySet<string> = new Set(),
): GrupoHerramientas[] {
  const alfabetico = (a: Herramienta, b: Herramienta) => a.titulo.localeCompare(b.titulo, 'es');

  const ordenConRelevancia = (a: Herramienta, b: Herramienta) => {
    const ra = relevantes.has(a.clave);
    const rb = relevantes.has(b.clave);
    if (ra !== rb) return ra ? -1 : 1;
    return alfabetico(a, b);
  };

  const calculan = herramientas.filter((h) => !h.cruza);
  const cruzan = herramientas.filter((h) => h.cruza).sort(ordenConRelevancia);

  const categoriasConCalculadoras = CATEGORIAS.filter((c) => calculan.some((h) => h.categorias.includes(c)));
  const seccionEsRelevante = (c: CategoriaHerramienta) =>
    calculan.some((h) => h.categorias.includes(c) && relevantes.has(h.clave));

  const ordenDeSecciones = [
    ...categoriasConCalculadoras.filter(seccionEsRelevante),
    ...categoriasConCalculadoras.filter((c) => !seccionEsRelevante(c)),
  ];

  const seccionesCalculadoras: GrupoHerramientas[] = ordenDeSecciones.map((c) => ({
    titulo: NOMBRE_CATEGORIA[c],
    herramientas: calculan.filter((h) => h.categorias.includes(c)).sort(alfabetico),
  }));

  return [
    ...seccionesCalculadoras,
    { titulo: 'Contra el catálogo', herramientas: cruzan },
    // Una sección vacía no se dibuja: filtrando por «Hígado» sobra el título
    // «Contra el catálogo» encima de nada.
  ].filter((g) => g.herramientas.length > 0);
}

// --- resaltar la coincidencia ------------------------------------------------

export interface Trozo {
  texto: string;
  coincide: boolean;
}

/**
 * Parte un texto en trozos, marcando los que coinciden con la búsqueda.
 *
 * Hace falta resaltar también cuando la coincidencia está en el detalle: en una
 * búsqueda de «corregi», una fila que se llama «Anion gap» sin nada marcado
 * parece un error del buscador.
 *
 * Compara sobre el texto sin tildes pero corta sobre el original, para que
 * «Riñón» se devuelva con su eñe y su tilde intactas.
 */
export function partir(texto: string, consulta: string): Trozo[] {
  const q = sinTildes(consulta.trim());
  if (q === '') return [{ texto, coincide: false }];

  const plano = sinTildes(texto);
  const trozos: Trozo[] = [];
  let desde = 0;

  for (;;) {
    const i = plano.indexOf(q, desde);
    if (i === -1) break;
    if (i > desde) trozos.push({ texto: texto.slice(desde, i), coincide: false });
    trozos.push({ texto: texto.slice(i, i + q.length), coincide: true });
    desde = i + q.length;
  }

  if (desde < texto.length) trozos.push({ texto: texto.slice(desde), coincide: false });
  return trozos.length === 0 ? [{ texto, coincide: false }] : trozos;
}

/**
 * Minúsculas y sin tildes, **carácter por carácter**.
 *
 * No usa `normalizar` de shared aunque haga casi lo mismo: aquélla arranca con
 * `.trim()`, y un espacio al principio correría todos los índices contra el
 * texto original. Acá los índices de la versión plana y la original tienen que
 * coincidir uno a uno, porque el corte se hace sobre el original.
 */
function sinTildes(s: string): string {
  return Array.from(s)
    .map((c) => {
      const plano = c.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      // Si un carácter no colapsa a uno solo —una ligadura, una mayúscula turca—
      // se deja como estaba: perder el resaltado en esa palabra es mejor que
      // correr los índices y resaltar el pedazo equivocado.
      return plano.length === c.length ? plano : c;
    })
    .join('');
}
