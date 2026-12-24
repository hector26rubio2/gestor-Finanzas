import { Component, inject } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { CalendarFachada } from '../../calendar.fachada';

@Component({
  selector: 'app-contexto-de-calendario',
  imports: [HlmButton],
  host: { class: 'flex min-h-0 min-w-0 flex-col gap-3.5 overflow-y-auto', 'data-slot': 'contexto-de-calendario' },
  template: `
    <section class="flex-none rounded-card bg-card p-4 shadow-card" data-slot="recurrentes-del-periodo">
      <div class="mb-2 flex items-center justify-between gap-2">
        <h2 class="text-base font-bold">{{ fachada.i18n.t('calendar.recurring.title') }}</h2>
        <button
          hlmBtn
          variant="ghost"
          type="button"
          class="min-h-11 px-2 text-sm text-primary"
          (click)="fachada.viendoRecurrentes.set(true)"
        >
          {{ fachada.i18n.t('calendar.recurring.seeAll') }}
        </button>
      </div>
      @if (fachada.recurrentesDelPeriodo().length) {
        <ul class="m-0 grid list-none divide-y divide-border p-0">
          @for (recurrente of fachada.recurrentesDelPeriodo(); track recurrente.id) {
            @let importe = fachada.importeDeRecurrente(recurrente);
            <li class="flex items-center justify-between gap-3 py-2.5 text-sm">
              <span class="grid min-w-0">
                <b class="font-semibold wrap-anywhere">{{ recurrente.name }}</b>
                <small class="text-muted-foreground">{{ fachada.frecuencia(recurrente) }}</small>
              </span>
              <b class="shrink-0 tabular-nums" [class]="importe.clase">{{ importe.valor }}</b>
            </li>
          }
        </ul>
      } @else {
        <p class="text-sm text-muted-foreground">{{ fachada.i18n.t('calendar.recurring.empty') }}</p>
      }
    </section>
    @if (fachada.fechasDeTarjetasDelPeriodo().length) {
      <section class="flex-none rounded-card bg-card p-4 shadow-card" data-slot="fechas-de-tarjetas">
        <h2 class="mb-2 text-base font-bold">{{ fachada.i18n.t('calendar.cards.title') }}</h2>
        <ul class="m-0 grid list-none divide-y divide-border p-0">
          @for (fecha of fachada.fechasDeTarjetasDelPeriodo(); track fecha.iso + fecha.etiqueta) {
            <li>
              <button
                type="button"
                class="flex min-h-11 w-full items-center justify-between gap-3 rounded-lg text-start text-sm focus-visible:outline-2 focus-visible:outline-ring"
                (click)="fachada.elegirDia(fecha.iso)"
              >
                <span class="wrap-anywhere">{{ fecha.etiqueta }}</span>
                <b class="shrink-0">{{ fachada.fechaCorta(fecha.iso) }}</b>
              </button>
            </li>
          }
        </ul>
      </section>
    }
    @if (fachada.saldoAlCierre(); as cierre) {
      <section class="flex-none rounded-card bg-card p-4 shadow-card" data-slot="saldo-al-cierre">
        <h2 class="text-base font-bold">{{ fachada.i18n.t('calendar.balance.title') }}</h2>
        <p class="text-sm text-muted-foreground">
          {{ fachada.i18n.t('calendar.balance.at', { date: fachada.fechaCorta(cierre.iso) }) }}
        </p>
        <b class="text-xl tabular-nums" [class.text-destructive]="cierre.saldo < 0">{{
          fachada.dinero(cierre.saldo)
        }}</b>
      </section>
    }
  `,
})
export class ContextoDeCalendarioComponent {
  protected readonly fachada = inject(CalendarFachada);
}
