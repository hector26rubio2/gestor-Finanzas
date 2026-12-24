import { type Provider, signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import { P } from '@core/modelo';
import type { Account, Movement } from '@core/state';
import { todayIso } from '@core/utils/dates';
import { datosDe } from '@testing/datos-de-prueba';
import { pruebaRender } from '@testing/prueba-render';
import { sesionDe } from '@testing/sesion-de-prueba';
import { Pantalla } from '@ui/pantalla';
import { AccountsFachada, partirEtiqueta } from './accounts.fachada';
import { AccountsTabComponent } from './accounts-tab';

const cuenta = (id: string, type: Account['type'], opening: number): Account => ({
  id,
  name: `Cuenta ${id}`,
  type,
  currency: 'COP',
  openingBalance: opening,
});

const gasto = (id: string, accountId: string, category: string, amount: number, date: string): Movement => ({
  id,
  date,
  description: id,
  accountId,
  category,
  kind: 'expense',
  amount: -amount,
  status: 'confirmed',
});

function montar(
  cuentas: Account[],
  movimientos: (hoy: string) => Movement[] = () => [],
  dispositivo: 'movil' | 'escritorio' = 'escritorio',
) {
  const montado = pruebaRender(AccountsTabComponent, {
    session: sesionDe().conCapacidad(P.cuentas.ver, P.movimientos.ver),
    data: datosDe({ accounts: cuentas, movements: movimientos(todayIso()) }),
    providers: [
      provideRouter([]) as unknown as Provider,
      {
        provide: Pantalla,
        useValue: {
          tamano: signal(dispositivo === 'movil' ? 'compacto' : 'expandido'),
          dispositivo: signal(dispositivo),
          orientacion: signal('vertical'),
        },
      },
    ],
  });
  montado.cambios();
  return { ...montado, component: montado.fixture.debugElement.injector.get(AccountsFachada) };
}

const series = (opcion: unknown) => (opcion as { series: { type: string; data: unknown[] }[] }).series;

describe('Cuentas, gráfica de saldos', () => {
  it('no incluye tarjetas, ordena de mayor a menor saldo y muestra a lo sumo ocho', () => {
    const cuentas = [
      ...Array.from({ length: 10 }, (_, indice) => cuenta(`c${indice}`, 'savings', (indice + 1) * 1000)),
      cuenta('visa', 'credit', 0),
    ];
    const { component } = montar(cuentas);

    const opcion = component.balancesOption() as {
      xAxis?: { data?: string[] };
      yAxis?: { data?: string[] };
    };
    const nombres = opcion.xAxis?.data ?? opcion.yAxis?.data ?? [];
    expect(nombres).toHaveLength(8);
    expect(nombres).not.toContain('Cuenta visa');
    expect(nombres).toContain('Cuenta c9');
    expect(nombres).not.toContain('Cuenta c0');
  });

  it('en móvil son barras horizontales con el nombre en el eje Y y 4 marcas en el X', () => {
    const { component } = montar(
      [cuenta('a', 'savings', 3000), cuenta('b', 'cash', 2000), cuenta('c', 'wallet', 1000)],
      () => [],
      'movil',
    );
    const opcion = component.balancesOption() as {
      xAxis: { type: string; splitNumber: number; axisLabel: { formatter: (valor: number) => string } };
      yAxis: { type: string; data: string[] };
    };
    expect(opcion.yAxis.type).toBe('category');
    expect(opcion.yAxis.data).toEqual(['Cuenta a', 'Cuenta b', 'Cuenta c']);
    expect(opcion.xAxis.type).toBe('value');
    expect(opcion.xAxis.splitNumber).toBe(4);
    expect(opcion.xAxis).toMatchObject({ min: 0, max: 3000, interval: 1000 });
    expect(opcion.xAxis.axisLabel.formatter(2000)).toContain('$');
  });

  it('en escritorio con pocas cuentas siguen las columnas verticales', () => {
    const { component } = montar([cuenta('a', 'savings', 3000), cuenta('b', 'cash', 2000)]);
    const opcion = component.balancesOption() as { xAxis: { type: string } };
    expect(opcion.xAxis.type).toBe('category');
  });

  it('con solo tarjetas no hay datos de saldo', () => {
    const { component } = montar([cuenta('visa', 'credit', 0)]);

    expect(component.cuentasConDatos()).toBe(false);
  });
});

describe('Cuentas, flujo de gasto', () => {
  it('sin gastos recientes dice que no hay datos', () => {
    const { component } = montar([cuenta('a', 'savings', 1000)]);

    expect(component.flujoConDatos()).toBe(false);
  });

  it('con gastos del último mes dibuja un sankey de cuenta a categoría', () => {
    const { component } = montar([cuenta('a', 'savings', 500000), cuenta('b', 'cash', 100000)], (hoy) => [
      gasto('g1', 'a', 'Mercado', 80000, hoy),
      gasto('g2', 'a', 'Transporte', 20000, hoy),
      gasto('g3', 'b', 'Mercado', 10000, hoy),
    ]);

    expect(component.flujoConDatos()).toBe(true);
    const sankey = series(component.flujoOption()).find((serie) => serie.type === 'sankey') as
      { links: { source: string; target: string; value: number }[] } | undefined;
    expect(sankey).toBeDefined();
    const valores = sankey!.links.map((enlace) => enlace.value).sort((a, b) => a - b);
    expect(valores).toEqual([10000, 20000, 80000]);
  });

  it('la tabla alternativa muestra los mismos datos que la gráfica', async () => {
    const { fixture, cambios, estable } = montar([cuenta('a', 'savings', 500000)], (hoy) => [
      gasto('g1', 'a', 'Mercado', 80000, hoy),
      gasto('g2', 'a', 'Transporte', 20000, hoy),
    ]);
    const raiz = fixture.nativeElement as HTMLElement;
    const tabFlujo = () => raiz.querySelectorAll<HTMLButtonElement>('[data-slot=graficas] fin-segmented button')[1];
    await vi.waitFor(async () => {
      await estable();
      cambios();
      expect(tabFlujo()).toBeDefined();
    }, 4000);
    tabFlujo().click();
    cambios();
    const botonDeTabla = () =>
      [...raiz.querySelectorAll('button')].find((b) => b.textContent!.trim() === 'Ver como tabla');
    await vi.waitFor(async () => {
      await estable();
      cambios();
      expect(botonDeTabla()).toBeDefined();
    });
    const boton = botonDeTabla()!;

    boton.click();
    cambios();

    const tabla = raiz.querySelector('fin-chart table')!;
    expect(tabla.querySelector('caption')!.textContent).toContain('¿En qué se va la plata?');
    const filas = [...tabla.querySelectorAll('tbody tr')].map((fila) => fila.textContent);
    expect(filas).toHaveLength(2);
    expect(filas[0]).toMatch(/Cuenta a\s*Mercado\s*\$\s80\.000.*80\s?%/);
    expect(filas[1]).toMatch(/Cuenta a\s*Transporte\s*\$\s20\.000.*20\s?%/);
  });

  it('la vista de deuda no mezcla el gasto de las cuentas', () => {
    const { component } = montar([cuenta('a', 'savings', 500000)], (hoy) => [gasto('g1', 'a', 'Mercado', 80000, hoy)]);

    component.elegirVistaDeFlujo('debt');

    expect(component.vistaDeFlujo()).toBe('debt');
    expect(component.flujoConDatos()).toBe(false);
  });
});

const SALTO = String.fromCharCode(10);

describe('etiquetas del gráfico de saldos', () => {
  it('deja intactos los nombres cortos', () => {
    expect(partirEtiqueta('Ahorros')).toBe('Ahorros');
  });

  it('parte los nombres largos en dos líneas en vez de cortarlos', () => {
    expect(partirEtiqueta('Ahorros de prueba')).toBe(['Ahorros de', 'prueba'].join(SALTO));
  });

  it('solo abrevia la segunda línea si aun así no cabe', () => {
    const partida = partirEtiqueta('Cuenta de ahorros programados para vacaciones');
    const lineas = partida.split(SALTO);
    expect(lineas).toHaveLength(2);
    expect(lineas[0]).toBe('Cuenta de');
    expect(lineas[1].length).toBeLessThanOrEqual(14);
    expect(lineas[1].endsWith('…')).toBe(true);
  });

  it('corta una palabra única más larga que la línea', () => {
    expect(partirEtiqueta('Superlongacuentadeahorros')).toBe(['Superlongacuen', 'tadeahorros'].join(SALTO));
  });
});
