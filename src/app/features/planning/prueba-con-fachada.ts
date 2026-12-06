import { signal } from '@angular/core';
import { pruebaRender, type OpcionesPruebaRender } from '@testing/prueba-render';
import { Pantalla } from '@ui/pantalla';
import { PlanningFachada } from './planning-fachada';
import { PlanningTabComponent } from './planning-tab';

export function pruebaConFachada(opciones: OpcionesPruebaRender = {}) {
  const montado = pruebaRender(PlanningTabComponent, {
    ...opciones,
    providers: [
      ...(opciones.providers ?? []),
      { provide: Pantalla, useValue: { tamano: signal('expandido'), dispositivo: signal('escritorio') } },
    ],
  });
  const fachada = montado.fixture.debugElement.injector.get(PlanningFachada);
  return { ...montado, component: fachada };
}
