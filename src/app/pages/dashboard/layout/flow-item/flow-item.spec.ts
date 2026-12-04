import { describe, expect, it } from 'vitest';
import { pruebaRender } from '@testing/prueba-render';
import { FlowItemComponent } from './flow-item';

describe('fin-flow-item en edición', () => {
  it('los botones de mover del teléfono van a la izquierda y no tapan las acciones de la tarjeta', () => {
    const { fixture, cambios } = pruebaRender(FlowItemComponent);
    fixture.componentRef.setInput('item', { id: 'a', cols: 12, height: 200 });
    fixture.componentRef.setInput('editable', true);
    cambios();
    const grupo = (fixture.nativeElement as HTMLElement).querySelector('[role=group]')!;

    expect(grupo.classList).toContain('left-2');
    expect(grupo.classList).not.toContain('right-2');
  });
});
