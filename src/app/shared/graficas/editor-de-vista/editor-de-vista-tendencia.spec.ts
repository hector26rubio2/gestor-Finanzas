import { P } from '@core/modelo';
import { sesionDe } from '@testing/sesion-de-prueba';
import { By } from '@angular/platform-browser';
import type { Movement } from '@core/state';
import { pruebaRender } from '@testing/prueba-render';
import { UiSelectComponent } from '@ui/select';
import { describe, expect, it, vi } from 'vitest';
import { EditorDeVistaComponent, type VistaEditable } from './editor-de-vista';

const datos: Movement[] = [
  {
    id: 'historia',
    date: '2026-12-01',
    amount: -100,
    kind: 'expense',
    category: 'Hogar',
    status: 'confirmed',
    accountId: 'demo',
    description: 'Compra sintética',
  },
];

describe('tendencia lineal en el editor del Explorador', () => {
  it('se elige como variante de Línea, fija fecha y guarda la configuración con una advertencia clara', async () => {
    const p = pruebaRender(EditorDeVistaComponent, { session: sesionDe().conCapacidad(P.graficas.familias.lineas) });
    p.fixture.componentRef.setInput('movimientos', datos);
    const guardar = vi.fn<(vista: VistaEditable) => void>();
    p.component.guardar.subscribe(guardar);
    p.cambios();
    await p.estable();
    [...document.querySelectorAll<HTMLButtonElement>('fin-galeria-visual [role="radio"]')]
      .find((boton) => boton.textContent?.trim() === 'Línea')
      ?.click();
    p.cambios();
    const selectores = p.fixture.debugElement
      .queryAll(By.directive(UiSelectComponent))
      .map((d) => d.componentInstance as UiSelectComponent);
    const variante = selectores.find((s) => s.options().some((o) => o.value === 'trend'));
    const eje = selectores.find((s) => s.options().some((o) => o.value === 'category'));
    expect(variante).toBeDefined();
    eje?.choose('category');
    p.cambios();
    variante?.choose('trend');
    p.cambios();
    expect(eje?.isDisabled()).toBe(true);
    expect(p.component.config()).toMatchObject({ tipo: 'line', variant: 'trend', dimension: 'date' });
    expect(document.querySelector('fin-configurador-visual')?.textContent).toContain(
      'La línea no predice ni implica causalidad.',
    );
    const formulario = document.querySelector<HTMLButtonElement>('button[type="submit"]')?.form;
    expect(formulario).toBeTruthy();
    formulario?.dispatchEvent(new SubmitEvent('submit', { bubbles: true, cancelable: true }));
    expect(guardar).toHaveBeenCalledWith(
      expect.objectContaining({
        config: expect.objectContaining({ tipo: 'line', variant: 'trend', dimension: 'date' }),
      }),
    );
  });
});
