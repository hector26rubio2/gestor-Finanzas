import { Component, inject, input } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { P } from '@core/session';
import { ChipEstadoComponent } from '@ui/chips';
import { EmptyStateComponent } from '@ui/empty-state/empty-state';
import { EncabezadoSeccionComponent } from '@ui/encabezado-seccion';
import { IconComponent } from '@ui/icon/icon';
import { CalendarFachada, type EntradaDeAgenda } from '../calendar-fachada';

@Component({
  selector: 'app-obligaciones-de-calendario',
  imports: [HlmButton, ChipEstadoComponent, EmptyStateComponent, EncabezadoSeccionComponent, IconComponent],
  host: { class: 'block min-w-0' },
  template: `
    <section [attr.data-tour]="tour()" [class]="tarjeta() ? 'mb-0 grid gap-1' : 'mb-3'">
      @if (tarjeta()) {
        <fin-encabezado-seccion [titulo]="titulo()" />
      } @else {
        <h2 class="mt-0 mb-1 text-base font-bold">{{ titulo() }}</h2>
      }
      <div [class]="tarjeta() ? 'rounded-card bg-card p-1.5 shadow-card' : 'contents'">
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
                  class="grid size-10 shrink-0 place-items-center not-italic"
                  [class]="claseDeIcono(entrada, 'bg-accent text-primary')"
                  [class.rounded-full]="!tarjeta()"
                  [class.rounded-xl]="tarjeta()"
                  aria-hidden="true"
                  ><fin-icon [name]="nombreDeIcono(entrada, 'repeat')" class="[--icon-size:20px]"
                /></i>
                @if (tarjeta()) {
                  <span data-slot="agenda-texto" class="grid min-w-0 flex-1">
                    <span
                      class="truncate text-sm font-semibold"
                      [attr.title]="fachada.i18n.t('calendar.agenda.projected', { name: entrada.item.recurrence.name })"
                      >{{ fachada.i18n.t('calendar.agenda.projected', { name: entrada.item.recurrence.name }) }}</span
                    >
                    <small class="text-muted-foreground">{{ fachada.fechaCorta(entrada.item.occurrence) }}</small>
                  </span>
                } @else {
                  <span data-slot="agenda-texto" class="min-w-0 flex-1 text-sm font-semibold break-words"
                    >{{ fachada.fechaCorta(entrada.item.occurrence) }} ·
                    {{ fachada.i18n.t('calendar.agenda.projected', { name: entrada.item.recurrence.name }) }}</span
                  >
                }
                <span class="grid shrink-0 justify-items-end gap-1">
                  <b class="text-destructive tabular-nums whitespace-nowrap">{{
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
                  class="grid size-10 shrink-0 place-items-center not-italic"
                  [class]="claseDeIcono(entrada, 'bg-warning-soft text-warning')"
                  [class.rounded-full]="!tarjeta()"
                  [class.rounded-xl]="tarjeta()"
                  aria-hidden="true"
                  ><fin-icon [name]="nombreDeIcono(entrada, 'accounts')" class="[--icon-size:20px]"
                /></i>
                <span data-slot="agenda-texto" class="grid min-w-0 flex-1">
                  <span
                    class="text-sm font-semibold"
                    [class]="tarjeta() ? 'truncate' : 'break-words'"
                    [attr.title]="entrada.vencimiento.account.name"
                    >{{ fachada.i18n.t('calendar.agenda.cardDue', { name: entrada.vencimiento.account.name }) }}</span
                  >
                  <small class="text-muted-foreground">{{
                    fachada.i18n.t('calendar.agenda.dueOn', { date: fachada.fechaCorta(entrada.vencimiento.date) })
                  }}</small>
                </span>
                <span class="grid shrink-0 justify-items-end gap-1">
                  <b class="text-destructive tabular-nums whitespace-nowrap">{{
                    fachada.store.money(
                      -fachada.store.balance(entrada.vencimiento.account),
                      entrada.vencimiento.account.currency
                    )
                  }}</b>
                  <fin-chip-estado
                    [tono]="fachada.tonoDeEstado(fachada.estadoDe(entrada.vencimiento.date, 'tarjeta'))"
                    >{{
                      fachada.etiquetaDeEstado(fachada.estadoDe(entrada.vencimiento.date, 'tarjeta'))
                    }}</fin-chip-estado
                  >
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
                  class="grid size-10 shrink-0 place-items-center not-italic"
                  [class]="claseDeIcono(entrada, 'bg-accent text-primary')"
                  [class.rounded-full]="!tarjeta()"
                  [class.rounded-xl]="tarjeta()"
                  aria-hidden="true"
                  ><fin-icon [name]="nombreDeIcono(entrada, 'movements')" class="[--icon-size:20px]"
                /></i>
                @if (tarjeta()) {
                  <span data-slot="agenda-texto" class="grid min-w-0 flex-1">
                    <span class="truncate text-sm font-semibold" [attr.title]="entrada.movimiento.description">{{
                      entrada.movimiento.description
                    }}</span>
                    <small class="text-muted-foreground">{{ fachada.fechaCorta(entrada.movimiento.date) }}</small>
                  </span>
                } @else {
                  <span data-slot="agenda-texto" class="min-w-0 flex-1 text-sm font-semibold break-words"
                    >{{ fachada.fechaCorta(entrada.movimiento.date) }} · {{ entrada.movimiento.description }}</span
                  >
                }
                <span class="grid shrink-0 justify-items-end gap-1">
                  <b
                    class="tabular-nums whitespace-nowrap"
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
          @if (tarjeta()) {
            <fin-empty class="[&>div]:min-h-0 [&>div]:p-2" icon="calendar" [title]="textoVacio()" detail="" />
          } @else {
            <p class="text-sm text-muted-foreground">{{ textoVacio() }}</p>
          }
        }
      </div>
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
  readonly tarjeta = input(false);

  protected claseDeIcono(entrada: EntradaDeAgenda, clasicas: string): string {
    return this.tarjeta() ? this.fachada.presentacionDe(entrada).tono : clasicas;
  }
  protected nombreDeIcono(entrada: EntradaDeAgenda, clasico: string): string {
    return this.tarjeta() ? this.fachada.presentacionDe(entrada).icono : clasico;
  }
}
