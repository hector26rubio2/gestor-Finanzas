import { type Provider, signal } from '@angular/core';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { of, Subject, throwError, type Observable } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { FinanceApiClient, type MovementQuery } from '@core/api';
import { P } from '@core/modelo';
import type { Account, Movement } from '@core/state';
import { todayIso } from '@core/utils/dates';
import { datosDe } from '@testing/datos-de-prueba';
import { pruebaRender } from '@testing/prueba-render';
import { sesionDe } from '@testing/sesion-de-prueba';
import { Pantalla } from '@ui/pantalla';
import { AccountsTabComponent } from './accounts-tab';
import { CuentasDetalleComponent } from './componentes/cuentas-detalle/cuentas-detalle';

const CUENTAS: Account[] = [
  { id: 'a', name: 'Ahorros Uno', type: 'savings', currency: 'COP', openingBalance: 500000 },
  { id: 'b', name: 'Efectivo', type: 'cash', currency: 'COP', openingBalance: 80000 },
];

const delServidor = (id: string, date: string) => ({
  id,
  date,
  kind: 2,
  effect: 2,
  flow: 2,
  status: 2,
  description: id,
  amount: { base: { amount: '1000', currency: 'COP' }, original: { amount: '1000', currency: 'COP' }, rate: '1' },
  links: { account: 'a' },
  linkNames: {},
});

const pagina = (items: unknown[], hasNext = false) => ({
  items,
  total: null,
  hasNext,
  nextCursor: hasNext ? 'siguiente' : null,
});

async function montar(historial: (consulta: MovementQuery, cuenta: string) => Observable<unknown>) {
  const enPantalla: Movement[] = [
    {
      id: 'visible',
      date: todayIso(),
      description: 'Visible',
      accountId: 'a',
      category: 'Mercado',
      kind: 'expense',
      amount: -30000,
      status: 'confirmed',
    },
  ];
  const montado = pruebaRender(AccountsTabComponent, {
    session: sesionDe().conCapacidad(P.cuentas.ver, P.movimientos.ver),
    data: datosDe({ accounts: CUENTAS, movements: enPantalla }),
    providers: [
      provideRouter([]) as unknown as Provider,
      {
        provide: Pantalla,
        useValue: { tamano: signal('expandido'), dispositivo: signal('escritorio'), orientacion: signal('vertical') },
      },
    ],
  });
  const api = montado.fixture.debugElement.injector.get(FinanceApiClient);
  vi.spyOn(api, 'movements').mockImplementation(((consulta: MovementQuery) => {
    const cuentas = consulta.filter?.['accounts'] as string[] | undefined;
    const esHistorial = cuentas && Object.keys(consulta.filter!).length === 1 && consulta.pageSize === 100;
    return esHistorial ? historial(consulta, cuentas[0]) : of(pagina([]));
  }) as never);
  async function asentar() {
    montado.cambios();
    await montado.estable();
    await new Promise((resolve) => setTimeout(resolve));
    montado.cambios();
  }
  await asentar();
  await asentar();
  const raiz = montado.fixture.nativeElement as HTMLElement;
  const grafica = () => raiz.querySelector('[data-slot="grafica-de-saldo"]')!;
  const opcion = () =>
    (
      montado.fixture.debugElement.query(By.directive(CuentasDetalleComponent)).componentInstance as unknown as {
        opcion(): { series: { data: unknown[] }[] } | null;
      }
    ).opcion();
  return { ...montado, asentar, grafica, opcion };
}

describe('Cuentas, gráfica de saldo de la cuenta elegida', () => {
  it('usa todas las páginas del servidor y no la página visible', async () => {
    const { opcion } = await montar((consulta) =>
      of(
        consulta.page === 1
          ? pagina([delServidor('1', '2026-10-01')], true)
          : pagina([delServidor('2', '2026-10-02'), delServidor('3', '2026-10-03')]),
      ),
    );

    expect(opcion()?.series[0].data).toHaveLength(3);
  });

  it.each([
    ['falla', () => throwError(() => new Error('caída'))],
    ['queda incompleta', () => of(pagina([delServidor('1', '2026-10-01')], true))],
  ])('si la lectura %s no dibuja la serie y avisa', async (_caso, respuesta) => {
    const { opcion, grafica } = await montar(respuesta);

    expect(opcion()).toBeNull();
    expect(grafica().textContent).toContain('No se pudo revisar todo el historial');
    expect(grafica().querySelector('button')?.textContent).toContain('Reintentar');
  });

  it('cambiar de cuenta no muestra la serie anterior', async () => {
    const { opcion, grafica, store, asentar } = await montar((_consulta, cuenta) =>
      cuenta === 'a'
        ? of(pagina([delServidor('1', '2026-10-01'), delServidor('2', '2026-10-02')]))
        : new Subject<unknown>(),
    );
    expect(opcion()).not.toBeNull();

    store.accountFilter.set('b');
    await asentar();

    expect(opcion()).toBeNull();
    expect(grafica().textContent).toContain('Cargando movimientos');
  });
});
