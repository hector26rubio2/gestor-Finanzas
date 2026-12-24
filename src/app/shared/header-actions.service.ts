import { DestroyRef, Injectable, TemplateRef, computed, effect, inject, signal } from '@angular/core';
import type { IconName } from '@ui/icon/icon';

export interface OpcionDeCabecera {
  readonly icono: IconName;
  readonly etiqueta: string;
  readonly ejecutar: () => void;
}

export interface AccionDeCabecera {
  readonly icono: IconName;
  readonly etiqueta: string;
  readonly ejecutar: () => void;
  readonly tour?: string;
  readonly presionada?: boolean;
  readonly opciones?: readonly OpcionDeCabecera[];
}

@Injectable({ providedIn: 'root' })
export class HeaderActionsService {
  readonly exportMovements = signal<(() => void) | null>(null);
  readonly importMovements = signal<(() => void) | null>(null);
  readonly readAll = signal<(() => void) | null>(null);
  readonly sinLeer = signal(0);
  readonly puedeMarcarTodas = computed(() => this.readAll() !== null && this.sinLeer() > 0);
  readonly accionMovil = signal<AccionDeCabecera | null>(null);
  readonly accionesDeSeccion = signal<TemplateRef<unknown> | null>(null);
  readonly plantillaDePagina = signal<TemplateRef<unknown> | null>(null);
}

export function ponerAccionDeCabecera(fuente: () => AccionDeCabecera | null): void {
  const servicio = inject(HeaderActionsService);
  let propia: AccionDeCabecera | null = null;
  effect(() => {
    propia = fuente();
    servicio.accionMovil.set(propia);
  });
  inject(DestroyRef).onDestroy(() => {
    if (servicio.accionMovil() === propia) servicio.accionMovil.set(null);
  });
}
