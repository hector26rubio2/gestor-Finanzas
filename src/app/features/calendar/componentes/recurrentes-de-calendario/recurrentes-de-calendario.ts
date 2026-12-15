import { Component, inject, input } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { P } from '@core/modelo';
import { EmptyStateComponent } from '@ui/empty-state/empty-state';
import { CalendarFachada } from '../../calendar.fachada';

@Component({
  selector: 'app-recurrentes-de-calendario',
  imports: [HlmButton, EmptyStateComponent],
  host: { class: 'block min-w-0', 'data-slot': 'recurrentes' },
  template: `
    @if (fachada.recurrentesDelPeriodo().length) {
      <h2 class="mt-0 text-base">{{ fachada.i18n.t('calendar.recurring.title') }}</h2>
      <ul
        class="mb-4 grid gap-1"
        data-tour="calendario-recurrentes"
        [attr.aria-label]="fachada.i18n.t('calendar.recurring.title')"
      >
        @for (recurrente of fachada.recurrentesDelPeriodo(); track recurrente.id) {
          <li class="flex items-center justify-between gap-2 border-b border-border py-2 text-xs">
            <span class="grid min-w-0">
              <b class="font-medium break-words">{{ recurrente.name }}</b>
              <small class="text-muted-foreground">{{ fachada.frecuencia(recurrente) }}</small>
              @if (fachada.proximaFechaDe(recurrente.id); as proxima) {
                <small class="text-muted-foreground" data-slot="recurrente-proximo">{{
                  fachada.i18n.t('compromisos.proximo', { date: fachada.fechaCorta(proxima) })
                }}</small>
              }
            </span>
            <span class="flex items-center gap-1">
              <b>{{ fachada.dinero(+recurrente.amount.amount, recurrente.amount.currency) }}</b>
              @if (fachada.can(P.calendario.recurrencias.deshabilitar)) {
                <button
                  data-tour="calendario-eliminar"
                  hlmBtn
                  variant="ghost"
                  size="sm"
                  type="button"
                  class="min-h-11 text-destructive"
                  [attr.aria-label]="fachada.i18n.t('calendar.recurring.deactivateAria', { name: recurrente.name })"
                  (click)="fachada.porEliminar.set(recurrente)"
                >
                  {{ fachada.i18n.t('calendar.recurring.deactivate') }}
                </button>
              }
            </span>
          </li>
        }
      </ul>
    } @else if (conEstadoVacio()) {
      <fin-empty
        class="mb-4"
        data-slot="recurrentes-vacio"
        icon="repeat"
        [title]="fachada.i18n.t('calendar.recurring.empty')"
        detail=""
      />
    } @else {
      <p class="mb-4 text-sm text-muted-foreground">{{ fachada.i18n.t('calendar.recurring.empty') }}</p>
    }
    @if (fachada.recurrentesDesactivados().length) {
      <details class="mb-4" data-tour="calendario-desactivados">
        <summary class="min-h-11 cursor-pointer py-2 text-sm font-medium text-muted-foreground">
          {{ fachada.i18n.t('calendar.recurring.inactiveTitle', { n: fachada.recurrentesDesactivados().length }) }}
        </summary>
        <ul class="grid gap-1" [attr.aria-label]="fachada.i18n.t('calendar.recurring.inactiveAria')">
          @for (recurrente of fachada.recurrentesDesactivados(); track recurrente.id) {
            <li class="flex items-center justify-between gap-2 border-b border-border py-2 text-xs">
              <span class="grid min-w-0">
                <b class="font-medium break-words">{{ recurrente.name }}</b>
                <small class="text-muted-foreground">{{ fachada.frecuencia(recurrente) }}</small>
              </span>
              <span class="flex items-center gap-1">
                <b>{{ fachada.dinero(+recurrente.amount.amount, recurrente.amount.currency) }}</b>
                @if (fachada.can(P.calendario.recurrencias.deshabilitar)) {
                  <button
                    data-tour="calendario-reactivar"
                    hlmBtn
                    variant="ghost"
                    size="sm"
                    type="button"
                    class="min-h-11"
                    [attr.aria-label]="fachada.i18n.t('calendar.recurring.reactivateAria', { name: recurrente.name })"
                    (click)="fachada.reactivarRecurrente(recurrente)"
                  >
                    {{ fachada.i18n.t('calendar.recurring.reactivate') }}
                  </button>
                }
              </span>
            </li>
          }
        </ul>
      </details>
    }
  `,
})
export class RecurrentesDeCalendarioComponent {
  protected readonly fachada = inject(CalendarFachada);
  protected readonly P = P;
  readonly conEstadoVacio = input(false);
}
