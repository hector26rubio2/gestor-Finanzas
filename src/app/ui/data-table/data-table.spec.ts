import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it } from 'vitest';
import { DataTableComponent } from './data-table';
import { FinTableRowDetailDirective } from './table-row-detail.directive';
import { TableColumn } from './data-table.model';
import { pantallaDe } from '@testing/pantalla-de-prueba';

const columns: TableColumn[] = [
  { key: 'name', label: 'Nombre' },
  { key: 'category', label: 'Categoría', facet: true },
  { key: 'amount', label: 'Importe' },
];

const rows = [
  { id: 'a', name: 'Café', category: 'Comida', amount: 3 },
  { id: 'b', name: 'Arriendo', category: 'Hogar', amount: 900 },
  { id: 'c', name: 'Mercado', category: 'Comida', amount: 120 },
  { id: 'd', name: 'Bus', category: 'Transporte', amount: 7 },
];

@Component({
  imports: [DataTableComponent],
  template: `<fin-table
    [columns]="columns"
    [rows]="data()"
    [multiSelect]="true"
    [pageSize]="3"
    (selectionChange)="picked = $event"
  />`,
})
class HostComponent {
  columns = columns;
  data = signal(rows);
  picked: unknown[] = [];
}

function montar() {
  const fixture = TestBed.createComponent(HostComponent);
  fixture.detectChanges();
  const table = fixture.debugElement.children[0].componentInstance as DataTableComponent;
  const names = () =>
    [...(fixture.nativeElement as HTMLElement).querySelectorAll('tbody tr')]
      .filter((row) => row.querySelectorAll('td').length > 1)
      .map((row) => row.querySelectorAll('td')[1].textContent?.trim());
  return { fixture, table, names, host: fixture.componentInstance };
}

describe('tabla de datos', () => {
  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideRouter([]), pantallaDe('expandido')] });
  });

  it('pagina en el cliente', () => {
    const { table, names, fixture } = montar();
    expect(names()).toHaveLength(3);
    expect(table.pageCount()).toBe(2);
    table.setPage(1);
    fixture.detectChanges();
    expect(names()).toEqual(['Bus']);
  });

  it('ordena al pulsar el encabezado', () => {
    const { fixture, names } = montar();
    const boton = [...(fixture.nativeElement as HTMLElement).querySelectorAll('thead button')].find((b) =>
      b.textContent?.includes('Nombre'),
    ) as HTMLButtonElement;
    boton.click();
    fixture.detectChanges();
    expect(names()).toEqual(['Arriendo', 'Bus', 'Café']);
    boton.click();
    fixture.detectChanges();
    expect(names()).toEqual(['Mercado', 'Café', 'Bus']);
  });

  it('busca en todos los campos o en uno elegido', () => {
    const { fixture, table, names } = montar();
    table.setSearchText('comida');
    fixture.detectChanges();
    expect(names().sort()).toEqual(['Café', 'Mercado']);
    table.setSearchField('name');
    fixture.detectChanges();
    expect(names()).toEqual([]);
    table.setSearchText('bus');
    fixture.detectChanges();
    expect(names()).toEqual(['Bus']);
    table.clearFilters();
    fixture.detectChanges();
    expect(names()).toHaveLength(3);
  });

  it('filtra por valores de una columna con facetas', () => {
    const { fixture, table, names } = montar();
    expect(table.facetValues('category')).toEqual([
      { value: 'Comida', count: 2 },
      { value: 'Hogar', count: 1 },
      { value: 'Transporte', count: 1 },
    ]);
    table.toggleFacet('category', 'Comida');
    fixture.detectChanges();
    expect(names().sort()).toEqual(['Café', 'Mercado']);
    table.toggleFacet('category', 'Hogar');
    fixture.detectChanges();
    expect(names()).toHaveLength(3);
    table.toggleFacet('category', 'Comida');
    table.toggleFacet('category', 'Hogar');
    fixture.detectChanges();
    expect(table.hasFilters()).toBe(false);
  });

  it('oculta y muestra columnas', () => {
    const { fixture, table } = montar();
    table
      .hideableColumns()
      .find((column) => column.id === 'amount')!
      .toggleVisibility(false);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelectorAll('thead th')).toHaveLength(3);
  });

  it('selecciona filas y avisa del conjunto', () => {
    const { fixture, table, host } = montar();
    table.toggleRowSelection(table.visibleRows()[0], true);
    fixture.detectChanges();
    expect(host.picked).toHaveLength(1);
    expect(table.selectedCount()).toBe(1);
    table.toggleAllRows(true);
    fixture.detectChanges();
    expect(table.selectedCount()).toBe(3);
  });
});

describe('tabla de datos en teléfono', () => {
  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideRouter([]), pantallaDe('compacto')] });
  });

  it('muestra dos registros por página y llega a todos paginando', () => {
    const { fixture, table, names } = montar();
    expect(names()).toEqual(['Café', 'Arriendo']);
    expect(table.pageCount()).toBe(2);
    table.setPage(1);
    fixture.detectChanges();
    expect(names()).toEqual(['Mercado', 'Bus']);
  });
});

