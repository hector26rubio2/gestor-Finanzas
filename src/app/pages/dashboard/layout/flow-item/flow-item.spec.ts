import { describe, expect, it } from 'vitest';
import { pruebaRender } from '@testing/prueba-render';
import { FlowItemComponent } from './flow-item';

describe('fin-flow-item en edición', () => {
  it('los botones de mover del teléfono van a la izquierda, sobre un hueco propio que no tapa la tarjeta', () => {
    const { fixture, cambios } = pruebaRender(FlowItemComponent);
    fixture.componentRef.setInput('item', { id: 'a', cols: 12, height: 200 });
    fixture.componentRef.setInput('editable', true);
    cambios();
    const grupo = (fixture.nativeElement as HTMLElement).querySelector('[role=group]')!;

    expect(grupo.classList).toContain('left-2');
    expect(grupo.classList).not.toContain('right-2');
    expect(grupo.classList).toContain('max-[700px]:flex');
    expect(grupo.classList).not.toContain('min-[600px]:max-[700px]:flex');
    expect(grupo.parentElement!.classList).toContain('max-[700px]:data-editable:pt-6');
  });
});

describe('fin-flow-item en pantalla media', () => {
  it('usa 6 columnas como mínimo por defecto y respeta el mínimo indicado', () => {
    const { fixture, cambios } = pruebaRender(FlowItemComponent);
    fixture.componentRef.setInput('item', { id: 'a', cols: 3, height: 200 });
    cambios();
    const host = fixture.nativeElement as HTMLElement;
    expect(host.style.getPropertyValue('--cols-medio')).toBe('6');

    fixture.componentRef.setInput('columnasMinimasEnPantallaMedia', 12);
    cambios();
    expect(host.style.getPropertyValue('--cols-medio')).toBe('12');
  });
});
