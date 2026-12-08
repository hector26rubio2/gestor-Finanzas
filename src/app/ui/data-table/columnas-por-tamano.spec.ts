import { describe, expect, it } from 'vitest';
import { claveDeMemoria, claveOcultaPorPrioridad, columnasOcultasIniciales } from './data-table.model';
import { TableColumn } from './data-table.model';

const columnas: TableColumn[] = [
  { key: 'fecha', label: 'Fecha' },
  { key: 'importe', label: 'Importe', prioridad: 1 },
  { key: 'moneda', label: 'Moneda', prioridad: 2 },
  { key: 'nota', label: 'Nota', prioridad: 3 },
];

describe('columnas ocultas por prioridad', () => {
  it('en medio y amplio solo quedan las de prioridad 1, y la omitida cuenta como 1', () => {
    for (const tamano of ['medio', 'amplio'] as const)
      expect(columnas.filter((c) => claveOcultaPorPrioridad(c, tamano)).map((c) => c.key)).toEqual(['moneda', 'nota']);
  });

  it('en expandido no se oculta ninguna', () => {
    expect(columnas.some((c) => claveOcultaPorPrioridad(c, 'expandido'))).toBe(false);
  });

  it('en compacto no se oculta ninguna por prioridad', () => {
    expect(columnas.some((c) => claveOcultaPorPrioridad(c, 'compacto'))).toBe(false);
  });

  it('una tabla sin prioridades no cambia en ningún tamaño', () => {
    const sinPrioridad: TableColumn[] = [
      { key: 'a', label: 'A' },
      { key: 'b', label: 'B' },
    ];
    for (const tamano of ['compacto', 'medio', 'amplio', 'expandido'] as const)
      expect(sinPrioridad.some((c) => claveOcultaPorPrioridad(c, tamano))).toBe(false);
  });
});

describe('columnas visibles por dispositivo', () => {
  const tabla: TableColumn[] = [
    { key: 'fecha', label: 'Fecha', visibleEn: ['escritorio', 'ultra'] },
    { key: 'cuenta', label: 'Cuenta', visibleEn: ['escritorio', 'ultra'] },
    { key: 'categoria', label: 'Categoría', visibleEn: ['ultra'] },
    { key: 'nota', label: 'Nota' },
    { key: 'moneda', label: 'Moneda', hidden: true },
  ];

  it('en escritorio oculta las que no declaran escritorio y las marcadas hidden', () => {
    expect(columnasOcultasIniciales(tabla, 'escritorio', null)).toEqual(['categoria', 'moneda']);
  });

  it('en ultra solo oculta las marcadas hidden', () => {
    expect(columnasOcultasIniciales(tabla, 'ultra', null)).toEqual(['moneda']);
  });

  it('una columna sin visibleEn se ve en todos los dispositivos', () => {
    for (const dispositivo of ['movil', 'tableta', 'escritorio', 'ultra'] as const)
      expect(columnasOcultasIniciales(tabla, dispositivo, null)).not.toContain('nota');
  });

  it('la elección guardada de la persona manda sobre los valores por defecto', () => {
    expect(columnasOcultasIniciales(tabla, 'escritorio', ['cuenta'])).toEqual(['cuenta']);
    expect(columnasOcultasIniciales(tabla, 'escritorio', [])).toEqual([]);
  });

  it('una tabla sin visibleEn se comporta como antes', () => {
    const vieja: TableColumn[] = [
      { key: 'a', label: 'A' },
      { key: 'b', label: 'B', hidden: true },
    ];
    expect(columnasOcultasIniciales(vieja, 'escritorio', null)).toEqual(['b']);
  });

  it('la clave de memoria depende del dispositivo solo si la tabla declara visibleEn', () => {
    expect(claveDeMemoria('movimientos', tabla, 'escritorio')).toBe('movimientos.escritorio');
    expect(claveDeMemoria('movimientos', [{ key: 'a', label: 'A' }], 'escritorio')).toBe('movimientos');
  });
});
