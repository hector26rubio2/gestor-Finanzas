import { Component, computed, effect, inject, input, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AppStore } from '@core/state';
import { EjecucionDelPlanApi } from '../../planning/componentes/ejecucion-del-plan.api';

@Component({
  selector: 'fin-pendientes-de-plan-del-calendario',
  imports: [RouterLink],
  host: { class: 'block min-w-0 shrink-0' },
  template: `
    @if (pendientes().length) {
      <details class="border-b border-border px-4 py-2" data-slot="pendientes-del-plan-calendario">
        <summary class="cursor-pointer text-sm font-semibold">
          Acciones de planes sin día asignado ({{ pendientes().length }})
        </summary>
        <ul class="my-2 grid max-h-36 gap-1 overflow-y-auto text-sm">
          @for (accion of pendientes(); track accion.id) {
            <li class="flex flex-wrap justify-between gap-2">
              <span>{{ accion.name }}</span>
              <span class="tabular-nums">{{ dinero(accion.amount, accion.currency) }}</span>
            </li>
          }
        </ul>
        <a class="text-sm underline" routerLink="/planning" [queryParams]="{ seguimiento: 'ejecucion' }"
          >Ver ejecución del plan</a
        >
      </details>
    }
  `,
})
export class PendientesDePlanDelCalendarioComponent {
  readonly mes = input.required<string>();
  private readonly api = inject(EjecucionDelPlanApi);
  private readonly store = inject(AppStore);
  protected readonly pendientes = computed(() =>
    this.api
      .objetivosVisibles()
      .flatMap((tipo) => this.api.acciones()[tipo] ?? [])
      .filter((a) => !a.confirmedAt && a.month.startsWith(this.mes())),
  );
  constructor() {
    effect(() => {
      if (!this.store.organization()) return;
      const objetivos = this.api.objetivosVisibles();
      untracked(() => void Promise.allSettled(objetivos.map((tipo) => this.api.actualizar(tipo))));
    });
  }
  protected dinero(valor: number, moneda: string) {
    return new Intl.NumberFormat('es-CO', { style: 'currency', currency: moneda, currencyDisplay: 'symbol' }).format(
      valor,
    );
  }
}
