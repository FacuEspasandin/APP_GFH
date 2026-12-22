import { describe, expect, it } from 'vitest';

import { mencionesDe, temasDe } from './menciones';

const frases = (m: { frase: string }[]) => m.map((x) => x.frase);

describe('mencionesDe: alcohol', () => {
  it('devuelve la oración entera, con su sección', () => {
    const r = mencionesDe({
      precauciones: 'Hipotensión. Evitar consumo de alcohol concomitante. Miastenia.',
    });
    expect(r.alcohol).toEqual([
      {
        seccion: 'precauciones',
        titulo: 'Precauciones',
        frase: 'Evitar consumo de alcohol concomitante.',
      },
    ]);
  });

  it('muestra entera una frase que niega la interacción', () => {
    const r = mencionesDe({ interacciones: 'No se observó interacción con alcohol.' });
    expect(frases(r.alcohol)).toEqual(['No se observó interacción con alcohol.']);
  });

  it('reconoce alcoholismo, etanol y bebidas etílicas', () => {
    const r = mencionesDe({
      precauciones: 'Alcoholismo. Con etanol baja su nivel. Evitar bebidas etílicas.',
    });
    expect(r.alcohol).toHaveLength(3);
  });

  it('no toma «no alcohólico», los excipientes ni «metílico»', () => {
    const r = mencionesDe({
      precauciones: 'Hígado graso no alcohólico. Contiene alcohol bencílico. Éster metílico.',
    });
    expect(r.alcohol).toEqual([]);
  });

  it('no mira «indicaciones» ni «descripción»', () => {
    const r = mencionesDe({ usos: 'Deshabituación del alcohol.', descripcion: 'Es un alcohol.' });
    expect(r.alcohol).toEqual([]);
  });
});

describe('mencionesDe: controles', () => {
  it.each([
    'Control ECG (QT).',
    'Monitorear función renal y potasemia previo al inicio.',
    'Vigilar signos de sangrado.',
    'Ajustar dosis según el INR.',
    'Evaluar función renal previa al inicio.',
    'Comenzar con dosis bajas evaluando los niveles de creatinina.',
    'Concentración plasmática terapéutica: 0.5-2 mcg/mL.',
    'Con dosificación plasmática de digoxinemia.',
  ])('toma «%s»', (texto) => {
    expect(frases(mencionesDe({ precauciones: texto }).controles)).toEqual([texto]);
  });

  it.each([
    'Evaluar riesgo/beneficio.',
    'Carga de 200 mg hasta lograr el control de la arritmia.',
    'Puede aumentar la concentración plasmática de digoxina.',
    'Hipertensión no controlada.',
    'Insomnio y vigilia.',
    'Ajustar según clearance de creatinina.',
  ])('no toma «%s»', (texto) => {
    expect(mencionesDe({ precauciones: texto }).controles).toEqual([]);
  });

  it('no mira embarazo ni lactancia', () => {
    const r = mencionesDe({ lactancia: 'Vigilar sedación en el niño.' });
    expect(r.controles).toEqual([]);
  });

  it('no corta en una abreviatura ni en un decimal', () => {
    const texto = 'Controlar Vit. B12 y mantener en 0.8-1.2 mEq/L.';
    expect(frases(mencionesDe({ precauciones: texto }).controles)).toEqual([texto]);
  });
});

describe('temasDe', () => {
  it('une los componentes, sin repetir y en orden fijo', () => {
    expect(
      temasDe([
        { precauciones: 'Control periódico.' },
        { precauciones: 'Evitar alcohol. Control periódico.' },
      ]),
    ).toEqual(['alcohol', 'controles']);
  });

  it('sin monografía o sin menciones, nada', () => {
    expect(temasDe([null, undefined, { precauciones: 'Miastenia.' }])).toEqual([]);
  });
});
