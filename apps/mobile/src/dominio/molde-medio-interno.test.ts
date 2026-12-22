import { describe, expect, it } from 'vitest';

import { calcularCkdEpiParaMolde, moldeCkdEpi } from './molde-ckd-epi';
import { calcularDeficitAguaParaMolde } from './molde-deficit-agua';
import { calcularDeficitSodioParaMolde } from './molde-deficit-sodio';
import { calcularDosisInfusionParaMolde } from './molde-dosis-infusion';
import { calcularFenitoinaParaMolde } from './molde-fenitoina';
import { calcularInfusionParaMolde } from './molde-infusion';

const paciente = { edadAnios: '78', pesoKg: '58', sexo: 'F' };

describe('pantallas del lote A', () => {
  it('leen la coma decimal', () => {
    expect(calcularCkdEpiParaMolde({ ...paciente, creatininaMgDl: '1,6' }, {}).valor?.valor).toBe(32.8);
    expect(calcularFenitoinaParaMolde({ fenitoina: '8', albumina: '2,5', renal: 'no' }, {}).valor?.valor).toBe(13.3);
  });

  it('sin datos no muestran ningún número', () => {
    for (const r of [
      calcularCkdEpiParaMolde({}, {}),
      calcularFenitoinaParaMolde({}, {}),
      calcularInfusionParaMolde({}, {}),
      calcularDosisInfusionParaMolde({}, {}),
      calcularDeficitAguaParaMolde({}, {}),
      calcularDeficitSodioParaMolde({}, {}),
    ]) {
      expect(Object.values(r).map((c) => c.valor).filter((v) => v !== null)).toEqual([]);
    }
  });

  it('infusión: sin gotero da la velocidad y pide elegirlo para las gotas', () => {
    const r = calcularInfusionParaMolde({ volumenMl: '500', horas: '8' }, {});
    expect(r.mlPorHora?.valor).toBe(62.5);
    expect(r.gotasPorMin).toEqual({ valor: null, porQueNo: 'elegí el gotero' });
  });

  it('dicen por qué no aplican', () => {
    expect(calcularCkdEpiParaMolde({ edadAnios: '10', creatininaMgDl: '1', sexo: 'F' }, {}).valor?.porQueNo).toMatch(/menores/);
    expect(calcularDeficitAguaParaMolde({ ...paciente, sodio: '138' }, {}).litros?.porQueNo).toMatch(/no hay déficit/);
    expect(calcularDeficitSodioParaMolde({ ...paciente, sodio: '130', objetivo: '125' }, {}).meq?.porQueNo).toMatch(/mayor/);
  });

  it('sodio: avisa cuando la subida pedida pasa lo de un día', () => {
    const r = calcularDeficitSodioParaMolde({ ...paciente, sodio: '120', objetivo: '130' }, {});
    expect(r.meq?.valor).toBe(261);
    expect(r.meq?.aviso).toContain('8');
    expect(calcularDeficitSodioParaMolde({ ...paciente, sodio: '120', objetivo: '128' }, {}).meq?.aviso).toBeUndefined();
  });

  it('CKD-EPI cubre todos los estadios sin huecos', () => {
    const r = moldeCkdEpi().resultado;
    expect(r.tipo === 'anillo' && r.tramos.map((t) => t.hasta)).toEqual([14.9, 29.9, 44.9, 59.9, 89.9, Infinity]);
  });
});
