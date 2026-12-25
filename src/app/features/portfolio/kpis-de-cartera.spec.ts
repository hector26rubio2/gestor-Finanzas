import { Provider } from '@angular/core';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { P } from '@core/modelo';
import { datosDe } from '@testing/datos-de-prueba';
import { pruebaRender } from '@testing/prueba-render';
import { sesionDe } from '@testing/sesion-de-prueba';
import { pantallaDe } from '@testing/pantalla-de-prueba';
import { TransportFalso } from '@testing/transport-falso';
import { PortfolioTabComponent } from './portfolio-tab';

describe('indicadores de la cartera', () => {
  async function montar() {
    const montado = pruebaRender(PortfolioTabComponent, {
      session: sesionDe().conCapacidad(P.planificacion.inversiones.ver),
      data: datosDe({
        investments: [
          {
            id: 'inv-1',
            name: 'CDT',
            type: 'CDT',
            value: 1_100_000,
            cost: 1_000_000,
            currency: 'COP',
            netContributions: 1_000_000,
            sinValoracion: false,
          },
        ],
      }),
      providers: [provideRouter([]) as unknown as Provider, pantallaDe('expandido')],
    });
    montado.cambios();
    await montado.estable();
    montado.cambios();
    return montado.fixture.nativeElement as HTMLElement;
  }

  it('los dos primeros indicadores separan el patrimonio neto del líquido', async () => {
    const textos = Array.from(
      (await montar()).querySelectorAll('[data-tour="inversiones-kpis"] [data-slot="cifra"]'),
    ).map((kpi) => kpi.textContent ?? '');
    expect(textos[0]).toContain('Patrimonio neto');
    expect(textos[1]).toContain('Patrimonio líquido neto');
    expect(textos[1]).toContain('Disponible menos deudas');
  });

  it('el patrimonio neto resta los préstamos por pagar y suma lo que me deben', async () => {
    const obligacion = (direction: number, amount: string) => ({
      id: `o${direction}`,
      direction,
      currency: 'COP',
      totalOutstanding: { amount, currency: 'COP' },
    });
    const montado = pruebaRender(PortfolioTabComponent, {
      session: sesionDe().conCapacidad(P.planificacion.inversiones.ver, P.personas.obligaciones.listar),
      data: datosDe({
        accounts: [{ id: 'a', name: 'Ahorros', type: 'savings', currency: 'COP', openingBalance: 1_000_000 }],
      }),
      providers: [provideRouter([]) as unknown as Provider, pantallaDe('expandido')],
      transport: new TransportFalso().responder('GET /api/v1/obligations', {
        body: [obligacion(2, '700000'), obligacion(1, '200000')],
      }),
    });
    montado.store.organization.set({ id: 'o1', name: 'Personal' });
    montado.store.remoteState.set('ready');
    for (let i = 0; i < 3; i++) {
      montado.cambios();
      await montado.estable();
    }
    montado.cambios();
    const cifras = montado.fixture.nativeElement.querySelectorAll('[data-tour="inversiones-kpis"] [data-slot="cifra"]');

    expect(cifras[0].textContent).toMatch(/500[.,]000/);
    expect(cifras[1].textContent).toMatch(/300[.,]000/);
  });

  it('el rendimiento va dentro de la ganancia y no como indicador aparte', async () => {
    const kpis = Array.from((await montar()).querySelectorAll('[data-tour="inversiones-kpis"] [data-slot="cifra"]'));
    expect(kpis).toHaveLength(4);
    expect(kpis[3].textContent).toContain('Ganancia no realizada');
    expect(kpis[3].textContent).toContain('rendimiento 10 %');
  });
});
