import { describe, expect, it } from 'vitest';

import type { PacienteCockpit, PacienteHepatico } from '@/api/tipos';
import { borradorDesde, perderiaLaClase } from './hepatico';
import { calcularClcrParaMolde } from './molde-clcr';
import {
  avisoDeClcrManual,
  cambiosRespectoDelPaciente,
  precargar,
  type DatosDelPaciente,
} from './precarga';

const paciente: PacienteCockpit = {
  id: 'p1',
  nombre: 'Ana',
  apellido: 'Prueba',
  edadAnios: 78,
  sexo: 'F',
  pesoKg: 62,
  alturaCm: 158,
  clcrMlMin: 26.5,
  clcrOrigen: 'CALCULADO_COCKCROFT',
  clcrMedidoAt: '2026-12-01T00:00:00.000Z',
  creatininaMgDl: 1.6,
  gradoKdigo: 'G4',
  childPughClase: null,
  semanaGestacion: null,
  estaLactando: null,
};

const hepatico: PacienteHepatico = {
  bilirrubinaPuntos: 1,
  albuminaPuntos: 2,
  inrPuntos: null,
  bilirrubinaMgDl: '1.20',
  albuminaGDl: null,
  inr: null,
  ascitis: 'AUSENTE',
  encefalopatia: null,
  childPughClase: null,
};

function datos(cambios: Partial<PacienteCockpit> = {}, codigos: string[] = []): DatosDelPaciente {
  return {
    paciente: { ...paciente, ...cambios },
    condiciones: codigos.map((codigo) => ({
      id: `id-${codigo}`,
      codigo,
      nombre: codigo,
      observaciones: null,
    })),
    hepatico,
  };
}

describe('precargar', () => {
  it('Clcr arranca con edad, peso, creatinina y sexo del paciente', () => {
    const r = precargar('clcr', datos());
    expect(r.borrador).toEqual({ edadAnios: '78', pesoKg: '62', creatininaMgDl: '1.6', sexo: 'F' });
    expect(r.faltan).toEqual([]);
  });

  it('precargado da lo mismo que escrito a mano, con coma decimal', () => {
    const aMano = { edadAnios: '78', pesoKg: '62', creatininaMgDl: '1,6', sexo: 'F' };
    expect(calcularClcrParaMolde(precargar('clcr', datos()).borrador, {})).toEqual(
      calcularClcrParaMolde(aMano, {}),
    );
  });

  it('un dato ausente queda sin contestar, nunca en cero', () => {
    const r = precargar('clcr', datos({ creatininaMgDl: null }));
    expect(r.borrador.creatininaMgDl).toBeUndefined();
    expect(r.faltan).toEqual(['creatinina']);
  });

  it('avisa que Clcr e IMC no aplican a menores', () => {
    expect(precargar('clcr', datos({ edadAnios: 10 })).avisos).toHaveLength(1);
    expect(precargar('imc', datos({ edadAnios: 10 })).avisos).toHaveLength(1);
    expect(precargar('superficie-corporal', datos({ edadAnios: 10 })).avisos).toEqual([]);
  });

  it('las nuevas arrancan con lo que el paciente tiene, y nada más', () => {
    expect(precargar('ckd-epi', datos()).borrador).toEqual({ edadAnios: '78', creatininaMgDl: '1.6', sexo: 'F' });
    expect(precargar('deficit-sodio', datos()).borrador).toEqual({ edadAnios: '78', pesoKg: '62', sexo: 'F' });
    expect(precargar('dosis-infusion', datos()).borrador).toEqual({ pesoKg: '62' });
  });

  it('usa la talla con la clave que pide cada calculadora', () => {
    expect(precargar('imc', datos()).borrador.alturaCm).toBe('158');
    expect(precargar('superficie-corporal', datos()).borrador.tallaCm).toBe('158');
    expect(precargar('peso-ideal', datos()).borrador.tallaCm).toBe('158');
  });

  it('CHA2DS2-VASc: nunca precarga un «no» por una condición que no está cargada', () => {
    const r = precargar('cha2ds2-vasc', datos({}, ['HTA']));
    expect(r.borrador).toEqual({ edad: 'mayor75', sexoFemenino: 'si', hipertension: 'si' });
    expect(r.faltan).toContain('diabetes mellitus');
    expect(r.faltan).toContain('enfermedad vascular');
  });

  it.each([
    [64, 'menor65'],
    [65, 'de65a74'],
    [74, 'de65a74'],
    [75, 'mayor75'],
  ])('CHA2DS2-VASc: %i años cae en %s', (edadAnios, banda) => {
    expect(precargar('cha2ds2-vasc', datos({ edadAnios })).borrador.edad).toBe(banda);
  });

  it('Child-Pugh trae lo guardado y dice qué falta', () => {
    const r = precargar('child-pugh', datos());
    expect(r.borrador).toMatchObject({ bilirrubina: '1', albumina: '2', ascitis: '1' });
    expect(r.faltan).toEqual(['INR', 'encefalopatía']);
  });
});