@Component({
  imports: [DataTableComponent, FinTableRowDetailDirective],
  template: `<fin-table
    [columns]="columns"
    [rows]="data"
    [rowHasDetail]="tieneDetalle"
    (rowSelected)="selected.push($event)"
  >
    <ng-template finTableRowDetail let-row
      ><p class="detalle">Detalle de {{ row.name }}</p></ng-template
    >
  </fin-table>`,
})
class DetailHostComponent {
  columns = columns;
  data = rows;
  selected: unknown[] = [];
  tieneDetalle = (row: Record<string, unknown>) => row['id'] !== 'b';
}

@Component({
  imports: [DataTableComponent, FinTableRowDetailDirective],
  template: `<fin-table [columns]="columns" [rows]="data" [rowDetailLabel]="etiqueta">
    <ng-template finTableRowDetail let-row
      ><p>{{ row.name }}</p></ng-template
    >
  </fin-table>`,
})
class LabeledDetailHostComponent {
  columns = columns;
  data = rows;
  etiqueta = (row: Record<string, unknown>, abierto: boolean) => `${abierto ? 'Cerrar' : 'Abrir'} ${row['name']}`;
}

@Component({
  imports: [DataTableComponent],
  template: `<fin-table [columns]="columns" [rows]="data" />`,
})
class PlainHostComponent {
  columns = columns;
  data = rows;
}

describe('tabla de datos con detalle de fila', () => {
  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideRouter([]), pantallaDe('expandido')] });
  });

  const toggles = (root: HTMLElement) =>
    [...root.querySelectorAll('tbody button[aria-expanded]')].filter((b) =>
      /Ver detalle|Ocultar detalle|Show details|Hide details/.test(b.textContent ?? ''),
    ) as HTMLButtonElement[];

  it('abre y cierra el detalle de la fila sin emitir la selección', () => {
    const fixture = TestBed.createComponent(DetailHostComponent);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const boton = toggles(root)[0];
    expect(boton.getAttribute('aria-expanded')).toBe('false');
    expect(root.querySelector('.detalle')).toBeNull();
    boton.click();
    fixture.detectChanges();
    expect(root.querySelector('.detalle')?.textContent).toContain('Detalle de Café');
    expect(toggles(root)[0].getAttribute('aria-expanded')).toBe('true');
    expect(boton.getAttribute('aria-controls')).toBe(root.querySelector('.detalle')!.closest('tr')!.id);
    expect(fixture.componentInstance.selected).toEqual([]);
    toggles(root)[0].click();
    fixture.detectChanges();
    expect(root.querySelector('.detalle')).toBeNull();
    expect(toggles(root)[0].getAttribute('aria-expanded')).toBe('false');
  });

  it('oculta el botón en las filas sin detalle', () => {
    const fixture = TestBed.createComponent(DetailHostComponent);
    fixture.detectChanges();
    expect(toggles(fixture.nativeElement as HTMLElement)).toHaveLength(3);
  });

  it('usa la etiqueta del botón que le pasa la pantalla según esté abierto o cerrado', () => {
    const fixture = TestBed.createComponent(LabeledDetailHostComponent);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const boton = [...root.querySelectorAll('tbody button[aria-expanded]')].find((b) =>
      /Abrir/.test(b.textContent ?? ''),
    ) as HTMLButtonElement;
    expect(boton.textContent?.trim()).toBe('Abrir Café');
    boton.click();
    fixture.detectChanges();
    expect(boton.textContent?.trim()).toBe('Cerrar Café');
  });

  it('no muestra botón si no hay plantilla de detalle', () => {
    const fixture = TestBed.createComponent(PlainHostComponent);
    fixture.detectChanges();
    expect(toggles(fixture.nativeElement as HTMLElement)).toHaveLength(0);
  });
});

@Component({
  imports: [DataTableComponent],
  template: `<fin-table [columns]="columns" [rows]="data" />`,
})
class WrapHostComponent {
  columns: TableColumn[] = [
    { key: 'name', label: 'Nombre', wrap: true },
    { key: 'amount', label: 'Importe' },
  ];
  data = rows;
}

describe('tabla de datos: columnas con ajuste de texto', () => {
  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideRouter([]), pantallaDe('expandido')] });
  });

  it('limita el ancho de la celda en tableta para que la tabla no desborde', () => {
    const fixture = TestBed.createComponent(WrapHostComponent);
    fixture.detectChanges();
    const celda = (fixture.nativeElement as HTMLElement).querySelector('tbody td') as HTMLElement;
    expect(celda.classList).toContain('tableta:max-w-0');
    expect(celda.classList).toContain('tableta:overflow-hidden');
    expect(celda.classList).toContain('whitespace-normal');
  });

  it('recorta el texto a una línea con el texto completo en el título para que la fila no crezca', () => {
    const fixture = TestBed.createComponent(WrapSecondHostComponent);
    fixture.detectChanges();
    const recorte = (fixture.nativeElement as HTMLElement).querySelector(
      'tbody td [data-slot=texto-truncado]',
    ) as HTMLElement;
    expect(recorte.classList).toContain('truncate');
    expect(recorte.classList).toContain('block');
    expect(recorte.textContent?.trim()).toBe(String(rows[0]['name']));
    expect(recorte.hasAttribute('title')).toBe(false);
  });
});

