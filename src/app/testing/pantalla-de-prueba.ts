import { type Provider, signal } from '@angular/core';
import { Pantalla, dispositivoDe, orientacionDe, type TamanoDePantalla } from '@ui/pantalla';

export const pantallaDe = (tamano: TamanoDePantalla, apaisado = false): Provider => ({
  provide: Pantalla,
  useValue: {
    tamano: signal(tamano),
    dispositivo: signal(dispositivoDe(tamano)),
    orientacion: signal(orientacionDe(tamano, apaisado)),
  },
});
