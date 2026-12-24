import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { ApiRecurrence } from '@core/api';
import { HlmInput } from '@spartan-ng/helm/input';
import { HlmButton } from '@spartan-ng/helm/button';
import { P } from '@core/modelo';
import { ChipEstadoComponent } from '@ui/chips';
import { EmptyStateComponent } from '@ui/empty-state/empty-state';
import { IconComponent } from '@ui/icon/icon';
import { CalendarFachada } from '../../calendar.fachada';

@Component({
  selector: 'app-recurrentes-de-calendario',
  imports: [ChipEstadoComponent, EmptyStateComponent, FormsModule, HlmButton, HlmInput, IconComponent],
  host: { class: '@container grid min-w-0 content-start gap-3.5', 'data-slot': 'recurrentes' },
  template: `
    <header class="flex items-center gap-3">
      <button
        hlmBtn
        variant="outline"
        size="icon"
        type="button"
        class="size-11 rounded-full bg-card"
        data-slot="cerrar-recurrentes"
        [attr.aria-label]="fachada.i18n.t('calendar.recurring.back')"
        (click)="fachada.viendoRecurrentes.set(false)"
      >
        <fin-icon name="previous" />
      </button>
      <h2 class="min-w-0 flex-1 font-display text-lg font-bold">{{ fachada.i18n.t('calendar.recurring.title') }}</h2>
      <fin-chip-estado tono="exito">{{
        fachada.i18n.t('calendar.recurring.active', { n: fachada.recurrences().length })
      }}</fin-chip-estado>
    </header>
    <div class="grid min-w-0 items-start gap-3.5 @min-[44rem]:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <section class="min-w-0 rounded-card bg-card p-4 shadow-card">
        @if (fachada.recurrences().length) {
          <h3 class="mb-2 text-base font-bold">{{ fachada.i18n.t('calendar.recurring.series') }}</h3>
          <ul
            class="m-0 grid list-none gap-1 p-0"
            data-slot="series-recurrentes"
            [attr.aria-label]="fachada.i18n.t('calendar.recurring.title')"
          >
            @for (recurrente of fachada.recurrences(); track recurrente.id) {
              @let importe = fachada.importeDeRecurrente(recurrente);
              <li>
                <button
                  type="button"
                  data-slot="serie-recurrente"
                  class="flex min-h-14 w-full items-center gap-3 rounded-xl px-2 py-2 text-start hover:bg-accent/60 focus-visible:outline-2 focus-visible:outline-ring"
                  [class.bg-accent]="recurrente.id === elegido()?.id"
                  [attr.aria-pressed]="recurrente.id === elegido()?.id"
                  (click)="idElegido.set(recurrente.id)"
                >
                  <span
                    class="grid size-9 shrink-0 place-items-center rounded-xl bg-accent text-primary"
                    aria-hidden="true"
                    ><fin-icon name="repeat" class="[--icon-size:18px]"
                  /></span>
                  <span class="grid min-w-0 flex-1">
                    <b class="text-sm font-semibold wrap-anywhere">{{ recurrente.name }}</b>
                    <small class="text-muted-foreground">{{ fachada.frecuencia(recurrente) }}</small>
                    @if (fachada.proximaFechaDe(recurrente.id); as proxima) {
                      <small class="text-muted-foreground" data-slot="recurrente-proximo">{{
                        fachada.i18n.t('compromisos.proximo', { date: fachada.fechaCorta(proxima) })
                      }}</small>
                    }
                  </span>
                  <b class="shrink-0 text-sm tabular-nums" [class]="importe.clase">{{ importe.valor }}</b>
                </button>
              </li>
            }
          </ul>
        } @else {
          <fin-empty
            data-slot="recurrentes-vacio"
            icon="repeat"
            [title]="fachada.i18n.t('calendar.recurring.none')"
            detail=""
          />
        }
        @if (fachada.recurrentesDesactivados().length) {
          <details class="mt-2" data-tour="calendario-desactivados">
            <summary class="min-h-11 cursor-pointer py-2.5 text-sm font-medium text-muted-foreground">
              {{ fachada.i18n.t('calendar.recurring.inactiveTitle', { n: fachada.recurrentesDesactivados().length }) }}
            </summary>
            <ul
              class="m-0 grid list-none divide-y divide-border p-0"
              [attr.aria-label]="fachada.i18n.t('calendar.recurring.inactiveAria')"
            >
              @for (recurrente of fachada.recurrentesDesactivados(); track recurrente.id) {
                <li class="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                  <span class="grid min-w-0">
                    <b class="font-semibold wrap-anywhere">{{ recurrente.name }}</b>
                    <small class="text-muted-foreground">{{ fachada.frecuencia(recurrente) }}</small>
                  </span>
                  <span class="flex items-center gap-1">
                    <b class="tabular-nums">{{
                      fachada.dinero(+recurrente.amount.amount, recurrente.amount.currency)
                    }}</b>
                    @if (fachada.can(P.calendario.recurrencias.deshabilitar)) {
                      <button
                        data-tour="calendario-reactivar"
                        hlmBtn
                        variant="ghost"
                        type="button"
                        class="min-h-11 text-primary"
                        [attr.aria-label]="
                          fachada.i18n.t('calendar.recurring.reactivateAria', { name: recurrente.name })
                        "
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
      </section>
      @if (elegido(); as serie) {
        @let importe = fachada.importeDeRecurrente(serie);
        <section class="min-w-0 rounded-card bg-card p-4 shadow-card" data-slot="ficha-recurrente">
          <div class="flex items-start justify-between gap-3">
            <h3 class="min-w-0 text-lg font-bold wrap-anywhere">{{ serie.name }}</h3>
            <fin-chip-estado tono="exito">{{ fachada.i18n.t('calendar.recurring.activeOne') }}</fin-chip-estado>
          </div>
          <b class="mt-2 block text-2xl tabular-nums" [class]="importe.clase">{{ importe.valor }}</b>
          <dl class="my-3 grid divide-y divide-border text-sm">
            @for (dato of datos(); track dato.etiqueta) {
              <div class="flex justify-between gap-3 py-3">
                <dt class="text-muted-foreground">{{ dato.etiqueta }}</dt>
                <dd class="text-end font-semibold wrap-anywhere">{{ dato.valor }}</dd>
              </div>
            }
          </dl>
          @if (fachada.fechasProyectadasDe(serie.id); as fechas) {
            @if (fechas.length) {
              <h4 class="mb-1 text-sm font-bold">{{ fachada.i18n.t('calendar.recurring.nextDates') }}</h4>
              <ul class="m-0 grid list-none p-0 text-sm">
                @for (fecha of fechas; track fecha) {
                  <li class="flex items-center gap-2 py-1.5">
                    <fin-icon name="calendar" class="text-muted-foreground [--icon-size:16px]" />
                    <span class="flex-1 text-muted-foreground">{{ fachada.fechaCorta(fecha) }}</span>
                    <b class="tabular-nums" [class]="importe.clase">{{ importe.valor }}</b>
                  </li>
                }
              </ul>
            }
          }
          @if (fachada.can(P.calendario.recurrencias.crear)) {
            @if (editando()?.id === serie.id) {
              <form class="mt-3 grid gap-3" data-slot="editar-recurrente" (ngSubmit)="guardar(serie)">
                <p class="text-sm text-muted-foreground">{{ fachada.i18n.t('calendar.recurring.editFuture') }}</p>
                <label class="grid gap-1 text-sm">
                  {{ fachada.i18n.t('form.field.name') }}
                  <input hlmInput name="name" [(ngModel)]="nombre" required maxlength="200" class="min-h-11 w-full" />
                </label>
                <label class="grid gap-1 text-sm">
                  {{ fachada.i18n.t('form.field.amount') }} ({{ serie.amount.currency }})
                  <input
                    hlmInput
                    name="amount"
                    [(ngModel)]="nuevoImporte"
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
                    [min]="finMinimo(serie)"
                    class="min-h-11 w-full"
                  />
                </label>
                <div class="grid grid-cols-2 gap-2">
                  <button
                    hlmBtn
                    type="button"
                    variant="outline"
                    class="min-h-11 rounded-xl"
                    [disabled]="guardando()"
                    (click)="editando.set(null)"
                  >
                    {{ fachada.i18n.t('form.actions.cancel') }}
                  </button>
                  <button
                    hlmBtn
                    type="submit"
                    class="min-h-11 rounded-xl"
                    [disabled]="guardando() || !edicionValida(serie)"
                  >
                    {{ fachada.i18n.t('form.actions.save') }}
                  </button>
                </div>
              </form>
            } @else {
              <button
                hlmBtn
                variant="outline"
                type="button"
                class="mt-3 min-h-11 w-full rounded-xl font-semibold"
                data-slot="abrir-edicion-recurrente"
                (click)="iniciarEdicion(serie)"
              >
                {{ fachada.i18n.t('workspace.actions.edit') }}
              </button>
            }
          }
          @if (fachada.can(P.calendario.recurrencias.deshabilitar)) {
            <button
              data-tour="calendario-eliminar"
              hlmBtn
              variant="secondary"
              type="button"
              class="mt-3 min-h-11 w-full rounded-xl font-semibold text-destructive"
              [attr.aria-label]="fachada.i18n.t('calendar.recurring.deactivateAria', { name: serie.name })"
              (click)="fachada.porEliminar.set(serie)"
            >
              {{ fachada.i18n.t('calendar.recurring.deactivate') }}
            </button>
          }
        </section>
      }
    </div>
  `,
})
export class RecurrentesDeCalendarioComponent {
  protected readonly fachada = inject(CalendarFachada);
  protected readonly P = P;
  protected readonly idElegido = signal<string | null>(null);
  protected readonly elegido = computed(() => {
    const series = this.fachada.recurrences();
    return series.find((serie) => serie.id === this.idElegido()) ?? series.at(0);
  });
  protected readonly editando = signal<ApiRecurrence | null>(null);
  protected readonly guardando = signal(false);
  protected nombre = '';
  protected nuevoImporte = '';
  protected fin = '';
  protected readonly datos = computed(() => {
    const serie = this.elegido();
    if (!serie) return [];
    const ultimo = [...serie.materializedOccurrences].sort().at(-1);
    return [
      { etiqueta: 'calendar.recurring.account', valor: this.fachada.cuentaDeRecurrente(serie) },
      { etiqueta: 'calendar.recurring.frequency', valor: this.fachada.frecuencia(serie) },
      { etiqueta: 'calendar.recurring.last', valor: ultimo ? this.fachada.fechaCorta(ultimo) : null },
    ]
      .filter((dato) => dato.valor)
      .map((dato) => ({ ...dato, etiqueta: this.fachada.i18n.t(dato.etiqueta) }));
  });
  protected iniciarEdicion(serie: ApiRecurrence): void {
    this.nombre = serie.name;
    this.nuevoImporte = serie.amount.amount;
    this.fin = serie.schedule.end ?? '';
    this.editando.set(serie);
  }
  protected finMinimo(serie: ApiRecurrence): string {
    return [serie.schedule.start, ...serie.materializedOccurrences].sort().at(-1)!;
  }
  protected edicionValida(serie: ApiRecurrence): boolean {
    return (
      !!this.nombre.trim() &&
      +this.nuevoImporte.replace(',', '.') > 0 &&
      (!this.fin || this.fin >= this.finMinimo(serie))
    );
  }
  protected async guardar(serie: ApiRecurrence): Promise<void> {
    if (this.guardando() || !this.edicionValida(serie)) return;
    this.guardando.set(true);
    try {
      const guardado = await this.fachada.editarRecurrente(
        serie,
        this.nombre.trim(),
        this.nuevoImporte.replace(',', '.'),
        {
          ...serie.schedule,
          end: this.fin || null,
        },
      );
      if (guardado) this.editando.set(null);
    } finally {
      this.guardando.set(false);
    }
  }
}
