import { P } from '@core/modelo';
import { sesionDe } from '@testing/sesion-de-prueba';
import type { Movement } from '@core/state';
import { pruebaRender } from '@testing/prueba-render';
import { describe, expect, it, vi } from 'vitest';
import { EditorDeVistaComponent, type VistaEditable } from './editor-de-vista';

const datos: Movement[] = [
  {
    id: 'a',
    date: '2026-12-01',
    amount: -100,
    kind: 'expense',
    category: 'Hogar',
    status: 'confirmed',
    accountId: 'demo',
    description: 'Movimiento sintético',
  },
];

describe('Pareto en el editor de nuevas gráficas del Explorador', () => {
  it('está disponible en la galería, permite elegir una métrica compatible y emite la vista para guardar', async () => {
    const prueba = pruebaRender(EditorDeVistaComponent, {
      session: sesionDe().conCapacidad(P.graficas.familias.barras),
    });
    prueba.fixture.componentRef.setInput('movimientos', datos);
    const guardar = vi.fn<(vista: VistaEditable) => void>();
    prueba.component.guardar.subscribe(guardar);
    prueba.cambios();
    await prueba.estable();
    const botones = [...document.querySelectorAll<HTMLButtonElement>('fin-galeria-visual [role="radio"]')];
    const pareto = botones.find((boton) => boton.textContent?.trim() === 'Pareto');
    expect(pareto).toBeDefined();
    pareto?.click();
    prueba.cambios();
    expect(prueba.component.config()).toMatchObject({ tipo: 'pareto', dimension: 'category', measure: 'amount' });
    const campoLimite = document.querySelector<HTMLInputElement>('fin-configurador-visual input[type="number"]');
    expect(campoLimite?.max).toBe('20');
    expect(campoLimite?.value).toBe('8');
    if (campoLimite) {
      campoLimite.value = '3';
      campoLimite.dispatchEvent(new Event('change', { bubbles: true }));
    }
    prueba.cambios();
    const formulario = document.querySelector<HTMLButtonElement>('button[type="submit"]')?.form;
    expect(formulario).not.toBeNull();
    formulario?.dispatchEvent(new SubmitEvent('submit', { bubbles: true, cancelable: true }));
    expect(guardar).toHaveBeenCalledOnce();
    expect(guardar.mock.calls[0][0]).toMatchObject({ title: 'Pareto', config: { tipo: 'pareto', limit: 3 } });
  });
});