@Component({
  imports: [DataTableComponent],
  template: `<fin-table [columns]="columns" [rows]="data" />`,
})
class WrapSecondHostComponent {
  columns: TableColumn[] = [
    { key: 'amount', label: 'Importe' },
    { key: 'name', label: 'Nombre', wrap: true },
  ];
  data = rows;
}

@Component({
  imports: [DataTableComponent],
  template: `<fin-table [columns]="columns" [rows]="[]" [error]="error" (reintentar)="reintentos = reintentos + 1" />`,
})
class ErrorHostComponent {
  columns: TableColumn[] = [{ key: 'name', label: 'Nombre' }];
  error: string | null = 'No se pudo cargar';
  reintentos = 0;
}

describe('tabla de datos: fallo de carga', () => {
  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideRouter([]), pantallaDe('expandido')] });
  });

  it('muestra el motivo como alerta con Reintentar en vez del mensaje de tabla vacía', () => {
    const fixture = TestBed.createComponent(ErrorHostComponent);
    fixture.detectChanges();
    const raiz = fixture.nativeElement as HTMLElement;
    const alerta = raiz.querySelector('tbody [role=alert]') as HTMLElement;
    expect(alerta.textContent).toContain('No se pudo cargar');
    expect(raiz.querySelector('tbody')!.textContent).not.toContain('No hay registros');
    (alerta.querySelector('button') as HTMLButtonElement).click();
    expect(fixture.componentInstance.reintentos).toBe(1);
  });

  it('sin error conserva el mensaje de tabla vacía', () => {
    const fixture = TestBed.createComponent(ErrorHostComponent);
    fixture.componentInstance.error = null;
    fixture.detectChanges();
    const raiz = fixture.nativeElement as HTMLElement;
    expect(raiz.querySelector('tbody [role=alert]')).toBeNull();
    expect(raiz.querySelector('tbody')!.textContent).toContain('No hay registros');
  });

  it('el contenedor de desplazamiento muestra sombra de borde cuando desborda', () => {
    const fixture = TestBed.createComponent(WrapSecondHostComponent);
    fixture.detectChanges();
    const zona = (fixture.nativeElement as HTMLElement).querySelector('[data-testid=table-scroll]') as HTMLElement;
    expect(zona.className).toContain('overflow-auto');
    expect(zona.className).toContain('no-repeat_scroll');
  });
});

@Component({
  imports: [DataTableComponent],
  template: `<fin-table [columns]="columns" [rows]="data" recordarColumnas="prueba-visible-en" />`,
})
class VisibleEnHostComponent {
  columns: TableColumn[] = [
    { key: 'name', label: 'Nombre' },
    { key: 'category', label: 'Categoría', visibleEn: ['ultra'] },
    { key: 'amount', label: 'Importe', numerica: true },
  ];
  data = rows;
}

describe('tabla de datos: columnas por dispositivo', () => {
  const encabezados = (fixture: { nativeElement: unknown }) =>
    [...(fixture.nativeElement as HTMLElement).querySelectorAll('thead th')].map((th) => th.textContent?.trim());

  beforeEach(() => {
    localStorage.clear();
    TestBed.resetTestingModule();
  });

  it('en escritorio oculta las columnas que solo declaran ultra y las deja en Columnas', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([]), pantallaDe('expandido')] });
    const fixture = TestBed.createComponent(VisibleEnHostComponent);
    fixture.detectChanges();
    expect(encabezados(fixture)).toEqual(['Nombre', 'Importe']);
    const tabla = fixture.debugElement.children[0].componentInstance as DataTableComponent;
    expect(tabla.hideableColumns().map((columna) => columna.id)).toContain('category');
  });

  it('en ultra muestra la columna', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([]), pantallaDe('ultra')] });
    const fixture = TestBed.createComponent(VisibleEnHostComponent);
    fixture.detectChanges();
    expect(encabezados(fixture)).toEqual(['Nombre', 'Categoría', 'Importe']);
  });

  it('la columna elegida por la persona se recuerda por dispositivo', () => {
    localStorage.setItem('finanzas.tabla.columnas-ocultas.prueba-visible-en.escritorio', JSON.stringify(['name']));
    TestBed.configureTestingModule({ providers: [provideRouter([]), pantallaDe('expandido')] });
    const fixture = TestBed.createComponent(VisibleEnHostComponent);
    fixture.detectChanges();
    expect(encabezados(fixture)).toEqual(['Categoría', 'Importe']);
  });

  it('alinea a la derecha las celdas numéricas', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([]), pantallaDe('expandido')] });
    const fixture = TestBed.createComponent(VisibleEnHostComponent);
    fixture.detectChanges();
    const celda = (fixture.nativeElement as HTMLElement).querySelector('tbody td[data-key="amount"]') as HTMLElement;
    expect(celda.classList).toContain('expandido:text-end');
    expect(celda.classList).toContain('tabular-nums');
  });
});
