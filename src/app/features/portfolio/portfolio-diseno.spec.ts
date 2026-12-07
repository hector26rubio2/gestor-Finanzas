import { Provider } from '@angular/core';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { P } from '@core/session';
import { datosDe } from '@testing/datos-de-prueba';
import { pruebaRender } from '@testing/prueba-render';
import { sesionDe } from '@testing/sesion-de-prueba';
import { PortfolioTabComponent } from './portfolio-tab';

function montar(): HTMLElement {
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

describe('diseño de patrimonio', () => {
  it('solo hay un bloque tinta: el patrimonio líquido neto es una tarjeta normal', () => {
    const raiz = montar();
    expect(raiz.querySelectorAll('.portfolio-hero')).toHaveLength(0);
    expect(raiz.querySelectorAll('fin-tarjeta-destacada')).toHaveLength(1);
  });

  it('la lista de inversiones separa filas con divide-y dentro de una tarjeta', () => {
    const raiz = montar();
    const lista = raiz.querySelector('.portfolio-investments ul');
    expect(lista?.classList).toContain('divide-y');
    expect(raiz.querySelectorAll('.portfolio-investments li')).toHaveLength(1);
  });
});
