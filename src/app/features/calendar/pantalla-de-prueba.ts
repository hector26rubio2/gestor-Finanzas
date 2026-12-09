import { type Provider, signal } from '@angular/core';
import { Pantalla, type TamanoDePantalla, dispositivoDe } from '@ui/pantalla';

export const pantallaDe = (tamano: TamanoDePantalla): Provider => ({
  provide: Pantalla,
  useValue: { tamano: signal(tamano), dispositivo: signal(dispositivoDe(tamano)) },
});
