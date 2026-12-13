import { type Provider, signal } from '@angular/core';
import { Pantalla, type TamanoDePantalla, dispositivoDe, orientacionDe } from '@ui/pantalla';

export const pantallaDe = (tamano: TamanoDePantalla, apaisado = false): Provider => ({
  provide: Pantalla,
  useValue: {
    tamano: signal(tamano),
    dispositivo: signal(dispositivoDe(tamano)),
    orientacion: signal(orientacionDe(tamano, apaisado)),
  },
});
