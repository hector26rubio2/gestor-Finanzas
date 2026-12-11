import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { FilaMovimientoComponent } from './fila-movimiento';

function montar(entradas: Record<string, unknown>) {
  TestBed.resetTestingModule();
  const fixture = TestBed.createComponent(FilaMovimientoComponent);
  const base = { descripcion: 'Supermercado', categoria: 'Alimentación', importe: 'COP 156.000', ...entradas };
  for (const [clave, valor] of Object.entries(base)) fixture.componentRef.setInput(clave, valor);
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

const importe = (raiz: HTMLElement) => raiz.querySelector<HTMLElement>('span.tabular-nums')!;

describe('fila de movimiento', () => {
  it('muestra descripción y categoría en dos líneas y el importe', () => {
    const raiz = montar({ tipo: 'gasto' });
    expect(raiz.textContent).toContain('Supermercado');
    expect(raiz.textContent).toContain('Alimentación');
    expect(importe(raiz).textContent).toContain('COP 156.000');
  });

  it('el gasto va en rojo con signo menos y el ingreso en verde con signo más', () => {
    const gasto = importe(montar({ tipo: 'gasto' }));
    expect(gasto.className).toContain('text-destructive');
    expect(gasto.textContent).toContain('−');
    const ingreso = importe(montar({ tipo: 'ingreso' }));
    expect(ingreso.className).toContain('text-success');
    expect(ingreso.textContent).toContain('+');
  });

  it('el signo también llega a los lectores de pantalla', () => {
    expect(importe(montar({ tipo: 'gasto' })).querySelector('.sr-only')?.textContent).toBe('-');
    expect(importe(montar({ tipo: 'ingreso' })).querySelector('.sr-only')?.textContent).toBe('+');
  });

  it('un neutro no lleva signo', () => {
    const neutro = importe(montar({ tipo: 'neutro' }));
    expect(neutro.className).toContain('text-foreground');
    expect(neutro.textContent).not.toMatch(/[+−]/);
  });

  it('la pastilla toma el color de la categoría y, sin él, el acento', () => {
    expect(montar({ color: '#0d9488' }).querySelector<HTMLElement>('span.size-10')?.style.background).toContain(
      '#0d9488',
    );
    expect(montar({}).querySelector('span.size-10')?.className).toContain('bg-accent');
  });
});

describe('fila de movimiento, nombres largos', () => {
  it('el nombre se trunca en una línea y el importe no se encoge', () => {
    const raiz = montar({ tipo: 'gasto' });
    const nombre = raiz.querySelector<HTMLElement>('.truncate.font-semibold');
    expect(nombre?.textContent).toContain('Supermercado');
    expect(nombre!.className).not.toContain('line-clamp');
    expect(importe(raiz).className).toContain('flex-none');
  });
});
