import { describe, expect, it } from 'vitest';
import { pruebaRender } from '@testing/prueba-render';
import { ChartComponent, type ChartOption } from './chart';
import type { TablaDeEnlaces } from './tabla-alternativa';

const dinero = (valor: number) => `COP ${valor.toFixed(2)}`;

const conTabla = (filas: TablaDeEnlaces['filas']): ChartOption => ({
  series: [{ type: 'sankey', data: [], links: [] }],
  tablaAlternativa: { filas, formato: dinero, locale: 'es-CO' },
});

const FILAS = [
  { origen: 'Banco', destino: 'Mercado', valor: 0.1 + 0.2 },
  { origen: 'Efectivo', destino: 'Ocio', valor: 0.1 },
];

function montar(option: ChartOption) {
  const montado = pruebaRender(ChartComponent);
  montado.fixture.componentRef.setInput('option', option);
  montado.fixture.componentRef.setInput('ariaLabel', '¿En qué se va la plata?');
  montado.cambios();
  const raiz = montado.fixture.nativeElement as HTMLElement;
  const boton = () => raiz.querySelector('button');
  const pulsar = () => {
    boton()!.click();
    montado.cambios();
  };
  const celdas = () =>
    [...raiz.querySelectorAll('tbody tr')].map((fila) =>
      [...fila.querySelectorAll('th, td')].map((celda) => celda.textContent!.replace(/\s+/g, ' ').trim()),
    );
  const poner = (nueva: ChartOption) => {
    montado.fixture.componentRef.setInput('option', nueva);
    montado.cambios();
  };
  return { raiz, boton, pulsar, celdas, poner };
}

describe('fin-chart, tabla alternativa', () => {
  it('sin datos de enlaces no ofrece el botón', () => {
    const { boton } = montar({ series: [{ type: 'bar', data: [1] }] });

    expect(boton()).toBeNull();
  });

  it('el botón alterna entre la gráfica y la tabla sin colapsar el lienzo', () => {
    const { raiz, boton, pulsar } = montar(conTabla(FILAS));
    const lienzo = () => raiz.querySelector<HTMLElement>('[role="img"]')!;

    expect(boton()!.type).toBe('button');
    expect(boton()!.textContent!.trim()).toBe('Ver como tabla');
    expect(raiz.querySelector('table')).toBeNull();

    pulsar();

    expect(boton()!.textContent!.trim()).toBe('Ver como gráfica');
    expect(lienzo().hidden).toBe(false);
    expect(lienzo().classList).toContain('invisible');
    expect(lienzo().style.position).toBe('absolute');
    expect(raiz.querySelector('table caption')!.textContent!.trim()).toBe('¿En qué se va la plata?');

    pulsar();

    expect(lienzo().classList).not.toContain('invisible');
    expect(lienzo().style.position).toBe('relative');
    expect(raiz.querySelector('table')).toBeNull();
  });

  it('lista origen, destino, valor con el formato de la gráfica y participación', () => {
    const { raiz, pulsar, celdas } = montar(conTabla(FILAS));

    pulsar();

    expect([...raiz.querySelectorAll('thead th')].map((th) => th.textContent!.trim())).toEqual([
      'Origen',
      'Destino',
      'Valor',
      'Participación',
    ]);
    expect(celdas()).toEqual([
      ['Banco', 'Mercado', 'COP 0.30', '75%'],
      ['Efectivo', 'Ocio', 'COP 0.10', '25%'],
    ]);
  });

  it('tabla compacta mantiene nombres extensos completos, foco y cifras exactas sin line-clamp', () => {
    const nombre = 'Cuenta de ahorros para una meta de vivienda muy extensa';
    const montado = pruebaRender(ChartComponent);
    montado.fixture.componentRef.setInput('option', conTabla([{ origen: nombre, destino: 'Mercado', valor: 1200000 }]));
    montado.fixture.componentRef.setInput('tablaCompacta', true);
    montado.fixture.componentRef.setInput('tablaForzada', true);
    montado.cambios();
    const raiz = montado.fixture.nativeElement as HTMLElement;
    const celdas = raiz.querySelectorAll('tbody td');
    expect(celdas[0]?.textContent?.trim()).toBe(nombre);
    expect(celdas[0]?.querySelector('span')?.getAttribute('tabindex')).toBe('0');
    expect(celdas[0]?.className).not.toContain('line-clamp');
    expect(celdas[2]?.textContent?.trim()).toBe('COP 1200000.00');
  });

  it('la región con desplazamiento se alcanza con el teclado y tiene nombre', () => {
    const { raiz, pulsar } = montar(conTabla(FILAS));

    pulsar();

    const region = raiz.querySelector('[role="region"]')!;
    expect(region.getAttribute('tabindex')).toBe('0');
    expect(region.getAttribute('aria-label')).toBe('¿En qué se va la plata?');
  });

  it('se actualiza cuando cambian los datos', () => {
    const { pulsar, celdas, poner } = montar(conTabla(FILAS));
    pulsar();

    poner(conTabla([{ origen: 'Visa', destino: 'Viajes', valor: 900 }]));

    expect(celdas()).toEqual([['Visa', 'Viajes', 'COP 900.00', '100%']]);
  });

  it('sin enlaces dice que no hay datos', () => {
    const { raiz, pulsar } = montar(conTabla([]));

    pulsar();

    expect(raiz.querySelector('table')).toBeNull();
    expect(raiz.textContent).toContain('No hay datos para mostrar.');
  });
});

describe('fin-chart, tabla alternativa de valores', () => {
  const deValores = (filas: { nombre: string; valor: number }[]): ChartOption => ({
    series: [{ type: 'map', data: [] }],
    tablaAlternativa: { concepto: 'Categoría', filas, formato: dinero, locale: 'es-CO' },
  });

  it('lista concepto, valor y participación', () => {
    const { raiz, pulsar, celdas } = montar(
      deValores([
        { nombre: 'Mercado', valor: 3 },
        { nombre: 'Ocio', valor: 1 },
      ]),
    );

    pulsar();

    expect([...raiz.querySelectorAll('thead th')].map((th) => th.textContent!.trim())).toEqual([
      'Categoría',
      'Valor',
      'Participación',
    ]);
    expect(celdas()).toEqual([
      ['Mercado', 'COP 3.00', '75%'],
      ['Ocio', 'COP 1.00', '25%'],
    ]);
  });

  it('con saldos negativos la participación se mide sobre el valor absoluto', () => {
    const { pulsar, celdas } = montar(
      deValores([
        { nombre: 'Sueldo', valor: 1 },
        { nombre: 'Arriendo', valor: -1 },
        { nombre: 'Nada', valor: 0 },
      ]),
    );

    pulsar();

    expect(celdas().map((fila) => fila[2])).toEqual(['50%', '50%', '0%']);
  });
});
