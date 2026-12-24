import { Provider, signal } from '@angular/core';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { P } from '@core/modelo';
import type { Movement } from '@core/state';
import { todayIso } from '@core/utils/dates';
import { Pantalla, dispositivoDe, orientacionDe, type TamanoDePantalla } from '@ui/pantalla';
import { datosDe } from '@testing/datos-de-prueba';
import { pruebaRender } from '@testing/prueba-render';
import { sesionDe } from '@testing/sesion-de-prueba';
import { TransportFalso } from '@testing/transport-falso';
import { MovementsTabComponent } from '../features/movements/movements-tab';
import { MovementsFachada } from '../features/movements/movements.fachada';

export const movimiento = (id: string, extra: Partial<Movement>): Movement => ({
  id,
  date: '2026-09-02',
  description: `Movimiento ${id}`,
  accountId: 'cuenta-1',
  category: 'Mercado',
  kind: 'expense',
  amount: -1000,
  status: 'confirmed',
  ...extra,
});

export const pantallaSimulada = (tamano: TamanoDePantalla, apaisado = false): Provider => ({
  provide: Pantalla,
  useValue: {
    tamano: signal(tamano),
    dispositivo: signal(dispositivoDe(tamano)),
    orientacion: signal(orientacionDe(tamano, apaisado)),
  },
});

export async function montarMovimientos(
  tamano: TamanoDePantalla,
  movimientos?: Movement[],
  apaisado = false,
  parametros?: Record<string, string>,
) {
  const mesActual = todayIso().slice(0, 7);
  const datos = datosDe({
    movements: movimientos ?? [
      movimiento('uno', { date: `${mesActual}-02` }),
      movimiento('dos', { date: `${mesActual}-02`, category: 'Sueldo', kind: 'income', amount: 5000 }),
      movimiento('tres', { date: `${mesActual}-01`, status: 'pending' }),
    ],
  });
  const montado = pruebaRender(MovementsTabComponent, {
    session: sesionDe().conCapacidad(P.movimientos.ver).conCapacidad(P.movimientos.exportar),
    data: datos,
    providers: [
      provideRouter([{ path: '**', children: [] }]) as unknown as Provider,
      pantallaSimulada(tamano, apaisado),
      ...(parametros
        ? [
            {
              provide: ActivatedRoute,
              useValue: {
                snapshot: { queryParamMap: convertToParamMap(parametros) },
                queryParamMap: of(convertToParamMap(parametros)),
              },
            },
          ]
        : []),
    ],
    transport: new TransportFalso().responder(/^POST \/api\/v1\/movements\/search/, {
      body: { items: [], hasNext: false, size: 25, total: 3 },
    }),
  });
  montado.cambios();
  await montado.estable();
  datos.aplicarEn(montado.store);
  montado.cambios();
  await montado.estable();
  montado.cambios();
  const fachada = montado.fixture.debugElement.injector.get(MovementsFachada);
  return { ...montado, fachada, raiz: montado.fixture.nativeElement as HTMLElement };
}
