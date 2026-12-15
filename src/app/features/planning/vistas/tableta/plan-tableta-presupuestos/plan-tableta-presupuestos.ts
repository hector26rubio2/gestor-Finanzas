import { PlanningFachada } from '../../../planning.fachada';
import { Component, inject, input, output } from '@angular/core';
import { HlmAlertImports } from '@spartan-ng/helm/alert';
import { HlmButton } from '@spartan-ng/helm/button';
import { type FilaDePresupuesto } from '@shared/presupuestos';
import { BarraDeAvanceComponent } from '@ui/barra-de-avance';
import { CategoryIconComponent } from '@ui/category-icon';
import { EmptyStateComponent } from '@ui/empty-state';
import { IconComponent } from '@ui/icon';
import { ZonaDeCargaComponent } from '@ui/zona-de-carga';

@Component({
  selector: 'app-plan-tableta-presupuestos',
  imports: [
    BarraDeAvanceComponent,
    CategoryIconComponent,
    EmptyStateComponent,
    HlmAlertImports,
    HlmButton,
    IconComponent,
    ZonaDeCargaComponent,
  ],
  host: {
    '[class]': "llena() ? 'flex h-full min-h-0 min-w-0 flex-col gap-4' : 'grid min-w-0 content-start gap-4'",
    'data-slot': 'plan-tableta-presupuestos',
  },
  template: `
    @if (!b.puedeEditar()) {
      <div hlmAlert role="status" data-slot="solo-lectura">
        <fin-icon name="shield" />
        <p hlmAlertDescription>{{ b.i18n.t('budgets.readOnly') }}</p>
      </div>
    }
    @if (b.presupuestos.errorDeGuardado()) {
      <div hlmAlert variant="destructive" role="alert" data-slot="error-de-guardado">
        <p hlmAlertDescription>{{ b.presupuestos.errorDeGuardado() }}</p>
      </div>
    }
    @if (b.presupuestos.estado() === 'error') {
      <div hlmAlert variant="destructive" role="alert" data-slot="error-de-carga">
        <h3 hlmAlertTitle>{{ b.i18n.t('budgets.error.load') }}</h3>
        <div hlmAlertDescription>
          <button hlmBtn variant="outline" type="button" class="min-h-11" (click)="b.presupuestos.recargar()">
            {{ b.i18n.t('budgets.retry') }}
          </button>
        </div>
      </div>
    } @else {
      <fin-zona-de-carga
        [class]="llena() ? 'flex! min-h-0 flex-col' : ''"
        tipo="lista"
        [filas]="5"
        [cargando]="b.presupuestos.cargando()"
        [hayDatos]="b.hayPresupuestos()"
      >
        @if (b.resumen().cantidad) {
          <section class="mb-4 grid gap-3 rounded-card bg-card p-5 shadow-card" data-slot="resumen">
            <div class="flex items-end justify-between gap-4">
              <dl class="grid gap-0.5">
                <dt class="text-sm text-muted-foreground">{{ b.i18n.t('budgets.summary.spent') }}</dt>
                <dd class="text-xl font-bold tabular-nums">{{ b.dinero(b.resumen().gastado) }}</dd>
              </dl>
              <dl class="grid justify-items-end gap-0.5">
                <dt class="text-sm text-muted-foreground">{{ b.i18n.t('budgets.summary.limit') }}</dt>
                <dd class="text-xl font-bold tabular-nums">{{ b.dinero(b.resumen().limite) }}</dd>
              </dl>
            </div>
            <div class="flex items-center gap-3">
              <fin-barra-de-avance
                class="min-w-0 flex-1"
                grosor="gruesa"
                [porcentaje]="porcentajeTotal()"
                [nivel]="nivelTotal()"
                [etiqueta]="b.i18n.t('budgets.title') + ' ' + porcentajeTotal() + ' %'"
              />
              <b class="w-12 flex-none text-end text-sm tabular-nums" data-slot="porcentaje-total"
                >{{ porcentajeTotal() }} %</b
              >
            </div>
          </section>
        }
        <div
          role="table"
          class="min-w-0 rounded-card bg-card p-2 shadow-card empty:hidden"
          [class]="llena() ? 'flex min-h-0 flex-1 flex-col' : ''"
          data-slot="tabla-de-presupuestos"
          [attr.aria-label]="b.i18n.t('budgets.title')"
        >
          <div role="rowgroup">
            <div
              role="row"
              class="grid items-center gap-x-3 px-3 py-2 text-sm font-semibold text-muted-foreground"
              [class]="columnas()"
            >
              <span role="columnheader">{{ b.i18n.t('planning.tablet.budgets.category') }}</span>
              <span role="columnheader" class="text-end">{{ b.i18n.t('planning.tablet.budgets.spent') }}</span>
              <span role="columnheader" class="text-end">{{ b.i18n.t('planning.tablet.budgets.limit') }}</span>
              <span role="columnheader">{{ b.i18n.t('planning.tablet.budgets.progress') }}</span>
            </div>
          </div>
          <div
            role="rowgroup"
            class="divide-y divide-border"
            [class]="llena() ? 'flex min-h-0 flex-1 flex-col overflow-y-auto' : ''"
          >
            @for (fila of b.filas(); track fila.categoria.id) {
              <button
                type="button"
                role="row"
                data-slot="fila-de-presupuesto"
                class="grid min-h-14 w-full items-center gap-x-3 rounded-lg px-3 py-1.5 text-start transition-colors data-[llena=true]:flex-1 hover:bg-accent/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
                [class]="columnas()"
                [attr.data-llena]="llena()"
                [class.bg-accent]="fila.categoria.id === seleccionadaId()"
                [attr.aria-selected]="fila.categoria.id === seleccionadaId()"
                [attr.data-categoria]="fila.categoria.name"
                (click)="elegir.emit(fila)"
              >
                <span role="cell" class="flex min-w-0 items-center gap-3">
                  <span
                    class="grid size-10 flex-none place-items-center rounded-xl text-lg"
                    [style.background]="fondoDe(fila)"
                    [style.color]="fila.categoria.color"
                    aria-hidden="true"
                    ><fin-category-icon [icon]="fila.categoria.icon"
                  /></span>
                  <span class="min-w-0 text-base leading-tight font-semibold break-words">{{
                    fila.categoria.name
                  }}</span>
                </span>
                <span role="cell" class="text-end text-sm font-bold whitespace-nowrap tabular-nums">{{
                  b.dinero(fila.gastado)
                }}</span>
                <span role="cell" class="text-end text-sm whitespace-nowrap text-muted-foreground tabular-nums">{{
                  fila.estado ? b.dinero(fila.limite ?? 0) : '—'
                }}</span>
                <span role="cell" class="flex min-w-0 items-center gap-2">
                  @if (fila.estado; as estado) {
                    <fin-barra-de-avance
                      class="min-w-0 flex-1"
                      [porcentaje]="estado.porcentaje"
                      [nivel]="estado.nivel"
                      [etiqueta]="
                        b.i18n.t('budgets.progress.aria', { name: fila.categoria.name, percent: estado.porcentaje })
                      "
                    />
                    <b
                      class="w-12 flex-none text-end text-sm tabular-nums"
                      [class.text-destructive]="estado.nivel === 'excedido'"
                      [class.text-warning]="estado.nivel === 'alerta'"
                      >{{ estado.porcentaje }} %</b
                    >
                  } @else {
                    <span class="text-sm leading-tight text-muted-foreground">{{ b.i18n.t('budgets.noLimit') }}</span>
                  }
                </span>
              </button>
            }
          </div>
        </div>
        <fin-empty
          finVacio
          icon="tag"
          [title]="b.i18n.t('budgets.empty.title')"
          [detail]="b.i18n.t('budgets.empty.detail')"
        />
      </fin-zona-de-carga>
    }
  `,
})
export class PlanTabletaPresupuestosComponent {
  protected readonly f = inject(PlanningFachada);
  protected readonly b = this.f.presupuestos;
  readonly seleccionadaId = input<string | null>(null);
  readonly llena = input(false);
  readonly elegir = output<FilaDePresupuesto>();
  protected readonly columnas = () =>
    'grid-cols-[minmax(0,1.3fr)_minmax(5.75rem,auto)_minmax(5.75rem,auto)_minmax(7rem,1fr)]';
  protected readonly nivelTotal = this.f.nivelTotalDePresupuestos;
  protected readonly porcentajeTotal = this.f.porcentajeTotalDePresupuestos;

  protected fondoDe(fila: FilaDePresupuesto): string {
    return this.f.fondoDeCategoria(fila);
  }
}
