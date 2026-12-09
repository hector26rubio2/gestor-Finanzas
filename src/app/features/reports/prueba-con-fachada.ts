import { signal } from '@angular/core';
import { pruebaRender, type OpcionesPruebaRender } from '@testing/prueba-render';
import { Pantalla } from '@ui/pantalla';
import { ReportsFachada } from './reports-fachada';
import { ReportsTabComponent } from './reports-tab';

export function pruebaConFachada(opciones: OpcionesPruebaRender = {}) {
  const montado = pruebaRender(ReportsTabComponent, {
    ...opciones,
    providers: [
      ...(opciones.providers ?? []),
      { provide: Pantalla, useValue: { tamano: signal('expandido'), dispositivo: signal('escritorio') } },
    ],
  });
  const fachada = montado.fixture.debugElement.injector.get(ReportsFachada);
  return { ...montado, component: fachada };
}
