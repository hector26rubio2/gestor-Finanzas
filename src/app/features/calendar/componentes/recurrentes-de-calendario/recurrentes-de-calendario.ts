import { Component, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HlmInput } from '@spartan-ng/helm/input';
import type { ApiRecurrence } from '@core/api';
import { HlmButton } from '@spartan-ng/helm/button';
import { P } from '@core/modelo';
import { EmptyStateComponent } from '@ui/empty-state/empty-state';
import { CalendarFachada } from '../../calendar.fachada';

@Component({
  selector: 'app-recurrentes-de-calendario',
  imports: [HlmButton, HlmInput, FormsModule, EmptyStateComponent],
  host: { class: 'block min-w-0', 'data-slot': 'recurrentes' },
  template: `
    @if (todas() || fachada.recurrences().length > fachada.recurrentesDelPeriodo().length) {
      <button
        hlmBtn
        variant="outline"
        type="button"
        class="mb-2 min-h-11"
        data-slot="gestionar-recurrentes"
        [attr.aria-expanded]="todas()"
        (click)="todas.set(!todas())"
      >
        {{ fachada.i18n.t(todas() ? 'calendar.recurring.thisPeriod' : 'calendar.recurring.manageAll') }}
      </button>
    }
    @if (recurrentesVisibles().length) {
      <h2 class="mt-0 text-base">{{ fachada.i18n.t('calendar.recurring.title') }}</h2>
      <ul
        class="mb-4 grid gap-1"
        data-tour="calendario-recurrentes"
        [attr.aria-label]="fachada.i18n.t('calendar.recurring.title')"
      >
        @for (recurrente of recurrentesVisibles(); track recurrente.id) {
          <li class="flex flex-wrap items-center justify-between gap-2 border-b border-border py-2 text-xs">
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
              @if (fachada.can(P.calendario.recurrencias.crear)) {
                <button
                  hlmBtn
                  variant="ghost"
                  size="sm"
                  type="button"
                  class="min-h-11"
                  (click)="iniciarEdicion(recurrente)"
                  [attr.aria-expanded]="editando()?.id === recurrente.id"
                >
                  {{ fachada.i18n.t('workspace.actions.edit') }}
                </button>
              }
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
            @if (editando()?.id === recurrente.id) {
              <form class="grid w-full gap-2" (ngSubmit)="guardar(recurrente)">
                <p class="text-sm text-muted-foreground">{{ fachada.i18n.t('calendar.recurring.editFuture') }}</p>
                <label class="grid gap-1 text-sm">
                  {{ fachada.i18n.t('form.field.name') }}
                  <input hlmInput name="name" [(ngModel)]="nombre" required maxlength="200" class="min-h-11 w-full" />
                </label>
                <label class="grid gap-1 text-sm">
                  {{ fachada.i18n.t('form.field.amount') }} ({{ recurrente.amount.currency }})
                  <input
                    hlmInput
                    name="amount"
                    [(ngModel)]="importe"
                    required
                    inputmode="decimal"
                    pattern="[0-9]+([.,][0-9]+)?"
                    class="min-h-11 w-full"
                  />
                </label>
                <label class="grid gap-1 text-sm">
                  {{ fachada.i18n.t('reports.builder.end') }}
                  <input
                    hlmInput
                    type="date"
                    name="end"
                    [(ngModel)]="fin"
                    [min]="finMinimo(recurrente)"
                    class="min-h-11 w-full"
                  />
                </label>
                <div class="flex flex-wrap justify-end gap-2">
                  <button
                    hlmBtn
                    type="button"
                    variant="outline"
                    class="min-h-11"
                    [disabled]="guardando()"
                    (click)="editando.set(null)"
                  >
                    {{ fachada.i18n.t('form.actions.cancel') }}
                  </button>
                  <button
                    hlmBtn
                    type="submit"
                    class="min-h-11"
                    [disabled]="
                      guardando() ||
                      !nombre.trim() ||
                      !(+importe.replace(',', '.') > 0) ||
                      (!!fin && fin < finMinimo(recurrente))
                    "
                  >
                    {{ fachada.i18n.t('form.actions.save') }}
                  </button>
                </div>
              </form>
            }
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
            <li class="flex flex-wrap items-center justify-between gap-2 border-b border-border py-2 text-xs">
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
  protected readonly todas = signal(false);
  protected readonly recurrentesVisibles = computed(() =>
    this.todas() ? this.fachada.recurrences() : this.fachada.recurrentesDelPeriodo(),
  );
  protected readonly editando = signal<ApiRecurrence | null>(null);
  protected readonly guardando = signal(false);
  protected nombre = '';
  protected importe = '';
  protected fin = '';
  protected iniciarEdicion(recurrente: ApiRecurrence): void {
    this.nombre = recurrente.name;
    this.importe = recurrente.amount.amount;
    this.fin = recurrente.schedule.end ?? '';
    this.editando.set(recurrente);
  }
  protected finMinimo(recurrente: ApiRecurrence): string {
    return [recurrente.schedule.start, ...recurrente.materializedOccurrences].sort().at(-1)!;
  }
  protected async guardar(recurrente: ApiRecurrence): Promise<void> {
    if (
      this.guardando() ||
      !(+this.importe.replace(',', '.') > 0) ||
      !this.nombre.trim() ||
      (this.fin && this.fin < this.finMinimo(recurrente))
    )
      return;
    this.guardando.set(true);
    try {
      if (
        await this.fachada.editarRecurrente(recurrente, this.nombre.trim(), this.importe.replace(',', '.'), {
          ...recurrente.schedule,
          end: this.fin || null,
        })
      ) {
        this.editando.set(null);
      }
    } finally {
      this.guardando.set(false);
    }
  }
}
