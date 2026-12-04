import { InjectionToken } from '@angular/core';

export const IR_AL_INICIO = new InjectionToken<() => void>('IR_AL_INICIO', {
  providedIn: 'root',
  factory: () => () => window.location.assign(document.baseURI),
});
