import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { DOCUMENT } from '@angular/common';

export type TamanoDePantalla = 'compacto' | 'medio' | 'amplio' | 'expandido' | 'ultra';

export type Dispositivo = 'movil' | 'tableta' | 'escritorio' | 'ultra';

export const CORTES_DE_PANTALLA = { medio: 600, amplio: 1024, expandido: 1280, ultra: 1920 } as const;

export function esTableta(tamano: TamanoDePantalla): boolean {
  return tamano === 'medio' || tamano === 'amplio';
}

export function esEscritorio(tamano: TamanoDePantalla): boolean {
  return tamano === 'expandido' || tamano === 'ultra';
}

export function dispositivoDe(tamano: TamanoDePantalla): Dispositivo {
  if (tamano === 'compacto') return 'movil';
  if (tamano === 'medio' || tamano === 'amplio') return 'tableta';
  return tamano === 'ultra' ? 'ultra' : 'escritorio';
}

@Injectable({ providedIn: 'root' })
export class Pantalla {
  private readonly _tamano = signal<TamanoDePantalla>('expandido');
  readonly tamano = this._tamano.asReadonly();
  readonly dispositivo = computed(() => dispositivoDe(this._tamano()));

  constructor() {
    const vista = inject(DOCUMENT).defaultView;
    if (typeof vista?.matchMedia !== 'function') return;
    const consultas = [
      CORTES_DE_PANTALLA.medio,
      CORTES_DE_PANTALLA.amplio,
      CORTES_DE_PANTALLA.expandido,
      CORTES_DE_PANTALLA.ultra,
    ].map((corte) => vista.matchMedia(`(min-width: ${corte}px)`));
    const [medio, amplio, expandido, ultra] = consultas;
    const actualizar = () =>
      this._tamano.set(
        ultra.matches
          ? 'ultra'
          : expandido.matches
            ? 'expandido'
            : amplio.matches
              ? 'amplio'
              : medio.matches
                ? 'medio'
                : 'compacto',
      );
    actualizar();
    consultas.forEach((consulta) => consulta.addEventListener('change', actualizar));
    inject(DestroyRef).onDestroy(() =>
      consultas.forEach((consulta) => consulta.removeEventListener('change', actualizar)),
    );
  }
}
