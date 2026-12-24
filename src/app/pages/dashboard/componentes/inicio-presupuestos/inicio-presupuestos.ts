import { Component, inject } from '@angular/core';
import { BarraDeAvanceComponent } from '@ui/barra-de-avance';
import { EncabezadoSeccionComponent } from '@ui/encabezado-seccion';
import { SkeletonComponent } from '@ui/skeleton';
import { DashboardFachada } from '../../dashboard.fachada';

@Component({
  selector: 'fin-inicio-presupuestos',
  imports: [BarraDeAvanceComponent, EncabezadoSeccionComponent, SkeletonComponent],
  host: { class: 'grid min-w-0', 'data-visual': 'presupuestos' },
  template: `
    <section
      class="grid min-w-0 content-start gap-2 rounded-card bg-card p-4 pt-2.5 shadow-card"
      data-slot="presupuestos"
    >
      <fin-encabezado-seccion
        [titulo]="f.i18n.t('summary.budgets.title')"
        [accion]="f.puedeEditarPresupuestos() ? f.i18n.t('summary.budgets.manage') : undefined"
        enlace="/settings"
        [consulta]="{ section: 'categories' }"
      />
      @switch (f.presupuestos.estado()) {
        @case ('error') {
          <p class="text-sm text-destructive" role="alert">{{ f.i18n.t('summary.budgets.error') }}</p>
        }
        @case ('listo') {
          @if (f.presupuestosVisibles().length) {
            <ul class="grid gap-3">
              @for (fila of f.presupuestosVisibles(); track fila.categoria.id) {
                @if (fila.estado; as estado) {
                  <li class="grid gap-1">
                    <div class="flex items-baseline justify-between gap-3 text-sm">
                      <span class="min-w-0 font-semibold wrap-anywhere">{{ fila.categoria.name }}</span>
                      <b class="shrink-0 tabular-nums" [class]="claseDelNivel(estado.nivel)"
                        >{{ estado.porcentaje }} %</b
                      >
                    </div>
                    <fin-barra-de-avance
                      grosor="fina"
                      [porcentaje]="estado.porcentaje"
                      [nivel]="estado.nivel === 'ok' ? 'acento' : estado.nivel"
                      [etiqueta]="
                        f.i18n.t('budgets.progress.aria', { name: fila.categoria.name, percent: estado.porcentaje })
                      "
                    />
                    <p class="flex flex-wrap items-baseline justify-between gap-x-3 text-xs text-muted-foreground">
                      <span class="tabular-nums">{{ f.dinero(fila.gastado) }} / {{ f.dinero(fila.limite ?? 0) }}</span>
                      <span class="tabular-nums" [class]="estado.nivel === 'ok' ? '' : claseDelNivel(estado.nivel)">{{
                        estado.diferencia >= 0
                          ? f.i18n.t('budgets.remaining', { amount: f.dinero(estado.diferencia) })
                          : f.i18n.t('budgets.over', { amount: f.dinero(-estado.diferencia) })
                      }}</span>
                    </p>
                  </li>
                }
              }
            </ul>
            @if (f.presupuestosOcultos() > 0) {
              <p class="text-xs text-muted-foreground">
                {{ f.i18n.t('summary.budgets.more', { count: f.presupuestosOcultos() }) }}
              </p>
            }
          } @else {
            <p class="pb-1 text-sm text-muted-foreground">
              {{ f.i18n.t(f.puedeEditarPresupuestos() ? 'summary.budgets.empty' : 'summary.budgets.emptyReadOnly') }}
            </p>
          }
        }
        @default {
          <fin-skeleton tipo="lista" class="p-0!" [filas]="2" />
        }
      }
    </section>
  `,
})
export class InicioPresupuestosComponent {
  readonly f = inject(DashboardFachada);

  constructor() {
    this.f.asegurarPresupuestos();
  }

  protected claseDelNivel(nivel: string): string {
    if (nivel === 'excedido') return 'text-destructive';
    return nivel === 'alerta' ? 'text-warning' : 'text-primary';
  }
}
