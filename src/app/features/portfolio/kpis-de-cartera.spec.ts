import { Provider } from '@angular/core';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { P } from '@core/session';
import { datosDe } from '@testing/datos-de-prueba';
import { pruebaRender } from '@testing/prueba-render';
import { sesionDe } from '@testing/sesion-de-prueba';
import { PortfolioTabComponent } from './portfolio-tab';

describe('indicadores de la cartera', () => {
  function montar() {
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
      providers: [provideRouter([]) as unknown as Provider],
    });
    montado.cambios();
    return montado.fixture.nativeElement as HTMLElement;
  }

  it('el primer indicador dice patrimonio líquido neto, que es lo que valora', () => {
    const textos = Array.from(montar().querySelectorAll('[data-tour="inversiones-kpis"] fin-kpi')).map(
      (kpi) => kpi.textContent ?? '',
    );
    expect(textos[0]).toContain('Patrimonio líquido neto');
    expect(textos[0]).toContain('Disponible menos deudas');
  });

  it('el rendimiento va dentro de la ganancia y no como indicador aparte', () => {
    const kpis = Array.from(montar().querySelectorAll('[data-tour="inversiones-kpis"] fin-kpi'));
    expect(kpis).toHaveLength(3);
    expect(kpis[2].textContent).toContain('Ganancia no realizada');
    expect(kpis[2].textContent).toContain('rendimiento 10.0 %');
  });
});