describe('cambiosRespectoDelPaciente', () => {
  const sinTocar = (clave: Parameters<typeof precargar>[0], d = datos()) =>
    cambiosRespectoDelPaciente(clave, d, precargar(clave, d).borrador, {});

  it.each(['clcr', 'imc', 'superficie-corporal', 'peso-ideal', 'child-pugh', 'ckd-epi', 'dosis-infusion', 'deficit-agua', 'deficit-sodio'] as const)(
    '%s sin tocar nada no ofrece cambios',
    (clave) => {
      expect(sinTocar(clave).cambios).toEqual([]);
    },
  );

  it('CHA2DS2-VASc sin tocar nada no ofrece cambios', () => {
    expect(sinTocar('cha2ds2-vasc', datos({}, ['ICC', 'DM2'])).cambios).toEqual([]);
  });

  it('ofrece el peso corregido, y el dato que faltaba', () => {
    const d = datos({ creatininaMgDl: null });
    const r = cambiosRespectoDelPaciente('clcr', d, { pesoKg: '60', creatininaMgDl: '1,2' }, {});
    expect(r.cambios.map((c) => [c.clave, c.antes, c.despues])).toEqual([
      ['pesoKg', '62 kg', '60 kg'],
      ['creatininaMgDl', 'sin dato', '1.2 mg/dL'],
    ]);
  });

  it.each(['', '  ', 'abc', '0', '-3', '900'])('no ofrece guardar un peso «%s»', (pesoKg) => {
    expect(cambiosRespectoDelPaciente('imc', datos(), { pesoKg }, {}).cambios).toEqual([]);
  });

  it('la edad no se sobrescribe: se avisa', () => {
    const r = cambiosRespectoDelPaciente('clcr', datos(), { edadAnios: '70' }, {});
    expect(r.cambios).toEqual([]);
    expect(r.notas).toHaveLength(1);
  });

  it('ofrece cargar insuficiencia cardíaca contestada que sí', () => {
    const r = cambiosRespectoDelPaciente('cha2ds2-vasc', datos(), { icc: 'si' }, {});
    expect(r.cambios[0]?.accion).toEqual({ tipo: 'agregar-condicion', codigo: 'ICC' });
  });

  it('no agrega diabetes sin saber el tipo', () => {
    const r = cambiosRespectoDelPaciente('cha2ds2-vasc', datos(), { diabetes: 'si' }, {});
    expect(r.cambios).toEqual([]);
    expect(r.notas[0]).toContain('tipo');
  });

  it('ofrece quitar la condición cargada que se contesta que no', () => {
    const r = cambiosRespectoDelPaciente('cha2ds2-vasc', datos({}, ['DM2']), { diabetes: 'no' }, {});
    expect(r.cambios[0]?.accion).toEqual({ tipo: 'quitar-condicion', condicionId: 'id-DM2' });
  });

  it('Child-Pugh ofrece guardar los criterios corregidos junto con los que ya estaban', () => {
    const d = datos();
    const borrador = { ...precargar('child-pugh', d).borrador, ascitis: '3', inr: '2' };
    const r = cambiosRespectoDelPaciente('child-pugh', d, borrador, {});
    expect(r.cambios[0]?.accion).toEqual({
      tipo: 'hepatico',
      datos: {
        bilirrubinaPuntos: 1,
        albuminaPuntos: 2,
        inrPuntos: 2,
        ascitis: 'MODERADA_SEVERA',
        bilirrubinaMgDl: 1.2,
      },
    });
  });

  it('Child-Pugh no ofrece guardar algo que borraría la clase ya guardada', () => {
    const d = datos({ childPughClase: 'B' });
    const borrador = { ...precargar('child-pugh', d).borrador, ascitis: '3' };
    const r = cambiosRespectoDelPaciente('child-pugh', d, borrador, {});
    expect(r.cambios).toEqual([]);
    expect(r.notas[0]).toContain('clase B');
  });

  it('Child-Pugh con los cinco criterios sí ofrece reemplazar la clase', () => {
    const d = datos({ childPughClase: 'B' });
    const borrador = { ...precargar('child-pugh', d).borrador, inr: '3', encefalopatia: '3' };
    expect(cambiosRespectoDelPaciente('child-pugh', d, borrador, {}).cambios).toHaveLength(1);
  });

  it('avisa si actualizar pisa un Clcr ingresado a mano', () => {
    const d = datos({ clcrOrigen: 'INGRESADO_MANUAL' });
    const { cambios } = cambiosRespectoDelPaciente('clcr', d, { pesoKg: '60' }, {});
    expect(avisoDeClcrManual(d.paciente, cambios)).not.toBeNull();
    expect(avisoDeClcrManual(paciente, cambios)).toBeNull();
  });
});

describe('perderiaLaClase', () => {
  const incompleto = borradorDesde({
    bilirrubinaPuntos: 1,
    bilirrubinaMgDl: null,
    albuminaGDl: null,
    inr: null,
    ascitis: null,
    encefalopatia: null,
  });
  const completo = borradorDesde({
    bilirrubinaPuntos: 1,
    albuminaPuntos: 1,
    inrPuntos: 1,
    bilirrubinaMgDl: null,
    albuminaGDl: null,
    inr: null,
    ascitis: 'AUSENTE',
    encefalopatia: 'AUSENTE',
  });

  it('sólo frena cuando hay una clase guardada y faltan criterios', () => {
    expect(perderiaLaClase('B', incompleto)).toBe(true);
    expect(perderiaLaClase(null, incompleto)).toBe(false);
    expect(perderiaLaClase('B', completo)).toBe(false);
  });
});
