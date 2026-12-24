import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, input, signal } from '@angular/core';
import { signoDeTono } from '@core/state/economia';
import { RouterLink } from '@angular/router';
import { HlmButton } from '@spartan-ng/helm/button';
import { IconoDeMovimientoComponent, colorDeImporte } from '@shared/movements';
import { IconComponent } from '@ui/icon';
import { DashboardFachada, FilaReciente } from '../../../dashboard.fachada';

@Component({
  selector: 'fin-inicio-tableta-recientes',
  imports: [HlmTooltip, HlmButton, IconComponent, IconoDeMovimientoComponent, RouterLink, NgTemplateOutlet],
  host: { class: 'block min-w-0', 'data-slot': 'recientes-tableta' },
  template: `
    @if (f.puedeVerRecientes()) {
      <section
        class="rounded-card bg-card p-5 shadow-card"
        data-retorno-recientes
        [attr.aria-label]="f.i18n.t('home.recent.title')"
      >
        <header class="mb-2 flex min-w-0 flex-wrap items-center justify-between gap-x-2">
          <div class="flex min-w-0 items-center gap-1">
            <h2 class="min-w-0 text-base font-bold">
              @if (plegable()) {
                <button
                  hlmBtn
                  type="button"
                  variant="ghost"
                  data-slot="plegar-recientes-tableta"
                  class="h-auto min-h-11 justify-start gap-2 rounded-md border-0! bg-transparent! px-0 text-base font-bold [box-shadow:none]! focus-visible:outline-2 focus-visible:outline-ring"
                  [attr.aria-expanded]="abierto()"
                  (click)="expandido.set(!expandido())"
                >
                  <fin-icon name="next" [class.rotate-90]="abierto()" />
                  {{ f.i18n.t('home.recent.title') }}
                </button>
              } @else {
                {{ f.i18n.t('home.recent.title') }}
              }
            </h2>
            @if (controlesDeDias() && abierto() && dias().length) {
              <button
                hlmBtn
                type="button"
                variant="ghost"
                class="size-11 min-h-11 min-w-11 shrink-0 rounded-md p-0"
                data-slot="plegar-todos-dias-tableta"
                [hlmTooltip]="etiquetaTodos()"
                [attr.aria-label]="etiquetaTodos()"
                (click)="alternarTodosLosDias()"
              >
                <fin-icon
                  name="next"
                  class="[--icon-size:14px]"
                  [class.rotate-90]="todosPlegados()"
                  [class.-rotate-90]="!todosPlegados()"
                />
              </button>
            }
          </div>
          @if (f.puedeVerMovimientos()) {
            <a
              hlmBtn
              variant="ghost"
              size="sm"
              class="min-h-11 rounded-lg text-primary"
              routerLink="/movements"
              [queryParams]="f.verTodosParams()"
            >
              {{ f.i18n.t('dashboard.recent.seeAll') }}<fin-icon name="next" />
            </a>
          }
        </header>
        @if (abierto()) {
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
              @for (grupo of grupos(); track grupo.dia) {
                <div role="rowgroup" class="divide-y divide-border" data-slot="grupo-recientes-tableta">
                  @if (grupo.dia) {
                    <div role="row">
                      <div role="cell" [attr.aria-colspan]="completa() ? 4 : 2">
                        <button
                          hlmBtn
                          variant="ghost"
                          type="button"
                          class="min-h-11 w-full justify-start gap-2 rounded-lg bg-muted/60 text-sm font-semibold"
                          data-slot="plegar-dia-tableta"
                          [attr.aria-expanded]="!plegados().has(grupo.dia)"
                          (click)="alternarDia(grupo.dia)"
                        >
                          <fin-icon name="next" [class.rotate-90]="!plegados().has(grupo.dia)" />
                          <span>{{ fechaCorta(grupo.dia) }}</span>
                          <span class="ms-auto tabular-nums text-muted-foreground">{{ grupo.filas.length }}</span>
                        </button>
                      </div>
                    </div>
                  }
                  @if (!plegados().has(grupo.dia)) {
                    @for (fila of grupo.filas; track fila.id) {
                      <ng-container [ngTemplateOutlet]="filaReciente" [ngTemplateOutletContext]="{ $implicit: fila }" />
                    }
                  }
                </div>
              }
            </div>
            <ng-template #filaReciente let-fila>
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
                    [hlmTooltip]="fila.description"
                    [disabled]="!f.puedeAbrirDetalle()"
                    (click)="$event.stopPropagation(); f.abrirMovimiento(fila.id)"
                  >
                    <span class="truncate text-base font-semibold">{{ fila.description }}</span>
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
            </ng-template>
          }
        }
      </section>
    }
  `,
})
export class InicioTabletaRecientesComponent {
  protected readonly f = inject(DashboardFachada);
  readonly cantidad = input(5);
  readonly completa = input(true);
  readonly agruparPorDia = input(false);
  readonly plegable = input(false);
  readonly controlesDeDias = input(false);
  protected readonly expandido = signal(false);
  protected readonly abierto = computed(() => !this.plegable() || this.expandido());
  protected readonly plegados = signal<ReadonlySet<string>>(new Set());
  protected readonly filas = computed(() => this.f.recientes().slice(0, this.cantidad()));
  protected readonly grupos = computed(() => {
    if (!this.agruparPorDia()) return [{ dia: '', filas: this.filas() }];
    const porDia = new Map<string, FilaReciente[]>();
    for (const fila of this.filas()) {
      const dia = fila.date.slice(0, 10);
      const filas = porDia.get(dia);
      if (filas) filas.push(fila);
      else porDia.set(dia, [fila]);
    }
    return [...porDia].map(([dia, filas]) => ({ dia, filas }));
  });
  protected readonly dias = computed(() =>
    this.grupos()
      .map((grupo) => grupo.dia)
      .filter(Boolean),
  );
  protected readonly todosPlegados = computed(
    () => this.dias().length > 0 && this.dias().every((dia) => this.plegados().has(dia)),
  );
  protected readonly etiquetaTodos = computed(() =>
    this.f.i18n.t(this.todosPlegados() ? 'dashboard.tablet.recent.expandDays' : 'dashboard.tablet.recent.collapseDays'),
  );
  protected alternarTodosLosDias(): void {
    const expandir = this.todosPlegados();
    const dias = this.dias();
    this.plegados.update((actual) => {
      const siguiente = new Set(actual);
      dias.forEach((dia) => {
        if (expandir) siguiente.delete(dia);
        else siguiente.add(dia);
      });
      return siguiente;
    });
  }
  protected alternarDia(dia: string): void {
    this.plegados.update((actual) => {
      const siguiente = new Set(actual);
      if (!siguiente.delete(dia)) siguiente.add(dia);
      return siguiente;
    });
  }
  protected readonly columnas = computed(() =>
    this.completa() ? 'grid-cols-[4.5rem_minmax(0,1fr)_8rem_8.5rem]' : 'grid-cols-[minmax(0,1fr)_auto]',
  );

  protected fechaCorta(fecha: string): string {
    return new Intl.DateTimeFormat(this.f.idioma(), {
      day: '2-digit',
      month: 'short',
      timeZone: 'UTC',
    }).format(new Date(`${fecha.slice(0, 10)}T12:00:00Z`));
  }
  protected colorDe(fila: FilaReciente): string {
    return colorDeImporte(fila.tipo);
  }
  protected signo(fila: FilaReciente): string {
    return (fila.signo ?? signoDeTono(fila.tipo)).replace('-', '−');
  }
}
