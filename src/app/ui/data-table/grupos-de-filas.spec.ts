import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { pantallaDe } from '@testing/pantalla-de-prueba';
import { expect, it } from 'vitest';
import { DataTableComponent } from './data-table';
import { TableRow } from './data-table.model';

@Component({
  imports: [DataTableComponent],
  template: `
    <fin-table
      [columns]="columnas"
      [rows]="filas"
      [pageSize]="3"
      [multiSelect]="true"
      [agruparPor]="agrupar() ? porDia : null"
      [gruposContraidos]="cerrados()"
      (alternarGrupo)="contraer($event)"
    />
  `,
})
class TablaPrueba {
  contraer(clave: string): void {
    this.cerrados.set(new Set([clave]));
  }
  readonly agrupar = signal(false);
  readonly cerrados = signal<ReadonlySet<string>>(new Set());
  readonly columnas = [{ key: 'name', label: 'Nombre' }];
  readonly filas = [
    { id: 'a', name: 'Primero', day: '2026-12-19' },
    { id: 'b', name: 'Segundo', day: '2026-12-18' },
    { id: 'c', name: 'Tercero', day: '2026-12-19' },
    { id: 'd', name: 'Cuarto', day: '2026-12-19' },
    { id: 'e', name: 'Quinto', day: '2026-12-17' },
  ];
  readonly porDia = (row: TableRow) => ({ clave: String(row['day']), etiqueta: String(row['day']) });
}

it('agrupa después de paginar y plegar no cambia la selección ni el total', () => {
  TestBed.configureTestingModule({ providers: [provideRouter([]), pantallaDe('expandido')] });
  const fixture = TestBed.createComponent(TablaPrueba);
  const raiz: HTMLElement = fixture.nativeElement;
  fixture.detectChanges();
  const table = fixture.debugElement.children[0].componentInstance as DataTableComponent;
  const botones = () => raiz.querySelectorAll<HTMLButtonElement>('[data-slot=encabezado-de-grupo] button');
  expect(botones()).toHaveLength(0);
  fixture.componentInstance.agrupar.set(true);
  fixture.detectChanges();
  expect([...botones()].map((boton) => boton.textContent?.trim())).toEqual(['2026-12-19', '2026-12-18']);
  expect(raiz.querySelectorAll('[data-grupo-tabla="2026-12-19"] tr')).toHaveLength(2);
  table.toggleRowSelection(table.visibleRows()[0], true);
  botones()[0].click();
  fixture.detectChanges();
  const id = botones()[0].getAttribute('aria-controls');
  expect(botones()[0].getAttribute('aria-expanded')).toBe('false');
  expect(raiz.querySelector('#' + id)?.hasAttribute('hidden')).toBe(true);
  expect(table.selectedCount()).toBe(1);
  expect(table.totalCount()).toBe(5);
  expect(table.end()).toBe(3);

  fixture.componentInstance.cerrados.set(new Set());
  table.setPage(1);
  fixture.detectChanges();
  expect([...botones()].map((boton) => boton.textContent?.trim())).toEqual(['2026-12-19', '2026-12-17']);
  expect(table.visibleRows().map((fila) => fila.id)).toEqual(['d', 'e']);
});
