import { Provider } from '@angular/core';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { P } from '@core/modelo';
import type { TamanoDePantalla } from '@ui/pantalla';
import { datosDe } from '@testing/datos-de-prueba';
import { pantallaDe } from '@testing/pantalla-de-prueba';
import { pruebaRender } from '@testing/prueba-render';
import { sesionDe } from '@testing/sesion-de-prueba';
import { PortfolioTabComponent } from './portfolio-tab';

describe('Patrimonio, distribución por instrumento sin repetir', () => {
  async function montar(tamano: TamanoDePantalla) {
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
      providers: [provideRouter([]) as unknown as Provider, pantallaDe(tamano)],
    });
    montado.cambios();
    await montado.estable();
    montado.cambios();
    return { raiz: montado.fixture.nativeElement as HTMLElement, cambios: montado.cambios };
  }

  it.each<TamanoDePantalla>(['compacto', 'medio', 'expandido', 'ultra'])(
    'en %s hay una sola gráfica de distribución y sigue el costo contra valor',
    async (tamano) => {
      const { raiz, cambios } = await montar(tamano);
      const dona = [...raiz.querySelectorAll('[data-slot="distribucion"]')];
      expect(dona).toHaveLength(1);
      expect(dona[0].textContent).toContain('Distribución por instrumento');
      expect(dona[0].querySelectorAll('fin-chart')).toHaveLength(1);
      if (tamano === 'medio') {
        expect(raiz.querySelector('[data-slot="costo-valor"]')).toBeNull();
        const tabs = raiz.querySelectorAll<HTMLButtonElement>('[data-slot="selector-grafica-de-cartera"] [role="tab"]');
        expect(tabs).toHaveLength(3);
        tabs[1].click();
        cambios();
        expect(raiz.querySelector('[data-slot="distribucion"]')).toBeNull();
      }
      if (tamano === 'compacto') {
        const tabs = raiz.querySelectorAll<HTMLButtonElement>(
          '[data-slot="selector-grafica-movil-cartera"] [role="tab"]',
        );
        expect(tabs).toHaveLength(3);
        tabs[1].click();
        cambios();
        expect(raiz.querySelector('[data-slot="distribucion"]')).toBeNull();
      }
      const costoValor = [...raiz.querySelectorAll('[data-slot="costo-valor"]')].map(
        (tarjeta) => tarjeta.textContent ?? '',
      );
      expect(costoValor.filter((texto) => texto.includes('Costo contra valor actual'))).toHaveLength(1);
    },
  );
});
