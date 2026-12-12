import { computed, inject } from '@angular/core';
import { I18nService } from '@core/i18n';
import { AppStore } from '@core/state';
import { Pantalla } from '@ui/pantalla';
import { SimuladorDePlanificacion } from '@features/planning/simulador';

export abstract class ParteDelPlan {
  readonly i18n = inject(I18nService);
  readonly sim = inject(SimuladorDePlanificacion);
  private readonly store = inject(AppStore);
  private readonly pantalla = inject(Pantalla);
  readonly movil = computed(() => this.pantalla.dispositivo() === 'movil');

  money(valor: number): string {
    return this.store.money(valor);
  }

  numero(valor: unknown): number {
    const convertido = Number(valor);
    return Number.isFinite(convertido) ? Math.max(0, convertido) : 0;
  }
}
