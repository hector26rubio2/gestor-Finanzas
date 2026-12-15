import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HlmButton } from '@spartan-ng/helm/button';
import { BarraDeAvanceComponent } from '@ui/barra-de-avance';
import { IconComponent } from '@ui/icon';
import { SkeletonComponent } from '@ui/skeleton';
import { DashboardFachada } from '../../../dashboard.fachada';

@Component({
  selector: 'fin-inicio-tableta-presupuestos',
  imports: [BarraDeAvanceComponent, HlmButton, IconComponent, RouterLink, SkeletonComponent],
  host: { class: 'block min-w-0', 'data-slot': 'presupuestos-tableta', 'data-visual': 'presupuestos' },
  template: `
    <section class="grid h-full content-start gap-4 rounded-card bg-card p-5 shadow-card">
      <header class="flex flex-wrap items-start justify-between gap-x-2">
        <div class="min-w-0">
          <h2 class="text-base font-bold">{{ f.i18n.t('summary.budgets.title') }}</h2>
          <p class="text-sm text-muted-foreground">{{ f.etiquetaDelMes() }}</p>
        </div>
        @if (f.puedeEditarPresupuestos()) {
          <a
            hlmBtn
            variant="ghost"
            size="sm"
            class="min-h-11 rounded-lg text-primary"
            routerLink="/settings"
            [queryParams]="{ section: 'categories' }"
            >{{ f.i18n.t('summary.budgets.manage') }}<fin-icon name="next"
          /></a>
        }
      </header>
      @switch (f.presupuestos.estado()) {
        @case ('error') {
          <p class="text-sm text-destructive" role="alert">{{ f.i18n.t('summary.budgets.error') }}</p>
        }
        @case ('listo') {
          @if (f.presupuestosVisibles().length) {
            <ul class="grid gap-4">
              @for (fila of f.presupuestosVisibles(); track fila.categoria.id) {
                @if (fila.estado; as estado) {
                  <li class="grid gap-1.5">
                    <div class="flex flex-wrap items-baseline justify-between gap-x-3">
                      <span class="min-w-0 truncate text-base font-medium">{{ fila.categoria.name }}</span>
                      <span class="text-sm text-muted-foreground tabular-nums"
                        ><b class="text-foreground">{{ f.dinero(fila.gastado) }}</b> /
                        {{ f.dinero(fila.limite ?? 0) }}</span
                      >
                    </div>
                    <fin-barra-de-avance
                      grosor="normal"
                      [porcentaje]="estado.porcentaje"
                      [nivel]="estado.nivel === 'ok' ? 'acento' : estado.nivel"
                      [etiqueta]="
                        f.i18n.t('budgets.progress.aria', { name: fila.categoria.name, percent: estado.porcentaje })
                      "
                    />
                    <p
                      class="text-sm"
                      [class.text-destructive]="estado.nivel === 'excedido'"
                      [class.text-warning]="estado.nivel === 'alerta'"
                      [class.text-muted-foreground]="estado.nivel === 'ok'"
                    >
                      {{ f.i18n.t('budgets.percentUsed', { percent: estado.porcentaje }) }} ·
                      {{
                        estado.diferencia >= 0
                          ? f.i18n.t('budgets.remaining', { amount: f.dinero(estado.diferencia) })
                          : f.i18n.t('budgets.over', { amount: f.dinero(-estado.diferencia) })
                      }}
                    </p>
                  </li>
                }
              }
            </ul>
            @if (f.presupuestosOcultos() > 0) {
              <p class="text-sm text-muted-foreground">
                {{ f.i18n.t('summary.budgets.more', { count: f.presupuestosOcultos() }) }}
              </p>
            }
          } @else {
            <p class="text-base text-muted-foreground">
              {{ f.i18n.t(f.puedeEditarPresupuestos() ? 'summary.budgets.empty' : 'summary.budgets.emptyReadOnly') }}
            </p>
          }
        }
        @default {
          <fin-skeleton tipo="lista" />
        }
      }
    </section>
  `,
})
export class InicioTabletaPresupuestosComponent {
  protected readonly f = inject(DashboardFachada);

  constructor() {
    this.f.asegurarPresupuestos();
  }
}
