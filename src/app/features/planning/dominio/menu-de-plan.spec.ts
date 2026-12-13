import { describe, expect, it } from 'vitest';
import { destinosDeGuardado, menuDePlan } from './menu-de-plan';

const opciones = [
  { value: '', label: 'Plan sin guardar' },
  { value: 'p1', label: 'Agresivo' },
  { value: 'p2', label: 'Tranquilo' },
];
const escenarios = [
  { id: 'actual', nombre: 'Tu escenario' },
  { id: 'base', nombre: 'Sin cambios' },
  { id: 'e1', nombre: 'Abono 300 mil' },
];

describe('menuDePlan', () => {
  it('marca el plan elegido y lo usa como texto del disparador', () => {
    const menu = menuDePlan({ opciones, seleccion: 'p1', escenarios, ocultos: new Set() });
    expect(menu.disparador).toBe('Agresivo');
    expect(menu.planes.map((p) => [p.id, p.activo])).toEqual([
      ['', false],
      ['p1', true],
      ['p2', false],
    ]);
  });

  it('sin coincidencia cae al primer plan, el sin guardar', () => {
    const menu = menuDePlan({ opciones, seleccion: 'borrado', escenarios, ocultos: new Set() });
    expect(menu.disparador).toBe('Plan sin guardar');
  });

  it('cada escenario es una casilla activa salvo los ocultos', () => {
    const menu = menuDePlan({ opciones, seleccion: '', escenarios, ocultos: new Set(['base']) });
    expect(menu.comparar.map((c) => [c.id, c.activo])).toEqual([
      ['actual', true],
      ['base', false],
      ['e1', true],
    ]);
  });

  it('solo los escenarios guardados se pueden borrar', () => {
    const menu = menuDePlan({ opciones, seleccion: '', escenarios, ocultos: new Set() });
    expect(menu.comparar.map((c) => c.borrable)).toEqual([false, false, true]);
  });

  it('sin opciones el disparador queda vacío', () => {
    expect(menuDePlan({ opciones: [], seleccion: '', escenarios: [], ocultos: new Set() }).disparador).toBe('');
  });
});

describe('destinosDeGuardado', () => {
  it('con permiso ofrece plan y escenario, plan por defecto', () => {
    expect(destinosDeGuardado(true)).toEqual({ destinos: ['plan', 'escenario'], porDefecto: 'plan' });
  });

  it('sin permiso para crear planes solo queda escenario', () => {
    expect(destinosDeGuardado(false)).toEqual({ destinos: ['escenario'], porDefecto: 'escenario' });
  });
});
