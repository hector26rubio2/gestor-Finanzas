import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { DOCUMENT } from '@angular/common';

export type TamanoDePantalla = 'compacto' | 'medio' | 'amplio' | 'expandido' | 'ultra';

export type Dispositivo = 'movil' | 'tableta' | 'escritorio' | 'ultra';

export const CORTES_DE_PANTALLA = { medio: 600, amplio: 1024, expandido: 1280, ultra: 2560 } as const;

export function esTableta(tamano: TamanoDePantalla): boolean {
  return tamano === 'medio' || tamano === 'amplio';
}

export function esEscritorio(tamano: TamanoDePantalla): boolean {
  return tamano === 'expandido' || tamano === 'ultra';
}

export type Orientacion = 'horizontal' | 'vertical';

export function orientacionDe(tamano: TamanoDePantalla, apaisado: boolean): Orientacion {
  return apaisado || tamano === 'amplio' || esEscritorio(tamano) ? 'horizontal' : 'vertical';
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
  private readonly _apaisado = signal(false);
  readonly dispositivo = computed(() => dispositivoDe(this._tamano()));
  readonly orientacion = computed(() => orientacionDe(this._tamano(), this._apaisado()));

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
    const apaisado = vista.matchMedia('(orientation: landscape)');
    const panoramica = vista.matchMedia('(min-aspect-ratio: 2/1)');
    const tactil = vista.matchMedia('(pointer: coarse)');
    consultas.push(apaisado, panoramica, tactil);
    const actualizar = () => {
      this._apaisado.set(apaisado.matches);
      this._tamano.set(
        amplio.matches && (tactil.matches || !expandido.matches)
          ? 'amplio'
          : ultra.matches && panoramica.matches
            ? 'ultra'
            : expandido.matches
              ? 'expandido'
              : medio.matches
                ? 'medio'
                : 'compacto',
      );
    };
    actualizar();
    consultas.forEach((consulta) => consulta.addEventListener('change', actualizar));
    inject(DestroyRef).onDestroy(() =>
      consultas.forEach((consulta) => consulta.removeEventListener('change', actualizar)),
    );
  }
}
