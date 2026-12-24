import { type Provider } from '@angular/core';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { P } from '@core/modelo';
import type { Investment } from '@core/state';
import { datosDe } from '@testing/datos-de-prueba';
import { pruebaRender } from '@testing/prueba-render';
import { sesionDe } from '@testing/sesion-de-prueba';
import { PortfolioFachada } from './portfolio.fachada';
import { PortfolioTabComponent } from './portfolio-tab';

const inversion = (id: string, sobre: Partial<Investment> = {}): Investment =>
  ({
    id,
    name: `Inversión ${id}`,
    type: 'cdt',
    cost: 1_000_000,
    value: 1_200_000,
    institution: '',
    currency: 'COP',
    units: 0,
    risk: 'Medio',
    liquidity: 'Programada',
    netContributions: 0,
    ...sobre,
  }) as Investment;

async function montar(inversiones: Investment[]) {
  const montado = pruebaRender(PortfolioTabComponent, {
    session: sesionDe().conCapacidad(P.patrimonio.ver),
    data: datosDe({ investments: inversiones }),
    providers: [provideRouter([]) as unknown as Provider],
  });
  montado.cambios();
  await montado.estable();
  montado.cambios();
  return montado.fixture.debugElement.injector.get(PortfolioFachada);
}

type Opcion = {
  series?: { name?: string; type?: string; data: (number | { value: number; name?: string })[] }[];
};

const nombres = (componente: PortfolioFachada) => componente.bloquesDeCostoValor().map((bloque) => bloque.nombre);

describe('Patrimonio, gráficas frente a las inversiones reales', () => {
  it('el costo contra valor ordena de mayor a menor valor y muestra a lo sumo ocho', async () => {
    const inversiones = Array.from({ length: 10 }, (_, i) => inversion(`i${i}`, { value: (i + 1) * 100_000 }));
    const componente = await montar(inversiones);

    const lista = nombres(componente);
    expect(lista).toHaveLength(8);
    expect(lista).toContain('Inversión i9');
    expect(lista).not.toContain('Inversión i0');
  });

  it('el costo contra valor muestra cada inversión en su moneda y a su propia escala', async () => {
    const componente = await montar([
      inversion('cop', { value: 2_000_000 }),
      inversion('usd', { currency: 'USD', cost: 1000, value: 1500 }),
    ]);

    const dolares = componente.bloquesDeCostoValor().find((bloque) => bloque.id === 'usd')!;
    expect(dolares.valor).toBe(componente.dinero(1500, 'USD'));
    expect([dolares.anchoValor, dolares.anchoCosto]).toEqual([100, 67]);
  });

  it('la distribución por tipo suma solo la moneda base y agrupa por tipo', async () => {
    const componente = await montar([
      inversion('a', { type: 'cdt', value: 500_000 }),
      inversion('b', { type: 'CDT', value: 300_000 }),
      inversion('c', { type: 'acciones', value: 200_000 }),
      inversion('usd', { type: 'etf', currency: 'USD', value: 9_999 }),
    ]);

    const serie = (componente.distributionOption() as unknown as Opcion).series?.[0];
    const datos = (serie?.data ?? []) as { name: string; value: number }[];
    expect(datos).toHaveLength(2);
    expect(datos.map((d) => [d.name, d.value])).toEqual(
      expect.arrayContaining([
        [componente.instrumento('acciones', true), 200_000],
        [componente.instrumento('CDT'), 800_000],
      ]),
    );
    expect(componente.distribucionPorTipo()).toHaveLength(2);
    expect(componente.leyendaDelAnillo()).toHaveLength(2);
  });

  it('sin inversiones no hay datos que graficar', async () => {
    const componente = await montar([]);

    expect(componente.hayInversiones()).toBe(false);
    expect(componente.hasInvestments()).toBe(false);
  });
});
