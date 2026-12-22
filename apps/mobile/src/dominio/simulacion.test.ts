import { describe, expect, it } from 'vitest';

import {
  alternarQuitado,
  BORRADOR_VACIO,
  cuerpoDeAplicacion,
  cuerpoDeSimulacion,
  editarAgregado,
  faltaPauta,
  hayCambios,
  resumenDeCambios,
  sacarAgregado,
  type Borrador,
} from './simulacion';

const conAgregado: Borrador = {
  quitar: ['p2', 'p1'],
  agregar: [
    {
      clave: 'n1',
      productoComercialId: 'prod',
      nombre: 'Eliquis',
      principiosActivos: ['Apixabán'],
      via: 'ORAL',
      dosis: '',
      frecuencia: '',
    },
  ],
};

describe('simulación', () => {
  it('vacía no tiene cambios', () => {
    expect(hayCambios(BORRADOR_VACIO)).toBe(false);
    expect(hayCambios(conAgregado)).toBe(true);
  });

  it('quitar y volver a incluir deja todo como estaba', () => {
    const una = alternarQuitado(BORRADOR_VACIO, 'p1');
    expect(una.quitar).toEqual(['p1']);
    expect(alternarQuitado(una, 'p1')).toEqual(BORRADOR_VACIO);
  });

  it('escribir la pauta no cambia lo que se simula', () => {
    const conPauta = editarAgregado(conAgregado, 'n1', { dosis: '5 mg', frecuencia: 'cada 12 h' });
    expect(cuerpoDeSimulacion(conPauta)).toEqual(cuerpoDeSimulacion(conAgregado));
  });

  it('pide dosis y frecuencia antes de aplicar', () => {
    expect(faltaPauta(conAgregado)).toBe(true);
    expect(faltaPauta(editarAgregado(conAgregado, 'n1', { dosis: '5 mg', frecuencia: '  ' }))).toBe(true);
    expect(faltaPauta(editarAgregado(conAgregado, 'n1', { dosis: '5 mg', frecuencia: 'c/12' }))).toBe(false);
  });

  it('manda la confirmación de alergia sólo cuando se dio', () => {
    expect(cuerpoDeAplicacion(conAgregado, ['p1'], false)).not.toHaveProperty('confirmarAlergiaCruzada');
    expect(cuerpoDeAplicacion(conAgregado, ['p1'], true)).toMatchObject({ confirmarAlergiaCruzada: true });
  });

  it('resume los cambios con nombre y pauta', () => {
    const b = editarAgregado(conAgregado, 'n1', { dosis: '5 mg', frecuencia: 'cada 12 h' });
    expect(resumenDeCambios(b, new Map([['p1', 'Coumadin'], ['p2', 'Atlansil']]))).toEqual([
      'Se suspende Atlansil',
      'Se suspende Coumadin',
      'Se agrega Eliquis · 5 mg · cada 12 h',
    ]);
  });

  it('sacar un agregado lo quita de la lista', () => {
    expect(sacarAgregado(conAgregado, 'n1').agregar).toEqual([]);
  });
});
