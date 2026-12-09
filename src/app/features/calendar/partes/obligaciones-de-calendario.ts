import { Component, inject, input } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { P } from '@core/session';
import { ChipEstadoComponent } from '@ui/chips';
import { IconComponent } from '@ui/icon/icon';
import { CalendarFachada, type EntradaDeAgenda } from '../calendar-fachada';

@Component({
  selector: 'app-obligaciones-de-calendario',
  imports: [HlmButton, ChipEstadoComponent, IconComponent],
  host: { class: 'block min-w-0' },
  template: `
    <section [attr.data-tour]="tour()" class="mb-3">
      <h2 class="mt-0 mb-1 text-base font-bold">{{ titulo() }}</h2>
      @for (entrada of entradas().slice(0, limite()); track fachada.claveDeAgenda(entrada)) {
        @switch (entrada.tipo) {
          @case ('recurrente') {
            <button
              data-tour="calendario-materializar"
              hlmBtn
              variant="ghost"
              data-slot="agenda-item"
              class="h-auto min-h-14 w-full justify-between gap-3 rounded-xl px-1.5 py-2 text-start text-xs font-normal whitespace-normal text-foreground disabled:opacity-50"
              [disabled]="!fachada.can(P.calendario.proyecciones.crear)"
              (click)="fachada.materialize(entrada.item)"
            >
              <i
                class="grid size-10 shrink-0 place-items-center rounded-full bg-accent text-primary not-italic"
                aria-hidden="true"
                ><fin-icon name="repeat" class="[--icon-size:20px]"
              /></i>
              <span data-slot="agenda-texto" class="min-w-0 flex-1 text-sm font-semibold break-words"
                >{{ fachada.fechaCorta(entrada.item.occurrence) }} ·
                {{ fachada.i18n.t('calendar.agenda.projected', { name: entrada.item.recurrence.name }) }}</span
              >
              <span class="grid shrink-0 justify-items-end gap-1">
                <b class="text-destructive tabular-nums">{{
                  fachada.store.money(+entrada.item.amount.amount, entrada.item.amount.currency)
                }}</b>
                <fin-chip-estado
                  [tono]="fachada.tonoDeEstado(fachada.estadoDe(entrada.item.occurrence, 'recurrente'))"
                  >{{
                    fachada.etiquetaDeEstado(fachada.estadoDe(entrada.item.occurrence, 'recurrente'))
                  }}</fin-chip-estado
                >
              </span>
            </button>
          }
          @case ('vencimiento') {
            <button
              hlmBtn
              variant="ghost"
              data-slot="agenda-item"
              class="h-auto min-h-14 w-full justify-between gap-3 rounded-xl px-1.5 py-2 text-start text-xs font-normal whitespace-normal text-foreground"
              (click)="fachada.store.inspect('account', entrada.vencimiento.account.id)"
            >
              <i
                class="grid size-10 shrink-0 place-items-center rounded-full bg-warning-soft text-warning not-italic"
                aria-hidden="true"
                ><fin-icon name="accounts" class="[--icon-size:20px]"
              /></i>
              <span data-slot="agenda-texto" class="grid min-w-0 flex-1">
                <span class="text-sm font-semibold break-words" [attr.title]="entrada.vencimiento.account.name">{{
                  fachada.i18n.t('calendar.agenda.cardDue', { name: entrada.vencimiento.account.name })
                }}</span>
                <small class="text-muted-foreground">{{
                  fachada.i18n.t('calendar.agenda.dueOn', { date: fachada.fechaCorta(entrada.vencimiento.date) })
                }}</small>
              </span>
              <span class="grid shrink-0 justify-items-end gap-1">
                <b class="text-destructive tabular-nums">{{
                  fachada.store.money(
                    -fachada.store.balance(entrada.vencimiento.account),
                    entrada.vencimiento.account.currency
                  )
                }}</b>
                <fin-chip-estado [tono]="fachada.tonoDeEstado(fachada.estadoDe(entrada.vencimiento.date, 'tarjeta'))">{{
                  fachada.etiquetaDeEstado(fachada.estadoDe(entrada.vencimiento.date, 'tarjeta'))
                }}</fin-chip-estado>
              </span>
            </button>
          }
          @case ('movimiento') {
            <button
              hlmBtn
              variant="ghost"
              data-slot="agenda-item"
              class="h-auto min-h-14 w-full justify-between gap-3 rounded-xl px-1.5 py-2 text-start text-xs font-normal whitespace-normal text-foreground"
              (click)="fachada.store.inspect('movement', entrada.movimiento.id)"
            >
              <i
                class="grid size-10 shrink-0 place-items-center rounded-full bg-accent text-primary not-italic"
                aria-hidden="true"
                ><fin-icon name="movements" class="[--icon-size:20px]"
              /></i>
              <span data-slot="agenda-texto" class="min-w-0 flex-1 text-sm font-semibold break-words"
                >{{ fachada.fechaCorta(entrada.movimiento.date) }} · {{ entrada.movimiento.description }}</span
              >
              <span class="grid shrink-0 justify-items-end gap-1">
                <b
                  class="tabular-nums"
                  [class.text-destructive]="entrada.movimiento.amount < 0"
                  [class.text-success]="entrada.movimiento.amount > 0"
                  >{{ fachada.store.money(entrada.movimiento.amount) }}</b
                >
                <fin-chip-estado
                  [tono]="fachada.tonoDeEstado(fachada.estadoDe(entrada.movimiento.date, 'movimiento'))"
                  >{{
                    fachada.etiquetaDeEstado(fachada.estadoDe(entrada.movimiento.date, 'movimiento'))
                  }}</fin-chip-estado
                >
              </span>
            </button>
          }
        }
      }
      @if (entradas().length > limite()) {
        <p class="py-2 text-xs text-primary" [attr.data-testid]="testidMas()">
          {{ fachada.i18n.t('calendar.day.more', { count: entradas().length - limite() }) }}
        </p>
      }
      @if (!entradas().length && textoVacio()) {
        <p class="text-sm text-muted-foreground">{{ textoVacio() }}</p>
      }
    </section>
  `,
})
export class ObligacionesDeCalendarioComponent {
  protected readonly fachada = inject(CalendarFachada);
  protected readonly P = P;
  readonly entradas = input.required<readonly EntradaDeAgenda[]>();
  readonly titulo = input.required<string>();
  readonly tour = input.required<string>();
  readonly limite = input(8);
  readonly testidMas = input<string | null>(null);
  readonly textoVacio = input('');
}
