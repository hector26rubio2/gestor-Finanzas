import { signal, type Provider } from '@angular/core';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { P } from '@core/modelo';
import { RemoteBootstrap } from '@core/session/remote-bootstrap';
import { datosDe } from '@testing/datos-de-prueba';
import { pruebaRender } from '@testing/prueba-render';
import { pantallaDe } from '@testing/pantalla-de-prueba';
import { sesionDe } from '@testing/sesion-de-prueba';
import { PortfolioTabComponent } from './portfolio-tab';

async function montar(): Promise<HTMLElement> {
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
    providers: [provideRouter([]) as unknown as Provider, pantallaDe('compacto')],
  });
  montado.cambios();
  await montado.estable();
  montado.cambios();
  return montado.fixture.nativeElement as HTMLElement;
}

describe('diseño de patrimonio', () => {
  it('solo hay un bloque tinta: el patrimonio líquido neto es una tarjeta normal', async () => {
    const raiz = await montar();
    expect(raiz.querySelectorAll('.portfolio-hero')).toHaveLength(0);
    expect(raiz.querySelectorAll('fin-tarjeta-destacada')).toHaveLength(1);
  });

  it('la lista de inversiones separa filas con divide-y dentro de una tarjeta', async () => {
    const raiz = await montar();
    const lista = raiz.querySelector('[data-slot="lista-de-inversiones"] ul');
    expect(lista?.classList).toContain('divide-y');
    expect(raiz.querySelectorAll('[data-slot="lista-de-inversiones"] li')).toHaveLength(1);
  });

  it('el bloque de inversiones es una tarjeta con sombra, fondo y radio propios', async () => {
    const tarjeta = (await montar()).querySelector('[data-slot="lista-de-inversiones"] ul');
    expect(tarjeta?.classList).toContain('bg-card');
    expect(tarjeta?.classList).toContain('shadow-card');
    expect(tarjeta?.classList).toContain('rounded-card');
  });

  it('el patrimonio neto se estira para no dejar hueco bajo el hero', async () => {
    const hero = (await montar()).querySelector('fin-tarjeta-destacada');
    expect(hero?.classList).toContain('flex');
    expect(hero?.classList).toContain('justify-center');
  });

  it.each([true, false])('guía de primera inversión: permiso de creación %s', (puedeCrear) => {
    const confirmada = signal(false);
    const fallida = signal(false);
    const montado = pruebaRender(PortfolioTabComponent, {
      session: sesionDe().conCapacidad(P.patrimonio.ver, ...(puedeCrear ? [P.patrimonio.inversiones.crear] : [])),
      data: datosDe(),
      providers: [
        pantallaDe('compacto'),
        {
          provide: RemoteBootstrap,
          useValue: { cargaConfirmada: confirmada, falloDeCarga: fallida, cargando: () => false },
        },
      ],
    });
    const accion = () =>
      montado.fixture.nativeElement.querySelector(
        '[data-slot="patrimonio-primera-inversion"] button',
      ) as HTMLButtonElement | null;

    montado.cambios();
    expect(accion()).toBeNull();

    fallida.set(true);
    montado.cambios();
    expect(accion()).toBeNull();

    fallida.set(false);
    confirmada.set(true);
    montado.cambios();
    if (puedeCrear) {
      expect(accion()).not.toBeNull();
      accion()?.click();
      expect(montado.store.form()).toEqual({ kind: 'investment' });
    } else {
      expect(accion()).toBeNull();
    }
  });
});
