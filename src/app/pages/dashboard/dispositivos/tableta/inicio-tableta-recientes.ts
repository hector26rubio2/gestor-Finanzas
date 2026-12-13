import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HlmButton } from '@spartan-ng/helm/button';
import { IconoDeMovimientoComponent, colorDeImporte } from '@shared/movements';
import { IconComponent } from '@ui/icon';
import { DashboardFachada, FilaReciente } from '../../dashboard-fachada';

@Component({
  selector: 'fin-inicio-tableta-recientes',
  imports: [HlmButton, IconComponent, IconoDeMovimientoComponent, RouterLink],
  host: { class: 'block min-w-0', 'data-slot': 'recientes-tableta' },
  template: `
    @if (f.puedeVerRecientes()) {
      <section class="rounded-card bg-card p-5 shadow-card" [attr.aria-label]="f.i18n.t('home.recent.title')">
        <header class="mb-3 flex flex-wrap items-center justify-between gap-x-2">
          <h2 class="text-base font-bold">{{ f.i18n.t('home.recent.title') }}</h2>
          @if (f.puedeVerMovimientos()) {
            <a
              hlmBtn
              variant="ghost"
              size="sm"
              class="min-h-11 rounded-lg text-primary"
              routerLink="/movements"
              [queryParams]="f.verTodosParams()"
              >{{ f.i18n.t('dashboard.recent.seeAll') }}<fin-icon name="next"
            /></a>
          }
        </header>
        @if (!filas().length) {
          <p class="py-6 text-center text-base text-muted-foreground" data-slot="recientes-vacio">
            {{ f.i18n.t('summary.flow.empty') }}
          </p>
        } @else {
          <div role="table" [attr.aria-label]="f.i18n.t('home.recent.title')" data-slot="tabla-de-recientes">
            <div role="rowgroup">
              <div
                role="row"
                class="grid items-center gap-x-4 px-2 pb-2 text-xs font-semibold text-muted-foreground"
                [class]="columnas()"
              >
                @if (completa()) {
                  <span role="columnheader">{{ f.i18n.t('movements.column.date') }}</span>
                }
                <span role="columnheader">{{ f.i18n.t('movements.column.description') }}</span>
                @if (completa()) {
                  <span role="columnheader">{{ f.i18n.t('movements.column.account') }}</span>
                }
                <span role="columnheader" class="text-end">{{ f.i18n.t('movements.column.amount') }}</span>
              </div>
            </div>
            <div role="rowgroup" class="divide-y divide-border">
              @for (fila of filas(); track fila.id) {
                <div
                  role="row"
                  data-slot="fila-de-reciente"
                  class="grid min-h-14 items-center gap-x-4 rounded-lg px-2 py-1.5 hover:bg-accent/60"
                  [class]="columnas()"
                  [class.cursor-pointer]="f.puedeAbrirDetalle()"
                  (click)="f.abrirMovimiento(fila.id)"
                >
                  @if (completa()) {
                    <span role="cell" class="text-sm text-muted-foreground tabular-nums">{{
                      fechaCorta(fila.date)
                    }}</span>
                  }
                  <span role="cell" class="flex min-w-0 items-center gap-3">
                    <fin-icono-de-movimiento
                      [class.hidden]="!completa()"
                      [clase]="fila.clase"
                      [icono]="fila.categoriaConocida ? fila.icon : null"
                      [color]="fila.color"
                    />
                    <button
                      type="button"
                      class="grid min-w-0 gap-0.5 rounded text-start focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-default"
                      [disabled]="!f.puedeAbrirDetalle()"
                      (click)="$event.stopPropagation(); f.abrirMovimiento(fila.id)"
                    >
                      <span
                        class="text-base font-semibold"
                        [class]="completa() ? 'truncate' : 'line-clamp-2 break-words'"
                        >{{ fila.description }}</span
                      >
                      <span class="truncate text-sm text-muted-foreground">{{
                        completa() ? fila.category : fechaCorta(fila.date) + ' · ' + fila.account
                      }}</span>
                    </button>
                  </span>
                  @if (completa()) {
                    <span role="cell" class="truncate text-sm text-muted-foreground">{{ fila.account }}</span>
                  }
                  <span
                    role="cell"
                    class="text-end text-base font-bold whitespace-nowrap tabular-nums"
                    [class]="colorDe(fila)"
                    >{{ signo(fila) }}{{ fila.importe }}</span
                  >
                </div>
              }
            </div>
          </div>
        }
      </section>
    }
  `,
})
export class InicioTabletaRecientesComponent {
  protected readonly f = inject(DashboardFachada);
  readonly cantidad = input(5);
  readonly completa = input(true);
  protected readonly filas = computed(() => this.f.recientes().slice(0, this.cantidad()));
  protected readonly columnas = computed(() =>
    this.completa() ? 'grid-cols-[4.5rem_minmax(0,1fr)_8rem_8.5rem]' : 'grid-cols-[minmax(0,1fr)_auto]',
  );

  protected fechaCorta(fecha: string): string {
    return new Intl.DateTimeFormat(this.f.store.preferences().locale, {
      day: '2-digit',
      month: 'short',
      timeZone: 'UTC',
    }).format(new Date(`${fecha.slice(0, 10)}T12:00:00Z`));
  }
  protected colorDe(fila: FilaReciente): string {
    return colorDeImporte(fila.tipo);
  }
  protected signo(fila: FilaReciente): string {
    return fila.tipo === 'ingreso' ? '+' : fila.tipo === 'gasto' ? '−' : '';
  }
}
