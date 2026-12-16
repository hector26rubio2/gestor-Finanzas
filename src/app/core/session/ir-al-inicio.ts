import { InjectionToken } from '@angular/core';
import { navigation } from '@core/state/store';

export function seccionTrasCambiarOrganizacion(url: string): string | undefined {
  const seccion = url.split(/[?#]/)[0].split('/')[1];
  return navigation.find((entrada) => entrada.path === seccion)?.path;
}

export const IR_AL_INICIO = new InjectionToken<(seccion?: string) => void>('IR_AL_INICIO', {
  providedIn: 'root',
  factory: () => (seccion) => window.location.assign(new URL(seccion ?? '', document.baseURI).href),
});
